// NEBELFETZEN: kleine, flaue Wolken- und Nebelfelder, die langsam durch die Berge ziehen. Jedes Feld ist ein Haufen
// weicher, flacher Tafeln, die sich zur Kamera drehen; es entsteht an einem Hang, zieht mit dem Wind, löst sich auf
// und entsteht woanders neu. Gegen die Sonne gesehen leuchtet der Dunst auf (das Licht „scheint durch“).
// EIN Netz, ein Zeichenaufruf; die Lage der Felder steht in einem Uniform-Feld.
import * as THREE from 'three';

const FIELDS = 9, PUFFS = 30;      // viele kleine Tafeln statt weniger großer (die großen las man als einzelne Flecken)

/**
 * @param spot () => { x, y, z } | null – neuer Ort für ein Feld (Mitte, schon über dem Boden)
 */
export function makeMist(spot) {
    const n = FIELDS * PUFFS;
    const pos = new Float32Array(n * 4 * 3), off = new Float32Array(n * 4 * 3), seed = new Float32Array(n * 4 * 3), fi = new Float32Array(n * 4), idx = [];
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < n; i++) {
        const f = Math.floor(i / PUFFS), k = (i % PUFFS) / (PUFFS - 1);
        // längliche Bank: die Tafeln liegen entlang einer leicht gekrümmten Linie, in der Mitte dichter
        const a = (k - 0.5) * 2, ox = a * (34 + Math.random() * 12), oz = (Math.random() - 0.5) * 20 + a * a * 10, oy = (Math.random() - 0.5) * 6;
        const s0 = Math.random(), s1 = 10 + Math.random() * 11 * (1 - 0.5 * Math.abs(a)), s2 = Math.random();
        for (let c = 0; c < 4; c++) {
            const j = (i * 4 + c) * 3;
            pos[j] = C[c][0]; pos[j + 1] = C[c][1]; pos[j + 2] = 0;
            off[j] = ox; off[j + 1] = oy; off[j + 2] = oz;
            seed[j] = s0; seed[j + 1] = s1; seed[j + 2] = s2;
            fi[i * 4 + c] = f;
        }
        idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aOff', new THREE.BufferAttribute(off, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aField', new THREE.BufferAttribute(fi, 1));
    geo.setIndex(idx);
    const fields = [];
    for (let i = 0; i < FIELDS; i++) fields.push(new THREE.Vector4(0, -9999, 0, 0));
    const rot = new Float32Array(FIELDS * 2);
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: {
            uT: { value: 0 }, uField: { value: fields }, uRot: { value: rot }, uSun: { value: new THREE.Vector3(0, 1, 0) },
            uTint: { value: new THREE.Color(0xffffff) }, uGlow: { value: new THREE.Color(0xffe2b0) }, uAmt: { value: 1 }
        },
        vertexShader: /* glsl */`
            attribute vec3 aOff, aSeed; attribute float aField;
            uniform float uT; uniform vec4 uField[${FIELDS}]; uniform float uRot[${FIELDS * 2}]; uniform vec3 uSun;
            varying vec2 vUv; varying float vA, vSun, vS;
            void main() {
                int f = int(aField + 0.5);
                vec4 F = uField[f];
                float cs = uRot[f * 2], sn = uRot[f * 2 + 1];
                vec3 o = aOff;
                // die Tafeln wandern langsam gegeneinander und atmen
                o.x += sin(uT * 0.05 + aSeed.x * 31.0) * 3.0; o.z += cos(uT * 0.04 + aSeed.z * 17.0) * 2.5; o.y += sin(uT * 0.07 + aSeed.z * 9.0) * 0.7;
                vec3 c = F.xyz + vec3(o.x * cs - o.z * sn, o.y, o.x * sn + o.z * cs);
                float r = aSeed.y * (0.85 + 0.15 * sin(uT * 0.09 + aSeed.x * 12.0));
                vec4 mv = viewMatrix * vec4(c, 1.0);
                mv.xy += position.xy * vec2(r, r * 0.5);
                gl_Position = projectionMatrix * mv;
                vUv = position.xy; vS = aSeed.x;
                float dist = -mv.z;
                // nah vor der Kamera und in der Ferne ausblenden
                vA = F.w * smoothstep(18.0, 70.0, dist) * (1.0 - smoothstep(700.0, 1200.0, dist));
                vec3 vd = normalize(c - cameraPosition);
                vSun = max(0.0, dot(vd, uSun));
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uTint, uGlow; uniform float uT, uAmt;
            varying vec2 vUv; varying float vA, vSun, vS;
            void main() {
                float d = length(vUv);
                float a = 1.0 - smoothstep(0.0, 1.0, d); a = a * a * (3.0 - 2.0 * a);
                // ausgefranster Rand: zwei langsame Wellen quer durch die Tafel
                a *= 0.72 + 0.28 * sin(vUv.x * 4.3 + vS * 40.0 + uT * 0.06) * sin(vUv.y * 3.1 - vS * 23.0);
                a *= vA * uAmt * 0.42;
                if (a < 0.003) discard;
                float g = pow(vSun, 5.0);
                vec3 col = uTint + uGlow * (0.25 * vSun * vSun + 0.9 * g);
                gl_FragColor = vec4(col, min(0.7, a * (1.0 + 0.9 * g)));
            }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 6;
    // Zustand je Feld: Alter, Lebensdauer, Ort
    const st = [];
    for (let i = 0; i < FIELDS; i++) st.push({ t: 0, life: 0, wait: Math.random() * 40, on: false, v: 0.6 + Math.random() * 0.7, vy: 0 });
    const spawn = (i, early) => {
        const s = st[i], p = spot();
        if (!p) { s.wait = 8; return; }
        fields[i].set(p.x, p.y, p.z, 0);
        const a = Math.random() * Math.PI; rot[i * 2] = Math.cos(a); rot[i * 2 + 1] = Math.sin(a);
        s.on = true; s.life = 70 + Math.random() * 90; s.t = early ? Math.random() * s.life * 0.7 : 0; s.vy = (Math.random() - 0.35) * 0.12;
    };
    let last = null, first = true;
    /** amount 0…1 = wie viel Nebel überhaupt (Wetter, Tageszeit), wind = { x, z, strength } */
    mesh.userData.update = (t, wind, amount, sunDir, tint, glow) => {
        const dt = last == null ? 0 : Math.min(0.5, Math.max(0, t - last)); last = t;
        mesh.visible = amount > 0.02;
        if (!mesh.visible) return;
        const u = mat.uniforms;
        u.uT.value = t % 20000; u.uAmt.value = amount; u.uSun.value.copy(sunDir); u.uTint.value.copy(tint); u.uGlow.value.copy(glow);
        const sp = 1.2 + 4.5 * (wind.strength || 0);
        for (let i = 0; i < FIELDS; i++) {
            const s = st[i];
            if (!s.on) { s.wait -= dt; if (first || s.wait <= 0) spawn(i, first); continue; }
            s.t += dt;
            const F = fields[i];
            F.x += wind.x * sp * s.v * dt; F.z += wind.z * sp * s.v * dt; F.y += s.vy * dt;
            const k = s.t / s.life;
            F.w = Math.min(1, k * 6) * Math.min(1, (1 - k) * 5);
            if (k >= 1) { s.on = false; s.wait = 6 + Math.random() * 30; F.w = 0; }
        }
        first = false;
    };
    mesh.userData.fields = fields;
    mesh.userData.respawn = () => { first = true; for (const s of st) s.on = false; };
    return mesh;
}
