// Atmosphäre: Talnebel (die Schneefahnen kommen aus Puffs3D.js).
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
