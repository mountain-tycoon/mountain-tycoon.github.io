// Die Betriebsleitung als Figur in der Szene: dieselbe Person wie auf dem Funk-Porträt (Haut, Haar, Frisur, Bart und
// Jackenfarbe je Gebiet wie in tools/make-radio-faces.cjs, Rolle „boss"), gebaut aus der Spielfigur – ohne Ski und Stöcke.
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
    return g;
}
