// Wasser im 3D-Gelände: Seen und Bäche als EINE zusammenhängende, glatte Fläche.
//
// Früher war Wasser blau angemaltes Gelände mit einer dünnen Folie darüber, Bäche
// bestanden aus einzelnen Kacheln mit durchlaufender Textur – man sah eine Treppe aus
// blauen und weißen Quadraten. Jetzt:
//   1. prepareWater  gräbt Seebecken und Bachbetten ein Stück ins Gelände (vor dem Bau
//                    des Geländenetzes) und merkt sich Spiegelhöhe und Wassertiefe.
//   2. buildWater    spannt eine Fläche über alle Wasserpunkte und ihren Ufersaum. Das
//                    Ufer entsteht dort, wo das Gelände aus dem Wasser taucht; ein
//                    Shader macht daraus Tiefe (flach = hell, tief = dunkel), Wellen,
//                    Himmelsspiegelung, Sonnenglanz, Ufersaum und – im Bach – Strömung
//                    mit Schaum an den Stromschnellen.
import * as THREE from 'three';
import { SOFT_FOG } from './SnowSurface.js';
import { hazeUniform } from './Atmo3D.js';

const sm01 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const WATER = 2;                 // landcover-Kennung für Wasser
const LAKE_SPAN = 1.6;           // bis zu diesem Höhenunterschied (Weltmeter) gilt ein Gewässer als See
const NEIGH4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NEIGH8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Gewässer erfassen und ihr Bett ins Gelände graben. Verändert `world.heightmap` an den
 * Wasserpunkten und legt `world.waterDepth` an (Tiefe je Rasterpunkt, für die Bodenfarbe).
 * Muss laufen, BEVOR das Geländenetz gebaut wird.
 */
export function prepareWater(world, gridSize, opts = {}) {
    const { heightmap, landcover } = world;
    const hScale = opts.hScale ?? 0.09;
    const G = gridSize, N = G * G;
    const h0 = Float32Array.from(heightmap);              // Höhen vor dem Eingraben
    const groupOf = new Int32Array(N).fill(-1);
    const groups = [];
    const stack = [], lid = opts.lakeId || new Uint8Array(N);      // Seen im Tal gelten als eigenes Gewässer, auch wenn ein Bach hineinläuft
    for (let s = 0; s < N; s++) {
        if (landcover[s] !== WATER || groupOf[s] >= 0) continue;
        const id = groups.length, pts = [];
        let lo = Infinity, hi = -Infinity, rimLo = Infinity;
        stack.length = 0; stack.push(s); groupOf[s] = id;
        while (stack.length) {
            const i = stack.pop(); pts.push(i);
            const h = h0[i] * hScale; if (h < lo) lo = h; if (h > hi) hi = h;
            const x = i % G, y = (i / G) | 0;
            for (const [dx, dy] of NEIGH4) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
                const j = ny * G + nx;
                if (landcover[j] !== WATER) { const r = h0[j] * hScale; if (r < rimLo) rimLo = r; continue; }
                if (groupOf[j] < 0 && lid[j] === lid[s]) { groupOf[j] = id; stack.push(j); }
            }
        }
        const lake = pts.length >= 6 && (hi - lo) <= LAKE_SPAN;
        // Seespiegel: knapp unter dem tiefsten Uferpunkt – so läuft nirgends Wasser über die Wiese
        const level = lake ? Math.min(lo + 0.03, (Number.isFinite(rimLo) ? rimLo : lo) - 0.03) : NaN;
        groups.push({ pts, lo, hi, lake, level });
    }
    // Abstand zum Ufer in Schritten (1 = direkt am Ufer), für die Tiefe des Betts
    const shore = new Uint8Array(N);
    let frontier = [];
    for (let i = 0; i < N; i++) {
        if (landcover[i] !== WATER) continue;
        const x = i % G, y = (i / G) | 0;
        for (const [dx, dy] of NEIGH8) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= G || ny >= G || landcover[ny * G + nx] !== WATER) { shore[i] = 1; frontier.push(i); break; }
        }
    }
    for (let d = 2; d <= 6 && frontier.length; d++) {
        const next = [];
        for (const i of frontier) {
            const x = i % G, y = (i / G) | 0;
            for (const [dx, dy] of NEIGH4) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
                const j = ny * G + nx;
                if (landcover[j] === WATER && shore[j] === 0) { shore[j] = d; next.push(j); }
            }
        }
        frontier = next;
    }
    const depth = new Float32Array(N);                    // Wassertiefe in Weltmetern (> 0 im Wasser)
    const surface = new Float32Array(N).fill(NaN);        // Spiegelhöhe je Wasserpunkt (Weltmeter)
    for (const g of groups) {
        for (const i of g.pts) {
            const step = Math.max(1, shore[i] || 6) - 1;  // 0 am Ufer, wächst zur Mitte
            const ground = h0[i] * hScale;
            if (g.lake) {
                // Becken: am Ufer flach, zur Mitte bis gut einen Meter tief
                const bed = Math.min(ground, g.level - (0.16 + 0.30 * Math.min(step, 3)));
                heightmap[i] = bed / hScale;
                depth[i] = g.level - bed;
                surface[i] = g.level;
            } else {
                // Bach: schmales Bett, der Spiegel folgt dem Gefälle des Geländes
                // an Steilstufen tiefer, sonst sticht das Gelände (andere Dreiecksteilung) durch die Wasserfläche
                const x = i % G, y = (i / G) | 0, at = (ax, ay) => h0[Math.max(0, Math.min(G - 1, ay)) * G + Math.max(0, Math.min(G - 1, ax))] * hScale;
                const steep = Math.max(Math.abs(at(x + 1, y) - ground), Math.abs(at(x - 1, y) - ground), Math.abs(at(x, y + 1) - ground), Math.abs(at(x, y - 1) - ground));
                const d = 0.14 + 0.09 * Math.min(step, 2) + Math.min(0.7, steep * 0.45);
                surface[i] = ground - 0.05;
                heightmap[i] = (surface[i] - d) / hScale;
                depth[i] = d;
            }
        }
    }
    world.waterDepth = depth;
    return { groups, groupOf, depth, surface, h0, hScale, shore };
}

/** Bodenfarbe unter Wasser: am Ufer heller Kies, zur Tiefe hin dunkel (für das Geländenetz). */
export function waterBedColor(depth) {
    const k = sm01((depth - 0.14) / 0.75);
    return [0.46 + (0.10 - 0.46) * k, 0.52 + (0.20 - 0.52) * k, 0.55 + (0.28 - 0.55) * k];
}

const VERT = /* glsl */`
    attribute float aDepth;
    attribute float aSea;
    attribute float aFoam;
    attribute float aKind;
    attribute vec2 aFlow;
    varying vec3 vWorld;
    varying float vDepth;
    varying float vSea;
    varying float vFoam;
    varying float vKind;
    varying vec2 vFlow;
    #include <fog_pars_vertex>
    void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz; vDepth = aDepth; vSea = aSea; vFoam = aFoam; vKind = aKind; vFlow = aFlow;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }`;

const FRAG = /* glsl */`
    uniform float uTime;
    uniform float uDay;          // 1 = heller Tag, 0 = Nacht
    uniform vec3 uSunDir;
    uniform vec3 uSunCol;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uHorizonCol;    // Himmelsfarbe am Horizont (für das offene Meer ganz draußen)
    uniform vec2 uRim;           // Randdunst: von/bis Abstand zur Kartenmitte
    uniform sampler2D uMap;      // je Rasterpunkt: r Wasser ja/nein, g Abstand zum Ufer, b Geländehöhe, a Wald
    uniform vec3 uMapM;          // halbe Kantenlänge, Kachel, Rasterpunkte
    uniform vec2 uMapY;          // Höhe = x + b * y
    uniform float uRefl;         // 1 = Berge und Wald spiegeln sich
    varying vec3 vWorld;
    varying float vDepth;
    varying float vSea;          // 0 See/Bach, 1 Meer im Gebiet, 2 offenes Meer
    varying float vFoam;
    varying float vKind;         // 0 See … 1 Bach
    varying vec2 vFlow;
    #include <fog_pars_fragment>

    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // Rauschen mit Steigung: x Wert, yz Ableitung
    vec3 noised(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
        float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
        return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
    }
    float noise(vec2 p) { return noised(p).x; }
    vec2 mapUV(vec2 p) { return ((p + uMapM.x) / uMapM.y + 0.5) / uMapM.z; }
    // weich gerundet statt eckig: B-Spline aus vier Abfragen
    vec4 mapSoft(vec2 p) {
        vec2 g = (p + uMapM.x) / uMapM.y, i = floor(g), f = g - i, f2 = f * f, f3 = f2 * f;
        vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
        vec2 s0 = w0 + w1, s1 = w2 + w3, t0 = (i - 0.5 + w1 / s0) / uMapM.z, t1 = (i + 1.5 + w3 / s1) / uMapM.z;
        return (texture2D(uMap, t0) * s0.x + texture2D(uMap, vec2(t1.x, t0.y)) * s1.x) * s0.y + (texture2D(uMap, vec2(t0.x, t1.y)) * s0.x + texture2D(uMap, t1) * s1.x) * s1.y;
    }
    // zwei Wellenlagen, die gegeneinander wandern: Steigung der Oberfläche. Feines blendet aus, bevor es flimmert (px)
    vec2 ripple(vec2 p, float px) {
        vec2 t = vec2(uTime, -uTime);
        vec2 s = noised(p * 0.55 + t * 0.11).yz * 0.55 * 0.5;
        s += noised(p * 1.7 - t.yx * 0.22).yz * 1.7 * 0.22 * (1.0 - smoothstep(0.15, 0.5, px));
        s += noised(p * 4.6 + t * 0.4).yz * 4.6 * 0.07 * (1.0 - smoothstep(0.05, 0.18, px));
        return s;
    }
    void main() {
        vec2 p = vWorld.xz;
        float px = max(length(dFdx(p)), length(dFdy(p)));
        vec3 toCam = cameraPosition - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
        // ---- Uferlinie: rund und unregelmäßig, unabhängig vom Geländeraster ----
        vec4 map = vSea > 1.5 ? vec4(1.0, 1.0, 0.0, 0.0) : mapSoft(p);
        float wob = noise(p * 0.9 + 17.0) * 0.65 + noise(p * 2.7) * 0.35 - 0.5;
        float shore = map.r + wob * 0.16, sea = clamp(vSea, 0.0, 1.0), brook = clamp(vKind, 0.0, 1.0);
        float edge = mix(0.60, 0.36, brook), aa = max(fwidth(shore), 0.012);
        float cover = smoothstep(edge - aa, edge + aa, shore);
        if (vSea > 1.5) cover = 1.0;
        if (cover < 0.004) discard;

        // ---- Oberfläche ----
        float speed = length(vFlow);
        vec2 slope = ripple(p, px) * mix(0.09, 0.16, sea);
        float foam = 0.0;
        if (brook > 0.01) {
            // Strömung in zwei überblendeten Phasen: jede schiebt das Muster nur kurz mit. (Einfach „Ort minus Strömung mal Zeit“
            // verzerrte sich, wo benachbarte Punkte verschieden schnell fließen, mit jeder Minute weiter – bis nur noch Zacken blieben.)
            vec2 dir = speed > 0.001 ? vFlow / speed : vec2(1.0, 0.0), sl = vec2(0.0); float st = 0.0;
            for (int k = 0; k < 2; k++) {
                float ph = fract(uTime * 0.6 + float(k) * 0.5), w = 1.0 - abs(2.0 * ph - 1.0);
                vec2 q = p - vFlow * (ph - 0.5) * 1.7 + float(k) * 7.3;
                sl += w * (noised(q * 2.2).yz * 0.5 + noised(q * 5.5).yz * 0.45 * (1.0 - smoothstep(0.05, 0.16, px)));
                // Strähnen: entlang der Strömung verwischtes Rauschen
                float l = 0.0; for (int j = 0; j < 5; j++) l += noise((q + dir * (float(j) - 2.0) * 0.2) * 6.0);
                st += w * l * 0.2;
            }
            slope = mix(slope, sl * (0.10 + 0.10 * vFoam), brook);
            // Weißwasser: Strähnen an steilen Stellen, dazwischen bleibt dunkles Wasser
            float fine = noise(p * 9.0 - vFlow * fract(uTime * 0.6) * 1.7);
            foam = brook * (smoothstep(0.40 - 0.1 * vFoam, 0.85, st * 0.8 + fine * 0.2) * 0.85 + 0.22 * vFoam) * smoothstep(0.02, 0.4, vFoam);
        }
        vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
        float cosV = max(dot(N, V), 0.0), fres = 0.03 + 0.97 * pow(1.0 - cosV, 5.0);

        // ---- Wasserkörper: am Ufer sieht man auf den Grund, zur Mitte dunkel ----
        float deep = mix(smoothstep(0.12, 0.75, map.g + wob * 0.12), 0.25, brook);
        float bed = noise(p * 3.3) * 0.5 + noise(p * 8.0) * 0.5;
        vec3 body = mix(uShallow * (0.72 + 0.5 * bed), uDeep, deep);

        // ---- Spiegelung: Himmel, davor Berge und Wald aus der Höhenkarte ----
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 1.6, 0.0, 1.0));
        if (uRefl > 0.5 && vSea < 1.5 && brook < 0.5 && dist < 420.0) {
            float t = 2.0; vec3 r = normalize(vec3(R.x, max(R.y, 0.02), R.z));
            for (int i = 0; i < 20; i++) {
                vec3 q = vWorld + r * t; vec2 uv = mapUV(q.xz);
                if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
                vec4 m = texture2D(uMap, uv); float hh = uMapY.x + m.b * uMapY.y + m.a * 5.0;
                if (q.y + 0.7 < hh) {
                    float hs = uMapY.x + texture2D(uMap, mapUV(q.xz + uSunDir.xz * 5.0)).b * uMapY.y;
                    float lit = clamp(0.62 + (hh - m.a * 5.0 - hs) * 0.09, 0.3, 1.0);
                    vec3 land = mix(mix(vec3(0.50, 0.60, 0.76), vec3(0.93, 0.92, 0.92), lit), vec3(0.08, 0.15, 0.14), smoothstep(0.3, 0.7, m.a));
                    sky = mix(land, uHorizon, clamp(t / 700.0, 0.0, 0.6)); break;
                }
                t *= 1.34;
            }
        }
        vec3 col = mix(body, sky, clamp(fres * 0.95 + 0.05, 0.0, 1.0));
        col = col * (0.62 + 0.38 * uDay) + vec3(0.012, 0.022, 0.042) * (1.0 - uDay);
        // Sonnen- bzw. Mondglanz
        float rs = max(dot(R, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(rs, 420.0) * 0.9 + pow(rs, 60.0) * 0.10) * (0.25 + 0.75 * uDay);

        // ---- Rand: am See ein Saum aus dünnem Eis, am Meer auslaufende Wellen, am Bach vereiste Kanten ----
        vec3 light = mix(vec3(0.27, 0.33, 0.46), vec3(0.96), uDay);
        float rimW = mix(0.17, 0.09, brook), inner = edge + rimW + (noise(p * 1.6 + 40.0) - 0.5) * 0.14 * (1.0 - brook);
        float ice = (1.0 - sea) * (1.0 - smoothstep(inner - aa, inner + aa, shore));
        float frost = noise(p * 2.1 + 9.0) * 0.6 + noise(p * 7.0) * 0.4;
        vec3 iceCol = mix(vec3(0.50, 0.66, 0.74), vec3(0.88, 0.92, 0.96), smoothstep(0.35, 0.65, frost + 0.45 * (1.0 - smoothstep(edge, inner, shore)))) * light;
        col = mix(col, iceCol, ice * 0.88);
        float lip = (1.0 - sea) * (1.0 - smoothstep(0.0, 0.03 + aa, abs(shore - inner)));      // helle Bruchkante
        col = mix(col, vec3(0.92, 0.95, 0.98) * light, lip * 0.55);
        if (sea > 0.01 && vSea < 1.5) {
            float s = (shore - edge) * 7.0, run = 0.5 + 0.5 * sin(uTime * 0.9 + noise(p * 0.12) * 9.0);
            foam = max(foam, sea * (1.0 - smoothstep(0.25 + 0.7 * run, 0.55 + 0.8 * run, s)) * smoothstep(0.32, 0.6, noise(p * 3.0 + uTime * 0.2) * 0.6 + noise(p * 8.0) * 0.4 + 0.3 * (1.0 - s)));
        }
        foam *= 1.0 - ice;
        col = mix(col, vec3(0.90, 0.94, 0.97) * light, clamp(foam, 0.0, 1.0) * 0.9);

        float alpha = cover * mix(0.86, 1.0, max(max(deep, ice), max(foam, brook)));
        gl_FragColor = vec4(col, alpha);
        // derselbe weiche Dunst wie auf dem Gelände (SnowSurface.js) – sonst hebt sich das Wasser in der Ferne ab
        ${SOFT_FOG}
        #ifdef USE_FOG
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizonCol, smoothstep(uRim.x, uRim.y, length(vWorld.xz)));
        #endif
    }`;

/**
 * Wasserfläche bauen (nach prepareWater und nach allem, was das Gelände noch einebnet).
 * @returns {THREE.Group|null} mit userData.update(dt) und userData.setEnv({day, sunDir, sunColor, zenith, horizon})
 */
export function buildWater(world, gridSize, info, opts = {}) {
    const { heightmap, landcover } = world;
    const { groups, groupOf, surface, h0, hScale } = info;
    const tile = opts.tileSize ?? 1;
    const G = gridSize;
    const half = ((G - 1) * tile) / 2;
    if (!groups.length) return null;
    const isW = (x, y) => x >= 0 && y >= 0 && x < G && y < G && landcover[y * G + x] === WATER;

    let big = null;                                       // Küstenlevel: das größte Gewässer ist das Meer
    if (opts.sea) for (const g of groups) if (g.lake && (!big || g.pts.length > big.pts.length)) big = g;
    // Eckpunkte: Wasserpunkte und ihr Ufersaum (Landpunkte direkt neben Wasser)
    const vIndex = new Map();
    const pos = [], aDepth = [], aSea = [], aFoam = [], aKind = [], aFlow = [];
    const vertex = (x, y) => {
        const i = y * G + x;
        let vi = vIndex.get(i);
        if (vi !== undefined) return vi;
        const water = landcover[i] === WATER;
        const ground = (heightmap[i] || 0) * hScale;
        let ySurf, kind = 0;
        if (water) {
            ySurf = surface[i];
            kind = groups[groupOf[i]].lake ? 0 : 1;
        } else {
            // Ufersaum: Spiegelhöhe der angrenzenden Wasserpunkte (Mittel) – die Fläche taucht
            // dort unter das Gelände, statt die Böschung hinaufzulaufen
            let sum = 0, n = 0, river = 0;
            for (const [dx, dy] of NEIGH8) {
                if (!isW(x + dx, y + dy)) continue;
                const j = (y + dy) * G + (x + dx);
                sum += surface[j]; n++;
                if (!groups[groupOf[j]].lake) river++;
            }
            ySurf = n ? sum / n : ground;
            kind = river > 0 ? 1 : 0;
        }
        // Strömung: Gefälle des ursprünglichen Geländes (nur im Bach)
        let fx = 0, fz = 0, foam = 0;
        if (kind === 1) {
            const xa = Math.max(0, x - 2), xb = Math.min(G - 1, x + 2), ya = Math.max(0, y - 2), yb = Math.min(G - 1, y + 2);
            const gx = (h0[y * G + xa] - h0[y * G + xb]) * hScale / ((xb - xa) * tile || 1);
            const gz = (h0[ya * G + x] - h0[yb * G + x]) * hScale / ((yb - ya) * tile || 1);
            const slope = Math.hypot(gx, gz);
            const sp = Math.max(0.35, Math.min(1.7, 0.35 + slope * 3.2));     // Fließtempo
            if (slope > 1e-5) { fx = gx / slope * sp; fz = gz / slope * sp; }
            foam = sm01((slope - 0.16) / 0.34);                               // Stromschnellen
        }
        vi = pos.length / 3;
        vIndex.set(i, vi);
        pos.push(x * tile - half, ySurf, y * tile - half);
        aDepth.push(ySurf - ground);
        aSea.push(big && ySurf === big.level ? 1 : 0);
        aFoam.push(foam);
        aKind.push(kind);
        aFlow.push(fx, fz);
        return vi;
    };

    const index = [];
    for (let y = 0; y < G - 1; y++) {
        for (let x = 0; x < G - 1; x++) {
            const w00 = isW(x, y), w10 = isW(x + 1, y), w01 = isW(x, y + 1), w11 = isW(x + 1, y + 1);
            if (!(w00 || w10 || w01 || w11)) continue;
            const a = vertex(x, y), b = vertex(x + 1, y), c = vertex(x + 1, y + 1), d = vertex(x, y + 1);
            // Diagonale so legen, dass sie zwei Wasserpunkte verbindet – sonst reißt ein
            // schräg laufender Bach an jeder Kachel zu einzelnen Rauten auf
            const alongAC = (w00 && w11) && !(w10 && w01);
            const alongBD = (w10 && w01) && !(w00 && w11);
            // im offenen Wasser dieselbe Teilung wie das Geländenetz, sonst stechen an Stufen Dreiecke des Bodens durch
            if (!alongAC || alongBD) index.push(a, d, b, b, d, c);
            else index.push(a, c, b, a, d, c);
        }
    }
    if (!index.length) return null;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(aDepth, 1));
    geo.setAttribute('aSea', new THREE.Float32BufferAttribute(aSea, 1));
    geo.setAttribute('aFoam', new THREE.Float32BufferAttribute(aFoam, 1));
    geo.setAttribute('aKind', new THREE.Float32BufferAttribute(aKind, 1));
    geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(aFlow, 2));
    geo.setIndex(index);

    // Karte für den Shader: Wasser, Uferabstand, Höhe, Wald (Uferform, Tiefe und Spiegelung)
    let yLo = Infinity, yHi = -Infinity; for (let i = 0; i < G * G; i++) { const v = heightmap[i]; if (v < yLo) yLo = v; if (v > yHi) yHi = v; }
    const px = new Uint8Array(G * G * 4), kY = 255 / ((yHi - yLo) || 1);
    for (let i = 0; i < G * G; i++) { const c = landcover[i]; if (c === WATER) { px[i * 4] = 255; px[i * 4 + 1] = Math.min(6, info.shore[i] || 6) * 42; } px[i * 4 + 2] = (heightmap[i] - yLo) * kY; px[i * 4 + 3] = c === 1 || c === 5 || c === 6 ? 255 : 0; }
    const map = new THREE.DataTexture(px, G, G, THREE.RGBAFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 },
        uDay: { value: 1 },
        uSunDir: { value: new THREE.Vector3(-0.4, 0.8, 0.4).normalize() },
        uSunCol: { value: new THREE.Color(1.0, 0.96, 0.86) },
        uZenith: { value: new THREE.Color(0.30, 0.50, 0.74) },
        uHorizon: { value: new THREE.Color(0.74, 0.84, 0.92) },
        uDeep: { value: new THREE.Color(0.035, 0.12, 0.18) },
        uShallow: { value: new THREE.Color(0.16, 0.28, 0.33) },
        uHorizonCol: { value: new THREE.Color(0.86, 0.91, 0.95) },
        uRim: { value: new THREE.Vector2(opts.rim ? opts.rim[0] : 1e8, opts.rim ? opts.rim[1] : 2e8) },
        uHaze: hazeUniform(),
        uMap: { value: null }, uMapM: { value: new THREE.Vector3(half, tile, G) }, uMapY: { value: new THREE.Vector2(yLo * hScale, (yHi - yLo) * hScale) }, uRefl: { value: 1 }
    }]);
    uniforms.uMap.value = map;
    const mat = new THREE.ShaderMaterial({
        uniforms, vertexShader: VERT, fragmentShader: FRAG,
        transparent: true, depthWrite: false, fog: true,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;                        // nach dem Gelände, vor Schneeflocken und Glas

    const group = new THREE.Group();
    group.add(mesh);
    // Offenes Meer (Küstenlevel): hinter dem erzeugten Gebiet läuft der Spiegel als ruhige Fläche bis
    // zum Horizont weiter. opts.sea = { zMax: bis zu dieser Welt-Z-Lage reicht das Meer, reach: Halbmesser }
    if (opts.sea) {
        if (big && Number.isFinite(big.level)) {
            const y = big.level, hO = half, R = opts.sea.reach, zMax = Math.min(opts.sea.zMax, R);
            const quads = [[-R, -R, -hO, zMax], [hO, -R, R, zMax], [-hO, -R, hO, -hO]];       // links, rechts, davor
            const sp = [], si = [];
            for (const [x0, z0, x1, z1] of quads) {
                if (x1 <= x0 || z1 <= z0) continue;
                const b = sp.length / 3;
                sp.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
                si.push(b, b + 2, b + 1, b, b + 3, b + 2);
            }
            const n = sp.length / 3;
            if (n) {
                const sg = new THREE.BufferGeometry();
                sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
                sg.setAttribute('aDepth', new THREE.Float32BufferAttribute(new Float32Array(n).fill(2), 1));
                sg.setAttribute('aSea', new THREE.Float32BufferAttribute(new Float32Array(n).fill(2), 1));
                sg.setAttribute('aFoam', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
                sg.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
                sg.setAttribute('aFlow', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
                sg.setIndex(si);
                // ohne Tiefenversatz: aus großer Entfernung schöbe er die Fläche sonst über flaches Land
                const far = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, fog: true }); far.uniforms = uniforms;
                const sea = new THREE.Mesh(sg, far);
                sea.frustumCulled = false; sea.renderOrder = 2;
                group.add(sea);
                group.userData.seaLevel = y;
            }
        }
    }
    group.userData.update = (dt) => { uniforms.uTime.value = (uniforms.uTime.value + dt) % 3600; };
    group.userData.setReflect = (on) => { uniforms.uRefl.value = on ? 1 : 0; };
    /** Tageslicht nachführen (Himmel spiegelt sich im Wasser). */
    group.userData.setEnv = (env) => {
        if (env.day != null) uniforms.uDay.value = env.day;
        if (env.sunDir) uniforms.uSunDir.value.copy(env.sunDir).normalize();
        if (env.sunColor) uniforms.uSunCol.value.copy(env.sunColor);
        if (env.zenith) uniforms.uZenith.value.copy(env.zenith);
        if (env.horizon) { uniforms.uHorizon.value.copy(env.horizon); uniforms.uHorizonCol.value.copy(env.horizon); }
    };
    return group;
}
