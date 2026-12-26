// Prüft jedes Kampagnen-Level darauf, dass seine Ziele erreichbar sind (Dez. 2026, nach einem Tester-Bericht: „soll einen
// Biathlon-Wettkampf ausrichten, findet den Schießstand nicht“). Zwei Teile:
//
//   node tools/levelcheck.mjs              Regeln: jedes Ziel braucht eine Anlage, die in DIESEM Level frei ist (UNLOCK),
//                                          Wettkampf-Disziplinen nur mit freier Anlage, Klasse ≤ erlaubter Klasse, der
//                                          Auftrag in der Geschichte nennt nichts Gesperrtes. Schnell, ohne Browser.
//   node tools/levelcheck.mjs --terrain    zusätzlich im Spiel (Dev-Server muss laufen: npm run dev): je Level gibt es
//        [--url http://localhost:5180]    auf dem Startgrund Bauplätze für jede gebrauchte Anlage, und genug Hänge für die
//        [level …]                         verlangten roten/schwarzen Pistenkilometer;
//                                          Rennstrecken per echtem Bauversuch (Piste + Strecke). Rund eine Minute je Level.
//
// Ende mit Code 1, wenn etwas nicht stimmt. Vor jedem Push, der Level, Ziele, UNLOCK oder Wettkämpfe ändert, laufen lassen.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { CAMPAIGN_LEVELS } from '../src/constants/campaign.js';
import { checkLevel, buildingsToPlace, ITEM } from '../src/constants/levelNeeds.js';

const args = process.argv.slice(2);
const terrain = args.includes('--terrain');
const ui = args.indexOf('--url'), URL = ui >= 0 ? args[ui + 1] : 'http://localhost:5180';
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--url');
const levels = CAMPAIGN_LEVELS.filter(l => !only.length || only.includes(l.id));
let fails = 0;

console.log('— Regeln —');
for (const l of levels) {
    const bad = checkLevel(l);
    console.log(`${String(l.index + 1).padStart(2)} ${l.name.padEnd(22)} ${bad.length ? 'FEHLER' : 'ok'}`);
    for (const b of bad) console.log('     · ' + b);
    fails += bad.length;
}

if (terrain) {
    const req = createRequire(import.meta.url);
    let pw;
    try { pw = req('playwright'); } catch { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
    const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    console.log('\n— Gelände (nur eigener Startgrund; „mit Zukauf“ = ganzes Spielfeld) —');
    for (const l of levels) {
        const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
        const errs = [];
        page.on('pageerror', e => errs.push(e.message));
        await page.goto(`${URL}/?level=${l.id}`);
        await page.waitForFunction(() => window.__mtCam && window.__mtCam.placeWhy, null, { timeout: 180000 });
        const want = buildingsToPlace(l);
        const tgt = (t) => (l.objectives.find(o => o.type === t) || {}).target || 0;
        const res = await page.evaluate(({ want }) => {
            const c = window.__mtCam, N = c.gridN(), out = { spots: {}, red: [0, 0], black: [0, 0] };
            for (const k of want) {
                let own = 0, piste = 0;
                for (let y = 2; y < N - 2; y += 3) for (let x = 2; x < N - 2; x += 3) {
                    const w = c.placeWhy(k, x, y);
                    if (!w) own++; else if (w === 'keine passende Piste') piste++;
                }
                out.spots[k] = piste > 0 && !own ? 'piste' : own;
            }
            // Gefälle: je Kachel (Raster 2 → ×4), ab 35 % rot, ab 55 % schwarz; [eigener Grund, ganzes Feld]
            for (let y = 2; y < N - 8; y += 2) for (let x = 2; x < N - 8; x += 2) {
                const g = c.grade(x, y), own = c.ownLand(x, y) ? 1 : 0;
                if (g >= 35) { out.red[1] += 4; out.red[0] += 4 * own; }
                if (g >= 55) { out.black[1] += 4; out.black[0] += 4 * own; }
            }
            return out;
        }, { want });
        const bad = [], warn = [];
        for (const k of want) {
            const v = res.spots[k];
            if (v === 'piste') continue;                                   // Strecken/Anlagen auf der Piste: brauchen erst eine Piste
            if (v < 3) bad.push(`${ITEM[k]?.name || k}: kein Bauplatz auf dem Startgrund`);
        }
        // grob: 1 km Piste ≙ 300 Kacheln Länge; die steile Fläche muss mindestens so viele Kacheln haben
        for (const [t, key, name] of [['piste_km_red', 'red', 'rote'], ['piste_km_black', 'black', 'schwarze']]) {
            const km = tgt(t); if (!km) continue;
            const need = km * 300, [own, all] = res[key];
            if (all < need) bad.push(`${name} Pisten ${km} km: im ganzen Feld nur ${all} steile Kacheln (≈ ${(all / 300).toFixed(1)} km)`);
            else if (own < need) warn.push(`${name} Pisten ${km} km: auf dem Startgrund nur ≈ ${(own / 300).toFixed(1)} km, mit Zukauf ≈ ${(all / 300).toFixed(1)} km`);
        }
        // Loipe: gibt es auf dem Startgrund Runden der verlangten Länge (50 Kacheln je km), auf denen kein Abschnitt gesperrt ist?
        const lk = tgt('loipe_km');
        if (lk) {
            res.loipe = await page.evaluate((km) => {
                const c = window.__mtCam, N = c.gridN(), R = km * 50 / (2 * Math.PI) * 1.05; let ok = 0;
                for (let y = 8; y < N - 8; y += 6) for (let x = 8; x < N - 8; x += 6) for (const f of [1, 1.5, 0.67]) {
                    const q = Array.from({ length: 17 }, (_, i) => ({ gx: x + Math.cos(i / 8 * Math.PI) * R * f, gy: y + Math.sin(i / 8 * Math.PI) * R / f }));
                    if (q.every((p, i) => c.ownLand(p.gx, p.gy) && (!i || !c.loipeWhy(q[i - 1], p)))) { ok++; break; }
                }
                return ok;
            }, lk);
            if (res.loipe < 3) bad.push(`Loipe ${lk} km: auf dem Startgrund nur ${res.loipe} mögliche Runden`);
        }
        // Rennstrecken: ECHTER Bauversuch – längste gerade Trasse auf eigenem Grund suchen (je 8 Kacheln höchstens leicht bergauf,
        // insgesamt bergab), extrabreite Piste anlegen, Strecke darauf prüfen. (Nur der Falllinie zu folgen war zu streng: Pisten
        // dürfen schräg über den Hang laufen.)
        const races = want.filter(k => ['race_sl', 'race_gs', 'race_dh', 'racecourse'].includes(k));
        res.race = races.length ? await page.evaluate((races) => {
            const c = window.__mtCam, d = window.__mtApi.__dbg(), N = c.gridN(), LEN = { race_sl: 84, race_gs: 150, race_dh: 260, racecourse: 84 };
            const okTile = (x, y) => x > 3 && y > 3 && x < N - 4 && y < N - 4 && c.ownLand(x, y);
            const cands = [];
            for (let y = 6; y < N - 6; y += 8) for (let x = 6; x < N - 6; x += 8) {
                if (!c.ownLand(x, y)) continue;
                for (let a = 0; a < 24; a++) {
                    const dx = Math.cos(a * Math.PI / 12), dy = Math.sin(a * Math.PI / 12), h0 = c.height(x, y); let L = 0, h = h0;
                    while (L < 340) { const nx = x + dx * (L + 8), ny = y + dy * (L + 8); if (!okTile(nx, ny)) break; const h2 = c.height(nx, ny); if (h2 - h > 0.64) break; h = h2; L += 8; }
                    if (L >= 90 && h0 - h > L * 0.02) cands.push([L, x, y, dx, dy]);
                }
            }
            cands.sort((p, q) => q[0] - p[0]);
            d.setMoney(1e9); d.setPisteWidth('xwide');
            const out = {};
            for (const k of races) {
                out[k] = 'keine Trasse';
                for (const [L, x, y, dx, dy] of cands.filter(q => q[0] >= LEN[k] + 16).slice(0, 6)) {
                    const pts = []; for (let s = 0; s <= L; s += 8) pts.push({ gx: x + dx * s, gy: y + dy * s });
                    try { d.buildPistePath(pts); } catch (e) { out[k] = 'Piste: ' + e.message; continue; }
                    const mid = pts[Math.floor(pts.length / 2)], w = c.placeWhy(k, mid.gx, mid.gy);
                    out[k] = w ? (c.why() || w) : 'ok';
                    if (!w) break;
                }
            }
            return out;
        }, races) : {};
        for (const k of races) if (res.race[k] !== 'ok') bad.push(`${ITEM[k]?.name || k} ${ITEM[k]?.variant || ''}: auf dem Startgrund nicht baubar (${res.race[k]})`);
        if (errs.length) bad.push('Fehler beim Laden: ' + errs[0]);
        console.log(`${String(l.index + 1).padStart(2)} ${l.name.padEnd(22)} ${bad.length ? 'FEHLER' : 'ok'}  ` +
            want.map(k => `${k}:${res.spots[k]}`).join(' ') + (races.length ? `  Strecken ${races.map(k => k + ':' + res.race[k]).join(' ')}` : '') + `  rot ${res.red[0]}/${res.red[1]}  schwarz ${res.black[0]}/${res.black[1]}${lk ? '  Loipenrunden ' + res.loipe : ''}`);
        for (const b of bad) console.log('     · ' + b);
        for (const w of warn) console.log('     ~ ' + w);
        fails += bad.length;
        await page.close();
    }
    await browser.close();
}
console.log(fails ? `\n${fails} Problem(e).` : '\nAlles erreichbar.');
process.exit(fails ? 1 : 0);
