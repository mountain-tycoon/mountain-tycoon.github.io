/* Album zum Anhören: baut aus der Liste TAPES (src/webgl/Music.js) und den Alben (src/webgl/Albums.js: je Band ein
 * eigener Coverstil) die Hörseite public/album/ – gegliedert nach Alben, je Album sein Cover, dazu ein Sammelcover –
 * und mit Zielordner getaggte MP3s samt Albumcover zum Mitnehmen.
 *   node tools/make-album.cjs [zielordner]          (in webgl-3d/; braucht Playwright/Chromium und für den Export ffmpeg) */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'public', 'album'), EXPORT = process.argv[2] || null;
const ALBUM = 'Almrausch Tapes', SUB = 'Der Soundtrack zu Mountain Tycoon';

const src = fs.readFileSync(path.join(ROOT, 'src', 'webgl', 'Music.js'), 'utf8');
const block = src.slice(src.indexOf('const TAPES = ['), src.indexOf('const TAPE_GAIN'));
const tracks = [...block.matchAll(/\{ id: '([^']+)', title: '([^']+)', artist: '([^']+)', in: \[([^\]]*)\]([^}]*)\}/g)]
    .map((m, i) => ({ nr: i + 1, id: m[1], title: m[2], artist: m[3], mood: /night/.test(m[5]) ? 'Nacht' : /ski/.test(m[4]) ? 'Abfahrt' : /hut/.test(m[4]) ? 'Hütte' : 'Aufbau' }))
    .filter((t) => fs.existsSync(path.join(ROOT, 'public', 'music', t.id + '.mp3')));

const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hsl = (h, s, l) => `hsl(${Math.round(h) % 360} ${s}% ${l}%)`;

// Bergkamm als Pfad: ein paar Gipfel, dazwischen Zacken
function ridge(r, y0, amp, w, n) {
    let d = `M0 ${w} L0 ${y0}`;
    for (let i = 1; i <= n; i++) { const x = (i / n) * w, y = y0 - amp * (0.25 + 0.75 * r()) * (i % 2 ? 1 : 0.35); d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
    return d + ` L${w} ${w} Z`;
}

function albumCover() {
    const r = rng(77), ink = '#101522', pop = '#ffb000', paper = '#f3ecdc';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#162445"/><stop offset=".55" stop-color="#d9567a"/><stop offset="1" stop-color="#ffb46b"/></linearGradient>
<filter id="n"><feTurbulence baseFrequency="0.9" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .18 0"/></filter></defs>
<rect width="1000" height="1000" fill="url(#g)"/>
<circle cx="500" cy="520" r="210" fill="${pop}"/>
${[0, 1, 2, 3, 4].map((i) => `<rect x="270" y="${560 + i * 34}" width="460" height="${6 + i * 4}" fill="#d9567a"/>`).join('')}
<path d="${ridge(r, 600, 260, 1000, 9)}" fill="#3b2a55"/>
<path d="${ridge(r, 720, 190, 1000, 7)}" fill="#1c1a33"/>
<path d="${ridge(r, 830, 110, 1000, 12)}" fill="${ink}"/>
<path d="M-20 700 Q500 610 1020 520" stroke="${ink}" stroke-width="5" fill="none"/>
${[[210, 665], [520, 607], [820, 552]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-3" y="0" width="6" height="34" fill="${ink}"/><rect x="-44" y="32" width="88" height="62" rx="14" fill="${ink}"/><rect x="-36" y="40" width="72" height="26" rx="6" fill="${pop}"/></g>`).join('')}
<text x="500" y="170" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="118" letter-spacing="6" fill="${paper}">ALMRAUSCH</text>
<text x="500" y="282" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="112" fill="${pop}">Tapes</text>
<text x="500" y="940" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="30" letter-spacing="9" fill="${paper}">${SUB.toUpperCase()}</text>
<rect width="1000" height="1000" filter="url(#n)"/>
</svg>`;
}

function page(albums) {
    const sec = albums.map((a) => `<section><div class="ah"><img src="covers/${a.id}.jpg" alt="Cover ${esc(a.title)}" loading="lazy"><div><div class="sub">${esc(a.artist)} · ${a.year} · ${a.list.length} ${a.list.length === 1 ? 'Stück' : 'Stücke'}</div><h2>${esc(a.title)}</h2><p>${esc(a.blurb)}</p></div></div>
<ol>${a.list.map((t) => `<li data-id="${t.id}" data-al="${a.id}" data-album="${esc(a.title)}"><span class="nr">${String(t.nr).padStart(2, '0')}</span><span class="tt"><b>${esc(t.title)}</b><i>${esc(t.artist)} · ${t.mood}</i></span><a href="../music/${t.id}.mp3" download="${esc(t.artist)} - ${esc(t.title)}.mp3" title="Herunterladen">↓</a></li>`).join('\n')}</ol></section>`).join('\n');
    return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ALBUM} – ${SUB}</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#0b1220;color:#e8eef6;font:16px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;padding-bottom:110px}
header,section{max-width:860px;margin:0 auto;padding:28px 16px 8px}
header{display:flex;gap:24px;align-items:flex-end;flex-wrap:wrap}
header img{width:min(260px,58vw);border-radius:10px;display:block}
h1{font-size:34px;margin:0 0 4px;letter-spacing:.02em}h2{font-size:24px;margin:2px 0 6px}
.sub{letter-spacing:.2em;text-transform:uppercase;font-size:12px;opacity:.7}
.ah{display:flex;gap:18px;align-items:flex-end;margin-bottom:8px}.ah img{width:150px;height:150px;border-radius:8px;flex:none}.ah p{margin:0;font-size:14px;opacity:.75;max-width:520px}
.go{margin-top:16px;display:inline-block;background:#e8eef6;color:#0b1220;border:0;border-radius:999px;padding:11px 22px;font:inherit;font-weight:700;cursor:pointer}
ol{list-style:none;margin:0;padding:0}
li{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;cursor:pointer}
li:hover{background:#ffffff0d}li.on{background:#ffffff1a}
.nr{width:24px;text-align:right;opacity:.5;font-variant-numeric:tabular-nums;font-size:13px}
.tt{flex:1;min-width:0;display:flex;flex-direction:column}.tt b,.tt i{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tt i{font-style:normal;font-size:13px;opacity:.65}
li a{color:inherit;text-decoration:none;opacity:.6;padding:8px 12px;border-radius:999px;border:1px solid #ffffff33}
footer{position:fixed;left:0;right:0;bottom:0;background:#0b1220f2;border-top:1px solid #ffffff22;padding:10px 12px;display:flex;gap:12px;align-items:center}
footer img{width:52px;height:52px;border-radius:6px;flex:none}footer .tt{flex:0 1 220px}
audio{flex:1;min-width:0;height:40px}
@media(max-width:560px){footer .tt{display:none}h1{font-size:26px}.ah{flex-direction:column;align-items:flex-start}.ah img{width:120px;height:120px}}
</style></head><body>
<header><img src="covers/album.jpg" alt="Sammelcover"><div><div class="sub">${albums.length} Alben · ${tracks.length} Stücke</div><h1>${ALBUM}</h1><div class="sub">${SUB}</div><button class="go" id="go">▶ Alle abspielen</button></div></header>
${sec}
<footer><img id="fc" src="covers/album.jpg" alt=""><span class="tt"><b id="ft">${ALBUM}</b><i id="fa">Stück antippen</i></span><audio id="au" controls preload="none"></audio></footer>
<script>
const items = [...document.querySelectorAll('li[data-id]')], au = document.getElementById('au'); let cur = -1;
function play(i) {
  cur = (i + items.length) % items.length; const li = items[cur], id = li.dataset.id, al = li.dataset.al;
  items.forEach((x) => x.classList.toggle('on', x === li));
  au.src = '../music/' + id + '.mp3'; au.play();
  const t = li.querySelector('b').textContent, a = li.querySelector('i').textContent.split(' · ')[0];
  document.getElementById('fc').src = 'covers/' + al + '.jpg'; document.getElementById('ft').textContent = t; document.getElementById('fa').textContent = a + ' · ' + li.dataset.album;
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t, artist: a, album: li.dataset.album, artwork: [{ src: new URL('covers/' + al + '.jpg', location.href).href, sizes: '600x600', type: 'image/jpeg' }] });
    navigator.mediaSession.setActionHandler('nexttrack', () => play(cur + 1)); navigator.mediaSession.setActionHandler('previoustrack', () => play(cur - 1));
  }
}
items.forEach((li, i) => li.addEventListener('click', (e) => { if (e.target.tagName !== 'A') play(i); }));
au.addEventListener('ended', () => play(cur + 1));
document.getElementById('go').addEventListener('click', () => play(0));
</script></body></html>`;
}

(async () => {
    const { ALBUMS, albumOf, coverSVG } = await import('../src/webgl/Albums.js');
    // Alben in ihrer Reihenfolge, darin die Stücke in Albumfolge; Nummern laufen über alles durch
    const albums = ALBUMS.map((a) => ({ ...a, list: a.tracks.map((id) => tracks.find((t) => t.id === id)).filter(Boolean) })).filter((a) => a.list.length);
    const rest = tracks.filter((t) => !albums.some((a) => a.list.includes(t)));
    if (rest.length) albums.push({ ...albumOf(''), list: rest });
    let nr = 0; albums.forEach((a) => a.list.forEach((t) => { t.nr = ++nr; t.album = a; }));
    tracks.sort((x, y) => x.nr - y.nr);
    fs.rmSync(path.join(OUT, 'covers'), { recursive: true, force: true });
    fs.mkdirSync(path.join(OUT, 'covers'), { recursive: true });
    const browser = await chromium.launch(), pg = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
    const shot = async (svg, file, size) => {
        await pg.setViewportSize({ width: size, height: size });
        await pg.setContent(`<body style="margin:0">${svg.replace('width="1000" height="1000"', `width="${size}" height="${size}"`)}</body>`);
        await pg.screenshot({ path: file, type: 'jpeg', quality: size > 700 ? 90 : 82 });
    };
    const big = EXPORT ? path.join(EXPORT, 'cover') : null;
    if (EXPORT) fs.mkdirSync(big, { recursive: true });
    for (const a of [{ id: 'album' }, ...albums]) {
        const svg = a.id === 'album' ? albumCover() : coverSVG(a);
        await shot(svg, path.join(OUT, 'covers', a.id + '.jpg'), 600);
        if (EXPORT) await shot(svg, path.join(big, a.id + '.jpg'), 1000);
    }
    await browser.close();
    fs.writeFileSync(path.join(OUT, 'index.html'), page(albums));
    if (EXPORT) {
        const m3u = ['#EXTM3U'];
        for (const t of tracks) {
            const name = `${String(t.nr).padStart(2, '0')} ${t.title.replace(/[/:]/g, '-')} - ${t.artist}.mp3`;
            execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(ROOT, 'public', 'music', t.id + '.mp3'), '-i', path.join(big, t.album.id + '.jpg'),
                '-map', '0:a', '-map', '1:v', '-c:a', 'copy', '-c:v', 'mjpeg', '-id3v2_version', '3', '-disposition:v', 'attached_pic',
                '-metadata', `title=${t.title}`, '-metadata', `artist=${t.artist}`, '-metadata', `album=${t.album.title}`, '-metadata', `album_artist=${t.album.artist}`,
                '-metadata', `track=${t.album.list.indexOf(t) + 1}/${t.album.list.length}`, '-metadata', 'genre=Soundtrack', '-metadata', 'date=2026',
                '-metadata:s:v', 'title=Cover', '-metadata:s:v', 'comment=Cover (front)', path.join(EXPORT, name)]);
            m3u.push(`#EXTINF:-1,${t.artist} - ${t.title}`, name);
        }
        fs.writeFileSync(path.join(EXPORT, `${ALBUM}.m3u8`), m3u.join('\n') + '\n');
        fs.copyFileSync(path.join(big, 'album.jpg'), path.join(EXPORT, 'cover.jpg'));
    }
    console.log(tracks.length, 'Stücke');
})();
