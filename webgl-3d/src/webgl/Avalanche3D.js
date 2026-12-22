// ============================================================
// LAWINE (Dez. 2026 neu). Ablauf: Riss im Hang (Anrisskante) → das Schneebrett löst sich → Staubwolke und rollende Schollen laufen mit der
// Front hinunter → die Schollen bleiben als Lawinenkegel liegen, darunter ein aufgewühlter Schneewall.
//   Staub      EIN Instanz-Netz, Flug und Ausdehnung rechnet der Shader aus Geburtszeit und Tempo der Front
//   Schollen   EIN Instanz-Netz; jede hat ihren endgültigen Platz (`lumps`, die Raupen räumen sie) und rollt mit der Front dorthin
//   Wall       ein Gitter längs der Bahn, das mit der Front wächst und beim Räumen einsinkt
// ============================================================
import * as THREE from 'three';

export const AVA_WARN = 2.4;             // Sekunden zwischen „Wumm“ mit Riss und Abgang
const H1 = (n) => { const x = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d), y = Math.imul(x ^ (x >>> 15), 0x85ebca6b); return ((y ^ (y >>> 13)) >>> 0) / 4294967296; };
/** Anteil der Bahn, den die Front nach u = 0…1 der Laufzeit erreicht: fährt an, schießt, läuft aus. */
export const avaFront = (u) => { const c = Math.max(0, Math.min(1, u)); return 0.3 * c + 0.7 * c * c * (3 - 2 * c); };
const frontTime = (f) => { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (avaFront(m) < f) a = m; else b = m; } return (a + b) / 2; };

const _nv = new THREE.Vector3(), _nw = new THREE.Vector3();
let _puff = null;
function puffTexture() {
    if (_puff) return _puff;
    const S = 128, d = new Uint8Array(S * S * 4), vn = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => H1(((a % p) + p) % p * 131 + (((b % p) + p) % p) * 7919 + p); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, a = 0.5; for (let o = 0, f = 4; o < 5; o++, f *= 2, a *= 0.55) s += a * vn(x / S * f, y / S * f, f); const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.min(255, s * 255); d[i + 3] = 255; }
    _puff = new THREE.DataTexture(d, S, S); _puff.wrapS = _puff.wrapT = THREE.RepeatWrapping; _puff.magFilter = THREE.LinearFilter; _puff.minFilter = THREE.LinearMipmapLinearFilter; _puff.generateMipmaps = true; _puff.needsUpdate = true;
    return _puff;
}

/**
 * @param o pts: Bahn in Rasterkoordinaten · width: halbe Breite · dur: Laufzeit · at(gx, gy) → Vector3 (Boden) · tile · dust: Menge 0…1 · trees: Zahl mitgerissener Stämme
 */
export function createAvalancheFx({ pts, width, dur, at, tile, dust = 1, look = null }) {
    const group = new THREE.Group(), n = pts.length - 1, V = THREE.Vector3;
    const pathAt = (f) => { const q = Math.max(0, Math.min(1, f)) * n, i = Math.min(n - 1, Math.floor(q)), k = q - i, a = pts[i], b = pts[i + 1], p = pts[Math.max(0, i - 2)], r = pts[Math.min(n, i + 3)], l = Math.hypot(r.gx - p.gx, r.gy - p.gy) || 1; return { gx: a.gx + (b.gx - a.gx) * k, gy: a.gy + (b.gy - a.gy) * k, tx: (r.gx - p.gx) / l, ty: (r.gy - p.gy) / l }; };
    const wide = (f) => width * (0.72 + 0.2 * Math.sin(f * 9 + pts[0].gx) + 0.55 * Math.max(0, f - 0.45));
    const spot = (f, side) => { const p = pathAt(f), w = side * wide(f); return { gx: p.gx - p.ty * w, gy: p.gy + p.tx * w }; };

    // ===== ANRISSKANTE =====
    const crack = new THREE.Group(), cp = [], cc = [], blue = new THREE.Color(0x86a3c2), lite = new THREE.Color(0xf6f9fd), M = 26;
    {
        const row = []; for (let i = 0; i <= M; i++) { const s = i / M * 2 - 1, up = 1.5 * (1 - s * s) + (H1(i * 7 + 3) - 0.5) * 0.9, p = pathAt(0), w = s * width * 1.35, gx = p.gx - p.ty * w - p.tx * up, gy = p.gy + p.tx * w - p.ty * up, h = 0.75 * Math.pow(1 - Math.abs(s), 0.35) * (0.8 + 0.4 * H1(i)), q = at(gx, gy).clone(), r = at(gx - p.tx * 1.6, gy - p.ty * 1.6).clone(); row.push([q, h, r]); }
        const tri = (a, b, c, col) => { cp.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) cc.push(col.r, col.g, col.b); }, P = (v, y) => [v.x, v.y + y, v.z];
        for (let i = 0; i < M; i++) { const [a, ha, ra] = row[i], [b, hb, rb] = row[i + 1], c = H1(i * 5) > 0.5 ? blue : blue.clone().lerp(lite, 0.25); tri(P(a, -0.1), P(b, -0.1), P(b, hb), c); tri(P(a, -0.1), P(b, hb), P(a, ha), c); tri(P(a, ha), P(b, hb), P(rb, 0.02), lite); tri(P(a, ha), P(rb, 0.02), P(ra, 0.02), lite); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, emissive: 0x8fa4bd, emissiveIntensity: 0.18 })); m.castShadow = m.receiveShadow = true; crack.add(m); crack.userData.max = M * 12; group.add(crack);
    }

    // ===== SCHOLLEN =====
    const lumps = [];
    for (let k = 0, N = Math.round(560 + n * 10); k < N; k++) {
        const r0 = H1(k * 3 + 1), r1 = H1(k * 3 + 2), r2 = H1(k * 3 + 3), f = k % 9 === 0 ? 0.12 + r0 * 0.4 : 0.42 + 0.58 * Math.pow(r0, 0.8), side = (r1 * 2 - 1) * (0.92 - 0.35 * Math.max(0, f - 0.9) * 10 * Math.abs(r1 * 2 - 1)), q = spot(f, side);
        const big = Math.pow(r2, 3);
        lumps.push({ gx: q.gx, gy: q.gy, f, side, s: (0.15 + 0.24 * r2 + 0.26 * big) * (0.7 + 0.5 * f), ry: r1 * 6.28, rx: (r2 - 0.5) * 1.1, rz: (r0 - 0.5) * 1.1, lag: 0.015 + r1 * 0.07, spin: 3 + r2 * 5, on: true, rest: false });
    }
    // eckige Schneeblöcke: Quader mit verzogenen Ecken – runde Kugeln sahen aus wie Schaum
    const bg = new THREE.BoxGeometry(1.5, 0.9, 1.2, 2, 2, 2).toNonIndexed(), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), s = Math.round(x * 10) * 37 + Math.round(y * 10) * 101 + Math.round(z * 10) * 211, k = 0.86 + 0.26 * H1(s), c = 0.72 / Math.max(0.5, Math.hypot(x / 1.5, y / 0.9, z / 1.2) * 1.25) * 0.45 + 0.55; bp.setXYZ(i, x * k * c, y * (0.88 + 0.22 * H1(s + 9)) * c, z * k * c); } bg.deleteAttribute('uv'); bg.computeVertexNormals(); bg.scale(0.68, 0.72, 0.68);
    { const nn = bg.attributes.normal; for (let i = 0; i < nn.count; i++) { _nv.set(bp.getX(i), bp.getY(i) * 1.6, bp.getZ(i)).normalize().multiplyScalar(1.1).add(_nw.fromBufferAttribute(nn, i)).normalize(); nn.setXYZ(i, _nv.x, _nv.y, _nv.z); } }      // halb runde, halb flache Normalen: gepresster Schnee statt Stein
    const snow = new THREE.MeshStandardMaterial({ color: 0xf6f9fd, roughness: 1, emissive: 0xc6c9d2, emissiveIntensity: 0.44 });
    const inst = new THREE.InstancedMesh(bg, snow, lumps.length); inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; group.add(inst);
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V(), _p = new V(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), _c = new THREE.Color();
    lumps.forEach((q, i) => { inst.setMatrixAt(i, ZERO); inst.setColorAt(i, _c.setHSL(0.6, 0.35, 0.92 + 0.08 * H1(i * 11))); });
    const setLump = (q, i, f, roll, hop) => { const w = spot(f, q.side), g = at(w.gx, w.gy); _e.set(q.rx + roll, q.ry, q.rz + roll * 0.4); _q.setFromEuler(_e); _p.set(g.x, g.y + q.s * 0.22 + hop + (q.f > 0.5 ? wallH(q.f, q.side) * 0.75 : 0) * (roll ? 0 : 1), g.z); inst.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(q.s))); };

    // ===== WALL =====
    // Höhe des Schneewalls (Welt): wächst zum Auslauf, unruhige Oberfläche, runder Zungenrand
    const A = Math.max(24, Math.round(n * 1.6)), C = 16;
    function wallH(f, side) { const s = Math.abs(side), t = Math.max(0, Math.min(1, (f - 0.36) / 0.3)), toe = Math.max(0, 1 - Math.pow(Math.max(0, (f - 0.86) / 0.17), 2) - s * s * Math.max(0, (f - 0.8) * 3)); return (0.1 + 0.8 * t * t * (3 - 2 * t)) * Math.sqrt(Math.max(0, 1 - Math.pow(s, 3.2))) * toe; }
    const wp = new Float32Array((A + 1) * (C + 1) * 3), wh = new Float32Array((A + 1) * (C + 1)), wf = new Float32Array(wh.length), wc = new Float32Array(wp.length), wi = [], wg = [];
    for (let a = 0; a <= A; a++) for (let c = 0; c <= C; c++) {
        const i = a * (C + 1) + c, f = 0.03 + 1.0 * a / A, side = (c / C * 2 - 1) * 1.04, q = spot(Math.min(1, f), side), over = Math.max(0, f - 1) * n, p = pathAt(1); if (over) { q.gx += p.tx * over; q.gy += p.ty * over; }
        const g = at(q.gx, q.gy), r = H1(i * 13 + 5), r2 = H1((a >> 1) * 97 + (c >> 1) * 31), h = wallH(f, side) * (0.6 + 0.5 * r + 0.35 * r2) - 0.09; wh[i] = h; wf[i] = f; wg.push(q.gx, q.gy);
        wp[i * 3] = g.x; wp[i * 3 + 1] = g.y + h; wp[i * 3 + 2] = g.z; const v = 0.86 + 0.14 * r; wc[i * 3] = v * 0.95; wc[i * 3 + 1] = v * 0.975; wc[i * 3 + 2] = v;
        if (a && c) wi.push(i, i - 1, i - C - 2, i, i - C - 2, i - C - 1);
    }
    const wgeo = new THREE.BufferGeometry(); wgeo.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wgeo.setAttribute('color', new THREE.BufferAttribute(wc, 3)); wgeo.setAttribute('aH', new THREE.BufferAttribute(wh, 1)); wgeo.setAttribute('aF', new THREE.BufferAttribute(wf, 1)); wgeo.setIndex(wi); wgeo.computeVertexNormals();
    { const nn = wgeo.attributes.normal; if (nn.getY((A >> 1) * (C + 1) + (C >> 1)) < 0) { for (let i = 0; i < wi.length; i += 3) { const t = wi[i]; wi[i] = wi[i + 1]; wi[i + 1] = t; } wgeo.setIndex(wi); wgeo.computeVertexNormals(); } }
    const uF = { value: 0 }, wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0xa9b9cc, emissiveIntensity: 0.22 });
    wmat.onBeforeCompile = (s) => { s.uniforms.uF = uF; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH, aF; uniform float uF;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= (aH + 0.25) * (1.0 - smoothstep(aF, aF + 0.07, uF));'); };
    const wall = new THREE.Mesh(wgeo, wmat); wall.receiveShadow = true; wall.visible = false; group.add(wall);

    // ===== STAUBWOLKE =====
    const NP = Math.round(90 + 190 * dust), aB = new Float32Array(NP * 4), aD = new Float32Array(NP * 4), aR = new Float32Array(NP * 4), len = Math.max(1, n * 1.5 * tile);
    for (let i = 0; i < NP; i++) {
        const f = Math.pow((i + H1(i)) / NP, 0.85), side = (H1(i * 5 + 1) * 2 - 1) * 0.95, w = spot(f, side), g = at(w.gx, w.gy), p = pathAt(f), u = frontTime(f), v = (avaFront(Math.min(1, u + 0.02)) - avaFront(Math.max(0, u - 0.02))) / 0.04 * len / dur;
        aB.set([g.x, g.y, g.z, u * dur], i * 4); const sp = v * (0.75 + 0.5 * H1(i * 9)) + 0.8; aD.set([p.tx * sp - p.ty * side * 1.6, 0.9 + 2.2 * H1(i * 3 + 7) + v * 0.12, p.ty * sp + p.tx * side * 1.6, 3.8 + 3.6 * H1(i * 17)], i * 4); aR.set([H1(i * 21), 1.1 + 1.5 * H1(i * 23) + v * 0.05, H1(i * 29), 0.6 + 0.4 * H1(i * 31)], i * 4);
    }
    const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.instanceCount = NP;
    pg.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); pg.setAttribute('aD', new THREE.InstancedBufferAttribute(aD, 4)); pg.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 4));
    const U = { uT: { value: 0 }, uTex: { value: puffTexture() }, uSun: { value: new V(0.4, 0.8, 0.3) }, uLit: { value: new THREE.Color(0.9, 0.92, 0.95) }, uSha: { value: new THREE.Color(0.42, 0.52, 0.68) }, uWind: { value: new V() } };
    const cloud = new THREE.Mesh(pg, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: U,
        vertexShader: /* glsl */`
            attribute vec4 aB, aD, aR; uniform float uT; uniform vec3 uWind; varying vec2 vUv, vP; varying float vA, vH, vR; varying vec3 vX, vY, vZ;
            void main() {
                float age = uT - aB.w, life = aD.w, k = clamp(age / life, 0.0, 1.0);
                if (age <= 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                float tau = 1.25; vec3 c = aB.xyz + vec3(aD.x, 0.0, aD.z) * tau * (1.0 - exp(-age / tau)) + uWind * age * 0.6;
                float r = aR.y * (0.55 + 1.9 * sqrt(k));
                c.y += r * 0.45 + aD.y * (1.0 - exp(-age * 0.8)) * 1.15;
                vec4 mv = viewMatrix * vec4(c, 1.0); float d = -mv.z;
                float an = aR.x * 6.28 + age * (aR.z - 0.5) * 0.5, cs = cos(an), sn = sin(an);
                vP = position.xy; vUv = mat2(cs, sn, -sn, cs) * position.xy * 0.24 + aR.xz * 7.0;
                mv.xy += position.xy * r; gl_Position = projectionMatrix * mv;
                vX = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vY = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vZ = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
                vH = c.y + position.y * r - aB.y + dot(aD.xz, aD.xz) * 0.0; vR = k;
                vA = aR.w * smoothstep(0.0, 0.25, age) * pow(1.0 - k, 1.3) * smoothstep(1.5, 7.0, d);
            }`,
        fragmentShader: /* glsl */`
            uniform sampler2D uTex; uniform vec3 uSun, uLit, uSha; varying vec2 vUv, vP; varying float vA, vH, vR; varying vec3 vX, vY, vZ;
            void main() {
                float d = length(vP); if (d > 1.0) discard;
                float t = texture2D(uTex, vUv).r, t2 = texture2D(uTex, vUv * 2.3 + 0.37).r, nz = t * 0.68 + t2 * 0.32;
                float a = smoothstep(0.0, 0.55, (1.0 - d) * 1.25 + (nz - 0.5) * (1.5 + vR) - 0.12) * vA * smoothstep(-0.3, 0.9, vH);
                if (a < 0.006) discard;
                vec2 q = vP + (vec2(t, t2) - 0.5) * 1.5; float z = sqrt(max(0.05, 1.0 - min(0.95, dot(q, q))));
                vec3 N = normalize(vec3(q, z)), S = vec3(dot(uSun, vX), dot(uSun, vY), dot(uSun, vZ));
                float l = clamp(dot(N, S) * 0.55 + 0.45, 0.0, 1.0); l = clamp(l * (0.7 + nz * 0.6), 0.0, 1.0);
                gl_FragColor = vec4(mix(uSha, uLit, l), a);
            }`
    })); cloud.frustumCulled = false; cloud.renderOrder = 7; cloud.visible = false; group.add(cloud);

    if (look) [snow, wmat, crack.children[0].material].forEach((m, i) => { const own = i === 1 ? m.onBeforeCompile : null; look(m, 'snow-look-ava' + i); m.emissiveIntensity *= i === 2 ? 0.8 : i ? 0.5 : 0.95; if (own) { const l = m.onBeforeCompile; m.onBeforeCompile = (s) => { own(s); l(s); }; } });        // Schattenton und Dunst wie die Schneedecke
    let dirty = false, dirtyT = 0, settled = false;
    return {
        group, lumps, pathAt, wide, spot,
        /** Höhe des Schneewalls über dem Gelände an einer Rasterstelle (0 neben dem Kegel) – für alle, die darauf laufen. */
        topAt(gx, gy) {
            let bd = Infinity, bi = 0; for (let i = 0; i <= n; i++) { const dx = pts[i].gx - gx, dy = pts[i].gy - gy, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } }
            const p = pathAt(bi / n), al = (gx - pts[bi].gx) * p.tx + (gy - pts[bi].gy) * p.ty, f = bi / n + al / (1.5 * n), s = (-(gx - pts[bi].gx) * p.ty + (gy - pts[bi].gy) * p.tx) / wide(Math.min(1, f));
            if (Math.abs(s) > 1.03 || f < 0.03 || f > 1.03) return 0;
            const a = Math.min(A - 0.001, (f - 0.03) * A), c = Math.min(C - 0.001, (s / 1.04 + 1) / 2 * C), a0 = a | 0, c0 = c | 0, u = a - a0, w = c - c0, H = (i, j) => wh[i * (C + 1) + j];
            return Math.max(0, (H(a0, c0) * (1 - w) + H(a0, c0 + 1) * w) * (1 - u) + (H(a0 + 1, c0) * (1 - w) + H(a0 + 1, c0 + 1) * w) * u);
        },
        /** `t` = Sekunden seit dem Abgang (negativ = Riss läuft), `day` 0…1. */
        step(t, dt, { day, sun, wind }) {
            crack.children[0].geometry.setDrawRange(0, t < 0 ? Math.ceil(M * Math.min(1, (t + AVA_WARN) / 0.7)) * 12 : Infinity);
            if (t < 0) return;
            const f = avaFront(t / dur); uF.value = f - 0.05 + 0.2 * Math.max(0, Math.min(1, (t - dur + 1.2) / 1.6)); wall.visible = true; U.uT.value = t; cloud.visible = t < dur + 7.5;
            const k = 0.1 + 0.9 * day; U.uLit.value.setRGB(0.9 * k, 0.915 * k, 0.94 * k); U.uSha.value.setRGB(0.47 * k, 0.56 * k, 0.7 * k); if (sun) U.uSun.value.copy(sun).normalize(); if (wind) U.uWind.value.copy(wind);
            if (!settled) {
                settled = t > dur + 1.2;
                lumps.forEach((q, i) => { if (q.rest || !q.on) return; const x = f - q.lag * (1 - f * 0.6); if (settled || x >= q.f) { q.rest = true; setLump(q, i, q.f, 0, 0); } else if (x > 0) setLump(q, i, x, t * q.spin, Math.abs(Math.sin(t * q.spin * 0.7 + i)) * 0.45 * q.s); });
                inst.instanceMatrix.needsUpdate = true;
            }
            if (dirty && (dirtyT -= dt) <= 0) { dirty = false; wgeo.attributes.position.needsUpdate = true; wgeo.computeVertexNormals(); }
        },
        /** Räumen: Schollen im Umkreis verschwinden, der Wall sinkt ein. Liefert die Zahl der geräumten Schollen. */
        clear(gx, gy, r, k = 1) {      // k < 1 = der Wall sinkt nur um diesen Anteil ein (graben)
            let m = 0; const r2 = r * r;
            for (let i = 0; i < lumps.length; i++) { const q = lumps[i]; if (!q.on) continue; const dx = q.gx - gx, dy = q.gy - gy; if (dx * dx + dy * dy > r2) continue; q.on = false; inst.setMatrixAt(i, ZERO); m++; }
            let any = false; const R = r + 0.5;
            for (let i = 0; i < wh.length; i++) { if (wh[i] <= -0.29) continue; const dx = wg[i * 2] - gx, dy = wg[i * 2 + 1] - gy; if (dx * dx + dy * dy > R * R) continue; const to = k < 1 ? Math.min(wh[i], wh[i] * (1 - k)) : -0.3; wp[i * 3 + 1] -= wh[i] - to; wh[i] = to; any = true; }
            if (m) inst.instanceMatrix.needsUpdate = true; if (any && !dirty) { dirty = true; dirtyT = 0.25; }
            return m;
        },
        dispose() { crack.children[0].geometry.dispose(); crack.children[0].material.dispose(); bg.dispose(); snow.dispose(); inst.dispose(); wgeo.dispose(); wmat.dispose(); pg.dispose(); cloud.material.dispose(); }
    };
}
