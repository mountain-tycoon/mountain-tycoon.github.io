// Oberflächen ohne Texturdateien: Holz, Putz, Mauerwerk, Dachschindeln, Beton, Asphalt, Baumkronen, Rinde und Fels bekommen ihr Muster je Bildpunkt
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
vec3 sP3 = vec3(0.0);
// Einheitsvektor, der nie ungültig wird: auf hauchdünnen Dreiecken (Äste, Stämme) ist das Kreuzprodukt der Ableitungen null – normalize
// gab dort eine ungültige Zahl, und das Nachleuchten machte daraus ein großes schwarzes Rechteck im Bild (Dez. 2026)
vec3 sUnit(vec3 v) { float l = length(v); return l > 1e-12 ? v / l : vec3(0.0, 1.0, 0.0); }
// ohne Sinus: der verlor bei großen Weltkoordinaten die Genauigkeit und ergab gepunktete Flecken
float sHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Zellmuster: x = Abstand zur Zellgrenze (0 an der Kante), y = Zufallswert der Zelle
vec2 sCells(vec2 p) {
    vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), c = i + o;
        vec2 q = o + vec2(sHash(c), sHash(c + 17.3)) - f; float d = dot(q, q);
        if (d < d1) { d2 = d1; d1 = d; id = sHash(c + 5.1); } else if (d < d2) d2 = d;
    }
    return vec2(sqrt(d2) - sqrt(d1), id);
}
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
    // Stehfalzblech: schmale Falze längs zur Neigung, kaum Tonunterschied je Bahn
    seam: `
        float b = uv.x / 0.34, f = fract(b); float s = smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f), g = sGrain(uv * 40.0);
        tone = (0.93 + 0.12 * sHash(vec2(floor(b), 4.0))) * mix(0.62, 1.0, s) * (0.97 + 0.05 * g); rough = 0.05 * g; return 1.0 - s;`,
    // Beton: fleckig, Schalungsfugen
    concrete: `
        float c = sNoise(uv * 1.6), g = sGrain(uv * 22.0), f = fract(uv.y / 0.62);
        float line = smoothstep(0.0, 0.035, f) * smoothstep(1.0, 0.965, f);
        tone = (0.90 + 0.13 * c + 0.05 * g) * mix(0.8, 1.0, line); rough = 0.04 * g; return line * 0.6 + g * 0.4;`,
    // Asphalt und Schotter: Körnung, helle Steinchen, Flecken
    asphalt: `
        float g = sGrain(uv * 30.0), c = sNoise(uv * 0.7), sp = step(0.93, sHash(floor(uv * 55.0)));
        tone = 0.90 + 0.12 * g + 0.10 * (c - 0.5) + 0.16 * sp * sFine; rough = 0.05 * g; return g;`,
    // Nadeln und Laub: Büschel als helle und dunkle Flecken, dazwischen dunkle Lücken (unabhängig von der Flächenrichtung)
    // (Dez. 2026: statt runder Flecken – die wirkten aus der Nähe wie Tarnmuster – feine Zweige, die vom Stamm nach außen
    //  laufen: die Richtung kommt aus der Neigung der Fläche, quer dazu eng, längs gestreckt; darüber Büschel)
    needles: `
        vec3 nN = sUnit(cross(dFdx(sP3), dFdy(sP3)));
        vec2 rd = nN.xz; float rl = length(rd); rd = rl > 0.05 ? rd / rl : vec2(1.0, 0.0);
        float al = dot(sP3.xz, rd) - sP3.y * 0.6, ac = dot(sP3.xz, vec2(-rd.y, rd.x));
        float tw = sGrain(vec2(ac * 26.0 + al * 3.0, al * 3.4));
        float tuft = sNoise(vec2(ac * 4.5, al * 3.5 + sP3.y * 2.0));
        tone = (0.9 + 0.16 * tuft) * mix(0.8, 1.06, smoothstep(0.3, 0.7, tw));
        rough = 0.0; return tw * 0.7 + tuft * 0.3;`,
    // Rinde: Furchen längs des Stamms
    bark: `
        float f = sGrain(vec2(uv.x * 24.0, uv.y * 2.4)), c = sNoise(uv * vec2(5.0, 1.2));
        tone = (0.68 + 0.5 * f) * (0.9 + 0.2 * c); rough = 0.0; return f;`,
    // Fels: Schichtung, Verwitterungsflecken, wenige lange Risse, Korn (das frühere Zellmuster sah auf Blöcken aus wie ein Fußball)
    rock: `
        float bed = sNoise(vec2(sP3.y * 5.0 + sNoise(sP3.xz * 0.5) * 2.0 + sP3.x * 0.6, 3.0));
        float big = sNoise(uv * 0.8 + 5.0), mid = sNoise(uv * 3.1), g = sGrain(uv * 24.0) * 0.5 + sGrain(uv.yx * 11.0 + sP3.y) * 0.5;
        float j = 1.0 - abs(2.0 * sNoise(uv * vec2(1.5, 0.4) + 3.0) - 1.0);
        float crack = 1.0 - pow(j, 26.0) * 0.8 * smoothstep(0.4, 0.7, big);
        tone = (0.68 + 0.2 * bed + 0.24 * mid) * (0.86 + 0.24 * big) * mix(0.55, 1.0, crack) * (0.92 + 0.16 * g); rough = 0.05 * g;
        return crack * 0.5 + bed * 0.2 + mid * 0.15 + g * 0.15;`,
    // ---- Metall (Bahnen): feuerverzinkt = Zinkblumen, jede Zelle spiegelt etwas anders
    galv: `
        vec2 ce = sCells(uv * 7.0 + sNoise(uv * 3.0) * 0.4); float g = sGrain(uv * 46.0), run = sNoise(vec2(uv.x * 6.0, uv.y * 0.5));
        tone = (0.86 + 0.22 * ce.y) * (0.97 + 0.06 * g) * (0.94 + 0.08 * run);
        rough = 0.22 * (ce.y - 0.5) + 0.04 * g; return ce.y * 0.5 + g * 0.5;`,
    // gebürsteter Edelstahl / Aluminium: feine Striche längs, Glanz wechselt Strich für Strich
    brushed: `
        float s = sGrain(vec2(uv.x * 34.0, uv.y * 0.9)), w = sNoise(vec2(uv.x * 7.0, uv.y * 0.35));
        tone = 0.94 + 0.05 * s + 0.07 * w; rough = 0.10 * (s - 0.5) + 0.10 * (w - 0.5); return s;`,
    // Lack / Pulverbeschichtung: glatt, leichte Orangenhaut, feine Laufspuren von oben
    paint: `
        float c = sNoise(uv * 0.8), run = sNoise(vec2(uv.x * 8.0, uv.y * 0.45)), g = sGrain(uv * 60.0);
        tone = 0.95 + 0.06 * c - 0.07 * smoothstep(0.62, 0.9, run) + 0.02 * g; rough = 0.10 * smoothstep(0.55, 0.9, run) + 0.03 * g; return g;`,
    // Wetterfester Stahl und Kupferpatina: fleckig, Laufspuren, stumpfe und blanke Stellen
    corten: `
        float a = sNoise(uv * 2.0), b = sNoise(uv * 6.5), run = sNoise(vec2(uv.x * 9.0, uv.y * 0.6)), g = sGrain(uv * 38.0);
        tone = 0.70 + 0.36 * a + 0.18 * b - 0.16 * smoothstep(0.5, 0.9, run) + 0.08 * g;
        rough = 0.12 * (b - 0.5) + 0.06 * g; return g * 0.6 + b * 0.4;`,
};
const BUMP = { planks: 0.05, boards: 0.05, plaster: 0.012, stone: 0.06, roof: 0.05, seam: 0.03, concrete: 0.02, asphalt: 0.012, needles: 0.06, bark: 0.06, rock: 0.045, galv: 0.008, brushed: 0.008, paint: 0.0015, corten: 0.02 };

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
                vec3 sN = sUnit(cross(dFdx(vSurfP), dFdy(vSurfP)));
                // Richtung des Musters in FESTEN Stufen (alle 45°): aus der Flächenrichtung selbst gerechnet, verstärkten
                // große Weltkoordinaten deren Rauschen zu gepunkteten Flächen.
                vec2 sA = abs(sN.xz);
                float sU = sA.x > 2.414 * sA.y ? vSurfP.z : sA.y > 2.414 * sA.x ? vSurfP.x
                    : (sN.x * sN.z > 0.0 ? vSurfP.x - vSurfP.z : vSurfP.x + vSurfP.z) * 0.7071;
                vec2 sUV = abs(sN.y) > 0.92 ? vSurfP.xz : vec2(sU, vSurfP.y);
                float sPx = max(length(dFdx(sUV)), length(dFdy(sUV)));
                sFade = 1.0 - smoothstep(0.03, 0.10, sPx);
                sFine = 1.0 - smoothstep(0.006, 0.022, sPx);
                if (sFade > 0.0) {       // in der Ferne wird gar nicht erst gerechnet
                    float sTone = 1.0; sP3 = vSurfP;
                    sH = surfPattern(sUV, sTone, sRough);
                    diffuseColor.rgb *= mix(1.0, sTone, sFade);
                }
            }`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + sRough * sFade, 0.0, 1.0);')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            if (uSurf > 0.5) {
                vec3 sSx = dFdx(-vViewPosition), sSy = dFdy(-vViewPosition);
                vec3 sR1 = cross(sSy, normal), sR2 = cross(normal, sSx); float sDet = dot(sSx, sR1);
                vec3 sG = sign(sDet) * (dFdx(sH) * sR1 + dFdy(sH) * sR2);
                // Neigung begrenzen: an scharfen Kanten kippte die Normale sonst um und ergab dunkle Punkte
                vec3 sB = sG * ${BUMP[kind].toFixed(3)} * sFade; sB *= min(1.0, abs(sDet) * 0.8 / max(length(sB), 1e-6));
                if (abs(sDet) > 1e-12) normal = normalize(abs(sDet) * normal - sB);
            }`);
    };
    const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
    mat.customProgramCacheKey = () => key() + '|surf:' + kind;
    mat.needsUpdate = true;
    return mat;
}
