// Die umkämpften Ortschaften im Umland zwischen deinem Gebiet und dem des Rivalen (Regeln: engine/valley.js, Straßen und
// Verkehr: RoadNet3D.js). Fünf Charaktere (`TOWN_KINDS`): Kurort, Bergwerksort, Altstadt, Bauerndorf, Studentenstadt – jeder aus
// eigenen Bauten rund um den Platz, an dem die Straßen zusammenlaufen. Darüber ein Fesselballon in der Farbe dessen, zu dem
// der Ort hält (blau = du, gold = er, weiß = offen), mit Namensschild und Zeiger.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildChalet } from './Houses3D.js';
import { attachFx } from './Puffs3D.js';

const ME = 0x55b4f0, HIS = 0xffc238, OPEN = 0xf1f3f6;
const sideCol = (s) => (s > 0 ? ME : s < 0 ? HIS : OPEN);

const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const makeLabel = () => {
    const cv = cvs(384, 112), tex = new THREE.CanvasTexture(cv), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); let was = '';
    sp.renderOrder = 6; sp.center.set(0.5, 0);
    return { sp, set(name, v, side) {
        const k = name + '|' + Math.round(v / 2) + side; if (k === was) return; was = k;
        const c = cv.getContext('2d'); c.clearRect(0, 0, 384, 112); c.fillStyle = 'rgba(13,17,24,0.9)'; c.beginPath(); c.roundRect(4, 4, 376, 104, 24); c.fill();
        c.fillStyle = '#e8eef6'; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 46; do { c.font = `800 ${s}px system-ui, sans-serif`; s -= 2; } while (c.measureText(name).width > 336 && s > 20); c.fillText(name, 192, 42);
        const w = 324 * (v + 100) / 200; c.fillStyle = '#f0b22a'; c.fillRect(30, 78, 324, 12); c.fillStyle = '#5bb4ee'; c.fillRect(30, 78, w, 12); c.fillStyle = '#0d1118'; c.fillRect(28 + w, 74, 4, 20);
        tex.needsUpdate = true;
    }, dispose() { tex.dispose(); sp.material.dispose(); } };
};
const paint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(hex); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };

/** Baukasten eines Orts: Teile in Ortskoordinaten sammeln (`at` setzt den Bezugsrahmen), am Ende drei Netze. */
function townKit(rnd) {
    const bins = { solid: [], lit: [], pane: [] }; let F = new THREE.Matrix4();
    const put = (bin, g, c = 0xffffff) => { const q = paint(g, c); q.computeVertexNormals(); q.applyMatrix4(F); bins[bin].push(q); };
    const at = (x, y, z, yaw, fn) => { const o = F; F = o.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); fn(); F = o; };
    const box = (c, w, h, d, x, y, z, ry = 0) => put('solid', new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), c);
    const cyl = (c, r0, r1, h, x, y, z, n = 12) => put('solid', new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), c);
    const win = (w, h, d, x, y, z) => put(rnd() < 0.6 ? 'lit' : 'pane', new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
    /** Satteldach, First entlang z; Schnee obenauf, Giebel in Wandfarbe. */
    const gable = (c, wall, w, d, y, h, o = 0.28) => {
        const W = w / 2, D = d / 2, tri = (l, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.flat(), 3)); put('solid', g, col); }, k = h / W;
        for (const s of [-1, 1]) tri(s > 0 ? [[-W, y, D], [W, y, D], [0, y + h, D]] : [[W, y, -D], [-W, y, -D], [0, y + h, -D]], wall);
        for (const s of [-1, 1]) for (const [t, col, e] of [[0.02, c, o], [0.14, 0xf2f5fa, o - 0.07]]) { const a = [s * (W + e), y - e * k + t, D + e], b = [s * (W + e), y - e * k + t, -D - e], f = [0, y + h + t, D + e], g = [0, y + h + t, -D - e]; tri(s > 0 ? [a, b, g, a, g, f] : [b, a, f, b, f, g], col); const q = [s * (W + e), y - e * k + t - 0.12, D + e], r = [s * (W + e), y - e * k + t - 0.12, -D - e]; tri(s > 0 ? [q, r, b, q, b, a] : [r, q, a, r, a, b], col); }
    };
    /** Haus: `fl` Geschosse, Fensterreihen ringsum. */
    const house = (w, d, fl, wall, roof, { fh = 0.95, base = 0x9a9da4, rh = w * 0.42, bay = 0.8, ww = 0.34, wh = 0.46 } = {}) => {
        const h = fl * fh + 0.25; box(base, w + 0.1, 3.2, d + 0.1, 0, -2.95, 0); box(wall, w, h, d, 0, 0, 0);
        for (let f = 0; f < fl; f++) { const y = 0.38 + f * fh, n = Math.max(1, Math.round(w / bay)), m = Math.max(1, Math.round(d / bay)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) win(ww, wh, 0.05, (i + 0.5) * w / n - w / 2, y, s * d / 2); for (let i = 0; i < m; i++) for (const s of [-1, 1]) win(0.05, wh, ww, s * w / 2, y, (i + 0.5) * d / m - d / 2); }
        box(0x4a3524, 0.42, 0.72, 0.08, 0, 0.02, d / 2 + 0.01); if (rh > 0) gable(roof, wall, w, d, h, rh); else { box(0xf2f5fa, w + 0.16, 0.14, d + 0.16, 0, h, 0); } return h + Math.max(0, rh);
    };
    return { put, at, box, cyl, win, gable, house, bins, frame: () => F };
}

/** Was in jedem Ort steht: `free(x, z, r)` prüft Straße, Nachbarn und Hang und belegt den Platz; `d` ist der Abstand zur Mitte. */
const BUILD = {
    kur(K, c) {
        const P = [0xf4e6c8, 0xf2d3cc, 0xdfe9e6, 0xf1efe8], grand = (wall) => { K.house(5.4, 2.9, 4, wall, 0x5d7480, { bay: 0.68, rh: 0.9 }); for (const s of [-1, 1]) K.at(s * 3.5, 0, 0.5, 0, () => { const h = K.house(2.1, 3.7, 3, wall, 0x5d7480, { bay: 0.7 }); K.cyl(0xd9dde2, 0.02, 0.02, 0.8, 0, h, 0, 5); }); K.box(0xffffff, 2.6, 0.14, 1.3, 0, 1.15, 2.0); for (const s of [-1.1, -0.37, 0.37, 1.1]) K.cyl(0xffffff, 0.08, 0.08, 1.15, s, 0, 2.5, 8); for (let f = 1; f < 4; f++) K.box(0xfdfdfb, 4.6, 0.09, 0.45, 0, 0.2 + f * 0.95, 1.62); };
        c.ring(3, 14, 21, 5.2, (i) => grand(P[i]));
        // Therme: Glaskuppel, dampfende Becken
        c.one(12, 20, 5, (x, y, z) => { K.cyl(0xe9e4d8, 3.3, 3.3, 1.3, 0, 0, 0, 24); for (let i = 0; i < 16; i++) K.at(0, 0, 0, i * 0.3927, () => K.win(0.8, 0.8, 0.05, 0, 0.3, 3.28)); K.put('lit', new THREE.SphereGeometry(2.7, 20, 8, 0, 6.2832, 0, 1.5708).scale(1, 0.72, 1).translate(0, 1.3, 0)); for (let i = 0; i < 8; i++) K.put('solid', new THREE.TorusGeometry(2.72, 0.05, 4, 16, Math.PI).scale(1, 0.72, 1).rotateY(i * 0.3927).translate(0, 1.3, 0), 0xf4f6f8); for (const s of [-1, 1]) { K.cyl(0xe9e4d8, 1.3, 1.3, 0.3, s * 2.6, 0, 4.0, 20); K.cyl(0x49b6d6, 1.1, 1.1, 0.05, s * 2.6, 0.29, 4.0, 20); } c.fx({ type: 'steam', at: [x, y + 0.5, z] }); });
        c.ring(5, 9, 25, 2.6, (i) => K.house(2.3, 2.1, 2, P[(i + 1) % 4], 0x6b4a3a));
        // Allee und Musikpavillon
        c.one(7, 12, 2, () => { K.cyl(0xd9d4c8, 1.4, 1.4, 0.35, 0, 0, 0, 8); for (let i = 0; i < 8; i++) K.cyl(0xffffff, 0.05, 0.05, 1.4, Math.cos(i * 0.785) * 1.2, 0.35, Math.sin(i * 0.785) * 1.2, 5); K.cyl(0x4f7f78, 1.6, 0.05, 0.9, 0, 1.75, 0, 8); });
        c.trees(16);
    },
    werk(K, c) {
        const BR = 0xb0664e;
        // Förderturm mit Seilscheibe, Zechenhalle, Schlot, Halde
        c.one(12, 20, 6, (x, y, z, yaw) => {
            const beam = (a, b, t, col = 0x7d3b34) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); K.put('solid', new THREE.BoxGeometry(t, l, t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), col); };
            for (const sx of [-1, 1]) { for (const sz of [-1, 1]) beam([sx * 1.1, 0, sz * 1.1 - 2], [sx * 0.7, 9, sz * 0.7 - 2], 0.22); beam([sx * 0.8, 8.6, -1.3], [sx * 1.2, 0, 3.6], 0.26); for (let k = 0; k < 4; k++) { beam([-1.05 + k * 0.09, 1 + k * 2.1, sx - 2], [1.0 - k * 0.09, 3 + k * 2.1, sx * 0.92 - 2], 0.1); beam([sx, 1 + k * 2.1, -3], [sx * 0.94, 3 + k * 2.1, -1.1], 0.1); } }
            K.box(0x7d3b34, 2.1, 0.2, 2.1, 0, 8.9, -2); for (const sx of [-0.45, 0.45]) { K.put('solid', new THREE.TorusGeometry(1.0, 0.1, 6, 20).rotateY(Math.PI / 2).translate(sx, 10.1, -2), 0x2b2f36); for (let k = 0; k < 3; k++) K.put('solid', new THREE.BoxGeometry(0.07, 2, 0.07).rotateX(k * 1.047).translate(sx, 10.1, -2), 0x2b2f36); beam([sx, 10.9, -1.5], [sx, 1.6, 5.2], 0.05, 0x22252a); }
            K.at(0, 0, 5.4, 0, () => { K.box(0x8d9096, 5.2, 3, 3.2, 0, -2.9, 0); K.box(BR, 5, 2.6, 3, 0, 0, 0); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.win(0.55, 1.5, 0.05, i - 2, 0.6, s * 1.5); K.gable(0x4b4f57, BR, 5, 3, 2.6, 0.9); });
            const s = Math.sin(yaw), k = Math.cos(yaw), lx = 4.2, lz = 3.5; K.cyl(BR, 0.6, 0.36, 8.5, lx, 0, lz, 14); K.cyl(0xe9e2d6, 0.42, 0.4, 0.5, lx, 7.2, lz, 14); c.fx({ type: 'chimney', at: [x + lx * k + lz * s, y + 8.6, z - lx * s + lz * k] });
        });
        c.one(18, 26, 5, () => { K.cyl(0x9d968d, 4.6, 0.5, 4.2, 0, -0.4, 0, 14); K.cyl(0xe6ebf1, 2.2, 0.45, 2.0, 0, 1.95, 0, 14); K.cyl(0xa8a198, 2.8, 0.3, 2.4, 3.2, -0.4, 1.6, 10); });
        // Reihenhäuser: Zeilen gleicher Häuser mit bunten Türen
        c.ring(6, 9, 24, 4.4, (i) => { for (let k = 0; k < 4; k++) K.at((k - 1.5) * 1.75, 0, 0, 0, () => { K.house(1.75, 2.1, 2, k % 2 ? 0xa9614a : BR, 0x4b4f57, { bay: 0.85, rh: 0.8 }); K.box([0x2f6fa8, 0xd9a441, 0x3f7a55, 0xc94f3d][(i + k) % 4], 0.44, 0.74, 0.1, 0, 0.02, 1.07); K.box(BR, 0.28, 0.8, 0.28, 0.5, 2.6, 0); }); });
        c.ring(4, 8, 24, 3, () => { K.house(3, 2.4, 2, 0xd6cfc0, 0x5a4a40); });
    },
    alt(K, c) {
        c.pave(0xd9d6d0, c.R - 2);
        const F = [0xe6b85c, 0xcf7d5c, 0x9fb6a4, 0xe9ddc4, 0xc9948c, 0x8fa9bd, 0xd9c08a], R = c.R - 1.5;
        // Stadtmauer: Stücke mit Zinnen, Rundtürme; wo die Straße hindurchgeht, bleibt ein Tor
        const n = 30; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 6.2832 * R / n + 0.1; if (c.road(x, z, 2.7)) { K.at(x, c.y(x, z), z, Math.PI / 2 - a, () => { for (const s of [-1, 1]) K.box(0xc2b69e, 1.1, 5.2, 1.7, s * 2.7, -0.4, 0); K.box(0xc2b69e, 6.4, 1.7, 1.6, 0, 3.4, 0); K.gable(0x9c4a34, 0xc2b69e, 6.4, 1.6, 5.1, 1.3); for (const s of [-1, 0, 1]) K.win(0.35, 0.55, 1.66, s * 1.5, 3.9, 0); }); i++; continue; }
            K.at(x, c.y(x, z), z, Math.PI / 2 - a, () => { K.box(0xb8ad97, w, 3.6, 0.6, 0, -1.6, 0); for (let k = 0; k < 3; k++) K.box(0xb8ad97, w / 6, 0.35, 0.6, (k - 1) * w / 3, 2.0, 0); K.box(0xf2f5fa, w, 0.07, 0.62, 0, 2.0, 0); }); if (i % 6 === 2) K.at(x, c.y(x, z), z, 0, () => { K.cyl(0xb8ad97, 1.15, 1.05, 5.4, 0, -1.4, 0, 12); K.cyl(0x9c4a34, 1.4, 0.04, 1.9, 0, 4.0, 0, 12); K.cyl(0xf2f5fa, 0.8, 0.03, 1.1, 0, 4.84, 0, 12); }); }
        // Rathaus mit Uhrturm
        c.one(7.5, 11, 3.6, () => { K.house(3.8, 3, 3, 0xefe3c8, 0x9c4a34, { rh: 1.7 }); K.box(0xefe3c8, 1.3, 7.4, 1.3, 0, 0, 1.3); for (const [x, z, r] of [[0, 1.97, 0], [0.67, 1.3, 1.57], [-0.67, 1.3, -1.57]]) K.put('lit', new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16).rotateX(Math.PI / 2).rotateY(r).translate(x, 6.4, z)); K.cyl(0x5d8c7c, 1.0, 0.05, 2.6, 0, 7.4, 1.3, 8); });
        // enge Gassen: schmale hohe Giebelhäuser in zwei Ringen
        c.ring(9, 7, 10, 1.75, (i) => K.house(1.5 + (i % 3) * 0.25, 2.2, 3, F[i % 7], 0x9c4a34, { bay: 0.62, ww: 0.26, rh: 1.3 }));
        c.ring(26, 13, R - 2.4, 1.7, (i) => K.house(1.45 + (i % 4) * 0.2, 2.1, i % 3 ? 3 : 2, F[(i * 3 + 1) % 7], i % 5 ? 0x9c4a34 : 0x6d4438, { bay: 0.62, ww: 0.26, rh: 1.25 }));
    },
    hof(K, c) {
        // Kapelle mit Zwiebelhaube
        c.one(7.5, 12, 2.6, () => { K.house(2.1, 3.4, 1, 0xf6f1e6, 0x6b4a3a, { fh: 1.8, wh: 0.9, bay: 1.0, rh: 1.4 }); K.box(0xf6f1e6, 1.2, 4.6, 1.2, 0, 0, 2.0); K.put('solid', new THREE.LatheGeometry([[0.72, 0], [0.55, 0.25], [0.74, 0.7], [0.5, 1.15], [0.12, 1.5], [0.05, 2.1]].map(p => new THREE.Vector2(...p)), 12).translate(0, 4.6, 2.0), 0x4f7f6a); });
        // Höfe: Wohnhaus, großer Stadel, Silo, Ballen, Zaun
        c.ring(4, 14, 25, 6, (i) => {
            K.at(-2.6, 0, 0, 0, () => c.chalet(K, i));
            K.at(2.4, 0, -0.6, 0, () => { K.box(0x8f9298, 3.7, 3, 4.9, 0, -2.6, 0); K.box(0x6b4528, 3.6, 2.3, 4.8, 0, 0.4, 0); K.box(0x3f2a1a, 1.7, 1.8, 0.1, 0, 0.4, 2.42); for (const s of [-1, 1]) K.box(0xe9e2d2, 0.09, 1.8, 0.14, s * 0.85, 0.4, 2.43); K.gable(0x5a3d28, 0x6b4528, 3.6, 4.8, 2.7, 1.6, 0.4); });
            K.cyl(0xc9ced4, 0.75, 0.75, 4.2, 5.1, 0, -1.6, 14); K.put('solid', new THREE.SphereGeometry(0.76, 14, 6, 0, 6.2832, 0, 1.57).translate(5.1, 4.2, -1.6), 0xf2f5fa);
            for (let k = 0; k < 5; k++) K.put('solid', new THREE.CylinderGeometry(0.4, 0.4, 0.75, 12).rotateZ(Math.PI / 2).translate(-1.1 + (k % 3) * 0.85, 0.4 + (k > 2 ? 0.72 : 0), 2.9 + (k > 2 ? 0 : 0)), k % 2 ? 0xe9eef2 : 0xd9c27a);
            for (let k = 0; k < 9; k++) { K.box(0x6d5136, 0.09, 0.75, 0.09, -4.8 + k * 1.2, 0, 4.4); if (k < 8) for (const y of [0.3, 0.55]) K.box(0x7d5f40, 1.2, 0.06, 0.05, -4.2 + k * 1.2, y, 4.4); }
        });
        c.ring(4, 8, 24, 2.4, (i) => c.chalet(K, i + 1));
    },
    uni(K, c) {
        c.pave(0xcfd3d8, 15);
        const ACC = [0xe2574c, 0xf0b429, 0x2fa6a0, 0x4f7fd0, 0x8b5fbf], slab = (w, d, fl, col) => { const h = fl * 0.92; K.box(0x8d9096, w, 3, d, 0, -3, 0); K.box(0xe9ecef, w, h + 0.2, d, 0, 0, 0); for (let f = 0; f < fl; f++) { const m = Math.max(2, Math.round(w / 1.05)); for (const s of [-1, 1]) for (let i = 0; i < m; i++) K.win(w / m - 0.16, 0.5, 0.05, (i + 0.5) * w / m - w / 2, 0.3 + f * 0.92, s * d / 2); K.box(col, w + 0.05, 0.1, d + 0.05, 0, 0.12 + f * 0.92, 0); } K.box(col, 0.6, h + 0.9, d * 0.5, w / 2, 0, 0); K.box(0xf2f5fa, w + 0.15, 0.14, d + 0.15, 0, h + 0.2, 0); };
        // Hauptgebäude: Scheibe mit rundem Hörsaal; zwei Wohntürme; Sportplatz mit Flutlicht
        c.one(11, 17, 5, () => { slab(6.4, 2.2, 5, 0x2fa6a0); K.cyl(0xf4f6f8, 2.2, 2.5, 1.7, -0.6, 0, 3.2, 28); K.cyl(0xf2f5fa, 2.6, 2.6, 0.12, -0.6, 1.7, 3.2, 28); for (let i = 0; i < 12; i++) K.at(-0.6, 0, 3.2, i * 0.5236, () => K.win(0.8, 0.75, 0.05, 0, 0.45, 2.33)); });
        c.ring(2, 10, 21, 2.9, (i) => slab(2.6, 2.6, 10 + i * 3, ACC[i]));
        c.one(15, 25, 5.4, () => { K.box(0x2f8f5f, 8.4, 0.12, 5.2, 0, 0.02, 0); for (const [w, d, x, z] of [[8, 0.09, 0, 2.4], [8, 0.09, 0, -2.4], [0.09, 4.8, 4, 0], [0.09, 4.8, -4, 0], [0.09, 4.8, 0, 0]]) K.box(0xffffff, w, 0.03, d, x, 0.13, z); for (const x of [-4.4, 4.4]) for (const z of [-2.9, 2.9]) { K.cyl(0x9aa2ab, 0.07, 0.05, 4.6, x, 0, z, 6); K.put('lit', new THREE.BoxGeometry(0.8, 0.4, 0.12).rotateY(Math.atan2(-x, -z)).translate(x, 4.7, z)); } });
        c.ring(6, 8.5, 25, 3.6, (i) => slab(4.4, 1.9, 3 + i % 3, ACC[(i + 2) % 5]));
        c.ring(3, 8, 24, 2.2, (i) => { K.box(ACC[i], 2.4, 1.05, 1.1, 0, 0, 0); K.box(ACC[(i + 3) % 5], 2.4, 1.05, 1.1, 0.5, 1.05, 0.1); K.win(1.6, 0.6, 1.16, 0, 0.25, 0); K.win(1.6, 0.6, 1.16, 0.5, 1.3, 0.1); K.box(0xf2f5fa, 2.4, 0.08, 1.1, 0.5, 2.1, 0.1); });
    }
};

/**
 * @param o.towns  [{ name, kind, big, x, z, seed, y }]  y = Höhe des Platzes
 * @param o.cut(hit)  Bäume fällen · o.onRoad(x, z, r)  liegt dort eine Straße?
 */
export function createTowns({ towns, heightAt, cut, onRoad }) {
    const group = new THREE.Group(), vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), lampMat = new THREE.MeshBasicMaterial({ color: 0x8c8674 }), rope = new THREE.LineBasicMaterial({ color: 0x3a3d44 }), out = [];
    const lit = new THREE.MeshStandardMaterial({ color: 0x53667a, roughness: 0.25, emissive: 0xffc56a, emissiveIntensity: 0 }), pane = new THREE.MeshStandardMaterial({ color: 0x46586a, roughness: 0.22, metalness: 0.2 });
    // Wohnhaus im Stil des Gebiets als Vorlage (Höfe im Bauerndorf)
    const protos = [buildChalet('small', 5), buildChalet('small', 12)].map(p => { const l = []; p.group.updateMatrixWorld(true); p.group.traverse(m => { if (m.isMesh) l.push({ mat: m.material, geo: m.geometry.clone().applyMatrix4(m.matrixWorld), cast: m.castShadow }); }); return l; });
    const envelope = new THREE.LatheGeometry([[0.02, 0], [0.55, 0.05], [0.7, 0.5], [1.7, 1.9], [2.35, 3.4], [2.45, 4.6], [2.05, 5.8], [1.1, 6.6], [0.01, 6.85]].map(p => new THREE.Vector2(...p)), 20).toNonIndexed();
    { const p = envelope.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, k = Math.floor((Math.atan2(x, z) / 6.2832 + 1) * 10) % 2 ? 1 : 0.72; a.fill(k, i * 3, i * 3 + 9); } envelope.setAttribute('color', new THREE.BufferAttribute(a, 3)); envelope.computeVertexNormals(); }
    const basket = mergeGeometries([paint(new THREE.BoxGeometry(0.8, 0.6, 0.8).translate(0, -1.3, 0), 0x7a5232), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => paint(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4).translate(x * 0.38, -0.5, z * 0.38), 0x3a3d44))]);
    const buildTown = (t) => {
        let sd = (t.seed * 7919 + 17) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
        const R = 25, K = townKit(rnd), put = [], bin = new Map(), H = (x, z) => heightAt(t.x + x, t.z + z) ?? t.y; cut((x, z) => (x - t.x) ** 2 + (z - t.z) ** 2 < (R + 4) ** 2);
        /** Bauplatz in Ortskoordinaten: frei von Straße und Nachbarn, nicht zu schief. */
        const spot = (r0, r1, r, tries = 260) => {
            for (let k = 0; k < tries; k++) {
                const a = rnd() * 6.2832, q = r0 + rnd() * Math.min(1, (k + 30) / 120) * (r1 - r0), x = Math.cos(a) * q, z = Math.sin(a) * q; if (q < 7.4 + r * 0.75) continue; if (put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + r)) continue;
                if (onRoad(t.x + x, t.z + z, r * 0.82 + 1.9)) continue; let lo = 1e9, hi = -1e9; for (let i = 0; i < 6; i++) { const h = H(x + Math.cos(i * 1.047) * r * 0.7, z + Math.sin(i * 1.047) * r * 0.7); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > 0.9 + r * 0.3) continue;
                put.push([x, z, r]); return { x, z, y: lo + (hi - lo) * 0.4, yaw: Math.atan2(-x, -z) };
            } return null;
        };
        const c = { R, rnd, y: H, road: (x, z, r) => onRoad(t.x + x, t.z + z, r), fx: (o) => attachFx(group, { ...o, at: [o.at[0] + t.x, o.at[1], o.at[2] + t.z] }),
            one: (r0, r1, r, fn) => { const s = spot(r0, r1, r); if (s) K.at(s.x, s.y, s.z, s.yaw, () => fn(s.x, s.y, s.z, s.yaw)); return !!s; },
            ring: (n, r0, r1, r, fn) => { for (let i = 0; i < n; i++) { const s = spot(r0, r1, r, 120); if (s) K.at(s.x, s.y, s.z, s.yaw + (rnd() - 0.5) * 0.3, () => { c.pos = s; fn(i); }); } },
            chalet: (_, i) => { const m = new THREE.Matrix4(); K.put('pane', new THREE.BoxGeometry(0.01, 0.01, 0.01)); m.copy(K.frame()).premultiply(new THREE.Matrix4().makeTranslation(t.x, 0, t.z)); for (const q of protos[i % 2]) (bin.get(q.mat) || bin.set(q.mat, { l: [], cast: q.cast }).get(q.mat)).l.push(q.geo.clone().applyMatrix4(m)); } };
        /** Pflaster rund um den Platz, dem Boden nach. */
        c.pave = (col, r1) => { const g = new THREE.RingGeometry(3, r1, 40, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)) + 0.1); K.put('solid', g, col); };
        c.trees = (n) => { for (let i = 0; i < n; i++) c.one(7, 28, 0.9, () => { const k = 0.8 + rnd() * 0.5; K.cyl(0x5a4634, 0.08, 0.06, 0.8 * k, 0, 0, 0, 5); K.cyl(0x3d6650, 0.6 * k, 0.04, 2.1 * k, 0, 0.6 * k, 0, 7); K.cyl(0xeef3f7, 0.33 * k, 0.03, 1.15 * k, 0, 1.62 * k, 0, 7); }); };
        (BUILD[t.kind] || BUILD.hof)(K, c); if (t.kind !== 'alt') c.trees(14);
        // Platz mit Laternen und Brunnen
        const heads = []; for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, x = Math.cos(a) * 7.7, z = Math.sin(a) * 7.7; if (c.road(x, z, 2.2)) continue; const y = H(x, z); K.cyl(0x2b2f36, 0.06, 0.04, 2.4, x, y - 0.1, z, 6); heads.push(new THREE.SphereGeometry(0.17, 8, 6).translate(t.x + x, y + 2.4, t.z + z)); }
        K.cyl(0xe9edf2, 2.0, 1.9, 0.16, 0, t.y - 0.02, 0, 20); K.cyl(0xb9bdc4, 0.95, 0.95, 0.45, 0, t.y - 0.02, 0, 14); K.cyl(0x8fd0e6, 0.8, 0.8, 0.04, 0, t.y + 0.42, 0, 14); K.cyl(0xb9bdc4, 0.16, 0.1, 1.5, 0, t.y, 0, 8); K.put('solid', new THREE.SphereGeometry(0.24, 10, 8).translate(0, t.y + 1.6, 0), 0xd4af37);
        for (const [mat, q] of bin) { const m = new THREE.Mesh(mergeGeometries(q.l, false), mat); m.castShadow = q.cast; m.receiveShadow = true; group.add(m); }
        for (const [k, mat] of [['solid', vc], ['lit', lit], ['pane', pane]]) if (K.bins[k].length) { const m = new THREE.Mesh(mergeGeometries(K.bins[k]), mat); m.position.set(t.x, 0, t.z); m.castShadow = k === 'solid'; m.receiveShadow = true; group.add(m); }
        if (heads.length) group.add(new THREE.Mesh(mergeGeometries(heads), lampMat));
    };
    towns.forEach((t, i) => {
        buildTown(t);
        const bx = t.x + 1.5, bz = t.z + 1.5, y = heightAt(bx, bz) ?? 0, cloth = new THREE.MeshStandardMaterial({ vertexColors: true, color: OPEN, roughness: 0.6, emissive: OPEN, emissiveIntensity: 0.1 });
        const b = new THREE.Group(), e = new THREE.Mesh(envelope, cloth), k = new THREE.Mesh(basket, vc); b.add(e, k); b.position.set(bx, y + 17, bz); b.userData.noLod = true; group.add(b);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, y, bz), new THREE.Vector3(bx, y + 15.4, bz)]), rope); group.add(line);
        const lb = makeLabel(); lb.sp.position.set(bx, y + 25, bz); lb.sp.userData.town = i; group.add(lb.sp);
        out.push({ t, b, cloth, line, lb, bx, bz, y, col: new THREE.Color(OPEN), set(v, side) { this.col.setHex(sideCol(side)); lb.set(t.name, v, side); } });
    });
    let dark = 0, last = null;
    group.userData = {
        towns: out,
        setNight: (d) => { dark = d; lampMat.color.setHex(d > 0.25 ? 0xffe2a0 : 0x8c8674); lit.emissiveIntensity = Math.min(1, d * 1.5); },
        /** Stand der Regeln übernehmen (jede Sekunde). */
        sync: (view) => view.forEach((v, i) => out[i] && out[i].set(v.v, v.side)),
        /** Bis zum ersten Auftritt des Rivalen gibt es weder Ballons noch Schilder. */
        show: (on) => { for (const o of out) { o.b.visible = o.line.visible = on; o.on = on; } },
        update(t, cam, labels = true) {
            const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
            out.forEach((o, i) => {
                const sx = Math.sin(t * 0.4 + i * 1.9) * 0.7, sz = Math.cos(t * 0.31 + i) * 0.7; o.b.position.set(o.bx + sx, o.y + 17 + Math.sin(t * 0.55 + i) * 0.35, o.bz + sz); o.b.rotation.y = t * 0.06 + i;
                const p = o.line.geometry.attributes.position; p.setXYZ(1, o.b.position.x, o.b.position.y - 1.6, o.b.position.z); p.needsUpdate = true;
                o.cloth.color.lerp(o.col, 1 - Math.exp(-dt * 1.5)); o.cloth.emissive.copy(o.cloth.color); o.cloth.emissiveIntensity = 0.42 + dark * 0.25;
                // Schild: am Bildschirm ungefähr gleich groß, ganz nah und ganz fern ausgeblendet
                const d = cam.position.distanceTo(o.lb.sp.position), k = d * 0.075 * Math.tan(cam.fov * 0.00873) / 0.52; o.lb.sp.visible = labels && o.on && d > 28 && d < 950; o.lb.sp.scale.set(k * 2.4, k * 0.7, 1); o.lb.sp.material.opacity = Math.min(1, (d - 28) / 25, (950 - d) / 120);
            });
        }
    };
    return group;
}
