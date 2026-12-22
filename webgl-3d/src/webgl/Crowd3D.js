// ============================================================
// ZUSCHAUER an Wettkampfstrecken und Anlagen.
//
// Alle Zuschauer eines Platzes sind EIN Instanz-Netz: eine schlichte, aber richtige Figur (Jacke, Hose, Kopf,
// Mütze, Arme) mit eigenen Farben je Person. Wer steht wie: ruhig, mit hochgerissenen Armen oder mit Fähnchen –
// Hüpfen und Winken rechnet der Eckpunkt-Shader, die Prozessorzeit je Bild ist null (nur eine gemeinsame Uhr).
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const COATS = [0xe11d48, 0x2563eb, 0xfacc15, 0x10b981, 0xf97316, 0xf1f5f9, 0x7c3aed, 0x0ea5e9, 0x1f2a44, 0x7f1d1d, 0x14532d, 0x334155];
const PANTS = [0x1f2937, 0x24344f, 0x3f3f46, 0x2b3a55, 0x4a3b2f];
const HATS = [0xdc2626, 0xf8fafc, 0x1d4ed8, 0xfacc15, 0x111827, 0x16a34a, 0xdb2777, 0x3a2517, 0x8a5a2b];
const SKINS = [0xf1c9a5, 0xe8b98c, 0xd6a276, 0x8d5a3b];
const FLAGS = [0xe11d48, 0xfacc15, 0x2563eb, 0x10b981, 0xf8fafc];

// Teile: 0 Jacke, 1 Hose, 2 Mütze, 3 Haut, 4 Fahnentuch, 5 Fahnenstock. `arm` = ±1: hängt an der Schulter dieser Seite.
const part = (geo, k, arm = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = k; a[i * 2 + 1] = arm; }
    g.setAttribute('aPart', new THREE.BufferAttribute(a, 2));
    g.deleteAttribute('uv');
    return g;
};
const SH_X = 0.135, SH_Y = 0.6;                        // Schulter
const figure = () => mergeGeometries([
    part(new THREE.CylinderGeometry(0.1, 0.135, 0.38, 7, 1, true).scale(1, 1, 0.78).translate(0, 0.47, 0), 0),
    part(new THREE.CylinderGeometry(0.045, 0.1, 0.06, 7, 1, true).scale(1, 1, 0.78).translate(0, 0.69, 0), 0),
    part(new THREE.CylinderGeometry(0.05, 0.045, 0.32, 5, 1, true).translate(-0.06, 0.16, 0), 1),
    part(new THREE.CylinderGeometry(0.05, 0.045, 0.32, 5, 1, true).translate(0.06, 0.16, 0), 1),
    part(new THREE.SphereGeometry(0.075, 7, 5).translate(0, 0.775, 0.004), 3),
    part(new THREE.SphereGeometry(0.084, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.785, -0.004), 2),
    part(new THREE.IcosahedronGeometry(0.03, 0).translate(0, 0.885, 0), 2),
    part(new THREE.CylinderGeometry(0.04, 0.032, 0.28, 5, 1, false).translate(-SH_X, SH_Y - 0.13, 0), 0, -1),
    part(new THREE.CylinderGeometry(0.04, 0.032, 0.28, 5, 1, false).translate(SH_X, SH_Y - 0.13, 0), 0, 1),
    part(new THREE.IcosahedronGeometry(0.036, 0).translate(-SH_X, SH_Y - 0.29, 0), 1, -1),
    part(new THREE.IcosahedronGeometry(0.036, 0).translate(SH_X, SH_Y - 0.29, 0), 1, 1),
    part(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 3, 1, true).translate(SH_X, SH_Y - 0.5, 0), 5, 1),
    part(new THREE.BoxGeometry(0.012, 0.17, 0.27).translate(SH_X, SH_Y - 0.64, 0.14), 4, 1)
], false);

const uT = { value: 0 };
/** Gemeinsame Uhr aller Zuschauer – einmal je Bild stellen. */
export const crowdTime = (t) => { uT.value = t % 1000; };

const MAT = new THREE.MeshStandardMaterial({ roughness: 0.85 });
MAT.onBeforeCompile = (sh) => {
    sh.uniforms.uCT = uT;
    sh.vertexShader = `uniform float uCT;
        attribute vec2 aPart; attribute vec3 iPants; attribute vec3 iHat; attribute vec3 iSkin; attribute vec3 iMood;
        // Armwinkel um die Schulter: hängt locker · beide Arme hoch und winken · eine Fahne schwenken
        float cwArm() {
            float ph = uCT * 5.0 + iMood.x;
            if (iMood.y < 0.5) return -0.25 - 0.12 * sin(ph * 0.4);
            if (iMood.y < 1.5) return -2.75 + 0.3 * sin(ph + aPart.y);
            return aPart.y > 0.0 ? -2.7 + 0.38 * sin(ph * 0.8) : -0.35;
        }
        ` + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            if (aPart.y != 0.0) { float a = cwArm(), c = cos(a), s = sin(a); objectNormal.yz = mat2(c, s, -s, c) * objectNormal.yz; }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
            if (aPart.y != 0.0) {
                float a = cwArm(), c = cos(a), s = sin(a);
                if (aPart.x > 3.5 && iMood.y < 1.5) transformed = vec3(${SH_X}, ${SH_Y}, 0.0);      // ohne Fahne
                vec3 q = transformed - vec3(aPart.y * ${SH_X}, ${SH_Y}, 0.0);
                q.yz = mat2(c, s, -s, c) * q.yz;
                transformed = q + vec3(aPart.y * ${SH_X}, ${SH_Y}, 0.0);
            }
            transformed.y += max(0.0, sin(uCT * 5.0 + iMood.x)) * iMood.z;`)
        .replace('#include <color_vertex>', `#include <color_vertex>
            #ifdef USE_INSTANCING_COLOR
                if (aPart.x > 0.5) vColor.xyz = aPart.x < 1.5 ? iPants : aPart.x < 2.5 ? iHat : aPart.x < 3.5 ? iSkin : aPart.x < 4.5 ? iHat : vec3(0.75);
            #endif`);
};
MAT.customProgramCacheKey = () => 'crowd1';

/** Zuschauer an den Plätzen `at` = [[x, y, z, Blickrichtung (Winkel um y)] …]. */
export function makeCrowd(at) {
    const n = Math.max(1, at.length), geo = figure();
    const pants = new Float32Array(n * 3), hat = new Float32Array(n * 3), skin = new Float32Array(n * 3), mood = new Float32Array(n * 3);
    const crowd = new THREE.InstancedMesh(geo, MAT, n);
    const col = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < at.length; i++) {
        const h = (k) => ((i + 11) * 2654435761 >>> (k * 3 + 2)) & 1023;
        const k = 0.94 + (h(1) % 100) / 100 * 0.16, w = k * (0.94 + (h(2) % 100) / 100 * 0.16);
        q.setFromAxisAngle(up, (at[i][3] || 0) + ((h(3) % 100) / 100 - 0.5) * 0.7);
        crowd.setMatrixAt(i, m.compose(p.set(at[i][0], at[i][1], at[i][2]), q, s.set(w, k, w)));
        crowd.setColorAt(i, col.set(COATS[h(4) % COATS.length]));
        const mode = h(5) % 7 === 0 ? 2 : h(5) % 3 === 0 ? 1 : 0;
        col.set(PANTS[h(6) % PANTS.length]).toArray(pants, i * 3);
        col.set(mode === 2 ? FLAGS[h(0) % FLAGS.length] : HATS[h(0) % HATS.length]).toArray(hat, i * 3);
        col.set(SKINS[h(3) % SKINS.length]).toArray(skin, i * 3);
        mood[i * 3] = i * 1.7 % 6.283; mood[i * 3 + 1] = mode; mood[i * 3 + 2] = mode === 1 ? 0.13 : 0.03;
    }
    geo.setAttribute('iPants', new THREE.InstancedBufferAttribute(pants, 3)); geo.setAttribute('iHat', new THREE.InstancedBufferAttribute(hat, 3));
    geo.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3)); geo.setAttribute('iMood', new THREE.InstancedBufferAttribute(mood, 3));
    crowd.count = at.length; crowd.frustumCulled = false;
    return crowd;
}
