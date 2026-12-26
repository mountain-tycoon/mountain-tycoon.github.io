// Das Tal zwischen deinem Gebiet und dem des Rivalen (nur Kampagne). `buildLevelWorld` liefert die Landschaft wie immer; hier wird
// NUR der Streifen hinter dem Startgebiet umgeformt: Hangfuß – ebener Talboden mit Straße und Orten – Fluss (in Norwegen ein
// Fjord) – Hangfuß drüben. Auf der anderen Seite steht ein Berg, der so groß ist wie deiner: dein eigenes Gebiet, um 180° gedreht und
// auf die Höhe des Talbodens gesetzt. Das Startgebiet bleibt Kachel für Kachel gleich, alte Spielstände passen also weiter.
// Reine Rechnung ohne three.js. Ortsangaben „a“ = längs des Tals, „e“ = Abstand von der Kante des Startgebiets (nach außen).
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Weiches Zufallsrauschen 0…1. */
const vh = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return mix(mix(vh(i, j), vh(i + 1, j), u), mix(vh(i, j + 1), vh(i + 1, j + 1), u), v); };
const mix = (a, b, t) => a + (b - a) * t;

/** Auf welcher Seite das Tal liegt: dort, wo die Zufahrt des Hauptorts das Startgebiet seit jeher verlässt (sonst Norden). */
const WEST = new Set(['mittelgebirge', 'frankreich', 'alpen', 'japan']);
/**
 * GESTALT des Tals je Level (Dez. 2026, Wunsch: die Täler sollen sich unterscheiden und überraschen). Längen in Einheiten:
 *  n Orte · far Beginn der anderen Seite · river Fluss, amp/len seine Schleifen · road Talstraße · foot Ende deines Hangfußes, footVar wie sehr er
 *  vor- und zurückspringt · bend/bendL das ganze Tal schwingt hin und her · ends [−, +] wie weit es über dein Gebiet hinausreicht (negativ = kürzer)
 *  narrow Engstellen zwischen den Orten (0…1 je Lücke), klus Höhe der Felssporne dort · wall so viel höher und steiler steht die andere Seite
 *  over Orte jenseits des Flusses (Nummern) · lake See mitten im Tal { t: Lage −1…1, ra, re } · peak Sackgasse: oben schließt der Streitberg das Tal
 *  berg einzelner Berg im Tal, die Straße geht im Tunnel hindurch { gap, h, ra, re, sharp } (die kleinen Hügel zwischen allen Orten
 *  wirkten künstlich, nicht wieder einführen)
 */
const KLASSISCH = { n: 5, far: 112, river: 104, amp: 4.5, len: 1, road: 64, foot: 34, footVar: 0, bend: 0, bendL: 1, ends: [130, 130], narrow: [], klus: 0, wall: 0, over: [] };
const TAL = {
    mittelgebirge: { n: 3, far: 98, river: 88, amp: 5, len: 1.7, road: 55, foot: 24, footVar: 9, bend: 9, bendL: 1.2, ends: [40, -30] },                                            // kurzes Wiesental
    vorland: { n: 5, far: 196, river: 126, amp: 10, len: 0.8, road: 64, foot: 28, footVar: 12, ends: [120, 120], over: [1, 3], lake: { t: 0.02, ra: 74, re: 31 } },                 // weite Ebene, See in der Mitte, Orte an beiden Ufern
    schweiz: { n: 4, far: 92, river: 84, amp: 2.5, len: 1.3, road: 54, foot: 24, footVar: 4, bend: 7, bendL: 1.1, ends: [90, 60], narrow: [0.9, 0.6, 1], klus: 24, wall: 30 },      // tiefes Trogtal mit Klusen
    frankreich: { n: 4, far: 124, river: 112, amp: 7, len: 1.1, road: 62, foot: 30, footVar: 9, bend: 9, bendL: 0.9, ends: [100, 0], peak: { name: 'Dent Disputée', ribs: 5, sharp: 1.5 } },
    alpen: { n: 5, far: 128, river: 114, amp: 6, len: 1, road: 68, foot: 36, footVar: 10, bend: 26, bendL: 1.5, ends: [70, 70], narrow: [0.5, 0, 0.7, 0], klus: 12 },               // windet sich zwischen Schultern hindurch
    italien: { n: 4, far: 168, river: 122, amp: 14, len: 0.9, road: 66, foot: 32, footVar: 12, ends: [70, 0], over: [1], peak: { name: 'Cima Contesa', ribs: 6, sharp: 1.25 } },  // weiter Kessel unter einem Felsklotz
    norwegen: { n: 4, far: 156, river: 122, amp: 8, len: 1, road: 60, foot: 32, footVar: 0, bend: 13, bendL: 1.3, ends: [130, 130], fjordW: 25 },                                                         // breiter Fjord
    rockies: { n: 4, far: 212, river: 138, amp: 24, len: 1.5, road: 66, foot: 30, footVar: 14, ends: [120, 120], over: [3], berg: { gap: 1, h: 40, ra: 78, re: 50, sharp: 1.0 } },  // breite Ebene, der Fluss zieht Schleifen, ein Inselberg
    kanada: { n: 3, far: 134, river: 104, amp: 7, len: 1, road: 58, foot: 28, footVar: 8, bend: 10, bendL: 0.8, ends: [-70, 0], lake: { t: 0.33, ra: 62, re: 22, e: 104 }, peak: { name: 'Mount Nobody', ribs: 4, sharp: 1.4 } },      // kurzes Tal, am Ende der See und dahinter der Berg
    anden: { n: 4, far: 92, river: 83, amp: 3, len: 1.2, road: 52, foot: 20, footVar: 5, bend: 9, bendL: 1.4, ends: [90, 0], narrow: [1, 0.8, 0.9], klus: 26, wall: 26, peak: { name: 'Cerro Dos Dueños', ribs: 5, sharp: 1.5 } },      // Schlucht
    japan: { n: 5, far: 132, river: 118, amp: 8, len: 1.2, road: 64, foot: 32, footVar: 12, bend: 12, bendL: 1.3, ends: [130, 60], berg: { gap: 2, h: 48, ra: 74, re: 54, sharp: 1.5 } }                 // Vulkankegel mitten im Tal
};
export const valleyEntries = (idx) => Math.min(5, 2 + Math.floor((idx + 1) / 3));

/** Stände von vor der Umgestaltung, in denen schon jemand im Tal gebaut oder Grund gekauft hat, behalten ihr altes Tal. */
const BERG = { schweiz: { gap: 1, h: 40, ra: 66, re: 47, sharp: 1.25 }, italien: { gap: 2, h: 44, ra: 60, re: 45, sharp: 0.85 }, rockies: { gap: 1, h: 36, ra: 72, re: 47, sharp: 1.0 }, anden: { gap: 2, h: 42, ra: 70, re: 48, sharp: 1.35 } };
const FOOT = 34, PAD = 27, HS = 0.09;                             // Ende des Hangfußes, Halbmesser eines Ortsplatzes, Höhenmaßstab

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
    const sd0 = (level.terrain?.seed || 7) % 7;
    const src = O.heightmap.slice(), srcL = O.landcover.slice(), mid = OFF + half;
    // (a, e) ↔ Welt ↔ äußeres Raster
    const toXZ = (a, e) => (west ? [-(H0 + e), a] : [a, -(H0 + e)]), toAE = (x, z) => (west ? [z, -x - H0] : [x, -z - H0]);
    const cl = (v) => Math.max(0, Math.min(OG - 1.001, v));
    const nat = (a, e) => { const [x, z] = toXZ(a, e), gx = cl(x + mid), gy = cl(z + mid), x0 = gx | 0, y0 = gy | 0, u = gx - x0, v = gy - y0, i = y0 * OG + x0; return (src[i] * (1 - u) + src[i + 1] * u) * (1 - v) + (src[i + OG] * (1 - u) + src[i + OG + 1] * u) * v; };
    const natL = (a, e) => { const [x, z] = toXZ(a, e); return srcL[Math.round(cl(z + mid)) * OG + Math.round(cl(x + mid))]; };

    // Gestalt wählen: neue wie in TAL; ein alter Stand mit Bauten oder gekauftem Grund im Tal behält die klassische
    const BUILT = savePoints(save, IN0, half).map(([x, y, r]) => { const [a, e] = toAE(x - half, y - half); return [a, e, r]; });
    let T = { ...KLASSISCH, ...TAL[level.id] }; const V2 = save?.vl?.f === 2, ein0 = save?.vl?.ein || [], mark = H0 - 90;
    const old = !!save && !V2 && !!save.vl && (BUILT.some(q => q[1] > 2) || (save.log || []).some(q => q.a === 'ld' && +q.i >= 9) || ein0.some(q => (T.peak && +q.a > mark || T.ends[0] < 0 && +q.a < -H0 - T.ends[0] || T.ends[1] < 0 && +q.a > H0 + T.ends[1]) && BUILT.some(b => Math.hypot(b[0] - q.a, b[1] + q.d) < 40)));
    if (old || !TAL[level.id]) T = { ...KLASSISCH, n: idx < 1 ? 3 : 5, berg: BERG[level.id] };
    const kept = V2 || old ? save.vl : null;                          // Lage der Orte gilt nur in derselben Gestalt

    // ----- Talboden: folgt dem Fuß deines Hangs, fällt in eine Richtung (dahin fließt der Fluss) und nirgends steiler als 8 % -----
    const A0 = -Math.ceil(H0 + 226), AN = -A0 * 2 + 1, edge = new Float64Array(AN), floor = new Float64Array(AN);
    const smooth = (arr, r) => { const s = new Float64Array(AN + 1); for (let i = 0; i < AN; i++) s[i + 1] = s[i] + arr[i]; return arr.map((_, i) => { const p = Math.max(0, i - r), q = Math.min(AN, i + r + 1); return (s[q] - s[p]) / (q - p); }); };
    for (let i = 0; i < AN; i++) { const a = Math.max(-H0, Math.min(H0, A0 + i)); edge[i] = Math.min(nat(a, 0), nat(a, 6), nat(a, -6)); }
    const low = smooth(edge, 12), n3 = Math.floor(AN / 3), avg = (p, q) => { let s = 0; for (let i = p; i < q; i++) s += low[i]; return s / (q - p); }, down = avg(0, n3) > avg(AN - n3, AN) ? 1 : -1;      // 1 = fällt nach +a
    const at = (i) => (down > 0 ? i : AN - 1 - i), slope = 0.085 / HS;
    let m = 1e9; for (let i = 0; i < AN; i++) { m = Math.min(m, low[at(i)]); floor[at(i)] = m - i * 0.0015 / HS; }
    for (let i = AN - 2; i >= 0; i--) floor[at(i)] = Math.min(floor[at(i)], floor[at(i + 1)] + slope);
    const fl = smooth(smooth(floor, 26), 26); for (let i = 0; i < AN; i++) floor[i] = Math.max(fl[i], sea + 26, 9);      // 9: samt Bodenwellen über der Schneegrenze (0), sonst apere Flecken im Tal
    const smallN = (x) => Math.sin(x * 0.021 + sd0) * 0.6 + Math.sin(x * 0.053 + sd0 * 2) * 0.4, clampA = (a) => Math.max(0, Math.min(AN - 1, Math.round(a - A0)));
    const ML = T.lake ? { a: T.lake.t * H0, e: T.lake.e || T.river, ra: T.lake.ra, re: T.lake.re, mid: 1 } : null;
    if (ML) { const f0 = floor[clampA(ML.a)]; for (let i = 0; i < AN; i++) floor[i] = mix(f0, floor[i], sm(ML.ra + 12, ML.ra + 90, Math.abs(A0 + i - ML.a))); }      // am See liegt der Talboden eben
    const floorAt = (a) => { const q = Math.max(0, Math.min(AN - 1.001, a - A0)), i = q | 0; return floor[i] + (floor[i + 1] - floor[i]) * (q - i); };

    // ----- Orte: gleichmäßig im Tal verteilt; was der Spieler dort schon gebaut hat, bleibt frei -----
    let sd = ((level.terrain?.seed || 7) * 7919 + 101) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const pts = BUILT.filter(p => p[1] > -45 && p[1] < T.far), room = (a, e) => pts.reduce((d, p) => Math.min(d, Math.hypot(p[0] - a, p[1] - e) - p[2]), 99);
    // Streitberg: er schließt das obere Talende und ist der höchste Gipfel weit und breit (beide Skigebiete reichen an seinen Fuß)
    const up = -down, peak = T.peak ? { ...T.peak, a: up * (H0 + 66), e: Math.min(74, T.far * 0.52), ra: Math.min(205, H0 * 0.52), re: 160 } : null;
    const END = [H0 + T.ends[0], H0 + T.ends[1]], shut = peak ? (up > 0 ? 1 : 0) : -1; if (peak) END[shut] = Math.abs(peak.a) - peak.ra * 0.78;
    const endAt = (a) => END[a > 0 ? 1 : 0], RA = Math.max(...END);
    const berg = T.berg, given = Array.isArray(kept?.towns) ? kept.towns : null, n = T.n, towns = [];
    if (given) for (const t of given) { const [a, e] = toAE(+t.x, +t.z); towns.push({ a, e }); }
    else {
        const lim = (k) => (k === shut ? H0 + 66 - peak.ra - 6 : Math.min(H0 * (berg ? 0.92 : 0.83), END[k] - 66)), a1 = lim(1), a2 = -lim(0);
        for (let k = 0; k < n; k++) {
            const big = berg ? 1.8 : 1, t = berg ? (k + (k > berg.gap ? big - 1 : 0)) / (n - 2 + big) : k / (n - 1), over = T.over.includes(k);      // für den Talberg bleibt zwischen zwei Orten eine breitere Lücke
            const a0 = a2 + (a1 - a2) * t + (k && k < n - 1 ? (rnd() - 0.5) * (berg ? 8 : 20) : 0), e0 = over ? T.river + T.amp + 38 : T.road - 6 + rnd() * 8; let best = null;
            for (let da = 0; da <= 54; da += 6) for (const s of da ? [1, -1] : [1]) { const a = a0 + da * s, r = over ? 0 : Math.min(0, room(a, e0) - 24), q = r * 6 - da - (ML && Math.hypot((a - ML.a) / (ML.ra + 34), (e0 - ML.e) / (ML.re + 34)) < 1 ? 40 : 0) - towns.reduce((m, o) => m + Math.max(0, 66 - Math.hypot(o.a - a, o.e - e0)) * 4, 0); if (!best || q > best.q) best = { a, e: e0, q }; }
            towns.push(best);
        }
    }
    /** Hier beginnt dein Hang ins Tal zu fallen: mal gleich an der Grenze, mal läuft eine Schulter ein Stück hinaus. */
    const st = (a) => (old ? 3 : 3 + (T.foot - 15) * 0.75 * sm(0.1, 0.9, 0.5 + 0.8 * Math.sin(a * 0.037 + sd0 * 3) * Math.sin(a * 0.013 + sd0)));
    // Engstellen und Schwünge: alles, was längs des Tals wechselt
    const TS = towns.slice().sort((p, q) => p.a - q.a), gaps = T.narrow.map((k, i) => (TS[i + 1] && k ? { a: (TS[i].a + TS[i + 1].a) / 2, k, w: Math.max(26, (TS[i + 1].a - TS[i].a) / 2 - 20) } : null)).filter(Boolean);
    const near1 = (a) => { let b = null, k = 0; for (const g of gaps) { const q = g.k * (1 - sm(4, g.w, Math.abs(a - g.a))); if (q > k) { k = q; b = g; } } return b ? k : 0; };
    const kEnd = (a) => (endAt(a) === END[shut] ? 0 : sm(endAt(a) - 74, endAt(a) - 14, Math.abs(a)));      // zum offenen Talende hin läuft alles auf die Form am Tunnel zu
    const bend = (a) => (T.bend ? T.bend * Math.sin(a / H0 * 3.1 * T.bendL + sd0) * (1 - kEnd(a)) : 0);
    const lo = (a) => { let f = T.foot + bend(a) * 0.8 + smallN(a) * T.footVar * 1.5; for (const t of towns) if (t.e < T.river) f = mix(Math.min(f, t.e - 30), f, sm(30, 60, Math.abs(a - t.a))); return Math.max(st(a) + 11, mix(mix(f, T.road + bend(a) - 10, near1(a)), 34, kEnd(a))); };

    // ----- Talstraße: durch alle Orte, dazwischen leicht geschwungen, um Gebautes herum -----
    const RN = Math.floor(RA * 2 / 6) + 1, road = [];
    {
        const E = [], eHi = Math.max(old ? 84 : T.road + 22 + T.bend, ...towns.map(t => t.e + 3)); for (let e = old ? 48 : Math.max(38, T.road - 16 - T.bend); e <= eHi; e += 3) E.push(e);
        const wave = (a) => T.road + bend(a) + (old ? 6 : 6 * (1 - near1(a))) * Math.sin(a * 0.013 + sd % 7), cost = [], from = [];
        for (let i = 0; i < RN; i++) {
            const a = -RA + i * 6, t = towns.find(q => Math.abs(q.a - a) < 9), row = [], fr = [];
            for (let k = 0; k < E.length; k++) {
                const c = (t ? Math.abs(E[k] - t.e) * 40 : Math.abs(E[k] - wave(a)) * 0.05 + near1(a) * Math.abs(E[k] - wave(a)) + (ML && Math.hypot((a - ML.a) / (ML.ra + 12), (E[k] - ML.e) / (ML.re + 12)) < 1 ? 30 : 0)) + Math.max(0, 6 - room(a, E[k])) * 6; let b = 0, bf = k;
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
    // ----- In einzelnen Gebieten steht zwischen zwei Orten ein richtiger Berg im Tal, die Straße geht im Tunnel hindurch -----
    const spurs = [];
    if (Array.isArray(kept?.berg)) { if (berg) for (const a of kept.berg) spurs.push({ a: +a }); }
    else if (berg) {
        const A = TS.map(t => t.a), G = A.slice(1).map((a, i) => ({ a: (a + A[i]) / 2, w: a - A[i] })).sort((p, q) => q.w - p.w)[0], ein = ein0;
        if (G && G.w > 128 && room(G.a, 50) > 40 && ein.every(q => Math.abs(q.a - G.a) > 50)) spurs.push({ a: G.a });
    }
    const roadLine = () => (a) => { const q = Math.max(0, Math.min(RN - 1.001, (a + RA) / 6)), i = q | 0; return road[i][1] + (road[i + 1][1] - road[i][1]) * (q - i); };
    // Gestalt: vom Gipfel laufen Grate und Rinnen hinunter (Winkel), der Umriss ist unregelmäßig; Höhe in Rastereinheiten
    const bergH = (s, a, e) => {
        const x = (a - s.a) / berg.ra, y = (e - 50) / berg.re, d = Math.hypot(x, y); if (d > 1.25) return 0;
        const w = Math.atan2(y, x), rib = 0.5 + 0.5 * Math.cos(w * 5 + Math.sin(w * 2 + 1) * 1.4 + d * 2.2), q = d * (1 + 0.13 * Math.sin(w * 3 + 1) + 0.16 * rib * Math.min(1, d * 3)) + (vn(a * 0.09, e * 0.09) - 0.5) * 0.16 + (vn(a * 0.24 + 7, e * 0.24) - 0.5) * 0.06;
        return berg.h / HS * Math.pow(Math.max(0, 1 - Math.max(0, q)), berg.sharp) * sm(4, 26, e) * (1 - sm(86, 97, e));
    };
    for (const s of spurs) {
        s.e = Math.min(roadLine()(s.a), 64); for (const q of road) q[1] = mix(q[1], s.e, 1 - sm(berg.ra * 0.8, berg.ra * 0.8 + 24, Math.abs(q[0] - s.a)));
        s.tl = [-1, 1].map(k => { let d = 4; while (d < berg.ra && Math.min(bergH(s, s.a + k * (d + 1), s.e - 3), bergH(s, s.a + k * (d + 1), s.e + 3)) > 6.5 / HS) d++; return d; });      // Portal dort, wo noch genug Berg darüber liegt
    }
    for (const q of road) for (const s of [-1, 1]) { const R = END[s > 0 ? 1 : 0]; if ((s > 0 ? 1 : 0) === shut || q[0] * s < 0) continue; const w = sm(R - 60, R - 20, q[0] * s); q[1] = mix(q[1], 60, w); }
    const roadE = (a) => { const q = Math.max(0, Math.min(RN - 1.001, (a + RA) / 6)), i = q | 0; return road[i][1] + (road[i + 1][1] - road[i][1]) * (q - i); };

    // ----- Fluss am Fuß der anderen Seite, in Norwegen ein Fjord -----
    const fjord = ocean && !west, FAR = old && fjord ? T.far + 16 : T.far, wander = (a) => T.amp * (Math.sin(a * 0.017 * T.len + 1) + 0.8 * Math.sin(a * 0.047 * T.len));
    const riverE = (a) => {
        if (old) return Math.max(fjord ? 0 : 97, T.river + T.amp * Math.sin(a * 0.017 + 1) + (fjord ? 2.5 * Math.sin(a * 0.041) : 3.6 * Math.sin(a * 0.047)) + 1.5 * Math.sin(a * 0.097 + 2));
        const k = near1(a), z = kEnd(a), rd = T.road + bend(a), e = T.river + bend(a) + wander(a) * (1 - k) + 1.5 * Math.sin(a * 0.097 + 2); let v = mix(mix(e, rd + 17, k), Math.max(103, e), z);
        for (const t of towns) { const w = 1 - sm(28, 70, Math.abs(a - t.a)); v = t.e < T.river ? mix(v, Math.max(v, t.e + 34), w) : mix(v, Math.min(v, t.e - 34), w); }      // im Bogen um die Orte herum
        if (ML) v = mix(ML.e, v, sm(ML.ra * 0.6, ML.ra + 40, Math.abs(a - ML.a)));
        return v;
    };
    const riverW = (a) => (fjord ? (T.fjordW || 15) + 4 * Math.sin(a * 0.011) : 2.6 + 0.8 * Math.sin(a * 0.053) + 0.5 * Math.sin(a * 0.137 + 1));
    /** Beginn des Hangs drüben. */
    const farE = (a) => (old || fjord ? FAR + bend(a) : Math.max(riverE(a) + riverW(a) + 4, mix(mix(FAR + bend(a) + smallN(a + 200) * T.footVar * 1.4 + 10 * vn(a * 0.05, 7), T.road + bend(a) + 24, near1(a)), Math.max(FAR, 112), kEnd(a)), ...(T.over.length ? towns.filter(t => t.e > T.river).map(t => mix(t.e + 32, 0, sm(26, 60, Math.abs(a - t.a)))) : [])));
    /** Anteil des Tals (längs auslaufend) und der anderen Seite. */
    // am Meer ausgefranst, sonst läge drüben eine rechteckige Insel
    const wob = (x, y) => (ocean ? (Math.sin(x * 0.021 + y * 0.013) + Math.sin(x * 0.047 - y * 0.031 + 2) * 0.6 + Math.sin(x * 0.011 + 4) * 0.8) * 22 : 0);
    const inA = (a, e = 0) => 1 - sm(endAt(a) - 10, endAt(a) + 86, Math.abs(a) - (Math.abs(a) > endAt(a) + 16 ? wob(e, a) * 0.8 : 0)), inFar = (a, e) => (1 - sm(H0 + 34, H0 + 150, Math.abs(a) + wob(e, a))) * (1 - sm(FAR + INS + 20, FAR + INS + 140, e + wob(a, e)));
    const ground = (a, e, natural) => {
        const w = sm(st(a), old ? FOOT : lo(a), e) * inA(a, e), FE = farE(a); if (w <= 0) return natural;
        let f = floorAt(a) + (Math.sin(a * 0.05 + e * 0.07) + Math.sin(a * 0.031 - e * 0.11)) * 2.2;
        const r = sm(FE + riverW(a) * 0.4, FE + (T.wall ? 26 : 36), e);
        if (r > 0) { const d = e - FAR, g = inFar(a, e), rel = Math.max(4, nat(-a, -d) - floorAt(-a)) + T.wall / HS * (0.35 + 1.1 * vn(a * 0.016 + 3, e * 0.012)) * sm(FE, FE + 85, e); f = mix(natural, f + rel * r, Math.max(g, 1 - r)); return mix(natural, f, w); }
        return mix(natural, f, w);
    };
    // Talberg und die beiden Talenden (dort verschwindet die Straße im Berg); Höhen in Rastereinheiten
    const wav = (a, e) => 0.07 * Math.sin(a * 0.31 + e * 0.17) + 0.06 * Math.sin(a * 0.13 - e * 0.29 + 1) + 0.03 * Math.sin(a * 0.71 + e * 0.53);
    const hill = (a, e) => {
        let h = 0;
        if (T.klus) { const k = near1(a); if (k > 0) { const re = roadE(a), fe = farE(a), z = T.klus / HS * k * (0.75 + 0.5 * vn(a * 0.11, e * 0.06)); h = z * Math.max(sm(3, 22, e) * (1 - sm(re - 26, re - 8, e)), sm(fe + 2, fe + 16, e) * (1 - sm(fe + 40, fe + 95, e))); } }
        for (const s of spurs) { const da = Math.abs(a - s.a), tl = s.tl[a > s.a ? 1 : 0]; if (da < berg.ra * 1.25) h = Math.max(h, bergH(s, a, e) * (da > tl ? 1 - (1 - sm(3.3, 8, Math.abs(e - s.e))) * sm(tl, tl + 0.8, da) : 1)); }
        const o = Math.abs(a) - endAt(a); if (o > -14 && o < 60 && (a > 0 ? 1 : 0) !== shut) { const de = e - 60, q = Math.hypot((o - 20) / 26, de < 0 ? 0 : de / 27) + wav(a, e); h = Math.max(h, 15 / HS * (1 - sm(0.5, 1, q)) * sm(4, 22, e) * (o < 8 ? sm(4.4, 9, Math.abs(de)) : 1)); }
        return h;
    };
    // ----- Unten im Tal mündet der Fluss in einen See, oben kommt er als Wildbach aus einem Bergsee vom Hang gegenüber -----
    const LK = fjord ? null : { a: down * (END[down > 0 ? 1 : 0] + 14), e: 108, ra: 38, re: 17 }, lakes = [LK, ML].filter(Boolean); for (const L of lakes) L.h = floorAt(L.mid ? L.a : down * (END[down > 0 ? 1 : 0] - 26)) - 5;
    const lakeQ = (L, a, e) => { const x = (a - L.a) / L.ra, y = (e - L.e) / L.re, t = Math.atan2(y, x); return Math.hypot(x, y) / (1 + 0.11 * Math.sin(t * 3 + 1) + 0.07 * Math.sin(t * 5 + 2)); };
    // ----- Streitberg: höher als dein Gipfel und als seiner; Grate laufen ins Tal und hinter beide Gebiete, dein Startgebiet bleibt unberührt -----
    if (peak) {
        let top = 0; for (let e = -INS; e <= 0; e += 3) for (let a = -H0; a <= H0; a += 3) top = Math.max(top, nat(a, e) + Math.max(0, floorAt(-a) - floorAt(a)) + T.wall * 0.9 / HS);
        peak.y = top + 7 / HS;
    }
    const wisp = (x, y) => Math.sin(x * 0.047 + 1.9 * Math.sin(y * 0.031 + sd0)) * 0.5 + Math.sin(y * 0.061 - x * 0.023 + 1.6 * Math.sin(x * 0.043 + 2)) * 0.5, wisp2 = (x, y) => Math.sin(x * 0.13 + y * 0.05 + 2.1 * Math.sin(y * 0.09)) * 0.5 + Math.sin(y * 0.15 - x * 0.07 + 1.7 * Math.sin(x * 0.11 + 1)) * 0.5;
    const peakD = (a, e) => { const x = (a - peak.a) * up, y = e - peak.e, w = Math.atan2(y / peak.re, x / peak.ra), d = Math.hypot(x / peak.ra, y / peak.re); return d > 1.4 ? d : d * (1 + (0.1 * Math.sin(w * 2 + sd0) + 0.2 * (0.5 + 0.5 * Math.cos(w * peak.ribs + Math.sin(w * 2) * 1.2 + d * 2.4))) * Math.min(1, d * 2.6)) + (wisp(a, e) * 0.05 + (0.55 - Math.abs(wisp(a * 1.6 + 40, e * 1.6))) * 0.07 + wisp2(a, e) * 0.016) * Math.min(1, d * 2.2) - 0.12 * Math.exp(-(((x / peak.ra + 0.5) / 0.2) ** 2 + ((y / peak.re + 0.06) / 0.22) ** 2)); };
    const offTo = (a, e) => Math.hypot(Math.max(0, a * up - H0), Math.max(0, e)), offTop = peak ? offTo(peak.a, peak.e) : 1;      // Abstand zu deinem Startgebiet
    /** Höhe des Streitbergs über `base` an dieser Stelle, −1 = er reicht nicht bis hierher. An der Grenze deines Startgebiets beginnt er bei null. */
    const peakAt = (a, e, base) => {
        if (!peak || a * up < peak.a * up - peak.ra * 1.3) return -1;
        const off = offTo(a, e) * (1 + 0.1 * wisp(a * 1.7, e * 1.7)); if (off <= 0) return -1; const d = peakD(a, e); if (d >= 1) return -1;
        const p = Math.max(0, d - 0.028) / 0.972, H = Math.max(0, peak.y - base), h = Math.pow(1 - p, peak.sharp) * (1 - sm(0.8, 1, d) * 0.5), x = off / offTop, cap = 1.5 * Math.pow(x, 1.9);
        return H * h * Math.pow((1 + Math.pow(1 / 1.5, 4)) / (1 + Math.pow(h / cap, 4)), 0.25);
    };
    const height = (a, e, natural) => {
        let h = ground(a, e, natural) + hill(a, e); const pk = peakAt(a, e, h); if (pk > 0) h += pk;
        for (const t of towns) { const d = Math.hypot(a - t.a, e - t.e); if (d < PAD + 14) h = mix(h, floorAt(t.a) + 3, 1 - sm(PAD, PAD + 14, d)); }
        return h;
    };
    const cover = (a, e, natural) => {
        const pk = peakAt(a, e, 0); if (pk > 0 && peakD(a, e) < 0.93) { const q = pk / peak.y; return q < 0.3 && vn(a * 0.05, e * 0.05) > 0.42 + q ? 1 : 0; }      // unten Wald, oben Fels und Schnee
        const w = sm(st(a), old ? FOOT : lo(a), e) * inA(a, e), FE = farE(a); if (w + (old ? 0 : 0.3 * wisp(a, e)) < 0.5) return natural;
        if (e > FE + 14 + (fjord ? 0 : 16 * vn(a * 0.05, 9) * vn(a * 0.21, 4) + 6 * vn(a * 0.4, 2))) { if (inFar(a, e) < 0.5) return natural === 2 ? 0 : natural; const c = natL(-a, -(e - FAR)); return c === 2 ? 0 : c; }
        if (natural === 2 && !ocean && e < riverE(a) && towns.every(t => Math.hypot(a - t.a, e - t.e) > PAD + 6)) return 2;      // Bach von deinem Berg läuft bis in den Fluss
        if (e < (old ? 24 : lo(a) - 9) + 7 * Math.sin(a * 0.09) + 4 * Math.sin(a * 0.23 + 1) && natural !== 2 && natural !== 3) return natural;            // der Wald hört am Hangfuß auf, unten sind Wiesen
        if (Math.abs(e - roadE(a)) < 8 && !(hill(a, e) > 60) || towns.some(t => Math.hypot(a - t.a, e - t.e) < PAD + 8)) return 0;
        // Feldgehölze, bewaldete Riegel und Erlen am Fluss
        const n = (vn(a * 0.045, e * 0.05) * 0.7 + vn(a * 0.16 + 40, e * 0.16) * 0.3) * 6 - 2.7, k = hill(a, e);
        if (k > 25) return k < 250 && n > -0.9 + k / 150 ? 1 : 0;      // oben am Talberg nur Fels und Schnee
        const rd = Math.abs(e - riverE(a)) - riverW(a); if (!fjord && rd > 1.5 && rd < 6 && n > 0.75) return 5;
        return n > 1.75 ? 1 : 0;
    };
    // breite Gewässer im Tal verschwinden, nur schmale Bäche bleiben
    const lake = (x, y) => { let k = 0; for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) if (srcL[Math.max(0, Math.min(OG - 1, y + dy)) * OG + Math.max(0, Math.min(OG - 1, x + dx))] === 2) k++; return k > 13; }, lakeC = (x, y) => { for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) if (lake(x + dx, y + dy)) return true; return false; };      // samt Ufersaum
    const lakeId = new Uint8Array(OG * OG); O.lakeId = lakeId;
    for (let y = 0; y < OG; y++) for (let x = 0; x < OG; x++) {
        const [a, e] = toAE(x - mid, y - mid), i = y * OG + x;
        // flache Mulden am Rand deines Gebiets knapp über die Schneegrenze heben, sonst liegt dort ein aperer Fleck
        if (!ocean && e > -60 && src[i] < 2.5 && srcL[i] !== 2 && Math.abs(a) < half + 24) { O.heightmap[i] = mix(src[i], 2.5, sm(-60, -30, e)); src[i] = O.heightmap[i]; }
        const beside = peak && e <= 3 && a * up > H0 + 2; if (e <= 3 && !beside) continue;
        const l0 = srcL[i], w = sm(st(a), old ? FOOT : lo(a), e) * inA(a, e); if (w <= 0) { if (peak) { const pk = peakAt(a, e, src[i]); if (pk > 0) { O.heightmap[i] = src[i] + pk; O.landcover[i] = cover(a, e, l0); } } continue; }
        const bay = (8 * Math.sin(a * 0.047 + 1) + 5 * Math.sin(a * 0.121)) * (old ? 1 : 1.5);                       // Buchten statt schnurgerader Uferlinie
        if (ocean && l0 === 2 && sm(3, FOOT, e + bay) * inA(a, e) * (e > riverE(a) ? inFar(a, e) : 1) < 0.5) continue;                       // offenes Meer bleibt Meer
        let h = height(a, e, src[i]), c = cover(a, e, l0 === 2 && !ocean && lakeC(x, y) ? 0 : l0);
        if (ocean) { if (c === 2) c = 0; h = Math.max(h, sea + 14); }
        const rd = Math.abs(e - riverE(a)), rw = riverW(a);
        if ((fjord ? w > 0.5 : a * down < LK.a * down && a * up < (shut < 0 ? endAt(up) - 18 : peak.a * up - peak.ra * 0.86)) && rd < rw) { c = 2; if (fjord) h = sea; } else if (fjord && rd < rw + 7) h = mix(sea + 6, h, sm(rw, rw + 7, rd));
        for (const L of lakes) if (Math.abs(a - L.a) < L.ra * 1.9 && Math.abs(e - L.e) < L.re * 2.1) { const q = lakeQ(L, a, e), lakeH = L.h; if (q < 1) { h = lakeH; c = 2; lakeId[i] = L.mid ? 3 : 1; } else if (q < 1.7) { if (!(c === 2 && rd < rw)) { h = Math.max(lakeH + 4, mix(lakeH + 4, h, sm(1, 1.7, q))); if (c === 2) c = 0; } else h = Math.max(h, lakeH + 1); } }
        O.heightmap[i] = h; O.landcover[i] = c;
    }
    /** Weg ins Gelände schneiden: Punkte { a, e, h } im Abstand von höchstens einer Einheit; bis `r0` eben, bis `r1` auslaufend. */
    const carve = (pts, r0, r1, water) => {
        const near = new Map(); for (const p of pts) { const [x, z] = toXZ(p.a, p.e), gx = x + mid, gy = z + mid, R = p.r1 || r1; for (let y = Math.ceil(gy - R); y <= gy + R; y++) for (let q = Math.ceil(gx - R); q <= gx + R; q++) if (q > 0 && y > 0 && q < OG - 1 && y < OG - 1) { const d = Math.hypot(q - gx, y - gy), i = y * OG + q, o = near.get(i); if (d < R && (!o || d < o.d)) near.set(i, { d, h: p.h, w: p.w }); } }
        for (const [i, q] of near) { if (water && lakeId[i]) continue; O.heightmap[i] = mix(O.heightmap[i], q.h, 1 - sm(r0, r1, q.d)); if (water && q.d < q.w) O.landcover[i] = 2; else if (!water && O.landcover[i] !== 2) O.landcover[i] = 0; }
    };
    const hOf = (a, e) => { const [x, z] = toXZ(a, e); return O.heightmap[Math.round(cl(z + mid)) * OG + Math.round(cl(x + mid))]; };
    // Wildbach: vom Bergsee am Hang gegenüber hinunter in den Fluss, nirgends bergauf
    let tarn = null;
    if (!fjord) {
        const a0 = shut < 0 ? up * (endAt(up) - 20) : peak.a - up * peak.ra * 0.88, e0 = riverE(a0), pts = [], N = 78; for (let i = 0; i <= N; i++) { const t = i / N; pts.push({ a: a0 + up * (t * (shut < 0 ? 40 : 14) - 9 * Math.sin(t * 3.14)) + Math.sin(i * 0.21) * 3.2 * sm(0, 0.15, t), e: e0 + (shut < 0 ? 62 : 66) * Math.pow(t, 1.25) + Math.sin(i * 0.33 + 1) * 2 * sm(0, 0.15, t), w: mix(riverW(a0), 1.25, sm(0, 0.35, t)) }); }
        const f = []; for (let i = 1; i < pts.length; i++) for (let j = 0; j < 2; j++) f.push({ a: mix(pts[i - 1].a, pts[i].a, j / 2), e: mix(pts[i - 1].e, pts[i].e, j / 2), w: pts[i].w });
        let y = -1e9; for (const q of f) { q.h = Math.max(y, hOf(q.a, q.e)); y = q.h; } y = 1e9; for (let i = f.length - 1; i >= 0; i--) { y = Math.min(y, hOf(f[i].a, f[i].e)); f[i].h = Math.min(f[i].h, y + 6); }
        for (let i = 1; i < f.length; i++) f[i].h = Math.max(f[i].h, f[i - 1].h);
        const top = f[f.length - 1]; tarn = { a: top.a + up * 4, e: top.e + 6, r: 8 };
        for (let y1 = -14; y1 <= 14; y1++) for (let x1 = -14; x1 <= 14; x1++) { const [x, z] = toXZ(tarn.a, tarn.e), q = Math.round(x + mid) + x1, w = Math.round(z + mid) + y1, d = Math.hypot(x1, y1) + Math.sin(Math.atan2(y1, x1) * 3) * 0.9; if (q < 1 || w < 1 || q > OG - 2 || w > OG - 2 || d > 14) continue; const i = w * OG + q; if (d < tarn.r) { O.heightmap[i] = top.h + 2; O.landcover[i] = 2; lakeId[i] = 2; } else { O.heightmap[i] = Math.max(top.h + 5, mix(top.h + 5, O.heightmap[i], sm(tarn.r, 14, d))); if (O.landcover[i] === 2) O.landcover[i] = 0; } }
        carve(f, 1.6, 4.5, true); tarn.path = f;
    }
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * G + x, j = (y + OFF) * OG + x + OFF; world.heightmap[i] = O.heightmap[j]; world.landcover[i] = O.landcover[j]; }
    // ----- Ferne (Formel): dieselbe Umformung hinter dem erzeugten Gebiet -----
    const far = world.far;
    if (far) {
        const raw = far.rawAt, forest = far.forestAt, ease = far.oceanEase, ae = (px, py) => toAE(px * F - half, py * F - half);
        world.far = { ...far,
            rawAt: (px, py) => { const [a, e] = ae(px, py), h = raw(px, py); if (e <= 3) return h; let v = ground(a, e, h * F); const pk = peakAt(a, e, v); if (pk > 0) v += pk; return (ocean && inFar(a, e) * inA(a, e) > 0.5 ? Math.max(v, sea + 14) : v) / F; },
            forestAt: (px, py, v, s) => { const [a, e] = ae(px, py); const rand = FAR + 18 + 14 * wisp(a, e); if (e > rand && inFar(a, e) > 0.5 && !(peakAt(a, e, 0) > 0)) { const c = natL(-a, -(e - FAR)); return c === 1 || c === 5 || c === 6 ? c : 0; } if (e > 24 && e <= rand && inA(a, e) > 0.5 && !(peakAt(a, e, 0) > 0)) return 0; return forest(px, py, v, s); },
            oceanEase: (px, py) => { const [a, e] = ae(px, py); return ease(px, py) * (e > 3 ? 1 - Math.max(inFar(a, e), e < FAR ? inA(a, e) : 0) : 1); } };
    }
    world.valley = {
        west, H0, half, FAR, INS, fjord, old, towns: towns.map(t => ({ a: t.a, e: t.e })), road, roadE, floorAt, riverE, riverW, farE, lo, toXZ, toAE, room, spurs, lake: LK, lakes, lakeQ, tarn, down, RA, END, shut,
        /** Liegt `a` im offenen Tal (nicht hinter dem Talende, nicht am Streitberg)? `m` = Abstand dazu. */
        open: (a, m = 0) => a > -END[0] + m && a < END[1] - m && !(peak && a * up > peak.a * up - peak.ra * 0.8 - m),
        /** Der Streitberg: { name, a, e, x, z, y (Welt) }; `peakIn` = gehört die Stelle zu seinem Grundstück? */
        peak: peak ? { name: peak.name, a: peak.a, e: peak.e, y: peak.y, up, ra: peak.ra } : null, peakIn: (a, e) => !!peak && peakD(a, e) < 0.8 && peakAt(a, e, 0) > 0,
        /** Hier führt die Talstraße durch den Berg. */
        tunnel: (a, e) => ((a > 0 ? 1 : 0) !== shut && Math.abs(a) > endAt(a) + 3 || spurs.some(s => Math.abs(a - s.a) < s.tl[a > s.a ? 1 : 0] + 0.4)) && Math.abs(e - roadE(a)) < 4,
        /** Am Talberg (kein Platz für Abzweigungen). */
        onHill: (a, e, m = 0) => spurs.some(s => Math.hypot((a - s.a) / (berg.ra * 0.95 + m), (e - 50) / (berg.re * 0.98 + m)) < 1),
        /** Gehört ein Punkt zur Seite des Rivalen? */
        his: (x, z) => { const [a, e] = toAE(x, z); return e > Math.max(FAR, farE(a)) + 10 && e < FAR + INS - 4 && Math.abs(a) < H0 + 20 && !(peak && peakD(a, e) < 1.04); },
        /** 0 = hier bleibt die Ferne, wie sie war · 1 = Tal oder andere Seite (dort keine aufgesetzten Bergketten) */
        mask: (x, z) => { const [a, e] = toAE(x, z); if (peak && peakD(a, e) < 1.2) return 1; return e <= 0 ? 0 : e < FAR ? inA(a, e) * sm(0, 20, e) : Math.max(inFar(a, e), inA(a) * (1 - sm(FAR, FAR + 40, e))); }
    };
    return world.valley;
}
