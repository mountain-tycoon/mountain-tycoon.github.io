// ============================================================
// LAWINENSUCHE (Dez. 2026): Bergretter und Suchhunde rücken nach einer Lawine aus. Ablauf:
//   Skidoo fährt vor → Hunde und Retter steigen ab → Hunde suchen den Kegel im Zickzack ab, die Retter gehen mit Sonden hinterher
//   → ein Hund nimmt Witterung auf, scharrt und bellt → die Retter laufen hin, sondieren und schaufeln → der Verschüttete ist frei
//   (`onOut`, ab da holt ihn die normale Bergrettung) → sind alle draußen, geht es zurück zum Skidoo und heim.
// Alles in Weltkoordinaten; die Höhe auf dem Schneewall liefert `topAt`. Keine echten Lichter: nachts nur Stirnlampen als Schein.
// ============================================================
import * as THREE from 'three';
import { loft, kit } from './Cars3D.js';
import { GUEST_GEO as G } from './Vehicles3D.js';

export const DOG_NAMES = ['Bella', 'Arko', 'Balu'];
const COATS = [{ a: 0xc98d45, b: 0xe2b878, c: 0x8d5a26 }, { a: 0x2b2522, b: 0xb98247, c: 0x1a1614 }, { a: 0xf1ede6, b: 0xffffff, c: 0x9a5a2c }];
let mat = null, lampM = null;
const mats = () => {
    if (mat) return;
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 1, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,250,232,1)'); g.addColorStop(0.18, 'rgba(255,240,205,0.6)'); g.addColorStop(1, 'rgba(255,232,190,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    lampM = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
};
const cache = new Map();
const part = (key, build, par, x = 0, y = 0, z = 0) => {
    if (!cache.has(key)) { const K = kit(); build(K); cache.set(key, K.done().m); }
    const p = new THREE.Group(), m = new THREE.Mesh(cache.get(key), mat); m.castShadow = true; p.add(m); p.position.set(x, y, z); par.add(p); return p;
};

/** Suchhund mit Geschirr. `userData.pose({ gait, amp, nose, dig, wag, bark, hop })` stellt die Haltung. */
export function makeSearchDog(i = 0) {
    mats();
    const g = new THREE.Group(), C = COATS[i % COATS.length], k = 'd' + (i % COATS.length), body = new THREE.Group(); body.position.y = 0.3; g.add(body);
    part(k + 'b', (K) => {
        // Rumpf: Kruppe, schmale Taille, tiefer Brustkorb, Halsansatz; heller Bauch, Geschirr mit Griff und Leuchtstreifen
        K.put('m', loft([[-0.27, 0.03, 0.01, 0.07, 0.02], [-0.23, 0.075, -0.04, 0.1, 0.05], [-0.12, 0.08, -0.045, 0.108, 0.055], [0, 0.076, -0.05, 0.1, 0.055], [0.12, 0.09, -0.085, 0.112, 0.06], [0.22, 0.08, -0.07, 0.125, 0.055], [0.29, 0.05, -0.02, 0.12, 0.045]], 1.2), C.a);
        K.put('m', loft([[-0.1, 0.05, -0.054, 0, 0.03], [0.1, 0.062, -0.094, 0, 0.04], [0.23, 0.058, -0.078, 0.02, 0.04], [0.3, 0.032, -0.015, 0.05, 0.02]]), C.b);
        K.put('m', loft([[-0.02, 0.086, -0.062, 0.116, 0.06], [0.05, 0.092, -0.08, 0.118, 0.06], [0.12, 0.097, -0.093, 0.121, 0.062]]), 0xd4252b);
        K.put('m', loft([[0.035, 0.094, -0.08, 0.122, 0.06], [0.055, 0.0955, -0.084, 0.123, 0.06]]), 0xf4f0c0);
        K.box('m', 0x20242a, 0.02, 0.025, 0.1, 0, 0.135, 0.05);
    }, body);
    const neck = new THREE.Group(); neck.position.set(0, 0.07, 0.25); body.add(neck);
    part(k + 'h', (K) => {
        K.put('m', loft([[-0.05, 0.05, -0.07, 0.05, 0.04], [0.03, 0.052, -0.02, 0.1, 0.045], [0.08, 0.048, 0.03, 0.145, 0.04]], 1.2), C.a);
        K.put('m', loft([[0.02, 0.035, 0.08, 0.16, 0.03], [0.06, 0.058, 0.06, 0.18, 0.045], [0.12, 0.056, 0.055, 0.175, 0.045], [0.155, 0.038, 0.06, 0.137, 0.03]], 1.2), C.a);
        K.put('m', loft([[0.135, 0.035, 0.06, 0.125, 0.025], [0.185, 0.031, 0.06, 0.112, 0.024], [0.212, 0.025, 0.066, 0.106, 0.02]], 1.2), C.b);
        K.put('m', new THREE.SphereGeometry(0.014, 7, 5), 0x15110f, 0, 0.101, 0.214);
        for (const s of [-1, 1]) {
            K.put('m', new THREE.SphereGeometry(0.009, 6, 5), 0x120c08, s * 0.034, 0.135, 0.152);
            if (i % COATS.length === 1) K.put('m', new THREE.ConeGeometry(0.026, 0.08, 4), C.c, s * 0.038, 0.2, 0.07, -0.1, 0, s * -0.16);      // Stehohren
            else K.box('m', C.c, 0.014, 0.08, 0.05, s * 0.06, 0.125, 0.075, 0.1, 0, s * 0.16);                                                 // Hängeohren
        }
        K.put('m', new THREE.TorusGeometry(0.053, 0.009, 5, 12), 0xd4252b, 0, 0.015, 0.015, 1.05);
    }, neck);
    const legs = [[-1, 0.17], [1, 0.17], [-1, -0.19], [1, -0.19]].map(([s, z], n) => part(k + (n < 2 ? 'f' : 'r'), (K) => {
        const f = n < 2;
        if (f) { K.put('m', new THREE.CapsuleGeometry(0.036, 0.08, 3, 8), C.a, 0, -0.045, 0.004, 0.1); K.put('m', new THREE.CylinderGeometry(0.03, 0.021, 0.15, 8), C.b, 0, -0.165, 0, -0.03); }
        else { K.put('m', new THREE.CapsuleGeometry(0.047, 0.07, 3, 8), C.a, 0, -0.035, 0.012, -0.3); K.put('m', new THREE.CylinderGeometry(0.034, 0.023, 0.1, 8), C.a, 0, -0.12, -0.012, 0.55); K.put('m', new THREE.CylinderGeometry(0.023, 0.02, 0.1, 8), C.b, 0, -0.2, -0.03, -0.12); }
        K.put('m', new THREE.SphereGeometry(0.029, 8, 6).scale(0.95, 0.62, 1.35), C.b, 0, -0.268, f ? 0.012 : -0.012);
    }, body, s * 0.055, -0.01, z));
    const tail = part(k + 't', (K) => { K.put('m', loft([[-0.2, 0.012, 0.1, 0.13, 0.01], [-0.15, 0.03, 0.05, 0.125, 0.03], [-0.08, 0.032, 0, 0.075, 0.03], [0, 0.022, -0.03, 0.02, 0.02]], 1.2), C.a); }, body, 0, 0.07, -0.25);
    g.scale.setScalar(1.02);
    g.userData.pose = (p) => {
        const a = p.amp || 0, s = p.gait || 0, d = p.dig || 0;
        legs.forEach((l, n) => { l.rotation.x = Math.sin(s + (n === 0 || n === 3 ? 0 : Math.PI)) * 0.7 * a; });
        if (d) { legs[0].rotation.x = -0.7 + Math.sin(p.t * 19) * 0.6 * d; legs[1].rotation.x = -0.7 - Math.sin(p.t * 19) * 0.6 * d; }
        body.rotation.x = 0.16 * d - (p.hop || 0) * 0.5; body.position.y = 0.3 + Math.abs(Math.sin(s)) * 0.03 * a - 0.03 * d + (p.hop || 0) * 0.22;
        neck.rotation.x = (p.nose || 0) * 1.0 - (p.bark || 0) * 0.55; neck.rotation.y = Math.sin((p.t || 0) * 5) * 0.22 * (p.nose || 0) * (1 - d);
        tail.rotation.z = Math.sin((p.t || 0) * (8 + 8 * (p.wag || 0))) * (0.15 + 0.55 * (p.wag || 0));
    };
    return g;
}

/** Stirnlampen aller Retter: 0 = Tag … 1 = Nacht. */
export const rescueLamps = (dark) => { if (lampM) lampM.opacity = dark * 0.85; };

/** Bergretter in Rot-Gelb mit Helm, Stirnlampe, Rucksack, Sonde und Schaufel. */
export function makeRescuer(i = 0) {
    mats();
    const g = new THREE.Group(), up = new THREE.Group(); up.position.y = 0.36; g.add(up);
    const med = i >= 9, red = med ? 0x2b8c86 : 0xcb2128, yel = med ? 0xf1f4f5 : 0xf3c01c, dk = 0x22272e, lite = 0xe9eee2, skin = [0xe3b08c, 0xc98d66, 0xf0c5a4][i % 3], hel = [0xf5f6f7, 0xd9262c, 0xf3c01c][i % 3];
    part((med ? 'mb' : 'rb') + i % 3, (K) => {
        const P = (geo, col, x, y, z, rx, ry, rz) => K.put('m', geo, col, x, y, z, rx, ry, rz);
        P(G.torso, red, 0, 0, 0); P(G.hem, dk, 0, -0.035, 0); P(G.collar, yel, 0, 0.262, 0);
        P(new THREE.CylinderGeometry(0.1, 0.121, 0.07, 14, 1, true).scale(1, 1, 0.8), yel, 0, 0.215, 0);
        for (const y of [0.06, 0.13]) P(new THREE.CylinderGeometry(0.108 + (y > 0.1 ? 0.004 : -0.012), 0.103 + (y > 0.1 ? 0.004 : -0.012), 0.016, 14, 1, true).scale(1, 1, 0.8), lite, 0, y, 0);
        P(G.neck, skin, 0, 0.24, 0); P(G.head, skin, 0, 0.305, 0.005);
        if (med) { P(G.helmet, [0x3a2a1c, 0x8a5a30, 0x1d1a18][i % 3], 0, 0.303, -0.008); return; }      // Klinikpersonal: Kasack statt Helm und Rucksack (ab Nummer 9)
        P(G.helmet, hel, 0, 0.308, -0.004); P(G.visor, hel, 0, 0.326, 0.01); P(G.strap, dk, 0, 0.32, 0);
        P(new THREE.BoxGeometry(0.03, 0.022, 0.018), 0xfff4d0, 0, 0.345, 0.086);
        P(new THREE.BoxGeometry(0.16, 0.21, 0.085), dk, 0, 0.12, -0.12); P(G.packTop, red, 0, 0.235, -0.12); P(new THREE.BoxGeometry(0.1, 0.02, 0.088), lite, 0, 0.11, -0.121);
    }, up);
    const legs = [-1, 1].map(s => part(med ? 'ml' : 'rl', (K) => { K.put('m', G.leg, med ? 0x2b8c86 : 0x2a3038); K.put('m', G.bootTop, 0x15181c, 0, -0.27, 0.005); K.put('m', G.boot, 0x15181c, 0, -0.31, 0.025); K.box('m', 0xf3c01c, 0.1, 0.014, 0.1, 0, -0.2, 0); }, g, s * 0.058, 0.38, 0));
    const arms = [-1, 1].map(s => part((med ? 'ma' : 'ra') + s, (K) => { const l = s * 0.07, x = Math.sin(l); K.put('m', G.arm, red, x * 0.14, -0.14, 0.01, -0.06, 0, l); K.put('m', G.cuff, yel, x * 0.2, -0.2, 0.014, -0.06, 0, l); K.put('m', G.glove, dk, x * 0.3, -0.297, 0.025); }, up, s * 0.142, 0.2, 0));
    const probe = part('rp', (K) => { K.cyl('m', 0xe8edf2, 0.007, 1.25, 0, 0, 0, 0, 0, 0, 5); for (let n = 0; n < 5; n++) K.cyl('m', 0xd9262c, 0.0085, 0.06, 0, -0.5 + n * 0.24, 0, 0, 0, 0, 5); }, up, 0, 0.12, 0.27);
    const shovel = part('rs', (K) => { K.cyl('m', 0x30363d, 0.011, 0.5, 0, 0, 0, 0, 0, 0, 6); K.box('m', 0x30363d, 0.1, 0.02, 0.02, 0, 0.25, 0); K.box('m', 0xf08a1c, 0.15, 0.19, 0.014, 0, -0.32, 0.01, -0.12); }, up, 0, -0.02, 0.3);
    const lamp = new THREE.Sprite(lampM); lamp.scale.setScalar(0.5); lamp.position.set(0, 0.345, 0.12); if (!med) up.add(lamp);
    probe.visible = shovel.visible = false; g.scale.setScalar(1.3); g.userData.lamp = lamp;
    /** gait/amp = Schritt, act = '' | 'probe' | 'shovel' | 'cheer', t = Zeit */
    g.userData.pose = ({ gait = 0, amp = 0, act = '', t = 0 }) => {
        let dy = 0;
        legs[0].rotation.x = Math.sin(gait) * 0.6 * amp; legs[1].rotation.x = -legs[0].rotation.x;
        probe.visible = act === 'probe'; shovel.visible = act === 'shovel'; up.position.y = 0.36; up.rotation.set(0.08 + 0.1 * amp, 0, 0);
        if (act === 'probe') { const d = Math.pow(Math.max(0, Math.sin(t * 2.6)), 2); probe.position.y = 0.2 - d * 0.42; up.rotation.x = 0.1 + d * 0.22; for (const a of arms) a.rotation.set(-1.35 + d * 0.6, 0, 0); arms[0].rotation.z = 0.42; arms[1].rotation.z = -0.42; }
        else if (act === 'shovel') {
            const c = (t * 0.85) % 1, dn = c < 0.45 ? c / 0.45 : 1 - (c - 0.45) / 0.55, tw = c > 0.45 ? Math.sin((c - 0.45) / 0.55 * Math.PI) : 0;
            up.rotation.set(0.45 + dn * 0.4, tw * 0.9, 0); shovel.rotation.x = 0.35 - dn * 0.7; shovel.position.y = 0.02 - dn * 0.1; legs[0].rotation.x = -0.3; legs[1].rotation.x = 0.2; up.position.y = 0.34;
            arms[0].rotation.set(-1.1 - dn * 0.2, 0, 0.4); arms[1].rotation.set(-0.85 - dn * 0.2, 0, -0.4);
        } else if (act === 'kneel') {      // ein Knie im Schnee, beide Hände arbeiten
            const w = Math.sin(t * 3.4), w2 = Math.sin(t * 2.3 + 1); dy = 0.19; legs[0].rotation.x = -1.02; legs[1].rotation.x = 1.12;
            up.rotation.set(0.52 + w2 * 0.07, w2 * 0.12, 0); arms[0].rotation.set(-1.0 + w * 0.2, 0, 0.32); arms[1].rotation.set(-1.0 - w * 0.2, 0, -0.32);
        } else if (act === 'lift') { dy = 0.1; legs[0].rotation.x = -0.6; legs[1].rotation.x = 0.55; up.rotation.x = 0.85; arms[0].rotation.set(-0.95, 0, 0.1); arms[1].rotation.set(-0.95, 0, -0.1); }
        else if (act === 'carry') { up.rotation.x = 0.14; arms[0].rotation.set(-0.62, 0, 0); arms[1].rotation.set(-0.62, 0, 0); }
        else if (act === 'front') { up.rotation.x = 0.16; arms[0].rotation.set(0.42, 0, 0); arms[1].rotation.set(0.42, 0, 0); }
        else if (act === 'hold') { const w = Math.sin(t * 5) * 0.02; dy = 0.02; up.rotation.x = 0.2 + w; arms[0].rotation.set(-1.0, 0, 0.05); arms[1].rotation.set(-1.0, 0, -0.05); }      // steht hinten auf dem Akja
        else if (act === 'hang') { up.rotation.x = -0.12; legs[0].rotation.x = -0.35 + Math.sin(t * 1.7) * 0.08; legs[1].rotation.x = -0.15; arms[0].rotation.set(-2.7, 0, -0.18); arms[1].rotation.set(-0.7, 0, 0.1); }
        else if (act === 'cheer') { arms[0].rotation.set(0, 0, -2.6 - Math.sin(t * 9) * 0.25); arms[1].rotation.set(0, 0, 0.1); }
        else { arms[0].rotation.set(-Math.sin(gait) * 0.5 * amp, 0, 0); arms[1].rotation.set(Math.sin(gait) * 0.5 * amp, 0, 0); }
        up.position.y -= dy; legs[0].position.y = legs[1].position.y = 0.38 - dy;
    };
    return g;
}

/**
 * @param o scene · half · groundAt(x, z) · drive(v, dt, tempo) → angekommen · settle(mesh, dx, dz) · makeSled() · free(x, z) → Stelle begehbar
 *          · onNews(art, victim, hundename): 'there' | 'scent' | 'out' | 'clear' | 'done' (liefert `true`, wenn der Trupp jemanden auf dem Akja mitnimmt) · bark(x, y, z)
 */
export function createAvaSearch(o) {
    const { scene, groundAt } = o;
    let S = null;
    const N = 70, P = new Float32Array(N * 3).fill(-9999), V = new Float32Array(N * 4), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const spray = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false })); spray.frustumCulled = false; spray.visible = false; scene.add(spray);
    let pi = 0;
    const puff = (x, y, z, dx, dz, n) => { for (let k = 0; k < n; k++) { const i = pi++ % N; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 4] = dx * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.9; V[i * 4 + 1] = 1.3 + Math.random() * 1.2; V[i * 4 + 2] = dz * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.9; V[i * 4 + 3] = 0.9; } };
    const topY = (x, z) => groundAt(x, z) + (S && S.topAt ? Math.max(0, S.topAt(x, z)) : 0);
    /** Schritt Richtung (x, z); liefert den Restabstand. */
    const move = (a, x, z, sp, dt, near = 0.05) => {
        const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), st = Math.min(Math.max(0, d - near), sp * dt), on = st > sp * dt * 0.2;
        if (d > 0.01) { let h = Math.atan2(dx, dz) - a.h; h = Math.atan2(Math.sin(h), Math.cos(h)); a.h += h * Math.min(1, dt * (on ? 9 : 5)); }
        if (on) { a.x += dx / d * st; a.z += dz / d * st; }
        a.amp += ((on ? 1 : 0) - a.amp) * Math.min(1, dt * 9); a.gait += sp * dt * a.stride * a.amp;
        return d - st;
    };
    const seat = (a, dt) => {
        const y = topY(a.x, a.z); a.y += (y - a.y) * Math.min(1, dt * 10); a.mesh.position.set(a.x, a.y, a.z); a.mesh.rotation.order = 'YXZ';
        const e = 0.3, sx = Math.sin(a.h) * e, sz = Math.cos(a.h) * e, p = a.dog ? Math.atan2(topY(a.x - sx, a.z - sz) - topY(a.x + sx, a.z + sz), e * 2) : 0;
        a.pitch += (Math.max(-0.7, Math.min(0.7, p)) - a.pitch) * Math.min(1, dt * 7); a.mesh.rotation.set(a.pitch, a.h, 0);
    };
    const open = () => S.victims.filter(v => !v.out);
    const freed = (v, by) => { if (v.out) return; v.out = true; v.by = by; S.dig?.(v.x, v.z, 1.5); o.onNews('out', v, by === 'team' && v.dog ? v.dog.name : ''); if (!open().length) S.doneT = 0; };
    const stop = () => { if (!S) return; for (const a of [...S.dogs, ...S.men]) scene.remove(a.mesh); scene.remove(S.sled.mesh); S = null; spray.visible = false; };

    return {
        /** pts: Bahn in Weltpunkten · wide(f): halbe Breite · topAt(x, z) · dig(x, z, r, anteil) · victims [{ x, z, g }] · from · dogs, men · delay */
        start(c) {
            stop();
            const n = c.pts.length - 1;
            const spot = (f, side) => { const q = Math.max(0, Math.min(1, f)) * n, i = Math.min(n - 1, Math.floor(q)), k = q - i, a = c.pts[i], b = c.pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, w = side * c.wide(f), ov = Math.max(0, f - 1) * n * l; return { x: a.x + (b.x - a.x) * k - (b.z - a.z) / l * w + (b.x - a.x) / l * ov, z: a.z + (b.z - a.z) * k + (b.x - a.x) / l * w + (b.z - a.z) / l * ov }; };
            let park = null; for (const [f, s] of [[1.12, 0], [1.0, 1.5], [1.0, -1.5], [0.85, 1.7], [0.85, -1.7], [0.6, 1.8], [0.6, -1.8]]) { const q = spot(f, s); if (o.free(q.x, q.z)) { park = q; break; } }
            park = park || spot(0.98, 0);
            const sled = { mesh: o.makeSled(), _target: null, _hdg: null }; sled.mesh.userData.foot = sled.mesh.userData.foot || { w: 0.3, l: 0.55 };
            sled.mesh.position.set(c.from.x, groundAt(c.from.x, c.from.z), c.from.z); sled.mesh.visible = false; scene.add(sled.mesh);
            const agent = (mesh, x) => { mesh.visible = false; scene.add(mesh); return { mesh, x: park.x, z: park.z, y: 0, h: 0, pitch: 0, amp: 0, gait: 0, st: 'sit', t: 0, ...x }; };
            S = { ...c, spot, park, sled, t: -(c.delay || 0), ph: 'drive', phT: 0, doneT: -1, clear: !c.victims.length,
                dogs: Array.from({ length: c.dogs }, (_, i) => agent(makeSearchDog(i), { dog: true, i, name: DOG_NAMES[i % 3], stride: 5.2, k: 0, bark: 0, turns: 0 })),
                men: Array.from({ length: c.men }, (_, i) => agent(makeRescuer(i), { i, stride: 4.6, k: 0, job: null })) };
            for (const v of S.victims) Object.assign(v, { called: false, out: false, prog: 0 });
        },
        update(dt, t, dark) {
            if (!S || dt <= 0) return;
            S.t += dt; lampM.opacity = dark * 0.85;
            const sl = S.sled;
            if (S.ph === 'drive' || S.ph === 'leave') {
                if (S.t < 0) return;
                sl.mesh.visible = true; S.phT += dt;
                const to = S.ph === 'drive' ? S.park : S.from, p = sl.mesh.position, d = Math.hypot(to.x - p.x, to.z - p.z);
                // Fahrmodell mit Wegsuche; dauert es zu lange, geht es geradewegs hin (kein Auftauchen aus dem Nichts)
                let ok = d < 1.2;
                if (!ok) { if (S.phT < 24) { sl._target = { gx: to.x + o.half, gy: to.z + o.half }; ok = !!o.drive(sl, dt, 8.5); } else { const h = Math.atan2(to.x - p.x, to.z - p.z), s = Math.min(d, 11 * dt); p.x += Math.sin(h) * s; p.z += Math.cos(h) * s; sl._hdg = h; } }
                const h = sl._hdg || 0; o.settle(sl.mesh, Math.sin(h), Math.cos(h)); if (S.topAt) p.y += Math.max(0, S.topAt(p.x, p.z)); sl.mesh.userData.setLean?.(0, 0, 1); sl.mesh.userData.update?.(t);
                if (S.ph === 'leave') { if (ok || S.phT > 30) { stop(); } return; }
                if (!ok) return;
                S.ph = 'work'; S.phT = 0; sl.mesh.userData.setLean?.(0, 0, 0); sl.mesh.userData.setRider?.(false); o.onNews('there', null, '');
                S.park = { x: p.x, z: p.z }; [...S.dogs, ...S.men].forEach((a, i) => { a.x = p.x + Math.cos(h) * (i % 2 ? 0.7 : -0.7); a.z = p.z - Math.sin(h) * (i % 2 ? 0.7 : -0.7); a.y = topY(a.x, a.z); a.t = -0.35 - i * 0.55; a.h = h; });
                return;
            }
            S.phT += dt; sl.mesh.userData.update?.(t);
            if (S.doneT >= 0) S.doneT += dt;
            const home = S.doneT > 3.2 || (S.doneT >= 0 && S.off), left = S.victims.filter(v => !v.out && !v.called);
            for (const d of S.dogs) {
                d.t += dt; if (d.st === 'sit') { if (d.t < 0) continue; d.mesh.visible = true; d.st = 'seek'; d.f = 0.97 - d.i * 0.2; d.s = d.i % 2 ? 1 : -1; }
                let nose = 0.9, dig = 0, wag = 0.3, hop = 0;
                if (d.bark > 0) d.bark -= dt * 5;
                if (home && d.st !== 'gone') d.st = 'home';
                if (d.st === 'seek') {
                    const v = left.find(q => Math.hypot(q.x - d.x, q.z - d.z) < 3.4);
                    if (v) { v.called = true; v.dog = d; d.v = v; d.st = 'track'; d.t = 0; }
                    else { const q = S.spot(d.f, d.s * 0.82); if (move(d, q.x, q.z, 4.3, dt) < 0.4) { d.s = -d.s; d.f -= 0.065; if (d.f < 0.34) { d.f = 0.95 - 0.03 * (++d.turns % 2); if (S.clear && S.doneT < 0) { S.doneT = 0; o.onNews('clear', null, d.name); } } } }
                } else if (d.st === 'track') {
                    const v = d.v, w = Math.sin(d.t * 5) * 0.8 * Math.min(1, Math.hypot(v.x - d.x, v.z - d.z) / 2);
                    nose = 1.15; wag = 0.7; if (v.out) { d.st = 'happy'; d.t = 0; } else if (move(d, v.x + Math.cos(d.h) * w, v.z - Math.sin(d.h) * w, 2.1, dt, 0.32) < 0.4) { d.st = 'dig'; d.t = 0; v.hit = true; S.dig?.(v.x, v.z, 0.75, 0.25); o.onNews('scent', v, d.name); }
                } else if (d.st === 'dig') {
                    const v = d.v, crew = v.prog > 0; wag = 1;      // scharrt und bellt; sobald die Retter schaufeln, macht er Platz
                    if (crew) { const l = Math.hypot(S.park.x - v.x, S.park.z - v.z) || 1; move(d, v.x + (S.park.x - v.x) / l * 1.7, v.z + (S.park.z - v.z) / l * 1.7, 1.6, dt, 0.1); if (d.amp < 0.2) { let h = Math.atan2(v.x - d.x, v.z - d.z) - d.h; h = Math.atan2(Math.sin(h), Math.cos(h)); d.h += h * dt * 6; } nose = 0; }
                    else { move(d, v.x, v.z, 1, dt, 0.32); const on = (d.t % 2.6) < 1.5; dig = on ? 1 : 0; nose = on ? 0.7 : 0; if (on && Math.random() < dt * 22) puff(d.x + Math.sin(d.h) * 0.2, d.y + 0.08, d.z + Math.cos(d.h) * 0.2, -Math.sin(d.h) * 1.4, -Math.cos(d.h) * 1.4, 2); }
                    if (!dig && d.bark <= 0 && (d.t % 2.6) > 1.6 && (d.t % 0.65) < dt * 1.5) { d.bark = 1; o.bark?.(d.x, d.y, d.z); }
                    if (v.out) { d.st = 'happy'; d.t = 0; }
                } else if (d.st === 'happy') { wag = 1; nose = 0; hop = Math.max(0, Math.sin(d.t * 7)) * 0.8; d.amp *= 0.9; if (d.bark <= 0 && d.t < 0.8 && d.t > 0.3) { d.bark = 1; o.bark?.(d.x, d.y, d.z); } if (d.t > 2.4) { d.st = 'seek'; d.v = null; } }
                else if (d.st === 'home') { nose = 0.1; wag = 0.8; if (move(d, S.park.x, S.park.z, 3.6, dt) < 0.7) { d.st = 'gone'; d.mesh.visible = false; } }
                if (d.st === 'gone') continue;
                seat(d, dt); d.mesh.userData.pose({ gait: d.gait, amp: d.amp, nose, dig, wag, bark: Math.max(0, d.bark), hop, t: t + d.i });
            }
            for (const m of S.men) {
                m.t += dt; if (m.st === 'sit') { if (m.t < 0) continue; m.mesh.visible = true; m.st = 'line'; m.f = 0.96; }
                let act = '';
                if (home && m.st !== 'gone') m.st = 'home';
                if (m.st === 'line' || m.st === 'dig') {
                    if (!m.job || m.job.out) { const c = S.victims.filter(v => v.hit && !v.out).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (m.job && m.job.out && !c && S.doneT >= 0) act = m.i === 0 ? 'cheer' : ''; m.job = c || (S.doneT >= 0 ? m.job : null); m.t = 0; }
                    const v = m.job;
                    if (v && !v.out) {
                        const a = m.i * 2.1 + 0.6, r = 0.85, ax = v.x + Math.cos(a) * r, az = v.z + Math.sin(a) * r;
                        if (move(m, ax, az, 2.6, dt) < 0.15) {
                            let h = Math.atan2(v.x - m.x, v.z - m.z) - m.h; h = Math.atan2(Math.sin(h), Math.cos(h)); m.h += h * Math.min(1, dt * 7); m.k += dt;
                            if (m.k < 2.2) act = 'probe';
                            else { act = 'shovel'; const p0 = v.prog; v.prog = Math.min(1, v.prog + dt / 15); if (Math.random() < dt * 9) puff(v.x, m.y + 0.35, v.z, -(m.z - v.z) * 1.6, (m.x - v.x) * 1.6, 3); for (const [q, r2] of [[0.02, 1.0], [0.35, 1.1], [0.7, 1.25]]) if (p0 < q && v.prog >= q) S.dig?.(v.x, v.z, r2, 0.35); if (v.prog >= 1) freed(v, 'team'); }
                        } else m.k = 0;
                    } else if (S.doneT < 0) {
                        // Sondierkette: nebeneinander den Kegel hinauf, alle paar Schritte wird gestochen
                        const q = S.spot(m.f, (S.men.length > 1 ? m.i / (S.men.length - 1) - 0.5 : 0) * 0.9); m.k = 0;
                        if (move(m, q.x, q.z, 1.7, dt) < 0.12) { act = 'probe'; m.w = (m.w || 0) + dt; if (m.w > 2.3) { m.w = 0; m.f = m.f < 0.4 ? 0.94 : m.f - 0.035; } }
                    }
                } else if (m.st === 'home' && move(m, S.park.x, S.park.z, 2.7, dt) < 0.8) { m.st = 'gone'; m.mesh.visible = false; }
                if (m.st === 'gone') continue;
                if (act) m.amp *= 0.8;
                seat(m, dt); m.mesh.userData.pose({ gait: m.gait, amp: m.amp, act, t: t + m.i * 0.7 });
            }
            let any = false; for (let i = 0; i < N; i++) if (V[i * 4 + 3] > 0) { any = true; V[i * 4 + 3] -= dt; V[i * 4 + 1] -= 6 * dt; for (let a = 0; a < 3; a++) P[i * 3 + a] += V[i * 4 + a] * dt; if (V[i * 4 + 3] <= 0) P[i * 3 + 1] = -9999; }
            spray.visible = any; if (any) geo.attributes.position.needsUpdate = true;
            if (home && [...S.dogs, ...S.men].every(a => a.st === 'gone')) { S.ph = 'leave'; S.phT = 0; sl.mesh.userData.setRider?.(true); sl._route = null; if (!S.told) { S.told = true; if (o.onNews('done', null, '') && sl.mesh.userData.patient) sl.mesh.userData.patient.visible = true; } }
        },
        /** Noch Verschüttete [{ x, z }] – fürs Suchgerät der Spielfigur und die Raupen (halten Abstand). */
        buried: () => (S ? open() : []),
        /** Der Spieler hat `v` selbst ausgegraben. */
        free(v) { if (S && S.victims.includes(v)) freed(v, 'player'); },
        /** Das Ereignis ist vorbei: Verbliebene kommen frei, der Kegel verschwindet, der Trupp fährt heim. */
        finish() { if (!S) return 0; const l = open(); for (const v of l) freed(v, 'late'); S.topAt = null; S.dig = null; S.off = true; if (S.doneT < 0) S.doneT = 0; if (S.ph === 'drive') { if (S.t < 0) stop(); else { S.ph = 'leave'; S.phT = 0; sledTurn(); } } return l.length; },
        /** Figuren vorab bauen (einmal je Sitzung) – beim „Wumm“, nicht erst beim Ausrücken. */
        warm() { for (let i = 0; i < 2; i++) makeSearchDog(i); for (let i = 0; i < 3; i++) makeRescuer(i); },
        active: () => !!S, stop,
        state: () => S && { ph: S.ph, t: +S.t.toFixed(1), done: S.doneT, park: S.park, sled: S.sled.mesh.position.toArray().map(q => +q.toFixed(1)), dogs: S.dogs.map(d => [d.st, +d.x.toFixed(1), +d.z.toFixed(1)]), men: S.men.map(m => [m.st, +m.x.toFixed(1), +m.z.toFixed(1)]), victims: S.victims.map(v => ({ x: v.x, z: v.z, hit: !!v.hit, prog: +v.prog.toFixed(2), out: v.out, by: v.by })) }
    };
    function sledTurn() { S.sled._route = null; }
}
