// Das Skigebiet des Rivalen: liegt an bis zu drei Standorten (Turm gegenüber, dann immer näher an deinem Gebiet) und wächst Stück für Stück (`RIVAL_SITE` in
// constants/rival.js, Tempo in engine/rivalGame.js). Bahnen, Pistenbänder, Häuser, Raupe und Gäste sind echte Modelle auf
// dem Gelände (Landring oder Umland, wo `allow(x, z)` gilt), aber reine Kulisse: keine Routen, kein Bauplatz, keine deiner Gäste. Der Ort jedes Teils
// entsteht bei jedem Start gleich aus Gelände und Turm – gespeichert wird nur, wie viel schon steht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeChairlift6, makeGondola8 } from './Buildings3D.js';
import { makeSnowcat } from './Vehicles3D.js';
import { makeBuildSite } from './Construction3D.js';
import { makeFigureSwarm } from './Lod3D.js';
import { dayGlow } from './ValleyParts3D.js';
import { RIVAL_SITE } from '../constants/rival.js';

const GOLD = 0xf0b83a, GOLD2 = 0xc98f22, SNOW = 0xf2f5fa, STONE = 0xa9adb6;
const PW = 2.7;                                                   // halbe Pistenbreite
const JACK = [0xf2b51d, 0xe2504a, 0x3f86d8, 0xf4f1e6, 0x2fa38c, 0x9a5bd0, 0xf08a2c, 0x27364d], PANT = [0x1f2937, 0x3b4252, 0x5a3a2a, 0xdad6cc];

/**
 * Trassen und Bauplätze rund um den Turm.
 * @returns {{ lifts: {a,b}[], pistes: {pts, lift}[] }}  leer, wenn das Gelände nichts hergibt
 */
export function planResort({ at, heightAt, home, water, allow, quick = false }) {
    const H = (x, z) => { if (!allow(x, z)) return null; const y = heightAt(x, z); return y == null || water(x, z, y) ? null : y; };
    const flat = (x, z, y, r, max) => { for (let k = 0; k < 6; k++) { const h = H(x + Math.cos(k * 1.047) * r, z + Math.sin(k * 1.047) * r); if (h == null || Math.abs(h - y) > max) return false; } return true; };
    const hy = home.y + 9, seen = (x, z, y) => { let hid = 0; for (let q = 2; q < 14; q++) { const t = q / 14, px = home.x + (x - home.x) * t, pz = home.z + (z - home.z) * t; const h = heightAt(px, pz); if (h != null) hid = Math.max(hid, h - (hy + (y - hy) * t)); } return hid; };
    const cand = [];
    for (const [soft, need] of [[1, 24], [1.7, 1]]) {              // erst strenge, sonst großzügigere Regeln
        if (cand.length >= need) break;
        for (const r of quick ? [21, 42] : [21, 30, 42, 56, 72]) for (let i = 0; i < 24; i += quick ? 2 : 1) {
            const an = i / 24 * 6.2832 + r, ax = at.x + Math.cos(an) * r, az = at.z + Math.sin(an) * r, ay = H(ax, az);
            if (ay == null || !flat(ax, az, ay, 4, 1.9 * soft)) continue;
            const hx = ax - home.x, hz = az - home.z, hl = Math.hypot(hx, hz) || 1;
            for (let j = 0; j < 24; j++) for (const len of quick ? [46, 62, 80, 100, 120] : [46, 62, 80, 100, 120, 155, 195]) {
                const ux = Math.cos(j / 24 * 6.2832), uz = Math.sin(j / 24 * 6.2832), bx = ax + ux * len, bz = az + uz * len, by = H(bx, bz);
                if (by == null) continue;
                const rise = by - ay, gr = rise / len;
                if (gr < 0.13 / soft || gr > 0.62 || !flat(bx, bz, by, 4, 2.7 * soft)) continue;
                let ok = true, up = 0;
                for (let q = 1; q < 12 && ok; q++) { const t = q / 12, y = H(ax + ux * len * t, az + uz * len * t); if (y == null) { ok = false; break; } const d = y - (ay + rise * t); if (d > 9 * soft || d < -15 * soft) ok = false; up = Math.max(up, Math.abs(d)); }
                if (!ok) continue;
                const face = (ux * hx + uz * hz) / hl;              // 1 = der Hang schaut zu deinem Ort herüber
                cand.push({ a: { x: ax, y: ay, z: az }, b: { x: bx, y: by, z: bz }, len, s: rise * 0.75 + face * 26 + len * 0.08 - r * 0.32 - up * 0.8 });
            }
        }
    }
    cand.sort((p, q) => q.s - p.s);
    const lifts = [];
    const segD = (p, q) => { let m = 1e9; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const t = i / 8, u = j / 8; m = Math.min(m, Math.hypot(p.a.x + (p.b.x - p.a.x) * t - q.a.x - (q.b.x - q.a.x) * u, p.a.z + (p.b.z - p.a.z) * t - q.a.z - (q.b.z - q.a.z) * u)); } return m; };
    const tw = { a: at, b: at };
    for (const gap of [21, 15, 11]) {
        for (const c of cand.slice(0, 900)) { if (lifts.length >= 3) break; if (c.hid == null) c.hid = Math.max(seen(c.b.x, c.b.z, c.b.y), seen((c.a.x + c.b.x) / 2, (c.a.z + c.b.z) / 2, (c.a.y + c.b.y) / 2)); if (c.hid > (gap > 20 ? 4 : gap > 12 ? 30 : 999) || segD(c, tw) < (at.free ? 0 : 18) || lifts.some(l => segD(c, l) < gap)) continue; lifts.push(c); }
        if (lifts.length >= 3) break;
    }
    // Pisten: von der Bergstation in Bögen neben der Trasse hinunter; je Seite eine, die bessere zuerst
    const piste = (l, sg, wide = 0) => {
        const L = l.len, ux = (l.b.x - l.a.x) / L, uz = (l.b.z - l.a.z) / L, px = -uz * sg, pz = ux * sg, pts = [], n = Math.ceil(L * 1.15 / 1.5); let bad = 0, last = null;
        for (let i = 0; i <= n; i++) {
            const t = i / n, e = Math.sin(Math.PI * t), lat = 5.2 + e * (6.5 + wide + 3.4 * Math.sin(t * 7.5 + sg)), f = L * (1 - t) + 2 * (1 - 2 * t);
            const x = l.a.x + ux * f + px * lat, z = l.a.z + uz * f + pz * lat, y = H(x, z);
            if (y == null) { bad += 5; continue; }
            if (last != null && y > last) bad += (y - last) * 0.6; last = y;
            for (const o of lifts) if (o !== l) { const c = segD({ a: { x, z }, b: { x, z } }, o); if (c < 5) bad += 0.6; }
            pts.push({ x, y, z });
        }
        return { pts, bad: bad + (Math.hypot(at.x - pts[pts.length >> 1]?.x, at.z - pts[pts.length >> 1]?.z) < (at.free ? 0 : 20) ? 9 : 0) };
    };
    const pistes = [];
    lifts.forEach((l, k) => { const all = [piste(l, 1), piste(l, -1), piste(l, 1, 9), piste(l, -1, 9)].filter(p => p.pts.length > 12); all[2] && (all[2].bad += 6); all[3] && (all[3].bad += 6);
        const two = all.sort((p, q) => p.bad - q.bad).filter(p => p.bad < 30).slice(0, 2); two.forEach((p, i) => { p.lift = k; p.nr = i; }); pistes.push(...two); });
    const pick = (k, i) => pistes.find(p => p.lift === k && p.nr === i);
    return { lifts, pistes: [pick(0, 0), pick(0, 1), pick(1, 0), pick(2, 0)] };
}

/**
 * @param o.tower   Turm aus Rival3D.js (sein Gold- und Fenstermaterial wird mitbenutzt)
 * @param o.pisteMat, o.rgb   Pistenmaterial der Szene, Farben je Schwierigkeit
 * @param o.cut(hit, box)  Bäume fällen, für die hit(x, z) gilt (gesucht nur in box = [x0, z0, x1, z1]) · o.dress(gruppe) Glas und Spiegelung der Szene anhängen
 */
export function createRivalResort({ at, heightAt, home, water, allow, parts = RIVAL_SITE.filter(e => !e.hub), tower, pisteMat, liftOpts = {}, cut, dress, claim = () => {} }) {
    const group = new THREE.Group(), plan = planResort({ at, heightAt, home, water, allow });
    const Y = (x, z) => heightAt(x, z) ?? at.y, { body, win } = tower.userData.mats;
    let sd = (Math.round(at.x * 13) ^ Math.round(at.z * 7)) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const lifts = [], bands = [], nights = [];
    let built = 0, st = { n: 0, prog: 0, busy: 0.4, weak: false, gone: false }, site = null, siteFor = -1, dark = 0, cat = null, catS = 0, catD = 1, flood = null, lastT = null;

    // ----- Bauplätze der Häuser: eben, frei von Bahnen, Pisten und Turm -----
    const taken = [{ x: at.x, z: at.z, r: tower.position.distanceTo(at) < 1 ? 19 : 1 }];
    for (const l of plan.lifts) for (let i = 0; i <= 14; i++) taken.push({ x: l.a.x + (l.b.x - l.a.x) * i / 14, z: l.a.z + (l.b.z - l.a.z) * i / 14, r: i && i < 14 ? 3.4 : 7 });
    for (const p of plan.pistes) if (p) for (let i = 0; i < p.pts.length; i += 2) taken.push({ x: p.pts[i].x, z: p.pts[i].z, r: PW + 1 });
    const free = (c, r0, r1, r, slope) => {
        let best = null;
        for (let k = 0; k < 160; k++) {
            const a = rnd() * 6.2832, q = r0 + rnd() * (r1 - r0), x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q;
            if (!allow(x, z) || !allow(x + r + 2, z) || !allow(x - r - 2, z) || !allow(x, z + r + 2) || !allow(x, z - r - 2) || taken.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r)) continue;
            const y = heightAt(x, z); if (y == null || water(x, z, y)) continue;
            let d = 0; for (let i = 0; i < 6; i++) d = Math.max(d, Math.abs(Y(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r) - y));
            if (d < slope && (!best || d < best.d)) best = { x, y, z, d };
        }
        if (best) taken.push({ x: best.x, z: best.z, r });
        return best;
    };
    const masts = [], base = (k) => (plan.lifts[k] || plan.lifts[0] || { a: at }).a;
    const chalets = Array.from({ length: 6 }, (_, i) => free(i < 4 ? base(0) : at, 9, 30, 3.1, 3)).filter(Boolean);
    const hotel = free(base(1), 10, 34, 8, 6) || free(at, 20, 46, 7, 7);

    // ----- Häuser: Gold, Schneedach, dunkle Fenster (nachts leuchten sie über das Material des Turms) -----
    const paint = (g, c) => { const k = new THREE.Color(c), q = g.index ? g.toNonIndexed() : g, N = q.attributes.position.count, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
    const house = (sp, w, h, d, roof, wings) => {
        const geo = [], glass = [], box = (c, bw, bh, bd, x, y, z) => geo.push(paint(new THREE.BoxGeometry(bw, bh, bd).translate(x, y + bh / 2, z), c));
        const pane = (bw, bh, bd, x, y, z) => { const q = new THREE.BoxGeometry(bw, bh, bd).toNonIndexed().translate(x, y + bh / 2, z); q.deleteAttribute('uv'); glass.push(q); };
        const part = (x, z, bw, bh, bd) => {
            box(STONE, bw + 0.2, 6, bd + 0.2, x, -5.6, z); box(GOLD, bw, bh, bd, x, 0.4, z);
            for (let y = 0.95; y < bh - 0.2; y += 1.25) { const n = Math.max(2, Math.round(bw / 0.95)); for (let i = 0; i < n; i++) pane(0.46, 0.66, bd + 0.08, x - bw / 2 + (i + 0.5) * bw / n, y, z); const m = Math.max(1, Math.round(bd / 1.1)); for (let i = 0; i < m; i++) pane(bw + 0.08, 0.66, 0.46, x, y, z - bd / 2 + (i + 0.5) * bd / m); box(GOLD2, bw + 0.36, 0.1, bd + 0.36, x, y - 0.3, z); }
            const rf = new THREE.CylinderGeometry(0.001, 1, 1, 4, 1).rotateY(Math.PI / 4).scale((bw + 1) * 0.708, roof, (bd + 1) * 0.708).translate(x, bh + 0.4 + roof / 2, z); geo.push(paint(rf, SNOW)); box(GOLD2, bw + 1.05, 0.16, bd + 1.05, x, bh + 0.3, z);
            geo.push(paint(new THREE.SphereGeometry(0.24 + bw * 0.03, 8, 6).translate(x, bh + 0.5 + roof, z), GOLD));
        };
        part(0, 0, w, h, d); for (const q of wings || []) part(...q);
        const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = Math.atan2(home.x - sp.x, home.z - sp.z) + (wings ? 0 : (rnd() - 0.5) * 0.7);
        g.add(new THREE.Mesh(mergeGeometries(geo), body), new THREE.Mesh(mergeGeometries(glass), win)); group.add(g);
    };

    // ----- Pisten: Band auf dem Umland, Aussehen wie deine Pisten -----
    const lay = (k) => {
        const p = plan.pistes[k]; if (!p || bands[k]) return;
        const AC = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1], NA = AC.length, pos = [], col = [], band = [], axis = [], idx = [], P = p.pts; let along = 0, steep = 0;
        P.forEach((c, i) => {
            const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], tl = Math.hypot(b.x - a.x, b.z - a.z) || 1, px = -(b.z - a.z) / tl, pz = (b.x - a.x) / tl;
            if (i) { const q = Math.hypot(c.x - P[i - 1].x, c.z - P[i - 1].z); along += q; steep = Math.max(steep * 0.97, (P[i - 1].y - c.y) / q); }
            c.nx = px; c.nz = pz; c.s = along; c.th = Math.atan2(b.x - a.x, b.z - a.z);
            for (const s of AC) { const x = c.x + px * PW * s, z = c.z + pz * PW * s; pos.push(x, Y(x, z) + 0.17, z); band.push(PW * s, s, along); axis.push(px, pz); }
            if (i) for (let j = 0; j < NA - 1; j++) { const r0 = (i - 1) * NA + j, r1 = i * NA + j; idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1); }
        });
        const rgb = steep > 0.55 ? [0.09, 0.1, 0.12] : steep > 0.33 ? [0.86, 0.15, 0.15] : [0.15, 0.39, 0.92];
        for (let i = 0; i < pos.length / 3; i++) col.push(...rgb);
        // Drehsinn: die Fläche muss nach oben zeigen
        { const [A, B, C] = [idx[0] * 3, idx[1] * 3, idx[2] * 3]; if ((pos[B + 2] - pos[A + 2]) * (pos[C] - pos[A]) - (pos[B] - pos[A]) * (pos[C + 2] - pos[A + 2]) < 0) for (let q = 0; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; } }
        const geo = new THREE.BufferGeometry(), N = pos.length / 3, F = (a, n) => new THREE.Float32BufferAttribute(a, n);
        geo.setAttribute('position', F(pos, 3)); geo.setAttribute('color', F(col, 3)); geo.setAttribute('aBand', F(band, 3)); geo.setAttribute('aAxis', F(axis, 2));
        geo.setAttribute('aState', F(new Float32Array(N * 2).fill(1), 2)); geo.setAttribute('aJoin', F(new Float32Array(N), 1)); geo.setIndex(idx); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, pisteMat); m.renderOrder = 1; group.add(m);
        bands[k] = { mesh: m, pts: P, len: along, open: false };
    };
    const clear = (pts, r) => {
        const b = [Infinity, Infinity, -Infinity, -Infinity];
        for (const p of pts) { b[0] = Math.min(b[0], p.x - r); b[1] = Math.min(b[1], p.z - r); b[2] = Math.max(b[2], p.x + r); b[3] = Math.max(b[3], p.z + r); }
        cut((x, z) => { for (const p of pts) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < r * r) return true; } return false; }, b);
    };
    const line = (l) => { const o = []; for (let i = 0; i <= 40; i++) o.push({ x: l.a.x + (l.b.x - l.a.x) * i / 40, z: l.a.z + (l.b.z - l.a.z) * i / 40 }); return o; };

    // ----- Bahnen -----
    const lift = (k) => {
        const l = plan.lifts[k]; if (!l) return;
        clear(line(l), 3.4); clear([l.a, l.b], 7); claim(l.a, 3.4); claim(l.b, 3.4);
        const n = Math.round(l.len * 1.2), ys = [], hi = [], px = -(l.b.z - l.a.z) / l.len, pz = (l.b.x - l.a.x) / l.len;
        for (let i = 0; i <= n; i++) { const x = l.a.x + (l.b.x - l.a.x) * i / n, z = l.a.z + (l.b.z - l.a.z) * i / n, c = Y(x, z); let m = c; for (const o of [-1.5, 1.5]) m = Math.max(m, Y(x + px * o, z + pz * o)); ys.push(c); hi.push(m); }
        ys.hi = hi;
        const A = new THREE.Vector3(l.a.x, l.a.y, l.a.z), B = new THREE.Vector3(l.b.x, l.b.y, l.b.z), o = { ...liftOpts, cabinColor: GOLD, adText: 'GIPFELGOLD' };
        const m = k === 1 ? makeGondola8(A, B, ys, o) : makeChairlift6(A, B, ys, { ...o, bubble: false });
        m.group.traverse(q => { q.castShadow = false; }); dress(m.group); group.add(m.group);
        if (m.group.userData.setNight) nights.push(m.group);
        for (const q of m.masts || []) masts.push(q);
        lifts.push({ m, k, t: 100 + k * 7, v: 1, chair: k !== 1 });
    };

    // ----- Flutlicht und Raupe -----
    const lights = () => {
        const b = bands[0]; if (!b) return;
        const posts = [], lamp = new THREE.MeshBasicMaterial({ color: 0x8c8674 }), heads = [];
        for (let i = 4; i < b.pts.length - 2; i += 9) { const p = b.pts[i], sg = (i / 9 | 0) % 2 ? 1 : -1, x = p.x + p.nx * (PW + 0.9) * sg, z = p.z + p.nz * (PW + 0.9) * sg, y = Y(x, z); posts.push(paint(new THREE.CylinderGeometry(0.07, 0.11, 5, 6).translate(x, y + 2.2, z), GOLD2)); heads.push(new THREE.BoxGeometry(0.75, 0.3, 0.5).rotateY(p.th).translate(x - p.nx * sg * 0.3, y + 4.8, z - p.nz * sg * 0.3)); }
        const glow = new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const gm = new THREE.Mesh(b.mesh.geometry, glow); gm.renderOrder = 2;
        group.add(new THREE.Mesh(mergeGeometries(posts), body), new THREE.Mesh(mergeGeometries(heads), lamp), gm);
        flood = { lamp, glow, gm };
        cat = makeSnowcat(0xe8ac22, '600'); cat.rotation.order = 'YXZ'; cat.traverse(q => { q.castShadow = false; }); group.add(cat); if (cat.userData.setNight) nights.push(cat);
    };
    const step = (i) => {
        const nr = parts.slice(0, i).filter(e => e.id === parts[i].id).length, id = parts[i].id;
        if (id === 'lift') lift(nr);
        else if (id === 'piste') { lay(nr); if (bands[nr]) { bands[nr].open = true; bands[nr].mesh.geometry.setDrawRange(0, Infinity); clear(bands[nr].pts, PW + 1.6); } }
        else if (id === 'haus') chalets.forEach((c, k) => { clear([c], 4.5); claim(c, 2.2); house(c, 3 + (k % 3) * 0.5, k % 2 ? 3.4 : 2.6, 3 + (k % 2) * 0.6, 1.5); });
        else if (id === 'hotel') { if (hotel) { clear([hotel], 10); claim(hotel, 6); house(hotel, 6, 8.4, 4.6, 2.8, [[-5, -0.3, 4.6, 5.6, 4], [5, -0.3, 4.6, 5.6, 4]]); } }
        else lights();
        setNight(dark);
    };
    // Baustelle des nächsten Teils: Kran und Gerüst an Station oder Haus, eine neue Piste wächst von oben herunter
    const dropSite = () => { if (site) { group.remove(site); site.userData.dispose(); site = null; } };
    const openSite = (i) => {
        dropSite(); siteFor = i;
        const e = parts[i]; if (!e) return;
        const nr = parts.slice(0, i).filter(q => q.id === e.id).length;
        if (e.id === 'piste') { lay(nr); if (bands[nr]) { bands[nr].mesh.geometry.setDrawRange(0, 0); clear(bands[nr].pts, PW + 1.6); } return; }
        const p = e.id === 'lift' ? plan.lifts[nr]?.a : e.id === 'haus' ? chalets[0] : e.id === 'hotel' ? hotel : null; if (!p) return;
        const big = e.id !== 'haus', y = Y(p.x, p.z); clear([p], big ? 9 : 5);
        site = makeBuildSite({ hx: e.id === 'hotel' ? 7 : 2.4, hz: 3, h: e.id === 'hotel' ? 9 : 4.6, big, dur: 90, seed: i * 31 + 5, ground: (x, z) => Math.max(-3, Math.min(3, Y(p.x + x, p.z + z) - y)) });
        site.position.set(p.x, y, p.z); group.add(site); site.userData.setNight(dark);
    };
    function setNight(d, t = 0) {
        dark = d; const on = !st.gone;
        for (const g of nights) g.userData.setNight(on ? d : 0, t);
        if (site) site.userData.setNight(d);
        if (flood) { flood.gm.visible = on && d > 0.05; flood.glow.opacity = on ? d * 0.34 : 0; flood.lamp.color.setHex(on && d > 0.25 ? 0xffefc4 : 0x8c8674); }
    }

    // ----- Gäste: eine Schar in einem Netz, fahren die Pisten ab, sitzen in den Sesseln, stehen an der Talstation -----
    const CAP = 460, PER = 44, F_PX = 7, swarm = makeFigureSwarm(CAP), inst = swarm.inst, dm = new THREE.Object3D(), v = new THREE.Vector3(), c = new THREE.Color();
    dayGlow(inst.material, 0.5);      // sonst sind sie aus der Ferne nur dunkle Punkte; seine Sessel fahren ohne Haube, dahinter sah man niemanden
    let eye = null, zoom = 0;                                    // Kamera und (Mindestgröße im Bild ÷ Figurenhöhe) je Einheit Abstand
    inst.castShadow = false; dm.rotation.order = 'YXZ'; group.add(inst);
    for (let i = 0; i < CAP; i++) { inst.setColorAt(i, c.setHex(JACK[i * 7 % JACK.length])); c.setHex(PANT[i * 3 % PANT.length]).toArray(swarm.aPants.array, i * 3); c.setHex(JACK[(i * 5 + 2) % JACK.length]).toArray(swarm.aHead.array, i * 3); }
    const skiers = Array.from({ length: PER * 5 }, (_, i) => ({ b: i, s: rnd() * 195, v: 4.6 + rnd() * 3.4, ph: rnd() * 6.28, w: 0.8 + rnd() * 1.2 }));
    const onBand = (b, s) => { const P = b.pts; let i = Math.min(P.length - 2, Math.max(0, Math.floor(s / b.len * (P.length - 1)))); while (i < P.length - 2 && P[i + 1].s < s) i++; while (i > 0 && P[i].s > s) i--; const p = P[i], q = P[i + 1], t = Math.max(0, Math.min(1, (s - p.s) / ((q.s - p.s) || 1))); return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, nx: p.nx, nz: p.nz, th: p.th }; };
    // weit weg etwas größer gezeichnet (höchstens `max`), damit man von drüben sieht, dass dort Betrieb ist
    const put = (n, x, y, z, th, k = 1, rx = 0, rz = 0, max = 3.2) => { dm.position.set(x, y, z); dm.rotation.set(rx, th, rz); const f = eye ? Math.max(1, Math.min(max, dm.position.distanceTo(eye) * zoom)) : 1; dm.scale.set(f, k * f, f); dm.updateMatrix(); inst.setMatrixAt(n, dm.matrix); };
    const people = (dt, t) => {
        let n = 0; const open = bands.filter(b => b && b.open), night = dark > 0.55;
        if (!st.gone && open.length && lifts.length) {
            const use = night ? (flood ? [bands[0]] : []) : open, want = use.length ? Math.round(Math.min(skiers.length, use.length * PER) * st.busy * (night ? 0.7 : 1)) : 0;
            for (let i = 0; i < want; i++) {
                const g = skiers[i], b = use[g.b % use.length]; g.s += g.v * dt; if (g.s >= b.len - 1) { g.s = 0; g.b = (g.b * 5 + 3 + i) % 97; continue; }
                const q = onBand(b, g.s), sw = Math.sin(g.s * 0.42 + g.ph), l = sw * g.w, x = q.x + q.nx * l, z = q.z + q.nz * l;
                put(n++, x, Y(x, z) + 0.19, z, q.th + Math.cos(g.s * 0.42 + g.ph) * 0.42, 1, 0.12, -sw * 0.2);
            }
            for (const L of lifts) {
                if (!L.v || !L.chair || night && L.k) continue;
                for (let i = 0; i < L.m.carriers.length && n < CAP - 24; i++) { const cr = L.m.carriers[i]; if (!cr.up || cr.along < 0.05 || cr.along > 0.95) continue; for (let s = 0; s < 6; s += 1) if (((i * 13 + s * 7 + L.k * 5) % 10) / 10 < st.busy * 0.5) { L.m.seatPos(cr, s, v); put(n++, v.x, v.y - 0.12, v.z, cr.mesh.rotation.y, 0.72, 0, 0, 1.6); if (n >= CAP - 24) break; } }
            }
            const a = plan.lifts[0]?.a; if (a && !night) for (let i = 0; i < Math.round(24 * st.busy); i++) { const x = a.x + Math.sin(i * 2.4) * (3.6 + i * 0.16), z = a.z + Math.cos(i * 2.4) * (3.6 + i * 0.16); put(n++, x, Y(x, z) + 0.05, z, i * 1.7 + Math.sin(t * 0.3 + i) * 0.4); }
        }
        if (n || inst.count) { inst.count = n; inst.instanceMatrix.needsUpdate = true; }
    };
    const drive = (dt) => {
        const b = bands[1]?.open ? bands[1] : bands[0]; if (!cat || !b || st.gone || st.weak) return;
        catS += catD * dt * 2.2; if (catS > b.len - 5) { catS = b.len - 5; catD = -1; } else if (catS < 5) { catS = 5; catD = 1; }
        const q = onBand(b, catS), th = q.th + (catD < 0 ? Math.PI : 0), x = q.x + q.nx * 1.1 * catD, z = q.z + q.nz * 1.1 * catD, fx = Math.sin(th) * 1.8, fz = Math.cos(th) * 1.8, hf = Y(x + fx, z + fz), hb = Y(x - fx, z - fz);
        cat.position.set(x, (hf + hb) / 2 + 0.2, z); cat.rotation.set(-Math.atan2(hf - hb, 3.6), th, 0);
    };
    group.userData = {
        /** Bauplätze seiner Häuser (auch der noch nicht gebauten) – dort darf keine Straße hin. */
        sites: [...chalets.map(c => ({ ...c, r: 5 })), ...(hotel ? [{ ...hotel, r: 11 }] : [])],
        noLod: false, plan, masts, setNight,
        /** Liegt der Punkt auf einer seiner offenen Pisten? (Selbstfahren) */
        onPiste: (x, z) => bands.some(b => b && b.open && b.pts.some(p => Math.abs(p.x - x) < PW + 0.4 && Math.abs(p.z - z) < PW + 0.4 && Math.hypot(p.x - x, p.z - z) < PW + 0.4)),
        /** So hoch müsste eine Kamera auf dem Weg p → q stehen, um über Turm, Häusern und Baustellen zu bleiben. */
        clearY: (p, q) => { let y = -1e9; const B = [[tower.position, 19, 52], [hotel, 10, 14], ...chalets.map(h => [h, 4, 7]), ...plan.lifts.map(l => [l.a, 6, 14])]; for (let i = 0; i <= 12; i++) for (const [o, r, h] of B) if (o && Math.hypot(p.x + (q.x - p.x) * i / 12 - o.x, p.z + (q.z - p.z) * i / 12 - o.z) < r + 4) y = Math.max(y, o.y + h); return y; },
        open: () => bands.filter(b => b && b.open).map(b => b.pts),
        info: () => ({ lifts: lifts.length, pistes: bands.filter(b => b && b.open).length, haeuser: chalets.length, hotel: !!hotel, leute: inst.count, bau: siteFor }),
        /** Stand der Regeln übernehmen (jede Sekunde); baut höchstens zwei Teile je Aufruf nach, damit nichts stockt. */
        sync(s) {
            const was = st.gone; st = s;
            if (!plan.lifts.length) return;
            const was0 = built;
            for (let k = 0; k < 2 && built < s.n; k++) { dropSite(); step(built++); }
            if (built === s.n && was0 === built) { if (s.gone) { dropSite(); siteFor = -1; } else if (s.idle) dropSite(); else if (siteFor !== built) openSite(built); }
            for (const L of lifts) L.v = s.gone || s.weak && L.k % 2 === 1 ? 0 : 1;
            if (was !== s.gone) setNight(dark);
        },
        update(t, cam) {
            if (cam) { eye = cam.position; zoom = F_PX * 2 * Math.tan(cam.fov * 0.00873) / (window.innerHeight * 0.95); }
            const dt = lastT == null ? 0 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
            for (const L of lifts) if (L.v) { L.t += dt; L.m.update(L.t); }
            if (site) site.userData.update(t, Math.min(0.95, st.prog));
            const e = parts[siteFor]; if (e && e.id === 'piste' && siteFor === built) { const nr = parts.slice(0, siteFor).filter(q => q.id === 'piste').length, b = bands[nr]; if (b) b.mesh.geometry.setDrawRange(0, Math.floor((b.pts.length - 1) * st.prog) * 36); }
            drive(dt); people(dt, t);
        }
    };
    return group;
}
