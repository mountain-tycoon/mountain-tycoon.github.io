// Schneedecke als Material – für das Spielfeld UND das Umland dahinter.
//
// Früher wurde Schnee als Farbe in die Eckpunkte des Geländes gemalt: eine glatte, einfarbige
// Fläche, deren Schneegrenze dem Raster folgte. Jetzt entscheidet das Material für jeden
// Bildpunkt selbst, ob dort Schnee liegt und wie er aussieht:
//   - Schneegrenze: fleckig aufgelöst; Sonnenhänge apern früher aus, Schattenhänge halten ihn
//   - Steilflanken: der Schnee rutscht ab, gebänderter Fels schaut heraus (Neuschnee überzuckert ihn)
//   - Schatten auf Schnee sind blau (Himmelslicht), die Sonnenseite bleibt warm-weiß
//   - Oberfläche: Windrippen und Körnung in der Nähe, einzelne Kristalle glitzern in der Sonne
//   - unter Bäumen liegt der Schnee dünner und dunkler
// Die Eckfarbe des Geländes ist nur noch der UNTERGRUND (Wiese, Waldboden, Fels, Asphalt).
//
// Eckpunkt-Daten, die das Material erwartet:
//   color   Untergrund ohne Schnee
//   aSnow   liegender Neu-/Kunstschnee 0..1 (Spielfeld; das Umland rechnet ihn aus uFresh)
//   aMark   x: Anlagen-Einfärbung (0..1 eisig, ab 2 blaue Kantenlinie) · y: Kronendach 0..1
import { HAZE_FRAG } from './Atmo3D.js';
import * as THREE from 'three';

export const FRESH_BINS = 24;

/** Gemeinsame Stellgrößen für alle Schneeflächen einer Szene (einmal anlegen, überall einhängen). */
export function createSnowUniforms() {
    return {
        uSnowLine: { value: 0 },                                   // Welt-Y, ab der Naturschnee geschlossen liegt
        uSnowBand: { value: 1 },                                   // Höhe des Übergangs darunter (Welt)
        uFreshLoad: { value: 0 },                                  // frischer Schneefall 0..1 (überzuckert Fels)
        uSunDirW: { value: new THREE.Vector3(-0.4, 0.8, 0.4) },    // Richtung zur Sonne
        uSunCol: { value: new THREE.Color(1, 1, 1) },
        uShade: { value: new THREE.Color(0.78, 0.89, 1.10) },      // Tönung des Himmelslichts auf Schnee
        uRockCol: { value: new THREE.Color(0.42, 0.44, 0.48) },
        uSnowCol: { value: new THREE.Color(0.93, 0.95, 0.985) },
        uHorizon: { value: new THREE.Color(0.86, 0.91, 0.95) },    // Farbe des Himmels am Horizont
        uRim: { value: new THREE.Vector2(1e8, 2e8) },              // Randdunst: von/bis Abstand zur Kartenmitte
        uFresh: { value: new Float32Array(FRESH_BINS) },           // Neuschnee je Höhenstufe (Umland)
        uFreshTop: { value: 1 },                                   // Welt-Y der obersten Stufe
        uDetail: { value: 1 },                                     // Feinstruktur 0..1 (Qualitätsstufe)
        uTime: { value: 0 },
        uPowder: { value: 0 },                                     // lockerer Neuschnee 0..1: Kissen, Samtglanz, dichtes Glitzern
        uAlpen: { value: new THREE.Color(0, 0, 0) },               // Alpenglühen: Farbe × Stärke (abends, auf den hohen Flächen)
        uMelt: { value: 0 },                                       // Tauwetter 0…1: Sulz/Firn – nasser Glanz, Schmelzmulden, etwas grauer
        uSpin: { value: new THREE.Vector4(1, 0, 0, 0) },           // Schneetreiben: Windrichtung x/z, Stärke 0…1, zurückgelegter Weg
        uCrag: { value: 0 },                                       // Felsrippen und Kanten in steilem Gelände (0…1, je Gebiet: CRAGS in Scene3D.js)
        uAlpenH: { value: new THREE.Vector2(1e8, 2e8) }            // Welt-Y: von … bis voll
    };
}

const VERT_DECL = /* glsl */`
    attribute float aSnow;
    attribute vec2 aMark;
    varying float vSnowA;
    varying vec2 vMark;
    varying vec3 vSnowPos;
    varying vec3 vSnowN;
`;
const VERT_MAIN = /* glsl */`
    vSnowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vSnowN = normalize(mat3(modelMatrix) * objectNormal);
    vSnowA = aSnow; vMark = aMark;
`;

// Rauschen ohne Sinus: bleibt auch bei großen Koordinaten und auf Handys stabil
const NOISE_GLSL = /* glsl */`
    float snHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
    }
    float snNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(snHash(i), snHash(i + vec2(1.0, 0.0)), f.x), mix(snHash(i + vec2(0.0, 1.0)), snHash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
`;

const FRAG_DECL = /* glsl */`
    uniform float uSnowLine, uSnowBand, uFreshLoad, uDetail, uTime, uPowder, uMelt, uCrag;
    uniform vec3 uSunDirW, uSunCol, uShade, uRockCol, uSnowCol, uHorizon, uAlpen;
    uniform vec2 uRim, uAlpenH;
    #ifdef SNOW_BINS
    uniform float uFresh[${FRESH_BINS}];
    uniform float uFreshTop;
    #endif
    varying float vSnowA;
    varying vec2 vMark;
    varying vec3 vSnowPos;
    varying vec3 vSnowN;
    float gSnowCover = 0.0;      // Schneedecke an diesem Bildpunkt
    float gSnowNear = 0.0;       // 1 nah an der Kamera .. 0 fern (Feinstruktur blendet aus)
    vec3 gCrust = vec3(0.0);     // Harschplatten: xy Richtung zur Schollenmitte, z Kante – für die Normale
    float gHum = 0.5;            // Schneebuckel: Höhe 0…1 an diesem Bildpunkt (Mulden dunkler, Normale gekippt)
    float gFar = 0.0;            // mittlere Entfernung: große, flache Wellen der Decke sichtbar
    float gHigh = 0.0;           // ausgesetzte Höhenlage (Windgangeln)
    float gIce = 0.0;            // Vereisung am Fels in der Höhe (glasig, glänzt)
    float gRockH = 0.0;          // Felsrelief aus der Nähe (für die Prägung in FRAG_NORMAL)
    #ifdef SNOW_RANGES
    uniform sampler2D uRelief;
    uniform vec3 uReliefM;       // halbe Kantenlänge der Textur, halbe Kantenlänge des Spielfelds, Beginn hinter der Kante
    float gRel = 0.0;            // 1 = die Normale kommt aus der Textur
    #endif
    vec3 gNw = vec3(0.0, 1.0, 0.0);
    vec2 gCrag = vec2(0.0);      // Felsrippen: Kippung der Normalen (Welt xz)
    float gRockK = 0.0;          // wie stark: nur nah, nur auf schneefreiem Fels

    ${NOISE_GLSL}
    float snFbm(vec2 p) { return snNoise(p) * 0.58 + snNoise(p * 2.13 + 7.1) * 0.28 + snNoise(p * 4.7 - 3.3) * 0.14; }
    // Fels aus der Nähe (p = quer in der Wand, Höhe): x = Relief, y = Risse. Wie echter geschichteter Fels: senkrechte Klüfte und
    // waagrechte Schichtfugen als lange Linien (Kammrauschen, stark gestreckt), nur stellenweise; dazu Felsbänke als kleine Stufen.
    // (Kammrauschen in beide Richtungen gleich ergab wurmartige Linien wie getrockneter Schlamm – nicht wieder so.)
    // Grate und Rippen in steilem Gelände: Kammrauschen in zwei Größen, schräg verzogen (keine runden Buckel, sondern Kanten)
    float snCragH(vec2 p) {
        vec2 q = p + vec2(snNoise(p * 0.05), snNoise(p * 0.05 + 9.0)) * 9.0;
        float a = 1.0 - abs(2.0 * snNoise(q * 0.085) - 1.0), b = 1.0 - abs(2.0 * snNoise(q * 0.23 + 5.0) - 1.0);
        return a * a * 4.6 + b * b * a * 1.9;
    }
    vec2 snRock(vec2 p) {
        float a = snNoise(p * 0.35);
        float jv = 1.0 - abs(2.0 * snNoise(vec2(p.x * 0.7, p.y * 0.12) + 3.0) - 1.0);
        float bh = 1.0 - abs(2.0 * snNoise(vec2(p.x * 0.08, p.y * 0.9) + 11.0) - 1.0);
        float m = smoothstep(0.35, 0.7, snNoise(p * 0.22 + 7.0));
        float crack = (pow(jv, 26.0) * 0.6 + pow(bh, 22.0) * 0.7) * (0.25 + 0.75 * m);
        float led = fract(p.y * 0.45 + snNoise(p * 0.3) * 0.8);
        // Stufe ohne Sprung (ein harter Sprung gab an der Kante punktierte Linien in der Prägung)
        return vec2(a * 0.45 + smoothstep(0.0, 0.3, led) * smoothstep(1.0, 0.8, led) * 0.3 + snNoise(p * 1.7) * 0.15, crack);
    }
    // Schneebuckel: weiche Hügelchen von gut einem bis drei Metern, wie zugeschneite Steine, Latschen und Verwehungen
    float snHum(vec2 q) { return snNoise(q * 0.5) * 0.55 + snNoise(q * 1.25 + 9.0) * 0.3 + snNoise(q * 0.18 - 4.0) * 0.15; }
    // Harschplatten: der Wind presst die Oberfläche zu unregelmäßigen Schollen mit feinen Kanten (Zellmuster).
    // Liefert xy = Richtung zur Mitte der Scholle, z = Abstand zur Kante (0 an der Kante).
    vec3 snCrust(vec2 p) {
        vec2 ip = floor(p), fp = fract(p);
        float d1 = 9.0, d2 = 9.0; vec2 to = vec2(0.0);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = g + vec2(snHash(ip + g), snHash(ip + g + 31.7)) - fp;
            float d = dot(o, o);
            if (d < d1) { d2 = d1; d1 = d; to = o; } else if (d < d2) d2 = d;
        }
        return vec3(to, sqrt(d2) - sqrt(d1));
    }
    // Windrippen: quer zum Wind eng, längs gestreckt – dazu feine Körnung
    float snRelief(vec2 q) {
        // die Rippen laufen nicht schnurgerade: ein weites Rauschfeld verbiegt sie
        vec2 b = q + vec2(snNoise(q * 0.07 + 2.0), snNoise(q * 0.07 - 5.0)) * 5.0;
        vec2 w = vec2(dot(b, vec2(0.83, 0.55)), dot(b, vec2(-0.55, 0.83)));
        return snNoise(vec2(w.x * 0.30, w.y * 1.05)) * 0.46 + snNoise(q * 1.9 + 3.0) * 0.32 + snNoise(q * 5.1) * 0.22;
    }
`;

// Nach <color_fragment>: diffuseColor.rgb enthält hier die Eckfarbe = Untergrund
const FRAG_COLOR = /* glsl */`
    {
        vec3 Nw = normalize(vSnowN);
        vec2 xz = vSnowPos.xz;
        float camDist = length(cameraPosition - vSnowPos);
        float hollow = 0.0;                              // ferne Ketten: Mulden (+) und Grate (−)
        #ifdef SNOW_RANGES
        {
            vec4 rt = texture2D(uRelief, xz / (2.0 * uReliefM.x) + 0.5);
            vec2 rg = rt.xy * 2.0 - 1.0;
            gRel = smoothstep(uReliefM.z, uReliefM.z + 60.0, max(abs(xz.x), abs(xz.y)) - uReliefM.y);
            Nw = normalize(mix(Nw, vec3(rg.x, sqrt(max(0.02, 1.0 - dot(rg, rg))), rg.y), gRel));
            hollow = (0.5 - rt.z) * 2.0 * gRel;
        }
        #endif
        // Felsrippen (Dez. 2026, Wunsch: „paar mehr Kanten und Felsen, je nach Level“): nur Optik – die Normale wird in steilem Gelände
        // entlang eines Kammrauschens gekippt; die Decke reißt an den steilen Seiten auf, die Kanten werfen Licht und Schatten. Stärke = uCrag.
        float cragM = uCrag * uDetail * smoothstep(0.07, 0.17, 1.0 - Nw.y) * (0.45 + 0.55 * smoothstep(uAlpenH.x * 0.6, uAlpenH.y, vSnowPos.y)) * (1.0 - smoothstep(420.0, 1000.0, camDist));
        #ifdef SNOW_RANGES
        cragM *= 1.0 - gRel;
        #endif
        if (cragM > 0.02) {
            float ce = 0.35 + camDist * 0.0022;            // weiter weg gröber abtasten, sonst flimmert es
            float c0 = snCragH(xz);
            gCrag = vec2(c0 - snCragH(xz + vec2(ce, 0.0)), c0 - snCragH(xz + vec2(0.0, ce))) / ce * cragM;
            // was quer zum Hang läuft (Stufen wie Wellen im Sand), nur schwach – Rippen laufen die Falllinie hinunter
            vec2 dn = Nw.xz / max(length(Nw.xz), 1e-4);
            gCrag = (gCrag - dn * dot(gCrag, dn) * 0.72) * 1.25;
            gCrag *= min(1.0, 0.75 / max(length(gCrag), 1e-4));
            Nw = normalize(Nw + vec3(gCrag.x, 0.0, gCrag.y) * 0.62);
        }
        gNw = Nw;
        gSnowNear = (1.0 - smoothstep(70.0, 260.0, camDist)) * uDetail;
        float n1 = snFbm(xz * 0.021);                    // große Flecken
        float n2 = snNoise(xz * 0.17 + 11.0);            // mittlere
        float n3 = snNoise(xz * 0.9 + 5.0);              // feine
        float steep = 1.0 - Nw.y;                        // 0 eben .. 1 senkrecht

        // ---- Wo liegt Schnee? ----
        // Naturschnee oberhalb der Schneegrenze. Die Grenze löst sich fleckig auf; Hänge, die
        // zur Sonne geneigt sind, apern früher aus, Schattenhänge halten den Schnee länger.
        vec2 sunH = normalize(uSunDirW.xz + vec2(1e-4));
        float aspect = dot(Nw.xz, sunH);
        float line = uSnowLine + ((n1 - 0.5) * 1.3 + (n2 - 0.5) * 0.5 + aspect * 1.6) * uSnowBand;
        float nat = smoothstep(line - uSnowBand, line, vSnowPos.y);
        // Neuschnee und Kunstschnee: bleibt auch unterhalb der Grenze liegen, bis er wegtaut
        #ifdef SNOW_BINS
            float ft = clamp(vSnowPos.y / uFreshTop, 0.0, 1.0) * ${(FRESH_BINS - 1).toFixed(1)};
            int fi = int(floor(ft));
            float fresh = mix(uFresh[fi], uFresh[min(fi + 1, ${FRESH_BINS - 1})], fract(ft));
        #else
            float fresh = vSnowA;
        #endif
        float fr = clamp(fresh + (n2 - 0.5) * 0.45 * (1.0 - abs(2.0 * fresh - 1.0)), 0.0, 1.0);
        float cover = max(nat, fr * fr * (3.0 - 2.0 * fr));

        // Steilflanken: der Schnee rutscht ab, Fels schaut heraus. Frischer Schneefall überzuckert ihn.
        // Felswände sind längs der Falllinie gestreift: Rinnen (dunkel, feucht) und Rippen. In den Rinnen hält sich
        // Schnee – die Decke läuft deshalb in Zungen in den Fels hinein statt an einer glatten Kante zu enden.
        // (zwei feste Blickrichtungen, nach der Hangrichtung gemischt – an der Normalen selbst ausgerichtet verzog
        //  sich das Muster auf gewölbten Flächen zu Wirbeln)
        float wx = Nw.x * Nw.x / max(1e-4, Nw.x * Nw.x + Nw.z * Nw.z);
        float hy = vSnowPos.y;
        // (längs etwas kürzer als früher: die langen Bahnen sahen verwischt aus)
        float sA = snNoise(vec2(xz.y * 0.9 + n1 * 2.0, hy * 0.18)) * 0.5 + snNoise(vec2(xz.y * 2.9, hy * 0.42 + 3.0)) * 0.3 + snNoise(vec2(xz.y * 7.0, hy * 1.1)) * 0.2;
        float sB = snNoise(vec2(xz.x * 0.9 + n1 * 2.0, hy * 0.18 + 9.0)) * 0.5 + snNoise(vec2(xz.x * 2.9, hy * 0.42 + 5.0)) * 0.3 + snNoise(vec2(xz.x * 7.0, hy * 1.1 + 2.0)) * 0.2;
        float streak = smoothstep(0.25, 0.75, mix(sB, sA, wx));
        #ifdef SNOW_RANGES
        // Weit weg sind die feinen Streifen kleiner als ein Bildpunkt (sie flimmern und mitteln sich weg): dort große Rinnen und Rippen
        float farRock = smoothstep(160.0, 480.0, camDist);
        if (farRock > 0.0) {
            float big = mix(snNoise(vec2(xz.x * 0.11, hy * 0.035 + 9.0)) * 0.6 + snNoise(vec2(xz.x * 0.27, hy * 0.08)) * 0.4, snNoise(vec2(xz.y * 0.11, hy * 0.035)) * 0.6 + snNoise(vec2(xz.y * 0.27, hy * 0.08 + 4.0)) * 0.4, wx);
            streak = mix(streak, smoothstep(0.28, 0.72, big - hollow * 0.2), farRock);
        }
        #endif
        float rockN = (n2 - 0.5) * 0.10 + (n3 - 0.5) * 0.07 * gSnowNear + (streak - 0.5) * 0.11;
        // Scharfe, fleckige Grenze statt weichem Verlauf (Dez. 2026): dünner Schnee auf Fels liegt in Flecken mit klarer Kante –
        // weich überblendet sah es aus wie verwischter Schmutz. Feines Rauschen entscheidet in der Übergangszone, die Kante ist
        // nur so weich, wie es gegen Treppenstufen nötig ist (fwidth); in der Ferne wird sie dadurch von selbst weicher.
        float spot = (n3 - 0.5) * 0.10 + (snNoise(xz * 3.7 + 1.3) - 0.5) * 0.06 * gSnowNear;
        float rf = steep + rockN + spot * 0.6;
        float rw = max(0.02, fwidth(rf) * 1.3);
        float rockFace = smoothstep(0.23 - rw, 0.23 + rw, rf);
        float hv = steep + rockN + spot - uFreshLoad * 0.045;
        float hw = max(0.016, fwidth(hv) * 1.3);
        float hold = 1.0 - smoothstep(0.285 - hw, 0.285 + hw, hv);     // (0,235 ließ an mäßig steilen Hängen zu viel Fels sehen – wirkte wie Altschnee)
        cover *= hold;
        // Unter dem Kronendach liegt weniger Schnee. Werte über 1 heißen „Wald aus der Ferne":
        // dort stehen nur einzelne Bäume, die Kronen werden in den Boden gezeichnet.
        float canopy = min(vMark.y, 1.0);
        float farWood = clamp(vMark.y - 1.0, 0.0, 1.0);
        #ifdef SNOW_RANGES
        if (farWood > 0.001) {
            // klar begrenzte Waldstücke statt verwaschener Flecken: Rauschen entscheidet am Rand, die Kante ist so weich wie nötig
            float fwv = farWood + (n2 - 0.5) * 0.5 + (snNoise(xz * 0.06 + 3.0) - 0.5) * 0.6;
            float fww = max(0.05, fwidth(fwv));
            farWood = min(1.0, farWood * 2.5) * smoothstep(0.42 - fww, 0.42 + fww, fwv);
            farWood *= 0.2 + 0.8 * smoothstep(70.0, 260.0, camDist);        // aus der Nähe (Flug am Rand) kein grüner Teppich zwischen den Bäumen
        }
        #endif
        cover *= 1.0 - canopy * 0.30 * (0.4 + 0.6 * n3);
        cover *= 1.0 - farWood * (0.50 + 0.25 * n2);

        // ---- Untergrund ----
        // Fels: gebändert (Schichten folgen der Höhe), fleckig, in Rinnen dunkler
        float strata = snNoise(vec2(vSnowPos.y * 0.62 + n1 * 3.0, dot(xz, vec2(0.045, 0.03))));
        #ifdef SNOW_RANGES
        // aus der Ferne sind die feinen Schichten kleiner als ein Bildpunkt (waagrechte Flimmerstreifen) – dort nur dicke Bänke
        strata = mix(strata, snNoise(vec2(hy * 0.055 + n1 * 1.5, dot(xz, vec2(0.012, 0.009)))), smoothstep(90.0, 260.0, camDist));
        #endif
        vec3 rock = uRockCol * (0.84 + 0.26 * strata) * (0.90 + 0.22 * n2);
        rock *= 0.74 + 0.4 * streak;                                     // Rinnen dunkel, Rippen hell
        rock *= 0.9 + 0.2 * snNoise(xz * 2.3 + vSnowPos.y) * gSnowNear;  // Körnung aus der Nähe
        // Fels aus der Nähe (Dez. 2026 – vorher wirkte er aus nächster Nähe streifig verwischt): Buckel, Grate und feine Risse in der
        // Ebene der Wand (zwei feste Projektionen wie die Streifen, nach der Hangrichtung gemischt), dazu eine Prägung in FRAG_NORMAL
        float rockNear = (1.0 - smoothstep(25.0, 110.0, camDist)) * uDetail;
        if (rockNear > 0.01) {
            vec2 ra = snRock(vec2(xz.x, hy * 1.4)), rb = snRock(vec2(xz.y, hy * 1.4));
            vec2 rr = mix(ra, rb, wx);
            rock *= mix(1.0, (0.8 + 0.42 * rr.x) * (1.0 - 0.42 * min(rr.y, 1.0)), rockNear);
            gRockH = rr.x - rr.y * 0.15;
            gRockK = rockNear;
        }
        rock = mix(rock, rock * vec3(1.10, 1.0, 0.86), smoothstep(0.6, 0.92, n1) * 0.25);   // rostbraune Partien
        // (Blockfugen als Zellmuster sind ausprobiert und verworfen: gleichmäßig wie Fliesen, gestreckt als Bögen)
        rock = mix(rock, vec3(0.86, 0.89, 0.93), smoothstep(0.62, 0.95, streak) * 0.30 * (1.0 - smoothstep(0.3, 0.55, steep)));   // Schneereste auf Bändern
        vec3 ground = diffuseColor.rgb;
        // offenes Land ist fleckig: fahle und sattere Stellen, hier und da Braun
        ground *= 0.86 + 0.26 * n1;
        ground = mix(ground, ground * vec3(1.16, 1.02, 0.74), smoothstep(0.45, 0.9, n2) * 0.35 * (1.0 - canopy));
        // ferner Wald: Kronen von oben, bei Schneefall überzuckert
        vec3 crowns = mix(vec3(0.11, 0.20, 0.14), vec3(0.20, 0.30, 0.19), n2);
        crowns = mix(crowns, vec3(0.70, 0.76, 0.76), uFreshLoad * 0.7);
        ground = mix(ground, crowns, farWood * 0.85);
        ground = mix(ground, rock, rockFace);
        // Eis am Fels in der Höhe (Dez. 2026, Wunsch: „kleine Eisansammlungen … subtil, nicht zu viel“): gefrorenes Schmelzwasser in
        // einzelnen Rinnen, längs der Falllinie gezogen, glasig blauweiß und glänzend (Rauheit in FRAG_ROUGH) – nur stellenweise
        float iceZ = smoothstep(uAlpenH.x, uAlpenH.y, vSnowPos.y);
        if (iceZ > 0.01) {
            float iN = snNoise(vec2(dot(xz, vec2(0.8, -0.6)) * 0.9 + n2 * 2.0, hy * 0.3));
            float iM = smoothstep(0.66, 0.8, iN) * (1.0 - smoothstep(0.35, 0.7, streak)) * smoothstep(0.45, 0.75, n1 + 0.2);
            gIce = iceZ * iM * rockFace * 0.75;
            ground = mix(ground, vec3(0.74, 0.84, 0.92), gIce * 0.6);
        }
        ground *= 0.93 + 0.14 * n3 * gSnowNear;          // Körnung in der Nähe

        // ---- Schnee ----
        vec3 snow = uSnowCol;
        float drift = snNoise(vec2(dot(xz, vec2(0.83, 0.55)) * 0.03, dot(xz, vec2(-0.55, 0.83)) * 0.14));
        snow *= 0.962 + 0.055 * drift;                   // Verwehungen: leichte Helligkeitsbänder
        // Neuschnee: reiner und heller, in den Mulden zwischen den Kissen ein Hauch Blau
        float pillow = snNoise(xz * 0.33 + 4.0) * 0.6 + snNoise(xz * 0.9 - 2.0) * 0.4;
        snow = mix(snow, vec3(0.975, 0.985, 1.0), uPowder * 0.55);
        snow *= mix(vec3(1.0), mix(vec3(0.90, 0.945, 1.0), vec3(1.03), smoothstep(0.25, 0.75, pillow)), uPowder * 0.8 * gSnowNear);
        snow = mix(snow, snow * vec3(0.86, 0.90, 0.89), canopy * 0.6);       // Nadeln, Tropfkanten
        // Harschplatten und Triebschnee aus der Nähe: Schollen mit hellen Kanten, die zur Sonne gekippte Seite heller,
        // dazu vereinzelte helle Eiskörner – das macht die Fläche griffig statt glatt weiß
        gCrust = vec3(0.0);
        if (gSnowNear > 0.02) {
            vec3 cr = snCrust(xz * 0.62 + vec2(n2, n1) * 1.5);
            float edge = 1.0 - smoothstep(0.0, 0.10, cr.z);
            float plate = dot(normalize(cr.xy + 1e-4), sunH) * smoothstep(0.0, 0.5, cr.z);
            // (bewusst zurückhaltend: kräftiger wirkte die ganze Fläche schuppig)
            float hard = (1.0 - uPowder * 0.75) * gSnowNear * (0.03 + 0.09 * smoothstep(0.45, 0.85, n2));   // Harsch nur angedeutet (kräftiger = Altschnee)
            snow *= 1.0 + (edge * 0.055 - plate * 0.035) * hard;
            gCrust = vec3(cr.xy, edge) * hard;
            vec2 gc = floor(xz * 2.3), gf = fract(xz * 2.3) - 0.5;
            float gh = snHash(gc + 5.3);
            vec2 gd = gf - (vec2(snHash(gc + 1.1), snHash(gc + 8.4)) - 0.5) * 0.7;
            float grain = step(0.86, gh) * smoothstep(0.10, 0.02, length(gd * vec2(1.0, 2.6)));
            snow += vec3(0.055) * grain * gSnowNear;
        }
        // Buckel und Mulden: in den Mulden liegt der Schnee im Eigenschatten (blauer), Kuppen fangen Licht
        gFar = (1.0 - smoothstep(260.0, 820.0, camDist)) * uDetail;
        gHigh = smoothstep(uAlpenH.x, uAlpenH.y, vSnowPos.y);
        if (gFar > 0.02) {
            gHum = snHum(xz);
            float dip = 1.0 - smoothstep(0.25, 0.6, gHum);
            snow *= mix(vec3(1.0), vec3(0.94, 0.965, 1.0), dip * 0.45 * gFar);
        }
        // Tauwetter: Sulz und Firn – etwas grauer und wärmer, in den Mulden leicht schmutzig
        snow = mix(snow, snow * vec3(0.95, 0.94, 0.9), uMelt * (0.35 + 0.35 * (1.0 - smoothstep(0.3, 0.6, gHum))));
        // an steileren Hängen liegt die Decke dünn: ein grauer Hauch, der Fels und Schutt ahnen lässt
        snow = mix(snow, snow * vec3(0.9, 0.91, 0.94), smoothstep(0.10, 0.19, steep + rockN) * (0.03 + 0.08 * n1) * (1.0 - uPowder * 0.6));
        // dünner Schnee am Rand der Decke ist grauer, der Grund scheint durch
        snow = mix(snow * vec3(0.90, 0.92, 0.95), snow, smoothstep(0.25, 0.85, cover));
        snow *= mix(vec3(1.0), vec3(0.80, 0.88, 1.0), clamp(hollow, 0.0, 1.0) * 0.55);       // ferne Täler liegen im blauen Schatten
        // Anlagen: Pipe und Schanzen eisig, Deckkante blau (auch ohne Schnee sichtbar)
        float tint = vMark.x;
        snow = mix(snow, vec3(0.80, 0.89, 0.97), clamp(tint, 0.0, 1.0));
        float edgeMark = clamp(tint - 2.0, 0.0, 1.0);
        snow = mix(snow, vec3(0.18, 0.45, 0.92), edgeMark);
        cover = max(cover, max(clamp(tint, 0.0, 1.0) * 0.8, edgeMark));

        gSnowCover = cover;
        diffuseColor.rgb = mix(ground, snow, cover);
    }
`;
// SCHNEETREIBEN: bei Wind kriechen helle Schlangen aus Triebschnee dicht über die Decke. Hier gerechnet statt als Teilchen –
// so folgen sie dem Gelände genau und kosten keinen Zeichenaufruf. Liefert (Schwade, dunklere Rinne daneben).
const SPIN_GLSL = /* glsl */`
    uniform vec4 uSpin;
    // px = wie viele Einheiten ein Bildpunkt abdeckt: feine Schwaden blenden aus, bevor sie flimmern
    vec2 snSpin(vec2 xz, float px) {
        float u = dot(xz, uSpin.xy) - uSpin.w, v = dot(xz, vec2(-uSpin.y, uSpin.x));
        // die Schwaden kommen in Schüben und schlängeln sich
        float shove = smoothstep(0.42 - 0.22 * uSpin.z, 0.8 - 0.2 * uSpin.z, snNoise(vec2(u * 0.021, v * 0.034 + 3.0)));
        if (shove < 0.01) return vec2(0.0);
        v += (snNoise(vec2(u * 0.055, v * 0.09)) - 0.5) * 9.0 + (snNoise(vec2(u * 0.17 + 5.0, v * 0.3)) - 0.5) * 1.8;
        float nearK = 1.0 - smoothstep(0.02, 0.1, px), midK = 1.0 - smoothstep(0.15, 0.6, px), allK = 1.0 - smoothstep(0.8, 2.2, px);
        float f = snNoise(vec2(u * 0.24, v * 1.2)) * 0.55 + snNoise(vec2(u * 0.55 + 9.0, v * 2.7)) * 0.45;
        float m = snNoise(vec2(u * 0.1 + 2.0, v * 0.5));
        float g = snNoise(vec2(u * 0.045 + 7.0, v * 0.19));
        float a = mix(mix(g, m, midK), m * 0.5 + f * 0.5, nearK);
        float s = smoothstep(0.46, 0.74, a) * shove;
        return vec2(s, (1.0 - smoothstep(0.25, 0.5, a)) * shove) * uSpin.z * allK;
    }
`;
/** Nach dem Licht: die Schwaden liegen in der Luft über der Decke – sie fangen Himmelslicht, auch wo der Hang im Schatten liegt. */
const spinLight = (pos, cov) => /* glsl */`
    float spPx = length(fwidth(${pos}.xz));
    if (uSpin.z * uDetail > 0.02 && ${cov} > 0.05) {
        vec2 sp = snSpin(${pos}.xz, spPx) * ${cov};
        // in der Sonne ist der Schnee schon fast weiß: dort NICHT aufhellen (brannte in der Bildaufbereitung aus), nur die Rinnen dunkler
        float sunny = clamp(dot(reflectedLight.directDiffuse, vec3(0.5)), 0.0, 1.0);
        reflectedLight.indirectDiffuse *= 1.0 + 0.34 * sp.x * (1.0 - sunny) - 0.05 * sp.y;
        reflectedLight.directDiffuse *= 1.0 - 0.14 * sp.y;
        reflectedLight.directSpecular *= 1.0 - 0.8 * sp.x;
    }
`;
const FRAG_ROUGH = /* glsl */`
    roughnessFactor = mix(0.96, mix(0.84, 0.5, uMelt), gSnowCover);        // nasser Sulz glänzt
    roughnessFactor = mix(roughnessFactor, 0.16, gIce * (1.0 - gSnowCover));  // Eis am Fels glänzt
`;
// Nach <normal_fragment_maps>: die Normale um das Feinrelief der Schneeoberfläche kippen
const FRAG_NORMAL = /* glsl */`
    if (gCrag.x != 0.0 || gCrag.y != 0.0) normal = normalize(normal + (viewMatrix * vec4(gCrag.x, 0.0, gCrag.y, 0.0)).xyz * 0.7);
    #ifdef SNOW_RANGES
    if (gRel > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(gNw, 0.0)).xyz, gRel));
    #endif
    {
        float k = gSnowCover * gSnowNear;
        if (k > 0.02) {
            vec2 q = vSnowPos.xz;
            float e = 0.30;
            float h0 = snRelief(q), hx = snRelief(q + vec2(e, 0.0)), hz = snRelief(q + vec2(0.0, e));
            vec3 tilt = vec3(h0 - hx, 0.0, h0 - hz) / e;
            // Neuschnee deckt die Windrippen zu und legt sich in weichen Kissen über das Gelände
            float e2 = 0.9;
            float p0 = snNoise(q * 0.33 + 4.0), px = snNoise((q + vec2(e2, 0.0)) * 0.33 + 4.0), pz = snNoise((q + vec2(0.0, e2)) * 0.33 + 4.0);
            vec3 soft = vec3(p0 - px, 0.0, p0 - pz) / e2;
            // Harschplatten: jede Scholle ist leicht gekippt, an den Kanten ein kleiner Absatz
            vec3 plate = vec3(gCrust.x, 0.0, gCrust.y) * (0.10 + 0.5 * gCrust.z);
            // Windgangeln (Sastrugi) in ausgesetzter Höhe: scharfe, quer zum Wind stehende Kämme, Neuschnee deckt sie zu
            vec3 sas = vec3(0.0);
            if (gHigh > 0.05) {
                vec2 b = q + vec2(snNoise(q * 0.09), snNoise(q * 0.09 + 7.0)) * 6.0;
                float w = dot(b, vec2(0.83, 0.55)) * 0.55 + snNoise(b * 0.4) * 1.2;
                float fw = fract(w);
                // steile Luvseite, flache Leeseite: Sägezahn
                float slope = fw < 0.25 ? -2.4 : 0.8;
                sas = vec3(0.83, 0.0, 0.55) * slope * 0.12 * gHigh * (1.0 - uPowder) * smoothstep(0.35, 0.65, snNoise(q * 0.15 + 3.0));
            }
            // Schmelzmulden (Sulz bei Tauwetter): kleine, flache Schüsseln dicht an dicht
            vec3 cup = vec3(0.0);
            if (uMelt > 0.02) { vec3 cc = snCrust(q * 1.4 + 3.0); cup = vec3(cc.x, 0.0, cc.y) * (0.35 * uMelt) * smoothstep(0.0, 0.25, cc.z); }
            normal = normalize(normal + (viewMatrix * vec4(tilt * (0.32 - 0.18 * uPowder) * (1.0 - 0.6 * uMelt) + soft * 2.6 * uPowder + plate + sas + cup, 0.0)).xyz * k);
        }
        // Schneebuckel: auch in mittlerer Entfernung (weiter als die Feinstruktur), unabhängig von Neuschnee
        float kf = gSnowCover * gFar;
        if (kf > 0.02) {
            vec2 q = vSnowPos.xz; float e = 0.45;
            float hx = snHum(q + vec2(e, 0.0)), hz = snHum(q + vec2(0.0, e));
            vec3 hum = vec3(gHum - hx, 0.0, gHum - hz) / e;
            normal = normalize(normal + (viewMatrix * vec4(hum * (0.5 + 0.2 * uPowder), 0.0)).xyz * kf);     // (0,95 wirkte zerfurcht wie Altschnee)
        }
        // Felsprägung (nur nah, nur wo kein Schnee liegt): Höhe aus FRAG_COLOR, Neigung über die Bildschirm-Ableitungen
    {
        float kr = gRockK * (1.0 - gSnowCover);
        if (kr > 0.02) {
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1);
            vec3 g = sign(det) * (dFdx(gRockH) * r1 + dFdy(gRockH) * r2);
            vec3 bump = g * 0.35 * kr;
            bump *= min(1.0, abs(det) * 0.8 / max(length(bump), 1e-6));     // an scharfen Kanten nicht umkippen
            if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - bump);
        }
    }
}
`;
// Nach <lights_fragment_end>: Schattenton und Glitzern
const FRAG_LIGHT = /* glsl */`
    {
        // Schatten auf Schnee sind blau: dort kommt nur Himmelslicht an
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), uShade, gSnowCover);
        // in der Sonne ist Schnee nicht kalkweiß, sondern eine Spur warm – cremig gegen das Blau der Schatten
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.08, 1.0, 0.93), gSnowCover);
        // Alpenglühen: hohe Schneeflächen, die der tief stehenden Sonne zugewandt sind, glühen rosa-orange nach
        if (uAlpen.r > 0.001) {
            vec2 sh = normalize(uSunDirW.xz + 1e-4);
            float face = 0.3 + 0.7 * max(dot(normalize(vSnowN.xz + 1e-4), sh) * length(vSnowN.xz) * 1.6, 0.0);
            reflectedLight.indirectDiffuse += uAlpen * smoothstep(uAlpenH.x, uAlpenH.y, vSnowPos.y) * min(face, 1.0) * gSnowCover;
        }
        // Samtglanz: flach angeschaute Schneeflächen leuchten auf (Streulicht in der lockeren Decke)
        vec3 Vw = normalize(cameraPosition - vSnowPos);
        float rimS = pow(1.0 - max(dot(normalize(vSnowN), Vw), 0.0), 3.0);
        reflectedLight.indirectDiffuse += uShade * rimS * gSnowCover * (0.05 + 0.13 * uPowder);
        // Glitzern: einzelne Kristalle blitzen auf, wo die Sonne hinkommt – im Neuschnee dichter, in zwei Größen,
        // leicht in Regenbogenfarben gebrochen und funkelnd (jeder Kristall hat seinen eigenen Takt)
        float near = gSnowCover * gSnowNear;
        if (near > 0.02) {
            vec3 Hw = normalize(Vw + normalize(uSunDirW));
            float sunlit = clamp(dot(reflectedLight.directDiffuse, vec3(0.5)), 0.0, 1.0);
            float dist = length(cameraPosition - vSnowPos);
            vec3 spark = vec3(0.0);
            for (int L = 0; L < 2; L++) {
                float sc = L == 0 ? 11.0 : 27.0;
                vec2 cell = floor(vSnowPos.xz * sc);
                float pick = snHash(cell + 3.7 + float(L) * 17.0);
                vec3 rnd = vec3(snHash(cell), snHash(cell + 9.1), snHash(cell + 21.3));
                vec3 facet = normalize(normalize(vSnowN) + (rnd - 0.5) * 1.3);
                float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + pick * 5.0) + pick * 50.0);
                // jeder Kristall ist ein kleiner runder Punkt irgendwo in seiner Zelle – nicht die ganze Zelle (das ergab Konfetti)
                vec2 inCell = fract(vSnowPos.xz * sc) - 0.5 - (rnd.xy - 0.5) * 0.6;
                float dotS = smoothstep(0.17, 0.03, length(inCell));
                float glint = pow(max(dot(facet, Hw), 0.0), L == 0 ? 90.0 : 60.0) * step(0.74 - 0.16 * uPowder, pick) * twinkle * dotS;
                // nur nah: weiter weg würden die Funken flimmern (die feine Lage noch näher)
                float close = 1.0 - smoothstep(L == 0 ? 30.0 : 12.0, L == 0 ? 130.0 : 46.0, dist);
                vec3 tintC = mix(vec3(1.0), 0.6 + 0.8 * rnd.zxy, 0.35 + 0.25 * uPowder);
                spark += tintC * glint * close * (L == 0 ? 7.0 : 4.5 * (0.35 + 0.65 * uPowder));
            }
            reflectedLight.directSpecular += uSunCol * spark * sunlit * near * (1.0 + 0.9 * uPowder) * (1.0 - 0.6 * uMelt);
        }
    }
`;
/**
 * Dunst für alles, was zur Landschaft gehört (Gelände, Umland, Wasser, Gletscher, Pisten).
 * Bis zur halben Nebeltiefe genau der lineare Nebel der übrigen Szene – Gebäude, Bäume und
 * Boden bleiben dort farbgleich. Dahinter läuft er weich aus statt ganz zuzuziehen: die Ferne
 * verschwindet nicht, sondern bleibt als blasse Silhouette stehen.
 */
export const SOFT_FOG = /* glsl */`
    #ifdef USE_FOG
        float sfD = max(0.0, vFogDepth - fogNear) / max(1.0, fogFar - fogNear);
        float sfF = sfD <= 0.5 ? sfD : 0.5 + 0.42 * (1.0 - exp(-(sfD - 0.5) * 2.4));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, sfF);
    #endif
` + HAZE_FRAG;
// … und ganz außen geht das Gelände in die Farbe des Horizonts über.
const FRAG_FOG = SOFT_FOG + /* glsl */`
    #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, smoothstep(uRim.x, uRim.y, length(vSnowPos.xz)));
    #endif
`;

/**
 * Einem anderen weißen Material (Gletschereis, Pistenband) denselben Schattenton und Dunst
 * geben wie der Schneedecke – sonst hebt es sich farblich von ihr ab.
 */
export function matchSnowLook(mat, uniforms, key = 'snow-look') {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uShade = uniforms.uShade;
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uShade;')
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= uShade;')
            .replace('#include <fog_fragment>', SOFT_FOG);
    };
    mat.customProgramCacheKey = () => key;
    mat.needsUpdate = true;
    return mat;
}

/**
 * Gletschereis: glatt und glänzend statt gekachelt. Die Farbe kommt je Bildpunkt aus Rauschfeldern (weißer Firn,
 * türkisblaues Blankeis, tiefblaue Spaltenlinien quer zur Fließrichtung), die Eckfarbe des Netzes liefert nur noch den
 * Grundton und die Randabblendung. Dazu sanfte Wellen in der Normalen, wechselnde Glätte und ein kühler Randschein.
 */
export function makeIceLook(mat, uniforms, key = 'ice-look') {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uShade = uniforms.uShade;
        shader.uniforms.uDetail = uniforms.uDetail; shader.uniforms.uSpin = uniforms.uSpin;
        shader.uniforms.uSnowCol = uniforms.uSnowCol;
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vIcePos;\nvarying vec3 vIceN;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIcePos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvIceN = normalize(mat3(modelMatrix) * objectNormal);');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform vec3 uShade, uSnowCol; uniform float uDetail;
                varying vec3 vIcePos; varying vec3 vIceN;
                float gIceBare = 0.0, gIceCrack = 0.0;
                ${NOISE_GLSL}${SPIN_GLSL}`)
            .replace('#include <color_fragment>', `#include <color_fragment>
                {
                    vec2 q = vIcePos.xz;
                    float nA = snNoise(q * 0.06) * 0.6 + snNoise(q * 0.19 + 7.0) * 0.4;
                    float nB = snNoise(q * 0.55 + 3.0);
                    // Blankeis schaut dort heraus, wo der Firn dünn ist – fleckig, an steileren Stellen mehr
                    // (Dez. 2026: der Gletscher lag als bläulich glänzende Kappe neben dem Schnee – jetzt ist er im Winter überwiegend
                    //  verschneiter Firn in derselben Farbe wie die Schneedecke, blankes Eis nur an steilen Stellen)
                    float bare = smoothstep(0.8, 1.05, nA + (1.0 - vIceN.y) * 1.3 + (nB - 0.5) * 0.25) * 0.7;
                    // Spalten: schmale Linien quer zum Gefälle, in Schwärmen, leicht geschwungen
                    vec2 fall = normalize(vIceN.xz + vec2(1e-4, 2e-4));
                    float along = dot(q, fall) + snNoise(q * 0.11) * 5.0;
                    float swarm = smoothstep(0.52, 0.8, snNoise(q * 0.035 + 20.0));
                    float c = abs(fract(along * 0.42 + nB * 0.25) - 0.5);
                    float crack = (1.0 - smoothstep(0.0, 0.07, c)) * swarm * smoothstep(0.3, 0.6, snNoise(vec2(dot(q, vec2(-fall.y, fall.x)) * 0.12, along * 0.4)));
                    // nur wo das Eis wirklich fließt: auf der flachen Gipfelkuppe lagen sonst Linien wie Höhenlinien
                    crack *= smoothstep(0.14, 0.32, 1.0 - vIceN.y) * (0.5 + 0.5 * snNoise(q * 0.3 + 40.0));
                    vec3 firn = uSnowCol * (0.98 + 0.04 * nB);
                    vec3 ice = mix(vec3(0.74, 0.88, 0.95), vec3(0.60, 0.80, 0.92), nB);
                    vec3 col = mix(firn, ice, bare * 0.7);
                    col = mix(col, vec3(0.34, 0.55, 0.74), crack * 0.45);
                    diffuseColor.rgb = mix(diffuseColor.rgb, col, 0.95);
                    gIceBare = bare; gIceCrack = crack;
                }`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
                roughnessFactor = mix(0.84, 0.3, gIceBare) + gIceCrack * 0.1;      // Firn matt wie Schnee, nur blankes Eis glänzt`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                {
                    float camD = length(cameraPosition - vIcePos);
                    float k = (1.0 - smoothstep(80.0, 300.0, camD)) * uDetail;
                    if (k > 0.02) {
                        vec2 q = vIcePos.xz * 0.8; float e = 0.4;
                        float h0 = snNoise(q), hx = snNoise(q + vec2(e, 0.0)), hz = snNoise(q + vec2(0.0, e));
                        normal = normalize(normal + (viewMatrix * vec4((h0 - hx) / e, 0.0, (h0 - hz) / e, 0.0)).xyz * 0.12 * k * (0.4 + 0.6 * gIceBare));
                    }
                }`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
                reflectedLight.indirectDiffuse *= uShade;
                {
                    // Randschein: flach angeschautes Eis spiegelt den Himmel
                    vec3 Vw = normalize(cameraPosition - vIcePos);
                    float fr = pow(1.0 - max(dot(normalize(vIceN), Vw), 0.0), 4.0);
                    reflectedLight.indirectSpecular += vec3(0.55, 0.75, 0.95) * fr * (0.03 + 0.30 * gIceBare);
                    reflectedLight.directDiffuse *= mix(vec3(1.08, 1.0, 0.93), vec3(1.0), gIceBare);    // Sonnenseite cremig wie der Schnee
                    // Glanzlichter deckeln: sonst brennen sie in der Bildaufbereitung zu bunten Flecken aus
                    reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.55));
                }
                ${spinLight('vIcePos', '1.0')}`)
            .replace('#include <fog_fragment>', SOFT_FOG);
    };
    mat.customProgramCacheKey = () => key;
    mat.needsUpdate = true;
    return mat;
}

/**
 * Material für eine Schneefläche.
 * @param {object} uniforms  aus createSnowUniforms()
 * @param {{bins?: boolean}} [opts]  bins: Neuschnee aus den Höhenstufen (Umland) statt aus aSnow; ranges: { tex, ext, half, start } –
 *        Normale und Mulden der fernen Gebirgsketten aus einer Textur (FarRanges3D.js)
 */
export function makeSnowMaterial(uniforms, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 });
    if (opts.bins) mat.defines = { ...(mat.defines || {}), SNOW_BINS: 1 };
    if (opts.ranges) mat.defines.SNOW_RANGES = 1;
    mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        if (opts.ranges) { shader.uniforms.uRelief = { value: opts.ranges.tex }; shader.uniforms.uReliefM = { value: new THREE.Vector3(opts.ranges.ext, opts.ranges.half, opts.ranges.start) }; }
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\n' + VERT_DECL)
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\n' + FRAG_DECL + SPIN_GLSL)
            .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + FRAG_ROUGH)
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FRAG_LIGHT + spinLight('vSnowPos', 'gSnowCover'))
            .replace('#include <fog_fragment>', FRAG_FOG);
    };
    // eigener Schlüssel: Spielfeld- und Umland-Variante dürfen sich kein Programm teilen
    mat.customProgramCacheKey = () => 'snow-surface-' + (opts.bins ? 'bins' : 'attr') + (opts.ranges ? '-ranges' : '');
    return mat;
}

// ---- Pistenband: präparierter Schnee -----------------------------------------------------------
// Eine gebaute Piste liegt als schmales Band knapp über dem Gelände. Sein Aussehen hängt am
// Zustand des Abschnitts:
//   frisch gewalzt  die Bahnen der Pistenraupe (abwechselnd einen Hauch heller und dunkler, feine
//                   Naht dazwischen), aus der Nähe die Rillen im Schnee, leichter Glanz
//   verspurt        Rillen und Bahnen verschwinden, graublaue längs gezogene Fahrspuren
//   ausgeapert      das Band blendet aus, der Boden darunter kommt durch
// Die Schwierigkeit (Eckfarbe: blau/rot/schwarz) zeigt sich aus der Ferne als Farbband wie auf
// einem Pistenplan; aus der Nähe bleibt davon ein Hauch und eine schmale Linie an beiden Rändern,
// damit man den Schnee sieht.
// Eckpunkt-Daten: color = Farbe der Schwierigkeit · aBand = (Lage quer in Weltmaß, quer −1..1,
// Lauflänge) · aAxis = Querrichtung der Piste (x, z) · aState = (Schneedecke 0..1, Zustand 0..1)
const PISTE_VERT_DECL = /* glsl */`
    attribute vec3 aBand;
    attribute vec2 aAxis;
    attribute vec2 aState;
    attribute float aJoin;
    varying float vJoin;
    varying vec3 vBand;
    varying vec2 vAxis;
    varying vec2 vState;
    varying vec3 vPistePos;
`;
const PISTE_VERT_MAIN = /* glsl */`
    vBand = aBand; vAxis = aAxis; vState = aState; vJoin = aJoin;
    vPistePos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;
const PISTE_FRAG_DECL = /* glsl */`
    uniform vec3 uShade, uSnowCol;
    uniform float uDetail;
    varying vec3 vBand;
    varying vec2 vAxis;
    varying vec2 vState;
    varying float vJoin;
    varying vec3 vPistePos;
    float gPisteFresh = 0.0, gPisteCov = 0.0, gPisteNear = 0.0, gPisteWorn = 0.0;
    ${NOISE_GLSL}
`;
const PISTE_FRAG_COLOR = /* glsl */`
    {
        vec3 diffCol = diffuseColor.rgb;                 // Farbe der Schwierigkeit
        float lat = vBand.x, side = abs(vBand.y);
        float cov = clamp(vState.x, 0.0, 1.0), q = clamp(vState.y, 0.0, 1.0);
        float camDist = length(cameraPosition - vPistePos);
        float near = (1.0 - smoothstep(45.0, 170.0, camDist)) * uDetail;
        float n1 = snNoise(vPistePos.xz * 0.33 + 4.0);
        float fresh = smoothstep(0.35, 0.95, q);
        // Kreuzung: wo eine andere Piste dieselbe Fläche belegt, laufen beide zu EINER Schneefläche zusammen –
        // keine Randlinie quer durch die Nachbarpiste, kein Farbband, kein Walzmuster gegen den Strich
        float jn = clamp(vJoin, 0.0, 1.0);

        // frisch gewalzt: Bahnen der Raupe, dazwischen eine feine Naht
        float lf = lat / 1.15;
        float lane = floor(lf + 0.5);
        float laneTone = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
        float seam = smoothstep(0.40, 0.5, abs(lf - lane));
        vec3 snow = uSnowCol * 1.03;
        snow *= 1.0 + laneTone * 0.028 * fresh * (1.0 - jn);
        // Naht zwischen zwei Raupenbahnen: ein schmaler aufgeworfener Wulst – hell obenauf, daneben ein Schattenstrich
        float ridge = smoothstep(0.455, 0.5, abs(lf - lane));
        snow *= 1.0 - seam * 0.05 * fresh * (1.0 - jn);
        snow *= 1.0 + ridge * 0.09 * fresh * (1.0 - jn);
        // die Cordrillen selbst (rund 7 je Kachel): helle Stege, dunkle Rillen – aus der Nähe deutlich, in mittlerer
        // Entfernung noch als feine Schraffur, weiter weg ausgeblendet (sonst flimmert es)
        float cord = sin(lat * 44.88);
        float mid = (1.0 - smoothstep(110.0, 300.0, camDist)) * uDetail;
        snow *= 1.0 + (cord * 0.042 * near + cord * 0.018 * mid * (1.0 - near)) * fresh * (1.0 - jn);
        snow = mix(snow, snow * vec3(0.975, 0.99, 1.02), fresh * 0.5);       // frisch gewalzt: eine Spur kühler und sauberer

        // verspurt: längs gezogene Fahrspuren und abgerutschte Stellen, stumpf und leicht grau
        float tracks = snNoise(vec2(lat * 2.6 + n1 * 2.0, vBand.z * 0.30));
        float ruts = snNoise(vec2(lat * 7.5 - n1 * 3.0, vBand.z * 0.85));
        vec3 worn = uSnowCol * vec3(0.86, 0.89, 0.94) * (0.85 + 0.16 * tracks + 0.10 * ruts);
        snow = mix(snow, worn, clamp((1.0 - q) * (0.75 + 0.25 * tracks), 0.0, 1.0));

        // Schwierigkeit: fern ein Farbband, nah ein Hauch und eine Linie am Rand
        float core = 1.0 - smoothstep(0.60, 0.76, side);
        float tintK = mix(0.09, 0.30, smoothstep(55.0, 260.0, camDist));
        snow = mix(snow, diffCol, core * tintK * (1.0 - 0.7 * jn));
        float line = smoothstep(0.82, 0.855, side) * (1.0 - smoothstep(0.90, 0.935, side));
        snow = mix(snow, diffCol, line * 0.45 * (1.0 - jn));

        diffuseColor.rgb = snow;
        // am Rand läuft das Band in den Schnee daneben aus; wo die Piste ausgeapert ist, verschwindet es
        diffuseColor.a *= (1.0 - smoothstep(mix(0.90, 0.70, jn), 1.0, side)) * smoothstep(0.05, 0.5, cov);
        gPisteFresh = fresh * cov; gPisteCov = cov; gPisteNear = near; gPisteWorn = (1.0 - q) * cov;
    }
`;
const PISTE_FRAG_NORMAL = /* glsl */`
    {
        float k = gPisteFresh * gPisteNear;
        if (k > 0.02) {
            // Rillen quer zur Piste gekippt: je nach Sonnenstand heben sie sich als Streifen ab
            vec3 tiltW = vec3(vAxis.x, 0.0, vAxis.y) * cos(vBand.x * 44.88) * 0.27 * k;
            normal = normalize(normal + (viewMatrix * vec4(tiltW, 0.0)).xyz);
        }
        // zerfahren: unruhige, bucklige Oberfläche statt der glatten Walzspur
        float w = gPisteWorn * gPisteNear;
        if (w > 0.02) {
            vec2 pq = vPistePos.xz * 1.5;
            float b0 = snNoise(pq), bx = snNoise(pq + vec2(0.25, 0.0)), bz = snNoise(pq + vec2(0.0, 0.25));
            normal = normalize(normal + (viewMatrix * vec4((b0 - bx) * 4.0, 0.0, (b0 - bz) * 4.0, 0.0)).xyz * 0.24 * w);
        }
    }
`;

/** Material für alle Pistenbänder einer Szene (eines genügt, der Zustand steht in den Eckpunkten). */
export function makePisteMaterial(uniforms) {
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.85, metalness: 0.0,
        transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uShade = uniforms.uShade;
        shader.uniforms.uSnowCol = uniforms.uSnowCol;
        shader.uniforms.uDetail = uniforms.uDetail; shader.uniforms.uSpin = uniforms.uSpin;
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\n' + PISTE_VERT_DECL)
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PISTE_VERT_MAIN);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\n' + PISTE_FRAG_DECL + SPIN_GLSL)
            .replace('#include <color_fragment>', '#include <color_fragment>\n' + PISTE_FRAG_COLOR)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.90, 0.60, gPisteFresh);')
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + PISTE_FRAG_NORMAL)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(vec3(1.0), uShade, gPisteCov);\n' + spinLight('vPistePos', 'gPisteCov'))
            .replace('#include <fog_fragment>', SOFT_FOG);
    };
    mat.customProgramCacheKey = () => 'piste-band-3';
    return mat;
}

// ---- Untergrund (Eckfarbe) --------------------------------------------------------------------
/** Wertrauschen 0..1 an einer Weltlage – für die Fleckigkeit des Untergrunds (Spielfeld und Umland gleich). */
export function groundNoise(x, z) {
    const h = (ix, iy) => { let n = (ix * 374761393 + iy * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const v = (px, py) => {
        const ix = Math.floor(px), iy = Math.floor(py);
        let fx = px - ix, fy = py - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a0 = h(ix, iy), b0 = h(ix + 1, iy), c0 = h(ix, iy + 1), d0 = h(ix + 1, iy + 1);
        return (a0 + (b0 - a0) * fx) * (1 - fy) + (c0 + (d0 - c0) * fx) * fy;
    };
    return v(x * 0.043 + 11.3, z * 0.043 - 7.9) * 0.62 + v(x * 0.19 - 3.1, z * 0.19 + 5.7) * 0.38;
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Farbe des Untergrunds ohne Schnee – dieselbe Formel für Spielfeld und Umland.
 * @param type  Landbedeckung (0 offen, 1/6 Nadel-/Winterwald, 5 Mischwald, 3 Fels, 4 Asphalt, 7 Wiese, 8 Gletscher)
 * @param alt   Höhenlage 0..1 (Tal .. Gipfel)
 * @param n     Rauschwert 0..1 für die Fleckigkeit
 * @param pal   Palette aus groundPalette()
 */
export function groundColor(type, alt, n, pal) {
    if (type === 8) return mix3([0.42, 0.68, 0.86], [0.72, 0.88, 0.97], c01(alt));       // Gletschereis
    if (type === 3) return pal.rock;
    if (type === 4) return [0.22, 0.24, 0.28];
    if (type === 1 || type === 6) return mix3(pal.floorConifer, pal.floorConiferB, n);  // Nadelstreu
    if (type === 5) return mix3(pal.floorBroad, pal.floorBroadB, n);                    // Laub
    // Offenes Land: Winterwiese unten, nach oben karger (Matten, Schutt)
    const meadow = mix3(pal.meadowA, pal.meadowB, n);
    return mix3(meadow, pal.scree, c01((alt - 0.45) / 0.45) * 0.85);
}
/** Palette des Untergrunds aus dem Farbthema des Levels. */
export function groundPalette(theme = {}, rockCol = [0.42, 0.44, 0.48]) {
    const gl = (theme.grassLight || [140, 176, 96]).map(c => c / 255);
    const gd = (theme.grassDark || [96, 132, 70]).map(c => c / 255);
    const winter = [0.50, 0.47, 0.29];               // fahles Wintergras
    return {
        // gedämpft und ins Gelbbraune gezogen: eine apere Winterwiese, kein Sommerrasen
        meadowA: mix3(mix3(gd, winter, 0.42), [0.30, 0.34, 0.22], 0.25),
        meadowB: mix3(mix3(gl, winter, 0.5), [0.42, 0.44, 0.27], 0.2),
        scree: [0.44, 0.42, 0.38],
        floorConifer: [0.15, 0.20, 0.13], floorConiferB: [0.20, 0.22, 0.14],
        floorBroad: [0.26, 0.25, 0.15], floorBroadB: [0.32, 0.28, 0.16],
        rock: rockCol
    };
}
