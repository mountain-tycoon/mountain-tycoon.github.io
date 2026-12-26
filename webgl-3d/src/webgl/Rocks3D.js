// ============================================================
// FELSBLÖCKE (Dez. 2026 neu, Wunsch: „die herumliegenden Felsen besser“).
// Vorher verbeulte Kugeln mit Zellmuster (sahen aus wie Fußbälle) und schwarze Nadeln. Jetzt gebrochener Fels: konvexe Körper mit
// echten Bruchflächen, dazu ein abgespaltenes Stück und Trümmer am Fuß – alles EIN Netz je Form, rund 100 Dreiecke (früher bis 320).
// Schnee liegt auf den Flächen, die nach oben zeigen, und am Fuß; die Farbe kommt aus derselben Schneedecke wie das Gelände.
// ============================================================
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { surface } from './Surface3D.js';
import { SOFT_FOG } from './SnowSurface.js';

const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/** Bruchkörper: Punkte auf einem kantigen Klotz, daraus die konvexe Hülle. n = Punkte, box = halbe Maße, taper = oben schmaler */
function hull(rnd, n, box, at, taper = 0.25, yaw = 0) {
    const pts = [], c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < n; i++) {
        const u = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - u * u), d = [r * Math.cos(a), u, r * Math.sin(a)];
        const k = 1 / Math.pow(Math.abs(d[0]) ** 4 + Math.abs(d[1]) ** 4 + Math.abs(d[2]) ** 4, 0.25) * (0.86 + rnd() * 0.2);
        const y = d[1] * k, t = 1 - taper * (y + 1) * 0.5, x = d[0] * k * t * box[0], z = d[2] * k * t * box[2];
        pts.push(new THREE.Vector3(x * c - z * s + at[0], y * box[1] + at[1], x * s + z * c + at[2]));
    }
    return new ConvexGeometry(pts);
}
/** mehrere Körper zu einem Netz; Eckfarbe = Helligkeit (Fuß und Zwischenräume dunkler) */
function join(list) {
    const pos = [], nor = [], col = [];
    list.forEach((g, k) => {
        const p = g.attributes.position.array, n = g.attributes.normal.array, f = 1 - 0.07 * (k % 3);
        for (let i = 0; i < p.length; i += 3) {
            pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
            const v = f * (0.7 + 0.3 * Math.min(1, Math.max(0, p[i + 1] / 0.5 + 0.35))); col.push(v, v, v);
        }
        g.dispose();
    });
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.8);      // Maß für Kamera und Kollision: der Block, nicht die Trümmer
    return o;
}
// Block, Quader, liegende Platte, gespaltener Block, Keil – [halbe Maße, Verjüngung]
const FORMS = [[[0.62, 0.5, 0.52], 0.3], [[0.7, 0.42, 0.48], 0.12], [[0.82, 0.26, 0.6], 0.2], [[0.46, 0.56, 0.6], 0.2], [[0.55, 0.6, 0.45], 0.6]];

/** Fünf Blockformen. Ursprung = Bodenpunkt, y nach oben. `far` = nur der Block mit wenigen Flächen (für die Ferne und grobe Schatten) */
export function rockGeos(far) {
    return FORMS.map(([b, taper], i) => {
        if (far) { const q = rng(0x51f3 + i * 977); return join([hull(q, 9, [b[0] * 1.12, b[1] * 1.1, b[2] * 1.12], [0, b[1] * 0.42, 0], taper, q() * 3)]); }
        const r = rng(0x51f3 + i * 977), y = b[1] * 0.42, out = [hull(r, 26, b, [0, y, 0], taper, r() * 3)];
        const a0 = r() * 6.283;
        // abgespaltenes Stück: lehnt am Block, schmaler Spalt dazwischen
        out.push(hull(r, 12, [b[0] * 0.42, b[1] * 0.62, b[2] * 0.5], [Math.cos(a0) * b[0] * 0.95, y * 0.3, Math.sin(a0) * b[2] * 0.95], 0.3, a0));
        for (let k = 0; k < 3; k++) { const a = a0 + 1.1 + k * 1.25 + r(), d = 0.8 + r() * 0.2, s = 0.12 + r() * 0.12; out.push(hull(r, 8, [s * 1.3, s * 1.5, s], [Math.cos(a) * d * b[0] * 1.25, -s * 0.8, Math.sin(a) * d * b[2] * 1.3], 0.2, a)); }
        return join(out);
    });
}
/** Felszahn: aufragende, leicht geneigte Platten mit Trümmern am Fuß (statt der früheren Nadel) */
export function spireGeo(far) {
    if (far) { const q = rng(0x8c31), g = hull(q, 8, [0.66, 0.9, 0.48], [0, 0.48, 0], 0.5, 0.3); g.rotateZ(0.12); return join([g]); }
    const r = rng(0x8c31), a = hull(r, 18, [0.62, 0.85, 0.44], [0, 0.5, 0], 0.5, 0.3), b = hull(r, 16, [0.44, 0.55, 0.36], [0.5, 0.22, 0.16], 0.45, 0.9), c = hull(r, 11, [0.3, 0.42, 0.26], [-0.45, 0.16, -0.18], 0.5, 2.0);
    a.rotateZ(0.12); return join([a, b, c, hull(r, 7, [0.18, 0.12, 0.15], [0.15, 0.02, 0.62], 0.2), hull(r, 7, [0.14, 0.1, 0.16], [-0.2, 0.02, -0.6], 0.2)]);
}

/** Felsmaterial: Gestein (Surface3D „rock“) + Schnee auf den flachen Seiten. `load` = { value: 0…1 } frischer Schnee aus dem Wetter */
export function rockMaterial(rough, snowU, load) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 });
    if (snowU) {
        mat.onBeforeCompile = (sh) => {
            sh.uniforms.uShade = snowU.uShade; sh.uniforms.uSnowCol = snowU.uSnowCol; sh.uniforms.uSnowLine = snowU.uSnowLine; sh.uniforms.uSnowBand = snowU.uSnowBand; sh.uniforms.uRockLoad = load;
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRkP, vRkN; varying float vRkH;')
                .replace('#include <project_vertex>', `#include <project_vertex>
                { mat4 rkM = modelMatrix;
                #ifdef USE_INSTANCING
                  rkM = modelMatrix * instanceMatrix;
                #endif
                  vRkP = (rkM * vec4(transformed, 1.0)).xyz; vRkN = normalize(mat3(rkM) * objectNormal); vRkH = position.y; }`);
            sh.fragmentShader = sh.fragmentShader
                .replace('#include <common>', `#include <common>
                    uniform vec3 uShade, uSnowCol; uniform float uSnowLine, uSnowBand, uRockLoad; varying vec3 vRkP, vRkN; varying float vRkH; float gRkS = 0.0;
                    float rkH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
                    float rkN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rkH(i), rkH(i + vec2(1.0, 0.0)), f.x), mix(rkH(i + vec2(0.0, 1.0)), rkH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
                .replace('#include <roughnessmap_fragment>', `
                    {   // Schnee: auf den flachen Seiten, in Flecken; am Fuß steckt der Block in der Decke. Unter der Schneegrenze nur bei Neuschnee
                        float sn = rkN(vRkP.xz * 2.3 + vRkP.y) * 0.6 + rkN(vRkP.xz * 7.0 - vRkP.y * 3.0) * 0.4;
                        float cold = smoothstep(uSnowLine - uSnowBand, uSnowLine, vRkP.y), up = normalize(vRkN).y;
                        float th = mix(1.15, 0.62, max(cold, uRockLoad)) - uRockLoad * 0.3 + (sn - 0.5) * 0.5, aa = max(0.05, fwidth(up + sn));
                        gRkS = smoothstep(th - aa, th + aa, up);
                        gRkS = max(gRkS, cold * smoothstep(-0.05, 0.35, up) * (1.0 - smoothstep(0.02, 0.16, vRkH + (sn - 0.5) * 0.24)));
                        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowCol, gRkS);
                    }
                    #include <roughnessmap_fragment>
                    roughnessFactor = mix(roughnessFactor, 0.9, gRkS);`)
                .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(vec3(1.7, 1.65, 1.6), mix(vec3(1.0), uShade, 0.6), gRkS); reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.08, 1.0, 0.93), gRkS);')
                .replace('#include <fog_fragment>', SOFT_FOG);
        };
        mat.customProgramCacheKey = () => 'rock-snow';
    }
    return surface(mat, 'rock');
}
