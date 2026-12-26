// ============================================================
// FACKELABFAHRT UND FEUERWERK
//
// Nach Einbruch der Dunkelheit fahren die Skilehrer mit Fackeln in einer langen Schlange über die Piste ins Tal, unten
// stellen sie sich im Halbkreis auf, darüber geht ein Feuerwerk hoch. Sparsam: alle Fackelträger EIN Instanz-Netz, alle
// Flammen EIN Punkte-Netz, alle Lichtflecken im Schnee EIN Instanz-Netz, das Feuerwerk EIN Punkte-Netz, dessen Funken
// der Eckpunkt-Shader rechnet (geschrieben wird nur beim Abschuss). Echte Lichter gibt es nicht – jedes neue Licht
// würde alle Materialien neu übersetzen.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const N = 26;                    // Fackelträger
const GAP = 1.75;                // Abstand in der Schlange (Einheiten)
const F_MAX = 6000;              // Funken-Vorrat
const HAND = 0.3;                // Länge der Fackel über der Faust

/** Eine Figur aus Gruppen zu EINEM Netz mit Eckfarben zusammenfassen (Weltlage der Teile, unsichtbare Zweige fehlen). */
function bakeStatic(fig) {
    fig.updateMatrixWorld(true);
    const geos = [];
    const walk = (o) => {
        if (!o.visible) return;
        if (o.isMesh && !Array.isArray(o.material)) {
            const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
            const n = g.attributes.position.count, c = o.material.color, own = o.material.vertexColors && g.attributes.color, a = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) { a[i * 3] = own ? own.getX(i) : c.r; a[i * 3 + 1] = own ? own.getY(i) : c.g; a[i * 3 + 2] = own ? own.getZ(i) : c.b; }
            for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
            g.setAttribute('color', new THREE.BufferAttribute(a, 3));
            geos.push(g);
        }
        for (const k of o.children) walk(k);
    };
    walk(fig);
    return mergeGeometries(geos, false);
}

/**
 * deps: scene · onShell({ x, y, z, up, big, willow, crackle }) = Rakete steigt auf (für den Ton) · groundAt(x, z) = Fahrfläche · makeBearer() = Figur mit userData.armL/armR/legL/legR (für die Fackelträger)
 */
export function createNightShow({ scene, groundAt, makeBearer, onShell = null }) {
    let T = 0, run = null, B = null;
    const jobs = [];
    const uni = { uT: { value: 0 }, uPx: { value: 700 }, uK: { value: 1 } };

    // ---------- Feuerwerk ----------
    const at = (n) => { const a = new THREE.BufferAttribute(new Float32Array(F_MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    let fw = null, head = 0, lastEnd = -1;
    const buildFw = () => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', at(3)); g.setAttribute('aV', at(3)); g.setAttribute('aC', at(3)); g.setAttribute('aL', at(4));
        for (let i = 0; i < F_MAX; i++) g.attributes.aL.setXYZW(i, -99, 0.01, 1, 0.1);
        const m = new THREE.ShaderMaterial({
            uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            // aL: Geburt, Lebensdauer, Luftwiderstand, Größe
            vertexShader: `uniform float uT, uPx; attribute vec3 aV, aC; attribute vec4 aL; varying vec4 vC;
                void main() {
                    float a = uT - aL.x, u = a / aL.y;
                    if (a < 0.0 || u > 1.0) { gl_Position = vec4(0.0, 0.0, 9.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); return; }
                    vec3 p = position + aV * (1.0 - exp(-aL.z * a)) / aL.z;
                    p.y -= 1.5 * a * a / (1.0 + aL.z * a * 0.6);
                    vec4 mv = modelViewMatrix * vec4(p, 1.0);
                    gl_Position = projectionMatrix * mv;
                    float px = aL.w * uPx / max(1.0, -mv.z);
                    gl_PointSize = clamp(px, 1.6, 120.0);
                    float tw = u > 0.55 ? 0.55 + 0.45 * sin(uT * 38.0 + position.x * 7.0 + aV.y * 31.0) : 1.0;      // gegen Ende flackern
                    vC = vec4(mix(vec3(1.0, 0.96, 0.85), aC, smoothstep(0.0, 0.12, u)), pow(1.0 - u, 1.3) * tw * min(1.0, px / 1.6 + 0.35));
                }`,
            fragmentShader: `uniform float uK; varying vec4 vC;
                void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6);
                    gl_FragColor = vec4(vC.rgb * (1.0 + 0.8 * a), a * vC.a * uK); }`
        });
        fw = new THREE.Points(g, m); fw.frustumCulled = false; fw.renderOrder = 6; scene.add(fw);
    };
    const spark = (x, y, z, vx, vy, vz, c, birth, life, drag, size) => {
        const A = fw.geometry.attributes, i = head; head = (head + 1) % F_MAX;
        A.position.setXYZ(i, x, y, z); A.aV.setXYZ(i, vx, vy, vz); A.aC.setXYZ(i, c.r, c.g, c.b); A.aL.setXYZW(i, birth, life, drag, size);
        lastEnd = Math.max(lastEnd, birth + life);
    };
    const COL = [0xff3b4e, 0xffb020, 0x3fa9ff, 0x46e08a, 0xc26bff, 0xff7ad0, 0xf4f7ff].map(h => new THREE.Color(h)), GOLD = new THREE.Color(0xffa63d);
    const shell = (x, y, z, big) => {
        const H = (19 + Math.random() * 13) * big, dx = (Math.random() - 0.5) * 7, dz = (Math.random() - 0.5) * 7, up = 1.15;
        for (let k = 0; k < 16; k++) { const f = k / 16, e = 1 - (1 - f) * (1 - f); spark(x + dx * f, y + H * e, z + dz * f, (Math.random() - 0.5) * 0.6, -0.8, (Math.random() - 0.5) * 0.6, GOLD, T + f * up, 0.5, 1, 0.28); }
        const bx = x + dx, by = y + H, bz = z + dz, b = T + up, kind = Math.random();
        const c1 = COL[(Math.random() * COL.length) | 0], c2 = COL[(Math.random() * COL.length) | 0];
        spark(bx, by, bz, 0, 0, 0, c1, b, 0.35, 1, 15 * big);                                       // Blitz beim Zerlegen
        const ring = kind > 0.8, willow = kind < 0.25, n = willow ? 150 : ring ? 90 : 200, V = (willow ? 13 : 19) * big;
        if (onShell) onShell({ x: bx, y: by, z: bz, up, big, willow, crackle: ring || Math.random() < 0.3 });
        const tilt = Math.random() * 6.28, ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let k = 0; k < n; k++) {
            let vx, vy, vz;
            if (ring) { const a = k / n * 6.283; vx = Math.cos(a); vy = Math.sin(a) * ct; vz = Math.sin(a) * st; }
            else { vy = 1 - 2 * (k + 0.5) / n; const r = Math.sqrt(1 - vy * vy), a = k * 2.39996; vx = Math.cos(a) * r; vz = Math.sin(a) * r; }
            const v = V * (0.9 + Math.random() * 0.2) * (!ring && !willow && k % 3 === 0 ? 0.55 : 1);
            spark(bx, by, bz, vx * v, vy * v, vz * v, willow ? GOLD : k % 3 === 0 && !ring ? c2 : c1, b, willow ? 3 + Math.random() : 1.7 + Math.random() * 0.7, willow ? 1.5 : 1.9, willow ? 0.6 : 0.85);
        }
        for (const k of ['position', 'aV', 'aC', 'aL']) fw.geometry.attributes[k].needsUpdate = true;
    };
    /** Feuerwerk über einer Stelle: `secs` Sekunden lang, zum Schluss dichter. */
    const fireworks = (x, z, secs = 18, big = 1) => { if (!fw) buildFw(); jobs.push({ x, z, y: groundAt(x, z), t: 0, secs, next: 0, big }); };

    // ---------- Fackelträger ----------
    const buildBearers = () => {
        const fig = makeBearer(), ud = fig.userData;
        fig.position.set(0, 0, 0); fig.rotation.set(0, 0, 0);
        if (ud.setStance) ud.setStance('ski', false);      // ohne Stöcke
        if (ud.torso) ud.torso.rotation.x = 0.12;
        ud.armR.rotation.set(-2.35, 0, 0.35); ud.armL.rotation.set(-0.5, 0, -0.45);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, HAND, 6), new THREE.MeshStandardMaterial({ color: 0x5b3a1e }));
        fig.updateMatrixWorld(true);
        const k0 = fig.scale.x || 1, hand = fig.worldToLocal(new THREE.Vector3(0, -0.27, 0).applyMatrix4(ud.armR.matrixWorld));      // die Figur ist skaliert
        stick.position.set(hand.x, hand.y + HAND * 0.35, hand.z); fig.add(stick);
        const fire = new THREE.Vector3(hand.x, hand.y + HAND * 0.9, hand.z).multiplyScalar(k0);
        const body = new THREE.InstancedMesh(bakeStatic(fig), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, emissive: 0xff8a30, emissiveIntensity: 0.05 }), N);
        body.frustumCulled = false; body.castShadow = false;
        // Lichtflecken im Schnee
        const pg = new THREE.CircleGeometry(1.9, 20).rotateX(-Math.PI / 2), pc = new Float32Array(pg.attributes.position.count * 3);
        for (let i = 0; i < pc.length / 3; i++) { const k = i === 0 ? 1 : 0; pc[i * 3] = k; pc[i * 3 + 1] = k * 0.5; pc[i * 3 + 2] = k * 0.16; }
        pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
        const pool = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
            depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), N);
        pool.frustumCulled = false; pool.renderOrder = 3;
        // Flammen: je Fackel ein weicher Schein und zwei Zungen
        const g = new THREE.BufferGeometry(), s = new Float32Array(N * 3 * 2);
        for (let i = 0; i < N; i++) { s.set([1.5, i], i * 6); s.set([0.3, i + 0.37], i * 6 + 2); s.set([0.2, i + 0.71], i * 6 + 4); }
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 9), 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
        const flame = new THREE.Points(g, new THREE.ShaderMaterial({
            uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: `uniform float uT, uPx; attribute vec2 aS; varying float vHalo, vF;
                void main() {
                    vHalo = step(1.0, aS.x); vF = 0.82 + 0.18 * sin(uT * 13.0 + aS.y * 9.0) * sin(uT * 7.3 + aS.y * 5.0);
                    vec3 p = position; if (vHalo < 0.5) p += vec3(sin(uT * 9.0 + aS.y * 11.0) * 0.02, 0.05 * vF + (0.3 - aS.x) * 0.9, 0.0);
                    vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
                    gl_PointSize = clamp(aS.x * vF * uPx / max(0.5, -mv.z), vHalo > 0.5 ? 5.0 : 2.2, 150.0);        // aus der Ferne bleibt eine Lichterkette
                }`,
            fragmentShader: `varying float vHalo, vF;
                void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d);
                    gl_FragColor = vHalo > 0.5 ? vec4(1.0, 0.42, 0.1, a * a * 0.42 * vF) : vec4(1.15, 0.42 + a * 0.5, 0.08 + a * a * 0.4, pow(a, 1.1) * 0.85); }`
        }), N);
        flame.frustumCulled = false; flame.renderOrder = 5;
        for (const o of [body, pool, flame]) { o.visible = false; o.userData.noLod = true; scene.add(o); }
        B = { body, pool, flame, fire };
    };
    const at0 = { x: 0, z: 0, dx: 0, dz: 1 };
    const sample = (s) => {
        const P = run.pts; let i = 0, hi = P.length - 1;
        while (hi - i > 1) { const m = (i + hi) >> 1; if (P[m].s <= s) i = m; else hi = m; }
        const a = P[i], b = P[hi], l = b.s - a.s || 1, u = Math.max(0, Math.min(1, (s - a.s) / l));
        at0.x = a.x + (b.x - a.x) * u; at0.z = a.z + (b.z - a.z) * u; at0.dx = (b.x - a.x) / l; at0.dz = (b.z - a.z) / l;
        return at0;
    };
    /** Fackelabfahrt über den Weg [{x, z} …] (oben → unten). `onEnd` = alle unten, Feuerwerk vorbei. */
    const torches = (path, { wide = 1.6, onEnd = null } = {}) => {
        if (run || path.length < 2) return false;
        const pts = []; let s = 0;
        path.forEach((p, i) => { if (i) { const d = Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z); if (d < 1e-3) return; s += d; } pts.push({ x: p.x, z: p.z, s }); });
        if (s < 15) return false;
        if (!B) buildBearers();
        run = { pts, len: s, v: Math.max(3, Math.min(8.5, s / 36)), t: 0, wide, onEnd, shot: false, done: 0, hold: 0 };
        for (const o of [B.body, B.pool, B.flame]) o.visible = true;
        return true;
    };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), nrm = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), f = new THREE.Vector3();
    const stop = () => { if (!run) return; const cb = run.onEnd; run = null; for (const o of [B.body, B.pool, B.flame]) o.visible = false; if (cb) cb(); };
    const stepRun = (dt) => {
        run.t += dt;
        const end = run.pts[run.pts.length - 1], fp = B.flame.geometry.attributes.position;
        sample(run.len); const ex = at0.dx, ez = at0.dz;
        // sind alle unten, stehen sie noch eine Weile und löschen dann die Fackeln
        const all = run.t * run.v - (N - 1) * GAP > run.len + 6;
        if (all) run.hold += dt;
        const out = Math.max(0, 1 - Math.max(0, run.hold - 20) / 2.5);
        for (let i = 0; i < N; i++) {
            const s = run.t * run.v - i * GAP;
            let x, z, yaw, lean = 0, k = Math.min(1, Math.max(0, s + 0.6)) * out;
            const sD = Math.min(Math.max(0, s), run.len);
            sample(sD);
            // gemeinsame Schwünge: alle fahren in derselben Spur, unten laufen sie aus
            const fade = Math.min(1, sD / 8, (run.len - sD) / 8), w = 0.3, lat = Math.sin(sD * w) * run.wide * fade, dl = Math.cos(sD * w) * run.wide * w * fade;
            x = at0.x - at0.dz * lat; z = at0.z + at0.dx * lat; yaw = Math.atan2(at0.dx - at0.dz * dl, at0.dz + at0.dx * dl); lean = Math.sin(sD * w) * 0.22 * fade;
            if (s > run.len) {
                // Aufstellung im Halbkreis, Blick zurück zum Hang
                const a = ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / (N / 2) * 1.45, R = 6.5, u0 = Math.min(1, (s - run.len) / 8), u = u0 * u0 * (3 - 2 * u0);
                const cx = end.x - ex * 3, cz = end.z - ez * 3, tx = cx + (ex * Math.cos(a) - ez * Math.sin(a)) * R, tz = cz + (ez * Math.cos(a) + ex * Math.sin(a)) * R;
                const go = Math.atan2(tx - x, tz - z), back = Math.atan2(cx - tx, cz - tz);
                x += (tx - x) * u; z += (tz - z) * u;
                const c = Math.max(0, (u0 - 0.7) / 0.3); let d = back - go; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw = go + d * c; lean = 0;
            }
            const y = groundAt(x, z);
            pos.set(x, y + 0.05, z);
            q.setFromAxisAngle(UP, yaw).multiply(q2.setFromAxisAngle(Z, lean));
            B.body.setMatrixAt(i, m4.compose(pos, q, scl.setScalar(Math.max(0.0001, k > 0.02 ? 1 : 0))));
            f.copy(B.fire).applyQuaternion(q).add(pos); if (k <= 0.02) f.y -= 500;
            for (let j = 0; j < 3; j++) fp.setXYZ(i * 3 + j, f.x, f.y - (1 - k) * 0.2, f.z);
            const e = 0.8; nrm.set(groundAt(x - e, z) - groundAt(x + e, z), 2 * e, groundAt(x, z - e) - groundAt(x, z + e)).normalize();
            q2.setFromUnitVectors(UP, nrm); pos.y = y + 0.14;
            B.pool.setMatrixAt(i, m4.compose(pos, q2, scl.setScalar(Math.max(0.0001, k * (0.92 + 0.08 * Math.sin(T * 11 + i * 2.1))))));
        }
        B.body.instanceMatrix.needsUpdate = true; B.pool.instanceMatrix.needsUpdate = true; fp.needsUpdate = true;
        if (!run.shot && run.t * run.v > run.len + 8) { run.shot = true; fireworks(end.x + ex * 16, end.z + ez * 16, 22); }
        if (out <= 0) stop();
    };

    /** Weg weich gemittelt (Knicke der Piste wackeln sonst im Bild), unten geradeaus verlängert. */
    const soft = (s, w = 14) => {
        let x = 0, z = 0, y = 0; const e = run.pts[run.pts.length - 1];
        for (let k = -4; k <= 4; k++) { const v = Math.max(0, s + k * w / 4), over = Math.max(0, v - run.len); sample(Math.min(v, run.len)); let px = at0.x, pz = at0.z; if (over) { sample(run.len); px = e.x + at0.dx * over; pz = e.z + at0.dz * over; } x += px / 9; z += pz / 9; y += groundAt(px, pz) / 9; }
        return { x, y, z };
    };
    /** Kamera für die laufende Abfahrt: fährt vor der Schlange her und schaut zu ihr hinauf, unten weicht sie zurück für das Feuerwerk. */
    const watch = () => {
        if (!run) return null;
        const h = Math.max(0, run.t * run.v), lead = Math.min(h, run.len), u0 = Math.max(0, Math.min(1, (h - run.len + 6) / 40)), u = u0 * u0 * (3 - 2 * u0);
        const E = soft(lead + 17 + 34 * u), A = soft(Math.max(0, lead - 7) * (1 - u) + (run.len + 4) * u), sx = E.z - A.z, sz = A.x - E.x, l = Math.hypot(sx, sz) || 1, off = 5 + 3 * u;
        const x = E.x + sx / l * off, z = E.z + sz / l * off;
        return { eye: [x, Math.max(E.y + 6 + 3 * u, groundAt(x, z) + 4), z], look: [A.x, A.y + 1 + 15 * u, A.z] };
    };
    /** Sekunden bis zum Ende der laufenden Abfahrt samt Feuerwerk. */
    const left = () => (run ? Math.max(4, (run.len + 6 + (N - 1) * GAP) / run.v + 20 - run.t) : 0);

    return {
        torches, fireworks, stop, watch, left,
        busy: () => !!run || jobs.length > 0,
        state: () => run && { t: run.t, len: run.len, v: run.v, hold: run.hold, end: run.pts[run.pts.length - 1], lead: { ...sample(Math.min(run.len, run.t * run.v)) } },
        /** Je Bild. `px` = Bildhöhe in Bildpunkten / (2·tan(halber Bildwinkel)), `dark` 0…1. */
        update(dt, px, dark) {
            if (!run && !jobs.length && T > lastEnd) { if (fw) fw.visible = false; return; }
            T += dt; uni.uT.value = T; uni.uPx.value = px; uni.uK.value = 0.35 + 0.65 * dark;
            if (fw) fw.visible = true;
            if (run) stepRun(dt);
            for (let i = jobs.length - 1; i >= 0; i--) {
                const j = jobs[i]; j.t += dt;
                while (j.t >= j.next && j.t < j.secs) {
                    const fin = j.t > j.secs - 4;                      // Finale: Schlag auf Schlag
                    shell(j.x + (Math.random() - 0.5) * 16, j.y, j.z + (Math.random() - 0.5) * 16, j.big);
                    j.next += fin ? 0.22 + Math.random() * 0.15 : 0.55 + Math.random() * 0.8;
                }
                if (j.t >= j.secs) jobs.splice(i, 1);
            }
        }
    };
}
