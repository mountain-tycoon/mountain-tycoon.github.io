// Alben der aufgenommenen Stücke (TAPES in Music.js) und ihre Cover. Jede erfundene Band hat einen eigenen Bildstil,
// alle Stücke eines Albums tragen dasselbe Cover. Die Cover sind reines SVG aus Formeln (keine Bilddateien) –
// gebraucht im Spiel (Punkt „Musik“) und von tools/make-album.cjs für die Hörseite /album/.
// Neues Stück: in TAPES eintragen UND hier einem Album zuordnen (sonst landet es auf „Almrausch Tapes“).

export const ALBUMS = [
    { id: 'chromgipfel', title: 'Chromgipfel', artist: 'Funkhaus Lawine', year: 2026, style: 'chrome',
      blurb: 'Glänzender French House mit Roboterstimmen, Talkbox und Disco-Gitarre – Glitzer über dem Gletscher.',
      tracks: ['schneekristall', 'chromgipfel', 'sternenpiste', 'nachtgondel', 'pulverherz', 'laserlift'] },
    { id: 'gondeldub', title: 'Gondel-Dub', artist: 'Kabine 4', year: 2026, style: 'comic',
      blurb: 'Vier Leute, eine Kabine: Trip-Hop, Dub-Bass und eine Stimme wie durchs Megafon. Almrausch Tapes Vol. 2.',
      tracks: ['gondeldub', 'talstation', 'kuhfunk', 'sesselblues', 'bergfunk', 'firnjodler', 'schussfahrt', 'mondgondel', 'huettendub'] },
    { id: 'plastikinsel', title: 'Plastikinsel', artist: 'Kabine 4', year: 2026, style: 'island',
      blurb: 'Die zweite Platte der Kabine: schräge Synths, Spielzeugklavier und Funkgerät-Gesang auf einer Insel im Schnee.',
      tracks: ['plastikinsel', 'geisterbahn', 'wackelbeat', 'windrad', 'abendrot'] },
    { id: 'jodeltape', title: 'Jodel-Tape', artist: 'Sennerin Beats', year: 2026, style: 'polaroid',
      blurb: 'Lo-fi von der Alm: Zither, Knistern, Akkordeon-Schnipsel und der Jodler, mit dem alles anfing.',
      tracks: ['jodeltape', 'juchizer', 'brummjodler', 'morgentau', 'juchizer2', 'sennerin', 'nacht'] },
    { id: 'hoehenlinien', title: 'Höhenlinien', artist: 'Kurbelkabine', year: 2026, style: 'topo',
      blurb: 'Melodischer Progressive House zum Fahren – lange Bögen, tiefer Bass, kalte Luft.',
      tracks: ['bassgipfel', 'tiefschnee', 'pulver', 'kantenstrom', 'gletscher'] },
    { id: 'neonalm', title: 'Neon-Alm', artist: 'DJ Almöhi', year: 2026, style: 'neon',
      blurb: 'Achtziger-Glanz über der Hütte: Synthwave, Chillhop und ein Jodler im Neonlicht.',
      tracks: ['almtape', 'neonjodler'] },
    { id: 'stubenbeats', title: 'Stubenbeats', artist: 'Gamsbart Crew', year: 2026, style: 'stube',
      blurb: 'Hackbrett, Rhodes und Polka-Beat – Musik für die warme Stube nach dem letzten Lift.',
      tracks: ['hackbrett', 'stubenbeat'] },
];
const FALLBACK = { id: 'almrausch', title: 'Almrausch Tapes', artist: 'Verschiedene', year: 2026, style: 'tape', blurb: '', tracks: [] };

/** Album eines Stücks (nach Id). */
export const albumOf = (trackId) => ALBUMS.find((a) => a.tracks.includes(trackId)) || FALLBACK;

// ---------------------------------------------------------------------------------------------------------------
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (v) => v.toFixed(1);
const SANS = "'Arial Black', 'Helvetica Neue', Arial, sans-serif", SERIF = "Georgia, 'Times New Roman', serif", HAND = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive";
/** Bergkamm als geschlossener Pfad (unten bis zum Rand). */
function ridge(r, y0, amp, n, w = 1000, bottom = 1000) {
    let d = `M0 ${bottom} L0 ${f1(y0 - amp * 0.2 * r())}`;
    for (let i = 1; i <= n; i++) { const x = (i / n) * w + (i < n ? (r() - 0.5) * (w / n) * 0.5 : 0); d += ` L${f1(x)} ${f1(y0 - amp * (i % 2 ? 0.45 + 0.55 * r() : 0.1 + 0.3 * r()))}`; }
    return d + ` L${w} ${bottom} Z`;
}
const grain = (id, a = 0.14, seed = 3) => `<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${a} 0"/></filter>`;
const halftone = (id, col, gap = 18, rad = 4.2) => `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="${gap / 2}" cy="${gap / 2}" r="${rad}" fill="${col}"/></pattern>`;

// ---- Funkhaus Lawine: Chromberg mit Spiegelung, Glanzstern, Disco-Schrift ----
function chrome(a) {
    const steel = '<stop offset="0" stop-color="#ffffff"/><stop offset=".22" stop-color="#b9c1d0"/><stop offset=".42" stop-color="#f5f7fb"/><stop offset=".55" stop-color="#5d6576"/><stop offset=".72" stop-color="#e3e8f1"/><stop offset="1" stop-color="#8a93a6"/>';
    const peak = [500, 250], L = [130, 700], R = [870, 700], mid = [560, 700];
    const sparkle = (x, y, s, o) => `<path d="M${x} ${y - s} Q${x} ${y} ${x + s * 0.16} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s * 0.16} ${y} Q${x} ${y} ${x} ${y - s} Z M${x - s} ${y} Q${x} ${y} ${x} ${y - s * 0.16} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s * 0.16} Q${x} ${y} ${x - s} ${y} Z" fill="#fff" opacity="${o}"/>`;
    const r = rng(11), stars = Array.from({ length: 60 }, () => `<circle cx="${f1(r() * 1000)}" cy="${f1(r() * 640)}" r="${f1(0.6 + r() * 1.8)}" fill="#fff" opacity="${(0.2 + r() * 0.6).toFixed(2)}"/>`).join('');
    const mtn = `<path d="M${L} L${peak} L${mid} Z" fill="url(#st)"/><path d="M${peak} L${R} L${mid} Z" fill="url(#st2)"/>
<path d="M${peak} L${peak[0] - 70} 360 L${peak[0] - 20} 340 L${peak[0] + 10} 372 L${peak[0] + 64} 352 Z" fill="#fff" opacity=".85"/>`;
    return `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060b"/><stop offset=".62" stop-color="#1a1440"/><stop offset=".7" stop-color="#3b1d5c"/><stop offset="1" stop-color="#05060b"/></linearGradient>
<linearGradient id="st" x1="0" y1="0" x2="1" y2="1">${steel}</linearGradient>
<linearGradient id="st2" x1="1" y1="0" x2="0" y2="1">${steel.replace(/#ffffff/, '#d7dce6').replace(/#f5f7fb/, '#9aa2b3')}</linearGradient>
<linearGradient id="tx" x1="0" y1="0" x2="0" y2="1">${steel}</linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="mk"><rect x="0" y="700" width="1000" height="300" fill="url(#fade)"/></mask>
<radialGradient id="glow" cx=".5" cy=".7" r=".5"><stop offset="0" stop-color="#ff5fb2" stop-opacity=".55"/><stop offset="1" stop-color="#ff5fb2" stop-opacity="0"/></radialGradient>
${grain('gr', 0.1, 4)}</defs>
<rect width="1000" height="1000" fill="url(#bg)"/>${stars}
<ellipse cx="500" cy="700" rx="520" ry="230" fill="url(#glow)"/>
${mtn}
<g mask="url(#mk)" transform="translate(0 1400) scale(1 -1)">${mtn}</g>
${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="0" y="${704 + i * i * 7}" width="1000" height="${1 + i * 0.6}" fill="#ff8fd0" opacity="${(0.55 - i * 0.07).toFixed(2)}"/>`).join('')}
${sparkle(peak[0], peak[1], 70, 1)}${sparkle(730, 160, 26, 0.9)}${sparkle(250, 300, 18, 0.8)}
<text x="500" y="110" text-anchor="middle" font-family="${SANS}" font-size="34" letter-spacing="22" fill="#e8ebf3">${esc(a.artist.toUpperCase())}</text>
<text x="500" y="905" text-anchor="middle" font-family="${SERIF}" font-style="italic" font-weight="700" font-size="118" fill="url(#tx)" stroke="#2a2440" stroke-width="2">${esc(a.title)}</text>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

// ---- Kabine 4: Comic – Gondel mit vier Köpfen, Rasterpunkte, dicke Linien ----
function head(x, y, k, i) {
    const skin = ['#f2c7a0', '#c98e62', '#f6d5b5', '#8d5a3b'][i], hair = ['#2b1d14', '#e2b33c', '#c4462d', '#111'][i];
    const hat = [
        `<path d="M${x - 36} ${y - 12} Q${x} ${y - 62} ${x + 36} ${y - 12} Z" fill="#2c7be5" stroke="#111" stroke-width="7"/><circle cx="${x}" cy="${y - 50}" r="9" fill="#fff" stroke="#111" stroke-width="5"/>`,
        `<path d="M${x - 34} ${y - 14} Q${x - 30} ${y - 48} ${x} ${y - 46} Q${x + 34} ${y - 48} ${x + 36} ${y - 6}" fill="${hair}" stroke="#111" stroke-width="7"/>`,
        `<path d="M${x - 36} ${y - 6} Q${x - 40} ${y - 50} ${x} ${y - 48} Q${x + 40} ${y - 50} ${x + 36} ${y - 6} Q${x + 10} ${y - 30} ${x - 36} ${y - 6} Z" fill="${hair}" stroke="#111" stroke-width="7"/>`,
        `<rect x="${x - 38}" y="${y - 30}" width="76" height="14" rx="6" fill="#111"/><rect x="${x - 26}" y="${y - 58}" width="52" height="32" rx="8" fill="#e24b3b" stroke="#111" stroke-width="7"/>`,
    ][i];
    const face = [
        `<path d="M${x - 14} ${y + 14} Q${x} ${y + 26} ${x + 14} ${y + 14}" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/>`,
        `<ellipse cx="${x + 4}" cy="${y + 18}" rx="9" ry="11" fill="#111"/>`,
        `<path d="M${x - 16} ${y + 16} L${x + 16} ${y + 12}" stroke="#111" stroke-width="6" stroke-linecap="round"/>`,
        `<path d="M${x - 16} ${y + 12} Q${x} ${y + 32} ${x + 16} ${y + 12} Z" fill="#fff" stroke="#111" stroke-width="5"/>`,
    ][i];
    const eyes = i === 2 ? `<rect x="${x - 30}" y="${y - 10}" width="60" height="18" rx="8" fill="#111"/>` : `<circle cx="${x - 12}" cy="${y - 2}" r="5.5" fill="#111"/><circle cx="${x + 14}" cy="${y - 2}" r="5.5" fill="#111"/>`;
    return `<g transform="rotate(${k} ${x} ${y})"><circle cx="${x}" cy="${y + 4}" r="38" fill="${skin}" stroke="#111" stroke-width="7"/>${hat}${eyes}${face}</g>`;
}
/** Gondelkabine mit vier Köpfen, Mitte im Ursprung (420 × 300), samt Gehänge nach oben. */
function cabin(col, roof) {
    const w = 420, h = 300, x = -w / 2, y = -h / 2;
    const heads = [0, 1, 2, 3].map((i) => head(x + w * (0.17 + i * 0.22), y + h * 0.44, [-8, 6, -4, 9][i], i)).join('');
    return `<path d="M0 ${y - 120} L0 ${y}" stroke="#111" stroke-width="12"/>
<rect x="-40" y="${y - 140}" width="80" height="34" rx="10" fill="#444" stroke="#111" stroke-width="7"/>
<rect x="${x + 14}" y="${y + 16}" width="${w}" height="${h}" rx="46" fill="#111"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="${col}" stroke="#111" stroke-width="9"/>
<rect x="${x}" y="${y}" width="${w}" height="${h * 0.16}" rx="30" fill="${roof}" stroke="#111" stroke-width="9"/>
<rect x="${x + w * 0.06}" y="${y + h * 0.22}" width="${w * 0.88}" height="${h * 0.46}" rx="22" fill="#bfe8ff" stroke="#111" stroke-width="8"/>
${heads}
<rect x="${x + w * 0.06}" y="${y + h * 0.56}" width="${w * 0.88}" height="${h * 0.12}" fill="${col}" stroke="#111" stroke-width="8"/>
<text x="0" y="${y + h * 0.9}" text-anchor="middle" font-family="${SANS}" font-size="46" fill="#111">4</text>`;
}
function comic(a) {
    return `<defs>${halftone('ht', '#f08a24', 20, 5)}${grain('gr', 0.1, 6)}</defs>
<rect width="1000" height="1000" fill="#ffd93b"/>
${Array.from({ length: 18 }, (_, i) => { const a0 = (i / 18) * Math.PI * 2, a1 = a0 + Math.PI / 18; return `<path d="M500 560 L${f1(500 + Math.cos(a0) * 1100)} ${f1(560 + Math.sin(a0) * 1100)} L${f1(500 + Math.cos(a1) * 1100)} ${f1(560 + Math.sin(a1) * 1100)} Z" fill="#ffc21f"/>`; }).join('')}
<rect width="1000" height="1000" fill="url(#ht)" opacity=".45"/>
<path d="M-20 300 L1020 170" stroke="#111" stroke-width="12"/>
<g transform="translate(500 560) rotate(-7)">${cabin('#e6453a', '#2c2c2c')}</g>
<path d="M690 260 Q840 210 900 290 Q960 380 850 410 L820 460 L800 412 Q690 410 680 340 Q675 290 690 260 Z" fill="#fff" stroke="#111" stroke-width="8"/>
<text x="818" y="352" text-anchor="middle" font-family="${SANS}" font-size="64" fill="#111" transform="rotate(-6 818 352)">DUB!</text>
<g transform="rotate(-4 500 120)"><rect x="210" y="62" width="580" height="104" fill="#111"/><rect x="198" y="52" width="580" height="104" fill="#e6453a" stroke="#111" stroke-width="8"/>
<text x="488" y="132" text-anchor="middle" font-family="${SANS}" font-size="70" letter-spacing="10" fill="#fff">${esc(a.artist.toUpperCase())}</text></g>
<text x="500" y="935" text-anchor="middle" font-family="${SANS}" font-style="italic" font-size="122" fill="#fff" stroke="#111" stroke-width="22" stroke-linejoin="round" paint-order="stroke">${esc(a.title.toUpperCase())}</text>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

// ---- Kabine 4, zweite Platte: Insel im Schneemeer, Plastikpalme, Leuchtturm – gleiche Comic-Linie, andere Farben ----
function island(a) {
    const waves = Array.from({ length: 6 }, (_, i) => { const y = 640 + i * 62; let d = `M-20 ${y}`; for (let x = -20; x <= 1040; x += 80) d += ` q20 -22 40 0 q20 22 40 0`; return `<path d="${d}" fill="none" stroke="#111" stroke-width="7" opacity="${(0.9 - i * 0.1).toFixed(2)}"/>`; }).join('');
    return `<defs>${halftone('ht', '#ff7eb6', 20, 5.5)}${grain('gr', 0.1, 8)}</defs>
<rect width="1000" height="1000" fill="#ffb3d1"/><rect width="1000" height="620" fill="url(#ht)" opacity=".55"/>
<circle cx="790" cy="250" r="120" fill="#ffe14d" stroke="#111" stroke-width="9"/>
<rect y="600" width="1000" height="400" fill="#eaf6ff"/>${waves}
<path d="M200 640 Q480 520 760 640 Z" fill="#7fe0c9" stroke="#111" stroke-width="9"/>
<path d="M380 600 Q360 460 410 330" fill="none" stroke="#111" stroke-width="30"/><path d="M380 600 Q360 460 410 330" fill="none" stroke="#c98e62" stroke-width="16"/>
${[[-150, -40], [-80, -110], [20, -120], [110, -60], [150, 20]].map(([dx, dy]) => `<path d="M410 330 Q${410 + dx * 0.5} ${330 + dy - 40} ${410 + dx} ${330 + dy} Q${410 + dx * 0.55} ${330 + dy * 0.4} 410 330 Z" fill="#3ddc84" stroke="#111" stroke-width="8"/>`).join('')}
<g><rect x="575" y="440" width="70" height="170" fill="#fff" stroke="#111" stroke-width="8"/>${[0, 1, 2].map((i) => `<rect x="575" y="${470 + i * 50}" width="70" height="20" fill="#e6453a" stroke="#111" stroke-width="5"/>`).join('')}
<rect x="563" y="412" width="94" height="34" fill="#ffe14d" stroke="#111" stroke-width="8"/><path d="M560 412 L610 370 L660 412 Z" fill="#e6453a" stroke="#111" stroke-width="8"/>
<path d="M657 428 L980 380 L980 476 Z" fill="#fff6a8" opacity=".6"/></g>
<g transform="translate(170 760) rotate(8) scale(0.42)">${cabin('#2bb6c8', '#2c2c2c')}</g>
<text x="500" y="110" text-anchor="middle" font-family="${SANS}" font-size="54" letter-spacing="12" fill="#111">${esc(a.artist.toUpperCase())}</text>
<text x="560" y="930" text-anchor="middle" font-family="${SANS}" font-style="italic" font-size="104" fill="#ffe14d" stroke="#111" stroke-width="20" stroke-linejoin="round" paint-order="stroke">${esc(a.title.toUpperCase())}</text>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

// ---- Sennerin Beats: Polaroid auf Packpapier, Klebestreifen, Morgenrot, Hütte mit Licht ----
function polaroid(a) {
    const r = rng(21);
    return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3d6b"/><stop offset=".45" stop-color="#d9708b"/><stop offset=".8" stop-color="#ffc58a"/></linearGradient>
<clipPath id="ph"><rect x="0" y="0" width="560" height="560"/></clipPath>${grain('gr', 0.22, 9)}${grain('gr2', 0.12, 2)}</defs>
<rect width="1000" height="1000" fill="#cdb48a"/><rect width="1000" height="1000" filter="url(#gr)"/>
${Array.from({ length: 14 }, () => `<path d="M${f1(r() * 1000)} ${f1(r() * 1000)} l${f1(40 + r() * 120)} ${f1(-10 + r() * 20)}" stroke="#a88c62" stroke-width="2" opacity=".5"/>`).join('')}
<g transform="translate(205 110) rotate(-4 300 380)">
 <rect x="-8" y="10" width="616" height="720" fill="#000" opacity=".25"/>
 <rect x="-28" y="-28" width="616" height="720" fill="#f7f3ea"/>
 <g clip-path="url(#ph)"><rect width="560" height="560" fill="url(#sky)"/>
  <circle cx="380" cy="330" r="60" fill="#ffe6b0" opacity=".9"/>
  <path d="${ridge(rng(5), 330, 170, 7, 560, 560)}" fill="#6a5a86"/>
  <path d="${ridge(rng(6), 410, 140, 6, 560, 560)}" fill="#3e3a60"/>
  <path d="M0 470 Q280 420 560 480 L560 560 L0 560 Z" fill="#eef1f6"/>
  <g transform="translate(150 410)"><rect x="0" y="12" width="78" height="44" fill="#5a3a2a"/><path d="M-10 16 L39 -18 L88 16 Z" fill="#f2f2f2"/><rect x="28" y="26" width="18" height="16" fill="#ffd46b"/></g>
  <rect width="560" height="560" fill="#ffb070" opacity=".12"/></g>
 <text x="280" y="650" text-anchor="middle" font-family="${HAND}" font-size="58" fill="#2a2a3a" transform="rotate(-2 280 650)">${esc(a.title)}</text>
 <rect x="200" y="-58" width="170" height="56" fill="#f4e9c8" opacity=".75" transform="rotate(5 285 -30)"/>
</g>
<g transform="translate(660 850) rotate(8)"><rect x="-150" y="-50" width="300" height="100" rx="8" fill="#26303b"/><rect x="-140" y="-40" width="280" height="44" rx="4" fill="#f2e2b8"/>
<text x="0" y="-9" text-anchor="middle" font-family="${HAND}" font-size="30" fill="#26303b">${esc(a.artist)}</text>
<circle cx="-60" cy="26" r="15" fill="#f2e2b8"/><circle cx="60" cy="26" r="15" fill="#f2e2b8"/></g>
<rect width="1000" height="1000" filter="url(#gr2)"/>`;
}

// ---- Kurbelkabine: Höhenlinien auf Nachtblau, eine Linie leuchtet, Gipfelkreuz mit Kote ----
function topo(a) {
    const r = rng(31), peaks = [[380, 470, 1], [690, 600, 0.75]];
    const ph = Array.from({ length: 5 }, () => r() * Math.PI * 2), amp = [0.12, 0.08, 0.05, 0.04, 0.03];
    const lines = [];
    peaks.forEach(([cx, cy, k], pi) => {
        for (let lv = 1; lv <= (pi ? 9 : 14); lv++) {
            const base = lv * 34 * k + 8;
            let d = '';
            for (let s = 0; s <= 96; s++) {
                const t = (s / 96) * Math.PI * 2;
                let m = 1; amp.forEach((A, j) => { m += A * Math.sin((j + 2) * t + ph[j] + lv * 0.13 * (j + 1)); });
                const x = cx + Math.cos(t) * base * m * 1.15, y = cy + Math.sin(t) * base * m * 0.9;
                d += (s ? ' L' : 'M') + f1(x) + ' ' + f1(y);
            }
            const hot = pi === 0 && lv === 9;
            lines.push(`<path d="${d} Z" fill="none" stroke="${hot ? '#ff9a3c' : '#8fd3ff'}" stroke-width="${hot ? 4 : lv % 5 === 0 ? 2.6 : 1.3}" opacity="${hot ? 1 : lv % 5 === 0 ? 0.6 : 0.35}"/>`);
        }
    });
    return `<defs>${grain('gr', 0.09, 12)}<radialGradient id="v" cx=".45" cy=".45" r=".75"><stop offset="0" stop-color="#14304d"/><stop offset="1" stop-color="#060d18"/></radialGradient></defs>
<rect width="1000" height="1000" fill="url(#v)"/>
${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 125}" y1="0" x2="${i * 125}" y2="1000" stroke="#8fd3ff" stroke-width="1" opacity=".07"/><line x1="0" y1="${i * 125}" x2="1000" y2="${i * 125}" stroke="#8fd3ff" stroke-width="1" opacity=".07"/>`).join('')}
${lines.join('')}
<g transform="translate(380 470)"><path d="M0 -26 V26 M-14 -10 H14" stroke="#fff" stroke-width="5"/><text x="22" y="-14" font-family="Arial, sans-serif" font-size="22" fill="#fff" opacity=".85">2961</text></g>
<text x="64" y="104" font-family="Arial, sans-serif" font-weight="700" font-size="30" letter-spacing="16" fill="#e8eef6">${esc(a.artist.toUpperCase())}</text>
<text x="60" y="935" font-family="'Helvetica Neue', Arial, sans-serif" font-weight="300" font-size="112" letter-spacing="2" fill="#e8eef6">${esc(a.title)}</text>
<rect x="64" y="950" width="160" height="5" fill="#ff9a3c"/>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

// ---- DJ Almöhi: Synthwave – gestreifte Sonne, Gitterboden, Drahtberge, Kuhglocke ----
function neon(a) {
    const grid = [];
    for (let i = 0; i <= 12; i++) { const y = 640 + Math.pow(i / 12, 2) * 360; grid.push(`<line x1="0" y1="${f1(y)}" x2="1000" y2="${f1(y)}" stroke="#ff3fd0" stroke-width="${f1(1.5 + i * 0.3)}"/>`); }
    for (let i = -12; i <= 12; i++) grid.push(`<line x1="500" y1="640" x2="${500 + i * 130}" y2="1000" stroke="#ff3fd0" stroke-width="2"/>`);
    const mts = 'M0 640 L120 520 L210 580 L330 410 L420 520 L500 450 L600 560 L700 380 L820 540 L900 480 L1000 600 L1000 640 Z';
    return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0420"/><stop offset=".7" stop-color="#3d0f5e"/><stop offset="1" stop-color="#9a1f73"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe45c"/><stop offset=".6" stop-color="#ff7a3d"/><stop offset="1" stop-color="#ff2f8f"/></linearGradient>
<linearGradient id="tx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9fbff"/><stop offset=".5" stop-color="#5fe3ff"/><stop offset=".52" stop-color="#1b3c8f"/><stop offset="1" stop-color="#c46bff"/></linearGradient>
<filter id="gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="sc"><rect x="0" y="0" width="1000" height="640"/></clipPath>${grain('gr', 0.08, 14)}</defs>
<rect width="1000" height="1000" fill="url(#sky)"/>
<g clip-path="url(#sc)"><circle cx="500" cy="500" r="230" fill="url(#sun)"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="250" y="${500 + i * 26}" width="500" height="${4 + i * 2.6}" fill="#3d0f5e"/>`).join('')}</g>
<path d="${mts}" fill="#120626"/><path d="${mts}" fill="none" stroke="#5fe3ff" stroke-width="4" filter="url(#gl)"/>
<rect y="640" width="1000" height="360" fill="#120626"/><g filter="url(#gl)" opacity=".9">${grid.join('')}</g>
<g transform="translate(820 170) rotate(14)" filter="url(#gl)"><path d="M-48 -50 Q0 -70 48 -50 L66 40 Q0 58 -66 40 Z" fill="none" stroke="#ffe45c" stroke-width="7"/><circle cx="0" cy="58" r="13" fill="none" stroke="#ffe45c" stroke-width="7"/><path d="M-20 -62 Q0 -96 20 -62" fill="none" stroke="#ffe45c" stroke-width="7"/></g>
<text x="500" y="128" text-anchor="middle" font-family="${SANS}" font-size="38" letter-spacing="18" fill="#5fe3ff" filter="url(#gl)">${esc(a.artist.toUpperCase())}</text>
<text x="500" y="890" text-anchor="middle" font-family="${SANS}" font-style="italic" font-size="136" fill="url(#tx)" stroke="#fff" stroke-width="2.5">${esc(a.title.toUpperCase())}</text>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

// ---- Gamsbart Crew: Holzstube – Bretterwand, Herzausschnitt mit Winternacht, Schallplatte, Gamshörner ----
function stube(a) {
    const r = rng(41);
    const boards = Array.from({ length: 7 }, (_, i) => `<rect x="${i * 143}" y="0" width="143" height="1000" fill="${['#8a5a34', '#93623a', '#7f5330'][i % 3]}"/><line x1="${i * 143}" y1="0" x2="${i * 143}" y2="1000" stroke="#3d2614" stroke-width="5"/>`
        + Array.from({ length: 7 }, () => { const x = i * 143 + 10 + r() * 120, y = r() * 1000; return `<path d="M${f1(x)} ${f1(y)} q${f1(-8 + r() * 16)} 60 0 ${f1(120 + r() * 120)}" stroke="#5e3b20" stroke-width="2" fill="none" opacity=".55"/>`; }).join('')).join('');
    const heart = 'M500 690 C380 600 300 520 300 430 C300 360 352 312 412 312 C455 312 486 336 500 368 C514 336 545 312 588 312 C648 312 700 360 700 430 C700 520 620 600 500 690 Z';
    const checks = Array.from({ length: 20 }, (_, i) => `<rect x="${i * 50}" y="0" width="25" height="25" fill="#c8302c"/><rect x="${i * 50 + 25}" y="25" width="25" height="25" fill="#c8302c"/>`).join('');
    return `<defs><clipPath id="hc"><path d="${heart}"/></clipPath>${grain('gr', 0.16, 16)}</defs>
${boards}
<g transform="translate(0 40)"><rect y="0" width="1000" height="50" fill="#f4ede0"/>${checks}</g>
<g transform="translate(560 470)"><circle r="250" fill="#111"/>${[230, 205, 180, 155, 130].map((rr) => `<circle r="${rr}" fill="none" stroke="#2c2c2c" stroke-width="3"/>`).join('')}<circle r="70" fill="#e8c35a"/><circle r="8" fill="#111"/></g>
<g clip-path="url(#hc)"><rect x="280" y="300" width="440" height="400" fill="#0f1c3a"/>
${Array.from({ length: 40 }, () => `<circle cx="${f1(300 + r() * 400)}" cy="${f1(310 + r() * 320)}" r="${f1(2 + r() * 3)}" fill="#fff"/>`).join('')}
<path d="${ridge(rng(7), 600, 140, 6, 1000, 720)}" fill="#cfd8ea" transform="translate(-0 0)"/></g>
<path d="${heart}" fill="none" stroke="#3d2614" stroke-width="16"/><path d="${heart}" fill="none" stroke="#e8c35a" stroke-width="5"/>
<g transform="translate(500 210)"><path d="M-14 70 C-20 10 -16 -60 -24 -110 C-30 -150 -70 -150 -78 -112 C-82 -92 -72 -80 -66 -96 C-62 -128 -44 -124 -42 -100 C-38 -60 -42 10 -40 70 Z" fill="#2a1a0e" stroke="#120b05" stroke-width="4"/><path d="M14 70 C20 10 16 -60 24 -110 C30 -150 70 -150 78 -112 C82 -92 72 -80 66 -96 C62 -128 44 -124 42 -100 C38 -60 42 10 40 70 Z" fill="#2a1a0e" stroke="#120b05" stroke-width="4"/><path d="M-20 40 q-10 -6 -20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M-20 10 q-10 -6 -20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M-20 -20 q-10 -6 -20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M-20 -50 q-10 -6 -20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M20 40 q10 -6 20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M20 10 q10 -6 20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M20 -20 q10 -6 20 0" stroke="#5e3b20" stroke-width="3" fill="none"/><path d="M20 -50 q10 -6 20 0" stroke="#5e3b20" stroke-width="3" fill="none"/></g>
<text x="500" y="845" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="120" fill="#f4ede0" stroke="#3d2614" stroke-width="10" paint-order="stroke">${esc(a.title)}</text>
<text x="500" y="935" text-anchor="middle" font-family="${SANS}" font-size="40" letter-spacing="14" fill="#e8c35a">${esc(a.artist.toUpperCase())}</text>
<rect width="1000" height="1000" filter="url(#gr)"/>`;
}

function tape(a) {
    return `<rect width="1000" height="1000" fill="#1b2433"/><text x="500" y="520" text-anchor="middle" font-family="${SANS}" font-size="90" fill="#e8eef6">${esc(a.title)}</text>`;
}

const STYLES = { chrome, comic, island, polaroid, topo, neon, stube, tape };

/** Cover eines Albums als SVG-Text (Feld 1000 × 1000). px = ausgegebene Größe. Ids im Bild tragen ein Kürzel des
 *  Albums, damit mehrere Cover auf einer Seite sich nicht gegenseitig die Verläufe wegnehmen. */
export function coverSVG(album, px = 1000) {
    const a = typeof album === 'string' ? (ALBUMS.find((x) => x.id === album) || FALLBACK) : album;
    const body = (STYLES[a.style] || tape)(a), p = 'c' + (hash(a.id) % 9973) + '_';
    const scoped = body.replace(/id="([\w-]+)"/g, `id="${p}$1"`).replace(/url\(#([\w-]+)\)/g, `url(#${p}$1)`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="${px}" height="${px}">${scoped}</svg>`;
}

/** Cover als Bildadresse (für <img>). */
const cache = {};
export const coverURL = (albumId) => (cache[albumId] = cache[albumId] || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(coverSVG(albumId, 256)));
