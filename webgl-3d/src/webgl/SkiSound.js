// ============================================================
// TON BEIM SELBSTFAHREN – ohne Tondateien, alles aus Rauschen und
// zwei Summern erzeugt (Web Audio):
//   Fahrtwind      Rauschen, mit dem Tempo lauter und heller
//   Kanten/Schnee  kratziges Band, in der Kurve und beim Bremsen
//   Lift           tiefes Surren während der Bergfahrt, in der Kabine gedämpft
//   Landung        kurzer dumpfer Schlag
//   Motor          Fahrzeuge, die der Spieler selbst fährt: Auto, Skidoo, Pistenraupe, Heli
// Der Ton startet erst nach einer Eingabe des Spielers (Browser-Regel)
// und lässt sich abschalten; die Wahl bleibt je Gerät gespeichert.
// ============================================================

const KEY = 'mt.skiSound';

export function skiSoundWanted() {
    try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
}

// Klang je Fahrzeug: Grundton im Leerlauf (f0) und Zuwachs bis Vollgas (f1), Oberton, Tiefpass, wie stark der
// Motor „tuckert" (chug: Diesel der Raupe kräftig, Auto kaum), Lautstärke, wie schnell die Drehzahl steigt/fällt.
const MOTORS = {
    car:  { f0: 38, f1: 85,  harm: 2.01, saw: 0.5,  sq: 0.12, lp0: 260, lp1: 700,  div: 2, chug: 0.12, vol: 0.16, vmax: 22, idleRev: 0.08, up: 2.2, down: 1.6 },
    sled: { f0: 62, f1: 150, harm: 1.5,  saw: 0.55, sq: 0.3,  lp0: 500, lp1: 2100, div: 1, chug: 0.3,  vol: 0.17, vmax: 20, idleRev: 0.12, up: 4.5, down: 2.6 },
    cat:  { f0: 30, f1: 42,  harm: 2.5,  saw: 0.6,  sq: 0.22, lp0: 200, lp1: 380,  div: 4, chug: 0.5,  vol: 0.24, vmax: 7,  idleRev: 0.15, up: 1.4, down: 1.0 },
    heli: { rotor: true, vmax: 26, idleRev: 0.3, up: 0.8, down: 0.5 },
};

export function createSkiSound() {
    let ctx = null, master = null, parts = null, noise = null, engine = null, rev = 0, iceT = 0;
    let wanted = skiSoundWanted();

    const noiseBuffer = (c) => {
        const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = w * 0.55 + last * 6; }   // weiß + etwas braun
        return buf;
    };
    const build = () => {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
        const buf = noise = noiseBuffer(ctx);
        const band = (type, freq, q) => {
            const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
            const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
            const g = ctx.createGain(); g.gain.value = 0;
            src.connect(f); f.connect(g); g.connect(master); src.start();
            return { f, g };
        };
        const hum = (freq) => {
            const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
            const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
            const g = ctx.createGain(); g.gain.value = 0;
            o.connect(f); f.connect(g); g.connect(master); o.start();
            return { o, f, g };
        };
        // ---- Motor: zwei Sägezahn-Summer (Grundton + Oberton) hinter einem Tiefpass, im Takt der Zündungen
        // an- und abschwellend (pulse); für den Heli ein Rauschband, das die Rotorblätter zerhacken (chop).
        const mix = ctx.createGain(); mix.gain.value = 0; mix.connect(master);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 1.2;
        const am = ctx.createGain(); am.gain.value = 1; lp.connect(am); am.connect(mix);
        const osc = (type) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = 40; const g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(lp); o.start(); return { o, g }; };
        const e1 = osc('sawtooth'), e2 = osc('square');
        const pulse = ctx.createOscillator(); pulse.type = 'sine'; pulse.frequency.value = 12;
        const pulseG = ctx.createGain(); pulseG.gain.value = 0; pulse.connect(pulseG); pulseG.connect(am.gain); pulse.start();
        const rs = ctx.createBufferSource(); rs.buffer = buf; rs.loop = true;
        const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 520; rf.Q.value = 0.6;
        const rg = ctx.createGain(); rg.gain.value = 0; const rotor = ctx.createGain(); rotor.gain.value = 0;
        rs.connect(rf); rf.connect(rg); rg.connect(rotor); rotor.connect(master); rs.start();
        const chop = ctx.createOscillator(); chop.type = 'sawtooth'; chop.frequency.value = 13;
        const chopG = ctx.createGain(); chopG.gain.value = 0.5; chop.connect(chopG); chopG.connect(rg.gain); rg.gain.value = 0.5; chop.start();
        const whine = ctx.createOscillator(); whine.type = 'sine'; whine.frequency.value = 900;
        const whineG = ctx.createGain(); whineG.gain.value = 0; whine.connect(whineG); whineG.connect(master); whine.start();
        engine = { mix, lp, e1, e2, pulse, pulseG, rotor, rf, chop, whine, whineG };
        parts = { wind: band('lowpass', 400, 0.4), edge: band('bandpass', 2600, 0.9), ice: band('bandpass', 5200, 5), ice2: band('highpass', 7000, 0.7), lift: hum(58), lift2: hum(87.5) };
        return true;
    };
    const to = (param, value, t = 0.12) => { param.setTargetAtTime(value, ctx.currentTime, t); };

    return {
        wanted: () => wanted,
        /** Ein- oder ausschalten (bleibt gespeichert). */
        setWanted(v) {
            wanted = !!v;
            try { localStorage.setItem(KEY, wanted ? '1' : '0'); } catch { /* privater Modus */ }
            if (ctx) to(master.gain, wanted ? 0.9 : 0, 0.08);
        },
        /** Beim Losfahren aufrufen – aus einer Eingabe des Spielers heraus. */
        start() {
            try {
                if (!ctx && !build()) return;
                if (ctx.state === 'suspended') ctx.resume();
                to(master.gain, wanted ? 0.9 : 0, 0.3);
            } catch { ctx = null; }
        },
        stop() {
            if (!ctx) return;
            to(master.gain, 0, 0.15);
            for (const k of ['wind', 'edge', 'ice', 'ice2', 'lift', 'lift2']) to(parts[k].g.gain, 0, 0.1);
            to(engine.mix.gain, 0, 0.1); to(engine.rotor.gain, 0, 0.1); to(engine.whineG.gain, 0, 0.1); rev = 0;
        },
        /**
         * Je Bild: v Tempo, carve 0…1 (Kurve/Bremsen), air in der Luft, snow Schnee unter den Ski,
         * ride Bergfahrt, cabin in der Kabine (alles gedämpft).
         */
        update(s) {
            if (!ctx || !wanted) return;
            const sp = Math.min(1, s.v / 20);
            const muffle = s.cabin ? 0.3 : 1;
            to(parts.wind.g.gain, (s.ride ? 0.05 : 0.015 + sp * sp * 0.36) * muffle + (s.air ? 0.05 : 0));
            to(parts.wind.f.frequency, s.cabin ? 260 : 320 + sp * 1500);
            const grip = s.ride || s.air || !s.snow ? 0 : Math.min(1, s.carve) * (0.14 + sp * 0.56) + sp * 0.07;      // Schnee unter den Ski: auch geradeaus ein leises Rauschen
            to(parts.edge.g.gain, grip * 0.78, 0.06);
            to(parts.edge.f.frequency, 1700 + sp * 2200);
            // Eis (Rennpiste, zerfahrene Piste): in der Kurve ein hartes, hohes Kratzen der Kanten, das mit dem Druck flattert
            const ice = (s.ice || 0) * (s.ride || s.air || !s.snow ? 0 : Math.min(1, Math.max(0, s.carve - 0.12) * 1.5) * (0.25 + sp * 0.75));
            iceT += (s.dt || 0.016) * (38 + sp * 30);
            const chat = 0.62 + 0.38 * Math.sin(iceT) * Math.sin(iceT * 0.37 + 1);
            to(parts.ice.g.gain, ice * 0.85 * chat, 0.02);
            to(parts.ice.f.frequency, 4200 + sp * 2600 + Math.sin(iceT * 0.21) * 500, 0.03);
            to(parts.ice2.g.gain, ice * 0.16, 0.04);
            // ---- Motor: Drehzahl folgt träge Tempo und Gas ----
            const E = engine, m = s.motor;
            if (m) {
                const M = MOTORS[m.kind] || MOTORS.car;
                const want = Math.min(1, M.idleRev + Math.min(1, Math.abs(m.v) / M.vmax) * 0.62 + (m.gas ? 0.22 : 0) + (m.air ? 0.2 : 0));
                rev += (want - rev) * Math.min(1, (want > rev ? M.up : M.down) * (s.dt || 0.016));
                if (M.rotor) {
                    to(E.mix.gain, 0, 0.2);
                    to(E.rotor.gain, 0.5 + rev * 0.35, 0.3); to(E.rf.frequency, 380 + rev * 500, 0.3);
                    to(E.chop.frequency, 9 + rev * 9, 0.4);
                    to(E.whine.frequency, 700 + rev * 700, 0.4); to(E.whineG.gain, 0.012 + rev * 0.014, 0.4);
                } else {
                    const f = M.f0 + rev * M.f1;
                    to(E.e1.o.frequency, f, 0.05); to(E.e2.o.frequency, f * M.harm, 0.05);
                    to(E.e1.g.gain, M.saw); to(E.e2.g.gain, M.sq);
                    to(E.lp.frequency, M.lp0 + rev * M.lp1, 0.08);
                    to(E.pulse.frequency, f / M.div, 0.05); to(E.pulseG.gain, M.chug * (1 - rev * 0.5));
                    to(E.mix.gain, M.vol * (0.45 + rev * 0.55 + (m.gas ? 0.12 : 0)), 0.1);
                    to(E.rotor.gain, 0, 0.2); to(E.whineG.gain, 0, 0.2);
                }
            } else if (rev > 0 || s.motor === null) {
                rev = 0; to(E.mix.gain, 0, 0.25); to(E.rotor.gain, 0, 0.4); to(E.whineG.gain, 0, 0.3);
            }
            const lift = s.ride ? (s.cabin ? 0.05 : 0.03) : 0;
            to(parts.lift.g.gain, lift, 0.4); to(parts.lift2.g.gain, lift * 0.6, 0.4);
        },
        /** Kurzer Signalton (Countdown im Starthaus). */
        beep(freq = 520, secs = 0.12, vol = 0.3) {
            if (!ctx || !wanted) return;
            const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
            // Startuhr: reiner, harter Piepton (Sinus mit einem Hauch Oberton), klar an- und abgeschnitten
            o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
            const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t); g2.gain.value = 0.18;
            o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + secs + 0.05);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
            g.gain.setValueAtTime(vol, t + secs); g.gain.exponentialRampToValueAtTime(0.0001, t + secs + 0.02);
            o.connect(g); g.connect(master); o.start(t); o.stop(t + secs + 0.1);
        },
        /** Dumpfer Schlag bei der Landung (strength 0…1). */
        thump(strength) {
            if (!ctx || !wanted) return;
            const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
            o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 + 0.4 * Math.min(1, strength), t + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
            o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.35);
        },
        /** Schuss am Biathlonstand: trockener Knall, bei einem Treffer klappt die Scheibe hörbar um. */
        shot(hit) {
            if (!ctx || !wanted) return;
            const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
            src.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
            src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + 0.2);
            if (!hit) return;
            const o = ctx.createOscillator(), g2 = ctx.createGain(), t2 = t + 0.09;
            o.type = 'triangle'; o.frequency.setValueAtTime(1500, t2); o.frequency.exponentialRampToValueAtTime(900, t2 + 0.12);
            g2.gain.setValueAtTime(0.0001, t2); g2.gain.exponentialRampToValueAtTime(0.3, t2 + 0.006); g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.2);
            o.connect(g2); g2.connect(master); o.start(t2); o.stop(t2 + 0.25);
        },
        dispose() { try { ctx?.close(); } catch { /* schon zu */ } ctx = null; }
    };
}
