// ============================================================
// SKISPRUNGSCHANZE
// makeSkiJump()   Anlaufturm aus Stahlfachwerk mit Starthaus, Anlaufspur,
//                 Schanzentisch, aufgeschütteter Aufsprunghang mit Weitenlinien,
//                 Auslauf mit Bande, Kampfrichterturm. Zwei Springer zeigen
//                 in `userData.update(t)` reihum ihre Sprünge.
// HILL, inrunY, landY   das Seitenprofil (lokal: +z = Sprungrichtung) – die
//                 Spielfigur springt nach denselben Formeln (`SkiRun.js`).
// Alles Feste ist EIN Netz mit Eckfarben; die Springer sind je zwei Netze.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Maße des Profils in Welteinheiten (Ursprung = Mitte der Anlage am Boden). */
export const HILL = {
    r: 14,            // Bauplatz (Halbmesser)
    top: -13,         // Startbalken
    table: -3,        // Tischkante (Absprung)
    tableY: 4.2,      // Höhe der Tischkante
    s0: -0.95,        // Neigung oben am Anlauf
    s1: -0.19,        // Neigung am Tisch (rund 11° abwärts)
    knoll: 3.6,       // Höhe des Aufsprunghangs gleich hinter dem Tisch
    end: 10.5,        // Ende des Aufsprunghangs (Übergang in den Auslauf)
    out: 13.4,        // Ende des Auslaufs
    k: 6.5,           // K-Punkt
    m: 6,             // Anzeige: Meter je Einheit Flugweg (die Schanze ist verkleinert gebaut)
};
const L_IN = HILL.table - HILL.top;
const TOP_Y = HILL.tableY - L_IN * (HILL.s0 + (HILL.s1 - HILL.s0) / 2);

/** Höhe der Anlaufspur (z zwischen Startbalken und Tisch). */
export const inrunY = (z) => {
    const u = Math.min(1, Math.max(0, (z - HILL.top) / L_IN));
    return TOP_Y + L_IN * (HILL.s0 * u + (HILL.s1 - HILL.s0) * u * u / 2);
};
/** Neigung der Anlaufspur (dy/dz). */
export const inrunSlope = (z) => HILL.s0 + (HILL.s1 - HILL.s0) * Math.min(1, Math.max(0, (z - HILL.top) / L_IN));
/** Höhe von Aufsprunghang und Auslauf (z ab der Tischkante). */
export const landY = (z) => {
    if (z >= HILL.end) return 0;
    const u = Math.max(0, (z - HILL.table) / (HILL.end - HILL.table));
    return HILL.knoll * (0.5 + 0.5 * Math.cos(Math.PI * u));
};
/** Weite in Metern für einen Aufsprung bei z (Weg entlang des Hangs ab der Tischkante). */
export const jumpMeters = (z) => {
    let d = 0, py = landY(HILL.table);
    const n = 24, z1 = Math.min(z, HILL.out);
    for (let i = 1; i <= n; i++) { const zz = HILL.table + (z1 - HILL.table) * i / n, y = landY(zz); d += Math.hypot((z1 - HILL.table) / n, y - py); py = y; }
    return d * HILL.m;
};

const SNOW = 0xeef3fa, SNOW_D = 0xdfe7f1, STEEL = 0x8f98a3, STEEL_D = 0x5b6470, WOOD = 0x8a5a33, WOOD_D = 0x5f3d22,
    RED = 0xd4362c, BLUE = 0x2563eb, GREEN = 0x2f6b3c, GLASS = 0x27384a, ROOF = 0x3a4250, CONC = 0xa9adb3, YEL = 0xf2b21c;

const tint = (geo, hex) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
};
const box = (parts, hex, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
    g.translate(x, y, z); parts.push(tint(g, hex));
};
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
/** Stab von Punkt zu Punkt (Fachwerk). */
const beam = (parts, hex, t, ax, ay, az, bx, by, bz) => {
    _a.set(ax, ay, az); _b.set(bx, by, bz);
    const len = _a.distanceTo(_b); if (len < 1e-3) return;
    const g = new THREE.BoxGeometry(t, len, t);
    _q.setFromUnitVectors(_up, _b.clone().sub(_a).normalize());
    g.applyQuaternion(_q); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    parts.push(tint(g, hex));
};
/**
 * Band entlang z: `prof(z)` Höhe, `wid(z)` halbe Breite. `skirt` = Seitenwände hinunter bis `base(z)`.
 * Glatt schattiert (Normalen über das ganze Band gerechnet).
 */
const ribbon = (parts, hex, z0, z1, n, prof, wid, skirt = null, hexSide = hex) => {
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
        const z = z0 + (z1 - z0) * i / n, y = prof(z), w = wid(z);
        pos.push(-w, y, z, w, y, z);
        if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(tint(g, hex));
    if (!skirt) return;
    for (const s of [-1, 1]) {
        const p2 = [], i2 = [];
        for (let i = 0; i <= n; i++) {
            const z = z0 + (z1 - z0) * i / n, y = prof(z), w = wid(z) * s, yb = skirt(z);
            p2.push(w, y, z, w * 1.0 + s * Math.max(0, y - yb) * 0.55, yb, z);
            if (i < n) { const a = i * 2; if (s > 0) i2.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else i2.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const gs = new THREE.BufferGeometry();
        gs.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); gs.setIndex(i2); gs.computeVertexNormals();
        parts.push(tint(gs, hexSide));
    }
};

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });
const FIG_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

/** Kleiner Springer: Körper (gestreckt, Ursprung an den Füßen) und Ski getrennt, damit sich das V öffnen kann. */
const makeJumper = (suit, helm) => {
    const g = new THREE.Group(); g.userData.keep = true;
    const bp = [];
    box(bp, suit, 0.2, 0.34, 0.14, 0, 0.19, 0);                 // Beine
    box(bp, suit, 0.24, 0.3, 0.16, 0, 0.5, 0);                  // Rumpf
    box(bp, suit, 0.07, 0.3, 0.08, -0.155, 0.47, 0); box(bp, suit, 0.07, 0.3, 0.08, 0.155, 0.47, 0);   // Arme anliegend
    const head = new THREE.SphereGeometry(0.085, 8, 6); head.translate(0, 0.74, 0); bp.push(tint(head, helm));
    box(bp, 0x1b1f26, 0.13, 0.05, 0.04, 0, 0.75, 0.075);        // Brille
    const body = new THREE.Mesh(mergeGeometries(bp), FIG_MAT); body.castShadow = true; g.add(body);
    const skis = [];
    for (const s of [-1, 1]) {
        const sp = []; box(sp, helm, 0.07, 0.025, 1.5, 0, 0.012, 0.18);
        const ski = new THREE.Mesh(mergeGeometries(sp), FIG_MAT); ski.position.x = s * 0.075; g.add(ski); skis.push(ski);
    }
    g.userData.body = body; g.userData.skis = skis;
    return g;
};

export function makeSkiJump() {
    const g = new THREE.Group();
    const P = [];
    const H = HILL;

    // ----- Aufsprunghang und Auslauf: ein aufgeschütteter Schneekörper -----
    const wLand = (z) => 2.5 + 1.6 * Math.min(1, Math.max(0, (z - H.table) / (H.end - H.table)));
    ribbon(P, SNOW, H.table + 0.05, H.end, 30, landY, wLand, () => 0, SNOW_D);
    ribbon(P, SNOW, H.end, H.out, 3, () => 0.06, () => 4.1);
    // Stirnseite unter dem Tisch (Schnee bis an den Tischbock)
    box(P, SNOW_D, 5.0, H.knoll, 0.2, 0, H.knoll / 2, H.table + 0.02);
    // Weitenlinien quer, K-Punkt rot, dazu grüne Randlinien (Tannenreisig)
    const cross = (z, hex, t = 0.07) => { const sl = (landY(z + 0.05) - landY(z - 0.05)) / 0.1; box(P, hex, wLand(z) * 2 - 0.3, 0.02, t, 0, landY(z) + 0.035, z, Math.atan(-sl)); };
    for (let z = 1; z < H.end - 0.6; z += 1.1) if (Math.abs(z - H.k) > 0.5) cross(z, BLUE);
    cross(H.k, RED, 0.14); cross(H.k + 2.4, RED, 0.07);
    for (const s of [-1, 1]) {
        const pos = [], idx = [];
        for (let i = 0; i <= 30; i++) { const z = H.table + 0.3 + (H.end - H.table - 0.3) * i / 30, y = landY(z) + 0.035, x = s * (wLand(z) - 0.18); pos.push(x - 0.05, y, z, x + 0.05, y, z); if (i < 30) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setIndex(idx); ge.computeVertexNormals(); P.push(tint(ge, GREEN));
    }
    // Weitentafeln am Rand
    for (const [z, hex] of [[H.k, RED], [H.k - 2.2, BLUE], [H.k - 4.4, BLUE]]) { box(P, STEEL_D, 0.06, 0.7, 0.06, wLand(z) + 0.45, landY(z) + 0.2, z); box(P, hex, 0.06, 0.34, 0.5, wLand(z) + 0.45, landY(z) + 0.62, z); }

    // ----- Schanzentisch: Betonbock mit Holzverkleidung -----
    box(P, CONC, 1.9, H.tableY - 0.1, 2.6, 0, (H.tableY - 0.1) / 2, H.table - 1.35);
    box(P, WOOD, 2.0, 0.5, 2.7, 0, H.tableY - 0.42, H.table - 1.35);
    box(P, RED, 1.5, 0.05, 0.12, 0, H.tableY + 0.03, H.table - 0.1, Math.atan(-H.s1));

    // ----- Anlauf: Fahrbahn mit Spur, Seitenwangen, Fachwerk darunter -----
    const wIn = () => 0.72;
    ribbon(P, SNOW, H.top - 0.6, H.table, 26, (z) => inrunY(Math.max(z, H.top)), wIn);
    ribbon(P, STEEL_D, H.top - 0.6, H.table, 26, (z) => inrunY(Math.max(z, H.top)) - 0.28, () => 0.8);
    for (const s of [-1, 1]) {                                     // Spurrillen (dunkles Eis) und Wangen
        const pos = [], idx = [];
        for (let i = 0; i <= 26; i++) { const z = H.top + L_IN * i / 26, y = inrunY(z) + 0.025, x = s * 0.17; pos.push(x - 0.06, y, z, x + 0.06, y, z); if (i < 26) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setIndex(idx); ge.computeVertexNormals(); P.push(tint(ge, 0x9fc4e8));
        for (let i = 0; i < 13; i++) {
            const za = H.top - 0.6 + (L_IN + 0.6) * i / 13, zb = H.top - 0.6 + (L_IN + 0.6) * (i + 1) / 13;
            const ya = inrunY(Math.max(za, H.top)), yb = inrunY(Math.max(zb, H.top));
            beam(P, WOOD, 0.1, s * 0.78, ya + 0.16, za, s * 0.78, yb + 0.16, zb);
            beam(P, STEEL, 0.05, s * 0.78, ya + 0.42, za, s * 0.78, yb + 0.42, zb);
            box(P, STEEL, 0.05, 0.3, 0.05, s * 0.78, ya + 0.3, za);
        }
    }
    // Fachwerkjoche: je zwei Stiele, Riegel und Kreuzverband; längs ein Diagonalzug von Joch zu Joch
    const bents = [-12.6, -10.6, -8.6, -6.6, -4.9];
    let prev = null;
    for (const z of bents) {
        const y = inrunY(Math.max(z, H.top)) - 0.3, sp = 0.75 + y * 0.09;
        for (const s of [-1, 1]) {
            beam(P, STEEL, 0.16, s * 0.72, y, z, s * sp, 0, z);
            box(P, CONC, 0.5, 0.25, 0.5, s * sp, 0.1, z);
        }
        const n = Math.max(1, Math.round(y / 2.3));
        for (let k = 0; k <= n; k++) {
            const yy = y * (1 - k / n), xx = 0.72 + (sp - 0.72) * (k / n);
            beam(P, STEEL_D, 0.08, -xx, yy, z, xx, yy, z);
            if (k < n) { const y2 = y * (1 - (k + 1) / n), x2 = 0.72 + (sp - 0.72) * ((k + 1) / n); beam(P, STEEL_D, 0.06, -xx, yy, z, x2, y2, z); beam(P, STEEL_D, 0.06, xx, yy, z, -x2, y2, z); }
        }
        if (prev) for (const s of [-1, 1]) { beam(P, STEEL_D, 0.07, s * 0.72, prev.y, prev.z, s * sp, 0, z); beam(P, STEEL, 0.09, s * prev.sp, 0.15, prev.z, s * sp, 0.15, z); }
        prev = { z, y, sp };
    }
    // Starthaus oben: Bühne, Kabine mit Fensterband, Pultdach mit Schnee, Startbalken
    const ty = TOP_Y;
    box(P, STEEL_D, 2.2, 0.14, 2.0, 0, ty - 0.1, H.top - 1.3);
    box(P, WOOD, 2.0, 1.25, 1.3, 0, ty + 0.6, H.top - 1.6);
    box(P, GLASS, 1.6, 0.42, 0.04, 0, ty + 0.75, H.top - 0.94);
    box(P, GLASS, 0.04, 0.42, 0.8, -1.01, ty + 0.75, H.top - 1.6); box(P, GLASS, 0.04, 0.42, 0.8, 1.01, ty + 0.75, H.top - 1.6);
    box(P, ROOF, 2.4, 0.1, 1.9, 0, ty + 1.32, H.top - 1.5, 0.14);
    box(P, SNOW, 2.3, 0.1, 1.8, 0, ty + 1.42, H.top - 1.5, 0.14);
    box(P, RED, 1.5, 0.07, 0.07, 0, ty + 0.2, H.top + 0.05);
    for (const s of [-1, 1]) { box(P, STEEL, 0.05, 0.5, 0.05, s * 1.05, ty + 0.2, H.top - 0.35); beam(P, STEEL, 0.05, s * 1.05, ty + 0.45, H.top - 0.35, s * 1.05, ty + 0.45, H.top - 2.25); }
    // Treppe an der Seite: Wange mit Stufen und Geländer
    {
        const x = 1.25;
        for (let i = 0; i < 22; i++) {
            const za = H.top + L_IN * i / 22, zb = H.top + L_IN * (i + 1) / 22, ya = inrunY(za) - 0.05, yb = inrunY(zb) - 0.05;
            beam(P, STEEL_D, 0.07, x - 0.25, ya, za, x - 0.25, yb, zb); beam(P, STEEL_D, 0.07, x + 0.25, ya, za, x + 0.25, yb, zb);
            box(P, STEEL, 0.5, 0.04, 0.2, x, (ya + yb) / 2 + 0.02, (za + zb) / 2);
            beam(P, STEEL, 0.04, x + 0.25, ya + 0.5, za, x + 0.25, yb + 0.5, zb);
            if (i % 3 === 0) { box(P, STEEL, 0.04, 0.5, 0.04, x + 0.25, ya + 0.25, za); beam(P, STEEL_D, 0.06, x, ya, za, 0.72, ya - 0.2, za); }
        }
    }

    // ----- Kampfrichterturm neben dem Hang -----
    {
        const x = -6.6, z = 3.4;
        for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) box(P, WOOD_D, 0.16, 3.0, 0.16, x + dx, 1.5, z + dz);
        beam(P, WOOD_D, 0.08, x - 0.7, 0.2, z + 0.7, x + 0.7, 2.6, z + 0.7); beam(P, WOOD_D, 0.08, x + 0.7, 0.2, z - 0.7, x - 0.7, 2.6, z - 0.7);
        box(P, WOOD, 2.0, 0.12, 2.0, x, 3.0, z);
        box(P, WOOD, 1.9, 1.2, 1.9, x, 3.66, z);
        box(P, GLASS, 0.04, 0.5, 1.5, x + 0.96, 3.85, z);
        box(P, ROOF, 2.3, 0.1, 2.3, x, 4.34, z, 0, 0, -0.12); box(P, SNOW, 2.2, 0.1, 2.2, x, 4.44, z, 0, 0, -0.12);
        for (let i = 0; i < 8; i++) box(P, WOOD_D, 0.5, 0.05, 0.2, x - 1.3, 0.2 + i * 0.36, z - 0.9 + i * 0.24);
    }

    // ----- Auslauf: Bande im Bogen mit Werbefeldern, Ausgang in der Mitte, Fahnen -----
    const adv = [RED, 0xf1f3f5, BLUE, YEL, 0xf1f3f5, GREEN];
    for (let i = 0; i < 12; i++) {
        const a = -1.15 + 2.3 * (i + 0.5) / 12;
        if (Math.abs(a) < 0.2) continue;                           // Ausgang
        const x = Math.sin(a) * 4.6, z = H.out - 4.3 + Math.cos(a) * 4.3;
        box(P, adv[i % adv.length], 1.0, 0.5, 0.06, x, 0.34, z, 0, a);
        box(P, STEEL_D, 0.05, 0.6, 0.05, x, 0.3, z);
    }
    for (const s of [-1, 1]) for (const z of [H.end - 3, H.end, H.out - 1.6]) { box(P, STEEL, 0.04, 2.2, 0.04, s * (wLand(z) + 0.9), landY(z) + 1.1, z); box(P, z === H.end ? RED : YEL, 0.03, 0.4, 0.6, s * (wLand(z) + 0.9), landY(z) + 1.95, z + 0.32); }
    // Flutlichtmaste
    for (const [x, z] of [[5.6, -1.5], [-5.4, 8.2]]) { box(P, STEEL_D, 0.14, 6.2, 0.14, x, 3.1, z); box(P, STEEL_D, 0.9, 0.3, 0.2, x, 6.2, z); box(P, 0xfff3c4, 0.8, 0.22, 0.06, x, 6.2, z + (x > 0 ? 0.12 : -0.12)); }

    const mesh = new THREE.Mesh(mergeGeometries(P), MAT);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.keep = true;
    for (const q of P) q.dispose();
    g.add(mesh);

    // ----- Springer -----
    const jumpers = [makeJumper(0xd4362c, 0xf1f3f5), makeJumper(0x2563eb, 0xf2b21c)];
    for (const j of jumpers) g.add(j);
    const CYC = 11;
    const pose = (j, k, t) => {
        const c = ((t + k * CYC / 2) % CYC + CYC) % CYC, n = Math.floor((t + k * CYC / 2) / CYC);
        const far = 0.5 + 0.5 * Math.sin(n * 12.9898 + k * 4.1);                     // Weite dieses Sprungs (fest je Durchgang)
        const zL = 3.2 + far * 5.2, T = 0.95 + far * 0.45;
        const body = j.userData.body, skis = j.userData.skis;
        let z, y, pitch = 0, crouch = 1, lean = 0, vee = 0;
        j.visible = true;
        if (c < 1.4) { z = H.top; y = inrunY(z); crouch = 0.62; lean = 0.5; pitch = Math.atan(-inrunSlope(z)); }
        else if (c < 3.3) {
            const u = (c - 1.4) / 1.9; z = H.top + L_IN * (0.25 * u + 0.75 * u * u); y = inrunY(z);
            crouch = 0.58; lean = 0.85; pitch = Math.atan(-inrunSlope(z));
        } else if (c < 3.3 + T) {
            const tt = c - 3.3, u = tt / T, vy0 = 0.7, gg = 2 * (H.tableY + vy0 * T - landY(zL)) / (T * T);
            z = H.table + (zL - H.table) * u; y = H.tableY + vy0 * tt - 0.5 * gg * tt * tt;
            const inn = Math.min(1, u * 5), outt = Math.min(1, (1 - u) * 6);
            lean = 0.85 + 0.3 * inn; lean *= 0.35 + 0.65 * outt; vee = 0.3 * inn * outt; pitch = (0.12 + 0.25 * u) * outt + (1 - outt) * Math.atan(-(landY(z + 0.1) - landY(z - 0.1)) / 0.2);
            pitch -= 0.3 * inn * outt;                                              // Skispitzen im Flug angehoben
        } else if (c < 3.3 + T + 2.6) {
            const u = (c - 3.3 - T) / 2.6, e = 1 - (1 - u) * (1 - u);
            z = zL + (H.out - 1.2 - zL) * e; y = landY(z) + 0.05;
            crouch = 0.72 + 0.28 * Math.min(1, u * 2.5); lean = 0.15; pitch = Math.atan(-(landY(z + 0.1) - landY(z - 0.1)) / 0.2);
        } else { j.visible = false; return; }
        j.position.set(0, y + 0.03, z);
        j.rotation.set(pitch, 0, 0);
        body.scale.y = crouch; body.rotation.x = lean;
        skis[0].rotation.y = vee; skis[1].rotation.y = -vee;
    };
    g.userData.update = (t) => { for (let k = 0; k < jumpers.length; k++) pose(jumpers[k], k, t); };
    g.userData.update(0);
    g.userData.jump = { hill: HILL };
    return g;
}
