import React, { useEffect, useMemo, useState } from 'react';
import { api } from './authClient';

// Verwaltung → „Aktivität“: wann wer online war, wie lange, und wie viel im Schnitt gespielt wird.
// Daten: /admin/activity (Anmeldeserver ab SERVER_V 3). Gezählt wird aktive Zeit (Seite sichtbar, Eingabe in den letzten
// drei Minuten). Die Spielzeit aus den Spielständen gibt es auch für die Zeit davor.
const ONLINE_MS = 6 * 60 * 1000;
const BAR = '#5b9bd5', BAR_HI = '#9cc7f0', INK = '#e8eef6', MUTED = 'rgba(190,214,240,0.6)', GRID = 'rgba(190,214,240,0.12)';
const dur = (s) => { s = Math.round(s || 0); if (s < 60) return s ? '< 1 Min' : '–'; const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} Std ${m} Min` : `${m} Min`; };
const short = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}` : `${m} min`; };
const ago = (t, now) => {
    if (!t) return 'noch nie gemessen';
    const d = now - t;
    if (d < ONLINE_MS) return 'jetzt online';
    if (d < 3600e3) return `vor ${Math.round(d / 60e3)} Min`;
    if (d < 86400e3) return `vor ${Math.round(d / 3600e3)} Std`;
    return new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
};
/** Tageskennungen (JJJJ-MM-TT) der letzten n Tage bis einschließlich `today`. */
const lastDays = (today, n) => {
    const [y, m, d] = today.split('-').map(Number), out = [];
    for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10));
    return out;
};
const dayLabel = (k) => `${k.slice(8, 10)}.${k.slice(5, 7)}.`;
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const weekday = (k) => WD[new Date(k + 'T12:00:00Z').getUTCDay()];

/** Säulen mit Hover-Hinweis. data: [{label, value, tip}] · fmt: Achsenbeschriftung */
const Bars = ({ data, height = 150, fmt, tickEvery = 1, label, steps }) => {
    const [hi, setHi] = useState(-1);
    const W = 640, padL = 44, padB = 22, padT = 8, H = height;
    const max = Math.max(1, ...data.map((d) => d.value));
    const step = steps ? (steps.find((x) => x >= max / 4) || steps[steps.length - 1]) : niceStep(max / 3), top = Math.ceil(max / step) * step;
    const bw = (W - padL) / data.length, y = (v) => padT + (H - padT - padB) * (1 - v / top);
    const ticks = []; for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
    return (
        <div className="ag-chart" onMouseLeave={() => setHi(-1)}>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {ticks.map((v) => (
                    <g key={v}>
                        <line x1={padL} x2={W} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth="1" />
                        <text x={padL - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{fmt(v)}</text>
                    </g>
                ))}
                {data.map((d, i) => {
                    const x = padL + i * bw + 1, w = Math.max(1, bw - 2), h = Math.max(0, y(0) - y(d.value));
                    return (
                        <g key={i} onMouseEnter={() => setHi(i)} onPointerDown={() => setHi(i)}>
                            <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} fill="transparent" />
                            {h > 0 && <path d={`M${x} ${y(0)} V${y(0) - h + Math.min(4, h)} q0 -${Math.min(4, h)} ${Math.min(4, w / 2)} -${Math.min(4, h)} H${x + w - Math.min(4, w / 2)} q${Math.min(4, w / 2)} 0 ${Math.min(4, w / 2)} ${Math.min(4, h)} V${y(0)} Z`} fill={i === hi ? BAR_HI : BAR} />}
                            {i % tickEvery === 0 && <text x={padL + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill={MUTED}>{d.label}</text>}
                        </g>
                    );
                })}
            </svg>
            <div className="ag-tip">{hi >= 0 ? data[hi].tip : '\u00a0'}</div>
        </div>
    );
};
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(Math.max(x, 1e-9))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

/** Kleine Säulen der letzten 14 Tage in der Zeile eines Spielers. */
const Spark = ({ days, keys }) => {
    const max = Math.max(1, ...keys.map((k) => days[k] || 0));
    return (
        <svg viewBox="0 0 84 22" width="84" height="22" aria-hidden="true">
            {keys.map((k, i) => { const h = ((days[k] || 0) / max) * 20; return <rect key={k} x={i * 6} y={22 - Math.max(h, 1)} width="4.5" height={Math.max(h, 1)} rx="1" fill={h ? BAR : GRID} />; })}
        </svg>
    );
};

const ActivityView = () => {
    const [data, setData] = useState(null), [err, setErr] = useState(''), [tick, setTick] = useState(0), [open, setOpen] = useState(null);
    useEffect(() => {
        let alive = true;
        api.adminActivity().then((d) => { if (alive) { setData(d); setErr(''); } })
            .catch((ex) => { if (alive) setErr(ex.status === 404 ? 'old' : ex.message); });
        return () => { alive = false; };
    }, [tick]);

    const v = useMemo(() => {
        if (!data) return null;
        const now = data.now, d30 = lastDays(data.today, 30), d14 = d30.slice(-14), d7 = d30.slice(-7);
        const users = data.users.map((u) => {
            const sum = (ks) => ks.reduce((a, k) => a + (u.days[k] || 0), 0);
            const ses = (u.ses || []).filter((s) => s.sec >= 30);
            const playedAll = Object.values(u.played || {}).reduce((a, b) => a + b, 0);
            return { ...u, today: u.days[data.today] || 0, w7: sum(d7), m30: sum(d30), online: now - (u.last || 0) < ONLINE_MS, avgSes: ses.length ? ses.reduce((a, s) => a + s.sec, 0) / ses.length : 0, nSes: ses.length, playedAll };
        }).sort((a, b) => (b.online - a.online) || ((b.last || 0) - (a.last || 0)) || (b.playedAll - a.playedAll));
        const perDay = d30.map((k) => { const who = users.filter((u) => (u.days[k] || 0) >= 30); return { k, sec: users.reduce((a, u) => a + (u.days[k] || 0), 0), n: who.length }; });
        const activeDays = perDay.reduce((a, d) => a + d.n, 0), total30 = perDay.reduce((a, d) => a + d.sec, 0);
        const hours = Array(24).fill(0); users.forEach((u) => (u.hours || []).forEach((s, h) => { hours[h] += s; }));
        const hSum = hours.reduce((a, b) => a + b, 0) || 1;
        const allSes = users.flatMap((u) => (u.ses || []).filter((s) => s.sec >= 30));
        return {
            now, users, perDay, hours, hSum,
            online: users.filter((u) => u.online).length,
            today: perDay[29].n, week: users.filter((u) => u.w7 >= 30).length,
            perPlayerDay: activeDays ? total30 / activeDays : 0,
            perDayAll: total30 / 30,
            avgSes: allSes.length ? allSes.reduce((a, s) => a + s.sec, 0) / allSes.length : 0,
            d14, measured: users.some((u) => u.total > 0),
        };
    }, [data]);

    if (err === 'old') return <div className="ag-empty">Der Anmeldeserver ist noch auf dem alten Stand – nach dem Veröffentlichen des Workers (`npx wrangler deploy`) erscheint hier die Spielzeit.</div>;
    return (
        <>
            <div className="ag-dialog-tools">
                <span>{v ? `${v.users.length} Spieler mit Daten · aktive Zeit = Seite offen und in den letzten 3 Min bedient` : err || 'Lädt …'}</span>
                <button type="button" className="ag-btn" onClick={() => setTick((t) => t + 1)}>Aktualisieren</button>
            </div>
            {err && <div className="ag-msg" role="alert"><span className="err">{err}</span></div>}
            {v && (
                <>
                    <div className="ag-kpis">
                        <div><b>{v.online}</b><span>jetzt online</span></div>
                        <div><b>{v.today}</b><span>Spieler heute</span></div>
                        <div><b>{v.week}</b><span>in 7 Tagen</span></div>
                        <div><b>{short(v.perPlayerDay)}</b><span>Ø je Spieler und Spieltag</span></div>
                        <div><b>{short(v.avgSes)}</b><span>Ø Sitzung</span></div>
                    </div>
                    {!v.measured && <div className="ag-note">Die Zeitmessung läuft erst seit dem neuen Stand – Grafiken füllen sich mit den nächsten Sitzungen. Unten steht schon die Spielzeit aus den Spielständen.</div>}
                    <h3 className="ag-h3">Spielzeit je Tag · letzte 30 Tage <span>(Ø {short(v.perDayAll)} am Tag, alle zusammen)</span></h3>
                    <Bars label="Spielzeit je Tag" data={v.perDay.map((d) => ({ label: dayLabel(d.k), value: d.sec / 60, tip: `${weekday(d.k)} ${dayLabel(d.k)} · ${dur(d.sec)} gesamt · ${d.n} Spieler${d.n ? ' · Ø ' + dur(d.sec / d.n) + ' je Spieler' : ''}` }))}
                        fmt={(m) => (m >= 60 ? `${Math.round(m / 6) / 10} Std`.replace('.', ',') : `${Math.round(m)} Min`)} tickEvery={5} steps={[5, 10, 15, 30, 60, 120, 180, 240, 360, 480, 720, 1200]} />
                    <h3 className="ag-h3">Wann gespielt wird · Anteil je Uhrzeit</h3>
                    <Bars label="Spielzeit nach Uhrzeit" height={120} data={v.hours.map((s, h) => ({ label: String(h), value: (s / v.hSum) * 100, tip: `${h}–${h + 1} Uhr · ${Math.round((s / v.hSum) * 100)} % der Spielzeit · ${dur(s)} insgesamt` }))}
                        fmt={(p) => `${Math.round(p)} %`} tickEvery={3} />
                    <h3 className="ag-h3">Spieler</h3>
                    <div className="ag-rows">
                        {v.users.map((u, i) => (
                            <div key={i} className="ag-act" onClick={() => setOpen(open === i ? null : i)}>
                                <div className="ag-act-top">
                                    <span className={'ag-dot' + (u.online ? ' on' : '')} />
                                    <span className="ag-act-name">{u.name}{u.role === 'admin' ? ' (Admin)' : ''}</span>
                                    <Spark days={u.days} keys={v.d14} />
                                </div>
                                <div className="ag-act-meta">
                                    {ago(u.last, v.now)} · heute {dur(u.today)} · 7 Tage {dur(u.w7)} · gesamt {dur(u.total)}
                                    {u.nSes ? ` · Ø Sitzung ${dur(u.avgSes)}` : ''}{u.playedAll ? ` · in Spielständen ${dur(u.playedAll)}` : ''}
                                </div>
                                {open === i && (
                                    <div className="ag-act-more">
                                        {(u.ses || []).slice().reverse().map((s, j) => (
                                            <div key={j}>{new Date(s.from).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}–{new Date(s.to).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · {dur(s.sec)}{s.where ? ' · ' + Object.entries(s.where).sort((a, b) => b[1] - a[1]).map(([w]) => (w === 'menu' ? 'Menü' : w)).join(', ') : ''}</div>
                                        ))}
                                        {Object.keys(u.played || {}).length > 0 && <div className="ag-act-lv">Spielzeit je Level (Spielstand): {Object.entries(u.played).sort((a, b) => b[1] - a[1]).map(([k, s]) => `${k} ${dur(s)}`).join(' · ')}</div>}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </>
    );
};

export default ActivityView;
