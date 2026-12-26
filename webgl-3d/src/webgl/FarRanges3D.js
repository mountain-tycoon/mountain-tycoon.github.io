// ============================================================
// GEBIRGSKETTEN HINTER DEM SPIELFELD (Dez. 2026, Wunsch: „Hintergrundlandschaft optimieren“).
// Die Landschaftsformel lieferte in der Ferne nur weiche, gleich hohe Hügel. Hier kommen echte Ketten dazu: Kammrauschen
// (scharfe Grate, die sich verzweigen) auf die vorhandene Höhe AUFGESETZT – erst ein Stück hinter der Kante, nach außen höher.
// Die Landschaftserzeugung (terrainGen.js) bleibt unberührt, Spielstände gelten also weiter.
// Dazu backt `bakeRelief` Normale und Mulden der ganzen Ferne in EINE Textur: das Netz darf grob bleiben, Grate und Rinnen
// zeichnet das Schnee-Material je Bildpunkt (SnowSurface.js, `SNOW_RANGES`).
// ============================================================
import * as THREE from 'three';

/**
 * Charakter je Gebiet: amp = Höhe der Ketten im Verhältnis zum Gebietsgipfel, len = Abstand der Ketten (Welteinheiten),
 * soft = 0 schroff … 1 rundes Mittelgebirge, mesa = Wandstufen (Dolomiten, Fjord-Klötze), cone = einzelner Vulkankegel
 */
const STYLES = {
    mittelgebirge: { amp: 1.35, len: 430, soft: 0.9 },
    vorland:       { amp: 1.25, len: 560, soft: 0.3 },
    schweiz:       { amp: 1.7, len: 620, soft: 0 },
    frankreich:    { amp: 1.65, len: 540, soft: 0 },
    alpen:         { amp: 1.6, len: 560, soft: 0.08 },
    italien:       { amp: 1.45, len: 500, soft: 0, mesa: 0.8 },
    norwegen:      { amp: 1.0, len: 480, soft: 0.25, mesa: 0.35 },
    rockies:       { amp: 1.4, len: 600, soft: 0.05, mesa: 0.2 },
    kanada:        { amp: 1.45, len: 560, soft: 0.05 },
    anden:         { amp: 1.6, len: 680, soft: 0.05 },
    japan:         { amp: 0.6, len: 600, soft: 0.75, cone: 1.9 }
};
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Gradientenrauschen mit eigener Würfeltabelle, rund −0,7…0,7 */
function makeNoise(seed) {
    const perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
    let s = (seed * 7919 + 12345) >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 256; i++) { perm[i] = i; const a = rnd() * 6.28318; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
    return (x, y) => {
        const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255;
        const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
        const a = perm[perm[xi] + yi], b = perm[perm[xi + 1] + yi], c = perm[perm[xi] + yi + 1], d = perm[perm[xi + 1] + yi + 1];
        const p = (gx[a] * fx + gy[a] * fy) * (1 - u) + (gx[b] * (fx - 1) + gy[b] * fy) * u;
        const q = (gx[c] * fx + gy[c] * (fy - 1)) * (1 - u) + (gx[d] * (fx - 1) + gy[d] * (fy - 1)) * u;
        return p * (1 - v) + q * v;
    };
}

/**
 * @param levelId Level, seed Startwert, half halbe Kantenlänge des Spielfelds, start Abstand zur Kante, ab dem es losgeht,
 * rim Reichweite des Netzes, top Höhe des Gebietsgipfels über dem Tal (alles in Welteinheiten), weight(wx, wz) 0…1 (Gewässer und Meer freihalten)
 * lo Talhöhe
 * @returns (wx, wz, Grundhöhe) → zusätzliche Höhe in Welteinheiten (auch negativ: Kuppen der Formel über der Obergrenze werden gekappt)
 */
export function makeRanges({ levelId, seed = 7, half, start, top, weight, rim = 1e9, lo = 0 }) {
    const st = STYLES[levelId] || STYLES.alpen, noise = makeNoise(seed), A = st.amp * top, f0 = 1 / st.len;
    // Vulkankegel: steht frei, schräg hinter dem Gebiet
    const ca = (seed % 628) / 100, cone = st.cone ? { x: Math.cos(ca) * half * 2.4, z: Math.sin(ca) * half * 2.4, r: half * 1.15, h: st.cone * top } : null;
    // „Das umliegende Gebirge darf nur vereinzelt massiver sein“ (Urteil des Nutzers): überall bleiben die Ketten unter dem eigenen Gipfel,
    // nur an zwei Stellen rund um das Gebiet steht ein hoher Stock
    const stocks = [0, 1].map((i) => { const a = ((seed * 0.37 + i * 2.5) % 6.283), r = half * (2.1 + i * 0.35); return { x: Math.cos(a) * r, z: Math.sin(a) * r, r: half * (0.75 - i * 0.12) }; });
    return (wx, wz, y0) => {
        const d = Math.max(Math.abs(wx), Math.abs(wz)) - half;
        if (d <= start) return 0;
        // ganz außen laufen sie aus, bevor das Gelände in die Horizontfarbe übergeht (sonst stünden blasse Geisterberge vor dem Himmel)
        const w0 = (weight ? weight(wx, wz) : 1) * (1 - sm(rim * 0.62, rim * 0.78, Math.hypot(wx, wz)));
        if (w0 <= 0.001) return 0;
        // nahe der Kante niedrig (sie sollen das Gebiet rahmen, nicht verdecken), nach außen voll
        const prof = 0.34 * sm(start, start + 210, d) + 0.66 * sm(200, 720, d);
        const px = wx * f0 + noise(wx * f0 * 0.8 + 5.2, wz * f0 * 0.8) * 0.55, pz = wz * f0 + noise(wx * f0 * 0.8 - 9.1, wz * f0 * 0.8 + 3.7) * 0.55;
        let a = 1, f = 1, w = 1, s = 0;
        for (let o = 0; o < 6; o++) {
            const n = noise(px * f + o * 17.3, pz * f - o * 11.9);
            let r = 1 - Math.min(1, Math.abs(n) * 2.1); r = r * r;
            const b = 0.5 + n * 0.75;                              // rund statt gratig
            const v = r + (b * 0.95 - r) * st.soft;
            s += v * a * w;
            w = Math.min(1, v * 1.5 + 0.06); a *= o ? 0.47 : 0.42 - st.soft * 0.12; f *= 2.07;
        }
        s /= 1.5;
        if (st.mesa) { const t = sm(0.3, 0.44, s) * 0.55 + sm(0.62, 0.72, s) * 0.3 + s * 0.3; s += (t - s) * st.mesa; }
        let stock = 0; for (const q of stocks) stock = Math.max(stock, 1 - sm(0.25, 1, Math.hypot(wx - q.x, wz - q.z) / q.r));
        const big = 0.4 + 0.24 * sm(-0.35, 0.4, noise(wx * f0 * 0.31 + 40, wz * f0 * 0.31 - 23)) + 0.6 * stock;
        let h = A * prof * big * s;
        if (cone) { const q = Math.hypot(wx - cone.x, wz - cone.z) / cone.r; if (q < 1) { const k = Math.pow(1 - q, 1.75) * cone.h * (1 + noise(wx * 0.02, wz * 0.02) * 0.1 * q); h = Math.max(h, Math.min(k, cone.h * 0.9)) + Math.min(h, k) * 0.25; } }
        // Obergrenze im Verhältnis zum eigenen Gipfel: fast überall darunter, nur die beiden Stöcke (und der Vulkan) dürfen darüber hinaus.
        // Dafür sinken die breiten Hügel der Formel ab (die Höhe tragen die Grate); gestaucht wird nur die Spitze – alles
        // weich zu stauchen ergab Dünen
        const cq = cone ? Math.max(0, 1 - Math.hypot(wx - cone.x, wz - cone.z) / cone.r) : 0, ramp = sm(start, start + 220, d) * Math.min(1, w0 * 3);
        const cap = top * (1 + Math.max(0.45 * stock, 0.65 * sm(0, 0.5, cq))), knee = cap * 0.78, sum = Math.max(0, y0 - lo) * (1 - 0.5 * ramp) + h * w0;
        const out = sum > knee ? knee + (cap - knee) * (1 - Math.exp(-(sum - knee) / (cap - knee))) : sum;
        return h * w0 + (out - h * w0 - Math.max(0, y0 - lo)) * ramp;
    };
}

/**
 * Höhenfeld der ganzen Ferne → Textur: RG = Normale (x, z), B = Mulde/Grat (0,5 = eben).
 * @param heightFn (wx, wz) → { fine } Höhe; ext halbe Kantenlänge der Textur, n Auflösung, base grobe Grundhöhe (wird interpoliert)
 */
export function bakeRelief({ ext, n, base, lift }) {
    const step = 2 * ext / n, CS = 8, cn = n / CS + 2, B = new Float32Array(cn * cn), H = new Float32Array(n * n);
    for (let y = 0; y < cn; y++) for (let x = 0; x < cn; x++) B[y * cn + x] = base((x * CS + 0.5) * step - ext, (y * CS + 0.5) * step - ext);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x / CS, fy = y / CS, x0 = fx | 0, y0 = fy | 0, u = fx - x0, v = fy - y0, i = y0 * cn + x0;
        H[y * n + x] = (B[i] * (1 - u) + B[i + 1] * u) * (1 - v) + (B[i + cn] * (1 - u) + B[i + cn + 1] * u) * v ; H[y * n + x] += lift((x + 0.5) * step - ext, (y + 0.5) * step - ext, H[y * n + x]);
    }
    // weite Umgebungshöhe (zwei Kastenfilter hintereinander): wer darunter liegt, liegt in einer Mulde
    const blur = (src, r) => {
        const t = new Float32Array(n * n), o = new Float32Array(n * n), k = 1 / (2 * r + 1), cl = (i) => (i < 0 ? 0 : i >= n ? n - 1 : i);
        for (let y = 0; y < n; y++) { let s = 0; for (let i = -r; i <= r; i++) s += src[y * n + cl(i)]; for (let x = 0; x < n; x++) { t[y * n + x] = s * k; s += src[y * n + cl(x + r + 1)] - src[y * n + cl(x - r)]; } }
        for (let x = 0; x < n; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[cl(i) * n + x]; for (let y = 0; y < n; y++) { o[y * n + x] = s * k; s += t[cl(y + r + 1) * n + x] - t[cl(y - r) * n + x]; } }
        return o;
    };
    const wide = blur(H, Math.max(2, Math.round(26 / step))), px = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x, xl = x ? i - 1 : i, xr = x < n - 1 ? i + 1 : i, yu = y ? i - n : i, yd = y < n - 1 ? i + n : i;
        const dx = (H[xr] - H[xl]) / (2 * step), dz = (H[yd] - H[yu]) / (2 * step), l = 1 / Math.sqrt(1 + dx * dx + dz * dz);
        px[i * 4] = 127.5 - dx * l * 127.5; px[i * 4 + 1] = 127.5 - dz * l * 127.5; px[i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + (H[i] - wide[i]) * 7)); px[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
}

/**
 * Ferne Dörfer: verschneite Häuser und ein Kirchturm in den Tälern, nachts mit Lichtpunkten. Zwei Zeichenaufrufe für alle.
 * @param spots [{ x, y, z, yaw, s, church }]
 */
export function makeFarVillages(spots, fogChunk) {
    const g = new THREE.Group(); g.userData.setNight = () => {};
    if (!spots.length) return g;
    const pos = [], col = [], tri = (c, ...p) => { pos.push(...p); for (let i = 0; i < 3; i++) col.push(...c); };
    const quad = (c, a, b, d, e) => { tri(c, ...a, ...b, ...d); tri(c, ...a, ...d, ...e); };
    const W = 1.1, D = 1.5, H = 1.1, R = 1.95, wall = [0.62, 0.5, 0.38], base = [0.86, 0.84, 0.8], snow = [0.93, 0.95, 0.99], o = 0.25;
    for (const [y0, y1, c] of [[-1.2, 0.5, base], [0.5, H, wall]]) { quad(c, [-W, y0, D], [W, y0, D], [W, y1, D], [-W, y1, D]); quad(c, [W, y0, -D], [-W, y0, -D], [-W, y1, -D], [W, y1, -D]); quad(c, [W, y0, D], [W, y0, -D], [W, y1, -D], [W, y1, D]); quad(c, [-W, y0, -D], [-W, y0, D], [-W, y1, D], [-W, y1, -D]); }
    tri(wall, -W, H, D, W, H, D, 0, R, D); tri(wall, W, H, -D, -W, H, -D, 0, R, -D);
    quad(snow, [W + o, H - 0.15, D + o], [W + o, H - 0.15, -D - o], [0, R + 0.12, -D - o], [0, R + 0.12, D + o]); quad(snow, [-W - o, H - 0.15, -D - o], [-W - o, H - 0.15, D + o], [0, R + 0.12, D + o], [0, R + 0.12, -D - o]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', fogChunk); };
    mat.customProgramCacheKey = () => 'far-house';
    const im = new THREE.InstancedMesh(geo, mat, spots.length), m = new THREE.Object3D(), lp = [], lc = [];
    spots.forEach((s, i) => {
        m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; if (s.church) m.scale.set(s.s * 0.6, s.s * 3.4, s.s * 0.45); else m.scale.setScalar(s.s);       // Kirchturm: derselbe Baukörper, schmal und hoch
        m.updateMatrix(); im.setMatrixAt(i, m.matrix);
        for (let k = 0; k < 2; k++) { const a = s.yaw + k * 2.4; lp.push(s.x + Math.sin(a) * 1.6 * s.s, s.y + 0.7 * s.s, s.z + Math.cos(a) * 1.6 * s.s); const w = ((i * 37 + k * 11) % 10) / 10; lc.push(0.95, 0.5 + w * 0.14, 0.17 + w * 0.16); }
    });
    g.add(im);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    const lm = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const lights = new THREE.Points(lg, lm); lights.visible = false; g.add(lights);
    g.userData = { count: spots.length, hide: (hit) => { const e = im.instanceMatrix.array; spots.forEach((s, i) => { if (e[i * 16 + 13] > -9000 && hit(s.x, s.z)) { e.fill(0, i * 16, i * 16 + 12); e[i * 16 + 13] = -9999; for (let k = 0; k < 2; k++) lg.attributes.position.setY(i * 2 + k, -9999); } }); im.instanceMatrix.needsUpdate = lg.attributes.position.needsUpdate = true; }, setNight: (dark) => { lights.visible = dark > 0.05; lm.opacity = Math.min(0.75, dark); }, dispose: () => { geo.dispose(); mat.dispose(); lg.dispose(); lm.dispose(); } };
    return g;
}
