// ============================================================
// KABINEN ALLER SEILBAHNEN (Dez. 2026): Umlaufbahnen (4er, 6er, 8er, Großkabine) und Pendelbahnen aus EINEM Bausatz.
// Die Hülle ist kein Kasten, sondern ein abgerundeter Grundriss, dessen Größe sich mit der Höhe ändert (`FORMS`: Kugel, Ei,
// Panorama, Nostalgie …). Wand, Scheiben, Holme, Türen, Dach und Innenverkleidung sind Streifen auf derselben Hülle (`strip`) –
// nichts steht ab oder schneidet sich. Teile je Material in einem Netz; Ursprung = Seil, +z = Fahrtrichtung.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { kit } from './Cars3D.js';

/**
 * Formen: `r` Eckenradius (Anteil der halben Breite), `tm` Höhe der breitesten Stelle (0 Boden … 1 Scheitel), `a`/`b` wie viel schmaler
 * Boden bzw. Traufe sind, `p` Schärfe der Wölbung, `belt` Fensterunterkante, `eave` Traufe, `dome` wie weit sich das Dach einzieht,
 * `over` Dachüberstand, `door` Glastür bis unten oder geschlossene Tür, `dark` dunkle Holme, `ribs` Sicken in der Wand, `bars` Fensterteilung.
 */
export const FORMS = {
    nostalgie: { r: 0.26, tm: 0.55, a: 0.10, b: 0.02, p: 1.6, belt: 0.45, eave: 0.80, dome: 0.55, over: 0.05, door: 'solid', ribs: 3, bars: 2 },
    klassik:   { r: 0.34, tm: 0.42, a: 0.12, b: 0.09, p: 1.7, belt: 0.40, eave: 0.83, dome: 0.42, over: 0.015, door: 'solid', bars: 1 },
    modern:    { r: 0.42, tm: 0.40, a: 0.20, b: 0.13, p: 1.8, belt: 0.36, eave: 0.86, dome: 0.40, over: 0.0, door: 'glass', bars: 1 },
    ei:        { r: 0.72, tm: 0.44, a: 0.30, b: 0.20, p: 2.0, belt: 0.40, eave: 0.80, dome: 0.62, over: 0.0, door: 'glass', bars: 1 },
    panorama:  { r: 0.46, tm: 0.38, a: 0.20, b: 0.12, p: 1.9, belt: 0.27, eave: 0.90, dome: 0.32, over: 0.0, door: 'glass', bars: 0, dark: true },
    kugel:     { r: 0.80, tm: 0.46, a: 0.36, b: 0.24, p: 2.0, belt: 0.31, eave: 0.80, dome: 0.70, over: 0.0, door: 'glass', bars: 1 }
};
const SILVER = 0xc3ccd5, DARK = 0x232931, SEAL = 0x14181d, SEAT = 0x4a525d, LINING = 0xb9bfc6, FLOOR = 0x3b4149, SNOW = 0xf4f7fb;
const SKI = [0xe23b3b, 0xf5b60a, 0x2f8fd6, 0x22a06b, 0xf2f4f7, 0xf97316];

/** Hülle: Punkt auf dem Umfang. U läuft in acht Abschnitten: gerade = Seite (0 = +x, 2 = +z, 4 = −x, 6 = −z), ungerade = Ecke. */
function makeHull({ W, D, H, y0, form: F }) {
    const hw = W / 2, hd = D / 2, r0 = Math.min(F.r * hw, hd * 0.98);
    const eaveS = (t) => {
        if (t < F.tm) return 1 - F.a * Math.pow((F.tm - t) / F.tm, F.p);
        return 1 - F.b * Math.pow(Math.min(1, (t - F.tm) / (F.eave - F.tm)), F.p);
    };
    const at = (U, t, off = 0, s = eaveS(t)) => {
        U = ((U % 8) + 8) % 8;
        const q = Math.floor(U / 2), f = U - q * 2, odd = q % 2;
        // Eine feste Einzugstiefe je Seite (nicht je Länge): lange Kabinen laufen sonst vorn viel spitzer zu als an der Seite
        const cut = (1 - s) * hw, A = (odd ? hd : hw) - cut, B = (odd ? hw : hd) - cut, r = Math.min(r0 * (0.35 + 0.65 * s), A - 1e-3, B - 1e-3);
        let x, z, nx, nz;
        if (f <= 1) { x = A; z = (B - r) * (2 * f - 1); nx = 1; nz = 0; }
        else { const a = (f - 1) * Math.PI / 2; nx = Math.cos(a); nz = Math.sin(a); x = A - r + r * nx; z = B - r + r * nz; }
        x += nx * off; z += nz * off;
        for (let k = 0; k < q; k++) { [x, z] = [-z, x]; [nx, nz] = [-nz, nx]; }
        return { x, y: y0 + t * H, z, nx, nz };
    };
    /** U auf der Seite `side` (0, 2, 4, 6), an der die Längslage `d` (von der Seitenmitte, in U-Richtung) erreicht ist. */
    const uAt = (side, d) => {
        const L = (side % 4 ? hw : hd), st = L - r0;
        if (Math.abs(d) <= st && st > 1e-3) return side + 0.5 + d / (2 * st);
        const a = Math.asin(Math.min(1, (Math.abs(d) - st) / r0)) / (Math.PI / 2);
        return d > 0 ? side + 1 + a : side - a;
    };
    /** Breite `w` (Meter) in U gemessen, an einer Ecke bzw. auf einer Seite. */
    const wide = (U, w) => { const p = at(U - 0.02, F.tm), q = at(U + 0.02, F.tm); return w / Math.max(1e-4, Math.hypot(p.x - q.x, p.z - q.z)) * 0.04; };
    /**
     * Streifen von U0 bis U1; `rows` = [[Höhe t, Abstand zur Hülle, Maßstab?] …] von unten nach oben. `inward` dreht ihn nach innen,
     * `uv` legt ein Bild darauf (von außen gelesen von links nach rechts).
     */
    const strip = (U0, U1, rows, { inward = false, uv = false, cs = 4 } = {}) => {
        const us = [U0];
        for (let i = Math.floor(U0); i < U1; i++) for (let k = 0; k < (i & 1 ? cs : 1); k++) { const u = i + k / (i & 1 ? cs : 1); if (u > U0 + 1e-4 && u < U1 - 1e-4) us.push(u); }
        us.push(U1);
        const pos = [], tx = [], idx = [], n = us.length;
        rows.forEach(([t, off, s], j) => us.forEach((u) => { const p = at(u, t, off, s); pos.push(p.x, p.y, p.z); tx.push(1 - (u - U0) / (U1 - U0), j / (rows.length - 1)); }));
        for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
            const a = j * n + i, b = a + n, c = a + 1, d = b + 1;
            if (inward) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        // rundum geschlossen: an der Naht dieselbe Normale
        if (Math.abs(U1 - U0 - 8) < 1e-6) { const N = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * n, b = a + n - 1, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
        if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(tx, 2));
        return g;
    };
    /** Waagrechte Platte in Höhe t (Deckel oder Boden). */
    const plate = (t, off, up, s, cs = 4) => {
        const pos = [0, y0 + t * H, 0], idx = [], us = [];
        for (let i = 0; i < 8; i++) for (let k = 0; k < (i & 1 ? cs : 1); k++) us.push(i + k / (i & 1 ? cs : 1));
        for (const u of us) { const p = at(u, t, off, s); pos.push(p.x, p.y, p.z); }
        for (let i = 0; i < us.length; i++) { const a = i + 1, b = (i + 1) % us.length + 1; if (up) idx.push(0, b, a); else idx.push(0, a, b); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        return g;
    };
    const sw = (t0, t1, off, n) => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, off]);      // Wandstreifen mit n Stufen
    /** Halbe Innenbreite an der Längslage z in Höhe t (für Bänke, die an der Stirnwand in die Rundung passen müssen). */
    const chord = (z, t, off) => { let x = 0; for (let i = 0; i <= 40; i++) { const p = at(0.5 + i / 20, t, off); if (p.z <= Math.abs(z)) x = p.x; else break; } return x; };
    return { at, uAt, wide, chord, strip, plate, sw, sc: eaveS, hw, hd };
}

/** Runder Stab von a nach b. */
function rod(K, bin, color, a, b, r, r2 = r, n = 8) {
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r2, r, d.length(), n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    K.put(bin, g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

// ===== GEHÄNGE =====
/** Umlaufbahn: Klemme mit Rollen und Hebel, Tragarm, Federrahmen auf dem Dach. */
function hangerGrip(K, top, k, rx, rz) {
    const round = 0.72, W = Math.min(rx * 2, 0.6 * k + rx) * round / 0.4 * 0.5, D = rz * round / 0.21 * 0.5;
    const g = (w, h, d, x, y, z, c = SILVER) => K.box('metal', c, w * k, h * k, d * k, x * k, y * k, z * k);
    g(0.13, 0.10, 0.34, 0, 0.0, 0); g(0.10, 0.12, 0.20, 0, -0.1, 0, DARK); g(0.06, 0.05, 0.20, 0.09, 0.05, 0.02, DARK);
    for (const z of [-0.13, 0.13]) { K.cyl('metal', DARK, 0.058 * k, 0.05 * k, 0.075 * k, 0.03 * k, z * k, 0, 0, Math.PI / 2, 12); K.cyl('metal', SILVER, 0.026 * k, 0.062 * k, 0.075 * k, 0.03 * k, z * k, 0, 0, Math.PI / 2, 8); }
    const yJ = top + 0.075 * k;
    rod(K, 'metal', SILVER, [0, -0.14 * k, 0], [0, yJ, 0], 0.036 * k, 0.03 * k, 10);
    K.cyl('metal', DARK, 0.05 * k, 0.08 * k, 0, -0.17 * k, 0, Math.PI / 2, 0, 0, 10);
    // Joch, zwei Längsträger auf Gummipuffern
    K.box('metal', SILVER, W * 0.42, 0.04 * k, 0.07 * k, 0, yJ, 0);
    for (const sx of [-1, 1]) {
        K.box('metal', SILVER, 0.04 * k, 0.035 * k, D * 0.5, sx * W * 0.2, yJ - 0.012 * k, 0);
        for (const sz of [-1, 1]) K.cyl('matt', DARK, 0.034 * k, 0.07 * k, sx * W * 0.2, top + 0.018 * k, sz * D * 0.21, 0, 0, 0, 8);
        rod(K, 'metal', SILVER, [0, Math.min(-0.2 * k, yJ + 0.26 * k), 0], [sx * W * 0.19, yJ, 0], 0.014 * k, 0.014 * k, 6);
    }
}
/** Pendelbahn: zwei Laufwagen mit je vier Rollenpaaren, Traverse, Rohrbock mit Leiter. */
function hangerTram(K, top, rx, rz) {
    const span = Math.max(0.72, rz * 0.6), yP = -0.42;
    for (const s of [-1, 1]) {
        const zb = s * span;
        for (const sx of [-1, 1]) { K.box('metal', SILVER, 0.05, 0.2, 1.12, sx * 0.17, 0.1, zb); K.box('metal', SILVER, 0.05, 0.14, 0.5, sx * 0.17, -0.06, zb); }
        for (const z of [-0.42, -0.14, 0.14, 0.42]) { K.cyl('metal', DARK, 0.15, 0.2, 0, 0.2, zb + z, 0, 0, Math.PI / 2, 16); K.cyl('metal', SILVER, 0.055, 0.42, 0, 0.2, zb + z, 0, 0, Math.PI / 2, 8); }
        K.box('metal', 0xe0a81c, 0.3, 0.06, 0.05, 0, 0.2, zb + s * 0.6);                   // Räumer mit Warnfarbe
        rod(K, 'metal', SILVER, [0, -0.08, zb], [0, yP, 0], 0.07, 0.07, 8);
    }
    K.box('metal', SILVER, 0.18, 0.16, span * 2 + 0.24, 0, -0.14, 0);
    K.cyl('metal', DARK, 0.15, 0.62, 0, yP, 0, 0, 0, Math.PI / 2, 16); K.cyl('metal', SILVER, 0.09, 0.7, 0, yP, 0, 0, 0, Math.PI / 2, 14);
    const dz = Math.min(rz * 0.62, 1.1), dx = rx * 0.72, y1 = top + 0.06;
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) { rod(K, 'metal', SILVER, [sx * 0.2, yP, 0], [sx * dx, y1, sz * dz], 0.055, 0.075, 10); K.cyl('matt', DARK, 0.1, 0.1, sx * dx, top + 0.03, sz * dz, 0, 0, 0, 10); }
        rod(K, 'metal', SILVER, [sx * dx, y1, -dz], [sx * dx, y1, dz], 0.05);
    }
    for (const sz of [-1, 1]) rod(K, 'metal', SILVER, [-dx, y1, sz * dz], [dx, y1, sz * dz], 0.05);
    const m = 0.55, ym = yP + (y1 - yP) * m, xm = 0.2 + (dx - 0.2) * m;                    // Querverband auf halber Höhe
    for (const sz of [-1, 1]) rod(K, 'metal', SILVER, [-xm, ym, sz * dz * m], [xm, ym, sz * dz * m], 0.03);
    // Leiter zum Laufwerk
    for (const x of [-0.13, 0.13]) rod(K, 'metal', 0xd9dee4, [x, top + 0.02, 0.1], [x, yP + 0.1, 0.24], 0.016, 0.016, 5);
    for (let i = 1; i < 7; i++) K.box('metal', 0xd9dee4, 0.26, 0.018, 0.018, 0, top + (yP - top) * i / 7, 0.1 + 0.14 * i / 7);
}

// ===== KABINE =====
/**
 * Baut den Bausatz einer Kabine. `size` = { W, D, H, y } (Breite, Länge, Höhe, Mitte unter dem Seil), `kind` = 'gondola' | 'mega' | 'tram'.
 * Liefert `attach(gruppe, farbe, nummer)`, `leaves(gruppe, farbe)` (bewegliche Türflügel, nur Pendelbahn) und `interior(materialien)`.
 */
export function makeCabin({ size: { W, D, H, y }, kind = 'gondola', look = {}, k = 1, ad = null, shine = (m) => m }) {
    const F = { ...(FORMS[look.form] || FORMS.modern) };
    const tram = kind === 'tram', large = kind !== 'gondola';
    if (large) { F.belt = Math.max(0.33, F.belt - 0.02); F.dome *= 0.8; if (!tram) F.r = Math.max(F.r, 0.55); else { F.r = Math.min(F.r, 0.4); F.a = Math.min(F.a, 0.16); F.b = Math.min(F.b, 0.12); } }
    if (tram) F.door = 'glass';
    const y0 = y - H / 2, top = y + H / 2, S = makeHull({ W, D, H, y0, form: F }), K = kit(), Kf = kit();
    const { strip, plate, sw, uAt, wide, at, chord } = S, T0 = 0.045, bE = F.belt, eE = F.eave, e = 0.012 / H * k;
    const both = (bin, geo, col) => { K.put(bin, geo, col); Kf.put(bin, geo, col); };
    const post = F.dark ? 'dark' : 'body', putPost = (g) => (post === 'dark' ? K.put('metal', g, DARK) : K.put('body', g, 0xffffff));

    // Türöffnung an beiden Längsseiten
    const dA = tram ? Math.min(0.78, D * 0.19) : (large ? 0.36 : D * 0.235), kick = T0 + (tram ? 0.10 : 0.07);
    const doors = [0, 4].map((s) => ({ s, u0: uAt(s, -dA), u1: uAt(s, dA) }));
    const spans = [[doors[0].u1, doors[1].u0], [doors[1].u1, doors[0].u0 + 8]];              // Umfang ohne die Türen
    const glassDoor = F.door === 'glass';

    // ----- Wand unter den Fenstern -----
    const wallRows = [...sw(T0, bE - e, 0, 5), [bE + e * 0.3, -0.012 * k]];
    for (const [a, b] of glassDoor ? spans : [[0, 8]]) { K.put('body', strip(a, b, wallRows), 0xffffff); K.put('matt', strip(a, b, sw(T0, bE, -0.035 * k, 4), { inward: true }), LINING); }
    Kf.put('body', strip(0, 8, [[T0, 0], [T0 + (bE - T0) * 0.5, 0], [bE, 0]], { cs: 2 }), 0xffffff);
    // Boden: dunkle Schürze, innen Belag
    both('metal', strip(0, 8, [[-0.012, -0.03 * k], [0.004, 0.004 * k], [T0, 0.008 * k], [T0 + e, 0]], { cs: 3 }), DARK);
    both('metal', plate(-0.012, -0.03 * k, false, undefined, 3), DARK);
    K.put('matt', plate(T0 + 0.004, -0.02 * k, true), FLOOR);

    // ----- Scheiben -----
    const paneRows = sw(bE - e, eE + e, -0.012 * k, 4);
    for (const [a, b] of glassDoor && tram ? spans : [[0, 8]]) K.put('glass', strip(a, b, paneRows), 0xffffff);
    Kf.put('glass', strip(0, 8, sw(bE, eE, -0.004, 2), { cs: 2 }), 0xffffff);

    // ----- Holme und Fensterteilung -----
    const pillars = [];
    for (const c of [1.5, 3.5, 5.5, 7.5]) pillars.push([c, (F.dark ? 0.045 : 0.075) * k * (large ? 1.25 : 1)]);
    const zBars = tram ? (D > 4 ? [-0.40, -0.27, 0.27, 0.40].map(q => q * D) : []) : [];
    for (const s of [0, 4]) for (const z of zBars) pillars.push([uAt(s, z), 0.04]);
    for (const s of [2, 6]) for (let i = 1; i <= F.bars; i++) pillars.push([uAt(s, (i / (F.bars + 1) - 0.5) * W * 0.78), 0.026 * k]);
    for (const [u, w] of pillars) {
        const d = wide(u, w) / 2;
        putPost(strip(u - d, u + d, sw(bE - e, eE + e, 0.004 * k, 4), { cs: 3 }));
        K.put('matt', strip(u - d, u + d, sw(bE, eE, -0.03 * k, 4), { inward: true, cs: 3 }), LINING);
        if (w > 0.04) Kf.put(post === 'dark' ? 'metal' : 'body', strip(u - d, u + d, sw(bE, eE, 0.006 * k, 1), { cs: 1 }), post === 'dark' ? DARK : 0xffffff);
    }
    // Dichtung und Zierleiste unter, Dichtung über dem Fensterband
    const ring = (t, h, off, bin, col, far) => { const g = strip(0, 8, [[t - h / 2, -0.004 * k], [t - h * 0.3, off], [t + h * 0.3, off], [t + h / 2, -0.004 * k]]); (far ? both : (b, q, c) => K.put(b, q, c))(bin, g, col); };
    const ringOpen = (t, h, off, bin, col) => { for (const [a, b] of spans) K.put(bin, strip(a, b, [[t - h / 2, -0.004 * k], [t - h * 0.3, off], [t + h * 0.3, off], [t + h / 2, -0.004 * k]]), col); };
    (glassDoor ? ringOpen : ring)(bE, 0.022 / H * k, 0.009 * k, 'metal', SILVER);
    ring(eE - e * 0.4, 0.02 / H * k, 0.007 * k, 'matt', SEAL);

    // ----- Türen: Flügel mit Dichtungen, Glas bis zum Trittblech -----
    const doorParts = (Q, d, off, frameCol, bodyBin, bodyCol) => {
        const um = (d.u0 + d.u1) / 2, fw = 0.032 * k, sw0 = 0.010 * k;
        for (const [a, b] of [[d.u0, um], [um, d.u1]]) {
            const fa = wide(a + 0.03, fw), fb = wide(b - 0.03, fw), sa = wide(a + 0.03, sw0), sb = wide(b - 0.03, sw0);
            if (glassDoor) {
                Q.put(bodyBin, strip(a, b, sw(T0, kick, off, 2)), bodyCol);
                Q.put('glass', strip(a, b, sw(kick, tram ? eE : bE, off - 0.012 * k, 4)), 0xffffff);
                for (const [p, q] of [[a, a + fa], [b - fb, b]]) Q.put(bodyBin, strip(p, q, sw(kick, eE, off + 0.004 * k, 5)), bodyCol);
                Q.put(bodyBin, strip(a, b, sw(bE - 0.012, bE + 0.012, off + 0.004 * k, 1)), bodyCol);
            }
            for (const [p, q] of [[a, a + sa], [b - sb, b]]) Q.put('matt', strip(p, q, sw(T0 + 0.01, eE, off + 0.008 * k, 5)), SEAL);
        }
        // Griffleiste
        const h0 = at(um, bE - 0.05, off + 0.016 * k), sx = d.s === 0 ? 1 : -1;
        for (const s of [-1, 1]) Q.box('metal', frameCol, 0.014 * k, 0.16 * k, 0.02 * k, h0.x, h0.y, h0.z + s * sx * 0.045 * k);
    };
    if (!tram) for (const d of doors) doorParts(K, d, 0.004 * k, SILVER, 'body', 0xffffff);
    // Laufschiene über und unter der Tür
    for (const d of doors) { const m = uAt(d.s, dA * (tram ? 1.95 : 1.5)) - d.s - 0.5; for (const [t, h] of [[eE + 0.012, 0.03], [T0 + 0.004, 0.022]]) K.put('metal', strip(d.s + 0.5 - m, d.s + 0.5 + m, [[t - h / 2, 0], [t - h / 2, 0.026 * k], [t + h / 2, 0.026 * k], [t + h / 2, 0]]), DARK); }

    // ----- Streifen, Sicken, Zackenmuster -----
    const sH = bE - T0;
    if (look.stripe != null) for (const [a, b] of glassDoor ? spans : [[0, 8]]) {
        const t = T0 + sH * (ad ? 0.9 : look.zig ? 0.55 : 0.62), h = sH * (ad ? 0.08 : look.zig ? 0.30 : 0.18);
        K.put('metal', strip(a, b, sw(t - h / 2, t + h / 2, 0.004 * k, 2)), look.stripe);
        if (look.zig && !ad) {                    // gewebtes Zackenband
            const n = Math.round((b - a) * 5);
            for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n, P = [at(u, t - h * 0.36, 0.008 * k), at((u + v) / 2, t + h * 0.36, 0.008 * k), at(v, t - h * 0.36, 0.008 * k)];
                const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(p => [p.x, p.y, p.z]), 3)); g.computeVertexNormals(); K.put('metal', g, i % 2 ? 0xf6f0df : 0xe23b3b); }
        }
    }
    if (look.stripe != null) Kf.put('metal', strip(0, 8, sw(T0 + sH * 0.52, T0 + sH * 0.72, 0.006 * k, 1), { cs: 2 }), look.stripe);
    for (let i = 0; i < (ad ? 0 : F.ribs || 0); i++) { const t = T0 + sH * (0.12 + i * 0.12), h = 0.018 / H * k; for (const [a, b] of spans) K.put('body', strip(a, b, [[t - h, 0], [t - h * 0.4, 0.010 * k], [t + h * 0.4, 0.010 * k], [t + h, 0]]), 0xffffff); }

    // ----- Dach -----
    const sE = S.sc(eE), roofRows = (off, from = 0, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (1 - from) * i / n) * 1.4; return [eE + (1 - eE) * Math.sin(a) / Math.sin(1.4), off, sE - F.dome * (1 - Math.cos(a)) * 0.9 + F.over * Math.cos(a)]; });
    const roofBin = look.roofTint != null ? 'metal' : 'body', roofCol = look.roofTint ?? 0xffffff, rows = roofRows(0.002 * k), last = rows[rows.length - 1];
    if (F.over) K.put(roofBin, strip(0, 8, [[eE + e, -0.02 * k], [eE - e * 0.5, 0, sE + F.over], [eE, 0.002 * k, sE + F.over]]), roofCol);
    K.put(roofBin, strip(0, 8, rows), roofCol); K.put(roofBin, plate(1, 0.002 * k, true, last[2]), roofCol);
    Kf.put(roofBin, strip(0, 8, roofRows(0.002 * k, 0, 2), { cs: 2 }), roofCol); Kf.put(roofBin, plate(1, 0.002 * k, true, last[2], 2), roofCol);
    K.put('matt', plate(eE + (1 - eE) * 0.35, -0.03 * k, false, sE), LINING);              // Decke
    // Schnee auf dem Dach: liegt auf dem flachen Teil, läuft am Rand aus
    const sr = roofRows(0, 0.62, 3), sn = [[sr[0][0], 0.001, sr[0][2]], [sr[1][0] + 0.03 / H * k, 0.004 * k, sr[1][2]], [sr[2][0] + 0.045 / H * k, 0, sr[2][2]], [sr[3][0] + 0.05 / H * k, 0, sr[3][2]]];
    both('matt', strip(0, 8, sn, { cs: 3 }), SNOW); both('matt', plate(sn[3][0], 0, true, sn[3][2], 3), SNOW);

    // ----- Gehänge -----
    const rx = at(0.5, 1, 0, last[2]).x, rz = at(2.5, 1, 0, last[2]).z;                    // halbe Maße der ebenen Dachfläche
    if (tram) { hangerTram(K, top, rx, rz); hangerTram(Kf, top, rx, rz); } else { hangerGrip(K, top, k, rx, rz); hangerGrip(Kf, top, k, rx, rz); }

    // ----- Skiköcher an der Tür: Korb unten, Bügel oben, drei Paar Ski -----
    let no = 0;
    if (!tram) for (const s of [0, 4]) {
        const zq = Math.min(D * 0.365, D / 2 - 0.13 * k), p = at(uAt(s, zq), F.tm), nx = p.nx, nz = p.nz, ry = Math.atan2(nx, nz), X = (o, l) => [p.x + nx * o - nz * l, p.z + nz * o + nx * l];
        const wR = 0.23 * k, yB = y0 + H * (T0 + 0.05), put = (h, yy, d, c, w = wR) => { const [x, z] = X(d, 0); K.box('matt', c, w, h, 0.075 * k, x, yy, z, 0, ry, 0); };
        { const h = at(uAt(s, zq), T0 + 0.05 + 0.06 * k / H), gap = Math.max(0, (p.x - h.x) * nx + (p.z - h.z) * nz), dp = 0.085 * k + gap, [x, z] = X(0.0875 * k - dp / 2, 0); K.box('matt', DARK, wR, 0.13 * k, dp, x, yB + 0.06 * k, z, 0, ry, 0); }     // Korb reicht bis an die einwärts laufende Wand
         put(0.025 * k, y0 + H * 0.56, 0.05 * k, DARK);
        for (let i = 0; i < 3; i++) for (const q of [-1, 1]) {
            const [x, z] = X(0.05 * k + q * 0.013 * k, (i - 1) * 0.068 * k), c = SKI[(no + (q > 0 ? 0 : 0)) % SKI.length], L = H * (0.60 + 0.05 * ((i * 7) % 3));
            K.box('metal', c, 0.04 * k, L, 0.010 * k, x, yB + L / 2, z, 0, ry, 0);
            if (q > 0) K.box('metal', c, 0.038 * k, 0.06 * k, 0.010 * k, x + nx * 0.012 * k, yB + L + 0.025 * k, z + nz * 0.012 * k, 0, ry, 0);
            if (q > 0) no++;
        }
    } else {
        // Dach der Pendelbahn: Geländer, Luke, Technikkasten, Antenne, Rundumleuchte
        const rw = rx * 0.94, rd = rz * 0.95, yr = top + 0.24;
        for (const sx of [-1, 1]) { rod(K, 'metal', SILVER, [sx * rw, yr, -rd], [sx * rw, yr, rd], 0.02, 0.02, 6); for (let i = 0; i <= 4; i++) rod(K, 'metal', SILVER, [sx * rw, top - 0.04, -rd + rd * i / 2], [sx * rw, yr, -rd + rd * i / 2], 0.014, 0.014, 5); }
        for (const sz of [-1, 1]) rod(K, 'metal', SILVER, [-rw, yr, sz * rd], [rw, yr, sz * rd], 0.02, 0.02, 6);
        K.box('metal', 0x5b646f, W * 0.26, 0.15, 0.4, 0, top + 0.06, -rd + 0.3); K.box('metal', SILVER, 0.5, 0.05, 0.5, 0, top + 0.03, rd - 0.35);
        rod(K, 'metal', DARK, [rw * 0.7, top, -rd + 0.15], [rw * 0.7, top + 0.6, -rd + 0.15], 0.01, 0.006, 5);
        // Scheinwerfer an beiden Stirnseiten
        for (const s of [2, 6]) for (const q of [-1, 1]) { const p = at(uAt(s, q * W * 0.3), T0 + sH * 0.45, 0.012); K.cyl('metal', SILVER, 0.075, 0.03, p.x, p.y, p.z, Math.PI / 2, 0, 0, 14); K.cyl('lamp', 0xffffff, 0.055, 0.04, p.x, p.y, p.z, Math.PI / 2, 0, 0, 14); }
    }

    // ----- Innen: Bänke mit Polstern, Haltestangen, Deckenlicht -----
    const pad = (w, h, d, x, yy, z, c, rx = 0) => { const g = new THREE.CapsuleGeometry(h / 2, w - h, 2, 6); g.rotateZ(Math.PI / 2); g.scale(1, 1, d / h); K.put('matt', g, c, x, yy, z, rx); };
    const seatC = look.seat ?? SEAT, hS = large ? 0.24 : 0.29, yS = y0 + H * hS, sD = Math.min(D * 0.2, 0.32 * k);
    if (!tram) {
        const lim = F.r > 0.6 ? 0.80 : 1, zW = at(2.5, 0.2, -0.05 * k).z * lim - 0.06 * k, wS = chord(zW, 0.2, -0.05 * k) * 1.9, wB = Math.min(chord(zW, hS, -0.05 * k), chord(zW, hS + 0.2, -0.05 * k)) * 1.9;
        for (const s of [-1, 1]) {
            pad(Math.min(wS * 1.04, W * 0.8), 0.055 * k, sD, 0, yS, s * (zW - sD * 0.5), seatC);
            pad(Math.min(wB, W * 0.76), 0.045 * k, H * 0.2, 0, yS + H * 0.14, s * zW, seatC, Math.PI / 2);
            K.box('metal', DARK, Math.min(wS, W * 0.6) * 0.8, H * 0.16, 0.02, 0, y0 + H * 0.15, s * (zW - sD * 0.7));
        }
    }
    const yC = y0 + H * (eE + (1 - eE) * 0.35) - 0.008;
    for (const sx of [-1, 1]) K.box('lamp', 0xffffff, W * 0.06, 0.012, D * 0.55, sx * W * 0.2, yC, 0);
    if (large) { const zs = tram ? (D > 4 ? [-0.32, -0.12, 0.12, 0.32] : [-0.2, 0.2]) : [0]; zs.forEach((z, i) => { const x = tram ? (i % 2 ? 1 : -1) * W * 0.22 : W * 0.3; rod(K, 'metal', 0xd9a92e, [x, y0 + H * T0, z * D], [x, yC, z * D], 0.022, 0.022, 7); }); }     // seitlich versetzt: sonst steht beim Mitfahren eine Stange mitten im Bild

    // ===== MATERIALIEN (je Bahn, Lack weiß mit Instanz- bzw. eigener Farbe) =====
    const bodyMat = shine(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.28 }), 0.6);
    const metalMat = shine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.55 }), 0.7);
    const mattMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, emissive: 0x17181a });
    // Scheiben: getönt, aber durchsichtig – man sieht Bänke, Gäste und die Landschaft dahinter
    const glassMat = shine(new THREE.MeshStandardMaterial({ color: 0x1c3240, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.5, depthWrite: false }), 0.8);
    glassMat.userData.isWindow = true;
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffdf9c, emissiveIntensity: 0.25, roughness: 0.5 }); lampMat.userData.isLamp = true;
    const near = K.done(), far = Kf.done(), mats = { body: bodyMat, metal: metalMat, matt: mattMat, lamp: lampMat, glass: glassMat };

    // ----- Werbeband (nur an den Stirnseiten – an der Tür läge es über Glas und Griffen) und Kabinennummer -----
    let adGeo = null, adMat = null;
    if (ad) { adGeo = mergeGeometries([2, 6].map(s => strip(s + 0.04, s + 0.96, sw(T0 + sH * 0.22, T0 + sH * 0.76, 0.012 * k, 4), { uv: true }).toNonIndexed())); adMat = new THREE.MeshStandardMaterial({ map: ad, roughness: 0.5 }); }
    const nW = 0.15 * k * (large ? 1.5 : 1), nG = mergeGeometries([2, 6].map(s => { const u = uAt(s, -W * 0.24), d = wide(u, nW) / 2, h = nW * 0.62 / H, t = T0 + sH * (ad ? 0.1 : 0.27); return strip(u - d, u + d, sw(t - h / 2, t + h / 2, 0.014 * k, 1), { uv: true }).toNonIndexed(); }));

    return {
        top, y0, eyeBelt: y0 + H * bE,
        /** Hängt eine Kabine in Farbe `hex` mit Nummer `n` an die Gruppe. `inst` = die Bahn zeichnet ihre Kabinen als Instanzen. */
        attach(gg, hex, n = 1, inst = true) {
            const own = inst ? null : bodyMat.clone(); if (own) { own.color.setHex(hex); own.envMap = bodyMat.envMap; }
            for (const b of ['body', 'metal', 'matt', 'lamp', 'glass']) {
                if (!near[b]) continue;
                const m = new THREE.Mesh(near[b], b === 'body' && own ? own : mats[b]);
                if (b === 'body') { m.castShadow = true; if (inst) m.userData.tint = hex; }
                if (b === 'metal') m.castShadow = true;
                if (b === 'glass') m.renderOrder = 1;
                if (inst && far[b]) m.userData.far = far[b];
                gg.add(m);
            }
            if (adGeo) gg.add(new THREE.Mesh(adGeo, adMat));
            const nm = new THREE.Mesh(nG, inst ? numberMat() : plainNumber(n)); if (inst) { nm.userData.raw = [(n - 1) % 8, 7 - (((n - 1) / 8) | 0) % 8, 0]; nm.userData.nearOnly = true; } gg.add(nm);
            gg.userData.cabinFit = (m) => interior(m);
        },
        /** Türflügel der Pendelbahn: je Flügel eine Gruppe; die Szene schiebt sie über `mesh.position.z`. */
        leaves(gg, hex) {
            const out = [];
            for (const d of doors) { const um = (d.u0 + d.u1) / 2;
                for (const [a, b] of [[d.u0, um], [um, d.u1]]) {
                    const Q = kit(), g = new THREE.Group(), fr = wide(um, 0.06), off = 0.03;
                    Q.put('metal', strip(a, b, sw(T0, kick, off, 2)), hex); Q.put('glass', strip(a, b, sw(kick, eE, off - 0.012, 4)), 0xffffff);
                    for (const [p, q] of [[a, a + fr], [b - fr, b]]) Q.put('metal', strip(p, q, sw(kick, eE, off + 0.004, 5)), hex);
                    Q.put('metal', strip(a, b, sw(bE - 0.02, bE + 0.02, off + 0.004, 1)), hex); Q.put('metal', strip(a, b, sw(eE - 0.025, eE + 0.004, off + 0.004, 1)), hex);
                    const inner = b === d.u1 ? a : b, se = wide(um, 0.016); Q.put('matt', strip(inner - se / 2, inner + se / 2, sw(T0, eE, off + 0.008, 5)), SEAL);
                    const zc = at((a + b) / 2, bE).z, hz = at(inner + (inner === a ? fr * 1.6 : -fr * 1.6), bE - 0.04, off + 0.02); Q.box('metal', SILVER, 0.02, 0.26, 0.025, hz.x, hz.y, hz.z);
                    const G = Q.done(); for (const q of ['metal', 'matt', 'glass']) { const m = new THREE.Mesh(G[q], mats[q]); if (q === 'glass') m.renderOrder = 1; g.add(m); }
                    gg.add(g); out.push({ mesh: g, closedZ: 0, openZ: Math.sign(zc) * dA * 0.94 });
                } }
            return out;
        }
    };

    /** Innenraum für die eigene Mitfahrt: dieselbe Hülle von innen, hell ausgekleidet (die Materialien kommen aus SkiRun). */
    function interior(M) {
        const g = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; }, o = -0.045 * k;
        for (const [a, b] of glassDoor ? spans : [[0, 8]]) add(strip(a, b, sw(T0, bE, o, 5), { inward: true }), M.wall);
        if (glassDoor) for (const d of doors) add(strip(d.u0, d.u1, sw(T0, kick, o, 2), { inward: true }), M.wall);
        add(plate(T0 + 0.008, o, true), M.floor);
        add(plate(eE + (1 - eE) * 0.3, o, false, sE), M.liner); add(strip(0, 8, [[eE - 0.012, o], [eE + (1 - eE) * 0.3, o, sE]], { inward: true }), M.liner);
        for (const [u, w] of pillars) { const d = wide(u, w * 0.9) / 2; add(strip(u - d, u + d, sw(bE, eE, o, 4), { inward: true, cs: 3 }), M.frame); }
        for (const d of doors) for (const u of [d.u0, (d.u0 + d.u1) / 2, d.u1]) { const q = wide(u, 0.03 * k) / 2; add(strip(u - q, u + q, sw(T0, eE, o - 0.002, 5), { inward: true }), M.frame); }
        for (const t of [bE]) for (const [a, b] of glassDoor ? spans : [[0, 8]]) add(strip(a, b, sw(t - 0.012, t + 0.012, o - 0.006, 1), { inward: true }), M.frame);
        const yL = y0 + H * (eE + (1 - eE) * 0.3) - 0.006;
        for (const sx of [-1, 1]) { const l = add(new THREE.BoxGeometry(W * 0.05, 0.006, D * 0.6), M.lamp); l.position.set(sx * W * 0.2, yL, 0); }
        // Handlauf an der Brüstung (nicht vor den Türen)
        for (const [a, b] of spans) { const P = []; for (let i = 0; i <= 24; i++) { const p = at(a + 0.08 + (b - a - 0.16) * i / 24, bE + 0.03, o - 0.03 * k); P.push(new THREE.Vector3(p.x, p.y, p.z)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, 0.009 * (large ? 1.7 : k), 6), M.pole); }
        if (tram) for (const sx of [-1, 1]) { const b = add(new THREE.CylinderGeometry(0.018, 0.018, D * 0.8, 7), M.pole); b.rotation.x = Math.PI / 2; b.position.set(sx * W * 0.2, yL - 0.13, 0); }
        return g;
    }
}

// ===== KABINENNUMMERN =====
// Eine Tafel mit 64 Feldern; welche Nummer eine Kabine trägt, steht in ihrer „Instanzfarbe“ (Spalte, Zeile).
let _numTex = null, _numMat = null;
function numberTexture() {
    if (_numTex) return _numTex;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d');
    x.fillStyle = '#f5f7fa'; x.fillRect(0, 0, 1024, 640); x.fillStyle = '#1b222b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 58px Helvetica, Arial, sans-serif';
    for (let i = 0; i < 64; i++) x.fillText(String(i + 1), (i % 8) * 128 + 64, ((i / 8) | 0) * 80 + 43);
    _numTex = new THREE.CanvasTexture(c); _numTex.colorSpace = THREE.SRGBColorSpace; _numTex.anisotropy = 4;
    return _numTex;
}
export function numberMat() {
    if (_numMat) return _numMat;
    _numMat = new THREE.MeshStandardMaterial({ map: numberTexture(), roughness: 0.5 });
    _numMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#ifdef USE_INSTANCING_COLOR\n vColor = vec3(1.0); vMapUv = (uv + instanceColor.xy) * 0.125;\n#endif'); };
    _numMat.customProgramCacheKey = () => 'cabnum';
    return _numMat;
}
function plainNumber(n) { const t = numberTexture().clone(); t.repeat.set(0.125, 0.125); t.offset.set(((n - 1) % 8) / 8, (7 - (((n - 1) / 8) | 0) % 8) / 8); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); }
