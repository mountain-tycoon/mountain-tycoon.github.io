// Das Tal zwischen deinem Gebiet und dem des Rivalen (nur Kampagne). `buildLevelWorld` liefert die Landschaft wie immer; hier wird
// NUR der Streifen hinter dem Startgebiet umgeformt: Hangfuß – ebener Talboden mit Straße und Orten – Fluss (in Norwegen ein
// Fjord) – Hangfuß drüben. Auf der anderen Seite steht ein Berg, der so groß ist wie deiner: dein eigenes Gebiet, um 180° gedreht und
// auf die Höhe des Talbodens gesetzt. Das Startgebiet bleibt Kachel für Kachel gleich, alte Spielstände passen also weiter.
// Reine Rechnung ohne three.js. Ortsangaben „a“ = längs des Tals, „e“ = Abstand von der Kante des Startgebiets (nach außen).
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Auf welcher Seite das Tal liegt: dort, wo die Zufahrt des Hauptorts das Startgebiet seit jeher verlässt (sonst Norden). */
const WEST = new Set(['mittelgebirge', 'frankreich', 'alpen', 'japan']);
/** Zahl der Orte und der Stichstraßen ins Gebiet je Level (Index in der Kampagne). */
export const valleyTowns = (idx) => (idx < 1 ? 3 : 5);
export const valleyEntries = (idx) => Math.min(5, 2 + Math.floor((idx + 1) / 3));

const FOOT = 34, PAD = 27, HS = 0.09;                             // Ende des Hangfußes, Halbmesser eines Ortsplatzes, Höhenmaßstab
export const VALLEY = { road: 62, river: 104, far: 112 };         // Straße, Fluss, Beginn der anderen Seite (Abstand e)

/** Alles, was der Spieler laut Stand gebaut hat, als Punkte im heutigen Raster: [gx, gy, Radius]. */
export function savePoints(save, IN0, half) {
    const out = [], sh = !save ? 0 : save.land >= 3 ? 0 : save.land === 2 ? IN0 - 64 : IN0, put = (x, y, r) => { if (Number.isFinite(x) && Number.isFinite(y)) out.push([x, y, r]); };
    const line = (x0, y0, x1, y1, r) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)); for (let i = 0; i <= n; i++) put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r); };
    for (const a of save?.log || []) {
        if (a.a === 'b') put(+a.x + sh, +a.y + sh, 9);
        else if (a.a === 'p') (a.pts || []).forEach((q, i, l) => { if (i) line(+l[i - 1][0] + sh, +l[i - 1][1] + sh, +q[0] + sh, +q[1] + sh, 5); });
        else if (a.a === 'r') line(+a.x0 + sh, +a.y0 + sh, +a.x1 + sh, +a.y1 + sh, 3);
        else if (a.a === 'l') { put(+a.ax + half, +a.az + half, 9); put(+a.bx + half, +a.bz + half, 9); }
    }
    return out;
}

/**
 * Formt das Tal in `world` (heightmap, landcover, outer, far) und hängt `world.valley` an.
 * @param o.idx   Index des Levels · o.save  Spielstand (Orte und Straße weichen dem aus, was dort schon steht)
 */
export function shapeValley(world, level, { idx = 0, save = null } = {}) {
    const O = world.outer, G = world.gridSize, IN0 = world.inner.off, INS = world.inner.size, OG = O.gridSize, OFF = O.offset, west = WEST.has(level.id);
    const half = (G - 1) / 2, H0 = (INS - 1) / 2, F = world.upsampled || 1, ocean = !!world.far?.ocean, sea = ocean ? world.far.seaLevel * F : -1e9;
    const src = O.heightmap.slice(), srcL = O.landcover.slice(), mid = OFF + half;
    // (a, e) ↔ Welt ↔ äußeres Raster
    const toXZ = (a, e) => (west ? [-(H0 + e), a] : [a, -(H0 + e)]), toAE = (x, z) => (west ? [z, -x - H0] : [x, -z - H0]);
    const cl = (v) => Math.max(0, Math.min(OG - 1.001, v));
    const nat = (a, e) => { const [x, z] = toXZ(a, e), gx = cl(x + mid), gy = cl(z + mid), x0 = gx | 0, y0 = gy | 0, u = gx - x0, v = gy - y0, i = y0 * OG + x0; return (src[i] * (1 - u) + src[i + 1] * u) * (1 - v) + (src[i + OG] * (1 - u) + src[i + OG + 1] * u) * v; };
    const natL = (a, e) => { const [x, z] = toXZ(a, e); return srcL[Math.round(cl(z + mid)) * OG + Math.round(cl(x + mid))]; };

    // ----- Talboden: folgt dem Fuß deines Hangs, fällt in eine Richtung (dahin fließt der Fluss) und nirgends steiler als 8 % -----
    const A0 = -Math.ceil(H0 + 226), AN = -A0 * 2 + 1, edge = new Float64Array(AN), floor = new Float64Array(AN);
    const smooth = (arr, r) => { const s = new Float64Array(AN + 1); for (let i = 0; i < AN; i++) s[i + 1] = s[i] + arr[i]; return arr.map((_, i) => { const p = Math.max(0, i - r), q = Math.min(AN, i + r + 1); return (s[q] - s[p]) / (q - p); }); };
    for (let i = 0; i < AN; i++) { const a = Math.max(-H0, Math.min(H0, A0 + i)); edge[i] = Math.min(nat(a, 0), nat(a, 6), nat(a, -6)); }
    const low = smooth(edge, 12), n3 = Math.floor(AN / 3), avg = (p, q) => { let s = 0; for (let i = p; i < q; i++) s += low[i]; return s / (q - p); }, down = avg(0, n3) > avg(AN - n3, AN) ? 1 : -1;      // 1 = fällt nach +a
    const at = (i) => (down > 0 ? i : AN - 1 - i), slope = 0.085 / HS;
    let m = 1e9; for (let i = 0; i < AN; i++) { m = Math.min(m, low[at(i)]); floor[at(i)] = m - i * 0.0015 / HS; }
    for (let i = AN - 2; i >= 0; i--) floor[at(i)] = Math.min(floor[at(i)], floor[at(i + 1)] + slope);
    const fl = smooth(smooth(floor, 26), 26); for (let i = 0; i < AN; i++) floor[i] = Math.max(fl[i], sea + 26, 9);      // 9: samt Bodenwellen über der Schneegrenze (0), sonst apere Flecken im Tal
    const floorAt = (a) => { const q = Math.max(0, Math.min(AN - 1.001, a - A0)), i = q | 0; return floor[i] + (floor[i + 1] - floor[i]) * (q - i); };

    // ----- Orte: gleichmäßig im Tal verteilt; was der Spieler dort schon gebaut hat, bleibt frei -----
    let sd = ((level.terrain?.seed || 7) * 7919 + 101) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const pts = savePoints(save, IN0, half).map(([x, y, r]) => { const [a, e] = toAE(x - half, y - half); return [a, e, r]; }).filter(p => p[1] > -45 && p[1] < 110), room = (a, e) => pts.reduce((d, p) => Math.min(d, Math.hypot(p[0] - a, p[1] - e) - p[2]), 99);
    const given = Array.isArray(save?.vl?.towns) ? save.vl.towns : null, n = valleyTowns(idx), towns = [];
    if (given) for (const t of given) { const [a, e] = toAE(+t.x, +t.z); towns.push({ a, e }); }
    else for (let k = 0; k < n; k++) {
        const span = H0 * 1.66, a0 = -span / 2 + span * k / (n - 1) + (rnd() - 0.5) * 24, e0 = 58 + rnd() * 8; let best = null;
        for (let da = 0; da <= 54; da += 6) for (const s of da ? [1, -1] : [1]) { const a = a0 + da * s, r = Math.min(0, room(a, e0) - 24), q = r * 6 - da; if (!best || q > best.q) best = { a, e: e0, q }; }
        towns.push(best);
    }
    // ----- Talstraße: durch alle Orte, dazwischen leicht geschwungen, um Gebautes herum -----
    const RA = Math.round(half + 34), RN = Math.floor(RA * 2 / 6) + 1, road = [];
    {
        const E = []; for (let e = 48; e <= 84; e += 3) E.push(e);
        const wave = (a) => 64 + 6 * Math.sin(a * 0.013 + sd % 7), cost = [], from = [];
        for (let i = 0; i < RN; i++) {
            const a = -RA + i * 6, t = towns.find(q => Math.abs(q.a - a) < 9), row = [], fr = [];
            for (let k = 0; k < E.length; k++) {
                const c = (t ? Math.abs(E[k] - t.e) * 40 : Math.abs(E[k] - wave(a)) * 0.05) + Math.max(0, 6 - room(a, E[k])) * 6; let b = 0, bf = k;
                if (i) { b = 1e9; for (let j = Math.max(0, k - 1); j <= Math.min(E.length - 1, k + 1); j++) { const q = cost[i - 1][j] + (j === k ? 0 : 0.35); if (q < b) { b = q; bf = j; } } }
                row.push(b + c); fr.push(bf);
            }
            cost.push(row); from.push(fr);
        }
        let k = cost[RN - 1].indexOf(Math.min(...cost[RN - 1])); const line = new Array(RN); for (let i = RN - 1; i >= 0; i--) { line[i] = E[k]; k = from[i][k]; }
        for (let i = 0; i < RN; i++) { let s = 0, w = 0; for (let d = -3; d <= 3; d++) { const j = Math.max(0, Math.min(RN - 1, i + d)), q = 4 - Math.abs(d); s += line[j] * q; w += q; } road.push([-RA + i * 6, s / w]); }
        // im Ort läuft sie genau über den Platz
        for (const q of road) for (const t of towns) { const w = 1 - sm(3, 34, Math.abs(q[0] - t.a)); q[1] = mix(q[1], t.e, w); }
    }
    const roadE = (a) => { const q = Math.max(0, Math.min(RN - 1.001, (a + RA) / 6)), i = q | 0; return road[i][1] + (road[i + 1][1] - road[i][1]) * (q - i); };

    // ----- Fluss am Fuß der anderen Seite, in Norwegen ein Fjord -----
    const fjord = ocean && !west, riverE = (a) => VALLEY.river + 4.5 * Math.sin(a * 0.017 + 1) + 2.5 * Math.sin(a * 0.041) + 1.5 * Math.sin(a * 0.097 + 2), riverW = (a) => (fjord ? 15 + 4 * Math.sin(a * 0.011) : 2.5 + 0.7 * Math.sin(a * 0.053));
    const FAR = fjord ? VALLEY.far + 16 : VALLEY.far;
    /** Anteil des Tals (längs auslaufend) und der anderen Seite. */
    // am Meer ausgefranst, sonst läge drüben eine rechteckige Insel
    const wob = (x, y) => (ocean ? (Math.sin(x * 0.021 + y * 0.013) + Math.sin(x * 0.047 - y * 0.031 + 2) * 0.6 + Math.sin(x * 0.011 + 4) * 0.8) * 22 : 0);
    const inA = (a, e = 0) => 1 - sm(half + 24, half + 120, Math.abs(a) - (Math.abs(a) > half + 50 ? wob(e, a) * 0.8 : 0)), inFar = (a, e) => (1 - sm(H0 + 34, H0 + 150, Math.abs(a) + wob(e, a))) * (1 - sm(FAR + INS + 20, FAR + INS + 140, e + wob(a, e)));
    const ground = (a, e, natural) => {
        const w = sm(3, FOOT, e) * inA(a, e); if (w <= 0) return natural;
        let f = floorAt(a) + (Math.sin(a * 0.05 + e * 0.07) + Math.sin(a * 0.031 - e * 0.11)) * 2.2;
        const r = sm(FAR + riverW(a) * 0.4, FAR + 36, e);
        if (r > 0) { const d = e - FAR, g = inFar(a, e), rel = Math.max(4, nat(-a, -d) - floorAt(-a)); f = mix(natural, f + rel * r, Math.max(g, 1 - r)); return mix(natural, f, w); }
        return mix(natural, f, w);
    };
    const height = (a, e, natural) => {
        let h = ground(a, e, natural);
        for (const t of towns) { const d = Math.hypot(a - t.a, e - t.e); if (d < PAD + 14) h = mix(h, floorAt(t.a) + 3, 1 - sm(PAD, PAD + 14, d)); }
        return h;
    };
    const cover = (a, e, natural) => {
        const w = sm(3, FOOT, e) * inA(a, e); if (w < 0.5) return natural;
        if (e > FAR + 14) { if (inFar(a, e) < 0.5) return natural === 2 ? 0 : natural; const c = natL(-a, -(e - FAR)); return c === 2 ? 0 : c; }
        if (natural === 2 && !ocean && e < VALLEY.river && towns.every(t => Math.hypot(a - t.a, e - t.e) > PAD + 6)) return 2;      // Bach von deinem Berg läuft bis in den Fluss
        return e < 24 && natural !== 2 && natural !== 3 ? natural : 0;            // der Wald hört am Hangfuß auf, unten sind Wiesen
    };
    // breite Gewässer im Tal verschwinden, nur schmale Bäche bleiben
    const lake = (x, y) => { let k = 0; for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) if (srcL[Math.max(0, Math.min(OG - 1, y + dy)) * OG + Math.max(0, Math.min(OG - 1, x + dx))] === 2) k++; return k > 13; };
    for (let y = 0; y < OG; y++) for (let x = 0; x < OG; x++) {
        const [a, e] = toAE(x - mid, y - mid), i = y * OG + x;
        // flache Mulden am Rand deines Gebiets knapp über die Schneegrenze heben, sonst liegt dort ein aperer Fleck
        if (!ocean && e > -60 && src[i] < 2.5 && srcL[i] !== 2 && Math.abs(a) < half + 24) { O.heightmap[i] = mix(src[i], 2.5, sm(-60, -30, e)); src[i] = O.heightmap[i]; }
        if (e <= 3) continue;
        const l0 = srcL[i], w = sm(3, FOOT, e) * inA(a, e); if (w <= 0) continue;
        const bay = 8 * Math.sin(a * 0.047 + 1) + 5 * Math.sin(a * 0.121);                       // Buchten statt schnurgerader Uferlinie
        if (ocean && l0 === 2 && sm(3, FOOT, e + bay) * inA(a, e) * (e > riverE(a) ? inFar(a, e) : 1) < 0.5) continue;                       // offenes Meer bleibt Meer
        let h = height(a, e, src[i]), c = cover(a, e, l0 === 2 && !ocean && lake(x, y) ? 0 : l0);
        if (ocean) { if (c === 2) c = 0; h = Math.max(h, sea + 14); }
        const rd = Math.abs(e - riverE(a)), rw = riverW(a);
        if (w > 0.5 && rd < rw) { c = 2; if (fjord) h = sea; } else if (fjord && rd < rw + 7) h = mix(sea + 6, h, sm(rw, rw + 7, rd));
        O.heightmap[i] = h; O.landcover[i] = c;
    }
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * G + x, j = (y + OFF) * OG + x + OFF; world.heightmap[i] = O.heightmap[j]; world.landcover[i] = O.landcover[j]; }
    // ----- Ferne (Formel): dieselbe Umformung hinter dem erzeugten Gebiet -----
    const far = world.far;
    if (far) {
        const raw = far.rawAt, forest = far.forestAt, ease = far.oceanEase, ae = (px, py) => toAE(px * F - half, py * F - half);
        world.far = { ...far,
            rawAt: (px, py) => { const [a, e] = ae(px, py), h = raw(px, py); if (e <= 3) return h; const v = ground(a, e, h * F); return (ocean && inFar(a, e) * inA(a, e) > 0.5 ? Math.max(v, sea + 14) : v) / F; },
            forestAt: (px, py, v, s) => { const [a, e] = ae(px, py); if (e > FAR + 14 && inFar(a, e) > 0.5) { const c = natL(-a, -(e - FAR)); return c === 1 || c === 5 || c === 6 ? c : 0; } return forest(px, py, v, s); },
            oceanEase: (px, py) => { const [a, e] = ae(px, py); return ease(px, py) * (e > 3 ? 1 - Math.max(inFar(a, e), e < FAR ? inA(a, e) : 0) : 1); } };
    }
    world.valley = {
        west, H0, half, FAR, INS, fjord, towns: towns.map(t => ({ a: t.a, e: t.e })), road, roadE, floorAt, riverE, riverW, toXZ, toAE, room,
        /** Gehört ein Punkt zur Seite des Rivalen? */
        his: (x, z) => { const [a, e] = toAE(x, z); return e > FAR + 10 && e < FAR + INS - 4 && Math.abs(a) < H0 + 20; },
        /** 0 = hier bleibt die Ferne, wie sie war · 1 = Tal oder andere Seite (dort keine aufgesetzten Bergketten) */
        mask: (x, z) => { const [a, e] = toAE(x, z); return e <= 0 ? 0 : e < FAR ? inA(a, e) * sm(0, 20, e) : Math.max(inFar(a, e), inA(a) * (1 - sm(FAR, FAR + 40, e))); }
    };
    return world.valley;
}
