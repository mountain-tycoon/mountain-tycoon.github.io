import React, { useEffect, useState } from 'react';
import { RIVAL } from '../constants/rival.js';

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
/** Die Orte im Tal: wohin sie neigen und was du dort tun kannst. */
function Towns({ list, cost, onTown, money }) {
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
            <div style={{ fontSize: 12.5, lineHeight: 1.4, opacity: 0.75, textAlign: 'left', margin: '10px 0 6px', whiteSpace: 'normal' }}>{mine} für dich, {his} für ihn. Orte, die zu dir halten, bringen Gäste und je nach Größe Kurtaxe.</div>
            <div className="mt-noscrollbar" style={{ maxHeight: 'min(330px, 46vh)', overflowY: 'auto', touchAction: 'pan-y' }}>
                {list.map((t) => { const [txt, col] = HALT[t.side]; return (
                    <div key={t.name} style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                        <button onClick={() => setOpen(open === t.i ? -1 : t.i)} aria-expanded={open === t.i} style={{ all: 'unset', display: 'block', width: '100%', boxSizing: 'border-box', padding: '8px 2px', cursor: 'pointer', textAlign: 'left' }}>
                            <span style={{ display: 'flex', alignItems: 'baseline', fontSize: 13, fontWeight: 700 }}><span style={{ flex: 1 }}>{t.name}</span><span style={{ fontSize: 11.5, fontWeight: 600, color: col }}>{txt}</span><span style={{ width: 18, textAlign: 'right', opacity: 0.5 }}>{open === t.i ? '–' : '+'}</span></span>
                            <span style={{ display: 'block', height: 5, borderRadius: 3, background: GOLD, overflow: 'hidden', marginTop: 5 }}><span style={{ display: 'block', width: (t.v + 100) / 2 + '%', height: '100%', background: '#7dd3fc', borderRight: '2px solid #000', transition: 'width .5s' }} /></span>
                        </button>
                        {open === t.i && (
                            <div style={{ display: 'grid', gap: 6, paddingBottom: 9 }}>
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
export function RivalInfo({ rival: r, onDuel, onLook, onTown, money }) {
    const s = r.site, [tab, setTab] = useState('er'), tal = r.tal || [];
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
            {tab === 'orte' && tal.length > 0 ? <Towns list={tal} cost={r.talCost} onTown={onTown} money={money} /> : <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, margin: '12px 0 5px' }}><span>Du {r.share} %</span><span style={{ opacity: 0.55, fontWeight: 500 }}>Gäste im Tal</span><span style={{ color: GOLD }}>{RIVAL.short} {100 - r.share} %</span></div>
            <div style={{ height: 7, borderRadius: 4, background: GOLD, overflow: 'hidden' }}><div style={{ width: r.share + '%', height: '100%', background: '#7dd3fc', borderRight: '2px solid #000', transition: 'width .5s' }} /></div>
            <div style={{ display: 'flex', fontSize: 12.5, padding: '9px 0 2px' }}><span style={{ flex: 1, textAlign: 'left', opacity: 0.6 }}>Duelle hier{r.tw + r.tl > r.w + r.l ? ` · insgesamt ${r.tw} : ${r.tl}` : ''}</span><b style={{ fontVariantNumeric: 'tabular-nums' }}>{r.w} : {r.l}</b></div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 7, paddingTop: 7, fontSize: 12.5, textAlign: 'left' }}>
                <div style={{ display: 'flex' }}><span style={{ flex: 1, opacity: 0.6 }}>Sein Skigebiet</span><b>{s.n} Ausbauten · {r.hub} {r.hub === 1 ? 'Standort' : 'Standorte'}</b></div>
                {s.n > 0 && <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.7, padding: '2px 0' }}>Zuletzt: {s.done[s.n - 1]}</div>}
                {s.weak && !r.gone ? <div style={{ color: '#86efac', padding: '2px 0' }}>Ihm fehlt das Geld: Der Bau ruht.</div>
                    : s.wait && !r.gone ? <div style={{ padding: '2px 0' }}>Er sucht ein Grundstück näher bei dir.</div>
                    : s.next && <><div style={{ padding: '2px 0 4px' }}>Baut gerade: {s.next}</div><div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}><div style={{ width: s.prog + '%', height: '100%', background: GOLD, transition: 'width 1s linear' }} /></div></>}
            </div>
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
