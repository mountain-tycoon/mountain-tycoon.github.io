import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { makePlayerSkier } from '../../webgl/SkiFigure.js';
import { bodyModelOn } from '../../webgl/SkiBody.js';
import { OUTFITS, SLOTS, SKI_BRANDS, SPORTS, SPORT_OUTFITS, CANOPIES, SKI_TYPES, HATS, SPECS, topModels, WAXES, getWax, setWax, getSkiType, setSkiType, getSelection, setSelection, presetSelection, composeOutfit,
    outfitById, getSportChoice, setSportChoice, getCanopyChoice, isUnlocked, BODY, getBody, setBody } from '../../webgl/SkiOutfits.js';
import { markPath } from '../../webgl/BrandMarks.js';
import { loadProgress } from '../../constants/campaign';
import './Wardrobe.css';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
/** Farbfelder, die ein Teil am besten zeigen. */
const SWATCH = {
    head: (o) => [o.headCol, o.headTrim], top: (o) => [o.jacket, o.trim], pants: (o) => [o.pants, o.knee],
    boots: (o) => [o.boot, o.bootDark], ski: (o) => [o.ski, o.skiTop]
};
const FIT = { loose: 'weit', tight: 'eng' };
const HEADS = { helmet: 'Helm', beanie: 'Mütze', bobble: 'Bommelmütze', headband: 'Stirnband', cap: 'Schirmmütze', trucker: 'Kappe' };
const EYES = { goggles: 'Skibrille', shades: 'Sonnenbrille', none: 'ohne Brille' };
const TOPS = { jacket: 'Jacke', sweater: 'Pullover', suit: 'Rennanzug', vest: 'Steppweste über Pullover' };
const SKI_STATS = [['turn', 'Wendigkeit'], ['speed', 'Tempo'], ['powder', 'Tiefschnee'], ['grip', 'Kantengriff']];

/**
 * Schritte des Editors. Je Schritt fährt die Kamera an das Körperteil heran:
 *   y = Blickhöhe, d = Abstand, h = Kamera über der Blickhöhe, face = Drehung der Figur (ohne Angabe dreht sie sich langsam)
 */
const STEPS = [
    { key: 'person', name: 'Person', title: 'Wer fährt?',              text: 'Zuerst die Person: Mann oder Frau, Größe, Statur und Hautton. Alles Weitere baut darauf auf.', cam: { y: 0.6, d: 3.5, h: 0.15 } },
    { key: 'face',  name: 'Gesicht',  title: 'Frisur und Gesicht',      text: 'Für diesen Schritt nimmt die Figur Helm und Brille ab.', cam: { y: 1.085, d: 1.0, h: 0.02, face: 0.3 } },
    { key: 'style', name: 'Stil',     title: 'Wähle einen Stil',        text: 'Ein ganzes Outfit als Ausgangspunkt. In den nächsten Schritten tauschst du einzelne Teile – oder lässt es, wie es ist.', cam: { y: 0.56, d: 3.7, h: 0.25 } },
    { key: 'head',  name: 'Kopf',     title: 'Helm, Mütze, Brille',     text: 'Oder ganz ohne – dann weht die Frisur im Fahrtwind.', cam: { y: 1.08, d: 1.3, h: 0.03, face: 0.45 } },
    { key: 'top',   name: 'Oberteil', title: 'Oberteil',                text: 'Jedes Stück ist ein Modell eines Herstellers in fester Farbstellung – such dir eines aus. Auch Strickpulli, T-Shirt und Hawaii-Hemd sind dabei.', cam: { y: 0.84, d: 1.9, h: 0.06, face: 0.35 } },
    { key: 'pants', name: 'Hose',     title: 'Hose',                    text: 'Weite Hosen flattern im Fahrtwind, enge nicht.', cam: { y: 0.42, d: 2.0, h: 0.06, face: 0.4 } },
    { key: 'boots', name: 'Schuhe',   title: 'Skischuhe',               text: 'Reine Geschmackssache – sie fahren alle gleich.', cam: { y: 0.1, d: 1.5, h: 0.28, face: 0.7 } },
    { key: 'ski',   name: 'Ski',      title: 'Ski: Bauart, Wachs, Marke', text: 'Hier entscheidet sich, wie du fährst: Jede Bauart hat ihre Stärke, und frisch gewachst läuft jeder Ski schneller.', cam: { y: 0.2, d: 3.3, h: 0.95, face: 0.9 } },
    { key: 'sport', name: 'Sport',    title: 'Andere Sportarten',       text: 'Im Spiel legt die Figur die passende Ausrüstung von selbst an.', cam: { y: 0.56, d: 3.7, h: 0.25 } }
];

/** Bühne: dunkler Raum, Podest, Scheinwerfer mit sichtbaren Lichtkegeln, Staub im Licht. */
const KEY = 62;      // Stärke des Hauptscheinwerfers
function buildStage(scene) {
    scene.background = new THREE.Color(0x05070b);
    scene.fog = new THREE.Fog(0x05070b, 4.5, 9.5);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: 0x141922, roughness: 0.85, metalness: 0.1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.07; floor.receiveShadow = true; scene.add(floor);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.07, 56), new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.35, metalness: 0.45 }));
    pod.position.y = -0.035; pod.receiveShadow = true; scene.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.672, 0.006, 6, 72), new THREE.MeshBasicMaterial({ color: 0xdfe9f7 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.001; scene.add(ring);
    scene.add(new THREE.HemisphereLight(0xbfd2ee, 0x1a1f28, 0.3));
    const key = new THREE.SpotLight(0xfff3e2, KEY, 12, 0.3, 0.55, 1.6);
    key.position.set(0.9, 4.4, 2.6); key.target.position.set(0, 0.45, 0); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.camera.near = 2; key.shadow.camera.far = 8;
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdde8ff, 0.3); fill.position.set(-1.5, 1.6, 4); scene.add(fill);
    const rimL = new THREE.DirectionalLight(0x6fa8ff, 1.5); rimL.position.set(-3, 2.6, -3); scene.add(rimL);
    const rimR = new THREE.DirectionalLight(0xffb878, 1.1); rimR.position.set(3.2, 2.2, -2.6); scene.add(rimR);
    // sichtbare Lichtkegel: nach unten heller auslaufend, additiv
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    const beamTex = new THREE.CanvasTexture(c);
    const beams = [];
    const beam = (from, to, r, color, op) => {
        const len = from.distanceTo(to), geo = new THREE.CylinderGeometry(0.05, r, len, 48, 1, true); geo.translate(0, -len / 2, 0);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, map: beamTex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false }));
        m.position.copy(from); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
        m.userData = { q: m.quaternion.clone(), op }; scene.add(m); beams.push(m); return m;
    };
    beam(new THREE.Vector3(0.9, 4.4, 2.6), new THREE.Vector3(0, -0.07, 0), 1.25, 0xfff0d8, 0.42);
    beam(new THREE.Vector3(-3.4, 4.2, -2.2), new THREE.Vector3(0, -0.07, 0), 0.9, 0x6fa8ff, 0.36);
    beam(new THREE.Vector3(3.5, 4.0, -2.0), new THREE.Vector3(0, -0.07, 0), 0.9, 0xffb878, 0.3);
    // Staub im Licht
    const N = 110, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.5; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 2.6; pos[i * 3 + 2] = Math.sin(a) * r; seed[i] = Math.random() * 6.283; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dx = dc.getContext('2d');
    const rg = dx.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = rg; dx.fillRect(0, 0, 32, 32);
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xfff2dc, map: new THREE.CanvasTexture(dc), size: 0.014, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    scene.add(dust);
    let flash = 0;
    return {
        flash: () => { flash = 1; },
        update: (t, dt) => {
            flash = Math.max(0, flash - dt * 2.6);
            key.intensity = KEY * (1 + 0.45 * flash);
            beams.forEach((b, i) => {
                b.quaternion.copy(b.userData.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 0.31 + i * 2) * 0.02, 0, Math.cos(t * 0.27 + i) * 0.02)));
                b.material.opacity = b.userData.op * (0.9 + 0.1 * Math.sin(t * 0.8 + i * 1.7) + 0.6 * flash);
            });
            for (let i = 0; i < N; i++) { pos[i * 3 + 1] += dt * 0.025; pos[i * 3] += Math.sin(t * 0.4 + seed[i]) * dt * 0.012; if (pos[i * 3 + 1] > 2.6) pos[i * 3 + 1] = 0; }
            dg.attributes.position.needsUpdate = true;
        }
    };
}

/** Bühne zeichnen: baut Szene und Figur, läuft im Bildtakt und liest aus `viewRef`, was zu zeigen ist. Gibt das Aufräumen zurück. */
function runStage(canvas, root, panel, viewRef) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
    catch { return undefined; }                       // kein WebGL: die Auswahl geht auch ohne Vorschau
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), stage = buildStage(scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    const pivot = new THREE.Group(); scene.add(pivot);
    let fit = 1;
    const size = () => {
        const w = root.clientWidth || 300, h = root.clientHeight || 360, pr = panel;
        renderer.setSize(w, h, false); camera.aspect = w / h;
        // die Figur soll in der Mitte der freien Fläche stehen: neben dem Feld (breit) bzw. über ihm (Handy)
        const side = pr && pr.offsetWidth < w * 0.7, pw = pr ? pr.offsetWidth : 0, ph = pr ? pr.offsetHeight : 0;
        const visW = side ? w - pw : w, visH = side ? h : h - ph;
        camera.setViewOffset(w, h, side ? pw / 2 : 0, side ? 0 : ph / 2, w, h);
        fit = Math.max(h / Math.max(120, visH), (h * 0.62) / Math.max(120, visW));
        camera.updateProjectionMatrix();
    };
    size();
    window.addEventListener('resize', size);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
    if (ro && panel) ro.observe(panel);

    // Drehen und Zoomen
    let rot = 0.5, zoom = 1, follow = true, lastTouch = -10;
    const ptr = new Map(); let pinch = 0;
    const down = (e) => { ptr.set(e.pointerId, e.clientX); canvas.setPointerCapture?.(e.pointerId); if (ptr.size === 2) pinch = 0; };
    const move = (e) => {
        if (!ptr.has(e.pointerId)) return;
        if (ptr.size === 1) { rot += (e.clientX - ptr.get(e.pointerId)) * 0.011; follow = false; lastTouch = performance.now() / 1000; ptr.set(e.pointerId, e.clientX); return; }
        ptr.set(e.pointerId, e.clientX);
        const xs = [...ptr.values()], d = Math.abs(xs[0] - xs[1]);
        if (pinch > 0) zoom = Math.min(1.5, Math.max(0.55, zoom * pinch / Math.max(20, d)));
        pinch = Math.max(20, d);
    };
    const up = (e) => { ptr.delete(e.pointerId); pinch = 0; };
    const wheel = (e) => { e.preventDefault(); zoom = Math.min(1.5, Math.max(0.55, zoom * (e.deltaY > 0 ? 1.08 : 0.926))); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });

    const dispose = (f) => { pivot.remove(f); f.traverse(o => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) m.dispose?.(); }); };
    let shown = -1, shownStep = -1, figure = null, next = null, nextAt = 0, raf = 0, last = performance.now();
    const cur = { ...STEPS[0].cam };
    const t0 = performance.now();
    const frame = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
        const view = viewRef.current, sel = view.sel, bodyNow = view.body, st = STEPS[view.step], key = st.key;
        if (shown !== view.rev) {
            shown = view.rev;
            const o = composeOutfit(sel, view.sport, view.id, bodyNow);
            if (key === 'face' || key === 'person') { o.head = 'none'; o.eyes = 'none'; }           // Gesicht und Frisur zeigen
            if (next) dispose(next);
            next = makePlayerSkier(o); next.visible = !figure; nextAt = now + 900;
            next.userData.setIce(view.sport === 'hockey'); pivot.add(next);
            if (!figure) { figure = next; next = null; }
        }
        // die neue Figur erst zeigen, wenn ihr Körpermodell da ist – sonst blitzt die einfache Figur auf
        if (next && (next.userData.bodyModel || !bodyModelOn() || now > nextAt)) { dispose(figure); figure = next; next = null; figure.visible = true; stage.flash(); }
        if (shownStep !== view.step) { shownStep = view.step; follow = true; zoom = 1; }
        // Kamera fährt zum Körperteil des Schritts
        const k = 1 - Math.exp(-dt * 4.2), c = st.cam, hk = (BODY.heights.find(h => h.id === bodyNow.height) || { v: 1 }).v;
        cur.y += (c.y * hk - cur.y) * k; cur.d += (c.d - cur.d) * k; cur.h += (c.h - cur.h) * k;
        const d = cur.d * zoom * (1 + (fit - 1) * (0.4 + 0.6 * Math.min(1, Math.max(0, (cur.d - 1.2) / 2))));      // Ganzkörper muss in die freie Fläche passen
        camera.position.set(0, cur.y + cur.h * zoom, d); camera.lookAt(0, cur.y, 0);
        if (c.face !== undefined && follow) { let dr = (c.face - rot) % (Math.PI * 2); if (dr > Math.PI) dr -= Math.PI * 2; if (dr < -Math.PI) dr += Math.PI * 2; rot += dr * k; }
        else if (c.face === undefined && now / 1000 - lastTouch > 2.5 && !ptr.size) rot += dt * 0.42;
        pivot.rotation.y = rot;
        for (const f of [figure, next]) {
            if (!f) continue;
            const ud = f.userData, br = Math.sin(t * 1.3) * 0.012;
            if (view.sport === 'nordic') {
                const sw = Math.sin(t * 3.2), pl = Math.max(0, sw), pr = Math.max(0, -sw), pol = 0.5 - 0.5 * Math.cos(t * 6.4);
                ud.setPose({ bendL: 0.3 + pr * 0.25, bendR: 0.3 + pl * 0.25, swingL: -pl * 0.2, swingR: -pr * 0.2, outL: 0.13 + pl * 0.36, outR: 0.13 + pr * 0.36, splay: 0.9,
                    lean: 0.42 + pol * 0.2, armX: -1.0 + pol * 1.5, elbow: -0.55 + pol * 0.35, armOut: 0.16, pole: 0.5 + pol * 0.7, roll: -sw * 0.12 });
            } else if (view.sport === 'hockey') {
                ud.setPose({ bendL: 0.36, bendR: 0.36, outL: 0.06, outR: 0.06, splay: 0.3, lean: 0.4, armX: -0.55, armXR: -0.7, elbow: -0.55, armOut: 0.1 });
            } else if (view.sport === 'glider') {
                ud.setPose({ bendL: 0.5, bendR: 0.4, lean: -0.08, armX: -2.5, elbow: -0.45, armOut: 0.3 });
            } else if (key === 'ski' || key === 'style') {
                const b = 0.3 + Math.sin(t * 1.5) * 0.05;                                       // Fahrhaltung
                ud.setPose({ bendL: b, bendR: b, lean: 0.2, armX: -0.42, elbow: -0.65, armOut: 0.2, pole: 0.7, look: Math.sin(t * 0.5) * 0.25 });
            } else {
                // locker stehen, atmen, den Kopf leicht wenden
                ud.setPose({ bendL: 0.1 + br, bendR: 0.1 + br, lean: 0.04 + br, armX: -0.16, elbow: -0.38, armOut: 0.15, pole: 0.25, look: key === 'face' || key === 'head' ? Math.sin(t * 0.7) * 0.22 : Math.sin(t * 0.4) * 0.12 });
            }
            ud.setPoles(view.sport !== 'glider');
            if (ud.face) ud.face(t, { smile: 0.62 + 0.22 * Math.sin(t * 0.5) });             // lächelt und blinzelt
            ud.setWind(view.sport === 'hockey' ? 0.1 : key === 'top' || key === 'pants' || key === 'head' ? 0.4 + 0.3 * Math.sin(t * 0.9) : 0.16 + 0.1 * Math.sin(t * 0.9), t);
        }
        stage.update(t, dt);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
    };
    frame();
    return () => {
        cancelAnimationFrame(raf); window.removeEventListener('resize', size); ro?.disconnect();
        canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
        renderer.dispose();
    };
}

/**
 * Figuren-Editor: den eigenen Fahrer Schritt für Schritt zusammenstellen (für „Selbst fahren").
 * Die Figur steht auf einer Bühne im Scheinwerferlicht; je Schritt fährt die Kamera an das Körperteil heran.
 * Ziehen dreht die Figur, Mausrad bzw. zwei Finger zoomen. Jede Wahl wird sofort gespeichert.
 */
// Zeichen einer (erfundenen) Marke – steht überall neben dem Markennamen
function Mark({ name }) {
    return <svg className="wd-mark" viewBox="0 0 24 24" aria-hidden="true"><path d={markPath(name)} /></svg>;
}

const Wardrobe = ({ welcome = false, onDone = null }) => {
    const canvasRef = useRef(null), rootRef = useRef(null), panelRef = useRef(null);
    const [step, setStep] = useState(0);
    const [sel, setSel] = useState(() => getSelection());
    // Körper: Größe, Statur, Haut, Frisur, Bart – gilt in jeder Sportart
    const [body, setBodyState] = useState(() => getBody());
    const applyBody = (patch) => { const next = { ...body, ...patch }; setBodyState(next); setBody(next); };
    // Sportart: Alpin ist frei kombinierbar, die anderen haben je eine Handvoll passender Ausrüstungen
    const [sport, setSport] = useState('nordic');
    const [choice, setChoice] = useState(() => Object.fromEntries(Object.keys(SPORT_OUTFITS).map(k => [k, getSportChoice(k)])));
    // Belohnungen: manche Stücke gibt es erst für geschaffte Level (beim Entwickeln und für Admins ist alles frei)
    const [done] = useState(() => {
        let admin = false;
        try { admin = localStorage.getItem('mt.role') === 'admin'; } catch { admin = false; }
        return import.meta.env.DEV || admin ? 99 : loadProgress().completed.length;
    });
    const [canopy, setCanopy] = useState(() => getCanopyChoice());
    const [skiType, setSkiT] = useState(() => getSkiType().id);
    const [wax, setWaxState] = useState(() => getWax());
    const [retro, setRetro] = useState(false);          // Einzelteile: die Klassiker (1935–1975) erst auf Wunsch zeigen
    const [seen, setSeen] = useState(() => new Set([0]));
    const lockNote = (o) => (o.unlock === 1 ? 'nach dem 1. Level' : `nach ${o.unlock} Leveln`);
    // was die Bühne gerade zeigen soll (der Bildtakt liest es)
    const viewRef = useRef({ step: 0, sport: 'alpin', id: '', rev: 0, sel, body });
    const stepKey = STEPS[step].key;
    useEffect(() => {
        const v = viewRef.current; v.step = step; v.sport = stepKey === 'sport' ? sport : 'alpin'; v.id = choice[sport] || ''; v.sel = sel; v.body = body; v.rev++;
    }, [step, stepKey, sport, choice, sel, body, skiType]);

    useEffect(() => (canvasRef.current ? runStage(canvasRef.current, rootRef.current, panelRef.current, viewRef) : undefined), []);

    const apply = (next) => { setSel(next); setSelection(next); };
    const whole = OUTFITS.find(o => SLOTS.every(sl => sel[sl.key] === o.id)) || null;
    const brand = SKI_BRANDS.find(b => b.id === sel.ski) || null;
    const kit = stepKey === 'sport' ? (SPORT_OUTFITS[sport].find(o => o.id === choice[sport]) || SPORT_OUTFITS[sport][0]) : null;
    const sportInfo = SPORTS.find(s => s.id === sport);
    const topSrc = topModels().find(o => o.id === sel.top) || outfitById(sel.top);
    const title = kit ? kit.name : whole ? whole.name : 'Eigene Mischung';
    const skiName = brand ? brand.name : outfitById(sel.ski).skiBrand;
    const sub = kit ? <>{sportInfo.name} · {kit.era}</>
        : <><Mark name={topSrc.brand} />{topSrc.brand} · Ski <Mark name={skiName} />{skiName}</>;
    const pickKit = (id) => { setChoice({ ...choice, [sport]: id }); setSportChoice(sport, id); };
    const open = OUTFITS.filter(o => isUnlocked(o, done));
    const topKind = (o) => (o.torso === 'jacket' ? (o.fit === 'loose' ? 'Weite Jacke' : 'Steppjacke') : TOPS[o.torso] || 'Jacke');
    const headKind = (o) => `${HEADS[o.head] || 'Schirmmütze'} · ${EYES[o.eyes] || 'ohne Brille'}`;
    const curType = SKI_TYPES.find(t => t.id === skiType) || SKI_TYPES[0];
    const pct = (f) => (f >= 1 ? '+' : '−') + Math.abs(Math.round((f - 1) * 100)) + ' %';
    const finish = () => { setSelection(sel); onDone?.(); };
    const go = (n) => { const k = Math.max(0, Math.min(STEPS.length - 1, n)); setStep(k); setSeen(new Set([...seen, k])); if (panelRef.current) panelRef.current.querySelector('.wd-body')?.scrollTo?.(0, 0); };

    /** Karten für ein Einzelteil (Kopf, Oberteil, Hose, Schuhe, Ski): je Outfit eine. */
    const slotCards = (slotKey, text, brandOf) => {
        const sl = SLOTS.find(s => s.key === slotKey);
        return (
            <div className="wd-grid">
                {open.filter(o => retro || !o.retro || sel[slotKey] === o.id).map(o => {
                    const [c1, c2] = SWATCH[slotKey](o);
                    return (
                        <button key={o.id} className={`wd-card ${sel[slotKey] === o.id && !(slotKey === 'head' && (sel.hat || sel.specs)) ? 'on' : ''}`} onClick={() => apply(slotKey === 'head' ? { ...sel, head: o.id, hat: null, specs: null } : { ...sel, [slotKey]: o.id })}>
                            <i style={{ background: `linear-gradient(135deg, ${hex(c1)} 0 58%, ${hex(c2)} 58% 100%)` }} />
                            <span><b>{text(o)}</b><small>{brandOf ? <><Mark name={brandOf(o)} />{brandOf(o)} · </> : null}{o.name} · {o.era}{sl.fit && FIT[o.fit] ? ' · ' + FIT[o.fit] : ''}</small></span>
                        </button>
                    );
                })}
                {!retro && open.some(o => o.retro) && <button className="wd-card more" onClick={() => setRetro(true)}><span><b>+ Klassiker zeigen</b><small>Teile von 1935 bis 1975</small></span></button>}
            </div>
        );
    };
    const chips = (list, cur, pick) => (
        <div className="wd-chips">
            {list.map(h => <button key={h.id} className={`wd-chip ${cur === h.id ? 'on' : ''}`} onClick={() => pick(h.id)}>{h.name}</button>)}
        </div>
    );
    const dots = (list, isOn, pick, lead = null) => (
        <div className="wd-chips">
            {lead}
            {list.map((c, i) => <button key={c} className={`wd-dot ${isOn(c, i) ? 'on' : ''}`} onClick={() => pick(c, i)}><i style={{ background: hex(c) }} /></button>)}
        </div>
    );
    const kitCards = (list, cur, pick, note) => (
        <div className="wd-grid">
            {list.map(o => (
                <button key={o.id} className={`wd-card ${cur === o.id ? 'on' : ''} ${isUnlocked(o, done) ? '' : 'locked'}`} disabled={!isUnlocked(o, done)} onClick={() => pick(o.id)}>
                    <i className="wd-stack">{(o.cols ? o.cols.slice(0, 4) : [o.headCol, o.jacket, o.pants, o.ski]).map((col, i) => <em key={i} style={{ background: hex(col) }} />)}</i>
                    <span><b>{o.name}</b><small>{isUnlocked(o, done) ? note(o) : lockNote(o)}</small></span>
                </button>
            ))}
        </div>
    );

    return (
        <div className="wd-root" ref={rootRef}>
            <canvas ref={canvasRef} className="wd-canvas" />
            <div className="wd-name">
                <span>{sub}</span>
                <b>{title}</b>
                <small>Ziehen dreht · Rad oder zwei Finger zoomen</small>
            </div>
            <div className="wd-panel" ref={panelRef}>
                <div className="wd-rail">
                    {STEPS.map((s, i) => (
                        <button key={s.key} className={`wd-step ${i === step ? 'on' : ''} ${i !== step && seen.has(i) ? 'past' : ''}`} onClick={() => go(i)} title={s.name}>
                            <i>{i !== step && seen.has(i) ? '✓' : i + 1}</i><span>{s.name}</span>
                        </button>
                    ))}
                </div>
                <div className="wd-body">
                    {welcome && step === 0 && (
                        <div className="wd-welcome">
                            <b>Willkommen am Berg!</b>
                            <span>Stell zuerst deinen Fahrer zusammen – mit ihm fährst du später selbst durch dein Skigebiet. Ändern kannst du alles jederzeit im Menü unter „Fahrer".</span>
                        </div>
                    )}
                    <div className="wd-head">
                        <span>Schritt {step + 1} von {STEPS.length}</span>
                        <h2>{STEPS[step].title}</h2>
                        {STEPS[step].text && <p>{STEPS[step].text}</p>}
                    </div>

                    {stepKey === 'style' && kitCards(OUTFITS, whole?.id, (id) => apply(presetSelection(id)), (o) => <>{topKind(o)} · <Mark name={o.brand} />{o.brand} · {o.era}</>)}

                    {stepKey === 'person' && (<>
                        <div className="wd-pair">
                            {BODY.sexes.map(x => (
                                <button key={x.id} className={`wd-big ${(body.sex || 'm') === x.id ? 'on' : ''}`} onClick={() => applyBody({ sex: x.id, ...(x.id === 'f' ? { beard: 'none' } : {}) })}>
                                    <svg viewBox="0 0 24 24" aria-hidden="true">{x.id === 'f'
                                        ? <path d="M12 2.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM9.4 9.6h5.2l2.6 7.4h-2.9v4.5h-1.6V17h-1.4v4.5H9.7V17H6.8z" />
                                        : <path d="M12 2.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM7.2 9.6h9.6v6.6h-2.1v5.3h-1.9v-5.3h-1.6v5.3H9.3v-5.3H7.2z" />}</svg>
                                    <b>{x.name}</b>
                                </button>
                            ))}
                        </div>
                        <h3>Größe</h3>{chips(BODY.heights, body.height, (id) => applyBody({ height: id }))}
                        <h3>Statur</h3>{chips(BODY.builds, body.build, (id) => applyBody({ build: id }))}
                        <h3>Hautton</h3>{dots(BODY.skins, (c, i) => body.skin === i, (c, i) => applyBody({ skin: i }))}
                    </>)}

                    {stepKey === 'face' && (<>
                        <h3>Frisur</h3>{chips(BODY.hairStyles, body.hairStyle, (id) => applyBody({ hairStyle: id }))}
                        <h3>Haarfarbe</h3>{dots(BODY.hairCols, (c) => body.hairCol === c, (c) => applyBody({ hairCol: c }),
                            <button className={`wd-chip ${body.hairCol === null ? 'on' : ''}`} title="Haarfarbe wie beim gewählten Kopfteil" onClick={() => applyBody({ hairCol: null })}>wie Outfit</button>)}
                        {body.sex !== 'f' && <><h3>Bart</h3>{chips(BODY.beards, body.beard, (id) => applyBody({ beard: id }))}</>}
                    </>)}

                    {stepKey === 'head' && (<>
                        <div className="wd-chips">
                            <button className={`wd-chip ${body.hat !== false ? 'on' : ''}`} onClick={() => applyBody({ hat: true })}>mit Kopfbedeckung</button>
                            <button className={`wd-chip ${body.hat === false ? 'on' : ''}`} onClick={() => applyBody({ hat: false })}>ohne – Haare zeigen</button>
                        </div>
                        <div className={body.hat === false ? 'wd-dim' : ''}>
                            <h3>Mützen, Kappen, Helme</h3>
                            <div className="wd-grid">
                                {HATS.map(h => (
                                    <button key={h.id} className={`wd-card ${sel.hat === h.id ? 'on' : ''}`} onClick={() => apply({ ...sel, hat: sel.hat === h.id ? null : h.id })}>
                                        <i style={{ background: `linear-gradient(135deg, ${hex(h.headCol)} 0 58%, ${hex(h.headTrim)} 58% 100%)` }} />
                                        <span><b>{h.name}</b><small><Mark name={h.brand} />{h.brand} · {h.kind}</small></span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <h3>Brillen</h3>
                        <div className="wd-grid">
                            {SPECS.map(h => (
                                <button key={h.id} className={`wd-card ${sel.specs === h.id ? 'on' : ''}`} onClick={() => apply({ ...sel, specs: sel.specs === h.id ? null : h.id })}>
                                    <i style={{ background: h.lens === undefined ? 'rgba(255,255,255,0.08)' : `linear-gradient(135deg, ${hex(h.lens)} 0 58%, ${hex(h.strap)} 58% 100%)` }} />
                                    <span><b>{h.name}</b><small>{h.brand ? <><Mark name={h.brand} />{h.brand} · </> : null}{h.kind}</small></span>
                                </button>
                            ))}
                        </div>
                        <div className={body.hat === false ? 'wd-dim' : ''}>
                            <h3>Im Set aus einem Outfit</h3>
                            {slotCards('head', headKind)}
                        </div>
                    </>)}

                    {stepKey === 'top' && (<>
                        <div className="wd-grid">
                            {topModels().filter(o => isUnlocked(o, done) && (retro || !(o.retro || o.rare) || sel.top === o.id)).map(o => (
                                <button key={o.id} className={`wd-card ${sel.top === o.id ? 'on' : ''}`} onClick={() => apply({ ...sel, top: o.id })}>
                                    <i style={{ background: `linear-gradient(135deg, ${hex(o.jacket)} 0 52%, ${hex(o.yoke ?? o.under ?? o.panel)} 52% 78%, ${hex(o.trim)} 78% 100%)` }} />
                                    <span><b>{o.topName}</b><small><Mark name={o.brand} />{o.brand} · {o.kind}</small></span>
                                </button>
                            ))}
                            {!retro && <button className="wd-card more" onClick={() => setRetro(true)}><span><b>+ mehr zeigen</b><small>weitere Modelle und Klassiker</small></span></button>}
                        </div>
                    </>)}

                    {stepKey === 'pants' && slotCards('pants', (o) => (o.torso === 'suit' ? 'Rennhose' : o.fit === 'loose' ? 'Weite Hose' : o.fit === 'tight' ? 'Enge Hose' : 'Skihose'), (o) => o.brand)}
                    {stepKey === 'boots' && slotCards('boots', () => 'Skischuh', (o) => o.brand)}

                    {stepKey === 'ski' && (<>
                        <h3>Bauart – was der Ski kann</h3>
                        <div className="wd-types">
                            {SKI_TYPES.map(t => (
                                <button key={t.id} className={`wd-type ${skiType === t.id ? 'on' : ''}`} onClick={() => { setSelection(sel); setSkiType(t.id); setSkiT(t.id); }}>
                                    <b>{t.name}<em>Radius {t.r} m</em></b>
                                    {SKI_STATS.map(([k, n]) => (
                                        <span key={k} className="wd-stat"><small>{n}</small><i>{[1, 2, 3, 4, 5].map(q => <u key={q} className={q <= t.stats[k] ? 'on' : ''} />)}</i></span>
                                    ))}
                                </button>
                            ))}
                        </div>
                        <p className="wd-note"><b>{curType.name}:</b> {curType.best}</p>
                        <h3>Wachs</h3>
                        <div className="wd-wax">
                            <div className="wd-waxbar"><i style={{ width: Math.round(wax.fresh * 100) + '%' }} /></div>
                            <span>{wax.wax ? `${wax.wax.name} · noch ${Math.round(wax.fresh * 100)} % · Gleiten ${pct(wax.piste)} auf der Piste, ${pct(wax.powder)} im Neuschnee`
                                : `Ungewachst – der Belag läuft stumpf (Gleiten ${pct(wax.piste)}). Such dir ein Wachs aus.`}</span>
                        </div>
                        <div className="wd-grid one">
                            {WAXES.map(w => (
                                <button key={w.id} className={`wd-card ${wax.wax && wax.wax.id === w.id && wax.fresh > 0.98 ? 'on' : ''}`} onClick={() => { setSelection(sel); setWax(w.id); setWaxState(getWax()); }}>
                                    <span><b>{wax.wax && wax.wax.id === w.id ? 'Frisch wachsen: ' : ''}{w.name}</b>
                                        <small>Piste +{Math.round(w.glide * 100)} % · Neuschnee +{Math.round(w.powder * 100)} % · hält {(w.life / 1000).toLocaleString('de-DE')} km<br />{w.text}</small></span>
                                </button>
                            ))}
                        </div>
                        <h3>Marke</h3>
                        <div className="wd-grid small">
                            {SKI_BRANDS.map(b => (
                                <button key={b.id} className={`wd-card ${sel.ski === b.id ? 'on' : ''}`} onClick={() => apply({ ...sel, ski: b.id })}>
                                    <i style={{ background: `linear-gradient(135deg, ${hex(b.ski)} 0 58%, ${hex(b.skiTop)} 58% 100%)` }} />
                                    <span><b><Mark name={b.name} />{b.name}</b></span>
                                </button>
                            ))}
                        </div>
                        <h3>Dekor aus einem Outfit</h3>
                        {slotCards('ski', () => 'Ski', (o) => o.skiBrand)}
                    </>)}

                    {stepKey === 'sport' && (<>
                        <div className="wd-chips">
                            {SPORTS.filter(s => s.id !== 'alpin').map(s => <button key={s.id} className={`wd-chip ${sport === s.id ? 'on' : ''}`} onClick={() => setSport(s.id)}>{s.name}</button>)}
                        </div>
                        <p className="wd-note">{sportInfo.hint}</p>
                        {kitCards(SPORT_OUTFITS[sport], kit.id, pickKit, (o) => o.era)}
                        {sport === 'glider' && (<>
                            <h3>Schirm</h3>
                            {kitCards(CANOPIES, canopy, (id) => { setCanopy(id); setSportChoice('canopy', id); }, () => 'Gleitschirm')}
                        </>)}
                    </>)}
                </div>
                <div className="wd-nav">
                    <button className="wd-btn" disabled={step === 0} onClick={() => go(step - 1)}>Zurück</button>
                    {step < STEPS.length - 1
                        ? <button className="wd-btn main" onClick={() => go(step + 1)}>Weiter · {STEPS[step + 1].name}</button>
                        : <button className="wd-btn main" onClick={finish}>{welcome ? 'So fahre ich – los geht’s' : 'Fertig'}</button>}
                    {step < STEPS.length - 1 && <button className="wd-btn" onClick={finish}>Fertig</button>}
                </div>
            </div>
        </div>
    );
};

export default Wardrobe;
