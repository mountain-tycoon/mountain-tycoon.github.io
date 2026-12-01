// Cockpits für die Ich-Sicht in selbst gefahrenen Fahrzeugen.
// Das Fahrzeugmodell ist von außen gebaut; von innen sähe man nur Rückseiten und Lücken. Für die Ich-Sicht wird es
// deshalb ausgeblendet und durch ein eigenes Cockpit ersetzt, das der Kamera folgt: Armaturen mit gezeichneten
// Skalen, Bildschirme, Schalter, Holme, Lenker bzw. Lenkrad, Haube. Alles liegt jenseits der Nahebene der Kamera
// (0,5) – das Cockpit ist entsprechend etwas größer gebaut, als es in echt wäre; im Bild fällt das nicht auf.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

/** Zeichenfläche als Textur: `draw(ctx, w, h)` malt, `redraw()` malt neu. */
const canvasTex = (w, h, draw) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    const redraw = (...a) => { ctx.clearRect(0, 0, w, h); draw(ctx, w, h, ...a); tex.needsUpdate = true; };
    redraw();
    return { tex, redraw };
};

/** Zifferblatt: Skala von `a0` bis `a1` (Grad, 0 = oben, im Uhrzeigersinn), Zahlen, roter Bereich, Beschriftung. */
const dialTex = (label, max, step, redFrom = null, unit = '') => canvasTex(128, 128, (c, w) => {
    const R = w / 2;
    c.fillStyle = '#0b0e11'; c.beginPath(); c.arc(R, R, R, 0, 7); c.fill();
    c.strokeStyle = '#3a424c'; c.lineWidth = 4; c.beginPath(); c.arc(R, R, R - 2, 0, 7); c.stroke();
    const A0 = -225, A1 = 45, n = Math.round(max / step);
    for (let i = 0; i <= n * 2; i++) {
        const f = i / (n * 2), a = (A0 + (A1 - A0) * f) * Math.PI / 180, big = i % 2 === 0;
        const red = redFrom != null && f * max >= redFrom;
        c.strokeStyle = red ? '#ff5340' : '#e9eef4'; c.lineWidth = big ? 3 : 1.5;
        c.beginPath(); c.moveTo(R + Math.cos(a) * (R - 8), R + Math.sin(a) * (R - 8));
        c.lineTo(R + Math.cos(a) * (R - (big ? 20 : 14)), R + Math.sin(a) * (R - (big ? 20 : 14))); c.stroke();
        if (big) {
            c.fillStyle = red ? '#ff7a6a' : '#cfd7df'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(String(Math.round(f * max)), R + Math.cos(a) * (R - 32), R + Math.sin(a) * (R - 32));
        }
    }
    c.fillStyle = '#8fa0b0'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
    c.fillText(label, R, R + 26); if (unit) c.fillText(unit, R, R + 40);
}).tex;

export function makeCockpit() {
    const group = new THREE.Group();
    group.visible = false;
    const M = {
        dark: std(0x22262c, { emissive: 0x0a0c0f }),
        mid: std(0x3a4048, { emissive: 0x101216 }),
        soft: std(0x2d3138, { emissive: 0x0c0e11, roughness: 0.95 }),
        frame: std(0x15181c, { emissive: 0x060708, roughness: 0.6 }),
        chrome: std(0xc9d0d8, { emissive: 0x30343a, roughness: 0.3, metalness: 0.6 }),
        needle: std(0xffffff, { emissive: 0xff5a36, emissiveIntensity: 0.9 }),
        red: std(0xd23a2e, { emissive: 0x7a1408, emissiveIntensity: 0.8 }),
        green: std(0x2fbf5a, { emissive: 0x0f7a2c, emissiveIntensity: 0.9 }),
        amber: std(0xf2a51c, { emissive: 0x8a5a06, emissiveIntensity: 0.9 }),
        off: std(0x2a2e33, { emissive: 0x08090a }),
        lamp: std(0xfff6dc, { emissive: 0xffe9a8, emissiveIntensity: 1.0 }),
        glove: std(0x1b1d21, { emissive: 0x08090a, roughness: 0.9 }),
        sleeve: std(0xc23a2e, { emissive: 0x2a0b08, roughness: 0.9 }),
        paint: std(0xc8372d, { emissive: 0x2a0a08, roughness: 0.45, metalness: 0.2 }),
        steel: std(0x8a929b, { emissive: 0x1c1f23, roughness: 0.5, metalness: 0.4 }),
        mirror: std(0x9fb6c8, { emissive: 0x3a4a58, roughness: 0.15, metalness: 0.7 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x9fc4dc, transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
        sky: std(0x4a8fd0, { emissive: 0x1c4a78 }),
        earth: std(0x7a5232, { emissive: 0x2a1a0c }),
        rotor: new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    };
    const texMats = [];
    const lit = (tex) => { const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); texMats.push(m); return m; };
    const kinds = {};
    const part = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
        m.frustumCulled = false;
        parent.add(m);
        return m;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const cyl = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
    const needles = { heli: [], sled: [], car: [], cat: [] };
    /** Rundinstrument mit gezeichneter Skala; liefert den Zeiger (rotation.z: 2,36 = Anfang, −2,36 = Ende). */
    const dial = (parent, kind, tex, x, y, z, r, tilt, ry = 0) => {
        const g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.set(tilt, ry, 0);
        part(g, new THREE.CircleGeometry(r, 24), lit(tex), 0, 0, 0);
        part(g, new THREE.TorusGeometry(r * 1.04, r * 0.07, 6, 24), M.chrome, 0, 0, 0.002);
        const n = part(g, box(r * 0.07, r * 0.82, 0.004), M.needle, 0, 0, 0.005);
        n.geometry.translate(0, r * 0.34, 0);
        part(g, new THREE.CircleGeometry(r * 0.1, 10), M.frame, 0, 0, 0.008);
        parent.add(g);
        needles[kind].push(n);
        return n;
    };
    /** Reihe Kippschalter auf einer Leiste. */
    const switches = (parent, x, y, z, n, gap, tilt, mats = []) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = tilt; parent.add(g);
        part(g, box(n * gap + 0.04, 0.07, 0.012), M.frame, 0, 0, 0);
        for (let i = 0; i < n; i++) {
            const sx = (i - (n - 1) / 2) * gap;
            part(g, cyl(0.007, 0.035, 6), M.chrome, sx, 0.008, 0.02, Math.PI / 2 - (i % 3 === 0 ? 0.5 : -0.5));
            part(g, new THREE.CircleGeometry(0.008, 8), mats[i] || (i % 4 === 1 ? M.green : M.off), sx, -0.022, 0.008);
        }
        return g;
    };
    const vent = (parent, x, y, z, w, h, tilt) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = tilt; parent.add(g);
        part(g, box(w, h, 0.012), M.frame, 0, 0, 0);
        for (let i = 0; i < 4; i++) part(g, box(w * 0.9, h * 0.08, 0.02), M.mid, 0, (i - 1.5) * h * 0.2, 0.006, 0.4);
    };
    const hand = (parent, x, y, z, ry = 0) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
        part(g, box(0.1, 0.075, 0.12), M.glove, 0, 0, 0);
        part(g, box(0.03, 0.05, 0.07), M.glove, 0.06, -0.005, -0.02);                 // Daumen
        for (let i = 0; i < 4; i++) part(g, box(0.02, 0.03, 0.05), M.glove, -0.036 + i * 0.024, -0.03, -0.05, 0.6);
        return g;
    };

    // ===== HELI =====
    {
        const g = kinds.heli = new THREE.Group();
        const T = -0.3;
        // Instrumentenpilz mit Blendschutz und Mittelkonsole
        part(g, box(1.25, 0.46, 0.3), M.dark, 0, -0.56, -1.05, T);
        part(g, box(1.36, 0.05, 0.5), M.soft, 0, -0.32, -1.1, -0.12);
        part(g, box(1.36, 0.03, 0.03), M.frame, 0, -0.345, -0.86);
        part(g, box(0.36, 0.62, 0.62), M.mid, 0, -0.97, -0.9);
        const P = (y) => -0.9 + (y + 0.5) * 0.3;                // Tiefe der schrägen Tafel
        dial(g, 'heli', dialTex('SPEED', 160, 20, 130, 'km/h'), -0.47, -0.47, P(-0.47), 0.085, T);
        dial(g, 'heli', dialTex('HÖHE', 100, 10, null, 'x10 m'), -0.27, -0.47, P(-0.47), 0.085, T);
        dial(g, 'heli', dialTex('ROTOR', 110, 10, 100, '%'), 0.27, -0.47, P(-0.47), 0.085, T);
        dial(g, 'heli', dialTex('TORQUE', 100, 20, 90, '%'), 0.47, -0.47, P(-0.47), 0.085, T);
        dial(g, 'heli', dialTex('VARIO', 10, 2), -0.4, -0.67, P(-0.67), 0.07, T);
        dial(g, 'heli', dialTex('FUEL', 100, 25), 0.4, -0.67, P(-0.67), 0.07, T);
        // künstlicher Horizont in der Mitte
        const hz = new THREE.Group(); hz.position.set(0, -0.47, P(-0.47)); hz.rotation.x = T; g.add(hz);
        const ball = new THREE.Group(); hz.add(ball);
        part(ball, new THREE.CircleGeometry(0.1, 24, 0, Math.PI), M.sky, 0, 0, 0);
        part(ball, new THREE.CircleGeometry(0.1, 24, Math.PI, Math.PI), M.earth, 0, 0, 0);
        for (const yy of [-0.04, 0.04]) part(ball, box(0.05, 0.004, 0.002), M.needle, 0, yy, 0.002);
        part(hz, new THREE.TorusGeometry(0.105, 0.008, 6, 24), M.chrome, 0, 0, 0.003);
        part(hz, box(0.12, 0.008, 0.004), M.amber, 0, 0, 0.005);
        g.userData.ball = ball;
        // Navigationsbildschirm, Funkgeräte mit Drehknöpfen, Warnleuchten
        const nav = canvasTex(256, 160, (c, w, h) => {
            c.fillStyle = '#06141b'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#1d5f73'; c.lineWidth = 1;
            for (let i = 1; i < 6; i++) { c.beginPath(); c.arc(w / 2, h * 0.85, i * 26, Math.PI, 0); c.stroke(); }
            c.strokeStyle = '#38d6f2'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, h * 0.85); c.lineTo(w / 2 + 30, 40); c.lineTo(w / 2 - 20, 14); c.stroke();
            c.fillStyle = '#e8f6fa'; c.beginPath(); c.moveTo(w / 2, h * 0.85 - 10); c.lineTo(w / 2 - 6, h * 0.85 + 6); c.lineTo(w / 2 + 6, h * 0.85 + 6); c.fill();
            c.fillStyle = '#7fe3f5'; c.font = 'bold 13px sans-serif'; c.fillText('NAV  GPS', 8, 16); c.fillText('REGA 1', w - 62, 16);
        });
        part(g, new THREE.PlaneGeometry(0.34, 0.2), lit(nav.tex), 0, -0.68, P(-0.68) + 0.004, T);
        part(g, box(0.37, 0.23, 0.012), M.frame, 0, -0.68, P(-0.68) - 0.004, T);
        for (let r = 0; r < 2; r++) {
            part(g, box(0.3, 0.07, 0.012), M.frame, 0, -0.78 - r * 0.09, -0.59, -0.9);
            for (const sx of [-0.11, 0.11]) part(g, cyl(0.018, 0.03, 10), M.chrome, sx, -0.775 - r * 0.09, -0.575, Math.PI / 2 - 0.9);
            part(g, box(0.1, 0.03, 0.004), M.amber, 0, -0.775 - r * 0.09, -0.583, -0.9);
        }
        const warn = [M.red, M.amber, M.off, M.green, M.off, M.amber];
        for (let i = 0; i < 6; i++) part(g, box(0.05, 0.025, 0.006), warn[i], -0.15 + i * 0.06, -0.365, P(-0.365) + 0.01, T);
        // Kanzel: Mittelholm, Seitenholme, Dachträger, Türrahmen, Fußfenster
        part(g, box(0.045, 1.5, 0.045), M.frame, 0, 0.42, -1.45, 0.25);
        for (const sx of [-1, 1]) {
            part(g, box(0.07, 1.9, 0.07), M.frame, sx * 1.28, 0.1, -1.2, 0.2, 0, -sx * 0.16);
            part(g, box(0.05, 0.05, 1.2), M.frame, sx * 1.16, 0.92, -0.8);
            part(g, box(0.05, 0.05, 1.3), M.frame, sx * 1.42, -0.45, -0.75);          // Türbrüstung
            part(g, box(0.02, 0.5, 1.1), M.soft, sx * 1.44, -0.72, -0.75);
            part(g, box(0.6, 0.5, 0.02), M.glass, sx * 0.62, -1.0, -1.5, -0.9);
            part(g, box(0.035, 0.035, 0.62), M.frame, sx * 0.3, -0.98, -1.5, -0.9 + Math.PI / 2);
        }
        part(g, box(2.4, 0.07, 0.07), M.frame, 0, 0.98, -1.25);
        // Deckenkonsole mit Schalterreihen, Kompass am Mittelholm
        part(g, box(0.56, 0.05, 0.74), M.mid, 0, 0.93, -0.95);
        switches(g, 0, 0.9, -1.12, 8, 0.06, 1.2);
        switches(g, 0, 0.9, -0.92, 8, 0.06, 1.2, [M.red, M.off, M.green, M.green]);
        part(g, cyl(0.045, 0.05, 12), M.frame, 0, 0.62, -1.38, 0.2);
        part(g, cyl(0.04, 0.052, 12), M.lamp, 0, 0.62, -1.375, 0.2);
        // Steuerknüppel (zyklisch), Kollektivhebel links, Pedale
        const stick = new THREE.Group(); stick.position.set(0.34, -1.0, -0.72); g.add(stick);
        part(stick, cyl(0.016, 0.5, 8), M.frame, 0, 0.25, 0);
        part(stick, box(0.05, 0.14, 0.055), M.dark, 0, 0.55, 0, -0.2);
        part(stick, box(0.015, 0.015, 0.02), M.red, 0, 0.62, 0.02);
        hand(stick, 0, 0.53, 0.03);
        g.userData.stick = stick;
        const coll = new THREE.Group(); coll.position.set(-0.62, -1.02, -0.6); g.add(coll);
        part(coll, cyl(0.02, 0.55, 8), M.frame, 0, 0.12, -0.24, 1.25);
        part(coll, cyl(0.03, 0.14, 10), M.dark, 0, 0.2, -0.5, 1.25);
        g.userData.coll = coll;
        for (const sx of [-0.2, 0.2]) part(g, box(0.1, 0.02, 0.07), M.steel, sx + 0.34, -1.05, -1.22, -0.5);
        // Rotorkreis über der Kanzel
        const rot = new THREE.Group(); rot.position.set(0, 1.25, -0.6); g.add(rot);
        part(rot, new THREE.CircleGeometry(5.5, 28), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, Math.PI / 2);
        for (let k = 0; k < 3; k++) part(rot, box(11, 0.01, 0.34), M.rotor, 0, 0, 0, 0, k * Math.PI / 3, 0);
        g.userData.rot = rot;
        group.add(g);
    }

    // ===== SKIDOO =====
    {
        const g = kinds.sled = new THREE.Group();
        // Haube mit Lufteinlässen, Scheinwerferbuckel, vorn die Skispitzen
        part(g, box(0.82, 0.2, 0.9), M.paint, 0, -0.78, -1.75, 0.16);
        part(g, box(0.6, 0.14, 0.55), M.paint, 0, -0.85, -2.32, 0.3);
        for (const sx of [-1, 1]) {
            part(g, box(0.16, 0.012, 0.4), M.frame, sx * 0.22, -0.662, -1.72, 0.16);
            for (let i = 0; i < 4; i++) part(g, box(0.14, 0.014, 0.02), M.mid, sx * 0.22, -0.655 - i * 0.012, -1.6 - i * 0.08, 0.16);
            part(g, box(0.12, 0.03, 0.9), M.frame, sx * 0.62, -1.18, -2.5);                 // Ski
            part(g, box(0.12, 0.03, 0.25), M.frame, sx * 0.62, -1.11, -3.05, -0.55);          // Skispitze
            part(g, cyl(0.02, 0.5, 6), M.steel, sx * 0.5, -1.0, -2.2, 0, 0, sx * 0.5);        // Federbein
        }
        part(g, box(0.3, 0.08, 0.05), M.lamp, 0, -0.84, -2.6, 0.3);
        // Konsole mit Tacho und Drehzahl, Kontrollleuchten, Windschild mit Rahmen
        part(g, box(0.64, 0.3, 0.3), M.dark, 0, -0.62, -1.2, -0.5);
        dial(g, 'sled', dialTex('km/h', 140, 20, 110), -0.14, -0.5, -1.1, 0.1, -0.5);
        dial(g, 'sled', dialTex('RPM', 9, 1, 8, 'x1000'), 0.13, -0.5, -1.1, 0.085, -0.5);
        for (let i = 0; i < 4; i++) part(g, box(0.03, 0.02, 0.005), [M.green, M.amber, M.off, M.red][i], -0.045 + i * 0.03 * 1.4 - 0.02, -0.71, -1.07, -0.5);
        part(g, box(0.76, 0.42, 0.01), M.glass, 0, -0.39, -1.37, -0.55);
        part(g, box(0.8, 0.03, 0.03), M.frame, 0, -0.585, -1.27);
        for (const sx of [-1, 1]) part(g, box(0.025, 0.44, 0.025), M.frame, sx * 0.39, -0.39, -1.37, -0.55);
        // Lenker mit Griffen, Handschützern, Spiegeln, Daumengas, Bremshebel, Handschuhen und Ärmeln – dreht mit
        const bar = new THREE.Group(); bar.position.set(0, -0.6, -0.95); g.add(bar);
        part(bar, cyl(0.03, 0.34, 8), M.frame, 0, -0.14, 0.03, 0.3);
        part(bar, cyl(0.022, 1.0, 8), M.chrome, 0, 0.03, 0, 0, 0, Math.PI / 2);
        part(bar, box(0.22, 0.08, 0.07), M.soft, 0, 0.03, 0);
        for (const sx of [-1, 1]) {
            part(bar, cyl(0.032, 0.2, 8), M.dark, sx * 0.43, 0.03, 0, 0, 0, Math.PI / 2);
            part(bar, box(0.2, 0.13, 0.03), M.frame, sx * 0.44, 0.05, -0.09, 0, -sx * 0.25);   // Handschutz
            part(bar, cyl(0.008, 0.2, 6), M.steel, sx * 0.3, 0.14, -0.02, 0, 0, sx * 0.3);     // Spiegelarm
            part(bar, box(0.13, 0.08, 0.012), M.mirror, sx * 0.34, 0.26, -0.02, 0.1, sx * 0.2);
            part(bar, box(0.03, 0.02, 0.13), M.steel, sx * 0.38, 0.06, -0.06, 0, sx * 0.15);   // Brems-/Gashebel
            hand(bar, sx * 0.43, 0.045, 0.02);
            const arm = part(bar, cyl(0.062, 0.7, 8), M.sleeve, sx * 0.48, -0.1, 0.36, 1.25, 0, 0);
            arm.rotation.set(1.25, 0, sx * 0.1);
        }
        part(bar, box(0.05, 0.03, 0.03), M.red, 0.3, 0.06, 0.03);                              // Notaus
        g.userData.bar = bar;
        group.add(g);
    }

    // ===== AUTO =====
    {
        const g = kinds.car = new THREE.Group();
        const X = 0.42;                                    // Wagenmitte liegt rechts vom Fahrer
        part(g, box(2.6, 0.36, 0.56), M.dark, X, -0.71, -1.15);
        part(g, box(2.6, 0.05, 0.64), M.soft, X, -0.52, -1.2, -0.06);
        part(g, box(2.6, 0.02, 0.02), M.chrome, X, -0.6, -0.865);
        part(g, box(0.66, 0.17, 0.22), M.frame, 0, -0.46, -1.0, -0.2);                    // Hutze über den Instrumenten
        dial(g, 'car', dialTex('km/h', 220, 20), -0.15, -0.53, -0.89, 0.095, -0.15);
        dial(g, 'car', dialTex('RPM', 7, 1, 6, 'x1000'), 0.15, -0.53, -0.89, 0.095, -0.15);
        for (let i = 0; i < 3; i++) part(g, box(0.02, 0.02, 0.004), [M.green, M.off, M.amber][i], -0.025 + i * 0.025, -0.52, -0.885, -0.15);
        // Mittelkonsole: Navi mit Karte, Lüftung, Drehregler, Schalthebel
        const map = canvasTex(256, 160, (c, w, h) => {
            c.fillStyle = '#e9efe6'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 9; c.beginPath(); c.moveTo(-5, 120); c.bezierCurveTo(80, 100, 120, 60, 260, 40); c.stroke();
            c.strokeStyle = '#f4c542'; c.lineWidth = 5; c.beginPath(); c.moveTo(-5, 120); c.bezierCurveTo(80, 100, 120, 60, 260, 40); c.stroke();
            c.strokeStyle = '#c9d3c4'; c.lineWidth = 4; c.beginPath(); c.moveTo(60, 0); c.lineTo(100, 160); c.moveTo(180, 0); c.lineTo(150, 160); c.stroke();
            c.fillStyle = '#2f6fe0'; c.beginPath(); c.moveTo(118, 70); c.lineTo(108, 92); c.lineTo(128, 92); c.fill();
            c.fillStyle = '#1b2530'; c.fillRect(0, 0, w, 22); c.fillStyle = '#e8eef6'; c.font = 'bold 13px sans-serif'; c.fillText('Skigebiet  ·  2,4 km', 8, 16);
        });
        part(g, new THREE.PlaneGeometry(0.4, 0.25), lit(map.tex), X + 0.05, -0.55, -0.862, -0.1);
        part(g, box(0.44, 0.29, 0.02), M.frame, X + 0.05, -0.55, -0.875, -0.1);
        vent(g, X - 0.3, -0.56, -0.865, 0.16, 0.1, -0.05); vent(g, X + 0.42, -0.56, -0.865, 0.16, 0.1, -0.05);
        vent(g, X + 1.15, -0.56, -0.865, 0.2, 0.1, -0.05); vent(g, -0.62, -0.56, -0.865, 0.2, 0.1, -0.05);
        for (let i = 0; i < 3; i++) part(g, cyl(0.028, 0.03, 12), M.chrome, X - 0.08 + i * 0.13, -0.76, -0.86, Math.PI / 2);
        part(g, box(0.3, 0.3, 0.6), M.mid, X + 0.05, -1.02, -0.62);
        part(g, cyl(0.014, 0.2, 6), M.chrome, X + 0.05, -0.82, -0.66, 0.2);
        part(g, new THREE.SphereGeometry(0.04, 10, 8), M.frame, X + 0.05, -0.72, -0.64);
        part(g, box(0.5, 0.22, 0.02), M.soft, X + 0.75, -0.72, -0.868);                    // Handschuhfach
        part(g, box(0.1, 0.015, 0.01), M.chrome, X + 0.75, -0.65, -0.855);
        // Motorhaube, Wischer, Holme, Dachkante, Sonnenblenden, Innen- und Außenspiegel, Türbrüstung
        part(g, box(1.95, 0.06, 1.5), M.paint, X, -0.6, -2.3, 0.05);
        for (const wx of [-0.25, 0.85]) part(g, box(0.62, 0.015, 0.02), M.frame, wx, -0.47, -1.5, 0, 0, 0.08);
        part(g, box(0.09, 1.5, 0.09), M.frame, -0.82, 0.12, -1.3, 0.45, 0, 0.1);
        part(g, box(0.09, 1.5, 0.09), M.frame, X * 2 + 0.82, 0.12, -1.3, 0.45, 0, -0.1);
        part(g, box(2.9, 0.1, 0.3), M.frame, X, 0.74, -0.95);
        part(g, box(0.5, 0.16, 0.02), M.soft, 0, 0.62, -0.92, 0.3); part(g, box(0.5, 0.16, 0.02), M.soft, X * 2, 0.62, -0.92, 0.3);
        part(g, box(0.28, 0.1, 0.03), M.mirror, X, 0.54, -1.0); part(g, box(0.3, 0.12, 0.02), M.frame, X, 0.54, -1.01);
        part(g, box(0.02, 0.14, 0.02), M.frame, X, 0.65, -1.0);
        part(g, box(0.2, 0.13, 0.03), M.mirror, -1.0, -0.3, -1.25, 0, 0.4); part(g, box(0.22, 0.15, 0.06), M.paint, -1.01, -0.3, -1.28, 0, 0.4);
        part(g, box(0.06, 0.3, 1.2), M.soft, -0.92, -0.6, -0.7);
        // Lenkrad mit Händen
        const col = new THREE.Group(); col.position.set(0, -0.6, -0.78); col.rotation.x = -0.42; g.add(col);
        const wheel = new THREE.Group(); col.add(wheel);
        part(wheel, new THREE.TorusGeometry(0.23, 0.026, 8, 28), M.frame, 0, 0, 0);
        part(wheel, box(0.44, 0.05, 0.03), M.dark, 0, 0, 0);
        part(wheel, box(0.05, 0.22, 0.03), M.dark, 0, -0.11, 0);
        part(wheel, cyl(0.065, 0.04, 14), M.mid, 0, 0, 0.01, Math.PI / 2);
        part(wheel, new THREE.CircleGeometry(0.03, 10), M.chrome, 0, 0, 0.032);
        hand(wheel, -0.21, 0.08, 0.02, 0.3).rotation.x = 1.2; hand(wheel, 0.21, 0.08, 0.02, -0.3).rotation.x = 1.2;
        part(col, cyl(0.035, 0.3, 8), M.frame, 0, 0, -0.16, Math.PI / 2);
        for (const sx of [-1, 1]) part(col, box(0.16, 0.02, 0.03), M.dark, sx * 0.14, -0.02, -0.08, 0, 0, sx * 0.2);   // Lenkstockhebel
        g.userData.wheel = wheel;
        group.add(g);
    }

    // ===== PISTENRAUPE =====
    {
        const g = kinds.cat = new THREE.Group();
        part(g, box(2.4, 0.32, 0.5), M.dark, 0, -0.79, -1.1);
        part(g, box(2.4, 0.05, 0.58), M.soft, 0, -0.62, -1.14, -0.05);
        part(g, box(2.4, 0.02, 0.02), M.amber, 0, -0.7, -0.845);
        // Hauptbildschirm rechts: zeigt, was Schild, Fräse und Licht gerade tun
        const scr = canvasTex(320, 220, (c, w, h, s = { blade: true, tiller: true, lights: false, load: 0 }) => {
            c.fillStyle = '#071318'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#123540'; c.fillRect(0, 0, w, 28);
            c.fillStyle = '#9fe6f5'; c.font = 'bold 15px sans-serif'; c.fillText('PISTENBULLY · ARBEITSGERÄTE', 10, 19);
            const row = (y, name, on, txtOn, txtOff) => {
                c.fillStyle = on ? '#1f8f4c' : '#3a2a12'; c.fillRect(10, y, w - 20, 44);
                c.fillStyle = '#e8eef6'; c.font = 'bold 18px sans-serif'; c.fillText(name, 20, y + 28);
                c.fillStyle = on ? '#baf7cf' : '#f2c56a'; c.textAlign = 'right'; c.fillText(on ? txtOn : txtOff, w - 20, y + 28); c.textAlign = 'left';
            };
            row(36, 'SCHILD', s.blade, 'UNTEN', 'OBEN'); row(86, 'FRÄSE', s.tiller, 'LÄUFT', 'AUS'); row(136, 'LICHT', s.lights, 'AN', 'AUS');
            c.fillStyle = '#12303a'; c.fillRect(10, 190, w - 20, 18); c.fillStyle = '#38d6f2'; c.fillRect(10, 190, (w - 20) * Math.max(0, Math.min(1, s.load)), 18);
            c.fillStyle = '#e8eef6'; c.font = 'bold 12px sans-serif'; c.fillText('SCHNEE IM SCHILD', 16, 203);
        });
        g.userData.scr = scr;
        part(g, new THREE.PlaneGeometry(0.54, 0.37), lit(scr.tex), 0.66, -0.47, -0.985, -0.2, -0.25);
        part(g, box(0.6, 0.43, 0.05), M.frame, 0.66, -0.47, -1.02, -0.2, -0.25);
        // Instrumente links: Tempo, Drehzahl, Hydraulik, Diesel – dazu Kontrollleuchten und Lüftung
        dial(g, 'cat', dialTex('km/h', 25, 5), -0.62, -0.5, -0.9, 0.09, -0.2, 0.2);
        dial(g, 'cat', dialTex('RPM', 3, 1, 2.5, 'x1000'), -0.41, -0.5, -0.92, 0.09, -0.2, 0.1);
        dial(g, 'cat', dialTex('HYDR', 400, 100, 350, 'bar'), -0.56, -0.68, -0.86, 0.06, -0.2, 0.2);
        dial(g, 'cat', dialTex('DIESEL', 100, 25), -0.42, -0.68, -0.87, 0.06, -0.2, 0.1);
        part(g, box(0.5, 0.42, 0.04), M.frame, -0.51, -0.57, -0.95, -0.2, 0.15);
        const L = g.userData.lamps = [];
        for (let i = 0; i < 3; i++) L.push(part(g, box(0.05, 0.03, 0.006), M.off, -0.08 + i * 0.07, -0.66, -0.846));
        vent(g, 0.2, -0.75, -0.845, 0.2, 0.09, 0); vent(g, -1.0, -0.75, -0.845, 0.2, 0.09, 0); vent(g, 1.05, -0.75, -0.845, 0.2, 0.09, 0);
        // Holme der Panoramascheibe, Dachkonsole mit Schaltern und Funk, Arbeitsscheinwerfer, zwei Wischer, Spiegel
        for (const sx of [-1, 1]) {
            part(g, box(0.1, 1.8, 0.1), M.paint, sx * 1.42, 0.12, -1.35, 0.3, 0, -sx * 0.1);
            part(g, box(0.02, 0.85, 0.02), M.frame, sx * 0.45, -0.12, -1.5, 0.3, 0, sx * 0.5);
            part(g, cyl(0.012, 0.5, 6), M.steel, sx * 1.75, 0.0, -1.5, 0, 0, sx * 1.3);
            part(g, box(0.22, 0.34, 0.03), M.mirror, sx * 2.0, 0.02, -1.5, 0, -sx * 0.5);
            part(g, box(0.24, 0.36, 0.04), M.frame, sx * 2.01, 0.02, -1.52, 0, -sx * 0.5);
            part(g, box(0.06, 0.4, 1.2), M.soft, sx * 1.52, -0.75, -0.75);
        }
        part(g, box(3.1, 0.12, 0.3), M.paint, 0, 0.86, -1.1);
        part(g, box(1.5, 0.1, 0.4), M.mid, 0, 0.78, -0.9);
        switches(g, -0.35, 0.74, -0.76, 7, 0.07, 1.0); switches(g, 0.35, 0.74, -0.76, 7, 0.07, 1.0, [M.amber, M.off, M.green]);
        part(g, box(0.24, 0.07, 0.02), M.frame, 0, 0.74, -0.74, 1.0); part(g, box(0.16, 0.03, 0.004), M.amber, 0, 0.745, -0.728, 1.0);
        part(g, box(0.06, 0.12, 0.04), M.frame, 0.9, 0.62, -0.85);                         // Funkhörer
        const wl = g.userData.work = [];
        for (const x of [-0.9, -0.3, 0.3, 0.9]) wl.push(part(g, box(0.2, 0.08, 0.06), M.off, x, 0.78, -1.32));
        // Lenkrad und Sitzkonsole rechts mit Joystick fürs Schild, Drehregler für die Fräse, Tasten
        const col = new THREE.Group(); col.position.set(-0.05, -0.68, -0.8); col.rotation.x = -0.5; g.add(col);
        const wheel = new THREE.Group(); col.add(wheel);
        part(wheel, new THREE.TorusGeometry(0.2, 0.024, 8, 24), M.frame, 0, 0, 0);
        part(wheel, box(0.38, 0.04, 0.03), M.dark, 0, 0, 0);
        part(wheel, cyl(0.05, 0.04, 12), M.mid, 0, 0, 0.01, Math.PI / 2);
        hand(wheel, -0.19, 0.06, 0.02, 0.3).rotation.x = 1.2;
        g.userData.wheel = wheel;
        part(g, box(0.34, 0.16, 0.6), M.mid, 0.62, -0.86, -0.66);
        part(g, box(0.34, 0.03, 0.6), M.soft, 0.62, -0.77, -0.66);
        const joy = new THREE.Group(); joy.position.set(0.56, -0.76, -0.76); g.add(joy);
        part(joy, cyl(0.016, 0.2, 8), M.frame, 0, 0.1, 0);
        part(joy, box(0.06, 0.1, 0.06), M.dark, 0, 0.23, 0);
        part(joy, box(0.02, 0.02, 0.012), M.amber, 0, 0.25, 0.034);
        hand(joy, 0, 0.21, 0.04);
        g.userData.joy = joy;
        const knob = part(g, cyl(0.035, 0.03, 12), M.chrome, 0.72, -0.74, -0.6); g.userData.knob = knob;
        part(g, box(0.012, 0.012, 0.035), M.red, 0.72, -0.722, -0.615);
        const btn = g.userData.btn = [];
        for (let i = 0; i < 3; i++) btn.push(part(g, box(0.045, 0.012, 0.045), M.off, 0.69 + (i - 1) * 0.06, -0.752, -0.48));
        // Schild vor dem Bug: Mittelteil, Seitenflügel, Schubarme und Hydraulikzylinder – hebt und senkt sich
        const blade = new THREE.Group(); blade.position.set(0, -0.98, -3.3); g.add(blade);
        part(blade, box(3.4, 0.5, 0.1), M.steel, 0, -0.2, 0, -0.2);
        part(blade, box(3.4, 0.08, 0.14), M.paint, 0, 0.06, 0.03);
        for (const sx of [-1, 1]) {
            part(blade, box(0.7, 0.5, 0.1), M.steel, sx * 1.95, -0.2, 0.15, -0.2, sx * 0.5);
            part(blade, box(0.7, 0.08, 0.14), M.paint, sx * 1.95, 0.06, 0.18, 0, sx * 0.5);
            part(blade, box(0.1, 0.1, 1.5), M.frame, sx * 0.8, -0.1, 0.75);
            part(blade, cyl(0.035, 1.1, 8), M.chrome, sx * 0.45, 0.12, 0.6, Math.PI / 2 - 0.25);
        }
        for (let i = 0; i < 9; i++) part(blade, box(0.03, 0.42, 0.03), M.frame, (i - 4) * 0.38, -0.2, 0.06, -0.2);
        g.userData.blade = blade;
        group.add(g);
    }

    // Höhe im Bild: so weit oben, dass Armaturen und Lenker zu sehen sind, der Blick nach vorn aber frei bleibt
    kinds.heli.position.y = 0.2; kinds.sled.position.set(0, 0.36, 0.12); kinds.car.position.y = 0.2; kinds.cat.position.y = 0.26;
    for (const k in kinds) kinds[k].visible = false;
    let cur = null, spin = 0, bladeS = 1, scrKey = '';
    return {
        group,
        /** Cockpit wählen ('heli' | 'sled' | 'car' | 'cat') oder mit null ausblenden. */
        set(kind) {
            if (kind === cur) return;
            cur = kind;
            for (const k in kinds) kinds[k].visible = k === kind;
            group.visible = !!kind;
        },
        /** Lackfarbe (Haube, Holme) an das Fahrzeug anpassen. */
        tint(hex) { M.paint.color.setHex(hex); M.paint.emissive.setHex(hex).multiplyScalar(0.18); },
        /**
         * An die Kamera hängen und bewegte Teile stellen: `steer` −1…1, `speed` 0…1, `power` 0…1,
         * Raupe zusätzlich `blade`/`tiller`/`lights` (an/aus) und `load` (Schildfüllung 0…1).
         */
        update(camera, dt, s) {
            if (!cur) return;
            group.position.copy(camera.position); group.quaternion.copy(camera.quaternion);
            const g = kinds[cur], U = g.userData, st = s.steer || 0, sp = Math.max(0, Math.min(1, s.speed || 0)), pw = s.power ?? sp;
            if (U.bar) U.bar.rotation.y = st * 0.45;
            if (U.wheel) U.wheel.rotation.z = st * 1.5;
            if (U.stick) U.stick.rotation.set(-0.12 - sp * 0.14, 0, st * 0.2);
            if (U.coll) U.coll.rotation.x = -0.25 * (s.climb || 0);
            if (U.ball) { U.ball.rotation.z = -(s.roll || 0); U.ball.position.y = (s.pitch || 0) * 0.05; }
            if (U.rot) { spin += dt * (14 + 22 * pw); U.rot.rotation.y = spin; }
            if (cur === 'cat') {
                const down = s.blade !== false;
                bladeS += ((down ? 1 : 0) - bladeS) * Math.min(1, dt * 2.5);
                U.blade.position.y = -0.98 + (1 - bladeS) * 0.42; U.blade.rotation.x = (1 - bladeS) * 0.22;
                U.joy.rotation.x = (bladeS - 0.5) * 0.5; U.joy.rotation.z = -st * 0.25;
                U.knob.rotation.y = s.tiller !== false ? 1.2 : -0.6;
                const on = [down, s.tiller !== false, !!s.lights];
                for (let i = 0; i < 3; i++) { U.lamps[i].material = on[i] ? (i === 2 ? M.amber : M.green) : M.off; U.btn[i].material = on[i] ? M.green : M.off; }
                for (const w of U.work) w.material = s.lights ? M.lamp : M.off;
                const key = `${down}|${on[1]}|${on[2]}|${Math.round((s.load || 0) * 20)}`;
                if (key !== scrKey) { scrKey = key; U.scr.redraw({ blade: down, tiller: on[1], lights: on[2], load: s.load || 0 }); }
            }
            // Zeiger: 0 = Skalenanfang (links unten), 1 = Skalenende
            const vals = cur === 'heli' ? [sp * 0.8, Math.min(1, (s.alt || 0) / 70), 0.55 + pw * 0.36, 0.3 + pw * 0.5, 0.5 + (s.climb || 0) * 0.4, 0.7]
                : cur === 'cat' ? [sp * 0.75, 0.3 + pw * 0.5, 0.35 + (s.tiller !== false ? 0.3 : 0) + (s.blade !== false ? 0.1 : 0), 0.65]
                : [sp * 0.7, 0.15 + pw * 0.7];
            const ns = needles[cur];
            for (let i = 0; i < ns.length; i++) {
                const want = 2.356 - Math.max(0, Math.min(1, vals[i] ?? 0.5)) * 4.712;
                ns[i].rotation.z += (want - ns[i].rotation.z) * Math.min(1, dt * 6);
            }
        },
        dispose() {
            group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
            for (const k in M) M[k].dispose();
            for (const m of texMats) { m.map?.dispose(); m.dispose(); }
            group.removeFromParent();
        },
    };
}
