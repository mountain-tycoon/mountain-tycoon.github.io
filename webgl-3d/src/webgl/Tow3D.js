// ============================================================
// SCHLEPPLIFTE (Dez. 2026 neu): Antriebs- und Umlenkstation (`makeTowStation`), Schleppbügel und Teller (`makeTowKit`) und das Förderband
// (`makeCarpet`). Stationen lokal: Ursprung am Boden unter dem Umlenkrad, +z zur Strecke, bergauf läuft die Spur bei x = −GA (Talstation).
// Alles Feste je Material EIN Netz.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildRoof } from './Houses3D.js';

const RED = new THREE.MeshStandardMaterial({ color: 0xc8281f, roughness: 0.6 });
const NET = new THREE.MeshStandardMaterial({ color: 0xe8541c, roughness: 0.8, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
const MAT_GREEN = new THREE.MeshStandardMaterial({ color: 0x2c7a4b, roughness: 0.95 });
const RUBBER = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.85 });

function toolbox() {
    const bins = new Map(), o = new THREE.Object3D();
    const add = (q, mat) => { const g = q.index ? q.toNonIndexed() : q; g.deleteAttribute('uv'); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g); };
    const put = (q, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); add(q.applyMatrix4(o.matrix), mat); };
    const box = (mat, w, h, d, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    const cyl = (mat, r0, r1, h, x, y, z, rx, ry, rz, n = 10) => put(new THREE.CylinderGeometry(r0, r1, h, n), mat, x, y, z, rx, ry, rz);
    const rod = (mat, a, b, r, n = 8, r1 = r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), q = new THREE.CylinderGeometry(r1, r, l, n); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); q.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); add(q, mat); };
    const done = (g, glow) => { for (const [mat, l] of bins) { const m = new THREE.Mesh(mergeGeometries(l, false), mat); m.castShadow = mat !== glow && mat !== NET; m.receiveShadow = true; g.add(m); for (const q of l) q.dispose(); } };
    return { put, add, box, cyl, rod, done };
}

/** `H` = Höhe des Umlenkrads über dem Boden, `drive` = Talstation mit Antrieb, Hütte und Startplatz, sonst Umlenkung mit Ausstieg. */
export function makeTowStation({ H, GA, drive, platter, wood, mats: M }) {
    const g = new THREE.Group(), { box, cyl, rod, put, done } = toolbox();
    const post = M.steel;
    // ----- Bock: zwei geneigte Rohre, Abspannung nach hinten, Kragarm über dem Rad -----
    const yh = H + 0.62;
    for (const s of [-1, 1]) {
        rod(post, [s * 1.35, -1.2, -1.05], [s * 0.42, yh, -0.32], 0.12, 10, 0.095); cyl(M.conc, 0.3, 0.36, 1.3, s * 1.32, -0.42, -1.03);
{ const at = (y) => { const f = (y + 1.2) / (yh + 1.2); return [s * (1.35 - 0.93 * f), y, -1.05 + 0.73 * f]; }; rod(M.mark, at(0.6), at(0.9), 0.128, 12); }
        rod(post, [s * 0.86, 1.5, -0.67], [0, 0.35, -2.15], 0.05);
    }
    rod(post, [0, -1.0, -2.9], [0, yh, -0.35], 0.09, 10); box(M.conc, 0.8, 1.3, 0.8, 0, -0.4, -2.75);
    rod(post, [-0.98, 1.1, -0.76], [0.98, 1.1, -0.76], 0.05);
    box(post, 1.15, 0.2, 0.28, 0, yh, -0.33); box(post, 0.26, 0.2, 1.25, 0, yh, 0.2); box(M.snow, 1.15, 0.07, 0.3, 0, yh + 0.13, -0.33);
    cyl(post, 0.11, 0.11, 0.5, 0, H + 0.35, 0);                                                               // Achse des Rads
    // Seilführung: je Seil eine kleine Rollenbatterie vor dem Rad
    rod(post, [-GA, H + 0.38, 0.95], [GA, H + 0.38, 0.95], 0.055); rod(post, [0, yh, 0.75], [0, H + 0.38, 0.95], 0.06);
    for (const s of [-1, 1]) { rod(post, [s * GA, H + 0.38, 0.95], [s * GA, H + 0.12, 0.95], 0.04); box(M.dark, 0.09, 0.07, 0.62, s * GA, H + 0.14, 0.95); for (const e of [-0.2, 0.2]) cyl(M.dark, 0.085, 0.085, 0.07, s * GA, H + 0.115, 0.95 + e, 0, 0, Math.PI / 2, 12); }
    if (drive) {
        // Antrieb: Getriebe über dem Rad, Motor mit Kühlrippen, Bremse, Wetterhaube
        cyl(M.accent, 0.34, 0.38, 0.34, 0, yh + 0.27, 0.05, 0, 0, 0, 16); box(M.accent, 0.5, 0.34, 0.5, 0, yh + 0.3, -0.35);
        cyl(M.dark, 0.21, 0.21, 0.72, 0, yh + 0.36, -0.92, Math.PI / 2, 0, 0, 14); for (let i = 0; i < 6; i++) cyl(M.dark, 0.245, 0.245, 0.03, 0, yh + 0.36, -0.66 - i * 0.1, Math.PI / 2, 0, 0, 14);
        box(post, 0.6, 0.06, 1.7, 0, yh + 0.12, -0.55); box(M.shell, 0.95, 0.07, 1.95, 0, yh + 0.74, -0.45, -0.06); box(M.snow, 0.86, 0.11, 1.85, 0, yh + 0.82, -0.45, -0.06);
        for (const x of [-0.4, 0.4]) for (const z of [-1.3, 0.4]) rod(post, [x * 0.7, yh + 0.1, z], [x, yh + 0.72, z], 0.025, 6);

        // ----- Liftwärterhäuschen -----
        const cx = GA + 2.15, cz = -0.75, w = 1.7, d = 2.0, wall = wood ? M.wood : M.panel;
        box(M.stone, w + 0.5, 1.5, d + 0.7, cx, -0.55, cz - 0.05); box(M.conc, w + 0.56, 0.06, d + 0.76, cx, 0.2, cz - 0.05);
        box(wall, w, 1.75, d, cx, 1.08, cz);
        if (wood) for (const a of [-1, 1]) for (const b of [-1, 1]) box(M.woodDark, 0.13, 1.8, 0.13, cx + a * w / 2, 1.1, cz + b * d / 2);
        else for (const a of [-1, 1]) for (const b of [-1, 1]) box(M.steel, 0.08, 1.8, 0.08, cx + a * w / 2, 1.1, cz + b * d / 2);
        // Fensterband zur Spur und nach vorn, Sprossen, Farbstreifen
        box(M.glow, 0.05, 0.68, d - 0.3, cx - w / 2 - 0.01, 1.42, cz); box(M.glow, w - 0.3, 0.68, 0.05, cx, 1.42, cz + d / 2 + 0.01);
        for (const e of [-0.31, 0, 0.31]) box(M.woodDark, 0.07, 0.72, 0.05, cx - w / 2 - 0.02, 1.42, cz + e * (d - 0.3)); for (const e of [-0.5, 0, 0.5]) box(M.woodDark, 0.05, 0.72, 0.07, cx + e * (w - 0.3), 1.42, cz + d / 2 + 0.02);
        for (const h of [1.05, 1.79]) { box(M.woodDark, 0.1, 0.06, d - 0.2, cx - w / 2 - 0.02, h, cz); box(M.woodDark, w - 0.2, 0.06, 0.1, cx, h, cz + d / 2 + 0.02); }
        box(M.accent, w + 0.03, 0.12, d + 0.03, cx, 0.82, cz);
        box(M.woodDark, 0.62, 1.4, 0.06, cx + 0.2, 0.93, cz - d / 2 - 0.02); box(M.glow, 0.34, 0.4, 0.03, cx + 0.2, 1.3, cz - d / 2 - 0.055); box(M.steel, 0.04, 0.14, 0.07, cx - 0.03, 0.9, cz - d / 2 - 0.05);
        const rf = buildRoof(w + 0.75, d + 0.7, 0.62); rf.children.forEach((m) => { const n = new THREE.Mesh(m.geometry.clone().translate(cx, 1.95, cz), m.material); n.castShadow = m.castShadow; n.receiveShadow = true; g.add(n); });
        rod(M.dark, [cx + 0.45, 2.1, cz - 0.4], [cx + 0.45, 3.0, cz - 0.4], 0.07); cyl(M.dark, 0.05, 0.14, 0.1, cx + 0.45, 3.05, cz - 0.4);
        // Bank, Schaufel und Besen an der Wand, Not-Halt
        box(M.wood, 1.1, 0.05, 0.32, cx, 0.62, cz + d / 2 + 0.35); for (const e of [-0.45, 0.45]) box(M.woodDark, 0.06, 0.4, 0.28, cx + e, 0.42, cz + d / 2 + 0.35);
        rod(M.wood, [cx + w / 2 + 0.05, 0.3, cz + 0.5], [cx + w / 2 + 0.05, 1.5, cz + 0.42], 0.02, 5); box(RED, 0.03, 0.34, 0.3, cx + w / 2 + 0.06, 0.42, cz + 0.5);
        rod(M.rail, [-GA - 0.75, -0.3, 0.7], [-GA - 0.75, 1.0, 0.7], 0.04, 6); box(M.panel, 0.2, 0.28, 0.14, -GA - 0.75, 1.1, 0.7); cyl(RED, 0.06, 0.06, 0.06, -GA - 0.75 + 0.02, 1.14, 0.62, Math.PI / 2);

        // ----- Anstellspur mit Leitgittern, Startmatte, Drehsperre -----
        for (const x of [-GA - 0.62, -GA + 0.55]) { for (const h of [0.45, 0.85]) rod(M.rail, [x, h, -4.6], [x, h, -1.5], 0.022, 6); for (let i = 0; i < 4; i++) { rod(M.rail, [x, -0.4, -4.6 + i * 1.03], [x, 0.9, -4.6 + i * 1.03], 0.03, 6); cyl(M.accent, 0.045, 0.045, 0.06, x, 0.9, -4.6 + i * 1.03); } }
        box(MAT_GREEN, 1.0, 0.05, 1.5, -GA, 0.08, 0.75); for (const x of [-0.2, 0.2]) box(M.snow, 0.09, 0.055, 1.3, -GA + x, 0.085, 0.75);
        box(M.panel, 0.16, 0.95, 0.36, -GA + 0.46, 0.45, -3.6); box(M.accent, 0.17, 0.1, 0.22, -GA + 0.46, 0.88, -3.68); for (const a of [0.3, 2.4, 4.5]) rod(M.steel, [-GA + 0.36, 0.7, -3.6], [-GA + 0.02, 0.7 + Math.sin(a) * 0.16, -3.6 + Math.cos(a) * 0.16], 0.018, 5);
        // Regeltafel
        rod(M.rail, [-GA - 1.15, -0.4, -1.6], [-GA - 1.15, 1.9, -1.6], 0.04, 6); box(M.panel, 0.7, 0.95, 0.05, -GA - 1.15, 1.5, -1.63); box(M.accent, 0.7, 0.18, 0.06, -GA - 1.15, 1.88, -1.635); for (let i = 0; i < 4; i++) { box(RED, 0.09, 0.09, 0.06, -GA - 1.36, 1.68 - i * 0.16, -1.64); box(M.dark, 0.34, 0.03, 0.06, -GA - 1.07, 1.68 - i * 0.16, -1.64); }
    } else {
        // ----- Ausstieg: Spanngewicht, Fangnetz hinter dem Rad, Wegweiser, kleiner Unterstand -----
        rod(M.dark, [0, yh - 0.05, -0.5], [0, 1.5, -1.75], 0.02, 5); box(M.conc, 0.5, 0.6, 0.35, 0, 1.2, -1.78); box(M.accent, 0.52, 0.1, 0.37, 0, 1.38, -1.78);
        for (let i = 0; i <= 5; i++) rod(M.rail, [-2.3 + i * 0.92, -0.6, -3.5 + Math.abs(i - 2.5) * 0.2], [-2.3 + i * 0.92, 1.25, -3.5 + Math.abs(i - 2.5) * 0.2], 0.035, 6);
        for (let i = 0; i < 5; i++) { const z0 = -3.5 + Math.abs(i - 2.5) * 0.2, z1 = -3.5 + Math.abs(i - 1.5) * 0.2; box(NET, 0.92, 1.0, 0.012, -2.3 + (i + 0.5) * 0.92, 0.72, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, 0.92), 0); }
        const sx = GA + 1.25; rod(M.wood, [sx, -0.5, 0.2], [sx, 2.0, 0.2], 0.05, 7); for (const [y, a, m] of [[1.75, 0.4, M.accent], [1.45, -0.5, MAT_GREEN], [1.15, 0.25, RED]]) { box(m, 0.85, 0.2, 0.05, sx + Math.cos(a) * 0.2, y, 0.2 - Math.sin(a) * 0.2, 0, a, 0); }
        const cx = -GA - 1.95, cz = -1.2; box(M.stone, 1.5, 0.9, 1.3, cx, -0.3, cz); for (const a of [-0.6, 0.6]) box(M.woodDark, 0.1, 1.7, 0.1, cx + a, 1.0, cz + 0.45); box(wood ? M.wood : M.panel, 1.3, 1.6, 0.07, cx, 0.95, cz - 0.5); for (const a of [-0.62, 0.62]) box(wood ? M.wood : M.panel, 0.07, 1.6, 0.6, cx + a, 0.95, cz - 0.22); box(M.wood, 1.1, 0.05, 0.32, cx, 0.6, cz - 0.28);
        const rf = buildRoof(1.75, 1.5, 0.4); rf.children.forEach((m) => { const n = new THREE.Mesh(m.geometry.clone().translate(cx, 1.78, cz), m.material); n.castShadow = m.castShadow; g.add(n); });
    }
    // Leuchte und Schneehaufen
    box(M.glow, 0.5, 0.05, 0.14, 0, yh - 0.13, -0.62);
    for (const [x, z, r] of [[1.9, -2.7, 0.6], [-2.4, 0.6, 0.5]]) { const q = new THREE.IcosahedronGeometry(r, 1); q.scale(1, 0.5, 1.2); put(q, M.snow, x, 0, z); }
    done(g, M.glow);
    return { group: g, sign: { y: yh + (drive ? 0.42 : 0.26), z: drive ? -1.42 : -0.5, h: 0.3, front: drive ? 0.55 : -0.17 }, flag: [drive ? GA + 3.4 : -GA - 2.9, 0, drive ? -2.1 : -2.0], platter };
}

/** Gehänge eines Schlepplifts: Federtrommel an der Klemme, Seil (Länge 1, wird gestreckt), darunter Bügel oder Teller. */
export function makeTowKit({ platter, accent, frameMat }) {
    const col = new THREE.Color(), list = { a: [], m: [], b: [] };
    const add = (k, q, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = q.index ? q.toNonIndexed() : q; g.deleteAttribute('uv'); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(hex); for (let i = 0; i < n; i++) col.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list[k].push(g); };
    const H = Math.PI / 2, cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n), DK = 0x23282e, ST = 0xc3cad1, WD = 0xa8713e;
    add('m', new THREE.BoxGeometry(0.15, 0.13, 0.36), 0xffffff, 0, 0.0, 0); for (const z of [-0.12, 0.12]) add('m', cyl(0.06, 0.06, 0.1), 0xffffff, 0, 0.05, z, 0, 0, H);
    add('m', cyl(0.03, 0.03, 0.2, 7), 0xffffff, 0, -0.12, 0);
    // Federtrommel mit Deckeln in Bahnfarbe und Seiltrichter
    add('a', cyl(0.17, 0.17, 0.12, 18), DK, 0, -0.32, 0, 0, 0, H); for (const s of [-1, 1]) { add('a', cyl(0.185, 0.185, 0.025, 18), accent, s * 0.07, -0.32, 0, 0, 0, H); add('a', cyl(0.045, 0.045, 0.03, 8), ST, s * 0.09, -0.32, 0, 0, 0, H); }
    add('a', cyl(0.05, 0.028, 0.13, 8), DK, 0, -0.53, 0);
    if (platter) {
        // Teller: Stange mit Griffhülse, unten schräg stehender Gummiteller
        add('b', cyl(0.018, 0.018, 0.86, 7), ST, 0, 0.47, 0); add('b', cyl(0.03, 0.03, 0.2, 8), accent, 0, 0.72, 0);
        add('b', cyl(0.19, 0.165, 0.045, 18), DK, 0, 0.0, 0.02, 0.32); add('b', cyl(0.11, 0.17, 0.035, 18), accent, 0, 0.035, 0.03, 0.32); add('b', cyl(0.035, 0.05, 0.09, 8), DK, 0, 0.08, 0.035, 0.2);
    } else {
        // Ankerbügel: Holzbügel, nach außen leicht hochgezogen, Gummikappen, Stiel mit Griff und Beschlag
        const c = new THREE.CatmullRomCurve3([[-0.46, 0.075, 0], [-0.3, 0.012, 0], [0, 0, 0], [0.3, 0.012, 0], [0.46, 0.075, 0]].map((p) => new THREE.Vector3(...p)));
        add('b', new THREE.TubeGeometry(c, 12, 0.036, 8, false), WD); for (const s of [-1, 1]) add('b', new THREE.SphereGeometry(0.05, 8, 6), DK, s * 0.465, 0.078, 0);
        add('b', cyl(0.024, 0.03, 0.5, 8), WD, 0, 0.27, 0); add('b', cyl(0.036, 0.036, 0.12, 8), accent, 0, 0.44, 0); add('b', new THREE.BoxGeometry(0.16, 0.07, 0.085), ST, 0, 0.03, 0); add('b', cyl(0.014, 0.014, 0.12, 6), ST, 0, 0.57, 0);
    }
    const mg = (k) => { const g = mergeGeometries(list[k]); for (const q of list[k]) q.dispose(); return g; };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.1 });
    const geo = { m: mg('m').deleteAttribute('color'), a: mg('a'), b: mg('b'), r: new THREE.CylinderGeometry(0.016, 0.016, 1, 5).translate(0, -0.5, 0) };
    return {
        attach(gg) {
            const clamp = new THREE.Mesh(geo.m, frameMat), drum = new THREE.Mesh(geo.a, mat), rope = new THREE.Mesh(geo.r, RUBBER), bar = new THREE.Mesh(geo.b, mat);
            drum.castShadow = bar.castShadow = true; gg.add(clamp, drum, rope, bar);
            rope.scale.y = 2.28; bar.position.y = -2.28; rope.userData.dyn = bar.userData.dyn = true;          // Länge ändert sich je Bild (instanceCarriers)
            gg.userData.tow = { rope, bar, len: 1.1 };
        }
    };
}

// ===== FÖRDERBAND =====
let _beltTex = null;
/** Geripptes Gummiband mit hellen Querstreifen; läuft über den Versatz der Textur. */
function beltTexture() {
    if (_beltTex) return _beltTex;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#30363d'; x.fillRect(0, 0, 64, 256); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#262b31' : '#3a4149'; x.fillRect(0, i * 16, 64, 9); }
    x.fillStyle = '#c9ced4'; x.fillRect(4, 0, 56, 5); x.fillStyle = 'rgba(255,255,255,0.16)'; for (let i = 0; i < 40; i++) x.fillRect((i * 37) % 60, (i * 71) % 250, 5, 3);
    _beltTex = new THREE.CanvasTexture(c); _beltTex.wrapS = _beltTex.wrapT = THREE.RepeatWrapping; _beltTex.colorSpace = THREE.SRGBColorSpace; _beltTex.anisotropy = 4;
    return _beltTex;
}
/** Das Band folgt dem Boden Punkt für Punkt; Rahmen, Laufrost, Handseil und die Hauben an beiden Enden sind je Material ein Netz. */
export function makeCarpet(a, b, ys, { mats: M }) {
    const g = new THREE.Group(), T = toolbox(), { box, cyl, rod, put, done } = T;
    const flat = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / flat, uz = (b.z - a.z) / flat, N = Math.max(6, Math.round(flat / 0.9));
    const hAt = (t) => { if (!ys || !ys.length) return a.y + (b.y - a.y) * t; const n = ys.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = ys.hi || ys; return Math.max(ys[i] * (1 - f) + ys[i + 1] * f, (q[i] * (1 - f) + q[i + 1] * f) - 0.12); };
    const Y = Array.from({ length: N + 1 }, (_, i) => hAt(i / N) + 0.2);
    for (let k = 0; k < 3; k++) for (let i = 1; i < N; i++) Y[i] = Math.max(Y[i], Y[i] * 0.4 + (Y[i - 1] + Y[i + 1]) * 0.3);
    // lokal: x quer (positiv = rechts in Fahrtrichtung), s entlang
    const P = (x, y, i) => [a.x + ux * flat * i / N - uz * x, Y[i] + y, a.z + uz * flat * i / N + ux * x];
    /** Zieht einen Querschnitt (Liste von [x, y]) am Band entlang. */
    const sweep = (prof, mat, uvs) => {
        const pos = [], uv = []; let s = 0;
        for (let i = 0; i < N; i++) { const l = Math.hypot(flat / N, Y[i + 1] - Y[i]); for (let k = 0; k + 1 < prof.length; k++) { const p = P(...prof[k], i), q = P(...prof[k + 1], i), r = P(...prof[k + 1], i + 1), t = P(...prof[k], i + 1); pos.push(...p, ...q, ...r, ...p, ...r, ...t); uv.push(0, s, 1, s, 1, s + l, 0, s, 1, s + l, 0, s + l); } s += l; }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uvs) q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.computeVertexNormals();
        if (uvs) { const m = new THREE.Mesh(q, mat); m.receiveShadow = true; g.add(m); } else T.add(q, mat);
    };
    const tex = beltTexture().clone(); tex.repeat.set(1, 0.42);
    sweep([[-0.5, 0], [0.5, 0]].reverse(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.DoubleSide }), true);
    const shape = (l, mat) => sweep([...l].reverse(), mat);
    for (const s of [-1, 1]) { const e = (l) => s < 0 ? l.map(([x, y]) => [-x, y]).reverse() : l; shape(e([[0.5, -0.05], [0.5, 0.1], [0.56, 0.13], [0.66, 0.13], [0.7, 0.08], [0.7, -0.65]]), M.panel); shape(e([[0.555, 0.145], [0.665, 0.145], [0.705, 0.09], [0.705, 0.0]]), M.accent); }
    // Laufrost für das Personal auf einer Seite, Pfosten mit Handseil
    shape([[0.7, 0.0], [1.2, 0.0], [1.2, -0.09], [0.7, -0.09]], M.dark);
    const yaw = Math.atan2(ux, uz);
    for (let i = 0; i <= N; i += 3) { const p = P(1.17, 0, i); rod(M.rail, [p[0], p[1] - 0.6, p[2]], [p[0], p[1] + 0.92, p[2]], 0.028, 6); cyl(M.accent, 0.045, 0.045, 0.05, p[0], p[1] + 0.94, p[2]); if (i + 3 <= N) { const q = P(1.17, 0, i + 3); for (const h of [0.88, 0.48]) rod(M.rail, [p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], 0.016, 5); } }
    // Enden: Umlenktrommel unter einer flachen Haube mit Kammplatte, Bedienpult mit Not-Halt
    for (const [i, s] of [[0, -1], [N, 1]]) {
        const at = (x, y, z) => { const p = P(x, y, i); return [p[0] + ux * z * s, p[1], p[2] + uz * z * s]; };
        put(new THREE.BoxGeometry(1.42, 0.62, 0.75), M.panel, ...at(0, -0.27, 0.36), 0, yaw, 0); put(new THREE.BoxGeometry(1.46, 0.07, 0.8), M.accent, ...at(0, 0.0, 0.36), 0, yaw, 0);
        put(new THREE.BoxGeometry(1.06, 0.03, 0.9), M.steel, ...at(0, -0.03, 1.1), s * 0.18, yaw, 0, 0); for (let k = 0; k < 7; k++) put(new THREE.BoxGeometry(0.05, 0.02, 0.6), k % 2 ? M.dark : M.glow, ...at(-0.45 + k * 0.15, 0.045, 0.36), 0, yaw, 0);
        const c = at(-0.95, 0, 0.2); rod(M.rail, [c[0], c[1] - 0.7, c[2]], [c[0], c[1] + 0.85, c[2]], 0.045, 7); put(new THREE.BoxGeometry(0.24, 0.32, 0.16), M.panel, c[0], c[1] + 0.95, c[2], 0, yaw, 0); put(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), RED, c[0], c[1] + 1.0, c[2], Math.PI / 2, 0, -yaw);
        box(M.accent, 0.26, 0.06, 0.18, c[0], c[1] + 1.14, c[2], 0, yaw, 0);
    }
    done(g, M.glow);
    const update = (t) => { tex.offset.y = -(t * 0.55) % 1; };
    g.userData.update = update;
    return { group: g, update, setOccupancy: () => {} };
}
