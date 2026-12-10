// Die Betriebsleitung als Figur in der Szene: dieselbe Person wie auf dem Funk-Porträt (Haut, Haar, Frisur, Bart und
// Jackenfarbe je Gebiet wie in tools/make-radio-faces.cjs, Rolle „boss"), gebaut aus der Spielfigur – ohne Ski und Stöcke.
import * as THREE from 'three';
import { makePlayerSkier } from './SkiFigure.js';
import { composeOutfit } from './SkiOutfits.js';

const SKIN = { hell: 0xf6d3b4, rosig: 0xf2c2a2, mittel: 0xe3b088, oliv: 0xd19f73, braun: 0xb27b52 };
const HAIR = { blond: 0xe3bb5c, braun: 0x7a4a26, dunkelbraun: 0x4a2d18, schwarz: 0x22201f, rot: 0xb8552a, grau: 0xb9bcc2, weiss: 0xe9ebee };
// [Geschlecht, Haut, Haar, Frisur, Bart, Jacke]
const LOOK = {
    mittelgebirge: ['m', 'rosig', 'grau', 'short', 'full', 0x23533b],
    vorland: ['f', 'hell', 'braun', 'pony', 'none', 0x2c507e],
    schweiz: ['m', 'hell', 'weiss', 'short', 'mustache', 0x962621],
    frankreich: ['f', 'hell', 'dunkelbraun', 'bob', 'none', 0x203b74],
    alpen: ['m', 'rosig', 'braun', 'short', 'full', 0x7e2621],
    italien: ['f', 'oliv', 'schwarz', 'long', 'none', 0x235c44],
    norwegen: ['f', 'hell', 'blond', 'braids', 'none', 0x1b3453],
    rockies: ['m', 'mittel', 'braun', 'short', 'stubble', 0x884a20],
    kanada: ['f', 'hell', 'rot', 'long', 'none', 0x842024],
    anden: ['m', 'braun', 'schwarz', 'short', 'mustache', 0x5c2f74],
    japan: ['m', 'mittel', 'schwarz', 'short', 'none', 0x205068]
};

// Modellierte Figuren (GLB mit Texturen und Skelett, gebaut mit tools/make-figures.py). Gibt es für ein Gebiet eine, ersetzt
// sie nach dem Laden die aus Formeln gebaute Figur; bis dahin – und wenn das Laden scheitert – bleibt die alte stehen.
const MODELS = Object.fromEntries(['mittelgebirge', 'vorland', 'schweiz', 'frankreich', 'alpen', 'italien', 'norwegen', 'rockies', 'kanada', 'anden', 'japan'].map(id => [id, 'figures/boss_' + id + '.glb']));
const MODEL_H = 1.8, FIG_H = 0.98;                         // Höhe des Modells in Metern, Höhe der Spielfigur in Einheiten
const WHITE = new THREE.Color(0xffffff);
const HEADSET = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.5, emissive: 0x0b0d10 });
function loadModel(g, url) {
    const ud = g.userData;
    import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((gltf) => {
        const m = gltf.scene, bones = {};
        m.scale.setScalar(FIG_H / MODEL_H);
        m.traverse((n) => {
            if (n.isBone) { bones[n.name] = n; n.userData.rest = n.quaternion.clone(); }
            if (n.isMesh) {
                n.frustumCulled = false; n.castShadow = true;         // Hülle des Skeletts stimmt nach dem Stellen der Arme nicht mehr
                const mt = n.material;
                if (mt && mt.isMeshStandardMaterial) {
                    if (mt.map) { mt.color.setScalar(1.7); mt.emissive.setScalar(0.34); mt.emissiveMap = mt.map; }
                    else { mt.color.lerp(WHITE, 0.14); mt.emissive.copy(mt.color).multiplyScalar(0.5); }       // einfarbige Skikleidung   // die Bildaufbereitung gibt Texturen dunkler aus als gemalt
                    mt.roughness = Math.max(mt.roughness, 0.7); mt.metalness = 0; }
            }
        });
        // Headset wie auf dem Funk-Porträt: Bügel, zwei Muscheln, Mikrofonarm – hängt am Kopfknochen
        if (bones.head) {
            m.updateMatrixWorld(true);
            const hs = new THREE.Group();
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.007, 6, 20, Math.PI), HEADSET); band.position.y = 0.075; hs.add(band);
            for (const sx of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 14), HEADSET); cup.rotation.z = Math.PI / 2; cup.position.set(sx * 0.086, 0.07, 0); hs.add(cup); }
            const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6), HEADSET); boom.rotation.x = Math.PI / 2 - 0.5; boom.position.set(0.086, 0.035, 0.045); hs.add(boom);
            const mic = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), HEADSET); mic.position.set(0.08, 0.012, 0.09); hs.add(mic);
            // in Modellrichtung bauen, dann an den Knochen hängen (dessen eigene Achsen sind verdreht)
            const hw = bones.head.getWorldPosition(new THREE.Vector3()); m.worldToLocal(hw);
            hs.position.copy(hw); m.add(hs); m.updateMatrixWorld(true); bones.head.attach(hs);
        }
        const rot = (name, x, y, z) => { const b = bones[name]; if (b) b.quaternion.copy(b.userData.rest).multiply(_q.setFromEuler(_e.set(x, y, z))); };
        for (const c of [...g.children]) c.visible = false;     // die Formelfigur weicht
        g.add(m);
        ud.wave = (t) => {
            const w = Math.sin(t * 5.2), b = Math.sin(t * 1.3);
            rot('upperarm_l', 0, 0, -0.74 + b * 0.02); rot('lowerarm_l', 0.08, 0, -0.1);
            rot('upperarm_r', 0, 0, -1.0 + b * 0.04); rot('lowerarm_r', 0, 0, -1.05 + w * 0.3); rot('hand_r', 0, 0, w * 0.2);
            rot('spine_02', 0, b * 0.03, 0); rot('head', 0.04, b * 0.1, 0);
        };
        ud.wave(0); ud.model = true;
        if (typeof window !== 'undefined') window.__mtBossModel = true;
    }).catch((e) => { console.warn('[Figur] Modell fehlt, es bleibt die einfache Figur', e); });
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** Figur der Betriebsleitung für das Gebiet `levelId`. `userData.wave(t)` lässt sie winken und leicht wippen. */
export function makeBoss(levelId) {
    const [sex, skin, hair, style, beard, jacket] = LOOK[levelId] || LOOK.mittelgebirge;
    const base = composeOutfit({ head: 'modern', top: 'modern', pants: 'modern', boots: 'modern', ski: 'modern' }, 'alpin', null,
        { height: sex === 'f' ? 's' : 'm', build: 'normal', skin: 1, hairStyle: style, hairCol: HAIR[hair], beard });
    const g = makePlayerSkier({ ...base, model: false, head: 'headband', headCol: 0x2b2f38, headTrim: 0x2b2f38, eyes: 'none', skin: SKIN[skin], hair: HAIR[hair],
        torso: 'jacket', jacket, panel: jacket, trim: 0xe8edf2, bands: 1, pack: false, glove: 0x23272e, pants: 0x262b33, knee: 0x262b33,
        topFit: 'normal', pantsFit: 'normal' });
    const ud = g.userData;
    ud.setLoose?.(true);                                   // weder Ski noch Stöcke
    ud.wave = (t) => {
        const w = Math.sin(t * 5.2), b = Math.sin(t * 1.3);
        ud.setPose({ bendL: 0.04 + b * 0.015, bendR: 0.04 - b * 0.015, lean: 0.02, twist: b * 0.05, look: b * 0.08, nod: 0.02,
            armX: 0.08, elbow: -0.12, armXR: -2.55 + b * 0.05, elbowR: -0.55 + w * 0.3, armOutR: 0.25 + w * 0.22 });
        ud.setLoose?.(true);
    };
    // Eigenlicht: die Figur steht nah vor der Kamera und soll auch bei Dunst, Schneefall und Dämmerung erkennbar bleiben
    // (ohne das wirkten Jacke und Gesicht fast schwarz). Die Materialien gehören nur dieser Figur.
    const lit = new Set();
    g.traverse((n) => {
        for (const m of (Array.isArray(n.material) ? n.material : n.material ? [n.material] : [])) {
            if (!m.isMeshStandardMaterial || lit.has(m)) continue;
            lit.add(m); m.emissive.copy(m.color).multiplyScalar(0.34); m.emissiveIntensity = 1;
        }
    });
    ud.wave(0);
    if (MODELS[levelId] && typeof document !== 'undefined') loadModel(g, (import.meta.env.BASE_URL || '/') + MODELS[levelId]);
    return g;
}

/**
 * Büro der Betriebsleitung – Kulisse für die Nahaufnahme der Ankunft. Die Figur steht im Ursprung und schaut nach +z
 * (dort steht die Kamera); hinter ihr die Rückwand mit großem Fenster ins Gebiet, Pistenplan, Schreibtisch und Regal.
 * Die Szene hängt das Büro hoch über den Ort: so läuft niemand durchs Bild, und durchs Fenster sieht man die Berge.
 * Nichts wirft Schatten (sonst stünde die Figur unter der Decke im Dunkeln). Maße passend zur Figur (0,98 hoch).
 */
export function makeOffice() {
    const g = new THREE.Group();
    const M = (color, rough = 0.85, em = 0.42) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough }); m.emissive.set(color).multiplyScalar(em); return m; };
    const wood = M(0xdcbf94), dark = M(0x8a623c), floorM = M(0xb08a5e, 0.7), white = M(0xe9e4d8), steel = M(0x3a4048, 0.5), paper = M(0xf2efe6);
    const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    const ZB = -1.7, W = 11, H = 2.7;
    box(W, 0.1, 9, 0, -0.05, 1.2, floorM).receiveShadow = true;
    // Rückwand um das Fenster herum (Öffnung x 0,25…3,45, y 0,42…1,3)
    const X0 = 0.25, X1 = 3.45, Y0 = 0.42, Y1 = 1.3;
    box(X0 + W / 2, H, 0.12, (X0 - W / 2) / 2, H / 2, ZB, wood); box(W / 2 - X1, H, 0.12, (X1 + W / 2) / 2, H / 2, ZB, wood);
    box(X1 - X0, Y0, 0.12, (X0 + X1) / 2, Y0 / 2, ZB, wood); box(X1 - X0, H - Y1, 0.12, (X0 + X1) / 2, (H + Y1) / 2, ZB, wood);
    for (let x = -W / 2 + 0.3; x < W / 2; x += 0.42) if (x < X0 - 0.1 || x > X1 + 0.1) box(0.02, H, 0.02, x, H / 2, ZB + 0.065, dark);       // Bretterfugen
    box(W, 0.16, 0.05, 0, 0.08, ZB + 0.08, dark);                                                                                         // Sockelleiste
    // Fensterrahmen, Sprossen, Fensterbank
    const fr = 0.06;
    box(X1 - X0 + fr * 2, fr, 0.16, (X0 + X1) / 2, Y1 + fr / 2, ZB, white); box(X1 - X0 + fr * 2, fr, 0.16, (X0 + X1) / 2, Y0 - fr / 2, ZB, white);
    box(fr, Y1 - Y0, 0.16, X0 - fr / 2, (Y0 + Y1) / 2, ZB, white); box(fr, Y1 - Y0, 0.16, X1 + fr / 2, (Y0 + Y1) / 2, ZB, white);
    for (const u of [1 / 3, 2 / 3]) box(0.035, Y1 - Y0, 0.05, X0 + (X1 - X0) * u, (Y0 + Y1) / 2, ZB, white);
    box(X1 - X0 + 0.3, 0.035, 0.26, (X0 + X1) / 2, Y0 - fr, ZB + 0.1, white);
    box(0.1, 0.13, 0.1, X0 + 0.5, Y0 + 0.03, ZB + 0.1, M(0xa5512e)); box(0.16, 0.12, 0.12, X0 + 0.5, Y0 + 0.14, ZB + 0.1, M(0x3f7a3c));          // Topfpflanze
    for (const sx of [-1, 1]) { box(4.5, H, 0.12, sx * (W / 2), H / 2, ZB + 2.2, wood).rotation.y = Math.PI / 2; }
    // Pistenplan an der Wand (gezeichnet)
    if (typeof document !== 'undefined') {
        const c = document.createElement('canvas'); c.width = 512; c.height = 320; const k = c.getContext('2d');
        k.fillStyle = '#cfe0ee'; k.fillRect(0, 0, 512, 320);
        k.fillStyle = '#f6f8fb'; k.beginPath(); k.moveTo(0, 320); k.lineTo(0, 210); k.lineTo(90, 120); k.lineTo(150, 170); k.lineTo(250, 50); k.lineTo(330, 150); k.lineTo(400, 95); k.lineTo(512, 220); k.lineTo(512, 320); k.fill();
        k.fillStyle = '#9db7a2'; k.beginPath(); k.moveTo(0, 320); k.lineTo(0, 275); k.quadraticCurveTo(250, 235, 512, 280); k.lineTo(512, 320); k.fill();
        k.lineWidth = 5; k.lineCap = 'round';
        const run = (col, p) => { k.strokeStyle = col; k.beginPath(); k.moveTo(p[0], p[1]); k.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); k.stroke(); };
        run('#2f6fd0', [250, 70, 200, 150, 260, 200, 210, 270]); run('#d03a35', [250, 70, 300, 140, 280, 200, 320, 268]); run('#1b1e24', [400, 110, 380, 170, 420, 210, 400, 270]); run('#2f6fd0', [92, 135, 120, 190, 80, 230, 120, 272]);
        k.lineWidth = 2; k.strokeStyle = '#30343b'; for (const p of [[210, 270, 250, 70], [320, 268, 400, 110], [120, 272, 92, 135]]) { k.beginPath(); k.moveTo(p[0], p[1]); k.lineTo(p[2], p[3]); k.stroke(); }
        k.fillStyle = '#243044'; k.fillRect(0, 0, 512, 34); k.fillStyle = '#eef3f9'; k.font = 'bold 20px sans-serif'; k.fillText('PISTENPLAN', 14, 24);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const pm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 });
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), pm); pl.position.set(-1.25, 1.02, ZB + 0.09); g.add(pl);
        box(1.58, 1.02, 0.03, -1.25, 1.02, ZB + 0.06, dark);
    }
    // Schreibtisch mit Bildschirm, Funkgerät und Becher (links, halb im Bild), Regal mit Ordnern rechts außen
    const dx = -1.55, dz = -0.75;
    box(1.5, 0.045, 0.7, dx, 0.47, dz, dark); for (const a of [-0.68, 0.68]) for (const b of [-0.28, 0.28]) box(0.05, 0.45, 0.05, dx + a, 0.225, dz + b, steel);
    box(0.5, 0.3, 0.03, dx - 0.2, 0.72, dz - 0.15, steel); box(0.06, 0.1, 0.06, dx - 0.2, 0.53, dz - 0.15, steel);
    const scr = new THREE.MeshStandardMaterial({ color: 0x14202c, emissive: 0x3d78a8, emissiveIntensity: 0.9, roughness: 0.4 });
    box(0.46, 0.26, 0.01, dx - 0.2, 0.72, dz - 0.13, scr);
    box(0.16, 0.11, 0.12, dx + 0.42, 0.55, dz - 0.05, steel); box(0.012, 0.2, 0.012, dx + 0.48, 0.7, dz - 0.05, steel);                     // Funkgerät mit Antenne
    box(0.3, 0.012, 0.21, dx + 0.1, 0.5, dz + 0.14, paper); box(0.06, 0.08, 0.06, dx + 0.5, 0.535, dz + 0.2, M(0xc23b2e));
    const sx = 4.3;
    box(1.1, 1.5, 0.3, sx, 0.75, ZB + 0.22, dark);
    const cols = [0xc23b2e, 0x2c507e, 0x3f7a3c, 0xd8a13a, 0x6a6f78];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) box(0.085, 0.3, 0.2, sx - 0.42 + i * 0.105, 0.33 + r * 0.42, ZB + 0.3, M(cols[(i * 3 + r * 2) % 5]));
    return g;
}
