import React, { useEffect, useRef } from 'react';

/**
 * Pistenplan: gezeichnete Karte des Skigebiets (Relief mit Wald, Wasser und Gletscher, darüber Straßen, Loipen,
 * Pisten in ihrer Schwierigkeit, Bahnen mit Namen, Orte und Gipfel). Die Daten sind eine Momentaufnahme aus
 * `api.getMap()` der Szene. Antippen der Karte führt die Kamera an diese Stelle (`onPick(x, z)` in Weltpunkten).
 */
const DIFF = { blue: '#2f7fe0', red: '#e03a3a', black: '#16181d' };
const PX = 960;                                   // Kantenlänge der Zeichenfläche

/** Relief als Bild: Schnee mit Schummerung (Licht von Nordwest), Wald, Wasser, Eis; fremder Grund gedämpft. */
const relief = (map) => {
    const { N, lc, own, cell } = map;
    // Höhen leicht glätten: das grobe Raster ergäbe sonst kantige Schatten
    const h = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let a = 0, n = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < N && Y < N) { a += map.h[Y * N + X]; n++; } }
        h[y * N + x] = a / n;
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < h.length; i++) { if (h[i] < lo) lo = h[i]; if (h[i] > hi) hi = h[i]; }
    const at = (x, y) => h[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const dx = (at(x + 1, y) - at(x - 1, y)) / (2 * cell), dy = (at(x, y + 1) - at(x, y - 1)) / (2 * cell);
        const sh = Math.max(0.66, Math.min(1.06, 0.9 + (-dx - dy) * 0.3));        // Schummerung
        const up = (h[i] - lo) / Math.max(1e-6, hi - lo);
        const steep = Math.min(1, Math.hypot(dx, dy) / 1.1);
        let r = 236 + up * 14, g = 241 + up * 10, b = 248 + up * 6;                  // Schnee, oben heller
        if (steep > 0.55) { const k = (steep - 0.55) / 0.45 * 0.4; r += (128 - r) * k; g += (130 - g) * k; b += (138 - b) * k; }   // Fels
        const c = lc[i];
        if (c === 2) { r = 96; g = 160; b = 214; }
        else if (c === 8) { r = 196; g = 226; b = 240; }
        else if (c === 1 || c === 6) { r = 96; g = 132; b = 104; }
        else if (c === 5) { r = 132; g = 142; b = 112; }
        const s = c === 2 ? 1 : sh;
        const dim = own[i] ? 1 : 0.72;
        // Höhenlinien: feine dunklere Bänder
        const band = c !== 2 && Math.floor(h[i] / 2.2) !== Math.floor(at(x + 1, y) / 2.2) ? 0.9 : 1;
        d[i * 4] = Math.min(255, r * s * dim * band); d[i * 4 + 1] = Math.min(255, g * s * dim * band); d[i * 4 + 2] = Math.min(255, (b * s * band) * (own[i] ? 1 : 0.8)); d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
};

const draw = (cv, map) => {
    const ctx = cv.getContext('2d'), S = cv.width;
    const u = Math.max(1, Math.min(2.6, S / Math.max(1, cv.clientWidth) / 1.25));   // klein dargestellt (Handy) = größer zeichnen
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(relief(map), 0, 0, S, S);
    const P = (p) => [p[0] * S, p[1] * S];
    const line = (pts, col, w, dash) => {
        if (!pts || pts.length < 2) return;
        ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.strokeStyle = col; ctx.lineWidth = w * Math.sqrt(u); ctx.setLineDash(dash || []); ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
    };
    const label = (text, x, y0, size0, col = '#10141b', weight = 700, cy = y0) => {
        const size = size0 * u, y = cy + (y0 - cy) * u;
        ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
        ctx.fillStyle = col; ctx.fillText(text, x, y);
    };
    // Grenze des eigenen Grunds
    {
        const { N, own } = map, k = S / N;
        ctx.fillStyle = 'rgba(214,150,20,0.85)';
        for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
            const o = own[y * N + x];
            if (o !== own[y * N + x + 1] || o !== own[(y + 1) * N + x]) ctx.fillRect(x * k + k / 2, y * k + k / 2, k * 0.75, k * 0.75);
        }
    }
    map.roads.forEach((r) => { line(r, 'rgba(255,255,255,0.9)', 5); line(r, '#6d7480', 3); });
    map.loipen.forEach((l) => line(l, '#b0621a', 2.5, [7, 5]));
    map.pistes.forEach((p) => line(p.pts, 'rgba(255,255,255,0.95)', 7.5));
    map.pistes.forEach((p) => line(p.pts, DIFF[p.diff] || DIFF.blue, 4.5));
    ctx.fillStyle = '#5b4a3c';
    map.houses.forEach((p) => { const [x, y] = P(p); ctx.fillRect(x - 3, y - 3, 6, 6); });
    map.lifts.forEach((l) => {
        line([l.a, l.b], 'rgba(255,255,255,0.9)', 5); line([l.a, l.b], l.broken ? '#c2410c' : '#111', 2.2);
        for (const e of [l.a, l.b]) { const [x, y] = P(e); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = '#111'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    });
    map.lifts.forEach((l) => { if (!l.name) return; const [ax, ay] = P(l.a), [bx, by] = P(l.b); label(l.name, (ax + bx) / 2, (ay + by) / 2 - 11, 14, '#10141b', 700, (ay + by) / 2); });
    map.villages.forEach((v) => {
        const [x, y] = P(v.p);
        ctx.beginPath(); ctx.arc(x, y, v.main ? 7 : 5.5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#10141b'; ctx.stroke();
        label(v.name, x, y + (v.main ? 20 : 18), v.main ? 18 : 15, '#10141b', 800, y);
    });
    map.peaks.forEach((k) => {
        const [x, y] = P(k.p);
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); ctx.fillStyle = '#10141b'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
        label(k.name, x, y - 20, 15, '#10141b', 800, y); label(k.alt + ' m', x, y + 17, 12, '#3a4350', 600, y);
    });
};

const Key = ({ col, children, dash, dot }) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
        {dot ? <span style={{ width: 9, height: 9, borderRadius: 5, background: col, boxShadow: '0 0 0 1.5px #fff' }} />
            : <span style={{ width: 20, height: 0, borderTop: `3px ${dash ? 'dashed' : 'solid'} ${col}`, boxShadow: dash ? 'none' : '0 0 0 1px rgba(255,255,255,0.7)' }} />}
        {children}
    </span>
);

export default function MapPanel({ map, title, onClose, onPick }) {
    const ref = useRef(null);
    useEffect(() => { if (ref.current && map) draw(ref.current, map); }, [map]);
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    if (!map) return null;
    const pick = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
        onPick(nx * map.span - map.half, ny * map.span - map.half);
    };
    const empty = !map.lifts.length && !map.pistes.length;
    return (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(6,10,18,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 'calc(10px + env(safe-area-inset-top, 0px)) 10px calc(10px + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#0b1220', color: '#e8eef6', borderRadius: 18, padding: 12, boxSizing: 'border-box',
                width: 'min(calc(100vw - 20px), calc(100dvh - 150px))', maxWidth: 860, boxShadow: '0 10px 40px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, padding: '0 4px' }}>
                    <span style={{ flex: 1, fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>Pistenplan{title ? ' · ' + title : ''}</span>
                    <button onClick={onClose} title="Schließen" style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#e8eef6', borderRadius: 999, width: 32, height: 32, padding: 0, lineHeight: '32px', fontSize: 18, cursor: 'pointer' }}>×</button>
                </div>
                <canvas ref={ref} width={PX} height={PX} onClick={pick} title="Antippen: Kamera dorthin"
                        style={{ width: '100%', aspectRatio: '1 / 1', display: 'block', borderRadius: 10, cursor: 'pointer' }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 11.5, marginTop: 10, padding: '0 4px', opacity: 0.9 }}>
                    <Key col={DIFF.blue}>leicht</Key><Key col={DIFF.red}>mittel</Key><Key col="#3a3f48">schwer</Key>
                    <Key col="#9aa0a8">Bahn</Key><Key col="#b0621a" dash>Loipe</Key><Key col="#8a909a">Straße</Key><Key col="#d6961a" dash>Grundgrenze</Key>
                </div>
                <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 6, padding: '0 4px', lineHeight: 1.4 }}>
                    {empty ? 'Noch gibt es weder Bahn noch Piste – was du baust, erscheint hier. ' : ''}Antippen führt die Kamera an die Stelle.
                </div>
            </div>
        </div>
    );
}
