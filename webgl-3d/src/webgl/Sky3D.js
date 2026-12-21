import * as THREE from 'three';

// Weiche Wolken-Billboards, die langsam über die Karte driften.
export function makeClouds(worldSpan, count = 10, baseY = null) {
    // Jede Wolke ist ein Haufen aus mehreren Puscheln (alle direkte Kinder der Gruppe – die Szene blendet sie
    // einzeln aus). Die Wolken ziehen sichtbar mit dem Wind, die Puschel atmen und verschieben sich langsam
    // gegeneinander: so quillt die Wolke, statt als starres Bild am Himmel zu kleben.
    const group = new THREE.Group();
    const puffTex = (seed) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const ctx = cv.getContext('2d');
        let s = seed * 9301 + 49297;
        const rnd = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 10000) / 10000; };
        for (let i = 0; i < 8; i++) {
            const x = 34 + rnd() * 60, y = 44 + rnd() * 40, r = 16 + rnd() * 26;
            const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
            grd.addColorStop(0, 'rgba(255,255,255,0.8)');
            grd.addColorStop(0.6, 'rgba(255,255,255,0.32)');
            grd.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        return new THREE.CanvasTexture(cv);
    };
    const texs = [puffTex(1), puffTex(2), puffTex(3), puffTex(4)];
    const clouds = [];
    const LIM = worldSpan * 0.85;
    for (let i = 0; i < count; i++) {
        const scl = worldSpan * (0.07 + Math.random() * 0.08);
        // Höhe: deutlich über dem höchsten Gipfel (baseY), sonst hängt die Kamera in der Übersicht ständig in den Wolken.
        const y = baseY != null ? baseY + worldSpan * (0.10 + Math.random() * 0.16) : worldSpan * (0.32 + Math.random() * 0.18);
        const c = { x: (Math.random() * 2 - 1) * LIM, y, z: (Math.random() * 2 - 1) * LIM, speed: 0.7 + Math.random() * 0.6, puffs: [] };
        const n = 4 + Math.floor(Math.random() * 4);
        for (let k = 0; k < n; k++) {
            const op = 0.34 + Math.random() * 0.24;
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[(i + k) % texs.length], transparent: true, opacity: op, depthWrite: false }));
            const s2 = scl * (0.7 + Math.random() * 0.7);
            spr.userData.op = op;
            group.add(spr);
            c.puffs.push({ spr, ox: (k - (n - 1) / 2) * scl * 0.55 + (Math.random() - 0.5) * scl * 0.4, oy: (Math.random() - 0.3) * scl * 0.3, oz: (Math.random() - 0.5) * scl * 0.9,
                           w: s2 * 1.7, h: s2, ph: Math.random() * 6.28, rate: 0.05 + Math.random() * 0.07 });
        }
        clouds.push(c);
    }
    let t = 0;
    const place = () => {
        for (const c of clouds) for (const p of c.puffs) {
            const br = 1 + Math.sin(t * p.rate * 2 + p.ph) * 0.12;
            p.spr.position.set(c.x + p.ox + Math.sin(t * p.rate + p.ph) * p.w * 0.12, c.y + p.oy + Math.sin(t * p.rate * 1.3 + p.ph * 2) * p.h * 0.08, c.z + p.oz + Math.cos(t * p.rate * 0.8 + p.ph) * p.w * 0.1);
            p.spr.scale.set(p.w * br, p.h * (2 - br), 1);
        }
    };
    place();
    /** `wind`: das Windobjekt der Szene (Richtung `x`/`z`, `strength` 0…1) – ohne es ziehen die Wolken gemächlich nach Osten. */
    group.userData.update = (dt, wind) => {
        t += dt;
        const v = 2.2 + (wind ? (wind.strength || 0) * 7 : 0);
        const dx = (wind ? wind.x : 1) * v * dt, dz = (wind ? wind.z : 0) * v * dt;
        for (const c of clouds) {
            c.x += dx * c.speed; c.z += dz * c.speed;
            if (c.x > LIM) c.x -= 2 * LIM; else if (c.x < -LIM) c.x += 2 * LIM;
            if (c.z > LIM) c.z -= 2 * LIM; else if (c.z < -LIM) c.z += 2 * LIM;
        }
        place();
    };
    return group;
}

/**
 * WOLKENSCHICHT (Dez. 2026, Wunsch: „echter wirkende Wolkenschichten“): eine große waagrechte Fläche hoch über den Gipfeln, die
 * Wolken rechnet der Shader je Bildpunkt aus Rauschen – Bedeckung folgt dem Wetter (klar: einzelne Haufen, Schneefall: fast
 * geschlossen), sie ziehen mit dem Wind und quellen langsam. Beleuchtet von der Sonne: die sonnenzugewandte Seite jeder Wolke hell,
 * die Unterseite dicker Stellen grau, dünne Ränder vor der Sonne leuchten auf (Silberrand), abends in der Farbe der Abendsonne.
 * Zum Horizont hin laufen die Wolken in die Himmelsfarbe aus. EIN Netz, ein Zeichenaufruf; die Szene stellt `userData.uniforms`.
 * Steigt die Kamera in die Nähe der Schicht, blendet sie aus (wie die Haufenwolken).
 */
export function makeCloudLayer(worldSpan, height) {
    const R = worldSpan * 3.2;
    const geo = new THREE.CircleGeometry(R, 96);
    geo.rotateX(Math.PI / 2);                      // Vorderseite zeigt nach unten (gesehen wird sie von unten)
    const uniforms = {
        uTime: { value: 0 },
        uOff: { value: new THREE.Vector2() },      // Windversatz (Welt)
        uCover: { value: 0.4 },                    // Bedeckung 0…1
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunCol: { value: new THREE.Color(1, 1, 1) },
        uLit: { value: new THREE.Color(1, 1, 1) },     // Farbe der beleuchteten Seite
        uShadow: { value: new THREE.Color(0.6, 0.66, 0.74) },
        uHorizon: { value: new THREE.Color(0.86, 0.91, 0.95) },
        uFade: { value: 1 },                       // Kamera nahe der Schicht → 0
        uR: { value: R },
        uScale: { value: 1 / (worldSpan * 0.22) }
    };
    const mat = new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
        vertexShader: /* glsl */`
            varying vec3 vW;
            void main() {
                vec4 w = modelMatrix * vec4(position, 1.0);
                vW = w.xyz;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */`
            uniform float uTime, uCover, uFade, uR, uScale;
            uniform vec2 uOff;
            uniform vec3 uSunDir, uSunCol, uLit, uShadow, uHorizon;
            varying vec3 vW;
            // Rauschen ohne Sinus (stabil bei großen Koordinaten)
            float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
            float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
            float fbm(vec2 p) {
                float a = 0.5, s = 0.0;
                for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
                return s;
            }
            float dens(vec2 p) {
                // Grundform (große Haufen) + Quellen (kleine, langsam wechselnde Beulen)
                float base = fbm(p);
                float boil = vn(p * 3.1 + uTime * 0.012) * 0.12;
                float n = base + boil;
                float th = 1.0 - uCover * 0.74;
                return smoothstep(th, th + 0.17 + 0.12 * uCover, n);
            }
            void main() {
                vec2 p = (vW.xz + uOff) * uScale;
                float d = dens(p);
                if (d < 0.003) discard;
                // Selbstschatten: wie dicht ist es ein Stück zur Sonne hin? Dort, wo es dicker wird, liegt die Wolke im eigenen Schatten.
                vec2 sd = normalize(uSunDir.xz + 1e-4) * 0.09;
                float d2 = dens(p + sd);
                float lit = clamp(0.62 + (d - d2) * 1.6 - d * 0.28, 0.0, 1.0);
                vec3 col = mix(uShadow, uLit, lit);
                // dicke, geschlossene Decke wird unten grauer
                col *= 1.0 - 0.32 * smoothstep(0.55, 1.0, uCover) * d;
                // Silberrand: dünne Stellen leuchten auf, wenn man Richtung Sonne schaut
                vec3 V = normalize(vW - cameraPosition);
                float toSun = max(dot(V, normalize(uSunDir)), 0.0);
                col += uSunCol * (pow(toSun, 14.0) * 0.45 + pow(toSun, 48.0) * 0.35) * smoothstep(0.0, 0.35, d) * (1.0 - d) * 2.0;
                // Ferne: in den Horizont auslaufen, ganz außen durchsichtig
                float r = length(vW.xz);
                float far = smoothstep(uR * 0.25, uR * 0.85, r);
                col = mix(col, uHorizon, far * 0.75);
                float a = d * (0.92 - 0.25 * far) * (1.0 - smoothstep(uR * 0.7, uR, r)) * uFade;
                gl_FragColor = vec4(col, a);
            }`
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height;
    mesh.frustumCulled = false;
    mesh.renderOrder = -900;                       // nach der Himmelskuppel, vor allem anderen Durchsichtigen
    mesh.userData.uniforms = uniforms;
    mesh.userData.height = height;
    return mesh;
}

// Dieselbe Wolkenform in JS (für die Lichtbahnen: wo hat die Decke eine Lücke?) – Rechenweg wie im Shader der Wolkenschicht
const fr = (x) => x - Math.floor(x);
const h2 = (x, y) => {
    let a = fr(x * 0.1031), b = fr(y * 0.1031), c = fr(x * 0.1031);
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += d; b += d; c += d;
    return fr((a + b) * c);
};
const vn = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
export function cloudDensity(px, py, cover) {
    let a = 0.5, sum = 0, x = px, y = py;
    for (let i = 0; i < 5; i++) { sum += a * vn(x, y); const nx = 1.6 * x - 1.2 * y + 7.3, ny = 1.2 * x + 1.6 * y + 7.3; x = nx; y = ny; a *= 0.5; }
    const th = 1.0 - cover * 0.74, w = 0.17 + 0.12 * cover;
    const t = Math.max(0, Math.min(1, (sum - th) / w));
    return t * t * (3 - 2 * t);
}

/**
 * LICHTBAHNEN (Dez. 2026, „Lichtstrahlen durch Wolkenlücken“): wo die Wolkenschicht eine Lücke hat und ringsum dicht ist, fällt
 * ein heller Schacht entlang des Sonnenlichts bis aufs Gelände – von der Seite gesehen die bekannten Lichtfinger. Jeder Schacht
 * ist ein zur Kamera gedrehtes Band um seine Achse (oben schmal, unten breiter, weiche Ränder, additiv), alle in EINEM Netz.
 * Die Szene ruft `userData.update(…)`: alle paar Sekunden werden Lücken rund um den Blickpunkt gesucht (`cloudDensity`, dieselbe
 * Form wie im Shader), Schächte blenden weich ein und aus und ziehen mit den Wolken.
 */
export function makeLightShafts(worldSpan, height, max = 7) {
    const pos = new Float32Array(max * 4 * 3), top = new Float32Array(max * 4 * 3), bot = new Float32Array(max * 4 * 3);
    const side = new Float32Array(max * 4), tt = new Float32Array(max * 4), wid = new Float32Array(max * 4), alp = new Float32Array(max * 4);
    const idx = [];
    for (let i = 0; i < max; i++) {
        const o = i * 4;
        side.set([-1, 1, -1, 1], o); tt.set([0, 0, 1, 1], o);
        idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const aTop = new THREE.BufferAttribute(top, 3), aBot = new THREE.BufferAttribute(bot, 3), aW = new THREE.BufferAttribute(wid, 1), aA = new THREE.BufferAttribute(alp, 1);
    geo.setAttribute('aTop', aTop); geo.setAttribute('aBot', aBot); geo.setAttribute('aW', aW); geo.setAttribute('aA', aA);
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); geo.setAttribute('aT', new THREE.BufferAttribute(tt, 1));
    geo.setIndex(idx);
    const uniforms = { uCol: { value: new THREE.Color(1, 0.95, 0.85) }, uStrength: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
        vertexShader: /* glsl */`
            attribute vec3 aTop, aBot; attribute float aSide, aT, aW, aA;
            varying float vU, vT, vA;
            void main() {
                vec3 P = mix(aTop, aBot, aT);
                vec3 ax = normalize(aBot - aTop);
                vec3 toC = normalize(cameraPosition - P);
                vec3 sd = cross(ax, toC);
                float sl = length(sd);
                sd = sl > 1e-4 ? sd / sl : vec3(1.0, 0.0, 0.0);
                vU = aSide; vT = aT;
                // längs angeschaut wird das Band zur Linie – dann ausblenden; dazu in der Ferne weniger
                vA = aA * smoothstep(0.15, 0.6, sl) * (1.0 - smoothstep(${(worldSpan * 0.9).toFixed(1)}, ${(worldSpan * 1.6).toFixed(1)}, distance(cameraPosition, P)));
                gl_Position = projectionMatrix * viewMatrix * vec4(P + sd * aSide * aW * (0.75 + 0.6 * aT), 1.0);
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uCol; uniform float uStrength;
            varying float vU, vT, vA;
            void main() {
                float a = exp(-vU * vU * 3.2) * smoothstep(0.0, 0.18, vT) * (1.0 - smoothstep(0.4, 0.92, vT)) * vA * uStrength;
                if (a < 0.002) discard;
                gl_FragColor = vec4(uCol * a, 1.0);
            }`
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    const shafts = [];      // { nx, nz: Ort in Wolkenkoordinaten (Welt + Versatz), w, a, want }
    let scanT = 0;
    const sc = 1 / (worldSpan * 0.22);
    /**
     * `o`: { dt, off (Vector2, Windversatz der Wolkenschicht), cover, sunDir, focus (Blickpunkt, Vector3), ground(x, z) → Höhe,
     * strength } – Stärke 0 blendet alles aus.
     */
    mesh.userData.update = (o) => {
        uniforms.uStrength.value = o.strength;
        mesh.visible = o.strength > 0.01 || shafts.some(q => q.a > 0.01);
        const sd = o.sunDir, sy = Math.max(0.25, sd.y);
        // Lücke finden: Punkt in der Wolkenschicht, durch den die Sonne auf den Boden scheint
        const gapAt = (nx, nz) => {
            const d0 = cloudDensity(nx * sc, nz * sc, o.cover);
            if (d0 > 0.15) return false;
            // ringsum zur Hälfte Wolke: mindestens drei von sechs Nachbarpunkten dicht (Lücke oder Wolkenrand)
            const r = worldSpan * 0.085;
            let dense = 0;
            for (let k = 0; k < 6; k++) { const an = k / 6 * Math.PI * 2; if (cloudDensity((nx + Math.cos(an) * r) * sc, (nz + Math.sin(an) * r) * sc, o.cover) > 0.45) dense++; }
            return dense >= 3;
        };
        scanT -= o.dt;
        if (scanT <= 0 && o.strength > 0.01) {
            scanT = 2.5;
            for (const q of shafts) q.want = gapAt(q.nx, q.nz) && Math.hypot(q.nx - o.off.x - o.focus.x, q.nz - o.off.y - o.focus.z) < worldSpan * 1.1 ? 1 : 0;
            if (shafts.filter(q => q.want).length < max) {
                for (let tries = 0; tries < 80 && shafts.length < max; tries++) {
                    const an = Math.random() * Math.PI * 2, rr = worldSpan * (0.1 + Math.random() * 0.8);
                    // Bodenpunkt → zurück entlang der Sonne bis in die Wolkenschicht
                    const gx = o.focus.x + Math.cos(an) * rr, gz = o.focus.z + Math.sin(an) * rr;
                    const L = (height - o.ground(gx, gz)) / sy;
                    const nx = gx + sd.x * L + o.off.x, nz = gz + sd.z * L + o.off.y;
                    if (shafts.some(q => Math.hypot(q.nx - nx, q.nz - nz) < worldSpan * 0.12)) continue;
                    if (!gapAt(nx, nz)) continue;
                    shafts.push({ nx, nz, w: worldSpan * (0.018 + Math.random() * 0.025), a: 0, want: 1 });
                }
            }
        }
        for (let i = shafts.length - 1; i >= 0; i--) {
            const q = shafts[i];
            q.a += ((o.strength > 0.01 ? q.want : 0) - q.a) * Math.min(1, o.dt * 0.35);
            if (!q.want && q.a < 0.01) shafts.splice(i, 1);
        }
        for (let i = 0; i < max; i++) {
            const q = shafts[i], o4 = i * 4;
            if (!q) { for (let k = 0; k < 4; k++) alp[o4 + k] = 0; continue; }
            const tx = q.nx - o.off.x, tz = q.nz - o.off.y;
            // Länge bis zum Boden unter dem Schacht (zweimal angenähert)
            let L = (height - o.ground(tx - sd.x * worldSpan * 0.3, tz - sd.z * worldSpan * 0.3)) / sy;
            L = (height - o.ground(tx - sd.x * L, tz - sd.z * L)) / sy;
            const bx = tx - sd.x * L, by = height - sd.y * L, bz = tz - sd.z * L;
            for (let k = 0; k < 4; k++) {
                top.set([tx, height, tz], (o4 + k) * 3); bot.set([bx, by, bz], (o4 + k) * 3);
                wid[o4 + k] = q.w; alp[o4 + k] = q.a;
            }
        }
        aTop.needsUpdate = aBot.needsUpdate = aW.needsUpdate = aA.needsUpdate = true;
    };
    mesh.userData.shafts = shafts;
    return mesh;
}

/**
 * VERLAUFS-HIMMELSKUPPEL: ersetzt die flache Hintergrundfarbe durch einen
 * echten Farbverlauf vom tiefen Zenitblau zum hellen, leicht dunstigen
 * Horizont. Die Farben lassen sich zur Laufzeit setzen (Tag/Abend).
 */
export function makeSkyDome(radius = 900) {
    const geo = new THREE.SphereGeometry(radius, 32, 20);
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
            topCol: { value: new THREE.Color(0x3d79b4) },
            midCol: { value: new THREE.Color(0x9ecbe8) },
            botCol: { value: new THREE.Color(0xe4eef6) },
            horizon: { value: 0.02 }
        },
        vertexShader: `
            varying float vH;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vH = normalize(wp.xyz).y;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
        fragmentShader: `
            uniform vec3 topCol; uniform vec3 midCol; uniform vec3 botCol;
            uniform float horizon;
            varying float vH;
            void main() {
                float h = clamp(vH, -1.0, 1.0);
                // unterhalb des Horizonts in den Dunst auslaufen lassen
                // Sanfterer Aufbau: der Horizontdunst reicht deutlich höher
                // hinauf und geht weich ins Mittelblau über — das lässt die
                // Bergkulisse mit dem Himmel verschmelzen.
                float t = clamp((h - horizon) / (1.0 - horizon), 0.0, 1.0);
                vec3 c = mix(midCol, topCol, pow(t, 1.35));
                c = mix(botCol, c, smoothstep(horizon - 0.02, horizon + 0.34, h));
                gl_FragColor = vec4(c, 1.0);
            }`
    });
    const dome = new THREE.Mesh(geo, mat);
    dome.renderOrder = -1000;
    dome.frustumCulled = false;
    dome.userData.setColors = (top, mid, bot) => {
        mat.uniforms.topCol.value.copy(top);
        mat.uniforms.midCol.value.copy(mid);
        mat.uniforms.botCol.value.copy(bot);
    };
    return dome;
}

// (Die Bergkulisse ist kein Ring aus Silhouetten mehr: das Umland ist echtes Gelände, siehe Surround3D.js.)

/**
 * VOGELSCHWARM: ein paar Greifvögel kreisen langsam über dem Gebiet. Kleine
 * Silhouetten-Sprites mit Flügelschlag — rein atmosphärisch, aber die
 * Bewegung am Himmel macht die Kulisse lebendig.
 */
export function makeBirds(worldSpan, count = 7) {
    const group = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32;
    const g = cv.getContext('2d');
    g.strokeStyle = 'rgba(28,32,40,0.95)'; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(4, 22); g.quadraticCurveTo(18, 6, 32, 18); g.quadraticCurveTo(46, 6, 60, 22); g.stroke();
    const tex = new THREE.CanvasTexture(cv);
    const birds = [];
    for (let i = 0; i < count; i++) {
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        const s = 1.6 + Math.random() * 1.2;
        sp.scale.set(s * 2, s, 1);
        group.add(sp);
        birds.push({ sp, s,
            cx: (Math.random() - 0.5) * worldSpan * 0.6, cz: (Math.random() - 0.5) * worldSpan * 0.6,
            r: worldSpan * (0.06 + Math.random() * 0.08), h: worldSpan * (0.22 + Math.random() * 0.12),
            w: (0.06 + Math.random() * 0.05) * (Math.random() < 0.5 ? 1 : -1), ph: Math.random() * 7,
            flap: 3 + Math.random() * 3, drift: (Math.random() - 0.5) * 0.4 });
    }
    group.userData.update = (t, night = 0) => {
        for (const b of birds) {
            const a = t * b.w + b.ph;
            b.cx += b.drift * 0.016;
            if (Math.abs(b.cx) > worldSpan * 0.4) b.drift = -b.drift;
            b.sp.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.3 + b.ph) * 2.5, b.cz + Math.sin(a) * b.r);
            // Flügelschlag: kurze Schlagphasen, dazwischen Gleiten
            const beat = Math.sin(t * b.flap + b.ph);
            const glide = Math.sin(t * 0.4 + b.ph * 2) > 0.2;
            b.sp.scale.y = b.s * (glide ? 0.55 : 0.45 + Math.abs(beat) * 0.6);
            b.sp.material.opacity = 0.85 * (1 - night);    // nachts unsichtbar
        }
    };
    return group;
}

/* ===================================================================
 *  MOND
 *  ------------------------------------------------------------------
 *  Eine Mondscheibe mit echter Oberfläche (Maria, Krater, heller Rand)
 *  und wechselnder Phase. Die Phase wird NICHT jeden Frame neu gezeichnet
 *  — das Canvas wird nur beim Wechsel neu gerendert und dann als Textur
 *  hochgeladen. Dazu ein weicher Hof und, weil ein Mond ohne Sterne
 *  seltsam allein wirkt, ein feines Sternenfeld.
 * =================================================================== */

/** Zeichnet die Mondscheibe mit Phasenschatten in ein Canvas. */
function paintMoon(cv, phase) {
    const S = cv.width, R = S * 0.42, C = S / 2;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, S, S);
    // ---- Grundscheibe mit leichtem Randabfall ----
    const g1 = c.createRadialGradient(C - R * 0.18, C - R * 0.18, R * 0.1, C, C, R);
    g1.addColorStop(0, '#fdfcf6');
    g1.addColorStop(0.72, '#e8e6dc');
    g1.addColorStop(1, '#c9c7bd');
    c.beginPath(); c.arc(C, C, R, 0, 6.2832); c.closePath();
    c.fillStyle = g1; c.fill();
    // ---- Mare: dunkle Basaltebenen, fest verteilt (der Mond dreht sich nicht) ----
    const mare = [[-0.30, -0.26, 0.30], [0.10, -0.36, 0.20], [-0.06, 0.02, 0.26],
                  [0.30, 0.10, 0.17], [-0.34, 0.28, 0.15], [0.06, 0.36, 0.13]];
    c.globalAlpha = 0.30; c.fillStyle = '#8d8b83';
    for (const [mx, my, mr] of mare) {
        c.beginPath();
        c.ellipse(C + mx * R, C + my * R, mr * R, mr * R * 0.82, mx * 2, 0, 6.2832);
        c.fill();
    }
    // ---- Krater: heller Wall, dunkler Boden ----
    c.globalAlpha = 1;
    let seed = 1337;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 46; i++) {
        const a = rnd() * 6.2832, rr = Math.sqrt(rnd()) * R * 0.93;
        const x = C + Math.cos(a) * rr, y = C + Math.sin(a) * rr;
        const cr = (0.012 + rnd() * 0.055) * R * 2;
        c.globalAlpha = 0.22 + rnd() * 0.2;
        c.beginPath(); c.arc(x, y, cr, 0, 6.2832);
        c.fillStyle = '#9d9b92'; c.fill();
        c.globalAlpha = 0.30;
        c.beginPath(); c.arc(x - cr * 0.18, y - cr * 0.18, cr * 0.82, 0, 6.2832);
        c.fillStyle = '#ffffff'; c.fill();
    }
    // ---- Strahlenkrater (Tycho) ----
    c.globalAlpha = 0.16; c.strokeStyle = '#ffffff'; c.lineWidth = S * 0.006;
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.2832 + 0.3;
        c.beginPath();
        c.moveTo(C - R * 0.1, C + R * 0.52);
        c.lineTo(C - R * 0.1 + Math.cos(a) * R * (0.5 + (i % 3) * 0.2),
                 C + R * 0.52 + Math.sin(a) * R * (0.5 + (i % 3) * 0.2));
        c.stroke();
    }
    c.globalAlpha = 1;
    // ---- PHASE ----
    // phase 0 = Neumond, 0.5 = Vollmond, 1 = wieder Neumond.
    // Der Terminator ist die Projektion eines Halbkreises: seine Breite
    // folgt cos(2*pi*phase). Vorzeichen entscheidet, ob die Sichel links
    // oder rechts steht (zunehmend/abnehmend).
    const k = Math.cos(phase * Math.PI * 2);        // +1 Neumond, -1 Vollmond
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    if (phase < 0.5) {
        // zunehmend: rechte Hälfte hell
        c.arc(C, C, R, -Math.PI / 2, Math.PI / 2, false);
        c.ellipse(C, C, R * Math.abs(k), R, 0, Math.PI / 2, -Math.PI / 2, k < 0);
    } else {
        // abnehmend: linke Hälfte hell
        c.arc(C, C, R, Math.PI / 2, -Math.PI / 2, false);
        c.ellipse(C, C, R * Math.abs(k), R, 0, -Math.PI / 2, Math.PI / 2, k > 0);
    }
    c.closePath();
    c.fillStyle = '#fff'; c.fill();
    c.globalCompositeOperation = 'source-over';
}

/**
 * Mond als Billboard. Rückgabe:
 *   group      in die Szene hängen
 *   setPhase(p)  0..1, zeichnet nur bei echter Änderung neu
 *   setLook(pos, camPos, night)  Position, Ausrichtung, Sichtbarkeit
 */
export function makeMoon(size = 60) {
    const group = new THREE.Group();
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    let phase = -1;
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    // depthTest AN: der Mond steht weiter draußen als die Berge des Umlands und
    // wird von ihnen verdeckt. Ohne das schwebte er über den Gipfeln.
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false,
            depthTest: true, fog: false, opacity: 1 }));
    disc.renderOrder = -800;          // nach den Ketten, vor allem Übrigen
    group.add(disc);
    // Hof: additiv, damit er den Himmel aufhellt statt ihn abzudecken
    const hcv = document.createElement('canvas'); hcv.width = hcv.height = 128;
    {
        const hc = hcv.getContext('2d');
        const gr = hc.createRadialGradient(64, 64, 6, 64, 64, 64);
        gr.addColorStop(0, 'rgba(205,220,250,0.20)');
        gr.addColorStop(0.30, 'rgba(190,208,245,0.07)');
        gr.addColorStop(1, 'rgba(175,198,240,0)');
        hc.fillStyle = gr; hc.fillRect(0, 0, 128, 128);
    }
    // Der Hof war deutlich zu präsent — kleiner und viel schwächer.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(size * 3.0, size * 3.0),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hcv), transparent: true,
            depthWrite: false, depthTest: true, fog: false,
            blending: THREE.AdditiveBlending, opacity: 0.25 }));
    halo.position.z = -0.5;
    halo.renderOrder = -801;
    group.add(halo);
    group.visible = false;

    const setPhase = (p) => {
        const q = ((p % 1) + 1) % 1;
        if (Math.abs(q - phase) < 0.004) return;
        phase = q;
        paintMoon(cv, q);
        tex.needsUpdate = true;
        // Bei Neumond bleibt fast nichts übrig — dann auch den Hof dämpfen.
        const lit = 0.5 - 0.5 * Math.cos(q * Math.PI * 2);   // 0 Neumond, 1 Vollmond
        halo.material.opacity = 0.04 + lit * 0.20;
        group.userData.lit = lit;
    };
    setPhase(0.5);

    /** `night` 0..1 — tagsüber blendet der Mond fast ganz aus. */
    const setLook = (pos, camPos, night) => {
        const vis = night > 0.04;
        group.visible = vis;
        if (!vis) return;
        group.position.copy(pos);
        group.lookAt(camPos);
        const lit = group.userData.lit ?? 1;
        // Insgesamt zurückhaltender: der Mond soll am Himmel STEHEN, nicht
        // ihn beherrschen. Voll sichtbar erst in tiefer Nacht.
        const n2 = Math.max(0, (night - 0.18) / 0.82);
        disc.material.opacity = Math.min(1, n2 * 1.1) * (0.18 + lit * 0.50);
        halo.material.opacity = (0.03 + lit * 0.16) * n2;
    };
    return { group, setPhase, setLook };
}
