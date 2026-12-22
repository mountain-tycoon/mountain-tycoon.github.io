// ============================================================
// MUSTER als Zeichenbefehle (Canvas 2D) – für Oberteile und Hosen (SkiBody.js), für die Skioberseite (SkiFigure.js) und,
// verkleinert, für die Vorschaubilder der Ankleide. Alles fest gewürfelt (gleiches Muster bei jedem Start), Stoffmuster
// setzen sich an den Rändern nahtlos fort. Keine nachgebauten Dekore echter Hersteller.
// ============================================================
const dice = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/** Eine Form neunmal versetzt zeichnen, damit sie über den Kachelrand läuft. */
const wrap = (x, W, cx, cy, r, fn) => { for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) if (cx + ox > -r && cx + ox < W + r && cy + oy > -r && cy + oy < W + r) { x.save(); x.translate(cx + ox, cy + oy); fn(); x.restore(); } };
const blob = (x, rnd, r, n = 9) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = r * (0.55 + rnd() * 0.65); p.push([Math.cos(a) * q * 1.25, Math.sin(a) * q * 0.8]); } return p; };
const smooth = (x, p) => { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = m(p[p.length - 1], p[0]); x.beginPath(); x.moveTo(...s); p.forEach((q, i) => { const e = m(q, p[(i + 1) % p.length]); x.quadraticCurveTo(q[0], q[1], e[0], e[1]); }); x.closePath(); };
const poly = (x, ...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };

/** Stoffmuster in eine quadratische Kachel (Kante W): Grund `c0` ist schon gemalt, `a` und `b` sind die Musterfarben. Oben = Hals. */
export function drawPattern(x, kind, c0, a, b, W) {
    const u = W / 256;
    if (kind === 'camo' || kind === 'splat') {
        const rnd = dice(kind === 'camo' ? 4711 : 991);
        if (kind === 'camo') for (const [col, n, r] of [[a, 11, 40], [b, 8, 27], [c0, 6, 17]]) for (let i = 0; i < n; i++) { const p = blob(x, rnd, r * u); x.fillStyle = col; wrap(x, W, rnd() * W, rnd() * W, 70 * u, () => { smooth(x, p); x.fill(); }); }
        else for (let i = 0; i < 15; i++) {
            const r = (6 + rnd() * rnd() * 26) * u, p = blob(x, rnd, r, 11), col = i % 2 ? a : b, dr = [...Array(7)].map(() => { const t = rnd() * 6.283, q = r * (1.3 + rnd() * 1.5); return [Math.cos(t) * q, Math.sin(t) * q, r * (0.06 + rnd() * 0.16)]; }), len = r * (0.8 + rnd() * 1.6);
            x.fillStyle = col; wrap(x, W, rnd() * W, rnd() * W, 90 * u, () => { smooth(x, p); x.fill(); for (const [px, py, q] of dr) { x.beginPath(); x.arc(px, py, q, 0, 6.3); x.fill(); } x.fillRect(-r * 0.1, 0, r * 0.2, len); x.beginPath(); x.arc(0, len, r * 0.15, 0, 6.3); x.fill(); });
        }
    } else if (kind === 'topo') {
        // Höhenlinien einer kleinen, sich wiederholenden Berglandschaft
        const H = (px, py) => { const p = px / W * 6.283, q = py / W * 6.283; return Math.sin(p + 0.6 * Math.sin(q)) + Math.cos(q * 2 + 0.8 * Math.sin(p)) * 0.6 + 0.5 * Math.sin(p * 2 - q); };
        const N = 64, s = W / N;
        for (let L = -8; L <= 8; L++) {
            const lv = L * 0.25; x.strokeStyle = L % 4 ? a : b; x.lineWidth = (L % 4 ? 2 : 3.6) * u; x.beginPath();
            for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
                const v = [H(i * s, j * s), H((i + 1) * s, j * s), H((i + 1) * s, (j + 1) * s), H(i * s, (j + 1) * s)], P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], hit = [];
                for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if ((v[k] < lv) !== (v[m] < lv)) { const t = (lv - v[k]) / (v[m] - v[k]); hit.push([(P[k][0] + (P[m][0] - P[k][0]) * t) * s, (P[k][1] + (P[m][1] - P[k][1]) * t) * s]); } }
                for (let k = 0; k + 1 < hit.length; k += 2) { x.moveTo(...hit[k]); x.lineTo(...hit[k + 1]); }
            }
            x.stroke();
        }
    } else if (kind === 'fade') {
        const g = x.createLinearGradient(0, W, 0, 0); g.addColorStop(0, c0); g.addColorStop(0.5, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, W);
    } else if (kind === 'stripes') {
        const row = (y, h, col) => { x.fillStyle = col; x.fillRect(0, y * u, W, h * u); };
        row(40, 34, a); row(80, 34, b); row(120, 14, a); row(140, 6, b);
    } else if (kind === 'bolt') {
        const z = (y, h, col) => { x.fillStyle = col; const n = 4, w = W / n; x.beginPath(); for (let i = 0; i <= n; i++) { x.lineTo(i * w, (y + 30) * u); x.lineTo((i + 0.36) * w, y * u); x.lineTo((i + 0.5) * w, (y + 24) * u); x.lineTo((i + 0.8) * w, (y - 10) * u); } for (let i = n; i >= 0; i--) { x.lineTo((i + 0.8) * w, (y - 10 + h) * u); x.lineTo((i + 0.5) * w, (y + 24 + h) * u); x.lineTo((i + 0.36) * w, (y + h) * u); x.lineTo(i * w, (y + 30 + h) * u); } x.closePath(); x.fill(); };
        z(66, 24, a); z(106, 11, b); z(130, 5, a);
    } else if (kind === 'speed') {
        const s = (x0, w, col) => { x.fillStyle = col; for (const o of [-W, 0, W]) poly(x, [x0 * u + o, W], [(x0 + w) * u + o, W], [(x0 + w * 0.35 + 90) * u + o, 0], [(x0 + 90) * u + o, 0]); };
        s(20, 34, a); s(66, 12, b); s(90, 7, a); s(150, 20, b); s(182, 8, a);
    } else if (kind === 'hex') {
        const rnd = dice(77), nx = 12, ny = 10, dx = W / nx, dy = W / ny, R = dx / 1.5 * 0.86;         // gerade Spaltenzahl, damit die Kachel aufgeht
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
            const q = rnd(); x.fillStyle = q < 0.3 ? b : a; x.globalAlpha = q < 0.62 ? 0.95 : 0.35;
            wrap(x, W, (i + 0.5) * dx, (j + (i % 2 ? 0.75 : 0.25)) * dy, R, () => { x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(Math.cos(k * 1.0472) * R, Math.sin(k * 1.0472) * R); x.closePath(); x.fill(); });
        }
        x.globalAlpha = 1;
    } else if (kind === 'check') {
        x.globalAlpha = 0.55; x.fillStyle = a; for (const p of [0, 128]) { x.fillRect(p * u, 0, 56 * u, W); x.fillRect(0, p * u, W, 56 * u); } x.globalAlpha = 0.85; x.fillStyle = b; for (const p of [90, 218]) { x.fillRect(p * u, 0, 5 * u, W); x.fillRect(0, p * u, W, 5 * u); } x.globalAlpha = 1;
    } else if (kind === 'argyle') {
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? b : a; const cx = (i * 128 + 64) * u, cy = (j * 128 + 64) * u; poly(x, [cx, cy - 62 * u], [cx + 44 * u, cy], [cx, cy + 62 * u], [cx - 44 * u, cy]); }
        x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2 * u; x.setLineDash([7 * u, 5 * u]); for (let k = -2; k < 5; k++) { x.beginPath(); x.moveTo(k * 128 * u, 0); x.lineTo((k + 1.42) * 128 * u, W); x.moveTo(k * 128 * u, W); x.lineTo((k + 1.42) * 128 * u, 0); x.stroke(); } x.setLineDash([]);
    } else if (kind === 'sunset') {
        // Druck auf der Brust: Sonne in Streifen hinter einem Kamm
        const cx = W / 2, cy = 92 * u, R = 50 * u; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 6.3); x.clip(); x.fillStyle = a; x.fillRect(0, 0, W, W); x.fillStyle = c0; for (let i = 0; i < 5; i++) x.fillRect(0, cy + (4 + i * 10) * u, W, (2 + i * 1.1) * u); x.restore();
        x.fillStyle = b; poly(x, [cx - 70 * u, 146 * u], [cx - 32 * u, 96 * u], [cx - 14 * u, 118 * u], [cx + 14 * u, 82 * u], [cx + 70 * u, 146 * u]); x.fillStyle = c0; poly(x, [cx + 14 * u, 82 * u], [cx + 27 * u, 97 * u], [cx + 14 * u, 103 * u], [cx + 6 * u, 95 * u]);
    }
}

/** Dekor der Skioberseite: Fläche W × H, oben = Schaufel. Grund ist gemalt; der Bereich für Schrift (66…236) wird danach überdeckt. */
export function drawSkiDesign(x, d, c0, a, b, W, H) {
    const m = W / 2; x.fillStyle = a;
    const sq = (y, kind) => { x.save(); x.translate(0, y); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.scale(0.5, 0.5); for (let j = 0; j * 128 < H; j++) { x.save(); x.translate(0, j * 256); drawPattern(x, kind, c0, a, b, 256); x.restore(); } x.restore(); };
    if (d === 'split') { x.fillRect(m, 0, m, H); }
    else if (d === 'bands') { for (const [y, h, c] of [[0, 26, a], [32, 12, b], [260, 20, a], [286, 10, b], [H - 90, 60, a], [H - 24, 24, b]]) { x.fillStyle = c; x.fillRect(0, y, W, h); } }
    else if (d === 'speed') { for (const [y, h, c] of [[-10, 40, a], [48, 10, a], [250, 40, a], [300, 14, b], [326, 60, a], [404, 8, a], [430, 90, a]]) { x.fillStyle = c; poly(x, [0, y + 34], [W, y], [W, y + h], [0, y + h + 34]); } }
    else if (d === 'chevron') { for (let i = 0; i < 9; i++) { const y = i < 3 ? i * 20 : 200 + i * 26; x.globalAlpha = i < 3 ? 1 : 0.35 + i * 0.07; poly(x, [0, y + 26], [m, y], [W, y + 26], [W, y + 38], [m, y + 12], [0, y + 38]); } x.globalAlpha = 1; }
    else if (d === 'peaks') { for (const [y, c, s] of [[330, a, 1], [400, b, 0.8], [470, a, 0.6]]) { x.fillStyle = c; poly(x, [0, y + 60 * s], [W * 0.28, y], [W * 0.5, y + 34 * s], [W * 0.76, y - 16 * s], [W, y + 50 * s], [W, H], [0, H]); } x.fillStyle = a; poly(x, [0, 0], [W, 0], [W, 22], [W * 0.7, 48], [W * 0.45, 20], [W * 0.2, 40], [0, 24]); }
    else if (d === 'wave') { for (let i = 0; i < 3; i++) { x.fillStyle = i === 1 ? b : a; x.globalAlpha = 1 - i * 0.15; x.beginPath(); x.moveTo(0, 0); for (let y = 0; y <= H; y += 8) x.lineTo(m + (i - 1) * 18 + Math.sin(y / 42 + i * 0.7) * 13, y); for (let y = H; y >= 0; y -= 8) x.lineTo(m + (i - 1) * 18 + Math.sin(y / 42 + i * 0.7) * 13 + 8, y); x.closePath(); x.fill(); } x.globalAlpha = 1; }
    else if (d === 'flake' || d === 'star') { for (const [cx, cy, r] of d === 'flake' ? [[m, 30, 24], [14, 280, 16], [46, 325, 22], [18, 385, 26], [48, 445, 18], [16, 490, 15]] : [[m, 28, 24], [m, 280, 20], [m, 335, 16], [m, 382, 13], [m, 422, 10], [m, 455, 8], [m, 482, 6]]) { x.save(); x.translate(cx, cy); if (d === 'flake') { x.strokeStyle = a; x.lineWidth = 3.4; for (let k = 0; k < 6; k++) { x.rotate(1.0472); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, r); x.moveTo(0, r * 0.6); x.lineTo(r * 0.28, r * 0.9); x.moveTo(0, r * 0.6); x.lineTo(-r * 0.28, r * 0.9); x.stroke(); } } else { x.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? r * 0.42 : r; x.lineTo(Math.sin(k * 0.6283) * q, -Math.cos(k * 0.6283) * q); } x.closePath(); x.fill(); } x.restore(); } }
    else if (d === 'line') { x.fillRect(m - 1.5, 0, 3, H); x.fillRect(0, H - 60, W, 3); x.fillRect(0, H - 52, W, 8); x.beginPath(); x.arc(m, 34, 15, 0, 6.3); x.fill(); x.fillStyle = c0; x.beginPath(); x.arc(m, 34, 10, 0, 6.3); x.fill(); }
    else if (d === 'wood') { for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.09)'; x.fillRect(i * W / 5, 0, W / 5, H); } x.strokeStyle = 'rgba(40,20,5,0.28)'; x.lineWidth = 1; for (let i = 0; i < 22; i++) { const px = i * 3 + 1; x.beginPath(); for (let y = 0; y <= H; y += 16) x.lineTo(px + Math.sin(y / 60 + i) * 1.8, y); x.stroke(); } x.fillStyle = a; x.fillRect(0, 48, W, 4); x.fillRect(0, H - 70, W, 4); x.fillRect(0, H - 60, W, 10); }
    else if (d === 'sun') { const s = (cy, r) => { for (let k = 0; k < 12; k++) { x.save(); x.translate(m, cy); x.rotate(k * 0.5236); poly(x, [-r * 0.14, r * 1.15], [r * 0.14, r * 1.15], [0, r * 2.1]); x.restore(); } x.beginPath(); x.arc(m, cy, r, 0, 6.3); x.fill(); }; s(34, 13); for (let i = 0; i < 6; i++) { x.globalAlpha = 1 - i * 0.12; x.beginPath(); x.arc(m, H, 200 - i * 33, 0, 6.3); x.lineWidth = 12; x.strokeStyle = i % 2 ? b : a; x.stroke(); } x.globalAlpha = 1; }
    else if (d === 'race') { x.fillRect(0, 0, W, 60); x.fillRect(8, 60, 5, H); x.fillRect(W - 13, 60, 5, H); x.fillRect(0, H - 100, W, 4); x.fillStyle = c0; x.beginPath(); x.arc(m, 32, 17, 0, 6.3); x.fill(); }
    else sq(0, d);           // Stoffmuster auf dem Ski: splat, topo, hex, camo
}
