// ============================================================
// BERGRETTUNG AM UNFALLORT (Dez. 2026): was zwischen Ankunft und Abfahrt geschieht.
//   Skidoo: absteigen → gekreuzte Ski in den Schnee → untersuchen, Bein schienen, Goldfolie → auf der Vakuummatratze zum Akja tragen
//           → festgurten → aufsitzen; an der Station wird der Patient hineingetragen (`unload`).
//   Heli:   ein Retter schwebt am Seil herab, versorgt, hängt den Bergesack ein und fährt mit hinauf (`createHeliCare`).
// Alles in Weltkoordinaten. Wer die Szene abbricht, ruft `dispose()` – der Gast liegt dann wieder so da wie vorher.
// `g.care`: 1 = der Gast wird versorgt (seine Figur stellt dieses Modul), 2 = er steckt schon in der Matratze (Figur aus).
// ============================================================
import * as THREE from 'three';
import { makeRescuer } from './AvaSearch3D.js';
import { makePatient, makeGurney, makeFoil, makeSplint, makeCrossedSkis } from './Akja3D.js';

const SIZE = 1.2, _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
const turn = (a, b, k) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
const ez = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

/** Der Akja hängt gelenkig am Skidoo: er folgt vorn und hinten dem Boden. */
export function trail(akja, sled, groundAt) {
    sled.updateMatrixWorld(true);
    const y = (z) => { _v.set(0, 0, z).applyMatrix4(sled.matrixWorld); _v.y = groundAt(_v.x, _v.z) + 0.02; return Math.max(-0.7, Math.min(0.7, sled.worldToLocal(_v).y)); };
    const f = y(-0.75), b = y(-1.9);
    akja.position.y += ((f + b) / 2 - akja.position.y) * 0.2; akja.rotation.x += (Math.atan2(b - f, 1.15) - akja.rotation.x) * 0.2;
}

/** Fahrer in der Montur der Bergretter (das Modell trägt die Kennfarbe Orange). */
export function dressRider(sled) {
    sled.traverse(q => { if (q.isMesh && q.material.color && q.material.color.getHex() === 0xf97316) q.material.color.setHex(0xcb2128); });
    return sled;
}

/** Gemeinsames: Figuren, Patient, Ski, Schiene, Folie, Lage des Gastes. */
function stage(o, n) {
    const { scene, groundAt } = o, props = [];
    const add = (m) => { m.visible = false; scene.add(m); props.push(m); return m; };
    const men = Array.from({ length: n }, (_, i) => { const m = add(makeRescuer(i + (o.first || 0))); m.scale.setScalar(SIZE); return { mesh: m, x: 0, z: 0, y: 0, h: 0, amp: 0, gait: 0 }; });
    const pat = add(makePatient()), foil = add(makeFoil()), splint = add(makeSplint()), skis = add(makeCrossedSkis());
    const S = { men, pat, foil, splint, skis, g: null, x: 0, z: 0, a: 0, q0: new THREE.Quaternion(), p0: new THREE.Vector3() };
    const pitchAt = (x, z, a, e = 0.4) => Math.atan2(groundAt(x - Math.sin(a) * e, z - Math.cos(a) * e) - groundAt(x + Math.sin(a) * e, z + Math.cos(a) * e), 2 * e);
    S.pitchAt = pitchAt;
    S.put = (m, x, z, h) => { m.x = x; m.z = z; m.h = h; m.y = groundAt(x, z); m.mesh.visible = true; };
    /** Schritt Richtung Ziel; liefert den Restabstand. */
    S.walk = (m, x, z, sp, dt) => {
        const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), st = Math.min(d, sp * dt), on = d > 0.04;
        if (on) { m.h = turn(m.h, Math.atan2(dx, dz), dt * 9); m.x += dx / d * st; m.z += dz / d * st; }
        m.amp += ((on ? 1 : 0) - m.amp) * Math.min(1, dt * 9); m.gait += sp * dt * 5 * m.amp;
        return d - st;
    };
    S.face = (m, x, z, dt) => { m.h = turn(m.h, Math.atan2(x - m.x, z - m.z), dt * 7); };
    S.show = (m, act, t, dt) => {
        m.y += (groundAt(m.x, m.z) - m.y) * Math.min(1, dt * 12); if (act) m.amp *= Math.max(0, 1 - dt * 8);
        m.mesh.position.set(m.x, m.y, m.z); m.mesh.rotation.set(0, m.h, 0); m.mesh.userData.pose({ gait: m.gait, amp: m.amp, act, t });
    };
    /** Patient in der Matratze an einen Ort legen (h über Grund). */
    S.lay = (x, z, a, h) => { pat.visible = true; pat.position.set(x, groundAt(x, z) + h, z); pat.quaternion.setFromEuler(_e.set(pitchAt(x, z, a) * (h > 0.2 ? 0.5 : 1), a, 0)); };
    S.take = (g, x, z, a) => {
        S.g = g; S.x = x; S.z = z; S.a = a; g.care = 1; const u = g.mesh.userData;
        S.q0.copy(g.mesh.quaternion); S.p0.copy(g.mesh.position); S.gear = [u.gear && u.gear.visible, u.board && u.board.visible];
        if (g.mark) g.mark.visible = false; if (g.sad) g.sad.visible = false;
        pat.userData.setLook(u.cols);
    };
    /** Gast auf den Rücken drehen (k 0…1), Füße in Richtung `a`. */
    S.onBack = (k) => {
        const g = S.g, u = g.mesh.userData, fx = Math.sin(S.a), fz = Math.cos(S.a), p = pitchAt(S.x, S.z, S.a), c = Math.cos(p) * 0.38, y = groundAt(S.x, S.z) + 0.1;
        if (k > 0.3) { if (u.gear) u.gear.visible = false; if (u.board) u.board.visible = false; }
        g.mesh.quaternion.slerpQuaternions(S.q0, _q.setFromEuler(_e.set(p - Math.PI / 2, S.a, 0)), ez(k));
        g.mesh.position.lerpVectors(S.p0, _v.set(S.x + fx * c, y - Math.sin(p) * 0.38, S.z + fz * c), ez(k));
        if (g._prevPos) g._prevPos.copy(g.mesh.position);
    };
    const along = (m, d, h, sx) => { const x = S.x + Math.sin(S.a) * d, z = S.z + Math.cos(S.a) * d; m.visible = true; m.position.set(x, groundAt(x, z) + h, z); m.quaternion.setFromEuler(_e.set(pitchAt(S.x, S.z, S.a), S.a, 0)); m.scale.set(sx, 1, 1); };
    /** Untersuchen und versorgen: k läuft 0…1 (Schiene ab 0,3 · Folie ab 0,62). */
    S.treat = (k) => {
        S.onBack(Math.min(1, k * 6));
        if (k > 0.3) { along(splint, 0.24, 0.1, 1); splint.position.x += Math.cos(S.a) * 0.058; splint.position.z -= Math.sin(S.a) * 0.058; }
        if (k > 0.62) along(foil, 0.03, 0.03, ez((k - 0.62) / 0.2));
    };
    S.wrap = () => { S.g.care = 2; S.g.mesh.visible = false; foil.visible = splint.visible = false; };
    /** Gekreuzte Ski oberhalb der Stelle. */
    S.cross = (k) => {
        if (!S.sk) { const e = 1.2; let gx = groundAt(S.x + e, S.z) - groundAt(S.x - e, S.z), gz = groundAt(S.x, S.z + e) - groundAt(S.x, S.z - e); const l = Math.hypot(gx, gz); if (l < 0.05) { gx = Math.cos(S.a); gz = -Math.sin(S.a); } else { gx /= l; gz /= l; } S.sk = { x: S.x + gx * 1.35, z: S.z + gz * 1.35, h: Math.atan2(gx, gz) }; }
        skis.visible = k > 0.01; skis.position.set(S.sk.x, groundAt(S.sk.x, S.sk.z) - 0.75 * (1 - ez(k)), S.sk.z); skis.rotation.set(0, S.sk.h, 0);
    };
    S.release = () => { const g = S.g; if (!g) return; S.g = null; g.care = 0; const u = g.mesh.userData; if (S.gear) { if (u.gear) u.gear.visible = S.gear[0]; if (u.board) u.board.visible = S.gear[1]; } };
    S.dispose = () => { S.release(); for (const m of props) m.removeFromParent(); };
    return S;
}

/**
 * Versorgung mit dem Skidoo.
 * @param o scene · groundAt(x, z) · sled (Modell mit `akja`) · men (2 = Trupp, 1 = die Spielfigur) · pace (Tempo, 1 = normal)
 * `attach(t)` stellt den Helfer hinten auf den Akja · `begin(g)` · `unload(x, z)` · `step(dt, t)` → true, wenn fertig.
 */
export function createSledCare(o) {
    const S = stage(o, o.men || 2), { men, pat } = S, sled = o.sled, akja = sled.userData.akja, inAkja = akja.userData.patient, pace = o.pace || 1;
    let ph = '', T = 0, c = null, way = [], side = 1, goal = null;
    const loc = (x, z) => { const y = Math.atan2(_v.set(0, 0, 1).applyQuaternion(sled.quaternion).x, _v.z), p = sled.position; return { x: p.x + Math.cos(y) * x + Math.sin(y) * z, z: p.z - Math.sin(y) * x + Math.cos(y) * z, h: y }; };
    const go = (n) => { ph = n; T = 0; };
    const off = () => {
        sled.userData.setRider?.(false); sled.userData.setLean?.(0, 0, 0);
        const a = loc(side * 0.62, -0.2); S.put(men[0], a.x, a.z, a.h);
        if (men[1]) { o.scene.add(men[1].mesh); const b = loc(side * 0.35, -2.05); S.put(men[1], b.x, b.z, b.h); }
    };
    /** Lage der Träger zur Matratze: vorn an den Füßen, hinten am Kopf. */
    const bearers = (h, dt, t, act = 'carry') => men.forEach((m, i) => {
        const d = men[1] ? (i ? -0.66 : 0.62) : -0.62, x = c.x + Math.sin(c.a) * d, z = c.z + Math.cos(c.a) * d, v = Math.hypot(x - m.x, z - m.z) / Math.max(dt, 1e-3), k = Math.min(1, dt * 10);
        m.x += (x - m.x) * k; m.z += (z - m.z) * k; m.amp += (Math.min(1, v * 0.8) - m.amp) * Math.min(1, dt * 8); m.gait += Math.min(2, v) * dt * 6;
        m.h = turn(m.h, c.a + (i === 0 && men[1] && act === 'lift' ? Math.PI : 0), dt * 7); S.show(m, act === 'carry' ? (i === 0 && men[1] ? 'front' : 'carry') : act, t, dt);
    });
    const follow = (dt) => {
        if (!way.length) return true;
        const w = way[0], dx = w.x - c.x, dz = w.z - c.z, d = Math.hypot(dx, dz), st = Math.min(d, 1.35 * dt);
        if (d > 0.01) { c.x += dx / d * st; c.z += dz / d * st; if (d > 0.25) c.a = turn(c.a, Math.atan2(dx, dz), dt * 2.6); }
        if (d - st < 0.03) way.shift();
        return !way.length;
    };
    return {
        attach(t) {
            trail(akja, sled, o.groundAt); const m = men[1]; if (!m) return;
            if (m.mesh.parent !== akja) { akja.add(m.mesh); m.mesh.visible = true; m.mesh.position.set(0, 0.06, -0.86); m.mesh.rotation.set(0, 0, 0); }
            m.mesh.userData.pose({ act: 'hold', t }); m.amp = 0;
            // steht am Hang aufrecht, nicht schräg zum Boden
            akja.updateWorldMatrix(true, false); m.mesh.rotation.x = Math.asin(Math.max(-1, Math.min(1, _v.set(0, 0, 1).transformDirection(akja.matrixWorld).y))) * 0.85;
        },
        begin(g) {
            const p = g.mesh.position, s = sled.position, ux = s.x - p.x, uz = s.z - p.z, l = Math.hypot(ux, uz) || 1;
            const R = loc(1, 0); side = (p.x - s.x) * (R.x - s.x) + (p.z - s.z) * (R.z - s.z) >= 0 ? 1 : -1;
            S.take(g, p.x, p.z, Math.atan2(uz / l, -ux / l)); off(); go('walk');
        },
        /** Patient aus dem Akja ins Haus (Mitte x, z) tragen. */
        unload(x, z) { goal = { x, z }; const R = loc(1, 0); side = (x - sled.position.x) * (R.x - sled.position.x) + (z - sled.position.z) * (R.z - sled.position.z) >= 0 ? 1 : -1; off(); go('grab'); },
        step(dt0, t) {
            const dt = dt0 * pace; T += dt;
            const fx = Math.sin(S.a), fz = Math.cos(S.a), sx = fz, sz = -fx;      // längs (zu den Füßen) und quer
            if (ph === 'walk') {
                // Helfer 0 kniet am Bein auf der freien Seite, Helfer 1 am Kopf
                let r = 0; men.forEach((m, i) => { const k = i ? [-0.62, 0] : [0.2, 0.46], x = S.x + fx * k[0] + sx * k[1], z = S.z + fz * k[0] + sz * k[1]; r = Math.max(r, S.walk(m, x, z, 2.1, dt)); S.show(m, '', t, dt); });
                S.cross(T - 0.5); if ((r < 0.05 && T > 0.9) || T > 7) go('treat');
            } else if (ph === 'treat') {
                men.forEach((m, i) => { S.face(m, S.x + fx * (i ? -0.3 : 0.2), S.z + fz * (i ? -0.3 : 0.2), dt); S.show(m, 'kneel', t + i * 1.7, dt); });
                S.cross(1); S.treat(T / 6);
                if (T > 6) { S.wrap(); c = { x: S.x, z: S.z, a: S.a }; go('lift'); }
            } else if (ph === 'lift') {
                S.lay(c.x, c.z, c.a, 0.02 + 0.36 * ez((T - 0.7) / 0.8) * (men[1] ? 1 : 0.25)); bearers(0, dt, t, T < 0.8 ? 'lift' : 'carry');
                if (T > 1.5) { way = [loc(side * 1.1, 1.7), loc(side * 0.98, 0.2), loc(side * 0.72, -1.3)]; const e = way[2], near = (q) => Math.hypot(q.x - e.x, q.z - e.z); while (way.length > 1 && near(way[0]) > near(c) - 0.2) way.shift(); go('carry'); }
            } else if (ph === 'carry') {
                const done = follow(dt); S.lay(c.x, c.z, c.a, men[1] ? 0.38 + Math.sin(t * 7) * 0.008 : 0.11); bearers(0, dt, t); S.cross(1 - T * 0.8);
                if (done || T > 12) { c.x0 = c.x; c.z0 = c.z; c.a0 = c.a; go('load'); }
            } else if (ph === 'load' || ph === 'grab') {
                // hinüber auf den Akja bzw. herunter: Bogen über die Reling
                const h = loc(0, -1.3), b = ph === 'load' ? c : loc(side * 0.72, -1.3), k = ph === 'load' ? ez(T / 1.1) : 1 - ez((T - 0.5) / 1.1);
                if (ph === 'grab' && !c) c = { x: h.x, z: h.z, a: h.h };
                const x0 = b.x0 ?? b.x, z0 = b.z0 ?? b.z, a0 = b.a0 ?? h.h; c.x = x0 + (h.x - x0) * k; c.z = z0 + (h.z - z0) * k; c.a = turn(a0, h.h, k);
                inAkja.visible = ph === 'grab' && T < 0.5; if (!inAkja.visible) S.lay(c.x, c.z, c.a, 0.27 + 0.11 * (1 - k) + Math.sin(k * Math.PI) * 0.1);
                const keep = { x: c.x, z: c.z }, sd = loc(side * 0.42, 0), so = loc(0, 0); c.x += (sd.x - so.x) * k; c.z += (sd.z - so.z) * k; bearers(0, dt, t, k > 0.7 ? 'lift' : 'carry'); c.x = keep.x; c.z = keep.z;
                if (ph === 'load' && T > 1.15) { pat.visible = false; S.skis.visible = false; inAkja.userData.setLook(S.g.mesh.userData.cols); inAkja.visible = true; go('strap'); }
                if (ph === 'grab' && T > 1.7) { way = [{ x: goal.x, z: goal.z }]; go('bring'); }
            } else if (ph === 'strap') {
                men.forEach((m, i) => { const p = loc(side * 0.5, i ? -1.62 : -1.05), q = loc(0, i ? -1.62 : -1.05); S.walk(m, p.x, p.z, 1.6, dt); if (T > 0.5) S.face(m, q.x, q.z, dt * 2); S.show(m, T > 0.45 ? 'kneel' : '', t + i, dt); });
                if (T > 2.2) go('mount');
            } else if (ph === 'mount') {
                const a = loc(side * 0.5, -0.25), b = loc(side * 0.3, -2.1); let r = S.walk(men[0], a.x, a.z, 2.2, dt); S.show(men[0], '', t, dt);
                if (men[1]) { r = Math.max(r, S.walk(men[1], b.x, b.z, 2.2, dt)); S.show(men[1], '', t, dt); }
                if (r < 0.05 || T > 3) { men[0].mesh.visible = false; sled.userData.setRider?.(true); S.release(); ph = ''; return true; }
            } else if (ph === 'bring') {
                const done = follow(dt), d = Math.hypot(goal.x - c.x, goal.z - c.z); S.lay(c.x, c.z, c.a, 0.38); bearers(0, dt, t);
                if (done || d < 0.9 || T > 8) { ph = ''; pat.visible = false; for (const m of men) m.mesh.visible = false; sled.userData.setRider?.(true); return true; }
            } else return true;
            return false;
        },
        phase: () => ph, dispose: S.dispose
    };
}

/**
 * Bergung mit der Winde. Der Heli (Bild für Bild von der Szene gestellt) hält die Winde über `spot()`;
 * `step(dt, t, heli)` liefert { winch, up, wash, done } – Seillänge, zusätzliche Höhe, Abwind.
 */
export function createHeliCare(o) {
    const S = stage({ ...o, first: 1 }, 1), m = S.men[0], heli = o.heli, bag = heli.userData.bag;
    let ph = 'lower', T = 0, L = 0.3;
    const g = o.guest, a0 = Math.random() * 6.28, out = { winch: 0.3, up: 0, wash: 1, done: false };
    const at = { x: g.mesh.position.x, z: g.mesh.position.z }, land = { x: at.x + Math.cos(a0) * 0.95, z: at.z - Math.sin(a0) * 0.95 };
    // Seillänge, bei der die Füße des Retters gerade den Boden berühren (Winde über der Stelle)
    const reach = (p) => { heli.userData.getSlingPos(_v); return Math.max(0.6, L + _v.y - o.groundAt(p.x, p.z) - 0.78); };
    const hang = (t, sideways) => { heli.updateMatrixWorld(true); heli.userData.getSlingPos(_v); m.mesh.visible = true; m.x = _v.x + sideways; m.z = _v.z; m.y = _v.y - 0.78; m.mesh.position.set(m.x, m.y, m.z); m.h = heli.rotation.y + Math.sin(t * 0.8) * 0.3; m.mesh.rotation.set(0, m.h, Math.sin(t * 1.9) * 0.06); m.mesh.userData.pose({ act: 'hang', t }); };
    const go = (n) => { ph = n; T = 0; };
    return {
        spot: () => (ph === 'lower' ? land : at),
        step(dt0, t) {
            const dt = dt0 * (o.pace || 1); T += dt; out.wash = 1;
            const fx = Math.sin(S.a), fz = Math.cos(S.a);
            if (ph === 'lower') {
                const R = reach(land); L = Math.min(R, L + dt * 1.75); hang(t, 0);
                if (L >= R - 0.02) { S.put(m, m.x, m.z, m.h); S.take(g, at.x, at.z, a0); go('walk'); }
            } else if (ph === 'walk' || ph === 'treat') {
                L = Math.max(1.2, L - dt * 2.2); out.up = Math.min(3, out.up + dt * 1.6); out.wash = 1 - out.up * 0.2;      // der Heli steigt etwas, damit es unten ruhiger wird
                const x = S.x + fx * 0.1 + fz * 0.44, z = S.z + fz * 0.1 - fx * 0.44, r = S.walk(m, x, z, 1.8, ph === 'walk' ? dt : 0);
                if (ph === 'walk') { S.show(m, '', t, dt); if (r < 0.05 || T > 3) go('treat'); }
                else { S.treat(T / 6.5); S.face(m, S.x + fx * 0.1, S.z + fz * 0.1, dt); S.show(m, 'kneel', t, dt); if (T > 6.5) { S.wrap(); S.lay(S.x, S.z, S.a, 0.02); go('call'); } }
            } else if (ph === 'call') {
                // winkt den Heli wieder herunter, das Seil kommt
                const R = reach(at) - 0.18; out.up = Math.max(0, out.up - dt * 1.8); out.wash = 1 - out.up * 0.2; if (out.up < 0.8) L = Math.min(R, L + dt * 2.6);
                S.show(m, T < 2.2 ? 'cheer' : 'kneel', t, dt);
                if (out.up <= 0 && L >= R - 0.05 && T > 2.6) { S.pat.visible = false; bag.userData.setLook?.(g.mesh.userData.cols); bag.visible = true; o.onBag?.(); go('hoist'); }
            } else if (ph === 'hoist') {
                L = Math.max(0.55, L - dt * (T < 0.8 ? 0.4 : 1.5)); hang(t, 0.12);
                if (L <= 0.55) go('home');
            } else { L = 0.55; hang(t, 0.12); out.done = true; }
            out.winch = L; return out;
        },
        phase: () => ph, dispose: S.dispose
    };
}

/**
 * Übergabe an der Station: zwei vom Klinikpersonal kommen mit der Trage aus der Tür, nehmen den Patienten auf und bringen ihn hinein.
 * o: scene · groundAt · door { x, z, in: { x, z } } · at { x, z } (hier liegt er) · look (Farben des Gastes) · open() hält die Tür auf ·
 * mate = der Retter vom Heli steigt mit aus. `step(dt, t)` → true, wenn alle drinnen sind (dann `dispose`).
 */
export function createHandover(o) {
    const S = stage({ ...o, first: 9 }, 2), D = o.door, at = o.at, trolley = makeGurney(), mate = o.mate ? { mesh: makeRescuer(1), x: at.x + 0.1, z: at.z + 0.1, y: 0, h: 0, amp: 0, gait: 0 } : null;
    trolley.scale.setScalar(1.05); o.scene.add(trolley); S.pat.userData.setLook(o.look);
    const dx0 = D.x - at.x, dz0 = D.z - at.z, L = Math.hypot(dx0, dz0) || 1, ux = dx0 / L, uz = dz0 / L;       // vom Patienten zur Tür
    // Die Trage hält neben ihm, damit niemand über ihn fährt; sie steht immer längs zum Weg
    const stop = { x: at.x + ux * 0.25 - uz * 0.5, z: at.z + uz * 0.25 + ux * 0.5 }, a = Math.atan2(-ux, -uz);
    let ph = 'out', T = 0, c = { x: D.in.x, z: D.in.z };
    if (mate) { mate.mesh.scale.setScalar(SIZE); o.scene.add(mate.mesh); mate.y = o.groundAt(mate.x, mate.z); }
    const crew = (dt, t, act) => S.men.forEach((m, i) => {
        const d = i ? -0.8 : 0.8, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, v = Math.hypot(x - m.x, z - m.z) / Math.max(dt, 1e-3);
        m.x = x; m.z = z; m.amp += (Math.min(1, v * 0.8) - m.amp) * Math.min(1, dt * 8); m.gait += Math.min(2.2, v) * dt * 6;
        m.h = turn(m.h, act ? a + (i ? 0 : Math.PI) : ph === 'out' ? a + (i ? 0 : Math.PI) * (T < 0.1 ? 1 : 0) : a + Math.PI, dt * 7);
        S.show(m, act || (i === (ph === 'out' ? 0 : 1) ? 'front' : 'carry'), t, dt);
    });
    // an der Tür gehen die Figuren einzeln hinein: wer jenseits der Schwelle ist, ist drinnen
    const inside = (x, z) => (x - D.x) * (D.in.x - D.x) + (z - D.z) * (D.in.z - D.z) > 0.55 * ((D.in.x - D.x) ** 2 + (D.in.z - D.z) ** 2);
    const roll = (x, z, dt) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), st = Math.min(d, 1.7 * dt); if (d > 1e-3) { c.x += dx / d * st; c.z += dz / d * st; } return d - st; };
    for (const [i, m] of S.men.entries()) { const d = i ? -0.8 : 0.8; S.put(m, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, a); }
    return {
        step(dt, t) {
            T += dt; let k = 0;
            if (ph === 'out') { if (roll(stop.x, stop.z, dt) < 0.02) { ph = 'lift'; T = 0; } }
            else if (ph === 'lift') { k = ez((T - 0.5) / 1.0); if (T > 1.7) { ph = 'in'; T = 0; } }
            else { k = 1; if ((roll(D.in.x + ux * 0.9, D.in.z + uz * 0.9, dt) < 0.03 && T > 1) || T > 14) return true; }
            const near = Math.hypot(c.x - D.x, c.z - D.z) < 1.9; if (near) o.open?.();
            crew(dt, t, ph === 'lift' && T < 1.2 ? 'lift' : '');
            trolley.position.set(c.x, o.groundAt(c.x, c.z), c.z); trolley.rotation.set(0, a, 0); trolley.visible = !inside(c.x, c.z);
            // Patient: erst am Boden, dann auf der Trage
            const px = at.x + (c.x - at.x) * k, pz = at.z + (c.z - at.z) * k; S.lay(px, pz, a, 0.03 + 0.35 * k + Math.sin(k * Math.PI) * 0.12); S.pat.visible = trolley.visible;
            for (const m of S.men) m.mesh.visible = !inside(m.x, m.z);
            if (mate) { const m = mate, w = ph === 'in' ? { x: c.x + uz * 0.62, z: c.z - ux * 0.62 } : { x: at.x + uz * 0.55, z: at.z - ux * 0.55 }; S.walk(m, w.x, w.z, 1.7, dt); if (ph !== 'in') S.face(m, at.x, at.z, dt); S.show(m, ph === 'in' ? '' : 'kneel', t, dt); m.mesh.visible = !inside(m.x, m.z); }
            return false;
        },
        phase: () => ph, dispose() { S.dispose(); trolley.removeFromParent(); mate?.mesh.removeFromParent(); }
    };
}
