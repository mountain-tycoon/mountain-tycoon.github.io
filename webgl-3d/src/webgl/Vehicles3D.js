// ============================================================
// 3D-FAHRZEUGE: Auto, Bus, Pistenraupe (Snowcat)
// Realistische Farben, einfache aber saubere Karosserien.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft, kit } from './Cars3D.js';
export { makeCar, makeBus } from './Cars3D.js';        // Autos und Busse stehen in einer eigenen Datei

// Fahrzeugmaterialien — exportiert, damit die Szene den metallischen
// Oberflächen gezielt eine Reflexionskarte zuweisen kann.
export const M0 = {
    // Metall an Raupen, Skidoo und Helikopter
    metalDark: new THREE.MeshStandardMaterial({ color: 0x525a65, roughness: 0.42, metalness: 0.65, envMapIntensity: 0.35 }),
    warn: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 })
};

// ============================================================
// ZUSAMMENFASSEN – jedes Einzelteil kostet einen Zeichenaufruf. Bei einem vollen Gebiet (Hunderte Gäste, Dutzende
// Autos) waren das Tausende je Bild, und das Spiel stockte auch auf der niedrigsten Qualitätsstufe (Dez. 2026).
// ============================================================
/** Feste Teile einer Gruppe mit GLEICHEM Material zu je einem Netz verschmelzen (nur direkte Kinder ohne eigene Kinder). */
export function mergeByMaterial(g) {
    const groups = new Map();
    for (const o of g.children.slice()) {
        if (!o.isMesh || o.children.length || Array.isArray(o.material) || o.userData.keep) continue;
        if (o.material.blending === THREE.AdditiveBlending) continue;
        o.updateMatrix();
        let e = groups.get(o.material);
        if (!e) groups.set(o.material, e = { geos: [], shadow: false, meshes: [] });
        const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
        for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
        e.geos.push(geo); e.shadow = e.shadow || o.castShadow; e.meshes.push(o);
    }
    for (const [material, e] of groups) {
        if (e.meshes.length < 2) continue;
        const merged = mergeGeometries(e.geos, false);
        if (!merged) continue;
        for (const o of e.meshes) g.remove(o);
        const m = new THREE.Mesh(merged, material);
        m.castShadow = e.shadow;
        g.add(m);
    }
    return g;
}
// Figuren: ALLE Teile eines starren Körperteils (Gruppe) werden EIN Netz; die Farbe steckt als Eckfarbe im Netz, und
// sämtliche Figuren teilen sich dieses eine Material. Gruppen (Beine, Arme, Rumpf, Ausrüstung) bleiben beweglich.
const FIGURE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });
const _bakeCol = new THREE.Color();
export function bakeFigure(g, skip = null) {
    const own = [];
    for (const o of g.children.slice()) {
        if (o.isGroup) { bakeFigure(o, skip); continue; }
        if (!o.isMesh || o.children.length || Array.isArray(o.material) || (skip && skip.has(o))) continue;
        own.push(o);
    }
    if (!own.length) return g;
    const geos = []; let shadow = false;
    for (const o of own) {
        o.updateMatrix();
        const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
        for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
        const n = geo.attributes.position.count, col = new Float32Array(n * 3);
        _bakeCol.copy(o.material.color);
        if (o.material.emissive && o.material.emissiveIntensity > 0) _bakeCol.lerp(o.material.emissive, 0.25);
        for (let i = 0; i < n; i++) { col[i * 3] = _bakeCol.r; col[i * 3 + 1] = _bakeCol.g; col[i * 3 + 2] = _bakeCol.b; }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geos.push(geo); shadow = shadow || o.castShadow;
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) return g;
    for (const o of own) { g.remove(o); if (!o.geometry.userData.shared) o.geometry.dispose(); o.material.dispose(); }
    const m = new THREE.Mesh(merged, FIGURE_MAT);
    m.castShadow = shadow;
    g.add(m);
    return g;
}


/** Lack der Oldtimer-Raupen je Klasse */
const OLD_CAT = { 300: 0xb8432f, 500: 0x3c6b8f, 600: 0x4f7a4c };
/** Pistenraupe (Snowcat): Kettenfahrzeug mit Räumschild & Fräse. */
/**
 * Pistenraupe. `model` wählt die Baureihe:
 *  - '300' = kompakter Allrounder (schmaler, kürzer, kleines Schild)
 *  - '500' = großes Flaggschiff (breiter, längere Kette, Heckfräse, Kabinenaufbau)
 */
/**
 * `old` = Oldtimer derselben Klasse (Dez. 2026, Wunsch „teils alt, teils neu“): kantiges Blechhaus mit geteilter, fast
 * senkrechter Scheibe, runde Lampen, offene Speichenräder, flaches Schild, statt der Fräse Walze und Glättbrett. Gleiche
 * Aufstandsfläche, gleiche Schnittstelle (`userData`).
 */
export function makeSnowcat(bodyColor = 0xf97316, model = '300', old = false) {
    // Drei Klassen: 300 (kompakt), 500 (groß), 600 (Windenraupe, die größte)
    const huge = model === '600', big = model === '500' || huge;
    const g = new THREE.Group();
    const w = huge ? 2.1 : big ? 1.75 : 0.9, l = huge ? 3.9 : big ? 3.2 : 1.6;
    const k = huge ? 1 : big ? 0.92 : 0.6;                 // Höhenmaßstab der Klasse
    // Aufstandsfläche für die Bodenanpassung in der Szene (halbe Maße)
    g.userData.foot = { w: w * 0.5, l: l * 0.5 };
    // ===== AUFBAU IN KÜRZE =====
    // Breite Kettenlaufwerke außen (Gummiband mit Stegen, Laufräder sichtbar), dazwischen die Wanne. Darüber die
    // Plattform in Wagenfarbe, vorn die Kabine mit großer, schräger Panoramascheibe, dahinter der Motordeckel mit
    // Lüftungsgitter und Auspuff. Vorn das gewölbte Räumschild am Schubrahmen, hinten die Fräse mit Finisher.
    const orange = new THREE.MeshStandardMaterial({ color: old ? OLD_CAT[model] || 0xc8452e : bodyColor, roughness: old ? 0.55 : 0.32, metalness: old ? 0.15 : 0.45, envMapIntensity: old ? 0.25 : 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.75, metalness: 0.35 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xa8b2bd, roughness: 0.3, metalness: 0.75 });
    const white = new THREE.MeshStandardMaterial({ color: old ? 0xefe6cf : 0xf3f3ef, roughness: 0.4, metalness: 0.25 });
    const black = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.6, metalness: 0.35 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1f25, roughness: 0.92 });
    const tint = new THREE.MeshStandardMaterial({ color: 0x1d3146, roughness: 0.12, metalness: 0.7, envMapIntensity: 1.2 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });

    const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = false) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = shadow; g.add(m); return m;
    };
    const box = (mat, bw, bh, bd, x, y, z, rx = 0, ry = 0, rz = 0, shadow = false) => add(new THREE.BoxGeometry(bw, bh, bd), mat, x, y, z, rx, ry, rz, shadow);
    /** Seitenriss (Punkte [z, y]) quer über die Breite `dx` ausziehen – für Kette, Kabine, Haube. */
    const profile = (pts, dx, bevel = 0) => {
        const sh = new THREE.Shape(); pts.forEach(([pz, py], n) => (n ? sh.lineTo(pz, py) : sh.moveTo(pz, py))); sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth: dx - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
        geo.rotateY(-Math.PI / 2); geo.translate(dx / 2 - bevel, 0, 0);
        return geo;
    };

    // ===== LAUFWERK =====
    const cleat = old ? new THREE.MeshStandardMaterial({ color: 0x9a7148, roughness: 0.85 }) : steel;      // Holzleisten statt Stahlstege
    const tw = w * (old ? 0.31 : 0.27), th = 0.44 * k, tx = w / 2 - tw / 2, tl = l * 0.94;
    {
        const r = th / 2, pts = [];
        for (let n = 0; n <= 8; n++) { const a = -Math.PI / 2 + (n / 8) * Math.PI; pts.push([tl / 2 - r + Math.cos(a) * r, r + Math.sin(a) * r]); }
        for (let n = 0; n <= 8; n++) { const a = Math.PI / 2 + (n / 8) * Math.PI; pts.push([-tl / 2 + r + Math.cos(a) * r, r + Math.sin(a) * r]); }
        const nCl = big ? 15 : 9, nWh = big ? 5 : 4;
        for (const sx of [-1, 1]) {
            add(profile(pts, tw), rubber, sx * tx, 0, 0, 0, 0, 0, true);
            // Stege oben und unten, dazu je drei um die Umlenkungen
            for (let n = 0; n < nCl; n++) {
                const cz = -tl / 2 + r + (n + 0.5) / nCl * (tl - th);
                box(cleat, tw + 0.05, 0.035 * k, 0.07 * k + 0.02, sx * tx, th + 0.012, cz);
                box(cleat, tw + 0.05, 0.035 * k, 0.07 * k + 0.02, sx * tx, -0.004, cz);
            }
            for (const sz of [-1, 1]) for (const a of [-0.9, 0, 0.9]) {
                box(cleat, tw + 0.05, 0.035 * k, 0.07 * k + 0.02, sx * tx, r + Math.sin(a) * (r + 0.012), sz * (tl / 2 - r + Math.cos(a) * (r + 0.012)), -sz * (Math.PI / 2 - a) , 0, 0);
            }
            // Laufräder: außen sichtbare Scheiben mit Nabe
            for (let n = 0; n < nWh; n++) {
                const cz = -tl / 2 + r + n / (nWh - 1) * (tl - th);
                if (old) { add(new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.03, 16), orange, sx * (tx + tw / 2 + 0.006), r, cz, 0, 0, Math.PI / 2); for (let q = 0; q < 5; q++) add(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.012, 8), black, sx * (tx + tw / 2 + 0.022), r + Math.cos(q * 1.257) * r * 0.5, cz + Math.sin(q * 1.257) * r * 0.5, 0, 0, Math.PI / 2); }
                else add(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.03, 14), dark, sx * (tx + tw / 2 + 0.012), r, cz, 0, 0, Math.PI / 2);
                add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.05, 10), steel, sx * (tx + tw / 2 + 0.02), r, cz, 0, 0, Math.PI / 2);
            }
        }
    }
    // Wanne zwischen den Ketten
    box(dark, w - tw * 2 + 0.04, th * 0.7, l * 0.8, 0, th * 0.62, 0);

    // ===== PLATTFORM UND KOTFLÜGEL =====
    const dy = th + 0.05 * k, dh = 0.15 * k;                // Unterkante und Dicke der Plattform
    box(orange, w * 0.99, dh, l * 0.84, 0, dy + dh / 2, 0, 0, 0, 0, true);
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) box(orange, tw + 0.04, 0.03, l * 0.06, sx * tx, dy + dh * 0.5 - l * 0.012, sz * l * 0.445, sz * 0.5);   // abgeschrägte Enden
        box(white, 0.016, dh * 0.42, l * 0.8, sx * (w * 0.495 + 0.01), dy + dh * 0.68, 0);       // Zierband
        box(black, 0.016, dh * 0.5, l * 0.8, sx * (w * 0.495 + 0.01), dy + dh * 0.22, 0);        // Sockel
    }
    const top = dy + dh;                                   // Oberkante Plattform

    // ===== KABINE (vorn) =====
    const cw = w * (old ? 0.66 : big ? 0.72 : 0.8), cl = l * (old ? 0.36 : 0.42), cz0 = l * 0.17, ch = (old ? 0.84 : big ? 0.9 : 0.94) * k;
    const belt = ch * (old ? 0.48 : 0.34);                                                             // darunter Blech, darüber Glas
    const nose = old ? 0.004 : 0.07;                                                                  // wie weit die Nase vorsteht
    const gz1 = cl / 2 + l * 0.005, gz2 = cl / 2 - cl * (old ? 0.05 : 0.24), gb = -cl / 2 + 0.02, gb2 = -cl / 2 + cl * (old ? 0.02 : 0.1);
    if (old) {
        // Blechhaus: gerade Wände, Fenster mit Rahmen, geteilte Scheibe, Tropfkante, leicht gewölbtes helles Dach
        add(loft([[-cl / 2, cw / 2, 0, ch, 0.03 * k], [cl / 2 - 0.02, cw / 2, 0, ch, 0.03 * k], [cl / 2 + l * nose, cw / 2 - 0.02, 0, ch * 0.97, 0.03 * k]], 0.4), orange, 0, top, cz0, 0, 0, 0, true);
        const wy = top + (belt + ch) / 2 + 0.01 * k, wh = (ch - belt) * 0.7, fz = cz0 + cl / 2 + l * nose;
        for (const sx of [-1, 1]) {
            box(white, cw * 0.42, wh + 0.05 * k, 0.012, sx * cw * 0.225, wy, fz + 0.002); box(tint, cw * 0.38, wh, 0.016, sx * cw * 0.225, wy, fz + 0.004);
            for (const [z, d] of [[cz0 + cl * 0.2, cl * 0.36], [cz0 - cl * 0.24, cl * 0.36]]) { box(white, 0.012, wh + 0.05 * k, d + 0.04 * k, sx * cw / 2, wy, z); box(tint, 0.018, wh, d, sx * cw / 2, wy, z); }
            box(black, 0.012, wh * 0.9, 0.012, sx * cw * 0.2, wy - wh * 0.12, fz + 0.016, 0, 0, sx * 0.5);        // Wischer
            box(black, 0.008, ch * 0.9, 0.01, sx * (cw / 2 + 0.002), top + ch * 0.47, cz0 - cl * 0.01);           // Türfuge
            box(white, 0.012, 0.05 * k, cl * 0.98, sx * (cw / 2 + 0.002), top + belt * 0.78, cz0);                // Zierstreifen
        }
        box(white, cw * 0.96, 0.05 * k, 0.012, 0, top + belt * 0.78, fz + 0.003);
        box(tint, cw * 0.6, wh * 0.8, 0.014, 0, wy, cz0 - cl / 2);
    } else {
        // Glaskanzel: unten Wagenfarbe mit vorgezogener, runder Nase, oben rundum getöntes Glas mit schrägen Holmen
        const hb = cw / 2;
        add(loft([[-cl / 2, hb - 0.02, 0, belt, 0.04 * k], [cl * 0.25, hb, 0, belt, 0.05 * k], [cl / 2 + l * 0.02, hb * 0.97, 0, belt, 0.07 * k], [cl / 2 + l * nose * 0.8, hb * 0.86, 0.01, belt * 0.86, 0.08 * k], [cl / 2 + l * nose, hb * 0.74, 0.02, belt * 0.74, 0.07 * k]]), orange, 0, top, cz0, 0, 0, 0, true);
        const n = 5, st = []; for (let q = 0; q <= n; q++) { const f = q / n; st.push([gz1 + l * 0.018 * (1 - f) + (gz2 - gz1) * f, belt - 0.01 + (ch - belt + 0.01) * f, hb * (0.955 - 0.1 * f)]); }
        // Glashaus als liegender Loft: Querschnitte von unten nach oben, vorn rund
        const pos = [], ringG = ([zf, y, hw]) => { const zb = gb + (gb2 - gb) * ((y - belt) / (ch - belt)), c = 0.1 * k; return [[-hw, y, zb], [hw, y, zb], [hw, y, zf - c * 1.6], [hw - c * 0.35, y, zf - c * 0.55], [hw - c * 1.3, y, zf], [-hw + c * 1.3, y, zf], [-hw + c * 0.35, y, zf - c * 0.55], [-hw, y, zf - c * 1.6]]; };
        for (let q = 0; q < n; q++) { const A = ringG(st[q]), B = ringG(st[q + 1]); for (let e = 0; e < 8; e++) { const f = (e + 1) % 8; pos.push(...A[e], ...B[f], ...A[f], ...A[e], ...B[e], ...B[f]); } }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.computeVertexNormals(); gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
        add(gg, tint, 0, top, cz0);
        const rake = Math.atan2(gz1 - gz2, ch - belt), aLen = Math.hypot(gz1 - gz2, ch - belt), pt = 0.035 * k + 0.012;
        for (const sx of [-1, 1]) {
            box(orange, pt, aLen, pt * 1.5, sx * (hb * 0.905 - 0.02), top + (belt + ch) / 2, cz0 + (gz1 + gz2) / 2 - 0.12 * k, -rake, 0, sx * 0.09 * k);          // A-Säule
            box(orange, pt, ch - belt, pt * 2.6, sx * (hb * 0.91), top + (belt + ch) / 2, cz0 + (gb + gb2) / 2 + 0.04, 0.2, 0, sx * 0.1 * k);                    // C-Säule, breit
            box(black, pt * 0.7, ch - belt, pt, sx * (hb * 0.91), top + (belt + ch) / 2, cz0 - cl * 0.06, 0.06, 0, sx * 0.1 * k);                               // B-Säule
            box(black, 0.012, ch * 0.3, cl * 0.5, sx * (hb + 0.001), top + belt * 0.45, cz0 - cl * 0.02);                                                           // dunkles Türfeld
            box(white, 0.014, 0.022 * k + 0.004, cl * 0.72, sx * (hb + 0.003), top + belt * 0.86, cz0 - cl * 0.04);
            box(black, 0.012, 0.3 * k, 0.012, sx * hb * 0.3, top + belt + 0.17 * k, cz0 + gz1 - 0.02 * k, -rake, 0, sx * 0.55);                                    // Wischer
        }
    }
    const roofL = gz2 - gb2 + 0.16 * k, roofZ = cz0 + (gz2 + gb2) / 2;
    if (old) add(loft([[-roofL / 2 - 0.02, cw * 0.47, 0, 0.06 * k, 0.03], [-roofL * 0.3, cw / 2 + 0.03, -0.005, 0.1 * k, 0.05 * k], [roofL * 0.3, cw / 2 + 0.03, -0.005, 0.1 * k, 0.05 * k], [roofL / 2 + 0.05 * k, cw * 0.49, 0, 0.07 * k, 0.03]]), white, 0, top + ch, roofZ, 0, 0, 0, true);
    else {
        add(loft([[-roofL / 2, cw * 0.39, 0, 0.05 * k, 0.03], [-roofL * 0.32, cw * 0.455, -0.005, 0.085 * k, 0.04 * k], [roofL * 0.25, cw * 0.455, -0.005, 0.085 * k, 0.04 * k], [roofL / 2 + 0.07 * k, cw * 0.37, 0, 0.045 * k, 0.02]]), orange, 0, top + ch, roofZ, 0, 0, 0, true);
        box(black, cw * 0.5, 0.05 * k, roofL * 0.34, 0, top + ch + 0.1 * k, roofZ - roofL * 0.14);          // Klimagerät
    }
    const roofY = top + ch + 0.095 * k;
    // Türgriff und Trittstufe
    for (const sx of [-1, 1]) {
        box(steel, 0.02, 0.025, 0.12 * k, sx * (cw / 2 + 0.012), top + belt * 0.62, cz0 - cl * 0.12);
        box(black, 0.1 * k, 0.03, cl * 0.3, sx * (cw / 2 + 0.05 * k), top + 0.02, cz0 - cl * 0.1);
    }
    // Seitenspiegel
    for (const sx of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.014, 0.014, 0.24 * k + 0.06), black, sx * (cw / 2 + 0.1 * k), top + belt + 0.14 * k, cz0 + gz1 - 0.05, 0, 0, Math.PI / 2);
        box(black, 0.04, 0.16 * k + 0.04, 0.1 * k + 0.02, sx * (cw / 2 + 0.2 * k + 0.02), top + belt + 0.14 * k, cz0 + gz1 - 0.05);
    }

    // ===== MOTORDECKEL (hinten) =====
    const hz0 = -l * 0.21, hl = l * 0.36, hh = 0.36 * k, hw = w * (big ? 0.78 : 0.84);
    if (old) {
        // Pritsche aus Holz mit Bordwand, darauf Motorkasten, Fass und Schaufel
        box(cleat, hw, 0.05 * k, hl, 0, top + 0.03 * k, hz0); for (const sx of [-1, 1]) for (const y of [0.13, 0.25]) box(cleat, 0.03, 0.08 * k, hl, sx * hw / 2, top + y * k, hz0);
        for (const y of [0.13, 0.25]) box(cleat, hw, 0.08 * k, 0.03, 0, top + y * k, hz0 - hl / 2);
        add(loft([[-hl * 0.24, hw * 0.28, 0, hh, 0.04 * k], [hl * 0.46, hw * 0.28, 0, hh, 0.04 * k]]), orange, 0, top, hz0, 0, 0, 0, true);
        add(new THREE.CylinderGeometry(0.12 * k, 0.12 * k, 0.3 * k, 12), new THREE.MeshStandardMaterial({ color: 0x3f6b8c, roughness: 0.6 }), -hw * 0.36, top + 0.2 * k, hz0 - hl * 0.3);
        box(steel, 0.02, 0.02, hl * 0.8, -hw * 0.38, top + 0.34 * k, hz0 + hl * 0.05, 0.08); box(steel, 0.16 * k, 0.02, 0.2 * k, -hw * 0.38, top + 0.3 * k, hz0 + hl * 0.42, 0.08);
    } else {
        add(loft([[-hl / 2, hw * 0.44, 0, hh * 0.62, 0.05 * k], [-hl * 0.36, hw * 0.495, 0, hh * 0.98, 0.07 * k], [hl * 0.3, hw / 2, 0, hh * 1.1, 0.07 * k], [hl / 2, hw * 0.49, 0, hh * 1.15, 0.05 * k]]), orange, 0, top, hz0, 0, 0, 0, true);
        // Geländer und Leuchtstreifen
        for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(0.012 + 0.006 * k, 0.012 + 0.006 * k, hl * 0.86, 6), steel, sx * w * 0.44, top + hh * 0.95, hz0, Math.PI / 2); for (const q of [-0.4, 0, 0.4]) add(new THREE.CylinderGeometry(0.01 + 0.005 * k, 0.01 + 0.005 * k, hh * 0.95, 6), steel, sx * w * 0.44, top + hh * 0.47, hz0 + hl * q); }
    }
    for (let n = 0; n < 5; n++) box(black, hw * (old ? 0.36 : 0.6), 0.02, hl * 0.07, 0, top + hh * (1.02 + (1 - n / 4) * 0.1) + 0.012, hz0 - hl * 0.22 + n * hl * 0.13, -0.06);   // Lüftungsgitter
    if (!old) for (const sx of [-1, 1]) box(black, 0.014, hh * 0.5, hl * 0.5, sx * (hw / 2 + 0.006), top + hh * 0.5, hz0);                                                  // Lufteinlass seitlich
    if (!old) box(white, hw * 0.4, hh * 0.3, 0.012, 0, top + hh * 0.34, hz0 - hl / 2 - 0.02, 0.5);                                                                       // Typfeld am Heck
    // Auspuff mit Regenklappe
    const exX = hw * (old ? 0.2 : 0.36), exZ = hz0 + hl * 0.34, exH = (big ? 0.62 : 0.5) * k;
    add(new THREE.CylinderGeometry(0.04 * k + 0.012, 0.05 * k + 0.012, exH, 8), steel, exX, top + hh + exH / 2, exZ);
    box(black, 0.09 * k + 0.02, 0.012, 0.09 * k + 0.02, exX, top + hh + exH + 0.02, exZ, 0.5);
    if (huge) add(new THREE.CylinderGeometry(0.052, 0.062, exH, 8), steel, -exX, top + hh + exH / 2, exZ);
    // Werkzeugkasten und Ersatzkanister auf der Plattform
    box(dark, hw * 0.3, 0.14 * k, l * 0.07, -hw * 0.3, top + 0.07 * k, -l * 0.395);
    box(black, hw * 0.2, 0.18 * k, l * 0.06, hw * 0.34, top + 0.09 * k, -l * 0.395);

    // ===== BELEUCHTUNG =====
    // Eine Pistenraupe strahlt nach VORN — dorthin, wo sie arbeitet. Auf dem Dach sitzt die orange Rundumleuchte.
    const nightParts = [];
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffeec0, emissiveIntensity: 0.6, roughness: 0.3 });
    const workBeamMat = new THREE.MeshBasicMaterial({ color: 0xffeec2, transparent: true, opacity: 0, depthWrite: false,
        fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const beams = [];
    // Arbeitsscheinwerfer an den Dachecken. ConeGeometry hat die Spitze bei +Y: mit rotation.x = −π/2 sitzt die
    // Spitze an der Lampe und der Kegel öffnet sich nach vorn.
    for (const sx of [-1, 1]) {
        const x = sx * cw * 0.4, z = cz0 + gz2 + 0.02, len2 = big ? 6.5 : 5.5;
        box(dark, 0.13 * k + 0.03, 0.1 * k + 0.02, 0.07, x, roofY + 0.04 * k, z);
        nightParts.push(box(lampMat, 0.1 * k + 0.025, 0.075 * k + 0.015, 0.02, x, roofY + 0.04 * k, z + 0.04));
        const cone = add(new THREE.ConeGeometry(big ? 1.5 : 1.2, len2, 14, 1, true), workBeamMat, x, roofY - len2 * 0.09, z + len2 / 2 + 0.05, -Math.PI / 2);
        cone.renderOrder = 6; beams.push(cone);
    }
    // Lichtbalken über der Frontscheibe
    const barMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 0.5, roughness: 0.3 });
    if (!old) box(black, cw * 0.56, 0.05 * k + 0.01, 0.05, 0, roofY + 0.035 * k, cz0 + gz2 - 0.02);
    if (old) add(new THREE.CylinderGeometry(0.09 * k, 0.09 * k, 0.06, 14), barMat, 0, roofY + 0.09 * k, cz0 + gz2 + 0.02, Math.PI / 2);            // ein runder Suchscheinwerfer
    else for (let n = 0; n < (big ? 5 : 3); n++) box(barMat, cw * 0.075, 0.04 * k + 0.008, 0.02, ((n + 0.5) / (big ? 5 : 3) - 0.5) * cw * 0.52, roofY + 0.035 * k, cz0 + gz2 + 0.012);
    // Rundumleuchte: Dom mit drehendem Reflektor, dessen Lichtsektor mitwandert
    const beaconG = new THREE.Group();
    beaconG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 12), dark));
    const domeMat = new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0xff7a00, emissiveIntensity: 0.9, transparent: true, opacity: 0.72, roughness: 0.25 });
    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8, 0, 6.283, 0, Math.PI / 2), domeMat);
    dome2.scale.set(1, 1.25, 1); dome2.position.y = 0.025; beaconG.add(dome2);
    const rotor2 = new THREE.Group();
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.03), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb340, emissiveIntensity: 2.2 }));
    refl.position.y = 0.05; rotor2.add(refl);
    const sectorMat = new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0, depthWrite: false,
        fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const sector = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.2, 10, 1, true), sectorMat);
    sector.rotation.x = -Math.PI / 2; sector.position.set(0, 0.05, 2.15); sector.renderOrder = 6; rotor2.add(sector);
    beaconG.add(rotor2);
    beaconG.scale.setScalar(0.7 + 0.3 * k);
    beaconG.position.set(cw * 0.26, roofY + 0.03, roofZ - roofL * 0.25);
    g.add(beaconG);
    // Funkantenne
    add(new THREE.CylinderGeometry(0.006, 0.01, 0.7 * k, 5), black, -cw * 0.38, roofY + 0.35 * k, roofZ - roofL * 0.35, -0.12);
    // Schlussleuchten
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff5a4a, emissive: 0xff2a12, emissiveIntensity: 0.8 });
    for (const sx of [-1, 1]) box(tailMat, 0.1 * k + 0.02, 0.06 * k + 0.02, 0.04, sx * w * 0.4, dy + dh * 0.5, -l * 0.42 - 0.01);
    // Frontscheinwerfer in der Kabinennase, mit Lichtkegel
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff8d0, emissive: 0xfff0b0, emissiveIntensity: 1.6 });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.16, depthWrite: false,
        fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const noseZ = cz0 + cl / 2 + l * nose;
    if (old) for (let n = 0; n < 5; n++) box(black, cw * 0.34, belt * 0.05, 0.02, 0, top + belt * (0.2 + n * 0.1), noseZ + 0.006);
    else box(black, cw * 0.44, belt * 0.3, 0.02, 0, top + belt * 0.36, noseZ + 0.012);                 // Kühlergrill
    for (const sx of [-1, 1]) {
        if (old) { add(new THREE.CylinderGeometry(0.085 * k, 0.085 * k, 0.05, 16), steel, sx * cw * 0.34, top + belt * 0.4, noseZ + 0.012, Math.PI / 2); add(new THREE.CylinderGeometry(0.068 * k, 0.068 * k, 0.03, 16), headMat, sx * cw * 0.34, top + belt * 0.4, noseZ + 0.03, Math.PI / 2); }
        else { box(black, cw * 0.17, belt * 0.36, 0.05, sx * cw * 0.32, top + belt * 0.42, noseZ - 0.006, 0, sx * 0.35); for (const q of [0.1, -0.1]) box(headMat, cw * 0.14, belt * 0.09, 0.05, sx * cw * 0.322, top + belt * (0.42 + q), noseZ + 0.004, 0, sx * 0.35); }
        const beam = add(new THREE.ConeGeometry(1.1, 6.5, 14, 1, true), beamMat, sx * cw * 0.36, top + belt * 0.3, noseZ + 3.3, -Math.PI / 2);
        beam.renderOrder = 6;
    }
    g.userData.nightLamps = nightParts;
    g.userData.beamMat = workBeamMat;
    g.userData.lampMat = lampMat;
    g.userData.tailMat = tailMat;
    g.userData.headBeamMat = beamMat;
    const extraNight = [{ mat: headMat, dayI: 0.8, nightI: 3.2 }, { mat: barMat, dayI: 0.5, nightI: 2.6 }];
    g.userData.registerNightMat = (mat, dayI, nightI) => extraNight.push({ mat, dayI, nightI });
    g.userData.setNight = (dark2) => {
        const d = Math.max(0, Math.min(1, dark2));
        lampMat.emissiveIntensity = 0.2 + d * 2.0;
        tailMat.emissiveIntensity = 0.3 + d * 1.3;
        workBeamMat.opacity = d * 0.13;
        for (const b of beams) b.visible = d > 0.05;
        // Die Rundumleuchte blinkt IMMER — sie ist eine Warnleuchte. Nachts wirkt ihr Lichtsektor nur stärker.
        sectorMat.opacity = 0.03 + d * 0.16;
        for (const e of extraNight) e.mat.emissiveIntensity = e.dayI + d * (e.nightI - e.dayI);
        beamMat.opacity = 0.03 + d * 0.15;
    };
    g.userData.beaconRotor = rotor2;
    g.userData.beacon = dome2;
    g.userData.roofBeacon = refl;
    g.userData.setNight(0);

    // ===== RÄUMSCHILD: gewölbt, mit Flügeln, am Schubrahmen =====
    const bladeW = w * (old ? 1.36 : big ? 1.62 : 1.4), bladeH = (big ? 0.68 : 0.62) * k, bR = bladeH * (old ? 1.7 : 0.85), bladeY = bladeH * 0.52, bladeZ = l * 0.56;
    {
        const arc = old ? 0.3 : 0.66;
        const bg = new THREE.CylinderGeometry(bR, bR, bladeW, 8, 1, true, Math.PI - arc, arc * 2); bg.rotateZ(Math.PI / 2);
        add(bg, bladeMat, 0, bladeY, bladeZ + bR, 0, 0, 0, true);
        const eZ = bladeZ + bR - Math.cos(arc) * bR, eY = Math.sin(arc) * bR;
        box(orange, bladeW, 0.06 * k + 0.01, 0.1 * k + 0.02, 0, bladeY + eY, eZ + 0.02, 0.5);            // Oberkante in Wagenfarbe
        box(steel, bladeW, 0.045 * k + 0.01, 0.1 * k + 0.02, 0, bladeY - eY + 0.01, eZ + 0.02, -0.5);    // Schürfleiste
        for (const sx of [-1, 1]) {
            // Flügel, außen nach vorn angestellt (die alten Schilde sind gerade)
            if (!old) box(bladeMat, bladeW * 0.16, bladeH * 0.92, 0.06, sx * (bladeW * 0.5 + bladeW * 0.068), bladeY, bladeZ + 0.03 * k + bladeW * 0.04, 0, -sx * 0.5, 0, true);
            if (!old) box(orange, bladeW * 0.16, 0.05 * k + 0.01, 0.08, sx * (bladeW * 0.5 + bladeW * 0.068), bladeY + bladeH * 0.47, bladeZ + 0.03 * k + bladeW * 0.04, 0, -sx * 0.5, 0);
            box(orange, 0.03, bladeH * 0.9, 0.12 * k + 0.03, sx * bladeW * 0.5, bladeY, bladeZ + 0.05 * k);   // Seitenwange
            // Schubrahmen und Hubzylinder
            const fz0 = l * 0.4, fl = bladeZ - fz0 + 0.02;
            box(dark, 0.08 * k + 0.02, 0.08 * k + 0.02, fl, sx * w * 0.24, th * 0.7, fz0 + fl / 2, 0.06);
            add(new THREE.CylinderGeometry(0.03 * k + 0.008, 0.03 * k + 0.008, fl * 0.95, 6), steel, sx * w * 0.12, th * 1.05, fz0 + fl / 2, Math.PI / 2 - 0.32);
        }
        for (let n = 0; n < (big ? 4 : 2); n++) box(dark, 0.04, bladeH * 0.75, 0.05, ((n + 0.5) / (big ? 4 : 2) - 0.5) * bladeW * 0.8, bladeY, bladeZ - 0.015);   // Rippen hinten
    }

    // ===== HECKFRÄSE mit Finisher =====
    const tillW = w * (big ? 1.58 : 1.3), tR = 0.2 * k, tZ = -l * 0.57;
    if (old) {
        // Walze aus Holzlatten im Stahlrahmen, dahinter ein Glättbrett
        const rR = 0.24 * k, rz = tZ - rR * 0.2;
        add(new THREE.CylinderGeometry(rR * 0.86, rR * 0.86, tillW, 14), dark, 0, rR, rz, 0, 0, Math.PI / 2, true);
        for (let n = 0; n < 14; n++) { const a = n / 14 * 6.283; box(cleat, tillW, 0.03, rR * 0.24, 0, rR + Math.sin(a) * rR * 0.92, rz + Math.cos(a) * rR * 0.92, Math.PI / 2 - a); }
        for (const sx of [-1, 1]) { box(orange, 0.05, 0.07 * k, rR * 2.6, sx * (tillW * 0.5 + 0.04), rR, rz); add(new THREE.CylinderGeometry(rR * 1.02, rR * 1.02, 0.03, 16), orange, sx * tillW * 0.5, rR, rz, 0, 0, Math.PI / 2); box(dark, 0.07 * k, 0.07 * k, l * 0.24, sx * w * 0.24, rR + 0.12 * k, -l * 0.47, -0.12); }
        box(orange, tillW + 0.1, 0.06 * k, 0.06 * k, 0, rR + 0.03, rz + rR * 1.25); box(cleat, tillW * 0.96, 0.05 * k, 0.16 * k, 0, 0.05 * k, rz - rR * 1.9, -0.2); box(steel, tillW * 0.96, 0.02, 0.05 * k, 0, 0.02, rz - rR * 2.2);
        for (const sx of [-1, 1]) box(dark, 0.04, 0.04, rR * 1.4, sx * tillW * 0.3, 0.12 * k, rz - rR * 1.3, -0.2);
    } else {
        const cover = new THREE.CylinderGeometry(tR, tR, tillW, 9, 1, false, 0, Math.PI); cover.rotateZ(Math.PI / 2);
        add(cover, dark, 0, tR * 0.75, tZ, 0, 0, 0, true);
        box(orange, tillW * 0.2, 0.03, tR * 1.3, 0, tR * 1.76, tZ);                                           // Mittelabdeckung
        for (const sx of [-1, 1]) {
            box(orange, 0.04, tR * 1.6, tR * 2.4, sx * tillW * 0.5, tR * 0.9, tZ - 0.03 * k);                 // Seitenschild
            box(dark, 0.07 * k + 0.02, 0.07 * k + 0.02, l * 0.2, sx * w * 0.3, th * 0.8, -l * 0.46, -0.25);   // Hubarme
            box(orange, tillW * 0.28, 0.03, tR * 1.2, sx * tillW * 0.3, tR * 1.72, tZ);
        }
        box(black, tillW, 0.03, tR * 1.9, 0, tR * 0.42, tZ - tR * 1.75, -0.2);                                // Gummimatte
        const nT = big ? 10 : 6;
        for (let n = 0; n < nT; n++) box(steel, tillW / nT * 0.7, 0.012, 0.08 * k + 0.02, (n + 0.5) / nT * tillW - tillW / 2, tR * 0.25, tZ - tR * 2.75);   // Kamm
    }

    if (huge) {
        // ===== SEILWINDE (größte Klasse) =====
        // Trommel auf dem Motordeckel, Ausleger über die Kabine nach vorn, Seil läuft talwärts aus.
        const wy = top + hh + 0.34, wz = hz0 - hl * 0.1;
        add(new THREE.CylinderGeometry(0.26, 0.26, w * 0.4, 14), steel, 0, wy, wz, 0, 0, Math.PI / 2, true);
        for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 14), orange, sx * w * 0.21, wy, wz, 0, 0, Math.PI / 2);
        box(dark, w * 0.5, 0.16, 0.5, 0, top + hh + 0.06, wz);
        const boomLen = l * 0.62, ba = 0.3;
        box(orange, 0.11, 0.11, boomLen, 0, wy + 0.2 + Math.sin(ba) * boomLen / 2, wz + Math.cos(ba) * boomLen / 2, -ba, 0, 0, true);
        const hy = wy + 0.2 + Math.sin(ba) * boomLen, hz = wz + Math.cos(ba) * boomLen;
        add(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10), steel, 0, hy, hz, 0, 0, Math.PI / 2);
        add(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 5), black, 0, hy - 0.24, hz + 1.16, Math.PI / 2 - 0.2);
    }

    // ===== RAUCH UND SCHNEEFONTÄNE (bewegt, bleiben eigene Objekte) =====
    const exTop = top + hh + exH;
    const NS = 40, smokePos = new Float32Array(NS * 3);
    const smokeGeo = new THREE.BufferGeometry(); smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0x555a63, size: 0.3 * (0.6 + 0.4 * k), transparent: true, opacity: 0.5, depthWrite: false }));
    smoke.frustumCulled = false; g.add(smoke);
    const NF = 90, sprayPos = new Float32Array(NF * 3);
    const sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false }));
    spray.frustumCulled = false; g.add(spray);
    const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5; return x - Math.floor(x); };
    // Fahrtrichtung aus der Weltbewegung ableiten (für den Abgas-Schweif)
    const _wp = new THREE.Vector3(), _prev = new THREE.Vector3(), _loc = new THREE.Vector3(), _q = new THREE.Quaternion();
    let hasPrev = false, driveZ = 1, driveX = 0, driveSpeed = 0;
    g.userData.update = (t) => {
        rotor2.rotation.y = t * 4.2;
        domeMat.emissiveIntensity = 0.5 + 0.5 * Math.abs(Math.sin(t * 6));
        g.getWorldPosition(_wp);
        if (hasPrev) {
            _loc.copy(_wp).sub(_prev);
            driveSpeed = _loc.length();
            if (driveSpeed > 1e-5) { _loc.normalize().applyQuaternion(g.getWorldQuaternion(_q).invert()); driveX = _loc.x; driveZ = _loc.z; }
        }
        _prev.copy(_wp); hasPrev = true;
        // Rauch steigt auf und wird ENTGEGEN der Fahrtrichtung weggeweht
        const drift = Math.min(1, driveSpeed * 26), bx = -driveX * drift, bz = -driveZ * drift;
        const sp = smoke.geometry.attributes.position;
        for (let i = 0; i < sp.count; i++) {
            const ph = ((i / sp.count) + t * 0.5) % 1;
            sp.setXYZ(i, exX + Math.sin(t * 2 + i) * 0.12 * ph + bx * ph * 2.2, exTop + ph * 1.6, exZ - ph * 0.4 + bz * ph * 2.2);
        }
        sp.needsUpdate = true;
        // Schneefontäne hinter der Fräse – nur in Fahrt
        const fp = spray.geometry.attributes.position, go = Math.min(1, driveSpeed * 60);
        for (let i = 0; i < fp.count; i++) {
            const ph = ((i / fp.count) + t * 1.4) % 1;
            fp.setXYZ(i, (rnd(i) - 0.5) * tillW * ph + bx * ph * 1.6, 0.2 * k + (ph * 1.1 - ph * ph * 1.3) * go * k, tZ - 0.3 * k - ph * 1.4 * go * k + bz * ph * 1.6);
        }
        fp.needsUpdate = true;
    };
    // ===== ZUSAMMENFASSEN =====
    // Die Raupe besteht aus weit über hundert Einzelteilen. Jedes kostete einen eigenen Zeichenaufruf (und einen
    // zweiten für den Schatten) – mit ein paar Raupen auf der Piste ruckelte es auf Tablets. Alle festen Teile mit
    // gleichem Material werden deshalb zu je EINEM Netz verschmolzen. Getrennt bleibt, was sich bewegt oder
    // ein- und ausgeblendet wird (Lichtkegel, Rundumleuchte, Rauch, Schneefontäne).
    {
        const groups = new Map();
        for (const o of g.children.slice()) {
            if (!o.isMesh || o.children.length || Array.isArray(o.material)) continue;
            if (o.material.blending === THREE.AdditiveBlending) continue;         // Lichtkegel
            o.updateMatrix();
            let e = groups.get(o.material);
            if (!e) groups.set(o.material, e = { geos: [], shadow: false, meshes: [] });
            const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
            for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
            e.geos.push(geo); e.shadow = e.shadow || o.castShadow; e.meshes.push(o);
        }
        for (const [material, e] of groups) {
            if (e.meshes.length < 2) continue;
            const merged = mergeGeometries(e.geos, false);
            if (!merged) continue;
            for (const o of e.meshes) g.remove(o);
            const m = new THREE.Mesh(merged, material);
            m.castShadow = e.shadow;
            g.add(m);
        }
    }
    return g;
}

// ============================================================
// SKIFAHRER-FIGUR (klein, bunt) — fährt in Schwüngen die Piste runter
// ============================================================
// ===== GARDEROBE =====
// Jacken, Hosen, Helme und Hauttöne werden unabhängig voneinander gewürfelt.
// Dadurch entstehen aus wenigen Listen sehr viele Kombinationen, statt dass
// alle Gäste in derselben Uniform herumfahren.
const JACKETS = [0xef4444, 0x2563eb, 0x16a34a, 0xf59e0b, 0x9333ea, 0x0ea5e9,
                 0xec4899, 0x14b8a6, 0xf97316, 0x1e293b, 0xfafafa, 0x84cc16];
const PANTS   = [0x1f2937, 0x111827, 0x334155, 0x3f3f46, 0x1e3a5f, 0x4a2f2f, 0x0f766e];
const HELMETS = [0xf8fafc, 0x111827, 0xdc2626, 0x2563eb, 0xfbbf24, 0x64748b, 0x16a34a];
const SKINS   = [0xf1c9a5, 0xe8b98c, 0xd6a276, 0xc78d5f, 0x8d5a3b, 0xf6d5b8];
const GOGGLES = [0x22d3ee, 0xf59e0b, 0xa855f7, 0x22c55e, 0xef4444, 0x0f172a];

/**
 * SKILEHRER — auf den ersten Blick von den Gästen zu unterscheiden.
 *
 * Basis ist die normale Skifigur, darüber kommt die Ausrüstung, an der man
 * einen Lehrer im Skigebiet sofort erkennt: knallrote Latzweste mit weißem
 * Kreuz, gelbe Armbinde, Trillerpfeife an der Kordel und ein kleiner Wimpel
 * am Rucksack, damit die Gruppe ihn auch von hinten im Pulk findet.
 */
export function makeSkiInstructor(idx = 0) {
    const g = makeSkier(idx);
    const red = new THREE.MeshStandardMaterial({ color: 0xd91c2b, roughness: 0.55 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5,
        emissive: 0x6b5200, emissiveIntensity: 0.35 });
    const torso = g.userData.torso;
    if (torso) {
        // Latzweste vorne und hinten
        for (const sz of [1, -1]) {
            const bib = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.235, 0.015), red);
            bib.position.set(0, 0.10, sz * 0.098); torso.add(bib);
        }
        for (const sx of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.235, 0.19), red);
            side.position.set(sx * 0.118, 0.10, 0); torso.add(side);
        }
        // Weißes Kreuz auf der Brust
        const cw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.012), white);
        cw.position.set(0, 0.11, 0.107); torso.add(cw);
        const ch2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.012), white);
        ch2.position.set(0, 0.11, 0.107); torso.add(ch2);
        // Gelbe Armbinde
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.075), yellow);
        band.position.set(-0.128, 0.14, 0); torso.add(band);
        // Trillerpfeife an der Kordel
        const cord = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.007, 5, 14),
            new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 }));
        cord.rotation.x = Math.PI / 2.3; cord.position.set(0, 0.20, 0.05); torso.add(cord);
        const whistle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.05),
            new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.35, metalness: 0.6 }));
        whistle.position.set(0.01, 0.14, 0.105); torso.add(whistle);
        // Rucksack mit Wimpel — von hinten gut zu sehen
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.19, 0.08), red);
        pack.position.set(0, 0.11, -0.13); torso.add(pack);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5),
            new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 }));
        stick.position.set(0.06, 0.30, -0.15); torso.add(stick);
        const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.10), yellow);
        pennant.position.set(0.145, 0.42, -0.15); pennant.userData.isFlag = true; torso.add(pennant);
        g.userData.pennant = pennant;
    }
    g.userData.isInstructor = true;
    return g;
}

// Gemeinsame Körperteile der Gäste (einmal angelegt, von allen Figuren geteilt). Dez. 2026 neu (Wunsch: „die anderen Gäste
// angehen“ – neben der eigenen Figur wirkten sie wie Spielzeug): Erwachsenenmaße mit kleinerem Kopf, geformter Rumpf (gedrehtes
// Profil mit Hüfte, Taille, Brust, Schultern), Hosenbeine mit Knie, Skischuhe mit Sohle, Handschuhe. Gelenkpunkte (Hüfte 0,38,
// Rumpf 0,36, Schultern 0,56 ±0,16) sind die alten – Laufen, Sitzen im Lift, Rodeln und Snowboard rechnen damit.
export const GUEST_GEO = (() => {
    const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    // Rumpf: Hüfte → Taille → Brust → Schulter → Halsansatz, vorn/hinten flacher
    const torso = lathe([[0.001, -0.06], [0.082, -0.05], [0.088, 0.0], [0.084, 0.05], [0.104, 0.13], [0.114, 0.19],
        [0.104, 0.235], [0.07, 0.262], [0.04, 0.275], [0.001, 0.278]], 12).scale(1, 1, 0.78);
    // Hosenbein von der Hüfte bis zum Schuhschaft, mit leichtem Knie
    const leg = lathe([[0.001, 0.0], [0.05, 0.005], [0.056, 0.03], [0.05, 0.13], [0.047, 0.16], [0.049, 0.19], [0.044, 0.27],
        [0.043, 0.29], [0.001, 0.292]], 8).rotateX(Math.PI).translate(0, 0.0, 0);
    return {
        torso,
        leg,
        hem: new THREE.CylinderGeometry(0.09, 0.087, 0.035, 12, 1, true).scale(1, 1, 0.8),
        collar: new THREE.TorusGeometry(0.046, 0.017, 5, 12).rotateX(Math.PI / 2),
        arm: new THREE.CapsuleGeometry(0.034, 0.22, 2, 6),
        cuff: new THREE.CylinderGeometry(0.04, 0.038, 0.035, 8),
        glove: new THREE.SphereGeometry(0.036, 8, 6).scale(0.9, 1.15, 1.05),
        boot: new THREE.CapsuleGeometry(0.046, 0.08, 2, 8).rotateX(Math.PI / 2).scale(1, 0.85, 1),
        bootTop: new THREE.CylinderGeometry(0.05, 0.052, 0.09, 8),
        sole: new THREE.BoxGeometry(0.085, 0.022, 0.19),
        head: new THREE.SphereGeometry(0.072, 12, 9).scale(0.94, 1.05, 1.0),
        neck: new THREE.CylinderGeometry(0.034, 0.038, 0.06, 8),
        helmet: new THREE.SphereGeometry(0.081, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 0.95, 1.08),
        visor: new THREE.CylinderGeometry(0.083, 0.083, 0.014, 12, 1, false, -0.9, 1.8),
        gogFrame: new THREE.CylinderGeometry(0.079, 0.079, 0.046, 12, 1, true, -0.85, 1.7),
        gogLens: new THREE.CylinderGeometry(0.081, 0.081, 0.034, 12, 1, true, -0.72, 1.44),
        strap: new THREE.CylinderGeometry(0.076, 0.076, 0.026, 12, 1, true),
        beanie: new THREE.SphereGeometry(0.079, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(1, 1.08, 1.05),
        fold: new THREE.TorusGeometry(0.075, 0.016, 5, 14).rotateX(Math.PI / 2),
        pom: new THREE.IcosahedronGeometry(0.03, 1),
        pony: new THREE.CapsuleGeometry(0.022, 0.09, 2, 6),
        ski: new THREE.BoxGeometry(0.058, 0.022, 0.62),
        tip: new THREE.BoxGeometry(0.058, 0.02, 0.1),
        pole: new THREE.CylinderGeometry(0.008, 0.008, 0.42, 5),
        basket: new THREE.CylinderGeometry(0.03, 0.03, 0.006, 8),
        grip: new THREE.CylinderGeometry(0.014, 0.012, 0.05, 6),
        pack: new THREE.BoxGeometry(0.17, 0.22, 0.09),
        packTop: new THREE.CapsuleGeometry(0.045, 0.08, 2, 6).rotateZ(Math.PI / 2)
    };
})();
for (const k of Object.keys(GUEST_GEO)) GUEST_GEO[k].userData.shared = true;      // bakeFigure räumt sie nicht weg
const GLOVES = [0x111827, 0x1f2937, 0x374151, 0x7f1d1d, 0x1e3a8a];
const HAIRS = [0x2b1d14, 0x4a3020, 0x8a5a2b, 0xd8b26a, 0x1a1a1a, 0x9a3412];
export function makeSkier(colorIdx = 0) {
    const g = new THREE.Group();
    // Deterministisch, aber je Gast anders: aus dem Index werden mehrere
    // unabhängige Zufallszahlen abgeleitet.
    const h = (n) => ((colorIdx + 1) * 2654435761 >>> (n * 3)) & 1023;
    const jacketCol = JACKETS[h(1) % JACKETS.length];
    const pantsCol  = PANTS[h(2) % PANTS.length];
    const helmetCol = HELMETS[h(3) % HELMETS.length];
    const skinCol   = SKINS[h(4) % SKINS.length];
    const goggleCol = GOGGLES[h(5) % GOGGLES.length];
    const style     = h(6) % 4;          // 0 Helm · 1 Mütze · 2 Helm+Schal · 3 Mütze+Rucksack
    const accentCol = JACKETS[(h(7) + 5) % JACKETS.length];
    const gloveCol  = GLOVES[h(8) % GLOVES.length];
    const hairCol   = HAIRS[h(9) % HAIRS.length];
    const ponytail  = (style === 1 || style === 3) && h(10) % 3 === 0;

    const M = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
    const jacket = M(jacketCol, 0.6), accent = M(accentCol, 0.6), pants = M(pantsCol, 0.75), skin = M(skinCol, 0.6);
    const helmet = M(helmetCol, style === 1 || style === 3 ? 0.9 : 0.42), glove = M(gloveCol, 0.8), dark = M(0x1f2937, 0.85);
    const bootMat = M(h(11) % 3 === 0 ? 0xe5e7eb : 0x111827, 0.5);
    const part = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
    };
    // Beine: zwei getrennte Beine, die aus der HÜFTE schwingen (Drehpunkt oben).
    // WICHTIG: die Sohle muss knapp ÜBER dem Ursprung liegen (y≈0.03), sonst versinkt die Figur im Gelände.
    const mkLeg = (x) => {
        const hip = new THREE.Group();
        hip.position.set(x, 0.38, 0);
        part(GUEST_GEO.leg, pants, 0, 0, 0, hip).castShadow = true;
        part(GUEST_GEO.bootTop, bootMat, 0, -0.27, 0.005, hip);
        part(GUEST_GEO.boot, bootMat, 0, -0.31, 0.025, hip);
        part(GUEST_GEO.sole, dark, 0, -0.338, 0.03, hip);          // Sohle bei y ≈ 0.03
        return hip;
    };
    const legL = mkLeg(-0.058), legR = mkLeg(0.058);
    g.add(legL); g.add(legR);
    g.userData.legL = legL; g.userData.legR = legR;
    // Rumpf: eigener Drehpunkt an der Hüfte, damit er sich vorbeugen kann
    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 0.36; g.add(torsoPivot);
    g.userData.torso = torsoPivot;
    g.userData.cols = { jacket: jacketCol, pants: pantsCol, helmet: helmetCol };      // für die schlichte Fernfigur (Lod3D.js)
    part(GUEST_GEO.torso, jacket, 0, 0.0, 0, torsoPivot).castShadow = true;
    part(GUEST_GEO.hem, accent, 0, -0.035, 0, torsoPivot);                              // Saum in der Zweitfarbe
    // Brustbahn in der Zweitfarbe (zwei Paneele, folgen der Rundung) und Reißverschluss
    for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.075, 0.03, 0.02), accent, sx * 0.05, 0.155, 0.083, torsoPivot, 0, sx * 0.5, 0);
    part(new THREE.BoxGeometry(0.012, 0.22, 0.012), dark, 0, 0.12, 0.087, torsoPivot, -0.08);
    part(GUEST_GEO.collar, accent, 0, 0.262, 0, torsoPivot);
    // ===== KOPF & AUSSTATTUNG =====
    part(GUEST_GEO.neck, skin, 0, 0.6, 0, g);
    part(GUEST_GEO.head, skin, 0, 0.665, 0.005, g);
    if (style === 1 || style === 3) {
        // Wollmütze mit umgeschlagenem Rand und Bommel; darunter Haar im Nacken, manche mit Pferdeschwanz
        part(GUEST_GEO.beanie, helmet, 0, 0.665, 0, g);
        part(GUEST_GEO.fold, helmet, 0, 0.672, 0, g);
        part(GUEST_GEO.pom, M(0xf8fafc, 0.95), 0, 0.76, 0, g);
        part(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.3), M(hairCol, 0.8), 0, 0.655, -0.012, g);
        if (ponytail) part(GUEST_GEO.pony, M(hairCol, 0.8), 0, 0.6, -0.075, g, 0.35);
    } else {
        // Skihelm mit Schirmkante
        part(GUEST_GEO.helmet, helmet, 0, 0.668, -0.004, g);
        part(GUEST_GEO.visor, helmet, 0, 0.686, 0.01, g);
    }
    // Skibrille: gebogener Rahmen, getöntes Glas, Band rundum
    const lens = M(goggleCol, 0.15, { metalness: 0.55, emissive: goggleCol, emissiveIntensity: 0.18 });
    part(GUEST_GEO.strap, dark, 0, 0.68, 0, g);
    part(GUEST_GEO.gogFrame, dark, 0, 0.678, 0.004, g);
    part(GUEST_GEO.gogLens, lens, 0, 0.678, 0.006, g);
    // Accessoires je nach Stil
    if (style === 2) {
        // Schlauchschal am Hals
        const sc = M(JACKETS[(colorIdx * 7 + 3) % JACKETS.length], 0.9);
        part(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 10), sc, 0, 0.595, 0, g);
    }
    if (style === 3) {
        part(GUEST_GEO.pack, M(0x334155, 0.9), 0, 0.5, -0.12, g);
        part(GUEST_GEO.packTop, M(0x1f2937, 0.9), 0, 0.615, -0.12, g);
    }
    // Ski + Stöcke: als Gruppe, damit sie beim Après-Ski abgelegt werden können
    const gear = new THREE.Group();
    const skiMat = M([0xdc2626, 0x2563eb, 0xf8fafc, 0x111827, 0xf59e0b][h(12) % 5], 0.4);
    for (const sx of [-0.075, 0.075]) {
        part(GUEST_GEO.ski, skiMat, sx, 0.022, 0.02, gear);
        part(GUEST_GEO.tip, skiMat, sx, 0.045, 0.36, gear, -0.45);      // aufgebogene Schaufel
    }
    const poleMat = M(0x9ca3af, 0.35, { metalness: 0.6 });
    for (const sx of [-0.17, 0.17]) {
        part(GUEST_GEO.pole, poleMat, sx, 0.22, -0.02, gear);
        part(GUEST_GEO.basket, dark, sx, 0.05, -0.02, gear);
        part(GUEST_GEO.grip, dark, sx, 0.43, -0.02, gear);
    }
    g.add(gear); g.userData.gear = gear;
    // Alternative Ausrüstung: Snowboard (quer zur Fahrtrichtung, mit Bindungen)
    const board = new THREE.Group();
    const bMat = M(0x7c3aed, 0.35, { metalness: 0.15 });
    part(new THREE.BoxGeometry(0.9, 0.035, 0.19), bMat, 0, 0.03, 0.04, board);
    for (const bx of [-0.34, 0.34]) part(new THREE.BoxGeometry(0.16, 0.035, 0.17), bMat, bx * 1.55, 0.055, 0.04, board, 0, 0, bx < 0 ? 0.32 : -0.32);
    for (const bx of [-0.17, 0.17]) part(new THREE.BoxGeometry(0.13, 0.05, 0.15), dark, bx, 0.07, 0.04, board);
    board.visible = false; g.add(board); g.userData.board = board;
    /** Auf Snowboard umstellen: Ski weg, Board an, Körper leicht quer. */
    g.userData.setSnowboard = (on) => {
        gear.visible = !on; board.visible = on;
        g.userData.isBoarder = on;
    };
    // Arme: Drehpunkt an der SCHULTER, Ärmel in Jackenfarbe, Bündchen in der Zweitfarbe, Handschuh
    const mkArm = (x) => {
        const sh = new THREE.Group();
        sh.position.set(x, 0.56, 0);
        const lean = Math.sign(x) * 0.07;                    // Arme hängen locker leicht vom Körper weg
        part(GUEST_GEO.arm, jacket, Math.sin(lean) * 0.14, -0.14, 0.01, sh, -0.06, 0, lean);
        part(GUEST_GEO.cuff, accent, Math.sin(lean) * 0.265, -0.262, 0.02, sh, -0.06, 0, lean);
        part(GUEST_GEO.glove, glove, Math.sin(lean) * 0.3, -0.297, 0.025, sh);
        return sh;
    };
    const armL = mkArm(-0.142), armR = mkArm(0.142);
    g.add(armL); g.add(armR);
    g.userData.armL = armL; g.userData.armR = armR;
    /**
     * Ausrüstung schultern statt sie verschwinden zu lassen. Wer über eine
     * apere Wiese läuft, trägt die Ski über der Schulter bzw. das Board
     * unter dem Arm.
     */
    const gearHome = { p: gear.position.clone(), r: gear.rotation.clone() };
    const boardHome = { p: board.position.clone(), r: board.rotation.clone() };
    g.userData.setCarry = (on) => {
        if (on) {
            gear.position.set(0.17, 0.34, -0.02);
            gear.rotation.set(-0.95, 0, -0.16);       // Ski diagonal über der Schulter
            board.position.set(0.26, 0.3, 0);
            board.rotation.set(0, 0, 1.35);           // Board hochkant unterm Arm
        } else {
            gear.position.copy(gearHome.p); gear.rotation.copy(gearHome.r);
            board.position.copy(boardHome.p); board.rotation.copy(boardHome.r);
        }
        g.userData.carrying = on;
    };
    g.scale.setScalar(1.3);
    return bakeFigure(g);
}

// Pistenrand-Stange (dünner Stab mit oranger Spitze)
export function makePisteMarker(tipColor = 0xf97316) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
    pole.position.y = 0.5; g.add(pole);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28), new THREE.MeshStandardMaterial({ color: tipColor, emissive: tipColor, emissiveIntensity: 0.3 }));
    tip.position.y = 1.0; g.add(tip);
    return g;
}

// Alle Randstangen EINER Piste als ein Netz (Eckfarben, ein geteiltes Material): einzeln waren es zwei Zeichenaufrufe
// je Stange – in einem ausgebauten Gebiet weit über tausend je Bild.
const MARKER_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const MARKER_POLE = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6, 1).translate(0, 0.5, 0).toNonIndexed();
const MARKER_TIP = new THREE.CylinderGeometry(0.055, 0.055, 0.28, 6, 1).translate(0, 1.0, 0).toNonIndexed();
export function makePisteMarkers(points, tipColor = 0xf97316) {
    if (!points.length) return null;
    const np = MARKER_POLE.attributes.position.count, nt = MARKER_TIP.attributes.position.count, per = np + nt;
    const pos = new Float32Array(points.length * per * 3), nor = new Float32Array(points.length * per * 3), col = new Float32Array(points.length * per * 3);
    const tc = new THREE.Color(tipColor); tc.multiplyScalar(1.25);
    const pc = new THREE.Color(0xf1f5f9);
    let o = 0;
    for (const p of points) {
        for (const [geo, c, n] of [[MARKER_POLE, pc, np], [MARKER_TIP, tc, nt]]) {
            const gp = geo.attributes.position.array, gn = geo.attributes.normal.array;
            for (let i = 0; i < n; i++, o += 3) {
                pos[o] = gp[i * 3] + p.x; pos[o + 1] = gp[i * 3 + 1] + p.y; pos[o + 2] = gp[i * 3 + 2] + p.z;
                nor[o] = gn[i * 3]; nor[o + 1] = gn[i * 3 + 1]; nor[o + 2] = gn[i * 3 + 2];
                col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
            }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Mesh(g, MARKER_MAT);
}

// ============================================================
// FUSSGÄNGER (Gäste): laufende Figur mit Bein-Wackeln
// ============================================================
const COATS = [0xef4444, 0x2563eb, 0x0d9488, 0xf59e0b, 0x7c3aed, 0xdb2777, 0x334155, 0x7c5a3a, 0x1e3a5f, 0x9ca3af];
const JEANS = [0x1f2937, 0x24364f, 0x3b4a63, 0x2a2a2e, 0x4b3a2a];
// Fußgänger (Dez. 2026 neu, wie die Gäste: geteilte Formen, Beine und Arme schwingen aus Hüfte bzw. Schulter).
// Winterkleidung statt Skimontur: Parka bis über die Hüfte, Jeans, Winterstiefel, Mütze oder Stirnband, manchmal Schal
// oder Umhängetasche. `userData.legL/legR/armL/armR` sind Gruppen – die Szene schwingt sie beim Gehen.
const WALK_GEO = (() => {
    const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    return {
        coat: lathe([[0.001, -0.17], [0.1, -0.165], [0.106, -0.1], [0.098, 0.0], [0.094, 0.05], [0.108, 0.13], [0.116, 0.19],
            [0.106, 0.235], [0.072, 0.262], [0.044, 0.276], [0.001, 0.279]], 12).scale(1, 1, 0.8),
        hood: new THREE.TorusGeometry(0.06, 0.03, 6, 12).rotateX(Math.PI / 2).scale(1, 1, 1.15),
        leg: new THREE.CylinderGeometry(0.046, 0.04, 0.3, 8).translate(0, -0.15, 0),
        boot: new THREE.CapsuleGeometry(0.044, 0.06, 2, 8).rotateX(Math.PI / 2).scale(1, 0.85, 1),
        bootTop: new THREE.CylinderGeometry(0.047, 0.045, 0.07, 8)
    };
})();
for (const k of Object.keys(WALK_GEO)) WALK_GEO[k].userData.shared = true;
export function makeWalker(colorIdx = 0) {
    const g = new THREE.Group();
    const h = (n) => ((colorIdx + 7) * 2246822519 >>> (n * 3)) & 1023;
    const M = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
    const coatCol = COATS[h(1) % COATS.length];
    const coat = M(coatCol, 0.7), jeans = M(JEANS[h(2) % JEANS.length], 0.85), skin = M(SKINS[h(3) % SKINS.length], 0.6);
    const knitCol = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0ea5e9, 0xf8fafc, 0x111827][h(4) % 8];
    const knit = M(knitCol, 0.9), boots = M([0x3b2a1e, 0x111827, 0x6b4a2b][h(5) % 3], 0.7), dark = M(0x1f2937, 0.85);
    const fur = M(0xe7dcc8, 0.95), hair = M(HAIRS[h(6) % HAIRS.length], 0.8);
    const style = h(7) % 4;            // 0 Mütze · 1 Mütze+Schal · 2 Stirnband · 3 Kapuze mit Fellrand
    const part = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
    };
    const mkLeg = (x) => {
        const hip = new THREE.Group(); hip.position.set(x, 0.4, 0);
        part(WALK_GEO.leg, jeans, 0, 0, 0, hip).castShadow = true;
        part(WALK_GEO.bootTop, boots, 0, -0.31, 0.003, hip);
        part(WALK_GEO.boot, boots, 0, -0.35, 0.025, hip);
        part(GUEST_GEO.sole, dark, 0, -0.378, 0.03, hip).scale.set(0.95, 1, 0.75);
        return hip;
    };
    const legL = mkLeg(-0.055), legR = mkLeg(0.055);
    g.add(legL, legR);
    // Parka: Rumpf bis über die Hüfte, Saum und Reißverschluss
    part(WALK_GEO.coat, coat, 0, 0.37, 0, g).castShadow = true;
    part(new THREE.BoxGeometry(0.012, 0.4, 0.012), dark, 0, 0.42, 0.085, g, -0.03);
    for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.05, 0.035, 0.015), dark, sx * 0.06, 0.32, 0.082, g, 0, sx * 0.45, 0);   // Taschen
    if (style === 3) part(WALK_GEO.hood, fur, 0, 0.64, -0.02, g, 0.35);
    else part(GUEST_GEO.collar, coat, 0, 0.633, 0, g);
    // Kopf
    part(GUEST_GEO.neck, skin, 0, 0.645, 0, g);
    part(GUEST_GEO.head, skin, 0, 0.71, 0.005, g);
    part(new THREE.SphereGeometry(0.075, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, 0, 0.712, -0.008, g, -0.35);
    if (style <= 1) {
        part(GUEST_GEO.beanie, knit, 0, 0.716, -0.004, g, -0.12);
        part(GUEST_GEO.fold, knit, 0, 0.722, -0.002, g, -0.12);
        if (h(8) % 2) part(GUEST_GEO.pom, M(0xf8fafc, 0.95), 0, 0.81, -0.014, g);
    } else if (style === 2) {
        part(new THREE.TorusGeometry(0.074, 0.016, 5, 14), knit, 0, 0.735, 0.0, g, Math.PI / 2 - 0.15);
    }
    if (style === 1) part(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 10), knit, 0, 0.64, 0, g);
    // Augen als zwei dunkle Punkte – aus der Spielentfernung genügt das
    for (const sx of [-1, 1]) part(new THREE.SphereGeometry(0.009, 5, 4), dark, sx * 0.025, 0.718, 0.067, g);
    if (h(9) % 3 === 0) {   // Umhängetasche
        part(new THREE.BoxGeometry(0.1, 0.12, 0.04), M(0x4b3a2a, 0.8), 0.11, 0.36, 0.02, g);
        part(new THREE.BoxGeometry(0.012, 0.34, 0.012), M(0x4b3a2a, 0.8), 0.0, 0.5, 0.075, g, 0, 0, 0.62);
    }
    // Arme aus der Schulter, Handschuh oder bloße Hand
    const hand = h(10) % 3 ? M(GLOVES[h(11) % GLOVES.length], 0.8) : skin;
    const mkArm = (x) => {
        const sh = new THREE.Group(); sh.position.set(x, 0.6, 0);
        const lean = Math.sign(x) * 0.08;
        part(GUEST_GEO.arm, coat, Math.sin(lean) * 0.14, -0.14, 0, sh, 0, 0, lean);
        part(GUEST_GEO.glove, hand, Math.sin(lean) * 0.29, -0.29, 0.005, sh);
        return sh;
    };
    const armL = mkArm(-0.145), armR = mkArm(0.145);
    g.add(armL, armR);
    g.scale.setScalar(1.22);
    g.userData.legL = legL; g.userData.legR = legR; g.userData.armL = armL; g.userData.armR = armR;
    g.userData.cols = { jacket: coatCol, pants: JEANS[h(2) % JEANS.length], helmet: knitCol };
    return bakeFigure(g);
}

/**
 * Schwebendes Ausrufezeichen über dem Kopf — Hinweis für den Spieler, dass
 * mit diesem Gast etwas nicht stimmt (Sackgasse, Sturz). Bewusst sehr
 * transparent, damit es die Szene nicht zukleistert, und als Sprite, damit
 * es immer zur Kamera zeigt.
 */
export function makeAlertMark(color = 0xef4444) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const c = cv.getContext('2d');
    const hex = '#' + color.toString(16).padStart(6, '0');
    // Kräftiger Schein hinter dem Zeichen — deutlich sichtbar, aber weich
    const grd = c.createRadialGradient(48, 48, 3, 48, 48, 46);
    grd.addColorStop(0, hex + 'ee');
    grd.addColorStop(0.55, hex + '77');
    grd.addColorStop(1, hex + '00');
    c.fillStyle = grd; c.fillRect(0, 0, 96, 96);
    // Ausrufezeichen mit dunklem Rand, damit es auf Schnee steht
    c.strokeStyle = 'rgba(60,6,6,0.85)'; c.lineWidth = 5; c.lineJoin = 'round';
    c.fillStyle = '#ffffff';
    const bar = () => { c.beginPath(); c.roundRect(41, 17, 14, 39, 7); };
    const dot = () => { c.beginPath(); c.arc(48, 74, 7.5, 0, Math.PI * 2); };
    bar(); c.stroke(); c.fill();
    dot(); c.stroke(); c.fill();
    const tex = new THREE.CanvasTexture(cv); tex.needsUpdate = true;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        // depthTest AN: das Zeichen darf nicht durch Berge und Gebäude
        // hindurch sichtbar sein.
        map: tex, transparent: true, opacity: 0.75, depthWrite: false, depthTest: true
    }));
    spr.scale.set(0.8, 0.8, 1);
    spr.renderOrder = 12;
    spr.visible = false;
    return spr;
}

/**
 * Rettungs-Skidoo der Sanitätsstation: Motorschlitten mit Kufen, Laufkette und
 * angehängtem Akja (Rettungsschlitten), auf dem der Verletzte abtransportiert
 * wird. Das Blaulicht blinkt über `userData.update`.
 */
export function makeRescueSled(old = false) {
    // Motorschlitten mit Fahrer und Akja. Alles außer dem Akja hängt in `core`, damit sich der Schlitten in die Kurve
    // legen und beim Gasgeben die Nase heben kann (`userData.setLean`). Die Farben der Materialien sind Kennfarben:
    // die Werkstatt färbt Rumpf (0xdc2626), Fahrer (0xf97316) und Blinklicht (0x60a5fa) um.
    const g = new THREE.Group(), core = new THREE.Group();
    g.add(core);
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.4, metalness: 0.6 });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sh = false) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = sh; core.add(m); return m; };
    // Tunnel mit Raupe (rund auslaufend), Trittbretter
    add(new THREE.CapsuleGeometry(0.16, 0.95, 4, 10), dark, 0, 0.17, -0.3, Math.PI / 2, 0, 0).scale.set(1.15, 1, 0.85);
    add(new THREE.BoxGeometry(0.42, 0.1, 1.05), red, 0, 0.36, -0.28, 0, 0, 0, true);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.03, 0.9), dark, sx * 0.27, 0.2, -0.05);
    // `old` = Oldtimer der Siebziger: runde Haube, runder Scheinwerfer, niedrige Scheibe, lange Sitzbank mit Chromleiste
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 1.6 }), pale = new THREE.MeshStandardMaterial({ color: old ? 0xf1e8d3 : 0xe8ebee, roughness: 0.4 });
    if (old) {
        add(loft([[0.16, 0.2, 0.24, 0.5, 0.08], [0.34, 0.25, 0.2, 0.57, 0.12], [0.62, 0.25, 0.18, 0.52, 0.14], [0.84, 0.19, 0.2, 0.42, 0.11], [0.92, 0.1, 0.26, 0.35, 0.04]]), red, 0, 0, 0, 0, 0, 0, true);
        add(loft([[0.3, 0.05, 0.5, 0.585, 0.02], [0.64, 0.05, 0.44, 0.54, 0.02], [0.86, 0.045, 0.34, 0.43, 0.02]]), pale, 0, 0, 0);
        add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), steel, 0, 0.44, 0.83, Math.PI / 2 - 0.2); add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), lampM, 0, 0.445, 0.86, Math.PI / 2 - 0.2);
        for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.012, 0.025, 1.0), steel, sx * 0.216, 0.4, -0.28); for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.02, 0.014, 0.14), dark, sx * 0.245, 0.34 + i * 0.035, 0.5); }
        add(new THREE.BoxGeometry(0.42, 0.04, 0.04), steel, 0, 0.2, 0.97);
    } else {
        // Keilförmige Verkleidung mit Lichtschlitzen und Seitenflügeln
        add(loft([[0.12, 0.17, 0.26, 0.56, 0.05], [0.32, 0.235, 0.18, 0.62, 0.06], [0.6, 0.21, 0.17, 0.52, 0.07], [0.86, 0.13, 0.2, 0.38, 0.06], [0.96, 0.06, 0.25, 0.32, 0.03]], 0.45), red, 0, 0, 0, 0, 0, 0, true);
        for (const sx of [-1, 1]) {
            add(new THREE.BoxGeometry(0.14, 0.028, 0.03), lampM, sx * 0.085, 0.4, 0.845, -0.5, sx * 0.4, sx * -0.12);
            add(new THREE.BoxGeometry(0.02, 0.2, 0.4), dark, sx * 0.225, 0.34, 0.36, 0, sx * -0.05, 0); add(new THREE.BoxGeometry(0.02, 0.05, 0.42), pale, sx * 0.232, 0.47, 0.36, 0.12, sx * -0.04, 0);
            add(new THREE.BoxGeometry(0.025, 0.16, 0.34), red, sx * 0.26, 0.31, 0.52, 0.2, sx * 0.25, 0);
        }
        for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.2, 0.012, 0.03), dark, 0, 0.592 - i * 0.022, 0.44 + i * 0.06, 0.38);
        add(new THREE.CylinderGeometry(0.016, 0.016, 0.4, 8), steel, 0, 0.27, 0.99, 0, 0, Math.PI / 2);
    }
    // Scheibe, Lenker mit Griffen, Sitzbank mit Lehne
    add(new THREE.PlaneGeometry(old ? 0.4 : 0.32, old ? 0.2 : 0.3), new THREE.MeshStandardMaterial({ color: 0xa9c4d8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.15 }), 0, old ? 0.64 : 0.72, old ? 0.36 : 0.38, -0.55, 0, 0);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), dark, 0, 0.7, 0.22, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 6), steel, 0, 0.6, 0.27, -0.45, 0, 0);
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.026, 0.026, 0.1, 6), dark, sx * 0.27, 0.7, 0.22, 0, 0, Math.PI / 2);
    add(new THREE.CapsuleGeometry(0.13, 0.52, 3, 8), dark, 0, 0.48, -0.3, Math.PI / 2, 0, 0).scale.set(1.2, 1, 0.6);
    add(new THREE.BoxGeometry(0.3, 0.2, 0.06), dark, 0, 0.6, -0.68, 0.2, 0, 0);
    // Vorderski an Querlenkern mit Federbein
    for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(0.1, 0.035, 0.78), old ? steel : dark, sx * 0.34, 0.035, 0.52); add(new THREE.BoxGeometry(0.1, 0.03, 0.16), old ? steel : dark, sx * 0.34, 0.075, 0.96, -0.6);
        add(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), steel, sx * 0.22, 0.2, 0.52, 0, 0, sx * 0.95);
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), red, sx * 0.3, 0.2, 0.5, 0.25, 0, sx * 0.35);
    }
    // Fahrer: aus Gelenkpunkten gebaut (Hüfte → Schulter, Schulter → Ellbogen → Griff, Hüfte → Knie → Fuß), damit die
    // Hände wirklich am Lenker liegen und die Füße auf den Trittbrettern stehen.
    const rider = new THREE.Group(), riderFrom = core.children.length;                 // ab hier: der Fahrer (lässt sich ausblenden, `setRider`)
    const suit = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
    const helmet = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = new THREE.Vector3(0, 1, 0);
    const limbTo = (a, b, r, mat) => {
        const d = b.clone().sub(a), len = d.length();
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len), 3, 8), mat);
        m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.castShadow = true; core.add(m);
        return m;
    };
    const hip = V(0, 0.6, -0.34), neck = V(0, 1.0, -0.14);
    limbTo(hip, neck, 0.15, suit).scale.set(1.15, 1, 0.85);                       // Rumpf, leicht nach vorn geneigt
    add(new THREE.BoxGeometry(0.22, 0.26, 0.1), dark, 0, 0.84, -0.36, -0.45);      // Rucksack
    add(new THREE.SphereGeometry(0.125, 14, 10), helmet, 0, 1.17, -0.06);
    add(new THREE.BoxGeometry(0.19, 0.07, 0.06), dark, 0, 1.18, 0.045);           // Visier, nach vorn
    for (const sx of [-1, 1]) {
        const sh = V(sx * 0.19, 0.96, -0.15), el = V(sx * 0.27, 0.8, 0.03), hand = V(sx * 0.26, 0.71, 0.21);
        limbTo(sh, el, 0.05, suit); limbTo(el, hand, 0.045, suit);
        add(new THREE.SphereGeometry(0.055, 8, 6), dark, hand.x, hand.y, hand.z);  // Handschuh am Griff
        const hp = V(sx * 0.11, 0.6, -0.32), knee = V(sx * 0.2, 0.55, 0.02), foot = V(sx * 0.26, 0.27, -0.02);
        limbTo(hp, knee, 0.07, suit); limbTo(knee, foot, 0.06, suit);
        add(new THREE.BoxGeometry(0.1, 0.08, 0.22), dark, foot.x, 0.25, 0.04);     // Stiefel auf dem Trittbrett
    }
    rider.add(...core.children.slice(riderFrom)); core.add(rider);
    mergeByMaterial(rider); mergeByMaterial(core);          // gut fünfzig Teile → je Material ein Netz
    /** Fahrer zeigen oder ausblenden (abgestellt oder abgeworfen sitzt niemand drauf). */
    g.userData.setRider = (on) => { rider.visible = on; };
    const beacon = add(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x2563eb, emissiveIntensity: 2 }), 0, 0.76, -0.68);
    // Akja am Heck: flache Wanne, der Patient wird sichtbar geschaltet
    const akja = new THREE.Group();
    const tub = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.7, 3, 10), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }));
    tub.rotation.x = Math.PI / 2; tub.scale.set(1.05, 1, 0.45); tub.position.y = 0.13; akja.add(tub);
    for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.0), dark);
        rail.position.set(sx * 0.22, 0.2, 0); akja.add(rail);
    }
    const draw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5), steel);
    draw.rotation.x = Math.PI / 2; draw.position.set(0, 0.2, 0.72); akja.add(draw);
    const patient = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 3, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 }));
    patient.rotation.x = Math.PI / 2; patient.position.y = 0.26; patient.visible = false; akja.add(patient);
    akja.position.set(0, 0, -1.3); g.add(akja);
    g.userData.patient = patient;
    let bob = 0;
    /** Schräglage (rad, + = nach rechts), Nicken (rad, + = Nase hoch) und Tempoanteil 0…1 fürs Rütteln. */
    // Vorzeichen: der Schlitten schaut nach +z, seine rechte Seite liegt bei −x – eine positive Drehung um z kippt die
    // Oberseite nach rechts. (Mit −roll legte er sich aus der Kurve heraus.)
    g.userData.setLean = (roll, pitch, speed = 0) => { core.rotation.z = roll; core.rotation.x = -pitch; bob = speed; akja.rotation.y = -roll * 0.4; };
    g.userData.update = (t) => {
        beacon.material.emissiveIntensity = 1 + Math.abs(Math.sin(t * 7)) * 3;
        core.position.y = Math.sin(t * 31) * 0.012 * bob;
    };
    return g;
}

/** Lackierungen der Hubschrauber: Grundfarbe, Bauch/Streifen, Zierfarbe, Kennung */
const HELI_LOOKS = {
    rescue: { body: 0xf5b60a, belly: 0xf1f5f9, trim: 0xdc2626, id: 'RETTUNG 1', cross: true },
    tour:   { body: 0x1f56b8, belly: 0xf4f6f8, trim: 0x9ccbf2, id: 'RUNDFLUG' }
};
const heliMats = () => ({
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25, envMapIntensity: 0.5 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b3346, roughness: 0.07, metalness: 0.5, envMapIntensity: 0.9 })
});
/** Sammelkasten als Netze an eine Gruppe hängen (je Material eines). */
const hangKit = (K, mats, par) => { for (const [k, g] of Object.entries(K.done())) { const m = new THREE.Mesh(g, mats[k]); m.castShadow = k !== 'glass'; par.add(m); } };
/** Verwischte Rotorscheibe: wird mit der Drehzahl sichtbar */
const rotorDisc = (r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0x20262d, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; };

/**
 * Rettungshubschrauber der Klinik (Dez. 2026 neu: Zelle aus Lofts, dunkle Vollsichtkanzel, Fenestron im Leitwerk) — `look`
 * wählt die Lackierung (HELI_LOOKS: Rettung, Rundflug).
 * `userData.setRotor(v)` steuert die Drehzahl, `setWinch(l)` die Seillänge,
 * `userData.victim` ist der Geborgene an der Bergeschlinge.
 */
export function makeRescueHeli(look = 'rescue') {
    const g = new THREE.Group();
    const S = 1.34;                       // Gesamtmaßstab: spürbar größer als vorher
    const body = new THREE.Group(); body.scale.setScalar(S); g.add(body);

    const L = HELI_LOOKS[look] || HELI_LOOKS.rescue, mats = heliMats(), K = kit(), DK = 0x1f262e, ST = 0x8b95a1;
    const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.62, metalness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: ST, roughness: 0.34, metalness: 0.72 });
    const trim = new THREE.MeshStandardMaterial({ color: L.trim, roughness: 0.45 });
    // ===== ZELLE: Rumpf als Loft, unten in der Bauchfarbe, Kanzel dunkel verglast =====
    K.put('paint', loft([[1.53, 0.12, 0.6, 0.8, 0.08], [1.41, 0.3, 0.5, 0.98, 0.16], [1.1, 0.44, 0.45, 1.24, 0.2], [0.7, 0.505, 0.42, 1.42, 0.2], [0, 0.525, 0.42, 1.46, 0.2], [-0.7, 0.505, 0.44, 1.45, 0.2], [-1.05, 0.38, 0.64, 1.41, 0.2], [-1.4, 0.2, 0.86, 1.3, 0.16]], 0.8), L.body);
    K.put('paint', loft([[1.45, 0.24, 0.49, 0.62, 0.05], [1.1, 0.425, 0.41, 0.66, 0.1], [0.7, 0.5, 0.385, 0.68, 0.12], [-0.7, 0.5, 0.4, 0.7, 0.12], [-1.08, 0.34, 0.6, 0.84, 0.1]], 0.8), L.belly);
    K.put('glass', loft([[0.7, 0.515, 0.86, 1.435, 0.2], [1.08, 0.455, 0.84, 1.265, 0.19], [1.34, 0.35, 0.79, 1.06, 0.13], [1.45, 0.24, 0.75, 0.93, 0.08]], 0.8), 0);
    K.put('paint', loft([[0.68, 0.045, 1.4, 1.452, 0.02], [1.08, 0.04, 1.24, 1.285, 0.02], [1.34, 0.035, 1.03, 1.08, 0.02], [1.45, 0.03, 0.9, 0.95, 0.02]]), L.body);       // Mittelholm
    for (const sx of [-1, 1]) {
        for (const [z, d, h] of [[0.4, 0.42, 0.42], [-0.12, 0.46, 0.36], [-0.6, 0.34, 0.32]]) if (z > -0.5 || !L.cross) K.box('glass', 0, 0.014, h, d, sx * 0.524, 1.03, z);
        for (const z of [0.66, 0.15, -0.4]) K.box('matte', DK, 0.012, 0.72, 0.01, sx * 0.524, 0.9, z);
        K.box('matte', DK, 0.02, 0.025, 0.95, sx * 0.528, 0.815, -0.62); K.box('paint', ST, 0.02, 0.02, 0.1, sx * 0.532, 0.76, 0.08);
        K.box('paint', L.trim, 0.014, 0.07, 1.75, sx * 0.522, 0.735, -0.05); K.box('paint', L.trim, 0.014, 0.05, 0.5, sx * 0.44, 0.79, -1.0, 0.22, sx * -0.42);      // Zierstreifen, hinten ansteigend
        if (L.cross) { K.cyl('paint', 0xffffff, 0.15, 0.012, sx * 0.522, 1.03, -0.62, 0, 0, Math.PI / 2, 20); K.box('paint', L.trim, 0.012, 0.21, 0.07, sx * 0.525, 1.03, -0.62); K.box('paint', L.trim, 0.012, 0.07, 0.21, sx * 0.526, 1.03, -0.62); }
        K.box('matte', DK, 0.05, 0.16, 0.05, sx * 0.17, 1.5, 0.36, 0.3);                                              // Lufteinlässe
        K.cyl('matte', 0x4a5057, 0.075, 0.34, sx * 0.19, 1.52, -1.08, Math.PI / 2 + 0.35, 0, sx * 0.3, 12);            // Auspuffrohre
        K.box('paint', L.body, 0.03, 0.26, 0.26, sx * 0.52, 1.2, -2.42, 0.2);                                        // Endscheiben
    }
    K.put('paint', loft([[0.52, 0.18, 1.38, 1.5, 0.06], [0.24, 0.3, 1.38, 1.64, 0.1], [-0.7, 0.31, 1.38, 1.66, 0.1], [-1.15, 0.2, 1.3, 1.5, 0.08]]), L.body);                 // Triebwerksverkleidung
    for (let k = 0; k < 4; k++) K.box('matte', DK, 0.4, 0.012, 0.03, 0, 1.655, -0.3 - k * 0.09);
    // ===== AUSLEGER, LEITWERK, FENESTRON =====
    K.put('paint', loft([[-1.2, 0.2, 0.9, 1.3, 0.15], [-1.7, 0.14, 0.97, 1.27, 0.11], [-2.75, 0.08, 1.03, 1.2, 0.07]], 0.8), L.body);
    K.box('paint', L.belly, 1.04, 0.035, 0.26, 0, 1.13, -2.4); K.box('paint', L.trim, 0.3, 0.012, 0.12, 0, 1.285, -1.7);
    { const f = new THREE.Shape([[2.5, 1.05], [2.86, 1.98], [3.2, 1.98], [3.36, 1.18], [3.14, 0.72], [2.86, 0.76]].map(q => new THREE.Vector2(...q))), hole = new THREE.Path(); hole.absarc(2.98, 1.2, 0.29, 0, Math.PI * 2, true); f.holes.push(hole);
        const fg = new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 18 }); fg.rotateY(Math.PI / 2); K.put('paint', fg, L.body, -0.05); }
    K.box('paint', L.trim, 0.15, 0.16, 0.34, 0, 1.87, -3.04); K.beam('matte', DK, [0, 0.74, -3.0], [0, 0.55, -3.16], 0.03);
    const tail = new THREE.Group(), KT = kit();
    for (let i = 0; i < 9; i++) KT.box('matte', DK, 0.27, 0.05, 0.02, Math.cos(i * 0.698) * 0.14, Math.sin(i * 0.698) * 0.14, 0, 0.5, 0, i * 0.698);
    KT.cyl('paint', ST, 0.07, 0.08, 0, 0, 0, Math.PI / 2); hangKit(KT, mats, tail);
    tail.rotation.y = Math.PI / 2; tail.position.set(0, 1.2, -2.98); body.add(tail);
    // ===== ROTORKOPF: Mast, Taumelscheibe, fünf verjüngte Blätter =====
    K.cyl('paint', ST, 0.08, 0.3, 0, 1.68, 0, 0, 0, 0, 12, 0.06);
    const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), steel); swash.position.y = 1.72; body.add(swash);
    const rotor = new THREE.Group(), KR = kit();
    KR.cyl('paint', ST, 0.15, 0.12, 0, 0, 0, 0, 0, 0, 14, 0.11); KR.cyl('paint', L.body, 0.1, 0.07, 0, 0.09, 0, 0, 0, 0, 14, 0.04);
    for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2, at = (d, side = 0) => [Math.cos(a) * d + Math.sin(a) * side, -Math.sin(a) * d + Math.cos(a) * side];
        const put = (bin, c, w, h, dd, dist, y, side = 0, rx = 0) => { const [x, z] = at(dist, side), g = new THREE.BoxGeometry(w, h, dd); g.rotateX(rx); KR.put(bin, g, c, x, y, z, 0, a, 0); };
        put('paint', ST, 0.36, 0.07, 0.1, 0.26, 0.01); put('matte', DK, 0.24, 0.03, 0.03, 0.3, -0.06, 0.09); put('matte', DK, 1.5, 0.03, 0.2, 1.15, 0.02, 0, 0.06); put('matte', DK, 1.1, 0.026, 0.17, 2.4, 0.03, 0, 0.04); put('paint', L.trim, 0.2, 0.028, 0.17, 2.95, 0.035, 0, 0.04); put('paint', 0xf4f4f4, 0.1, 0.028, 0.17, 2.8, 0.034, 0, 0.04);
    }
    hangKit(KR, mats, rotor);
    const disc = rotorDisc(3.05); disc.position.y = 0.03; rotor.add(disc);
    rotor.position.y = 1.74; body.add(rotor);
    // ===== KUFEN =====
    for (const sx of [-1, 1]) {
        K.beam('paint', ST, [sx * 0.56, 0.12, -1.0], [sx * 0.56, 0.12, 1.05], 0.07); K.beam('paint', ST, [sx * 0.56, 0.12, 1.05], [sx * 0.55, 0.27, 1.32], 0.06);
        K.box('matte', DK, 0.17, 0.03, 0.95, sx * 0.6, 0.3, 0.0);
        for (const z of [-0.55, 0.62]) { K.beam('matte', 0x5d656d, [sx * 0.56, 0.13, z], [sx * 0.46, 0.38, z], 0.055); K.beam('matte', 0x5d656d, [sx * 0.46, 0.38, z], [0, 0.45, z], 0.055); }
    }
    // ===== RETTUNGSWINDE: Ausleger über der Schiebetür, darunter die Trosse =====
    if (look === 'rescue') { K.box('paint', ST, 0.5, 0.075, 0.11, 0.74, 1.30, 0.25); K.cyl('matte', DK, 0.1, 0.22, 0.6, 1.36, 0.25, 0, 0, Math.PI / 2, 12); K.cyl('paint', ST, 0.075, 0.05, 0.96, 1.27, 0.25, 0, 0, Math.PI / 2, 12); }
    hangKit(K, mats, body);
    // Die Winde hängt AUSSERHALB der Skalierung, damit Seillängen in echten
    // Weltmetern gerechnet werden können.
    const winch = new THREE.Group();
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
    rope.position.y = -0.5; winch.add(rope);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12), steel);
    hook.rotation.x = Math.PI / 2; winch.add(hook);
    const sling = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 6, 16), trim);
    sling.rotation.x = Math.PI / 2; winch.add(sling);
    // Bergesack: darin liegt der Verletzte sichtbar quer unter dem Heli
    const bag = new THREE.Group();
    const shellB = new THREE.Mesh(new THREE.CapsuleGeometry
        ? new THREE.CapsuleGeometry(0.17, 0.9, 6, 12)
        : new THREE.CylinderGeometry(0.17, 0.17, 1.1, 12), trim);
    shellB.rotation.z = Math.PI / 2; bag.add(shellB);
    for (const bz of [-0.32, 0, 0.32]) {              // Gurte
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 5, 12), dark);
        strap.rotation.y = Math.PI / 2; strap.position.x = bz; bag.add(strap);
    }
    const lift2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.02), steel);
    lift2.position.y = 0.16; bag.add(lift2);
    bag.visible = false; winch.add(bag);
    winch.position.set(0.96 * S, 1.27 * S, 0.25 * S); winch.visible = look === 'rescue'; g.add(winch);

    // ===== BELEUCHTUNG =====
    const search = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff8d0, emissive: 0xfff0b0, emissiveIntensity: 2 }));
    search.position.set(0, 0.5, 0.92); body.add(search);
    const searchHous = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12), dark);
    searchHous.rotation.x = Math.PI / 2; searchHous.position.set(0, 0.5, 0.84); body.add(searchHous);
    const beaconTop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10),
        new THREE.MeshStandardMaterial({ color: 0xff4444, emissive: 0xff2222, emissiveIntensity: 1.6 }));
    beaconTop.position.set(0, 1.62, -0.85); body.add(beaconTop);
    for (const [bx, bc] of [[-0.56, 0xef4444], [0.56, 0x22c55e]]) {
        const nav = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8),
            new THREE.MeshStandardMaterial({ color: bc, emissive: bc, emissiveIntensity: 2 }));
        nav.position.set(bx, 0.78, -0.1); body.add(nav);
    }
    // Kennung am Ausleger, auf beiden Seiten lesbar
    const idM = new THREE.MeshStandardMaterial({ map: makeCallsignTexture(L.id, look === 'rescue' ? '#1f2937' : '#ffffff'), transparent: true });
    for (const sx of [-1, 1]) { const idP = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.215), idM); idP.position.set(sx * 0.158, 1.125, -1.95); idP.rotation.y = sx * (Math.PI / 2 + 0.057); body.add(idP); }

    g.userData.victim = bag;      // Rückwärtskompatibel: hieß früher `victim`
    g.userData.bag = bag;
    g.userData.sling = sling;
    g.userData.slingWorld = new THREE.Vector3();
    let rotorSpeed = 0, ropeLen = 0.05;
    g.userData.setRotor = (v) => { rotorSpeed = v; };
    g.userData.setWinch = (len) => {
        ropeLen = Math.max(0.05, len);
        rope.scale.y = ropeLen; rope.position.y = -ropeLen / 2;
        hook.position.y = -ropeLen;
        sling.position.y = -ropeLen - 0.1;
        bag.position.y = -ropeLen - 0.28;
    };
    /** Weltposition der Bergeschlinge — daran hängt der Verletzte. */
    g.userData.getSlingPos = (out) => {
        sling.getWorldPosition(out || g.userData.slingWorld);
        return out || g.userData.slingWorld;
    };
    // ===== NACHTBELEUCHTUNG =====
    // Ein Rettungsheli im Nachteinsatz ist von weitem an seinem Suchscheinwerfer
    // zu erkennen. Dazu Landescheinwerfer an den Kufen, Blitzlichter oben und
    // unten und je ein Lichtkegel, damit man den Strahl auch sieht.
    const beamMatH = new THREE.MeshBasicMaterial({
        color: 0xfff2cc, transparent: true, opacity: 0, depthWrite: false,
        fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const heliBeams = [];
    /**
     * Lichtkegel am Heli.
     *
     * WICHTIG ist der Drehpunkt: der Kegel hängt in einer Gruppe, die GENAU
     * an der Lampe sitzt, und ist darin um seine halbe Länge nach unten
     * versetzt. Vorher lag der Drehpunkt in der Kegelmitte — beim Schwenken
     * wanderte deshalb auch die Spitze weg und der Strahl saß nicht mehr
     * unter dem Scheinwerfer.
     */
    const mkBeam = (x, y, z, len2, rad, tilt) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        pivot.rotation.x = tilt || 0;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, len2, 16, 1, true), beamMatH);
        cone.position.y = -len2 / 2;          // Spitze bleibt im Ursprung = an der Lampe
        cone.renderOrder = 6;
        pivot.add(cone);
        body.add(pivot); heliBeams.push(cone);
        return pivot;
    };
    // EIN Suchscheinwerfer, mehr nicht. Drei gleichzeitige Kegel sahen aus
    // wie eine Bühnenbeleuchtung, nicht wie ein Rettungshubschrauber.
    // Ursprung des Kegels EXAKT an der Scheinwerferkugel (search steht bei
    // 0 / 0.50 / 0.92) — vorher saß er 8 cm daneben.
    const searchBeam = mkBeam(0, 0.46, 0.92, 22, 4.2, 0);
    const landMat = new THREE.MeshStandardMaterial({
        color: 0xfff8e0, emissive: 0xffeec0, emissiveIntensity: 1.0 });
    // Blitzlichter (Strobes) oben auf dem Getriebe und unten am Rumpf
    const strobeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2 });
    const strobes = [];
    for (const [sxp, syp, szp] of [[0, 1.70, 0.1], [0, 0.42, -0.5]]) {
        const st3 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), strobeMat);
        st3.position.set(sxp, syp, szp); body.add(st3); strobes.push(st3);
    }
    let nightLevel = 0;
    /** `dark` 0 = Tag, 1 = Nacht. */
    g.userData.setNight = (dark2) => {
        nightLevel = Math.max(0, Math.min(1, dark2));
        search.material.emissiveIntensity = 1.2 + nightLevel * 5.5;
        landMat.emissiveIntensity = 0.5 + nightLevel * 4.0;
        beamMatH.opacity = nightLevel * 0.14;
        for (const b of heliBeams) b.visible = nightLevel > 0.05;
    };
    g.userData.setNight(0);

    g.userData.update = (t, dt = 0.016) => {
        rotor.rotation.y += rotorSpeed * dt * 24; disc.material.opacity = Math.max(0, rotorSpeed - 0.3) * 0.2; disc.visible = rotorSpeed > 0.32;
        tail.rotation.x += rotorSpeed * dt * 38;
        // Suchscheinwerfer schwenkt langsam, wie beim Absuchen des Hangs
        // Schwenk um die LAMPE (Drehpunkt der Gruppe), nicht um die Kegelmitte.
        // Zusätzlich wird die Neigung des Rumpfes herausgerechnet, damit der
        // Strahl senkrecht nach unten hängt statt mit der Zelle zu kippen.
        searchBeam.rotation.z = Math.sin(t * 0.7) * 0.16 - (g.rotation.z || 0);
        searchBeam.rotation.x = Math.sin(t * 0.5 + 1.1) * 0.11;
        // Strobes: kurzer Doppelblitz, sonst dunkel
        const ph2 = (t * 0.9) % 1;
        const flash = (ph2 < 0.045 || (ph2 > 0.10 && ph2 < 0.145)) ? 1 : 0;
        strobeMat.emissiveIntensity = 0.1 + flash * (2 + nightLevel * 9);
        // Blattkonus: unter Last biegen sich die Blätter sichtbar nach oben
        rotor.position.y = 1.74 + rotorSpeed * 0.03;
        swash.rotation.z = Math.sin(t * 0.8) * 0.02 * rotorSpeed;
        search.material.emissiveIntensity = 1.4 + Math.abs(Math.sin(t * 3)) * 1.2;
        beaconTop.material.emissiveIntensity = Math.sin(t * 7) > 0.4 ? 2.4 : 0.15;
        // Trosse pendelt bei ausgefahrener Winde leicht nach
        if (ropeLen > 0.6) winch.rotation.z = Math.sin(t * 1.9) * 0.05;
        else winch.rotation.z = 0;
    };
    g.userData.setWinch(0.05);
    return g;
}

/** Kennung als kleine Schrifttextur fürs Heck. */
function makeCallsignTexture(text, color = '#1f2937') {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 64);
    c.fillStyle = color;
    c.font = 'bold 38px Helvetica, Arial, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(text), 128, 34);
    const tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4; tx.needsUpdate = true;
    return tx;
}

/**
 * SCHWERLAST-HELIKOPTER für den Seilbahnbau: kräftiger Doppelrotor-Lastenheli
 * mit Außenlast am Lasthaken, der beim Bau einer Anlage das Zugseil über die
 * gesamte Trasse einfliegt. Bewusst gedrungener und industrieller als der
 * schlanke gelbe Rettungshubschrauber.
 */
export function makeCargoHeli() {
    const g = new THREE.Group();
    const mats = heliMats(), K = kit(), OR = 0xe8641a, CR = 0xf3ead6, DK = 0x262d35, ST = 0x9aa3ad;
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.6, metalness: 0.4 });
    const metal = new THREE.MeshStandardMaterial({ color: ST, roughness: 0.4, metalness: 0.7 });
    // Rumpf: langer runder Kasten mit gedrungener Nase, hinten die schräge Laderampe; oben die beiden Rotortürme
    K.put('paint', loft([[3.05, 0.34, 0.95, 1.5, 0.22], [2.8, 0.6, 0.82, 1.85, 0.34], [2.3, 0.76, 0.78, 2.1, 0.36], [1.6, 0.8, 0.78, 2.2, 0.34], [-2.2, 0.8, 0.78, 2.2, 0.34], [-3.0, 0.72, 1.15, 2.2, 0.32], [-3.7, 0.5, 1.6, 2.15, 0.25]], 0.8), OR);
    K.put('paint', loft([[2.86, 0.5, 0.78, 1.12, 0.12], [2.3, 0.775, 0.74, 1.2, 0.16], [-2.2, 0.815, 0.74, 1.2, 0.16], [-2.95, 0.72, 1.1, 1.42, 0.14]], 0.8), CR);
    K.put('glass', loft([[2.3, 0.775, 1.5, 2.115, 0.35], [2.62, 0.7, 1.45, 1.98, 0.3], [2.86, 0.56, 1.36, 1.78, 0.2], [3.02, 0.38, 1.3, 1.56, 0.12]], 0.8), 0);
    for (const x of [-0.26, 0.26]) for (const [a, b] of [[[2.3, 2.115], [2.62, 1.98]], [[2.62, 1.98], [2.86, 1.78]], [[2.86, 1.78], [3.02, 1.56]]]) K.beam('paint', OR, [x, a[1], a[0]], [x, b[1], b[0]], 0.05);
    K.put('paint', loft([[1.85, 0.2, 2.1, 2.2, 0.05], [1.5, 0.34, 2.1, 2.42, 0.14], [0.7, 0.34, 2.1, 2.44, 0.14], [0.1, 0.22, 2.1, 2.24, 0.06]]), OR);
    K.put('paint', loft([[-1.6, 0.16, 2.1, 2.3, 0.08], [-2.3, 0.3, 2.1, 2.95, 0.16], [-2.75, 0.36, 2.0, 3.2, 0.18], [-3.35, 0.34, 1.9, 3.22, 0.18], [-3.95, 0.16, 2.0, 2.95, 0.1]], 0.8), OR);
    K.box('paint', CR, 0.7, 0.16, 0.9, 0, 2.86, -3.0);
    for (const sx of [-1, 1]) {
        for (let k = 0; k < 5; k++) { K.cyl('paint', DK, 0.17, 0.02, sx * 0.803, 1.66, 1.35 - k * 0.78, 0, 0, Math.PI / 2, 18); K.cyl('glass', 0, 0.14, 0.03, sx * 0.806, 1.66, 1.35 - k * 0.78, 0, 0, Math.PI / 2, 18); }
        K.box('matte', DK, 0.014, 0.9, 0.012, sx * 0.808, 1.45, 1.75); K.box('matte', DK, 0.02, 0.06, 4.4, sx * 0.815, 1.24, -0.1);
        K.cyl('matte', 0x5b636c, 0.24, 1.0, sx * 0.5, 2.62, -2.95, Math.PI / 2, 0, 0, 16, 0.2); K.cyl('matte', DK, 0.16, 0.06, sx * 0.5, 2.62, -2.43, Math.PI / 2, 0, 0, 14);         // Triebwerke am hinteren Turm
        K.put('paint', loft([[1.5, 0.12, 0.72, 0.98, 0.1], [1.1, 0.2, 0.68, 1.1, 0.13], [-1.7, 0.2, 0.68, 1.1, 0.13], [-2.1, 0.12, 0.74, 1.0, 0.1]]), OR, sx * 0.86);                      // Tankwülste
        for (const z of [1.25, -1.75]) { K.beam('paint', ST, [sx * 0.86, 0.75, z], [sx * 0.95, 0.36, z], 0.08); for (const o of [-0.08, 0.1]) K.cyl('matte', 0x15181c, 0.2, 0.12, sx * (0.95 + o), 0.3, z, 0, 0, Math.PI / 2, 16); K.cyl('paint', ST, 0.09, 0.3, sx * 0.97, 0.3, z, 0, 0, Math.PI / 2, 12); }
    }
    K.box('matte', DK, 0.9, 0.02, 0.7, 0, 1.13, -2.75, -0.45);
    // Zwei gegenläufige Dreiblattrotoren (vorn und hinten)
    const rotors = [];
    for (const [rz, ry] of [[1.2, 2.55], [-3.0, 3.36]]) {
        K.cyl('paint', ST, 0.15, 0.3, 0, ry - 0.12, rz, 0, 0, 0, 12, 0.11);
        const rot = new THREE.Group(), KR = kit(); rot.position.set(0, ry + 0.06, rz);
        KR.cyl('matte', DK, 0.26, 0.12, 0, 0, 0, 0, 0, 0, 14, 0.18);
        for (let b = 0; b < 3; b++) { const a = b / 3 * Math.PI * 2 + (rz > 0 ? 0 : 1.05), on = (bin, c, w, d, dist) => KR.box(bin, c, w, 0.045, d, Math.cos(a) * dist, 0.02, -Math.sin(a) * dist, 0, a, 0); on('paint', ST, 0.6, 0.13, 0.35); on('matte', DK, 2.0, 0.32, 1.6); on('paint', 0xf2c230, 0.24, 0.32, 2.7); }
        hangKit(KR, mats, rot); const dc = rotorDisc(2.8); dc.material.opacity = 0.12; rot.add(dc);
        g.add(rot); rotors.push(rot);
    }
    hangKit(K, mats, g);
    // Lasthaken mit Seil und Seiltrommel als Außenlast
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 5), metal);
    rope.position.set(0, -0.4, 0); g.add(rope);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 14), dark);
    drum.rotation.z = Math.PI / 2; drum.position.set(0, -1.75, 0); drum.castShadow = true; g.add(drum);
    const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 6, 16), metal);
    drumRim.rotation.y = Math.PI / 2; drumRim.position.set(0, -1.75, 0); g.add(drumRim);
    // Blinkende Positionslichter
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 1.4 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), beaconMat);
    beacon.position.set(0, 2.27, -0.8); g.add(beacon);

    g.userData.rotors = rotors;
    g.userData.load = { rope, drum, rim: drumRim };
    g.userData.update = (t) => {
        rotors[0].rotation.y = t * 21; rotors[1].rotation.y = -t * 21;
        beaconMat.emissiveIntensity = (Math.sin(t * 6) > 0.4) ? 1.8 : 0.15;
    };
    return g;
}

/**
 * TRAURIGES GESICHT über dem Kopf: zeigt an, dass ein Gast ein konkretes
 * Ärgernis hat (kein Schnee, Hunger, dringend zur Toilette, zu lange auf
 * Hilfe wartend). Bewusst anders als das rote Ausrufezeichen.
 */
export function makeSadMark() {
    const cv = document.createElement('canvas');
    cv.width = 96; cv.height = 96;
    const x = cv.getContext('2d');
    x.clearRect(0, 0, 96, 96);
    // weicher Schein
    const gr = x.createRadialGradient(48, 48, 6, 48, 48, 46);
    gr.addColorStop(0, 'rgba(250,204,21,0.95)');
    gr.addColorStop(1, 'rgba(250,204,21,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(48, 48, 46, 0, Math.PI * 2); x.fill();
    // Gesichtsscheibe
    x.fillStyle = '#facc15'; x.beginPath(); x.arc(48, 48, 30, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#78350f'; x.lineWidth = 4;
    x.beginPath(); x.arc(48, 48, 30, 0, Math.PI * 2); x.stroke();
    // Augen
    x.fillStyle = '#78350f';
    x.beginPath(); x.arc(38, 41, 4.5, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(58, 41, 4.5, 0, Math.PI * 2); x.fill();
    // heruntergezogener Mund
    x.strokeStyle = '#78350f'; x.lineWidth = 5;
    x.beginPath(); x.arc(48, 68, 15, Math.PI * 1.2, Math.PI * 1.8); x.stroke();
    const tex = new THREE.CanvasTexture(cv);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0.8, depthTest: true, depthWrite: false
    }));
    spr.scale.set(0.8, 0.8, 0.8);
    spr.visible = false;
    spr.renderOrder = 12;
    return spr;
}
