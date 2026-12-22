// ============================================================
// STATIONEN der Sessel- und Kabinenbahnen (Dez. 2026), dazu die Halle der Pendelbahn (`makeTramHall`): fünf Dachformen, je Gebiet eine (`hall` in LIFT_LOOKS, Buildings3D.js) –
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

/** Sammelkasten: Teile je Material; bei `K.bend` folgen sie dem Anstieg `up(z)` des Dachs. `done(g)` macht je Material EIN Netz. */
function toolbox(up) {
    const bins = new Map(), o = new THREE.Object3D(), K = { bend: false };
    const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
        const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); q.deleteAttribute('color');
        o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); q.applyMatrix4(o.matrix);
        if (K.bend) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + up(p.getZ(i))); q.computeVertexNormals(); }
        if (K.frame) q.applyMatrix4(K.frame);
        if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(q);
    };
    const box = (mat, w, h, d, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    // lange Teile in Fahrtrichtung in Stücke teilen, damit sie dem Knick des Dachs folgen
    const long = (mat, w, h, d, x, y, z) => put(new THREE.BoxGeometry(w, h, d, 1, 1, 8), mat, x, y, z);
    const rod = (mat, a, b, t) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), q = new THREE.BoxGeometry(t, l, t); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); put(q, mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };

    // gewölbte Flächen behalten ihre weichen Normalen (put rechnet sie sonst flach)
    const smooth = (q, mat, x, y, z) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + x, p.getY(i) + y + up(p.getZ(i) + z), p.getZ(i) + z); q.computeVertexNormals(); const f = q.toNonIndexed(); f.deleteAttribute('uv'); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(f); };
    /** Scheibe in der Längsebene: unten waagrecht (oder schräg), oben schräg zwischen zwei Höhen. */
    const pane = (mat, t, x, z1, z2, a1, a2, b1, b2) => { const q = new THREE.BoxGeometry(t, 1, 1).toNonIndexed(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const f = p.getZ(i) > 0, h = p.getY(i) > 0; p.setXYZ(i, x + p.getX(i), h ? (f ? b2 : b1) : (f ? a2 : a1), f ? z2 : z1); } q.computeVertexNormals(); put(q, mat); };
    const done = (g, M) => {
        for (const [mat, l] of bins) { const m = new THREE.Mesh(mergeGeometries(l, false), mat); m.castShadow = mat !== M.glow && mat !== CLEAR && mat !== YELLOW; m.receiveShadow = true; if (mat === CLEAR) m.renderOrder = 1; g.add(m); for (const q of l) q.dispose(); }
    };
    return Object.assign(K, { put, box, long, rod, smooth, pane, done });
}

/** Dach einer der fünf Arten samt Schürzen und Leuchten; liefert die Höhe für den Schriftzug an der Stirn. */
function roofOn(K, g, { kind, R, L, zb, zf, zc, y0, fy, up, M }) {
    const { put, box, long, smooth } = K;
    K.bend = true;
    const arch = (mat, r, len, z, y = y0, sx = 1, sy = 1, n = 18) => { const q = new THREE.CylinderGeometry(r, r, len, n, 8, true, -Math.PI / 2, Math.PI); q.rotateX(-Math.PI / 2); q.scale(sx, fy * sy, 1); smooth(q, mat, 0, y, z); };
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
        const rf = buildRoof(L + 1.0, R * 2 + 1.1, R * fy), rg = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, y0 + 0.08, zc); rf.updateMatrixWorld(true);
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
    K.bend = false;
    return signY;
}

/**
 * R halbe Hallenbreite, L Länge, back Überstand hinter dem Rad, gy Boden (negativ), GA Seilabstand, ropeY(z) Seilhöhe bei z,
 * mats: { shell, frame, panel, rail, glass, conc, stone, wood, woodDark, snow, glow, accent }
 */
export function makeStation({ kind = 'arch', R, L, back, gy, GA, ropeY, mats: M, shine }) {
    if (!CLEAR.userData.env) { shine(CLEAR, 1.0); }
    const g = new THREE.Group();
    const zf = L - back, zb = -back, zc = (zf + zb) / 2, y0 = 0.42, pf = gy + 0.3;
    let k = 0; for (let z = 0.8; z <= zf; z += 0.4) k = Math.max(k, (ropeY(z) - 0.06) / z); k = Math.min(k, 0.6);
    const up = (z) => k * Math.max(0, z);
    const K = toolbox(up), { put, box, long, rod } = K;
    // ===== DACH =====
    const signY = roofOn(K, g, { kind, R, L, zb, zf, zc, y0, fy: 0.62, up, M });
    K.bend = true;
    // Fördertechnik: Laufschiene mit angetriebenen Reifen auf beiden Seiten, Motor über dem Rad
    for (const s of [-1, 1]) {
        long(M.frame, 0.08, 0.1, zf - 0.2, s * (GA + 0.2), 0.27, zf / 2);
        for (let i = 0, n = Math.round((zf - 0.5) / 0.32); i < n; i++) put(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 9), TYRE, s * GA, 0.2, 0.35 + i * 0.32, 0, 0, Math.PI / 2);
    }
    K.bend = false;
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

    K.done(g, M);
    // Platz für Schriftzug (vorn, hinten) und Fahne
    return { group: g, signs: [{ y: signY + up(zf), z: zf + (kind === 'wing' ? 0.79 : kind === 'flat' ? 0.53 : kind === 'gable' ? 0.62 : 0.04), ry: 0 }, { y: pf + 1.47, z: ez - 0.055, ry: Math.PI }], signH: kind === 'wing' ? 0.16 : 0.3, flag: [-(R + 0.6), pf, zb - 0.6] };
}

/**
 * HALLE DER PENDELBAHN (Dez. 2026): unten Eingangsgeschoss mit Glasfront, darüber der Bahnsteig mit ZWEI Einfahrten (je Seil eine, vorher
 * fuhren die Kabinen durch die Betonplatte), darüber Glaswände und das Dach des Gebiets (`roofOn`). Lokal: Ursprung am Boden unter dem
 * Haltepunkt der Kabinen, +z zur Strecke. `floor` = Höhe des Kabinenbodens, `RY` = Seilhöhe in der Station, `ropeY(z)` = Seil bei z, relativ zu RY.
 */
export function makeTramHall({ kind = 'arch', CW, CD, gauge, floor: F, RY, ropeY, mats: M, shine, blank = false }) {
    if (!CLEAR.userData.env) shine(CLEAR, 1.0);
    const g = new THREE.Group(), wood = kind === 'gable';
    const bi = gauge - CW / 2 - 0.13, bo = gauge + CW / 2 + 0.13;                  // Einfahrt: innere und äußere Kante
    const R = bo + 0.95, zs = -(CD / 2 + 0.4), zb = zs - 1.9, zf = CD / 2 + 1.0, zc = (zf + zb) / 2, L = zf - zb;
    // Das Dach steigt mit dem Seil an; was über die Neigung hinausgeht, hebt das ganze Dach
    let k = 0; for (let z = 1; z <= zf + 0.4; z += 0.4) k = Math.max(k, (ropeY(z) - 0.1) / z); k = Math.min(k, 0.45);
    let extra = 0; for (let z = 0.4; z <= zf + 0.6; z += 0.4) extra = Math.max(extra, ropeY(z) - k * z);
    const up = (z) => k * Math.max(0, z), y0 = RY + 0.85 + extra;
    const K = toolbox(up), { put, box, rod, pane } = K;
    const post = wood ? M.wood : M.frame, wall = wood ? M.wood : M.panel;
    const signY = roofOn(K, g, { kind, R, L, zb, zf, zc, y0, fy: 0.4, up, M });

    // ===== EINGANGSGESCHOSS =====
    const G = 0.45, top = F - 0.34, wz = zb + 0.12;
    box(M.stone, R * 2 + 0.9, 2.4, L + 0.9, 0, G - 1.2, zc); box(M.conc, R * 2 + 1.0, 0.09, L + 1.0, 0, G - 0.02, zc);
    // unter den Einfahrten: Wanne, die sich mit dem Seil nach vorn senkt (Bergstation – die Kabine fährt nach unten hinaus)
    let low = 0; for (let z = 0; z <= zf + CD / 2 + 0.3; z += 0.3) low = Math.min(low, ropeY(z));
    const pB = F - 0.75, pF = Math.max(G + 0.3, Math.min(pB, F + low - 0.45));
    for (const s of [-1, 1]) {
        pane(M.conc, bo - bi + 0.02, s * gauge, zs, zf - 0.15, G, G, pB, pF);
        // Außenschiffe tragen den Bahnsteig
        box(M.conc, R - bo - 0.08, top - G, L - 0.24, s * (bo + (R - bo) / 2 - 0.04), (top + G) / 2, zc);
        // Verkleidung in Feldern mit Fugen, dazwischen Fensterband
        if (!(blank && s < 0)) { const n = Math.round((L - 0.8) / 1.25), w = (L - 0.8) / n; for (let i = 0; i < n; i++) { const z = zb + 0.4 + w * (i + 0.5); box(wall, 0.08, top - G - 0.24, w - 0.07, s * (R - 0.09), (top + G) / 2, z); if (i % 3 !== 2) { box(M.frame, 0.06, 0.94, w - 0.24, s * (R - 0.05), G + (top - G) * 0.6, z); box(M.glow, 0.06, 0.82, w - 0.36, s * (R - 0.035), G + (top - G) * 0.6, z); } } }
        else box(wall, 0.08, top - G - 0.24, L - 0.8, s * (R - 0.09), (top + G) / 2, zc);
        box(M.accent, 0.06, 0.16, L - 0.1, s * (R + 0.02), F - 0.2, zc);
        // Stirnseite unter der Einfahrt: Fenster zum Antriebsraum
        const h = pF - G - 0.6; if (h > 0.5) { box(M.frame, CW * 0.86, h + 0.14, 0.05, s * gauge, G + 0.28 + h / 2, zf - 0.14); box(M.glow, CW * 0.86 - 0.14, h, 0.05, s * gauge, G + 0.28 + h / 2, zf - 0.12); for (const e of [-0.21, 0, 0.21]) box(M.frame, 0.06, h, 0.05, s * gauge + e * CW, G + 0.28 + h / 2, zf - 0.1); }
        box(M.accent, CW * 0.9, 0.1, 0.06, s * gauge, pF - 0.12, zf - 0.13);
        // Leitplanken aus Holz: führen die Kabine beim Einfahren
        for (const x of [bi + 0.03, bo - 0.03]) { box(M.woodDark, 0.07, 0.15, zf - zs - 0.5, s * x, F - 0.28, (zf + zs) / 2); box(M.rail, 0.09, 0.04, zf - zs - 0.5, s * x, F - 0.17, (zf + zs) / 2); }
    }
    if (bi > 0.12) box(M.conc, bi * 2 - 0.06, top - G, zf - zs - 0.25, 0, (top + G) / 2, (zf + zs) / 2 - 0.05);
    box(M.conc, (bo + 0.05) * 2, top - G, zs - zb - 0.1, 0, (top + G) / 2, (zs + zb) / 2 + 0.06);

    // ===== BAHNSTEIG =====
    const slab = (x0, x1, z0, z1) => { box(M.conc, x1 - x0, 0.3, z1 - z0, (x0 + x1) / 2, F - 0.17, (z0 + z1) / 2); box(M.stone, x1 - x0 - 0.05, 0.03, z1 - z0 - 0.05, (x0 + x1) / 2, F - 0.01, (z0 + z1) / 2); };
    slab(-R, R, zb, zs); slab(-R, -bo, zs, zf - 0.1); slab(bo, R, zs, zf - 0.1); if (bi > 0.1) slab(-bi, bi, zs, zf - 0.5);
    for (const s of [-1, 1]) {
        box(YELLOW, 0.07, 0.012, zf - zs - 0.4, s * (bo + 0.09), F + 0.012, (zf + zs) / 2); box(YELLOW, bo - bi, 0.012, 0.07, s * gauge, F + 0.012, zs - 0.09);
        // Geländer vorn am Ende des Bahnsteigs und hinter der leeren Einfahrt
        for (const h of [0.5, 0.95]) { box(M.rail, R - bo - 0.1, 0.05, 0.05, s * (R + bo) / 2, F + h, zf - 0.2); box(M.rail, bo - bi - 0.3, 0.05, 0.05, s * gauge, F + h, zs - 0.03); }
        for (const x of [bi + 0.15, gauge, bo - 0.15]) box(M.rail, 0.05, 0.95, 0.05, s * x, F + 0.48, zs - 0.03);
        box(M.rail, 0.05, 0.95, 0.05, s * (bo + 0.06), F + 0.48, zf - 0.2);
    }
    // Bank, Skiständer und Glaskanzel des Wagenführers auf dem Bahnsteig
    box(M.wood, 1.5, 0.06, 0.36, -R * 0.42, F + 0.42, zb + 0.42); for (const e of [-0.6, 0.6]) box(M.rail, 0.06, 0.4, 0.3, -R * 0.42 + e, F + 0.2, zb + 0.42);
    { const cx = R - 0.85, cz = zb + 0.85; box(wall, 1.25, 0.8, 1.2, cx, F + 0.4, cz); box(M.glow, 1.2, 0.85, 1.15, cx, F + 1.2, cz); box(M.frame, 1.35, 0.1, 1.3, cx, F + 1.68, cz); for (const a of [-1, 1]) for (const b of [-1, 1]) box(M.frame, 0.07, 0.9, 0.07, cx + a * 0.6, F + 1.22, cz + b * 0.57); box(M.accent, 1.28, 0.1, 1.23, cx, F + 0.78, cz); }

    // ===== TRAGWERK UND GLAS =====
    const n = Math.max(3, Math.round(L / 1.9)), zP = Array.from({ length: n + 1 }, (_, i) => zb + 0.15 + (L - 0.3) * i / n);
    const yR = y0 - 0.58;                                                         // Unterkante der Dachschürze
    for (const s of [-1, 1]) for (let i = 0; i <= n; i++) {
        const z = zP[i], yt = y0 + up(z); box(post, wood ? 0.24 : 0.17, yt - F + 0.3, wood ? 0.24 : 0.2, s * R, (yt + F - 0.3) / 2, z);
        if (i === n) break;
        const z2 = zP[i + 1], a = z + 0.1, b = z2 - 0.1;
        pane(CLEAR, 0.03, s * R, a, b, F + 0.3, F + 0.3, yR + up(a), yR + up(b)); pane(wall, 0.07, s * R, a, b, F - 0.05, F - 0.05, F + 0.3, F + 0.3);
        box(post, 0.08, 0.07, b - a, s * R, F + 2.1, (a + b) / 2);
        if (wood) rod(post, [s * R, yt - 0.9, z], [s * R, y0 + up(z + 0.75), z + 0.75], 0.11);
    }
    // Rückwand: Glas mit Sprossen, darüber schließt das Dach
    const m = Math.max(4, Math.round(R * 2 / 1.5)); box(CLEAR, R * 2 - 0.2, y0 - F - 0.1, 0.03, 0, (y0 + F) / 2, zb + 0.1);
    for (let i = 1; i < m; i++) box(post, 0.09, y0 - F, 0.09, -R + R * 2 * i / m, (y0 + F) / 2, zb + 0.1);
    for (const h of [0.95, 2.1]) box(post, R * 2, 0.07, 0.08, 0, F + h, zb + 0.1);
    // Binder quer unter dem Dach: Ober- und Untergurt mit Streben, unten frei für das Laufwerk
    for (const z of zP) { const y = y0 + up(z); box(post, R * 2, 0.18, 0.15, 0, y - 0.03, z); }
    for (const s of [-1, 1]) rod(post, [s * R, y0 + up(zf - 0.15) - 0.95, zf - 0.15], [s * (R - 0.8), y0 + up(zf - 0.15), zf - 0.15], 0.13);   // Kopfbänder am Tor
    box(M.accent, R * 2 + 0.1, 0.16, 0.08, 0, y0 + up(zf) - 0.13, zf - 0.03);

    // ===== SEILE IN DER HALLE =====
    const za = zb + 0.95, sheaves = [], parts = [];
    for (const s of [-1, 1]) {
        const q = new THREE.CylinderGeometry(0.075, 0.075, -za, 7); put(q, TYRE, s * gauge, RY, za / 2, Math.PI / 2);
        // Seilschuh, abgehängt von den Bindern
        box(M.frame, 0.4, 0.16, 1.1, s * gauge, RY - 0.17, zs - 0.4); for (const e of [-0.24, 0.24]) box(M.frame, 0.06, 0.3, 1.1, s * gauge + e, RY - 0.05, zs - 0.4);
        for (const e of [-0.3, 0.3]) for (const z of [zs - 0.7, zs - 0.1]) rod(M.frame, [s * gauge + e, RY - 0.1, z], [s * gauge + e, y0, z], 0.06);
        box(M.frame, 0.12, 0.7, 0.4, s * gauge - 0.34, RY - 0.4, za); box(M.frame, 0.12, 0.7, 0.4, s * gauge + 0.34, RY - 0.4, za);
        for (const e of [-0.34, 0.34]) rod(M.frame, [s * gauge + e, RY - 0.1, za], [s * gauge + e, y0, za], 0.09);
    }
    // Umlenkscheiben mit Speichen: ein geteiltes Netz, von der Szene gedreht
    for (let i = 0; i < 5; i++) { const q = new THREE.BoxGeometry(0.07, 1.16, 0.09).toNonIndexed(); q.rotateX(i * Math.PI / 5); parts.push(q); }
    for (const [r, w, open] of [[0.68, 0.17, true], [0.56, 0.17, true], [0.13, 0.34, false]]) { const q = new THREE.CylinderGeometry(r, r, w, 22, 1, open).toNonIndexed(); q.rotateZ(Math.PI / 2); parts.push(q); }
    for (const e of [-0.085, 0.085]) { const q = new THREE.RingGeometry(0.56, 0.72, 22).toNonIndexed(); q.rotateY(e > 0 ? Math.PI / 2 : -Math.PI / 2); q.translate(e, 0, 0); parts.push(q); }
    for (const q of parts) q.deleteAttribute('uv');
    const wheel = mergeGeometries(parts, false); for (const q of parts) q.dispose();
    for (const s of [-1, 1]) { const w = new THREE.Mesh(wheel, YELLOW); w.position.set(s * gauge, RY - 0.66, za); w.castShadow = true; w.userData.keep = true; g.add(w); sheaves.push(w); }

    // ===== EINGANG (bergseits bzw. zum Ort) =====
    const ew = R * 1.15, eh = Math.min(2.0, top - G - 0.5), ex = R * 0.3;
    box(M.frame, ew + 0.16, eh + 0.14, 0.12, ex, G + eh / 2 + 0.04, wz - 0.1); box(M.glow, ew, eh, 0.1, ex, G + eh / 2 + 0.03, wz - 0.13);
    const ne = Math.round(ew / 0.75); for (let i = 1; i < ne; i++) box(M.frame, 0.06, eh, 0.06, ex - ew / 2 + ew * i / ne, G + eh / 2, wz - 0.18);
    box(M.frame, ew, 0.06, 0.06, ex, G + eh * 0.76, wz - 0.18);
    box(M.frame, ew + 0.9, 0.12, 1.25, ex, G + eh + 0.2, wz - 0.72); box(M.accent, ew + 0.92, 0.09, 0.05, ex, G + eh + 0.2, wz - 1.35); box(M.snow, ew + 0.8, 0.13, 1.15, ex, G + eh + 0.31, wz - 0.72); box(M.glow, ew - 0.3, 0.03, 0.08, ex, G + eh + 0.13, wz - 0.8);
    for (const s of [-1, 1]) box(post, 0.12, eh + 0.6, 0.12, ex + s * (ew / 2 + 0.33), G + eh / 2 - 0.15, wz - 1.22);
    for (let i = 0; i < 2; i++) box(M.conc, ew + 0.6, 0.6, 0.45, ex, G - 0.42 - i * 0.16, wz - 0.72 - i * 0.4);                  // Stufen
    box(M.panel, 0.4, 0.9, 0.4, ex + ew / 2 + 0.75, G + 0.4, wz - 0.45); box(M.glow, 0.3, 0.4, 0.03, ex + ew / 2 + 0.75, G + 0.55, wz - 0.67);  // Fahrkartenautomat

    // ===== TREPPEN- UND LIFTTURM =====
    const tx = -(R - 0.85), tz = zb - 0.62, tw = 1.7, th = y0 + 0.35;
    box(wood ? M.stone : M.conc, tw, th + 1.8, 1.5, tx, th / 2 - 0.9, tz);
    box(M.frame, 0.72, th - G - 0.9, 0.06, tx, (th + G) / 2 + 0.1, tz - 0.75); box(M.glow, 0.6, th - G - 1.05, 0.06, tx, (th + G) / 2 + 0.1, tz - 0.77);
    for (let y = G + 1.1; y < th - 0.5; y += 0.62) box(M.frame, 0.66, 0.05, 0.05, tx, y, tz - 0.8);
    box(M.frame, tw + 0.3, 0.13, 1.8, tx, th + 0.03, tz); box(M.snow, tw + 0.16, 0.16, 1.66, tx, th + 0.16, tz); box(M.accent, tw + 0.32, 0.08, 0.05, tx, th + 0.03, tz - 0.91);

    K.done(g, M);
    return { group: g, sheaves, R, signs: [{ x: 0, y: signY + up(zf), z: zf + (kind === 'wing' ? 0.79 : kind === 'flat' ? 0.53 : kind === 'gable' ? 0.62 : 0.04), ry: 0, h: kind === 'wing' ? 0.2 : 0.4 }, { x: ex, y: G + eh + 0.62, z: wz - 0.12, ry: Math.PI, h: 0.38 }],
        flags: [[R + 0.2, 0.2, zb - 1.7], [R + 1.1, 0.2, zb - 1.7]], ad: { x: -(R + 0.12), y: G + (top - G) * 0.52, z: zc, w: Math.min(6.2, L * 0.8) } };
}

/**
 * HALLE DER GROSSKABINENBAHN (Dez. 2026). Lokal: Ursprung am Boden, z = 0 über dem Umlenkrad, +z zur Strecke. `RY` = Seilhöhe (in der Halle
 * waagrecht), `G` = halber Seilabstand, `F` = Bahnsteighöhe. Hinten der verglaste Zugang mit Vordach, seitlich ein Leitstand als Turm.
 */
export function makeMegaHall({ kind = 'arch', CW, G, RY, F = 0.5, mats: M, shine }) {
    if (!CLEAR.userData.env) shine(CLEAR, 1.0);
    const g = new THREE.Group(), wood = kind === 'gable', post = wood ? M.wood : M.frame, wall = wood ? M.wood : M.panel;
    const R = G + CW / 2 + 0.95, zb = -5.4, zf = 5.0, zc = (zb + zf) / 2, L = zf - zb, y0 = RY + 0.95, up = () => 0;
    const K = toolbox(up), { put, box, long, rod } = K;
    const signY = roofOn(K, g, { kind, R, L, zb, zf, zc, y0, fy: 0.42, up, M });
    // ----- Sockel und Bahnsteig -----
    box(M.stone, R * 2 + 1.5, 2.6, L + 1.5, 0, F - 1.34, zc); box(M.conc, R * 2 + 1.6, 0.1, L + 1.6, 0, F - 0.05, zc); box(M.stone, R * 2 + 1.2, 0.04, L + 1.2, 0, F, zc);
    for (const s of [-1, 1]) { for (const e of [-1, 1]) box(YELLOW, 0.07, 0.012, zf + 1.2, s * G + e * (CW / 2 + 0.16), F + 0.03, (zf - 1.2) / 2); }
    for (let i = 0; i < 4; i++) box(M.accent, 0.5, 0.012, 0.1, -(G - CW / 2 - 0.42), F + 0.03, -1 + i * 0.7);
    // ----- Seitenwände: Brüstung, Glas, Pfosten -----
    const n = 5, gTop = y0 - 0.05, gBot = F + 0.75;
    for (const s of [-1, 1]) {
        box(wall, 0.16, gBot - F, L - 0.2, s * R, (gBot + F) / 2, zc); box(M.accent, 0.2, 0.12, L - 0.2, s * R, gBot + 0.02, zc);
        box(CLEAR, 0.04, gTop - gBot, L - 0.3, s * R, (gTop + gBot) / 2, zc); box(post, 0.09, 0.08, L - 0.2, s * R, gBot + (gTop - gBot) * 0.55, zc);
        for (let i = 0; i <= n; i++) {
            const z = zb + 0.2 + (L - 0.4) * i / n; box(post, wood ? 0.26 : 0.2, y0 - F, wood ? 0.26 : 0.2, s * R, (y0 + F) / 2, z);
            rod(post, [s * R, y0 - 0.95, z], [s * (R - 0.95), y0 - 0.03, z], 0.12);
        }
    }
    for (let i = 0; i <= n; i++) box(post, R * 2, 0.2, 0.18, 0, y0 - 0.02, zb + 0.2 + (L - 0.4) * i / n);
    // ----- Fördertechnik: Reifenförderer über beiden Spuren, Antrieb über dem Rad -----
    for (const s of [-1, 1]) {
        long(M.frame, 0.16, 0.16, zf + 1.3, s * (G + 0.34), RY + 0.46, (zf - 1.3) / 2);
        for (let i = 0, m = Math.round((zf + 1) / 0.46); i < m; i++) put(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10), TYRE, s * G, RY + 0.36, -1 + i * 0.46, 0, 0, Math.PI / 2);
        for (const z of [-0.8, 1.6, 4.2]) rod(M.frame, [s * (G + 0.34), RY + 0.5, z], [s * (G + 0.34), y0, z], 0.08);
    }
    put(new THREE.CylinderGeometry(0.55, 0.62, 0.4, 18), M.accent, 0, RY + 0.5, 0); box(M.accent, 0.9, 0.5, 0.9, 0, RY + 0.52, -0.95);
    put(new THREE.CylinderGeometry(0.33, 0.33, 1.2, 14), TYRE, 0, RY + 0.52, -2.0, Math.PI / 2); box(M.frame, 1.3, 0.12, 3.4, 0, RY + 0.24, -1.1);
    // Mittelpfeiler unter dem Rad mit Bedienpult, Sitzbank rundum
    put(new THREE.CylinderGeometry(0.3, 0.42, RY - F, 14), M.conc, 0, (RY + F) / 2, 0); put(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 14), M.accent, 0, F + 1.0, 0);
    // ----- Zugang hinten: Glasfront mit Portal, Vordach, Drehsperren -----
    const pw = 3.2, ez = zb + 0.12;
    for (const s of [-1, 1]) {
        const w = R - pw / 2, x = s * (pw / 2 + w / 2);
        box(wall, w, 0.75, 0.16, x, F + 0.375, ez); box(M.glow, w - 0.2, 1.5, 0.06, x, F + 1.65, ez); box(CLEAR, w, y0 - F - 2.5, 0.04, x, (y0 + F + 2.5) / 2, ez); box(M.accent, w, 0.12, 0.2, x, F + 0.78, ez);
        for (let i = 0; i <= 2; i++) box(post, 0.1, y0 - F, 0.12, s * (pw / 2 + w * i / 2), (y0 + F) / 2, ez - 0.02); box(post, w, 0.1, 0.12, x, F + 2.45, ez);
        box(post, 0.14, 2.5, 0.14, s * (pw / 2 + 0.15), F + 1.25, ez - 1.5);
    }
    box(CLEAR, pw, y0 - F - 2.75, 0.04, 0, (y0 + F + 2.75) / 2, ez);
    box(M.shell, pw + 1.0, 0.16, 1.9, 0, F + 2.62, ez - 0.9); box(M.accent, pw + 1.04, 0.2, 0.06, 0, F + 2.62, ez - 1.86); box(M.snow, pw + 0.9, 0.12, 1.76, 0, F + 2.76, ez - 0.9); box(M.glow, pw - 0.4, 0.03, 0.3, 0, F + 2.53, ez - 0.9);
    for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) { box(M.panel, 0.15, 0.95, 0.5, x, F + 0.475, ez + 0.5); box(M.accent, 0.16, 0.12, 0.3, x, F + 0.9, ez + 0.4); if (x < 1.4) box(CLEAR, 0.24, 0.6, 0.03, x + 0.26, F + 0.55, ez + 0.5); }
    // Stufen vor dem Eingang
    for (let i = 0; i < 3; i++) box(M.conc, pw + 1.2, 0.5, 0.42, 0, F - 0.42 - i * 0.16, zb - 0.95 - i * 0.38);
    // ----- Leitstand: Turm mit verglaster Kanzel -----
    const tx = R + 1.25, tz = zf - 1.5, tw = 1.9, ty = RY + 0.25;
    box(M.stone, tw + 0.4, 2.4, tw + 0.6, tx, F - 1.2, tz); box(wood ? M.wood : M.conc, tw - 0.3, ty - F, tw - 0.1, tx, (ty + F) / 2, tz);
    for (const e of [-1, 1]) box(M.accent, 0.07, ty - F - 0.3, 0.07, tx + tw / 2 - 0.14, (ty + F) / 2, tz + e * 0.6);
    put(loft([[tz - 1.15, tw / 2 + 0.12, ty, ty + 0.62, 0.08], [tz + 1.35, tw / 2 + 0.12, ty, ty + 0.62, 0.08]]), wall, tx); box(M.accent, tw + 0.28, 0.1, 2.54, tx, ty + 0.62, tz + 0.1);
    box(M.glow, tw + 0.1, 0.92, 2.3, tx, ty + 1.1, tz + 0.1); for (const a of [-1, 1]) for (const b of [-1.05, -0.35, 0.35, 1.25]) box(post, 0.07, 0.95, 0.07, tx + a * (tw / 2 + 0.06), ty + 1.1, tz + b); for (const a of [-0.3, 0.3]) box(post, 0.06, 0.95, 0.06, tx + a, ty + 1.1, tz + 1.27);
    box(M.frame, tw + 0.7, 0.14, 2.95, tx, ty + 1.64, tz + 0.1); box(M.snow, tw + 0.55, 0.16, 2.8, tx, ty + 1.78, tz + 0.1);
    box(M.woodDark, 0.7, 1.5, 0.06, tx, F + 0.75, tz - tw / 2 - 0.0); box(M.glow, 0.36, 0.5, 0.04, tx, F + 1.1, tz - tw / 2 - 0.04);
    rod(M.rail, [tx + 0.5, ty + 1.7, tz - 0.8], [tx + 0.5, ty + 3.5, tz - 0.8], 0.05); for (let i = 0; i < 3; i++) rod(M.rail, [tx + 0.2 + i * 0.06, ty + 2.8 + i * 0.22, tz - 0.8], [tx + 0.8 - i * 0.06, ty + 2.8 + i * 0.22, tz - 0.8], 0.03);
    // ----- Ausstattung: Leitgitter, Bänke, Skiständer, Bildschirm -----
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -4.2 + i * 0.75; rod(M.rail, [s * 0.75, F + 0.9, z], [s * (R - 0.9), F + 0.9, z], 0.05); for (const x of [0.75, (R - 0.15) / 2 + 0.2, R - 0.9]) rod(M.rail, [s * x, F, z], [s * x, F + 0.9, z], 0.05); }
    box(M.wood, 0.1, 0.07, 2.2, -(R + 0.42), F + 0.72, -1.2); for (let i = 0; i < 9; i++) box([M.accent, RED, YELLOW][i % 3], 0.03, 1.15, 0.07, -(R + 0.36), F + 0.58, -2.15 + i * 0.24, 0, 0, -0.1);
    box(M.glass, 1.5, 0.75, 0.09, 0, RY - 0.35, -3.1); box(M.glow, 1.36, 0.62, 0.02, 0, RY - 0.35, -3.16);
    K.done(g, M);
    return { group: g, R, signs: [{ y: signY, z: zf + (kind === 'wing' ? 0.79 : kind === 'flat' ? 0.53 : kind === 'gable' ? 0.62 : 0.04), ry: 0, h: kind === 'wing' ? 0.22 : 0.42 }, { y: F + 2.62, z: ez - 1.91, ry: Math.PI, h: 0.26 }],
        flags: [[-(R + 1.0), F, zb - 0.9], [R + 1.0, F, zb - 0.9]], ad: { x: -(R + 0.16), y: (gTop + gBot) / 2 + 0.1, z: zc + 0.6, w: 5.4, h: 1.1 } };
}

/** Rohrmasten der Großkabinenbahn: ein Netz je Material. `list` = [{ x, y (Boden), z, h (Seil über Boden) }], `yaw` = Fahrtrichtung. */
export function megaMasts(list, { yaw, G, n = 14, mats: M }) {
    const g = new THREE.Group(), K = toolbox(() => 0), { put, box, rod } = K, H = Math.PI / 2;
    list.forEach((m, i) => {
        K.frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(m.x, m.y, m.z);
        const h = m.h, yk = h + 0.75, cyl = (r0, r1, l, k = 12) => new THREE.CylinderGeometry(r0, r1, l, k), sm = n >= 10 ? 16 : n;
        put(cyl(0.95, 1.05, 3.4, 8), M.conc, 0, -1.3, 0); put(cyl(0.68, 0.68, 0.1, 16), M.dark, 0, 0.44, 0); for (let b = 0; b < 8; b++) put(cyl(0.04, 0.04, 0.16, 6), M.dark, Math.cos(b * H / 2) * 0.6, 0.52, Math.sin(b * H / 2) * 0.6);
        put(new THREE.CylinderGeometry(0.32, 0.52, yk - 0.4, sm, 1, false, Math.PI / sm), M.frame, 0, 0.4 + (yk - 0.4) / 2, 0); put(cyl(0.535, 0.545, 0.55, sm), M.accent, 0, 1.75, 0);
        for (let y = 4; y < h - 2; y += 3.6) put(cyl(0.47, 0.47, 0.1, sm), M.dark, 0, y, 0);
        // Joch mit Schrägstreben, darüber die Montagegalgen
        box(M.frame, G * 2 + 1.5, 0.34, 0.5, 0, yk, 0); box(M.snow, G * 2 + 1.3, 0.08, 0.44, 0, yk + 0.2, 0);
        for (const s of [-1, 1]) {
            rod(M.frame, [s * 0.25, yk - 1.0, 0], [s * (G - 0.1), yk - 0.1, 0], 0.17);
            rod(M.frame, [s * G, yk, -0.95], [s * G, yk + 0.85, -0.95], 0.08); rod(M.frame, [s * G, yk, 0.95], [s * G, yk + 0.85, 0.95], 0.08); rod(M.frame, [s * G, yk + 0.85, -1.05], [s * G, yk + 0.85, 1.05], 0.09); rod(M.frame, [s * G, yk, -1.0], [s * G, yk, 1.0], 0.12);
            // Rollenbatterie: Wippe mit acht Rollen unter dem Seil
            for (const e of [-0.12, 0.12]) box(M.dark, 0.05, 0.14, 2.7, s * G + e, h + 0.04, 0); for (const z of [-0.65, 0.65]) rod(M.frame, [s * G, h + 0.1, z], [s * G, yk, z * 0.6], 0.1);
            for (let r = 0; r < 8; r++) put(cyl(0.16, 0.16, 0.13, 14), TYRE, s * G, h - 0.02, -1.19 + r * 0.34, 0, 0, H);
            // Laufsteg außen mit Geländer
            const wx = s * (G + 0.85); box(M.deck, 0.55, 0.06, 3.0, wx, h + 0.22, 0); for (const y of [0.55, 1.0]) rod(M.rail, [wx + s * 0.25, h + 0.22 + y, -1.45], [wx + s * 0.25, h + 0.22 + y, 1.45], 0.035); for (const z of [-1.45, -0.5, 0.5, 1.45]) rod(M.rail, [wx + s * 0.25, h + 0.22, z], [wx + s * 0.25, h + 1.22, z], 0.035); rod(M.frame, [wx, yk, 0], [wx, h + 0.22, 0], 0.09);
        }
        // Steigleiter mit Rückenschutz, Nummerntafel
        const lz = (y) => -(0.52 - 0.2 * y / yk) - 0.16; for (const e of [-0.17, 0.17]) rod(M.rail, [e, 1.0, lz(1)], [e, yk + 0.6, lz(yk)], 0.035); for (let y = 1.2; y < yk; y += 0.42) rod(M.rail, [-0.17, y, lz(y)], [0.17, y, lz(y)], 0.022);
        for (let y = 3; y < yk; y += 1.1) { rod(M.rail, [-0.24, y, lz(y) - 0.34], [0.24, y, lz(y) - 0.34], 0.022); for (const e of [-1, 1]) rod(M.rail, [e * 0.17, y, lz(y)], [e * 0.24, y, lz(y) - 0.34], 0.022); }
        box(M.panel, 0.62, 0.5, 0.05, 0, 2.7, 0.53); box(M.accent, 0.62, 0.1, 0.06, 0, 2.9, 0.53); for (let k = 0; k <= i % 4; k++) box(M.dark, 0.05, 0.22, 0.06, -0.2 + k * 0.12, 2.64, 0.535);
    });
    K.frame = null; K.done(g, M); return g;
}

/**
 * MITTELSTATION (Dez. 2026 neu): Bahnsteig in drei Terrassen, die der Seilneigung folgen, auf Betonscheiben; Dach des Gebiets, Glasbrüstung,
 * verglaster Treppenturm zum Boden. Lokal: Ursprung am Boden unter dem Seil, +z bergwärts. `h` = Seilhöhe, `slope` = Seilneigung,
 * `vw` = Fahrzeugbreite, `drop` = wie tief das Fahrzeug unter dem Seil hängt.
 */
export function makeMidHall({ kind = 'arch', h, ga, slope, vw = 1.6, drop = 2.35, mats: M, shine }) {
    if (!CLEAR.userData.env) shine(CLEAR, 1.0);
    const g = new THREE.Group(), wood = kind === 'gable', post = wood ? M.wood : M.frame, wall = wood ? M.wood : M.panel;
    const R = ga + vw / 2 + 1.05, L = 7.2, zb = -L / 2, zf = L / 2, up = (z) => slope * z, y0 = h + 0.62 + Math.abs(slope) * 0.25;
    const K = toolbox(up), { box, rod } = K;
    const signY = roofOn(K, g, { kind, R, L, zb, zf, zc: 0, y0, fy: 0.5, up, M });
    const T = 3, tl = L / T, dk = Array.from({ length: T }, (_, i) => Math.max(0.35, h - drop + slope * (zb + (i + 0.5) * tl) - Math.abs(slope) * tl / 2));
    for (let i = 0; i < T; i++) {
        const z = zb + (i + 0.5) * tl, y = dk[i], z0 = z - tl / 2;
        box(M.conc, R * 2 + 0.7, 0.3, tl, 0, y - 0.15, z); box(M.stone, R * 2 + 0.5, 0.04, tl - 0.04, 0, y + 0.005, z); box(M.accent, R * 2 + 0.74, 0.11, tl, 0, y - 0.12, z);
        for (const s of [-1, 1]) {
            for (const e of [-1, 1]) if (e > 0 || ga > vw / 2 + 0.2) box(YELLOW, 0.06, 0.012, tl, s * ga + s * e * (vw / 2 + 0.1), y + 0.032, z);
            // Glasbrüstung; auf der Turmseite (+x) bleibt der mittlere Abschnitt offen
            if (s < 0 || i !== 1) { const x = s * (R + 0.26); box(CLEAR, 0.03, 0.78, tl - 0.12, x, y + 0.5, z); box(M.rail, 0.07, 0.06, tl, x, y + 0.98, z); for (const e of [-0.5, 0, 0.5]) box(M.rail, 0.06, 0.95, 0.06, x, y + 0.48, z + e * (tl - 0.08)); }
        }
        // Stufen zwischen den Terrassen
        if (i) { const d = y - dk[i - 1], m = Math.max(1, Math.round(Math.abs(d) / 0.17)); if (Math.abs(d) > 0.05) for (let k = 1; k < m; k++) for (const s of [-1, 1]) box(M.conc, 0.75, 0.14, 0.3, s * (R - 0.25), dk[i - 1] + d * k / m - 0.07, z0 + (d > 0 ? -(m - k) : k) * 0.27); }
    }
    // Tragwerk: Betonscheiben mit Voute, längs verbunden; bei hohem Seil Andreaskreuze
    for (const z of [zb + 0.9, zf - 0.9]) {
        const yd = dk[z < 0 ? 0 : T - 1] - 0.3;
        for (const s of [-1, 1]) { rod(M.conc, [s * (R * 0.62), -4, z], [s * (R * 0.62), yd, z], 0.5); rod(M.conc, [s * (R * 0.62), yd - 1.2, z], [s * (R + 0.1), yd - 0.08, z], 0.3); }
        box(M.conc, R * 1.7, 0.45, 0.55, 0, yd - 0.15, z);
        if (yd > 4) for (const s of [-1, 1]) rod(M.frame, [-s * R * 0.62, 0.8, z], [s * R * 0.62, yd - 0.6, z], 0.1);
    }
    if (dk[0] > 4) for (const s of [-1, 1]) rod(M.frame, [s * R * 0.62, dk[0] - 1, zb + 0.9], [s * R * 0.62, dk[0] - 1 + slope * (L - 1.8), zf - 0.9], 0.16);
    // Dachstützen
    for (const s of [-1, 1]) for (const z of [zb + 0.35, zf - 0.35]) {
        const yd = dk[z < 0 ? 0 : T - 1], yt = y0 + up(z) - 0.04, x = s * R;
        box(post, 0.22, yt - yd, 0.22, x, (yt + yd) / 2, z); for (const e of [-1, 1]) rod(post, [x, yt - 0.8, z], [x, yt + slope * e * 0.7, z + e * 0.7], 0.11); box(M.accent, 0.26, 0.14, 0.26, x, yd + 0.7, z);
    }
    for (const z of [zb + 0.35, 0, zf - 0.35]) box(post, R * 2, 0.17, 0.17, 0, y0 + up(z) - 0.02, z);
    // Treppenturm: Glaskörper mit Läufen, oben Dienstraum mit Fensterband
    const tw = 2.0, td = 2.3, tx = R + 0.3 + tw / 2, ym = dk[1], ht = ym + 2.35;
    box(M.stone, tw + 0.5, 4.6, td + 0.5, tx, -2.0, 0); box(M.conc, tw + 0.56, 0.08, td + 0.56, tx, 0.32, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(post, 0.14, ht - 0.3, 0.14, tx + a * tw / 2, (ht + 0.3) / 2, b * td / 2);
    if (ym > 1.2) {
        for (const b of [-1, 1]) box(CLEAR, tw - 0.1, ym - 0.5, 0.03, tx, (ym + 0.3) / 2, b * td / 2); box(CLEAR, 0.03, ym - 0.5, td - 0.1, tx + tw / 2, (ym + 0.3) / 2, 0);
        const fl = Math.max(1, Math.round((ym - 0.35) / 1.5)), fh = (ym - 0.35) / fl;
        for (let f = 0; f < fl; f++) { const d = f % 2 ? 1 : -1, y = 0.35 + f * fh; rod(M.frame, [tx + d * 0.45, y, -d * (td / 2 - 0.3)], [tx + d * 0.45, y + fh, d * (td / 2 - 0.3)], 0.1); for (let k = 0; k < 6; k++) box(M.conc, 0.8, 0.05, 0.3, tx + d * 0.45, y + fh * (k + 0.5) / 6, -d * (td / 2 - 0.3) + d * (td - 0.6) * (k + 0.5) / 6); box(M.frame, tw, 0.09, 0.09, tx, y + fh, td / 2); box(M.frame, 0.09, 0.09, td, tx + tw / 2, y + fh, 0); }
    }
    box(M.conc, tw + 0.2, 0.16, td + 0.2, tx, ym - 0.08, 0); box(wall, tw, 0.8, td, tx + 0.02, ym + 0.4, 0); box(M.glow, tw + 0.02, 0.8, td - 0.3, tx + 0.02, ym + 1.25, 0); box(M.glow, tw - 0.3, 0.8, td + 0.02, tx + 0.02, ym + 1.25, 0); box(M.accent, tw + 0.05, 0.1, td + 0.05, tx + 0.02, ym + 0.82, 0); box(wall, tw, 0.62, td, tx + 0.02, ym + 1.95, 0);
    if (wood) { const rf = buildRoof(tw + 0.6, td + 0.5, 0.55); rf.children.forEach((m) => { const q = new THREE.Mesh(m.geometry.clone().translate(tx, ht - 0.06, 0), m.material); q.castShadow = m.castShadow; g.add(q); }); }
    else { box(M.frame, tw + 0.4, 0.12, td + 0.4, tx, ht, 0); box(M.snow, tw + 0.3, 0.15, td + 0.3, tx, ht + 0.12, 0); }
    // Bank, Skiständer, Wegweiser am Fuß
    box(M.wood, 0.34, 0.06, 1.5, -(R - 0.02), dk[1] + 0.45, 0); for (const e of [-0.55, 0.55]) box(M.woodDark, 0.28, 0.42, 0.07, -(R - 0.02), dk[1] + 0.21, e);
    for (let i = 0; i < 5; i++) box([M.accent, RED, YELLOW][i % 3], 0.05, 1.05, 0.03, R - 0.1, dk[2] + 0.52, zf - 1.9 + i * 0.2, 0.12);
    K.done(g, M);
    return { group: g, signs: [-1, 1].map((s) => { const z = s * (L / 2 + (kind === 'wing' ? 0.79 : kind === 'flat' ? 0.53 : kind === 'gable' ? 0.62 : 0.04)); return { y: signY + up(z), z, ry: s < 0 ? Math.PI : 0, h: kind === 'wing' ? 0.16 : 0.3 }; }), flag: [-(R + 0.2), dk[2], zf - 0.1] };
}
