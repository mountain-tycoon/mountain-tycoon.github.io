import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { makePlayerSkier } from '../../webgl/SkiFigure.js';
import { bodyModelOn } from '../../webgl/SkiBody.js';
import { OUTFITS, SLOTS, CATALOG, catItem, SPORTS, SPORT_OUTFITS, CANOPIES, SKI_TYPES, WAXES, getWax, setWax, getSkiType, setSkiType, getSelection, setSelection, presetSelection, composeOutfit,
    getSportChoice, setSportChoice, getCanopyChoice, isUnlocked, BODY, getBody, setBody, getLooks, setLooks, LOOKS_MAX } from '../../webgl/SkiOutfits.js';
import { dress, BRANDS } from '../../webgl/SkiCatalog.js';
import { MOODS, match, bestCol, colorsOf, makeLook } from '../../webgl/StyleAdvisor.js';
import Thumb from './WardrobeThumbs.jsx';
import { markPath } from '../../webgl/BrandMarks.js';
import { loadProgress } from '../../constants/campaign';
import './Wardrobe.css';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const SKI_STATS = [['turn', 'Wendigkeit'], ['speed', 'Tempo'], ['powder', 'Tiefschnee'], ['grip', 'Kantengriff']];

/**
 * Schritte des Editors. Je Schritt fährt die Kamera an das Körperteil heran:
 *   y = Blickhöhe, d = Abstand, h = Kamera über der Blickhöhe, face = Drehung der Figur (ohne Angabe dreht sie sich langsam)
 */
const STEPS = [
    { key: 'person', name: 'Person', title: 'Wer fährt?',              text: 'Zuerst die Person: Mann oder Frau, Größe, Statur und Hautton. Alles Weitere baut darauf auf.', cam: { y: 0.6, d: 3.5, h: 0.15 } },
    { key: 'face',  name: 'Gesicht',  title: 'Frisur und Gesicht',      text: 'Für diesen Schritt nimmt die Figur Helm und Brille ab.', cam: { y: 1.085, d: 1.0, h: 0.02, face: 0.3 } },
    { key: 'style', name: 'Stil',     title: 'Wähle einen Stil',        text: 'Sag, wonach dir ist – die Stilberatung stellt drei Looks zusammen, bei denen Schnitt und Farben zueinander passen.', cam: { y: 0.56, d: 3.7, h: 0.25 } },
    { key: 'head',  name: 'Kopf',     title: 'Kopf und Brille',         text: '', cam: { y: 1.08, d: 1.3, h: 0.03, face: 0.45 } },
    { key: 'top',   name: 'Oberteil', title: 'Oberteil',                text: '', cam: { y: 0.84, d: 1.9, h: 0.06, face: 0.35 } },
    { key: 'pants', name: 'Hose',     title: 'Hose',                    text: '', cam: { y: 0.42, d: 2.0, h: 0.06, face: 0.4 } },
    { key: 'boots', name: 'Schuhe',   title: 'Schuhe und Handschuhe',   text: '', cam: { y: 0.1, d: 1.5, h: 0.28, face: 0.7 } },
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
            if (ud.face) ud.face(t, { smile: 0.8 + 0.32 * Math.sin(t * 0.5) });             // lächelt und blinzelt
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

// Gruppen je Fach für die Auswahl nach Art
const groupOf = (slot, o) => {
    if (o.set) return 'Klassiker';
    if (slot === 'top') return { sweater: 'Strick', suit: 'Rennanzug', vest: 'Weste', tee: 'Shirt', shirt: 'Shirt' }[o.torso] || (o.fit === 'loose' ? 'Shell' : 'Jacke');
    if (slot === 'pants') return o.pantsPattern ? 'Muster' : o.fit === 'loose' ? 'Weit' : o.fit === 'tight' ? 'Eng' : 'Gerade';
    if (slot === 'hat') return { helmet: 'Helm', headband: 'Stirnband', trucker: 'Kappe', cap: 'Kappe' }[o.head] || 'Mütze';
    if (slot === 'specs') return o.eyes === 'none' ? 'Ohne' : o.eyes === 'goggles' ? 'Skibrille' : 'Sonnenbrille';
    return '';
};
const SLOT_NAME = { top: 'Oberteil', pants: 'Hose', hat: 'Kopf', specs: 'Brille', boots: 'Schuhe', glove: 'Handschuhe', ski: 'Ski' };
const ALL_SLOTS = Object.keys(SLOT_NAME);
/** Zweifarbiger Punkt einer Farbstellung. */
const duo = (slot, f) => { const c = colorsOf(slot, f), a = c[0] ?? 0x333842, b = c.find((q, i) => i > 0 && q !== a) ?? a; return `linear-gradient(135deg, ${hex(a)} 0 60%, ${hex(b)} 60% 100%)`; };
const verdict = (v) => (v > 0.84 ? 'passt perfekt' : v > 0.74 ? 'passt gut' : v > 0.6 ? 'geht zusammen' : 'gewagt');

/** Ein Look als kleines Bild: Kopf, Oberteil, Hose übereinander, Ski daneben. */
function LookThumb({ look }) {
    const f = (k) => dress(catItem(k, look[k].id), look[k].n);
    const topF = f('top'), pantsF = topF.one ? { ...topF, pants: topF.jacket, knee: topF.panel, fit: 'tight', pantsPattern: undefined } : look.pants && f('pants');
    return (
        <span className="wd-lt">
            {look.ski && <span className="ski"><Thumb slot="ski" f={f('ski')} size={92} /></span>}
            {pantsF && <span className="pants"><Thumb slot="pants" f={pantsF} size={56} /></span>}
            <span className="top"><Thumb slot="top" f={topF} size={62} /></span>
            {look.hat && <span className="hat"><Thumb slot="hat" f={f('hat')} size={30} /></span>}
            {look.boots && <span className="boots"><Thumb slot="boots" f={f('boots')} size={26} /></span>}
        </span>
    );
}

/** Regal eines Fachs: gewähltes Stück mit Farbstellungen, Filter nach Art und Marke, Karten mit Vorschaubild. */
function Shelf({ slot, items, curId, curN, worn, mood, onPick, none = null }) {
    const [grp, setGrp] = useState('fit'), [brand, setBrand] = useState(null);
    const cur = items.find(i => i.id === curId) || null, curF = cur ? dress(cur, curN) : null;
    const groups = [...new Set(items.map(i => groupOf(slot, i)))].filter(Boolean), brands = [...new Set(items.filter(i => i.brand && !i.set).map(i => i.brand))];
    const rated = items.map((it, i) => { const b = bestCol(slot, it, worn), tag = (it.tags || []).some(t => mood.includes(t)) ? 0.08 : 0; return { it, i, n: it.id === curId ? curN : b.n, s: b.score + tag }; });
    let list;
    if (brand) list = rated.filter(q => q.it.brand === brand);
    else if (grp === 'all') list = rated;
    else if (grp !== 'fit') list = rated.filter(q => groupOf(slot, q.it) === grp);
    else {
        // „Passt dazu": die besten – aber gemischt, je Marke und Art nicht zu viele
        const seenB = {}, seenG = {}; list = [];
        for (const q of rated.filter(x => !x.it.set && x.it.eyes !== 'none').sort((a, b) => b.s - a.s)) {
            const g = groupOf(slot, q.it) || q.it.id; if ((seenB[q.it.brand] || 0) >= 1 || (seenG[g] || 0) >= 3) continue;
            seenB[q.it.brand] = 1; seenG[g] = (seenG[g] || 0) + 1; list.push(q); if (list.length >= 9) break;
        }
    }
    const pickG = (g) => { setGrp(g); setBrand(null); };
    return (<>
        {cur && curF && (
            <div className="wd-hero">
                <Thumb slot={slot} f={curF} size={92} />
                <div>
                    <small>{cur.brand ? <><Mark name={cur.brand} />{cur.brand} · </> : null}{cur.kind}</small>
                    <b>{cur.name}</b>
                    {cur.text && <span>{cur.text}</span>}
                    {cur.cols && cur.cols.length > 1 ? (<>
                        <div className="wd-duos">{cur.cols.map((c, i) => <button key={c.name} className={i === curN ? 'on' : ''} title={c.name} aria-label={c.name} onClick={() => onPick(cur.id, i)}><i style={{ background: duo(slot, dress(cur, i)) }} /></button>)}</div>
                        <em>{cur.cols[curN]?.name} · {verdict(match(slot, colorsOf(slot, curF), worn))}</em>
                    </>) : <em>{cur.set ? `aus dem Outfit „${cur.set}“` : verdict(match(slot, colorsOf(slot, curF), worn))}</em>}
                </div>
            </div>
        )}
        <div className="wd-row">
            <button className={`wd-chip ${grp === 'fit' && !brand ? 'on' : ''}`} onClick={() => pickG('fit')}>Passt dazu</button>
            <button className={`wd-chip ${grp === 'all' && !brand ? 'on' : ''}`} onClick={() => pickG('all')}>Alle {items.length}</button>
            {groups.length > 1 && groups.map(g => <button key={g} className={`wd-chip ${grp === g && !brand ? 'on' : ''}`} onClick={() => pickG(g)}>{g}</button>)}
        </div>
        <div className="wd-row brands">
            {brands.map(b => <button key={b} className={`wd-brand ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? null : b)}><Mark name={b} />{b}</button>)}
        </div>
        {brand && <p className="wd-note"><b>{brand}:</b> {BRANDS[brand] || 'Aus kleiner Serie.'}</p>}
        <div className="wd-shelf">
            {none}
            {list.map(({ it, n }) => (
                <button key={it.id} className={`wd-item ${it.id === curId ? 'on' : ''}`} onClick={() => onPick(it.id, n)}>
                    <Thumb slot={slot} f={dress(it, n)} size={74} />
                    <b>{it.name}</b>
                    <small>{it.brand ? <><Mark name={it.brand} />{it.brand}</> : it.kind}</small>
                    {it.cols && it.cols.length > 1 && <span className="wd-mini">{it.cols.map((c, i) => <i key={c.name} style={{ background: duo(slot, dress(it, i)) }} />)}</span>}
                </button>
            ))}
        </div>
    </>);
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
    const [tab, setTab] = useState({ head: 'hat', boots: 'boots' });           // Schritte mit zwei Regalen
    const [past, setPast] = useState([]);                   // Rückgängig
    // Stilberatung: Stimmung, Marke, was bleiben soll, und die drei Vorschläge
    const [mood, setMood] = useState(null), [lookBrand, setLookBrand] = useState(null), [keep, setKeep] = useState([]), [ideas, setIdeas] = useState([]);
    const [mine, setMine] = useState(() => getLooks());
    const [seen, setSeen] = useState(() => new Set([0]));
    const lockNote = (o) => (o.unlock === 1 ? 'nach dem 1. Level' : `nach ${o.unlock} Leveln`);
    // was die Bühne gerade zeigen soll (der Bildtakt liest es)
    const viewRef = useRef({ step: 0, sport: 'alpin', id: '', rev: 0, sel, body });
    const stepKey = STEPS[step].key;
    useEffect(() => {
        const v = viewRef.current; v.step = step; v.sport = stepKey === 'sport' ? sport : 'alpin'; v.id = choice[sport] || ''; v.sel = sel; v.body = body; v.rev++;
    }, [step, stepKey, sport, choice, sel, body, skiType]);

    useEffect(() => (canvasRef.current ? runStage(canvasRef.current, rootRef.current, panelRef.current, viewRef) : undefined), []);

    const apply = (next) => { setPast([...past.slice(-19), sel]); setSel(next); setSelection(next); };
    const undo = () => { const l = past[past.length - 1]; setPast(past.slice(0, -1)); if (l) { setSel(l); setSelection(l); } };
    const cw = sel.cw || {};
    const pool = Object.fromEntries(ALL_SLOTS.map(k => [k, CATALOG[k].filter(o => isUnlocked(o, done))]));
    const outfitNow = composeOutfit(sel, 'alpin', null, { ...body, hat: true });
    const worn = Object.fromEntries(ALL_SLOTS.map(k => [k, colorsOf(k, outfitNow)]));
    const pick = (slot, id, n) => { const next = { ...sel, [slot]: id, cw: { ...cw, [slot]: n } }; apply(next); };
    const topIt = catItem('top', sel.top), curTags = topIt?.tags || [];
    const shelf = (slot, none = null) => <Shelf key={slot} slot={slot} items={pool[slot]} curId={sel[slot]} curN={cw[slot] || 0} worn={worn} mood={curTags} none={none} onPick={(id, n) => pick(slot, id, n)} />;
    // Vorschläge der Stilberatung
    const suggest = (m, b, k = keep) => {
        const kept = Object.fromEntries(k.filter(q => sel[q]).map(q => [q, { id: sel[q], n: cw[q] || 0 }])), out = [], last = [];
        const free = Object.fromEntries(ALL_SLOTS.map(q => [q, pool[q].filter(o => !o.set)]));
        for (const q of Object.keys(kept)) if (!free[q].some(o => o.id === kept[q].id)) { const it = catItem(q, kept[q].id); if (it) free[q] = [...free[q], it]; }
        for (let i = 0; i < 3; i++) { const l = makeLook(free, { mood: m, brand: b, keep: kept, last }); out.push(l); last.push(...Object.values(l).map(q => q.id)); }
        setMood(m); setLookBrand(b); setIdeas(out);
    };
    const wear = (l) => apply({ ...sel, ...Object.fromEntries(ALL_SLOTS.map(k => [k, l[k] && !(keep.includes(k) && !sel[k]) ? l[k].id : sel[k]])), cw: { ...cw, ...Object.fromEntries(ALL_SLOTS.filter(k => l[k]).map(k => [k, l[k].n])) } });
    const isWorn = (l) => ALL_SLOTS.every(k => !l[k] || (sel[k] === l[k].id && (cw[k] || 0) === l[k].n));
    const saveLook = () => { const next = [{ ...sel, cw: { ...cw } }, ...mine].slice(0, LOOKS_MAX); setMine(next); setLooks(next); };
    const dropLook = (i) => { const next = mine.filter((_, q) => q !== i); setMine(next); setLooks(next); };
    const whole = OUTFITS.find(o => SLOTS.every(sl => sel[sl.key] === o.id) && !sel.hat && !sel.specs && !sel.glove) || null;
    const kit = stepKey === 'sport' ? (SPORT_OUTFITS[sport].find(o => o.id === choice[sport]) || SPORT_OUTFITS[sport][0]) : null;
    const sportInfo = SPORTS.find(s => s.id === sport);
    const colName = (it, n) => (it && it.cols && it.cols[n] ? it.cols[n].name : '');
    const title = kit ? kit.name : whole ? whole.name : [topIt?.name, colName(topIt, cw.top || 0)].filter(Boolean).join(' · ');
    const skiName = catItem('ski', sel.ski)?.brand || 'Gipfelwerk';
    const sub = kit ? <>{sportInfo.name} · {kit.era}</>
        : <><Mark name={topIt?.brand} />{topIt?.brand} · Ski <Mark name={skiName} />{skiName}</>;
    const pickKit = (id) => { setChoice({ ...choice, [sport]: id }); setSportChoice(sport, id); };
    const curType = SKI_TYPES.find(t => t.id === skiType) || SKI_TYPES[0];
    const pct = (f) => (f >= 1 ? '+' : '−') + Math.abs(Math.round((f - 1) * 100)) + ' %';
    const finish = () => { setSelection(sel); onDone?.(); };
    const go = (n) => { const k = Math.max(0, Math.min(STEPS.length - 1, n)); setStep(k); setSeen(new Set([...seen, k])); if (panelRef.current) panelRef.current.querySelector('.wd-body')?.scrollTo?.(0, 0); };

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

                    {stepKey === 'style' && (<>
                        <div className="wd-moods">
                            {MOODS.map(m => <button key={m.id} className={mood === m.id ? 'on' : ''} onClick={() => suggest(m.id, null)}><b>{m.name}</b><small>{m.text}</small></button>)}
                        </div>
                        <div className="wd-row brands">
                            {[...new Set(CATALOG.top.filter(o => !o.set && o.brand).map(o => o.brand))].map(b => <button key={b} className={`wd-brand ${lookBrand === b ? 'on' : ''}`} onClick={() => suggest(null, lookBrand === b ? null : b)}><Mark name={b} />{b}</button>)}
                        </div>
                        <div className="wd-row"><small className="wd-lab">Behalten</small>
                            {ALL_SLOTS.map(k => <button key={k} className={`wd-chip ${keep.includes(k) ? 'on' : ''}`} onClick={() => { const next = keep.includes(k) ? keep.filter(q => q !== k) : [...keep, k]; setKeep(next); if (ideas.length) suggest(mood, lookBrand, next); }}>{SLOT_NAME[k]}</button>)}
                        </div>
                        {ideas.length > 0 && (
                            <div className="wd-looks">
                                {ideas.map((l, i) => (
                                    <button key={i} className={`wd-look ${isWorn(l) ? 'on' : ''}`} onClick={() => wear(l)}>
                                        <LookThumb look={l} />
                                        <b>{catItem('top', l.top.id)?.name}</b><small>{colName(catItem('top', l.top.id), l.top.n) || 'Klassiker'}</small>
                                    </button>
                                ))}
                            </div>
                        )}
                        <button className="wd-btn main wd-wide" onClick={() => suggest(mood, lookBrand)}>{ideas.length ? 'Drei neue Vorschläge' : 'Überrasch mich'}</button>
                        <h3>Meine Looks</h3>
                        <div className="wd-looks">
                            {mine.length < LOOKS_MAX && <button className="wd-look add" onClick={saveLook}><i>+</i><b>Aktuellen merken</b><small>{mine.length} von {LOOKS_MAX}</small></button>}
                            {mine.map((m, i) => {
                                const l = Object.fromEntries(ALL_SLOTS.filter(k => m[k] && catItem(k, m[k])).map(k => [k, { id: m[k], n: (m.cw || {})[k] || 0 }]));
                                return (
                                    <div key={i} className="wd-look">
                                        <button className="wd-lookb" onClick={() => apply({ ...sel, ...m, cw: { ...(m.cw || {}) } })}><LookThumb look={l} /><b>{catItem('top', m.top)?.name || 'Look'}</b><small>anziehen</small></button>
                                        <button className="wd-x" title="Look löschen" aria-label="Look löschen" onClick={() => dropLook(i)}>×</button>
                                    </div>
                                );
                            })}
                        </div>
                        <h3>Fertige Outfits von 1935 bis heute</h3>
                        {kitCards(OUTFITS, whole?.id, (id) => apply({ ...sel, ...presetSelection(id) }), (o) => <><Mark name={o.brand} />{o.brand} · {o.era}</>)}
                    </>)}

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
                        <div className="wd-tabs">{[['hat', 'Kopfbedeckung'], ['specs', 'Brille']].map(([k, n]) => <button key={k} className={tab.head === k ? 'on' : ''} onClick={() => setTab({ ...tab, head: k })}>{n}</button>)}</div>
                        {tab.head === 'hat' ? shelf('hat', (
                            <button className={`wd-item ${body.hat === false ? 'on' : ''}`} onClick={() => applyBody({ hat: body.hat === false })}><span className="wd-none">Haare</span><b>{body.hat === false ? 'Wieder aufsetzen' : 'Ganz ohne'}</b><small>{body.hat === false ? 'Kopf bedecken' : 'Frisur zeigen'}</small></button>
                        )) : shelf('specs')}
                    </>)}

                    {stepKey === 'top' && shelf('top')}

                    {stepKey === 'pants' && (topIt?.one
                        ? <p className="wd-note"><b>{topIt.name}</b> ist ein Einteiler – die Hose gehört dazu. Mit einem anderen Oberteil kannst du hier wieder wählen.</p>
                        : shelf('pants'))}

                    {stepKey === 'boots' && (<>
                        <div className="wd-tabs">{[['boots', 'Skischuhe'], ['glove', 'Handschuhe']].map(([k, n]) => <button key={k} className={tab.boots === k ? 'on' : ''} onClick={() => setTab({ ...tab, boots: k })}>{n}</button>)}</div>
                        {shelf(tab.boots)}
                    </>)}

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
                        <h3>Marke und Dekor</h3>
                        {shelf('ski')}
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
                    <button className="wd-btn round" disabled={!past.length} onClick={undo} title="Letzte Wahl rückgängig machen" aria-label="Rückgängig"><svg viewBox="0 0 24 24"><path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" /></svg></button>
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
