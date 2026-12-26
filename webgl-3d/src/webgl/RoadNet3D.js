// Das Straßennetz im Tal, geplant in engine/valleyRoads.js: `createNet` baut Talstraße, Stichstraßen, Brücken, Dämme und
// Verkehr. Die Autos sind keine Deko: jeder Wagen gehört zu einem Ort (oder kommt durch einen der beiden Tunnel von auswärts) und
// fährt dorthin, wohin es die Leute nach Angebot und Nachfrage zieht (`go` aus engine/valley.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCar, makeBus } from './Cars3D.js';
import { makeBridge, makePortal } from './ValleyParts3D.js';

const HW = 1.9, LANE = 0.85;                                      // halbe Fahrbahnbreite, Abstand zur Mitte

/** Halde für die Wegsuche (Knoten, Kosten). */
const heap = () => {
    const v = [], k = [];
    return {
        get n() { return v.length; },
        push(a, c) { let i = v.length; v.push(a); k.push(c); while (i) { const p = (i - 1) >> 1; if (k[p] <= c) break; v[i] = v[p]; k[i] = k[p]; i = p; } v[i] = a; k[i] = c; },
        pop() { const a = v[0], c = k[0], b = v.pop(), d = k.pop(), n = v.length; if (n) { let i = 0; for (;;) { let q = i * 2 + 1; if (q >= n) break; if (q + 1 < n && k[q + 1] < k[q]) q++; if (k[q] >= d) break; v[i] = v[q]; k[i] = k[q]; i = q; } v[i] = b; k[i] = d; } return [a, c]; }
    };
};

/** Enden fest, dazwischen rund; danach gleichmäßig alle zwei Einheiten ein Punkt. */
const curve = (pts) => {
    let p = pts; for (let k = 0; k < 4; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) q.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }); if (i < p.length - 2) q.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 }); } q.push(p[p.length - 1]); p = q; }
    const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    const L = S[S.length - 1], n = Math.max(2, Math.round(L / 2)), out = []; let j = 0;
    for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < S.length - 2 && S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1); out.push({ x: p[j].x + (p[j + 1].x - p[j].x) * f, z: p[j].z + (p[j + 1].z - p[j].z) * f }); }
    return { P: out, L };
};

/**
 * @param o.net  Ergebnis von planValleyNet · o.mats { road, line, bank } der Szene · o.wet, o.heightAt
 * @param o.big  Größe je Ort · o.lots  Parkplätze beim Rivalen, einer je `net.his`: { x, z, yaw, y }
 */
export function createNet({ net, heightAt, wet, mats, big, lots: parks }) {
    const group = new THREE.Group(), ground = (x, z) => heightAt(x, z) ?? 0;
    const cross = (p, tx, tz) => { if (!net.tunnel(p.x, p.z) && net.mouth(p.x, p.z)) { const b = net.base(p.x, p.z); let y = b; for (const o of [-HW, 0, HW]) y = Math.max(y, Math.min(b + 1.4, ground(p.x - tz * o, p.z + tx * o))); return y + 0.2; } if (net.tunnel(p.x, p.z)) { p.tun = 1; return null; } if (wet(p.x, p.z)) return null; let y = -1e9; for (const o of [-HW - 0.3, -HW * 0.5, 0, HW * 0.5, HW + 0.3]) y = Math.max(y, ground(p.x - tz * o, p.z + tx * o)); return y + 0.2; };
    const nodeY = new Map(), ny = (i) => { if (!nodeY.has(i)) { const c = net.at(i); if (net.gates.includes(i)) { nodeY.set(i, net.base(c.x, c.z) + 0.2); return nodeY.get(i); } let y = ground(c.x, c.z); for (let k = 0; k < 8; k++) y = Math.max(y, ground(c.x + Math.cos(k * 0.785) * 2.6, c.z + Math.sin(k * 0.785) * 2.6)); nodeY.set(i, y + 0.2); } return nodeY.get(i); };
    // ----- Höhenprofil: über dem Boden, Buckel geglättet, über Wasser und Senken als Damm -----
    const chains = net.chains.map((c0) => { const c = { ...c0 };
        const { P, L } = curve(c.pts), n = P.length, y = new Array(n);
        P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.g = cross(p, p.tx, p.tz); });
        const ya = ny(c.a), yb = ny(c.b); let last = ya, from = 0;
        for (let i = 0; i < n; i++) { const g = i === n - 1 ? yb : i ? P[i].g : ya; if (g == null) continue; for (let k = from + 1; k < i; k++) if (P[k].g == null) y[k] = last + (g - last) * (k - from) / (i - from); y[i] = g; last = g; from = i; }
        // über Wasser: Brücke, in der Mitte leicht gewölbt; die Auflager reichen je zwei Punkte aufs Ufer
        const dry = P.map(p => p.g != null || p.tun); for (let i = 1; i < n - 1; i++) if (!dry[i] && dry[i - 1]) { let j = i; while (j < n - 1 && !dry[j]) j++; const s = Math.max(0, i - 2), e = Math.min(n - 1, j + 1), up = Math.min(2.6, 0.5 + (e - s) * 0.09); for (let k = s + 1; k < e; k++) { y[k] += Math.sin((k - s) / (e - s) * Math.PI) * up; if (!dry[k]) P[k].wet = 1; } i = j; }
        c.y = y; c.lo = P.map((p, i) => (p.g == null ? y[i] : p.g));
        return { a: c.a, b: c.b, P, L, n, y, lo: c.lo };
    });
    // Steile Stellen bekommen eine Rampe (höchstens 17 %), auch über Kreuzungen hinweg
    const ease = () => { for (let k = 0; k < 14; k++) { let mv = 0; for (const { y, n, a, b, L } of chains) { const m = 0.17 * L / (n - 1); y[0] = nodeY.get(a); y[n - 1] = nodeY.get(b); for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - m); for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - m); for (const [q, v] of [[a, y[0]], [b, y[n - 1]]]) if (v > nodeY.get(q) + 0.01) { nodeY.set(q, v); mv = 1; } } if (!mv) break; } };
    ease(); for (const { y, lo, n } of chains) for (let k = 0; k < 26; k++) { const o = y.slice(); for (let i = 1; i < n - 1; i++) y[i] = Math.max(lo[i], (o[i - 1] + 2 * o[i] + o[i + 1]) / 4); } ease();
    for (const c of chains) c.P.forEach((p, i) => { p.y = c.y[i]; });
    // Hohe Dämme werden zum Viadukt: ab 3,4 Einheiten über dem Boden stehen Pfeiler statt einer Böschung
    for (const { P, y, lo, n } of chains) for (let i = 2; i < n - 2; i++) if (!P[i].wet && !P[i].tun && y[i] - lo[i] > 3.4) P[i].wet = 1;
    // ----- Fahrbahn, Mittellinie, geräumter Rand mit Böschung -----
    const portals = [], cp = [], ci = []; const rp = [], ri = [], lp = [], li = [], bp = [], bi = [], ends = chains.flatMap(c => [[c.a, c, 0], [c.b, c, 1]]);
    const town = new Set(net.towns.map(t => t.node)), PLAZA = 7;
    const open = (x, z, c, i) => { if (parks.some(l => Math.hypot(l.x - x, l.z - z) < 9.5)) return true; for (const nd of [c.a, c.b]) if (town.has(nd) && Math.hypot(net.at(nd).x - x, net.at(nd).z - z) < PLAZA + 0.2) return true; const s = i * c.L / (c.n - 1); for (const [nd, end] of [[c.a, s], [c.b, c.L - s]]) { if (end > 60) continue; for (const [m, q, e] of ends) { if (m !== nd || q === c) continue; for (let k = 0; k < Math.min(q.n, 32); k++) { const p = q.P[e ? q.n - 1 - k : k]; if (Math.hypot(p.x - x, p.z - z) < HW + 0.5) return true; } } if (net.deg(nd) > 2 && Math.hypot(net.at(nd).x - x, net.at(nd).z - z) < 3.1) return true; } return false; };
    for (const c of chains) {
        const r0 = rp.length / 3, l0 = lp.length / 3, b0 = bp.length / 3;
        c.P.forEach((p, i) => {
            const nx = -p.tz, nz = p.tx; for (const s of [1, -1]) { rp.push(p.x + nx * HW * s, p.y, p.z + nz * HW * s); lp.push(p.x + nx * 0.09 * s, p.y + 0.04, p.z + nz * 0.09 * s); }
            const cut = [];
            for (const s of [1, -1]) {
                const at = (o) => [p.x + nx * o * s, p.z + nz * o * s], [gx, gz] = at(HW + 1.1), h = Math.max(0, p.y - ground(gx, gz)), w = HW + 1.1 + Math.min(9, h * 1.1), [fx, fz] = at(w), [ax, az] = at(HW - 0.05), [mx, mz] = at(HW + 0.4);
                bp.push(ax, p.y - 0.06, az, mx, p.y + 0.24, mz, gx, p.y + 0.02, gz, fx, Math.min(p.y - 0.1, ground(fx, fz) - 0.35), fz); cut.push(!!p.wet || !!p.tun || open(mx, mz, c, i)); (p.drop ||= []).push(h);
            }
            p.cut = cut; p.plaza = [c.a, c.b].some(nd => town.has(nd) && Math.hypot(net.at(nd).x - p.x, net.at(nd).z - p.z) < PLAZA);
            if (!i) return;
            const a = r0 + i * 2; ri.push(a - 2, a - 1, a, a - 1, a + 1, a); if (i % 3 && !p.plaza) { const l = l0 + i * 2; li.push(l - 2, l - 1, l, l - 1, l + 1, l); }
            const q = b0 + i * 8, o = c.P[i - 1].cut; for (let s = 0; s < 2; s++) if (!cut[s] && !o[s]) for (let k = 0; k < 3; k++) { const e = q + s * 4 + k; bi.push(e - 8, e - 7, e, e - 7, e + 1, e); }
            // offene Enden der Böschung (an Brücken) schließen
            for (let s = 0; s < 2; s++) if (!!cut[s] !== !!o[s]) { const e = q + s * 4 - (cut[s] ? 8 : 0), v = cp.length / 3; for (let k = 0; k < 4; k++) cp.push(bp[(e + k) * 3], bp[(e + k) * 3 + 1], bp[(e + k) * 3 + 2]); cp.push(bp[e * 3], bp[(e + 3) * 3 + 1] - 0.6, bp[e * 3 + 2]); for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) ci.push(v + 4, v + a, v + b, v + 4, v + b, v + a); }
        });
    }
    const mesh = (p, i, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.receiveShadow = true; group.add(q); return q; };
    // Kreuzungen: Asphaltplatte; in der Ortsmitte größer (Dorfplatz)
    const disc = (x, y, z, r) => { const o = rp.length / 3; rp.push(x, y, z); for (let k = 0; k <= 24; k++) rp.push(x + Math.cos(k / 24 * 6.2832) * r, y, z + Math.sin(k / 24 * 6.2832) * r); for (let k = 0; k < 24; k++) ri.push(o, o + k + 2, o + k + 1); };
    for (const [i, y] of nodeY) { const p = net.at(i), t = town.has(i); if (t) disc(p.x, y + 0.01, p.z, PLAZA); else if (net.deg(i) > 2) disc(p.x, y + 0.01, p.z, 2.7); }
    for (const lot of parks) { const s = Math.sin(lot.yaw), k = Math.cos(lot.yaw), o = rp.length / 3; for (const [a, b] of [[-8, -4], [8, -4], [8, 4], [-8, 4]]) rp.push(lot.x + k * a + s * b, lot.y, lot.z - s * a + k * b); ri.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    mesh(rp, ri, mats.road); mesh(lp, li, mats.line); mesh(bp, bi, mats.bank); if (ci.length) mesh(cp, ci, mats.bank);
    // Brücken: jede in eigener Bauart; hohe Dämme als gemauertes Viadukt. Tunnelportale, wo die Straße im Berg verschwindet
    {
        const kinds = ['stone', 'wood', 'arch', 'stone', 'beton'], tints = [0xb4493c, 0x3f7f8c, 0x4f7a55]; let nb = net.seed || 0, np = 0;
        for (const { P } of chains) for (let i = 1; i < P.length; i++) {
            if (P[i].wet && !P[i - 1].wet) {
                let j = i; while (j < P.length - 1 && P[j].wet) j++; const seg = P.slice(i - 1, j + 1), river = seg.some(p => p.g == null), len = (j - i + 1) * 2;
                const k = !river ? 'stone' : len > 26 ? 'beton' : kinds[nb % kinds.length]; if (river) nb++; group.add(makeBridge(seg, k, ground, { hw: HW + 0.08, tint: tints[nb % 3] })); i = j;
            } else if (!!P[i].tun !== !!P[i - 1].tun) {                  // genaue Stelle suchen
                let a = P[i - 1], b = P[i]; if (a.tun) [a, b] = [b, a]; const out = a, inn = b; let t0 = 0, t1 = 1; for (let k = 0; k < 8; k++) { const t = (t0 + t1) / 2; if (net.tunnel(out.x + (inn.x - out.x) * t, out.z + (inn.z - out.z) * t)) t1 = t; else t0 = t; }
                const m = makePortal(np++, net.mouth(inn.x, inn.z) ? 9 : 0); const yaw = Math.atan2(inn.x - out.x, inn.z - out.z), fw = net.mouth(inn.x, inn.z) ? 3.4 : 1.1; m.position.set(out.x + (inn.x - out.x) * t1 - Math.sin(yaw) * fw, out.y - 0.05, out.z + (inn.z - out.z) * t1 - Math.cos(yaw) * fw); m.rotation.y = yaw; group.add(m); portals.push(m);      // am Talende ist das Geländenetz gröber, dort steht das Portal weiter vorn
            }
        }
    }

    // ===== VERKEHR =====
    const kinds = ['wagon', 'suv', 'bulli', 'mini', 'ev', 'pickup', 'woody'], FIX = { glass: 0x1c2c3a, lamp: 0xfff6d8, tail: 0xb01818 };
    const flat = (g) => { const l = []; g.children.forEach((m) => { if (!m.isMesh) return; const q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); if (!q.attributes.color) { const n = q.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(m.material.emissive?.r > 0.5 && m.material.emissive.g < 0.2 ? FIX.tail : m.material.emissive?.r > 0.5 ? FIX.lamp : FIX.glass); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); } l.push(q.index ? q.toNonIndexed() : q); }); return mergeGeometries(l); };
    const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 }), cars = [], per = net.towns.map((_, i) => 5 + (big[i] || 1) * 3);
    for (const g of net.gates) for (let k = 0; k < 7; k++) cars.push({ t: -1, hn: g, kind: (k * 2 + g) % kinds.length, k, bus: 0 });      // von auswärts, durch die Tunnel
    net.towns.forEach((t, i) => { for (let k = 0; k < per[i]; k++) cars.push({ t: i, kind: (i * 3 + k) % kinds.length, k, bus: 0 }); cars.push({ t: i, kind: kinds.length, k: per[i], bus: 1 }, { t: i, kind: kinds.length + 1, k: per[i] + 1, bus: -1 }); });
    const ims = [...kinds.map((q, i) => flat(makeCar(i * 7 + 3, q))), flat(makeBus(0)), flat(makeBus(0))].map((g, v) => { const l = cars.filter(c => c.kind === v), im = new THREE.InstancedMesh(g, carMat, Math.max(1, l.length)); im.count = l.length; im.frustumCulled = false; l.forEach((c, i) => { c.im = im; c.i = i; im.setColorAt(i, new THREE.Color(v < kinds.length ? 0xffffff : v === kinds.length ? 0x9fd2ff : 0xffc83c)); }); im.userData.noLod = true; group.add(im); return im; });
    for (const c of cars) c.hn ??= net.towns[c.t].node;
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
    const lots = parks.map(lot => Array.from({ length: 14 }, (_, i) => { const a = (i % 7 - 3) * 2.1, b = i < 7 ? -2.2 : 2.2, s = Math.sin(lot.yaw), k = Math.cos(lot.yaw); return { x: lot.x + k * a + s * b, z: lot.z - s * a + k * b, y: lot.y + 0.02, yaw: lot.yaw + (i < 7 ? 0 : Math.PI), by: null }; }));
    const free = (c) => { if (c.slot) { c.slot.by = null; c.slot = null; } };
    let last = null, dark = 0, S = { go: [], bus: [], his: false, me: false, lead: [] };
    const sent = { me: 0, his: 0 };
    /** Meist die nächste Einfahrt, manchmal eine andere. */
    const near = (T, l) => { if (R() < 0.3) return l[Math.floor(R() * l.length)]; let b = l[0], bd = 1e9; for (const q of l) { const d = route(T, q)?.L ?? 1e8; if (d < bd) { bd = d; b = q; } } return b; };
    const start = (c) => {
        const T = c.hn, my = c.bus > 0 ? 1 : c.bus < 0 ? 0 : S.go[c.t] ?? S.flow ?? 0.5; let to = R() < my ? 'me' : 'his';
        if (to === 'his' && !S.his) to = 'me'; if (to === 'me' && !S.me) to = S.his && !c.bus ? 'his' : 'town'; if (!c.bus && R() < 0.12) to = 'town';
        const o = c.t < 0 && R() < 0.5 ? (net.gates.find(g => g !== T) ?? net.towns[0].node) : net.towns[Math.floor(R() * net.towns.length)].node, dst = to === 'me' ? near(T, net.me) : to === 'his' ? near(T, net.his.slice(0, S.hubs || 1)) : o; if (dst === T || c.bus && to === 'town') { c.wait = 8; return; }
        const r = route(T, dst); if (!r) { c.wait = 30; return; }
        if (to !== 'town') sent[to]++; c.to = to; c.dst = dst; go(c, r);
    };
    const go = (c, r) => { c.r = r; c.li = 0; c.s = 0; c.v = 0; c.st = 'drive'; if (c.x != null && c.y > -900) { c.px = c.x; c.pz = c.z; c.yaw = c.ry; c.pt = 0; } else c.yaw = null; free(c); };
    const put = (c, x, y, z, yaw, pitch, show = 1) => {
        c.x = x; c.y = show ? y : -9999; c.z = z; c.ry = yaw; c.im.setMatrixAt(c.i, m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(pitch, yaw, 0)), show ? one : nil));
        const o = cars.indexOf(c) * 6, on = show && c.st === 'drive', hx = Math.sin(yaw), hz = Math.cos(yaw); if (on) { lpos[o] = x + hx * 1.1; lpos[o + 1] = y + 0.45; lpos[o + 2] = z + hz * 1.1; lpos[o + 3] = x - hx * 1.1; lpos[o + 4] = y + 0.45; lpos[o + 5] = z - hz * 1.1; } else lpos.fill(-9999, o, o + 6);
    };
    const park = (c) => { const h = c.at === 'home' ? (c.t < 0 ? null : ring(c.t, c.k)) : c.at === 'his' ? c.slot : null; const on = h && !(c.bus > 0 && !S.bus[c.t] || c.bus < 0 && S.lead[c.t] >= 0); put(c, h ? h.x : 0, h ? h.y : -9999, h ? h.z : 0, h ? h.yaw : 0, 0, on ? 1 : 0); };
    cars.forEach(park);
    group.userData = {
        chains, cars, net, portals, sent, route,
        /** Straßenlänge von einem Ort zu beiden Gebieten. */
        dist: (i) => { const L = (l) => Math.min(600, ...l.map(q => route(net.towns[i].node, q)?.L ?? 600)); return { me: L(net.me), his: L(net.his) }; },
        big: Math.max(0, ...chains.flatMap(c => c.y.map((v, i) => v - c.lo[i]))),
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
                    if (c.at === 'home') { start(c); if (c.st !== 'drive') c.wait = Math.max(c.wait, 4); } else { const r = route(c.dst, c.hn); if (r) go(c, r); c.back = 1; }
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
                        else { c.at = c.to; c.wait = c.bus ? 5 : 16 + R() * 30; if (c.to === 'his') { const q = lots[net.his.indexOf(c.dst)]?.find(l => !l.by); if (q) { q.by = c; c.slot = q; } } }
                        c.v = 0; const h = c.at === 'home' ? (c.t < 0 ? null : ring(c.t, c.k)) : c.slot; if (h) { c.sl = 1.6; c.goal = h; c.fx = c.px; c.fz = c.pz; c.fy = c.yaw; put(c, c.px, c.y, c.pz, c.yaw, 0); } else park(c); continue;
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
