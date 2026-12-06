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

/** `inGame`: im Spiel sitzt die Insel rechts unter der Kopfleiste (die Mitte gehört dem Funk), im Menü oben in der Mitte. */
export default function NowPlaying({ inGame = false }) {
    const [track, setTrack] = useState(() => music.track());
    const [mode, setMode] = useState('mini');           // mini | peek (kurz aufgeklappt) | open (mit Bedienung)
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
    if (!track && m.on) return null;                    // noch nichts gespielt (wartet auf die erste Eingabe)
    const open = mode === 'open', wide = mode !== 'mini';
    const tr = track || { title: 'Musik aus', artist: '', kind: 'night', seed: 7 };
    const pos = inGame
        ? { top: 'calc(62px + env(safe-area-inset-top))', right: 'calc(12px + env(safe-area-inset-right))' }
        : { top: 'calc(10px + env(safe-area-inset-top))', left: '50%', transform: 'translateX(-50%)' };
    return (
        <div className="mt-island" onClick={() => { if (!open) { clearTimeout(timer.current); setMode('open'); } }}
             style={{ position: 'fixed', zIndex: 60, ...pos, boxSizing: 'border-box', background: '#000', color: '#fff', overflow: 'hidden',
                      borderRadius: open ? 26 : 22, padding: open ? 12 : wide ? '7px 14px 7px 7px' : '5px 11px 5px 5px', cursor: open ? 'default' : 'pointer',
                      width: open ? 'min(320px, calc(100vw - 24px))' : wide ? 'min(270px, calc(100vw - 24px))' : 74, height: open ? 142 : wide ? 54 : 34,
                      boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)',
                      transition: 'width 0.5s cubic-bezier(.3,1.25,.4,1), height 0.5s cubic-bezier(.3,1.25,.4,1), border-radius 0.4s, padding 0.4s' }}>
            <style>{CSS}</style>
            <div style={{ display: 'flex', alignItems: 'center', gap: wide ? 11 : 8 }}>
                <Cover track={tr} size={open ? 56 : wide ? 40 : 24} />
                {wide && (
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: open ? 15 : 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.on ? tr.title : 'Musik aus'}</div>
                        <div style={{ fontSize: 11.5, opacity: 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tr.artist}</div>
                    </div>
                )}
                <div className={'mt-eq' + (m.on ? '' : ' off')}><i /><i /><i /><i /></div>
            </div>
            {open && (
                <div style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button className="mt-isl-btn" onClick={() => music.setOn(!m.on)} title="Musik an/aus">{m.on ? 'Pause' : 'Abspielen'}</button>
                        <button className="mt-isl-btn" onClick={() => music.next()} disabled={!m.on} style={{ opacity: m.on ? 1 : 0.4 }} title="Nächster Titel">Weiter ⏭</button>
                        <span style={{ flex: 1 }} />
                        <button className="mt-isl-btn" onClick={() => setMode('mini')} title="Schließen" style={{ padding: 0 }}>×</button>
                    </div>
                    <input type="range" min="0" max="1" step="0.05" value={m.vol} onChange={(e) => music.setVol(parseFloat(e.target.value))}
                           title="Lautstärke" style={{ width: '100%', marginTop: 10, accentColor: '#f7c81e' }} />
                </div>
            )}
        </div>
    );
}
