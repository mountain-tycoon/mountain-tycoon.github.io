// Der goldene Turm des Rivalen: steht gegenüber im Umland, knapp hinter der Kartenkante, und wächst mit seiner Zugkraft.
// Stufe 0 = er hat aufgegeben: Turm dunkel, Tafel „ZU VERKAUFEN“. Alles Feste ist EIN Netz mit Eckfarben, dazu Fenster
// (leuchten nachts), Schriftzug und zwei Suchscheinwerfer – höchstens fünf Zeichenaufrufe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GOLD = 0xf0b83a, GOLD2 = 0xc98f22, STONE = 0xb9bcc4, SNOW = 0xf2f5fa, GLASS = 0x5d7488, DARK = 0x3a3d44;
const signTex = (text, dead) => {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const c = cv.getContext('2d');
    c.fillStyle = dead ? '#e9e4d6' : '#17181c'; c.fillRect(0, 0, 1024, 160); c.strokeStyle = dead ? '#b3261e' : '#e0a81c'; c.lineWidth = 12; c.strokeRect(6, 6, 1012, 148);
    c.fillStyle = dead ? '#b3261e' : '#ffd257'; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 118; do { c.font = `900 ${s}px sans-serif`; s -= 4; } while (c.measureText(text).width > 960 && s > 30);
    c.fillText(text, 512, 86); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
};

export function makeRivalTower(name) {
    const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), uGlow = { value: 0.34 };
    // Gold soll auch im Gegenlicht nach Gold aussehen: ein Teil der Eigenfarbe leuchtet am Tag mit
    body.onBeforeCompile = (sh) => { sh.uniforms.uGlow = uGlow; sh.fragmentShader = 'uniform float uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uGlow;'); };
    body.customProgramCacheKey = () => 'rival-gold';
    const win = new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.25, emissive: 0xffc46a, emissiveIntensity: 0 });
    const signMat = new THREE.MeshBasicMaterial({ map: signTex('GIPFELGOLD', false) }), beamMat = new THREE.MeshBasicMaterial({ color: 0xffdc8a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const beams = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.ConeGeometry(5, 70, 12, 1, true).rotateX(Math.PI).translate(0, 35, 0), beamMat); m.position.set(s * 6, 8, 5); m.visible = false; g.add(m); return m; });
    let stage = -1, parts = [], dark = 0;
    const build = (n) => {
        for (const m of parts) { g.remove(m); m.geometry.dispose(); } parts = [];
        const geo = [], glass = [], col = (q, c) => { const k = new THREE.Color(c), N = q.attributes.position.count, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; };
        const box = (c, w, h, d, x, y, z) => geo.push(col(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c));
        const pane = (w, h, d, x, y, z) => { const q = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); q.deleteAttribute('uv'); glass.push(q.toNonIndexed()); };
        const big = n || 3;                                                       // verlassen bleibt er in mittlerer Größe stehen
        const tower = (x, z, w, h, roof) => {
            box(GOLD, w, h, w, x, 0, z);
            for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(SNOW, w * 0.12, h + 0.6, w * 0.12, x + sx * w * 0.5, 0, z + sz * w * 0.5);
            for (let y = 2.4; y < h - 1; y += 2.1) { pane(w * 0.8, 1.15, w + 0.16, x, y, z); pane(w + 0.16, 1.15, w * 0.8, x, y, z); box(GOLD2, w + 0.5, 0.22, w + 0.5, x, y - 0.45, z); }
            if (roof === 'krone') { box(GOLD2, w + 1.4, 0.9, w + 1.4, x, h, z); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832; geo.push(col(new THREE.ConeGeometry(0.75, 3.4, 4).translate(x + Math.sin(a) * w * 0.55, h + 2.5, z + Math.cos(a) * w * 0.55), GOLD)); } geo.push(col(new THREE.SphereGeometry(w * 0.28, 12, 8).translate(x, h + w * 0.3, z), 0xf0c04a)); }
            else { box(SNOW, w + 0.6, 0.5, w + 0.6, x, h, z); }
        };
        // Sockel mit Vorfahrt und Schnee
        box(STONE, 26, 10, 17, 0, -9, 0); box(SNOW, 26.6, 0.3, 17.6, 0, 1, 0);
        box(GOLD, 20, 2.6 + big * 0.5, 9, 0, 1, 1); pane(18.6, 1.5, 9.2, 0, 1.6, 1); box(SNOW, 20.8, 0.45, 9.8, 0, 3.6 + big * 0.5, 1);
        const H = [0, 9, 17, 25, 33][big];
        tower(0, -1, 7.5, H, big >= 2 ? 'krone' : '');
        if (big >= 3) { tower(-8.5, -2, 5.6, H * 0.6, ''); }
        if (big >= 4) { tower(8.5, -2, 5.6, H * 0.68, ''); box(DARK, 8, 0.5, 8, -8.5, H * 0.6 + 1, -2); }
        const m = new THREE.Mesh(mergeGeometries(geo), body); m.geometry.computeBoundingSphere(); g.add(m); parts.push(m);
        const w = new THREE.Mesh(mergeGeometries(glass), win); g.add(w); parts.push(w);
        const sg = new THREE.Mesh(new THREE.PlaneGeometry(n ? 17 : 20, n ? 2.66 : 3.1), signMat); sg.position.set(0, n ? 5.4 + big * 0.5 : 7, 6.6); g.add(sg); parts.push(sg);
        signMat.map.dispose(); signMat.map = signTex(n ? name.toUpperCase() : 'ZU VERKAUFEN', !n); signMat.needsUpdate = true;
        beams[0].position.y = beams[1].position.y = 4 + big;
    };
    g.userData = {
        noLod: true, mats: { body, win },                      // Gold und Fenster teilt sich sein Gebiet (RivalResort3D.js)
        setStage: (n) => { if (n !== stage) { stage = n; build(n); g.userData.setNight(dark); } },
        stage: () => stage,
        setNight: (d) => { dark = d; uGlow.value = 0.34 * (1 - d) + (stage > 0 ? 0.1 * d : 0); win.emissiveIntensity = stage > 0 ? 0.06 + d * 1.1 : 0; beamMat.opacity = d * 0.05; for (const b of beams) b.visible = stage >= 2 && d > 0.3; signMat.color.setScalar(stage > 0 ? 1 : 1 - 0.7 * d); },
        update: (t) => { for (let k = 0; k < 2; k++) if (beams[k].visible) { beams[k].rotation.set(0.35 + Math.sin(t * 0.31 + k * 2) * 0.3, 0, Math.sin(t * 0.23 + k * 1.7) * 0.5); } },
        dispose: () => { for (const m of parts) m.geometry.dispose(); body.dispose(); win.dispose(); signMat.map.dispose(); signMat.dispose(); beamMat.dispose(); }
    };
    return g;
}

/**
 * Mögliche Plätze für einen Standort des Rivalen, die besten zuerst: Hang zum Skifahren, halbwegs ebener Baugrund, nah an dir.
 * @param o.allow(x, z)  dort darf er bauen (nicht dein Grund, kein Ort, keiner seiner anderen Standorte)
 * @param o.r0, o.r1   Abstand zur Kartenmitte (größere Achse) · o.away  Punkte, zu denen Abstand bleiben soll [{x, z, r}]
 * @param o.hubs   seine bisherigen Standorte: ein neuer soll sich anschließen, nicht am anderen Ende der Karte liegen
 * @param o.pull   wie stark es ihn zu deinem Ort zieht · o.view  1 = der Platz soll vom Ort aus zu sehen sein
 */
export function rivalSpots({ heightAt, home, water, allow, r0, r1, away = [], hubs = [], pull = 0.12, view = 0 }) {
    const out = [], hy = heightAt(home.x, home.z) + 6;
    for (let gz = -r1; gz <= r1; gz += 13) for (let gx = -r1; gx <= r1; gx += 13) {
        const x = gx, z = gz, e = Math.max(Math.abs(x), Math.abs(z)); if (e < r0 || e > r1 || !allow(x, z) || away.some(o => Math.hypot(o.x - x, o.z - z) < o.r)) continue;
        const y = heightAt(x, z); if (y == null || water(x, z, y)) continue;
        let rough = 0, bad = false;
        for (let q = 0; q < 6; q++) { const px = x + Math.cos(q) * 11, pz = z + Math.sin(q) * 11, h = heightAt(px, pz); if (h == null || !allow(px, pz)) { bad = true; break; } rough = Math.max(rough, Math.abs(h - y)); }
        if (bad) continue;
        const d = Math.hypot(x - home.x, z - home.z) || 1; let hid = 0, hang = 0, room = 0;
        if (view) for (let q = 1; q < 24; q++) { const t = q / 24, h = heightAt(home.x + (x - home.x) * t, home.z + (z - home.z) * t); if (h != null) hid = Math.max(hid, h - (hy + (y + 20 - hy) * t)); }
        for (let q = 0; q < 12; q++) for (const r of [35, 60, 95]) { const ux = Math.cos(q / 12 * 6.2832), uz = Math.sin(q / 12 * 6.2832), px = x + ux * r, pz = z + uz * r; if (!allow(px, pz)) continue; const h = heightAt(px, pz); if (h == null || water(px, pz, h)) continue; room++; hang = Math.max(hang, Math.min(h - y, r * 0.45) * (0.75 + 0.25 * (ux * (x - home.x) + uz * (z - home.z)) / d)); }
        out.push({ x, y: y - Math.min(4, rough * 0.3), z, yaw: Math.atan2(home.x - x, home.z - z), hid, rough, d, hang, s: Math.min(34, hang) * 1.5 + room * 0.9 - d * pull - rough * 2.2 - hid * 1.2 * view - (hubs.length ? Math.max(0, Math.min(...hubs.map(o => Math.hypot(o.x - x, o.z - z))) - 150) * 0.5 : 0) });
    }
    return out.sort((a, b) => b.s - a.s);
}
