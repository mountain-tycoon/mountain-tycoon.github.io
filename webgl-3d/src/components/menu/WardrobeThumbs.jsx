import React, { useEffect, useRef } from 'react';
import { drawPattern, drawSkiDesign } from '../../webgl/Patterns2D.js';

// ============================================================
// VORSCHAUBILDER DER ANKLEIDE: jedes Stück wird aus Schnitt, Farben und Muster gezeichnet (Canvas, 96er-Feld) –
// Jacke, Shell, Weste, Strick, T-Shirt, Hemd, Rennanzug, Hose, Schuh, Handschuh, Helm, Mützen, Brillen, Ski.
// ============================================================
const css = (n) => '#' + ((n ?? 0) >>> 0).toString(16).padStart(6, '0');
const P = (d) => new Path2D(d);
const BODY = {
    jacket: P('M34 14Q48 21 62 14L70 19Q71 50 70 82Q48 87 26 82Q25 50 26 19Z'), loose: P('M33 13Q48 21 63 13L72 18Q75 50 74 87Q48 92 22 87Q21 50 24 18Z'),
    slim: P('M36 14Q48 20 60 14L68 19Q66 48 67 80Q48 84 29 80Q30 48 28 19Z'), tee: P('M36 15Q48 25 60 15L70 19Q69 50 69 83Q48 86 27 83Q27 50 26 19Z')
};
const SLEEVE = { long: ['M27 19Q17 23 13 45L8 76Q13 80 20 78L27 48Z', 'M69 19Q79 23 83 45L88 76Q83 80 76 78L69 48Z'].map(P), wide: ['M25 18Q13 23 9 46L5 78Q12 83 20 80L25 50Z', 'M71 18Q83 23 87 46L91 78Q84 83 76 80L71 50Z'].map(P), short: ['M27 19Q17 23 12 39Q18 45 25 46L28 38Z', 'M69 19Q79 23 84 39Q78 45 71 46L68 38Z'].map(P) };
const tile = (kind, c0, a, b) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = css(c0); x.fillRect(0, 0, 128, 128); drawPattern(x, kind, css(c0), css(a), css(b), 128); return c; };
const patOf = (x, kind, c0, a, b, size, ox = 0, oy = 0) => { const p = x.createPattern(tile(kind, c0, a, b), 'repeat'); p.setTransform(new DOMMatrix().translate(ox, oy).scale(size / 128)); return p; };
const shade = (x, path) => { x.save(); x.clip(path); const g = x.createLinearGradient(10, 0, 88, 0); g.addColorStop(0, 'rgba(0,0,0,0.26)'); g.addColorStop(0.3, 'rgba(255,255,255,0.12)'); g.addColorStop(0.62, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); x.restore(); };
const fill = (x, path, c) => { x.fillStyle = typeof c === 'number' ? css(c) : c; x.fill(path); shade(x, path); };
const line = (x, d, c, w = 1.2) => { x.strokeStyle = c; x.lineWidth = w; x.stroke(P(d)); };
const HAWAII = (x, path, f) => { x.save(); x.clip(path); for (let i = 0; i < 17; i++) { const cx = 12 + (i * 37) % 76, cy = 18 + (i * 23) % 70; x.fillStyle = css(i % 3 ? f.panel : f.trim); for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + Math.cos(k * 1.2566) * 3.4, cy + Math.sin(k * 1.2566) * 3.4, 3.1, 2, k * 1.2566, 0, 6.3); x.fill(); } } x.restore(); };

function drawTop(x, f) {
    const t = f.torso, tee = t === 'tee', shirt = t === 'shirt', knit = t === 'sweater', suit = t === 'suit', vest = t === 'vest', loose = f.fit === 'loose';
    const b = tee || shirt ? BODY.tee : loose ? BODY.loose : suit || f.fit === 'tight' ? BODY.slim : BODY.jacket, sl = tee || shirt ? SLEEVE.short : loose ? SLEEVE.wide : SLEEVE.long;
    let main = f.jacket;
    if (f.pattern && f.pattern !== 'knit' && f.pattern !== 'hawaii') main = f.pattern === 'fade' ? (() => { const g = x.createLinearGradient(0, 86, 0, 14); g.addColorStop(0, css(f.jacket)); g.addColorStop(0.5, css(f.panel)); g.addColorStop(1, css(f.trim)); return g; })()
        : patOf(x, f.pattern, f.jacket, f.panel, f.trim, { check: 30, argyle: 38, hex: 36, sunset: 74, stripes: 74, bolt: 74, speed: 66 }[f.pattern] || 54, f.pattern === 'sunset' ? 11 : 0, f.pattern === 'check' ? 0 : 14);
    for (const s of sl) { fill(x, s, vest ? f.under : f.sleeve ?? main); if (shirt) HAWAII(x, s, f); }
    if (!tee && !shirt) for (const [cx, cy] of loose ? [[12.5, 78.5], [83.5, 78.5]] : [[14, 75], [82, 75]]) { x.fillStyle = css(knit ? f.jacket : f.panel); x.save(); x.translate(cx, cy); x.rotate(cx < 48 ? 0.16 : -0.16); x.fillRect(-7, -2, 14, 5); x.restore(); }
    if (shirt) { fill(x, b, f.under ?? 0xf4f2ec); for (const d of ['M36 15L27 19Q27 50 27 83Q34 85 40 85Q41 50 44 24Z', 'M60 15L69 19Q69 50 69 83Q62 85 56 85Q55 50 52 24Z'].map(P)) { fill(x, d, f.jacket); HAWAII(x, d, f); } return; }
    fill(x, b, main);
    x.save(); x.clip(b);
    if (f.yoke !== undefined && !f.pattern) { x.fillStyle = css(f.yoke); x.fillRect(10, 8, 76, 27); }
    if (knit && f.pattern === 'knit') { for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { x.fillStyle = css(r % 2 ? f.trim : f.panel); const cx = 22 + i * 6.6, cy = 26 + r * 6; x.beginPath(); x.moveTo(cx, cy - 2.6); x.lineTo(cx + 2.6, cy); x.lineTo(cx, cy + 2.6); x.lineTo(cx - 2.6, cy); x.fill(); } }
    if (f.bands) { x.fillStyle = css(f.trim); for (let i = 0; i < f.bands; i++) x.fillRect(10, 42 + i * 8, 76, 4); }
    if ((t === 'jacket' && !loose && f.fit !== 'tight') || vest) for (let y = 26; y < 86; y += 9) line(x, `M18 ${y}Q48 ${y + 5} 78 ${y}`, 'rgba(0,0,0,0.26)', 1.4);
    if (knit) { x.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = 22; i < 76; i += 2.6) x.fillRect(i, 78, 1, 8); }
    x.restore();
    if (!knit && !tee) { line(x, 'M48 19V84', css(f.panel), 2.2); line(x, 'M48 19V84', css(f.trim), 0.8); }
    if (loose && !vest) { fill(x, P('M32 15Q34 4 48 4Q62 4 64 15Q48 25 32 15Z'), typeof main === 'number' ? f.yoke ?? main : f.trim); fill(x, P('M39 14Q41 9 48 9Q55 9 57 14Q48 19 39 14Z'), 0x15181d); line(x, 'M30 62L38 60M66 62L58 60', css(f.trim), 2); }
    else if (tee) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fill(P('M37 15Q48 25 59 15Q48 20 37 15Z')); }
    else { x.fillStyle = css(knit ? f.jacket : f.panel); x.fill(P('M37 15Q38 9 48 9Q58 9 59 15Q48 22 37 15Z')); shade(x, P('M37 15Q38 9 48 9Q58 9 59 15Q48 22 37 15Z')); }
}
function drawPants(x, f) {
    const w = f.fit === 'loose' ? 5 : f.fit === 'tight' ? -4 : 0, p = P(`M${30 - w * 0.4} 10H${66 + w * 0.4}L${72 + w} 88H${53 - w * 0.3}L48 38L${43 + w * 0.3} 88H${24 - w}Z`);
    fill(x, p, f.pantsPattern ? patOf(x, f.pantsPattern, f.pants, f.knee, f.pantsB ?? f.knee, f.pantsPattern === 'check' ? 28 : 50) : f.pants);
    if (!f.pantsPattern) { x.save(); x.clip(p); x.fillStyle = css(f.knee); x.beginPath(); x.ellipse(34, 53, 7, 10, 0, 0, 6.3); x.ellipse(62, 53, 7, 10, 0, 0, 6.3); x.fill(); x.restore(); }
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(30 - w * 0.4, 10, 36 + w * 0.8, 5); line(x, 'M48 15V38', 'rgba(0,0,0,0.35)');
}
function drawBoot(x, f) {
    const s = P('M34 10L60 14L62 48Q80 56 84 66V78H24Q22 60 28 48Z'); fill(x, s, f.boot);
    fill(x, P('M33 8L61 12L60 22L32 18Z'), f.bootDark); x.fillStyle = css(f.bootDark); x.fillRect(22, 77, 64, 8);
    for (const [a, b] of [[30, 30], [32, 41], [42, 55], [50, 65]]) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.save(); x.translate(a + 12, b); x.rotate(b > 50 ? 0.35 : 0.1); x.fillRect(-10, -2, 32, 4); x.fillStyle = '#c9ced4'; x.fillRect(12, -3, 10, 6); x.restore(); }
}
function drawGlove(x, f) {
    fill(x, P('M34 44V20Q34 14 38.500 14Q43 14 43 20V14Q43 8 47.500 8Q52 8 52 14V18Q52 12 56.500 12Q61 12 61 18V24Q62 19 66 20Q70 21 69 27L67 60H34L22 46Q18 38 24 36Q29 36 34 44Z'), f.glove);
    fill(x, P('M32 60H69L73 86Q50 91 28 86Z'), f.cuff ?? f.glove); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(32, 59, 37, 4); for (const px of [43, 52, 61]) line(x, `M${px} 22V36`, 'rgba(0,0,0,0.28)');
}
function drawHat(x, f) {
    const s = f.hatStyle;
    if (f.head === 'helmet') {
        const h = P('M14 56Q12 16 48 14Q84 16 82 56L78 66Q70 66 68 56Q48 48 28 56Q26 66 18 66Z'); fill(x, h, f.headCol); x.save(); x.clip(h); x.fillStyle = css(f.headTrim); x.fillRect(43, 10, 10, 44); x.restore();
        for (const px of [30, 60]) { x.fillStyle = 'rgba(0,0,0,0.5)'; x.fill(P(`M${px} 26H${px + 6}V38H${px}Z`)); } line(x, 'M20 66Q30 88 48 88Q66 88 76 66', '#15181d', 3); fill(x, P('M16 54Q24 52 28 58L26 74Q16 74 16 64ZM80 54Q72 52 68 58L70 74Q80 74 80 64Z'), 0x22262d); return;
    }
    if (f.head === 'headband') { const b = P('M12 42Q48 32 84 42V64Q48 54 12 64Z'); fill(x, b, f.headCol); x.save(); x.clip(b); x.fillStyle = css(f.headTrim); x.fillRect(0, 48, 96, 5); x.restore(); return; }
    if (f.head === 'trucker' || f.head === 'cap') { fill(x, P('M22 58Q20 24 48 22Q76 24 74 58Z'), f.headCol); x.save(); x.clip(P('M22 58Q20 24 48 22Q76 24 74 58Z')); x.fillStyle = css(f.headTrim); x.fill(P('M34 58Q34 26 48 22Q62 26 62 58Z')); x.restore(); fill(x, P('M18 58Q48 50 78 58Q84 68 74 72Q48 60 22 72Q12 68 18 58Z'), f.headCol); return; }
    const tall = s === 'slouch', b = P(tall ? 'M20 60Q18 24 44 14Q66 4 76 22Q82 34 76 60Z' : s === 'fisher' ? 'M24 48Q24 20 48 20Q72 20 72 48Z' : 'M20 60Q18 20 48 18Q78 20 76 60Z'); fill(x, b, f.headCol);
    x.save(); x.clip(b); if (s === 'rings') { x.fillStyle = css(f.headTrim); for (let y = 24; y < 60; y += 12) x.fillRect(10, y, 76, 6); } if (s === 'flap') { x.fillStyle = css(f.headTrim); for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(16 + i * 9, 50); x.lineTo(20.5 + i * 9, 40); x.lineTo(25 + i * 9, 50); x.fill(); } } for (let i = 20; i < 78; i += 5) line(x, `M${i} 10V62`, 'rgba(0,0,0,0.13)', 1.5); x.restore();
    if (s === 'flap') { fill(x, P('M18 58H34L30 80Q24 84 20 78ZM78 58H62L66 80Q72 84 76 78Z'), f.headCol); line(x, 'M25 80V92M71 80V92', css(f.headTrim), 2.4); }
    if (s !== 'flap') { const r = s === 'fisher' ? P('M20 44H76V62H20Z') : P('M17 56H79V74H17Z'); fill(x, r, s === 'rings' || f.head === 'bobble' ? f.headTrim : f.headCol); x.save(); x.clip(r); for (let i = 18; i < 80; i += 4) line(x, `M${i} 40V78`, 'rgba(0,0,0,0.2)', 1.3); x.restore(); if (f.head !== 'bobble') { x.fillStyle = css(f.headTrim); x.fillRect(56, s === 'fisher' ? 49 : 61, 11, 8); } }
    if (f.head === 'bobble') { x.fillStyle = css(f.headTrim); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 2 + (i % 5) * 1.7; x.beginPath(); x.arc(48 + Math.cos(a) * q, 13 + Math.sin(a) * q, 3.4, 0, 6.3); x.fill(); } }
}
function drawSpecs(x, f) {
    if (f.eyes === 'none') { x.strokeStyle = 'rgba(232,238,246,0.4)'; x.lineWidth = 3; x.beginPath(); x.arc(48, 48, 20, 0, 6.3); x.moveTo(34, 62); x.lineTo(62, 34); x.stroke(); return; }
    const glas = (d) => { const p = P(d); x.fillStyle = css(f.lens); x.fill(p); x.save(); x.clip(p); const g = x.createLinearGradient(0, 28, 20, 70); g.addColorStop(0, 'rgba(255,255,255,0.65)'); g.addColorStop(0.4, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); x.restore(); return p; };
    x.lineJoin = 'round';
    if (f.eyes === 'goggles') { fill(x, P('M2 40H94V56H2Z'), f.strap); const r = P('M16 34Q48 24 80 34Q86 48 78 64Q66 72 56 62Q48 56 40 62Q30 72 18 64Q10 48 16 34Z'); x.fillStyle = '#14171c'; x.fill(r); x.strokeStyle = '#14171c'; x.lineWidth = 4; x.stroke(r); glas('M19 37Q48 28 77 37Q82 48 75 61Q66 67 57 58Q48 52 39 58Q30 67 21 61Q14 48 19 37Z'); return; }
    const st = f.shadeStyle, w = st === 'aviator' || st === 'round' ? 2.6 : 5;
    const ds = st === 'shield' ? ['M10 38Q48 28 86 38Q86 56 74 60Q58 62 50 52H46Q38 62 22 60Q10 56 10 38Z'] : st === 'aviator' ? ['M12 38Q28 32 43 38Q44 56 32 64Q16 64 12 38Z', 'M84 38Q68 32 53 38Q52 56 64 64Q80 64 84 38Z']
        : st === 'round' ? ['M42 48A15 15 0 1 1 12 48A15 15 0 1 1 42 48Z', 'M84 48A15 15 0 1 1 54 48A15 15 0 1 1 84 48Z'] : ['M10 36H44Q45 56 38 60H20Q11 58 10 36Z', 'M86 36H52Q51 56 58 60H76Q85 58 86 36Z'];
    for (const d of ds) { const p = glas(d); x.strokeStyle = css(f.strap); x.lineWidth = w; x.stroke(p); } if (ds.length > 1) line(x, st === 'aviator' ? 'M42 37H54M43 44H53' : 'M42 44Q48 40 54 44', css(f.strap), w);
}
function drawSkis(x, f) {
    const one = document.createElement('canvas'); one.width = 64; one.height = 512; const q = one.getContext('2d'); q.fillStyle = css(f.ski); q.fillRect(0, 0, 64, 512);
    drawSkiDesign(q, f.skiDesign && f.skiDesign !== 'wedge' ? f.skiDesign : 'bands', css(f.ski), css(f.skiTop), css(f.pole), 64, 512);
    const s = P('M-7 -42Q-7 -50 0 -50Q7 -50 7 -42Q4.500 -10 5 0Q4.500 20 7 44H-7Q-4.500 20 -5 0Q-4.500 -10 -7 -42Z');
    for (const [cx, r] of [[36, 0.2], [60, 0.2]]) { x.save(); x.translate(cx, 49); x.rotate(r); x.scale(0.98, 0.98); x.save(); x.clip(s); x.drawImage(one, -7, -50, 14, 96); const g = x.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.fillRect(-8, -52, 16, 104); x.restore(); x.fillStyle = '#14171c'; x.fillRect(-4.5, 0, 9, 16); x.restore(); }
}
const DRAW = { top: drawTop, pants: drawPants, boots: drawBoot, glove: drawGlove, hat: drawHat, specs: drawSpecs, ski: drawSkis };

/** Vorschaubild eines Stücks. `f` = Felder des Stücks in seiner Farbstellung. */
export default function Thumb({ slot, f, size = 72 }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current; if (!c) return;
        const k = Math.min(3, window.devicePixelRatio || 1); c.width = c.height = Math.round(size * k);
        const x = c.getContext('2d'); x.setTransform(c.width / 96, 0, 0, c.height / 96, 0, 0); x.clearRect(0, 0, 96, 96);
        DRAW[slot](x, f);
    }, [slot, f, size]);
    return <canvas ref={ref} style={{ width: size, height: size, display: 'block' }} aria-hidden="true" />;
}
