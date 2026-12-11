/**
 * Helm und Skibrille der Spielfigur (Dez. 2026, Wunsch: „cool und ansprechend" – vorher Kugelsegmente).
 *
 * Beides sind geformte Netze im Koordinatensystem der Kopfgruppe (Ursprung = Schädelmitte, +z = Gesicht):
 *  - Helm: Schale mit hohem Stirnausschnitt, kurzer Schirmkante, über die Ohren gezogenen Seiten, Rand in Schalenstärke,
 *    Ohrpolster, Kinnriemen. Das Dekor (Mittelbahn, Zierlinien, Lüftungsschlitze, Markenzeichen) ist eine von OBEN
 *    aufgelegte Zeichenfläche – Linien längs der Fahrtrichtung bleiben so gerade.
 *  - Brille: große zylindrische Scheibe mit Nasenausschnitt und runden Ecken, Rahmen dahinter, breites Band mit Schrift.
 *    Die Scheibe trägt einen Farbverlauf mit Spiegelung (Bergkamm) als Eigenlicht – ohne Umgebungskarte bliebe Metall dunkel.
 * Marken: nur die erfundenen Namen und eigenen Zeichen aus BrandMarks.js.
 */
import * as THREE from 'three';
import { drawMark } from './BrandMarks.js';

const css = (c) => '#' + new THREE.Color(c).getHexString();
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const DARK = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.85 });
const texCache = new Map();
const canvasTex = (key, w, h, draw) => {
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
};

// ----- Helm -----
/** Kopfbedeckungen sitzen knapper (Dez. 2026: „alle etwas zu groß“) – Helm, Mütze und Kappe werden um diesen Faktor verkleinert, das Brillenband folgt. */
export const HAT_K = 0.93;
const HR = 0.0885, HX = 0.985, HZ = 1.09, HZ0 = -0.004, HY0 = 0.008;
/** Unterkante der Schale je Richtung (a = 0 vorn): hoch über der Stirn, tief über Ohren und Nacken. */
const helmEdge = (a) => { const f = sm(0.72, 1.28, Math.abs(a)); return 0.036 + (-0.05 - 0.036) * f - 0.006 * sm(2.2, 3.1, Math.abs(a)); };
const helmPoint = (a, t, r = HR) => {
    const yE = helmEdge(a), dn = Math.max(0, HY0 - yE);                    // unter der Kopfmitte geht die Schale gerade hinunter (über die Ohren), statt sich wie eine Kugel einzuziehen
    const th = t * (dn > 0 ? Math.PI / 2 + dn / r : Math.acos(Math.min(1, (yE - HY0) / r)));
    const front = 1 - sm(0.6, 1.2, Math.abs(a));
    const lip = 1 + 0.075 * front * sm(0.72, 1, t);                         // kurze Schirmkante über der Brille
    const d = Math.max(0, th - Math.PI / 2) * r;
    const s = (d > 0 ? 1 - 0.07 * (d / 0.06) * (d / 0.06) : Math.sin(th)) * r * lip;
    const y = d > 0 ? -d : Math.cos(th) * r * (1 + 0.03 * front * sm(0.72, 1, t));
    return new THREE.Vector3(s * Math.sin(a) * HX, HY0 + y, HZ0 + s * Math.cos(a) * HZ);
};
let helmGeo = null;
const helmetGeometry = () => {
    if (helmGeo) return helmGeo;
    const NA = 40, NT = 14, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2 - Math.PI;
        for (let j = 0; j <= NT + 1; j++) {
            const p = j <= NT ? helmPoint(a, j / NT) : helmPoint(a, 1, HR - 0.01);      // letzte Reihe: Rand nach innen (Schalenstärke)
            pos.push(p.x, p.y, p.z);
            uv.push(0.5 + p.x / 0.2, 0.5 + (p.z - HZ0) / 0.22);                          // Dekor von oben aufgelegt
        }
    }
    const W = NT + 2;
    for (let i = 0; i < NA; i++) for (let j = 0; j <= NT; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    helmGeo = new THREE.BufferGeometry();
    helmGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); helmGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    helmGeo.setIndex(idx); helmGeo.computeVertexNormals();
    return helmGeo;
};
const helmetTex = (base, trim, brand) => canvasTex(['helm', base, trim, brand].join('|'), 256, 256, (x, W, H) => {
    // Blick von oben: unten im Bild = vorn (v wächst mit z, die Textur steht kopf)
    x.fillStyle = css(base); x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,0.08)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // Mittelbahn, nach vorn schmaler, mit Zierlinien
    x.fillStyle = css(trim); x.beginPath(); x.moveTo(W / 2 - 26, 0); x.lineTo(W / 2 + 26, 0); x.lineTo(W / 2 + 13, H); x.lineTo(W / 2 - 13, H); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2 + s * 32, 0); x.lineTo(W / 2 + s * 18, H); x.stroke(); }
    // Lüftungsschlitze: drei Paare auf dem Scheitel, hinten zwei Auslässe
    const slot = (cx, cy, w, h, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = '#0c0d10'; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, w / 2); x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 1.2; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, w / 2); x.stroke(); x.restore(); };
    for (const s of [-1, 1]) { slot(W / 2 + s * 50, 150, 9, 30, s * 0.16); slot(W / 2 + s * 55, 108, 9, 30, s * 0.08); slot(W / 2 + s * 50, 66, 9, 26, -s * 0.1); slot(W / 2 + s * 7, 178, 5, 22, 0); }
    if (brand) { x.fillStyle = 'rgba(255,255,255,0.9)'; drawMark(x, brand, W / 2 - 9, 96, 18); }
});

/** Helm als Gruppe (Ursprung = Kopfmitte). */
export function makeHelmet(o) {
    const g = new THREE.Group();
    const doc = typeof document !== 'undefined';
    const shellM = new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : o.headCol, map: doc ? helmetTex(o.headCol, o.headTrim, o.brand) : null, roughness: 0.38, metalness: 0.08, side: THREE.DoubleSide });
    const shell = new THREE.Mesh(helmetGeometry(), shellM); shell.castShadow = true; g.add(shell);
    const trimM = new THREE.MeshStandardMaterial({ color: o.headTrim, roughness: 0.5 });
    // Ohrpolster (weich, dunkel) und Verstellrad im Nacken
    for (const sx of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), DARK); pad.scale.set(0.3, 0.75, 0.8); pad.position.set(sx * 0.072, -0.04, -0.002); g.add(pad);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.062, 0.011), DARK); strap.position.set(sx * 0.066, -0.072, 0.02); strap.rotation.z = sx * 0.42; strap.rotation.x = -0.25; g.add(strap);
    }
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.007, 0.012), trimM); buckle.position.set(0.03, -0.098, 0.032); g.add(buckle);
    const chin = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0028, 5, 14, Math.PI * 0.7), DARK); chin.rotation.set(Math.PI / 2 - 0.45, 0, Math.PI * 1.15); chin.position.set(0, -0.078, 0.012); g.add(chin);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12), trimM); dial.rotation.x = Math.PI / 2; dial.position.set(0, -0.046, HZ0 - HR * HZ * 0.93); g.add(dial);
    // Brillenclip hinten
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.006), DARK); clip.position.set(0, 0.004, HZ0 - HR * HZ - 0.002); g.add(clip);
    return g;
}

// ----- Skibrille -----
const GA = 1.04, GY = 0.004, GH = 0.031;
const gogglePoint = (u, v, grow = 0, push = 0) => {          // u, v in −1…1
    const a = u * (GA + grow * 9), q = Math.min(1, Math.abs(u));
    const h = (GH + grow) * Math.pow(1 - Math.pow(q, 3.4), 1 / 3.4);
    const top = GY + h * 0.92, low = GY - h + (0.015 - grow * 0.6) * Math.exp(-(a * a) / 0.05);      // Nasenausschnitt
    const y = low + (top - low) * (v * 0.5 + 0.5);
    const bulge = 1 - 0.085 * Math.pow((y - GY) / GH, 2) + push;
    return new THREE.Vector3(Math.sin(a) * 0.0815 * bulge, y, 0.006 + Math.cos(a) * 0.0845 * bulge);
};
const gogGeo = new Map();
const goggleGeometry = (grow, push) => {
    const k = grow + '|' + push; if (gogGeo.has(k)) return gogGeo.get(k);
    const NU = 28, NV = 8, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
        const p = gogglePoint(i / NU * 2 - 1, j / NV * 2 - 1, grow, push); pos.push(p.x, p.y, p.z); uv.push(i / NU, j / NV);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); gogGeo.set(k, g); return g;
};
const lensTex = (col) => canvasTex('lens|' + col, 256, 128, (x, W, H) => {
    const c = new THREE.Color(col), hsl = {}; c.getHSL(hsl);
    const at = (dh, s, l) => css(new THREE.Color().setHSL((hsl.h + dh + 1) % 1, Math.min(1, Math.max(0.55, hsl.s) * s), l));
    const g = x.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, at(-0.1, 1, 0.66)); g.addColorStop(0.45, at(0, 1, 0.5)); g.addColorStop(1, at(0.13, 1, 0.34));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // Spiegelung: heller Himmel oben, Bergkamm, dunkleres Tal
    x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(0, 0, W, H * 0.3);
    x.fillStyle = 'rgba(10,14,30,0.3)'; x.beginPath(); x.moveTo(0, H);
    const ys = [0.62, 0.5, 0.58, 0.4, 0.55, 0.44, 0.6, 0.36, 0.52, 0.47, 0.63, 0.55];
    ys.forEach((y, i) => x.lineTo(i / (ys.length - 1) * W, y * H)); x.lineTo(W, H); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1.5; x.beginPath(); ys.forEach((y, i) => (i ? x.lineTo(i / (ys.length - 1) * W, y * H) : x.moveTo(0, y * H))); x.stroke();
    // Glanzstreifen
    const s = x.createLinearGradient(W * 0.1, 0, W * 0.5, H); s.addColorStop(0.3, 'rgba(255,255,255,0)'); s.addColorStop(0.42, 'rgba(255,255,255,0.5)'); s.addColorStop(0.5, 'rgba(255,255,255,0)');
    x.fillStyle = s; x.fillRect(0, 0, W, H);
});
const strapTex = (col, brand) => canvasTex(['strap', col, brand].join('|'), 512, 32, (x, W, H) => {
    const c = new THREE.Color(col), light = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.45, ink = light ? 'rgba(15,17,22,0.9)' : 'rgba(255,255,255,0.92)';
    x.fillStyle = css(col); x.fillRect(0, 0, W, H);
    x.fillStyle = light ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.16)'; x.fillRect(0, 3, W, 2); x.fillRect(0, H - 5, W, 2);
    if (brand) for (const u of [0.25, 0.75]) {      // links und rechts am Kopf
        x.fillStyle = ink; x.font = 'italic 800 15px Arial, Helvetica, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
        const t = brand.toUpperCase(), tw = x.measureText(t).width, x0 = u * W - (tw + 20) / 2;
        drawMark(x, brand, x0, H / 2 - 8, 16); x.fillText(t, x0 + 20, H / 2 + 1);
    }
});

/** Skibrille als Gruppe; `overHelmet` legt das Band außen um den Helm. */
export function makeGoggles(o, overHelmet) {
    const g = new THREE.Group(), doc = typeof document !== 'undefined';
    const lt = doc ? lensTex(o.lens) : null;
    const lensM = new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : o.lens, map: lt, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: doc ? 0.55 : 0, roughness: 0.16, metalness: 0.25, side: THREE.DoubleSide });
    if (!doc) lensM.emissive.set(0x000000);
    const lens = new THREE.Mesh(goggleGeometry(0, 0), lensM); g.add(lens);
    const frameM = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.6, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(goggleGeometry(0.0045, -0.03), frameM));
    const foam = new THREE.Mesh(goggleGeometry(0.0045, -0.11), DARK); foam.material = frameM; g.add(foam);
    // Band: außen um Helm bzw. Mütze, vorn hinter der Scheibe verborgen
    const st = doc ? strapTex(o.strap, o.brand) : null; if (st) { st.wrapS = THREE.RepeatWrapping; }
    const r = overHelmet ? 0.0915 : 0.0865;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.027, 32, 1, true, Math.PI * 0.26, Math.PI * 1.48),
        new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : o.strap, map: st, roughness: 0.75, side: THREE.DoubleSide }));
    band.scale.set(overHelmet ? HX * HAT_K : 1, 1, overHelmet ? HZ * HAT_K : 1.02); band.position.set(0, 0.008, overHelmet ? HZ0 * HAT_K : 0); g.add(band);
    for (const sx of [-1, 1]) {      // Ausleger, an denen das Band am Rahmen hängt
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.022), frameM); arm.position.set(sx * 0.078, 0.007, 0.046); arm.rotation.y = sx * 0.35; g.add(arm);
    }
    return g;
}

// ----- Mütze, Stirnband -----
const knitTex = (base, trim, stripes) => canvasTex(['knit', base, trim, stripes].join('|'), 256, 128, (x, W, H) => {
    // u läuft um den Kopf, v vom Rand (unten im Bild = oben an der Mütze, die Textur steht kopf) zur Spitze
    x.fillStyle = css(base); x.fillRect(0, 0, W, H);
    if (stripes === 'rings') { x.fillStyle = css(trim); for (let j = 0; j < 5; j++) x.fillRect(0, H * (0.08 + j * 0.2), W, H * 0.09); }
    else if (stripes) { x.fillStyle = css(trim); x.fillRect(0, H * 0.3, W, H * 0.07); x.fillRect(0, H * 0.46, W, H * 0.07);
        for (let i = 0; i < 16; i++) { x.beginPath(); const u = i * W / 16; x.moveTo(u, H * 0.445); x.lineTo(u + W / 32, H * 0.385); x.lineTo(u + W / 16, H * 0.445); x.closePath(); x.fill(); } }
    for (let i = 0; i < 64; i++) {      // Rippen: heller Grat, dunkle Rille
        const u = i * W / 64;
        x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(u, 0, 1.4, H);
        x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(u + 2, 0, 1.2, H);
    }
    x.fillStyle = 'rgba(0,0,0,0.1)'; for (let j = 0; j < H; j += 4) x.fillRect(0, j, W, 1);      // Maschenreihen
});
const lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
let pomGeo = null;
const pomGeometry = () => {
    if (pomGeo) return pomGeo;
    pomGeo = new THREE.IcosahedronGeometry(0.03, 3); const p = pomGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(i * 12.9898) * Math.cos(i * 4.137); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }      // zottelig
    pomGeo.computeVertexNormals(); return pomGeo;
};
/** Strickmütze: Krone mit leichtem Überhang nach hinten, umgeschlagener Rippenrand, Markenetikett; `bobble` = mit Bommel und Zierstreifen. */
/** Rippen ins Netz: der Radius schwingt um die Achse (grober Strick), zur Spitze laufen die Rippen zusammen. */
const ribbed = (geo, n, amp, slouch = 0) => {
    const p = geo.attributes.position; let top = 0; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
        const k = 1 + amp * Math.cos(Math.atan2(x, z) * n) * Math.min(1, r / 0.05), h = Math.max(0, y / top);
        p.setXYZ(i, x * k, y - slouch * 0.35 * h * h, z * k - slouch * h * h * h); }                 // `slouch`: die Spitze fällt locker nach hinten
    geo.computeVertexNormals(); return geo;
};
function patchTex(brand, bg, fg) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 96, 64); x.strokeStyle = fg; x.globalAlpha = 0.55; x.lineWidth = 2; x.setLineDash([5, 4]); x.strokeRect(5, 5, 86, 54); x.setLineDash([]); x.globalAlpha = 1;
    x.fillStyle = fg; if (brand) drawMark(x, brand, 32, 16, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/**
 * Strickmütze (Dez. 2026 noch einmal neu: „muss eine schöne Mütze haben"): grober Rippenstrick als echte Rippen im Netz,
 * die Spitze fällt locker nach hinten (ohne Bommel), dicker umgeschlagener Rand, aufgenähtes Lederetikett mit Markenzeichen,
 * großer zotteliger Bommel.
 */
export function makeBeanie(o, bobble) {
    const g = new THREE.Group(), doc = typeof document !== 'undefined', st = o.hatStyle || '';
    const slouch = st === 'slouch', fisher = st === 'fisher', flap = st === 'flap', rings = st === 'rings';
    const tex = doc ? knitTex(o.headCol, o.headTrim, rings ? 'rings' : bobble) : null, cuffT = doc ? knitTex(bobble && !rings ? o.headTrim : o.headCol, o.headTrim, false) : null;
    for (const t of [tex, cuffT]) if (t) { t.wrapS = THREE.RepeatWrapping; }
    const mk = (t, col) => new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : col, map: t, roughness: 0.96, side: THREE.DoubleSide });
    const prof = fisher ? [[0.0865, 0.0], [0.088, 0.028], [0.085, 0.052], [0.074, 0.074], [0.052, 0.09], [0.026, 0.098], [0, 0.1]]              // kurz, sitzt hoch über den Ohren
        : slouch ? [[0.0865, 0.0], [0.089, 0.03], [0.089, 0.07], [0.086, 0.105], [0.078, 0.14], [0.064, 0.17], [0.044, 0.192], [0.02, 0.203], [0, 0.205]]   // lang: der Zipfel hängt in den Nacken
        : bobble ? [[0.0865, 0.0], [0.088, 0.03], [0.085, 0.06], [0.075, 0.086], [0.056, 0.106], [0.03, 0.118], [0.012, 0.121], [0, 0.122]]
        : [[0.0865, 0.0], [0.0885, 0.03], [0.087, 0.062], [0.081, 0.092], [0.069, 0.118], [0.05, 0.138], [0.026, 0.149], [0.01, 0.152], [0, 0.153]];
    const crown = new THREE.Mesh(ribbed(lathe(prof, 96), 24, 0.022, slouch ? 0.14 : bobble || fisher ? 0 : 0.045), mk(tex, o.headCol));
    crown.castShadow = true; g.add(crown);
    const cuffP = fisher ? [[0.088, -0.004], [0.094, 0.0], [0.0965, 0.016], [0.0965, 0.044], [0.094, 0.06], [0.088, 0.064]]                     // hoher, dicker Umschlag
        : slouch ? [[0.088, -0.006], [0.0905, -0.003], [0.0915, 0.006], [0.0905, 0.016], [0.088, 0.02]]                                         // nur ein schmaler Rollrand
        : [[0.088, -0.006], [0.0925, -0.002], [0.0945, 0.012], [0.0945, 0.034], [0.0925, 0.048], [0.088, 0.052]];
    const cuff = new THREE.Mesh(ribbed(lathe(cuffP, 96), 24, 0.02), mk(cuffT, o.headCol)); g.add(cuff);
    // Lederetikett vorn links am Rand
    const lab = (o.brand || '').trim(), light = '#e9dcc3';
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.02, 0.003), new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : 0x7a5a3a, map: doc ? patchTex(lab, '#8a6540', light) : null, roughness: 0.6 }));
    const tr = fisher ? 0.0975 : slouch ? 0.0925 : 0.0955;
    tag.position.set(Math.sin(0.5) * tr, fisher ? 0.03 : slouch ? 0.03 : 0.023, Math.cos(0.5) * tr); tag.rotation.y = 0.5; g.add(tag);
    const pomM = bobble ? new THREE.MeshStandardMaterial({ color: o.headTrim, roughness: 1, flatShading: true }) : null;
    if (bobble) { const pom = new THREE.Mesh(pomGeometry(), pomM); pom.position.y = 0.15; pom.scale.setScalar(1.25); pom.castShadow = true; g.add(pom); }
    if (flap) {
        // Ohrenklappen mit Kordel und kleiner Quaste
        const fm = mk(tex, o.headCol), cord = new THREE.MeshStandardMaterial({ color: o.headTrim, roughness: 1 });
        for (const sx of [-1, 1]) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), fm); fl.scale.set(0.22, 1.25, 0.82); fl.position.set(sx * 0.0875, -0.035, 0.004); fl.rotation.z = sx * 0.1; fl.castShadow = true; g.add(fl);
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.09, 5), cord); c.position.set(sx * 0.094, -0.13, 0.004); g.add(c);
            const q = new THREE.Mesh(pomGeometry(), pomM || cord); q.scale.setScalar(0.42); q.position.set(sx * 0.094, -0.18, 0.004); g.add(q);
        }
    }
    g.scale.set(0.97, 1, 1.07);
    if (fisher) { g.position.set(0, 0.024, -0.008); g.rotation.x = -0.14; }                 // sitzt oben auf dem Kopf, Ohren frei
    else { g.position.set(0, 0.012, -0.006); g.rotation.x = -0.2; }                         // in die Stirn gezogen, hinten tiefer
    return g;
}
/**
 * Kappe: sechsteilige Krone mit Knopf, gebogener Schirm, vorn ein Aufnäher mit Markenzeichen, hinten Netz in der
 * Zweitfarbe (Trucker) und Verschlussriemen.
 */
export function makeCap(o) {
    const g = new THREE.Group(), doc = typeof document !== 'undefined';
    const main = new THREE.MeshStandardMaterial({ color: o.headCol, roughness: 0.85, side: THREE.DoubleSide });
    const mesh = new THREE.MeshStandardMaterial({ color: o.headTrim, roughness: 0.95, side: THREE.DoubleSide });
    const prof = [[0.0875, 0.0], [0.0885, 0.026], [0.085, 0.052], [0.074, 0.076], [0.054, 0.093], [0.028, 0.102], [0, 0.104]];
    // vordere Hälfte in der Hauptfarbe (steht etwas steiler), hintere als Netz
    const front = new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 28, -Math.PI * 0.42, Math.PI * 0.84), main);
    const back = new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 36, Math.PI * 0.42, Math.PI * 1.16), mesh);
    { const p = front.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.sin(Math.min(1, y / 0.1) * Math.PI) * 0.006; p.setZ(i, p.getZ(i) + k); } front.geometry.computeVertexNormals(); }
    front.castShadow = back.castShadow = true; g.add(front, back);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), main); btn.scale.y = 0.5; btn.position.y = 0.104; g.add(btn);
    // Schirm: Kreissegment vor der Stirn, zu den Seiten leicht heruntergebogen
    const sh = new THREE.Shape(), R = 0.088, A = 0.92;
    sh.moveTo(Math.sin(-A) * R, Math.cos(-A) * R);
    for (let k = 1; k <= 12; k++) { const a = -A + 2 * A * k / 12; sh.lineTo(Math.sin(a) * R, Math.cos(a) * R); }
    sh.bezierCurveTo(0.082, 0.118, 0.05, 0.158, 0, 0.16); sh.bezierCurveTo(-0.05, 0.158, -0.082, 0.118, Math.sin(-A) * R, Math.cos(-A) * R);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }); bg.rotateX(Math.PI / 2);         // Form liegt jetzt in der xz-Ebene, vorn = +z
    { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) - x * x * 3.2 - Math.max(0, z - 0.08) * 0.22); } bg.computeVertexNormals(); }
    const brim = new THREE.Mesh(bg, main); brim.position.y = 0.006; brim.castShadow = true; g.add(brim);
    // Aufnäher vorn, Riemen hinten
    const lab = (o.brand || '').trim();
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.027, 0.003), new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : o.headTrim, map: doc ? patchTex(lab, css(o.headTrim), css(o.headCol)) : null, roughness: 0.7 }));
    patch.position.set(0, 0.046, 0.092); patch.rotation.x = -0.2; g.add(patch);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.004), main); strap.position.set(0, 0.012, -0.0885); g.add(strap);
    g.scale.set(0.97, 1, 1.07); g.position.set(0, 0.03, -0.004); g.rotation.x = -0.1;
    return g;
}
/** Stirnband: breites Strickband, über den Ohren breiter, mit Etikett. */
export function makeHeadband(o) {
    const g = new THREE.Group(), doc = typeof document !== 'undefined';
    const t = doc ? knitTex(o.headCol, o.headTrim, true) : null; if (t) t.wrapS = THREE.RepeatWrapping;
    const band = new THREE.Mesh(lathe([[0.083, -0.026], [0.0865, -0.02], [0.0875, 0.0], [0.0865, 0.02], [0.083, 0.026]]), new THREE.MeshStandardMaterial({ color: doc ? 0xffffff : o.headCol, map: t, roughness: 0.96, side: THREE.DoubleSide }));
    band.castShadow = true; g.add(band);
    g.scale.set(0.97, 1, 1.07); g.position.set(0, 0.04, -0.006); g.rotation.x = -0.32;
    return g;
}

// ----- Sonnenbrille -----
const glassShape = (() => {      // ein Glas, leicht trapezförmig mit runden Ecken (Mitte im Ursprung, Nase bei −x)
    const s = new THREE.Shape(), w = 0.0235, h = 0.0165, r = 0.007;
    s.moveTo(-w + r, h); s.lineTo(w - r * 0.6, h + 0.0015); s.quadraticCurveTo(w + 0.002, h + 0.001, w + 0.002, h - r);
    s.lineTo(w - 0.002, -h + r * 1.3); s.quadraticCurveTo(w - 0.004, -h, w - r * 1.6, -h);
    s.lineTo(-w + r * 1.5, -h + 0.001); s.quadraticCurveTo(-w, -h + 0.002, -w, -h + r * 1.4); s.lineTo(-w, h - r); s.quadraticCurveTo(-w, h, -w + r, h);
    return s;
})();
const dropShape = (() => {       // Pilotenbrille: Tropfen, unten außen am tiefsten
    const s = new THREE.Shape();
    s.moveTo(-0.021, 0.014); s.bezierCurveTo(-0.008, 0.019, 0.012, 0.019, 0.024, 0.014); s.bezierCurveTo(0.03, 0.004, 0.026, -0.014, 0.012, -0.02);
    s.bezierCurveTo(-0.002, -0.025, -0.018, -0.018, -0.023, -0.004); s.bezierCurveTo(-0.025, 0.004, -0.024, 0.011, -0.021, 0.014);
    return s;
})();
const roundShape = (() => { const s = new THREE.Shape(); s.absarc(0, 0, 0.0195, 0, Math.PI * 2, false); return s; })();
const SHADE_GEO = {};
const shadeGeo = (style) => {
    if (SHADE_GEO[style]) return SHADE_GEO[style];
    const shape = style === 'aviator' ? dropShape : style === 'round' ? roundShape : glassShape, thin = style === 'aviator' || style === 'round';
    const glass = new THREE.ShapeGeometry(shape, 14);
    const uv = glass.attributes.uv, p = glass.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.06, 0.5 + p.getY(i) / 0.04);
    const rim = new THREE.ExtrudeGeometry(shape, thin ? { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0013, bevelThickness: 0.0006, bevelSegments: 1, curveSegments: 14 }
        : { depth: 0.004, bevelEnabled: true, bevelSize: 0.0028, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 10 });
    return (SHADE_GEO[style] = { glass, rim, thin });
};
/**
 * Sonnenbrille. `o.shadeStyle`: ohne Angabe die kräftige Kunststoff-Fassung, `aviator` (Tropfengläser in dünnem
 * Metall, doppelter Steg), `round` (runde Nickelbrille), `shield` (eine durchgehende,
 * verspiegelte Scheibe). Gläser mit Verlauf, Bügel bis hinter die Ohren.
 */
export function makeShades(o) {
    const g = new THREE.Group(), doc = typeof document !== 'undefined', st = o.shadeStyle || 'classic';
    const lt = doc ? lensTex(o.lens) : null;
    const lensM = new THREE.MeshStandardMaterial({ color: doc ? 0x8a8f99 : o.lens, map: lt, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: doc ? (st === 'shield' ? 0.4 : 0.22) : 0, roughness: 0.12, metalness: st === 'shield' ? 0.7 : 0.4, side: THREE.DoubleSide });
    if (!doc) lensM.emissive.set(0x000000);
    const metal = st === 'aviator', frameM = new THREE.MeshStandardMaterial({ color: o.strap, roughness: metal ? 0.25 : 0.35, metalness: metal ? 0.85 : 0.1 });
    const armW = metal || st === 'round' ? 0.002 : 0.0035;
    for (const sx of [-1, 1]) {                                                                                            // Bügel bis hinter die Ohren
        const slim = metal || st === 'round', hinge = new THREE.Mesh(new THREE.BoxGeometry(slim ? 0.004 : 0.008, slim ? 0.005 : 0.01, 0.01), frameM); hinge.position.set(sx * 0.061, 0.014, 0.064); g.add(hinge);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armW, st === 'shield' ? 0.011 : metal ? 0.003 : 0.007, 0.088), frameM); arm.position.set(sx * 0.069, 0.014, 0.02); arm.rotation.y = -sx * 0.1; arm.rotation.x = 0.04; g.add(arm);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(armW, metal ? 0.003 : 0.006, 0.026), frameM); tip.position.set(sx * 0.073, 0.004, -0.032); tip.rotation.x = 0.75; g.add(tip);
    }
    if (st === 'shield') {
        // eine Scheibe um das Gesicht gebogen, oben ein Rahmenbügel, unten ein flacher Nasenausschnitt
        const R = 0.082, A = 0.86, geo = new THREE.CylinderGeometry(R, R * 0.985, 0.046, 28, 6, true, -A, 2 * A);
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(x, p.getZ(i));
            if (y < 0) p.setY(i, y * (1 - 0.55 * Math.exp(-(a * a) / 0.03)) * (1 - 0.35 * sm(0.45, 0.86, Math.abs(a))));       // Nase frei, zu den Schläfen schmaler
            uv.setXY(i, 0.5 + a / (2 * A), 0.5 + y / 0.046); }
        geo.computeVertexNormals();
        const lens = new THREE.Mesh(geo, lensM); lens.position.set(0, 0.006, -0.004); g.add(lens);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.0012, R + 0.0012, 0.006, 28, 1, true, -A - 0.02, 2 * A + 0.04), frameM); bar.material.side = THREE.DoubleSide; bar.position.set(0, 0.03, -0.004); g.add(bar);
        return g;
    }
    const G = shadeGeo(st);
    for (const sx of [-1, 1]) {
        const eye = new THREE.Group(); eye.position.set(sx * 0.0315, st === 'aviator' ? 0.005 : 0.006, 0.0745); eye.rotation.y = sx * 0.2; eye.rotation.x = 0.06; eye.scale.x = -sx; g.add(eye);
        const rim = new THREE.Mesh(G.rim, frameM); rim.position.z = G.thin ? -0.0016 : -0.004; rim.castShadow = true; eye.add(rim);
        const glass = new THREE.Mesh(G.glass, lensM); glass.position.z = G.thin ? 0.0008 : 0.0013; eye.add(glass);
    }
    const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.0085, G.thin ? 0.0012 : 0.0024, 5, 10, Math.PI), frameM); bridge.position.set(0, 0.008, 0.0775); g.add(bridge);
    if (metal) { const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.001, 0.022, 5), frameM); b2.rotation.z = Math.PI / 2; b2.position.set(0, 0.0185, 0.0785); g.add(b2); }       // zweiter Steg oben
    return g;
}
