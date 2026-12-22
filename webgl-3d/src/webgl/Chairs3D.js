// ============================================================
// SESSEL der Sesselbahnen (Dez. 2026 neu): vier Bauarten je Gebiet (`CHAIRS`) – 'klassik' Polster je Platz, 'sport' Einzelschalen mit
// Kopfstütze, 'lounge' abgesteppte Rollen, 'holz' Latten mit Kissen. Schließbügel und Haube sind eigene Teile und klappen in den
// Stationen hoch (`open`). Ursprung = Seilklemme; Sitzfläche bei y ≈ −0.72 + DY. Alles je Material EIN Netz, gezeichnet als Instanzen.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { numberMat } from './Cabins3D.js';

/** Bauart je Level-Id: `kind` (kleine Sessel), Farbe von Schale und Einfassung. Ein neues Level hier eintragen, sonst gilt `_default`. */
export const CHAIRS = {
    _default: { kind: 'klassik', shell: 0x2b323b, trim: 0x3a434e },
    mittelgebirge: { kind: 'holz', shell: 0x9a6538, trim: 0x5d3a20 },
    vorland: { kind: 'klassik', shell: 0x2b323b, trim: 0x46505b },
    schweiz: { kind: 'sport', shell: 0x23282f, trim: 0xe9ecef },
    frankreich: { kind: 'lounge', shell: 0xe8ebef, trim: 0x1f3f77 },
    alpen: { kind: 'sport', shell: 0x2a3038, trim: 0xf0a01e },
    italien: { kind: 'lounge', shell: 0x2a2624, trim: 0x8a5a36 },
    norwegen: { kind: 'klassik', shell: 0x22262b, trim: 0x8f4f2e },
    rockies: { kind: 'holz', shell: 0x7c4f2d, trim: 0x2a2624 },
    kanada: { kind: 'holz', shell: 0xa9713f, trim: 0x1f4a36 },
    anden: { kind: 'klassik', shell: 0x3a2f2a, trim: 0x0e8f8a },
    japan: { kind: 'sport', shell: 0xf1f3f5, trim: 0xc8321f },
};
/** Der Sessel hängt so weit tiefer, dass Bügel und Haube beim Aufklappen unter dem Seil bleiben. */
const DY = -0.3;

/** Platte mit runden Ecken und gefasten Kanten (Grundfläche w × d, Höhe h, unten bei y = 0). */
export function roundSlab(w, d, h, r, bevel = 0, cs = 3, bs = 2) {
    w -= 2 * bevel; d -= 2 * bevel; r = Math.max(0.005, Math.min(r - bevel, w / 2 - 0.001, d / 2 - 0.001));
    const sh = new THREE.Shape(), x = -w / 2, y = -d / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
    sh.lineTo(x + w, y + d - r); sh.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    sh.lineTo(x + r, y + d); sh.quadraticCurveTo(x, y + d, x, y + d - r);
    sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.004, h - 2 * bevel), bevelEnabled: bevel > 0,
        bevelThickness: bevel, bevelSize: bevel, bevelSegments: bs, curveSegments: cs });
    g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
    return g;
}

export function makeChairKit({ seats: nSeats, sw, bubble = false, look = CHAIRS._default, frameMat, bubbleMat }) {
    const kind = look.kind === 'holz' && nSeats > 4 ? 'lounge' : look.kind;            // große Bahnen immer gepolstert
    const top = [], frame = [], shellG = [], pads = [], bar = [], col = new THREE.Color();
    const prep = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (q.attributes.uv1) q.deleteAttribute('uv1'); return q; };
    const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = prep(geo); q.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), one)); list.push(q); return q; };
    const paint = (g, hex) => { col.setHex(hex); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    const shell = (hex, geo, x, y, z, rx, ry, rz) => paint(put(shellG, geo, x, y, z, rx, ry, rz), hex);
    const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
    const pipe = (list, pts, r, tub = 0) => list.push(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), tub || pts.length * 3, r, 6, false)));
    const rod = (list, p, q, r, seg = 6) => { const a = V(p), d = V(q).sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg); const l = d.clone().multiplyScalar(0.5).add(a); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(l.x, l.y, l.z); list.push(prep(g)); };
    const cyl = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n);
    const hw = sw / 2 + 0.035, pw = sw / nSeats, HALF = Math.PI / 2;

    // ----- Klemme und Gehänge (nicht versetzt) -----
    put(top, roundSlab(0.17, 0.44, 0.13, 0.05, 0.02), 0, -0.08, 0); put(top, new THREE.BoxGeometry(0.08, 0.05, 0.32), 0, 0.07, 0);
    for (const z of [-0.13, 0.13]) put(top, cyl(0.058, 0.08), 0, 0.03, z, 0, 0, HALF);
    put(top, cyl(0.03, 0.2, 8), 0.12, -0.02, 0.05, 0, 0, HALF); put(top, cyl(0.05, 0.03), 0.22, -0.02, 0.05, 0, 0, HALF);                  // Kuppelhebel mit Laufrolle
    pipe(top, [[0, -0.06, 0], [0, -0.24, -0.02], [0, -0.42, -0.1], [0, -0.6, -0.27], [0, -0.74, -0.39]], 0.036, 14);
    put(top, cyl(0.055, 0.12), 0, -0.23, -0.02, 0, 0, HALF);                                                                              // Pendelgelenk
    for (const s of [-1, 1]) rod(top, [0, -0.52, -0.2], [s * Math.min(hw * 0.62, 0.62), -0.74, -0.39], 0.02);

    // ----- Rahmen -----
    rod(frame, [-hw, -0.44, -0.39], [hw, -0.44, -0.39], 0.032, 8); put(frame, roundSlab(0.24, 0.13, 0.11, 0.03, 0.015), 0, -0.495, -0.39);
    for (const s of [-1, 1]) {
        pipe(frame, [[s * hw, -0.44, -0.39], [s * hw, -0.62, -0.36], [s * hw, -0.78, -0.24], [s * hw, -0.81, -0.04], [s * hw, -0.8, 0.2]], 0.027, 14);
        pipe(frame, [[s * hw, -0.6, -0.33], [s * hw, -0.565, -0.08], [s * hw, -0.575, 0.17]], 0.022, 8);
        rod(frame, [s * hw, -0.575, 0.17], [s * hw, -0.8, 0.2], 0.02);
        put(frame, cyl(0.05, 0.055), s * (hw + 0.04), -0.44, -0.37, 0, 0, HALF);
        shell(look.trim, roundSlab(0.075, 0.38, 0.035, 0.03, 0.012), s * hw, -0.565, -0.07);                                                // Armauflage
        // Seitenwange unter der Armlehne in Bahnfarbe
        { const w = roundSlab(0.44, 0.17, 0.02, 0.05, 0.006, 2, 1); w.rotateX(HALF); w.rotateY(HALF); put(pads, w, s * (hw + 0.004), -0.69, -0.06); }
    }
    rod(frame, [-hw, -0.805, -0.02], [hw, -0.805, -0.02], 0.022); rod(frame, [-hw, -0.8, 0.19], [hw, -0.8, 0.19], 0.02);
    for (let i = 1; i < nSeats; i += 2) rod(frame, [-sw / 2 + pw * i, -0.44, -0.39], [-sw / 2 + pw * i, -0.79, -0.24], 0.018);                // Rückenstreben

    // ----- Schließbügel: um das Drehlager gerechnet (PB), klappt nach oben -----
    const PB = [0, -0.44, -0.37], b = (x, y, z) => [x, y - PB[1], z - PB[2]], strut = Math.min(sw * 0.32, 0.6);
    for (const s of [-1, 1]) { const x = s * (hw + 0.04); pipe(bar, [b(x, -0.44, -0.37), b(x, -0.33, -0.13), b(x, -0.38, 0.13), b(x, -0.5, 0.31)], 0.022, 12); }
    rod(bar, b(-hw - 0.04, -0.5, 0.31), b(hw + 0.04, -0.5, 0.31), 0.026, 8);
    for (const x of [-strut, strut]) pipe(bar, [b(x, -0.5, 0.31), b(x, -0.82, 0.35), b(x, -1.14, 0.41)], 0.02, 8);
    rod(bar, b(-sw * 0.44, -1.15, 0.41), b(sw * 0.44, -1.15, 0.41), 0.022);
    for (let i = 0; i < nSeats; i++) put(bar, new THREE.BoxGeometry(pw * 0.52, 0.03, 0.1), ...b(-sw / 2 + pw * (i + 0.5), -1.135, 0.41));       // Fußstützen je Platz

    // ----- Sitz -----
    if (kind === 'holz') {
        // Latten auf zwei Wangen, darauf ein Kissen je Platz
        for (let i = 0; i < 4; i++) shell(i % 2 ? look.shell : new THREE.Color(look.shell).multiplyScalar(0.86).getHex(), roundSlab(sw, 0.095, 0.03, 0.015, 0.008, 1, 1), 0, -0.775, 0.2 - i * 0.115);
        for (let i = 0; i < 4; i++) { const q = roundSlab(sw, 0.03, 0.095, 0.012, 0.008, 1, 1); q.rotateX(-0.15); shell(i % 2 ? look.shell : new THREE.Color(look.shell).multiplyScalar(0.86).getHex(), q, 0, -0.7 + i * 0.118, -0.262 - i * 0.018); }
        for (let i = 0; i < nSeats; i++) { const x = -sw / 2 + pw * (i + 0.5); put(pads, roundSlab(pw * 0.84, 0.36, 0.045, 0.08, 0.02, 3, 2), x, -0.745, 0.03); const q = roundSlab(pw * 0.8, 0.045, 0.24, 0.02, 0.018, 2, 2); q.rotateX(-0.15); put(pads, q, x, -0.66, -0.225); }
    } else {
        // Sitzschale: EIN gebogenes Kunststoffteil von der Sitzvorderkante bis über die Lehne
        const line = new THREE.SplineCurve([[0.25, -0.795], [0.22, -0.762], [0.12, -0.755], [-0.12, -0.755], [-0.22, -0.73], [-0.26, -0.64], [-0.29, -0.46], [-0.31, -0.3]]
            .map(([z, y]) => new THREE.Vector2(-z, y))).getPoints(22);
        const out = [], inn = [], t = 0.02;
        for (let i = 0; i < line.length; i++) {
            const p0 = line[Math.max(0, i - 1)], p1 = line[Math.min(line.length - 1, i + 1)];
            const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
            out.push(new THREE.Vector2(line[i].x + nx * t, line[i].y + ny * t));
            inn.push(new THREE.Vector2(line[i].x - nx * t, line[i].y - ny * t));
        }
        const sh = new THREE.Shape([...out, ...inn.reverse()]);
        const g = new THREE.ExtrudeGeometry(sh, { depth: sw, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 });
        g.rotateY(Math.PI / 2); g.translate(-sw / 2, 0, 0); shell(look.shell, g, 0, 0, 0);
        const back = (list, x, w, h, y, t = 0.05, z = -0.215, hex = null) => { const q = roundSlab(w, t, h, Math.min(0.025, t * 0.48), 0.018, 2, kind === 'sport' ? 1 : 2); q.rotateX(-0.15); if (hex == null) put(list, q, x, y, z); else shell(hex, q, x, y, z); };
        for (let i = 0; i < nSeats; i++) {
            const x = -sw / 2 + pw * (i + 0.5);
            if (kind === 'sport') {
                // Einzelsitz: Mittelbahn in Bahnfarbe, dunkle Seitenwülste, eigene Kopfstütze
                put(pads, roundSlab(pw * 0.56, 0.39, 0.055, 0.05, 0.02, 2, 2), x, -0.735, 0.02); back(pads, x, pw * 0.56, 0.3, -0.7);
                for (const s of [-1, 1]) { shell(0x1c2026, roundSlab(pw * 0.17, 0.4, 0.08, 0.03, 0.02, 2, 1), x + s * pw * 0.37, -0.74, 0.02); back(null, x + s * pw * 0.37, pw * 0.17, 0.34, -0.7, 0.075, -0.205, 0x1c2026); }
                back(pads, x, pw * 0.62, 0.13, -0.375, 0.075, -0.255); back(null, x, pw * 0.64, 0.025, -0.4, 0.06, -0.255, look.trim);
            } else if (kind === 'lounge') {
                // Abgesteppte Rollen: drei an der Lehne, zwei am Sitz, helle Keder dazwischen
                for (let r = 0; r < 3; r++) back(pads, x, pw * 0.92, 0.13, -0.7 + r * 0.137, 0.065, -0.21 - r * 0.021);
                for (const z of [0.115, -0.075]) put(pads, roundSlab(pw * 0.92, 0.185, 0.06, 0.05, 0.024, 2, 2), x, -0.74, z);
                back(null, x, pw * 0.94, 0.05, -0.29, 0.07, -0.275, look.trim);
            } else {
                put(pads, roundSlab(pw * 0.86, 0.39, 0.055, 0.06, 0.02, 2, 2), x, -0.735, 0.02); back(pads, x, pw * 0.86, 0.38, -0.7);
                back(null, x, pw * 0.5, 0.05, -0.36, 0.058, -0.262, look.trim);                                                             // Griffleiste oben
            }
        }
    }

    // ----- Fernform (ab rund 45 Einheiten, siehe instanceCarriers) -----
    const fT = [], fF = [], sF = [], pF = [], bF = [];
    rod(fT, [0, -0.05, 0], [0, -0.74, -0.36], 0.034, 4); put(fT, new THREE.BoxGeometry(0.16, 0.13, 0.4), 0, -0.02, 0);
    rod(fF, [-hw, -0.44, -0.39], [hw, -0.44, -0.39], 0.03, 4);
    for (const s of [-1, 1]) { rod(fF, [s * hw, -0.44, -0.39], [s * hw, -0.8, -0.2], 0.026, 4); rod(fF, [s * hw, -0.8, -0.2], [s * hw, -0.8, 0.2], 0.026, 4); }
    rod(bF, b(-hw, -0.5, 0.31), b(hw, -0.5, 0.31), 0.024, 4); for (const x of [-strut, strut]) rod(bF, b(x, -0.5, 0.31), b(x, -1.14, 0.41), 0.02, 4); rod(bF, b(-sw * 0.44, -1.15, 0.41), b(sw * 0.44, -1.15, 0.41), 0.022, 4);
    paint(put(sF, new THREE.BoxGeometry(sw, 0.045, 0.48), 0, -0.76, 0.02), look.shell); paint(put(sF, new THREE.BoxGeometry(sw, 0.48, 0.045), 0, -0.5, -0.29, -0.15), look.shell);
    put(pF, new THREE.BoxGeometry(sw * 0.96, 0.05, 0.38), 0, -0.71, 0.03); put(pF, new THREE.BoxGeometry(sw * 0.96, 0.4, 0.045), 0, -0.5, -0.24, -0.15);

    const merge = (l, dy = DY) => { const g = mergeGeometries(l); for (const q of l) q.dispose(); return g.translate(0, dy, 0); };
    const both = (a, c) => mergeGeometries([merge(a, 0), merge(c)]);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: kind === 'holz' ? 0.72 : 0.5, metalness: 0.03 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74 });
    const parts = [
        { geo: both(top, frame), mat: frameMat, shadow: true, far: both(fT, fF) },
        { geo: merge(shellG), mat: shellMat, shadow: true, far: merge(sF) },
        { geo: merge(pads), mat: padMat, far: merge(pF), tint: true },
        { geo: merge(bar, 0), mat: frameMat, shadow: true, far: merge(bF, 0), pivot: [0, PB[1] + DY, PB[2]], open: 1.3 },
    ];
    // Nummer auf der Rückseite der Lehne
    { const n = new THREE.PlaneGeometry(0.2, 0.2); n.rotateY(Math.PI); n.rotateX(-0.15); n.translate(0, -0.655 + DY, -0.325); parts.push({ geo: n, mat: numberMat(), num: true }); }

    if (bubble) {
        // Wetterschutzhaube: getönte Schale mit dem Seitenriss einer echten Haube – hinter der Lehne hoch, flach über die Köpfe, vorn bis
        // vor die Knie –, über die Sesselbreite gezogen und an den Enden eingerundet. Gerechnet um ihr Drehlager, klappt nach hinten auf.
        const prof = new THREE.CatmullRomCurve3([[-0.30, -0.78], [-0.37, -0.52], [-0.30, -0.27], [-0.08, -0.13], [0.20, -0.17], [0.42, -0.36], [0.53, -0.62], [0.52, -0.88]]
            .map(([z, y]) => new THREE.Vector3(0, y, z))).getPoints(18);
        const hb = sw / 2 + 0.07, cy = -0.52, cz = 0.08;
        // Ringe quer: innen volle Form, die letzten 0,16 je Seite ziehen sich zur Mitte des Seitenrisses zusammen
        const xs = [];
        for (const e of [1, 0.92, 0.72, 0.4]) xs.push([-hb + 0.16 * (1 - Math.sqrt(1 - e * e)), 1 - 0.34 * e * e]);
        const mid = Math.max(2, Math.round(sw / 0.4));
        for (let k = 0; k <= mid; k++) xs.push([-hb + 0.16 + (2 * hb - 0.32) * k / mid, 1]);
        for (const e of [0.4, 0.72, 0.92, 1]) xs.push([hb - 0.16 * (1 - Math.sqrt(1 - e * e)), 1 - 0.34 * e * e]);
        const pos = [], idx = [], np = prof.length;
        for (const [x, k] of xs) for (const q of prof) pos.push(x, cy + (q.y - cy) * k, cz + (q.z - cz) * k);
        for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < np - 1; b++) {
            const i0 = a * np + b, i1 = i0 + np;
            idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1);
        }
        for (const a of [0, xs.length - 1]) {                    // Stirnseiten schließen
            const c = pos.length / 3, x = xs[a][0]; pos.push(x, cy, cz);
            for (let b = 0; b < np - 1; b++) idx.push(c, a * np + b, a * np + b + 1);
        }
        const PH = [0, -0.56, -0.2], at = [0, PH[1] + DY, PH[2]];
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.translate(0, -PH[1], -PH[2]); geo.computeVertexNormals();
        parts.push({ geo, mat: bubbleMat, pivot: at, open: 1.2, glass: true });
        const ribs = [], rib = (x) => ribs.push(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof.map(q => new THREE.Vector3(x, q.y, q.z))), 16, 0.016, 5, false)));
        rib(-hb + 0.17); rib(hb - 0.17); for (let i = 2; i < nSeats; i += 2) rib(-sw / 2 + pw * i);
        const p0 = prof[0], p1 = prof[np - 1];
        put(ribs, cyl(0.02, 2 * hb - 0.3, 6), 0, p1.y, p1.z, 0, 0, HALF); put(ribs, cyl(0.018, 2 * hb - 0.3, 6), 0, p0.y, p0.z, 0, 0, HALF);
        for (const s of [-1, 1]) put(ribs, cyl(0.06, 0.05), s * (hb - 0.02), PH[1], PH[2], 0, 0, HALF);
        const rg = mergeGeometries(ribs); rg.translate(0, -PH[1], -PH[2]); parts.push({ geo: rg, mat: frameMat, shadow: true, pivot: at, open: 1.2 });
    }
    return {
        attach(gg, hex, no) {
            gg.userData.flaps = [];
            for (const p of parts) {
                const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = !!p.shadow; if (p.glass) m.renderOrder = 1;
                if (p.far) m.userData.far = p.far;
                if (p.tint) m.userData.tint = hex;
                if (p.num) { m.userData.raw = [(no - 1) % 8, 7 - (((no - 1) / 8) | 0) % 8, 0]; m.userData.nearOnly = true; }
                if (p.pivot) { m.position.set(...p.pivot); m.userData.dyn = true; m.userData.open = p.open; gg.userData.flaps.push(m); }
                gg.add(m);
            }
        },
        /** o = 0 geschlossen … 1 offen (in den Stationen). */
        open(gg, o) { for (const m of gg.userData.flaps) m.rotation.x = -o * m.userData.open; },
        seatInfo: { seats: nSeats, y: -0.8 + DY, spread: 0.37 }
    };
}
