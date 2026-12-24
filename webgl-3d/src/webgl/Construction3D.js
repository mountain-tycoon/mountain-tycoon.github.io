// Baustelle: alles, was während der Bauzeit um ein Gebäude oder eine Station steht und sich bewegt.
// Gittermast-Kran mit echtem Lastspiel (aufnehmen, schwenken, absetzen), Gerüst, das Etage für Etage mitwächst und am
// Ende wieder abgebaut wird, Bagger, Betonmischer, Baucontainer, Silo, Bauzaun, Flutlicht, Arbeiter, Schweißfunken,
// Richtbaum. Alles Feste ist EIN Netz mit Eckfarben (ein Material für alle Baustellen); beweglich sind nur wenige Gruppen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SITE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08 });
const COL = {
    crane: 0xf2b20f, craneDk: 0xc98a06, dark: 0x2b323b, steel: 0x8a94a0, conc: 0xa9adb3, wood: 0xb08652, woodDk: 0x7d5a34,
    white: 0xe9edf2, blue: 0x2f6fb3, red: 0xd0342c, orange: 0xf07a1a, vest: 0xf5d21a, glass: 0x1c2a38, dirt: 0x7a6248,
    gravel: 0x9b9488, net: 0x63c296, tarp: 0x78aae0, brick: 0xb5563c, skin: 0xe2b490, green: 0x2e6b3a, rust: 0x8c4a2f, snow: 0xf4f7fb
};
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();

/** Geometrie mit Eckfarbe in die Liste legen (an Ort x, y, z, gedreht um ry/rx/rz). */
function put(G, geo, col, x, y, z, ry = 0, rx = 0, rz = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);
    geo.applyMatrix4(_m);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    _c.setHex(col);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    G.push(geo);
}
const bx = (G, col, w, h, d, x, y, z, ry, rx, rz) => put(G, new THREE.BoxGeometry(w, h, d), col, x, y, z, ry, rx, rz);
const cy = (G, col, rt, rb, h, x, y, z, ry, rx, rz, seg = 10) => put(G, new THREE.CylinderGeometry(rt, rb, h, seg), col, x, y, z, ry, rx, rz);
/** Stab der Dicke t von a nach b. */
function beam(G, col, t, ax, ay, az, bx2, by, bz) {
    _d.set(bx2 - ax, by - ay, bz - az);
    const len = _d.length(); if (len < 1e-4) return;
    const geo = new THREE.BoxGeometry(t, len, t);
    _m.compose(_p.set((ax + bx2) / 2, (ay + by) / 2, (az + bz) / 2), _q.setFromUnitVectors(_up, _d.multiplyScalar(1 / len)), _s);
    geo.applyMatrix4(_m);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    _c.setHex(col);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    G.push(geo);
}
/** Liste zu einem Netz. */
function mesh(G, shadow = true) {
    const geo = mergeGeometries(G, false);
    for (const g of G) g.dispose();
    const m = new THREE.Mesh(geo, SITE_MAT);
    m.castShadow = shadow; m.receiveShadow = true;
    return m;
}
const sm = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// ===== KRAN =====
/** Turmdrehkran der Höhe H mit Ausleger J. Liefert Gruppe und die beweglichen Teile. */
function makeCrane(H, J) {
    const g = new THREE.Group(), G = [], m = 0.2, hs = 0.8, n = Math.max(3, Math.round(H / hs)), seg = H / n;
    // Fundamentkreuz mit Ballast
    bx(G, COL.conc, 1.7, 0.26, 0.5, 0, 0.13, 0); bx(G, COL.conc, 0.5, 0.26, 1.7, 0, 0.13, 0);
    for (const [x, z] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) bx(G, COL.steel, 0.42, 0.3, 0.42, x, 0.41, z);
    // Gittermast: vier Gurte, Riegel und Diagonalen je Feld
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(G, COL.crane, 0.07, H, 0.07, sx * m, H / 2, sz * m);
    for (let i = 0; i < n; i++) {
        const y0 = i * seg, y1 = y0 + seg, f = i % 2 ? -1 : 1;
        for (const s of [-1, 1]) {
            beam(G, COL.crane, 0.035, -m * f, y0, s * m, m * f, y1, s * m);
            beam(G, COL.crane, 0.035, s * m, y0, -m * f, s * m, y1, m * f);
            bx(G, COL.crane, m * 2, 0.035, 0.035, 0, y1, s * m); bx(G, COL.crane, 0.035, 0.035, m * 2, s * m, y1, 0);
        }
    }
    bx(G, COL.dark, 0.62, 0.22, 0.62, 0, H + 0.02, 0);                                         // Drehkranz
    g.add(mesh(G));
    // Drehteil
    const slew = new THREE.Group(); slew.position.y = H + 0.13; g.add(slew);
    const S = [];
    bx(S, COL.craneDk, 0.7, 0.16, 0.7, 0, 0.08, 0);
    bx(S, COL.white, 0.5, 0.56, 0.56, 0.2, -0.22, 0.52); bx(S, COL.glass, 0.52, 0.3, 0.5, 0.24, -0.14, 0.55); // Kabine seitlich unter dem Ausleger
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(S, COL.crane, 0.06, sx * 0.22, 0.16, sz * 0.22, 0, 1.9, 0);   // Turmspitze
    // Ausleger: Dreiecksträger
    const st = 0.7, nj = Math.max(3, Math.round((J - 0.3) / st)), dj = (J - 0.3) / nj, yb = 0.24, yt = 0.7, w = 0.17;
    for (const s of [-1, 1]) bx(S, COL.crane, J - 0.3, 0.06, 0.06, 0.3 + (J - 0.3) / 2, yb, s * w);
    bx(S, COL.crane, J - 0.6, 0.06, 0.06, 0.3 + (J - 0.6) / 2, yt, 0);
    for (let i = 0; i < nj; i++) {
        const x0 = 0.3 + i * dj, x1 = x0 + dj, xm = (x0 + x1) / 2, top = i === nj - 1 ? yb + 0.12 : yt;
        for (const s of [-1, 1]) { beam(S, COL.crane, 0.03, x0, yb, s * w, xm, top, 0); beam(S, COL.crane, 0.03, xm, top, 0, x1, yb, s * w); }
        bx(S, COL.crane, 0.03, 0.03, w * 2, x1, yb, 0);
    }
    // Gegenausleger mit Ballast und Winde, Abspannung
    const cj = Math.max(1.8, J * 0.34);
    for (const s of [-1, 1]) bx(S, COL.crane, cj, 0.06, 0.06, -0.3 - cj / 2, yb, s * w);
    bx(S, COL.steel, cj, 0.03, w * 2, -0.3 - cj / 2, yb + 0.03, 0);
    for (let i = 0; i < 3; i++) bx(S, COL.conc, 0.3, 0.5, 0.5, -0.3 - cj + 0.2 + i * 0.33, yb - 0.3, 0);
    cy(S, COL.dark, 0.16, 0.16, 0.36, -0.75, yb + 0.22, 0, 0, Math.PI / 2, 0);
    beam(S, COL.dark, 0.025, 0, 1.9, 0, J * 0.62, yt, 0); beam(S, COL.dark, 0.025, 0, 1.9, 0, J * 0.3, yt, 0);
    beam(S, COL.dark, 0.025, 0, 1.9, 0, -0.3 - cj * 0.85, yb + 0.05, 0);
    slew.add(mesh(S));
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2010, emissiveIntensity: 1 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), beaconMat); beacon.position.y = 1.96; slew.add(beacon);
    const tip = new THREE.Mesh(beacon.geometry, beaconMat); tip.position.set(J, yb + 0.16, 0); slew.add(tip);
    // Laufkatze, Seil, Hakenflasche, Lasten
    const trolley = new THREE.Group(); trolley.position.set(J * 0.6, yb - 0.06, 0); slew.add(trolley);
    const T = []; bx(T, COL.dark, 0.34, 0.1, 0.4, 0, 0, 0); trolley.add(mesh(T, false));
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), SITE_MAT.clone());
    rope.material.vertexColors = false; rope.material.color.setHex(0x30363d); trolley.add(rope);
    const hook = new THREE.Group(); trolley.add(hook);
    const K = []; bx(K, COL.crane, 0.16, 0.2, 0.12, 0, 0.1, 0); bx(K, COL.dark, 0.05, 0.14, 0.05, 0, -0.05, 0); hook.add(mesh(K, false));
    const loads = [];
    {   // Stahlträger im Bündel
        const L = []; for (let i = 0; i < 3; i++) bx(L, COL.rust, 1.7, 0.1, 0.12, 0, -0.42 - (i === 2 ? 0.11 : 0), (i === 2 ? 0 : i - 0.5) * 0.15);
        beam(L, COL.dark, 0.015, 0, -0.1, 0, 0.6, -0.36, 0); beam(L, COL.dark, 0.015, 0, -0.1, 0, -0.6, -0.36, 0); loads.push(mesh(L));
    }
    {   // Palette mit Ziegeln
        const L = []; bx(L, COL.woodDk, 0.7, 0.07, 0.56, 0, -0.62, 0); bx(L, COL.brick, 0.62, 0.34, 0.5, 0, -0.42, 0);
        for (const [x, z] of [[0.33, 0.26], [-0.33, 0.26], [0.33, -0.26], [-0.33, -0.26]]) beam(L, COL.dark, 0.015, 0, -0.08, 0, x, -0.6, z); loads.push(mesh(L));
    }
    {   // Betonkübel
        const L = []; cy(L, COL.steel, 0.3, 0.3, 0.36, 0, -0.42, 0); cy(L, COL.steel, 0.3, 0.1, 0.28, 0, -0.74, 0); cy(L, COL.conc, 0.27, 0.27, 0.02, 0, -0.235, 0);
        beam(L, COL.dark, 0.02, 0, -0.08, 0, 0.28, -0.26, 0); beam(L, COL.dark, 0.02, 0, -0.08, 0, -0.28, -0.26, 0); loads.push(mesh(L));
    }
    for (const l of loads) { l.visible = false; hook.add(l); }
    return { group: g, slew, trolley, rope, hook, loads, beaconMat, H, J, yTrol: H + 0.13 + yb - 0.06 };
}

// ===== BAGGER =====
function makeExcavator() {
    const g = new THREE.Group(), B = [];
    for (const s of [-1, 1]) { bx(B, COL.dark, 1.5, 0.3, 0.32, 0, 0.15, s * 0.42); cy(B, COL.dark, 0.15, 0.15, 0.33, 0.75, 0.15, s * 0.42, 0, Math.PI / 2, 0); cy(B, COL.dark, 0.15, 0.15, 0.33, -0.75, 0.15, s * 0.42, 0, Math.PI / 2, 0); }
    bx(B, COL.steel, 0.9, 0.14, 0.7, 0, 0.3, 0);
    g.add(mesh(B));
    const up = new THREE.Group(); up.position.y = 0.38; g.add(up);
    const U = [];
    bx(U, COL.crane, 1.15, 0.42, 0.95, -0.12, 0.21, 0); bx(U, COL.dark, 0.36, 0.5, 0.97, -0.62, 0.25, 0);                // Aufbau, Heckgewicht
    bx(U, COL.crane, 0.5, 0.56, 0.42, 0.18, 0.7, 0.26); bx(U, COL.glass, 0.52, 0.42, 0.44, 0.2, 0.72, 0.26);             // Kabine
    bx(U, COL.craneDk, 0.5, 0.04, 0.44, 0.18, 1.0, 0.26); cy(U, COL.dark, 0.04, 0.04, 0.3, -0.45, 0.57, -0.3);
    up.add(mesh(U));
    const boom = new THREE.Group(); boom.position.set(0.3, 0.45, -0.12); up.add(boom);
    const BM = []; beam(BM, COL.crane, 0.16, 0, 0, 0, 1.0, 0.95, 0); beam(BM, COL.crane, 0.14, 1.0, 0.95, 0, 1.75, 0.8, 0); beam(BM, COL.steel, 0.05, 0.25, 0.05, 0, 0.8, 0.62, 0); boom.add(mesh(BM));
    const stick = new THREE.Group(); stick.position.set(1.75, 0.8, 0); boom.add(stick);
    const SK = []; beam(SK, COL.crane, 0.11, 0, 0, 0, 0, -1.15, 0); beam(SK, COL.steel, 0.045, -0.12, 0.18, 0, 0, -0.5, 0); stick.add(mesh(SK));
    const bucket = new THREE.Group(); bucket.position.set(0, -1.15, 0); stick.add(bucket);
    const BK = []; bx(BK, COL.dark, 0.34, 0.3, 0.46, 0.1, -0.12, 0); bx(BK, COL.steel, 0.06, 0.1, 0.46, 0.27, -0.28, 0); bx(BK, COL.dirt, 0.28, 0.08, 0.4, 0.1, 0.03, 0); bucket.add(mesh(BK));
    return { group: g, up, boom, stick, bucket };
}

// ===== ARBEITER =====
function makeWorker(vest, helmet) {
    const G = [];
    for (const s of [-1, 1]) { bx(G, COL.dark, 0.1, 0.44, 0.12, s * 0.07, 0.22, 0); bx(G, vest, 0.08, 0.36, 0.1, s * 0.19, 0.66, 0); bx(G, COL.skin, 0.07, 0.07, 0.08, s * 0.19, 0.45, 0); }
    bx(G, vest, 0.3, 0.42, 0.18, 0, 0.65, 0); bx(G, COL.white, 0.31, 0.05, 0.19, 0, 0.58, 0); bx(G, COL.white, 0.31, 0.05, 0.19, 0, 0.72, 0);
    put(G, new THREE.SphereGeometry(0.1, 8, 6), COL.skin, 0, 0.97, 0);
    put(G, new THREE.SphereGeometry(0.115, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), helmet, 0, 0.99, 0); bx(G, helmet, 0.16, 0.02, 0.1, 0, 1.0, 0.11);
    const m = mesh(G); m.scale.setScalar(1.08);
    return m;
}

/**
 * Baustelle um einen Grundriss (halbe Maße hx, hz um cx, cz; Höhe h des fertigen Baus). `ground(x, z)` liefert die
 * Geländehöhe an einem lokalen Punkt (relativ zum Ursprung), `big` = hoher Kran (Liftstation), `small` = Nebenbaustelle
 * (Bergstation: nur Kran, Gerüst, Material, Arbeiter). `userData.update(t, p)` bewegt alles (p = Baufortschritt 0…1),
 * `userData.setNight(dunkel)` schaltet Flutlicht, `userData.dispose()` räumt auf.
 */
export function makeBuildSite({ hx = 2, hz = 2, cx = 0, cz = 0, h = 4, ground = () => 0, big = false, small = false, seed = 0, dur = 12 } = {}) {
    const site = new THREE.Group();
    hx = Math.max(1.3, Math.min(11, hx)); hz = Math.max(1.3, Math.min(11, hz));
    const gy = (x, z) => ground(x, z);
    const G = [];
    const mats = [];
    // ----- Gerüst: je Etage ein Netz, wächst mit dem Bau und wird am Ende von oben abgebaut -----
    const lh = 1.1, nLv = h < 1.6 ? 0 : Math.max(2, Math.min(9, Math.ceil(h / lh))), sx = hx + 0.35, sz = hz + 0.35;
    const levels = [];
    const nodes = [];                                                       // Knoten am Umfang (für Funken, Arbeiter)
    {
        const nbx = Math.max(2, Math.round(sx * 2 / 1.5)), nbz = Math.max(2, Math.round(sz * 2 / 1.5));
        for (let i = 0; i < nbx; i++) { nodes.push([-sx + i * sx * 2 / nbx, -sz]); }
        for (let i = 0; i < nbz; i++) { nodes.push([sx, -sz + i * sz * 2 / nbz]); }
        for (let i = 0; i < nbx; i++) { nodes.push([sx - i * sx * 2 / nbx, sz]); }
        for (let i = 0; i < nbz; i++) { nodes.push([-sx, sz - i * sz * 2 / nbz]); }
    }
    for (let k = 0; k < nLv; k++) {
        const L = [], y0 = k * lh, y1 = y0 + lh;
        for (let i = 0; i < nodes.length; i++) {
            const [x, z] = nodes[i], [x2, z2] = nodes[(i + 1) % nodes.length];
            bx(L, COL.steel, 0.05, lh, 0.05, cx + x, y0 + lh / 2, cz + z);
            beam(L, COL.steel, 0.035, cx + x, y1, cz + z, cx + x2, y1, cz + z2);
            beam(L, COL.crane, 0.03, cx + x, y1 + 0.5 - lh, cz + z, cx + x2, y1 + 0.5 - lh, cz + z2);                       // Geländer
            if ((i + k) % 3 === 0) beam(L, COL.steel, 0.03, cx + x, y0, cz + z, cx + x2, y1, cz + z2);                     // Diagonale
            const r = rnd(seed + i * 7.3 + k * 13.1);
            if (r < 0.22) {                                                                                                // Netz bzw. Plane
                const mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.hypot(x2 - x, z2 - z);
                bx(L, r < 0.11 ? COL.net : r < 0.17 ? COL.tarp : COL.orange, len * 0.96, lh * 0.86, 0.015, cx + mx * 1.012, y0 + lh * 0.5, cz + mz * 1.012, Math.atan2(-(z2 - z), x2 - x));
            }
        }
        // Belag (Bohlen) ringsum
        bx(L, COL.wood, sx * 2, 0.04, 0.36, cx, y1 - 0.02, cz - sz + 0.16); bx(L, COL.wood, sx * 2, 0.04, 0.36, cx, y1 - 0.02, cz + sz - 0.16);
        bx(L, COL.wood, 0.36, 0.04, sz * 2 - 0.7, cx - sx + 0.16, y1 - 0.02, cz); bx(L, COL.wood, 0.36, 0.04, sz * 2 - 0.7, cx + sx - 0.16, y1 - 0.02, cz);
        // Leiter im ersten Feld
        beam(L, COL.crane, 0.03, cx - sx + 0.5, y0, cz - sz - 0.03, cx - sx + 0.9, y1, cz - sz - 0.03); beam(L, COL.crane, 0.03, cx - sx + 0.75, y0, cz - sz - 0.03, cx - sx + 1.15, y1, cz - sz - 0.03);
        const m = mesh(L); m.visible = false; site.add(m); levels.push(m);
    }
    const topY = nLv * lh;
    // ----- Kräne -----
    const cranes = [];
    const yard = [cx + hx + 2.3, cz - hz * 0.25];                                   // Lagerplatz = Aufnahmepunkt
    const addCrane = (x, z, H, J, phase) => {
        const c = makeCrane(H, J); c.group.position.set(x, gy(x, z), z); site.add(c.group);
        c.x = x; c.z = z; c.y = c.group.position.y; c.phase = phase; c.T = Math.max(3.6, Math.min(10, dur / 2.3)) * (1 + rnd(seed + phase) * 0.2);       // gut zwei Lastspiele je Bauzeit
        mats.push(c.beaconMat, c.rope.material);
        cranes.push(c);
    };
    const reach = Math.hypot(hx, hz) * 1.3 + 2.6;
    addCrane(cx + hx + 1.1, cz + hz + 1.1, big ? 16 : Math.max(8.5, h + 5), Math.min(15, big ? Math.max(8, reach) : reach), 0);
    if (!small && (big || Math.max(hx, hz) > 4.2)) addCrane(cx - hx - 1.2, cz - hz - 1.0, Math.max(7, h + 2.6), Math.min(11, reach * 0.8), 4.3);
    // ----- Lagerplatz -----
    {
        const [x, z] = yard, y = gy(x, z);
        bx(G, COL.woodDk, 0.8, 0.08, 0.6, x, y + 0.04, z); bx(G, COL.brick, 0.7, 0.36, 0.52, x, y + 0.26, z);
        bx(G, COL.woodDk, 0.8, 0.08, 0.6, x + 0.2, y + 0.04, z + 0.85, 0.3); bx(G, COL.wood, 0.72, 0.3, 0.5, x + 0.2, y + 0.23, z + 0.85, 0.3);
        for (let i = 0; i < 5; i++) bx(G, COL.rust, 1.9, 0.09, 0.11, x - 0.1, y + 0.05 + (i > 2 ? 0.1 : 0), z - 0.75 - (i % 3) * 0.14);
        for (let i = 0; i < 4; i++) cy(G, COL.steel, 0.09, 0.09, 1.6, x + 0.95, y + 0.09 + (i > 1 ? 0.16 : 0), z - 0.2 + (i % 2) * 0.19 + (i > 1 ? 0.09 : 0), Math.PI / 2, Math.PI / 2, 0, 8);
        put(G, new THREE.ConeGeometry(0.6, 0.5, 9), COL.gravel, x + 0.5, y + 0.25, z - 1.7);
    }
    let exc = null, drum = null;
    const lamps = [];
    if (!small) {
        // ----- Baucontainer (zwei gestapelt), Treppe, WC -----
        {
            const x = cx - hx - 1.9, z = cz + hz * 0.3, y = gy(x, z);
            bx(G, COL.blue, 1.1, 0.95, 2.3, x, y + 0.5, z); bx(G, COL.white, 1.1, 0.95, 2.3, x, y + 1.47, z); bx(G, COL.snow, 1.16, 0.06, 2.36, x, y + 1.98, z);
            for (const yy of [0.56, 1.53]) { bx(G, COL.glass, 0.04, 0.34, 0.6, x + 0.56, y + yy + 0.06, z + 0.5); bx(G, COL.dark, 0.04, 0.72, 0.4, x + 0.56, y + yy - 0.1, z - 0.6); }
            beam(G, COL.steel, 0.3, x + 0.75, y + 0.02, z + 0.7, x + 0.75, y + 1.0, z - 0.35); bx(G, COL.steel, 0.4, 0.04, 0.6, x + 0.76, y + 1.02, z - 0.6);
            bx(G, COL.tarp, 0.5, 1.05, 0.5, x + 0.1, y + 0.53, z - 1.75); bx(G, COL.white, 0.54, 0.06, 0.54, x + 0.1, y + 1.08, z - 1.75);
        }
        // ----- Zementsilo -----
        {
            const x = cx - hx - 1.5, z = cz - hz - 1.9, y = gy(x, z);
            for (const [a, b] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) bx(G, COL.steel, 0.06, 1.0, 0.06, x + a, y + 0.5, z + b);
            cy(G, COL.white, 0.48, 0.12, 0.6, x, y + 1.1, z); cy(G, COL.white, 0.48, 0.48, 1.7, x, y + 2.25, z); cy(G, COL.orange, 0.49, 0.49, 0.2, x, y + 2.4, z); cy(G, COL.steel, 0.3, 0.48, 0.14, x, y + 3.17, z);
        }
        // ----- Betonmischer (Trommel dreht sich) -----
        {
            const x = cx + 0.6, z = cz - hz - 2.3, y = gy(x, z);
            bx(G, COL.dark, 2.3, 0.14, 0.66, x, y + 0.38, z); bx(G, COL.red, 0.62, 0.72, 0.8, x + 0.95, y + 0.74, z); bx(G, COL.glass, 0.3, 0.3, 0.82, x + 1.08, y + 0.86, z);
            for (const wx of [0.9, -0.35, -0.85]) for (const s of [-1, 1]) cy(G, COL.dark, 0.2, 0.2, 0.16, x + wx, y + 0.2, z + s * 0.36, 0, Math.PI / 2, 0);
            bx(G, COL.steel, 0.3, 0.5, 0.5, x - 1.05, y + 0.85, z); beam(G, COL.steel, 0.1, x - 1.15, y + 0.75, z, x - 1.6, y + 0.3, z);
            const D = []; cy(D, COL.white, 0.42, 0.3, 0.5, 0, 0.5, 0); cy(D, COL.white, 0.42, 0.42, 0.5, 0, 0, 0); cy(D, COL.white, 0.24, 0.42, 0.55, 0, -0.52, 0);
            for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; bx(D, COL.orange, 0.1, 1.2, 0.03, Math.cos(a) * 0.425, 0, Math.sin(a) * 0.425, -a + Math.PI / 2, 0, 0.5); }
            drum = mesh(D);
            const dg = new THREE.Group(); dg.position.set(x - 0.2, y + 0.95, z); dg.rotation.z = Math.PI / 2 - 0.22; dg.add(drum); site.add(dg);
        }
        // ----- Bagger mit Aushub -----
        {
            const x = cx - hx * 0.3 - 0.6, z = cz + hz + 2.4, y = gy(x, z);
            exc = makeExcavator(); exc.group.position.set(x, y, z); exc.group.rotation.y = 0.3; site.add(exc.group);
            put(G, new THREE.ConeGeometry(0.9, 0.7, 9), COL.dirt, x + 2.1, gy(x + 2.1, z + 0.3) + 0.33, z + 0.3); put(G, new THREE.ConeGeometry(0.55, 0.45, 8), COL.dirt, x + 2.9, gy(x + 2.9, z - 0.2) + 0.2, z - 0.2);
        }
        // ----- Bauzaun mit Tor, Bake, Schild -----
        {
            const fx = hx + 3.6, fz = hz + 3.5, pts = [];
            const side = (ax, az, bx2, bz) => { const n = Math.max(2, Math.round(Math.hypot(bx2 - ax, bz - az) / 1.3)); for (let i = 0; i < n; i++) pts.push([ax + (bx2 - ax) * i / n, az + (bz - az) * i / n]); };
            side(-fx, -fz, fx, -fz); side(fx, -fz, fx, fz); side(fx, fz, -fx, fz); side(-fx, fz, -fx, -fz);
            const gate = Math.round(pts.length * 0.06);
            for (let i = 0; i < pts.length; i++) {
                const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % pts.length], ya = gy(cx + x, cz + z), yb = gy(cx + x2, cz + z2);
                bx(G, COL.steel, 0.04, 1.0, 0.04, cx + x, ya + 0.5, cz + z); bx(G, COL.conc, 0.3, 0.1, 0.16, cx + x, ya + 0.05, cz + z);
                if (i === gate) continue;                                              // Zufahrt
                beam(G, COL.steel, 0.03, cx + x, ya + 0.96, cz + z, cx + x2, yb + 0.96, cz + z2); beam(G, COL.steel, 0.03, cx + x, ya + 0.16, cz + z, cx + x2, yb + 0.16, cz + z2);
                beam(G, i % 2 ? COL.red : COL.white, 0.07, cx + x, ya + 0.6, cz + z, cx + x2, yb + 0.6, cz + z2);
            }
            const [gx, gz] = pts[gate], yg = gy(cx + gx, cz + gz);
            bx(G, COL.vest, 0.9, 0.6, 0.05, cx + gx - 0.6, yg + 1.45, cz + gz); bx(G, COL.dark, 0.9, 0.1, 0.06, cx + gx - 0.6, yg + 1.3, cz + gz); bx(G, COL.dark, 0.5, 0.08, 0.06, cx + gx - 0.6, yg + 1.56, cz + gz);
            const warn = new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0xff7a00, emissiveIntensity: 1 }); mats.push(warn);
            for (const o of [0, 1]) { const [bx3, bz3] = pts[(gate + o) % pts.length]; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), warn); b.position.set(cx + bx3, gy(cx + bx3, cz + bz3) + 1.07, cz + bz3); site.add(b); }
            site.userData.warn = warn;
            // Flutlichtmast an der Ecke
            const lx = cx + fx - 0.5, lz = cz + fz - 0.5, ly = gy(lx, lz);
            cy(G, COL.steel, 0.05, 0.07, 5, lx, ly + 2.5, lz); bx(G, COL.dark, 0.9, 0.08, 0.08, lx, ly + 5, lz, Math.PI / 4);
            const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xfff0c0, emissiveIntensity: 0 }); mats.push(lampMat);
            for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.1), lampMat); l.position.set(lx + s * 0.25, ly + 5.0, lz - s * 0.25); l.rotation.set(0.5, Math.PI / 4 + Math.PI, 0, 'YXZ'); site.add(l); }
            lamps.push(lampMat);
        }
    }
    if (G.length) site.add(mesh(G));
    // ----- Arbeiter -----
    const workers = [];
    const addWorker = (a, b, speed, vest, helmet, lv = -1) => { const m = makeWorker(vest, helmet); site.add(m); workers.push({ m, a, b, speed, lv, off: rnd(seed + workers.length * 3.7) * 20 }); };
    addWorker([yard[0] - 0.9, yard[1] + 0.3], [cx + hx + 0.9, cz - hz - 0.9], 0.55, COL.orange, COL.vest);
    if (!small) {
        addWorker([cx - hx - 1.1, cz + hz * 0.3 - 0.6], [cx - 0.5, cz + hz + 1.1], 0.5, COL.vest, COL.white);
        addWorker([cx + 0.2, cz - hz - 1.5], [cx + hx + 1.6, cz - hz - 1.4], 0.45, COL.vest, COL.red);
    }
    if (nLv) { addWorker([cx - sx + 0.2, cz + sz - 0.16], [cx + sx - 0.2, cz + sz - 0.16], 0.4, COL.orange, COL.vest, 1); addWorker([cx + sx - 0.16, cz - sz + 0.4], [cx + sx - 0.16, cz + sz - 0.4], 0.35, COL.vest, COL.blue, 1); }
    // ----- Schweißfunken -----
    const NS = 26, sp = new Float32Array(NS * 3), sv = new Float32Array(NS * 4);
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const smat = new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.14, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const sparks = new THREE.Points(sgeo, smat); sparks.frustumCulled = false; site.add(sparks); mats.push(smat);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); mats.push(flashMat);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), flashMat); site.add(flash);
    let weld = [cx + sx, 1, cz], weldN = -1;
    // ----- Richtbaum -----
    const tree = new THREE.Group(); tree.visible = false; site.add(tree);
    {
        const R = []; bx(R, COL.wood, 0.05, 1.3, 0.05, 0, 0.65, 0); put(R, new THREE.ConeGeometry(0.34, 0.8, 7), COL.green, 0, 1.5, 0); put(R, new THREE.ConeGeometry(0.24, 0.6, 7), COL.green, 0, 1.95, 0);
        for (let i = 0; i < 6; i++) { const a = i * 1.047; bx(R, [COL.red, COL.white, COL.blue, COL.vest][i % 4], 0.03, 0.5, 0.015, Math.cos(a) * 0.3, 1.0, Math.sin(a) * 0.3, -a, 0, 0.25); }
        tree.add(mesh(R)); tree.position.set(cx + sx, topY, cz + sz);
    }
    let dark = 0, lastT = 0;
    site.userData.setNight = (d) => { dark = d; for (const l of lamps) l.emissiveIntensity = d * 2.4; };
    site.userData.update = (t, p) => {
        const dt = Math.max(0, Math.min(0.1, t - lastT)); lastT = t;
        // Gerüst: wächst dem Bau eine Etage voraus, ab 93 % von oben wieder weg
        let topLv = 0;
        for (let k = 0; k < nLv; k++) {
            const on = p >= (k - 0.6) / nLv * 0.86 && p < 0.93 + 0.065 * (nLv - k) / nLv;
            levels[k].visible = on; if (on) topLv = k + 1;
        }
        tree.visible = nLv > 0 && p > 0.8 && p < 0.93;
        tree.rotation.z = Math.sin(t * 1.3) * 0.05;
        const bh = h * Math.min(1, p / 0.9);                                   // Höhe des Rohbaus
        // Kräne: Lastspiel
        for (const c of cranes) {
            const tt = t + c.phase, n = Math.floor(tt / c.T), u = tt / c.T - n;
            const tx = cx + (rnd(seed + n * 3.1 + c.phase) - 0.5) * hx * 1.3, tz = cz + (rnd(seed + n * 5.7 + c.phase) - 0.5) * hz * 1.3;
            const aP = Math.atan2(-(yard[1] - c.z), yard[0] - c.x), rP = Math.hypot(yard[0] - c.x, yard[1] - c.z);
            let aT = Math.atan2(-(tz - c.z), tx - c.x); const rT = Math.hypot(tx - c.x, tz - c.z);
            if (aT - aP > Math.PI) aT -= Math.PI * 2; else if (aT - aP < -Math.PI) aT += Math.PI * 2;
            const yHi = c.H - 1.6, yP = gy(yard[0], yard[1]) - c.y + 1.15, yD = Math.min(yHi, bh + 1.2);
            let k = 0, y = yHi, loaded = false;                                 // k: 0 = Lager, 1 = Bau
            if (u < 0.1) y = yHi + (yP - yHi) * sm(u / 0.1);
            else if (u < 0.2) { y = yP + (yHi - yP) * sm((u - 0.1) / 0.1); loaded = true; }
            else if (u < 0.48) { k = sm((u - 0.2) / 0.28); loaded = true; }
            else if (u < 0.6) { k = 1; y = yHi + (yD - yHi) * sm((u - 0.48) / 0.12); loaded = true; }
            else if (u < 0.7) { k = 1; y = yD + (yHi - yD) * sm((u - 0.6) / 0.1); }
            else k = 1 - sm((u - 0.7) / 0.3);
            const done = p > 0.95;                                              // Feierabend: Ausleger in Ruhe
            c.slew.rotation.y = done ? aP : aP + (aT - aP) * k;
            c.trolley.position.x = Math.max(1.0, Math.min(c.J - 0.4, rP + (rT - rP) * k));
            const len = Math.max(0.4, c.yTrol - (done ? yHi : y));
            c.rope.scale.y = len; c.rope.position.y = -len / 2; c.hook.position.y = -len;
            const sway = Math.sin(t * 1.9 + c.phase) * 0.03 + Math.sin(k * Math.PI) * 0.07 * Math.sin(t * 1.1);
            c.hook.rotation.z = sway; c.hook.rotation.y = t * 0.15;
            for (let i = 0; i < c.loads.length; i++) c.loads[i].visible = loaded && !done && i === n % c.loads.length;
            c.beaconMat.emissiveIntensity = (Math.sin(t * 3.2 + c.phase) > 0.55 ? 2.6 : 0.15) * (0.5 + dark * 0.8);
        }
        if (site.userData.warn) site.userData.warn.emissiveIntensity = Math.sin(t * 5) > 0 ? 2.2 : 0.1;
        if (drum) drum.rotation.y = t * 1.4;
        if (exc) {                                                              // Grabspiel: schwenken, greifen, heben, auskippen
            const u = (t * 0.16) % 1, dig = Math.sin(Math.min(1, u / 0.35) * Math.PI), sw = sm((u - 0.4) / 0.2) - sm((u - 0.8) / 0.2);
            exc.up.rotation.y = -0.25 - sw * 1.5;
            exc.boom.rotation.z = -0.1 - dig * 0.45 + sw * 0.18;
            exc.stick.rotation.z = 0.5 - dig * 0.75 + sw * 0.3;
            exc.bucket.rotation.z = -0.5 + dig * 1.5 - (u > 0.62 && u < 0.8 ? sm((u - 0.62) / 0.06) * 1.6 : 0) + sw * 0.9;
        }
        for (const w of workers) {                                              // hin und her, kurz stehen bleiben
            const d = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), T = d / w.speed + 2.5, s = (t + w.off) / T, leg = Math.floor(s) % 2, f = s - Math.floor(s);
            const kk = sm(Math.min(1, f * T / (d / w.speed))), k = leg ? 1 - kk : kk, moving = kk > 0.02 && kk < 0.98;
            const x = w.a[0] + (w.b[0] - w.a[0]) * k, z = w.a[1] + (w.b[1] - w.a[1]) * k;
            const y = w.lv < 0 ? gy(x, z) : Math.max(0, topLv - 1) * lh + lh;
            w.m.visible = w.lv < 0 ? p < 0.985 : topLv > 0 && p < 0.92;
            w.m.position.set(x, y + (moving ? Math.abs(Math.sin(t * 7 + w.off)) * 0.035 : 0), z);
            w.m.rotation.y = Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]) + (leg ? Math.PI : 0);
            w.m.rotation.z = moving ? Math.sin(t * 7 + w.off) * 0.05 : 0;
        }
        // Schweißen: alle paar Sekunden an einem anderen Knoten der obersten Etage
        const wn = Math.floor(t / 2.6), active = topLv > 0 && p < 0.9 && rnd(seed + wn * 1.7) < 0.7;
        if (wn !== weldN && nodes.length) { weldN = wn; const nd = nodes[Math.floor(rnd(seed + wn * 9.1) * nodes.length)]; weld = [cx + nd[0] * 0.93, Math.max(0.6, Math.min(bh, topLv * lh) - 0.2), cz + nd[1] * 0.93]; }
        const fl = active ? (rnd(Math.floor(t * 24)) > 0.35 ? 1 : 0.2) : 0;
        smat.opacity = fl > 0 ? 0.95 : 0; flashMat.opacity = fl * 0.75; flash.position.set(weld[0], weld[1], weld[2]); flash.scale.setScalar(0.7 + fl * 0.6);
        if (active) {
            for (let i = 0; i < NS; i++) {
                sv[i * 4 + 3] -= dt;
                if (sv[i * 4 + 3] <= 0) {
                    const a = Math.random() * 6.283, v = 0.6 + Math.random() * 1.6;
                    sv[i * 4] = Math.cos(a) * v; sv[i * 4 + 1] = 0.6 + Math.random() * 1.8; sv[i * 4 + 2] = Math.sin(a) * v; sv[i * 4 + 3] = 0.25 + Math.random() * 0.45;
                    sp[i * 3] = weld[0]; sp[i * 3 + 1] = weld[1]; sp[i * 3 + 2] = weld[2];
                }
                sv[i * 4 + 1] -= 6.5 * dt;
                sp[i * 3] += sv[i * 4] * dt; sp[i * 3 + 1] += sv[i * 4 + 1] * dt; sp[i * 3 + 2] += sv[i * 4 + 2] * dt;
            }
            sgeo.attributes.position.needsUpdate = true;
        }
    };
    site.userData.dispose = () => {
        site.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        for (const m of mats) m.dispose();
    };
    return site;
}
