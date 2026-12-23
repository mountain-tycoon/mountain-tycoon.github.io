// ============================================================
// HÄUSER – Baukasten für Hütten, Hotels und Gasthäuser mit eigenem Baustil je Gebiet (Dez. 2026).
// Ein Haus besteht aus Baukörpern (`block`): Sockel, Geschosse, Fenster mit Laibung, Rahmen und Läden, Balkone, Dach mit Überstand,
// Pfetten, Ortgang und einer Schneedecke mit rundem Rand. Alle Teile landen je Material in EINEM Netz (rund acht je Haus); was nur
// eine Farbe hat, steckt mit Eckfarben im Netz `paint`. Vorderseite = +z, Boden bei y = 0.
// Ein neues Level in `HOUSE_LOOKS` eintragen, sonst gilt `_default`. Die Muster kommen aus Surface3D (Weltpunkt, keine Texturen).
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from './Surface3D.js';

// low = Erdgeschoss, up = Obergeschosse: [Farbe, Muster]; pitch = Dachneigung (rad), over = Überstand, hip = Walm-Anteil am Giebel (0…1),
// balc = Balkonart, beams = Fachwerk am Obergeschoss, logs = Blockbohlen, truss = Zierbinder im Giebel, alt = weitere Wandfarben
const HOUSE_LOOKS = {
    _default:      { low: [0xf3ede0, 'plaster'], up: [0x8f5f38, 'planks'], roof: [0x74402f, 'roof'], trim: 0x5a3a22, frame: 0xf6f1e6, shutter: 0x2f6b45, flower: 0xd8343c, pitch: 0.42, over: 0.42, hip: 0, balc: 'board' },
    // Schwarzwald: tief heruntergezogenes Dach mit Krüppelwalm, dunkle Schindeln, Fachwerk
    mittelgebirge: { low: [0xf1ead8, 'plaster'], up: [0x6a4a34, 'planks'], roof: [0x4d3a30, 'roof'], trim: 0x3c281a, frame: 0xf3eee0, shutter: 0x8a2f2a, flower: 0xe0453a, pitch: 0.78, over: 0.46, hip: 0.42, balc: 'board', beams: 'low' },
    // Wallis: weißer Steinsockel, sonnenverbranntes Lärchenholz, Schieferplatten
    schweiz:       { low: [0xe9e6de, 'plaster'], up: [0x5f3d25, 'boards'], roof: [0x5f666d, 'roof'], trim: 0x3a2416, frame: 0xf2ede2, shutter: 0xb52a2a, flower: 0xd8262e, pitch: 0.44, over: 0.44, hip: 0, balc: 'slat' },
    // Savoyen: Naturstein unten, helle Lärche oben, Steindach, kräftige Binder
    frankreich:    { low: [0xa59d90, 'stone'], up: [0xa8713f, 'planks'], roof: [0x6e6a62, 'roof'], trim: 0x6b4526, frame: 0xe9dcc4, shutter: 0x44627c, flower: 0xe0567a, pitch: 0.5, over: 0.46, hip: 0, balc: 'slat', truss: true },
    // Tirol: weiß verputzt, honigfarbenes Holz, flaches Pfettendach mit weitem Überstand
    alpen:         { low: [0xf7f2e8, 'plaster'], up: [0xa36c3a, 'planks'], roof: [0x5c4030, 'roof'], trim: 0x6a4224, frame: 0xf8f4ea, shutter: 0x2c7048, flower: 0xe02f3a, pitch: 0.36, over: 0.52, hip: 0, balc: 'board', paintFrames: 0xc9a25a },
    // Dolomiten: ockerfarbener Putz, Lärche, Ziegeldach
    italien:       { low: [0xeed9ae, 'plaster'], up: [0x96643a, 'planks'], roof: [0x94492f, 'roof'], trim: 0x5e3c22, frame: 0xf6efe0, shutter: 0x3f6f8c, flower: 0xe46aa6, pitch: 0.48, over: 0.4, hip: 0.22, balc: 'board', alt: [0xf3e7cf, 0xe6c9a0] },
    // Norwegen: farbige Schalung, weiße Rahmen, steiles schwarzes Blechdach
    norwegen:      { low: [0xa33a2e, 'boards'], up: [0xa33a2e, 'boards'], roof: [0x2e3237, 'seam'], trim: 0xf4f1e8, frame: 0xf7f4ec, shutter: null, flower: null, pitch: 0.76, over: 0.24, hip: 0, balc: 'white', alt: [0xd2a13e, 0x3d4a52, 0xa33a2e] },
    // Rocky Mountains: Bruchstein, Blockbohlen, schwere Binder
    rockies:       { low: [0x8d8378, 'stone'], up: [0x80532e, 'boards'], roof: [0x3f4a46, 'seam'], trim: 0x4a2f1a, frame: 0x33463c, shutter: null, flower: null, pitch: 0.6, over: 0.5, hip: 0, balc: 'log', logs: true, truss: true },
    // Kanada: helle Blockbohlen, tannengrünes Dach
    kanada:        { low: [0x9a948b, 'stone'], up: [0xa8733f, 'boards'], roof: [0x2c4a3c, 'seam'], trim: 0x6a4527, frame: 0xb8322c, shutter: null, flower: null, pitch: 0.68, over: 0.46, hip: 0, balc: 'log', logs: true, truss: true },
    // Anden: Adobe, Ziegel, blaue Holzbalkone
    anden:         { low: [0xf2e8d4, 'plaster'], up: [0xf2e8d4, 'plaster'], roof: [0xb4613a, 'roof'], trim: 0x6b4a30, frame: 0x2f7f96, shutter: 0x2f7f96, flower: 0xf2a81e, pitch: 0.36, over: 0.34, hip: 0.6, balc: 'blue', alt: [0xe9c9a0, 0xe7a98a, 0xf2e8d4] },
    // Japan: weißer Putz zwischen dunklem Holz, graue Ziegel, Fußwalm
    japan:         { low: [0xf3eee3, 'plaster'], up: [0xf3eee3, 'plaster'], roof: [0x40464d, 'roof'], trim: 0x35251a, frame: 0x35251a, shutter: null, flower: null, pitch: 0.5, over: 0.56, hip: 0.6, balc: 'lattice', beams: 'all', ridge: true },
};
const H = { L: HOUSE_LOOKS._default, m: {}, id: null, day: 1 };
const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
/** Baustil eines Gebiets einstellen (vor dem ersten Haus). `shine` hängt die Umgebungskarte der Szene an. */
export function setHouseLook(id, shine = (m) => m) {
    const L = H.L = HOUSE_LOOKS[id] || HOUSE_LOOKS._default; H.id = id; const m = H.m = {};
    m.low = surface(std(L.low[0], 0.9), L.low[1]); m.up = surface(std(L.up[0], 0.88), L.up[1]);
    (L.alt || []).forEach((c, i) => { m['alt' + i] = surface(std(c, 0.88), L.low[1]); });
    m.stone = surface(std(0x8d8f93, 0.95), 'stone'); m.wood = surface(std(L.logs || L.balc !== 'white' ? (L.up[1] === 'plaster' ? L.trim : L.up[0]) : 0xf4f1e8, 0.88), 'planks');
    m.roof = L.roof[1] === 'seam' ? shine(surface(std(L.roof[0], 0.5, { metalness: 0.45 }), 'seam'), 0.4) : surface(std(L.roof[0], 0.82), 'roof');
    m.snow = std(0xf3f7ff, 0.62); m.paint = std(0xffffff, 0.78, { vertexColors: true }); m.metal = shine(std(0xffffff, 0.34, { vertexColors: true, metalness: 0.7 }), 0.6);
    // Scheiben: bei Tag dunkles, spiegelndes Glas; mit der Dämmerung gehen in zwei Dritteln der Zimmer die Lichter an (`setHouseDay`)
    m.lit = shine(std(0x3a4a58, 0.1, { metalness: 0.55, emissive: 0xffb055 }), 1.0); m.dark = shine(std(0x33434f, 0.1, { metalness: 0.55, emissive: 0xffb055 }), 1.0);
    m.lamp = std(0xffdf9c, 0.4, { emissive: 0xffb347 });
    m.pane = shine(std(0x8fb4cc, 0.08, { metalness: 0.35, transparent: true, opacity: 0.42, side: THREE.DoubleSide, emissive: 0xffb055 }), 0.9);
    setHouseDay(H.day);
}
/** Tageslicht 0…1: abends leuchten die Fenster. */
export function setHouseDay(k) {
    H.day = k; const m = H.m, n = Math.min(1, Math.max(0, 1 - (k - 0.14) / 0.6)); if (!m.lit) return;
    m.lit.emissiveIntensity = 0.03 + n * 1.2; m.dark.emissiveIntensity = 0.03 + n * 0.1; m.lamp.emissiveIntensity = 0.35 + n * 1.3; m.pane.emissiveIntensity = 0.02 + n * 0.35;
}
export const houseLook = () => H.L;

// ---------------- Sammelkasten ----------------
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const MX = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);
/** Bausatz: Teile je Material sammeln. `at(matrix, fn)` setzt einen Bezugsrahmen, `done()` liefert die Gruppe. */
export function houseKit(seed = 1) {
    const bins = {}; let F = new THREE.Matrix4(), s = seed * 7919 % 2147483647 || 1;
    const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const put = (bin, geo, color, m) => {
        const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m); g.applyMatrix4(F);
        if (bin === 'paint' || bin === 'metal') {
            const n = g.attributes.position.count, c = new Float32Array(n * 3); _c.set(color); for (let i = 0; i < n; i++) _c.toArray(c, i * 3);
            g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        }
        (bins[bin] = bins[bin] || []).push(g);
    };
    const at = (m, fn) => { const o = F; F = o.clone().multiply(m); fn(); F = o; };
    // `open`: ohne Rückseite (liegt an der Wand an) – spart bei Fenstern ein Sechstel der Dreiecke
    const box = (bin, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, open = false) => {
        const g = new THREE.BoxGeometry(w, h, d); if (open) g.setIndex(Array.from(g.index.array.slice(0, 30))); g.clearGroups();
        put(bin, g, color, MX(x, y, z, ry, rx, rz));
    };
    const cyl = (bin, color, r0, r1, h, x, y, z, rx = 0, rz = 0, n = 8) => put(bin, new THREE.CylinderGeometry(r0, r1, h, n), color, MX(x, y, z, 0, rx, rz));
    const beam = (bin, color, a, b, t, t2 = t) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); const g = new THREE.BoxGeometry(t, l, t2); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); put(bin, g, color, MX(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2)); };
    /** Ebene Platte aus Eckpunkten (Normale nach oben), Dicke `th`, Oberseite um `inset` eingezogen (weicher Rand). */
    const slab = (bin, color, pts, th, inset = 0, lift = 0) => {
        let P = pts.map((p) => new THREE.Vector3(...p)); P = P.filter((p, i) => p.distanceToSquared(P[(i + 1) % P.length]) > 1e-6); if (P.length < 3) return;
        const nrm = new THREE.Vector3(); for (let i = 0; i < P.length; i++) nrm.add(new THREE.Vector3().crossVectors(P[i], P[(i + 1) % P.length])); nrm.normalize();
        if (nrm.y < 0) { P.reverse(); nrm.negate(); }
        const C = P.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(P.length), N = P.length, pos = [], v = (p) => pos.push(p.x, p.y, p.z);
        const lo = P.map((p) => p.clone().addScaledVector(nrm, lift)), hi = P.map((p) => p.clone().addScaledVector(nrm, lift + th).add(C.clone().sub(p).setLength(inset)));
        for (let i = 1; i + 1 < N; i++) { v(hi[0]); v(hi[i]); v(hi[i + 1]); v(lo[0]); v(lo[i + 1]); v(lo[i]); }
        for (let i = 0; i < N; i++) { const j = (i + 1) % N; v(lo[i]); v(lo[j]); v(hi[j]); v(lo[i]); v(hi[j]); v(hi[i]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put(bin, g, color);
    };
    const SH = { low: 1, up: 1, stone: 1, wood: 1, roof: 1, snow: 1 };
    const done = (g = new THREE.Group()) => {
        for (const [k, l] of Object.entries(bins)) { const mm = new THREE.Mesh(mergeGeometries(l, false), H.m[k]); mm.castShadow = !!SH[k] || k.startsWith('alt'); mm.receiveShadow = k !== 'lamp'; if (k === 'pane') mm.renderOrder = 1; g.add(mm); for (const q of l) q.dispose(); }
        return g;
    };
    return { put, at, box, cyl, beam, slab, done, rnd };
}

// ---------------- Bauteile ----------------
/** Fenster in der Wand (Ursprung = Wandfläche, +z nach außen). */
function windowAt(K, x, y, w, h, o = {}) {
    const L = H.L, fr = o.frame ?? L.frame, t = 0.045, dp = 0.07;
    K.box(K.rnd() < 0.66 ? 'lit' : 'dark', 0, w, h, 0.02, x, y, 0.008, 0, 0, 0, true);
    if (L.paintFrames && !o.plain) K.box('paint', L.paintFrames, w + 0.2, h + 0.2, 0.012, x, y + 0.01, 0.002, 0, 0, 0, true);        // Lüftlmalerei: aufgemalter Rahmen
    for (const sx of [-1, 1]) K.box('paint', fr, t, h + t * 2, dp, x + sx * (w + t) / 2, y, dp / 2, 0, 0, 0, true);
    for (const sy of [-1, 1]) K.box('paint', fr, w, t, dp, x, y + sy * (h + t) / 2, dp / 2, 0, 0, 0, true);
    if (!o.big) { K.box('paint', fr, 0.022, h, 0.03, x, y, 0.028, 0, 0, 0, true); if (h > 0.4) K.box('paint', fr, w, 0.02, 0.03, x, y + h * 0.16, 0.028, 0, 0, 0, true); }
    else for (let i = 1; i < Math.round(w / 0.5); i++) K.box('paint', fr, 0.03, h, 0.05, x - w / 2 + i * w / Math.round(w / 0.5), y, 0.03, 0, 0, 0, true);
    // Vorhänge: helle Streifen hinter der Scheibe
    if (!o.big && K.rnd() < 0.55) for (const sx of [-1, 1]) K.box('paint', 0xd9cdb8, w * 0.16, h, 0.004, x + sx * w * 0.4, y, 0.022, 0, 0, 0, true);
    if (L.shutter != null && o.shut !== false) for (const sx of [-1, 1]) {
        const sw = w * 0.5, cx = x + sx * (w / 2 + t + sw / 2 + 0.01);
        K.box('paint', L.shutter, sw, h + 0.06, 0.035, cx, y, 0.03, 0, sx * -0.12);
        for (const sy of [-0.25, 0.25]) K.box('paint', _c.set(L.shutter).multiplyScalar(0.72).getHex(), sw * 0.72, h * 0.34, 0.012, cx, y + sy * h, 0.052, 0, sx * -0.12, 0, true);
    }
    const sy = y - h / 2 - t;
    if (o.flowers && L.flower != null) flowerBox(K, x, sy - 0.04, 0.1, w + 0.14);
    else { K.box('paint', L.trim, w + 0.16, 0.03, 0.12, x, sy - 0.01, 0.06); K.box('snow', 0, w + 0.14, 0.035, 0.1, x, sy + 0.022, 0.065); }
}
/** Blumenkasten mit Geranien-Büscheln (im Winter: verschneit). */
function flowerBox(K, x, y, z, w) {
    K.box('paint', H.L.trim, w, 0.09, 0.12, x, y, z);
    for (let i = 0, n = Math.max(2, Math.round(w / 0.16)); i < n; i++) K.put('paint', new THREE.IcosahedronGeometry(0.052 + K.rnd() * 0.02, 0), K.rnd() < 0.3 ? 0x3d6b3a : H.L.flower, MX(x + ((i + 0.5) / n - 0.5) * w, y + 0.07 + K.rnd() * 0.02, z + 0.015, K.rnd() * 3));
}
/** Haustür mit Rahmen, Stufen, Vordach und Laterne. */
function doorAt(K, x, y0, w = 0.46, h = 0.84, o = {}) {
    const L = H.L;
    K.box('paint', L.frame, w + 0.14, h + 0.08, 0.05, x, y0 + (h + 0.06) / 2, 0.02, 0, 0, 0, true);
    K.box(o.glass ? 'lit' : 'paint', _c.set(L.trim).multiplyScalar(0.9).getHex(), w, h, 0.04, x, y0 + h / 2, 0.04, 0, 0, 0, true);
    if (!o.glass) { K.box('lit', 0, w * 0.5, h * 0.24, 0.02, x, y0 + h * 0.74, 0.056, 0, 0, 0, true); K.box('metal', 0xc8a860, 0.03, 0.09, 0.05, x + w * 0.36, y0 + h * 0.46, 0.08); }
    else K.box('paint', L.frame, 0.03, h, 0.03, x, y0 + h / 2, 0.06, 0, 0, 0, true);
    if (o.roof !== false) {
        const cw = w + 0.5;
        K.slab('wood', 0, [[x - cw / 2, y0 + h + 0.12, 0.5], [x + cw / 2, y0 + h + 0.12, 0.5], [x + cw / 2, y0 + h + 0.32, 0], [x - cw / 2, y0 + h + 0.32, 0]], 0.05);
        K.slab('snow', 0, [[x - cw / 2 + 0.02, y0 + h + 0.12, 0.49], [x + cw / 2 - 0.02, y0 + h + 0.12, 0.49], [x + cw / 2 - 0.02, y0 + h + 0.32, 0], [x - cw / 2 + 0.02, y0 + h + 0.32, 0]], 0.08, 0.05, 0.05);
        for (const sx of [-1, 1]) K.beam('paint', L.trim, [x + sx * cw * 0.42, y0 + h - 0.12, 0.02], [x + sx * cw * 0.42, y0 + h + 0.13, 0.42], 0.05);
    }
    lantern(K, x + w / 2 + 0.22, y0 + h * 0.86);
}
const lantern = (K, x, y, z = 0.12) => { K.box('metal', 0x2a2d31, 0.03, 0.03, 0.14, x, y + 0.1, z - 0.05); K.box('lamp', 0, 0.075, 0.11, 0.075, x, y, z); K.box('metal', 0x2a2d31, 0.11, 0.025, 0.11, x, y + 0.07, z); };

/** Balkon über die Breite w, Boden bei y (Ursprung = Wandfläche). */
function balcony(K, x, y, w, dp = 0.5, o = {}) {
    const L = H.L, k = L.balc, rh = 0.36, z = dp, col = k === 'white' ? 0xf4f1e8 : k === 'blue' ? 0x2f7f96 : L.trim;
    K.box('wood', 0, w, 0.07, dp, x, y, dp / 2);
    K.box('paint', L.trim, w + 0.02, 0.1, 0.05, x, y - 0.02, dp);
    for (let i = 0, n = Math.max(2, Math.round(w / 1.1) + 1); i < n; i++) { const bx = x + (i / (n - 1) - 0.5) * (w - 0.12); K.beam('paint', L.trim, [bx, y - 0.36, 0.0], [bx, y - 0.04, dp * 0.8], 0.06); }
    const side = (len, m) => K.at(m, () => {
        K.box(k === 'white' || k === 'blue' ? 'paint' : 'wood', col, len + 0.04, 0.05, 0.085, 0, rh, 0);
        if (k === 'board') {           // ausgesägte Bretter, dicht an dicht
            const n = Math.max(3, Math.round(len / 0.135)); for (let i = 0; i < n; i++) K.box('wood', 0, len / n * 0.82, rh - 0.05, 0.028, ((i + 0.5) / n - 0.5) * len, rh / 2 + 0.01, 0);
        } else if (k === 'slat') {     // waagrechte Bohlen
            for (const hy of [0.08, 0.2, 0.32]) K.box('wood', 0, len, 0.085, 0.03, 0, hy, 0);
        } else if (k === 'log') {      // Rundholz mit Kreuzen
            for (const hy of [0.08]) K.cyl('wood', 0, 0.03, 0.03, len, 0, hy, 0, 0, Math.PI / 2, 6);
            const n = Math.max(1, Math.round(len / 0.55)); for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * len, b = ((i + 1) / n - 0.5) * len; K.beam('wood', 0, [a, 0.08, 0], [b, rh, 0], 0.035); K.beam('wood', 0, [b, 0.08, 0], [a, rh, 0], 0.035); }
        } else {                       // schlanke Stäbe (weiß, blau, Gitter)
            const n = Math.max(3, Math.round(len / (k === 'lattice' ? 0.1 : 0.15))); for (let i = 0; i <= n; i++) K.box('paint', col, 0.028, rh - 0.03, 0.028, (i / n - 0.5) * len, rh / 2, 0);
            if (k === 'lattice') K.box('paint', col, len, 0.028, 0.03, 0, rh * 0.55, 0);
        }
        K.box('snow', 0, len, 0.04, 0.09, 0, rh + 0.042, 0);
        for (const sx of [-1, 1]) K.box('paint', col, 0.06, rh + 0.1, 0.06, sx * len / 2, rh / 2 + 0.02, 0);
    });
    side(w - 0.04, MX(x, y, z - 0.02)); for (const sx of [-1, 1]) side(dp - 0.06, MX(x + sx * (w / 2 - 0.02), y, dp / 2, Math.PI / 2));
    if (L.flower != null && o.flowers !== false) for (let i = 0, n = Math.max(1, Math.round(w / 1.5)); i < n; i++) flowerBox(K, x + ((i + 0.5) / n - 0.5) * w, y + rh - 0.05, z + 0.06, w / n * 0.78);
}

/**
 * Dach über w × d (First entlang x im eigenen Rahmen, axis 'z' dreht es): Platten mit Überstand, Pfettenköpfe, Ortgang, Schnee.
 * hip = Anteil des Giebels, der abgewalmt ist. Liefert die Firsthöhe über der Traufe.
 */
function roof(K, w, d, y, o = {}) {
    const L = H.L, axis = o.axis || 'x', pitch = o.pitch ?? L.pitch, over = o.over ?? L.over, hip = o.hip ?? L.hip, tan = Math.tan(pitch);
    if (axis === 'z') { let r; K.at(MX(0, 0, 0, Math.PI / 2), () => { r = roof(K, d, w, y, { ...o, axis: 'x' }); }); return r; }
    const rise = tan * d / 2, og = over * 0.85, X = w / 2 + og, Z = d / 2 + over, ye = y - tan * over, yr = y + rise, th = 0.09;
    const yb = yr - rise * hip, zb = (yr - yb) / tan, xr = X - rise * hip * 0.95;            // Walm: Ansatz und Firstende
    // Giebelwand (bei Walm oben gekappt)
    const gm = o.gable || 'up';
    for (const sx of [-1, 1]) {
        const x0 = sx * w / 2, x1 = sx * (w / 2 - 0.12), ps = [], v = (x, yy, z) => ps.push(x, yy, z), Zg = d / 2, yk = yr - Math.max(0, (yr - yb) - og * 0.4), zk = Math.min(Zg, (yr - yk) / tan);
        const a = [[y, -Zg], [y, Zg], [yk, zk], [yk, -zk]], f = (x, fl) => { const q = fl ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of q) v(x, a[i][0], a[i][1]); };
        f(x0, sx < 0); f(x1, sx > 0);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.computeVertexNormals(); K.put(gm, g, 0);
        if (sx > 0 || !o.oneGable) gableTrim(K, sx, { x0, X, y, yr, tan, d, over, hip, xr, yb, zb, o });
    }
    const face = (sz, fn) => fn([[-X, ye, sz * Z], [X, ye, sz * Z], [X, yb, sz * zb], [xr, yr, 0], [-xr, yr, 0], [-X, yb, sz * zb]]);
    for (const sz of [-1, 1]) face(sz, (p) => {
        K.slab('roof', 0, p, th);
        // Schnee: Decke mit eingezogenem Rand, an der Traufe ein runder Wulst; am Rand schaut das Dach heraus
        const inn = (q) => q.map(([x, yy, z]) => { const nx = x * (1 - 0.07 / X), nz = Math.abs(z) > Z - 0.01 ? z - sz * 0.1 : z; return [nx, yy + (Math.abs(z) > Z - 0.01 ? tan * 0.1 : 0), nz]; });
        K.slab('snow', 0, inn(p), 0.12, 0.07, th);
        const lx = (X - 0.07) * 2, g = new THREE.CylinderGeometry(0.075, 0.075, lx, 8, 1); K.put('snow', g, 0, MX(0, ye + tan * 0.13 + th + 0.035, sz * (Z - 0.12), 0, 0, Math.PI / 2));
        // Traufbrett, Rinne, Sparrenköpfe
        K.box('paint', L.trim, X * 2, 0.09, 0.035, 0, ye + 0.03, sz * Z);
        if (!o.small) for (let i = 0, n = Math.max(3, Math.round(X * 2 / 0.5)); i <= n; i++) { const x = (i / n - 0.5) * (X * 2 - 0.16), L2 = over / Math.cos(pitch); K.box('paint', L.trim, 0.055, 0.075, L2, x, y - tan * over / 2 - 0.045, sz * (d / 2 + over / 2), sz * pitch); }
        // Eiszapfen in Grüppchen
        if (!o.small) for (let i = 0; i < Math.round(X * 2.2); i++) { const len = 0.08 + K.rnd() * 0.16; K.put('metal', new THREE.ConeGeometry(0.014, len, 4, 1, true), 0xdcecf8, MX((K.rnd() - 0.5) * X * 1.9, ye - len / 2 - 0.01, sz * (Z + 0.01), 0, Math.PI)); }
    });
    if (hip > 0) for (const sx of [-1, 1]) { const p = [[sx * X, yb, -zb], [sx * X, yb, zb], [sx * xr, yr, 0]]; K.slab('roof', 0, p, th); K.slab('snow', 0, p.map(([x, yy, z]) => [x * (1 - 0.07 / X), yy + 0.02, z * 0.95]), 0.12, 0.06, th); }
    { const g = new THREE.CylinderGeometry(0.1, 0.1, xr * 2 - 0.18, 10, 1); g.scale(0.8, 1, 2); K.put('snow', g, 0, MX(0, yr + th / Math.cos(pitch) + 0.045, 0, 0, 0, Math.PI / 2)); }
    if (L.ridge && !o.small) for (const sx of [-1, 1]) { K.box('roof', 0, 0.16, 0.34, 0.2, sx * (xr + 0.02), yr + 0.18, 0, 0, 0, sx * -0.35); K.box('paint', 0x6a727a, 0.07, 0.2, 0.3, sx * (xr + 0.1), yr + 0.2, 0); }
    return yr;
}
/** Giebelschmuck: Ortgangbretter, Pfettenköpfe, auf Wunsch Zierbinder. */
function gableTrim(K, sx, { x0, X, y, yr, tan, d, over, hip, yb, zb, o }) {
    const L = H.L, xe = sx * (X - 0.02), yk = hip > 0 ? yb : yr;
    for (const sz of [-1, 1]) {
        K.beam('paint', L.trim, [xe, y - tan * over + 0.01, sz * (d / 2 + over)], [xe, yk + 0.01, sz * (hip > 0 ? zb : 0)], 0.05, 0.14);
        for (const f of o.small ? [1] : [1, 0.5]) { const z = sz * d / 2 * f, py = yr - tan * Math.abs(z) - 0.09; if (py < yk) K.box('paint', L.trim, X - Math.abs(x0) + 0.08, 0.12, 0.1, (x0 + xe) / 2, py, z); }
    }
    if (hip <= 0) K.box('paint', L.trim, X - Math.abs(x0) + 0.1, 0.14, 0.11, (x0 + xe) / 2, yr - 0.1, 0);
    if (L.truss && !o.small && hip <= 0) {
        const t = 0.085, hz = d * 0.36, hy = yr - tan * hz - 0.05;
        K.beam('paint', L.trim, [xe, hy, -hz], [xe, hy, hz], t); K.beam('paint', L.trim, [xe, hy, 0], [xe, yr - 0.08, 0], t);
        for (const sz of [-1, 1]) K.beam('paint', L.trim, [xe, hy, sz * hz * 0.12], [xe, yr - tan * hz * 0.5 - 0.06, sz * hz * 0.5], t * 0.8);
    }
}
/** Schornstein mit Abdeckung und Schneehaube; liefert den Austrittspunkt des Rauchs. */
function chimney(K, x, z, y0, y1, w = 0.26) {
    K.box('stone', 0, w, y1 - y0, w, x, (y0 + y1) / 2, z); K.box('paint', 0x55595e, w + 0.1, 0.05, w + 0.1, x, y1 + 0.02, z);
    for (const sx of [-1, 1]) K.box('paint', 0x3a3d41, 0.04, 0.12, w * 0.8, x + sx * w * 0.36, y1 + 0.1, z);
    K.box('paint', 0x55595e, w + 0.06, 0.035, w + 0.06, x, y1 + 0.18, z); K.box('snow', 0, w, 0.06, w, x, y1 + 0.225, z);
    return [x, y1 + 0.3, z];
}
/** Blockbohlen: halbrunde Stämme vor der Wand, an den Ecken überstehend. */
function logs(K, w, d, y0, h) {
    const n = Math.round(h / 0.17), r = h / n / 2;
    for (let i = 0; i < n; i++) {
        const y = y0 + (i + 0.5) * h / n;
        for (const s of [-1, 1]) { K.cyl('up', 0, r, r, w + 0.3, 0, y, s * d / 2, 0, Math.PI / 2, 6); K.cyl('up', 0, r, r, d + 0.3, s * w / 2, y + r * 0.5, 0, Math.PI / 2, 0, 6); }
    }
}
/** Fachwerk auf einer Wand der Breite w, Höhe h (Ursprung Wandfuß Mitte). */
function timber(K, w, h, bays) {
    const c = H.L.trim, t = 0.075;
    for (const y of [t / 2, h - t / 2]) K.box('paint', c, w + 0.03, t, 0.03, 0, y, 0.012, 0, 0, 0, true);
    for (let i = 0; i <= bays; i++) K.box('paint', c, t, h, 0.03, (i / bays - 0.5) * (w - t), h / 2, 0.013, 0, 0, 0, true);
    if (H.id === 'mittelgebirge') for (const sx of [-1, 1]) K.beam('paint', c, [sx * (w / 2 - 0.04), 0.05, 0.014], [sx * (w / 2 - w / bays * 0.85), h - 0.05, 0.014], t * 0.9, 0.02);
    else K.box('paint', c, w, 0.045, 0.026, 0, h * 0.36, 0.011, 0, 0, 0, true);
}

/**
 * Baukörper. o: x, z, w, d, floors, fh (Geschosshöhe), y0 (Sockelhöhe), axis (Firstrichtung), lowFloors, balc (Geschosse mit Balkon vorn),
 * front(K, info) = eigene Teile an der Vorderseite, skip = Seiten ohne Fenster ('b', 'l', 'r'), bay = Achsmaß der Fenster, roof = false | Optionen
 */
export function block(K, o) {
    const L = H.L, { x = 0, z = 0, w, d, floors = 1, fh = 1, y0 = 0.3, lowFloors = floors > 1 ? 1 : 0, bay = 0.95, ry = 0 } = o, axis = o.axis || 'z';
    const top = y0 + floors * fh, out = {};
    const wall = (i) => (i < lowFloors ? o.lowMat || 'low' : L.alt && L.up[1] === L.low[1] ? o.lowMat || 'low' : 'up');
    K.at(MX(x, 0, z, ry), () => {
        K.box('stone', 0, w + 0.14, y0 + 0.5, d + 0.14, 0, y0 / 2 - 0.25, 0);
        const hl = lowFloors * fh;
        if (hl) K.box(wall(0), 0, w, hl, d, 0, y0 + hl / 2, 0);
        const jut = lowFloors && L.up[1] !== 'plaster' ? 0.06 : 0;            // Obergeschoss kragt leicht aus
        if (floors > lowFloors) {
            K.box(wall(lowFloors), 0, w + jut, floors * fh - hl, d + jut, 0, y0 + hl + (floors * fh - hl) / 2, 0);
            if (L.logs) logs(K, w + jut, d + jut, y0 + hl, floors * fh - hl);
            if (jut) K.box('paint', L.trim, w + jut + 0.05, 0.08, d + jut + 0.05, 0, y0 + hl, 0);
        }
        if (!L.logs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('paint', L.trim, 0.09, top - y0 - (L.up[1] === 'plaster' ? 0 : hl), 0.09, sx * (w + jut) / 2, (top + y0 + (L.up[1] === 'plaster' ? 0 : hl)) / 2, sz * (d + jut) / 2);
        // Fassaden: [Breite, Rahmen, Kennung]
        const G = L.logs ? 0.09 : 0.0;
        for (const [fw, m, id] of [[w, (e) => MX(0, 0, d / 2 + e), 'f'], [w, (e) => MX(0, 0, -d / 2 - e, Math.PI), 'b'], [d, (e) => MX(w / 2 + e, 0, 0, Math.PI / 2), 'r'], [d, (e) => MX(-w / 2 - e, 0, 0, -Math.PI / 2), 'l']]) {
            if ((o.skip || '').includes(id)) continue;
            const n = Math.max(1, Math.round((fw - 0.2) / bay));
            for (let f = 0; f < floors; f++) K.at(m((f >= lowFloors ? jut / 2 + G : 0) + 0.002), () => {
                const y = y0 + f * fh, own = id === 'f' && o.rows && o.rows[f]; if (own === 'none') return;
                if (L.beams === 'all' || (L.beams === 'low' && f < Math.max(1, lowFloors))) K.at(MX(0, y, 0), () => timber(K, fw, fh, n));
                for (let i = 0; i < n; i++) {
                    const wx = ((i + 0.5) / n - 0.5) * (fw - 0.1);
                    if (id === 'f' && f === 0 && o.door != null && Math.abs(wx - o.door) < 0.62) continue;
                    const onB = id === 'f' && (o.balc || []).includes(f), ww = Math.min(0.46, fw / n * 0.5), wh = onB ? 0.66 : 0.52;
                    windowAt(K, wx, y + (onB ? 0.42 : fh * 0.55), ww, wh * Math.min(1, fh), { shut: fw / n > 0.8, flowers: !onB && f > 0 && id === 'f' });
                }
            });
        }
        if (o.door != null) K.at(MX(0, 0, d / 2 + (lowFloors ? 0 : G) + 0.003), () => doorAt(K, o.door, y0, 0.46, 0.8, o.doorOpt || {}));
        if (o.door != null) for (let i = 0; i < 2; i++) K.box('stone', 0, 1.0 - i * 0.0, y0 * (1 - i * 0.5), 0.26, o.door, y0 * (1 - i * 0.5) / 2, d / 2 + 0.18 + i * 0.24);
        for (const f of o.balc || []) K.at(MX(0, 0, d / 2 + jut / 2 + (L.logs ? 0.06 : 0)), () => balcony(K, 0, y0 + f * fh + 0.03, w + (o.balcOver ?? 0.24), o.balcD ?? 0.5));
        out.yr = top;
        if (o.roof !== false) {
            out.yr = roof(K, w + jut, d + jut, top, { axis, gable: L.alt && L.up[1] === L.low[1] ? o.lowMat || 'low' : 'up', ...(o.roof || {}) });
            // Giebelfenster im Dachgeschoss
            const span = axis === 'z' ? w : d, ri = out.yr - top;
            if (ri > 0.55) for (const s of axis === 'z' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2]) K.at(MX(0, 0, 0, s).multiply(MX(0, 0, (axis === 'z' ? d : w) / 2 + jut / 2 + 0.003)), () => {
                const two = span > 2.6 && ri > 0.75; for (const wx of two ? [-0.32, 0.32] : [0]) windowAt(K, wx, top + ri * 0.3, 0.34, Math.min(0.44, ri * 0.42), { shut: false });
            });
        }
    });
    out.top = top; return out;
}

// ---------------- Fertige Häuser ----------------
const altMat = (seed) => (H.L.alt ? 'alt' + (seed % H.L.alt.length) : 'low');
/** Holzstoß, Schlitten, Bank – Kleinkram am Haus. */
function yard(K, x, z, ry = 0) {
    K.at(MX(x, 0, z, ry), () => {
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5 - (r % 2); c++) { K.cyl('wood', 0, 0.06, 0.06, 0.42, 0, 0.08 + r * 0.105, (c - 2 + (r % 2) * 0.5) * 0.122, 0, Math.PI / 2, 6); K.cyl('paint', 0xd8b07c, 0.05, 0.05, 0.43, 0, 0.08 + r * 0.105, (c - 2 + (r % 2) * 0.5) * 0.122, 0, Math.PI / 2, 6); }
        K.box('snow', 0, 0.46, 0.07, 0.64, 0, 0.4, 0);
    });
}
function bench(K, x, y, z, ry = 0, w = 0.8) { K.at(MX(x, y, z, ry), () => { K.box('wood', 0, w, 0.05, 0.2, 0, 0.24, 0); K.box('wood', 0, w, 0.16, 0.035, 0, 0.42, -0.1, -0.15); for (const sx of [-1, 1]) K.box('paint', H.L.trim, 0.05, 0.24, 0.18, sx * w * 0.38, 0.12, 0); }); }
/** Biertisch mit zwei Bänken. */
function table(K, x, y, z, ry = 0) { K.at(MX(x, y, z, ry), () => { K.box('wood', 0, 0.8, 0.045, 0.3, 0, 0.36, 0); for (const sx of [-1, 1]) { K.box('paint', H.L.trim, 0.05, 0.34, 0.2, sx * 0.28, 0.17, 0); } for (const sz of [-1, 1]) { K.box('wood', 0, 0.8, 0.04, 0.13, 0, 0.2, sz * 0.3); K.box('paint', H.L.trim, 0.6, 0.18, 0.04, 0, 0.09, sz * 0.3); } K.cyl('paint', 0xe8c25a, 0.028, 0.024, 0.09, 0.15, 0.43, 0.05, 0, 0, 7); K.cyl('paint', 0xf1f3f5, 0.055, 0.045, 0.02, -0.18, 0.395, -0.03, 0, 0, 8); }); }
/** Sonnenschirm aus acht Bahnen mit Volant. */
function parasol(K, x, y, z, c = 0xc8322d, r = 0.55) {
    K.cyl('metal', 0xaab2ba, 0.022, 0.022, 1.0, x, y + 0.5, z, 0, 0, 6);
    for (let i = 0; i < 8; i++) { const g = new THREE.CylinderGeometry(0.03, r, 0.2, 1, 1, true, i * Math.PI / 4, Math.PI / 4); const g2 = g.clone(); g2.index.array.reverse(); K.put('paint', g, i % 2 ? c : 0xf6f1e6, MX(x, y + 1.02, z)); K.put('paint', g2, 0xb9ab95, MX(x, y + 1.015, z)); }
    K.put('snow', new THREE.ConeGeometry(r * 0.5, 0.12, 8), 0, MX(x, y + 1.1, z));
}
/** Terrasse: Bretterdeck mit Geländer an drei Seiten (vorn in der Mitte offen). */
function terrace(K, x, z, w, d, y = 0.26) {
    K.box('wood', 0, w, 0.08, d, x, y - 0.04, z); K.box('stone', 0, w - 0.1, y + 0.4, d - 0.1, x, (y - 0.48) / 2, z);
    const c = H.L.balc === 'white' ? 0xf4f1e8 : H.L.trim, post = (px, pz) => K.box('paint', c, 0.055, 0.42, 0.055, px, y + 0.21, pz);
    const run = (ax, az, bx, bz) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.6)); for (let i = 0; i <= n; i++) post(ax + (bx - ax) * i / n, az + (bz - az) * i / n); K.beam('wood', 0, [ax, y + 0.42, az], [bx, y + 0.42, bz], 0.055); K.beam('wood', 0, [ax, y + 0.22, az], [bx, y + 0.22, bz], 0.035); K.beam('snow', 0, [ax, y + 0.46, az], [bx, y + 0.46, bz], 0.05); };
    const x0 = x - w / 2 + 0.05, x1 = x + w / 2 - 0.05, zf = z + d / 2 - 0.05, zb = z - d / 2 + 0.05;
    run(x0, zb, x0, zf); run(x1, zb, x1, zf); run(x0, zf, x - 0.4, zf); run(x + 0.4, zf, x1, zf);
}
/** Glasvorbau (Wintergarten, Foyer) mit Sprossen und Pultdach. */
function glassBox(K, x, y, z, w, h, d, c = H.L.frame) {
    if (y < 0.5) K.box('stone', 0, w + 0.08, y + 0.4, d + 0.06, x, (y - 0.4) / 2, z);
    K.box('pane', 0, w, h, 0.02, x, y + h / 2, z + d / 2); for (const sx of [-1, 1]) K.box('pane', 0, 0.02, h, d, x + sx * w / 2, y + h / 2, z);
    const n = Math.max(2, Math.round(w / 0.55)); for (let i = 0; i <= n; i++) K.box('paint', c, 0.045, h, 0.045, x + (i / n - 0.5) * w, y + h / 2, z + d / 2);
    for (const sx of [-1, 1]) for (const zz of [0]) K.box('paint', c, 0.045, h, 0.045, x + sx * w / 2, y + h / 2, z + zz);
    for (const yy of [0.03, h * 0.72, h - 0.02]) { K.box('paint', c, w + 0.04, 0.045, 0.05, x, y + yy, z + d / 2); for (const sx of [-1, 1]) K.box('paint', c, 0.05, 0.045, d, x + sx * w / 2, y + yy, z); }
    const p = [[x - w / 2 - 0.08, y + h, z + d / 2 + 0.1], [x + w / 2 + 0.08, y + h, z + d / 2 + 0.1], [x + w / 2 + 0.08, y + h + 0.2, z - d / 2], [x - w / 2 - 0.08, y + h + 0.2, z - d / 2]];
    K.slab('roof', 0, p, 0.05); K.slab('snow', 0, p, 0.09, 0.07, 0.05); K.box('lit', 0, w * 0.96, h * 0.9, 0.02, x, y + h / 2, z - d / 2 + 0.03);
}
/** Ecktürmchen in der Art des Gebiets. */
function turret(K, x, z, y0, h, r) {
    const t = H.L.ridge ? 4 : 8, y1 = y0 + h, wallG = new THREE.CylinderGeometry(r, r, h, t, 1); K.put(H.L.up[1] === 'plaster' ? 'low' : 'up', wallG.toNonIndexed(), 0, MX(x, y0 + h / 2, z, Math.PI / t));
    for (let f = 0; f < Math.floor(h / 1.0); f++) for (let i = 0; i < t; i++) { const a = i / t * Math.PI * 2 + (t === 4 ? 0 : 0); if (Math.cos(a) < -0.3) continue; K.at(MX(x, 0, z, a).multiply(MX(0, 0, r * Math.cos(Math.PI / t) + 0.004)), () => windowAt(K, 0, y0 + f + 0.55, 0.3, 0.5, { shut: false, plain: true })); }
    if (H.id === 'alpen' || H.id === 'italien' || !HOUSE_LOOKS[H.id] || H.id === 'vorland') {      // Zwiebelhaube
        const pr = [[r * 1.18, 0], [r * 1.12, 0.1], [r * 0.95, 0.25], [r * 1.12, 0.55], [r * 1.02, 0.9], [r * 0.6, 1.25], [r * 0.22, 1.5], [r * 0.12, 1.9], [0.001, 2.1]].map(([a, b]) => new THREE.Vector2(a, b));
        K.put('metal', new THREE.LatheGeometry(pr, 14), 0x5f9a86, MX(x, y1, z)); K.put('metal', new THREE.SphereGeometry(0.07, 8, 6), 0xd4af37, MX(x, y1 + 2.15, z));
    } else if (H.L.ridge) for (let k = 0; k < 2; k++) { const g = new THREE.ConeGeometry(r * (1.9 - k * 0.5), 0.55, 4); K.put('roof', g.toNonIndexed(), 0, MX(x, y1 + 0.25 + k * 0.55, z, Math.PI / 4)); K.put('snow', new THREE.ConeGeometry(r * (1.6 - k * 0.5), 0.45, 4).toNonIndexed(), 0, MX(x, y1 + 0.36 + k * 0.55, z, Math.PI / 4)); }
    else { K.put('roof', new THREE.ConeGeometry(r * 1.35, r * 2.6, t).toNonIndexed(), 0, MX(x, y1 + r * 1.28, z, Math.PI / t)); K.put('snow', new THREE.ConeGeometry(r * 0.95, r * 1.9, t).toNonIndexed(), 0, MX(x, y1 + r * 1.72, z, Math.PI / t)); K.cyl('metal', 0xd4af37, 0.02, 0.03, 0.5, x, y1 + r * 2.6 + 0.2, z, 0, 0, 6); }
}
/** Schild (Tafel); die Schrift setzt Buildings3D als eigenes Netz davor. */
const board = (K, x, y, z, w, h = 0.3) => { K.box('paint', H.L.trim, w + 0.1, h + 0.08, 0.05, x, y, z); return { x, y, z: z + 0.03, w, h }; };

/** Hütte / Chalet in drei Größen: 'small' | 'large' | 'luxury'. Liefert { group, smoke, top }. */
export function buildChalet(cls = 'small', seed = 1) {
    const K = houseKit(seed + 3), L = H.L, lowMat = altMat(seed), S = { small: [2.3, 2.1, 1], large: [3.1, 2.7, 2], luxury: [3.7, 3.0, 2] }[cls], [w, d, fl] = S;
    const steep = L.pitch > 0.7, fh = cls === 'small' ? 1.12 : 1.0;
    const b = block(K, { w, d, floors: fl, fh, axis: 'z', lowMat, door: fl > 1 ? -w * 0.26 : -w * 0.24, balc: fl > 1 ? [1] : [], bay: 0.9 });
    const sm = chimney(K, w * 0.24, -d * 0.2, b.top - 0.2 + (steep ? 0.3 : 0), b.yr + 0.36);
    if (cls === 'small') { bench(K, w * 0.24, 0, d / 2 + 0.24); yard(K, -w / 2 - 0.36, -0.2); K.at(MX(w * 0.2, 0.1, d / 2 + 0.5, 0.3), () => sledge(K)); }
    else { yard(K, w / 2 + 0.4, -d * 0.2); bench(K, w * 0.2, 0, d / 2 + 0.28); }
    if (cls === 'luxury') {
        // Glasgiebel, Terrasse mit dampfendem Becken, Feuerstelle
        const x = w / 2 + 0.75, z = d * 0.16; K.box('stone', 0, 1.5, 0.34, 1.9, x, 0.12, z); K.box('wood', 0, 1.5, 0.05, 1.9, x, 0.31, z); K.box('metal', 0x2f9fd0, 0.95, 0.04, 1.25, x + 0.05, 0.325, z);
        for (const sx of [-1, 1]) K.box('wood', 0, 0.09, 0.12, 1.45, x + 0.05 + sx * 0.52, 0.36, z); for (const sz of [-1, 1]) K.box('wood', 0, 1.13, 0.12, 0.09, x + 0.05, 0.36, z + sz * 0.68);
        glassBox(K, w * 0.2, 0.3, d / 2 + 0.36, w * 0.5, 0.86, 0.7);
        K.cyl('stone', 0, 0.26, 0.3, 0.22, -w * 0.32, 0.11, d / 2 + 1.0, 0, 0, 9); K.put('lamp', new THREE.ConeGeometry(0.13, 0.24, 6), 0, MX(-w * 0.32, 0.32, d / 2 + 1.0));
    }
    return { group: K.done(), smoke: sm, top: b.yr };
}
function sledge(K) { for (const sx of [-1, 1]) K.box('wood', 0, 0.03, 0.05, 0.6, sx * 0.13, 0.02, 0); for (let i = 0; i < 4; i++) K.box('wood', 0, 0.3, 0.025, 0.1, 0, 0.13, -0.2 + i * 0.13); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('paint', H.L.trim, 0.03, 0.1, 0.03, sx * 0.13, 0.08, sz * 0.18); }

/** Hotels in sechs Klassen. Liefert { group, smoke, top, sign, occ } (occ = Platz der Belegungstafel, sign = Schriftzug, flags = Fahnen). */
export function buildHotel(cls = 'mid', seed = 1) {
    const K = houseKit(seed + 11), L = H.L, lowMat = altMat(seed), gold = 0xd4af37; let b, sm, sign, occ, flags = [];
    const portico = (w, y, z, dp, c) => { K.box('wood', 0, w, 0.09, dp, 0, y, z + dp / 2); K.box('paint', c, w + 0.06, 0.14, 0.05, 0, y, z + dp); K.slab('snow', 0, [[-w / 2, y + 0.045, z + dp], [w / 2, y + 0.045, z + dp], [w / 2, y + 0.045, z], [-w / 2, y + 0.045, z]], 0.1, 0.07); for (const sx of [-1, 1]) { K.box('stone', 0, 0.22, 0.3, 0.22, sx * (w / 2 - 0.14), 0.15, z + dp - 0.14); K.cyl('paint', c, 0.06, 0.07, y - 0.3, sx * (w / 2 - 0.14), 0.3 + (y - 0.3) / 2, z + dp - 0.14, 0, 0, 10); lantern(K, sx * (w / 2 - 0.14), y - 0.2, z + dp + 0.03); } };
    if (cls === 'pension') {
        b = block(K, { x: -0.35, w: 2.7, d: 2.3, floors: 2, fh: 0.98, axis: 'z', lowMat, door: 0, balc: [1] });
        block(K, { x: 1.45, z: -0.3, w: 1.1, d: 1.5, floors: 1, fh: 0.95, axis: 'x', lowMat, skip: 'l', roof: { small: true, hip: 0 } });
        sm = chimney(K, 0.3, -0.5, b.top, b.yr + 0.34); yard(K, 1.5, 0.75, Math.PI / 2); bench(K, -1.1, 0, 1.45);
        sign = board(K, -0.35, 0.3 + 0.98 - 0.1, 1.2, 1.0, 0.18); occ = [1.45, 0.9, 0.55];
    } else if (cls === 'budget') {
        b = block(K, { w: 3.6, d: 2.5, floors: 3, fh: 0.98, axis: 'x', lowMat, door: 0, doorOpt: { glass: true, roof: false }, balc: [1, 2], balcOver: -0.4, balcD: 0.42 });
        portico(2.0, 1.22, 1.25, 0.95, L.trim); sm = chimney(K, 1.1, -0.4, b.top, b.yr + 0.34); sign = board(K, 0, 1.36, 2.24, 1.5, 0.26); occ = [-1.35, 0.95, 1.36];
        K.box('wood', 0, 0.7, 0.5, 0.05, 1.35, 0.45, 1.5); for (let i = 0; i < 6; i++) K.box('paint', [0xc8322d, 0x2f6fb5, 0xf2b21c][i % 3], 0.05, 0.75, 0.02, 1.08 + i * 0.11, 0.5, 1.55, -0.12);   // Skiständer
    } else if (cls === 'standard') {
        b = block(K, { w: 3.9, d: 2.9, floors: 3, fh: 1.0, axis: 'z', lowMat, door: 0, doorOpt: { glass: true, roof: false }, balc: [1, 2] });
        turret(K, -1.95, 1.25, 0, 3.3, 0.62); portico(1.9, 1.2, 1.45, 0.95, L.trim); glassBox(K, 1.35, 0.25, 1.75, 1.15, 0.85, 0.6);
        sm = chimney(K, 0.9, -0.5, b.top, b.yr + 0.36); sign = board(K, 0, 1.36, 2.44, 1.5, 0.26); occ = [1.35, 0.86, 2.12]; flags = [[-1.3, 0, 2.6]];
    } else if (cls === 'mid') {
        b = block(K, { w: 3.7, d: 3.0, floors: 4, fh: 1.02, axis: 'z', lowMat, balc: [1, 2, 3], rows: { 0: 'none' } });
        for (const sx of [-1, 1]) block(K, { x: sx * 2.6, z: -0.25, w: 1.7, d: 2.5, floors: 3, fh: 0.98, axis: 'x', lowMat, balc: [2], balcOver: -0.1, balcD: 0.4, skip: sx > 0 ? 'l' : 'r', roof: { hip: 0 } });
        glassBox(K, 0, 0.3, 1.95, 2.7, 0.98, 0.9); terrace(K, 0, 3.1, 5.0, 1.4); for (const x of [-1.7, 1.7]) { parasol(K, x, 0.26, 3.1, 0xb8322e); table(K, x, 0.26, 3.1); } 
        sm = chimney(K, 0.9, -0.6, b.top, b.yr + 0.4); sign = board(K, 0, 1.5, 2.46, 1.9, 0.28); occ = [-2.6, 0.95, 1.05]; flags = [[-2.35, 0, 3.7], [2.35, 0, 3.7]];
    } else if (cls === 'resort') {
        b = block(K, { x: -1.3, w: 3.7, d: 2.9, floors: 4, fh: 1.05, axis: 'z', lowMat, door: 0, doorOpt: { glass: true, roof: false }, balc: [1, 2, 3] });
        const c = block(K, { x: 2.5, z: -0.8, w: 3.2, d: 2.7, floors: 3, fh: 1.05, axis: 'x', lowMat, balc: [1, 2], balcOver: -0.2, balcD: 0.45 });
        glassBox(K, 0.78, 1.45, -0.35, 0.5, 0.8, 0.9); chimney(K, 3.3, -1.2, c.top, c.yr + 0.34, 0.24);
        K.at(MX(-1.3, 0, 0), () => portico(2.1, 1.25, 1.45, 1.05, L.trim));
        // Außenbecken mit Liegen
        K.box('stone', 0, 3.0, 0.4, 1.9, 2.4, 0.08, 1.95); K.box('wood', 0, 3.0, 0.05, 1.9, 2.4, 0.3, 1.95); K.box('metal', 0x2fa3d4, 1.9, 0.04, 1.15, 2.1, 0.325, 1.95);
        for (let i = 0; i < 3; i++) { K.box('paint', 0xf4efe4, 0.55, 0.05, 0.22, 3.45, 0.42, 1.4 + i * 0.5); K.box('paint', 0xf4efe4, 0.2, 0.05, 0.22, 3.72, 0.5, 1.4 + i * 0.5, 0, 0, 0.7); } parasol(K, 3.75, 0.3, 1.0, 0x2f7fb8, 0.42);
        sm = chimney(K, -0.5, -0.6, b.top, b.yr + 0.4); sign = board(K, -1.3, 1.42, 2.54, 1.7, 0.28); occ = [-2.75, 0.95, 1.55]; flags = [[-2.7, 0, 2.7], [0.1, 0, 2.7]];
    } else {
        // Grandhotel: hoher Mittelbau, zwei Flügel, Ecktürme, Säulenportal, roter Teppich
        b = block(K, { w: 3.9, d: 3.2, floors: 5, fh: 1.08, axis: 'z', lowMat, lowFloors: 2, door: 0, doorOpt: { glass: true, roof: false }, balc: [2, 3, 4] });
        for (const sx of [-1, 1]) { const f = block(K, { x: sx * 2.95, z: -0.2, w: 2.2, d: 2.7, floors: 4, fh: 1.05, axis: 'x', lowMat, balc: [1, 2, 3], balcOver: -0.5, balcD: 0.42, skip: sx > 0 ? 'l' : 'r', roof: { hip: 0 } }); turret(K, sx * 4.0, 1.1, 0, f.top + 0.3, 0.56); }
        portico(2.8, 1.45, 1.6, 1.4, gold); K.box('paint', 0x9f1d34, 1.0, 0.03, 2.4, 0, 0.03, 3.1); for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { K.cyl('metal', gold, 0.02, 0.03, 0.42, sx * 0.6, 0.21, 2.4 + i * 0.7, 0, 0, 6); }
        for (const sx of [-1, 1]) { K.cyl('stone', 0, 0.22, 0.17, 0.32, sx * 1.75, 0.16, 2.9, 0, 0, 8); K.put('paint', new THREE.ConeGeometry(0.26, 0.75, 7), 0x2d5a3c, MX(sx * 1.75, 0.68, 2.9)); K.put('snow', new THREE.ConeGeometry(0.15, 0.4, 7), 0, MX(sx * 1.75, 0.92, 2.9)); }
        sm = chimney(K, 1.0, -0.7, b.top, b.yr + 0.4); sign = board(K, 0, 1.68, 3.02, 2.1, 0.32); occ = [-2.95, 0.98, 1.22]; flags = [[-2.3, 0, 3.0], [2.3, 0, 3.0]];
    }
    return { group: K.done(), smoke: sm, top: b.yr, sign, occ, flags };
}

/** Gasthaus: 'restaurant' | 'huette' | 'berg' | 'panorama' | 'sterne'. */
export function buildGasthaus(kind = 'restaurant', seed = 1) {
    const K = houseKit(seed + 23), L = H.L, lowMat = altMat(seed); let b, sign, sm, flags = [];
    if (kind === 'apres') {
        // Schirmbar-Hütte: offener Tresen, Stehtische, Lichterketten an Masten, Heizstrahler
        b = block(K, { w: 3.3, d: 2.1, z: -0.5, floors: 1, fh: 1.3, axis: 'x', lowMat, rows: { 0: 'none' } }); sm = chimney(K, -1.1, -0.9, b.top, b.yr + 0.3); const zf = 0.55;
        K.box('lit', 0, 2.5, 0.62, 0.03, 0, 1.08, zf + 0.012); K.box('wood', 0, 2.9, 0.42, 0.36, 0, 0.52, zf + 0.2); K.box('paint', L.trim, 3.0, 0.06, 0.5, 0, 0.76, zf + 0.24); for (const sx of [-1, 0, 1]) K.box('paint', L.trim, 0.09, 0.72, 0.07, sx * 1.28, 1.08, zf + 0.03);
        for (let i = 0; i < 12; i++) K.cyl('paint', [0x2f7f4a, 0xc8322d, 0xe0a030, 0xd8e2ea][i % 4], 0.03, 0.035, 0.2, -1.1 + i * 0.2, 0.92 + (i % 2) * 0.24, zf + 0.05, 0, 0, 6);
        terrace(K, 0, 1.75, 3.7, 1.9, 0.26); for (const [x, zz] of [[-1.15, 1.75], [0.1, 1.95], [1.25, 1.65]]) { K.cyl('metal', 0x9aa4ae, 0.03, 0.035, 0.62, x, 0.57, zz, 0, 0, 7); K.cyl('wood', 0, 0.26, 0.26, 0.045, x, 0.89, zz, 0, 0, 12); for (const a of [0, 2, 4]) K.cyl('paint', 0xe8c25a, 0.03, 0.025, 0.1, x + Math.cos(a) * 0.14, 0.96, zz + Math.sin(a) * 0.14, 0, 0, 6); }
        for (const sx of [-1, 1]) { K.cyl('wood', 0, 0.035, 0.045, 1.9, sx * 1.78, 1.2, 2.62, 0, 0, 6); K.cyl('metal', 0x8d97a2, 0.03, 0.04, 1.25, sx * 0.62, 0.88, 2.35, 0, 0, 6); K.put('metal', new THREE.ConeGeometry(0.2, 0.1, 10), 0xaab2ba, MX(sx * 0.62, 1.6, 2.35)); K.cyl('lamp', 0, 0.07, 0.07, 0.1, sx * 0.62, 1.5, 2.35, 0, 0, 8); }
        const chain = (A, B, n) => { for (let i = 1; i < n; i++) { const t = i / n; K.box('lamp', 0, 0.05, 0.07, 0.05, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - Math.sin(t * Math.PI) * 0.18, A[2] + (B[2] - A[2]) * t); } };
        chain([-1.78, 2.1, 2.62], [1.78, 2.1, 2.62], 14); for (const sx of [-1, 1]) chain([sx * 1.78, 1.62, 0.75], [sx * 1.78, 2.1, 2.62], 8);
        sign = board(K, 0, 1.53, zf + 0.42, 1.5, 0.24);
    } else if (kind === 'huette') {
        b = block(K, { w: 2.3, d: 1.9, floors: 1, fh: 1.15, z: -0.35, axis: 'z', lowMat, door: 0, bay: 0.8 }); sm = chimney(K, 0.6, -0.8, b.top - 0.1, b.yr + 0.34);
        terrace(K, 0, 1.2, 2.6, 1.1, 0.24); table(K, -0.75, 0.24, 1.25, Math.PI / 2); table(K, 0.8, 0.24, 1.25, Math.PI / 2); yard(K, 1.5, -0.4); sign = board(K, 0, 1.6 + 0.02, 0.98, 1.2, 0.2);
    } else {
        const big = kind !== 'restaurant', w = big ? 4.0 : 3.1, d = big ? 2.7 : 2.3, pan = kind === 'panorama', st = kind === 'sterne', fl = kind === 'restaurant' ? 1 : 2, z = -0.4;
        b = block(K, { w, d, z, floors: fl, fh: 1.12, axis: pan ? 'x' : 'z', lowMat, door: pan ? null : 0, doorOpt: { glass: st, roof: !st }, balc: fl > 1 ? [1] : [], rows: pan ? { 0: 'none' } : {} });
        const zf = z + d / 2; sm = chimney(K, w * 0.26, z - d * 0.2, b.top - 0.1, b.yr + 0.36);
        if (pan) { glassBox(K, 0, 0.3, zf + 0.6, w * 0.96, 1.0, 1.2); K.cyl('metal', 0x8d97a2, 0.03, 0.04, 0.55, 2.2, 0.55, 2.7, 0, 0, 6); K.cyl('metal', 0x2f6fb5, 0.05, 0.07, 0.34, 2.2, 0.9, 2.72, 1.3, 0, 8); }
        else if (big) for (const sx of [-1, 1]) glassBox(K, sx * w * 0.32, 0.3, zf + 0.3, w * 0.28, 0.9, 0.6);
        const tz = zf + (pan ? 1.85 : 1.05), td = pan ? 1.2 : 1.7; terrace(K, 0, tz + (big && !pan ? 0.25 : 0), w + 0.5, td); const n = big ? 3 : 2;
        for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (w + 0.1), pz = tz + (big ? 0.35 : 0.2); if (st) { K.cyl('paint', 0xfbfaf6, 0.27, 0.3, 0.38, x, 0.45, pz, 0, 0, 12); K.cyl('lamp', 0, 0.02, 0.025, 0.1, x, 0.69, pz, 0, 0, 6); for (const sx of [-1, 1]) K.box('paint', 0x5a2430, 0.18, 0.36, 0.18, x + sx * 0.42, 0.44, pz); } else { table(K, x, 0.26, pz); parasol(K, x, 0.26, pz, [0xc8322d, 0xe09a2a][i % 2]); } }
        if (st) { const g = 0xd4af37; K.box('paint', 0x5a1f2c, 1.7, 0.06, 0.8, 0, 1.33, zf + 0.42, 0.22); for (const sx of [-1, 1]) K.cyl('metal', g, 0.035, 0.045, 1.05, sx * 0.78, 0.78, zf + 0.78, 0, 0, 8); K.put('metal', new THREE.OctahedronGeometry(0.2), g, MX(0, b.yr + 0.36, z + d / 2)); }
        sign = board(K, 0, pan ? 1.62 : fl > 1 ? 1.4 : 1.42, pan ? zf + 1.36 : zf + (fl > 1 ? 0.62 : 0.7), pan ? 1.9 : fl > 1 ? 1.4 : 1.1, fl > 1 ? 0.24 : 0.2); if (big) flags = [[-w / 2 - 0.1, 0.26, tz + 0.7]];
    }
    return { group: K.done(), smoke: sm, top: b.yr, sign, flags };
}
/** Nur ein Dach (für Betriebsgebäude): w × d über der Traufe bei y = 0, Firsthöhe rund h, First entlang x. */
export function buildRoof(w, d, h) {
    const K = houseKit(5), over = 0.2, dd = Math.max(0.6, d - over * 2); roof(K, Math.max(0.6, w - over * 1.7), dd, 0.02, { small: w < 2.2, over, hip: Math.min(H.L.hip, 0.35), pitch: Math.atan2(h * (H.L.pitch > 0.7 ? 1.25 : 1), d / 2) });
    return K.done();
}
export { MX, windowAt, bench, board, chimney, glassBox, lantern };       // Bauteile für weitere Gebäude (Medic3D.js)
