// Bauteile an den Einfahrten (engine/valleyRoads.js): die Galerie, in der eine Stichstraße dein Gebiet erreicht, und die Insel des
// Kreisverkehrs. Je Teil ein Netz mit Eckfarben.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
const glow = { value: 1 };
/** Hauch Eigenlicht in der eigenen Farbe, nur am Tag (`setValleyDay`): Gegenlicht macht Mauerwerk sonst schwarz. Helles (Schnee) bekommt weniger. */
export const dayGlow = (m, k) => {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.uniforms.uGlow = glow; sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)} * uGlow * (1.0 - 0.75 * dot(diffuseColor.rgb, vec3(0.33)));`).replace('void main() {', 'uniform float uGlow;\nvoid main() {'); };
    m.customProgramCacheKey = () => key() + '|day' + k;
    return m;
};
dayGlow(mat, 0.22);
export const setValleyDay = (d) => { glow.value = d; };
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

// ===== Brücken und Tunnelportale der Talstraßen =====
export const valleyMat = mat;
const STONE = [0x9b958b, 0x8a857d, 0xa8a196, 0x948d80];
const quad = (l, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.flat(), 3)); g.computeVertexNormals(); return col(g, hex); };
const Q = (a, b, c, d) => [a, b, c, a, c, d];
/** Balken von Punkt zu Punkt. */
const beam = (hex, a, b, w, h = w) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 0.01, m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0, 1, 0)); return col(new THREE.BoxGeometry(w, h, L).applyMatrix4(m).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex); };

/**
 * Eine Brücke entlang der Straßenpunkte `P` ({ x, y, z, tx, tz }, vorn und hinten je ein Punkt auf festem Boden).
 * @param style  'stone' Bogenbrücke · 'arch' Stahlbogen · 'wood' gedeckte Holzbrücke · 'beton' Balkenbrücke
 * @param ground(x, z)  Boden bzw. Bachbett
 */
export function makeBridge(P, style, ground, { hw = 2.0, tint = 0xb4493c } = {}) {
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
    const L = S[S.length - 1], g = [], at = (s) => { s = Math.max(0, Math.min(L, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), k = (n) => a[n] + (b[n] - a[n]) * t, l = Math.hypot(k('tx'), k('tz')) || 1; return { x: k('x'), y: k('y'), z: k('z'), nx: -k('tz') / l, nz: k('tx') / l }; };
    const pt = (s, o, h) => { const p = at(s); return [p.x + p.nx * o, p.y + h, p.z + p.nz * o]; }, rail = (hex, o, h, w, t, ds = 2) => { for (let s = 0; s < L - 0.1; s += ds) g.push(beam(hex, pt(s, o, h), pt(Math.min(L, s + ds), o, h), w, t)); };
    const deck = (hex, t) => { for (let s = 0; s < L - 0.1; s += 2) { const e = Math.min(L, s + 2); for (const o of [-hw, hw]) g.push(quad(Q(pt(s, o, 0.02), pt(e, o, 0.02), pt(e, o, -t), pt(s, o, -t)), hex)); g.push(quad(Q(pt(s, -hw, -t), pt(e, -hw, -t), pt(e, hw, -t), pt(s, hw, -t)), hex)); } };
    if (style === 'stone') {
        const n = Math.max(1, Math.round(L / 6.5)), w = L / n, W = hw + 0.32, ds = w / 12;
        for (let k = 0; k < n; k++) {
            const mid = at((k + 0.5) * w), depth = Math.max(1.4, mid.y - ground(mid.x, mid.z)), rise = Math.min(w * 0.42, depth - 0.55), base = -Math.max(depth, rise + 0.7) - 1.2;
            const low = (s) => { const t = (s / w) * 2 - 1, q = Math.abs(t) / 0.82; return q >= 1 ? base : -0.62 - rise * (1 - Math.sqrt(1 - q * q)); };
            for (let j = 0; j < 12; j++) {
                const s0 = k * w + j * ds, s1 = s0 + ds, l0 = low(j * ds), l1 = low((j + 1) * ds);
                for (const o of [-W, W]) g.push(quad(Q(pt(s0, o, 0.7), pt(s1, o, 0.7), pt(s1, o, l1), pt(s0, o, l0)), STONE[(j * 7 + k * 3 + (o > 0 ? 1 : 0)) % 4]));
                if (l0 > base || l1 > base) g.push(quad(Q(pt(s0, -W, l0), pt(s1, -W, l1), pt(s1, W, l1), pt(s0, W, l0)), 0x6f6a62));
            }
            // Bogensteine und Vorlagen an den Pfeilern
            for (let j = 0; j < 9; j++) { const t = -0.8 + j * 0.2, s = (k + 0.5 + t / 2) * w, y = low((t + 1) / 2 * w); for (const o of [-W - 0.05, W + 0.05]) g.push(col(new THREE.BoxGeometry(0.42, 0.5, 0.42).rotateY(Math.atan2(at(s).nx, at(s).nz)).translate(...pt(s, o, y + 0.22)), 0xb9b2a5)); }
            if (k) for (const o of [-W - 0.18, W + 0.18]) { const p = pt(k * w, o, 0), h = -base; g.push(col(new THREE.CylinderGeometry(0.34, 0.6, h, 6).translate(p[0], p[1] - h / 2 - 0.3, p[2]), 0x8a857d)); }
        }
        for (const o of [-W + 0.1, W - 0.1]) { rail(0xb9b2a5, o, 0.74, 0.46, 0.14); rail(0xf1f5fa, o, 0.84, 0.4, 0.1); }
    } else if (style === 'arch') {
        deck(0x59626d, 0.5); const H = Math.min(4.6, L * 0.3), n = Math.max(6, Math.round(L / 1.6)), y = (t) => 0.2 + H * 4 * t * (1 - t);
        for (const o of [-hw - 0.22, hw + 0.22]) {
            for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n; g.push(beam(tint, pt(a * L, o, y(a)), pt(b * L, o, y(b)), 0.24, 0.34)); if (k) g.push(beam(0xd5dae0, pt(a * L, o, y(a)), pt(a * L, o, -0.1), 0.06)); }
            rail(tint, o, -0.15, 0.24, 0.42); rail(0xd5dae0, o, 0.62, 0.07, 0.07); g.push(col(new THREE.BoxGeometry(0.7, 2.4, 0.7).translate(...pt(0.2, o, -1.3)), 0xb7bdc5), col(new THREE.BoxGeometry(0.7, 2.4, 0.7).translate(...pt(L - 0.2, o, -1.3)), 0xb7bdc5));
        }
        for (let k = 1; k < n; k++) { const t = k / n; if (y(t) > 3.3) g.push(beam(tint, pt(t * L, -hw - 0.2, y(t)), pt(t * L, hw + 0.2, y(t)), 0.16)); }
    } else if (style === 'wood') {
        const W = hw + 0.3, H = 3.1, n = Math.max(2, Math.round(L / 2)); deck(0x5d432c, 0.45);
        for (const o of [-W, W]) {
            for (let k = 0; k <= n; k++) { const s = k / n * L; g.push(beam(0x5a3f28, pt(s, o, -0.4), pt(s, o, H), 0.2)); if (k < n) { const e = (k + 1) / n * L; g.push(beam(0x6b4b30, pt(s, o, k % 2 ? 0.1 : H - 0.1), pt(e, o, k % 2 ? H - 0.1 : 0.1), 0.14)); } }
            for (let s = 0; s < L - 0.1; s += L / n) for (const h of [0.15, 0.5, 0.85, 1.2]) g.push(beam(h % 0.7 > 0.3 ? 0x7a5839 : 0x6e4e32, pt(s, o * 1.03, h), pt(s + L / n, o * 1.03, h), 0.07, 0.31));
            rail(0x5a3f28, o, H, 0.26, 0.26);
        }
        const e0 = -0.5, e1 = L + 0.5, ext = (s, o, h) => { const p = pt(s, o, h), q = at(s), ds = s < 0 ? s : s > L ? s - L : 0; return [p[0] + q.nz * ds, p[1], p[2] - q.nx * ds]; };
        for (let k = 0; k < n; k++) { const s = e0 + (e1 - e0) * k / n, e = e0 + (e1 - e0) * (k + 1) / n; for (const c of [-1, 1]) { const o = c * (W + 0.7), a = Q(ext(s, o, H - 0.35), ext(e, o, H - 0.35), ext(e, 0, H + 1.45), ext(s, 0, H + 1.45)), b = Q(ext(s, o * 0.97, H - 0.15), ext(e, o * 0.97, H - 0.15), ext(e, 0, H + 1.65), ext(s, 0, H + 1.65)); g.push(quad(a, 0x4a3524), quad(b, 0xf1f5fa), quad(Q(ext(s, o, H - 0.35), ext(e, o, H - 0.35), ext(e, o * 0.97, H - 0.15), ext(s, o * 0.97, H - 0.15)), 0xf1f5fa)); } }
        for (const s of [e0, e1]) g.push(quad([ext(s, -W - 0.2, H - 0.1), ext(s, W + 0.2, H - 0.1), ext(s, 0, H + 1.4)], 0x7a5839));
        for (const s of [0.3, L - 0.3]) for (const o of [-W, W]) { const p = pt(s, o, -1.4); g.push(col(new THREE.BoxGeometry(0.9, 2.2, 0.9).translate(...p), 0x948d80)); }
    } else {
        deck(0xb9bfc7, 0.7); for (const o of [-hw - 0.08, hw + 0.08]) { rail(0xc6cbd2, o, 0.12, 0.3, 0.34); rail(0x8d959f, o, 0.72, 0.09, 0.09); for (let s = 0; s <= L; s += 2) g.push(beam(0x8d959f, pt(s, o, 0.2), pt(s, o, 0.74), 0.07)); }
        const n = Math.max(1, Math.round(L / 8)); for (let k = 1; k < n || k === 1 && L > 9; k++) { const s = Math.min(L * 0.98, n > 1 ? k * L / n : L / 2), c = at(s), h = Math.max(1.2, c.y - ground(c.x, c.z) + 0.8); for (const o of [-1.15, 1.15]) { const p = pt(s, o, -0.6 - h / 2); g.push(col(new THREE.CylinderGeometry(0.3, 0.38, h, 9).translate(...p), 0xaab0b8)); } g.push(beam(0xaab0b8, pt(s, -hw, -0.8), pt(s, hw, -0.8), 0.7, 0.4)); if (n === 1) break; }
    }
    return join(g);
}

/** Tunnelportal: gemauerte Stirnwand mit Bogen, Flügelmauern, Schneehaube. Lokale +z-Achse zeigt in den Berg, Ursprung = Straßenmitte am Berg. */
export function makePortal(k = 0, deep = 0) {
    const g = [], W = 4.7, H = 6.0, R = 2.45, Y = 2.05, z0 = -1.9, z1 = -0.55, ring = (r, n, f) => { for (let i = 0; i < n; i++) f(Math.PI * i / n, Math.PI * (i + 1) / n, r); };
    const face = (z) => { const p = []; ring(R, 14, (a, b) => { const e = (w) => { const c = Math.cos(w), s = Math.sin(w), t = Math.min(W / Math.max(1e-3, Math.abs(c)), (H - Y) / Math.max(1e-3, s)); return [c * t, Y + s * t, z]; }, i = (w) => [Math.cos(w) * R, Y + Math.sin(w) * R, z]; p.push(...Q(i(a), i(b), e(b), e(a))); }); for (const s of [-1, 1]) p.push(...Q([s * R, -0.6, z], [s * W, -0.6, z], [s * W, Y, z], [s * R, Y, z])); return p; };
    g.push(quad(face(z0), 0x8d877c));
    // Quader in der Stirnwand, Bogensteine, Laibung
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const cx = (x - 4 + (y % 2 ? 0.25 : -0.25)) * 1.02, cy = y * 0.66 + 0.1; if (Math.abs(cx) > W - 0.45 || Math.hypot(cx, Math.max(0, cy - Y)) < R + 0.75) continue; g.push(col(new THREE.BoxGeometry(0.94, 0.58, 0.12).translate(cx, cy, z0 - 0.03), STONE[(x * 5 + y * 3 + k) % 4])); }
    ring(R, 13, (a, b) => { const w = (a + b) / 2; g.push(col(new THREE.BoxGeometry(0.62, 0.56, 0.4).rotateZ(w).translate(Math.cos(w) * (R + 0.28), Y + Math.sin(w) * (R + 0.28), z0 - 0.05), Math.abs(w - 1.5708) < 0.13 ? 0xd2cabb : 0xb3ab9c)); });
    for (const s of [-1, 1]) for (let y = 0; y < 4; y++) g.push(box(0xb3ab9c, 0.6, 0.5, 0.4, s * (R + 0.28), 0.05 + y * 0.56, z0 - 0.05));
    ring(R, 14, (a, b) => { const i = (w, z) => [Math.cos(w) * R, Y + Math.sin(w) * R, z]; g.push(quad(Q(i(a, z0), i(b, z0), i(b, z1), i(a, z1)), 0x57524b)); }); for (const s of [-1, 1]) g.push(quad(Q([s * R, -0.6, z0], [s * R, Y, z0], [s * R, Y, z1], [s * R, -0.6, z1]), 0x57524b));
    g.push(box(0xa69e90, W * 2 + 0.5, 0.45, 1.9, 0, H + 0.1, z0 + 0.7), box(0xf1f5fa, W * 2 + 0.3, 0.4, 1.8, 0, H + 0.48, z0 + 0.72), box(0x8d877c, W * 2, H + 0.6, 0.9, 0, H / 2 - 0.3, z1 + 1.0));
    for (const s of [-1, 1]) { g.push(box(0x948d80, 0.75, 4.6, 3.6, s * (W + 0.1), 1.6, z0 - 1.2, s * -0.32), box(0xf1f5fa, 0.72, 0.22, 3.5, s * (W + 0.1), 4.0, z0 - 1.2, s * -0.32), box(0x1d2126, 0.34, 0.5, 0.3, s * (R + 0.95), 3.2, z0 - 0.3)); }
    if (deep) g.push(box(0x7d776d, W * 2 - 0.1, H - 0.1, deep, 0, H / 2 - 0.6, z1 + deep / 2 + 0.5), box(0xf1f5fa, W * 2 + 0.2, 0.7, deep, 0, H - 0.3, z1 + deep / 2 + 0.6));      // überdeckter Vorbau bis in den Berg
    const m = join(g), dark = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, Y + R + 0.6).rotateY(Math.PI).translate(0, (Y + R) / 2 - 0.3, z1 - 0.03), new THREE.MeshBasicMaterial({ color: 0x05070a, fog: false })), lamps = new THREE.Mesh(mergeGeometries([-1, 1].map(s => new THREE.SphereGeometry(0.16, 8, 6).translate(s * (R + 0.95), 3.15, z0 - 0.5))), new THREE.MeshBasicMaterial({ color: 0xffdf9a }));
    m.add(dark, lamps); return m;
}
