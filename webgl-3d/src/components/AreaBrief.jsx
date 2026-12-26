import React, { useEffect, useRef } from 'react';
import { PX, draw } from './mapDraw';
import { evaluateObjective, formatObjectiveValue, objectiveLabel } from '../constants/campaign';
import { RIVAL, RIVAL_STORY, TOWN_KINDS } from '../constants/rival';

/**
 * Gebietsübersicht: Karte mit Ort, Dörfern im Tal und Einfahrten, daneben der Auftrag, die Ziele und die ersten Schritte.
 * Öffnet sich bei jedem neu begonnenen Gebiet nach der Ankunftsfahrt (auch wenn man sie überspringt) und jederzeit über
 * „•••" → „Auftrag und Orte". Antippen eines Ortes (Karte oder Liste) führt die Kamera hin.
 */
const CSS = `
.mt-area{position:fixed;inset:0;z-index:41;background:rgba(6,10,18,0.62);display:flex;align-items:center;justify-content:center;box-sizing:border-box;color:#e8eef6;
padding:calc(10px + env(safe-area-inset-top,0px)) 10px calc(10px + env(safe-area-inset-bottom,0px))}
.mt-area-box{background:#0b1220;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,0.55),inset 0 0 0 1px rgba(255,255,255,0.1);width:min(1080px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden}
.mt-area-top{display:flex;align-items:flex-start;gap:12px;padding:16px 18px 12px}
.mt-area-k{font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#9fb0c4}
.mt-area-t{font-size:22px;font-weight:600;line-height:1.2;margin-top:4px}
.mt-area-body{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:18px;padding:0 18px;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;min-height:0}
.mt-area-map{position:relative;aspect-ratio:1/1;border-radius:10px;overflow:hidden;cursor:pointer;width:100%;max-width:calc(100dvh - 190px);justify-self:center}
.mt-area-map canvas{width:100%;height:100%;display:block}
.mt-area h3{font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#9fb0c4;margin:0 0 8px}
.mt-area section{margin-bottom:18px}
.mt-area p{margin:0;font-size:14px;line-height:1.5}
.mt-area-riv{display:flex;gap:12px;align-items:center}.mt-area-riv img{flex:none;border-radius:11px;object-fit:cover}
.mt-area-goal{display:flex;gap:10px;align-items:baseline;font-size:13.5px;line-height:1.4;padding:6px 0;border-top:1px solid rgba(255,255,255,0.08)}
.mt-area-goal span:nth-child(2){flex:1}
.mt-area-goal b{font-weight:600;color:#9fb0c4;white-space:nowrap;font-size:12.5px}
.mt-area-dot{flex:none;width:11px;height:11px;border-radius:6px;box-shadow:inset 0 0 0 1.5px #9fb0c4;align-self:center}
.mt-area-town{display:flex;width:100%;gap:10px;align-items:center;min-height:40px;background:none;border:none;border-top:1px solid rgba(255,255,255,0.08);color:inherit;font:inherit;font-size:13.5px;text-align:left;padding:6px 0;cursor:pointer}
.mt-area-town span{flex:1;min-width:0}
.mt-area-town small{display:block;font-size:12px;color:#9fb0c4;margin-top:1px}
.mt-area-town i{font-style:normal;color:#9fb0c4;font-size:12px}
.mt-area-fly{min-height:40px;padding:0 16px;margin-bottom:8px;border:none;border-radius:10px;background:rgba(255,255,255,0.1);color:#e8eef6;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.mt-area-foot{display:flex;align-items:center;gap:14px;padding:12px 18px 16px;border-top:1px solid rgba(255,255,255,0.1)}
.mt-area-foot div{flex:1;font-size:12px;line-height:1.4;color:#9fb0c4}
.mt-area-go{flex:none;min-height:44px;padding:0 24px;border:none;border-radius:10px;background:#f7c81e;color:#10141b;font-size:15px;font-weight:700;cursor:pointer}
@media (max-width:760px){.mt-area-body{display:block}.mt-area-map{width:min(100%,38dvh);margin:0 auto 16px}.mt-area-t{font-size:19px}}
`;

const STEPS = 'Eine Bahn vom Ort den Hang hinauf, eine Piste zurück zur Talstation und eine Kasse am Ort. Dann kommen die ersten Gäste.';

export default function AreaBrief({ level, map, first, stats, money, fmt, who, onClose, onPick, onFly }) {
    const cv = useRef(null);
    useEffect(() => { if (cv.current && map) draw(cv.current, map, -1, 1); }, [map]);
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); onClose(); } };
        window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    const go = (p) => onPick(p[0] * map.span - map.half, p[1] * map.span - map.half);
    const tap = (e) => { const r = e.currentTarget.getBoundingClientRect(); go([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]); };
    const riv = RIVAL_STORY[level?.id], st = level?.story, objs = level?.objectives || [], base = level?.terrain?.baseAltitude;
    // „deine" Orte zuerst, dann die im Tal; ein Name steht nur einmal da
    const own = map.villages.map((v) => ({ ...v, sub: v.main ? 'Dein Ort: hier fängt alles an' : 'Liegt in deinem Gebiet' }));
    const valley = (map.towns || []).filter((t) => !own.some((v) => v.name === t.name))
        .map((t) => { const k = TOWN_KINDS[t.kind]; return { ...t, sub: k ? `${t.label || k.label} im Tal · wünscht sich: ${k.wish}` : 'Im Tal' }; });
    return (
        <div className="mt-area" role="dialog" aria-label="Gebietsübersicht">
            <style>{CSS}</style>
            <div className="mt-area-box">
                <div className="mt-area-top">
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="mt-area-k">{level?.name}{level?.country ? ' · ' + level.country : ''}{base ? ` · ${base.toLocaleString('de-DE')} m` : ''}</div>
                        <div className="mt-area-t">{st ? `Kapitel ${st.chapter}: ${st.title}` : 'Dein Gebiet'}</div>
                    </div>
                    <button onClick={onClose} title="Schließen" style={{ flex: 'none', width: 40, height: 40, borderRadius: 20, border: 'none', padding: 0, background: 'rgba(255,255,255,0.1)', color: '#e8eef6', fontSize: 20, lineHeight: '40px', cursor: 'pointer' }}>×</button>
                </div>
                <div className="mt-area-body">
                    <div className="mt-area-map" onClick={tap}><canvas ref={cv} width={PX} height={PX} /></div>
                    <div>
                        <section>
                            <h3>{who?.name ? `Auftrag von ${who.name}` : 'Auftrag'}</h3>
                            <p>{st ? st.brief : 'Hier gibt es keine Vorgaben. Bau, was dir gefällt.'}</p>
                        </section>
                        {riv && (
                            <section>
                                <h3>Dein Gegner</h3>
                                <div className="mt-area-riv">
                                    <img src={`${import.meta.env.BASE_URL || '/'}icons/rival_smug.png`} alt="" width="52" height="52" draggable={false} />
                                    <p><b>{RIVAL.name}, {RIVAL.firm}.</b> Baut gegenüber „{riv.resort}“, wirbt um die Orte im Tal und will deine Gäste. Halte die Orte auf deiner Seite.{map.peak ? ` Und kauf den ${map.peak}, bevor er es tut: Wer den höchsten Gipfel hat, zieht Gäste an.` : ''}</p>
                                </div>
                            </section>
                        )}
                        {first && <section><h3>So fängst du an</h3><p>{STEPS}</p></section>}
                        {objs.length > 0 && (
                            <section>
                                <h3>Ziele</h3>
                                {objs.map((o, i) => {
                                    const r = stats ? evaluateObjective(o, stats) : { done: false, current: 0 };
                                    return (
                                        <div key={i} className="mt-area-goal">
                                            <span className="mt-area-dot" style={r.done ? { background: '#4ade80', boxShadow: 'none' } : undefined} />
                                            <span>{objectiveLabel(o)}</span>
                                            {!first && <b>{r.done ? 'geschafft' : formatObjectiveValue(o, r.current)}</b>}
                                        </div>
                                    );
                                })}
                            </section>
                        )}
                        {own.length + valley.length > 0 && (
                            <section>
                                <h3>Orte</h3>
                                {valley.length > 0 && onFly && <button className="mt-area-fly" onClick={onFly}>Tal abfliegen</button>}
                                {[...own, ...valley].map((t) => (
                                    <button key={t.name} className="mt-area-town" onClick={() => go(t.p)}>
                                        <span>{t.name}<small>{t.sub}</small></span><i>Hinsehen</i>
                                    </button>
                                ))}
                            </section>
                        )}
                    </div>
                </div>
                <div className="mt-area-foot">
                    <div>{first ? <>Startgeld {fmt(money)}. Diese Übersicht findest du jederzeit oben unter „•••“.</> : 'Antippen führt die Kamera an die Stelle.'}</div>
                    <button className="mt-area-go" onClick={onClose}>{first ? 'Los geht’s' : 'Weiter'}</button>
                </div>
            </div>
        </div>
    );
}
