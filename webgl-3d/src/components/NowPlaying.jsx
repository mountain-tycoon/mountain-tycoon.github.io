import React, { useEffect, useRef, useState } from 'react';
import { music } from '../webgl/Music.js';
import { albumOf, coverURL } from '../webgl/Albums.js';
import { RivalInfo } from './RivalPanel.jsx';

// „Läuft gerade" als kleine Insel am oberen Rand: im Ruhezustand eine schmale schwarze Pille (Cover und tanzende
// Balken), bei jedem neuen Titel klappt sie kurz auf (Titel, Interpret), angetippt zeigt sie die Bedienung
// (weiter, an/aus, Lautstärke). Das Cover entsteht aus dem Startwert des Titels – keine Bilddateien.

const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const HUES = { ski: [265, 320], trap: [350, 280], hop: [35, 15], hut: [18, 40], tense: [215, 235], night: [225, 255], menu: [200, 215], build: [185, 30] };
const DARK = { night: 1, tense: 1, ski: 1, trap: 1 };

// Cover der aufgenommenen Stücke („Almrausch Tapes"): immer dieselbe Kassette mit Berg auf dem Etikett – daran erkennt
// man die Reihe; Farbe und Bergkamm kommen aus dem Titel.
/** Aufgenommene Stücke tragen das Cover ihres Albums (Albums.js). */
const TapeCover = ({ track, size }) => (
    <img src={coverURL(albumOf(track.id || '').id)} alt="" width={size} height={size}
         style={{ borderRadius: size * 0.24, flex: 'none', display: 'block', transition: 'width 0.45s cubic-bezier(.3,1.3,.5,1), height 0.45s cubic-bezier(.3,1.3,.5,1)' }} />
);

const Cover = ({ track, size }) => (track.kind === 'tape' ? <TapeCover track={track} size={size} /> : <CoverAny track={track} size={size} />);
const CoverAny = ({ track, size }) => {
    const r = rngOf(track.seed), [h0, h1] = HUES[track.kind] || HUES.build, dark = !!DARK[track.kind], neon = track.kind === 'ski' || track.kind === 'trap';
    const ridge = (base, amp, n) => { let d = `M0 64 L0 ${base}`; for (let i = 1; i <= n; i++) d += ` L${(64 * i / n).toFixed(1)} ${(base - amp * (i === n ? 0.3 : r())).toFixed(1)}`; return d + ' L64 64 Z'; };
    const sx = 14 + r() * 36, sy = 12 + r() * 14, id = 'np' + track.seed;
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" style={{ borderRadius: size * 0.24, flex: 'none', display: 'block', transition: 'width 0.45s cubic-bezier(.3,1.3,.5,1), height 0.45s cubic-bezier(.3,1.3,.5,1)' }}>
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={`hsl(${h0} ${dark ? 55 : 60}% ${dark ? 16 : 46}%)`} /><stop offset="1" stopColor={`hsl(${h1} 70% ${dark ? 42 : 72}%)`} />
            </linearGradient></defs>
            <rect width="64" height="64" fill={`url(#${id})`} />
            <circle cx={sx} cy={sy} r={neon ? 11 : 7} fill={dark ? '#f4f1e4' : '#fff6d8'} opacity={neon ? 0.85 : 0.95} />
            {neon && [0, 1, 2].map((i) => <rect key={i} x={sx - 12} y={sy + 1 + i * 4} width="24" height="1.6" fill={`hsl(${h0} 55% 16%)`} />)}
            {track.kind === 'hop' && <circle cx="46" cy="44" r="13" fill="#15110e" stroke="#e9d9b8" strokeWidth="1" />}
            {track.kind === 'hop' && <circle cx="46" cy="44" r="3.5" fill="#e9d9b8" />}
            <path d={ridge(40, 16, 7)} fill={`hsl(${h0} 30% ${dark ? 30 : 62}%)`} opacity={track.kind === 'hop' ? 0.6 : 1} />
            <path d={ridge(50, 14, 6)} fill={`hsl(${h0} 35% ${dark ? 18 : 88}%)`} />
            <path d={ridge(58, 6, 5)} fill={dark ? '#0b1018' : '#ffffff'} />
        </svg>
    );
};

const CSS = `
@keyframes mtEq { 0%,100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
.mt-eq { display: flex; align-items: center; gap: 2.5px; height: 14px; }
.mt-eq i { width: 2.5px; height: 14px; border-radius: 2px; background: #f7c81e; transform-origin: center; animation: mtEq 0.9s ease-in-out infinite; }
.mt-eq i:nth-child(2) { animation-duration: 0.6s; } .mt-eq i:nth-child(3) { animation-duration: 1.1s; } .mt-eq i:nth-child(4) { animation-duration: 0.75s; }
.mt-eq.off i { animation: none; transform: scaleY(0.25); background: #77808c; }
.mt-isl-btn { background: rgba(255,255,255,0.1); border: none; color: #fff; border-radius: 999px; height: 34px; min-width: 34px; padding: 0 12px; font-size: 13px; font-weight: 700; cursor: pointer; }
.mt-isl-btn:active { background: rgba(255,255,255,0.22); }
.mt-seg { display: flex; align-items: center; gap: 6px; flex: none; height: 34px; padding: 0 10px; border-radius: 999px; border: none; background: none; color: #fff; font-size: 12.5px; font-weight: 700; cursor: pointer; font-variant-numeric: tabular-nums; transition: background 0.2s; }
.mt-island.cmp .mt-seg { padding: 0 7px; gap: 4px; font-size: 12px; }
.mt-seg:hover { background: rgba(255,255,255,0.08); } .mt-seg.on { background: rgba(255,255,255,0.16); }
@keyframes mtIslIn { from { opacity: 0; transform: translateY(-6px) scale(0.97); } to { opacity: 1; transform: none; } }
.mt-isl-panel { animation: mtIslIn 0.32s cubic-bezier(.3,1.25,.4,1); border-top: 1px solid rgba(255,255,255,0.1); margin-top: 4px; }
.mt-noscrollbar::-webkit-scrollbar { display: none; }
.mt-dock { background: transparent; } .mt-dock:hover { background: rgba(255,255,255,0.1); }
`;

/** Zustand der Insel: laufender Titel, Ansicht (mini | peek = kurz aufgeklappt | open = mit Bedienung), Musik an/aus. */
const useIsland = () => {
    const [track, setTrack] = useState(() => music.track());
    const [mode, setMode] = useState('mini');
    const [m, setM] = useState({ on: music.on(), vol: music.vol() });
    const timer = useRef(0);
    useEffect(() => {
        const off = music.onTrack((tr) => {
            setTrack(tr);                              // der Titel wird NICHT mehr von selbst eingeblendet (Wunsch des Nutzers) – er steht im Punkt „Musik"
        });
        const off2 = music.subscribe(setM);
        return () => { off(); off2(); clearTimeout(timer.current); };
    }, []);
    useEffect(() => {
        if (mode !== 'open') return undefined;
        const close = (e) => { if (!e.target.closest?.('.mt-island')) setMode('mini'); };
        window.addEventListener('pointerdown', close); return () => window.removeEventListener('pointerdown', close);
    }, [mode]);
    const openIt = () => { clearTimeout(timer.current); setMode('open'); };
    return { track: track || { title: 'Musik aus', artist: '', kind: 'night', seed: 7 }, has: !!track, mode, setMode, openIt, m };
};
const Eq = ({ on }) => <div className={'mt-eq' + (on ? '' : ' off')}><i /><i /><i /><i /></div>;
const Controls = ({ m, onClose }) => (
    <div style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="mt-isl-btn" onClick={() => music.setOn(!m.on)} title="Musik an/aus">{m.on ? 'Pause' : 'Abspielen'}</button>
            <button className="mt-isl-btn" onClick={() => music.next()} disabled={!m.on} style={{ opacity: m.on ? 1 : 0.4 }} title="Nächster Titel">Weiter ⏭</button>
            <span style={{ flex: 1 }} />
            <button className="mt-isl-btn" onClick={(e) => { e.stopPropagation(); onClose(); }} title="Schließen" style={{ padding: 0 }}>×</button>
        </div>
        <input type="range" min="0" max="1" step="0.05" value={m.vol} onChange={(e) => music.setVol(parseFloat(e.target.value))}
               title="Lautstärke" style={{ width: '100%', marginTop: 10, accentColor: '#f7c81e' }} />
    </div>
);
const SHELL = { boxSizing: 'border-box', background: '#000', color: '#fff', overflow: 'hidden', boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)',
                transition: 'width 0.5s cubic-bezier(.3,1.25,.4,1), height 0.5s cubic-bezier(.3,1.25,.4,1), border-radius 0.4s, padding 0.4s' };
const ellip = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

/** Hauptmenü: die Insel oben in der Mitte – nur Musik. */
export default function NowPlaying() {
    const { track: tr, has, mode, setMode, openIt, m } = useIsland();
    if (!has && m.on) return null;                    // noch nichts gespielt (wartet auf die erste Eingabe)
    const open = mode === 'open', wide = mode !== 'mini';
    return (
        <div className="mt-island" onClick={() => { if (!open) openIt(); }}
             style={{ ...SHELL, position: 'fixed', zIndex: 60, top: 'calc(10px + env(safe-area-inset-top))', left: '50%', transform: 'translateX(-50%)',
                      borderRadius: open ? 26 : 22, padding: open ? 12 : wide ? '7px 14px 7px 7px' : '5px 11px 5px 5px', cursor: open ? 'default' : 'pointer',
                      width: open ? 'min(320px, calc(100vw - 24px))' : wide ? 'min(270px, calc(100vw - 24px))' : 74, height: open ? 142 : wide ? 54 : 34 }}>
            <style>{CSS}</style>
            <div style={{ display: 'flex', alignItems: 'center', gap: wide ? 11 : 8 }}>
                <Cover track={tr} size={open ? 56 : wide ? 40 : 24} />
                {wide && (
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: open ? 15 : 13.5, fontWeight: 700, ...ellip }}>{m.on ? tr.title : 'Musik aus'}</div>
                        <div style={{ fontSize: 11.5, opacity: 0.6, ...ellip }}>{tr.artist}</div>
                    </div>
                )}
                <Eq on={m.on} />
            </div>
            {open && <Controls m={m} onClose={() => setMode('mini')} />}
        </div>
    );
}

const Row = ({ k, v, col, sub }) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '4px 0', fontSize: 12.5 }}>
        <span style={{ opacity: 0.6, flex: 1, textAlign: 'left' }}>{k}{sub && <span style={{ opacity: 0.7, fontSize: 11 }}> · {sub}</span>}</span>
        <span style={{ fontWeight: 700, color: col || '#fff', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
    </div>
);
const Meter = ({ k, pct, col, v }) => (
    <div style={{ padding: '5px 0' }}>
        <div style={{ display: 'flex', fontSize: 12.5, marginBottom: 4 }}><span style={{ opacity: 0.6, flex: 1, textAlign: 'left' }}>{k}</span><span style={{ fontWeight: 700, color: col }}>{v}</span></div>
        <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: col, transition: 'width .4s' }} /></div>
    </div>
);
const Head = ({ children }) => <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5, textAlign: 'left', marginBottom: 4 }}>{children}</div>;
const Seg = ({ k, view, pick, children, title }) => (
    <button className={'mt-seg' + (view === k ? ' on' : '')} title={title} onClick={(e) => { e.stopPropagation(); pick(k); }}>{children}</button>
);
const grade = (x) => (x >= 75 ? '#4ade80' : x >= 55 ? '#a3e635' : x >= 35 ? '#fbbf24' : '#f87171');

/**
 * Im Spiel: EINE Insel oben in der Mitte – die ganze Kopfanzeige. Zugeklappt eine Zeile mit den Punkten
 *   Geld (Kontostand) · Publikum (Gäste, Punkt = Laune, rote Zahl = offene Probleme) · Wetter · Ereignis · Musik
 * Antippen klappt den Punkt auf (Finanzen, Publikum mit Warnungen, Wetter mit Schnee und Beschneiung,
 * Ereignis mit Ziel, Musik mit Bedienung). Ein Funkspruch klappt von selbst auf (antippen = hinspringen,
 * wischen = schließen), ein neuer Titel zeigt kurz Cover und Namen.
 * `stats` fehlt beim Selbstfahren – dann bleiben Ereignis, Funk und Musik.
 * `radio` = { msg, person: { name, role, icon }, canJump, onJump, onClose }, `event` = { name, goal, left }.
 */
export function GameIsland({ pos, radio, event, comp, rival, onDuel, onRivalLook, onTown, land = null, getValley, compact, stats, money, fmt, level, onFocus, icons, wIcon, more }) {
    const Ico = icons;                                  // die Strichsymbole des HUD
    const { track: tr, mode, m } = useIsland();
    const [sel, setSel] = useState(null);
    const [dx, setDx] = useState(0);
    const drag = useRef(null);
    useEffect(() => {
        if (!sel) return undefined;
        const close = (e) => { if (!e.target.closest?.('.mt-island')) setSel(null); };
        window.addEventListener('pointerdown', close); return () => window.removeEventListener('pointerdown', close);
    }, [sel]);
    const view = radio ? 'radio' : sel === 'more' && !more ? null : sel === 'event' && !event ? null : sel === 'comp' && !comp ? null : sel === 'rival' && !rival ? null : sel === 'money' || sel === 'crowd' || sel === 'weather' ? (stats ? sel : null) : sel || (mode === 'peek' ? 'peek' : null);
    const evT = event ? `${Math.floor(event.left / 60)}:${String(event.left % 60).padStart(2, '0')}` : '';
    const tone = radio ? (radio.msg.tone === 'warn' ? '#fcd34d' : radio.msg.tone === 'good' ? '#86efac' : '#9aa0a8') : '';
    const down = (e) => { if (!radio || e.target.closest('button')) return; drag.current = { x: e.clientX, id: e.pointerId, moved: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } };
    const move = (e) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; const v = e.clientX - d.x; if (Math.abs(v) > 6) d.moved = true; if (d.moved) setDx(v); };
    const up = (e) => {
        const d = drag.current; if (!d || d.id !== e.pointerId) return;
        drag.current = null; setDx(0);
        if (d.moved && Math.abs(e.clientX - d.x) > 70) radio.onClose();
        else if (!d.moved && radio.canJump) radio.onJump();
    };
    const st = stats || {};
    const mood = st.mood != null ? st.mood : 100, attr = st.attractScore || 0;
    const alerts = (st.stranded || 0) + (st.injuredCount || 0) + (st.grumpy || 0) + (st.parkingFull || 0) + (st.hotelFull > 0 ? 1 : 0);
    const sup = st.waterSupply || 0, need = st.waterNeed || 0, waterCol = need > 0 && sup < need ? '#f87171' : sup > 0 ? '#7dd3fc' : '#6b7280';
    const pick = (k) => { if (radio) radio.onClose(); setSel((c) => (c === k && !radio ? null : k)); };
    const warn = (k, label, n, col) => n > 0 && (
        <button key={k} onClick={() => onFocus && onFocus(k)} title="Antippen: Kamera dorthin"
                style={{ background: col + '22', border: `1px solid ${col}66`, color: col, borderRadius: 999, padding: '5px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>{label} {n}</button>
    );
    return (
        <div style={{ position: 'fixed', zIndex: 14, boxSizing: 'border-box', display: 'flex', justifyContent: 'center', pointerEvents: 'none', ...pos }}>
            <div className={'mt-island' + (compact ? ' cmp' : '')} style={{ ...SHELL, pointerEvents: 'auto', maxWidth: '100%', borderRadius: view ? 24 : 21, padding: 4,
                                               width: view === 'radio' ? 'min(620px, 100%)' : 'fit-content', minWidth: view && view !== 'peek' && view !== 'radio' ? 'min(340px, 100%)' : 0 }}>
                <style>{CSS}</style>
                {/* ---- die Zeile: ein Punkt je Thema ---- */}
                <div className="mt-noscrollbar" style={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'safe center', overflowX: 'auto', whiteSpace: 'nowrap' }}>
                    {stats && !compact && level?.name && <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.45, padding: '0 6px 0 10px' }}>{level.name}</span>}
                    {stats && (
                        <Seg k="money" view={view} pick={pick} title="Finanzen">
                            <Ico name="coin" size={13} style={{ opacity: 0.8, color: '#4ade80' }} /><span style={{ color: '#4ade80' }}>{fmt(money)}</span>
                        </Seg>
                    )}
                    {stats && (
                        <Seg k="crowd" view={view} pick={pick} title="Publikum">
                            <Ico name="users" size={13} style={{ opacity: 0.8 }} /><span>{st.currentGuests ?? 0}</span>
                            <span style={{ width: 7, height: 7, borderRadius: 4, background: grade(mood) }} />
                            {alerts > 0 && <span style={{ background: '#f87171', color: '#000', borderRadius: 999, fontSize: 10.5, fontWeight: 800, padding: '1px 6px' }}>{alerts}</span>}
                        </Seg>
                    )}
                    {rival && (
                        <Seg k="rival" view={view} pick={pick} title="Dein Rivale: dein Anteil an den Gästen im Tal">
                            <img src={`${import.meta.env.BASE_URL || '/'}icons/rival_${rival.gone || rival.share > 60 ? 'angry' : 'smug'}.png`} alt="Rivale" width={20} height={20} style={{ borderRadius: 6, display: 'block', boxShadow: compact && !rival.gone ? `0 0 0 2px ${rival.share >= 50 ? '#7dd3fc' : '#fca5a5'}` : 'none' }} />
                            {!rival.gone && !compact && <span style={{ color: rival.share >= 50 ? '#7dd3fc' : '#fca5a5' }}>{rival.share} %</span>}
                        </Seg>
                    )}
                    {stats && (
                        <Seg k="weather" view={view} pick={pick} title="Wetter und Schnee">
                            <Ico name={wIcon || 'cloud'} size={14} style={{ opacity: 0.9 }} />{!compact && <span>{st.weatherName || ''}</span>}
                        </Seg>
                    )}
                    {event && (
                        <Seg k="event" view={view} pick={pick} title="Laufendes Ereignis">
                            <span style={{ width: 7, height: 7, borderRadius: 4, background: '#fcd34d' }} />
                            {!compact && <span style={{ maxWidth: 130, ...ellip }}>{event.name}</span>}<span style={{ color: '#fcd34d' }}>{evT}</span>
                        </Seg>
                    )}
                    {comp && !comp.running && (
                        <Seg k="comp" view={view} pick={pick} title="Nächster Wettkampf">
                            <span style={{ width: 7, height: 7, borderRadius: 4, background: comp.needs.every(n => n.ok) ? '#4ade80' : comp.left <= 5 ? '#f87171' : '#fcd34d' }} />
                            <span>{compact ? '' : 'Wettkampf '}{comp.left > 0 ? `in ${comp.left} T` : 'heute'}</span>
                        </Seg>
                    )}
                    <Seg k="music" view={view} pick={pick} title="Musik"><Cover track={tr} size={22} />{!compact && <Eq on={m.on} />}</Seg>
                    {more && <Seg k="more" view={view} pick={pick} title="Gebiet und Einstellungen"><span style={{ letterSpacing: '0.12em', opacity: 0.8 }}>•••</span></Seg>}
                </div>

                {/* ---- der aufgeklappte Teil ---- */}
                {view && (
                    <div key={view} className="mt-isl-panel" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDx(0); }}
                         style={{ padding: view === 'peek' ? '6px 10px 6px 6px' : '10px 12px 10px', touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
                                  transform: dx ? `translateX(${dx}px)` : undefined, opacity: dx ? Math.max(0.2, 1 - Math.abs(dx) / 260) : undefined,
                                  cursor: view === 'radio' ? (radio.canJump ? 'pointer' : 'grab') : 'default' }}>
                        {view === 'radio' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }} title={radio.canJump ? 'Antippen: dorthin springen · wischen: schließen' : 'Wischen: schließen'}>
                                <img src={`${import.meta.env.BASE_URL || '/'}icons/${radio.person.icon}.png`} alt="" width={44} height={44} draggable={false}
                                     style={{ flex: 'none', borderRadius: '50%', objectFit: 'cover', background: 'rgba(255,255,255,0.12)', boxShadow: `0 0 0 2px ${tone}` }}
                                     onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                                <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                    <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8', ...ellip }}>
                                        Funk · {radio.person.name} · {radio.person.role}{radio.canJump && <span style={{ color: '#fff' }}> · antippen: {radio.msg.cine ? 'zuschauen' : 'hinspringen'}</span>}
                                    </div>
                                    <div style={{ fontSize: 13, lineHeight: 1.4 }}>{radio.msg.text}</div>
                                </div>
                                {!compact && <button className="mt-isl-btn" onClick={(e) => { e.stopPropagation(); radio.onClose(); }} title="Schließen" style={{ padding: 0, flex: 'none' }}>×</button>}
                            </div>
                        )}
                        {view === 'peek' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} onClick={() => setSel('music')}>
                                <Cover track={tr} size={36} />
                                <div style={{ minWidth: 0, textAlign: 'left' }}>
                                    <div style={{ fontSize: 13, fontWeight: 700, ...ellip }}>{tr.title}</div>
                                    <div style={{ fontSize: 11, opacity: 0.6, ...ellip }}>{tr.artist}</div>
                                </div>
                            </div>
                        )}
                        {view === 'money' && (
                            <>
                                <Head>Finanzen</Head>
                                <Row k="Kontostand" v={fmt(money)} col="#4ade80" />
                                <Row k="Umsatz gesamt" v={fmt(st.totalRevenue || 0)} col="#fbbf24" />
                                <Row k="Bester Tagesgewinn" v={fmt(st.bestDailyProfit || 0)} />
                                <Row k="Bahnbetrieb" v={'− ' + fmt(st.upkeepLifts || 0) + '/s'} col="#fca5a5" />
                                <Row k="Personal" v={'− ' + fmt(st.wages || 0) + '/s'} col="#fca5a5" />
                                {st.passFair > 0 && <Row k="Skipass" sub={'angemessen ' + fmt(st.passFair)} v={fmt(st.passPrice || 0)}
                                                         col={st.passPrice > st.passFair * 1.25 ? '#f87171' : st.passPrice < st.passFair * 0.85 ? '#7dd3fc' : '#fff'} />}
                            </>
                        )}
                        {view === 'crowd' && (
                            <>
                                <Head>Publikum</Head>
                                <Row k="Gäste im Gebiet" v={st.currentGuests ?? 0} sub={'bisher ' + (st.totalGuestsServed ?? 0)} />
                                <Meter k="Laune" pct={mood} col={grade(mood)} v={mood + ' %'} />
                                <Meter k="Attraktivität" pct={attr} col={grade(attr + 5)} v={attr} />
                                <Row k="Ruf" v={(st.reput ?? 0) + ' %'} sub={st.adId ? 'Werbung +' + st.adBoostPct + ' %' : null} />
                                {st.hotelBeds > 0 && <Row k="Betten" v={st.bedsUsed + ' / ' + st.hotelBeds} col={st.bedsUsed >= st.hotelBeds - 0.5 ? '#f87171' : '#fff'} />}
                                {alerts > 0 && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                        {warn('stranded', 'Gestrandet', st.stranded, '#fbbf24')}{warn('injured', 'Verletzt', st.injuredCount, '#f87171')}
                                        {warn('grumpy', 'Verärgert', st.grumpy, '#fb923c')}{warn('hotel', 'Hotels voll', st.hotelFull, '#c084fc')}{warn('parking', 'Parken', st.parkingFull, '#f472b6')}
                                    </div>
                                )}
                            </>
                        )}
                        {view === 'weather' && (
                            <>
                                <Head>Wetter und Schnee</Head>
                                <Row k="Jetzt" v={st.weatherName || '–'} />
                                {st.forecastName && <Row k="Danach" v={st.forecastName} sub={'in ' + (st.forecastIn ?? 0) + ' s'} />}
                                <Meter k="Pistenzustand" pct={st.pisteCondition || 0} col={grade(st.pisteCondition || 0)} v={(st.pisteCondition || 0) + ' %'} />
                                <Meter k="Beschneiung" pct={need === 0 ? (sup > 0 ? 100 : 0) : sup / need * 100} col={waterCol} v={sup + ' / ' + need + ' Wasser'} />
                            </>
                        )}
                        {view === 'more' && (
                            <>
                                {more.onArea && (
                                    <button className="mt-isl-btn" onClick={() => { setSel(null); more.onArea(); }} style={{ width: '100%', textAlign: 'left', marginBottom: 8 }}>
                                        Auftrag und Orte
                                    </button>
                                )}
                                {more.onMap && (
                                    <button className="mt-isl-btn" onClick={() => { setSel(null); more.onMap(); }} style={{ width: '100%', textAlign: 'left', marginBottom: 12 }}>
                                        Pistenplan
                                    </button>
                                )}
                                {more.land && (
                                    <>
                                        <Head>Gebiet</Head>
                                        <button className="mt-isl-btn" onClick={() => { more.onLand(); setSel(null); }} style={{ width: '100%', textAlign: 'left', marginBottom: 12 }}>
                                            {more.landOpen ? 'Landkarte schließen' : 'Land dazukaufen …'}
                                        </button>
                                    </>
                                )}
                                {more.onCine && (
                                    <button className="mt-isl-btn" onClick={() => { setSel(null); more.onCine(); }} style={{ width: '100%', textAlign: 'left', marginBottom: 12 }}>
                                        Kamerafahrt durchs Gebiet
                                    </button>
                                )}
                                {more.onSound && (
                                    <button className="mt-isl-btn" onClick={more.onSound} style={{ width: '100%', textAlign: 'left', marginBottom: 12 }}>
                                        {more.sound ? 'Ton ist an – ausschalten' : 'Ton ist aus – einschalten'}
                                    </button>
                                )}
                                {more.gfx && (
                                    <>
                                        <Head>Bildqualität · Stufe {more.gfx.tier} von {more.gfx.max}</Head>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                            {more.choices.map((c) => (
                                                <button key={c.n} className="mt-isl-btn" title={c.sub} onClick={() => more.onGfx(c.n)}
                                                        style={c.n === more.gfx.fix ? { background: '#f7c81e', color: '#000' } : null}>{c.name}</button>
                                            ))}
                                        </div>
                                        {more.gfx.tier <= 2 && <div style={{ fontSize: 11, opacity: 0.6, marginTop: 8, textAlign: 'left', lineHeight: 1.35 }}>Auf dieser Stufe sind Oberflächenmuster, Schneefahnen und Umgebungsverdeckung abgeschaltet.</div>}
                                    </>
                                )}
                            </>
                        )}
                        {view === 'comp' && (
                            <>
                                <Head>Wettkampf · Tag {comp.day} (heute Tag {comp.today})</Head>
                                <div style={{ display: 'flex', gap: 8, fontSize: 14, fontWeight: 700 }}><span style={{ flex: 1, textAlign: 'left' }}>{comp.name}</span><span style={{ color: '#fcd34d' }}>{comp.left > 0 ? `noch ${comp.left} ${comp.left === 1 ? 'Tag' : 'Tage'}` : 'heute'}</span></div>
                                <div style={{ fontSize: 12.5, opacity: 0.75, margin: '4px 0 6px', textAlign: 'left', lineHeight: 1.4 }}>Bis zum Termin muss alles stehen, sonst sagt der Verband ab. Zu holen: {comp.prize.toLocaleString('de-DE')} € Preisgeld{comp.gate ? ` und rund ${comp.gate.toLocaleString('de-DE')} € Eintritt (${(comp.crowd || 0).toLocaleString('de-DE')} Zuschauer)` : ''}.</div>
                                {comp.needs.map((n, i) => (
                                    <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12.5, textAlign: 'left', padding: '2px 0' }}><span style={{ color: n.ok ? '#4ade80' : '#f87171', width: 14 }}>{n.ok ? '✓' : '✗'}</span><span style={{ flex: 1, opacity: n.ok ? 0.7 : 1 }}>{n.label}</span></div>
                                ))}
                            </>
                        )}
                        {view === 'rival' && <RivalInfo rival={rival} onDuel={() => { setSel(null); onDuel(); }} onLook={() => { setSel(null); onRivalLook(); }} onTown={(i, k) => { if (k === 'look' || k === 'gipfelLook') setSel(null); onTown(i, k); }} money={money} valley={getValley?.()} land={land} />}
                        {view === 'event' && (
                            <>
                                <Head>Ereignis</Head>
                                <div style={{ display: 'flex', gap: 8, fontSize: 14, fontWeight: 700 }}><span style={{ flex: 1, textAlign: 'left' }}>{event.name}</span><span style={{ color: '#fcd34d' }}>{evT}</span></div>
                                <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 4, textAlign: 'left', lineHeight: 1.4 }}>{event.goal}</div>
                            </>
                        )}
                        {view === 'music' && (
                            <>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                                    <Cover track={tr} size={52} />
                                    <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                        <div style={{ fontSize: 15, fontWeight: 700, ...ellip }}>{m.on ? tr.title : 'Musik aus'}</div>
                                        <div style={{ fontSize: 11.5, opacity: 0.6, ...ellip }}>{tr.artist}{tr.album ? ' · ' + tr.album : ''}</div>
                                    </div>
                                </div>
                                <Controls m={m} onClose={() => setSel(null)} />
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
