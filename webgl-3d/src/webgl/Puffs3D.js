// WÖLKCHEN: Rauch, Dampf, Abgase, Schneespritzer und Schneeverwehungen kommen alle aus EINEM Baukasten.
//
// Jedes Wölkchen ist eine zur Kamera gedrehte Tafel mit ausgefranstem Rand (Rauschen je Bildpunkt), von der Sonne
// beleuchtet. Beim Entstehen wird EINMAL geschrieben, wo es startet, wie schnell es fliegt und wohin es treibt – den Rest
// (Bremsen, Fallen, Wachsen, Verblassen) rechnet der Shader aus dem Alter. Auf dem Prozessor bewegt sich nichts.
//
// Drei Vorräte (je EIN Zeichenaufruf, gemeinsames Material), damit sich die Dinge nicht gegenseitig verdrängen:
//   air    Kamin, Dampf, Abgase          snow   Spritzer von Ski und Fahrzeugen          drift  Schneetreiben, Gipfelfahnen
//
// Quellen, die von selbst qualmen (Kamin, Fahrzeuge, Schneekanone, Becken), meldet das Modell mit `attachFx(objekt, angaben)`
// an; `stepPuffs` geht sie je Bild durch – nur was nahe an der Kamera und wirklich in der Szene ist, kostet etwas.
import * as THREE from 'three';
import { hazeUniform } from './Atmo3D.js';

const SMOKE = 0, POWDER = 1, GRAIN = 2, STREAM = 3;
const STRIDE = 20;
const R = Math.random, rs = () => Math.random() * 2 - 1;

const VERT = /* glsl */`
    attribute vec4 iA, iB, iC, iD, iE;
    uniform float uT;
    varying vec2 vUv, vN; varying vec4 vC; varying vec3 vK;
    #include <fog_pars_vertex>
    void main() {
        float age = uT - iA.w, k = age / iB.w;
        vUv = position.xy; vN = vUv; vC = vec4(0.0); vK = vec3(0.0);
        vec4 mvPosition = vec4(0.0, 0.0, 1.0, 1.0);
        if (age < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
        else {
            float kind = floor(iD.w), seed = fract(iD.w);
            float drag = kind < 0.5 ? 1.5 : kind < 1.5 ? 2.4 : kind < 2.5 ? 0.6 : 0.4;
            vec3 p = iA.xyz + iC.xyz * age + (iB.xyz - iC.xyz) * (1.0 - exp(-drag * age)) / drag;
            p.y -= 0.5 * iC.w * age * age;
            float r = mix(iD.x, iD.y, kind > 1.5 && kind < 2.5 ? k : sqrt(k));
            // Rauch schlängelt sich ein wenig
            if (kind < 0.5) p.xz += vec2(sin(age * 1.7 + seed * 40.0), cos(age * 1.3 + seed * 23.0)) * r * 0.35 * k;
            mvPosition = viewMatrix * vec4(p, 1.0);
            vec2 ax = vec2(1.0, 0.0); float st = 1.0;
            if (iE.w > 1.01) {
                vec3 d = (viewMatrix * vec4(iC.xyz, 0.0)).xyz; float l = length(d.xy);
                if (l > 0.001) { ax = d.xy / l; st = 1.0 + (iE.w - 1.0) * l / max(0.001, length(d)); }
            } else { float a = seed * 6.283 + (seed - 0.5) * 1.4 * age; ax = vec2(cos(a), sin(a)); }
            vN = ax * position.x + vec2(-ax.y, ax.x) * position.y;
            mvPosition.xy += (ax * position.x * st + vec2(-ax.y, ax.x) * position.y) * r;
            gl_Position = projectionMatrix * mvPosition;
            // ein Stück nach vorn: sonst schneidet der Schnee eine harte Kante in die Tafel (lange Schwaden brauchen mehr)
            float dist = -mvPosition.z;
            vec4 q = projectionMatrix * vec4(mvPosition.xy, min(-0.06, mvPosition.z + r * (kind > 2.5 ? 0.7 * st : 0.5)), 1.0);
            gl_Position.z = q.z / q.w * gl_Position.w;
            bool grain = kind > 1.5 && kind < 2.5;
            float fade = grain ? 1.0 - k * k * k : smoothstep(0.0, 0.1, k) * pow(1.0 - k, 1.25);
            // dicht vor der Kamera ausblenden – sonst steht ein greller Fleck im Bild
            if (!grain) fade *= smoothstep(r * 0.7 + 0.15, r * 2.6 + 0.8, dist);
            vC = vec4(iE.rgb, iD.z * fade); vK = vec3(kind, seed, k);
            // hinter oder fast IN der Kamera: ganz weglassen. Sonst teilt die Karte durch fast null, es entsteht eine ungültige Zahl,
            // und das Nachleuchten verteilt sie über das ganze Bild – es wurde schwarz (Dez. 2026)
            if (dist < 0.35) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }
        #include <fog_vertex>
    }`;
const FRAG = /* glsl */`
    uniform vec3 uSunV, uSunC, uAmb;
    varying vec2 vUv, vN; varying vec4 vC; varying vec3 vK;
    #include <fog_pars_fragment>
    float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() {
        float d = length(vUv);
        if (d >= 1.0 || vC.a <= 0.0) discard;
        float a, rel = 0.0;
        if (vK.x > 1.5 && vK.x < 2.5) a = 1.0 - smoothstep(0.45, 1.0, d);
        else {
            vec2 q = vUv * (vK.x > 2.5 ? vec2(1.7, 1.5) : vec2(1.8)) + vK.y * vec2(61.0, 37.0);
            float n = ns(q + vec2(0.0, vK.z)) * 0.65 + ns(q * 2.3 - vec2(vK.z * 1.4, 0.0)) * 0.35;
            rel = n - 0.5;
            // mit dem Alter reißt das Wölkchen auf
            a = smoothstep(0.02 + 0.24 * vK.z, 0.6 + 0.3 * vK.z, (1.0 - d) * 1.15 + rel * (vK.x > 2.5 ? 0.6 : 0.95)) * (1.0 - smoothstep(0.72, 1.0, d));
        }
        if (vK.x > 2.5) a *= 1.0 - vUv.x * vUv.x;          // Schwaden laufen an beiden Enden dünn aus
        a *= vC.a;
        if (!(a >= 0.004)) discard;
        vec3 N = normalize(vec3(vN + rel * 0.8, sqrt(max(0.05, 1.0 - d * d))));
        float w = 0.5 + 0.5 * dot(N, uSunV);
        // Gegenlicht: dünner Schneestaub und Dampf leuchten am Rand auf
        float back = pow(max(0.0, -uSunV.z), 3.0) * (1.0 - 0.6 * a);
        // Schneetreiben ist dünn: durchleuchtet statt schattiert, sonst läge es als grauer Schmier auf dem Schnee
        float lit = vK.x > 2.5 ? 1.05 + back * 0.4 : w * 0.8 + back * 0.55;
        vec3 col = vC.rgb * (uAmb + uSunC * lit);
        // gedeckelt knapp unter der Glühschwelle der Bildaufbereitung – darüber strahlten die Schwaden wie Lampen
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(0.85, 0.855, 0.905)), min(a, 1.0));
        #include <fog_fragment>
    }`;

let P = null;                       // laufende Szene: { scene, mat, air, snow, drift, env, T, q }
const SRC = [];                     // angemeldete Quellen
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion();

function makePool(scene, mat, n, order) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const arr = new Float32Array(n * STRIDE), buf = new THREE.InstancedInterleavedBuffer(arr, STRIDE);
    buf.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
    scene.add(mesh);
    let next = 0, used = 0, end = 0, from = -1, cnt = 0;
    const pool = {
        mesh, n,
        /** Ort · Anfangstempo · Treiben (Endtempo) · Leben · Größe von/bis · Deckkraft · Farbe · Art · Fall · Streckung */
        add(x, y, z, vx, vy, vz, dx, dy, dz, life, s0, s1, al, r, g, b, kind, grav = 0, stretch = 1) {
            const i = next, o = i * STRIDE;
            arr[o] = x; arr[o + 1] = y; arr[o + 2] = z; arr[o + 3] = P.T;
            arr[o + 4] = vx; arr[o + 5] = vy; arr[o + 6] = vz; arr[o + 7] = life;
            arr[o + 8] = dx; arr[o + 9] = dy; arr[o + 10] = dz; arr[o + 11] = grav;
            arr[o + 12] = s0; arr[o + 13] = s1; arr[o + 14] = al; arr[o + 15] = kind + R() * 0.99;
            arr[o + 16] = r; arr[o + 17] = g; arr[o + 18] = b; arr[o + 19] = stretch;
            if (from < 0) from = i;
            cnt++; next = (i + 1) % n; if (i >= used) used = i + 1;
            if (P.T + life > end) end = P.T + life;
        },
        flush() {
            if (cnt) {
                // nur hochladen, was neu ist (der Vorrat läuft im Kreis: höchstens zwei Stücke)
                if (cnt >= n || buf.updateRanges.length > 24) { buf.clearUpdateRanges(); buf.addUpdateRange(0, n * STRIDE); }
                else {
                    const a = Math.min(cnt, n - from); buf.addUpdateRange(from * STRIDE, a * STRIDE);
                    if (cnt > a) buf.addUpdateRange(0, (cnt - a) * STRIDE);
                }
                buf.needsUpdate = true; geo.instanceCount = used; from = -1; cnt = 0;
            }
            mesh.visible = P.T < end;
        },
        shift(s) { for (let i = 0; i < used; i++) arr[i * STRIDE + 3] -= s; end -= s; buf.clearUpdateRanges(); buf.addUpdateRange(0, n * STRIDE); buf.needsUpdate = true; },
        live() { let c = 0; for (let i = 0; i < used; i++) { const a = P.T - arr[i * STRIDE + 3]; if (a >= 0 && a < arr[i * STRIDE + 7]) c++; } return c; },
        clear() { for (let i = 0; i < used; i++) arr[i * STRIDE + 3] = -1e4; end = 0; buf.clearUpdateRanges(); buf.addUpdateRange(0, n * STRIDE); buf.needsUpdate = true; from = -1; cnt = 0; },
        dispose() { scene.remove(mesh); geo.dispose(); },
    };
    return pool;
}

/**
 * Für eine Szene anlegen.
 * @param env groundAt(x, z) · snowAt(x, z) → liegt dort Schnee · wind = { x, z, strength } · crests [{ x, y, z, w }] Grate und Gipfel
 */
export function initPuffs(scene, env) {
    if (P) disposePuffs();
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: true, vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { uT: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0.5, 0.48, 0.44) }, uAmb: { value: new THREE.Color(0.6, 0.63, 0.7) },
            fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0 }, uHaze: hazeUniform() },
    });
    P = { scene, mat, env, T: 1, q: 1, acc: 0, pAcc: 0, mine: null, sun: new THREE.Vector3(0, 1, 0) };
    P.air = makePool(scene, mat, 2400, 7); P.snow = makePool(scene, mat, 1800, 7); P.drift = makePool(scene, mat, 900, 6);
}
export function disposePuffs() { if (!P) return; P.air.dispose(); P.snow.dispose(); P.drift.dispose(); P.mat.dispose(); P = null; SRC.length = 0; }

/**
 * Quelle anmelden. `o.type`: 'chimney' | 'steam' | 'fire' | 'cannon' | 'cat' | 'car' | 'sled'; Orte im Koordinatensystem des Objekts.
 * chimney/steam/fire/cannon: `at` [x, y, z], steam zusätzlich `w`, `d` (halbe Fläche) · Fahrzeuge: `ex` [[x, y, z] …] Auspuff, `z` Heck, `w` Breite, `old`
 */
export function attachFx(obj, o) {
    SRC.push({ obj, o, seed: R(), acc: 0, acc2: 0, px: null, pz: 0, py: 0, sp: 0, dv: 0, idle: 99, out: 0, chk: R() * 2, wx: 0, wy: 0, wz: 0, live: false });
    return obj;
}
export function detachFx(obj) { for (let i = SRC.length - 1; i >= 0; i--) if (SRC[i].obj === obj) SRC.splice(i, 1); }
/** Dieses Fahrzeug fährt der Spieler: seine Schneefahne macht SkiRun.js selbst. */
export const setMine = (mesh) => { if (P) P.mine = mesh; };
const inScene = (o) => { for (let q = o; q; q = q.parent) { if (q === P.scene) return true; if (!q.visible) return false; } return false; };
const attached = (o) => { for (let q = o; q; q = q.parent) if (q === P.scene) return true; return false; };       // hängt drin, nur gerade ausgeblendet

// ===== SCHNEESPRITZER (auch für SkiRun.js, AvaSearch3D.js) =====
/** Feiner Staub: Tempo vx…vz, `size` Endgröße, bleibt flach und setzt sich. */
export function powder(x, y, z, vx, vy, vz, life, size, alpha) {
    if (!P) return;
    const w = P.env.wind, k = 0.5 * w.strength;
    P.snow.add(x, y, z, vx, vy, vz, w.x * k, -0.18, w.z * k, life, size * 0.28, size, alpha, 1, 1, 1.06, POWDER, 0.7);
}
/** Einzelne Körner: fliegen in Bögen und fallen. */
export function grain(x, y, z, vx, vy, vz, life, size = 0.026) { if (P) P.snow.add(x, y, z, vx, vy, vz, 0, 0, 0, life, size, size * 0.7, 0.95, 1, 1, 1, GRAIN, 6.5); }
export const puffQuality = () => (P ? P.q : 0);
export const clearSnowPuffs = () => { if (P) P.snow.clear(); };
/** Abwind eines Helis: Schnee wird im Ring nach außen gedrückt. (x, y, z) Boden unter dem Heli, k 0…1 */
export function downwash(x, y, z, k, dt) {
    if (!P || k < 0.03) return;
    P.wash = Math.min(8, (P.wash || 0) + dt * 95 * k * P.q);
    while (P.wash >= 1) {
        P.wash -= 1;
        const a = R() * 6.283, c = Math.cos(a), s = Math.sin(a), r = 0.7 + R() * 1.6, v = (3.4 + R() * 3.2) * (0.5 + 0.5 * k);
        const px = x + c * r, pz = z + s * r, g = P.env.groundAt(px, pz);
        P.snow.add(px, Math.max(g, y - 1.5) + 0.12, pz, c * v - s * 1.2, 0.3 + R() * 0.7, s * v + c * 1.2, 0, 0.12, 0, 1 + R() * 0.9, 0.35, 1.5 + R() * 0.9, 0.3 * k, 1, 1, 1.05, POWDER, 0.1);
        if (R() < 0.6) grain(px, g + 0.08, pz, c * v * 0.8, 0.8 + R() * 1.4, s * v * 0.8, 0.7);
    }
}

// ===== QUELLEN =====
function stepSource(s, dt, cam) {
    const { obj, o } = s, w = P.env.wind;
    s.chk -= dt;
    if (s.chk <= 0) {                                  // alle ein, zwei Sekunden: noch in der Szene? Gebäude: wo?
        s.chk = 1 + R(); s.live = inScene(obj);
        s.out = s.live || attached(obj) ? 0 : s.out + 1.5;
        if (s.live && o.at) { obj.updateWorldMatrix(true, false); _v.set(o.at[0], o.at[1], o.at[2]).applyMatrix4(obj.matrixWorld); s.wx = _v.x; s.wy = _v.y; s.wz = _v.z; const e = obj.matrixWorld.elements; s.ready = Math.hypot(e[4], e[5], e[6]) > 0.95 * Math.hypot(e[0], e[1], e[2]); }
    }
    if (!s.live) { s.px = null; return; }
    if (o.at) {
        if (!s.ready) return;                          // Gebäude wächst noch
        const D = Math.hypot(s.wx - cam.x, s.wy - cam.y, s.wz - cam.z); if (D > 260) return;
        const near = (D < 55 ? 1 : D < 120 ? 0.6 : 0.35) * P.q, big = 1 + Math.max(0, D - 40) / 160;
        if (o.type === 'chimney') {
            // mal wird nachgelegt, mal glimmt es nur
            const draw = 0.55 + 0.45 * Math.sin(P.T * 0.11 + s.seed * 40);
            s.acc += dt * (2.2 + 4.2 * draw) * near * (o.k || 1);
            while (s.acc >= 1) { s.acc -= 1; const g = 0.74 + 0.14 * R(), dr = 0.25 + 1.5 * w.strength;
                P.air.add(s.wx + rs() * 0.03, s.wy, s.wz + rs() * 0.03, rs() * 0.12, 0.9 + R() * 0.4, rs() * 0.12, w.x * dr, 0.42 / (0.6 + w.strength), w.z * dr, 3.6 + R() * 2.4, 0.1 * big, (0.65 + R() * 0.55) * big, (0.3 + 0.3 * draw), g, g * 1.01, g * 1.05, SMOKE); }
        } else if (o.type === 'steam') {
            s.acc += dt * 5 * Math.min(3, 0.6 + o.w * o.d) * near;
            while (s.acc >= 1) { s.acc -= 1; _v.set(o.at[0] + rs() * o.w, o.at[1], o.at[2] + rs() * o.d).applyMatrix4(obj.matrixWorld);
                P.air.add(_v.x, _v.y, _v.z, rs() * 0.1, 0.25, rs() * 0.1, w.x * w.strength * 0.7, 0.34 + R() * 0.25, w.z * w.strength * 0.7, 2.2 + R() * 1.8, 0.16 * big, (0.5 + R() * 0.55) * big, 0.3, 0.98, 0.98, 1, SMOKE); }
        } else if (o.type === 'fire') {
            s.acc += dt * 13 * Math.max(0.5, near);
            while (s.acc >= 1) { s.acc -= 1; const g = 0.12 + R() * 0.12, dr = 0.5 + 1.7 * w.strength;
                P.air.add(s.wx + rs() * 0.25, s.wy, s.wz + rs() * 0.25, rs() * 0.3, 1.9 + R() * 0.7, rs() * 0.3, w.x * dr, 1.0, w.z * dr, 3.4 + R() * 1.8, 0.3, 1.7 + R() * 1.1, 0.62, g, g, g * 1.06, SMOKE); }
        } else if (o.type === 'cannon') {
            _f.set(1, 0.12, 0).transformDirection(obj.matrixWorld);
            s.acc += dt * 46 * near;
            while (s.acc >= 1) { s.acc -= 1; const v = 5.5 + R() * 2.5;
                P.snow.add(s.wx, s.wy, s.wz, _f.x * v + rs() * 0.7, _f.y * v + 0.5 + rs() * 0.5, _f.z * v + rs() * 0.7, w.x * w.strength * 1.4 + _f.x * 0.5, -0.42, w.z * w.strength * 1.4 + _f.z * 0.5, 1.8 + R() * 1.6, 0.2, (0.8 + R() * 0.9) * big, 0.4, 1, 1, 1.05, POWDER, 0.1);
                if (R() < 0.5) grain(s.wx, s.wy, s.wz, _f.x * v + rs(), _f.y * v + 0.6 + rs() * 0.6, _f.z * v + rs(), 1.1, 0.02); }
        }
        return;
    }
    // ----- Fahrzeuge: Tempo aus der eigenen Bewegung -----
    obj.getWorldPosition(_v);
    const x = _v.x, y = _v.y, z = _v.z, D = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
    if (s.px == null) { s.px = x; s.py = y; s.pz = z; return; }
    const mx = x - s.px, my = y - s.py, mz = z - s.pz, v = Math.hypot(mx, my, mz) / Math.max(1e-3, dt); s.px = x; s.py = y; s.pz = z;
    if (v > 45) { s.sp = 0; return; }                  // versetzt, nicht gefahren
    const old = s.sp; s.sp += (v - s.sp) * Math.min(1, dt * 8); s.dv += ((s.sp - old) / Math.max(1e-3, dt) - s.dv) * Math.min(1, dt * 5);
    s.idle = v > 0.15 ? 0 : s.idle + dt;
    if (s.idle > 10 || D > (o.type === 'cat' ? 170 : 95)) return;     // Motor aus bzw. zu weit weg
    const near = (D < 45 ? 1 : D < 90 ? 0.55 : 0.3) * P.q, load = Math.min(1, Math.max(0, s.dv) * 0.5 + Math.max(0, my / Math.max(1e-3, dt)) * 0.35);
    const vx = mx / Math.max(1e-3, dt), vz = mz / Math.max(1e-3, dt), dr = 0.2 + 1.3 * w.strength;
    obj.getWorldQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(_q);
    const fx = _f.x, fz = _f.z;
    if (o.ex) {
        const cat = o.type === 'cat';
        s.acc += dt * (cat ? 13 + 16 * load : o.type === 'sled' ? 9 + 12 * load : 7 + 12 * load + s.sp * 3) * near;
        while (s.acc >= 1) {
            s.acc -= 1;
            const e = o.ex[(R() * o.ex.length) | 0]; _v.set(e[0], e[1], e[2]); obj.localToWorld(_v);
            if (cat) {                                 // Diesel: nach oben, unter Last dunkle Stöße
                const g = o.old ? 0.3 - 0.18 * load : 0.5 - 0.28 * load;
                P.air.add(_v.x, _v.y, _v.z, vx * 0.75 + rs() * 0.12, 1.5 + R() * 0.8 + load, vz * 0.75 + rs() * 0.12, w.x * dr, 0.5, w.z * dr, 1.5 + R() * 1.1, 0.055, 0.42 + R() * 0.35, (o.old ? 0.6 : 0.48) + 0.2 * load, g, g, g * 1.06, SMOKE);
            } else {                                   // kalte Luft: weißes Fähnchen dicht über dem Boden
                const b = o.old || o.type === 'sled', g = b ? 0.8 : 0.93, back = R() * dt;
                P.air.add(_v.x - vx * back, _v.y, _v.z - vz * back, vx * 0.55 - fx * 0.7 + rs() * 0.1, 0.1 + R() * 0.15, vz * 0.55 - fz * 0.7 + rs() * 0.1, w.x * dr * 0.7, 0.2, w.z * dr * 0.7, 0.6 + R() * 0.7, 0.04, 0.2 + R() * 0.2, (b ? 0.46 : 0.4) + 0.16 * load, g * 0.97, g, g * 1.06, SMOKE);
            }
        }
    }
    if (s.sp < 0.35 || P.mine === obj && o.type !== 'cat' || obj.userData.fxDry || !P.env.snowAt(x, z)) return;
    const hw = o.w * 0.5, bx = x + fx * o.z, bz = z + fz * o.z, go = Math.min(1, s.sp / (o.type === 'cat' ? 1.6 : 5));
    const rate = o.type === 'cat' ? 60 : o.type === 'sled' ? 60 : 12;
    s.acc2 += dt * rate * go * near;
    while (s.acc2 >= 1) {
        s.acc2 -= 1;
        const q = rs() * hw, px = bx + fz * q, pz = bz - fx * q, py = P.env.groundAt(px, pz) + 0.05;
        if (o.type === 'cat') {                        // Fräse: breiter, flacher Schleier und Körner
            powder(px, py, pz, vx * 0.4 - fx * (0.4 + R() * 0.7) + rs() * 0.3, 0.35 + R() * 0.5, vz * 0.4 - fz * (0.4 + R() * 0.7) + rs() * 0.3, 0.8 + R() * 0.7, 0.45 + R() * 0.4, 0.36);
            if (R() < 0.8) grain(px, py + 0.1, pz, vx * 0.5 - fx * R() * 1.2 + rs() * 0.4, 0.7 + R() * 0.9, vz * 0.5 - fz * R() * 1.2 + rs() * 0.4, 0.45, 0.022);
        } else if (o.type === 'sled') {                // Raupenband wirft nach hinten aus
            powder(px, py, pz, vx * 0.12 - fx * R() + rs() * 0.7, 0.5 + R() * 0.8, vz * 0.12 - fz * R() + rs() * 0.7, 0.8 + R() * 0.7, 0.34 + R() * 0.34, 0.42);
            if (R() < 0.7) grain(px, py, pz, vx * 0.2 - fx * 1.6 * R() + rs() * 0.5, 0.8 + R() * 1.3, vz * 0.2 - fz * 1.6 * R() + rs() * 0.5, 0.5, 0.024);
        } else powder(px, py, pz, vx * 0.35 + rs() * 0.4, 0.15 + R() * 0.2, vz * 0.35 + rs() * 0.4, 0.6 + R() * 0.5, 0.3 + R() * 0.25, 0.13);
    }
}

// ===== SCHNEEVERWEHUNGEN =====
// Das Schneetreiben am Boden rechnet das Schneematerial (`uSpin` in SnowSurface.js) – lange Tafeln sahen dort wie Kleckse aus.
// Hier kommt nur dazu, was sich vom Boden löst: ein Hauch über Kuppen und die Fahnen an Graten und Gipfeln.
function stepDrift(dt, camera, str, peaks) {
    const { env } = P, w = env.wind, c = camera.position;
    if (str < 0.04) return;
    P.acc += dt * 60 * str * P.q;
    if (P.acc >= 1) {
        camera.getWorldDirection(_f);
        // Blickpunkt am Boden: dort soll es wehen
        const low = Math.max(4, c.y - env.groundAt(c.x, c.z)), fl = Math.hypot(_f.x, _f.z) || 1e-3, reach = Math.min(420, Math.max(26, _f.y < -0.03 ? low * fl / -_f.y * 1.7 : 90 + low * 2));
        const hx = _f.x / fl, hz = _f.z / fl;
        while (P.acc >= 1) {
            P.acc -= 1;
            const r = 3 + (reach - 3) * Math.pow(R(), 1.4), a = rs() * r * 0.75;
            const x = c.x + hx * r - hz * a, z = c.z + hz * r + hx * a;
            const y = env.groundAt(x, z), sp = (3.2 + 5.5 * str) * (0.75 + 0.5 * R());
            const bump = y - 0.5 * (env.groundAt(x + w.x * 7, z + w.z * 7) + env.groundAt(x - w.x * 7, z - w.z * 7));
            if (R() > 0.35 + bump * 0.55 || !env.snowAt(x, z)) continue;
            const life = 1.3 + R() * 1.3, big = Math.min(5, Math.max(1, Math.hypot(x - c.x, y - c.y, z - c.z) / 42));
            const s1 = (0.5 + R() * 0.6) * big, y1 = env.groundAt(x + w.x * sp * life, z + w.z * sp * life), dy = (y1 - y) / life;
            if (dy > sp * 0.8) continue;
            P.drift.add(x, y + s1 * 0.22, z, w.x * sp, Math.max(dy, -sp * 0.5), w.z * sp, w.x * sp, Math.max(dy, -sp * 0.5) + 0.08, w.z * sp, life, s1 * 0.5, s1, 0.1 + 0.07 * Math.min(1, str), 1, 1, 1.05, STREAM, 0, 3 + R() * 1.5);
        }
    }
    if (!peaks || !env.crests.length) return;
    P.pAcc += dt * 52 * str;
    while (P.pAcc >= 1) {
        P.pAcc -= 1;
        // gewichtet: Gipfel öfter als Grate
        let k = R() * env.crestW, i = 0; while (i < env.crests.length - 1 && (k -= env.crests[i].w) > 0) i++;
        const q = env.crests[i], g = Math.min(1, q.w / 4), sp = 4.5 + 7 * str;
        if (!env.snowAt(q.x, q.z)) continue;
        P.drift.add(q.x + rs() * 1.6, q.y + 0.2, q.z + rs() * 1.6, w.x * sp * 0.7, 1.4 * R(), w.z * sp * 0.7, w.x * sp + rs() * 0.7, 0.5 + R() * 0.9 - 0.25, w.z * sp + rs() * 0.7, 2.4 + R() * 2.4 + g, 0.5 + 0.5 * g, 2.4 + R() * 2 + 2 * g, 0.3 + 0.2 * Math.min(1, str), 1.02, 1.02, 1.05, STREAM, 0, 2.3);
    }
}

/**
 * Je Bild, zuletzt vor dem Zeichnen. o: camera · day 0…1 · sunDir (Weltrichtung ZUR Sonne) · sunCol · blow (Stärke der Verwehungen) · tier (Qualitätsstufe)
 */
export function stepPuffs(dt, o) {
    if (!P) return;
    dt = Math.min(0.1, Math.max(0, dt));
    P.T += dt;
    if (P.T > 5000) { const s = P.T - 1; P.T = 1; P.air.shift(s); P.snow.shift(s); P.drift.shift(s); }
    P.q = [0.35, 0.45, 0.6, 0.8, 1, 1, 1][o.tier] ?? 1;
    const u = P.mat.uniforms;
    u.uT.value = P.T;
    u.uSunV.value.copy(o.sunDir).transformDirection(o.camera.matrixWorldInverse);
    u.uSunC.value.copy(o.sunCol).multiplyScalar(0.5 * o.day);
    u.uAmb.value.setRGB(0.25 + 0.4 * o.day, 0.29 + 0.36 * o.day, 0.39 + 0.33 * o.day);
    if (dt > 0) {
        const c = o.camera.position;
        for (let i = SRC.length - 1; i >= 0; i--) { stepSource(SRC[i], dt, c); if (SRC[i].out > 200) SRC.splice(i, 1); }
        stepDrift(dt, o.camera, o.blow, o.tier >= 3);
    }
    P.air.flush(); P.snow.flush(); P.drift.flush();
}
export const puffState = () => P && { T: P.T, air: P.air.live(), snow: P.snow.live(), drift: P.drift.live(), src: SRC.length, on: SRC.filter((s) => s.live).length, crests: P.env.crests.length, at: SRC.filter((s) => s.live && s.o.type === 'chimney').map((s) => [s.wx, s.wy, s.wz]) };
