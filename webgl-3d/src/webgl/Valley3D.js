// Die umkämpften Ortschaften zwischen deinem Gebiet und dem des Rivalen (Regeln: engine/valley.js). Jeder Ort besteht aus
// echten Häusern im Stil des Gebiets mit Kirche und Dorfplatz; darüber steht ein Fesselballon in der Farbe dessen, zu dem
// der Ort hält (blau = du, gold = er, weiß = offen), mit Namensschild und Zeiger. Reine Kulisse ohne eigene Gäste.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildChalet } from './Houses3D.js';
import { makeBus } from './Cars3D.js';

const ME = 0x55b4f0, HIS = 0xffc238, OPEN = 0xf1f3f6;
const sideCol = (s) => (s > 0 ? ME : s < 0 ? HIS : OPEN);

/** Plätze für neue Orte: flach, frei, zwischen `home` und `at` und mit Abstand zueinander. */
export function townSpots({ n, heightAt, water, allow, free, home, at, r0, r1, away }) {
    const c = [];
    for (let z = -r1; z <= r1; z += 7) for (let x = -r1; x <= r1; x += 7) {
        const e = Math.max(Math.abs(x), Math.abs(z)); if (e < r0 || e > r1 || !allow(x, z) || !free(x, z)) continue;
        const y = heightAt(x, z); if (y == null || water(x, z, y)) continue;
        let m = 0; for (let k = 0; k < 12 && m < 99; k++) { const r = k < 6 ? 7 : 14, px = x + Math.cos(k * 1.047) * r, pz = z + Math.sin(k * 1.047) * r, h = heightAt(px, pz); m = h == null || !allow(px, pz) || !free(px, pz) || water(px, pz, h) ? 99 : Math.max(m, Math.abs(h - y) * (r === 7 ? 1.4 : 1)); }
        if (m > 7) continue;
        const a = Math.hypot(x - home.x, z - home.z), b = Math.hypot(x - at.x, z - at.z), direct = Math.hypot(at.x - home.x, at.z - home.z);
        c.push({ x, z, s: m * 9 + (a + b - direct) * 0.42 + Math.abs(a - b) * 0.12 });
    }
    c.sort((p, q) => p.s - q.s);
    const out = [];
    for (const gap of [105, 80, 60]) for (const q of c) { if (out.length >= n) break; if (away.some(o => Math.hypot(o.x - q.x, o.z - q.z) < o.r) || out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < gap)) continue; out.push({ x: q.x, z: q.z }); }
    return out;
}

const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const makeLabel = () => {
    const cv = cvs(384, 112), tex = new THREE.CanvasTexture(cv), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); let was = '';
    sp.renderOrder = 6; sp.center.set(0.5, 0);
    return { sp, set(name, v, side) {
        const k = name + '|' + Math.round(v / 2) + side; if (k === was) return; was = k;
        const c = cv.getContext('2d'); c.clearRect(0, 0, 384, 112); c.fillStyle = 'rgba(13,17,24,0.9)'; c.beginPath(); c.roundRect(4, 4, 376, 104, 24); c.fill();
        c.fillStyle = '#e8eef6'; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 46; do { c.font = `800 ${s}px system-ui, sans-serif`; s -= 2; } while (c.measureText(name).width > 336 && s > 20); c.fillText(name, 192, 42);
        const w = 324 * (v + 100) / 200; c.fillStyle = '#f0b22a'; c.fillRect(30, 78, 324, 12); c.fillStyle = '#5bb4ee'; c.fillRect(30, 78, w, 12); c.fillStyle = '#0d1118'; c.fillRect(28 + w, 74, 4, 20);
        tex.needsUpdate = true;
    }, dispose() { tex.dispose(); sp.material.dispose(); } };
};
const paint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(hex); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };

/**
 * @param o.towns  [{ name, big, x, z, seed, own }]  own = Ort des Spielers im Startgebiet (steht schon; nur Ballon und Schild)
 * @param o.cut(hit)  Bäume fällen · o.claim({x,z}, r)  Baufläche sperren
 */
export function createTowns({ towns, heightAt, cut, claim, pick }) {
    const group = new THREE.Group(), vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), lampMat = new THREE.MeshBasicMaterial({ color: 0x8c8674 }), rope = new THREE.LineBasicMaterial({ color: 0x3a3d44 }), out = [];
    // drei Hausformen als Vorlage, je Ort zu einem Netz je Material verschmolzen
    const protos = [buildChalet('small', 5), buildChalet('small', 12), buildChalet('large', 8)].map(p => { const l = []; p.group.updateMatrixWorld(true); p.group.traverse(m => { if (m.isMesh) l.push({ mat: m.material, geo: m.geometry.clone().applyMatrix4(m.matrixWorld), cast: m.castShadow }); }); return l; });
    const envelope = new THREE.LatheGeometry([[0.02, 0], [0.55, 0.05], [0.7, 0.5], [1.7, 1.9], [2.35, 3.4], [2.45, 4.6], [2.05, 5.8], [1.1, 6.6], [0.01, 6.85]].map(p => new THREE.Vector2(...p)), 20).toNonIndexed();
    { const p = envelope.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, k = Math.floor((Math.atan2(x, z) / 6.2832 + 1) * 10) % 2 ? 1 : 0.72; a.fill(k, i * 3, i * 3 + 9); } envelope.setAttribute('color', new THREE.BufferAttribute(a, 3)); envelope.computeVertexNormals(); }
    const basket = mergeGeometries([paint(new THREE.BoxGeometry(0.8, 0.6, 0.8).translate(0, -1.3, 0), 0x7a5232), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => paint(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4).translate(x * 0.38, -0.5, z * 0.38), 0x3a3d44))]);
    const house = (bin, proto, x, y, z, yaw) => { const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); for (const q of proto) { const g = q.geo.clone().applyMatrix4(m); (bin.get(q.mat) || bin.set(q.mat, { l: [], cast: q.cast }).get(q.mat)).l.push(g); } };
    const buildTown = (t) => {
        let sd = (t.seed * 7919 + 17) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
        const R = 11 + t.big * 3; cut((x, z) => (x - t.x) ** 2 + (z - t.z) ** 2 < (R + 3) ** 2);
        const bin = new Map(), put = [], n = 6 + t.big * 3, extra = [], add = (g, c) => extra.push(paint(g, c));
        const low = (x, z, r) => { let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) { const h = heightAt(x + a, z + b); if (h == null) return null; lo = Math.min(lo, h); hi = Math.max(hi, h); } return { lo, d: hi - lo }; };
        // Kirche am Platz
        { const x = t.x - 3.6, z = t.z - 3.2, y = (low(x, z, 1.5) || { lo: heightAt(t.x, t.z) }).lo - 0.1, B = (c, w, h, d, px, py, pz) => add(new THREE.BoxGeometry(w, h, d).translate(x + px, y + py + h / 2, z + pz), c); put.push([x, z, 3.4]); claim({ x, z }, 2);
          B(0x9a9da4, 2.5, 1.4, 4.2, 0, -1, 0); B(0xf1ebdf, 2.3, 2.1, 4, 0, 0.3, 0); const rf = new THREE.CylinderGeometry(0.01, 1.82, 1.5, 4, 1).rotateY(Math.PI / 4).scale(1.08, 1, 1.75).translate(x, y + 3.1, z); add(rf, 0xf2f5fa);
          B(0xf1ebdf, 1.35, 5, 1.35, 0, 0.2, 2.4); for (const s of [-1, 1]) B(0x35302c, 0.4, 0.8, 1.4, s * 0.0, 4, 2.4); add(new THREE.CylinderGeometry(0.01, 1.05, 2.6, 4, 1).rotateY(Math.PI / 4).translate(x, y + 6.5, z + 2.4), 0x4f6a5c); add(new THREE.BoxGeometry(0.07, 0.7, 0.07).translate(x, y + 8.1, z + 2.4), 0xd4af37); add(new THREE.BoxGeometry(0.4, 0.07, 0.07).translate(x, y + 8.2, z + 2.4), 0xd4af37); }
        // Häuser im Ring um den Platz, mit der Front zur Mitte
        for (let k = 0, tr = 0; k < n && tr < 260; tr++) {
            const a = rnd() * 6.2832, q = 6 + Math.sqrt(rnd()) * (R - 6), x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q; if (put.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + 2.3)) continue;
            const f = low(x, z, 1.4); if (!f || f.d > (tr < 160 ? 0.8 : 1.5)) continue;
            put.push([x, z, 2.3]); claim({ x, z }, 1.5); house(bin, protos[k % 4 === 3 ? 2 : k % 2], x, f.lo + 0.05, z, Math.atan2(t.x - x, t.z - z) + (rnd() - 0.5) * 0.5); k++;
        }
        // Platz mit Laternen
        const heads = []; for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4, x = t.x + Math.cos(a) * 4.6, z = t.z + Math.sin(a) * 4.6, y = heightAt(x, z); add(new THREE.CylinderGeometry(0.04, 0.06, 2.4, 6).translate(x, y + 1.1, z), 0x2b2f36); heads.push(new THREE.SphereGeometry(0.17, 8, 6).translate(x, y + 2.4, z)); }
        for (const [mat, q] of bin) { const m = new THREE.Mesh(mergeGeometries(q.l, false), mat); m.castShadow = q.cast; m.receiveShadow = true; group.add(m); }
        const ex = new THREE.Mesh(mergeGeometries(extra), vc); ex.castShadow = true; group.add(ex, new THREE.Mesh(mergeGeometries(heads), lampMat));
    };
    towns.forEach((t, i) => {
        if (!t.own) buildTown(t);
        const bx = t.own ? t.x + 4 : t.x + 1, bz = t.own ? t.z + 4 : t.z + 1.5, y = heightAt(bx, bz) ?? 0, cloth = new THREE.MeshStandardMaterial({ vertexColors: true, color: OPEN, roughness: 0.6, emissive: OPEN, emissiveIntensity: 0.1 });
        const b = new THREE.Group(), e = new THREE.Mesh(envelope, cloth), k = new THREE.Mesh(basket, vc); b.add(e, k); b.position.set(bx, y + 17, bz); b.userData.noLod = true; group.add(b);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, y, bz), new THREE.Vector3(bx, y + 15.4, bz)]), rope); group.add(line);
        const lb = makeLabel(); lb.sp.position.set(bx, y + 25, bz); lb.sp.userData.town = i; group.add(lb.sp);
        let bus = null;
        out.push({ t, b, cloth, line, lb, bx, bz, y, col: new THREE.Color(OPEN), set(v, side, on) { this.col.setHex(sideCol(side)); lb.set(t.name, v, side);
            if (on && !bus) { bus = makeBus(i * 2); const a = pick(t); bus.position.set(a.x, heightAt(a.x, a.z) + 0.02, a.z); bus.rotation.y = a.yaw; group.add(bus); } if (bus) bus.visible = !!on; } });
    });
    let dark = 0, last = null;
    group.userData = {
        towns: out,
        setNight: (d) => { dark = d; lampMat.color.setHex(d > 0.25 ? 0xffe2a0 : 0x8c8674); },
        /** Stand der Regeln übernehmen (jede Sekunde). */
        sync: (view) => view.forEach((v, i) => out[i] && out[i].set(v.v, v.side, v.bus)),
        update(t, cam, labels = true) {
            const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
            out.forEach((o, i) => {
                const sx = Math.sin(t * 0.4 + i * 1.9) * 0.7, sz = Math.cos(t * 0.31 + i) * 0.7; o.b.position.set(o.bx + sx, o.y + 17 + Math.sin(t * 0.55 + i) * 0.35, o.bz + sz); o.b.rotation.y = t * 0.06 + i;
                const p = o.line.geometry.attributes.position; p.setXYZ(1, o.b.position.x, o.b.position.y - 1.6, o.b.position.z); p.needsUpdate = true;
                o.cloth.color.lerp(o.col, 1 - Math.exp(-dt * 1.5)); o.cloth.emissive.copy(o.cloth.color); o.cloth.emissiveIntensity = 0.42 + dark * 0.25;
                // Schild: am Bildschirm ungefähr gleich groß, ganz nah und ganz fern ausgeblendet
                const d = cam.position.distanceTo(o.lb.sp.position), k = d * 0.075 * Math.tan(cam.fov * 0.00873) / 0.52; o.lb.sp.visible = labels && d > 28 && d < 620; o.lb.sp.scale.set(k * 2.4, k * 0.7, 1); o.lb.sp.material.opacity = Math.min(1, (d - 28) / 25, (620 - d) / 80);
            });
        }
    };
    return group;
}
