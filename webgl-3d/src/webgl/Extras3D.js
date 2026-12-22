/**
 * Extras3D.js – Lawinenverbauung, Gipfelplattform und Heli-Skiing.
 *
 *  makeAvaGuard()      Stahlschneebrücken in drei Reihen am Hang plus Sprengmast. Jedes Element trägt `userData.ground`
 *                      und wird von der Szene einzeln auf seine Geländehöhe gesetzt (lokal +z = hangabwärts).
 *  makeSkywalk()       Aussichtssteg aus Stahl und Glas, der über die Kante hinausragt, mit Gipfelkreuz (lokal +z = hinaus).
 *  makeHeliskiBase()   Landeplatz mit Hütte und Skiständer.
 *  makeOldHeli()       alter Hubschrauber aus blankem, genietetem Aluminium (lokal +z = vorn).
 *  createHeliSki()     Ablauf: der Heli fliegt Gäste auf einen Hang abseits der Pisten, setzt sie ab, sie fahren ab.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shine } from './Buildings3D.js';

// ---------- Baukasten: viele Teile, ein Netz mit Eckfarben ----------
const _o = new THREE.Object3D(), _c = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function bin() {
    const list = [];
    const tint = (geo, color) => {
        const g = geo.index ? geo.toNonIndexed() : geo;
        g.deleteAttribute('uv');
        _c.set(color);
        const n = g.attributes.position.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return g;
    };
    const api = {
        add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
            _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(1, 1, 1); _o.updateMatrix();
            geo.applyMatrix4(_o.matrix); list.push(tint(geo, color)); return api;
        },
        /** Rundstab von Punkt zu Punkt */
        beam(p, q, r, color, seg = 6) {
            _a.set(p[0], p[1], p[2]); _b.set(q[0], q[1], q[2]);
            const len = _a.distanceTo(_b), geo = new THREE.CylinderGeometry(r, r, len, seg);
            _o.position.copy(_a).add(_b).multiplyScalar(0.5);
            _o.quaternion.setFromUnitVectors(_up, _b.clone().sub(_a).normalize()); _o.scale.set(1, 1, 1); _o.updateMatrix();
            geo.applyMatrix4(_o.matrix); _o.rotation.set(0, 0, 0);
            list.push(tint(geo, color)); return api;
        },
        geo() { const g = mergeGeometries(list); for (const q of list) q.dispose(); return g; },
        mesh(mat) { const m = new THREE.Mesh(api.geo(), mat); m.castShadow = true; m.receiveShadow = true; return m; },
    };
    return api;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
const TINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2 });
const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
const WOOD = 0x6b4a2f, SNOW = 0xf1f5fa, CONC = 0x9aa1ab, STEEL = 0x8d969e, RUST = 0x77503a, DARK = 0x2c3138, RED = 0xd9381e;

// =====================================================================================================================
// LAWINENVERBAUUNG
// =====================================================================================================================
let GUARD_GEO = null, MAST_GEO = null;
function guardGeo() {
    if (GUARD_GEO) return GUARD_GEO;
    const b = bin();
    for (const sx of [-0.8, 0.8]) {
        b.beam([sx, -1.3, -0.05], [sx, 1.38, 0.4], 0.05, RUST);                 // Träger des Rosts, leicht talwärts geneigt
        b.beam([sx, 1.12, 0.36], [sx, -1.3, 1.3], 0.045, RUST);                 // Stütze talseitig
        b.add(box(0.34, 0.1, 0.34), CONC, sx, -0.02, 0.0).add(box(0.34, 0.1, 0.34), CONC, sx, -0.02, 1.02);
    }
    for (let k = 0; k < 6; k++) { const f = k / 5; b.add(box(2.34, 0.085, 0.06), k % 2 ? RUST : 0x86604a, 0, 0.16 + f * 1.16, 0.06 + f * 0.31, 0.26, 0, 0); }
    // angewehter Schnee hinter dem Rost
    b.add(box(2.3, 0.7, 1.7), SNOW, 0, 0.42, -0.86, 0.3, 0, 0);
    b.add(box(2.1, 0.16, 0.5), SNOW, 0, 1.36, 0.3, 0.26, 0, 0);
    GUARD_GEO = b.geo(); return GUARD_GEO;
}
function mastGeo() {
    if (MAST_GEO) return MAST_GEO;
    const b = bin();
    b.add(box(1.1, 0.7, 1.1), CONC, 0, -0.2, 0);
    b.beam([0, -1.2, 0], [0, 6.2, 1.05], 0.12, STEEL, 8);                       // geneigter Mast (zeigt in den Hang hinaus)
    b.beam([0, 2.2, 0.5], [0, -0.4, -1.3], 0.05, STEEL);                        // Abspannung bergseitig
    b.add(box(0.8, 1.0, 0.8), 0xe26a14, 0, 6.6, 1.12, 0.14, 0, 0);              // Sprengkasten
    b.add(box(0.86, 0.1, 0.86), SNOW, 0, 7.14, 1.2, 0.14, 0, 0);
    b.add(cyl(0.02, 0.02, 1.3, 5), DARK, 0.3, 7.7, 1.2);                        // Antenne
    b.add(box(0.7, 0.5, 0.04), 0x1c2c4a, -0.5, 5.3, 0.9, -0.6, 0, 0);           // Solarmodul
    b.add(new THREE.SphereGeometry(0.1, 8, 6), RED, 0, 7.25, 1.2);
    b.add(box(0.5, 0.36, 0.05), 0xf5c518, 0, 1.3, 0.34);                        // Warntafel
    MAST_GEO = b.geo(); return MAST_GEO;
}
/** Lawinenverbauung: drei versetzte Reihen Schneebrücken und ein Sprengmast. */
export function makeAvaGuard() {
    const g = new THREE.Group();
    const geo = guardGeo();
    const rows = [[-3.3, 0], [-0.4, 1.25], [2.5, 0]];
    for (const [z, off] of rows) for (let k = -2; k < 2; k++) {
        const m = new THREE.Mesh(geo, TINT); m.castShadow = true; m.receiveShadow = true;
        m.position.set(k * 2.5 + 1.25 + off - 0.6, 0, z); m.userData.ground = true;
        g.add(m);
    }
    const mast = new THREE.Mesh(mastGeo(), TINT); mast.castShadow = true;
    mast.position.set(5.6, 0, -4.4); mast.userData.ground = true; g.add(mast);
    return g;
}

// =====================================================================================================================
// GIPFELPLATTFORM
// =====================================================================================================================
const GLASS = new THREE.MeshStandardMaterial({ color: 0x9fc4dc, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
let WALK_STEEL = null;
export function makeSkywalk() {
    if (!WALK_STEEL) WALK_STEEL = shine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.85 }), 0.7);
    const g = new THREE.Group();
    const W = 1.25, Y = 1.25, Z0 = -1.6, Z1 = 7.2, ZG = 5.4;      // halbe Breite, Deckhöhe, Anfang, Ende, ab hier Glasboden
    const s = bin(), t = bin();
    // Fundament und Zugang
    t.add(cyl(1.9, 2.1, 0.6, 18), CONC, 0, 0.3, -0.4);
    t.add(box(2.5, 0.2, 1.1), CONC, 0, 0.72, Z0 - 0.3).add(box(2.5, 0.2, 1.1), CONC, 0, 0.36, Z0 - 1.2);     // zwei Stufen
    t.add(box(2.6, 0.1, 1.2), SNOW, 0, 0.5, Z0 - 2.0);
    // Längsträger, Querträger, Schrägstützen (Kragarm)
    for (const sx of [-W, W]) {
        s.add(box(0.14, 0.3, Z1 - Z0), 0xb9c1c8, sx, Y - 0.2, (Z0 + Z1) / 2);
        s.beam([sx * 0.8, 0.45, 0.6], [sx, Y - 0.3, 4.6], 0.09, 0xa9b2ba, 8);
        s.beam([sx * 0.8, 0.45, 0.2], [sx, Y - 0.3, 1.6], 0.07, 0xa9b2ba, 8);
    }
    for (let z = Z0 + 0.4; z <= Z1; z += 1.1) s.add(box(2 * W, 0.16, 0.1), 0xaab3bb, 0, Y - 0.22, z);
    for (let z = 1.2; z < 5; z += 1.7) s.beam([-W, Y - 0.3, z], [W, Y - 0.3, z + 1.7], 0.035, 0x98a1a9);       // Windverband
    // Gitterrost bis zum Glasboden
    s.add(box(2 * W - 0.1, 0.05, ZG - Z0), 0x5d656d, 0, Y - 0.03, (Z0 + ZG) / 2);
    for (let z = Z0 + 0.25; z < ZG; z += 0.5) s.add(box(2 * W - 0.1, 0.02, 0.05), 0x7d868e, 0, Y + 0.005, z);
    // Geländer: Pfosten, Handlauf, Fußleiste
    const H = 1.05;
    for (const sx of [-W, W]) {
        for (let z = Z0; z <= Z1 + 0.01; z += 1.1) s.add(box(0.06, H, 0.06), 0xc5ccd2, sx, Y + H / 2, z);
        s.beam([sx, Y + H, Z0], [sx, Y + H, Z1], 0.04, 0xd5dbe0, 8);
        s.add(box(0.04, 0.1, Z1 - Z0), 0xaab3bb, sx, Y + 0.05, (Z0 + Z1) / 2);
    }
    s.beam([-W, Y + H, Z1], [W, Y + H, Z1], 0.04, 0xd5dbe0, 8);
    for (let x = -W + 0.62; x < W; x += 0.62) s.add(box(0.05, H, 0.05), 0xc5ccd2, x, Y + H / 2, Z1);
    // Fernrohr und Tafel
    s.add(cyl(0.05, 0.07, 0.9, 8), 0x5d656d, W - 0.3, Y + 0.45, ZG - 0.6);
    s.add(cyl(0.11, 0.09, 0.5, 10), 0x2e5fa8, W - 0.3, Y + 1.0, ZG - 0.5, Math.PI / 2 - 0.25, 0, 0);
    s.add(box(1.0, 0.04, 0.5), 0x2c3138, -W + 0.1, Y + 0.95, 2.4, 0, 0, -0.5);
    g.add(s.mesh(WALK_STEEL));
    // Gipfelkreuz mit Abspannung, Bank, Steinmann
    t.add(box(0.2, 3.6, 0.2), WOOD, -2.6, 1.8, -1.4).add(box(1.7, 0.2, 0.2), WOOD, -2.6, 2.8, -1.4);
    t.add(box(0.26, 0.08, 0.26), SNOW, -2.6, 3.64, -1.4).add(box(1.74, 0.07, 0.24), SNOW, -2.6, 2.93, -1.4);
    for (const [dx, dz] of [[1.3, 0.9], [-1.2, 0.9], [0, -1.5]]) t.beam([-2.6, 2.6, -1.4], [-2.6 + dx, 0.05, -1.4 + dz], 0.012, DARK, 4);
    t.add(box(1.3, 0.08, 0.36), WOOD, 2.5, 0.5, -1.3).add(box(1.3, 0.3, 0.06), WOOD, 2.5, 0.78, -1.5);
    for (const sx of [-0.5, 0.5]) t.add(box(0.08, 0.5, 0.34), DARK, 2.5 + sx, 0.25, -1.3);
    for (let k = 0; k < 5; k++) t.add(box(0.55 - k * 0.09, 0.2, 0.5 - k * 0.08), k % 2 ? 0x8a8f96 : 0x777c84, 2.9, 0.1 + k * 0.2, 1.2, 0, k * 0.7, 0);
    g.add(t.mesh(TINT));
    // Glas: Brüstung beidseits und am Kopf, Glasboden am Ende
    const gl = [];
    const pane = (w, h, d, x, y, z) => { const q = box(w, h, d); q.translate(x, y, z); gl.push(q); };
    for (const sx of [-W, W]) pane(0.03, H - 0.16, Z1 - Z0, sx, Y + H / 2 + 0.02, (Z0 + Z1) / 2);
    pane(2 * W, H - 0.16, 0.03, 0, Y + H / 2 + 0.02, Z1);
    pane(2 * W - 0.1, 0.06, Z1 - ZG, 0, Y - 0.03, (ZG + Z1) / 2);
    const glass = new THREE.Mesh(mergeGeometries(gl), GLASS); glass.userData.keep = true; g.add(glass);
    // Besucher: drei kleine Figuren schlendern über den Steg
    const folk = [];
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
        const p = bin();
        const jc = [0xd9381e, 0x1d6fd8, 0xf2b01e][i];
        p.add(cyl(0.11, 0.13, 0.5, 8), jc, 0, 0.62, 0).add(cyl(0.09, 0.09, 0.4, 6), 0x2c3138, 0, 0.2, 0).add(new THREE.SphereGeometry(0.1, 8, 6), 0xe9c3a4, 0, 0.98, 0);
        const m = p.mesh(pm); m.userData.keep = true; g.add(m); folk.push({ m, ph: i * 2.1, sp: 0.16 + i * 0.05, x: (i - 1) * 0.6 });
    }
    g.userData.update = (tt) => {
        for (const f of folk) {
            const u = 0.5 + 0.5 * Math.sin(tt * f.sp + f.ph);
            f.m.position.set(f.x, Y, Z0 + 0.6 + u * (Z1 - Z0 - 1.2));
            f.m.rotation.y = Math.cos(tt * f.sp + f.ph) > 0 ? 0 : Math.PI;
        }
    };
    g.userData.update(0);
    return g;
}

// =====================================================================================================================
// HELI-SKIING: Basis, alter Heli, Ablauf
// =====================================================================================================================
export function makeHeliskiBase() {
    const g = new THREE.Group(), t = bin();
    t.add(cyl(3.4, 3.6, 0.3, 26), CONC, 0, 0.15, 0);
    t.add(new THREE.TorusGeometry(2.85, 0.07, 4, 40), 0xf5c518, 0, 0.31, 0, Math.PI / 2, 0, 0);
    for (const [x, z, w, d] of [[-0.6, 0, 0.26, 1.8], [0.6, 0, 0.26, 1.8], [0, 0, 1.2, 0.26]]) t.add(box(w, 0.02, d), 0xf5c518, x, 0.31, z);
    // Hütte aus Blech und Holz
    t.add(box(2.2, 1.5, 1.6), 0x7b5a3c, -3.9, 0.75, 2.6).add(box(2.5, 0.12, 1.9), 0xb9c1c8, -3.9, 1.6, 2.6, 0, 0, 0.08);
    t.add(box(2.5, 0.1, 1.9), SNOW, -3.9, 1.7, 2.6, 0, 0, 0.08);
    t.add(box(0.6, 1.0, 0.06), 0x3a2a1c, -4.4, 0.5, 3.42).add(box(0.7, 0.5, 0.05), 0x1c2c4a, -3.4, 0.95, 3.42);
    t.add(box(1.9, 0.4, 0.06), 0xd9381e, -3.9, 1.95, 3.3);                        // Schild
    // Skiständer mit Ski
    t.add(box(1.6, 0.06, 0.06), DARK, 3.6, 0.9, 2.6).add(box(0.06, 0.9, 0.06), DARK, 2.85, 0.45, 2.6).add(box(0.06, 0.9, 0.06), DARK, 4.35, 0.45, 2.6);
    [0xd9381e, 0x1d6fd8, 0xf2b01e, 0x22a06b, 0xf4f4f5, 0xd9381e].forEach((c, i) => t.add(box(0.07, 1.5, 0.02), c, 3.0 + i * 0.24, 0.78, 2.66, -0.12, 0, 0));
    // Windsack, Fässer
    t.add(cyl(0.04, 0.04, 3.2, 6), CONC, 3.8, 1.6, -3.0);
    t.add(new THREE.ConeGeometry(0.22, 1.1, 10, 1, true), 0xe8452c, 4.3, 3.05, -3.0, 0, 0, Math.PI / 2);
    for (const [x, z] of [[-3.2, -3.0], [-3.75, -2.8]]) t.add(cyl(0.26, 0.26, 0.7, 10), 0x2e5fa8, x, 0.35, z);
    g.add(t.mesh(TINT));
    g.userData.padY = 0.32;
    return g;
}

let RIVET_TEX = null;
/** Blech mit Stößen und Nietreihen – als Farbe und als Prägung */
function rivetTex() {
    if (RIVET_TEX) return RIVET_TEX;
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.fillStyle = '#b9b9b9'; x.fillRect(0, 0, S, S);
    // leichte Wolkigkeit der einzelnen Bleche
    for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) { const v = 214 + ((px * 7 + py * 13) % 5) * 8; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(px * 64 + 1, py * 64 + 1, 62, 62); }
    x.fillStyle = '#5c5c5c';
    for (let k = 0; k < 4; k++) { x.fillRect(k * 64, 0, 1.5, S); x.fillRect(0, k * 64, S, 1.5); }
    const rivet = (rx, ry) => { x.fillStyle = '#4e4e4e'; x.beginPath(); x.arc(rx, ry, 2.1, 0, 7); x.fill(); x.fillStyle = '#f4f4f4'; x.beginPath(); x.arc(rx - 0.4, ry - 0.4, 1.2, 0, 7); x.fill(); };
    for (let k = 0; k < 4; k++) for (let q = 4; q < S; q += 8) { rivet(k * 64 + 5, q); rivet(k * 64 + 59, q); rivet(q, k * 64 + 5); rivet(q, k * 64 + 59); }
    RIVET_TEX = new THREE.CanvasTexture(c); RIVET_TEX.wrapS = RIVET_TEX.wrapT = THREE.RepeatWrapping; RIVET_TEX.colorSpace = THREE.SRGBColorSpace;
    RIVET_TEX.anisotropy = 4;
    return RIVET_TEX;
}
/**
 * Alter Hubschrauber: Rumpf und Heckausleger aus blankem, genietetem Aluminium, große Kanzel, Kufen, Zweiblattrotor,
 * außen ein Korb mit Ski. `userData.setRotor(0…1)`, `userData.update(t, dt)`.
 */
export function makeOldHeli() {
    const g = new THREE.Group();
    const tex = rivetTex();
    const skin = (rx, ry) => { const tx = tex.clone(); tx.needsUpdate = true; tx.repeat.set(rx, ry);
        return shine(new THREE.MeshStandardMaterial({ color: 0xf2f4f6, map: tx, bumpMap: tx, bumpScale: 0.05, roughness: 0.3, metalness: 0.6, emissive: 0x39414a, emissiveIntensity: 0.4 }), 1.6); };
    const hull = skin(5, 2.5), boomM = skin(6, 1.5);
    const glassM = shine(new THREE.MeshStandardMaterial({ color: 0x7fb0cc, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false }), 1.2);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; };
    // Rumpf: gestreckter Tropfen, hinten in den Ausleger auslaufend
    const body = new THREE.SphereGeometry(1, 28, 18); body.scale(0.82, 0.8, 1.75); body.rotateZ(Math.PI / 2);
    add(body, hull, 0, 1.35, 0.15);
    // Kanzel: große Glaskugel vorn, mit Streben
    const nose = new THREE.SphereGeometry(0.78, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6); nose.rotateX(Math.PI / 2); nose.scale(0.98, 0.96, 1.08);
    add(nose, glassM, 0, 1.36, 1.05);
    const d = bin();
    for (const a of [-0.9, 0, 0.9]) { const ring = new THREE.TorusGeometry(0.8, 0.022, 4, 20, Math.PI); ring.rotateY(Math.PI / 2); ring.rotateZ(a); d.add(ring, 0x6d747b, 0, 1.36, 1.08, 0, Math.PI / 2 * 0, 0); }
    d.add(new THREE.TorusGeometry(0.79, 0.03, 5, 28), 0x8d969e, 0, 1.36, 1.02);
    d.add(cyl(0.16, 0.18, 0.5, 8), 0x3b4652, 0.22, 1.25, 0.75).add(new THREE.SphereGeometry(0.13, 8, 6), 0xe9c3a4, 0.22, 1.63, 0.75).add(new THREE.SphereGeometry(0.14, 8, 6, 0, 7, 0, 1.6), 0xf1f1f1, 0.22, 1.66, 0.74);
    d.add(box(0.7, 0.3, 0.3), 0x2c3138, 0, 1.05, 1.2);
    // Triebwerk und Rotormast obenauf, Auspuff
    add(box(0.72, 0.42, 1.5), skin(1.5, 0.5), 0, 2.2, -0.25);
    d.add(cyl(0.2, 0.26, 0.5, 10), 0x7d868e, 0, 2.2, -1.1, Math.PI / 2, 0, 0);
    d.add(cyl(0.07, 0.09, 0.62, 8), 0x4a5057, 0, 2.66, 0.0).add(cyl(0.16, 0.16, 0.1, 10), 0x4a5057, 0, 2.95, 0);
    d.add(cyl(0.07, 0.05, 0.5, 8), 0x3a3f45, 0.3, 2.3, -1.25, Math.PI / 2 - 0.4, 0, 0);
    // Zierstreifen, Kennung am Ausleger
    d.add(box(1.66, 0.09, 2.3), RED, 0, 1.3, 0.0).add(cyl(0.245, 0.215, 0.3, 14), RED, 0, 1.62, -2.6, Math.PI / 2 - 0.05, 0, 0);
    // Kufen mit Bügeln
    for (const sx of [-0.8, 0.8]) {
        d.beam([sx, 0.07, -1.25], [sx, 0.07, 1.4], 0.05, 0x5d656d, 8).beam([sx, 0.07, 1.4], [sx, 0.22, 1.75], 0.05, 0x5d656d, 8);
        for (const z of [-0.6, 0.75]) d.beam([sx, 0.07, z], [sx * 0.5, 0.72, z], 0.04, 0x6d747b, 6);
    }
    // Skikorb außen links
    for (const z of [-0.9, 0.9]) d.beam([-0.82, 0.95, z], [-1.25, 0.95, z], 0.025, 0x5d656d, 5).beam([-1.25, 0.95, z], [-1.25, 1.2, z], 0.025, 0x5d656d, 5);
    d.beam([-1.25, 0.95, -0.9], [-1.25, 0.95, 0.9], 0.025, 0x5d656d, 5).beam([-1.25, 1.2, -0.9], [-1.25, 1.2, 0.9], 0.02, 0x5d656d, 5);
    [0xd9381e, 0x1d6fd8, 0xf2b01e, 0x22a06b].forEach((c, i) => d.add(box(0.07, 0.02, 1.7), c, -0.92 - i * 0.085, 1.0 + (i % 2) * 0.03, 0));
    // Leitwerk
    d.add(box(0.05, 0.95, 0.5), 0xc5ccd2, 0, 2.2, -4.45, -0.35, 0, 0).add(box(1.2, 0.04, 0.34), 0xc5ccd2, 0, 1.75, -3.7);
    d.add(cyl(0.02, 0.02, 0.9, 5), 0x5d656d, 0, 1.45, -4.55, 0.5, 0, 0);          // Hecksporn
    g.add(d.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 })));
    // Heckausleger: genietete, sich verjüngende Röhre
    const boom = cyl(0.11, 0.3, 3.5, 16); boom.rotateX(-Math.PI / 2);        // hinten dünn (war verkehrt herum)
    add(boom, boomM, 0, 1.66, -2.9, -0.07, 0, 0);
    // Rotoren
    const bladeM = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.5, metalness: 0.4 });
    const rotor = new THREE.Group(); rotor.position.set(0, 3.02, 0); g.add(rotor);
    const bl = box(8.2, 0.035, 0.3); add(bl, bladeM, 0, 0, 0, 0, 0, 0, rotor);
    add(box(0.9, 0.05, 0.08), bladeM, 0, 0.12, 0, 0, Math.PI / 2, 0, rotor);        // Stabilisatorstange
    const tail = new THREE.Group(); tail.position.set(0.14, 2.35, -4.5); g.add(tail);
    add(box(0.03, 1.5, 0.14), bladeM, 0, 0, 0, 0, 0, 0, tail);
    let speed = 0, ang = 0;
    g.userData.setRotor = (v) => { speed = v; };
    g.userData.update = (t, dt) => { ang += (dt || 0.016) * speed * 26; rotor.rotation.y = ang; tail.rotation.x = ang * 2.3; };
    return g;
}

/**
 * Heli-Skiing: je Basis ein alter Heli. Er wartet, steigt, fliegt zu einem Hang abseits der Pisten (`st.pickDrop`),
 * schwebt knapp über dem Schnee, setzt vier Fahrer ab und fliegt heim. Die Fahrer fahren in Schwüngen die Falllinie
 * hinunter und verschwinden, wo es flach wird, eine Piste beginnt oder etwas im Weg steht.
 */
export function createHeliSki({ scene, heightAt, makeSkier }) {
    const bases = new Map(), riders = [];
    let flights = 0;
    const HS = { alt: 24, speed: 14, climb: 5, hover: 1.7 };
    const fly = (T, tx, tz, dt, last) => {
        const dx = tx - T.px, dz = tz - T.pz, d = Math.hypot(dx, dz);
        const want = Math.atan2(dx, dz); let dd = want - T.th; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        const turn = Math.max(-1.2 * dt, Math.min(1.2 * dt, dd)); T.th += turn; T.roll = -turn / Math.max(1e-4, dt) * 0.25;
        const v = last ? Math.min(HS.speed, 1.5 + d * 0.45) : HS.speed;
        T.px += Math.sin(T.th) * v * dt; T.pz += Math.cos(T.th) * v * dt;
        const near = last ? Math.max(0, Math.min(1, (d - 3) / 26)) : 1;             // im Anflug absinken
        const wantY = heightAt(T.px, T.pz) + HS.hover + (HS.alt - HS.hover) * near;
        T.fy += (wantY - T.fy) * Math.min(1, dt * 1.1);
        return d;
    };
    const stepRiders = (t, dt, st) => {
        for (let i = riders.length - 1; i >= 0; i--) {
            const r = riders[i]; r.t += dt;
            if (r.t < 0) { r.m.visible = false; continue; }
            r.m.visible = true;
            const gx = heightAt(r.x + 1, r.z) - heightAt(r.x - 1, r.z), gz = heightAt(r.x, r.z + 1) - heightAt(r.x, r.z - 1);
            const sl = Math.hypot(gx, gz) / 2;
            const fall = Math.atan2(-gx, -gz), want = fall + Math.sin(r.t * 1.25 + r.ph) * 0.75;
            let dd = want - r.th; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); r.th += dd * Math.min(1, dt * 2.4);
            r.v += ((4.5 + Math.min(7, sl * 16)) - r.v) * Math.min(1, dt * 1.2);
            const nx = r.x + Math.sin(r.th) * r.v * dt, nz = r.z + Math.cos(r.th) * r.v * dt;
            const stop = r.t > 80 || (r.t > 6 && sl < 0.05) || (st.blocked && st.blocked(nx, nz)) || (r.t > 5 && st.onPiste && st.onPiste(nx, nz));
            if (stop && !r.out) r.out = 1;
            if (!r.out) { r.x = nx; r.z = nz; }
            if (r.out) { r.out -= dt * 0.8; r.m.scale.setScalar(Math.max(0.01, r.out)); if (r.out <= 0) { scene.remove(r.m); riders.splice(i, 1); continue; } }
            r.m.position.set(r.x, heightAt(r.x, r.z) + 0.05, r.z);
            r.m.rotation.set(0, r.th, -dd * 0.5);
        }
    };
    return {
        update(t, dt, st) {
            if (dt <= 0) return;
            const seen = new Set();
            for (const hp of st.bases || []) {
                const key = hp.x.toFixed(1) + '|' + hp.z.toFixed(1); seen.add(key);
                let T = bases.get(key);
                if (!T) { const m = makeOldHeli(); scene.add(m); T = { mesh: m, phase: 'wait', wait: 14 + Math.random() * 20, alt: 0, th: hp.yaw || 0, px: hp.x, pz: hp.z, fy: hp.y, roll: 0, drop: null, hov: 0 }; bases.set(key, T); }
                const m = T.mesh, ud = m.userData;
                if (T.phase === 'wait') {
                    T.wait -= dt; T.alt = 0; ud.setRotor(T.wait < 7 ? 0.55 : 0);
                    if (T.wait <= 0) {
                        const drop = (T.forced || (st.day && !st.storm && st.guests >= 20)) ? st.pickDrop() : null; T.forced = false;
                        if (!drop) T.wait = 18; else { T.drop = drop; T.phase = 'up'; T.px = hp.x; T.pz = hp.z; }
                    }
                } else if (T.phase === 'up') {
                    ud.setRotor(1); T.alt += HS.climb * dt;
                    if (T.alt >= 8) { T.phase = 'out'; T.fy = hp.y + T.alt; }
                } else if (T.phase === 'out') {
                    ud.setRotor(1);
                    if (fly(T, T.drop.x, T.drop.z, dt, true) < 1.4) { T.phase = 'hover'; T.hov = 0; T.roll = 0; }
                } else if (T.phase === 'hover') {
                    T.hov += dt; T.fy += (heightAt(T.px, T.pz) + HS.hover - T.fy) * Math.min(1, dt * 2);
                    if (!T.spawned && T.hov > 1.2) {
                        T.spawned = true;
                        for (let k = 0; k < 4; k++) {
                            const sm = makeSkier(Math.floor(Math.random() * 8)); sm.visible = false; scene.add(sm);
                            const a = T.th + Math.PI / 2;
                            riders.push({ m: sm, x: T.px + Math.sin(a) * (1.6 + k * 0.5), z: T.pz + Math.cos(a) * (1.6 + k * 0.5), th: T.th, v: 0, t: -k * 1.1, ph: k * 1.7, out: 0 });
                        }
                    }
                    if (T.hov > 7) { T.phase = 'back'; T.spawned = false; }
                } else if (T.phase === 'back') {
                    ud.setRotor(1);
                    if (fly(T, hp.x, hp.z, dt, true) < 1.2) { T.phase = 'down'; T.alt = T.fy - hp.y; T.px = hp.x; T.pz = hp.z; T.roll = 0; }
                } else if (T.phase === 'down') {
                    T.alt = Math.max(0, T.alt - HS.climb * 0.6 * dt);
                    if (T.alt <= 0) { T.phase = 'wait'; T.wait = 40 + Math.random() * 50; flights++; if (st.onFlight) st.onFlight(); }
                }
                const air = T.phase === 'out' || T.phase === 'back' || T.phase === 'hover';
                m.position.set(air ? T.px : hp.x, air ? T.fy : hp.y + T.alt, air ? T.pz : hp.z);
                m.rotation.order = 'YXZ';
                m.rotation.set(T.phase === 'out' || T.phase === 'back' ? 0.1 : 0, T.th, air ? (T.roll || 0) : 0);
                ud.update(t, dt);
            }
            for (const [key, T] of bases) if (!seen.has(key)) { scene.remove(T.mesh); bases.delete(key); }
            stepRiders(t, dt, st);
        },
        state: () => ({ flights, riders: riders.length, bases: [...bases.values()].map(T => ({ phase: T.phase, wait: T.wait, alt: T.alt })) }),
        force() { for (const T of bases.values()) if (T.phase === 'wait') { T.wait = 0; T.forced = true; } },
    };
}

// =====================================================================================================================
// SKIBRÜCKE UND SKITUNNEL (liegen auf einer Piste; lokal +z = bergab, Maße in Welteinheiten)
// =====================================================================================================================
export const BRIDGE = { S: 4.6, W: 2.1, depth: 2.6, full: 2.4, end: 4.0, side: 2.4 };
/** Tiefe des Durchlasses unter der Brücke (längs/quer in Kacheln, 0…depth) */
export const bridgeDip = (along, across) => {
    const sm = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
    return BRIDGE.depth * (1 - sm((Math.abs(along) - BRIDGE.full) / (BRIDGE.end - BRIDGE.full))) * (1 - sm((Math.abs(across) - BRIDGE.W - BRIDGE.side) / 2.6));
};
/**
 * Skibrücke: Holz-Stahl-Brücke mit Schneedecke, Geländer und Fangnetz, zwei Steinpfeiler, Widerlager.
 * `yA`/`yB` = Höhe der Fahrbahn am oberen/unteren Ende (bezogen auf den Ursprung der Gruppe).
 */
export function makeSkiBridge({ yA = 0, yB = 0 } = {}) {
    const { S, W, depth } = BRIDGE, b = bin();
    b.add(box(2 * W, 0.3, 2 * S), 0x7a5a3c, 0, -0.2, 0);                                   // Bohlenbelag
    b.add(box(2 * W - 0.5, 0.12, 2 * S + 0.6), SNOW, 0, 0.0, 0);                           // gewalzter Schnee
    for (const sx of [-W, W]) {
        b.add(box(0.26, 0.75, 2 * S), 0x5b4026, sx, -0.22, 0);                             // Leimbinder
        b.add(box(0.3, 0.1, 2 * S), SNOW, sx, 0.2, 0);
        for (let z = -S + 0.3; z <= S; z += 1.55) b.add(box(0.12, 1.25, 0.12), 0x5b4026, sx, 0.75, z);
        b.add(box(0.1, 0.12, 2 * S), 0x6b4a2f, sx, 1.36, 0).add(box(0.14, 0.05, 2 * S), SNOW, sx, 1.44, 0);
        b.add(box(0.03, 0.8, 2 * S - 0.3), 0xe8742a, sx - Math.sign(sx) * 0.07, 0.72, 0);  // Fangnetz
    }
    for (let z = -S + 0.8; z < S; z += 1.5) b.add(box(2 * W, 0.22, 0.2), 0x4a3320, 0, -0.45, z);     // Querträger
    for (const z of [-1.7, 1.7]) {                                                          // Steinpfeiler
        b.add(box(2 * W - 0.5, depth + 0.6, 0.6), 0x8a8f96, 0, -0.5 - (depth + 0.6) / 2, z);
        b.add(box(2 * W - 0.2, 0.25, 0.8), 0x9aa1ab, 0, -0.55, z);
    }
    for (const z of [-S + 0.2, S - 0.2]) b.add(box(2 * W + 1.0, depth * 0.7, 1.3), 0x8a8f96, 0, -0.3 - depth * 0.35, z);   // Widerlager
    for (const z of [-S - 0.5, S + 0.5]) for (const sx of [-W - 0.2, W + 0.2]) {           // Warnstangen an der Einfahrt
        b.add(cyl(0.05, 0.05, 1.7, 6), 0xf5c518, sx, 0.85, z).add(cyl(0.055, 0.055, 0.3, 6), DARK, sx, 1.2, z);
    }
    const geo = b.geo(), pos = geo.attributes.position, k = (yB - yA) / (2 * S), c = (yA + yB) / 2;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + c + k * pos.getZ(i));    // in die Neigung scheren
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, MATTE); m.castShadow = true; m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
}
export const TUNNEL = { L: 5.5, W: 2.3, H: 3.0 };
/**
 * Skitunnel: Betonröhre über der Piste, außen ein verschneiter Wall, an beiden Enden ein Portal mit Warnstreifen,
 * innen ein Lichtband. `yAt(z)` = Bodenhöhe längs der Achse (bezogen auf den Ursprung der Gruppe).
 */
export function makeSkiTunnel({ yAt = () => 0 } = {}) {
    const { L, W, H } = TUNNEL, N = 14, SEG = 16;
    const pos = [], col = [], idx = [];
    const cc = new THREE.Color();
    const ring = (z, R, Hh, color, drop) => {            // ein Bogen von Fuß zu Fuß, unten ein Stück in den Boden
        const y0 = yAt(z), base = pos.length / 3; cc.set(color);
        pos.push(-R, y0 - drop, z); col.push(cc.r, cc.g, cc.b);
        for (let k = 0; k <= N; k++) { const a = Math.PI * k / N; pos.push(-R * Math.cos(a), y0 + Hh * Math.sin(a), z); col.push(cc.r, cc.g, cc.b); }
        pos.push(R, y0 - drop, z); col.push(cc.r, cc.g, cc.b);
        return base;
    };
    const strip = (a, b, flip) => { for (let k = 0; k < N + 2; k++) { if (flip) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1); else idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); } };
    let pi = null, po = null;
    for (let i = 0; i <= SEG; i++) {
        const z = -L + 2 * L * i / SEG, e = Math.min(1, Math.min(i, SEG - i) / 1.5);      // der Wall läuft an den Portalen etwas ein
        const ri = ring(z, W, H, i % 2 ? 0x8d939b : 0x9aa1ab, 1.2);
        const ro = ring(z, W + 0.9 + e * 1.1, H + 0.55 + e * 0.35, SNOW, 1.6);
        if (pi != null) { strip(pi, ri, true); strip(po, ro, false); }
        pi = ri; po = ro;
    }
    for (const z of [-L, L]) {                             // Stirnflächen: Betonkranz zwischen innen und außen
        const a = ring(z, W, H, 0xaab1b9, 1.2), o = ring(z, W + 0.95, H + 0.6, 0xaab1b9, 1.6);
        strip(a, o, z > 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const g = new THREE.Group();
    const shell = new THREE.Mesh(geo, MATTE); shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
    // Portale: gelb-schwarzer Warnbogen, Schneewulst obenauf; innen Lichtband
    const d = bin();
    for (const z of [-L - 0.08, L + 0.08]) {
        const y0 = yAt(z);
        for (let k = 0; k < N; k++) {
            const a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N, R = W + 0.12, Hh = H + 0.12;
            d.beam([-R * Math.cos(a0), y0 + Hh * Math.sin(a0), z], [-R * Math.cos(a1), y0 + Hh * Math.sin(a1), z], 0.13, k % 2 ? 0xf5c518 : DARK, 6);
        }
        d.add(box(1.5, 0.5, 0.08), 0x1d6fd8, 0, y0 + H + 0.75, z);                         // Tafel
        d.add(box(1.7, 0.12, 0.3), SNOW, 0, y0 + H + 1.06, z);
    }
    for (let z = -L + 1; z < L; z += 2) d.add(box(0.5, 0.06, 0.9), 0xfff3c4, 0, yAt(z) + H - 0.06, z);
    const dm = d.mesh(MATTE); dm.castShadow = false; g.add(dm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 2 * L - 1.4), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    lamp.position.set(0, (yAt(-L) + yAt(L)) / 2 + H - 0.1, 0); lamp.rotation.x = -Math.atan2(yAt(L) - yAt(-L), 2 * L); g.add(lamp);
    return g;
}

// =====================================================================================================================
// MITTELSTATION (lokal +z = bergwärts entlang der Bahn; Ursprung am Boden unter dem Seil)
// =====================================================================================================================
/**
 * Mittelstation einer Sessel- oder Kabinenbahn: Bahnsteig auf Stützen unter dem Seil, Dach darüber, Treppe zum Boden,
 * Dienstraum. `h` = Seilhöhe über dem Boden, `ga` = halber Seilabstand, `slope` = Steigung des Seils, `color` = Bahnfarbe.
 */
export function makeMidStation({ h = 8, ga = 0.7, slope = 0, color = 0xd9381e } = {}) {
    const g = new THREE.Group(), b = bin();
    const HW = ga + 1.5, HL = 3.2, deck = Math.max(0.5, h - 3.15 - Math.abs(slope) * HL), top = h + 1.5 + Math.abs(slope) * HL;
    const X1 = HW + 2.0;                                              // Bahnsteig reicht auf einer Seite weiter hinaus (Dienstraum, Treppe)
    // Stützen mit Sockel und Verband
    for (const [x, z] of [[-HW, -HL], [-HW, HL], [X1, -HL], [X1, HL]]) {
        b.add(box(0.3, top + 3, 0.3), STEEL, x, (top - 3) / 2, z).add(box(0.8, 0.5, 0.8), CONC, x, 0.1, z);
    }
    if (deck > 2.4) for (const z of [-HL, HL]) b.beam([-HW, 0.3, z], [X1, deck - 0.3, z], 0.06, STEEL).beam([X1, 0.3, z], [-HW, deck - 0.3, z], 0.06, STEEL);
    // Bahnsteig
    b.add(box(X1 + HW + 0.4, 0.28, 2 * HL + 0.4), CONC, (X1 - HW) / 2, deck - 0.14, 0);
    b.add(box(X1 + HW, 0.05, 2 * HL), 0x6c737b, (X1 - HW) / 2, deck + 0.02, 0);
    for (const sx of [-ga, ga]) b.add(box(0.12, 0.03, 2 * HL), 0xf5c518, sx + Math.sign(sx) * 0.75, deck + 0.05, 0);   // Sicherheitslinie
    // Geländer außen
    const rail = (x0, z0, x1, z1) => { b.beam([x0, deck + 1.05, z0], [x1, deck + 1.05, z1], 0.04, STEEL).beam([x0, deck + 0.55, z0], [x1, deck + 0.55, z1], 0.03, STEEL);
        const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.3)); for (let k = 0; k <= n; k++) b.add(box(0.06, 1.05, 0.06), STEEL, x0 + (x1 - x0) * k / n, deck + 0.52, z0 + (z1 - z0) * k / n); };
    rail(-HW - 0.1, -HL, -HW - 0.1, HL); rail(X1 + 0.1, -HL, X1 + 0.1, HL * 0.2);
    // Dach: flach gewölbt, in Seilrichtung geneigt, Farbband
    const roofY = top + 0.2;
    const rg = box(X1 + HW + 1.0, 0.22, 2 * HL + 1.6); b.add(rg, 0xc9d0d6, (X1 - HW) / 2, roofY, 0, -Math.atan(slope), 0, 0);
    b.add(box(X1 + HW + 1.06, 0.3, 0.12), color, (X1 - HW) / 2, roofY - 0.05 - slope * (HL + 0.8), -HL - 0.8);
    b.add(box(X1 + HW + 1.06, 0.3, 0.12), color, (X1 - HW) / 2, roofY - 0.05 + slope * (HL + 0.8), HL + 0.8);
    b.add(box(X1 + HW + 0.9, 0.14, 2 * HL + 1.5), SNOW, (X1 - HW) / 2, roofY + 0.18, 0, -Math.atan(slope), 0, 0);
    for (const z of [-HL, HL]) b.add(box(X1 + HW, 0.22, 0.22), STEEL, (X1 - HW) / 2, top - 0.1 + slope * z, z);
    // Dienstraum
    b.add(box(1.5, 2.1, 2.0), 0xe9edf1, X1 - 0.85, deck + 1.05, HL - 1.2).add(box(1.56, 0.6, 2.06), 0x23303f, X1 - 0.85, deck + 1.45, HL - 1.2);
    b.add(box(1.7, 0.12, 2.2), color, X1 - 0.85, deck + 2.16, HL - 1.2);
    // Tafel
    b.add(box(2.2, 0.5, 0.08), 0x1d4f8f, 0, top - 0.55 - slope * HL, -HL - 0.2);
    // Treppe zum Boden (zwei Läufe an der Außenseite)
    if (deck > 0.7) {
        const steps = Math.ceil(deck / 0.3), run = 0.34;
        for (let k = 0; k < steps; k++) b.add(box(1.2, 0.1, run), 0x6c737b, X1 + 0.75, deck - (k + 1) * (deck / steps), HL * 0.2 - 0.2 - k * run);
        const zE = HL * 0.2 - 0.2 - steps * run;
        b.beam([X1 + 1.35, deck + 1.0, HL * 0.2], [X1 + 1.35, 1.0, zE], 0.04, STEEL).beam([X1 + 0.15, deck - 0.2, HL * 0.2], [X1 + 0.15, -0.2, zE], 0.07, STEEL).beam([X1 + 1.35, deck - 0.2, HL * 0.2], [X1 + 1.35, -0.2, zE], 0.07, STEEL);
    }
    g.add(b.mesh(TINT));
    return g;
}
