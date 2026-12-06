// Wilde Stürze: die Skifigur als taumelnder Körper. Kein Physikpaket – ein starrer Körper (Ort, Tempo, Drehung) prallt
// und rollt über das Gelände, an Bäumen und Stützen ab, Arme und Beine schlagen dazu um sich, Ski und Stöcke lösen
// sich und fliegen als eigene Teile davon („Yard Sale"). Reine Darstellung plus Ort der Figur; die Fahrphysik
// übernimmt wieder, sobald die Figur liegt.
import * as THREE from 'three';

const G = 15;                       // Fallbeschleunigung wie im Sprung
const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dq = new THREE.Quaternion();
const _qLie = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();

/**
 * @param deps { scene, surfaceAt(x, z), blockedAt(x, z), solidHit?(x, z, r, noTrees, noPeople), onImpact(stärke) }
 */
export function createTumble(deps) {
    const { scene, surfaceAt } = deps;
    const p = new THREE.Vector3(), vel = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion();
    const start0 = new THREE.Vector3();
    let active = false, mesh = null, ud = null, hgt = 0.5, R = 0.3, t = 0, lie = 0, th = 0, linger = 0, hits = 0;
    let loose = [];

    const normalAt = (x, z) => { const e = 0.6; return _n.set(surfaceAt(x - e, z) - surfaceAt(x + e, z), 2 * e, surfaceAt(x, z - e) - surfaceAt(x, z + e)).normalize(); };
    const spin = (quat, om, dt) => {
        const l = om.length(); if (l < 1e-4) return;
        _dq.setFromAxisAngle(_a.copy(om).multiplyScalar(1 / l), l * dt); quat.premultiply(_dq);
    };
    const clear = () => { for (const g of loose) scene.remove(g.obj); loose = []; linger = 0; };

    /** Ski und Stöcke lösen: Kopien der Teile an ihrem Platz in die Szene, die echten ausblenden. */
    const shed = () => {
        if (!ud.gear || !ud.setLoose) return;
        for (const part of ud.gear) {
            if (!part.visible) continue;
            part.updateWorldMatrix(true, false);
            const obj = part.clone(true);
            _m.copy(part.matrixWorld).decompose(obj.position, obj.quaternion, obj.scale);
            scene.add(obj);
            const side = Math.random() - 0.5;
            loose.push({ obj, on: false,
                vel: new THREE.Vector3(vel.x * (0.55 + Math.random() * 0.6) - vel.z * side * 0.5 + (Math.random() - 0.5) * 3, 2.5 + Math.random() * 4.5 + Math.max(0, vel.y) * 0.5,
                    vel.z * (0.55 + Math.random() * 0.6) + vel.x * side * 0.5 + (Math.random() - 0.5) * 3),
                w: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 16) });
        }
        ud.setLoose(true);
    };
    const stepLoose = (dt) => {
        for (const g of loose) {
            if (g.on) continue;
            g.vel.y -= G * dt;
            g.obj.position.addScaledVector(g.vel, dt);
            spin(g.obj.quaternion, g.w, dt);
            const gy = surfaceAt(g.obj.position.x, g.obj.position.z) + 0.06;
            if (g.obj.position.y <= gy) {
                g.obj.position.y = gy;
                const n = normalAt(g.obj.position.x, g.obj.position.z), vn = g.vel.dot(n);
                if (vn < 0) g.vel.addScaledVector(n, -(vn < -2 ? 1.3 : 1) * vn);
                g.vel.multiplyScalar(Math.exp(-2.2 * dt)); g.w.multiplyScalar(Math.exp(-3 * dt));
                if (g.vel.lengthSq() < 0.5 && g.w.lengthSq() < 1.5) g.on = true;      // bleibt liegen
            }
        }
    };

    /**
     * Sturz beginnen. `pos` = Fußpunkt der Figur, `v3` = Tempo (Welt), `heading` = Fahrtrichtung,
     * `scale` = Maßstab der Figur. Liefert false, wenn die Figur gerade keine Ski an den Füßen hat.
     */
    const start = (figure, pos, v3, heading, scale) => {
        clear();
        mesh = figure; ud = figure.userData; hgt = 0.5 * scale; R = 0.3 * scale;
        p.set(pos.x, Math.max(pos.y, surfaceAt(pos.x, pos.z)) + hgt, pos.z); start0.copy(p);
        vel.copy(v3); vel.y = Math.max(vel.y, 1.6 + Math.hypot(v3.x, v3.z) * 0.16);       // ein Satz nach oben: der Abflug
        q.copy(figure.quaternion); th = heading; t = 0; lie = 0; hits = 0;
        // kopfüber nach vorn, dazu etwas Schraube
        const sp = Math.hypot(v3.x, v3.z), fx = sp > 0.1 ? v3.x / sp : Math.sin(heading), fz = sp > 0.1 ? v3.z / sp : Math.cos(heading);
        w.set(fz, 0, -fx).multiplyScalar(4 + sp * 0.55); w.y = (Math.random() - 0.5) * (3 + sp * 0.5);
        active = true; shed();
        return true;
    };

    const impact = (s) => { hits++; deps.onImpact?.(s, p); };

    /** Ein Zeitschritt. Liefert true, solange die Figur noch taumelt. */
    const step = (dt) => {
        if (!active) { if (linger > 0) { linger -= dt; stepLoose(dt); if (linger <= 0) clear(); } return false; }
        t += dt;
        vel.y -= G * dt;
        let nx = p.x + vel.x * dt, nz = p.z + vel.z * dt;
        if (deps.blockedAt(nx, nz)) {                                   // Haus, Fels, Wasser, Kartenrand: abprallen
            const s = Math.hypot(vel.x, vel.z); vel.x *= -0.35; vel.z *= -0.35; nx = p.x; nz = p.z;
            if (s > 2) { impact(s); w.y += (Math.random() - 0.5) * s; }
        }
        const hit = deps.solidHit ? deps.solidHit(nx, nz, R, false, true) : null;
        if (hit) {                                                      // Baum oder Stütze: wie eine Flipperkugel
            nx += hit.nx * hit.depth; nz += hit.nz * hit.depth;
            const vn = vel.x * hit.nx + vel.z * hit.nz;
            if (vn < 0) { vel.x -= 1.5 * vn * hit.nx; vel.z -= 1.5 * vn * hit.nz; vel.multiplyScalar(0.8); w.y += (Math.random() - 0.5) * 12; if (vn < -1.5) impact(-vn); }
        }
        p.x = nx; p.z = nz; p.y += vel.y * dt;
        const gy = surfaceAt(p.x, p.z) + R, ground = p.y <= gy;
        if (ground) {
            p.y = gy;
            const n = normalAt(p.x, p.z), vn = vel.dot(n);
            if (vn < 0) {
                const hard = vn < -2.4;
                vel.addScaledVector(n, -(1 + (hard ? 0.3 : 0)) * vn);          // harte Landung: wieder hoch
                if (hard) {
                    vel.multiplyScalar(0.8); impact(-vn);
                    w.x += (Math.random() - 0.5) * -vn * 1.6; w.y += (Math.random() - 0.5) * -vn * 2.2; w.z += (Math.random() - 0.5) * -vn * 1.6;
                }
            }
            // Reibung wächst mit der Zeit – sonst rollt man am Steilhang ewig
            const s = vel.length(), fr = (2.4 + 0.5 * s) * (1 + t * 0.5);
            if (s > 1e-3) vel.multiplyScalar(Math.max(0, s - fr * dt) / s);
            // am Boden rollt der Körper: Drehung folgt dem Tempo
            _b.crossVectors(n, vel).multiplyScalar(1 / (R * 1.9));
            w.lerp(_b, 1 - Math.exp(-7 * dt));
        } else w.multiplyScalar(Math.exp(-0.25 * dt));
        const sp = vel.length();
        // liegt (fast) still: in die Liegehaltung drehen, aus der die Figur wieder aufsteht
        if ((ground && sp < 1.3 && t > 0.5) || t > 8) lie = Math.min(1, lie + dt / 0.4); else lie = Math.max(0, lie - dt * 2);
        if (lie > 0) {
            if (Math.hypot(vel.x, vel.z) > 0.4 && lie < 0.2) th = Math.atan2(vel.x, vel.z);
            _qLie.setFromEuler(_e.set(1.35, th, 0.5)); q.slerp(_qLie, 1 - Math.exp(-9 * dt)); w.multiplyScalar(Math.exp(-10 * dt));
        } else spin(q, w, dt);
        // Figur setzen: gedreht wird um die Körpermitte, im Liegen wieder um die Füße
        mesh.quaternion.copy(q);
        _a.set(0, hgt, 0).applyQuaternion(q);
        const fy = surfaceAt(p.x, p.z);
        mesh.position.set(p.x - _a.x * (1 - lie), (p.y - _a.y) * (1 - lie) + (fy + 0.02) * lie, p.z - _a.z * (1 - lie));
        // Arme und Beine schlagen um sich – je wilder die Drehung, desto mehr
        const k = Math.min(1, (w.length() / 7 + sp / 14)) * (1 - lie);
        ud.setPose({
            bendL: 0.5 + 0.5 * Math.sin(t * 9 + 1) * k, bendR: 0.5 + 0.5 * Math.sin(t * 7.3) * k,
            swingL: 0.75 * Math.sin(t * 8) * k, swingR: -0.75 * Math.sin(t * 6.1 + 2) * k,
            outL: 0.4 * k * (0.5 + 0.5 * Math.sin(t * 5)), outR: 0.4 * k * (0.5 + 0.5 * Math.sin(t * 4.1 + 1)),
            lean: 0.1 + 0.45 * Math.sin(t * 4.3) * k, twist: 0.6 * Math.sin(t * 5.7) * k, roll: 0.3 * Math.sin(t * 3.1) * k,
            armX: -1.5 + 1.5 * Math.sin(t * 10) * k, armXR: -1.5 + 1.5 * Math.sin(t * 8.7 + 1) * k,
            elbow: -0.5 - 0.5 * Math.sin(t * 12) * k, armOut: 0.5 + 0.5 * k });
        stepLoose(dt);
        if (lie >= 1) { active = false; linger = 1.3; }
        return active;
    };

    return {
        start, step, clear: () => { if (ud && ud.setLoose && loose.length) ud.setLoose(false); active = false; clear(); },
        /** Skier wieder an die Füße (wenn die Figur aufsteht). */
        regear: () => { if (ud && ud.setLoose) ud.setLoose(false); clear(); },
        get active() { return active; },
        get heading() { return th; },
        get pos() { return p; },
        get dist() { return Math.hypot(p.x - start0.x, p.z - start0.z); },
        get hits() { return hits; },
    };
}
