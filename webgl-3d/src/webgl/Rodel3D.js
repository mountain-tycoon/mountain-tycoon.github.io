// ============================================================
// RODELBAHN: Ausstattung und Schlitten.
//
// Die Rodelbahn ist eine echte Piste (Route der Gäste, siehe
// buildPistePath in Scene3D.js): die Leute fahren mit dem Lift hinauf
// und rodeln hinunter. Hier kommt dazu, was sie von einer Piste
// unterscheidet: Starttor und Zielbogen, Holzbanden an den Außenseiten
// der Kurven, Laternen – und der Holzschlitten, auf dem Gäste und
// Spielfigur sitzen.
//
// Sparsam gebaut: alles Feste einer Bahn ist EIN Netz mit Eckfarben,
// die Laternenlichter ein zweites; der Schlitten ist eine geteilte Form.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Halbe Breite der Rodelbahn in Kacheln. */
export const RODEL_W = 0.95;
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

let SLED_GEO = null, SLED_MAT = null;
/** Holzschlitten (geteilte Form, +z = Fahrtrichtung, Kufen bei y = 0, Sitzfläche bei y ≈ 0,145). */
export function makeSled() {
    if (!SLED_GEO) {
        const parts = [];
        for (const sx of [-1, 1]) {
            parts.push(box(0.03, 0.03, 0.78, sx * 0.13, 0.015, 0, WOOD_D));
            parts.push(tinted(new THREE.BoxGeometry(0.03, 0.03, 0.2).rotateX(-0.9).translate(sx * 0.13, 0.085, 0.44), WOOD_D));
            for (const z of [-0.24, 0.2]) parts.push(box(0.025, 0.11, 0.025, sx * 0.13, 0.07, z, WOOD));
        }
        for (const x of [-0.09, 0, 0.09]) parts.push(box(0.07, 0.02, 0.62, x, 0.135, -0.03, WOOD));
        SLED_GEO = mergeGeometries(parts);
        SLED_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    }
    const m = new THREE.Mesh(SLED_GEO, SLED_MAT);
    m.castShadow = true;
    return m;
}

/**
 * deps:
 *   scene
 *   posAt(gx, gy)      Weltpunkt auf dem Gelände (THREE.Vector3)
 */
export function createRodel(deps) {
    const { posAt } = deps;
    const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 0, roughness: 0.4 });
    let glow = 0;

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
        return g;
    };

    return {
        /** Ausstattung einer Bahn aus geglätteten Wegpunkten {gx, gy}, oben beginnend – eine Gruppe (noch nicht in der Szene). */
        deco(path) {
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
            // Kurvigkeit je Punkt: Richtungsänderung je Kachel
            const turn = mid.map((q, i) => {
                const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)];
                const v1x = q.gx - a.gx, v1y = q.gy - a.gy, v2x = b.gx - q.gx, v2y = b.gy - q.gy;
                const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
                return l1 < 0.1 || l2 < 0.1 ? 0 : Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) / (l1 + l2) * 2;
            });
            return buildDeco({ mid, turn });
        },
        /** Je Bild: im Dunkeln brennen die Laternen. `day` = Tageslicht 0…1. */
        update(dt, day) {
            glow += ((day < 0.35 ? 2.2 : 0) - glow) * Math.min(1, dt * 1.5);
            lampMat.emissiveIntensity = glow;
        },
        dispose() { woodMat.dispose(); lampMat.dispose(); }
    };
}
