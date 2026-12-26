import React, { useEffect, useState } from 'react';
import { RIVAL, TOWN_KINDS } from '../constants/rival.js';

// Alles, was der Spieler vom Rivalen sieht: `RivalCard` (sein Zug mit deinen Antworten, danach die Folge), `RivalInfo` (Feld
// in der Insel: Gäste im Tal, Duelle, laufende Wirkungen, Herausfordern) und `DuelHud` (Startuhr, Rennverlauf, Ergebnis).
// Der Zustand kommt fertig aus `engine/rivalGame.js` (`view()`), hier wird nur gezeigt.
const GOLD = '#f7c81e', TXT = '#e8eef6';
const eur = (n) => n.toLocaleString('de-DE') + '\u00a0€';
const cap = { fontSize: 10, fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8' };
const icon = (face) => `${import.meta.env.BASE_URL || '/'}icons/rival_${face === 'angry' ? 'angry' : 'smug'}.png`;
const Face = ({ face, size = 56 }) => <img src={icon(face)} alt={RIVAL.name} width={size} height={size} draggable={false} style={{ flex: 'none', borderRadius: size * 0.22, objectFit: 'cover', display: 'block' }} />;
const panel = { background: '#0d1118', color: TXT, borderRadius: 20, boxShadow: '0 14px 44px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.1)', boxSizing: 'border-box', textAlign: 'left' };
const CSS = `.rv-opt{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:48px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.05);color:${TXT};text-align:left;cursor:pointer;font:inherit}
.rv-opt:hover:not(:disabled){background:rgba(255,255,255,0.12)}.rv-opt:disabled{opacity:.42;cursor:not-allowed}.rv-opt.go{background:${GOLD};color:#111;border-color:${GOLD}}.rv-opt.go:hover{background:#ffd84a}
@keyframes rvIn{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}.rv-in{animation:rvIn .28s ease-out}@media (prefers-reduced-motion:reduce){.rv-in{animation:none}}`;

/** Sein Zug: Frage mit Antworten; nach der Antwort kurz die Folge. */
export function RivalCard({ rival, compact, bottom, hidden, busy, onOpen, onAnswer }) {
    const ask = rival?.ask, out = rival?.out;
    const [gone, setGone] = useState(out ? out.n : 0);       // zuletzt weggeräumtes Ergebnis (beim Laden schon gesehen)
    const [small, setSmall] = useState('');
    const show = out && out.n > gone && !ask;
    const n = out ? out.n : 0;
    useEffect(() => { if (!show) return undefined; const id = setTimeout(() => setGone(n), 9000); return () => clearTimeout(id); }, [show, n]);
    if (hidden || (!ask && !show)) return null;
    if (busy && !ask) return null;
    const pos = { position: 'fixed', zIndex: 15, left: 0, right: 0, bottom: busy ? `calc(${typeof bottom === 'number' ? bottom + 'px' : bottom} + 64px)` : bottom, display: 'flex', justifyContent: 'center', padding: '0 10px', boxSizing: 'border-box', pointerEvents: 'none' };
    if (ask && (busy || small === ask.id)) return (            // beim Bauen nur als kleine Pille, damit sie nicht im Weg steht
        <div style={pos}><style>{CSS}</style>
            <button className="rv-in" onClick={() => { setSmall(''); if (busy) onOpen(); }} style={{ ...panel, pointerEvents: 'auto', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 16px 6px 6px', borderRadius: 999, font: 'inherit' }}>
                <Face size={38} /><span style={{ fontSize: 13, fontWeight: 700 }}>{RIVAL.short} wartet auf deine Antwort</span><span style={{ color: GOLD, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{ask.left} s</span>
            </button>
        </div>
    );
    return (
        <div style={pos}><style>{CSS}</style>
            <div key={ask ? 'a' + ask.id : 'o' + n} className="rv-in" role="dialog" aria-label={ask ? ask.title : out.title} style={{ ...panel, pointerEvents: 'auto', width: 'min(520px, 100%)', maxHeight: '72vh', overflowY: 'auto', padding: compact ? 12 : 16 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <Face face={ask ? (ask.kind === 'duel' ? 'angry' : 'smug') : 'angry'} size={compact ? 60 : 76} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={cap}>{ask ? (compact ? RIVAL.name : `${RIVAL.name} · ${RIVAL.firm}`) : out.late ? 'Zu lange gezögert' : `Deine Antwort: ${out.pick}`}</div>
                        <div style={{ fontSize: compact ? 16 : 18, fontWeight: 800, lineHeight: 1.25, margin: '2px 0 4px' }}>{ask ? ask.title : out.title}</div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.45, color: '#c8ced8' }}>{ask ? `„${ask.text}“` : out.text}</div>
                    </div>
                    <button onClick={() => (ask ? setSmall(ask.id) : setGone(n))} title={ask ? 'Später antworten' : 'Schließen'} style={{ flex: 'none', width: 34, height: 34, margin: '-4px -4px 0 0', borderRadius: 999, border: 'none', background: 'rgba(255,255,255,0.1)', color: TXT, fontSize: 16, cursor: 'pointer' }}>{ask ? '–' : '×'}</button>
                </div>
                {ask && (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 10px' }}>
                            <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><div style={{ width: `${ask.left / ask.secs * 100}%`, height: '100%', background: ask.left < 15 ? '#f87171' : GOLD, transition: 'width 1s linear' }} /></div>
                            <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#9aa0a8' }}>{ask.left} s</span>
                        </div>
                        <div style={{ display: 'grid', gap: 7 }}>
                            {ask.opts.map((o, i) => (
                                <button key={i} className={'rv-opt' + (ask.kind === 'duel' && i === 0 ? ' go' : '')} disabled={o.no} onClick={() => onAnswer(i)}>
                                    <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{o.label}</span>{(o.sub || o.no) && <span style={{ display: 'block', fontSize: 12, opacity: 0.72, lineHeight: 1.3 }}>{o.no ? 'dafür reicht das Geld nicht' : o.sub}</span>}</span>
                                    {o.cost > 0 && <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', color: '#fca5a5' }}>− {eur(o.cost)}</span>}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

const HALT = { 1: ['hält zu dir', '#7dd3fc'], 0: ['noch offen', '#c8ced8'], [-1]: ['hält zu Protzmann', GOLD] };
const FIT = [['fehlt ihnen bei dir', '#fca5a5'], ['bietest du ordentlich', '#c8ced8'], ['bietest du ausgezeichnet', '#86efac']];
/** Talkarte: unten dein Gebiet mit den Einfahrten, in der Mitte Talstraße und Orte (Farbe = zu wem sie halten), oben sein Berg. Antippen öffnet den Ort. */
function ValleyMap({ valley: v, list, open, onPick, hub, peak }) {
    const R = (p) => (v.west ? [-p[1], p[0]] : [p[0], p[1]]), H = v.home, w = H * 2 + (v.peak ? 260 : 70), y0 = -H - v.far - H * 0.62, y1 = -H + 105, u = Math.max(w / 300, (y1 - y0) / 205);      // immer so gedreht, dass das Tal quer liegt
    const line = v.roads.map(r => 'M' + r.map(p => R(p).join(' ')).join('L')).join('');
    return (
        <svg viewBox={`${-w / 2} ${y0} ${w} ${y1 - y0}`} style={{ display: 'block', width: '100%', maxHeight: 'min(215px, 28vh)', marginTop: 9, borderRadius: 12, background: 'rgba(255,255,255,0.05)' }} role="group" aria-label="Karte des Tals">
            <rect x={-H} y={-H} width={H * 2} height={H * 2} rx={10 * u} fill="rgba(125,211,252,0.13)" stroke="#7dd3fc" strokeWidth={1.2 * u} />
            <rect x={-H} y={-H - v.far - H * 2} width={H * 2} height={H * 2} rx={10 * u} fill="rgba(212,175,55,0.13)" stroke={GOLD} strokeWidth={1.2 * u} />
            <text x={0} y={y1 - 9 * u} textAnchor="middle" fontSize={12 * u} fontWeight="700" fill="#7dd3fc">Dein Gebiet</text>
            <text x={0} y={y0 + 16 * u} textAnchor="middle" fontSize={12 * u} fontWeight="700" fill={GOLD}>{RIVAL.short}</text>
            {v.river && <g stroke="#3f7fb5" fill="#3f7fb5"><path d={'M' + v.river.l.map(p => R(p).join(' ')).join('L')} fill="none" strokeWidth={Math.max(v.river.w, 2 * u)} strokeLinejoin="round" />{v.river.lakes.map((q, i) => { const [x, y] = R(q); return <ellipse key={i} cx={x} cy={y} rx={q[2]} ry={q[3]} stroke="none" />; })}</g>}
            <path d={line} fill="none" stroke="#8d97a6" strokeWidth={2.4 * u} strokeLinecap="round" strokeLinejoin="round" />
            {v.gates.map(([a, b], i) => { const p = R(a), q = b ? R(b) : [p[0], p[1] + 34]; return <g key={i} stroke="#8d97a6" strokeWidth={2.4 * u} fill="#0d1118"><path d={`M${p.join(' ')}L${q.join(' ')}`} /><circle cx={q[0]} cy={q[1]} r={3.6 * u} strokeWidth={1.8 * u} /></g>; })}
            {v.peak && peak && (() => { const [x, y] = R(v.peak), c = HALT[peak.own][1]; return <g><path d={`M${x} ${y - 15 * u}l${13 * u} ${22 * u}h${-26 * u}z`} fill={c} stroke="#0d1118" strokeWidth={1.2 * u} /><text x={x} y={y + 19 * u} textAnchor="middle" fontSize={9.5 * u} fontWeight="700" fill={c}>{peak.name}</text></g>; })()}
            {v.hubs.map((h, i) => { const [x, y] = R(h); return <path key={i} d={`M${x} ${y - 8 * u}l${7 * u} ${13 * u}h${-14 * u}z`} fill={i < hub ? GOLD : 'none'} stroke={i < hub ? '#0d1118' : GOLD} strokeWidth={u} />; })}
            {list.map(t => { const [x, y] = R([t.x, t.z]); return <g key={t.name} onClick={() => onPick(t.i)} style={{ cursor: 'pointer' }}><circle cx={x} cy={y} r={16 * u} fill="transparent" />{t.own !== 0 && <circle cx={x} cy={y} r={(6.6 + t.big) * u} fill="none" stroke={HALT[t.own][1]} strokeWidth={1.3 * u} />}<circle cx={x} cy={y} r={(3.6 + t.big) * u} fill={HALT[t.side][1]} stroke={open === t.i ? '#fff' : '#0d1118'} strokeWidth={(open === t.i ? 2 : 1.2) * u} /><text x={x} y={y + (t.i % 2 ? -11 : 18) * u} textAnchor="middle" fontSize={9.5 * u} fontWeight="600" fill={TXT}>{t.name}</text></g>; })}
        </svg>
    );
}
/** Die Orte im Tal: wer dort wohnt, wohin sie fahren und was du dort tun kannst. */
function Towns({ list, cost, onTown, money, flow, valley, land, hub, peak }) {
    const [open, setOpen] = useState(-1);
    const row = (label, sub, price, off, on, go) => (
        <button className="rv-opt" disabled={off} onClick={go} style={{ minHeight: 42, padding: '6px 12px', ...(on ? { borderColor: '#7dd3fc', background: 'rgba(125,211,252,0.14)' } : {}) }}>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{label}</span><span style={{ display: 'block', fontSize: 11.5, opacity: 0.7, lineHeight: 1.3, whiteSpace: 'normal' }}>{sub}</span></span>
            {price > 0 && <span style={{ fontSize: 12.5, fontWeight: 700, color: '#fca5a5', whiteSpace: 'nowrap' }}>− {eur(price)}</span>}
        </button>
    );
    const mine = list.filter(t => t.side > 0).length, his = list.filter(t => t.side < 0).length;
    return (
        <>
            {valley && <ValleyMap valley={valley} hub={hub} peak={peak} list={list} open={open} onPick={(i) => setOpen(open === i ? -1 : i)} />}
            <div style={{ fontSize: 12.5, lineHeight: 1.4, opacity: 0.75, textAlign: 'left', margin: '10px 0 6px', whiteSpace: 'normal' }}>{flow} % der Skifahrer aus dem Tal fahren zu dir. {mine} {mine === 1 ? 'Ort hält' : 'Orte halten'} fest zu dir, {his} zu ihm; deine zahlen Kurtaxe.</div>
            <div className="mt-noscrollbar" style={{ maxHeight: valley ? 'min(270px, 30vh)' : 'min(330px, 46vh)', overflowY: 'auto', touchAction: 'pan-y' }}>
                {list.map((t) => { const [txt, col] = HALT[t.side]; return (
                    <div key={t.name} style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                        <button onClick={() => setOpen(open === t.i ? -1 : t.i)} aria-expanded={open === t.i} style={{ all: 'unset', display: 'block', width: '100%', boxSizing: 'border-box', padding: '8px 2px', cursor: 'pointer', textAlign: 'left' }}>
                            <span style={{ display: 'flex', alignItems: 'baseline', fontSize: 13, fontWeight: 700 }}><span style={{ flex: 1, minWidth: 0 }}>{t.name}{t.kind && <span style={{ fontWeight: 500, opacity: 0.6, fontSize: 11.5 }}> · {t.label || TOWN_KINDS[t.kind].label}</span>}</span><span style={{ fontSize: 11.5, fontWeight: 600, color: col }}>{txt}</span><span style={{ width: 18, textAlign: 'right', opacity: 0.5 }}>{open === t.i ? '–' : '+'}</span></span>
                            <span style={{ display: 'block', height: 5, borderRadius: 3, background: GOLD, overflow: 'hidden', marginTop: 5 }}><span style={{ display: 'block', width: (t.v + 100) / 2 + '%', height: '100%', background: '#7dd3fc', borderRight: '2px solid #000', transition: 'width .5s' }} /></span>
                        </button>
                        {open === t.i && (
                            <div style={{ display: 'grid', gap: 6, paddingBottom: 9 }}>
                                {t.kind && <div style={{ fontSize: 12.5, lineHeight: 1.45, textAlign: 'left', whiteSpace: 'normal' }}><b>{t.go} %</b> fahren zu dir. Gesucht: <b>{TOWN_KINDS[t.kind].wish}</b>, <span style={{ color: FIT[t.fit][1] }}>{FIT[t.fit][0]}</span>.</div>}
                                {t.own !== 0 ? <div style={{ fontSize: 12.5, textAlign: 'left', color: HALT[t.own][1] }}>{t.own > 0 ? `Der Grund gehört dir: ${eur(land?.rent?.[t.p] || 0)} Pacht am Tag, und du darfst dort bauen.` : 'Der Grund gehört Protzmann.'}</div>
                                    : land && row('Grund kaufen', land.buyable[t.p] ? `bindet den Ort dauerhaft, ${eur(land.rent[t.p])} Pacht am Tag, Bauland im Tal` : 'grenzt noch nicht an deinen Grund', land.prices[t.p], !land.buyable[t.p] || money < land.prices[t.p], false, () => onTown(t.i, 'grund'))}
                                {row('Dorffest', t.fest > 0 ? `wieder in ${t.fest} ${t.fest === 1 ? 'Tag' : 'Tagen'}` : 'wirkt sofort, lässt aber nach', t.fest > 0 ? 0 : cost.fest, t.fest > 0 || money < cost.fest, false, () => onTown(t.i, 'fest'))}
                                {row(t.bus ? 'Skibus fährt' : 'Skibus einrichten', t.bus ? `kostet ${eur(cost.run)} am Tag, antippen zum Einstellen` : `zieht dauerhaft, dazu ${eur(cost.run)} am Tag`, t.bus ? 0 : cost.bus, !t.bus && money < cost.bus, t.bus, () => onTown(t.i, 'bus'))}
                                {row(t.card ? 'Gästekarte gilt' : 'Gästekarte ausgeben', t.card ? 'antippen zum Beenden' : 'zieht dauerhaft, dafür 2,5 % weniger Skipass-Einnahmen', 0, false, t.card, () => onTown(t.i, 'card'))}
                                <button className="mt-isl-btn" onClick={() => onTown(t.i, 'look')}>{t.name} ansehen</button>
                            </div>
                        )}
                    </div>
                ); })}
            </div>
        </>
    );
}

/** Feld in der Insel: Protzmann selbst und – zweiter Reiter – die umkämpften Orte. */
export function RivalInfo({ rival: r, onDuel, onLook, onTown, money, valley, land }) {
    const s = r.site, [tab, setTab] = useState('er'), tal = (r.tal || []).map((t) => ({ ...t, p: land ? land.v0 + t.i : 0 }));
    return (
        <>
            <style>{CSS}</style>
            <div style={{ display: 'flex', gap: 11, alignItems: 'center', textAlign: 'left' }}>
                <Face face={r.gone || r.share > 60 ? 'angry' : 'smug'} size={54} />
                <div style={{ minWidth: 0 }}><div style={{ fontSize: 14.5, fontWeight: 800 }}>{RIVAL.name}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{r.gone ? `${r.resort} ist geschlossen` : `${r.resort}, das Skigebiet gegenüber`}</div></div>
            </div>
            {tal.length > 0 && <div role="tablist" style={{ display: 'flex', gap: 4, marginTop: 11, padding: 3, borderRadius: 999, background: 'rgba(255,255,255,0.08)' }}>
                {[['er', RIVAL.short], ['orte', `Orte ${tal.filter(t => t.side > 0).length} : ${tal.filter(t => t.side < 0).length}`]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={{ flex: 1, height: 32, border: 'none', borderRadius: 999, cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 700, color: TXT, background: tab === k ? 'rgba(255,255,255,0.18)' : 'transparent' }}>{l}</button>)}
            </div>}
            {tab === 'orte' && tal.length > 0 ? <Towns list={tal} peak={r.peak} flow={r.flow} valley={valley} land={land} hub={r.hub} cost={r.talCost} onTown={onTown} money={money} /> : <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, margin: '12px 0 5px' }}><span>Du {r.share} %</span><span style={{ opacity: 0.55, fontWeight: 500 }}>Gäste im Tal</span><span style={{ color: GOLD }}>{RIVAL.short} {100 - r.share} %</span></div>
            <div style={{ height: 7, borderRadius: 4, background: GOLD, overflow: 'hidden' }}><div style={{ width: r.share + '%', height: '100%', background: '#7dd3fc', borderRight: '2px solid #000', transition: 'width .5s' }} /></div>
            <div style={{ display: 'flex', fontSize: 12.5, padding: '9px 0 2px' }}><span style={{ flex: 1, textAlign: 'left', opacity: 0.6 }}>Duelle hier{r.tw + r.tl > r.w + r.l ? ` · insgesamt ${r.tw} : ${r.tl}` : ''}</span><b style={{ fontVariantNumeric: 'tabular-nums' }}>{r.w} : {r.l}</b></div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 7, paddingTop: 7, fontSize: 12.5, textAlign: 'left' }}>
                <div style={{ display: 'flex' }}><span style={{ flex: 1, opacity: 0.6 }}>Sein Skigebiet</span><b>{s.n} Ausbauten · {r.hub} {r.hub === 1 ? 'Standort' : 'Standorte'}</b></div>
                {s.n > 0 && <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.7, padding: '2px 0' }}>Zuletzt: {s.done[s.n - 1]}</div>}
                {s.weak && !r.gone ? <div style={{ color: '#86efac', padding: '2px 0' }}>Ihm fehlt das Geld: Der Bau ruht.</div>
                    : s.wait && !r.gone ? <div style={{ padding: '2px 0' }}>Gerade ist Baupause.</div>
                    : s.next && <><div style={{ padding: '2px 0 4px' }}>Baut gerade: {s.next}</div><div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}><div style={{ width: s.prog + '%', height: '100%', background: GOLD, transition: 'width 1s linear' }} /></div></>}
            </div>
            {r.peak && <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 7, paddingTop: 7, fontSize: 12.5, textAlign: 'left' }}>
                <div style={{ display: 'flex', gap: 8 }}><span style={{ flex: 1, opacity: 0.6 }}>Höchster Gipfel</span><b>{r.peak.name}</b></div>
                <div style={{ color: r.peak.own > 0 ? '#86efac' : r.peak.own < 0 ? GOLD : TXT, padding: '2px 0' }}>{r.peak.own > 0 ? 'Gehört dir und zieht Gäste an.' : r.peak.own < 0 ? 'Gehört ihm und zieht Gäste von dir ab.' : 'Gehört noch niemandem.'}</div>
                <div style={{ display: 'flex', gap: 7, marginTop: 5 }}><button className="mt-isl-btn" onClick={() => onTown(-1, 'gipfelLook')} style={{ flex: 1 }}>Ansehen</button>
                    {r.peak.own < 1 && r.peak.can && <button className="mt-isl-btn" disabled={money < r.peak.price} onClick={() => onTown(-1, 'gipfel')} style={{ flex: 2, ...(money < r.peak.price ? { opacity: 0.5, cursor: 'default' } : {}) }}>{r.peak.own < 0 ? 'Abkaufen' : 'Kaufen'} · {eur(r.peak.price)}</button>}</div>
            </div>}
            {r.eff.map((e, i) => <div key={i} style={{ display: 'flex', fontSize: 12.5, padding: '2px 0', color: e.good ? '#86efac' : '#fca5a5' }}><span style={{ flex: 1, textAlign: 'left' }}>{e.txt}</span><span>noch {e.left} {e.left === 1 ? 'Tag' : 'Tage'}</span></div>)}
            {r.log.length > 0 && <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.7, textAlign: 'left', borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 7, paddingTop: 7 }}>{r.log[0]}</div>}
            <button className="mt-isl-btn" onClick={onLook} style={{ width: '100%', marginTop: 11 }}>Sein Gebiet ansehen</button>
            {!r.gone && <button className="mt-isl-btn" disabled={!r.can} onClick={onDuel} style={{ width: '100%', marginTop: 7, ...(r.can ? { background: GOLD, color: '#111' } : { opacity: 0.5, cursor: 'default' }) }}>
                {r.can ? `Duell fordern · ${eur(r.stake)}` : r.ask ? 'Erst seine Frage beantworten' : r.cool > 0 ? `Er verschnauft noch ${r.cool} s` : 'Dafür brauchst du eine längere Piste'}
            </button>}
            </>}
        </>
    );
}

/** Beim Duell: Startuhr, Stand auf der Strecke, Ergebnis. */
export function DuelHud({ duel: d, touch, compact, top, bottom, onAgain, onEnd, onHome }) {
    if (d.ph === 'count' || d.ph === 'ready') {
        const go = d.ph === 'ready';
        return (
            <div style={{ position: 'fixed', left: 0, right: 0, top: compact ? '22%' : '13%', zIndex: 26, pointerEvents: 'none', textAlign: 'center', color: TXT, textShadow: '0 2px 12px rgba(0,0,0,0.75)' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textAlign: 'left', maxWidth: 'min(420px, 90vw)', ...panel, padding: '7px 16px 7px 7px', textShadow: 'none' }}><Face size={46} /><span style={{ fontSize: 13.5, lineHeight: 1.35 }}>„{d.taunt}“</span></div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 8 }}>{go ? (touch ? 'Bild antippen und halten' : 'W halten') : 'Wer zuerst unten ist, gewinnt'}</div>
                <div key={go ? 'go' : d.n} style={{ fontSize: compact ? 84 : 104, fontWeight: 900, lineHeight: 1.1, color: go ? '#86efac' : GOLD, fontVariantNumeric: 'tabular-nums' }}>{go ? 'LOS!' : d.n || '·'}</div>
            </div>
        );
    }
    if (d.ph === 'run' || d.ph === 'brake') {
        const lead = d.gap >= 0, mark = (f, col, up) => <i style={{ position: 'absolute', left: `calc(${f * 100}% - 7px)`, top: up ? -9 : 3, width: 14, height: 14, borderRadius: 7, background: col, boxShadow: '0 0 0 2px #0d1118', transition: 'left .15s linear' }} />;
        return (
            <div style={{ position: 'fixed', left: 0, right: 0, top, zIndex: 14, display: 'flex', justifyContent: 'center', pointerEvents: 'none', padding: '0 10px' }}>
                <div style={{ ...panel, width: 'min(400px, 100%)', padding: '9px 18px 14px', borderRadius: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}><span style={{ color: '#7dd3fc' }}>Du</span><span style={{ color: lead ? '#86efac' : '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>{Math.abs(d.gap)} m {lead ? 'vorn' : 'zurück'}</span><span style={{ color: GOLD }}>{RIVAL.short}</span></div>
                    <div style={{ position: 'relative', height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.18)', marginTop: 14 }}>{mark(d.him, GOLD, true)}{mark(d.me, '#7dd3fc', false)}</div>
                </div>
            </div>
        );
    }
    const r = d.res; if (d.ph !== 'show' || !r) return null;
    return (
        <div style={{ position: 'fixed', zIndex: 26, ...(compact ? { left: 10, right: 10, bottom } : { right: 20, top: '50%', transform: 'translateY(-50%)', width: 370 }) }}><style>{CSS}</style>
            <div className="rv-in" style={{ ...panel, padding: 16 }}>
                <div style={cap}>Duell · {d.name}</div>
                <div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.1, margin: '3px 0 2px', color: r.won ? '#86efac' : '#fca5a5' }}>{r.won ? 'Gewonnen!' : 'Verloren'}</div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{r.quit ? 'Du bist nicht im Ziel angekommen' : `${r.gap.toFixed(1).replace('.', ',')} s ${r.won ? 'Vorsprung' : 'Rückstand'}`} · {r.won ? '+' : '−'} {eur(r.stake)}</div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '12px 0 14px' }}><Face face={r.won ? 'angry' : 'smug'} size={64} /><span style={{ fontSize: 14, lineHeight: 1.4, color: '#c8ced8' }}>„{r.line}“</span></div>
                <div style={{ display: 'grid', gap: 7 }}>
                    {!r.won && <button className="rv-opt go" style={{ justifyContent: 'center', fontWeight: 800 }} onClick={onAgain}>Revanche!</button>}
                    <div style={{ display: 'flex', gap: 7 }}><button className="rv-opt" style={{ justifyContent: 'center', fontWeight: 700 }} onClick={onEnd}>Weiterfahren</button><button className="rv-opt" style={{ justifyContent: 'center', fontWeight: 700 }} onClick={onHome}>Zum Gebiet</button></div>
                </div>
            </div>
        </div>
    );
}
