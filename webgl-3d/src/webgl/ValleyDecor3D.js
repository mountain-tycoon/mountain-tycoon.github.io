// Was das Tal lebendig macht: Leitpfosten und Leitplanken, Telegrafenmasten, Weidezäune mit Heustadeln, Marterl, Haltestellen, Ruine und
// Kapelle auf den Felsriegeln, Gasthaus auf der Passhöhe, Felsblöcke im Fluss, Steg und Boote am See. Alles in Netzen mit Eckfarben, je Stück Tal eines
// (was nicht im Bild ist, fällt weg). Jedes Ding merkt sich seine Ecken: `clear(treffer)` nimmt weg, wo der Spieler baut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { valleyMat } from './ValleyParts3D.js';

const SNOW = 0xf1f5fa, WOOD = 0x6b4b30, DARK = 0x4a3524, STONE = 0x948d80;
const paint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(hex); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };

/** Kleiner Baukasten: Teile in lokalen Koordinaten, `at` setzt den Bezugsrahmen. */
function kit() {
    let F = new THREE.Matrix4(), out = [];
    const put = (g, c) => { out.push(paint(g, c).applyMatrix4(F)); };
    return {
        put, take: () => { const o = out; out = []; return o; },
        at: (x, y, z, yaw, fn) => { const o = F; F = o.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); fn(); F = o; },
        box: (c, w, h, d, x, y, z, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y + h / 2, z), c),
        cyl: (c, r0, r1, h, x, y, z, n = 8) => put(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), c),
        beam: (c, a, b, w, h = w) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 0.01; put(new THREE.BoxGeometry(w, h, L).applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0, 1, 0))).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c); },
        /** Satteldach mit Schnee, First entlang z. */
        roof: (c, w, d, y, h, o = 0.3) => { const W = w / 2 + o, L = Math.hypot(W, h * W / (w / 2)), k = Math.atan2(h, w / 2); for (const s of [-1, 1]) for (const [t, col, q] of [[0.05, c, 0], [0.15, SNOW, 0.08]]) put(new THREE.BoxGeometry(L - q, 0.1, d + o * 2 - q).rotateZ(-s * k).translate(s * W / 2, y + h - h * W / w + t, 0), col); const tri = (z) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, y, z, w / 2, y, z, 0, y + h, z], 3)); g.computeVertexNormals(); put(g, c); }; tri(d / 2); tri(-d / 2); }
    };
}

/** Bauten in lokalen Koordinaten (y = 0 am Boden, Vorderseite +z). */
const MAKE = {
    stadel(K, r) { const w = 2.3 + r() * 0.7, d = 2.8 + r(); for (const x of [-1, 1]) for (const z of [-1, 1]) K.cyl(STONE, 0.18, 0.15, 0.7, x * w * 0.42, -0.35, z * d * 0.42, 6); for (let i = 0; i < 6; i++) K.box(i % 2 ? 0x6e5034 : 0x5f452d, w, 0.27, d, 0, 0.35 + i * 0.27, 0); K.box(0x2d2016, 0.9, 1.1, 0.06, 0, 0.6, d / 2 + 0.02); K.roof(DARK, w, d, 1.97, 0.85, 0.45); },
    ballen(K, r) { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) K.put(new THREE.CylinderGeometry(0.5, 0.5, 0.95, 12).rotateZ(Math.PI / 2).rotateY((r() - 0.5) * 0.4).translate((i % 3) * 1.15 - 1.1, 0.47 + (i > 2 ? 0.85 : 0), i > 2 ? 0 : (r() - 0.5) * 0.4), i % 2 ? 0xe4e9ee : 0x9fc7a4); },
    marterl(K) { K.box(STONE, 0.6, 0.35, 0.6, 0, -0.1, 0); K.box(0xf4efe4, 0.42, 1.3, 0.36, 0, 0.2, 0); K.box(0x3c6fa0, 0.26, 0.4, 0.03, 0, 0.85, 0.19); K.box(0xd4af37, 0.05, 0.28, 0.04, 0, 0.9, 0.2); K.roof(DARK, 0.6, 0.5, 1.5, 0.35, 0.12); K.box(DARK, 1.0, 0.07, 0.3, 1.0, 0.35, 0.1); for (const s of [-0.4, 0.4]) K.box(DARK, 0.07, 0.4, 0.26, 1.0 + s, -0.05, 0.1); },
    halt(K, r, tint) { K.box(0xc3c8cf, 3.0, 0.16, 1.5, 0, -0.06, 0); for (const x of [-1.3, 1.3]) for (const z of [-0.55, 0.55]) K.box(WOOD, 0.13, 1.9, 0.13, x, 0.1, z); K.box(WOOD, 2.7, 1.5, 0.08, 0, 0.3, -0.6); for (const x of [-1.32, 1.32]) K.box(0x9fc0d4, 0.05, 1.2, 0.9, x, 0.5, -0.05); K.box(DARK, 3.2, 0.12, 1.7, 0, 2.0, 0); K.box(SNOW, 3.1, 0.2, 1.6, 0, 2.12, 0); K.box(DARK, 2.0, 0.08, 0.35, 0, 0.5, -0.35); K.cyl(0x9aa1aa, 0.05, 0.05, 2.5, 2.1, 0, 0.5, 6); K.box(tint, 0.62, 0.62, 0.07, 2.1, 2.1, 0.5); K.box(0xffffff, 0.34, 0.12, 0.09, 2.1, 2.36, 0.5); },
    hof(K, r) { const wall = [0xf3ece0, 0xefe2c6, 0xe9e6e0][Math.floor(r() * 3)]; K.box(STONE, 3.1, 1.6, 3.7, 0, -1.4, 0); K.box(wall, 3, 1.1, 3.6, 0, 0.2, 0); K.box(WOOD, 3.02, 1.0, 3.62, 0, 1.3, 0); for (const s of [-1, 1]) for (const z of [-1.1, 0, 1.1]) for (const y of [0.5, 1.55]) { K.box(0x2f3f4e, 0.05, 0.45, 0.42, s * 1.51, y, z); K.box(0x3f6a4a, 0.06, 0.5, 0.14, s * 1.52, y - 0.02, z - 0.3); K.box(0x3f6a4a, 0.06, 0.5, 0.14, s * 1.52, y - 0.02, z + 0.3); } for (const x of [-0.9, 0.9]) for (const y of [0.5, 1.55]) K.box(0x2f3f4e, 0.45, 0.45, 0.05, x, y, 1.82); K.box(DARK, 0.55, 0.85, 0.06, 0, 0.2, 1.82); K.box(DARK, 3.0, 0.08, 0.6, 0, 1.3, 2.1); K.box(WOOD, 3.0, 0.35, 0.06, 0, 1.38, 2.38); K.roof(DARK, 3, 3.6, 2.3, 1.15, 0.55); K.box(0xb9b2a5, 0.4, 1.1, 0.4, 0.7, 2.9, -0.8); K.at(4.6, 0, -0.6, 0, () => { K.box(STONE, 3.2, 1.6, 4.3, 0, -1.4, 0); K.box(0x6e4a2e, 3.1, 1.9, 4.2, 0, 0.2, 0); K.box(DARK, 1.6, 1.5, 0.08, 0, 0.2, 2.11); K.roof(0x5a3d28, 3.1, 4.2, 2.1, 1.3, 0.5); }); for (let k = 0; k < 4; k++) K.box(0x7d5f40, 0.8, 0.16, 0.5, 2.05, 0.05 + k * 0.17, 2.6); K.box(0xb03a2c, 0.9, 0.55, 1.5, 2.2, 0.35, 4.1); K.box(0x2b2f36, 0.7, 0.55, 0.6, 2.2, 0.9, 3.9); for (const s of [-1, 1]) { K.put(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12).rotateZ(1.5708).translate(2.2 + s * 0.55, 0.42, 3.6), 0x1d2024); K.put(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10).rotateZ(1.5708).translate(2.2 + s * 0.5, 0.25, 4.7), 0x1d2024); } },
    ruine(K, r) { const S = [0x9b958b, 0x8a857d, 0xa8a196]; K.cyl(S[0], 1.75, 1.6, 6.4, 0, -1.2, 0, 12); for (let i = 0; i < 9; i++) { const a = i * 0.698; if (i % 4 !== 1) K.box(S[i % 3], 0.6, 0.7 + r() * 0.6, 0.5, Math.cos(a) * 1.4, 5.1, Math.sin(a) * 1.4, -a); } K.box(0x23262b, 0.35, 0.8, 0.2, 0, 3.4, 1.62); K.box(0x23262b, 0.7, 1.2, 0.2, 0, 0.4, 1.68); let a = 0.5; for (let i = 0; i < 11; i++) { a += 0.44; const R = 4.6, h = 1.2 + r() * 1.7 - (i === 5 ? 1 : 0); K.box(S[i % 3], 2.15, h + 1.2, 0.55, Math.cos(a) * R, -1.2, Math.sin(a) * R, Math.PI / 2 - a); if (h > 1.2) K.box(SNOW, 2.0, 0.12, 0.5, Math.cos(a) * R, h, Math.sin(a) * R, Math.PI / 2 - a); } K.box(S[1], 3.0, 3.2, 0.55, 2.8, -0.8, -1.4, 0.5); K.box(0x23262b, 0.5, 0.8, 0.7, 2.8, 1.1, -1.4, 0.5); K.cyl(0x8d959f, 0.05, 0.04, 2.4, 0, 5.2, 0, 5); K.box(0xb03a2c, 1.0, 0.6, 0.04, 0.52, 6.9, 0); },
    kapelle(K) { K.box(STONE, 2.5, 2.2, 3.5, 0, -2, 0); K.box(0xf7f3ea, 2.3, 1.7, 3.3, 0, 0.2, 0); for (const s of [-1, 1]) for (const z of [-0.7, 0.6]) { K.box(0x35506a, 0.05, 0.75, 0.34, s * 1.16, 0.75, z); K.cyl(0x35506a, 0.17, 0.17, 0.05, s * 1.16, 1.45, z, 8); } K.box(DARK, 0.65, 1.1, 0.06, 0, 0.2, 1.67); K.roof(0x6b4a3a, 2.3, 3.3, 1.9, 1.25, 0.25); K.box(0xf7f3ea, 0.8, 1.6, 0.8, 0, 2.6, 1.1); K.box(0x23262b, 0.34, 0.5, 0.84, 0, 3.5, 1.1); K.put(new THREE.LatheGeometry([[0.55, 0], [0.62, 0.3], [0.36, 0.72], [0.1, 0.95], [0.03, 1.6]].map(p => new THREE.Vector2(...p)), 10).translate(0, 4.2, 1.1), 0x4f7f6a); K.box(0xd4af37, 0.06, 0.6, 0.06, 0, 5.7, 1.1); K.box(0xd4af37, 0.34, 0.06, 0.06, 0, 6.0, 1.1); K.box(STONE, 1.5, 0.2, 0.7, 0, 0, 2.0); },
    pass(K, r, tint) { K.box(0x8b857a, 5.4, 1.7, 3.0, 0, -1.62, 2.3); K.at(0, 0, -1.0, 0, () => { K.box(STONE, 4.2, 2.4, 3.0, 0, -2, 0); K.box(0xf3ece0, 4.1, 1.1, 2.9, 0, 0.4, 0); K.box(WOOD, 4.12, 1.0, 2.92, 0, 1.5, 0); for (const x of [-1.5, -0.6, 0.6, 1.5]) for (const y of [0.7, 1.75]) { K.box(0x2f3f4e, 0.42, 0.46, 0.05, x, y, 1.47); for (const s of [-1, 1]) K.box(0xb0463a, 0.13, 0.5, 0.06, x + s * 0.29, y - 0.02, 1.48); } K.box(DARK, 0.6, 0.95, 0.06, 0, 0.4, 1.47); K.at(0, 0, 0, Math.PI / 2, () => K.roof(DARK, 2.9, 4.1, 2.5, 1.0, 0.5)); K.box(0xb9b2a5, 0.4, 1.0, 0.4, 1.2, 3.0, -0.3); K.box(tint, 2.4, 0.42, 0.08, 0, 1.28, 1.52); K.box(0xffffff, 1.9, 0.1, 0.1, 0, 1.44, 1.52); }); K.cyl(0x9aa1aa, 0.05, 0.05, 2.0, 3.2, 0, 3.2, 6); K.box(0x1d63b8, 1.5, 0.75, 0.07, 3.2, 1.7, 3.2); K.box(0xffffff, 1.1, 0.12, 0.09, 3.2, 2.12, 3.2); K.box(0xffffff, 0.7, 0.1, 0.09, 3.2, 1.86, 3.2); K.cyl(0xd5dae0, 0.05, 0.03, 5, -3.0, 0, 2.6, 6); K.box(tint, 1.4, 0.8, 0.04, -2.28, 4.0, 2.6); K.box(0xffffff, 1.4, 0.22, 0.05, -2.28, 4.28, 2.6); for (const x of [-1.6, 0.2]) { K.box(WOOD, 1.3, 0.08, 0.5, x, 0.55, 2.4); for (const s of [-1, 1]) K.box(DARK, 1.3, 0.07, 0.24, x, 0.3, 2.4 + s * 0.5); K.box(DARK, 0.1, 0.55, 0.9, x, 0, 2.4); } },
    muehle(K) { K.box(STONE, 3.0, 3.0, 2.6, 0, -1.5, 0); K.box(0xefe2c6, 2.9, 0.9, 2.5, 0, 1.5, 0); K.roof(DARK, 2.9, 2.5, 2.4, 1.2, 0.45); for (const z of [-0.6, 0.6]) K.box(0x2f3f4e, 0.05, 0.5, 0.42, -1.48, 0.6, z); K.box(DARK, 0.6, 1.0, 0.06, 0.5, 0, 1.31); K.put(new THREE.TorusGeometry(1.35, 0.1, 5, 20).rotateY(1.5708).translate(1.85, 0.5, 0), WOOD); K.put(new THREE.TorusGeometry(1.35, 0.1, 5, 20).rotateY(1.5708).translate(2.35, 0.5, 0), WOOD); for (let i = 0; i < 12; i++) { const a = i * 0.5236; K.put(new THREE.BoxGeometry(0.6, 0.06, 0.4).rotateX(a).translate(2.1, 0.5 - Math.sin(a) * 1.2, Math.cos(a) * 1.2), 0x7d5f40); if (i % 2) K.beam(WOOD, [1.85, 0.5, 0], [1.85, 0.5 + Math.sin(a) * 1.3, Math.cos(a) * 1.3], 0.08); } K.cyl(DARK, 0.1, 0.1, 0.01, 0, 0, 0, 4); K.beam(DARK, [1.4, 0.5, 0], [2.6, 0.5, 0], 0.16); K.box(WOOD, 0.8, 0.12, 4.6, 2.1, 1.95, -2.9); for (const z of [-4.6, -2.9]) K.box(DARK, 0.12, 3.2, 0.12, 2.1, -1.2, z); },
    hutte(K) { K.box(0x8a3a2c, 2.6, 1.6, 3.4, 0, 0.1, 0); K.box(0xf1f1ee, 1.5, 1.2, 0.06, 0, 0.1, 1.72); K.roof(DARK, 2.6, 3.4, 1.7, 0.9, 0.3); for (const s of [-1, 1]) K.box(0xf1f1ee, 0.08, 1.6, 0.08, s * 1.28, 0.1, 1.72); },
    fels(K, r) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const s = 0.45 + r() * 0.65, x = (r() - 0.5) * 1.8, z = (r() - 0.5) * 1.8; K.put(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.75, 1).rotateY(r() * 3).translate(x, s * 0.25, z), i % 2 ? 0x7f868f : 0x8d8a84); K.put(new THREE.SphereGeometry(s * 0.82, 7, 4, 0, 6.2832, 0, 1.2).scale(1.15, 0.45, 0.95).translate(x, s * 0.62, z), SNOW); } },
    schilf(K, r) { for (let i = 0; i < 14; i++) { const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 1.4, h = 0.7 + r() * 0.7; K.put(new THREE.BoxGeometry(0.05, h, 0.05).rotateZ((r() - 0.5) * 0.4).translate(x, h / 2 - 0.2, z), 0xb79a5e); if (i % 3 === 0) K.cyl(0x5a3d28, 0.06, 0.06, 0.24, x, h - 0.2, z, 5); } },
    allee(K, r) { const h = 1.6 + r() * 0.6; K.cyl(0x54483e, 0.13, 0.08, h, 0, -0.1, 0, 6); for (let i = 0; i < 9; i++) { const a = i * 0.7 + r(), t = 0.5 + r() * 0.5, y = h * (0.55 + 0.45 * (i / 9)), l = 0.8 + r() * 0.5, e = [Math.cos(a) * l * 0.6, y + l * 0.95, Math.sin(a) * l * 0.6]; K.beam(0x5c4f44, [0, y, 0], e, 0.055 * t + 0.02); K.beam(0x6b5e52, [e[0] * 0.6, y + l * 0.57, e[2] * 0.6], [e[0] * 0.4 + Math.sin(a) * 0.4, y + l * 1.2, e[2] * 0.4 - Math.cos(a) * 0.4], 0.035); K.beam(SNOW, [0, y + 0.05, 0], [e[0] * 0.9, e[1] * 0.98 + 0.05, e[2] * 0.9], 0.035); } }
};

/**
 * @param o.V  Tal · o.net  userData von createNet · o.towns  [{ x, z, y }] · o.heightAt · o.wet(x, z) · o.onRoad(x, z, r)
 * @param o.taken(x, z, r)  hat der Spieler dort schon etwas gebaut? · o.cut(hit)  Bäume fällen · o.tint  Hausfarbe
 */
export function createValleyDecor({ V, net, towns, heightAt, wet, onRoad, taken, cut, tint = 0x3f86c8, seed = 1 }) {
    const group = new THREE.Group(), bins = new Map(), items = [], K = kit();
    let sd = (seed * 7919 + 31) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const Y = (x, z) => heightAt(x, z) ?? 0, XZ = V.toXZ, yawTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), felled = [];
    /** Ein Ding setzen: in Weltkoordinaten, mit Halbmesser (fürs Wegräumen). */
    const add = (x, z, r, yaw, fn, y = Y(x, z)) => {
        K.at(x, y, z, yaw, fn); const l = K.take(); if (!l.length) return; const k = Math.floor(V.toAE(x, z)[0] / 90), b = bins.get(k) || bins.set(k, { l: [], n: 0 }).get(k), g = mergeGeometries(l);
        items.push({ x, z, r, k, from: b.n, n: g.attributes.position.count }); b.n += g.attributes.position.count; b.l.push(g);
    };
    const put = (kind, x, z, r, yaw, y) => add(x, z, r, yaw, () => MAKE[kind](K, rnd, tint), y);
    /** Freier Platz: weg von Straße, Wasser, Orten, Gebautem und nicht zu schief. */
    const ok = (x, z, r, slope = 0.22) => { if (onRoad(x, z, r + 2.6) || taken(x, z, r + 1)) return false; if (towns.some(t => Math.hypot(t.x - x, t.z - z) < 27 + r)) return false; let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const px = x + Math.cos(i * 0.785) * r, pz = z + Math.sin(i * 0.785) * r; if (wet(px, pz)) return false; const h = Y(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo < 0.35 + r * 2 * slope; };
    const place = (kind, a0, e0, r, { da = 20, de = 6, yaw = null, slope } = {}) => { for (let i = 0; i < 14; i++) { const a = a0 + (rnd() - 0.5) * da * 2 * (i ? 1 : 0), e = e0 + (rnd() - 0.5) * de * 2 * (i ? 1 : 0), [x, z] = XZ(a, e); if (!ok(x, z, r, slope)) continue; const [rx, rz] = XZ(a, V.roadE(a)); felled.push([x, z, r + 1.2]); put(kind, x, z, r, yaw ?? yawTo(x, z, rx, rz) + (rnd() - 0.5) * 0.5); return [x, z, a, e]; } return null; };

    // ----- Entlang der Straßen: Leitpfosten, an Böschungen und Kehren Leitplanken, vor den Orten Alleen -----
    for (const c of net.chains) {
        const P = c.P; let rail = [null, null];
        for (let i = 1; i < P.length - 1; i++) {
            const p = P[i], o = P[i + 1], near = towns.reduce((m, t) => Math.min(m, Math.hypot(t.x - p.x, t.z - p.z)), 999), bend = p.tx * o.tz - p.tz * o.tx;
            for (const s of [0, 1]) {
                const sg = s ? -1 : 1, w = 2.42, x = p.x - p.tz * w * sg, z = p.z + p.tx * w * sg, deep = !p.cut[s] && near > 12 && (p.y - Y(p.x - p.tz * 7 * sg, p.z + p.tx * 7 * sg) > 1.5);
                if (deep) { const q = [x, p.y + 0.62, z]; if (rail[s]) K.beam(0xc9ced5, rail[s], q, 0.07, 0.24); K.at(x, p.y, z, 0, () => K.box(0x8d959f, 0.1, 0.75, 0.1, 0, 0, 0)); addRaw(x, z); rail[s] = q; } else { rail[s] = null;
                    if (i % 6 === 3 && !p.cut[s] && near > 9) { K.at(x, p.y + 0.1, z, Math.atan2(p.tx, p.tz), () => { K.box(0xf4f6f8, 0.13, 0.85, 0.1, 0, 0, 0); K.box(0x1c1f24, 0.14, 0.2, 0.11, 0, 0.6, 0); K.box(sg * bend > 0.02 ? 0xf08a24 : 0xe8eef6, 0.06, 0.12, 0.13, 0, 0.64, 0); }); addRaw(x, z); } }
                if (near > 28 && near < 62 && i % 4 === (s ? 1 : 3) && !p.cut[s] && !p.tun && !V.onHill(...V.toAE(p.x, p.z), 2)) { const ax = p.x - p.tz * 5.4 * sg, az = p.z + p.tx * 5.4 * sg; if (!wet(ax, az) && !onRoad(ax, az, 4.2) && !taken(ax, az, 2)) { felled.push([ax, az, 1.6]); put('allee', ax, az, 0.8, rnd() * 6); } }
            }
        }
    }
    function addRaw(x, z) { const l = K.take(); if (!l.length) return; const k = Math.floor(V.toAE(x, z)[0] / 90), b = bins.get(k) || bins.set(k, { l: [], n: 0 }).get(k), g = mergeGeometries(l); b.n += g.attributes.position.count; b.l.push(g); }

    // ----- Telegrafenmasten mit durchhängenden Drähten auf der Bergseite der Talstraße -----
    { let last = null; for (let a = -V.half - 20; a <= V.half + 20; a += 15) { const e = V.roadE(a) - 11, [x, z] = XZ(a, e); if (V.onHill(a, e, 3) || !ok(x, z, 0.6, 0.6)) { last = null; continue; } const y = Y(x, z), tip = (s) => { const [tx, tz] = XZ(a, e + s * 0.7); return [tx - x, 4.05, tz - z]; }, from = last; felled.push([x, z, 1.5]);
        add(x, z, 1.2, 0, () => { K.cyl(0x5a4634, 0.1, 0.07, 4.6, 0, -0.3, 0, 6); K.box(0x5a4634, 0.1, 0.1, 1.7, 0, 3.9, 0, V.west ? Math.PI / 2 : 0); for (const s of [-1, 1]) { const t = tip(s); K.cyl(0xdfe6ec, 0.05, 0.05, 0.12, t[0], 3.95, t[2], 5); if (from) for (let k = 0; k < 4; k++) { const f = (u) => { const g = from.tip(s), wx = from.x + g[0], wy = from.y + g[1], wz = from.z + g[2]; return [wx + (x + t[0] - wx) * u - x, wy + (y + t[1] - wy) * u - Math.sin(u * Math.PI) * 0.45 - y, wz + (z + t[2] - wz) * u - z]; }; K.beam(0x2b2f36, f(k / 4), f((k + 1) / 4), 0.035); } } }, y); last = { x, y, z, tip }; } }

    // ----- Zwischen den Orten: Höfe, Weiden mit Zaun und Heustadel, Ballen, Marterl -----
    const T = V.towns.map(t => t.a).sort((p, q) => p - q);
    for (let i = -1; i < T.length; i++) {
        const a0 = i < 0 ? -V.half + 10 : T[i] + 34, a1 = i === T.length - 1 ? V.half - 10 : T[i + 1] - 34; if (a1 - a0 < 14) continue; const n = Math.max(1, Math.round((a1 - a0) / 34));
        for (let k = 0; k < n; k++) { const a = a0 + (k + 0.5) * (a1 - a0) / n, up = (k + i) % 2 ? 1 : -1; const e = up > 0 ? 82 : 40;
            if ((k + i * 2 + seed) % 3 === 0) place('hof', a, up > 0 ? 80 : 42, 5.6, { da: 12, de: 5 }); else weide(a, e, 11 + rnd() * 5, 6 + rnd() * 3);
            if (rnd() < 0.7) place('stadel', a + 9, 122 - e, 2.4, { da: 12, de: 6 }); if (rnd() < 0.5) place('ballen', a - 8, 122 - e, 1.9, { da: 10, de: 5 });
        }
    }
    function weide(a, e, w, h) {                                    // Rundholzzaun, dem Boden nach, mit Stadel in der Ecke
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([p, q]) => [a + p * w, e + q * h * (1 + 0.15 * p)]); const [mx, mz] = XZ(a, e); if (!ok(mx, mz, 4) || c.some(q => { const [x, z] = XZ(...q); return !ok(x, z, 0.8, 0.8); })) return;
        for (let k = 1; k < 5; k++) { const [a0, e0] = c[k - 1], [a1, e1] = c[k], L = Math.hypot(a1 - a0, e1 - e0), n = Math.round(L / 2.6); let last = null; for (let i = 0; i <= n; i++) { const [x, z] = XZ(a0 + (a1 - a0) * i / n, e0 + (e1 - e0) * i / n); if (wet(x, z) || onRoad(x, z, 3.2) || (k === 3 && i === (n >> 1))) { last = null; continue; } const y = Y(x, z), was = last; add(x, z, 0.8, 0, () => { K.cyl(0x6d5136, 0.07, 0.06, 1.0, 0, -0.15, 0, 5); K.cyl(SNOW, 0.09, 0.04, 0.09, 0, 0.84, 0, 5); if (was) for (const q of [0.35, 0.68]) K.beam(0x7d5f40, [was[0] - x, was[1] - y + q, was[2] - z], [0, q, 0], 0.07); }, y); last = [x, y, z]; } }
        const [x, z] = XZ(a - w * 0.55, e + h * 0.3); if (ok(x, z, 2.2)) { felled.push([mx, mz, h]); put('stadel', x, z, 2.4, V.west ? 0.4 : 1.9); } const [bx, bz] = XZ(a + w * 0.45, e - h * 0.2); if (ok(bx, bz, 1.6)) put('ballen', bx, bz, 1.8, rnd() * 3);
    }
    // vor jedem Ort eine Haltestelle des Skibusses, ein Marterl und ein Ortsschild
    V.towns.forEach((t, i) => { for (const [kind, s, o] of [['halt', 1, 4.6], ['marterl', -1, 5.4]]) for (const d of [30, 33, 36, 40]) { const a = t.a + s * d, e = V.roadE(a) + (i % 2 ? 1 : -1) * o, [x, z] = XZ(a, e), [rx, rz] = XZ(a, V.roadE(a)); if (onRoad(x, z, 3.5) || wet(x, z) || taken(x, z, 2) || V.onHill(a, e)) continue; felled.push([x, z, 2.6]); put(kind, x, z, 1.8, yawTo(x, z, rx, rz)); break; } });

    // ----- Auf den Hügeln -----
    V.spurs.forEach((s, i) => {
        if (s.kind === 'pass') { const [x, z] = XZ(s.a - 5, s.e - 20.5), [tx, tz] = XZ(s.a - 5, s.e + 10); felled.push([x, z, 6]); let y = Y(x, z); put('pass', x, z, 3, yawTo(x, z, tx, tz), y); }
        else { let b = null; for (let da = -6; da <= 6; da += 2) for (let de = -8; de <= 8; de += 2) { const [x, z] = XZ(s.a + da, s.e + de), y = Y(x, z), q = Math.min(y, Y(x + 3, z), Y(x - 3, z), Y(x, z + 3), Y(x, z - 3)); if (!b || q > b.q) b = { q, x, z }; } felled.push([b.x, b.z, 6.5]); put((i + seed) % 2 ? 'ruine' : 'kapelle', b.x, b.z, 5, yawTo(b.x, b.z, ...XZ(s.a - 60, s.e + 30)), b.q + 0.3); }
    });

    // ----- Fluss, Wildbach, See -----
    const bed = (x, z) => Y(x, z) + 0.12;
    if (!V.fjord) {
        for (let a = -V.half; a < V.half; a += 9 + rnd() * 9) { const s = rnd() < 0.5 ? -1 : 1, [x, z] = XZ(a, V.riverE(a) + s * (V.riverW(a) + rnd() * 0.8)); if (onRoad(x, z, 4)) continue; if (rnd() < 0.72) put('fels', x, z, 1.4, 0, bed(x, z)); else put('schilf', x, z, 1.2, rnd() * 3, bed(x, z)); }
        for (const q of V.tarn.path.filter((_, i) => i % 7 === 3)) { const s = rnd() < 0.5 ? -1 : 1, [x, z] = XZ(q.a + s * (q.w + 0.7), q.e + s * 0.5); put('fels', x, z, 1.2, 0, bed(x, z)); }
        // Mühle am ersten Ort, Holzstege bei den anderen
        V.towns.forEach((t, i) => { for (const d of [6, -8, 14, -16]) { const a = t.a + d, e = V.riverE(a), w = V.riverW(a); if (onRoad(...XZ(a, e), 6)) continue; const [x0, z0] = XZ(a, e - w - 1.8), [x1, z1] = XZ(a, e + w + 1.8), y0 = Y(x0, z0) + 0.35, y1 = Y(x1, z1) + 0.35;
            if (i % 3 === 0) { const [x, z] = XZ(a, e - w - 2.0); felled.push([x, z, 4]); put('muehle', x, z, 2.6, V.west ? Math.PI : Math.PI / 2, Y(...XZ(a, e - w - 2.4)) + 0.1); }
            else { const f = (u) => [(x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 0.9, (z1 - z0) * u], nx = -(z1 - z0), nz = x1 - x0, l = Math.hypot(nx, nz); add(x0, z0, 1, 0, () => { for (let k = 0; k < 10; k++) { const p = f(k / 10), q = f((k + 1) / 10); K.beam(k % 2 ? 0x7d5f40 : 0x6b4b30, p, q, 1.2, 0.1); for (const s of [-1, 1]) { const o = (v, h) => [v[0] + nx / l * 0.58 * s, v[1] + h, v[2] + nz / l * 0.58 * s]; K.beam(DARK, o(p, 0.75), o(q, 0.75), 0.08); if (k % 2) K.beam(DARK, o(p, 0), o(p, 0.75), 0.08); } } }, 0); }
            break; } });
    }
    if (V.lake) {
        const L = V.lake, side = -V.down, edge = (t) => { let r = 0.5; for (; r < 1.6; r += 0.02) { const [x, z] = XZ(L.a + Math.cos(t) * L.ra * r, L.e + Math.sin(t) * L.re * r); if (!wet(x, z)) break; } return XZ(L.a + Math.cos(t) * L.ra * r, L.e + Math.sin(t) * L.re * r); }, [cx, cz] = XZ(L.a, L.e);
        if (wet(cx, cz)) {
            const t0 = side > 0 ? -0.75 : Math.PI + 0.75, [px, pz] = edge(t0), yaw = yawTo(px, pz, cx, cz), top = Y(px, pz) + 0.12, sx = Math.sin(yaw), sz = Math.cos(yaw);
            felled.push([px, pz, 9]);
            add(px, pz, 2, yaw, () => { for (let k = -2; k < 14; k++) K.box(k % 2 ? 0x7d5f40 : 0x735639, 1.5, 0.1, 0.62, 0, 0, k * 0.66); for (let k = 0; k < 5; k++) for (const s of [-0.7, 0.7]) K.cyl(DARK, 0.09, 0.09, 2.2, s, -1.7, 0.6 + k * 2, 6); }, top);
            const boat = (x, z, y, c) => { K.at(x, 0, z, y, () => { const h = new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, 1.5708, 1.5708).scale(0.6, 0.45, 1.6); K.put(h, c); K.box(0x8a6a48, 0.95, 0.05, 2.4, 0, -0.2, 0); K.put(new THREE.TorusGeometry(1, 0.06, 5, 20).rotateX(Math.PI / 2).scale(0.6, 1, 1.6), 0xe9e2d2); K.box(0x7d5f40, 1.0, 0.05, 0.25, 0, -0.08, 0.4); K.box(0x7d5f40, 1.0, 0.05, 0.25, 0, -0.08, -0.5); K.box(SNOW, 0.7, 0.05, 0.5, 0, -0.16, 0); }); };
            add(px + sx * 5, pz + sz * 5, 2, yaw, () => { boat(1.8, 0, 0.1, 0x3f7fb5); boat(1.9, -3.2, -0.1, 0xb4493c); boat(-1.8, 1.4, 0.05, 0xe9e2d2); }, top + 0.12);
            for (const [t, kind, r, o] of [[t0 - 0.35 * side, 'hutte', 2.6, 3.2], [t0 + 0.5 * side, 'marterl', 1.5, 2.2]]) { const [x, z] = edge(t), y = yawTo(cx, cz, x, z), hx = x + Math.sin(y) * o, hz = z + Math.cos(y) * o; felled.push([hx, hz, 4]); put(kind, hx, hz, r, y + Math.PI, Math.min(Y(hx, hz), Y(hx + 1, hz), Y(hx, hz + 1))); }
            for (let k = 0; k < 26; k++) { const t = k / 26 * 6.2832 + rnd() * 0.15, [x, z] = edge(t); if (Math.hypot(x - px, z - pz) < 5) continue; put(rnd() < 0.6 ? 'schilf' : 'fels', x, z, 1.2, rnd() * 3, bed(x, z)); }
        }
    }
    if (V.tarn) { const [cx, cz] = XZ(V.tarn.a, V.tarn.e); for (let k = 0; k < 9; k++) { const a = k * 0.7 + rnd() * 0.3; const x = cx + Math.cos(a) * 9.4, z = cz + Math.sin(a) * 9.4; if (!wet(x, z)) put('fels', x, z, 1.4, 0, bed(x, z)); } }

    if (felled.length) { const G = new Map(), k = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12); for (const q of felled) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const n = k(q[0] + i * 12, q[1] + j * 12); (G.get(n) || G.set(n, []).get(n)).push(q); } cut((x, z) => !!G.get(k(x, z))?.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2])); }
    const meshes = new Map(); for (const [k, b] of bins) { const m = new THREE.Mesh(mergeGeometries(b.l), valleyMat); m.castShadow = m.receiveShadow = true; group.add(m); meshes.set(k, m); }
    group.userData = {
        items, tris: [...bins.values()].reduce((s, b) => s + b.n / 3, 0),
        /** Alles wegnehmen, was `hit(x, z, r)` trifft (dort wird gebaut). */
        clear(hit) { let n = 0; for (const it of items) if (!it.off && hit(it.x, it.z, it.r)) { it.off = 1; n++; const p = meshes.get(it.k).geometry.attributes.position; p.array.fill(0, it.from * 3, (it.from + it.n) * 3); for (let i = it.from; i < it.from + it.n; i++) p.setXYZ(i, it.x, -500, it.z); p.needsUpdate = true; } return n; }
    };
    return group;
}
