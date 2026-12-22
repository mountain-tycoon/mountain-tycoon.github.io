// ============================================================
// SICHERUNG DER PISTEN (Dez. 2026): Fangnetze an Kurvenaußenseiten, Steilstücken und Abbrüchen sowie Aufprallpolster mit Werbung an
// Stützen, die auf oder dicht an einer Piste stehen. Alles im Gebiet zusammen sind höchstens DREI Netze (Fangnetz, Festes, Werbung) –
// `buildGuards` baut sie bei jeder Änderung neu, es ist nichts zu speichern. Die Verteilung ist fest (kein Zufall).
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const POST = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72 });
const ADS = [['ALMRAUSCH', '#0f766e'], ['GIPFELBRÄU', '#b45309'], ['KABINE 4', '#7c3aed'], ['FIRNWERK', '#1d4ed8'], ['SCHNEEFUNK TV', '#be123c'], ['VÖLKEL', '#15803d'], ['LANGSAM', '#f2c21a'], ['SICHER AM BERG', '#e9eef4']];
let _net = null, _ad = null;
/** Rautenmaschen mit Randseilen; die Breite der Textur entspricht 1,2 Einheiten. */
function netMat() {
    if (_net) return _net;
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(226,72,24,0.16)'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#e8481a'; x.lineWidth = 2.6;
    for (let i = -128; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); }
    x.fillStyle = '#c8280e'; x.fillRect(0, 0, 128, 7); x.fillRect(0, 121, 128, 7); x.fillStyle = '#ff7a2c'; x.fillRect(0, 60, 128, 5);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (_net = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 }));
}
function adMat() {
    if (_ad) return _ad;
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
    ADS.forEach(([n, bg], i) => {
        const y = i * 128, dark = i < 6; x.fillStyle = bg; x.fillRect(0, y, 512, 128); x.fillStyle = dark ? 'rgba(255,255,255,0.9)' : '#16202c'; x.fillRect(0, y + 8, 512, 5); x.fillRect(0, y + 115, 512, 5);
        let s = 78; do { x.font = `800 ${s}px "Arial Narrow", Arial, sans-serif`; s -= 3; } while (x.measureText(n).width > 460); x.fillText(n, 256, y + 67);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (_ad = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.75 }));
}

const NET_H = 1.15, tint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };

/** Mittellinie der Piste in Schritten von rund einer Kachel. */
function midline(path) {
    const out = []; for (let s = 0; s < path.length - 1; s++) { const a = path[s], b = path[s + 1], n = Math.max(1, Math.round(Math.hypot(b.gx - a.gx, b.gy - a.gy))); for (let k = s ? 1 : 0; k <= n; k++) out.push({ x: a.gx + (b.gx - a.gx) * k / n, y: a.gy + (b.gy - a.gy) * k / n }); }
    return out;
}

/** Wo gehören Netze hin? Liefert Züge aus Punkten (Rasterkoordinaten) an einer Pistenseite. */
export function planNets({ list, H, tile, blocked }) {
    const runs = [];
    for (const rt of list) {
        const m = midline(rt.path), N = m.length; if (N < 24) continue;
        const at = (i) => m[Math.max(0, Math.min(N - 1, i))], off = rt.w + 1.15, cand = [];
        for (const s of [-1, 1]) {
            const sc = new Float32Array(N), P = [];
            for (let i = 0; i < N; i++) {
                const a = at(i - 3), b = at(i + 3), l = Math.hypot(b.x - a.x, b.y - a.y) || 1, tx = (b.x - a.x) / l, ty = (b.y - a.y) / l, nx = -ty * s, ny = tx * s;
                const p = { gx: m[i].x + nx * off, gy: m[i].y + ny * off, tx, ty, nx, ny }; P.push(p);
                if (i < 7 || i > N - 9 || blocked(p.gx, p.gy, rt) || blocked(p.gx + nx * 1.5, p.gy + ny * 1.5, rt) || blocked(m[i].x, m[i].y, null)) { sc[i] = -9; continue; }
                // Drehung über zwölf Kacheln: positiv = diese Seite liegt außen
                const u = at(i - 6), v = at(i + 6), d1x = m[i].x - u.x, d1y = m[i].y - u.y, d2x = v.x - m[i].x, d2y = v.y - m[i].y, turn = Math.atan2(d1x * d2y - d1y * d2x, d1x * d2x + d1y * d2y);
                const grade = (H(a.x, a.y) - H(b.x, b.y)) / (l * tile), drop = (H(p.gx, p.gy) - H(p.gx + nx * 4, p.gy + ny * 4)) / (4 * tile);
                sc[i] = Math.max(0, -turn * s) * 1.5 + Math.max(0, drop - 0.12) * 1.5 + Math.max(0, grade - 0.28) * 0.9;
            }
            for (let i = 0; i < N; i++) {
                if (sc[i] < 0.42) continue;
                let e = i, q = 0; while (e < N && sc[e] > 0.24 && e - i < 26) q += sc[e++];
                // zu kurze Stücke nach vorn verlängern
                while (e < N && sc[e] >= 0 && e - i < 10) q += sc[e++];
                if (e - i >= 8) cand.push({ i, e, q: q / (e - i) + (e - i) * 0.004, pts: P.slice(i, e), s });
                i = e + 9;
            }
        }
        // die nötigsten zuerst, höchstens rund ein Viertel der Strecke
        cand.sort((a, b) => b.q - a.q); let left = Math.max(12, N * 0.26);
        for (const c of cand) { if (left <= 0) break; if (c.e - c.i > left + 8) { c.pts.length = Math.max(8, Math.round(left)); } left -= c.pts.length; runs.push(c.pts); }
    }
    return runs;
}

/**
 * @param o list: [{ path, w }] · masts: [{ x, y, z, r, dx, dz }] (Welt, dx/dz = bergauf) · H(gx, gy) = Höhe · toWorld(gx, gy) → Vector3 · tile · blocked(gx, gy, piste)
 * @returns { group, nets: [{ x0, x1, z0, z1, pts: [[x, z]] }] } – `nets` für das Kollisionsmodell
 */
export function buildGuards(o) {
    const group = new THREE.Group(), solid = [], ads = [], pos = [], uv = [], idx = [], nets = [];
    const adQuad = (pts, k) => {       // gewölbtes oder ebenes Feld: pts = [[unten, oben], …] von links nach rechts
        const p = [], t = [], v0 = 1 - (k + 0.97) / 8, v1 = 1 - (k + 0.03) / 8;
        for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], u0 = i / (pts.length - 1), u1 = (i + 1) / (pts.length - 1); p.push(...a, ...c, ...d, ...a, ...d, ...b); t.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals(); ads.push(g);
    };
    const put = (g, hex, x, y, z, ry = 0, rx = 0, rz = 0) => { const q = tint(g, hex); if (rz) q.rotateZ(rz); if (rx) q.rotateX(rx); if (ry) q.rotateY(ry); solid.push(q.translate(x, y, z)); };

    // ===== FANGNETZE =====
    const runs = planNets(o); let ai = 0;
    for (const r of runs) {
        const W = r.map((p) => o.toWorld(p.gx, p.gy).clone()), n = W.length, base = pos.length / 3; let s = 0;
        W.forEach((w, i) => {
            if (i) s += w.distanceTo(W[i - 1]);
            const p = r[i], post = i % 2 === 0 || i === n - 1, sag = post ? 0 : 0.07, end = i === 0 || i === n - 1 ? 0.12 : 0;
            pos.push(w.x, w.y - 0.05, w.z, w.x + p.nx * 0.05, w.y + NET_H - sag - end, w.z + p.ny * 0.05); uv.push(s / 1.2, 0, s / 1.2, 1);
            if (i) { const b = base + i * 2; idx.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); }
            if (post) { put(new THREE.CylinderGeometry(0.028, 0.034, NET_H + 0.55, 5), i % 4 ? 0xf4f6f8 : 0xd8301c, w.x, w.y + NET_H / 2 - 0.12, w.z); put(new THREE.SphereGeometry(0.05, 6, 4), 0xf2b21c, w.x, w.y + NET_H + 0.17, w.z); }
            if (i === 0 || i === n - 1) { const f = i ? 1 : -1; const g = new THREE.CylinderGeometry(0.014, 0.014, 1.75, 4).rotateX(f * 0.85); put(g, 0x2a3038, w.x + p.tx * f * 0.62, w.y + 0.52, w.z + p.ty * f * 0.62, Math.atan2(p.tx, p.ty)); }      // Abspannung
        });
        // ein Werbebanner je Zug, zur Piste hin, in der Mitte
        if (n >= 10) { const c = n >> 1, k = ai++ % 7, sd = r[0]; const cross = sd.tx * sd.ny - sd.ty * sd.nx, L = [c - 2, c - 1, c, c + 1, c + 2].map((i) => { const w = W[i], p = r[i]; return [[w.x - p.nx * 0.05, w.y + 0.22, w.z - p.ny * 0.05], [w.x - p.nx * 0.02, w.y + 0.98, w.z - p.ny * 0.02]]; }); adQuad(cross > 0 ? L.reverse() : L, k); }
        const xs = W.map((w) => w.x), zs = W.map((w) => w.z); nets.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), pts: W.map((w) => [w.x, w.z]) });
    }
    if (idx.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, netMat()); m.renderOrder = 2; m.receiveShadow = true; group.add(m);
    }

    // ===== POLSTER AN STÜTZEN =====
    const COL = [0x1f57b8, 0xd22f22, 0xf0a818];
    o.masts.forEach((m, i) => {
        const R = m.r + 0.3, H0 = 1.75, col = COL[i % 3], ry = Math.atan2(m.dx, m.dz);
        // acht senkrechte Schaumstoffwülste, mit Gurten zusammengehalten
        const g = new THREE.CylinderGeometry(R, R * 1.03, H0 + 0.5, 32, 6), p = g.attributes.position;
        for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), r = Math.hypot(x, z); if (r < 0.01) continue; const a = Math.atan2(z, x), f = (0.93 + 0.1 * Math.sqrt(Math.abs(Math.cos(a * 4)))) * (Math.abs(y) > H0 / 2 + 0.2 ? 0.93 : 1); p.setXYZ(k, x * f, y, z * f); }
        g.computeVertexNormals(); put(g, col, m.x, m.y + H0 / 2 - 0.25, m.z, ry);
        for (const y of [0.3, H0 - 0.28]) put(new THREE.CylinderGeometry(R * 1.035, R * 1.035, 0.08, 24, 1, true), 0x20262d, m.x, m.y + y, m.z);
        put(new THREE.CylinderGeometry(R * 0.72, R * 1.0, 0.1, 18), 0xf7fafd, m.x, m.y + H0 + 0.04, m.z); put(new THREE.SphereGeometry(R * 1.35, 14, 6).scale(1, 0.2, 1), 0xf4f8fc, m.x, m.y - 0.02, m.z);
        // „Poster“ auf der Berg- und der Talseite
        for (const sd of [0, Math.PI]) { const L = []; for (let k = 0; k <= 6; k++) { const a = ry + sd + (k / 6 - 0.5) * 1.7, rr = R * 1.05; L.push([[m.x + Math.sin(a) * rr, m.y + 0.62, m.z + Math.cos(a) * rr], [m.x + Math.sin(a) * rr, m.y + 1.18, m.z + Math.cos(a) * rr]]); } adQuad(L, sd ? (i + 3) % 6 : i % 2 ? 6 : i % 6); }
        // gekreuzte Warnstangen bergwärts
        if (!m.leg) { const d = R + 1.5, x = m.x + m.dx * d, z = m.z + m.dz * d, y = o.groundAt ? o.groundAt(x, z) : m.y; for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const a = e * 0.62, l = 0.42, h = (k + 0.5) * l - 0.12; const q = new THREE.CylinderGeometry(0.035, 0.035, l, 6).translate(0, h - 0.72, 0).rotateZ(a).translate(0, 0.62, 0); put(q, k % 2 ? 0x15181c : 0xffb81a, x, y, z, ry); } }
    });
    if (solid.length) { const m = new THREE.Mesh(mergeGeometries(solid), POST); m.castShadow = m.receiveShadow = true; group.add(m); }
    if (ads.length) { const m = new THREE.Mesh(mergeGeometries(ads), adMat()); m.receiveShadow = true; group.add(m); }
    for (const q of solid) q.dispose(); for (const q of ads) q.dispose();
    group.userData.dispose = () => group.children.forEach((c) => c.geometry.dispose());
    return { group, nets };
}
