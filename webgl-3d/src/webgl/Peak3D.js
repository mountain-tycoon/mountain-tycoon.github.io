// Der umkämpfte Gipfel am Talende (Regeln in engine/rivalGame.js, Berg in engine/valleyLand.js): Steinmann und Gipfelkreuz stehen immer,
// der Besitzer zeigt Flagge. Neutral = Holzkreuz allein, dir = blaue Fahne und Holzstube, ihm = goldene Fahne und ein goldener Klotz.
// Alles Feste ist je Besitzer EIN Netz mit Eckfarben; dazu Fahnentuch, Fenster und Schild.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dayGlow } from './ValleyParts3D.js';

const WOOD = 0x8a6a48, DARK = 0x55402c, STONE = 0x8d9098, SNOW = 0xf2f5fa, GOLD = 0xf0b83a, GOLD2 = 0xc98f22, BLUE = 0x2f7fd0;

const label = (title, sub, col) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = 'rgba(10,14,21,0.72)'; c.beginPath(); c.roundRect(4, 14, 504, 100, 50); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    let s = 44; do { c.font = `800 ${s}px sans-serif`; s -= 2; } while (c.measureText(title).width > 440 && s > 20);
    c.fillStyle = '#e8eef6'; c.fillText(title, 256, 50); c.font = '600 26px sans-serif'; c.fillStyle = col; c.fillText(sub, 256, 90);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
};

/** @param o.name  Name des Gipfels · o.yaw  Blickrichtung ins Tal · o.ground(x, z)  Boden unter einem Punkt, relativ zum Gipfel */
export function makePeakMark({ name, yaw = 0, ground = () => 0 }) {
    const g = new THREE.Group(), in3 = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); dayGlow(mat, 0.22); in3.rotation.y = yaw; g.add(in3);
    const win = new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: 0.3, emissive: 0xffc46a, emissiveIntensity: 0 });
    const cloth = new THREE.PlaneGeometry(4.2, 2.3, 12, 3).translate(2.1, 0, 0), base = cloth.attributes.position.array.slice(), flagMat = new THREE.MeshStandardMaterial({ color: BLUE, side: THREE.DoubleSide, roughness: 0.8, emissive: BLUE, emissiveIntensity: 0.25 });
    const flag = new THREE.Mesh(cloth, flagMat), sign = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); sign.scale.set(11, 2.75, 1); sign.position.y = 13; g.add(sign);
    let parts = [], own = null, dark = 0;
    const build = (n) => {
        for (const m of parts) { in3.remove(m); m.geometry.dispose(); } parts = [];
        const geo = [], glass = [], put = (q, c) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); const k = new THREE.Color(c), N = q.attributes.position.count, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.push(q); };
        const box = (c, w, h, d, x, y, z, r = 0) => put(new THREE.BoxGeometry(w, h, d).rotateZ(r).translate(x, y + h / 2, z), c), pane = (w, h, d, x, y, z) => { const q = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).toNonIndexed(); q.deleteAttribute('uv'); glass.push(q); };
        // Steinmann, darauf das Kreuz
        for (let k = 0; k < 9; k++) put(new THREE.IcosahedronGeometry(0.95 - k * 0.05, 0).scale(1, 0.62, 1).rotateY(k * 1.3).translate(Math.sin(k * 2.4) * (0.95 - k * 0.1), 0.2 + k * 0.17, Math.cos(k * 2.4) * (0.95 - k * 0.1)), k % 4 === 3 ? SNOW : STONE);
        box(n < 0 ? GOLD : WOOD, 0.34, 6.4, 0.34, 0, 0.9, 0); box(n < 0 ? GOLD : WOOD, 3.1, 0.32, 0.32, 0, 5.2, 0); box(DARK, 0.5, 0.5, 0.5, 0, 5.1, 0); box(SNOW, 3.0, 0.08, 0.3, 0, 5.52, 0);
        for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.03, 0.03, 5.6, 4).rotateZ(s * 0.5).translate(-s * 1.35, 3.1, 0), 0x4b515a); }
        if (n) {
            const c = n > 0 ? WOOD : GOLD, r = n > 0 ? 0x6b4b30 : GOLD2, X = 5.2, Y = Math.min(ground(X - 2, -2), ground(X + 2, -2), ground(X - 2, 2), ground(X + 2, 2)) + 0.4, w = n > 0 ? 4.4 : 5, h = n > 0 ? 2.2 : 3.4;
            box(STONE, w + 0.5, 9, 4.1, X, Y - 9, 0); box(c, w, h, 3.6, X, Y, 0); for (let k = 0; k < 3; k++) pane(0.8, n > 0 ? 0.8 : 1.9, 3.72, X - 1.3 + k * 1.3, Y + 0.8, 0);
            if (n > 0) { for (const s of [-1, 1]) { box(r, w * 0.62, 0.16, 4.5, X + s * w * 0.27, Y + h + 0.42, 0, -s * 0.5); box(SNOW, w * 0.62, 0.22, 4.5, X + s * w * 0.27, Y + h + 0.58, 0, -s * 0.5); } box(STONE, 0.5, 1.6, 0.5, X + 1.2, Y + h + 0.3, 0.8); }
            else { box(GOLD2, w + 0.7, 0.4, 4.3, X, Y + h, 0); for (const s of [-1, 0, 1]) put(new THREE.ConeGeometry(0.5, 1.9, 4).translate(X + s * 1.9, Y + h + 1.3, 0), GOLD); }
            box(0xc9ced5, 0.16, 11, 0.16, -2.6, -1.5, 0); flag.position.set(-2.55, 8.2, 0); in3.add(flag); flagMat.color.set(n > 0 ? BLUE : GOLD); flagMat.emissive.set(n > 0 ? BLUE : GOLD);
        } else in3.remove(flag);
        const m = new THREE.Mesh(mergeGeometries(geo), mat); m.castShadow = m.receiveShadow = true; in3.add(m); parts.push(m);
        if (glass.length) { const q = new THREE.Mesh(mergeGeometries(glass), win); in3.add(q); parts.push(q); }
        sign.material.map?.dispose(); sign.material.map = label(name, n > 0 ? 'gehört dir' : n < 0 ? 'gehört Protzmann' : 'gehört noch niemandem', n > 0 ? '#7dd3fc' : n < 0 ? '#f0c85a' : '#c8ced8'); sign.material.needsUpdate = true;
    };
    g.userData = {
        noLod: true,
        /** −1 er, 0 niemand, 1 du. */
        setOwner: (n) => { if (n !== own) { own = n; build(n); } }, owner: () => own,
        setNight: (d) => { dark = d; win.emissiveIntensity = d * 1.1; flagMat.emissiveIntensity = 0.25 * (1 - d) + 0.12; sign.material.color.setScalar(1 - d * 0.35); },
        /** Fahne weht; das Schild erscheint erst, wenn man den Gipfel nicht mehr aus der Ferne sieht (wie die Ortsschilder). */
        update: (t, camera) => {
            if (own) { const p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setXYZ(i, x * 0.97, base[i * 3 + 1] - x * 0.05, Math.sin(x * 1.7 - t * 5.2) * 0.12 * x + Math.sin(x * 0.8 - t * 3.1) * 0.08 * x); } p.needsUpdate = true; if (dark < 0.9 && Math.floor(t * 20) % 3 === 0) cloth.computeVertexNormals(); }
            if (camera) { const d = camera.position.distanceTo(g.position); sign.visible = d < 190; sign.material.opacity = Math.max(0, Math.min(1, (190 - d) / 30)); }
        }
    };
    g.userData.setOwner(0); return g;
}
