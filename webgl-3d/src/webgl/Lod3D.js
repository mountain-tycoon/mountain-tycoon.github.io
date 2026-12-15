// Lastausgleich (Dez. 2026): hält die Zahl der Zeichenaufrufe im Zaum, wenn viel gebaut und viel los ist.
// Drei Bausteine, alle ohne Stufenwechsel (nichts wird neu angelegt, nichts stockt):
//  1. Kleinteile, die im Bild kleiner als ein paar Bildpunkte sind (Sesselgehänge, Geländer, Schilder …), werden
//     ausgelassen – über die Ebenen (`layers`) des Netzes, `visible` bleibt der Spiellogik.
//  2. Ferne Gäste erscheinen als schlichte Figur in EINEM gemeinsamen Netz (Instanzen) statt mit sieben Netzen je Gast.
//  3. Ein Regler (`load` 0…1) verschiebt beide Grenzen nach der gemessenen Bildrate: wird es eng, wird früher vereinfacht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const R_MAX = 2.6;            // nur Netze bis zu dieser Größe (Kugelradius, Modellmaß) kommen als Kleinteil in Frage
const PX = [2.2, 7];          // Kleinteil weg unter so vielen Bildpunkten Durchmesser (entspannt … unter Last)
const GPX = [11, 30];         // Gast als einfache Figur unter so vielen Bildpunkten Höhe
const G_H = 0.95;             // Höhe einer Gästefigur in Welteinheiten
const STRIDE = 700;           // so viele Kleinteile werden je Bild geprüft

const tint = (geo, v) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(v);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    return g;
};
const figureGeo = () => mergeGeometries([
    tint(new THREE.CapsuleGeometry(0.105, 0.13, 2, 6).scale(1.1, 1, 0.9).translate(0, 0.5, 0), 1),          // Jacke: Farbe der Instanz
    tint(new THREE.BoxGeometry(0.17, 0.34, 0.11).translate(0, 0.2, 0), 0.42),                                  // Hose
    tint(new THREE.SphereGeometry(0.1, 6, 5).translate(0, 0.78, 0), 0.75),                                     // Kopf mit Helm
    tint(new THREE.BoxGeometry(0.2, 0.025, 0.95).translate(0, 0.02, 0.05), 0.3)                                // Ski
], false);

export function createLod(scene, camera, { guests }) {
    const st = { load: 0, fix: null, on: true, small: 0, hidden: 0, far: 0, fps: 60 };
    let list = [], at = 0, scanT = 0, ema = 1 / 60, relax = 0;
    const v = new THREE.Vector3(), cp = new THREE.Vector3(), col = new THREE.Color();
    const CAP = 400;
    const inst = new THREE.InstancedMesh(figureGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), CAP);
    inst.count = 0; inst.frustumCulled = false; inst.castShadow = true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.setColorAt(0, col.set(0xffffff));
    scene.add(inst);

    const scan = () => {
        const next = [];
        const walk = (o) => {
            if (!o.visible || o.userData.lodFig || o === inst) return;
            if (o.isMesh && o.frustumCulled && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) {
                if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
                const r = o.geometry.boundingSphere.radius; if (r > 1e-4 && r <= R_MAX) next.push(o);
            }
            for (const c of o.children) walk(c);
        };
        for (const r of scene.children) walk(r);
        // was nicht mehr geführt wird, wieder zeigen
        const keep = new Set(next);
        for (const o of list) if (!keep.has(o) && o.layers.mask !== 1) o.layers.set(0);
        list = next; st.small = list.length;
        if (at >= list.length) at = 0;
    };
    const setFigure = (g, far) => {
        g._far = far; g.mesh.userData.lodFig = true;
        g.mesh.traverse(o => { if (o.isMesh) o.layers.set(far ? 1 : 0); });
    };
    const jacket = (g) => {
        if (g._jc) return g._jc;
        let c = 0x3b82f6;
        const t = g.mesh.userData.torso;
        if (t) t.traverse(o => { const a = o.isMesh && o.geometry.attributes.color; if (a && c === 0x3b82f6) c = new THREE.Color(a.getX(0), a.getY(0), a.getZ(0)).getHex(); });
        return (g._jc = new THREE.Color(c));
    };
    const showAll = () => {
        for (const o of list) o.layers.set(0);
        for (const g of guests()) if (g._far) setFigure(g, false);
        inst.count = 0; st.hidden = 0; st.far = 0;
    };

    /** Je Bild: `rawDt` = echte Zeit seit dem letzten Bild, `hold` = nichts vereinfachen (Kamerafahrt, Nahaufnahme). */
    const step = (rawDt, hold) => {
        // ----- Regler -----
        if (rawDt > 0 && rawDt < 0.4) ema += (rawDt - ema) * Math.min(1, rawDt * 1.5);
        const fps = 1 / ema; st.fps = fps;
        if (fps < 48) { st.load = Math.min(1, st.load + rawDt * (fps < 34 ? 0.5 : 0.22)); relax = 0; }
        else if (fps > 56.5) { relax += rawDt; if (relax > 6) st.load = Math.max(0, st.load - rawDt * 0.03); }      // nur langsam zurück, sonst pendelt es
        else relax = 0;
        const L = st.fix != null ? st.fix : st.load;
        if (!st.on || hold) { if (st.hidden || st.far) showAll(); return; }
        camera.getWorldPosition(cp);
        const focal = (window.innerHeight * 0.5) / Math.tan(camera.fov * Math.PI / 360);
        // ----- Kleinteile (reihum) -----
        scanT -= rawDt;
        if (scanT <= 0) { scanT = 2.5; scan(); for (const g of guests()) if (g._far) setFigure(g, true); }
        const k = (PX[0] + (PX[1] - PX[0]) * L) / (2 * focal), k2 = k * k, kOn2 = k2 / (1.18 * 1.18);
        for (let i = Math.min(STRIDE, list.length); i > 0; i--) {
            if (at >= list.length) at = 0;
            const o = list[at++], bs = o.geometry.boundingSphere, e = o.matrixWorld.elements;
            v.copy(bs.center).applyMatrix4(o.matrixWorld);
            const s2 = Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
            const q = bs.radius * bs.radius * s2 / Math.max(1e-6, v.distanceToSquared(cp));       // (Radius / Abstand)²
            if (o.layers.mask === 1) { if (q < k2) { o.layers.set(1); st.hidden++; } }
            else if (q > kOn2) { o.layers.set(0); st.hidden--; }
        }
        // ----- Gäste -----
        const dFar = G_H * focal / (GPX[0] + (GPX[1] - GPX[0]) * L), dFar2 = dFar * dFar, dNear2 = dFar2 * 0.85 * 0.85;
        let n = 0;
        for (const g of guests()) {
            const m = g.mesh; if (!m) continue;
            const d2 = m.position.distanceToSquared(cp);
            if (g._far) { if (d2 < dNear2) setFigure(g, false); }
            else if (d2 > dFar2) setFigure(g, true);
            if (g._far && m.visible && n < CAP) {
                m.updateMatrix();
                inst.setMatrixAt(n, m.matrix); inst.setColorAt(n, jacket(g)); n++;
            }
        }
        if (n || inst.count) { inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; }
        st.far = n;
    };
    return { step, state: () => st, mesh: inst, set: (o) => Object.assign(st, o) };
}
