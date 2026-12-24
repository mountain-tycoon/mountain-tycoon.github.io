// Duell gegen Falk Protzmann auf einer Piste des Spielers: Strecke (Weg der Piste), der Gegner als echte Figur mit
// eigenem Fahrmodell. Den Ablauf (Startuhr, Ziel, Ergebnis) führt SkiRun.js, hier stehen Strecke und Gegner.
import * as THREE from 'three';
import { makePlayerSkier } from './SkiFigure.js';
import { composeOutfit, presetSelection } from './SkiOutfits.js';

const GOLD = 0xe0a81c, WHITE = 0xf6f1e4, DARK = 0x17181c;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Protzmann im goldenen Rennanzug: silbernes Haar, Schnauzer, Pilotenbrille. */
export const rivalOutfit = () => ({
    ...composeOutfit(presetSelection('racer'), 'alpin', null, { sex: 'm', height: 'l', build: 'strong', skin: 2, hairStyle: 'side', hairCol: 0xc9ccd2, beard: 'mustache', hat: false }),
    head: 'none', eyes: 'none', brand: 'GIPFELGOLD', jacket: GOLD, sleeve: GOLD, yoke: WHITE, panel: GOLD, trim: WHITE, pants: GOLD, knee: WHITE, boot: WHITE, bootDark: DARK, glove: WHITE,
    ski: GOLD, skiTop: DARK, pole: GOLD, skiBrand: 'GIPFELGOLD', hair: 0xc9ccd2, bands: 1
});

/** Strecke aus Weltpunkten { x, z }: gleichmäßig abgetastet, mit Richtung und Krümmung. */
export function makeDuelTrack(pts, surfaceAt) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const STEP = 1, n = Math.max(2, Math.floor(cum[cum.length - 1] / STEP)), X = [], Z = [];
    for (let k = 0, i = 0; k <= n; k++) {
        const d = Math.min(k * STEP, cum[cum.length - 1]); while (i < pts.length - 2 && cum[i + 1] < d) i++;
        const f = (d - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); X.push(pts[i].x + (pts[i + 1].x - pts[i].x) * f); Z.push(pts[i].z + (pts[i + 1].z - pts[i].z) * f);
    }
    for (let r = 0; r < 14; r++) for (let k = 1; k < n; k++) { X[k] += ((X[k - 1] + X[k + 1]) / 2 - X[k]) * 0.6; Z[k] += ((Z[k - 1] + Z[k + 1]) / 2 - Z[k]) * 0.6; }
    const len = n * STEP;
    const at = (s, out = {}) => {
        const q = clamp(s / STEP, 0, n - 0.001), k = Math.floor(q), f = q - k, a = Math.max(0, k - 1), b = Math.min(n, k + 2);
        out.x = X[k] + (X[k + 1] - X[k]) * f; out.z = Z[k] + (Z[k + 1] - Z[k]) * f; out.ang = Math.atan2(X[b] - X[a], Z[b] - Z[a]); return out;
    };
    /** Wie weit ist jemand auf der Strecke? Gesucht wird nur in der Nähe des letzten Stands – Abkürzen über eine Schleife zählt nicht. */
    const locate = (x, z, s0) => {
        let best = s0, bd = 1e9;
        for (let k = Math.max(0, Math.floor(s0 / STEP) - 6); k <= Math.min(n, Math.floor(s0 / STEP) + 14); k++) { const d = Math.hypot(X[k] - x, Z[k] - z); if (d < bd) { bd = d; best = k * STEP; } }
        return { s: best, d: bd };
    };
    const slope = (s) => { const a = at(s - 1.5), b = at(s + 1.5); return (surfaceAt(b.x, b.z) - surfaceAt(a.x, a.z)) / Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z)); };
    const curve = (s) => { const d = at(s + 5).ang - at(s - 5).ang; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 10; };
    return { len, at, locate, slope, curve };
}

/** Der Gegner. `skill` um 1; `side` = Startseite (±1). */
export function createDuelRival({ scene, surfaceAt, track, skill = 1, scale = 1, s0 = 6, side = 1 }) {
    const fig = makePlayerSkier(rivalOutfit()); fig.scale.setScalar(scale); scene.add(fig);
    const ud = fig.userData, st = { s: s0, v: 0, t: 0, lat: side * 1.3, done: false, fin: 0 }, _q = {};
    let lean = 0, ph = Math.random() * 6, py = 0, tilt = 0;
    const put = (dt) => {
        const q = track.at(st.s, _q), go = clamp(st.v / 5, 0, 1);
        // Schwünge: von Seite zu Seite über die Piste, bei Tempo weiter ausholend
        ph += dt * (0.55 + st.v * 0.06) * go;
        const want = side * 1.3 * (1 - go) + Math.sin(ph * 2) * 1.9 * go, was = st.lat; st.lat += (want - st.lat) * Math.min(1, dt * 3);
        const dl = dt > 0 ? (st.lat - was) / dt : 0, x = q.x + Math.cos(q.ang) * st.lat, z = q.z - Math.sin(q.ang) * st.lat;
        const y = surfaceAt(x, z), sl = -track.slope(st.s); py = dt > 0 ? Math.max(y, py + (y - py) * Math.min(1, dt * 14)) : y;
        const turn = clamp(Math.cos(ph * 2) * go + track.curve(st.s) * 4, -1, 1);
        lean += (-Math.cos(ph * 2 + 1.3) * 0.42 * go * clamp(st.v / 11, 0, 1) - lean) * Math.min(1, dt * 6); tilt += (Math.atan(sl) - tilt) * Math.min(1, dt * 8 + (dt ? 0 : 1));
        fig.position.set(x, py + 0.02, z);
        fig.rotation.order = 'YXZ'; fig.rotation.set(tilt, q.ang + Math.atan2(dl, Math.max(3, st.v)), lean);
        if (st.done) ud.setPose({ bendL: 0.2, bendR: 0.2, lean: 0.1, armX: st.won ? -2.7 + Math.sin(st.t * 9) * 0.2 : 0.1, armXR: st.won ? -2.7 - Math.sin(st.t * 9) * 0.2 : -0.9, elbow: -0.3, elbowR: st.won ? -0.3 : -1.6, armOut: 0.3 });
        else if (st.v < 0.4) ud.setPose({ bendL: 0.25, bendR: 0.25, lean: 0.25, armX: -0.5, elbow: -0.6, armOut: 0.25 });
        else { const iL = lean > 0 ? 1 : 0, e = Math.abs(lean) * 0.6; ud.setPose({ bendL: 0.55 + (iL ? e : -e * 0.4), bendR: 0.55 + (iL ? -e * 0.4 : e), lean: 0.5, roll: -lean * 0.6, look: turn * 0.15, armX: -0.55, elbow: -0.5, armOut: 0.35, pole: 1.1 }); }
        if (ud.setWind) ud.setWind(st.v / 16, st.t); if (ud.face) ud.face(st.t, { smile: st.done && !st.won ? 0 : 0.9, ouch: st.done && !st.won ? 0.6 : 0 });
    };
    put(0);
    return {
        state: st, fig,
        /** `ps` = Stand des Spielers auf der Strecke: liegt der Abstand weit auseinander, fährt der Gegner etwas gemächlicher bzw. schärfer. */
        step(dt, ps, go) {
            st.t += dt;
            if (go && !st.done) {
                const sl = track.slope(st.s), G = 8.4, band = 1 + clamp((ps - st.s) / 70, -0.13, 0.09), k = skill * band;
                let a = -G * sl / Math.sqrt(1 + sl * sl) - 0.05 * G - 0.0105 * st.v * st.v / (k * k);
                if (st.v < 4.2) a += 3.4;
                st.v = clamp(st.v + a * dt, 0, 24);
                const vmax = k * 1.05 * Math.sqrt(9 / Math.max(0.02, track.curve(st.s + st.v * 0.4))); if (st.v > vmax) st.v += (vmax - st.v) * Math.min(1, dt * 2.2);
                st.v = Math.max(st.v, 2); st.s += st.v / Math.sqrt(1 + sl * sl) * dt;
                if (st.s >= track.len - 3) { st.done = true; st.fin = st.t; }
            } else if (st.done) { st.v *= Math.exp(-2.4 * dt); st.s = Math.min(track.len - 0.5, st.s + st.v * dt); }
            put(dt);
        },
        cheer(won) { st.won = won; },
        dispose() { scene.remove(fig); fig.traverse(o => { o.geometry?.dispose?.(); }); }
    };
}
