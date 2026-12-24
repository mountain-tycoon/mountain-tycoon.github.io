// ============================================================
// AUTOS UND BUSSE – moderne und alte im Wechsel (Dez. 2026).
// Karosserien sind Lofts: Querschnitte mit runden Ecken entlang der Längsachse, dazu Glashaus, Holme, Radläufe, Räder mit Felgen.
// Je Bauform und Farbe wird die Form EINMAL gebaut und geteilt; alle Wagen teilen sich drei Materialien (Lack, Matt, Glas) mit
// Eckfarben, nur die Rücklichter hat jeder für sich (Bremslicht). Nur allgemeine Formen – keine Nachbauten echter Modelle.
// Vorn ist +z, Boden bei y = 0.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachFx } from './Puffs3D.js';

const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.22, envMapIntensity: 0.45 });
const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.15 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x1c2c3a, roughness: 0.1, metalness: 0.55, envMapIntensity: 0.9 });
const LAMP = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe7a0, emissiveIntensity: 0.7, roughness: 0.3 });
const DARK = 0x1a1e24, CHROME = 0xc9d0d7, TYRE = 0x15181c, SNOW = 0xf3f6fa, STEEL = 0x8b949e;

/** Loft durch Stationen [z, halbe Breite, unten, oben, Eckenradius] – geschlossener Körper mit runden Kanten. */
export function loft(stations, crease = 0.6) {
    const ring = ([z, hw, y0, y1, r = 0.05]) => {
        const p = [], q = Math.min(r, hw * 0.98, (y1 - y0) * 0.49);
        for (const [cx, cy, a0] of [[hw - q, y1 - q, 0], [-hw + q, y1 - q, 1], [-hw + q, y0 + q, 2], [hw - q, y0 + q, 3]]) for (let i = 0; i <= 2; i++) { const a = (a0 + i / 2) * Math.PI / 2; p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q, z]); }
        return p;
    };
    const R = stations.map(ring), n = 12, pos = [];
    const tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (let s = 0; s + 1 < R.length; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(R[s][i], R[s][j], R[s + 1][j]); tri(R[s][i], R[s + 1][j], R[s + 1][i]); }
    for (const [k, f] of [[0, 1], [R.length - 1, 0]]) for (let i = 1; i < n - 1; i++) { if (f) tri(R[k][0], R[k][i + 1], R[k][i]); else tri(R[k][0], R[k][i], R[k][i + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // Die Reihenfolge der Stationen darf auf- oder absteigen: Flächen nach außen drehen
    if (stations[0][0] > stations[stations.length - 1][0]) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));        // leer, nur damit sich der Loft mit Kisten verschmelzen lässt
    g.computeVertexNormals();
    return toCreasedNormals(g, crease);
}

/** Sammelkasten: Teile je Materialgruppe mit Eckfarbe, am Ende je Gruppe ein Netz. */
export function kit() {
    const bins = {}, col = new THREE.Color(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    const put = (bin, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
        const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
        g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
        const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(color); for (let i = 0; i < n; i++) col.toArray(c, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (bins[bin] = bins[bin] || []).push(g);
    };
    const box = (bin, color, w, h, d, x, y, z, rx, ry, rz) => put(bin, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
    const cyl = (bin, color, r, h, x, y, z, rx = 0, ry = 0, rz = 0, n = 14, r2 = r) => put(bin, new THREE.CylinderGeometry(r2, r, h, n), color, x, y, z, rx, ry, rz);
    /** Stab von Punkt a nach b */
    const beam = (bin, color, a, b, t) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), L = d.length(), g = new THREE.BoxGeometry(t, L + t * 0.5, t); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); put(bin, g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
    const done = () => Object.fromEntries(Object.entries(bins).map(([k, l]) => [k, mergeGeometries(l, false)]));
    return { put, box, cyl, beam, done };
}

/** Räder mit Felgen und dunklen Radläufen. */
function wheelSet(K, { hw, zs, r = 0.19, rim = 0xaeb6bf, cap = DARK, wide = 0.15, arch = DARK, spokes = 5, old = false }) {
    for (const sx of [-1, 1]) for (const z of zs) {
        const x = sx * (hw - wide * 0.42);
        K.cyl('matte', arch, r * 1.2, 0.03, sx * (hw - 0.006), r + 0.015, z, 0, 0, Math.PI / 2, 18);
        K.cyl('matte', TYRE, r, wide, x, r, z, 0, 0, Math.PI / 2, 18);
        K.cyl('paint', rim, r * 0.66, 0.02, x + sx * wide * 0.5, r, z, 0, 0, Math.PI / 2, 14);
        if (old) { K.cyl('matte', TYRE, r * 0.52, 0.02, x + sx * (wide * 0.5 + 0.006), r, z, 0, 0, Math.PI / 2, 14); K.cyl('paint', cap, r * 0.42, 0.04, x + sx * (wide * 0.5 + 0.008), r, z, 0, 0, sx * -Math.PI / 2, 12, r * 0.2); }
        else { for (let i = 0; i < spokes; i++) { const a = i / spokes * 6.283; K.box('matte', cap, 0.012, r * 0.34, r * 0.17, x + sx * (wide * 0.5 + 0.01), r + Math.cos(a + 0.6) * r * 0.42, z + Math.sin(a + 0.6) * r * 0.42, a + 0.6); } }
    }
}
/**
 * Glashaus: Trapez aus Scheiben mit Holmen und Dachschale.
 * y0/y1 = Brüstung/Dach, zb = [hinten, vorn] unten, zt = [hinten, vorn] oben, wb/wt halbe Breite unten/oben, posts = z-Lagen der Mittelholme (0…1)
 */
function greenhouse(K, { y0, y1, zb, zt, wb, wt, color, roof = color, posts = [0.5], t = 0.035, over = 0.02, thick = 0.05, rr = 0.03 }) {
    const P = (z0, z1, w, y) => [[-w, y, z0], [w, y, z0], [w, y, z1], [-w, y, z1]];
    const b = P(zb[0], zb[1], wb, y0), u = P(zt[0], zt[1], wt, y1), pos = [], f = (a, c, d, e) => pos.push(...a, ...c, ...d, ...a, ...d, ...e);
    f(b[1], b[0], u[0], u[1]); f(b[3], b[2], u[2], u[3]); f(b[2], b[1], u[1], u[2]); f(b[0], b[3], u[3], u[0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); K.put('glass', g, 0xffffff);
    for (let i = 0; i < 4; i++) K.beam('paint', color, b[i], u[i], t);
    for (const s of posts) for (const sx of [-1, 1]) K.beam('matte', DARK, [sx * wb, y0, zb[0] + (zb[1] - zb[0]) * s], [sx * wt, y1, zt[0] + (zt[1] - zt[0]) * s], t * 0.9);
    K.put('paint', loft([[zt[0] - over, wt * 0.94, y1 - 0.01, y1 + thick * 0.6, rr], [zt[0] + 0.06, wt + 0.012, y1 - 0.015, y1 + thick, rr], [zt[1] - 0.1, wt + 0.012, y1 - 0.015, y1 + thick, rr], [zt[1] + over, wt * 0.94, y1 - 0.01, y1 + thick * 0.5, rr]]), roof);
}
const plates = (K, zf, zb, y = 0.24) => { for (const [z, h] of [[zf, y], [zb, y + 0.06]]) K.box('matte', 0xeef1f5, 0.24, 0.06, 0.015, 0, h, z); };
const mirrors = (K, hw, y, z, c = DARK) => { for (const sx of [-1, 1]) { K.box('paint', c, 0.07, 0.06, 0.05, sx * (hw + 0.045), y, z); K.box('matte', DARK, 0.05, 0.015, 0.02, sx * (hw + 0.005), y - 0.02, z); } };
const handles = (K, hw, y, zs, c = CHROME) => { for (const sx of [-1, 1]) for (const z of zs) K.box('paint', c, 0.012, 0.015, 0.075, sx * (hw + 0.004), y, z); };
const seams = (K, hw, y0, y1, zs) => { for (const sx of [-1, 1]) for (const z of zs) K.box('matte', DARK, 0.008, y1 - y0, 0.007, sx * hw, (y0 + y1) / 2, z); };
const round = (K, x, y, z, r = 0.06, ring = CHROME) => { K.cyl('paint', ring, r * 1.25, 0.03, x, y, z, Math.PI / 2, 0, 0, 16); K.cyl('lamp', 0xffffff, r, 0.02, x, y, z + 0.016, Math.PI / 2, 0, 0, 16); };
const chromeBumpers = (K, w, y, zf, zb) => { for (const [z, s] of [[zf, 1], [zb, -1]]) { K.box('paint', CHROME, w, 0.05, 0.05, 0, y, z); for (const sx of [-1, 1]) { K.box('paint', CHROME, 0.05, 0.05, 0.1, sx * w * 0.5, y, z - s * 0.04); K.box('paint', CHROME, 0.035, 0.11, 0.03, sx * w * 0.22, y + 0.02, z + s * 0.025); } } };

// ===== WINTERGEPÄCK =====
const SKI_COL = [0xe11d48, 0x2563eb, 0xfacc15, 0x16a34a, 0xf3f4f6];
function luggage(K, kind, y, z, len, hw, seed) {
    const rails = () => { for (const s of [-0.28, 0.28]) K.box('matte', DARK, hw * 1.9, 0.02, 0.035, 0, y + 0.03, z + s * len); };
    if (kind === 'box') { rails(); K.put('paint', loft([[z - len * 0.5, 0.13, y + 0.06, y + 0.15, 0.04], [z - len * 0.3, 0.2, y + 0.05, y + 0.2, 0.06], [z + len * 0.25, 0.2, y + 0.05, y + 0.2, 0.06], [z + len * 0.6, 0.1, y + 0.05, y + 0.1, 0.02]]), 0x23272e); }
    else if (kind === 'ski') { rails(); for (let k = 0; k < 4; k++) K.box('paint', SKI_COL[(seed + (k >> 1)) % 5], 0.05, 0.02, len * 1.25, (k - 1.5) * 0.085, y + 0.055, z); for (const s of [-0.28, 0.28]) K.box('matte', DARK, 0.4, 0.02, 0.03, 0, y + 0.075, z + s * len); }
    else if (kind === 'snow') K.put('matte', loft([[z - len * 0.5, hw * 0.8, y - 0.01, y + 0.03, 0.02], [z - len * 0.2, hw * 0.93, y - 0.01, y + 0.075, 0.04], [z + len * 0.3, hw * 0.93, y - 0.01, y + 0.06, 0.04], [z + len * 0.5, hw * 0.75, y - 0.01, y + 0.02, 0.01]]), SNOW);
    else if (kind === 'rack') {     // offener Dachträger mit Koffern und Holzski
        for (const sx of [-1, 1]) K.box('paint', CHROME, 0.02, 0.02, len, sx * hw * 0.82, y + 0.09, z);
        for (let i = 0; i < 4; i++) { K.box('paint', CHROME, hw * 1.64, 0.018, 0.02, 0, y + 0.05, z + (i / 3 - 0.5) * len); for (const sx of [-1, 1]) K.box('paint', CHROME, 0.018, 0.09, 0.018, sx * hw * 0.82, y + 0.045, z + (i / 3 - 0.5) * len); }
        K.box('matte', 0x7a4b28, 0.24, 0.12, 0.34, -0.12, y + 0.12, z - len * 0.18); K.box('matte', 0x3e5a4a, 0.2, 0.1, 0.26, 0.14, y + 0.11, z - len * 0.22); K.box('matte', 0xd9b36a, 0.245, 0.02, 0.05, -0.12, y + 0.15, z - len * 0.18);
        for (let k = 0; k < 2; k++) K.box('paint', 0xb8793a, 0.045, 0.02, len * 1.1, 0.04 + k * 0.07, y + 0.075 + k * 0.004, z + 0.06);
    }
}

// ===== BAUFORMEN =====
// Jede liefert { roof: [y, z, Länge, halbe Breite] fürs Gepäck, tail: [[x, y, z, w, h, rund]] }
const BUILD = {
    /** Moderner Kombi */
    wagon(K, c) {
        K.put('paint', loft([[-1.0, 0.36, 0.2, 0.5, 0.08], [-0.92, 0.44, 0.15, 0.57, 0.08], [-0.3, 0.455, 0.13, 0.58, 0.07], [0.42, 0.455, 0.13, 0.56, 0.07], [0.82, 0.44, 0.14, 0.49, 0.09], [0.97, 0.38, 0.17, 0.42, 0.1], [1.02, 0.31, 0.21, 0.36, 0.07]]), c);
        greenhouse(K, { y0: 0.56, y1: 0.8, zb: [-0.93, 0.5], zt: [-0.78, 0.08], wb: 0.42, wt: 0.345, color: c, posts: [0.28, 0.62] });
        K.box('matte', DARK, 0.8, 0.07, 0.04, 0, 0.17, 0.98); K.box('matte', DARK, 0.5, 0.075, 0.03, 0, 0.32, 1.012); K.box('matte', DARK, 0.78, 0.08, 0.04, 0, 0.19, -0.985);
        for (const sx of [-1, 1]) { K.box('lamp', 0, 0.15, 0.035, 0.05, sx * 0.31, 0.385, 0.972, 0, sx * 0.45); K.box('matte', DARK, 0.012, 0.05, 1.0, sx * 0.456, 0.16, 0); K.box('paint', CHROME, 0.02, 0.02, 0.9, sx * 0.33, 0.865, -0.35); }
        wheelSet(K, { hw: 0.46, zs: [-0.62, 0.63] }); mirrors(K, 0.44, 0.6, 0.36, c); handles(K, 0.456, 0.5, [-0.38, 0.06], c); seams(K, 0.457, 0.2, 0.55, [-0.42, 0.0, 0.42]); plates(K, 1.03, -1.0);
        return { roof: [0.85, -0.35, 0.8, 0.35], tail: [[0.32, 0.44, -0.975, 0.2, 0.05]] };
    },
    /** SUV mit schwarzen Radläufen und Zweifarbdach */
    suv(K, c) {
        K.put('paint', loft([[-1.03, 0.4, 0.27, 0.6, 0.08], [-0.95, 0.475, 0.22, 0.68, 0.08], [-0.2, 0.49, 0.2, 0.68, 0.07], [0.48, 0.49, 0.2, 0.67, 0.07], [0.9, 0.475, 0.21, 0.61, 0.09], [1.04, 0.42, 0.25, 0.54, 0.09]]), c);
        K.put('matte', loft([[-1.05, 0.42, 0.17, 0.3, 0.05], [-0.9, 0.5, 0.15, 0.29, 0.04], [0.9, 0.5, 0.15, 0.29, 0.04], [1.06, 0.42, 0.17, 0.31, 0.05]]), DARK);
        greenhouse(K, { y0: 0.66, y1: 0.91, zb: [-0.98, 0.52], zt: [-0.82, 0.16], wb: 0.45, wt: 0.385, color: DARK, roof: 0x20252c, posts: [0.24, 0.6], t: 0.045 });
        K.box('matte', DARK, 0.56, 0.17, 0.03, 0, 0.42, 1.035); K.box('paint', CHROME, 0.4, 0.015, 0.02, 0, 0.45, 1.055); K.box('paint', STEEL, 0.5, 0.05, 0.03, 0, 0.2, 1.06);
        for (const sx of [-1, 1]) { K.box('lamp', 0, 0.16, 0.025, 0.05, sx * 0.34, 0.55, 1.0, 0, sx * 0.35); K.box('lamp', 0, 0.06, 0.07, 0.04, sx * 0.36, 0.42, 1.015, 0, sx * 0.35); K.box('paint', CHROME, 0.02, 0.025, 1.0, sx * 0.37, 0.985, -0.33); }
        wheelSet(K, { hw: 0.5, zs: [-0.64, 0.65], r: 0.22, wide: 0.17 }); mirrors(K, 0.48, 0.71, 0.42, c); handles(K, 0.49, 0.59, [-0.36, 0.1], c); seams(K, 0.491, 0.3, 0.65, [-0.42, 0.04, 0.47]); plates(K, 1.075, -1.045, 0.28);
        return { roof: [0.97, -0.33, 0.85, 0.38], tail: [[0.39, 0.56, -1.0, 0.1, 0.15]] };
    },
    /** Elektroauto: ein Bogen vom Bug zum Heck, Lichtleiste */
    ev(K, c) {
        K.put('paint', loft([[-0.98, 0.35, 0.22, 0.55, 0.1], [-0.88, 0.445, 0.16, 0.62, 0.11], [-0.2, 0.46, 0.13, 0.59, 0.1], [0.4, 0.46, 0.13, 0.56, 0.1], [0.8, 0.435, 0.14, 0.49, 0.12], [0.98, 0.34, 0.18, 0.4, 0.1], [1.02, 0.25, 0.22, 0.34, 0.06]]), c);
        greenhouse(K, { y0: 0.57, y1: 0.8, zb: [-0.9, 0.62], zt: [-0.52, 0.08], wb: 0.42, wt: 0.32, color: DARK, roof: 0x11161c, posts: [0.5], t: 0.035, thick: 0.035 });
        K.box('lamp', 0, 0.56, 0.018, 0.03, 0, 0.415, 0.965, -0.4); K.box('matte', DARK, 0.46, 0.07, 0.03, 0, 0.225, 1.015); K.put('paint', loft([[-1.0, 0.3, 0.6, 0.625, 0.01], [-0.86, 0.38, 0.62, 0.65, 0.012]]), c);
        for (const sx of [-1, 1]) K.box('matte', DARK, 0.012, 0.045, 1.0, sx * 0.462, 0.155, 0);
        wheelSet(K, { hw: 0.465, zs: [-0.64, 0.64], r: 0.2, rim: 0x2b3038, cap: 0xd4dae0, spokes: 7 }); mirrors(K, 0.43, 0.6, 0.4, DARK); seams(K, 0.461, 0.2, 0.55, [-0.38, 0.06, 0.48]); plates(K, 1.03, -0.99, 0.26);
        return { roof: [0.835, -0.22, 0.55, 0.32], tail: [[0, 0.52, -0.985, 0.62, 0.028]] };
    },
    /** Pritschenwagen (Pickup) mit Schneeladung */
    pickup(K, c, seed) {
        K.put('paint', loft([[-1.1, 0.44, 0.25, 0.42, 0.04], [-0.2, 0.475, 0.22, 0.44, 0.05], [0.3, 0.475, 0.22, 0.64, 0.06], [0.55, 0.475, 0.22, 0.63, 0.07], [0.98, 0.45, 0.24, 0.57, 0.08], [1.08, 0.4, 0.27, 0.52, 0.07]]), c);
        K.put('paint', loft([[-0.22, 0.475, 0.4, 0.65, 0.04], [0.42, 0.475, 0.4, 0.65, 0.04]]), c);
        for (const sx of [-1, 1]) K.box('paint', c, 0.04, 0.24, 0.86, sx * 0.453, 0.53, -0.66); K.box('paint', c, 0.9, 0.24, 0.035, 0, 0.53, -1.085); K.box('matte', DARK, 0.86, 0.02, 0.84, 0, 0.445, -0.66);
        for (const sx of [-1, 1]) K.box('matte', DARK, 0.05, 0.02, 0.88, sx * 0.453, 0.655, -0.66);
        if (seed % 2) K.put('matte', loft([[-1.04, 0.36, 0.44, 0.52, 0.05], [-0.7, 0.42, 0.44, 0.72, 0.12], [-0.3, 0.42, 0.44, 0.62, 0.1]]), SNOW); else { K.box('matte', 0x9a6b3a, 0.36, 0.2, 0.3, -0.18, 0.56, -0.45); K.box('matte', 0x55606c, 0.28, 0.16, 0.34, 0.2, 0.54, -0.6); K.cyl('matte', 0xd97a1c, 0.09, 0.2, 0.1, 0.56, -0.92); }
        greenhouse(K, { y0: 0.63, y1: 0.9, zb: [-0.2, 0.52], zt: [-0.12, 0.2], wb: 0.44, wt: 0.375, color: c, posts: [0.42], t: 0.045 });
        K.box('matte', DARK, 0.6, 0.15, 0.03, 0, 0.43, 1.075); K.box('matte', DARK, 0.92, 0.09, 0.07, 0, 0.27, 1.08); K.box('matte', DARK, 0.86, 0.06, 0.06, 0, 0.28, -1.12);
        for (const sx of [-1, 1]) K.box('lamp', 0, 0.1, 0.1, 0.04, sx * 0.36, 0.47, 1.055, 0, sx * 0.25);
        for (const x of [-0.24, 0, 0.24]) K.box('lamp', 0, 0.09, 0.03, 0.02, x, 0.985, 0.17); K.box('matte', DARK, 0.66, 0.04, 0.05, 0, 0.982, 0.145);
        wheelSet(K, { hw: 0.49, zs: [-0.7, 0.68], r: 0.22, wide: 0.17, rim: 0x3a4048, cap: 0xb7bfc7 }); mirrors(K, 0.47, 0.7, 0.42); handles(K, 0.476, 0.58, [0.02], DARK); seams(K, 0.477, 0.28, 0.62, [-0.2, 0.42]); plates(K, 1.12, -1.13, 0.27);
        return { roof: null, tail: [[0.43, 0.53, -1.1, 0.06, 0.16]] };
    },
    /** Transporter der Hotels: hoher Kasten mit Farbstreifen */
    van(K, c) {
        K.put('paint', loft([[-1.12, 0.43, 0.2, 0.98, 0.06], [-1.05, 0.48, 0.18, 1.04, 0.07], [0.25, 0.48, 0.18, 1.04, 0.08], [0.42, 0.47, 0.18, 0.98, 0.09], [0.74, 0.465, 0.18, 0.63, 0.08], [1.02, 0.43, 0.2, 0.52, 0.09], [1.1, 0.36, 0.23, 0.45, 0.06]]), 0xeef0f2);
        const pos = [-0.4, 0.985, 0.36, 0.4, 0.985, 0.36, 0.43, 0.655, 0.755, -0.4, 0.985, 0.36, 0.43, 0.655, 0.755, -0.43, 0.655, 0.755], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? v + 0.02 : i % 3 === 2 ? v + 0.015 : v)), 3)); g.computeVertexNormals(); if (g.attributes.normal.getZ(0) < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); } K.put('glass', g, 0);
        for (const sx of [-1, 1]) { K.box('glass', 0, 0.012, 0.25, 0.34, sx * 0.478, 0.79, 0.24); K.box('glass', 0, 0.012, 0.25, 0.42, sx * 0.481, 0.79, -0.24); K.box('glass', 0, 0.012, 0.25, 0.42, sx * 0.481, 0.79, -0.74); K.box('paint', c, 0.012, 0.13, 1.9, sx * 0.482, 0.52, -0.16); K.box('paint', c, 0.012, 0.03, 1.9, sx * 0.482, 0.42, -0.16); K.box('lamp', 0, 0.12, 0.08, 0.04, sx * 0.33, 0.44, 1.05, 0, sx * 0.4); K.box('matte', DARK, 0.012, 0.018, 0.75, sx * 0.484, 0.62, -0.62); }
        K.box('glass', 0, 0.7, 0.26, 0.012, 0, 0.8, -1.115, 0.05); K.box('matte', DARK, 0.86, 0.09, 0.05, 0, 0.22, 1.09); K.box('matte', DARK, 0.42, 0.07, 0.03, 0, 0.37, 1.1); K.box('matte', DARK, 0.86, 0.08, 0.05, 0, 0.23, -1.12);
        wheelSet(K, { hw: 0.485, zs: [-0.68, 0.7], r: 0.2, rim: 0x9aa2ab }); mirrors(K, 0.47, 0.74, 0.55); seams(K, 0.484, 0.26, 0.98, [-0.02, 0.45]); plates(K, 1.125, -1.15, 0.24);
        return { roof: [1.045, -0.4, 1.0, 0.46], tail: [[0.44, 0.5, -1.11, 0.05, 0.22]] };
    },
    /** Kleinwagen der Sechziger: rund, kurz, Chrom */
    mini(K, c, s) {
        K.put('paint', loft([[-0.84, 0.24, 0.28, 0.42, 0.08], [-0.78, 0.34, 0.22, 0.52, 0.13], [-0.55, 0.4, 0.17, 0.6, 0.14], [0, 0.41, 0.16, 0.6, 0.12], [0.4, 0.4, 0.16, 0.59, 0.13], [0.7, 0.36, 0.19, 0.52, 0.14], [0.82, 0.25, 0.26, 0.42, 0.09]]), c);
        for (const sx of [-1, 1]) for (const z of [-0.5, 0.52]) K.put('paint', loft([[z - 0.27, 0.05, 0.22, 0.3, 0.03], [z - 0.12, 0.085, 0.2, 0.46, 0.08], [z + 0.12, 0.085, 0.2, 0.46, 0.08], [z + 0.27, 0.05, 0.22, 0.3, 0.03]]), c, sx * 0.37);
        greenhouse(K, { y0: 0.57, y1: 0.8, zb: [-0.6, 0.4], zt: [-0.42, 0.16], wb: 0.355, wt: 0.29, color: c, roof: s % 3 ? c : 0xf2ead8, posts: [0.46], t: 0.045, thick: 0.075, rr: 0.07, over: 0.04 });
        round(K, 0.24, 0.44, 0.765); round(K, -0.24, 0.44, 0.765); chromeBumpers(K, 0.7, 0.23, 0.87, -0.89);
        for (const sx of [-1, 1]) K.box('paint', CHROME, 0.012, 0.014, 0.95, sx * 0.413, 0.42, 0); K.box('paint', CHROME, 0.16, 0.05, 0.02, 0, 0.36, 0.82); K.box('paint', CHROME, 0.02, 0.012, 0.3, 0, 0.592, 0.5, 0.12);
        wheelSet(K, { hw: 0.455, zs: [-0.5, 0.52], r: 0.165, wide: 0.11, rim: 0xf0e9d9, cap: CHROME, old: true, arch: c }); mirrors(K, 0.36, 0.62, 0.36, CHROME); handles(K, 0.41, 0.49, [-0.1]); seams(K, 0.411, 0.24, 0.57, [-0.18, 0.28]); plates(K, 0.9, -0.92, 0.22);
        return { roof: [0.87, -0.13, 0.5, 0.29], tail: [[0.27, 0.42, -0.79, 0.07, 0.07, 1]] };
    },
    /** Alter Kastenbus: zweifarbig, geteilte Scheibe, runde Lampen */
    bulli(K, c) {
        const cream = 0xf1e8d3; if (c === 0xe7ddc4) c = 0x5fa3a0;         // Creme auf Creme wäre einfarbig
        K.put('paint', loft([[-1.02, 0.36, 0.2, 0.56, 0.09], [-0.94, 0.43, 0.15, 0.57, 0.08], [0.86, 0.43, 0.15, 0.57, 0.08], [0.98, 0.39, 0.17, 0.57, 0.1], [1.02, 0.31, 0.22, 0.54, 0.1]]), c);
        K.put('paint', loft([[-1.0, 0.35, 0.55, 0.92, 0.1], [-0.92, 0.42, 0.55, 0.99, 0.12], [0.72, 0.42, 0.55, 0.99, 0.12], [0.86, 0.4, 0.55, 0.93, 0.13], [0.97, 0.36, 0.55, 0.66, 0.05]]), cream);
        for (const sx of [-1, 1]) { K.box('glass', 0, 0.3, 0.21, 0.02, sx * 0.17, 0.79, 0.94, -0.36); for (const z of [-0.76, -0.38, 0, 0.42]) K.box('glass', 0, 0.012, 0.2, z > 0.3 ? 0.36 : 0.3, sx * 0.42, 0.77, z); K.box('paint', CHROME, 0.012, 0.016, 1.8, sx * 0.433, 0.565, -0.05); K.box('paint', cream, 0.03, 0.05, 0.03, sx * 0.44, 0.17, 0.2); }
        K.box('glass', 0, 0.5, 0.18, 0.03, 0, 0.79, -0.995, 0.06); round(K, 0.25, 0.43, 0.99, 0.07); round(K, -0.25, 0.43, 0.99, 0.07); K.cyl('paint', cream, 0.075, 0.02, 0, 0.42, 1.025, Math.PI / 2, 0, 0, 18); K.cyl('paint', c, 0.05, 0.024, 0, 0.42, 1.026, Math.PI / 2, 0, 0, 6);
        for (const [z, s] of [[1.05, 1], [-1.05, -1]]) { K.box('paint', cream, 0.8, 0.07, 0.05, 0, 0.21, z); for (const sx of [-1, 1]) K.box('paint', cream, 0.05, 0.07, 0.12, sx * 0.41, 0.21, z - s * 0.05); }
        wheelSet(K, { hw: 0.435, zs: [-0.6, 0.66], r: 0.175, wide: 0.12, rim: cream, cap: CHROME, old: true, arch: DARK }); mirrors(K, 0.42, 0.72, 0.78, CHROME); handles(K, 0.432, 0.5, [0.2, -0.3]); seams(K, 0.433, 0.2, 0.55, [-0.55, -0.18, 0.2, 0.62]); plates(K, 1.08, -1.08, 0.3);
        return { roof: [0.99, -0.12, 1.2, 0.4], tail: [[0.33, 0.42, -0.985, 0.07, 0.09, 1]] };
    },
    /** Alter Geländewagen: kantig, Reserverad am Heck, helles Dach */
    jeep(K, c) {
        K.put('paint', loft([[-0.92, 0.42, 0.26, 0.62, 0.02], [0.34, 0.42, 0.26, 0.62, 0.02], [0.36, 0.36, 0.26, 0.6, 0.02], [0.9, 0.35, 0.28, 0.57, 0.03]], 0.4), c);
        for (const sx of [-1, 1]) { K.put('paint', loft([[0.36, 0.09, 0.4, 0.46, 0.01], [0.9, 0.09, 0.4, 0.45, 0.01]], 0.4), c, sx * 0.38); K.box('paint', c, 0.17, 0.2, 0.02, sx * 0.38, 0.35, 0.905); K.box('matte', DARK, 0.1, 0.025, 0.6, sx * 0.44, 0.24, -0.06); round(K, sx * 0.25, 0.47, 0.9, 0.055); }
        greenhouse(K, { y0: 0.62, y1: 0.89, zb: [-0.92, 0.35], zt: [-0.9, 0.28], wb: 0.41, wt: 0.39, color: c, roof: 0xf0ebdc, posts: [0.3, 0.62], t: 0.045, thick: 0.05, rr: 0.02, over: 0.03 });
        for (let i = 0; i < 6; i++) K.box('matte', DARK, 0.022, 0.15, 0.02, (i - 2.5) * 0.045, 0.45, 0.908);
        K.box('matte', DARK, 0.92, 0.07, 0.07, 0, 0.27, 0.98); K.box('matte', DARK, 0.8, 0.06, 0.05, 0, 0.27, -0.96); K.cyl('matte', TYRE, 0.19, 0.12, 0.08, 0.56, -1.0, Math.PI / 2, 0, 0, 18); K.cyl('paint', 0xf0ebdc, 0.1, 0.13, 0.08, 0.56, -1.0, Math.PI / 2, 0, 0, 14);
        K.cyl('matte', DARK, 0.025, 0.55, 0.445, 0.72, 0.42, 0, 0, 0, 8); K.box('paint', STEEL, 0.13, 0.05, 0.08, 0, 0.32, 1.01);
        wheelSet(K, { hw: 0.46, zs: [-0.56, 0.6], r: 0.215, wide: 0.14, rim: 0xf0ebdc, cap: STEEL, old: true, arch: DARK }); mirrors(K, 0.42, 0.7, 0.34); handles(K, 0.42, 0.54, [0.0], DARK); seams(K, 0.421, 0.28, 0.61, [-0.1, 0.32]); plates(K, 1.025, -1.075, 0.33);
        return { roof: [0.94, -0.31, 1.0, 0.39], tail: [[0.36, 0.4, -0.93, 0.07, 0.07, 1]] };
    },
    /** Kombi der Siebziger mit Holzbeplankung */
    woody(K, c) {
        K.put('paint', loft([[-1.12, 0.41, 0.24, 0.54, 0.04], [-1.04, 0.45, 0.18, 0.56, 0.05], [0.4, 0.45, 0.17, 0.56, 0.05], [0.98, 0.44, 0.19, 0.52, 0.05], [1.08, 0.42, 0.23, 0.48, 0.04]], 0.5), c);
        greenhouse(K, { y0: 0.55, y1: 0.77, zb: [-1.08, 0.44], zt: [-0.92, 0.12], wb: 0.41, wt: 0.345, color: c, posts: [0.3, 0.65], t: 0.03, thick: 0.035, rr: 0.02 });
        for (const sx of [-1, 1]) { K.box('matte', 0x7d4f2a, 0.012, 0.19, 1.42, sx * 0.452, 0.4, -0.3); for (const y of [0.31, 0.49]) K.box('paint', 0xc79a5b, 0.02, 0.018, 1.44, sx * 0.453, y, -0.3); for (let i = 0; i < 4; i++) K.box('matte', 0x5f3b1f, 0.016, 0.004, 1.4, sx * 0.452, 0.345 + i * 0.036, -0.3); K.box('lamp', 0, 0.1, 0.09, 0.03, sx * 0.31, 0.385, 1.085); }
        K.box('paint', CHROME, 0.8, 0.13, 0.02, 0, 0.385, 1.078); K.box('matte', DARK, 0.46, 0.09, 0.02, 0, 0.385, 1.086); for (let i = 0; i < 9; i++) K.box('paint', CHROME, 0.01, 0.09, 0.012, (i - 4) * 0.05, 0.385, 1.098);
        chromeBumpers(K, 0.88, 0.25, 1.13, -1.16);
        wheelSet(K, { hw: 0.46, zs: [-0.68, 0.7], r: 0.18, wide: 0.13, rim: 0xe9e9e6, cap: CHROME, old: true, arch: DARK }); mirrors(K, 0.44, 0.59, 0.34, CHROME); handles(K, 0.453, 0.52, [-0.36, 0.1]); seams(K, 0.46, 0.22, 0.55, [-0.42, 0.02, 0.42]); plates(K, 1.17, -1.19, 0.22);
        return { roof: [0.805, -0.4, 0.95, 0.35], tail: [[0.37, 0.4, -1.105, 0.08, 0.16]] };
    }
};
const MODERN_COL = [0xe7e9ec, 0x8f979f, 0x4a525c, 0x2f6aa5, 0xb92a3a, 0x3d8a66, 0xc8782a, 0x5b7c99, 0xd8d2c4];
const OLD_COL = [0xb5423a, 0x5fa3a0, 0xd9a441, 0x3f6d4e, 0x7fb0cf, 0xc96f3b, 0xe7ddc4, 0x8c3b4a, 0x55708c];
// Reihenfolge im Verkehr: neu und alt gemischt
const LINE = ['suv', 'bulli', 'wagon', 'mini', 'ev', 'jeep', 'van', 'pickup', 'woody', 'wagon', 'suv'];
const OLD = { mini: 1, bulli: 1, jeep: 1, woody: 1 };
export const CAR_KINDS = Object.keys(BUILD);
const cache = new Map();

/** Fertige Formen zu einer Gruppe mit eigenen Rücklichtern zusammensetzen. */
function assemble(key, build) {
    let e = cache.get(key);
    if (!e) { const K = kit(), r = build(K); e = K.done(); for (const [x, y, z, w, h, rd] of r.tail) for (const sx of x ? [-1, 1] : [1]) { if (rd) K.cyl('tail', 0, w * 0.5, 0.03, sx * x, y, z, Math.PI / 2, 0, 0, 12); else K.box('tail', 0, w, h, 0.03, sx * x, y, z); } e.tail = K.done().tail; for (const g of Object.values(e)) g.userData.shared = true; cache.set(key, e); }
    const g = new THREE.Group(), tl = new THREE.MeshStandardMaterial({ color: 0xcc2222, emissive: 0xaa1111, emissiveIntensity: 0.45 });
    for (const [k, mat] of [['paint', PAINT], ['matte', MATTE], ['glass', GLASS], ['lamp', LAMP], ['tail', tl]]) if (e[k]) { const m = new THREE.Mesh(e[k], mat); m.castShadow = k === 'paint' || k === 'matte'; g.add(m); }
    /** Bremslicht */
    g.userData.setBrake = (on) => { tl.emissiveIntensity = on ? 2.4 : 0.45; };
    return g;
}

/** Auspuff hinten links unten; das Heck wird am fertigen Wagen gemessen. */
function exhaust(g, old, x = 0.2) {
    const b = new THREE.Box3(); for (const m of g.children) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); }
    attachFx(g, { type: 'car', ex: [[x, 0.15, b.min.z - 0.02]], z: b.min.z, w: 0.7, old });
    return g;
}

/** Auto: `i` bestimmt Bauform, Farbe und Gepäck; `kind` erzwingt eine Bauform (siehe CAR_KINDS). */
export function makeCar(i = 0, kind = LINE[i % LINE.length]) {
    const old = !!OLD[kind], pal = old ? OLD_COL : MODERN_COL, ci = (i * 5 + (i / LINE.length | 0)) % pal.length, load = (old ? ['rack', null, 'snow', 'ski'] : ['box', 'ski', 'snow', null])[(i * 7 + 3 >> 1) % 4], s = i % 4;
    const g = assemble(`${kind}|${ci}|${load}|${s}`, (K) => { const r = BUILD[kind](K, pal[ci], s); if (load && r.roof) luggage(K, load, ...r.roof, s); return r; });
    g.userData.kind = kind;
    if (kind !== 'ev') exhaust(g, old);          // das Elektroauto fährt ohne Fähnchen
    return g;
}

// ===== BUSSE =====
const COACH = [[0xf1f3f5, 0x1d5fa8, 0x4fa3d9], [0x3f5a78, 0xe0a030, 0xf1f3f5], [0xf1f3f5, 0xb3262e, 0xe8843a], [0x2f5d50, 0xf0ead6, 0xa9c6a0]];
const POST = [[0xe8b21e, 0xf4ecd6], [0xa83232, 0xf4ecd6], [0x3f7391, 0xf4ecd6], [0x4d7a4f, 0xf4ecd6]];
/** Bus: gerade Nummern = moderner Reisebus, ungerade = alter Bergbus mit Haube, Dachträger und Leiter. */
export function makeBus(i = 0) {
    const old = i % 2 === 1, n = (i >> 1) % 4;
    return exhaust(assemble(`bus|${old}|${n}`, (K) => {
        if (!old) {
            const [c, a, b] = COACH[n];
            K.put('paint', loft([[-1.62, 0.44, 0.24, 1.18, 0.07], [-1.55, 0.5, 0.17, 1.25, 0.09], [1.36, 0.5, 0.17, 1.25, 0.09], [1.55, 0.485, 0.17, 1.16, 0.1], [1.66, 0.44, 0.2, 0.62, 0.1]]), c);
            for (const sx of [-1, 1]) {
                K.box('glass', 0, 0.016, 0.42, 2.72, sx * 0.497, 0.88, -0.12); for (let k = 0; k < 6; k++) K.box('matte', DARK, 0.02, 0.42, 0.018, sx * 0.498, 0.88, -1.0 + k * 0.44);
                K.box('paint', a, 0.014, 0.1, 2.7, sx * 0.5, 0.58, -0.12); K.box('paint', b, 0.014, 0.04, 2.7, sx * 0.5, 0.49, -0.12); K.box('paint', a, 0.014, 0.62, 0.16, sx * 0.503, 0.72, -1.15, 0.5); K.box('paint', b, 0.014, 0.62, 0.07, sx * 0.503, 0.72, -0.99, 0.5);
                for (let k = 0; k < 3; k++) K.box('matte', DARK, 0.012, 0.22, 0.008, sx * 0.502, 0.32, -0.42 + k * 0.42); K.box('matte', DARK, 0.012, 0.008, 1.3, sx * 0.502, 0.43, 0);
                K.box('lamp', 0, 0.2, 0.06, 0.05, sx * 0.33, 0.4, 1.64, 0, sx * 0.3); K.box('matte', DARK, 0.03, 0.03, 0.2, sx * 0.47, 1.12, 1.66, 0.3); K.box('matte', DARK, 0.06, 0.17, 0.06, sx * 0.48, 1.0, 1.74);
            }
            K.box('glass', 0, 0.88, 0.62, 0.02, 0, 0.84, 1.615, -0.17); K.box('matte', DARK, 0.7, 0.09, 0.02, 0, 1.08, 1.59, -0.17); K.box('lamp', 0, 0.5, 0.045, 0.01, 0, 1.08, 1.605, -0.17);
            K.box('glass', 0, 0.8, 0.36, 0.02, 0, 0.92, -1.61, 0.03); K.box('matte', DARK, 0.7, 0.16, 0.02, 0, 0.42, -1.62); K.box('matte', DARK, 0.9, 0.07, 0.04, 0, 0.23, 1.655);
            K.put('matte', loft([[-0.95, 0.3, 1.24, 1.3, 0.03], [-0.85, 0.36, 1.24, 1.34, 0.04], [-0.1, 0.36, 1.24, 1.34, 0.04], [0, 0.3, 1.24, 1.3, 0.03]]), 0xdfe3e7);
            wheelSet(K, { hw: 0.51, zs: [-0.95, -0.55, 1.05], r: 0.2, wide: 0.15 }); plates(K, 1.68, -1.63, 0.3);
            return { tail: [[0.42, 0.5, -1.61, 0.06, 0.22]] };
        }
        const [c, a] = POST[n];
        K.put('paint', loft([[-1.58, 0.36, 0.26, 0.6, 0.12], [-1.46, 0.47, 0.18, 0.62, 0.1], [0.82, 0.47, 0.18, 0.62, 0.1], [0.98, 0.45, 0.18, 0.62, 0.1]]), c);
        K.put('paint', loft([[0.8, 0.33, 0.24, 0.66, 0.12], [1.3, 0.28, 0.25, 0.62, 0.13], [1.5, 0.22, 0.28, 0.55, 0.12], [1.55, 0.16, 0.32, 0.5, 0.1]]), c);         // Haube
        for (const sx of [-1, 1]) K.put('paint', loft([[0.8, 0.09, 0.22, 0.36, 0.05], [0.98, 0.11, 0.22, 0.5, 0.09], [1.28, 0.11, 0.22, 0.5, 0.1], [1.5, 0.07, 0.24, 0.36, 0.05]]), c, sx * 0.38);
        K.put('paint', loft([[-1.55, 0.35, 0.6, 1.02, 0.14], [-1.42, 0.45, 0.6, 1.1, 0.14], [0.78, 0.45, 0.6, 1.1, 0.14], [0.92, 0.42, 0.6, 1.04, 0.14]]), a);
        for (const sx of [-1, 1]) { for (let k = 0; k < 6; k++) K.box('glass', 0, 0.014, 0.22, 0.27, sx * 0.45, 0.83, -1.22 + k * 0.37); K.box('paint', CHROME, 0.014, 0.018, 2.3, sx * 0.472, 0.6, -0.32); K.box('glass', 0, 0.37, 0.24, 0.02, sx * 0.2, 0.83, 0.915, -0.1); round(K, sx * 0.37, 0.42, 1.5, 0.065); K.box('matte', DARK, 0.1, 0.025, 1.6, sx * 0.47, 0.2, 0); }
        K.box('glass', 0, 0.5, 0.2, 0.02, 0, 0.84, -1.545, 0.05); for (let k = 0; k < 5; k++) K.box('paint', CHROME, 0.2 - k * 0.012, 0.016, 0.02, 0, 0.5 - k * 0.035, 1.56); K.box('paint', CHROME, 0.014, 0.02, 0.5, 0, 0.66, 1.12, 0.1);
        chromeBumpers(K, 0.92, 0.24, 1.62, -1.62); K.box('matte', DARK, 0.4, 0.09, 0.02, 0, 1.03, 0.9); K.box('lamp', 0, 0.32, 0.05, 0.02, 0, 1.03, 0.908);
        for (const z of [-1.62]) { for (const x of [-0.08, 0.08]) K.box('paint', STEEL, 0.018, 0.75, 0.018, x + 0.26, 0.78, z); for (let k = 0; k < 6; k++) K.box('paint', STEEL, 0.17, 0.016, 0.016, 0.26, 0.48 + k * 0.12, z); }
        luggage(K, 'rack', 1.1, -0.35, 1.7, 0.45, 0);
        wheelSet(K, { hw: 0.485, zs: [-0.95, 1.14], r: 0.21, wide: 0.13, rim: a, cap: CHROME, old: true }); mirrors(K, 0.44, 0.84, 0.95, CHROME); plates(K, 1.66, -1.65, 0.3);
        return { tail: [[0.36, 0.46, -1.52, 0.08, 0.08, 1]] };
    }), old, 0.3);
}
