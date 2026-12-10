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
const MODELS = { rockies: 'figures/boss_rockies.glb' };
const MODEL_H = 1.8, FIG_H = 0.98;                         // Höhe des Modells in Metern, Höhe der Spielfigur in Einheiten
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
                if (mt && mt.isMeshStandardMaterial) { mt.color.setScalar(1.5); mt.emissive.setScalar(0.2); mt.emissiveMap = mt.map;   // die Bildaufbereitung gibt Texturen dunkler aus als gemalt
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
    const g = makePlayerSkier({ ...base, head: 'headband', headCol: 0x2b2f38, headTrim: 0x2b2f38, eyes: 'none', skin: SKIN[skin], hair: HAIR[hair],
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
