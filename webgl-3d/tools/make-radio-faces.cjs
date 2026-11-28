// Funk-Porträts im Comic-Stil: je Gebiet und Rolle ein gezeichnetes Gesicht (kräftige Konturen, flache Farben).
// Erzeugt public/icons/radio_<level>_<rolle>.png (256×256).  Aufruf in webgl-3d/:  node tools/make-radio-faces.cjs
// Die Gesichter sind aus Bausteinen zusammengesetzt (Haut, Frisur, Bart, Kopfbedeckung, Jacke je Rolle) –
// ein neues Level hier in TEAMS eintragen (und in RADIO_TEAMS in World3D.jsx).
const { chromium } = require('playwright');
const path = require('path');

const OUT = '#1d2430';
// Person: [Name, Geschlecht, Haut, Haarfarbe, Frisur, Bart, Alter]
const SKIN = { hell: '#f6d3b4', rosig: '#f2c2a2', mittel: '#e3b088', oliv: '#d19f73', braun: '#b27b52', dunkel: '#8c5a3a' };
const HAIR = { blond: '#e3bb5c', braun: '#7a4a26', dunkelbraun: '#4a2d18', schwarz: '#22201f', rot: '#b8552a', grau: '#b9bcc2', weiss: '#e9ebee' };
const TEAMS = {
    mittelgebirge: { sky: ['#9fd0ee', '#e8f4fb'], jacket: '#2f6f4f',
        boss: ['m', 'rosig', 'grau', 'kurz', 'voll', 1], rescue: ['f', 'hell', 'blond', 'zopf', '', 0], piste: ['m', 'mittel', 'braun', 'kurz', 'schnauz', 1], tech: ['m', 'rosig', 'dunkelbraun', 'wirr', 'stoppel', 0] },
    vorland: { sky: ['#a9d6f0', '#f1f7fb'], jacket: '#3b6aa8',
        boss: ['f', 'hell', 'braun', 'dutt', '', 1], rescue: ['m', 'hell', 'blond', 'kurz', '', 0], piste: ['m', 'rosig', 'rot', 'wirr', 'voll', 0], tech: ['m', 'mittel', 'grau', 'glatze', 'schnauz', 1] },
    schweiz: { sky: ['#8cc4ee', '#e6f2fb'], jacket: '#c8322c',
        boss: ['m', 'hell', 'weiss', 'kurz', 'schnauz', 1], rescue: ['m', 'mittel', 'dunkelbraun', 'kurz', 'stoppel', 0], piste: ['m', 'rosig', 'blond', 'wirr', '', 0], tech: ['f', 'hell', 'rot', 'zopf', '', 0] },
    frankreich: { sky: ['#9ccbf2', '#eef5fc'], jacket: '#2b4f9a',
        boss: ['f', 'hell', 'dunkelbraun', 'bob', '', 0], rescue: ['m', 'oliv', 'schwarz', 'kurz', 'stoppel', 0], piste: ['m', 'hell', 'braun', 'wirr', 'kinn', 0], tech: ['m', 'rosig', 'grau', 'glatze', 'schnauz', 1] },
    alpen: { sky: ['#93c8ef', '#eaf4fb'], jacket: '#a8322c',
        boss: ['m', 'rosig', 'braun', 'kurz', 'voll', 0], rescue: ['f', 'hell', 'braun', 'lang', '', 0], piste: ['m', 'mittel', 'schwarz', 'kurz', '', 0], tech: ['f', 'rosig', 'grau', 'dutt', '', 1] },
    italien: { sky: ['#f2c9a0', '#fbeedd'], jacket: '#2f7a5a',
        boss: ['f', 'oliv', 'schwarz', 'lang', '', 0], rescue: ['m', 'oliv', 'dunkelbraun', 'wirr', 'stoppel', 0], piste: ['m', 'mittel', 'schwarz', 'kurz', 'kinn', 0], tech: ['m', 'oliv', 'grau', 'kurz', 'schnauz', 1] },
    norwegen: { sky: ['#a6c3e6', '#dfeaf6'], jacket: '#24456e',
        boss: ['f', 'hell', 'blond', 'zopf', '', 1], rescue: ['m', 'hell', 'blond', 'wirr', 'voll', 0], piste: ['f', 'hell', 'rot', 'bob', '', 0], tech: ['m', 'rosig', 'weiss', 'kurz', 'voll', 1] },
    rockies: { sky: ['#8fbff0', '#e3f0fb'], jacket: '#b5622a',
        boss: ['m', 'mittel', 'braun', 'kurz', 'stoppel', 0], rescue: ['f', 'braun', 'schwarz', 'zopf', '', 0], piste: ['m', 'hell', 'blond', 'wirr', '', 0], tech: ['m', 'rosig', 'grau', 'glatze', 'voll', 1] },
    kanada: { sky: ['#9dc6ea', '#e8f1f9'], jacket: '#b02a30',
        boss: ['f', 'hell', 'rot', 'lang', '', 0], rescue: ['m', 'dunkel', 'schwarz', 'kurz', 'kinn', 0], piste: ['f', 'oliv', 'schwarz', 'bob', '', 0], tech: ['m', 'rosig', 'braun', 'wirr', 'voll', 0] },
    anden: { sky: ['#f0c48e', '#fbead2'], jacket: '#7a3f9a',
        boss: ['m', 'braun', 'schwarz', 'kurz', 'schnauz', 0], rescue: ['f', 'braun', 'schwarz', 'zopf', '', 0], piste: ['m', 'oliv', 'schwarz', 'wirr', '', 0], tech: ['m', 'braun', 'grau', 'kurz', 'stoppel', 1] },
    japan: { sky: ['#f3c1cf', '#fbeef1'], jacket: '#2a6a8a',
        boss: ['m', 'mittel', 'schwarz', 'kurz', '', 1], rescue: ['f', 'hell', 'schwarz', 'bob', '', 0], piste: ['m', 'mittel', 'schwarz', 'wirr', '', 0], tech: ['f', 'hell', 'dunkelbraun', 'zopf', '', 0] },
};
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };

function face(level, role, idx) {
    const T = TEAMS[level], [sex, skinK, hairK, style, beard, old] = T[role];
    const skin = SKIN[skinK], skinD = shade(skin, -0.16), hair = HAIR[hairK], hairD = shade(hair, -0.25);
    const f = sex === 'f';
    // Kleidung je Rolle
    const jacket = role === 'rescue' ? '#d92a2a' : role === 'tech' ? '#f0b21c' : role === 'piste' ? T.jacket : shade(T.jacket, -0.25);
    const jacketD = shade(jacket, -0.22), trim = role === 'rescue' ? '#ffffff' : role === 'tech' ? '#2b2f38' : shade(jacket, 0.55);
    const hat = role === 'rescue' ? 'helm' : role === 'piste' ? 'muetze' : role === 'tech' ? 'kappe' : 'headset';
    const hatC = role === 'rescue' ? '#e33a32' : role === 'piste' ? shade(T.jacket, 0.15) : '#2b2f38';
    const sw = 5, st = `stroke="${OUT}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
    const fw = f ? 52 : 56, jaw = f ? 150 : 156;             // Gesichtsbreite, Kinnlage
    const cx = 128, eyeY = 112, tilt = (idx % 3 - 1) * 2.5;
    let s = '';
    // Hintergrund: Himmel, Berge, Sonne
    s += `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.sky[0]}"/><stop offset="1" stop-color="${T.sky[1]}"/></linearGradient><clipPath id="c"><rect width="256" height="256" rx="34"/></clipPath></defs>`;
    s += `<g clip-path="url(#c)"><rect width="256" height="256" fill="url(#sky)"/>`;
    const m1 = 40 + (idx * 37) % 60, m2 = 150 + (idx * 53) % 60;
    s += `<path d="M-10 190 L${m1} 92 L${m1 + 34} 140 L${m2} 70 L270 180 L270 260 L-10 260Z" fill="#c9d9ea"/>`;
    s += `<path d="M${m1} 92 l-16 30 l12 -6 l8 10 l10 -12 l8 4Z M${m2} 70 l-20 34 l14 -8 l8 12 l12 -14 l12 8Z" fill="#ffffff"/>`;
    s += `<path d="M-10 214 Q70 170 140 205 T270 190 L270 260 L-10 260Z" fill="#f4f8fc"/>`;
    s += `<g transform="rotate(${tilt} 128 150)">`;
    // lange Haare hinten
    if (f && (style === 'lang')) s += `<path d="M${cx - fw - 8} 96 Q${cx - fw - 18} 170 ${cx - fw + 2} 206 L${cx + fw - 2} 206 Q${cx + fw + 18} 170 ${cx + fw + 8} 96Z" fill="${hair}" ${st}/>`;
    if (style === 'bob') s += `<path d="M${cx - fw - 8} 92 Q${cx - fw - 14} 150 ${cx - fw + 4} 168 L${cx + fw - 4} 168 Q${cx + fw + 14} 150 ${cx + fw + 8} 92Z" fill="${hair}" ${st}/>`;
    // Schultern / Jacke
    s += `<path d="M22 262 Q26 198 86 186 L170 186 Q230 198 234 262Z" fill="${jacket}" ${st}/>`;
    s += `<path d="M22 262 Q26 220 60 200 L60 262Z M234 262 Q230 220 196 200 L196 262Z" fill="${jacketD}"/>`;
    // Kragen
    s += `<path d="M88 190 Q128 222 168 190 L176 206 Q128 244 80 206Z" fill="${trim}" ${st}/>`;
    if (role === 'rescue') s += `<g transform="translate(186 226)"><rect x="-13" y="-13" width="26" height="26" rx="5" fill="#fff" ${st} stroke-width="3"/><path d="M-3 -9h6v6h6v6h-6v6h-6v-6h-6v-6h6Z" fill="#d92a2a"/></g>`;
    if (role === 'tech') s += `<path d="M128 214 L128 262" ${st} fill="none"/><rect x="60" y="222" width="34" height="9" rx="3" fill="#e9edf2" ${st} stroke-width="3"/>`;
    if (role === 'boss') s += `<rect x="160" y="218" width="36" height="22" rx="4" fill="#f4f6f9" ${st} stroke-width="3"/><path d="M166 226h24M166 233h16" stroke="${OUT}" stroke-width="2.5" stroke-linecap="round"/>`;
    if (role === 'piste') s += `<path d="M40 236 L96 214 M216 236 L160 214" stroke="${trim}" stroke-width="7" stroke-linecap="round"/>`;
    // Hals
    s += `<path d="M106 160 L106 196 Q128 212 150 196 L150 160Z" fill="${skinD}" ${st}/>`;
    // Ohren
    s += `<ellipse cx="${cx - fw}" cy="118" rx="9" ry="14" fill="${skin}" ${st}/><ellipse cx="${cx + fw}" cy="118" rx="9" ry="14" fill="${skin}" ${st}/>`;
    // Kopf
    s += `<path d="M${cx - fw} 100 Q${cx - fw} 52 ${cx} 52 Q${cx + fw} 52 ${cx + fw} 100 L${cx + fw} 122 Q${cx + fw - 4} ${jaw + 22} ${cx} ${jaw + 24} Q${cx - fw + 4} ${jaw + 22} ${cx - fw} 122Z" fill="${skin}" ${st}/>`;
    // Wangenschatten und Rouge
    s += `<path d="M${cx + fw - 3} 104 L${cx + fw - 3} 122 Q${cx + fw - 8} ${jaw + 16} ${cx + 8} ${jaw + 21} Q${cx + fw - 22} ${jaw + 4} ${cx + fw - 16} 104Z" fill="${skinD}" opacity="0.55"/>`;
    s += `<ellipse cx="${cx - 30}" cy="134" rx="10" ry="6" fill="#ee7f6f" opacity="0.45"/><ellipse cx="${cx + 30}" cy="134" rx="10" ry="6" fill="#ee7f6f" opacity="0.45"/>`;
    // Bart
    if (beard === 'voll') s += `<path d="M${cx - fw + 2} 124 Q${cx - fw + 6} ${jaw + 26} ${cx} ${jaw + 30} Q${cx + fw - 6} ${jaw + 26} ${cx + fw - 2} 124 Q${cx + 30} 146 ${cx + 20} 140 Q${cx} 132 ${cx - 20} 140 Q${cx - 30} 146 ${cx - fw + 2} 124Z" fill="${hair}" ${st}/>`;
    if (beard === 'kinn') s += `<path d="M${cx - 18} 156 Q${cx} 150 ${cx + 18} 156 Q${cx + 14} ${jaw + 28} ${cx} ${jaw + 28} Q${cx - 14} ${jaw + 28} ${cx - 18} 156Z" fill="${hair}" ${st}/>`;
    if (beard === 'stoppel') s += `<path d="M${cx - fw + 6} 128 Q${cx - fw + 10} ${jaw + 18} ${cx} ${jaw + 20} Q${cx + fw - 10} ${jaw + 18} ${cx + fw - 6} 128 Q${cx + 26} 150 ${cx} 146 Q${cx - 26} 150 ${cx - fw + 6} 128Z" fill="${hairD}" opacity="0.28"/>`;
    // Augen
    const ex = 22, wink = idx % 5 === 4;
    for (const sd of [-1, 1]) {
        const x = cx + sd * ex;
        if (wink && sd === 1) { s += `<path d="M${x - 9} ${eyeY} Q${x} ${eyeY + 7} ${x + 9} ${eyeY}" fill="none" ${st} stroke-width="4"/>`; continue; }
        s += `<ellipse cx="${x}" cy="${eyeY}" rx="9.5" ry="${f ? 10.5 : 9}" fill="#fff" ${st} stroke-width="3.5"/>`;
        s += `<circle cx="${x + 1.5}" cy="${eyeY + 1}" r="5.2" fill="${['#3d6a8f', '#5a3a22', '#3f6b45', '#2a2420'][(idx + (skinK === 'dunkel' || skinK === 'braun' ? 1 : 0)) % 4]}"/><circle cx="${x + 1.5}" cy="${eyeY + 1}" r="2.4" fill="${OUT}"/><circle cx="${x + 3.4}" cy="${eyeY - 1.4}" r="1.6" fill="#fff"/>`;
        if (f) s += `<path d="M${x - 10} ${eyeY - 5} l-5 -5 M${x - 5} ${eyeY - 9} l-3 -6" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round" transform="${sd > 0 ? `translate(${2 * x} 0) scale(-1 1)` : ''}"/>`;
    }
    // Brauen
    const bw = f ? 3.6 : 5.5, bc = hairK === 'grau' || hairK === 'weiss' ? '#8d9199' : hairD;
    const mood = role === 'rescue' ? 3 : role === 'tech' ? -2 : 0;
    s += `<path d="M${cx - ex - 12} ${eyeY - 17 - mood} Q${cx - ex} ${eyeY - 24} ${cx - ex + 12} ${eyeY - 17 + mood}" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linecap="round"/>`;
    s += `<path d="M${cx + ex - 12} ${eyeY - 17 + mood} Q${cx + ex} ${eyeY - 24} ${cx + ex + 12} ${eyeY - 17 - mood}" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linecap="round"/>`;
    // Falten bei Älteren
    if (old) s += `<path d="M${cx - ex - 14} ${eyeY + 13} q8 5 16 2 M${cx + ex + 14} ${eyeY + 13} q-8 5 -16 2" fill="none" stroke="${skinD}" stroke-width="2.6" stroke-linecap="round"/>`;
    // Nase
    s += f ? `<path d="M${cx - 3} 122 Q${cx - 8} 138 ${cx + 5} 138" fill="none" ${st} stroke-width="3.5"/>`
           : `<path d="M${cx - 2} 116 Q${cx - 13} 140 ${cx - 2} 142 Q${cx + 9} 143 ${cx + 8} 136" fill="${skinD}" ${st} stroke-width="3.5"/>`;
    // Mund
    const my = 154;
    if (beard === 'schnauz' || beard === 'voll') s += `<path d="M${cx - 24} ${my - 4} Q${cx - 12} ${my - 16} ${cx} ${my - 9} Q${cx + 12} ${my - 16} ${cx + 24} ${my - 4} Q${cx + 10} ${my - 1} ${cx} ${my - 4} Q${cx - 10} ${my - 1} ${cx - 24} ${my - 4}Z" fill="${hair}" ${st} stroke-width="3.5"/>`;
    const smile = idx % 4;
    if (smile === 0) s += `<path d="M${cx - 17} ${my} Q${cx} ${my + 20} ${cx + 17} ${my}Z" fill="#7a2f2a" ${st} stroke-width="3.5"/><path d="M${cx - 13} ${my + 1} Q${cx} ${my + 6} ${cx + 13} ${my + 1}" fill="#fff"/>`;
    else if (smile === 1) s += `<path d="M${cx - 15} ${my + 2} Q${cx} ${my + 13} ${cx + 15} ${my + 2}" fill="none" ${st} stroke-width="4"/>`;
    else if (smile === 2) s += `<path d="M${cx - 13} ${my + 5} Q${cx + 2} ${my + 11} ${cx + 16} ${my}" fill="none" ${st} stroke-width="4"/>`;
    else s += `<path d="M${cx - 14} ${my + 2} Q${cx} ${my + 16} ${cx + 14} ${my + 2} Q${cx} ${my + 7} ${cx - 14} ${my + 2}Z" fill="${f ? '#c8524e' : '#7a2f2a'}" ${st} stroke-width="3.5"/>`;
    if (f && smile !== 0 && smile !== 3) s += `<path d="M${cx - 9} ${my + 3} Q${cx} ${my + 8} ${cx + 9} ${my + 3}" fill="none" stroke="#c8524e" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`;
    // Haare vorn
    const top = hat === 'headset';
    if (style !== 'glatze') {
        if (top) {
            if (style === 'wirr') s += `<path d="M${cx - fw - 6} 104 Q${cx - fw - 14} 40 ${cx - 20} 40 l-6 -12 l18 8 l8 -14 l10 14 l18 -10 l-2 14 Q${cx + fw + 14} 44 ${cx + fw + 6} 104 Q${cx + fw - 12} 76 ${cx + 10} 74 Q${cx - 26} 74 ${cx - fw - 6} 104Z" fill="${hair}" ${st}/>`;
            else if (f) s += `<path d="M${cx - fw - 7} 110 Q${cx - fw - 14} 38 ${cx} 38 Q${cx + fw + 14} 38 ${cx + fw + 7} 110 Q${cx + fw - 6} 78 ${cx + 14} 66 Q${cx - 24} 92 ${cx - fw - 7} 110Z" fill="${hair}" ${st}/>`;
            else s += `<path d="M${cx - fw - 5} 100 Q${cx - fw - 10} 42 ${cx} 42 Q${cx + fw + 10} 42 ${cx + fw + 5} 100 Q${cx + fw - 10} 72 ${cx + 22} 70 Q${cx - 10} 62 ${cx - fw + 14} 78 Q${cx - fw} 84 ${cx - fw - 5} 100Z" fill="${hair}" ${st}/>`;
            if (style === 'dutt') s += `<circle cx="${cx}" cy="32" r="17" fill="${hair}" ${st}/>`;
            s += `<path d="M${cx - 20} 54 Q${cx + 6} 46 ${cx + 30} 58" fill="none" stroke="${shade(hair, 0.3)}" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`;
        } else {
            // unter der Kopfbedeckung schauen nur Schläfen bzw. Strähnen hervor
            s += `<path d="M${cx - fw - 4} 112 Q${cx - fw - 8} 84 ${cx - fw + 6} 84 L${cx - fw + 12} 96 Q${cx - fw + 4} 100 ${cx - fw - 4} 112Z M${cx + fw + 4} 112 Q${cx + fw + 8} 84 ${cx + fw - 6} 84 L${cx + fw - 12} 96 Q${cx + fw - 4} 100 ${cx + fw + 4} 112Z" fill="${hair}" ${st} stroke-width="4"/>`;
            if (f && style !== 'bob' && style !== 'lang') s += `<path d="M${cx - fw + 10} 86 Q${cx - 26} 98 ${cx - 6} 84Z" fill="${hair}" ${st} stroke-width="4"/>`;
        }
    } else if (top) s += `<path d="M${cx - 26} 62 Q${cx} 54 ${cx + 22} 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.55"/>`;
    if (style === 'zopf') s += `<path d="M${cx + fw + 2} 120 Q${cx + fw + 22} 150 ${cx + fw + 8} 196 Q${cx + fw - 6} 200 ${cx + fw - 8} 186 Q${cx + fw + 2} 152 ${cx + fw - 4} 126Z" fill="${hair}" ${st}/><path d="M${cx + fw - 2} 180 l14 4" stroke="${trim === '#ffffff' ? '#f0b21c' : trim}" stroke-width="6" stroke-linecap="round"/>`;
    // Kopfbedeckung
    if (hat === 'helm') {
        s += `<path d="M${cx - fw - 10} 96 Q${cx - fw - 12} 26 ${cx} 26 Q${cx + fw + 12} 26 ${cx + fw + 10} 96 Q${cx} 78 ${cx - fw - 10} 96Z" fill="${hatC}" ${st}/>`;
        s += `<path d="M${cx - 30} 40 Q${cx} 30 ${cx + 26} 38" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.6"/>`;
        s += `<g transform="translate(${cx} 58)"><circle r="14" fill="#fff" ${st} stroke-width="3"/><path d="M-3.5 -9h7v5.5h5.5v7h-5.5v5.5h-7v-5.5h-5.5v-7h5.5Z" fill="#d92a2a"/></g>`;
        s += `<path d="M${cx - fw - 2} 100 Q${cx - fw + 2} 150 ${cx - 14} ${jaw + 20}" fill="none" stroke="${OUT}" stroke-width="4"/>`;
    }
    if (hat === 'muetze') {
        s += `<circle cx="${cx}" cy="22" r="15" fill="#fff" ${st}/>`;
        s += `<path d="M${cx - fw - 8} 92 Q${cx - fw - 8} 30 ${cx} 30 Q${cx + fw + 8} 30 ${cx + fw + 8} 92Z" fill="${hatC}" ${st}/>`;
        s += `<path d="M${cx - fw - 12} 76 L${cx + fw + 12} 76 L${cx + fw + 12} 98 Q${cx} 88 ${cx - fw - 12} 98Z" fill="${shade(hatC, 0.5)}" ${st}/>`;
        for (let k = -3; k <= 3; k++) s += `<path d="M${cx + k * 17} 79 l0 12" stroke="${OUT}" stroke-width="2.5" opacity="0.5"/>`;
        // Skibrille auf der Stirn
        s += `<path d="M${cx - 44} 44 Q${cx} 30 ${cx + 44} 44 L${cx + 46} 64 Q${cx} 54 ${cx - 46} 64Z" fill="#f2a23a" ${st}/><path d="M${cx - 36} 48 Q${cx - 10} 40 ${cx + 6} 44" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>`;
    }
    if (hat === 'kappe') {
        s += `<path d="M${cx - fw - 6} 90 Q${cx - fw - 6} 34 ${cx} 34 Q${cx + fw + 6} 34 ${cx + fw + 6} 90Z" fill="${hatC}" ${st}/>`;
        s += `<path d="M${cx - fw - 10} 90 Q${cx} 70 ${cx + fw + 30} 96 Q${cx + 20} 92 ${cx - fw - 10} 96Z" fill="${shade(hatC, 0.18)}" ${st}/>`;
        s += `<circle cx="${cx}" cy="58" r="12" fill="#f0b21c" ${st} stroke-width="3"/><path d="M${cx - 5} 62 l10 -9 M${cx + 2} 51 l4 4" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`;
    }
    if (hat === 'headset') {
        s += `<path d="M${cx - fw - 4} 112 Q${cx - fw - 16} 30 ${cx} 30 Q${cx + fw + 16} 30 ${cx + fw + 4} 112" fill="none" stroke="${OUT}" stroke-width="11" stroke-linecap="round"/><path d="M${cx - fw - 4} 112 Q${cx - fw - 16} 30 ${cx} 30 Q${cx + fw + 16} 30 ${cx + fw + 4} 112" fill="none" stroke="#4a515e" stroke-width="5" stroke-linecap="round"/>`;
        s += `<rect x="${cx - fw - 14}" y="100" width="20" height="36" rx="8" fill="#2b2f38" ${st}/><rect x="${cx + fw - 6}" y="100" width="20" height="36" rx="8" fill="#2b2f38" ${st}/>`;
        s += `<path d="M${cx - fw - 4} 134 Q${cx - fw} 168 ${cx - 26} 166" fill="none" ${st} stroke-width="4"/><ellipse cx="${cx - 22}" cy="166" rx="9" ry="6" fill="#2b2f38" ${st} stroke-width="3"/>`;
    }
    s += `</g></g><rect x="3" y="3" width="250" height="250" rx="32" fill="none" stroke="${OUT}" stroke-width="6"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${s}</svg>`;
}

(async () => {
    const outDir = path.join(__dirname, '..', 'public', 'icons');
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
    let i = 0;
    for (const level of Object.keys(TEAMS)) for (const role of ['boss', 'rescue', 'piste', 'tech']) {
        await p.setContent(`<body style="margin:0;background:transparent">${face(level, role, i++)}</body>`);
        await p.screenshot({ path: path.join(outDir, `radio_${level}_${role}.png`), omitBackground: true });
    }
    await b.close();
    console.log(i + ' Porträts geschrieben');
})().catch(e => { console.error(e); process.exit(1); });
