import * as THREE from 'three';

/**
 * FAHRMODELL DER GÄSTE (25. Dez. 2026)
 * -----------------------------------
 * Vorher zog ein Schwingungsterm der Uhr die Figur zur Seite, das Tempo war „Anteil der Piste je Sekunde“ (auf langen Pisten
 * also viel zu schnell), und der Schrittbegrenzer schleifte sie in gerader Linie hinterher – über Mulden in der Luft, durch
 * Kuppen im Berg, und die Figur schaute dabei rückwärts. Jetzt:
 *  - Tempo in Kacheln je Sekunde aus Gefälle und Können, Bogen aus der gefahrenen Strecke, eigene Spur auf der Piste.
 *  - Die Höhe kommt IMMER vom Boden unter der Figur. Wer von weiter weg auf eine Piste wechselt, fährt über den Schnee hin
 *    (`ox`, `oz` = waagrechter Abstand zur Ideallinie, der sich mit Fahrtempo abbaut).
 *  - Blickrichtung aus der wirklichen Bewegung, Schräglage aus Tempo × Drehrate, Ski auf der Hangneigung.
 */
const TAU = Math.PI * 2, G = 5.9;                 // Erdbeschleunigung in Spieleinheiten (1 Einheit ≈ 1,67 m)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => a - TAU * Math.round(a / TAU);
const frac = (v) => v - Math.floor(v), ease = (k, dt) => 1 - Math.exp(-k * dt);
const AX_X = new THREE.Vector3(1, 0, 0), AX_Y = new THREE.Vector3(0, 1, 0), AX_Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _a = new THREE.Quaternion(), _t = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _c = new THREE.Vector3();
const turn = (ax, a) => _a.setFromAxisAngle(ax, a);

export const GUEST_LIFT = 0.06;                   // so hoch liegt das Pistenband über dem Gelände

export function createGuestSki({ yAt, tile, half }) {
    const F = { gx: 0, gy: 0, tx: 0, ty: 1, s: 0, seg: 1 };
    /** Bogenlängen einer Route (einmal je Weg). */
    const nav = (r) => {
        if (r._nav && r._nav.path === r.path) return r._nav;
        const p = r.path, cum = new Float64Array(p.length);
        for (let i = 1; i < p.length; i++) cum[i] = cum[i - 1] + Math.hypot(p[i].gx - p[i - 1].gx, p[i].gy - p[i - 1].gy);
        return (r._nav = { path: p, cum, L: Math.max(0.01, cum[p.length - 1]) });
    };
    const A = [0, 0], B = [0, 0], C = [0, 0];
    const at = (N, s, i, out) => {
        const { path: p, cum } = N; s = clamp(s, 0, N.L);
        while (i > 0 && cum[i] > s) i--;
        while (i < p.length - 2 && cum[i + 1] < s) i++;
        const l = cum[i + 1] - cum[i], f = l > 1e-6 ? (s - cum[i]) / l : 0;
        out[0] = p[i].gx + (p[i + 1].gx - p[i].gx) * f; out[1] = p[i].gy + (p[i + 1].gy - p[i].gy) * f;
    };
    /** Ort und Richtung auf der Pistenmitte, Ecken des Wegs über `d` Kacheln gerundet. */
    const frame = (r, prog, d) => {
        const N = nav(r), n = N.path.length - 1, fi = clamp(prog, 0, 1) * n, i = Math.min(n - 1, Math.floor(fi));
        const l = N.cum[i + 1] - N.cum[i]; F.s = N.cum[i] + l * (fi - i); F.seg = Math.max(0.05, l);
        const e = Math.min(d, F.s, N.L - F.s);     // an den Enden bleibt der Endpunkt der Endpunkt
        at(N, F.s, i, A); at(N, F.s - e, i, B); at(N, F.s + e, i, C);
        F.gx = (A[0] * 2 + B[0] + C[0]) / 4; F.gy = (A[1] * 2 + B[1] + C[1]) / 4;
        at(N, F.s - Math.max(0.4, d), i, B); at(N, F.s + Math.max(0.4, d), i, C);
        const tx = C[0] - B[0], ty = C[1] - B[1], tl = Math.hypot(tx, ty);
        if (tl > 1e-6) { F.tx = tx / tl; F.ty = ty / tl; }
        return N;
    };
    const skill = (g) => g._sk ?? (g._sk = frac(g.off * 0.7371 + 0.13));

    /** Tempo und Fortschritt. `vRun` = Zieltempo in einer Anlage (0 = freie Piste). */
    const advance = (g, r, dt, vRun, sled) => {
        const N = frame(r, g.prog, 1.6), s = F.s, sk = skill(g);
        const i = Math.min(N.path.length - 2, Math.floor(g.prog * (N.path.length - 1)));
        at(N, s, i, A); at(N, s + 3, i, B);
        const run = Math.min(3, N.L - s), gr = run > 0.3 ? (yAt(A[0], A[1]) - yAt(B[0], B[1])) / (run * tile) : g._gr || 0;
        g._gr = (g._gr ?? gr) + (gr - (g._gr ?? gr)) * ease(3, dt);
        const up = !vRun && g._gr < (g.uphill ? -0.01 : -0.035);
        let v = up ? 1.5 : clamp(1.7 + 13 * g._gr, 1.5, sled ? 6 : 3.2 + 5 * sk);
        if (vRun) v = vRun;
        else if (!sled) {
            v = Math.min(v, 1.2 + 0.6 * (N.L - s));                       // unten ausbremsen statt abrupt stehen
            if (g._cap != null) v = Math.min(v, g._cap);                  // Vordermann
            // Ab und zu am Rand anhalten und verschnaufen (kürzer als der Wächter, der Festsitzende neu einplant)
            if (g._rest > 0) { g._rest -= dt; v = 0; } else if (Math.random() < dt * 0.006 && s > 12 && N.L - s > 20) { g._rest = 3 + Math.random() * 2.5; g.laneT = (g.lat || 0) < 0 ? -9 : 9; }
        } else g._rest = 0;
        const v0 = g.v ?? 1.2; g.v = v0 + clamp(v - v0, -4.5 * dt, (vRun ? 4 : 1.8) * dt);
        const o = Math.hypot(g.ox || 0, g.oz || 0);                       // noch nicht auf der Piste: erst hinfahren
        g.prog += g.v * Math.max(0.12, 1 - o / 5) * dt / (F.seg * (N.path.length - 1));
        g.uphill = up;
    };

    /** Vordermann beachten: ausweichen, sonst langsamer (reihum, jeder etwa viermal je Sekunde). */
    let tick = 0;
    const traffic = (g, idx, r, pool) => {
        if ((idx + tick) % 15) return;
        const L = nav(r).L; let cap = null;
        for (const o of pool) {
            if (o === g || o.route !== r || o.state !== 'piste' || !o.mesh.visible || o.lat == null) continue;
            const d = (o.prog - g.prog) * L; if (d < 0.05 || d > 5) continue;
            const side = o.lat - (g.lat || 0); if (Math.abs(side) > 1.1) continue;
            g.laneT = (g.lane || 0) + (side > 0 ? -1.3 : 1.3);
            if (d < 2) cap = Math.max(0.6, Math.min(cap ?? 9, (o.v || 1) * 0.85));
        }
        g._cap = cap;
    };

    /**
     * Figur stellen. o: { t, dt, W (halbe Pistenbreite), sway (feste Linie der Anlage oder null), lift, y (feste Höhe),
     * side (Quergefälle der Anlage), air, jp, big, huge, race, cls, sled, sledDrop }
     */
    const place = (g, r, o) => {
        const { t, dt } = o, sk = skill(g), m = g.mesh, ud = m.userData, inRun = o.sway != null;
        const fresh = g._skR == null || t - (g._skT ?? -9) > 0.4 || t < g._skT;
        const N = frame(r, g.prog, inRun ? 0.6 : 1.6), v = o.cls ? (g._cv || 0) : g.v || 0;
        // ----- Bogen -----
        let tgt;
        if (inRun) tgt = o.sway;
        else if (o.cls) tgt = Math.sin(F.s * 0.3) * 1.15 + (g.classLane || 0);                 // alle in der Spur des Lehrers
        else {
            const w = Math.max(0.5, o.W - 0.55);
            if (g._tp == null) g._tp = g.off * 7;
            g._tp += v * dt * TAU / (3.4 + 2.2 * v);                                         // schnellere fahren weitere Bögen
            const steep = clamp(((g._gr || 0) - 0.03) / 0.1, 0.12, 1);
            const amp = o.sled ? 0.2 : g.uphill ? 0 : Math.min(w * 0.62, (1.75 - 0.6 * sk) * clamp((v - 1) / 2, 0, 1) * steep);
            g._amp = (g._amp ?? amp) + (amp - (g._amp ?? amp)) * ease(1.5, dt);
            if (g.laneT == null || (g._laneN = (g._laneN || 0) - dt) < 0) { g.laneT = (Math.random() * 2 - 1) * w; g._laneN = 7 + Math.random() * 9; }
            g.laneT = clamp(g.laneT, -(w - g._amp), w - g._amp);
            if (g.lane == null) g.lane = g.laneT;
            const dl = g.laneT - g.lane; g.lane += clamp(dl, -0.22 * v * dt, 0.22 * v * dt); g.lane = clamp(g.lane, -w, w);
            tgt = g.lane + g._amp * Math.sin(g._tp);
        }
        if (fresh || g.lat == null) g.lat = tgt; else g.lat += (tgt - g.lat) * ease(inRun ? 24 : 8, dt);
        const ix = (F.gx - F.ty * g.lat) * tile - half, iz = (F.gy + F.tx * g.lat) * tile - half;
        // ----- Übergang: Abstand zur Ideallinie waagrecht abfahren -----
        if (fresh || g._skR !== r) {
            g._skR = r; g.ox = m.position.x - ix; g.oz = m.position.z - iz;
            if (g._spawn || g._prevVisible === false || Math.hypot(g.ox, g.oz) > 70) g.ox = g.oz = 0;
        }
        const off = Math.hypot(g.ox, g.oz);
        if (off > 0) { const k = Math.max(0, 1 - Math.min(off, Math.min(3 + v * 0.6, off * 2 + 0.15) * dt) / off); g.ox *= k; g.oz *= k; }
        const x = ix + g.ox, z = iz + g.oz, gx = (x + half) / tile, gy = (z + half) / tile;
        // ----- Blick, Drehrate, Schräglage -----
        if (fresh) { g._px = x - F.tx * 0.01; g._pz = z - F.ty * 0.01; g._om = 0; }
        const dx = x - g._px, dz = z - g._pz, dl = Math.hypot(dx, dz), sp = dt > 0 ? dl / dt : 0;
        g._px = x; g._pz = z; if (o.cls) g._cv = (g._cv || 0) + (Math.min(9, sp) - (g._cv || 0)) * ease(6, dt);
        const path = Math.atan2(F.tx, F.ty), stop = !inRun && sp < 0.45 && !g.uphill;
        let want = g._yaw ?? path;
        if (fresh) want = path; else if (sp > 0.45) want = Math.atan2(dx, dz); else if (stop) want = path + (g.off > 5 ? 1.25 : -1.25);       // wer steht, stellt die Ski quer
        if (fresh) g._yaw = want;
        const dy = wrap(want - g._yaw) * ease(stop ? 3 : 11, dt); g._yaw = wrap(g._yaw + dy);
        g._om += (clamp(dt > 0 ? dy / dt : 0, -4, 4) - g._om) * ease(9, dt);
        const hx = Math.sin(g._yaw), hz = Math.cos(g._yaw), gd = yAt(gx, gy);
        // Hört eine Anlage auf, während die Figur noch oben ist, fällt sie hinunter, statt im nächsten Bild unten zu stehen
        let y = o.y != null ? o.y : gd + GUEST_LIFT, lift = o.lift || 0;
        if (!fresh && g._hi > lift + (g._fall > 0 ? 0.01 : 0.25)) { g._fall = (g._fall || 0) + 14 * dt; lift = Math.max(lift, g._hi - g._fall * dt); } else g._fall = 0;
        if (!fresh && g._yo != null && (o.y != null) !== g._yo) lift = Math.max(lift, Math.min(2, (g._py ?? y) - y));
        g._hi = lift; g._yo = o.y != null; y += lift;
        // Ski liegen auf dem Hang: Neigung in Fahrtrichtung und (halb) quer
        const e = 0.6 / tile; let pitch, side = 0;
        if (o.lift || o.y != null) { pitch = o.air > 0.02 ? 0 : clamp(dl > 1e-4 ? (y - (g._py ?? y)) / dl : 0, -0.9, 0.9); side = (o.side || 0) * (hz * -F.ty + -hx * F.tx); }
        else { pitch = (yAt(gx + hx * e, gy + hz * e) - yAt(gx - hx * e, gy - hz * e)) / 1.2; side = (yAt(gx + hz * e, gy - hx * e) - yAt(gx - hz * e, gy + hx * e)) / 1.2; }
        g._py = y;
        _z.set(hx, pitch, hz).normalize(); _x.set(hz, 0, -hx); _y.crossVectors(_z, _x);
        _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
        const lean = o.air > 0.02 ? 0 : clamp(-Math.atan(sp * g._om / G) * 0.9, -0.68, 0.68);
        g._ln = (g._ln || 0) + (lean - (g._ln || 0)) * ease(10, dt);
        const ln = g._ln, load = Math.min(1, Math.abs(ln) / 0.5);
        _q.multiply(turn(AX_Z, ln + Math.atan(side) * (o.y != null ? 0.9 : 0.5)));
        // ----- Haltung -----
        let crouch = 0.03 + load * 0.045, up = 0;
        const face = clamp(wrap(path - g._yaw), -0.9, 0.9);                                   // Oberkörper bleibt talwärts
        const L = ud.legL, R = ud.legR, T = ud.torso, AL = ud.armL, AR = ud.armR;
        if (o.sled) {
            L.rotation.set(-1.42, 0, 0.05); R.rotation.set(-1.42, 0, -0.05); T.rotation.set(-0.2 + Math.sin(t * 2.1 + g.off) * 0.03, 0, -ln * 0.5);
            AL.rotation.set(-0.55, 0, 0.2); AR.rotation.set(-0.55, 0, -0.2); crouch = 0; y -= o.sledDrop;
        } else if (g.isBoarder) {
            // quer auf dem Brett, Brett längs; jeder hat seine feste Seite (vorher lag das Brett quer zur Fahrt und kippte um)
            const s = frac(g.off * 3.3) < 0.7 ? -1 : 1, br = 1.2 * s;
            _q.multiply(turn(AX_Y, br)); if (ud.board) ud.board.rotation.y = -Math.PI / 2 - br;
            L.rotation.set(0, 0, -0.24); R.rotation.set(0, 0, 0.24); crouch = 0.05 + load * 0.06;
            T.rotation.set(0.2 + load * 0.1, -br * 0.45, ln * 0.2);
            AL.rotation.set(-0.2, 0, -0.62 - ln * 0.3); AR.rotation.set(-0.2, 0, 0.62 - ln * 0.3);
        } else if (g.uphill) {
            const ph = t * 4.2 + g.off * 6, st = Math.sin(ph), push = Math.max(0, st);         // Schlittschuhschritt mit Doppelstockschub
            _q.multiply(turn(AX_Y, st * 0.14)); up = Math.abs(st) * 0.02;
            L.rotation.set(-0.08, 0, -0.05 - Math.max(0, st) * 0.12); R.rotation.set(-0.08, 0, 0.05 + Math.max(0, -st) * 0.12);
            T.rotation.set(0.26 + push * 0.22, 0, 0); AL.rotation.set(-0.95 + push * 1.15, 0, -0.14); AR.rotation.set(-0.95 + push * 1.15, 0, 0.14);
        } else if (stop) {
            crouch = 0.012; L.rotation.set(0, 0, 0); R.rotation.set(0, 0, 0);
            T.rotation.set(0.06, Math.sin(t * 0.7 + g.off * 3) * 0.5, 0); AL.rotation.set(-0.35, 0, -0.16); AR.rotation.set(-0.35, 0, 0.16);
        } else {
            const tuck = o.race ? 1 : sk > 0.72 && (g._gr || 0) < 0.13 && !inRun && !o.cls ? clamp((v - 3) / 2, 0, 0.7) : 0;
            crouch += tuck * 0.06;
            const spread = 0.03 + (1 - sk) * 0.05;
            L.rotation.set(-0.02 - Math.max(0, ln) * 0.2, 0, -spread); R.rotation.set(-0.02 + Math.min(0, ln) * 0.2, 0, spread);      // Innenbein vor
            // Oberkörper richtet sich gegen die Schräglage auf (Hüftknick), Hände vorn, Stockeinsatz beim Umkanten
            T.rotation.set(0.24 + load * 0.1 + tuck * 0.5 + (1 - sk) * 0.08, face * 0.55, -ln * 0.6);
            const flip = Math.max(0, 1 - Math.abs(ln) * 7) * Math.min(1, g._amp ?? 1) * (1 - tuck), rt = g._om > 0;
            const arm = -0.55 - tuck * 0.55, sway = Math.sin(t * 5 + g.off * 9) * 0.05 * (1.3 - sk);
            AL.rotation.set(arm - (rt ? flip * 0.35 : 0) + sway, 0, -0.34 + tuck * 0.22 + ln * 0.2); AR.rotation.set(arm - (rt ? 0 : flip * 0.35) - sway, 0, 0.34 - tuck * 0.22 + ln * 0.2);
        }
        if (o.air > 0.02) {
            // ----- Tricks: Drehung um die Körpermitte, nicht um die Ski -----
            const jp = o.jp ?? 0.5, n = o.huge ? 2 : 1, a = o.air; _t.copy(_q);
            if (g.trick === 'Backflip') _q.multiply(turn(AX_X, -jp * TAU));
            else if (g.trick === '360°') _q.multiply(turn(AX_Y, jp * TAU * n));
            else if (g.trick === 'Drift') { _q.multiply(turn(AX_Y, jp * TAU * n)); _q.multiply(turn(AX_X, -Math.sin(jp * Math.PI) * 0.8)); }
            else if (g.trick === 'Big Air') { _q.multiply(turn(AX_X, -Math.sin(jp * Math.PI) * 0.35)); _q.multiply(turn(AX_Z, Math.sin(jp * TAU) * 0.35)); }
            else { _q.multiply(turn(AX_Z, Math.sin(jp * Math.PI) * 0.45)); if (o.big) _q.multiply(turn(AX_Y, jp * TAU)); }
            _c.set(0, 0.55, 0).applyQuaternion(_t); _x.set(0, 0.55, 0).applyQuaternion(_q); _c.sub(_x);
            m.position.set(x + _c.x, y + _c.y, z + _c.z); crouch = 0.04 + a * 0.05;
            AL.rotation.set(-0.7, 0, -0.3 - a * 0.7); AR.rotation.set(-0.7, 0, 0.3 + a * 0.7); T.rotation.set(0.35 + a * 0.2, 0, 0);
        } else m.position.set(x, y + up, z);
        if (ud.setCrouch) ud.setCrouch(crouch);
        if (fresh) m.quaternion.copy(_q); else m.quaternion.slerp(_q, ease(o.air > 0.02 ? 30 : 16, dt));
        g._skT = t;
        return N;
    };
    return { advance, place, traffic, nextFrame: () => { tick++; }, length: (r) => nav(r).L, frame: (r, prog, d = 1.6) => { frame(r, prog, d); return F; } };
}
