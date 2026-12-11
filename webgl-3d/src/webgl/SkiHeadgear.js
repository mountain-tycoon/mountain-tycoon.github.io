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
    band.scale.set(overHelmet ? HX : 1, 1, overHelmet ? HZ : 1.02); band.position.set(0, 0.008, overHelmet ? HZ0 : 0); g.add(band);
    for (const sx of [-1, 1]) {      // Ausleger, an denen das Band am Rahmen hängt
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.022), frameM); arm.position.set(sx * 0.078, 0.007, 0.046); arm.rotation.y = sx * 0.35; g.add(arm);
    }
    return g;
}
