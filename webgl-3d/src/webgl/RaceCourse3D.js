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
    race_sl: { disc: 'sl', name: 'Slalom',       len: 84,  step: 11,  off: 0.7,  amp: 1.1, w: 3.9, par: 1.42, tol: 0.3 },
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

/**
 * Torfolge und Ideallinie einer GEBAUTEN Strecke, an den Pistenbogen angepasst (`bend(z)` → Modell-x der Pistenmitte).
 * Ohne Bogen (und immer beim Slalom) stehen die Tore im Wechsel wie in `courseGates`. Riesenslalom und Abfahrt nehmen
 * die Kurven der Piste in die Kurssetzung auf: dreht die Piste an einem Tor kräftig, steht die Stange dort auf der
 * INNENSEITE des Bogens (auch mehrere Tore hintereinander auf derselben Seite, wie in einer langen Kurve einer echten
 * Abfahrt), und die Linie schwingt dort weniger aus – die Kurve fährt schon die Piste. Wo die Piste schräg zur
 * geraden Achse läuft, werden Querabstände um `k` gestreckt, damit Zaun, Stange und Linie quer zur PISTE ihr Maß behalten.
 * Modell, Zeitnahme, Gäste und Lenkhilfe lesen dieses eine Ergebnis.
 */
export function courseLayout(type, bend) {
    const c = COURSES[type], n = courseGateCount(type), hl = c.len / 2, z0 = -hl + LEAD, z1 = hl - LEAD, dz = (z1 - z0) / n;
    const nat = !!bend && type !== 'race_sl', bd = bend || (() => 0), cl = (z) => Math.max(-hl, Math.min(hl, z));
    const k = (z) => nat ? Math.min(1.8, Math.hypot(1, (bd(cl(z + 2)) - bd(cl(z - 2))) / (cl(z + 2) - cl(z - 2)))) : 1;
    const gates = [];
    for (let i = 0; i < n; i++) {
        const z = z0 + (i + 0.5) * dz, alt = i === 0 ? 1 : -gates[i - 1].side;
        const d = nat ? bd(cl(z - dz)) - 2 * bd(z) + bd(cl(z + dz)) : 0, ad = Math.abs(d);     // so weit biegt die Piste von Tor zu Tor ab
        const sNat = d > 0 ? -1 : 1, strong = ad > c.amp * 2.2, side = strong ? sNat : alt, kz = k(z);
        const amp = side === sNat ? Math.max(c.off + 0.45, Math.min(c.amp, c.amp - ad / 4)) : c.amp;
        gates.push({ i, z, side, off: c.off * kz, amp: amp * kz, nat: strong });
    }
    const pts = [{ z: z0, v: 0 }, ...gates.map(gt => ({ z: gt.z, v: gt.side * gt.amp })), { z: z1, v: 0 }];
    const line = (z) => {
        if (z <= z0 || z >= z1) return 0;
        let j = 0; while (j < pts.length - 2 && pts[j + 1].z < z) j++;
        const a = pts[j], b = pts[j + 1], t = (z - a.z) / (b.z - a.z);
        return a.v + (b.v - a.v) * (0.5 - 0.5 * Math.cos(Math.PI * t));
    };
    return { gates, line, k, step: dz };
}

// ===== SPRUNGKANTEN DER ABFAHRT =====
// Geländeübergänge wie auf echten Abfahrten: der Schnee steigt über `rise` Kacheln sanft an und bricht an der Kante
// über `drop` Kacheln ab – mit Renntempo fliegt man dort 20 bis 30 m weit. Die Kanten liegen kurz NACH einem Tor
// (dort läuft die Linie gerade), damit bis zum nächsten Tor Platz zum Landen bleibt. Reine Schneeform über der
// Piste: Modell (Zäune, Tore, Schneefläche), Fahrfläche der Spielfigur und der Gäste lesen `courseBump`.
export const DH_JUMP = { h: 1.8, rise: 24, drop: 3.2, after: 6, at: [1, 4] };
const sm01 = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const JUMPS = {};
/** Lage der Sprungkanten längs (Modell-z). */
export function courseJumps(type) {
    if (JUMPS[type]) return JUMPS[type];
    const out = [];
    if (type === 'race_dh') { const gs = courseGates(type); for (const i of DH_JUMP.at) if (gs[i]) out.push(gs[i].z + DH_JUMP.after); }
    return (JUMPS[type] = out);
}
/** Höhe der Schneeform über der Piste: z längs, x quer zur Pistenmitte (beides in Kacheln). */
export function courseBump(type, z, x) {
    const js = courseJumps(type);
    if (!js.length) return 0;
    const wf = 1 - sm01((Math.abs(x) - (COURSES[type].w - 0.9)) / 1.5);
    if (wf <= 0) return 0;
    let y = 0;
    for (const zc of js) {
        const d = z - zc;
        if (d < -DH_JUMP.rise || d > DH_JUMP.drop) continue;
        y += d <= 0 ? DH_JUMP.h * (1 + d / DH_JUMP.rise) ** 2 : DH_JUMP.h * (1 - sm01(d / DH_JUMP.drop));
    }
    return y * wf;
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
// Werbung auf der Torflagge: kleiner weißer Schriftzug einer erfundenen Marke in der Mitte des Tuchs, von beiden Seiten
// lesbar (zwei Flächen knapp vor und hinter dem Tuch, EIN Netz). Hängt am Kippgelenk und kippt mit.
let AD_GEO = null; const AD_MAT = [];
function flagAdGeo() {
    if (AD_GEO) return AD_GEO;
    const a = new THREE.PlaneGeometry(0.66, 0.24), b = new THREE.PlaneGeometry(0.66, 0.24);
    a.translate(0, 0, 0.016); b.rotateY(Math.PI); b.translate(0, 0, -0.016);
    const pos = new Float32Array(36), nor = new Float32Array(36), uv = new Float32Array(24);
    [a.toNonIndexed(), b.toNonIndexed()].forEach((q, i) => { pos.set(q.attributes.position.array, i * 18); nor.set(q.attributes.normal.array, i * 18); uv.set(q.attributes.uv.array, i * 12); });
    AD_GEO = new THREE.BufferGeometry();
    AD_GEO.setAttribute('position', new THREE.BufferAttribute(pos, 3)); AD_GEO.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); AD_GEO.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return AD_GEO;
}
function flagAdMat(i) {
    if (AD_MAT[i]) return AD_MAT[i];
    const c = document.createElement('canvas'); c.width = 280; c.height = 100;
    const x = c.getContext('2d'), text = SPONSORS[i][0];
    x.clearRect(0, 0, 280, 100); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let px = 58; x.font = `900 ${px}px Arial, Helvetica, sans-serif`;
    while (x.measureText(text).width > 262 && px > 18) { px -= 2; x.font = `900 ${px}px Arial, Helvetica, sans-serif`; }
    x.fillText(text, 140, 50); x.fillRect(140 - 110, 50 + px * 0.58, 220, 5);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return (AD_MAT[i] = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }));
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

// ===== WETTKAMPF-AUSSTATTUNG =====
// Was nur am Wettkampftag steht: Werbebanden (erfundene Marken), Fahnen, aufgeblasene Bögen, Flutlichtmasten mit
// Lichtkegeln, Videowand. `eventKit` baut daraus EINE Gruppe (wenige Netze); `setNight` regelt die Lichtkegel.
const SPONSORS = [['ALMRAUSCH', '#0f766e'], ['GIPFELBRÄU', '#b45309'], ['KABINE 4', '#7c3aed'], ['FIRNWERK', '#1d4ed8'], ['SCHNEEFUNK TV', '#be123c'], ['ATOMIK', '#111827'], ['VÖLKEL', '#15803d']];
const SPON_MAT = [];
const sponMat = (i) => SPON_MAT[i] || (SPON_MAT[i] = new THREE.MeshBasicMaterial({ map: bannerTex(SPONSORS[i][0], SPONSORS[i][1], '#ffffff'), side: THREE.DoubleSide }));
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const LAMP = new THREE.MeshBasicMaterial({ color: 0xfff6d5 });
const FLAGS = [0xe11d48, 0xfacc15, 0x2563eb, 0xf8fafc, 0x10b981, 0xf97316];
const _up = new THREE.Vector3(0, 1, 0), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _s1 = new THREE.Vector3(1, 1, 1);
/** Viereck-Netz mit UVs aus [p0, p1, Höhe] (Unterkante von p0 nach p1). */
function quadGeo(list) {
    const pos = [], uv = [], idx = [];
    list.forEach(([a, b, h], k) => {
        pos.push(a[0], a[1], a[2], b[0], b[1], b[2], b[0], b[1] + h, b[2], a[0], a[1] + h, a[2]);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
}
/**
 * @param {object} o  boards: [[p0, p1]] · masts: [[Fuß, Ziel am Boden]] · flags: [Fuß] · arches: [[Fuß, Radius, Farbe, Drehung]]
 *                    screen: [links unten, rechts unten, Höhe, Text]
 */
export function eventKit(o) {
    const g = new THREE.Group(), b = bin(), gl = bin(), lamps = [];
    const per = SPONSORS.map(() => []);
    (o.boards || []).forEach((q, k) => per[(k * 3 + (k >> 2)) % SPONSORS.length].push([q[0], q[1], 0.85]));
    per.forEach((l, i) => { if (l.length) { const m = new THREE.Mesh(quadGeo(l), sponMat(i)); g.add(m); } });
    for (const [f, t] of o.masts || []) {
        const H = 7.2, top = [f[0], f[1] + H, f[2]];
        b.add(cyl(0.07, 0.12, H, 6), STEEL, f[0], f[1] + H / 2, f[2]);
        b.add(box(1.5, 0.12, 0.12), STEEL, top[0], top[1], top[2]);
        _va.set(top[0], top[1], top[2]); _vb.set(t[0], t[1], t[2]);
        const len = _va.distanceTo(_vb), dir = _va.clone().sub(_vb).normalize();
        _q.setFromUnitVectors(_up, dir);
        const head = box(1.3, 0.34, 0.5); head.applyMatrix4(_m4.compose(_va.clone().addScaledVector(dir, -0.2), _q, _s1)); lamps.push(head.toNonIndexed());
        const cone = cyl(0.3, 3.4, len, 14, 1, true); cone.applyMatrix4(_m4.compose(_va.clone().add(_vb).multiplyScalar(0.5), _q, _s1)); gl.add(cone, 0xfff0c0);
        const pool = new THREE.CircleGeometry(3.6, 18); pool.rotateX(-Math.PI / 2); gl.add(pool, 0xfff0c0, t[0], t[1] + 0.12, t[2]);
    }
    (o.flags || []).forEach((f, k) => {
        b.add(cyl(0.035, 0.045, 3.4, 5), STEEL, f[0], f[1] + 1.7, f[2]);
        b.add(box(0.03, 0.62, 0.95), FLAGS[k % FLAGS.length], f[0], f[1] + 3.0, f[2] + 0.5);
    });
    for (const [f, r, col, ry] of o.arches || []) {
        const t = new THREE.TorusGeometry(r, 0.34, 7, 22, Math.PI);
        b.add(t, col, f[0], f[1] - 0.1, f[2], 0, ry || 0, 0);
        for (const sx of [-1, 1]) b.add(cyl(0.44, 0.5, 0.5, 8), 0xf8fafc, f[0] + Math.cos(ry || 0) * sx * r, f[1] + 0.25, f[2] - Math.sin(ry || 0) * sx * r);
    }
    if (o.screen) {
        const [a, q, h, text, lift = 3] = o.screen;
        for (const p of [a, q]) b.add(box(0.22, h + lift + 0.6, 0.22), DARK, p[0], p[1] + (h - lift - 0.6) / 2, p[2]);
        const m = new THREE.Mesh(quadGeo([[a, q, h]]), new THREE.MeshBasicMaterial({ map: screenTex(text), side: THREE.DoubleSide }));
        g.add(m);
    }
    const solid = b.mesh(TINT); solid.castShadow = false; g.add(solid);
    if (lamps.length) g.add(new THREE.Mesh(mergeSimple(lamps), LAMP));
    if ((o.masts || []).length) { const m = new THREE.Mesh(gl.geo(), GLOW); m.renderOrder = 3; g.add(m); }
    g.traverse(q => { q.userData.keep = true; });
    return g;
}
/** Helligkeit der Lichtkegel: tagsüber ein Hauch, bei Dunkelheit kräftig. */
export const setEventNight = (dark) => { GLOW.opacity = 0.035 + 0.19 * Math.max(0, Math.min(1, dark)); };
function screenTex(text) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
    const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 512, 192);
    gr.addColorStop(0, '#0b1220'); gr.addColorStop(1, '#1e3a8a'); c.fillStyle = gr; c.fillRect(0, 0, 512, 192);
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(46, 46, 14, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 40px system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText('LIVE', 72, 48);
    c.font = '900 58px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(text, 256, 124, 480);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
/**
 * Ausstattung für Anlagen ohne eigene Strecke (Schießstand, Halfpipe, Schanze): Zuschauer, Banden, Fahnen und
 * Flutlicht im Ring um die Anlage. `ground(x, z)` = Bodenhöhe relativ zur Gruppe, `skip(x, z)` = dort steht niemand.
 */
export function makeVenueDressing(R, ground, skip, text) {
    const g = new THREE.Group(), at = [], boards = [], masts = [], flags = [];
    const P = (x, z, y = 0) => [x, ground(x, z) + y, z];
    for (let row = 0; row < 3; row++) {
        const r = R + 0.8 + row * 0.75, n = Math.floor(r * 6.28 / 0.72);
        for (let k = 0; k < n; k++) { const a = (k + row * 0.5) / n * 6.283, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!skip(x, z)) at.push(P(x, z)); }
    }
    const nb = Math.max(8, Math.round(R * 6.28 / 5.2));
    for (let k = 0; k < nb; k++) {
        const a0 = (k + 0.08) / nb * 6.283, a1 = (k + 0.92) / nb * 6.283, mx = Math.sin((a0 + a1) / 2) * R, mz = Math.cos((a0 + a1) / 2) * R;
        if (skip(mx, mz)) continue;
        boards.push([P(Math.sin(a0) * R, Math.cos(a0) * R, 0.1), P(Math.sin(a1) * R, Math.cos(a1) * R, 0.1)]);
        if (k % 2 === 0) flags.push(P(Math.sin(a0) * (R + 0.2), Math.cos(a0) * (R + 0.2)));
    }
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * 6.283, x = Math.sin(a) * (R + 3.2), z = Math.cos(a) * (R + 3.2); if (!skip(x, z)) masts.push([P(x, z), P(x * 0.45, z * 0.45)]); }
    let scr = null;
    for (let k = 0; k < 12 && !scr; k++) { const a = k / 12 * 6.283 + 0.4, x = Math.sin(a) * (R + 4.2), z = Math.cos(a) * (R + 4.2); if (!skip(x, z)) scr = [P(x - Math.cos(a) * 2.6, z + Math.sin(a) * 2.6, 2.4), P(x + Math.cos(a) * 2.6, z - Math.sin(a) * 2.6, 2.4), 2.0, text, 2.4]; }
    g.add(eventKit({ boards, masts, flags, screen: scr }));
    const crowd = new THREE.InstancedMesh(crowdGeo(), CROWD_MAT, at.length), col = new THREE.Color(), mtx = new THREE.Matrix4();
    for (let i = 0; i < at.length; i++) crowd.setColorAt(i, col.set(CROWD_COLS[(i * 7 + (i >> 2)) % CROWD_COLS.length]));
    crowd.frustumCulled = false; g.add(crowd);
    g.userData.update = (t) => {
        for (let i = 0; i < at.length; i++) { const p = at[i]; mtx.makeTranslation(p[0], p[1] + Math.max(0, Math.sin(t * 5 + i * 1.7)) * (i % 3 === 0 ? 0.14 : 0.04), p[2]); crowd.setMatrixAt(i, mtx); }
        crowd.instanceMatrix.needsUpdate = true;
    };
    g.userData.update(0); g.userData.count = at.length;
    return g;
}
const CROWD_COLS = [0xe11d48, 0x2563eb, 0xfacc15, 0x10b981, 0xf97316, 0xf1f5f9, 0x7c3aed, 0x0ea5e9];

/**
 * Zuschauer ENTLANG einer Strecke (Biathlon-Rundkurs und Strafrunde, Dez. 2026 – Wunsch: „die Zuschauer sollen sich an der
 * gesamten Langlaufstrecke aufstellen“). `lines` = [{ pts: [{x, z}…] (Weltkoordinaten), sides: [-1, 1] oder [1], dens: 0…1 }];
 * Zuschauer stehen in lockerer Reihe `off` neben der Spur, dazu Werbebanden alle paar Meter. `ground(x, z)` = Bodenhöhe (Welt),
 * `skip(x, z)` = dort steht niemand (Piste, Wasser, Gebäude). Alle Zuschauer sind EIN Instanz-Netz.
 */
export function makeTrackCrowd(lines, ground, skip) {
    const g = new THREE.Group(), at = [], boards = [];
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const L of lines) {
        const P = L.pts; if (!P || P.length < 2) continue;
        // gleichmäßig nachrastern: alle 0,75 Einheiten ein Platz
        let acc = 0, bAcc = 0;
        for (let i = 1; i < P.length; i++) {
            const ax = P[i - 1].x, az = P[i - 1].z, dx = P[i].x - ax, dz = P[i].z - az, len = Math.hypot(dx, dz);
            if (len < 1e-4) continue;
            const nx = dz / len, nz = -dx / len;
            for (let u = (0.75 - acc) % 0.75; u < len; u += 0.75) {
                const x = ax + dx * u / len, z = az + dz * u / len;
                for (const sd of L.sides) {
                    if (rnd() > (L.dens ?? 0.7)) continue;
                    const off = (L.off || 2.3) + rnd() * 0.5, px = x + nx * off * sd, pz = z + nz * off * sd;
                    if (skip(px, pz)) continue;
                    at.push([px, ground(px, pz), pz]);
                    if (rnd() < 0.35) { const o2 = off + 0.75, qx = x + nx * o2 * sd, qz = z + nz * o2 * sd; if (!skip(qx, qz)) at.push([qx, ground(qx, qz), qz]); }   // zweite Reihe
                }
            }
            acc = (acc + len) % 0.75;
            // Banden außen, je rund 5 Einheiten ein Stück mit Lücke
            bAcc += len;
            if (bAcc > 5.2 && L.boards !== false) {
                bAcc = 0;
                const sd = L.sides[0], o = (L.off || 2.3) - 0.6;
                const p0x = P[i - 1].x + nx * o * sd, p0z = P[i - 1].z + nz * o * sd, p1x = P[i].x + nx * o * sd, p1z = P[i].z + nz * o * sd;
                if (!skip((p0x + p1x) / 2, (p0z + p1z) / 2)) boards.push([[p0x, ground(p0x, p0z) + 0.1, p0z], [p1x, ground(p1x, p1z) + 0.1, p1z]]);
            }
        }
    }
    const flags = boards.filter((q, k) => k % 2 === 0).map(q => [q[0][0], q[0][1] - 0.1, q[0][2]]);     // Fahne an jeder zweiten Bande
    if (boards.length) g.add(eventKit({ boards, masts: [], flags, screen: null }));
    const crowd = new THREE.InstancedMesh(crowdGeo(), CROWD_MAT, Math.max(1, at.length)), col = new THREE.Color(), mtx = new THREE.Matrix4();
    crowd.count = at.length;
    for (let i = 0; i < at.length; i++) crowd.setColorAt(i, col.set(CROWD_COLS[(i * 7 + (i >> 2)) % CROWD_COLS.length]));
    crowd.frustumCulled = false; g.add(crowd);
    g.userData.update = (t) => {
        for (let i = 0; i < at.length; i++) { const p = at[i]; mtx.makeTranslation(p[0], p[1] + Math.max(0, Math.sin(t * 5 + i * 1.7)) * (i % 3 === 0 ? 0.14 : 0.04), p[2]); crowd.setMatrixAt(i, mtx); }
        crowd.instanceMatrix.needsUpdate = true;
    };
    g.userData.update(0); g.userData.count = at.length;
    return g;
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
    const lay = courseLayout(type, o.bend || null);             // Tore und Linie folgen dem Pistenbogen
    const lvl = Math.max(0, Math.min(STANDS.length - 1, o.stand | 0)), st = STANDS[lvl], seatAt = [];
    const g = new THREE.Group();
    const b = bin(), ln = bin();
    const P = (x, z, y = 0) => { const bx = x + bend(z); return [bx, gy(bx, z) + courseBump(type, z, x) + y, z]; };
    const put = (geo, col, x, z, y = 0, ry = 0) => { const p = P(x, z, y); b.add(geo, col, p[0], p[1], p[2], 0, ry, 0); };
    const netCol = type === 'race_dh' ? NET_A : NET_B, netH = type === 'race_dh' ? 1.5 : 1.0;

    // ---------- Fangzäune: Pfosten und drei Bänder je Seite, dem Boden nach ----------
    const segL = type === 'race_dh' ? 5 : 4;
    for (const sx of [-1, 1]) {
        let prev = null;
        for (let z = -hl + 1; z <= hl + 0.01; z += segL) {
            const p = P(sx * c.w * lay.k(z), z);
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
    const gates = lay.gates;
    if (type === 'race_sl') for (const gt of gates) put(cyl(0.04, 0.045, 1.75, 6), gt.i % 2 ? BLUE : RED, gt.side * (gt.off + 2.3), gt.z, 0.9);

    const solid = b.mesh(TINT); solid.userData.keep = true; g.add(solid);

    // ---------- Sprungkanten: glatte Schneeform über der Piste, am Rand durchsichtig auslaufend ----------
    if (o.snowMat) for (const zc of courseJumps(type)) {
        const ST = 0.5, z0 = zc - DH_JUMP.rise - 1, nz = Math.round((DH_JUMP.rise + DH_JUMP.drop + 2) / ST), W = c.w + 1, nx = Math.round(W * 2 / ST);
        const pos = [], col = [], idx = [];
        for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
            const z = z0 + iz * ST, x = -W + ix * ST, h = courseBump(type, z, x), bx = x + bend(z), d = z - zc;
            pos.push(bx, gy(bx, z) + h + 0.07 * Math.min(1, h / 0.15), z);
            const lip = d > -0.6 && d <= 0.05 && Math.abs(x) < c.w - 0.9, ice = Math.min(1, h * 0.2);
            if (lip) col.push(0.16, 0.42, 0.84, Math.min(1, h / 0.14)); else col.push(0.95 - ice * 0.07, 0.97 - ice * 0.03, 1.0, Math.min(1, h / 0.14));
        }
        for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) { const a = iz * (nx + 1) + ix, q = a + 1, e = a + nx + 1, f = e + 1; idx.push(a, e, q, q, e, f); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
        geo.setIndex(idx); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, o.snowMat); m.receiveShadow = true; m.renderOrder = 2; m.userData.keep = true; g.add(m);
    }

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
        for (let z = -hl + LEAD - 2; z < zf - 1; z += dz) dash(lay.line(z), z, lay.line(z + dz * 0.5), z + dz * 0.5, 0.16, BLUE);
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
        const p = P(gt.side * gt.off, gt.z);
        const piv = new THREE.Group(); piv.position.set(p[0], p[1], p[2]);
        if (type !== 'race_sl' && gt.side > 0) m.scale.x = -1;       // Flagge zeigt nach INNEN: die äußere Stange steht bei `off`, gefahren wird außen um sie herum
        // `tip` kippt (children[0] des Gelenks) – Stangen UND Werbung hängen darin, sonst bleibt die Schrift beim Umkippen in der Luft stehen
        const tip = new THREE.Group(); tip.add(m);
        m.castShadow = true; piv.add(tip); piv.userData.keep = true; g.add(piv);
        if (type !== 'race_sl') { m.material.side = THREE.DoubleSide; const ad = new THREE.Mesh(flagAdGeo(), flagAdMat((gt.i * 3 + 1) % SPONSORS.length)); ad.position.set(gt.side > 0 ? -0.4 : 0.4, 1.45, 0); tip.add(ad); }
        poles.push({ piv, a: 0, w: 0, yaw: 0 });
    }

    // ---------- Zuschauer: nur während eines Wettkampfs ----------
    let crowd = null, crowdN = 0;
    const crowdAt = [];
    {
        for (const q of seatAt) crowdAt.push(q);
        const onG = (x, z) => crowdAt.push(P(x, z, 0));
        for (let z = zf - 18; z < zf + 1; z += 0.8) if (!st.both) onG(c.w + 0.55, z);
        // an der Strecke: beidseitig am Zaun, in Trauben (Lücken dazwischen), mit der Ausbaustufe dichter und in zwei Reihen
        const gap = (type === 'race_dh' ? 1.5 : 1.0) / (1 + lvl * 0.25), zEnd = zf - Math.max(20, st.len + 2);
        for (const sx of [-1, 1]) for (let z = -hl + 5, k = 0; z < zEnd; z += gap, k++) {
            if (Math.sin(z * 0.37 + sx * 1.3) + Math.sin(z * 0.11 + sx) < -0.75) continue;
            onG(sx * (c.w + 0.55 + (k % 3) * 0.12), z);
            if (lvl >= 1 && k % 2) onG(sx * (c.w + 1.25), z + 0.3);
        }
        for (let x = -2.4; x <= 2.4; x += 0.75) { onG(x, -hl - 1.9); onG(x + 0.3, -hl - 2.6); }      // Betreuer hinter dem Starthaus
        crowdN = crowdAt.length;
        crowd = new THREE.InstancedMesh(crowdGeo(), CROWD_MAT, crowdN);
        const cols = CROWD_COLS, col = new THREE.Color();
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

    // ---------- Wettkampftag: Banden, Fahnen, Bögen, Flutlicht, Videowand (nur solange der Wettkampf läuft) ----------
    let evG = null;
    const buildEvent = () => {
        const boards = [], masts = [], flags = [], arches = [];
        for (const sx of [-1, 1]) for (let z = -hl + 7 + (sx > 0 ? 4.5 : 0), k = 0; z < zf - 6; z += 9, k++) {
            boards.push([P(sx * (c.w - 0.06), z - 2, 0.12), P(sx * (c.w - 0.06), z + 2, 0.12)]);
            if (k % 2 === 0) flags.push(P(sx * (c.w + 0.3), z + 4.5));
        }
        for (let z = -hl + 10, k = 0; z < zf + 1; z += type === 'race_sl' ? 17 : 24, k++) { const sx = k % 2 ? 1 : -1; masts.push([P(sx * (c.w + 2.2 + (st.both || sx < 0 ? st.rows * 0.85 * (z > zf - st.len - 2 ? 1 : 0) : 0)), z), P(0, z + 1.5)]); }
        arches.push([P(0, -hl + LEAD - 0.5), c.w - 0.5, RED, 0]);
        if (type !== 'race_sl') arches.push([P(0, 4), c.w - 0.4, BLUE, 0]);
        evG = eventKit({ boards, masts, flags, arches, screen: [P(-c.w + 0.2, hl + 1.2, 3.1), P(c.w - 0.2, hl + 1.2, 3.1), 2.4, c.name.toUpperCase(), 3.1] });
        evG.userData.keep = true; (crowd.parent || g).add(evG);       // die Szene hängt die Teile in ihre eigene Gruppe um
    };

    let last = 0, live = 0;
    g.userData.gates = gates.map(gt => ({ i: gt.i, z: gt.z, x: gt.side * gt.off + bend(gt.z), side: gt.side }));
    g.userData.layout = lay;
    g.userData.course = type; g.userData.stand = lvl; g.userData.seats = st.seats;
    /** Stange i umstoßen; `dir` = Fahrtrichtung in Modellkoordinaten (Winkel um y, 0 = bergab). */
    g.userData.poles = poles;
    g.userData.knock = (i, dir = 0, power = 1) => {
        const q = poles[i]; if (!q) return;
        q.yaw = dir; q.w = Math.max(q.w, 15 * power); live = 3;
    };
    g.userData.setCrowd = (on) => { crowd.visible = !!on; if (on && !evG) buildEvent(); if (evG) evG.visible = !!on; };
    g.userData.setNight = (dark) => { if (evG && evG.visible) setEventNight(dark); };
    g.userData.jumps = courseJumps(type);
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
