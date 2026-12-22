/**
 * Modellierter Körper für die Spielfigur (Dez. 2026, Wunsch: Skifahrer „im neuen Design" wie die Betriebsleitung).
 *
 * Die Spielfigur aus `SkiFigure.js` bleibt, wie sie ist – Gelenkgruppen, `setPose`, Ski, Stöcke, Schuhe, Helm, Brille,
 * Frisur. Dieses Modul lädt dazu EIN Körpermodell (`public/figures/skier.glb`, gebaut mit `tools/make-figures.py`:
 * Kopf mit Hauttextur, Skijacke, Hose) und führt dessen Skelett je Bild den Gelenkgruppen nach. Die Formelteile, die
 * der Körper ersetzt (Rumpf, Ärmel, Hosenbeine, Gesicht), werden ausgeblendet. Lädt das Modell nicht, bleibt alles beim Alten.
 *
 * Nachführen: jeder zugeordnete Knochen bekommt seine Lage aus der Gelenkgruppe (`M_Knochen = M_Gelenk · C`). `C` wird
 * einmal in der Ruhehaltung des Modells bestimmt: Knochenanfang auf den Gelenkpunkt, Knochenrichtung auf die Achse des
 * Gelenks gedreht (das Modell steht in A-Haltung, die Formelfigur mit hängenden Armen), längs auf die Länge der
 * Formelfigur gestreckt. Die Knochenmatrizen werden direkt gesetzt (`matrixAutoUpdate = false`).
 */
import * as THREE from 'three';
import { drawMark } from './BrandMarks.js';
import { drawPattern } from './Patterns2D.js';

// Muster für Oberteile (Strickpulli, Hawaii-Hemd): Zeichenfläche, von VORN auf das Netz gelegt (u = quer, v = Höhe)
const patTex = new Map();
function patternMap(kind, base, a, b) {
    const k = [kind, base, a, b].join('|'); if (patTex.has(k)) return patTex.get(k);
    const css = (c) => '#' + new THREE.Color(c).getHexString();
    const W = 256, H = kind === 'knit' ? 512 : 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = css(base); x.fillRect(0, 0, W, H);
    if (kind === 'knit') {
        // v = 0…1 entspricht Saum … Hals: Norweger-Passe oben, Zierband an Saum und Bund, dazwischen Punkte
        const row = (y, h, col) => { x.fillStyle = css(col); x.fillRect(0, y, W, h); };
        const zig = (y, h, col, n) => { x.fillStyle = css(col); for (let i = 0; i < n; i++) { const u = i * W / n; x.beginPath(); x.moveTo(u, y + h); x.lineTo(u + W / n / 2, y); x.lineTo(u + W / n, y + h); x.closePath(); x.fill(); } };
        const dia = (y, s, col, n) => { x.fillStyle = css(col); for (let i = 0; i < n; i++) { const u = (i + 0.5) * W / n; x.beginPath(); x.moveTo(u, y - s); x.lineTo(u + s, y); x.lineTo(u, y + s); x.lineTo(u - s, y); x.closePath(); x.fill(); } };
        row(40, 5, a); zig(50, 16, a, 16); row(70, 4, b); dia(96, 9, a, 8); dia(96, 4, b, 8); row(118, 4, b); zig(126, 14, a, 16); row(144, 5, a);
        for (let j = 0; j < 6; j++) dia(176 + j * 36, 3, a, j % 2 ? 8 : 16);
        row(H - 64, 4, a); zig(H - 56, 12, b, 16); row(H - 40, 4, a);
        for (let i = 0; i < 64; i++) { x.fillStyle = 'rgba(0,0,0,0.14)'; x.fillRect(i * 4, 0, 1, H); }      // Maschen
        for (let j = 0; j < H; j += 4) { x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(0, j, W, 1); }
    } else if (kind !== 'hawaii') {
        drawPattern(x, kind, css(base), css(a), css(b), W);
    } else {
        // Hawaii: Blüten und Blätter, fest gewürfelt
        let sd = 20261211; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
        for (let i = 0; i < 26; i++) {
            const cx = rnd() * W, cy = rnd() * H, r = 13 + rnd() * 9, rot = rnd() * 6.28, leaf = i % 3 === 2;
            for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) {
                x.save(); x.translate(cx + ox, cy + oy); x.rotate(rot);
                if (leaf) { x.fillStyle = css(b); for (let q = -2; q <= 2; q++) { x.save(); x.rotate(q * 0.38); x.beginPath(); x.ellipse(0, -r * 0.9, r * 0.2, r * 0.95, 0, 0, 6.29); x.fill(); x.restore(); } }
                else { x.fillStyle = css(a); for (let q = 0; q < 5; q++) { x.save(); x.rotate(q * 1.2566); x.beginPath(); x.ellipse(0, -r * 0.55, r * 0.36, r * 0.55, 0, 0, 6.29); x.fill(); x.restore(); }
                    x.fillStyle = css(b); x.beginPath(); x.arc(0, 0, r * 0.16, 0, 6.29); x.fill(); }
                x.restore();
            }
        }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    const sc = PAT_SCALE[kind] || 1; if (kind !== 'knit') { t.repeat.set(1 / sc, 1 / sc); t.offset.set(0.5 - 0.5 / sc, 0); }
    patTex.set(k, t); return t;
}
/**
 * Legt (einmal je Geometrie) eine Abwicklung von vorn auf: u quer über den Körper, v vom Saum zum Hals – immer im selben Maß
 * (eine Kachel = `UV_M` Meter). Was anders liegen soll, stellt die Textur über `repeat`/`offset` – die Geometrie teilen sich alle.
 */
const UV_M = 0.36, PAT_SCALE = { stripes: 1.5, fade: 1.62, sunset: 1.5, speed: 1.4, camo: 1, topo: 1.25, bolt: 1.4, argyle: 0.75, hex: 0.7, check: 0.6 };
function frontUV(geo, y0, y1 = y0 + UV_M, uPer = UV_M) {
    if (geo.userData.frontUV) return; geo.userData.frontUV = true;
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / uPer + 0.5; uv[i * 2 + 1] = (p.getY(i) - y0) / (y1 - y0); }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// je Geschlecht ein Körper (Dez. 2026): `skier.glb` = Mann, `skier_f.glb` = Frau – gleiche Kleidung, andere Proportionen
const FILES = { m: 'figures/skier.glb?v=7', f: 'figures/skier_f.glb?v=7' };      // `v` hochzählen, wenn die Modelle neu gebaut sind – der Browser hielt sonst die alte Datei fest
const pend = {};
/**
 * Mundhöhle entfernen: der Sack reicht im Körpernetz bis in den Hals und stach – weil der Kopf größer ist als am Modell –
 * als roter Fleck hinten aus dem Nacken. Seine Dreiecke liegen in der Hauttextur in einem eigenen Feld (unten rechts).
 */
function noMouth(scene) {
    scene.traverse((n) => {
        if (!n.isMesh || !/body/i.test(n.material.name || '')) return;
        const g = n.geometry, uv = g.attributes.uv, ix = g.index; if (!uv || !ix) return;
        const inside = (i) => { const u = uv.getX(i), v = uv.getY(i); return u > 0.72 && u < 0.95 && v > 0.8555; };
        const keep = [];
        for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(inside(a) || inside(b) || inside(c))) keep.push(a, b, c); }
        g.setIndex(keep);
    });
    return scene;
}
// dunkle Rückwand des Mundraums (hinter den Schneidezähnen) – ohne sie sähe man durch den offenen Mund in den Kopf
const MOUTH_GEO = new THREE.CircleGeometry(0.5, 14).scale(0.052, 0.034, 1), MOUTH_MAT = new THREE.MeshBasicMaterial({ color: 0x1c0708 });
// Zunge: flacher Ballen hinter den unteren Zähnen, fährt mit dem Unterkiefer; `JAW` = Mundöffnung in Metern am Modell
const TONGUE_GEO = new THREE.SphereGeometry(0.5, 14, 8).scale(0.031, 0.011, 0.034), TONGUE_MAT = new THREE.MeshStandardMaterial({ color: 0xb04a52, roughness: 0.42, metalness: 0 }), JAW = 0.0125;
/** Ecken nach Ort verschweißen: Nummer je Ecke und Anzahl. */
function weld(P) {
    const W = new Map(), id = new Int32Array(P.count); let n = 0;
    for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e5) + '_' + Math.round(P.getY(i) * 1e5) + '_' + Math.round(P.getZ(i) * 1e5); let w = W.get(k); if (w === undefined) W.set(k, w = n++); id[i] = w; }
    return { id, n };
}
/**
 * Lippenspalt: seit die Mundhöhle fehlt, enden Ober- und Unterlippe an einer offenen Kante. Die Kante wird gesucht
 * (Kanten mit nur einem Dreieck, rund um die Zähne), daraus die Höhe des Spalts `ys`, die Mundbreite `wc` und je Ecke,
 * ob sie zur UNTERLIPPE gehört (von der unteren Kante aus über das Netz gesucht – die Unterlippe wölbt sich über den Spalt;
 * nicht bis in die Mundwinkel, dort hängen beide Lippen zusammen und die Suche liefe in die Oberlippe).
 */
function lipSeam(geo, ym, zf) {
    const P = geo.attributes.position, ix = geo.index, { id, n } = weld(P);
    const near = (i) => Math.abs(P.getY(i) - ym) < 0.03 && P.getZ(i) > zf - 0.05 && Math.abs(P.getX(i)) < 0.05;
    const ec = new Map(), adj = new Map(), E = (a, b) => { const k = a < b ? a * n + b : b * n + a; ec.set(k, (ec.get(k) || 0) + 1);
        (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!near(a) || !near(b) || !near(c)) continue; E(id[a], id[b]); E(id[b], id[c]); E(id[c], id[a]); }
    const wy = new Float32Array(n), wx = new Float32Array(n); for (let i = 0; i < P.count; i++) { wy[id[i]] = P.getY(i); wx[id[i]] = Math.abs(P.getX(i)); }
    const wz = new Float32Array(n); for (let i = 0; i < P.count; i++) wz[id[i]] = P.getZ(i);
    const tight = (w) => Math.abs(wy[w] - ym) < 0.018 && wx[w] < 0.035 && wz[w] > zf - 0.03;                        // der Rand des Suchfelds zählt nicht als Kante
    const bnd = new Set(); for (const [k, c] of ec) if (c === 1) { const a = Math.floor(k / n), b = k % n; if (tight(a) && tight(b)) { bnd.add(a); bnd.add(b); } }
    if (bnd.size < 8) return null;
    let wc = 0, lo = 9, hi = -9; for (const b of bnd) wc = Math.max(wc, wx[b]);
    for (const b of bnd) if (wx[b] < wc * 0.4) { lo = Math.min(lo, wy[b]); hi = Math.max(hi, wy[b]); }
    const ys = (lo + hi) / 2, low = new Uint8Array(n), up = new Uint8Array(n), q = [];
    for (const b of bnd) { if (wy[b] < ys) { low[b] = 1; q.push(b); } else up[b] = 1; }
    while (q.length) { const a = q.pop(); for (const b of adj.get(a) || []) if (!low[b] && !up[b] && wy[b] > ys - 0.012 && wy[b] < ys + 0.005 && wx[b] < wc * 0.78) { low[b] = 1; q.push(b); } }
    const lower = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) lower[i] = near(i) ? (low[id[i]] || (!up[id[i]] && P.getY(i) < ys - 0.012) ? 1 : 0) : (P.getY(i) < ys ? 1 : 0);
    return { ys, wc, lower };
}
/**
 * Zähne: Ober- und Unterkiefer trennen (jeder Zahn ist ein eigenes Stück; das Zahnfleisch nach Höhe) und den Unterkiefer
 * als Morph-Ziel 3 mit dem Mund öffnen.
 */
function teethMorph(n, ys, A) {
    const P = n.geometry.attributes.position, ix = n.geometry.index, { id, n: nw } = weld(P), par = Array.from({ length: nw }, (_, i) => i);
    const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    for (let i = 0; i < ix.count; i += 3) { const a = find(id[ix.getX(i)]); par[find(id[ix.getX(i + 1)])] = a; par[find(id[ix.getX(i + 2)])] = a; }
    const C = new Map(); for (let i = 0; i < P.count; i++) { const r = find(id[i]); let c = C.get(r); if (!c) C.set(r, c = { n: 0, y0: 9, y1: -9 }); c.n++; c.y0 = Math.min(c.y0, P.getY(i)); c.y1 = Math.max(c.y1, P.getY(i)); }
    // die Zähne des Modells sind winzig (9 mm hoch): um den Lippenspalt herum in der Höhe strecken
    for (let i = 0; i < P.count; i++) { const c = C.get(find(id[i])); if (c.y1 - c.y0 <= 0.03) P.setY(i, ys + (P.getY(i) - ys) * 1.32); }
    const T = [0, 1, 2, 3].map(() => new Float32Array(P.count * 3)), col = new Float32Array(P.count * 3);
    n.geometry.computeBoundingBox(); const zf = n.geometry.boundingBox.max.z;
    for (let i = 0; i < P.count; i++) { const c = C.get(find(id[i])), y = P.getY(i), gum = c.y1 - c.y0 > 0.03;
        const k = gum ? 1 - sm(ys + 0.001, ys + 0.005, y) : ((c.y0 + c.y1) / 2 < ys + 0.0035 ? 1 : 0);
        // die oberen Zähne kommen ein wenig herunter (sonst blieben sie hinter der Oberlippe), der Mundraum dahinter ist dunkel
        T[3][i * 3 + 1] = k ? -A * k : -0.001; T[3][i * 3 + 2] = -A * 0.3 * k;
        const v = gum ? 0.3 + 0.6 * sm(zf - 0.022, zf - 0.005, P.getZ(i)) : 1; col[i * 3] = v; col[i * 3 + 1] = v * (gum ? 0.85 : 1); col[i * 3 + 2] = v * (gum ? 0.85 : 1); }
    n.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); n.material.vertexColors = true; n.userData.mouth = { y: ys, z: zf };
    n.geometry.morphAttributes.position = T.map(t => new THREE.Float32BufferAttribute(t, 3));
    n.geometry.morphTargetsRelative = true; n.updateMorphTargets(); n.userData.face = true;
}
/**
 * Mimik: drei Verformungen des Gesichts (Haut, Brauen, Wimpern) als Morph-Ziele – 0 Lächeln (Mundwinkel hoch und zur
 * Seite, Wangen heben sich, Unterlid und Brauen gehen leicht mit), 1 Autsch (Mundwinkel hinunter, Brauen innen
 * zusammen, Augen zugekniffen), 2 Lidschlag. Gerechnet einmal je geladenem Modell aus der Lage von Zähnen (Mund) und
 * Augäpfeln. Dazu 3 Mund auf: die Unterlippe samt Kinn sinkt (`lipSeam` trennt sie von der Oberlippe), die Oberlippe hebt
 * sich etwas, die Zähne werden sichtbar (`teethMorph`). Maße in Metern am Modell.
 */
function faceMorphs(scene) {
    let teeth = null, eyes = null; const faces = [];
    scene.traverse((n) => { if (!n.isMesh) return; const nm = n.material.name || '';
        if (/teeth/i.test(nm)) teeth = n; else if (/low-poly/.test(nm)) eyes = n; else if (/body|eyebrow|eyelash/i.test(nm)) faces.push(n); });
    if (!teeth || !eyes) return scene;
    teeth.geometry.computeBoundingBox(); eyes.geometry.computeBoundingBox();
    const tb = teeth.geometry.boundingBox, eb = eyes.geometry.boundingBox;
    const ym = (tb.min.y + tb.max.y) / 2, w = tb.max.x * 1.12, zf = tb.max.z;
    const er = (eb.max.y - eb.min.y) / 2, ex = eb.max.x - er, ey = (eb.min.y + eb.max.y) / 2, ez = eb.max.z - er;
    const g = (dx, dy, r) => Math.exp(-(dx * dx + dy * dy) / (r * r));
    let seamAll = null;
    for (const n of faces) if (/body/i.test(n.material.name || '') && !seamAll) seamAll = lipSeam(n.geometry, ym, zf);
    if (seamAll) teethMorph(teeth, seamAll.ys, JAW);
    for (const n of faces) {
        const seam = /body/i.test(n.material.name || '') ? seamAll : null;
        const brow = /eyebrow/i.test(n.material.name || '');
        const P = n.geometry.attributes.position, N = P.count, T = [0, 1, 2, 3].map(() => new Float32Array(N * 3));
        for (let i = 0; i < N; i++) {
            const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < ym - 0.06 || z < zf - 0.1) continue;
            const sg = x < 0 ? -1 : 1, ax = Math.abs(x), front = sm(zf - 0.085, zf - 0.04, z), j = i * 3;
            const kc = g(ax - w, y - ym, 0.026) * front, kch = g(ax - 0.044, y - (ym + 0.034), 0.03) * front;
            const kl = g(ax - ex, y - (ey - 0.012), 0.012) * front, kb = Math.exp(-Math.pow((y - (ey + 0.017)) / 0.011, 2)) * front * (1 - sm(0.06, 0.08, ax));
            // Lidschlag: das Oberlid fährt über den Augapfel hinunter
            const kx = 1 - sm(er * 0.8, er * 1.35, Math.abs(ax - ex)), yl = ey - er * 0.32;
            const kyb = y > yl && !brow ? (1 - sm(ey + er * 0.6, ey + er * 1.0, y)) * kx * (z > ez ? 1 : 0) : 0;     // die Brauen bleiben oben
            const by = (yl - y) * kyb, bz = 0.0022 * kyb;
            // 0 Lächeln
            const kmid = g(ax, y - (ym - 0.006), 0.012) * front;                                  // Mitte der Unterlippe: sinkt etwas, der Mund wird zum Bogen
            T[0][j] = sg * 0.0135 * kc; T[0][j + 1] = 0.0105 * kc + 0.0085 * kch + 0.0042 * kl + 0.003 * kb - 0.0016 * kmid + by * 0.3;
            T[0][j + 2] = -0.0085 * kc + 0.0055 * kch + bz * 0.2;
            // 1 Autsch
            T[1][j] = sg * 0.003 * kc - sg * 0.002 * kb * (1 - sm(0.01, 0.035, ax));
            T[1][j + 1] = -0.006 * kc + kb * (-0.0045 + 0.006 * sm(0.004, 0.06, ax)) + 0.003 * kl + by * 0.7; T[1][j + 2] = bz * 0.7;
            // 2 Lidschlag
            T[2][j + 1] = by; T[2][j + 2] = bz;
            // 3 Mund auf: Unterlippe und Kinn sinken (zum Mundwinkel und zum Hals hin auslaufend), die Oberlippe hebt sich
            if (seam) {
                const { ys, wc } = seam;
                if (seam.lower[i]) { const wE = wc * (1 + 1.1 * sm(0, 0.035, ys - y)), k = Math.max(0, 1 - Math.pow(ax / (wE * 0.93), 2.4)) * sm(ys - 0.1, ys - 0.055, y) * front;
                    T[3][j + 1] = -JAW * k; T[3][j + 2] = -JAW * 0.3 * k; }
                else { const k = Math.max(0, 1 - Math.pow(ax / (wc * 0.88), 2.4)) * Math.exp(-Math.pow((y - ys) / 0.012, 2)) * front; T[3][j + 1] = 0.003 * k; T[3][j + 2] = 0.001 * k; }
            }
        }
        n.geometry.morphAttributes.position = T.map(t => new THREE.Float32BufferAttribute(t, 3));
        n.geometry.morphTargetsRelative = true; n.updateMorphTargets(); n.userData.face = true;
    }
    return scene;
}
// die Modelle sind gepackt (`tools/pack-figures.mjs`: Meshopt) – der Lader braucht dafür den Entpacker von three.js
const gltfLoader = () => Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')])
    .then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
const load = (sex) => pend[sex] || (pend[sex] = Promise.all([gltfLoader(), import('three/examples/jsm/utils/SkeletonUtils.js')])
    .then(([ld, SU]) => ld.loadAsync((import.meta.env.BASE_URL || '/') + FILES[sex]).then(gl => ({ scene: faceMorphs(noMouth(gl.scene)), clone: SU.clone }))));

const hairFiles = new Map();
/** Frisuren, die frei fallen – alle anderen werden im Nacken an den Hals gelegt (`napeTuck`). */
const HAIR_FREE = new Set(['bob', 'bob2', 'long', 'pony', 'braids', 'curly']);
/**
 * Nackenabschluss: die kurzen Frisuren des Pakets hängen hinten als Lappen vom Hals ab (Lücke zum Kragen). Unterhalb
 * der Ohren werden die Ecken deshalb zur Halsachse hin eingezogen – das Haar läuft am Nacken aus. Dabei merkt sich
 * jedes Netz seinen Scheitel (`userData.top`) und die Kopfmitte (`userData.zc`) für den Schnitt unter Mütze und Helm.
 */
const NAPE = { x0: 0.092, x1: 0.07, z0: 0.085, z1: 0.045, drop: 0.017, base: 0.014 };
function napeTuck(scene, tuck) {
    scene.traverse((n) => {
        if (!n.isMesh) return;
        const g = n.geometry, a = g.attributes.position; g.computeBoundingBox();
        const top = g.boundingBox.max.y, zc = g.boundingBox.max.z - 0.107;      // Kopfmitte: gut 10 cm hinter der Stirnlocke
        n.userData.top = top; n.userData.zc = zc;
        if (!tuck) return;
        const cz = zc + 0.03;                                                  // Halsachse: der Hals sitzt weit vor dem Hinterkopf
        for (let i = 0; i < a.count; i++) {
            const d = top - a.getY(i), z = a.getZ(i); if (d < 0.12 || z > cz) continue;
            const k = Math.min(1, (d - 0.12) / 0.07), kk = k * k * (3 - 2 * k) * Math.min(1, (cz - z) / 0.04);
            // Ellipse statt Kreis: in der Tiefe an den Hals heran, in der Breite aber fast so breit wie der Nacken – als Kreis
            // lief das Haar zu einem Zipfel zusammen und ließ den Schädel unter dem Hinterhaupt seitlich frei
            const x = a.getX(i), dz = z - cz, rx = NAPE.x0 + (NAPE.x1 - NAPE.x0) * k, rz = NAPE.z0 + (NAPE.z1 - NAPE.z0) * k;
            const r = Math.hypot(x / rx, dz / rz), f = 1 + (Math.min(r, 1) / Math.max(r, 1e-5) - 1) * kk;
            a.setX(i, x * f); a.setZ(i, cz + dz * f);
            // Haaransatz im Nacken waagrecht: die Frisuren enden hinten als Spitze, links und rechts davon lag der Hals frei
            a.setY(i, a.getY(i) - kk * (NAPE.base + NAPE.drop * Math.min(1, Math.abs(x) / 0.05)));
        }
        a.needsUpdate = true;
    });
    return scene;
}
const loadHair = (style, sex) => { const id = (sex === 'f' ? 'hairf_' : 'hair_') + style; if (!hairFiles.has(id)) hairFiles.set(id, gltfLoader()
    .then((ld) => ld.loadAsync((import.meta.env.BASE_URL || '/') + 'figures/' + id + '.glb?v=6')).then(gl => napeTuck(gl.scene, !HAIR_FREE.has(style)))); return hairFiles.get(id); };
/** Wie weit unter dem Scheitel die Kopfbedeckung das Haar verdeckt (Meter am Modell; `tilt`: hinten tiefer). */
const HAIR_CUT = { helmet: [0.142, 0.3], beanie: [0.098, 0.22], bobble: [0.098, 0.22], cap: [0.085, 0.2], trucker: [0.078, 0.12], fisher: [0.07, 0.1] };
/** Haar unter Mütze und Helm: alles über dem Rand der Kopfbedeckung wird nicht gezeichnet – sie sitzt AUF dem Haar. */
function hairCut(mt, top, zc, cut) {
    mt.onBeforeCompile = (sh) => {
        sh.uniforms.uHairCut = { value: new THREE.Vector4(top, zc, cut[0], cut[1]) };
        sh.vertexShader = 'varying vec2 vHairYZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHairYZ = position.yz;');
        sh.fragmentShader = 'varying vec2 vHairYZ;\nuniform vec4 uHairCut;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\n if (uHairCut.x - vHairYZ.x < uHairCut.z + uHairCut.w * (uHairCut.y - vHairYZ.y)) discard;');
    };
    mt.customProgramCacheKey = () => 'haircut';
}
/**
 * Haartextur angleichen: die Frisuren des Pakets sind verschieden hell und teils farbstichig – dieselbe Haarfarbe kam je
 * Frisur anders heraus (Blond wurde orange, der Zopf fleckig schwarz, die Locken ein schwarzer Klumpen). Jede Textur wird
 * einmal zu Grau mit gleicher mittlerer Helligkeit umgerechnet (Strähnen bleiben als Hell-Dunkel), Deckkraft unverändert.
 */
function hairGrey(map) {
    const key = 'hairg' + (map.uuid || ''); if (beardTex.has(key)) return beardTex.get(key);
    const im = map.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h), a = d.data, n = a.length / 4, L = new Float32Array(n);
    let sum = 0, cnt = 0;
    for (let i = 0; i < n; i++) { const l = Math.pow((a[i * 4] * 0.3 + a[i * 4 + 1] * 0.59 + a[i * 4 + 2] * 0.11) / 255, 2.2); L[i] = l; if (a[i * 4 + 3] > 100) { sum += l; cnt++; } }
    const mean = Math.max(0.004, sum / Math.max(1, cnt));
    // große dunkle und helle Flecken herausrechnen: Helligkeit je Feld eines groben Rasters (nur deckende Punkte), geglättet
    const G = 24, gs = new Float32Array(G * G), gc = new Float32Array(G * G);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a[i * 4 + 3] > 100) { const q = Math.min(G - 1, (y * G / h) | 0) * G + Math.min(G - 1, (x * G / w) | 0); gs[q] += L[i]; gc[q]++; } }
    const gm = new Float32Array(G * G);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
        let su = 0, cn = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= G || xx >= G) continue; su += gs[yy * G + xx]; cn += gc[yy * G + xx]; }
        gm[y * G + x] = cn > 20 ? su / cn : mean;
    }
    const at = (fx, fy) => {             // Rasterwert zwischen den Feldmitten gemischt
        const x = Math.max(0, Math.min(G - 1.001, fx - 0.5)), y = Math.max(0, Math.min(G - 1.001, fy - 0.5)), x0 = x | 0, y0 = y | 0, u = x - x0, v = y - y0;
        return (gm[y0 * G + x0] * (1 - u) + gm[y0 * G + x0 + 1] * u) * (1 - v) + (gm[(y0 + 1) * G + x0] * (1 - u) + gm[(y0 + 1) * G + x0 + 1] * u) * v;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, loc = Math.max(0.002, at(x * G / w, y * G / h)), base = Math.pow(loc, 0.8) * Math.pow(mean, 0.2);
        // Mittel auf 0,42 (linear); der Kontrast der Strähnen wird gedämpft (0,6), sonst reißen sehr dunkle Texturen aus
        const v = 255 * Math.pow(Math.min(1, 0.42 * Math.pow(L[i] / base, 0.6)), 1 / 2.2);
        a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v;
    }
    cx.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 4;
    beardTex.set(key, t); return t;
}
/**
 * Augenfarbe: die Augentextur des Pakets hat eine rotbraune Iris – in der Bildaufbereitung des Spiels wirkte sie rot.
 * Farbige Bildpunkte (die Iris) bekommen die Zielfarbe bei gleicher Helligkeit, Weiß und Pupille bleiben.
 */
function eyeMap(map, col) {
    const key = 'eye' + col + (map.uuid || ''); if (beardTex.has(key)) return beardTex.get(key);
    const im = map.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h), a = d.data, cc = new THREE.Color(col), cr = Math.pow(cc.r, 1 / 2.2), cg = Math.pow(cc.g, 1 / 2.2), cb = Math.pow(cc.b, 1 / 2.2);
    const cl = Math.max(0.08, cr * 0.3 + cg * 0.59 + cb * 0.11);
    for (let i = 0; i < a.length; i += 4) {
        const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const k = sm(0.12, 0.3, mx > 0 ? (mx - mn) / mx : 0) * sm(0.04, 0.14, mx); if (k <= 0) continue;
        const l = Math.min(1.6, (r * 0.3 + g * 0.59 + b * 0.11) * 2.6 / cl * 0.5);
        a[i] = 255 * Math.min(1, r * (1 - k) + cr * l * k); a[i + 1] = 255 * Math.min(1, g * (1 - k) + cg * l * k); a[i + 2] = 255 * Math.min(1, b * (1 - k) + cb * l * k);
    }
    cx.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT;
    beardTex.set(key, t); return t;
}
/** Frisuren, für die es ein Haarmodell gibt (Id der Frisur → Datei `figures/hair_<id>.glb`). Unter Mütze und Helm wird es am Rand abgeschnitten. */
export const HAIR_MODELS = { short: 'short', short2: 'short2', fringe: 'fringe', side: 'side', bob: 'bob', bob2: 'bob2', long: 'long', pony: 'pony', braids: 'braids', curly: 'curly' };

// Bart: wird in die Hauttextur gemalt (wie `beard` in tools/make-figures.py). Das Gesicht liegt gedreht in der Textur:
// u 0,83 Augen … 0,91 Mund … 0,97 Kinn, Mitte v 0,5. Je Bart und Haarfarbe eine Textur, zwischengespeichert.
const beardTex = new Map();
const sm = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
function beardMap(map, kind, hair) {
    const key = kind + hair + map.uuid; if (beardTex.has(key)) return beardTex.get(key);
    const im = map.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    const x0 = Math.floor(w * 0.86), y0 = Math.floor(h * 0.28), rw = w - x0, rh = Math.floor(h * 0.44), d = cx.getImageData(x0, y0, rw, rh), a = d.data;
    const col = new THREE.Color(hair), k = kind === 'stubble' ? 0.5 : kind === 'mustache' ? 0.9 : 0.92;
    const cr = Math.pow(col.r, 1 / 2.2), cg = Math.pow(col.g, 1 / 2.2), cb = Math.pow(col.b, 1 / 2.2);       // Farbe wie im Bild (sRGB)
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Gesichtsmitte: NICHT einfach v = 0,5 – die Textur liegt ein Stück daneben, der Schnauzer saß deshalb schief zur Nase.
    // Gemessen wird am Mund: Schwerpunkt der roten Lippenpunkte.
    let vs = 0, vn = 0;
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        const X = (x0 + x + 0.5) / w, V = (y0 + y + 0.5) / h; if (X < 0.897 || X > 0.932 || V < 0.42 || V > 0.6) continue;       // nur der Mund – weiter außen liegen andere rote Stellen
        const i = (y * rw + x) * 4; if (a[i] > a[i + 1] * 1.38 && a[i] > 70) { vs += V; vn++; }
    }
    const vc = vn > 40 ? Math.min(0.535, Math.max(0.48, vs / vn)) : 0.5;
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        const X = (x0 + x + 0.5) / w, dy = Math.abs((y0 + y + 0.5) / h - vc), i = (y * rw + x) * 4;
        let m;
        if (kind === 'mustache') {                      // geschwungen statt Balken: außen schmaler, die Enden hängen leicht zu den Mundwinkeln
            const t = Math.min(1, dy / 0.045), top = 0.8795 + 0.0165 * Math.pow(t, 1.5), bot = 0.9035 + 0.0035 * t * t;
            m = sm(top - 0.003, top + 0.003, X) * (1 - sm(bot - 0.002, bot + 0.003, X)) * (1 - sm(0.72, 1, t));
        }
        else {
            m = sm(0.882, 0.9, X) * (1 - sm(0.985, 1.0, X)) * (1 - sm(0.085, 0.15, dy));
            if (kind === 'full') m = Math.max(m, sm(0.875, 0.895, X) * (1 - sm(0.985, 1.0, X)) * (1 - sm(0.13, 0.19, dy)) * sm(0.03, 0.06, dy + (X - 0.875) * 2));
        }
        const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, n = 0.7 + 0.6 * rnd();
        if (m <= 0 || (r > g * 1.38 && X > 0.895 && X < 0.935)) continue;                              // Lippen bleiben frei
        const al = Math.min(1, k * m * n), lum = 0.35 + 0.9 * (r * 0.3 + g * 0.59 + b * 0.11);
        a[i] = 255 * Math.min(1, r * (1 - al) + lum * cr * al); a[i + 1] = 255 * Math.min(1, g * (1 - al) + lum * cg * al); a[i + 2] = 255 * Math.min(1, b * (1 - al) + lum * cb * al);
    }
    cx.putImageData(d, x0, y0);
    const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 4;
    beardTex.set(key, t); return t;
}

/**
 * Stoppelfrisur: wird wie der Bart in die Hauttextur gemalt – Kopfhaut über der Stirn (u < 0,77), hinter den Ohren bis
 * in den Nacken weiter herunter. Die Halbkugel der Formelfigur passte nicht auf den Schädel des Modells.
 */
function scalpMap(map, hair, under = false) {
    const key = 'scalp' + hair + under + (map.uuid || ''); if (beardTex.has(key)) return beardTex.get(key);
    const im = map.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    const x0 = Math.floor(w * 0.61), y0 = Math.floor(h * 0.14), rw = Math.floor(w * 0.28), rh = Math.floor(h * 0.73), d = cx.getImageData(x0, y0, rw, rh), a = d.data;
    const col = new THREE.Color(hair), cr = Math.pow(col.r, 1 / 2.2), cg = Math.pow(col.g, 1 / 2.2), cb = Math.pow(col.b, 1 / 2.2);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        const X = (x0 + x + 0.5) / w, dy = Math.abs((y0 + y + 0.5) / h - 0.5), i = (y * rw + x) * 4;
        const lim = 0.772 + (under ? 0.122 : 0.085) * sm(0.1, 0.2, dy), m = 1 - sm(lim - (under ? 0.03 : 0.022), lim + 0.008, X); if (m <= 0) continue;
        const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, al = Math.min(1, (under ? 0.92 : 0.7) * m * (0.75 + 0.5 * rnd())), lum = 0.4 + 0.75 * (r * 0.3 + g * 0.59 + b * 0.11);
        a[i] = 255 * Math.min(1, r * (1 - al) + lum * cr * al); a[i + 1] = 255 * Math.min(1, g * (1 - al) + lum * cg * al); a[i + 2] = 255 * Math.min(1, b * (1 - al) + lum * cb * al);
    }
    cx.putImageData(d, x0, y0);
    const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 4;
    beardTex.set(key, t); return t;
}

// Schriftzug der (erfundenen) Marke: helle oder dunkle Schrift auf durchsichtigem Grund, je Text und Farbe einmal gezeichnet
const labelTex = new Map();
function labelMap(text, dark) {
    const key = text + dark; if (labelTex.has(key)) return labelTex.get(key);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const cx = c.getContext('2d');
    const T = String(text).toUpperCase(), MAXW = 380; let px = 92;
    cx.font = `italic 800 ${px}px "Helvetica Neue", Arial, sans-serif`;
    const wd = cx.measureText(T).width; if (wd > MAXW) { px = Math.floor(px * MAXW / wd); cx.font = `italic 800 ${px}px "Helvetica Neue", Arial, sans-serif`; }
    cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillStyle = dark ? '#14171c' : '#f6f4ee';
    const tw = Math.min(MAXW, wd), ms = Math.min(96, px * 1.05), x0 = 256 - (ms + 16 + tw) / 2;      // Zeichen der Marke links neben der Schrift
    drawMark(cx, text, x0, 60 - ms / 2, ms); cx.fillText(T, x0 + ms + 16, 60);
    cx.fillRect(x0 + ms + 16, 60 + px * 0.52, tw, 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; labelTex.set(key, t); return t;
}
/**
 * Aufdruck: die Dreiecke des Kleidungsstücks, die im Feld liegen, noch einmal knapp darüber – mit denselben Knochen-
 * gewichten. So folgt die Schrift jeder Bewegung und jeder Wulst. Alles in den Koordinaten des Modells in Ruhe.
 */
/*
 * FLATTERN (Dez. 2026, Wunsch des Nutzers: „dass die Sachen wirklich auch flattern").
 * Je Ecke des Oberteils ein Gewicht `aFlap`: 1 an freien Kanten (Saum, Ärmelende, offene Hemdkante), nach innen über
 * `FLAP_REACH` Meter auf 0 – der Halsausschnitt bleibt ruhig. Die Kanten werden über ALLE Netze des Oberteils gesucht
 * (Ecken nach Ort verschweißt; sonst gälte jede Materialgrenze als Kante). Der Eckpunkt-Shader schiebt die Ecken dann
 * in Wellen nach außen (nie nach innen: sonst sticht der Körper durch), zieht den Rücken nach hinten und hebt den Saum.
 * Stärke je Oberteil in `FLAP_AMP` (Meter): Hemd viel, Shell mittel, Steppjacke/Strick kaum, Rennanzug gar nicht.
 */
const FLAP_AMP = { ski_shirt: 0.05, ski_shell: 0.02, ski_tee: 0.014, ski_jacket: 0.007, ski_vest: 0.005, ski_sweater: 0.005 };
const FLAP_REACH = { ski_shirt: 0.3 };
function flapWeights(meshes) {
    if (meshes.every((n) => n.geometry.getAttribute('aFlap'))) return;
    const id = new Map(), P = [], vid = [];
    for (const n of meshes) { const p = n.geometry.getAttribute('position'), a = new Int32Array(p.count);
        for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000);
            let j = id.get(k); if (j === undefined) { j = P.length / 3; id.set(k, j); P.push(p.getX(i), p.getY(i), p.getZ(i)); } a[i] = j; }
        vid.push(a); }
    const N = P.length / 3, edge = new Map(), adj = Array.from({ length: N }, () => []);
    meshes.forEach((n, mi) => { const ix = n.geometry.index, a = vid[mi], cnt = ix ? ix.count : a.length;
        for (let i = 0; i < cnt; i += 3) for (let e = 0; e < 3; e++) { const u = a[ix ? ix.getX(i + e) : i + e], v = a[ix ? ix.getX(i + (e + 1) % 3) : i + (e + 1) % 3]; if (u === v) continue;
            const k = u < v ? u * N + v : v * N + u; edge.set(k, (edge.get(k) || 0) + 1); } });
    let top = -1e9; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]);
    const dist = new Float32Array(N).fill(1e9), q = [];
    for (const [k, c] of edge) { const u = Math.floor(k / N), v = k % N; adj[u].push(v); adj[v].push(u);
        if (c === 1) for (const w of [u, v]) if (P[w * 3 + 1] < top - 0.13 && dist[w] > 0) { dist[w] = 0; q.push(w); } }       // Kante am Hals zählt nicht
    for (let h = 0; h < q.length; h++) { const u = q[h];
        for (const v of adj[u]) { const d = dist[u] + Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - P[v * 3 + 1], P[u * 3 + 2] - P[v * 3 + 2]); if (d < dist[v] - 1e-5) { dist[v] = d; q.push(v); } } }
    let part = ''; for (let q2 = meshes[0]; q2 && !part; q2 = q2.parent) if (/^ski_/.test(q2.name)) part = q2.name.replace(/_\d+$/, '');
    const reach = FLAP_REACH[part] || 0.16;
    meshes.forEach((n, mi) => { const a = vid[mi], f = new Float32Array(a.length);
        for (let i = 0; i < a.length; i++) { const x = Math.max(0, 1 - dist[a[i]] / reach), fade = Math.min(1, Math.max(0, (top - 0.1 - P[a[i] * 3 + 1]) / 0.1)); f[i] = x * x * (3 - 2 * x) * fade; }
        n.geometry.setAttribute('aFlap', new THREE.BufferAttribute(f, 1)); });
}
function flapMaterial(mt, fu) {
    mt.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, fu);
        sh.vertexShader = 'attribute float aFlap;\nuniform float uFlapT, uFlapW, uFlapA;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            {
                vec3 fp = position * 24.0;
                float w1 = sin(fp.y * 1.7 + fp.x * 0.9 + uFlapT * 1.9), w2 = sin(fp.x * 2.3 - fp.z * 1.4 + uFlapT * 2.7 + 1.3), w3 = sin(fp.y * 3.1 + fp.z * 2.2 - uFlapT * 3.4);
                float wv = 0.5 + 0.28 * w1 + 0.16 * w2 + 0.1 * w3;                                  // 0…1: immer nach außen
                float a = aFlap * uFlapW * uFlapA;
                transformed += objectNormal * (a * (0.25 + wv));
                transformed.z -= a * 1.6 * (0.35 + 0.65 * smoothstep(0.3, -0.5, objectNormal.z)) * (0.6 + 0.4 * w2);      // Wind von vorn: der Stoff weht nach hinten
                transformed.y += a * 0.5 * (w1 + 0.4);
                transformed.x += sign(position.x) * a * 0.7 * smoothstep(-0.2, 0.6, objectNormal.z) * (0.5 + 0.5 * w3); // offene Vorderkanten klappen auf
            }`);
    };
    mt.customProgramCacheKey = () => 'flap'; mt.needsUpdate = true;
}
function decal(meshes, cx, cy, hw, hh, front, tex) {
    const pos = [], si = [], sw = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3(), tri = [];
    for (const ms of meshes) {
        const ge = ms.geometry, P = ge.attributes.position, N = ge.attributes.normal, I = ge.attributes.skinIndex, W = ge.attributes.skinWeight, ix = ge.index;
        const cnt = ix ? ix.count : P.count;
        for (let t = 0; t < cnt; t += 3) {
            let ok = true, inside = false; tri.length = 0;
            for (let k = 0; k < 3 && ok; k++) {
                const i = ix ? ix.getX(t + k) : t + k;
                v.fromBufferAttribute(P, i).applyMatrix4(ms.bindMatrix); n.fromBufferAttribute(N, i).transformDirection(ms.bindMatrix);
                if (n.z * front < 0.25) { ok = false; break; }
                const u = (v.x - cx) / (2 * hw) * front + 0.5, w = (v.y - cy) / (2 * hh) + 0.5;
                if (u > -0.6 && u < 1.6 && w > -1.5 && w < 2.5) inside = inside || (u > -0.1 && u < 1.1 && w > -0.1 && w < 1.1); else ok = false;
                tri.push(v.x + n.x * 0.0022, v.y + n.y * 0.0022, v.z + n.z * 0.0022, u, w, I.getX(i), I.getY(i), I.getZ(i), I.getW(i), W.getX(i), W.getY(i), W.getZ(i), W.getW(i));
            }
            if (!ok || !inside) continue;
            for (let k = 0; k < 3; k++) { const o = k * 13; pos.push(tri[o], tri[o + 1], tri[o + 2]); uv.push(tri[o + 3], tri[o + 4]); si.push(tri[o + 5], tri[o + 6], tri[o + 7], tri[o + 8]); sw.push(tri[o + 9], tri[o + 10], tri[o + 11], tri[o + 12]); }
        }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.computeVertexNormals();
    const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.bind(meshes[0].skeleton, new THREE.Matrix4()); mesh.frustumCulled = false;
    return mesh;
}

export const bodyModelOn = () => { try { return typeof document !== 'undefined' && localStorage.getItem('mt.figModel') !== '0'; } catch { return false; } };

const DOWN = new THREE.Vector3(0, -1, 0), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _jg = new THREE.Matrix4();
const BASE_SKIN = new THREE.Color(0xe2b594);          // Hautton der Formelfigur, zu dem die Textur ungetönt passt

/**
 * @param g     Wurzel der Spielfigur
 * @param J     Gelenke: { torso, head, legs: [{ hip, knee }], arms: [{ sh, elbow }], thigh, shin, upper, fore } (Längen der Formelfigur)
 * @param hide  Formelteile, die das Modell ersetzt
 * @param o     Outfit (Farben)
 */
export function attachBody(g, J, hide, o) {
    const ud = g.userData;
    const sex = o.sex === 'f' ? 'f' : 'm';
    load(sex).then(({ scene, clone }) => {
        const m = clone(scene); const bones = {}, order = [];
        m.traverse((n) => { if (n.isBone) { bones[n.name] = n; order.push(n); } });
        const P = (n) => new THREE.Vector3().setFromMatrixPosition(n.matrixWorld);
        m.updateMatrixWorld(true);
        // Maßstab: Rumpf (Hüfte → Schulter) wie bei der Formelfigur; Beine und Arme werden längs angepasst
        const hipM = P(bones.thigh_l).add(P(bones.thigh_r)).multiplyScalar(0.5), shM = P(bones.upperarm_l).add(P(bones.upperarm_r)).multiplyScalar(0.5);
        const S = J.trunkLen / (shM.y - hipM.y);
        m.scale.setScalar(S); m.updateMatrixWorld(true);
        const rest = new Map(order.map(b => [b, b.matrixWorld.clone()])), local = new Map(order.map(b => [b, b.matrix.clone()]));
        const rootG = order[0].parent.matrixWorld.clone();
        const side = (name, x) => { const l = bones[name + '_l'], r = bones[name + '_r']; return (P(l).x > 0) === (x > 0) ? ['_l', l] : ['_r', r]; };
        const map = new Map();
        const C = (bone, anchor, target, q, sc) => new THREE.Matrix4().makeTranslation(target.x, target.y, target.z)
            .multiply(new THREE.Matrix4().makeScale(sc.x, sc.y, sc.z)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
            .multiply(new THREE.Matrix4().makeTranslation(-anchor.x, -anchor.y, -anchor.z)).multiply(rest.get(bone));
        const limb = (bone, child, joint, len, wide = 1) => {
            const a = P(bone), d = P(child).sub(a), L = d.length();
            const k = len / L;
            map.set(bone, { j: joint, c: C(bone, a, new THREE.Vector3(), new THREE.Quaternion().setFromUnitVectors(d.normalize(), DOWN), new THREE.Vector3(wide, k, wide)) });
        };
        const I = new THREE.Quaternion(), O = new THREE.Vector3();
        hipM.copy(P(bones.thigh_l).add(P(bones.thigh_r)).multiplyScalar(0.5));
        const shX = Math.abs(P(bones.upperarm_l).x - P(bones.upperarm_r).x) / 2;
        // Statur und Passform: der Rumpf wird um die Hüftmitte breiter und tiefer, Arme und Beine dicker
        const bw = J.bw ?? 1, looseT = o.topFit === 'loose' && o.torso !== 'suit' ? 1.07 : 1, looseP = o.pantsFit === 'loose' && o.torso !== 'suit' ? 1.16 : 1;
        const legW = (0.4 + 0.6 * bw) * looseP, armW = (0.4 + 0.6 * bw) * looseT;
        map.set(bones.pelvis, { j: J.torso, c: C(bones.pelvis, hipM, new THREE.Vector3(0, 0.02, 0), I, new THREE.Vector3(bw * looseT, 1, (0.25 + 0.75 * bw) * looseT)) });
        for (const leg of J.legs) {
            const [sfx, th] = side('thigh', leg.hip.position.x);
            limb(th, bones['calf' + sfx], leg.hip, J.thigh, Math.min(legW, (0.4 + 0.6 * bw) * 1.05)); limb(bones['calf' + sfx], bones['foot' + sfx], leg.knee, J.shin, legW);
        }
        for (const arm of J.arms) {
            const [sfx, up] = side('upperarm', arm.sh.position.x);
            limb(up, bones['lowerarm' + sfx], arm.sh, J.upper, armW); limb(bones['lowerarm' + sfx], bones['hand' + sfx], arm.elbow, J.fore, armW);
        }
        // Kopf: Mitte des Schädels auf den Ursprung der Kopfgruppe (dort sitzen Helm, Brille und Frisur)
        // – gemessen an den Augen: bei der Formelfigur liegen sie bei (0, 0,005, 0,044) vor dem Ursprung
        let eyes = null; m.traverse((n) => { if (n.isMesh && /low-poly/.test(n.material.name || '')) eyes = n; });
        const hc = P(bones.head).add(new THREE.Vector3(0, 0.07 * S, 0.02 * S));
        if (eyes) { eyes.geometry.computeBoundingBox(); eyes.geometry.boundingBox.getCenter(hc).multiplyScalar(S).sub(new THREE.Vector3(0, 0.005, 0.044).divideScalar(J.headK)); }
        // unter Helm und Mütze den Schädel etwas flacher und kürzer – sonst sticht der Hinterkopf durch die Schale
        const cov = o.head && o.head !== 'none' && o.head !== 'headband';
        map.set(bones.head, { j: J.head, c: C(bones.head, hc, O, I, new THREE.Vector3(J.headK * (cov ? 0.93 : 1), J.headK * (cov ? 0.9 : 1), J.headK * (cov ? 0.83 : 1))) });
        for (const b of order) b.matrixAutoUpdate = false;

        // Farben des Outfits
        const skin = new THREE.Color(o.skin ?? 0xe2b594), tint = new THREE.Color(skin.r / BASE_SKIN.r, skin.g / BASE_SKIN.g, skin.b / BASE_SKIN.b);
        // Farbflächen des Oberteils: Rumpf, Ärmel, Passe (oberhalb der Brustlinie; `ski_cap` = ihr Stück am Oberarm)
        const vest = o.torso === 'vest', shirt = o.torso === 'shirt', tee = o.torso === 'tee', mid = o.under ?? (shirt ? 0xf4f2ec : o.panel);
        const pat = o.pattern && typeof document !== 'undefined' ? patternMap(o.pattern, o.jacket, o.panel, o.trim) : null;
        const soft = o.torso === 'sweater' || tee || shirt;            // hier liegt das Muster auch auf Bund und Kragen
        const pat2 = o.pantsPattern && typeof document !== 'undefined' ? patternMap(o.pantsPattern, o.pants, o.knee, o.pantsB ?? o.knee) : null, pantMeshes = [];
        const COL = { ski_jacket: o.jacket, ski_trim: o.panel, ski_band: o.panel, ski_pants: o.pants,
            ski_sleeve: o.sleeve ?? o.jacket, ski_yoke: o.yoke ?? o.jacket, ski_cap: o.yoke ?? o.sleeve ?? o.jacket };
        // Oberteil und Hose: das Modell trägt mehrere, je Outfit ist eines zu sehen
        // Weste: Steppweste ÜBER dem Pullover – beide Netze sind zu sehen, der Pullover in der Farbe `under`
        const top = vest ? 'ski_vest' : o.torso === 'suit' ? 'ski_suit' : shirt ? 'ski_shirt' : tee ? 'ski_tee' : o.torso === 'sweater' ? 'ski_sweater' : o.topFit === 'loose' ? 'ski_shell' : 'ski_jacket';
        const pant = o.torso === 'suit' || o.pantsFit === 'tight' ? 'ski_tights' : 'ski_pants';
        const part = (n) => { for (let q = n; q && q !== m; q = q.parent) if (/^ski_/.test(q.name)) return q.name.replace(/_\d+$/, ''); return ''; };
        const topMeshes = [], underMeshes = [];
        const hairC = new THREE.Color(o.hair ?? 0x3b2a1e), beard = o.beard && o.beard !== 'none' ? o.beard : null;
        // Augenfarbe wie bei der Formelfigur: dunkle Haut = dunkelbraun, sonst eine von vier aus Haar- und Jackenfarbe
        const eyeC = o.eyeCol ?? (skin.r * 0.3 + skin.g * 0.59 + skin.b * 0.11 < 0.45 ? 0x3a2416 : [0x5b86a8, 0x6a4a28, 0x5f8458, 0x4a3320][((o.hair ?? 0) ^ (o.jacket ?? 0)) & 3]);
        let buzz = o.hairStyle === 'buzz' && typeof document !== 'undefined';
        const under = !buzz && typeof document !== 'undefined' && !!HAIR_MODELS[o.hairStyle || 'short'];      // Kopfhaut unter der Frisur in Haarfarbe
        m.traverse((n) => {
            if (!n.isMesh) return;
            const pn = part(n);
            if (pn) { n.visible = pn === top || pn === pant || (vest && pn === 'ski_sweater') || (shirt && pn === 'ski_tee') || ((shirt || tee) && pn === 'ski_skin'); if (pn === top) topMeshes.push(n); else if (shirt && pn === 'ski_tee') underMeshes.push(n); }
            n.frustumCulled = false; n.castShadow = true;
            const mt = n.material = n.material.clone(), nm = mt.name || '';
            mt.metalness = 0;
            if (nm === 'ski_skin') { mt.color.copy(skin); mt.roughness = 0.6; mt.side = THREE.DoubleSide; }
            else if (pn === 'ski_tee' && shirt) { mt.color.set(mid); mt.roughness = 0.85; }                 // T-Shirt unter dem offenen Hemd
            else if (pn === top && (tee || shirt || pat) && COL[nm] !== undefined && !(pat && !soft && (nm === 'ski_trim' || nm === 'ski_band'))) {
                // T-Shirt, Hemd, Strick: einfarbig bzw. mit Muster, das von vorn auf Rumpf und Ärmeln liegt
                if (pat) { mt.map = pat; mt.color.setScalar(1.25); mt.emissive.setScalar(0.1); mt.emissiveMap = pat; mt.roughness = o.pattern === 'knit' ? 0.95 : 0.7; }
                else { mt.color.set(o.jacket); mt.roughness = 0.8; }
                if (shirt || tee) mt.side = THREE.DoubleSide;                                                      // offen: man sieht die Innenseite
            } else if (pat2 && pn === pant) { mt.map = pat2; mt.color.setScalar(1.25); mt.emissive.setScalar(0.08); mt.emissiveMap = pat2; mt.roughness = 0.82; pantMeshes.push(n); }
            else if (COL[nm] !== undefined) { mt.color.set(vest && pn === 'ski_sweater' ? mid : COL[nm]); mt.roughness = nm === 'ski_pants' || (vest && pn === 'ski_sweater') ? 0.82 : 0.62; }
            else if (/eyebrow|eyelash/.test(nm)) mt.color.set(o.hair ?? 0x3b2a1e).multiplyScalar(1.4);
            else if (mt.map && !/eye|teeth|low-poly/.test(nm)) { if (beard) { try { mt.map = beardMap(mt.map, beard, hairC.getHex()); } catch { /* Textur nicht lesbar: ohne Bart */ } }
                if (buzz || under) { try { mt.map = scalpMap(mt.map, hairC.getHex(), !buzz); } catch { /* Textur nicht lesbar: Formelhaare bleiben */ buzz = false; } }
                mt.color.copy(tint).multiplyScalar(1.45); mt.emissive.copy(tint).multiplyScalar(0.16); mt.emissiveMap = mt.map; mt.roughness = 0.62; }
            else if (mt.map) {
                if (/low-poly/.test(nm) && typeof document !== 'undefined') { try { mt.map = eyeMap(mt.map, eyeC); } catch { /* Textur nicht lesbar: Augen bleiben braun */ } }
                mt.color.setScalar(1.4); mt.emissive.setScalar(0.15); mt.emissiveMap = mt.map; mt.roughness = 0.25; }
        });
        if (pantMeshes.length) { let y0 = 1e9; for (const n of pantMeshes) { n.geometry.computeBoundingBox(); y0 = Math.min(y0, n.geometry.boundingBox.min.y); } for (const n of pantMeshes) frontUV(n.geometry, y0); }
        if (pat && topMeshes.length) {              // Muster von vorn auflegen – über ALLE Netze des Oberteils mit demselben Maß
            let y0 = 1e9, y1 = -1e9; for (const n of topMeshes) { n.geometry.computeBoundingBox(); y0 = Math.min(y0, n.geometry.boundingBox.min.y); y1 = Math.max(y1, n.geometry.boundingBox.max.y); }
            for (const n of topMeshes) frontUV(n.geometry, y0);
            if (o.pattern === 'knit') { pat.repeat.set(UV_M / 0.5, UV_M / (y1 - y0)); pat.offset.set(0.5 - 0.5 * UV_M / 0.5, 0); }
        }
        // Stoff im Fahrtwind: Saum, Ärmelenden und offene Kanten flattern wirklich (Ecken wandern im Shader)
        const amp = FLAP_AMP[top] ?? 0;
        if (amp > 0 && topMeshes.length) {
            flapWeights(topMeshes);
            const fu = { uFlapT: { value: 0 }, uFlapW: { value: 0.08 }, uFlapA: { value: amp / S } };
            for (const n of topMeshes) flapMaterial(n.material, fu);
            if (underMeshes.length) { flapWeights(underMeshes); const f2 = { uFlapT: fu.uFlapT, uFlapW: fu.uFlapW, uFlapA: { value: FLAP_AMP.ski_tee * 0.6 / S } }; for (const n of underMeshes) flapMaterial(n.material, f2); }
            const sw = ud.setWind; let ph = 0, last = null;
            ud.setWind = (v, t, d) => { sw(v, t, d); const k = Math.max(0, Math.min(1, v)), dt = last === null ? 0 : Math.max(0, Math.min(0.05, t - last)); last = t;
                ph += dt * (5 + 13 * k); fu.uFlapT.value = ph;
                fu.uFlapW.value = (0.1 + 0.9 * k) * (0.75 + 0.25 * Math.sin(t * 1.9) * Math.sin(t * 0.73 + 1.1)); };
        }
        // Markenschriftzug auf Brust und Rücken (erfundene Marken: eigenes Zeichen + Schrift)
        if (o.brand && topMeshes.length && o.gear !== 'hockey' && !shirt && !(o.pattern && soft)) {
            const jc = new THREE.Color(o.jacket), dark = jc.r * 0.3 + jc.g * 0.59 + jc.b * 0.11 > 0.36, tex = labelMap(o.brand, dark), y0 = shM.y;      // shM stammt aus dem ungestreckten Modell
            for (const d of [decal(topMeshes, 0.066, y0 - 0.105, 0.052, 0.013, 1, tex), decal(topMeshes, 0, y0 - 0.1, 0.13, 0.0325, -1, tex)]) if (d) { d.castShadow = false; m.add(d); }
        }
        // Frisur als Modell – auch unter Helm und Mütze: dort wird sie am Rand der Kopfbedeckung abgeschnitten (`hairCut`)
        const hairId = HAIR_MODELS[o.hairStyle || 'short'], cut = HAIR_CUT[o.hatStyle === 'fisher' ? 'fisher' : o.head];
        if (hairId) loadHair(hairId, sex).then((src) => {
            const h = src.clone(true);
            h.traverse((n) => { if (n.isMesh) { const mt = n.material = n.material.clone(); let kc = 1.7; if (mt.map && typeof document !== 'undefined') { try { mt.map = hairGrey(mt.map); kc = 2.1; } catch { /* Textur nicht lesbar: bleibt, wie sie ist */ } }
                mt.color.copy(hairC).multiplyScalar(kc).addScalar(0.02); mt.emissive.copy(hairC).multiplyScalar(0.12); mt.emissiveMap = mt.map; mt.metalness = 0; mt.roughness = 0.55; if (cut) hairCut(mt, n.userData.top, n.userData.zc, cut); n.castShadow = !cut; n.frustumCulled = false; } });
            h.matrixAutoUpdate = false; h.matrix.copy(rest.get(bones.head)).invert().multiply(new THREE.Matrix4().makeScale(S, S, S));
            bones.head.add(h); for (const f of J.hairForm || []) f.visible = false;
        }).catch(() => { /* Haarmodell fehlt: die Formelhaare bleiben */ });
        for (const h of hide) h.visible = false;
        if (buzz) for (const f of J.hairForm || []) f.visible = false;                              // Stoppeln sind in die Kopfhaut gemalt
        let tongue = null;
        // Zähne: sichtbar, sobald der Mund aufgeht (Morph-Ziel 3); die Zunge bleibt weg
        m.traverse((n) => { if (n.isMesh && /teeth|tongue/i.test(n.name + ' ' + (n.material.name || ''))) n.visible = !!n.userData.face;
            if (n.isMesh && n.userData.mouth && bones.head) { const w = new THREE.Mesh(MOUTH_GEO, MOUTH_MAT); w.matrixAutoUpdate = false;
                w.matrix.copy(rest.get(bones.head)).invert().multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(new THREE.Matrix4().makeTranslation(0, n.userData.mouth.y - 0.008, n.userData.mouth.z - 0.021)); bones.head.add(w);
                const tg = new THREE.Mesh(TONGUE_GEO, TONGUE_MAT); tg.matrixAutoUpdate = false; tg.userData.base = w.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.002, -0.008)); tg.matrix.copy(tg.userData.base); bones.head.add(tg); tongue = tg; } });
        // Schultern auf das Maß des MODELLS (Abstand seiner Schultergelenke, mit Statur und Passform): die Formelfigur ist
        // dort gut drei Zentimeter je Seite breiter – so hinausgeschoben wirkten die Schultern wie Polster.
        for (const arm of J.arms) arm.sh.position.x = Math.sign(arm.sh.position.x) * shX * bw * looseT;
        g.add(m);

        const G = new Map();
        ud.syncBody = () => {
            g.updateWorldMatrix(false, true); _inv.copy(g.matrixWorld).invert();
            for (const b of order) {
                const e = map.get(b), par = b.parent.isBone ? G.get(b.parent) : rootG;
                let gm = G.get(b); if (!gm) { gm = new THREE.Matrix4(); G.set(b, gm); }
                if (e) { _jg.multiplyMatrices(_inv, e.j.matrixWorld); gm.multiplyMatrices(_jg, e.c); b.matrix.copy(_m.copy(par).invert()).multiply(gm); }
                else { gm.multiplyMatrices(par, local.get(b)); }
                b.matrixWorldNeedsUpdate = true;
            }
        };
        // Mimik: `ud.face(t, { smile, ouch })` je Bild – Lächeln und Autsch laufen weich nach, geblinzelt wird von selbst
        const faceM = []; m.traverse((n) => { if (n.isMesh && n.userData.face && n.morphTargetInfluences) faceM.push(n); });
        const fc = { smile: 0.55, ouch: 0, open: 0, next: 1.5 + Math.random() * 3, t0: -1, last: null };
        const faceSet = (a, b, c, d = 0) => { for (const n of faceM) { const q = n.morphTargetInfluences; q[0] = a; q[1] = b; q[2] = c; if (q.length > 3) q[3] = d; }
            if (tongue) tongue.matrix.copy(tongue.userData.base).multiply(_m.makeTranslation(0, -JAW * d * 0.6, -JAW * d * 0.3)); };
        faceSet(fc.smile, 0, 0, 0); ud.faceRaw = faceSet;
        ud.face = (t, f = {}) => {
            const dt = fc.last === null ? 0 : Math.max(0, Math.min(0.1, t - fc.last)); fc.last = t;
            const k = 1 - Math.exp(-dt * 7), ou = Math.max(0, Math.min(1, f.ouch ?? 0)), smT = Math.max(0, Math.min(1.15, f.smile ?? 0.5)) * (1 - ou);
            // der Mund geht mit dem Lachen auf (ab gut der Hälfte), beim Autsch zum Schrei
            const opT = Math.max(0, Math.min(1, f.open ?? Math.max(sm(0.55, 1.05, smT), ou * 0.85)));
            fc.smile += (smT - fc.smile) * k; fc.ouch += (ou - fc.ouch) * (1 - Math.exp(-dt * 14)); fc.open += (opT - fc.open) * (1 - Math.exp(-dt * 9));
            if (fc.t0 < 0 && t > fc.next) fc.t0 = t;
            let bl = 0; if (fc.t0 >= 0) { const q = (t - fc.t0) / 0.16; if (q >= 1) { fc.t0 = -1; fc.next = t + 1.6 + Math.random() * 3.6; } else bl = Math.sin(q * Math.PI); }
            faceSet(fc.smile, fc.ouch, bl * (1 - fc.ouch * 0.7), fc.open);
        };
        ud.bodyModel = m; ud.syncBody();
        if (typeof window !== 'undefined') window.__mtSkierModel = true;
    }).catch((e) => { console.warn('[Figur] Körpermodell fehlt', e); });
}
