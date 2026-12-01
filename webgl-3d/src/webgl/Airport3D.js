// Flugplatz: Piste mit Markierungen und Befeuerung, Rollweg, Vorfeld mit abgestellten Maschinen, Terminal,
// Tower, Hangar, Windsack. Eine Maschine fliegt in `userData.update` Platzrunden (Anflug, Landung, Rollen, Start).
// Lokal: die Piste liegt längs der z-Achse, die Gebäude stehen auf der +x-Seite.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

/** Kleines Verkehrsflugzeug (Turboprop), Nase nach +z. */
function makePlane(paint = 0xd4362c) {
    const g = new THREE.Group();
    const white = std(0xf2f4f7, { roughness: 0.4, metalness: 0.2 }), col = std(paint, { roughness: 0.45 }), dark = std(0x20242a), glass = std(0x1d2b3a, { roughness: 0.15, metalness: 0.6 });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
    add(new THREE.CapsuleGeometry(0.42, 3.4, 6, 12), white, 0, 0.75, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.86, 0.1, 3.3), col, 0, 0.62, 0);                                 // Zierstreifen
    add(new THREE.BoxGeometry(0.7, 0.22, 0.5), glass, 0, 0.98, 1.7, 0.35);                       // Cockpitscheibe
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.16, 0.2), glass, sx * 0.425, 0.86, 1.0 - i * 0.42);
    add(new THREE.BoxGeometry(5.6, 0.09, 0.85), white, 0, 1.15, 0.25);                           // Tragfläche (Schulterdecker)
    for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(0.5, 0.1, 0.6), col, sx * 2.6, 1.17, 0.2);
        add(new THREE.CapsuleGeometry(0.2, 0.7, 4, 8), white, sx * 1.25, 0.98, 0.55, Math.PI / 2);   // Triebwerksgondel
        add(new THREE.ConeGeometry(0.1, 0.22, 8), dark, sx * 1.25, 0.98, 1.14, Math.PI / 2);
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), dark, sx * 1.25, 0.3, 0.3);          // Fahrwerk
        add(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), dark, sx * 1.25, 0.14, 0.3, 0, 0, Math.PI / 2);
        add(new THREE.BoxGeometry(1.1, 0.07, 0.5), white, sx * 0.7, 1.72, -2.0);                 // Höhenleitwerk
    }
    add(new THREE.BoxGeometry(0.08, 1.1, 0.8), col, 0, 1.3, -1.95, -0.3);                        // Seitenleitwerk
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), dark, 0, 0.3, 1.5);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), dark, 0, 0.11, 1.5, 0, 0, Math.PI / 2);
    const props = [];
    for (const sx of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), new THREE.MeshBasicMaterial({ color: 0x15181c, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
        p.position.set(sx * 1.25, 0.98, 1.22); g.add(p); props.push(p);
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.02), dark); b.position.copy(p.position); g.add(b); props.push(b);
    }
    g.userData.props = props;
    return g;
}

export function makeAirport() {
    const g = new THREE.Group();
    const bins = new Map();
    const M = {
        asphalt: std(0x4d535b, { roughness: 0.95 }), apron: std(0x646a72, { roughness: 0.95 }), line: std(0xf1f3f5), yellow: std(0xf2c21c),
        conc: std(0xb3b8bf, { roughness: 0.9 }), wall: std(0xe6eaef, { roughness: 0.7 }), wood: std(0x9a6a3c, { roughness: 0.85 }), dark: std(0x2b323b, { roughness: 0.6, metalness: 0.3 }),
        glass: std(0x27445c, { roughness: 0.15, metalness: 0.6 }), snow: std(0xf4f7fb, { roughness: 0.95 }), red: std(0xd4362c), steel: std(0xaeb6bd, { roughness: 0.5, metalness: 0.4 }),
        glow: std(0xfff2c4, { emissive: 0xffd98a, emissiveIntensity: 0.9 }), edge: std(0xe8f4ff, { emissive: 0x9fd0ff, emissiveIntensity: 1.0 }), green: std(0x2fbf5a, { emissive: 0x0f7a2c, emissiveIntensity: 1.0 }),
    };
    const _o = new THREE.Object3D();
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix(); geo.applyMatrix4(_o.matrix);
        if (!bins.has(mat)) bins.set(mat, []);
        bins.get(mat).push(geo);
    };
    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    const RL = 30, RW = 4.2;                               // Länge und Breite der Start- und Landebahn
    // ---- Bahn: Asphalt, Mittellinie, Schwellen, Aufsetzzonen, Randfeuer, Schneewälle ----
    box(M.asphalt, RW, 0.08, RL, 0, 0.04, 0);
    for (let i = -6; i <= 6; i++) box(M.line, 0.14, 0.012, 1.1, 0, 0.087, i * 2.1);
    for (const sz of [-1, 1]) {
        for (let k = 0; k < 6; k++) box(M.line, 0.3, 0.012, 1.6, -1.5 + k * 0.6, 0.087, sz * (RL / 2 - 1.3));
        for (const sx of [-1, 1]) for (const d of [4.5, 7]) box(M.line, 0.7, 0.012, 1.2, sx * 1.0, 0.087, sz * (RL / 2 - d));
        for (let k = 0; k < 7; k++) box(k % 2 ? M.red : M.green, 0.14, 0.1, 0.14, -1.8 + k * 0.6, 0.1, sz * (RL / 2 + 0.3));
    }
    for (const sx of [-1, 1]) {
        box(M.line, 0.1, 0.012, RL - 0.6, sx * (RW / 2 - 0.2), 0.087, 0);
        for (let i = -7; i <= 7; i++) box(M.edge, 0.1, 0.12, 0.1, sx * (RW / 2 + 0.25), 0.1, i * 2.0);
    }
    box(M.snow, 0.9, 0.35, RL + 2, -(RW / 2 + 0.9), 0.17, 0, 0, 0, 0.25);
    // ---- Rollweg und Vorfeld mit gelben Leitlinien und Standplätzen ----
    box(M.apron, 1.8, 0.07, 8, RW / 2 + 0.9, 0.035, 2, 0, 0.0);
    box(M.apron, 6.5, 0.07, 1.8, RW / 2 + 3.2, 0.035, 5.5);
    box(M.apron, 9.5, 0.07, 12.5, RW / 2 + 6.6, 0.035, -2.5);
    box(M.yellow, 0.08, 0.012, 8, RW / 2 + 0.9, 0.078, 2); box(M.yellow, 5.5, 0.012, 0.08, RW / 2 + 3.6, 0.078, 5.5);
    for (let k = 0; k < 3; k++) { box(M.yellow, 0.08, 0.012, 3.4, RW / 2 + 4.2 + k * 2.9, 0.078, -1.5); box(M.yellow, 1.2, 0.012, 0.08, RW / 2 + 4.2 + k * 2.9, 0.078, -3.2); }
    // ---- Terminal: Glasfront zum Vorfeld, Holzlamellen, weit auskragendes Dach mit Schnee, Vorfahrt ----
    const TX = RW / 2 + 9.6, TZ = -8.6;
    box(M.conc, 9.4, 0.3, 4.2, TX - 3, 0.15, TZ); box(M.wall, 9, 2.4, 3.8, TX - 3, 1.5, TZ);
    box(M.glass, 8.4, 1.5, 0.08, TX - 3, 1.6, TZ + 1.92); for (let i = 0; i <= 8; i++) box(M.dark, 0.07, 1.5, 0.1, TX - 7.2 + i * 1.05, 1.6, TZ + 1.94);
    for (let i = 0; i <= 14; i++) box(M.wood, 0.1, 2.0, 0.2, TX - 7.4 + i * 0.63, 1.6, TZ - 1.98, 0, 0.5);
    box(M.dark, 10.2, 0.18, 5.6, TX - 3, 2.8, TZ + 0.5, 0.04); box(M.snow, 10, 0.1, 5.4, TX - 3, 2.95, TZ + 0.5, 0.04);
    for (let i = 0; i < 4; i++) box(M.steel, 0.12, 2.6, 0.12, TX - 7 + i * 2.7, 1.4, TZ + 3.0);
    box(M.glow, 8, 0.05, 0.14, TX - 3, 2.62, TZ + 2.4);
    box(M.dark, 1.6, 2.0, 0.1, TX - 3, 1.3, TZ - 1.95); box(M.glow, 1.3, 0.22, 0.06, TX - 3, 2.42, TZ - 1.99);
    box(M.apron, 9.5, 0.06, 2.6, TX - 3, 0.03, TZ - 3.4); for (let i = 0; i < 4; i++) box(M.line, 0.9, 0.012, 0.1, TX - 6 + i * 2, 0.065, TZ - 3.4);
    // ---- Tower: Betonschaft, auskragende Glaskanzel, Dach mit Antennen und Leuchtfeuer ----
    const WX = TX + 2.6, WZ = TZ + 0.2;
    put(new THREE.CylinderGeometry(0.75, 0.95, 5.2, 10), M.wall, WX, 2.6, WZ);
    put(new THREE.CylinderGeometry(1.5, 1.05, 0.5, 10), M.conc, WX, 5.4, WZ);
    put(new THREE.CylinderGeometry(1.75, 1.45, 1.1, 10), M.glass, WX, 6.2, WZ);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(M.dark, 0.07, 1.14, 0.07, WX + Math.cos(a) * 1.62, 6.2, WZ + Math.sin(a) * 1.62, 0, 0, 0); }
    put(new THREE.CylinderGeometry(1.95, 1.85, 0.18, 10), M.dark, WX, 6.85, WZ); put(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 10), M.snow, WX, 6.98, WZ);
    box(M.steel, 0.05, 1.6, 0.05, WX + 0.5, 7.8, WZ); box(M.steel, 0.05, 1.0, 0.05, WX - 0.6, 7.5, WZ + 0.3); put(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), M.steel, WX - 0.2, 7.3, WZ - 0.6, 0.5);
    // ---- Hangar: Tonnendach, halb offenes Tor ----
    const HX = RW / 2 + 9.2, HZ = 3.2;
    { const hg = new THREE.CylinderGeometry(2.6, 2.6, 5.4, 16, 1, false, 0, Math.PI); put(hg, M.steel, HX, 0.1, HZ, 0, Math.PI / 2, Math.PI / 2); }
    box(M.dark, 4.9, 2.3, 0.1, HX - 0.1, 1.15, HZ - 2.72); box(M.wall, 2.3, 2.2, 0.12, HX + 1.3, 1.1, HZ - 2.76);
    box(M.snow, 5.4, 0.1, 1.6, HX, 2.66, HZ, 0, 0, 0); box(M.red, 5.4, 0.2, 0.08, HX, 2.2, HZ - 2.8);
    // ---- Windsack, Tankwagen, Gepäckwagen, Zaun, Vorfeldstrahler ----
    box(M.steel, 0.06, 2.4, 0.06, -(RW / 2 + 2.2), 1.2, 6); put(new THREE.ConeGeometry(0.22, 1.1, 8, 1, true), M.red, -(RW / 2 + 1.7), 2.3, 6, 0, 0, Math.PI / 2);
    box(M.yellow, 0.9, 0.7, 2.0, RW / 2 + 3.4, 0.5, -6.5); put(new THREE.CylinderGeometry(0.4, 0.4, 1.5, 10), M.steel, RW / 2 + 3.4, 0.95, -6.8, Math.PI / 2);
    for (let i = 0; i < 3; i++) box(i ? M.dark : M.red, 0.6, 0.4, 0.8, RW / 2 + 5 + i * 0.75, 0.3, -7.2);
    for (let i = 0; i <= 10; i++) { box(M.steel, 0.05, 0.9, 0.05, RW / 2 + 1.6 + i * 1.02, 0.45, 9.2); }
    box(M.steel, 10.2, 0.04, 0.04, RW / 2 + 6.7, 0.85, 9.2); box(M.steel, 10.2, 0.04, 0.04, RW / 2 + 6.7, 0.5, 9.2);
    for (const [x, z] of [[RW / 2 + 2.4, -8.4], [RW / 2 + 11.2, 0.2]]) { box(M.steel, 0.1, 4.6, 0.1, x, 2.3, z); box(M.glow, 0.7, 0.16, 0.3, x, 4.6, z, 0.4); }
    for (const [mat, geos] of bins) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = mat !== M.asphalt && mat !== M.apron && mat !== M.line && mat !== M.yellow; m.receiveShadow = true; g.add(m); }

    // ---- abgestellte Maschinen ----
    for (const [k, col] of [[0, 0x2f6fb5], [2, 0xf2a51c]]) { const p = makePlane(col); p.scale.setScalar(0.8); p.position.set(RW / 2 + 4.2 + k * 2.9, 0.07, -1.6); p.rotation.y = Math.PI; g.add(p); p.userData.props.forEach(o => { if (o.material.transparent) o.visible = false; }); }
    // ---- Linienmaschine in der Platzrunde ----
    const liner = makePlane(0xd4362c); g.add(liner);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 1 }));
    beacon.position.set(WX + 0.5, 8.65, WZ); g.add(beacon);
    const CYC = 46;
    g.userData.update = (t) => {
        const ph = ((t % CYC) + CYC) % CYC;
        let x = 0, y = 0.07, z, pitch = 0, yaw = 0, vis = true, spin = 1;
        if (ph < 9) {                          // Anflug und Aufsetzen
            const f = ph / 9; z = -RL / 2 - 60 + f * 60 + f * 6; y = 0.07 + (1 - f) * (1 - f) * 20; pitch = -0.08 + 0.14 * f;
        } else if (ph < 14) {                  // Ausrollen
            const f = (ph - 9) / 5; z = -RL / 2 + 6 + (1 - (1 - f) * (1 - f)) * 14; spin = 1 - f * 0.6;
        } else if (ph < 20) {                  // zum Vorfeld rollen
            const f = (ph - 14) / 6; z = 5 - f * 0.0 + (1 - f) * 0; x = f * (RW / 2 + 7.1); z = 5.5 - Math.max(0, f - 0.75) * 4 * 7; yaw = f < 0.75 ? Math.PI / 2 : Math.PI; spin = 0.4;
        } else if (ph < 30) {                  // Standzeit
            x = RW / 2 + 7.1; z = -1.5; yaw = Math.PI; spin = 0;
        } else if (ph < 36) {                  // zurück zur Bahn
            const f = (ph - 30) / 6; x = (RW / 2 + 7.1) * (1 - Math.min(1, f / 0.75)); z = f < 0.75 ? 5.5 : 5.5 - (f - 0.75) * 4 * 19; yaw = f < 0.75 ? -Math.PI / 2 : Math.PI; if (f < 0.1) { z = -1.5 + f * 70; yaw = 0; x = RW / 2 + 7.1; } spin = 0.5;
        } else if (ph < 38) {                  // wenden am Bahnende
            const f = (ph - 36) / 2; z = -13.5; yaw = Math.PI * (1 - f); spin = 0.6;
        } else {                               // Startlauf und Steigflug
            const f = (ph - 38) / 8, s = f * f; z = -13.5 + s * 110; y = 0.07 + Math.max(0, f - 0.42) * Math.max(0, f - 0.42) * 70; pitch = f > 0.42 ? -0.22 : 0; vis = f < 0.98;
        }
        liner.visible = vis; liner.position.set(x, y, z); liner.rotation.set(pitch, yaw, 0, 'YXZ');
        const pr = liner.userData.props;
        for (let i = 0; i < pr.length; i++) { const blur = pr[i].material.transparent; pr[i].visible = blur ? spin > 0.3 : spin <= 0.3; if (!blur) pr[i].rotation.z = t * 3 * spin; }
        beacon.material.emissiveIntensity = (t * 1.2) % 1 < 0.5 ? 1.2 : 0.1;
    };
    g.userData.update(0);
    return g;
}
