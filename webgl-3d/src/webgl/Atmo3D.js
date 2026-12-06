// Atmosphäre: Talnebel und Schneefahnen.
//
// TALNEBEL: eine Dunstschicht, die am Talboden am dichtesten ist und nach oben ausdünnt. Sie wird im Nebel-Baustein
// ALLER Materialien mitgerechnet (kein eigener Bilddurchgang): der Baustein `fog_fragment` von three.js wird einmal
// ersetzt, die Höhe des Bildpunkts kommt aus Kamera und Blickraum. Gerechnet wird die Dunstmenge entlang des
// Sehstrahls (geschlossene Formel) – von oben sieht man durch die dünne Schicht hindurch, im Tal entlang verschwindet
// die Ferne im Dunst.
//
// Die Stellwerte stehen in EINEM geteilten Feld (`HAZE.v`: Dichte, Fußhöhe, 1/Schichtdicke, Deckel). three.js kopiert
// die Uniform-Tabellen je Material, ein Float32Array bleibt dabei aber dasselbe – so erreicht ein Wert alle Materialien.
import * as THREE from 'three';

export const HAZE = { v: new Float32Array([0, 0, 0.15, 0.6]) };

const PARS_V = THREE.ShaderChunk.fog_pars_vertex + '\n#ifdef USE_FOG\n\tvarying float vHazeY;\n#endif\n';
const VERT = THREE.ShaderChunk.fog_vertex + /* glsl */`
#ifdef USE_FOG
	vHazeY = cameraPosition.y + dot(viewMatrix[1].xyz, mvPosition.xyz);
#endif
`;
const PARS_F = THREE.ShaderChunk.fog_pars_fragment + /* glsl */`
#ifdef USE_FOG
	uniform vec4 uHaze;
	varying float vHazeY;
	float hazeAmount() {
		if (uHaze.x <= 0.0) return 0.0;
		float a = exp(-max(0.0, cameraPosition.y - uHaze.y) * uHaze.z), b = exp(-max(0.0, vHazeY - uHaze.y) * uHaze.z);
		float t = (vHazeY - cameraPosition.y) * uHaze.z;
		float m = abs(t) > 0.02 ? (a - b) / t : a;
		return uHaze.w * (1.0 - exp(-uHaze.x * vFogDepth * max(0.0, m)));
	}
#endif
`;
/** Dunst auf die fertige Farbe – hinter den gewöhnlichen Nebel gehängt (auch in `SOFT_FOG`). */
export const HAZE_FRAG = /* glsl */`
#ifdef USE_FOG
	gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, hazeAmount());
#endif
`;
THREE.ShaderChunk.fog_pars_vertex = PARS_V;
THREE.ShaderChunk.fog_vertex = VERT;
THREE.ShaderChunk.fog_pars_fragment = PARS_F;
THREE.ShaderChunk.fog_fragment += HAZE_FRAG;
for (const k of Object.keys(THREE.ShaderLib)) {
    const u = THREE.ShaderLib[k].uniforms;
    if (u && u.fogColor) u.uHaze = { value: HAZE.v };
}
/** Für eigene ShaderMaterials mit Nebel: `uniforms.uHaze = hazeUniform()`. */
export const hazeUniform = () => ({ value: HAZE.v });

/**
 * SCHNEEFAHNEN: bei Wind weht vom Gipfel eine Fahne aus Triebschnee. Ein kleiner Vorrat weicher Punkte je Gipfel,
 * die im Lee davonziehen, aufsteigen, größer und blasser werden.
 * @param spots [{ x, y, z }] Gipfelpunkte (Welt)
 */
export function makeSnowPlumes(spots, perSpot = 46) {
    const n = spots.length * perSpot;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.floor(i / perSpot); }
    for (let i = 0; i < n; i++) { const s = spots[Math.floor(i / perSpot)]; pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uT: { value: 0 }, uWind: { value: new THREE.Vector3(1, 0, 0) }, uTint: { value: new THREE.Color(0xffffff) }, uPx: { value: 600 } },
        vertexShader: /* glsl */`
            attribute vec4 aSeed;
            uniform float uT, uPx; uniform vec3 uWind;   // xz Richtung, y Stärke 0…1
            varying float vA;
            void main() {
                float life = fract(aSeed.x + uT * (0.10 + 0.07 * aSeed.y));
                float len = 16.0 + 30.0 * uWind.y;
                vec2 side = vec2(-uWind.z, uWind.x);
                vec3 p = position;
                p.xz += uWind.xz * life * len + side * (aSeed.z - 0.5) * (1.5 + 9.0 * life);
                p.y += 0.4 + life * (2.0 + 5.0 * aSeed.y) + sin(uT * 1.7 + aSeed.x * 40.0) * 0.5 * life;
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                // dicht vor der Kamera ausblenden – sonst steht ein greller Fleck im Bild
                vA = smoothstep(0.0, 0.08, life) * (1.0 - life) * (1.0 - life) * uWind.y * smoothstep(8.0, 34.0, -mv.z);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = min(220.0, uPx * (2.2 + 9.0 * life) / max(1.0, -mv.z));
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uTint; varying float vA;
            void main() {
                float d = length(gl_PointCoord - 0.5) * 2.0;
                float a = (1.0 - smoothstep(0.0, 1.0, d)); a *= a * vA * 0.5;
                if (a < 0.004) discard;
                gl_FragColor = vec4(uTint, a);
            }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 7;
    /** strength 0…1 (Wind, Tageslicht schon eingerechnet), dx/dz Windrichtung, tint Farbe des Lichts */
    pts.userData.update = (t, dx, dz, strength, px) => {
        pts.visible = strength > 0.03;
        mat.uniforms.uT.value = t % 10000; mat.uniforms.uWind.value.set(dx, strength, dz); mat.uniforms.uPx.value = px;
    };
    pts.userData.tint = mat.uniforms.uTint.value;
    return pts;
}
