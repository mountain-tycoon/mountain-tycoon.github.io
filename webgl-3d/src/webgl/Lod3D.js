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
const GPX = [8, 16];          // Gast als einfache Figur unter so vielen Bildpunkten Höhe (30 war zu viel: beim Selbstfahren
                              // standen dann fast nur noch Fernfiguren am Hang)
const G_H = 0.95;             // Höhe einer Gästefigur in Welteinheiten
const STRIDE = 700;           // so viele Kleinteile werden je Bild geprüft
const SCAN_N = 1800;          // so viele Knoten der Szene sieht die Suche je Bild an (am Stück gab das alle 2,5 s einen Ruck)

// Fernfigur: Rumpf und Arme (Teil 0, Jackenfarbe), Beine (1, Hosenfarbe), Kopf (2, Helmfarbe), Ski (3, fest dunkel).
const part = (geo, k, v = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(v), 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1));
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aPart'].includes(name)) g.deleteAttribute(name);
    return g;
};
const figureGeo = () => mergeGeometries([
    part(new THREE.CapsuleGeometry(0.115, 0.15, 2, 7).scale(1.12, 1, 0.92).translate(0, 0.52, 0), 0),
    part(new THREE.CapsuleGeometry(0.04, 0.2, 1, 5).rotateX(-0.5).translate(-0.165, 0.5, 0.05), 0),
    part(new THREE.CapsuleGeometry(0.04, 0.2, 1, 5).rotateX(-0.5).translate(0.165, 0.5, 0.05), 0),
    part(new THREE.BoxGeometry(0.085, 0.36, 0.11).translate(-0.055, 0.2, 0), 1),
    part(new THREE.BoxGeometry(0.085, 0.36, 0.11).translate(0.055, 0.2, 0), 1),
    part(new THREE.SphereGeometry(0.108, 7, 6).translate(0, 0.81, 0), 2),
    part(new THREE.BoxGeometry(0.07, 0.022, 0.95).translate(-0.06, 0.015, 0.05), 3, 0.2),
    part(new THREE.BoxGeometry(0.07, 0.022, 0.95).translate(0.06, 0.015, 0.05), 3, 0.2)
], false);

/** Schar schlichter Figuren in EINEM Netz: Farben je Figur über `setColorAt` (Jacke), `iPants`, `iHead`. */
export function makeFigureSwarm(CAP) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });
    mat.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute float aPart;\nattribute vec3 iPants;\nattribute vec3 iHead;\n' + sh.vertexShader.replace('#include <color_vertex>',
            `#include <color_vertex>
            #ifdef USE_INSTANCING_COLOR
                vColor.xyz = color.rgb * (aPart < 0.5 ? instanceColor.xyz : aPart < 1.5 ? iPants : aPart < 2.5 ? iHead : vec3(1.0));
            #endif`);
    };
    const geo0 = figureGeo();
    const aPants = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3), aHead = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
    aPants.setUsage(THREE.DynamicDrawUsage); aHead.setUsage(THREE.DynamicDrawUsage);
    geo0.setAttribute('iPants', aPants); geo0.setAttribute('iHead', aHead);
    const inst = new THREE.InstancedMesh(geo0, mat, CAP);
    inst.count = 0; inst.frustumCulled = false; inst.castShadow = true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.setColorAt(0, new THREE.Color(0xffffff));
    return { inst, aPants, aHead };
}

export function createLod(scene, camera, { guests }) {
    const st = { load: 0, fix: null, on: true, small: 0, hidden: 0, far: 0, fps: 60 };
    let list = [], at = 0, scanT = 0, ema = 1 / 60, relax = 0;
    const v = new THREE.Vector3(), cp = new THREE.Vector3();
    const CAP = 560;                 // Gäste-Vorrat bis 500 (Scene3D: gCap)
    const { inst, aPants, aHead } = makeFigureSwarm(CAP);
    scene.add(inst);

    // Suche nach Kleinteilen: geht die Szene in Scheiben ab (`SCAN_N` Knoten je Bild) und tauscht die Liste erst am Ende.
    let stack = null, next = null;
    const scanStep = () => {
        if (!stack) { stack = scene.children.slice(); next = []; }
        for (let n = SCAN_N; n > 0 && stack.length; n--) {
            const o = stack.pop();
            if (!o.visible || o.userData.lodFig || o.userData.noLod || o === inst) continue;     // noLod: spielwichtig (Scheiben, Puck)
            if (o.isMesh && o.frustumCulled && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) {
                if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
                const r = o.geometry.boundingSphere.radius; if (r > 1e-4 && r <= R_MAX) next.push(o);
            }
            const ch = o.children; for (let i = 0; i < ch.length; i++) stack.push(ch[i]);
        }
        if (stack.length) return false;
        // was nicht mehr geführt wird, wieder zeigen
        const keep = new Set(next);
        for (const o of list) if (!keep.has(o) && o.layers.mask !== 1) o.layers.set(0);
        list = next; st.small = list.length; stack = next = null;
        let h = 0; for (const o of list) if (o.layers.mask !== 1) h++;
        st.hidden = h;
        if (at >= list.length) at = 0;
        return true;
    };
    const setFigure = (g, far) => {
        g._far = far; g.mesh.userData.lodFig = true;
        g.mesh.traverse(o => { if (o.isMesh) o.layers.set(far ? 1 : 0); });
    };
    const cols = (g) => {
        if (g._lodC) return g._lodC;
        const c = g.mesh.userData.cols || {};
        return (g._lodC = { j: new THREE.Color(c.jacket ?? 0x3b82f6), p: new THREE.Color(c.pants ?? 0x1f2937), h: new THREE.Color(c.helmet ?? 0x374151) });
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
        // Enger Bildwinkel (Zielfernrohr am Schießstand, Teleaufnahme): alles zeigen – reihum wieder eingeblendet hätte es
        // im Visier Sekunden gedauert, und die Biathlon-Scheiben fehlten (Dez. 2026).
        if (!st.on || hold || camera.fov < 30) { if (st.hidden || st.far) showAll(); return; }
        camera.getWorldPosition(cp);
        const focal = (window.innerHeight * 0.5) / Math.tan(camera.fov * Math.PI / 360);
        // ----- Kleinteile (reihum) -----
        scanT -= rawDt;
        if (scanT <= 0 && scanStep()) { scanT = 2.5; for (const g of guests()) if (g._far) setFigure(g, true); }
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
        const dFar = G_H * focal / (st.gpx || (GPX[0] + (GPX[1] - GPX[0]) * L)), dFar2 = dFar * dFar, dNear2 = dFar2 * 0.85 * 0.85;
        let n = 0;
        for (const g of guests()) {
            const m = g.mesh; if (!m) continue;
            const d2 = m.position.distanceToSquared(cp);
            if (g._far) { if (d2 < dNear2) setFigure(g, false); }
            else if (d2 > dFar2) setFigure(g, true);
            // Maßstab 0 (im Fahrzeug versteckt) darf NICHT ins Instanz-Netz: die Normalen werden durch den Maßstab geteilt –
            // das gab ungültige Lichtwerte, die das Glühen zu einer schwarzen Fläche im Bild aufzog.
            if (g._far && m.visible && n < CAP && m.scale.x > 0.05 && m.scale.y > 0.05 && m.scale.z > 0.05) {
                m.updateMatrix();
                const c = cols(g);
                inst.setMatrixAt(n, m.matrix); inst.setColorAt(n, c.j);
                c.p.toArray(aPants.array, n * 3); c.h.toArray(aHead.array, n * 3); n++;
            }
        }
        if (n || inst.count) { inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; aPants.needsUpdate = true; aHead.needsUpdate = true; }
        st.far = n;
    };
    return { step, state: () => st, mesh: inst, set: (o) => Object.assign(st, o) };
}
