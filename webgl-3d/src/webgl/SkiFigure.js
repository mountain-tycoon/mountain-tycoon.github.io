// ============================================================
// FIGUR DES SPIELERS (Selbst fahren): ein Skifahrer mit runden Gliedmaßen,
// Knie- und Ellbogengelenken, Helm mit Brille, Skischuhen, Ski an den
// Füßen und Stöcken in den Händen. Gebaut in „Körpermaß" (ca. 1 hoch),
// die Gruppe wird auf die Größe der Gäste skaliert.
//
// Gelenke stehen in userData; setPose() stellt Beine so, dass die Ski
// flach bleiben und die Füße unter der Hüfte stehen.
// ============================================================
import { attachBody, bodyModelOn } from './SkiBody.js';
import { drawSkiDesign } from './Patterns2D.js';
import { drawMark } from './BrandMarks.js';
import { makeHelmet, makeGoggles, makeBeanie, makeHeadband, makeShades, makeCap, HAT_K } from './SkiHeadgear.js';
import * as THREE from 'three';
import { makeSled } from './Rodel3D.js';
import { composeOutfit } from './SkiOutfits.js';

// Maße eines Erwachsenen (rund 7,5 Kopfhöhen, lange Beine) – die frühere Figur war gedrungen wie ein Spielzeug
const THIGH = 0.25, SHIN = 0.235, HIP_Y = 0.565;
export const PLAYER_SCALE = 1.06;

const mat = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/**
 * Durchgehendes Glied aus EINEM Netz, das sich am Gelenk mitbiegt (SkinnedMesh mit zwei Knochen): Ringe von oben nach
 * unten, `prof` = [Abstand unter dem oberen Gelenk, Radius, Versatz nach vorn]. Um `joint` herum (± `soft`) gehen die
 * Gewichte weich vom oberen auf den unteren Knochen über – Knie und Ellbogen knicken nicht mehr als zwei Röhren.
 * Die Punkte liegen im Raum des Elternteils (Ruhehaltung); gebunden wird nach dem Aufbau der Figur (`skins`).
 */
const skinTube = (prof, cx, cy, material, { joint, soft = 0.05, flat = 1, seg = 14 }) => {
    const n = prof.length, pos = [], nor = [], uv = [], si = [], sw = [], idx = [];
    const y0 = prof[0][0], y1 = prof[n - 1][0];
    for (let i = 0; i < n; i++) {
        const [dy, r, dz = 0] = prof[i];
        const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)];
        const slope = (b[1] - a[1]) / Math.max(1e-4, a[0] - b[0]);            // Radius wächst nach unten -> Normale kippt nach oben
        let w = (joint + soft - dy) / (2 * soft); w = Math.max(0, Math.min(1, w)); w = w * w * (3 - 2 * w);
        for (let j = 0; j <= seg; j++) {
            const t = j / seg * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
            pos.push(cx + c * r, cy + dy, dz + sn * r * flat);
            const nx = c, ny = slope, nz = sn / flat, l = Math.hypot(nx, ny, nz) || 1;
            nor.push(nx / l, ny / l, nz / l);
            uv.push(j / seg, (dy - y0) / (y1 - y0) * 2);
            si.push(0, 1, 0, 0); sw.push(1 - w, w, 0, 0);
        }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
        const p = i * (seg + 1) + j, q = p + seg + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.setIndex(idx);
    const m = new THREE.SkinnedMesh(geo, material);
    m.castShadow = true; m.frustumCulled = false;
    return m;
};
// Bein ab Hüftgelenk (Knie bei −THIGH) und Arm ab Schulter (Ellbogen bei −0,18): Radius je Höhe, Wade und Unterarm leicht bauchig
const LEG_PROF = [[0, 0.001], [-0.008, 0.03], [-0.025, 0.05], [-0.05, 0.062, 0.002], [-0.085, 0.065, 0.004], [-0.13, 0.06, 0.004], [-0.17, 0.055, 0.003],
    [-0.2, 0.052, 0.002], [-0.225, 0.0505], [-0.25, 0.05], [-0.275, 0.0505, -0.002], [-0.3, 0.052, -0.004], [-0.34, 0.052, -0.005], [-0.39, 0.049, -0.003], [-0.44, 0.046], [-0.485, 0.045]];
const ARM_PROF = [[0, 0.001], [-0.006, 0.022], [-0.02, 0.037], [-0.04, 0.045], [-0.085, 0.0455], [-0.125, 0.042], [-0.155, 0.0395], [-0.18, 0.0385],
    [-0.205, 0.039], [-0.235, 0.04], [-0.28, 0.0365], [-0.325, 0.0325], [-0.35, 0.031]];

/**
 * Kopf als EIN modelliertes Netz: Schädel mit Kieferlinie und Kinn, Brauenwulst, Augenhöhlen, Nase mit Rücken, Spitze
 * und Flügeln, Lippen, Wangenknochen. Aus einer feinen Kugel geformt (Verschiebungen als weiche Buckel auf der
 * Vorderseite); Lippen, Wangenröte, Schatten der Augenhöhlen und Bartschatten liegen als Eckfarben darauf.
 * Die Hülle bleibt die der alten Kugel (Helm, Mütze, Brille und Frisuren passen weiter).
 */
const headGeo = (stubble) => {
    const geo = new THREE.SphereGeometry(1, 112, 96), P = geo.attributes.position, n = P.count;
    const col = new Float32Array(n * 3);
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const G = (dx, sx, dy, sy) => Math.exp(-(dx / sx) * (dx / sx) - (dy / sy) * (dy / sy));
    for (let i = 0; i < n; i++) {
        const dx = P.getX(i), dy = P.getY(i), dz = P.getZ(i);
        let x = dx * 0.0651, y = dy * 0.0742, z = dz * (dz < 0 ? 0.074 : 0.068);
        const f = ss(0.05, 0.55, dz), ax = Math.abs(x);
        let d = 0;
        d += 0.0032 * Math.exp(-(((y - 0.0195) / 0.0065) ** 2)) * (1 - ss(0.034, 0.05, ax));           // Brauenwulst
        const sock = G(ax - 0.0235, 0.0125, y - 0.0055, 0.0085); d -= 0.0078 * sock;                    // Augenhöhlen
        const t = Math.max(0, Math.min(1, (0.016 - y) / 0.036));                                       // Nasenrücken bis Spitze
        const nh = y > -0.02 ? 0.0035 + 0.012 * Math.pow(t, 1.35) : 0.0155 * Math.exp(-(((y + 0.02) / 0.0085) ** 2));
        const nose = (y < 0.019 ? 1 : 0) * Math.exp(-((x / (0.0052 + 0.0042 * t)) ** 2)); d += nh * nose;
        d += 0.0058 * G(ax - 0.0095, 0.0048, y + 0.0215, 0.0048);                                      // Nasenflügel
        const lipU = G(x, 0.0155, y + 0.0372, 0.0034), lipL = G(x, 0.0125, y + 0.0458, 0.004);
        const crease = G(x, 0.0175, y + 0.0414, 0.0017);
        d += 0.0042 * lipU + 0.0048 * lipL - 0.0034 * crease;                                          // Lippen und Mundspalte
        d -= 0.0022 * G(x, 0.012, y + 0.054, 0.004);                                                   // Kerbe unter der Lippe
        d += 0.0045 * G(x, 0.017, y + 0.066, 0.008);                                                    // Kinn
        d += 0.003 * G(ax - 0.037, 0.013, y + 0.01, 0.011);                                           // Wangenknochen
        d -= 0.0022 * G(ax - 0.034, 0.012, y + 0.04, 0.014);                                          // Wangen leicht eingefallen
        z += d * f;
        const j = ss(-0.018, -0.074, y);                                                               // Kiefer: schmaler, Kinn nach vorn
        x *= 1 - 0.2 * j * (0.55 + 0.45 * f); z += 0.017 * j * j; y -= 0.004 * j;
        x *= 1 - 0.07 * ss(0.01, 0.05, y) * ss(0.2, 0.9, dz);                                          // Schläfen
        P.setXYZ(i, x, y, z);
        let r = 1, g = 1, b = 1;
        const mix = (k, cr, cg, cb) => { r += (cr - r) * k; g += (cg - g) * k; b += (cb - b) * k; };
        mix(0.3 * sock * f, 0.78, 0.7, 0.7);
        mix(0.3 * G(ax - 0.034, 0.014, y + 0.02, 0.012) * f, 1, 0.82, 0.8);                           // Wangenröte
        mix(0.25 * G(x, 0.006, y + 0.019, 0.005) * f, 1, 0.84, 0.82);                                  // Nasenspitze
        const lips = Math.min(1, (lipU + lipL) * 1.5) * f;
        if (stubble) mix(0.5 * f * ss(-0.02, -0.036, y) * (1 - lips) * (1 - ss(-0.026, -0.018, y) * Math.exp(-((x / 0.012) ** 2))), stubble.r, stubble.g, stubble.b);
        mix(0.85 * lips, 0.8, 0.5, 0.48);
        mix(0.8 * crease * f, 0.42, 0.22, 0.22);
        mix(0.3 * G(ax - 0.0058, 0.0022, y + 0.0268, 0.0016) * f, 0.5, 0.3, 0.28);                     // Nasenlöcher
        col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const N = geo.attributes.normal, W = 113;                                                          // Naht der Kugel glätten
    for (let r = 0; r <= 96; r++) {
        const a = r * W, b = a + 112, nx = N.getX(a) + N.getX(b), ny = N.getY(a) + N.getY(b), nz = N.getZ(a) + N.getZ(b), l = Math.hypot(nx, ny, nz) || 1;
        N.setXYZ(a, nx / l, ny / l, nz / l); N.setXYZ(b, nx / l, ny / l, nz / l);
    }
    return geo;
};

/** Stoffstruktur als Normalenkarte: feines Gewebe und ein paar schräge Falten – einmal erzeugt, von allen Figuren geteilt. */
let fabricTex = null;
const fabricNormal = () => {
    if (fabricTex) return fabricTex;
    const N = 128, h = new Float32Array(N * N);
    const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * Math.PI * 2, v = y / N * Math.PI * 2;
        const folds = Math.sin(u * 2 + Math.sin(v * 3) * 0.9 + v) * 0.5 + Math.sin(u * 5 - v * 2 + Math.sin(u * 2) * 1.2) * 0.25;
        const weave = (Math.sin(x * 1.57) * Math.sin(y * 1.57)) * 0.025 + (rnd(x * 131 + y * 17) - 0.5) * 0.05;      // nur ein Hauch – sonst wirkt der Stoff wie ein Netz
        h[y * N + x] = folds * 0.55 + weave;
    }
    const c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
        const nx = -dx * 2.2, ny = -dy * 2.2, l = Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
        img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    fabricTex = new THREE.CanvasTexture(c);
    fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping; fabricTex.repeat.set(1, 2);
    return fabricTex;
};

/**
 * Skiform: taillierte Latte mit aufgebogener, runder Schaufel und leicht aufgebogenem Ende. Drei Flächengruppen:
 * 0 = Oberseite (trägt das Dekor mit dem Markennamen), 1 = Seitenwangen, 2 = Belag. Einmal gebaut, von allen geteilt.
 */
let skiGeoShared = null;
const skiGeo = () => {
    if (skiGeoShared) return skiGeoShared;
    const N = 22, Z0 = -0.45, Z1 = 0.6, T = 0.013;
    const st = [];
    for (let i = 0; i <= N; i++) {
        const u = i / N, z = Z0 + (Z1 - Z0) * u;
        let w = 0.0315 + 0.0085 * Math.pow(Math.abs(2 * u - 0.92), 2.2);             // Taille knapp hinter der Mitte
        if (u < 0.05) w *= 0.72 + 0.28 * Math.sqrt(u / 0.05);                        // Ende leicht gerundet
        if (u > 0.9) { const k = (u - 0.9) / 0.1; w *= Math.sqrt(Math.max(0.02, 1 - k * k)); }   // runde Schaufel
        const kt = Math.max(0, (u - 0.84) / 0.16), ke = Math.max(0, (0.07 - u) / 0.07);
        st.push({ z, w, y: 0.075 * kt * kt + 0.014 * ke * ke, u });
    }
    const pos = [], uv = [], idx = [], geo = new THREE.BufferGeometry();
    const strip = (fa, fb, group, flip) => {
        const base = pos.length / 3, start = idx.length;
        for (const q of st) { const a = fa(q), b = fb(q); pos.push(a[0], a[1], q.z, b[0], b[1], q.z); uv.push(1, q.u, 0, q.u); }
        for (let i = 0; i < N; i++) { const o = base + i * 2; if (flip) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); else idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
        geo.addGroup(start, idx.length - start, group);
    };
    strip(q => [-q.w, q.y + T / 2], q => [q.w, q.y + T / 2], 0, false);
    strip(q => [q.w, q.y + T / 2], q => [q.w * 0.94, q.y - T / 2], 1, false);
    strip(q => [-q.w, q.y + T / 2], q => [-q.w * 0.94, q.y - T / 2], 1, true);
    strip(q => [-q.w * 0.94, q.y - T / 2], q => [q.w * 0.94, q.y - T / 2], 2, true);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return (skiGeoShared = geo);
};
/** Dekor der Skioberseite: Grundfarbe, Grafik in der Zweitfarbe und der Markenname als Schrift. Je Kombination einmal. */
const topSheets = new Map();
const css = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const skiTopSheet = (ski, top, brand, design = 'wedge', third = top) => {
    const k = [ski, top, brand, design, third].join('|');
    if (topSheets.has(k)) return topSheets.get(k);
    const W = 64, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = css(ski); x.fillRect(0, 0, W, H);
    if (design !== 'wedge') { drawSkiDesign(x, design, css(ski), css(top), css(third), W, H); x.fillStyle = css(ski); x.fillRect(6, 66, W - 12, 170); }      // hinter Schrift und Zeichen bleibt es ruhig
    x.fillStyle = css(top);
    if (design === 'wedge') {
        x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 30); x.lineTo(W / 2, 62); x.lineTo(0, 30); x.fill();      // Schaufel mit Keil
        x.beginPath(); x.moveTo(0, H); x.lineTo(W, H); x.lineTo(W, H - 60); x.lineTo(0, H - 28); x.fill();                   // Ende schräg abgesetzt
        x.fillRect(0, H - 150, W, 5); x.fillRect(0, H - 138, W, 2);
        x.globalAlpha = 0.16; x.fillRect(W - 9, 0, 9, H); x.globalAlpha = 1;                                                 // Kantenstreifen
    }
    // Markenname vor der Bindung, von hinten nach vorn zu lesen
    x.save(); x.translate(W / 2 + 2, 190); x.rotate(-Math.PI / 2);
    x.font = 'italic 900 40px Arial, Helvetica, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
    const tw = x.measureText(brand).width; if (tw > 116) x.scale(116 / tw, 1);
    x.fillText(brand, 0, 0); x.restore();
    drawMark(x, brand, W / 2 - 17, 196, 34);                                                                             // Zeichen der Marke hinter dem Namen
    x.save(); x.translate(W / 2 + 1, H - 70); x.rotate(-Math.PI / 2);
    x.font = 'italic 700 15px Arial, Helvetica, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillStyle = css(ski); x.fillText(brand.toUpperCase(), -40, 0); x.restore();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    topSheets.set(k, t);
    return t;
};

// Hände: Stulpe, Faust, Daumen und Stockgriff – einmal geformt, von allen Figuren geteilt
const CUFF_GEO = new THREE.LatheGeometry([[0.022, -0.03], [0.0265, -0.027], [0.0285, -0.014], [0.0315, 0.002], [0.034, 0.014], [0.0345, 0.022], [0.033, 0.028], [0.0285, 0.03]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 16);
const FIST_GEO = (() => {
    // Faust: Kugel, zur Seite schmal, vorn mit vier Fingerwülsten übereinander, hinten flacher Handrücken
    const g = new THREE.SphereGeometry(0.031, 16, 12), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
        let x = a.getX(i) * 0.78, y = a.getY(i) * 1.22, z = a.getZ(i) * 1.1;
        const f = Math.max(0, z / 0.034);                                   // vorn: Finger
        z += f * 0.0035 * Math.cos(y * 4 * Math.PI / 0.076);
        if (z < 0) z *= 0.86;
        a.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
})();
const THUMB_GEO = new THREE.CapsuleGeometry(0.0105, 0.024, 3, 8);
const GRIP_GEO = new THREE.LatheGeometry([[0.008, -0.045], [0.0105, -0.04], [0.0105, 0.018], [0.012, 0.024], [0.012, 0.03], [0.008, 0.035], [0, 0.036]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 10);

/** @param o zusammengesetztes Outfit (composeOutfit in SkiOutfits.js); ohne Angabe die gespeicherte Auswahl. */
export function makePlayerSkier(o = composeOutfit()) {
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);          // sinkt mit gebeugten Knien ab
    const wool = o.torso === 'sweater';
    const M = {
        jacket: mat(o.jacket, wool ? 0.95 : 0.6), panel: mat(o.panel, 0.7), trim: mat(o.trim, wool ? 0.95 : 0.55), pants: mat(o.pants, 0.78),
        knee: mat(o.knee, 0.8), boot: mat(o.boot, 0.4, 0.1), bootDark: mat(o.bootDark, 0.5, 0.2), glove: mat(o.glove, 0.8), skin: mat(o.skin ?? 0xe2b594, 0.6),
        helmet: mat(o.headCol, o.head === 'helmet' ? 0.32 : 0.95, o.head === 'helmet' ? 0.15 : 0), helmetTrim: mat(o.headTrim, 0.45),
        lens: new THREE.MeshStandardMaterial({ color: o.lens, roughness: 0.1, metalness: 0.75, emissive: new THREE.Color(o.lens).multiplyScalar(0.35), emissiveIntensity: 0.3 }),
        strap: mat(o.strap, 0.7), ski: mat(o.ski, 0.35, 0.1), skiTop: mat(o.skiTop, 0.4), skiBase: mat(0x10131a, 0.5), pole: mat(o.pole, 0.35, 0.6), bind: mat(0x111318, 0.6),
        pack: mat(o.packCol, 0.8), hair: mat(o.hair, 0.9)
    };
    // Stoff: Jacke und Hose bekommen Gewebe und Falten (Normalenkarte) – weite Kleidung kräftiger als ein Rennanzug
    if (typeof document !== 'undefined') {
        const nm = fabricNormal(), tight = o.torso === 'suit';
        for (const k of ['jacket', 'pants', 'panel', 'knee']) { M[k].normalMap = nm; M[k].normalScale = new THREE.Vector2(tight ? 0.25 : 0.7, tight ? 0.25 : 0.7); }
    }
    // Skioberseite mit Dekor und Markenschrift (ohne Zeichenfläche – etwa in Node-Tests – einfarbig)
    M.skiSheet = typeof document !== 'undefined'
        ? new THREE.MeshStandardMaterial({ map: skiTopSheet(o.ski, o.skiTop, o.skiBrand || 'Gipfelwerk', o.skiDesign, o.pole), roughness: 0.32, metalness: 0.05 }) : M.ski;
    // Statur: `bw` macht Rumpf, Arme und Beine breiter bzw. schmaler; der Kopf bleibt, wie er ist
    const bw = o.build ?? 1, limbW = 0.55 + 0.45 * bw;
    // Passform: weite Hose … enger Rennanzug. Daraus folgt auch, wie stark der Stoff im Fahrtwind flattert.
    const FAT = { loose: 1.22, normal: 1, tight: 0.9 }, FLAP = { loose: 1, normal: 0.4, tight: 0 };
    const fat = (FAT[o.pantsFit] || 1) * limbW, topFat = o.torso === 'suit' ? 0.94 : (FAT[o.topFit] || 1) > 1 ? 1.08 : 1;
    const flapPants = FLAP[o.pantsFit] ?? 0.4;
    const flapTop = o.torso === 'suit' ? 0 : o.torso === 'sweater' ? Math.min(0.3, FLAP[o.topFit] ?? 0.4) : (FLAP[o.topFit] ?? 0.4);
    const cloth = [];           // Stoffteile, die flattern: { mesh, sx, sz, amp, phase }
    const skins = [];           // durchgehende Glieder (skinTube): { mesh, bones } – gebunden am Ende
    const form = [];            // Formelteile, die das Körpermodell ersetzt (SkiBody.js)
    const swing = [];           // was lose hängt und nachschwingt (Jackenschoß, Zopf, Kapuze): { g, rx, rz, back, side, flut, k, d }

    // ----- Beine: Hüfte -> Knie -> Knöchel (Schuh + Ski) -----
    const mkLeg = (x) => {
        const hip = new THREE.Group(); hip.position.set(x, HIP_Y, 0);
        // Hosenbein aus einem Stück: Oberschenkel-Knochen an der Hüfte, Unterschenkel-Knochen am Knie. Der Stoff
        // flattert, indem die KNOCHEN gedehnt werden – Schuh und Ski hängen an den Gruppen und bleiben unberührt.
        const thigh = new THREE.Bone(); hip.add(thigh);
        cloth.push({ mesh: thigh, sx: 1, sz: 1, amp: flapPants * 0.16, phase: x * 40, r: 0.07 * fat });
        const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
        const shin = new THREE.Bone(); knee.add(shin);
        const legM = skinTube(LEG_PROF.map(([dy, r, dz]) => [dy, r * fat, (dz || 0) * fat]), x, HIP_Y, M.pants, { joint: -THIGH, soft: 0.055, flat: 1.12 });
        body.add(legM); skins.push({ mesh: legM, bones: [thigh, shin] });
        // Hosensaum, der über dem Schuh aufliegt
        const cuffP = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * fat, 0.06 * fat, 0.05, 12), M.pants);
        cuffP.position.y = -SHIN + 0.115; knee.add(cuffP); form.push(legM, cuffP);
        cloth.push({ mesh: shin, sx: 1, sz: 1, amp: flapPants * 0.22, phase: x * 40 + 1.7, r: 0.057 * fat });
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), M.knee);                   // Kniepartie: flach aufgesetzt, kein Ball
        pad.scale.set(0.95 * fat, 1.15, 0.34); pad.position.set(0, -0.012, 0.036 * fat); knee.add(pad); form.push(pad);
        const ankle = new THREE.Group(); ankle.position.y = -SHIN + 0.075; knee.add(ankle);
        // Skischuh: heller Schaft mit dunkler Manschette, kräftige Schale, zwei Schnallen
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.054, 0.035, 12), M.bootDark);
        cuff.position.y = 0.06; ankle.add(cuff);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.058, 0.12, 12), M.boot);
        shaft.position.y = 0.0; shaft.rotation.x = 0.12; shaft.castShadow = true; ankle.add(shaft);
        const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.125, 4, 10), M.boot);
        shoe.rotation.x = Math.PI / 2; shoe.scale.set(1, 1, 0.78); shoe.position.set(0, -0.048, 0.035); ankle.add(shoe);
        const soleB = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.24), M.bootDark);
        soleB.position.set(0, -0.078, 0.035); ankle.add(soleB);
        for (const by of [0.03, -0.015]) {
            const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.012, 0.026), M.pole);
            buckle.position.set(0, by, 0.05); ankle.add(buckle);
        }
        // Ski: taillierte Latte mit aufgebogener Schaufel und leicht aufgebogenem Ende, helles Dekor, Bindung
        const ski = new THREE.Group(); ski.position.y = -0.092;
        const plank = new THREE.Mesh(skiGeo(), [M.skiSheet, M.ski, M.skiBase]);
        plank.castShadow = true; plank.scale.set(o.skiWide ?? 1, 1, o.skiLen ?? 1); ski.add(plank);       // Bauart: Slalom kurz, Riesenslalom lang, Freeride breit
        // Bindung: Platte, Vorderbacken, Fersenautomat mit farbigem Hebel, Skistopper
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.36), M.bind); plate.position.set(0, 0.0105, 0.02); ski.add(plate);
        const toe = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.03, 0.07), M.bind); toe.position.set(0, 0.028, 0.17); ski.add(toe);
        const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.04), M.skiTop); toeCap.position.set(0, 0.046, 0.18); ski.add(toeCap);
        const heel = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.044, 0.08), M.bind); heel.position.set(0, 0.034, -0.115); ski.add(heel);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.06), M.skiTop); lever.position.set(0, 0.058, -0.15); lever.rotation.x = -0.5; ski.add(lever);
        for (const sx of [-1, 1]) { const brake = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.07), M.pole); brake.position.set(sx * 0.037, 0.016, -0.06); ski.add(brake); }
        ankle.add(ski);
        // Kufe für die Eisbahn (statt des Skis)
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.3), M.pole);
        blade.position.set(0, -0.092, 0.03); blade.visible = false; ankle.add(blade);
        body.add(hip);
        return { hip, knee, ankle, ski, blade };
    };
    const legX = 0.062 * (0.7 + 0.3 * bw);
    const L = mkLeg(-legX), R = mkLeg(legX);

    // ----- Rumpf (beugt sich aus der Hüfte) mit Kopf und Armen -----
    const torso = new THREE.Group(); torso.position.y = HIP_Y - 0.02; body.add(torso);
    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.066, 4, 10), M.pants);
    hips.rotation.z = Math.PI / 2; hips.position.y = 0.01; hips.scale.set(bw, bw, 0.92 * bw); torso.add(hips); form.push(hips);
    // Alles am Rumpf (Jacke, Saum, Streifen, Rucksack …) hängt in `trunk` und wird mit der Statur breiter – Kopf und Hals nicht
    const trunk = new THREE.Group(); trunk.scale.set(bw, 1, bw * (bw > 1.15 ? 1.1 : 1)); torso.add(trunk);
    // Jacke: Drehkörper mit Taille, Brust und Schulterpartie – breiter als tief
    const prof = [[0.0, 0.03], [0.084, 0.035], [0.086, 0.07], [0.082, 0.115], [0.088, 0.17], [0.101, 0.225], [0.106, 0.265], [0.098, 0.3], [0.066, 0.328], [0.046, 0.338], [0.0, 0.338]]
        .map(([r, y]) => new THREE.Vector2(r, y));
    const chest = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), M.jacket);
    chest.scale.set(1.3 * topFat, 1, 0.8 * topFat); chest.castShadow = true; trunk.add(chest);
    cloth.push({ mesh: chest, sx: 1.3 * topFat, sz: 0.8 * topFat, amp: flapTop * 0.07, phase: 0.6 });
    // Jackenschoß hinten: hängt lose und schlägt im Fahrtwind (nur bei Jacken, die nicht eng anliegen)
    let tail = null;
    if (flapTop > 0.2 && o.torso === 'jacket') {
        // zwei Glieder: der Saum hängt am Schoß und schlägt nach – so wirkt der Stoff weich statt wie ein Brett
        // gewölbte Stoffbahnen, die den Jackenrücken verlängern (ein flaches Brett sah aus wie ein angeklebtes Schild)
        const MJ = M.jacket.clone(); MJ.side = THREE.DoubleSide;
        const arc = (h, r0, r1) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10, 1, true, Math.PI - 0.95, 1.9), MJ); m.scale.set(1.31 * topFat, 1, 0.81 * topFat); m.position.set(0, -h / 2, 0.071 * topFat); return m; };
        tail = new THREE.Group(); tail.position.set(0, 0.062, -0.071 * topFat);
        tail.add(arc(0.05, 0.088, 0.09));
        const tip = new THREE.Group(); tip.position.y = -0.046; tail.add(tip);
        tip.add(arc(0.03 + 0.03 * flapTop, 0.09, 0.093));
        trunk.add(tail);
        swing.push({ g: tail, rx: 0, rz: 0, back: 0.75 * flapTop, side: 0.5 * flapTop, flut: 0.3 * flapTop, k: 90, d: 8 });
        swing.push({ g: tip, rx: 0, rz: 0, back: 0.6 * flapTop, side: 0.35 * flapTop, flut: 0.55 * flapTop, k: 70, d: 5, ph: 1.3 });
    }
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.089, 0.045, 18), M.panel);       // dunkler Saum
    hem.position.y = 0.055; hem.scale.set(1.31, 1, 0.81); trunk.add(hem);
    // Querstreifen auf der Brust (Norwegermuster, Rennstreifen …)
    for (let b = 0; b < (o.bands || 0); b++) {
        const y = 0.2 - (b - ((o.bands - 1) / 2)) * 0.05;
        const rr = 0.088 + Math.max(0, y - 0.17) * 0.23 + 0.003;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(rr + 0.002, rr, o.bands > 1 ? 0.02 : 0.03, 18), M.trim);
        stripe.position.y = y; stripe.scale.set(1.305, 1, 0.805); trunk.add(stripe);
    }
    if (o.torso === 'jacket') for (const sx of [-1, 1]) {                                         // Schulterpolster
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 10), M.jacket);                 // runde Schulter in Jackenfarbe (dunkle Polster wirkten wie eine Rüstung)
        cap.scale.set(1.0, 0.8, 0.95); cap.position.set(sx * 0.153, 0.287, 0); trunk.add(cap);
    }
    if (o.torso !== 'sweater') {
        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.25, 0.01), M.panel);
        zip.position.set(0, 0.2, 0.079); trunk.add(zip);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(wool ? 0.06 : 0.056, 0.066, wool ? 0.075 : 0.06, 12), wool ? M.trim : M.panel);
    collar.position.y = 0.335; trunk.add(collar);                                                 // Kragen bzw. Rollkragen
    if (o.pack) {
        const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.1, 4, 10), M.pack);         // kleiner Rucksack
        pack.scale.set(1.2, 1, 0.55); pack.position.set(0, 0.21, -0.096); pack.castShadow = true; trunk.add(pack);
        for (const sx of [-1, 1]) {
            const strapP = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.012), M.pack);
            strapP.position.set(sx * 0.07, 0.25, 0.076); strapP.rotation.x = -0.12; trunk.add(strapP); form.push(strapP);
        }
    }
    // Schultern (auch ohne Polster rund), Hals und – bei Jacken – eine Kapuze im Nacken
    if (o.torso !== 'jacket') for (const sx of [-1, 1]) {
        const delt = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), M.jacket);
        delt.scale.set(1.0, 0.8, 0.95); delt.position.set(sx * 0.158, 0.288, 0); trunk.add(delt);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.07, 10), M.skin); neck.position.y = 0.368; torso.add(neck); form.push(neck);
    if (o.torso === 'jacket' && !o.gear) {
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), M.jacket);
        hood.scale.set(1.1, 0.55, 0.8); hood.rotation.x = -1.9; hood.position.set(0, 0.315, -0.075); trunk.add(hood);
        if (flapTop > 0) swing.push({ g: hood, rx: -1.9, rz: 0, back: 0.22 * flapTop, side: 0.25 * flapTop, flut: 0.1 * flapTop, k: 120, d: 9 });
        for (const sx of [-1, 1]) {                                                              // Brusttaschen
            const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), M.panel);
            pocket.position.set(sx * 0.07, 0.225, 0.079 * topFat); pocket.rotation.y = sx * 0.5; trunk.add(pocket);
        }
    }
    const head = new THREE.Group(); head.position.y = 0.413; head.scale.setScalar(0.87); torso.add(head);       // Kopf im Verhältnis eines Erwachsenen
    // Gesicht: modellierter Kopf (headGeo), Ohren mit Muschel – und Augen mit Lid, Iris und Glanzpunkt, wo keine Brille davor sitzt
    const face0 = head.children.length;
    {
        const skinC = new THREE.Color(o.skin ?? 0xe2b594), hairC = new THREE.Color(o.hair ?? 0x3b2a1e);
        const stub = (o.beard || 'none') === 'stubble' ? skinC.clone().lerp(hairC, 0.5) : null;
        if (stub) { stub.r /= Math.max(0.05, skinC.r); stub.g /= Math.max(0.05, skinC.g); stub.b /= Math.max(0.05, skinC.b); }
        const faceM = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.58, vertexColors: true });
        const face = new THREE.Mesh(headGeo(stub), faceM); face.castShadow = true; head.add(face);
        const lum = skinC.r * 0.3 + skinC.g * 0.59 + skinC.b * 0.11;
        const irisC = lum < 0.45 ? 0x2e1c12 : [0x4a6f8c, 0x5a4226, 0x4d6a48, 0x3c2a1a][((o.hair ?? 0) ^ (o.jacket ?? 0)) & 3];
        const dark = mat(0x0c0a0a, 0.3), white = mat(0xeeeae4, 0.35), iris = mat(irisC, 0.35), inner = mat(skinC.clone().multiplyScalar(0.72), 0.7);
        const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (const sx of [-1, 1]) {
            const ear = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 12, 10), M.skin); ear.scale.set(0.3, 1, 0.62);
            ear.position.set(sx * 0.0635, -0.003, -0.006); ear.rotation.set(0.12, -sx * 0.42, sx * 0.08); head.add(ear);
            const concha = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), inner); concha.scale.set(0.3, 1.05, 0.6);
            concha.position.set(sx * 0.0672, -0.002, -0.0035); concha.rotation.copy(ear.rotation); head.add(concha);
            if (o.eyes === 'none' || o.eyes === 'cage') {
                const eye = new THREE.Group(); eye.position.set(sx * 0.0235, 0.0055, 0.0488); eye.scale.setScalar(1.18); head.add(eye);
                const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0088, 14, 12), white); ball.scale.x = 1.12; eye.add(ball);
                const ir = new THREE.Mesh(new THREE.SphereGeometry(0.0049, 12, 8), iris); ir.scale.z = 0.3; ir.position.z = 0.0077; eye.add(ir);
                const pu = new THREE.Mesh(new THREE.SphereGeometry(0.0023, 8, 6), dark); pu.scale.z = 0.4; pu.position.z = 0.0087; eye.add(pu);
                const hl = new THREE.Mesh(new THREE.SphereGeometry(0.0007, 6, 4), shine); hl.position.set(-0.0014, 0.0015, 0.0094); eye.add(hl);
                const lidU = new THREE.Mesh(new THREE.SphereGeometry(0.0097, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.37), M.skin); lidU.scale.x = 1.12; lidU.rotation.x = 0.12; eye.add(lidU);
                const lidL = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 14, 6, 0, Math.PI * 2, Math.PI * 0.76, Math.PI * 0.24), M.skin); lidL.scale.x = 1.12; lidL.rotation.x = 0.12; eye.add(lidL);
                const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0098, 0.0005, 4, 14, Math.PI * 0.8), dark);                // Lidstrich
                lash.scale.x = 1.12; lash.rotation.set(-1.08, 0, Math.PI * 0.1); eye.add(lash);
                for (let k = 0; k < 4; k++) {                                                              // Braue: Bogen aus kurzen Stücken, außen dünner
                    const u = k / 3 - 0.5, seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0031 - Math.abs(u + 0.15) * 0.0018, 0.0075, 3, 6), M.hair);
                    seg.position.set(sx * (0.0245 + u * 0.022), 0.0195 - u * u * 0.008 - (u > 0 ? u * 0.004 : 0), 0.0635 - Math.abs(u + 0.1) * 0.006 - (u > 0 ? u * 0.012 : 0));
                    seg.rotation.set(0, sx * (0.25 + u * 0.9), Math.PI / 2 - sx * (0.1 + u * 0.35)); head.add(seg);
                }
            }
        }
    }
    form.push(...head.children.slice(face0));
    if (o.head === 'helmet') {
        // Helm: geformte Schale mit Dekor, Ohrpolstern und Kinnriemen (SkiHeadgear.js)
        { const h = makeHelmet(o); h.scale.multiplyScalar(HAT_K); head.add(h); }
    } else if (o.head !== 'none') {
        if (o.head === 'beanie' || o.head === 'bobble') {
            { const h = makeBeanie(o, o.head === 'bobble'); h.scale.multiplyScalar(HAT_K); head.add(h); }                                          // Strickmütze mit Rippenrand (SkiHeadgear.js)
        } else if (o.head === 'headband') {
            head.add(makeHeadband(o));
        } else if (o.head === 'trucker') {
            { const h = makeCap(o); h.scale.multiplyScalar(HAT_K); head.add(h); }                                                                  // Kappe mit Schirm und Aufnäher
        } else {
            // Schirmmütze mit Ohrenklappen
            const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), M.helmet);
            cap.position.y = 0.022; cap.castShadow = true; head.add(cap);
            const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.008, 12, 1, false, -Math.PI / 2, Math.PI), M.helmetTrim);
            peak.position.set(0, 0.03, 0.055); head.add(peak);
            for (const sx of [-1, 1]) { const flap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.06, 0.06), M.helmet); flap.position.set(sx * 0.074, -0.005, -0.005); head.add(flap); }
        }
    }
    // ----- Frisur und Bart -----
    const hair0 = head.children.length; let hairForm = [];
    {
        const style = o.hairStyle || 'short', helm = o.head === 'helmet', hat = o.head === 'beanie' || o.head === 'bobble' || o.head === 'cap' || o.head === 'trucker';
        const hm = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, M.hair); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; head.add(m); return m; };
        if (style !== 'bald') {
            if (!helm) {                                                    // Deckhaar (unter Mütze oder Stirnband schaut es hervor)
                const r = style === 'buzz' ? 0.0805 : 0.076;
                hm(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, Math.PI * (style === 'buzz' ? 0.5 : 0.56)), 0, 0.004, style === 'buzz' ? -0.002 : -0.008).rotation.x = -0.5;   // nach hinten gekippt: Haaransatz über der Stirn, Nacken bedeckt
                if (style !== 'buzz' && !hat) hm(new THREE.SphereGeometry(0.03, 10, 8), 0.022, 0.066, 0.036, 1.5, 0.55, 1);    // Tolle über der Stirn
            }
            if (style === 'bob' || style === 'bob2' || style === 'long') {
                // Haar fällt hinten und seitlich – unter Helm und Mütze schaut es heraus
                const len = style === 'long' ? 0.13 : 0.045;
                hm(new THREE.CapsuleGeometry(0.062, len, 4, 12), 0, -0.02 - len / 2, -0.04, 1.16, 1, 0.5);
                for (const sx of [-1, 1]) hm(new THREE.CapsuleGeometry(0.02, len * 0.8, 3, 8), sx * 0.066, -0.03 - len * 0.4, -0.012, 0.7, 1, 1.3);
            } else if (style === 'pony') {
                hm(new THREE.SphereGeometry(0.022, 8, 6), 0, helm ? -0.05 : 0.0, helm ? -0.075 : -0.082);
                const pv = new THREE.Group(); pv.position.set(0, helm ? -0.05 : 0.0, helm ? -0.075 : -0.082); head.add(pv);
                const tailH = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.13, 3, 8), M.hair); tailH.position.set(0, -0.075, -0.018); tailH.scale.set(1, 1, 0.8); tailH.castShadow = true; pv.add(tailH);
                pv.rotation.x = 0.28; swing.push({ g: pv, rx: 0.28, rz: 0, back: 1.0, side: 0.7, flut: 0.1, k: 60, d: 7 });
            } else if (style === 'braids') {
                for (const sx of [-1, 1]) {
                    const pv = new THREE.Group(); pv.position.set(sx * 0.052, -0.025, 0.012); head.add(pv);
                    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.15, 3, 8), M.hair); br.position.y = -0.075; br.castShadow = true; pv.add(br);
                    const tie = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), M.helmetTrim); tie.position.y = -0.16; pv.add(tie);       // Haargummi
                    pv.rotation.z = sx * 0.1; swing.push({ g: pv, rx: 0, rz: sx * 0.1, back: 0.75, side: 0.6, flut: 0.08, k: 55, d: 6, ph: sx });
                }
            } else if (style === 'curly') {
                const n = 11;
                for (let i = 0; i < n; i++) {
                    const a = (i / (n - 1)) * Math.PI * 1.3 + Math.PI * 0.35, lo = i % 2;      // Bogen um den Hinterkopf, Gesicht frei
                    hm(new THREE.SphereGeometry(0.026, 8, 6), Math.sin(a) * 0.07, (helm || hat ? -0.045 : 0.0) - lo * 0.03, Math.cos(a) * 0.066 - 0.008);
                }
                if (!helm && !hat) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; hm(new THREE.SphereGeometry(0.03, 8, 6), Math.sin(a) * 0.042, 0.066, Math.cos(a) * 0.042 - 0.008); }
            } else if (helm && style === 'short') {
                for (const sx of [-1, 1]) hm(new THREE.BoxGeometry(0.008, 0.03, 0.02), sx * 0.066, -0.012, 0.022);              // Koteletten
            }
        }
        hairForm = head.children.slice(hair0);
        const beard = o.beard || 'none', beard0 = head.children.length;
        if (beard === 'stubble') {
            // Bartschatten: als Eckfarbe im Kopfnetz (headGeo)
        } else if (beard === 'full') {
            hm(new THREE.SphereGeometry(0.056, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), 0, -0.04, 0.012, 0.98, 1.05, 0.95);     // die Lippen schauen heraus
            for (const sx of [-1, 1]) { const m = hm(new THREE.CapsuleGeometry(0.0055, 0.018, 3, 6), sx * 0.012, -0.0335, 0.0665); m.rotation.z = Math.PI / 2 + sx * 0.3; }
        } else if (beard === 'mustache') {
            for (const sx of [-1, 1]) { const m = hm(new THREE.CapsuleGeometry(0.006, 0.02, 3, 6), sx * 0.013, -0.0335, 0.067); m.rotation.z = Math.PI / 2 + sx * 0.3; }
        }
        form.push(...head.children.slice(beard0));
    }
    if (o.eyes === 'goggles') {
        head.add(makeGoggles(o, o.head === 'helmet' || o.head === 'beanie' || o.head === 'bobble'));                                             // große Scheibe mit Verlauf, Rahmen, Band mit Schrift
    } else if (o.eyes === 'cage') {
        // Eishockey: Gitter vor dem Gesicht
        const A = Math.PI * 0.44, H = Math.PI * 0.62;
        for (const a of [-0.5, -0.17, 0.17, 0.5]) {                                                 // senkrechte Stäbe
            const bar = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.0035, 4, 10, A).rotateZ(-A / 2 - 0.12).rotateY(-Math.PI / 2 + a), M.strap);
            bar.position.y = 0.004; head.add(bar);
        }
        for (const y of [-0.04, -0.012, 0.016]) {                                                   // Querstäbe
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(0.083 * 0.083 - y * y), 0.0035, 4, 14, H).rotateZ(Math.PI / 2 - H / 2).rotateX(Math.PI / 2), M.strap);
            hoop.position.y = y + 0.004; head.add(hoop);
        }
    } else if (o.eyes === 'shades') {
        head.add(makeShades(o));                                                                   // Fassung mit getönten Verlaufsgläsern, Bügel
    }

    const mkArm = (x) => {
        const sh = new THREE.Group(); sh.position.set(x, 0.285, 0);
        const elbow = new THREE.Group(); elbow.position.y = -0.18; sh.add(elbow);
        const bU = new THREE.Bone(), bF = new THREE.Bone(); sh.add(bU); elbow.add(bF);               // Ärmel aus einem Stück, biegt am Ellbogen
        const armM = skinTube(ARM_PROF.map(([dy, r]) => [dy, r * limbW]), x, 0.285, M.jacket, { joint: -0.18, soft: 0.045, seg: 12 });
        torso.add(armM); skins.push({ mesh: armM, bones: [bU, bF] }); form.push(armM);
        // Stulpe: gedrehtes Profil, am Handgelenk schmal, oben ein runder Rand ÜBER dem Ärmelende (dessen Kante ist ausgefranst)
        const cuffA = new THREE.Mesh(CUFF_GEO, o.cuff === undefined ? M.glove : mat(o.cuff, 0.8));
        cuffA.position.y = -0.15; elbow.add(cuffA);
        const hand = new THREE.Mesh(FIST_GEO, M.glove);                                             // Handschuh: Faust um den Stockgriff
        hand.position.y = -0.187; elbow.add(hand);
        const thumb = new THREE.Mesh(THUMB_GEO, M.glove);
        thumb.position.set(-Math.sign(x) * 0.02, -0.172, 0.022); thumb.rotation.z = -Math.sign(x) * 0.7; elbow.add(thumb);
        // Stock: Griff in der Hand, Teller kurz vor der Spitze
        const pole = new THREE.Group(); pole.position.y = -0.18; elbow.add(pole);
        const shaftP = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.62, 6), M.pole);     // endet im Griff (ragte oben als graue Schraube heraus)
        shaftP.position.y = -0.31; pole.add(shaftP);
        const grip = new THREE.Mesh(GRIP_GEO, M.glove);                                             // Griff mit rundem Knauf (sechskantig sah er aus wie eine Schraube)
        grip.position.y = 0.005; pole.add(grip);
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 8), M.glove);
        basket.position.y = -0.57; pole.add(basket);
        torso.add(sh);
        return { sh, elbow, pole, hand, stick: null };
    };
    const AL = mkArm(-0.172 * bw), AR = mkArm(0.172 * bw);

    // ----- Ausrüstung je Sportart -----
    if (o.gear === 'nordic') {
        // Langlauf: schmale, leichte Ski und Stöcke bis zur Schulter
        for (const leg of [L, R]) leg.ski.scale.set(0.6, 0.8, 1.06);
        for (const arm of [AL, AR]) arm.pole.scale.y = 1.34;
    }
    if (o.gear === 'hockey') for (const arm of [AL, AR]) arm.hand.scale.set(1.15, 1.5, 1.3);      // dicke Handschuhe
    if (o.gear === 'glider') {
        // Gurtzeug: Sitzschale am Rücken, Beingurte
        const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 4, 10), M.pack);
        seat.scale.set(1.3, 1, 0.75); seat.position.set(0, 0.12, -0.11); seat.castShadow = true; trunk.add(seat);
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), M.pack);
        belt.position.y = 0.06; belt.scale.set(1.32, 1, 0.9); trunk.add(belt);
    }
    if (o.rifle) {
        // Biathlongewehr quer über dem Rücken, Lauf nach oben
        const rifle = new THREE.Group();
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.05), M.bind); stock.position.y = -0.05; rifle.add(stock);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6), M.pole); barrel.position.y = 0.26; rifle.add(barrel);
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.05, 0.03), M.trim); mag.position.set(0, 0.02, 0.04); rifle.add(mag);
        rifle.position.set(0.02, 0.2, -0.115); rifle.rotation.z = 0.32; trunk.add(rifle);
    }

    // Geschulterte Ski (zu Fuß auf aperem Boden)
    const carried = new THREE.Group();
    for (const dx of [-0.02, 0.02]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.02, 0.075), M.ski);
        c.position.x = dx; carried.add(c);
    }
    carried.position.set(0.16, 0.36, -0.05); carried.rotation.set(0.5, 0, -0.08); carried.visible = false;
    torso.add(carried);

    const ud = g.userData;
    ud.torso = torso; ud.head = head;
    // Rumpfteile in Jackenfarbe (Jacke, Saum, Streifen, Kragen, Kapuze, Schoß) ersetzt das Körpermodell – Rucksack, Gurtzeug, Gewehr bleiben
    for (const c of trunk.children) if (c === tail || (c.isMesh && (c.material === M.jacket || c.material === M.panel || c.material === M.trim))) form.push(c);
    ud.carrying = false;
    /** Ski schultern (zu Fuß) oder wieder anschnallen. */
    ud.setCarry = (on) => {
        ud.carrying = !!on;
        L.ski.visible = R.ski.visible = !on && !ud.onIce && !ud.onSled; carried.visible = !!on && !ud.onIce;
        AL.pole.visible = AR.pole.visible = !on && !ud.onIce && !ud.onSled;
    };
    /**
     * Bein stellen: bend = Kniebeuge (0 gestreckt … 1.4 tief), swing = Vor-/Rückschwung der
     * ganzen Stellung, spread = seitlich ausgestellt (Pflug). Der Ski bleibt flach.
     * Liefert, um wie viel das Bein dadurch kürzer wird.
     */
    const setLeg = (leg, bend, swing, spread, sign) => {
        const back = Math.asin(Math.min(0.98, THIGH * Math.sin(bend) / SHIN));   // Unterschenkel so weit zurück, dass der Fuß unter der Hüfte bleibt
        leg.hip.rotation.set(-bend + swing, 0, sign * spread);
        leg.knee.rotation.x = bend + back;
        leg.ankle.rotation.set(-back - swing, 0, -sign * spread);
        return (THIGH + SHIN) - (THIGH * Math.cos(bend) + SHIN * Math.cos(back));
    };
    /** Arm stellen: Schulter- und Ellbogenwinkel, seitlich abgespreizt; der Stock zeigt mit `pole` (Weltwinkel) nach hinten unten. */
    const setArm = (arm, shoulder, elbow, out, sign, pole, lean) => {
        arm.sh.rotation.set(shoulder, 0, sign * out);
        arm.elbow.rotation.x = elbow;
        arm.pole.rotation.x = pole - shoulder - elbow - lean;
        if (arm.stick) arm.stick.rotation.x = -0.95 - shoulder - elbow - lean;       // Schläger nach vorn unten aufs Eis
    };
    /**
     * Ganze Haltung in einem Aufruf.
     *   bendL/bendR  Kniebeuge je Bein        swingL/swingR  Schrittschwung
     *   plough       Pflug (0…1)              lean           Oberkörper vor
     *   armX, elbow  Arme vor, Ellbogen       armOut         Arme seitlich
     *   pole         Stockwinkel              sit            sitzend (Sessel): Oberschenkel waagerecht
     *   roll, twist  Oberkörper seitlich aufrichten bzw. drehen (Hüftknick in der Kurve)
     *   splay        Skating: Skispitzen auseinander (0…1)      outL/outR  Bein seitlich abgestoßen
     *   armXR, elbowR, poleR  rechter Arm eigens (sonst wie links)   look, nod  Kopf drehen bzw. neigen
     */
    ud.setPose = (p) => {
        if (p.sit) {
            for (const [leg, s] of [[L, -1], [R, 1]]) {
                if (p.sit === 'sled') { leg.hip.rotation.set(-1.4, 0, s * 0.1); leg.knee.rotation.x = 0.3; leg.ankle.rotation.set(0.25, 0, 0); }   // Beine voraus
                else { leg.hip.rotation.set(-1.45, 0, s * 0.03); leg.knee.rotation.x = 1.25; leg.ankle.rotation.set(0.2, 0, 0); }
            }
            body.position.y = 0;
        } else {
            const dl = setLeg(L, p.bendL ?? 0, p.swingL ?? 0, (p.plough ?? 0) * 0.24 + (p.outL ?? 0), -1);
            const dr = setLeg(R, p.bendR ?? 0, p.swingR ?? 0, (p.plough ?? 0) * 0.24 + (p.outR ?? 0), 1);
            // Pflug: Füße breit, Skispitzen zusammen – Skating (splay): Spitzen auseinander.
            // (Das linke Bein sitzt bei −x: positive Drehung um y führt seine Spitze nach innen.)
            const tips = (p.plough ?? 0) - (p.splay ?? 0);
            L.ankle.rotation.y = tips * 0.3; R.ankle.rotation.y = -tips * 0.3;
            // Skisprung: Ski gegen den nach vorn gelegten Körper anstellen (Spitzen hoch)
            if (p.skiTilt) { L.ankle.rotation.x -= p.skiTilt; R.ankle.rotation.x -= p.skiTilt; }
            body.position.y = -Math.min(dl, dr);
        }
        const lean = p.lean ?? 0;
        // roll: Oberkörper gegen die Schräglage der Beine aufrichten (Hüftknick), twist: zum Tal gedreht
        torso.rotation.set(lean, p.twist ?? 0, p.roll ?? 0);
        // der Blick bleibt nach vorn gerichtet, der Kopf waagerecht; `look` dreht ihn in die Kurve, `nod` hebt/senkt ihn
        head.rotation.set(-lean * 0.75 + (p.nod ?? 0), -(p.twist ?? 0) * 0.5 + (p.look ?? 0), -(p.roll ?? 0) * 0.6);
        setArm(AL, p.armX ?? 0, p.elbow ?? 0, (p.armOut ?? 0.12) + (p.armOutL ?? 0), -1, p.pole ?? 0.5, lean);
        setArm(AR, p.armXR ?? p.armX ?? 0, p.elbowR ?? p.elbow ?? 0, (p.armOut ?? 0.12) + (p.armOutR ?? 0), 1, p.poleR ?? p.pole ?? 0.5, lean);
        if (ud.syncBody) ud.syncBody();
    };
    // Eisbahn: Schlittschuhe statt Ski, ein Hockeyschläger statt der Stöcke
    {
        const stick = new THREE.Group(); stick.position.y = -0.18; stick.visible = false;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.86, 0.028), M.bind); shaft.position.y = -0.4; stick.add(shaft);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.24), M.bind); blade.position.set(0, -0.82, 0.1); blade.rotation.x = 0.95; stick.add(blade);
        AR.elbow.add(stick); AR.stick = stick;
    }
    /** Stöcke ein-/ausblenden (am Gleitschirm bleiben die Hände an den Steuerleinen). */
    ud.setPoles = (on) => { AL.pole.visible = AR.pole.visible = !!on && !ud.onIce && !ud.carrying && !ud.onSled; };
    ud.onIce = false;
    ud.setIce = (on) => {
        ud.onIce = !!on;
        L.blade.visible = R.blade.visible = AR.stick.visible = ud.onIce;
        ud.setCarry(ud.carrying && !ud.onIce);
    };
    // Slalom-Schützer: Schienbeinschoner (harte Schale vorn am Unterschenkel bis übers Knie) und Faustschutz am Stockgriff –
    // damit schlägt man die Kippstangen weg. Nur auf der Slalomstrecke sichtbar (`ud.setGuards`).
    {
        const gm = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.35, metalness: 0.1 }), gm2 = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.4 });
        const parts = [];
        // Schale: halber, nach unten schmaler Zylinder, vorn am Schienbein
        const shinGeo = new THREE.CylinderGeometry(0.058, 0.047, SHIN * 0.82, 10, 1, true, -1.15, 2.3);
        for (const lg of [L, R]) {
            const sh = new THREE.Mesh(shinGeo, gm2); sh.material.side = THREE.DoubleSide; sh.position.set(0, -SHIN * 0.47, 0.012); lg.knee.add(sh);
            const cp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, -1.15, 2.3, 0, Math.PI * 0.5), gm2); cp.scale.set(1, 0.9, 1); cp.position.set(0, -SHIN * 0.06, 0.012); lg.knee.add(cp);
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, SHIN * 0.5, 0.004), gm); st.position.set(0, -SHIN * 0.45, 0.07); lg.knee.add(st);
            parts.push(sh, cp, st);
        }
        // Faustschutz: gebogene Platte vor den Knöcheln, oben und unten am Stock befestigt
        const plate = new THREE.CylinderGeometry(0.05, 0.05, 0.115, 8, 1, true, -0.85, 1.7);
        for (const ar of [AL, AR]) {
            const pg = new THREE.Mesh(plate, gm); pg.position.set(0, -0.01, 0.012); ar.pole.add(pg);
            const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.06), gm); b1.position.set(0, 0.05, 0.03); ar.pole.add(b1);
            const b2 = b1.clone(); b2.position.y = -0.07; ar.pole.add(b2);
            parts.push(pg, b1, b2);
        }
        for (const m of parts) m.visible = false;
        ud.guards = false;
        ud.setGuards = (on) => { on = !!on; if (on === ud.guards) return; ud.guards = on; for (const m of parts) m.visible = on; };
    }
    // Rodelbahn: Holzschlitten unter der sitzenden Figur, Ski und Stöcke bleiben am Start
    ud.onSled = false; ud.sledDrop = HIP_Y - 0.25;       // so weit sinkt die Figur, damit sie auf dem Schlitten sitzt
    {
        const sled = makeSled(); sled.position.y = ud.sledDrop; sled.visible = false; g.add(sled);
        ud.setSled = (on) => { ud.onSled = !!on; sled.visible = ud.onSled; ud.setCarry(ud.carrying); };
    }
    /** Beim Sturz lösen sich Ski und Stöcke (SkiTumble.js nimmt Kopien dieser Teile und blendet die echten aus). */
    ud.gear = [L.ski, R.ski, AL.pole, AR.pole];
    ud.hands = [AL.hand, AR.hand];                    // links (−x), rechts – für den Schneestaub an der Hand (Power Carve)
    ud.setLoose = (on) => { if (on) for (const part of ud.gear) part.visible = false; else ud.setCarry(ud.carrying); };
    /** Höhe der Hüfte über den Füßen (für das Sitzen im Sessel). */
    ud.hipY = HIP_Y;
    /**
     * Fahrtwind und Trägheit: `speed` 0…1, `t` Zeit in Sekunden, `dyn` (wahlweise) = { side, fwd, up } – was den
     * Körper gerade seitlich, längs und senkrecht beschleunigt (rund −1…1). Weite Kleidung bläht sich NACH HINTEN
     * (die Vorderseite drückt der Wind an) und flattert in Böen, normale leicht, ein Rennanzug gar nicht. Was lose
     * hängt (Jackenschoß, Kapuze, Zopf), ist ein gedämpftes Pendel: der Wind legt es nach hinten, in der Kurve
     * schwingt es nach außen und pendelt nach. Bewegt werden nur Maßstäbe und Winkel weniger Teile.
     */
    let windT = null, flutPh = 0;
    ud.setWind = (speed, t, dyn) => {
        const k = Math.max(0, Math.min(1, speed));
        const dt = windT === null ? 0 : Math.max(0, Math.min(0.05, t - windT)); windT = t;
        flutPh += dt * (9 + 30 * k);                                                                   // schneller = hastigeres Flattern
        const gust = 0.62 + 0.38 * Math.sin(t * 1.9) * Math.sin(t * 0.73 + 1.1) + 0.2 * Math.sin(t * 4.3);   // Böen: das Flattern kommt in Schüben
        for (const c of cloth) {
            if (!c.amp) continue;
            const w = Math.sin(flutPh + c.phase) * 0.6 + Math.sin(flutPh * 1.63 + c.phase * 2.3) * 0.4;      // unruhig, nicht gleichmäßig
            const puff = c.amp * k * (0.7 + 0.5 * gust + 0.45 * w * gust);                                // steht als Blase, zittert nur obenauf
            c.mesh.scale.x = c.sx * (1 - c.amp * k * 0.18 + c.amp * k * w * 0.22 * gust);
            c.mesh.scale.z = c.sz * (1 + puff);
            if (c.z0 === undefined) {
                c.z0 = c.mesh.position.z;
                if (c.r === undefined) { c.mesh.geometry.computeBoundingBox(); const bb = c.mesh.geometry.boundingBox; c.r = (bb.max.z - bb.min.z) / 2; }
            }
            c.mesh.position.z = c.z0 - c.r * c.sz * puff;                                                // vorn bleibt der Stoff am Körper
        }
        const sd = dyn ? dyn.side || 0 : 0, fw = dyn ? dyn.fwd || 0 : 0, up = dyn ? dyn.up || 0 : 0;
        for (const q of swing) {
            if (q.ax === undefined) { q.ax = 0; q.az = 0; q.vx = 0; q.vz = 0; }
            const fl = q.flut * k * gust, ph = flutPh * 0.83 + (q.ph || 0);
            const tx = -q.back * (k * 0.85 + fw * 0.35 - up * 0.3) + fl * (Math.sin(ph) + 0.5 * Math.sin(ph * 1.71 + 1)), tz = q.side * sd + fl * 0.4 * Math.sin(ph * 1.27 + 2);
            if (dt > 0) {
                q.vx += ((tx - q.ax) * q.k - q.vx * q.d) * dt; q.ax += q.vx * dt;
                q.vz += ((tz - q.az) * q.k - q.vz * q.d) * dt; q.az += q.vz * dt;
            } else { q.ax = tx; q.az = tz; }
            q.ax = Math.max(-1.5, Math.min(0.5, q.ax)); q.az = Math.max(-0.9, Math.min(0.9, q.az));
            q.g.rotation.x = q.rx + q.ax; q.g.rotation.z = q.rz + q.az;
        }
    };
    // Glieder an ihre Knochen binden – in der Ruhehaltung (alle Gelenke gerade), also VOR der ersten Haltung
    g.updateMatrixWorld(true);
    for (const k of skins) k.mesh.bind(new THREE.Skeleton(k.bones));
    ud.setPose({});
    g.scale.setScalar(PLAYER_SCALE * (o.height ?? 1));
    // Körper als Modell (Kopf mit Hauttextur, Skijacke, Hose) – wird nachgeladen und ersetzt dann die Formelteile in `form`
    if (o.model !== false && bodyModelOn()) attachBody(g, { torso, head, legs: [L, R], arms: [AL, AR], thigh: THIGH, shin: SHIN + 0.035, upper: 0.18, fore: 0.15,
        trunkLen: 0.265, limbW: limbW, headK: 1.28, shW: 0.132 * bw, bw, hairForm }, form, o);
    return g;
}
