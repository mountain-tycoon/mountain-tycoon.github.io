// Straßen im Tal (siehe valleyLand.js): EINE Talstraße verbindet alle Orte. Von ihr zweigen je Level zwei bis fünf Stichstraßen in dein Gebiet ab,
// jede endet in einem Kreisverkehr, an den sich Parkplatz und Parkhaus anschließen; auf der anderen Seite führt je Standort eine
// Straße zum Parkplatz des Rivalen. Reine Planung ohne three.js; die Fahrbahn baut RoadNet3D.js.
export const RING_R = 5.6;                                        // Mitte der Kreisfahrbahn

/**
 * Einfahrten: Stelle `a` längs der Gebietskante und Tiefe `d` des Kreisverkehrs. Die erste ist die Zufahrt des Hauptorts.
 * @param o.H(a,e) Höhe · o.busy(a,e) dort steht oder liegt schon etwas (auch Wasser) · o.room(a,e) freier Umkreis um Gebautes · o.floor(a) Höhe des Tals
 */
export function planEntries({ H0, main, n, H, busy, room, floor, given }) {
    if (Array.isArray(given) && given.length) return given.map(q => ({ a: +q.a, d: +q.d }));
    const out = [], cand = [];
    for (let a = -H0 + 24; a <= H0 - 24; a += 5) for (let d = 20; d <= 62; d += 6) {
        const up = Math.abs(H(a, 0) - floor(a)); if (Math.abs(a - main) < 62 || up > 26) continue;      // Steilkante: da käme keine Straße hinauf
        const y = H(a, -d); let lo = y, hi = y, bad = 0;
        for (let k = 0; k < 16; k++) { const r = k < 8 ? 6 : 10, x = a + Math.cos(k * 0.785) * r, e = -d + Math.sin(k * 0.785) * r, h = H(x, e); lo = Math.min(lo, h); hi = Math.max(hi, h); if (busy(x, e)) bad = 1; }
        if (bad || busy(a, -d) || hi - lo > 7) continue;
        let g = 0; for (let e = 2; e < d - 6 && !bad; e += 2) { if (busy(a, -e) || busy(a - 2, -e) || busy(a + 2, -e)) bad = 1; g = Math.max(g, Math.abs(H(a, -e - 2) - H(a, -e)) / 2); }
        if (bad || g > 0.5) continue;
        const q = room(a, -d); if (q < 15 || room(a, -d / 2) < 5 || room(a, -4) < 6) continue;
        cand.push({ a, d, s: (hi - lo) * 2.2 + g * 22 + Math.max(0, up - 6) * 1.6 + d * 0.06 });
    }
    cand.sort((p, q) => p.s - q.s);
    for (const gap of [H0 * 1.7 / n, H0 * 1.2 / n, 78, 64]) for (const c of cand) { if (out.length >= n - 1) break; if (Math.abs(c.a - main) < gap || out.some(o => Math.abs(o.a - c.a) < gap)) continue; out.push({ a: c.a, d: c.d }); }
    return out;
}

/**
 * @param o.V      Tal (`world.valley`) · o.entries  Einfahrten [{ a }] (Welt: an der Gebietskante) · o.lots  Parkplätze des Rivalen [{ a, e }]
 * @param o.H(a,e) Höhe · o.block(a,e)  dort darf keine Straße liegen (seine Bahnen, Häuser)
 * @returns Netz für createNet: { towns, gates, me, his, chains, deg, at }
 */
export function planValleyNet({ V, entries, lots, H, block }) {
    const pos = [], node = (a, e) => { const [x, z] = V.toXZ(a, e); pos.push({ x, z }); return pos.length - 1; }, chains = [], RA = V.road[V.road.length - 1][0];
    const towns = V.towns.map(t => ({ a: t.a, e: t.e, node: node(t.a, t.e) })), cuts = towns.map(t => ({ a: t.a, id: t.node, town: 1 }));
    const g0 = node(-RA, V.roadE(-RA)), g1 = node(RA, V.roadE(RA)); cuts.push({ a: -RA, id: g0 }, { a: RA, id: g1 });
    const laid = [];                                                // Punkte der schon gelegten Stiche: der nächste soll sie nicht kreuzen
    /** Stich von (a, e) zur Talstraße: geradeaus los, dann schräg den Hang entlang – so weit, dass es nirgends zu steil wird. */
    const link = (a, e, id, out) => {
        const s = Math.sign(V.roadE(a) - e) || 1; let best = null;
        for (let o = -186; o <= 186; o += 6) {
            let b = a + o; if (Math.abs(b) > RA - 30) continue; const t = cuts.find(c => c.town && Math.abs(c.a - b) < 33); if (t) b = t.a;
            const er = V.roadE(b), pts = [[a, e], [a, e + s * out], ...(Math.abs(b - a) > 8 ? [[a + (b - a) * 0.12, e + s * (out + 6)], [b - (b - a) * 0.1, er - s * 9]] : []), [b, er]]; let q = 0, y0 = null;
            for (let k = 1; k < pts.length; k++) { const [a0, e0] = pts[k - 1], [a1, e1] = pts[k], L = Math.hypot(a1 - a0, e1 - e0), n = Math.max(1, Math.round(L / 4)); q += L * 0.3; for (let i = 0; i <= n; i++) { const x = a0 + (a1 - a0) * i / n, y = e0 + (e1 - e0) * i / n, h = H(x, y); if (y0 != null && i) q += Math.max(0, Math.abs(h - y0) / (L / n) - 0.12) * 60; y0 = h; if (block(x, y)) q += 60; if (laid.some(p => p[2] !== (t ? t.id : -1) && Math.hypot(p[0] - x, p[1] - y) < 9)) q += 45; if (towns.some(c => c.node !== t?.id && Math.hypot(c.a - x, c.e - y) < 31)) q += 25; } }
            // Bauhöhe über dem Boden, wenn die Straße überall höchstens 17 % steigt: lieber länger am Hang entlang als ein hohes Viadukt
            { const pr = []; let s0 = 0; for (let k = 1; k < pts.length; k++) { const [a0, e0] = pts[k - 1], [a1, e1] = pts[k], L = Math.hypot(a1 - a0, e1 - e0), n = Math.max(1, Math.round(L / 5)); for (let i = 0; i < n; i++) pr.push([s0 + L * i / n, H(a0 + (a1 - a0) * i / n, e0 + (e1 - e0) * i / n)]); s0 += L; } pr.push([s0, H(b, er)]);
                const y = pr.map(p => p[1]), m = 0.16; for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] - m * (pr[i][0] - pr[i - 1][0])); for (let i = y.length - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - m * (pr[i + 1][0] - pr[i][0])); for (let i = 0; i < y.length; i++) q += Math.max(0, y[i] - pr[i][1] - 1.5) * 2.2; }
            for (const c of cuts) if (!c.town && Math.abs(c.a - b) < 26 && Math.abs(c.a - b) > 0.1) q += 30;
            if (!best || q < best.q) best = { q, b, pts, id: t?.id };
        }
        let n = best.id ?? cuts.find(c => Math.abs(c.a - best.b) < 0.1)?.id; if (n == null) { n = node(best.b, V.roadE(best.b)); cuts.push({ a: best.b, id: n }); }
        for (let k = 1; k < best.pts.length; k++) { const [a0, e0] = best.pts[k - 1], [a1, e1] = best.pts[k], m = Math.ceil(Math.hypot(a1 - a0, e1 - e0) / 5); for (let i = 0; i <= m; i++) laid.push([a0 + (a1 - a0) * i / m, e0 + (e1 - e0) * i / m, n]); }
        chains.push({ a: id, b: n, pts: best.pts.map(([x, y]) => { const [px, pz] = V.toXZ(x, y); return { x: px, z: pz }; }) });
    };
    const me = entries.map((q) => { const id = node(q.a, 0); link(q.a, 0, id, 10); return id; });
    const his = lots.map((q) => { const id = node(q.a, q.e); link(q.a, q.e, id, 7); return id; });
    cuts.sort((p, q) => p.a - q.a);
    for (let i = 1; i < cuts.length; i++) {
        const p = cuts[i - 1], q = cuts[i], pts = [pos[p.id]];
        for (const [a, e] of V.road) if (a > p.a + 4 && a < q.a - 4) { const [x, z] = V.toXZ(a, e); pts.push({ x, z }); }
        pts.push(pos[q.id]); chains.push({ a: p.id, b: q.id, pts });
    }
    const deg = new Map(); for (const c of chains) for (const n of [c.a, c.b]) deg.set(n, (deg.get(n) || 0) + 1);
    return { towns: towns.map(t => ({ ...pos[t.node], node: t.node })), gates: [g0, g1], me, his, chains, deg: (i) => deg.get(i) || 0, at: (i) => pos[i] };
}
