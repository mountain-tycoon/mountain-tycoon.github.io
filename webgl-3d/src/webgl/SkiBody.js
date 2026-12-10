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

const FILE = 'figures/skier.glb';
let pending = null;
const load = () => pending || (pending = Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/utils/SkeletonUtils.js')])
    .then(([{ GLTFLoader }, SU]) => new GLTFLoader().loadAsync((import.meta.env.BASE_URL || '/') + FILE).then(gl => ({ scene: gl.scene, clone: SU.clone }))));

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
    load().then(({ scene, clone }) => {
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
        const I = new THREE.Quaternion(), O = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
        hipM.copy(P(bones.thigh_l).add(P(bones.thigh_r)).multiplyScalar(0.5));
        map.set(bones.pelvis, { j: J.torso, c: C(bones.pelvis, hipM, new THREE.Vector3(0, 0.02, 0), I, ONE) });
        for (const leg of J.legs) {
            const [sfx, th] = side('thigh', leg.hip.position.x);
            limb(th, bones['calf' + sfx], leg.hip, J.thigh); limb(bones['calf' + sfx], bones['foot' + sfx], leg.knee, J.shin);
        }
        for (const arm of J.arms) {
            const [sfx, up] = side('upperarm', arm.sh.position.x);
            limb(up, bones['lowerarm' + sfx], arm.sh, J.upper, J.limbW); limb(bones['lowerarm' + sfx], bones['hand' + sfx], arm.elbow, J.fore, J.limbW);
        }
        // Kopf: Mitte des Schädels auf den Ursprung der Kopfgruppe (dort sitzen Helm, Brille und Frisur)
        // – gemessen an den Augen: bei der Formelfigur liegen sie bei (0, 0,005, 0,044) vor dem Ursprung
        let eyes = null; m.traverse((n) => { if (n.isMesh && /low-poly/.test(n.material.name || '')) eyes = n; });
        const hc = P(bones.head).add(new THREE.Vector3(0, 0.07 * S, 0.02 * S));
        if (eyes) { eyes.geometry.computeBoundingBox(); eyes.geometry.boundingBox.getCenter(hc).multiplyScalar(S).sub(new THREE.Vector3(0, 0.005, 0.044).divideScalar(J.headK)); }
        map.set(bones.head, { j: J.head, c: C(bones.head, hc, O, I, new THREE.Vector3(J.headK, J.headK, J.headK)) });
        for (const b of order) b.matrixAutoUpdate = false;

        // Farben des Outfits
        const skin = new THREE.Color(o.skin ?? 0xe2b594), tint = new THREE.Color(skin.r / BASE_SKIN.r, skin.g / BASE_SKIN.g, skin.b / BASE_SKIN.b);
        const COL = { ski_jacket: o.jacket, ski_trim: o.panel, ski_band: o.panel, ski_pants: o.pants };
        m.traverse((n) => {
            if (!n.isMesh) return;
            n.frustumCulled = false; n.castShadow = true;
            const mt = n.material = n.material.clone(), nm = mt.name || '';
            mt.metalness = 0;
            if (COL[nm] !== undefined) { mt.color.set(COL[nm]); mt.roughness = nm === 'ski_pants' ? 0.78 : 0.62; }
            else if (/eyebrow|eyelash/.test(nm)) mt.color.set(o.hair ?? 0x3b2a1e).multiplyScalar(1.4);
            else if (mt.map && !/eye|teeth|low-poly/.test(nm)) { mt.color.copy(tint).multiplyScalar(1.45); mt.emissive.copy(tint).multiplyScalar(0.16); mt.emissiveMap = mt.map; mt.roughness = 0.62; }
            else if (mt.map) { mt.color.setScalar(1.4); mt.emissive.setScalar(0.15); mt.emissiveMap = mt.map; }
        });
        for (const h of hide) h.visible = false;
        for (const arm of J.arms) arm.sh.position.x = Math.sign(arm.sh.position.x) * J.shW;       // Schultern auf Menschenmaß (die Formelfigur ist dort breiter)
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
        ud.bodyModel = m; ud.syncBody();
        if (typeof window !== 'undefined') window.__mtSkierModel = true;
    }).catch((e) => { console.warn('[Figur] Körpermodell fehlt', e); });
}
