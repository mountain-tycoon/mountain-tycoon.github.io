// ============================================================
// SPAZIERGÄNGER IN DEN ORTEN (Dez. 2026): Leute gehen die geräumten Wege zwischen Haustür und Platz auf und ab.
//
// Je Ort EIN Instanz-Netz. Die Wege stehen als Stützpunkte in einer kleinen Textur, Ort, Blick, Schritt und Armschwung
// rechnet der Eckpunkt-Shader aus der gemeinsamen Uhr – die Prozessorzeit je Bild ist null. Am Hausende verschwinden sie
// (gehen hinein) und kommen nach einer Weile wieder heraus; nachts ist kaum jemand unterwegs.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dayGlow } from './ValleyParts3D.js';

const COATS = [0xc94f3d, 0x3f7fb5, 0xe0a63a, 0x3f7a55, 0x8b5fbf, 0xe8eef6, 0x24344f, 0x7a2f35, 0x4f8f8a, 0xb7794a], PANTS = [0x1f2937, 0x24344f, 0x3f3f46, 0x4a3b2f], HATS = [0xdc4a3a, 0xf1f4f8, 0x35608a, 0xe0b040, 0x23262b, 0x8a5a2b], SKINS = [0xf1c9a5, 0xe8b98c, 0xd6a276, 0x8d5a3b];
const N = 14;                                         // Stützpunkte je Weg
// Teile: 0 Mantel, 1 Hose, 2 Mütze, 3 Haut · Glied: ±1 Arm, ±2 Bein dieser Seite
const part = (g, k, limb = 0) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = k; a[i * 2 + 1] = limb; } q.setAttribute('aPart', new THREE.BufferAttribute(a, 2)); q.deleteAttribute('uv'); return q; };
const cyl = (a, b, h, n, x, y, z = 0) => new THREE.CylinderGeometry(a, b, h, n, 1, true).translate(x, y, z);
let GEO = null;
const figure = () => GEO || (GEO = mergeGeometries([
    part(cyl(0.095, 0.15, 0.42, 7, 0, 0.5).scale(1, 1, 0.8), 0), part(cyl(0.045, 0.095, 0.06, 7, 0, 0.74).scale(1, 1, 0.8), 0),
    part(cyl(0.052, 0.045, 0.34, 5, -0.06, 0.17), 1, -2), part(cyl(0.052, 0.045, 0.34, 5, 0.06, 0.17), 1, 2),
    part(new THREE.BoxGeometry(0.085, 0.05, 0.16).translate(-0.06, 0.025, 0.025), 1, -2), part(new THREE.BoxGeometry(0.085, 0.05, 0.16).translate(0.06, 0.025, 0.025), 1, 2),
    part(cyl(0.042, 0.034, 0.32, 5, -0.14, 0.54), 0, -1), part(cyl(0.042, 0.034, 0.32, 5, 0.14, 0.54), 0, 1),
    part(new THREE.SphereGeometry(0.075, 7, 5).translate(0, 0.82, 0.004), 3), part(new THREE.SphereGeometry(0.085, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.83, -0.004), 2),
    part(new THREE.IcosahedronGeometry(0.03, 0).translate(0, 0.93, 0), 2)
]));

const uT = { value: 0 }, uDark = { value: 0 };
/** Vertex-Teil für Farb- und Schattenmaterial. iWalk = Weg, Phase, Umläufe je Sekunde, seitlicher Versatz · iBody = Größe, Schritte je Umlauf, Nachtschwärmer 0…1, Haustür ja/nein */
const patch = (mat, tex, key) => {
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uFT = uT; sh.uniforms.uFD = uDark; sh.uniforms.uWay = { value: tex };
        sh.vertexShader = `uniform float uFT, uFD; uniform sampler2D uWay;
            attribute vec2 aPart; attribute vec4 iWalk, iBody; attribute vec3 iPants, iHat, iSkin;
            vec3 fkAt(float s) { float x = clamp(s, 0.0, 1.0) * ${(N - 1).toFixed(1)}, i = min(floor(x), ${(N - 2).toFixed(1)}); int r = int(iWalk.x + 0.5);
                return mix(texelFetch(uWay, ivec2(int(i), r), 0).xyz, texelFetch(uWay, ivec2(int(i) + 1, r), 0).xyz, x - i); }
            vec3 fkP, fkD; float fkK, fkW;                    // Ort, Blick, Größe, Schrittphase
            void fkSet() {
                float u = fract(uFT * iWalk.z + iWalk.y), w = abs(u * 2.0 - 1.0) * 1.2 - 0.1, s = clamp(w, 0.0, 1.0);      // an beiden Enden kurz stehen
                vec3 a = fkAt(s - 0.03), b = fkAt(s + 0.03); fkD = normalize(vec3(b.x - a.x, 0.0, b.z - a.z) + vec3(1e-5, 0.0, 0.0)) * (u < 0.5 ? -1.0 : 1.0);
                fkP = fkAt(s) + vec3(-fkD.z, 0.0, fkD.x) * iWalk.w;
                fkK = iBody.x * step(uFD * 0.9, iBody.z) * (iBody.w > 0.5 ? smoothstep(-0.03, 0.03, w) : 1.0);              // hinein ins Haus
                fkW = (w > 0.0 && w < 1.0) ? sin(s * iBody.y) : 0.0;
            }
            float fkSwing() { float l = abs(aPart.y); return l < 0.5 ? 0.0 : (l < 1.5 ? -0.5 : 0.6) * sign(aPart.y) * fkW; }
            vec3 fkTurn(vec3 v) { return vec3(fkD.z, 0.0, -fkD.x) * v.x + vec3(0.0, v.y, 0.0) + fkD * v.z; }
            ` + sh.vertexShader
            .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
                fkSet(); { float a = fkSwing(), c = cos(a), s = sin(a); objectNormal.yz = mat2(c, s, -s, c) * objectNormal.yz; objectNormal = fkTurn(objectNormal); }`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                fkSet(); { float a = fkSwing(), c = cos(a), s = sin(a), y0 = abs(aPart.y) < 1.5 ? 0.68 : 0.34; transformed.y -= y0; transformed.yz = mat2(c, s, -s, c) * transformed.yz; transformed.y += y0 + abs(fkW) * 0.015; }
                transformed = fkTurn(transformed * fkK) + fkP;`)
            .replace('#include <color_vertex>', `#include <color_vertex>
                #ifdef USE_INSTANCING_COLOR
                    if (aPart.x > 0.5) vColor.xyz = aPart.x < 1.5 ? iPants : aPart.x < 2.5 ? iHat : iSkin;
                #endif`);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
};

/** Uhr und Dunkelheit aller Spaziergänger, einmal je Bild. */
export const folkTime = (t, dark) => { uT.value = t % 4000; uDark.value = Math.min(1, dark); };

/**
 * @param ways [{ p: [[x, y, z] …], door }]  Wege in Weltkoordinaten, `door` = am Anfang steht ein Haus
 * @param rnd  Zufall des Ortes
 */
export function makeFolk(ways, rnd, max = 60) {
    ways = ways.map((w) => { const L = [0]; for (let i = 1; i < w.p.length; i++) L.push(L[i - 1] + Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][2] - w.p[i - 1][2])); return { ...w, L, len: L[L.length - 1] }; }).filter((w) => w.len > 3);
    if (!ways.length) return null;
    const px = new Float32Array(ways.length * N * 4), lo = new THREE.Box3(), v = new THREE.Vector3();
    ways.forEach((w, r) => { for (let i = 0, k = 1; i < N; i++) { const s = w.len * i / (N - 1); while (k < w.p.length - 1 && w.L[k] < s) k++; const f = Math.min(1, Math.max(0, (s - w.L[k - 1]) / Math.max(1e-6, w.L[k] - w.L[k - 1]))), a = w.p[k - 1], b = w.p[k]; v.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); v.toArray(px, (r * N + i) * 4); lo.expandByPoint(v); } });
    const tex = new THREE.DataTexture(px, N, ways.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    // auf langen Wegen mehr Leute; jede dritte Person geht zu zweit, manchmal mit Kind an der Seite
    const list = [], sum = ways.reduce((a, w) => a + w.len, 0), want = Math.min(max, Math.round(sum / 1.7));
    while (list.length < want) {
        let q = rnd() * sum, r = 0; while (r < ways.length - 1 && (q -= ways[r].len) > 0) r++;
        const w = ways[r], spd = 0.62 + rnd() * 0.3, ph = rnd(), rate = spd / (w.len * 2.4), side = 0.2 + rnd() * 0.12, k = 0.95 + rnd() * 0.14, nt = rnd(), one = (o, kk, dp) => list.push({ r, ph: ph + dp, rate, o, k: kk, st: w.len / 0.36 / kk * 3.14159 * 0.5, nt, door: w.door ? 1 : 0 });
        const c = rnd(); if (c < 0.3) { one(side + 0.16, k, 0); one(side - 0.16, 0.95 + rnd() * 0.12, 0.002); } else if (c < 0.42) { one(side + 0.12, k, 0); one(side - 0.14, 0.62 + rnd() * 0.1, 0.001); } else one(side, k, 0);
    }
    const n = list.length, geo = new THREE.BufferGeometry(); for (const k in figure().attributes) geo.setAttribute(k, GEO.attributes[k]);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4), P = new Float32Array(n * 3), H = new Float32Array(n * 3), S = new Float32Array(n * 3), col = new THREE.Color(), pick = (a) => col.set(a[Math.floor(rnd() * a.length)]);
    const m = new THREE.InstancedMesh(geo, dayGlow(patch(new THREE.MeshStandardMaterial({ roughness: 0.85 }), tex, 'folk1'), 0.5), n), id = new THREE.Matrix4();
    list.forEach((q, i) => { m.setMatrixAt(i, id); m.setColorAt(i, pick(COATS)); A.set([q.r, q.ph % 1, q.rate, q.o], i * 4); B.set([q.k, q.st, q.nt, q.door], i * 4); pick(PANTS).toArray(P, i * 3); pick(HATS).toArray(H, i * 3); pick(SKINS).toArray(S, i * 3); });
    for (const [k, a, z] of [['iWalk', A, 4], ['iBody', B, 4], ['iPants', P, 3], ['iHat', H, 3], ['iSkin', S, 3]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, z));
    m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), tex, 'folk1d');
    m.boundingSphere = lo.getBoundingSphere(new THREE.Sphere()); m.boundingSphere.radius += 2; m.castShadow = true; m.receiveShadow = true; m.userData.noLod = true;
    return m;
}
