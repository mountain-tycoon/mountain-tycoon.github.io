// Schienenbahnen: Zahnradbahn (als Lift den Berg hinauf) und Talbahn (verbindet Orte im Flachen).
// Die Szene liefert die Trasse als Höhenprofil (`prof`): je Stützpunkt die Gleishöhe `ys`, den Boden `gs` und die Art
// des Abschnitts `types` ('s' = auf dem Boden, 'b' = Brücke, 't' = Tunnel). Hier entsteht daraus alles Sichtbare:
// Schotterbett, Schwellen, Schienen (bei der Zahnradbahn mit Zahnstange), Fahrleitung, gemauerte Viadukte,
// Tunnelportale, zwei Bahnhöfe und zwei Züge, die sich an einer Ausweiche in der Streckenmitte begegnen.
// Alles Feste wird je Material zu einem Netz verschmolzen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const MATS = {
    ballast: std(0xa39c92, { roughness: 1 }), sleeper: std(0x7a6048, { roughness: 0.95 }), rail: std(0xb4bcc4, { roughness: 0.4, metalness: 0.3 }),
    rack: std(0x3c4148, { roughness: 0.5, metalness: 0.6 }), stone: std(0xb9b2a6, { roughness: 0.95 }), stoneDk: std(0x938d83, { roughness: 0.95 }),
    dark: std(0x101216, { roughness: 1 }), steel: std(0x3a4048, { roughness: 0.55, metalness: 0.4 }), wire: std(0x23272d, { roughness: 0.6, metalness: 0.5 }),
    wood: std(0x8a5a34, { roughness: 0.85 }), woodDk: std(0x4a3222, { roughness: 0.9 }), wall: std(0xe9e4d8, { roughness: 0.8 }), roof: std(0x5a4034, { roughness: 0.8 }),
    snow: std(0xf4f7fb, { roughness: 0.95 }), glow: std(0xfff2c4, { emissive: 0xffd98a, emissiveIntensity: 0.9 }), plat: std(0xb9b6ae, { roughness: 0.9 }),
    yellow: std(0xf2c21c), glass: std(0x1d2b3a, { roughness: 0.15, metalness: 0.6 }), red: std(0xd4362c), sign: std(0x1d4ed8, { emissive: 0x12318c, emissiveIntensity: 0.4 }),
};
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Triebwagen: Kasten mit Fensterband, Türen, Dach mit Stromabnehmer, Drehgestelle, Stirnlampen. Nase nach +z. */
function makeRailCar(paint, opts = {}) {
    const g = new THREE.Group();
    const L = opts.len || 5.0, W = 1.5, H = 1.55, Y0 = 0.42;
    const body = std(paint, { roughness: 0.45, metalness: 0.15 }), cream = std(opts.band ?? 0xf1ead8, { roughness: 0.5 });
    const parts = new Map();
    const _o = new THREE.Object3D();
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix(); geo.applyMatrix4(_o.matrix); if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo); };
    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    box(body, W, H * 0.46, L, 0, Y0 + H * 0.23, 0);                                   // Brüstung
    box(cream, W, H * 0.4, L, 0, Y0 + H * 0.66, 0);                                   // Fensterband (hell)
    box(body, W + 0.02, 0.06, L + 0.02, 0, Y0 + H * 0.47, 0);                         // Zierleiste
    box(MATS.steel, W + 0.04, 0.12, L + 0.04, 0, Y0 + H * 0.88, 0);                   // Dachkante
    put(new THREE.CylinderGeometry(W * 0.62, W * 0.62, L, 12, 1, false, -0.95, 1.9), MATS.snow, 0, Y0 + H * 0.5, 0, Math.PI / 2, 0, 0);   // gewölbtes Dach (verschneit)
    const nW = Math.round(L / 0.72);
    for (let i = 0; i < nW; i++) {
        const z = -L / 2 + L * (i + 0.5) / nW, door = i === 1 || i === nW - 2;
        for (const sx of [-1, 1]) {
            if (door) { box(MATS.steel, 0.03, H * 0.78, 0.5, sx * (W / 2 + 0.01), Y0 + H * 0.45, z); box(MATS.glass, 0.035, H * 0.3, 0.34, sx * (W / 2 + 0.012), Y0 + H * 0.66, z); }
            else box(MATS.glass, 0.03, H * 0.3, L / nW * 0.74, sx * (W / 2 + 0.008), Y0 + H * 0.66, z);
        }
    }
    for (const sz of [-1, 1]) {
        box(MATS.glass, W * 0.78, H * 0.32, 0.03, 0, Y0 + H * 0.66, sz * (L / 2 + 0.008));                       // Stirnfenster
        for (const sx of [-1, 1]) box(MATS.glow, 0.14, 0.1, 0.03, sx * W * 0.32, Y0 + H * 0.2, sz * (L / 2 + 0.012));
        box(MATS.steel, W * 0.9, 0.14, 0.16, 0, Y0 + 0.02, sz * (L / 2 + 0.06));                                  // Puffer
        // Drehgestell mit Rädern
        box(MATS.steel, W * 0.72, 0.2, 1.3, 0, 0.26, sz * L * 0.3);
        for (const wz of [-0.42, 0.42]) for (const sx of [-1, 1]) put(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 10), MATS.rack, sx * 0.42, 0.2, sz * L * 0.3 + wz, 0, 0, Math.PI / 2);
    }
    box(MATS.steel, W * 0.6, 0.16, L * 0.5, 0, Y0 - 0.06, 0);                                                    // Unterflurkasten
    if (opts.panto !== false) {                                                                                   // Stromabnehmer
        box(MATS.steel, 0.5, 0.05, 0.7, 0, Y0 + H * 1.02, L * 0.2);
        for (const sx of [-1, 1]) { box(MATS.wire, 0.03, 0.7, 0.03, sx * 0.14, Y0 + H * 1.02 + 0.32, L * 0.2 - 0.12, 0.45); box(MATS.wire, 0.03, 0.7, 0.03, sx * 0.14, Y0 + H * 1.02 + 0.32, L * 0.2 + 0.12, -0.45); }
        box(MATS.wire, 0.9, 0.03, 0.05, 0, Y0 + H * 1.02 + 0.62, L * 0.2);
    }
    for (const [mat, geos] of parts) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; g.add(m); }
    g.userData.dims = { W, H, L, floorY: Y0 + 0.04 };
    return g;
}

/**
 * @param a,b    Endpunkte (Welt); a ist die Talstation bzw. der erste Bahnhof
 * @param prof   { ys, gs, types } – siehe oben, gleichmäßig von a nach b verteilt
 * @param opts   { rack: Zahnradbahn, color, name }
 */
export function makeRailway(a, b, prof, opts = {}) {
    const group = new THREE.Group();
    const rack = !!opts.rack;
    const n = prof.ys.length - 1;
    const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), len = dir.length();
    dir.normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x), yaw = Math.atan2(dir.x, dir.z);
    const pts = prof.ys.map((y, i) => new THREE.Vector3(a.x + dir.x * len * i / n, y, a.z + dir.z * len * i / n));
    const curve = new THREE.CatmullRomCurve3(pts);
    const LOOP = 1.15;                                       // seitlicher Versatz der Ausweiche
    const loopAt = (t) => smooth(1 - Math.abs(t - 0.5) / Math.min(0.2, 14 / len));     // 0 = eingleisig, 1 = volle Ausweiche
    const typeAt = (t) => prof.types[Math.max(0, Math.min(n, Math.round(t * n)))];
    const bins = new Map();
    const _o = new THREE.Object3D(), _f = new THREE.Matrix4(), _m = new THREE.Matrix4();
    const push = (geo, mat) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(geo); };
    /** Rahmen an Streckenpunkt t (Ursprung auf Schienenoberkante-Bett, x quer, z in Fahrtrichtung, der Steigung folgend). */
    const frameAt = (t) => {
        const p = curve.getPoint(Math.max(0, Math.min(1, t))), tg = curve.getTangent(Math.max(0, Math.min(1, t)));
        _o.position.copy(p); _o.rotation.set(-Math.atan2(tg.y, Math.hypot(tg.x, tg.z)), yaw, 0, 'YXZ'); _o.updateMatrix(); _f.copy(_o.matrix);
        return p;
    };
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix(); geo.applyMatrix4(_m.multiplyMatrices(_f, _o.matrix)); push(geo, mat); };
    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);

    // ===== GLEIS =====
    const STEP = 1.0, nS = Math.max(4, Math.round(len / STEP));
    for (let i = 0; i < nS; i++) {
        const t = (i + 0.5) / nS, ty = typeAt(t);
        if (ty === 't') continue;                                           // im Berg sieht es niemand
        frameAt(t);
        const lp = loopAt(t), segL = len / nS * 1.04;
        const offs = lp > 0.02 ? [-LOOP * lp, LOOP * lp] : [0];
        // Bett bzw. Brückenplatte
        const half = 0.95 + LOOP * lp;
        if (ty === 'b') { box(MATS.stone, half * 2 + 0.5, 0.34, segL, 0, -0.2, 0); for (const sx of [-1, 1]) { box(MATS.stoneDk, 0.16, 0.5, segL, sx * (half + 0.2), 0.2, 0); if (i % 2 === 0) box(MATS.stoneDk, 0.22, 0.62, 0.22, sx * (half + 0.2), 0.26, 0); } }
        else { box(MATS.ballast, half * 2, 0.22, segL, 0, -0.06, 0); box(MATS.ballast, half * 2 + 0.7, 0.1, segL, 0, -0.16, 0); }
        for (const ox of offs) {
            for (const dz of [-0.25, 0.25]) box(MATS.sleeper, 1.25, 0.08, 0.2, ox, 0.07, dz * segL * 0.96);
            for (const sx of [-1, 1]) box(MATS.rail, 0.06, 0.09, segL, ox + sx * 0.42, 0.15, 0);
            if (rack) { box(MATS.rack, 0.1, 0.07, segL, ox, 0.14, 0); for (const dz of [-0.375, -0.125, 0.125, 0.375]) box(MATS.rack, 0.12, 0.05, 0.06, ox, 0.19, dz * segL); }
        }
        // Fahrleitungsmast mit Ausleger alle paar Meter
        if (i % 7 === 3) {
            const mx = -(half + 0.45);
            box(MATS.steel, 0.12, 3.3, 0.12, mx, 1.6, 0); box(MATS.stoneDk, 0.34, 0.3, 0.34, mx, 0.0, 0);
            for (const ox of offs) { box(MATS.steel, Math.abs(ox - mx) + 0.1, 0.06, 0.06, (mx + ox) / 2, 3.05, 0); box(MATS.steel, 0.04, 0.34, 0.04, ox, 2.88, 0); }
            box(MATS.steel, 0.05, 1.0, 0.05, mx + 0.4, 2.7, 0, 0, 0, -0.9);
        }
        for (const ox of offs) box(MATS.wire, 0.025, 0.025, segL, ox, 2.7, 0);                 // Fahrdraht
    }

    // ===== VIADUKTE: gemauerte Pfeiler mit Bögen =====
    const ARCH = 5.0;
    for (let i = 0; i < nS; i++) {
        const t = (i + 0.5) / nS;
        if (typeAt(t) !== 'b') continue;
        const k = Math.round(t * len / ARCH);
        if (Math.abs(t * len - k * ARCH) > len / nS * 0.5) continue;                          // ein Pfeiler je Bogenweite
        const p = curve.getPoint(t), gi = Math.max(0, Math.min(n, Math.round(t * n))), gy = prof.gs[gi], h = p.y - 0.36 - gy;
        if (h < 0.6) continue;
        _o.position.set(p.x, 0, p.z); _o.rotation.set(0, yaw, 0); _o.updateMatrix(); _f.copy(_o.matrix);
        const half = 0.95 + LOOP * loopAt(t) + 0.25;
        put(new THREE.BoxGeometry(half * 2, h + 1.2, 0.9), MATS.stone, 0, gy + h / 2 - 0.6, 0);
        put(new THREE.BoxGeometry(half * 2 + 0.3, 0.3, 1.2), MATS.stoneDk, 0, gy + 0.15, 0);
        put(new THREE.BoxGeometry(half * 2 + 0.2, 0.22, 1.1), MATS.stoneDk, 0, p.y - 0.75, 0);
        // Bogenansatz zu beiden Seiten (halber Bogen aus drei Keilsteinen)
        if (h > 2) for (const sz of [-1, 1]) for (let q = 0; q < 3; q++) { const an = (q + 0.5) / 3 * Math.PI / 2; put(new THREE.BoxGeometry(half * 2, 0.5, 0.95), MATS.stone, 0, p.y - 0.62 - (1 - Math.sin(an)) * 1.5, sz * (0.45 + (1 - Math.cos(an)) * ARCH * 0.42), sz * (Math.PI / 2 - an) * 0.9); }
    }

    // ===== TUNNELPORTALE: wo die Strecke in den Berg geht bzw. herauskommt =====
    for (let i = 1; i <= n; i++) {
        const t0 = prof.types[i - 1], t1 = prof.types[i];
        if ((t0 === 't') === (t1 === 't')) continue;
        const into = t1 === 't';                                            // in Fahrtrichtung a→b hinein?
        const pp = curve.getPoint((i - 0.5) / n);
        _o.position.copy(pp); _o.rotation.set(0, yaw, 0); _o.updateMatrix(); _f.copy(_o.matrix);          // Portale stehen lotrecht
        const lp = loopAt((i - 0.5) / n), w = 1.5 + LOOP * lp, s = into ? 1 : -1;
        box(MATS.dark, w * 2, 3.3, 0.5, 0, 1.6, s * 0.7);                                      // dunkle Röhre
        for (const sx of [-1, 1]) { box(MATS.stone, 0.7, 3.9, 1.1, sx * (w + 0.35), 1.75, s * 0.1); box(MATS.stoneDk, 1.9, 2.4, 0.5, sx * (w + 1.6), 1.0, s * 0.35, 0, -s * sx * 0.35); }
        for (let q = 0; q < 7; q++) { const an = (q + 0.5) / 7 * Math.PI; box(MATS.stone, 0.75, 0.62, 1.1, -Math.cos(an) * (w + 0.1), 3.4 + Math.sin(an) * 0.75, s * 0.1, 0, 0, an - Math.PI / 2); }
        box(MATS.stoneDk, w * 2 + 1.6, 0.9, 0.9, 0, 4.4, s * 0.25); box(MATS.snow, w * 2 + 1.8, 0.22, 1.1, 0, 4.95, s * 0.25);
        box(MATS.stoneDk, 0.5, 0.36, 0.3, 0, 4.2, -s * 0.5); box(MATS.glow, 0.2, 0.14, 0.05, 0, 3.95, -s * 0.5);   // Schlussstein mit Lampe
    }

    // ===== BAHNHÖFE =====
    const station = (t, top) => {
        const p = frameAt(t), s = t < 0.5 ? 1 : -1;
        _o.position.copy(p); _o.rotation.set(0, yaw, 0); _o.updateMatrix(); _f.copy(_o.matrix);              // waagrecht
        const PL = 9;
        box(MATS.plat, 2.0, 0.42, PL, 1.95, 0.2, s * (PL / 2 - 1.5)); box(MATS.yellow, 0.08, 0.012, PL, 1.05, 0.416, s * (PL / 2 - 1.5));
        box(MATS.snow, 0.5, 0.06, PL, 2.7, 0.44, s * (PL / 2 - 1.5));
        // Empfangsgebäude: verputzt, Holzgiebel, Vordach über dem Bahnsteig
        const bz = s * (PL / 2 - 1.5), BW = 2.6, BD = 5.2, BH = 2.2;
        box(MATS.stoneDk, BW + 0.2, 0.4, BD + 0.2, 4.3, 0.2, bz); box(MATS.wall, BW, BH, BD, 4.3, 0.4 + BH / 2, bz);
        box(MATS.wood, BW + 0.04, 0.7, BD + 0.04, 4.3, 0.4 + BH + 0.3, bz);
        for (const sx of [-1, 1]) { box(MATS.roof, BW * 0.78, 0.12, BD + 0.9, 4.3 + sx * BW * 0.3, 0.4 + BH + 1.0, bz, 0, 0, -sx * 0.6); box(MATS.snow, BW * 0.72, 0.1, BD + 0.8, 4.3 + sx * BW * 0.3, 0.4 + BH + 1.1, bz, 0, 0, -sx * 0.6); }
        for (let k = 0; k < 3; k++) { const wz = bz + (k - 1) * 1.6; box(MATS.woodDk, 0.06, 0.9, 0.8, 4.3 - BW / 2 - 0.01, 1.5, wz); box(MATS.glow, 0.07, 0.72, 0.62, 4.3 - BW / 2 - 0.02, 1.5, wz); box(MATS.snow, 0.14, 0.05, 0.9, 4.3 - BW / 2 - 0.05, 1.03, wz); }
        box(MATS.woodDk, 0.06, 1.5, 0.8, 4.3 + BW / 2 + 0.01, 1.15, bz);
        box(MATS.woodDk, 2.4, 0.1, PL * 0.8, 2.2, 2.55, bz, 0, 0, 0.1); box(MATS.snow, 2.3, 0.08, PL * 0.78, 2.2, 2.65, bz, 0, 0, 0.1);
        for (let k = 0; k < 4; k++) box(MATS.woodDk, 0.1, 2.1, 0.1, 1.3, 1.45, bz + (k - 1.5) * PL * 0.24);
        box(MATS.sign, 1.6, 0.36, 0.06, 2.2, 2.2, bz + PL * 0.4 * 0); box(MATS.woodDk, 0.9, 0.06, 0.3, 3.0, 0.75, bz + 2.0); box(MATS.woodDk, 0.9, 0.06, 0.3, 3.0, 0.75, bz - 2.0);
        box(MATS.steel, 0.07, 2.3, 0.07, 2.7, 1.55, bz + s * PL * 0.46); box(MATS.glow, 0.26, 0.26, 0.26, 2.7, 2.8, bz + s * PL * 0.46);   // Bahnsteiglaterne (Uhr)
        // Prellbock am Gleisende
        box(MATS.steel, 1.3, 0.5, 0.2, 0, 0.5, -s * 1.3); for (const sx of [-1, 1]) box(MATS.red, 0.3, 0.3, 0.06, sx * 0.4, 0.55, -s * 1.18);
        if (top && rack) { box(MATS.stoneDk, 3.4, 0.3, 3.4, -3.4, 0.15, bz); box(MATS.steel, 0.06, 1.0, 0.06, -3.4, 0.8, bz); box(MATS.woodDk, 2.2, 0.06, 0.4, -3.4, 0.9, bz + 1.2); box(MATS.woodDk, 2.2, 0.06, 0.4, -3.4, 0.9, bz - 1.2); }   // Aussichtsterrasse
    };
    station(0, false); station(1, true);

    for (const [mat, geos] of bins) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = mat !== MATS.ballast && mat !== MATS.wire; m.receiveShadow = true; m.frustumCulled = false; group.add(m); for (const q of geos) q.dispose(); }

    // ===== ZÜGE =====
    // Zwei Züge pendeln gegenläufig und begegnen sich in der Ausweiche (wie zwei Kabinen einer Pendelbahn).
    const paint = opts.color ?? (rack ? 0xc23a2e : 0x2f6fb5);
    const CAR = rack ? 4.6 : 5.6, GAP = 0.35, nCars = rack ? 2 : 3;
    const trains = [], cabins = [];
    for (let k = 0; k < 2; k++) {
        const cars = [];
        for (let c = 0; c < nCars; c++) { const car = makeRailCar(k === 0 ? paint : (opts.color2 ?? (rack ? 0x8a2b22 : 0x2a8f6a)), { len: CAR, panto: c === 0 }); group.add(car); cars.push(car); }
        const d = cars[0].userData.dims;
        cars[0].userData.seatInfo = { seats: rack ? 32 : 40, y: d.floorY, spread: d.W * 0.2, rows: 8, rowGap: CAR * 0.105, scale: Math.min(1, (d.H * 0.9) / 1.55), eye: d.H * 0.62 };
        cars[0].userData.cabinBox = { w: d.W, h: d.H * 0.86, d: CAR, y: 0.42 + d.H * 0.43, winY: 0.42 + d.H * 0.66, winH: d.H * 0.3, panes: Math.round(CAR / 0.72) };
        trains.push(cars);
        cabins.push({ mesh: cars[0], dir: k, along: k === 0 ? 0 : 1, up: k === 0, info: cars[0].userData.seatInfo, slots: [], riders: null, atStation: true });
    }
    const RUN = Math.max(16, len / (rack ? 5.5 : 9)), DWELL = 8, CYCLE = (RUN + DWELL) * 2;
    const ease = (f) => f * f * (3 - 2 * f);
    const place = (car, t, side) => {
        const tt = Math.max(0, Math.min(1, t)), p = curve.getPoint(tt), tg = curve.getTangent(tt);
        const off = side * LOOP * loopAt(tt);
        car.position.set(p.x + perp.x * off, p.y + 0.02, p.z + perp.z * off);
        car.rotation.set(-Math.atan2(tg.y, Math.hypot(tg.x, tg.z)), yaw, 0, 'YXZ');
        car.visible = typeAt(tt) !== 't' || true;                             // im Tunnel verdeckt sie der Berg
    };
    const update = (t) => {
        const ph = ((t % CYCLE) + CYCLE) % CYCLE;
        let along0, open;
        if (ph < DWELL) { along0 = 0; open = 1; }
        else if (ph < DWELL + RUN) { along0 = ease((ph - DWELL) / RUN); open = 0; }
        else if (ph < DWELL * 2 + RUN) { along0 = 1; open = 1; }
        else { along0 = 1 - ease((ph - DWELL * 2 - RUN) / RUN); open = 0; }
        const trainL = nCars * (CAR + GAP), margin = (trainL + 1.5) / len;          // der Zug hält ganz am Bahnsteig
        for (let k = 0; k < 2; k++) {
            const c = cabins[k], al = k === 0 ? along0 : 1 - along0;
            c.along = al; c.up = k === 0; c.atStation = open === 1;
            const head = margin + al * (1 - margin - 0.6 / len);
            for (let q = 0; q < nCars; q++) place(trains[k][q], head - (q * (CAR + GAP) + CAR / 2) / len, k === 0 ? -1 : 1);
        }
    };
    update(0);
    group.userData.update = update;
    return {
        group, update, setOccupancy: () => {}, carriers: cabins,
        seatPos: (carrier, slot, out) => {
            const inf = carrier.info, rows = inf.rows, per = Math.ceil(inf.seats / rows), row = Math.floor(slot / per), col = slot % per;
            out.set((col - (per - 1) / 2) * inf.spread, inf.y, (row - (rows - 1) / 2) * inf.rowGap);
            carrier.mesh.localToWorld(out);
            return out;
        },
    };
}
