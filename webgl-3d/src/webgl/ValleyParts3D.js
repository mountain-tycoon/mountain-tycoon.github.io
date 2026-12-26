// Bauteile an den Einfahrten (engine/valleyRoads.js): die Galerie, in der eine Stichstraße dein Gebiet erreicht, und die Insel des
// Kreisverkehrs. Je Teil ein Netz mit Eckfarben.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
const col = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const join = (l) => { const m = new THREE.Mesh(mergeGeometries(l), mat); m.castShadow = m.receiveShadow = true; return m; };
const box = (hex, w, h, d, x, y, z, ry = 0, rz = 0) => col(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z), hex);

/** Lawinengalerie: Betondach mit Schnee, Pfeilerreihen vor dunkler Rückwand. Längs = lokale z-Achse. Drinnen wechseln die Autos vom Tal- ins Gebietsnetz. */
export function makeGallery(len = 13) {
    const W = 5.4, H = 3.5, g = [], c = 0xc3c8cf;
    for (const s of [-1, 1]) {
        g.push(box(0x14181d, 0.2, H, len - 0.6, s * (W / 2 + 0.05), H / 2, 0), box(c, 0.75, 1.0, len, s * (W / 2 + 0.3), 0.1, 0));
        for (let k = 0; k <= 5; k++) g.push(box(c, 0.6, H, 0.62, s * (W / 2 + 0.32), H / 2, -len / 2 + 0.3 + k * (len - 0.6) / 5));
    }
    g.push(box(c, W + 1.7, 0.6, len + 0.5, 0, H + 0.25, 0), box(0xf1f5fa, W + 1.3, 0.5, len + 0.1, 0, H + 0.75, 0));
    for (const e of [-1, 1]) g.push(box(0xaab0b8, W + 1.9, 0.95, 0.3, 0, H + 0.45, e * (len / 2 + 0.3)), box(0xffd27a, 1.5, 0.12, 0.12, 0, H - 0.15, e * (len / 2 + 0.1)));
    return join(g);
}

const fir = (g, x, z, k, y = 0.35) => { g.push(col(new THREE.CylinderGeometry(0.09 * k, 0.12 * k, 0.7 * k, 5).translate(x, y + 0.3 * k, z), 0x5a4634)); for (let i = 0; i < 4; i++) { g.push(col(new THREE.ConeGeometry((0.95 - i * 0.2) * k, 1.0 * k, 8).rotateY(i).translate(x, y + (0.95 + i * 0.55) * k, z), 0x2f5a44), col(new THREE.ConeGeometry((0.68 - i * 0.15) * k, 0.6 * k, 8).rotateY(i).translate(x, y + (1.19 + i * 0.55) * k, z), 0xeef3f8)); } };
/** Insel des Kreisverkehrs: Bordstein, Schneehügel und je Einfahrt ein anderes Schmuckstück. */
export function makeIsland(r, kind = 0, tint = 0x62b2f2) {
    const g = [col(new THREE.CylinderGeometry(r, r + 0.12, 0.34, 36).translate(0, 0.12, 0), 0xb7bdc5), col(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, Math.PI / 2).scale(r - 0.3, 0.55, r - 0.3).translate(0, 0.27, 0), 0xf1f5fa)];
    if (kind % 4 === 0) { fir(g, 0, 0, 1.25); fir(g, 1.25, 0.75, 0.8, 0.2); fir(g, -1.05, 1.05, 0.7, 0.2); }
    else if (kind % 4 === 1) for (const s of [-1, 1]) g.push(box(tint, 0.42, 5, 0.12, s * 0.12, 2.8, s * 0.1, 0, s * 0.3), box(0xffffff, 0.42, 0.7, 0.13, s * 0.12 - s * 0.42, 4.2, s * 0.1, 0, s * 0.3), box(0x20252c, 0.36, 0.7, 0.32, s * 0.12 + s * 0.02, 2.5, s * 0.1, 0, s * 0.3));
    else if (kind % 4 === 2) { g.push(col(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 8).translate(0, 2.4, 0), 0x8d959f), box(0x8d959f, 0.12, 0.12, 1.3, 0, 4.6, 0.55), box(0x2a2f36, 0.08, 0.8, 0.08, 0, 4.2, 1.15), box(tint, 1.35, 0.75, 1.15, 0, 2.55, 1.15), box(0x20303f, 1.4, 0.65, 1.0, 0, 3.2, 1.15), box(0xf1f5fa, 1.3, 0.3, 1.1, 0, 3.68, 1.15)); fir(g, -0.9, -0.9, 0.7, 0.2); }      // alte Gondel am Mast
    else { g.push(col(new THREE.DodecahedronGeometry(1.15, 0).scale(1.2, 0.95, 1).translate(0.2, 0.75, 0), 0x7f868f), col(new THREE.DodecahedronGeometry(0.62, 0).translate(-1.15, 0.5, 0.6), 0x8d939b), col(new THREE.SphereGeometry(0.85, 9, 5, 0, 6.2832, 0, 1.3).scale(1.1, 0.4, 0.9).translate(0.2, 1.5, 0), 0xf1f5fa)); fir(g, 1.2, -1.0, 0.75, 0.2); }
    // Wegweiser am Rand
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785, x = Math.cos(a) * (r - 0.35), z = Math.sin(a) * (r - 0.35); g.push(col(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5).translate(x, 0.7, z), 0x9aa1aa), box(0x1d63b8, 0.62, 0.42, 0.06, x, 1.15, z, Math.PI / 2 - a), box(0xffffff, 0.4, 0.1, 0.075, x, 1.15, z, Math.PI / 2 - a)); }
    return join(g);
}
