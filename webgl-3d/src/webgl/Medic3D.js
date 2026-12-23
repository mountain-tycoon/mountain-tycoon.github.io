// ============================================================
// SANITÄTSSTATION UND KLINIK (Dez. 2026), im Baustil des Gebiets (Baukasten aus Houses3D.js). Vorderseite = +z, Boden y = 0.
//   Station: verputztes Haus mit verglastem Windfang, daneben die offene Garage fürs Skidoo, Hundehütte samt Suchhund.
//   Klinik:  Hauptbau mit Landeplatz auf dem Dach, Bettenhaus, Notaufnahme mit Rettungswagen, gläserner Aufzugsturm.
// `userData`, worauf die Szene baut (lokale Koordinaten):
//   door { x, z, in: { x, z } } = Eingang für die Trage · park { x, z, yaw } = Stellplatz des Skidoos
//   helipadY, padR, padDoor { x, z, in } = Landeplatz und Tür vom Aufzugsturm · openDoor(name) hält eine Schiebetür kurz offen
//   alarm = true lässt das Blaulicht laufen · dog = der Hund (die Szene blendet ihn aus, solange die Suchhunde draußen sind)
// ============================================================
import * as THREE from 'three';
import { houseKit, houseLook, block, windowAt, bench, board, chimney, glassBox, lantern, MX } from './Houses3D.js';
import { makeSearchDog } from './AvaSearch3D.js';
import { makeCar } from './Cars3D.js';

const RED = 0xcf2430, WHITE = 0xf1f3f4, DK = 0x2b323a, STEEL = 0xa8b0b8, ORANGE = 0xe8641f;
const glow = (color, k) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
let G = null;
/** Leuchtende Schilder und Platzfeuer: bei Tag matt, nachts hell. Von allen Stationen und Kliniken geteilt. */
const glows = () => (G ||= { red: glow(RED, 0.25), white: glow(0xf4f6f8, 0.15), green: glow(0x35c46a, 0.3), amber: glow(0xf2b21c, 0.3) });
const setGlow = (d) => { const m = glows(); m.red.emissiveIntensity = 0.25 + d * 0.75; m.white.emissiveIntensity = 0.12 + d * 0.5; m.green.emissiveIntensity = 0.3 + d * 1.5; m.amber.emissiveIntensity = 0.3 + d * 1.3; };

/** Einzelnes Netz mit leuchtendem Material aus vielen Kisten [b, h, t, x, y, z, ry]. */
function glowBoxes(g, mat, list) {
    const pos = [], nor = [], v = new THREE.Vector3();
    for (const [w, h, d, x, y, z, ry = 0] of list) {
        const q = new THREE.BoxGeometry(w, h, d).toNonIndexed().applyMatrix4(MX(x, y, z, ry)), p = q.attributes.position, n = q.attributes.normal;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); nor.push(v.x, v.y, v.z); }
        q.dispose();
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
}
/** Leuchtkasten mit Kreuz auf beiden Seiten: [weiße Kisten, rote Kisten]. */
const crossBox = (x, y, z, s, ry = 0, d = 0.12) => [[[s, s, d, x, y, z, ry]], [[s * 0.66, s * 0.22, d + 0.02, x, y, z, ry], [s * 0.22, s * 0.66, d + 0.02, x, y, z, ry]]];

/** Zweiflügelige Glasschiebetür; `set(k)` öffnet sie 0…1 (die Flügel schieben sich hinter dem Rahmen zusammen). */
function slideDoor(g, x, y, z, ry, w, h) {
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o);
    const wings = [-1, 1].map((s) => {
        const K = houseKit(1), b = w / 2; K.box('pane', 0, b - 0.02, h - 0.04, 0.015, 0, h / 2, 0);
        for (const e of [-1, 1]) K.box('paint', DK, 0.03, h, 0.03, e * (b / 2 - 0.015), h / 2, 0);
        for (const e of [0.015, h - 0.015]) K.box('paint', DK, b, 0.03, 0.03, 0, e, 0);
        K.box('paint', RED, b - 0.05, 0.035, 0.018, 0, h * 0.52, 0);
        const m = K.done(); m.traverse((q) => { if (q.isMesh) q.userData.keep = true; }); o.add(m); m.position.set(s * b / 2, 0, 0.02); return { m, s };
    });
    return (k) => { for (const q of wings) { const e = 1 - k * 0.8; q.m.scale.x = e; q.m.position.x = q.s * w * (0.5 - 0.25 * e); } };
}
/** Türen, Blaulicht, Hund: gemeinsame Bewegung. */
function live(g, doors, extra) {
    const ud = g.userData, st = {}; for (const k of Object.keys(doors)) st[k] = { k: 0, till: -1 };
    let now = 0, want = [];
    ud.openDoor = (name) => { want.push(name); };
    ud.setNight = (d) => setGlow(Math.max(0, Math.min(1, +d)));
    ud.update = (t) => {
        const dt = Math.min(0.1, Math.max(0, t - now)); now = t;
        for (const n of want) if (st[n]) st[n].till = t + 1.4;
        want.length = 0;
        for (const [n, s] of Object.entries(st)) { const to = t < s.till ? 1 : 0; if (s.k !== to) { s.k += Math.sign(to - s.k) * Math.min(Math.abs(to - s.k), dt * 1.8); doors[n](s.k * s.k * (3 - 2 * s.k)); } }
        extra(t, dt);
    };
}
const beacon = () => { const m = new THREE.MeshStandardMaterial({ color: 0x3f7fe0, emissive: 0x2f7bff, emissiveIntensity: 0.25, roughness: 0.25 }); return { m, set: (t, on) => { m.emissiveIntensity = on ? (Math.sin(t * 11) > 0.2 ? 2.6 : 0.3) : 0.25; } }; };

/** Sanitätsstation. Liefert { group, smoke, sign, top }. */
export function buildMedical(seed = 1) {
    const K = houseKit(seed + 31), L = houseLook(), x0 = -0.6, w = 2.3, zf = 0.72;
    const b = block(K, { x: x0, z: zf - 0.95, w, d: 1.9, floors: 1, fh: 1.2, lowFloors: 1, y0: 0.24, axis: 'z', rows: { 0: 'none' }, bay: 0.95 });
    const smoke = chimney(K, x0 - 0.62, -0.7, b.top, b.yr + 0.3);
    K.at(MX(x0, 0, zf + 0.004), () => { for (const s of [-1, 1]) windowAt(K, s * 0.83, 0.86, 0.36, 0.56, { shut: false }); });
    // roter Streifen rings ums Haus (vorn neben dem Windfang)
    for (const s of [-1, 1]) { K.box('paint', RED, 0.52, 0.09, 0.02, x0 + s * 0.88, 0.42, zf + 0.012); K.box('paint', RED, 0.02, 0.09, 1.9, x0 + s * (w / 2 + 0.012), 0.42, zf - 0.95); }
    // ===== Windfang: Glasseiten, Pultdach, dahinter der erleuchtete Behandlungsraum =====
    const pw = 1.02, pd = 0.62, ph = 1.16, pz = zf + pd;
    K.box('stone', 0, pw + 0.12, 0.5, pd + 0.16, x0, -0.21, zf + pd / 2 + 0.04);
    K.box('lit', 0, pw - 0.06, ph - 0.05, 0.02, x0, ph / 2 + 0.02, zf + 0.03); K.box('paint', 0xdfe4e6, pw - 0.1, 0.34, 0.03, x0, 0.2, zf + 0.04);
    for (const s of [-1, 1]) {
        K.box('pane', 0, 0.02, ph, pd, x0 + s * pw / 2, ph / 2, zf + pd / 2); K.box('paint', L.frame, 0.06, ph, 0.06, x0 + s * pw / 2, ph / 2, pz);
        K.box('paint', L.frame, 0.04, 0.05, pd, x0 + s * pw / 2, 0.36, zf + pd / 2);
    }
    K.box('paint', L.trim, pw + 0.1, 0.1, 0.07, x0, ph + 0.03, pz);
    { const p = [[x0 - pw / 2 - 0.12, ph + 0.09, pz + 0.16], [x0 + pw / 2 + 0.12, ph + 0.09, pz + 0.16], [x0 + pw / 2 + 0.12, ph + 0.27, zf], [x0 - pw / 2 - 0.12, ph + 0.27, zf]]; K.slab('wood', 0, p, 0.05); K.slab('snow', 0, p, 0.09, 0.05, 0.05); }
    lantern(K, x0 + pw / 2 + 0.17, 1.02, zf + 0.12);
    const sign = board(K, x0, ph + 0.33, pz + 0.1, 1.26, 0.23);
    // ===== Garage fürs Skidoo: vorn offen, Tor hochgefahren, innen Licht, Regal und Werkbank =====
    const gx0 = x0 + w / 2 + 0.02, gx1 = 2.1, gw = gx1 - gx0, gm = (gx0 + gx1) / 2, gz = 0.66, gb = -1.04, gh = 1.18, gd = gz - gb;
    K.box('stone', 0, gw, 0.5, gd, gm, -0.2, (gz + gb) / 2); K.box('low', 0, gw, gh, 0.08, gm, gh / 2, gb); K.box('low', 0, 0.08, gh, gd, gx1 - 0.04, gh / 2, (gz + gb) / 2);
    K.box('paint', L.trim, 0.1, gh, 0.1, gx1 - 0.05, gh / 2, gz); K.box('paint', L.trim, 0.1, gh, 0.1, gx0 + 0.05, gh / 2, gz); K.box('wood', 0, gw, 0.2, 0.1, gm, gh + 0.02, gz);
    for (let i = 0; i < 3; i++) K.box('paint', i ? 0xc9ced3 : RED, gw - 0.22, 0.025, 0.24, gm, gh - 0.13 + i * 0.012, gz - 0.14 - i * 0.26, 0.05);      // Sektionaltor unter der Decke
    K.box('lamp', 0, 0.6, 0.03, 0.06, gm, gh - 0.17, gb + 0.55);
    K.box('wood', 0, gw - 0.2, 0.04, 0.2, gm, 0.42, gb + 0.16); K.box('wood', 0, gw - 0.2, 0.03, 0.16, gm, 0.76, gb + 0.13);
    for (const [dx, c, h] of [[-0.42, 0xc8322d, 0.16], [-0.18, 0xe8b21e, 0.12], [0.1, 0x2f6fa8, 0.15], [0.36, ORANGE, 0.12]]) K.box('paint', c, 0.17, h, 0.12, gm + dx, 0.78 + h / 2, gb + 0.13);
    for (const dx of [-0.36, 0.3]) K.box('paint', 0xb52a22, 0.12, 0.17, 0.09, gm + dx, 0.525, gb + 0.15);                                                    // Kanister
    K.box('paint', DK, 0.14, 0.1, 0.1, gm - 0.05, 0.49, gb + 0.15);
    for (const s of [0, 1]) K.put('paint', new THREE.TorusGeometry(0.1, 0.02, 5, 12), s ? 0x3f8f5a : ORANGE, MX(gx1 - 0.1, 0.82, -0.5 + s * 0.32, Math.PI / 2));      // Seile an der Wand
    { const p = [[gx0 - 0.02, gh + 0.3, gz + 0.2], [gx1 + 0.18, gh + 0.1, gz + 0.2], [gx1 + 0.18, gh + 0.1, gb - 0.14], [gx0 - 0.02, gh + 0.3, gb - 0.14]]; K.slab('roof', 0, p, 0.06); K.slab('snow', 0, p, 0.11, 0.07, 0.06); }
    // ===== Drumherum: Ersatz-Akja und Ski an der Wand, Hundehütte, Lawinenlage-Tafel, Funkmast, Bank =====
    const lx = x0 - w / 2 - 0.1;
    K.at(MX(lx - 0.03, 0, 0.42, -Math.PI / 2, -0.12), () => { K.box('paint', ORANGE, 0.3, 1.0, 0.08, 0, 0.55, 0); K.box('paint', 0xb94a12, 0.22, 0.86, 0.03, 0, 0.56, 0.045); for (const s of [-1, 1]) K.box('metal', STEEL, 0.025, 0.95, 0.03, s * 0.14, 0.56, 0.07); K.box('paint', WHITE, 0.15, 0.15, 0.012, 0, 0.72, 0.064); K.box('paint', RED, 0.11, 0.035, 0.014, 0, 0.72, 0.067); K.box('paint', RED, 0.035, 0.11, 0.014, 0, 0.72, 0.067); });
    for (let i = 0; i < 4; i++) K.at(MX(lx - 0.02, 0, -0.1 - i * 0.12, -Math.PI / 2, -0.1), () => { K.box('paint', [RED, 0x2f6fa8, RED, 0xe8b21e][i], 0.05, 0.98, 0.018, 0, 0.5, 0); K.box('paint', DK, 0.055, 0.12, 0.05, 0, 0.42, 0.02); });
    K.at(MX(-1.86, 0, 1.12, 0.35), () => {
        for (const s of [-1, 1]) K.box('wood', 0, 0.03, 0.36, 0.5, s * 0.2, 0.2, 0); K.box('wood', 0, 0.4, 0.36, 0.03, 0, 0.2, -0.24);
        for (const s of [-1, 1]) K.box('wood', 0, 0.12, 0.36, 0.03, s * 0.14, 0.2, 0.24); K.box('wood', 0, 0.4, 0.09, 0.03, 0, 0.34, 0.24); K.box('paint', DK, 0.34, 0.03, 0.46, 0, 0.04, 0);
        for (const s of [-1, 1]) { const p = [[0, 0.56, -0.32], [0, 0.56, 0.34], [s * 0.3, 0.34, 0.34], [s * 0.3, 0.34, -0.32]]; K.slab('wood', 0, p, 0.03); K.slab('snow', 0, p, 0.06, 0.03, 0.03); }
        K.cyl('metal', STEEL, 0.07, 0.06, 0.05, 0.34, 0.025, 0.36, 0, 0, 10);
    });
    K.at(MX(0.62, 0, 1.0, 0.25), () => {      // Lawinenlagebericht: fünf Stufen, der Zeiger steht auf der dritten
        K.box('wood', 0, 0.05, 0.86, 0.05, 0, 0.43, -0.03); K.box('paint', WHITE, 0.32, 0.42, 0.03, 0, 0.72, 0); K.box('wood', 0, 0.38, 0.04, 0.09, 0, 0.95, 0.01); K.box('snow', 0, 0.38, 0.04, 0.1, 0, 0.985, 0.01);
        [0x8fc43f, 0xf4e02c, 0xf39a1f, 0xd9262c, 0x3a1416].forEach((c, i) => K.box('paint', c, 0.14, 0.058, 0.012, -0.05, 0.57 + i * 0.068, 0.017)); K.box('paint', DK, 0.07, 0.03, 0.014, 0.08, 0.57 + 2 * 0.068, 0.018);
    });
    bench(K, x0 - 0.86, 0, zf + 0.22, 0, 0.56);
    K.cyl('metal', STEEL, 0.018, 0.026, 1.25, x0 + 0.7, b.top + 0.75, -0.85, 0, 0, 6); for (const [y, l] of [[1.05, 0.34], [1.2, 0.24]]) K.box('metal', STEEL, l, 0.018, 0.018, x0 + 0.7, b.top + y, -0.85);
    K.cyl('paint', DK, 0.12, 0.12, 0.08, gm + 0.35, gh + 0.32, gz + 0.02, 0, 0, 10);
    K.cyl('metal', STEEL, 0.03, 0.035, 1.75, 2.02, 0.87, 1.32, 0, 0, 8);
    const g = K.done(), [cw, cr] = crossBox(2.02, 1.86, 1.32, 0.44, 0.3); glowBoxes(g, glows().white, cw); glowBoxes(g, glows().red, cr);
    const bl = beacon(), lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.13, 10), bl.m); lamp.position.set(gm + 0.35, gh + 0.42, gz + 0.02); lamp.userData.keep = true; g.add(lamp);
    const dog = makeSearchDog(seed); dog.position.set(-1.62, 0.05, 1.72); dog.rotation.y = 0.5; dog.traverse((o) => { if (o.isMesh) o.userData.keep = true; }); g.add(dog);
    const door = slideDoor(g, x0, 0.05, pz + 0.01, 0, pw - 0.06, ph - 0.07);
    Object.assign(g.userData, { door: { x: x0, z: pz + 0.05, in: { x: x0, z: zf + 0.25 } }, park: { x: gm + 0.1, z: 2.95, yaw: 0 }, dog, alarm: false });
    live(g, { main: door }, (t) => { bl.set(t, g.userData.alarm); if (dog.visible) { const q = t * 0.13 % 1; dog.userData.pose({ t, wag: q < 0.5 ? 0.9 : 0.25, nose: q > 0.8 ? 0.7 : Math.sin(t * 0.7) * 0.12, bark: q > 0.62 && q < 0.66 ? 1 : 0 }); } });
    return { group: g, smoke, sign, top: b.yr };
}

/** Schlichte Klinikfassade: Fensterachsen, dazwischen Lärchenlamellen (Ursprung = Wandfuß Mitte, +z nach außen). */
function facade(K, w, y0, fh, floors, bays, skip) {
    const bw = w / bays, ww = Math.min(0.62, bw * 0.62);
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
        const x = ((i + 0.5) / bays - 0.5) * w, y = y0 + f * fh + fh * 0.54; if (skip && skip(f, x)) continue;
        K.box(K.rnd() < 0.7 ? 'lit' : 'dark', 0, ww, 0.6, 0.02, x, y, 0.008, 0, 0, 0, true);
        for (const s of [-1, 1]) { K.box('paint', DK, 0.035, 0.66, 0.06, x + s * ww / 2, y, 0.03, 0, 0, 0, true); K.box('paint', DK, ww, 0.035, 0.06, x, y + s * 0.315, 0.03, 0, 0, 0, true); }
        K.box('paint', DK, 0.022, 0.6, 0.03, x + ww * 0.18, y, 0.025, 0, 0, 0, true); K.box('snow', 0, ww + 0.04, 0.03, 0.08, x, y - 0.315, 0.06);
        const lw = bw - ww - 0.08; if (f && lw > 0.12) for (let k = 0, n = Math.round(lw / 0.075); k < n; k++) K.box('wood', 0, 0.045, 0.66, 0.035, x + bw / 2 + ((k + 0.5) / n - 0.5) * lw, y, 0.02, 0, 0, 0, true);
    }
}
/** Flachdach mit Attika und Schneedecke. */
function flatRoof(K, x, z, w, d, y) {
    K.box('metal', 0x5b636c, w + 0.1, 0.16, d + 0.1, x, y + 0.02, z); K.box('snow', 0, w - 0.08, 0.05, d - 0.08, x, y + 0.115, z);
    for (const s of [-1, 1]) { K.box('metal', 0x5b636c, w + 0.12, 0.12, 0.07, x, y + 0.14, z + s * (d / 2 + 0.02)); K.box('metal', 0x5b636c, 0.07, 0.12, d + 0.12, x + s * (w / 2 + 0.02), y + 0.14, z); }
}

/** Klinik mit Landeplatz. Liefert { group, sign, sign2, flags, top }. */
export function buildClinic(seed = 1) {
    const K = houseKit(seed + 57), L = houseLook(), y0 = 0.22, fh = 1.04, FL = 3, top = y0 + FL * fh, mw = 4.0, md = 3.3, mx = 0, mz = -0.3, fz = mz + md / 2;
    // ===== Hauptbau: Erdgeschoss in der Art des Gebiets, darüber heller Putz mit Lärchenlamellen =====
    K.box('stone', 0, mw + 0.14, y0 + 0.5, md + 0.14, mx, y0 / 2 - 0.25, mz); K.box('low', 0, mw, fh, md, mx, y0 + fh / 2, mz); K.box('paint', WHITE, mw + 0.08, top - y0 - fh, md + 0.08, mx, (top + y0 + fh) / 2, mz);
    K.box('paint', L.trim, mw + 0.12, 0.07, md + 0.12, mx, y0 + fh, mz); K.box('paint', RED, mw + 0.1, 0.1, md + 0.1, mx, top - 0.1, mz);
    const wall = (up) => (up ? 0.044 : 0.004);
    for (const up of [0, 1]) {
        const n = up ? FL - 1 : 1, yy = y0 + up * fh, e = wall(up);
        K.at(MX(mx, 0, fz + e), () => facade(K, mw, yy, fh, n, 4, (f, x) => !up && x > -1.6 && x < 1.1));
        K.at(MX(mx, 0, mz - md / 2 - e, Math.PI), () => facade(K, mw, yy, fh, n, 4));
        K.at(MX(mx + mw / 2 + e, 0, mz, Math.PI / 2), () => facade(K, md, yy, fh, n, 3, (f, x) => !up || x > 0.3));      // rechts stehen Notaufnahme und Aufzugsturm davor
        K.at(MX(mx - mw / 2 - e, 0, mz, -Math.PI / 2), () => facade(K, md, yy, fh, n, 3, (f) => !(up && f === n - 1)));
    }
    flatRoof(K, mx, mz, mw + 0.08, md + 0.08, top);
    // ===== Bettenhaus links: richtiges Haus im Stil des Gebiets, mit Balkonen =====
    const wing = block(K, { x: -3.2, z: -0.5, w: 2.3, d: 2.7, floors: 2, fh: 1.0, y0, axis: 'z', balc: [1], balcOver: 0.1, bay: 0.85, skip: 'r' });
    // ===== Foyer mit Vordach =====
    glassBox(K, -0.55, y0 * 0.3, fz + 0.42, 1.9, 1.02, 0.84, DK);
    for (const s of [-1, 1]) K.cyl('metal', STEEL, 0.035, 0.035, 1.2, -0.55 + s * 0.8, 0.6, fz + 1.5, 0, 0, 8);
    { const p = [[-1.5, 1.24, fz + 1.62], [0.4, 1.24, fz + 1.62], [0.4, 1.24, fz + 0.86], [-1.5, 1.24, fz + 0.86]]; K.slab('wood', 0, p, 0.07); K.slab('snow', 0, p, 0.08, 0.05, 0.07); }
    K.box('stone', 0, 1.9, 0.12, 0.9, -0.55, 0.0, fz + 1.25);
    // ===== Notaufnahme rechts: Tor mit Lichtband, Vordach auf Stützen, darunter der Rettungswagen =====
    const ex = 3.2, ew = 2.36, ez0 = -0.7, ez1 = 0.95, eh = 1.42, em = (ez0 + ez1) / 2;
    K.box('stone', 0, ew + 0.1, 0.6, ez1 - ez0 + 0.1, ex, -0.18, em); K.box('low', 0, ew, eh, ez1 - ez0, ex, eh / 2 + 0.06, em); flatRoof(K, ex, em, ew, ez1 - ez0, eh + 0.06);
    K.at(MX(ex + ew / 2 + 0.004, 0, em, Math.PI / 2), () => facade(K, ez1 - ez0, 0.12, fh + 0.1, 1, 2));
    const dx = 2.66, dw = 1.0, dh = 1.08;                                                       // Schiebetür der Notaufnahme
    K.box('lit', 0, dw, dh, 0.02, dx, dh / 2 + 0.05, ez1 + 0.006); for (const s of [-1, 1]) K.box('paint', DK, 0.05, dh + 0.06, 0.1, dx + s * dw / 2, dh / 2 + 0.05, ez1 + 0.04); K.box('paint', DK, dw + 0.1, 0.06, 0.1, dx, dh + 0.08, ez1 + 0.04);
    K.at(MX(3.82, 0, ez1 + 0.004), () => windowAt(K, 0, 0.78, 0.62, 0.62, { shut: false, frame: DK, big: true, plain: true }));
    K.box('metal', 0x5b636c, ew + 0.1, 0.1, 1.5, ex, 1.6, ez1 + 0.74); K.box('snow', 0, ew, 0.08, 1.4, ex, 1.69, ez1 + 0.74); K.box('paint', RED, ew + 0.12, 0.2, 0.05, ex, 1.6, ez1 + 1.5);
    for (const s of [-1, 1]) { K.cyl('metal', STEEL, 0.045, 0.045, 1.6, ex + s * (ew / 2 - 0.08), 0.8, ez1 + 1.36, 0, 0, 8); K.box('paint', 0xe8b21e, 0.13, 0.34, 0.13, ex + s * (ew / 2 - 0.08), 0.2, ez1 + 1.36); }
    K.box('lamp', 0, ew * 0.7, 0.025, 0.08, ex, 1.54, ez1 + 0.75);
    // ===== Aufzugsturm: Glasband vorn, oben die Tür zum Landeplatz =====
    const tx = 3.55, tz = -1.5, tw = 1.3, td = 1.4, py = top + 0.62, th = py + 1.36;
    K.box('stone', 0, tw + 0.1, 0.6, td + 0.1, tx, -0.1, tz); K.box('paint', WHITE, tw, th - 0.1, td, tx, (th + 0.1) / 2, tz); K.box('paint', RED, tw + 0.03, 0.1, td + 0.03, tx, th - 0.12, tz); flatRoof(K, tx, tz, tw, td, th);
    for (const [w2, m] of [[tw, MX(tx, 0, tz + td / 2 + 0.004)], [td, MX(tx + tw / 2 + 0.004, 0, tz, Math.PI / 2)]]) K.at(m, () => {
        K.box('lit', 0, 0.36, th - 1.9, 0.02, -w2 * 0.18, 1.62 + (th - 1.9) / 2 - 0.02, 0.006, 0, 0, 0, true); for (const s of [-1, 1]) K.box('paint', DK, 0.035, th - 1.9, 0.05, -w2 * 0.18 + s * 0.19, 1.6 + (th - 1.9) / 2, 0.02);
        for (let y = 1.62; y < th - 0.3; y += fh / 2) K.box('paint', DK, 0.38, 0.03, 0.04, -w2 * 0.18, y, 0.02);
    });
    const door2 = { x: tx - tw / 2, z: tz + 0.05 };
    K.at(MX(door2.x - 0.004, 0, door2.z, -Math.PI / 2), () => { K.box('lit', 0, 0.86, 1.02, 0.02, 0, py + 0.52, 0.006); K.box('paint', DK, 0.98, 0.06, 0.1, 0, py + 1.07, 0.04); for (const s of [-1, 1]) K.box('paint', DK, 0.05, 1.04, 0.1, s * 0.46, py + 0.53, 0.04); K.box('lamp', 0, 0.4, 0.05, 0.05, 0, py + 1.15, 0.05); });
    // ===== Landeplatz: Achteck auf Stahlstreben, Fangnetz, Steg zum Turm =====
    const R = 2.15, oct = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    K.cyl('metal', 0x7b848d, R - 0.02, R - 0.16, 0.12, 0, py - 0.1, 0, 0, 0, 16); K.cyl('paint', 0x4a545c, R, R, 0.06, 0, py - 0.03, 0, 0, 0, 16);
    K.put('paint', new THREE.RingGeometry(R - 0.2, R - 0.1, 32).rotateX(-Math.PI / 2), WHITE, MX(0, py + 0.004, 0)); K.put('paint', new THREE.RingGeometry(1.06, 1.18, 28).rotateX(-Math.PI / 2), 0xf2c12e, MX(0, py + 0.004, 0));
    K.at(MX(0, py + 0.004, 0, Math.PI / 4), () => { for (const s of [-1, 1]) K.box('paint', WHITE, 0.2, 0.008, 1.1, s * 0.36, 0, 0); K.box('paint', WHITE, 0.6, 0.008, 0.2, 0, 0, 0); });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, [ax, az] = oct(R - 0.25, a), cx = Math.max(-1.8, Math.min(1.8, ax * 0.8)), cz = Math.max(mz - 1.5, Math.min(mz + 1.5, az * 0.8)); K.beam('metal', 0x8b949d, [cx, top + 0.08, cz], [ax, py - 0.12, az], 0.09); }
    for (let i = 0; i < 24; i++) {      // Fangnetz: Ausleger, Randseil, Querseil – am Steg offen
        const a = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2, gap = (q) => { const [x, z] = oct(R, q); return x > 1.2 && z < 0.35 && z > -1.9; }; if (gap(a)) continue;
        const P = (r, y, q) => { const [x, z] = oct(r, q); return [x, y, z]; };
        K.beam('metal', STEEL, P(R - 0.03, py - 0.05, a), P(R + 0.36, py + 0.06, a), 0.03); if (gap(a1)) continue;
        K.beam('metal', STEEL, P(R + 0.36, py + 0.06, a), P(R + 0.36, py + 0.06, a1), 0.022); K.beam('metal', STEEL, P(R + 0.17, py + 0.005, a), P(R + 0.17, py + 0.005, a1), 0.014);
    }
    K.box('metal', 0x7b848d, 1.5, 0.08, 1.0, door2.x - 0.7, py - 0.045, door2.z);
    for (const s of [-1, 1]) { const z = door2.z + s * 0.48; K.box('metal', STEEL, 0.8, 0.03, 0.03, door2.x - 0.4, py + 0.42, z); K.box('metal', STEEL, 0.8, 0.02, 0.02, door2.x - 0.4, py + 0.22, z); for (const q of [0.02, 0.4, 0.78]) K.box('metal', STEEL, 0.03, 0.44, 0.03, door2.x - q, py + 0.2, z); }
    // Dachtechnik, Windsack-Mast, Haltebügel, Wege
    K.box('metal', 0x99a1a9, 0.6, 0.34, 0.5, -1.55, top + 0.3, -1.5); K.box('paint', DK, 0.46, 0.03, 0.36, -1.55, top + 0.485, -1.5);
    K.cyl('metal', STEEL, 0.02, 0.03, 1.1, tx + 0.45, th + 0.6, tz - 0.5, 0, 0, 6);
    for (let i = 0; i < 4; i++) K.put('paint', new THREE.CylinderGeometry(0.1 - i * 0.015, 0.085 - i * 0.015, 0.16, 10, 1).rotateZ(Math.PI / 2 - 0.25), i % 2 ? WHITE : 0xe0532a, MX(tx + 0.45 - 0.1 - i * 0.155, th + 1.08 - i * 0.04, tz - 0.5));
    bench(K, -2.2, 0, fz + 1.0, 0, 0.8); bench(K, 1.05, 0, fz + 0.3, 0, 0.7);
    for (const [x, z] of [[-3.9, 1.5], [-3.0, 1.62], [0.95, fz + 1.0]]) { K.cyl('wood', 0, 0.17, 0.14, 0.24, x, 0.12, z, 0, 0, 8); for (const [r, y] of [[0.2, 0.36], [0.15, 0.56], [0.09, 0.74]]) { K.put('paint', new THREE.ConeGeometry(r, 0.3, 7), 0x2f5a3c, MX(x, y, z)); K.put('snow', new THREE.ConeGeometry(r * 0.7, 0.13, 7), 0, MX(x, y + 0.1, z)); } }
    const sign = board(K, -0.55, 1.42, fz + 1.63, 1.5, 0.26), sign2 = { x: ex, y: 1.6, z: ez1 + 1.53, w: 1.5, h: 0.19 };
    const g = K.done(), M = glows(), W = [], C = [];
    for (const [x, y, z, s, ry] of [[tx + 0.24, th - 0.72, tz + td / 2 + 0.05, 0.62, 0], [tx + tw / 2 + 0.05, th - 0.72, tz - 0.26, 0.62, Math.PI / 2]]) { const [a, c] = crossBox(x, y, z, s, ry, 0.08); W.push(...a); C.push(...c); }
    glowBoxes(g, M.white, W); glowBoxes(g, M.red, C);
    glowBoxes(g, M.green, Array.from({ length: 12 }, (_, i) => { const [x, z] = oct(R - 0.05, (i + 0.25) * Math.PI / 6); return [0.08, 0.07, 0.08, x, py + 0.035, z]; }));
    glowBoxes(g, M.amber, [[0.09, 0.12, 0.09, tx + 0.45, th + 1.2, tz - 0.5], ...[-1, 1].map((s) => [0.09, 0.09, 0.09, ex + s * (ew / 2), 1.76, ez1 + 1.46])]);
    // Rettungswagen vor der Notaufnahme
    const bl = beacon(), car = makeCar(69, 'van'); car.position.set(3.86, 0.04, ez1 + 0.98); car.rotation.y = 0; const bb = new THREE.Box3().setFromObject(car), hw = (bb.max.x - bb.min.x) / 2, H = bb.max.y - 0.04;
    { const Q = houseKit(2); for (const s of [-1, 1]) { Q.box('paint', RED, 0.012, 0.075, 1.0, s * (hw - 0.035), H * 0.42, -0.12); Q.box('paint', 0xe8e23a, 0.013, 0.03, 1.0, s * (hw - 0.034), H * 0.35, -0.12); } Q.box('paint', DK, hw * 1.5, 0.03, 0.12, 0, H + 0.0, 0.3); const q = Q.done(); car.add(q); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.4, 0.05, 0.09), bl.m); bar.position.set(0, H + 0.035, 0.3); bar.userData.keep = true; car.add(bar); g.add(car);
    const d1 = slideDoor(g, dx, 0.06, ez1 + 0.06, 0, dw - 0.06, dh - 0.03), d2 = slideDoor(g, door2.x - 0.05, py, door2.z, -Math.PI / 2, 0.86, 1.02);
    Object.assign(g.userData, {
        helipadY: py + 0.01, padR: R, door: { x: dx, z: ez1 + 0.2, in: { x: dx, z: ez1 - 0.2 } }, padDoor: { x: door2.x - 0.25, z: door2.z, in: { x: door2.x + 0.15, z: door2.z } }, alarm: false
    });
    live(g, { main: d1, pad: d2 }, (t) => bl.set(t, g.userData.alarm));
    return { group: g, sign, sign2, flags: [[-1.75, 0, fz + 1.75]], top: Math.max(wing.yr, th) };
}
