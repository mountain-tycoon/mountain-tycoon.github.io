// Oberflächen ohne Texturdateien: Holz, Putz, Mauerwerk, Dachschindeln, Beton und Asphalt bekommen ihr Muster je Bildpunkt
// aus dem Weltpunkt gerechnet (Farbe, Rauheit und eine leichte Prägung der Normalen). Das braucht keine UV-Koordinaten –
// die Modelle bestehen aus verschmolzenen Kisten, deren UVs je Fläche von 0 bis 1 laufen und jedes Bild verzerren würden.
// Das Muster hängt am WELTPUNKT: nur für Dinge verwenden, die stehen (Gebäude, Mauern, Straßen), nicht für Fahrzeuge.
// `SURF.uSurf` schaltet alles ab (kleine Qualitätsstufen); es blendet aus, sobald das Muster
// kleiner als ein Bildpunkt wird (`sPx`), das feine Korn früher als Fugen und Bretter.
export const SURF = { uSurf: { value: 1 } };

const HEAD = /* glsl */`
uniform float uSurf;
varying vec3 vSurfP;
float sFine = 1.0;
float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// feines Korn: verschwindet, sobald es kleiner als ein Bildpunkt wird (sonst flimmert es)
float sGrain(vec2 p) { return mix(0.5, sNoise(p), sFine); }
`;
// Jede Art: Höhe 0…1 als Rückgabe (für die Prägung), `tone` = Faktor auf die Farbe, `rough` = Zuschlag zur Rauheit.
const BODY = {
    // senkrechte Bretter: Fugen, Ton je Brett, Maserung längs
    planks: `
        float b = uv.x / 0.16, id = floor(b), f = fract(b);
        float gap = smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.92, f);
        float grain = sGrain(vec2(uv.x * 42.0, uv.y * 2.6 + id * 7.3));
        tone = (0.84 + 0.30 * sHash(vec2(id, 3.0))) * mix(0.52, 1.0, gap) * (0.92 + 0.16 * grain);
        rough = 0.06 * grain; return gap * 0.8 + grain * 0.2;`,
    // waagerechte Schalung
    boards: `
        float b = uv.y / 0.17, id = floor(b), f = fract(b);
        float gap = smoothstep(0.0, 0.10, f) * smoothstep(1.0, 0.94, f);
        float grain = sGrain(vec2(uv.y * 42.0, uv.x * 2.6 + id * 7.3));
        tone = (0.88 + 0.22 * sHash(vec2(id, 5.0))) * mix(0.55, 1.0, gap) * (0.93 + 0.14 * grain);
        rough = 0.06 * grain; return gap * 0.8 + grain * 0.2;`,
    // Putz: wolkig, feinkörnig
    plaster: `
        float c = sNoise(uv * 1.1) * 0.6 + sNoise(uv * 5.0) * 0.4, g = sGrain(uv * 34.0);
        tone = 0.92 + 0.11 * c + 0.05 * g; rough = 0.05 * g; return g * 0.6 + sGrain(uv * 11.0) * 0.4;`,
    // Mauerwerk im Verband
    stone: `
        float row = floor(uv.y / 0.26), x = uv.x / 0.44 + 0.5 * mod(row, 2.0) + sHash(vec2(row, 1.0)) * 0.3;
        vec2 id = vec2(floor(x), row), f = vec2(fract(x), fract(uv.y / 0.26));
        float m = smoothstep(0.0, 0.07, f.x) * smoothstep(1.0, 0.93, f.x) * smoothstep(0.0, 0.11, f.y) * smoothstep(1.0, 0.89, f.y);
        float g = sGrain(uv * 15.0);
        tone = mix(0.62, 0.80 + 0.36 * sHash(id), m) * (0.94 + 0.12 * g); rough = 0.04 * g; return m * 0.85 + g * 0.15;`,
    // Schindeln: Reihen mit Schattenkante, versetzt
    roof: `
        float row = floor(uv.y / 0.11), x = uv.x / 0.2 + 0.5 * mod(row, 2.0);
        vec2 f = vec2(fract(x), fract(uv.y / 0.11));
        float m = smoothstep(0.0, 0.07, f.x) * smoothstep(1.0, 0.93, f.x);
        tone = (0.86 + 0.24 * sHash(vec2(floor(x), row))) * mix(0.7, 1.0, m) * (0.74 + 0.30 * f.y);
        rough = 0.0; return m * 0.5 + f.y * 0.5;`,
    // Beton: fleckig, Schalungsfugen
    concrete: `
        float c = sNoise(uv * 1.6), g = sGrain(uv * 22.0), f = fract(uv.y / 0.62);
        float line = smoothstep(0.0, 0.035, f) * smoothstep(1.0, 0.965, f);
        tone = (0.90 + 0.13 * c + 0.05 * g) * mix(0.8, 1.0, line); rough = 0.04 * g; return line * 0.6 + g * 0.4;`,
    // Asphalt und Schotter: Körnung, helle Steinchen, Flecken
    asphalt: `
        float g = sGrain(uv * 30.0), c = sNoise(uv * 0.7), sp = step(0.93, sHash(floor(uv * 55.0)));
        tone = 0.90 + 0.12 * g + 0.10 * (c - 0.5) + 0.16 * sp * sFine; rough = 0.05 * g; return g;`,
};
const BUMP = { planks: 0.05, boards: 0.05, plaster: 0.012, stone: 0.06, roof: 0.05, concrete: 0.02, asphalt: 0.012 };

/** Gibt einem MeshStandardMaterial das Muster `kind` (siehe BODY). Liefert das Material zurück. */
export function surface(mat, kind) {
    if (!mat || !BODY[kind] || mat.userData.surface) return mat;
    mat.userData.surface = kind;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        sh.uniforms.uSurf = SURF.uSurf;
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vSurfP;')
            .replace('#include <project_vertex>', `#include <project_vertex>
            { vec4 sW = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              sW = instanceMatrix * sW;
            #endif
              vSurfP = (modelMatrix * sW).xyz; }`);
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', `#include <common>\n${HEAD}
            float surfPattern(vec2 uv, out float tone, out float rough) {${BODY[kind]}
            }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
            float sH = 0.0, sRough = 0.0, sFade = 0.0;
            if (uSurf > 0.5) {
                vec3 sN = normalize(cross(dFdx(vSurfP), dFdy(vSurfP)));
                vec2 sT = vec2(sN.z, -sN.x); float sTl = length(sT);
                vec2 sUV = abs(sN.y) > 0.8 || sTl < 1e-3 ? vSurfP.xz : vec2(dot(vSurfP.xz, sT / sTl), vSurfP.y);
                float sPx = max(length(dFdx(sUV)), length(dFdy(sUV)));
                sFade = 1.0 - smoothstep(0.03, 0.10, sPx);
                sFine = 1.0 - smoothstep(0.006, 0.022, sPx);
                float sTone = 1.0;
                sH = surfPattern(sUV, sTone, sRough);
                diffuseColor.rgb *= mix(1.0, sTone, sFade);
            }`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + sRough * sFade, 0.0, 1.0);')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            if (uSurf > 0.5) {
                vec3 sSx = dFdx(-vViewPosition), sSy = dFdy(-vViewPosition);
                vec3 sR1 = cross(sSy, normal), sR2 = cross(normal, sSx); float sDet = dot(sSx, sR1);
                vec3 sG = sign(sDet) * (dFdx(sH) * sR1 + dFdy(sH) * sR2);
                normal = normalize(abs(sDet) * normal - sG * ${BUMP[kind].toFixed(3)} * sFade);
            }`);
    };
    const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
    mat.customProgramCacheKey = () => key() + '|surf:' + kind;
    mat.needsUpdate = true;
    return mat;
}
