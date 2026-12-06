import React, { useEffect, useState } from 'react';
import { music } from '../webgl/Music.js';

// „Läuft gerade": blendet beim Titelwechsel oben rechts kurz ein gezeichnetes Cover mit Titel und Interpret ein.
// Das Cover entsteht aus dem Startwert des Titels (Farben, Bergkette, Sonne oder Mond) – keine Bilddateien.

const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const HUES = { ski: [265, 320], hut: [18, 40], tense: [215, 235], night: [225, 255], menu: [200, 215], build: [185, 30] };

const Cover = ({ track, size = 52 }) => {
    const r = rngOf(track.seed), [h0, h1] = HUES[track.kind] || HUES.build, dark = track.kind === 'night' || track.kind === 'tense' || track.kind === 'ski';
    const ridge = (base, amp, n) => { let d = `M0 64 L0 ${base}`; for (let i = 1; i <= n; i++) d += ` L${(64 * i / n).toFixed(1)} ${(base - amp * (i === n ? 0.3 : r())).toFixed(1)}`; return d + ' L64 64 Z'; };
    const sx = 14 + r() * 36, sy = 12 + r() * 14, id = 'np' + track.seed;
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" style={{ borderRadius: 8, flex: 'none', display: 'block' }}>
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={`hsl(${h0} ${dark ? 55 : 60}% ${dark ? 16 : 46}%)`} /><stop offset="1" stopColor={`hsl(${h1} 70% ${dark ? 42 : 72}%)`} />
            </linearGradient></defs>
            <rect width="64" height="64" fill={`url(#${id})`} />
            <circle cx={sx} cy={sy} r={track.kind === 'ski' ? 11 : 7} fill={dark ? '#f4f1e4' : '#fff6d8'} opacity={track.kind === 'ski' ? 0.85 : 0.95} />
            {track.kind === 'ski' && [0, 1, 2].map((i) => <rect key={i} x={sx - 12} y={sy + 1 + i * 4} width="24" height="1.6" fill={`hsl(${h0} 55% 16%)`} />)}
            <path d={ridge(40, 16, 7)} fill={`hsl(${h0} 30% ${dark ? 30 : 62}%)`} />
            <path d={ridge(50, 14, 6)} fill={`hsl(${h0} 35% ${dark ? 18 : 88}%)`} />
            <path d={ridge(58, 6, 5)} fill={dark ? '#0b1018' : '#ffffff'} />
        </svg>
    );
};

export default function NowPlaying() {
    const [track, setTrack] = useState(null);
    const [show, setShow] = useState(false);
    useEffect(() => {
        let t1 = 0;
        const off = music.onTrack((tr) => { setTrack(tr); setShow(true); clearTimeout(t1); t1 = setTimeout(() => setShow(false), 7000); });
        const off2 = music.subscribe((m) => { if (!m.on) setShow(false); });
        return () => { off(); off2(); clearTimeout(t1); };
    }, []);
    if (!track) return null;
    return (
        <div onClick={() => setShow(false)}
             style={{ position: 'fixed', zIndex: 60, top: 'calc(62px + env(safe-area-inset-top))', right: 'calc(12px + env(safe-area-inset-right))',
                      display: 'flex', alignItems: 'center', gap: 10, padding: 7, paddingRight: 14, borderRadius: 13, maxWidth: 'min(300px, 80vw)',
                      background: 'rgba(12,16,24,0.62)', border: '1px solid rgba(255,255,255,0.14)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
                      color: '#e8eef6', transition: 'opacity 0.6s, transform 0.6s', opacity: show ? 1 : 0, transform: show ? 'none' : 'translateY(-10px)',
                      pointerEvents: show ? 'auto' : 'none' }}>
            <Cover track={track} />
            <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.6 }}>♪ Läuft gerade</div>
                <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
                <div style={{ fontSize: 11.5, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.artist}</div>
            </div>
        </div>
    );
}
