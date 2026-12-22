// ============================================================
// TON ZUM FEUERWERK (NightShow3D.js) – keine Tondateien: Abschuss, Pfeifen, Knall und Knistern werden EINMAL als kurze
// Klangstücke gerechnet und je Rakete nur noch abgespielt (zwei bis fünf Quellen, kein Dauerbetrieb).
//   Entfernung   leiser, dumpfer und später (der Schall braucht seine Zeit, höchstens 1,3 s)
//   Richtung     links/rechts nach der Lage im Bild
//   Echo         der Knall kommt vom Berg noch einmal dumpf zurück
// Läuft über den Ton-Schalter des Spiels (`mt.skiSound`); der AudioContext entsteht erst bei einer Eingabe des Spielers.
// ============================================================
import { skiSoundWanted } from './SkiSound.js';

const U_M = 10 / 6;             // eine Welteinheit in Metern

/** Klangstücke rechnen. `K` = { launch, whistle[3], boom[3], crackle[2], sizzle } als AudioBuffer. */
export function renderKit(ctx) {
    const sr = ctx.sampleRate, R = Math.random;
    const make = (secs, fn) => { const b = ctx.createBuffer(1, Math.ceil(secs * sr), sr); fn(b.getChannelData(0)); return b; };
    const norm = (d, to) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= to / m; };
    // Abschuss: kurzer dumpfer Stoß aus dem Mörser
    const launch = make(0.35, (d) => {
        let lp = 0, ph = 0;
        for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((R() * 2 - 1) - lp) * 0.09; ph += 2 * Math.PI * (62 + 70 * Math.exp(-t * 30)) / sr; d[i] = (Math.sin(ph) * 0.8 + lp * 1.6) * Math.exp(-t * 15) * Math.min(1, t * 700); }
        norm(d, 0.8);
    });
    // Pfeifen: steigt mit der Rakete, wird oben dünner; leichtes Trillern und etwas Zischen
    const whistle = [[1500, 3100, 0], [1100, 2500, 26], [2100, 3600, 15]].map(([f0, f1, tr]) => make(1.2, (d) => {
        let ph = 0, hp = 0, last = 0;
        for (let i = 0; i < d.length; i++) {
            const t = i / sr, u = t / 1.2, f = f0 + (f1 - f0) * Math.pow(Math.sin(Math.min(1, u * 1.12) * Math.PI / 2), 0.8) - Math.max(0, u - 0.8) * 1600 + Math.sin(t * 2 * Math.PI * (tr || 7)) * (tr ? 130 : 22);
            ph += 2 * Math.PI * f / sr; const w = R() * 2 - 1; hp = 0.82 * (hp + w - last); last = w;
            const env = Math.min(1, t * 9) * Math.pow(Math.max(0, 1 - u), 0.7);
            d[i] = (Math.sin(ph) * 0.75 + Math.sin(ph * 2) * 0.14 + hp * 0.12) * env;
        }
        norm(d, 0.7);
    }));
    // Knall: harter Schlag, dann rollender Bauch
    const boom = [1, 0.8, 1.25].map((k) => make(1.9, (d) => {
        let l1 = 0, l2 = 0, br = 0, ph = 0;
        for (let i = 0; i < d.length; i++) {
            const t = i / sr, w = R() * 2 - 1;
            l1 += (w - l1) * (0.02 + 0.55 * Math.exp(-t * 26)); l2 += (l1 - l2) * 0.35; br += (w - br) * 0.012;
            ph += 2 * Math.PI * (34 + 75 * Math.exp(-t * 14)) * k / sr;
            const roll = 1 + 0.45 * Math.sin(t * 21 * k) * Math.sin(t * 8.3);
            d[i] = Math.min(1, t * 1500) * (l2 * 2.4 * Math.exp(-t * 7) + Math.sin(ph) * 0.95 * Math.exp(-t * 5.5) + br * 9 * roll * Math.exp(-t * 2.6)) * Math.min(1, (1.9 - t) * 4);
        }
        for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.3);
        norm(d, 0.95);
    }));
    // Knistern: viele kleine Knackser, erst dicht, dann vereinzelt
    const crackle = [110, 60].map((n) => make(1.9, (d) => {
        for (let q = 0; q < n; q++) {
            const t0 = Math.pow(R(), 1.5) * 1.75, at = Math.floor(t0 * sr), a = (0.25 + 0.75 * R()) * (1 - t0 / 2.1), len = Math.floor(sr * (0.004 + R() * 0.01)); let last = 0;
            for (let i = 0; i < len && at + i < d.length; i++) { const w = R() * 2 - 1; d[at + i] += (w - last * 0.75) * a * Math.exp(-i / len * 5); last = w; }
        }
        norm(d, 0.7);
    }));
    return { launch, whistle, boom, crackle };
}

/** Summe: Begrenzer davor, damit das Finale nicht übersteuert. */
export function makeBus(ctx, dest) {
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 9; comp.knee.value = 8; comp.attack.value = 0.002; comp.release.value = 0.22;
    const out = ctx.createGain(); out.gain.value = 0.9; comp.connect(out); out.connect(dest);
    return comp;
}

/** Eine Rakete abspielen. `s`: up = Steigzeit, dist = Abstand in Einheiten, pan −1…1, big, willow (Goldregen), whistle, t0 = Startzeit. */
export function playShell(ctx, bus, K, s) {
    const near = 1 / (1 + Math.pow(s.dist / 95, 1.35)), late = Math.min(1.3, s.dist * U_M / 340), t0 = (s.t0 ?? ctx.currentTime) + 0.01 + late;
    if (near < 0.03) return;
    const cut = Math.max(650, 15000 * Math.exp(-s.dist / 170));
    const play = (buf, at, vol, f, rate = 1, pan = s.pan) => {
        const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; lp.Q.value = 0.3;
        const g = ctx.createGain(); g.gain.value = vol; src.connect(lp); lp.connect(g);
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); g.connect(p); p.connect(bus); src.onended = () => p.disconnect(); }
        else { g.connect(bus); src.onended = () => g.disconnect(); }
        src.start(at);
    };
    const any = (a) => a[(Math.random() * a.length) | 0], v = near * (s.vol ?? 1), r = () => 0.88 + Math.random() * 0.24;
    play(K.launch, t0, 0.5 * v, cut, r());
    if (s.whistle) play(any(K.whistle), t0 + 0.02, 0.2 * v, cut * 1.3, 1.2 / Math.max(0.6, s.up) * (0.97 + Math.random() * 0.06));
    const tb = t0 + s.up;
    play(any(K.boom), tb, (s.willow ? 0.6 : 0.85) * v * (s.big || 1), cut, r());
    play(any(K.boom), tb + 0.42 + Math.random() * 0.35, 0.24 * v, Math.min(520, cut), 0.8 * r(), -s.pan * 0.8);        // Echo vom Gegenhang
    if (s.willow || s.crackle) play(any(K.crackle), tb + (s.willow ? 0.35 : 0.5), 0.34 * v, cut * 1.4, r());
}

export function createFireworkSound() {
    let ctx = null, bus = null, kit = null;
    const EV = ['pointerup', 'touchend', 'click', 'keydown'];
    const unlock = () => {
        try {
            if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { off(); return; } ctx = new AC(); bus = makeBus(ctx, ctx.destination); }
            if (ctx.state === 'suspended') ctx.resume();
            if (ctx.state === 'running') off();
        } catch { off(); }
    };
    const off = () => { for (const e of EV) window.removeEventListener(e, unlock); };
    for (const e of EV) window.addEventListener(e, unlock, { passive: true });
    return {
        shell(s) {
            if (!ctx || ctx.state !== 'running' || document.hidden || !skiSoundWanted()) return;
            if (!kit) kit = renderKit(ctx);
            playShell(ctx, bus, kit, s);
        },
        /** Lawine: „Wumm“ beim Reißen, dann Grollen. Liefert `set(stärke, abstand)` und `stop()`. */
        avalanche(dist) {
            if (!ctx || ctx.state !== 'running' || document.hidden || !skiSoundWanted()) return null;
            if (!kit) kit = renderKit(ctx);
            playShell(ctx, bus, { ...kit, launch: kit.boom[2], boom: [kit.boom[2]] }, { up: 0.5, dist: dist * 0.6, pan: 0, big: 1, vol: 1.1 });
            const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 4, sr), d = b.getChannelData(0); let l = 0, m = 0;
            for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.02 * w) / 1.02; m += (w - m) * 0.12; d[i] = l * 3.2 + m * 0.22 * (0.6 + 0.4 * Math.sin(i / sr * Math.PI * 2 * 3.5) * Math.sin(i / sr * Math.PI * 2 * 0.75)); }
            for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[d.length - 4000 + i] * (1 - k); }
            const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopEnd = 4 - 4000 / sr; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120; const g = ctx.createGain(); g.gain.value = 0;
            src.connect(lp); lp.connect(g); g.connect(bus); src.start();
            return { set(v, r) { const n = 1 / (1 + Math.pow(r / 80, 1.3)), t = ctx.currentTime; g.gain.setTargetAtTime(skiSoundWanted() ? 0.75 * v * n : 0, t, 0.12); lp.frequency.setTargetAtTime(110 + 1500 * v * Math.exp(-r / 120), t, 0.15); }, stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); src.stop(ctx.currentTime + 1); src.onended = () => g.disconnect(); } catch { /* schon aus */ } } };
        },
        /** Suchhund schlägt an: zwei kurze „Wuff“ (Sägezahn mit fallender Tonhöhe durch zwei Formanten, etwas Hauch). */
        bark(dist, deep = 1) {
            if (!ctx || ctx.state !== 'running' || document.hidden || !skiSoundWanted()) return;
            const vol = 0.5 / (1 + Math.pow(dist / 16, 1.5)); if (vol < 0.006) return;
            for (const [at, k] of [[0, 1], [0.2 + Math.random() * 0.05, 0.85]]) {
                const t = ctx.currentTime + at, out = ctx.createGain(), o1 = ctx.createOscillator(), f0 = (330 + Math.random() * 40) * deep * (k + 0.1);
                o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f0 * 0.75, t); o1.frequency.linearRampToValueAtTime(f0 * 1.3, t + 0.025); o1.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.14);
                const nb = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.15), ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
                const ns = ctx.createBufferSource(), ng = ctx.createGain(); ns.buffer = nb; ng.gain.value = 0.35;
                for (const [f, q, g] of [[620 * deep, 3, 1.4], [1350 * deep, 4, 0.8]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.14); b.Q.value = q; bg.gain.value = g; o1.connect(b); ng.connect(b); b.connect(bg); bg.connect(out); }
                ns.connect(ng); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(vol * k, t + 0.018); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
                out.connect(bus); o1.start(t); ns.start(t); o1.stop(t + 0.17); ns.stop(t + 0.17);
            }
        },
        /** Klangstücke vorab rechnen (rund 30 ms) – beim Start der Abfahrt, nicht erst bei der ersten Rakete. */
        warm() { if (ctx && !kit) kit = renderKit(ctx); },
        dispose() { off(); if (ctx) { try { ctx.close(); } catch { /* schon zu */ } } ctx = null; }
    };
}
