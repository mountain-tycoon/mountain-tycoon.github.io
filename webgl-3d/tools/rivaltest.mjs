// Prüft die Regeln des Rivalen ohne Spiel: spielt jedes Gebiet mit verschiedenen Spielweisen durch (Aufruf in webgl-3d/:
// node tools/rivaltest.mjs). Achtet auf fehlende Texte, ungültige Zahlen, jede Antwort jedes Zuges und die Balance.
import { createRival } from '../src/engine/rivalGame.js';
import { RIVAL_STORY, RIVAL_SITE } from '../src/constants/rival.js';
let bad = 0; const fail = (t) => { bad++; console.log('FEHLER', t); };
const seen = new Map();
const mk = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const okText = (t, w) => { if (typeof t !== 'string' || !t.trim() || /undefined|NaN|\[object/.test(t)) fail(`${w}: ${t}`); };
const ids = Object.keys(RIVAL_STORY);
const run = (id, idx, style, seed) => {
    const rnd = mk(seed), W = { money: 400000, rep: 0.2, mood: 70, broke: 0, t: 0 };
    const env = { money: () => W.money, pay: (n) => { if (!Number.isFinite(n)) fail('Betrag'); W.money += n; }, attract: () => Math.min(90, 18 + W.t / 22), reput: () => W.rep, addReput: (d) => { W.rep = Math.max(0, Math.min(1, W.rep + d)); },
        addMood: () => {}, addGroom: () => {}, laune: () => W.mood, breakLift: () => { W.broke++; return 'Talbahn 1'; }, running: () => true, canDuel: () => true, say: (tone, t) => okText(t, 'Funk ' + id), changed: () => {} };
    let g = createRival({ levelId: id, idx, last: idx === 10, env, rnd }), pays = W.money, duels = 0, asks = 0, fMin = 9, fMax = 0, first = 0;
    for (; W.t < 2400; W.t++) {
        g.tick(1, { day: Math.floor(W.t / 30) });
        const f = g.guestF(); fMin = Math.min(fMin, f); fMax = Math.max(fMax, f); if (!(f > 0.5 && f < 1.6)) fail('Zustrom ' + f);
        if (W.t === 900) { const d = JSON.parse(JSON.stringify(g.save())); const h = createRival({ levelId: id, idx, last: idx === 10, env, rnd }); h.load(d); if (!g.ask && Math.abs(h.state.pow - g.state.pow) > 1e-6) fail('Laden'); g = h; }
        const a = g.ask; if (!a) continue;
        if (a.left < a.secs - 5 && style !== 'faul') {
            if (!first) first = W.t; asks++; const v = g.view().ask; okText(v.title, 'Titel'); v.opts.forEach(o => okText(o.label, 'Antwort'));
            const i = style === 'zufall' ? Math.floor(rnd() * a.opts.length) : 0, r = g.answer(i), key = a.id + i; seen.set(key, 1);
            if (!r.ok) g.answer(a.opts.length - 1); else if (r.duel) { duels++; g.duelDone({ won: rnd() < (style === 'stark' ? 0.75 : 0.4), stake: r.duel.stake, gap: 1.2 }); } else okText(r.text, a.id + i);
        }
    }
    { const q = g.site(), w = g.view().site; if (!(q.n >= 0 && q.n <= RIVAL_SITE.length && q.prog >= 0 && q.prog < 1 && w.done.length === q.n)) fail('Gebiet ' + JSON.stringify(q)); }
    const v = g.view(); const st = g.state.gone; g.levelWon();
    return { id, style, erste: first, zuege: asks, duelle: duels, anteil: v.share, kraft: v.pow, gebaut: v.site.n, weg: st, geld: Math.round((W.money - pays) / 1000) + 'k', ruf: +W.rep.toFixed(2), pannen: W.broke, zustrom: fMin.toFixed(2) + '…' + fMax.toFixed(2) };
};
const rows = [];
ids.forEach((id, i) => { for (const st of ['stark', 'zufall', 'faul']) rows.push(run(id, i, st, 77 + i)); });
for (let k = 0; k < 60; k++) run(ids[k % 11], k % 11, 'zufall', 1000 + k * 13);
console.table(rows);
console.log('geprüfte Antworten:', seen.size); if (seen.size < 28) fail('nicht jede Antwort kam vor: ' + [...seen.keys()].join(' '));
console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
