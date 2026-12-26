import { peakLine } from './peakLine.js';
import React, { useEffect, useRef, useState } from 'react';
import { DIFF, PX, draw } from './mapDraw';

/**
 * Pistenplan: gezeichnete Karte des Skigebiets (Relief mit Wald, Wasser und Gletscher, darüber Straßen, Loipen,
 * Pisten in ihrer Schwierigkeit, Bahnen mit Namen, Orte und Gipfel). Die Daten sind eine Momentaufnahme aus
 * `api.getMap()` der Szene. Antippen der Karte führt die Kamera an diese Stelle (`onPick(x, z)` in Weltpunkten).
 * Zoomen: Mausrad, zwei Finger oder die Knöpfe + / −; gezoomt lässt sich die Karte ziehen. Fremder Grund lässt sich
 * antippen und – wenn er an das eigene Gebiet grenzt – gleich hier kaufen (`map.par` = Stück je Rasterpunkt,
 * `map.land` = Stand der Grundstücke, `onBuy(nr)`).
 */
const Key = ({ col, children, dash, dot }) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
        {dot ? <span style={{ width: 9, height: 9, borderRadius: 5, background: col, boxShadow: '0 0 0 1.5px #fff' }} />
            : <span style={{ width: 20, height: 0, borderTop: `3px ${dash ? 'dashed' : 'solid'} ${col}`, boxShadow: dash ? 'none' : '0 0 0 1px rgba(255,255,255,0.7)' }} />}
        {children}
    </span>
);

const ZMAX = 6;
const zbtn = { width: 36, height: 36, borderRadius: 999, border: 'none', background: 'rgba(11,18,32,0.82)', color: '#e8eef6', fontSize: 20, fontWeight: 700, lineHeight: '36px', padding: 0, cursor: 'pointer',
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)' };

export default function MapPanel({ map, title, money, fmt, onClose, onPick, onBuy }) {
    const ref = useRef(null), box = useRef(null);
    const [sel, setSel] = useState(-1);
    const [view, setView] = useState({ z: 1, x: 0, y: 0 });          // Zoom und Verschiebung (Bildpunkte der Kartenfläche)
    const ptr = useRef({ pts: new Map(), moved: false, pinch: 0 });
    const zq = Math.round(view.z * 4) / 4;
    useEffect(() => { if (ref.current && map) draw(ref.current, map, sel, zq); }, [map, sel, zq]);
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    /** Zoom um einen Punkt der Kartenfläche (px, py ab linker oberer Ecke), Verschiebung in den Grenzen halten. */
    const zoomAt = (px, py, f) => setView((v) => {
        const W = box.current ? box.current.clientWidth : 1, z = Math.max(1, Math.min(ZMAX, v.z * f)), k = z / v.z;
        const lim = (t) => Math.max(W * (1 - z), Math.min(0, t));
        return { z, x: lim(px - (px - v.x) * k), y: lim(py - (py - v.y) * k) };
    });
    const panBy = (dx, dy) => setView((v) => { const W = box.current.clientWidth, lim = (t) => Math.max(W * (1 - v.z), Math.min(0, t)); return { z: v.z, x: lim(v.x + dx), y: lim(v.y + dy) }; });
    useEffect(() => {
        const el = box.current; if (!el) return undefined;
        const wheel = (e) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.2 : 1 / 1.2); };
        el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
    }, []);
    if (!map) return null;
    const L = map.land && !map.land.all ? map.land : null;
    const tap = (cx, cy) => {
        const r = box.current.getBoundingClientRect(), v = view;
        const nx = (cx - r.left - v.x) / (r.width * v.z), ny = (cy - r.top - v.y) / (r.width * v.z);
        if (nx < 0 || ny < 0 || nx > 1 || ny > 1) return;
        const N = map.N, id = map.par ? map.par[Math.min(N - 1, Math.floor(ny * N)) * N + Math.min(N - 1, Math.floor(nx * N))] : 0;
        if (L && !L.owned[id]) { setSel(id === sel ? -1 : id); return; }          // fremder Grund: Stück wählen
        if (sel >= 0) { setSel(-1); return; }
        onPick(nx * map.span - map.half, ny * map.span - map.half);
    };
    const down = (e) => {
        const p = ptr.current; p.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (p.pts.size === 1) p.moved = false;
        if (p.pts.size === 2) { const [a, b] = [...p.pts.values()]; p.pinch = Math.hypot(a.x - b.x, a.y - b.y); p.moved = true; }
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    };
    const move = (e) => {
        const p = ptr.current, o = p.pts.get(e.pointerId); if (!o) return;
        const dx = e.clientX - o.x, dy = e.clientY - o.y;
        if (p.pts.size === 1) {
            if (!p.moved && Math.hypot(dx, dy) < 7) return;
            p.moved = true; o.x = e.clientX; o.y = e.clientY; panBy(dx, dy);
        } else if (p.pts.size === 2) {
            o.x = e.clientX; o.y = e.clientY;
            const [a, b] = [...p.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = box.current.getBoundingClientRect();
            if (p.pinch > 0 && d > 0) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / p.pinch);
            p.pinch = d;
        }
    };
    const up = (e) => {
        const p = ptr.current, had = p.pts.has(e.pointerId); p.pts.delete(e.pointerId);
        if (had && p.pts.size === 0 && !p.moved && e.type === 'pointerup') tap(e.clientX, e.clientY);
    };
    const btnZoom = (f) => { const W = box.current.clientWidth; zoomAt(W / 2, W / 2, f); };
    const empty = !map.lifts.length && !map.pistes.length;
    const price = sel >= 0 && L ? L.prices[sel] : 0, canBuy = sel >= 0 && L && L.buyable[sel] && money >= price;
    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(6,10,18,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 'calc(10px + env(safe-area-inset-top, 0px)) 10px calc(10px + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#0b1220', color: '#e8eef6', borderRadius: 18, padding: 12, boxSizing: 'border-box',
                width: 'min(calc(100vw - 20px), calc(100dvh - 190px))', maxWidth: 860, boxShadow: '0 10px 40px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, padding: '0 4px' }}>
                    <span style={{ flex: 1, fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>Pistenplan{title ? ' · ' + title : ''}</span>
                    <button onClick={onClose} title="Schließen" style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#e8eef6', borderRadius: 999, width: 32, height: 32, padding: 0, lineHeight: '32px', fontSize: 18, cursor: 'pointer' }}>×</button>
                </div>
                <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                     style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', overflow: 'hidden', borderRadius: 10, touchAction: 'none', cursor: view.z > 1 ? 'grab' : 'pointer', userSelect: 'none', WebkitUserSelect: 'none' }}>
                    <canvas ref={ref} width={PX} height={PX}
                            style={{ width: '100%', height: '100%', display: 'block', transformOrigin: '0 0', transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }} />
                    <div onPointerDown={(e) => e.stopPropagation()} style={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button style={zbtn} title="Hineinzoomen" onClick={() => btnZoom(1.5)}>+</button>
                        <button style={{ ...zbtn, opacity: view.z > 1 ? 1 : 0.45 }} title="Herauszoomen" onClick={() => btnZoom(1 / 1.5)}>−</button>
                    </div>
                </div>
                {sel >= 0 && L ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, padding: '0 4px', minHeight: 44 }}>
                        <div style={{ flex: 1, fontSize: 12.5, lineHeight: 1.4 }}>
                            {L.buyable[sel] ? <>{sel === L.peak ? <><b>{L.names[sel]}</b>, der höchste Gipfel. {peakLine(L)}</> : L.names?.[sel] ? <><b>{L.names[sel]}</b> im Tal, {fmt(L.rent[sel])} Pacht am Tag</> : 'Grundstück'} · <b>{L.sizes[sel]} %</b> eines mittleren Stücks · <b>{fmt(price)}</b>{money < price ? ' – dafür reicht das Geld noch nicht.' : ''}</>
                                : L.his?.[sel] ? `${L.names?.[sel] ? 'Der Grund von ' + L.names[sel] : 'Dieses Stück'} gehört Protzmann. Wer zuerst kauft, hat den Platz.`
                                : 'Dieses Stück grenzt nicht an dein Gebiet. Kaufe zuerst ein Nachbarstück.'}
                        </div>
                        {L.buyable[sel] && (
                            <button disabled={!canBuy} onClick={() => { if (onBuy(sel)) setSel(-1); }} style={{ flex: 'none', padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 800,
                                border: 'none', color: '#10141b', background: canBuy ? '#f7c81e' : 'rgba(255,255,255,0.25)', opacity: canBuy ? 1 : 0.6, cursor: canBuy ? 'pointer' : 'default' }}>Kaufen</button>
                        )}
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 11.5, marginTop: 10, padding: '0 4px', opacity: 0.9 }}>
                            <Key col={DIFF.blue}>leicht</Key><Key col={DIFF.red}>mittel</Key><Key col="#3a3f48">schwer</Key>
                            <Key col="#9aa0a8">Bahn</Key><Key col="#b0621a" dash>Loipe</Key><Key col="#8a909a">Straße</Key><Key col="#d6961a" dash>Grundgrenze</Key>
                        </div>
                        <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 6, padding: '0 4px', lineHeight: 1.4 }}>
                            {empty ? 'Noch gibt es weder Bahn noch Piste – was du baust, erscheint hier. ' : ''}Antippen führt die Kamera an die Stelle.{L ? ' Gelb getönte Stücke kannst du kaufen: antippen.' : ''} Zoomen mit Mausrad oder zwei Fingern.
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
