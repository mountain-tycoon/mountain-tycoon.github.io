// Schienenbahnen: Zahnradbahn (als Lift den Berg hinauf) und Talbahn (verbindet Orte im Flachen).
// Die Szene liefert die Trasse als Höhenprofil (`prof`): je Stützpunkt die Gleishöhe `ys`, den Boden `gs` und die Art
// des Abschnitts `types` ('s' = auf dem Boden, 'b' = Brücke, 't' = Tunnel). Hier entsteht daraus alles Sichtbare:
// Schotterbett, Schwellen, Schienen (bei der Zahnradbahn mit Zahnstange), Fahrleitung, gemauerte Viadukte,
// Tunnelportale mit ausgemauerter Röhre, zwei Bahnhöfe und die Züge. Die Zahnradbahn fährt mit zwei Zügen, die sich an
// einer Ausweiche in der Streckenmitte begegnen; die Talbahn (`single`) mit einem Zug, der hin und her pendelt. Die
// Strecke darf Kurven haben: alles richtet sich nach der Tangente der Gleiskurve.
// Alles Feste wird je Material zu einem Netz verschmolzen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from './Surface3D.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const MATS = {
    ballast: std(0xa39c92, { roughness: 1 }), sleeper: std(0x7a6048, { roughness: 0.95 }), rail: std(0xb4bcc4, { roughness: 0.4, metalness: 0.3 }),
    rack: std(0x3c4148, { roughness: 0.5, metalness: 0.6 }), stone: std(0xb9b2a6, { roughness: 0.95 }), stoneDk: std(0x938d83, { roughness: 0.95 }),
    dark: std(0x101216, { roughness: 1 }), steel: std(0x3a4048, { roughness: 0.55, metalness: 0.4 }), wire: std(0x23272d, { roughness: 0.6, metalness: 0.5 }),
    wood: std(0x8a5a34, { roughness: 0.85 }), woodDk: std(0x4a3222, { roughness: 0.9 }), wall: std(0xe9e4d8, { roughness: 0.8 }), roof: std(0x5a4034, { roughness: 0.8 }),
    snow: std(0xf4f7fb, { roughness: 0.95 }), glow: std(0xfff2c4, { emissive: 0xffd98a, emissiveIntensity: 0.9 }), plat: std(0xb9b6ae, { roughness: 0.9 }),
    white: std(0xf3f5f8, { roughness: 0.4, metalness: 0.1 }), silver: std(0xc3ccd6, { roughness: 0.35, metalness: 0.5 }), glassDk: std(0x10171f, { roughness: 0.12, metalness: 0.5 }),
    brass: std(0xc9a24a, { roughness: 0.35, metalness: 0.7 }), roofDk: std(0x4a4f57, { roughness: 0.7 }), amber: std(0xffb020, { emissive: 0xff9a10, emissiveIntensity: 0.8 }),
    yellow: std(0xf2c21c), glass: std(0x1d2b3a, { roughness: 0.15, metalness: 0.6 }), red: std(0xd4362c), sign: std(0x1d4ed8, { emissive: 0x12318c, emissiveIntensity: 0.4 }),
};
surface(MATS.stone, 'stone'); surface(MATS.stoneDk, 'stone'); surface(MATS.wall, 'plaster'); surface(MATS.ballast, 'asphalt'); surface(MATS.plat, 'concrete');
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/**
 * Triebwagen in drei Bauarten (`opts.style`), Nase nach +z, alle mit denselben Außenmaßen (W, H, Boden bei Y0):
 *  'classic' – Nostalgie-Zahnradbahn: getäfelter Kasten, cremefarbenes Fensterband mit Holzsprossen, Laternendach,
 *              offene Plattformen mit Geländer, Messinglampen, Lyra-Stromabnehmer.
 *  'modern'  – Express: glatter Kasten mit durchgehendem dunklem Fensterband, Panoramadach, Schürzen; die Endwagen
 *              (`opts.nose` = +1 vorn, −1 hinten) laufen in eine schräge Stromliniennase aus, dazwischen Faltenbalg.
 *  'valley'  – Talbahn: Regionaltriebwagen mit Fensterrahmen, Dachgeräten, Schneeräumer und Zielanzeige.
 * Alles Feste wird je Material zu einem Netz verschmolzen.
 */
export function makeRailCar(paint, opts = {}) {
    const g = new THREE.Group();
    const style = opts.style || 'valley', nose = opts.nose || 0;
    const L = opts.len || 5.0, W = 1.5, H = 1.55, Y0 = 0.42;
    const body = std(paint, { roughness: 0.45, metalness: 0.15 }), cream = std(opts.band ?? 0xf1ead8, { roughness: 0.5 });
    const parts = new Map();
    const _o = new THREE.Object3D();
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.updateMatrix(); geo.applyMatrix4(_o.matrix); if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo); return geo; };
    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
    const bogie = (z) => {
        box(MATS.steel, W * 0.72, 0.2, 1.3, 0, 0.26, z);
        for (const wz of [-0.42, 0.42]) for (const sx of [-1, 1]) put(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 10), MATS.rack, sx * 0.42, 0.2, z + wz, 0, 0, Math.PI / 2);
    };

    if (style === 'modern') {
        // ----- EXPRESS -----
        const NL = 1.9;                                                             // Länge der Nase
        // Kastenstück mit Unterteilung längs; an der Nase wird es zur Spitze hin flacher und schmaler gezogen
        const hull = (mat, w, h, y, topIn = 1, len = L) => {
            const q = new THREE.BoxGeometry(w, h, len, 1, 1, 12), P = q.attributes.position;
            for (let i = 0; i < P.count; i++) {
                let x = P.getX(i), yy = P.getY(i) + y; const z = P.getZ(i);
                if (topIn !== 1 && P.getY(i) > 0) x *= topIn;
                if (nose && nose * z > L / 2 - NL) { const s2 = Math.pow((nose * z - (L / 2 - NL)) / NL, 2); yy = Y0 + (yy - Y0) * (1 - 0.52 * s2); x *= 1 - 0.3 * s2; }
                P.setX(i, x); P.setY(i, yy);
            }
            q.computeVertexNormals();
            return put(q, mat, 0, 0, 0);
        };
        hull(MATS.white, W, H * 0.16, Y0 + H * 0.08);                               // heller Sockel
        hull(body, W + 0.01, H * 0.30, Y0 + H * 0.31);                              // Brüstung in Wagenfarbe
        hull(MATS.white, W + 0.03, 0.045, Y0 + H * 0.475);                          // Zierlinie
        hull(MATS.glassDk, W - 0.01, H * 0.36, Y0 + H * 0.67);                      // durchgehendes Fensterband
        hull(MATS.silver, W, H * 0.16, Y0 + H * 0.92, 0.74);                        // Dachschale, oben eingezogen
        hull(MATS.glassDk, W * 0.42, 0.03, Y0 + H * 1.005, 1, L * (nose ? 0.5 : 0.8));   // Panorama-Dachfenster
        hull(MATS.dark, W * 0.94, 0.24, 0.3, 1, L * 0.98);                          // Schürze über den Drehgestellen
        // Türen: bündig, in Wagenfarbe gerahmt, mit hoher Scheibe und Leuchtstreifen
        for (const dz of (nose ? [-nose * L * 0.2] : [-L * 0.24, L * 0.24])) for (const sx of [-1, 1]) {
            box(body, 0.03, H * 0.80, 0.78, sx * (W / 2 + 0.006), Y0 + H * 0.44, dz);
            box(MATS.glassDk, 0.035, H * 0.5, 0.56, sx * (W / 2 + 0.008), Y0 + H * 0.56, dz);
            box(MATS.glow, 0.036, 0.03, 0.6, sx * (W / 2 + 0.008), Y0 + H * 0.86, dz);
        }
        // schlanke Fenstersäulen in Wagenfarbe
        const nP = 5;
        for (let i = 1; i < nP; i++) { const z = -L / 2 + L * i / nP; if (nose && nose * z > L / 2 - NL - 0.1) continue; for (const sx of [-1, 1]) box(MATS.dark, 0.02, H * 0.36, 0.07, sx * (W / 2 + 0.002), Y0 + H * 0.67, z); }
        // Dachgeräte
        box(MATS.steel, W * 0.5, 0.12, 0.9, 0, Y0 + H * 1.03, -nose * L * 0.3 + (nose ? 0 : L * 0.42));
        if (nose) {
            const zt = nose * (L / 2 + 0.006);
            box(MATS.glow, W * 0.5, 0.035, 0.03, 0, Y0 + H * 0.2, zt);                                  // LED-Lichtband
            for (const sx of [-1, 1]) box(nose > 0 ? MATS.glow : MATS.red, 0.16, 0.06, 0.03, sx * W * 0.26, Y0 + H * 0.1, zt);
            box(MATS.dark, W * 0.62, 0.2, 0.18, 0, Y0 - 0.06, nose * (L / 2 + 0.02));                  // Kupplungsverkleidung
            put(new THREE.BoxGeometry(W * 0.66, 0.26, 0.3), MATS.dark, 0, 0.2, nose * (L / 2 - 0.1), -nose * 0.5);   // Bahnräumer
        }
        for (const sz of [-1, 1]) if (sz !== nose) box(MATS.dark, W * 0.8, H * 0.82, 0.42, 0, Y0 + H * 0.45, sz * (L / 2 + 0.16));   // Faltenbalg
        bogie(-L * 0.3); bogie(L * 0.3);
        if (opts.panto) {                                                           // Einholm-Stromabnehmer
            const pz = -L * 0.1, py = Y0 + H * 1.02;
            box(MATS.steel, 0.5, 0.06, 0.9, 0, py + 0.03, pz);
            box(MATS.wire, 0.04, 0.62, 0.04, 0, py + 0.26, pz - 0.2, 0.9);
            box(MATS.wire, 0.04, 0.62, 0.04, 0, py + 0.5, pz - 0.2, -0.9);
            box(MATS.wire, 0.95, 0.03, 0.08, 0, py + 0.7, pz + 0.03);
        }
    } else if (style === 'classic') {
        // ----- NOSTALGIE -----
        const PL = 0.62, BL = L - 2 * PL;                                           // Plattform je Ende, Kasten dazwischen
        box(MATS.steel, W * 0.92, 0.14, L, 0, Y0 - 0.03, 0);                        // Rahmen
        box(body, W, H * 0.44, BL, 0, Y0 + H * 0.24, 0);                            // getäfelte Brüstung
        const nPl = Math.round(BL / 0.26);
        for (let i = 0; i <= nPl; i++) for (const sx of [-1, 1]) box(MATS.woodDk, 0.012, H * 0.4, 0.022, sx * (W / 2 + 0.004), Y0 + H * 0.24, -BL / 2 + BL * i / nPl);    // Fugen der Täfelung
        box(MATS.brass, W + 0.03, 0.035, BL + 0.02, 0, Y0 + H * 0.47, 0);           // Messingleiste
        box(cream, W, H * 0.38, BL, 0, Y0 + H * 0.67, 0);                           // Fensterband
        const nW = Math.max(3, Math.round(BL / 0.62));
        for (let i = 0; i < nW; i++) {
            const z = -BL / 2 + BL * (i + 0.5) / nW, ww = BL / nW * 0.7;
            for (const sx of [-1, 1]) {
                box(MATS.wood, 0.026, H * 0.32, ww + 0.08, sx * (W / 2 + 0.004), Y0 + H * 0.67, z);                // Holzrahmen
                box(MATS.glass, 0.03, H * 0.27, ww, sx * (W / 2 + 0.008), Y0 + H * 0.675, z);
                box(MATS.wood, 0.034, 0.022, ww, sx * (W / 2 + 0.009), Y0 + H * 0.74, z);                          // Sprosse (Oberlicht)
            }
        }
        // Dach: Tonne, darauf der Laternenaufsatz mit Oberlichtern, Schnee obenauf
        box(MATS.woodDk, W * 0.99, 0.04, L + 0.1, 0, Y0 + H * 0.865, 0);                  // Decke (auch über den Plattformen)
        put(new THREE.CylinderGeometry(W * 0.66, W * 0.66, L + 0.1, 12, 1, true, -0.9, 1.8), MATS.roofDk, 0, Y0 + H * 0.46, 0, -Math.PI / 2, 0, 0);
        box(MATS.woodDk, W * 0.46, 0.2, BL * 0.9, 0, Y0 + H * 1.0, 0);
        for (let i = 0; i < nW; i++) for (const sx of [-1, 1]) box(MATS.glow, 0.02, 0.09, BL * 0.9 / nW * 0.6, sx * W * 0.235, Y0 + H * 1.01, -BL * 0.45 + BL * 0.9 * (i + 0.5) / nW);
        put(new THREE.CylinderGeometry(W * 0.42, W * 0.42, BL * 0.94, 10, 1, false, -0.62, 1.24), MATS.snow, 0, Y0 + H * 1.085 - W * 0.42 * 0.815 + 0.06, 0, -Math.PI / 2, 0, 0);
        for (const sx of [-1, 1]) put(new THREE.CylinderGeometry(W * 0.67, W * 0.67, L * 0.98, 8, 1, true, sx > 0 ? 0.36 : -0.9, 0.54), MATS.snow, 0, Y0 + H * 0.46 + 0.02, 0, -Math.PI / 2, 0, 0);   // Schnee auf den Dachflanken
        for (const sz of [-1, 1]) {
            const ze = sz * (L / 2 - PL / 2);
            box(MATS.wood, W * 0.96, 0.05, PL, 0, Y0 + 0.06, ze);                                                   // Plattformboden
            box(body, W, H * 0.9, 0.05, 0, Y0 + H * 0.47, sz * (BL / 2 + 0.01));                                    // Stirnwand
            box(MATS.wood, 0.5, H * 0.74, 0.03, 0, Y0 + H * 0.42, sz * (BL / 2 + 0.04));                            // Tür
            box(MATS.glass, 0.34, H * 0.26, 0.035, 0, Y0 + H * 0.62, sz * (BL / 2 + 0.045));
            // Geländer mit Handlauf und Füllstäben, in der Mitte offen (Einstieg von der Seite)
            for (const sx of [-1, 1]) {
                box(MATS.steel, 0.035, 0.035, PL, sx * W * 0.47, Y0 + H * 0.42, ze);
                for (const q of [-0.4, 0, 0.4]) box(MATS.steel, 0.022, H * 0.36, 0.022, sx * W * 0.47, Y0 + H * 0.24, ze + q * PL);
                box(MATS.steel, 0.035, H * 0.88, 0.035, sx * W * 0.47, Y0 + H * 0.46, sz * (L / 2 - 0.03));        // Dachstütze
                box(MATS.steel, W * 0.3, 0.035, 0.035, sx * W * 0.32, Y0 + H * 0.42, sz * (L / 2 - 0.02));
                for (const q of [0.2, 0.32, 0.44]) box(MATS.steel, 0.022, H * 0.36, 0.022, sx * W * q, Y0 + H * 0.24, sz * (L / 2 - 0.02));
            }
            // drei Messinglaternen und Puffer
            for (const [lx, ly] of [[-W * 0.3, 0.16], [W * 0.3, 0.16], [0, H * 0.93]]) {
                put(new THREE.CylinderGeometry(0.075, 0.085, 0.07, 10), MATS.brass, lx, Y0 + ly, sz * (L / 2 + 0.03), Math.PI / 2, 0, 0);
                put(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), MATS.glow, lx, Y0 + ly, sz * (L / 2 + 0.07), Math.PI / 2, 0, 0);
            }
            box(MATS.steel, W * 0.9, 0.12, 0.12, 0, Y0 - 0.02, sz * (L / 2 + 0.05));
            for (const sx of [-1, 1]) put(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8), MATS.steel, sx * W * 0.3, Y0 - 0.02, sz * (L / 2 + 0.16), Math.PI / 2, 0, 0);
            bogie(sz * L * 0.27);
        }
        put(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12), MATS.rack, 0, 0.2, 0, 0, 0, Math.PI / 2);              // Triebzahnrad
        box(MATS.steel, W * 0.5, 0.22, 1.0, 0, 0.3, 0);
        if (opts.panto) {                                                                                           // Lyra-Bügel
            const py = Y0 + H * 1.1;
            for (const sx of [-1, 1]) { box(MATS.wire, 0.03, 0.72, 0.03, sx * 0.22, py + 0.3, 0.12, -0.35, 0, sx * 0.22); }
            box(MATS.wire, 0.7, 0.03, 0.05, 0, py + 0.62, 0.0);
            box(MATS.steel, 0.5, 0.06, 0.3, 0, py, 0.24);
        }
    } else {
        // ----- TALBAHN -----
        box(body, W, H * 0.46, L, 0, Y0 + H * 0.23, 0);                                   // Brüstung
        box(cream, W, H * 0.4, L, 0, Y0 + H * 0.66, 0);                                   // Fensterband (hell)
        box(body, W + 0.02, 0.06, L + 0.02, 0, Y0 + H * 0.47, 0);                         // Zierleiste
        box(MATS.white, W + 0.025, 0.035, L + 0.02, 0, Y0 + H * 0.2, 0);                  // heller Streifen
        box(MATS.dark, W * 0.96, 0.1, L * 0.98, 0, Y0 + 0.0, 0);                          // Schürze
        box(MATS.steel, W + 0.04, 0.12, L + 0.04, 0, Y0 + H * 0.88, 0);                   // Dachkante
        put(new THREE.CylinderGeometry(W * 0.62, W * 0.62, L, 12, 1, false, -0.95, 1.9), MATS.snow, 0, Y0 + H * 0.5, 0, -Math.PI / 2, 0, 0);   // gewölbtes Dach (verschneit)
        const nW = Math.round(L / 0.72);
        for (let i = 0; i < nW; i++) {
            const z = -L / 2 + L * (i + 0.5) / nW, door = i === 1 || i === nW - 2;
            for (const sx of [-1, 1]) {
                if (door) { box(MATS.steel, 0.03, H * 0.78, 0.5, sx * (W / 2 + 0.01), Y0 + H * 0.45, z); box(MATS.glass, 0.035, H * 0.3, 0.34, sx * (W / 2 + 0.012), Y0 + H * 0.66, z); box(MATS.yellow, 0.034, 0.04, 0.5, sx * (W / 2 + 0.011), Y0 + 0.08, z); }
                else { box(MATS.steel, 0.024, H * 0.34, L / nW * 0.8, sx * (W / 2 + 0.004), Y0 + H * 0.66, z); box(MATS.glass, 0.03, H * 0.3, L / nW * 0.74, sx * (W / 2 + 0.008), Y0 + H * 0.66, z); }
            }
        }
        for (const q of [-0.28, 0.05, 0.3]) box(MATS.steel, W * 0.44, 0.13, L * 0.14, 0, Y0 + H * 1.06, q * L);   // Dachgeräte
        for (const sz of [-1, 1]) {
            box(MATS.glass, W * 0.78, H * 0.32, 0.03, 0, Y0 + H * 0.66, sz * (L / 2 + 0.008));                       // Stirnfenster
            box(MATS.amber, W * 0.5, 0.09, 0.03, 0, Y0 + H * 0.86, sz * (L / 2 + 0.012));                            // Zielanzeige
            for (const sx of [-1, 1]) box(MATS.glow, 0.14, 0.1, 0.03, sx * W * 0.32, Y0 + H * 0.2, sz * (L / 2 + 0.012));
            box(MATS.steel, W * 0.9, 0.14, 0.16, 0, Y0 + 0.02, sz * (L / 2 + 0.06));                                  // Puffer
            if (sz === nose) put(new THREE.BoxGeometry(W * 0.9, 0.3, 0.3), MATS.yellow, 0, 0.22, sz * (L / 2 + 0.16), -sz * 0.6);   // Schneeräumer
            bogie(sz * L * 0.3);
        }
        box(MATS.steel, W * 0.6, 0.16, L * 0.5, 0, Y0 - 0.06, 0);                                                    // Unterflurkasten
        if (opts.panto) {                                                                                             // Stromabnehmer
            box(MATS.steel, 0.5, 0.05, 0.7, 0, Y0 + H * 1.02, L * 0.2);
            for (const sx of [-1, 1]) { box(MATS.wire, 0.03, 0.7, 0.03, sx * 0.14, Y0 + H * 1.02 + 0.32, L * 0.2 - 0.12, 0.45); box(MATS.wire, 0.03, 0.7, 0.03, sx * 0.14, Y0 + H * 1.02 + 0.32, L * 0.2 + 0.12, -0.45); }
            box(MATS.wire, 0.9, 0.03, 0.05, 0, Y0 + H * 1.02 + 0.62, L * 0.2);
        }
    }
    for (const [mat, geos] of parts) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; g.add(m); }
    g.userData.dims = { W, H, L, floorY: Y0 + 0.04 };
    return g;
}

/**
 * @param pts    Gleispunkte in Weltkoordinaten (y = Gleishöhe), gleichmäßig verteilt; der erste ist die Talstation
 * @param prof   { gs, types } passend zu `pts` – Boden und Art je Punkt
 * @param opts   { rack: Zahnradbahn, modern: Express-Triebzug (schneller, drei Wagen), single: nur ein Zug ohne Ausweiche, color }
 */
export function makeRailway(pts, prof, opts = {}) {
    const group = new THREE.Group();
    const rack = !!opts.rack, single = !!opts.single, modern = rack && !!opts.modern;
    const n = pts.length - 1;
    const curve = new THREE.CatmullRomCurve3(pts);
    let len = 0; for (let i = 1; i <= n; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const LOOP = 1.15;                                       // seitlicher Versatz der Ausweiche
    const loopAt = (t) => single ? 0 : smooth(1 - Math.abs(t - 0.5) / Math.min(0.2, 14 / len));     // 0 = eingleisig, 1 = volle Ausweiche
    const typeAt = (t) => prof.types[Math.max(0, Math.min(n, Math.round(t * n)))];
    const bins = new Map();
    const _o = new THREE.Object3D(), _f = new THREE.Matrix4(), _m = new THREE.Matrix4(), _tg = new THREE.Vector3(), _pp = new THREE.Vector3();
    const push = (geo, mat) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(geo); };
    /** Rahmen an Streckenpunkt t: Ursprung auf dem Gleisbett, x quer, z in Fahrtrichtung. `flat` = lotrecht stehend. */
    const frameAt = (t, flat = false) => {
        const tt = Math.max(0, Math.min(1, t));
        curve.getPoint(tt, _pp); curve.getTangent(tt, _tg);
        _o.position.copy(_pp); _o.rotation.set(flat ? 0 : -Math.atan2(_tg.y, Math.hypot(_tg.x, _tg.z)), Math.atan2(_tg.x, _tg.z), 0, 'YXZ'); _o.updateMatrix(); _f.copy(_o.matrix);
        return _pp;
    };
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz, 'XYZ'); _o.updateMatrix(); geo.applyMatrix4(_m.multiplyMatrices(_f, _o.matrix)); push(geo, mat); };
    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);

    // ===== GLEIS =====
    const STEP = 1.0, nS = Math.max(4, Math.round(len / STEP));
    for (let i = 0; i < nS; i++) {
        const t = (i + 0.5) / nS, ty = typeAt(t);
        if (ty === 't') continue;                                           // im Berg sieht es niemand
        frameAt(t);
        const lp = loopAt(t), segL = len / nS * 1.08;
        const offs = lp > 0.02 ? [-LOOP * lp, LOOP * lp] : [0];
        const half = 0.95 + LOOP * lp;
        if (ty === 'b') { box(MATS.stone, half * 2 + 0.5, 0.34, segL, 0, -0.2, 0); for (const sx of [-1, 1]) { box(MATS.stoneDk, 0.16, 0.5, segL, sx * (half + 0.2), 0.2, 0); if (i % 2 === 0) box(MATS.stoneDk, 0.22, 0.62, 0.22, sx * (half + 0.2), 0.26, 0); } }
        else { box(MATS.ballast, half * 2, 0.22, segL, 0, -0.06, 0); box(MATS.ballast, half * 2 + 0.7, 0.1, segL, 0, -0.16, 0); }
        for (const ox of offs) {
            for (const dz of [-0.25, 0.25]) box(MATS.sleeper, 1.25, 0.08, 0.2, ox, 0.07, dz * segL * 0.92);
            for (const sx of [-1, 1]) box(MATS.rail, 0.06, 0.09, segL, ox + sx * 0.42, 0.15, 0);
            if (rack) { box(MATS.rack, 0.1, 0.07, segL, ox, 0.14, 0); for (const dz of [-0.375, -0.125, 0.125, 0.375]) box(MATS.rack, 0.12, 0.05, 0.06, ox, 0.19, dz * segL); }
        }
        if (i % 7 === 3) {                                                  // Fahrleitungsmast mit Ausleger
            const mx = -(half + 0.45);
            box(MATS.steel, 0.12, 3.3, 0.12, mx, 1.6, 0); box(MATS.stoneDk, 0.34, 0.3, 0.34, mx, 0.0, 0);
            for (const ox of offs) { box(MATS.steel, Math.abs(ox - mx) + 0.1, 0.06, 0.06, (mx + ox) / 2, 3.05, 0); box(MATS.steel, 0.04, 0.34, 0.04, ox, 2.88, 0); }
            box(MATS.steel, 0.05, 1.0, 0.05, mx + 0.4, 2.7, 0, 0, 0, -0.9);
        }
        for (const ox of offs) box(MATS.wire, 0.025, 0.025, segL, ox, 2.7, 0);                 // Fahrdraht
    }

    // ===== VIADUKTE: gemauerte Pfeiler mit Bögen =====
    const ARCH = 5.0;
    for (let i = 0; i < nS; i++) {
        const t = (i + 0.5) / nS;
        if (typeAt(t) !== 'b') continue;
        const k = Math.round(t * len / ARCH);
        if (Math.abs(t * len - k * ARCH) > len / nS * 0.5) continue;                          // ein Pfeiler je Bogenweite
        const p = frameAt(t, true), py = p.y, gi = Math.max(0, Math.min(n, Math.round(t * n))), gy = prof.gs[gi], h = py - 0.36 - gy;
        if (h < 0.6) continue;
        const half = 0.95 + LOOP * loopAt(t) + 0.25;
        box(MATS.stone, half * 2, h + 1.2, 0.9, 0, -0.36 - h / 2 - 0.6, 0);
        box(MATS.stoneDk, half * 2 + 0.3, 0.3, 1.2, 0, -0.36 - h + 0.15, 0);
        box(MATS.stoneDk, half * 2 + 0.2, 0.22, 1.1, 0, -0.75, 0);
        if (h > 2) for (const sz of [-1, 1]) for (let q = 0; q < 3; q++) { const an = (q + 0.5) / 3 * Math.PI / 2; box(MATS.stone, half * 2, 0.5, 0.95, 0, -0.62 - (1 - Math.sin(an)) * 1.5, sz * (0.45 + (1 - Math.cos(an)) * ARCH * 0.42), sz * (Math.PI / 2 - an) * 0.9); }
    }

    // ===== TUNNELPORTALE =====
    // Stirnmauer aus Naturstein mit gemauertem Bogen, abgetreppte Flügelmauern, Schneehaube, Laterne am Schlussstein.
    // Dahinter eine ausgemauerte Röhre, die ein Stück in den Berg führt und in Schwarz endet – so blickt man in einen
    // Tunnel und nicht auf eine flache dunkle Platte.
    for (let i = 1; i <= n; i++) {
        const t0 = prof.types[i - 1], t1 = prof.types[i];
        if ((t0 === 't') === (t1 === 't')) continue;
        const s = t1 === 't' ? 1 : -1;                                       // +1: in Fahrtrichtung geht es hinein
        // Das Portal steht ein Stück VOR dem Übergang im Einschnitt: dahinter steigt der Boden steil zum Hang an, und
        // diese Stufe muss hinter dem schwarzen Ende der Röhre liegen, sonst schaut man im Bogen auf Schnee.
        const OUTW = 3.4;
        frameAt((i - 0.5) / n - s * OUTW / len, true);
        const lp = loopAt((i - 0.5) / n), w = 1.55 + LOOP * lp, SP = 2.5, R = w + 0.05;           // halbe Weite, Kämpferhöhe, Bogenradius
        // Stirnmauer: zwei Pfeiler, Bogensteine, Aufmauerung, Gesims, Schnee
        for (const sx of [-1, 1]) { box(MATS.stone, 1.5, SP + R + 1.6, 1.0, sx * (w + 0.75), (SP + R + 1.6) / 2 - 0.2, 0); box(MATS.stoneDk, 1.7, 0.5, 1.2, sx * (w + 0.75), 0.05, 0); }
        const NV = 9;
        for (let q = 0; q < NV; q++) { const an = (q + 0.5) / NV * Math.PI; box(q === (NV - 1) / 2 ? MATS.stoneDk : MATS.stone, 0.7, R * Math.PI / NV * 1.12, 1.1, Math.cos(an) * (R + 0.3), SP + Math.sin(an) * (R + 0.3), -s * 0.06, 0, 0, an); }
        box(MATS.stone, w * 2 + 3.0, 1.5, 1.0, 0, SP + R + 1.25, 0);
        for (const sx of [-1, 1]) box(MATS.stone, 1.3, 1.0, 1.0, sx * (R * 0.78 + 0.35), SP + R * 0.72 + 0.45, 0, 0, 0, sx * 0.75);   // Zwickel neben dem Bogen
        box(MATS.stoneDk, w * 2 + 3.4, 0.3, 1.3, 0, SP + R + 2.1, 0); box(MATS.snow, w * 2 + 3.5, 0.26, 1.45, 0, SP + R + 2.38, 0);
        box(MATS.glow, 0.24, 0.2, 0.08, 0, SP + R + 0.95, -s * 0.56); box(MATS.steel, 0.36, 0.3, 0.12, 0, SP + R + 0.95, -s * 0.5);
        // Flügelmauern: nach außen gedreht, in drei Stufen abfallend, jede mit Schneekappe
        for (const sx of [-1, 1]) for (let q = 0; q < 3; q++) {
            const hh = (SP + R + 1.2) * (1 - (q + 0.6) / 3.4), x = sx * (w + 1.9 + q * 1.25), z = -s * (0.55 + q * 0.75);
            box(MATS.stone, 1.45, hh, 0.8, x, hh / 2 - 0.2, z, 0, -s * sx * 0.55); box(MATS.snow, 1.55, 0.16, 0.95, x, hh - 0.14, z, 0, -s * sx * 0.55);
        }
        // Röhre: Wände und Gewölbe aus dunklem Stein, nach wenigen Metern schwarz. Außen ist dieses Stück als Vorbau
        // übermauert und mit Schnee überdeckt, der in den Hang läuft.
        const DEEP = 3;
        for (let d = 0; d < DEEP; d++) {
            const z = s * (0.9 + d);
            for (const sx of [-1, 1]) box(MATS.stoneDk, 0.3, SP + 0.1, 1.02, sx * (w + 0.2), SP / 2, z);
            for (let q = 0; q < 5; q++) { const an = (q + 0.5) / 5 * Math.PI; box(MATS.stoneDk, 0.3, R * Math.PI / 5 * 1.1, 1.02, Math.cos(an) * (R + 0.2), SP + Math.sin(an) * (R + 0.2), z, 0, 0, an); }
        }
        box(MATS.glow, 0.1, 0.1, 0.16, w - 0.05, SP - 0.2, s * 1.6);
        box(MATS.dark, w * 2 + 0.8, SP + R + 0.6, 0.3, 0, (SP + R) / 2, s * (DEEP + 0.45));
        const VB = OUTW + 4;                                                  // Vorbau bis in den Hang
        for (const sx of [-1, 1]) box(MATS.stone, 0.9, SP + R * 0.7, VB, sx * (w + 0.85), (SP + R * 0.7) / 2 - 0.2, s * (0.4 + VB / 2));
        box(MATS.stone, w * 2 + 2.4, 0.5, VB, 0, SP + R + 0.55, s * (0.4 + VB / 2));
        box(MATS.snow, w * 2 + 3.2, 0.5, VB, 0, SP + R + 1.0, s * (0.4 + VB / 2));
        for (const sx of [-1, 1]) box(MATS.snow, 1.6, 0.4, VB, sx * (w + 1.5), SP + R * 0.7 + 0.25, s * (0.4 + VB / 2), 0, 0, -sx * 0.5);
    }

    // ===== BAHNHÖFE =====
    const station = (t, top) => {
        frameAt(t, true);
        const s = t < 0.5 ? 1 : -1;
        const PL = 9;
        box(MATS.plat, 2.0, 0.42, PL, 1.95, 0.2, s * (PL / 2 - 1.5)); box(MATS.yellow, 0.08, 0.012, PL, 1.05, 0.416, s * (PL / 2 - 1.5));
        box(MATS.snow, 0.5, 0.06, PL, 2.7, 0.44, s * (PL / 2 - 1.5));
        const bz = s * (PL / 2 - 1.5), BW = 2.6, BD = 5.2, BH = 2.2;
        box(MATS.stoneDk, BW + 0.2, 0.4, BD + 0.2, 4.3, 0.2, bz); box(MATS.wall, BW, BH, BD, 4.3, 0.4 + BH / 2, bz);
        box(MATS.wood, BW + 0.04, 0.7, BD + 0.04, 4.3, 0.4 + BH + 0.3, bz);
        for (const sx of [-1, 1]) { box(MATS.roof, BW * 0.78, 0.12, BD + 0.9, 4.3 + sx * BW * 0.3, 0.4 + BH + 1.0, bz, 0, 0, -sx * 0.6); box(MATS.snow, BW * 0.72, 0.1, BD + 0.8, 4.3 + sx * BW * 0.3, 0.4 + BH + 1.1, bz, 0, 0, -sx * 0.6); }
        for (let k = 0; k < 3; k++) { const wz = bz + (k - 1) * 1.6; box(MATS.woodDk, 0.06, 0.9, 0.8, 4.3 - BW / 2 - 0.01, 1.5, wz); box(MATS.glow, 0.07, 0.72, 0.62, 4.3 - BW / 2 - 0.02, 1.5, wz); box(MATS.snow, 0.14, 0.05, 0.9, 4.3 - BW / 2 - 0.05, 1.03, wz); }
        box(MATS.woodDk, 0.06, 1.5, 0.8, 4.3 + BW / 2 + 0.01, 1.15, bz);
        box(MATS.woodDk, 2.4, 0.1, PL * 0.8, 2.2, 2.55, bz, 0, 0, 0.1); box(MATS.snow, 2.3, 0.08, PL * 0.78, 2.2, 2.65, bz, 0, 0, 0.1);
        for (let k = 0; k < 4; k++) box(MATS.woodDk, 0.1, 2.1, 0.1, 1.3, 1.45, bz + (k - 1.5) * PL * 0.24);
        box(MATS.sign, 1.6, 0.36, 0.06, 2.2, 2.2, bz); box(MATS.woodDk, 0.9, 0.06, 0.3, 3.0, 0.75, bz + 2.0); box(MATS.woodDk, 0.9, 0.06, 0.3, 3.0, 0.75, bz - 2.0);
        box(MATS.steel, 0.07, 2.3, 0.07, 2.7, 1.55, bz + s * PL * 0.46); box(MATS.glow, 0.26, 0.26, 0.26, 2.7, 2.8, bz + s * PL * 0.46);
        box(MATS.steel, 1.3, 0.5, 0.2, 0, 0.5, -s * 1.3); for (const sx of [-1, 1]) box(MATS.red, 0.3, 0.3, 0.06, sx * 0.4, 0.55, -s * 1.18);   // Prellbock
        if (top && rack) { box(MATS.stoneDk, 3.4, 0.3, 3.4, -3.4, 0.15, bz); box(MATS.steel, 0.06, 1.0, 0.06, -3.4, 0.8, bz); box(MATS.woodDk, 2.2, 0.06, 0.4, -3.4, 0.9, bz + 1.2); box(MATS.woodDk, 2.2, 0.06, 0.4, -3.4, 0.9, bz - 1.2); }
    };
    station(0, false); station(1, true);

    for (const [mat, geos] of bins) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = mat !== MATS.ballast && mat !== MATS.wire; m.receiveShadow = true; m.frustumCulled = false; group.add(m); for (const q of geos) q.dispose(); }

    // ===== ZÜGE =====
    const paint = opts.color ?? (modern ? 0xd42a2a : rack ? 0x9c2f26 : 0x2f6fb5);
    const CAR = modern ? 5.4 : rack ? 4.6 : 5.6, GAP = 0.35, nCars = modern ? 3 : rack ? 2 : 3, nTrains = single ? 1 : 2;
    const trains = [], cabins = [];
    for (let k = 0; k < nTrains; k++) {
        const cars = [];
        for (let c = 0; c < nCars; c++) { const car = makeRailCar(k === 0 ? paint : (opts.color2 ?? (modern ? 0x1f5fae : rack ? 0x2f5d3a : 0x8a2b22)), { len: CAR, panto: modern ? c === 1 : c === 0, style: modern ? 'modern' : rack ? 'classic' : 'valley', nose: c === 0 ? 1 : c === nCars - 1 ? -1 : 0 }); group.add(car); cars.push(car); }
        const d = cars[0].userData.dims;
        cars[0].userData.seatInfo = { seats: modern ? 48 : rack ? 32 : 40, y: d.floorY, spread: d.W * 0.2, rows: 8, rowGap: CAR * 0.105, scale: Math.min(1, (d.H * 0.9) / 1.55), eye: d.H * 0.62 };
        cars[0].userData.cabinBox = { w: d.W, h: d.H * 0.86, d: CAR, y: 0.42 + d.H * 0.43, winY: 0.42 + d.H * 0.66, winH: d.H * 0.3, panes: Math.round(CAR / 0.72) };
        trains.push(cars);
        cabins.push({ mesh: cars[0], dir: k, along: k === 0 ? 0 : 1, up: k === 0, info: cars[0].userData.seatInfo, slots: [], riders: null, atStation: true });
    }
    const RUN = Math.max(16, len / (modern ? 10 : rack ? 5.5 : 8)), DWELL = 8, CYCLE = (RUN + DWELL) * 2;
    const ease = (f) => f * f * (3 - 2 * f);
    const place = (car, t, side) => {
        const tt = Math.max(0, Math.min(1, t));
        curve.getPoint(tt, _pp); curve.getTangent(tt, _tg);
        const off = side * LOOP * loopAt(tt), hl = Math.hypot(_tg.x, _tg.z) || 1;
        car.position.set(_pp.x - _tg.z / hl * off, _pp.y + 0.02, _pp.z + _tg.x / hl * off);
        car.rotation.set(-Math.atan2(_tg.y, hl), Math.atan2(_tg.x, _tg.z), 0, 'YXZ');
    };
    const update = (t) => {
        const ph = ((t % CYCLE) + CYCLE) % CYCLE;
        let along0, open;
        if (ph < DWELL) { along0 = 0; open = 1; }
        else if (ph < DWELL + RUN) { along0 = ease((ph - DWELL) / RUN); open = 0; }
        else if (ph < DWELL * 2 + RUN) { along0 = 1; open = 1; }
        else { along0 = 1 - ease((ph - DWELL * 2 - RUN) / RUN); open = 0; }
        const trainL = nCars * (CAR + GAP), margin = (trainL + 1.5) / len;          // der Zug hält ganz am Bahnsteig
        for (let k = 0; k < nTrains; k++) {
            const c = cabins[k], al = k === 0 ? along0 : 1 - along0;
            c.along = al; c.up = k === 0; c.atStation = open === 1;
            const head = margin + al * (1 - margin - 0.6 / len);
            for (let q = 0; q < nCars; q++) place(trains[k][q], head - (q * (CAR + GAP) + CAR / 2) / len, k === 0 ? -1 : 1);
        }
    };
    update(0);
    group.userData.update = update;
    return {
        group, update, setOccupancy: () => {}, carriers: cabins, length: len,
        seatPos: (carrier, slot, out) => {
            const inf = carrier.info, rows = inf.rows, per = Math.ceil(inf.seats / rows), row = Math.floor(slot / per), col = slot % per;
            out.set((col - (per - 1) / 2) * inf.spread, inf.y, (row - (rows - 1) / 2) * inf.rowGap);
            carrier.mesh.localToWorld(out);
            return out;
        },
    };
}
