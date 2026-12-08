// ============================================================
// VORSPANN
// Ein kurzer Film vor dem Hauptmenü: fünf Bergbilder vom letzten Dunkel bis zum Sonnenaufgang, langsam
// geschwenkt, im Breitbild mit Balken, dazu je eine Zeile Text – am Ende das Logo. Musik: das Erkennungsstück
// (`music.play`). Ton darf erst nach einer Eingabe laufen, deshalb beginnt der Film mit einem Antippen.
// Jede weitere Eingabe überspringt ihn. Die Bilder bewegen sich nur per CSS; eine Einstellung ist ein kurzer
// erzeugter Film (`video`, public/intro/ – Pistenraupen im Morgengrauen, ohne Ton), mit Standbild als Ersatz.
// ============================================================
import React, { useEffect, useRef, useState } from 'react';
import { music } from '../../webgl/Music.js';
import { markIntroSeen } from './introSeen.js';

const BASE = import.meta.env.BASE_URL;
const SHOT = 4.6;            // Sekunden je Bild
/** Bild, Textzeile, Schwenk (Anfang → Ende: Maßstab und Versatz in Prozent). */
const SHOTS = [
    { img: 'bg2.jpg', text: 'Noch schläft der Berg.', from: [1.18, 3, 2], to: [1.06, -2, 0] },
    { img: 'bg7.jpg', text: 'Im Osten wird es hell.', from: [1.08, -3, 0], to: [1.2, 2, -2] },
    { img: 'bg1.jpg', video: 'raupen.mp4', text: 'Die Raupen ziehen ihre letzten Bahnen.', from: [1.03, 0, 0], to: [1.03, 0, 0] },
    { img: 'bg6.jpg', video: 'sessel.mp4', text: 'Die ersten Sessel schweben hinauf.', from: [1.03, 0, 0], to: [1.03, 0, 0] },
    { img: 'bg9.jpg', video: 'huette.mp4', text: 'In der Hütte brennt schon Licht.', from: [1.03, 0, 0], to: [1.03, 0, 0] },
    { img: 'bg3.jpg', text: 'Gleich gehört er dir.', from: [1.2, 0, 3], to: [1.05, 0, 0] },
];
const END = SHOTS.length * SHOT;      // danach das Logo
const TOTAL = END + 5.2;
const CSS = `
.mi{position:fixed;inset:0;z-index:200;background:#05070b;overflow:hidden;color:#e8eef6;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}
.mi-shot{position:absolute;inset:0;background-size:cover;background-position:center;opacity:0;will-change:transform,opacity}
.mi-play .mi-shot{animation:mi-fade ${SHOT + 1.4}s linear both, mi-pan ${SHOT + 1.4}s linear both}
@keyframes mi-fade{0%{opacity:0}18%{opacity:1}80%{opacity:1}100%{opacity:0}}
@keyframes mi-pan{from{transform:scale(var(--s0)) translate(var(--x0),var(--y0))}to{transform:scale(var(--s1)) translate(var(--x1),var(--y1))}}
.mi-shot video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.mi-blur{display:none;position:absolute;inset:-8%;background-size:cover;background-position:center;filter:blur(22px) brightness(0.55)}
@media (orientation: portrait){.mi-shot.mi-film{background-image:none !important}.mi-film .mi-blur{display:block}.mi-shot video{object-fit:contain;transform:scale(1.3)}}
.mi-bar{position:absolute;left:0;right:0;height:11vh;background:#000;z-index:3}
.mi-bar.t{top:0}.mi-bar.b{bottom:0}
.mi-vig{position:absolute;inset:0;z-index:2;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,0.55) 100%)}
.mi-line{position:absolute;left:0;right:0;bottom:17vh;z-index:4;text-align:center;font-size:clamp(15px,2.3vw,26px);font-weight:300;letter-spacing:0.16em;text-shadow:0 2px 18px rgba(0,0,0,0.9);opacity:0;padding:0 24px}
.mi-play .mi-line{animation:mi-text ${SHOT}s ease both}
@keyframes mi-text{0%{opacity:0;transform:translateY(8px)}22%{opacity:1;transform:none}78%{opacity:1}100%{opacity:0}}
.mi-end{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;opacity:0;background:rgba(5,7,11,0.0)}
.mi-play .mi-end{animation:mi-logo 5.2s ease ${END - 0.4}s both}
@keyframes mi-logo{0%{opacity:0;transform:scale(1.06)}25%{opacity:1;transform:none}82%{opacity:1}100%{opacity:0}}
.mi-end img{width:min(62vw,460px);height:auto;filter:drop-shadow(0 6px 30px rgba(0,0,0,0.8))}
.mi-sub{font-size:11px;font-weight:700;letter-spacing:0.34em;text-transform:uppercase;color:#c8d2de;text-shadow:0 2px 12px rgba(0,0,0,0.9)}
.mi-hint{position:absolute;z-index:6;right:20px;bottom:calc(3.4vh + env(safe-area-inset-bottom,0px));font-size:10px;font-weight:700;letter-spacing:0.28em;text-transform:uppercase;color:rgba(232,238,246,0.6)}
.mi-gate{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px}
.mi-gate img{width:min(46vw,300px);height:auto;opacity:0.92}
.mi-tap{font-size:11px;font-weight:700;letter-spacing:0.34em;text-transform:uppercase;color:#c8d2de;animation:mi-blink 2.4s ease-in-out infinite}
@keyframes mi-blink{0%,100%{opacity:0.35}50%{opacity:1}}
.mi-out{animation:mi-leave 0.7s ease both}
@keyframes mi-leave{to{opacity:0}}
@media (prefers-reduced-motion: reduce){.mi-play .mi-shot{animation:mi-fade ${SHOT + 1.4}s linear both}}
`;

/** @param auto true = beim Start gezeigt (wartet auf ein Antippen, weil Ton erst dann laufen darf) */
const Intro = ({ onDone, auto = true }) => {
    const [phase, setPhase] = useState(auto ? 'gate' : 'play');
    const done = useRef(false);
    const finish = () => {
        if (done.current) return; done.current = true;
        markIntroSeen(); setPhase('out'); setTimeout(onDone, 650);
    };
    const begin = () => { music.play('jodeltape'); setPhase('play'); };
    useEffect(() => { if (!auto) music.play('jodeltape'); }, [auto]);
    useEffect(() => {
        if (phase !== 'play') return undefined;
        const t = setTimeout(finish, TOTAL * 1000);
        return () => clearTimeout(t);
    }, [phase]);      // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { if (phase === 'gate') begin(); else finish(); } };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    });
    // Film-Einstellungen starten genau mit ihrer Einblendung
    const vids = useRef({});
    useEffect(() => {
        if (phase !== 'play') return undefined;
        const ts = SHOTS.map((s, i) => (s.video ? setTimeout(() => { const v = vids.current[i]; if (v) { try { v.currentTime = 0; } catch { /* noch nicht geladen */ } const p = v.play(); if (p && p.catch) p.catch(() => {}); } }, Math.max(0, i * SHOT - 0.5) * 1000) : 0));
        return () => ts.forEach((t) => t && clearTimeout(t));
    }, [phase]);
    // Bilder vorab laden, damit die Überblendungen nicht ins Leere laufen
    useEffect(() => { for (const s of SHOTS) { const im = new Image(); im.src = BASE + 'bg/' + s.img; } }, []);

    return (
        <div className={`mi ${phase === 'gate' ? '' : 'mi-play'} ${phase === 'out' ? 'mi-out' : ''}`} onClick={() => (phase === 'gate' ? begin() : finish())} role="presentation">
            <style>{CSS}</style>
            {phase === 'gate' ? (
                <div className="mi-gate">
                    <img src={BASE + 'bg/logo.png'} alt="Mountain Tycoon" />
                    <div className="mi-tap">Antippen</div>
                </div>
            ) : (
                <>
                    {SHOTS.map((s, i) => (
                        <div key={s.img} className={s.video ? 'mi-shot mi-film' : 'mi-shot'} style={{
                            backgroundImage: `url(${BASE}bg/${s.img})`, animationDelay: `${i * SHOT - 0.7}s`,
                            '--s0': s.from[0], '--x0': s.from[1] + '%', '--y0': s.from[2] + '%', '--s1': s.to[0], '--x1': s.to[1] + '%', '--y1': s.to[2] + '%',
                        }}>
                            {s.video ? <div className="mi-blur" style={{ backgroundImage: `url(${BASE}bg/${s.img})` }} /> : null}
                            {s.video ? <video ref={(el) => { vids.current[i] = el; }} src={BASE + 'intro/' + s.video} poster={BASE + 'bg/' + s.img} muted playsInline preload="auto" /> : null}
                        </div>
                    ))}
                    <div className="mi-vig" />
                    {SHOTS.map((s, i) => <div key={s.text} className="mi-line" style={{ animationDelay: `${i * SHOT + 0.5}s` }}>{s.text}</div>)}
                    <div className="mi-end">
                        <img src={BASE + 'bg/logo.png'} alt="Mountain Tycoon" />
                        <div className="mi-sub">Dein Berg. Dein Gebiet.</div>
                    </div>
                    <div className="mi-hint">Überspringen</div>
                </>
            )}
            <div className="mi-bar t" /><div className="mi-bar b" />
        </div>
    );
};

export default Intro;
