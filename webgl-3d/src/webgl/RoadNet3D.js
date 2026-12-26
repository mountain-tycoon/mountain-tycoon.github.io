// Das Straßennetz im Tal: verbindet die Orte jenseits deines Gebiets untereinander, mit deiner Einfahrt (Tunnel am
// Kartenrand) und mit dem Skigebiet des Rivalen. `planNet` sucht Orte und Trassen, `createNet` baut Fahrbahn, Dämme und
// Verkehr. Die Autos sind keine Deko: jeder Wagen gehört zu einem Ort und fährt dorthin, wohin es die Leute von dort nach
// Angebot und Nachfrage zieht (`go` aus engine/valley.js). Alles im Umland, dein Bauland bleibt frei.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCar, makeBus } from './Cars3D.js';

const C = 6, HW = 1.9, LANE = 0.85;                               // Zellengröße der Trassensuche, halbe Fahrbahnbreite, Abstand zur Mitte
const NB = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]].map(([a, b]) => [a, b, Math.hypot(a, b)]);

/** Halde für die Wegsuche (Zelle, Kosten). */
const heap = () => {
    const v = [], k = [];
    return {
        get n() { return v.length; },
        push(a, c) { let i = v.length; v.push(a); k.push(c); while (i) { const p = (i - 1) >> 1; if (k[p] <= c) break; v[i] = v[p]; k[i] = k[p]; i = p; } v[i] = a; k[i] = c; },
        pop() { const a = v[0], c = k[0], b = v.pop(), d = k.pop(), n = v.length; if (n) { let i = 0; for (;;) { let q = i * 2 + 1; if (q >= n) break; if (q + 1 < n && k[q + 1] < k[q]) q++; if (k[q] >= d) break; v[i] = v[q]; k[i] = k[q]; i = q; } v[i] = b; k[i] = d; } return [a, c]; }
    };
};

/**
 * @param o.R        halbe Kantenlänge des Suchgebiets · o.r0 / o.r1  Abstand der Orte von der Mitte (Quadrat)
 * @param o.pass(x,z)  darf dort eine Straße liegen? · o.wet(x,z)  Wasser · o.heightAt
 * @param o.me, o.his  Einfahrten { x, z } · o.n  Zahl der Orte · o.away  Kreise ohne Orte · o.flatten(x,z,r)  Ortsplatz einebnen
 * @returns {{ towns: {x,z}[], chains: {x,z}[][], ends } | null}
 */
export function planNet({ R, r0, r1, heightAt, wet, pass, me, his, n, away = [], flatten, towns: given }) {
    const N = Math.floor(R * 2 / C) + 1, id = (x, z) => Math.round((z + R) / C) * N + Math.round((x + R) / C), X = (i) => (i % N) * C - R, Z = (i) => Math.floor(i / N) * C - R;
    const H = new Float32Array(N * N), W = new Uint8Array(N * N), OK = new Uint8Array(N * N);
    const fill = (i) => { const x = X(i), z = Z(i); OK[i] = pass(x, z) ? 1 : 0; if (OK[i]) { const h = heightAt(x, z); if (h == null) OK[i] = 0; else { H[i] = h; W[i] = wet(x, z) ? 1 : 0; } } };
    for (let i = 0; i < N * N; i++) fill(i);
    const near = (x, z, r = 40) => { let b = -1, bd = r * r; for (let i = 0; i < N * N; i++) if (OK[i] && !W[i]) { const d = (X(i) - x) ** 2 + (Z(i) - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    const road = new Map();                                          // Zelle → Nachbarzellen im Netz
    const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!road.has(p)) road.set(p, new Set()); road.get(p).add(q); } };
    /** Billigste Wege ab `from`; `known` = Rabatt auf vorhandene Straßen, `beside` = Aufschlag für Parallelstraßen. */
    const search = (from, to = -1, known = 1, beside = null) => {
        const D = new Float64Array(N * N).fill(Infinity), P = new Int32Array(N * N).fill(-1), Q = heap(); for (const f of from) { D[f] = 0; Q.push(f, 0); }
        while (Q.n) {
            const [a, c] = Q.pop(); if (c > D[a]) continue; if (a === to) break;
            const ax = a % N, az = Math.floor(a / N);
            for (const [dx, dz, l] of NB) {
                const bx = ax + dx, bz = az + dz; if (bx < 0 || bz < 0 || bx >= N || bz >= N) continue; const b = bz * N + bx; if (!OK[b]) continue;
                const on = known < 1 && road.get(a)?.has(b), g = W[a] || W[b] ? 0 : Math.abs(H[b] - H[a]) / (l * C);
                const w = c + l * C * (on ? known : 1) * (1 + Math.min(45, (g / 0.115) ** 2 * 1.6) + (W[b] ? 7 : 0)) * (!on && beside && beside[b] ? 2.6 : 1);
                if (w < D[b]) { D[b] = w; P[b] = a; Q.push(b, w); }
            }
        }
        return { D, P };
    };
    const lay = ({ P }, to) => { for (let b = to, k = 0; P[b] >= 0 && k < 9999; k++) { link(b, P[b]); b = P[b]; } };
    const A = near(me.x, me.z), B = near(his.x, his.z); if (A < 0 || B < 0) return null;
    const S0 = search([A]), S1 = search([B]); if (!Number.isFinite(S0.D[B])) return null;
    // ----- Orte: flach, trocken, am Weg zwischen beiden Gebieten, gut verteilt -----
    let towns = given ? given.map(t => ({ x: t.x, z: t.z })) : null;
    if (!towns) {
        const cand = [];
        for (let i = 0; i < N * N; i++) {
            if (!OK[i] || W[i] || !Number.isFinite(S0.D[i])) continue; const x = X(i), z = Z(i), e = Math.max(Math.abs(x), Math.abs(z)); if (e < r0 || e > r1) continue;
            let m = 0; for (let k = 0; k < 14 && m < 99; k++) { const r = k < 7 ? 10 : 20, a = k * 0.898, j = id(x + Math.cos(a) * r, z + Math.sin(a) * r); m = Math.max(Math.abs(x), Math.abs(z)) + r > R || !OK[j] || W[j] ? 99 : Math.max(m, Math.abs(H[j] - H[i]) * (r === 10 ? 1.3 : 1)); }
            if (m > 15 || away.some(o => Math.hypot(o.x - x, o.z - z) < o.r)) continue;
            cand.push({ x, z, s: m * 9 + (S0.D[i] + S1.D[i] - S0.D[B]) * 0.09, me: S0.D[i] < S1.D[i] });
        }
        cand.sort((p, q) => p.s - q.s); towns = [];
        // Auf jede Seite höchstens drei, solange es geht: sonst drängt sich alles bei einem von beiden
        for (const [gap, side] of [[170, 3], [130, 3], [95, 3], [130, n], [95, n], [70, n]]) for (const q of cand) { if (towns.length >= n) break; if (towns.filter(t => t.me === q.me).length >= side) continue; if (towns.some(t => Math.hypot(t.x - q.x, t.z - q.z) < gap)) continue; towns.push({ x: q.x, z: q.z, me: q.me }); }
        towns.sort((p, q) => S0.D[id(p.x, p.z)] - S0.D[id(q.x, q.z)]);
    }
    if (!towns.length) return null;
    for (const t of towns) flatten(t.x, t.z, t.r || 24);
    for (let i = 0; i < N * N; i++) if (OK[i] && towns.some(t => Math.abs(t.x - X(i)) < 52 && Math.abs(t.z - Z(i)) < 52)) fill(i);
    if (given) for (const t of towns) { const i = id(t.x, t.z), h = heightAt(X(i), Z(i)); if (h != null) { OK[i] = 1; H[i] = h; W[i] = 0; } }      // gespeicherte Orte bleiben, auch wenn das Gelände auf diesem Gerät etwas anders gerechnet ist
    // ----- Netz: Talstraße, dann jeder Ort daran, zuletzt Querverbindungen, wo der Umweg groß ist -----
    lay(search([A], B), B);
    const T = towns.map(t => id(t.x, t.z));
    for (const t of T) if (!road.has(t)) { lay(search([...road.keys()], t), t); }
    const walk = (a) => { const D = new Map([[a, 0]]), Q = heap(); Q.push(a, 0); while (Q.n) { const [p, c] = Q.pop(); if (c > D.get(p)) continue; for (const q of road.get(p)) { const w = c + Math.hypot(X(p) - X(q), Z(p) - Z(q)); if (!(w >= D.get(q))) { D.set(q, w); Q.push(q, w); } } } return D; };
    for (let k = 0; k < 2; k++) {
        let best = null; const nodes = [...T, B];
        for (let i = 0; i < nodes.length; i++) { if (!road.has(nodes[i])) continue; const D = walk(nodes[i]); for (let j = i + 1; j < nodes.length; j++) { const air = Math.hypot(X(nodes[i]) - X(nodes[j]), Z(nodes[i]) - Z(nodes[j])), q = (D.get(nodes[j]) || 0) / air; if (air < 420 && q > 1.7 && (!best || q > best.q)) best = { q, a: nodes[i], b: nodes[j] }; } }
        if (!best) break;
        const by = new Uint8Array(N * N); for (const c of road.keys()) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) by[c + a * N + b] = 1;
        const q = search([best.a], best.b, 0.8, by); if (q.P[best.b] < 0) break; lay(q, best.b);
    }
    // ----- in Stücke zwischen den Kreuzungen zerlegen -----
    const keep = new Set([A, B, ...T]), node = (c) => keep.has(c) || road.get(c).size !== 2, chains = [], used = new Set(), ek = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
    for (const c of road.keys()) if (node(c)) for (const d of road.get(c)) {
        if (used.has(ek(c, d))) continue; const l = [c]; let p = c, q = d;
        for (;;) { used.add(ek(p, q)); l.push(q); if (node(q)) break; const nx = [...road.get(q)].find(e => e !== p); if (nx == null) break; p = q; q = nx; }
        chains.push({ a: l[0], b: l[l.length - 1], pts: l.map(i => ({ x: X(i), z: Z(i) })) });
    }
    return { towns: towns.map(t => ({ ...t, node: id(t.x, t.z) })), chains, me: A, his: B, deg: (i) => (road.get(i) ? road.get(i).size : 0), at: (i) => ({ x: X(i), z: Z(i) }), len: S0.D[B] };
}

/** Enden fest, dazwischen rund; danach gleichmäßig alle zwei Einheiten ein Punkt. */
const curve = (pts) => {
    let p = pts; for (let k = 0; k < 4; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) q.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }); if (i < p.length - 2) q.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 }); } q.push(p[p.length - 1]); p = q; }
    const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    const L = S[S.length - 1], n = Math.max(2, Math.round(L / 2)), out = []; let j = 0;
    for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < S.length - 2 && S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1); out.push({ x: p[j].x + (p[j + 1].x - p[j].x) * f, z: p[j].z + (p[j + 1].z - p[j].z) * f }); }
    return { P: out, L };
};

/**
 * @param o.net  Ergebnis von planNet · o.mats { road, line, bank } der Szene · o.wet, o.heightAt
 * @param o.big  Größe je Ort · o.lots  Parkplatz beim Rivalen: { x, z, yaw, y } | null
 */
export function createNet({ net, heightAt, wet, mats, big, lot }) {
    const group = new THREE.Group(), ground = (x, z) => heightAt(x, z) ?? 0;
    const cross = (p, tx, tz) => { if (wet(p.x, p.z)) return null; let y = -1e9; for (const o of [-HW - 0.3, -HW * 0.5, 0, HW * 0.5, HW + 0.3]) y = Math.max(y, ground(p.x - tz * o, p.z + tx * o)); return y + 0.2; };
    const nodeY = new Map(), ny = (i) => { if (!nodeY.has(i)) { const c = net.at(i); let y = ground(c.x, c.z); for (let k = 0; k < 8; k++) y = Math.max(y, ground(c.x + Math.cos(k * 0.785) * 2.6, c.z + Math.sin(k * 0.785) * 2.6)); nodeY.set(i, y + 0.2); } return nodeY.get(i); };
    // ----- Höhenprofil: über dem Boden, Buckel geglättet, über Wasser und Senken als Damm -----
    const chains = net.chains.map((c0) => { const c = { ...c0 };
        const { P, L } = curve(c.pts), n = P.length, y = new Array(n);
        P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.g = cross(p, p.tx, p.tz); });
        const ya = ny(c.a), yb = ny(c.b); let last = ya, from = 0;
        for (let i = 0; i < n; i++) { const g = i === n - 1 ? yb : i ? P[i].g : ya; if (g == null) continue; for (let k = from + 1; k < i; k++) if (P[k].g == null) y[k] = last + (g - last) * (k - from) / (i - from); y[i] = g; last = g; from = i; }
        c.y = y; c.lo = P.map((p, i) => (p.g == null ? y[i] : p.g));
        return { a: c.a, b: c.b, P, L, n, y, lo: c.lo };
    });
    // Steile Stellen bekommen eine Rampe (höchstens 17 %), auch über Kreuzungen hinweg
    const ease = () => { for (let k = 0; k < 14; k++) { let mv = 0; for (const { y, n, a, b, L } of chains) { const m = 0.17 * L / (n - 1); y[0] = nodeY.get(a); y[n - 1] = nodeY.get(b); for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - m); for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - m); for (const [q, v] of [[a, y[0]], [b, y[n - 1]]]) if (v > nodeY.get(q) + 0.01) { nodeY.set(q, v); mv = 1; } } if (!mv) break; } };
    ease(); for (const { y, lo, n } of chains) for (let k = 0; k < 26; k++) { const o = y.slice(); for (let i = 1; i < n - 1; i++) y[i] = Math.max(lo[i], (o[i - 1] + 2 * o[i] + o[i + 1]) / 4); } ease();
    for (const c of chains) c.P.forEach((p, i) => { p.y = c.y[i]; });
    // ----- Fahrbahn, Mittellinie, geräumter Rand mit Böschung -----
    const rp = [], ri = [], lp = [], li = [], bp = [], bi = [], ends = chains.flatMap(c => [[c.a, c, 0], [c.b, c, 1]]);
    const town = new Set(net.towns.map(t => t.node)), PLAZA = 7;
    const open = (x, z, c, i) => { if (lot && Math.hypot(lot.x - x, lot.z - z) < 9.5) return true; for (const nd of [c.a, c.b]) if (town.has(nd) && Math.hypot(net.at(nd).x - x, net.at(nd).z - z) < PLAZA + 0.2) return true; const s = i * c.L / (c.n - 1); for (const [nd, end] of [[c.a, s], [c.b, c.L - s]]) { if (end > 60) continue; for (const [m, q, e] of ends) { if (m !== nd || q === c) continue; for (let k = 0; k < Math.min(q.n, 32); k++) { const p = q.P[e ? q.n - 1 - k : k]; if (Math.hypot(p.x - x, p.z - z) < HW + 0.5) return true; } } if (net.deg(nd) > 2 && Math.hypot(net.at(nd).x - x, net.at(nd).z - z) < 3.1) return true; } return false; };
    for (const c of chains) {
        const r0 = rp.length / 3, l0 = lp.length / 3, b0 = bp.length / 3;
        c.P.forEach((p, i) => {
            const nx = -p.tz, nz = p.tx; for (const s of [1, -1]) { rp.push(p.x + nx * HW * s, p.y, p.z + nz * HW * s); lp.push(p.x + nx * 0.09 * s, p.y + 0.04, p.z + nz * 0.09 * s); }
            const cut = [];
            for (const s of [1, -1]) {
                const at = (o) => [p.x + nx * o * s, p.z + nz * o * s], [gx, gz] = at(HW + 1.1), h = Math.max(0, p.y - ground(gx, gz)), w = HW + 1.1 + Math.min(9, h * 1.1), [fx, fz] = at(w), [ax, az] = at(HW - 0.05), [mx, mz] = at(HW + 0.4);
                bp.push(ax, p.y - 0.06, az, mx, p.y + 0.24, mz, gx, p.y + 0.02, gz, fx, Math.min(p.y - 0.1, ground(fx, fz) - 0.35), fz); cut.push(open(mx, mz, c, i));
            }
            p.cut = cut; p.plaza = [c.a, c.b].some(nd => town.has(nd) && Math.hypot(net.at(nd).x - p.x, net.at(nd).z - p.z) < PLAZA);
            if (!i) return;
            const a = r0 + i * 2; ri.push(a - 2, a - 1, a, a - 1, a + 1, a); if (i % 3 && !p.plaza) { const l = l0 + i * 2; li.push(l - 2, l - 1, l, l - 1, l + 1, l); }
            const q = b0 + i * 8, o = c.P[i - 1].cut; for (let s = 0; s < 2; s++) if (!cut[s] && !o[s]) for (let k = 0; k < 3; k++) { const e = q + s * 4 + k; bi.push(e - 8, e - 7, e, e - 7, e + 1, e); }
        });
    }
    const mesh = (p, i, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.receiveShadow = true; group.add(q); return q; };
    // Kreuzungen: Asphaltplatte; in der Ortsmitte größer (Dorfplatz)
    const disc = (x, y, z, r) => { const o = rp.length / 3; rp.push(x, y, z); for (let k = 0; k <= 24; k++) rp.push(x + Math.cos(k / 24 * 6.2832) * r, y, z + Math.sin(k / 24 * 6.2832) * r); for (let k = 0; k < 24; k++) ri.push(o, o + k + 2, o + k + 1); };
    for (const [i, y] of nodeY) { const p = net.at(i), t = town.has(i); if (t) disc(p.x, y + 0.01, p.z, PLAZA); else if (net.deg(i) > 2) disc(p.x, y + 0.01, p.z, 2.7); }
    if (lot) { const s = Math.sin(lot.yaw), k = Math.cos(lot.yaw), o = rp.length / 3; for (const [a, b] of [[-8, -4], [8, -4], [8, 4], [-8, 4]]) rp.push(lot.x + k * a + s * b, lot.y, lot.z - s * a + k * b); ri.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    mesh(rp, ri, mats.road); mesh(lp, li, mats.line); mesh(bp, bi, mats.bank);

    // ===== VERKEHR =====
    const kinds = ['wagon', 'suv', 'bulli', 'mini', 'ev', 'pickup', 'woody'], FIX = { glass: 0x1c2c3a, lamp: 0xfff6d8, tail: 0xb01818 };
    const flat = (g) => { const l = []; g.children.forEach((m) => { if (!m.isMesh) return; const q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); if (!q.attributes.color) { const n = q.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(m.material.emissive?.r > 0.5 && m.material.emissive.g < 0.2 ? FIX.tail : m.material.emissive?.r > 0.5 ? FIX.lamp : FIX.glass); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); } l.push(q.index ? q.toNonIndexed() : q); }); return mergeGeometries(l); };
    const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 }), cars = [], per = net.towns.map((_, i) => 5 + (big[i] || 1) * 3);
    net.towns.forEach((t, i) => { for (let k = 0; k < per[i]; k++) cars.push({ t: i, kind: (i * 3 + k) % kinds.length, k, bus: 0 }); cars.push({ t: i, kind: kinds.length, k: per[i], bus: 1 }, { t: i, kind: kinds.length + 1, k: per[i] + 1, bus: -1 }); });
    const ims = [...kinds.map((q, i) => flat(makeCar(i * 7 + 3, q))), flat(makeBus(0)), flat(makeBus(0))].map((g, v) => { const l = cars.filter(c => c.kind === v), im = new THREE.InstancedMesh(g, carMat, Math.max(1, l.length)); im.count = l.length; im.frustumCulled = false; l.forEach((c, i) => { c.im = im; c.i = i; im.setColorAt(i, new THREE.Color(v < kinds.length ? 0xffffff : v === kinds.length ? 0x9fd2ff : 0xffc83c)); }); im.userData.noLod = true; group.add(im); return im; });
    // Scheinwerfer und Rücklichter: ein Punktnetz
    const lpos = new Float32Array(cars.length * 6).fill(-9999), lcol = new Float32Array(cars.length * 6); cars.forEach((_, i) => { lcol.set([1, 0.93, 0.72, 0.9, 0.1, 0.06], i * 6); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
    const lm = new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false }), lights = new THREE.Points(lg, lm); lights.frustumCulled = false; lights.visible = false; group.add(lights);

    // Wege von Knoten zu Knoten über die Stücke
    const adj = new Map(); chains.forEach((c, i) => { for (const [a, b, d] of [[c.a, c.b, 1], [c.b, c.a, -1]]) (adj.get(a) || adj.set(a, []).get(a)).push([b, i, d, c.L]); });
    const memo = new Map(), route = (a, b) => {
        const k = a + '>' + b; if (memo.has(k)) return memo.get(k);
        const D = new Map([[a, 0]]), P = new Map(), Q = heap(); Q.push(a, 0);
        while (Q.n) { const [p, c] = Q.pop(); if (p === b) break; if (c > D.get(p)) continue; for (const [q, i, d, L] of adj.get(p) || []) if (!(c + L >= D.get(q))) { D.set(q, c + L); P.set(q, [p, i, d]); Q.push(q, c + L); } }
        let r = null; if (P.has(b)) { r = { legs: [], L: D.get(b) }; for (let q = b; q !== a;) { const e = P.get(q); r.legs.unshift([e[1], e[2]]); q = e[0]; } } memo.set(k, r); return r;
    };
    let rnd = 12345; const R = () => { rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0; return rnd / 4294967296; };
    const ring = (t, k) => { const p = net.at(net.towns[t].node), a = k * 0.45 + t, r = 5.7; return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, y: ny(net.towns[t].node) + 0.02, yaw: Math.PI / 2 - a }; };      // Stellplätze rings um den Platz, innen läuft der Kreisverkehr um den Brunnen
    cars.forEach((c) => { c.st = 'home'; c.wait = R() * 40; c.v = 0; c.at = 'home'; c.slot = null; });
    const buck = chains.map(() => [[], []]), m4 = new THREE.Matrix4(), e4 = new THREE.Euler(0, 0, 0, 'YXZ'), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), nil = new THREE.Vector3(0, 0, 0);
    const lots = lot ? Array.from({ length: 14 }, (_, i) => { const a = (i % 7 - 3) * 2.1, b = i < 7 ? -2.2 : 2.2, s = Math.sin(lot.yaw), k = Math.cos(lot.yaw); return { x: lot.x + k * a + s * b, z: lot.z - s * a + k * b, y: lot.y + 0.02, yaw: lot.yaw + (i < 7 ? 0 : Math.PI), by: null }; }) : [];
    const free = (c) => { if (c.slot) { c.slot.by = null; c.slot = null; } };
    let last = null, dark = 0, S = { go: [], bus: [], his: false, me: false, lead: [] };
    const sent = { me: 0, his: 0 };
    const start = (c) => {
        const T = net.towns[c.t].node, my = c.bus > 0 ? 1 : c.bus < 0 ? 0 : S.go[c.t] ?? 0.5; let to = R() < my ? 'me' : 'his';
        if (to === 'his' && !S.his) to = 'me'; if (to === 'me' && !S.me) to = S.his && !c.bus ? 'his' : 'town'; if (!c.bus && R() < 0.12) to = 'town';
        const o = net.towns[Math.floor(R() * net.towns.length)].node, dst = to === 'me' ? net.me : to === 'his' ? net.his : o; if (dst === T || c.bus && to === 'town') { c.wait = 8; return; }
        const r = route(T, dst); if (!r) { c.wait = 30; return; }
        if (to !== 'town') sent[to]++; c.to = to; c.dst = dst; go(c, r);
    };
    const go = (c, r) => { c.r = r; c.li = 0; c.s = 0; c.v = 0; c.st = 'drive'; if (c.x != null && c.y > -900) { c.px = c.x; c.pz = c.z; c.yaw = c.ry; c.pt = 0; } else c.yaw = null; free(c); };
    const put = (c, x, y, z, yaw, pitch, show = 1) => {
        c.x = x; c.y = show ? y : -9999; c.z = z; c.ry = yaw; c.im.setMatrixAt(c.i, m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(pitch, yaw, 0)), show ? one : nil));
        const o = cars.indexOf(c) * 6, on = show && c.st === 'drive', hx = Math.sin(yaw), hz = Math.cos(yaw); if (on) { lpos[o] = x + hx * 1.1; lpos[o + 1] = y + 0.45; lpos[o + 2] = z + hz * 1.1; lpos[o + 3] = x - hx * 1.1; lpos[o + 4] = y + 0.45; lpos[o + 5] = z - hz * 1.1; } else lpos.fill(-9999, o, o + 6);
    };
    const park = (c) => { const h = c.at === 'home' ? ring(c.t, c.k) : c.at === 'his' ? c.slot : null; const on = h && !(c.bus > 0 && !S.bus[c.t] || c.bus < 0 && S.lead[c.t] >= 0); put(c, h ? h.x : 0, h ? h.y : -9999, h ? h.z : 0, h ? h.yaw : 0, 0, on ? 1 : 0); };
    cars.forEach(park);
    group.userData = {
        chains, cars, net, sent, route,
        /** Straßenlänge von einem Ort zu beiden Gebieten. */
        dist: (i) => ({ me: route(net.towns[i].node, net.me)?.L ?? 600, his: route(net.towns[i].node, net.his)?.L ?? 600 }),
        townY: (i) => ny(net.towns[i].node),
        /** Netz als Linien für die Talkarte. */
        lines: () => chains.map(c => c.P.filter((_, i) => i % 6 === 0 || i === c.n - 1).map(p => [Math.round(p.x), Math.round(p.z)])),
        sync(s) { S = s; }, setNight(d) { dark = d; lights.visible = d > 0.12; lm.opacity = Math.min(1, d * 1.4); },
        update(t) {
            const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t; if (!dt) return;
            for (const b of buck) { b[0].length = 0; b[1].length = 0; }
            for (const c of cars) if (c.st === 'drive') { const [i, d] = c.r.legs[c.li]; buck[i][d > 0 ? 0 : 1].push(c); }
            for (const c of cars) {
                if (c.st !== 'drive') {
                    if (c.sl > 0) {                                              // einparken: vom Straßenende auf den Stellplatz gleiten
                        c.sl -= dt; const h = c.goal, f = 1 - Math.max(0, c.sl) / 1.6, e = f * f * (3 - 2 * f), dy = Math.atan2(Math.sin(h.yaw - c.fy), Math.cos(h.yaw - c.fy));
                        put(c, c.fx + (h.x - c.fx) * e, h.y, c.fz + (h.z - c.fz) * e, c.fy + dy * e, 0); if (c.sl <= 0) park(c); continue;
                    }
                    if (c.bus > 0 && !S.bus[c.t] && c.at === 'home' || c.bus < 0 && S.lead[c.t] >= 0 && c.at === 'home') { if (!c.off) { c.off = 1; park(c); } continue; } if (c.off) { c.off = 0; park(c); }
                    c.wait -= dt * (c.bus ? 1 : 1 - dark * 0.8);
                    if (c.wait > 0) continue;
                    if (c.at === 'home') { start(c); if (c.st !== 'drive') c.wait = Math.max(c.wait, 4); } else { const r = route(c.dst, net.towns[c.t].node); if (r) go(c, r); c.back = 1; }
                    continue;
                }
                const [i, d] = c.r.legs[c.li], ch = chains[i], left = ch.L - c.s, lastLeg = c.li === c.r.legs.length - 1;
                // Kurve voraus, Ziel und Vordermann bestimmen das Tempo
                const F = (s) => Math.max(0, Math.min(ch.n - 1.001, (d > 0 ? s : ch.L - s) / ch.L * (ch.n - 1))), f = F(c.s), a = ch.P[f | 0], b = ch.P[(f | 0) + 1], w = f - (f | 0), g = ch.P[F(c.s + 9) | 0];
                let hx = (a.tx + (b.tx - a.tx) * w) * d, hz = (a.tz + (b.tz - a.tz) * w) * d; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
                const bend = Math.acos(Math.max(-1, Math.min(1, hx * g.tx * d + hz * g.tz * d))); let want = (c.bus ? 9 : 11.5) / (1 + bend * 1.8); if (left < 10) want = Math.min(want, lastLeg ? 2.2 + left * 0.7 : 5.5 + left * 0.4);
                for (const o of buck[i][d > 0 ? 0 : 1]) if (o !== c) { const gap = o.s - c.s; if (gap > 0 && gap < 11 || gap === 0 && o.k < c.k) want = Math.min(want, Math.max(0, (gap - (o.bus ? 4.6 : 3.4)) * 1.5)); }
                c.v += Math.max(-9 * dt, Math.min(3 * dt, want - c.v)); c.s += Math.max(0, c.v) * dt;
                if (c.s >= ch.L - (lastLeg && c.back ? 4.2 : 0)) {
                    if (!lastLeg) { c.s -= ch.L; c.li++; }
                    else {
                        c.st = 'rest';
                        if (c.back) { c.back = 0; c.at = 'home'; c.wait = c.bus ? 6 : 10 + R() * 34; }
                        else { c.at = c.to; c.wait = c.bus ? 5 : 16 + R() * 30; if (c.to === 'his') { const q = lots.find(l => !l.by); if (q) { q.by = c; c.slot = q; } } }
                        c.v = 0; const h = c.at === 'home' ? ring(c.t, c.k) : c.slot; if (h) { c.sl = 1.6; c.goal = h; c.fx = c.px; c.fz = c.pz; c.fy = c.yaw; put(c, c.px, c.y, c.pz, c.yaw, 0); } else park(c); continue;
                    }
                }
                let x = a.x + (b.x - a.x) * w - hz * LANE, z = a.z + (b.z - a.z) * w + hx * LANE; for (const nd of [ch.a, ch.b]) if (town.has(nd)) { const p = net.at(nd), r = Math.hypot(x - p.x, z - p.z); if (r < 2.9) { x = p.x + (x - p.x) / (r || 1) * 2.9; z = p.z + (z - p.z) / (r || 1) * 2.9; } }
                const y = a.y + (b.y - a.y) * w, yaw = Math.atan2(hx, hz), pitch = -Math.atan2((b.y - a.y) * d, 2);
                if (c.yaw == null) { c.yaw = yaw; c.px = x; c.pz = z; c.pt = pitch; }
                const k = 1 - Math.exp(-dt * 9); let dy = yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * k; c.pt += (pitch - c.pt) * k; const jump = Math.hypot(x - c.px, z - c.pz) > 7; c.px = jump ? x : c.px + (x - c.px) * Math.min(1, k * 1.6); c.pz = jump ? z : c.pz + (z - c.pz) * Math.min(1, k * 1.6);
                // Einfahrt zu dir: die letzten Meter im dunklen Tunnel
                put(c, c.px, y + 0.02, c.pz, c.yaw, c.pt);
            }
            for (const im of ims) im.instanceMatrix.needsUpdate = true; if (lights.visible) lg.attributes.position.needsUpdate = true;
        }
    };
    return group;
}
