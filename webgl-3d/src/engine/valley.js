// Die Ortschaften im Tal zwischen deinem Gebiet und dem des Rivalen: jeder Ort neigt mehr oder weniger zu dir oder zu ihm (`v`:
// −100 … +100). Wer nah dran ist und viel bietet, zieht von selbst; dazu kommen Skibus, Gästekarte und Dorffest. Ab `WIN`
// schließt sich ein Ort an (Fahne, Ballon), unter `KEEP` springt er wieder ab. Wem der Grund eines Ortes gehört (`own`: 1 dir, −1 ihm), der
// zieht dauerhaft stärker. Reine Regeln, geprüft von `tools/rivaltest.mjs`.
// Jeder Ort hat einen Charakter (`TOWN_KINDS`) und damit einen Wunsch: erfüllst du ihn (`env.fit`), zieht es die Leute stärker zu
// dir. Wie viele wirklich fahren, schwankt mit der Nachfrage (`dem`: Wochenende, Fest); `go` ist der Anteil, der zu dir fährt.
import { TOWN_KINDS } from '../constants/rival.js';
const WIN = 45, KEEP = 22, FEST_DAYS = 6, FEST_UP = 24;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** @param o.E  Beträge des Gebiets · o.news(ton, text, ort) · o.changed() · o.pay(±n) · o.money() */
export function createValley({ E, env, onAll }) {
    const T = [];                     // { name, big 1…3, x, z, dMe, dHis, v, side, bus, card, fest }
    const cost = { bus: () => E(14000), fest: () => E(9000), run: () => E(700) };
    const sum = (side) => T.reduce((n, t) => n + (t.side === side ? t.big : 0), 0);
    const settle = (t) => {
        const was = t.side;
        if (t.side !== 1 && t.v >= WIN) t.side = 1; else if (t.side !== -1 && t.v <= -WIN) t.side = -1;
        else if (t.side === 1 && t.v < KEEP || t.side === -1 && t.v > -KEEP) t.side = 0;
        if (t.side === was) return;
        if (t.side === 1) env.news('good', `${t.name} gehört jetzt zu dir! Die Gäste von dort fahren bei uns, und der Ort zahlt Kurtaxe.`, t);
        else if (t.side === -1) env.news('warn', `${t.name} hat sich Protzmann angeschlossen. Über dem Ort hängt ein goldener Ballon.`, t);
        else env.news(was === 1 ? 'warn' : 'tip', was === 1 ? `${t.name} wackelt: Der Ort will sich nicht mehr festlegen. Ein Dorffest oder ein Skibus könnte helfen.` : `${t.name} hat die goldenen Fahnen eingeholt. Der Ort ist wieder offen!`, t);
        env.changed();
        if (T.length > 2 && T.every(q => q.side === t.side) && t.side) onAll(t.side);
    };
    const go = (t) => 1 / (1 + Math.exp(-t.v / 26));
    let day = 0;
    const dem = (t) => t.big * (0.85 + 0.3 * Math.abs(Math.sin((day + 1) * 1.7 + t.x))) * (day % 7 >= 5 ? 1.4 : 1) * (t.fest > 0 ? 1.25 : 1);
    /** Anteil aller Skifahrer im Tal, die zu dir fahren (0 … 1). */
    const flow = () => { let a = 0, b = 0; for (const t of T) { const d = dem(t); a += d * go(t); b += d; } return b ? a / b : 0.5; };
    const fit = (t) => clamp((env.fit && t.kind ? env.fit(TOWN_KINDS[t.kind].want) : null) ?? 0.5, 0, 1);
    const push = (t, d) => { t.v = clamp(t.v + d, -100, 100); settle(t); };
    return {
        towns: T,
        /** Orte aus der Szene (einmal je Sitzung); `keep` = Stand aus dem Speicher, zugeordnet über den Namen. */
        set(list, keep = []) {
            T.length = 0;
            for (const q of list) {
                const k = keep.find(e => e && e.name === q.name) || {}, n = (a, b) => (Number.isFinite(a) ? a : b);
                T.push({ ...q, v: clamp(n(k.v, q.v0 || 0), -100, 100), side: [1, -1].includes(k.side) ? k.side : 0, bus: k.bus ? 1 : 0, card: k.card ? 1 : 0, fest: Math.max(0, n(k.fest, 0)), own: 0 });
            }
            for (const t of T) if (!t.side && Math.abs(t.v) >= WIN) t.side = Math.sign(t.v);
        },
        /** Er rückt heran: neue Entfernung zu seinen Standorten. */
        near(fn) { for (const t of T) t.dHis = fn(t); },
        /** Wohin ein Ort von selbst neigt (−100 … 100). */
        lean(t, { attract, reput, pow, gone }) {
            const me = (24 + attract * 0.55 + reput * 26) * Math.exp(-t.dMe / 520), his = gone ? 0 : (12 + pow * 1.1) * Math.exp(-t.dHis / 260);
            return clamp(clamp(175 * (me - his) / (me + his + 1), -62, 62) + (t.bus ? 30 : 0) + (t.card ? 20 : 0) + (gone && t.own < 0 ? 0 : (t.own || 0) * 28) + (gone ? 0 : (fit(t) - 0.45) * 60), -100, 100);
        },
        days(dd, now, d = 0) {
            day = d;
            if (!T.length) return;
            for (const t of T) { t.fest = Math.max(0, t.fest - dd); push(t, (this.lean(t, now) - t.v) * (1 - Math.exp(-0.075 * dd))); }
            // er wirbt von selbst: jeden Tag um den Ort, der am ehesten zu haben ist
            if (!now.gone && now.pow > 16) { const c = T.filter(t => t.side !== -1).sort((a, b) => a.v + a.dHis * 0.12 - b.v - b.dHis * 0.12)[0]; if (c) push(c, -dd * (1 + now.pow * 0.035)); }
            const bus = T.filter(t => t.bus).length * cost.run(), tax = sum(1) * E(1500);
            if (tax - bus) env.pay(Math.round((tax - bus) * Math.min(dd, 5)));
        },
        push,
        /** Der Spieler hat den Grund des Ortes gekauft: wirkt sofort und dann dauerhaft (`own`). */
        owned(i) { const t = T[i]; if (!t) return; t.own = 1; push(t, 22); env.changed(); },
        /** Eine Maßnahme des Spielers: 'bus' (an/aus), 'card' (an/aus), 'fest'. */
        act(i, k) {
            const t = T[i]; if (!t) return { ok: false };
            if (k === 'card') { t.card = t.card ? 0 : 1; if (t.card) push(t, 6); env.changed(); return { ok: true, why: t.card ? `Gästekarte für ${t.name}: Wer dort schläft, fährt billiger.` : `Gästekarte in ${t.name} beendet.` }; }
            if (k === 'bus' && t.bus) { t.bus = 0; env.changed(); return { ok: true, why: `Der Skibus nach ${t.name} fährt nicht mehr.` }; }
            const c = k === 'bus' ? cost.bus() : k === 'fest' ? cost.fest() : 0; if (!c) return { ok: false };
            if (k === 'fest' && t.fest > 0) return { ok: false, why: `In ${t.name} schlafen sie noch vom letzten Fest aus.` };
            if (env.money() < c) return { ok: false, why: 'Dafür reicht das Geld nicht' };
            env.pay(-c); if (k === 'bus') { t.bus = 1; push(t, 10); } else { t.fest = FEST_DAYS; push(t, FEST_UP); }
            env.changed(); return { ok: true, fest: k === 'fest', why: k === 'bus' ? `Der Skibus fährt ab sofort nach ${t.name}.` : `Dorffest in ${t.name}! Das ganze Tal tanzt.` };
        },
        sum, passF: () => 1 - 0.025 * T.filter(t => t.card).length,
        /** −1 (alles bei ihm) … 1 (alles bei dir), nach Zahl der Skifahrer. */
        balance: () => (T.length ? 2 * flow() - 1 : 0), flow, go: (i) => (T[i] ? go(T[i]) : 0.5),
        /** Der Ort, um den er sich als Nächstes bemüht: am liebsten einer, der noch schwankt oder nur knapp bei dir ist. */
        target(rnd) { const c = T.filter(t => t.side !== -1); if (!c.length) return null; return c.map(t => [t, Math.abs(t.v - 10) + t.dHis * 0.08 + rnd() * 30]).sort((a, b) => a[1] - b[1])[0][0]; },
        view: () => T.map((t, i) => ({ i, name: t.name, big: t.big, kind: t.kind || '', label: t.label || '', x: t.x, z: t.z, go: Math.round(go(t) * 100), fit: fit(t) > 0.62 ? 2 : fit(t) > 0.38 ? 1 : 0, v: Math.round(t.v), side: t.side, bus: !!t.bus, card: !!t.card, own: t.own || 0, fest: Math.ceil(t.fest) })),
        costs: () => ({ bus: cost.bus(), fest: cost.fest(), run: cost.run(), tax: E(1500) }),
        save: () => T.map(t => ({ name: t.name, v: Math.round(t.v * 10) / 10, side: t.side, bus: t.bus, card: t.card, fest: Math.round(t.fest * 10) / 10 }))
    };
}
