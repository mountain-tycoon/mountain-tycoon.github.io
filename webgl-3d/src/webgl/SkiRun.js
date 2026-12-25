// ============================================================
// SELBST FAHREN: der Spieler steuert einen eigenen Skifahrer durch
// sein Skigebiet. Die Kamera hängt hinter der Figur; die Simulation
// (Gäste, Lifte, Wetter) läuft dabei weiter.
//
// Maße: eine Kachel ist eine Welt-Einheit, die Figur gut eine Einheit
// hoch. Die Gäste fahren höchstens 12 Einheiten je Sekunde – daran sind
// Tempo, Kurvenradius und Bremsweg hier ausgerichtet.
// ============================================================
import * as THREE from 'three';
import { makeDuelTrack, createDuelRival } from './Duel3D.js';
import { TAUNT } from '../constants/rival.js';
import { HILL, inrunY, inrunSlope, landY, jumpMeters } from './SkiJump3D.js';
import { makePlayerSkier, PLAYER_SCALE } from './SkiFigure.js';
import { selectionKey, composeOutfit, getSkiType, getWax, addWaxWear } from './SkiOutfits.js';
import { createSkiSound } from './SkiSound.js';
import { powder, grain, puffQuality, clearSnowPuffs, downwash, setMine } from './Puffs3D.js';
import { makeCanopy } from './Paraglider3D.js';
import { canopyColors } from './SkiOutfits.js';
import { makeCockpit } from './Cockpit3D.js';
import { createTumble } from './SkiTumble.js';

const G = 8.4;              // Hangabtrieb
const FALL = 15;            // Fallbeschleunigung im Sprung
const V_MAX = 26;
const KMH = 6;              // Anzeige: Einheiten je Sekunde -> km/h
const GROUND_LIFTS = ['tbar', 'platter', 'carpet'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * deps:
 *   scene, camera, dom  (dom = Zeichenfläche: Umsehen in der Kabine)
 *   surfaceAt(wx, wz)   Höhe der Schneedecke        solidAt(wx, wz)  dazu Felsblöcke
 *   half, tile          halbe Kartenbreite, Kachelgröße
 *   lcAt(gx, gy)        Bodenart (1/5/6 Wald, 2 Wasser, 3 Fels)
 *   hasSnowAt(gx, gy)   liegt eine fahrbare Decke?
 *   isBuilt(gx, gy)     steht hier ein Gebäude?
 *   routes()            Lifte und Pisten des Gebiets
 *   runAt(wx, wz)       Anlage an dieser Stelle (Kicker, Funpark, Halfpipe, Rennstrecke) oder null
 *   huts()              Einkehrmöglichkeiten: [{ x, z, name }]
 *   loipeAt(wx, wz)     liegt hier eine Loipe?
 *   loipeTrack(wx, wz)  nächster Punkt der Loipenachse: { ang, x, z, end } (Skating lenkt von selbst)
 *   launches()          Gleitschirm-Startplätze: [{ x, z }]
 *   rinkAt(wx, wz)      Eisbahn an dieser Stelle: { rink, lx, lz, c, s, inside, zone, y } (siehe IceRink3D.js)
 *   ranges()            Biathlon-Schießstände: [{ x, z, obj }] (obj.userData.shoot, siehe Biathlon3D.js)
 *   touch()             Bedienung mit dem Finger? (für die Hinweistexte)
 *   onState(info)       Meldung ans HUD (mehrmals je Sekunde), null = beendet
 */
export function createSkiRun(deps) {
    const { scene, camera, dom, surfaceAt, solidAt, half, tile, lcAt, hasSnowAt, isBuilt, routes } = deps;
    let onState = deps.onState || null;

    let on = false;
    let mesh = null, meshOutfit = '';
    // Kleidung und Ausrüstung richten sich nach der Sportart: Alpin, Langlauf (Loipe, Schießstand),
    // Eishockey (Eisbahn), Gleitschirm. Gewechselt wird, sobald die Figur die Sportart wechselt.
    let sport = 'alpin', sportT = 0;
    const dress = (sp) => {
        const key = sp + ':' + selectionKey(undefined, sp);
        if (mesh && meshOutfit === key) return;
        const old = mesh;
        mesh = makePlayerSkier(composeOutfit(undefined, sp)); meshOutfit = key; skiT = getSkiType(); wax = getWax();
        mesh.scale.setScalar(PLAYER_SCALE);
        if (old) {
            mesh.position.copy(old.position); mesh.rotation.copy(old.rotation); mesh.visible = old.visible;
            if (old.parent) { old.parent.add(mesh); old.removeFromParent(); }
            old.traverse(o => { o.geometry?.dispose?.(); });
        }
    };
    const pos = new THREE.Vector3();
    let th = 0;                 // Fahrtrichtung: (sin th, cos th) in der Ebene
    let v = 0;                  // Tempo entlang der Fahrtrichtung
    let vy = 0, air = false;    // Sprung
    let walking = false;        // kein Schnee: zu Fuß, Ski auf der Schulter
    let striding = false;       // geht gerade Schritt für Schritt (auch auf Ski, im Stand oder bergauf)
    let lastGround = 0;
    let steerS = 0, tuckS = 0, brakeS = 0;
    let asS = 0, raceS = 0, punchGate = -1;                      // Rennen: Lenkung der Lenkhilfe als Lenkausschlag (für Schräglage und Staub), Rennhaltung 0…1, Tor des laufenden Stangenschlags
    let wildS = 0, wildLast = 0, punch = 0, punchL = false;      // Slalom: wildes Lenken (0…1); Schlag gegen die Kippstange (1 → 0) und mit welcher Hand
    let stopS = 0, stopSide = 1;            // Querstopp: Ski quer zur Fahrt (0…1) und nach welcher Seite
    let camTh = 0;
    const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
    let ride = null;            // laufende Liftfahrt
    let lookYaw = 0, lookPitch = 0;      // Blick aus der Kabine (ziehen = umsehen)
    const NEAR0 = camera.near;
    const _seat = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
    let stride = 0;             // Schrittphase beim Gehen
    // ===== CARVING =====
    // Jeder Ski hat einen Taillierungsradius. Aufgekantet schneidet er Bögen etwa zwischen dem halben und dem
    // 1,7-fachen davon: dann läuft er auf der Kante (kaum Tempoverlust, tiefe Schräglage, zwei feine Linien im Schnee).
    // Will man enger herum, als er schneiden kann, rutscht er (bremst, staubt, breite Spur); ist der Bogen bei hohem
    // Tempo viel weiter als sein Radius, wird er unruhig. Wie eng man überhaupt drehen kann, bleibt fast gleich
    // (`agile`) – die Rennstrecke ist darauf abgestimmt.
    const M_U = 10 / KMH;       // Meter je Welteinheit (1 Einheit/s = 6 km/h)
    let skiT = getSkiType(), carveS = 0, skidS = 0, flutS = 0, turnR = 0;
    // Wachs (SkiOutfits.js, `WAXES`): frisch gewachst gleitet der Ski besser; die gefahrenen Meter werden gesammelt und alle 250 m gespeichert
    let wax = getWax(), waxM = 0;
    let edgeSide = 0, hop = 0;  // Kantenwechsel: kurzes Entlasten zwischen zwei Schwüngen
    let airT = 0, squat = 0;    // Flugzeit und Abfedern bei der Landung
    let fov0 = camera.fov, camRoll = 0;
    // Schleppbügel: Querholz hinter der Hüfte und das Zugseil hinauf zur Klemme am Förderseil.
    // (Der Bügel des Anlagenmodells liegt auf Schneehöhe und ist aus der Nähe nicht zu erkennen.)
    const tow = new THREE.Group();
    const towMat = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.3 });
    const towBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 }));
    const towRope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), towMat);
    // Tellerlift: statt des Querholzes eine Stange mit Teller, die man zwischen die Beine nimmt
    const towDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 14), new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.7 }));
    tow.add(towBar); tow.add(towDisc); tow.add(towRope); tow.visible = false;
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
    const placeTow = (c, platter) => {
        const dx = Math.sin(th), dz = Math.cos(th);
        c.mesh.getWorldPosition(_b);
        towBar.visible = !platter; towDisc.visible = !!platter;
        if (platter) {
            // Teller hinter dem Gesäß (Fläche in Fahrtrichtung), die Stange läuft zwischen den Beinen nach vorn oben
            _a.set(pos.x - dx * 0.17, pos.y + 0.44 * PLAYER_SCALE, pos.z - dz * 0.17);
            towDisc.position.copy(_a); towDisc.rotation.set(Math.PI / 2 - 0.25, th, 0, 'YXZ');
            _a.x += dx * 0.05; _a.z += dz * 0.05;
        } else {
            // Bügel quer hinter dem Gesäß, Seil von dort schräg nach vorn oben
            _a.set(pos.x - dx * 0.13, pos.y + 0.5 * PLAYER_SCALE, pos.z - dz * 0.13);
            towBar.position.copy(_a); towBar.rotation.set(0, th, 0);
        }
        towRope.position.copy(_a).add(_b).multiplyScalar(0.5);
        towRope.scale.set(platter ? 1.6 : 1, Math.max(0.1, _a.distanceTo(_b)), platter ? 1.6 : 1);   // Stange etwas kräftiger als das Seil
        towRope.quaternion.setFromUnitVectors(_up, _b.sub(_a).normalize());
        tow.visible = true;
    };

    // ===== KABINE VON INNEN =====
    // Für die eigene Fahrt wird die Kabine von innen hell ausgekleidet (Seilbahnen: Cabins3D.js, Züge: fitBigCabin).
    const cabinIn = new THREE.Group();
    const linerMat = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, emissive: 0x6a665e, roughness: 0.9, side: THREE.DoubleSide });   // leuchtet leicht: von unten fällt kaum Licht darauf
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffe2a8, emissiveIntensity: 0.9, roughness: 0.6 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, side: THREE.DoubleSide });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x33373d, emissive: 0x14161a, roughness: 0.95, side: THREE.DoubleSide });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, emissive: 0x4c4f54, roughness: 0.85, side: THREE.DoubleSide });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe0b23a, emissive: 0x3a2c08, roughness: 0.45, metalness: 0.3 });
    // Züge: ganzer Innenraum – Boden, Decke mit Lichtbändern, Brüstung unter und Blende
    // über dem Fensterband, Säulen zwischen den Scheiben, Haltestangen. Von außen sind die Kabinen geschlossene Körper;
    // ohne das sähe man von innen durch sie hindurch und stünde scheinbar im Freien.
    const fitBigCabin = (car, bx) => {
        const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); cabinIn.add(m); return m; };
        const y0 = bx.y - bx.h / 2 + 0.02, y1 = bx.y + bx.h / 2 - 0.03;            // Boden, Decke
        const wLo = bx.winY - bx.winH / 2, wHi = bx.winY + bx.winH / 2;
        {
            const w = bx.w * 0.94, d = bx.d * 0.985;
            add(new THREE.BoxGeometry(w, 0.02, d), floorMat, 0, y0, 0);
            add(new THREE.BoxGeometry(w, 0.02, d), linerMat, 0, y1, 0);
            for (const sx of [-1, 1]) {
                add(new THREE.BoxGeometry(w * 0.05, 0.008, d * 0.8), lampMat, sx * w * 0.22, y1 - 0.016, 0);
                // Seitenwände: Brüstung unten, Blende oben, Säulen zwischen den Scheiben
                add(new THREE.BoxGeometry(0.02, wLo - y0, d), wallMat, sx * w / 2, (wLo + y0) / 2, 0);
                add(new THREE.BoxGeometry(0.02, y1 - wHi, d), wallMat, sx * w / 2, (y1 + wHi) / 2, 0);
                for (let k = 0; k <= bx.panes; k++) add(new THREE.BoxGeometry(0.03, wHi - wLo, 0.06), frameMat, sx * w / 2, bx.winY, -d / 2 + d * k / bx.panes);
                add(new THREE.BoxGeometry(0.025, 0.025, d * 0.92), poleMat, sx * (w / 2 - 0.07), wLo + 0.03, 0);       // Handlauf an der Brüstung
                add(new THREE.BoxGeometry(0.022, 0.022, d * 0.8), poleMat, sx * w * 0.2, y1 - 0.14, 0);                 // Haltestange unter der Decke
                for (const sz of [-0.3, 0, 0.3]) add(new THREE.BoxGeometry(0.014, 0.12, 0.014), poleMat, sx * w * 0.2, y1 - 0.08, sz * d);
                // Stirnwände
                add(new THREE.BoxGeometry(w, wLo - y0, 0.02), wallMat, 0, (wLo + y0) / 2, sx * d / 2);
                add(new THREE.BoxGeometry(w, y1 - wHi, 0.02), wallMat, 0, (y1 + wHi) / 2, sx * d / 2);
                for (const ex of [-1, 1]) add(new THREE.BoxGeometry(w * 0.1, wHi - wLo, 0.03), frameMat, ex * w * 0.45, bx.winY, sx * d / 2);
            }
            // zwei Haltestangen vom Boden zur Decke
            for (const sz of [-0.22, 0.22]) add(new THREE.CylinderGeometry(0.02, 0.02, y1 - y0, 8), poleMat, 0, (y0 + y1) / 2, sz * d);
        }
        car.mesh.add(cabinIn);
    };
    const fitCabin = (car) => {
        cabinIn.clear();
        // Umlauf- und Pendelbahnen: der Bausatz kleidet seine eigene Hülle von innen aus (Cabins3D.js)
        if (car.mesh.userData.cabinFit) { cabinIn.add(car.mesh.userData.cabinFit({ wall: wallMat, liner: linerMat, floor: floorMat, frame: frameMat, lamp: lampMat, pole: poleMat })); car.mesh.add(cabinIn); return; }
        if (car.mesh.userData.cabinBox) { fitBigCabin(car, car.mesh.userData.cabinBox); return; }
    };

    // ===== SKISPUREN =====
    // Zwei schmale Bänder hinter den Skiern, die letzten gut hundert Meter weit.
    const TR_N = 240, TR_STEP = 0.4;
    const trPos = new Float32Array(TR_N * 4 * 3).fill(-1e5);
    const trGeo = new THREE.BufferGeometry();
    trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
    {
        const idx = [];
        for (let i = 0; i < TR_N - 1; i++) for (const o of [0, 2]) {
            const a = i * 4 + o, b = a + 1, c = a + 4, d = a + 5;
            idx.push(a, c, b, b, c, d);
        }
        trGeo.setIndex(idx);
    }
    const trail = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0x8fa3bf, transparent: true, opacity: 0.3, depthWrite: false,
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    trail.frustumCulled = false;
    let trLast = null, trGap = true;
    const clearTrail = () => { trPos.fill(-1e5); trGeo.attributes.position.needsUpdate = true; trLast = null; trGap = true; };
    /** Spur fortschreiben; `draw` = die Ski liegen gerade im Schnee. */
    const stepTrail = (draw, spread = 0.087 * PLAYER_SCALE, width = null) => {
        if (trLast && Math.hypot(pos.x - trLast.x, pos.z - trLast.z) < TR_STEP) return;
        trLast = { x: pos.x, z: pos.z };
        trPos.copyWithin(0, 12);                                   // ältesten Abschnitt fallen lassen
        const o = (TR_N - 1) * 12, rx = Math.cos(th), rz = -Math.sin(th);
        const half = draw ? (width ?? 0.04 + 0.05 * deepS) : 0;               // Breite 0 = Lücke (Sprung, zu Fuß); im Tiefschnee eine breite Furche
        if (!draw || trGap) {
            // nach einer Lücke: vorletzte Reihe an dieselbe Stelle legen, damit kein Band quer durchs Bild läuft
            for (let k = 0; k < 4; k++) { trPos[o - 12 + k * 3] = pos.x; trPos[o - 12 + k * 3 + 1] = pos.y; trPos[o - 12 + k * 3 + 2] = pos.z; }
        }
        let k = 0;
        for (const side of [-1, 1]) for (const e of [-1, 1]) {
            const off = side * spread + e * half;
            const x = pos.x + rx * off, z = pos.z + rz * off;
            trPos[o + k * 3] = x; trPos[o + k * 3 + 1] = surfaceAt(x, z) + 0.05; trPos[o + k * 3 + 2] = z;
            k++;
        }
        trGap = !draw;
        trGeo.attributes.position.needsUpdate = true;
    };

    // ===== SCHNEESTAUB =====
    // Zwei Sorten aus Puffs3D.js: feiner Staub (`powder`), der wächst und verweht, und einzelne Körner (`grain`), die in kurzen
    // Bögen wegspritzen. Beim Fahren ein feiner Schleier, in der Kurve und beim Bremsen eine FLACHE Fahne zur Außenseite.
    let dustAcc = 0;
    const stepDust = (dt, amount, side) => {
        const dx = Math.sin(th), dz = Math.cos(th), r = Math.random, sharp = raceS * Math.min(1, Math.abs(steerS + asS));
        dustAcc = Math.min(40, dustAcc + amount * dt * 0.8 * puffQuality());
        while (dustAcc >= 1) {
            dustAcc -= 1;
            const sp = (r() - 0.5) * (0.5 + deepS * 0.9), x = pos.x - dx * 0.3 - dz * sp, z = pos.z - dz * 0.3 + dx * sp;
            // ein Teil der Fahrt bleibt im Staub, dazu seitlich weg (Kurvenaußenseite) – flach über dem Schnee, kaum nach oben
            const out = side * (1.6 + r() * 2.4) + (r() - 0.5) * 0.9, fw = v * (0.25 + r() * 0.2), wide = 1 + deepS * 0.6;
            // im Tiefschnee steht die Fahne länger und etwas höher (höchstens hüfthoch – höher wirkte wie eine Fontäne)
            const up = 0.15 + r() * 0.45 + Math.abs(side) * (0.25 + deepS * 1.0) + deepS * (0.25 + r() * 0.6);
            if (r() < 0.62) powder(x, pos.y + 0.05, z, dx * fw + dz * out * wide, up, dz * fw - dx * out * wide, (0.55 + r() * 0.65) * (1 + deepS), 0.2 + r() * 0.24 + deepS * 0.34 + sharp * 0.12, 0.32 + deepS * 0.1 + sharp * 0.08);
            else grain(x, pos.y + 0.04, z, dx * fw * 1.15 + dz * out * 1.25, up * 1.5 + r() * 0.5, dz * fw * 1.15 - dx * out * 1.25, 0.35 + r() * 0.3, 0.014 + r() * 0.02);
        }
    };
    /** Power Carve: die Innenhand schleift durch den Schnee – kleine, flache Fahne an der Hand. */
    const _hand = new THREE.Vector3();
    const handDust = (dt) => {
        const hands = mesh.userData.hands; if (!hands || pcS < 0.2) { pcBend += (1.15 - pcBend) * Math.min(1, dt * 3); return; }
        hands[steerS > 0 ? 0 : 1].getWorldPosition(_hand);
        const gy = surfaceAt(_hand.x, _hand.z); pcGap = _hand.y - gy;
        pcBend = clamp(pcBend + (0.04 - pcGap) * 16 * dt, 0.55, 2.4);                     // der Arm bleibt GESTRECKT – er wird so weit abgespreizt, dass die Hand den Schnee gerade streift
        if (pcGap > 0.3) return;       // Hand noch zu hoch über dem Schnee
        const dx = Math.sin(th), dz = Math.cos(th), sd = steerS > 0 ? 1 : -1;
        pcAcc += dt * 70 * pcS;
        while (pcAcc >= 1) {
            pcAcc -= 1;
            const r = Math.random, x = _hand.x + (r() - 0.5) * 0.15, z = _hand.z + (r() - 0.5) * 0.15, fw = v * (0.35 + r() * 0.25), out = sd * (0.4 + r() * 1.1);
            if (r() < 0.55) powder(x, gy + 0.04, z, dx * fw + dz * out, 0.2 + r() * 0.35, dz * fw - dx * out, 0.4 + r() * 0.4, 0.2 + r() * 0.16, 0.3);
            else grain(x, gy + 0.03, z, dx * fw + dz * out, 0.4 + r() * 0.6, dz * fw - dx * out, 0.35, 0.02);
        }
    };
    /** Schneewolke auf einen Schlag (Landung nach einem Sprung). */
    const burstDust = (n) => {
        const r = Math.random; n = Math.ceil(n * puffQuality());
        for (let j = 0; j < n; j++) {
            const a = r() * Math.PI * 2, sp = 1 + r() * 2.6, cx = Math.cos(a) * sp + Math.sin(th) * v * 0.3, cz = Math.sin(a) * sp + Math.cos(th) * v * 0.3;
            if (r() < 0.6) powder(pos.x, pos.y + 0.08, pos.z, cx, 0.3 + r() * 0.7, cz, 0.6 + r() * 0.7, 0.4 + r() * 0.4, 0.34);
            else grain(pos.x, pos.y + 0.06, pos.z, cx * 1.1, 0.8 + r() * 1.3, cz * 1.1, 0.4 + r() * 0.35, 0.018 + r() * 0.02);
        }
    };
    const clearDust = () => { dustAcc = 0; clearSnowPuffs(); };
    let offer = null;           // Lift, in den man gerade einsteigen könnte
    let hutOffer = null;        // Hütte in Reichweite
    let rest = null;            // Einkehr: { name, a } – die Kamera kreist um die Terrasse
    let jump = null;            // laufender Sprung: Drehung und Salto (vom Spieler gesteuert), Halfpipe-Hilfe
    let curRun = null;          // Anlage, auf der man gerade ist
    let roughS = 0, roughGoal = 0, roughT = 0;   // zerfahrene Piste unter den Ski (0…1)
    let crashT = 0;             // gestürzt: so lange liegt die Figur im Schnee
    // Wilde Stürze (SkiTumble.js): ab WIPE_V überschlägt sich die Figur, statt nur umzufallen
    const WIPE_V = 4, _wv = new THREE.Vector3();
    const tumble = createTumble({ scene, surfaceAt: (x, z) => surfaceAt(x, z), blockedAt: (x, z) => blockedAt(x, z), solidHit: deps.solidHit,
        onImpact: (st) => { burstDust(Math.min(90, 18 + st * 8)); sound.thump(Math.min(1, st / 8)); camKick = Math.max(camKick, Math.min(1, st / 7)); } });
    /** Sturz mit Tempo `v0`; (nx, nz) = Richtung weg vom Hindernis, falls es eines gab. */
    const wipe = (v0, nx, nz) => {
        const ud = mesh.userData;
        if (v0 < WIPE_V || ud.carrying || ud.onIce || ice) return false;
        let vx = Math.sin(th) * v0, vz = Math.cos(th) * v0;
        if (nx !== undefined) { const vn = vx * nx + vz * nz; if (vn < 0) { vx -= 1.4 * vn * nx; vz -= 1.4 * vn * nz; } vx *= 0.75; vz *= 0.75; }
        tumble.start(mesh, pos, _wv.set(vx, Math.max(0, vy), vz), th, PLAYER_SCALE);
        return true;
    };
    const CRASH_V = 5.5;        // ab diesem Tempo auf einen Baum oder eine Stütze zu gibt es einen Sturz
    let pcT = 0, pcS = 0, pcAcc = 0, pcM = 0, pcGap = 0, pcBend = 1.15;
    let miniTips = 0, brT = 0;                 // wie lange Bremsen schon gedrückt ist (kurz angetippt = Hüpfer)
    let jolt = 0, joltV = 0, joltNext = 0, joltSide = 1;                     // kleine Wackler: ab und zu ein Ausgleichsruck         // Power Carve: lange sauber auf der Kante → Innenhand in den Schnee (Zeit, Stärke 0…1, Staub, Meter)
    let camKick = 0;            // Ruck in der Kamera nach einem Aufprall (klingt ab)
    let score = 0, trickTips = 0;
    const SPIN_RATE = 8.6, FLIP_RATE = 7.6;      // Bogenmaß je Sekunde: eine Drehung in gut 0,7 s, ein Salto in gut 0,8 s
    // Langlauf: auf der Loipe wird aus „vorwärts" der Skatingschritt. Der Puls folgt der Anstrengung
    // (Tempo, Steigung) träge – hinauf in Sekunden, hinunter deutlich langsamer.
    let skating = false, skatePh = 0, nordic = false, bia = null;
    let pulse = 68, beat = 0;
    const loipeAt = deps.loipeAt || (() => false);
    const rodelAt = deps.rodelAt || (() => false);
    let sled = false, sledT = 0, sledTip = false;          // auf der Rodelbahn sitzt die Figur auf dem Schlitten
    /** Eigene Einsätze an die Szene melden (zählen für die Levelziele). */
    const achieve = (k, v, max = false) => { if (deps.achieve) deps.achieve(k, v, max); };
    // Skating mit Kraftregler: auf der Loipe lenkt die Figur selbst, der Spieler gibt nur vor, wie viel Kraft
    // er einsetzt (0…1). Viel Kraft = schnell, aber der Puls schießt hoch; wer zu lange im roten Bereich
    // läuft, ist erschöpft und kommt erst nach einer Erholung wieder auf Tempo.
    let autoSk = false, autoFlip = false, autoCool = 0, power = 0, spent = false, spentAcc = 0, powerTip = false;
    // Gleitschirm: Startplatz in Reichweite, laufender Flug, die Kappe über der Figur
    let launchOffer = null, glide = null, canopy = null;
    // Skisprungschanze: Schanze in Reichweite, laufender Sprung (Phasen gate → in → fly → out), beste Weite der Sitzung
    let jumpOffer = null, hill = null, jumpBest = 0;
    let comp = null, kickS = 0;           // Wertungslauf auf einer Wettkampfstrecke (Starthaus → Countdown → Lauf → Ergebnis), Stockschub
    const fields = new Map();             // Teilnehmerfeld je Strecke (Zeiten der anderen, für die Platzierung)
    // Tiefschnee abseits der Piste (0…1 ≙ bis rund 60 cm, je nach Wetter): bremst, macht träge, staubt
    let deepS = 0;
    // Fahrzeuge selbst fahren: Pistenraupe (Garage), Skidoo (Sanitätsstation), Rettungsheli (Klinik).
    // `catOffer` = Fahrzeug in Reichweite { kind, x, z }, `drive` = laufende Fahrt.
    let catOffer = null, drive = null;
    const isHeli = (k) => k === 'heli' || k === 'tour';      // beide Helis fliegen gleich: Rettung und Rundflug
    const isResc = (k) => k === 'sled' || k === 'heli';      // Rettungsfahrzeuge (Raupe und Auto gehören nicht dazu)
    // Walzspur der eigenen Raupe abseits der Pisten: ein breites, geripptes Band – darauf fährt es sich wie auf der Piste
    const CT_N = 420, CT_STEP = 0.8;
    const ctPos = new Float32Array(CT_N * 2 * 3).fill(-1e5), ctUv = new Float32Array(CT_N * 2 * 2);
    const ctGeo = new THREE.BufferGeometry();
    ctGeo.setAttribute('position', new THREE.BufferAttribute(ctPos, 3));
    ctGeo.setAttribute('uv', new THREE.BufferAttribute(ctUv, 2));
    // Normalen nach oben: ohne sie rechnet das Material kein Licht – das Band war dann schwarz
    { const nrm = new Float32Array(CT_N * 2 * 3); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1; ctGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); }
    { const idx = []; for (let i = 0; i < CT_N - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } ctGeo.setIndex(idx); }
    const ctTex = (() => {                      // Rillen der Walze: feine Streifen längs der Fahrt
        const c = document.createElement('canvas'); c.width = 64; c.height = 8;
        const g = c.getContext('2d');
        for (let x = 0; x < 64; x++) { const k = 232 + Math.round(Math.sin(x / 64 * Math.PI * 2 * 9) * 12); g.fillStyle = `rgb(${k},${k + 3},${k + 8})`; g.fillRect(x, 0, 1, 8); }
        const t2 = new THREE.CanvasTexture(c); t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
        return t2;
    })();
    const catTrail = new THREE.Mesh(ctGeo, new THREE.MeshStandardMaterial({ map: ctTex, color: 0xdde7f5, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x39414d, emissiveIntensity: 0.35,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    catTrail.frustumCulled = false; catTrail.receiveShadow = true;
    const ctPts = [];                           // Mittelpunkte der Spur (für „hier ist gewalzt")
    let ctLast = null, ctGap = true, ctLen = 0;
    const stepCatTrail = (draw, width) => {
        if (ctLast && Math.hypot(pos.x - ctLast.x, pos.z - ctLast.z) < CT_STEP) return;
        ctLast = { x: pos.x, z: pos.z };
        ctPos.copyWithin(0, 6); ctUv.copyWithin(0, 4);
        const o = (CT_N - 1) * 6, ou = (CT_N - 1) * 4, rx = Math.cos(th), rz = -Math.sin(th), hw = draw ? width : 0;
        ctLen += CT_STEP;
        for (let k = 0; k < 2; k++) {
            const sgn = k ? 1 : -1, x = pos.x + rx * hw * sgn, z = pos.z + rz * hw * sgn;
            ctPos[o + k * 3] = x; ctPos[o + k * 3 + 1] = surfaceAt(x, z) + 0.07; ctPos[o + k * 3 + 2] = z;
            ctUv[ou + k * 2] = k * Math.max(1, width / 1.4); ctUv[ou + k * 2 + 1] = ctLen * 0.2;
        }
        if (!draw || ctGap) for (let k = 0; k < 6; k++) ctPos[o - 6 + k] = ctPos[o + k];      // nach einer Lücke kein Band quer durchs Bild
        ctGap = !draw;
        if (draw) { ctPts.push({ x: pos.x, z: pos.z, w: width }); if (ctPts.length > CT_N) ctPts.shift(); }
        ctGeo.attributes.position.needsUpdate = true; ctGeo.attributes.uv.needsUpdate = true;
    };
    const onCatTrack = (x, z) => { for (let i = ctPts.length - 1; i >= 0; i--) { const q = ctPts[i]; if (Math.abs(q.x - x) < q.w && Math.abs(q.z - z) < q.w) return true; } return false; };
    // Eisbahn: Schlittschuhlaufen mit kleinem Sprung und Eishockey (Puck führen, aufs Tor schießen)
    const rinkAt = deps.rinkAt || (() => null);
    let ice = false, brakeHeld = false, iceTip = false, boardT = 0;
    // Biathlon: Stand in Reichweite und laufendes Schießen
    let rangeOffer = null;
    let shoot = null;           // { sh, base, ax, ay, shots, hits, t, done, kick }
    let hCos = 1;               // Anteil des Tempos, der waagerecht wirkt (am Steilhang weniger)
    let race = null;            // Zeitnahme auf der Rennstrecke
    const bestTimes = new Map();
    // Rennen: Strafzeit je verpasstem Tor, Medaillen nach der Richtzeit der Strecke (`par` aus der Szene),
    // Geisterfahrer = die eigene Bestfahrt als blasse Figur.
    const RACE_PEN = 1.5;
    const MEDALS = [['Gold', 1.0, 1500], ['Silber', 1.18, 800], ['Bronze', 1.4, 400]];
    const bestRuns = new Map();        // Strecke → { t, rec: [x, y, z, th, …] alle 0,1 s }
    const medalBest = new Map();       // Strecke → beste Stufe bisher (3 Gold … 1 Bronze)
    let ghostMesh = null;
    const makeGhost = () => {
        const g = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.38, depthWrite: false });
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 3, 8), mat); body.position.y = 0.75; body.rotation.x = 0.35; g.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat); head.position.set(0, 1.22, 0.16); g.add(head);
        for (const sx of [-1, 1]) { const ski = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 1.5), mat); ski.position.set(sx * 0.14, 0.03, 0.1); g.add(ski); }
        return g;
    };
    const stepGhost = () => {
        const best = race && bestRuns.get(race.key);
        if (!best || best.rec.length < 8) { if (ghostMesh) ghostMesh.visible = false; return; }
        if (!ghostMesh) { ghostMesh = makeGhost(); scene.add(ghostMesh); }
        const n = best.rec.length / 4, f = race.t / 0.1, i = Math.min(n - 2, Math.floor(f)), k = Math.min(1, f - i), a = i * 4, b = a + 4, r = best.rec;
        if (f >= n - 1) { ghostMesh.visible = false; return; }
        ghostMesh.visible = true;
        ghostMesh.position.set(r[a] + (r[b] - r[a]) * k, r[a + 1] + (r[b + 1] - r[a + 1]) * k, r[a + 2] + (r[b + 2] - r[a + 2]) * k);
        ghostMesh.rotation.y = r[a + 3];
    };
    // ---------- DIE BESTEN MOMENTE: Aufzeichnung des Laufs und kurze Wiederholung im Ziel ----------
    // Je Bild des Laufs: Ort, Drehung und die ganze Haltung der Figur (das Argument von `setPose`). Im Ziel werden die drei
    // besten Augenblicke herausgesucht (Stangenkontakt bei Tempo, Sprünge, Höchsttempo) und je gut anderthalb Sekunden leicht
    // verlangsamt aus einer festen Kamera am Pistenrand gezeigt – zusammen rund fünf Sekunden.
    const REP = { pre: 0.8, post: 0.6, slow: 0.8, n: 3 };
    const recFrame = (dt) => {
        const R = race, ud = mesh.userData;
        if (!R.fr) { R.fr = []; R.ev = []; R.airT0 = -1; }
        if (ud.setPose && !ud.__recPose) { const f = ud.setPose; ud.setPose = (a) => { ud.__lastPose = a; return f(a); }; ud.__recPose = true; }
        R.frT = (R.frT || 0) - dt;
        if (air && R.airT0 < 0) R.airT0 = R.t;
        if (!air && R.airT0 >= 0) { if (R.t - R.airT0 > 0.45) R.ev.push({ t: (R.t + R.airT0) / 2, s: 6 + (R.t - R.airT0) * 14, kind: 'jump', txt: 'Sprung' }); R.airT0 = -1; }
        if (R.frT > 0 || R.fr.length > 4000) return;
        R.frT = 1 / 30;
        R.fr.push({ t: R.t, p: mesh.position.clone(), q: mesh.quaternion.clone(), pose: ud.__lastPose ? { ...ud.__lastPose } : null, v });
    };
    const pickMoments = (R) => {
        const F = R.fr, T = F[F.length - 1].t, ev = R.ev.slice();
        let top = F[0]; for (const f of F) if (f.v > top.v) top = f;
        ev.push({ t: top.t, s: 5 + top.v * 0.5, kind: 'speed', txt: `${Math.round(top.v * KMH)} km/h` });
        ev.sort((a, b) => b.s - a.s);
        const out = [];
        for (const e of ev) { if (out.length >= REP.n) break; if (e.t > REP.pre * 0.6 && out.every(o => Math.abs(o.t - e.t) > REP.pre + REP.post)) out.push(e); }
        for (let k = 1; out.length < REP.n && k < 8; k++) { const t = T * k / 8; if (t > REP.pre && out.every(o => Math.abs(o.t - t) > REP.pre + REP.post)) out.push({ t, s: 0, kind: 'run', txt: '' }); }
        return out.sort((a, b) => a.t - b.t);
    };
    const frameAt = (F, t) => { let lo = 0, hi = F.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m].t <= t) lo = m; else hi = m; } return [F[lo], F[hi], clamp((t - F[lo].t) / Math.max(1e-4, F[hi].t - F[lo].t), 0, 1)]; };
    const _rp = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rf = new THREE.Vector3();
    /** Wiederholung starten; false, wenn der Lauf zu kurz war. */
    const beginReplay = (c) => {
        const R = c.rec;
        if (!R || !R.fr || R.fr.length < 60) return false;
        const clips = pickMoments(R);
        if (!clips.length) return false;
        c.rp = { clips, i: -1, t: 0, home: { p: mesh.position.clone(), q: mesh.quaternion.clone() }, cam: new THREE.Vector3(), fov: camera.fov, done: false };
        return true;
    };
    const endReplay = (c) => {
        if (!c.rp) return;
        camera.fov = fov0; camera.updateProjectionMatrix();
        c.rp = null; c.rec = null; camPos.copy(camera.position);
    };
    /** Je Bild NACH der Haltung: Figur auf den aufgezeichneten Augenblick setzen. */
    const stepReplay = (c, dt, t) => {
        const P = c.rp, F = c.rec.fr, ud = mesh.userData, len = REP.pre + REP.post;
        P.t += dt * REP.slow;
        if (P.i < 0 || P.t > len) {
            P.i++; P.t = 0;
            if (P.i >= P.clips.length) { P.done = true; return; }
            // feste Kamera am Pistenrand: ein Stück voraus und seitlich vom Augenblick, tief über dem Schnee, lange Brennweite
            const e = P.clips[P.i], [a, b, k] = frameAt(F, e.t), [a2] = frameAt(F, Math.max(0, e.t - 0.3));
            _rp.copy(a.p).lerp(b.p, k); _rf.copy(_rp).sub(a2.p); _rf.y = 0; if (_rf.lengthSq() < 1e-4) _rf.set(Math.sin(th), 0, Math.cos(th)); _rf.normalize();
            // auf der Seite zur Streckenmitte hin – sonst stünde sie hinter dem Fangzaun
            const ah = e.kind === 'jump' ? 7.5 : 5.2, off = e.kind === 'jump' ? 3.4 : 2.1;
            const at = (sd) => { const x = _rp.x + _rf.x * ah + _rf.z * off * sd, z = _rp.z + _rf.z * ah - _rf.x * off * sd, q = runAt(x, z, true, c.q.rn); return { x, z, d: q ? Math.abs(q.across - (q.bend ? q.bend(q.along) : 0)) : 99 }; };
            const c1 = at(1), c2 = at(-1), cc = c1.d <= c2.d ? c1 : c2, cx = cc.x, cz = cc.z;
            P.cam.set(cx, surfaceAt(cx, cz) + (P.i === 1 ? 0.6 : 1.05), cz);
            P.knocked = false; emitT = 0;
        }
        const e = P.clips[P.i], tt = e.t - REP.pre + P.t, [a, b, k] = frameAt(F, tt);
        mesh.visible = true;
        mesh.position.copy(a.p).lerp(b.p, k); mesh.quaternion.copy(a.q).slerp(b.q, k);
        const ps = (k < 0.5 ? a : b).pose; if (ps && ud.setPose) ud.setPose(ps);
        if (ud.setWind) ud.setWind(a.v / 16, t, { side: 0, fwd: 0, up: 0 });
        // die Stange kippt in der Wiederholung noch einmal
        if (e.kind === 'gate' && !P.knocked && tt >= e.t - 0.02) { P.knocked = true; if (c.q.knock) c.q.knock(e.gi, 0, e.pw); }
        camera.position.copy(P.cam); camera.up.set(0, 1, 0);
        camera.lookAt(mesh.position.x, mesh.position.y + 0.45, mesh.position.z);
        const fv = e.kind === 'jump' ? 30 : 24;
        if (Math.abs(camera.fov - fv) > 0.01) { camera.fov = fv; camera.updateProjectionMatrix(); }
    };
    const finishRace = () => {
        const R = race, total = R.t + R.pen;
        const best = bestTimes.get(R.key);
        const isBest = best === undefined || total < best;
        if (isBest) { bestTimes.set(R.key, total); bestRuns.set(R.key, { t: total, rec: R.rec }); }
        let rank = 0, name = '';
        if (R.par > 0) for (let i = 0; i < MEDALS.length; i++) if (total <= R.par * MEDALS[i][1]) { rank = 3 - i; name = MEDALS[i][0]; break; }
        const had = medalBest.get(R.key) || 0;
        let prize = 0;
        if (rank > had) { medalBest.set(R.key, rank); prize = MEDALS[3 - rank][2] - (had ? MEDALS[3 - had][2] : 0); }
        const pts = Math.round((rank * 150 + R.hit * 20) * (R.pen ? 0.6 : 1));
        score += pts;
        if (rank) achieve('aRace', rank, true);
        if (deps.raceDone) deps.raceDone({ t: total, rank, prize, clean: R.pen === 0, course: (curRun && curRun.course) || null });
        say(`Im Ziel: ${fmtS(total)}` + (R.pen ? ` (inkl. ${fmtS(R.pen)} Strafe)` : '') + (name ? ` · ${name}` : '') + (prize ? ` · +${prize.toLocaleString('de-DE')} €` : '')
            + (best === undefined ? '' : isBest ? ' · neue Bestzeit!' : ` · Bestzeit ${fmtS(best)}`), 5.5);
        sound.thump(rank ? 0.3 : 0.5);
        // auch wer ohne Starthaus in die Strecke gefahren ist, schwingt im Ziel ab und bekommt die Ergebnistafel
        if (!comp && !duel && curRun && curRun.course) comp = { q: curRun, ph: 'run', t: 9, n: 0, label: curRun.label || 'Rennen', react: 0, res: null, wait: false };
        if (comp && comp.ph === 'run') {
            // Platzierung im Feld: 29 andere, die Schnellsten knapp unter der Goldzeit, die Letzten gut 70 % darüber
            let F = fields.get(R.key);
            if (!F && R.par > 0) {
                const nm = FIELD.slice().sort(() => Math.random() - 0.5);
                F = nm.slice(0, 29).map((n, i) => ({ n, t: R.par * (0.97 + 0.73 * Math.pow(i / 28, 1.15)) * (1 + (Math.random() - 0.5) * 0.03) })).sort((a, b) => a.t - b.t);
                fields.set(R.key, F);
            }
            const all = (F || []).concat([{ n: 'Du', t: total, me: true }]).sort((a, b) => a.t - b.t);
            const pl = all.findIndex(r => r.me) + 1, lo = Math.max(3, Math.min(all.length - 2, pl - 2));
            const rows = all.map((r, i) => ({ p: i + 1, n: r.n, t: r.t, me: !!r.me })).filter((r, i) => i < 3 || (pl > 3 && i >= lo && i < lo + 3));
            comp.res = { t: total, raw: R.t, pen: R.pen, miss: Math.max(0, R.gates.length - R.hit), gates: R.gates.length, medal: name, rank, prize,
                place: pl, of: all.length, gap: pl > 1 ? total - all[0].t : 0, lead: pl === 1 && all[1] ? all[1].t - total : 0, best: isBest && best !== undefined, react: comp.react, rows, pts };
            comp.rec = R.fr ? { fr: R.fr, ev: R.ev } : null;
            comp.ph = 'brake'; comp.t = 0; emitT = 0;
        }
        race = null; if (ghostMesh) ghostMesh.visible = false;
    };
    // ---------- DUELL gegen den Rivalen: Startuhr, Fahrt die eigene Piste hinunter, Ergebnis ----------
    // Phasen `count` → `ready` → `run` → `brake` → `show`. Strecke und Gegner stehen in Duel3D.js, Einsatz und Folgen in der Szene.
    let duel = null;
    const DUEL_S0 = 6, DUEL_END = 3, DUEL_OFF = 16;
    const rnd1 = (a) => a[Math.floor(Math.random() * a.length)];
    const endDuel = () => { if (!duel) return; duel.riv.dispose(); duel = null; emitT = 0; };
    const beginDuel = (o) => {
        const track = makeDuelTrack(o.pts, surfaceAt);
        let s0 = DUEL_S0; const q = {};
        for (; s0 < Math.min(26, track.len * 0.3); s0 += 3) { track.at(s0, q); if (!blockedAt(q.x - Math.cos(q.ang) * 1.3, q.z + Math.sin(q.ang) * 1.3)) break; }
        track.at(s0, q);
        endDuel(); comp = null; race = null;
        sport = 'alpin'; sportT = 0; dress(sport); mesh.userData.setCarry(false);
        place(q.x - Math.cos(q.ang) * 1.3, q.z + Math.sin(q.ang) * 1.3, q.ang); crashT = 0; jump = null; kickS = 0; striding = false; skating = false; autoSk = false;
        duel = { ...o, track, s0, s: s0, d: 0, riv: createDuelRival({ scene, surfaceAt, track, skill: o.skill, scale: PLAYER_SCALE, s0, side: 1 }), ph: 'count', t: 0, n: 0, rt: 0, off: 0, ahead: 0, sayT: 3, wait: true, res: null, taunt: rnd1(TAUNT.start) };
        hintT = 0; emitT = 0; trGap = true;
        return true;
    };
    const duelEnd = (won) => {
        const d = duel, R = d.riv.state, left = Math.max(0, d.track.len - DUEL_END - (won ? R.s : d.s));
        const gap = clamp(left / Math.max(9, won ? R.v : v), 0.05, 9.9);             // Abstand im Ziel, geschätzt aus dem Weg, der dem Zweiten noch fehlt
        const line = deps.duelDone ? deps.duelDone({ won, gap, stake: d.stake }) : '';
        d.res = { won, t: d.rt, gap, line, stake: d.stake, quit: !!d.quit }; d.riv.cheer(!won); d.ph = 'brake'; d.t = 0; emitT = 0;
        if (won) score += 300;
        sound.thump(won ? 0.3 : 0.6);
    };
    /** Je Bild vor dem Fahren; gibt die Eingabe zurück, die das Fahrmodell bekommt. */
    const duelStep = (dt, inp) => {
        const d = duel; d.t += dt;
        if (d.ph === 'count') {
            const n = d.t < 1 ? 0 : 3 - Math.floor(d.t - 1);
            if (n !== d.n && n > 0) { d.n = n; sound.beep(800, 0.13); emitT = 0; }
            d.riv.step(dt, d.s, false); v = 0;
            if (d.t >= 4) { d.ph = 'ready'; d.t = 0; d.n = 0; d.wait = !!inp.tuck; sound.beep(1200, 0.6); emitT = 0; }
            return NO_IN;
        }
        if (d.ph === 'ready' || d.ph === 'run') {
            d.rt += dt; d.riv.step(dt, d.s, true);
            if (d.ph === 'ready') {
                if (!inp.tuck) d.wait = false;
                if (!inp.tuck || (d.wait && d.t < 0.4)) { v = 0; if (d.riv.state.done) { d.quit = true; duelEnd(false); } return NO_IN; }
                d.ph = 'run'; d.t = 0; kickS = 1; v = 2.6; emitT = 0; sound.thump(0.3);
            }
            const q = d.track.locate(pos.x, pos.z, d.s); d.s = Math.max(d.s, q.s); d.d = q.d;
            const ah = d.s - d.riv.state.s; d.sayT -= dt;
            if (d.sayT <= 0 && Math.abs(ah) > 1.5 && Math.sign(ah) !== d.ahead) { if (d.ahead) { say('Protzmann: „' + rnd1(ah > 0 ? TAUNT.passed : TAUNT.pass) + '“', 2.6); d.sayT = 5; } d.ahead = Math.sign(ah); }
            // weit neben der Piste: erst Hinweis, dann verloren
            d.off = q.d > DUEL_OFF ? d.off + dt : 0;
            if (d.off > 0 && d.off - dt <= 0) say('Zurück auf die Piste, sonst gehört das Duell ihm!', 3);
            if (d.off > 7) { d.quit = true; duelEnd(false); return NO_IN; }
            if (d.s >= d.track.len - DUEL_END) duelEnd(true); else if (d.riv.state.done) { d.beat = d.beat || d.rt; if (d.rt - d.beat > 0.05) duelEnd(false); }
            return inp;
        }
        d.riv.step(dt, d.s, true);
        if (d.ph === 'brake') { if (d.t > 1.2 && (v < 0.6 || d.t > 5)) { d.ph = 'show'; d.t = 0; emitT = 0; } return { ...NO_IN, brake: v > 0.4 }; }
        return { ...NO_IN };
    };
    // ---------- WERTUNGSLAUF: Starthaus, Countdown, Stockschub, Abbremsen, Kamerakreis mit Ergebnis ----------
    // Erfundene Namen für das Feld (keine echten Rennläufer)
    const FIELD = ['L. Hinterkofel', 'M. Brunetta', 'J. Oberwies', 'S. Tschuggen', 'A. Valmorel', 'F. Steinlechner', 'T. Arvenhorn', 'K. Wildgruber',
        'N. Castelrot', 'P. Lauenstein', 'E. Montfirn', 'R. Almberger', 'D. Sassolino', 'H. Gratwander', 'B. Nordkar', 'C. Felsbach',
        'V. Rifflkogel', 'O. Tannwald', 'I. Schneeberg', 'G. Pizolana', 'W. Kargletscher', 'U. Morgenthal', 'Y. Firnstett', 'Z. Hochegg',
        'Q. Lärchner', 'X. Blauspitz', 'A. Seewinkel', 'M. Kammlach', 'J. Rotwand', 'S. Edelgrat', 'T. Silberkar', 'L. Zirbner'];
    const beginRace = (q) => {
        punchGate = -1;
        race = { key: q.key, t: 0, pen: 0, next: 0, hit: 0, gates: q.gates || [], prev: q.along, rec: [], recT: 0, par: q.par || 0 };
    };
    /** Ins Starthaus stellen und den Countdown beginnen. `q` = Auskunft von `runAt` über eine Wettkampfstrecke. */
    const beginComp = (q) => {
        if (!q || !q.course || !q.rn) return false;
        const rn = q.rn, al = -rn.hl + 1.25, ac = rn.bendA ? rn.bendA(al) : 0;
        const x = (rn.gx + rn.dx * al - rn.dy * ac) * tile - half, z = (rn.gy + rn.dy * al + rn.dx * ac) * tile - half;
        sport = 'alpin'; sportT = 0; dress(sport);
        mesh.userData.setCarry(false);
        place(x, z, q.axis); race = null; crashT = 0; jump = null; kickS = 0; striding = false; skating = false; autoSk = false;
        comp = { q, ph: 'count', t: 0, n: 0, label: q.label || 'Rennen', react: 0, res: null, wait: true };
        hintT = 0; emitT = 0;
        return true;
    };
    const COUNT_LEAD = 1.2, COUNT_N = 5;
    const NO_IN = { left: false, right: false, brake: false, tuck: false, up: false, down: false, padL: false, padR: false, keyL: false, keyR: false };
    /** Je Bild vor dem Fahren: führt durch die Phasen und gibt die Eingabe zurück, die das Fahrmodell bekommt. */
    const compStep = (dt, inp) => {
        const c = comp; c.t += dt;
        if (c.ph === 'count') {
            // Startuhr wie im Rennen: kurze Pause, dann fünf kurze Pieptöne im Sekundentakt, der Startton höher und lang
            const n = c.t < COUNT_LEAD ? 0 : COUNT_N - Math.floor(c.t - COUNT_LEAD);
            if (n !== c.n && n > 0) { c.n = n; sound.beep(800, 0.13); emitT = 0; }
            if (c.t >= COUNT_LEAD + COUNT_N) { c.ph = 'ready'; c.t = 0; c.n = 0; c.wait = !!inp.tuck; sound.beep(1200, 0.6); emitT = 0; }
            v = 0; return NO_IN;
        }
        if (c.ph === 'ready') {
            if (!inp.tuck) c.wait = false;                 // wer schon vorher drückt, kommt einen Augenblick später weg
            if (!inp.tuck || (c.wait && c.t < 0.4)) { v = 0; return NO_IN; }
            c.react = c.t; c.ph = 'run'; c.t = 0; kickS = 1; v = 2.6; emitT = 0;
            const q = runAt(pos.x, pos.z, true, c.q.rn); if (q) beginRace(q);
            sound.thump(0.3);
        }
        if (c.ph === 'run') {
            if (kickS > 0) { v += 11 * kickS * dt; kickS = Math.max(0, kickS - dt / 1.1); }       // kräftiger Doppelstockschub aus dem Starthaus
            if (!race && c.t > 0.5) { comp = null; emitT = 0; say('Strecke verlassen – der Lauf zählt nicht', 3); return inp; }
            return kickS > 0.15 ? { ...inp, tuck: true, brake: false } : inp;
        }
        if (c.ph === 'brake') {
            // im Ziel: von selbst abschwingen, Richtung Auslauf
            const d = Math.atan2(Math.sin(c.q.axis - th), Math.cos(c.q.axis - th));
            th += clamp(d, -1.2 * dt, 1.2 * dt);
            v = Math.max(0, v - 7 * dt);                    // kräftig abschwingen – der Auslauf ist kurz
            if (v < 0.7 || c.t > 8) { v = 0; emitT = 0; c.t = 0; c.ph = beginReplay(c) ? 'replay' : 'show'; c.skip = true; }
            return { ...NO_IN, brake: true };
        }
        if (c.ph === 'replay') {
            // Wiederholung: läuft von selbst ab; eine NEUE Eingabe überspringt sie
            const any = inp.tuck || inp.brake || inp.left || inp.right;
            if (!any) c.skip = false;
            if (!c.rp || c.rp.done || (any && !c.skip && c.t > 0.4)) { if (c.rp) { mesh.position.copy(c.rp.home.p); mesh.quaternion.copy(c.rp.home.q); } endReplay(c); c.ph = 'show'; c.t = 0; emitT = 0; }
            v = 0; return NO_IN;
        }
        v = 0;                                              // Ergebnis: stehen bleiben, die Kamera kreist
        return NO_IN;
    };
    const sound = createSkiSound();
    const runAt = deps.runAt || (() => null);
    // Wer von oben auf ein Starthaus zufährt, bekommt den Wertungslauf schon vor der Strecke angeboten
    const nearStart = () => { const q = runAt(pos.x, pos.z, true); return q && q.course && q.along < -q.hl + 6 ? q.label : null; };
    const fmtS = (t) => t.toFixed(1).replace('.', ',') + ' s';
    const fmtM = (m) => m.toFixed(1).replace('.', ',') + ' m';
    let emitT = 0, bumpT = 0, hintT = 0, hint = '';
    const input = { left: false, right: false, brake: false, tuck: false, up: false, down: false };
    const keys = new Set();
    let ac = null;

    const toG = (w) => (w + half) / tile;
    const toW = (g) => g * tile - half;
    const isForest = (x, z) => { const lc = lcAt(toG(x), toG(z)); return lc === 1 || lc === 5 || lc === 6; };
    /** Hier geht es nicht weiter: Kartenrand, Wasser, Felsblock, Gebäude. */
    const blockedAt = (x, z) => {
        if (Math.abs(x) > half - 1.2 || Math.abs(z) > half - 1.2) return 'edge';
        const gx = toG(x), gy = toG(z);
        // Kicker, Funpark, Halfpipe und Rennstrecke belegen zwar Bauplatz, sind aber zum Durchfahren da
        // … ebenso die Eisbahn samt Vorplatz (die Bande prüft die Fahrlogik selbst)
        // Auf der Loipe ist der Weg frei: sie führt oft dicht an Häusern und durch Ortsränder, deren Bauflächen
        // (nicht die Häuser selbst) sonst im Weg stünden.
        if (isBuilt(Math.round(gx), Math.round(gy)) && !deps.runAt?.(x, z) && !rinkAt(x, z) && !loipeAt(x, z)) return 'building';
        // Auf der Piste ist der Weg frei: sie überbrückt Bäche, und Felsblöcke (nur grob
        // gerastert bekannt) sind dort geräumt.
        const water = lcAt(gx, gy) === 2, rock = solidAt(x, z) > surfaceAt(x, z) + 0.7;
        if ((water || rock) && !onPisteAt(x, z)) return water ? 'water' : 'rock';
        return null;
    };
    const pistes = () => routes().filter(r => r.kind === 'piste' && r.path && r.path.length >= 2);
    const lifts = () => routes().filter(r => r.kind === 'lift' && r.top && r.bottom);
    /** Abstand zur nächsten Pistenachse (in Einheiten), grob über die Wegpunkte. */
    const onPisteAt = (x, z) => {
        if (loipeAt(x, z) || (ctPts.length && onCatTrack(x, z)) || deps.rivalPiste?.(x, z)) return true;
        const gx = toG(x), gy = toG(z);
        for (const r of pistes()) {
            const w = (r.snowW || 3) + 1;
            const p = r.path;
            for (let i = 0; i < p.length - 1; i++) {
                const ax = p[i].gx, ay = p[i].gy, bx = p[i + 1].gx - ax, by = p[i + 1].gy - ay;
                const l2 = bx * bx + by * by || 1;
                const u = clamp(((gx - ax) * bx + (gy - ay) * by) / l2, 0, 1);
                if (Math.hypot(gx - ax - bx * u, gy - ay - by * u) < w) return true;
            }
        }
        return false;
    };
    /** Steigung in Fahrtrichtung. */
    const slopeAhead = () => {
        const dx = Math.sin(th), dz = Math.cos(th), e = 0.6;
        return (surfaceAt(pos.x + dx * e, pos.z + dz * e) - surfaceAt(pos.x - dx * e, pos.z - dz * e)) / (2 * e);
    };
    /** Richtung des steilsten Gefälles. */
    const fallLine = (x, z) => {
        const e = 1.5;
        const dx = surfaceAt(x - e, z) - surfaceAt(x + e, z), dz = surfaceAt(x, z - e) - surfaceAt(x, z + e);
        return Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : th;
    };
    /** Rund um den Punkt steht nichts (Station, Hütte) – auch nicht dort, wo die Kamera hängt. */
    const clearSpot = (q) => {
        for (const back of [0, 3, 6]) {
            const x = q.x - Math.sin(q.th) * back, z = q.z - Math.cos(q.th) * back;
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4, r = i % 2 ? 2.2 : 1.2;
                if (blockedAt(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false;
            }
        }
        return true;
    };
    const liftLabel = (r) => r.name || 'Lift';

    const say = (text, secs = 2.6) => { hint = text; hintT = secs; emitT = 0; };
    /**
     * Absprung. In der Luft bestimmt der Spieler den Trick: links/rechts dreht, „vorwärts" ist der Salto
     * vorwärts, Bremsen der Salto rückwärts – auch gemischt. An der Kante der Halfpipe geht es senkrecht hoch,
     * die Fahrtrichtung wird an der Pipe-Achse gespiegelt, und die Figur treibt in der Luft zurück in die Wand
     * und ein Stück die Rinne hinunter.
     */
    const takeOff = () => {
        const q = runAt(pos.x, pos.z);
        // Tricks nur bei echten Sprüngen: auf einer Anlage oder mit kräftigem Absprung – nicht bei jedem Hüpfer in der Kurve
        jump = { t: 0, spin: 0, flip: 0, pipe: null, tricks: (!!q && q.type !== 'racecourse') || vy > 3, sh: 0, gr: 0, sp: 0, shMax: 0, grT: 0, spT: 0 };
        jump.held = { l: !!input.left, r: !!input.right, b: !!input.brake, t: !!input.tuck };      // was beim Absprung schon gedrückt war, zählt nicht als Trick
        jump.mini = !jump.tricks;                           // kleiner Hüpfer: nur Stil-Tricks (Shifty, Grab, Spread), kein Sturzrisiko
        // Im Rennen gibt es keine Tricks: die Figur bleibt in der Hocke und rudert mit den Armen (Wunsch des Nutzers, Dez. 2026)
        if (race || (comp && comp.ph === 'run')) { jump.tricks = false; jump.mini = false; jump.race = true; }
        if (q && q.type === 'halfpipe' && Math.abs(q.across) > 3) {
            const sgn = Math.sign(q.across), ax = Math.sin(q.axis), az = Math.cos(q.axis);
            jump.pipe = { ix: -sgn * q.px, iz: -sgn * q.pz, ax, az };
            th = 2 * q.axis - th;
        }
        if (q && q.type !== 'racecourse' && vy > 2 && trickTips < 3) {
            trickTips++;
            say(deps.touch?.() ? 'In der Luft: Seitentasten drehen · beide = Salto rückwärts · Bild halten = Salto vorwärts'
                : 'In der Luft: A / D drehen · W Salto vorwärts · S Salto rückwärts', 3.2);
        }
    };
    let edgeAt = null;
    const land = (ground, gvy) => {
        const hard = airT > 0.25;
        if (edgeAt && airT > 0.4 && !crashT) say(`Sprung über die Kante · ${Math.round(Math.hypot(pos.x - edgeAt.x, pos.z - edgeAt.z) * M_U)} m`, 2.4);
        edgeAt = null;
        if (hard) { burstDust(Math.min(70, 20 + airT * 60)); squat = Math.min(1, airT * 1.6); sound.thump(Math.min(1, airT)); }
        if (jump && jump.mini && !crashT) {                 // kleine Tricks: was im Hüpfer gezeigt wurde, zählt ein wenig
            const names = [];
            if (jump.shMax > 0.55) names.push('Shifty'); if (jump.grT > 0.07) names.push('Grab'); if (jump.spT > 0.07) names.push('Spread Eagle');
            if (names.length) { const pts = names.length * 20; score += pts; achieve('aTricks', pts); say(`${names.join(' + ')} · +${pts} Punkte`, 2.2); }
        }
        if (jump) {
            const spinDeg = Math.abs(jump.spin) * 180 / Math.PI, flips = Math.abs(jump.flip) / (Math.PI * 2);
            const spinR = Math.round(spinDeg / 180) * 180, flipR = Math.round(flips);
            if (spinDeg > 100 || flips > 0.3) {             // darunter war es kein Trick, nur ein unruhiger Sprung
                // Sauber ist die Landung, wenn Drehung und Salto (fast) zu Ende gedreht sind
                if (Math.abs(spinDeg - spinR) > 80 || (flips > 0.3 && Math.abs(flips - flipR) * 360 > 90)) {
                    { const v0 = v; crashT = 1.3; v *= 0.3; wipe(v0); } burstDust(70); sound.thump(1);
                    say('Gestürzt – nicht zu Ende gedreht', 2.4);
                } else if (spinR || flipR) {
                    const name = jump.ice ? `Eissprung ${spinR}°` : [flipR ? (flipR > 1 ? 'Doppelter ' : '') + (jump.flip > 0 ? 'Frontflip' : 'Backflip') : '', spinR ? spinR + '°' : ''].filter(Boolean).join(' ');
                    const pts = Math.round((spinR / 180 * 100 + flipR * 300 + airT * 80) * (jump.pipe ? 1.5 : 1) / 10) * 10;
                    score += pts; achieve('aTricks', pts); if (jump.pipe && deps.compDone) deps.compDone('pipe', { pts });
                    say(`${name} · +${pts} Punkte`, 3);
                }
            }
            if (jump.pipe) th = Math.atan2(jump.pipe.ix * 0.8 + jump.pipe.ax * 0.6, jump.pipe.iz * 0.8 + jump.pipe.az * 0.6);   // die Wand hinunter, schräg talwärts
        }
        pos.y = ground; air = false; vy = gvy; jump = null;
    };
    const emit = () => {
        if (!onState) return;
        onState(on ? {
            kmh: Math.round(v * KMH),
            carve: ride || drive || glide || ice || nordic ? null : { ski: skiT.name, r0: skiT.r, r: Math.round(turnR), q: carveS, skid: skidS, flut: flutS, power: pcS > 0.5 },
            riding: ride ? liftLabel(ride.route) : null,
            cabin: !!(ride && ride.inside),
            look: !!(ride && ride.car),
            waiting: !!(ride && ride.car === null && ride.model),
            lift: !duel && !ride && !rest && offer ? liftLabel(offer) : null,
            hut: !duel && !ride && !rest && hutOffer ? hutOffer.name : null,
            resting: rest ? rest.name : null,
            pulse: Math.round(pulse),
            nordic: nordic && !ride && !rest,
            ice: ice && !ride && !rest,
            power: autoSk && !ride && !rest ? power : null,
            spent,
            launch: !duel && !ride && !rest && !shoot && !glide && !hill && !!launchOffer,
            hillOffer: !duel && !ride && !rest && !shoot && !glide && !hill && !drive && !!jumpOffer,
            jumping: hill ? { ph: hill.ph, best: jumpBest } : null,
            duel: duel ? { ph: duel.ph, n: duel.n, name: duel.name, stake: duel.stake, taunt: duel.taunt, me: clamp((duel.s - duel.s0) / (duel.track.len - DUEL_END - duel.s0), 0, 1), him: clamp((duel.riv.state.s - duel.s0) / (duel.track.len - DUEL_END - duel.s0), 0, 1),
                gap: Math.round((duel.s - duel.riv.state.s) * M_U), t: duel.rt, res: duel.ph === 'show' ? duel.res : null } : null,
            raceOffer: !duel && !comp && !race && !ride && !rest && !shoot && !glide && !hill && !drive ? (curRun && curRun.course ? curRun.label : nearStart()) : null,
            comp: comp ? { ph: comp.ph, n: comp.n, label: comp.label, res: comp.ph === 'show' ? comp.res : null, more: comp.t > 1.2,
                clip: comp.ph === 'replay' && comp.rp && comp.rp.i >= 0 && comp.rp.clips[comp.rp.i] ? { i: comp.rp.i + 1, of: comp.rp.clips.length, txt: comp.rp.clips[comp.rp.i].txt } : null } : null,
            flying: glide ? { alt: Math.max(0, Math.round(glide.alt * 3.3)),
                wind: glide.wind ? { kmh: Math.round(glide.wind.ws * KMH), gust: glide.wind.gust,
                    from: Math.abs(glide.wind.tail) > Math.abs(glide.wind.side) ? (glide.wind.tail > 0 ? 'Rückenwind' : 'Gegenwind') : (glide.wind.side > 0 ? 'Wind von links' : 'Wind von rechts') } : null } : null,
            powder: !ride && !rest && !shoot && !glide && !drive && deepS > 0.15 ? Math.round(deepS * 12) * 5 : 0,
            cat: !duel && !ride && !rest && !shoot && !glide && !drive && catOffer ? catOffer.kind : null,
            driving: drive ? drive.name : null,
            tour: drive && drive.kind === 'tour' ? { i: Math.min(drive.wi || 0, (drive.wps || []).length), n: (drive.wps || []).length, rounds: drive.rounds || 0, guide: drive.guide } : null,
            heli: drive && isHeli(drive.kind) ? { alt: Math.round(drive.alt * 3.3), low: drive.alt < HELI.pickAlt } : null,
            load: drive && drive.kind === 'cat' ? Math.round(drive.load * 100) : null,
            catCtl: drive && drive.kind === 'cat' ? { blade: drive.blade !== false, tiller: drive.tiller !== false, lights: !!drive.lights } : null,
            lvs: lvs && !drive && !ride ? { m: lvs.m, arrow: lvs.arrow, dig: lvs.dig > 0 ? Math.min(99, Math.round(lvs.dig * 100)) : 0 } : null,
            rescue: drive && isResc(drive.kind) ? { waiting: (drive.list || []).length, carry: !!drive.carry, care: !!drive.care, saved: drive.saved, guide: drive.guide } : null,
            range: !duel && !ride && !rest && !shoot && !!rangeOffer && !bia,
            biaOffer: !duel && !ride && !rest && !shoot && !drive && !glide && !bia && !!rangeOffer && !!rangeOffer.bia,
            bia: bia ? { ph: bia.ph, lap: bia.lap, laps: BIA_LAPS, pens: bia.pens, miss: bia.miss } : null,
            shooting: shoot ? { left: shoot.shots, hits: shoot.hits, done: shoot.done > 0, ring: shoot.ring / (camera.fov * Math.PI / 180), marks: shoot.sh.targets.map(m => !!m.userData.hit) } : null,
            timer: race ? fmtS(race.t + race.pen) : bia ? fmtS(bia.t) : null,
            race: race ? { gate: Math.min(race.next + 1, race.gates.length), gates: race.gates.length, pen: race.pen, best: bestTimes.get(race.key) ?? null,
                gold: race.par ? race.par * MEDALS[0][1] : null, silver: race.par ? race.par * MEDALS[1][1] : null, bronze: race.par ? race.par * MEDALS[2][1] : null,
                side: race.next < race.gates.length ? Math.sign(race.gates[race.next].across - (curRun ? curRun.across : 0)) : 0 } : null,
            score,
            sound: sound.wanted(), cam: CAM_NAMES[camMode],
            air: !!(air || (drive && drive.air)), crash: crashT > 0 || tumble.active,     // für die Musik
            hint: hintT > 0 ? hint : ''
        } : null);
    };

    // Lawinen-Suchgerät: liegt in der Nähe jemand unter dem Schnee, zeigt es Richtung und Entfernung und piept immer schneller.
    // Direkt darüber anhalten = graben (rund vier Sekunden, wegfahren bricht ab).
    const LVS_R = 45;
    let lvs = null, lvsT = 0;
    const stepLvs = (dt) => {
        const list = deps.search && !ride && !rest && !shoot && !glide && !hill && !drive && !comp && !race && !(crashT > 0) && !tumble.active ? deps.search.list() : [];
        let b = null, bd = LVS_R; for (const q of list) { const d = Math.hypot(q.x - pos.x, q.z - pos.z); if (d < bd) { bd = d; b = q; } }
        if (!b) { lvs = null; return; }
        if (!lvs) { lvs = { dig: 0, v: b }; say('Dein Suchgerät piept: hier liegt jemand! Folge dem Pfeil und halte direkt darüber an.', 4.5); }
        if (lvs.v !== b) { lvs.v = b; lvs.dig = 0; }
        let a = Math.atan2(b.x - pos.x, b.z - pos.z) - th; a = Math.atan2(Math.sin(a), Math.cos(a));
        lvs.m = Math.max(1, Math.round(bd * 3.3)); lvs.arrow = bd < 1.7 ? '●' : ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
        if (bd < 1.7 && Math.abs(v) < 1.4 && !air) {
            v *= Math.exp(-6 * dt); lvs.dig += dt / 4; if (Math.random() < dt * 14) burstDust(3); emitT = Math.min(emitT, 0.08);
            if (lvs.dig >= 1) { const q = lvs.v; lvs = null; deps.search.dig(q); score += 400; sound.thump(0.3); say('Ausgegraben! Durchgefroren, aber wohlauf. +400 Punkte', 4); return; }
        } else lvs.dig = Math.max(0, lvs.dig - dt * 0.5);
        if ((lvsT -= dt) <= 0) { lvsT = lvs.dig > 0 ? 0.45 : 0.1 + 1.1 * Math.min(1, bd / 30); sound.beep(2100 - Math.min(700, bd * 25), 0.045, 0.1); }
    };

    const resetPose = () => {
        mesh.userData.setCarry(false); mesh.userData.setPose({});
        mesh.scale.setScalar(PLAYER_SCALE); mesh.visible = true;
    };
    const place = (x, z, heading) => {
        pos.set(x, surfaceAt(x, z), z); lastGround = pos.y;
        th = heading; camTh = heading; v = 0; vy = 0; air = false; steerS = 0; walking = false;
        trLast = null; trGap = true;
        const dx = Math.sin(th), dz = Math.cos(th);
        camPos.set(x - dx * 5, pos.y + 2.4, z - dz * 5);
        camLook.set(x + dx * 5, pos.y + 0.8, z + dz * 5);
    };

    // Abgestellte Fahrzeuge: wer aussteigt, lässt das Fahrzeug stehen und kann später wieder einsteigen.
    const parked = [];
    const parkVehicle = (d) => {
        const u = d.mesh.userData;
        if (u.setLean) u.setLean(0, 0, 0);
        if (u.setBrake) u.setBrake(false);
        if (u.setRider) u.setRider(false);                                   // abgestellt sitzt niemand drauf
        d.carry = null; d.air = false; d.vy = 0; d.parkTh = th;
        parked.push({ d, x: d.mesh.position.x, z: d.mesh.position.z });
        while (parked.length > 8) scene.remove(parked.shift().d.mesh);       // die ältesten räumt der Betrieb weg
    };
    const readInput = () => {
        const k = (...names) => names.some(n => keys.has(n));
        return {
            left: input.left || k('a', 'arrowleft'),
            right: input.right || k('d', 'arrowright'),
            brake: input.brake || k('s', 'arrowdown', ' '),
            tuck: input.tuck || k('w', 'arrowup'),
            up: input.up || k('r', 'pageup'), down: input.down || k('f', 'pagedown'),      // nur der Heli: steigen / sinken
            // getrennt nach Herkunft: beim Skating sind die Seitentasten am Handy der Kraftregler
            padL: input.left, padR: input.right, keyL: k('a', 'arrowleft'), keyR: k('d', 'arrowright')
        };
    };

    /** Oben aussteigen: an den Beginn der nächsten Abfahrt, sonst neben die Bergstation. */
    const endRideView = () => {
        resetPose(); tow.visible = false; cabinIn.removeFromParent();
        camera.near = NEAR0; camera.updateProjectionMatrix();
    };
    /**
     * Oben aussteigen: neben der Bergstation stehen bleiben. Von dort entscheidet der Spieler
     * selbst, wohin er geht oder fährt.
     */
    const arrive = () => {
        const r = ride.route, tx = toW(r.top.gx), tz = toW(r.top.gy), dir = th;
        endRideView();
        ride = null;
        let spot = null;
        for (let rad = 4; rad <= 16 && !spot; rad += 2) {
            for (const off of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
                const a = dir + off, q = { x: tx + Math.sin(a) * rad, z: tz + Math.cos(a) * rad, th: a };
                if (clearSpot(q)) { spot = q; break; }
            }
        }
        if (spot) place(spot.x, spot.z, spot.th); else place(tx, tz, dir);
        say(deps.touch?.() ? 'Oben – Bild gedrückt halten zum Losgehen' : 'Oben – mit W gehst oder fährst du los');
    };
    /** Nächstes bergwärts fahrendes Fahrzeug, das gerade aus der Talstation kommt. */
    const boardable = (model, any) => {
        let best = null, bd = any ? Infinity : 0.05;
        for (const c of model.carriers) if (c.up && Number.isFinite(c.along) && c.along < bd) { bd = c.along; best = c; }
        return best;
    };
    const stepRide = (dt) => {
        v = 0;
        if (ride.model) {
            // ----- echte Mitfahrt: die Figur sitzt im Fahrzeug der Anlage -----
            if (!ride.car) {
                ride.wait += dt;
                // Nur in eine fahrende Anlage steigen: im Bau stehen die Fahrzeuge still (und unsichtbar)
                // (EIN Fahrzeug beobachten, nicht die Summe aller: Berg- und Talfahrt heben sich darin genau auf – die Anlage galt als stehend)
                const sum = ride.model.carriers[0]?.along || 0;
                if (ride.sum !== undefined && sum !== ride.sum) ride.moving = true;
                ride.sum = sum;
                // Pendelbahn: die Kabine steht planmäßig in der Station und ist die halbe Zeit oben – warten, bis sie unten hält
                // (früher galt die stehende Kabine als „im Bau", und es gab nur die Ersatzfahrt am Hang entlang)
                const pend = ride.model.carriers.some(k => 'atStation' in k);
                if (pend) {
                    if (!ride.route.ready && !ride.route.legacy && ride.wait > 2.5) { ride.model = null; return; }   // noch im Bau
                    if (!ride.told && ride.wait > 1.5) { ride.told = true; say('Die Kabine kommt gleich – einen Moment'); }
                } else if (!ride.moving) { if (ride.wait > 2.5) ride.model = null; return; }
                const c = pend ? ride.model.carriers.find(k => k.up && k.atStation && k.along < 0.02) : boardable(ride.model, ride.wait > 12);
                if (!c) { if (ride.wait > (pend ? 80 : 20)) { ride.model = null; } return; }
                ride.car = c; ride.last = c.along; ride.still = 0;
                ride.seat = Math.max(0, (c.info?.seats || 1) - 1);
                // Kabine: Blick vom eigenen Platz. Sessel und Bügel: Kamera dicht an der Figur.
                ride.inside = !ride.ground && !ride.chair;
                if (ride.inside) {
                    fitCabin(c);
                    // Platz mittig in der vorderen Reihe, Blick durch die Frontscheibe – an den Seiten
                    // stehen Ecksäulen und der Skiköcher im Bild
                    const inf = c.info || {}, rows = inf.rows || 1, perRow = Math.ceil((inf.seats || 1) / rows);
                    ride.seat = Math.min((inf.seats || 1) - 1, perRow * (rows - 1) + Math.floor((perRow - 1) / 2));
                    // große Kabine: eine Reihe weiter hinten, dann sieht man auch etwas vom Innenraum
                    const big = c.mesh.userData.cabinBox || c.mesh.userData.bigCabin;
                    if (big && rows > 2) ride.seat = Math.max(0, ride.seat - perRow);
                    if (inf.view != null) ride.seat = inf.view;             // Kabinen mit Bänken: hinten sitzen, dann ist der Raum davor zu sehen
                    mesh.visible = false; lookYaw = 0.22; lookPitch = big ? -0.03 : -0.1;
                    camera.near = 0.05; camera.updateProjectionMatrix();
                } else { lookYaw = ride.chair ? 0.55 : 0.35; lookPitch = ride.chair ? -0.16 : -0.05; }   // schräg von hinten oben
                emitT = 0;
            }
            const c = ride.car;
            ride.still = c.along === ride.last ? ride.still + dt : 0; ride.last = c.along;
            if (ride.still > 3 && !c.atStation) {       // Anlage steht (noch im Bau): Ersatzfahrt am Hang entlang
                endRideView();
                ride.model = null; ride.car = null; ride.inside = false; ride.t = 0;
                return;
            }
            if (!c.up || c.along >= 0.985) { arrive(); return; }
            // Lage des Fahrzeugs in DIESEM Bild (die Szene hat es eben erst weiterbewegt)
            c.mesh.updateWorldMatrix(true, false);
            ride.model.seatPos(c, ride.seat, _seat);
            if (ride.chair) {
                // auf der Sitzfläche Platz nehmen: Hüfte auf Sitzhöhe, Rücken an der Lehne
                c.mesh.worldToLocal(_seat);
                _seat.y = -0.64 - mesh.userData.hipY * PLAYER_SCALE; _seat.z = -0.05;
                c.mesh.localToWorld(_seat);
            } else if (ride.ground) {
                _seat.y = surfaceAt(_seat.x, _seat.z);   // am Bügel: die Ski bleiben im Schnee
            }
            pos.copy(_seat);
            if (ride.ground) placeTow(c, ride.route.liftKind === 'platter');
            mesh.scale.setScalar(ride.inside ? PLAYER_SCALE * (c.info?.scale || 1) : PLAYER_SCALE);
            return;
        }
        // ----- Ersatz ohne Fahrzeuge (Förderband, Anlage im Bau): am Hang entlang nach oben -----
        ride.t = Math.min(1, ride.t + dt / ride.dur);
        const e = ride.t * ride.t * (3 - 2 * ride.t);
        const x = ride.ax + (ride.bx - ride.ax) * e, z = ride.az + (ride.bz - ride.az) * e;
        const lift = ride.h * Math.sin(Math.PI * Math.min(1, ride.t * 6, (1 - ride.t) * 6) / 2);
        pos.set(x, surfaceAt(x, z) + lift, z);
        if (ride.t >= 1) arrive();
    };

    const stepSki = (dt, inp) => {
        if (tumble.active) {                                // überschlägt sich: der Sturz führt die Figur
            const going = tumble.step(dt), tp = tumble.pos;
            pos.set(tp.x, Math.max(surfaceAt(tp.x, tp.z), tp.y - 0.5 * PLAYER_SCALE), tp.z); v = 0; vy = 0; air = false; jump = null;   // die Kamera folgt auch der Flughöhe
            if (!going) pos.y = surfaceAt(tp.x, tp.z);
            if (!going) {
                th = tumble.heading; crashT = 1.1;
                const m = Math.round(tumble.dist / tile * 100 / 30);
                if (m >= 8) say(`Abflug über ${m} m${tumble.hits >= 4 ? ' – was für ein Sturz!' : ''}`, 3);
            }
            return 0;
        }
        tumble.step(dt);                                    // lose Ski und Stöcke kommen noch zur Ruhe
        if (crashT > 0) {                                   // gestürzt: ausrutschen, dann wieder aufstehen
            crashT -= dt; v *= Math.exp(-2.5 * dt);
            if (crashT <= 0) tumble.regear();
            inp = { left: false, right: false, brake: false, tuck: false };
        }
        if (air && jump && jump.tricks) {                   // in der Luft: Eingaben drehen die Figur, nicht die Fahrt
            jump.spin -= ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * SPIN_RATE * (jump.ice ? 1.5 : 1) * dt;
            if (!jump.ice) jump.flip += ((inp.tuck ? 1 : 0) - (inp.brake ? 1 : 0)) * FLIP_RATE * dt;   // auf dem Eis nur Drehsprünge
        }
        if (air && jump && jump.mini) {                     // kleiner Hüpfer: Ski querstellen (Shifty), Bremsen = Grab, vorwärts = Spread Eagle
            const h = jump.held; if (!inp.left) h.l = false; if (!inp.right) h.r = false; if (!inp.brake) h.b = false; if (!inp.tuck) h.t = false;
            const f = jump.force || { sd: 0, sp: 0 };
            const k = ease(18, dt), sd = f.sd || (inp.left && !h.l ? 1 : 0) - (inp.right && !h.r ? 1 : 0), gb = inp.brake && !h.b;
            jump.sh += (sd * 0.95 - jump.sh) * k; jump.gr += ((gb ? 1 : 0) - jump.gr) * k; jump.sp += (((f.sp || (inp.tuck && !h.t)) && !gb && !sd ? 1 : 0) - jump.sp) * k;
            jump.shMax = Math.max(jump.shMax, Math.abs(jump.sh)); if (jump.gr > 0.6) jump.grT += dt; if (jump.sp > 0.6) jump.spT += dt;
        }
        if (autoSk) inp = { ...inp, left: inp.keyL, right: inp.keyR };      // Skating: die Seitentasten lenken nicht
        const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        steerS += (steer - steerS) * ease(skiT.quick, dt);
        // Kantenwechsel: beim Umsteigen von einer Kurve in die nächste kurz entlasten (hoch), dann tief in den Schwung
        if (Math.sign(steerS) !== edgeSide && Math.abs(steerS) > 0.12) { edgeSide = Math.sign(steerS); if (v > 3) hop = 1; }
        hop = Math.max(0, hop - dt * 3.2);
        tuckS += ((inp.tuck ? 1 : 0) - tuckS) * ease(6, dt);
        brakeS += ((inp.brake ? 1 : 0) - brakeS) * ease(8, dt);
        // QUERSTOPP: wer aus dem Tempo bremst, stellt die Ski quer (statt Pflug) – Seite nach der letzten Kurve; reine Darstellung,
        // gebremst wird wie bisher. Erst nach 0,2 s Halten (kurz angetippt ist der Hüpfer), unter Schritttempo dreht die Figur zurück.
        {
            const on = inp.brake && brT > 0.2 && !air && !walking && !striding && !skating && (stopS > 0.05 ? v > 1.2 : v > 4.5);
            if (on && stopS < 0.05) stopSide = Math.abs(steerS) > 0.1 ? Math.sign(steerS) : (edgeSide || 1);
            stopS += ((on ? 1 : 0) - stopS) * ease(on ? 7 : 4, dt);
        }
        {   // wie wild wird gelenkt? schnelle Richtungswechsel der Eingabe füllen `wildS`, es klingt in gut einer Sekunde ab
            const sg0 = inp.left && !inp.right ? -1 : inp.right && !inp.left ? 1 : 0;
            if (sg0 && wildLast && sg0 !== wildLast) wildS = Math.min(1, wildS + 0.34);
            if (sg0) wildLast = sg0;
            wildS = Math.max(0, wildS - dt * 0.55);
        }
        // Lenken: im Stand auf der Stelle, mit dem Tempo weitere Bögen
        const yawMax = (1.75 / (1 + v * 0.05)) * skiT.agile;
        th -= steerS * yawMax * (air ? (jump && jump.tricks ? 0 : 0.25) : 1 - 0.35 * deepS * (1 - 0.7 * skiT.float)) * dt;
        // LENKHILFE auf der Wettkampfstrecke: die Figur zieht von selbst sanft auf die Linie außen um das nächste Tor.
        // Wer selbst lenkt, bestimmt – dann hilft sie nur noch wenig mit.
        let asNow = 0;
        if (race && curRun && curRun.course && !air && v > 2 && race.gates.length > 1) {
            // Zielpunkt ein Stück voraus auf der Linie, die außen von Tor zu Tor schwingt (weicher Übergang dazwischen)
            const G = race.gates, n = race.next, sl = curRun.course === 'race_sl', out = (g) => g.across + (g.sg || 1) * (sl ? 0.5 : 0.8);
            const look = Math.max(3, v * 0.38), al = curRun.along + look;
            let k1 = Math.min(n, G.length - 1); while (k1 < G.length - 1 && G[k1].along < al) k1++;
            const g1 = G[k1], g0 = k1 > 0 ? G[k1 - 1] : null;
            let tc = out(g1);
            // nach dem letzten Tor: gerade auf die Mitte der Ziellinie zu (sonst trug es die Figur seitlich aus der Strecke)
            if (n >= G.length) tc = curRun.bend ? curRun.bend(Math.min(al, curRun.hl)) : (G[G.length - 1].across + G[G.length - 2].across) / 2;
            else if (g0 && al < g1.along) { const f = clamp((al - g0.along) / Math.max(0.1, g1.along - g0.along), 0, 1), w = 0.5 - 0.5 * Math.cos(Math.PI * f); tc = out(g0) * (1 - w) + tc * w; }
            const dA = look, dC = tc - curRun.across;
            const want = Math.atan2(Math.sin(curRun.axis) * dA + curRun.px * dC, Math.cos(curRun.axis) * dA + curRun.pz * dC);
            const d = Math.atan2(Math.sin(want - th), Math.cos(want - th)), vEasy = sl ? 13.5 : curRun.course === 'race_gs' ? 14 : 19,
                hk = 1 - 0.85 * clamp((v - vEasy) / (sl ? 4.5 : 3.5), 0, 1),          // wer zu schnell ist, bekommt kaum noch Hilfe – dann geht das Tor verloren
                // Slalom: die Figur fährt von selbst dicht an jede Stange – es sei denn, sie ist viel zu schnell oder der Spieler
                // reißt wild am Lenker (`wildS`: schnelle Lenkwechsel)
                k = (sl ? (Math.abs(steerS) > 0.15 ? 0.55 : 0.95) * (1 - 0.8 * wildS) : (Math.abs(steerS) > 0.15 ? 0.22 : 0.5)) * hk * yawMax * dt;
            th += clamp(d, -k, k); asNow = -clamp(d, -k, k) / Math.max(1e-5, yawMax * dt);
            if (sl && Math.abs(steerS) > 0.15) { th += steerS * yawMax * 0.45 * (1 - wildS) * hk * dt; asNow -= steerS * 0.45 * (1 - wildS) * hk; }      // die eigene Lenkung zählt im Slalom nur noch halb – sonst lenkt man gegen die Hilfe an der Stange vorbei
            // UNAUFFÄLLIGE HILFE: liegt die Figur innen von der Linie, wird sie quer ein wenig hinausgezogen. Gebremst wird NICHT
            // mehr, und über dem Tempo, bei dem die Bögen gehen (`vEasy`), lässt alle Hilfe nach (`hk`): Vollgas kostet Tore.
            const al0 = curRun.along; let j1 = Math.min(n, G.length - 1), tn = out(G[j1]);
            const j0 = j1 > 0 ? G[j1 - 1] : null;
            if (n >= G.length) tn = curRun.across;
            else if (j0 && al0 < G[j1].along) { const f = clamp((al0 - j0.along) / Math.max(0.1, G[j1].along - j0.along), 0, 1), w = 0.5 - 0.5 * Math.cos(Math.PI * f); tn = out(j0) * (1 - w) + tn * w; }
            if (n < G.length) {
                const sgn = G[j1].sg || 1, miss = (tn - curRun.across) * sgn;           // > 0: zu weit innen
                const near = clamp(1 - (G[j1].along - al0) / 14, 0.25, 1);
                if (sl) {       // Slalom: quer in BEIDE Richtungen an die Linie dicht an der Stange ziehen (innen = Tor verpasst, zu weit außen = kein Stangenkontakt)
                    const nr = clamp(1 - (G[j1].along - al0) / 5, 0, 1), hw = hk * (1 - 0.8 * wildS) * clamp(v / 6, 0, 1);
                    let sh = clamp(tn - curRun.across, -1, 1) * Math.min(1, (1.6 + 4.5 * nr) * hw * dt);
                    // kurz vor der Stange nie auf der FALSCHEN (inneren) Seite ankommen: was bis zur Linie fehlt, wird zügig nachgeholt
                    const lack = (G[j1].across + sgn * 0.3 - (curRun.across + sh)) * sgn;
                    if (nr > 0.3 && lack > 0) sh += sgn * Math.min(lack, 7 * nr * hw * dt);
                    pos.x += curRun.px * sh; pos.z += curRun.pz * sh;
                } else
                if (miss > 0) { const sh = Math.min(miss, (0.3 + 0.5 * near) * hk * dt) * sgn * clamp(v / 6, 0, 1); pos.x += curRun.px * sh; pos.z += curRun.pz * sh; }
            }
        }
        {   // Carving: passt der gefahrene Bogen zum Radius des Skis?
            const om = Math.abs(steerS) * yawMax, rT = om > 0.03 ? v / om : 1e6, R = skiT.r / M_U, rMin = R * 0.5 / (skiT.grip || 1), rMax = R * 1.7;
            const turning = !air && !ice && v > 2.5 && Math.abs(steerS) > 0.1;
            const skid = turning ? clamp((rMin - rT) / rMin * 1.6, 0, 1) : 0, flut = turning ? clamp((rT - rMax) / rMax * 1.5, 0, 1) : 0;
            const q = turning ? (1 - skid) * (1 - 0.6 * flut) * clamp((v - 2.5) / 3, 0, 1) * (1 - brakeS) * Math.abs(steerS) : 0;
            carveS += (q - carveS) * ease(6, dt); skidS += (skid * Math.abs(steerS) - skidS) * ease(7, dt); flutS += (flut - flutS) * ease(4, dt);
            turnR = turning ? rT * M_U : 0;
        }      // im Tiefschnee dreht der Ski träger
        const dx = Math.sin(th), dz = Math.cos(th);
        const e = 0.6;
        const s = (surfaceAt(pos.x + dx * e, pos.z + dz * e) - surfaceAt(pos.x - dx * e, pos.z - dz * e)) / (2 * e);
        if (!air) {
            const gx = toG(pos.x), gy = toG(pos.z);
            const snow = hasSnowAt(gx, gy) || onCatTrack(pos.x, pos.z), forest = isForest(pos.x, pos.z);
            // Gehen: auf aperer Wiese immer; im Schnee, wenn man steht oder es bergauf geht und
            // „vorwärts" gedrückt ist – so kommt man überall weiter, auch den Hang hinauf.
            // Loipe: „vorwärts" ist der Skatingschritt – in der Ebene zügig, bergauf zäh; bergab läuft der Ski von selbst
            // Tiefschnee: nur abseits von Piste und Loipe – dort liegt, was das Wetter gebracht hat
            const onP = onPisteAt(pos.x, pos.z);
            // Pistenzustand: zerfahrene Piste macht die Fahrt unruhig (nur alle 0,3 s nachsehen)
            roughT -= dt;
            if (roughT <= 0) { roughT = 0.3; const gq = onP && snow && deps.pisteGroom ? deps.pisteGroom(pos.x, pos.z) : null; roughGoal = gq == null ? 0 : clamp((0.6 - gq) / 0.45, 0, 1); }
            roughS += (roughGoal - roughS) * ease(2.5, dt);
            if (roughS > 0.02 && !air && v > 2.5) {             // Schläge in den Ski: die Spur zittert, es bremst ein wenig
                const tt = performance.now() * 0.001, k = roughS * clamp(v / 12, 0.2, 1);
                th += (Math.sin(tt * 9.1) * 0.5 + Math.sin(tt * 15.7 + 1.1) * 0.3 + Math.sin(tt * 23.3) * 0.2) * 0.16 * k * dt;
                v *= 1 - 0.035 * roughS * dt;
            }
            deepS += ((snow && !onP ? clamp(deps.powder?.() ?? 0, 0, 1) : 0) - deepS) * ease(4, dt);
            const bRun = biaRun();
            nordic = snow && (bRun || loipeAt(pos.x, pos.z));
            // Auf der Loipe übernimmt die Figur das Lenken, sobald man in Laufrichtung losläuft. Wer selbst
            // lenkt (A / D), steigt aus; wer steht, kann sich frei drehen.
            const trk = bRun ? biaTrk() : (nordic || (autoSk && snow)) && deps.loipeTrack ? deps.loipeTrack(pos.x, pos.z) : null;   // läuft die Selbstlenkung, darf die Figur kurz neben die Spur geraten (Wende)
            autoCool -= dt;
            if (!bRun && (inp.keyL || inp.keyR)) { if (autoSk) autoCool = 1.5; autoSk = false; }
            if (!trk) autoSk = false;
            else if (!autoSk && autoCool <= 0 && inp.tuck && !inp.brake) {
                let d = trk.ang - th; d = Math.atan2(Math.sin(d), Math.cos(d));
                autoFlip = Math.abs(d) > Math.PI / 2;
                if (Math.abs(autoFlip ? Math.atan2(Math.sin(d + Math.PI), Math.cos(d + Math.PI)) : d) < 1.25) {
                    autoSk = true; power = Math.max(power, 0.35);
                    if (!powerTip) {
                        powerTip = true;
                        say(deps.touch?.() ? 'Loipe: rechte Taste = mehr Kraft · linke = weniger – gelenkt wird von selbst'
                            : 'Loipe: W = mehr Kraft · S = weniger – gelenkt wird von selbst (A / D: selbst lenken)', 5);
                    }
                }
            }
            if (bRun) { autoFlip = false; if (!autoSk && inp.tuck && !inp.brake) { autoSk = true; power = Math.max(power, 0.45); } }
            let skWant;
            if (autoSk) {
                const up = inp.tuck || inp.padR, down = inp.brake || inp.padL;
                power = clamp(power + ((up && !down ? 0.45 : 0) - (down ? 0.75 : 0)) * dt, 0, spent ? 0.22 : 1);
                // am Ende einer offenen Loipe wenden
                if ((trk.end === 1 && !autoFlip) || (trk.end === -1 && autoFlip)) autoFlip = !autoFlip;
                const ang = trk.ang + (autoFlip ? Math.PI : 0);
                let d = Math.atan2(trk.x + Math.sin(ang) * 2.5 - pos.x, trk.z + Math.cos(ang) * 2.5 - pos.z) - th;
                d = Math.atan2(Math.sin(d), Math.cos(d));
                th += clamp(d, -3.4 * dt, 3.4 * dt);
                // in der Wende und in engen Kurven Tempo herausnehmen, sonst trägt es die Figur aus der Spur
                const drive = (power > 0.02 ? 0.35 + 0.95 * power : 0) * (1 - 0.65 * clamp((Math.abs(d) - 0.35) / 0.9, 0, 1));
                skWant = s >= 0 ? 4.2 / (1 + s * 6) * drive : 4.2 * drive + Math.min(4, -s * 18);
                skating = power > 0.02 && s > -0.07;
                if (power <= 0.02 && v < 0.3 && !bRun) autoSk = false;           // steht: wieder frei drehen
            } else {
                skWant = !nordic ? 0 : s >= 0 ? 4.2 / (1 + s * 6) : 4.2 + Math.min(4, -s * 18);
                skating = nordic && inp.tuck && !inp.brake && s < 0.5 && v <= skWant + 0.4;
            }
            const stepping = !skating && !autoSk && inp.tuck && !inp.brake && v < 3.3 && s > -0.07 && s < 1.3;
            walking = !snow;
            // Eisbahn: laufen mit „vorwärts", ausgleiten ohne. „Bremsen" ist am Puck der Schuss, in Fahrt ein
            // kleiner Sprung (links/rechts dreht), im Stand die Bremse.
            const rk = rinkAt(pos.x, pos.z);
            ice = !!(rk && rk.inside);
            if (ice) {
                skating = false; walking = false; striding = false; nordic = false;
                if (inp.tuck && !inp.brake) v += (6.4 - v) * ease(1.0, dt);
                else v *= Math.exp(-(inp.brake && v <= 1.6 ? 6 : 0.3) * dt);
                v -= Math.abs(steerS) * v * 0.22 * dt;
                const hx = dx * rk.c - dz * rk.s, hz = dx * rk.s + dz * rk.c;       // Blickrichtung in Koordinaten der Bahn
                rk.rink.onGoal = (n) => { score += 100; achieve('aGoals', 1); say(`Tor! ${n}. Treffer · +100 Punkte`, 3); sound.thump(0.7); };
                if (inp.brake && !brakeHeld) {
                    if (rk.rink.shoot(rk.lx + hx * 0.3, rk.lz + hz * 0.3, hx, hz, v)) sound.thump(0.35);
                    else if (v > 1.6) { air = true; airT = 0; vy = 3.5; takeOff(); jump.tricks = true; jump.ice = true; }
                } else rk.rink.touch(rk.lx + hx * 0.3, rk.lz + hz * 0.3, hx * v, hz * v);
                if (!iceTip) {
                    iceTip = true;
                    say(deps.touch?.() ? 'Eisbahn: Bild halten = laufen · beide Tasten = Sprung, am Puck = Schuss aufs Tor'
                        : 'Eisbahn: W laufen · S = Sprung (A / D dreht), am Puck = Schuss aufs Tor', 5);
                }
            } else if (skating) {
                v += (skWant - v) * ease(1.4, dt);
                striding = false;
            } else if (walking || stepping) {
                const want = stepping || (walking && inp.tuck && !inp.brake) ? 2.9 / (1 + Math.max(0, s) * 1.2) / (1 + deepS * 0.8) : 0;      // durch tiefen Schnee stapft es sich mühsam
                v += (want - v) * ease(v > want ? 3.5 : 5, dt);
                striding = want > 0;
                if (walking && bumpT <= 0) { say(deps.touch?.() ? 'Kein Schnee – Bild gedrückt halten, dann geht es zu Fuß weiter' : 'Kein Schnee – mit W geht es zu Fuß weiter'); bumpT = 12; }
            } else {
                striding = false;
                let a = -G * s / Math.sqrt(1 + s * s);
                // Reibung: Piste gleitet, Tiefschnee bremst, im Wald erst recht
                const mu = forest ? 0.12 + deepS * 0.1 : onP ? 0.035 : 0.07 + deepS * 0.1 * (1 - 0.6 * skiT.float);      // Wald: die Stämme sind jetzt echte Hindernisse, der Schnee dazwischen bremst nur noch etwas mehr      // abseits: je tiefer der Neuschnee, desto mehr bremst er
                const gl = (skiT.glide || 1) * (onP ? wax.piste : wax.piste + (wax.powder - wax.piste) * Math.min(1, deepS * 2.5));      // Bauart und Wachs: Gleiten
                const drag = (0.0135 - 0.007 * tuckS) * v * v / gl + Math.abs(steerS) * v * (0.03 + 0.22 * skidS + 0.06 * flutS) + brakeS * (6 + v * 0.5);       // auf der Kante kostet die Kurve kaum Tempo, gerutscht viel
                if (v > 0.01) a -= mu * G / gl + drag;
                else if (!inp.tuck || a < mu * G) a = 0;         // wer steht, bleibt stehen (Kanten quer) – los geht es erst mit „vorwärts"
                if (inp.tuck && v < 3.4) a += 3.2;               // bergab anschieben mit den Stöcken
                if (curRun && curRun.type === 'halfpipe' && v > 1) a += 1.7 * (1 - brakeS);   // Schwung holen in der Rinne: so trägt es bis über die Kante
                v = clamp(v + a * dt, 0, V_MAX);
            }
            if (snow && !walking && !ice && v > 0.5) { achieve(nordic ? 'aLoipe' : 'aSki', v * dt * 3.3);      // gefahrene Meter
                if (wax.wax) { waxM += v * dt * 3.3; if (waxM > 250) { addWaxWear(waxM); waxM = 0; wax = getWax(); } } }
            // Schneestaub: mit dem Tempo mehr, in der Kurve und beim Bremsen eine Fahne
            // RENNEN: die Lenkhilfe dreht die Figur, ohne dass gelenkt wird – ihr Ausschlag (`asS`) zählt für Schräglage und Staub mit;
            // in scharfen Bögen wirft die Kante eine kräftige, flache Fahne zur Seite
            asS += (asNow - asS) * ease(7, dt); raceS += ((race ? 1 : 0) - raceS) * ease(3, dt);
            const turn = clamp(steerS + asS, -1.25, 1.25), sharp = raceS * clamp((Math.abs(turn) - 0.4) / 0.5, 0, 1);
            const spray = snow && !ice && !walking && !striding && !skating && v > 1.5 ? (v * 8 + (Math.abs(steerS) * 14 * (0.3 + 2.4 * skidS + deepS) + brakeS * 18 + stopS * 46 + sharp * 44) * v) * (1 + 4.5 * deepS) : 0;       // geschnitten staubt es kaum, gerutscht kräftig
            // POWER CARVE: gut eine Sekunde sauber und schnell auf der Kante → die Innenhand geht in den Schnee
            const pc = snow && !air && !ice && !walking && !striding && !skating && !crashT && carveS > 0.42 && Math.abs(steerS) > 0.45 && v > 6 && tuckS < 0.3 && brakeS < 0.2;
            pcT = pc ? pcT + dt : air ? pcT : Math.max(0, pcT - dt * 4);          // ein kurzer Hüpfer bricht den Power Carve nicht ab
            pcS += ((pcT > 0.4 ? 1 : 0) - pcS) * ease(pcT > 0.4 ? 4 : 7, dt);
            if (pcS > 0.6) { pcM += v * dt * 3.3; if (pcM >= 25) { pcM -= 25; score += 10; } }       // je 25 m zehn Punkte
            handDust(dt);
            stepDust(dt, Math.min(460 + 240 * sharp, spray), clamp(turn * (1 + 0.6 * sharp) + stopSide * stopS * 1.2, -1.9, 1.9) * Math.min(1, v / 6));
        } else { stepDust(dt, 0, 0); skating = false; autoSk = false; pcT = 0; pcS = 0; asS = 0; raceS = 0; }
        bumpT -= dt; boardT -= dt; brakeHeld = inp.brake;
        {   // Rodelbahn: aufsitzen, sobald man auf ihr fährt; absteigen erst nach einem Augenblick daneben
            const wantSled = !ride && !drive && !glide && !ice && !walking && !striding && !skating && !crashT && !tumble.active && rodelAt(pos.x, pos.z);
            if (wantSled === sled) sledT = 0;
            else if ((sledT += dt) > (wantSled ? 0.15 : 0.9)) {
                sled = wantSled; sledT = 0;
                if (sled && !sledTip) { sledTip = true; say('Rodelbahn: lenken wie auf Ski · Bremsen = Füße in den Schnee', 4); }
            }
        }
        if (mesh.userData.carrying !== walking) mesh.userData.setCarry(walking);
        if (mesh.userData.onIce !== ice) mesh.userData.setIce(ice);
        if (mesh.userData.onSled !== sled && mesh.userData.setSled) mesh.userData.setSled(sled);
        { const gd = !!(curRun && curRun.course === 'race_sl' && (race || comp)); if (mesh.userData.setGuards && !!mesh.userData.guards !== gd) mesh.userData.setGuards(gd); }
        // Weiterfahren, sofern nichts im Weg steht
        // v ist das Tempo entlang der Schneeoberfläche: am Steilhang (Halfpipe-Wand) geht davon wenig in die Waagerechte
        if (!air) hCos = 1 / Math.sqrt(1 + s * s);
        let nx = pos.x + dx * v * hCos * dt, nz = pos.z + dz * v * hCos * dt;
        if (air && jump && jump.pipe) {                     // über der Pipe-Kante: zurück in die Wand und ein Stück die Rinne hinunter
            nx += (jump.pipe.ix * 2.5 + jump.pipe.ax * 2.6) * dt; nz += (jump.pipe.iz * 2.5 + jump.pipe.az * 2.6) * dt;
        }
        // Bande der Eisbahn: aufs Eis und herunter geht es nur durch den Eingang vorn in der Mitte
        let board = false;
        if (v > 0) {
            const ra = rinkAt(pos.x, pos.z), rb = rinkAt(nx, nz);
            const inA = !!(ra && ra.inside), inB = !!(rb && rb.inside);
            if (inA !== inB) {
                const q = inA ? rb || ra : ra || rb, R = q.rink;          // der Punkt außerhalb der Eisfläche
                if (!(Math.abs(q.lx) < R.gate - 0.15 && q.lz > 0)) {
                    board = true;
                    // an der Bande abprallen: Fahrtrichtung spiegeln
                    let hx = dx * q.c - dz * q.s, hz = dx * q.s + dz * q.c;
                    if (Math.abs(q.lx) >= R.hw - 0.12) hx = -hx; else hz = -hz;
                    th = Math.atan2(hx * q.c + hz * q.s, -hx * q.s + hz * q.c);
                    v *= inA ? 0.45 : 0;
                    if (boardT <= 0) { boardT = 6; say(inA ? 'Bande – hinaus geht es durch den Eingang bei den Bänken' : 'Bande – der Eingang ist vorn in der Mitte bei den Bänken', 2.6); if (inA) sound.thump(0.3); }
                }
            }
        }
        // Baum oder Liftstütze: mit wenig Tempo gleitet man daran ab, mit viel gibt es einen Sturz
        const hit = !board && deps.solidHit ? deps.solidHit(nx, nz, 0.24, false, v < 1.6 || !!duel) : null;   // im Schritttempo schiebt man sich an Leuten vorbei
        if (hit) {
            const into = -(dx * hit.nx + dz * hit.nz) * v;                // Tempo auf das Hindernis zu
            nx += hit.nx * hit.depth; nz += hit.nz * hit.depth;           // herausschieben
            if (hit.kind === 'net') {                                     // Fangnetz: es gibt nach und hält auf, ohne Sturz
                if (into > 2.2 && bumpT <= 0) { bumpT = 1.4; burstDust(26); sound.thump(0.35); camKick = Math.max(camKick, 0.35); if (into > 5) say('Ins Fangnetz – nichts passiert', 2.2); }
                const tx = dx + hit.nx * (dx * -hit.nx + dz * -hit.nz), tz = dz + hit.nz * (dx * -hit.nx + dz * -hit.nz);
                if (Math.hypot(tx, tz) > 0.2) th = Math.atan2(tx, tz);
                v = Math.max(0, v - Math.max(0, into) * 0.85);
            } else if (into > CRASH_V + (hit.kind === 'pad' ? 3.5 : 0) && crashT <= 0) {
                { const v0 = v; crashT = 1.7; v *= 0.12; wipe(v0, hit.nx, hit.nz); } burstDust(60); sound.thump(1); camKick = 1;
                say(HIT_FALL[hit.kind] || 'Gestürzt', 2.6);
            } else if (into > 0) {
                // an der Tangente entlang weiter: Richtung dorthin drehen, das Tempo auf das Hindernis zu geht verloren
                const tx = dx + hit.nx * (dx * -hit.nx + dz * -hit.nz), tz = dz + hit.nz * (dx * -hit.nx + dz * -hit.nz);
                if (Math.hypot(tx, tz) > 0.2) th = Math.atan2(tx, tz);
                v = Math.max(0, v - into * 0.7);
                if (into > 2.5 && bumpT <= 0) { bumpT = 1.2; sound.thump(Math.min(0.7, into / 9)); camKick = 0.4; if (hit.kind === 'tree') burstDust(18); }
            }
        }
        const why = board ? null : v > 0 ? blockedAt(nx, nz) : null;
        if (board) { /* bleibt stehen bzw. prallt ab */ }
        else if (why && !blockedAt(pos.x, pos.z)) {
            // An Wand, Fels oder Ufer entlanggleiten: geht es in EINER Achse weiter, nimmt die Figur diese Richtung und
            // verliert nur das Tempo auf das Hindernis zu. Frontal mit viel Tempo gegen Haus oder Fels = Sturz.
            const freeX = !blockedAt(nx, pos.z), freeZ = !blockedAt(pos.x, nz);
            const sx = freeX ? dx : 0, sz = !freeX && freeZ ? dz : 0, keep = Math.abs(sx) + Math.abs(sz);
            const into = v * Math.sqrt(Math.max(0, 1 - keep * keep));
            if (keep > 0.25 && why !== 'edge') {
                if (sx) pos.x = nx; else pos.z = nz;
                th = Math.atan2(sx, sz); v = Math.max(0, v * keep - into * 0.3);
                if (into > 3 && bumpT <= 0) { bumpT = 1.2; sound.thump(Math.min(0.7, into / 9)); camKick = 0.4; }
            } else {
                if (into > CRASH_V + 1.5 && crashT <= 0 && (why === 'building' || why === 'rock')) {
                    crashT = 1.7; wipe(v, -dx, -dz); burstDust(50); sound.thump(1); camKick = 1;
                    say(why === 'rock' ? 'Fels – gestürzt' : 'Hauswand – gestürzt', 2.6);
                } else if (v > 2) say(why === 'water' ? 'Wasser – hier geht es nicht weiter'
                    : why === 'edge' ? 'Ende des Skigebiets'
                    : why === 'rock' ? 'Fels im Weg' : 'Gebäude im Weg');
                v = 0;
            }
        } else { pos.x = nx; pos.z = nz; }
        // Höhe: am Boden kleben – außer das Gelände fällt schneller weg, als man fällt (Kuppe, Schanze)
        const ground = surfaceAt(pos.x, pos.z);
        // so schnell steigt oder fällt der Boden unter den Skiern – steigen kann man höchstens mit dem eigenen Tempo
        // (an einer Stufe, etwa der Kante der Halfpipe, spränge der Wert sonst ins Uferlose)
        const gvy = Math.min(v, (ground - lastGround) / Math.max(dt, 1e-3));
        lastGround = ground;
        // Bremsen kurz antippen (unter 0,2 s) = Hüpfer – nur in Fahrt auf Schnee
        let hopNow = false;
        if (inp.brake) brT += dt; else { hopNow = brT > 0 && brT < 0.2 && !air && !ice && !walking && !striding && !skating && !crashT && v > 5; brT = 0; }
        if (air) {
            vy -= FALL * dt; pos.y += vy * dt;
            if (pos.y <= ground) { land(ground, gvy); }
            else { airT += dt; if (jump) jump.t += dt; }
        } else if (hopNow) {                                // angetippt: kleiner Hüpfer aus den Knien
            airT = 0; vy = gvy + 2.2; takeOff(); air = true; pos.y = ground + 2.2 * dt; sound.thump(0.15);       // flach: rund 25 cm über dem Hang
            jump.tricks = false; jump.mini = !jump.race; jump.held.b = false;
            // was beim Antippen gehalten wird, wählt den Trick – er läuft von selbst ab
            jump.force = { sd: (inp.left ? 1 : 0) - (inp.right ? 1 : 0), sp: inp.tuck ? 1 : 0 };
            if (!jump.race && miniTips < 4 && !jump.force.sd && !jump.force.sp) { miniTips++;
                say(deps.touch?.() ? 'Trick: eine Seitentaste halten und die andere kurz antippen = Shifty · Bild halten und beide antippen = Spread Eagle'
                    : 'Trick: A oder D halten und S antippen = Shifty · W halten und S antippen = Spread Eagle', 5); }
        } else if (v > 4 && gvy < vy - FALL * dt - (race ? (curRun && curRun.course === 'race_sl' ? 99 : 0.75) : 0.6 - 0.48 * clamp((v - 6) / 7, 0, 1))) {      // im Rennen bleiben die Ski am Schnee (in der Luft lenkt niemand)       // je schneller, desto kleiner die Kante, die schon abhebt
            airT = 0; takeOff();
            edgeAt = curRun && curRun.course === 'race_dh' ? { x: pos.x, z: pos.z } : null;      // Sprungkante der Abfahrt: Weite ansagen
            vy += 0.3 * clamp((v - 7) / 7, 0, 1);            // bei Tempo trägt es über die Kante hinaus
            air = true; vy -= FALL * dt; pos.y += vy * dt;
            if (pos.y <= ground) { pos.y = ground; air = false; vy = gvy; }
        } else { pos.y = ground; vy = gvy; }
        squat = Math.max(0, squat - dt * 2.2);
        // Rennstrecke: Zeit läuft vom ersten bis zum letzten Tor
        const q = runAt(pos.x, pos.z, !!(race || comp), race ? race.key : comp ? comp.q.rn : null);
        curRun = q;
        if (q && q.type === 'racecourse') {
            if (!race && !comp && !duel && q.along < -q.hl + 3 && v > 2) {
                beginRace(q);
                say(race.gates.length ? `${q.label || 'Riesentorlauf'} – ${race.gates.length} Tore, außen herum · die Zeit läuft` : 'Riesentorlauf – die Zeit läuft', 3);
                sound.thump(0.25);
            } else if (race) {
                // Slalom: der Schlag gegen die Stange beginnt gut eine Drittelsekunde VOR dem Tor – der Arm holt aus, trifft an der Stange und zieht durch
                if (q.course === 'race_sl' && q.knock && race.next < race.gates.length && punchGate !== race.next && !air) {
                    const gt = race.gates[race.next], dA = gt.along - q.along;
                    if (dA < Math.max(1.2, v * 0.36) && Math.abs(q.across - gt.across) < 1.1) { const rx = Math.cos(th), rz = -Math.sin(th), side = (q.px * rx + q.pz * rz) * (gt.across - q.across); punchL = side < 0;      /* die Hand, die der Stange GEGENÜBER liegt (gemessen: mit > 0 schlug die torseitige Hand vom Tor weg) */ punch = 1; punchGate = race.next; }
                }
                // Tore: jedes muss auf seiner Seite AUSSEN umfahren werden; wer innen durchsticht, bekommt Strafzeit
                while (race.next < race.gates.length && q.along >= race.gates[race.next].along) {
                    const gt = race.gates[race.next], sg = gt.sg || Math.sign(gt.across) || 1;
                    // Kippstange: wer dicht an der Stange vorbeifährt, räumt sie ab (sie federt zurück)
                    if (q.knock && Math.abs(q.across - gt.across) < 0.75) {
                        q.knock(gt.i ?? race.next, 0, clamp(v / 9, 0.5, 1.2)); sound.thump(0.2);
                        // Slalom: die Stange steht innen – weggeschlagen wird sie mit der GEGENÜBERLIEGENDEN (äußeren) Hand quer vor dem Körper
                        if (race.ev) race.ev.push({ t: race.t, s: 10 + v, kind: 'gate', gi: gt.i ?? race.next, pw: clamp(v / 9, 0.5, 1.2), txt: `Tor ${race.next + 1}` });
                        if (q.course === 'race_sl' && punchGate !== race.next) { const rx = Math.cos(th), rz = -Math.sin(th), side = (q.px * rx + q.pz * rz) * (gt.across - q.across); punchL = side < 0;      /* die Hand, die der Stange GEGENÜBER liegt (gemessen: mit > 0 schlug die torseitige Hand vom Tor weg) */ punch = 0.7; punchGate = race.next; }      // Notbehelf: der Schlag beginnt sonst schon VOR dem Tor (siehe unten)
                    }
                    if (race.prev < gt.along + 2 && sg * (q.across - gt.across) >= -(gt.tol ?? 0.5)) { race.hit++; sound.thump(0.12); }
                    else { race.pen += RACE_PEN; say(`Tor ${race.next + 1} verpasst · +${fmtS(RACE_PEN)}`, 1.6); sound.thump(0.6); }
                    race.next++;
                }
                race.prev = q.along;
                if (q.along > (q.fin ?? q.hl - 1.5)) finishRace();
            }
        } else if (race) { race = null; if (ghostMesh) ghostMesh.visible = false; }      // Strecke verlassen
        if (race) {
            race.recT -= dt;
            if (race.recT <= 0) { race.recT = 0.1; race.rec.push(pos.x, pos.y, pos.z, th); }
            stepGhost();
        }
        if (race) { race.t += dt; emitT = Math.min(emitT, 0.05); }
        else if (ghostMesh && ghostMesh.visible) ghostMesh.visible = false;
        // Einkehr möglich? Langsam und nah an einer Hütte
        hutOffer = null;
        if (v < 3 && deps.huts) {
            let bd = 8;
            for (const h of deps.huts()) { const d = Math.hypot(h.x - pos.x, h.z - pos.z); if (d < bd) { bd = d; hutOffer = h; } }
        }
        stepLvs(dt);
        catOffer = null;
        if (v < 3) {
            let bd = 11;
            if (deps.cat) for (const r of deps.cat.garages()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z); if (d < bd) { bd = d; catOffer = { kind: 'cat', x: r.x, z: r.z }; } }
            if (deps.car) for (const r of deps.car.lots()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z) - 2; if (d < bd) { bd = d; catOffer = { kind: 'car', x: r.x, z: r.z }; } }
            if (deps.tour) for (const r of deps.tour.ports()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z) - 4; if (d < bd) { bd = d; catOffer = { kind: 'tour', x: r.x, z: r.z }; } }
            if (deps.rescue) for (const r of deps.rescue.stations()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z) - (r.kind === 'heli' ? 4 : 0); if (d < bd) { bd = d; catOffer = { kind: r.kind, x: r.x, z: r.z }; } }
            // ein abgestelltes Fahrzeug gleich daneben geht vor
            for (const pk of parked) { const d = Math.hypot(pk.x - pos.x, pk.z - pos.z) - 5; if (d < Math.min(bd, 2)) { bd = d; catOffer = { kind: pk.d.kind, x: pk.x, z: pk.z, parked: pk }; } }
        }
        launchOffer = null;
        if (v < 5.5 && deps.launches) {
            let bd = 9;
            for (const r of deps.launches()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z); if (d < bd) { bd = d; launchOffer = r; } }
        }
        jumpOffer = null;
        if (v < 5.5 && deps.jumps) {
            let bd = HILL.r + 4;
            for (const r of deps.jumps()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z) / (r.k || 1); if (d < bd) { bd = d; jumpOffer = r; } }
        }
        // Schießstand in Reichweite? (Der Stand selbst ist Baufläche – man steht davor.)
        rangeOffer = null;
        if (v < 5.5 && deps.ranges) {             // auch aus dem Skatingschritt heraus: man läuft an den Stand heran
            let bd = 21;                           // reicht bis an den Rundkurs vor dem Stand
            for (const r of deps.ranges()) { const d = Math.hypot(r.x - pos.x, r.z - pos.z); if (d < bd) { bd = d; rangeOffer = r; } }
        }
        stepTrail(!air && !walking && !ice && hasSnowAt(toG(pos.x), toG(pos.z)), undefined, 0.04 + 0.05 * deepS - 0.022 * carveS + 0.11 * skidS);      // Kante: zwei feine Linien – gerutscht: breit verwischt
        // Einsteigen möglich? Langsam und nah an einer Talstation
        offer = null;
        if (v < 4) {
            let bd = 14;                    // großzügig: rund um die Talstation stehen Gebäude im Weg
            for (const r of lifts()) {
                const d = Math.hypot(toW(r.bottom.gx) - pos.x, toW(r.bottom.gy) - pos.z);
                if (d < bd) { bd = d; offer = r; }
            }
        }
        return s;
    };

    /** Puls: folgt der Anstrengung – Skating bergauf treibt ihn hoch, Abfahren kaum, Stehen beruhigt. */
    const stepPulse = (dt, s) => {
        let want = 64;
        if (shoot || rest || ride) want = 62;
        else if (glide) want = 88;
        else if (ice) want = 84 + v * 6;
        else if (skating) want = autoSk ? 78 + power * 104 + Math.max(0, s) * power * 420 : 104 + v * 6 + Math.max(0, s) * 420;
        else if (striding || (walking && v > 0.3)) want = 94 + Math.max(0, s) * 160;
        else if (v > 1) want = 72 + v * 1.5 + (Math.abs(steerS) + brakeS) * v * 1.4 + (air ? 8 : 0);
        want = clamp(want, 58, 190);
        pulse += (want - pulse) * ease(want > pulse ? 0.17 : shoot ? 0.045 : 0.06, dt);
        beat += dt * pulse / 60;
        // Erschöpfung: ein paar Sekunden im roten Bereich, dann ist die Luft raus – bis der Puls wieder unten ist
        spentAcc = pulse > 168 ? spentAcc + dt / 5 : Math.max(0, spentAcc - dt / 10);
        if (!spent && spentAcc >= 1) { spent = true; say('Erschöpft – Kraft raus und den Puls herunterkommen lassen', 3.5); }
        if (spent && pulse < 128) { spent = false; spentAcc = 0; }
    };
    const NO_INPUT = {};
    /** Der Verletzte kommt vom Fahrzeug – ausgestiegen, abgeworfen oder Fahrt beendet: er liegt wieder da und wartet. */
    const dropCarry = (d) => {
        const g = d.careG || d.carry, u = d.mesh.userData; if (!g) return;
        if (d.care) d.care.dispose();
        d.care = d.careG = d.careR = d.carry = null; if (u.patient) u.patient.visible = false;
        if (u.victim) { u.victim.visible = false; u.setWinch(0.05); }
        deps.rescue.drop(g);
    };
    /** Rettung: Verletzte in der Nähe aufnehmen, an der eigenen Station abliefern. */
    const stepRescue = (dt) => {
        const d = drive, R = deps.rescue, slow = Math.abs(v) < 2.6;
        d.scan -= dt;
        if (d.scan <= 0) { d.scan = 0.4; d.list = R.waiting(); }
        let goal = null;
        if (d.care && !d.carry) {
            // Versorgung läuft: Fahrzeug steht, am Ende liegt der Verletzte auf dem Akja bzw. hängt im Bergesack
            const q = d.care.step(dt, performance.now() / 1000); if (d.kind === 'heli') { d.careR = q; d.mesh.userData.setWinch(q.winch); }
            d.guide = null; stepBeacon(null, false, 0);
            if (d.kind === 'heli' ? !q.done : !q) return;
            d.carry = d.careG; d.careG = null; d.scan = 0; R.loaded(d.carry); if (d.kind !== 'heli') { d.care.dispose(); d.care = null; }
            say('Verletzter an Bord – zurück zur Station', 3.5); sound.thump(0.2);
        }
        if (d.care && d.carry) d.care.step(dt, performance.now() / 1000);      // der Retter hängt auf dem Heimflug mit am Seil
        if (d.carry) {
            goal = d.home;
            if (slow && (d.kind !== 'heli' || d.alt < (d.onPad ? 0.4 : 1.6)) && Math.hypot(d.home.x - pos.x, d.home.z - pos.z) < (d.kind === 'heli' ? 10 : 8)) {
                R.deliver(d.carry, d.home, d.mesh); d.carry = null; d.saved++; score += 150;
                if (d.mesh.userData.patient) d.mesh.userData.patient.visible = false;
                if (d.mesh.userData.victim) { d.mesh.userData.victim.visible = false; d.mesh.userData.setWinch(0.05); }
                if (d.care) { d.care.dispose(); d.care = d.careR = null; }
                say('Abgeliefert – gut gemacht! +350 € · +150 Punkte', 3.5); sound.thump(0.3); d.scan = 0;
            }
        } else {
            let bd = Infinity;
            for (const q of d.list || []) { const dd = Math.hypot(q.x - pos.x, q.z - pos.z); if (dd < bd) { bd = dd; goal = q; } }
            if (goal && slow && (d.kind !== 'heli' || d.alt < HELI.pickAlt) && bd < (d.kind === 'heli' ? 5.5 : 3.2) && R.pickup(goal.g)) {
                d.careG = goal.g; d.careAt = { x: goal.x, z: goal.z }; d.careYaw = undefined; d.care = R.care(d.kind, d.mesh, goal.g); v = 0;
                say(d.kind === 'heli' ? 'Position halten – der Retter geht ans Seil' : 'Du versorgst den Verletzten', 4);
                goal = null;
            }
        }
        // Wegweiser fürs HUD: Entfernung und Richtung zum Ziel, relativ zur Fahrtrichtung
        if (goal) {
            let a = Math.atan2(goal.x - pos.x, goal.z - pos.z) - th; a = Math.atan2(Math.sin(a), Math.cos(a));
            d.guide = { home: goal === d.home, m: Math.round(Math.hypot(goal.x - pos.x, goal.z - pos.z) * 3.3 / 10) * 10, arrow: ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8] };
        } else d.guide = null;
        stepBeacon(goal, goal === d.home, performance.now() / 1000);
    };
    /**
     * Raupe und Skidoo: „vorwärts" gibt Gas, „bremsen" hält an und fährt dann rückwärts, links/rechts lenkt (die
     * Raupe dreht auch im Stand). Was die Raupe überfährt, ist frisch gewalzt – abseits der Pisten bleibt eine Walzspur.
     */
    // Auto selbst fahren: auf der Straße zügig, abseits davon mühsam (im Schnee und im Wald fast gar nicht).
    // Lenken wie ein Auto – nur in Fahrt, rückwärts gegensinnig; auf Schnee rutscht das Heck etwas nach.
    /**
     * Fahrzeug gegen Baum oder Stütze: prallt zurück (ein Teil des Tempos, umgekehrt), es kracht und die Kamera ruckt.
     * Liefert true, wenn in diesem Bild nicht weitergefahren wird.
     */
    const HIT_FALL = { tree: 'Baum erwischt – gestürzt', mast: 'Liftstütze – gestürzt', pad: 'Stütze erwischt – das Polster hat geholfen', guest: 'Zusammenstoß – gestürzt', cat: 'Pistenraupe – gestürzt' };
    const HIT_RAM = { tree: 'Baum gerammt', mast: 'Liftstütze gerammt', pad: 'Ins Stützenpolster gefahren', net: 'Ins Fangnetz gefahren', guest: 'Vorsicht – Gast im Weg', cat: 'Pistenraupe gerammt' };
    const hitN = { x: 0, z: 0, kind: '' };
    // Abwurf vom Skidoo: ab THROW_V gegen Baum, Stütze, Haus oder Fels – oder nach einer zu harten Landung – fliegt der
    // Fahrer in hohem Bogen ab (derselbe Sturz wie auf Ski, `tumble`), der Schlitten überschlägt sich und bleibt liegen.
    const THROW_V = 6.5, THROW_VY = 10.5;
    const wrecks = [];
    const THROW_SAY = { tree: 'Baum gerammt – abgeworfen!', mast: 'Liftstütze gerammt – abgeworfen!', cat: 'Pistenraupe gerammt – abgeworfen!', guest: 'Zusammenstoß – abgeworfen!',
        wall: 'Frontal gegen die Wand – abgeworfen!', land: 'Zu hart gelandet – abgeworfen!' };
    const throwRider = (v0, kind, nx, nz) => {
        const d = drive, sp = Math.abs(v0);
        const vx = Math.sin(th) * v0, vz = Math.cos(th) * v0;
        let wx = vx * 0.4, wz = vz * 0.4;                                  // der Schlitten: prallt ab und rutscht aus
        if (nx !== undefined) { const vn = wx * nx + wz * nz; if (vn < 0) { wx -= 1.7 * vn * nx; wz -= 1.7 * vn * nz; } }
        dropCarry(d);
        deps.rescue.active(false);
        setCockpit(null); if (beacon) beacon.visible = false;
        const u = d.mesh.userData;
        if (u.setRider) u.setRider(false);
        d.carry = null; d.air = false; d.vy = 0;
        wrecks.push({ d, vx: wx, vz: wz, t: 0, roll: 0, spin: (steerS < 0 ? -1 : 1) * (7 + sp * 0.5), th });
        drive = null; mesh.visible = true;
        pos.y = Math.max(pos.y, surfaceAt(pos.x, pos.z)) + 0.9;           // vom Sitz aus
        const k = kind === 'land' ? 0.9 : 0.8;                            // der Fahrer fliegt in Fahrtrichtung weiter
        tumble.start(mesh, pos, _wv.set(vx * k, 3 + sp * 0.2, vz * k), th, PLAYER_SCALE);
        v = 0; vy = 0; air = false; jump = null; steerS = 0; crashT = 0;
        sound.thump(1); camKick = 1; burstDust(70);
        say(THROW_SAY[kind] || 'Abgeworfen!', 2.6);
    };
    /** Überschlagende Schlitten ausrollen lassen; am Ende stehen sie als abgestelltes Fahrzeug da. */
    const stepWrecks = (dt) => {
        for (let i = wrecks.length - 1; i >= 0; i--) {
            const w = wrecks[i], m = w.d.mesh, u = m.userData;
            w.t += dt;
            const f = Math.exp(-2.2 * dt); w.vx *= f; w.vz *= f;
            const nx = m.position.x + w.vx * dt, nz = m.position.z + w.vz * dt;
            if (blockedAt(nx, nz)) { w.vx *= -0.3; w.vz *= -0.3; } else { m.position.x = nx; m.position.z = nz; }
            w.spin *= Math.exp(-1.5 * dt); w.roll += w.spin * dt;
            if (w.t > 1.5) {                                             // die letzte Drehung zu Ende bringen: er landet auf den Kufen
                const goal = Math.round(w.roll / (Math.PI * 2)) * Math.PI * 2;
                w.roll += (goal - w.roll) * ease(5, dt);
            }
            m.position.y = surfaceAt(m.position.x, m.position.z) + 0.42 * (1 - Math.cos(w.roll));   // über Kopf liegt er auf dem Sitz
            deps.rescue.settle(m, Math.sin(w.th), Math.cos(w.th));
            if (u.setLean) u.setLean(w.roll, 0, 0);
            if (w.t > 2.8) {
                wrecks.splice(i, 1);
                const keepTh = th; th = w.th; m.position.y = surfaceAt(m.position.x, m.position.z); parkVehicle(w.d); th = keepTh;
            }
        }
    };
    const vehicleHit = (x, z, r, dx, dz, noTrees) => {
        const hit = deps.solidHit ? deps.solidHit(x, z, r, noTrees, noTrees) : null;   // die Raupe schiebt sich auch an Leuten vorbei
        if (!hit) return false;
        const into = -(dx * hit.nx + dz * hit.nz) * v;
        if (into <= 0.05) return false;                                   // fährt schon davon weg
        hitN.x = hit.nx; hitN.z = hit.nz; hitN.kind = hit.kind;
        const hard = Math.abs(v) > 3;
        if (bumpT <= 0) { bumpT = 1.5; sound.thump(Math.min(1, Math.abs(v) / 9)); camKick = Math.min(1, Math.abs(v) / 10); if (hard) say(HIT_RAM[hit.kind] || 'Angestoßen', 2.2); if (hit.kind === 'tree') burstDust(hard ? 50 : 16); }
        v = -v * (hard ? 0.28 : 0.1);
        return true;
    };
    const stepCar = (dt, inp) => {
        const d = drive, C = deps.car;
        const road = C.onRoad(pos.x, pos.z), snowHere = hasSnowAt(toG(pos.x), toG(pos.z)), forest = isForest(pos.x, pos.z);
        const vmax = road ? d.vmax : forest ? 1.8 : snowHere ? 3.0 : 5.5;
        const want = inp.tuck && !inp.brake ? vmax : inp.brake ? (v > 0.3 ? 0 : -3.2) : 0;
        const dv = want - v, braking = inp.brake && v > 0.3;
        const rate = braking ? 10 : want === 0 ? 1.6 : v > vmax ? 6 : (road ? 4.6 : 2.4);
        v += Math.max(-rate * dt, Math.min(rate * dt, dv));
        const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        steerS += (steer - steerS) * ease(road ? 6 : 3.5, dt);          // auf Schnee reagiert die Lenkung träger
        th -= steerS * Math.max(-1, Math.min(1, v / 2.2)) * 1.25 / (1 + Math.abs(v) * 0.05) * dt;
        const dx = Math.sin(th), dz = Math.cos(th);
        const nx = pos.x + dx * v * dt, nz = pos.z + dz * v * dt;
        const bumped = vehicleHit(nx + dx * Math.sign(v || 1) * 0.9, nz + dz * Math.sign(v || 1) * 0.9, 0.75, dx, dz, false);
        const why = bumped ? null : blockedAt(nx + dx * Math.sign(v || 1) * 1.1, nz + dz * Math.sign(v || 1) * 1.1);
        if (bumped) { /* prallt ab, bleibt wo es ist */ }
        else if (why && Math.abs(v) > 0.05) {
            if (Math.abs(v) > 1 && bumpT <= 0) { bumpT = 4; say(why === 'water' ? 'Wasser – hier geht es nicht weiter' : why === 'edge' ? 'Ende des Skigebiets' : why === 'rock' ? 'Fels im Weg' : 'Gebäude im Weg'); if (Math.abs(v) > 4) sound.thump(0.6); }
            v = 0;
        } else { pos.x = nx; pos.z = nz; }
        bumpT -= dt;
        if (!road && Math.abs(v) > 1 && !d.offTip) { d.offTip = true; say('Abseits der Straße kommt das Auto kaum voran', 3); }
        pos.y = surfaceAt(pos.x, pos.z); lastGround = pos.y;
        d.mesh.position.set(pos.x, pos.y, pos.z);
        C.settle(d.mesh, dx, dz);
        if (d.mesh.userData.setBrake) d.mesh.userData.setBrake(braking || (inp.brake && v < -0.1));
        setMine(d.mesh); stepDust(dt, Math.abs(v) > 2 && snowHere && !road ? 60 : 0, 0);
    };
    const stepCat = (dt, inp, t) => {
        const d = drive, sled = d.kind === 'sled';
        if (d.care) { inp = NO_INPUT; v = 0; }                              // steht, solange der Verletzte versorgt wird
        // Skidoo am Hang: bergauf zäher, bergab schneller (Steigung in Fahrtrichtung, rückwärts entsprechend umgekehrt)
        let hill = 1;
        if (sled) {
            const hx = Math.sin(th), hz = Math.cos(th), e = 1.3;
            const slope = (surfaceAt(pos.x + hx * e, pos.z + hz * e) - surfaceAt(pos.x - hx * e, pos.z - hz * e)) / (2 * e) * (v < -0.1 ? -1 : 1);
            hill = clamp(1 - slope * 1.6, 0.38, 1.4);
            d.hill += (hill - d.hill) * ease(3, dt); hill = d.hill;
        }
        // Raupe: mit gehobenem Schild und stehender Fräse rollt sie leichter
        const vmax = d.vmax * (isForest(pos.x, pos.z) ? 0.35 : 1) * hill * (d.kind === 'cat' ? 1 + (d.blade === false ? 0.14 : 0) + (d.tiller === false ? 0.14 : 0) : 1);
        const want = inp.tuck && !inp.brake ? vmax : inp.brake ? (v > 0.3 ? 0 : -vmax * 0.45) : 0;
        const v0 = v;
        v += (want - v) * ease(want === 0 || Math.sign(want) !== Math.sign(v) ? 2.6 : sled ? 1.9 * Math.min(1.2, hill) : 1.1, dt);
        const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        steerS += (steer - steerS) * ease(4, dt);
        th -= steerS * (sled ? 1.7 * Math.min(1, Math.abs(v) / 1.5 + 0.25) / (1 + Math.abs(v) * 0.035) : 0.85) * (v < -0.1 ? -1 : 1) * dt;
        const dx = Math.sin(th), dz = Math.cos(th);
        const nx = pos.x + dx * v * dt, nz = pos.z + dz * v * dt;
        // Skidoo: Bäume und Stützen sind hart. Die Raupe schiebt sich durch den Wald (Schritttempo), nur Stützen halten sie auf.
        const vPre = v;
        const bumped = !d.air && vehicleHit(nx + dx * Math.sign(v || 1) * (sled ? 0.6 : 1.4), nz + dz * Math.sign(v || 1) * (sled ? 0.6 : 1.4), sled ? 0.5 : 1.1, dx, dz, !sled);
        if (sled && bumped && vPre > THROW_V) { throwRider(vPre, hitN.kind, hitN.x, hitN.z); return; }
        const why = bumped ? null : blockedAt(nx + dx * Math.sign(v || 1) * (sled ? 0.8 : 1.6), nz + dz * Math.sign(v || 1) * (sled ? 0.8 : 1.6));
        if (sled && why && why !== 'water' && why !== 'edge' && v > THROW_V) { throwRider(v, 'wall', -dx, -dz); return; }
        if (bumped) { /* prallt ab, bleibt wo es ist */ }
        else if (why && Math.abs(v) > 0.05) {
            if (Math.abs(v) > 1 && bumpT <= 0) { bumpT = 4; say(why === 'water' ? 'Wasser – hier geht es nicht weiter' : why === 'edge' ? 'Ende des Skigebiets' : why === 'rock' ? 'Fels im Weg' : 'Gebäude im Weg'); }
            v = 0;
        } else { pos.x = nx; pos.z = nz; }
        bumpT -= dt;
        const ground = surfaceAt(pos.x, pos.z); lastGround = ground;
        if (sled) {
            // Sprünge: der Schlitten behält den Schwung aus dem Anstieg – fällt der Boden hinter einer Kuppe weg, hebt er ab
            const gvy = (ground - (d.gPrev ?? ground)) / Math.max(1e-3, dt); d.gPrev = ground;
            if (d.air) {
                d.vy -= FALL * dt; pos.y += d.vy * dt; d.airT += dt;
                if (pos.y <= ground) {
                    if (-d.vy > THROW_VY) { pos.y = ground; d.mesh.position.set(pos.x, pos.y, pos.z); throwRider(v, 'land'); return; }
                    const hard = clamp(-d.vy / 9, 0, 1);
                    pos.y = ground; d.air = false; d.landT = 0.35;
                    burstDust(Math.round(40 + hard * 110)); sound.thump(0.3 + hard * 0.5);
                    if (d.airT > 0.45) { const pts = Math.round(d.airT * 80); score += pts; say(`Sprung · ${fmtS(d.airT)} in der Luft · +${pts} Punkte`, 2.2); }
                    d.vy = 0;
                }
            } else if (Math.abs(v) > 5 && gvy < (d.vy || 0) - 1.0) {
                d.air = true; d.airT = 0; d.vy = Math.max(0, d.vy || 0) + 1.4 + Math.abs(v) * 0.09; pos.y = ground + 0.02;
            } else { pos.y = ground; d.vy = (d.vy || 0) + (gvy - (d.vy || 0)) * ease(10, dt); }
        } else pos.y = ground;
        d.mesh.position.set(pos.x, pos.y, pos.z);
        if (!(sled && d.air)) (sled ? deps.rescue : deps.cat).settle(d.mesh, dx, dz);
        // Skidoo: legt sich in die Kurve, hebt beim Gasgeben die Nase und nickt beim Bremsen
        if (sled && d.mesh.userData.setLean) {
            d.pitch = (d.pitch || 0) + (Math.max(-0.14, Math.min(0.16, (v - v0) / Math.max(1e-3, dt) * -0.02)) - (d.pitch || 0)) * ease(6, dt);
            d.landT = Math.max(0, (d.landT || 0) - dt);
            d.mesh.userData.setLean(steerS * 0.38 * Math.min(1, Math.abs(v) / 4), d.air ? clamp(d.vy * 0.035, -0.3, 0.32) : d.pitch - (d.landT > 0 ? Math.sin(d.landT / 0.35 * Math.PI) * 0.12 : 0), Math.abs(v) / d.vmax);
        }
        if (d.mesh.userData.update) d.mesh.userData.update(t);
        if (d.mesh.userData.setNight) d.mesh.userData.setNight(Math.max(d.lights ? 1 : 0, (sled ? deps.rescue : deps.cat).night()));
        const snowHere = hasSnowAt(toG(pos.x), toG(pos.z));
        if (sled) stepRescue(dt);
        else {
            // walzen: hinter dem Fahrzeug, in seiner Breite – auf der Piste das Band, abseits eine eigene Spur
            d.acc += dt;
            if (d.tiller !== false && d.acc > 0.12 && Math.abs(v) > 0.4) { d.acc = 0; const n = deps.cat.groom(pos.x - dx * 1.2, pos.z - dz * 1.2, d.width); d.done += n; if (n) achieve('aGroom', n * 1.65); }
            const offPiste = snowHere && Math.abs(v) > 0.3 && !loipeAt(pos.x, pos.z) && !pistes().some(r => { const p = r.path, gx = toG(pos.x), gy = toG(pos.z); for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i].gx - gx, p[i].gy - gy) < (r.snowW || 3) + 0.5) return true; return false; });
            // Schnee schieben: auf Schnee füllt sich das Schild, auf aperem Boden legt die Raupe daraus ein Band –
            // so lange der Vorrat reicht. Das Band ist dieselbe Walzspur und vergeht mit ihr.
            const moving = Math.abs(v) > 0.3;
            const bladeDown = d.blade !== false;                    // Schild oben: nimmt nichts auf und legt nichts ab
            if (snowHere && moving && bladeDown) d.load = Math.min(1, d.load + dt * 0.22);
            const laying = !snowHere && moving && v > 0 && d.load > 0.02 && bladeDown;
            if (laying) { d.load = Math.max(0, d.load - dt * 0.055); d.laid += Math.abs(v) * dt;
                if (!d.pushTip) { d.pushTip = true; say('Du schiebst Schnee auf die Wiese – reicht, solange das Schild voll ist', 3.5); } }
            else if (!snowHere && moving && bladeDown && d.load <= 0.02 && !d.emptyTip) { d.emptyTip = true; say('Schild leer – erst wieder Schnee aufnehmen', 2.6); }
            if (snowHere) d.emptyTip = false;
            stepCatTrail((offPiste && d.tiller !== false) || laying, d.width * 0.55);
        }
        setMine(d.mesh); d.mesh.userData.fxDry = !sled && d.tiller === false;       // Raupe: der Schleier kommt von der Fräse (Puffs3D.js)
        // Schnee aufwirbeln: das Skidoo zieht eine Fahne hinter sich her, im Tiefschnee abseits der Piste eine richtige Wolke
        const deep = sled && snowHere && !onPisteAt(pos.x, pos.z) ? clamp(deps.powder?.() ?? 0, 0, 1) : 0;
        if (sled && !d.air && deep > 0.15 && Math.abs(v) > 3) { d.sprayAcc = (d.sprayAcc || 0) + dt * deep * Math.abs(v) * 2.2; while (d.sprayAcc >= 1) { d.sprayAcc -= 1; burstDust(3); } }
        // Spur im Schnee: zwei breite Bänder (Raupe und Kufen), im Tiefschnee tiefer und breiter; in der Luft bleibt eine Lücke
        if (sled) stepTrail(snowHere && !d.air && Math.abs(v) > 0.2, 0.2, 0.15 + deep * 0.08);
        stepDust(dt, Math.abs(v) > 1 && snowHere && !(sled && d.air) ? (sled ? 60 + Math.abs(steerS) * 90 + Math.abs(v) * 7 + deep * (120 + Math.abs(v) * 14) : 0) : 0, sled ? steerS * (0.6 + deep) : 0);
    };
    /**
     * Rettungsheli: „vorwärts" hebt ab und fliegt (Flughöhe hält er selbst), links/rechts dreht, ohne Gas sinkt er
     * und landet. Über einem Verletzten langsam werden – die Winde holt ihn an Bord.
     */
    // Leitsystem für Skidoo und Heli: Lichtsäule über dem Ziel (rot = Verletzter, grün = eigene Station)
    let beacon = null;
    const stepBeacon = (goal, home, t) => {
        if (!goal) { if (beacon) beacon.visible = false; return; }
        if (!beacon) {
            beacon = new THREE.Group();
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 70, 10, 1, true),
                new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }));
            col.position.y = 35; beacon.add(col);
            const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 28), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: false }));
            ring.rotation.x = -Math.PI / 2; ring.position.y = 0.3; beacon.add(ring);
            beacon.userData = { col, ring };
            scene.add(beacon);
        }
        beacon.visible = true;
        beacon.position.set(goal.x, surfaceAt(goal.x, goal.z), goal.z);
        const hex = typeof home === 'number' ? home : home ? 0x4ade80 : 0xff4040, k = 1 + Math.sin(t * 4) * 0.18;
        beacon.userData.col.material.color.setHex(hex); beacon.userData.ring.material.color.setHex(hex);
        beacon.userData.ring.scale.setScalar(k);
    };
    // Rundflug selbst fliegen: die Wegpunkte (blaue Lichtsäulen rund um den Gipfel) der Reihe nach anfliegen, dann am
    // Heliport landen – das bringt die Rundflug-Einnahme und Punkte; danach beginnt die nächste Runde.
    const stepTour = () => {
        const d = drive, T = deps.tour, now = performance.now() / 1000;
        if (!d.wps) { d.wps = T.route(d.home); d.wi = 0; }
        let goal, hex;
        if (d.wi < d.wps.length) {
            goal = d.wps[d.wi]; hex = 0x60a5fa;
            if (d.alt > 2 && Math.hypot(goal.x - pos.x, goal.z - pos.z) < 18) {
                d.wi++; sound.thump(0.15); score += 20;
                say(d.wi < d.wps.length ? `Wegpunkt ${d.wi} von ${d.wps.length}` : 'Alle Wegpunkte – zurück zum Heliport und landen', 2.6);
                goal = d.wi < d.wps.length ? d.wps[d.wi] : d.home;
            }
        } else {
            goal = d.home; hex = 0x4ade80;
            const dist = Math.hypot(d.home.x - pos.x, d.home.z - pos.z);
            if (d.alt < 0.4 && Math.abs(v) < 1.5 && dist < 9) {
                const fee = T.done(); d.rounds++; score += 200;
                say(`Rundflug gelandet – die Gäste sind begeistert! +${fee.toLocaleString('de-DE')} € · +200 Punkte`, 4.5); sound.thump(0.3);
                d.wps = T.route(d.home); d.wi = 0; goal = d.wps[0]; hex = 0x60a5fa;
            } else if (dist < 40 && d.alt > 4 && hintT <= 0) say('Über dem Heliport: landen' + (deps.touch?.() ? ' (▼)' : ' (F)'), 1.6);
        }
        let a = Math.atan2(goal.x - pos.x, goal.z - pos.z) - th; a = Math.atan2(Math.sin(a), Math.cos(a));
        d.guide = { home: goal === d.home, m: Math.round(Math.hypot(goal.x - pos.x, goal.z - pos.z) * 3.3 / 10) * 10, arrow: ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8] };
        stepBeacon(goal, hex, now);
    };
    const HELI = { climb: 7, maxAlt: 70, pickAlt: 9 };
    const stepHeli = (dt, inp, t) => {
        const d = drive, ud = d.mesh.userData, hold = d.care && !d.carry;
        if (hold) {
            // Windenbergung: der Pilot hält die Maschine so, dass das Seil über der Stelle hängt
            const s = d.care.spot(), q = ud.winchAt, k = ease(1.8, dt), ox = Math.cos(th) * q.x + Math.sin(th) * q.z, oz = -Math.sin(th) * q.x + Math.cos(th) * q.z;
            inp = NO_INPUT; v = 0; d.vAlt = 0; pos.x += (s.x - ox - pos.x) * k; pos.z += (s.z - oz - pos.z) * k; d.alt += (5.5 + (d.careR ? d.careR.up : 0) - d.alt) * k;
        }
        const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        steerS += (steer - steerS) * ease(3, dt);
        th -= steerS * 1.25 * dt;
        const pad = deps.rescue.padAt(pos.x, pos.z), ground = pad ? pad.y : Math.max(solidAt(pos.x, pos.z), surfaceAt(pos.x, pos.z));
        // Über der Klinik zählt die Höhe ab Landeplatz: beim Ein- und Ausfliegen bleibt die Maschine, wo sie ist
        if (!!pad !== !!d.onPad) { d.onPad = !!pad; d.alt = Math.max(0, d.base + d.alt - ground); d.base = ground; }
        // landen: überall im Freien – und auf dem Landeplatz (daneben, über dem Dach, nicht) bzw. nah an der eigenen Klinik
        const blk = blockedAt(pos.x, pos.z), canLand = pad ? pad.on : !blk || (blk === 'building' && Math.hypot(d.home.x - pos.x, d.home.z - pos.z) < 13);
        const onGround = d.alt < 0.25;
        // Vortrieb: vorwärts mit Gas, mit „bremsen" erst anhalten, dann langsam rückwärts; am Boden steht er
        const want = onGround && !inp.up && !inp.tuck ? 0 : inp.tuck && !inp.brake ? d.vmax : inp.brake ? (v > 0.4 ? 0 : -3) : 0;
        v += (want - v) * ease(want === 0 ? (inp.brake ? 2.2 : 0.9) : 0.8, dt);
        if (onGround) v *= Math.exp(-6 * dt);
        const dx = Math.sin(th), dz = Math.cos(th);
        const nx = pos.x + dx * v * dt, nz = pos.z + dz * v * dt;
        if (Math.abs(nx) > half - 6 || Math.abs(nz) > half - 6) { v = 0; if (bumpT <= 0) { bumpT = 4; say('Ende des Skigebiets'); } } else { pos.x = nx; pos.z = nz; }
        bumpT -= dt;
        // Höhe: der Pilot steigt und sinkt selbst. Gas am Boden hebt ein Stück ab, damit man loskommt;
        // gemessen wird über Grund – über einem Hang steigt der Heli also mit.
        d.base += (ground - d.base) * ease(2.5, dt); if (d.base < ground) d.base = ground;
        const lift = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
        d.vAlt += (lift * HELI.climb - d.vAlt) * ease(3, dt);
        d.alt += d.vAlt * dt;
        if (inp.tuck && d.alt < 3 && !inp.down) d.alt += (3 - d.alt) * ease(1.6, dt);
        const floor = canLand ? 0 : 3;                       // über Häusern, Wasser und Fels nicht aufsetzen
        if (d.alt < floor) { d.alt += (floor - d.alt) * ease(4, dt); if (d.vAlt < 0) d.vAlt = 0; }
        if (!canLand && inp.down && d.alt < floor + 0.6 && hintT <= 0) say('Hier kann der Heli nicht aufsetzen – freie Fläche suchen', 2);
        if (d.alt < 0) { d.alt = 0; d.vAlt = 0; }
        if (d.alt > HELI.maxAlt) { d.alt = HELI.maxAlt; d.vAlt = Math.min(0, d.vAlt); }
        pos.y = d.base + d.alt; lastGround = ground;
        d.mesh.position.copy(pos);
        d.mesh.rotation.order = 'YXZ';
        d.mesh.rotation.set(v / d.vmax * 0.22 - d.vAlt * 0.006, th, -steerS * 0.24 * Math.min(1, Math.abs(v) / 4));
        ud.setRotor(onGround && !inp.tuck && !inp.up ? 0.35 : 1);
        if (ud.update) ud.update(t, dt);
        if (ud.setNight) ud.setNight(deps.rescue.night());
        if (d.kind === 'tour') stepTour(); else stepRescue(dt);
        // Hinweis des Leitsystems: nah am Ziel, aber zu hoch oder zu schnell
        if (d.kind === 'heli' && d.guide && d.guide.m < 60 && hintT <= 0) {
            if (!d.carry && d.alt > HELI.pickAlt) say('Über dem Verletzten: tiefer gehen' + (deps.touch?.() ? ' (▼)' : ' (F)'), 1.6);
            else if (d.carry && d.alt > (d.onPad ? 0.4 : 1.6)) say(d.onPad ? 'Auf dem Dach landen: Mitte des Landeplatzes, dann sinken' : 'Über der Station: landen' + (deps.touch?.() ? ' (▼)' : ' (F)'), 1.6);
            else if (Math.abs(v) >= 2.6) say('Langsamer – fast da', 1.2);
        }
        if (d.alt < 6 && !d.onPad && hasSnowAt(toG(pos.x), toG(pos.z))) downwash(pos.x, ground, pos.z, (1 - d.alt / 6) * (onGround && !inp.tuck && !inp.up ? 0.3 : 1), dt);
        stepDust(dt, 0, 0);
    };
    /**
     * Skisprung: die Figur fährt den Anlauf allein hinunter. An der Tischkante „vorwärts" = Absprung (je genauer,
     * desto mehr Höhe), im Flug „vorwärts" halten = Vorlage (trägt weiter), links/rechts hält die Balance,
     * kurz vor dem Aufsprung „bremsen" = Telemark. Profil und Maße kommen aus `SkiJump3D.js`.
     */
    const stepHill = (dt, inp) => {
        const q = hill, J = q.J; q.t += dt;
        const press = inp.tuck && !q.held; q.held = inp.tuck;
        const brakeP = inp.brake && !q.bHeld; q.bHeld = inp.brake;
        const touch = !!deps.touch?.();
        if (q.ph === 'gate') {
            v = 0;
            if (press && q.t > 0.5) { q.ph = 'in'; q.t = 0; sound.thump(0.12); say(touch ? 'An der roten Kante: Bild antippen = Absprung' : 'An der roten Kante: W = Absprung', 3); }
        } else if (q.ph === 'in') {
            const sl = inrunSlope(q.z), n = Math.hypot(1, sl);
            v += 9 * (-sl / n) * dt; q.z += v / n * dt; q.y = inrunY(q.z);
            if (press) q.pressT = q.t;
            if (q.z >= HILL.table) {
                const early = q.t - q.pressT;                                 // so lange vor der Kante gedrückt
                q.pop = clamp(1 - early / 0.3, 0, 1);
                q.ph = 'fly'; q.tf = 0; q.z = HILL.table; q.y = HILL.tableY;
                q.vz = v * 0.98; q.vy = v * HILL.s1 + q.pop * 2.7;
                air = true; trGap = true; sound.thump(0.25);
                if (q.pop > 0) say(q.pop > 0.8 ? 'Absprung perfekt!' : q.pop > 0.45 ? 'Absprung gut' : 'Absprung zu früh', 1.6);
            }
        } else if (q.ph === 'fly') {
            const d2 = dt * 0.7; q.tf += d2;                                  // der Flug läuft leicht gedehnt – er wäre sonst in einer Sekunde vorbei
            if (press && q.pop === 0 && q.tf < 0.18) { q.pop = 0.4; q.vy += 1.1; say('Absprung zu spät', 1.6); }
            const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
            q.aero += ((inp.tuck ? 1 : 0.2) - q.aero) * ease(5, d2);
            q.roll += (Math.sin(q.seed + q.tf * 3.4) * 0.42 + steer * 1.7) * d2;
            const stab = clamp(1 - Math.abs(q.roll) * 2.4, 0, 1);
            if (brakeP) q.tele = q.tf;
            q.vy -= 9 * (1 - 0.42 * q.aero * stab) * d2; q.z += q.vz * d2; q.y += q.vy * d2;
            if (q.y <= landY(q.z)) {
                q.y = landY(q.z);
                const m = Math.round(jumpMeters(q.z) * J.k * 2) / 2, tele = q.tele !== null && q.tf - q.tele < 0.45;
                const fall = q.z > HILL.end - 0.3 || Math.abs(q.roll) > 0.45;
                v = Math.hypot(q.vz, q.vy) * (fall ? 0.6 : 0.9); air = false; q.ph = 'out'; q.fall = fall; q.t = 0;
                squat = 0.7; burstDust(fall ? 60 : 24); sound.thump(fall ? 0.8 : 0.4); camKick = Math.max(camKick, fall ? 0.8 : 0.25);
                if (fall) say(q.z > HILL.end - 0.3 ? `Zu weit – im Flachen gelandet und gestürzt (${fmtM(m)})` : `Verkantet – Sturz bei ${fmtM(m)}`, 4);
                else {
                    const kM = jumpMeters(HILL.k) * J.k, pts = Math.round(m * 1.5 + (tele ? 30 : 0) + Math.max(0, m - kM) * 4);
                    const rec = m > jumpBest; if (rec) jumpBest = m;
                    score += pts; achieve('aJump', m, true); if (deps.compDone) deps.compDone('jump', { m, k: kM });
                    say(`${fmtM(m)}${tele ? ' · Telemark' : ''}${rec ? ' · Bestweite' : ''} · +${pts} Punkte`, 4.5);
                }
            }
        } else {
            // Auslauf: den Hang hinunter, im Flachen ausgleiten, durch die Lücke in der Bande hinaus
            const sl = (landY(q.z + 0.1) - landY(q.z - 0.1)) / 0.2, n = Math.hypot(1, sl);
            v += (9 * (-sl / n) - (q.z > HILL.end ? 3.2 : 0.6) - (q.fall ? 2.5 : 0)) * dt;
            v = clamp(v, 2.4, 14); q.z += v / n * dt; q.y = landY(q.z);
            q.roll *= 1 - ease(4, dt);
            if (q.z >= HILL.out + 2.6) {
                hill = null; v = Math.min(v, 3); vy = 0; air = false; jump = null;
                pos.x = J.x + Math.sin(J.yaw) * (HILL.out + 2.6) * J.k; pos.z = J.z + Math.cos(J.yaw) * (HILL.out + 2.6) * J.k;
                pos.y = surfaceAt(pos.x, pos.z); lastGround = pos.y; th = J.yaw;
                mesh.userData.setPoles(true); trGap = true; emitT = 0;
                return;
            }
        }
        pos.x = J.x + Math.sin(J.yaw) * q.z * J.k; pos.z = J.z + Math.cos(J.yaw) * q.z * J.k; pos.y = J.y + q.y * J.k + 0.03; th = J.yaw;
        stepDust(dt, 0, 0);
    };
    /** Gleitschirm: gemächlich ins Tal. Links/rechts lenkt, „vorwärts" = schneller und steiler, Bremsen = langsamer. */
    const stepGlide = (dt, inp) => {
        const q = glide; q.t += dt;
        const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        steerS += (steer - steerS) * ease(3, dt);
        // ----- Manöver -----
        // Wingover: im Takt links–rechts umlenken, der Schirm pendelt immer höher auf
        q.sinceRev += dt;
        if (steer !== 0 && steer !== q.last) {
            if (q.last !== 0) {
                q.wing = q.sinceRev > 0.45 && q.sinceRev < 2.6 ? q.wing + 1 : 1;
                if (q.wing >= 2) { const pts = 40 * q.wing; score += pts; say(`Wingover ×${q.wing} · +${pts} Punkte`, 2.2); }
            }
            q.last = steer; q.sinceRev = 0; q.holdT = 0;
        }
        if (q.sinceRev > 3.2) q.wing = 0;
        q.swing += (Math.min(1, q.wing * 0.3) - q.swing) * ease(1.5, dt);
        // Steilspirale: lange in eine Richtung ziehen – enger, schneller, steil nach unten
        q.holdT = steer !== 0 ? q.holdT + dt : Math.max(0, q.holdT - dt * 2);
        const spir = clamp((q.holdT - 1.4) / 2.2, 0, 1);
        const rate = steerS * (0.95 + spir * 1.9);
        th -= rate * dt;
        if (spir > 0.5) {
            q.turned += Math.abs(rate) * dt;
            if (q.turned >= Math.PI * 2 * (q.rounds + 1)) { q.rounds++; score += 80; say(`Steilspirale · ${q.rounds}. Umdrehung · +80 Punkte`, 2.2); }
        } else { q.turned = 0; q.rounds = 0; }
        q.roll = steerS * (0.5 + 0.45 * q.swing + 0.65 * spir);
        // Looping: mit viel Fahrt kräftig anbremsen – der Pilot schwingt einmal über die Kappe
        if (q.loop === null && inp.brake && !q.brakeHeld && v > 9) {
            if (q.alt > 7) { q.loop = 0; q.lift = 0; } else say('Zu tief für einen Looping', 2);
        }
        q.brakeHeld = inp.brake;
        if (q.loop !== null) {
            q.loop += dt / 1.7 * Math.PI * 2;
            const up = Math.pow(Math.sin(Math.min(q.loop, Math.PI * 2) / 2), 2) * 3;       // Bogen nach oben und zurück
            pos.y += up - q.lift; q.lift = up;
            if (q.loop >= Math.PI * 2) { q.loop = null; v = 6.5; score += 300; achieve('aLoops', 1); say('Looping · +300 Punkte', 3); sound.thump(0.3); }
        }
        const fast = inp.tuck && !inp.brake, slow = inp.brake && q.loop === null;
        v += (7.2 + (fast ? 3 : 0) - (slow ? 2.4 : 0) - v) * ease(1.2, dt);
        // Gleitzahl rund 10: auch über sanftem Gelände kommt man weit ins Tal
        let sink = (q.loop !== null ? 0.4 : 0.72 + (fast ? 0.9 : 0) - (slow ? 0.17 : 0) + Math.abs(steerS) * 0.5) + spir * 2.4;
        if (!q.tip && q.t > 7) { q.tip = true; say('Manöver: lange einlenken = Steilspirale · links–rechts im Takt = Wingover · schnell, dann bremsen = Looping', 6); }
        if (q.t < 4) sink -= 6 * (1 - q.t / 4);                       // beim Start hebt der Schirm die Figur erst an
        // Hangaufwind: wo das Gelände unter der Flugbahn steil abfällt, trägt die Luft – über dem Hang gewinnt
        // man Höhe für Manöver, über dem flachen Talboden geht es hinunter zur Landung
        if (q.alt < 45 && q.loop === null) {
            const fall = (surfaceAt(pos.x, pos.z) - surfaceAt(pos.x + Math.sin(th) * 8, pos.z + Math.cos(th) * 8)) / 8;
            sink -= clamp(fall * 2.0, 0, 0.8) * (1 - spir);        // (der eigentliche Hangaufwind kommt weiter unten vom Wind)
        }
        // Kartenrand: sanft zurück zur Mitte
        if (Math.abs(pos.x) > half - 10 || Math.abs(pos.z) > half - 10) {
            let d = Math.atan2(-pos.x, -pos.z) - th; d = Math.atan2(Math.sin(d), Math.cos(d));
            th += clamp(d, -1.3 * dt, 1.3 * dt);
        }
        // WIND: der Schirm fliegt in der bewegten Luft. Der Wind versetzt ihn über Grund (Rückenwind trägt weit,
        // gegen starken Wind kommt man kaum voran), eine Bö schüttelt ihn, und wo der Wind einen Hang hinaufweht,
        // trägt er – im Lee dahinter geht es abwärts.
        const wd = deps.wind?.();
        if (wd) {
            const ws = wd.strength * 2.3;                                        // Windtempo in Einheiten je Sekunde
            pos.x += wd.x * ws * dt; pos.z += wd.z * ws * dt;
            const e = 5, up = ((surfaceAt(pos.x + wd.x * e, pos.z + wd.z * e) - surfaceAt(pos.x - wd.x * e, pos.z - wd.z * e)) / (2 * e));
            if (q.alt < 60 && q.loop === null) sink -= clamp(up * wd.strength * 3.4, -0.7, 1.3) * (1 - spir);
            const gf = wd.gustF || 0;
            if (gf > 0.05) { q.roll += Math.sin(q.t * 7.3) * 0.22 * gf; sink += Math.sin(q.t * 4.1) * 0.9 * gf; th += Math.sin(q.t * 2.9) * 0.25 * gf * dt; }
            q.wind = { ws, tail: wd.x * Math.sin(th) + wd.z * Math.cos(th), side: wd.x * Math.cos(th) - wd.z * Math.sin(th), gust: gf > 0.3 };
        }
        pos.x += Math.sin(th) * v * dt; pos.z += Math.cos(th) * v * dt; pos.y -= sink * dt;
        const ground = surfaceAt(pos.x, pos.z);
        q.alt = pos.y - ground;
        stepDust(dt, 0, 0);
        if (q.alt <= 0.02 && q.t > 1) {
            // Landung: Schirm fällt zusammen, weiter auf Ski
            pos.y = ground; lastGround = ground; glide = null; air = false; vy = 0; v = Math.min(v, 6); jump = null;
            canopy.visible = false; mesh.userData.setPoles(true);
            squat = 0.6; burstDust(30); sound.thump(0.4); trGap = true; camTh = th;
            if (q.t > 8) achieve('aFlights', 1);
            say('Gelandet – weiter geht es auf Ski', 3);
            emitT = 0;
        }
    };
    // ===== BIATHLON-LAUF =====
    // Drei Runden auf dem Rundkurs der Anlage, dazwischen zweimal schießen; je Fehlschuss eine Strafrunde um den
    // Schießstand. Gelenkt wird von selbst (wie auf der Loipe), der Spieler stellt die Kraft – wer mit hohem Puls
    // an den Stand kommt, hat ein unruhiges Visier. Wege: `rangeOffer.bia = { lap, pen }` (Weltpunkte, geschlossen).
    const BIA_LAPS = 3;
    const biaRun = () => !!bia && (bia.ph === 'lap' || bia.ph === 'pen');
    const biaPath = () => (bia.ph === 'pen' ? bia.r.bia.pen : bia.r.bia.lap);
    const biaLen = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); return l; };
    const biaTrk = () => {
        const P = biaPath(), n = P.length, dTo = (q) => Math.hypot(q.x - pos.x, q.z - pos.z);
        while (bia.i < n - 2 && dTo(P[bia.i + 1]) < dTo(P[bia.i]) + 0.3) bia.i++;
        const a = P[bia.i], b = P[bia.i + 1];
        return { ang: Math.atan2(b.x - a.x, b.z - a.z), x: a.x, z: a.z, end: 0 };
    };
    const biaShoot = () => {
        const sh = bia.r.obj.userData.shoot;
        bia.ph = 'shoot'; bia.bout++;
        openShoot(bia.r.obj, sh);
        say(`${bia.bout}. Schießen · fünf Schuss – jeder Fehler kostet eine Strafrunde`, 4);
    };
    const biaFinish = () => {
        const P = bia.r.bia.lap, par = BIA_LAPS * biaLen(P) / 3.9 + 2 * 13;
        // erfundenes Feld: Zeiten um die Richtzeit gestreut, dazu Strafrunden
        let rank = 1; const penT = biaLen(bia.r.bia.pen) / 3.9;
        for (let i = 0; i < 29; i++) { const r1 = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 12543.853) % 1; if (par * (0.9 + r1 * 0.34) + Math.floor(r2 * 4) * penT < bia.t) rank++; }
        const pts = Math.max(100, 900 - rank * 28);
        score += pts; achieve('aBiaRace', 1); achieve('aBiath', bia.best, true);
        if (deps.compDone) deps.compDone('bia', { rank: rank <= 1 ? 3 : rank <= 2 ? 2 : rank <= 3 ? 1 : 0, place: rank });
        say(`Im Ziel: ${fmtS(bia.t)} · ${bia.miss} ${bia.miss === 1 ? 'Fehler' : 'Fehler'} · Platz ${rank} von 30 · +${pts} Punkte`, 7);
        sound.thump(0.3); bia = null; power = 0; autoSk = false;
    };
    const biaStep = (dt) => {
        if (!bia) return;
        if (bia.go) bia.t += dt; else if (v > 0.4) bia.go = true;
        if (Math.hypot(bia.r.x - pos.x, bia.r.z - pos.z) > 90) { bia = null; say('Biathlon-Lauf abgebrochen', 3); return; }
        if (!biaRun()) return;
        const P = biaPath(), n = P.length;
        if (bia.i >= n - 3 && Math.hypot(P[n - 1].x - pos.x, P[n - 1].z - pos.z) < 3.2) {
            bia.i = 0;
            if (bia.ph === 'pen') {
                if (--bia.pens > 0) say(`Noch ${bia.pens} ${bia.pens === 1 ? 'Strafrunde' : 'Strafrunden'}`, 2.5);
                else { bia.ph = 'lap'; say(`Runde ${bia.lap} von ${BIA_LAPS}`, 2.5); }
            } else if (bia.lap >= BIA_LAPS) biaFinish();
            else { bia.lap++; biaShoot(); }
        }
    };
    const openShoot = (obj, sh) => {
        sh.reset();
        obj.updateWorldMatrix(true, true);
        const eye = sh.fire.clone(); eye.y += 0.95; obj.localToWorld(eye);
        const pts = sh.targets.map(m => m.getWorldPosition(new THREE.Vector3()));
        const d = pts[2].clone().sub(eye);
        // das Visier steht anfangs neben den Scheiben: erst einrichten, dann schießen
        shoot = { sh, eye, pts, yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)),
            ring: 2 * Math.atan(sh.radius / d.length()) * 1.3,       // Diopterring: etwas größer als die Scheibe
            ax: (Math.random() - 0.5) * 0.04, ay: 0.028, shots: 5, hits: 0, t: Math.random() * 10, done: 0, cool: 0.4, kick: 0 };
        v = 0; race = null; input.tuck = false; mesh.visible = false; skating = false; striding = false;
        camera.near = 0.05; camera.updateProjectionMatrix();
        emitT = 0;
    };
    const endShoot = () => {
        if (!shoot) return;
        if (bia && bia.ph === 'shoot') {
            const miss = 5 - shoot.hits;
            bia.miss += miss; bia.best = Math.max(bia.best, shoot.hits); bia.i = 0;
            if (deps.compDone) deps.compDone('bia', { rank: 0 });                    // angetreten ist, wer einmal geschossen hat
            if (miss > 0) { bia.ph = 'pen'; bia.pens = miss; } else bia.ph = 'lap';
            say(miss ? `${miss} ${miss === 1 ? 'Strafrunde' : 'Strafrunden'} – einmal um den Schießstand` : `Fehlerfrei! Weiter in Runde ${bia.lap} von ${BIA_LAPS}`, 3.5);
            power = Math.max(power, 0.5); autoSk = true; autoFlip = false;
        }
        shoot = null; mesh.visible = true;
        camera.near = NEAR0; camera.updateProjectionMatrix();
        const dx = Math.sin(th), dz = Math.cos(th);
        camPos.set(pos.x - dx * 5, pos.y + 2.4, pos.z - dz * 5); camLook.set(pos.x + dx * 5, pos.y + 0.8, pos.z + dz * 5); camTh = th;
        emitT = 0;
    };
    /** Schuss: trifft die Scheibe, auf die das Visier in diesem Augenblick zeigt (samt Wackeln). */
    const fire = () => {
        const q = shoot;
        if (!q || q.done > 0 || q.shots <= 0 || q.cool > 0) return false;
        camera.getWorldDirection(_a);
        let best = -1, bd = Infinity;
        q.pts.forEach((pt, i) => {
            if (q.sh.targets[i].userData.hit) return;
            _b.copy(pt).sub(q.eye);
            const ang = _a.angleTo(_b);
            if (ang < Math.atan(q.sh.radius * 1.3 / _b.length()) && ang < bd) { bd = ang; best = i; }
        });
        q.shots--; q.cool = 0.5; q.kick = 0.022;
        sound.shot(best >= 0);
        if (best >= 0) { q.sh.hit(best); q.hits++; }
        if (q.shots === 0) {
            const miss = 5 - q.hits;
            score += q.hits * 40 + (miss ? 0 : 100); achieve('aBiath', q.hits, true); if (!bia && deps.compDone) deps.compDone('bia', { rank: miss === 0 ? 2 : miss === 1 ? 1 : 0 });
            q.done = 3.4;
            say(miss === 0 ? 'Fünf Treffer – fehlerfrei!' : `${q.hits} von 5 Treffern · ${miss} ${miss === 1 ? 'Strafrunde' : 'Strafrunden'}`, 3.4);
        }
        emitT = 0;
        return true;
    };

    // Zustand der Fahrhaltung: Federn für Bodenwellen, Oberkörper und Arme, Stockeinsatz
    let pushPh = 0;
    const _e1 = new THREE.Euler(), _e2 = new THREE.Euler(), _q1 = new THREE.Quaternion();
    const STOP_YAW = 1.25, STOP_TW = 0.55, STOP_LOOK = 0.6;      // Querstopp: Ski gut 70° quer, Oberkörper und Blick bleiben in Fahrtrichtung
    const dyn = { gy: 0, gv: 0, bump: 0, bumpV: 0, v: 0, acc: 0, steer: 0, dSteer: 0, plant: 0, plantL: false, roll: 0, rollV: 0, arm: 0, armV: 0 };
    const poseSkier = (t, s, dt = 0) => {
        const ud = mesh.userData;
        mesh.rotation.order = 'YXZ';
        if (ride && ride.car) {
            // im Fahrzeug: mit Kabine, Sessel oder Bügel ausgerichtet
            mesh.position.copy(pos);
            if (ride.ground) {
                mesh.rotation.set(-Math.atan(slopeAhead()) * 0.45, th, 0);   // leicht in den Hang gelehnt, nicht senkrecht zur Piste
                ud.setPose({ bendL: 0.22, bendR: 0.22, lean: 0.08, armX: -0.35, elbow: -0.5, pole: 1.0 });
            } else {
                ride.car.mesh.getWorldQuaternion(_q); mesh.quaternion.copy(_q);
                if (ride.chair) ud.setPose({ sit: true, lean: -0.06, armX: -0.55, elbow: -0.9, armOut: 0.05, pole: 1.35 });
                else ud.setPose({ armX: 0.05, elbow: -0.15, pole: 0.1 });
            }
            return;
        }
        if (drive) return;                                  // sitzt im Fahrzeug
        if (glide) {
            // am Schirm: Beine leicht angezogen, Hände oben an den Steuerleinen, in der Kurve geneigt
            mesh.position.copy(pos);
            const loopA = glide.loop === null ? 0 : glide.loop;
            mesh.rotation.set(0.1 - loopA, th, glide.roll);
            ud.setPose({ bendL: 0.5, bendR: 0.4, lean: -0.08, armX: -2.5 + steerS * 0.35, armXR: -2.5 - steerS * 0.35, elbow: -0.45, armOut: 0.3 });
            canopy.position.copy(pos); canopy.rotation.order = 'YXZ';
            canopy.rotation.set(Math.sin(t * 0.9) * 0.03 - loopA, th, glide.roll * 1.15);
            return;
        }
        if (hill) {
            const q = hill;
            mesh.position.copy(pos);
            if (q.ph === 'gate' || q.ph === 'in') {
                // Anfahrtshocke: tief, Oberkörper flach, Arme nach hinten
                mesh.rotation.set(Math.atan(-inrunSlope(q.z)), th, 0);
                ud.setPose({ bendL: 1.15, bendR: 1.15, lean: 1.0, armX: 0.75, elbow: -0.1, armOut: 0.08, nod: 0.3 });
            } else if (q.ph === 'fly') {
                // Flug: gestreckt nach vorn über die Ski gelegt, Ski im V, Arme am Körper
                const k = Math.min(1, q.tf * 5), a = q.aero;
                const fwd = (0.4 + 0.7 * a) * k;                    // so weit liegt der Körper nach vorn (mit Vorlage fast flach)
                mesh.rotation.set(fwd, th, q.roll);
                ud.setPose({ bendL: 0.1 * (1 - k), bendR: 0.1 * (1 - k), lean: 0.12, skiTilt: fwd + 0.1 * k, armX: 0.25, elbow: -0.05, armOut: 0.2 + 0.2 * Math.abs(q.roll), splay: 1.1 * k, nod: 0.5 * k });
            } else if (q.fall) {
                const k = Math.min(1, q.t * 3);
                mesh.rotation.set(1.35 * k, th, 0.5 * k);
                ud.setPose({ bendL: 0.5, bendR: 0.2, lean: 0.1, armX: -1.4 * k, elbow: -0.3, armOut: 0.6 });
            } else {
                // Aufsprung im Telemark (ein Bein vor), dann aufrichten
                const k = Math.max(0, 1 - q.t * 1.1), sl = (landY(q.z + 0.1) - landY(q.z - 0.1)) / 0.2;
                mesh.rotation.set(Math.atan(-sl) * 0.8, th, 0);
                ud.setPose({ bendL: 0.3 + 0.55 * k, bendR: 0.3 + 0.2 * k, swingL: 0.45 * k, swingR: -0.4 * k, lean: 0.12 + 0.1 * k, armX: -0.2, elbow: -0.2, armOut: 0.3 + 0.7 * k });
            }
            return;
        }
        if (tumble.active) return;                          // der Sturz stellt Figur und Haltung selbst
        // im Tiefschnee sinkt die Figur ein – mit Tempo schwimmt sie auf
        mesh.position.set(pos.x, pos.y + 0.02 - (air ? 0 : deepS * 0.17 * (1 - 0.55 * Math.min(1, v / 9))), pos.z);
        const stK = stopS * stopS * (3 - 2 * stopS);
        const rcC = race && curRun ? curRun.course : null, leanCap = rcC === 'race_sl' ? 0.6 : rcC === 'race_dh' ? 0.8 : 1.0;      // Slalom: kurze Schwünge, die Beine pendeln unter ruhigem Oberkörper; RS: tief in der Kurve
        const lean = clamp((steerS + asS * raceS) * Math.min(0.68 + 0.14 * raceS, (0.12 + v * 0.05) * (1 + 0.3 * raceS)) * (0.82 + 0.6 * Math.max(carveS, 0.7 * raceS) - 0.2 * skidS) * (1 + 0.28 * pcS), -1.12, 1.12) * (1 - (1 - leanCap) * raceS) * (1 - stK)      // im Rennen liegt die Figur tiefer in der Kurve – auch wenn die Lenkhilfe dreht
            + stopSide * stK * Math.min(0.5, 0.2 + v * 0.03);                // Querstopp: gegen die Fahrt in den Hang gelehnt      // auf der Kante liegt die Figur tief in der Kurve, gerutscht steht sie aufrechter
        const pitch = ride || walking || striding ? 0 : -Math.atan(s) * (air ? 0.4 : 1);
        if (crashT > 0) {
            // liegt im Schnee und rappelt sich auf
            const k = Math.min(1, crashT / 0.5);
            mesh.rotation.set(1.35 * k, th, 0.5 * k);
            ud.setPose({ bendL: 0.5, bendR: 0.2, lean: 0.1, armX: -1.4 * k, elbow: -0.3, armOut: 0.6 });
            return;
        }
        if (air && jump && jump.race) {
            // Rennsprung: tief in der Hocke, Ski zusammen, die Arme rudern wild ums Gleichgewicht
            const a = jump.t * 15, k = Math.min(1, jump.t / 0.12), wob = Math.sin(a * 0.43) * 0.07 * k;
            mesh.rotation.set(pitch - 0.1 * k, th, wob);
            ud.setPose({ bendL: 0.86 + Math.sin(a * 0.5) * 0.05, bendR: 0.86 + Math.sin(a * 0.5 + 2) * 0.05, lean: 0.62 + Math.sin(a * 0.37) * 0.06,
                armX: -0.75 + Math.sin(a) * 0.75 * k, armXR: -0.75 + Math.sin(a + 2.4) * 0.75 * k, elbow: -0.35 + Math.sin(a * 1.3) * 0.25, elbowR: -0.35 + Math.sin(a * 1.3 + 1.7) * 0.25,
                armOut: 0.55, armOutL: Math.cos(a) * 0.5 * k, armOutR: Math.cos(a + 2.4) * 0.5 * k, pole: 1.1 + Math.sin(a) * 0.5, poleR: 1.1 + Math.sin(a + 2.4) * 0.5, roll: -wob, look: 0 });
            return;
        }
        const trick = air && jump && (jump.spin || jump.flip);
        mesh.rotation.set(trick ? pitch * 0.3 + jump.flip : pitch, th + (trick ? jump.spin : 0), trick ? 0 : lean);
        if (trick) {
            // um die Körpermitte drehen, nicht um die Füße
            const hgt = 0.5 * PLAYER_SCALE;
            _a.set(0, hgt, 0).applyEuler(mesh.rotation);
            mesh.position.set(pos.x - _a.x, pos.y + hgt - _a.y, pos.z - _a.z);
            const tucked = Math.min(1, Math.abs(jump.flip) * 2);
            ud.setPose({ bendL: 0.55 + tucked * 0.45, bendR: 0.75 + tucked * 0.3, lean: 0.35 + tucked * 0.5,
                armX: -0.3 - tucked * 0.6, armXR: 0.55, elbow: -0.5, armOut: 0.3, pole: 1.3 });       // rechte Hand greift zum Ski
            return;
        }
        if (air && jump && jump.mini && (Math.abs(jump.sh) > 0.03 || jump.gr > 0.03 || jump.sp > 0.03)) {
            // kleine Tricks: Shifty (Ski quer, Oberkörper bleibt in Fahrtrichtung), Grab (angehockt, Hand zum Ski), Spread Eagle (Arme und Beine weit)
            const sh = jump.sh, g = jump.gr, sp = jump.sp * (1 - g);
            mesh.rotation.set(pitch, th + sh, 0);
            ud.setPose({ bendL: 0.42 + g * 0.5 - sp * 0.32, bendR: 0.42 + g * 0.4 - sp * 0.32, lean: 0.22 + g * 0.4 - sp * 0.1,
                armX: -0.3 - g * 0.3, armXR: -0.3 + g * 0.85, elbow: -0.4 + sp * 0.3, armOut: 0.3 + sp * 1.0, outL: sp * 0.5, outR: sp * 0.5,
                twist: -sh * 0.85, look: -sh * 0.5, pole: 1.2 });
            return;
        }
        if (rest || shoot) { ud.setPose({ lean: 0.03, armX: 0.05, elbow: -0.2 }); return; }
        if (lvs && lvs.dig > 0) { const k = Math.sin(t * 7.5); ud.setPose({ bendL: 0.95, bendR: 0.8, lean: 0.85 + k * 0.08, armX: -0.75 + k * 0.4, armXR: -0.75 - k * 0.4, elbow: -0.5, pole: 1.3, nod: 0.3 }); return; }
        if (sled && !air) {
            // Rodeln: sitzend, Beine voraus, zurückgelehnt; in der Kurve legt sich der Oberkörper hinein, beim Bremsen richtet er sich auf
            mesh.position.y -= ud.sledDrop * PLAYER_SCALE;
            mesh.rotation.z = lean * 0.45;
            const jit = Math.sin(t * 17) * 0.012 * Math.min(1, v / 6);
            ud.setPose({ sit: 'sled', lean: -0.32 + brakeS * 0.3 + tuckS * 0.12 + jit, roll: -lean * 0.35, look: -steerS * 0.3,
                armX: 0.35 - brakeS * 0.5, elbow: -0.35, armOut: 0.22, armOutL: Math.max(0, steerS) * 0.3, armOutR: Math.max(0, -steerS) * 0.3 });
            return;
        }
        if (ice && !air) {
            // Schlittschuhschritt: tief in den Knien, seitlich abstoßen, der Schläger führt vorn am Eis
            skatePh += dt * (v > 0.5 ? 2.4 + v * 0.5 : 0);
            const k = clamp(v / 3, 0, 1) * (readInput().tuck ? 1 : 0.25), sw = Math.sin(skatePh) * k, pl = Math.max(0, sw), pr = Math.max(0, -sw);
            ud.setPose({ bendL: 0.36 + pr * 0.22, bendR: 0.36 + pl * 0.22, swingL: -pl * 0.22, swingR: -pr * 0.22, outL: 0.05 + pl * 0.34, outR: 0.05 + pr * 0.34, splay: 0.5 * k,
                lean: 0.4 + k * 0.1, armX: -0.55, armXR: -0.7, elbow: -0.55, armOut: 0.1, roll: -sw * 0.1 });
            mesh.rotation.z = lean * 0.8;
            return;
        }
        if (skating) {
            // Skatingschritt: abwechselnd seitlich abstoßen, Ski im V, dazu der Doppelstockschub
            skatePh += dt * (2.6 + v * 0.55);
            const sw = Math.sin(skatePh), pl = Math.max(0, sw), pr = Math.max(0, -sw);
            const pol = 0.5 - 0.5 * Math.cos(skatePh * 2);
            ud.setPose({ bendL: 0.3 + pr * 0.25, bendR: 0.3 + pl * 0.25, swingL: -pl * 0.2, swingR: -pr * 0.2, outL: 0.13 + pl * 0.36, outR: 0.13 + pr * 0.36, splay: 0.9,     // Grundstand breit, sonst kreuzen sich die Skienden
                lean: 0.42 + pol * 0.2, armX: -1.0 + pol * 1.5, elbow: -0.55 + pol * 0.35, armOut: 0.16, pole: 0.5 + pol * 0.7, roll: -sw * 0.12 });
            // der Körper pendelt über das jeweilige Gleitbein
            const sway = -sw * 0.11;
            mesh.position.x += Math.cos(th) * sway; mesh.position.z -= Math.sin(th) * sway;
            mesh.rotation.y = th + Math.cos(skatePh) * 0.07;
            return;
        }
        if (ride) { ud.setPose({ bendL: 0.15, bendR: 0.15, lean: 0.1, armX: -0.3, elbow: -0.4, pole: 0.7 }); return; }
        if (walking || striding) {
            // Schritt für Schritt: zu Fuß mit geschulterten Ski, auf Ski im Grätenschritt mit Stockeinsatz
            stride += dt * (4 + v * 2);
            const k = Math.min(1, v / 2), sw = Math.sin(stride) * k;
            if (walking) ud.setPose({ bendL: Math.max(0, -sw) * 0.5, bendR: Math.max(0, sw) * 0.5, swingL: -sw * 0.5, swingR: sw * 0.5,
                lean: 0.06, armX: sw * 0.5, armXR: -0.9, elbow: -0.5 });
            else ud.setPose({ bendL: 0.22 + Math.max(0, -sw) * 0.3, bendR: 0.22 + Math.max(0, sw) * 0.3, swingL: -sw * 0.22, swingR: sw * 0.22,
                lean: 0.2, armX: -0.3 + sw * 0.4, armXR: -0.3 - sw * 0.4, elbow: -0.5, pole: 0.55 });
            return;
        }
        // ===== FAHREN =====
        // Die Haltung entsteht aus dem, was der Körper gerade erlebt – nicht aus festen Stellungen:
        //   Fliehkraft (Tempo × Kurve) drückt in die Knie, das Innenbein wird kurz, das Außenbein lang,
        //   der Innenski läuft etwas vor, die Hüfte knickt, die Schultern bleiben talwärts;
        //   Bodenwellen schlucken die Beine (Feder `bump`), Bremsen und Beschleunigen kippen den Oberkörper,
        //   beim Kantenwechsel streckt sich die Figur und setzt den Stock, Arme und Rumpf schwingen nach (Federn).
        const D = dyn, e = Math.max(dt, 1e-3);
        // Anschieben: wer aus dem Stand losfährt, stößt sich mit beiden Stöcken ab, statt sofort in der Hocke zu sitzen
        const pushK = Math.max(air ? 0 : Math.min(1, kickS * 1.6), (1 - clamp((v - 1.5) / 5, 0, 1)) * clamp(tuckS * 1.6, 0, 1) * (air ? 0 : 1) * (1 - stK));
        if (pushK > 0.02) pushPh += dt * (4.2 + v * 0.5); else pushPh = 0;
        const slK = rcC === 'race_sl' ? raceS * (1 - pushK) : 0;                 // Slalom-Rennhaltung: aufrecht, Hände vorn, keine Hocke
        const pol = 0.5 - 0.5 * Math.cos(pushPh), tk = tuckS * (1 - pushK) * (1 - 0.8 * slK);
        const spd = clamp(v / 14, 0, 1), go = clamp(v / 2.5, 0, 1);            // go: 0 = steht locker da, 1 = Fahrstellung
        const gF = clamp(Math.abs(steerS + asS * raceS) * v * 0.075, 0, 1);                   // Druck im Schwung
        const inL = lean > 0;                     // Schräglage nach −x: das Bein bei −x (L) ist innen
        if (dt > 0) {
            // Boden: wie schnell hebt/senkt er sich unter den Füßen → Beine als Feder
            const gy = pos.y, gv = air ? D.gv : clamp((gy - D.gy) / e, -12, 12), ga = air ? 0 : clamp((gv - D.gv) / e, -60, 60);
            D.gy = gy; D.gv = gv;
            D.bumpV += (ga * 0.012 - D.bump * 70 - D.bumpV * 9) * dt; D.bump = clamp(D.bump + D.bumpV * dt, -0.15, 0.28);
            // Längsbeschleunigung (geglättet): Bremsen wirft nach vorn, Antritt lässt zurückhängen
            const acc = clamp((v - D.v) / e, -14, 14); D.v = v; D.acc += (acc - D.acc) * ease(7, dt);
            D.dSteer += ((steerS - D.steer) / e - D.dSteer) * ease(9, dt); D.steer = steerS;
            // Stockeinsatz: beim Umkanten setzt die Hand der neuen Kurveninnenseite den Stock
            if (hop > 0.95 && D.plant <= 0 && !tk) { D.plant = 1; D.plantL = edgeSide > 0; }
            D.plant = Math.max(0, D.plant - dt * 2.6);
            // nachschwingender Oberkörper und Arme
            const rollT = -lean * (raceS > 0.5 ? (slK > 0.5 ? 0.92 : 0.7) : 0.5 + 0.25 * gF);      // Rennen: starker Hüftknick – die Beine liegen, die Schultern bleiben fast waagrecht
            D.rollV += ((rollT - D.roll) * 95 - D.rollV * 11) * dt; D.roll += D.rollV * dt;
            const armT = -D.acc * 0.03 + D.bumpV * 0.25;
            D.armV += ((armT - D.arm) * 60 - D.armV * 7) * dt; D.arm = clamp(D.arm + D.armV * dt, -0.5, 0.5);
        }
        const pl = D.plant > 0 ? Math.sin(Math.min(1, (1 - D.plant) * 1.6) * Math.PI) : 0;       // Stock vor … setzen … zurück
        // Kniebeuge: Grundstellung + Hocke + Schwungdruck + Bodenwelle − Entlasten beim Umkanten
        const airB = air ? (vy > 0 ? 0.42 : clamp(0.42 + vy * 0.035, 0.12, 0.42)) : 0;            // im Steigen angezogen, im Fallen streckt sie sich dem Boden entgegen
        const bend = (0.1 + 0.26 * go) + tk * 0.55 + spd * 0.1 + airB + gF * 0.13 + Math.abs(lean) * 0.08 - hop * 0.2 * go + squat * 0.5 + D.bump + brakeS * 0.06 + stK * 0.2 + pushK * pol * 0.1;
        const edge = Math.abs(lean) * (0.5 + 0.2 * gF);                        // langes Außenbein, kurzes Innenbein
        const lead = Math.abs(lean) * 0.2 * go;                                 // Innenski läuft vor
        const un = air ? 0.35 : clamp(0.25 + v * 0.05 + roughS * 1.1 + deepS * 0.9 + Math.abs(steerS) * 0.3 - carveS * 0.35 + flutS * 1.3 + skidS * 0.4, 0, 2.2) * (1 - tk * 0.5) * go;
        const w1 = Math.sin(t * 6.1) * 0.6 + Math.sin(t * 9.7 + 1.3) * 0.4, w2 = Math.sin(t * 4.3 + 2.1) * 0.6 + Math.sin(t * 11.9) * 0.4, w3 = Math.sin(t * 7.7 + 0.6);
        const breath = Math.sin(t * 1.6) * (1 - go);                            // im Stand: ruhig atmen, Gewicht verlagern
        // nie tiefer als eine echte Hocke – ungedeckelt saß die Figur in der Kurve als Kugel auf den Skiern
        const cap = 0.95 + tk * 0.2 + squat * 0.25 + pcS * 0.3;
        // kleinste Wackler: feines Zittern der Ski und Hände (schneller als die Ausgleichsbewegungen), dazu ab und zu ein Ruck, den der Körper abfängt
        const mi = clamp(v * 0.09, 0, 1) * go * (air ? 0.3 : 1) * (1 + skidS + flutS * 1.5 + deepS + roughS * 1.6);
        const m1 = Math.sin(t * 23.1) * 0.55 + Math.sin(t * 37.3 + 0.7) * 0.45, m2 = Math.sin(t * 19.3 + 1.9) * 0.55 + Math.sin(t * 31.7) * 0.45, m3 = Math.sin(t * 27.7 + 2.6);
        if (go > 0.3 && !air && t > joltNext) { joltNext = t + (0.7 + Math.random() * 2.6) / (1 + roughS * 2.5); joltSide = Math.random() < 0.5 ? -1 : 1; joltV += (0.5 + Math.random()) * 5.5 * Math.min(1, 0.4 + un * 0.5); }
        joltV += (-jolt * 120 - joltV * 11) * e; jolt = clamp(jolt + joltV * e, -0.6, 0.6);
        const jk = jolt * joltSide;
        const bIn = clamp(bend + edge * (0.55 + 0.35 * pcS) + w2 * 0.035 * un + m1 * 0.012 * mi + Math.max(0, jk) * 0.12, 0.02, cap), bOut = clamp(bend - edge * 0.45 - w2 * 0.03 * un + w3 * 0.02 * un + m2 * 0.012 * mi + Math.max(0, -jk) * 0.12, 0.02, cap - 0.2);
        // Arme: vorn und breit, die Außenhand führt vor, die Innenhand tief am Schnee; in der Luft rudern sie
        const armBase = -0.22 - 0.3 * go - tk * 0.75 + (air ? 0.3 : 0) - brakeS * 0.2 + D.arm;
        const reach = Math.abs(lean) * 0.35 * (1 - tk);
        const aIn = armBase + reach * 0.5 + w1 * 0.07 * un, aOut = armBase - reach - w1 * 0.06 * un + w2 * 0.04 * un;
        const airW = air ? Math.sin(t * 9) * 0.22 : 0;
        let armL = (inL ? aIn : aOut) + airW, armR = (inL ? aOut : aIn) - airW;
        let elbL = -0.3 - 0.45 * go - tk * 0.5, elbR = elbL, poleL = 0.45 + 0.3 * go + tk * 0.75 - hop * 0.3, poleR = poleL;
        if (pushK > 0.02) {                                                     // Doppelstockschub: beide Arme vor, einstechen, nach hinten durchziehen
            const aP = -1.0 + pol * 1.5, eP = -0.55 + pol * 0.35, pP = 0.5 + pol * 0.7;
            armL += (aP - armL) * pushK; armR += (aP - armR) * pushK; elbL += (eP - elbL) * pushK; elbR += (eP - elbR) * pushK; poleL += (pP - poleL) * pushK; poleR = poleL;
        }
        if (stK > 0.01) {                                                       // Querstopp: Arme vorn und breit zum Abstützen, Talhand etwas tiefer
            armL += (-0.55 - armL) * stK * 0.7; armR += (-0.55 - armR) * stK * 0.7; elbL += (-0.6 - elbL) * stK * 0.6; elbR += (-0.6 - elbR) * stK * 0.6;
        }
        if (pl > 0) {                                                           // Stockeinsatz: Arm vor, Stock steil in den Schnee
            if (D.plantL) { armL -= pl * 0.55; elbL += pl * 0.3; poleL = poleL * (1 - pl) + 0.05 * pl; }
            else { armR -= pl * 0.55; elbR += pl * 0.3; poleR = poleR * (1 - pl) + 0.05 * pl; }
        }
        if (slK > 0.01) {                                                      // Slalom: beide Fäuste vorn vor der Brust, Stöcke zeigen nach hinten oben
            armL += (-0.95 - armL) * slK; armR += (-0.95 - armR) * slK; elbL += (-0.95 - elbL) * slK; elbR += (-0.95 - elbR) * slK; poleL += (1.25 - poleL) * slK * 0.7; poleR += (1.25 - poleR) * slK * 0.7;
        }
        let outIn = Math.abs(lean) * 0.55 * (1 - tk) * (1 - 0.7 * slK); const outOut = Math.abs(lean) * 0.2 * (1 - slK);
        // Slalom: Schlag gegen die Kippstange – die äußere Faust schnellt quer vor den Körper nach vorn und zieht durch
        let crossL = 0, crossR = 0;
        if (punch > 0) {
            punch = Math.max(0, punch - e * 1.25);                                 // rund 0,8 s: ausholen (bis zum Tor), treffen, weich zurück
            const pp = 1 - punch, ss = (x) => x * x * (3 - 2 * x), k = pp < 0.45 ? ss(pp / 0.45) : 1 - ss((pp - 0.45) / 0.55);
            if (punchL) { armL += (-1.5 - armL) * k; elbL += (-0.45 - elbL) * k; poleL += (1.6 - poleL) * k; crossL = -1.25 * k; }
            else { armR += (-1.5 - armR) * k; elbR += (-0.45 - elbR) * k; poleR += (1.6 - poleR) * k; crossR = -1.25 * k; }
        }
        if (pcS > 0.01) {                                                       // Power Carve: Innenarm gestreckt seitlich hinunter, Hand im Schnee, Stock liegt nach hinten
            const k = pcS * pcS * (3 - 2 * pcS);
            // Innenarm lang und weit zur Seite hinaus, Hand flach am Schnee; Außenarm vorn und hoch als Gegengewicht
            if (inL) { armL += (0.05 - armL) * k; elbL += (-0.06 - elbL) * k; poleL += (1.75 - poleL) * k; armR += (-0.75 - armR) * k * 0.7; elbR += (-0.75 - elbR) * k * 0.6; }
            else { armR += (0.05 - armR) * k; elbR += (-0.06 - elbR) * k; poleR += (1.75 - poleR) * k; armL += (-0.75 - armL) * k * 0.7; elbL += (-0.75 - elbL) * k * 0.6; }
            outIn += (pcBend - outIn) * k;
        }
        const leanT = (0.06 + 0.24 * go) + tk * 0.75 + spd * 0.08 + gF * 0.05 - clamp(D.acc * 0.012, -0.12, 0.12) + D.bump * 0.3 + w3 * 0.025 * un + breath * 0.012 + (air ? -0.08 : 0) + m2 * 0.006 * mi + Math.abs(jolt) * 0.05 + pushK * (0.12 + pol * 0.22) + hop * 0.05 * go - stK * 0.06;
        ud.setPose({
            bendL: inL ? bIn : bOut, bendR: inL ? bOut : bIn, plough: brakeS * (1 - stK),
            swingL: (inL ? -lead : lead * 0.6) + m2 * 0.014 * mi, swingR: (inL ? lead * 0.6 : -lead) + m3 * 0.014 * mi,
            lean: leanT,
            armX: armL, armXR: armR, elbow: elbL, elbowR: elbR, pole: poleL, poleR,
            armOut: 0.14 + 0.08 * go + brakeS * 0.25 + stK * 0.2 + (air ? 0.4 : 0) - tk * 0.12 + Math.abs(w1) * 0.06 * un + Math.abs(D.bumpV) * 0.05,
            armOutL: crossL + (inL ? outIn : outOut) + Math.max(0, w1) * 0.12 * un + m1 * 0.02 * mi + Math.max(0, -jk) * 0.45, armOutR: crossR + (inL ? outOut : outIn) + Math.max(0, -w1) * 0.12 * un + m3 * 0.02 * mi + Math.max(0, jk) * 0.45,
            // Hüftknick: die Beine liegen in der Kurve, der Oberkörper bleibt aufrechter und schaut ins Tal
            roll: D.roll * (1 - 0.55 * pcS) + w1 * 0.035 * un + breath * 0.01 + m3 * 0.008 * mi + jk * 0.09, twist: lean * 0.45 + w2 * 0.03 * un - D.dSteer * 0.03 + stopSide * stK * STOP_TW,
            look: -steerS * 0.3 * go * (1 - tk * 0.6) * (1 - stK) + stopSide * stK * STOP_LOOK, nod: tk * 0.25 - spd * 0.05
        });
        // die Ski drehen dem Körper voraus in die neue Richtung (leichter Driftwinkel), die Figur federt in der Höhe mit
        if (!air) mesh.rotation.y = th - steerS * (0.05 + 0.34 * skidS) * go * (1 - stK) - D.dSteer * 0.012 - stopSide * stK * STOP_YAW;       // gerutscht stehen die Ski quer zur Fahrt
        // Querstopp: die Hangneigung gilt in FAHRTRICHTUNG, erst danach dreht die Figur quer – als bloßer Drehwinkel kippte der Hang sie zur Seite
        if (!air && stK > 0.01) { _q1.setFromEuler(_e2.set(0, mesh.rotation.y - th, lean, 'YXZ')); mesh.quaternion.setFromEuler(_e1.set(pitch, th, 0, 'YXZ')).multiply(_q1); }
    };

    // ===== KAMERAPERSPEKTIVEN =====
    // Für alles, was man selbst fährt oder fliegt: nah (hinter der Figur), weit (Überblick), tief (dicht am Boden,
    // mehr Tempogefühl) und ich (aus den Augen des Fahrers bzw. vom Fahrersitz). Die Wahl bleibt je Gerät gespeichert.
    const CAMS = ['nah', 'weit', 'tief', 'ich'], CAM_NAMES = { nah: 'Nah', weit: 'Weit', tief: 'Tief', ich: 'Ich-Sicht' };
    let camMode = (() => { try { const k = localStorage.getItem('mt.skiCam'); return CAMS.includes(k) ? k : 'nah'; } catch { return 'nah'; } })();
    const CAM_F = { nah: [1, 1], weit: [1.9, 1.9], tief: [0.62, 0.5], ich: [1, 1] };      // Faktor für Abstand und Höhe
    let camT = 0;
    // ===== ARBEITSGERÄTE DER RAUPE =====
    // Schild heben/senken (Q), Fräse an/aus (E), Arbeitsscheinwerfer (L) – auch über die Knöpfe im HUD.
    const catCtl = (what) => {
        const d = drive;
        if (!d || d.kind !== 'cat') return false;
        if (what === 'blade') { d.blade = d.blade === false; say(d.blade ? 'Schild unten – nimmt Schnee auf und verteilt ihn' : 'Schild oben – freie Fahrt, es wird nichts geschoben', 2.4); }
        else if (what === 'tiller') { d.tiller = d.tiller === false; say(d.tiller ? 'Fräse läuft – die Piste wird gewalzt' : 'Fräse aus – nur fahren, nichts wird präpariert', 2.4); }
        else if (what === 'lights') { d.lights = !d.lights; say(d.lights ? 'Arbeitsscheinwerfer an' : 'Arbeitsscheinwerfer aus', 1.6); }
        else return false;
        return true;
    };
    // ===== COCKPIT (Ich-Sicht im Fahrzeug) =====
    // Das Fahrzeugmodell wird dafür ausgeblendet, an seine Stelle tritt das Cockpit vor der Kamera.
    const cockpit = makeCockpit();
    const COCK_PAINT = { heli: 0xc8372d, tour: 0x2f6fb5, sled: 0xc8372d, car: 0x3d4652, cat: 0xc8372d };
    let cockSteer = 0;
    let cockOf = null;                                    // das Fahrzeug, dessen Modell gerade ausgeblendet ist
    const setCockpit = (d) => {
        if (d === cockOf) return;
        if (cockOf && cockOf.mesh) cockOf.mesh.visible = true;
        cockOf = d;
        if (!d) { cockpit.set(null); return; }
        d.mesh.visible = false;
        cockpit.set(isHeli(d.kind) ? 'heli' : d.kind);
        cockpit.tint(COCK_PAINT[d.kind] || 0xc8372d);
        if (!cockpit.group.parent) scene.add(cockpit.group);
    };
    /** Ruck nach einem Aufprall: kurzes, schnell abklingendes Wackeln. */
    const kickCamera = (dt) => {
        if (camKick < 0.01) { camKick = 0; return; }
        camera.position.x += (Math.random() - 0.5) * 0.45 * camKick; camera.position.y += (Math.random() - 0.5) * 0.3 * camKick;
        camera.rotateZ((Math.random() - 0.5) * 0.07 * camKick);
        camKick *= Math.exp(-5 * dt);
    };
    const stepCamera = (dt) => {
        camT += dt;
        const caring = !!(drive && drive.care && !drive.carry), [fB, fU] = CAM_F[camMode], first = camMode === 'ich' && !caring;
        setCockpit(drive && first ? drive : null);
        if (!drive && !(ride && ride.car && ride.inside)) mesh.visible = !(first && !ride && !rest && !shoot && !glide) && !drive;
        if (ride && ride.car) {
            if (ride.inside) {
                // Platz in der Kabine: Augenhöhe der (verkleinerten) Figur, Blick frei drehbar
                const sc = ride.car.info?.scale || 1;
                camera.position.set(pos.x, pos.y + (ride.car.info?.eye || 0.86 * sc), pos.z);
                _e.set(lookPitch, th + Math.PI + lookYaw, 0);
                camera.quaternion.setFromEuler(_e);
            } else {
                // Sessel und Bügel: knapp hinter und über der Figur, durch Ziehen rundherum schwenkbar
                const a = th + lookYaw, el = clamp(0.28 - lookPitch, -0.2, 1.2), dist = ride.chair ? 2.7 : 3.6;
                const cx = pos.x - Math.sin(a) * Math.cos(el) * dist, cz = pos.z - Math.cos(a) * Math.cos(el) * dist;
                camera.position.set(cx, Math.max(pos.y + 0.75 + Math.sin(el) * dist, solidAt(cx, cz) + 0.5), cz);
                camLook.set(pos.x, pos.y + 0.7, pos.z);
                camera.lookAt(camLook);
            }
            camPos.copy(camera.position); camTh = th;
            return;
        }
        if (caring) {
            // Versorgung: die Kamera geht seitlich heran, damit man Retter und Verletzten sieht (beim Heli mit Seil und Maschine)
            const h = drive.kind === 'heli', q = drive.careAt, k = ease(1.8, dt), dx = pos.x - q.x, dz = pos.z - q.z;
            drive.careYaw ??= h ? th + 2.2 : Math.atan2(dx, dz) + (Math.sin(camTh - Math.atan2(dx, dz)) > 0 ? -1.9 : 1.9); drive.careYaw += dt * 0.05;
            const low = drive.careZoom = (drive.careZoom || 0) + ((h && drive.careR && drive.careR.up > 0.2 ? 1 : 0) - (drive.careZoom || 0)) * ease(1.5, dt);      // Retter am Boden: näher heran
            const fx = h ? q.x : q.x + dx * 0.4, fz = h ? q.z : q.z + dz * 0.4, r = h ? 11 - low * 6 : 4.6, cx = fx + Math.sin(drive.careYaw) * r, cz = fz + Math.cos(drive.careYaw) * r, y = surfaceAt(fx, fz);
            camPos.lerp(_a.set(cx, Math.max(y + (h ? 2.6 - low * 0.4 : 2.2), solidAt(cx, cz) + 1.3), cz), k); camLook.lerp(_a.set(fx, y + (h ? 2.9 - low * 2.3 : 0.35), fz), ease(3, dt));
            camera.position.copy(camPos); camera.lookAt(camLook); camTh = th;
            if (Math.abs(fov0 - camera.fov) > 0.05) { camera.fov += (fov0 - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (drive) {
            // Fahrzeug: Kamera dahinter – bei der Raupe hoch (man sieht die gewalzte Bahn), beim Skidoo dicht, beim Heli weit
            let d = th - camTh; d = Math.atan2(Math.sin(d), Math.cos(d));
            camTh += d * ease(2, dt);
            const kind = drive.kind, cx = Math.sin(camTh), cz = Math.cos(camTh), k = ease(5, dt);
            if (first) {
                // Fahrersitz: Augenhöhe im Fahrzeug, der Blick folgt der Fahrtrichtung und nickt mit dem Gelände
                const eye = isHeli(kind) ? 1.5 : kind === 'sled' ? 1.55 : kind === 'car' ? 1.25 : 2.1 + drive.width * 0.25, fwd = isHeli(kind) ? 1.4 : kind === 'sled' ? 0.1 : kind === 'car' ? 0.25 : 0.9 + drive.width * 0.3;
                const sx = Math.sin(th), sz = Math.cos(th);
                camPos.set(pos.x + sx * fwd, pos.y + eye, pos.z + sz * fwd);
                const ahead2 = 12, gy2 = isHeli(kind) ? pos.y + eye - 2.5 : Math.max(surfaceAt(pos.x + sx * ahead2, pos.z + sz * ahead2) + eye * 0.8, pos.y + eye - 4);
                camLook.lerp(_a.set(pos.x + sx * ahead2, gy2, pos.z + sz * ahead2), ease(6, dt));
                camera.position.copy(camPos); camera.lookAt(camLook); camTh = th;
                camRoll += (-steerS * Math.min(0.08, Math.abs(v) * 0.01) - camRoll) * ease(4, dt); camera.rotateZ(camRoll);
                const fov1 = fov0 + 10;
                if (Math.abs(fov1 - camera.fov) > 0.05) { camera.fov += (fov1 - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
                {
                    const inp = readInput(), sp = Math.abs(v) / (drive.vmax || 10);
                    cockSteer += (((inp.left ? 1 : 0) - (inp.right ? 1 : 0)) - cockSteer) * ease(6, dt);
                    cockpit.update(camera, dt, { steer: cockSteer, speed: sp, power: isHeli(kind) ? (drive.alt > 0.2 ? 1 : 0.35) : inp.tuck ? 1 : sp * 0.6,
                        roll: -cockSteer * 0.3 * Math.min(1, sp * 2), pitch: sp, alt: drive.alt || 0, climb: clamp((drive.vAlt || 0) / 7, -1, 1),
                        blade: drive.blade, tiller: drive.tiller, lights: drive.lights, load: drive.load || 0 });
                }
                return;
            }
            const back = (isHeli(kind) ? 13 : kind === 'sled' ? 6 : kind === 'car' ? 7 : 8.5 + drive.width) * fB, up = (isHeli(kind) ? 4.5 : kind === 'sled' ? 2.6 : kind === 'car' ? 2.9 : 4.4) * fU;
            const wx = pos.x - cx * back, wz = pos.z - cz * back;
            camPos.x += (wx - camPos.x) * k; camPos.z += (wz - camPos.z) * k;
            camPos.y += (Math.max(pos.y + up, solidAt(wx, wz) + 1.6) - camPos.y) * k;
            camLook.lerp(_a.set(pos.x + cx * 3, pos.y + (isHeli(kind) ? 0.4 : 1.0), pos.z + cz * 3), k);
            camera.position.copy(camPos); camera.lookAt(camLook);
            if (Math.abs(fov0 - camera.fov) > 0.05) { camera.fov += (fov0 - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (comp && (comp.ph === 'count' || comp.ph === 'ready' || comp.ph === 'show')) {
            // Wertungslauf: im Starthaus von schräg vorn, im Ziel ein voller Kreis um die Figur
            mesh.visible = true;
            const fx = Math.sin(th), fz = Math.cos(th), sx = Math.cos(th), sz = -Math.sin(th);
            if (comp.ph === 'show') {
                const a = th + 2.5 + comp.t * (Math.PI * 2 / 11), cx = pos.x + Math.sin(a) * 4.6, cz = pos.z + Math.cos(a) * 4.6;
                camPos.lerp(_a.set(cx, Math.max(pos.y + 1.5, surfaceAt(cx, cz) + 1.0), cz), ease(4, dt));
                camLook.lerp(_a.set(pos.x, pos.y + 0.95, pos.z), ease(8, dt));
            } else {
                const cx = pos.x + fx * 4.4 + sx * 1.9, cz = pos.z + fz * 4.4 + sz * 1.9;
                camPos.lerp(_a.set(cx, Math.max(pos.y + 0.7, surfaceAt(cx, cz) + 1.1), cz), ease(4, dt));
                camLook.lerp(_a.set(pos.x, pos.y + 0.9, pos.z), ease(8, dt));
            }
            camera.position.copy(camPos); camera.lookAt(camLook); camTh = th; camRoll = 0;
            if (Math.abs(fov0 - camera.fov) > 0.05) { camera.fov += (fov0 - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (hill) {
            // Schanze: schräg von hinten über die Schulter (gerade dahinter stünde die Kamera im Starthaus),
            // im Flug tiefer und weiter zur Seite, damit man Haltung und Hang sieht
            const q = hill, fx = Math.sin(th), fz = Math.cos(th), sx = Math.cos(th), sz = -Math.sin(th);
            const fly = q.ph === 'fly', out = q.ph === 'out';
            if (first) {
                camPos.set(pos.x + fx * 0.15, pos.y + 0.8, pos.z + fz * 0.15);
                camLook.lerp(_a.set(pos.x + fx * 8, pos.y - (fly ? 2.6 : 3.4), pos.z + fz * 8), ease(6, dt));
            } else {
                const back = fly ? 4.6 : out ? 6.5 : 1.8, side = fly ? 3.6 : out ? 2.4 : 2.7, up = fly ? 1.0 : out ? 2.2 : 2.1;
                camPos.lerp(_a.set(pos.x - fx * back + sx * side, pos.y + up, pos.z - fz * back + sz * side), ease(fly ? 3.5 : 5, dt));
                const ah = fly || out ? 1.6 : 3.2;
                camLook.lerp(_a.set(pos.x + fx * ah, pos.y + (fly || out ? 0.5 : -0.4), pos.z + fz * ah), ease(9, dt));
            }
            camera.position.copy(camPos); camera.lookAt(camLook); camTh = th;
            const fovH = fov0 + (fly ? 8 : 0);
            if (Math.abs(fovH - camera.fov) > 0.05) { camera.fov += (fovH - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (glide) {
            // Flug: die Kamera hängt weiter hinten und höher, damit die Kappe im Bild ist
            let d = th - camTh; d = Math.atan2(Math.sin(d), Math.cos(d));
            camTh += d * ease(1.8, dt);
            const cx = Math.sin(camTh), cz = Math.cos(camTh), k = ease(4, dt);
            if (first) {
                camPos.set(pos.x, pos.y + 0.55, pos.z);
                camLook.lerp(_a.set(pos.x + Math.sin(th) * 14, pos.y - 2.2, pos.z + Math.cos(th) * 14), ease(5, dt));
                camera.position.copy(camPos); camera.lookAt(camLook); camTh = th;
                camRoll += (-steerS * 0.22 - camRoll) * ease(3, dt); camera.rotateZ(camRoll);
                const fovG = fov0 + 12;
                if (Math.abs(fovG - camera.fov) > 0.05) { camera.fov += (fovG - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
                return;
            }
            const wx = pos.x - cx * 9 * fB, wz = pos.z - cz * 9 * fB;
            camPos.x += (wx - camPos.x) * k; camPos.z += (wz - camPos.z) * k;
            camPos.y += (Math.max(pos.y + 3.4 * fU, solidAt(wx, wz) + 1.5) - camPos.y) * k;
            camLook.lerp(_a.set(pos.x + cx * 4, pos.y + 1.2, pos.z + cz * 4), k);
            camera.position.copy(camPos); camera.lookAt(camLook);
            camRoll += (-steerS * 0.1 - camRoll) * ease(3, dt); camera.rotateZ(camRoll);
            const fov = fov0 + 6;
            if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (shoot) {
            // Schießstand: Blick durchs Visier. Das ganze Bild schwankt – mit hohem Puls stärker,
            // dazu der Herzschlag als kurzer Ruck und der Atem als langsames Heben.
            const q = shoot, T = q.t;
            const amp = 0.0016 + 0.015 * Math.pow(clamp((pulse - 70) / 110, 0, 1), 1.4);      // (Dez. 2026: halb so unruhig – bei hohem Puls war kaum zu treffen)
            const thump = Math.exp(-7 * (beat % 1));
            const wx = amp * (0.62 * Math.sin(T * 1.9 + 1) + 0.38 * Math.sin(T * 3.3)) + thump * amp * 0.35 * Math.sin(beat * 2.4);
            const wy = amp * (0.6 * Math.sin(T * 1.35) + 0.4 * Math.sin(T * 2.9 + 2)) + 0.004 * Math.sin(T * 1.6) + thump * amp * 0.6 + q.kick;
            q.kick *= Math.exp(-9 * dt);
            camera.position.copy(q.eye);
            _e.set(q.pitch + q.ay + wy, q.yaw + Math.PI + q.ax + wx, 0);
            camera.quaternion.setFromEuler(_e);
            // im Hochformat weiter, damit alle fünf Scheiben ins Bild passen
            const fov = clamp(16 / Math.min(1, camera.aspect * 0.8), 16, 32);
            if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * ease(6, dt); camera.updateProjectionMatrix(); }
            return;
        }
        if (rest) {
            // Einkehr: die Kamera kreist langsam um die Terrasse – Zeit für die Aussicht
            rest.a += dt * 0.11;
            const a = rest.a + lookYaw, el = clamp(0.3 - lookPitch, 0.05, 1.1), dist = 6.5;
            const cx = pos.x - Math.sin(a) * Math.cos(el) * dist, cz = pos.z - Math.cos(a) * Math.cos(el) * dist;
            camPos.set(cx, Math.max(pos.y + 1 + Math.sin(el) * dist, solidAt(cx, cz) + 0.8), cz);
            camera.position.lerp(camPos, ease(3, dt));
            camLook.lerp(_a.set(pos.x, pos.y + 0.9, pos.z), ease(3, dt));
            camera.lookAt(camLook);
            if (Math.abs(fov0 - camera.fov) > 0.05) { camera.fov += (fov0 - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        // Die Kamera dreht verzögert mit – so sieht man den eigenen Schwung
        let d = th - camTh;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        camTh += d * ease(ride ? 2 : 2.5, dt);
        const cx = Math.sin(camTh), cz = Math.cos(camTh);
        if (first && !ride) {
            // Ich-Sicht: Augenhöhe, der Kopf nickt mit dem Hang, legt sich mit in die Kurve und federt bei jedem Schwung
            const sx = Math.sin(th), sz = Math.cos(th), eye = 1.5 - Math.min(0.35, tuckS * 0.4 + squat * 0.25);
            camPos.set(pos.x + sx * 0.12, pos.y + eye, pos.z + sz * 0.12);
            const ah = 9 + v * 0.4;
            camLook.lerp(_a.set(pos.x + sx * ah, air ? pos.y + eye - 2.5 : Math.max(surfaceAt(pos.x + sx * ah, pos.z + sz * ah) + 1.0, pos.y + eye - ah * 0.7), pos.z + sz * ah), ease(7, dt));
            camera.position.copy(camPos);
            const rough = clamp(v / 14, 0, 1) * (0.5 + deepS);
            camera.position.y += Math.sin(camT * 13) * 0.012 * rough + Math.sin(camT * 5.1) * 0.01;
            camera.lookAt(camLook); camTh = th;
            camRoll += (-steerS * Math.min(0.3, 0.06 + v * 0.02) - camRoll) * ease(5, dt); camera.rotateZ(camRoll);
            const fovI = fov0 + 8 + clamp(v / 20, 0, 1) * 18;
            if (Math.abs(fovI - camera.fov) > 0.05) { camera.fov += (fovI - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
            return;
        }
        const back = (4.0 + v * 0.07) * fB + (ride ? 3 : 0), up = (1.85 - Math.min(0.5, v * 0.03)) * fU + (ride ? 1.5 : 0);
        let wx = pos.x - cx * back, wz = pos.z - cz * back;
        let wy = Math.max(pos.y + up, solidAt(wx, wz) + (camMode === 'tief' ? 0.6 : 1.3));
        // Halfpipe: die Kamera steht über der Rinne und schaut sie hinunter – so sieht man beide Wände
        // und die Sprünge, und nichts schneidet durch Wand oder Deck
        const pipe = !ride && curRun && curRun.type === 'halfpipe' && Math.abs(curRun.along) < curRun.hl * 0.95 ? curRun : null;
        if (pipe) {
            const ax = Math.sin(pipe.axis), az = Math.cos(pipe.axis);
            const mx = pos.x - pipe.px * pipe.across, mz = pos.z - pipe.pz * pipe.across;      // Mitte der Rinne auf Höhe der Figur
            // hinter der Figur, aber nie weiter oben als der Beginn der Schale – dort steht das Startbanner im Bild
            const backP = Math.min(7, Math.max(0.5, pipe.along + pipe.hl * 0.7));
            wx = mx + pipe.px * pipe.across * 0.3 - ax * backP; wz = mz + pipe.pz * pipe.across * 0.3 - az * backP;
            wy = Math.max(pos.y + 1.5, surfaceAt(mx, mz) + 6.2 + (7 - backP) * 0.5);
            camTh = pipe.axis;
        }
        const k = ease(7, dt);
        camPos.x += (wx - camPos.x) * k; camPos.z += (wz - camPos.z) * k;
        camPos.y += (wy - camPos.y) * ease(4, dt);
        const floor = solidAt(camPos.x, camPos.z) + (camMode === 'tief' ? 0.5 : 0.9);
        if (camPos.y < floor) camPos.y = floor;
        const ahead = 5 + v * 0.3;
        let lx = pos.x + cx * ahead, lz = pos.z + cz * ahead;
        let ly = ride ? pos.y + 0.6 : Math.min(pos.y + 0.9, Math.max(surfaceAt(lx, lz) + 0.9, pos.y - ahead * 0.6));
        if (pipe) { lx = pos.x; lz = pos.z; ly = pos.y + 0.6; }
        camLook.x += (lx - camLook.x) * k; camLook.z += (lz - camLook.z) * k;
        camLook.y += (ly - camLook.y) * ease(5, dt);
        camera.position.copy(camPos);
        // Tempo spüren: bei hoher Fahrt leichtes Rütteln, weiterer Bildwinkel, die Kamera legt sich mit in die Kurve
        const fast = clamp((v - 9) / 12, 0, 1);
        if (fast > 0 && !air) { camera.position.x += (Math.random() - 0.5) * 0.035 * fast; camera.position.y += (Math.random() - 0.5) * 0.035 * fast; }
        // die Kamera „schwebt" leicht wie von Hand geführt – ganz ruhig steht sie nie
        camera.position.x += Math.sin(camT * 0.9) * 0.03 + Math.sin(camT * 2.3 + 1) * 0.012; camera.position.y += Math.sin(camT * 1.3 + 2) * 0.02;
        camera.lookAt(camLook);
        camRoll += (-steerS * Math.min(camMode === 'tief' ? 0.26 : 0.16, v * (camMode === 'tief' ? 0.02 : 0.012)) - camRoll) * ease(4, dt);
        camera.rotateZ(camRoll);
        const fov = fov0 + clamp(v / 20, 0, 1) * (camMode === 'tief' ? 24 : 15) + tuckS * 3 + (camMode === 'tief' ? 6 : 0);
        if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * ease(3, dt); camera.updateProjectionMatrix(); }
    };

    /** Nächste Kameraperspektive (Taste C bzw. Knopf im HUD). */
    const cycleCam = () => {
        camMode = CAMS[(CAMS.indexOf(camMode) + 1) % CAMS.length];
        try { localStorage.setItem('mt.skiCam', camMode); } catch { /* privater Modus */ }
        if (on && !drive) mesh.visible = true;
        say('Kamera: ' + CAM_NAMES[camMode], 1.6); emitT = 0;
        return camMode;
    };

    return {
        active: () => on,
        /** Kabine, in der der Spieler gerade sitzt (die Szene blendet darin die Mitfahrer aus). */
        cabinCar: () => (on && ride && ride.inside && ride.car && ride.car.along < 0.97 ? ride.car : null),   // kurz vor dem Ausstieg sind alle wieder zu sehen
        setOnState(cb) { onState = cb; },
        /**
         * Die Figur an einer frei gewählten Stelle absetzen: sie fällt aus kurzer Höhe in den Schnee.
         * Liefert einen Grund (Text), wenn dort kein Platz ist – dann startet nichts.
         */
        start(wx, wz, o = {}) {
            if (on) return null;
            const x = clamp(wx, -half + 3, half - 3), z = clamp(wz, -half + 3, half - 3);
            const why = blockedAt(x, z);
            if (why) return why === 'water' ? 'Im Wasser kann man nicht starten' : why === 'building' ? 'Hier steht ein Gebäude' : 'Hier ist kein Platz – such dir eine freie Stelle';
            // Figur im gewählten Outfit (Garderobe im Hauptmenü)
            sport = deps.loipeAt?.(x, z) ? 'nordic' : 'alpin'; sportT = 0;
            dress(sport);
            resetPose();
            place(x, z, 0); th = camTh = o.th ?? deps.loipeDir?.(x, z) ?? fallLine(x, z);       // auf der Loipe gleich in Laufrichtung
            const dx = Math.sin(th), dz = Math.cos(th);
            camPos.set(x - dx * 5, pos.y + 2.4, z - dz * 5); camLook.set(x + dx * 5, pos.y + 0.8, z + dz * 5);
            pos.y += o.drop ?? 4.5; air = true; vy = 0;             // fallen lassen (im Starthaus nur ein Hauch – dort ist ein Dach)
            scene.add(mesh); scene.add(tow); scene.add(trail); tow.visible = false; clearDust(); clearTrail(); fov0 = camera.fov; camRoll = 0;
            on = true; ride = null; offer = null; hutOffer = null; rest = null; shoot = null; rangeOffer = null; bia = null; pulse = 68; skating = false; nordic = false; ice = false; sled = false; sledT = 0; iceTip = false; brakeHeld = false; autoSk = false; power = 0; spent = false; spentAcc = 0; powerTip = false; glide = null; launchOffer = null; jump = null; race = null; curRun = null; crashT = 0; score = 0; hintT = 0; bumpT = 0; emitT = 0;
            sound.start();
            if (o.comp) beginComp(runAt(x, z));
            keys.clear(); Object.assign(input, { left: false, right: false, brake: false, tuck: false, up: false, down: false });
            ac = new AbortController();
            const sig = { signal: ac.signal };
            const typing = (e) => /input|textarea|select/i.test(e.target?.tagName || '') || e.target?.isContentEditable;
            window.addEventListener('keydown', (e) => {
                if (typing(e)) return;
                const k = e.key.toLowerCase();
                if (shoot && (k === ' ' || k === 'enter')) { if (!e.repeat) fire(); e.preventDefault(); return; }
                if (k === 'c' && !e.repeat && !shoot) { cycleCam(); e.preventDefault(); return; }
                if (drive && drive.kind === 'cat' && !e.repeat && (k === 'q' || k === 'e' || k === 'l')) { catCtl(k === 'q' ? 'blade' : k === 'e' ? 'tiller' : 'lights'); e.preventDefault(); return; }
                if (['a', 'd', 'w', 's', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k) || (drive && isHeli(drive.kind) && ['r', 'f', 'pageup', 'pagedown'].includes(k))) { keys.add(k); e.preventDefault(); }
            }, sig);
            window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()), sig);
            window.addEventListener('blur', () => { keys.clear(); held.clear(); input.tuck = false; }, sig);
            // Zeichenfläche: in der Kabine ziehen = umsehen; sonst gedrückt halten = Schuss bzw. gehen (Finger)
            const held = new Map();
            const release = (e) => { if (held.delete(e.pointerId) && !held.size) input.tuck = false; };
            dom.addEventListener('pointerdown', (e) => {
                held.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (e.pointerType !== 'mouse' && !ride && !rest && !shoot) input.tuck = true;
            }, sig);
            window.addEventListener('pointermove', (e) => {
                const h = held.get(e.pointerId);
                if (!h) return;
                if ((ride && ride.car) || rest) {
                    lookYaw += (e.clientX - h.x) * 0.006;
                    lookPitch = clamp(lookPitch + (e.clientY - h.y) * 0.005, -1.1, 0.9);
                }
                if (shoot && !shoot.done) {
                    // Zielen: das Visier folgt der Bewegung, etwas untersetzt für feine Korrekturen
                    const k = camera.fov * Math.PI / 180 / Math.max(200, dom.clientHeight) * 0.8;
                    shoot.ax = clamp(shoot.ax - (e.clientX - h.x) * k, -0.3, 0.3);
                    shoot.ay = clamp(shoot.ay - (e.clientY - h.y) * k, -0.15, 0.15);
                }
                h.x = e.clientX; h.y = e.clientY;
            }, sig);
            window.addEventListener('pointerup', release, sig);
            window.addEventListener('pointercancel', release, sig);
            poseSkier(0, 0); stepCamera(1);
            emit();
            return null;
        },
        /** Beenden; liefert den Ort, an dem die Fahrt endete (für die Übersichtskamera). */
        stop() {
            if (!on) return null;
            if (duel && duel.ph !== 'brake' && duel.ph !== 'show') { duel.quit = true; duelEnd(false); }      // wer mittendrin aufhört, hat verloren
            endDuel(); comp = null; kickS = 0;
            endShoot();
            if (drive) {
                dropCarry(drive);
                if (isResc(drive.kind)) deps.rescue.active(false);
                if (drive.kind === 'tour') deps.tour.active(false);
                if (isHeli(drive.kind) && drive.alt > 0.6) scene.remove(drive.mesh); else parkVehicle(drive);
                setCockpit(null); drive = null; if (beacon) beacon.visible = false;
            }
            scene.remove(catTrail); ctPts.length = 0; ctPos.fill(-1e5); ctLast = null; ctGap = true;
            if (canopy) scene.remove(canopy);
            glide = null; hill = null; mesh.userData.setPoles(true);
            on = false; ride = null; offer = null; rest = null; race = null; if (ghostMesh) ghostMesh.visible = false;
            sound.stop();
            ac?.abort(); ac = null; keys.clear();
            resetPose();
            camera.near = NEAR0; camera.fov = fov0; camera.updateProjectionMatrix(); cabinIn.removeFromParent();
            scene.remove(mesh); scene.remove(trail); setMine(null); scene.remove(tow);
            emit();
            return { x: pos.x, z: pos.z };
        },
        /** Eingaben der Knöpfe im HUD (Finger). */
        setInput(part) { Object.assign(input, part); },
        addScore(n) { score += Math.max(0, Math.round(n)); emitT = 0; },
        /** Einkehren an der Hütte in Reichweite bzw. von dort weiterfahren. */
        toggleHut() {
            if (!on || ride) return false;
            if (rest) { rest = null; mesh.userData.setCarry(false); lookYaw = 0; lookPitch = 0; emitT = 0; return true; }
            if (!hutOffer) return false;
            rest = { name: hutOffer.name, a: th + Math.PI };       // zuerst der Blick von vorn auf die Figur – und ins Tal dahinter
            v = 0; lookYaw = 0; lookPitch = 0; race = null;
            mesh.userData.setCarry(true);
            emitT = 0;
            return true;
        },
        setSound(v2) { sound.setWanted(v2); emitT = 0; },
        nextCam: () => cycleCam(),
        catCtl: (what) => catCtl(what),
        /** Am Schießstand in Reichweite anlegen bzw. das Schießen beenden. */
        toggleShoot() {
            if (!on || ride || rest) return false;
            if (shoot) { endShoot(); return true; }
            if (!rangeOffer) return false;
            openShoot(rangeOffer.obj, rangeOffer.obj.userData.shoot);
            say(deps.touch?.() ? 'Bild ziehen = zielen · „Schuss" löst aus · ruhiger Puls, ruhiges Visier'
                : 'Mit gedrückter Maus zielen · Leertaste = Schuss · ruhiger Puls, ruhiges Visier', 5);
            emitT = 0;
            return true;
        },
        /** Biathlon-Lauf am Schießstand in Reichweite beginnen (Rundkurs, zweimal schießen, Strafrunden). */
        startBia() {
            if (!on || ride || rest || shoot || drive || glide || bia || !rangeOffer || !rangeOffer.bia) return false;
            const r = rangeOffer, P = r.bia.lap;
            bia = { r, ph: 'lap', i: 0, t: 0, lap: 1, bout: 0, pens: 0, miss: 0, best: 0, go: false };
            place(P[0].x, P[0].z, Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z));
            v = 0; race = null; crashT = 0; jump = null; power = 0; autoSk = false; pulse = Math.min(pulse, 90);
            say(deps.touch?.() ? `Biathlon: ${BIA_LAPS} Runden, zweimal schießen · rechte Taste = Kraft, gelenkt wird von selbst`
                : `Biathlon: ${BIA_LAPS} Runden, zweimal schießen · W = Kraft, S = weniger – gelenkt wird von selbst`, 6);
            emitT = 0;
            return true;
        },
        __bia: () => bia && { ph: bia.ph, i: bia.i, t: bia.t, lap: bia.lap, pens: bia.pens, miss: bia.miss },
        fire,
        /** In das Fahrzeug in Reichweite steigen (Raupe, Skidoo, Heli) bzw. wieder aussteigen. */
        toggleCat() {
            if (!on || ride || rest || shoot || glide) return false;
            if (drive) {
                if (isHeli(drive.kind) && drive.alt > 0.6) { say('Erst landen: sinken, bis der Heli aufsetzt', 2.6); return false; }
                // aussteigen: neben das Fahrzeug stellen – es bleibt stehen, wo es ist (parkVehicle)
                const rx = Math.cos(th), rz = -Math.sin(th);
                let spot = null;
                for (const sd of [1, -1]) { const q = { x: pos.x + rx * sd * 2.6, z: pos.z + rz * sd * 2.6 }; if (!blockedAt(q.x, q.z)) { spot = q; break; } }
                const d = drive;
                dropCarry(d);
                if (isResc(d.kind)) deps.rescue.active(false);
                if (d.kind === 'tour') deps.tour.active(false);
                const roofed = isHeli(d.kind) && deps.rescue.padAt(pos.x, pos.z), back = isResc(d.kind) && d.home && (roofed || (d.kind !== 'heli' && Math.hypot(d.home.x - pos.x, d.home.z - pos.z) < 5));
                setCockpit(null); if (back) d.mesh.removeFromParent(); else parkVehicle(d);      // an der Station abgestellt: dort steht es wieder in Bereitschaft
                drive = null; if (beacon) beacon.visible = false;
                mesh.visible = true;
                if (roofed) spot = roofed.out;      // auf dem Klinikdach gelandet: unten vor der Tür weiter
                if (spot) { pos.x = spot.x; pos.z = spot.z; }
                pos.y = surfaceAt(pos.x, pos.z); lastGround = pos.y; v = 0; steerS = 0; camTh = th;
                say(d.kind === 'tour' ? (d.rounds > 0 ? `Ausgestiegen – ${d.rounds} ${d.rounds === 1 ? 'Rundflug' : 'Rundflüge'} geflogen` : 'Ausgestiegen') : d.kind === 'car' ? 'Ausgestiegen' : d.kind === 'cat' ? (d.done > 0 ? 'Ausgestiegen – die Piste ist frisch gewalzt' : 'Ausgestiegen')
                    : d.saved > 0 ? `Ausgestiegen – ${d.saved} ${d.saved === 1 ? 'Verletzter' : 'Verletzte'} versorgt` : 'Ausgestiegen', 2.8);
                emitT = 0;
                return true;
            }
            if (!catOffer) return false;
            const kind = catOffer.kind, src = kind === 'cat' ? deps.cat : kind === 'car' ? deps.car : kind === 'tour' ? deps.tour : deps.rescue;
            const pk = catOffer.parked || null;
            if (pk) { parked.splice(parked.indexOf(pk), 1); pos.x = pk.x; pos.z = pk.z; pos.y = surfaceAt(pos.x, pos.z); lastGround = pos.y; th = pk.d.parkTh ?? th; camTh = th; }
            const m = pk ? pk.d.mesh : isResc(kind) ? src.make(kind) : src.make(), model = m.userData.model || '300';
            scene.add(m); scene.add(catTrail);
            drive = pk ? Object.assign(pk.d, { carry: null, alt: 0, vAlt: 0, base: pos.y, guide: null }) : kind === 'tour' ? { kind, mesh: m, name: 'Rundflug-Heli', vmax: 13, width: 1, acc: 0, done: 0, home: { x: catOffer.x, z: catOffer.z }, guide: null, alt: 0, vAlt: 0, base: pos.y, wps: null, wi: 0, rounds: 0 }
                : kind === 'car' ? { kind, mesh: m, name: 'Auto', vmax: 13, width: 1, acc: 0, done: 0 } : kind === 'cat'
                ? { kind, mesh: m, name: `Pistenbär ${model}`, vmax: model === '600' ? 3.6 : model === '500' ? 4.0 : 4.4,
                    width: model === '600' ? 3.4 : model === '500' ? 2.8 : 2.0, acc: 0, done: 0, load: 0, laid: 0, blade: true, tiller: true, lights: false }
                : { kind, mesh: m, name: kind === 'heli' ? 'Rettungsheli' : 'Skidoo', vmax: kind === 'heli' ? 13 : 10, width: 1, acc: 0, done: 0, hill: 1,
                    home: { x: catOffer.x, z: catOffer.z }, carry: null, saved: 0, scan: 0, list: [], guide: null, alt: 0, vAlt: 0, base: pos.y, hover: 0 };
            if (kind === 'heli' && !pk) {            // der Heli steht auf dem Dach der Klinik: dort geht es los
                const h = drive.home, pd = deps.rescue.padAt(h.x, h.z);
                if (pd) { pos.x = h.x; pos.z = h.z; pos.y = drive.base = lastGround = pd.y; drive.onPad = true; }
            }
            if (isResc(kind)) deps.rescue.active(true, drive.home);
            if (kind === 'tour') deps.tour.active(true);
            v = 0; vy = 0; air = false; jump = null; race = null; crashT = 0; steerS = 0; deepS = 0;
            walking = false; striding = false; skating = false; autoSk = false; ice = false;
            mesh.visible = false; catOffer = null;
            m.visible = true; m.position.copy(pos);
            if (m.userData.setRider) m.userData.setRider(true);
            if (!isHeli(kind)) src.settle(m, Math.sin(th), Math.cos(th));
            const T = deps.touch?.();
            say(kind === 'tour' ? (T ? 'Rundflug: Bild halten = fliegen · Seitentasten drehen · ▲ ▼ steigen und sinken. Die blauen Lichtsäulen der Reihe nach anfliegen, dann am Heliport landen' : 'Rundflug: W fliegen · A / D drehen · S bremsen · R steigen · F sinken. Die blauen Lichtsäulen der Reihe nach anfliegen, dann am Heliport landen')
                : kind === 'car' ? (T ? 'Auto: Bild halten = Gas · Seitentasten lenken · beide = bremsen, dann rückwärts. Auf der Straße geht es flott, im Schnee kaum' : 'Auto: W Gas · A / D lenken · S bremsen, dann rückwärts. Auf der Straße geht es flott, im Schnee kaum')
                : kind === 'cat' ? (T ? 'Pistenraupe: Bild halten = Gas · Seitentasten lenken · beide = bremsen, dann rückwärts · Schild, Fräse und Licht rechts am Rand' : 'Pistenraupe: W Gas · A / D lenken · S bremsen, dann rückwärts · Q Schild · E Fräse · L Licht')
                : kind === 'sled' ? (T ? 'Skidoo: Bild halten = Gas · Seitentasten lenken. Zum Verletzten fahren, langsam werden – dann zurück zur Station' : 'Skidoo: W Gas · A / D lenken · S bremsen. Zum Verletzten fahren, langsam werden – dann zurück zur Station')
                : (T ? 'Heli: Bild halten = fliegen · Seitentasten drehen · ▲ ▼ steigen und sinken. Der Lichtsäule folgen, über dem Verletzten tief und langsam – an der Station landen' : 'Heli: W fliegen · A / D drehen · S bremsen · R steigen · F sinken. Der Lichtsäule folgen, über dem Verletzten tief und langsam – an der Station landen'), 8);
            emitT = 0;
            return true;
        },
        /** Am Startplatz in Reichweite den Schirm aufziehen und abheben. */
        launchGlider() {
            if (!on || ride || rest || shoot || glide || !launchOffer) return false;
            const L = launchOffer, dir = fallLine(L.x, L.z);
            sport = 'glider'; sportT = 0; dress(sport);
            pos.x = L.x + Math.sin(dir) * 2.4; pos.z = L.z + Math.cos(dir) * 2.4; pos.y = surfaceAt(pos.x, pos.z) + 0.9;
            th = camTh = dir; v = 5.5; vy = 0; air = false; jump = null; race = null; crashT = 0; steerS = 0;
            walking = false; striding = false; skating = false; autoSk = false; ice = false;
            mesh.userData.setCarry(false); mesh.userData.setIce(false); mesh.userData.setPoles(false);
            // Schirm in den gewählten Farben (Garderobe)
            const cols = canopyColors();
            if (!canopy || canopy.userData.key !== cols.join()) { if (canopy) scene.remove(canopy); canopy = makeCanopy(cols); canopy.userData.key = cols.join(); }
            scene.add(canopy); canopy.visible = true;
            glide = { t: 0, alt: 0.9, roll: 0, last: 0, sinceRev: 9, wing: 0, swing: 0, holdT: 0, turned: 0, rounds: 0, loop: null, lift: 0, brakeHeld: false, tip: false };
            camPos.set(pos.x - Math.sin(dir) * 9, pos.y + 3.4, pos.z - Math.cos(dir) * 9); camLook.set(pos.x, pos.y + 1.2, pos.z);
            trGap = true; launchOffer = null;
            say(deps.touch?.() ? 'Gleitschirm: Seitentasten lenken · Bild halten = schneller · beide Tasten = bremsen'
                : 'Gleitschirm: A / D lenken · W schneller und steiler · S bremsen', 5);
            emitT = 0;
            return true;
        },
        /** Duell: `o` = { pts, skill, stake, name }. */
        startDuel(o) { if (!on || ride || rest || shoot || glide || hill || drive) return false; if (tumble.active) return false; return beginDuel(o); },
        endDuel() { if (duel && duel.ph === 'show') { endDuel(); return true; } return false; },
        __duel: () => duel && { ph: duel.ph, s: duel.s, len: duel.track.len, rs: duel.riv.state.s, rv: duel.riv.state.v, v, d: duel.d, t: duel.rt, res: duel.res, fig: duel.riv.fig, at: (s) => duel.track.at(s) },
        /** Wertungslauf: auf einer Wettkampfstrecke ins Starthaus (auch „noch einmal“ aus dem Ergebnis). */
        startRace() {
            if (!on || duel || ride || rest || shoot || glide || hill || drive || tumble.active) return false;
            if (comp) return comp.ph === 'show' ? beginComp(comp.q) : false;
            return beginComp(runAt(pos.x, pos.z, true));
        },
        /** Ergebnis schließen und frei weiterfahren. */
        endRace() { if (comp && comp.ph === 'show') { comp = null; emitT = 0; return true; } return false; },
        /** An der Schanze in Reichweite: hinauf an den Startbalken. */
        startJump() {
            if (!on || ride || rest || shoot || glide || hill || drive || !jumpOffer) return false;
            const J = jumpOffer; J.k = J.k || 1;
            sport = 'alpin'; sportT = 0; dress(sport);
            walking = false; striding = false; skating = false; autoSk = false; ice = false; race = null; crashT = 0; steerS = 0; jump = null;
            mesh.userData.setCarry(false); mesh.userData.setIce(false); mesh.userData.setPoles(false);
            hill = { J, ph: 'gate', t: 0, z: HILL.top, y: inrunY(HILL.top), held: true, bHeld: false, pressT: -9, pop: 0, tf: 0, vz: 0, vy: 0, aero: 0, roll: 0, tele: null, fall: false, seed: Math.random() * 6.28 };
            v = 0; vy = 0; air = false; th = camTh = J.yaw;
            pos.x = J.x + Math.sin(J.yaw) * HILL.top * J.k; pos.z = J.z + Math.cos(J.yaw) * HILL.top * J.k; pos.y = J.y + hill.y * J.k;
            camPos.set(pos.x - Math.sin(th) * 6, pos.y + 3, pos.z - Math.cos(th) * 6); camLook.set(pos.x, pos.y + 1, pos.z);
            jumpOffer = null; launchOffer = null; offer = null; hutOffer = null; rangeOffer = null; catOffer = null; bia = null; trGap = true; clearDust();
            say(deps.touch?.() ? 'Schanze: Bild antippen = losfahren · an der Kante noch einmal = Absprung · im Flug halten = Vorlage · beide Tasten vor der Landung = Telemark'
                : 'Schanze: W = losfahren · an der Kante W = Absprung · im Flug W halten = Vorlage, A / D Balance · S vor der Landung = Telemark', 7);
            emitT = 0;
            return true;
        },
        /** In den angebotenen Lift steigen und nach oben fahren. */
        takeLift() {
            if (!on || ride || rest || !offer) return false;
            const r = offer;
            const ax = toW(r.bottom.gx), az = toW(r.bottom.gy), bx = toW(r.top.gx), bz = toW(r.top.gy);
            const ground = GROUND_LIFTS.includes(r.liftKind);
            const m = r.model && r.model.seatPos && r.model.carriers && r.model.carriers.length ? r.model : null;
            ride = { route: r, model: m, car: null, wait: 0, ground, inside: false, chair: String(r.liftKind || '').startsWith('chair'),
                t: 0, ax, az, bx, bz, h: ground ? 0 : 3.4, dur: clamp(Math.hypot(bx - ax, bz - az) / 9, 4, 16) };
            offer = null; walking = false; striding = false; mesh.userData.setCarry(false);
            th = Math.atan2(bx - ax, bz - az);
            clearDust(); hintT = 0; trGap = true; curRun = null; crashT = 0; tumble.clear();
            emitT = 0;
            return true;
        },
        step(dt, t) {
            if (!on) return;
            let s = 0;
            biaStep(dt);
            if (rest) { v = 0; stepDust(dt, 0, 0); }
            else if (shoot) {
                v = 0; stepDust(dt, 0, 0);
                shoot.t += dt; shoot.cool -= dt;
                if (shoot.done > 0) { shoot.done -= dt; if (shoot.done <= 0) endShoot(); }
            }
            else if (drive) (isHeli(drive.kind) ? stepHeli : drive.kind === 'car' ? stepCar : stepCat)(dt, readInput(), t);
            else if (glide) stepGlide(dt, readInput());
            else if (hill) stepHill(dt, readInput());
            else if (ride) stepRide(dt); else s = stepSki(dt, duel ? duelStep(dt, readInput()) : comp ? compStep(dt, readInput()) : readInput());
            if (duel && (rest || shoot || drive || glide || hill || ride)) endDuel();
            if (comp && (rest || shoot || drive || glide || hill || ride)) comp = null;
            if (wrecks.length) stepWrecks(dt);
            const inM = drive ? readInput() : null;
            sound.update({ v, dt, ice: race || (comp && comp.ph === 'run') ? 1 : roughS * 0.5, carve: glide ? 0 : Math.abs(steerS) + brakeS, air: air || !!glide, snow: !walking && !drive, ride: !!ride, cabin: !!(ride && ride.inside),
                motor: drive ? { kind: isHeli(drive.kind) ? 'heli' : drive.kind === 'car' ? 'car' : drive.kind === 'cat' ? 'cat' : 'sled', v: isHeli(drive.kind) ? Math.abs(v) + (drive.alt > 0.3 ? 14 : 0) : v,
                    gas: !!(inM.tuck || inM.up), air: !!drive.air } : null });
            stepPulse(dt, s);
            // Ausrüstung der Sportart anlegen (kurze Verzögerung, damit sie am Loipenrand nicht hin- und herspringt)
            const wantSport = glide ? 'glider' : ride || drive ? 'alpin' : ice ? 'hockey'
                : (nordic || autoSk || shoot || (sport === 'nordic' && rangeOffer)) ? 'nordic' : 'alpin';
            if (wantSport === sport) sportT = 0;
            else if ((sportT += dt) > (wantSport === 'alpin' ? 2.5 : 0.25)) { sport = wantSport; sportT = 0; dress(sport); }
            poseSkier(t, s, dt);
            mesh.userData.setWind(ride || rest || shoot ? 0 : v / 16, t, { side: steerS * Math.min(1, v * 0.075), fwd: dyn.acc * 0.08, up: dyn.bumpV * 0.4 });       // Kleidung flattert im Fahrtwind und schwingt nach
            // Mimik: im Stand ein leichtes Lächeln, mit Tempo und auf der Kante mehr, im Sprung und beim Power Carve ein Grinsen – beim Sturz „Autsch“
            if (mesh.userData.face) {
                const hurt = crashT > 0 || tumble.active;
                mesh.userData.face(t, { ouch: hurt ? 1 : 0, smile: air || pcS > 0.3 ? 1.15 : 0.55 + 0.35 * Math.min(1, v / 11) + 0.25 * carveS });
            }
            if (race && curRun && curRun.course) recFrame(dt);
            const rpl = comp && comp.ph === 'replay' && comp.rp && !comp.rp.done;
            if (rpl) stepReplay(comp, dt, t); else { stepCamera(dt); kickCamera(dt); }
            hintT -= dt; emitT -= dt;
            if (emitT <= 0) { emitT = 0.15; emit(); }
        },
        /** Ort der Figur (die Szene richtet den Schatten darauf aus). */
        where: () => pos,
        /** Nur für Prüfungen beim Entwickeln. */
        /** nur zum Prüfen: Sturz auslösen (mindestens mit Tempo `v0`) */
        __crash: (v0 = 9) => { const u = Math.max(v, v0); crashT = 1.7; v *= 0.12; return wipe(u); },
        __throw: (v0 = 9) => { if (drive && drive.kind === 'sled') throwRider(v0, 'wall', -Math.sin(th), -Math.cos(th)); return !!wrecks.length; },
        say: (t, s) => say(t, s),
        shake: (k) => { camKick = Math.max(camKick, k); },
        /** Von der Lawine erfasst: Sturz in Laufrichtung der Front. `false`, wenn die Figur gerade nicht erreichbar ist (Lift, Flug …). */
        swept: (dx, dz, v0) => {
            if (ride || rest || glide || hill || tumble.active || (drive && drive.alt > 0.5)) return false;
            if (drive) { v = 0; camKick = 1; say('Die Lawine hat dich erwischt!', 3); return true; }
            th = Math.atan2(dx, dz); crashT = 2.6; burstDust(90); sound.thump(1); camKick = 1; wipe(v0); v *= 0.1; say('Von der Lawine erfasst!', 3); return true;
        },
        __mesh: () => mesh,
        __tumble: () => ({ active: tumble.active, dist: tumble.dist, hits: tumble.hits, y: tumble.pos.y }),
        __mesh: () => mesh,
        __comp: () => comp && { clip: comp.rp && comp.rp.clips.map(e => [e.kind, +e.t.toFixed(2), e.txt]), ri: comp.rp && comp.rp.i, ph: comp.ph, t: +comp.t.toFixed(2), n: comp.n, v: +v.toFixed(2), res: comp.res },
        __hill: () => hill && { ph: hill.ph, z: +hill.z.toFixed(2), y: +hill.y.toFixed(2), v: +v.toFixed(2), pop: hill.pop, aero: +hill.aero.toFixed(2), roll: +hill.roll.toFixed(2), fall: hill.fall },
        __put: (x, z) => { pos.x = x; pos.z = z; pos.y = surfaceAt(x, z); v = 0; if (drive) drive.base = pos.y; },      // Prüfen: samt Fahrzeug versetzen
        __state: () => ({ punch, wild: wildS, stop: stopS, stopSide, brT, deep: deepS, pc: pcS, pcGap, rough: roughS, pcB: pcBend, carve: carveS, drive: drive && { wi: drive.wi, rounds: drive.rounds, air: !!drive.air, airT: drive.airT, groomed: drive.done, name: drive.name, kind: drive.kind, carry: !!drive.carry, saved: drive.saved, alt: drive.alt, guide: drive.guide, waiting: (drive.list || []).length }, catOffer: catOffer && catOffer.kind, track: ctPts.length, wind: glide && glide.wind, sport, power, spent, autoSk, glide: glide && { alt: glide.alt }, launch: !!launchOffer, ice, sled, pulse, skating, nordic, shoot: shoot && { ax: shoot.ax, ay: shoot.ay, shots: shoot.shots, hits: shoot.hits }, range: !!rangeOffer, x: pos.x, y: pos.y, z: pos.z, th, v, air, score, crash: crashT > 0, trick: !!jump, ride: !!ride, offer: !!offer, hint: hintT > 0 ? hint : '', ahead: blockedAt(pos.x + Math.sin(th), pos.z + Math.cos(th)), forest: isForest(pos.x, pos.z) }),
        /** Abstand Kamera–Figur (für den Dunst). */
        viewDist: () => 8,
        dispose() { setCockpit(null); cockpit.dispose(); for (const w of wrecks) scene.remove(w.d.mesh); wrecks.length = 0; for (const pk of parked) scene.remove(pk.d.mesh); parked.length = 0; sound.dispose(); ac?.abort(); if (mesh) scene.remove(mesh); setMine(null); scene.remove(tow); camera.near = NEAR0; on = false; }
    };
}
