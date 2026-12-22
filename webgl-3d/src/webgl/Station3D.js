// ============================================================
// STATIONEN der Sessel- und Kabinenbahnen (Dez. 2026): fünf Dachformen, je Gebiet eine (`hall` in LIFT_LOOKS, Buildings3D.js) –
// 'arch' Tonne mit Rippen und Lichtband, 'glass' Glastonne, 'wing' Flügeldach, 'flat' Flachdach mit Lamellen, 'gable' Holzdach.
// Das Dach steigt zur Ausfahrt hin mit dem Seil an (`ropeY`), sonst sticht das Seil bei steilen Bahnen durch die Haube.
// Lokal: Ursprung auf Seilhöhe über dem Umlenkrad, +z zur Strecke, x quer. Alles Feste je Material EIN Netz.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft } from './Cars3D.js';
import { buildRoof } from './Houses3D.js';

const CLEAR = new THREE.MeshStandardMaterial({ color: 0x9cc4dc, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
const YELLOW = new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.7 });
const TYRE = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.85 });
const RED = new THREE.MeshStandardMaterial({ color: 0xc8281f, roughness: 0.6 });

/**
 * R halbe Hallenbreite, L Länge, back Überstand hinter dem Rad, gy Boden (negativ), GA Seilabstand, ropeY(z) Seilhöhe bei z,
 * mats: { shell, frame, panel, rail, glass, conc, stone, wood, woodDark, snow, glow, accent }
 */
export function makeStation({ kind = 'arch', R, L, back, gy, GA, ropeY, mats: M, shine }) {
    if (!CLEAR.userData.env) { shine(CLEAR, 1.0); }
    const g = new THREE.Group(), bins = new Map(), o = new THREE.Object3D();
    const zf = L - back, zb = -back, zc = (zf + zb) / 2, y0 = 0.42, pf = gy + 0.3;
    let k = 0; for (let z = 0.8; z <= zf; z += 0.4) k = Math.max(k, (ropeY(z) - 0.06) / z); k = Math.min(k, 0.6);
    const up = (z) => k * Math.max(0, z);
    let bend = false;
    const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
        const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); q.deleteAttribute('color');
        o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); q.applyMatrix4(o.matrix);
        if (bend) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + up(p.getZ(i))); q.computeVertexNormals(); }
        if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(q);
    };
    const box = (mat, w, h, d, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    // lange Teile in Fahrtrichtung in Stücke teilen, damit sie dem Knick des Dachs folgen
    const long = (mat, w, h, d, x, y, z) => put(new THREE.BoxGeometry(w, h, d, 1, 1, 8), mat, x, y, z);
    const rod = (mat, a, b, t) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), q = new THREE.BoxGeometry(t, l, t); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); put(q, mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };

    // ===== DACH =====
    bend = true;
    const fy = 0.62;
    const arch = (mat, r, len, z, y = y0, sx = 1, sy = 1, n = 18) => { const q = new THREE.CylinderGeometry(r, r, len, n, 8, true, -Math.PI / 2, Math.PI); q.rotateX(-Math.PI / 2); q.scale(sx, fy * sy, 1); smooth(q, mat, 0, y, z); };
    // gewölbte Flächen behalten ihre weichen Normalen (put rechnet sie sonst flach)
    const smooth = (q, mat, x, y, z) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + x, p.getY(i) + y + up(p.getZ(i) + z), p.getZ(i) + z); q.computeVertexNormals(); const f = q.toNonIndexed(); f.deleteAttribute('uv'); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(f); };
    const halfDisc = (mat, r, z, flip) => { const q = new THREE.CircleGeometry(r, 18, 0, Math.PI); q.scale(1, fy, 1); if (flip) q.rotateY(Math.PI); put(q, mat, 0, y0, z); };
    let signY = y0 + R * fy * 0.42;
    if (kind === 'arch' || kind === 'glass') {
        const gl = kind === 'glass';
        arch(gl ? CLEAR : M.shell, R, L, zc);
        if (!gl) arch(M.snow, R + 0.05, L - 0.7, zc - 0.1, y0 + 0.02, 0.72, 1.06);
        else for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = 0.5 + i * 0.42; long(M.frame, 0.06, 0.06, L, s * Math.cos(a) * R, y0 + Math.sin(a) * R * fy, zc); }
        for (let i = 0, n = Math.round(L / 1.1); i <= n; i++) arch(i === 0 || i === n ? M.accent : M.frame, R + 0.035, i === 0 || i === n ? 0.34 : 0.1, zb + 0.18 + (L - 0.36) * i / n);        // Rippen außen
        if (gl) arch(M.snow, R + 0.06, L - 0.9, zc - 0.1, y0 + 0.02, 0.4, 1.07);
        halfDisc(gl ? CLEAR : M.shell, R - 0.02, zb, true); halfDisc(gl ? CLEAR : M.glass, R - 0.06, zf - 0.06, false);
        for (const s of [-1, 0, 1]) { box(M.frame, 0.06, Math.sqrt(1 - s * s * 0.25) * R * fy, 0.07, s * R * 0.5, y0 + Math.sqrt(1 - s * s * 0.25) * R * fy / 2, zf - 0.05); }
    } else if (kind === 'wing') {
        // Flügel: vorn und hinten dünn, über dem Rad dick, weiter Überstand zur Strecke
        const h = Math.min(1.0, R * 0.42), S = [[zb - 0.35, R + 0.1, y0 + 0.1, y0 + 0.3, 0.1], [zb + 0.6, R + 0.26, y0, y0 + h * 0.8, 0.28], [zb + L * 0.42, R + 0.3, y0, y0 + h, 0.34], [zf - 0.6, R + 0.26, y0 + 0.02, y0 + h * 0.66, 0.24], [zf + 0.75, R + 0.06, y0 + 0.16, y0 + 0.32, 0.08]];
        put(loft(S, 0.9), M.shell);
        put(loft(S.map(([z, w, a, b, r], i) => [z + (i ? i === 4 ? -0.35 : 0 : 0.3), w - 0.24, (a + b) / 2, b + (i % 4 ? 0.07 : 0.03), r]), 0.9), M.snow);
        for (const s of [-1, 1]) long(M.accent, 0.05, 0.09, L - 0.4, s * (R + 0.3), y0 + 0.24, zc);
        put(loft([[zf + 0.55, R * 0.9, y0 + 0.12, y0 + 0.17, 0.02], [zf + 0.76, R + 0.07, y0 + 0.14, y0 + 0.35, 0.05]]), M.accent);
        signY = y0 + h * 0.42;
    } else if (kind === 'flat') {
        const h = 0.5; put(loft([[zb - 0.3, R + 0.2, y0, y0 + h, 0.03], [zf + 0.5, R + 0.2, y0, y0 + h, 0.03]]), M.shell);
        long(M.snow, R * 2 + 0.2, 0.13, L + 0.55, 0, y0 + h + 0.05, zc + 0.1); box(M.accent, R * 2 + 0.42, 0.08, 0.05, 0, y0 + 0.09, zf + 0.5); box(M.accent, R * 2 + 0.42, 0.08, 0.05, 0, y0 + 0.09, zb - 0.31);
        for (const s of [-1, 1]) for (let i = 0, n = Math.round(L / 0.24); i <= n; i++) box(M.woodDark, 0.05, 0.62, 0.09, s * (R + 0.12), y0 - 0.26, zb + L * i / n);          // Lamellen
        // Technikaufbau
        box(M.frame, R * 0.9, 0.3, 1.3, 0, y0 + h + 0.15, 0.2); box(M.snow, R * 0.9 - 0.06, 0.08, 1.22, 0, y0 + h + 0.33, 0.2);
        signY = y0 + h * 0.56;
    } else {
        // Holzdach in der Art der Häuser des Gebiets, darunter Zierbinder
        const rf = buildRoof(L + 1.0, R * 2 + 1.1, R * 0.62), rg = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, y0 + 0.08, zc); rf.updateMatrixWorld(true);
        rf.children.forEach((m) => { const q = m.geometry.clone().applyMatrix4(rg), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + up(p.getZ(i))); const n = new THREE.Mesh(q, m.material); n.castShadow = m.castShadow; n.receiveShadow = true; g.add(n); });
        for (const s of [-1, 1]) long(M.woodDark, 0.16, 0.16, L + 0.4, s * R, y0 - 0.02, zc);
        signY = y0 + 0.18;
    }
    // Schürzen mit Fensterband
    if (kind === 'arch' || kind === 'wing') for (const s of [-1, 1]) {
        long(M.shell, 0.08, 0.56, L - 0.1, s * R, y0 - 0.3, zc); long(M.glow, 0.1, 0.26, L * 0.8, s * R, y0 - 0.29, zc);
        long(M.accent, 0.13, 0.1, L, s * (R + 0.01), y0 + 0.01, zc); for (let i = 1; i < 5; i++) box(M.frame, 0.12, 0.28, 0.05, s * R, y0 - 0.29, zc + (i / 5 - 0.5) * L * 0.8);
    } else if (kind === 'glass') for (const s of [-1, 1]) { long(CLEAR, 0.03, 0.62, L - 0.1, s * R, y0 - 0.32, zc); long(M.frame, 0.1, 0.1, L, s * R, y0, zc); long(M.frame, 0.07, 0.06, L, s * R, y0 - 0.63, zc); }
    // Leuchten unter dem Dach
    for (const s of [-1, 1]) long(M.glow, 0.07, 0.035, L * 0.8, s * (R - 0.32), y0 - 0.09, zc);
    // Fördertechnik: Laufschiene mit angetriebenen Reifen auf beiden Seiten, Motor über dem Rad
    for (const s of [-1, 1]) {
        long(M.frame, 0.08, 0.1, zf - 0.2, s * (GA + 0.2), 0.27, zf / 2);
        for (let i = 0, n = Math.round((zf - 0.5) / 0.32); i < n; i++) put(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 9), TYRE, s * GA, 0.2, 0.35 + i * 0.32, 0, 0, Math.PI / 2);
    }
    bend = false;
    box(M.frame, 1.0, 0.24, 1.3, 0, 0.32, -0.15); put(new THREE.CylinderGeometry(0.17, 0.17, 0.62, 10), M.accent, 0.25, 0.34, -0.75, 0, 0, Math.PI / 2);

    // ===== TRAGWERK =====
    const wood = kind === 'gable', post = wood ? M.wood : M.frame, zP = [zb + 0.35, zf - 0.4];
    for (const s of [-1, 1]) for (const z of zP) {
        const yt = y0 + up(z) - 0.04, x = s * R;
        box(M.conc, 0.52, 0.34, 0.52, x, pf + 0.17, z);
        if (kind === 'wing' || kind === 'flat') { for (const e of [-1, 1]) rod(post, [x, pf + 0.3, z], [x, yt + up(z + e * 0.7) - up(z), z + e * 0.7], 0.13); box(M.accent, 0.22, 0.1, 0.22, x, pf + 0.38, z); }      // V-Stützen
        else {
            box(post, wood ? 0.26 : 0.22, yt - pf, wood ? 0.26 : 0.22, x, (yt + pf) / 2, z);
            if (wood) for (const e of [-1, 1]) rod(post, [x, yt - 0.75, z], [x, yt + up(z + e * 0.7) - up(z), z + e * 0.7], 0.12);
            else box(M.accent, 0.26, 0.16, 0.26, x, pf + 0.85, z);
        }
    }
    for (const z of zP) { box(post, R * 2, 0.17, 0.17, 0, y0 + up(z) - 0.02, z); if (wood) for (const s of [-1, 1]) rod(post, [s * R, y0 + up(z) - 0.7, z], [s * (R - 0.62), y0 + up(z), z], 0.12); }

    // ===== BAHNSTEIG =====
    const pw = R * 2 + 3.0, pl = L + 1.8, cx = R + 0.98, cz = zb + 1.3, pz = zc - 0.2;
    box(M.stone, pw, 0.6, pl, 0.35, pf - 0.3, pz); box(M.snow, pw + 0.5, 0.2, pl + 0.5, 0.35, pf - 0.34, pz);
    box(M.conc, pw + 0.04, 0.07, pl + 0.04, 0.35, pf - 0.02, pz); box(M.stone, pw - 0.24, 0.04, pl - 0.24, 0.35, pf + 0.002, pz);       // Randstein
    // Bodenmarkierung: gelbe Sicherheitslinien an der Fahrspur, Einstiegsfelder in Bahnfarbe
    for (const s of [-1, 1]) box(YELLOW, 0.05, 0.012, zf - 0.4, s * (R - 0.3), pf + 0.028, zf / 2);
    for (let i = 0; i < 3; i++) box(M.accent, GA + 0.2, 0.012, 0.09, -GA * 0.9, pf + 0.028, 0.6 + i * 0.75);
    // Zutritt: Drehsperren mit Lesern unter einem Portal, dahinter Leitgitter
    const ez = zb - 0.55;
    for (const x of [-1.05, -0.35, 0.35, 1.05]) { box(M.panel, 0.13, 0.86, 0.34, x, pf + 0.43, ez); box(M.accent, 0.14, 0.12, 0.2, x, pf + 0.8, ez - 0.09); box(M.glow, 0.06, 0.04, 0.02, x, pf + 0.72, ez - 0.18); }
    for (const x of [-0.7, 0, 0.7]) for (const a of [0, 2.09, 4.19]) rod(M.rail, [x - 0.24, pf + 0.62, ez], [x - 0.02, pf + 0.62 + Math.sin(a) * 0.2, ez + Math.cos(a) * 0.2], 0.03);
    for (const x of [-1.3, 1.3]) box(M.frame, 0.09, 1.62, 0.09, x, pf + 0.81, ez); box(M.frame, 2.75, 0.13, 0.13, 0, pf + 1.66, ez); box(M.glass, 2.3, 0.26, 0.09, 0, pf + 1.47, ez); box(M.snow, 2.75, 0.06, 0.17, 0, pf + 1.755, ez);
    // Geländer mit Glasfüllung auf der freien Seite
    const rx = -(R + 0.85); box(M.rail, 0.06, 0.05, pl - 0.5, rx, pf + 0.95, pz); box(M.rail, 0.04, 0.04, pl - 0.5, rx, pf + 0.12, pz); box(CLEAR, 0.02, 0.7, pl - 0.6, rx, pf + 0.52, pz);
    for (let i = 0; i <= 5; i++) box(M.rail, 0.06, 0.95, 0.06, rx, pf + 0.475, pz + (i / 5 - 0.5) * (pl - 0.5));
    // Skiständer, Rettungsschlitten an der Wand, Infotafel
    box(M.wood, 0.05, 0.06, 1.1, rx + 0.28, pf + 0.55, zc - 0.6); for (let i = 0; i < 6; i++) box([M.accent, RED, YELLOW][i % 3], 0.02, 1.0, 0.055, rx + 0.33, pf + 0.5, zc - 1.05 + i * 0.18, 0, 0, 0.12);
    box(M.glass, 0.07, 0.6, 1.0, rx, pf + 1.42, pz - pl / 2 + 0.9); for (const e of [-1, 1]) box(M.rail, 0.05, 0.7, 0.05, rx, pf + 1.2, pz - pl / 2 + 0.9 + e * 0.42); for (let i = 0; i < 4; i++) box(i % 2 ? M.panel : M.glow, 0.09, 0.04, 0.6 - i * 0.1, rx, pf + 1.6 - i * 0.12, pz - pl / 2 + 0.85);

    // ===== KOMMANDORAUM =====
    const cw = 1.5, cd = 2.1, wall = wood ? M.wood : M.panel;
    if (wood) box(wall, cw, 1.6, cd, cx, pf + 0.8, cz); else put(loft([[cz - cd / 2, cw / 2, pf, pf + 1.66, 0.1], [cz + cd / 2, cw / 2, pf, pf + 1.66, 0.1]]), wall, cx);
    box(M.glow, cw + 0.04, 0.62, cd - 0.36, cx, pf + 1.14, cz); box(M.glow, cw - 0.34, 0.62, cd + 0.04, cx, pf + 1.14, cz);        // abends hell, tags Glas
    for (const s of [-1, 1]) for (const e of [-0.28, 0.28]) box(post, 0.05, 0.64, 0.05, cx + s * (cw / 2 + 0.01), pf + 1.14, cz + e * cd);
    box(M.accent, cw + 0.03, 0.11, cd + 0.03, cx, pf + 0.7, cz);
    if (wood) { const rf = buildRoof(cw + 0.5, cd + 0.4, 0.45); rf.children.forEach((m) => { const q = m.geometry.clone().translate(cx, pf + 1.6, cz), n = new THREE.Mesh(q, m.material); n.castShadow = m.castShadow; g.add(n); }); }
    else { box(M.frame, cw + 0.42, 0.1, cd + 0.42, cx, pf + 1.72, cz); box(M.snow, cw + 0.3, 0.15, cd + 0.3, cx, pf + 1.84, cz); box(M.frame, 0.46, 0.3, 0.46, cx + 0.3, pf + 1.96, cz - 0.4); }
    box(M.woodDark, 0.56, 1.18, 0.06, cx, pf + 0.6, cz - cd / 2 - 0.02); box(M.rail, 0.04, 0.14, 0.07, cx + 0.2, pf + 0.6, cz - cd / 2 - 0.04); box(RED, 0.16, 0.26, 0.12, cx - 0.5, pf + 0.42, cz - cd / 2 - 0.06);
    rod(M.rail, [cx + 0.5, pf + 1.7, cz + 0.7], [cx + 0.5, pf + 3.0, cz + 0.7], 0.03); for (let i = 0; i < 3; i++) rod(M.rail, [cx + 0.5 - 0.24 + i * 0.06, pf + 2.5 + i * 0.18, cz + 0.7], [cx + 0.5 + 0.24 - i * 0.06, pf + 2.5 + i * 0.18, cz + 0.7], 0.02);
    // Schneehaufen am Rand
    for (const [x, z, r] of [[rx - 0.35, zf - 0.6, 0.6], [cx + 0.95, zf - 1.2, 0.75], [cx + 1.0, cz + 2.2, 0.5]]) { const q = new THREE.IcosahedronGeometry(r, 1); q.scale(1, 0.55, 1.25); put(q, M.snow, x, pf - 0.3, z); }

    for (const [mat, l] of bins) { const m = new THREE.Mesh(mergeGeometries(l, false), mat); m.castShadow = mat !== M.glow && mat !== CLEAR && mat !== YELLOW; m.receiveShadow = true; if (mat === CLEAR) m.renderOrder = 1; g.add(m); for (const q of l) q.dispose(); }
    // Platz für Schriftzug (vorn, hinten) und Fahne
    return { group: g, signs: [{ y: signY + up(zf), z: zf + (kind === 'wing' ? 0.79 : kind === 'flat' ? 0.53 : kind === 'gable' ? 0.62 : 0.04), ry: 0 }, { y: pf + 1.47, z: ez - 0.055, ry: Math.PI }], signH: kind === 'wing' ? 0.16 : 0.3, flag: [-(R + 0.6), pf, zb - 0.6] };
}
