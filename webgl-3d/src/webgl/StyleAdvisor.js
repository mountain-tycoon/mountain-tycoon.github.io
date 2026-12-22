// ============================================================
// STILBERATUNG der Ankleide: bewertet, wie gut Farben zusammenpassen, und stellt ganze Looks zusammen.
// Gerechnet wird in OKLab (gleicher Abstand = gleich großer Unterschied fürs Auge). Regeln wie beim Anziehen:
// neutral geht zu allem, gleicher Ton oder Gegenfarbe passt, halb daneben beißt sich, ein wiederkehrender Akzent bindet.
// ============================================================
import { dress } from './SkiCatalog.js';

const cache = new Map();
/** 0xRRGGBB → { L, a, b, C, h } */
export function lab(hex) {
    let r = cache.get(hex); if (r) return r;
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const R = f(hex >> 16 & 255), G = f(hex >> 8 & 255), B = f(hex & 255);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    cache.set(hex, r = { L, a, b, C: Math.hypot(a, b), h: Math.atan2(b, a) * 180 / Math.PI });
    return r;
}
export const dist = (p, q) => { const x = lab(p), y = lab(q); return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b); };
/** Wie gut passen zwei Farben? 0…1 */
export function pair(p, q) {
    const x = lab(p), y = lab(q), n = Math.min(x.C, y.C);
    if (n < 0.045) return 0.72 + 0.16 * Math.min(1, Math.abs(x.L - y.L) / 0.5);                    // neutral geht immer, mit Kontrast besser
    let dh = Math.abs(x.h - y.h) % 360; if (dh > 180) dh = 360 - dh;
    const hue = dh < 22 ? 0.95 : dh < 40 ? 0.95 - (dh - 22) / 18 * 0.35 : dh < 105 ? 0.42 : dh < 140 ? 0.42 + (dh - 105) / 35 * 0.4 : 0.86;
    const soft = Math.min(1, n / 0.12);                                                               // gedeckte Farben verzeihen mehr
    return hue * soft + 0.75 * (1 - soft);
}
// Farben eines Stücks: die erste ist die Fläche, der Rest Akzente
const FACE = { top: ['jacket', 'yoke', 'sleeve', 'panel', 'trim', 'under'], pants: ['pants', 'knee', 'pantsB'], hat: ['headCol', 'headTrim'], specs: ['strap', 'lens'], boots: ['boot', 'bootDark'], glove: ['glove', 'cuff'], ski: ['ski', 'skiTop', 'pole'] };
export const colorsOf = (slot, f) => FACE[slot].map(k => f[k]).filter(v => typeof v === 'number');
/** Wertung 0…1 eines Stücks gegen das, was sonst getragen wird (`worn` = { slot: Farben[] }). */
export function match(slot, colors, worn) {
    let sum = 0, w = 0, tie = 0;
    for (const s of Object.keys(worn)) {
        if (s === slot || !worn[s] || !worn[s].length) continue;
        const k = s === 'top' ? 3 : s === 'pants' ? 2 : 1;
        sum += k * pair(colors[0], worn[s][0]); w += k;
        for (const a of colors) for (const b of worn[s]) if (lab(a).C > 0.06 && lab(b).C > 0.06 && dist(a, b) < 0.07) tie += k * 0.05;
    }
    return Math.min(1, (w ? sum / w : 0.7) * 0.85 + Math.min(0.15, tie));
}
/** Beste Farbstellung eines Stücks: { n, score } */
export function bestCol(slot, item, worn) {
    let n = 0, score = -1;
    (item.cols && item.cols.length ? item.cols : [null]).forEach((_, i) => { const s = match(slot, colorsOf(slot, dress(item, i)), worn); if (s > score) { score = s; n = i; } });
    return { n, score };
}

export const MOODS = [
    { id: 'chic', name: 'Elegant', text: 'ruhig, edel, wenige Farben' }, { id: 'sport', name: 'Sportlich', text: 'klare Farben, schmale Schnitte' }, { id: 'free', name: 'Freeride', text: 'weit und kräftig' },
    { id: 'warm', name: 'Hütte', text: 'Wolle, Strick, Erdtöne' }, { id: 'retro', name: 'Retro', text: 'wie auf alten Plakaten' }, { id: 'wild', name: 'Wild', text: 'Muster, Mut und Neon' }
];
const pickFrom = (list) => list[(Math.random() * list.length) | 0];
/**
 * Einen Look zusammenstellen: erst das Oberteil nach Stimmung (oder Marke), dann jedes weitere Teil so, dass die Farben passen.
 * `pool` = { slot: Stücke[] }, `keep` = { slot: { id, n } } bleibt (gesperrte Fächer), `last` = Ids des vorigen Looks (vermeiden).
 */
export function makeLook(pool, { mood = null, brand = null, keep = {}, last = [] } = {}) {
    const look = {}, worn = {};
    const fits = (it) => (!mood || (it.tags || []).includes(mood)) && (!brand || it.brand === brand);
    for (const slot of ['top', 'pants', 'hat', 'specs', 'boots', 'glove', 'ski']) {
        const list = pool[slot] || [];
        if (keep[slot]) { const it = list.find(i => i.id === keep[slot].id); look[slot] = { ...keep[slot] }; if (it) worn[slot] = colorsOf(slot, dress(it, keep[slot].n)); }
    }
    for (const slot of ['top', 'pants', 'hat', 'specs', 'boots', 'glove', 'ski']) {
        if (look[slot]) continue;
        const list = pool[slot] || []; if (!list.length) continue;
        let c;
        if (slot === 'top') {
            let l = list.filter(i => fits(i) && !last.includes(i.id)); if (!l.length) l = list.filter(fits); if (!l.length) l = list.filter(i => !mood || (i.tags || []).includes(mood)); if (!l.length) l = list;
            const it = pickFrom(l); c = { it, n: Math.floor(Math.random() * Math.max(1, it.cols ? it.cols.length : 1)) };
        } else {
            const all = [];
            for (const it of list) (it.cols && it.cols.length ? it.cols : [null]).forEach((_, n) => {
                let s = match(slot, colorsOf(slot, dress(it, n)), worn);
                if (mood && (it.tags || []).includes(mood)) s += 0.22;
                if (brand && it.brand === brand) s += 0.6;
                if (last.includes(it.id)) s -= 0.2;
                // zwei wilde Muster nur, wenn es wild sein soll
                if (slot === 'pants' && it.pantsPattern && worn.top && look.top && list && mood !== 'wild') { const t = (pool.top || []).find(q => q.id === look.top.id); if (t && t.pattern) s -= 0.4; }
                all.push({ it, n, s: s + Math.random() * 0.1 });
            });
            all.sort((a, b) => b.s - a.s); c = pickFrom(all.slice(0, 3));
        }
        look[slot] = { id: c.it.id, n: c.n }; worn[slot] = colorsOf(slot, dress(c.it, c.n));
    }
    return look;
}
