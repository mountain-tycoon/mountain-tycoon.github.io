/** Zeichnen der Gebietskarte (`api.getMap()`): genutzt vom Pistenplan (MapPanel) und von der Gebietsübersicht (AreaBrief). */
export const DIFF = { blue: '#2f7fe0', red: '#e03a3a', black: '#16181d' };
export const PX = 1440;                                  // Kantenlänge der Zeichenfläche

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

export const draw = (cv, map, sel, zoom = 1) => {
    const ctx = cv.getContext('2d'), S = cv.width;
    // klein dargestellt (Handy) = größer zeichnen; hineingezoomt = feiner, damit Schrift und Linien am Schirm gleich groß bleiben
    const u = Math.max(0.55, Math.min(2.6, S / Math.max(1, cv.clientWidth) / 1.25 / zoom));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (!map._relief) map._relief = relief(map);          // einmal je Momentaufnahme rechnen
    ctx.drawImage(map._relief, 0, 0, S, S);
    // Grundstücke: kaufbare zart gelb, das gewählte kräftig
    if (map.par && map.land && !map.land.all) {
        const { N, par } = map, k = S / N, L = map.land;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const id = par[y * N + x];
            if (id === sel) ctx.fillStyle = 'rgba(247,200,30,0.42)'; else if (L.his && L.his[id]) ctx.fillStyle = 'rgba(178,60,40,0.26)'; else if (L.buyable[id]) ctx.fillStyle = 'rgba(247,200,30,0.13)'; else continue;
            ctx.fillRect(x * k, y * k, k + 0.5, k + 0.5);
        }
        ctx.fillStyle = 'rgba(60,50,20,0.5)';
        for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
            const id = par[y * N + x];
            if ((id !== par[y * N + x + 1] || id !== par[(y + 1) * N + x]) && !(L.owned[id] && L.owned[par[y * N + x + 1]] && L.owned[par[(y + 1) * N + x]])) ctx.fillRect(x * k + k / 2, y * k + k / 2, k * 0.5, k * 0.5);
        }
    }
    const P = (p) => [p[0] * S, p[1] * S];
    const line = (pts, col, w, dash) => {
        if (!pts || pts.length < 2) return;
        ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.strokeStyle = col; ctx.lineWidth = w * Math.sqrt(u); ctx.setLineDash(dash || []); ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
    };
    const big = Math.max(1, Math.sqrt(u) * 1.25);          // Punkte der Orte wachsen auf kleinen Karten mit
    const label = (text, x, y0, size0, col = '#10141b', weight = 700, cy = y0) => {
        const size = size0 * u, y = cy + (y0 - cy) * u;
        ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(text).width / 2 + 6 * u; x = Math.max(w, Math.min(S - w, x));      // am Kartenrand nicht abschneiden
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
    (map.rodel || []).forEach((l) => line(l, '#7a4a1e', 2.5, [2, 4]));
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
        ctx.beginPath(); ctx.arc(x, y, (v.main ? 9 : 5.5) * big, 0, 7); ctx.fillStyle = v.main ? '#f7c81e' : '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#10141b'; ctx.stroke();
        label(v.name, x, y + (v.main ? 20 : 18), v.main ? 18 : 15, '#10141b', 800, y);
    });
    // Der Rivale: seine Bahnen und Pisten in Gold, die umkämpften Orte in der Farbe dessen, zu dem sie halten
    (map.rival || []).forEach((h) => {
        h.pistes.forEach((q) => { line(q, 'rgba(60,40,0,0.75)', 5.5); line(q, '#f0b22a', 3.4); });
        h.lifts.forEach((l) => { line([l.a, l.b], '#3a2600', 4); line([l.a, l.b], '#ffd257', 1.6, [5, 4]); });
    });
    (map.entries || []).forEach((e) => { const [x, y] = P(e); ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = '#10141b'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); });      // Kreisverkehre der Einfahrten
    (map.towns || []).forEach((t) => {
        const [x, y] = P(t.p);
        ctx.beginPath(); ctx.arc(x, y, 7 * big, 0, 7); ctx.fillStyle = t.side > 0 ? '#2f93dd' : t.side < 0 ? '#f0b22a' : '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#10141b'; ctx.stroke();
        if (!map.villages.some((v) => v.name === t.name)) label(t.name, x, y + 18, 15, '#10141b', 800, y);
    });
    (map.rival || []).slice(0, 1).forEach((h) => { if (h.at.every((q) => q > 0.02 && q < 0.98)) { const [x, y] = P(h.at); label('Protzmann', x, y - 14, 16, '#8a5a00', 800, y); } });
    map.peaks.forEach((k) => {
        const [x, y] = P(k.p);
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); ctx.fillStyle = '#10141b'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
        label(k.name, x, y - 20, 15, '#10141b', 800, y); label(k.alt + ' m', x, y + 17, 12, '#3a4350', 600, y);
    });
};
