// ============================================================
// RODELBAHN: schmale Bahn talwärts mit Schlittenfahrern.
//
// Das Band selbst baut die Szene wie bei Piste und Loipe. Hier kommen
// dazu: Starttor und Zielbogen, Holzbanden an den Außenseiten der
// Kurven, Laternen (nachts wird weitergerodelt) und die Rodler. Sie
// fahren von oben nach unten – je steiler, desto schneller –, legen
// sich in die Kurve und tauchen nach einer Pause oben wieder auf.
//
// Sparsam gebaut: alles Feste einer Bahn ist EIN Netz mit Eckfarben,
// die Laternenlichter ein zweites; je Rodler ein Netz.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Halbe Breite der Rodelbahn in Kacheln. */
export const RODEL_W = 0.95;
const MAX_RIDERS = 16;
const SUITS = [0xd9302c, 0x1f6fd0, 0x14a37f, 0xf2b01e, 0x7a3fc4, 0xe0559a, 0x2f8f4e, 0xe86a1c];
const WOOD = 0x8a5a2e, WOOD_D = 0x5e3c1e, IRON = 0x2a2e36;

const tinted = (geo, hex) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
};
const box = (w, h, d, x, y, z, hex) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

/** Rodler auf dem Holzschlitten (ein Netz; +z = Fahrtrichtung). `two` = Kind sitzt vorn mit drauf. */
export function makeSledRider(seed, mat) {
    const suit = SUITS[seed % SUITS.length], cap = SUITS[(seed * 5 + 3) % SUITS.length];
    const parts = [];
    // Schlitten: zwei Kufen mit aufgebogenem Horn, Latten
    for (const sx of [-1, 1]) {
        parts.push(box(0.03, 0.03, 0.78, sx * 0.13, 0.015, 0, WOOD_D));
        parts.push(tinted(new THREE.BoxGeometry(0.03, 0.03, 0.2).rotateX(-0.9).translate(sx * 0.13, 0.085, 0.44), WOOD_D));
        for (const z of [-0.24, 0.2]) parts.push(box(0.025, 0.11, 0.025, sx * 0.13, 0.07, z, WOOD));
    }
    for (const x of [-0.09, 0, 0.09]) parts.push(box(0.07, 0.02, 0.62, x, 0.135, -0.03, WOOD));
    const person = (z, k, c, hat) => {
        parts.push(box(0.2 * k, 0.1 * k, 0.2 * k, 0, 0.145 + 0.05 * k, z, 0x1c2430));                        // Gesäß
        parts.push(tinted(new THREE.BoxGeometry(0.2 * k, 0.3 * k, 0.14 * k).rotateX(-0.28).translate(0, 0.145 + 0.24 * k, z - 0.05 * k), c));
        parts.push(tinted(new THREE.SphereGeometry(0.085 * k, 8, 6).translate(0, 0.145 + 0.47 * k, z - 0.09 * k), 0xe8b995));
        parts.push(tinted(new THREE.SphereGeometry(0.092 * k, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 0.145 + 0.485 * k, z - 0.095 * k), hat));
        for (const sx of [-1, 1]) {
            parts.push(tinted(new THREE.BoxGeometry(0.08 * k, 0.08 * k, 0.36 * k).rotateX(-0.22).translate(sx * 0.075 * k, 0.145 + 0.09 * k, z + 0.2 * k), 0x1c2430));   // Beine nach vorn
            parts.push(box(0.085 * k, 0.09 * k, 0.13 * k, sx * 0.08 * k, 0.145 + 0.04 * k, z + 0.4 * k, 0x14171c));                                                     // Schuhe
            parts.push(tinted(new THREE.BoxGeometry(0.06 * k, 0.06 * k, 0.26 * k).rotateX(0.5).translate(sx * 0.14 * k, 0.145 + 0.2 * k, z + 0.06 * k), c));          // Arme
        }
    };
    const two = seed % 3 === 0;
    person(two ? -0.2 : -0.1, 1, suit, cap);
    if (two) person(0.06, 0.68, cap, suit);
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.castShadow = true;
    return m;
}

/**
 * deps:
 *   scene
 *   posAt(gx, gy)      Weltpunkt auf dem Gelände (THREE.Vector3)
 *   hasSnowAt(gx, gy)  liegt dort Schnee?
 *   onRun(rec)         ein Schlitten ist unten angekommen
 */
export function createRodel(deps) {
    const { scene, posAt, hasSnowAt } = deps;
    const list = [];
    const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 0, roughness: 0.4 });
    let total = 0, checkT = 0, seed = 0, glow = 0;

    const sample = (rec, s, out) => {
        const m = rec.mid, f = Math.max(0, Math.min(m.length - 1.001, s)), i = Math.floor(f), u = f - i;
        const a = m[i], b = m[i + 1];
        out.gx = a.gx + (b.gx - a.gx) * u; out.gy = a.gy + (b.gy - a.gy) * u;
        out.tx = b.gx - a.gx; out.ty = b.gy - a.gy;
        const l = Math.hypot(out.tx, out.ty) || 1; out.tx /= l; out.ty /= l;
        out.down = (rec.h[i] - rec.h[i + 1]) / l;
        out.turn = rec.turn[i] + (rec.turn[i + 1] - rec.turn[i]) * u;
        return out;
    };
    const _s = { gx: 0, gy: 0, tx: 0, ty: 1, down: 0, turn: 0 };

    /** Tor aus zwei Pfosten und Querbalken mit Schild, quer zur Bahn. */
    const gate = (parts, rec, i, hex) => {
        const m = rec.mid, a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i + 1)];
        const l = Math.hypot(b.gx - a.gx, b.gy - a.gy) || 1, tx = (b.gx - a.gx) / l, ty = (b.gy - a.gy) / l;
        const yaw = Math.atan2(tx, ty), w = RODEL_W + 0.25;
        const L = posAt(m[i].gx + ty * w, m[i].gy - tx * w).clone(), R = posAt(m[i].gx - ty * w, m[i].gy + tx * w).clone();
        const top = Math.max(L.y, R.y) + 1.55;
        for (const p of [L, R]) parts.push(box(0.12, top - p.y + 0.2, 0.12, p.x, (top + p.y) / 2 - 0.1, p.z, WOOD_D));
        const c = L.clone().add(R).multiplyScalar(0.5), span = L.distanceTo(R) + 0.3;
        const put = (g) => g.rotateY(yaw).translate(c.x, top, c.z);
        parts.push(tinted(put(new THREE.BoxGeometry(span, 0.12, 0.12)), WOOD_D));
        parts.push(tinted(put(new THREE.BoxGeometry(span * 0.62, 0.34, 0.05).translate(0, -0.26, 0)), hex));
        parts.push(tinted(put(new THREE.BoxGeometry(span + 0.2, 0.07, 0.3).translate(0, 0.1, 0)), 0xf2f5f8));     // Schnee obenauf
    };

    const buildDeco = (rec) => {
        const parts = [], lamps = [], m = rec.mid;
        gate(parts, rec, 1, 0x2f8f4e);
        gate(parts, rec, m.length - 2, 0xd9302c);
        // Schlittenständer am Start
        {
            const a = m[0], b = m[2], l = Math.hypot(b.gx - a.gx, b.gy - a.gy) || 1, tx = (b.gx - a.gx) / l, ty = (b.gy - a.gy) / l;
            const p = posAt(a.gx + ty * (RODEL_W + 1.1), a.gy - tx * (RODEL_W + 1.1)).clone(), yaw = Math.atan2(tx, ty);
            const put = (g) => g.rotateY(yaw).translate(p.x, p.y, p.z);
            parts.push(tinted(put(new THREE.BoxGeometry(0.08, 0.5, 1.5).translate(0, 0.25, 0)), WOOD_D));
            for (let k = -2; k <= 2; k++) parts.push(tinted(put(new THREE.BoxGeometry(0.34, 0.05, 0.6).rotateZ(1.2).translate(0.12, 0.34, k * 0.3)), WOOD));
        }
        // Holzbande an der Außenseite der Kurven, Laternen im Wechsel
        let lastLamp = -99, side = 1;
        for (let i = 2; i < m.length - 2; i++) {
            const a = m[i - 1], b = m[i + 1], l = Math.hypot(b.gx - a.gx, b.gy - a.gy) || 1, tx = (b.gx - a.gx) / l, ty = (b.gy - a.gy) / l;
            const tn = rec.turn[i];
            if (Math.abs(tn) > 0.05) {
                const sd = tn > 0 ? 1 : -1, w = RODEL_W + 0.1;                 // außen = der Drehrichtung abgewandt
                const p0 = posAt(m[i].gx + ty * w * sd, m[i].gy - tx * w * sd).clone();
                const p1 = posAt(m[i + 1].gx + ty * w * sd, m[i + 1].gy - tx * w * sd).clone();
                const mid = p0.clone().add(p1).multiplyScalar(0.5), d = p1.clone().sub(p0), len = d.length();
                const g = new THREE.BoxGeometry(0.05, 0.3, len + 0.06);
                g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()));
                g.translate(mid.x, mid.y + 0.2, mid.z);
                parts.push(tinted(g, i % 2 ? WOOD : WOOD_D));
                parts.push(box(0.08, 0.5, 0.08, p0.x, p0.y + 0.2, p0.z, WOOD_D));
            }
            if (i - lastLamp >= 9) {
                lastLamp = i; side = -side;
                const p = posAt(m[i].gx + ty * (RODEL_W + 0.4) * side, m[i].gy - tx * (RODEL_W + 0.4) * side).clone();
                parts.push(tinted(new THREE.CylinderGeometry(0.025, 0.035, 1.5, 5).translate(p.x, p.y + 0.75, p.z), IRON));
                parts.push(tinted(new THREE.ConeGeometry(0.13, 0.09, 6).translate(p.x, p.y + 1.72, p.z), IRON));
                lamps.push(new THREE.BoxGeometry(0.11, 0.15, 0.11).translate(p.x, p.y + 1.6, p.z));
            }
        }
        const g = new THREE.Group();
        const body = new THREE.Mesh(mergeGeometries(parts), woodMat); body.castShadow = true; g.add(body);
        if (lamps.length) g.add(new THREE.Mesh(mergeGeometries(lamps), lampMat));
        scene.add(g);
        return g;
    };

    return {
        list: () => list,
        /** Neue Rodelbahn aus geglätteten Wegpunkten {gx, gy}, oben beginnend. */
        add(path, snowW = RODEL_W) {
            const mid = [{ gx: path[0].gx, gy: path[0].gy }];
            let carry = 0;
            for (let k = 0; k < path.length - 1; k++) {
                const a = path[k], b = path[k + 1], l = Math.hypot(b.gx - a.gx, b.gy - a.gy);
                if (l < 1e-6) continue;
                let d = 1 - carry;
                while (d <= l) { mid.push({ gx: a.gx + (b.gx - a.gx) * d / l, gy: a.gy + (b.gy - a.gy) * d / l }); d += 1; }
                carry = l - (d - 1);
            }
            if (mid.length < 6) return null;
            // Kurvigkeit je Punkt: Richtungsänderung je Kachel (> 0 = Linkskurve in Rasterrichtung)
            const turn = mid.map((q, i) => {
                const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)];
                const v1x = q.gx - a.gx, v1y = q.gy - a.gy, v2x = b.gx - q.gx, v2y = b.gy - q.gy;
                const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
                return l1 < 0.1 || l2 < 0.1 ? 0 : Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) / (l1 + l2) * 2;
            });
            const rec = { path, mid, snowW, len: mid.length - 1, turn, h: mid.map(q => posAt(q.gx, q.gy).y), riders: [], snow: true, deco: null };
            rec.deco = buildDeco(rec);
            const want = Math.max(1, Math.min(5, Math.round(rec.len / 12), MAX_RIDERS - total));
            for (let i = 0; i < want && total < MAX_RIDERS; i++, total++) {
                const fig = makeSledRider(seed++, figMat);
                fig.rotation.order = 'YXZ';
                scene.add(fig);
                rec.riders.push({ fig, s: (i + 0.3) / want * rec.len, v: 3, wait: 0, ph: seed * 2.3, lean: 0, pace: 0.9 + ((seed * 37) % 25) / 100 });
            }
            list.push(rec);
            return rec;
        },
        at(gx, gy, margin = 0.3) {
            for (const rec of list) {
                const m = rec.mid, lim = rec.snowW + margin + 0.6;
                for (let i = 0; i < m.length; i += 2) if (Math.hypot(m[i].gx - gx, m[i].gy - gy) < lim) return rec;
            }
            return null;
        },
        /** Je Bild. `day` = Tageslicht 0…1: im Dunkeln brennen die Laternen, gerodelt wird trotzdem. */
        update(dt, day) {
            glow += ((day < 0.35 ? 2.2 : 0) - glow) * Math.min(1, dt * 1.5);
            lampMat.emissiveIntensity = glow;
            checkT -= dt;
            const check = checkT <= 0;
            if (check) checkT = 2.5;
            for (const rec of list) {
                if (check) {
                    let n = 0;
                    for (const f of [0.15, 0.5, 0.85]) { const q = rec.mid[Math.floor(f * rec.len)]; if (hasSnowAt(q.gx, q.gy)) n++; }
                    rec.snow = n >= 2;
                }
                for (const k of rec.riders) {
                    if (k.wait > 0) { k.wait -= dt; k.fig.visible = false; if (k.wait <= 0) { k.s = 0.6; k.v = 1.2; } continue; }
                    k.fig.visible = rec.snow;
                    if (!rec.snow) continue;
                    sample(rec, k.s, _s);
                    // je steiler, desto schneller; vor Kurven nehmen sie Tempo heraus
                    const want = Math.max(1.5, Math.min(8.5, (2.2 + _s.down * 15) * k.pace / (1 + Math.abs(_s.turn) * 2.2)));
                    k.v += (want - k.v) * Math.min(1, dt * 0.9);
                    k.s += k.v * dt;
                    if (k.s >= rec.len - 0.5) {
                        k.wait = 9 + (k.ph * 7 % 1) * 8 + rec.len * 0.25;          // Rückweg nach oben
                        k.fig.visible = false;
                        if (deps.onRun) deps.onRun(rec);
                        continue;
                    }
                    k.ph += dt * (1.5 + k.v * 0.4);
                    const out = Math.max(-0.45, Math.min(0.45, _s.turn * k.v * 0.5));   // Fliehkraft trägt nach außen
                    const off = out * rec.snowW + Math.sin(k.ph) * 0.12;
                    const w = posAt(_s.gx + _s.ty * off, _s.gy - _s.tx * off);
                    k.lean += (-out * 0.9 - k.lean) * Math.min(1, dt * 4);
                    k.fig.position.set(w.x, w.y + 0.1, w.z);
                    k.fig.rotation.set(Math.atan(_s.down) * 0.9 + Math.sin(k.ph * 3.1) * 0.02, Math.atan2(_s.tx, _s.ty) + Math.sin(k.ph) * 0.06, k.lean);
                }
            }
        },
        riders: () => list.flatMap(r => r.riders),
        dispose() { figMat.dispose(); woodMat.dispose(); lampMat.dispose(); }
    };
}
