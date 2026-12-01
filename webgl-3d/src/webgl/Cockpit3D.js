// Cockpits für die Ich-Sicht in selbst gefahrenen Fahrzeugen.
// Das Fahrzeugmodell ist von außen gebaut; von innen sähe man nur Rückseiten und Lücken. Für die Ich-Sicht wird es
// deshalb ausgeblendet und durch ein eigenes, kleines Cockpit ersetzt, das der Kamera folgt: Armaturen, Holme,
// Lenker bzw. Lenkrad, Haube. Alles liegt jenseits der Nahebene der Kamera (0,5) – das Cockpit ist entsprechend
// etwas größer gebaut, als es in echt wäre; im Bild fällt das nicht auf.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

export function makeCockpit() {
    const group = new THREE.Group();
    group.visible = false;
    const M = {
        dark: std(0x22262c, { emissive: 0x0a0c0f }),
        mid: std(0x3a4048, { emissive: 0x101216 }),
        frame: std(0x15181c, { emissive: 0x060708, roughness: 0.6 }),
        gauge: std(0x0c0f12, { emissive: 0x9fd8ff, emissiveIntensity: 0.35, roughness: 0.4 }),
        needle: std(0xffffff, { emissive: 0xff5a36, emissiveIntensity: 0.9 }),
        screen: std(0x0a1a22, { emissive: 0x2fb6d8, emissiveIntensity: 0.6, roughness: 0.3 }),
        glove: std(0x1b1d21, { emissive: 0x08090a, roughness: 0.9 }),
        sleeve: std(0xc23a2e, { emissive: 0x2a0b08, roughness: 0.9 }),
        paint: std(0xc8372d, { emissive: 0x2a0a08, roughness: 0.45, metalness: 0.2 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x9fc4dc, transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
        sky: std(0x4a8fd0, { emissive: 0x1c4a78 }),
        earth: std(0x7a5232, { emissive: 0x2a1a0c }),
        rotor: new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    };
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
    const dial = (parent, x, y, z, r, tilt) => {
        const g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.x = tilt;
        part(g, new THREE.CircleGeometry(r, 18), M.gauge, 0, 0, 0);
        part(g, new THREE.RingGeometry(r, r * 1.14, 18), M.frame, 0, 0, 0.001);
        const n = part(g, box(r * 0.08, r * 0.9, 0.004), M.needle, 0, 0, 0.003);
        n.geometry.translate(0, r * 0.38, 0);
        parent.add(g);
        return n;
    };
    const needles = { heli: [], sled: [], car: [], cat: [] };

    // ===== HELI =====
    {
        const g = kinds.heli = new THREE.Group();
        // Instrumentenpilz mit Blendschutz
        part(g, box(1.15, 0.42, 0.3), M.dark, 0, -0.56, -1.05, -0.3);
        part(g, box(1.25, 0.05, 0.46), M.frame, 0, -0.34, -1.08, -0.12);
        part(g, box(0.34, 0.6, 0.6), M.mid, 0, -0.95, -0.9);
        const T = -0.3;
        for (const [x, y] of [[-0.42, -0.5], [-0.22, -0.5], [0.22, -0.5], [0.42, -0.5], [-0.32, -0.66], [0.32, -0.66]]) {
            needles.heli.push(dial(g, x, y, -0.9 + (y + 0.5) * 0.3, 0.075, T));
        }
        // künstlicher Horizont in der Mitte
        const hz = new THREE.Group(); hz.position.set(0, -0.5, -0.9); hz.rotation.x = T; g.add(hz);
        const ball = new THREE.Group(); hz.add(ball);
        part(ball, new THREE.CircleGeometry(0.095, 20, 0, Math.PI), M.sky, 0, 0, 0);
        part(ball, new THREE.CircleGeometry(0.095, 20, Math.PI, Math.PI), M.earth, 0, 0, 0);
        part(hz, new THREE.RingGeometry(0.095, 0.112, 20), M.frame, 0, 0, 0.002);
        part(hz, box(0.1, 0.008, 0.004), M.needle, 0, 0, 0.004);
        g.userData.ball = ball;
        part(g, box(0.3, 0.2, 0.01), M.screen, 0, -0.69, -0.84, T);
        // Kanzel: Mittelholm, Seitenholme, Dachträger, Deckenkonsole
        part(g, box(0.045, 1.5, 0.045), M.frame, 0, 0.42, -1.45, 0.25);
        for (const sx of [-1, 1]) {
            part(g, box(0.07, 1.9, 0.07), M.frame, sx * 1.28, 0.1, -1.2, 0.2, 0, -sx * 0.16);
            part(g, box(0.05, 0.05, 1.2), M.frame, sx * 1.16, 0.92, -0.8);
            part(g, box(0.6, 0.5, 0.02), M.glass, sx * 0.62, -1.0, -1.5, -0.9);      // Fußfenster
        }
        part(g, box(2.4, 0.07, 0.07), M.frame, 0, 0.98, -1.25);
        part(g, box(0.5, 0.05, 0.7), M.mid, 0, 0.93, -0.95);
        // Steuerknüppel
        const stick = new THREE.Group(); stick.position.set(0.34, -1.0, -0.72); g.add(stick);
        part(stick, cyl(0.016, 0.5, 8), M.frame, 0, 0.25, 0);
        part(stick, box(0.05, 0.13, 0.05), M.dark, 0, 0.54, 0);
        g.userData.stick = stick;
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
        // Haube, nach vorn abfallend, mit Lufteinlass und Scheinwerferbuckel
        part(g, box(0.78, 0.2, 0.9), M.paint, 0, -0.78, -1.75, 0.16);
        part(g, box(0.56, 0.14, 0.5), M.paint, 0, -0.84, -2.3, 0.3);
        part(g, box(0.4, 0.03, 0.34), M.frame, 0, -0.665, -1.72, 0.16);
        // Konsole mit Tacho, Windschild
        part(g, box(0.6, 0.2, 0.3), M.dark, 0, -0.68, -1.2, -0.5);
        needles.sled.push(dial(g, -0.12, -0.6, -1.14, 0.085, -0.5));
        needles.sled.push(dial(g, 0.12, -0.6, -1.14, 0.065, -0.5));
        part(g, box(0.72, 0.36, 0.01), M.glass, 0, -0.42, -1.36, -0.55);
        part(g, box(0.76, 0.03, 0.03), M.frame, 0, -0.585, -1.27);
        // Lenker mit Griffen, Handschuhen und Ärmeln – dreht mit
        const bar = new THREE.Group(); bar.position.set(0, -0.6, -0.95); g.add(bar);
        part(bar, cyl(0.03, 0.34, 8), M.frame, 0, -0.14, 0.03, 0.3);
        part(bar, cyl(0.022, 1.0, 8), M.frame, 0, 0.03, 0, 0, 0, Math.PI / 2);
        part(bar, box(0.2, 0.07, 0.06), M.dark, 0, 0.03, 0);
        for (const sx of [-1, 1]) {
            part(bar, cyl(0.032, 0.2, 8), M.dark, sx * 0.43, 0.03, 0, 0, 0, Math.PI / 2);
            part(bar, box(0.15, 0.1, 0.16), M.glove, sx * 0.43, 0.045, 0.02);
            part(bar, cyl(0.062, 0.6, 8), M.sleeve, sx * 0.5, -0.06, 0.34, 1.2, 0, sx * 0.14);
            part(bar, box(0.03, 0.02, 0.12), M.frame, sx * 0.4, 0.06, -0.08);             // Bremshebel
        }
        g.userData.bar = bar;
        group.add(g);
    }

    // ===== AUTO =====
    {
        const g = kinds.car = new THREE.Group();
        const X = 0.42;                                    // Wagenmitte liegt rechts vom Fahrer
        part(g, box(2.5, 0.34, 0.56), M.dark, X, -0.7, -1.15);
        part(g, box(2.5, 0.05, 0.62), M.mid, X, -0.52, -1.2, -0.06);
        part(g, box(0.62, 0.16, 0.2), M.frame, 0, -0.47, -1.0, -0.2);                     // Hutze über den Instrumenten
        needles.car.push(dial(g, -0.14, -0.53, -0.9, 0.09, -0.15));
        needles.car.push(dial(g, 0.14, -0.53, -0.9, 0.09, -0.15));
        part(g, box(0.36, 0.22, 0.01), M.screen, X + 0.05, -0.56, -0.87, -0.1);
        part(g, box(1.9, 0.06, 1.5), M.paint, X, -0.6, -2.3, 0.05);                       // Motorhaube
        // Holme, Dachkante, Rückspiegel
        part(g, box(0.09, 1.5, 0.09), M.frame, -0.82, 0.12, -1.3, 0.45, 0, 0.1);
        part(g, box(0.09, 1.5, 0.09), M.frame, X * 2 + 0.82, 0.12, -1.3, 0.45, 0, -0.1);
        part(g, box(2.9, 0.1, 0.3), M.frame, X, 0.74, -0.95);
        part(g, box(0.26, 0.09, 0.03), M.mid, X, 0.55, -1.0);
        part(g, box(0.02, 0.14, 0.02), M.frame, X, 0.65, -1.0);
        // Lenkrad
        const col = new THREE.Group(); col.position.set(0, -0.6, -0.78); col.rotation.x = -0.42; g.add(col);
        const wheel = new THREE.Group(); col.add(wheel);
        part(wheel, new THREE.TorusGeometry(0.23, 0.026, 8, 28), M.frame, 0, 0, 0);
        part(wheel, box(0.44, 0.045, 0.03), M.dark, 0, 0, 0);
        part(wheel, box(0.045, 0.22, 0.03), M.dark, 0, -0.11, 0);
        part(wheel, cyl(0.06, 0.04, 12), M.mid, 0, 0, 0.01, Math.PI / 2);
        part(col, cyl(0.035, 0.3, 8), M.frame, 0, 0, -0.16, Math.PI / 2);
        g.userData.wheel = wheel;
        group.add(g);
    }

    // ===== PISTENRAUPE =====
    {
        const g = kinds.cat = new THREE.Group();
        part(g, box(2.3, 0.3, 0.5), M.dark, 0, -0.78, -1.1);
        part(g, box(2.3, 0.05, 0.56), M.mid, 0, -0.62, -1.14, -0.05);
        part(g, box(0.5, 0.32, 0.02), M.screen, 0.62, -0.5, -1.0, -0.2, -0.25);            // Bildschirm rechts
        part(g, box(0.56, 0.38, 0.05), M.frame, 0.62, -0.5, -1.02, -0.2, -0.25);
        needles.cat.push(dial(g, -0.5, -0.56, -0.92, 0.08, -0.2));
        needles.cat.push(dial(g, -0.3, -0.56, -0.92, 0.08, -0.2));
        // Holme der Panoramascheibe, Dachkante mit Arbeitsscheinwerfern, Wischer
        for (const sx of [-1, 1]) part(g, box(0.1, 1.8, 0.1), M.paint, sx * 1.42, 0.12, -1.35, 0.3, 0, -sx * 0.1);
        part(g, box(3.1, 0.12, 0.3), M.paint, 0, 0.86, -1.1);
        for (const x of [-0.9, -0.3, 0.3, 0.9]) part(g, box(0.2, 0.08, 0.06), M.screen, x, 0.78, -1.3);
        part(g, box(0.02, 0.9, 0.02), M.frame, -0.2, -0.1, -1.5, 0.3, 0, 0.5);
        // Lenkrad (halb) und Joystick fürs Schild
        const col = new THREE.Group(); col.position.set(-0.05, -0.68, -0.8); col.rotation.x = -0.5; g.add(col);
        const wheel = new THREE.Group(); col.add(wheel);
        part(wheel, new THREE.TorusGeometry(0.2, 0.024, 8, 24), M.frame, 0, 0, 0);
        part(wheel, box(0.38, 0.04, 0.03), M.dark, 0, 0, 0);
        g.userData.wheel = wheel;
        part(g, cyl(0.018, 0.22, 8), M.frame, 0.5, -0.66, -0.74, 0.2);
        part(g, new THREE.SphereGeometry(0.045, 10, 8), M.needle, 0.5, -0.54, -0.72);
        // Schild vor dem Bug: Oberkante und Schubarme
        part(g, box(3.6, 0.2, 0.12), M.paint, 0, -1.25, -3.4);
        for (const sx of [-1, 1]) part(g, box(0.1, 0.1, 1.6), M.frame, sx * 0.8, -1.3, -2.6);
        group.add(g);
    }

    // Höhe im Bild: so weit oben, dass Armaturen und Lenker zu sehen sind, der Blick nach vorn aber frei bleibt
    kinds.heli.position.y = 0.2; kinds.sled.position.set(0, 0.36, 0.12); kinds.car.position.y = 0.2; kinds.cat.position.y = 0.26;
    for (const k in kinds) kinds[k].visible = false;
    let cur = null, spin = 0;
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
        /** An die Kamera hängen und bewegte Teile stellen: `steer` −1…1, `speed` 0…1, `power` 0…1. */
        update(camera, dt, s) {
            if (!cur) return;
            group.position.copy(camera.position); group.quaternion.copy(camera.quaternion);
            const g = kinds[cur], st = s.steer || 0, sp = Math.max(0, Math.min(1, s.speed || 0));
            if (g.userData.bar) g.userData.bar.rotation.y = st * 0.45;
            if (g.userData.wheel) g.userData.wheel.rotation.z = st * 1.5;
            if (g.userData.stick) g.userData.stick.rotation.set(-0.12 - sp * 0.14, 0, st * 0.2);
            if (g.userData.ball) { g.userData.ball.rotation.z = -(s.roll || 0); g.userData.ball.position.y = (s.pitch || 0) * 0.05; }
            if (g.userData.rot) { spin += dt * (14 + 22 * (s.power ?? 1)); g.userData.rot.rotation.y = spin; }
            const ns = needles[cur];
            for (let i = 0; i < ns.length; i++) ns[i].rotation.z = 2.1 - (i === 0 ? sp : i === 1 ? (s.power ?? sp) : 0.3 + 0.2 * Math.sin(i * 1.7)) * 4.2;
        },
        dispose() {
            group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
            for (const k in M) M[k].dispose();
            group.removeFromParent();
        },
    };
}
