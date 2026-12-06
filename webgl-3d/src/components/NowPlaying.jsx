import React, { useEffect, useRef, useState } from 'react';
import { music } from '../webgl/Music.js';

// „Läuft gerade" als kleine Insel am oberen Rand: im Ruhezustand eine schmale schwarze Pille (Cover und tanzende
// Balken), bei jedem neuen Titel klappt sie kurz auf (Titel, Interpret), angetippt zeigt sie die Bedienung
// (weiter, an/aus, Lautstärke). Das Cover entsteht aus dem Startwert des Titels – keine Bilddateien.

const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const HUES = { ski: [265, 320], trap: [350, 280], hop: [35, 15], hut: [18, 40], tense: [215, 235], night: [225, 255], menu: [200, 215], build: [185, 30] };
const DARK = { night: 1, tense: 1, ski: 1, trap: 1 };

const Cover = ({ track, size }) => {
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
`;

/** Zustand der Insel: laufender Titel, Ansicht (mini | peek = kurz aufgeklappt | open = mit Bedienung), Musik an/aus. */
const useIsland = () => {
    const [track, setTrack] = useState(() => music.track());
    const [mode, setMode] = useState('mini');
    const [m, setM] = useState({ on: music.on(), vol: music.vol() });
    const timer = useRef(0);
    useEffect(() => {
        const off = music.onTrack((tr) => {
            setTrack(tr);
            setMode((cur) => (cur === 'open' ? cur : 'peek'));
            clearTimeout(timer.current); timer.current = setTimeout(() => setMode((cur) => (cur === 'peek' ? 'mini' : cur)), 6000);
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

/**
 * Im Spiel: EINE Insel oben in der Mitte für alles, was sich meldet –
 *   Funkspruch   klappt groß auf (Bild, Name, Text); antippen = hinspringen, wischen = schließen
 *   Ereignis     läuft als Abschnitt in der Pille mit (Name und Restzeit), aufgeklappt mit Ziel
 *   Musik        Cover und Balken; beim Titelwechsel kurz Titel und Interpret, angetippt die Bedienung
 * `radio` = { msg, person: { name, role, icon }, canJump, onJump, onClose }, `event` = { name, goal, left }.
 */
export function GameIsland({ top, radio, event, compact }) {
    const { track: tr, mode, setMode, openIt, m } = useIsland();
    const [dx, setDx] = useState(0);
    const drag = useRef(null);
    const open = mode === 'open' && !radio, peek = mode === 'peek' && !radio;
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
    const width = radio ? 'min(620px, 100%)' : open ? 'min(340px, 100%)' : peek ? (event ? 'min(400px, 100%)' : 'min(280px, 100%)') : event ? 'min(250px, 100%)' : 74;
    const evPart = event && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: radio || peek ? 'none' : 1 }}>
            <span style={{ width: 7, height: 7, borderRadius: 4, background: '#fcd34d', flex: 'none' }} />
            <span style={{ fontSize: 12.5, fontWeight: 700, ...ellip }}>{event.name}</span>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#fcd34d', fontVariantNumeric: 'tabular-nums' }}>{evT}</span>
        </div>
    );
    return (
        <div style={{ position: 'fixed', left: 0, right: 0, top, zIndex: 14, boxSizing: 'border-box', display: 'flex', justifyContent: 'center', pointerEvents: 'none',
                      padding: '0 calc(8px + env(safe-area-inset-right)) 0 calc(8px + env(safe-area-inset-left))' }}>
            <div className="mt-island" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDx(0); }}
                 onClick={() => { if (!radio && !open) openIt(); }}
                 title={radio ? (radio.canJump ? 'Antippen: dorthin springen · wischen: schließen' : 'Wischen: schließen') : 'Musik und Meldungen'}
                 style={{ ...SHELL, pointerEvents: 'auto', width, borderRadius: radio || open ? 26 : 22, touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
                          padding: radio ? '9px 12px 9px 9px' : open ? 12 : peek ? '7px 14px 7px 7px' : '5px 11px 5px 5px', minHeight: 34,
                          cursor: radio ? (radio.canJump ? 'pointer' : 'grab') : open ? 'default' : 'pointer',
                          transform: dx ? `translateX(${dx}px)` : 'none', opacity: Math.max(0.2, 1 - Math.abs(dx) / 260) }}>
                <style>{CSS}</style>
                {radio ? (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                            <img src={`${import.meta.env.BASE_URL || '/'}icons/${radio.person.icon}.png`} alt="" width={44} height={44} draggable={false}
                                 style={{ flex: 'none', borderRadius: '50%', objectFit: 'cover', background: 'rgba(255,255,255,0.12)', boxShadow: `0 0 0 2px ${tone}` }}
                                 onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                            <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8', ...ellip }}>
                                    Funk · {radio.person.name} · {radio.person.role}{radio.canJump && <span style={{ color: '#fff' }}> · antippen: hinspringen</span>}
                                </div>
                                <div style={{ fontSize: 13, lineHeight: 1.4 }}>{radio.msg.text}</div>
                            </div>
                            {!compact && <button className="mt-isl-btn" onClick={(e) => { e.stopPropagation(); radio.onClose(); }} title="Schließen" style={{ padding: 0, flex: 'none' }}>×</button>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                            {evPart}
                            <span style={{ flex: 1 }} />
                            <button onClick={(e) => { e.stopPropagation(); radio.onClose(); openIt(); }} title="Musik bedienen"
                                    style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, maxWidth: '55%', background: 'none', border: 'none', color: '#fff', padding: 0, cursor: 'pointer' }}>
                                {m.on && <span style={{ fontSize: 11, opacity: 0.55, ...ellip }}>{tr.title}</span>}
                                <Cover track={tr} size={20} /><Eq on={m.on} />
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: open || peek ? 11 : 8 }}>
                            <Cover track={tr} size={open ? 56 : peek ? 40 : 24} />
                            {(open || peek) && (
                                <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                    <div style={{ fontSize: open ? 15 : 13.5, fontWeight: 700, ...ellip }}>{m.on ? tr.title : 'Musik aus'}</div>
                                    <div style={{ fontSize: 11.5, opacity: 0.6, ...ellip }}>{tr.artist}</div>
                                </div>
                            )}
                            {!open && evPart && <span style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.18)', flex: 'none' }} />}
                            {!open && evPart}
                            <Eq on={m.on} />
                        </div>
                        {open && event && (
                            <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 12, background: 'rgba(252,211,77,0.12)', textAlign: 'left' }}>
                                <div style={{ display: 'flex', gap: 8, fontSize: 12.5, fontWeight: 700 }}><span style={{ flex: 1 }}>{event.name}</span><span style={{ color: '#fcd34d' }}>{evT}</span></div>
                                <div style={{ fontSize: 11.5, opacity: 0.75, marginTop: 2 }}>{event.goal}</div>
                            </div>
                        )}
                        {open && <Controls m={m} onClose={() => setMode('mini')} />}
                    </>
                )}
            </div>
        </div>
    );
}
