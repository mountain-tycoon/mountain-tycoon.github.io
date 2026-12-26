// Die umkämpften Ortschaften im Umland zwischen deinem Gebiet und dem des Rivalen (Regeln: engine/valley.js, Straßen und
// Verkehr: RoadNet3D.js). Fünf Charaktere (`TOWN_KINDS`): Kurort, Bergwerksort, Altstadt, Bauerndorf, Studentenstadt – jeder aus
// eigenen Bauten im Stil des Gebiets (`TownStyles3D.js`) rund um den Platz, an dem die Straßen zusammenlaufen. Darüber ein Fesselballon in der Farbe dessen, zu dem
// der Ort hält (blau = du, gold = er, weiß = offen), mit Namensschild und Zeiger.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildChalet } from './Houses3D.js';
import { attachFx } from './Puffs3D.js';
import { makeFolk, folkTime } from './TownFolk3D.js';
import { dayGlow } from './ValleyParts3D.js';
import { TOWN_STYLE, CHURCH, MARKS, WERK, HOF, CENTRE, westHouse, castle } from './TownStyles3D.js';

const ME = 0x55b4f0, HIS = 0xffc238, OPEN = 0xf1f3f6;
const sideCol = (s) => (s > 0 ? ME : s < 0 ? HIS : OPEN);

const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const NEAR = 165;                             // Schild mit dem Stand nur aus der Nähe; aus der Ferne genügt der Ballon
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
function townKit(rnd, S) {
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
        for (const s of [-1, 1]) for (const [t, col, e0] of [[0.02, c, o], [0.1, 0xf2f5fa, o - 0.07]]) { const e = col === 0xf2f5fa ? e0 - (W + e0) * (1 - S.snow) : e0;      // unten schaut das Dach heraus
                 const a = [s * (W + e), y - e * k + t, D + e0], b = [s * (W + e), y - e * k + t, -D - e0], f = [0, y + h + t, D + e0], g = [0, y + h + t, -D - e0]; tri(s > 0 ? [a, b, g, a, g, f] : [b, a, f, b, f, g], col); const q = [s * (W + e), y - e * k + t - 0.12, D + e0], r = [s * (W + e), y - e * k + t - 0.12, -D - e0]; tri(s > 0 ? [q, r, b, q, b, a] : [r, q, a, r, a, b], col); }
    };
    /** Fläche aus drei oder vier Punkten, Oberseite nach oben. */
    const face = (l, col) => { const [a, b, c2] = l.map(p => new THREE.Vector3(...p)), up = b.clone().sub(a).cross(c2.clone().sub(a)).y >= 0, q = up ? l : [...l].reverse(), g = new THREE.BufferGeometry(), o = []; for (let i = 1; i < q.length - 1; i++) o.push(...q[0], ...q[i], ...q[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); put('solid', g, col); };
    /** Walmdach über w × d ab Höhe y; `r` = Länge des Firsts (entlang z). */
    const hip = (c, w, d, y, h, o = 0.4, r = Math.max(0.2, d - w * 0.75)) => {
        const X = w / 2 + o, Z = d / 2 + o, R = r / 2; box(c, X * 2, 0.1, Z * 2, 0, y - 0.1, 0);
        for (const [t0, col, up] of [[0, c, 0], [1 - S.snow, 0xf2f5fa, 0.08]]) { const P = (sx, sz) => [sx * X * (1 - t0), y + h * t0 + up, sz * (Z + (R - Z) * t0)], F0 = [0, y + h + up, R], F1 = [0, y + h + up, -R]; for (const k of [-1, 1]) { face([P(k, -1), P(k, 1), F0, F1], col); face([P(-1, k), P(1, k), k > 0 ? F0 : F1], col); } }
        if (S.snow > 0.3) box(c, 0.16, 0.14, r + 0.1, 0, y + h, 0);
    };
    /** Haus: `fl` Geschosse, Fensterreihen ringsum. */
    const house = (w, d, fl, wall, roof, { fh = 0.95, base = 0x9a9da4, rh = w * S.pitch, bay = 0.8, ww = 0.34, wh = 0.46, extra = true, plain = false, over = S.over } = {}) => {
        const h = fl * fh + 0.25; box(base, w + 0.1, 3.2, d + 0.1, 0, -2.95, 0); if (S.low && !plain && fl > 1) { box(S.low, w, fh + 0.1, d, 0, 0, 0); box(wall, w + 0.06, h - fh - 0.1, d + 0.06, 0, fh + 0.1, 0); } else box(wall, w, h, d, 0, 0, 0);
        if (!plain && S.beams && w < 4.5) { const n = Math.max(1, Math.round(w / bay)); for (let f = fl > 1 ? 1 : 0; f <= fl; f++) box(S.beams, w + 0.07, 0.09, d + 0.07, 0, Math.min(h - 0.09, f * fh + 0.16), 0); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) box(S.beams, 0.09, h - (fl > 1 ? fh : 0) - 0.16, 0.05, i * w / n - w / 2, (fl > 1 ? fh : 0) + 0.16, s * (d / 2 + 0.01)); }
        if (!plain && S.logs && w < 4.5) for (let y = S.low && fl > 1 ? fh + 0.3 : 0.3; y < h; y += 0.36) box(S.logs, w + 0.1, 0.05, d + 0.1, 0, y, 0);
        if (S.trim && !plain && w < 4.5) for (let f = 0; f < fl; f++) { const y = 0.33 + f * fh, n = Math.max(1, Math.round(w / bay)), m = Math.max(1, Math.round(d / bay)); for (let i = 0; i < n; i++) box(S.trim, ww + 0.14, wh + 0.12, d + 0.04, (i + 0.5) * w / n - w / 2, y, 0); for (let i = 0; i < m; i++) box(S.trim, w + 0.04, wh + 0.12, ww + 0.14, 0, y, (i + 0.5) * d / m - d / 2); }
        for (let f = 0; f < fl; f++) { const y = 0.38 + f * fh, n = Math.max(1, Math.round(w / bay)), m = Math.max(1, Math.round(d / bay)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) win(ww, wh, 0.13, (i + 0.5) * w / n - w / 2, y, s * d / 2); for (let i = 0; i < m; i++) for (const s of [-1, 1]) win(0.13, wh, ww, s * w / 2, y, (i + 0.5) * d / m - d / 2); }
        box(0x4a3524, 0.42, 0.72, 0.08, 0, 0.02, d / 2 + 0.01);
        if (extra) {                                              // Kleinigkeiten, je Haus anders gewürfelt
            box(0xb9bdc4, 0.7, 0.12, 0.36, 0, -0.04, d / 2 + 0.2); if (rnd() < 0.6) { box(roof, 0.8, 0.07, 0.5, 0, 0.92, d / 2 + 0.24); box(0xf2f5fa, 0.76, 0.06, 0.46, 0, 0.99, d / 2 + 0.24); }
            const q0 = [0x3f6a4a, 0x8c3b30, 0x35506a, 0x6b4b30][Math.floor(rnd() * 4)], sh = S.shutters || q0, n = Math.max(1, Math.round(w / bay)); if (rnd() < 0.55 && !S.trim && !S.hip) for (let f = 1; f < fl; f++) for (let i = 0; i < n; i++) for (const s of [-1, 1]) box(sh, 0.09, wh, 0.05, (i + 0.5) * w / n - w / 2 + s * (ww / 2 + 0.07), 0.38 + f * fh, d / 2 + 0.03);
            if (fl > 1 && rnd() < 0.4) { const y = (fl - 1) * fh + 0.2; box(0x5a3f28, w * 0.7, 0.07, 0.42, 0, y, d / 2 + 0.2); box(0x6b4b30, w * 0.7, 0.3, 0.05, 0, y + 0.07, d / 2 + 0.4); }
            if (rh > 0) { const cx = w * (rnd() < 0.5 ? 0.2 : -0.2), cz = (rnd() - 0.5) * d * 0.5; box(0xa09488, 0.26, rh * 0.75 + 0.35, 0.26, cx, h + rh * 0.35, cz); box(0xf2f5fa, 0.3, 0.06, 0.3, cx, h + rh * 1.1 + 0.35, cz); if (rnd() < 0.35 && w > 1.9) { const s = rnd() < 0.5 ? 1 : -1; box(wall, w * 0.26, 0.6, 0.6, s * w * 0.27, h + rh * 0.2, 0); box(0xf2f5fa, w * 0.32, 0.1, 0.72, s * w * 0.28, h + rh * 0.2 + 0.6, 0); win(0.05, 0.36, 0.34, s * (w * 0.27 + w * 0.13), h + rh * 0.2 + 0.14, 0); } }
        }
        if (rh > 0) { if (S.hip && !plain) hip(roof, w, d, h, rh, over); else gable(roof, wall, w, d, h, rh, over); } else { box(0xf2f5fa, w + 0.16, 0.14, d + 0.16, 0, h, 0); } return h + Math.max(0, rh);
    };
    return { put, at, box, cyl, win, gable, hip, house, bins, S, frame: () => F };
}

/** Was in jedem Ort steht: `free(x, z, r)` prüft Straße, Nachbarn und Hang und belegt den Platz; `d` ist der Abstand zur Mitte. */
const BUILD = {
    kur(K, c) {
        const S = K.S, rf = S.roofs[0], P = [0, 1, 2, 3].map(i => S.walls[i % S.walls.length]), grand = (wall) => { K.house(5.4, 2.9, 4, wall, rf, { bay: 0.68, rh: 2.2 * S.pitch, extra: false }); for (const s of [-1, 1]) K.at(s * 3.5, 0, 0.5, 0, () => { const h = K.house(2.1, 3.7, 3, wall, rf, { bay: 0.7, extra: false }); K.cyl(0xd9dde2, 0.02, 0.02, 0.8, 0, h, 0, 5); }); K.box(0xffffff, 2.6, 0.14, 1.3, 0, 1.15, 2.0); for (const s of [-1.1, -0.37, 0.37, 1.1]) K.cyl(0xffffff, 0.08, 0.08, 1.15, s, 0, 2.5, 8); for (let f = 1; f < 4; f++) K.box(0xfdfdfb, 4.6, 0.09, 0.45, 0, 0.2 + f * 0.95, 1.62); };
        c.ring(3, 14, 21, 5.2, (i) => grand(P[i]));
        // Therme: Glaskuppel, dampfende Becken
        c.one(12, 20, 5, (x, y, z) => { K.cyl(0xe9e4d8, 3.3, 3.3, 1.3, 0, 0, 0, 24); for (let i = 0; i < 16; i++) K.at(0, 0, 0, i * 0.3927, () => K.win(0.8, 0.8, 0.05, 0, 0.3, 3.28)); if (S.hip) K.hip(rf, 5.6, 5.6, 1.3, 1.8, 0.5, 1.2); else K.put('lit', new THREE.SphereGeometry(2.7, 20, 8, 0, 6.2832, 0, 1.5708).scale(1, 0.72, 1).translate(0, 1.3, 0)); if (!S.hip) for (let i = 0; i < 8; i++) K.put('solid', new THREE.TorusGeometry(2.72, 0.05, 4, 16, Math.PI).scale(1, 0.72, 1).rotateY(i * 0.3927).translate(0, 1.3, 0), 0xf4f6f8); for (const s of [-1, 1]) { K.cyl(0xe9e4d8, 1.3, 1.3, 0.3, s * 2.6, 0, 4.0, 20); K.cyl(0x49b6d6, 1.1, 1.1, 0.05, s * 2.6, 0.29, 4.0, 20); } c.fx({ type: 'steam', at: [x, y + 0.5, z] }); });
        c.marks(1); c.ring(6, 9, 25, 2.3, (i) => c.home(i, 2.3, 2.1, 2));
        // Kurpark mit Eisbahn, Bänken und Lichterketten; Kirche
        c.one(12, 23, 4.2, () => { K.cyl(0xb9bdc4, 3.5, 3.5, 0.3, 0, -0.2, 0, 28); K.cyl(0xcfe6f2, 3.2, 3.2, 0.06, 0, 0.09, 0, 28); for (let i = 0; i < 14; i++) { const a = i * 0.4488; K.cyl(0xffffff, 0.04, 0.04, 0.6, Math.cos(a) * 3.4, 0.05, Math.sin(a) * 3.4, 5); K.at(Math.cos(a + 0.224) * 3.4, 0.55, Math.sin(a + 0.224) * 3.4, Math.PI / 2 - a - 0.224, () => K.box(0xd9a441, 1.5, 0.05, 0.05, 0, 0, 0)); } for (let i = 0; i < 9; i++) { const a = i * 0.9, q = 1 + (i % 3) * 0.8; c.man(Math.cos(a) * q, 0.14, Math.sin(a) * q, a); } });
        c.church(0xf7f3ea, 0x4f7f78);
        // Allee und Musikpavillon
        c.one(7, 12, 2, () => { K.cyl(0xd9d4c8, 1.4, 1.4, 0.35, 0, 0, 0, 8); for (let i = 0; i < 8; i++) K.cyl(0xffffff, 0.05, 0.05, 1.4, Math.cos(i * 0.785) * 1.2, 0.35, Math.sin(i * 0.785) * 1.2, 5); K.cyl(0x4f7f78, 1.6, 0.05, 0.9, 0, 1.75, 0, 8); });
        c.trees(16);
    },
    werk(K, c) {
        const S = K.S, mine = S.werk === 'mine', BR = 0xb0664e; if (!mine) WERK[S.werk](K, c, S);
        // Förderturm mit Seilscheibe, Zechenhalle, Schlot, Halde
        if (mine) c.one(12, 20, 6, (x, y, z, yaw) => {
            const beam = (a, b, t, col = 0x7d3b34) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); K.put('solid', new THREE.BoxGeometry(t, l, t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), col); };
            for (const sx of [-1, 1]) { for (const sz of [-1, 1]) beam([sx * 1.1, 0, sz * 1.1 - 2], [sx * 0.7, 9, sz * 0.7 - 2], 0.22); beam([sx * 0.8, 8.6, -1.3], [sx * 1.2, 0, 3.6], 0.26); for (let k = 0; k < 4; k++) { beam([-1.05 + k * 0.09, 1 + k * 2.1, sx - 2], [1.0 - k * 0.09, 3 + k * 2.1, sx * 0.92 - 2], 0.1); beam([sx, 1 + k * 2.1, -3], [sx * 0.94, 3 + k * 2.1, -1.1], 0.1); } }
            K.box(0x7d3b34, 2.1, 0.2, 2.1, 0, 8.9, -2); for (const sx of [-0.45, 0.45]) { K.put('solid', new THREE.TorusGeometry(1.0, 0.1, 6, 20).rotateY(Math.PI / 2).translate(sx, 10.1, -2), 0x2b2f36); for (let k = 0; k < 3; k++) K.put('solid', new THREE.BoxGeometry(0.07, 2, 0.07).rotateX(k * 1.047).translate(sx, 10.1, -2), 0x2b2f36); beam([sx, 10.9, -1.5], [sx, 1.6, 5.2], 0.05, 0x22252a); }
            K.at(0, 0, 5.4, 0, () => { K.box(0x8d9096, 5.2, 3, 3.2, 0, -2.9, 0); K.box(BR, 5, 2.6, 3, 0, 0, 0); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.win(0.55, 1.5, 0.05, i - 2, 0.6, s * 1.5); K.gable(0x4b4f57, BR, 5, 3, 2.6, 0.9); });
            const s = Math.sin(yaw), k = Math.cos(yaw), lx = 4.2, lz = 3.5; K.cyl(BR, 0.6, 0.36, 8.5, lx, 0, lz, 14); K.cyl(0xe9e2d6, 0.42, 0.4, 0.5, lx, 7.2, lz, 14); c.fx({ type: 'chimney', at: [x + lx * k + lz * s, y + 8.6, z - lx * s + lz * k] });
        });
        if (mine) c.one(18, 26, 5, () => { K.cyl(0x9d968d, 4.6, 0.5, 4.2, 0, -0.4, 0, 14); K.cyl(0xe6ebf1, 2.2, 0.45, 2.0, 0, 1.95, 0, 14); K.cyl(0xa8a198, 2.8, 0.3, 2.4, 3.2, -0.4, 1.6, 10); });
        // Grubenbahn mit Loren, Kohlenbunker
        if (mine) c.one(9, 24, 4.6, () => { for (const s of [-0.32, 0.32]) K.box(0x7a808a, 8, 0.07, 0.07, 0, 0.1, s); for (let k = 0; k < 14; k++) K.box(0x4a3a2c, 0.16, 0.08, 1.0, -3.9 + k * 0.6, 0.02, 0); K.box(0xd9a441, 1.3, 0.75, 0.8, -3, 0.25, 0); K.box(0x2b2f36, 0.5, 0.5, 0.7, -3.3, 1.0, 0); for (let k = 0; k < 4; k++) { K.box(0x5b626c, 0.95, 0.5, 0.75, -1.6 + k * 1.25, 0.3, 0); K.box(k % 2 ? 0x2b2622 : 0xf2f5fa, 0.8, 0.12, 0.6, -1.6 + k * 1.25, 0.78, 0); } });
        c.church(0xb0664e, 0x4b4f57);
        // Reihenhäuser: Zeilen gleicher Häuser mit bunten Türen
        c.marks(1); c.ring(4, 9, 24, 4.4, (i) => { for (let k = 0; k < 4; k++) K.at((k - 1.5) * 1.75, 0, 0, 0, () => { if (!mine || S.hip || S.trim) { c.home(i, 1.75, 2.1, 2, { extra: false }); return; } K.house(1.75, 2.1, 2, k % 2 ? 0xa9614a : BR, 0x4b4f57, { bay: 0.85, rh: 0.8 }); K.box([0x2f6fa8, 0xd9a441, 0x3f7a55, 0xc94f3d][(i + k) % 4], 0.44, 0.74, 0.1, 0, 0.02, 1.07); K.box(BR, 0.28, 0.8, 0.28, 0.5, 2.6, 0); }); });
        c.ring(7, 8, 24, 2.3, (i) => c.home(i + 2, 2.5, 2.2, 2));
    },
    alt(K, c) {
        const S = K.S, A = S.alt, WL = S.wall, RF = S.roofs[0], walled = A === 'wall' || A === 'palisade'; if (A !== 'west') c.pave(A === 'plaza' ? 0xe0cdb0 : 0xd9d6d0, walled ? c.R - 2 : 12.5);
        const R = c.R - 1.5;
        // Stadtmauer (oder Palisade): Stücke mit Zinnen, Rundtürme; wo die Straße hindurchgeht, bleibt ein Tor
        if (walled) {
        const n = 30; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 6.2832 * R / n + 0.1; if (c.road(x, z, 2.7)) { K.at(x, c.y(x, z), z, Math.PI / 2 - a, () => { for (const s of [-1, 1]) K.box(WL, 1.1, 5.2, 1.7, s * 2.7, -0.4, 0); K.box(WL, 6.4, 1.7, 1.6, 0, 3.4, 0); K.gable(RF, WL, 6.4, 1.6, 5.1, 1.3); for (const s of [-1, 0, 1]) K.win(0.35, 0.55, 1.66, s * 1.5, 3.9, 0); }); i++; continue; }
            K.at(x, c.y(x, z), z, Math.PI / 2 - a, () => { if (S.alt === 'palisade') { for (let k = 0; k < 6; k++) { const q = (k - 2.5) * w / 6; K.cyl(k % 2 ? WL : 0x8a6238, 0.2, 0.2, 3.5 + (k % 3) * 0.12, q, -1.4, 0, 6); K.cyl(0xd9c08a, 0.2, 0.02, 0.35, q, 2.1 + (k % 3) * 0.12, 0, 6); } K.box(0x5a3f28, w, 0.14, 0.2, 0, 1.2, -0.2); return; } K.box(WL, w, 3.6, 0.6, 0, -1.6, 0); for (let k = 0; k < 3; k++) K.box(WL, w / 6, 0.35, 0.6, (k - 1) * w / 3, 2.0, 0); K.box(0xf2f5fa, w, 0.07, 0.62, 0, 2.0, 0); }); if (i % 6 === 2) K.at(x, c.y(x, z), z, 0, () => { K.cyl(WL, 1.15, 1.05, 5.4, 0, -1.4, 0, 12); K.cyl(RF, 1.4, 0.04, 1.9, 0, 4.0, 0, 12); K.cyl(0xf2f5fa, 0.8, 0.03, 1.1, 0, 4.84, 0, 12); }); }
        }
        if (A === 'burg') c.one(8, 14, 4.2, () => castle(K));
        else if (A === 'west') { c.one(8, 13, 3.3, (...p) => MARKS.saloon[1](K, c, p, S)); c.one(11, 23, 2, (...p) => MARKS.wasserturm[1](K, c, p, S)); }
        else if (A === 'plaza') c.one(8, 13, 3.9, (...p) => MARKS.arkaden[1](K, c, p, S));
        // Rathaus mit Uhrturm
        else if (A !== 'holz' && A !== 'palisade') c.one(7.5, 11, 3.6, () => { const w0 = S.walls[0]; K.house(3.8, 3, 3, w0, RF, { rh: 3.8 * S.pitch }); K.box(w0, 1.3, 7.4, 1.3, 0, 0, 1.3); for (const [x, z, r] of [[0, 1.97, 0], [0.67, 1.3, 1.57], [-0.67, 1.3, -1.57]]) K.put('lit', new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16).rotateX(Math.PI / 2).rotateY(r).translate(x, 6.4, z)); K.cyl(0x5d8c7c, 1.0, 0.05, 2.6, 0, 7.4, 1.3, 8); });
        c.church(0xd8cdb6, RF, 1); c.marks(A === 'west' || A === 'plaza' ? 0 : 1);
        // enge Gassen: schmale Häuser dicht an dicht, je Gebiet anders hoch
        const one = (i, w, d) => (A === 'west' ? westHouse(K, w + 0.5, d, S.walls[i % S.walls.length], S.roofs[i % S.roofs.length], i) : c.home(i, w, A === 'reihe' ? d + 1.2 : d, A === 'plaza' || A === 'burg' ? 1 + i % 2 : A === 'holz' ? 2 : 2 + (i % 3 ? 1 : 0), { bay: 0.62, ww: 0.26 })), q = A === 'west' || A === 'reihe' || A === 'burg' ? 2.0 : 1.75, out = walled ? R - 2.4 : R;
        c.ring(9, 7, 10, q, (i) => one(i, 1.5 + (i % 3) * 0.25, 2.2)); c.ring(16, 12, out, q, (i) => one(i * 2 + 3, 1.5 + (i % 3) * 0.22, 2.1)); c.ring(18, 17, out, q, (i) => one(i * 3 + 1, 1.45 + (i % 4) * 0.2, 2.1));
    },
    hof(K, c) {
        // Kapelle mit Zwiebelhaube
        const S = K.S; if (S.church !== 'zwiebel' && S !== TOWN_STYLE.alpen) c.church(0xf6f1e6, S.roofs[0]); else c.one(7.5, 12, 2.6, () => { K.house(2.1, 3.4, 1, 0xf6f1e6, 0x6b4a3a, { fh: 1.8, wh: 0.9, bay: 1.0, rh: 1.4 }); K.box(0xf6f1e6, 1.2, 4.6, 1.2, 0, 0, 2.0); K.put('solid', new THREE.LatheGeometry([[0.72, 0], [0.55, 0.25], [0.74, 0.7], [0.5, 1.15], [0.12, 1.5], [0.05, 2.1]].map(p => new THREE.Vector2(...p)), 12).translate(0, 4.6, 2.0), 0x4f7f6a); });
        // Höfe: Wohnhaus, großer Stadel, Silo, Ballen, Zaun
        c.marks(1); c.ring(4, 14, 25, 6, (i) => {
            K.at(-2.6, 0, 0, 0, () => c.chalet(K, i)); if (HOF[S.hof]) K.at(2.4, 0, -0.6, 0, () => HOF[S.hof](K, c.rnd));
            else K.at(2.4, 0, -0.6, 0, () => { K.box(0x8f9298, 3.7, 3, 4.9, 0, -2.6, 0); K.box(0x6b4528, 3.6, 2.3, 4.8, 0, 0.4, 0); K.box(0x3f2a1a, 1.7, 1.8, 0.1, 0, 0.4, 2.42); for (const s of [-1, 1]) K.box(0xe9e2d2, 0.09, 1.8, 0.14, s * 0.85, 0.4, 2.43); K.gable(0x5a3d28, 0x6b4528, 3.6, 4.8, 2.7, 1.6, 0.4); });
            if (S.hof === 'lama' || S.hof === 'stroh') return;
            K.cyl(0xc9ced4, 0.75, 0.75, 4.2, 5.1, 0, -1.6, 14); K.put('solid', new THREE.SphereGeometry(0.76, 14, 6, 0, 6.2832, 0, 1.57).translate(5.1, 4.2, -1.6), 0xf2f5fa);
            for (let k = 0; k < 5; k++) K.put('solid', new THREE.CylinderGeometry(0.4, 0.4, 0.75, 12).rotateZ(Math.PI / 2).translate(-1.1 + (k % 3) * 0.85, 0.4 + (k > 2 ? 0.72 : 0), 2.9 + (k > 2 ? 0 : 0)), k % 2 ? 0xe9eef2 : 0xd9c27a);
            for (let k = 0; k < 9; k++) { K.box(0x6d5136, 0.09, 0.75, 0.09, -4.8 + k * 1.2, 0, 4.4); if (k < 8) for (const y of [0.3, 0.55]) K.box(0x7d5f40, 1.2, 0.06, 0.05, -4.2 + k * 1.2, y, 4.4); }
        });
        c.ring(4, 8, 24, 2.4, (i) => c.chalet(K, i + 1)); c.ring(4, 8, 25, 2.2, (i) => c.home(i, 2.4, 2.3, 1 + i % 2));
        // Feuerwehrhaus, Pferdekoppel, Dorflinde
        c.one(9, 22, 2.8, () => { K.house(3.4, 2.6, 1, 0xf6f1e6, 0x6b4a3a, { fh: 1.7, bay: 1.7, rh: 1.1 }); for (const s of [-0.85, 0.85]) K.box(0xb03a2c, 1.2, 1.3, 0.08, s, 0, 1.32); K.box(0xf6f1e6, 0.7, 4.2, 0.7, 1.9, 0, -0.6); K.cyl(0x6b4a3a, 0.6, 0.03, 0.7, 1.9, 4.2, -0.6, 4); });
        c.one(12, 26, 4.2, () => { for (let k = 0; k < 14; k++) { const a = k * 0.4488, x = Math.cos(a) * 3.7, z = Math.sin(a) * 3.7; K.box(0x6d5136, 0.09, 0.85, 0.09, x, -0.1, z); K.at(Math.cos(a + 0.224) * 3.65, 0, Math.sin(a + 0.224) * 3.65, Math.PI / 2 - a - 0.224, () => { for (const y of [0.3, 0.6]) K.box(0x7d5f40, 1.65, 0.06, 0.05, 0, y, 0); }); } for (let k = 0; k < 3; k++) K.at(Math.cos(k * 2.1) * 1.5, 0, Math.sin(k * 2.1) * 1.5, k * 1.4, () => { const h = [0x6e4428, 0x3a2a20, 0xcdbfa8][k]; K.box(h, 0.36, 0.42, 1.05, 0, 0.55, 0); K.box(h, 0.2, 0.62, 0.26, 0, 0.85, 0.55); K.box(h, 0.19, 0.22, 0.5, 0, 1.3, 0.75); for (const x of [-0.12, 0.12]) for (const z of [-0.42, 0.42]) K.box(h, 0.1, 0.6, 0.1, x, 0, z); }); });
    },
    uni(K, c) {
        c.pave(0xcfd3d8, 15); c.church(0xf4f1ea, K.S.roofs[0]); c.marks(1);
        const SW = K.S.walls, SR = K.S.roofs, ACC = [SR[0], SW[1], 0x2fa6a0, SW[0], SR[SR.length - 1]], slab = (w, d, fl, col) => { const h = fl * 0.92; K.box(0x8d9096, w, 3, d, 0, -3, 0); K.box(0xe9ecef, w, h + 0.2, d, 0, 0, 0); for (let f = 0; f < fl; f++) { const m = Math.max(2, Math.round(w / 1.05)); for (const s of [-1, 1]) for (let i = 0; i < m; i++) K.win(w / m - 0.16, 0.5, 0.05, (i + 0.5) * w / m - w / 2, 0.3 + f * 0.92, s * d / 2); K.box(col, w + 0.05, 0.1, d + 0.05, 0, 0.12 + f * 0.92, 0); } K.box(col, 0.6, h + 0.9, d * 0.5, w / 2, 0, 0); K.box(0xf2f5fa, w + 0.15, 0.14, d + 0.15, 0, h + 0.2, 0); };
        // Hauptgebäude: Scheibe mit rundem Hörsaal; zwei Wohntürme; Sportplatz mit Flutlicht
        c.one(11, 17, 5, () => { slab(6.4, 2.2, 5, 0x2fa6a0); K.cyl(0xf4f6f8, 2.2, 2.5, 1.7, -0.6, 0, 3.2, 28); K.cyl(0xf2f5fa, 2.6, 2.6, 0.12, -0.6, 1.7, 3.2, 28); for (let i = 0; i < 12; i++) K.at(-0.6, 0, 3.2, i * 0.5236, () => K.win(0.8, 0.75, 0.05, 0, 0.45, 2.33)); });
        { const T = K.S.hoch || [6, 5]; c.ring(T.length, 10, 21, 2.9, (i) => slab(2.6, 2.6, T[i % T.length], ACC[i])); }
        c.one(15, 25, 5.4, () => { K.box(0x2f8f5f, 8.4, 0.12, 5.2, 0, 0.02, 0); for (const [w, d, x, z] of [[8, 0.09, 0, 2.4], [8, 0.09, 0, -2.4], [0.09, 4.8, 4, 0], [0.09, 4.8, -4, 0], [0.09, 4.8, 0, 0]]) K.box(0xffffff, w, 0.03, d, x, 0.13, z); for (const x of [-4.4, 4.4]) for (const z of [-2.9, 2.9]) { K.cyl(0x9aa2ab, 0.07, 0.05, 4.6, x, 0, z, 6); K.put('lit', new THREE.BoxGeometry(0.8, 0.4, 0.12).rotateY(Math.atan2(-x, -z)).translate(x, 4.7, z)); } });
        c.ring(4, 8.5, 25, 3.6, (i) => slab(4.4, 1.9, 3 + i % 3, ACC[(i + 2) % 5]));
        // Bibliothek als Würfel mit Glasfuge, bunte Wand mit Rampen
        c.one(9, 24, 3.2, () => { K.box(0x8d9096, 4.2, 2.4, 4.2, 0, -2.4, 0); K.box(0xb7a58c, 4, 1.5, 4, 0, 0, 0); K.win(3.8, 0.7, 3.8, 0, 1.5, 0); K.box(0xb7a58c, 4.6, 1.6, 4.6, 0, 2.2, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.win(0.18, 1.1, 0.05, -1.9 + i * 0.76, 2.45, s * 2.31); K.box(0xf2f5fa, 4.4, 0.12, 4.4, 0, 3.8, 0); });
        c.one(9, 25, 2.8, () => { for (let k = 0; k < 6; k++) K.box(ACC[k % 5], 0.75, 1.5, 0.16, -1.9 + k * 0.76, 0, -1.6); K.box(0xc3c8cf, 4.6, 0.08, 3.0, 0, 0, 0); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box(0xaab0b8, 0.3, 0.12 + k * k * 0.09, 2.2, s * (1.1 + k * 0.3), 0.06, 0.2); for (let k = 0; k < 4; k++) c.man(-0.6 + k * 0.5, 0.1, 0.8 - k * 0.4, k); });
        c.ring(6, 9, 25, 2.2, (i) => c.home(i, 2.4, 2.2, 2)); c.ring(3, 8, 24, 2.2, (i) => { K.box(ACC[i], 2.4, 1.05, 1.1, 0, 0, 0); K.box(ACC[(i + 3) % 5], 2.4, 1.05, 1.1, 0.5, 1.05, 0.1); K.win(1.6, 0.6, 1.16, 0, 0.25, 0); K.win(1.6, 0.6, 1.16, 0.5, 1.3, 0.1); K.box(0xf2f5fa, 2.4, 0.08, 1.1, 0.5, 2.1, 0.1); });
    }
};

/**
 * @param o.towns  [{ name, kind, big, x, z, seed, y }]  y = Höhe des Platzes
 *   form = Grundriss: 0 rund um den Platz · 1 Straßendorf in Zeilen · 2 rechtwinklige Blöcke
 * @param o.levelId Baustil · o.axis  Richtung der Talstraße
 * @param o.cut(hit)  Bäume fällen · o.onRoad(x, z, r)  liegt dort eine Straße?
 */
export function createTowns({ towns, heightAt, cut, onRoad, levelId, axis = 0 }) {
    const S = TOWN_STYLE[levelId] || TOWN_STYLE._default, ax = Math.cos(axis), az = Math.sin(axis);
    const group = new THREE.Group(), vc = dayGlow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 0.42), lampMat = new THREE.MeshBasicMaterial({ color: 0x8c8674 }), rope = new THREE.LineBasicMaterial({ color: 0x3a3d44 }), out = [];
    const lit = new THREE.MeshStandardMaterial({ color: 0x53667a, roughness: 0.25, emissive: 0xffc56a, emissiveIntensity: 0 }), pane = new THREE.MeshStandardMaterial({ color: 0x46586a, roughness: 0.22, metalness: 0.2 });
    // Wohnhaus im Stil des Gebiets als Vorlage (Höfe im Bauerndorf)
    const protos = [buildChalet('small', 5), buildChalet('small', 12)].map(p => { const l = []; p.group.updateMatrixWorld(true); p.group.traverse(m => { if (m.isMesh) l.push({ mat: m.material, geo: m.geometry.clone().applyMatrix4(m.matrixWorld), cast: m.castShadow }); }); return l; });
    const envelope = new THREE.LatheGeometry([[0.02, 0], [0.55, 0.05], [0.7, 0.5], [1.7, 1.9], [2.35, 3.4], [2.45, 4.6], [2.05, 5.8], [1.1, 6.6], [0.01, 6.85]].map(p => new THREE.Vector2(...p)), 20).toNonIndexed();
    { const p = envelope.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, k = Math.floor((Math.atan2(x, z) / 6.2832 + 1) * 10) % 2 ? 1 : 0.72; a.fill(k, i * 3, i * 3 + 9); } envelope.setAttribute('color', new THREE.BufferAttribute(a, 3)); envelope.computeVertexNormals(); }
    const basket = mergeGeometries([paint(new THREE.BoxGeometry(0.8, 0.6, 0.8).translate(0, -1.3, 0), 0x7a5232), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => paint(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4).translate(x * 0.38, -0.5, z * 0.38), 0x3a3d44))]);
    const folk = [];
    const buildTown = (t, ti) => {
        let sd = (t.seed * 7919 + 17) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
        const R = 25, form = t.kind === 'alt' && (S.alt === 'west' || S.alt === 'reihe') ? 1 : t.kind === 'alt' ? (S.alt === 'wall' || S.alt === 'palisade' ? 0 : 2) : t.form || 0, K = townKit(rnd, S), put = [], bin = new Map(), H = (x, z) => heightAt(t.x + x, t.z + z) ?? t.y; cut((x, z) => (x - t.x) ** 2 + (z - t.z) ** 2 < (R + 4) ** 2);
        /** Bauplatz in Ortskoordinaten: frei von Straße und Nachbarn, nicht zu schief. */
        const spot = (r0, r1, r, tries = 260) => {
            for (let k = 0; k < tries; k++) {
                const a = rnd() * 6.2832; let q = r0 + rnd() * Math.min(1, (k + 30) / 120) * (r1 - r0), x = Math.cos(a) * q, z = Math.sin(a) * q, yaw = Math.atan2(-x, -z);
                if (form) {                                       // u = entlang der Talstraße, v = quer dazu
                    let u = x * ax + z * az, v = z * ax - x * az; if (form === 1) { const s = v < 0 ? -1 : 1, i = Math.floor(rnd() * 4); v = s * ([4.6, 10.2, 15.8, 21.4][i] + r * 0.5); u = (rnd() * 2 - 1) * r1; yaw = Math.atan2(s * az, -s * ax); } else { u = Math.round(u / 1.3) * 1.3; v = Math.round(v / 1.3) * 1.3; const h = Math.round((yaw + axis) / 1.5708) * 1.5708; yaw = h - axis; }
                    x = u * ax - v * az; z = u * az + v * ax; q = Math.hypot(x, z); if (q > r1 + 1 || q < r0 * 0.8) continue;
                }
                if (q < 7.4 + r * 0.75) continue; if (put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + r)) continue;
                if (onRoad(t.x + x, t.z + z, r * 0.82 + 1.9)) continue; let lo = 1e9, hi = -1e9; for (let i = 0; i < 6; i++) { const h = H(x + Math.cos(i * 1.047) * r * 0.7, z + Math.sin(i * 1.047) * r * 0.7); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > 0.9 + r * 0.3) continue;
                put.push([x, z, r]); return { x, z, y: lo + (hi - lo) * 0.4, yaw };
            } return null;
        };
        const c = { R, rnd, y: H, road: (x, z, r) => onRoad(t.x + x, t.z + z, r), fx: (o) => attachFx(group, { ...o, at: [o.at[0] + t.x, o.at[1], o.at[2] + t.z] }),
            one: (r0, r1, r, fn) => { const s = spot(r0, r1, r); if (s) K.at(s.x, s.y, s.z, s.yaw, () => fn(s.x, s.y, s.z, s.yaw)); return !!s; },
            ring: (n, r0, r1, r, fn) => { n = Math.round(n * (0.85 + 0.2 * (t.big || 1))); for (let i = 0; i < n; i++) { const s = spot(r0, r1, r, 120); if (s) K.at(s.x, s.y, s.z, s.yaw + (rnd() - 0.5) * (form ? 0.05 : 0.3), () => { c.pos = s; fn(i); }); } },
            chalet: (_, i) => { const m = new THREE.Matrix4(); K.put('pane', new THREE.BoxGeometry(0.01, 0.01, 0.01)); m.copy(K.frame()).premultiply(new THREE.Matrix4().makeTranslation(t.x, 0, t.z)); for (const q of protos[i % 2]) (bin.get(q.mat) || bin.set(q.mat, { l: [], cast: q.cast }).get(q.mat)).l.push(q.geo.clone().applyMatrix4(m)); } };
        /** Wohnhaus des Gebiets, Wahrzeichen (je Ort ein anderes). */
        c.home = (i, w, d, fl, o) => K.house(w, d, fl, S.walls[i % S.walls.length], S.roofs[(i * 2 + 1) % S.roofs.length], o);
        c.marks = (n) => { for (let k = 0; k < n; k++) { const [r, fn] = MARKS[S.marks[(ti + k) % S.marks.length]]; c.one(8, 23, r, (...p) => fn(K, c, p, S)); } };
        /** Figur, stehend. */
        c.man = (x, y, z, k) => { const cs = [0xc94f3d, 0x3f7fb5, 0xe0a63a, 0x3f7a55, 0x8b5fbf, 0xe8eef6]; K.box(0x2b3240, 0.17, 0.3, 0.14, x, y, z, k); K.box(cs[Math.floor(rnd() * 6)], 0.26, 0.34, 0.18, x, y + 0.3, z, k); K.put('solid', new THREE.SphereGeometry(0.09, 6, 5).translate(x, y + 0.75, z), 0xe7bd9c); K.cyl(cs[Math.floor(rnd() * 6)], 0.1, 0.06, 0.1, x, y + 0.79, z, 6); };
        /** Kirche: Langhaus, Chor, Turm mit spitzem Helm, erleuchtete Fenster. */
        c.church = (wall, roof, grand = 0) => c.one(9, 22, grand ? 3.6 : 3.1, () => {
            if (CHURCH[S.church]) { CHURCH[S.church](K, S); return; } if (S.churchCol) [wall, roof] = S.churchCol;
            const w = grand ? 2.7 : 2.2, d = grand ? 5.2 : 4, h = grand ? 3 : 2.2; K.box(0x9a9da4, w + 0.2, 2.6, d + 0.2, 0, -2.5, 0); K.box(wall, w, h, d, 0, 0, 0); K.gable(roof, wall, w, d, h, w * 0.75, 0.2); K.cyl(wall, w * 0.42, w * 0.42, h * 0.85, 0, 0, -d / 2, 10); K.cyl(roof, w * 0.5, 0.04, 0.9, 0, h * 0.85, -d / 2, 10);
            for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { K.win(0.05, h * 0.5, 0.3, s * w / 2, h * 0.28, -d / 2 + (k + 0.7) * d / 4.6); K.box(wall, 0.24, h * 0.8, 0.24, s * (w / 2 + 0.1), 0, -d / 2 + (k + 0.2) * d / 4.6); }
            for (const x of grand ? [-0.95, 0.95] : [0]) { const H = grand ? 5.6 : 4.8; K.box(wall, 1.15, H, 1.15, x, 0, d / 2 + 0.3); for (const s of [-1, 1]) { K.win(0.3, 0.6, 0.05, x, H - 1, d / 2 + 0.3 + s * 0.58); K.win(0.05, 0.6, 0.3, x + s * 0.58, H - 1, d / 2 + 0.3); } K.cyl(roof, 0.86, 0.02, 2.4, x, H, d / 2 + 0.3, 4 + (grand ? 4 : 0)); K.cyl(0xf2f5fa, 0.5, 0.02, 1.4, x, H + 1.02, d / 2 + 0.3, 4 + (grand ? 4 : 0)); K.box(0xd4af37, 0.05, 0.5, 0.05, x, H + 2.35, d / 2 + 0.3); K.box(0xd4af37, 0.26, 0.05, 0.05, x, H + 2.6, d / 2 + 0.3); }
            K.box(0x4a3524, 0.6, 1.0, 0.06, 0, 0, d / 2 + (grand ? 0.03 : 0.9)); for (let k = 0; k < 7; k++) K.box(0x8d9096, 0.2, 0.36 + (k % 3) * 0.1, 0.08, w / 2 + 1.0 + (k % 2) * 0.5, -0.05, -d / 2 + k * 0.6);
        });
        /** Pflaster rund um den Platz, dem Boden nach. */
        c.pave = (col, r1) => { const g = new THREE.RingGeometry(3, r1, 40, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)) + 0.1); K.put('solid', g, col); };
        c.trees = (n) => { for (let i = 0; i < n; i++) c.one(7, 28, 0.9, () => { const k = 0.8 + rnd() * 0.5; K.cyl(0x5a4634, 0.08, 0.06, 0.8 * k, 0, 0, 0, 5); const b = S.slim ? 0.34 : 0.6; K.cyl(S.tree, b * k, 0.04, (S.slim ? 3 : 2.1) * k, 0, 0.6 * k, 0, 7); if (!S.slim) K.cyl(0xeef3f7, 0.33 * k, 0.03, 1.15 * k, 0, 1.62 * k, 0, 7); }); };
        (BUILD[t.kind] || BUILD.hof)(K, c); if (t.kind !== 'alt') c.trees(14);
        // Platz mit Laternen und Brunnen
        const heads = []; for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, x = Math.cos(a) * 7.7, z = Math.sin(a) * 7.7; if (c.road(x, z, 2.2)) continue; const y = H(x, z); K.cyl(0x2b2f36, 0.06, 0.04, 2.4, x, y - 0.1, z, 6); heads.push(new THREE.SphereGeometry(0.17, 8, 6).translate(t.x + x, y + 2.4, t.z + z)); }
        // Mitte des Kreisels: in jedem Ort etwas anderes
        K.cyl(0xe9edf2, 2.0, 1.9, 0.16, 0, t.y - 0.02, 0, 20);
        K.at(0, t.y, 0, 0.4, () => {
            if (t.kind === 'hof' || t.kind === 'alt') CENTRE[S.centre](K, c, S);
            else if (t.kind === 'werk') { K.cyl(0x8d877c, 1.3, 1.2, 0.35, 0, 0, 0, 14); K.box(0x5b626c, 1.5, 0.75, 1.0, 0, 0.75, 0); K.box(0x4a5059, 1.65, 0.1, 1.12, 0, 1.46, 0); K.put('solid', new THREE.SphereGeometry(0.6, 9, 5, 0, 6.2832, 0, 1.4).scale(1.15, 0.6, 0.75).translate(0, 1.45, 0), 0x2b2622); for (const x of [-0.45, 0.45]) for (const z of [-0.5, 0.5]) K.put('solid', new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12).rotateX(Math.PI / 2).translate(x, 0.58, z), 0x23262b); }
            else if (t.kind === 'uni') { for (let k = 0; k < 3; k++) K.put('solid', new THREE.TorusGeometry(1.0 - k * 0.12, 0.09, 8, 28).rotateY(k * 1.05).rotateX(k * 0.7).translate(0, 1.35, 0), [0xe2574c, 0xf0b429, 0x2fa6a0][k]); K.cyl(0x8d9096, 0.6, 0.5, 0.35, 0, 0, 0, 12); }
            else { K.cyl(0xb9bdc4, 1.25, 1.25, 0.45, 0, 0, 0, 18); K.cyl(0x8fd0e6, 1.1, 1.1, 0.04, 0, 0.43, 0, 18); K.cyl(0xb9bdc4, 0.16, 0.1, 1.5, 0, 0, 0, 8); K.cyl(0xb9bdc4, 0.1, 0.55, 0.16, 0, 1.4, 0, 12); K.cyl(0xe4f3fa, 0.5, 0.5, 0.03, 0, 1.55, 0, 12); for (let k = 0; k < 8; k++) K.cyl(0xdff1fa, 0.02, 0.06, 0.8, Math.cos(k * 0.785) * 0.52, 0.72, Math.sin(k * 0.785) * 0.52, 4); }
        });
        // Rund um den Platz: Christbaum, Marktbuden, Leute – wo weder Straße noch Haus ist
        { const y0 = (x, z) => H(x, z) + 0.02; let tree = 0, st = 0; for (let k = 0; k < 16; k++) { const a = k * 0.3927 + 0.15, x = Math.cos(a) * 9.1, z = Math.sin(a) * 9.1; if (c.road(x, z, 3.1) || put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] * 0.75 + 1.1)) continue; put.push([x, z, 1.2, 1]);
            if (!tree) { tree = 1; K.at(x, y0(x, z), z, 0, () => { K.cyl(0x5a4634, 0.14, 0.1, 0.8, 0, -0.1, 0, 6); for (let q = 0; q < 6; q++) { K.cyl(0x2c5a40, 1.35 - q * 0.21, 0.2 - q * 0.02, 0.95, 0, 0.5 + q * 0.62, 0, 10); for (let n = 0; n < 7 - q; n++) { const b = n / (7 - q) * 6.2832 + q, rr = 1.32 - q * 0.2; K.put('lit', new THREE.SphereGeometry(0.075, 5, 4).translate(Math.cos(b) * rr, 0.56 + q * 0.62, Math.sin(b) * rr)); } } K.put('lit', new THREE.OctahedronGeometry(0.24).translate(0, 4.95, 0)); }); continue; }
            const kind = st++; K.at(x, y0(x, z), z, Math.atan2(-x, -z), () => { if (kind % 3 < 2) { const col = [0xb03a2c, 0x2f6b46, 0x35608a][kind % 3 + (kind > 3 ? 1 : 0)]; K.box(0x7a5839, 1.5, 0.75, 1.0, 0, -0.1, 0); for (const s of [-0.7, 0.7]) K.box(0x5a3f28, 0.08, 1.6, 0.08, s, 0, 0.45); K.box(0x6b4b30, 1.5, 1.6, 0.06, 0, 0, -0.5); K.put('lit', new THREE.BoxGeometry(1.3, 0.07, 0.07).translate(0, 1.45, 0.42)); K.gable(col, 0x7a5839, 1.5, 1.2, 1.6, 0.5, 0.18); for (let q = 0; q < 3; q++) c.man(-0.45 + q * 0.45, 0, 0.95 + (q % 2) * 0.25, q); } else { K.box(0x5a3f28, 1.2, 0.07, 0.34, 0, 0.34, 0); K.box(0x5a3f28, 1.2, 0.3, 0.06, 0, 0.45, -0.17); for (const s of [-0.5, 0.5]) K.box(0x2b2f36, 0.07, 0.36, 0.32, s, 0, 0); c.man(0.3, 0.12, 0.05, 0); c.man(1.0, 0, 0.5, 1); } }); } }
        const walk = [];              // Wege der Spaziergänger (TownFolk3D.js)
        // Wege: jedes Haus hängt über einen geräumten Weg am Platz oder am Nachbarn; daran Laternen, Autos, Schneemänner, Holzstöße
        if (t.kind !== 'alt') {
            const done = [[0, 0, 7]], todo = put.filter(o => o[2] >= 1.5 && !o[3]).sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])), way = []; const clear = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = a[2] * 0.8; s < L - b[2] * 0.8; s += 0.7) { const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L; if (put.some(o => o !== a && o !== b && o[2] >= 1.5 && !o[3] && Math.hypot(o[0] - x, o[1] - z) < o[2] * 0.72 + 0.4)) return false; } return true; };
            for (const o of todo) { let b = null; for (const q of done) { const d = Math.hypot(q[0] - o[0], q[1] - o[1]) - q[2]; if ((!b || d < b.d) && clear(o, q)) b = { d, q }; } done.push(o); if (b) way.push([o, b.q]); }
            const P = [], I = []; for (const [a, b] of way) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), s0 = a[2] * 0.62, s1 = L - (b[2] === 7 ? 6.6 : b[2] * 0.62), n = Math.max(2, Math.ceil((s1 - s0) / 0.8)), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, bend = (rnd() - 0.5) * Math.min(1.6, L * 0.14); if (s1 - s0 < 0.6) continue; const trail = []; walk.push({ p: trail, door: true });
                for (let i = 0; i <= n; i++) { const u = i / n, s = s0 + (s1 - s0) * u, w = Math.sin(u * Math.PI) * bend, x = a[0] + (b[0] - a[0]) * s / L + nx * w, z = a[1] + (b[1] - a[1]) * s / L + nz * w; trail.push([t.x + x, H(x, z) + 0.1, t.z + z]); for (const q of [0.55, -0.55]) P.push(x + nx * q, H(x + nx * q, z + nz * q) + 0.09, z + nz * q); if (i) { const v = P.length / 3; I.push(v - 4, v - 2, v - 3, v - 3, v - 2, v - 1); }
                    if (i === Math.round(n * 0.6) && L > 9) { const lx = x + nx * 0.95, lz = z + nz * 0.95; if (!c.road(lx, lz, 2.2)) { const y = H(lx, lz); K.cyl(0x2b2f36, 0.05, 0.035, 1.9, lx, y - 0.1, lz, 5); heads.push(new THREE.SphereGeometry(0.14, 7, 5).translate(t.x + lx, y + 1.85, t.z + lz)); } } } }
            if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); K.put('solid', g, t.kind === 'uni' ? 0xb4b9c0 : 0xc9c2b6); }
            const CC = [0xb03a2c, 0x35608a, 0xd9dde2, 0x3f6a4a, 0xd9a441, 0x2f343c];
            for (const o of todo) { const y = (x, z) => H(x, z), f = Math.atan2(-o[0], -o[1]); for (let k = 0; k < 3; k++) { const a = f + (k === 0 ? 1.25 : k === 1 ? -1.3 : 2.6) + (rnd() - 0.5) * 0.4, x = o[0] + Math.sin(a) * (o[2] + 0.7), z = o[1] + Math.cos(a) * (o[2] + 0.7); if (rnd() < 0.35 || c.road(x, z, 2.9) || walk.some(w => w.p.some(q => Math.hypot(q[0] - t.x - x, q[2] - t.z - z) < 1.75)) || put.some(q => q !== o && Math.hypot(q[0] - x, q[1] - z) < q[2] * 0.8 + 0.7)) continue; put.push([x, z, 0.7, 1]);
                K.at(x, y(x, z), z, a + 1.57, () => { const w = rnd(); if (w < 0.38) { const cc = CC[Math.floor(rnd() * 6)]; K.box(cc, 0.78, 0.34, 1.7, 0, 0.18, 0); K.box(0x24303c, 0.68, 0.3, 0.9, 0, 0.52, -0.1); K.box(rnd() < 0.5 ? 0xf2f5fa : cc, 0.7, 0.07, 0.86, 0, 0.82, -0.1); for (const s of [-1, 1]) for (const q of [-0.5, 0.5]) K.put('solid', new THREE.CylinderGeometry(0.17, 0.17, 0.1, 8).rotateZ(1.5708).translate(s * 0.38, 0.17, q), 0x1a1d21); } else if (w < 0.6) { for (const [r1, h1] of [[0.36, 0.28], [0.26, 0.76], [0.18, 1.12]]) K.put('solid', new THREE.SphereGeometry(r1, 9, 7).translate(0, h1, 0), 0xf7f9fc); K.cyl(0x23262b, 0.17, 0.17, 0.05, 0, 1.26, 0, 8); K.cyl(0x23262b, 0.11, 0.11, 0.2, 0, 1.3, 0, 8); K.put('solid', new THREE.ConeGeometry(0.04, 0.2, 5).rotateX(Math.PI / 2).translate(0, 1.12, 0.24), 0xe8792b); } else if (w < 0.82) { for (let q = 0; q < 9; q++) K.put('solid', new THREE.CylinderGeometry(0.11, 0.11, 0.8, 6).rotateX(Math.PI / 2).translate((q % 3 - 1) * 0.23, 0.12 + Math.floor(q / 3) * 0.2, 0), q % 2 ? 0x8a6a48 : 0x74563a); K.box(0xf2f5fa, 0.76, 0.08, 0.8, 0, 0.62, 0); } else { K.cyl(0x5a4634, 0.08, 0.06, 0.6, 0, 0, 0, 5); K.cyl(0x3d6650, 0.55, 0.04, 1.7, 0, 0.45, 0, 7); K.cyl(0xeef3f7, 0.3, 0.03, 0.95, 0, 1.22, 0, 7); } }); } }
        }
        // Dazu Bögen rund um den Platz, wo weder Straße noch Bude noch Haus im Weg ist
        for (const rr of t.kind === 'alt' ? [8.3, 10.4, 13.2] : [8.3]) { const M = 60, ok = (k) => { const a = k / M * 6.2832, x = Math.cos(a) * rr, z = Math.sin(a) * rr; return !c.road(x, z, 2.1) && !put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] * (o[3] ? 0.55 : 0.8) + 0.3); };
            let k = 0; while (k < M && ok(k)) k++; const k0 = k % M; for (let i = 0, run = []; i <= M; i++) { const j = (k0 + i) % M, a = j / M * 6.2832; if (i < M && ok(j)) run.push([t.x + Math.cos(a) * rr, H(Math.cos(a) * rr, Math.sin(a) * rr) + 0.11, t.z + Math.sin(a) * rr]); else { if (run.length > 4) walk.push({ p: run, door: false }); run = []; } } }
        // Altstadt und Studentenstadt haben Pflaster statt Wege: kurze freie Sichtlinien zwischen den Häusern
        if (t.kind === 'alt' || t.kind === 'uni') for (let k = 0, m = 0; k < 900 && m < 16; k++) { const a = rnd() * 6.2832, q = 7.6 + rnd() * 11, b = rnd() * 6.2832, L = 4.5 + rnd() * 8, x0 = Math.cos(a) * q, z0 = Math.sin(a) * q, p = [], n = Math.ceil(L / 0.7); let ok = true;
            for (let i = 0; i <= n && ok; i++) { const x = x0 + Math.cos(b) * L * i / n, z = z0 + Math.sin(b) * L * i / n; ok = Math.hypot(x, z) < (t.kind === 'uni' ? 14.6 : R - 3) && Math.hypot(x, z) > 7.4 && !c.road(x, z, 1.9) && !put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] * (o[3] ? 0.55 : 0.78) + 0.3); p.push([t.x + x, H(x, z) + 0.11, t.z + z]); }
            if (ok) { walk.push({ p, door: false }); m++; } }
        const people = makeFolk(walk, rnd); if (people) { group.add(people); folk.push(people); }
        for (const [mat, q] of bin) { const m = new THREE.Mesh(mergeGeometries(q.l, false), mat); m.castShadow = q.cast; m.receiveShadow = true; group.add(m); }
        for (const [k, mat] of [['solid', vc], ['lit', lit], ['pane', pane]]) if (K.bins[k].length) { const m = new THREE.Mesh(mergeGeometries(K.bins[k]), mat); m.position.set(t.x, 0, t.z); m.castShadow = k === 'solid'; m.receiveShadow = true; group.add(m); }
        if (heads.length) group.add(new THREE.Mesh(mergeGeometries(heads), lampMat));
    };
    towns.forEach((t, i) => {
        buildTown(t, i);
        const bx = t.x + 1.5, bz = t.z + 1.5, y = heightAt(bx, bz) ?? 0, cloth = new THREE.MeshStandardMaterial({ vertexColors: true, color: OPEN, roughness: 0.6, emissive: OPEN, emissiveIntensity: 0.1 });
        const b = new THREE.Group(), e = new THREE.Mesh(envelope, cloth), k = new THREE.Mesh(basket, vc); b.add(e, k); b.position.set(bx, y + 17, bz); b.userData.noLod = true; group.add(b);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, y, bz), new THREE.Vector3(bx, y + 15.4, bz)]), rope); group.add(line);
        const lb = makeLabel(); lb.sp.position.set(bx, y + 25, bz); lb.sp.userData.town = i; group.add(lb.sp);
        out.push({ t, b, cloth, line, lb, bx, bz, y, col: new THREE.Color(OPEN), set(v, side) { this.col.setHex(sideCol(side)); lb.set(t.name, v, side); } });
    });
    let dark = 0, last = null;
    group.userData = {
        towns: out, folk,
        setNight: (d) => { dark = d; lampMat.color.setHex(d > 0.25 ? 0xffe2a0 : 0x8c8674); lit.emissiveIntensity = Math.min(1, d * 1.5); },
        /** Stand der Regeln übernehmen (jede Sekunde). */
        sync: (view) => view.forEach((v, i) => out[i] && out[i].set(v.v, v.side)),
        /** Bis zum ersten Auftritt des Rivalen gibt es weder Ballons noch Schilder. */
        show: (on) => { for (const o of out) { o.b.visible = o.line.visible = on; o.on = on; } },
        update(t, cam, labels = true) {
            const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t; folkTime(t, dark); for (const m of folk) m.visible = cam.position.distanceTo(m.boundingSphere.center) * Math.tan(cam.fov * 0.00873) < 105;      // weiter weg nur noch Punkte
            out.forEach((o, i) => {
                const sx = Math.sin(t * 0.4 + i * 1.9) * 0.7, sz = Math.cos(t * 0.31 + i) * 0.7; o.b.position.set(o.bx + sx, o.y + 17 + Math.sin(t * 0.55 + i) * 0.35, o.bz + sz); o.b.rotation.y = t * 0.06 + i;
                const p = o.line.geometry.attributes.position; p.setXYZ(1, o.b.position.x, o.b.position.y - 1.6, o.b.position.z); p.needsUpdate = true;
                o.cloth.color.lerp(o.col, 1 - Math.exp(-dt * 1.5)); o.cloth.emissive.copy(o.cloth.color); o.cloth.emissiveIntensity = 0.42 + dark * 0.25;
                // Schild: am Bildschirm ungefähr gleich groß, ganz nah und jenseits von `NEAR` ausgeblendet
                const f = Math.tan(cam.fov * 0.00873) / 0.52, d = cam.position.distanceTo(o.lb.sp.position), k = d * 0.075 * f, z = d * f, full = Math.max(0, Math.min(1, (NEAR - z) / 25)), on = labels && o.on && d > 28;
                o.lb.sp.visible = on && full > 0.01; o.lb.sp.scale.set(k * 2.4, k * 0.7, 1); o.lb.sp.material.opacity = Math.min(full, (d - 28) / 25);
            });
        }
    };
    return group;
}
