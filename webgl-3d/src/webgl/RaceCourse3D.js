// Wettkampfstrecken: Slalom (Kippstangen), Riesenslalom und Abfahrt.
//
// Anders als die Gäste-Rennstrecke (`makeRunDressing('racecourse')`) sind das echte Rennhänge: länger, mit Starthaus,
// Fangzäunen, Zielraum, Tribüne und Anzeigetafel – und sie folgen dem Verlauf der Piste (`bend`), statt nur gerade zu
// stehen. Alles Feste ist EIN Netz mit Eckfarben; einzeln bleiben nur die Stangen (sie kippen um und federn zurück)
// und die Zuschauer (nur während eines Wettkampfs sichtbar).
//
// Lokal: +z = bergab, die Strecke reicht von −len/2 bis +len/2. `COURSES` ist die EINE Quelle für Torabstand,
// Versatz und Ideallinie – Modell, Gäste-Linie und Zeitnahme der Spielfigur lesen dieselben Zahlen.
import * as THREE from 'three';
import { bin } from './Extras3D.js';

export const COURSES = {
    // step = Torabstand, off = Stange neben der Mittellinie, amp = Ideallinie, w = Fangzaun, par = Faktor der Richtzeit
    race_sl: { disc: 'sl', name: 'Slalom',       len: 84,  step: 11,  off: 0.7,  amp: 1.1, w: 3.9, par: 1.42, tol: 0.75 },
    race_gs: { disc: 'gs', name: 'Riesenslalom', len: 150, step: 18,  off: 1.4,  amp: 2.3, w: 4.5, par: 1.0,  tol: 0.9 },
    race_dh: { disc: 'dh', name: 'Abfahrt',      len: 260, step: 32,  off: 1.9,  amp: 2.8, w: 4.9, par: 0.86, tol: 1.1 },
};
/**
 * Ausbaustufen der Tribünen im Zielraum: Plätze, Preis des Ausbaus auf diese Stufe, Reihen, Länge; `both` = an beiden
 * Seiten. Die Stufe bestimmt, wie große Wettkämpfe die Strecke ausrichten kann.
 */
export const STANDS = [
    { name: 'Holztribüne',        seats: 300,   cost: 0,       rows: 4,  len: 9 },
    { name: 'Stahlrohrtribüne',   seats: 1500,  cost: 150000,  rows: 6,  len: 16 },
    { name: 'Doppeltribüne',      seats: 5000,  cost: 400000,  rows: 8,  len: 24, both: true },
    { name: 'Zielstadion',        seats: 12000, cost: 900000,  rows: 11, len: 32, both: true },
    { name: 'Großes Zielstadion', seats: 25000, cost: 1800000, rows: 14, len: 40, both: true },
    { name: 'Arena',              seats: 40000, cost: 3200000, rows: 18, len: 48, both: true }
];
const LEAD = 5;          // Anlauf vom Start bis vor das erste Tor
export const FINISH = 3; // Ziellinie so weit vor dem unteren Ende
export const isCourse = (type) => !!COURSES[type];
export const courseGateCount = (type) => { const c = COURSES[type]; return Math.max(4, Math.round((c.len - 2 * LEAD) / c.step)); };
/** Tore der Strecke: z längs, Seite (+1/−1 in Modell-x) – Tor i steht bei x = side · off. */
export function courseGates(type) {
    const c = COURSES[type], n = courseGateCount(type), hl = c.len / 2, out = [];
    for (let i = 0; i < n; i++) out.push({ i, z: -hl + LEAD + (i + 0.5) / n * (c.len - 2 * LEAD), side: i % 2 === 0 ? 1 : -1 });
    return out;
}
/** Ideallinie in Modell-x bei z: schwingt außen um jede Stange. */
export function courseLine(type, z) {
    const c = COURSES[type], n = courseGateCount(type), hl = c.len / 2;
    const u = Math.max(0, Math.min(1, (z + hl - LEAD) / (c.len - 2 * LEAD)));
    return c.amp * Math.cos(Math.PI * u * n - Math.PI / 2);
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
const TINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08 });
const LINE = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const RED = 0xe11d48, BLUE = 0x2563eb, DARK = 0x1f2937, WOOD = 0x6b4a2f, SNOW = 0xf1f5fa, STEEL = 0x8d969e, NET_B = 0xf97316, NET_A = 0xdc2626;
// leichtes Eigenlicht: die Stangen müssen auch bei Schneefall und in der Dämmerung rot und blau bleiben
const POLE_MAT = { [RED]: new THREE.MeshStandardMaterial({ color: 0xff2a4f, roughness: 0.5, emissive: 0xc01030, emissiveIntensity: 0.45 }), [BLUE]: new THREE.MeshStandardMaterial({ color: 0x2f6bff, roughness: 0.5, emissive: 0x1a45c0, emissiveIntensity: 0.45 }) };
const CROWD_MAT = new THREE.MeshStandardMaterial({ roughness: 0.85 });

// Kippstange: dunkles Gelenk am Fuß, darüber der biegsame Schaft. Ursprung am Boden – dort kippt sie.
let SL_GEO = null, GS_GEO = null, CROWD_GEO = null;
function slalomPoleGeo() {
    if (SL_GEO) return SL_GEO;
    const g = cyl(0.045, 0.05, 1.75, 7); g.translate(0, 0.875 + 0.1, 0);
    return (SL_GEO = g);
}
// Riesenslalom-/Abfahrtstor: zwei Stangen mit Torflagge dazwischen, als ein Stück (kippt gemeinsam). Ursprung an der
// INNEREN Stange, die Flagge zeigt nach +x.
function panelGateGeo() {
    if (GS_GEO) return GS_GEO;
    const a = cyl(0.04, 0.045, 1.7, 6); a.translate(0, 0.95, 0);
    const b = cyl(0.04, 0.045, 1.7, 6); b.translate(0.8, 0.95, 0);
    const f = box(0.8, 0.5, 0.025); f.translate(0.4, 1.45, 0);
    GS_GEO = mergeSimple([a.toNonIndexed(), b.toNonIndexed(), f.toNonIndexed()]);
    return GS_GEO;
}
function mergeSimple(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.count * 3; g.dispose(); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return out;
}
function crowdGeo() {
    if (CROWD_GEO) return CROWD_GEO;
    const body = new THREE.CapsuleGeometry(0.13, 0.4, 2, 6); body.translate(0, 0.36, 0);
    const head = new THREE.SphereGeometry(0.1, 6, 5); head.translate(0, 0.8, 0);
    CROWD_GEO = mergeSimple([body.toNonIndexed(), head.toNonIndexed()]);
    return CROWD_GEO;
}
function bannerTex(text, bg, fg) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
    const c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, 512, 96);
    c.fillStyle = fg; c.font = '900 64px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 256, 52);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}

/**
 * Wettkampfstrecke bauen.
 * @param {string} type      'race_sl' | 'race_gs' | 'race_dh'
 * @param {object} [o]
 * @param {(z:number)=>number} [o.bend]    seitlicher Versatz der Pistenmitte bei z (Modell-x)
 * @param {(x:number,z:number)=>number} [o.ground]  Bodenhöhe relativ zum Ursprung der Gruppe
 * @param {number} [o.stand]  Ausbaustufe der Tribünen (Index in STANDS)
 */
export function makeCompCourse(type, o = {}) {
    const c = COURSES[type], hl = c.len / 2, bend = o.bend || (() => 0), gy = o.ground || (() => 0);
    const lvl = Math.max(0, Math.min(STANDS.length - 1, o.stand | 0)), st = STANDS[lvl], seatAt = [];
    const g = new THREE.Group();
    const b = bin(), ln = bin();
    const P = (x, z, y = 0) => { const bx = x + bend(z); return [bx, gy(bx, z) + y, z]; };
    const put = (geo, col, x, z, y = 0, ry = 0) => { const p = P(x, z, y); b.add(geo, col, p[0], p[1], p[2], 0, ry, 0); };
    const netCol = type === 'race_dh' ? NET_A : NET_B, netH = type === 'race_dh' ? 1.5 : 1.0;

    // ---------- Fangzäune: Pfosten und drei Bänder je Seite, dem Boden nach ----------
    const segL = type === 'race_dh' ? 5 : 4;
    for (const sx of [-1, 1]) {
        let prev = null;
        for (let z = -hl + 1; z <= hl + 0.01; z += segL) {
            const p = P(sx * c.w, z);
            b.add(cyl(0.035, 0.035, netH + 0.15, 4), DARK, p[0], p[1] + (netH + 0.15) / 2, p[2]);
            if (prev) for (const f of [0.2, 0.6, 1]) b.beam([prev[0], prev[1] + netH * f, prev[2]], [p[0], p[1] + netH * f, p[2]], f === 1 ? 0.035 : 0.022, netCol, 3);
            prev = p;
        }
    }
    // ---------- Starthaus mit Startschranke ----------
    {
        const z0 = -hl + 0.2;
        put(box(3.0, 0.14, 2.4), WOOD, 0, z0, 0.07);
        for (const sx of [-1.4, 1.4]) for (const dz of [-1.1, 1.1]) put(box(0.14, 2.2, 0.14), WOOD, sx, z0 + dz, 1.1);
        put(box(3.0, 2.0, 0.1), WOOD, 0, z0 - 1.15, 1.1);
        for (const sx of [-1.45, 1.45]) put(box(0.1, 1.0, 2.3), WOOD, sx, z0, 0.6);
        put(box(3.5, 0.12, 2.9), DARK, 0, z0, 2.28);
        put(box(3.6, 0.16, 3.0), SNOW, 0, z0, 2.42);
        for (const sx of [-0.55, 0.55]) put(cyl(0.04, 0.04, 0.6, 6), STEEL, sx, z0 + 1.5, 0.3);      // Startschranke
        put(box(1.1, 0.04, 0.04), RED, 0, z0 + 1.5, 0.45);
    }
    // ---------- Ziel: Bogen, Tribüne, Anzeigetafel, Zielraum ----------
    const zf = hl - FINISH;
    for (const sx of [-1, 1]) { put(box(0.5, 4.2, 0.5), DARK, sx * (c.w - 0.5), zf, 2.1); put(box(0.7, 0.2, 0.7), SNOW, sx * (c.w - 0.5), zf, 4.3); }
    put(box(c.w * 2 - 0.5, 0.22, 0.3), DARK, 0, zf, 4.1);
    {
        // Tribünen am Hang: in Abschnitten gebaut, jeder steht auf seiner Geländehöhe – sie treppen sich den Hang hinunter.
        // Reihen steigen nach außen an; hinten Rückwand, bei den kleinen Stufen ein Dach, bei den großen Lichtmasten.
        const RW = 0.85, RH = 0.4, z1 = zf - 0.6, z0 = z1 - st.len, nSeg = Math.max(2, Math.round(st.len / 4.5)), sl = st.len / nSeg;
        for (const sx of st.both ? [-1, 1] : [-1]) {
            for (let k = 0; k < nSeg; k++) {
                const zc = z0 + (k + 0.5) * sl, x0 = sx * (c.w + 1.4), base = P(x0, zc)[1], bx = bend(zc);
                for (let r = 0; r < st.rows; r++) {
                    const h = 0.45 + r * RH, x = x0 + sx * r * RW + bx;
                    b.add(box(RW, h + 1.6, sl - 0.06), r % 2 ? 0xaab3bd : 0x8a949f, x, base + (h - 1.6) / 2, zc);
                    for (let j = 0; j < Math.floor(sl / 0.72); j++) seatAt.push([x, base + h, zc - sl / 2 + 0.36 + j * 0.72]);
                }
                const top = 0.45 + st.rows * RH, xb = x0 + sx * (st.rows * RW - 0.3) + bx;
                b.add(box(0.14, top + 2.9, sl - 0.06), k % 2 ? netCol : STEEL, xb, base + (top - 0.3) / 2, zc);       // Rückwand
                if (lvl < 2) {
                    const wR = st.rows * RW + 0.6;
                    b.add(box(wR, 0.12, sl + 0.2), netCol, x0 + sx * (wR / 2 - 0.6) + bx, base + top + 1.25, zc);
                    b.add(box(wR + 0.1, 0.14, sl + 0.3), SNOW, x0 + sx * (wR / 2 - 0.6) + bx, base + top + 1.38, zc);
                    if (k === 0 || k === nSeg - 1) b.add(box(0.12, top + 1.3, 0.12), STEEL, x0 - sx * 0.5 + bx, base + (top + 1.3) / 2 - 0.2, zc + (k ? sl / 2 : -sl / 2));
                } else if (k === 0 || k === nSeg - 1 || (lvl >= 4 && k === (nSeg >> 1))) {
                    const mh = top + 5 + lvl;                                                                         // Lichtmast
                    b.add(cyl(0.09, 0.14, mh, 6), STEEL, xb + sx * 0.3, base + mh / 2 - 0.5, zc);
                    b.add(box(0.3, 0.9, 1.8), DARK, xb + sx * 0.2, base + mh - 0.4, zc);
                    b.add(box(0.06, 0.7, 1.6), 0xfef3c7, xb + sx * 0.02, base + mh - 0.4, zc);
                }
            }
        }
    }
    {
        const sx = c.w + 1.6;                                       // Anzeigetafel
        for (const dx of [-1.3, 1.3]) put(box(0.16, 3.6, 0.16), STEEL, sx + dx, zf + 0.5, 1.8);
        put(box(3.2, 1.7, 0.18), DARK, sx, zf + 0.5, 3.0);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) if ((r * 3 + k) % 4) put(box(0.26, 0.2, 0.05), r ? 0xfacc15 : 0xf8fafc, sx - 1.2 + k * 0.4, zf + 0.62, 3.45 - r * 0.45);
    }
    if (type !== 'race_sl') {                                       // Kameraturm auf halber Strecke
        const tz = 0, sx = c.w + 1.8;
        for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) put(box(0.08, 4.4, 0.08), STEEL, sx + dx, tz + dz, 2.2);
        put(box(1.6, 0.1, 1.6), DARK, sx, tz, 4.4);
        put(box(1.6, 0.6, 0.06), netCol, sx - 0.0, tz + 0.8, 4.75);
        put(box(0.3, 0.3, 0.6), DARK, sx - 0.4, tz, 5.0);
    }
    // Außenstangen beim Slalom (stehen fest, niemand fährt sie an)
    const gates = courseGates(type);
    if (type === 'race_sl') for (const gt of gates) put(cyl(0.04, 0.045, 1.75, 6), gt.i % 2 ? BLUE : RED, gt.side * (c.off + 2.3), gt.z, 0.9);

    const solid = b.mesh(TINT); solid.userData.keep = true; g.add(solid);

    // ---------- Linien im Schnee: gestrichelte Ideallinie, Start- und Ziellinie ----------
    {
        const dash = (x0, z0, x1, z1, wd, col) => {
            const a = P(x0, z0, 0.07), q = P(x1, z1, 0.07), dx = q[0] - a[0], dz = q[2] - a[2], L = Math.hypot(dx, dz) || 1;
            const geo = new THREE.PlaneGeometry(wd, L); geo.rotateX(-Math.PI / 2);
            const pos = geo.attributes.position;                    // der Neigung nach kippen
            for (let i = 0; i < pos.count; i++) pos.setY(i, (pos.getZ(i) / L) * (q[1] - a[1]));
            ln.add(geo, col, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2, 0, Math.atan2(dx, dz), 0);
        };
        const dz = type === 'race_dh' ? 2.4 : 1.6;
        for (let z = -hl + LEAD - 2; z < zf - 1; z += dz) dash(courseLine(type, z), z, courseLine(type, z + dz * 0.5), z + dz * 0.5, 0.16, BLUE);
        const nq = Math.round(c.w * 2 / 0.6);
        for (let k = 0; k < nq; k++) for (let r = 0; r < 2; r++) dash(-c.w + 0.3 + k * 0.6, zf + r * 0.3 - 0.3, -c.w + 0.3 + k * 0.6, zf + r * 0.3, 0.6, (k + r) % 2 ? 0x111111 : 0xffffff);
        dash(0, -hl + 1.9, 0, -hl + 2.1, c.w * 1.2, RED);
        const lm = new THREE.Mesh(ln.geo(), LINE); lm.userData.keep = true; lm.renderOrder = 2; g.add(lm);
    }
    // ---------- Banner ----------
    const banner = (text, bg, wd, z, y) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, wd * 0.19), new THREE.MeshBasicMaterial({ map: bannerTex(text, bg, '#ffffff'), }));
        const p = P(0, z, y); m.position.set(p[0], p[1], p[2] - 0.02); m.rotation.y = Math.PI; m.userData.keep = true; g.add(m);
        const m2 = new THREE.Mesh(m.geometry, m.material); m2.position.set(p[0], p[1], p[2] + 0.02); m2.userData.keep = true; g.add(m2);      // von beiden Seiten lesbar
    };
    banner('START · ' + c.name.toUpperCase(), '#0f172a', 3.4, -hl + 1.5, 2.75);
    banner('ZIEL', '#dc2626', c.w * 2 - 1.4, zf, 3.55);

    // ---------- Tore: jede Stange einzeln, damit sie kippen kann ----------
    const poles = [];
    for (const gt of gates) {
        const col = gt.i % 2 ? BLUE : RED;
        const m = new THREE.Mesh(type === 'race_sl' ? slalomPoleGeo() : panelGateGeo(), POLE_MAT[col]);
        const p = P(gt.side * c.off, gt.z);
        const piv = new THREE.Group(); piv.position.set(p[0], p[1], p[2]);
        if (type !== 'race_sl' && gt.side > 0) m.scale.x = -1;       // Flagge zeigt nach INNEN: die äußere Stange steht bei `off`, gefahren wird außen um sie herum
        m.castShadow = true; piv.add(m); piv.userData.keep = true; g.add(piv);
        poles.push({ piv, a: 0, w: 0, yaw: 0 });
    }
    if (type !== 'race_sl') for (const q of poles) q.piv.children[0].material.side = THREE.DoubleSide;

    // ---------- Zuschauer: nur während eines Wettkampfs ----------
    let crowd = null, crowdN = 0;
    const crowdAt = [];
    {
        for (const q of seatAt) crowdAt.push(q);
        const onG = (x, z) => crowdAt.push(P(x, z, 0));
        for (let z = zf - 18; z < zf + 1; z += 0.8) if (!st.both) onG(c.w + 0.55, z);
        for (let z = -hl + 8; z < zf - Math.max(20, st.len + 2); z += (type === 'race_dh' ? 5 : 3.1) / (1 + lvl * 0.5)) onG((Math.round(z * 3) % 2 ? 1 : -1) * (c.w + 0.6), z);
        crowdN = crowdAt.length;
        crowd = new THREE.InstancedMesh(crowdGeo(), CROWD_MAT, crowdN);
        const cols = [0xe11d48, 0x2563eb, 0xfacc15, 0x10b981, 0xf97316, 0xf1f5f9, 0x7c3aed, 0x0ea5e9], col = new THREE.Color();
        for (let i = 0; i < crowdN; i++) crowd.setColorAt(i, col.set(cols[(i * 7 + (i >> 2)) % cols.length]));
        crowd.visible = false; crowd.userData.keep = true; crowd.frustumCulled = false; g.add(crowd);
    }
    const mtx = new THREE.Matrix4();
    const setCrowd = (t) => {
        for (let i = 0; i < crowdN; i++) {
            const p = crowdAt[i];
            const hop = Math.max(0, Math.sin(t * 5 + i * 1.7)) * (i % 3 === 0 ? 0.14 : 0.04);
            mtx.makeTranslation(p[0], p[1] + hop, p[2]); crowd.setMatrixAt(i, mtx);
        }
        crowd.instanceMatrix.needsUpdate = true;
    };
    setCrowd(0);

    let last = 0, live = 0;
    g.userData.gates = gates.map(gt => ({ i: gt.i, z: gt.z, x: gt.side * c.off + bend(gt.z), side: gt.side }));
    g.userData.course = type; g.userData.stand = lvl; g.userData.seats = st.seats;
    /** Stange i umstoßen; `dir` = Fahrtrichtung in Modellkoordinaten (Winkel um y, 0 = bergab). */
    g.userData.knock = (i, dir = 0, power = 1) => {
        const q = poles[i]; if (!q) return;
        q.yaw = dir; q.w = Math.max(q.w, 15 * power); live = 3;
    };
    g.userData.setCrowd = (on) => { crowd.visible = !!on; };
    g.userData.update = (t) => {
        const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
        if (crowd.visible) setCrowd(t);
        if (live <= 0) return;
        live -= dt;
        for (const q of poles) {
            if (q.a === 0 && q.w === 0) continue;
            q.w += (-48 * q.a - 4.2 * q.w) * dt; q.a += q.w * dt;
            if (q.a > 1.45) { q.a = 1.45; q.w *= -0.3; }             // schlägt auf den Schnee
            if (q.a < -0.5) { q.a = -0.5; q.w *= -0.3; }
            if (live <= 0 || (Math.abs(q.a) < 0.004 && Math.abs(q.w) < 0.03)) { q.a = 0; q.w = 0; }
            q.piv.rotation.set(0, q.yaw, 0); q.piv.children[0].rotation.x = q.a; q.piv.children[0].rotation.y = -q.yaw;
        }
    };
    return g;
}
