// ============================================================
// 3D-GEBÄUDE & LIFT-ANLAGEN (Three.js)
// Chalet-Stil: Steinsockel, Holzwände, verschneite Giebeldächer,
// warm leuchtende Fenster. Lifte mit Stützen, Seil & Gondeln.
// Alle Höhen in WELT-Einheiten des 3D-Terrains (y = height * hScale).
// ============================================================
import * as THREE from 'three';
import { surface } from './Surface3D.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ===== SEILKURVE ALS TABELLE =====
// Die Fahrzeuge aller Bahnen lasen ihren Ort je Bild aus der Catmull-Rom-Kurve – jedes `getPoint` legte neue
// Vektoren an (rund 7 MB Abfall pro Sekunde bei 14 Bahnen). Jetzt wird die Kurve einmal in 1024 Punkte
// gerastert (`curve._lut`) und dazwischen gerade gemittelt; das Ergebnis landet in `out` (nicht speichern).
const LUT_N = 1024, _cvP = new THREE.Vector3();
function curvePt(curve, t, out) {
    let L = curve._lut;
    if (!L) {
        L = curve._lut = new Float32Array((LUT_N + 1) * 3);
        const v = new THREE.Vector3();
        for (let i = 0; i <= LUT_N; i++) { curve.getPoint(i / LUT_N, v); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; }
    }
    const f = Math.max(0, Math.min(1, t)) * LUT_N, i = Math.min(LUT_N - 1, Math.floor(f)), k = f - i, j = i * 3;
    return out.set(L[j] + (L[j + 3] - L[j]) * k, L[j + 1] + (L[j + 4] - L[j + 1]) * k, L[j + 2] + (L[j + 5] - L[j + 2]) * k);
}

// ===== WIND FÜR DIE ANLAGEN =====
// Scene3D meldet Böenstärke und Richtung hierher; alle hängenden Kabinen
// lesen sie und pendeln entsprechend aus. Über eine Modulvariable statt über
// jede einzelne Signatur, weil sonst jede Anlage einen neuen Parameter
// bräuchte.
let _windGust = 0, _windDir = 0;
export function setWindGust(f = 0, dir = 0) { _windGust = f; _windDir = dir; }
/**
 * Querkraft des Windes auf eine Kabine, die entlang `yaw` fährt.
 * 0 = Wind kommt von vorn/hinten, ±1 = voll von der Seite.
 */
function windCross(yaw) { return Math.sin(_windDir - yaw) * _windGust; }

let _levelCountry = 'Österreich';
/** Setzt das Land des laufenden Levels — bestimmt alle Landesflaggen. */
export function setLevelCountry(country) { if (country) _levelCountry = String(country); }
export function getLevelCountry() { return _levelCountry; }


// wiederverwendbare Materialien (Performance)
export const MATS = {
    stone: new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.85 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x5a3826, roughness: 0.8 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf3f7ff, roughness: 0.6 }),
    winGlow: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffab40, emissiveIntensity: 0.8, roughness: 0.4 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x86c5e8, roughness: 0.25, metalness: 0.3 }),
    // Echtes Metall: hohe Metalness, niedrige Rauheit. Erst zusammen mit
    // scene.environment entstehen daraus sichtbare Spiegelungen an Stützen,
    // Seilen, Klemmen und Geländern.
    metal: new THREE.MeshStandardMaterial({ color: 0xc2ccd7, roughness: 0.34, metalness: 0.55, envMapIntensity: 0.6 }),
    // Kabinenlack: metallisch, aber matt — sieht nach Betriebsjahren aus
    cabinR: new THREE.MeshStandardMaterial({ color: 0xe04242, roughness: 0.42, metalness: 0.42, envMapIntensity: 0.55 }),
    cabinB: new THREE.MeshStandardMaterial({ color: 0x3494db, roughness: 0.42, metalness: 0.42, envMapIntensity: 0.55 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.95 })
};
const M = MATS;
surface(M.stone, 'stone'); surface(M.wood, 'planks'); surface(M.woodDark, 'planks'); surface(M.roof, 'roof'); surface(M.concrete, 'concrete');

/**
 * ===== NACHTBELEUCHTUNG VON ANLAGEN =====
 *
 * Zwei Effekte, die erst in der Dämmerung sichtbar werden:
 *  - Kabinen glimmen von innen (warmes Licht durch die Scheiben)
 *  - auf jedem ZWEITEN Mast blinkt ein kleines rotes Hindernisfeuer
 *
 * Beides wird über `group.userData.setNight(dark, t)` gesteuert; `dark` läuft
 * von 0 (heller Tag) bis 1 (Nacht). Die Szene ruft das je Frame auf.
 */
function attachNightLights(group, opts) {
    const beacons = opts.beacons || [];           // rote Blinklichter
    // FENSTER werden ausdrücklich markiert (material.userData.isWindow).
    // Nur sie leuchten nachts — der Wagenkasten bleibt dunkel, sonst glüht
    // die ganze Kabine wie eine Laterne.
    const windows = [];
    group.traverse(o => {
        const m = o.material;
        if (m && !Array.isArray(m) && m.userData && m.userData.isWindow) windows.push(m);
    });
    group.userData.setNight = (dark, t) => {
        const d = Math.max(0, Math.min(1, dark));
        for (const m of windows) {
            if (!m.emissive) continue;
            m.emissive.setRGB(1.0, 0.74, 0.40);   // warmes Glühlampenlicht
            m.emissiveIntensity = d * 0.42;       // nur ein leises Glimmen
            m.opacity = 0.55 + d * 0.18;          // nachts leicht dichter
        }
        // Blinken: kurzer Puls, alle ~1.6 s, Masten leicht versetzt
        for (const b of beacons) {
            const ph = (t * 0.62 + b.off) % 1;
            const on = ph < 0.14;
            b.mat.emissiveIntensity = (on ? 2.4 : 0.05) * (0.25 + d * 0.75);
            b.mat.opacity = 0.35 + (on ? 0.6 : 0.0) * (0.3 + d * 0.7);
        }
    };
    group.userData.setNight(0, 0);
}

// Stützen aller Bahnen teilen sich diese Materialien (Stahl, Rollen und Markierung kommen aus dem Design des Gebiets)
const MAST_MATS = {
    steel: null, dark: null,
    conc: new THREE.MeshStandardMaterial({ color: 0x9a9a94, roughness: 0.95 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd4362c, roughness: 0.6 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.6 }),
    deck: new THREE.MeshStandardMaterial({ color: 0x565d66, roughness: 0.8, metalness: 0.3 }),      // Gitterrost
};

// ===== BAHN-DESIGN JE GEBIET =====
// Jedes Gebiet hat seine eigene Bauart: Metall der Stützen (verzinkt, gebürsteter Edelstahl, Lack, wetterfester Stahl …),
// Form des Mastes (`n` = Kanten: 14 rund, 8/6 gekantet, 4 Kastenprofil), Stationsdach, Tragwerk, Geländer, Markierung.
// Je Eintrag [Farbe, Rauheit, Metallanteil, Muster aus Surface3D, Stärke der Spiegelung].
// Ein neues Level hier eintragen, sonst gilt `_default`.
const LIFT_LOOKS = {
    _default:      { n: 14, steel: [0xb4bcc4, 0.42, 0.75, 'galv', 0.7], dark: [0x2c3138, 0.5, 0.6, 'paint', 0.4], shell: [0xe6eaee, 0.4, 0.35, 'paint', 0.5], frame: [0xb4bcc4, 0.4, 0.75, 'galv', 0.7], panel: [0xdfe4ea, 0.5, 0.2, 'paint', 0.4], rail: [0x8d97a2, 0.35, 0.85, 'brushed', 0.7], mark: 0xd4362c },
    // Schwarzwald: Nostalgie – moosgrün lackiert, Kupferdach mit Patina, cremefarbene Paneele
    mittelgebirge: { n: 14, tint: 0xd9a441, steel: [0x3f5d49, 0.46, 0.3, 'paint', 0.45], dark: [0x23302a, 0.5, 0.5, 'paint', 0.4], shell: [0x6fa890, 0.62, 0.45, 'corten', 0.35], frame: [0x34503f, 0.46, 0.3, 'paint', 0.45], panel: [0xece4cf, 0.55, 0.1, 'paint', 0.3], rail: [0x2b3a31, 0.45, 0.5, 'paint', 0.4], mark: 0xf1ead8, band: 0xf1ead8 },
    // Alpenvorland: klassisch feuerverzinkt mit Zinkblumen
    vorland:       { n: 14, steel: [0xb7bfc7, 0.40, 0.8, 'galv', 0.75], dark: [0x2c3138, 0.5, 0.6, 'paint', 0.4], shell: [0xe9edf1, 0.38, 0.3, 'paint', 0.5], frame: [0xb7bfc7, 0.4, 0.8, 'galv', 0.75], panel: [0xdfe4ea, 0.5, 0.2, 'paint', 0.4], rail: [0x9aa4ae, 0.35, 0.85, 'brushed', 0.7], mark: 0x2f7fd0 },
    // Wallis: gebürsteter Edelstahl, Aluminiumdach, rote Markierung
    schweiz:       { n: 14, steel: [0xcfd5da, 0.26, 0.95, 'brushed', 1.0], dark: [0x3a4048, 0.35, 0.8, 'brushed', 0.7], shell: [0xd3d9df, 0.30, 0.9, 'brushed', 0.9], frame: [0xcfd5da, 0.26, 0.95, 'brushed', 1.0], panel: [0xf2f4f6, 0.4, 0.15, 'paint', 0.4], rail: [0xd6dbe0, 0.22, 0.95, 'brushed', 1.0], mark: 0xd81e2c, band: 0xd81e2c },
    // Savoyen: weiß lackierte Sechskantmasten, marineblaues Dach
    frankreich:    { n: 6, steel: [0xeef1f4, 0.34, 0.25, 'paint', 0.55], dark: [0x1c2c4a, 0.45, 0.5, 'paint', 0.4], shell: [0x1f3f77, 0.32, 0.45, 'paint', 0.6], frame: [0xeef1f4, 0.34, 0.25, 'paint', 0.55], panel: [0xf4f5f7, 0.45, 0.1, 'paint', 0.35], rail: [0xc5ccd4, 0.3, 0.9, 'brushed', 0.8], mark: 0x1f4fa8, band: 0xd81e2c },
    // Tirol: verzinkt, dunkles Zinkblechdach
    alpen:         { n: 14, tint: 0xf59a1c, steel: [0xa9b2ba, 0.44, 0.78, 'galv', 0.7], dark: [0x262b32, 0.5, 0.6, 'paint', 0.4], shell: [0x49525c, 0.36, 0.8, 'brushed', 0.6], frame: [0xa9b2ba, 0.44, 0.78, 'galv', 0.7], panel: [0xdfe4ea, 0.5, 0.2, 'paint', 0.4], rail: [0x8d97a2, 0.35, 0.85, 'brushed', 0.7], mark: 0xd4362c },
    // Dolomiten: anthrazit pulverbeschichtet, achtkantig, helles Dach
    italien:       { n: 8, tint: 0x59636e, steel: [0x363c45, 0.40, 0.55, 'paint', 0.6], dark: [0x1d2127, 0.45, 0.6, 'paint', 0.45], shell: [0xf1f2f4, 0.34, 0.3, 'paint', 0.55], frame: [0x363c45, 0.4, 0.55, 'paint', 0.6], panel: [0xeceae4, 0.5, 0.1, 'paint', 0.35], rail: [0xb9c1c9, 0.28, 0.9, 'brushed', 0.85], mark: 0x1e9a5a, band: 0xd62f2f },
    // Norwegen: wetterfester Stahl als Kastenprofil, schwarzes Dach
    norwegen:      { n: 4, tint: 0x4b5563, steel: [0x9a5632, 0.78, 0.4, 'corten', 0.25], dark: [0x1f2226, 0.55, 0.5, 'paint', 0.35], shell: [0x24282d, 0.42, 0.6, 'brushed', 0.5], frame: [0x8f4f2e, 0.78, 0.4, 'corten', 0.25], panel: [0x2c3035, 0.55, 0.3, 'paint', 0.35], rail: [0x30353b, 0.4, 0.7, 'brushed', 0.5], mark: 0xf4f5f7 },
    // Rocky Mountains: mattschwarz, achtkantig, Dach aus rostigem Stahl, orange Markierung
    rockies:       { n: 8, tint: 0xe06a1c, steel: [0x22262c, 0.48, 0.6, 'paint', 0.5], dark: [0x14171b, 0.5, 0.6, 'paint', 0.4], shell: [0x8a4d2c, 0.75, 0.4, 'corten', 0.25], frame: [0x22262c, 0.48, 0.6, 'paint', 0.5], panel: [0x3a3f46, 0.55, 0.3, 'paint', 0.35], rail: [0x565d66, 0.38, 0.8, 'brushed', 0.6], mark: 0xe06a1c, band: 0xe06a1c },
    // Kanada: tannengrün lackiert, verzinktes Dach
    kanada:        { n: 14, tint: 0x9fb7c9, steel: [0x1f4a36, 0.42, 0.35, 'paint', 0.5], dark: [0x15241c, 0.5, 0.5, 'paint', 0.4], shell: [0xb7bfc7, 0.42, 0.8, 'galv', 0.7], frame: [0x1f4a36, 0.42, 0.35, 'paint', 0.5], panel: [0xeef1f5, 0.5, 0.1, 'paint', 0.35], rail: [0x9aa4ae, 0.35, 0.85, 'brushed', 0.7], mark: 0xc8102e, band: 0xf4f5f7 },
    // Anden: verwittert verzinkt, sechskantig, terrakottafarbenes Dach, türkise Markierung
    anden:         { n: 6, tint: 0x2fb3a8, steel: [0x9aa3a8, 0.56, 0.7, 'galv', 0.55], dark: [0x2c3138, 0.55, 0.5, 'paint', 0.35], shell: [0xb5532f, 0.5, 0.25, 'paint', 0.4], frame: [0x9aa3a8, 0.56, 0.7, 'galv', 0.55], panel: [0xf1ead8, 0.55, 0.1, 'paint', 0.3], rail: [0x0e8f8a, 0.42, 0.4, 'paint', 0.45], mark: 0x0e8f8a, band: 0xf2a900 },
    // Japan: hochglänzend weiß, zinnoberrotes Dach, Edelstahl-Geländer
    japan:         { n: 14, tint: 0xd94a5a, steel: [0xf3f5f7, 0.24, 0.3, 'paint', 0.7], dark: [0x2a2d33, 0.4, 0.7, 'brushed', 0.5], shell: [0xc8321f, 0.26, 0.4, 'paint', 0.7], frame: [0xf3f5f7, 0.24, 0.3, 'paint', 0.7], panel: [0xf4f5f7, 0.4, 0.1, 'paint', 0.4], rail: [0xd6dbe0, 0.22, 0.95, 'brushed', 1.0], mark: 0xd4213a, band: 0xd4213a },
};
// Spiegelung: die Szene reicht ihre Umgebungskarte herein (`setLiftEnv`); `shine` hängt sie an ein Material.
let LIFT_ENV = null;
const SHINY = new Set();
let LIFT_DAY = 1;
export const shine = (m, k = 0.5) => { m.userData.env = k; SHINY.add(m); if (LIFT_ENV) { m.envMap = LIFT_ENV; m.envMapIntensity = k * LIFT_DAY; m.needsUpdate = true; } return m; };
export function setLiftEnv(tex) { LIFT_ENV = tex; for (const m of SHINY) { m.envMap = tex; m.envMapIntensity = m.userData.env * LIFT_DAY; m.needsUpdate = true; } }
/** Helligkeit der Spiegelung (1 = Tag): die Umgebungskarte zeigt einen Taghimmel, nachts muss sie gedimmt werden. */
export function setLiftDay(k) { if (Math.abs(k - LIFT_DAY) < 0.01) return; LIFT_DAY = k; for (const m of SHINY) if (m.envMap) m.envMapIntensity = m.userData.env * k; }
const lookMat = ([color, roughness, metalness, kind, env], extra = {}) =>
    shine(surface(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), kind), env);
// Materialien des laufenden Designs: `shell` Stationsdach, `frame` Tragwerk der Station und Sesselrahmen, `band` Zierring am Mast,
// `panel` Paneele, `rail` Geländer
const LIFT = { n: 14, shell: null, frame: null, frameMove: null, band: null, panel: null, rail: null, bubble: null };
/** Stellt das Bahn-Design eines Gebiets ein (vor dem Bau der ersten Bahn aufrufen). */
export function setLiftLook(levelId) {
    const L = LIFT_LOOKS[levelId] || LIFT_LOOKS._default;
    for (const m of [MAST_MATS.steel, MAST_MATS.dark, LIFT.panel, LIFT.rail, LIFT.shell, LIFT.frame, LIFT.band]) if (m) { SHINY.delete(m); m.dispose(); }
    MAST_MATS.steel = lookMat(L.steel); MAST_MATS.dark = lookMat(L.dark);
    MAST_MATS.red.color.setHex(L.mark);
    LIFT.panel = lookMat(L.panel); LIFT.rail = lookMat(L.rail);
    LIFT.shell = lookMat(L.shell, { side: THREE.DoubleSide }); LIFT.frame = lookMat(L.frame);
    // Sesselrahmen fahren: das Muster aus dem Weltpunkt (Surface3D) zöge über das fahrende Teil – deshalb ohne Muster
    if (LIFT.frameMove) { SHINY.delete(LIFT.frameMove); LIFT.frameMove.dispose(); }
    LIFT.frameMove = shine(new THREE.MeshStandardMaterial({ color: L.frame[0], roughness: L.frame[1], metalness: L.frame[2] }), L.frame[4]);
    LIFT.band = L.band != null ? lookMat([L.band, 0.4, 0.3, 'paint', 0.5]) : null;
    LIFT.n = L.n;
    // Haube der Sessel: getöntes Glas, Tönung je Gebiet (`tint`)
    if (LIFT.bubble) { SHINY.delete(LIFT.bubble); LIFT.bubble.dispose(); }
    LIFT.bubble = shine(new THREE.MeshStandardMaterial({ color: L.tint ?? 0x6aa9cf, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.36,
        side: THREE.DoubleSide, depthWrite: false }), 1.0);
}
setLiftLook(null);
const ROPE_MAT = shine(new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.38, metalness: 0.85 }), 0.6);      // Stahlseil

/**
 * Höchster Boden im Abschnitt t0…t1 einer Trasse. `ys` sind die Höhen entlang der Linie; trägt das Feld `hi`
 * (Höchstwert quer über die Breite der Fahrspur, dicht abgetastet), zählt dieses. Daran richtet sich jede
 * Seilhöhe aus – ein einzelner Messpunkt alle paar Meter übersah Kuppen, und die Kabinen tauchten ein.
 */
function trackGroundMax(ys, t0, t1, fallback) {
    const arr = ys && ys.length ? (ys.hi || ys) : null;
    if (!arr) return fallback;
    const n = arr.length - 1;
    const i0 = Math.max(0, Math.floor(Math.min(t0, t1) * n)), i1 = Math.min(n, Math.ceil(Math.max(t0, t1) * n));
    let m = -Infinity;
    for (let i = i0; i <= i1; i++) if (arr[i] > m) m = arr[i];
    return m;
}

/** Kleines rotes Hindernisfeuer auf einem Mastkopf. */
function makeBeacon(x, y, z, off) {
    const mat = new THREE.MeshStandardMaterial({
        color: 0xff2a2a, emissive: 0xff2020, emissiveIntensity: 0.05,
        transparent: true, opacity: 0.35, roughness: 0.4
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), mat);
    mesh.position.set(x, y, z);
    return { mesh, mat, off };
}


// Kaminrauch: kleines Partikelsystem, das an einer lokalen Position aufsteigt.
function makeChimneySmoke(x, y, z) {
    const N = 26;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd7dbe0, size: 0.22, transparent: true, opacity: 0.42, depthWrite: false }));
    const update = (t) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
            let ph = ((i / p.count) + t * 0.28) % 1;
            p.setX(i, x + Math.sin(t * 1.5 + i) * 0.28 * ph);
            p.setY(i, y + ph * 2.2);
            p.setZ(i, z + Math.cos(t * 1.1 + i * 0.7) * 0.2 * ph);
        }
        p.needsUpdate = true;
    };
    return { pts, update };
}

const DRESS = {
    plaster: new THREE.MeshStandardMaterial({ color: 0xf1ebdf, roughness: 0.9 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.8 }),
    shutter: new THREE.MeshStandardMaterial({ color: 0x2f5d43, roughness: 0.85 }),
    beam: new THREE.MeshStandardMaterial({ color: 0x3f2c1e, roughness: 0.9 }),
};
surface(DRESS.plaster, 'plaster');
/**
 * Fassaden-Ausstattung für Hütten, Hotels und Gasthäuser, die sonst nur vorn gestaltet sind: Seiten und Rückwand
 * bekommen ein verputztes Erdgeschoss, Eckbalken und Fenster mit Rahmen, Läden und verschneitem Sims.
 * w, d = Grundfläche des Baukörpers, y0 = Unterkante, h = Höhe; rows = Fensterhöhen (Mitte) je Geschoss.
 */
function dressHouse(g, w, d, y0, h, opt = {}) {
    const rows = opt.rows || [y0 + h * 0.5], hg = opt.plasterH ?? Math.min(h * 0.46, 1.15);
    const box = (mat, bw, bh, bd, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); g.add(m); return m; };
    if (opt.plaster !== false) {
        for (const sx of [-1, 1]) box(DRESS.plaster, 0.05, hg, d + 0.04, sx * (w / 2 + 0.005), y0 + hg / 2, 0);
        box(DRESS.plaster, w + 0.06, hg, 0.05, 0, y0 + hg / 2, -d / 2 - 0.005);
        box(DRESS.beam, w + 0.1, 0.07, 0.07, 0, y0 + hg, -d / 2 - 0.01);
        for (const sx of [-1, 1]) box(DRESS.beam, 0.07, 0.07, d + 0.08, sx * (w / 2 + 0.01), y0 + hg, 0);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(DRESS.beam, 0.1, h, 0.1, sx * (w / 2 + 0.005), y0 + h / 2, sz * (d / 2 + 0.005));
    const ww = opt.ww ?? 0.42, wh = opt.wh ?? 0.5;
    const win = (x, y, z, side) => {
        // side: 'x+' | 'x-' | 'z-'  → Fenster zeigt nach außen
        const along = side === 'z-' ? 'x' : 'z', out = side === 'x+' ? 1 : -1;
        const mk = (mat, a, bh, t, off, dy = 0, da = 0) => (along === 'x'
            ? box(mat, a, bh, t, x + da, y + dy, z - off)
            : box(mat, t, bh, a, x + out * off, y + dy, z + da));
        mk(DRESS.frame, ww + 0.1, wh + 0.1, 0.04, 0.03);
        mk(M.winGlow, ww, wh, 0.04, 0.045);
        mk(DRESS.frame, 0.03, wh, 0.04, 0.05);
        for (const sd of [-1, 1]) mk(DRESS.shutter, ww * 0.46, wh + 0.06, 0.035, 0.04, 0, sd * (ww * 0.75 + 0.05));
        mk(M.snow, ww + 0.16, 0.05, 0.1, 0.07, -wh / 2 - 0.06);
    };
    const nSide = opt.nSide ?? Math.max(1, Math.round(d / 1.3)), nBack = opt.nBack ?? Math.max(2, Math.round(w / 1.3));
    for (const y of rows) {
        for (let k = 0; k < nSide; k++) {
            const z = ((k + 0.5) / nSide - 0.5) * d * 0.82;
            win(w / 2, y, z, 'x+'); win(-w / 2, y, z, 'x-');
        }
        if (opt.back !== false) for (let k = 0; k < nBack; k++) win(((k + 0.5) / nBack - 0.5) * w * 0.84, y, -d / 2, 'z-');
    }
}

function addWindows(group, w, d, h, y0) {
    // vier Fenster vorne + hinten, warm leuchtend
    const wg = new THREE.PlaneGeometry(0.5, 0.6);
    for (const sign of [1, -1]) {
        for (let i = -1; i <= 1; i++) {
            if (i === 0 && w < 2.2) continue;
            const m = new THREE.Mesh(wg, M.winGlow);
            m.position.set(i * w * 0.28, y0 + h * 0.5, sign * (d / 2 + 0.01));
            if (sign < 0) m.rotation.y = Math.PI;
            group.add(m);
        }
    }
}

/**
 * Chalet / Hütte: Steinsockel + Holzkörper + verschneites Giebeldach.
 * size: {w, d} Grundfläche, floors: Stockwerke
 */
export function makeChalet(size = { w: 2.4, d: 2 }, floors = 1) {
    const g = new THREE.Group();
    const { w, d } = size;
    const bodyH = 1.1 * floors;

    // Steinsockel
    const sock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.35, d + 0.1), M.stone);
    sock.position.y = 0.175; sock.castShadow = sock.receiveShadow = true;
    g.add(sock);

    // Holzkörper
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), M.wood);
    body.position.y = 0.35 + bodyH / 2; body.castShadow = body.receiveShadow = true;
    g.add(body);
    addWindows(g, w, d, bodyH, 0.35);
    dressHouse(g, w, d, 0.35, bodyH, { back: false, rows: floors > 1 ? [0.35 + bodyH * 0.27, 0.35 + bodyH * 0.74] : [0.35 + bodyH * 0.5], plasterH: floors > 1 ? bodyH * 0.5 : bodyH * 0.42, wh: 0.42 });

    // Giebeldach (Prisma) + Schneeauflage
    const roofH = 0.8;
    const roofGeo = new THREE.CylinderGeometry(0.001, d * 0.72, roofH, 3, 1);
    roofGeo.rotateY(Math.PI / 2); // First entlang x
    const roof = new THREE.Mesh(roofGeo, M.roof);
    roof.scale.set(1, 1, (w + 0.5) / (d * 0.72 * Math.sqrt(3)) * 1.0);
    roof.position.y = 0.35 + bodyH + roofH / 2;
    roof.rotation.z = 0;
    roof.castShadow = true;
    // einfacher: eigenes Prisma bauen
    g.remove(roof);
    const rp = makePrismRoof(w + 0.5, d + 0.4, roofH);
    rp.position.y = 0.35 + bodyH;
    g.add(rp);
    // ===== Alpine Details: Balkon, Blumenkästen, Kamin, Wetterfahne, Laterne =====
    const balcY = 0.35 + bodyH * 0.62;
    const balc = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.08, 0.42), M.woodDark);
    balc.position.set(0, balcY, d / 2 + 0.2); g.add(balc);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.05, 0.05), M.woodDark);
    rail.position.set(0, balcY + 0.38, d / 2 + 0.38); g.add(rail);
    const nBar = Math.max(4, Math.round(w * 2.5));
    for (let i = 0; i <= nBar; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.035), M.woodDark);
        bar.position.set(-(w + 0.3) / 2 + (w + 0.3) * i / nBar, balcY + 0.2, d / 2 + 0.38); g.add(bar);
    }
    // Blumenkästen am Balkon (rote Geranien)
    for (const bx of [-w * 0.28, w * 0.28]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.12, 0.16), M.woodDark);
        box.position.set(bx, balcY + 0.12, d / 2 + 0.44); g.add(box);
        for (let f = 0; f < 3; f++) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6),
                new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 }));
            fl.position.set(bx - w * 0.1 + f * w * 0.1, balcY + 0.21, d / 2 + 0.44); g.add(fl);
        }
    }
    // Steinkamin mit Rauchfang
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), M.stone);
    chim.position.set(w * 0.3, 0.35 + bodyH + roofH * 0.55, -d * 0.2); chim.castShadow = true; g.add(chim);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.4), M.stone);
    cap.position.set(w * 0.3, 0.35 + bodyH + roofH * 0.55 + 0.48, -d * 0.2); g.add(cap);
    // Wetterfahne auf dem First
    const vane = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M.metal);
    vane.position.set(-w * 0.25, 0.35 + bodyH + roofH + 0.25, 0); g.add(vane);
    const vaneFlag = makeFlagCloth(0.24, 0.14, { color: 0x1f2937, seg: 8 });
    vaneFlag.position.set(-w * 0.25, 0.35 + bodyH + roofH + 0.42, 0); g.add(vaneFlag);
    // Laterne neben der Tür
    const lampPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), M.metal);
    lampPost.position.set(-w * 0.34, 0.35 + bodyH * 0.62, d / 2 + 0.1); g.add(lampPost);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), M.winGlow);
    lamp.position.set(-w * 0.34, 0.35 + bodyH * 0.62, d / 2 + 0.22); g.add(lamp);
    // Brennholzstapel an der Seitenwand
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 7), r % 2 ? M.wood : M.woodDark);
        log.rotation.z = Math.PI / 2;
        log.position.set(-(w / 2 + 0.3), 0.4 + r * 0.12, -d * 0.2 + c * 0.12); g.add(log);
    }

    // Kamin + aufsteigender Rauch
    const chY = 0.35 + bodyH + roofH * 0.7;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), M.stone);
    chimney.position.set(w * 0.28, chY, 0);
    chimney.castShadow = true;
    g.add(chimney);
    const smoke = makeChimneySmoke(w * 0.28, chY + 0.5, 0);
    g.add(smoke.pts);
    g.userData.update = smoke.update;

    g.userData.footprintY = 0.35 + bodyH + roofH;
    return g;
}

// Giebeldach als Prisma mit Schnee-Oberseite
function makePrismRoof(w, d, h) {
    const grp = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, 0);
    shape.lineTo(d / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(geo, M.roof);
    roof.castShadow = true;
    grp.add(roof);
    // Schnee: je Dachseite eine Decke, die der Neigung folgt, an der Traufe ein Wulst, dazu die Firstkappe.
    // (Früher ein gestauchtes Prisma – das lag fast ganz IM Dach und war nur als heller Rand zu sehen.)
    const a = Math.atan2(h, d / 2), sl = Math.hypot(h, d / 2), th = 0.1;
    for (const sz of [-1, 1]) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, th, sl * 0.95), M.snow);
        slab.position.set(0, h / 2 + Math.cos(a) * th * 0.5, sz * (d / 4 + Math.sin(a) * th * 0.5)); slab.rotation.x = sz * a; grp.add(slab);
        const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, th * 1.5, 0.16), M.snow);
        lip.position.set(0, 0.07, sz * (d / 2 - 0.02)); lip.rotation.x = sz * a; grp.add(lip);
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.12, 0.3), M.snow);
    cap.position.y = h + 0.03; grp.add(cap);
    return grp;
}

/** Großes Hotel: mehrstöckiger Bau mit Balkonreihen + Giebeldach. */
/** Hotelklassen aus dem 2D: Budget / Mittelklasse / Luxus. */
/**
 * HOTELKLASSEN — sechs Stufen von der Pension bis zum Grandhotel.
 *
 * Jede Stufe unterscheidet sich in Masse, Materialität und Ausstattung,
 * nicht nur in der Skalierung: die Pension ist ein umgebautes Wohnhaus,
 * das Grandhotel bekommt Portal, Seitenflügel, Turm und Dachterrasse.
 * `HOTEL_BEDS` (siehe unten) hält die zugehörigen Bettenzahlen.
 */
export function makeHotelClass(cls = 'mid') {
    const floors = { pension: 2, budget: 3, standard: 4, mid: 5, resort: 6, luxury: 7 }[cls] ?? 4;
    const g = makeHotel(floors);
    const gold  = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.65 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x8fb4cc, roughness: 0.12, metalness: 0.4,
        transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    glass.userData.isWindow = true;
    const warmGlow = new THREE.MeshStandardMaterial({ color: 0xffe0a3, emissive: 0xffb347, emissiveIntensity: 1.0 });
    const carpet = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.85 });
    const stoneL = new THREE.MeshStandardMaterial({ color: 0xd6d2c8, roughness: 0.82 });
    const woodD  = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.8 });

    /** Reihe kleiner Balkone an einer Fassadenseite. */
    const balconies = (n, y0, dy, zSign, width) => {
        for (let f = 0; f < n; f++) {
            const y = y0 + f * dy;
            const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.55), stoneL);
            slab.position.set(0, y, zSign * 1.75); g.add(slab);
            for (const hy of [0.16, 0.34]) {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.045), M.metal);
                rail.position.set(0, y + hy, zSign * 2.0); g.add(rail);
            }
            // Blumenkästen
            for (let k = -1; k <= 1; k++) {
                const box = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, 0.13, 0.16), woodD);
                box.position.set(k * width * 0.3, y + 0.1, zSign * 1.98); g.add(box);
                const bloom = new THREE.Mesh(new THREE.BoxGeometry(width * 0.22, 0.09, 0.13),
                    new THREE.MeshStandardMaterial({ color: 0xd7484f, roughness: 0.85 }));
                bloom.position.set(k * width * 0.3, y + 0.20, zSign * 1.98); g.add(bloom);
            }
        }
    };

    if (cls === 'pension') {
        // Umgebautes Wohnhaus: klein, breiter als hoch, Holzbalkon, Gaststube
        g.scale.set(0.72, 0.66, 0.78);
        const shed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.6), M.wood);
        shed.position.set(2.6, 0.95, -0.4); shed.castShadow = true; g.add(shed);
        const shedRoof = makePrismRoof(2.5, 1.8, 0.55);
        shedRoof.position.set(2.6, 1.5, -0.4); g.add(shedRoof);
        // Holzbalkon über die ganze Front
        const bal = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 0.7), woodD);
        bal.position.set(0, 2.05, 1.75); g.add(bal);
        for (let k = 0; k < 11; k++) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), woodD);
            bar.position.set(-2.0 + k * 0.4, 2.28, 2.05); g.add(bar);
        }
        // Gartenzaun und zwei Bänke
        for (let k = 0; k < 9; k++) {
            const pk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), woodD);
            pk.position.set(-2.4 + k * 0.6, 0.45, 2.9); g.add(pk);
        }
    } else if (cls === 'budget') {
        // Zweckbau: flach, nüchtern, aber mit Vordach und Leuchtreklame
        g.scale.set(0.9, 0.85, 0.92);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.1), stoneL);
        canopy.position.set(0, 1.35, 1.95); g.add(canopy);
        for (const sx of [-1.2, 1.2]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), M.metal);
            col.position.set(sx, 0.72, 2.35); g.add(col);
        }
        balconies(2, 2.0, 1.0, 1, 3.4);
    } else if (cls === 'standard') {
        // Klassisches Alpenhotel: Balkonreihen, Erker, Wintergarten
        g.scale.set(1.0, 1.0, 1.0);
        balconies(3, 1.7, 1.0, 1, 3.6);
        const erker = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.6, 8), M.wood);
        erker.position.set(-2.0, 1.7, 1.2); erker.castShadow = true; g.add(erker);
        const erkerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.7, 8), M.cabinR);
        erkerRoof.position.set(-2.0, 3.2, 1.2); g.add(erkerRoof);
        const winterG = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.4), glass);
        winterG.position.set(1.5, 0.95, 2.1); g.add(winterG);
    } else if (cls === 'mid') {
        // Vier-Sterne-Haus: Seitenflügel, Glasfoyer, Terrasse mit Schirmen
        g.scale.set(1.1, 1.12, 1.05);
        for (const sx of [-1, 1]) {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 2.6), M.wood);
            wing.position.set(sx * 2.7, 1.8, -0.2); wing.castShadow = true; g.add(wing);
            const wr = makePrismRoof(2.1, 2.9, 0.85);
            wr.position.set(sx * 2.7, 3.2, -0.2); g.add(wr);
        }
        const foyer = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 1.5), glass);
        foyer.position.set(0, 1.25, 2.1); g.add(foyer);
        balconies(3, 2.3, 1.0, 1, 3.6);
        // Terrasse mit Sonnenschirmen
        const terr = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 2.2), stoneL);
        terr.position.set(0, 0.45, 3.4); g.add(terr);
        for (const sx of [-1.6, 0, 1.6]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), M.metal);
            pole.position.set(sx, 1.0, 3.4); g.add(pole);
            const shade = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.32, 8),
                new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.9 }));
            shade.position.set(sx, 1.6, 3.4); g.add(shade);
        }
    } else if (cls === 'resort') {
        // Großes Resort: zwei versetzte Baukörper, Verbindungsbrücke, Pool
        g.scale.set(1.18, 1.2, 1.12);
        const annex = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 2.6), M.wood);
        annex.position.set(3.6, 2.1, -1.0); annex.castShadow = true; g.add(annex);
        const ar = makePrismRoof(3.6, 3.0, 1.0);
        ar.position.set(3.6, 3.8, -1.0); g.add(ar);
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.1), glass);
        bridge.position.set(2.2, 2.4, -0.6); g.add(bridge);
        balconies(4, 1.9, 1.0, 1, 3.6);
        // Beheizter Aussenpool mit Beckenrand
        const pool = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 1.7),
            new THREE.MeshStandardMaterial({ color: 0x2f9fd6, roughness: 0.12, metalness: 0.25,
                transparent: true, opacity: 0.85 }));
        pool.position.set(-1.6, 0.5, 3.3); g.add(pool);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 2.1), stoneL);
        rim.position.set(-1.6, 0.44, 3.3); g.add(rim);
        for (let k = 0; k < 4; k++) {
            const bed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.0),
                new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 }));
            bed.position.set(0.6 + k * 0.62, 0.58, 3.3); bed.rotation.z = -0.12; g.add(bed);
        }
    } else if (cls === 'luxury') {
        // Grandhotel: Portal mit Säulen, Turm, Dachterrasse, Fahnen
        g.scale.set(1.3, 1.4, 1.22);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.4), gold);
        canopy.position.set(0, 1.55, 2.05); canopy.castShadow = true; g.add(canopy);
        const rug = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 2.6), carpet);
        rug.position.set(0, 0.43, 3.0); g.add(rug);
        for (const sx of [-1.4, 1.4]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.5, 12), stoneL);
            col.position.set(sx, 0.85, 2.6); col.castShadow = true; g.add(col);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.14, 12), gold);
            cap.position.set(sx, 1.66, 2.6); g.add(cap);
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), warmGlow);
            lamp.position.set(sx, 1.86, 2.6); g.add(lamp);
        }
        // Eckturm mit Zwiebelhaube
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 4.6, 12), M.wood);
        tower.position.set(-2.4, 2.7, -0.8); tower.castShadow = true; g.add(tower);
        const onion = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), M.cabinB);
        onion.scale.set(1, 1.3, 1); onion.position.set(-2.4, 5.4, -0.8); g.add(onion);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 8), gold);
        spire.position.set(-2.4, 6.4, -0.8); g.add(spire);
        balconies(4, 2.1, 1.0, 1, 3.8);
        // Dachterrasse mit Glasbrüstung und Spa-Kuppel
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 2.4), stoneL);
        deck.position.set(1.2, 4.1, 0); g.add(deck);
        for (const [dx, dz, dw] of [[1.2, 1.2, 3.6], [1.2, -1.2, 3.6]]) {
            const par = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.5, 0.05), glass);
            par.position.set(dx, 4.4, dz); g.add(par);
        }
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10, 0, 6.283, 0, Math.PI / 2), glass);
        dome.position.set(1.9, 4.16, 0); g.add(dome);
        // Zwei Landesflaggen am Portal
        for (const sx of [-1.9, 1.9]) {
            const fp = makeFlagPole(2.2, { country: _levelCountry, w: 0.9, h: 0.56 });
            fp.position.set(sx, 1.7, 2.2); g.add(fp);
        }
    }
    // ===== BELEGUNGSANZEIGE =====
    // Kleine Leuchttafel an der Fassade: grün = Zimmer frei, rot = ausgebucht.
    // Wird zur Laufzeit über setOccupancy() gefüttert.
    const board = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.07),
        new THREE.MeshStandardMaterial({ color: 0x0d1520, roughness: 0.45 }));
    board.add(plate);
    const barBg = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x2a3442, roughness: 0.7 }));
    barBg.position.set(0, -0.10, 0.045); board.add(barBg);
    const fillMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.1 });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.03), fillMat);
    fill.position.set(0, -0.10, 0.05); board.add(fill);
    const txtMat = new THREE.MeshStandardMaterial({ transparent: true, emissiveIntensity: 1.2 });
    const txt = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.2), txtMat);
    txt.position.set(0, 0.10, 0.05); board.add(txt);
    board.position.set(0, 1.05, 2.32);
    g.add(board);
    let lastPct = -1;
    /** @param used belegte Betten @param total Gesamtbetten */
    g.userData.setOccupancy = (used, total) => {
        const pct = total > 0 ? Math.max(0, Math.min(1, used / total)) : 0;
        fill.scale.x = Math.max(0.001, pct);
        fill.position.x = -0.5 * (1 - pct);
        // grün -> gelb -> rot, je voller das Haus
        fillMat.color.setRGB(0.30 + pct * 0.62, 0.85 - pct * 0.55, 0.45 - pct * 0.38);
        fillMat.emissive.copy(fillMat.color);
        const shown = Math.round(pct * 100);
        if (shown !== lastPct) {
            lastPct = shown;
            const label = Math.round(used) + '/' + total;
            const tx = makeLabelTexture(label, pct > 0.92 ? '#fca5a5' : '#dbeafe', '#0d1520');
            txtMat.map = tx; txtMat.emissiveMap = tx; txtMat.needsUpdate = true;
            txtMat.emissive.setHex(0x93c5fd);
        }
    };
    g.userData.hotelClass = cls;
    return g;
}

/** Bettenzahl je Hotelklasse — von der kleinen Pension bis zum Grandhotel. */
export const HOTEL_BEDS = {
    pension: 25, budget: 60, standard: 90, mid: 130, resort: 180, luxury: 250, mega: 600
};

export function makeChaletClass(cls = 'small') {
    if (cls === 'large') return makeChalet({ w: 3.4, d: 2.8 }, 2);
    if (cls === 'luxury') {
        const g = makeChalet({ w: 4.2, d: 3.2 }, 2);
        const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.6 });
        // Panoramabalkon + beleuchteter Außenpool
        const balc = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 1.3), M.woodDark);
        balc.position.set(0, 1.55, 1.9); g.add(balc);
        for (let i = -4; i <= 4; i++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), gold);
            bar.position.set(i * 0.5, 1.85, 2.5); g.add(bar);
        }
        const pool = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.3, emissive: 0x0e7490, emissiveIntensity: 0.5 }));
        pool.position.set(2.6, 0.12, 1.4); g.add(pool);
        return g;
    }
    return makeChalet({ w: 2.4, d: 2 }, 1);
}
export function makeHotel(floorsHint = 4) {
    const g = new THREE.Group();
    const w = 4, d = 3, bodyH = 3.2;
    const sock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, d + 0.2), M.stone);
    sock.position.y = 0.2; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), M.wood);
    body.position.y = 0.4 + bodyH / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // Balkonbänder + Fensterreihen
    for (let f = 0; f < 3; f++) {
        const y = 0.9 + f * 1.0;
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.08, d + 0.1), M.woodDark);
        band.position.y = y; g.add(band);
        for (let i = -1; i <= 1; i++) {
            const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.55), M.winGlow);
            win.position.set(i * 1.1, y + 0.35, d / 2 + 0.02); g.add(win);
            const win2 = win.clone(); win2.position.z = -d / 2 - 0.02; win2.rotation.y = Math.PI; g.add(win2);
        }
    }
    dressHouse(g, w, d, 0.4, bodyH, { back: false, rows: [1.25, 2.25, 3.25], plasterH: 0.5, nSide: 2, wh: 0.5 });
    const rp = makePrismRoof(w + 0.5, d + 0.4, 1.1);
    rp.position.y = 0.4 + bodyH; g.add(rp);
    // ===== Hotel-Details: Namensschild, Vordach, Fahnen, Balkongeländer, Blumen =====
    // Beleuchteter Schriftzug über dem Eingang
    const nameSign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.3, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    nameSign.position.set(0, 0.4 + bodyH * 0.92, d / 2 + 0.08); g.add(nameSign);
    for (let i = 0; i < 5; i++) {
        const letter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.075, 0.16, 0.03),
            new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xfbbf24, emissiveIntensity: 0.85 }));
        letter.position.set(-w * 0.2 + i * w * 0.1, 0.4 + bodyH * 0.92, d / 2 + 0.13); g.add(letter);
    }
    // Eingangs-Vordach mit zwei Stützen
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.1, 0.9), M.woodDark);
    canopy.position.set(0, 1.5, d / 2 + 0.45); g.add(canopy);
    for (const sx of [-w * 0.2, w * 0.2]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 8), M.woodDark);
        col.position.set(sx, 0.75, d / 2 + 0.8); g.add(col);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), M.winGlow);
        lamp.position.set(sx, 1.65, d / 2 + 0.45); g.add(lamp);
    }
    // Balkongeländer + Blumenkästen auf jeder Etage
    for (let f = 0; f < 3; f++) {
        const y = 0.9 + f * 1.0;
        for (let i = -1; i <= 1; i++) {
            const railing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.04), M.woodDark);
            railing.position.set(i * 1.1, y + 0.26, d / 2 + 0.16); g.add(railing);
            for (let b = 0; b < 4; b++) {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.025), M.woodDark);
                bar.position.set(i * 1.1 - 0.3 + b * 0.2, y + 0.14, d / 2 + 0.16); g.add(bar);
            }
            if (f < 2) {   // Geranien auf den unteren Etagen
                const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), M.woodDark);
                box.position.set(i * 1.1, y + 0.09, d / 2 + 0.2); g.add(box);
                for (let fl = 0; fl < 3; fl++) {
                    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6),
                        new THREE.MeshStandardMaterial({ color: fl % 2 ? 0xdc2626 : 0xf472b6, roughness: 0.85 }));
                    flower.position.set(i * 1.1 - 0.15 + fl * 0.15, y + 0.16, d / 2 + 0.2); g.add(flower);
                }
            }
        }
    }
    // Zwei Fahnenmasten vor dem Haus
    for (const sx of [-w * 0.42, w * 0.42]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), M.metal);
        pole.position.set(sx, 1.2, d / 2 + 1.2); g.add(pole);
        const flag = makeFlagCloth(0.56, 0.34, sx < 0 ? { country: _levelCountry, color: 0xdc2626 } : { color: 0x1d4ed8 });
        flag.position.set(sx, 2.2, d / 2 + 1.2); g.add(flag);
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.8, 0.35), M.stone);
    chimney.position.set(w * 0.3, 0.4 + bodyH + 0.7, 0); chimney.castShadow = true; g.add(chimney);
    const smoke = makeChimneySmoke(w * 0.3, 0.4 + bodyH + 1.2, 0);
    g.add(smoke.pts); g.userData.update = smoke.update;
    return g;
}

/** Bergrestaurant / Gastro: breiter Flachbau mit Panoramafront + Terrasse. */
export function makeRestaurant() {
    const g = new THREE.Group();
    const w = 3.2, d = 2.4, bodyH = 1.3;
    const sock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.3, d + 0.1), M.stone);
    sock.position.y = 0.15; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), M.wood);
    body.position.y = 0.3 + bodyH / 2; body.castShadow = true; g.add(body);
    // große Panoramaglasfront
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, bodyH * 0.7), M.glass);
    glass.position.set(0, 0.3 + bodyH * 0.5, d / 2 + 0.02); g.add(glass);
    // Terrasse (Deck + Sonnenschirme)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 1.3), M.woodDark);
    deck.position.set(0, 0.28, d / 2 + 0.75); deck.receiveShadow = true; g.add(deck);
    for (const x of [-w * 0.3, 0, w * 0.3]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7), M.metal);
        pole.position.set(x, 0.6, d / 2 + 0.75); g.add(pole);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.28, 8), M.cabinR);
        shade.position.set(x, 0.95, d / 2 + 0.75); g.add(shade);
    }
    dressHouse(g, w, d, 0.3, bodyH, { rows: [0.3 + bodyH * 0.58], plasterH: bodyH * 0.38, wh: 0.44 });
    const rp = makePrismRoof(w + 0.4, d + 0.3, 0.7);
    rp.position.y = 0.3 + bodyH; g.add(rp);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 0.28), M.stone);
    chimney.position.set(-w * 0.3, 0.3 + bodyH + 0.55, 0); chimney.castShadow = true; g.add(chimney);
    // ===== Details: Wirtshausschild, Speisetafel, Wimpel, Bänke, Laternen =====
    // Ausleger-Schild wie am Gasthaus
    const armS = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.55), M.metal);
    armS.position.set(w / 2 + 0.05, 0.3 + bodyH * 0.85, d / 2 + 0.3); g.add(armS);
    const signPl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }));
    signPl.position.set(w / 2 + 0.05, 0.3 + bodyH * 0.62, d / 2 + 0.55); g.add(signPl);
    const signGlow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.7 }));
    signGlow.position.set(w / 2 + 0.11, 0.3 + bodyH * 0.62, d / 2 + 0.55); g.add(signGlow);
    // Speisekarten-Tafel neben dem Eingang
    const menu = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 }));
    menu.position.set(-w * 0.36, 0.62, d / 2 + 0.32); menu.rotation.x = -0.12; g.add(menu);
    for (let i = 0; i < 3; i++) {
        const chalk = new THREE.Mesh(new THREE.BoxGeometry(0.26 - i * 0.05, 0.03, 0.01),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        chalk.position.set(-w * 0.36, 0.76 - i * 0.11, d / 2 + 0.36); g.add(chalk);
    }
    // Wimpelkette über der Terrasse
    const pennCols = [0xef4444, 0xfbbf24, 0x22c55e, 0x3b82f6];
    for (let i = 0; i < 9; i++) {
        const pen = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3),
            new THREE.MeshStandardMaterial({ color: pennCols[i % 4], side: THREE.DoubleSide }));
        pen.rotation.x = Math.PI;
        pen.position.set(-w * 0.42 + i * (w * 0.84 / 8), 1.28 - Math.sin(i / 8 * Math.PI) * 0.12, d / 2 + 1.35);
        g.add(pen);
    }
    // Bänke auf der Terrasse
    for (const bx of [-w * 0.22, w * 0.22]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.22), M.wood);
        bench.position.set(bx, 0.5, d / 2 + 1.25); g.add(bench);
        for (const lx of [-0.28, 0.28]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), M.woodDark);
            leg.position.set(bx + lx, 0.4, d / 2 + 1.25); g.add(leg);
        }
    }
    // Warme Laternen an der Fassade
    for (const lx of [-w * 0.45, w * 0.45]) {
        const lan = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.13), M.winGlow);
        lan.position.set(lx, 0.3 + bodyH * 0.8, d / 2 + 0.14); g.add(lan);
    }
    const smoke = makeChimneySmoke(-w * 0.3, 0.3 + bodyH + 1.0, 0);
    g.add(smoke.pts); g.userData.update = smoke.update;
    return g;
}

/**
 * NEON-WERBEBANNER für die großen Anlagen (ab 10 Personen).
 *
 * Dunkler Kasten mit leuchtender Schrift, umlaufender Leuchtröhre und
 * Montagearmen — beidseitig lesbar. Die Röhre flackert leicht wie echtes
 * Neon. `opts.color` ist die Leuchtfarbe, `opts.width/height` die Maße.
 */
export function makeNeonBanner(text, opts = {}) {
    const g = new THREE.Group();
    const W = opts.width ?? 4.6, H = opts.height ?? 1.05;
    const col = opts.color ?? 0x36e0ea;
    const col2 = opts.color2 ?? 0xff4fa3;          // Kontrastfarbe für Zierrat

    // ---- Trägerrahmen aus Rohren, an dem alles hängt ----
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.5, metalness: 0.6 });
    for (const sy of [-1, 1]) {
        const chord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W + 0.5, 7), frameMat);
        chord.rotation.z = Math.PI / 2; chord.position.set(0, sy * (H / 2 + 0.24), -0.18); g.add(chord);
    }
    for (let k = 0; k <= 5; k++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, H + 0.48, 6), frameMat);
        post.position.set(-W / 2 + k * (W / 5), 0, -0.18); g.add(post);
        if (k < 5) {                                  // Diagonalen = Fachwerk
            const dl = Math.hypot(W / 5, H + 0.48);
            const dg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, dl, 5), frameMat);
            dg.position.set(-W / 2 + (k + 0.5) * (W / 5), 0, -0.18);
            dg.rotation.z = (k % 2 ? 1 : -1) * Math.atan2(W / 5, H + 0.48);
            g.add(dg);
        }
    }

    // ---- Schildkasten ----
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x070b12, roughness: 0.42, metalness: 0.35 }));
    g.add(back);
    const tex = makeNeonTexture(text, col);
    // Deutlich zurückhaltender als zuvor: das Schild soll die Station
    // schmücken, nicht den halben Hang ausleuchten.
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: col, emissiveMap: tex,
        emissiveIntensity: 0.85, transparent: true });
    for (const nz of [0.092, -0.092]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, W * 0.9 / 4), mat);
        face.position.z = nz;
        if (nz < 0) face.rotation.y = Math.PI;
        g.add(face);
    }

    // ---- Doppelte Leuchtröhre als Rahmen, innen und aussen ----
    const tubeMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.62 });
    const tube2Mat = new THREE.MeshStandardMaterial({ color: col2, emissive: col2, emissiveIntensity: 0.5 });
    for (const [inset, tm] of [[0, tubeMat], [0.09, tube2Mat]]) {
        const w2 = W - inset * 2, h2 = H - inset * 2;
        for (const [sw, sh, px, py] of [[w2, 0.05, 0, h2 / 2], [w2, 0.05, 0, -h2 / 2],
                                        [0.05, h2, -w2 / 2, 0], [0.05, h2, w2 / 2, 0]]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.06), tm);
            bar.position.set(px, py, 0.02); g.add(bar);
        }
    }

    // ---- LAUFLICHT: einzelne Glühbirnen rundum, die im Kreis wandern ----
    const bulbs = [];
    const bulbMats = [];
    const NB2 = 14, NV = 3;
    const mkBulb = (x, y) => {
        const bm = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd97a, emissiveIntensity: 0.12 });
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), bm);
        b.position.set(x, y, 0.12); g.add(b);
        bulbs.push(b); bulbMats.push(bm);
    };
    for (let k = 0; k < NB2; k++) {                  // oben (links -> rechts)
        mkBulb(-W / 2 + 0.16 + k * ((W - 0.32) / (NB2 - 1)), H / 2 + 0.12);
    }
    for (let k = 0; k < NV; k++) mkBulb(W / 2 + 0.14, H / 2 - 0.12 - k * (H / NV));
    for (let k = NB2 - 1; k >= 0; k--) {             // unten (rechts -> links)
        mkBulb(-W / 2 + 0.16 + k * ((W - 0.32) / (NB2 - 1)), -H / 2 - 0.12);
    }
    for (let k = 0; k < NV; k++) mkBulb(-W / 2 - 0.14, -H / 2 + 0.12 + k * (H / NV));

    // ---- Giebelaufsatz mit Logo-Scheibe ----
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.42, H * 0.42, 0.1, 22),
        new THREE.MeshStandardMaterial({ color: 0x070b12, roughness: 0.4 }));
    crest.rotation.x = Math.PI / 2; crest.position.set(0, H / 2 + 0.52, 0); g.add(crest);
    const crestRing = new THREE.Mesh(new THREE.TorusGeometry(H * 0.44, 0.035, 6, 24), tube2Mat);
    crestRing.position.set(0, H / 2 + 0.52, 0.02); g.add(crestRing);
    // Strahlen im Logo — drehen sich langsam
    const rays = new THREE.Group();
    for (let k = 0; k < 8; k++) {
        const ray = new THREE.Mesh(new THREE.BoxGeometry(H * 0.62, 0.035, 0.03), tubeMat);
        ray.rotation.z = (k / 8) * Math.PI; rays.add(ray);
    }
    rays.position.set(0, H / 2 + 0.52, 0.07); g.add(rays);

    // ---- Ausleger nach hinten zur Wand ----
    for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), frameMat);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(sx * W * 0.34, 0, -0.45); g.add(arm);
        const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 5), frameMat);
        stay.position.set(sx * W * 0.34, -H * 0.42, -0.3);
        stay.rotation.x = -0.72; g.add(stay);
    }

    g.userData.update = (t) => {
        // Neon: ruhiges Pulsieren mit seltenem Zucken
        // Nur noch ein leises Atmen statt hektischem Flackern
        const flick = (Math.sin(t * 23 + W) > 0.988) ? -0.35 : 0;
        mat.emissiveIntensity = 0.78 + Math.sin(t * 1.1) * 0.10 + flick;
        tubeMat.emissiveIntensity = 0.58 + Math.sin(t * 1.1 + 0.6) * 0.09 + flick * 0.4;
        tube2Mat.emissiveIntensity = 0.46 + Math.sin(t * 1.5 + 1.9) * 0.09;
        rays.rotation.z = t * 0.22;
        // Lauflicht: eine weiche Welle wandert einmal pro 3.4 s herum
        const n = bulbMats.length;
        const head = (t / 3.4) % 1;
        for (let i = 0; i < n; i++) {
            let d = (i / n) - head; d -= Math.floor(d);      // 0..1 Abstand zur Welle
            const on = d < 0.26 ? 1 - d / 0.26 : 0;
            bulbMats[i].emissiveIntensity = 0.10 + on * 0.85;
        }
    };
    return g;
}

/** Ticket-Office / Talstation-Kasse: kleiner Pavillon mit blauem Dach. */
function makeTicketKiosk() {
    const g = new THREE.Group();
    const w = 2.2, d = 2.2, bodyH = 1.1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), M.wood);
    body.position.y = bodyH / 2; body.castShadow = true; g.add(body);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.5, 0.2), M.woodDark);
    counter.position.set(0, 0.5, d / 2 + 0.1); g.add(counter);
    addWindows(g, w, d, bodyH, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.95, 0.7, 4), M.cabinB);
    roof.rotation.y = Math.PI / 4; roof.position.y = bodyH + 0.35; roof.castShadow = true; g.add(roof);
    // (Kein Neonschild mehr über der Kasse — der Fahnenmast markiert sie
    //  deutlich genug, und das Portal wirkte über dem kleinen Pavillon
    //  überdimensioniert.)
    // Beleuchteter Schriftzug flach an der Fassade, direkt über dem Schalter
    const kasseTex = makeNeonTexture('SKIPASS', 0x7dfcff);
    const kasseMat = new THREE.MeshStandardMaterial({ map: kasseTex, emissive: 0x7dfcff,
        emissiveMap: kasseTex, emissiveIntensity: 0.75, transparent: true });
    const kasseFascia = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, w * 0.86 / 4), kasseMat);
    kasseFascia.position.set(0, bodyH * 0.86, d / 2 + 0.035);
    g.add(kasseFascia);
    // Leuchtpfeil, der auf den Schalter zeigt
    const arrowMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.6 });
    const arrowG = new THREE.Group();
    for (let k = 0; k < 3; k++) {
        const ch = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 4), arrowMat);
        ch.rotation.x = Math.PI / 2; ch.rotation.z = Math.PI / 4;
        ch.position.set(0, -k * 0.24, 0); arrowG.add(ch);
    }
    arrowG.position.set(w * 0.5, bodyH * 0.55, d / 2 + 0.12); g.add(arrowG);
    // ===== GROSSE LADENFLAGGE ÜBER DER KASSE =====
    // Ein hoher Mast mit einem übergroßen Banner der Landesfarben. Er ist von
    // weitem zu sehen und macht die Kasse zum eindeutigen Anlaufpunkt.
    const POLE_H = 5.6;
    const flagPole = makeFlagPole(POLE_H, { country: _levelCountry, w: 2.4, h: 1.5, seg: 22 });
    flagPole.position.set(w * 0.62, 0.1, -d * 0.42);
    g.add(flagPole);
    // Zweiter, kleinerer Wimpel als Gegengewicht in der Silhouette
    const flagPole2 = makeFlagPole(3.8, { color: 0x36e0ea, w: 1.3, h: 0.8, seg: 16 });
    flagPole2.position.set(-w * 0.62, 0.1, -d * 0.42);
    g.add(flagPole2);
    // Bodenspots strahlen die Flagge an — auch nachts sichtbar
    for (const sx of [-1, 1]) {
        const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.14, 10),
            new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe9a8,
                emissiveIntensity: 1.4 }));
        spot.position.set(w * 0.62 + sx * 0.42, 0.14, -d * 0.42 + 0.3); g.add(spot);
    }
    // ===== ANKLICKFLÄCHE =====
    // Die Kasse ist klein und der Mausklick traf oft daneben. Ein unsichtbarer
    // Quader um Haus, Schild und Fahnenmast herum fängt den Raycast ab.
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w * 2.6, POLE_H, d * 2.4),
        new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, POLE_H / 2, -d * 0.15);
    hit.userData.isPickProxy = true;
    g.add(hit);
    g.userData.update = (t) => {
        kasseMat.emissiveIntensity = 0.62 + Math.sin(t * 1.6) * 0.14
            + (Math.sin(t * 29) > 0.985 ? -0.4 : 0);
        // Pfeil blinkt nacheinander von oben nach unten
        arrowG.children.forEach((c, k) => {
            const on = ((t * 2.4 - k * 0.25) % 1) < 0.5;
            c.material = c.material;
            c.scale.setScalar(on ? 1.15 : 0.9);
        });
        arrowMat.emissiveIntensity = 1.2 + Math.abs(Math.sin(t * 2.4)) * 1.1;
    };
    return g;
}

/**
 * EIN-MANN-HÄUSCHEN für Schlepp- und Tellerlifte.
 *
 * Diese Anlagen brauchen kein Stationsgebäude — es steht dort lediglich eine
 * Bude für den Liftwart, kaum größer als eine Telefonzelle: Holzkasten,
 * Fenster zur Trasse, Pultdach mit Schneeauflage.
 */
function makeOperatorHut(yaw = 0) {
    const g = new THREE.Group();
    const W = 1.05, D = 1.05, H = 1.85;
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.15, 0.16, D + 0.15), M.stone);
    base.position.y = 0.08; g.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), M.wood);
    body.position.y = 0.16 + H / 2; body.castShadow = true; g.add(body);
    // Sichtfenster zur Trasse
    const win = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.72, H * 0.34),
        new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffca6a,
            emissiveIntensity: 0.5, roughness: 0.4 }));
    win.position.set(0, 0.16 + H * 0.62, D / 2 + 0.01); g.add(win);
    // Schmale Tür an der Rückseite
    const door = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5, H * 0.62, 0.04), M.woodDark);
    door.position.set(0, 0.16 + H * 0.31, -D / 2 - 0.02); g.add(door);
    // Pultdach mit Schnee
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.1, D + 0.35), M.woodDark);
    roof.position.y = 0.16 + H + 0.05; roof.rotation.x = 0.12; roof.castShadow = true; g.add(roof);
    const snow = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, 0.07, D + 0.28), M.snow);
    snow.position.y = 0.16 + H + 0.13; snow.rotation.x = 0.12; g.add(snow);
    g.rotation.y = yaw;
    g.userData.topY = 0.16 + H;
    return g;
}

/**
 * Chalet-Stationshütte: Steinsockel, Holzwände mit Türen & leuchtenden
 * Fenstern, verschneites Satteldach. Basis liegt auf y=0 (lokal), also
 * an die Terrainhöhe der Station setzen. `yaw` dreht sie längs zur Trasse.
 * Rückgabe: Group mit userData.topY (Oberkante Wände, z. B. für Masten).
 */
/** Kleine Textur mit Schriftzug — für Werbebanderolen auf Gondeln u. Ä. */
/**
 * Farbwert -> CSS-Farbe. Nimmt Zahlen (0x36e0ea) UND fertige Strings
 * ('#36e0ea') entgegen.
 *
 * WICHTIG: vorher wurde blind `.toString(16)` aufgerufen. Bei einem String
 * ignoriert String.prototype.toString die Basis und liefert '#36e0ea'
 * zurück — mit dem vorangestellten '#' wurde daraus '##36e0ea', also eine
 * ungültige CSS-Farbe. Canvas behält dann still die ALTE Füllfarbe bei,
 * weshalb die Schrift in der Hintergrundfarbe gezeichnet und damit
 * unlesbar wurde. Genau das war der Fehler bei allen Neonschildern.
 */
function cssColor(c, fallback = '#ffffff') {
    if (typeof c === 'number' && Number.isFinite(c)) {
        return '#' + (c >>> 0).toString(16).padStart(6, '0');
    }
    if (typeof c === 'string') return c[0] === '#' ? c : '#' + c;
    return fallback;
}

function makeLabelTexture(text, color = 0xffffff, bg = 0x1d4ed8) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 72;
    const cx = cv.getContext('2d');
    cx.fillStyle = cssColor(bg, '#1d4ed8');
    cx.fillRect(0, 0, 256, 72);
    cx.fillStyle = cssColor(color, '#ffffff');
    // Schrift so weit verkleinern, dass der Text ganz aufs Band passt (lange Namen wurden abgeschnitten)
    const label = String(text).slice(0, 16);
    let size = 40;
    cx.font = `bold ${size}px Helvetica, Arial, sans-serif`;
    const wide = cx.measureText(label).width;
    if (wide > 228) { size = Math.max(18, Math.floor(size * 228 / wide)); cx.font = `bold ${size}px Helvetica, Arial, sans-serif`; }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(label, 128, 38);
    const tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4; tx.needsUpdate = true;
    return tx;
}

/**
 * NEON-SCHRIFT als Textur — deutlich lesbarer als das kleine Label:
 * breites Canvas, Schriftgröße wird auf die Breite eingepasst, mehrfach
 * überlagerter Schein (shadowBlur) und ein heller Kern, so wie eine echte
 * Leuchtröhre. Der Hintergrund bleibt dunkel, damit der Kontrast steht.
 */
function makeNeonTexture(text, color = 0x36e0ea) {
    const W = 1024, H = 256;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const col = cssColor(color, '#36e0ea');
    c.fillStyle = '#05080f';
    c.fillRect(0, 0, W, H);
    const label = String(text).toUpperCase().slice(0, 22);
    // Schriftgröße so wählen, dass der Text die Breite füllt, aber nicht
    // überläuft — sonst wird bei langen Markennamen abgeschnitten.
    let size = 150;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (; size > 34; size -= 4) {
        c.font = '900 ' + size + 'px Helvetica, Arial, sans-serif';
        if ((c.measureText(label).width || 0) <= W * 0.88) break;
    }
    c.font = '900 ' + size + 'px Helvetica, Arial, sans-serif';
    // Halo: mehrere Durchgänge mit abnehmendem Radius
    c.shadowColor = col;
    for (const [blur, alpha] of [[46, 0.5], [26, 0.7], [12, 0.9]]) {
        c.shadowBlur = blur; c.globalAlpha = alpha;
        c.fillStyle = col; c.fillText(label, W / 2, H / 2 + 4);
    }
    // Heller Kern der Röhre
    c.globalAlpha = 1; c.shadowBlur = 6;
    c.fillStyle = '#ffffff';
    c.fillText(label, W / 2, H / 2 + 4);
    c.shadowBlur = 0;
    c.lineWidth = Math.max(2, size * 0.045);
    c.strokeStyle = col;
    c.strokeText(label, W / 2, H / 2 + 4);
    const tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 8; tx.needsUpdate = true;
    return tx;
}


/* ===================================================================
 *  FLAGGEN
 *  ------------------------------------------------------------------
 *  Bisher war eine Fahne ein starres Brettchen, das als Ganzes gedreht
 *  wurde. Jetzt ist sie ein feingeteiltes Tuch, dessen Stützpunkte je
 *  Bild von einer wandernden Welle verformt werden: die Amplitude wächst
 *  zum freien Ende hin, am Mast bleibt das Tuch fest. Bei wenig Wind
 *  hängt es sichtbar durch, bei Böen steht es waagerecht aus.
 * =================================================================== */

/** Landesflaggen als Canvas-Textur. Schlüssel = `country` aus campaign.js. */
const FLAG_PAINTERS = {
    'Deutschland':      (c, W, H) => { const b = ['#111111', '#dd0000', '#ffce00']; for (let i = 0; i < 3; i++) { c.fillStyle = b[i]; c.fillRect(0, H * i / 3, W, H / 3 + 1); } },
    'Österreich':       (c, W, H) => { const b = ['#ed2939', '#ffffff', '#ed2939']; for (let i = 0; i < 3; i++) { c.fillStyle = b[i]; c.fillRect(0, H * i / 3, W, H / 3 + 1); } },
    'Schweiz':          (c, W, H) => { c.fillStyle = '#d52b1e'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; const a = H * 0.18, l = H * 0.62; c.fillRect(W / 2 - l / 2, H / 2 - a / 2, l, a); c.fillRect(W / 2 - a / 2, H / 2 - l / 2, a, l); },
    'Frankreich':       (c, W, H) => { const b = ['#002395', '#ffffff', '#ed2939']; for (let i = 0; i < 3; i++) { c.fillStyle = b[i]; c.fillRect(W * i / 3, 0, W / 3 + 1, H); } },
    'Italien':          (c, W, H) => { const b = ['#009246', '#ffffff', '#ce2b37']; for (let i = 0; i < 3; i++) { c.fillStyle = b[i]; c.fillRect(W * i / 3, 0, W / 3 + 1, H); } },
    'Norwegen':         (c, W, H) => { c.fillStyle = '#ba0c2f'; c.fillRect(0, 0, W, H); const cx = W * 0.36, cy = H / 2, o = H * 0.22, i2 = H * 0.11; c.fillStyle = '#ffffff'; c.fillRect(0, cy - o / 2, W, o); c.fillRect(cx - o / 2, 0, o, H); c.fillStyle = '#00205b'; c.fillRect(0, cy - i2 / 2, W, i2); c.fillRect(cx - i2 / 2, 0, i2, H); },
    'USA':              (c, W, H) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#b22234'; c.fillRect(0, H * i / 13, W, H / 13 + 1); } c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, W * 0.42, H * 7 / 13); c.fillStyle = '#ffffff'; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(W * 0.045 + k * W * 0.066, H * 0.055 + r * H * 0.075, H * 0.018, 0, 6.284); c.fill(); } },
    'Kanada':           (c, W, H) => { c.fillStyle = '#d80621'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.fillRect(W * 0.25, 0, W * 0.5, H); c.fillStyle = '#d80621'; c.save(); c.translate(W * 0.5, H * 0.52); const u = H * 0.34; c.beginPath(); c.moveTo(0, -u); for (const sg of [1, -1]) { c.lineTo(sg * u * 0.24, -u * 0.34); c.lineTo(sg * u * 0.62, -u * 0.46); c.lineTo(sg * u * 0.5, -u * 0.02); c.lineTo(sg * u * 0.88, u * 0.16); c.lineTo(sg * u * 0.3, u * 0.5); c.lineTo(sg * u * 0.12, u * 0.9); c.lineTo(0, u * 0.86); if (sg === 1) { c.lineTo(0, u * 0.86); } } c.closePath(); c.fill(); c.restore(); },
    'Chile / Argentinien': (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#d52b1e'; c.fillRect(0, H / 2, W, H / 2); c.fillStyle = '#0039a6'; c.fillRect(0, 0, W * 0.36, H / 2); c.fillStyle = '#ffffff'; c.save(); c.translate(W * 0.18, H * 0.25); c.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? H * 0.055 : H * 0.135, an = -Math.PI / 2 + k * Math.PI / 5; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } c.closePath(); c.fill(); c.restore(); },
    'Japan':            (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#bc002d'; c.beginPath(); c.arc(W * 0.5, H * 0.5, H * 0.3, 0, 6.284); c.fill(); }
};

const _flagTexCache = {};
export function makeCountryFlagTexture(country) {
    const key = String(country || 'Österreich');
    if (_flagTexCache[key]) return _flagTexCache[key];
    const cv = document.createElement('canvas');
    cv.width = 192; cv.height = 128;
    const c = cv.getContext('2d');
    const paint = FLAG_PAINTERS[key] || FLAG_PAINTERS['Österreich'];
    paint(c, 192, 128);
    // feiner Rand, damit das Tuch nicht randlos in die Luft ausläuft
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.strokeRect(1, 1, 190, 126);
    const tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4; tx.needsUpdate = true;
    _flagTexCache[key] = tx;
    return tx;
}

/**
 * Wehendes Tuch. Rückgabe ist das Mesh; der Aufhängepunkt (Mast) liegt bei
 * x = 0, das Tuch spannt sich nach +x auf.
 *
 * `opts.country`  Landesflagge als Textur
 * `opts.color`    einfarbiges Tuch, wenn kein Land gesetzt ist
 * `opts.seg`      Unterteilung längs (Standard 16)
 */
export function makeFlagCloth(w = 0.9, h = 0.56, opts = {}) {
    const SX = opts.seg || 16, SY = Math.max(3, Math.round(SX * h / w * 0.7));
    const geo = new THREE.PlaneGeometry(w, h, SX, SY);
    // Ursprung an die Mastkante schieben: x läuft dann von 0 bis w
    geo.translate(w / 2, 0, 0);
    const mat = opts.country
        ? new THREE.MeshStandardMaterial({ map: makeCountryFlagTexture(opts.country),
            roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide })
        : opts.map
        ? new THREE.MeshStandardMaterial({ map: opts.map, roughness: 0.86, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ color: opts.color ?? 0xdc2626,
            roughness: 0.86, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    // Ruhelage der Stützpunkte merken — die Welle rechnet immer darauf.
    const pos = geo.attributes.position, P = pos.array;
    const nrm = geo.attributes.normal, N = nrm.array;
    const base = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { base[i * 2] = pos.getX(i); base[i * 2 + 1] = pos.getY(i); }
    mesh.userData.isFlag = true;
    mesh.userData.flagPhase = Math.random() * 6.283;
    /**
     * @param t         Zeit in Sekunden
     * @param strength  Windstärke 0..1
     */
    mesh.userData.flagWave = (t, strength) => {
        const ph = mesh.userData.flagPhase;
        const st = Math.max(0.0, Math.min(1, strength));
        const k = 7.5 / Math.max(0.2, w);          // Wellenzahl
        const spd = 3.2 + st * 6.0;                 // Wellengeschwindigkeit
        // ===== FLAUTE =====
        // Unter ~20 % Wind kippt das Tuch zunehmend nach unten, bei echter
        // Windstille hängt es SENKRECHT am Mast und liegt nur noch als
        // schmale Falte da. `limp` ist 0 im Wind und 1 in der Flaute.
        const lu = Math.max(0, Math.min(1, (0.20 - st) / 0.18));
        const limp = lu * lu * (3 - 2 * lu);
        // In der Flaute bewegt sich fast nichts — nur ein leises Wiegen.
        const calmSw = Math.sin(t * 0.55 + ph) * 0.05 + Math.sin(t * 0.31 + ph * 2) * 0.03;
        for (let i = 0; i < pos.count; i++) {
            const x0 = base[i * 2], y0 = base[i * 2 + 1];
            const f = Math.max(0, x0 / w);          // 0 am Mast, 1 am freien Ende
            const grip = f * f;                     // Einspannung: am Mast keine Bewegung
            // --- wehend ---
            const wv = Math.sin(k * x0 - t * spd + ph) * 0.09
                     + Math.sin(k * 1.9 * x0 - t * spd * 1.5 + ph * 1.7) * 0.035;
            const sag = (1 - st) * 0.55;
            const flyX = x0 * (1 - sag * 0.42);
            const flyY = y0 - grip * sag * h * 0.85;
            const flyZ = wv * grip * h * (0.55 + st * 1.5)
                       + y0 * 0.10 * Math.sin(k * x0 - t * spd + ph) * grip;
            // --- hängend ---
            // Das Tuch klappt um die Mastachse nach unten: was im Wind nach
            // aussen zeigt (x), zeigt jetzt nach unten (-y). Die Bahn legt
            // sich dabei in leichte Falten, statt als steifes Brett zu stehen.
            const fold = Math.sin(f * 3.6 + ph) * 0.10 * w;
            const hangX = (0.10 + f * 0.10) * w * (1 + calmSw) + y0 * 0.55;
            const hangY = -x0 * (0.94 + calmSw * 0.4) + y0 * 0.30;
            const hangZ = fold * (0.5 + f) + y0 * 0.25;
            const j = i * 3;
            P[j] = flyX + (hangX - flyX) * limp;
            P[j + 1] = flyY + (hangY - flyY) * limp;
            P[j + 2] = flyZ + (hangZ - flyZ) * limp;
        }
        pos.needsUpdate = true;
        // Normalen aus dem Gitter (Nachbarn links/rechts und oben/unten) statt `computeVertexNormals`: das rechnete je
        // Dreieck mit Vektor-Objekten und war bei vielen Fahnen ein Drittel der Rechenzeit je Bild (Dez. 2026).
        const W1 = SX + 1, H1 = SY + 1;
        for (let r = 0; r < H1; r++) for (let c = 0; c < W1; c++) {
            const i = r * W1 + c;
            const a = (r * W1 + (c > 0 ? c - 1 : c)) * 3, b2 = (r * W1 + (c < SX ? c + 1 : c)) * 3;
            const u = ((r > 0 ? r - 1 : r) * W1 + c) * 3, d = ((r < SY ? r + 1 : r) * W1 + c) * 3;
            const tx = P[b2] - P[a], ty = P[b2 + 1] - P[a + 1], tz = P[b2 + 2] - P[a + 2];
            const sx = P[u] - P[d], sy = P[u + 1] - P[d + 1], sz = P[u + 2] - P[d + 2];
            let nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx;
            const l = Math.hypot(nx, ny, nz);
            if (l < 1e-9) { nx = 0; ny = 0; nz = 1; } else { nx /= l; ny /= l; nz /= l; }      // nie eine Null-Normale (gäbe ungültige Lichtwerte)
            N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
        }
        nrm.needsUpdate = true;
    };
    return mesh;
}

/** Mast + wehendes Tuch als fertige Gruppe. Höhe = Mastlänge. */
export function makeFlagPole(height = 2.2, opts = {}) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height, 8), M.metal);
    pole.position.y = height / 2; pole.castShadow = true; g.add(pole);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), M.metal);
    knob.position.y = height + 0.04; g.add(knob);
    const w = opts.w ?? height * 0.42, h = opts.h ?? w * 0.62;
    const cloth = makeFlagCloth(w, h, opts);
    cloth.position.set(0.04, height - h * 0.62, 0);
    g.add(cloth);
    g.userData.cloth = cloth;
    return g;
}

// Geteilte Materialien der Stationen von Sessel- und Kabinenbahnen (Paneele, dunkles Glas, Beton, Geländer)
const ST_GLASS = shine(new THREE.MeshStandardMaterial({ color: 0x1b2632, roughness: 0.12, metalness: 0.7 }), 0.9);
const ST_CONC = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.9 });
function stationHouse(w, d, wallH, yaw = 0, seed = 0) {
    const g = new THREE.Group();
    // ===== VARIATION JE ANLAGE =====
    // Der Seed (aus der Stationsposition) wählt Wandfarbe, Vordachfarbe und
    // Dachstil — jede Bahn bekommt so ihr eigenes Gesicht statt Einheitshütte.
    // Kräftig gestreute Paletten — von rustikalem Holz über weiß verputzt
    // bis zu modernem Anthrazit. Der Hash streut den Seed, damit auch nah
    // beieinanderliegende Stationen NICHT im selben Look enden.
    const WALL_COLS = [0x8a6a48, 0x5a4530, 0xa88d68, 0xe8e4dc, 0x64707c, 0x3a424c, 0xb0937b, 0x86504a];
    const TRIM_COLS = [0x1d4ed8, 0xdc2626, 0x0e7490, 0x9333ea, 0xea580c, 0x16a34a, 0xca8a04, 0x0f172a];
    const ROOF_COLS = [0xb43a3a, 0x2f4f6f, 0x3f5b45, 0x6b5a48];
    const sv = ((Math.abs(Math.floor(seed)) * 2654435761) >>> 8) >>> 0;
    const wallMat = new THREE.MeshStandardMaterial({ color: WALL_COLS[sv % WALL_COLS.length], roughness: 0.85 });
    const trimCol = TRIM_COLS[(sv >> 3) % TRIM_COLS.length];
    const flatRoof = (sv % 3) === 2;                 // jede dritte Bahn: modernes Flachdach
    // Satteldächer sind mal verschneit, mal als farbiges Blechdach sichtbar
    const roofSnowy = (sv >> 5) % 2 === 0;
    const gableMat = roofSnowy ? M.snow : new THREE.MeshStandardMaterial({
        color: ROOF_COLS[(sv >> 6) % ROOF_COLS.length], roughness: 0.6, metalness: 0.3 });
    // Steinsockel
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), M.stone);
    base.position.y = 0.25; base.castShadow = true; base.receiveShadow = true; g.add(base);
    // Wände in der Anlagenfarbe
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, wallH, d - 0.2), wallMat);
    walls.position.y = 0.5 + wallH / 2; walls.castShadow = true; g.add(walls);
    const topY = 0.5 + wallH;
    // Ein-/Ausstiegs-Tore an beiden Stirnseiten (längs = z)
    const doorH = Math.min(1.5, wallH * 0.85), doorW = Math.min(1.3, w * 0.5);
    for (const zz of [d / 2 - 0.06, -(d / 2 - 0.06)]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.12), M.woodDark);
        door.position.set(0, 0.5 + doorH / 2, zz); g.add(door);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.2, 0.14, 0.16), M.woodDark);
        lintel.position.set(0, 0.5 + doorH + 0.07, zz); g.add(lintel);
    }
    // leuchtende Fenster entlang der Längsseiten
    const winH = Math.min(0.7, wallH * 0.5);
    const nWin = Math.max(2, Math.round(d / 2.2));
    for (const sx of [w / 2 - 0.05, -(w / 2 - 0.05)]) {
        for (let i = 0; i < nWin; i++) {
            const zz = -d / 2 + d * (i + 1) / (nWin + 1);
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, winH, Math.min(0.85, d / (nWin + 1) * 0.6)), M.winGlow);
            win.position.set(sx, 0.5 + wallH * 0.55, zz); g.add(win);
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, winH + 0.14, Math.min(0.85, d / (nWin + 1) * 0.6) + 0.14), M.woodDark);
            frame.position.set(sx - Math.sign(sx) * 0.01, 0.5 + wallH * 0.55, zz); g.add(frame);
        }
    }
    // ===== BAHNSTEIG & ZUGANG =====
    // Ein umlaufender Perron mit Geländer, Drehkreuzen am Eingang und einer
    // kleinen Vorhalle macht aus dem Kasten eine echte Liftstation.
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.16, d + 1.2), M.stone);
    deck.position.y = 0.44; deck.receiveShadow = true; g.add(deck);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.55 });
    // Geländer an den Längsseiten, Stirnseiten bleiben als Zugang frei
    for (const sx of [-1, 1]) {
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, d + 1.0), railMat);
        hand.position.set(sx * (w / 2 + 0.7), 1.06, 0); g.add(hand);
        const nP = Math.max(2, Math.round(d / 1.4));
        for (let i = 0; i <= nP; i++) {
            const zz = -(d + 1.0) / 2 + (i / nP) * (d + 1.0);
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.6, 6), railMat);
            post.position.set(sx * (w / 2 + 0.7), 0.78, zz); g.add(post);
        }
    }
    // ===== ZUGANG =====
    // Die Station steht LÄNGS zur Trasse: +Z zeigt zur Gegenstation, -Z ins
    // Gelände. Gäste kommen von der Geländeseite — Drehkreuze, Vordach und
    // Infotafel gehören deshalb auf die -Z-Seite, nicht Richtung Seil.
    const EZ = -(d / 2);                       // Einstiegsseite
    for (const ox of [-0.45, 0.45]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.95, 8), railMat);
        pillar.position.set(ox, 1.0, EZ - 0.45); g.add(pillar);
        for (let a2 = 0; a2 < 3; a2++) {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.035), railMat);
            arm.position.set(ox + Math.cos(a2 * 2.1) * 0.21, 1.05, EZ - 0.45 + Math.sin(a2 * 2.1) * 0.21);
            arm.rotation.y = -a2 * 2.1; g.add(arm);
        }
    }
    const entryRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.1, 1.5),
        new THREE.MeshStandardMaterial({ color: trimCol, roughness: 0.55 }));
    entryRoof.position.set(0, topY + 0.35, EZ - 0.6); g.add(entryRoof);
    for (const ox of [-(w / 2 + 0.35), w / 2 + 0.35]) {
        const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, topY - 0.1, 6), railMat);
        cp.position.set(ox, (topY + 0.3) / 2 + 0.2, EZ - 1.15); g.add(cp);
    }
    const infoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: 0x0a1a2e, emissiveIntensity: 0.6 }));
    infoPanel.position.set(w / 2 + 0.6, 1.25, EZ + 0.2); infoPanel.rotation.y = 0.35; g.add(infoPanel);
    // Warnbake und Mülleimer am Perron
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }));
    cone.position.set(-(w / 2 + 0.5), 0.72, d / 2 - 0.3); g.add(cone);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.42, 10), railMat);
    bin.position.set(w / 2 + 0.45, 0.73, d / 2 - 0.5); g.add(bin);

    // Dach: klassisch verschneites Satteldach ODER modernes Flachdach in der
    // Anlagenfarbe — der Seed entscheidet.
    let ridgeY;
    if (flatRoof) {
        const flat = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.14, d + 0.5),
            new THREE.MeshStandardMaterial({ color: trimCol, roughness: 0.5, metalness: 0.25 }));
        flat.position.y = topY + 0.07; flat.castShadow = true; g.add(flat);
        const snowCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.08, d + 0.3), M.snow);
        snowCap.position.y = topY + 0.18; g.add(snowCap);
        ridgeY = topY + 0.24;
    } else {
        const rW = w * 0.62, pitch = 0.5;
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(rW, 0.16, d + 0.5), gableMat);
        r1.position.set(-w * 0.21, topY + rW * 0.5 * Math.sin(pitch) * 0.5, 0); r1.rotation.z = pitch; r1.castShadow = true; g.add(r1);
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(rW, 0.16, d + 0.5), gableMat);
        r2.position.set(w * 0.21, topY + rW * 0.5 * Math.sin(pitch) * 0.5, 0); r2.rotation.z = -pitch; r2.castShadow = true; g.add(r2);
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, d + 0.5), M.woodDark);
        ridge.position.set(0, topY + rW * 0.5 * Math.sin(pitch), 0); g.add(ridge);
        ridgeY = topY + rW * 0.5 * Math.sin(pitch);
    }

    // ===== Details: Werbetafel, Stationsschild, Fahnen, Uhr, Lampen =====
    // Beleuchtete Werbetafel an der Längsseite
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, d * 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, emissive: 0x1e3a8a, emissiveIntensity: 0.35 }));
    board.position.set(w / 2 + 0.06, 0.5 + wallH * 0.62, 0); g.add(board);
    for (let i = 0; i < 3; i++) {   // angedeutete Schriftzeilen
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, d * (0.34 - i * 0.07)),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.6 }));
        line.position.set(w / 2 + 0.11, 0.5 + wallH * 0.62 + 0.2 - i * 0.19, 0); g.add(line);
    }
    // Stationsschild über dem Tor (Holztafel mit Rahmen)
    for (const zz of [d / 2 + 0.08, -(d / 2 + 0.08)]) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.5, w * 0.62), 0.34, 0.07), M.woodDark);
        sign.position.set(0, 0.5 + Math.min(1.5, wallH * 0.85) + 0.3, zz); g.add(sign);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.3, w * 0.52), 0.2, 0.03),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xcbd5e1, emissiveIntensity: 0.3 }));
        plate.position.set(0, 0.5 + Math.min(1.5, wallH * 0.85) + 0.3, zz + Math.sign(zz) * 0.05); g.add(plate);
    }
    // Zwei Fahnen auf dem First
    for (const [fz, col] of [[d * 0.32, null], [-d * 0.32, 0xf8fafc]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), M.metal);
        pole.position.set(0, ridgeY + 0.75, fz); g.add(pole);
        const flag = makeFlagCloth(0.56, 0.34, col === null ? { country: _levelCountry } : { color: col });
        flag.position.set(0, ridgeY + 1.28, fz); g.add(flag);
    }
    // Stationsuhr am Giebel
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.4 }));
    clock.rotation.x = Math.PI / 2; clock.position.set(0, ridgeY - 0.35, d / 2 + 0.1); g.add(clock);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.02), M.woodDark);
    hand.position.set(0, ridgeY - 0.29, d / 2 + 0.14); g.add(hand);
    // Warme Außenlampen neben den Toren
    for (const zz of [d / 2 + 0.05, -(d / 2 + 0.05)]) {
        for (const sx of [-w * 0.32, w * 0.32]) {
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), M.winGlow);
            lamp.position.set(sx, 0.5 + wallH * 0.8, zz); g.add(lamp);
        }
    }
    bakeGroup(g); bakeTint(g);          // rund 60 Einzelteile → eine Handvoll Netze
    g.rotation.y = yaw;
    g.userData.topY = topY;
    return g;
}

/**
 * LIFT-ANLAGE (Gondelbahn) zwischen Tal- und Bergstation.
 * a, b: THREE.Vector3 Stationen (y = Terrain).
 * groundYs: Array von Terrain-Y-Werten entlang der Strecke (0..1),
 *           damit das Seil dem Geländeprofil folgt (Gondeln nie im Berg).
 */
/**
 * UMLAUFKABINE – moderner Bausatz für 4er-, 6er- und 8er-Gondelbahnen.
 *
 * Statt eines Würfels mit aufgesetzten Scheiben: abgerundete Wanne in Wagenfarbe,
 * umlaufende getönte Panoramaverglasung, gewölbte Dachhaube, Gehänge mit Klemme,
 * Schürze unten und Skiköcher außen neben den Türen.
 *
 * Die Form wird EINMAL je Bahn gebaut; alle Kabinen teilen sich die Geometrien, und
 * jede Kabine besteht nur aus vier Teilen (Wagenfarbe, Glas, Anbauteile, Werbung) –
 * das sind deutlich weniger Zeichenaufrufe als bei der alten Kabine aus rund 18 Einzelteilen.
 * Ursprung ist die Klemme am Seil, die Kabine hängt darunter.
 */
/**
 * Kabinen-Design je Gebiet (Level-Id): Form (Wannenhöhe `tub`, Dachhöhe `roof`, Eckenradius `r`, alles als Anteil),
 * Dach in fester Farbe (`roofTint`, sonst Wagenfarbe), Zierstreifen um die Wanne (`stripe`) und das Farbpaar,
 * in dem die Kabinen abwechseln, solange der Spieler keine eigene Farbe wählt (`pair`).
 */
export const CABIN_LOOKS = {
    mittelgebirge: { tub: 0.50, roof: 0.22, r: 0.11, roofTint: 0xf1ead8, stripe: 0xf1ead8, pair: [0xb8322a, 0x2e7d4f] },   // Nostalgie: kantig, hohe Brüstung, cremefarbenes Dach
    vorland:       { tub: 0.42, roof: 0.20, r: 0.17, stripe: 0xf2f4f7, pair: [0x2f7fd0, 0xf2b20a] },
    schweiz:       { tub: 0.30, roof: 0.14, r: 0.22, roofTint: 0xc9d2dc, stripe: 0xf7f8fa, pair: [0xd81e2c, 0xd81e2c] },   // Panorama: tiefe Scheiben, rot mit weißem Band
    frankreich:    { tub: 0.36, roof: 0.18, r: 0.32, stripe: 0xd81e2c, pair: [0x1f4fa8, 0xeef1f5] },                         // rundlich
    alpen:         { tub: 0.40, roof: 0.20, r: 0.19, roofTint: 0x262c35, pair: [0xe04242, 0x3494db] },
    italien:       { tub: 0.38, roof: 0.18, r: 0.25, roofTint: 0xf4f5f7, pair: [0x1e9a5a, 0xd62f2f] },
    norwegen:      { tub: 0.44, roof: 0.18, r: 0.13, stripe: 0xf4f5f7, pair: [0x1f3f77, 0xb8232f] },
    rockies:       { tub: 0.34, roof: 0.20, r: 0.20, roofTint: 0x262c35, stripe: 0xe06a1c, pair: [0x1d2a3a, 0xe06a1c] },
    kanada:        { tub: 0.40, roof: 0.16, r: 0.18, stripe: 0xf4f5f7, pair: [0xc8102e, 0xeef1f5] },
    anden:         { tub: 0.48, roof: 0.20, r: 0.12, roofTint: 0xf1ead8, stripe: 0x7a3fb0, pair: [0xf2a900, 0x0e8f8a] },
    japan:         { tub: 0.30, roof: 0.16, r: 0.32, roofTint: 0xd4213a, pair: [0xf4f5f7, 0xd4213a] }                         // rund, viel Glas, rotes Dach
};
const CABIN_LOOK0 = { tub: 0.40, roof: 0.20, r: 0.19 };

/**
 * Platte mit abgerundetem Grundriss (Breite w quer, Tiefe d längs, Höhe h nach oben, Unterkante bei y = 0, mittig in x/z),
 * `bevel` rundet zusätzlich die Kanten oben und unten. Für Polster, Klemmen, Armlehnen.
 */
function roundSlab(w, d, h, r, bevel = 0, cs = 3, bs = 2) {
    w -= 2 * bevel; d -= 2 * bevel; r = Math.max(0.005, Math.min(r - bevel, w / 2 - 0.001, d / 2 - 0.001));
    const sh = new THREE.Shape(), x = -w / 2, y = -d / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
    sh.lineTo(x + w, y + d - r); sh.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    sh.lineTo(x + r, y + d); sh.quadraticCurveTo(x, y + d, x, y + d - r);
    sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.004, h - 2 * bevel), bevelEnabled: bevel > 0,
        bevelThickness: bevel, bevelSize: bevel, bevelSegments: bs, curveSegments: cs });
    g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
    return g;
}

function makeCabinKit({ big = false, small = false, adText = null, adColor = 0xffffff, adBg = 0x1d4ed8, look = null } = {}) {
    const LK = look || CABIN_LOOK0;
    const CW = big ? 1.12 : small ? 0.62 : 0.75;      // Breite (quer zur Fahrt)
    const CD = CW * 1.05;                              // Länge (in Fahrtrichtung)
    const CH = big ? 1.05 : small ? 0.74 : 0.85;       // Höhe
    const cabY = big ? -1.22 : -1.05;                  // Kabinenmitte unter dem Seil
    const bottom = cabY - CH / 2, top = cabY + CH / 2;
    const R = CW * LK.r;                               // Eckenradius des Grundrisses

    // Scheibe mit abgerundetem Grundriss, Unterkante bei y = 0. `bevel` rundet zusätzlich die Kanten oben/unten.
    // (Die Fase wächst nach außen – der Grundriss wird deshalb um sie verkleinert, damit w und d die Außenmaße bleiben.)
    const slab = (w, d, h, r, bevel = 0) => {
        w -= 2 * bevel; d -= 2 * bevel; r = Math.max(0.01, r - bevel);
        const sh = new THREE.Shape();
        const x = -w / 2, y = -d / 2;
        sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
        sh.lineTo(x + w, y + d - r); sh.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
        sh.lineTo(x + r, y + d); sh.quadraticCurveTo(x, y + d, x, y + d - r);
        sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
        const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.005, h - 2 * bevel), bevelEnabled: bevel > 0,
            bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 });
        g.rotateX(-Math.PI / 2);                       // Grundriss auf den Boden legen, Höhe nach oben
        g.translate(0, bevel, 0);
        return g;
    };
    const plain = (g) => (g.index ? g.toNonIndexed() : g);
    const at = (g, x, y, z) => { g.translate(x, y, z); return plain(g); };
    // Eckfarbe für Teile, die sich ein Material teilen (Anbauteile in Silber, Anthrazit, bunt)
    const tint = (g, hex) => {
        const c = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        return g;
    };

    // ----- Wagenfarbe: Wanne, Dachhaube, vier Ecksäulen -----
    const hShell = CH * LK.tub, hRoof = CH * LK.roof;
    const hGlass = CH - hShell - hRoof + CH * 0.10;        // Scheibenband, greift oben und unten etwas unter
    const post = CW * 0.075;
    const roofGeo0 = at(slab(CW * 0.98, CD * 0.98, hRoof, R, Math.min(CH * 0.06, hRoof * 0.3)), 0, top - hRoof, 0);
    const bodyParts = [at(slab(CW, CD, hShell, R, CH * 0.035), 0, bottom, 0)];
    if (LK.roofTint == null) bodyParts.push(roofGeo0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        bodyParts.push(at(new THREE.BoxGeometry(post, hGlass - CH * 0.04, post), sx * (CW / 2 - post * 0.75 - R * 0.12), bottom + hShell - CH * 0.03 + (hGlass - CH * 0.04) / 2, sz * (CD / 2 - post * 0.75 - R * 0.12)));
    }
    // Fensterpfosten: teilen das umlaufende Glasband in einzelne Scheiben (Längsseiten zwei, Stirnseiten einer)
    const mH = hGlass - CH * 0.06, mY = bottom + hShell - CH * 0.03 + mH / 2 + CH * 0.01;
    for (const sx of [-1, 1]) for (const zf of (big ? [-0.16, 0.16] : [-0.15, 0.15])) {
        bodyParts.push(at(new THREE.BoxGeometry(0.028, mH, post * 0.55), sx * (CW * 0.4775 + 0.008), mY, zf * CD));
    }
    for (const sz of [-1, 1]) bodyParts.push(at(new THREE.BoxGeometry(post * 0.55, mH, 0.028), 0, mY, sz * (CD * 0.4775 + 0.008)));
    const bodyGeo = mergeGeometries(bodyParts);

    // ----- Verglasung: ein umlaufendes Band zwischen Wanne und Dach -----
    const glassGeo = at(slab(CW * 0.955, CD * 0.955, hGlass, R * 0.95), 0, bottom + hShell - CH * 0.04, 0);

    // ----- Anbauteile (ein Material, Farbe je Teil) -----
    const SILVER = 0xc9d2dc, DARK = 0x262c35;
    const det = [];
    if (LK.roofTint != null) det.push(tint(roofGeo0, LK.roofTint));                       // Dach in fester Farbe
    if (LK.stripe != null && !adText) det.push(tint(at(slab(CW * 1.012, CD * 1.012, hShell * 0.2, R * 1.01), 0, bottom + hShell * 0.42, 0), LK.stripe));
    if (LK.stripe != null && adText) det.push(tint(at(slab(CW * 1.012, CD * 1.012, hShell * 0.09, R * 1.01), 0, bottom + hShell * 0.84, 0), LK.stripe));
    // Zierleiste unter dem Fensterband und Schürze am Boden
    det.push(tint(at(slab(CW * 1.025, CD * 1.025, 0.03, R * 1.02), 0, bottom + hShell - 0.015, 0), SILVER));
    det.push(tint(at(slab(CW * 1.035, CD * 1.035, 0.055, R * 1.03), 0, bottom + 0.012, 0), DARK));
    // Türfugen an beiden Längsseiten (die große Kabine hat Doppeltüren)
    for (const sx of [-1, 1]) for (const dz of (big ? [-CD * 0.2, CD * 0.2] : [0])) {
        det.push(tint(at(new THREE.BoxGeometry(0.014, CH * 0.78, 0.022), sx * (CW / 2 + 0.003), cabY - CH * 0.02, dz), DARK));
    }
    // Gehänge: Joch auf dem Dach, Tragarm, Kopf und Klemme mit Rollen am Seil
    det.push(tint(at(new THREE.BoxGeometry(CW * 0.46, 0.05, 0.09), 0, top + 0.02, 0), SILVER));
    const armLen = Math.max(0.1, -top - 0.16);
    det.push(tint(at(new THREE.CylinderGeometry(big ? 0.034 : 0.027, big ? 0.05 : 0.04, armLen, 8), 0, top + 0.04 + armLen / 2, 0), SILVER));
    det.push(tint(at(new THREE.BoxGeometry(0.15, 0.13, 0.30), 0, -0.10, 0), DARK));
    det.push(tint(at(new THREE.BoxGeometry(0.18, 0.11, 0.36), 0, 0, 0), SILVER));
    for (const rz of [-0.12, 0.12]) {
        const roll = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10); roll.rotateX(Math.PI / 2);
        det.push(tint(at(roll, 0, 0.02, rz), DARK));
    }
    // Skiköcher außen neben den Türen – mit ein paar Paar Ski darin
    const SKI = [0xe23b3b, 0xf5b60a, 0x2f8fd6, 0x22a06b, 0xf2f4f7, 0xf97316];
    let skiNo = 0;
    for (const sx of [-1, 1]) {
        const rx = sx * (CW / 2 + 0.05), rz = CD * 0.29;
        det.push(tint(at(new THREE.BoxGeometry(0.075, CH * 0.20, CD * 0.26), rx, bottom + hShell * 0.62, rz), DARK));
        for (let k = 0; k < 3; k++) {
            const ski = new THREE.BoxGeometry(0.018, CH * 0.62, 0.034);
            det.push(tint(at(ski, rx + sx * 0.012, bottom + hShell * 0.62 + CH * 0.24, rz - CD * 0.08 + k * CD * 0.08), SKI[skiNo++ % SKI.length]));
        }
    }
    const detFar = det.slice();                // was die Kabine aus der Ferne trägt (Dach, Streifen, Leisten, Gehänge)
    // Innenraum, durch die Scheiben zu sehen: zwei Sitzbänke mit Lehne an den Stirnseiten
    const SEAT = 0x39414c;
    for (const sz of [-1, 1]) {
        det.push(tint(at(new THREE.BoxGeometry(CW * 0.78, 0.05, CD * 0.17), 0, bottom + hShell + 0.03, sz * CD * 0.34), SEAT));
        det.push(tint(at(new THREE.BoxGeometry(CW * 0.78, CH * 0.3, 0.035), 0, bottom + hShell + CH * 0.15, sz * CD * 0.43), SEAT));
    }
    // Lüfter auf dem Dach
    det.push(tint(at(slab(CW * 0.34, CD * 0.2, 0.05, 0.04, 0.012), 0, top - 0.004, -CD * 0.24), DARK));
    const detailGeo = mergeGeometries(det), detailFar = mergeGeometries(detFar);

    // ----- Werbebanderole auf der Wanne (vier Seiten, ein Teil) -----
    let adGeo = null, adMat = null;
    if (adText) {
        const planes = [];
        const hAd = hShell * 0.52, yAd = bottom + hShell * 0.50;
        for (const [ax, az, ry, w] of [[CW / 2 + 0.006, 0, Math.PI / 2, CD - 2 * R], [-CW / 2 - 0.006, 0, -Math.PI / 2, CD - 2 * R],
                                       [0, CD / 2 + 0.006, 0, CW - 2 * R], [0, -CD / 2 - 0.006, Math.PI, CW - 2 * R]]) {
            const pl = new THREE.PlaneGeometry(w, hAd); pl.rotateY(ry);
            planes.push(at(pl, ax, yAd, az));
        }
        adGeo = mergeGeometries(planes);
        adMat = new THREE.MeshBasicMaterial({ map: makeLabelTexture(adText, adColor, adBg), transparent: true });
    }

    // Materialien: Glas und Anbauteile einmal je Bahn, die Wagenfarbe je Farbton
    // Dunkel getönt und nur leicht spiegelnd – mit viel Metallanteil spiegelte die Scheibe
    // den hellen Schnee und wirkte milchig statt gläsern.
    const glassMat = new THREE.MeshStandardMaterial({
        color: 0x15202b, roughness: 0.10, metalness: 0.15,
        transparent: true, opacity: 0.84
    });
    glassMat.userData.isWindow = true;                 // glimmt nachts warm (Innenlicht)
    const detailMat = shine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }), 0.7);
    // Wagenfarbe: EIN weißes Material, die Farbe jeder Kabine kommt als Instanzfarbe dazu (siehe instanceCarriers)
    const bodyMatW = shine(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.3 }), 0.55);

    return {
        /** Hängt eine Kabine in der Farbe `hex` an die Gruppe `gg` (Ursprung = Klemme am Seil). */
        attach(gg, hex) {
            const body = new THREE.Mesh(bodyGeo, bodyMatW); body.castShadow = true; body.userData.tint = hex; gg.add(body);
            const dm = new THREE.Mesh(detailGeo, detailMat); dm.userData.far = detailFar; gg.add(dm);
            const glass = new THREE.Mesh(glassGeo, glassMat); glass.renderOrder = 1; gg.add(glass);
            if (adGeo) gg.add(new THREE.Mesh(adGeo, adMat));
        },
        // Gäste stehen auf dem KABINENBODEN und werden auf Innenhöhe skaliert – eine
        // ungeschrumpfte Figur (~1.55 hoch) passt in die Kabine nicht hinein.
        seatInfo: {
            seats: big ? 8 : small ? 4 : 6,
            y: bottom + 0.05,
            spread: CW * 0.28,
            rows: 2, rowGap: CD * 0.25,
            scale: Math.min(1, (CH * 0.84) / 1.55)
        }
    };
}

/**
 * Sessel als Bausatz: Gehänge mit Bügel zu beiden Sitzseiten, Sitzschale mit Lehne, Polster je Platz in der Farbe
 * der Bahn, Schließbügel mit Fußraste, auf Wunsch Wetterschutzhaube. Alle festen Teile je Material verschmolzen.
 * Ursprung = Seilklemme; die Sitzfläche liegt bei y ≈ −0.72 (passt zu `seatInfo.y`).
 */
function makeChairKit(nSeats, sw, color, bubble) {
    const frame = [], shellG = [], pads = [];
    // Alle Teile ohne Index und ohne UV, damit sie sich verschmelzen lassen
    const prep = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (q.attributes.uv1) q.deleteAttribute('uv1'); return q; };
    const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const q = prep(geo);
        q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
        list.push(q);
    };
    const tube = (r, len) => new THREE.CylinderGeometry(r, r, len, 6);
    const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
    // Gebogenes Rohr durch die Punkte (sanfte Kurve, sechskantig – aus der Nähe rund genug, aus der Ferne billig)
    const pipe = (list, pts, r, tub = 0) => list.push(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), tub || pts.length * 3, r, 6, false)));
    // Gerades Rohr von p nach q
    const rod = (list, p, q, r, seg = 6) => {
        const a = V(p), b = V(q), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
        g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        list.push(prep(g));
    };
    const hw = sw / 2 + 0.035;
    // ----- Klemme am Seil: Gehäuse, Deckel, zwei Laufrollen -----
    put(frame, roundSlab(0.17, 0.42, 0.13, 0.05, 0.02), 0, -0.08, 0);
    put(frame, new THREE.BoxGeometry(0.08, 0.05, 0.3), 0, 0.07, 0);
    for (const rz of [-0.12, 0.12]) put(frame, new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), 0, 0.03, rz, 0, 0, Math.PI / 2);
    // ----- Gehänge: vom Seil hinter die Lehne gekröpft, dort ein Querträger -----
    pipe(frame, [[0, -0.06, 0], [0, -0.2, -0.02], [0, -0.3, -0.14], [0, -0.37, -0.33], [0, -0.44, -0.39]], 0.032, 14);
    rod(frame, [-hw, -0.44, -0.39], [hw, -0.44, -0.39], 0.03);
    put(frame, roundSlab(0.2, 0.12, 0.1, 0.03, 0.015), 0, -0.49, -0.39);          // Knotenblech am Querträger
    for (const sx of [-1, 1]) {
        // Seitenrahmen: vom Querträger hinter der Lehne hinunter und unter dem Sitz nach vorn
        pipe(frame, [[sx * hw, -0.44, -0.39], [sx * hw, -0.62, -0.36], [sx * hw, -0.78, -0.24], [sx * hw, -0.81, -0.04], [sx * hw, -0.8, 0.2]], 0.026, 14);
        // Armlehne mit Stütze vorn
        pipe(frame, [[sx * hw, -0.6, -0.33], [sx * hw, -0.565, -0.08], [sx * hw, -0.575, 0.17]], 0.022, 8);
        rod(frame, [sx * hw, -0.575, 0.17], [sx * hw, -0.8, 0.2], 0.02);
        put(shellG, roundSlab(0.07, 0.36, 0.035, 0.03, 0.012), sx * hw, -0.565, -0.07);
        // Schließbügel: Drehlager oben an der Lehne, über die Köpfe nach vorn auf Brusthöhe
        const bx = sx * (hw + 0.04);
        put(frame, new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), bx, -0.44, -0.37, 0, 0, Math.PI / 2);
        pipe(frame, [[bx, -0.44, -0.37], [bx, -0.33, -0.13], [bx, -0.38, 0.13], [bx, -0.5, 0.31]], 0.022, 12);
    }
    // Querträger unter dem Sitz
    rod(frame, [-hw, -0.805, -0.02], [hw, -0.805, -0.02], 0.022);
    rod(frame, [-hw, -0.8, 0.19], [hw, -0.8, 0.19], 0.02);
    // Bügel vorn, Streben hinunter zur Fußraste, Fußraste mit Gummiauflage je Platz
    rod(frame, [-hw - 0.04, -0.5, 0.31], [hw + 0.04, -0.5, 0.31], 0.024, 8);
    const strut = Math.min(sw * 0.32, 0.6);
    for (const x of [-strut, strut]) pipe(frame, [[x, -0.5, 0.31], [x, -0.82, 0.35], [x, -1.14, 0.41]], 0.02, 8);
    rod(frame, [-sw * 0.44, -1.15, 0.41], [sw * 0.44, -1.15, 0.41], 0.022);
    const pw = sw / nSeats;
    for (let k = 0; k < nSeats; k++) put(shellG, new THREE.BoxGeometry(pw * 0.5, 0.018, 0.08), -sw / 2 + pw * (k + 0.5), -1.13, 0.41);
    // ----- Sitzschale: EIN gebogenes Kunststoffteil von der Sitzvorderkante bis über die Lehne -----
    {
        const line = new THREE.SplineCurve([[0.25, -0.795], [0.22, -0.762], [0.12, -0.755], [-0.12, -0.755], [-0.22, -0.73], [-0.26, -0.64], [-0.29, -0.46], [-0.31, -0.3]]
            .map(([z, y]) => new THREE.Vector2(-z, y))).getPoints(22);
        const out = [], inn = [], t = 0.02;
        for (let i = 0; i < line.length; i++) {
            const p0 = line[Math.max(0, i - 1)], p1 = line[Math.min(line.length - 1, i + 1)];
            const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
            out.push(new THREE.Vector2(line[i].x + nx * t, line[i].y + ny * t));
            inn.push(new THREE.Vector2(line[i].x - nx * t, line[i].y - ny * t));
        }
        const sh = new THREE.Shape([...out, ...inn.reverse()]);
        const g = new THREE.ExtrudeGeometry(sh, { depth: sw, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 });
        g.rotateY(Math.PI / 2); g.translate(-sw / 2, 0, 0);
        shellG.push(prep(g));
    }
    // ----- Polster je Platz: Sitz- und Rückenkissen mit runden Kanten -----
    for (let k = 0; k < nSeats; k++) {
        const x = -sw / 2 + pw * (k + 0.5);
        put(pads, roundSlab(pw * 0.86, 0.39, 0.055, 0.06, 0.02, 2, 1), x, -0.735, 0.02);
        const back = roundSlab(pw * 0.86, 0.05, 0.4, 0.025, 0.018, 2, 1);
        back.rotateX(-0.15);
        put(pads, back, x, -0.7, -0.215);
    }
    // ----- Fernform: dieselben Umrisse aus wenigen Kisten und Stäben (ab rund 45 Einheiten, siehe instanceCarriers) -----
    const fF = [], sF = [], pF = [];
    rod(fF, [0, -0.05, 0], [0, -0.44, -0.36], 0.032, 4);
    rod(fF, [-hw, -0.44, -0.39], [hw, -0.44, -0.39], 0.03, 4);
    for (const sx of [-1, 1]) { rod(fF, [sx * hw, -0.44, -0.39], [sx * hw, -0.8, -0.2], 0.026, 4); rod(fF, [sx * hw, -0.8, -0.2], [sx * hw, -0.8, 0.2], 0.026, 4); }
    rod(fF, [-hw, -0.5, 0.31], [hw, -0.5, 0.31], 0.024, 4);
    for (const x of [-strut, strut]) rod(fF, [x, -0.5, 0.31], [x, -1.14, 0.41], 0.02, 4);
    rod(fF, [-sw * 0.44, -1.15, 0.41], [sw * 0.44, -1.15, 0.41], 0.022, 4);
    put(fF, new THREE.BoxGeometry(0.16, 0.13, 0.4), 0, -0.02, 0);
    put(sF, new THREE.BoxGeometry(sw, 0.045, 0.48), 0, -0.76, 0.02);
    put(sF, new THREE.BoxGeometry(sw, 0.48, 0.045), 0, -0.5, -0.29, -0.15);
    put(pF, new THREE.BoxGeometry(sw * 0.96, 0.05, 0.38), 0, -0.71, 0.03);
    put(pF, new THREE.BoxGeometry(sw * 0.96, 0.4, 0.045), 0, -0.5, -0.24, -0.15);
    const parts = [
        [mergeGeometries(frame), LIFT.frameMove || LIFT.frame, true, mergeGeometries(fF)],
        [mergeGeometries(shellG), new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.55, metalness: 0.05 }), true, mergeGeometries(sF)],
        [mergeGeometries(pads), new THREE.MeshStandardMaterial({ color, roughness: 0.72 }), false, mergeGeometries(pF)],
    ];
    if (bubble) {
        // Wetterschutzhaube (geschlossen): getönte Schale mit dem Seitenriss einer echten Haube – hinter der Lehne hoch, flach über
        // die Köpfe, vorn bis vor die Knie hinunter –, über die Sesselbreite gezogen und an den Enden eingerundet. Dazu Rahmen:
        // Bügel an beiden Enden und zwischen den Plätzen, Rohr an Vorder- und Hinterkante, Drehlager an der Seite.
        const prof = new THREE.CatmullRomCurve3([[-0.30, -0.78], [-0.37, -0.52], [-0.30, -0.27], [-0.08, -0.13], [0.20, -0.17], [0.42, -0.36], [0.53, -0.62], [0.52, -0.88]]
            .map(([z, y]) => new THREE.Vector3(0, y, z))).getPoints(18);
        const hw = sw / 2 + 0.07, cy = -0.52, cz = 0.08;
        // Ringe quer: innen volle Form, die letzten 0,16 je Seite ziehen sich zur Mitte des Seitenrisses zusammen
        const xs = [];
        for (const e of [1, 0.92, 0.72, 0.4]) xs.push([-hw + 0.16 * (1 - Math.sqrt(1 - e * e)), 1 - 0.34 * e * e]);
        const mid = Math.max(2, Math.round(sw / 0.4));
        for (let k = 0; k <= mid; k++) xs.push([-hw + 0.16 + (2 * hw - 0.32) * k / mid, 1]);
        for (const e of [0.4, 0.72, 0.92, 1]) xs.push([hw - 0.16 * (1 - Math.sqrt(1 - e * e)), 1 - 0.34 * e * e]);
        const pos = [], idx = [], np = prof.length;
        for (const [x, k] of xs) for (const q of prof) pos.push(x, cy + (q.y - cy) * k, cz + (q.z - cz) * k);
        for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < np - 1; b++) {
            const i0 = a * np + b, i1 = i0 + np;
            idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1);
        }
        for (const a of [0, xs.length - 1]) {                    // Stirnseiten schließen
            const c = pos.length / 3, [x, k] = xs[a]; pos.push(x, cy, cz);
            for (let b = 0; b < np - 1; b++) idx.push(c, a * np + b, a * np + b + 1);
            void k;
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        parts.push([geo, LIFT.bubble, false]);
        // Rahmen der Haube
        const ribs = [], rib = (x) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof.map(q => new THREE.Vector3(x, q.y, q.z))), 16, 0.016, 5, false); ribs.push(g.toNonIndexed()); };
        rib(-hw + 0.17); rib(hw - 0.17);
        for (let k = 2; k < nSeats; k += 2) rib(-sw / 2 + (sw / nSeats) * k);
        const p0 = prof[0], p1 = prof[np - 1];
        put(ribs, tube(0.02, 2 * hw - 0.3), 0, p1.y, p1.z, 0, 0, Math.PI / 2);                       // Vorderkante
        put(ribs, tube(0.018, 2 * hw - 0.3), 0, p0.y, p0.z, 0, 0, Math.PI / 2);                      // Hinterkante
        for (const sx of [-1, 1]) put(ribs, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), sx * (hw - 0.02), -0.56, -0.2, 0, 0, Math.PI / 2);   // Drehlager
        for (const g of ribs) g.deleteAttribute('uv');
        const rg = mergeGeometries(ribs); parts[0][0] = mergeGeometries([parts[0][0], rg]);
    }
    return { parts };
}

/**
 * FAHRZEUGE ALS INSTANZEN (Dez. 2026, „viel gebaut, dann stockt es“): Sessel, Kabinen und Bügel einer Bahn werden je Bauteil in EINEM
 * Aufruf gezeichnet – vorher waren es drei bis sieben Netze je Fahrzeug, bei 14 Bahnen rund 2.000 Aufrufe je Bild. Die Fahrzeuge
 * bleiben als Gruppen bestehen (Ort, Drehung, Sitzplätze, Innenraum beim Mitfahren, Bauch der Kabine für `fitCabin`); ihre eigenen
 * Netze sind nur noch unsichtbare Vorlagen. `sync()` überträgt je Bild die Lage jeder Gruppe auf die Instanzen. Teile, die sich je
 * Fahrzeug bewegen (Seil und Bügel des Schlepplifts), tragen `userData.dyn`; Teile mit `userData.tint` bekommen diese Farbe als
 * Instanzfarbe. Alle Fahrzeuge einer Bahn müssen gleich aufgebaut sein (gleiche Teile in gleicher Reihenfolge).
 */
function instanceCarriers(group, cars, sphere, nearR = 45) {
    if (!cars.length) return null;
    const slots = [], col = new THREE.Color();
    const mk = (geo, mat, o) => {
        const im = new THREE.InstancedMesh(geo, mat, cars.length);
        im.castShadow = o.castShadow; im.receiveShadow = o.receiveShadow; im.renderOrder = o.renderOrder;
        im.boundingSphere = sphere.clone();
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.userData.noLod = true;
        group.add(im);
        return im;
    };
    cars[0].mesh.children.forEach((o, k) => {
        if (!o.isMesh) return;
        for (const cr of cars) { const q = cr.mesh.children[k]; if (!q || q.geometry !== o.geometry || q.material !== o.material) return; }
        o.updateMatrix();
        const s = { k, im: mk(o.geometry, o.material, o), far: o.userData.far ? mk(o.userData.far, o.material, o) : null,
                    dyn: !!o.userData.dyn, local: o.matrix.clone(), cols: null };
        if (o.userData.tint != null) {
            s.cols = new Float32Array(cars.length * 3);
            cars.forEach((cr, i) => col.setHex(cr.mesh.children[k].userData.tint).toArray(s.cols, i * 3));
            for (const im of [s.im, s.far]) if (im) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cars.length * 3), 3);
        }
        slots.push(s);
        for (const cr of cars) cr.mesh.children[k].visible = false;
    });
    if (!slots.length) return null;
    const anyFar = slots.some(s => s.far);
    const m = new THREE.Matrix4(), inv = new THREE.Matrix4(), cam = new THREE.Vector3();
    const R2 = nearR * nearR;
    return {
        slots,
        sync() {
            // Abstand zur Kamera im Raum der Bahn (die Gruppe wächst beim Bau über ihren Maßstab)
            let haveCam = anyFar && CARRIER_VIEW.ok;
            if (haveCam) { group.updateWorldMatrix(true, false); inv.copy(group.matrixWorld).invert(); cam.copy(CARRIER_VIEW.pos).applyMatrix4(inv); }
            for (const s of slots) { s.nN = 0; s.nF = 0; }
            for (let i = 0; i < cars.length; i++) {
                const g = cars[i].mesh;
                if (!g.visible) continue;
                g.updateMatrix();
                const near = !haveCam || g.position.distanceToSquared(cam) < R2;
                for (const s of slots) {
                    const im = near || !s.far ? s.im : s.far;
                    const j = im === s.im ? s.nN++ : s.nF++;
                    if (s.dyn) { const c = g.children[s.k]; c.updateMatrix(); m.multiplyMatrices(g.matrix, c.matrix); }
                    else m.multiplyMatrices(g.matrix, s.local);
                    m.toArray(im.instanceMatrix.array, j * 16);
                    if (s.cols) { const a = im.instanceColor.array; a[j * 3] = s.cols[i * 3]; a[j * 3 + 1] = s.cols[i * 3 + 1]; a[j * 3 + 2] = s.cols[i * 3 + 2]; }
                }
            }
            for (const s of slots) for (const [im, n] of [[s.im, s.nN], [s.far, s.nF]]) {
                if (!im) continue;
                im.count = n; im.visible = n > 0;
                im.instanceMatrix.needsUpdate = true;
                if (im.instanceColor) im.instanceColor.needsUpdate = true;
            }
        }
    };
}

/** Wo die Kamera steht (Welt) – je Bild von der Szene gesetzt; danach wählt instanceCarriers nahe oder ferne Fahrzeugform. */
const CARRIER_VIEW = { ok: false, pos: new THREE.Vector3() };
export function setCarrierView(p) { CARRIER_VIEW.pos.copy(p); CARRIER_VIEW.ok = true; }

export function makeLift(a, b, groundYs = null, opts = {}) {
    const group = new THREE.Group();
    // Seilabstand von der Mitte: breite Sessel (6er, 8er) brauchen mehr, sonst streifen sich Berg- und Talfahrt
    const GA = opts.chair && (opts.seats || 4) >= 6 ? (0.37 * opts.seats + 0.05) / 2 + 0.12 : 0.7;
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const nd = dir.clone().normalize();
    const perp = new THREE.Vector3(-nd.z, 0, nd.x);
    // Seilhöhe über Grund. Die Bäume werden bis rund 2,4 Einheiten hoch —
    // Kabinen und Sessel müssen also klar darüber schweben, sonst hängen sie
    // optisch in den Wipfeln. Schlepplifte bleiben bewusst niedrig, weil man
    // dort am Boden mitgezogen wird.
    const clearance = opts.kind === 'tbar' || opts.kind === 'platter' ? 2.75
        : opts.chair ? 5.2 : 6.2;

    // Stationen (Chalet-Hütte, längs zur Trasse ausgerichtet)
    const yaw = Math.atan2(nd.x, nd.z);
    const mkStation = (p) => {
        // Seed aus der Weltposition: dieselbe Bahn bekommt an beiden Stationen
        // denselben Stil, verschiedene Bahnen sehen verschieden aus.
        const seed = Math.round(Math.abs(a.x * 13.7) + Math.abs(a.z * 7.3));
        // Nur Bodenlifte behalten die Hütte; Sessel- und Kabinenbahnen bekommen unten bei der Stationshalle
        // Bahnsteig und Kommandoraum (die Hütte stand dort unter der Haube und stach mit dem Giebel hinein).
        if (!(opts.kind === 'tbar' || opts.kind === 'platter')) return;
        const house = stationHouse(2.6, 3.2, 1.4, yaw, seed);
        house.position.copy(p); group.add(house);
    };
    mkStation(a); mkStation(b);

    // ===== SEIL-HÖHENPROFIL =====
    // Das Seil zieht NICHT als Sehne zum Gipfel durch, sondern folgt dem
    // Gelände. Die Stützen haben eine bauartabhängige Maximalhöhe: über einer
    // Senke kann das Seil also nur so weit "abkürzen", wie die Masten reichen.
    const maxMast = opts.maxMast ?? 9;               // max. Stützenhöhe über Grund
    const N = Math.max(8, Math.floor(len / 4));
    // An den STATIONEN läuft das Seil auf Einstiegshöhe herunter — die Kabinen
    // fahren also in die Station ein, statt hoch darüber zu schweben. Erst
    // dahinter steigt es auf die volle Trassenhöhe.
    const STATION_Y = 2.9;
    const rampT = Math.min(0.32, 16 / Math.max(1, len));   // Länge der Einfahrt
    const stationBlend = (t) => {
        const e = Math.min(1, Math.min(t, 1 - t) / rampT);
        return e * e * (3 - 2 * e);                        // 0 = Station, 1 = freie Strecke
    };
    const cableA = a.y + STATION_Y, cableB = b.y + STATION_Y;
    const groundAt = (t) => {
        if (groundYs && groundYs.length) {
            return groundYs[Math.min(groundYs.length - 1, Math.round(t * (groundYs.length - 1)))];
        }
        return a.clone().lerp(b, t).y;
    };
    const pts = [];
    const gnd = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N;
        const base = a.clone().lerp(b, t);
        // höchster Boden rund um diesen Punkt (auch quer zur Trasse) – nicht nur der eine Messwert
        const groundY = trackGroundMax(groundYs, t - 0.5 / N, t + 0.5 / N, groundAt(t));
        gnd.push(groundY);
        // Höhe über Grund: an den Stationen niedrig, auf der Strecke hoch
        const sm = stationBlend(t);
        let y = groundY + STATION_Y + (clearance - STATION_Y) * sm;
        // an den Enden exakt auf die Stationskabelhöhe ziehen
        const endY = cableA + (cableB - cableA) * t;
        y = endY + (y - endY) * sm;
        pts.push(new THREE.Vector3(base.x, y, base.z));
    }
    // Glätten (Seile knicken nicht), dabei aber in den erlaubten Korridor
    // zwängen: nie unter Grund+clearance, nie über Grund+maxMast.
    for (let k = 0; k < 14; k++) {
        for (let i = 1; i < pts.length - 1; i++) {
            pts[i].y = pts[i].y * 0.35 + (pts[i - 1].y + pts[i + 1].y) * 0.325;
            // Der erlaubte Korridor folgt derselben Ein-/Ausfahrtskurve —
            // sonst würde die Glättung das Seil an den Stationen wieder hochziehen.
            const sm = stationBlend(i / N);
            const lo = gnd[i] + STATION_Y + (clearance - STATION_Y) * sm;
            const hi = gnd[i] + Math.max(STATION_Y + 0.4, maxMast * sm + STATION_Y * (1 - sm));
            if (pts[i].y < lo) pts[i].y = lo;
            if (pts[i].y > hi) pts[i].y = hi;
        }
    }
    // ===== SEIL HÄNGT IN DEN MASTEN =====
    // Ein Tragseil folgt nicht dem Gelände, sondern spannt sich von Stütze zu
    // Stütze und hängt dazwischen durch. Die Mastpositionen werden deshalb
    // ZUERST festgelegt, das Seil wird an ihnen aufgehängt und in jedem Feld
    // mit einem Durchhang versehen.
    // Stützenabstand je Bauart: Schleppen brauchen viele kurze Felder,
    // Kabinenbahnen deutlich weniger.
    const surfaceKind = opts.kind === 'tbar' || opts.kind === 'platter';
    const chair0 = !!opts.chair;
    const groundFn = typeof opts.groundFn === 'function' ? opts.groundFn : null;   // Bodenhöhe an einem Weltpunkt (Szene)
    const spanLen = surfaceKind ? 7 : 14;
    const nP = Math.max(2, Math.floor(len / spanLen));
    const anchors = [];                       // {t, y} je Aufhängepunkt
    anchors.push({ t: 0, y: pts[0].y });
    for (let i = 1; i < nP; i++) {
        const t = i / nP;
        const idx = Math.min(N, Math.round(t * N));
        anchors.push({ t, y: pts[idx].y });
    }
    anchors.push({ t: 1, y: pts[N].y });
    // Seilverlauf neu aufbauen: zwischen den Aufhängepunkten geradlinig,
    // minus einem sinusförmigen Durchhang (gute Näherung der Kettenlinie).
    // Durchhang je Feld — bei Schlepp-/Tellerliften FAST NULL, sonst hingen
    // die Bügel im Schnee (das Seil liegt dort nur 2.4 über Grund).
    const SAG = surfaceKind
        ? Math.min(0.10, len / nP * 0.006)
        : Math.min(1.4, len / nP * 0.055);
    const hang = () => {
        for (let i = 0; i <= N; i++) {
            const t = i / N;
            let k = 0;
            while (k < anchors.length - 2 && anchors[k + 1].t < t) k++;
            const A = anchors[k], Bp = anchors[k + 1];
            const f = (t - A.t) / ((Bp.t - A.t) || 1);
            const yLine = A.y + (Bp.y - A.y) * f;
            // an den Stationen kein Durchhang (dort läuft das Seil aufs Rad)
            const edge = Math.min(1, Math.min(t, 1 - t) / 0.06);
            pts[i].y = yLine - Math.sin(Math.PI * Math.max(0, Math.min(1, f))) * SAG * edge;
        }
    };
    // ===== NIE IN DEN BODEN =====
    // Zwischen zwei Stützen läuft das Seil gerade und hängt durch – über einer Kuppe läge es damit zu tief, und
    // Kabinen, Sessel und Bügel tauchten in den Schnee. Deshalb wird das fertige Seil gegen den Boden geprüft:
    // wo der Mindestabstand fehlt, kommt genau dort eine weitere Stütze hin (auf der Kuppe, wie in echt) oder die
    // nächste wird höher. Das wiederholt sich, bis das ganze Seil frei hängt.
    const needAt = (i) => gnd[i] + STATION_Y + (clearance - STATION_Y) * stationBlend(i / N);
    for (const an of anchors) if (an.t > 0 && an.t < 1) an.y += SAG;       // Luft für den Durchhang
    const minGap = Math.max(1 / N, (surfaceKind ? 3 : 5) / Math.max(1, len));
    for (let pass = 0; pass < 60; pass++) {
        hang();
        let wi = -1, wd = 0.04;
        for (let i = 1; i < N; i++) { const d = needAt(i) - pts[i].y; if (d > wd) { wd = d; wi = i; } }
        if (wi < 0) break;
        const t = wi / N;
        let k = 0;
        while (k < anchors.length - 2 && anchors[k + 1].t < t) k++;
        const A = anchors[k], Bp = anchors[k + 1];
        const nearA = t - A.t < minGap && k > 0, nearB = Bp.t - t < minGap && k + 1 < anchors.length - 1;
        if (nearA || nearB) (nearA && (!nearB || t - A.t <= Bp.t - t) ? A : Bp).y += wd + 0.12;
        else if (t - A.t < minGap || Bp.t - t < minGap) {
            // direkt hinter einer Station: die erste Stütze im Feld anheben (oder eine setzen, wenn es keine gibt)
            const other = t - A.t < minGap ? Bp : A;
            if (other.t > 0 && other.t < 1) other.y += wd * 2 + 0.2;
            else anchors.splice(k + 1, 0, { t, y: needAt(wi) + 0.12 });
        } else anchors.splice(k + 1, 0, { t, y: needAt(wi) + SAG * 0.3 + 0.12 });
    }
    hang();
    for (let i = 1; i < N; i++) pts[i].y = Math.max(pts[i].y, needAt(i));     // letzte Sicherung
    const curve = new THREE.CatmullRomCurve3(pts);
    // Masthöhen aus denselben Aufhängepunkten — dadurch endet jede Stütze
    // GENAU dort, wo das Seil sie berührt.
    const mastTops = anchors.slice(1, -1).map(an => {
        const p = a.clone().lerp(b, an.t);
        return { t: an.t, x: p.x, y: an.y, z: p.z };
    });

    // ===== UMLENKRÄDER (Bullräder) an Tal- und Bergstation =====
    const stationWheels = [];
    const buildHead = (cp, base) => {
        // Tragmast von der Station hoch zum Rad
        const foot = opts.kind === 'tbar' || opts.kind === 'platter' ? 1.3 : 0.3;      // Hütte bzw. Bahnsteig
        const mastH = cp.y - (base.y + foot);
        if (mastH > 0.3) {
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, mastH, 8), M.metal);
            mast.position.set(cp.x, base.y + foot + mastH / 2, cp.z); mast.castShadow = true; group.add(mast);
        }
        // Großes horizontales Umlenkrad mit Nabe & Speichen
        const wheel = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.26, 24), M.metal);
        wheel.add(rim);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24), M.woodDark);
        wheel.add(inner);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 10), M.metal);
        wheel.add(hub);
        for (let k = 0; k < 6; k++) {
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.09), M.metal);
            spoke.rotation.y = k * Math.PI / 6;
            wheel.add(spoke);
        }
        wheel.position.copy(cp); wheel.scale.set(GA / 0.7, 1, GA / 0.7);
        wheel.castShadow = true;
        group.add(wheel);
        stationWheels.push(wheel);
    };
    buildHead(pts[0], a);
    buildHead(pts[pts.length - 1], b);

    // ===== STATIONSHALLE =====
    // Sessel- und Kabinenbahnen bekommen über dem Umlenkrad eine moderne Stationshaube: gewölbtes Dach mit
    // Farbband und Schnee, Glasschürzen, Portalstützen an der Ausfahrt. Bodenlifte tragen ihr Rad an einem
    // schlichten Stahlportal. Lokal zeigt +z von der Station auf die Strecke.
    const accent = lookMat([opts.cabinColor ?? (CABIN_LOOKS[opts.cabinLook] || {}).pair?.[0] ?? 0x1d4ed8, 0.34, 0.35, 'paint', 0.5]);      // ohne gewählte Farbe: Hausfarbe des Gebiets
    const groundLift = opts.kind === 'tbar' || opts.kind === 'platter';
    const buildHall = (cp, base, flip) => {
        const hall = new THREE.Group();
        const gy = base.y - cp.y, G0 = gy;                          // Boden, von der Seilhöhe aus gesehen
        const box = (mat, w, h, d, x, y, z, shadow = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; hall.add(m); return m; };
        if (groundLift) {
            for (const sx of [-1, 1]) box(LIFT.frame, 0.16, -gy + 0.5, 0.16, sx * 1.15, gy / 2 + 0.25, -0.2, true);
            box(LIFT.frame, 2.5, 0.16, 0.2, 0, 0.42, -0.2);
            box(accent, 1.4, 0.3, 0.05, 0, 0.72, -0.2);
            box(M.snow, 2.5, 0.06, 0.24, 0, 0.53, -0.2);
        } else {
            const seatsW = opts.chair ? 0.37 * (opts.seats || 4) + 0.05 : opts.cabin8 ? 1.7 : 1.3;
            const R = GA + seatsW / 2 + 0.42, L = opts.chair ? 4.8 : opts.cabin8 ? 6.6 : 5.6, back = 1.5, fy = 0.62;
            const zc = L / 2 - back, y0 = 0.42;
            const arch = (mat, r, len, z, y = y0) => {
                const geo = new THREE.CylinderGeometry(r, r, len, 16, 1, true, -Math.PI / 2, Math.PI); geo.rotateX(-Math.PI / 2); geo.scale(1, fy, 1);
                const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); hall.add(m); return m;
            };
            arch(LIFT.shell, R, L, zc).castShadow = true;
            arch(M.snow, R + 0.05, L - 0.5, zc - 0.1, y0 + 0.02).scale.set(0.72, 1.06, 1);          // Schnee auf dem Scheitel
            arch(accent, R + 0.02, 0.5, L - back - 0.3);                                             // Farbband an der Ausfahrt
            arch(accent, R + 0.02, 0.22, -back + 0.5);
            // Stirnseiten: hinten geschlossen, vorn eine dunkle Glasstirn über der Ausfahrt (liegt über dem Seil)
            const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 16, 0, Math.PI), LIFT.shell); cap.scale.y = fy; cap.position.set(0, y0, -back); cap.rotation.y = Math.PI; hall.add(cap);
            const front = new THREE.Mesh(new THREE.CircleGeometry(R - 0.06, 16, 0, Math.PI), ST_GLASS); front.scale.y = fy; front.position.set(0, y0, L - back - 0.06); hall.add(front);
            const pf = G0 + 0.3;                                                                    // Oberkante Bahnsteig
            for (const sx of [-1, 1]) {
                box(accent, 0.14, 0.12, L + 0.06, sx * (R + 0.02), y0 + 0.02, zc);                  // Traufband in Bahnfarbe
                box(LIFT.shell, 0.08, 0.56, L - 0.1, sx * R, y0 - 0.3, zc);                              // Seitenschürze …
                box(ST_GLASS, 0.1, 0.24, L * 0.78, sx * R, y0 - 0.3, zc);                           // … mit Fensterband
                for (const z of [L - back - 0.4, -back + 0.35]) {
                    box(LIFT.frame, 0.24, y0 - pf, 0.24, sx * R, (y0 + pf) / 2, z, true);              // Stützen
                    box(ST_CONC, 0.56, 0.36, 0.56, sx * R, pf + 0.18, z);                           // Betonsockel
                    box(accent, 0.28, 0.2, 0.28, sx * R, pf + 0.9, z);
                }
            }
            for (const z of [L - back - 0.4, -back + 0.35]) box(LIFT.frame, R * 2, 0.2, 0.2, 0, y0 - 0.12, z);   // Querträger
            // Antriebsgehäuse über dem Rad, Stationsschild über der Ausfahrt
            box(LIFT.frame, 1.1, 0.34, 1.5, 0, 0.36, -0.2);
            box(accent, R * 1.05, 0.36, 0.08, 0, y0 + R * fy * 0.42, L - back - 0.02);
            box(LIFT.panel, R * 0.86, 0.14, 0.1, 0, y0 + R * fy * 0.42, L - back + 0.01);
            // ===== BAHNSTEIG UND KOMMANDORAUM =====
            const side = 1, pw = R * 2 + 3.0, pl = L + 1.8, cx = side * (R + 0.95), cz = -back + 1.25;
            box(M.stone, pw, 0.6, pl, side * 0.35, pf - 0.3, zc - 0.2).receiveShadow = true;        // Bahnsteig (steckt im Schnee)
            box(M.snow, pw + 0.5, 0.2, pl + 0.5, side * 0.35, pf - 0.34, zc - 0.2);                 // Schneerand ringsum
            // Kommandoraum: helle Paneele, umlaufendes Fensterband, Farbstreifen, Flachdach mit Schnee
            box(LIFT.panel, 1.5, 1.7, 2.0, cx, pf + 0.85, cz, true);
            box(ST_GLASS, 1.54, 0.6, 1.7, cx, pf + 1.15, cz);
            box(ST_GLASS, 1.2, 0.6, 2.04, cx, pf + 1.15, cz);
            box(accent, 1.53, 0.14, 2.03, cx, pf + 0.66, cz);
            box(LIFT.frame, 1.9, 0.1, 2.4, cx, pf + 1.75, cz, true);
            box(M.snow, 1.8, 0.14, 2.3, cx, pf + 1.87, cz);
            box(M.woodDark, 0.6, 1.25, 0.06, cx, pf + 0.63, cz - 1.01);                              // Tür auf der Zugangsseite
            box(M.winGlow, 0.5, 0.3, 0.07, cx - side * 0.76, pf + 1.15, cz + 0.2).rotation.y = Math.PI / 2;   // Licht im Fenster zum Bahnsteig
            // Geländer auf der freien Seite, Drehkreuze und Infotafel am Zugang (Rückseite)
            const rx = -side * (R + 0.85);
            box(LIFT.rail, 0.05, 0.05, pl - 0.6, rx, pf + 0.95, zc - 0.2);
            box(LIFT.rail, 0.04, 0.04, pl - 0.6, rx, pf + 0.5, zc - 0.2);
            for (let i = 0; i <= 5; i++) box(LIFT.rail, 0.06, 0.95, 0.06, rx, pf + 0.475, zc - 0.2 - (pl - 0.6) / 2 + i * (pl - 0.6) / 5);
            for (const ox of [-0.7, 0, 0.7]) {
                box(LIFT.rail, 0.14, 0.95, 0.14, ox, pf + 0.475, -back - 0.55);
                if (ox < 0.5) box(LIFT.rail, 0.6, 0.04, 0.04, ox + 0.35, pf + 0.8, -back - 0.55);
            }
            box(ST_GLASS, 0.9, 0.6, 0.07, rx + side * 0.5, pf + 1.3, -back - 0.6);
            box(LIFT.rail, 0.07, 1.0, 0.07, rx + side * 0.5, pf + 0.5, -back - 0.6);
            box(LIFT.panel, 0.7, 0.08, 0.02, rx + side * 0.5, pf + 1.42, -back - 0.645);
            box(LIFT.panel, 0.5, 0.06, 0.02, rx + side * 0.5, pf + 1.25, -back - 0.645);
            // Landesfahne am Kommandoraum
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), LIFT.frame); pole.position.set(cx + side * 0.6, pf + 1.3, cz + 0.85); hall.add(pole);
            const flag = makeFlagCloth(0.56, 0.34, { country: _levelCountry }); flag.position.set(cx + side * 0.6, pf + 2.35, cz + 0.85); hall.add(flag);
            bakeGroup(hall); bakeTint(hall);
        }
        hall.position.copy(cp); hall.rotation.y = yaw + (flip ? Math.PI : 0);
        group.add(hall);
    };
    buildHall(pts[0], a, false);
    buildHall(pts[pts.length - 1], b, true);

    // ===== STÜTZEN =====
    // Rundrohrmast auf Betonfundament, T-Kopf mit Querjoch, je Seil eine Rollenbatterie (mehrere Rollen an einer
    // Wippe), Laufstege mit Geländer, Montagegalgen, Steigleiter mit Rückenschutz. Alle Stützen einer Bahn werden
    // je Material zu EINEM Netz verschmolzen – vorher war jede Sprosse ein eigener Zeichenaufruf.
    const beacons = [];
    {
        const steel = MAST_MATS.steel, dark = MAST_MATS.dark, conc = MAST_MATS.conc, red = MAST_MATS.red, plate = MAST_MATS.plate, deck = MAST_MATS.deck;
        const bins = new Map();
        const _o = new THREE.Object3D(), _m = new THREE.Matrix4(), _f = new THREE.Matrix4();
        let frame = _f;
        const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
            _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix();
            geo.applyMatrix4(_m.multiplyMatrices(frame, _o.matrix));
            if (!bins.has(mat)) bins.set(mat, []);
            bins.get(mat).push(geo);
        };
        const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
        const cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
        // Mast in der Bauart des Gebiets: rund oder gekantet (dann mit harten Kanten, eine Fläche zeigt zur Strecke)
        const mastGeo = (r0, r1, h) => {
            if (LIFT.n >= 10) return cyl(r0, r1, h, LIFT.n);
            const g0 = new THREE.CylinderGeometry(r0 * 1.06, r1 * 1.06, h, LIFT.n, 1, false, Math.PI / LIFT.n), g = g0.toNonIndexed(); g0.dispose();
            g.computeVertexNormals(); return g;
        };
        const SIDE = GA;                                    // Seilabstand von der Mitte
        mastTops.forEach((mt, mi) => {
            const groundY = groundAt(mt.t);
            const H = Math.max(1, mt.y - groundY);
            // Bezugsrahmen der Stütze: Ursprung am Seil über der Mastmitte, x quer zur Trasse, z längs
            _o.position.set(mt.x, mt.y, mt.z); _o.rotation.set(0, yaw, 0); _o.updateMatrix(); frame = _f.copy(_o.matrix);
            if (surfaceKind) {
                // Schlepp-/Tellerlift: schlanker Mast, kurzer Ausleger, je Seite eine Doppelrolle
                put(box(0.6, 0.5, 0.6), conc, 0, -H - 0.1, 0);
                put(cyl(0.07, 0.12, H + 0.3, 8), steel, 0, -H / 2 + 0.15, 0);
                put(box(1.75, 0.1, 0.12), steel, 0, 0.28, 0);
                for (const sx of [-1, 1]) {
                    put(box(0.05, 0.3, 0.05), steel, sx * SIDE, 0.14, 0);
                    put(box(0.05, 0.06, 0.62), steel, sx * SIDE, 0, 0);
                    for (const sz of [-0.22, 0.22]) put(cyl(0.085, 0.085, 0.07, 10), dark, sx * SIDE, -0.07, sz, 0, 0, Math.PI / 2);
                    put(box(0.04, 0.42, 0.04), steel, sx * 0.3, 0.1, 0, 0, 0, sx * 0.75);       // Strebe
                }
                put(cyl(0.135, 0.135, 0.22, 8), red, 0, -H + 0.5, 0);
            } else {
                const big = !chair0 || (opts.seats || 4) >= 6;          // Kabinenbahn und 6er-Sessel: kräftiger
                const rT = big ? 0.2 : 0.16, rB = big ? 0.36 : 0.28;
                const armY = 0.62, armW = (big ? 2.5 : 2.2) + 2 * (GA - 0.7);
                // Fundament (reicht in den Boden: am Querhang steht nichts in der Luft) und Fußflansch
                put(box(big ? 1.3 : 1.05, 0.9, big ? 1.3 : 1.05), conc, 0, -H - 0.25, 0);
                put(cyl(rB + 0.1, rB + 0.1, 0.07, 12), dark, 0, -H + 0.24, 0);
                // Rundrohrmast, nach oben verjüngt, mit Stoßflansch auf halber Höhe
                put(mastGeo(rT, rB, H + armY - 0.2), steel, 0, (armY - H - 0.2) / 2 + 0.2, 0);
                if (LIFT.band) put(cyl(rT + 0.035, rT + 0.045, 0.3, 14), LIFT.band, 0, armY - 0.75, 0);      // Zierring in der Farbe des Gebiets
                if (H > 5) put(cyl(rT + (rB - rT) * 0.5 + 0.05, rT + (rB - rT) * 0.5 + 0.05, 0.06, 12), dark, 0, -H * 0.5, 0);
                // Querjoch: Kastenträger, zur Mitte hin höher
                put(box(armW, 0.2, 0.26), steel, 0, armY, 0);
                put(box(armW * 0.42, 0.14, 0.24), steel, 0, armY + 0.15, 0);
                put(box(0.5, 0.34, 0.34), steel, 0, armY - 0.06, 0);
                for (const sx of [-1, 1]) {
                    // Rollenbatterie: Wippe längs zur Fahrt, Rollen darunter – das Seil läuft oben auf
                    const nR = big ? 6 : 4, L = big ? 2.3 : 1.6;
                    put(box(0.07, 0.12, L), steel, sx * (SIDE + 0.09), 0.0, 0);
                    put(box(0.07, 0.12, L), steel, sx * (SIDE - 0.09), 0.0, 0);
                    for (let r = 0; r < nR; r++) {
                        const z = (r / (nR - 1) - 0.5) * (L - 0.22);
                        put(cyl(0.125, 0.125, 0.08, 12), dark, sx * SIDE, -0.125, z, 0, 0, Math.PI / 2);
                        put(cyl(0.05, 0.05, 0.2, 6), steel, sx * SIDE, -0.125, z, 0, 0, Math.PI / 2);
                    }
                    // Aufhängung der Wippe am Joch
                    put(box(0.2, armY - 0.02, 0.1), steel, sx * SIDE, armY / 2, 0);
                    put(box(0.05, 0.05, L * 0.9), steel, sx * SIDE, 0.2, 0);
                    // Seilfänger außen
                    for (const sz of [-1, 1]) put(box(0.04, 0.2, 0.04), dark, sx * (SIDE + 0.2), -0.02, sz * (L / 2 - 0.05));
                    // Laufsteg außen neben der Batterie, mit Geländer
                    const wx = sx * (SIDE + 0.5);
                    put(box(0.36, 0.035, L + 0.5), deck, wx, 0.12, 0);
                    put(box(0.05, 0.05, 0.12), steel, sx * (SIDE + 0.25), 0.12, 0);
                    for (const sz of [-1, 0, 1]) put(box(0.03, 0.62, 0.03), steel, sx * (SIDE + 0.68), 0.43, sz * (L / 2 + 0.2));
                    put(box(0.03, 0.03, L + 0.5), steel, sx * (SIDE + 0.68), 0.74, 0);
                    put(box(0.03, 0.03, L + 0.5), steel, sx * (SIDE + 0.68), 0.44, 0);
                    // Träger des Stegs zum Joch
                    put(box(0.05, 0.05, 0.5), steel, sx * (SIDE + 0.42), 0.36, 0, 0.9 * 0, 0, 0);
                    put(box(0.5, 0.05, 0.06), steel, sx * (armW / 2 + 0.06), armY - 0.2, 0, 0, 0, -sx * 0.9);
                }
                // Montagegalgen über dem Joch
                for (const sx of [-1, 1]) put(box(0.05, 0.62, 0.05), steel, sx * 0.22, armY + 0.48, 0, 0, 0, sx * 0.34);
                put(box(1.5, 0.06, 0.06), steel, 0, armY + 0.78, 0);
                // Podest quer über dem Joch (hinter dem Mast)
                put(box(armW * 0.6, 0.035, 0.34), deck, 0, armY + 0.12, -0.32);
                put(box(armW * 0.6, 0.03, 0.03), steel, 0, armY + 0.62, -0.48);
                for (const sx of [-1, 1]) put(box(0.03, 0.5, 0.03), steel, sx * armW * 0.3, armY + 0.37, -0.48);
                // Steigleiter (Holme + Sprossen) mit Rückenschutz-Bügeln im oberen Teil
                const lz = -(rB + 0.06), top = armY - 0.1, bot = -H + 1.4, LH = Math.max(0.5, top - bot);
                const lean = Math.atan2(rB - rT, H);               // die Leiter folgt der Mastflanke
                for (const sx of [-1, 1]) put(box(0.03, LH, 0.03), steel, sx * 0.13, (top + bot) / 2, lz + (rB - rT) * 0.5, -lean, 0, 0);
                for (let yy = bot + 0.15; yy < top; yy += 0.34) {
                    const f = (yy - bot) / LH;
                    put(box(0.26, 0.025, 0.025), steel, 0, yy, lz + (rB - rT) * f);
                }
                for (let yy = Math.max(bot + 1.2, top - 3.4); yy < top; yy += 0.7) {
                    const f = (yy - bot) / LH, z = lz + (rB - rT) * f;
                    put(box(0.36, 0.025, 0.025), steel, 0, yy, z - 0.34);
                    for (const sx of [-1, 1]) put(box(0.025, 0.025, 0.34), steel, sx * 0.18, yy, z - 0.17);
                }
                // Nummerntafel und rot-weißer Anfahrschutz am Fuß
                put(box(0.4, 0.3, 0.03), plate, 0, -H + 2.3, rB + 0.02);
                put(cyl(rB + 0.04, rB + 0.05, 0.5, 12), red, 0, -H + 0.75, 0);
                put(cyl(rB + 0.045, rB + 0.05, 0.16, 12), plate, 0, -H + 0.75, 0);
            }
            // Hindernisfeuer auf jeder zweiten Stütze
            if (mi % 2 === 1) {
                const bc = makeBeacon(mt.x, mt.y + (surfaceKind ? 0.45 : 1.5), mt.z, (mi * 0.37) % 1);
                group.add(bc.mesh); beacons.push(bc);
            }
        });
        for (const [mat, list] of bins) {
            const geos = list.some(g => !g.index) ? list.map(g => g.index ? g.toNonIndexed() : g) : list;      // gekantete Masten haben keinen Index
            const m = new THREE.Mesh(mergeGeometries(geos), mat);
            m.castShadow = mat !== plate; m.receiveShadow = true; group.add(m);
            for (const g of geos) g.dispose();
        }
    }

    // zwei Seile (hin/zurück) als Röhren entlang der Kurve
    for (const off of [-GA, GA]) {
        const offPts = pts.map(p => p.clone().add(perp.clone().multiplyScalar(off)));
        const c2 = new THREE.CatmullRomCurve3(offPts);
        const tube = new THREE.TubeGeometry(c2, N, 0.03, 5, false);
        group.add(new THREE.Mesh(tube, ROPE_MAT));
    }

    // Träger am Seil: Gondelkabine (Standard), offener Sessel (chair) oder Schleppbügel (tbar).
    const chair = !!opts.chair;
    const surface = opts.kind === 'tbar' || opts.kind === 'platter';
    const platter = opts.kind === 'platter';       // Tellerlift: 1 Person je Bügel
    const nSeats = opts.seats || (chair ? 4 : 2);  // 2er/4er/6er-Sessel
    const gondolas = [];
    // Kabinenbahn: Form einmal bauen, alle Kabinen dieser Bahn teilen sie sich
    const cabinKit = (!chair && !surface)
        ? makeCabinKit({ big: !!opts.cabin8, small: !!opts.cabin4, adText: opts.adText, adColor: opts.adColor, adBg: opts.adBg, look: CABIN_LOOKS[opts.cabinLook] || null }) : null;
    const nGond = Math.max(3, Math.floor(len / (surface ? 5 : chair ? 6 : opts.cabin8 ? 12 : opts.cabin4 ? 6 : 8)));
    const gGeo = new THREE.BoxGeometry(0.75, 0.85, 0.75);
    let chairKit = null;
    for (let i = 0; i < nGond; i++) {
        const gg = new THREE.Group();
        // Klemme direkt am Seil (bei Kabinen und Sesseln steckt sie im Bausatz)
        if (surface) {
            const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), M.metal);
            clamp.position.y = 0; gg.add(clamp);
            for (const rz of [-0.11, 0.11]) {
                const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), M.woodDark);
                roll.rotation.x = Math.PI / 2; roll.position.set(0, 0.02, rz); gg.add(roll);
            }
        }
        if (surface) {
            // Schleppbügel (T-Bar): langes Seil zum Boden, Querbügel, stehender Skifahrer
            // Gehänge: Einzugsgehäuse an der Klemme, Seil und Bügel. Die Länge stellt `update` je Bild ein – besetzt
            // reicht der Bügel bis zur Hüfte des Fahrers AM BODEN, leer ist er eingezogen.
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.2), M.woodDark);
            box.position.y = -0.14; gg.add(box);
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1).translate(0, -0.5, 0), M.metal);
            gg.add(rope);
            const bar = platter   // Tellerlift: runder Teller statt Querbügel
                ? new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), M.woodDark)
                : new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), M.woodDark);
            gg.add(bar);
            rope.scale.y = 2.28; bar.position.y = -2.28;
            rope.userData.dyn = bar.userData.dyn = true;          // Länge ändert sich je Bild (instanceCarriers)
            gg.userData.tow = { rope, bar, len: 1.1 };
            // Wo sitzen/stehen echte Gäste an diesem Fahrzeug?
            gg.userData.seatInfo = { seats: platter ? 1 : 2, y: -2.30, spread: 0.44 };
        } else if (chair) {
            // Aufhängung + offener Vierersessel
            const sw = 0.37 * nSeats + 0.05;                 // Sesselbreite nach Sitzanzahl
            // Der Sessel ist ein Bausatz: Form einmal je Bahn, jeder Sessel nur drei Netze (Rahmen, Schale, Polster).
            if (!chairKit) chairKit = makeChairKit(nSeats, sw, opts.cabinColor ?? 0x1d4ed8, !!opts.bubble);
            for (const [geo, mat, shadow, far] of chairKit.parts) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; if (far) m.userData.far = far; gg.add(m); }
            gg.userData.seatInfo = { seats: nSeats, y: -0.80, spread: 0.37 };
        } else {
            // ===== GONDELKABINE (Bausatz siehe makeCabinKit) =====
            // Lackierung: die im Baudialog gewählte Farbe (dann alle Kabinen einheitlich)
            // oder das abwechselnde Rot/Blau des Levels.
            const pair = (CABIN_LOOKS[opts.cabinLook] || {}).pair;
            const paint = opts.cabinColor != null ? opts.cabinColor : pair ? pair[i % 2] : (i % 2 ? M.cabinB : M.cabinR).color.getHex();
            cabinKit.attach(gg, paint);
            gg.userData.seatInfo = cabinKit.seatInfo;
        }
        gg.rotation.y = Math.atan2(nd.x, nd.z); // längs zur Fahrtrichtung
        group.add(gg);
        gondolas.push({ mesh: gg, phase: i / nGond, up: i % 2 === 0, seed: (i * 0.6180339887) % 1,
            riders: null, along: 0,
            info: gg.userData.seatInfo || { seats: 4, y: -0.8, spread: 0.37 },
            slots: [] });
    }

    // ===== FAHRZEUGE ALS INSTANZEN (instanceCarriers) =====
    // Hülle um die ganze Trasse: Seil ± Seilabstand, darunter die hängenden Fahrzeuge bzw. die Bügel bis zum Boden
    const carBox = new THREE.Box3();
    for (const q of curve.getPoints(32)) carBox.expandByPoint(q);
    carBox.expandByVector(new THREE.Vector3(GA + 1.5, 3.5, GA + 1.5));
    const carInst = instanceCarriers(group, gondolas, carBox.getBoundingSphere(new THREE.Sphere()));

    // ===== ECHTE BESETZUNG =====
    // Die Sitze werden NICHT mehr nach einer Auslastungsquote gefüllt. Statt
    // dessen fahren die tatsächlichen Gast-Figuren mit: Scene3D weist jedem
    // einsteigenden Gast einen Sitzplatz zu und liest dessen Weltposition
    // hier ab. Die dekorativen Dummy-Fahrgäste bleiben daher unsichtbar.
    const update = (t) => {
        for (const w of stationWheels) w.rotation.y = t * 0.8;
        for (const g of gondolas) {
            let p = (g.phase + t * 0.02) % 1;
            const along = g.up ? p : 1 - p;
            const side = g.up ? -GA : GA;
            // Gruppe sitzt EXAKT auf dem Seil, Kabine hängt via lokalem Offset
            const pt = curvePt(curve, along, _cvP).addScaledVector(perp, side);
            g.mesh.position.copy(pt);
            // ===== WINDPENDELN =====
            // In einer Bö drückt der Wind die Kabine quer aus dem Lot und
            // lässt sie zusätzlich unruhig zittern (Buffeting). Sessel und
            // Bügel hängen kürzer und reagieren daher schwächer.
            if (_windGust > 0.01) {
                const cross = windCross(yaw);
                const damp = chair ? 0.45 : surface ? 0.12 : 1;
                const buffet = Math.sin(t * 5.7 + g.phase * 19) * _windGust * 0.05;
                g.mesh.rotation.z = (cross * 0.30 + buffet) * damp;
                g.mesh.rotation.x = Math.sin(t * 3.9 + g.phase * 11) * _windGust * 0.06 * damp;
            } else if (g.mesh.rotation.z !== 0 || g.mesh.rotation.x !== 0) {
                g.mesh.rotation.z *= 0.90; g.mesh.rotation.x *= 0.90;
                if (Math.abs(g.mesh.rotation.z) < 0.001) g.mesh.rotation.z = 0;
                if (Math.abs(g.mesh.rotation.x) < 0.001) g.mesh.rotation.x = 0;
            }
            g.along = along;                     // für die Sitzplatzvergabe
            // Schleppbügel: Länge nach dem Boden unter dem Bügel richten
            const tow = g.mesh.userData.tow;
            if (tow) {
                const gy = groundFn ? groundFn(pt.x, pt.z) : pt.y - 2.75;
                const full = Math.max(0.9, pt.y - gy - 0.5);                  // bis auf Hüfthöhe über dem Schnee
                const want = (g.slots.length || g.held) && g.up ? full : Math.min(full, 1.1);
                tow.len += (want - tow.len) * (want > tow.len ? 0.12 : 0.3);  // zieht langsam aus, schnappt zügig zurück
                if (tow.len > full) tow.len = full;                            // nie durch den Boden
                tow.rope.scale.y = tow.len; tow.bar.position.y = -tow.len;
            }
        }
        if (carInst) carInst.sync();
    };
    update(0);                                   // Fahrzeuge gleich an ihren Platz am Seil (auch solange die Bahn im Bau steht)
    attachNightLights(group, { beacons });
    group.userData.update = update;
    return {
        group, update,
        masts: mastTops,                         // Stützenstandorte (Kollisionsmodell beim Selbstfahren)
        setOccupancy: () => {},                  // Quote wird nicht mehr benutzt
        carriers: gondolas,
        ropeAt: (t) => curve.getPoint(Math.max(0, Math.min(1, t))),   // Seilpunkt (Mittelstation)
        ga: GA, surface: !!surface,
        // Weltposition eines Sitzplatzes: Fahrzeugmitte + seitlicher Versatz.
        // Die Maße kommen je Bauart aus `info` (Bügel, Sessel, Kabine).
        seatPos: (carrier, slot, out) => {
            const inf = carrier.info;
            // Bei mehreren Reihen wird die Kabine in Tiefe UND Breite belegt,
            // sonst stünden alle in einer Linie quer durch die Wand.
            const rows = inf.rows || 1;
            const perRow = Math.ceil(inf.seats / rows);
            const row = Math.floor(slot / perRow), col = slot % perRow;
            const lx = (col - (perRow - 1) / 2) * inf.spread;
            const lz = rows > 1 ? (row - (rows - 1) / 2) * (inf.rowGap || 0.3) : 0;
            out.set(lx, inf.y, lz);
            carrier.mesh.localToWorld(out);
            // Am Schlepp- und Tellerlift steht man im Schnee – die Höhe kommt vom Boden, nicht vom Seil
            if (surface && groundFn) out.y = groundFn(out.x, out.z) + 0.1;
            return out;
        }
    };
}

/**
 * Große 8er-Kabinenbahn: dickeres Tragseil, höhere Stützen, weniger aber
 * deutlich größere Kabinen mit Panoramaverglasung.
 */
export function makeGondola8(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 16, ...opts, cabin8: true });
}

/**
 * KLEINE 4er-GONDELBAHN: die günstigste Kabinenbahn. Kompakte Kabinen,
 * enger Abstand, niedrige Stützen — der Einstieg in den Kabinenbau.
 */
export function makeGondola4(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 11, ...opts, cabin4: true });
}

/** Sessellift: offene Sessel statt Kabinen. */
export function makeChairlift(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 10, ...opts, chair: true, seats: 4 });
}
/** 2er-Sessellift (2D: CHAIR_2) — schmaler, einfacher Sessel. */
export function makeChairlift2(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 8.5, ...opts, chair: true, seats: 2 });
}
/** 6er-Sesselbahn mit Wetterschutzhaube (2D: CHAIR_6). */
export function makeChairlift6(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 12, ...opts, chair: true, seats: 6, bubble: true });
}
/** 8er-Sesselbahn mit Haube: die größte Sesselbahn. */
export function makeChairlift8(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 12.5, ...opts, chair: true, seats: 8, bubble: true });
}
/** Tellerlift (2D: TOW_P) — Einzelteller statt Querbügel. */
export function makePlatterLift(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 5, ...opts, kind: 'platter' });
}
/** Magic Carpet (2D: CARPET) — Förderband für Anfänger, mit Geländer und Dach. */
export function makeMagicCarpet(a, b, groundYs = null) {
    const group = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length() || 1;
    const nd = dir.clone().normalize();
    const yaw = Math.atan2(nd.x, nd.z);
    const N = Math.max(6, Math.floor(len / 2));
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5, metalness: 0.3 });
    const segs = [];
    for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const p0 = a.clone().lerp(b, t0), p1 = a.clone().lerp(b, t1);
        if (groundYs && groundYs.length) {
            p0.y = groundYs[Math.min(groundYs.length - 1, Math.round(t0 * (groundYs.length - 1)))];
            p1.y = groundYs[Math.min(groundYs.length - 1, Math.round(t1 * (groundYs.length - 1)))];
        }
        const mid = p0.clone().lerp(p1, 0.5);
        const segLen = p0.distanceTo(p1) || 1;
        const belt = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, segLen), beltMat);
        belt.position.copy(mid); belt.position.y += 0.12;
        belt.lookAt(p1.x, p1.y + 0.12, p1.z); belt.receiveShadow = true;
        group.add(belt); segs.push(belt);
        // Seitliche Leitplanken
        for (const s of [-0.62, 0.62]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, segLen), frameMat);
            rail.position.copy(mid); rail.position.y += 0.38;
            rail.position.x += Math.cos(yaw) * s; rail.position.z -= Math.sin(yaw) * s;
            rail.lookAt(rail.position.x + nd.x, rail.position.y, rail.position.z + nd.z);
            group.add(rail);
        }
    }
    // Antriebsrollen an beiden Enden
    const wheels = [];
    for (const p of [a, b]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.2, 12), M.metal);
        w.rotation.z = Math.PI / 2; w.rotation.y = yaw; w.position.copy(p); w.position.y += 0.2;
        group.add(w); wheels.push(w);
        // KEIN Aufbau an den Enden — ein Förderband ist nur ein Band mit
        // Umlenkrolle. Alles Weitere wirkte wie ein Gebäude.
    }
    // Kein Wetterdach, keine Stationshäuschen: ein Zauberteppich ist nur das
    // Band mit seinen Umlenkrollen und den seitlichen Leitplanken.

    // Rollen drehen sich mit der Bandbewegung
    const update = (t) => {
        for (const w of wheels) w.rotation.x = t * 2.2;
    };
    group.userData.update = update;
    return { group, update, setOccupancy: () => {} };
}

/** Schlepplift: niedriges Seil mit Schleppbügeln, stehende Skifahrer. */
export function makeSurfaceLift(a, b, groundYs = null, opts = {}) {
    return makeLift(a, b, groundYs, { maxMast: 4.5, ...opts, kind: 'tbar' });
}

/**
 * Flutlichtmast für Nacht-/Abendskifahren. Steht auf y=groundY.
 * Gibt lampMat (Emissive) und glow (Lichtkegel) zurück, damit die Szene
 * die Beleuchtung am Tag-/Nacht-Zyklus schalten kann.
 */
export function makeFloodlight(height = 6) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, height, 8), M.metal);
    pole.position.y = height / 2; pole.castShadow = true; g.add(pole);
    // Ausleger zum Piste-Zentrum (lokales +Z zeigt Richtung Piste)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.1), M.metal);
    arm.position.set(0, height - 0.2, 0.55); g.add(arm);
    // Lampenkopf (leuchtet)
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe08a, emissiveIntensity: 0.2, roughness: 0.4 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.4), lampMat);
    lamp.position.set(0, height - 0.28, 1.05); lamp.rotation.x = 0.5; g.add(lamp);
    // weicher Lichtkegel auf die Piste (additiv, nachts sichtbar)
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const glow = new THREE.Mesh(new THREE.ConeGeometry(2.4, height + 0.5, 16, 1, true), glowMat);
    // Spitze oben an der Lampe, breite Basis unten auf der Piste (leicht zur Piste geneigt)
    glow.position.set(0, height * 0.5, 1.1);
    glow.rotation.x = -0.28;
    glow.visible = false;
    g.add(glow);
    g.userData.lampMat = lampMat;
    g.userData.glow = glow;
    return g;
}

/**
 * Pendelbahn (Aerial Tram): zwei große Kabinen, die zwischen den
 * Stationen hin- und herpendeln — hohe Masten, dickes Tragseil.
 */
export function makeAerialTram(a, b, groundYs = null, opts = {}) {
    // `opts.jumbo` = Großvariante: deutlich höhere Masten, größere Kabinen.
    const JUMBO = !!opts.jumbo;
    const group = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const nd = dir.clone().normalize();
    const perp = new THREE.Vector3(-nd.z, 0, nd.x);
    // Deutlich höher als vorher — die Kabinen sollen klar über dem Wald
    // schweben, die Großvariante nochmals darüber.
    const clearance = JUMBO ? 13.5 : 9.5;
    // ===== KABINENMASSE ZUERST =====
    // Der Einstiegsperron muss GENAU auf Höhe des Kabinenbodens liegen,
    // deshalb werden die Maße vor dem Stationsbau festgelegt und die
    // Stationshöhe daraus zurückgerechnet.
    // Proportionen nach dem Vorbild: die Großkabine ist LANG und NIEDRIG —
    // etwa dreimal so lang wie hoch. Das Gehänge sitzt entsprechend weit
    // über dem Dach.
    const CW = JUMBO ? 2.9 : 2.6;      // Breite (quer zur Fahrt)
    const CH = JUMBO ? 2.2 : 2.0;      // Höhe
    const CD = JUMBO ? 6.8 : 2.4;      // Tiefe (längs zur Fahrt)
    const cabY = -(JUMBO ? 3.4 : 2.5);
    // ===== STATIONSHÖHE ZUERST, SEILHÖHE DARAUS =====
    // Umgekehrt zu vorher: die Halle bekommt eine feste, bewusst niedrige
    // Höhe. Daraus folgt die Perronoberkante, daraus die Höhe, in der das
    // Tragseil in die Station einläuft. So kann die Station nie mehr
    // ungewollt auf Streckenhöhe hochwachsen.
    const STATION_H = JUMBO ? 3.05 : 2.65;
    const DECK_Y = 0.6 + STATION_H + 0.36;             // Oberkante Fachwerkdach
    const CABIN_FLOOR = DECK_Y + 0.16;                 // Perronoberkante
    const stationClear = CABIN_FLOOR - cabY + CH / 2;  // Seilhöhe an der Station
    const ST_DROP = Math.max(0, clearance - stationClear);
    const yaw = Math.atan2(nd.x, nd.z);

    // ===== MODERNE STATIONSHALLEN =====
    // Betonkern, Glasfassade, auskragendes Flugdach — bewusst zeitgenössisch
    // statt der alten Chalet-Hütte.
    const mkStation = (p, isTop) => {
        const st = new THREE.Group();
        const W = JUMBO ? 5.4 : 4.3, D = JUMBO ? 8.6 : 5.6, H = STATION_H;
        const podium = new THREE.Mesh(new THREE.BoxGeometry(W + 1.6, 0.6, D + 1.8), M.stone);
        podium.position.y = 0.3; podium.receiveShadow = true; st.add(podium);
        // Schräge Betonscheiben als Tragwerk
        for (const sx of [-1, 1]) {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, H * 1.12, D * 0.9),
                new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.8 }));
            fin.position.set(sx * W / 2, 0.6 + H * 0.56, 0);
            fin.rotation.z = sx * 0.07; fin.castShadow = true; st.add(fin);
        }
        // Durchgehende Glasfassade an den Stirnseiten
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x86aec8, roughness: 0.12,
            metalness: 0.4, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
        for (const sz of [-1, 1]) {
            const wall = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.94, H * 0.86), glassMat);
            wall.position.set(0, 0.6 + H * 0.48, sz * D / 2); st.add(wall);
            for (let k = 0; k < 4; k++) {          // Pfosten der Fassade
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, H * 0.86, 0.1), M.metal);
                post.position.set(-W * 0.36 + k * (W * 0.24), 0.6 + H * 0.48, sz * D / 2); st.add(post);
            }
        }
        // ===== BETONDACH MIT EINFAHRTSSCHLITZ =====
        // Massive Betonscheibe wie zuvor — aber sie ist in der Mitte über
        // der Fahrgasse AUFGETRENNT. Die Kabine fährt durch den Schlitz ein
        // und kann daher nie mehr durch das Dach gleiten. Rundum ein
        // Stahlgeländer mit Handlauf, Knieholm und Pfosten.
        {
            const RW2 = W + 2.2, RD = D + 2.6;
            const TOP = 0.6 + H + 0.52;                 // Oberkante Beton = Gehebene = Kabinenboden
            const conc = new THREE.MeshStandardMaterial({ color: 0xbfc6ce, roughness: 0.85, metalness: 0.05 });
            const GAP = CW + 0.9;                       // freie Gasse für die Kabine
            const sideW = (RW2 - GAP) / 2;
            // Zwei Betonschenkel links und rechts der Gasse
            for (const sx of [-1, 1]) {
                const slab = new THREE.Mesh(new THREE.BoxGeometry(sideW, 0.50, RD), conc);
                slab.position.set(sx * (GAP + sideW) / 2, TOP - 0.25, 0);
                slab.castShadow = true; slab.receiveShadow = true; st.add(slab);
                // Unterzug als sichtbare Rippe
                const beam2 = new THREE.Mesh(new THREE.BoxGeometry(sideW * 0.5, 0.3, RD), conc);
                beam2.position.set(sx * (GAP + sideW) / 2, TOP - 0.64, 0); st.add(beam2);
            }
            // Querriegel hinter der Kabine schließt die beiden Schenkel
            const back = new THREE.Mesh(new THREE.BoxGeometry(GAP, 0.50, RD * 0.16), conc);
            back.position.set(0, TOP - 0.25, (isTop ? 1 : -1) * (RD / 2 - RD * 0.08));
            back.castShadow = true; st.add(back);
            // Auskragende Konsolen tragen die Kragplatte
            for (const sx of [-1, 1]) for (const kz of [-1, -0.34, 0.34, 1]) {
                const cons = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.26, 0.3), conc);
                cons.position.set(sx * (W / 2 + 0.55), TOP - 0.80, kz * RD * 0.36);
                cons.rotation.z = sx * 0.22; st.add(cons);
            }
            // ===== STAHLGELÄNDER RINGSUM =====
            // Handlauf oben, Knieholm auf halber Höhe, Pfosten alle ~1.2 m,
            // an den Aussenkanten des Daches. Die Fahrgasse bleibt offen.
            const railMat = M.metal;
            const mkRun = (x0, z0, x1, z1) => {
                const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
                const ang = Math.atan2(dx, dz);
                for (const hy of [0.52, 1.02]) {
                    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, L, 8), railMat);
                    bar.rotation.set(Math.PI / 2, ang, 0);
                    bar.position.set((x0 + x1) / 2, TOP + hy, (z0 + z1) / 2); st.add(bar);
                }
                const nP = Math.max(2, Math.round(L / 1.2));
                for (let k = 0; k <= nP; k++) {
                    const u = k / nP;
                    const po = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.04, 8), railMat);
                    po.position.set(x0 + dx * u, TOP + 0.52, z0 + dz * u); st.add(po);
                }
            };
            for (const sx of [-1, 1]) {
                mkRun(sx * RW2 / 2, -RD / 2, sx * RW2 / 2, RD / 2);             // Aussenkante längs
                // KEIN Geländer an der Gassenkante — dort steigen die Gäste
                // seitlich in die Kabine ein, ein Holm davor würde den Weg
                // versperren. Nur die Stirnseiten werden gesichert.
                mkRun(sx * (GAP / 2 + 0.35), (isTop ? -1 : 1) * RD / 2,
                      sx * RW2 / 2, (isTop ? -1 : 1) * RD / 2);                 // Stirnseite vorn
            }
            mkRun(-RW2 / 2, (isTop ? 1 : -1) * RD / 2, RW2 / 2, (isTop ? 1 : -1) * RD / 2); // hinten durchgehend
            // Schnee liegt auf den Betonschenkeln, nie in der Gasse
            for (const sx of [-1, 1]) {
                const cap = new THREE.Mesh(new THREE.BoxGeometry(sideW * 0.8, 0.08, RD * 0.96), M.snow);
                cap.position.set(sx * (GAP + sideW) / 2, TOP + 0.04, 0); st.add(cap);
            }
        }
        // Umlenkscheibe + Antrieb im Inneren
        const sheave = new THREE.Mesh(new THREE.CylinderGeometry(JUMBO ? 2.4 : 1.9, JUMBO ? 2.4 : 1.9, 0.4, 24), M.metal);
        sheave.rotation.z = Math.PI / 2;
        sheave.position.set(0, 0.6 + H * 0.66, (isTop ? -1 : 1) * D * 0.2);
        st.add(sheave); st.userData.sheave = sheave;
        const motor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 2.1),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }));
        motor.position.set(W * 0.26, 1.25, (isTop ? 1 : -1) * D * 0.22); st.add(motor);
        // Drehkreuze im Erdgeschoss
        for (let g3 = 0; g3 < 3; g3++) {
            const gate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.0, 0.13), M.metal);
            gate.position.set(-1.5 + g3 * 1.5, 1.1, (isTop ? 1 : -1) * (D / 2 - 0.8)); st.add(gate);
        }
        // ===== EINSTIEGSPERRON AUF DEM DACH =====
        // Die Pendelkabine hält OBEN an. Die Gäste kommen über eine
        // Außentreppe mit Zwischenpodest aufs Dach und steigen dort ein.
        const deckY = DECK_Y;
        const perron = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.16, D * 0.82),
            new THREE.MeshStandardMaterial({ color: 0x5a646f, roughness: 0.85 }));
        perron.position.set(0, deckY + 0.08, 0); st.add(perron);
        // Geländer rund um den Perron (Einstiegsseite bleibt offen)
        for (const [rx, rz, rw, ry2] of [[0, (isTop ? 1 : -1) * D * 0.44, W * 0.92, 0],
                                         [-W * 0.46, 0, D * 0.82, Math.PI / 2],
                                         [W * 0.46, 0, D * 0.82, Math.PI / 2]]) {
            for (const hy of [0.5, 1.0]) {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.05, 0.05), M.metal);
                rail.position.set(rx, deckY + hy, rz); rail.rotation.y = ry2; st.add(rail);
            }
        }
        // Außentreppe: zwei Läufe mit Podest an der Stirnseite
        const stairSide = (isTop ? 1 : -1) * (D / 2 + 0.55);
        const nStep = 14, stepH = deckY / nStep;
        for (let k = 0; k < nStep; k++) {
            const half2 = k < nStep / 2;
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.34),
                new THREE.MeshStandardMaterial({ color: 0x707a86, roughness: 0.9 }));
            const run = (k % (nStep / 2)) * 0.36 - 1.2;
            step.position.set(half2 ? -1.5 + run * 0 : 1.5, stepH * (k + 1),
                              stairSide + (half2 ? run : -run));
            step.position.x = half2 ? -1.4 : 1.4;
            st.add(step);
        }
        // Podest auf halber Höhe verbindet die beiden Läufe
        const landing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.0),
            new THREE.MeshStandardMaterial({ color: 0x707a86, roughness: 0.9 }));
        landing.position.set(0, deckY / 2, stairSide + (isTop ? 1.3 : -1.3)); st.add(landing);
        // Treppengeländer
        for (const sx of [-2.2, 2.2]) {
            const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 3.0), M.metal);
            hand.position.set(sx, deckY * 0.62, stairSide); hand.rotation.x = 0.5; st.add(hand);
        }
        // ===== FAHNENMASTEN AN DEN ECKEN =====
        // Stehen weit ausserhalb der Fahrgasse auf den Fachwerkecken.
        // ===== NEON-WERBEBANNER =====
        // Die großen Anlagen tragen an der Stationsflanke ein leuchtendes
        // Banner mit einem levelspezifischen Produkt.
        if (opts.neonAd) {
            const nb = makeNeonBanner(opts.neonAd.text, {
                color: opts.neonAd.color, color2: opts.neonAd.color2,
                width: Math.min(6.2, D * 0.8), height: 1.15 });
            nb.position.set(-(W / 2 + 1.35), 0.6 + H * 0.62, 0);
            nb.rotation.y = -Math.PI / 2;
            st.add(nb);
            if (nb.userData.update) neonUpdaters.push(nb.userData.update);
        }
        st.userData.flagPoles = [];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const fp = makeFlagPole(2.5, { country: _levelCountry, w: 1.05, h: 0.66 });
            fp.position.set(sx * (W / 2 + 0.95), deckY, sz * (D / 2 - 0.4));
            st.add(fp); st.userData.flagPoles.push(fp);
        }
        // ===== FASSADENDETAIL =====
        // Senkrechte Sonnenschutzlamellen vor dem Glas und ein umlaufendes
        // LED-Band an der Traufe — macht die kleinere Station wertiger.
        for (const sx of [-1, 1]) {
            for (let k = 0; k < 7; k++) {
                const lam = new THREE.Mesh(new THREE.BoxGeometry(0.06, H * 0.8, 0.22), M.metal);
                lam.position.set(sx * (W / 2 + 0.09), 0.6 + H * 0.5, -D * 0.36 + k * (D * 0.72 / 6));
                st.add(lam);
            }
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, D * 0.94),
                new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x2ea8ff, emissiveIntensity: 0.8 }));
            led.position.set(sx * (W / 2 + 0.13), 0.6 + H * 0.9, 0); st.add(led);
        }
        // Sichtbetonrippen am Sockel
        for (let k = 0; k < 6; k++) {
            const rib = new THREE.Mesh(new THREE.BoxGeometry(W + 1.5, 0.5, 0.09), M.stone);
            rib.position.set(0, 0.35, -D * 0.4 + k * (D * 0.8 / 5)); st.add(rib);
        }
        st.userData.deckY = deckY;
        // Leuchtschriftzug
        // KEINE Stationsbeschriftung mehr — der Anlagenname steht im Infofeld,
        // am Bauwerk selbst wirkten die Schilder aufgesetzt.
        st.position.copy(p); st.rotation.y = yaw;
        group.add(st);
        return st;
    };
    const neonUpdaters = [];
    const stA = mkStation(a, false), stB = mkStation(b, true);

    // EIN zentrales Tragseil-Höhenprofil
    const N = Math.max(10, Math.floor(len / 4));
    const cableA = a.y + stationClear, cableB = b.y + stationClear;
    // Anstieg von Stations- auf Streckenhöhe innerhalb der ersten/letzten 12 %
    const riseS = (f) => { const u = Math.min(1, Math.min(f, 1 - f) / 0.12); return u * u * (3 - 2 * u); };
    const pts = [];
    // ===== SEILVERLAUF MIT DURCHHANG =====
    // Das Tragseil einer Pendelbahn spannt sich frei von Station zu Station
    // (bzw. über die wenigen Stützen) und hängt dazwischen deutlich durch.
    // Der Durchhang wächst mit der Feldlänge — bei großen Spannweiten ist er
    // das prägende Merkmal.
    const nSpan = Math.max(1, Math.round(len / 55));
    const tramSag = Math.min(9, len / nSpan * 0.055);
    for (let i = 0; i <= N; i++) {
        const t = i / N;
        const base = a.clone().lerp(b, t);
        const lineY = cableA + (cableB - cableA) * t + ST_DROP * riseS(t);
        // höchster Boden rund um diesen Punkt, auch quer über die Breite der Kabine
        const groundY = trackGroundMax(groundYs, t - 0.5 / N, t + 0.5 / N, base.y);
        // Feldposition: 0 an einer Stütze, 1 an der nächsten
        const f = (t * nSpan) % 1;
        const sag = Math.sin(Math.PI * f) * tramSag;
        // an den Stationen läuft der Durchhang aus
        const edge = Math.min(1, Math.min(t, 1 - t) / 0.05);
        // Der Kabinenboden hängt (−cabY + CH/2) unter dem Seil: so viel plus Luft muss über JEDEM Buckel bleiben
        const need = groundY + (-cabY + CH / 2) + 1.0 + 2.2 * riseS(t);
        pts.push(new THREE.Vector3(base.x, Math.max(lineY - sag * edge, need), base.z));
    }
    // wo der Boden das Seil angehoben hat, den Knick ausrunden (nur nach oben – tiefer darf es nirgends werden)
    for (let k = 0; k < 4; k++) for (let i = 1; i < N; i++) pts[i].y = Math.max(pts[i].y, pts[i].y * 0.5 + (pts[i - 1].y + pts[i + 1].y) * 0.25);
    const curve = new THREE.CatmullRomCurve3(pts);

    // Seilsattel (Aufnahme): Wange links/rechts mit Rille dazwischen, quer zur Fahrt
    const buildSaddle = (cp) => {
        const sd = new THREE.Group();
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 1.6), M.metal);
        sd.add(shoe);
        for (const cx of [-0.24, 0.24]) {
            const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 1.6), M.metal);
            cheek.position.set(cx, 0.18, 0); sd.add(cheek);
        }
        sd.position.copy(cp).add(new THREE.Vector3(0, -0.18, 0));
        sd.rotation.y = yaw; group.add(sd);
    };

    // hohe Masten mit Seilsattel obenauf
    // Anzahl der Stützen: vorher lieferte floor(len/22) bei kurzen Bahnen 1
    // und die Schleife (i=1; i<1) lief NIE — es gab überhaupt keine Masten
    // und damit auch keine Querverstrebungen zu sehen.
    // Eine Pendelbahn überspannt große Distanzen mit SEHR WENIGEN Stützen —
    // oft nur einer oder zweien. Genau das macht ihre Silhouette aus.
    const nMast = Math.max(2, Math.round(len / 55));
    const tramBeacons = [];
    // Fachwerkturm: unten breit, nach oben verjüngt, Betonfüße je Eckstiel, Verbände in jedem Feld, Kopfbühne mit
    // Geländer, breites Joch mit einem langen Seilschuh je Fahrbahn, Steigleiter mit Rückenschutz. Alle Stützen
    // werden je Material zu einem Netz verschmolzen.
    {
        const steel = MAST_MATS.steel, dark = MAST_MATS.dark, conc = MAST_MATS.conc, red = MAST_MATS.red, plate = MAST_MATS.plate, deck = MAST_MATS.deck;
        const bins = new Map();
        const _o = new THREE.Object3D(), _m = new THREE.Matrix4(), _f = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
        const push = (geo, mat) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(geo); };
        const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
            _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix();
            geo.applyMatrix4(_m.multiplyMatrices(_f, _o.matrix)); push(geo, mat);
        };
        // Stab von Punkt zu Punkt (Rohr oder Winkelprofil)
        const bar = (mat, x0, y0, z0, x1, y1, z1, r, n = 5) => {
            _p.set(x0, y0, z0); _q.set(x1, y1, z1);
            const len = _p.distanceTo(_q); if (len < 1e-4) return;
            const geo = new THREE.CylinderGeometry(r, r, len, n);
            _o.position.copy(_p).add(_q).multiplyScalar(0.5);
            _o.quaternion.setFromUnitVectors(_up, _q.sub(_p).normalize()); _o.updateMatrix();
            geo.applyMatrix4(_m.multiplyMatrices(_f, _o.matrix)); push(geo, mat);
        };
        const G = 1.75                    // halber Seilabstand (TRAM_GAUGE, weiter unten festgelegt);
        for (let i = 1; i < nMast; i++) {
            const t = i / nMast;
            const top = curve.getPoint(t);
            const groundY = (groundYs && groundYs.length) ? groundYs[Math.min(groundYs.length - 1, Math.round(t * (groundYs.length - 1)))] : a.clone().lerp(b, t).y;
            const h = Math.max(3, top.y - groundY);
            // Bezugsrahmen: Ursprung am Boden unter dem Mastkopf, x quer zur Trasse, z längs
            _o.position.set(top.x, groundY, top.z); _o.quaternion.identity(); _o.rotation.set(0, yaw, 0); _o.updateMatrix(); _f.copy(_o.matrix);
            const rT = JUMBO ? 0.8 : 0.62, rB = rT + Math.min(2.6, h * 0.14) + 0.35;       // halbe Breite oben / unten
            const hT = h - 0.5;                                                              // Oberkante des Turms
            const half = (y) => rB + (rT - rB) * Math.min(1, y / hT);
            const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
            for (const [cx, cz] of C) {
                put(new THREE.BoxGeometry(0.9, 3.4, 0.9), conc, cx * rB, -1.35, cz * rB);   // tief gegründet: am Hang steht kein Fuß in der Luft
                bar(steel, cx * rB, 0.3, cz * rB, cx * rT, hT, cz * rT, JUMBO ? 0.17 : 0.14, 7);
                put(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark, cx * rB, 0.38, cz * rB);
            }
            // Felder: je Seite ein Riegel und ein Andreaskreuz, Feldhöhe wächst nach unten
            const nF = Math.max(2, Math.round(h / 2.6));
            for (let f = 0; f < nF; f++) {
                const y0 = 0.4 + (hT - 0.4) * f / nF, y1 = 0.4 + (hT - 0.4) * (f + 1) / nF, r0 = half(y0), r1 = half(y1);
                for (let c = 0; c < 4; c++) {
                    const [ax, az] = C[c], [bx, bz] = C[(c + 1) % 4];
                    bar(steel, ax * r1, y1, az * r1, bx * r1, y1, bz * r1, 0.06);
                    bar(steel, ax * r0, y0, az * r0, bx * r1, y1, bz * r1, 0.045);
                    bar(steel, bx * r0, y0, bz * r0, ax * r1, y1, az * r1, 0.045);
                }
                if (f % 2 === 1) { bar(steel, -r1, y1, -r1, r1, y1, r1, 0.04); bar(steel, r1, y1, -r1, -r1, y1, r1, 0.04); }   // Aussteifung im Grundriss
            }
            // Kopf: Bühne mit Gitterrost und Geländer, darüber das Joch mit den Seilschuhen
            const W = G + 1.5, D = JUMBO ? 2.4 : 1.9;                                       // halbe Breite, halbe Länge der Bühne
            put(new THREE.BoxGeometry(W * 2, 0.08, D * 2), deck, 0, hT, 0);
            for (const sx of [-1, 1]) {
                bar(steel, sx * W, hT + 1.0, -D, sx * W, hT + 1.0, D, 0.03); bar(steel, sx * W, hT + 0.55, -D, sx * W, hT + 0.55, D, 0.025);
                for (let k = 0; k <= 4; k++) bar(steel, sx * W, hT, -D + k * D / 2, sx * W, hT + 1.0, -D + k * D / 2, 0.03);
                bar(steel, sx * rT, hT, 0, sx * W, hT - 0.9 * 0, 0, 0.05);                  // Kragträger
                bar(steel, sx * rT, hT - 1.4, 0, sx * W * 0.92, hT - 0.05, 0, 0.05);        // Strebe unter der Bühne
            }
            for (const sz of [-1, 1]) {
                bar(steel, -W, hT + 1.0, sz * D, -G - 0.75, hT + 1.0, sz * D, 0.03); bar(steel, W, hT + 1.0, sz * D, G + 0.75, hT + 1.0, sz * D, 0.03);
                bar(steel, -G + 0.75, hT + 1.0, sz * D, G - 0.75, hT + 1.0, sz * D, 0.03);
            }
            put(new THREE.BoxGeometry(W * 2 + 0.4, 0.34, 0.5), steel, 0, h + 0.42, 0);      // Joch über den Seilen
            for (const sx of [-1, 1]) {
                put(new THREE.BoxGeometry(0.3, h + 0.42 - hT, 0.3), steel, sx * (W - 0.2), (h + 0.42 + hT) / 2, 0);
                // Seilschuh: langer, an den Enden abgesenkter Sattel unter dem Tragseil, mit Wangen
                const sx0 = sx * G;
                put(new THREE.BoxGeometry(0.34, 0.16, D * 1.5), dark, sx0, h - 0.1, 0);
                for (const sz of [-1, 1]) {
                    put(new THREE.BoxGeometry(0.34, 0.14, D * 0.5), dark, sx0, h - 0.19, sz * D * 0.95, sz * 0.16);
                    for (const cx of [-1, 1]) put(new THREE.BoxGeometry(0.05, 0.3, D * 0.9), steel, sx0 + cx * 0.2, h + 0.02, sz * D * 0.45);
                }
                put(new THREE.BoxGeometry(0.2, 0.52, 0.34), steel, sx0, h + 0.2, 0);        // Aufhängung am Joch
                // Zugseilrollen unter dem Schuh
                for (const sz of [-0.6, 0, 0.6]) put(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), dark, sx0, h - 0.55, sz * D, 0, 0, Math.PI / 2);
                bar(steel, sx0, h - 0.55, -0.7 * D, sx0, h - 0.55, 0.7 * D, 0.04);
                for (const sz of [-0.6, 0.6]) bar(steel, sx0, h - 0.55, sz * D, sx0, h - 0.15, sz * D * 0.8, 0.03);
            }
            // Steigleiter an einem Eckstiel, mit Rückenschutz im oberen Drittel
            const lx = (y) => -half(y) - 0.16, lz = (y) => -half(y) * 0.2;
            for (const off of [-0.14, 0.14]) bar(steel, lx(0.8), 0.8, lz(0.8) + off, lx(hT), hT + 1.0, lz(hT) + off, 0.02, 4);
            for (let y = 1.0; y < hT; y += 0.38) bar(steel, lx(y), y, lz(y) - 0.14, lx(y), y, lz(y) + 0.14, 0.014, 4);
            for (let y = Math.max(3, hT * 0.6); y < hT; y += 0.8) {
                bar(steel, lx(y) - 0.4, y, lz(y) - 0.2, lx(y) - 0.4, y, lz(y) + 0.2, 0.014, 4);
                for (const off of [-0.2, 0.2]) bar(steel, lx(y), y, lz(y) + off, lx(y) - 0.4, y, lz(y) + off, 0.014, 4);
            }
            // Nummerntafel und rot-weiße Warnmarkierung an den Füßen
            put(new THREE.BoxGeometry(0.7, 0.5, 0.04), plate, 0, 2.2, half(2.2) + 0.08);
            for (const [cx, cz] of C) put(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8), red, cx * half(1.0), 1.0, cz * half(1.0));
            if (i % 2 === 0) {
                const bc = makeBeacon(top.x, top.y + 0.9, top.z, (i * 0.41) % 1);
                group.add(bc.mesh); tramBeacons.push(bc);
            }
        }
        for (const [mat, geos] of bins) {
            const m = new THREE.Mesh(mergeGeometries(geos), mat);
            m.castShadow = true; m.receiveShadow = true; group.add(m);
            for (const g of geos) g.dispose();
        }
    }

    // Portal-Seilaufnahme an beiden Stationen (zwei Pfosten + Querträger + Sattel)
    const buildPortal = (station, cp) => {
        const postH = cp.y - station.y;
        if (postH <= 0.5) return;
        for (const s of [-2.3, 2.3]) {
            const foot = cp.clone().add(perp.clone().multiplyScalar(s));
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, postH, 8), M.metal);
            post.position.set(foot.x, station.y + postH / 2, foot.z); post.castShadow = true; group.add(post);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.3, 0.3), M.metal);
        beam.position.copy(cp).add(new THREE.Vector3(0, 0.2, 0)); beam.rotation.y = yaw; group.add(beam);
        buildSaddle(cp);
        // Umlenkscheibe (vertikal) in Fahrtrichtung
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.24, 20), M.woodDark);
        wheel.rotation.z = Math.PI / 2; wheel.rotation.y = yaw;
        wheel.position.copy(cp).add(new THREE.Vector3(0, -0.1, 0)); group.add(wheel);
    };
    buildPortal(a, pts[0]);
    buildPortal(b, pts[pts.length - 1]);

    // ZWEI getrennte Tragseile — eines je Fahrtrichtung. Vorher lief beides
    // über ein mittiges Seil, weshalb sich die Kabinen in der Mitte der
    // Strecke durchdrungen haben.
    const TRAM_GAUGE = 1.75;                 // halber Seilabstand
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.6, metalness: 0.5 });
    for (const sgn of [-1, 1]) {
        const off2 = perp.clone().multiplyScalar(TRAM_GAUGE * sgn);
        const shifted = new THREE.CatmullRomCurve3(pts.map(p2 => p2.clone().add(off2)));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(shifted, N, 0.09, 8, false), ropeMat));
    }

    // ===== ZWEI MODERNE PENDELKABINEN =====
    // Abgerundeter Wagenkasten mit umlaufendem Panoramaband, Dachaufbau mit
    // Laufwerk und Gehänge. `JUMBO` liefert die Großvariante.
    // (Kabinenmaße CW/CH/CD/cabY sind oben definiert — der Perron hängt daran.)
    const cabBase = opts.cabinColor != null ? opts.cabinColor : null;
    // Lackierter Blechkasten mit Patina: hohe Metalligkeit, aber deutlich
    // rauer als Neulack — dadurch wirkt die Oberfläche stumpf und benutzt
    // statt frisch poliert. Die leicht abgedunkelte Farbe unterstützt das.
    const usedCab = (hex) => new THREE.MeshStandardMaterial({
        color: hex, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.55
    });
    const cabMat = [ usedCab(cabBase ?? 0xd8354b), usedCab(cabBase ?? 0x2668c8) ];
    const cabGlass = new THREE.MeshStandardMaterial({ color: 0x93a6b6, roughness: 0.1,
        metalness: 0.35, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
    cabGlass.userData.isWindow = true;
    const cabins = [];
    for (let i = 0; i < 2; i++) {
        const cg = new THREE.Group();

        // ===== LAUFWERK =====
        // Zwei Wagen auf den Tragseilen, verbunden durch eine Traverse.
        // Auf jedem Wagen sitzen vier Laufrollen — genau dieses gedrungene
        // Rollenpaket prägt die Silhouette einer großen Pendelbahn.
        const bogieY = 0.0;
        const bogieSpan = CD * 0.34;
        for (const bz of [-bogieSpan, bogieSpan]) {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.30, 1.15), M.metal);
            frame.position.set(0, bogieY + 0.05, bz); cg.add(frame);
            for (const wz of [-0.40, -0.14, 0.14, 0.40]) {
                const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.20, 14), M.metal);
                roll.rotation.x = Math.PI / 2;
                roll.position.set(0, bogieY + 0.20, bz + wz); cg.add(roll);
            }
        }
        // Längstraverse zwischen den beiden Wagen
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, bogieSpan * 2 + 0.6), M.metal);
        beam.position.set(0, bogieY - 0.22, 0); cg.add(beam);

        // ===== A-BOCK-GEHÄNGE =====
        // Ein breiter, nach unten sich verjüngender Bock trägt die Kabine.
        // Er läuft oben zu einem Träger zusammen und spreizt sich unten zu
        // zwei Beinen, die auf dem Kabinendach aufsetzen.
        const hangTop = bogieY - 0.35;
        const hangBot = cabY + CH / 2;
        const hangH = hangTop - hangBot;
        for (const sx of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.30, hangH, 0.44), M.metal);
            leg.position.set(sx * CW * 0.24, hangBot + hangH / 2, 0);
            leg.rotation.z = sx * 0.13;                 // spreizt sich nach unten
            leg.castShadow = true; cg.add(leg);
        }
        // Querjoch oben, wo die Beine zusammenlaufen
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(CW * 0.62, 0.26, 0.5), M.metal);
        yoke.position.set(0, hangTop - 0.05, 0); cg.add(yoke);

        // ===== WAGENKASTEN: LIEGENDER ZYLINDER =====
        // Kein Kasten mit angesetzten Rundungen mehr, sondern EIN
        // durchgehender Körper — eine liegende Röhre längs zur Fahrtrichtung,
        // oben und unten leicht abgeflacht.
        const R = CH * 0.5;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, CD, 22, 1, false), cabMat[i]);
        body.rotation.x = Math.PI / 2;           // Achse längs zur Fahrt
        body.scale.set(CW / (R * 2), 1, 0.94);   // Breite anpassen, Dach abflachen
        body.position.y = cabY; body.castShadow = true; cg.add(body);
        // Stirnkappen bündig im Zylinder
        for (const ez of [-1, 1]) {
            const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 22), cabMat[i]);
            cap.scale.set(CW / (R * 2), 0.94, 1);
            cap.position.set(0, cabY, ez * (CD / 2 - 0.004));
            if (ez < 0) cap.rotation.y = Math.PI;
            cg.add(cap);
        }
        // Umlaufende Spanten geben der Röhre Struktur
        for (const rz of [-CD * 0.30, 0, CD * 0.30]) {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(R * 1.008, 0.032, 6, 24), M.metal);
            rib.rotation.y = Math.PI / 2;
            rib.scale.set(1, 0.94, CW / (R * 2));
            rib.position.set(0, cabY, rz); cg.add(rib);
        }

        // ===== FENSTERBAND IM ZYLINDER =====
        // Mehrere schmale Scheibensegmente folgen der Rundung statt einer
        // flachen Platte an der Wand.
        const winY = cabY + CH * 0.10;
        const winH = CH * 0.42;
        const nPane = JUMBO ? 9 : 6;
        const mull = new THREE.MeshStandardMaterial({ color: 0x9aa4af, roughness: 0.45, metalness: 0.6 });
        const segW = (CD * 0.92) / nPane;
        for (const sx of [1, -1]) {
            for (let k = 0; k < nPane; k++) {
                const zc = -CD * 0.46 + segW * (k + 0.5);
                const pane = new THREE.Mesh(new THREE.PlaneGeometry(segW * 0.86, winH), cabGlass);
                pane.position.set(sx * (CW / 2 - 0.015), winY, zc);
                pane.rotation.y = sx * Math.PI / 2;
                cg.add(pane);
                if (k < nPane - 1) {
                    const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, winH + 0.02, 0.028), mull);
                    post.position.set(sx * (CW / 2 - 0.006), winY, zc + segW / 2);
                    cg.add(post);
                }
            }
        }
        // Stirnfenster
        for (const ez of [1, -1]) {
            const band = new THREE.Mesh(new THREE.PlaneGeometry(CW * 0.66, winH * 0.88), cabGlass);
            band.position.set(0, winY, ez * (CD / 2 + 0.004));
            if (ez < 0) band.rotation.y = Math.PI; cg.add(band);
        }

        // Dunkles Schürzenblech als schmaler Ring unterhalb der Fenster
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.004, R * 1.004, CD * 0.99, 22, 1, true,
            Math.PI * 0.62, Math.PI * 0.76),
            new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }));
        skirt.rotation.x = Math.PI / 2;
        skirt.scale.set(CW / (R * 2), 1, 0.94);
        skirt.position.y = cabY; cg.add(skirt);

        // ===== KABINENDACH =====
        // Keine aufgelegte Platte mehr: das Dach ist eine flach gewölbte
        // Schale, die der Röhre folgt, mit Regenrinne, zwei Dachrelings,
        // Quersprossen, Technikkasten und Antenne — so wie das Dach einer
        // echten Großkabine, auf dem auch Personal steht.
        {
            const RY = R * 0.94;                       // vertikaler Radius der Röhre
            const roofY = cabY + RY;
            // Schale: oberes Segment eines liegenden Zylinders
            const shell = new THREE.Mesh(
                new THREE.CylinderGeometry(R * 1.012, R * 1.012, CD * 0.995, 24, 1, true,
                    Math.PI * 0.30, Math.PI * 0.40),
                new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.45,
                    metalness: 0.35, side: THREE.DoubleSide }));
            shell.rotation.x = Math.PI / 2;
            shell.scale.set(CW / (R * 2), 1, 0.94);
            shell.position.y = cabY; shell.castShadow = true; cg.add(shell);
            // Regenrinne als schmale Leiste an beiden Traufen
            for (const sx of [-1, 1]) {
                const gut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, CD * 0.98), M.metal);
                gut.position.set(sx * CW * 0.44, cabY + RY * 0.72, 0); cg.add(gut);
            }
            // Zwei Dachrelings längs, dazwischen Quersprossen
            for (const sx of [-1, 1]) {
                const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, CD * 0.86, 8), M.metal);
                rail.rotation.x = Math.PI / 2;
                rail.position.set(sx * CW * 0.30, roofY + 0.20, 0); cg.add(rail);
                for (let k = -2; k <= 2; k++) {
                    const st2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.20, 6), M.metal);
                    st2.position.set(sx * CW * 0.30, roofY + 0.10, k * CD * 0.18); cg.add(st2);
                }
            }
            for (const rz of [-CD * 0.30, 0, CD * 0.30]) {
                const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, CW * 0.60, 6), M.metal);
                cr.rotation.z = Math.PI / 2;
                cr.position.set(0, roofY + 0.20, rz); cg.add(cr);
            }
            // Technikkasten (Antrieb Türen, Notversorgung) + Lüftergitter
            const box = new THREE.Mesh(new THREE.BoxGeometry(CW * 0.34, 0.20, CD * 0.26),
                new THREE.MeshStandardMaterial({ color: 0x59626d, roughness: 0.55, metalness: 0.5 }));
            box.position.set(0, roofY + 0.10, CD * 0.22); cg.add(box);
            for (let k = 0; k < 4; k++) {
                const fin = new THREE.Mesh(new THREE.BoxGeometry(CW * 0.34 + 0.01, 0.02, 0.03), M.metal);
                fin.position.set(0, roofY + 0.04 + k * 0.045, CD * 0.22 + CD * 0.13); cg.add(fin);
            }
            // Antenne und Rundumleuchte
            const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.5, 6), M.metal);
            ant.position.set(CW * 0.20, roofY + 0.32, -CD * 0.30); cg.add(ant);
            const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 10),
                new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a00,
                    emissiveIntensity: 0.9, roughness: 0.4 }));
            bl.position.set(-CW * 0.20, roofY + 0.10, -CD * 0.30); cg.add(bl);
        }

        // Schiebetüren mittig auf den Längsseiten
        const doors = [];
        const doorW = CD * 0.20, doorH = CH * 0.62;
        for (const sx of [1, -1]) {
            for (const dz of [-1, 1]) {
                // Bündig in der Wand — kein aufgesetzter Kasten
                const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.02, doorH, doorW),
                    new THREE.MeshStandardMaterial({ color: 0x8e99a6, roughness: 0.35, metalness: 0.4 }));
                leaf.position.set(sx * (CW / 2 + 0.012), cabY - CH * 0.04, dz * doorW / 2);
                cg.add(leaf);
                doors.push({ mesh: leaf, closedZ: dz * doorW / 2, openZ: dz * doorW * 1.5 });
            }
        }
        cg.userData.doors = doors;

        cg.rotation.y = yaw;
        cg.userData.seatInfo = {
            seats: JUMBO ? 20 : 12,
            y: cabY - CH / 2 + 0.03,
            spread: CW * 0.2,
            rows: JUMBO ? 5 : 3,
            rowGap: CD * (JUMBO ? 0.17 : 0.22),
            scale: Math.min(1, (CH * 0.9) / 1.55),
            eye: CH * 0.62                              // Augenhöhe über dem Boden: mitten im Fensterband
        };
        // Innenmaße für die Mitfahrt des Spielers (SkiRun baut daraus den Innenraum)
        cg.userData.cabinBox = { w: CW, h: CH * 0.94, d: CD, y: cabY, winY, winH, panes: nPane };
        group.add(cg);
        cabins.push({ mesh: cg, side: i === 0 ? -TRAM_GAUGE : TRAM_GAUGE, dir: i,
            along: 0, up: i === 0, info: cg.userData.seatInfo, slots: [], riders: null,
            doors: cg.userData.doors, atStation: true });
    }

    // ===== FAHRPROFIL MIT STATIONSHALT =====
    // Eine Pendelbahn fährt nicht endlos: sie hält an beiden Enden, öffnet
    // die Türen, lässt umsteigen und fährt dann zurück. Der Zyklus besteht
    // aus Halt unten – Bergfahrt – Halt oben – Talfahrt.
    const RUN = 20, DWELL = 7;                  // Sekunden je Abschnitt
    const CYCLE = (RUN + DWELL) * 2;
    const easeIO = (f) => f * f * (3 - 2 * f);  // sanft anfahren und bremsen
    let _lastT = 0;
    const update = (t) => {
        const dtFrame = Math.max(0.0001, Math.min(0.1, t - _lastT));
        _lastT = t;
        const ph = ((t % CYCLE) + CYCLE) % CYCLE;
        let along0, open;                       // Position der Kabine 0, Türzustand
        if (ph < DWELL)                { along0 = 0; open = 1; }
        else if (ph < DWELL + RUN)     { along0 = easeIO((ph - DWELL) / RUN); open = 0; }
        else if (ph < DWELL * 2 + RUN) { along0 = 1; open = 1; }
        else                           { along0 = 1 - easeIO((ph - DWELL * 2 - RUN) / RUN); open = 0; }
        for (const nu of neonUpdaters) nu(t);
        if (stA.userData.sheave) stA.userData.sheave.rotation.x += open ? 0 : 0.03;
        if (stB.userData.sheave) stB.userData.sheave.rotation.x -= open ? 0 : 0.03;
        for (const c of cabins) {
            const along = c.dir === 0 ? along0 : 1 - along0;
            const pt = curvePt(curve, along, _cvP).addScaledVector(perp, c.side);
            c.mesh.position.copy(pt);
            c.along = along;
            c.up = c.dir === 0;
            c.atStation = open === 1;
            // ===== PENDELN =====
            // Eine hängende Kabine ist ein Pendel: Beschleunigen und Bremsen
            // lenken sie aus, danach schwingt sie mit ihrer Eigenfrequenz aus.
            // `swing` speichert Auslenkung und Geschwindigkeit je Kabine.
            {
                const prev = c._lastAlong ?? along;
                const vel = (along - prev) / Math.max(0.0001, dtFrame);
                c._lastAlong = along;
                const accel = (vel - (c._lastVel ?? 0)) / Math.max(0.0001, dtFrame);
                c._lastVel = vel;
                // Trägheit: Beschleunigung wirkt als Anregung
                c._sw = (c._sw ?? 0);
                c._swV = (c._swV ?? 0) - accel * 0.0038;
                // Rückstellkraft (Pendel) und Dämpfung
                const OMEGA = 1.35;              // Eigenfrequenz
                c._swV += -c._sw * OMEGA * OMEGA * dtFrame;
                c._swV *= Math.pow(0.70, dtFrame);
                c._sw += c._swV * dtFrame;
                c._sw = Math.max(-0.30, Math.min(0.30, c._sw));
                // längs zur Fahrtrichtung ausschwingen
                c.mesh.rotation.x = c._sw;
                // Bö: die große Kabine legt sich quer und zittert dabei
                if (_windGust > 0.01) {
                    const cross = windCross(yaw);
                    c.mesh.rotation.z = cross * 0.26
                        + Math.sin(t * 4.3 + c.dir * 2.1) * _windGust * 0.05;
                } else if (c.mesh.rotation.z !== 0) {
                    c.mesh.rotation.z *= 0.92;
                    if (Math.abs(c.mesh.rotation.z) < 0.001) c.mesh.rotation.z = 0;
                }
            }
            // Türen auf/zu schieben
            if (c.doors) for (const d of c.doors) {
                const target = open ? d.openZ : d.closedZ;
                d.mesh.position.z += (target - d.mesh.position.z) * 0.12;
            }
        }
    };
    attachNightLights(group, { beacons: tramBeacons });
    group.userData.update = update;
    return {
        group, update, setOccupancy: () => {}, carriers: cabins,
        seatPos: (carrier, slot, out) => {
            const inf = carrier.info;
            if (inf.ring) {
                // Runde Kabine: Plätze auf einem Kreis, einer in der Mitte
                const n = Math.max(1, inf.seats - 1);
                if (slot === 0) out.set(0, inf.y, 0);
                else {
                    const a2 = ((slot - 1) / n) * Math.PI * 2;
                    out.set(Math.sin(a2) * inf.ring, inf.y, Math.cos(a2) * inf.ring);
                }
            } else {
                const rows = inf.rows || 1;
                const perRow = Math.ceil(inf.seats / rows);
                const row = Math.floor(slot / perRow), col = slot % perRow;
                out.set((col - (perRow - 1) / 2) * inf.spread, inf.y,
                        rows > 1 ? (row - (rows - 1) / 2) * (inf.rowGap || 0.3) : 0);
            }
            carrier.mesh.localToWorld(out);
            return out;
        }
    };
}

/** Jumbo-Pendelbahn: Maximalvariante mit sehr hohen Masten und 20er-Kabinen. */
export function makeAerialTramXL(a, b, groundYs = null, opts = {}) {
    return makeAerialTram(a, b, groundYs, { ...opts, jumbo: true });
}

/** Parkplatz: Asphaltfeld auf einem Sockel, der Unebenheiten überbrückt. */
export function makeParking(w = 8, d = 8) {
    const g = new THREE.Group();
    // Stützsockel nach unten, damit der Platz an Hängen nicht frei schwebt
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 }));
    base.position.y = -0.75; base.receiveShadow = true; g.add(base);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), new THREE.MeshStandardMaterial({ color: 0x737a85, roughness: 0.95 }));
    pad.position.y = 0.06; pad.receiveShadow = true; g.add(pad);
    // Blaues P-Schild an der Ecke, damit der Platz auch aus der Ferne als Parkplatz zu lesen ist
    {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.6 }));
        post.position.set(-w / 2 + 0.35, 1.1, d / 2 - 0.35); post.castShadow = true; g.add(post);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }));
        plate.position.set(-w / 2 + 0.35, 2.3, d / 2 - 0.35); plate.castShadow = true; g.add(plate);
        const white = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.6 });
        for (const z of [0.045, -0.045]) {                     // das „P“ aus drei Balken, beidseitig
            for (const [x, y, bw, bh] of [[-0.14, 0, 0.12, 0.6], [0.02, 0.24, 0.3, 0.12], [0.02, 0.0, 0.3, 0.12], [0.14, 0.12, 0.1, 0.34]]) {
                const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.02), white);
                b.position.set(plate.position.x + (z > 0 ? x : -x), plate.position.y + y, plate.position.z + z); g.add(b);
            }
        }
    }
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.7 });
    // Stellplatz-Markierungen: kurze Striche für vordere & hintere Reihe + Mittelgang frei
    const bay = 2.0;
    for (let i = -w / 2 + bay; i < w / 2 - 0.1; i += bay) {
        for (const sgn of [1, -1]) {
            const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, d * 0.34), lineMat);
            line.position.set(i, 0.13, sgn * d * 0.22); g.add(line);
        }
    }
    // Reihen-Abschlusslinie vorne & hinten
    for (const sgn of [1, -1]) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.02, 0.08), lineMat);
        edge.position.set(0, 0.13, sgn * d * 0.38); g.add(edge);
    }
    return g;
}

/** Kleine Beschilderte Hütte — Basis für Skischule, Verleih, Shop, Imbiss (2D-Katalog). */
function makeSignHut(w, d, signColor, awning = false) {
    const g = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.3, d + 0.1), M.stone);
    sock.position.y = 0.15; sock.castShadow = sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), M.wood);
    body.position.y = 0.3 + 0.5; body.castShadow = body.receiveShadow = true; g.add(body);
    const rp = makePrismRoof(w + 0.4, d + 0.35, 0.6);
    rp.position.y = 1.3; g.add(rp);
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.42, 0.05), M.winGlow);
    win.position.set(0, 0.85, d / 2 + 0.03); g.add(win);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.3, 0.08),
        new THREE.MeshStandardMaterial({ color: signColor, roughness: 0.5 }));
    sign.position.set(0, 1.42, d / 2 + 0.1); g.add(sign);
    if (awning) {
        const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.05, 0.55),
            new THREE.MeshStandardMaterial({ color: 0xd94848, roughness: 0.8 }));
        aw.position.set(0, 1.12, d / 2 + 0.3); aw.rotation.x = 0.25; g.add(aw);
    }
    // ===== AUSSTATTUNG: Eckpfosten, Fensterrahmen mit Läden und Schneesims, Tür, Seitenfenster, Laterne, Bank, Holzstoß =====
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) dbox(g, M.woodDark, 0.1, 1.02, 0.1, sx * w / 2, 0.8, sz * d / 2, 0, 0, 0, true);
    dbox(g, M.woodDark, w + 0.06, 0.08, d + 0.06, 0, 1.3, 0);
    dbox(g, M.woodDark, w * 0.5 + 0.1, 0.05, 0.07, 0, 1.08, d / 2 + 0.03); dbox(g, M.woodDark, w * 0.5 + 0.1, 0.05, 0.07, 0, 0.62, d / 2 + 0.03);
    dbox(g, M.snow, w * 0.5 + 0.14, 0.05, 0.12, 0, 0.66, d / 2 + 0.06);
    dbox(g, DET.larch, w * 0.52, 0.03, 0.2, 0, 0.6, d / 2 + 0.12);                          // Verkaufsbrett
    for (const sx of [-1, 1]) {
        dbox(g, DET.red, 0.12, 0.44, 0.03, sx * (w * 0.25 + 0.08), 0.85, d / 2 + 0.03);     // Fensterläden
        dbox(g, M.woodDark, 0.05, 0.44, d * 0.34, sx * (w / 2 + 0.01), 0.88, -d * 0.1);
        dbox(g, M.winGlow, 0.05, 0.34, d * 0.28, sx * (w / 2 + 0.02), 0.88, -d * 0.1);
        dbox(g, M.snow, 0.1, 0.04, d * 0.36, sx * (w / 2 + 0.04), 0.68, -d * 0.1);
    }
    dbox(g, M.woodDark, 0.46, 0.86, 0.05, -w * 0.3, 0.73, -d / 2 - 0.01);                   // Tür hinten
    dbox(g, M.metal, 0.03, 0.03, 0.2, w / 2 - 0.12, 1.2, d / 2 + 0.1); dbox(g, M.winGlow, 0.09, 0.12, 0.09, w / 2 - 0.12, 1.12, d / 2 + 0.2);   // Laterne
    dbox(g, DET.larch, 0.7, 0.05, 0.22, w / 2 + 0.55, 0.3, d * 0.2); for (const sz of [-0.28, 0.28]) dbox(g, M.woodDark, 0.06, 0.28, 0.2, w / 2 + 0.55 + sz, 0.15, d * 0.2);
    for (let i = 0; i < 3; i++) dbox(g, DET.larch, 0.5, 0.09, 0.28, -w / 2 - 0.3, 0.06 + i * 0.1, -d * 0.2, 0, 0.05 * i, 0);
    dbox(g, M.snow, 0.54, 0.06, 0.32, -w / 2 - 0.3, 0.36, -d * 0.2);
    dbox(g, M.snow, w + 0.3, 0.07, 0.35, 0, 0.04, -d / 2 - 0.25);                            // Schneewechte hinter dem Haus
    return g;
}
/**
 * Alle direkten Netze einer Gruppe je Material zu einem verschmelzen (weniger Zeichenaufrufe). Was sich bewegt,
 * leuchtet umschaltbar ist oder eine eigene Textur trägt, vorher mit `userData.keep = true` kennzeichnen.
 */
// Wie bakeGroup, aber auch für Teile mit EIGENEM schlichtem Material (eine Farbe, kein Muster, kein Leuchten): ihre Farbe
// wandert als Eckfarbe ins Netz, und alle teilen sich wenige Materialien (`TINT`). Eine Station bestand aus rund 60
// Einzelteilen mit fast ebenso vielen Materialien – bei vielen Bahnen stockte das Spiel (Dez. 2026). Unberührt bleibt,
// was Textur, Muster (`surface`), eigenen Shader, Leuchten, Durchsicht, Kinder oder `userData` hat.
const TINT = {};
const tintMat = (m) => {
    const key = (m.metalness > 0.3 ? 'm' : 'd') + (m.roughness < 0.45 ? 'g' : 'r') + (m.flatShading ? 'f' : '');
    return TINT[key] || (TINT[key] = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !!m.flatShading,
        metalness: m.metalness > 0.3 ? 0.5 : 0, roughness: m.roughness < 0.45 ? 0.35 : 0.8 }));
};
const _plainHook = THREE.Material.prototype.onBeforeCompile;
function bakeTint(g) {
    const by = new Map(), gone = [], c = new THREE.Color();
    for (const o of g.children) {
        const m = o.material;
        if (!o.isMesh || o.children.length || Array.isArray(m) || !m.isMeshStandardMaterial || Object.keys(o.userData).length) continue;
        if (m.map || m.transparent || m.vertexColors || m.userData.surface || m.onBeforeCompile !== _plainHook || m.side !== THREE.FrontSide) continue;
        if (m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0.02) continue;
        if (!o.geometry.attributes.position || !o.geometry.attributes.normal) continue;
        o.updateMatrix();
        const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
        const n = geo.attributes.position.count, col = new Float32Array(n * 3); c.copy(m.color);
        for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const tm = tintMat(m);
        if (!by.has(tm)) by.set(tm, { geos: [], shadow: false });
        const e = by.get(tm); e.geos.push(geo); e.shadow = e.shadow || o.castShadow;
        gone.push(o);
    }
    if (gone.length < 2) return g;
    for (const o of gone) g.remove(o);
    for (const [mat, e] of by) {
        const mm = new THREE.Mesh(mergeGeometries(e.geos), mat);
        mm.castShadow = e.shadow; mm.receiveShadow = true; g.add(mm);
        for (const q of e.geos) q.dispose();
    }
    return g;
}
/**
 * Ein fertiges Gebäude zusammenfassen (die Szene ruft das beim Platzieren für alle gewöhnlichen Gebäude auf): erst je
 * Material (`bakeGroup`), dann die einfarbigen Reste (`bakeTint`), in jeder Untergruppe für sich – Gruppen bleiben also
 * beweglich. Was sich bewegt, ein-/ausgeblendet wird oder sein Material ändert, darf nicht verschmelzen: das wird
 * AUSPROBIERT – `update`, `setNight` und `setOccupancy` laufen einmal zur Probe, und jedes Netz, dessen Lage,
 * Sichtbarkeit oder Material sich dabei ändert, bleibt einzeln. Ebenso alles Unsichtbare und alles mit `userData`.
 * Wer ein Teil nur selten bewegt (das die Probe nicht erwischt), gibt ihm `userData.keep = true`.
 */
export function bakeBuilding(g) {
    const meshes = [], groups = [g];
    g.traverse((o) => { if (o.isMesh) meshes.push(o); else if (o.isGroup && o !== g) groups.push(o); });
    if (meshes.length < 6) return g;
    const sig = (o) => { const m = Array.isArray(o.material) ? null : o.material, p = o.position, r = o.rotation, q = o.scale;
        return [p.x, p.y, p.z, r.x, r.y, r.z, q.x, q.y, q.z, o.visible ? 1 : 0, m && m.color ? m.color.getHex() : 0,
            m && m.emissive ? m.emissive.getHex() : 0, m ? m.emissiveIntensity || 0 : 0, m ? m.opacity : 1].join(','); };
    const before = meshes.map(sig), fixed = new Set();
    const probe = () => meshes.forEach((o, i) => { if (sig(o) !== before[i]) fixed.add(o); });
    const ud = g.userData;
    for (const run of [() => ud.update && ud.update(3.7, 0.016), () => ud.update && ud.update(61.3, 0.016),
        () => ud.setNight && ud.setNight(true), () => ud.setNight && ud.setNight(false),
        () => ud.setOccupancy && ud.setOccupancy(1), () => ud.setOccupancy && ud.setOccupancy(0)]) {
        try { run(); } catch { /* Probe ohne Szene: darf scheitern */ }
        probe();
    }
    const tagged = [];
    for (const o of meshes) {
        if (!(fixed.has(o) || !o.visible || Object.keys(o.userData).length)) continue;
        if (!o.userData.keep) { o.userData.keep = true; tagged.push(o); }
    }
    for (const gr of groups) { if (!gr.visible) continue; bakeGroup(gr); bakeTint(gr); }
    for (const o of tagged) delete o.userData.keep;
    return g;
}
function bakeGroup(g) {
    const by = new Map(), gone = [];
    for (const o of g.children) {
        if (!o.isMesh || o.userData.keep || Array.isArray(o.material) || o.material.map || o.material.transparent) continue;
        const a = o.geometry.attributes;
        if (!a.position || !a.normal || !a.uv || !o.geometry.index) continue;
        o.updateMatrix();
        const geo = o.geometry.clone(); geo.applyMatrix4(o.matrix);
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
        if (!by.has(o.material)) by.set(o.material, { geos: [], shadow: false });
        const e = by.get(o.material); e.geos.push(geo); e.shadow = e.shadow || o.castShadow;
        gone.push(o);
    }
    for (const o of gone) g.remove(o);
    for (const [mat, e] of by) {
        const m = new THREE.Mesh(mergeGeometries(e.geos), mat);
        m.castShadow = e.shadow; m.receiveShadow = true; g.add(m);
        for (const q of e.geos) q.dispose();
    }
    return g;
}
const DET = {
    dk: new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.7, metalness: 0.3 }),
    warn: new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.6 }),
    conc: new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.95 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x5c626b, roughness: 0.95 }),
    line: new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.8 }),
    larch: new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.85 }),
    glassDk: new THREE.MeshStandardMaterial({ color: 0x27384a, roughness: 0.2, metalness: 0.5 }),
    rib: new THREE.MeshStandardMaterial({ color: 0x8b3a16, roughness: 0.8 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd4362c, roughness: 0.6 }),
    blueP: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x12318c, emissiveIntensity: 0.5, roughness: 0.5 }),
    cars: [0xc0392b, 0x2f6fb5, 0xe8eaed, 0x2b2f36, 0x8a9199, 0x3f7a4d].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3 })),
};
const dbox = (g, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, shadow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = shadow; g.add(m); return m;
};
/** Kleines geparktes Auto aus drei Kisten (für Parkhaus und Vorplätze). */
const parkedCar = (g, x, y, z, ry, k) => {
    const mat = DET.cars[k % DET.cars.length];
    const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = ry;
    dbox(c, mat, 0.62, 0.2, 1.3, 0, 0.2, 0); dbox(c, mat, 0.56, 0.18, 0.7, 0, 0.38, -0.05);
    dbox(c, DET.glassDk, 0.57, 0.13, 0.5, 0, 0.385, -0.05); dbox(c, DET.dk, 0.64, 0.1, 1.0, 0, 0.1, 0);
    if (k % 3 === 0) dbox(c, M.snow, 0.5, 0.05, 0.6, 0, 0.495, -0.05);
    c.updateMatrix();
    for (const o of [...c.children]) { o.updateMatrix(); o.geometry.applyMatrix4(c.matrix.clone().multiply(o.matrix)); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrix(); g.add(o); }
};

/**
 * Kasse. 'small' = Kiosk mit einem Schalter, 'large' = Kassenhalle mit vier Schaltern unter einem Vordach,
 * Anzeigetafel, Absperrgittern für die Schlange und Fahnen.
 */
export function makeTicketOffice(size = 'small') {
    if (size !== 'large') {
        const g = makeTicketKiosk();
        // Ausstattung des Kiosks: Sockel, Schalterfenster mit Rahmen und Ablage, Vordach, Preistafel, Schneerand, Absperrung
        dbox(g, M.stone, 2.36, 0.16, 2.36, 0, 0.08, 0);
        dbox(g, DET.dk, 1.3, 0.06, 0.08, 0, 0.98, 1.13); dbox(g, DET.dk, 1.3, 0.06, 0.08, 0, 0.56, 1.13);
        for (const sx of [-1, 1]) dbox(g, DET.dk, 0.06, 0.46, 0.08, sx * 0.65, 0.77, 1.13);
        dbox(g, M.winGlow, 1.2, 0.36, 0.04, 0, 0.77, 1.115);
        dbox(g, DET.larch, 1.5, 0.05, 0.3, 0, 0.52, 1.28);
        dbox(g, DET.red, 1.9, 0.05, 0.7, 0, 1.2, 1.4, 0.2, 0, 0, true); dbox(g, M.snow, 1.8, 0.05, 0.55, 0, 1.25, 1.42, 0.2);
        dbox(g, DET.dk, 0.5, 0.7, 0.05, -1.5, 0.75, 1.3, 0, 0.3); dbox(g, DET.line, 0.42, 0.1, 0.02, -1.49, 0.95, 1.33, 0, 0.3);
        for (let i = 0; i < 3; i++) dbox(g, DET.line, 0.34, 0.03, 0.02, -1.49, 0.8 - i * 0.1, 1.33, 0, 0.3);
        dbox(g, M.metal, 0.04, 0.5, 0.04, -1.5, 0.25, 1.3);
        for (const sx of [-0.8, 0.8]) { dbox(g, M.metal, 0.04, 0.5, 0.04, sx, 0.25, 1.9); dbox(g, M.metal, 0.04, 0.5, 0.04, sx, 0.25, 2.8); dbox(g, DET.red, 0.03, 0.03, 0.9, sx, 0.46, 2.35); }
        return g;
    }
    const g = new THREE.Group();
    const W = 6.4, D = 3.0, H = 1.6;
    dbox(g, M.stone, W + 0.3, 0.24, D + 0.3, 0, 0.12, 0);
    dbox(g, M.wood, W, H, D, 0, 0.24 + H / 2, 0, 0, 0, 0, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) dbox(g, M.woodDark, 0.14, H + 0.04, 0.14, sx * W / 2, 0.24 + H / 2, sz * D / 2);
    dbox(g, DET.conc, W, 0.5, 0.06, 0, 0.5, D / 2 + 0.01);                                  // verputzter Sockelstreifen
    // vier Schalter: Fenster mit Rahmen, Ablage, Nummer, Sprechschlitz
    for (let i = 0; i < 4; i++) {
        const x = -W / 2 + W * (i + 0.5) / 4;
        dbox(g, DET.dk, 1.2, 0.72, 0.08, x, 1.25, D / 2 + 0.02); dbox(g, M.winGlow, 1.06, 0.58, 0.04, x, 1.25, D / 2 + 0.05).userData.keep = true;
        dbox(g, DET.larch, 1.3, 0.05, 0.3, x, 0.86, D / 2 + 0.17); dbox(g, DET.dk, 0.3, 0.03, 0.05, x, 1.0, D / 2 + 0.07);
        dbox(g, DET.blueP, 0.26, 0.2, 0.04, x, 1.78, D / 2 + 0.04).userData.keep = true;
        // Absperrgitter: je Schalter eine Gasse
        for (const sx of [-1, 1]) {
            for (const z of [0.5, 1.6, 2.7]) dbox(g, M.metal, 0.04, 0.55, 0.04, x + sx * 0.7, 0.28, D / 2 + z);
            dbox(g, DET.red, 0.03, 0.03, 2.2, x + sx * 0.7, 0.5, D / 2 + 1.6);
        }
    }
    // Satteldach mit Schnee, weit vorgezogenes Vordach auf Stützen, Lichtband darunter
    const roof = makePrismRoof(W + 0.7, D + 0.6, 0.9); roof.position.y = 0.24 + H; g.add(roof);
    dbox(g, DET.dk, W + 0.5, 0.1, 1.9, 0, 0.24 + H + 0.02, D / 2 + 0.95, 0.06, 0, 0, true);
    dbox(g, M.snow, W + 0.4, 0.09, 1.8, 0, 0.24 + H + 0.12, D / 2 + 0.95, 0.06);
    for (const sx of [-1, -0.33, 0.33, 1]) dbox(g, M.woodDark, 0.12, H + 0.1, 0.12, sx * (W / 2 - 0.1), 0.24 + H / 2, D / 2 + 1.75, 0, 0, 0, true);
    dbox(g, M.winGlow, W - 0.6, 0.04, 0.12, 0, 0.24 + H - 0.08, D / 2 + 0.9).userData.keep = true;
    // Anzeigetafel über dem Vordach: Schriftzug und Preiszeilen
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.7), new THREE.MeshBasicMaterial({ map: makeLabelTexture('SKIPASS · KASSE', 0xffffff, 0x1d4ed8) }));
    board.position.set(0, 0.24 + H + 0.75, D / 2 + 1.72); g.add(board);
    dbox(g, DET.dk, 3.8, 0.84, 0.08, 0, 0.24 + H + 0.75, D / 2 + 1.66); for (const sx of [-1.6, 1.6]) dbox(g, M.metal, 0.06, 0.5, 0.06, sx, 0.24 + H + 0.3, D / 2 + 1.66);
    // Seiten: Fenster, Personaltür, Infotafel mit Pistenplan, Skiständer, Bank
    for (const sx of [-1, 1]) { dbox(g, DET.dk, 0.06, 0.6, 1.2, sx * (W / 2 + 0.01), 1.25, 0); dbox(g, M.winGlow, 0.06, 0.48, 1.06, sx * (W / 2 + 0.02), 1.25, 0).userData.keep = true; dbox(g, M.snow, 0.12, 0.05, 1.3, sx * (W / 2 + 0.05), 0.93, 0); }
    dbox(g, DET.dk, 0.7, 1.2, 0.06, W * 0.3, 0.84, -D / 2 - 0.01);
    dbox(g, DET.dk, 1.5, 1.0, 0.08, -W / 2 - 1.2, 1.1, D / 2 + 0.8, 0, 0.5); dbox(g, DET.line, 1.36, 0.86, 0.02, -W / 2 - 1.18, 1.1, D / 2 + 0.84, 0, 0.5);
    for (const o of [-0.6, 0.6]) dbox(g, M.metal, 0.05, 0.7, 0.05, -W / 2 - 1.2 + o * 0.88, 0.35, D / 2 + 0.8 - o * 0.48);
    dbox(g, M.metal, 1.6, 0.04, 0.04, W / 2 + 1.1, 0.75, D / 2 + 0.4); for (const o of [-0.75, 0.75]) dbox(g, M.metal, 0.04, 0.75, 0.04, W / 2 + 1.1 + o, 0.375, D / 2 + 0.4);
    for (let i = 0; i < 5; i++) dbox(g, DET.cars[i % DET.cars.length], 0.06, 1.0, 0.03, W / 2 + 0.5 + i * 0.3, 0.55, D / 2 + 0.33, -0.15);
    dbox(g, DET.larch, 1.4, 0.06, 0.3, 0, 0.4, -D / 2 - 0.5); for (const o of [-0.6, 0.6]) dbox(g, M.woodDark, 0.08, 0.4, 0.26, o, 0.2, -D / 2 - 0.5);
    // Fahnen an beiden Ecken
    for (const sx of [-1, 1]) { const fp = makeFlagPole(2.6, {}); fp.position.set(sx * (W / 2 + 0.5), 0, D / 2 + 2.0); g.add(fp); }
    bakeGroup(g);
    return g;
}

/** Skischule (2D: ski_school) — rotes Schild, Fähnchen. */
export function makeSkiSchool() {
    const g = makeSignHut(2.2, 1.8, 0xdc2626);
    for (let i = 0; i < 3; i++) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), M.metal);
        pole.position.set(-0.8 + i * 0.8, 0.75, 1.4); g.add(pole);
        const flag = makeFlagCloth(0.3, 0.18, { color: [0xdc2626, 0x2563eb, 0xf59e0b][i], seg: 10 });
        flag.position.set(-0.8 + i * 0.8, 1.05, 1.4); g.add(flag);
    }
    return g;
}
/** Skiverleih (2D: ski_rental) — Ski-Paare am Giebel. */
export function makeSkiRental() {
    const g = makeSignHut(2.4, 1.9, 0x2563eb);
    for (let i = 0; i < 4; i++) {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.03),
            new THREE.MeshStandardMaterial({ color: [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b][i], roughness: 0.5 }));
        ski.position.set(-0.6 + i * 0.4, 0.85, 1.02); ski.rotation.x = -0.18; g.add(ski);
    }
    return g;
}
/** Sport-/Souvenirshop (2D: sports_shop) — Markise. */
export function makeShop() { return makeSignHut(2.4, 2.0, 0x16a34a, true); }
/** Imbiss (2D: berghuette_gastro klein) — Kiosk mit Theke und Rauch. */
export function makeImbiss() {
    const g = makeSignHut(1.8, 1.5, 0xf59e0b, true);
    const theke = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.3), M.wood);
    theke.position.set(0, 0.95, 0.95); g.add(theke);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), M.stone);
    chimney.position.set(0.55, 1.75, 0); g.add(chimney);
    return g;
}
/** Bushaltestelle (2D: bus_stop) — Glashäuschen mit Schild. */
export function makeBusStop() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.0), M.stone);
    base.position.y = 0.05; g.add(base);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fc3d8, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.45 });
    glass.userData.isWindow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.05), glass);
    back.position.set(0, 0.6, -0.45); g.add(back);
    for (const sx of [-0.97, 0.97]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.9), glass); side.position.set(sx, 0.6, 0); g.add(side); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1.15), M.metal);
    roof.position.y = 1.15; roof.castShadow = true; g.add(roof);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), M.metal);
    post.position.set(1.25, 0.8, 0.3); g.add(post);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }));
    sign.position.set(1.25, 1.5, 0.3); g.add(sign);
    // Schnee auf dem Dach, Sitzbank, Fahrplankasten, Rahmenpfosten, Abfalleimer
    const sn = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 1.1), M.snow); sn.position.y = 1.24; g.add(sn);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.28), M.woodDark); seat.position.set(-0.1, 0.42, -0.26); g.add(seat);
    for (const sx of [-0.7, 0.5]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.24), M.metal); leg.position.set(sx, 0.25, -0.26); g.add(leg); }
    for (const sx of [-1, 1]) for (const sz of [-0.45, 0.42]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), M.metal); fr.position.set(sx * 0.98, 0.6, sz); g.add(fr); }
    const plan = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.03), new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.6 })); plan.position.set(0.72, 0.75, -0.41); g.add(plan);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.3, 8), M.metal); bin.position.set(-1.2, 0.25, 0.25); g.add(bin);
    return g;
}
/** Pistenraupen-Garage (2D: snowcat_garage) — orange Halle mit Rolltor. */
export function makeSnowcatGarage(bays = 1, model = '300') {
    const huge = model === '600', big = model === '500' || huge;
    const g = new THREE.Group();
    // Halle für die großen 500er-Maschinen ist breiter und höher
    const w = (huge ? 4.9 : big ? 4.2 : 3.2) + (bays - 1) * (huge ? 4.0 : big ? 3.4 : 2.6);                  // je Stellplatz breiter
    const H = huge ? 2.5 : big ? 2.1 : 1.6, D = huge ? 4.2 : big ? 3.4 : 2.6;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, H, D),
        new THREE.MeshStandardMaterial({ color: huge ? 0x4b5563 : big ? 0x9a3412 : 0xb45309, roughness: 0.8 }));
    hall.position.y = H / 2; hall.castShadow = hall.receiveShadow = true; g.add(hall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.12, D + 0.3), M.metal);
    roof.position.y = H + 0.06; roof.castShadow = true; g.add(roof);
    // Typschild "300" / "500" über dem Tor
    const typeTex = makeLabelTexture(model, 0xffffff, huge ? 0xb91c1c : big ? 0x7c2d12 : 0xb45309);
    const typePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28),
        new THREE.MeshBasicMaterial({ map: typeTex }));
    typePlate.position.set(-w / 2 + 0.8, H - 0.3, D / 2 + 0.02); g.add(typePlate);
    // ein Rolltor je Pistenraupe
    const doorW = huge ? 3.5 : big ? 3.0 : 2.2, doorH = huge ? 2.05 : big ? 1.7 : 1.2, gap = w / bays;
    for (let b = 0; b < bays; b++) {
        const cx = -w / 2 + gap * (b + 0.5);
        const dw = Math.min(doorW, gap - 0.3);
        const door = new THREE.Mesh(new THREE.BoxGeometry(dw, doorH, 0.06),
            new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.6, metalness: 0.3 }));
        door.position.set(cx, doorH / 2, D / 2 + 0.01); g.add(door);
        for (let i = 0; i < (big ? 6 : 4); i++) {
            const lam = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.02, 0.01), M.metal);
            lam.position.set(cx, 0.25 + i * 0.28, D / 2 + 0.05); g.add(lam);
        }
    }
    const sign2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 }));
    sign2.position.set(w / 2 - 0.7, H - 0.3, D / 2 + 0.03); g.add(sign2);
    // ===== AUSSTATTUNG: Sockel, Schneedach, Attika, Fensterband, Hintertür, Torlampen, Anfahrschutz, Tankstelle =====
    const dk = new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.7, metalness: 0.3 });
    const warn = new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.6 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, D + 0.12), M.stone); sock.position.y = 0.11; g.add(sock);
    const att = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.2, D + 0.34), dk); att.position.y = H - 0.05; g.add(att);
    const sn = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, D + 0.24), M.snow); sn.position.y = H + 0.18; g.add(sn);
    const nWin = Math.max(2, Math.round(D / 1.1));
    for (const sx of [-1, 1]) for (let i = 0; i < nWin; i++) {
        const wz = ((i + 0.5) / nWin - 0.5) * D * 0.8;
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, D * 0.8 / nWin * 0.8), dk); fr.position.set(sx * (w / 2 + 0.005), H * 0.6, wz); g.add(fr);
        const wn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, D * 0.8 / nWin * 0.66), M.winGlow); wn.position.set(sx * (w / 2 + 0.012), H * 0.6, wz); g.add(wn);
    }
    const bdoor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.95, 0.05), dk); bdoor.position.set(w * 0.3, 0.22 + 0.47, -D / 2 - 0.01); g.add(bdoor);
    for (let b = 0; b < bays; b++) {
        const cx = -w / 2 + gap * (b + 0.5), dw = Math.min(doorW, gap - 0.3);
        const lp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.1), M.winGlow); lp.position.set(cx, doorH + 0.14, D / 2 + 0.06); g.add(lp);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.16, 0.1, 0.09), dk); frame.position.set(cx, doorH + 0.03, D / 2 + 0.03); g.add(frame);
        for (const sd of [-1, 1]) {
            const jam = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, 0.09), dk); jam.position.set(cx + sd * (dw / 2 + 0.04), doorH / 2, D / 2 + 0.03); g.add(jam);
            const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), warn); bol.position.set(cx + sd * (dw / 2 + 0.16), 0.25, D / 2 + 0.3); g.add(bol);
        }
    }
    // Dieseltank und Zapfsäule an der Seite
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 12), new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.5, metalness: 0.3 }));
    tank.rotation.x = Math.PI / 2; tank.position.set(-w / 2 - 0.5, 0.5, -D * 0.15); tank.castShadow = true; g.add(tank);
    for (const sz of [-0.35, 0.35]) { const ft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.08), dk); ft.position.set(-w / 2 - 0.5, 0.1, -D * 0.15 + sz); g.add(ft); }
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.18), warn); pump.position.set(-w / 2 - 0.45, 0.3, D * 0.25); g.add(pump);
    // ===== MEHR HALLE: Trapezblech-Rippen, Farbband, Tore mit Fensterzeile, Vorplatz, Dachaufbauten, Strahler, Lager =====
    const nRib = Math.round(w / 0.32);
    for (let i = 0; i <= nRib; i++) dbox(g, DET.rib, 0.05, H - 0.5, 0.03, -w / 2 + w * i / nRib, 0.22 + (H - 0.5) / 2, -D / 2 - 0.012);
    const nRibS = Math.round(D / 0.32);
    for (const sx of [-1, 1]) for (let i = 0; i <= nRibS; i++) dbox(g, DET.rib, 0.03, H * 0.34, 0.05, sx * (w / 2 + 0.012), 0.22 + H * 0.17, -D / 2 + D * i / nRibS);   // unter dem Fensterband
    dbox(g, warn, w + 0.04, 0.09, D + 0.04, 0, H * 0.84, 0);                                   // umlaufendes Farbband
    for (let b2 = 0; b2 < bays; b2++) {
        const cx = -w / 2 + gap * (b2 + 0.5), dw = Math.min(doorW, gap - 0.3);
        dbox(g, DET.glassDk, dw * 0.9, doorH * 0.14, 0.02, cx, doorH * 0.72, D / 2 + 0.045);   // Fensterzeile im Tor
        for (let k = 1; k < 5; k++) dbox(g, DET.dk, 0.03, doorH * 0.14, 0.03, cx - dw * 0.45 + dw * 0.9 * k / 5, doorH * 0.72, D / 2 + 0.05);
        dbox(g, warn, dw, 0.05, 0.02, cx, 0.05, D / 2 + 0.05); dbox(g, DET.dk, dw * 0.2, 0.05, 0.022, cx, 0.05, D / 2 + 0.052);
        dbox(g, DET.conc, dw + 0.6, 0.06, 1.6, cx, 0.03, D / 2 + 0.85);                        // betonierter Vorplatz
        for (const sd of [-1, 1]) dbox(g, warn, 0.06, 0.012, 1.5, cx + sd * (dw / 2 + 0.1), 0.066, D / 2 + 0.85);
    }
    // Dach: Lichtkuppeln, Lüfter, Schneefang, Strahler an der Attika
    for (let i = 0; i < Math.max(2, Math.round(w / 1.6)); i++) {
        const x = -w / 2 + w * (i + 0.5) / Math.max(2, Math.round(w / 1.6));
        dbox(g, DET.glassDk, 0.6, 0.12, 0.9, x, H + 0.3, -D * 0.1); dbox(g, DET.dk, 0.68, 0.06, 0.98, x, H + 0.25, -D * 0.1);
        dbox(g, M.snow, 0.5, 0.05, 0.6, x, H + 0.38, -D * 0.1);
        const fl = dbox(g, M.winGlow, 0.22, 0.12, 0.08, x, H + 0.02, D / 2 + 0.2, 0.5); fl.userData.keep = false;
        dbox(g, DET.dk, 0.04, 0.04, 0.2, x, H + 0.05, D / 2 + 0.1);
    }
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 10), M.metal); fan.position.set(w * 0.32, H + 0.4, D * 0.28); g.add(fan);
    dbox(g, M.metal, 0.16, 0.9, 0.16, -w * 0.36, H + 0.55, D * 0.3, 0, 0, 0, true); dbox(g, DET.dk, 0.22, 0.06, 0.22, -w * 0.36, H + 1.02, D * 0.3);   // Abgaskamin
    // Lager an der rechten Seite: Ersatzschild, Kettenstege auf Paletten, Ölfässer, Schneehaufen
    const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, big ? 2.2 : 1.6, 8, 1, true, 0, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }));
    bl.rotation.set(Math.PI / 2, 0, -0.5); bl.position.set(w / 2 + 0.3, 0.45, -D * 0.1); bl.userData.keep = true; g.add(bl);
    for (let i = 0; i < 2; i++) { dbox(g, DET.larch, 0.8, 0.08, 0.6, w / 2 + 0.6, 0.05, D * 0.3 - i * 0.02); dbox(g, DET.dk, 0.7, 0.16 + i * 0.1, 0.5, w / 2 + 0.6, 0.18 + i * 0.05, D * 0.3); }
    for (let i = 0; i < 3; i++) { const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 10), i === 1 ? DET.red : DET.blueP); dr.position.set(-w / 2 - 0.25 - (i % 2) * 0.28, 0.18, D * 0.42 - Math.floor(i / 2) * 0.3); g.add(dr); }
    const heap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.snow); heap.scale.set(1.3, 0.55, 1); heap.position.set(w / 2 + 0.9, 0, -D * 0.45); g.add(heap);
    bakeGroup(g);
    return g;
}

/**
 * Parkhaus: offene Betondecks mit geparkten Autos, Lärchen-Lamellen vor den Längsseiten, Treppenturm mit Aufzug
 * und Glasfront, Auffahrtsrampe außen, Einfahrt mit Schranken und Kassenautomat, Parkdeck auf dem Dach mit
 * Laternen. Alles Feste ist je Material verschmolzen.
 */
export function makeParkingGarage(floors = 3, w = 12, d = 9) {
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.9 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x8d939b, roughness: 0.95 });
    const fh = 2.2, top = floors * fh;
    dbox(g, new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 }), w + 0.3, 1.6, d + 0.3, 0, -0.75, 0);
    let k = 0;
    for (let f = 0; f <= floors; f++) {
        const y = f * fh;
        dbox(g, deckMat, w, 0.25, d, 0, y + 0.12, 0, 0, 0, 0, true);
        dbox(g, concrete, w + 0.16, 0.3, d + 0.16, 0, y + 0.1, 0);                         // Deckenstirn ringsum
        // Brüstungen (vorn in der Einfahrt offen)
        const rh = 0.55;
        for (const sz of [-1, 1]) {
            if (f === 0 && sz === 1) { dbox(g, concrete, w * 0.5, rh, 0.14, w * 0.25, y + 0.25 + rh / 2, d / 2); continue; }
            dbox(g, concrete, w, rh, 0.14, 0, y + 0.25 + rh / 2, sz * d / 2);
        }
        for (const sx of [-1, 1]) dbox(g, concrete, 0.14, rh, d, sx * w / 2, y + 0.25 + rh / 2, 0);
        dbox(g, M.snow, w + 0.2, 0.05, 0.22, 0, y + 0.25 + rh + 0.02, -d / 2);              // Schnee auf der Brüstung
        // Stellplätze: zwei Reihen, Markierungen, Autos
        const nS = Math.floor((w - 1.6) / 0.95);
        for (const sz of [-1, 1]) for (let i = 0; i <= nS; i++) {
            const x = -w / 2 + 0.8 + i * 0.95;
            dbox(g, DET.line, 0.04, 0.012, 1.5, x, y + 0.252, sz * (d / 2 - 1.0));
            if (i < nS && (i * 7 + f * 3 + (sz > 0 ? 1 : 0)) % 4 !== 0 && !(f === 0 && sz === 1 && x < 0.5)) parkedCar(g, x + 0.475, y + 0.25, sz * (d / 2 - 1.0), sz > 0 ? 0 : Math.PI, k++);
        }
        if (f < floors) {
            // Stützen und Unterzüge
            for (let cx = -w / 2 + 0.3; cx <= w / 2 - 0.25; cx += (w - 0.6) / 4) for (const cz of [-d / 2 + 0.3, 0, d / 2 - 0.3]) dbox(g, concrete, 0.34, fh - 0.25, 0.34, cx, y + 0.25 + (fh - 0.25) / 2, cz, 0, 0, 0, true);
            for (const cz of [-d / 2 + 0.3, 0, d / 2 - 0.3]) dbox(g, concrete, w - 0.3, 0.22, 0.26, 0, y + fh - 0.11, cz);
            // Lärchen-Lamellen vor den Längsseiten und der Rückwand
            const nL = Math.round(w / 0.36);
            for (let i = 0; i <= nL; i++) {
                const x = -w / 2 + w * i / nL;
                dbox(g, DET.larch, 0.07, fh - 0.9, 0.16, x, y + 0.85 + (fh - 0.9) / 2, -d / 2 - 0.12, 0, 0.5);
                if (!(f === 0 && x < 0.2)) dbox(g, DET.larch, 0.07, fh - 0.9, 0.16, x, y + 0.85 + (fh - 0.9) / 2, d / 2 + 0.12, 0, -0.5);
            }
            // Deckenleuchten
            for (let i = 0; i < 4; i++) { const lp = dbox(g, M.winGlow, 0.9, 0.04, 0.1, -w / 2 + w * (i + 0.5) / 4, y + fh - 0.25, 0); lp.userData.keep = true; }
        }
    }
    // Dachdeck: Laternen
    for (const [lx, lz] of [[-w * 0.3, 0], [w * 0.3, 0]]) {
        dbox(g, DET.dk, 0.07, 1.6, 0.07, lx, top + 1.05, lz, 0, 0, 0, true); dbox(g, DET.dk, 0.7, 0.05, 0.1, lx, top + 1.85, lz);
        for (const sx of [-1, 1]) { const lp = dbox(g, M.winGlow, 0.2, 0.04, 0.12, lx + sx * 0.3, top + 1.81, lz); lp.userData.keep = true; }
    }
    // Treppenturm mit Aufzug: Betonkern, Glasfront, Dachscheibe, P-Würfel
    const tx = w / 2 + 0.95, tz = d / 2 - 1.5, tH = top + 2.2;
    dbox(g, concrete, 1.9, tH, 3.0, tx, tH / 2 - 0.2, tz, 0, 0, 0, true);
    dbox(g, DET.glassDk, 0.06, tH - 0.8, 1.6, tx + 0.96, tH / 2, tz + 0.3);
    for (let f = 0; f <= floors; f++) dbox(g, DET.dk, 0.08, 0.08, 1.7, tx + 0.97, f * fh + 0.3, tz + 0.3);
    for (const sz of [-0.5, 0.3, 1.1]) dbox(g, DET.dk, 0.08, tH - 0.8, 0.05, tx + 0.97, tH / 2, tz + sz);
    dbox(g, DET.dk, 2.3, 0.14, 3.4, tx, tH - 0.13, tz); dbox(g, M.snow, 2.1, 0.1, 3.2, tx, tH, tz);
    dbox(g, DET.dk, 0.7, 1.2, 0.05, tx, 0.75, tz + 1.52);                                   // Tür unten
    const cube = dbox(g, DET.blueP, 1.1, 1.1, 1.1, tx, tH + 0.75, tz); cube.userData.keep = true;
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: makeLabelTexture('P', 0xffffff, 0x1d4ed8) }));
        pm.position.set(tx + Math.sin(ry) * 0.56, tH + 0.75, tz + Math.cos(ry) * 0.56); pm.rotation.y = ry; g.add(pm);
    }
    // Außenrampe an der linken Seite: schräge Bahnen von Deck zu Deck mit Brüstung
    for (let f = 0; f < floors; f++) {
        const dir = f % 2 ? -1 : 1, L = d - 1.2, ang = Math.atan2(fh, L);
        dbox(g, deckMat, 1.5, 0.2, Math.hypot(L, fh), -w / 2 - 0.85, f * fh + fh / 2 + 0.12, 0, -dir * ang, 0, 0, true);
        dbox(g, concrete, 0.12, 0.5, Math.hypot(L, fh), -w / 2 - 1.6, f * fh + fh / 2 + 0.45, 0, -dir * ang);
    }
    for (const sz of [-1, 1]) dbox(g, concrete, 0.3, top, 0.3, -w / 2 - 1.5, top / 2, sz * (d / 2 - 0.5), 0, 0, 0, true);
    // Einfahrt vorn links: Insel mit Kassenautomat, zwei Schranken, Höhenbalken, Pfeile
    const ex = -w * 0.25, ez = d / 2 + 0.2;
    dbox(g, DET.asphalt, w * 0.5 + 0.6, 0.05, 2.6, ex, 0.025, ez + 1.2);
    dbox(g, DET.conc, 0.5, 0.16, 1.6, ex, 0.1, ez + 0.9); dbox(g, DET.warn, 0.3, 0.9, 0.3, ex, 0.6, ez + 0.9); dbox(g, DET.dk, 0.22, 0.2, 0.02, ex, 0.8, ez + 1.06);
    for (const sx of [-1, 1]) {
        dbox(g, DET.warn, 0.18, 0.7, 0.18, ex + sx * 0.4, 0.4, ez + 0.5);
        const boom = dbox(g, DET.line, 1.9, 0.06, 0.06, ex + sx * 1.35, 0.72, ez + 0.5); boom.userData.keep = false;
        for (let i = 0; i < 3; i++) dbox(g, DET.red, 0.25, 0.064, 0.064, ex + sx * (0.7 + i * 0.6), 0.72, ez + 0.5);
        dbox(g, DET.line, 0.5, 0.012, 0.16, ex + sx * 1.4, 0.052, ez + 1.6); dbox(g, DET.line, 0.2, 0.012, 0.4, ex + sx * 1.4, 0.052, ez + 1.35, 0, 0.6 * sx);
    }
    dbox(g, DET.warn, w * 0.5, 0.14, 0.1, ex, fh - 0.3, d / 2 + 0.1); for (let i = 0; i < 6; i++) dbox(g, DET.dk, 0.2, 0.142, 0.102, ex - w * 0.22 + i * w * 0.09, fh - 0.3, d / 2 + 0.1);
    const sign = dbox(g, DET.blueP, w * 0.5, 0.5, 0.1, ex, fh + 0.35, d / 2 + 0.14); sign.userData.keep = true;
    bakeGroup(g);
    return g;
}

/** Schneekanone: Mast mit Turbine, sprüht feinen Nebel. */
/** Gastro-Varianten aus dem 2D: Berghütte, Bergrestaurant, Panorama, Sterneküche. */
export function makeGastro(kind = 'restaurant') {
    const g = makeRestaurant();
    if (kind === 'huette') {                  // rustikale kleine Hütte
        g.scale.setScalar(0.8);
        const stack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), M.stone);
        stack.position.set(1.0, 2.3, 0); g.add(stack);
    } else if (kind === 'berg') {             // größeres Bergrestaurant mit Sonnenterrasse
        g.scale.set(1.3, 1.15, 1.3);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.8), M.wood);
        deck.position.set(0, 0.35, 2.1); g.add(deck);
        for (let i = 0; i < 4; i++) {
            const par = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 10),
                new THREE.MeshStandardMaterial({ color: [0xef4444, 0xf59e0b][i % 2], roughness: 0.75 }));
            par.position.set(-1.5 + i * 1.0, 1.25, 2.1); g.add(par);
            const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), M.metal);
            st.position.set(-1.5 + i * 1.0, 0.85, 2.1); g.add(st);
        }
    } else if (kind === 'panorama') {         // Glasfront mit Panoramafenstern
        g.scale.set(1.45, 1.3, 1.4);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 0.1),
            new THREE.MeshStandardMaterial({ color: 0x9fd8ea, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.6 }));
        glass.position.set(0, 1.3, 1.7); g.add(glass);
        for (let i = -2; i <= 2; i++) {
            const mull = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.13), M.metal);
            mull.position.set(i * 1.0, 1.3, 1.72); g.add(mull);
        }
        const tele = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 8), M.metal);
        tele.rotation.x = 0.5; tele.position.set(2.4, 1.1, 2.3); g.add(tele);
    } else if (kind === 'sterne') {           // Sterneküche: Gourmet-Tempel mit Gold & Kerzenlicht
        g.scale.set(1.35, 1.4, 1.3);
        const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.7 });
        const warmGlow = new THREE.MeshStandardMaterial({ color: 0xffe0a3, emissive: 0xffb347, emissiveIntensity: 1.1 });
        // Markise mit Fransen + Eingangssäulen
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.2), gold);
        canopy.position.set(0, 1.9, 1.85); canopy.castShadow = true; g.add(canopy);
        for (let i = 0; i < 9; i++) {
            const fr = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), gold);
            fr.rotation.x = Math.PI; fr.position.set(-1.2 + i * 0.3, 1.78, 2.42); g.add(fr);
        }
        for (const sx of [-1.2, 1.2]) {
            const t = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.3, 10), gold);
            t.position.set(sx, 0.95, 2.3); t.castShadow = true; g.add(t);
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), warmGlow);
            lamp.position.set(sx, 1.72, 2.3); g.add(lamp);
        }
        // Michelin-Stern auf dem First, auf poliertem Sockel
        const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.2, 12), gold);
        pedestal.position.set(0, 2.62, 0); g.add(pedestal);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), gold);
        star.position.set(0, 3.0, 0); star.castShadow = true; g.add(star);
        // Gedeckte Terrassentische mit Kerzen und weißen Decken
        for (const [tx, tz] of [[-1.3, 2.9], [0, 3.2], [1.3, 2.9]]) {
            const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.5, 14),
                new THREE.MeshStandardMaterial({ color: 0xfdfdfd, roughness: 0.85 }));
            cloth.position.set(tx, 0.55, tz); g.add(cloth);
            const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8),
                new THREE.MeshStandardMaterial({ color: 0xfff7e0 }));
            candle.position.set(tx, 0.88, tz); g.add(candle);
            const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), warmGlow);
            flame.position.set(tx, 1.0, tz); g.add(flame);
        }
        // Weinregal-Fenster (warm beleuchtet)
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.06), M.winGlow);
        win.position.set(0, 1.1, 1.72); g.add(win);
    }
    return g;
}
export function makeSnowCannon(size = 'medium') {
    const g = new THREE.Group();
    // Schnee-Lanze: hoher Turm statt Propeller (2D: snow_cannon_large)
    if (size === 'large') {
        const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 4.2, 10), M.metal);
        mast2.position.y = 2.1; mast2.castShadow = true; g.add(mast2);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.5 }));
        head.position.y = 4.4; g.add(head);
        for (let i = 0; i < 4; i++) {
            const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), M.metal);
            const a = i / 4 * Math.PI * 2;
            noz.position.set(Math.cos(a) * 0.2, 4.7, Math.sin(a) * 0.2); g.add(noz);
        }
        const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.4, 12), M.stone);
        base2.position.y = 0.2; base2.receiveShadow = true; g.add(base2);
        // Lanze: Schacht mit Deckel und Ventilkasten, drei Abspannseile, Düsenkranz am schräg gestellten Kopf, Schlauch, Warnring
        dbox(g, DET.dk, 0.9, 0.06, 0.9, 0, 0.43, 0); dbox(g, DET.warn, 0.34, 0.5, 0.3, 0.42, 0.65, 0.2); dbox(g, DET.dk, 0.2, 0.12, 0.02, 0.42, 0.72, 0.36);
        const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.5, 10), DET.red); ring2.position.y = 1.0; g.add(ring2);
        for (let i = 0; i < 3; i++) {
            const a2 = i / 3 * Math.PI * 2 + 0.4, L2 = Math.hypot(1.5, 3.2);
            const guy = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L2, 4), DET.dk);
            guy.position.set(Math.cos(a2) * 0.75, 1.6, Math.sin(a2) * 0.75); guy.rotation.set(0, -a2, Math.atan2(1.5, 3.2), 'YXZ'); g.add(guy);
            dbox(g, DET.conc, 0.22, 0.14, 0.22, Math.cos(a2) * 1.5, 0.07, Math.sin(a2) * 1.5);
        }
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.3, 8), M.metal); arm.position.set(0.42, 4.95, 0); arm.rotation.z = -0.75; g.add(arm);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.5 })); crown.position.set(0.88, 5.42, 0); crown.rotation.z = -0.75; g.add(crown);
        for (let i = 0; i < 8; i++) { const a2 = i / 8 * Math.PI * 2; const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 5), DET.dk); nz.position.set(0.98 + Math.cos(a2) * 0.05, 5.52 + Math.cos(a2) * 0.13, Math.sin(a2) * 0.19); nz.rotation.z = -0.75; g.add(nz); }
        const hose = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 14, Math.PI), DET.dk); hose.position.set(0.9, 0.05, 0.2); hose.rotation.x = Math.PI / 2; g.add(hose);
        bakeGroup(g);
        return g;
    }
    const s = size === 'small' ? 0.72 : 1;
    g.scale.setScalar(s);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 8), M.metal);
    mast.position.y = 0.7; mast.castShadow = true; g.add(mast);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.6, 14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.4 }));
    fan.rotation.z = Math.PI / 2; fan.position.set(0, 1.5, 0); fan.castShadow = true; g.add(fan);
    // Fahrgestell auf Kufen, Schwenkkopf, Ansauggitter, Düsenringe, Schaltkasten, Schlauch und Warnleuchte
    for (const sz of [-1, 1]) { dbox(g, DET.dk, 1.5, 0.06, 0.12, 0, 0.05, sz * 0.5); dbox(g, DET.dk, 0.2, 0.06, 0.12, 0.8, 0.1, sz * 0.5, 0, 0, 0.5); dbox(g, M.metal, 0.06, 0.6, 0.06, -0.3, 0.35, sz * 0.42, sz * 0.3); dbox(g, M.metal, 0.06, 0.6, 0.06, 0.3, 0.35, sz * 0.42, sz * 0.3); }
    dbox(g, M.metal, 0.9, 0.08, 0.9, 0, 0.66, 0);
    for (const sz of [-1, 1]) dbox(g, DET.dk, 0.1, 0.9, 0.06, 0, 1.2, sz * 0.5);                       // Gabel des Schwenkkopfs
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 14), DET.dk); grille.rotation.z = Math.PI / 2; grille.position.set(-0.32, 1.5, 0); g.add(grille);
    for (let i = 0; i < 5; i++) dbox(g, M.metal, 0.02, 0.86 - Math.abs(i - 2) * 0.12, 0.02, -0.345, 1.5, (i - 2) * 0.16);
    for (const [x, r] of [[0.3, 0.37], [0.36, 0.33]]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 18), M.metal); rg.rotation.y = Math.PI / 2; rg.position.set(x, 1.5, 0); g.add(rg); }
    for (let i = 0; i < 10; i++) { const a2 = i / 10 * Math.PI * 2; dbox(g, DET.dk, 0.06, 0.025, 0.025, 0.39, 1.5 + Math.cos(a2) * 0.35, Math.sin(a2) * 0.35); }
    dbox(g, DET.warn, 0.3, 0.4, 0.22, -0.2, 0.92, -0.42); dbox(g, DET.dk, 0.16, 0.1, 0.02, -0.2, 1.0, -0.535);
    const lampC = dbox(g, DET.warn, 0.08, 0.1, 0.08, 0, 1.98, 0); lampC.userData.keep = false;
    const hoseC = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 14, Math.PI), DET.dk); hoseC.position.set(-0.75, 0.05, 0); hoseC.rotation.x = Math.PI / 2; g.add(hoseC);
    const hyd = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 8), DET.blueP); hyd.position.set(-1.2, 0.2, 0); g.add(hyd);
    bakeGroup(g);
    // Nebel-Partikel
    const N = 60;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i*3]=0; pos[i*3+1]=1.5; pos[i*3+2]=0; }
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mist = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.7 }));
    g.add(mist);
    g.userData.mist = mist;
    g.userData.update = (t) => {
        const p = mist.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
            let ph = ((i / p.count) + t * 0.4) % 1;
            p.setX(i, ph * 4);
            p.setY(i, 1.5 + Math.sin(i) * 0.3 - ph * 0.8);
            p.setZ(i, Math.cos(i * 1.3) * 0.4 * ph);
        }
        p.needsUpdate = true;
    };
    return g;
}

/** Funpark: Kicker (Schanze) + Rail. */
export function makeFunpark(size = 'medium') {
    const g = new THREE.Group();
    // Kleiner Park: nur Kicker + Rail; mittel: + Halfpipe/Box; groß: alles
    const lvl = size === 'small' ? 1 : size === 'large' ? 3 : 2;
    const snow = M.snow;
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.6 });
    const railMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4, metalness: 0.6 });
    // Großer + kleiner Kicker (Sprungschanzen)
    const kicker = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 2.6), snow);
    kicker.rotation.x = -0.35; kicker.position.set(-1.2, 0.4, -1.5); kicker.castShadow = true; g.add(kicker);
    const kicker2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.7), snow);
    kicker2.rotation.x = -0.3; kicker2.position.set(1.4, 0.25, -2.2); kicker2.castShadow = true; g.add(kicker2);
    // Gerades Rail + geneigtes Down-Rail
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), railMat);
    rail.rotation.z = Math.PI / 2; rail.position.set(2.6, 0.45, 0.6); g.add(rail);
    for (const sx of [-1.3, 1.3]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45), M.metal); leg.position.set(2.6 + sx, 0.22, 0.6); g.add(leg); }
    const dRail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), railMat2);
    dRail.rotation.z = Math.PI / 2 + 0.22; dRail.position.set(-2.6, 0.55, 1.2); g.add(dRail);
    for (const [sx, h] of [[-1.2, 0.85], [1.2, 0.3]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h), M.metal); leg.position.set(-2.6 + sx, h / 2, 1.2); g.add(leg); }
    // Mini-Halfpipe (zwei geschwungene Schneewände) — ab mittlerer Größe
    if (lvl >= 2) for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.4, 12, 1, true, 0, Math.PI / 2), snow);
        wall.rotation.z = Math.PI / 2; wall.rotation.x = side > 0 ? Math.PI : 0;
        wall.position.set(0.2, 0.45, 2.8 + side * 1.05); wall.castShadow = true; g.add(wall);
    }
    // Box-Feature (breites Slide-Element) — ab mittlerer Größe
    if (lvl >= 2) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.7), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 }));
        box.position.set(0.4, 0.32, -0.3); g.add(box);
    }
    // Bunte Slalom-/Parkfahnen als Rahmen
    const flagCols = [0xdc2626, 0x2563eb, 0xf59e0b, 0x22c55e];
    for (let i = 0; i < 6; i++) {
        const px = -3 + i * 1.25;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), M.metal);
        pole.position.set(px, 0.55, -3.1); g.add(pole);
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: flagCols[i % 4], roughness: 0.7 }));
        fl.position.set(px + 0.15, 0.9, -3.1); g.add(fl);
    }
    // Einfahrts-Bogen
    for (const sx of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), railMat); p.position.set(sx, 0.95, 3.9); g.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 0.22), railMat);
    top.position.set(0, 1.95, 3.9); g.add(top);
    // Zweiter Park-Bereich: Big-Air-Schanze + Wallride + Tubes — nur großer Park
    if (lvl >= 3) {
        const bigAir = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 3.6), snow);
        bigAir.rotation.x = -0.42; bigAir.position.set(-4.6, 0.75, -0.6); bigAir.castShadow = true; g.add(bigAir);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.8, 3.0), new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.6 }));
        wall.rotation.z = 0.22; wall.position.set(4.9, 0.9, -1.4); wall.castShadow = true; g.add(wall);
        for (let i = 0; i < 3; i++) {
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.0, 10), new THREE.MeshStandardMaterial({ color: [0xef4444, 0x0ea5e9, 0xfacc15][i], roughness: 0.5 }));
            tube.rotation.z = Math.PI / 2; tube.position.set(-1.5 + i * 1.6, 0.28, 5.4); g.add(tube);
        }
    }
    g.scale.setScalar(lvl === 1 ? 0.8 : lvl === 3 ? 1.5 : 1.15);
    return g;
}

/** Krankenstation (2D: medical_station) — weißes Häuschen mit rotem Kreuz. */
export function makeMedicalStation() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 2.2), M.stone);
    sock.position.y = 0.14; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.0), white);
    body.position.y = 0.28 + 0.75; body.castShadow = body.receiveShadow = true; g.add(body);
    const rp = makePrismRoof(3.0, 2.4, 0.6); rp.position.y = 1.78; g.add(rp);
    // Rotes Kreuz an der Fassade
    for (const [sx, sy, sz] of [[1.0, 0.16, 0.05], [0.16, 1.0, 0.05]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), red);
        bar.position.set(0, 1.25, 1.03); g.add(bar);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.06), M.woodDark);
    door.position.set(-0.7, 0.78, 1.02); g.add(door);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.05), M.winGlow);
    win.position.set(0.8, 1.0, 1.02); g.add(win);
    // Roter Streifen ums Haus, Fenster an den Seiten und hinten, Vordach, Lampe, Rampe
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.12, 2.04), red); band.position.y = 0.5; g.add(band);
    const frame = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    for (const [x, z, ry] of [[1.31, -0.4, Math.PI / 2], [1.31, 0.45, Math.PI / 2], [-1.31, -0.4, Math.PI / 2], [-1.31, 0.45, Math.PI / 2], [-0.6, -1.01, 0], [0.6, -1.01, 0]]) {
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.04), frame); fr.position.set(x, 1.15, z); fr.rotation.y = ry; g.add(fr);
        const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.06), M.winGlow); w2.position.set(x, 1.15, z); w2.rotation.y = ry; g.add(w2);
    }
    const can = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.5), red); can.position.set(-0.7, 1.38, 1.25); can.rotation.x = 0.2; g.add(can);
    const cs = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.46), M.snow); cs.position.set(-0.7, 1.44, 1.25); cs.rotation.x = 0.2; g.add(cs);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.8), M.stone); ramp.position.set(-0.7, 0.14, 1.45); ramp.rotation.x = 0.3; g.add(ramp);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), M.winGlow); lamp.position.set(-0.7, 1.6, 1.06); g.add(lamp);
    return g;
}
/** Krankenhaus (2D: hospital) — großer Klinikbau mit Hubschrauber-Landeplatz. */
export function makeHospital() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.65 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.4, 4.4), M.stone);
    sock.position.y = 0.2; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 4.0), white);
    body.position.y = 0.4 + 1.7; body.castShadow = body.receiveShadow = true; g.add(body);
    addWindows(g, 5.6, 4.0, 3.4, 0.4);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.2, 4.3), M.metal);
    roof.position.y = 3.9; roof.castShadow = true; g.add(roof);
    // Helipad auf dem Dach
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.08, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));
    pad.position.y = 4.04; g.add(pad);
    // Landeplatz-Höhe am Modell hinterlegen: der Rettungshelikopter parkt
    // exakt hier, ohne dass die Szene den Wert raten muss.
    g.userData.helipadY = 4.09;
    for (const [sx, sy] of [[0.9, 0.14], [0.14, 0.9]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.02, sy), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        m.position.y = 4.09; g.add(m);
    }
    // großes rotes Kreuz an der Front
    for (const [sx, sy] of [[1.4, 0.3], [0.3, 1.4]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.08), red);
        bar.position.set(-1.6, 2.6, 2.04); g.add(bar);
    }
    // ===== AUSSTATTUNG: Eingang mit Glasfront und Vordach, Notaufnahme mit Rampe, Flügelbau, Dachtechnik, Landeplatz-Rand =====
    dbox(g, DET.glassDk, 1.7, 1.3, 0.06, 1.2, 1.05, 2.03); for (const x of [0.4, 1.2, 2.0]) dbox(g, DET.dk, 0.05, 1.3, 0.08, x, 1.05, 2.04);
    dbox(g, DET.dk, 2.3, 0.1, 1.3, 1.2, 1.8, 2.6, 0, 0, 0, true); dbox(g, M.snow, 2.2, 0.08, 1.2, 1.2, 1.89, 2.6);
    for (const x of [0.2, 2.2]) dbox(g, M.metal, 0.08, 1.4, 0.08, x, 1.1, 3.15);
    dbox(g, red, 2.3, 0.2, 0.05, 1.2, 1.72, 3.26); dbox(g, DET.conc, 2.6, 0.12, 1.6, 1.2, 0.34, 2.8); dbox(g, DET.conc, 2.6, 0.12, 0.9, 1.2, 0.2, 3.9, 0.3);
    // Flügelbau links (Bettenhaus, ein Geschoss niedriger) mit Fensterbändern
    dbox(g, white, 2.4, 2.3, 3.2, -4.0, 0.4 + 1.15, -0.2, 0, 0, 0, true); dbox(g, M.stone, 2.6, 0.4, 3.4, -4.0, 0.2, -0.2);
    dbox(g, M.metal, 2.6, 0.16, 3.4, -4.0, 2.78, -0.2); dbox(g, M.snow, 2.4, 0.1, 3.2, -4.0, 2.9, -0.2);
    for (const y of [1.2, 2.1]) { dbox(g, DET.glassDk, 2.0, 0.45, 0.05, -4.0, y, 1.42); dbox(g, DET.glassDk, 0.05, 0.45, 2.6, -5.22, y, -0.2); }
    // Dach: Schneerand, Landeplatz-Beleuchtung, Windsack-Mast, Lüftung
    for (const sz of [-1, 1]) dbox(g, M.snow, 5.7, 0.1, 0.5, 0, 4.05, sz * 1.85);
    for (let i = 0; i < 8; i++) { const a2 = i / 8 * Math.PI * 2; const l = dbox(g, DET.warn, 0.1, 0.06, 0.1, Math.cos(a2) * 1.5, 4.1, Math.sin(a2) * 1.5); l.userData.keep = false; }
    dbox(g, M.metal, 0.05, 1.3, 0.05, 2.5, 4.65, -1.7); dbox(g, DET.warn, 0.4, 0.14, 0.14, 2.7, 5.2, -1.7);
    dbox(g, M.metal, 0.9, 0.5, 0.7, -2.2, 4.25, -1.5); dbox(g, DET.dk, 0.7, 0.06, 0.5, -2.2, 4.53, -1.5);
    return g;
}
/** Werkstatt (2D: workshop) — Halle mit Werkzeugbank und Rolltor. */
export function makeWorkshop() {
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7, metalness: 0.3 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.3, 3.0), M.stone);
    sock.position.y = 0.15; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 2.8), steel);
    body.position.y = 0.3 + 0.9; body.castShadow = body.receiveShadow = true; g.add(body);
    // Tonnendach
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4.0, 16, 1, false, 0, Math.PI), M.metal);
    roof.rotation.z = Math.PI / 2; roof.position.y = 2.1; roof.castShadow = true; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.35 }));
    door.position.set(0, 1.0, 1.42); g.add(door);
    // Werkzeugtafel + Funkenflug-Lampe
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.06), M.woodDark);
    board.position.set(-1.3, 1.4, 1.43); g.add(board);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), M.winGlow);
    lamp.position.set(1.4, 1.7, 1.45); g.add(lamp);
    // Schnee auf dem Scheitel, Sektionaltor mit Fensterreihe, Seitenfenster, Schild, Abluftrohr, Fässer und Paletten
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 3.9, 12, 1, true, Math.PI / 2 - 0.62, 1.24), M.snow);
    cap.rotation.z = Math.PI / 2; cap.position.y = 2.1; g.add(cap);
    const dk = new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.7, metalness: 0.3 });
    const warn = new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.6 });
    for (let i = 0; i < 4; i++) { const lam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.025, 0.02), dk); lam.position.set(0, 0.5 + i * 0.3, 1.46); g.add(lam); }
    for (let i = 0; i < 4; i++) { const dw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.02), M.winGlow); dw.position.set(-0.69 + i * 0.46, 1.42, 1.46); g.add(dw); }
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.16, 2.84), warn); band.position.y = 1.98; g.add(band);
    for (const sx of [-1, 1]) for (const wz of [-0.8, 0, 0.8]) {
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.6), dk); fr.position.set(sx * 1.905, 1.3, wz); g.add(fr);
        const wn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.5), M.winGlow); wn.position.set(sx * 1.915, 1.3, wz); g.add(wn);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.44, 0.06), dk); back.position.set(0, 2.45, 1.48); g.add(back);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.36), new THREE.MeshBasicMaterial({ map: makeLabelTexture('WERKSTATT', 0x1d2430, 0xf2b21c) })); plate.position.set(0, 2.45, 1.52); g.add(plate);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), M.metal); pipe.position.set(1.2, 3.4, -0.7); g.add(pipe);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 8), M.metal); hood.position.set(1.2, 4.1, -0.7); g.add(hood);
    for (const [bx, bz, c] of [[2.25, 0.7, 0x2563eb], [2.55, 0.5, 0xdc2626], [2.3, 0.3, 0x2563eb]]) {
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 10), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3 })); br.position.set(bx, 0.23, bz); g.add(br);
        const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10), M.snow); bs.position.set(bx, 0.48, bz); g.add(bs);
    }
    const pal = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.6), M.woodDark); pal.position.set(-2.4, 0.18, 0.6); g.add(pal);
    const pals = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.07, 0.64), M.snow); pals.position.set(-2.4, 0.39, 0.6); g.add(pals);
    return g;
}
/** Wasserspeicher / Stausee (2D: stausee) — Becken mit Damm und Pumpenhaus. */
export function makeReservoir() {
    const g = new THREE.Group();
    const rock = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 });
    // Damm-Ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.45, 10, 26), rock);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; ring.receiveShadow = true; g.add(ring);
    // Wasserfläche
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.35, 26),
        new THREE.MeshStandardMaterial({ color: 0x1d6fa5, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.9 }));
    water.position.y = 0.28; g.add(water);
    // Pumpenhaus + Rohr
    const hut = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.0), M.wood);
    hut.position.set(3.2, 0.75, 0); hut.castShadow = true; g.add(hut);
    const rp = makePrismRoof(1.4, 1.2, 0.4); rp.position.set(3.2, 1.2, 0); g.add(rp);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 10), M.metal);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(4.5, 0.5, 0); g.add(pipe);
    // Folienböschung innen, verschneite Dammkrone, Zaun ringsum, Steg mit Entnahmeturm, Eisschollen, Rettungsring, Schieber
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 2.7, 0.3, 26, 1, true), new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.8, side: THREE.DoubleSide })); liner.position.y = 0.45; g.add(liner);
    const snowRim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.26, 6, 30), M.snow); snowRim.rotation.x = Math.PI / 2; snowRim.scale.z = 0.5; snowRim.position.y = 0.62; g.add(snowRim);
    for (let i = 0; i < 22; i++) {
        const a2 = i / 22 * Math.PI * 2; if (Math.abs(a2) < 0.3 || Math.abs(a2 - Math.PI * 2) < 0.3) continue;
        dbox(g, M.woodDark, 0.06, 0.55, 0.06, Math.cos(a2) * 3.55, 0.75, Math.sin(a2) * 3.55);
        const a3 = (i + 0.5) / 22 * Math.PI * 2; dbox(g, M.woodDark, 0.04, 0.04, 1.02, Math.cos(a3) * 3.52, 0.92, Math.sin(a3) * 3.52, 0, -a3); dbox(g, M.woodDark, 0.04, 0.04, 1.02, Math.cos(a3) * 3.52, 0.7, Math.sin(a3) * 3.52, 0, -a3);
    }
    dbox(g, DET.larch, 2.0, 0.06, 0.5, -2.3, 0.62, 0); for (const sz of [-0.22, 0.22]) dbox(g, M.metal, 2.0, 0.03, 0.03, -2.3, 0.98, sz);
    for (const x of [-3.2, -2.3, -1.4]) for (const sz of [-0.22, 0.22]) dbox(g, M.metal, 0.03, 0.4, 0.03, x, 0.8, sz);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.9, 10), DET.conc); tower.position.set(-1.2, 0.7, 0); g.add(tower); dbox(g, DET.dk, 0.7, 0.06, 0.7, -1.2, 1.17, 0); dbox(g, DET.blueP, 0.2, 0.3, 0.2, -1.2, 1.34, 0);
    for (const [x, z, r] of [[0.8, 1.2, 0.7], [1.4, -0.9, 0.5], [-0.3, -1.7, 0.6], [0.2, 0.1, 0.4]]) { const ice = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.05, 7), M.snow); ice.position.set(x, 0.47, z); ice.rotation.y = x; g.add(ice); }
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 6, 12), DET.red); buoy.position.set(3.2, 1.0, 0.52); g.add(buoy);
    dbox(g, M.winGlow, 0.3, 0.26, 0.04, 3.2, 0.8, 0.51); dbox(g, DET.dk, 0.4, 0.9, 0.05, 3.2, 0.75, -0.51);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), DET.red); wheel.position.set(4.6, 0.82, 0); wheel.rotation.x = Math.PI / 2; g.add(wheel); dbox(g, M.metal, 0.04, 0.3, 0.04, 4.6, 0.68, 0);
    bakeGroup(g);
    return g;
}
/**
 * Großer Stausee: echte Staumauer mit Bogen, weite Wasserfläche, Krone mit
 * Geländer und Laternen, Überlauf und Pumpstation. Fasst ein Vielfaches
 * eines normalen Wasserspeichers.
 */
export function makeBigReservoir() {
    const g = new THREE.Group();
    const rock = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.85 });
    const R = 7.2;
    // Uferwall rundherum (ohne die Seite, an der die Mauer steht)
    const bank = new THREE.Mesh(new THREE.TorusGeometry(R, 0.9, 10, 40, Math.PI * 1.45), rock);
    bank.rotation.x = Math.PI / 2; bank.rotation.z = -Math.PI * 0.72;
    bank.position.y = 0.55; bank.receiveShadow = true; g.add(bank);
    // Wasserfläche
    const water = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.35, R - 0.6, 0.7, 40),
        new THREE.MeshStandardMaterial({ color: 0x14608f, roughness: 0.1, metalness: 0.45, transparent: true, opacity: 0.92 }));
    water.position.y = 0.5; g.add(water);
    g.userData.water = water;   // für sanftes Wellen-Wippen
    // Staumauer: leicht gebogenes Betonband auf der Talseite
    const dam = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.5, R + 1.4, 2.6, 40, 1, true, -0.55, 1.1), concrete);
    dam.position.y = 1.3; dam.castShadow = dam.receiveShadow = true;
    dam.material.side = THREE.DoubleSide; g.add(dam);
    // Mauerkrone als begehbarer Steg
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.0, R + 1.0, 0.25, 40, 1, true, -0.55, 1.1), concrete);
    crown.position.y = 2.62; crown.material.side = THREE.DoubleSide; g.add(crown);
    // Geländer + Laternen auf der Krone
    const rail = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i <= 9; i++) {
        const a = -0.55 + (i / 9) * 1.1;
        const px = Math.sin(a) * (R + 1.05), pz = Math.cos(a) * (R + 1.05);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), rail);
        post.position.set(px, 3.05, pz); g.add(post);
        if (i % 3 === 0) {
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8),
                new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd98a, emissiveIntensity: 1.1 }));
            lamp.position.set(px, 3.5, pz); g.add(lamp);
        }
    }
    // Überlaufrinne mitten in der Mauer
    const spill = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.2), concrete);
    spill.position.set(0, 2.5, R + 1.0); g.add(spill);
    // Pumpstation am Fuß der Mauer + Druckrohre den Hang hinunter
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.8), M.stone);
    house.position.set(0, 0.75, R + 3.6); house.castShadow = true; g.add(house);
    const hr = makePrismRoof(2.6, 2.2, 0.7); hr.position.set(0, 1.5, R + 3.6); g.add(hr);
    for (const ox of [-0.55, 0.55]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.0, 12), M.metal);
        pipe.rotation.x = Math.PI / 2.6; pipe.position.set(ox, 1.5, R + 2.2);
        pipe.castShadow = true; g.add(pipe);
    }
    // Verschneite Uferkrone, Folienböschung, Handlauf auf der Mauer, Mauerpfeiler, Eisschollen, Bootssteg mit Boot, Pegel, Trafo
    const snowBank = new THREE.Mesh(new THREE.TorusGeometry(R + 0.1, 0.5, 6, 40, Math.PI * 1.45), M.snow); snowBank.rotation.x = Math.PI / 2; snowBank.rotation.z = -Math.PI * 0.72; snowBank.scale.z = 0.5; snowBank.position.y = 1.2; g.add(snowBank);
    for (let i = 0; i < 9; i++) { const a2 = -0.55 + ((i + 0.5) / 9) * 1.1; dbox(g, rail, 0.04, 0.04, 1.02, Math.sin(a2) * (R + 1.05), 3.38, Math.cos(a2) * (R + 1.05), 0, a2 + Math.PI / 2); dbox(g, rail, 0.04, 0.04, 1.02, Math.sin(a2) * (R + 1.05), 3.1, Math.cos(a2) * (R + 1.05), 0, a2 + Math.PI / 2); }
    for (let i = 0; i <= 5; i++) { const a2 = -0.5 + (i / 5) * 1.0; dbox(g, concrete, 0.5, 2.7, 0.7, Math.sin(a2) * (R + 1.45), 1.3, Math.cos(a2) * (R + 1.45), 0.12, a2, 0, true); }
    for (const [x, z, r] of [[2, 1.5, 1.4], [-3, 2.2, 1.0], [-1.5, -3.5, 1.6], [3.8, -2.2, 1.1], [0.5, -0.8, 0.8], [-4.5, -1, 0.9]]) { const ice = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.06, 7), M.snow); ice.position.set(x, 0.87, z); ice.rotation.y = x; g.add(ice); }
    dbox(g, DET.larch, 0.7, 0.07, 3.0, -R + 1.6, 0.95, 0, 0, Math.PI / 2 + 0.2); for (const o of [-1.2, 0, 1.2]) dbox(g, M.woodDark, 0.1, 0.9, 0.1, -R + 1.6 + o, 0.6, o * 0.2 - 0.35);
    dbox(g, DET.red, 1.3, 0.22, 0.5, -R + 2.6, 0.95, 0.9, 0, 0.3); dbox(g, DET.line, 1.1, 0.06, 0.4, -R + 2.6, 1.05, 0.9, 0, 0.3);
    dbox(g, DET.line, 0.14, 1.6, 0.04, 1.4, 1.6, R + 0.42, 0.1); for (let i = 0; i < 5; i++) dbox(g, DET.red, 0.15, 0.1, 0.045, 1.4, 1.0 + i * 0.3, R + 0.43 - i * 0.03, 0.1);
    dbox(g, DET.dk, 0.9, 0.9, 0.7, 2.0, 0.45, R + 3.8); dbox(g, DET.warn, 0.3, 0.3, 0.02, 2.0, 0.55, R + 4.16);
    for (const sx of [-1, 1]) { dbox(g, M.winGlow, 0.5, 0.4, 0.04, sx * 0.5, 0.95, R + 4.51).userData.keep = true; }
    dbox(g, DET.dk, 0.6, 1.0, 0.05, 0, 0.6, R + 2.69);
    bakeGroup(g);
    return g;
}

/** Après-Ski-Bar (2D: apres_ski_bar) — Holzbar mit Terrasse, Lichterkette, Musik. */
export function makeApresSkiBar() {
    const g = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 2.6), M.stone);
    sock.position.y = 0.15; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 2.4), M.woodDark);
    body.position.y = 0.3 + 0.75; body.castShadow = body.receiveShadow = true; g.add(body);
    const rp = makePrismRoof(3.7, 2.9, 0.6); rp.position.y = 1.8; g.add(rp);
    dressHouse(g, 3.2, 2.4, 0.3, 1.5, { rows: [1.15], plaster: false, wh: 0.44 });
    // Terrasse mit Stehtischen
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.6), M.wood);
    deck.position.set(0, 0.3, 2.0); g.add(deck);
    for (const tx of [-1.0, 0.2, 1.3]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), M.metal);
        leg.position.set(tx, 0.7, 2.0); g.add(leg);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), M.wood);
        top.position.set(tx, 1.05, 2.0); g.add(top);
    }
    // Lichterkette über der Terrasse
    const bulbCols = [0xffd166, 0xef476f, 0x06d6a0, 0x118ab2];
    for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8),
            new THREE.MeshStandardMaterial({ color: bulbCols[i % 4], emissive: bulbCols[i % 4], emissiveIntensity: 0.9 }));
        b.position.set(-1.6 + i * 0.4, 2.05 - Math.sin(i / 8 * Math.PI) * 0.18, 2.7); g.add(b);
    }
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.6, roughness: 0.5 }));
    sign.position.set(0, 1.5, 1.24); g.add(sign);
    return g;
}
/** Partyzelt (2D: partyzelt) — gestreiftes Zelt mit Girlanden. */
/**
 * RIESENHOTEL („Grand Resort"): das größte Haus am Platz. Hoher Mittelbau mit zwei abgewinkelten, abgetreppten
 * Flügeln auf einem gläsernen Sockel mit Vorfahrt, davor ein dampfender Außenpool; auf dem Dach Leuchtschrift,
 * Helideck und Fahnen. Die Fensterbänder sind je Geschoss EIN leuchtender Streifen (kein Fenster einzeln),
 * am Ende wird alles Feste je Material verschmolzen. Vorderseite = +z.
 */
export function makeMegaHotel() {
    const g = new THREE.Group();
    const wall = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.85 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 0.6, metalness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x2f4d68, roughness: 0.12, metalness: 0.65, emissive: 0x3a2a10, emissiveIntensity: 0.45 });
    const band = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb347, emissiveIntensity: 0.95 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.65 });
    const pool = new THREE.MeshStandardMaterial({ color: 0x38c6f0, roughness: 0.12, metalness: 0.3, emissive: 0x0e7490, emissiveIntensity: 0.7 });
    const parts = [];
    const box = (mat, bw, bh, bd, x, y, z, ry = 0, shadow = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; g.add(m); parts.push(m); return m; };
    /** Ein Baukörper mit Geschossen: Putz, Holzbalkone als durchlaufende Bänder, Fensterband je Geschoss, Walmdach mit Schnee. */
    const block = (cx, cz, ry, bw, bd, floors, y0) => {
        const fh = 0.95, H = floors * fh, c = Math.cos(ry), s2 = Math.sin(ry);
        const at = (lx, lz) => [cx + lx * c + lz * s2, cz - lx * s2 + lz * c];
        box(wall, bw, H, bd, cx, y0 + H / 2, cz, ry, true);
        for (let f = 0; f < floors; f++) {
            const y = y0 + f * fh;
            for (const sz of [1, -1]) {
                const [wx, wz] = at(0, sz * (bd / 2 + 0.02)); box(band, bw * 0.92, 0.42, 0.04, wx, y + 0.55, wz, ry);
                const [bx, bz] = at(0, sz * (bd / 2 + 0.2)); box(wood, bw + 0.2, 0.07, 0.42, bx, y + 0.22, bz, ry);
                const [rx, rz] = at(0, sz * (bd / 2 + 0.39)); box(wood, bw + 0.2, 0.22, 0.04, rx, y + 0.36, rz, ry);
            }
            for (const sx of [1, -1]) { const [wx, wz] = at(sx * (bw / 2 + 0.02), 0); box(band, 0.04, 0.42, bd * 0.7, wx, y + 0.55, wz, ry); }
        }
        // senkrechte Lisenen gliedern die Front
        const nL = Math.max(2, Math.round(bw / 1.6));
        for (let k = 0; k <= nL; k++) for (const sz of [1, -1]) { const [lx, lz] = at(-bw / 2 + bw * k / nL, sz * (bd / 2 + 0.03)); box(wall, 0.14, H, 0.08, lx, y0 + H / 2, lz, ry); }
        // Dach: dunkler Sockel, Schneedecke, Aufbau
        box(dark, bw + 0.5, 0.22, bd + 0.9, cx, y0 + H + 0.11, cz, ry, true);
        box(wood, bw + 0.1, 0.5, bd * 0.6, cx, y0 + H + 0.45, cz, ry);
        box(M.snow, bw + 0.5, 0.14, bd + 0.9, cx, y0 + H + 0.29, cz, ry);
        box(M.snow, bw + 0.2, 0.12, bd * 0.6 + 0.1, cx, y0 + H + 0.76, cz, ry);
        return y0 + H;
    };
    // Sockel mit gläserner Lobby über die ganze Breite
    box(M.stone, 17.5, 0.5, 8.2, 0, 0.25, -0.3);
    box(glass, 15.5, 1.5, 6.2, 0, 1.25, -0.4, 0, true);
    box(dark, 16.2, 0.22, 7.0, 0, 2.1, -0.4);
    for (let k = -7; k <= 7; k++) box(dark, 0.09, 1.5, 0.09, k * 1.05, 1.25, 2.72);
    // Mittelbau und zwei abgewinkelte, niedrigere Flügel
    const topC = block(0, -1.0, 0, 6.0, 4.2, 10, 2.2);
    const topL = block(-6.4, 0.2, 0.42, 7.2, 3.6, 7, 2.2);
    block(6.4, 0.2, -0.42, 7.2, 3.6, 7, 2.2);
    // Dachgeschoss des Mittelbaus: verglaste Panoramabar, Leuchtschrift, Helideck, Fahnen
    box(glass, 4.4, 1.1, 3.0, 0, topC + 1.3, -1.0);
    box(dark, 5.0, 0.16, 3.6, 0, topC + 1.93, -1.0);
    box(M.snow, 5.0, 0.12, 3.6, 0, topC + 2.07, -1.0);
    const sign = makeNeonBanner('GRAND RESORT', { width: 5.2, height: 0.75, color: 0xffd27a, color2: 0xff7a3a });
    sign.position.set(0, topC + 2.75, 0.75); g.add(sign);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 20), dark); pad.position.set(-6.4, topL + 0.42, 0.2); g.add(pad); parts.push(pad);
    const padH = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 5, 24), gold); padH.rotation.x = Math.PI / 2; padH.position.set(-6.4, topL + 0.5, 0.2); g.add(padH); parts.push(padH);
    for (const fx of [-2.2, 2.2]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), M.metal); pole.position.set(fx, topC + 3.1, -2.2); g.add(pole); parts.push(pole);
        const flag = makeFlagCloth(0.9, 0.5, { color: fx < 0 ? 0xc8322c : 0x2b4f9a, seg: 8 }); flag.position.set(fx, topC + 4.0, -2.2); g.add(flag);
    }
    // Vorfahrt: weit auskragendes Vordach auf goldenen Säulen, roter Teppich, Laternen
    box(dark, 6.4, 0.2, 3.2, 0, 2.45, 4.2, 0, true);
    box(band, 6.0, 0.05, 2.8, 0, 2.33, 4.2);
    box(M.snow, 6.4, 0.12, 3.2, 0, 2.61, 4.2);
    for (const sx of [-2.9, 2.9]) for (const sz of [3.0, 5.4]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.0, 10), gold); col.position.set(sx, 1.45, sz); g.add(col); parts.push(col); }
    box(new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.85 }), 2.0, 0.04, 3.6, 0, 0.53, 4.4);
    box(M.stone, 6.6, 0.3, 4.4, 0, 0.35, 4.4);
    // Außenpool mit Liegen und Dampf (der Dampf bewegt sich, bleibt also ein eigenes Objekt)
    box(M.stone, 6.0, 0.3, 3.4, 6.6, 0.35, 5.2);
    const water = box(pool, 5.2, 0.08, 2.6, 6.6, 0.52, 5.2);
    for (let k = 0; k < 4; k++) { box(wall, 0.5, 0.1, 1.1, 4.6 + k * 1.3, 0.55, 7.2); box(wood, 0.5, 0.3, 0.1, 4.6 + k * 1.3, 0.7, 7.7); }
    const NS = 46, sp = new Float32Array(NS * 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const steam = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, transparent: true, opacity: 0.22, depthWrite: false })); steam.frustumCulled = false; g.add(steam);
    // Verschmelzen: alles Feste je Material ein Netz
    {
        const by = new Map();
        for (const o of parts) {
            if (o === water) continue;
            o.updateMatrix();
            const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
            for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k);
            let e = by.get(o.material); if (!e) by.set(o.material, e = { geos: [], shadow: false });
            e.geos.push(q); e.shadow = e.shadow || o.castShadow; g.remove(o);
        }
        for (const [mat, e] of by) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.shadow; m.receiveShadow = true; g.add(m); }
    }
    g.userData.update = (t) => {
        for (let i = 0; i < NS; i++) {
            const ph = ((i / NS) + t * 0.12) % 1, a = i * 2.4;
            sp[i * 3] = 6.6 + Math.cos(a) * 2.2 * (0.4 + (i % 5) * 0.14) + Math.sin(t * 0.6 + i) * 0.3; sp[i * 3 + 1] = 0.6 + ph * 2.6; sp[i * 3 + 2] = 5.2 + Math.sin(a) * 1.1;
        }
        sg.attributes.position.needsUpdate = true;
    };
    g.userData.footprintY = topC + 3;
    return g;
}

/**
 * SKYBAR: moderner Glasbau mit auskragender Dachterrasse. Unten Lounge hinter getönter Verglasung, außen ein
 * Treppenturm, oben Bar unter einem Segel, Loungemöbel, Feuerschalen, Lichterkette – und Gäste, die auf der
 * Terrasse umherschlendern (`userData.update`). Vorderseite = +z.
 */
export function makeSkyBar() {
    const g = new THREE.Group();
    const w = 3.6, d = 3.0, base = 0.4, H = 3.1, top = base + H;          // Oberkante Baukörper = Terrassenboden
    const dark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.6, metalness: 0.4 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0xcdd2d8, roughness: 0.85 });
    const tint = new THREE.MeshStandardMaterial({ color: 0x27425c, roughness: 0.1, metalness: 0.7, emissive: 0x3a2a10, emissiveIntensity: 0.5 });
    const glow = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb347, emissiveIntensity: 1.1 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff5fae, emissive: 0xff2f92, emissiveIntensity: 1.3 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x7fe9f2, emissive: 0x25c7d9, emissiveIntensity: 1.2 });
    const rail = new THREE.MeshStandardMaterial({ color: 0x9fd0e6, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const deckM = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.85 });
    const sofa = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.9 });
    const box = (mat, bw, bh, bd, x, y, z, shadow = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); m.castShadow = shadow; g.add(m); return m; };
    // Sockel und Baukörper: dunkles Tragwerk, dazwischen getönte Glasbänder mit warmem Lichtstreifen je Geschoss
    box(M.stone, w + 0.3, base, d + 0.3, 0, base / 2, 0);
    box(tint, w - 0.1, H, d - 0.1, 0, base + H / 2, 0, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(dark, 0.22, H, 0.22, sx * (w / 2 - 0.08), base + H / 2, sz * (d / 2 - 0.08), true);
    for (let f = 0; f <= 2; f++) {
        const y = base + f * (H / 2);
        box(dark, w + 0.08, 0.16, d + 0.08, 0, y + (f === 2 ? -0.08 : 0.08), 0);
        if (f < 2) { box(glow, w - 0.2, 0.05, 0.02, 0, y + H / 2 - 0.2, d / 2 - 0.03); for (const sx of [-1, 1]) box(glow, 0.02, 0.05, d - 0.2, sx * (w / 2 - 0.03), y + H / 2 - 0.2, 0); }
    }
    for (let k = -2; k <= 2; k++) { box(dark, 0.05, H, 0.05, k * w / 5, base + H / 2, d / 2 - 0.03); box(dark, 0.05, H, 0.05, k * w / 5, base + H / 2, -d / 2 + 0.03); }
    // Eingang mit Vordach und Schriftzug
    box(dark, 1.1, 1.3, 0.08, 0, base + 0.65, d / 2 + 0.02);
    box(glow, 0.9, 1.1, 0.04, 0, base + 0.6, d / 2 + 0.05);
    box(dark, 1.6, 0.08, 0.8, 0, base + 1.42, d / 2 + 0.4);
    box(pink, 1.5, 0.04, 0.04, 0, base + 1.36, d / 2 + 0.79);
    // Treppenturm an der Seite
    box(concrete, 0.9, top + 1.0, 1.1, -w / 2 - 0.5, (top + 1.0) / 2, -d / 2 + 0.6, true);
    for (let k = 0; k < 4; k++) box(glow, 0.02, 0.5, 0.18, -w / 2 - 0.96, 0.9 + k * 0.85, -d / 2 + 0.6);
    box(dark, 1.0, 0.08, 1.2, -w / 2 - 0.5, top + 1.04, -d / 2 + 0.6);
    box(M.snow, 0.96, 0.08, 1.16, -w / 2 - 0.5, top + 1.12, -d / 2 + 0.6);
    // ===== DACHTERRASSE: kragt rundum aus =====
    const tw = w + 1.5, td = d + 1.3, ty = top + 0.12;
    box(dark, tw, 0.2, td, 0, top, 0, true);
    box(deckM, tw - 0.1, 0.05, td - 0.1, 0, ty, 0);
    box(cyan, tw + 0.02, 0.03, 0.03, 0, top - 0.11, td / 2); box(cyan, 0.03, 0.03, td + 0.02, tw / 2, top - 0.11, 0); box(cyan, 0.03, 0.03, td + 0.02, -tw / 2, top - 0.11, 0);
    // Glasbrüstung mit Handlauf
    for (const sz of [-1, 1]) { box(rail, tw, 0.55, 0.03, 0, ty + 0.3, sz * td / 2); box(dark, tw, 0.04, 0.06, 0, ty + 0.59, sz * td / 2); }
    for (const sx of [-1, 1]) { box(rail, 0.03, 0.55, td, sx * tw / 2, ty + 0.3, 0); box(dark, 0.06, 0.04, td, sx * tw / 2, ty + 0.59, 0); }
    // Bar unter einem Segeldach (hinten)
    box(dark, 2.2, 0.55, 0.5, 0.6, ty + 0.3, -td / 2 + 0.6);
    box(glow, 2.2, 0.04, 0.03, 0.6, ty + 0.12, -td / 2 + 0.86);
    box(sofa, 2.3, 0.05, 0.6, 0.6, ty + 0.59, -td / 2 + 0.6);
    for (let k = 0; k < 5; k++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.2, 6), [pink, cyan, glow][k % 3]); bt.position.set(-0.2 + k * 0.4, ty + 0.72, -td / 2 + 0.45); g.add(bt); }
    for (const sx of [-0.55, 1.75]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), dark); post.position.set(sx, ty + 0.75, -td / 2 + 0.2); g.add(post); }
    const sail = box(new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.9, side: THREE.DoubleSide }), 2.7, 0.04, 1.3, 0.6, ty + 1.5, -td / 2 + 0.75); sail.rotation.x = 0.16;
    box(M.snow, 2.6, 0.06, 1.2, 0.6, ty + 1.56, -td / 2 + 0.75).rotation.x = 0.16;
    for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.4, 8), dark); st.position.set(-0.1 + k * 0.7, ty + 0.2, -td / 2 + 1.15); g.add(st); }
    // Lounge-Ecken und Feuerschalen
    for (const [lx, lz] of [[-tw / 2 + 0.75, td / 2 - 0.7], [tw / 2 - 0.75, td / 2 - 0.7]]) {
        box(sofa, 1.1, 0.22, 0.4, lx, ty + 0.14, lz + 0.3); box(sofa, 1.1, 0.3, 0.1, lx, ty + 0.36, lz + 0.46);
        box(sofa, 0.4, 0.22, 0.7, lx - Math.sign(lx) * 0.5, ty + 0.14, lz - 0.1);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.26, 10), dark); bowl.position.set(lx + Math.sign(lx) * -0.05, ty + 0.16, lz - 0.2); g.add(bowl);
        const fire = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 7), new THREE.MeshStandardMaterial({ color: 0xffc04a, emissive: 0xff6a1a, emissiveIntensity: 2.2 })); fire.position.set(bowl.position.x, ty + 0.42, bowl.position.z); g.add(fire);
        fire.userData.flame = true;
    }
    // Heizpilze
    for (const [hx, hz] of [[-tw / 2 + 0.5, -0.3], [tw / 2 - 0.5, -0.2]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.0, 6), dark); pole.position.set(hx, ty + 0.5, hz); g.add(pole);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.12, 10), M.metal); cap.position.set(hx, ty + 1.06, hz); g.add(cap);
        const heat = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8), glow); heat.position.set(hx, ty + 0.94, hz); g.add(heat);
    }
    // Lichterkette rund um die Terrasse an vier Masten
    const bulbs = [];
    const corners = [[-tw / 2 + 0.1, td / 2 - 0.1], [tw / 2 - 0.1, td / 2 - 0.1], [tw / 2 - 0.1, -td / 2 + 0.1], [-tw / 2 + 0.1, -td / 2 + 0.1]];
    corners.forEach(([cx, cz], n) => {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.7, 5), dark); mast.position.set(cx, ty + 0.85, cz); g.add(mast);
        const [nx, nz] = corners[(n + 1) % 4];
        for (let k = 1; k < 7; k++) {
            const f = k / 7, sag = Math.sin(f * Math.PI) * 0.28;
            const bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), [glow, pink, cyan][(k + n) % 3]);
            bl.position.set(cx + (nx - cx) * f, ty + 1.68 - sag, cz + (nz - cz) * f); g.add(bl); bulbs.push(bl);
        }
    });
    // Leuchtschrift über der Front
    const sign = makeNeonBanner('SKYBAR', { width: 2.6, height: 0.6, color: 0xff5fae, color2: 0x36e0ea });
    sign.position.set(0, top - 0.75, d / 2 + 0.16); g.add(sign);
    // ===== GÄSTE auf der Terrasse: schlendern auf einer Runde, bleiben an Bar und Brüstung stehen =====
    const people = [];
    const cols = [0xef4444, 0x2563eb, 0x16a34a, 0xf59e0b, 0x9333ea, 0x0ea5e9, 0xf43f5e, 0xfacc15];
    const bodyGeo = new THREE.CapsuleGeometry(0.075, 0.2, 3, 6), headGeo = new THREE.SphereGeometry(0.06, 7, 6), legGeo = new THREE.BoxGeometry(0.11, 0.2, 0.08);
    const skin = new THREE.MeshStandardMaterial({ color: 0xf1c9a5, roughness: 0.7 }), legM = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
    const rx = tw / 2 - 0.55, rz = td / 2 - 0.5;
    for (let k = 0; k < 8; k++) {
        const pg = new THREE.Group();
        const bd = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: cols[k], roughness: 0.75 })); bd.position.y = 0.36; pg.add(bd);
        const hd = new THREE.Mesh(headGeo, skin); hd.position.y = 0.6; pg.add(hd);
        const lg = new THREE.Mesh(legGeo, legM); lg.position.y = 0.1; pg.add(lg);
        g.add(pg);
        people.push({ g: pg, ph: k / 8 + (k % 3) * 0.031, sp: 0.018 + (k % 4) * 0.004, dir: k % 2 ? 1 : -1, r: 0.72 + (k % 3) * 0.13, pause: k * 1.7 });
    }
    g.userData.update = (t) => {
        for (const q of people) {
            // Runde als abgerundetes Rechteck; alle paar Sekunden bleibt die Figur stehen (Aussicht, Getränk)
            const cyc = (t * 0.13 + q.pause) % 5, moving = cyc < 3.4;
            if (moving) q.ph = (q.ph + q.dir * q.sp * 0.016 * 3.2 + 1) % 1;
            const a = q.ph * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
            const x = Math.sign(c) * Math.pow(Math.abs(c), 0.55) * rx * q.r, z = Math.sign(sn) * Math.pow(Math.abs(sn), 0.55) * rz * q.r + 0.25;
            q.g.position.set(x, ty + 0.03 + (moving ? Math.abs(Math.sin(t * 7 + q.pause)) * 0.02 : 0), z);
            q.g.rotation.y = moving ? Math.atan2(-sn * q.dir, c * q.dir) + Math.PI / 2 : Math.atan2(x, z);
        }
        for (let k = 0; k < bulbs.length; k++) bulbs[k].scale.setScalar(0.85 + 0.3 * Math.abs(Math.sin(t * 2.2 + k * 0.9)));
        g.traverse(o => { if (o.userData.flame) o.scale.set(1, 0.8 + 0.4 * Math.abs(Math.sin(t * 9 + o.position.x * 5)), 1); });
    };
    g.userData.footprintY = ty + 1.7;
    return g;
}

export function makePartyTent() {
    // ===== FESTZELT ALS ECHTE GASTRO =====
    // Rechteckiges Bierzelt mit offener Front: Holzterrasse, Bierbänke,
    // Bar-Theke mit Zapfanlage und Fässern, Lichterketten und Leuchtschild —
    // keine leere Zirkuskuppel mehr.
    const g = new THREE.Group();
    const W = 5.2, D = 4.2, H = 2.1;
    const canvasA = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, side: THREE.DoubleSide });
    const canvasB = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85, side: THREE.DoubleSide });
    // Holzterrasse als Boden, ragt vorn heraus
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.18, D + 2.2), M.wood);
    deck.position.set(0, 0.09, 0.7); deck.receiveShadow = true; g.add(deck);
    // Rückwand + Seitenwände (Front bleibt offen)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), canvasA);
    back.position.set(0, 0.18 + H / 2, -D / 2); g.add(back);
    for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), (sx < 0 ? canvasB : canvasA));
        side.position.set(sx * W / 2, 0.18 + H / 2, 0);
        side.rotation.y = Math.PI / 2; g.add(side);
    }
    // Firstzelt-Dach: zwei geneigte Bahnen, rot-weiß gestreift. Die Streifen
    // liegen zunächst FLACH (Normale nach oben) und werden dann um die
    // First-Achse gekippt — so zeigt die Plane sicher nach außen/oben und das
    // Dach steht nicht mehr auf dem Kopf.
    const roofH = 1.1;
    const slopeLen = Math.hypot(roofH, D / 2) * 1.02;
    const tilt = Math.atan2(roofH, D / 2);
    for (const sx of [-1, 1]) {
        for (let st = 0; st < 4; st++) {
            const geo2 = new THREE.PlaneGeometry(W / 4, slopeLen);
            geo2.rotateX(-Math.PI / 2);                  // flach legen, Normale +Y
            const strip = new THREE.Mesh(geo2, st % 2 ? canvasB : canvasA);
            // um die X-Achse zur Traufe kippen: +z-Seite kippt nach +, -z nach -
            strip.rotation.x = sx * tilt;
            strip.position.set(-W / 2 + (st + 0.5) * (W / 4),
                               0.18 + H + roofH / 2,
                               sx * D / 4);
            strip.castShadow = true; g.add(strip);
        }
    }
    // Firstbalken deckt die Stoßkante ab
    const ridge2 = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.09, 0.14), M.woodDark);
    ridge2.position.set(0, 0.18 + H + roofH, 0); g.add(ridge2);
    // Eckmasten mit kleinen Fahnen
    for (const [mx, mz] of [[-W/2, -D/2], [W/2, -D/2], [-W/2, D/2], [W/2, D/2]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, H + 0.3, 8), M.metal);
        pole.position.set(mx, 0.18 + (H + 0.3) / 2, mz); g.add(pole);
        const flag = makeFlagCloth(0.46, 0.28, { color: 0xfbbf24, seg: 12 });
        flag.position.set(mx, 0.18 + H + 0.4, mz); g.add(flag);
    }
    // ===== BAR-THEKE mit Zapfanlage an der Rückwand =====
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.62, 0.55, 0.5), M.woodDark);
    bar.position.set(0, 0.18 + 0.28, -D / 2 + 0.75); g.add(bar);
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(W * 0.66, 0.06, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.4 }));
    barTop.position.set(0, 0.18 + 0.58, -D / 2 + 0.75); g.add(barTop);
    for (const tx of [-0.5, 0, 0.5]) {           // Zapfhähne
        const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), M.metal);
        tap.position.set(tx, 0.18 + 0.75, -D / 2 + 0.75); g.add(tap);
        const handle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6),
            new THREE.MeshStandardMaterial({ color: [0xdc2626, 0x1d4ed8, 0x16a34a][(tx + 0.5) * 2 | 0], roughness: 0.5 }));
        handle.position.set(tx, 0.18 + 0.92, -D / 2 + 0.75); g.add(handle);
    }
    // Bierfässer neben der Bar
    for (const [bx, bz] of [[-W * 0.38, -D / 2 + 0.6], [-W * 0.38, -D / 2 + 1.15], [W * 0.38, -D / 2 + 0.7]]) {
        const keg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 10),
            new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.4, metalness: 0.6 }));
        keg.position.set(bx, 0.18 + 0.25, bz); g.add(keg);
    }
    // ===== BIERBÄNKE: drei Garnituren unter dem Dach und auf der Terrasse =====
    const mkGarnitur = (x, z, rot) => {
        const set2 = new THREE.Group();
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.55), M.wood);
        table.position.y = 0.55; set2.add(table);
        for (const lx of [-0.65, 0.65]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.5), M.woodDark);
            leg.position.set(lx, 0.28, 0); set2.add(leg);
        }
        for (const bz of [-0.55, 0.55]) {
            const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.26), M.wood);
            bench.position.set(0, 0.34, bz); set2.add(bench);
        }
        set2.position.set(x, 0.18, z); set2.rotation.y = rot;
        g.add(set2);
    };
    mkGarnitur(-1.3, 0.1, 0.12);
    mkGarnitur(1.3, 0.2, -0.08);
    mkGarnitur(0, 1.9, Math.PI / 2 + 0.1);       // auf der Terrasse
    // ===== LICHTERKETTEN über der Front und quer =====
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd76a, emissiveIntensity: 1.4 });
    for (let i = 0; i < 9; i++) {
        const fx = -W / 2 + (i / 8) * W;
        const sag = Math.sin((i / 8) * Math.PI) * 0.22;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), bulbMat);
        bulb.position.set(fx, 0.18 + H + 0.05 - sag, D / 2 + 0.02); g.add(bulb);
        const bulb2 = bulb.clone(); bulb2.position.z = 1.6; bulb2.position.y -= 0.12; g.add(bulb2);
    }
    // Leuchtschild über dem Eingang
    const signTex = makeLabelTexture('FESTZELT', '#fff3c4', '#7c2d12');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5),
        new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffb84d, emissiveMap: signTex,
            emissiveIntensity: 0.9, transparent: true, side: THREE.DoubleSide }));
    sign.position.set(0, 0.18 + H + roofH * 0.45, D / 2 + 0.08); g.add(sign);
    return g;
}
/** Diskothek (2D: diskothek) — dunkler Club mit Leuchtschriftzug und Spots. */
export function makeDisco() {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e1b3a, roughness: 0.5, metalness: 0.25 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 3.4), M.stone);
    sock.position.y = 0.15; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 3.2), dark);
    body.position.y = 0.3 + 1.1; body.castShadow = body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 3.5), M.metal);
    roof.position.y = 2.5; g.add(roof);
    // Neon-Streifen
    for (const [y, col] of [[1.9, 0xec4899], [1.55, 0x8b5cf6], [1.2, 0x22d3ee]]) {
        const n = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.05),
            new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.1 }));
        n.position.set(0, y, 1.63); g.add(n);
    }
    // Discokugel über dem Eingang
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.05, metalness: 1.0 }));
    ball.position.set(0, 2.9, 1.9); g.add(ball);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M.metal);
    rope.position.set(0, 3.3, 1.9); g.add(rope);
    // Eingang mit Vordach und rotem Teppich, Absperrkordeln, Leuchtschrift, Lichtsäulen, Dachstrahler, Bassboxen, Notausgang, Lüftung
    const neon = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1 });
    const pink = neon(0xec4899), cyan = neon(0x22d3ee), vio = neon(0x8b5cf6);
    dbox(g, DET.dk, 1.5, 1.5, 0.5, 0, 1.05, 1.75); dbox(g, DET.glassDk, 1.1, 1.25, 0.06, 0, 0.95, 2.01); dbox(g, pink, 1.3, 0.05, 0.05, 0, 1.62, 2.02); for (const sx of [-1, 1]) dbox(g, pink, 0.05, 1.3, 0.05, sx * 0.62, 0.97, 2.02);
    dbox(g, DET.dk, 2.2, 0.1, 1.4, 0, 1.9, 2.5, 0, 0, 0, true); dbox(g, M.snow, 2.1, 0.07, 1.3, 0, 1.98, 2.5); dbox(g, cyan, 2.2, 0.04, 0.04, 0, 1.84, 3.19);
    dbox(g, DET.red, 1.2, 0.03, 2.2, 0, 0.32, 3.0);
    for (const sx of [-1, 1]) { for (const z of [2.2, 3.1, 4.0]) { dbox(g, M.metal, 0.05, 0.55, 0.05, sx * 0.75, 0.58, z); } dbox(g, DET.red, 0.03, 0.03, 1.8, sx * 0.75, 0.8, 3.1); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshBasicMaterial({ map: makeLabelTexture('CLUB · DISCO', 0xff7ad9, 0x140f2e) })); sign.position.set(0, 2.95, 1.62); g.add(sign);
    dbox(g, DET.dk, 2.8, 0.74, 0.1, 0, 2.95, 1.56);
    for (const sx of [-1, 1]) { dbox(g, vio, 0.08, 2.2, 0.08, sx * 2.06, 1.4, 1.62); dbox(g, cyan, 0.08, 2.2, 0.08, sx * 2.06, 1.4, -1.62); dbox(g, pink, 0.05, 0.05, 3.1, sx * 2.12, 2.3, 0); }
    for (const x of [-1.5, 0, 1.5]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.3, 8), DET.dk); sp.position.set(x, 2.75, 0.8); sp.rotation.x = 0.6; g.add(sp); dbox(g, x === 0 ? pink : cyan, 0.14, 0.02, 0.14, x, 2.86, 0.94, 0.6); }
    for (const sx of [-1, 1]) { dbox(g, DET.dk, 0.6, 0.9, 0.5, sx * 1.45, 0.75, 1.9); const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), M.metal); cone.rotation.x = Math.PI / 2; cone.position.set(sx * 1.45, 0.9, 2.16); g.add(cone); }
    dbox(g, DET.dk, 0.7, 1.3, 0.05, -1.3, 0.95, -1.62); dbox(g, neon(0x22c55e), 0.4, 0.14, 0.04, -1.3, 1.75, -1.63);
    dbox(g, M.metal, 1.0, 0.4, 0.8, 1.2, 2.78, -0.8); dbox(g, DET.dk, 0.8, 0.05, 0.6, 1.2, 3.0, -0.8); dbox(g, M.snow, 4.3, 0.08, 1.2, 0, 2.62, -1.0);
    bakeGroup(g);
    return g;
}
/** Sauna-Anlage (2D: sauna) — Blockhaus mit Ofenrohr und Aufguss-Dampf. */
export function makeSauna() {
    const g = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 2.4), M.stone);
    sock.position.y = 0.14; sock.receiveShadow = true; g.add(sock);
    // Echte Rundholz-Blockbauweise: gestapelte Stämme mit überstehenden Ecken
    const logMat = [M.wood, M.woodDark];
    for (let i = 0; i < 6; i++) {
        const y = 0.4 + i * 0.26;
        const mat = logMat[i % 2];
        if (i % 2 === 0) {                                  // Längsstämme (X-Richtung)
            for (const sz of [-1, 1]) {
                const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.1, 10), mat);
                log.rotation.z = Math.PI / 2;
                log.position.set(0, y, sz * 1.05); log.castShadow = true; g.add(log);
            }
        } else {                                            // Querstämme (Z-Richtung)
            for (const sx of [-1, 1]) {
                const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.5, 10), mat);
                log.rotation.x = Math.PI / 2;
                log.position.set(sx * 1.35, y, 0); log.castShadow = true; g.add(log);
            }
        }
    }
    // Innenwand, damit man nicht durch die Stämme sieht
    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.95 }));
    inner.position.y = 1.2; g.add(inner);
    const rp = makePrismRoof(3.3, 2.6, 0.55); rp.position.y = 1.98; g.add(rp);
    // Holzschindeln auf dem Dach
    for (let r = 0; r < 4; r++) for (const sz of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 0.3), M.woodDark);
        sh.position.set(0, 2.06 + r * 0.11, sz * (1.15 - r * 0.28));
        sh.rotation.x = sz * 0.42; g.add(sh);
    }
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), M.metal);
    pipe.position.set(1.0, 2.4, 0); g.add(pipe);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 8), M.metal);
    cap.position.set(1.0, 2.93, 0); g.add(cap);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.06), M.woodDark);
    door.position.set(0, 0.85, 1.13); g.add(door);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.05), M.winGlow);
    win.position.set(0, 1.5, 1.13); g.add(win);
    // ===== Wellness-Details: Tauchbecken, Ruheliegen, Laternen, Birkenholz =====
    const plunge = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.42, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.3, emissive: 0x0e7490, emissiveIntensity: 0.55 }));
    plunge.position.set(-2.1, 0.35, 0.9); g.add(plunge);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 8, 18), M.woodDark);
    rim.rotation.x = Math.PI / 2; rim.position.set(-2.1, 0.57, 0.9); g.add(rim);
    // zwei Ruheliegen mit Handtüchern
    for (const [lx, lz] of [[1.9, 1.0], [1.9, -0.2]]) {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 1.5), M.wood);
        bed.position.set(lx, 0.35, lz); bed.rotation.x = -0.12; g.add(bed);
        for (const sx of [-0.2, 0.2]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), M.woodDark);
            leg.position.set(lx + sx, 0.17, lz); g.add(leg);
        }
        const towel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
        towel.position.set(lx, 0.43, lz + 0.4); g.add(towel);
    }
    // Warme Laternen am Weg
    const warm = new THREE.MeshStandardMaterial({ color: 0xffe0a3, emissive: 0xffb347, emissiveIntensity: 1.0 });
    for (const [px, pz] of [[-1.5, 1.5], [1.5, 1.5]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 6), M.woodDark);
        post.position.set(px, 0.4, pz); g.add(post);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), warm);
        lamp.position.set(px, 0.92, pz); g.add(lamp);
    }
    // Gestapeltes Brennholz an der Seitenwand
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.7, 8), r % 2 ? M.wood : M.woodDark);
        log.rotation.z = Math.PI / 2;
        log.position.set(-1.75, 0.35 + r * 0.16, -0.55 + c * 0.16); g.add(log);
    }
    return g;
}
/** Große Therme (2D: therme) — Glaskuppel über beleuchtetem Becken. */
export function makeThermalBath() {
    const g = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 5.0), M.stone);
    sock.position.y = 0.18; sock.receiveShadow = true; g.add(sock);
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.2, 4.6),
        new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.6 }));
    base.position.y = 0.35 + 0.6; base.castShadow = base.receiveShadow = true; g.add(base);
    // Innenbecken (leuchtet türkis)
    const pool = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.1, metalness: 0.3, emissive: 0x0891b2, emissiveIntensity: 0.6 }));
    pool.position.y = 1.6; g.add(pool);
    // Glaskuppel
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.0, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x9fd8ea, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
    dome.scale.set(1, 0.75, 0.8); dome.position.y = 1.55; g.add(dome);
    for (let i = 0; i < 8; i++) {   // Kuppelstreben
        const a = i / 8 * Math.PI;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.05, 6, 20, Math.PI), M.metal);
        rib.rotation.y = a; rib.scale.set(1, 0.75, 0.8); rib.position.y = 1.55; g.add(rib);
    }
    // Außen-Whirlpool
    const spa = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, emissive: 0x0e7490, emissiveIntensity: 0.5 }));
    spa.position.set(4.0, 0.6, 1.6); g.add(spa);
    // Fensterbänder und Pfeiler am Sockelbau, Eingangspavillon mit Vordach, Außenbecken mit Rand und Dampf-Liegen, Saunaturm, Schnee
    const wht = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.6 }), aqua = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, emissive: 0x0e7490, emissiveIntensity: 0.5 });
    for (const sz of [-1, 1]) { dbox(g, DET.glassDk, 5.2, 0.6, 0.05, 0, 1.0, sz * 2.31); for (let i = 0; i <= 6; i++) dbox(g, wht, 0.14, 0.7, 0.1, -2.6 + i * 5.2 / 6, 1.0, sz * 2.33); }
    for (const sx of [-1, 1]) { dbox(g, DET.glassDk, 0.05, 0.6, 3.6, sx * 3.01, 1.0, 0); for (let i = 0; i <= 4; i++) dbox(g, wht, 0.1, 0.7, 0.14, sx * 3.03, 1.0, -1.8 + i * 0.9); }
    dbox(g, DET.larch, 6.2, 0.1, 4.8, 0, 1.58, 0); dbox(g, M.snow, 6.1, 0.06, 0.5, 0, 1.66, -2.1); dbox(g, M.snow, 0.5, 0.06, 4.6, -2.8, 1.66, 0);
    dbox(g, wht, 2.2, 1.7, 1.6, -1.6, 1.2, 3.0, 0, 0, 0, true); dbox(g, DET.glassDk, 1.5, 1.2, 0.05, -1.6, 1.0, 3.81); for (const x of [-2.3, -1.6, -0.9]) dbox(g, DET.dk, 0.05, 1.2, 0.07, x, 1.0, 3.82);
    dbox(g, DET.larch, 2.8, 0.1, 1.4, -1.6, 2.1, 4.2, 0, 0, 0, true); dbox(g, M.snow, 2.7, 0.07, 1.3, -1.6, 2.19, 4.2); for (const x of [-2.8, -0.4]) dbox(g, M.metal, 0.08, 1.75, 0.08, x, 1.2, 4.8);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.4), new THREE.MeshBasicMaterial({ map: makeLabelTexture('THERME · SPA', 0xffffff, 0x0e7490) })); sg.position.set(-1.6, 1.85, 3.82); g.add(sg);
    dbox(g, M.stone, 3.6, 0.36, 2.6, 4.3, 0.18, -1.2); dbox(g, DET.larch, 3.4, 0.06, 2.4, 4.3, 0.38, -1.2); dbox(g, aqua, 2.6, 0.06, 1.6, 4.3, 0.4, -1.2).userData.keep = true;
    for (let i = 0; i < 3; i++) { dbox(g, DET.line, 0.5, 0.06, 1.1, 3.4 + i * 0.75, 0.48, 0.9, -0.12); dbox(g, DET.larch, 0.5, 0.05, 0.3, 3.4 + i * 0.75, 0.62, 0.5, -0.9); }
    for (const [x, z] of [[2.7, -2.4], [5.9, -2.4], [5.9, 0.0]]) { dbox(g, M.metal, 0.04, 0.9, 0.04, x, 0.8, z); dbox(g, M.winGlow, 0.12, 0.12, 0.12, x, 1.3, z).userData.keep = true; }
    dbox(g, M.wood, 1.4, 1.5, 1.4, 2.2, 1.1, 3.0, 0, 0, 0, true); const sr = makePrismRoof(1.7, 1.7, 0.6); sr.position.set(2.2, 1.85, 3.0); g.add(sr); dbox(g, DET.dk, 0.5, 1.0, 0.05, 2.2, 0.85, 3.71); dbox(g, M.metal, 0.14, 0.7, 0.14, 2.6, 2.4, 2.7);
    bakeGroup(g);
    return g;
}
/** Toilettenhäuschen (2D: toilettenhauschen) — kleines Servicegebäude mit WC-Schildern. */
export function makeToilet() {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 1.5), M.stone);
    sock.position.y = 0.12; sock.receiveShadow = true; g.add(sock);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 1.3), wallMat);
    body.position.y = 0.24 + 0.75; body.castShadow = body.receiveShadow = true; g.add(body);
    const rp = makePrismRoof(2.1, 1.6, 0.45); rp.position.y = 1.74; g.add(rp);
    // Zwei Türen mit WC-Schildern (Damen/Herren)
    for (const [dx, col] of [[-0.44, 0xdc2626], [0.44, 0x2563eb]]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.06), M.woodDark);
        door.position.set(dx, 0.24 + 0.55, 0.68); g.add(door);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.04), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
        sign.position.set(dx, 1.28, 0.72); g.add(sign);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), M.metal);
        knob.position.set(dx + (dx < 0 ? 0.22 : -0.22), 0.24 + 0.55, 0.73); g.add(knob);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), M.winGlow);
    lamp.position.set(0, 1.45, 0.72); g.add(lamp);
    // Holzverkleidung unten, Oberlichter an den Seiten, Vordach
    const clad = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.6, 1.34), M.woodDark); clad.position.y = 0.24 + 0.3; g.add(clad);
    for (const sx of [-1, 1]) { const ow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.6), M.winGlow); ow.position.set(sx * 0.9, 1.4, 0); g.add(ow); }
    const can = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.4), M.woodDark); can.position.set(0, 1.56, 0.85); can.rotation.x = 0.22; g.add(can);
    const cs = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.07, 0.36), M.snow); cs.position.set(0, 1.62, 0.85); cs.rotation.x = 0.22; g.add(cs);
    return g;
}

// ============================================================
// POIs & DEKO
// ============================================================
/** Gipfelkreuz: Holzkreuz mit Schnee-Auflage auf Felssockel. */
export function makeSummitCross(scale = 1) {
    const g = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), M.stone);
    sock.scale.set(1, 0.5, 1); sock.position.y = 0.2; sock.castShadow = true; g.add(sock);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), M.woodDark);
    post.position.y = 1.4; post.castShadow = true; g.add(post);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.16), M.woodDark);
    cross.position.y = 2.05; cross.castShadow = true; g.add(cross);
    // Schnee auf dem Querbalken
    const snow = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.18), M.snow);
    snow.position.y = 2.15; g.add(snow);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), M.snow);
    cap.position.y = 2.5; g.add(cap);
    g.scale.setScalar(scale);
    return g;
}

/** Panoramabank (am See/Aussichtspunkt). */
export function makeBench() {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.35), M.wood);
    seat.position.y = 0.35; seat.castShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.06), M.wood);
    back.position.set(0, 0.55, -0.15); g.add(back);
    for (const sx of [-0.5, 0.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.32), M.woodDark);
        leg.position.set(sx, 0.17, 0); g.add(leg);
    }
    return g;
}

/** Info-Schild/Wegweiser mit Pfeiltafeln. */
export function makeSignpost() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6), M.woodDark);
    post.position.y = 0.8; post.castShadow = true; g.add(post);
    const colors = [0x2563eb, 0xdc2626, 0x111827];
    colors.forEach((c, i) => {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
        board.position.set(0.28, 1.4 - i * 0.22, 0); g.add(board);
    });
    return g;
}

// Text-Schild als Billboard (Canvas-Textur) — für Gipfelnamen.
export function makeTextSprite(text, sub = '') {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const ctx = cv.getContext('2d');
    // Holz-Schild-Hintergrund
    ctx.fillStyle = 'rgba(30,41,59,0.78)';
    ctx.strokeStyle = 'rgba(200,215,235,0.55)';
    ctx.lineWidth = 3;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(6, 6, 244, 84, 12); ctx.fill(); ctx.stroke(); }
    else { ctx.fillRect(6, 6, 244, 84); ctx.strokeRect(6, 6, 244, 84); }
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, sub ? 40 : 48);
    if (sub) { ctx.fillStyle = '#fcd34d'; ctx.font = '22px Segoe UI, sans-serif'; ctx.fillText(sub, 128, 68); }
    const tex = new THREE.CanvasTexture(cv);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, opacity: 0.82 }));
    spr.scale.set(2.6, 1.0, 1); // dezenter
    return spr;
}

// Findet die N höchsten, räumlich getrennten Gipfel.
export function findTopPeaks(heightmap, gridSize, n = 3, minSep = null) {
    minSep = minSep || gridSize * 0.16;
    const cand = [];
    for (let y = 3; y < gridSize - 3; y += 2) {
        for (let x = 3; x < gridSize - 3; x += 2) {
            cand.push({ x, y, h: heightmap[y * gridSize + x] });
        }
    }
    cand.sort((a, b) => b.h - a.h);
    const peaks = [];
    for (const c of cand) {
        if (peaks.length >= n) break;
        if (peaks.every(p => Math.hypot(p.x - c.x, p.y - c.y) >= minSep)) peaks.push(c);
    }
    return peaks;
}

/* ===================== WETTKAMPF- & PARK-ANLAGEN ===================== */
// Alle drei werden in EINER Richtung durchfahren: die Fahrtrichtung ist die
// lokale +Z-Achse. Der Richtungspfeil in der Bauvorschau zeigt genau dorthin.

/**
 * Halfpipe als ECHTE U-Rinne: der Querschnitt ist ein durchgehendes U-Profil
 * (Viertelkreis - flacher Boden - Viertelkreis), das ueber die volle Laenge
 * extrudiert wird. Fahrtrichtung ist +Z, oben am -Z-Ende steht der Dropin.
 */
export function makeHalfpipe() {
    const g = new THREE.Group();
    const L = 22, R = 3.4, FLAT = 2.6, THICK = 0.45, DECK = 1.5;

    // --- Querschnitt zeichnen: innen befahrbar, aussen Wandstaerke ---
    const sh = new THREE.Shape();
    const xi = FLAT / 2, xo = FLAT / 2 + R;          // Boden- und Deckkante
    sh.moveTo(-xo - DECK, R);                        // linkes Deck aussen
    sh.lineTo(-xo, R);                               // Deckkante links
    sh.absarc(-xi, R, R, Math.PI, Math.PI * 1.5, false);   // Viertelbogen nach unten
    sh.lineTo(xi, 0);                                // flacher Boden
    sh.absarc(xi, R, R, Math.PI * 1.5, Math.PI * 2, false); // Viertelbogen hoch
    sh.lineTo(xo + DECK, R);                         // rechtes Deck
    sh.lineTo(xo + DECK, R - THICK);                 // aussen zurueck
    sh.lineTo(xo, R - THICK);
    sh.absarc(xi, R, R - THICK, Math.PI * 2, Math.PI * 1.5, true);
    sh.lineTo(-xi, -THICK + 0.0001);
    sh.absarc(-xi, R, R - THICK, Math.PI * 1.5, Math.PI, true);
    sh.lineTo(-xo - DECK, R - THICK);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 16 });
    geo.translate(0, 0, -L / 2);
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xe9f2ff, roughness: 0.5, side: THREE.DoubleSide });
    const pipe = new THREE.Mesh(geo, pipeMat);
    pipe.castShadow = pipe.receiveShadow = true;
    g.add(pipe);

    // Blaue Fuehrungslinien auf beiden Deckkanten
    const lineMat = new THREE.MeshStandardMaterial({ color: 0x2b8fe6, roughness: 0.45 });
    for (const sx of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, L), lineMat);
        l.position.set(sx * (xo + 0.1), R + 0.02, 0); g.add(l);
    }
    // Mittellinie im Boden
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, L), lineMat);
    mid.position.set(0, 0.02, 0); g.add(mid);

    // --- Dropin-Turm am oberen Ende (-Z) ---
    const legMat = M.metal;
    for (const lx of [-(xo + DECK), xo + DECK]) for (const lz of [-L / 2 - 0.5, -L / 2 - 2.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, R + 1.7, 6), legMat);
        leg.position.set(lx, (R + 1.7) / 2, lz); leg.castShadow = true; g.add(leg);
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry((xo + DECK) * 2, 0.22, 2.0), M.wood);
    plat.position.set(0, R + 1.7, -L / 2 - 1.3); plat.castShadow = true; g.add(plat);
    // Gelaender auf der Plattform
    for (const lx of [-(xo + DECK) + 0.15, xo + DECK - 0.15]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), legMat);
        post.position.set(lx, R + 2.2, -L / 2 - 1.3); g.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry((xo + DECK) * 2, 0.07, 0.07), legMat);
    rail.position.set(0, R + 2.7, -L / 2 - 1.3); g.add(rail);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry((xo + DECK) * 2 + 0.4, 0.12, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }));
    canopy.position.set(0, R + 3.5, -L / 2 - 1.3); g.add(canopy);
    for (const lx of [-(xo + DECK) + 0.2, xo + DECK - 0.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), legMat);
        post.position.set(lx, R + 2.6, -L / 2 - 1.3); g.add(post);
    }
    // Treppe hinauf
    for (let i = 0; i < 7; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.34), M.wood);
        step.position.set(xo + DECK + 0.7, 0.35 + i * (R + 1.4) / 7, -L / 2 - 1.3 + i * 0.3);
        g.add(step);
    }

    // --- Flutlicht an den Laengsseiten ---
    for (const sx of [-1, 1]) for (const lz of [-L * 0.26, L * 0.26]) {
        const mast = makeFloodlight(6);
        mast.position.set(sx * (xo + DECK + 2.2), 0, lz);
        mast.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(mast);
    }
    // --- Bandenzaun aussen ---
    const bandBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7, side: THREE.DoubleSide });
    const bandRed  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) {
        const z = -L / 2 + (i + 0.5) * (L / 8);
        const pnl = new THREE.Mesh(new THREE.PlaneGeometry(L / 8 - 0.15, 0.9), i % 2 ? bandRed : bandBlue);
        pnl.position.set(sx * (xo + DECK + 3.2), 0.45, z);
        pnl.rotation.y = Math.PI / 2; g.add(pnl);
    }
    return g;
}

/**
 * Kleiner Kicker: Anlauf, Absprungtisch und Landehang — alles aus sauberen
 * Grundkoerpern statt handgestrickter Geometrie, damit keine Flaeche fehlt.
 * Fahrtrichtung ist +Z: man faehrt von -Z an und springt ueber die Kante.
 */
export function makeKicker() {
    const g = new THREE.Group();
    const groomed = new THREE.MeshStandardMaterial({ color: 0xdfeafa, roughness: 0.62 });
    const snow = new THREE.MeshStandardMaterial({ color: 0xeaf2ff, roughness: 0.85 });
    const W = 2.8, H = 1.45;

    // 1) Anlauframpe: flacher Keil, der nach +Z ansteigt (gekippte Platte)
    const rampLen = 4.2;
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(W, 0.26, rampLen), groomed);
    const slope = Math.atan2(H, rampLen);
    ramp.rotation.x = -slope;
    ramp.position.set(0, H / 2, -0.4);
    ramp.castShadow = ramp.receiveShadow = true; g.add(ramp);

    // 2) Schneekoerper unter der Rampe, damit sie nicht schwebt
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, rampLen * 0.92), snow);
    body.position.set(0, H / 2 - 0.12, -0.5);
    body.receiveShadow = true; g.add(body);
    // seitliche Boeschungen
    for (const sx of [-1, 1]) {
        const flank = new THREE.Mesh(new THREE.BoxGeometry(0.5, H * 0.8, rampLen * 0.9), snow);
        flank.position.set(sx * (W / 2 + 0.2), H * 0.36, -0.5);
        flank.rotation.z = sx * 0.28; g.add(flank);
    }

    // 3) Absprungtisch: kurzes waagerechtes Stueck an der Kante
    const table = new THREE.Mesh(new THREE.BoxGeometry(W, 0.28, 1.0), groomed);
    table.position.set(0, H + 0.02, rampLen / 2 - 0.3);
    table.castShadow = true; g.add(table);

    // 4) Landehang: faellt hinter der Kante wieder ab
    const landLen = 4.6;
    const land = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.24, landLen), groomed);
    land.rotation.x = 0.34;
    land.position.set(0, H * 0.52, rampLen / 2 + landLen / 2 - 0.4);
    land.receiveShadow = true; g.add(land);
    const landBody = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, H * 0.9, landLen * 0.8), snow);
    landBody.position.set(0, H * 0.2, rampLen / 2 + landLen * 0.38);
    landBody.rotation.x = 0.34; g.add(landBody);

    // 5) Schneewulst als Fuss, damit der Kicker im Gelaende sitzt
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(W * 1.1, W * 1.7, 0.3, 16), snow);
    skirt.position.set(0, 0.1, 0.6); skirt.receiveShadow = true; g.add(skirt);

    // 6) Zwei Markierungsfahnen an der Einfahrt
    const flagMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7, side: THREE.DoubleSide });
    for (const fx of [-W / 2 - 0.55, W / 2 + 0.55]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), M.metal);
        pole.position.set(fx, 0.95, -rampLen / 2 - 0.3); g.add(pole);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.36, 8),
            new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }));
        base.position.set(fx, 0.18, -rampLen / 2 - 0.3); g.add(base);
        const flag = makeFlagCloth(0.76, 0.48, { color: flagMat.color?.getHex?.() ?? 0xf97316 });
        flag.position.set(fx, 1.66, -rampLen / 2 - 0.3); g.add(flag);
    }
    // Holzschild seitlich
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.08), M.wood);
    sign.position.set(-W / 2 - 1.0, 0.55, -0.6); sign.rotation.y = 0.35; g.add(sign);
    return g;
}
export function makeRaceCourse() {
    const g = new THREE.Group();
    const L = 30, W = 9;
    const piste = new THREE.MeshStandardMaterial({ color: 0xeef5ff, roughness: 0.6 });
    const lane = new THREE.Mesh(new THREE.BoxGeometry(W, 0.18, L), piste);
    lane.position.y = 0.09; lane.receiveShadow = true; g.add(lane);
    // Blaue Ideallinie, leicht geschwungen
    const lineMat = new THREE.MeshStandardMaterial({ color: 0x2b8fe6, roughness: 0.5 });
    for (let i = 0; i < 24; i++) {
        const t = i / 23, z = -L/2 + t * L;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, L / 24), lineMat);
        seg.position.set(Math.sin(t * Math.PI * 2.2) * W * 0.28, 0.2, z); g.add(seg);
    }
    // Torstangen abwechselnd rot/blau, versetzt zur Linie
    const poleR = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const poleB = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 });
    for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9, z = -L/2 + t * L;
        const cx = Math.sin(t * Math.PI * 2.2) * W * 0.28;
        const mat = i % 2 ? poleB : poleR;
        for (const ox of [-0.9, 0.9]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6), mat);
            pole.position.set(cx + ox, 0.75, z); pole.castShadow = true; g.add(pole);
        }
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), mat);
        cloth.position.set(cx, 1.1, z); g.add(cloth);
    }
    // Start- und Zielbogen (+Z = Fahrtrichtung: Start bei -Z, Ziel bei +Z)
    const arch = (z, label) => {
        const a = new THREE.Group();
        const col = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
        for (const ox of [-W/2 - 0.3, W/2 + 0.3]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.0, 0.55), col);
            leg.position.set(ox, 1.5, 0); leg.castShadow = true; a.add(leg);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.9, 0.6), col);
        beam.position.y = 3.3; beam.castShadow = true; a.add(beam);
        const tex = makeLabelTexture(label, '#ffffff', '#dc2626');
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.7, 0.72),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
        plate.position.set(0, 3.3, 0.32); a.add(plate);
        a.position.z = z; return a;
    };
    g.add(arch(-L/2 - 0.5, 'START'));
    g.add(arch(L/2 + 0.5, 'ZIEL'));
    // Anzeigetafel am Ziel (ohne Tribüne — die Strecke bleibt schlank)
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.5, emissive: 0x0a1a2e, emissiveIntensity: 0.5 }));
    board.position.set(-W / 2 - 3.2, 2.4, L / 2 + 0.5); board.castShadow = true; g.add(board);
    for (const bx of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), M.metal);
        leg.position.set(-W / 2 - 3.2 + bx, 1.3, L / 2 + 0.5); g.add(leg);
    }
    const timeTex = makeLabelTexture('1:22.48', '#fbbf24', '#0b1220');
    const timePlate = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.85),
        new THREE.MeshBasicMaterial({ map: timeTex, transparent: true }));
    timePlate.position.set(-W / 2 - 3.2, 2.7, L / 2 + 0.64); g.add(timePlate);
    // Fangnetze links und rechts
    const net = new THREE.MeshStandardMaterial({ color: 0xf05252, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) for (let i = 0; i < 10; i++) {
        const z = -L/2 + (i + 0.5) * (L / 10);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(L / 10 - 0.1, 1.2), net);
        p.position.set(sx * (W/2 + 1.2), 0.6, z); p.rotation.y = Math.PI / 2; g.add(p);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), M.metal);
        post.position.set(sx * (W/2 + 1.2), 0.65, z - L / 20); g.add(post);
    }
    // Flutlicht an beiden Seiten
    for (const sx of [-1, 1]) for (const lz of [-L * 0.3, L * 0.3]) {
        const mast = makeFloodlight(6.5);
        mast.position.set(sx * (W/2 + 2.6), 0, lz);
        mast.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(mast);
    }
    return g;
}

/**
 * GROSSE EINSEILUMLAUFBAHN ("3S-Klasse"): das Prestigeobjekt des Skigebiets.
 * Kuppelbare 10er-Kabinen an einem dicken Förderseil, das über hohe
 * Fachwerk-Stützen mit Rollenbatterien läuft. Beide Stationen sind große
 * Hallen mit Glasfront, Umlenkscheibe, Vordach und Leuchtschriftzug.
 */
export function makeMegaGondola(a, b, groundYs = null, opts = {}) {
    const group = new THREE.Group();
    const d3 = new THREE.Vector3().subVectors(b, a);
    const nd = d3.clone().normalize();
    const perp = new THREE.Vector3(-nd.z, 0, nd.x);
    const yaw = Math.atan2(nd.x, nd.z);
    const CLEAR = 8.4;                       // schwebt deutlich über dem Wald
    const N = 48;

    // ---- Seilverlauf: Stationen + Stützenköpfe ----
    // ===== SEILANSTIEG ERST HINTER DER HALLE =====
    // Vorher war die Anlaufstrecke ein ANTEIL der Bahnlänge (8 %). Bei einer
    // kurzen Bahn sind 8 % nur wenige Meter — das Seil stieg also schon
    // INNERHALB der Station steil an, und die daran hängenden Kabinen
    // schoben sich durch das Hallendach. Ab 300 m fiel es nicht auf, darunter
    // immer. Jetzt zählt eine feste Strecke in Metern, und der Anstieg
    // beginnt erst, wenn die Kabine die Halle verlassen hat.
    const HALL_D = 8.4, HALL_W = 7.4;               // Grundriss der Stationshalle
    const CLEAR_START = HALL_D / 2 + 2.6;           // bis hierhin bleibt das Seil flach
    const CLEAR_RAMP = 16;                          // danach über 16 m auf volle Höhe
    const lenTotal = Math.max(1, d3.length());
    const pts = [];
    for (let i = 0; i <= N; i++) {
        const f = i / N;
        const base = a.clone().lerp(b, f);
        const gy = trackGroundMax(groundYs, f - 0.5 / N, f + 0.5 / N, base.y);     // höchster Boden im Abschnitt, auch quer
        // Abstand zur nächstgelegenen Station IN METERN
        const dStat = Math.min(f, 1 - f) * lenTotal;
        const u = Math.max(0, Math.min(1, (dStat - CLEAR_START) / CLEAR_RAMP));
        const stationBlend = u * u * (3 - 2 * u);
        pts.push(new THREE.Vector3(base.x, gy + 3.4 + CLEAR * stationBlend, base.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);

    // ---- Fachwerk-Stützen mit Rollenbatterie ----
    const nMasts = Math.max(2, Math.round(d3.length() / 13));
    const megaBeacons = [];
    const mastF = [];                        // Stützen-Positionen 0..1 für den Mastschlag
    for (let m = 1; m <= nMasts; m++) {
        const f = m / (nMasts + 1);
        mastF.push(f);
        const top = curve.getPoint(f);
        const gy = groundYs ? groundYs[Math.min(groundYs.length - 1, Math.round(f * (groundYs.length - 1)))] : 0;
        const h = Math.max(2, top.y - gy);
        // Vier Eckrohre + Diagonalen = echtes Gittermast-Bild
        for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, h, 6), M.metal);
            const wo = perp.clone().multiplyScalar(ox).add(nd.clone().multiplyScalar(oz));
            leg.position.set(top.x + wo.x, gy + h / 2, top.z + wo.z);
            leg.castShadow = true; group.add(leg);
        }
        for (let lv = 1; lv * 2.2 < h; lv++) {
            const ring = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.11, 1.25), M.metal);
            ring.position.set(top.x, gy + lv * 2.2, top.z); ring.rotation.y = yaw; group.add(ring);
            // Andreaskreuze zwischen den Etagen
            for (const side of [0, 1]) {
                const axis = side ? nd : perp;
                for (const sgn of [1, -1]) {
                    const ctr = axis.clone().multiplyScalar(0.5 * sgn);
                    const dl = Math.hypot(1.0, 2.2);
                    for (const dsg of [1, -1]) {
                        const dg = new THREE.Mesh(new THREE.BoxGeometry(dl, 0.08, 0.08), M.metal);
                        dg.position.set(top.x + ctr.x, gy + lv * 2.2 - 1.1, top.z + ctr.z);
                        dg.rotation.y = side ? yaw + Math.PI / 2 : yaw;
                        dg.rotation.z = dsg * Math.atan2(2.2, 1.0);
                        group.add(dg);
                    }
                }
            }
        }
        // Traverse mit Rollenbatterien je Fahrtrichtung
        const cross = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.26, 0.34), M.metal);
        cross.position.set(top.x, top.y + 0.25, top.z); cross.rotation.y = yaw; group.add(cross);
        if (m % 2 === 0) {
            const bc = makeBeacon(top.x, top.y + 0.62, top.z, (m * 0.29) % 1);
            group.add(bc.mesh); megaBeacons.push(bc);
        }
        for (const sgn of [-1, 1]) {
            const bat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 1.9), M.woodDark);
            const wo = perp.clone().multiplyScalar(sgn * 1.9);
            bat.position.set(top.x + wo.x, top.y + 0.02, top.z + wo.z); bat.rotation.y = yaw; group.add(bat);
            for (let r = 0; r < 5; r++) {
                const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.15, 10), M.metal);
                const zo = nd.clone().multiplyScalar(-0.72 + r * 0.36);
                roll.rotation.x = Math.PI / 2; roll.rotation.z = yaw;
                roll.position.set(top.x + wo.x + zo.x, top.y - 0.06, top.z + wo.z + zo.z);
                group.add(roll);
            }
        }
    }

    // ---- Zwei Förderseile (Berg-/Talfahrt getrennt) ----
    const GAUGE = 1.9;
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x232b36, roughness: 0.55, metalness: 0.6 });
    for (const sgn of [-1, 1]) {
        const off = perp.clone().multiplyScalar(GAUGE * sgn);
        const shifted = new THREE.CatmullRomCurve3(pts.map(p2 => p2.clone().add(off)));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(shifted, N, 0.11, 8, false), ropeMat));
    }

    // ---- Große Stationshallen ----
    const mkHall = (base, isTop) => {
        const hall = new THREE.Group();
        const W = HALL_W, D = HALL_D, H = 3.95;   // Untersicht 4.45 > Seil 3.4 + Gehänge
        const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.5, D + 1.6), M.stone);
        floor.position.y = 0.25; floor.receiveShadow = true; hall.add(floor);
        // Betonstützen + Glasfassade
        for (const ox of [-W / 2, W / 2]) for (const oz of [-D / 2, 0, D / 2]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, H, 0.4), M.stone);
            col.position.set(ox, 0.5 + H / 2, oz); col.castShadow = true; hall.add(col);
        }
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x8fb4cc, roughness: 0.15,
            metalness: 0.35, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
        for (const ox of [-W / 2 + 0.05, W / 2 - 0.05]) {
            const wall = new THREE.Mesh(new THREE.PlaneGeometry(D, H * 0.82), glassMat);
            wall.position.set(ox, 0.5 + H * 0.5, 0); wall.rotation.y = Math.PI / 2; hall.add(wall);
        }
        // ===== BETONDACH MIT UMLAUFENDEM STAHLGELÄNDER =====
        // Höhe so gewählt, dass die Untersicht sicher über Seil (3.4),
        // Gehänge und Kabinenoberkante liegt — die Kabinen fahren unten
        // durch die Halle, nie mehr durch das Dach.
        {
            const RW2 = W + 2.0, RD = D + 2.4;
            const UND = 0.5 + H;                        // Untersicht des Daches
            const conc = new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.85, metalness: 0.05 });
            const slab = new THREE.Mesh(new THREE.BoxGeometry(RW2, 0.36, RD), conc);
            slab.position.y = UND + 0.18; slab.castShadow = true; slab.receiveShadow = true; hall.add(slab);
            // Unterzüge quer — gliedern die Untersicht
            for (let k = 0; k < 6; k++) {
                const ub = new THREE.Mesh(new THREE.BoxGeometry(RW2 * 0.96, 0.26, 0.34), conc);
                ub.position.set(0, UND - 0.13, -RD * 0.38 + k * (RD * 0.76 / 5)); hall.add(ub);
            }
            // Kragkonsolen an den Längsseiten
            for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
                const cons = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.3), conc);
                cons.position.set(sx * (W / 2 + 0.5), UND - 0.42, -RD * 0.34 + k * (RD * 0.68 / 4));
                cons.rotation.z = sx * 0.24; hall.add(cons);
            }
            // Stahlgeländer auf der Attika: Handlauf, Knieholm, Pfosten
            const TOPY = UND + 0.36;
            const mkRun = (x0, z0, x1, z1) => {
                const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
                const ang = Math.atan2(dx, dz);
                for (const hy of [0.5, 0.98]) {
                    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, L, 8), M.metal);
                    bar.rotation.set(Math.PI / 2, ang, 0);
                    bar.position.set((x0 + x1) / 2, TOPY + hy, (z0 + z1) / 2); hall.add(bar);
                }
                const nP = Math.max(2, Math.round(L / 1.15));
                for (let k = 0; k <= nP; k++) {
                    const u = k / nP;
                    const po = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.0, 8), M.metal);
                    po.position.set(x0 + dx * u, TOPY + 0.5, z0 + dz * u); hall.add(po);
                }
            };
            mkRun(-RW2 / 2, -RD / 2,  RW2 / 2, -RD / 2);
            mkRun(-RW2 / 2,  RD / 2,  RW2 / 2,  RD / 2);
            mkRun(-RW2 / 2, -RD / 2, -RW2 / 2,  RD / 2);
            mkRun( RW2 / 2, -RD / 2,  RW2 / 2,  RD / 2);
            // Technik auf dem Dach: Lüfteraggregat und Kabelpritsche
            const tech = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 1.4),
                new THREE.MeshStandardMaterial({ color: 0x6b747f, roughness: 0.6, metalness: 0.4 }));
            tech.position.set(W * 0.22, TOPY + 0.35, isTop ? RD * 0.24 : -RD * 0.24); hall.add(tech);
            for (let k = 0; k < 4; k++) {
                const gr = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.04, 0.05), M.metal);
                gr.position.set(W * 0.22, TOPY + 0.18 + k * 0.12, isTop ? RD * 0.24 - 0.7 : -RD * 0.24 + 0.7);
                hall.add(gr);
            }
            const tray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, RD * 0.7), M.metal);
            tray.position.set(-W * 0.3, TOPY + 0.16, 0); hall.add(tray);
            // Schnee auf der Attika
            const cap = new THREE.Mesh(new THREE.BoxGeometry(RW2 * 0.98, 0.09, RD * 0.98), M.snow);
            cap.position.y = TOPY + 0.05; hall.add(cap);
        }
        // Neon-Werbebanner an der Hallenflanke
        if (opts.neonAd) {
            const nb = makeNeonBanner(opts.neonAd.text, {
                color: opts.neonAd.color, color2: opts.neonAd.color2,
                width: Math.min(6.4, D * 0.78), height: 1.2 });
            nb.position.set(-(W / 2 + 1.25), 0.5 + H * 0.6, 0);
            nb.rotation.y = -Math.PI / 2;
            hall.add(nb);
            if (nb.userData.update) megaNeon.push(nb.userData.update);
        }
        // Fahnenmasten an den vier Hallenecken
        hall.userData.flagPoles = [];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const fp = makeFlagPole(2.8, { country: _levelCountry, w: 1.15, h: 0.72 });
            fp.position.set(sx * (W / 2 + 0.7), 0.5 + H * 0.62, sz * (D / 2 - 0.3));
            hall.add(fp); hall.userData.flagPoles.push(fp);
        }
        // Große Umlenkscheibe im Inneren
        const sheave = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.42, 28), M.metal);
        sheave.position.set(0, 3.4, isTop ? -D * 0.22 : D * 0.22);
        hall.add(sheave);
        hall.userData.sheave = sheave;
        // Antriebsmotor daneben
        const motor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 2.0),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }));
        motor.position.set(W * 0.28, 0.5 + 0.6, isTop ? D * 0.2 : -D * 0.2); hall.add(motor);
        // Perron mit Geländer und Drehkreuzen
        for (const sx of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, D * 0.7), M.metal);
            rail.position.set(sx * W * 0.3, 1.5, isTop ? D * 0.15 : -D * 0.15); hall.add(rail);
        }
        for (let g2 = 0; g2 < 3; g2++) {
            const gate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), M.metal);
            gate.position.set(-1.4 + g2 * 1.4, 1.0, (isTop ? 1 : -1) * (D / 2 - 0.7)); hall.add(gate);
        }
        // Leuchtschriftzug über dem Eingang
        // ebenfalls ohne Beschriftung
        hall.position.copy(base); hall.rotation.y = yaw;
        group.add(hall);
        return hall;
    };
    const megaNeon = [];
    const hallA = mkHall(a, false);
    const hallB = mkHall(b, true);

    // ---- Kuppelbare 10er-Kabinen ----
    const cabinColor = opts.cabinColor ?? 0xc81e3c;
    const bodyMat = new THREE.MeshStandardMaterial({ color: cabinColor, roughness: 0.42, metalness: 0.42, envMapIntensity: 0.55 });
    const nCab = Math.max(4, Math.round(d3.length() / 11));
    const carriers = [];
    for (let i = 0; i < nCab; i++) {
        const cg = new THREE.Group();
        // Kuppelklemme + Laufwerk auf dem Seil
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.85), M.metal);
        clamp.position.y = 0.04; cg.add(clamp);
        for (const wz of [-0.3, 0.3]) {
            const rollw = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.13, 10), M.woodDark);
            rollw.rotation.x = Math.PI / 2; rollw.position.set(0, 0.16, wz); cg.add(rollw);
        }
        const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.92), M.metal);
        hang.position.y = -0.50; cg.add(hang);
        // Kabinenkörper: großes abgerundetes Volumen
        // ===== 10er-KABINE ALS TONNE =====
        // Ein stehender, leicht bauchiger Rundkörper — die Silhouette einer
        // Tonne. Kein Kasten, keine flachen Wände.
        const CW = 2.70, CH = 1.70, CD = 2.70, cabY = -1.90;
        const RR = CW * 0.5;
        // Bauch: oben und unten etwas enger als in der Mitte
        const bodyG = new THREE.CylinderGeometry(RR * 0.90, RR * 0.90, CH, 22, 3, false);
        {   // Ausbauchung: mittlere Ringe nach außen drücken
            const pa = bodyG.attributes.position, arr = pa.array;
            for (let k = 0; k < arr.length; k += 3) {
                const yy = arr[k + 1] / (CH * 0.5);                 // -1 .. 1
                const bulge = 1 + (1 - yy * yy) * 0.13;             // in der Mitte dicker
                arr[k] *= bulge; arr[k + 2] *= bulge;
            }
            pa.needsUpdate = true; bodyG.computeVertexNormals();
        }
        const cab = new THREE.Mesh(bodyG, bodyMat);
        cab.position.y = cabY; cab.castShadow = true; cg.add(cab);
        // AUSSENRADIUS der ausgebauchten Wand. Alle Anbauten (Fenster,
        // Reifen, Streben) müssen sich daran orientieren — sonst
        // verschwinden sie im Kabinenkörper.
        const RW = RR * 0.90 * 1.13;
        // Fassreifen — das kennzeichnende Merkmal einer Tonne
        for (const ry of [-CH * 0.32, -CH * 0.06, CH * 0.20, CH * 0.38]) {
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(RW * 1.01, 0.033, 6, 26), M.metal);
            hoop.rotation.x = Math.PI / 2;
            hoop.position.y = cabY + ry; cg.add(hoop);
        }
        // ===== RUNDE BULLAUGEN MIT QUERSTREBEN =====
        // Kein Fensterband, sondern einzelne kreisrunde Scheiben rings um die
        // Tonne — jede mit einem waagerechten und einem senkrechten Steg.
        const glass = new THREE.MeshStandardMaterial({ color: 0x9aa9b8, roughness: 0.14,
            metalness: 0.30, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
        glass.userData.isWindow = true;
        {
            const nWin = 8;                       // Bullaugen rings um die Tonne
            const wr = RR * 0.30;                 // Radius eines Fensters
            const winY2 = cabY + CH * 0.06;
            const frameMat = new THREE.MeshStandardMaterial({
                color: 0x9aa4af, roughness: 0.45, metalness: 0.5 });
            for (let k = 0; k < nWin; k++) {
                const ang = (k / nWin) * Math.PI * 2 + Math.PI / nWin;
                // Die Scheibe ist keine flache Platte, sondern eine leicht
                // nach außen gewölbte Kalotte — sonst verschwände sie in der
                // gebauchten Tonnenwand. Der Rand liegt genau auf der Wand,
                // die Kuppe steht rund 0.11 davor.
                const TH = 0.5;                       // halber Öffnungswinkel
                const SR = wr / Math.sin(TH);         // Kugelradius der Kalotte
                const pane = new THREE.Mesh(
                    new THREE.SphereGeometry(SR, 16, 10, 0, Math.PI * 2, 0, TH), glass);
                const ctrR = (RW + 0.01) - SR * Math.cos(TH);
                pane.position.set(Math.sin(ang) * ctrR, winY2, Math.cos(ang) * ctrR);
                pane.rotation.y = ang; pane.rotateX(Math.PI / 2); cg.add(pane);
                // Rahmenring
                const ring = new THREE.Mesh(new THREE.TorusGeometry(wr, 0.026, 6, 18), frameMat);
                ring.position.set(Math.sin(ang) * (RW + 0.03), winY2, Math.cos(ang) * (RW + 0.03));
                ring.rotation.y = ang; cg.add(ring);
                // Querstreben: ein Steg waagerecht, einer senkrecht
                for (const rot of [0, Math.PI / 2]) {
                    const bar = new THREE.Mesh(new THREE.BoxGeometry(wr * 1.95, 0.022, 0.022), frameMat);
                    bar.position.set(Math.sin(ang) * (RW + 0.035), winY2, Math.cos(ang) * (RW + 0.035));
                    bar.rotation.y = ang; bar.rotation.z = rot;
                    cg.add(bar);
                }
            }
        }
        // ===== DECKEL, BODEN UND AUFBAUTEN =====
        // Die Tonne bekommt Profil: abgesetzter Deckelrand, Sockelring,
        // senkrechte Streben zwischen den Bullaugen, Dachluke mit Bügel und
        // eine umlaufende Zierleiste unterhalb der Fenster.
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(RR * 0.99, RR * 0.90, 0.12, 24), bodyMat);
        lid.position.y = cabY + CH / 2 + 0.05; lid.castShadow = true; cg.add(lid);
        const lidRim = new THREE.Mesh(new THREE.TorusGeometry(RW * 0.99, 0.038, 6, 26), M.metal);
        lidRim.rotation.x = Math.PI / 2;
        lidRim.position.y = cabY + CH / 2 + 0.01; cg.add(lidRim);
        const base2 = new THREE.Mesh(new THREE.CylinderGeometry(RR * 0.90, RR * 0.82, 0.14, 24), bodyMat);
        base2.position.y = cabY - CH / 2 - 0.06; cg.add(base2);
        const baseRim = new THREE.Mesh(new THREE.TorusGeometry(RR * 0.90, 0.036, 6, 26), M.metal);
        baseRim.rotation.x = Math.PI / 2;
        baseRim.position.y = cabY - CH / 2 - 0.01; cg.add(baseRim);
        // Senkrechte Streben zwischen den Fenstern
        {
            const strutMat = new THREE.MeshStandardMaterial({ color: 0x9aa4af, roughness: 0.45, metalness: 0.5 });
            const nS = 8;
            for (let k = 0; k < nS; k++) {
                const ang = (k / nS) * Math.PI * 2;   // genau zwischen den Bullaugen
                const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, CH * 0.62, 0.05), strutMat);
                st2.position.set(Math.sin(ang) * (RW + 0.02), cabY + CH * 0.04, Math.cos(ang) * (RW + 0.02));
                st2.rotation.y = ang; cg.add(st2);
            }
        }
        // Zierleiste unterhalb der Fenster
        const trim = new THREE.Mesh(new THREE.TorusGeometry(RW * 1.005, 0.028, 6, 26),
            new THREE.MeshStandardMaterial({ color: 0xeceff3, roughness: 0.4, metalness: 0.3 }));
        trim.rotation.x = Math.PI / 2;
        trim.position.y = cabY - CH * 0.24; cg.add(trim);
        // Dachluke mit Haltebügel
        const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 14), M.metal);
        hatch.position.y = cabY + CH / 2 + 0.13; cg.add(hatch);
        const hoopTop = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.022, 6, 16), M.metal);
        hoopTop.rotation.x = Math.PI / 2;
        hoopTop.position.y = cabY + CH / 2 + 0.19; cg.add(hoopTop);
        // Türfuge mit Griffleiste
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, CH * 0.74, 0.02), M.metal);
        seam.position.set(0, cabY, RW + 0.02); cg.add(seam);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), M.metal);
        handle.position.set(0.14, cabY - CH * 0.08, RW + 0.04); cg.add(handle);

        // Kabinennummer
        const numTex = makeLabelTexture(String(i + 1), '#0f172a', '#f8fafc');
        const num = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22),
            new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
        num.position.set(0, cabY + CH * 0.36, CD / 2 + 0.02); cg.add(num);
        cg.rotation.y = yaw;
        cg.userData.seatInfo = {
            // RING statt Raster: in einer runden Kabine stehen die Gäste im
            // Kreis. Der Radius bleibt sicher innerhalb der Tonnenwand.
            seats: 10, ring: RR * 0.58,
            y: cabY - CH / 2 + 0.03, spread: CW * 0.18,
            rows: 2, rowGap: CD * 0.22, scale: Math.min(1, (CH * 0.82) / 1.55),
            eye: CH * 0.56
        };
        cg.userData.cabinBox = { round: true, r: RW, h: CH, y: cabY, winY: cabY + CH * 0.06, winH: RR * 0.6, panes: 8 };
        group.add(cg);
        carriers.push({ mesh: cg, phase: i / nCab, up: i % 2 === 0,
            seed: (i * 0.6180339887) % 1, riders: null, along: 0,
            info: cg.userData.seatInfo, slots: [] });
    }

    let _lt = 0;
    // ===== FAHRPROFIL EINER KUPPELBAREN UMLAUFBAHN =====
    // In der Station werden die Kabinen vom Seil abgekuppelt und laufen im
    // Reifenförderer LANGSAM durch — draußen auf der Strecke volle Fahrt.
    // Deshalb wird der gleichförmige Umlaufparameter so verzerrt, dass die
    // Geschwindigkeit an beiden Enden auf ca. 35 % abfällt. Nebeneffekt:
    // die Kabinen rücken vor der Station auf, genau wie im Original.
    const SLOW = 0.35;
    const stationWarp = (u) => {
        const sm = u * u * (3 - 2 * u);       // Ableitung 0 an den Rändern
        return SLOW * u + (1 - SLOW) * sm;    // Mischung -> Ableitung SLOW an den Rändern
    };
    const update = (t) => {
        const dtF = Math.max(0.0001, Math.min(0.1, t - _lt)); _lt = t;
        for (const nu of megaNeon) nu(t);
        hallA.userData.sheave.rotation.y = t * 0.5;
        hallB.userData.sheave.rotation.y = -t * 0.5;
        for (const c of carriers) {
            const p = stationWarp((c.phase + t * 0.016) % 1);
            const along = c.up ? p : 1 - p;
            const side = c.up ? -GAUGE : GAUGE;
            const pos = curvePt(curve, along, _cvP).addScaledVector(perp, side);
            // ===== PENDELN AN DER KLEMME =====
            // Große Kabinen schwingen beim Überfahren der Stützen und in
            // Böen leicht nach. Anregung kommt aus der Steigungsänderung.
            const slope = (pos.y - (c._lastY ?? pos.y)) / Math.max(0.0001, dtF);
            c._lastY = pos.y;
            c._swV = (c._swV ?? 0) + ((c._lastSlope ?? 0) - slope) * 0.006;
            c._lastSlope = slope;
            // MASTSCHLAG: beim Überrollen der Rollenbatterie bekommt die
            // Kabine einen kurzen Stoß — das ist im Original deutlich zu sehen.
            {
                const prevA = c._lastAlong ?? along;
                c._lastAlong = along;
                for (const mf of mastF) {
                    if ((prevA - mf) * (along - mf) <= 0 && prevA !== along) {
                        c._swV += (along > prevA ? 1 : -1) * 0.16;
                        break;
                    }
                }
            }
            c._sw = (c._sw ?? 0);
            const OM = 1.6;
            c._swV += -c._sw * OM * OM * dtF;
            c._swV *= Math.pow(0.5, dtF);
            c._sw += c._swV * dtF;
            c._sw = Math.max(-0.15, Math.min(0.15, c._sw));
            c.mesh.position.copy(pos);
            c.mesh.rotation.x = c._sw;
            // Bö: die Tonne legt sich quer und pendelt sichtbar nach
            if (_windGust > 0.01) {
                c.mesh.rotation.z = windCross(yaw) * 0.28
                    + Math.sin(t * 4.9 + c.seed * 17) * _windGust * 0.06;
            } else if (c.mesh.rotation.z !== 0) {
                c.mesh.rotation.z *= 0.92;
                if (Math.abs(c.mesh.rotation.z) < 0.001) c.mesh.rotation.z = 0;
            }
            c.along = along;
        }
    };
    attachNightLights(group, { beacons: megaBeacons });
    group.userData.update = update;
    return {
        group, update, setOccupancy: () => {}, carriers,
        seatPos: (carrier, slot, out) => {
            const inf = carrier.info;
            if (inf.ring) {
                // Runde Kabine: Plätze auf einem Kreis, einer in der Mitte
                const n = Math.max(1, inf.seats - 1);
                if (slot === 0) out.set(0, inf.y, 0);
                else {
                    const a2 = ((slot - 1) / n) * Math.PI * 2;
                    out.set(Math.sin(a2) * inf.ring, inf.y, Math.cos(a2) * inf.ring);
                }
            } else {
                const rows = inf.rows || 1;
                const perRow = Math.ceil(inf.seats / rows);
                const row = Math.floor(slot / perRow), col = slot % perRow;
                out.set((col - (perRow - 1) / 2) * inf.spread, inf.y,
                        rows > 1 ? (row - (rows - 1) / 2) * (inf.rowGap || 0.3) : 0);
            }
            carrier.mesh.localToWorld(out);
            return out;
        }
    };
}

/**
 * ORTSCHAFT (rein dekorativ, kein Spielgebäude).
 *
 * Erzeugt ein kleines Dorf als Ausgangspunkt des Skigebiets: Kirche mit Turm,
 * eine Handvoll Wohnhäuser um einen Platz, ein paar Nebengebäude und ein
 * Ortsschild am Ortseingang. Der Baustil richtet sich nach dem Level, damit
 * Schwarzwald, Dolomiten und Hokkaidō erkennbar verschieden aussehen.
 *
 * `opts.style`  Baustil-Schlüssel (siehe VILLAGE_STYLES)
 * `opts.name`   Ortsname fürs Schild
 * `opts.size`   1..3 — Anzahl der Häuser skaliert damit
 */
const VILLAGE_STYLES = {
    // wall, roof, trim, tower: 'spitz' | 'zwiebel' | 'flach' | 'pagode'
    alpin:      { wall: 0xf1ebdf, roof: 0x7a4034, trim: 0x5a3c26, wood: 0x7a5232, shutter: 0x3f6b4a, flower: 0xd8343c, tower: 'zwiebel', steep: 0.85 },
    schwarzwald:{ wall: 0xf3eee2, roof: 0x5c463a, trim: 0x3f2f24, wood: 0x5e4230, shutter: 0x8a2f2a, flower: 0xe0453a, tower: 'spitz',   steep: 1.0  },
    dolomiten:  { wall: 0xf4ead6, roof: 0x8f5034, trim: 0x6e4a2c, wood: 0x8a6038, shutter: 0x4a6a8a, flower: 0xe26aa0, tower: 'spitz',   steep: 0.7  },
    nordisch:   { wall: 0xa8433a, roof: 0x37404a, trim: 0xf1ede4, wood: 0x8f3830, shutter: 0xf1ede4, frame: 0xf7f4ec, upperWood: false, plain: true, tower: 'spitz', steep: 0.95 },
    nordamerika:{ wall: 0x8a6c4e, roof: 0x3f5a4a, trim: 0x3a2f24, wood: 0x6e5238, shutter: 0x2f4a3a, flower: 0xd8343c, tower: 'spitz',   steep: 0.8  },
    anden:      { wall: 0xe6dcc8, roof: 0x9a5a3a, trim: 0x6a4f38, wood: 0x7a5a3c, shutter: 0x2f6f8a, flower: 0xf0a020, upperWood: false, tower: 'flach', steep: 0.45 },
    japan:      { wall: 0xe9e4d8, roof: 0x4a4f56, trim: 0x3a2c22, wood: 0x4a3526, frame: 0x3a2c22, tower: 'pagode',  steep: 0.55 }
};

export function makeVillage(opts = {}) {
    const S = VILLAGE_STYLES[opts.style] || VILLAGE_STYLES.alpin;
    // Seed macht jeden Ort einzigartig: Hausanzahl, Radien, Drehwinkel und
    // Dachtöne streuen — sonst sähen alle Orte eines Levels gleich aus.
    let vs = ((opts.seed ?? 0) * 2654435761 + 12345) >>> 0;
    const vr = () => { vs = (vs * 1664525 + 1013904223) >>> 0; return vs / 4294967296; };
    const vjit = vr();

    // ===== ORTSGRÖSSE =====
    // Bisher gab es nur drei feste Stufen und dieselbe Ringanordnung — alle
    // Orte sahen dadurch trotz Seed fast gleich aus. Jetzt ist die Größe eine
    // stetige Zahl (0.55 bis 3.4) und der GRUNDRISS wechselt: Weiler,
    // Straßendorf oder Platzdorf. Das unterscheidet die Orte auf den ersten
    // Blick weit stärker als ein paar Häuser mehr.
    const sizeReq = opts.size != null ? opts.size : 2;
    const size = Math.max(0.55, Math.min(3.4, sizeReq * (0.72 + vr() * 0.62)));
    // Grundriss: kleine Orte sind fast immer Weiler oder Straßendörfer,
    // große fast immer Platzdörfer.
    const layoutRoll = vr();
    const layout = size < 1.1 ? (layoutRoll < 0.6 ? 'weiler' : 'strasse')
                 : size < 2.1 ? (layoutRoll < 0.45 ? 'strasse' : layoutRoll < 0.8 ? 'platz' : 'weiler')
                 : (layoutRoll < 0.75 ? 'platz' : 'strasse');
    const g = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: S.wall, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: S.roof, roughness: 0.8 });
    const trimMat = new THREE.MeshStandardMaterial({ color: S.trim, roughness: 0.9 });
    const winMat = new THREE.MeshStandardMaterial({
        color: 0xffe6a8, emissive: 0xffca6a, emissiveIntensity: 0.75, roughness: 0.4 });

    // Weitere Baustoffe der Häuser. Alle Häuser und Scheunen eines Ortes werden am Ende je Material zu EINEM Netz
    // verschmolzen (bakeHouses) – deshalb nur wenige, geteilte Materialien und keine Farbe je Haus.
    const woodMat = new THREE.MeshStandardMaterial({ color: S.wood ?? S.trim, roughness: 0.92 });
    const wall2Mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(S.wall).multiplyScalar(0.9).offsetHSL(0.02, 0.03, 0), roughness: 0.88 });
    surface(wallMat, S.plain ? 'boards' : 'plaster'); surface(wall2Mat, S.plain ? 'boards' : 'plaster'); surface(woodMat, 'planks'); surface(roofMat, 'roof');
    const frameMat = new THREE.MeshStandardMaterial({ color: S.frame ?? 0xf3efe6, roughness: 0.8 });
    const shutMat = new THREE.MeshStandardMaterial({ color: S.shutter ?? 0x3f6b4a, roughness: 0.85 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: S.flower ?? 0xd8343c, roughness: 0.8 });
    const doorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(S.wood ?? S.trim).multiplyScalar(0.7), roughness: 0.85 });
    const baked = [];                                  // Gruppen, die am Ende verschmolzen werden

    /**
     * Satteldach: zwei Dachflächen mit Überstand an Traufe und Giebel, Giebeldreiecke (damit das Dach nicht über der
     * Kiste schwebt), Schneedecke, die der Dachneigung folgt, und Ortgangbretter. Liefert die Firsthöhe.
     */
    const gable = (parent, w, d, y, pitch, opt = {}) => {
        const over = opt.over ?? 0.3, ovD = opt.ovD ?? 0.28, th = 0.1;
        const rh = Math.tan(pitch) * w / 2, run = w / 2 + over, sl = run / Math.cos(pitch);
        const gMat = opt.gableMat || woodMat;
        // Giebeldreiecke
        const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, rh); tri.closePath();
        const tg = new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }); tg.translate(0, y, -d / 2);
        const gm = new THREE.Mesh(tg, gMat); gm.castShadow = true; parent.add(gm);
        for (const sx of [-1, 1]) {
            const cx = sx * run / 2, cy = y + rh - Math.tan(pitch) * run / 2;
            const r = new THREE.Mesh(new THREE.BoxGeometry(sl, th, d + ovD * 2), roofMat);
            r.position.set(cx, cy + th * 0.5, 0); r.rotation.z = -sx * pitch; r.castShadow = true; parent.add(r);
            // Schnee: etwas kleiner als die Dachfläche, an der Traufe dicker Wulst
            const sn = new THREE.Mesh(new THREE.BoxGeometry(sl * 0.94, 0.09, d + ovD * 2 - 0.1), M.snow);
            sn.position.set(cx - sx * Math.sin(pitch) * -0.1, cy + th + 0.045 / Math.cos(pitch), 0); sn.rotation.z = -sx * pitch; parent.add(sn);
            const lip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, d + ovD * 2 - 0.1), M.snow);
            lip.position.set(sx * (run - 0.1), y + rh - Math.tan(pitch) * (run - 0.1) + th + 0.07, 0); lip.rotation.z = -sx * pitch; parent.add(lip);
            // Ortgangbretter an beiden Giebeln
            for (const sz of [-1, 1]) {
                const fb = new THREE.Mesh(new THREE.BoxGeometry(sl, 0.13, 0.05), trimMat);
                fb.position.set(cx, cy, sz * (d / 2 + ovD)); fb.rotation.z = -sx * pitch; parent.add(fb);
            }
        }
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, d + ovD * 2 - 0.1), M.snow);
        cap.position.y = y + rh + th + 0.06; parent.add(cap);
        return y + rh;
    };

    /** Fenster: Rahmen, leuchtende Scheibe, Sprossenkreuz, auf Wunsch Läden und Blumenkasten. An der Wand ±z (ry = 0) oder ±x. */
    const windowAt = (hs, x, y, z, ry, ww, wh, shutters, flowers) => {
        const wg = new THREE.Group();
        const fr = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.09, wh + 0.09, 0.04), frameMat); wg.add(fr);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), winMat); pane.position.z = 0.024; wg.add(pane);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, wh, 0.05), frameMat); wg.add(bar);
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.025, 0.05), frameMat); wg.add(bar2);
        if (shutters) for (const sx of [-1, 1]) {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(ww * 0.46, wh + 0.06, 0.035), shutMat);
            sh.position.set(sx * (ww * 0.73 + 0.05), 0, 0.005); wg.add(sh);
        }
        if (flowers) {
            const bx = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.12, 0.07, 0.1), woodMat); bx.position.set(0, -wh / 2 - 0.07, 0.06); wg.add(bx);
            const fl = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.08, 0.07, 0.09), bloomMat); fl.position.set(0, -wh / 2 - 0.01, 0.07); wg.add(fl);
        } else {
            const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.14, 0.035, 0.09), M.snow); sill.position.set(0, -wh / 2 - 0.04, 0.05); wg.add(sill);
        }
        wg.position.set(x, y, z); wg.rotation.y = ry; hs.add(wg);
    };

    /**
     * Wohnhaus: Steinsockel, verputztes Erdgeschoss, bei höheren Häusern ein Obergeschoss aus Holz, Giebel in
     * Holz, Fenster mit Läden, Haustür mit Vordach, Balkon mit Geländer und Blumen, Kamin, manchmal ein Holzstoß.
     */
    const doors = [];           // Haustüren (Ortskoordinaten) – von dort führen die Fußwege zur Mitte
    const house = (x, z, rot, w, d, h) => {
        const hs = new THREE.Group();
        doors.push({ x: x + Math.sin(rot) * (d / 2 + 0.2), z: z + Math.cos(rot) * (d / 2 + 0.2), nx: Math.sin(rot), nz: Math.cos(rot), hx: x, hz: z, r: Math.hypot(w, d) / 2 + 0.35, w, d, rot });
        const jap = S.tower === 'pagode', plain = jap || S.plain;
        const two = h > 1.75, hg = two ? h * 0.52 : h;
        const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.24, d + 0.1), M.stone);
        base.position.y = 0.12; hs.add(base);
        const wm = vr() < 0.4 ? wall2Mat : wallMat;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, hg, d), wm);
        body.position.y = 0.24 + hg / 2; body.castShadow = true; hs.add(body);
        const upMat = S.upperWood === false ? wm : woodMat;
        if (two) {
            const up = new THREE.Mesh(new THREE.BoxGeometry(w + 0.07, h - hg, d + 0.07), upMat);
            up.position.y = 0.24 + hg + (h - hg) / 2; up.castShadow = true; hs.add(up);
            const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.13, 0.06, d + 0.13), trimMat);
            belt.position.y = 0.24 + hg; hs.add(belt);
        }
        const top = 0.24 + h, yG = 0.24 + hg * 0.56, yU = 0.24 + hg + (h - hg) * 0.52;
        const ww = 0.26, wh = 0.34, shut = !plain, eps = 0.022;
        // Fenster: Giebelseiten (±z) und Traufseiten (±x), je Geschoss
        const rows = two ? [[yG, 0], [yU, 0.035]] : [[yG, 0]];
        for (const [yy, ex] of rows) {
            const nz = w > 1.9 ? [-w * 0.27, w * 0.27] : [0];
            for (const off of nz) {
                if (!(yy === yG && Math.abs(off) < 0.01) || w <= 1.9) { if (!(yy === yG && nz.length === 1)) windowAt(hs, off, yy, d / 2 + eps + ex, 0, ww, wh, shut, shut && yy === yU); }
                windowAt(hs, off, yy, -d / 2 - eps - ex, Math.PI, ww, wh, shut, false);
            }
            const nx = d > 2.2 ? [-d * 0.26, d * 0.26] : [0];
            for (const off of nx) for (const sx of [-1, 1]) windowAt(hs, sx * (w / 2 + eps + ex), yy, off, sx * Math.PI / 2, ww, wh, shut, false);
        }
        // Haustür an der Giebelseite, mit Stufe und kleinem Vordach
        {
            const dx = w > 1.9 ? 0 : -w * 0.22;
            const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.05), doorMat); door.position.set(dx, 0.24 + 0.31, d / 2 + 0.02); hs.add(door);
            const dfr = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.7, 0.03), frameMat); dfr.position.set(dx, 0.24 + 0.33, d / 2 + 0.008); hs.add(dfr);
            const step = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.3), M.stone); step.position.set(dx, 0.06, d / 2 + 0.2); hs.add(step);
            if (!two || plain) {
                const can = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.34), roofMat); can.position.set(dx, 0.24 + 0.78, d / 2 + 0.16); can.rotation.x = 0.28; hs.add(can);
                const cs = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.3), M.snow); cs.position.set(dx, 0.24 + 0.83, d / 2 + 0.16); cs.rotation.x = 0.28; hs.add(cs);
            }
            if (w <= 1.9) windowAt(hs, w * 0.2, yG, d / 2 + eps, 0, ww, wh, shut, false);
        }
        // Balkon vor dem Obergeschoss (typisch alpin): Platte, Pfosten, Brüstung aus Brettern, Blumen
        if (two && !plain) {
            const by = 0.24 + hg - 0.02, bw = w + 0.36, bz = d / 2 + 0.26;
            const fl = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, 0.5), woodMat); fl.position.set(0, by, bz); hs.add(fl);
            const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.26, 0.04), woodMat); rail.position.set(0, by + 0.19, bz + 0.23); hs.add(rail);
            const hand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.045, 0.08), trimMat); hand.position.set(0, by + 0.34, bz + 0.23); hs.add(hand);
            const bsn = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, 0.1), M.snow); bsn.position.set(0, by + 0.385, bz + 0.23); hs.add(bsn);
            for (const sx of [-1, 1]) {
                const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.48), woodMat); side.position.set(sx * bw / 2, by + 0.19, bz); hs.add(side);
                const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), trimMat); brace.position.set(sx * (w / 2 - 0.12), by - 0.22, bz - 0.06); brace.rotation.x = -0.75; hs.add(brace);
            }
            const fb = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.08, 0.09), bloomMat); fb.position.set(0, by + 0.3, bz + 0.29); hs.add(fb);
        }
        const pitch = 0.5 * S.steep + 0.15;
        const ridge = gable(hs, w, d, top, pitch, { gableMat: upMat, over: jap ? 0.42 : 0.3 });
        // Kamin mit Abdeckplatte und Schneehaube
        {
            const cx = w * 0.24, cyb = top + Math.tan(pitch) * (w / 2 - cx) - 0.1, chH = ridge - cyb + 0.34;
            const chim = new THREE.Mesh(new THREE.BoxGeometry(0.2, chH, 0.2), M.stone); chim.position.set(cx, cyb + chH / 2, -d * 0.18); hs.add(chim);
            const cc = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), trimMat); cc.position.set(cx, cyb + chH + 0.02, -d * 0.18); hs.add(cc);
            const csn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.24), M.snow); csn.position.set(cx, cyb + chH + 0.07, -d * 0.18); hs.add(csn);
        }
        // Holzstoß an der Traufseite
        if (vr() < 0.45) {
            const pl = 0.7 + vr() * 0.5;
            const pile = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, pl), doorMat); pile.position.set(-w / 2 - 0.13, 0.25, -d * 0.12); hs.add(pile);
            const ps = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, pl + 0.06), M.snow); ps.position.set(-w / 2 - 0.13, 0.51, -d * 0.12); hs.add(ps);
        }
        hs.position.set(x, 0, z); hs.rotation.y = rot;
        g.add(hs); baked.push(hs);
        return hs;
    };

    /** Häuser und Scheunen je Material zu einem Netz verschmelzen – ein Ort kostet so eine Handvoll Zeichenaufrufe. */
    const bakeHouses = () => {
        const by = new Map();
        g.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), mm = new THREE.Matrix4();
        for (const hs of baked) {
            hs.traverse(o => {
                if (!o.isMesh) return;
                let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
                for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k);
                q.applyMatrix4(mm.multiplyMatrices(inv, o.matrixWorld));
                let e = by.get(o.material); if (!e) by.set(o.material, e = { parts: [], shadow: false });
                e.parts.push(q); if (o.castShadow) e.shadow = true;
            });
            g.remove(hs);
        }
        for (const [mat, e] of by) {
            const m = new THREE.Mesh(mergeGeometries(e.parts), mat);
            m.castShadow = e.shadow; m.receiveShadow = true; g.add(m);
            for (const q of e.parts) q.dispose();
        }
    };

    // ===== KIRCHE ODER KAPELLE =====
    // Ein Weiler hat keine Pfarrkirche — dort steht höchstens eine Kapelle.
    const hasChurch = size >= 1.15;
    const chapelOnly = !hasChurch;
    const chScale = Math.min(1.25, 0.72 + size * 0.18);
    const ch = new THREE.Group();
    const nave = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 4.2), wallMat);
    nave.position.y = 1.1; nave.castShadow = true; ch.add(nave);
    gable(ch, 2.4, 4.2, 2.2, 0.55 * S.steep + 0.2, { gableMat: wallMat, over: 0.22 });
    // Rundbogenfenster
    for (const sx of [-1, 1]) for (const oz of [-1.2, 0, 1.2]) {
        const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.7), winMat);
        w2.position.set(sx * 1.21, 1.3, oz); w2.rotation.y = Math.PI / 2; ch.add(w2);
    }
    // Turm
    const towerH = 4.6;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.25, towerH, 1.25), wallMat);
    tower.position.set(0, towerH / 2, 2.6); tower.castShadow = true; ch.add(tower);
    // Zifferblatt
    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16),
        new THREE.MeshStandardMaterial({ color: 0xf6f2e6, emissive: 0xd9cfae, emissiveIntensity: 0.4 }));
    clock.position.set(0, towerH - 0.9, 3.24); ch.add(clock);
    // Turmhelm je Baustil
    if (S.tower === 'zwiebel') {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12), roofMat);
        bulb.scale.set(1, 1.25, 1); bulb.position.set(0, towerH + 0.55, 2.6); ch.add(bulb);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.5, 10), roofMat);
        neck.position.set(0, towerH + 1.3, 2.6); ch.add(neck);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 10), roofMat);
        cone.position.set(0, towerH + 1.85, 2.6); ch.add(cone);
    } else if (S.tower === 'pagode') {
        for (let k = 0; k < 3; k++) {
            const eave = new THREE.Mesh(new THREE.ConeGeometry(1.15 - k * 0.22, 0.4, 4), roofMat);
            eave.rotation.y = Math.PI / 4;
            eave.position.set(0, towerH - 0.4 + k * 0.75, 2.6); ch.add(eave);
        }
    } else if (S.tower === 'flach') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.5), roofMat);
        cap.position.set(0, towerH + 0.11, 2.6); ch.add(cap);
    } else {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 4), roofMat);
        spire.rotation.y = Math.PI / 4; spire.position.set(0, towerH + 1.2, 2.6); ch.add(spire);
    }
    // Kreuz bzw. Spitze
    if (S.tower !== 'pagode') {
        const top = S.tower === 'zwiebel' ? towerH + 2.3 : S.tower === 'flach' ? towerH + 0.9 : towerH + 2.5;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), M.metal);
        post.position.set(0, top, 2.6); ch.add(post);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), M.metal);
        arm.position.set(0, top + 0.12, 2.6); ch.add(arm);
    }
    ch.position.set(0, 0, 0);
    if (chapelOnly) {
        // Kapelle: nur Schiff und Dachreiter, kein Turm und keine Uhr
        ch.scale.setScalar(0.42);
        for (const c2 of ch.children) {
            const py = c2.position?.y ?? 0;
            if (py > 3.0) c2.visible = false;              // Turmaufbauten weg
        }
    } else {
        ch.scale.setScalar(chScale);
    }
    g.add(ch);

    // ===== HÄUSER um einen kleinen Platz =====
    const nHouse = Math.max(3, Math.round(2 + size * 4.2 + vjit * 3));
    const baseA = vjit * Math.PI * 2;
    let extent = 8;                       // grösster Abstand vom Ortsmittelpunkt
    let streetDir = null;
    if (layout === 'strasse') {
        // ===== STRASSENDORF =====
        // Häuser stehen in zwei Reihen links und rechts einer Dorfstraße,
        // die Ortslänge wächst mit der Einwohnerzahl.
        const dirA = baseA;
        const ux = Math.cos(dirA), uz = Math.sin(dirA);
        streetDir = { ux, uz };
        const px = -uz, pz = ux;
        const spacing = 3.0 + vr() * 0.9;
        const rows = Math.ceil(nHouse / 2);
        const lenHalf = (rows - 1) * spacing / 2;
        for (let i = 0; i < nHouse; i++) {
            const k = Math.floor(i / 2), sideS = (i % 2) ? 1 : -1;
            const along = -lenHalf + k * spacing + (vr() - 0.5) * 0.8;
            const off = sideS * (3.0 + vr() * 1.1);
            const w = 1.4 + vr() * 0.9, d = 1.7 + vr() * 1.0, h = 1.4 + vr() * 1.1;
            house(ux * along + px * off, uz * along + pz * off,
                  -dirA + (sideS > 0 ? 0 : Math.PI) + (vr() - 0.5) * 0.25, w, d, h);
        }
        // Die Dorfstraße selbst als schmales Band
        const road = new THREE.Mesh(new THREE.BoxGeometry(lenHalf * 2 + 6, 0.1, 2.4),
            new THREE.MeshStandardMaterial({ color: 0xa9a293, roughness: 0.96 }));
        road.position.set(0, 0.05, 0); road.rotation.y = -dirA; g.add(road);
        extent = lenHalf + 6;
    } else if (layout === 'weiler') {
        // ===== WEILER =====
        // Eine Handvoll Höfe, locker und unregelmässig gestreut, ohne Platz.
        for (let i = 0; i < nHouse; i++) {
            const a = vr() * Math.PI * 2;
            const r = 3.2 + vr() * (3.5 + size * 1.6);
            const w = 1.6 + vr() * 1.1, d = 1.9 + vr() * 1.2, h = 1.3 + vr() * 0.9;
            house(Math.cos(a) * r, Math.sin(a) * r, vr() * Math.PI * 2, w, d, h);
            extent = Math.max(extent, r + 3);
        }
    } else {
        // ===== PLATZDORF =====
        // Häuser in ein bis zwei Ringen um den Dorfplatz.
        const ringR = 4.4 + size * 1.1;
        for (let i = 0; i < nHouse; i++) {
            const outer3 = i >= Math.ceil(nHouse * 0.62);
            const inRing = outer3 ? nHouse - Math.ceil(nHouse * 0.62) : Math.ceil(nHouse * 0.62);
            const idxIn = outer3 ? i - Math.ceil(nHouse * 0.62) : i;
            const a = (idxIn / Math.max(1, inRing)) * Math.PI * 2 + baseA
                    + (outer3 ? 0.4 : 0) + (vr() - 0.5) * 0.3;
            const r = (outer3 ? ringR + 3.6 : ringR) + vr() * 1.6;
            const w = 1.45 + vr() * 0.9, d = 1.7 + vr() * 1.0, h = 1.45 + vr() * 1.1;
            house(Math.cos(a) * r, Math.sin(a) * r, -a + Math.PI / 2 + (vr() - 0.5) * 0.4, w, d, h);
            extent = Math.max(extent, r + 3);
        }
    }
    // Nebengebäude: Anzahl wächst mit dem Ort (Weiler haben die meisten Scheunen)
    const nShed = Math.max(1, Math.round((layout === 'weiler' ? 1.6 : 1.0) * (0.6 + size)));
    for (let k = 0; k < nShed; k++) {
        const a = baseA + 1.1 + k * 1.9 + vr() * 0.7;
        const r = extent * (0.62 + vr() * 0.3);
        const shw = 1.7 + vr() * 1.3;
        const shed = new THREE.Group();
        const shd = shw * 0.8;
        const sb = new THREE.Mesh(new THREE.BoxGeometry(shw + 0.08, 0.5, shd + 0.08), M.stone); sb.position.y = 0.25; shed.add(sb);
        const b = new THREE.Mesh(new THREE.BoxGeometry(shw, 1.1, shd), woodMat);
        b.position.y = 1.0; b.castShadow = true; shed.add(b);
        // Scheunentor und Heuluke
        const gate = new THREE.Mesh(new THREE.BoxGeometry(shw * 0.42, 0.95, 0.05), doorMat); gate.position.set(0, 0.72, shd / 2 + 0.02); shed.add(gate);
        const gfr = new THREE.Mesh(new THREE.BoxGeometry(shw * 0.42 + 0.1, 0.06, 0.06), trimMat); gfr.position.set(0, 1.22, shd / 2 + 0.03); shed.add(gfr);
        const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.04), doorMat); hatch.position.set(0, 1.75, shd / 2 + 0.03); shed.add(hatch);
        gable(shed, shw, shd, 1.55, 0.5, { over: 0.34 });
        shed.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        baked.push(shed);
        shed.rotation.y = vr() * Math.PI; g.add(shed);
    }
    // Dorfplatz mit Brunnen — nur im Platzdorf, und dort passend gross
    if (layout === 'platz') {
        const pr2 = 2.4 + size * 0.55;
        const plaza = new THREE.Mesh(new THREE.CylinderGeometry(pr2, pr2, 0.12, 24),
            new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.95 }));
        plaza.position.set(0, 0.06, -3.4); g.add(plaza);
    }
    // Brunnen hat jeder Ort — im Weiler steht er einfach zwischen den Höfen
    {
        const well = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.55, 12), M.stone);
        well.position.set(0, 0.33, -3.4); g.add(well);
        const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.5, 6), roofMat);
        wellRoof.position.set(0, 1.35, -3.4); g.add(wellRoof);
        for (const sx of [-0.35, 0.35]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0), trimMat);
            p.position.set(sx, 0.85, -3.4); g.add(p);
        }
    }
    // ===== FUSSWEGE, ZÄUNE, BÄNKE (Dez. 2026, Wunsch: „kleine Wege und so") =====
    // Von jeder Haustür führt ein schmaler Kiesweg zur Ortsmitte (Platz, Dorfstraße bzw. Brunnen), Nachbarn sind
    // untereinander verbunden. Die Wege weichen Häusern aus und sind EIN Netz; Zäune und Bänke wandern in die
    // verschmolzenen Häuser. Bewusst ohne `vr()` – die Würfelfolge des Ortes bleibt, wie sie war.
    {
        const hub = { x: 0, z: -3.4 }, hubR = layout === 'platz' ? 2.4 + size * 0.55 - 0.15 : 0.95;
        const pos = [], idx = [];
        const ribbon = (pts, wd) => {
            const n = pts.length, b0 = pos.length / 3;
            for (let i = 0; i < n; i++) {
                const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
                let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
                const hw = wd * 0.5 * (1 + 0.14 * Math.sin(i * 1.7 + pts[0].x));
                pos.push(pts[i].x - tz * hw, 0.085, pts[i].z + tx * hw, pts[i].x + tz * hw, 0.085, pts[i].z - tx * hw);
                if (i) { const k = b0 + i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
            }
        };
        const route = (a, b, bend, skip) => {
            const mx = (a.x + b.x) / 2 - (b.z - a.z) * bend, mz = (a.z + b.z) / 2 + (b.x - a.x) * bend, N = Math.max(6, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.55));
            const pts = [];
            for (let i = 0; i <= N; i++) {
                const u = i / N, v = 1 - u; let x = v * v * a.x + 2 * v * u * mx + u * u * b.x, z = v * v * a.z + 2 * v * u * mz + u * u * b.z;
                if (i > 0 && i < N) for (const h of doors) { if (h === skip) continue; const dx = x - h.hx, dz = z - h.hz, dd = Math.hypot(dx, dz); if (dd < h.r + 0.3 && dd > 0.01) { x = h.hx + dx / dd * (h.r + 0.3); z = h.hz + dz / dd * (h.r + 0.3); } }
                pts.push({ x, z });
            }
            for (let k = 0; k < 2; k++) for (let i = 1; i < pts.length - 1; i++) { pts[i].x = (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4; pts[i].z = (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4; }
            return pts;
        };
        doors.forEach((h, i) => {
            const st = { x: h.x + h.nx * 0.7, z: h.z + h.nz * 0.7 };
            ribbon([{ x: h.x, z: h.z }, st], 0.46);
            let end;
            if (streetDir) { const t = st.x * streetDir.ux + st.z * streetDir.uz, o = -st.x * streetDir.uz + st.z * streetDir.ux, e = Math.sign(o || 1) * 1.15; end = { x: streetDir.ux * t - streetDir.uz * e, z: streetDir.uz * t + streetDir.ux * e }; }
            else { const dx = st.x - hub.x, dz = st.z - hub.z, l = Math.hypot(dx, dz) || 1; end = { x: hub.x + dx / l * hubR, z: hub.z + dz / l * hubR }; }
            if (Math.hypot(end.x - st.x, end.z - st.z) > 0.5) ribbon(route(st, end, ((i * 37) % 7 - 3) * 0.035, h), 0.42);
            // Nachbarschaftsweg zur nächsten Haustür
            let best = null, bd = 6.5;
            doors.forEach((o, j) => { if (j <= i) return; const dd = Math.hypot(o.x - h.x, o.z - h.z); if (dd < bd && dd > 1.6) { bd = dd; best = o; } });
            if (best && !streetDir) ribbon(route(st, { x: best.x + best.nx * 0.7, z: best.z + best.nz * 0.7 }, 0.12, h), 0.34);
        });
        if (layout !== 'platz' && !streetDir) {            // Weiler: gekiester Fleck um den Brunnen
            const c0 = pos.length / 3; pos.push(hub.x, 0.085, hub.z);
            for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; pos.push(hub.x + Math.cos(a) * 1.25, 0.085, hub.z + Math.sin(a) * 1.25); if (i) idx.push(c0, c0 + i + 1, c0 + i); }
        }
        if (idx.length) {
            const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setIndex(idx); pg.computeVertexNormals();
            const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0xb4ab9a, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
            pm.receiveShadow = true; g.add(pm);
        }
        // Gartenzaun an jedem zweiten Haus (seitlich und hinten herum), Bänke an der Ortsmitte
        const deco = new THREE.Group();
        const bx = (w, h, d, x, y, z, ry, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; deco.add(o); return o; };
        doors.forEach((h, i) => {
            if (i % 2) return;
            const c = Math.cos(h.rot), sn = Math.sin(h.rot), side = (i % 4) ? 1 : -1;
            const loc = (lx, lz) => ({ x: h.hx + lx * c + lz * sn, z: h.hz - lx * sn + lz * c });
            const fx = side * (h.w / 2 + 1.0), z0 = -h.d / 2 - 0.5, z1 = h.d / 2 + 0.3;
            const run = (ax, az, bx2, bz2) => {
                const A = loc(ax, az), B = loc(bx2, bz2), L = Math.hypot(B.x - A.x, B.z - A.z), ry = Math.atan2(-(B.z - A.z), B.x - A.x);
                for (const y of [0.2, 0.36]) bx(L, 0.04, 0.03, (A.x + B.x) / 2, y, (A.z + B.z) / 2, ry, woodMat);
                const n = Math.max(2, Math.round(L / 0.55));
                for (let k = 0; k <= n; k++) bx(0.05, 0.46, 0.05, A.x + (B.x - A.x) * k / n, 0.23, A.z + (B.z - A.z) * k / n, ry, woodMat);
                bx(L, 0.03, 0.06, (A.x + B.x) / 2, 0.395, (A.z + B.z) / 2, ry, M.snow);
            };
            run(fx, z0, fx, z1); run(fx, z0, side * (h.w / 2 - 0.2), z0);
        });
        const nb = layout === 'weiler' ? 1 : 3;
        for (let i = 0; i < nb; i++) {
            const a = i / nb * Math.PI * 2 + 0.9, r = layout === 'platz' ? hubR - 0.35 : 1.55, x = hub.x + Math.cos(a) * r, z = hub.z + Math.sin(a) * r, ry = -a + Math.PI / 2;
            bx(0.8, 0.05, 0.26, x, 0.3, z, ry, woodMat); bx(0.8, 0.22, 0.04, x + Math.cos(a) * 0.13, 0.46, z + Math.sin(a) * 0.13, ry, woodMat);
            for (const e of [-0.33, 0.33]) bx(0.05, 0.3, 0.24, x + Math.sin(a) * e, 0.15, z - Math.cos(a) * e, ry, M.stone);
        }
        g.add(deco); baked.push(deco);
    }
    // Straßenlaternen: je grösser der Ort, desto mehr
    const nLamp = Math.max(2, Math.round(1.5 + size * 1.8));
    for (let i = 0; i < nLamp; i++) {
        const a = (i / nLamp) * Math.PI * 2 + 0.4;
        const lp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6), M.metal);
        pole.position.y = 1.1; lp.add(pole);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd98a, emissiveIntensity: 1.2 }));
        lamp.position.y = 2.3; lp.add(lamp);
        const lr = layout === 'platz' ? 3.2 + size * 0.6 : extent * 0.55;
        lp.position.set(Math.cos(a) * lr, 0, Math.sin(a) * lr - (layout === 'platz' ? 3.4 : 0));
        g.add(lp);
    }

    // ===== ORTSSCHILD am Ortseingang =====
    const signG = new THREE.Group();
    for (const sx of [-1.05, 1.05]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.0, 6), M.metal);
        post.position.set(sx, 1.0, 0); signG.add(post);
    }
    const boardTex = makeLabelTexture(opts.name || 'Bergdorf', '#12202e', '#f4f7fb');
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.7, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.5 }));
    board.position.y = 1.65; signG.add(board);
    for (const sz of [0.042, -0.042]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.58),
            new THREE.MeshStandardMaterial({ map: boardTex, transparent: true,
                emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.25 }));
        face.position.set(0, 1.65, sz);
        if (sz < 0) face.rotation.y = Math.PI;
        signG.add(face);
    }
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.16), M.snow);
    snowCap.position.y = 2.03; signG.add(snowCap);
    const signZ = extent + 1.5;
    signG.position.set(0, 0, signZ);
    signG.scale.setScalar(0.8 + Math.min(0.45, size * 0.16));
    g.add(signG);

    bakeHouses();
    g.userData.isVillage = true;
    g.userData.signPos = { x: 0, z: signZ };
    // Für den Aufrufer: tatsächliche Ausdehnung, Grundriss und Hausanzahl.
    // Ohne die Angabe würde ein grosser Ort über die eingeebnete und vom
    // Wald befreite Fläche hinausragen.
    g.userData.radius = extent;
    g.userData.layout = layout;
    g.userData.houses = nHouse;
    g.userData.size = size;
    return g;
}

/* ===================================================================
 *  DURCHFAHRTS-ANLAGEN ALS "DRESSING"
 *  ------------------------------------------------------------------
 *  Halfpipe, Kicker, Funpark und Rennstrecke sind KEINE aufgestellten
 *  Klötze mehr: die Form (Pipe-Mulde, Schanzentisch, Wellen) wird im
 *  Gelände modelliert (Scene3D: sculptRun). Hier entsteht nur die
 *  Ausstattung, die auf dem Schnee steht — Startbanner, Wimpelketten,
 *  Kantenmarker, Tore, Rails, Zielbogen. Jedes Element trägt
 *  userData.ground = true und wird in der Szene einzeln auf die Piste
 *  gesetzt (der Hang bleibt, wie er ist). +Z = Fahrtrichtung.
 * =================================================================== */
const RUN_POLE = new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.4, metalness: 0.5 });
const RUN_RED = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 });
const RUN_BLUE = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
const RUN_ORANGE = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
const RUN_STEEL = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.3, metalness: 0.7 });
function groundEl(m, x, z, lift = 0) { m.position.set(x, lift, z); m.userData.ground = true; m.userData.lift = lift; return m; }
/** Schlanker Pfosten mit Farbkappe (Tor-/Markerstange) */
function runPole(h = 1.6, capMat = RUN_RED) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, h, 7), RUN_POLE);
    p.position.y = h / 2; p.castShadow = true; g.add(p);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h * 0.32, 7), capMat);
    cap.position.y = h - h * 0.16; g.add(cap);
    return g;
}
/** Banner zwischen zwei Pfosten (Text als Textur), z. B. START / ZIEL / HALFPIPE */
function runBanner(text, w = 5.2, h = 0.9, poleH = 3.0, bg = 0x0f172a, fg = 0xffffff) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, poleH, 8), RUN_POLE);
        p.position.set(sx * w / 2, poleH / 2, 0); p.castShadow = true; g.add(p);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 8), M.concrete);
        foot.position.set(sx * w / 2, 0.06, 0); g.add(foot);
    }
    const tex = makeLabelTexture(text, fg, bg);
    // zwei Stoffbahnen Rücken an Rücken: die Schrift ist von oben UND von unten richtig herum zu lesen
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    for (const ry of [0, Math.PI]) {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h), mat);
        cloth.position.set(0, poleH - h / 2 - 0.08, ry ? -0.012 : 0.012); cloth.rotation.y = ry; cloth.castShadow = !ry; g.add(cloth);
    }
    // Querrohr oben
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w, 6), RUN_POLE);
    bar.rotation.z = Math.PI / 2; bar.position.y = poleH; g.add(bar);
    return g;
}
/** Wimpelkette: kleine Dreiecke abwechselnd farbig, zwischen zwei Punkten */
function pennantLine(len, n = 12, colors = [RUN_RED, RUN_BLUE, RUN_ORANGE]) {
    const g = new THREE.Group();
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), RUN_POLE);
    line.rotation.x = Math.PI / 2; line.position.set(0, 0, 0); g.add(line);
    const tri = new THREE.Shape(); tri.moveTo(-0.14, 0); tri.lineTo(0.14, 0); tri.lineTo(0, -0.3); tri.closePath();
    const tg = new THREE.ShapeGeometry(tri);
    for (let i = 0; i < n; i++) {
        const f = new THREE.Mesh(tg, colors[i % colors.length]);
        f.material.side = THREE.DoubleSide;
        f.position.set(0, -0.02, -len / 2 + (i + 0.5) * len / n);
        f.rotation.y = Math.PI / 2;
        g.add(f);
    }
    return g;
}
/** Wimpelkette samt zwei Pfosten, auf Bodenhöhe gestellt */
function pennantRun(x, z0, z1, h = 1.9) {
    const g = new THREE.Group();
    const len = z1 - z0;
    const a = runPole(h, RUN_BLUE), b = runPole(h, RUN_BLUE);
    groundEl(a, x, z0); groundEl(b, x, z1);
    const line = pennantLine(len, Math.max(4, Math.round(len / 1.2)));
    groundEl(line, x, (z0 + z1) / 2, h - 0.05);
    g.add(a, b, line);
    return g;
}
/** Rail/Box: Stahlrohr auf zwei Stützen */
function runRail(len = 3.2) {
    const g = new THREE.Group();
    for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), RUN_STEEL);
        leg.position.set(0, 0.27, sz * (len / 2 - 0.2)); g.add(leg);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), RUN_STEEL);
    bar.rotation.x = Math.PI / 2; bar.position.y = 0.58; bar.castShadow = true; g.add(bar);
    return g;
}
/** Kleine Tribüne (Rennstrecke) */
function runStand() {
    const g = new THREE.Group();
    for (let r = 0; r < 3; r++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 0.7), M.woodDark);
        step.position.set(0, 0.18 + r * 0.35, r * 0.7); step.castShadow = true; g.add(step);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 2.6), RUN_BLUE);
    roof.position.set(0, 2.4, 0.7); g.add(roof);
    for (const sx of [-1, 1]) for (const sz of [0, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), RUN_POLE);
        p.position.set(sx * 2.1, 1.2, -0.3 + sz * 2.0); g.add(p);
    }
    return g;
}
/** Stadion-Strahler: Mast mit Scheinwerferbatterie (4 Lampen), nachts an */
function runFlood(h = 5.2) {
    const g = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, h, 8), RUN_POLE);
    mast.position.y = h / 2; mast.castShadow = true; g.add(mast);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.16, 8), M.concrete);
    foot.position.y = 0.08; g.add(foot);
    const rig = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.12), RUN_STEEL);
    rig.position.y = h - 0.15; g.add(rig);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6d5, emissive: 0xfff1c2, emissiveIntensity: 0.25, roughness: 0.3 });
    for (let i = 0; i < 4; i++) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.14), lampMat);
        lamp.position.set(-0.5 + i * 0.33, h - 0.15, 0.1);
        lamp.rotation.x = -0.55; g.add(lamp);
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), RUN_STEEL);
        housing.position.set(-0.5 + i * 0.33, h - 0.15, -0.02); housing.rotation.x = -0.55; g.add(housing);
    }
    // weicher Lichtkegel (nachts sichtbar)
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending });
    // Kegel: Spitze OBEN an der Lampe, weitet sich zum Boden hin und ist
    // zur Strecke (+z) geneigt — ConeGeometry hat die Spitze bei +y.
    const ch = h - 0.4, tilt = 0.55;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, ch, 14, 1, true), glowMat);
    cone.position.set(0, h - 0.15 - Math.cos(tilt) * ch / 2, 0.1 + Math.sin(tilt) * ch / 2);
    cone.rotation.x = -tilt; g.add(cone);
    g.userData.lampMat = lampMat; g.userData.glow = cone; g.userData.isFlood = true;
    return g;
}
/** Fahnentuch mit Symbol: Stern, Blitz, Schneeflocke, Board, Zielflagge */
function makeSymbolFlagTexture(kind, bg = '#e11d48', fg = '#ffffff') {
    const W = 256, H = 160;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // dunkler Saum
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10);
    c.fillStyle = fg; c.strokeStyle = fg; c.lineWidth = 8; c.lineJoin = 'round'; c.lineCap = 'round';
    const cx = W * 0.5, cy = H * 0.5;
    if (kind === 'star') {
        c.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 58, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        c.closePath(); c.fill();
    } else if (kind === 'bolt') {
        c.beginPath(); c.moveTo(cx + 12, cy - 62); c.lineTo(cx - 26, cy + 6); c.lineTo(cx - 2, cy + 6); c.lineTo(cx - 14, cy + 62); c.lineTo(cx + 28, cy - 10); c.lineTo(cx + 4, cy - 10); c.closePath(); c.fill();
    } else if (kind === 'flake') {
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58); c.stroke();
            for (const s2 of [-1, 1]) { const bx = cx + Math.cos(a) * 34, by = cy + Math.sin(a) * 34; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + s2 * 0.9) * 18, by + Math.sin(a + s2 * 0.9) * 18); c.stroke(); }
        }
    } else if (kind === 'board') {
        c.save(); c.translate(cx, cy); c.rotate(-0.6);
        c.beginPath(); c.roundRect ? c.roundRect(-64, -16, 128, 32, 16) : c.rect(-64, -16, 128, 32); c.fill();
        c.fillStyle = bg; c.fillRect(-22, -6, 12, 12); c.fillRect(10, -6, 12, 12);
        c.restore();
    } else if (kind.startsWith('txt:')) {                        // Schriftzug, groß und fett
        const word = kind.slice(4);
        c.font = `900 ${word.length > 4 ? 78 : 96}px 'Arial Black', Impact, 'Helvetica Neue', Arial, sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 12; c.strokeStyle = 'rgba(0,0,0,0.35)'; c.strokeText(word, cx, cy + 4);
        c.fillStyle = fg; c.fillText(word, cx, cy + 4);
    } else {                                                     // 'checker': Zielflagge
        const n = 6, sw = W / n, sh = H / 4;
        for (let y = 0; y < 4; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * sw, y * sh, sw, sh); }
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4; tx.needsUpdate = true;
    return tx;
}
/** Wehende Fahne (Fahnenmast mit Symboltuch, wird von registerFlags animiert) */
function runFlag(kind = 'star', bg = '#e11d48', h = 3.4) {
    // Textfahnen (FUN, AIR, …) sind deutlich größer als die Symbolfahnen
    const big = kind.startsWith('txt:');
    return makeFlagPole(big ? h + 1.2 : h, { map: makeSymbolFlagTexture(kind, bg), w: big ? 2.3 : 1.3, h: big ? 1.35 : 0.82 });
}
export function makeRunDressing(type, len) {
    const g = new THREE.Group();
    const hl = len / 2;
    const flagSet = type === 'racecourse'
        ? [['checker', '#ffffff'], ['bolt', '#e11d48'], ['checker', '#ffffff'], ['star', '#2563eb']]
        : type === 'halfpipe'
        ? [['txt:AIR', '#2563eb'], ['flake', '#0ea5e9'], ['txt:RIDE', '#e11d48'], ['bolt', '#f97316']]
        : [['txt:FUN', '#f97316'], ['star', '#e11d48'], ['txt:PARK', '#2563eb'], ['flake', '#facc15']];
    // Strahler an Halfpipe und großem Funpark, Fahnen an allen größeren Anlagen
    if (type === 'halfpipe' || type === 'funpark_l' || type === 'racecourse') {
        const side = type === 'halfpipe' ? 6.4 : type === 'racecourse' ? 4.6 : 4.2;
        const n = type === 'racecourse' ? 3 : 2;
        for (let i = 0; i < n; i++) {
            const z = -hl + 1.5 + (i + 0.5) * (len - 3) / n;
            // Lampenrig zeigt lokal nach +z; links stehend (x<0) muss es nach +x leuchten → +90°, rechts → −90°
            for (const sx of [-1, 1]) { const f = runFlood(type === 'halfpipe' ? 5.6 : 5.0); f.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(groundEl(f, sx * side, z)); }
        }
    }
    if (type !== 'kicker') {
        const fx = type === 'halfpipe' ? 6.0 : type === 'racecourse' ? 4.0 : 3.8;
        for (let i = 0; i < 4; i++) g.add(groundEl(runFlag(flagSet[i][0], flagSet[i][1]), (i % 2 ? 1 : -1) * fx, -hl + 1.2 + (i >> 1) * (len - 2.4)));
    }
    const name = { halfpipe: 'HALFPIPE', kicker: 'KICKER', racecourse: 'RENNSTRECKE', funpark_s: 'FUNPARK', funpark: 'FUNPARK', funpark_l: 'FUNPARK' }[type] || 'PARK';
    if (type === 'racecourse') {
        // Start-Tor oben, Zielbogen unten, Tore im Wechsel, Tribüne am Ziel
        g.add(groundEl(runBanner('START', 5.4, 0.9, 3.2, 0x0f172a, 0xffffff), 0, -hl + 0.6));
        g.add(groundEl(runBanner('ZIEL', 6.2, 1.1, 3.6, 0xdc2626, 0xffffff), 0, hl - 0.8));
        const gates = Math.max(4, Math.round(len / 14));
        // Blau gefärbte Ideallinie im Schnee (wie bei echten Rennen): schwingt außen um jedes Tor
        {
            const dashMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
            const dashGeo = new THREE.PlaneGeometry(0.16, 0.95); dashGeo.rotateX(-Math.PI / 2);
            const lineX = (z) => 2.3 * Math.cos(Math.PI * Math.max(0, Math.min(1, (z + hl - 2.5) / (len - 5.5))) * gates - Math.PI / 2);
            for (let z = -hl + 1.5; z < hl - 2; z += 1.6) {
                const x0 = lineX(z), x1 = lineX(z + 0.8);
                const dash = new THREE.Mesh(dashGeo, dashMat); dash.rotation.y = Math.atan2(x1 - x0, 0.8);
                g.add(groundEl(dash, (x0 + x1) / 2, z + 0.4, 0.07));
            }
        }
        for (let i = 0; i < gates; i++) {
            const t = (i + 0.5) / gates, z = -hl + 2.5 + t * (len - 5.5);
            const side = i % 2 === 0 ? 1 : -1, x = side * 1.5;
            const mat = i % 2 === 0 ? RUN_RED : RUN_BLUE;
            g.add(groundEl(runPole(1.7, mat), x - side * 0.45, z));
            g.add(groundEl(runPole(1.7, mat), x + side * 0.45, z));
            // Torflagge zwischen den Stangen
            const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), mat);
            flag.material = mat.clone(); flag.material.side = THREE.DoubleSide;
            g.add(groundEl(flag, x, z, 1.35));
        }
        g.add(groundEl(runStand(), 5.2, hl - 4.5));
        // Fangzäune an beiden Rändern (kurze Felder, die dem Hang folgen) und eine karierte Ziellinie im Schnee
        {
            const netMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
            const nf = Math.round((len - 6) / 2.5);
            for (let i = 0; i < nf; i++) {
                const z = -hl + 3 + (i + 0.5) * (len - 6) / nf;
                for (const sx of [-1, 1]) {
                    if (sx > 0 && z > hl - 8) continue;                       // vor der Tribüne bleibt frei
                    const net = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.9), netMat); net.rotation.y = Math.PI / 2;
                    g.add(groundEl(net, sx * 4.9, z, 0.5));
                    g.add(groundEl(runPole(1.0, RUN_POLE), sx * 4.9, z - 1.15));
                }
            }
            const lineMat = new THREE.MeshStandardMaterial({ map: makeSymbolFlagTexture('checker'), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
            const fin = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.8), lineMat); fin.rotation.x = -Math.PI / 2;
            g.add(groundEl(fin, 0, hl - 1.5, 0.08));
        }
        // Zeitanzeige
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.12), new THREE.MeshStandardMaterial({ map: makeLabelTexture('00:00.00', 0x22c55e, 0x0b1120), emissive: 0x0a2a14, emissiveIntensity: 0.5 }));
        g.add(groundEl(board, -4.2, hl - 1.6, 2.2));
        const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), RUN_POLE);
        g.add(groundEl(bp, -4.2, hl - 1.6, 1.1));
    } else if (type === 'halfpipe') {
        g.add(groundEl(runBanner(name, 5.6, 0.9, 3.2, 0x1e3a8a, 0xffffff), 0, -hl - 2.6));      // am Anfang der Einfahrtsrampe
        // Kantenmarker entlang beider Decks (Mulde ist ~4.3 breit je Seite)
        const n = Math.max(4, Math.round(len / 2.2));
        for (let i = 0; i < n; i++) {
            const z = -hl + 2 + (i + 0.5) * (len - 3) / n;
            for (const sx of [-1, 1]) g.add(groundEl(runPole(0.9, RUN_BLUE), sx * 5.1, z));
        }
        g.add(pennantRun(-5.6, -hl + 1, hl - 1));
        g.add(pennantRun(5.6, -hl + 1, hl - 1));
    } else if (type === 'kicker') {
        for (const sx of [-1, 1]) g.add(groundEl(runPole(1.4, RUN_ORANGE), sx * 3.1, 0.2));
        for (const sx of [-1, 1]) g.add(groundEl(runPole(1.0, RUN_ORANGE), sx * 3.1, hl - 1.2));
    } else {
        // Funpark: Banner, Wimpel, Rails neben der Linie
        g.add(groundEl(runBanner(name, 5.0, 0.85, 3.0, 0x7c2d12, 0xffedd5), 0, -hl + 0.5));
        g.add(pennantRun(-4.6, -hl + 1, hl - 1));
        g.add(pennantRun(4.6, -hl + 1, hl - 1));
        // Rails und Markierstangen stehen NEBEN der Sprunglinie (die Sprünge sind rund vier Kacheln breit)
        g.add(groundEl(runRail(3.0), 4.0, -hl * 0.2));
        if (len >= 10) g.add(groundEl(runRail(3.6), -4.0, hl * 0.45));
        for (const sx of [-1, 1]) g.add(groundEl(runPole(1.2, RUN_ORANGE), sx * 3.2, hl * 0.1));
    }
    return g;
}

/**
 * HALFPIPE-SCHALE: nur die gekrümmte Fahrfläche (Boden + zwei Viertelbogen-
 * Walls + Decks) mit blauen Kantenlinien — ohne Turm und Klotz. Wird IN die
 * modellierte Geländemulde gelegt: Ursprung = Pipe-Boden, Decks bei y = R.
 */
export function makeHalfpipeShell(L = 19, R = 3.3, FLAT = 2.8) {
    const g = new THREE.Group();
    const DECK = 1.2, THICK = 0.3;
    const sh = new THREE.Shape();
    const xi = FLAT / 2, xo = FLAT / 2 + R;
    sh.moveTo(-xo - DECK, R);
    sh.lineTo(-xo, R);
    sh.absarc(-xi, R, R, Math.PI, Math.PI * 1.5, false);
    sh.lineTo(xi, 0);
    sh.absarc(xi, R, R, Math.PI * 1.5, Math.PI * 2, false);
    sh.lineTo(xo + DECK, R);
    sh.lineTo(xo + DECK, R - THICK);
    sh.lineTo(xo, R - THICK);
    sh.absarc(xi, R, R - THICK, Math.PI * 2, Math.PI * 1.5, true);
    sh.lineTo(-xi, -THICK + 0.0001);
    sh.absarc(-xi, R, R - THICK, Math.PI * 1.5, Math.PI, true);
    sh.lineTo(-xo - DECK, R - THICK);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 18 });
    geo.translate(0, 0, -L / 2);
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xdbe7f5, roughness: 0.42, metalness: 0.03, side: THREE.DoubleSide });   // Firn-Eis: hell, leicht blau, glatt
    const pipe = new THREE.Mesh(geo, pipeMat);
    pipe.castShadow = pipe.receiveShadow = true;
    g.add(pipe);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0x2b8fe6, roughness: 0.45 });
    for (const sx of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, L), lineMat);
        l.position.set(sx * (xo + 0.08), R + 0.02, 0); g.add(l);
    }
    // Schneeboden: die Flat unten und der Übergang in die Walls sind
    // schneebedeckt (matt weiß) statt eisblau — nur die Walls bleiben Firn
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.95, metalness: 0 });
    const floorW = FLAT + R * 1.1;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.06, L - 0.2), snowMat);
    floor.position.set(0, 0.03, 0); floor.receiveShadow = true; g.add(floor);
    // weicher Schneeansatz an beiden Wall-Füßen (flache Keile)
    for (const sx of [-1, 1]) {
        const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, L - 0.2), snowMat);
        wedge.position.set(sx * (floorW / 2 + 0.3), 0.14, 0); wedge.rotation.z = sx * -0.42; g.add(wedge);
    }
    // Ein- und Ausfahrt: Schneeschürzen an beiden Schalenenden, die vom
    // Schalenboden sanft in die Geländemulde hinunterführen (kein Absatz)
    for (const sz of [-1, 1]) {
        const apron = new THREE.Mesh(new THREE.BoxGeometry(floorW + 1.2, 0.08, 3.0), snowMat);
        apron.position.set(0, -0.38, sz * (L / 2 + 1.35)); apron.rotation.x = sz * 0.27; apron.receiveShadow = true; g.add(apron);
        // seitliche Schneekeile, die die Wall-Enden abrunden
        for (const sx of [-1, 1]) {
            const cap = new THREE.Mesh(new THREE.BoxGeometry(R + 0.4, 0.08, 2.2), snowMat);
            cap.position.set(sx * (xi + R * 0.55), R * 0.55, sz * (L / 2 + 0.9));
            cap.rotation.x = sz * 0.9; cap.rotation.z = sx * -0.6; g.add(cap);
        }
    }
    // Decks (die ebenen Bretter außen) sind Schnee, nicht Eis
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.92 });
    for (const sx of [-1, 1]) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(DECK + 0.6, 0.05, L), deckMat);
        d.position.set(sx * (xo + DECK / 2 + 0.1), R + 0.01, 0); d.receiveShadow = true; g.add(d);
    }
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, L), lineMat);
    mid.position.set(0, 0.08, 0); g.add(mid);
    g.userData.pipeR = R;
    return g;
}
