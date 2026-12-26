// Prüft die Regeln des Rivalen ohne Spiel: spielt jedes Gebiet mit verschiedenen Spielweisen durch (Aufruf in webgl-3d/:
// node tools/rivaltest.mjs). Achtet auf fehlende Texte, ungültige Zahlen, jede Antwort jedes Zuges und die Balance.
import { createRival } from '../src/engine/rivalGame.js';
import { RIVAL_STORY, RIVAL_SITE } from '../src/constants/rival.js';
let bad = 0; const fail = (t) => { bad++; console.log('FEHLER', t); };
const seen = new Map();
const mk = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const okText = (t, w) => { if (typeof t !== 'string' || !t.trim() || /undefined|NaN|\[object/.test(t)) fail(`${w}: ${t}`); };
const ids = Object.keys(RIVAL_STORY), PEAKS = ['frankreich', 'italien', 'kanada', 'anden'];      // Gebiete mit umkämpftem Gipfel
const run = (id, idx, style, seed) => {
    let news = 0, hubs = 1, bought = 0; const owned = [];
    const rnd = mk(seed), W = { money: 400000, rep: 0.2, mood: 70, broke: 0, t: 0 };
    const env = { money: () => W.money, pay: (n) => { if (!Number.isFinite(n)) fail('Betrag'); W.money += n; }, attract: () => Math.min(90, 18 + W.t / 22), reput: () => W.rep, addReput: (d) => { W.rep = Math.max(0, Math.min(1, W.rep + d)); },
        addMood: () => {}, addGroom: () => {}, laune: () => W.mood, breakLift: () => { W.broke++; return 'Talbahn 1'; }, running: () => true, canDuel: () => true, say: (tone, t) => okText(t, 'Funk ' + id), changed: () => {}, news: (tone, t) => { news++; okText(t, 'Ort ' + id); },
peak: () => (PEAKS.includes(id) ? { name: 'Monte Prova', price: 300000 * (1 + 0.25 * g.state.pkN), can: W.t % 7 > 1, free: W.t % 5 > 0 } : null), peakTo: (to, gain = 0) => { if (gain) { if (!(gain > 0)) fail('Erlös ' + gain); W.money += gain; } const n = g.state.pkN; g.peakIs(to, 'Monte Prova'); if (g.state.pk !== to || g.state.pkN !== n + 1) fail('Gipfel ' + to); },
        hub: () => true, openHub: (n) => { hubs = n + 1; }, townLand: (i) => (owned[i] ? null : { price: 60000, can: true }), buyTown: (i) => { bought++; owned[i] = 1; g.tal.owned(i); }, hisTown: (i) => { owned[i] = -1; g.tal.towns[i].own = -1; g.state.land9.push(i); } };
    const towns = [0, 1, 2, 3, 4].map(k => ({ name: 'Ort' + k, big: 1 + k % 3, x: k, z: 0, v0: k ? 0 : 34, dMe: 120 + k * 60, dHis: 330 - k * 45 }));
    const near = () => g.tal.near(t => Math.max(40, 330 - t.x * 45 - hubs * 45));
    let g = createRival({ levelId: id, idx, last: idx === 10, env, rnd }), pays = W.money, duels = 0, asks = 0, fMin = 9, fMax = 0, first = 0;
    g.tal.set(towns);
    for (; W.t < 3000; W.t++) {
        if (W.t % 60 === 0) near();
        if (style === 'stark' && W.t % 200 === 0) { const q = g.tal.view().filter(t => t.side < 1).sort((a, b) => b.v - a.v)[0]; if (q) { g.townAct(q.i, 'fest'); if (!q.bus) g.townAct(q.i, 'bus'); } }
        g.tick(1, { day: Math.floor(W.t / 30) });
        const f = g.guestF(); fMin = Math.min(fMin, f); fMax = Math.max(fMax, f); if (!(f > 0.5 && f < 1.6)) fail('Zustrom ' + f);
        if (W.t === 900) { const d = JSON.parse(JSON.stringify(g.save())); const h = createRival({ levelId: id, idx, last: idx === 10, env, rnd }); h.load(d); h.tal.set(towns, h.state.tal); if (h.tal.view().some((t, k) => { const q = g.tal.view()[k]; return Math.abs(t.v - q.v) > 1 || t.side !== q.side || t.bus !== q.bus || t.card !== q.card; })) fail('Orte laden'); if (!g.ask && Math.abs(h.state.pow - g.state.pow) > 1e-6) fail('Laden'); g = h; }
        const a = g.ask; if (!a) continue;
        if (a.left < a.secs - 5 && style !== 'faul') {
            if (!first) first = W.t; asks++; const v = g.view().ask; okText(v.title, 'Titel'); v.opts.forEach(o => okText(o.label, 'Antwort'));
            const i = style === 'zufall' ? Math.floor(rnd() * a.opts.length) : 0, r = g.answer(i), key = a.id + i; seen.set(key, 1);
            if (!r.ok) g.answer(a.opts.length - 1); else if (r.duel) { duels++; g.duelDone({ won: rnd() < (style === 'stark' ? 0.75 : 0.4), stake: r.duel.stake, gap: 1.2 }); } else okText(r.text, a.id + i);
        }
    }
    { const q = g.site(), w = g.view().site; if (!(q.n >= 0 && q.n <= RIVAL_SITE.length && q.prog >= 0 && q.prog < 1 && w.done.length === q.n)) fail('Gebiet ' + JSON.stringify(q)); }
    const v = g.view(); const st = g.state.gone; g.levelWon();
    return { id, style, erste: first, zuege: asks, duelle: duels, anteil: v.share, kraft: v.pow, gebaut: v.site.n, orte: g.tal.view().map(t => (t.side > 0 ? '+' : t.side < 0 ? '-' : 'o')).join(''), meldungen: news, gekauft: bought, standorte: g.state.hub, gipfel: PEAKS.includes(id) ? g.state.pk + '/' + g.state.pkN : '', weg: st, geld: Math.round((W.money - pays) / 1000) + 'k', ruf: +W.rep.toFixed(2), pannen: W.broke, zustrom: fMin.toFixed(2) + '…' + fMax.toFixed(2) };
};
const rows = [];
ids.forEach((id, i) => { for (const st of ['stark', 'zufall', 'faul']) rows.push(run(id, i + 1, st, 77 + i)); });
for (let k = 0; k < 60; k++) run(ids[k % ids.length], k % ids.length + 1, 'zufall', 1000 + k * 13);
console.table(rows);
console.log('geprüfte Antworten:', seen.size); for (const k of ['gipfel0', 'gipfel1', 'gipfel2', 'gipfelAb0', 'gipfelAb1', 'gipfelAb2']) if (!seen.has(k)) fail('Antwort fehlt: ' + k);
if (seen.size < 34) fail('nicht jede Antwort kam vor: ' + [...seen.keys()].join(' '));
console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
