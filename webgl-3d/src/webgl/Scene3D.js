// ============================================================
// 3D-SZENE (Three.js): freie Orbit-Kamera, Sonne + Schatten,
// echte Seen (aus Wasserkacheln), Fels, Fahrzeuge, Demo-Anlage
// mit gelände-folgender Gondelbahn, animierte Details.
// ============================================================
import * as THREE from 'three';
import { createGuestSki } from './GuestSki.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildTerrainMesh, buildForest, buildRocks, buildGlacier, FOREST_MIX_TABLE, TREE_WIND, setTreeFx, FAR_LOD } from './TerrainMesh.js';
import { createSnowUniforms, matchSnowLook, makePisteMaterial, FRESH_BINS, makeIceLook } from './SnowSurface.js';
import { buildSurround } from './Surround3D.js';
import { prepareWater, buildWater } from './Water3D.js';
import { MATS, makeChalet, makeHotel, makeRestaurant, makeTicketOffice, makeLift, makeChairlift, makeChairlift2, makeChairlift6, makeChairlift8, makePlatterLift, makeMagicCarpet, makeSurfaceLift, makeAerialTram, makeAerialTramXL, makeGondola8, makeGondola4, makeMegaGondola, makeMidStation, makeVillage, makeParking, makeParkingGarage, makeSnowCannon, makeFunpark, makeSummitCross, makeBench, makeSignpost, makeTextSprite, makeFloodlight, findTopPeaks, makeSkiSchool, makeSkiRental, makeShop, makeImbiss, makeBusStop, makeSnowcatGarage, makeToilet, makeRunDressing, makeHalfpipeShell,
    makeHotelClass, HOTEL_BEDS, makeChaletClass, makeGastro, makeMedicalStation, makeHospital, makeWorkshop,
    makeReservoir, makeBigReservoir, makeKicker, makeHalfpipe, makeRaceCourse, makeApresSkiBar, makePartyTent, makeDisco, makeSkyBar, makeMegaHotel, makeSauna, makeThermalBath,
    setLevelCountry, setWindGust, bakeBuilding, setLiftLook, setLiftEnv, setLiftDay, setCarrierView } from './Buildings3D.js';
import { PEAK_NAMES } from './PeakNames.js';
import { createLod } from './Lod3D.js';
import { M0 as VMATS, makeCar, makeBus, makeSnowcat, makeSkier, makeSkiInstructor, makePisteMarker, makePisteMarkers, makeWalker, makeAlertMark, makeSadMark, makeRescueSled, makeRescueHeli, makeCargoHeli } from './Vehicles3D.js';
import { makeClouds, makeSkyDome, makeMoon, makeCloudLayer, makeLightShafts } from './Sky3D.js';
import { SunRaysPass } from './SunRays.js';
import { planVillageAccess, findPath, smoothPath } from './AccessPlanner.js';
import { createSkiRun } from './SkiRun.js';
import { createRival } from '../engine/rivalGame.js';
import { makeRivalTower, rivalSpots } from './Rival3D.js';
import { createRivalResort, planResort } from './RivalResort3D.js';
import { createTowns } from './Valley3D.js';
import { createNet } from './RoadNet3D.js';
import { planEntries, planValleyNet, RING_R } from '../engine/valleyRoads.js';
import { savePoints, valleyEntries } from '../engine/valleyLand.js';
import { makeGallery, makeIsland, setValleyDay } from './ValleyParts3D.js';
import { createValleyDecor } from './ValleyDecor3D.js';
import { makePeakMark } from './Peak3D.js';
import { RIVAL_STORY, RIVAL_SITE, TOWNS, TOWN_KINDS, townLabel } from '../constants/rival.js';
import { makeBoss, makeOffice } from './Boss3D.js';
import { createLoipen, LOIPE_W } from './Loipe3D.js';
import { createRodel, makeSled, RODEL_W } from './Rodel3D.js';
import { COURSES, STANDS, makeCompCourse, courseLayout, courseGateCount, courseBump, makeVenueDressing, makeTrackCrowd, setEventNight, FINISH as COURSE_FIN } from './RaceCourse3D.js';
import { makeBiathlonRange, BIATHLON_R } from './Biathlon3D.js';
import { makeIceRink } from './IceRink3D.js';
import { makeSkiJump, HILL } from './SkiJump3D.js';
import { makeGliderLaunch, LAUNCH_R } from './Paraglider3D.js';
import { createAirTraffic } from './AirTraffic3D.js';
import { createFireworkSound } from './FireworkSound.js';
import { createAvalancheFx, avaFront, AVA_WARN } from './Avalanche3D.js';
import { buildGuards } from './PisteGuards3D.js';
import { createAvaSearch, rescueLamps } from './AvaSearch3D.js';
import { createSledCare, createHeliCare, createHandover, dressRider } from './Rescue3D.js';
import { createNightShow } from './NightShow3D.js';
import { makeAirport } from './Airport3D.js';
import { makeRailway } from './Rail3D.js';
// ===== POSTPROCESSING =====
// Hebt die Bildqualität deutlich: weiches Glühen an hellen Kanten (Schnee,
// Sonne, Lichter), Kantenglättung und ein abschließendes Color-Grading.
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { surface, SURF } from './Surface3D.js';
import { HAZE } from './Atmo3D.js';
import { initPuffs, disposePuffs, stepPuffs, puffState, attachFx, detachFx, downwash } from './Puffs3D.js';
import { makeMist } from './Mist3D.js';
import { makeBuildSite } from './Construction3D.js';
import { makeAvaGuard, makeSkywalk, makeHeliskiBase, createHeliSki, makeSkiBridge, makeSkiTunnel, BRIDGE, TUNNEL, bridgeDip } from './Extras3D.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { COMP_DISC, COMP_TIERS, compCapFor, compForms } from '../constants/competitions.js';
import { LIFT_SEATS } from '../constants/buildMenu.js';

const _winDay = new THREE.Color(0x50626f);
// Felsrippen und Kanten im Gelände (nur Optik, SnowSurface.js `uCrag`): sanfte Mittelgebirge wenig, Dolomiten und Rockies viel
const CRAGS = { mittelgebirge: 0.12, vorland: 0.3, schweiz: 0.75, frankreich: 0.8, alpen: 0.6, italien: 1, norwegen: 0.6, rockies: 0.9, kanada: 0.65, anden: 0.7, japan: 0.25 };
// Fels-Optik je Level: Grundfarbe (RGB 0..1), Farbstreuung v, Form.
// dodeca = rundlich, ico = facettiger Granit, octa = scharfkantig/vulkanisch.
// base=Grundfarbe, v=Farbstreuung, shape=Form, size=Größenfaktor, rough=Rauheit(Textur)
const ROCK_STYLES = {
    // base   = Grundfarbe        v     = Farbstreuung (je Stein)
    // size   = Grundgröße        sizeV = Größenstreuung (0 = alle gleich, 1 = extrem)
    // shape  = bevorzugte Form   rough = Rauheit des Materials
    _default:     { base: [0.52,0.54,0.58], v: 0.05, shape: 'dodeca', size: 1.00, sizeV: 0.5, rough: 1.0 },
    // Schwarzwald: kleine, moosige Buntsandstein-Brocken, sehr einheitlich
    mittelgebirge:{ base: [0.46,0.52,0.44], v: 0.09, shape: 'dodeca', size: 0.70, sizeV: 0.35, rough: 1.0 },
    // Tirol: heller Kalk, mittelgroß, mäßig gestreut
    vorland:      { base: [0.66,0.64,0.58], v: 0.10, shape: 'dodeca', size: 0.95, sizeV: 0.6, rough: 0.9 },
    alpen:        { base: [0.70,0.68,0.64], v: 0.11, shape: 'ico',    size: 1.10, sizeV: 0.7, rough: 0.9 },
    // Wallis: große helle Granitblöcke, kühl, stark unterschiedliche Größen
    schweiz:      { base: [0.72,0.73,0.78], v: 0.10, shape: 'ico',    size: 1.45, sizeV: 1.0, rough: 0.85 },
    // Savoyen: dunklerer Schiefergneis, länglich
    frankreich:   { base: [0.54,0.55,0.62], v: 0.12, shape: 'ico',    size: 1.05, sizeV: 0.8, rough: 0.9 },
    // Dolomiten: bleicher, warmer Kalk — sehr große Türme und Trümmer
    italien:      { base: [0.86,0.80,0.70], v: 0.08, shape: 'octa',   size: 1.75, sizeV: 1.1, rough: 0.75 },
    // Fjordland: kühl blaugrauer, rundgeschliffener Gneis
    norwegen:     { base: [0.44,0.52,0.62], v: 0.10, shape: 'dodeca', size: 0.95, sizeV: 0.6, rough: 0.95 },
    // Rockies: kräftig roter Sandstein, kantig, groß
    rockies:      { base: [0.78,0.44,0.30], v: 0.15, shape: 'octa',   size: 1.40, sizeV: 0.9, rough: 1.0 },
    // British Columbia: dunkler Schiefer, flache Platten
    kanada:       { base: [0.40,0.44,0.52], v: 0.12, shape: 'ico',    size: 1.00, sizeV: 0.7, rough: 0.95 },
    // Patagonien: ockerbrauner Granit, riesige Findlinge
    anden:        { base: [0.80,0.58,0.36], v: 0.16, shape: 'octa',   size: 1.70, sizeV: 1.2, rough: 1.0 },
    // Hokkaidō: vulkanisches Gestein, dunkel aber warm, kleine scharfe Brocken
    japan:        { base: [0.40,0.35,0.34], v: 0.13, shape: 'octa',   size: 0.85, sizeV: 0.55, rough: 1.0 }
};

/**
 * Freie Orbit-Kamera. Der Drehpunkt liegt immer auf der Oberfläche und folgt
 * ihr weich; die Kamera selbst bleibt immer ÜBER der Schneedecke. Man kann
 * also weder in den Berg noch unter die Landschaft zoomen, schwenken oder fahren.
 *
 * opts.groundAt(wx, wz)  Höhe der Oberfläche an einem Weltpunkt (Karte + Umland)
 * opts.solidAt(wx, wz)   wie groundAt, zusätzlich mit allem Festen darüber (Felsblöcke)
 * opts.bound             der Drehpunkt bleibt innerhalb ±bound (Kartenrand)
 * opts.far               { x, d } – auf der Talseite (x: im Westen, sonst im Norden) darf er bis `d` hinter das Startgebiet: Berg des Rivalen
 * opts.maxRadius         so weit darf die Kamera seitlich vom Kartenmittelpunkt weg –
 *                        sie bleibt damit VOR der Bergkulisse und fliegt nicht hindurch
 */
function attachOrbit(camera, dom, target, span = 300, opts = {}) {
    const groundAt = opts.groundAt || null;
    const solidAt = opts.solidAt || groundAt;
    const bound = opts.bound ?? Infinity;
    const maxRadius = opts.maxRadius ?? Infinity;
    let az = Math.PI * 0.25, pol = Math.PI * 0.34, dist = span * 0.8;
    // 1.25 Kartenbreiten reichen für den Überblick über das ganze Gebiet; weiter
    // draußen sähe man nur noch die Karte als Raute und die Kulisse als Ringe.
    const maxDist = span * 1.25, minDist = 12;
    let eff = dist;         // tatsächlich wirksamer Abstand (an der Kulisse gekappt)
    let dragging = false, panning = false, lx = 0, ly = 0;
    const minPol = 0.1, maxPol = Math.PI * 0.485;
    const CLEAR = 1.6;      // so hoch bleibt die Kamera mindestens über der Oberfläche
    const FEEL = 2.4;       // Umkreis, in dem die Oberfläche unter der Kamera abgetastet wird
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    // Der Drehpunkt schwebt knapp über dem Boden: nah dran fast auf der Schneedecke,
    // im Überblick etwas höher (ruhigeres Bild).
    const pivotY = () => groundAt(target.x, target.z) + clamp(Math.min(dist, eff) * 0.04, 1.2, span * 0.03);
    // Höchste Stelle der Oberfläche rund um einen Punkt – die Hangseite zählt mit,
    // sonst schneidet die Nahebene am Steilhang in den Schnee.
    const floorAt = (x, z) => {
        let h = solidAt(x, z);
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            const g = solidAt(x + Math.cos(a) * FEEL, z + Math.sin(a) * FEEL);
            if (g > h) h = g;
        }
        return h;
    };
    const apply = () => {
        if (groundAt) {
            target.x = clamp(target.x, opts.far?.x ? -bound - opts.far.d : -bound, bound);
            target.z = clamp(target.z, opts.far && !opts.far.x ? -bound - opts.far.d : -bound, bound);
        }
        const sp = Math.sin(pol), cp = Math.cos(pol);
        const ux = sp * Math.sin(az), uz = sp * Math.cos(az);      // seitliche Richtung je Abstandseinheit
        eff = dist;
        if (maxRadius < Infinity) {
            const maxRadius = (opts.maxRadius ?? Infinity) + (opts.far ? Math.max(0, -bound * 0.5 - (opts.far.x ? target.x : target.z)) : 0);
            // größter Abstand e, bei dem die Kamera noch im Kreis bleibt: |Ziel + e·u| = maxRadius
            const a = ux * ux + uz * uz;
            if (a > 1e-9) {
                const b = target.x * ux + target.z * uz;
                const c = target.x * target.x + target.z * target.z - maxRadius * maxRadius;
                const e = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a;
                if (e < eff) eff = Math.max(minDist, e);
            }
        }
        camera.position.set(target.x + eff * ux, target.y + eff * cp, target.z + eff * uz);
        if (groundAt) {
            // Bei der Schneedecke ist Schluss: die Kamera gleitet über die Oberfläche.
            const floor = floorAt(camera.position.x, camera.position.z) + CLEAR;
            if (camera.position.y < floor) camera.position.y = floor;
        }
        camera.lookAt(target);
    };
    if (groundAt) target.y = pivotY();
    // ===== EINGABE =====
    //   Maus   – links ziehen: drehen/kippen · rechts oder Shift: verschieben · Rad: zoomen
    //   Finger – ein Finger: Karte verschieben (sie hängt am Finger)
    //            zwei Finger: spreizen = zoomen, verdrehen = drehen,
    //                         gemeinsam hoch/runter = kippen (wie in einer Karten-App)
    // Alle Lauscher hängen an einem Signal und verschwinden mit dispose() wieder.
    const ac = new AbortController();
    // Abgeschaltet (der Spieler fährt selbst Ski) bewegt keine Eingabe die Kamera; nur die
    // Sperren gegen Browser-Gesten und das Kontextmenü bleiben wirksam.
    let enabled = true;
    const ALWAYS = ['contextmenu', 'gesturestart', 'gesturechange'];
    const on = (el, type, fn, o = {}) => el.addEventListener(type, (e) => {
        if (!enabled && !ALWAYS.includes(type)) { if (type === 'wheel') e.preventDefault(); return; }
        fn(e);
    }, { ...o, signal: ac.signal });
    dom.style.touchAction = 'none';                  // der Browser soll hier nicht selbst zoomen oder scrollen
    // Zoomen geht immer vom wirksamen Abstand aus – sonst müsste man an der Kulisse erst „leer" zurückdrehen.
    const zoomBy = (f) => { dist = clamp(Math.min(dist, eff) * f, minDist, maxDist); };
    // seitlich (rechts +) und in die Tiefe (zur Kamera hin +) verschieben
    const panBy = (side, back) => {
        const fx = Math.sin(az), fz = Math.cos(az);
        target.x += fz * side + fx * back;
        target.z += -fx * side + fz * back;
    };
    const fingers = new Map();                       // pointerId -> {x, y}
    let pinch = null;                                // Zustand der Zwei-Finger-Geste
    const twoFingers = () => {
        const [p, q] = [...fingers.values()];
        return { d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x), mx: (p.x + q.x) / 2, my: (p.y + q.y) / 2 };
    };
    const startPinch = () => { pinch = fingers.size === 2 ? { ...twoFingers(), mode: null, accD: 0, accA: 0, accX: 0, accY: 0 } : null; };
    // ----- Die Karte hängt am Finger -----
    // Der beim Aufsetzen berührte Bodenpunkt bleibt unter dem Finger: dazu wird der
    // Sehstrahl vor und nach der Bewegung mit der waagerechten Ebene in Höhe dieses
    // Punkts geschnitten und der Drehpunkt um die Differenz verschoben. Das stimmt
    // auch bei flachem Blick, wo ein Bildpunkt vorn wenig und hinten viel Strecke ist.
    const _ray = new THREE.Vector3();
    /** Sehstrahl durch einen Bildpunkt: Ursprung o und Richtung d (Länge 1). */
    const rayThrough = (cx, cy) => {
        const r = dom.getBoundingClientRect();
        camera.updateMatrixWorld();
        _ray.set(((cx - r.left) / Math.max(1, r.width)) * 2 - 1, -((cy - r.top) / Math.max(1, r.height)) * 2 + 1, 0.5).unproject(camera);
        const ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
        let dx = _ray.x - ox, dy = _ray.y - oy, dz = _ray.z - oz;
        const l = Math.hypot(dx, dy, dz) || 1;
        dx /= l; dy /= l; dz /= l;
        return { ox, oy, oz, dx, dy, dz };
    };
    const groundUnder = (cx, cy, planeY) => {
        const q = rayThrough(cx, cy);
        if (q.dy > -0.06 * Math.hypot(q.dx, q.dz)) return null;    // Strahl läuft (fast) waagerecht oder in den Himmel
        const t = (planeY - q.oy) / q.dy;
        return t > 0 ? { x: q.ox + q.dx * t, z: q.oz + q.dz * t } : null;
    };
    /** Höhe des Bodens unter einem Bildpunkt: der Strahl wandert über das Gelände bis zum Auftreffen. */
    const grabHeight = (cx, cy) => {
        if (!groundAt) return target.y;
        const q = rayThrough(cx, cy);
        const over = (t) => (q.oy + q.dy * t) - groundAt(q.ox + q.dx * t, q.oz + q.dz * t);
        const far = span * 3.2;
        let ta = 0, tb = -1;
        for (let t = 0.8, s = 0.8; t < far; s = 0.8 + t * 0.012, t += s) {      // in der Ferne größere Schritte
            if (over(t) <= 0) { tb = t; break; }
            ta = t;
        }
        if (tb < 0) return target.y;                 // Himmel oder jenseits des Umlands: Höhe des Drehpunkts
        for (let i = 0; i < 10; i++) { const tm = (ta + tb) * 0.5; if (over(tm) > 0) ta = tm; else tb = tm; }
        return q.oy + q.dy * (ta + tb) * 0.5;
    };
    let grabY = 0;                                   // Höhe der Ebene, an der gerade gezogen wird
    // Ersatz, wenn der Strahl den Boden nicht trifft: Weltstrecke je Bildpunkt am Drehpunkt
    const pxWorld = () => 2 * Math.tan(camera.fov * Math.PI / 360) * Math.min(dist, eff) / Math.max(1, dom.clientHeight);
    const dragMap = (x0, y0, x1, y1) => {
        const a = groundUnder(x0, y0, grabY), b = groundUnder(x1, y1, grabY);
        if (a && b) {
            let mx = a.x - b.x, mz = a.z - b.z;
            const m = Math.hypot(mx, mz), cap = Math.min(dist, eff) * 0.4;     // kein Sprung, falls der Finger den Horizont streift
            if (m > cap) { mx *= cap / m; mz *= cap / m; }
            target.x += mx; target.z += mz;
        } else {
            const k = pxWorld();
            panBy(-(x1 - x0) * k, -(y1 - y0) * k / Math.max(0.3, Math.cos(pol)));
        }
    };
    on(dom, 'pointerdown', (e) => {
        if (e.pointerType === 'mouse') {
            if (e.button === 2 || e.shiftKey) panning = true; else dragging = true;
            lx = e.clientX; ly = e.clientY;
            return;
        }
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { dom.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
        startPinch();
        // Bodenhöhe unter dem Finger bzw. unter der Mitte beider Finger merken
        if (fingers.size === 1) grabY = grabHeight(e.clientX, e.clientY);
        else if (pinch) grabY = grabHeight(pinch.mx, pinch.my);
    });
    on(window, 'pointermove', (e) => {
        if (e.pointerType === 'mouse') {
            const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
            if (dragging) { az -= dx * 0.006; pol = clamp(pol - dy * 0.006, minPol, maxPol); apply(); }
            else if (panning) { panBy(-dx * dist * 0.0016, dy * dist * 0.0016); apply(); }
            return;
        }
        const f = fingers.get(e.pointerId);
        if (!f) return;
        const px = f.x, py = f.y;
        f.x = e.clientX; f.y = e.clientY;
        if (fingers.size === 1) {
            dragMap(px, py, f.x, f.y);
            apply();
        } else if (fingers.size === 2 && pinch) {
            const g = twoFingers();
            let dA = g.a - pinch.a;
            if (dA > Math.PI) dA -= 2 * Math.PI; else if (dA < -Math.PI) dA += 2 * Math.PI;
            const dD = g.d - pinch.d, dX = g.mx - pinch.mx, dY = g.my - pinch.my;
            if (!pinch.mode) {
                // Erst nach ein paar Bildpunkten entscheiden, was gemeint ist – sonst kippt
                // die Kamera bei jedem Zoomen ein Stück mit.
                pinch.accD += dD; pinch.accA += dA; pinch.accX += dX; pinch.accY += dY;
                const zoomish = Math.abs(pinch.accD), turnish = Math.abs(pinch.accA) * g.d * 0.5;
                const slideish = Math.abs(pinch.accX), tiltish = Math.abs(pinch.accY);
                if (Math.max(zoomish, turnish, slideish, tiltish) > 10) {
                    // Beide Finger gemeinsam hoch/runter = kippen; alles andere zoomt, dreht und schiebt.
                    pinch.mode = (tiltish > zoomish * 1.4 && tiltish > turnish * 1.4 && tiltish > slideish * 1.4) ? 'tilt' : 'zoom';
                }
            } else if (pinch.mode === 'zoom') {
                if (g.d > 1 && pinch.d > 1) zoomBy(pinch.d / g.d);
                az += dA;
                apply();
                dragMap(pinch.mx, pinch.my, g.mx, g.my);   // die Karte wandert mit der Fingermitte
                apply();
            } else {
                pol = clamp(pol - dY * 0.006, minPol, maxPol);
                apply();
            }
            pinch.d = g.d; pinch.a = g.a; pinch.mx = g.mx; pinch.my = g.my;
        }
    });
    const release = (e) => {
        if (e.pointerType === 'mouse') { dragging = false; panning = false; return; }
        fingers.delete(e.pointerId);
        startPinch();
        // Ein Finger bleibt liegen: er zieht ab jetzt an dem Punkt weiter, den er gerade berührt
        if (fingers.size === 1) { const [f] = [...fingers.values()]; grabY = grabHeight(f.x, f.y); }
    };
    on(window, 'pointerup', release);
    on(window, 'pointercancel', release);
    on(dom, 'wheel', (e) => { e.preventDefault(); zoomBy(1 + e.deltaY * 0.0011); apply(); }, { passive: false });
    on(dom, 'contextmenu', (e) => e.preventDefault());
    // iOS-Safari kennt zusätzlich eigene Gesten-Ereignisse, die sonst die ganze Seite zoomen
    on(dom, 'gesturestart', (e) => e.preventDefault());
    on(dom, 'gesturechange', (e) => e.preventDefault());
    // Tastatur: Q/E drehen, WASD / Pfeile verschieben (gehalten = gleitend),
    // +/− zoomen. In Eingabefeldern bleibt die Tastatur unangetastet.
    const keys = new Set();
    const inInput = (e) => /input|textarea|select/i.test(e.target?.tagName || '') || e.target?.isContentEditable;
    on(window, 'keydown', (e) => {
        if (inInput(e)) return;
        const k = e.key.toLowerCase();
        if (k==='q'){az-=Math.PI/8;apply();} else if(k==='e'){az+=Math.PI/8;apply();}
        else if (k==='+'||k==='='){ zoomBy(0.85); apply(); }
        else if (k==='-'||k==='_'){ zoomBy(1.18); apply(); }
        else if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) { keys.add(k); e.preventDefault(); }
    });
    on(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()));
    on(window, 'blur', () => { keys.clear(); fingers.clear(); pinch = null; dragging = false; panning = false; });
    const keyStep = () => {
        if (!keys.size) return;
        const fwd=new THREE.Vector3(Math.sin(az),0,Math.cos(az));
        const right=new THREE.Vector3(fwd.z,0,-fwd.x);
        const v = dist * 0.018;
        if (keys.has('w')||keys.has('arrowup'))    target.addScaledVector(fwd, -v);
        if (keys.has('s')||keys.has('arrowdown'))  target.addScaledVector(fwd,  v);
        if (keys.has('a')||keys.has('arrowleft'))  target.addScaledVector(right,-v);
        if (keys.has('d')||keys.has('arrowright')) target.addScaledVector(right, v);
        apply();
    };
    apply();
    // Weicher Kameraflug zu einem Punkt: Ziel und Abstand werden über
    // mehrere Frames herangezogen, statt hart umzuspringen.
    let glide = null;
    const step = () => {
        if (!enabled) return;
        keyStep();
        if (glide) {
            glide.t = Math.min(1, glide.t + 0.045);
            const e = glide.t * glide.t * (3 - 2 * glide.t);
            if (groundAt) {
                // nur seitlich fliegen – die Höhe kommt von der Oberfläche (siehe unten)
                target.x = glide.from.x + (glide.to.x - glide.from.x) * e;
                target.z = glide.from.z + (glide.to.z - glide.from.z) * e;
            } else {
                target.lerpVectors(glide.from, glide.to, e);
            }
            dist = glide.d0 + (glide.d1 - glide.d0) * e;
            apply();
            if (glide.t >= 1) glide = null;
        }
        // Drehpunkt weich auf der Oberfläche nachführen (kein Hüpfen beim Schwenken)
        if (groundAt) {
            const d = pivotY() - target.y;
            if (Math.abs(d) > 0.002) { target.y += d * 0.16; apply(); }
        }
    };
    return {
        setDist: (d)=>{ dist=d; if (groundAt) target.y = pivotY(); apply(); },
        /** Alle Lauscher entfernen (beim Verlassen des Levels). */
        dispose: () => ac.abort(),
        /** Kamerasteuerung aus- und wieder einschalten (Selbst fahren). */
        setEnabled: (v) => { enabled = !!v; keys.clear(); fingers.clear(); pinch = null; dragging = false; panning = false; glide = null; if (enabled) apply(); },
        /** Abstand Kamera–Drehpunkt, wie er gerade wirklich gilt (für den Dunst). */
        viewDist: () => Math.min(dist, eff),
        // Zustand lesen/setzen – für Prüfungen und spätere Kamerafahrten
        getState: () => ({ az, pol, dist, eff, x: target.x, y: target.y, z: target.z }),
        setState: (s = {}) => {
            if (Number.isFinite(s.az)) az = s.az;
            if (Number.isFinite(s.pol)) pol = clamp(s.pol, minPol, maxPol);
            if (Number.isFinite(s.dist)) dist = clamp(s.dist, minDist, maxDist);
            if (Number.isFinite(s.x)) target.x = s.x;
            if (Number.isFinite(s.z)) target.z = s.z;
            if (groundAt) target.y = pivotY();
            apply();
        },
        step,
        flyTo: (pt, wantDist) => {
            glide = { from: target.clone(), to: pt.clone(), t: 0,
                      d0: dist, d1: wantDist ?? Math.min(dist, span * 0.16) };
        }
    };
}

// Flood-Fill: Seen als Kachel-Listen + mittlere Höhe
function findLakes(landcover, heightmap, gridSize) {
    const seen = new Uint8Array(gridSize*gridSize);
    const lakes = []; const stack = [];
    for (let s=0;s<landcover.length;s++){
        if (landcover[s]!==2||seen[s]) continue;
        let sumZ=0,n=0; const tiles=[]; stack.length=0; stack.push(s); seen[s]=1;
        while(stack.length){
            const idx=stack.pop(); tiles.push(idx); sumZ+=heightmap[idx]; n++;
            for(const j of [idx-1,idx+1,idx-gridSize,idx+gridSize]){
                if(j<0||j>=landcover.length||seen[j])continue;
                if(landcover[j]!==2)continue; seen[j]=1; stack.push(j);
            }
        }
        if (n>=6) lakes.push({ tiles, z: sumZ/n, n });
    }
    return lakes;
}

export function createScene3D(canvas, world, gridSize, theme = {}, level = {}, opts = {}) {
    // Ein Gebiet beginnt LEER: keine Bahn, keine Piste – beides baut der Spieler selbst. Nur Spielstände aus der
    // Zeit davor (ohne `st` im Stand) bekommen die frühere Startanlage wieder, sonst fehlte ihnen ihr Hauptlift.
    const START_EMPTY = !opts.legacyStart;
    // Handy oder kleines Tablet? Dort startet die Bildqualität eine Stufe tiefer (siehe „BILDQUALITÄT").
    const smallTouch = (!!window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0)
        && Math.min(window.screen?.width || 9999, window.screen?.height || 9999) < 900;
    // Die Kantenglättung des Bildpuffers bringt auf dem Handy nichts (geglättet wird in der
    // Bildaufbereitung), kostet dort aber spürbar Speicher und Zeit.
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !smallTouch });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Heller belichtet: die Grafik soll freundlich und klar wirken, nicht
    // düster. Kontrast und Tiefe kommen aus dem Grading, nicht aus Dunkelheit.
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Reflexionskarte für Verglasung; wird unten befüllt.
    let glassEnv = null;
    let applyGlassEnv = () => {};
    const scene = new THREE.Scene();
    setLiftLook(level?.id);          // Bahn-Design des Gebiets (Metall, Mastform, Stationsdach)
    // ===== UMGEBUNGSSPIEGELUNG =====
    // Ohne eine Umgebung bleibt jedes metallische Material schwarz — Metall
    // hat keine eigene Farbe, es spiegelt nur. Hier wird deshalb eine
    // einfache Himmels-/Bodenumgebung erzeugt (Himmelsblau oben, Schneeweiß
    // unten, Sonnenfleck) und als scene.environment gesetzt. Damit spiegeln
    // Liftstützen, Seile, Kabinen und Fahrzeuge plausibel.
    function buildEnvironment(topCol, botCol) {
        const cv = document.createElement('canvas');
        cv.width = 256; cv.height = 128;
        const x = cv.getContext('2d');
        const g = x.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0.00, '#' + topCol.getHexString());
        g.addColorStop(0.48, '#' + botCol.getHexString());
        g.addColorStop(0.52, '#e9eff6');      // Horizont
        g.addColorStop(1.00, '#f4f8fc');      // Schneeboden
        x.fillStyle = g; x.fillRect(0, 0, 256, 128);
        // Sonnenfleck: sorgt für ein bewegtes Glanzlicht auf Metall
        const sg = x.createRadialGradient(72, 34, 2, 72, 34, 30);
        sg.addColorStop(0, 'rgba(255,252,240,1)');
        sg.addColorStop(1, 'rgba(255,252,240,0)');
        x.fillStyle = sg; x.beginPath(); x.arc(72, 34, 30, 0, Math.PI * 2); x.fill();
        const tex = new THREE.CanvasTexture(cv);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    const topC = new THREE.Color(...(theme.skyTop||[80,136,205]).map(c=>c/255));
    const botC = new THREE.Color(...(theme.skyBottom||[178,208,238]).map(c=>c/255));
    scene.background = botC.clone().lerp(topC, 0.45);
    try {
        // WICHTIG: NICHT scene.environment setzen! Das wirkt in three r160 auf
        // JEDES MeshStandardMaterial — Gelände, Schnee, Bäume, Häuser — und
        // überstrahlt die ganze Szene. Die Reflexionskarte wird deshalb
        // GEZIELT nur den metallischen Materialien zugewiesen.
        //
        // Die Equirect-Textur wird DIREKT als envMap gesetzt. Der Umweg über
        // den PMREMGenerator ist nicht nötig und war eine Fehlerquelle: schlägt
        // er fehl, landet alles im catch und Metall bleibt stumpf.
        const envTex = buildEnvironment(topC, botC);
        setLiftEnv(envTex);          // Bahnen: Stützen, Stationen, Kabinenlack, Seile spiegeln (Materialien des Gebiets-Designs)
        // Bewusst zurückhaltend: die Spiegelung soll Metall und Glas als
        // Material kenntlich machen, nicht die Szene überstrahlen.
        const shiny = [
            [MATS.metal,      0.60],   // Liftstützen, Seile, Klemmen, Geländer
            [VMATS.metalDark, 0.40],   // Raupen, Skidoo, Helikopter
            [MATS.glass,      0.35],   // Kabinenverglasung
            [MATS.cabinR,     0.55],   // Kabinenlack rot
            [MATS.cabinB,     0.55]    // Kabinenlack blau
        ];
        let applied = 0;
        for (const [mat, inten] of shiny) {
            if (!mat) continue;
            mat.envMap = envTex;
            mat.envMapIntensity = inten;
            mat.needsUpdate = true;
            applied++;
        }
        if (!applied) console.warn('[Scene3D] Keine Metallmaterialien gefunden — keine Spiegelung.');

        // ===== SPIEGELNDE SCHEIBEN AN ALLEN ANLAGEN =====
        // Kabinen, Pendelbahn und Stationshallen erzeugen ihre Verglasung mit
        // EIGENEN Materialinstanzen — die gemeinsame MATS.glass erreicht sie
        // nicht. Jedes neu in die Szene gehängte Objekt wird deshalb einmal
        // durchsucht und alles Glasartige nachgerüstet.
        glassEnv = envTex;
        applyGlassEnv = (root) => {
            if (!glassEnv || !root) return;
            root.traverse(o => {
                const m = o.material;
                if (!m || Array.isArray(m) || m.envMap) return;
                // Glas erkennt man an Transparenz bei geringer Rauheit
                const looksGlass = m.transparent && m.roughness != null && m.roughness < 0.30;
                if (!looksGlass) return;
                m.envMap = glassEnv;
                m.envMapIntensity = 0.35;
                m.metalness = Math.max(m.metalness ?? 0, 0.18);
                m.needsUpdate = true;
            });
        };
    } catch (e) {
        // Nicht verschlucken: ohne Hinweis sucht man den fehlenden Glanz ewig.
        console.warn('[Scene3D] Umgebungsspiegelung konnte nicht aufgebaut werden:', e);
    }
    // Nebel greift erst weiter draußen und läuft sanfter aus — sonst
    // verschluckt er die neue Bergkulisse am Horizont.
    scene.fog = new THREE.Fog(scene.background.clone(), 95, 560);

    const hScale = 0.09, tile = 1;
    const worldSpan = (gridSize-1)*tile;
    const half = worldSpan/2;
    // Startgebiet: der Teil des Spielfelds, der dem Betrieb von Anfang an gehört und nach dem sich Ort, Zufahrt und
    // Gipfel richten. Dahinter liegt ein Ring kaufbares Land (siehe „GRUNDSTÜCKE“). IN0…IN1 sind seine Kanten.
    const IN0 = world.inner ? world.inner.off : 0, INS = world.inner ? world.inner.size : gridSize, IN1 = IN0 + INS - 1;
    const heightmap = world.heightmap;
    // Stellgrößen der Schneedecke – Spielfeld und Umland teilen sie sich (SnowSurface.js)
    const snowU = createSnowUniforms();
    // ===== UMLAND =====
    // world.outer ist das ganze erzeugte Gebiet (dieselbe Landschaft, über das Spielfeld hinaus);
    // das Spielfeld liegt darin bei [OFF, OFF + gridSize). Ohne Umland (ältere Aufrufer) ist das
    // Spielfeld selbst das „äußere" Gebiet.
    const outer = world.outer || { heightmap: world.heightmap, landcover: world.landcover, gridSize, offset: 0 };
    const OG = outer.gridSize, OFF = outer.offset;
    const hasOuter = outer.heightmap !== world.heightmap;
    const outerWorld = { heightmap: outer.heightmap, landcover: outer.landcover };
    /** Spielfeld (oder einen Ausschnitt davon) ins äußere Gebiet zurückschreiben. */
    const syncOuter = (x0 = 0, y0 = 0, x1 = gridSize - 1, y1 = gridSize - 1) => {
        if (!hasOuter) return;
        x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
        x1 = Math.min(gridSize - 1, Math.ceil(x1)); y1 = Math.min(gridSize - 1, Math.ceil(y1));
        for (let y = y0; y <= y1; y++) {
            const a = y * gridSize, b = (y + OFF) * OG + OFF;
            for (let x = x0; x <= x1; x++) { outer.heightmap[b + x] = heightmap[a + x]; outer.landcover[b + x] = world.landcover[a + x]; }
        }
    };
    // Seebecken und Bachbetten eingraben – als Erstes, bevor irgendetwas die Höhen liest, und im
    // GANZEN Gebiet: Bäche und Seen laufen über den Kartenrand hinaus weiter.
    const waterInfo = prepareWater(outerWorld, OG, { hScale, lakeId: outer.lakeId });
    if (hasOuter) {
        const depth = new Float32Array(gridSize * gridSize);
        for (let y = 0; y < gridSize; y++) {
            const a = y * gridSize, b = (y + OFF) * OG + OFF;
            for (let x = 0; x < gridSize; x++) { heightmap[a + x] = outer.heightmap[b + x]; depth[a + x] = outerWorld.waterDepth[b + x]; }
        }
        world.waterDepth = depth;
    } else world.waterDepth = outerWorld.waterDepth;
    // Bodenfreiheit für alle Figuren: die Sohle liegt knapp ÜBER dem Gelände.
    // Ohne diesen Abstand versinken Gäste je nach Hangneigung im Schnee.
    const GROUND_CLEAR = 0.1;
    // ===== SCHNEE-ZUSTAND (früh deklariert!) =====
    // Diese Werte werden schon im ersten Frame von hasSnowAt() gelesen — sie
    // müssen daher VOR animate() initialisiert sein, sonst gibt es einen
    // "Cannot access before initialization"-Fehler (temporal dead zone).
    const SNOW_BASE = new Float32Array(gridSize * gridSize);   // Kunstschnee 0..1
    const cannons = [];                                        // gebaute Schneekanonen
    const CANNON_ARC = Math.PI / 1.7;                          // Öffnungswinkel des Strahls
    let _maxH = 1;                                             // höchster Punkt der Karte
    for (let i = 0; i < heightmap.length; i++) if (heightmap[i] > _maxH) _maxH = heightmap[i];
    // Normal-Schneegrenze des Levels (Anteil der Gipfelhöhe). Hochalpine Level
    // sind fast durchgehend weiß, Mittelgebirge deutlich empfindlicher.
    // `baseAltitude` steht im terrain-Block des Levels — der frühere Zugriff
    // auf level.baseAltitude lief immer ins Leere und alle Level bekamen
    // denselben Wert.
    const baseAlt = level?.terrain?.baseAltitude ?? level?.baseAltitude ?? 1200;
    // Landesflaggen aller Gebäude richten sich nach dem Level-Land.
    setLevelCountry(level?.country);
    const levelWarm = Math.max(0, Math.min(1, (1600 - baseAlt) / 900));
    // Deutlich TIEFER angesetzt als zuvor: bei normalem Winterwetter soll der
    // Schnee bis ins Tal liegen. Aper wird es erst in den warmen Phasen.
    const SNOWLINE_NORM = 0.03 + levelWarm * 0.14;
    // Wetterphasen: Gewicht (Häufigkeit), Schneefallstärke, Schneegrenze
    // als Faktor auf die Normalgrenze. 0 = alles weiß bis ins Tal.
    const WEATHER_PHASES = [
        // WENN ES SCHNEIT, LIEGT AUCH IM TAL SCHNEE. Beide Schneefall-Phasen
        // drücken die Grenze auf 0 — apere Wiesen gibt es nur in den warmen
        // Phasen, und dort taut es von unten herauf.
        { key: 'heavy', w: 5, snowfall: 1.00, line: 0.00, icon: '🌨️', name: 'Starker Schneefall' },
        { key: 'snow',  w: 6, snowfall: 0.62, line: 0.00, icon: '❄️', name: 'Schneefall' },
        { key: 'light', w: 4, snowfall: 0.30, line: 0.40, icon: '🌥️', name: 'Leichter Schneefall' },
        { key: 'clear', w: 4, snowfall: 0.05, line: 0.85, icon: '🌤️', name: 'Klar & kalt' },
        { key: 'mild',  w: 2, snowfall: 0.00, line: 1.50, icon: '☀️', name: 'Mild' },
        { key: 'warm',  w: 1, snowfall: 0.00, line: 2.30, icon: '🔥', name: 'Föhn — sehr warm' }
    ];
    const weather = {
        phase: WEATHER_PHASES[1],
        next: WEATHER_PHASES[3],        // Vorhersage: was als Nächstes kommt
        snowLine: 0,                    // Saisonstart: frisch geschneit, alles weiß
        target: 0,
        snowfall: 0.62,
        targetFall: 0.62,
        treeLoad: 0.65,                 // Startwetter ist Schneefall -> Kronen tragen schon
        timer: 55                       // Sekunden bis zum nächsten Wetterwechsel
    };
    const STORM = 0.8;                       // ab diesem Schneefall bleibt alles am Boden, was fliegt (gewöhnlicher Schneefall liegt darunter)
    let _snowLine = _maxH * SNOWLINE_NORM;   // Schneegrenze in Höheneinheiten
    let _lastPaintedLine = -1;               // zuletzt gemalter Stand
    // Zentrale Bebaubarkeits-Prüfung: kein Wasser(2)/Fels(3), nicht felsig-steil.
    const slopeRawAt = (gx, gy) => {
        const x = Math.max(1, Math.min(gridSize - 2, Math.round(gx))), y = Math.max(1, Math.min(gridSize - 2, Math.round(gy)));
        const i = y * gridSize + x, z = heightmap[i];
        return Math.max(Math.abs(z - heightmap[i - 1]), Math.abs(z - heightmap[i + 1]), Math.abs(z - heightmap[i - gridSize]), Math.abs(z - heightmap[i + gridSize]));
    };
    const tileBuildable = (gx, gy) => {
        const x = Math.max(0, Math.min(gridSize - 1, Math.round(gx))), y = Math.max(0, Math.min(gridSize - 1, Math.round(gy)));
        const lc = world.landcover[y * gridSize + x];
        return lc !== 2 && lc !== 3 && slopeRawAt(gx, gy) < 8;
    };
    // Nächstgelegene bebaubare Kachel (Spirale) — für Stationen/Gebäude auf Fels/Wasser.
    const snapToBuildable = (gx, gy) => {
        if (tileBuildable(gx, gy)) return { gx, gy };
        for (let r = 1; r <= 14; r++) {
            for (let a = 0; a < 12; a++) {
                const nx = gx + Math.cos(a / 12 * Math.PI * 2) * r * 1.5, ny = gy + Math.sin(a / 12 * Math.PI * 2) * r * 1.5;
                if (nx > 2 && ny > 2 && nx < gridSize - 2 && ny < gridSize - 2 && tileBuildable(nx, ny)) return { gx: nx, gy: ny };
            }
        }
        return { gx, gy };
    };
    const yAt = (gx, gy) => {
        const x=Math.max(0,Math.min(gridSize-1,Math.round(gx)));
        const y=Math.max(0,Math.min(gridSize-1,Math.round(gy)));
        return (heightmap[y*gridSize+x]||0)*hScale;
    };
    const worldPos = (gx, gy) => new THREE.Vector3(gx*tile-half, yAt(gx,gy), gy*tile-half);
    // bilineare Höhe — glatt zwischen Kacheln (kein Hoppeln)
    const yAtSmooth = (gx, gy) => {
        const x0 = Math.max(0, Math.min(gridSize-2, Math.floor(gx)));
        const y0 = Math.max(0, Math.min(gridSize-2, Math.floor(gy)));
        const tx = Math.max(0, Math.min(1, gx - x0)), ty = Math.max(0, Math.min(1, gy - y0));
        const h00 = heightmap[y0*gridSize+x0], h10 = heightmap[y0*gridSize+x0+1];
        const h01 = heightmap[(y0+1)*gridSize+x0], h11 = heightmap[(y0+1)*gridSize+x0+1];
        return (h00*(1-tx)*(1-ty) + h10*tx*(1-ty) + h01*(1-tx)*ty + h11*tx*ty) * hScale;
    };
    const worldPosSmooth = (gx, gy) => new THREE.Vector3(gx*tile-half, yAtSmooth(gx,gy), gy*tile-half);
    // ===== HILFSOBJEKTE FÜR DEN BILDTAKT =====
    // Je Gast und Bild neue Vektoren, Quaternionen und Matrizen anzulegen, ergab rund 20 MB Abfall pro Sekunde – die
    // Speicherbereinigung lief alle 1,4 s und brachte auf Handy und Tablet Ruckler. Im Bildtakt deshalb diese
    // wiederverwendeten Objekte: `wpTmp` liefert einen Weltpunkt aus einem Ring von 16 (nur kurz verwenden, NIE
    // speichern).
    const _wpR = Array.from({ length: 16 }, () => new THREE.Vector3()); let _wpI = 0;
    const wpTmp = (gx, gy) => { _wpI = (_wpI + 1) & 15; return _wpR[_wpI].set(gx*tile-half, yAtSmooth(gx,gy), gy*tile-half); };
    const _tv = new THREE.Vector3();

    // ===== STRASSEN-NETZ: Autos fahren NUR auf Straßen (Kachel-Graph + Pfadsuche) =====
    const roadTiles = new Set();                       // Set von "gx,gy"
    const roadKey = (gx, gy) => Math.round(gx) + ',' + Math.round(gy);
    const isRoad = (gx, gy) => roadTiles.has(roadKey(gx, gy));
    // ROAD_GRID war das alte, gröbere Snap-Raster. Seit der Umstellung auf
    // echte Kachelparzellen ist die Einheit 1 Kachel — der Wert bleibt nur
    // für ein paar Abstandsrechnungen erhalten.
    const ROAD_GRID = 4;
    /**
     * Ausrichtung eines Bauwerks aufs Raster.
     *
     * Auf einer quadratischen Parzelle darf ein Gebäude nur in 90°-Schritten
     * stehen. Vorher bekamen die Startgebäude beliebige Winkel aus
     * `Math.atan2(...)` — ein Haus stand dann z.B. 37° schräg auf seinem
     * achsenparallelen Grundstück und ragte über die Ecken hinaus. Genau das
     * ließ die Anfangsbebauung unordentlich wirken.
     */
    const snapYaw = (rot) => Math.round(rot / (Math.PI / 2)) * (Math.PI / 2);
    // Ganze Kacheln: das gröbere 4er-Raster verschob Straßenknoten um bis zu
    // zwei Kacheln gegen die Parzelle, an die sie anschließen sollten.
    const snapRoad = (v) => Math.round(v);
    // Auto-Route über das Straßennetz (wird bei jedem Straßenbau neu berechnet)
    let carArrivalPath = null, carEntryKey = null, carParkKey = null;
    const nearestRoadTile = (gx, gy) => {              // nächste befahrbare Kachel
        let best = null, bd = 1e9;
        for (const k of roadTiles) { const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - gx, y - gy); if (d < bd) { bd = d; best = k; } }
        return best;
    };
    // BFS auf dem Straßen-Kachelnetz: Pfad von Start zu Ziel (Liste {gx,gy})
    const bfsRoad = (sk, gk) => {
        if (!sk || !gk || !roadTiles.has(sk) || !roadTiles.has(gk)) return null;
        const prev = new Map(); prev.set(sk, null); const q = [sk];
        while (q.length) {
            const cur = q.shift(); if (cur === gk) break;
            const c = cur.indexOf(','); const cx = +cur.slice(0, c), cy = +cur.slice(c + 1);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nk = roadKey(cx + dx, cy + dy);
                if (roadTiles.has(nk) && !prev.has(nk)) { prev.set(nk, cur); q.push(nk); }
            }
        }
        if (!prev.has(gk)) return null;
        const path = []; let c = gk;
        while (c) { const i = c.indexOf(','); path.push({ gx: +c.slice(0, i), gy: +c.slice(i + 1) }); c = prev.get(c); }
        path.reverse();                                 // Start -> Ziel
        // ausdünnen, dann per Catmull-Rom glätten (keine eckigen Kachelpfade)
        const thin = [path[0]];
        for (let i = 3; i < path.length - 1; i += 3) thin.push(path[i]);
        thin.push(path[path.length - 1]);
        if (thin.length < 3) return thin;
        const curve = new THREE.CatmullRomCurve3(thin.map(p => new THREE.Vector3(p.gx, 0, p.gy)));
        const N = Math.max(10, thin.length * 4);
        return curve.getPoints(N).map(vv => ({ gx: vv.x, gy: vv.z }));
    };
    // Parkplätze (Ziele für Autos) + zugehörige Netz-Route
    const parkingLots = [];      // {gx,gy,padY,spots:[{x,z}],cap,occ,ticketPos,roadPath}
    // Aktuelle Auswahl im Infofeld. MUSS früh deklariert sein: animate() liest
    // sie und läuft schon während des Aufbaus — bei einem langen ersten Frame
    // (dt >= 1s) würde die Bindung sonst noch nicht existieren.
    let selectedSel = null;
    let mainTicketPos = null;
    // Anklickbare Objekte fürs Infofeld (Gebäude, Parkplätze ...)
    const selectables = [];      // {type,name,x,z,r,cost,lot?}
    let onSelect = null;
    const addSelectable = (e) => { selectables.push(e); };
    // ALLE Gebäude (initiale wie gebaute) — ein System: abreißbar, zählen in der Sim
    const placedBuildings = [];  // {mesh,cost,rec:{x,z,r},type}
    // Startgebäude, deren Untergrund noch eingeebnet werden muss (siehe place()).
    const pendingFlatten = [];
    const buildingPads = [];     // Standplatten der Gebäude — färben mit dem Boden mit
    // ===== EINFAHRTEN AM KARTENRAND =====
    // Jede Ortszufahrt meldet hier ihre Randkachel an. Ein Parkplatz wird an
    // die Einfahrt angebunden, die ihm zugeordnet ist — nicht an irgendeine.
    const roadEntries = [];         // [{ key, gx, gy }]
    /**
     * Für jeden Parkplatz die Route zur nächsten Einfahrt neu berechnen.
     *
     * Sie darf NICHT die beim Bau geplante Zufahrt überschreiben: die ist
     * bewusst um Hindernisse herumgeführt, während eine reine Kachelsuche
     * gern quer durchs Dorf abkürzt.
     */
    const recomputeCarPath = () => {
        const ziele = roadEntries.filter(e => roadTiles.has(e.key));
        if (carEntryKey && roadTiles.has(carEntryKey)) ziele.push({ key: carEntryKey });
        for (const lot of parkingLots) {
            // ===== FESTE ROUTEN NICHT ÜBERSCHREIBEN =====
            // Die Ortsparkplätze bekommen ihre Zufahrt beim Bau: eine echte,
            // um Hindernisse geführte Kurve von der eigenen Randeinfahrt. Die
            // Suche hier lief dagegen über ALLE Straßenkacheln und nahm die
            // kürzeste Verbindung zu IRGENDEINER Einfahrt — auch quer durch
            // den Ort oder zur Zufahrt des Nachbardorfs. Genau deshalb fuhren
            // die Autos durchs Dorf.
            if (lot.fixedPath) continue;
            let lk = roadKey(lot.gx, lot.gy);
            if (!roadTiles.has(lk)) lk = nearestRoadTile(lot.gx, lot.gy);
            if (!lk) { if (!lot.roadPath) lot.roadPath = null; continue; }
            // Nur die EIGENE Einfahrt, falls eine hinterlegt ist.
            const kandidaten = lot.entryKey ? ziele.filter(z => z.key === lot.entryKey) : ziele;
            let best = null;
            for (const z of (kandidaten.length ? kandidaten : ziele)) {
                const p = bfsRoad(lk, z.key) || bfsRoad(lot._dock, z.key);      // kurze schräge Stiche hängen im Raster manchmal nur über Eck an der Straße
                if (p && p.length >= 2 && (!best || p.length < best.length)) best = p;
            }
            if (best) {
                // Einfahrtsstich (Padkante -> Straße) vor die Kachelroute
                // hängen, damit rp[0] die Padkante ist.
                lot.roadPath = lot._stub ? lot._stub.concat(best.slice(1)) : best;
            }
            else if (!lot.roadPath) lot.roadPath = null;
        }
        const first = parkingLots.find(l => l.roadPath);
        if (first) carArrivalPath = first.roadPath;
    };
    // Parzellen-Raster (Bau-Hilfe): dünne Gitterlinien, im Straßen-Modus sichtbar.
    let parcelGrid = null;
    const buildParcelGrid = () => {
        // Das sichtbare Raster ist jetzt das KACHELraster — genau die
        // Einheit, in der auch belegt wird. Vorher zeigte es ein gröberes
        // Snap-Raster und stimmte damit nicht mit der echten Belegung überein.
        const P = 1;
        const cx = Math.round(RVX), cy = Math.round(RVY), R = 78;
        const x0 = Math.max(2, cx - R), x1 = Math.min(gridSize - 2, cx + R), y0 = Math.max(2, cy - R), y1 = Math.min(gridSize - 2, cy + R);
        const pts = [];
        // Kachelkanten liegen auf halben Koordinaten (die Kachel gx reicht
        // von gx-0.5 bis gx+0.5) — sonst läge das Gitter um eine halbe Kachel
        // versetzt zur tatsächlichen Belegung.
        for (let gx = x0; gx <= x1; gx += P) for (let gy = y0; gy < y1; gy += 2) {
            const a = worldPosSmooth(gx - 0.5, gy - 0.5), b = worldPosSmooth(gx - 0.5, Math.min(y1, gy + 2) - 0.5);
            pts.push(a.x, a.y + 0.14, a.z, b.x, b.y + 0.14, b.z);
        }
        for (let gy = y0; gy <= y1; gy += P) for (let gx = x0; gx < x1; gx += 2) {
            const a = worldPosSmooth(gx - 0.5, gy - 0.5), b = worldPosSmooth(Math.min(x1, gx + 2) - 0.5, gy - 0.5);
            pts.push(a.x, a.y + 0.14, a.z, b.x, b.y + 0.14, b.z);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        // gut sichtbares Bau-Raster (heller Cyan-Ton, hebt sich klar vom Schnee ab)
        parcelGrid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, depthTest: false }));
        parcelGrid.renderOrder = 5;
        parcelGrid.frustumCulled = false; parcelGrid.visible = false; scene.add(parcelGrid);
    };
    /**
     * Markierung der Parzelle, auf der gerade gebaut würde: ein leuchtendes
     * Rechteck über genau den Kacheln, die belegt werden. Grün = frei,
     * rot = belegt oder nicht bebaubar. Erst damit sieht der Spieler, wie
     * viel Fläche ein Gebäude wirklich beansprucht.
     */
    let parcelMark = null;
    const showParcel = (par, ok) => {
        if (!parcelMark) {
            parcelMark = new THREE.Group();
            parcelMark.visible = false;
            scene.add(parcelMark);
        }
        while (parcelMark.children.length) parcelMark.remove(parcelMark.children[0]);
        if (!par) { parcelMark.visible = false; return; }
        const col = ok ? 0x4ade80 : 0xef4444;
        const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18,
            depthTest: false, side: THREE.DoubleSide });
        const lineMat = new THREE.LineBasicMaterial({ color: col, transparent: true,
            opacity: 0.95, depthTest: false });
        // Fläche kachelweise, damit sie dem Gelände folgt
        for (let y = par.oy; y < par.oy + par.n; y++) for (let x = par.ox; x < par.ox + par.n; x++) {
            const c = worldPosSmooth(x, y);
            const q = new THREE.Mesh(new THREE.PlaneGeometry(tile * 0.94, tile * 0.94), mat);
            q.rotation.x = -Math.PI / 2;
            q.position.set(c.x, c.y + 0.16, c.z);
            q.renderOrder = 6; parcelMark.add(q);
        }
        // Umriss der gesamten Parzelle
        const pts2 = [];
        const corner = (gx, gy) => { const c = worldPosSmooth(gx, gy); return [c.x, c.y + 0.2, c.z]; };
        const a0 = par.ox - 0.5, b0 = par.oy - 0.5, a1 = par.ox + par.n - 0.5, b1 = par.oy + par.n - 0.5;
        for (const [p1, p2] of [[[a0, b0], [a1, b0]], [[a1, b0], [a1, b1]],
                                [[a1, b1], [a0, b1]], [[a0, b1], [a0, b0]]]) {
            pts2.push(...corner(p1[0], p1[1]), ...corner(p2[0], p2[1]));
        }
        const lg2 = new THREE.BufferGeometry();
        lg2.setAttribute('position', new THREE.Float32BufferAttribute(pts2, 3));
        const outline = new THREE.LineSegments(lg2, lineMat);
        outline.renderOrder = 7; parcelMark.add(outline);
        parcelMark.visible = true;
    };
    const showParcelGrid = (on) => {
        if (on && !parcelGrid) buildParcelGrid();
        if (parcelGrid) parcelGrid.visible = !!on;
        if (!on) showParcel(null, false);
    };
    const roadMat = surface(new THREE.MeshStandardMaterial({ color: 0x737a85, roughness: 0.9, metalness: 0.05, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'asphalt');
    const roadLineMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    // GERENDERTE Steigung entlang einer Strecke (das, was der Spieler sieht):
    // Δ(Welt-Höhe) / Δ(Welt-Horizontal). Ablehnen ab 15 %.
    const roadGradeOK = (ax, ay, bx, by) => {
        const dx = bx - ax, dy = by - ay, dist = Math.hypot(dx, dy) || 1, steps = Math.max(2, Math.round(dist));
        let prev = worldPosSmooth(ax, ay);
        for (let i = 1; i <= steps; i++) {
            const t = i / steps, cur = worldPosSmooth(ax + dx * t, ay + dy * t);
            const dh = Math.abs(cur.y - prev.y), run = Math.hypot(cur.x - prev.x, cur.z - prev.z) || 1;
            // Bergstraßen dürfen ordentlich steigen: 24 % statt 15 %. Damit
            // lassen sich Hänge erschließen, an denen vorher jede Trasse rot war.
            if (dh / run > 0.24) return false; // > 24 % sichtbare Steigung
            prev = cur;
        }
        return true;
    };
    // ===== STRASSENBETT =====
    // Eine Straße folgt nicht einfach dem rohen Hang: darunter wird das Gelände zu einem Bett abgetragen bzw.
    // aufgefüllt – längs geglättet (keine Buckel), quer eben. Ohne das verschwand das Band hinter jeder Kuppe
    // im Boden oder hing in der Luft. Alle Bänder merken sich ihre Stützpunkte (`roadSeats`) und setzen sich
    // neu auf, wenn sich der Boden später ändert (Einebnen für Gebäude, weitere Straßen).
    const roadSeats = [];              // { attr, pts: [gx, gy, höhe über Grund, …], box }
    const roadDiscs = [];              // Wendeplatten und Endkappen: { mesh, gx, gy, off }
    // Schneewälle dürfen keine Einmündung zustellen: jedes Band kennt seine Wallstücke und nimmt die heraus,
    // die im Korridor einer anderen Fahrbahn liegen – in beide Richtungen, egal welche Straße zuerst da war.
    const roadLines = [];              // { samples, hw, segs: [{ gx, gy, at }], index }
    const nearLine = (samples, gx, gy, r) => {
        const r2 = r * r;
        for (let i = 0; i < samples.length - 1; i++) {
            const a = samples[i], b = samples[i + 1], ex = b.gx - a.gx, ey = b.gy - a.gy, l2 = ex * ex + ey * ey || 1;
            const f = Math.max(0, Math.min(1, ((gx - a.gx) * ex + (gy - a.gy) * ey) / l2));
            const dx = gx - (a.gx + ex * f), dy = gy - (a.gy + ey * f);
            if (dx * dx + dy * dy < r2) return true;
        }
        return false;
    };
    const openBanks = (line, other) => {
        let hit = false;
        for (const sg of line.segs) {
            if (sg.off || !nearLine(other.samples, sg.gx, sg.gy, other.hw + 0.25)) continue;
            line.index.array.fill(0, sg.at, sg.at + 12); sg.off = true; hit = true;
        }
        if (hit) line.index.needsUpdate = true;
    };
    const reseatRoads = (x0 = -1e9, y0 = -1e9, x1 = 1e9, y1 = 1e9) => {
        for (const rs of roadSeats) {
            if (rs.box[0] > x1 || rs.box[2] < x0 || rs.box[1] > y1 || rs.box[3] < y0) continue;
            const pts = rs.pts, a = rs.attr;
            for (let i = 0, v = 0; i < pts.length; i += 3, v++) a.setY(v, yAtSmooth(pts[i], pts[i + 1]) + pts[i + 2]);
            a.needsUpdate = true;
        }
        for (const d of roadDiscs) d.mesh.position.y = yAtSmooth(d.gx, d.gy) + d.off;
    };
    const gradeRoad = (samples, width) => {
        const tpos = terrain?.geometry?.attributes?.position;
        const n = samples.length;
        if (!tpos || n < 2) return;
        const hw = width / 2, inner = hw + 0.7, outer = hw + 3.2;
        const fixed = samples.map(c => occAt(Math.round(c.gx), Math.round(c.gy)) === OCC_BUILD);
        const raw = samples.map(c => yAtSmooth(c.gx, c.gy) / hScale);
        let h = raw.slice();
        // Längsprofil glätten; Enden und Stücke auf Bauland (Ortsplatz, Parkplatz) bleiben, wo sie sind
        for (let pass = 0; pass < 8; pass++) {
            const o = h.slice();
            for (let i = 1; i < n - 1; i++) h[i] = fixed[i] ? raw[i] : (o[i - 1] + 2 * o[i] + o[i + 1]) / 4;
        }
        let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
        for (const c of samples) { bx0 = Math.min(bx0, c.gx); by0 = Math.min(by0, c.gy); bx1 = Math.max(bx1, c.gx); by1 = Math.max(by1, c.gy); }
        const gx0 = Math.max(1, Math.floor(bx0 - outer)), gx1 = Math.min(gridSize - 2, Math.ceil(bx1 + outer));
        const gy0 = Math.max(1, Math.floor(by0 - outer)), gy1 = Math.min(gridSize - 2, Math.ceil(by1 + outer));
        for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
            const vi = gy * gridSize + gx;
            if (occGrid[vi] === OCC_BUILD || world.landcover[vi] === 2) continue;      // Bauplätze und Wasser bleiben
            let bd = outer * outer, bh = 0;
            for (let i = 0; i < n - 1; i++) {
                if (fixed[i] && fixed[i + 1]) continue;
                const a = samples[i], b = samples[i + 1];
                const ex = b.gx - a.gx, ey = b.gy - a.gy, l2 = ex * ex + ey * ey || 1;
                const f = Math.max(0, Math.min(1, ((gx - a.gx) * ex + (gy - a.gy) * ey) / l2));
                const dx = gx - (a.gx + ex * f), dy = gy - (a.gy + ey * f), d2 = dx * dx + dy * dy;
                if (d2 < bd) { bd = d2; bh = h[i] + (h[i + 1] - h[i]) * f; }
            }
            if (bd >= outer * outer) continue;
            const d = Math.sqrt(bd), w = d <= inner ? 1 : 1 - (d - inner) / (outer - inner), sm = w * w * (3 - 2 * w);
            const nh = heightmap[vi] + (bh - heightmap[vi]) * sm;
            heightmap[vi] = nh; tpos.setY(vi, nh * hScale);
        }
        tpos.needsUpdate = true;
        syncOuter(gx0, gy0, gx1, gy1);
        const cx = (gx0 + gx1) / 2, cy = (gy0 + gy1) / 2, rad = Math.hypot(gx1 - gx0, gy1 - gy0) / 2 + 2;
        for (const bedP of pisteBeds) if (bedP.reseat) bedP.reseat(cx, cy, rad);
        if (forest?.userData?.reseat) forest.userData.reseat(cx, cy, rad);
        recomputeTerrainNormals();
        reseatRoads(gx0, gy0, gx1, gy1);
    };
    // Geräumter Schnee am Fahrbahnrand: ein flacher Wall je Seite, im Ton der Schneedecke
    let roadBankMat = null;
    const bankMat = () => {
        if (!roadBankMat) {
            roadBankMat = new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.95, side: THREE.DoubleSide });
            try { matchSnowLook(roadBankMat, snowU, 'snow-look-road'); } catch { /* ohne Abgleich bleibt der Wall schlicht weiß */ }
        }
        return roadBankMat;
    };
    // Baut das Straßenband aus einer Liste von Mittelpunkt-Samples (glatt, mit
    // pro-Sample-Tangente -> saubere Kurven) inkl. gestrichelter Mittellinie,
    // Eckfüllungen (fillt Knicke bei verketteten Segmenten) und Fahr-Kacheln.
    const roadRibbon = (samples, width, caps = true, grade = true) => {
        if (samples.length < 2) return;
        const hw = width / 2;
        if (grade) gradeRoad(samples, width);
        const pos = [], idx = [], lpos = [], lidx = []; let v = 0, lv = 0;
        const seatR = [], seatL = [], bpos = [], bidx = [], seatB = [], bsegs = []; let bv = 0;
        const BANK = [[-0.05, 0.12], [0.32, 0.34], [0.85, 0.03]];      // Querschnitt des Schneewalls: Abstand vom Rand, Höhe
        // ===== ABSCHNITTE ÜBER GEBÄUDEN AUSLASSEN =====
        // `claimRoadTile` verweigert zwar die Belegung über einem Gebäude,
        // das BAND wurde aber trotzdem durchgezeichnet — die Straße lief
        // dann sichtbar über Häuser und Ortschaften. Segmente, deren Mitte
        // auf Bauland liegt, werden jetzt übersprungen; das Band bricht dort
        // sauber ab, statt darüber zu laufen.
        const blockedAt = (c) => occAt(Math.round(c.gx), Math.round(c.gy)) === OCC_BUILD;
        let lastBlocked = true;                    // erzwingt einen Neuanfang
        for (let i = 0; i < samples.length; i++) {
            const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
            let tx = b.gx - a.gx, ty = b.gy - a.gy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const nx = -ty, ny = tx, c = samples[i];
            const blocked = blockedAt(c);
            const l = worldPosSmooth(c.gx + nx * hw, c.gy + ny * hw), r = worldPosSmooth(c.gx - nx * hw, c.gy - ny * hw);
            pos.push(l.x, l.y + 0.18, l.z, r.x, r.y + 0.18, r.z);
            seatR.push(c.gx + nx * hw, c.gy + ny * hw, 0.18, c.gx - nx * hw, c.gy - ny * hw, 0.18);
            for (const sgn of [1, -1]) for (const [off, up] of BANK) {
                const ox = c.gx + nx * (hw + off) * sgn, oy = c.gy + ny * (hw + off) * sgn, wp = worldPosSmooth(ox, oy);
                bpos.push(wp.x, wp.y + up, wp.z); seatB.push(ox, oy, up);
            }
            if (i > 0 && !blocked && !lastBlocked) for (const o of [0, 3]) {
                const sgn = o === 0 ? 1 : -1, pr = samples[i - 1];
                bsegs.push({ gx: (c.gx + pr.gx) / 2 + nx * (hw + 0.3) * sgn, gy: (c.gy + pr.gy) / 2 + ny * (hw + 0.3) * sgn, at: bidx.length });
                for (let q = 0; q < 2; q++) { const a0 = bv - 6 + o + q, b0 = bv + o + q; bidx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
            }
            bv += 6;
            // Nur verbinden, wenn WEDER dieses NOCH das vorige Segment auf
            // Bauland liegt — sonst spannt sich ein Dreieck über das Haus.
            if (i > 0 && !blocked && !lastBlocked) { const bi = v - 2; idx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2); }
            v += 2;
            const ll = worldPosSmooth(c.gx + nx * 0.28, c.gy + ny * 0.28), lr = worldPosSmooth(c.gx - nx * 0.28, c.gy - ny * 0.28);
            lpos.push(ll.x, ll.y + 0.22, ll.z, lr.x, lr.y + 0.22, lr.z);
            seatL.push(c.gx + nx * 0.28, c.gy + ny * 0.28, 0.22, c.gx - nx * 0.28, c.gy - ny * 0.28, 0.22);
            if (i > 0 && (i % 3 !== 0) && !blocked && !lastBlocked) { const bi = lv - 2; lidx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2); }
            lv += 2;
            // Belegung nur so breit wie die Fahrbahn WIRKLICH ist — und nur
            // dort, wo kein Gebäude steht.
            if (!blocked) {
                const wMax = Math.max(0, Math.round(hw - 0.5));
                for (let w = -wMax; w <= wMax; w++) {
                    const tx2 = Math.round(c.gx + nx * w), ty2 = Math.round(c.gy + ny * w);
                    if (claimRoadTile(tx2, ty2)) roadTiles.add(roadKey(tx2, ty2));
                }
            }
            // ACHTUNG: dieses Update ist zwingend. Fehlt es, bleibt
            // `lastBlocked` für immer true und die Bedingung oben ist NIE
            // erfüllt — dann wird kein einziges Dreieck erzeugt und die
            // Straße ist komplett unsichtbar. Genau das war der Grund,
            // warum die Autos scheinbar über die Wiese fuhren.
            lastBlocked = blocked;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, roadMat); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(lpos, 3));
        lg.setIndex(lidx); lg.computeVertexNormals();
        const lm = new THREE.Mesh(lg, roadLineMat); lm.frustumCulled = false; scene.add(lm);
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3));
        bg.setIndex(bidx); bg.computeVertexNormals();
        const bm = new THREE.Mesh(bg, bankMat()); bm.receiveShadow = true; bm.frustumCulled = false; scene.add(bm);
        {
            const line = { samples, hw, segs: bsegs, index: bg.index };
            for (const other of roadLines) { openBanks(line, other); openBanks(other, line); }
            roadLines.push(line);
        }
        {
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            for (const c of samples) { x0 = Math.min(x0, c.gx); y0 = Math.min(y0, c.gy); x1 = Math.max(x1, c.gx); y1 = Math.max(y1, c.gy); }
            const box = [x0 - hw - 1, y0 - hw - 1, x1 + hw + 1, y1 + hw + 1];
            roadSeats.push({ attr: geo.attributes.position, pts: seatR, box }, { attr: lg.attributes.position, pts: seatL, box },
                           { attr: bg.attributes.position, pts: seatB, box });
        }
        // Eck-/Endfüllung nur für verkettete gerade Segmente (nicht für glatte Kurven)
        if (caps) for (const c of [samples[0], samples[samples.length - 1]]) {
            const p = worldPosSmooth(c.gx, c.gy);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.5, 0.05, 16), roadMat);
            cap.position.set(p.x, p.y + 0.17, p.z); cap.frustumCulled = false; scene.add(cap);
            roadDiscs.push({ mesh: cap, gx: c.gx, gy: c.gy, off: 0.17 });
        }
    };
    /**
     * Die Zufahrt endet nicht am Kartenrand: sie läuft im Umland weiter talauswärts, bis der Dunst sie schluckt.
     * Dort gibt es kein Bett – das Band liegt quer eben auf dem höchsten Punkt seines Querschnitts.
     */
    const addRoadBeyond = (edge, before, width, len = 85) => {
        const hAt = surround?.userData?.heightAt;
        if (!hAt) return;
        let dx = edge.gx - before.gx, dy = edge.gy - before.gy; const dl = Math.hypot(dx, dy);
        if (dl < 1e-3) return;
        dx /= dl; dy /= dl;
        // gerade hinaus, senkrecht zur nächsten Kartenkante – sonst liefe das Band am Rand entlang
        const toL = edge.gx, toR = gridSize - 1 - edge.gx, toT = edge.gy, toB = gridSize - 1 - edge.gy, m = Math.min(toL, toR, toT, toB);
        const ox = m === toL ? -1 : m === toR ? 1 : 0, oy = m === toT ? -1 : m === toB ? 1 : 0;
        const hw = width / 2, pos = [], idx = [], bpos = [], bidx = [], lpos = [], lidx = [];
        let pgx = edge.gx, pgy = edge.gy;
        for (let k = 0; k <= len; k++) {
            const f = Math.min(1, k / 10);                     // erst in Fahrtrichtung, dann gerade hinaus
            let tx = dx + (ox - dx) * f, ty = dy + (oy - dy) * f; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const gx = k === 0 ? pgx : pgx + tx, gy = k === 0 ? pgy : pgy + ty;
            pgx = gx; pgy = gy;
            const nx = -ty, ny = tx, W = (a, b) => [a * tile - half, b * tile - half];
            const inside = gx >= 0 && gy >= 0 && gx <= gridSize - 1 && gy <= gridSize - 1;
            const hh = (a, b) => { const [wx, wz] = W(a, b); return inside ? yAtSmooth(a, b) : hAt(wx, wz); };
            const y = Math.max(hh(gx, gy), hh(gx + nx * hw, gy + ny * hw), hh(gx - nx * hw, gy - ny * hw)) + 0.2;
            const [lx, lz] = W(gx + nx * hw, gy + ny * hw), [rx, rz] = W(gx - nx * hw, gy - ny * hw);
            pos.push(lx, y, lz, rx, y, rz);
            { const [ax, az] = W(gx + nx * 0.28, gy + ny * 0.28), [cx2, cz2] = W(gx - nx * 0.28, gy - ny * 0.28); lpos.push(ax, y + 0.04, az, cx2, y + 0.04, cz2); }
            for (const sgn of [1, -1]) for (const [off, up] of [[0, -0.05], [0.4, 0.2], [1.0, -0.25]]) {
                const [wx, wz] = W(gx + nx * (hw + off) * sgn, gy + ny * (hw + off) * sgn); bpos.push(wx, y + up, wz);
            }
            if (k > 0) {
                const bi = k * 2 - 2; idx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2);
                if (k % 3 !== 0) lidx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2);      // gestrichelte Mittellinie wie auf dem Spielfeld
                for (const o of [0, 3]) for (let q = 0; q < 2; q++) { const a0 = k * 6 - 6 + o + q, b0 = k * 6 + o + q; bidx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, roadMat); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3)); bg.setIndex(bidx); bg.computeVertexNormals();
        const bm = new THREE.Mesh(bg, bankMat()); bm.frustumCulled = false; scene.add(bm);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(lpos, 3)); lg.setIndex(lidx); lg.computeVertexNormals();
        const lm = new THREE.Mesh(lg, roadLineMat); lm.frustumCulled = false; scene.add(lm);
    };
    /**
     * Tunnelportal am Kartenrand: die Zufahrt kommt aus dem Berg, statt am Rand aus dem Nichts aufzutauchen. Portal
     * aus Beton mit dunkler Röhre, darüber und dahinter ein verschneiter Hügel, der bis ins Umland reicht.
     * `edge` = letzter Punkt der Straße (am Rand), `before` = ein Punkt kurz davor – daraus die Richtung.
     */
    const addTunnelPortal = (edge, before, width, hAt = null) => {
        let dx = edge.gx - before.gx, dy = edge.gy - before.gy; const dl = Math.hypot(dx, dy);
        if (dl < 1e-3) return;
        dx /= dl; dy /= dl;                                  // zeigt hinaus (in den Berg)
        const IN = 5;                                        // so weit liegt der Portalmund vor dem Straßenende
        const mgx = edge.gx - dx * IN * (hAt ? 0 : 1), mgy = edge.gy - dy * IN * (hAt ? 0 : 1), mp = hAt ? { x: mgx * tile - half, z: mgy * tile - half, y: hAt(mgx * tile - half, mgy * tile - half) } : worldPosSmooth(mgx, mgy);
        const g = new THREE.Group();
        g.position.set(mp.x, mp.y, mp.z); g.rotation.y = Math.atan2(dx, dy);       // lokal +z = in den Berg
        const conc = new THREE.MeshStandardMaterial({ color: 0xc3c8cf, roughness: 0.9, emissive: 0x4a4f57, emissiveIntensity: 0.5 });   // hell und leicht selbstleuchtend: im Schatten wirkte der Beton sonst schwarz
        const dark = new THREE.MeshBasicMaterial({ color: 0x06080b, fog: false });
        const W = width + 2.2, H = 4.2, D = 7.5;
        // Röhre: innen schwarz, außen vom Hügel verdeckt
        const tube = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), dark); tube.position.set(0, H / 2 - 0.2, D / 2 + 0.05); g.add(tube);
        // Portal: zwei Wangen, ein Sturz mit Gesims, Flügelmauern
        for (const sx of [-1, 1]) {
            const cheek = new THREE.Mesh(new THREE.BoxGeometry(1.1, H + 1.4, 3.8), conc); cheek.position.set(sx * (W / 2 + 0.55), (H + 1.4) / 2 - 0.4, 1.5); cheek.castShadow = true; g.add(cheek);
            const wing = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 0.7), conc); wing.position.set(sx * (W / 2 + 3.4), 1.2, 1.2); wing.rotation.y = sx * 0.5; wing.rotation.z = sx * -0.16; g.add(wing);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(W + 2.2, 1.5, 3.8), conc); lintel.position.set(0, H + 0.55, 1.5); lintel.castShadow = true; g.add(lintel);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, 0.3, 4.2), conc); cap.position.set(0, H + 1.45, 1.5); g.add(cap);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5, 0.1, 0.25), new THREE.MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffd27a, emissiveIntensity: 1.4 })); lamp.position.set(0, H - 0.35, 0.9); g.add(lamp);
        // Hügel über dem Tunnel: halbe, flachgedrückte Kugel im Ton der Schneedecke
        const hillMat = new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.95 });
        try { matchSnowLook(hillMat, snowU, 'snow-look-tunnel'); } catch { /* ohne Abgleich schlicht weiß */ }
        const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
        hill.scale.set(W * 3.3, H + 4.2, 10); hill.position.set(0, -0.8, 10.4);        // breit auslaufend, aber hoch genug, dass die Röhre ganz darunter verschwindet
        hill.receiveShadow = true; g.add(hill);
        scene.add(g);
        if (!hAt) roadDiscs.push({ mesh: g, gx: mgx, gy: mgy, off: 0 });        // setzt sich mit dem Gelände neu auf
    };
    /** Runde Asphaltplatte (Wendeplatz am Ende einer Zufahrt). */
    const addRoadDisc = (gx, gy, radius) => {
        const p = worldPosSmooth(gx, gy);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.05, 28), roadMat);
        m.position.set(p.x, p.y + 0.16, p.z); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
        roadDiscs.push({ mesh: m, gx, gy, off: 0.16 });
    };
    /**
     * VORSCHAU-BAND für den Straßenbau.
     *
     * Baut exakt dieselbe geländefolgende Geometrie wie die spätere Straße,
     * nur als transparentes Band — grün wenn baubar, rot wenn nicht. Die
     * dünne Linie von vorher zeigte weder Breite noch Verlauf und stand
     * oft ein Stück über dem Boden.
     */
    const previewMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true,
        opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const previewEdgeMat = new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true,
        opacity: 0.95, depthTest: false });
    const buildRoadPreview = (samples, width, ok) => {
        const g = new THREE.Group();
        if (samples.length < 2) return g;
        const hw = width / 2;
        const pos = [], idx = [], edgeL = [], edgeR = []; let v = 0;
        for (let i = 0; i < samples.length; i++) {
            const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
            let tx = b.gx - a.gx, ty = b.gy - a.gy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const nx = -ty, ny = tx, c = samples[i];
            const l = worldPosSmooth(c.gx + nx * hw, c.gy + ny * hw), r = worldPosSmooth(c.gx - nx * hw, c.gy - ny * hw);
            pos.push(l.x, l.y + 0.22, l.z, r.x, r.y + 0.22, r.z);
            edgeL.push(l.x, l.y + 0.26, l.z); edgeR.push(r.x, r.y + 0.26, r.z);
            if (i > 0) { const bi = v - 2; idx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2); }
            v += 2;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx); geo.computeVertexNormals();
        const col = ok ? 0x4ade80 : 0xef4444;
        const m1 = previewMat.clone(); m1.color.setHex(col);
        const band = new THREE.Mesh(geo, m1); band.frustumCulled = false; band.renderOrder = 8;
        g.add(band);
        // Randlinien machen die Fahrbahnbreite ablesbar
        const m2 = previewEdgeMat.clone(); m2.color.setHex(col);
        for (const arr of [edgeL, edgeR]) {
            const lg = new THREE.BufferGeometry();
            lg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
            const ln = new THREE.Line(lg, m2); ln.frustumCulled = false; ln.renderOrder = 9;
            g.add(ln);
        }
        // Mittelstreifen als gestrichelte Punkte
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true,
            opacity: ok ? 0.85 : 0.4, depthTest: false });
        for (let i = 2; i < samples.length - 1; i += 3) {
            const c = samples[i], wp = worldPosSmooth(c.gx, c.gy);
            const d = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.6), dotMat);
            const a = samples[i - 1], b = samples[i + 1];
            d.position.set(wp.x, wp.y + 0.28, wp.z);
            d.rotation.y = Math.atan2(b.gx - a.gx, b.gy - a.gy);
            d.renderOrder = 9; g.add(d);
        }
        g.userData.dispose = () => {
            g.traverse(o => { if (o.geometry) o.geometry.dispose?.(); if (o.material) o.material.dispose?.(); });
        };
        return g;
    };

    // gerade Straße
    const addRoad = (ax, ay, bx, by, width = 5) => {
        const dist = Math.hypot(bx - ax, by - ay) || 1, steps = Math.max(2, Math.round(dist));
        const samples = [];
        for (let i = 0; i <= steps; i++) { const t = i / steps; samples.push({ gx: ax + (bx - ax) * t, gy: ay + (by - ay) * t }); }
        roadRibbon(samples, width); return samples;
    };
    // geschwungene Straße durch Wegpunkte (Catmull-Rom, glatte Kurven)
    const addRoadCurve = (wpts, width = 5) => {
        const curve = new THREE.CatmullRomCurve3(wpts.map(p => new THREE.Vector3(p.gx, 0, p.gy)));
        let len = 0; for (let i = 1; i < wpts.length; i++) len += Math.hypot(wpts[i].gx - wpts[i - 1].gx, wpts[i].gy - wpts[i - 1].gy);
        const N = Math.max(12, Math.round(len));
        const cp = curve.getPoints(N);
        const samples = cp.map(vv => ({ gx: vv.x, gy: vv.z }));
        roadRibbon(samples, width, false); return samples; // glatt, keine Caps
    };
    const roadAt = (path, p, out) => {
        const fi = Math.max(0, Math.min(path.length - 1, p * (path.length - 1)));
        const i0 = Math.floor(fi), i1 = Math.min(path.length - 1, i0 + 1), f = fi - i0;
        const a = path[i0], b = path[i1];
        const o = out || {};
        o.gx = a.gx + (b.gx - a.gx) * f; o.gy = a.gy + (b.gy - a.gy) * f;
        return o;
    };

    // =====================================================================
    //  BELEGUNGSRASTER (PARZELLEN)
    //  --------------------------------------------------------------------
    //  Früher lagen Gebäude auf freien Weltkoordinaten und wurden über
    //  Kreisradien gegen Überschneidung geprüft. Zwei Folgen davon:
    //  Bauten standen schief zwischen den Kacheln ("auf der Ecke"), und
    //  Straßen konnten mitten durch ein Grundstück laufen, weil sie in einem
    //  ganz anderen System (roadTiles) verwaltet wurden.
    //
    //  Jetzt gibt es EIN Belegungsgitter. Jede Kachel ist entweder frei,
    //  Bauland eines Gebäudes oder Straße. Ein Gebäude belegt je nach Größe
    //  ein Quadrat aus 1x1, 2x2, 3x3 ... Kacheln und sitzt exakt in dessen
    //  Mitte. Belegt ist belegt — für Gebäude wie für Straßen.
    // =====================================================================
    /**
     * ANDOCKEN AN DIE STRASSE.
     *
     * Sucht im Umkreis von `maxD` Kacheln die nächstgelegene Straßenkachel
     * und liefert sie samt Blickrichtung zurück. Parkplatz und Parkhaus
     * richten sich damit automatisch zur Fahrbahn aus und bekommen eine
     * kurze Einfahrt — vorher stand ein Parkplatz beliebig gedreht daneben
     * und war für die Autos praktisch nicht angebunden.
     */
    const findRoadDock = (gx, gy, maxD = 9) => {
        let best = null, bd = maxD * maxD + 1;
        for (let dy = -maxD; dy <= maxD; dy++) for (let dx = -maxD; dx <= maxD; dx++) {
            const x = Math.round(gx) + dx, y = Math.round(gy) + dy;
            if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) continue;
            if (occGrid[y * gridSize + x] !== OCC_ROAD) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 < bd) { bd = d2; best = { gx: x, gy: y, dx, dy }; }
        }
        if (!best) return null;
        // Ausrichtung: die Zufahrtsseite zeigt zur Straße, auf 90° gerastet
        const yaw = snapYaw(Math.atan2(best.dx, best.dy));
        return { gx: best.gx, gy: best.gy, dist: Math.sqrt(bd), yaw };
    };

    const OCC_FREE = 0, OCC_BUILD = 1, OCC_ROAD = 2, OCC_TERRAIN = 3;
    const occGrid = new Uint8Array(gridSize * gridSize);
    const occOwner = new Map();                 // "gx,gy" -> Besitzerobjekt
    const occAt = (gx, gy) => {
        if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return OCC_TERRAIN;
        return occGrid[gy * gridSize + gx];
    };
    /**
     * Kachelbedarf eines Bauwerks aus seinem bisherigen Radius ableiten.
     * Ein Radius von 2.0 ergibt 2x2, 3.4 ergibt 4x4 usw. — immer ungerade
     * oder gerade Kantenlänge, mindestens 1.
     */
    const footprintSize = (r) => Math.max(1, Math.min(12, Math.round(r * 1.15)));
    /**
     * Linke obere Ecke der Parzelle zu einem angeklickten Kachelpunkt.
     * Bei gerader Kantenlänge liegt der Mittelpunkt auf einer Kachelgrenze,
     * bei ungerader mitten auf einer Kachel — beides wird hier korrekt
     * eingerastet, damit das Gebäude WIRKLICH mittig steht.
     */
    const parcelOrigin = (gx, gy, n) => ({
        gx: Math.round(gx - (n - 1) / 2),
        gy: Math.round(gy - (n - 1) / 2)
    });
    /** Weltmittelpunkt einer Parzelle (Ecke + halbe Kantenlänge). */
    const parcelCenter = (ox, oy, n) => ({
        gx: ox + (n - 1) / 2,
        gy: oy + (n - 1) / 2
    });
    /** Sind alle Kacheln der Parzelle frei? */
    const parcelFree = (ox, oy, n) => {
        for (let y = oy; y < oy + n; y++) for (let x = ox; x < ox + n; x++) {
            if (x < 1 || y < 1 || x >= gridSize - 1 || y >= gridSize - 1) return false;
            if (occGrid[y * gridSize + x] !== OCC_FREE) return false;
        }
        return true;
    };
    /** Parzelle belegen. */
    const parcelClaim = (ox, oy, n, kind, owner) => {
        for (let y = oy; y < oy + n; y++) for (let x = ox; x < ox + n; x++) {
            occGrid[y * gridSize + x] = kind;
            if (owner) occOwner.set(x + ',' + y, owner);
        }
    };
    /** Parzelle wieder freigeben (Abriss). */
    const parcelRelease = (ox, oy, n) => {
        for (let y = oy; y < oy + n; y++) for (let x = ox; x < ox + n; x++) {
            if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) continue;
            occGrid[y * gridSize + x] = OCC_FREE;
            occOwner.delete(x + ',' + y);
        }
    };
    /** Einzelne Kachel als Straße markieren (nur wenn sie frei ist). */
    const claimRoadTile = (gx, gy) => {
        const x = Math.round(gx), y = Math.round(gy);
        if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
        const cur = occGrid[y * gridSize + x];
        // Straße darf über Straße laufen (Kreuzung), aber NIEMALS über ein
        // Gebäude. Genau daran scheiterte es vorher: roadTiles kannte die
        // Gebäude gar nicht.
        if (cur === OCC_BUILD) return false;
        occGrid[y * gridSize + x] = OCC_ROAD;
        return true;
    };

    // ---- Kompatibilitätsschicht auf Weltkoordinaten ----
    // Viele Aufrufer arbeiten noch mit (Weltposition, Radius). Sie werden
    // hier auf das Raster umgerechnet, damit es NUR EINE Wahrheit gibt.
    const worldToTile = (wx, wz) => ({ gx: Math.round((wx + half) / tile),
                                       gy: Math.round((wz + half) / tile) });
    const isFree = (wx, wz, r) => {
        const g = worldToTile(wx, wz), n = footprintSize(r);
        const o = parcelOrigin(g.gx, g.gy, n);
        return parcelFree(o.gx, o.gy, n);
    };
    const reserve = (wx, wz, r, owner) => {
        const g = worldToTile(wx, wz), n = footprintSize(r);
        const o = parcelOrigin(g.gx, g.gy, n);
        if (!parcelFree(o.gx, o.gy, n)) return false;
        parcelClaim(o.gx, o.gy, n, OCC_BUILD, owner || true);
        return true;
    };
    /**
     * Rastet eine Bauposition auf ihre Parzelle ein und liefert
     * Gittermittelpunkt, Weltmittelpunkt und Kantenlänge zurück.
     */
    const snapToParcel = (gx, gy, r) => {
        const n = footprintSize(r);
        const o = parcelOrigin(gx, gy, n);
        const c = parcelCenter(o.gx, o.gy, n);
        return { n, ox: o.gx, oy: o.gy, gx: c.gx, gy: c.gy,
                 x: c.gx * tile - half, z: c.gy * tile - half,
                 free: parcelFree(o.gx, o.gy, n) };
    };
    const baseAltitude = (level && level.terrain && level.terrain.baseAltitude) || 0;
    const guestRoutes = []; // {top:{gx,gy}, bottom:{gx,gy}} — früh deklariert (TDZ-fix)
    const mapPeaks = [];    // Gipfel mit Namen für den Pistenplan (getMap)
    // base/per = Baukosten. cap = Personen je Fahrzeug, gap = Sekunden bis das
    // nächste Fahrzeug einfahrbereit ist, speed = Fahrtdauer-Faktor.
    const LIFT_PARAMS = {
        // max = größte Länge in Kacheln (30 Kacheln ≙ 100 m in der Anzeige): kleine Anlagen kurz, große weit
        carpet:  { base: 700,   per: 100,  cap: 1, gap: 2.5, speed: 0.9, max: 30 },   // Magic Carpet (Anfänger)
        platter: { base: 1500,  per: 200,  cap: 1, gap: 4.0, speed: 1.0, max: 60 },   // Tellerlift
        tbar:    { base: 4000,  per: 350,  cap: 2, gap: 5.0, speed: 1.1, max: 90 },   // Schlepplift (T-Bar)
        chair2:  { base: 7700,  per: 800,  cap: 2, gap: 6.0, speed: 1.3, max: 135 },   // 2er-Sessel
        chair:   { base: 8000,  per: 700,  cap: 4, gap: 6.5, speed: 1.4, max: 180 },   // 4er-Sessel
        chair6:  { base: 25200, per: 1300, cap: 6, gap: 6.0, speed: 1.7, max: 240 },   // 6er-Sesselbahn mit Haube
        chair8:  { base: 38000, per: 1700, cap: 8, gap: 6.5, speed: 1.9, max: 270 },   // 8er-Sesselbahn mit Haube
        gondola: { base: 15000, per: 1200, cap: 8, gap: 7.0, speed: 1.8, max: 330 },   // Gondelbahn
        gondola4:{ base: 19000, per: 1200, cap: 4, gap: 3.0, speed: 2.0, max: 270 },   // kleine 4er-Kabinenbahn
        gondola8:{ base: 34000, per: 1900, cap: 8, gap: 4.5, speed: 2.2, max: 420 },   // 8er-Kabinenbahn
        // Prestige-Anlage: sehr teuer, dafür hohe Förderleistung
        mega:    { base: 96000, per: 4200, cap: 10, gap: 3.2, speed: 2.6, max: 540 },  // große Einseilumlaufbahn
        tramxl:  { base: 128000, per: 5200, cap: 20, gap: 14, speed: 3.0, max: 900 },  // Jumbo-Pendelbahn
        tram:    { base: 40000, per: 2600, cap: 30, gap: 22.0, speed: 2.6, max: 750 },  // Pendelbahn
        // Schienenbahnen (Rail3D.js): die Zahnradbahn ist ein Lift, die Talbahn verbindet Orte und befördert keine Skifahrer
        rack:    { base: 420000, per: 5200, cap: 32, gap: 26.0, speed: 1.6, max: 1500 }, // Zahnradbahn
        rack2:   { base: 780000, per: 8200, cap: 48, gap: 20.0, speed: 3.0, max: 2100 }, // Zahnradbahn Express (modern, schnell)
        train:   { base: 300000, per: 3400, cap: 40, gap: 30.0, speed: 2.4, max: 2400 }  // Talbahn
    };
    // Preise (Dez. 2026 angehoben): kleine Anlagen bleiben erschwinglich, große Bahnen sind eine echte Investition.
    {
        const UP = { carpet: 1.2, platter: 1.25, tbar: 1.3, chair2: 1.6, chair: 1.7, chair6: 2.0, chair8: 2.2, gondola: 2.1, gondola4: 2.0, gondola8: 2.3, mega: 2.8, tram: 2.6, tramxl: 2.8, rack: 1, rack2: 1, train: 1 };
        for (const k in LIFT_PARAMS) { LIFT_PARAMS[k].base = Math.round(LIFT_PARAMS[k].base * UP[k] / 100) * 100; LIFT_PARAMS[k].per = Math.round(LIFT_PARAMS[k].per * UP[k] / 10) * 10; }
    }
    // Laufende Kosten je Bahn (€ je Sekunde: Strom, Personal, Wartung) – dazu ein Anteil je Kachel Länge
    const LIFT_UPKEEP = { carpet: 2, platter: 3, tbar: 5, chair2: 9, chair: 14, chair6: 26, chair8: 38, gondola: 30, gondola4: 24, gondola8: 46, mega: 110, tram: 70, tramxl: 140, rack: 85, rack2: 130 };
    const liftUpkeep = () => {
        let sum = 0;
        for (const r of guestRoutes) {
            if (r.kind !== 'lift') continue;
            const len = r.top && r.bottom ? Math.hypot(r.top.gx - r.bottom.gx, r.top.gy - r.bottom.gy) : 40;
            sum += (LIFT_UPKEEP[r.liftKind] ?? 30) * (r.broken ? 0.4 : 1) * (0.6 + len / 150);
        }
        return sum;
    };
    /**
     * Eine Liftanlage als Gäste-Route. Jede Anlage führt eine eigene
     * Warteschlange an der Talstation und fährt getaktet: alle `gap` Sekunden
     * ist ein Fahrzeug frei, das bis zu `cap` Wartende aufnimmt. Nur wer
     * eingestiegen ist, kommt oben an — es entsteht kein Gast aus dem Nichts.
     */
    function makeLiftRoute(top, bottom, kind, p) {
        // Sessel-, Gondel- und Kabinenbahnen kann man auch ABWÄRTS fahren.
        // Bei Schlepp- und Tellerliften geht das nicht — dort wird man am
        // Boden hochgezogen, eine Talfahrt gibt es schlicht nicht.
        const canDescend = !['tbar', 'platter', 'carpet'].includes(kind);
        return {
            kind: 'lift', top, bottom, liftKind: kind, canDescend,
            cap: p.cap, gap: p.gap, rideSpeed: p.speed,
            queue: [],        // wartende Gäste an der TALstation (bergauf)
            queueDown: [],    // wartende Gäste an der BERGstation (talwärts)
            timer: 0          // Sekunden bis das nächste Fahrzeug bereitsteht
        };
    }

    // ===== ÖKONOMIE-KERN (früh deklariert: wird vom Animations-Loop genutzt) =====
    let money = (level && level.startingMoney) || 2000000;
    let onMoney = null;
    let onStats = null;
    // Zähler gebauter Objekte (für Missions-HUD)
    const built = { lift: 0, chalet: 0, hotel: 0, restaurant: 0, ticket: 0, snowcannon: 0, funpark: 0, funpark_s: 0, funpark_l: 0, parking: 0, parkgarage: 0, skischool: 0, skirental: 0, shop: 0, imbiss: 0, busstop: 0, garage: 0, garage2: 0, garage4: 0, garage5_1: 0, garage5_2: 0, garage5_4: 0, garage6_1: 0, garage6_2: 0, garage6_4: 0, toilet: 0,
        hotel_pension: 0, hotel_budget: 0, hotel_mid: 0, hotel_resort: 0, hotel_lux: 0, hotel_mega: 0, chalet_s: 0, chalet_l: 0, chalet_lux: 0,
        huette: 0, bergrest: 0, panorama: 0, sterne: 0, apres: 0, partyzelt: 0, disco: 0, skybar: 0, souvenir: 0,
        medical: 0, hospital: 0, workshop: 0, reservoir: 0, reservoir_l: 0, cannon_s: 0, cannon_l: 0,
        sauna: 0, therme: 0, eisbahn: 0, kicker: 0, halfpipe: 0, racecourse: 0, race_sl: 0, race_gs: 0, race_dh: 0, biathlon: 0, paraglide: 0, heliport: 0, airport: 0, train: 0, skijump: 0, avaguard: 0, skywalk: 0, heliski: 0, skibridge: 0, skitunnel: 0 };
    // Sammelwerte über alle Klassen (für Statistik & Simulation)
    // ===== BETTEN =====
    // Jede Unterkunft hat eine echte Kapazität statt der pauschalen 40 Betten
    // je "Hotel". Die Bandbreite reicht von der 25-Betten-Pension bis zum
    // Grandhotel mit 250.
    const BED_COUNT = {
        hotel_pension: HOTEL_BEDS.pension, hotel_budget: HOTEL_BEDS.budget,
        hotel:         HOTEL_BEDS.standard, hotel_mid:   HOTEL_BEDS.mid,
        hotel_resort:  HOTEL_BEDS.resort,  hotel_lux:    HOTEL_BEDS.luxury, hotel_mega: HOTEL_BEDS.mega,
        chalet: 6, chalet_s: 8, chalet_l: 20, chalet_lux: 30
    };
    const bedsOf = (type) => BED_COUNT[type] || 0;
    const totalBeds = () => {
        let n = 0;
        for (const b of placedBuildings) n += bedsOf(b.type);
        return n;
    };
    // Für Attraktivität/Umsatz weiterhin ein grobes "Hotel-Äquivalent"
    const totalHotels = () => totalBeds() / 90;
    const totalGastro = () => built.restaurant + built.imbiss + built.huette + built.bergrest + built.panorama * 2 + built.sterne * 2;
    const litCount = () => { let n = 0; for (const r of guestRoutes) if (r.kind === 'piste' && r.lit) n++; return Math.min(4, n); };   // Flutlichtpisten (höchstens vier zählen)
    const totalNight  = () => built.apres + built.partyzelt + built.disco * 2 + built.skybar * 2 + litCount() * 1.5;
    const totalWell   = () => built.sauna + built.therme * 3 + built.eisbahn * 2;
    // ===== LEVEL-FARBEN: Pistenraupen & Liftkabinen variieren dezent je Level =====
    // Schwarzwald + Alpenländer fahren knallrot; andere Level bekommen eine
    // eigene Signalfarbe (nie grün — das wäre auf Schnee schlecht sichtbar).
    // ===== LEVELSCHLÜSSEL =====
    // Die Kampagne führt Level unter einer TEXT-Id ('japan', 'alpen', …),
    // die folgenden Tabellen sind aber nach 1..10 durchnummeriert. Ein
    // direkter Zugriff mit level.id lief deshalb IMMER ins Leere und fiel auf
    // Eintrag 1 zurück — in Hokkaidō wurde Schwarzwälder Kirschtorte
    // beworben, und Gondelfarben wie Pistenraupen waren überall identisch.
    const LEVEL_ORDER = ['mittelgebirge', 'alpen', 'schweiz', 'frankreich', 'italien',
                         'norwegen', 'rockies', 'kanada', 'anden', 'japan'];
    const levelNo = (() => {
        if (level?.id === 'vorland') return 1;               // deutsche Voralpen: Marken und Fuhrpark wie im Schwarzwald
        const byId = LEVEL_ORDER.indexOf(level?.id);
        if (byId >= 0) return byId + 1;
        if (Number.isFinite(level?.index)) return Math.max(1, Math.min(10, level.index + 1));
        if (Number.isFinite(+level?.id)) return Math.max(1, Math.min(10, +level.id));
        return 1;
    })();
    const LEVEL_FLEET = {
        1: { cat: 0xdc2626, a: 0xe23b3b, b: 0x2f8fd6 },   // Schwarzwald — knallrot
        2: { cat: 0xdc2626, a: 0xe23b3b, b: 0x3b82f6 },   // Tirol — knallrot
        3: { cat: 0xdc2626, a: 0xd63b3b, b: 0x2f6fd6 },   // Wallis — knallrot
        4: { cat: 0xdc2626, a: 0xdb3b6b, b: 0x2f8fd6 },   // Savoyen — knallrot
        5: { cat: 0xdc2626, a: 0xe2563b, b: 0x3f7fd0 },   // Dolomiten — knallrot
        6: { cat: 0xf59e0b, a: 0xe8a33b, b: 0x3477c4 },   // Fjordland — bernstein
        7: { cat: 0x0ea5e9, a: 0x3aa6dd, b: 0xd6552f },   // Rockies — himmelblau
        8: { cat: 0xf97316, a: 0xe0762f, b: 0x2f7fd6 },   // BC — orange
        9: { cat: 0xa855f7, a: 0xa06ae0, b: 0x2f8fd6 },   // Patagonien — violett
        10:{ cat: 0xec4899, a: 0xdb5f96, b: 0x3f7fd0 }    // Hokkaidō — magenta
    };
    // Werbeaufschriften auf den Gondeln — je Level eine passende Marke
    const LEVEL_ADS = {
        1:  { text: 'SCHWARZWALD', bg: 0x166534 },
        2:  { text: 'TIROL',       bg: 0xdc2626 },
        3:  { text: 'MATTERHORN',  bg: 0xb91c1c },
        4:  { text: 'SAVOIE',      bg: 0x1d4ed8 },
        5:  { text: 'DOLOMITI',    bg: 0xc2410c },
        6:  { text: 'FJORD SKI',   bg: 0x0369a1 },
        7:  { text: 'ROCKIES',     bg: 0x7c2d12 },
        8:  { text: 'POWDER BC',   bg: 0x0f766e },
        9:  { text: 'PATAGONIA',   bg: 0x6d28d9 },
        10: { text: 'HOKKAIDO',    bg: 0xbe123c }
    };
    // ===== NEON-WERBUNG AN DEN GROSSEN ANLAGEN =====
    // Jede Anlage ab 10 Personen bekommt ein eigenes Banner mit einem
    // Produkt, das zum Level passt. Die Namen sind bewusst nur ANGELEHNT an
    // reale Marken und leicht abgewandelt, damit keine geschützten
    // Kennzeichen verwendet werden.
    // Acht Produkte je Level statt vier — so wiederholt sich auf einer Karte
    // praktisch nichts. Alle Namen sind bewusst nur ANGELEHNT an reale
    // Marken und abgewandelt, damit keine geschützten Kennzeichen auftauchen.
    // Die Farben sind gedämpft gewählt; grelle Vollsättigung wirkte am Hang
    // wie ein Jahrmarkt.
    const LEVEL_BRANDS = {
        // Schwarzwald
        1:  [['TANNZAPF PILS', 0xd9b43f], ['KIRSCHWASSER HOF', 0xd4728f],
             ['KUCKUCK UHREN', 0x6fb9c4], ['BOLLENHUT KAFFEE', 0xd08a4a],
             ['SCHINKEN VOM GRAT', 0xc4695e], ['TANNENHONIG', 0xc9a84e],
             ['WANDERHÜTTE MUMMEL', 0x7fae7a], ['SCHWARZWALD KIRSCHTORTE', 0xd48aa6]],
        // Tirol
        2:  [['ALMSPRUDLER', 0x8fc264], ['ROTES HORN ENERGY', 0x5b93cc],
             ['TIROLER SPECK', 0xcc6f6f], ['ZILLER BRÄU', 0xd9b43f],
             ['BERGKÄSE SENNEREI', 0xd7c07a], ['LODEN & FILZ', 0x7d9a7a],
             ['APFELSTRUDEL STUBE', 0xd0965a], ['SCHNAPS AUS DEM ZILLER', 0xb98fcb]],
        // Wallis
        3:  [['MILVA ALPENSCHOKO', 0xa88bc9], ['ALPINA TASCHENMESSER', 0xc4645e],
             ['RAGUNA NOUGAT', 0xd6b263], ['RIVENDA QUELLE', 0x6bc4b0],
             ['RACLETTE DU VALAIS', 0xd09a5c], ['UHRMACHER BRENNER', 0x8fa8c4],
             ['BERGBAHN MATT AG', 0x7fb2c9], ['WALLISER TROCKENFLEISCH', 0xb87070]],
        // Savoyen
        4:  [['RACLETTE SAVOIE', 0xd6a34e], ['CHARTREUX LIKÖR', 0x8fc264],
             ['EVIANE QUELLE', 0x6fb2d4], ['MONT BAGUETTE', 0xd09a6a],
             ['REBLOCHON FERMIER', 0xd8c489], ['TARTIFLETTE HÜTTE', 0xc47a5a],
             ['GENEPI DES ALPES', 0x9ec47a], ['CRÊPERIE DU COL', 0xd4879f]],
        // Dolomiten
        5:  [['APERONE SPRITZ', 0xd98a4a], ['LAVAZZI CAFFÈ', 0x6fa8cc],
             ['GRAPPA DOLOMITI', 0xb392cc], ['SPECK ALTO PIANO', 0xcc6f8a],
             ['STRUDEL DI MELE', 0xd6a85c], ['VINO SANTO TRENTINO', 0xa9628f],
             ['RIFUGIO PANORAMA', 0x7fbec4], ['MOZZARELLA DI MALGA', 0xd8cf9e]],
        // Fjordland
        6:  [['FJORD LAKS', 0xd4869a], ['NORDLYS AQUAVIT', 0x74c2cc],
             ['JARLSBORG KÄSE', 0xd6b95e], ['TROLL WOOL', 0x8fbb78],
             ['BRUNOST GAMMEL', 0xc4884e], ['NORDKAP STOCKFISCH', 0x8aa8c4],
             ['SKI VOSS BINDUNGEN', 0x6f9ecc], ['KANELBOLLE BAKERI', 0xd6a06f]],
        // Rockies
        7:  [['COOPERS LIGHT', 0xd6b04a], ['BIG SKY JERKY', 0xcc7a4e],
             ['ROCKY PEAK COLA', 0xcc6060], ['DENVER STEAKS', 0xd0925c],
             ['ASPEN BOOT CO.', 0x9aa8b8], ['YELLOWSTONE BOURBON', 0xc49a58],
             ['POWDER PASS DINER', 0x74b6c9], ['GRIZZLY TRAIL MIX', 0x8fae70]],
        // British Columbia
        8:  [['MAPLE GOLD SIRUP', 0xd6a54e], ['TOM HORTON COFFEE', 0xcc6a6a],
             ['MOOSEBACK ALE', 0x8fbb70], ['POUTINE BAR', 0x6fb0cc],
             ['PACIFIC SMOKED LAX', 0xd48f9a], ['CEDAR LODGE SAUNA', 0xb0865e],
             ['SEA-TO-SKY OUTFIT', 0x7fa8c4], ['ICEFIELD BOTTLED', 0x86c4c0]],
        // Patagonien
        9:  [['YERBA MATE ANDINA', 0x8fbb6a], ['MALBEC PATAGONIA', 0xa8709a],
             ['QUILMAS CERVEZA', 0x6fa8cc], ['DULCE DE LECHE', 0xd6a552],
             ['ASADO DEL VIENTO', 0xc4705e], ['LANA DE GUANACO', 0xc0a884],
             ['REFUGIO AUSTRAL', 0x74bcc4], ['ALFAJOR DEL SUR', 0xd08f7a]],
        // Hokkaidō
        10: [['SAPPARO BEER', 0xd6b45e], ['POCKI STICKS', 0xd4809e],
             ['HOKKAIDO MILK', 0x8fc4d4], ['YUKI RAMEN', 0xd08a58],
             ['MATCHA NO MORI', 0x8fbb78], ['ONSEN YUKIGUNI', 0xb894c4],
             ['NISEKO POWDER CO.', 0x7fa8cc], ['KANI KING KRABBE', 0xcc6f6f]]
    };
    let _adSeq = 0;
    /**
     * Nächstes Banner — jede große Anlage bekommt ein anderes.
     * Die Liste wird EINMAL je Spiel durchmischt, damit nicht immer dieselbe
     * Reihenfolge erscheint, danach reihum durchlaufen: so wiederholt sich
     * erst ab der neunten Anlage etwas.
     */
    let _adOrder = null;
    const nextNeonAd = () => {
        if (!_adOrder) {
            _adOrder = (LEVEL_BRANDS[levelNo] || LEVEL_BRANDS[1]).slice();
            for (let i = _adOrder.length - 1; i > 0; i--) {
                const j = (Math.random() * (i + 1)) | 0;
                [_adOrder[i], _adOrder[j]] = [_adOrder[j], _adOrder[i]];
            }
        }
        const [text, color] = _adOrder[_adSeq++ % _adOrder.length];
        // Zweitfarbe leicht versetzt aus derselben Familie — nie knallbunt.
        const c2 = ((color >> 16 & 255) * 0.75 << 16)
                 | ((color >> 8 & 255) * 0.85 << 8)
                 | ((color & 255) * 1.0 | 0);
        return { text, color, color2: c2 & 0xffffff };
    };
    const levelAd = LEVEL_ADS[levelNo] || LEVEL_ADS[1];
    const liftOpts = { cabinLook: level?.id, adText: levelAd.text, adBg: levelAd.bg, adColor: 0xffffff,
        groundFn: (wx, wz) => yAtSmooth((wx + half) / tile, (wz + half) / tile) };      // Schleppbügel und ihre Fahrer richten sich nach dem Boden
    /**
     * Bodenhöhen entlang einer Lifttrasse: dicht abgetastet (rund jede Kachel), dazu in `hi` der Höchstwert quer
     * über die Breite der Fahrspur. An `hi` richtet sich die Seilhöhe aus – so taucht nichts in eine Kuppe ein.
     */
    const liftSamples = (g0x, g0y, g1x, g1y) => {
        const L = Math.hypot(g1x - g0x, g1y - g0y) || 1, n = Math.max(8, Math.round(L * 1.25));
        const px = -(g1y - g0y) / L, py = (g1x - g0x) / L;
        const ys = [], hi = [];
        for (let i = 0; i <= n; i++) {
            const t = i / n, gx = g0x + (g1x - g0x) * t, gy = g0y + (g1y - g0y) * t;
            const c = yAtSmooth(gx, gy);
            let m = c;
            for (const o of [-1.5, -0.75, 0.75, 1.5]) m = Math.max(m, yAtSmooth(gx + px * o / tile, gy + py * o / tile));
            ys.push(c); hi.push(m);
        }
        ys.hi = hi;
        return ys;
    };
    const fleet = LEVEL_FLEET[levelNo] || LEVEL_FLEET[1];
    const SNOWCAT_COLOR = fleet.cat;
    MATS.cabinR.color.setHex(fleet.a);
    MATS.cabinB.color.setHex(fleet.b);
    // Pistenraupen-Kapazität aus den gebauten Garagen (1er/2er/4er)
    const catCapacity = () => built.garage + built.garage2 * 2 + built.garage4 * 4
        + built.garage5_1 + built.garage5_2 * 2 + built.garage5_4 * 4
        + built.garage6_1 + built.garage6_2 * 2 + built.garage6_4 * 4;
    /** Windenraupen (Pistenbär 600): die größte Klasse. */
    const cat600Count = () => built.garage6_1 + built.garage6_2 * 2 + built.garage6_4 * 4;
    // Wie viele davon sind große 500er? (walzen breiter und schneller)
    const cat500Count = () => built.garage5_1 + built.garage5_2 * 2 + built.garage5_4 * 4;
    let garagePos = null;   // Standort der zuletzt gebauten Garage (Ausfahrt der Raupen)
    let catPending = 0;     // Raupen, deren Garage noch im Bau ist
    let garageReady = false; // Garage fertig gebaut? Vorher fährt nichts heraus
    let vehAvoid = null;    // Umfahrung für Raupe UND Skidoo (Wald/Fels/Wasser)
    let sledDrive = null;   // Fahrmodell des Skidoos (wird mit der Raupe definiert)
    let searchDrive = null;  // dasselbe für den Lawinen-Suchtrupp, schneller
    let sledCanReach = null; // Erreichbarkeitsprüfung fürs Skidoo (Pfadsuche)
    let _dbgCars = null;     // nur für Tests: Anreise-Fahrzeuge
    let _dbgWalkers = null;  // nur für Tests: Anreise-Fußgänger
    const emitStats = () => { if (onStats) onStats(getStats()); };
    // ===== SPIELSTAND (früh deklariert: die Bildschleife zählt die Spielzeit von Anfang an) =====
    // Gespeichert wird nicht die Szene, sondern was der Spieler getan hat: jede Bauaktion
    // in ihrer Reihenfolge, dazu Kontostand und Kennzahlen (siehe getSave / loadSave unten).
    // Beim Laden werden die Aktionen auf dem frisch erzeugten Gelände noch einmal
    // ausgeführt – ohne Bauzeit und ohne Kosten. Wer eine neue Bauaktion ergänzt, muss sie
    // hier vormerken (logAction) und in loadSave nachspielen, sonst fehlt sie nach dem Laden.
    const saveLog = [];
    let replaying = false;             // gerade wird ein Spielstand nachgebaut
    let onSaveChange = null;           // meldet dem HUD: es gibt etwas zu sichern
    let playSeconds = 0;               // gespielte Zeit in diesem Gebiet
    const logAction = (a) => { if (replaying) return; saveLog.push(a); if (onSaveChange) onSaveChange(); };
    // ===== ÖKONOMIE-SIMULATION =====
    let eventBoost = 1;                   // Gästezustrom während eines Ereignisses (siehe eventTick)
    const sim = { served: 0, active: 0, revenue: 0, satisfaction: 78, timeAcc: 0, dayProfit: 0, bestDayProfit: 0, dayAcc: 0, dayRevenue: 0, dayCost: 0, carActive: 0, carGuestsToday: 0, groom: 85 };
    // ===== LANGLAUF =====
    // Loipen sind keine Gäste-Routen (kein Lift, keine Abfahrt): sie haben eigene Läufer (Loipe3D.js).
    // Gebaut werden sie mit dem Pistenwerkzeug in der Breite 'loipe'; jede Ankunft eines Läufers am
    // Loipenende bringt eine kleine Loipengebühr.
    let dayNow = 1;                       // Tageslicht 0…1 (aus der Himmelsrechnung), für die Langläufer
    let catList = null;                   // die selbstfahrenden Pistenraupen (Hindernisse beim Selbstfahren)
    let plumeSpots = [];                  // Gipfelpunkte für die Schneefahnen (Atmo3D)
    const LOIPE_RGB = [0.16, 0.60, 0.56], LOIPE_HEX = 0x2a9d8f, LOIPE_FEE = 4;
    const loipen = createLoipen({
        scene, posAt: (gx, gy) => worldPosSmooth(gx, gy), hasSnowAt: (gx, gy) => hasSnowAt(gx, gy),
        onLap: () => { money += LOIPE_FEE; sim.revenue += LOIPE_FEE; sim.dayRevenue += LOIPE_FEE; }
    });
    // Rodelbahnen: echte Pisten in der Breite 'rodel' (buildPistePath) – die Gäste fahren mit dem Lift hinauf und rodeln
    // hinunter. Tore, Banden, Laternen und der Schlitten kommen aus Rodel3D.js; je Abfahrt eine kleine Leihgebühr.
    const RODEL_RGB = [0.62, 0.40, 0.20], RODEL_HEX = 0x9a6a34, RODEL_FEE = 9, SLED_DROP = 0.3;
    const rodel = createRodel({ posAt: (gx, gy) => worldPosSmooth(gx, gy) });
    // ===== ÖKONOMIE (Konzept aus dem 2D-Spiel übernommen) =====
    // Globaler Skipass-Preis (Kasse), einstellbar 50%..200% der Basis
    const eco = { baseSkiPass: 85, skiPass: null, ad: { id: null, daysLeft: 0 } };  // null = Basispreis
    const skiPassPrice = () => (eco.skiPass ?? eco.baseSkiPass);
    // ===== WERBEKAMPAGNEN =====
    // An der Kasse lässt sich eine Kampagne für die nächsten zwei Monate
    // buchen. Sie kostet einmalig und hebt so lange den Zustrom. Ein
    // Spieltag entspricht 30 s (siehe sim.dayAcc), zwei Monate sind hier
    // 60 Spieltage.
    const AD_DAYS = 60;
    const AD_PACKAGES = [
        { id: 'flyer', icon: '📄', name: 'Flyer & Aushänge',
          desc: 'Plakate in den Nachbarorten. Ein paar Tagesgäste mehr.',
          cost: 12000,  boost: 0.12 },
        { id: 'radio', icon: '📻', name: 'Radio & Zeitung',
          desc: 'Regionale Spots und Anzeigen. Spürbar mehr Zulauf.',
          cost: 38000,  boost: 0.30 },
        { id: 'tv', icon: '📺', name: 'TV-Kampagne',
          desc: 'Werbespot zur besten Sendezeit. Deutlich mehr Gäste.',
          cost: 95000,  boost: 0.62 },
        { id: 'global', icon: '🌍', name: 'Internationale Kampagne',
          desc: 'Reiseportale, Influencer, Messeauftritte. Der große Ansturm.',
          cost: 220000, boost: 1.15 }
    ];
    /** Aktueller Werbefaktor auf den Gästezustrom (1 = keine Kampagne). */
    const adBoost = () => {
        if (!eco.ad || eco.ad.daysLeft <= 0) return 1;
        const pk = AD_PACKAGES.find(a => a.id === eco.ad.id);
        if (!pk) return 1;
        // Die Wirkung läuft zum Ende hin aus, statt schlagartig abzureissen.
        const fade = Math.min(1, eco.ad.daysLeft / 8);
        return 1 + pk.boost * (0.55 + 0.45 * fade);
    };
    // ===== DER RIVALE =====
    // Falk Protzmann (Regeln in engine/rivalGame.js, Texte in constants/rival.js, Turm in Rival3D.js, Duell in Duel3D.js + SkiRun.js).
    // Er zieht Gäste ab (`guestF` im Zustrom), macht Züge, auf die der Spieler im HUD antwortet, und fährt gegen ihn. Nur in der Kampagne.
    const RIV_KEY = (() => { try { const u = localStorage.getItem('mt.user'); return u ? 'mt.rival:' + u : 'mt.rival'; } catch { return 'mt.rival'; } })();
    let onRival = null, rivShown = '', rivTower = null, rivTried = false, rivTowns = null, rivNet = null, valDecor = null, outRoad = null, valEntries = [], valTowns = [], valRoadAt = null;      // outRoad = wo und wohin die Zufahrt das Startgebiet verlässt
    const rivHubs = [];                                          // seine Standorte: { at, site, first, len }
    const rivalGame = createRival({
        levelId: level && !level.isSandbox ? level.id : '', idx: Number.isFinite(level?.index) ? level.index : 0, last: level?.id === 'japan',
        rec: (() => { try { return JSON.parse(localStorage.getItem(RIV_KEY) || 'null'); } catch { return null; } })(),
        env: {
            money: () => money, pay: (n) => { money += n; if (onMoney) onMoney(money); },
            attract: () => sim.attract || 0, reput: () => sim.reput || 0, laune: () => sim.satisfaction,
            addReput: (d) => { sim.reput = Math.max(0, Math.min(1, (sim.reput || 0) + d)); },
            addMood: (d) => { sim.satisfaction = Math.max(20, Math.min(100, sim.satisfaction + d)); },
            addGroom: (d) => { for (const bed of pisteBeds) if (bed.groom && !bed.noWear) for (let k = 0; k < bed.groom.length; k++) bed.groom[k] = Math.max(0, Math.min(1, bed.groom[k] + d)); },
            breakLift: () => { if (breakdown) return ''; const l = guestRoutes.filter(r => r.kind === 'lift' && r.model && !r.broken); const L = l[Math.floor(Math.random() * l.length)]; if (!L) return ''; startBreakdown(L, 'rival'); return L.name || 'Bahn'; },
            running: () => sim.active >= 8 && guestRoutes.some(r => r.kind === 'lift') && guestRoutes.some(r => r.kind === 'piste'),
            canDuel: () => !!duelRoute(),
            /** Wie gut dein Gebiet einen Wunsch der Orte erfüllt (0 … 1), siehe TOWN_KINDS. */
            fit: (k) => {
                const soft = (n, h) => 1 - Math.exp(-n / h), L = 1 + (level?.index || 0) * 0.12;
                if (k === 'groom') return Math.max(0, Math.min(1, ((sim.groom ?? 50) - 25) / 60));
                if (k === 'price') return Math.max(0, Math.min(1, 0.5 + (1 - passRatio()) * 1.3));
                if (k === 'apres') return soft(totalGastro() + totalNight() * 1.6, 7 * L);
                if (k === 'choice') return soft(guestRoutes.filter(r => r.kind === 'lift').length + guestRoutes.filter(r => r.kind === 'piste').length * 0.8, 6.5 * L);
                if (k === 'action') return soft(built.kicker * 1.5 + built.halfpipe * 2 + built.funpark_s + built.funpark * 1.6 + built.funpark_l * 2.4 + built.racecourse + built.skijump * 2 + built.eisbahn + built.paraglide + guestRoutes.filter(r => r.rodel).length * 1.5, 3 * L);
                return 0.5;
            },
            hub: (n) => !!rivHubs[n],
            openHub: () => rivalNear(),
            /** Grund eines Ortes: zu haben? Kaufen – du (`buyTown`) oder er (`hisTown`). */
            townLand: (i) => { const p = LAND_V + i; return valTowns[i] && !landOwned[p] && !landHis[p] && landArea[p] ? { price: landPrice(p), can: landBuyable(p) } : null; },
            peak: () => (LAND_P && !rivalGame.state.gone ? { name: world.valley.peak.name, price: landPrice(LAND_P), can: landBuyable(LAND_P), free: peakFree() } : null),
            peakTo: (to, gain = 0) => peakTo(to, gain),
            buyTown: (i) => { buyLand(LAND_V + i, true); }, hisTown: (i) => { landHis[LAND_V + i] = 1; const S = rivalGame.state; S.land9 = [...(S.land9 || []), i]; townOwners(); landChanged(); },
            news: (tone, text, at) => { radio.wait = Math.max(radio.wait, 12); if (onRadio) onRadio({ id: 'tal', tone, text, who: 'boss', at: { x: at.x, z: at.z } }); },
            say: (tone, text, face) => { radio.wait = Math.max(radio.wait, 16); if (onRadio) onRadio({ id: 'rival', tone, text, who: 'rival', face }); },
            changed: () => { rivalTell(); try { localStorage.setItem(RIV_KEY, JSON.stringify(rivalGame.rec)); } catch { /* privater Modus */ } if (onSaveChange && !replaying) onSaveChange(); }
        }
    });
    const rivalTell = () => { if (!onRival) return; const w = rivalGame.view(), k = JSON.stringify(w); if (k !== rivShown) { rivShown = k; onRival(w); } };
    /** Die längste Piste (ohne Rodelbahnen) als Duellstrecke, höchstens rund 360 Einheiten; `null` = keine lang genug. */
    function duelRoute() {
        let best = null, bl = 34;
        for (const r of guestRoutes) if (r.kind === 'piste' && !r.rodel && r.path && r.path.length > 12) { let n = 0; for (let i = 1; i < r.path.length; i++) n += Math.hypot(r.path[i].gx - r.path[i - 1].gx, r.path[i].gy - r.path[i - 1].gy); if (n * tile > bl) { bl = n * tile; best = r; } }
        return best;
    }
    function startDuel(stake) {
        const r = duelRoute(); if (!r) return false;
        const pts = []; let n = 0;
        for (let i = 1; i < r.path.length - 1 && n < 360; i++) { const p = worldPosSmooth(r.path[i].gx, r.path[i].gy), a = pts[pts.length - 1]; if (a) n += Math.hypot(p.x - a.x, p.z - a.z); pts.push({ x: p.x, z: p.z }); }
        if (!skiRun.active()) {
            clearTools(); let why = 'x';
            for (let i = 4; i < Math.min(pts.length - 4, 26) && why; i += 3) why = skiRun.start(pts[i].x, pts[i].z, { th: Math.atan2(pts[i + 2].x - pts[i].x, pts[i + 2].z - pts[i].z), drop: 0.05 });
            if (why) return false;
            skiPick = false; orbit.setEnabled(false);
        }
        const ok = skiRun.startDuel({ pts, stake, skill: rivalGame.skill(), name: r.name || 'Deine längste Piste' });
        if (!ok) stopSki();
        return ok;
    }
    /**
     * Das Tal: Orte, Talstraße, Stichstraßen – und auf der anderen Seite sein Gebiet (engine/valleyLand.js, engine/valleyRoads.js). Alles steht
     * ab dem Laden fest; von ihm sieht man etwas, sobald er sich gemeldet hat. Er hat drei Standorte auf SEINEM Berg gegenüber, der so groß
     * ist wie deiner. Gespeichert wird nur die Lage (`state.geo.hubs`, `vl` im Stand), der Rest entsteht jedes Mal gleich daraus.
     */
    function valleySetup() {
        const V = world.valley, S = rivalGame.state, idx = level.index || 0, story = RIVAL_STORY[level.id], sd = surround.userData, H0 = V.H0;
        const inMap = (x, z) => Math.abs(x) <= half && Math.abs(z) <= half, Y = (x, z) => (inMap(x, z) ? surfaceAt(x, z) : sd.heightAt(x, z)), Yae = (a, e) => { const [x, z] = V.toXZ(a, e); return Y(x, z) ?? 0; };
        const wet = (x, z) => (inMap(x, z) ? isWaterAt((x + half) / tile, (z + half) / tile) : sd.wetAt(x, z)), wetAll = (x, z) => { if (wet(x, z)) return true; const [a, e] = V.toAE(x, z); return Math.abs(e - V.riverE(a)) < V.riverW(a) + 1; };
        const v = villages.find(q => q.main) || villages[0], hw = v ? worldPosSmooth(v.gx, v.gy) : { x: 0, z: 0 }, home = { x: hw.x, y: surfaceAt(hw.x, hw.z), z: hw.z };
        // Belegt durch seine Bahnen, Pisten und Häuser: Raster aus 3er-Zellen über seiner Seite, in Talkoordinaten
        const MA = H0 + 60, NA = Math.ceil(MA * 2 / 3) + 1, NE = Math.ceil((V.INS + 60) / 3), mask = new Uint8Array(NA * NE), ca = (a) => Math.floor((a + MA) / 3), ce = (e) => Math.floor((e - V.FAR + 20) / 3);
        const mark = (x, z, r) => { const [a, e] = V.toAE(x, z); for (let j = ce(e - r); j <= ce(e + r); j++) for (let i = ca(a - r); i <= ca(a + r); i++) if (i >= 0 && j >= 0 && i < NA && j < NE && Math.hypot(i * 3 + 1.5 - MA - a, j * 3 + 1.5 + V.FAR - 20 - e) < r + 1.5) mask[j * NA + i] = 1; };
        const busyAE = (a, e) => { const i = ca(a), j = ce(e); return i >= 0 && j >= 0 && i < NA && j < NE && !!mask[j * NA + i]; }, busy = (x, z) => busyAE(...V.toAE(x, z)), allow = (x, z) => V.his(x, z) && !busy(x, z);
        // `box` = [x0, z0, x1, z1]: nur dort wird gesucht. Ohne ihn ging jeder Bauabschnitt des Rivalen alle 75.000 Bäume durch –
        // ein Ruckler von rund 100 ms, etwa einmal je Minute. Die Standorte (x, z) werden dafür einmal je Wald gemerkt.
        const cut = (hit, box = null) => {
            sd.cutTrees(hit, box);
            for (const w of [forest, forestBelt]) {
                const S0 = w && w.userData.spots; if (!S0) continue;
                let P = w.userData._xz;
                if (!P || P.length !== S0.length * 2) { P = w.userData._xz = new Float32Array(S0.length * 2); for (let i = 0; i < S0.length; i++) { const q = w.userData.posOf(S0[i].gx, S0[i].gy); P[i * 2] = q[0]; P[i * 2 + 1] = q[2]; } }
                for (let i = 0; i < S0.length; i++) {
                    const x = P[i * 2], z = P[i * 2 + 1];
                    if (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3])) continue;
                    if (!S0[i].cut && hit(x, z)) cutTree(S0[i], w);
                }
            }
        };
        const claim = (x, z, r) => { const gx = (x + half) / tile, gy = (z + half) / tile; for (let y = Math.floor(gy - r); y <= gy + r; y++) for (let q = Math.floor(gx - r); q <= gx + r; q++) if (q >= 0 && y >= 0 && q < gridSize && y < gridSize && Math.hypot(q - gx, y - gy) <= r && occGrid[y * gridSize + q] === OCC_FREE) { occGrid[y * gridSize + q] = OCC_BUILD; occOwner.set(q + ',' + y, 'tal'); } };
        // ----- Sein Gebiet: drei Standorte nebeneinander am Fuß seines Bergs -----
        const lots = [];
        if (story) {
            // Lagen aus der Zeit vor dem Tal (geo.v < 3) gelten nicht mehr; was er gebaut hat, behält er
            const geo = S.geo && S.geo.v === 3 && (S.geo.f === 2) === !V.old && Array.isArray(S.geo.hubs) ? S.geo : { v: 3, ...(V.old ? {} : { f: 2 }), hubs: [] }; S.geo = geo;
            const main = V.toAE(home.x, home.z)[0], side = main > 0 ? -1 : 1, goal = [main * 0.4, side * H0 * 0.58, -side * H0 * 0.62];
            for (let n = 0; n < 3; n++) {
                if (!geo.hubs[n]) {
                    const [gx, gz] = V.toXZ(goal[n], V.FAR - 20), t = { x: gx, y: Y(gx, gz) ?? 0, z: gz };
                    const spots = rivalSpots({ heightAt: Y, home: t, water: wetAll, allow, r0: 0, r1: H0 + V.FAR + V.INS, view: n ? 0 : 1, pull: 0.32, away: rivHubs.map(h => ({ ...h.at, r: 105 })) }), tried = [], up = (c) => c.y - V.floorAt(V.toAE(c.x, c.z)[0]) * hScale;
                    spots.sort((p, q) => Math.max(0, Math.ceil((up(p) - 16) / 8)) - Math.max(0, Math.ceil((up(q) - 16) / 8)));      // unten am Fuß zuerst – hoch oben bräuchte die Straße ein riesiges Viadukt
                    let bst = null, bn = 0, full = 0;
                    for (const c of spots) {
                        if (tried.length >= 9 || full >= 3) break; if (tried.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 42)) continue; tried.push(c);
                        const o = { at: { x: c.x, y: c.y, z: c.z, free: n > 0 }, heightAt: Y, home, water: wetAll, allow }; if (planResort({ ...o, quick: true }).lifts.length < 2) continue;
                        full++; const P = planResort(o), k = P.lifts.length + P.pistes.filter(Boolean).length; if (k > bn && P.lifts.length > 1) { bn = k; bst = c; } if (P.lifts.length >= 3 && k >= 6) break;
                    }
                    if (!bst) break; geo.hubs[n] = { x: bst.x, y: bst.y, z: bst.z, yaw: bst.yaw };
                }
                const q = geo.hubs[n]; q.y = Y(q.x, q.z) ?? q.y; const at = { x: q.x, y: q.y, z: q.z, free: n > 0 }, parts = RIVAL_SITE.filter(e => e.hub === n);
                if (!n) { rivTower = makeRivalTower(story.resort); rivTower.position.set(q.x, q.y, q.z); rivTower.rotation.y = q.yaw; rivTower.scale.setScalar(1.25); rivTower.userData.at = q; rivTower.userData.setStage(rivalGame.stage()); scene.add(rivTower); nightLit.push(rivTower); cut((x, z) => Math.hypot(x - q.x, z - q.z) < 17); }
                const site = createRivalResort({ at, heightAt: Y, home, water: wetAll, allow, parts, tower: rivTower, pisteMat, liftOpts, cut, dress: applyGlassEnv, claim: () => {} });
                scene.add(site); nightLit.push(site); rivHubs.push({ at, site, parts, first: RIVAL_SITE.findIndex(e => e.hub === n), len: parts.length });
                const P = site.userData.plan; mark(q.x, q.z, n ? 6 : 20); for (const h of site.userData.sites) mark(h.x, h.z, h.r);
                for (const l of P.lifts) for (let i = 0; i <= 60; i++) mark(l.a.x + (l.b.x - l.a.x) * i / 60, l.a.z + (l.b.z - l.a.z) * i / 60, i % 60 ? 5 : 9);
                for (const p of P.pistes) if (p) for (const c of p.pts) mark(c.x, c.z, 5);
            }
            S.end = rivHubs.reduce((n, h) => n + h.len, 0); S.hub = Math.max(1, Math.min(S.hub, rivHubs.length || 1));
            // je Standort ein Parkplatz auf der Talseite
            for (const h of rivHubs) {
                const [a0, e0] = V.toAE(h.at.x, h.at.z); let b = null;
                for (let k = 0; k < 270; k++) { const w = -Math.PI / 2 + (k % 2 ? 1 : -1) * Math.floor((k % 30 + 1) / 2) * 0.2, r = 26 + Math.floor(k / 30) * 7, a = a0 + Math.cos(w) * r, e = e0 + Math.sin(w) * r, y = Yae(a, e); let m = 0; for (let i = 0; i < 8; i++) { const pa = a + Math.cos(i * 0.785) * 9, pe = e + Math.sin(i * 0.785) * 9; if (busyAE(pa, pe) || pe < V.FAR + 8 || wetAll(...V.toXZ(pa, pe))) m += 50; m = Math.max(m, Math.abs(Yae(pa, pe) - y)); } const s = m + r * 0.05 + Math.max(0, y - V.floorAt(a) * hScale - 0.13 * (e - V.roadE(a))) * 1.5; if (!b || s < b.s) b = { a, e, s }; }
                lots.push(b);
            }
        }
        // ----- Straßen: Talstraße, deine Einfahrten, seine Parkplätze -----
        const net = planValleyNet({ V, entries: valEntries, lots, H: Yae, block: (a, e) => e > V.FAR && busyAE(a, e) });
        lots.forEach((l, i) => {                                           // der Platz schließt an das Ende der Straße an, in deren Richtung gedreht
            const c = net.chains.find(q => q.a === net.his[i]), o = c.pts[0], n2 = c.pts[1]; l.yaw = Math.atan2(o.x - n2.x, o.z - n2.z); l.x = o.x + Math.sin(l.yaw) * 5; l.z = o.z + Math.cos(l.yaw) * 5;
            let hi = -1e9; for (const p of [-8, 0, 8]) for (const q of [-5, 0, 5]) hi = Math.max(hi, Y(l.x + Math.cos(l.yaw) * p + Math.sin(l.yaw) * q, l.z - Math.sin(l.yaw) * p + Math.cos(l.yaw) * q) ?? -1e9); l.y = hi + 0.22;
        });
        const names = TOWNS[level.id] || [], KN = Object.keys(TOWN_KINDS), T = V.towns.map((t, i) => { const [x, z] = V.toXZ(t.a, t.e); return { x, z, a: t.a, name: names[i] || `Ort ${i + 1}`, big: 1 + (i * 2 + idx) % 3, kind: KN[(i + idx) % KN.length] }; }); for (const t of T) t.label = townLabel(level.id, t.kind);
        rivNet = createNet({ net, heightAt: Y, wet, mats: { road: roadMat, line: roadLineMat, bank: bankMat() }, big: T.map(t => t.big), lots }); scene.add(rivNet); nightLit.push(rivNet);
        // Galerien: hier geht die Stichstraße in die Straße deines Gebiets über
        for (const [i, nd] of net.me.entries()) { const p = net.at(nd), g = makeGallery(), q = net.chains.find(c => c.a === nd).pts[1], yaw = Math.atan2(q.x - p.x, q.z - p.z), ux = Math.sin(yaw), uz = Math.cos(yaw), y1 = Y(p.x + ux * 6, p.z + uz * 6), y0 = Y(p.x - ux * 6, p.z - uz * 6); g.rotation.set(-Math.atan2(y1 - y0, 12), yaw, 0, 'YXZ'); g.position.set(p.x, (y0 + y1) / 2 + 0.1, p.z); scene.add(g); claim(p.x, p.z, 5); valEntries[i].p = [Math.round(p.x), Math.round(p.z)]; }
        const hash = new Map(), hk = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
        for (const c of rivNet.userData.chains) for (const q of c.P) { const k = hk(q.x, q.z); (hash.get(k) || hash.set(k, []).get(k)).push(q); }
        const nearRoad = (x, z, r) => { let b = null, bd = r * r; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const q of hash.get(hk(x + a * 8, z + c * 8)) || []) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = q; } } return b; }, onRoad = (x, z, r) => !!nearRoad(x, z, r);
        /** Fahrbahnhöhe an einem Weltpunkt, `null` neben der Straße. */
        valRoadAt = (x, z) => { for (const t of T) if (Math.hypot(t.x - x, t.z - z) < 7) return t.y; const q = nearRoad(x, z, 2.5); return q ? q.y : null; };
        cut((x, z) => (onRoad(x, z, 5.5) && !net.tunnel(x, z)) || lots.some(l => Math.hypot(x - l.x, z - l.z) < 12));
        for (const c of rivNet.userData.chains) for (const q of c.P) if (inMap(q.x, q.z)) claim(q.x, q.z, q.tun ? 9 : 2.7);
        for (const t of T) claim(t.x, t.z, 27);
        for (let a = -half - 60; a <= half + 60; a += 6) { const [x, z] = V.toXZ(a, V.riverE(a)); cut((px, pz) => Math.abs(px - x) + Math.abs(pz - z) < 4, [x - 4, z - 4, x + 4, z + 4]); if (a > -half - 54) a += 60; }
        { const L = [...rivNet.userData.lines().flat().map(q => [q[0], q[1], 34]), ...T.map(t => [t.x, t.z, 75])]; sd.hideVillages((x, z) => V.mask(x, z) > 0.4 || L.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[2] ** 2)); }
        T.forEach((t, i) => { t.y = rivNet.userData.townY(i); });
        rivTowns = createTowns({ towns: T.map((t, i) => ({ ...t, seed: i * 31 + 7 + idx * 5, form: (i + idx) % 3 })), heightAt: Y, cut, onRoad, levelId: level.id, axis: V.west ? Math.PI / 2 : 0 }); scene.add(rivTowns); rivTowns.userData.show(!!rivalGame.state.met); nightLit.push(rivTowns); applyGlassEnv(rivTowns); valTowns = T;
        const taken = (x, z, r) => { if (!inMap(x, z)) return false; for (let k = 0; k < 9; k++) { const q = k ? r : 0, gx = Math.round((x + Math.cos(k * 0.785) * q + half) / tile), gy = Math.round((z + Math.sin(k * 0.785) * q + half) / tile); if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) continue; const oc = occGrid[gy * gridSize + gx]; if ((oc === OCC_BUILD || oc === OCC_ROAD) && occOwner.get(gx + ',' + gy) !== 'tal') return true; } return false; };
        valDecor = createValleyDecor({ V, net: rivNet.userData, towns: T, heightAt: Y, wet, onRoad, taken, cut, tint: 0x3f86c8, seed: idx + 1 }); scene.add(valDecor);
        // Entfernungen auf der Straße, auf eine feste Spanne gebracht: es zählt, wer von beiden näher liegt, nicht wie groß die Karte ist
        if (story && rivHubs.length) rivalGame.tal.set(T.map((t, i) => { const d = rivNet.userData.dist(i), f = d.me / (d.me + d.his || 1); return { name: t.name, big: t.big, kind: t.kind, label: t.label, x: t.x, z: t.z, v0: Math.round((0.5 - f) * 50), dMe: 120 + f * 320, dHis: 90 + (1 - f) * 300, d0: 90 + (1 - f) * 300 }; }), S.tal || []);
        // Der umkämpfte Gipfel am Talende
        if (V.peak) { const [x, z] = V.toXZ(V.peak.a, V.peak.e), y = Y(x, z), [vx, vz] = V.toXZ(V.peak.a - V.peak.up * 60, V.peak.e); peakMark = makePeakMark({ name: V.peak.name, yaw: Math.atan2(vx - x, vz - z), ground: (dx, dz) => { const c = Math.cos(peakMark?.children[0].rotation.y || 0), s = Math.sin(peakMark?.children[0].rotation.y || 0); return Y(x + dx * c + dz * s, z - dx * s + dz * c) - y; } }); peakMark.position.set(x, y, z); scene.add(peakMark); nightLit.push(peakMark); claim(x, z, 2); }
        S.land9 = (Array.isArray(S.land9) ? S.land9 : []).filter(i => i < T.length); for (const i of S.land9) if (!S.gone && !landOwned[LAND_V + i]) landHis[LAND_V + i] = 1;
        peakSync(); townOwners(); rivalNear(); landChanged();
    }
    let peakMark = null;
    /** Hat der Spieler am Streitberg etwas gebaut? Dann kann er ihn nicht verkaufen. */
    const peakFree = () => { const on = (x, y) => landIdx(x, y) === LAND_P; return !placedBuildings.some(b => b.rec && on((b.rec.x + half) / tile, (b.rec.z + half) / tile)) && !guestRoutes.some(r => (r.path || [r.bottom, r.top]).some(p => p && on(p.gx, p.gy))) && !loipen.list().some(r => r.mid.some(p => on(p.gx, p.gy))); };
    /** Besitz des Streitbergs auf Karte, Fahne und Regeln übertragen: dein Kauf steht im Bauprotokoll, seiner in `state.pk`. */
    const peakSync = () => { if (!LAND_P) return; const S = rivalGame.state; if (landOwned[LAND_P]) S.pk = 1; else if (S.pk > 0 || S.gone) S.pk = 0; landHis[LAND_P] = S.pk < 0 ? 1 : 0; peakMark?.userData.setOwner(S.pk); };
    const peakTo = (to, gain = 0) => {
        if (!LAND_P) return false; if (to > 0) return buyLand(LAND_P, true);
        if (landOwned[LAND_P]) { landOwned[LAND_P] = 0; logAction({ a: 'ls', i: LAND_P }); if (gain) { money += gain; if (onMoney) onMoney(money); } }
        rivalGame.peakIs(to, world.valley.peak.name); peakSync(); landChanged(); return true;
    };
    /** Wem der Grund der Orte gehört (Grundstücke LAND_V …), an die Regeln melden. */
    const townOwners = () => { rivalGame.tal.towns.forEach((t, i) => { t.own = landOwned[LAND_V + i] ? 1 : landHis[LAND_V + i] ? -1 : 0; }); };
    /** Pacht je Spieltag für den Grund eines Ortes, der dir gehört. */
    const townRent = (i) => (valTowns[i] ? Math.round(1500 * valTowns[i].big * (1 + (level?.index || 0) * 0.3) / 100) * 100 : 0);
    const rivalNear = () => rivalGame.tal.near(t => Math.max(60, (t.d0 || 260) - 35 * (rivalGame.state.hub - 1)));      // jeder weitere Standort zieht stärker
    const gridAt = (x, z) => ({ gx: (x + half) / tile, gy: (z + half) / tile });
    /** Einmal nach dem Laden, noch hinter dem Ladebildschirm: Orte, Straßen und das Gebiet gegenüber. */
    const prepareValley = () => { if (rivTried || !surround || !world.valley) return; rivTried = true; const t0 = performance.now(); valleySetup(); if (import.meta.env.DEV) console.info(`[Tal] ${Math.round(performance.now() - t0)} ms, Damm bis ${rivNet.userData.big.toFixed(1)}, Einfahrten ${valEntries.length}, Standorte ${rivHubs.length}`); };
    let rentDay = null;
    function rivalTick(dt) {
        rivalGame.tick(dt, { day: sim.dayNo || 0, quiet: !!ev || !!cine || nightShow.busy() || !!avalanche || replaying || !!(skiRun && skiRun.active()) });
        const on = !!rivalGame.state.met, S = rivalGame.state;
        if (valTowns.length) { const d = sim.dayNo || 0; if (rentDay != null && d > rentDay) { let r = 0; for (let i = 0; i < valTowns.length; i++) if (landOwned[LAND_V + i]) r += townRent(i); if (r) { money += r * Math.min(5, d - rentDay); if (onMoney) onMoney(money); } } rentDay = d; }
        if (peakMark && S.gone && S.pk < 0) { S.pk = 0; peakSync(); }
        if (S.gone && landHis.some(Boolean)) { landHis.fill(0); S.land9 = []; townOwners(); landChanged(); }      // er ist weg, der Grund ist wieder frei
        if (rivNet) { const v = rivalGame.tal.view(), run = sim.active >= 1 && guestRoutes.some(r => r.kind === 'lift'); rivNet.userData.sync({ go: v.map(q => (on ? q.go / 100 : 1)), flow: on ? rivalGame.tal.flow() : 1, hubs: S.hub, bus: v.map(q => q.bus), lead: v.map(q => (on && !S.gone ? q.side : 1)), me: run, his: on && !S.gone && S.bau > 0 }); rivTowns.userData.show(on); }
        if (rivTower) {
            rivTower.visible = true; for (const h of rivHubs) h.site.visible = on;
            rivTower.userData.setStage(rivalGame.stage());
            const q = rivalGame.site();
            for (const h of rivHubs) h.site.userData.sync({ ...q, n: Math.max(0, Math.min(h.len, q.n - h.first)), prog: q.n >= h.first && q.n < h.first + h.len ? q.prog : 0, idle: q.n < h.first });
            if (rivTowns) rivTowns.userData.sync(rivalGame.tal.view());
        }
        rivalTell();
    }
    // ===== ANGEBOT UND NACHFRAGE =====
    // Was ein Skipass wert ist, hängt am Gebiet: `fairPass()` wächst mit Angebot und Pistenzustand (72…136 % des
    // Grundpreises). Die Nachfrage folgt dem Verhältnis Preis / angemessener Preis als steile S-Kurve: bis etwa zum
    // angemessenen Preis kommen fast alle, bei 145 % noch die Hälfte, ab dem Doppelten praktisch niemand mehr.
    // Billiger als angemessen bringt nur noch wenig zusätzliche Gäste.
    const fairPass = () => Math.round(eco.baseSkiPass * (0.85 + 0.75 * (sim.passValue ?? 0.3)));
    const passRatio = () => skiPassPrice() / fairPass();
    const passDemand = (r) => Math.min(1.12, (1 / (1 + Math.exp((r - 1.45) * 5))) / 0.905 * (1 + 0.2 * Math.max(0, 1 - r)));
    const skiPassAttract = () => Math.max(1, Math.round(passDemand(passRatio()) * 100));
    // Anreisen tun mehr, als am Ende kaufen: der Preis schreckt nur zum Teil schon vorher ab (`passArrive`), der Rest
    // entscheidet an der Kasse. `passBuyShare` ist der Anteil, dem der Preis recht ist (Grenzen der Gäste: 1,05…2,3 × angemessen).
    const passArrive = () => 0.3 + 0.7 * Math.min(1.12, passDemand(passRatio()));
    const passBuyShare = () => Math.max(0, Math.min(1, (2.25 - passRatio()) / 1.1));
    /** Höchstpreis, den dieser Gast für den Skipass zahlt (Sparfüchse weniger, Luxusgäste mehr, jeder etwas anders). */
    const passLimit = (g) => { if (!g.tol) g.tol = 1.3 + Math.random() * 0.5; return fairPass() * Math.pow(g.cat ? g.cat.mult : 1, 0.6) * g.tol; };
    // Protest: wer den Preis ablehnt, zieht mit einem Schild um die Kasse. Schilder sind wenige geteilte Bausteine.
    const PROTEST = { min: 5, stay: 75 };
    let protestKit = null;
    const protestSign = (k) => {
        if (!protestKit) {
            const tex = ['ZU TEUER!', 'FAIRE PREISE!', 'SKI FÜR ALLE!', 'ABZOCKE!'].map(txt => {
                const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
                c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#b3261e'; c.lineWidth = 10; c.strokeRect(5, 5, 246, 118);
                c.fillStyle = '#b3261e'; c.font = 'bold ' + (txt.length > 10 ? 34 : 44) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 128, 66);
                const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
            });
            protestKit = { tex, board: new THREE.PlaneGeometry(0.95, 0.48), stick: new THREE.BoxGeometry(0.05, 1.3, 0.05), wood: new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }) };
        }
        const grp = new THREE.Group();
        const st = new THREE.Mesh(protestKit.stick, protestKit.wood); st.position.set(0.22, 1.25, 0.1); grp.add(st);
        const bd = new THREE.Mesh(protestKit.board, protestKit.tex[k % protestKit.tex.length]); bd.position.set(0.22, 1.95, 0.1); grp.add(bd);
        return grp;
    };
    const endProtest = (g) => { if (g.sign) g.sign.visible = false; g.protest = null; if (g.state === 'protest') { g.state = null; g.prog = 0; } };
    // Gäste-Kategorien wie im 2D (priceMultiplier = Preistoleranz)
    const GUEST_CATS = [
        { icon: '💰', name: 'Sparfüchse',   mult: 0.7, color: '#22c55e' },
        { icon: '👨‍👩‍👧‍👦', name: 'Familien',  mult: 0.9, color: '#3b82f6' },
        { icon: '🏠', name: 'Mittelklasse', mult: 1.0, color: '#f59e0b' },
        { icon: '🥈', name: 'Premium',      mult: 1.3, color: '#94a3b8' },
        { icon: '💎', name: 'Luxus',        mult: 1.5, color: '#a855f7' }
    ];
    // Gästenamen (wie 2D guestNames.js)
    // Vornamen getrennt nach Geschlecht, damit Name und Portrait zusammenpassen
    const NAMES_M = ['Max','Felix','Leon','Lukas','Jonas','Noah','Elias','Finn','Paul','Ben','Tobias','Andreas','Klaus','Werner','Stefan','Jan'];
    const NAMES_F = ['Emma','Mia','Hannah','Sophia','Anna','Lena','Lea','Marie','Laura','Sophie','Petra','Sabine','Ute','Christine','Julia','Nina'];
    const GUEST_SURNAMES = ['Müller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner','Becker','Hoffmann','Koch','Bauer','Richter','Klein','Wolf','Braun','Lange'];
    // Ziele, die Gäste nach der Abfahrt ansteuern können
    const VISIT_TYPES = ['restaurant', 'imbiss', 'huette', 'bergrest', 'panorama', 'sterne',
        'hotel', 'hotel_pension', 'hotel_budget', 'hotel_mid', 'hotel_resort', 'hotel_lux', 'hotel_mega', 'chalet', 'chalet_s', 'chalet_l', 'chalet_lux',
        // (Funpark, Kicker, Halfpipe, Rennstrecke sind KEINE Besuchsziele mehr:
        //  sie liegen auf der Piste und werden nur in Fahrtrichtung durchfahren —
        //  niemand läuft dafür extra hin oder hoch.)
        'apres', 'partyzelt', 'disco', 'skybar', 'sauna', 'therme', 'eisbahn',
        // Toiletten sind ein vollwertiges Ziel — ohne sie in dieser Liste
        // wurden sie nie angesteuert und die Blase konnte nie geleert werden.
        'toilet'];
    const PARTY_TYPES = ['restaurant', 'imbiss', 'huette', 'bergrest', 'panorama', 'sterne', 'apres', 'partyzelt', 'disco', 'skybar', 'eisbahn'];
    // Anlagen, die in einer Richtung durchfahren werden und bei denen ein
    // Trick gezeigt wird — Funparks wie auch Kicker, Halfpipe, Rennstrecke.
    const RIDE_THROUGH = ['kicker', 'halfpipe', 'racecourse', 'race_sl', 'race_gs', 'race_dh'];
    // Laenge der Durchfahrt je Anlage (in Kacheln). Diese Anlagen werden
    // von oben nach unten durchfahren und richten sich in die Falllinie.
    const DIRECTED = { funpark_s: 7, funpark: 10, funpark_l: 14, kicker: 8, halfpipe: 20, racecourse: 84, skibridge: 10, skitunnel: 11, race_sl: COURSES.race_sl.len, race_gs: COURSES.race_gs.len, race_dh: COURSES.race_dh.len };
    const ANY_PISTE = { skibridge: true, skitunnel: true };          // gehen auf jeder Piste, nicht nur auf extrabreiten
    const isFunType = (t) => typeof t === 'string' && (t.startsWith('funpark') || RIDE_THROUGH.includes(t));
    // Verfügbare Gäste-Avatare (Dateien public/icons/guest_<key>.png).
    // Alle gerenderten Portraits — gemischt aus Gästen und Personal.
    // Bewusst gemischt: die Mehrheit sind ganz normale Typen, Kinder und
    // Senioren; die "schicken" Portraits tauchen nur vereinzelt auf.
    // Avatare nach Geschlecht getrennt — Alltagsgesichter doppelt gelistet,
    // damit sie häufiger erscheinen als die schicken Portraits.
    const AVATARS_M = [
        'm_schnauzer', 'm_brille', 'rentner', 'opa', 'm_board', 'sparfuchs', 'vater',
        'm_schnauzer', 'm_brille', 'rentner', 'opa', 'm_board', 'sparfuchs', 'vater',
        'junge', 'teen_m', 'kind',
        'skilehrer', 'skilehrer2', 'retter', 'retter2',
        'snowboarder', 'snowboarder2', 'premium', 'premium2', 'mittel', 'luxus', 'luxus2'
    ];
    const AVATARS_F = [
        'f_normal', 'f_brille', 'f_mittel', 'f_alt', 'f_braun', 'mutter',
        'f_normal', 'f_brille', 'f_mittel', 'f_alt', 'f_braun', 'mutter',
        'maedchen', 'teen_f', 'teen_board',
        'f_lehrerin',
        'f_jung', 'f_board', 'f_locken', 'f_luxus'
    ];
    // Kinder-Avatare: dazu passen kindliche Vornamen
    const KID_AVATARS = ['kind', 'junge', 'maedchen', 'teen_m', 'teen_f', 'teen_board'];
    const KID_NAMES_M = ['Tim', 'Nico', 'Jannik', 'Luis', 'Emil'];
    const KID_NAMES_F = ['Lina', 'Mila', 'Frieda', 'Ida', 'Nele'];
    const SLEEP_TYPES = ['hotel', 'hotel_pension', 'hotel_budget', 'hotel_mid', 'hotel_resort', 'hotel_lux', 'hotel_mega', 'chalet', 'chalet_s', 'chalet_l', 'chalet_lux', 'sauna', 'therme'];
    // Alle sichtbaren Personen sind anklickbar (Skifahrer, Flanierer, Auto-Gäste)
    const clickableGuests = [];
    const JACKET_HEX = ['#ef4444','#3b82f6','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#eab308'];
    const makeGuestProfile = (mesh) => {
        const cat = GUEST_CATS[(Math.random() * GUEST_CATS.length) | 0];
        const all = [['restaurant','🍽️ Restaurant'],['imbiss','🌭 Imbiss'],['hotel','🏨 Hotel'],['funpark','🏂 Funpark'],['skischool','🎿 Skischule'],['skirental','⛷️ Skiverleih'],['shop','🛍️ Sport-Shop']];
        const wishes = []; while (wishes.length < 3) { const w = all[(Math.random() * all.length) | 0]; if (!wishes.includes(w)) wishes.push(w); }
        // Erst Geschlecht + Avatar wählen, dann den passenden Vornamen dazu
        const female = Math.random() < 0.5;
        const avatar = (female ? AVATARS_F : AVATARS_M)[(Math.random() * (female ? AVATARS_F : AVATARS_M).length) | 0];
        const isKid = KID_AVATARS.includes(avatar);
        const firstPool = isKid ? (female ? KID_NAMES_F : KID_NAMES_M) : (female ? NAMES_F : NAMES_M);
        const g = {
            mesh, name: firstPool[(Math.random() * firstPool.length) | 0] + ' ' + GUEST_SURNAMES[(Math.random() * GUEST_SURNAMES.length) | 0],
            cat, mood: 55 + Math.random() * 40, spent: 0, seed: (Math.random() * 9999) | 0,
            jacketColor: JACKET_HEX[(Math.random() * JACKET_HEX.length) | 0],
            pantsColor: ['#475569','#1f2937','#334155','#0f172a'][(Math.random() * 4) | 0],
            helmetColor: ['#94a3b8','#f8fafc','#dc2626','#0ea5e9','#facc15'][(Math.random() * 5) | 0],
            hunger: Math.random() * 40, thirst: Math.random() * 40, bladder: Math.random() * 30,
            slopePref: ['blue','red','black'][(Math.random() * 3) | 0], wishes, doneWishes: [],
            trick: ['360°','Backflip','Method Grab','Big Air','Drift','Tail Grab'][(Math.random() * 6) | 0],
            passDays: 1 + ((Math.random() * 6) | 0), state: null,
            // Avatarbild passend zur Gästekategorie (Datei public/icons/guest_<key>.png)
            avatarKey: 'guest_' + avatar, female, isKid,
            // Wer auf dem Portrait ein Board trägt, fährt auch Snowboard
            isBoarder: /board/.test(avatar) || avatar === 'snowboarder' || avatar === 'snowboarder2'
        };
        // Ausrüstung passend zum Profilbild anlegen
        if (g.isBoarder && mesh.userData.setSnowboard) mesh.userData.setSnowboard(true);
        clickableGuests.push(g);
        return g;
    };
    // Appeal je Kategorie bei Preis-Verhältnis (2D-Formel)
    const catAppeal = (ratio) => GUEST_CATS.map(c => {
        const sens = 1.5 - c.mult;                                       // Sparfüchse reagieren stark
        const eff = Math.max(0.3, Math.min(1.3, 1 - (ratio - 1) * sens));
        return { icon: c.icon, name: c.name, color: c.color, pct: Math.round(Math.min(1, 0.8 * eff) * 100) };
    });
    function getStats() {
        return {
            money,
            liftCount: built.lift,
            // größte gebaute Bahn nach Plätzen je Fahrzeug, so wie das Baumenü sie nennt (stand früher fest auf 8:
            // das Ziel „Lift mit 12+ Personen" war damit unerfüllbar)
            maxLiftCapacity: guestRoutes.reduce((m, r) => (r.kind === 'lift' ? Math.max(m, LIFT_SEATS[r.liftKind] || r.cap || 1) : m), 0),
            gastroCount: totalGastro(),
            // selbst gebaute Loipen (die Runden am Biathlon-Schießstand entstehen von allein und zählen nicht); Maßstab wie bei den Pisten
            loipeKm: +(loipen.list().reduce((s, r) => s + (r.auto ? 0 : r.len), 0) * 0.02).toFixed(2),
            hotelBeds: Math.round(sim.beds || totalBeds()),
            bedsUsed: Math.round(sim.bedsUsed || 0),
            hotelFull: sim.hotelFull || 0,
            reput: Math.round((sim.reput || 0) * 100),
            shopCount: 0,
            totalGuestsServed: Math.round(sim.served),
            currentGuests: Math.round(sim.active + sim.carActive),
            totalRevenue: Math.round(sim.revenue),
            // Jeder gebaute Lift erschließt Pisten (grobe Aufteilung nach Schwierigkeit)
            pisteKmTotal: +(piste.total + built.lift * 0.6).toFixed(1),
            pisteKmBlue:  +(piste.blue + built.lift * 0.3).toFixed(1),
            pisteKmRed:   +(piste.red + built.lift * 0.2).toFixed(1),
            pisteKmBlack: +(piste.black + built.lift * 0.1).toFixed(1),
            pisteCount: built.lift + Math.round(piste.total),
            satisfaction: Math.round(sim.satisfaction),
            pisteCondition: Math.round(sim.groom),
            bestDailyProfit: Math.round(sim.bestDayProfit),
            upkeepLifts: Math.round(sim.upkeepLifts || 0), wages: Math.round(sim.wages || 0), passPrice: Math.round(skiPassPrice()), passFair: fairPass(),
            // Bediente Gäste verteilen sich auf die Aussichtspunkte (POI-Besucher)
            selfSkiM: sim.aSki || 0, selfLoipeM: sim.aLoipe || 0, selfGroomM: sim.aGroom || 0, selfRescues: sim.aRescue || 0,
            biathlonBest: sim.aBiath || 0, hockeyGoals: sim.aGoals || 0, gliderFlights: sim.aFlights || 0, gliderLoops: sim.aLoops || 0,
            trickPoints: sim.aTricks || 0, raceMedal: sim.aRace || 0, day: sim.dayNo || 0, compsHeld: sim.compWon || 0, compsJoined: sim.compJoin || 0, compTier: sim.compTop || 0, liftBroken: breakdown ? (breakdown.L.name || 'Bahn') : '',
            poiSummit: Math.floor(sim.served * 0.35),
            poiValley: Math.floor(sim.served * 0.3),
            poiLake:   Math.floor(sim.served * 0.3),
            // Beschneiung: Wasservorrat, Bedarf und aktuelles Wetter fürs HUD
            waterSupply: waterSupply(),
            waterNeed: waterNeed(),
            cannonCount: built.cannon_s + built.snowcannon + built.cannon_l,
            stranded: sim.stranded || 0,
            // Abgewiesene Autos (Parkplätze voll) — Warnung, solange es
            // in den letzten 40 s vorkam
            parkingFull: (sim.parkingRejectT != null && (sim._tNow - sim.parkingRejectT) < 40)
                ? (sim.parkingRejects || 0) : 0,
            injuredCount: sim.injuredCount || 0,
            grumpy: sim.grumpy || 0,
            mood: sim.mood != null ? sim.mood : 100,
            reservoirCount: built.reservoir + built.reservoir_l,
            // Während einer Bö übernimmt die Wetteranzeige kurz — so sieht
            // man auch im HUD, warum plötzlich alles flattert.
            weatherName: (wind.gustF > 0.25) ? 'Windböe' : weather.phase.name,
            weatherIcon: (wind.gustF > 0.25) ? '🌬️' : weather.phase.icon,
            weatherKey: (wind.gustF > 0.25) ? 'wind' : weather.phase.key,
            gust: +(wind.gustF || 0).toFixed(2),
            attractScore: sim.attract || 0,
            adId: eco.ad.daysLeft > 0 ? eco.ad.id : null,
            adDaysLeft: eco.ad.daysLeft,
            adBoostPct: Math.round((adBoost() - 1) * 100),
            forecastName: weather.next?.name || '',
            forecastIcon: weather.next?.icon || '',
            forecastIn: Math.max(0, Math.round(weather.timer)),
            snowfall: +weather.snowfall.toFixed(2)
        };
    }
    // ===== BESCHNEIUNG =====
    // Reichweite je Kanonentyp (in Kacheln) und Wasserbedarf pro Kanone.
    const CANNON_RANGE = { cannon_s: 12, snowcannon: 20, cannon_l: 32 };
    const CANNON_WATER = { cannon_s: 1, snowcannon: 2, cannon_l: 4 };
    const RESERVOIR_WATER = 8;                       // Kapazität eines Wasserspeichers
    const RESERVOIR_BIG_WATER = 40;                  // großer Stausee: fünffache Menge
    const waterNeed = () => built.cannon_s * CANNON_WATER.cannon_s
        + built.snowcannon * CANNON_WATER.snowcannon + built.cannon_l * CANNON_WATER.cannon_l;
    const waterSupply = () => built.reservoir * RESERVOIR_WATER
        + built.reservoir_l * RESERVOIR_BIG_WATER;
    // Anteil der Kanonen, die tatsächlich Wasser haben (0..1)
    const snowmakingRatio = () => {
        const need = waterNeed();
        if (need === 0) return 0;
        return Math.max(0, Math.min(1, waterSupply() / need));
    };
    // Wurfweiten-Faktor: ohne Wasser schneit die Kanone nur kurz vor sich hin,
    // mit Stausee erreicht sie ihre volle Reichweite. So bleibt die Wasserlogik
    // spürbar, ohne dass eine frisch gebaute Kanone komplett wirkungslos wirkt.
    const cannonPower = () => 0.4 + 0.6 * snowmakingRatio();
    // Infofeld-Daten für ein angeklicktes Objekt (Live-Werte)
    function infoFor(sel) {
        const t = sel.type;
        const meta = {
            ticket:     { icon: '🎫', name: 'Kleine Kasse', desc: 'Kiosk mit einem Schalter: verkauft Skipässe, bei Andrang bildet sich eine Schlange.' },
            ticket_l:   { icon: '🎫', name: 'Große Kasse',  desc: 'Kassenhalle mit vier Schaltern: bedient viermal so viele Gäste.' },
            lift:       { icon: '🚡', name: 'Lift',         desc: 'Bringt Gäste den Berg hinauf und erschließt Pisten.' },
            chairlift:  { icon: '🚡', name: 'Sessellift',   desc: 'Komfortabler Lift mit hoher Förderleistung.' },
            surfacelift:{ icon: '🎿', name: 'Schlepplift',  desc: 'Günstiger Lift für Anfängerhänge.' },
            aerialtram: { icon: '🚠', name: 'Pendelbahn',   desc: 'Große Kabinenbahn für viele Gäste.' },
            hotel:      { icon: '🏨', name: 'Alpenhotel',   desc: '90 Betten. Balkonreihen, Erker und Wintergarten.' },
            restaurant: { icon: '🍽️', name: 'Restaurant',   desc: 'Laufender Gastro-Umsatz je Gast.' },
            chalet:     { icon: '🏡', name: 'Chalet',       desc: 'Gemütliche Unterkunft am Hang.' },
            funpark:    { icon: '🏂', name: 'Funpark',      desc: 'Steigert Attraktivität und Zufriedenheit.' },
            snowcannon: { icon: '❄️', name: 'Schneekanone', desc: 'Sichert die Schneedecke ab.' },
            parking:    { icon: '🅿️', name: 'Parkplatz',    desc: 'Ankommende Gäste parken hier und lösen Tickets.' },
            parkgarage: { icon: '🏢', name: 'Parkhaus',     desc: 'Große Kapazität für ankommende Autos.' },
            skischool:  { icon: '🎿', name: 'Skischule',    desc: 'Kurse für Anfänger — beliebt bei Familien.' },
            skirental:  { icon: '⛷️', name: 'Skiverleih',   desc: 'Leihausrüstung bringt Umsatz je Gast.' },
            shop:       { icon: '🛍️', name: 'Sport-Shop',   desc: 'Ausrüstung & Souvenirs.' },
            imbiss:     { icon: '🌭', name: 'Imbiss',       desc: 'Schneller Snack an der Piste.' },
            busstop:    { icon: '🚌', name: 'Bushaltestelle', desc: 'Gäste reisen auch ohne Auto an.' },
            garage:     { icon: '🚜', name: 'Garage (1× Pistenbär 300)', desc: 'Ohne Garage keine Pistenpräparierung!' },
            garage2:    { icon: '🚜', name: 'Garage (2× Pistenbär 300)', desc: 'Zwei Pistenraupen präparieren doppelt so schnell.' },
            garage4:    { icon: '🚜', name: 'Garage (4× Pistenbär 300)', desc: 'Große Halle für vier kompakte Pistenraupen.' },
            garage5_1:  { icon: '🚜', name: 'Garage (1× Pistenbär 500)', desc: 'Halle für den großen Pistenbären 500.' },
            garage5_2:  { icon: '🚜', name: 'Garage (2× Pistenbär 500)', desc: 'Zwei große Maschinen — präparieren doppelt so breit.' },
            garage5_4:  { icon: '🚜', name: 'Garage (4× Pistenbär 500)', desc: 'Flotte aus vier Flaggschiffen für große Gebiete.' },
            garage6_1:  { icon: '🚜', name: 'Garage (1× Pistenbär 600 Winde)', desc: 'Halle für die Windenraupe: die größte Maschine, präpariert am breitesten und schnellsten.' },
            garage6_2:  { icon: '🚜', name: 'Garage (2× Pistenbär 600 Winde)', desc: 'Zwei Windenraupen für steile, lange Abfahrten.' },
            garage6_4:  { icon: '🚜', name: 'Garage (4× Pistenbär 600 Winde)', desc: 'Vier Windenraupen — die Flotte der ganz großen Gebiete.' },
            funpark_s:  { icon: '🏂', name: 'Funpark (klein)', desc: 'Kicker und Rail für erste Sprünge.' },
            funpark_l:  { icon: '🏂', name: 'Funpark (groß)', desc: 'Big Air, Wallride, Halfpipe — Top-Laune!' },
            toilet:     { icon: '🚻', name: 'Toilettenhäuschen', desc: 'Erfüllt ein Grundbedürfnis — hebt die Laune.' },
            hotel_budget:{ icon: '🏨', name: 'Budget-Hotel',  desc: '60 Betten. Zweckbau mit Vordach — für Sparfüchse.' },
            hotel_mid:  { icon: '🏨', name: 'Vier-Sterne-Hotel', desc: '130 Betten. Seitenflügel, Glasfoyer, Sonnenterrasse.' },
            hotel_pension:{ icon: '🏠', name: 'Pension',         desc: '25 Betten. Umgebautes Wohnhaus mit Gaststube.' },
            hotel_resort: { icon: '🏨', name: 'Resort',          desc: '180 Betten. Zwei Baukörper, Brücke, Außenpool.' },
            hotel_lux:  { icon: '🏩', name: 'Grandhotel',     desc: '250 Betten. Portal, Turm, Dachterrasse und Spa.' },
            hotel_mega: { icon: '🏙️', name: 'Grand Resort',   desc: '600 Betten. Riesenhotel mit drei Flügeln, Vorfahrt, Außenpool und Helideck.' },
            chalet_s:   { icon: '🏡', name: 'Kleines Chalet',  desc: 'Gemütliche Unterkunft für wenige Gäste.' },
            chalet_l:   { icon: '🏡', name: 'Großes Chalet',   desc: 'Geräumiges Chalet für Gruppen.' },
            chalet_lux: { icon: '🏰', name: 'Luxus-Chalet',    desc: 'Panoramabalkon und beheizter Pool.' },
            huette:     { icon: '🛖', name: 'Berghütte',       desc: 'Rustikale Einkehr direkt an der Piste.' },
            bergrest:   { icon: '🍲', name: 'Bergrestaurant',  desc: 'Sonnenterrasse mit Schirmen.' },
            panorama:   { icon: '🌄', name: 'Panorama-Restaurant', desc: 'Glasfront mit Aussicht — sehr beliebt.' },
            sterne:     { icon: '⭐', name: 'Sterneküche',     desc: 'Gourmet auf dem Berg — Premium-Gäste lieben es.' },
            apres:      { icon: '🍻', name: 'Après-Ski-Bar',   desc: 'Feiern nach der letzten Abfahrt.' },
            partyzelt:  { icon: '⛺', name: 'Partyzelt',       desc: 'Günstige Partylocation mit Girlanden.' },
            disco:      { icon: '🪩', name: 'Diskothek',       desc: 'Nachtleben im Skigebiet.' },
            skybar:     { icon: '🍸', name: 'Skybar',          desc: 'Dachterrasse mit Aussicht – Drinks über den Dächern.' },
            souvenir:   { icon: '🎁', name: 'Souvenir-Shop',   desc: 'Andenken für die Heimreise.' },
            medical:    { icon: '⛑️', name: 'Krankenstation',  desc: 'Erstversorgung bei Pistenunfällen.' },
            hospital:   { icon: '🏥', name: 'Krankenhaus',     desc: 'Klinik mit Helipad — maximale Sicherheit.' },
            workshop:   { icon: '🔧', name: 'Werkstatt',       desc: 'Wartung für Lifte und Pistenraupen.' },
            reservoir:  { icon: '💧', name: 'Wasserspeicher',  desc: 'Speist die Schneekanonen — ohne Wasser kein Kunstschnee.' },
            reservoir_l:{ icon: '🌊', name: 'Großer Stausee',  desc: 'Staumauer mit riesigem Vorrat — versorgt ein ganzes Kanonenfeld.' },
            kicker:     { icon: '⛷️', name: 'Kicker',          desc: 'Kleine Schanze für einen schnellen Sprung — günstiger Einstieg.' },
            halfpipe:   { icon: '🏂', name: 'Halfpipe',        desc: 'Wettkampf-Pipe mit Startturm und Flutlicht — starker Laune-Bonus.' },
            racecourse: { icon: '🏁', name: 'Gäste-Rennstrecke', desc: 'Kurzer Torlauf für Gäste mit Start, Ziel und Zeitmessung – kein Wettkampfhang.' },
            race_sl:    { icon: '🚩', name: 'Slalomhang',      desc: 'Wettkampfstrecke Slalom: enge Tore aus Kippstangen, Starthaus, Fangzäune, Tribüne.' },
            race_gs:    { icon: '🏁', name: 'Riesenslalom-Strecke', desc: 'Wettkampfstrecke Riesenslalom: 500 m, Tore mit Flaggen, Zielraum mit Anzeigetafel.' },
            race_dh:    { icon: '⏱️', name: 'Abfahrtsstrecke', desc: 'Wettkampfstrecke Abfahrt: fast 900 m, weite Tore, hohe Fangnetze, Kameraturm.' },
            cannon_s:   { icon: '❄️', name: 'Schneekanone (klein)', desc: 'Beschneit einen kleinen Radius — braucht Wasser aus einem Stausee.' },
            cannon_l:   { icon: '🗼', name: 'Schnee-Lanze',    desc: 'Große Reichweite, hoher Wasserbedarf — Stausee nötig.' },
            sauna:      { icon: '🧖', name: 'Sauna-Anlage',    desc: 'Wellness nach dem Skitag.' },
            therme:     { icon: '♨️', name: 'Große Therme',    desc: 'Glaskuppel, Becken, Whirlpool — Top-Attraktion.' },
            eisbahn:    { icon: '⛸️', name: 'Eislaufbahn',     desc: 'Abwechslung abseits der Piste.' },
            airport:    { icon: '✈️', name: 'Flugplatz', desc: 'Start- und Landebahn mit Terminal und Tower: bringt sehr viele zusätzliche Gäste ins Tal. Braucht eine große, fast ebene Fläche und kostet laufend Betrieb.' },
            terra:      { icon: '⛏️', name: 'Gelände', desc: '' },
            train:      { icon: '🚆', name: 'Talbahn', desc: 'Verbindet zwei Orte im Tal – mit Tunneln und Brücken, wo das Gelände es verlangt. Bringt zusätzliche Tagesgäste und hebt die Attraktivität; Skifahrer befördert sie nicht.' },
            heliport:   { icon: '🚁', name: 'Heliport (Rundflüge)', desc: 'Landeplatz mit eigenem Heli: fliegt Gäste in einer Schleife um den Gipfel. Jeder Rundflug bringt Geld und hebt die Attraktivität.' },
            avaguard:   { icon: '🛡️', name: 'Lawinenverbauung', desc: 'Stahlschneebrücken und ein Sprengmast am Steilhang. Im Umkreis von rund 100 m löst sich keine Lawine mehr – am besten oberhalb gefährdeter Pisten und Bahnen aufstellen.' },
            skywalk:    { icon: '🔭', name: 'Gipfelplattform', desc: 'Aussichtssteg aus Stahl und Glas, der über die Kante hinausragt, mit Gipfelkreuz und Fernrohr. Nur in Gipfelnähe – hebt Attraktivität und Laune deutlich.' },
            heliski:    { icon: '🚁', name: 'Heli-Skiing', desc: 'Basis mit einem alten, genieteten Hubschrauber: er fliegt Gäste auf einen unberührten Hang abseits der Pisten und setzt sie dort ab. Jeder Flug bringt gutes Geld.' },
            skibridge:  { icon: '🌉', name: 'Skibrücke', desc: 'Holzbrücke mit Schneedecke: die Piste führt darüber, darunter bleibt ein Durchlass frei. Geht auf jeder Piste.' },
            skitunnel:  { icon: '🚇', name: 'Skitunnel', desc: 'Betonröhre unter einem verschneiten Wall: die Piste führt hindurch. Geht auf jeder Piste.' },
            skijump:    { icon: '🎿', name: 'Skisprungschanze', desc: 'Anlaufturm, Schanzentisch und Aufsprunghang: Springer zeigen ihre Flüge, das hebt Laune und Attraktivität. Beim Selbstfahren springst du hier selbst – auf Weite und mit Telemark.' },
            paraglide:  { icon: '🪂', name: 'Gleitschirm-Startplatz', desc: 'Startrampe mit Windsack – beim Selbstfahren hebst du hier mit Ski und Schirm ab und gleitest ins Tal.' },
            biathlon:   { icon: '🎯', name: 'Biathlon-Schießstand', desc: 'Drei Stände, fünf Scheiben – beim Selbstfahren kannst du hier schießen. Hoher Puls lässt das Visier wackeln.' }
        }[t] || { icon: '📍', name: t, desc: '' };
        let liftTitle = null;   // benannte Liftanlage überschreibt die Überschrift
        // Ortschaft: rein informativ, nichts zu bauen oder abzureißen
        if (t === 'village') {
            return {
                icon: '🏘️', name: sel.villageName || 'Ortschaft',
                desc: 'Ortschaft — Ausgangspunkt für Gäste. Verbinde sie mit Liften und Pisten.',
                lines: [
                    { k: 'Typ', v: '🏘️ Ortschaft' },
                    { k: 'Gäste', v: '🚌 kommen hier an' },
                    { k: 'Hinweis', v: 'Nicht bebaubar, nicht abreißbar' }
                ],
                price: null, appeal: null, noDemolish: true
            };
        }
        // Gast-Infofeld (2D-Konzept: Name, Kategorie, Stimmung, aktuelle Tätigkeit)
        if (t === 'guest' && sel.guest) {
            const g = sel.guest;
            const act = g.state === 'queue' ? '🧍 steht am Lift an'
                : g.state === 'idle' ? '🧍 sucht einen Lift'
                : (g.state === 'walk' && g.visitType === 'ticket') ? '🎫 auf dem Weg zur Kasse'
                : (g.state === 'walk' && g.visitType === 'liftwalk') ? '🚶 geht zur Talstation'
                : g.state === 'lift' ? '🚡 fährt Lift'
                : g.state === 'piste' ? (g.route && g.route.rodel ? '🛷 auf der Rodelbahn' : '⛷️ auf der Piste')
                : g.state === 'walk' ? '🚶 unterwegs'
                : g.state === 'visit' ? ({ hotel: '😴 schläft im Hotel', restaurant: '🍻 feiert vor der Hütte', imbiss: '🌭 isst einen Snack', chalet: '🏡 ruht sich aus', funpark: '🏂 ' + g.trick + ' im Funpark' }[g.visitType] || '🍻 feiert')
                : g.state === 'stroll' ? '🚶 schlendert übers Gelände'
                : g.state === 'arrive' ? '🎫 auf dem Weg zur Kasse'
                : '🧭 sucht ein Ziel';
            const m = Math.round(g.mood);
            const slopeName = { blue: '🔵 Blau (leicht)', red: '🔴 Rot (mittel)', black: '⚫ Schwarz (schwer)' }[g.slopePref];
            return {
                icon: '🧑', name: g.name,
                desc: g.cat.icon + ' ' + g.cat.name + ' — Preistoleranz ' + Math.round(g.cat.mult * 100) + '%',
                lines: [
                    { k: 'Gerade', v: act },
                    { k: 'Ausgegeben', v: '€' + g.spent },
                    { k: 'Liftpass', v: g.hasTicket ? ('✅ ' + g.passDays + ' Tage') : '❌ kein Skipass' },
                    ...(g.homeVillage ? [{ k: 'Angereist aus', v: '🏘️ ' + g.homeVillage }] : []),
                    { k: 'Pistenwunsch', v: slopeName },
                    // Statt des Lieblingstricks steht hier, was den Gast
                    // gerade stört — das ist die spielrelevante Information.
                    { k: 'Problem', v: g.gripe || '✅ alles bestens' }
                ],
                // Portrait: echtes Avatarbild (public/icons/guest_*.png), sonst prozedurales Gesicht
                avatarKey: g.avatarKey,
                portrait: { seed: g.seed, jacket: g.jacketColor, pants: g.pantsColor, helmet: g.helmetColor, mood: m },
                mood: m,
                needs: [
                    { k: 'Hunger', v: Math.round(g.hunger) },
                    { k: 'Durst', v: Math.round(g.thirst) },
                    { k: 'Toilette', v: Math.round(g.bladder) }
                ],
                wishes: g.wishes.map(w => ({ label: w[1], done: (g.doneWishes || []).includes(w[0]) })),
                price: null, appeal: null
            };
        }
        // Pisten-Infofeld (wie im 2D: Nummer, Schwierigkeit, Länge, Zustand)
        if (t === 'piste' && sel.piste) {
            const dNames = { blue: '🔵 Blau (leicht)', red: '🔴 Rot (mittel)', black: '⚫ Schwarz (schwer)' };
            const gm = Math.round(sim.groom);
            return {
                icon: '⛷️', name: 'Piste ' + sel.piste.no,
                iconKey: 'piste_' + sel.piste.diff,      // Schwierigkeits-Schild als Bild
                desc: 'Abfahrt Nr. ' + sel.piste.no + ' — Zustand hängt von Präparierung (Raupengarage) und Betrieb ab.',
                lines: [
                    { k: 'Schwierigkeit', v: dNames[sel.piste.diff] || sel.piste.diff },
                    { k: 'Breite', v: ({ narrow: 'schmal', medium: 'mittel', wide: 'breit', xwide: 'extrabreit (Funpark/Halfpipe/Rennstrecke möglich)' })[sel.piste.width] || 'mittel' },
                    { k: 'Länge', v: sel.piste.km + ' km' },
                    { k: 'Zustand', v: gm + '% ' + (gm > 75 ? '🟢' : gm > 45 ? '🟡' : '🔴') },
                    { k: 'Präparierung', v: built.garage > 0 ? '🚜 aktiv' : '⚠️ keine Garage' }
                ], price: null, appeal: null
            };
        }
        const lines = [];
        let price = null, appeal = null, ads = null, occupancy = null;
        lines.push({ k: 'Baukosten', v: '€' + (sel.cost || 0).toLocaleString('de-DE') });
        if (isTicket(t)) {
            // Skipass-Preis global einstellbar wie im 2D (50%..200% der Basis)
            price = { label: 'Skipass Tagespreis', value: skiPassPrice(), base: fairPass(), baseLabel: 'angemessen', min: Math.round(eco.baseSkiPass * 0.4), max: Math.round(eco.baseSkiPass * 4) };
            appeal = catAppeal(passRatio());
            lines.push({ k: 'Angemessen wären', v: '€' + fairPass() });
            lines.push({ k: 'Nachfrage', v: Math.min(100, skiPassAttract()) + '%' });
            if ((sim.passRefused || 0) > 0) lines.push({ k: 'Kauf verweigert', v: Math.round(sim.passRefused) + ' Gäste' });
            if ((sim.protesters || 0) > 0) lines.push({ k: (sim.protesters >= PROTEST.min ? '📢 Demonstration' : 'Protestierende'), v: sim.protesters + ' vor der Kasse' });
            lines.push({ k: 'Gäste heute', v: Math.round(sim.carGuestsToday) });
            const akt = eco.ad.daysLeft > 0 ? AD_PACKAGES.find(a => a.id === eco.ad.id) : null;
            lines.push({ k: 'Werbung', v: akt ? akt.icon + ' ' + akt.name : '— keine' });
            if (akt) lines.push({ k: 'Läuft noch', v: eco.ad.daysLeft + ' Tage' });
            // Auswahl der Kampagnen fürs Menü
            ads = {
                activeId: eco.ad.daysLeft > 0 ? eco.ad.id : null,
                daysLeft: eco.ad.daysLeft,
                boostPct: Math.round((adBoost() - 1) * 100),
                packages: AD_PACKAGES.map(a => ({
                    id: a.id, icon: a.icon, name: a.name, desc: a.desc, cost: a.cost,
                    boostPct: Math.round(a.boost * 100),
                    affordable: money >= a.cost
                }))
            };
        }
        else if (t === 'parking' || t === 'parkgarage') {
            const lot = sel.lot;
            const cap = lot ? lot.cap : 0;
            const occ = lot ? Math.round(lot.occ || 0) : 0;
            const bp = lot ? lot.basePrice : (t === 'parkgarage' ? 20 : 10);
            price = { label: 'Tagesparkschein', value: (lot && lot.price != null) ? lot.price : bp, base: bp, min: Math.round(bp * 0.5), max: Math.round(bp * 2) };
            lines.push({ k: 'Kapazität', v: cap + ' Autos' });
            lines.push({ k: 'Belegt', v: occ + ' / ' + cap });
            lines.push({ k: 'Einnahmen', v: '€' + Math.round(lot ? (lot.income || 0) : 0).toLocaleString('de-DE') });
            lines.push({ k: 'Status', v: (lot && !lot.roadPath) ? '⚠️ keine Straße' : (occ >= cap ? '🔴 VOLL' : '🟢 frei') });
        }
        else if (t === 'lift' || t === 'chairlift' || t === 'surfacelift' || t === 'aerialtram') {
            // Echte Zahlen aus der Anlage in der Nähe des angeklickten Punktes
            let L = null, bd = Infinity;
            for (const r of guestRoutes) {
                if (r.kind !== 'lift') continue;
                for (const st of [r.bottom, r.top]) {
                    const d = Math.hypot(st.gx * tile - half - sel.x, st.gy * tile - half - sel.z);
                    if (d < bd) { bd = d; L = r; }
                }
            }
            if (L) {
                // Wartezeit: wie viele Fahrzeuge braucht es, bis der Letzte dran ist?
                const waiting = L.queue.length + L.queueDown.length;
                const trips = Math.ceil(waiting / Math.max(1, L.cap));
                const waitSec = Math.max(0, trips - 1) * L.gap + L.timer;
                const perHour = Math.round(L.cap * 3600 / L.gap);
                // Auslastung: wie viel der Förderleistung wird tatsächlich genutzt
                const riding = guestPool.filter(g => g.state === 'lift' && g.route === L).length;
                const load = Math.min(100, Math.round((riding / Math.max(1, L.cap * 4)) * 100));
                // Der beim Bau vergebene Name wird zur Überschrift des Infofelds
                if (L.name) liftTitle = L.name;
                lines.push({ k: 'Auslastung', v: load + '%' });
                lines.push({ k: 'Wartezeit', v: waitSec < 1 ? 'keine' : Math.round(waitSec) + ' s' });
                lines.push({ k: 'In der Schlange', v: waiting });
                lines.push({ k: 'Unterwegs', v: riding });
                lines.push({ k: 'Kapazität', v: L.cap + ' pro Fahrzeug' });
                lines.push({ k: 'Takt', v: 'alle ' + L.gap.toFixed(1) + ' s' });
                lines.push({ k: 'Förderleistung', v: perHour + ' Gäste/h' });
                lines.push({ k: 'Talfahrt', v: L.canDescend ? 'möglich' : 'nicht möglich' });
            }
            lines.push({ k: 'Betrieb', v: '€3 / Tick' });
        }
        else if (bedsOf(t) > 0) {
            // ===== BELEGUNG EINER UNTERKUNFT =====
            const cap2 = bedsOf(t);
            const b2 = placedBuildings.find(bb => Math.hypot(bb.rec.x - sel.x, bb.rec.z - sel.z) < 1.2);
            const used = Math.round(b2?.occ ?? 0);
            const pct = cap2 > 0 ? Math.round(used / cap2 * 100) : 0;
            lines.push({ k: 'Betten', v: cap2 });
            lines.push({ k: 'Belegt', v: used + ' / ' + cap2 + '  (' + pct + '%)' });
            lines.push({ k: 'Auslastung', v: (pct > 92 ? '🔴 ausgebucht' : pct > 65 ? '🟡 gut gebucht' : pct > 25 ? '🟢 Zimmer frei' : '⚪ viel leer') });
            const nightly = ({ hotel_pension: 55, hotel_budget: 70, hotel: 95,
                               hotel_mid: 135, hotel_resort: 165, hotel_lux: 240, hotel_mega: 290 })[t] || 60;
            lines.push({ k: 'Übernachtung', v: '€' + nightly });
            lines.push({ k: 'Tagesumsatz', v: '€' + Math.round(used * nightly).toLocaleString('de-DE') });
            occupancy = { used, cap: cap2, pct };
            appeal = catAppeal(passRatio());
        }
        else if (t === 'restaurant') { lines.push({ k: 'Gastro-Umsatz', v: '+1,2 / Gast' }); }
        else if (t === 'funpark') { lines.push({ k: 'Attraktivität', v: '+12' }); }
        else if (t.startsWith('garage')) {
            const bays = /4$/.test(t) ? 4 : /2$/.test(t) ? 2 : 1;
            lines.push({ k: 'Modell', v: t.startsWith('garage6') ? 'Pistenbär 600 Winde' : t.startsWith('garage5') ? 'Pistenbär 500' : 'Pistenbär 300' });
            lines.push({ k: 'Stellplätze', v: bays });
            lines.push({ k: 'Raupen gesamt', v: catCapacity() });
            lines.push({ k: 'Pistenzustand', v: Math.round(sim.groom) + '%' });
        }
        else if (t === 'funpark_s' || t === 'funpark_l') { lines.push({ k: 'Attraktivität', v: t === 'funpark_l' ? '+22' : '+6' }); lines.push({ k: 'Laune-Bonus', v: t === 'funpark_l' ? '+16' : '+4' }); }
        else if (t === 'toilet') { lines.push({ k: 'Attraktivität', v: '+2' }); lines.push({ k: 'Laune-Bonus', v: '+3' }); }
        // Beschneiung: Reichweite und Wasserversorgung anzeigen
        else if (t === 'cannon_s' || t === 'snowcannon' || t === 'cannon_l') {
            const need = waterNeed(), sup = waterSupply();
            lines.push({ k: 'Reichweite', v: (CANNON_RANGE[t] * 20) + ' m' });
            lines.push({ k: 'Wasserbedarf', v: CANNON_WATER[t] + ' Einheiten' });
            lines.push({ k: 'Versorgung', v: sup + ' / ' + need });
            lines.push({ k: 'Status', v: sup >= need ? '🟢 versorgt' : '🔴 zu wenig Wasser' });
        }
        else if (t === 'reservoir' || t === 'reservoir_l') {
            const need = waterNeed(), sup = waterSupply();
            lines.push({ k: 'Kapazität', v: (t === 'reservoir_l' ? RESERVOIR_BIG_WATER : RESERVOIR_WATER) + ' Einheiten' });
            lines.push({ k: 'Gesamt-Wasser', v: sup });
            lines.push({ k: 'Verbrauch', v: need });
            lines.push({ k: 'Auslastung', v: sup > 0 ? Math.round(need / sup * 100) + '%' : '—' });
            lines.push({ k: 'Status', v: sup >= need ? '🟢 reicht aus' : '🔴 zu wenig Wasser' });
        }
        else if (t === 'skischool') { lines.push({ k: 'Attraktivität', v: '+5' }); lines.push({ k: 'Umsatz', v: '+0,8 / Gast' }); }
        else if (t === 'skirental') { lines.push({ k: 'Attraktivität', v: '+4' }); lines.push({ k: 'Umsatz', v: '+0,9 / Gast' }); }
        else if (t === 'shop') { lines.push({ k: 'Attraktivität', v: '+3' }); lines.push({ k: 'Umsatz', v: '+0,6 / Gast' }); }
        else if (t === 'imbiss') { lines.push({ k: 'Attraktivität', v: '+2' }); lines.push({ k: 'Umsatz', v: '+0,7 / Gast' }); }
        else if (t === 'busstop') { lines.push({ k: 'Attraktivität', v: '+2' }); }
        return { icon: meta.icon, name: liftTitle || meta.name, desc: meta.desc, iconKey: t, lines, price, appeal, ads, occupancy };
    }
    // Ein Simulations-Tick (~1 Sekunde real):
    function simTick(dt) {
        const hasCore = built.ticket > 0 && built.lift > 0;
        // Attraktivität & Kapazität
        const funparkPts = built.funpark_s * 6 + built.funpark * 12 + built.funpark_l * 22;  // größer = beliebter
        const attract = built.lift * 9 + funparkPts + built.ticket * 3
            + totalGastro() * 4 + totalHotels() * 5 + totalNight() * 6 + totalWell() * 7
            + built.skischool * 5 + built.skirental * 4 + built.shop * 3 + built.souvenir * 2
            + built.busstop * 2 + built.toilet * 2 + built.medical * 3 + built.hospital * 8 + built.airport * 70 + built.train * 22 + built.skijump * 14 + Math.min(2, built.skywalk) * 30 + built.heliski * 18
            + (built.cannon_s + built.snowcannon + built.cannon_l) * 3 * snowmakingRatio();
        // ===== ATTRAKTIVITÄT ALS KENNZAHL =====
        // 0..100, aus dem Angebot, dem Pistenzustand, der Laune und der
        // laufenden Werbung. Sie steuert direkt, wie viele Fahrzeuge
        // ankommen — und steht sichtbar im HUD.
        {
            const angebot = Math.min(100, attract * 1.15);
            const zustand = sim.groom;                          // 0..100
            const laune = sim.mood != null ? sim.mood : 70;
            sim.passValue = Math.max(0, Math.min(1, (angebot * 0.75 + zustand * 0.25) / 100));      // Wert des Gebiets -> angemessener Preis
            const preis = Math.min(100, skiPassAttract());
            let score = angebot * 0.45 + zustand * 0.20 + laune * 0.20 + preis * 0.15;
            score *= 0.6 + 0.4 * Math.min(1.5, adBoost());       // Werbung hebt an
            sim.attract = Math.max(0, Math.min(100, Math.round(score)));
        }
        // ===== RUF =====
        // Wer LANGE attraktiv bleibt, spricht sich herum: der Ruf wächst bei
        // Score >= 60 in etwa drei Minuten auf 100 % und fällt darunter
        // langsam wieder. Er hebt Zustrom und Kapazität spürbar an.
        {
            const a = sim.attract || 0;
            let d = a >= 60 ? dt / 180 * ((a - 50) / 50) : -dt / 150;
            if ((sim.protesters || 0) >= PROTEST.min) d = -dt / 45;             // eine Demonstration spricht sich schnell herum
            sim.reput = Math.max(0, Math.min(1, (sim.reput || 0) + d));
        }
        const reputF = 1 + 0.7 * (sim.reput || 0);
        // Kapazität: Liftleistung plus die tatsächlich gebauten Betten
        const beds = totalBeds();
        const capacity = (built.lift * 22 + beds + 15 + built.airport * 420 + built.train * 110) * (1 + 0.4 * (sim.reput || 0));
        // Skipass-Preis steuert den Zustrom (teuer = weniger Gäste, dafür mehr €/Ticket)
        // Werbung zieht zusätzliche Gäste an — die Kapazität bleibt aber die
        // harte Grenze: ohne Lifte und Betten nützt die beste Kampagne nichts.
        // (Ferienansturm: ein laufendes Ereignis hebt Zustrom und Obergrenze)
        const targetActive = hasCore
            ? Math.min(capacity * eventBoost, attract * 3 * passArrive() * adBoost() * reputF * eventBoost) * rivalGame.guestF() : 0;
        // Gäste kommen/gehen (glatt annähern)
        const prev = sim.active;
        sim.active += (targetActive - sim.active) * Math.min(1, dt * 0.25);
        if (sim.active < 0.1) sim.active = 0;
        // Neu angekommene zahlen Skipass (einmalig)
        const arrived = Math.max(0, sim.active - prev);
        if (arrived > 0.01) {
            const rev = arrived * skiPassPrice() * rivalGame.passF() * passBuyShare() * Math.min(2.0, 1 + totalHotels() * 0.12);
            sim.revenue += rev; sim.dayRevenue += rev; money += rev; sim.served += arrived;
            if (onMoney) onMoney(money);
        }
        // laufender Gastro-/Hotel-/Shop-Umsatz je aktivem Gast (2D: dailyRevenue-Konzept)
        if (sim.active > 0) {
            // Ausgaben je Gast: mehr Angebot bringt mehr – aber mit abnehmendem Zuwachs. Ein Gast kann nicht in jedem
            // der dreißig Lokale gleichzeitig einkehren (früher wuchs das unbegrenzt mit: Gäste × Gebäude).
            const offer = totalGastro() * 1.2 + totalHotels() * 0.8 + totalNight() * 1.4 + totalWell() * 1.6 + built.souvenir * 0.5
                + built.imbiss * 0.7 + built.shop * 0.6 + built.skirental * 0.9 + built.skischool * 0.8;
            const rev = sim.active * dt * (2 + 13 * (1 - Math.exp(-offer / 9)));
            sim.revenue += rev; sim.dayRevenue += rev; money += rev;
        }
        // ===== BELEGUNG DER UNTERKÜNFTE: ECHTE BUCHUNGEN =====
        // Gäste checken ein, bleiben ihre gebuchten Tage (DAY_SEC je Tag)
        // und reisen dann wieder ab. Ein volles Haus nimmt niemanden mehr —
        // die unerfüllte Nachfrage wird gezählt und im HUD gemeldet.
        {
            const houses = placedBuildings.filter(b => bedsOf(b.type) > 0)
                .sort((x, y) => bedsOf(y.type) - bedsOf(x.type));
            let used = 0, beds2 = 0;
            for (const b of houses) {
                if (!b.bookings) b.bookings = [];
                // Abreisen
                for (let i = b.bookings.length - 1; i >= 0; i--) {
                    b.bookings[i].t -= dt;
                    if (b.bookings[i].t <= 0) b.bookings.splice(i, 1);
                }
                b.occ = b.bookings.reduce((a, k) => a + k.n, 0);
                used += b.occ; beds2 += bedsOf(b.type);
            }
            sim.beds = beds2;
            // Nachfrage: ein Teil der aktiven Gäste will übernachten
            const demand = sim.active * 0.62;
            let open = demand - used;
            sim.hotelFull = 0;
            if (open > 0.5) {
                // Anreise in Gruppen (1..4 Personen), gute Häuser zuerst
                sim.bookAcc = (sim.bookAcc || 0) + dt * Math.min(open, 6) * 0.35;
                while (sim.bookAcc >= 1 && open > 0.5) {
                    sim.bookAcc -= 1;
                    const n = 1 + Math.floor(Math.random() * 4);
                    const b = houses.find(h => bedsOf(h.type) - h.occ >= n);
                    if (!b) { sim.hotelFull = Math.round(open); break; }
                    // 1..6 Tage à 30 s Echtzeit (wie die Autos am Parkplatz)
                    const r = Math.random();
                    const days = r < 0.4 ? 1 : r < 0.7 ? 2 : r < 0.88 ? 3 : 4 + Math.floor(Math.random() * 3);
                    b.bookings.push({ n, t: days * 30 });
                    b.occ += n; used += n; open -= n;
                }
                // keine Gruppe passt mehr irgendwo hinein → voll
                if (open > 0.5 && !houses.some(h => bedsOf(h.type) - h.occ >= 1)) sim.hotelFull = Math.round(open);
            }
            sim.bedsUsed = used;
            for (const b of houses) {
                const cap2 = bedsOf(b.type);
                if (b.mesh?.userData?.setOccupancy) b.mesh.userData.setOccupancy(b.occ, cap2);
            }
        }
        // laufende Betriebskosten (Lifte/Gebäude, 2D: maintenanceCost)
        // Bahnen kosten nach Art und Länge, Raupen Diesel und Fahrer, dazu Personal, das mit der Gästezahl wächst
        // (je größer der Betrieb, desto mehr Leute je Gast: Verwaltung, Sicherheit, Reinigung).
        const wages = sim.active * (0.5 + Math.min(4.5, sim.active * 0.012));
        sim.upkeepLifts = liftUpkeep(); sim.wages = wages;
        const cost = dt * (sim.upkeepLifts + wages + built.airport * 160 + built.train * 45 + totalGastro() * 2.5 + totalHotels() * 3.5 + built.snowcannon * 0.8
            + (built.funpark_s * 1 + built.funpark * 2 + built.funpark_l * 3.5)
            + built.skischool * 1 + built.skirental * 0.8 + built.shop * 0.8 + built.souvenir * 0.5 + built.busstop * 0.3
            + (built.garage * 4 + built.garage2 * 7.5 + built.garage4 * 14)
            + (built.garage5_1 * 7 + built.garage5_2 * 13 + built.garage5_4 * 24)
            + (built.garage6_1 * 11 + built.garage6_2 * 20 + built.garage6_4 * 38)
            + totalNight() * 1.8 + totalWell() * 2.5 + built.medical * 1.5 + built.hospital * 6
            + built.workshop * 1.2 + built.reservoir * 1 + built.reservoir_l * 4.5 + built.toilet * 0.3);
        money -= cost; sim.dayCost += cost;
        // Pistenzustand (wie 2D): Gäste fahren die Piste ab, Raupe (mit Garage) präpariert
        const wear = sim.active * dt * 0.05;                             // Abnutzung durch Betrieb
        const groomRate = (catCapacity() + cat500Count() * 0.8 + cat600Count() * 1.7) * dt * 2.2;   // 500er präpariert breiter, die 600er noch mehr
        // Beschneiung: nur Kanonen mit Wasseranschluss (Stausee) produzieren Schnee
        const snowGuns = built.cannon_s + built.snowcannon + built.cannon_l;
        const snowRate = snowGuns * snowmakingRatio() * dt * 1.6;   // Schnee nur mit Wasser                      // je Pistenraupe mehr Präparierung
        sim.groom = Math.max(5, Math.min(100, sim.groom - wear + groomRate + snowRate));
        // ===== ABSCHNITTSWEISER VERSCHLEISS =====
        // Je mehr Gäste unterwegs sind, desto schneller wird die Piste verspurt.
        // Der Wert sinkt gleichmäßig; die Raupe hebt ihn lokal wieder an.
        // Verschleiß bewusst TRÄGE: eine frisch gewalzte Piste soll lange gut
        // aussehen und erst gegen Nachmittag zerfahren wirken. Die Testwerte
        // von vorher waren rund viermal so schnell.
        const bedWear = rivalGame.wearF() * dt * (0.0006 + Math.min(0.0045, sim.active * 0.00009));    // Nov. 2026 nochmals halbiert: der Zustand fiel schneller, als die Raupen walzen konnten
        let bedSum = 0, bedN = 0;
        for (const bed of pisteBeds) {
            if (!bed.groom || bed.noWear) continue;      // Loipen verspuren nicht (keine Raupe fährt sie ab)
            for (let k = 0; k < bed.groom.length; k++) {
                if (bed.groom[k] > 0) bed.groom[k] = Math.max(0, bed.groom[k] - bedWear);
                bedSum += bed.groom[k]; bedN++;
            }
        }
        // Der HUD-Wert ist jetzt der Durchschnitt der echten Abschnitte
        if (bedN) sim.groom = Math.round((bedSum / bedN) * 100);
        // Zufriedenheit: Angebot hebt, Überfüllung + schlechte Piste senken
        const overcrowd = capacity > 0 ? Math.max(0, sim.active / capacity - 0.85) : 0;
        const groomPenalty = Math.max(0, (60 - sim.groom)) * 0.3;        // unter 60% wird gemeckert
        // Funpark hebt die Laune — je größer, desto stärker; Toiletten ebenfalls
        const funMood = built.funpark_s * 4 + built.funpark * 9 + built.funpark_l * 16
            + built.kicker * 3 + built.halfpipe * 20 + built.racecourse * 26 + built.race_sl * 22 + built.race_gs * 34 + built.race_dh * 48
            + built.biathlon * 8 + built.paraglide * 6 + built.heliport * 14 + built.skijump * 16 + Math.min(2, built.skywalk) * 14 + built.heliski * 10 + Math.min(12, loipen.list().length * 4) + Math.min(12, guestRoutes.filter(r => r.rodel).length * 6);
        const target = Math.max(20, Math.min(98, 55 + totalGastro() * 5 + funMood + totalHotels() * 2 + totalNight() * 4 + totalWell() * 5 + built.toilet * 3 + built.medical * 2 + built.hospital * 4 - overcrowd * 60 - groomPenalty));
        sim.satisfaction += (target - sim.satisfaction) * Math.min(1, dt * 0.3);
        // Lift-Auslastung -> besetzte Sessel/Bügel (nur wenn wirklich Gäste da sind)
        // Sitzbelegung folgt der ECHTEN Zahl fahrender Gäste, nicht mehr einer
        // Schätzung: so viele Sessel/Kabinen sind besetzt, wie Leute drin sitzen.
        let riding = 0, queued = 0;
        for (const gg of guestPool) {
            if (gg.state === 'lift') riding++;
            else if (gg.state === 'queue') queued++;
        }
        sim.riding = riding; sim.queued = queued;
        let stranded = 0, hurtN = 0, grumpy = 0, moodSum = 0, moodN = 0;
        for (const gg of guestPool) {
            if (gg.state === 'idle' && (gg.stranded || 0) > 2 && !gg.inVillage) stranded++;
            if (gg.state === 'down') hurtN++;
            if (gg.gripe) grumpy++;
            if (gg.mood != null) { moodSum += gg.mood; moodN++; }
        }
        sim.stranded = stranded; sim.injuredCount = hurtN;
        // Verärgerte Gäste und die DURCHSCHNITTLICHE Laune fürs HUD
        sim.grumpy = grumpy;
        sim.mood = moodN ? Math.round(moodSum / moodN) : 100;
        const seats = Math.max(1, guestRoutes.reduce((n, r) => n + (r.kind === 'lift' ? (r.cap || 4) * 6 : 0), 0));
        const ridingFrac = Math.max(0, Math.min(1, riding / seats));
        for (const h of liftHandles) h.setOccupancy(ridingFrac);
        // Tages-Gewinn (alle ~30s ein "Tag")
        sim.dayAcc += dt;
        // ===== WETTER & SCHNEEDECKE =====
        // Achtung Performance: Schneefall, Tauen und Neufärbung gehen jeweils
        // über das GESAMTE Gitter (bis ~140.000 Kacheln). Sie laufen daher
        // gedrosselt und in EINEM gemeinsamen Durchgang, nicht jede Sekunde
        // dreimal getrennt — sonst bricht die Bildrate ein.
        const lineMoved = updateWeather(dt);
        sim.snowAcc = (sim.snowAcc || 0) + dt;
        if (sim.snowAcc >= 2.5) {
            const sdt = sim.snowAcc;
            sim.snowAcc = 0;
            // Schneefall, Tauen und Hochladen laufen als Auftrag über mehrere Bilder (`snowJobStep` im Bildtakt) –
            // am Stück war das alle 2,5 s ein Ruck (Dez. 2026).
            startSnowJob(sdt);
        } else if (lineMoved && (sim.repaintAcc = (sim.repaintAcc || 0) + dt) >= 1.5) {
            sim.repaintAcc = 0;
            _lastPaintedLine = weather.snowLine;      // die Grenze selbst wandert stufenlos im Material; hier nur Bänder und Platten
            repaintPisteBeds(); repaintBuildingPads();
        } else {
            // Pistenbänder häufiger auffrischen als das ganze Gelände — nur so
            // sieht man die Raupe beim Arbeiten wirklich aufbessern.
            repaintPisteBeds();
        }
        if (sim.dayAcc >= 30) {
            const profit = sim.dayRevenue - sim.dayCost;
            if (profit > sim.bestDayProfit) sim.bestDayProfit = profit;
            // neuer Tag: wem der Skipass inzwischen zu teuer ist, der verlängert nicht – er steht bald wieder an der Kasse
            for (const g of guestPool) if (g.hasTicket && !g.protest && Math.random() < 0.34 && skiPassPrice() > passLimit(g)) g.hasTicket = false;
            sim.dayAcc = 0; sim.dayRevenue = 0; sim.dayCost = 0; sim.carGuestsToday = 0;
            sim.dayNo = (sim.dayNo || 0) + 1;
            // Kampagne läuft tageweise ab
            if (eco.ad.daysLeft > 0) {
                eco.ad.daysLeft--;
                if (eco.ad.daysLeft <= 0) eco.ad.id = null;
                emitStats();
            }
        }
    }



    // Höhen der Grundfläche eines Gebäudes: tiefster Fußpunkt (bündig aufsetzen)
    // + Gefälle (zu steil -> nicht baubar).
    const footprintStats = (gx, gy, rGrid) => {
        let minY = Infinity, maxY = -Infinity;
        for (let a = 0; a < 8; a++) {
            for (const rr of [0, rGrid * 0.6, rGrid]) {
                const px = gx + Math.cos(a / 8 * Math.PI * 2) * rr;
                const py = gy + Math.sin(a / 8 * Math.PI * 2) * rr;
                const y = yAtSmooth(px, py);
                if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
        }
        return { minY, maxY, slope: maxY - minY };
    };

    // ===== BASIS AM KARTENRAND + PISTE PLANEN (vor Terrain/Wald-Bau) =====
    // Gipfel = höchster Punkt (innen). Basis = tiefste begehbare RANDkachel
    // (Talausgang), wo Straße/Parkplatz/Gebäude/Lift ansetzen. Der Lift führt
    // von der Randbasis hinauf zum Gipfel, die Piste vom Gipfel zur Basis.
    let RSX = 0, RSY = 0, RVX = 0, RVY = 0;
    let EDGE_GX = 4, EDGE_GY = 4; // Einfahrtspunkt am Kartenrand (Talausgang)
    const routePts = [];
    {
        const G = gridSize, hm = heightmap, lc = world.landcover;
        const slopeAt = (x, y) => {
            const xi = Math.max(1, Math.min(G - 2, x)), yi = Math.max(1, Math.min(G - 2, y)), i = yi * G + xi, z = hm[i];
            return Math.max(Math.abs(z - hm[i - 1]), Math.abs(z - hm[i + 1]), Math.abs(z - hm[i - G]), Math.abs(z - hm[i + G]));
        };
        const okTile = (x, y) => { if (x < IN0 + 3 || y < IN0 + 3 || x > IN1 - 3 || y > IN1 - 3) return false; const i = (y | 0) * G + (x | 0); return lc[i] !== 2 && lc[i] !== 3 && slopeAt(x, y) < 8; };
        // Gipfel (höchster Punkt, innen)
        let maxZ = -1e9;
        for (let y = IN0 + 8; y <= IN1 - 8; y++) for (let x = IN0 + 8; x <= IN1 - 8; x++) { const h = hm[y * G + x]; if (h > maxZ) { maxZ = h; RSX = x; RSY = y; } }
        // tiefste begehbare RANDkachel (Talausgang am Spielfeldrand)
        const M = 4; let minZ = 1e18, EDGE_X = IN0 + M, EDGE_Y = IN0 + M;
        const consider = (x, y) => { const i = y * G + x; if (lc[i] === 2 || slopeAt(x, y) > 8) return; const h = hm[i]; if (h < minZ) { minZ = h; EDGE_X = x; EDGE_Y = y; } };
        for (let x = IN0 + M; x <= IN1 - M; x++) { consider(x, IN0 + M); consider(x, IN1 - M); }
        for (let y = IN0 + M; y <= IN1 - M; y++) { consider(IN0 + M, y); consider(IN1 - M, y); }
        // Basis-ZENTRUM ein gutes Stück in die Karte hinein (Richtung Gipfel): Talstation, Ort
        // und Parkplatz brauchen Platz, und die Zufahrt muss zwischen Ort und Kartenrand
        // durchpassen. Früher lag es fest 17 Kacheln hinter der Randkachel – lief die Linie zum
        // Gipfel schräg zum Rand, klebte alles an der Kante, der Ort landete auf einem Notplatz
        // und die Straße kam nur noch außen um den ganzen Berg herum zum Rand.
        let ux = RSX - EDGE_X, uy = RSY - EDGE_Y; const ul0 = Math.hypot(ux, uy) || 1; ux /= ul0; uy /= ul0;
        const BASE_IN = 44;                                   // Mindestabstand der Talstation zu jeder Kartenkante
        let tIn = 17;
        const edgeGap = (t) => { const x = EDGE_X + ux * t, y = EDGE_Y + uy * t; return Math.min(x - IN0, y - IN0, IN1 - x, IN1 - y); };
        while (tIn < Math.min(90, ul0 * 0.4) && edgeGap(tIn) < BASE_IN) tIn += 1;
        RVX = Math.max(IN0 + M + 2, Math.min(IN1 - M - 1, Math.round(EDGE_X + ux * tIn)));
        RVY = Math.max(IN0 + M + 2, Math.min(IN1 - M - 1, Math.round(EDGE_Y + uy * tIn)));
        // ===== BAUPLATZ FÜR DEN ORT: flach und tief, kein Sockel am Hang =====
        // Der Punkt auf der Linie Rand–Gipfel liegt in manchen Gebieten schon mitten im Anstieg. Dort eingeebnet
        // steht der Ort auf einer aufgeschütteten Kuppe hoch über dem Tal. Deshalb wird im Umkreis nach einer
        // ruhigeren Stelle gesucht – nur wenn sie deutlich besser ist, sonst bleibt alles, wie es war.
        {
            const gap = (x, y) => Math.min(x - IN0, y - IN0, IN1 - x, IN1 - y);
            const relief = (cx, cy) => {                      // Höhenspanne im künftigen Platz (Halbmesser 24)
                let mn = 1e18, mx = -1e18;
                for (const r of [8, 16, 24]) for (let a = 0; a < 12; a++) {
                    const x = Math.round(cx + Math.cos(a / 12 * Math.PI * 2) * r), y = Math.round(cy + Math.sin(a / 12 * Math.PI * 2) * r);
                    if (x < 1 || y < 1 || x >= G - 1 || y >= G - 1) return 1e9;
                    if (lc[y * G + x] === 2 && r < 24) return 1e9;                     // kein Wasser im Ort
                    const h = hm[y * G + x]; if (h < mn) mn = h; if (h > mx) mx = h;
                }
                const hc = hm[cy * G + cx];
                return Math.max(mx, hc) - Math.min(mn, hc);
            };
            const score = (x, y) => relief(x, y) + 0.35 * (hm[y * G + x] - minZ) + 0.25 * Math.hypot(x - RVX, y - RVY);
            const here = relief(RVX, RVY);
            let best = null, bs = score(RVX, RVY);
            for (let dy = -72; dy <= 72; dy += 4) for (let dx = -72; dx <= 72; dx += 4) {
                const x = RVX + dx, y = RVY + dy;
                if (dx * dx + dy * dy > 72 * 72 || gap(x, y) < BASE_IN || !okTile(x, y)) continue;
                if (Math.hypot(RSX - x, RSY - y) < 60) continue;                        // nicht am Gipfel
                if (hm[y * G + x] > hm[RVY * G + RVX]) continue;                         // nie höher hinauf als bisher – der Ort gehört ins Tal
                const sc = score(x, y);
                if (sc < bs) { bs = sc; best = { x, y }; }
            }
            if (best && relief(best.x, best.y) < here * 0.8) { RVX = best.x; RVY = best.y; }
        }
        EDGE_GX = EDGE_X; EDGE_GY = EDGE_Y; // Einfahrtspunkt merken
        const BASE_GX = RVX, BASE_GY = RVY;

        // Demo-Piste: gerade Trasse vom Gipfel zur Basis (parallel zum Demo-Lift),
        // damit Lift und Piste garantiert Basis<->Gipfel verbinden.
        const rsteps = Math.max(20, Math.round(Math.hypot(RSX - BASE_GX, RSY - BASE_GY)));
        if (!START_EMPTY) for (let i = 0; i <= rsteps; i++) { const t = i / rsteps; routePts.push({ gx: RSX + (BASE_GX - RSX) * t, gy: RSY + (BASE_GY - RSY) * t }); }

        // Wald entlang der Route zu präpariertem Schnee
        const rad = 3;
        for (const p of routePts) {
            const cx2 = Math.round(p.gx), cy2 = Math.round(p.gy);
            for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
                if (dx * dx + dy * dy > rad * rad) continue;
                const tx = cx2 + dx, ty = cy2 + dy;
                if (tx < 0 || ty < 0 || tx >= G || ty >= G) continue;
                const idx = ty * G + tx, code = lc[idx];
                if (code === 1 || code === 5 || code === 6) lc[idx] = 0;
            }
        }
        // Demo: Lift (Basis->Gipfel) + Piste (Gipfel->Basis)
        // Die Startanlage bekommt ebenfalls einen Namen — sonst zeigt das
        // Infofeld beim Anklicken der Station keine Bezeichnung an.
        if (!START_EMPTY) {
        const demoLift = makeLiftRoute({ gx: RSX, gy: RSY }, { gx: BASE_GX, gy: BASE_GY }, 'gondola', LIFT_PARAMS.gondola);
        demoLift.name = 'Talbahn 1';
        guestRoutes.push(demoLift);
        // Die Startabfahrt ist eine breite (nicht extrabreite) Piste.
        guestRoutes.push({ top: routePts[0], bottom: routePts[routePts.length - 1], path: routePts.slice(), kind: 'piste', width: 'wide', snowW: 3.8 });   // Startabfahrt ist BREIT, nicht extrabreit
        }
    }

    // ===== BASIS-PLATTFORM am Kartenrand ebnen (Halbkreis in die Karte) =====
    const BASE_GX = RVX, BASE_GY = RVY;
    {
        const G = gridSize, hm = heightmap, lc = world.landcover;
        // Höhe des Platzes: nicht die der Mitte, sondern das untere Drittel der Höhen ringsum. So wird am Hang
        // vor allem abgetragen statt aufgeschüttet – der Ort liegt als Terrasse im Gelände, nicht auf einer Kuppe.
        const inner = 15;
        const around = [];
        for (let gy = Math.max(1, BASE_GY - inner); gy <= Math.min(G - 2, BASE_GY + inner); gy += 2)
            for (let gx = Math.max(1, BASE_GX - inner); gx <= Math.min(G - 2, BASE_GX + inner); gx += 2)
                if (Math.hypot(gx - BASE_GX, gy - BASE_GY) <= inner && lc[gy * G + gx] !== 2) around.push(hm[gy * G + gx]);
        around.sort((p, q) => p - q);
        const baseH = around.length ? around[Math.floor(around.length * 0.3)] : hm[BASE_GY * G + BASE_GX];
        // Übergang zum Gelände umso breiter, je größer der Höhenunterschied – sonst steht eine Böschung wie eine Mauer
        const span = around.length ? (around[around.length - 1] - around[0]) * hScale : 0;
        const outer = inner + Math.round(Math.max(9, Math.min(34, span * 2.6)));
        for (let gy = Math.max(1, BASE_GY - outer); gy <= Math.min(G - 2, BASE_GY + outer); gy++) {
            for (let gx = Math.max(1, BASE_GX - outer); gx <= Math.min(G - 2, BASE_GX + outer); gx++) {
                const d = Math.hypot(gx - BASE_GX, gy - BASE_GY); if (d > outer) continue;
                const idx = gy * G + gx;
                if (lc[idx] === 2) continue;
                let f = d <= inner ? 1 : 1 - (d - inner) / (outer - inner); f = Math.max(0, Math.min(1, f));
                f = f * f * (3 - 2 * f);                    // weich auslaufen lassen, keine Kante am Rand des Platzes
                hm[idx] = hm[idx] * (1 - f) + baseH * f;
                if (f > 0.5) lc[idx] = 0;
            }
        }
    }

    // Terrain + Wald + Fels (Fels-Farbe der Steilflächen je Level getönt).
    // Das Gelände (auch Flussbetten) bleibt unverändert — kein Abflachen.
    const rockStyle = ROCK_STYLES[level?.id] || ROCK_STYLES._default;
    snowU.uRockCol.value.setRGB(rockStyle.base[0], rockStyle.base[1], rockStyle.base[2]);
    const terrain = buildTerrainMesh(world, gridSize, theme, { hScale, tileSize: tile, rockCol: rockStyle.base, snowUniforms: snowU });
    scene.add(terrain);
    const forest = buildForest(world, gridSize, { hScale, tile, levelId: level?.id });
    // Schneelast sofort anwenden — sonst stehen die Bäume die erste Sekunde
    // grün da und die Hauben ploppen sichtbar nach.
    if (forest?.userData?.setSnowLoad) forest.userData.setSnowLoad(weather.treeLoad);
    if (forest) {
        scene.add(forest);
        // weitere Baumarten (Tannen, Laubbäume, Stämme) mit einhängen
        for (const m of (forest.userData.extraMeshes || [])) scene.add(m);
    }
    // ===== WALDGÜRTEL HINTER DER KANTE =====
    // Dieselben Bäume wie auf dem Spielfeld stehen noch ein Stück ins Umland hinein und werden
    // dort nach außen ausgedünnt; im selben Maß setzen die einfacheren Bäume des Umlands ein
    // (Surround3D.js fragt dafür inForestBelt). So gibt es im Wald keine Linie an der Kartenkante.
    const BELT_FULL = 10, BELT_END = smallTouch ? 26 : 36;
    const beltHash = (ox, oy) => { let n = (ox * 374761393 + oy * 668265263 + 97) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const inForestBelt = (ox, oy, dEdge) => dEdge >= 1 && dEdge <= BELT_END
        && (dEdge <= BELT_FULL || beltHash(ox, oy) < 1 - (dEdge - BELT_FULL) / (BELT_END - BELT_FULL));
    const forestBelt = hasOuter ? buildForest(outerWorld, OG, { hScale, tile, levelId: level?.id, shadow: false, near: false,
        filter: (ox, oy) => { const gx = ox - OFF, gy = oy - OFF; return inForestBelt(ox, oy, Math.max(-gx, -gy, gx - (gridSize - 1), gy - (gridSize - 1))); } }) : null;
    if (forestBelt) {
        if (forestBelt.userData.setSnowLoad) forestBelt.userData.setSnowLoad(weather.treeLoad);
        // außerhalb des Schattenbereichs der Sonne: kein Schattenwurf (spart einen ganzen Zeichendurchgang)
        forestBelt.castShadow = false;
        scene.add(forestBelt);
        for (const m of (forestBelt.userData.extraMeshes || [])) { m.castShadow = false; scene.add(m); }
    }
    // Felsen um mehrere Gipfel konzentrieren (nicht flächendeckend)
    const rockPeaks = findTopPeaks(heightmap, gridSize, 7, INS * 0.09);
    const rocks = buildRocks(world, gridSize, { hScale, tile, rock: rockStyle, peaks: rockPeaks, snowUniforms: snowU,
        brookAt: (idx) => { const g = waterInfo.groupOf[(((idx / gridSize) | 0) + OFF) * OG + (idx % gridSize) + OFF]; return g >= 0 && !waterInfo.groups[g].lake && waterInfo.shore[(((idx / gridSize) | 0) + OFF) * OG + (idx % gridSize) + OFF] <= 2; } });
    if (rocks) scene.add(rocks);
    // ===== FELSEN ALS HINDERNIS FÜR DIE KAMERA =====
    // Oberkante der Felsblöcke je Rasterzelle. Die Kamera bleibt auch darüber,
    // sonst steckt sie beim Heranzoomen am Gipfel mitten im Blockfeld. Das Raster
    // entsteht aus den tatsächlich vorhandenen Blöcken und wird neu aufgebaut,
    // sobald für eine Trasse Felsen entfernt wurden.
    const ROCK_CELL = 2;
    const rockGridN = Math.ceil(worldSpan / ROCK_CELL) + 1;
    let rockTops = null;
    const buildRockTops = () => {
        const tops = new Float32Array(rockGridN * rockGridN).fill(-1e9);
        if (!rocks) return tops;
        const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
        const cell = (w) => Math.max(0, Math.min(rockGridN - 1, Math.floor((w + half) / ROCK_CELL)));
        rocks.traverse((o) => {
            if (!o.isInstancedMesh || o.userData.chunk) return;
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            const r0 = o.geometry.boundingSphere.radius;
            for (let i = 0; i < o.count; i++) {
                o.getMatrixAt(i, m); m.decompose(p, q, s);
                const reach = r0 * Math.max(s.x, s.y, s.z);
                if (reach < 0.9) continue;                    // Kiesel und entfernte Steine zählen nicht
                const top = p.y + reach;
                const x0 = cell(p.x - reach), x1 = cell(p.x + reach), z0 = cell(p.z - reach), z1 = cell(p.z + reach);
                for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
                    const k = cz * rockGridN + cx;
                    if (top > tops[k]) tops[k] = top;
                }
            }
        });
        return tops;
    };
    const rockTopAt = (wx, wz) => {
        if (!rockTops) rockTops = buildRockTops();
        const cx = Math.floor((wx + half) / ROCK_CELL), cz = Math.floor((wz + half) / ROCK_CELL);
        if (cx < 0 || cz < 0 || cx >= rockGridN || cz >= rockGridN) return -1e9;
        return rockTops[cz * rockGridN + cx];
    };
    if (rocks?.userData?.clearAlong) {
        const clearRocks = rocks.userData.clearAlong;
        rocks.userData.clearAlong = (...args) => {
            const touched = clearRocks(...args);
            if (touched) rockTops = null;                     // beim nächsten Blick neu aufbauen
            return touched;
        };
    }
    // Gletscher (eisige Flächen) in den passenden Höhenlagen
    const glacierTiles = [];
    for (let i = 0; i < world.landcover.length; i++) if (world.landcover[i] === 8) glacierTiles.push(i);
    const glacier = buildGlacier(glacierTiles, heightmap, gridSize, { hScale, tile });
    if (glacier) {
        // Das Eis bekommt denselben Schattenton und Dunst wie der Schnee ringsum
        glacier.traverse(o => { if (o.isMesh && o.material) { o.material.roughness = 0.4; makeIceLook(o.material, snowU); } });
        scene.add(glacier);
    }

    // Wasser: Seen und Bäche als eine glatte Fläche mit Tiefe, Wellen und Strömung (Water3D.js)
    syncOuter();          // Basisplatz und gerodete Trasse stehen damit auch im äußeren Gebiet
    // Küstenlevel: hinter dem erzeugten Gebiet läuft das Meer bis zum Horizont weiter
    const farInfo = world.far || null;
    const seaOpts = farInfo?.ocean ? {
        reach: half + worldSpan * 2.1,
        zMax: -half + (farInfo.oceanDepth || 0) * (world.upsampled || 1) * tile * 1.1
    } : null;
    const water = buildWater(outerWorld, OG, waterInfo, { tileSize: tile, sea: seaOpts,
        rim: [(half + worldSpan * 2.1) * 0.68, (half + worldSpan * 2.1) * 0.97] });
    if (water) scene.add(water);
    let firstLake = null;
    for (const lk of findLakes(world.landcover, heightmap, gridSize)) {
        if (!firstLake) {
            // eine Uferkachel (Nachbar ist Land) als Bank-Standort
            for (const idx of lk.tiles) {
                const gx = idx % gridSize, gy = (idx / gridSize) | 0;
                for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                    const nx = gx+dx, ny = gy+dy;
                    if (nx<0||ny<0||nx>=gridSize||ny>=gridSize) continue;
                    if (world.landcover[ny*gridSize+nx] !== 2) {
                        firstLake = { gx: nx, gy: ny, rot: Math.atan2(gy-ny, gx-nx) };
                        break;
                    }
                }
                if (firstLake) break;
            }
        }
    }

    // Beleuchtung
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
    sun.position.set(-worldSpan*0.35, worldSpan*0.8, worldSpan*0.28);
    // Schattenkarte vervierfacht und Frustum enger gefasst: das erhöht die
    // effektive Auflösung erheblich und lässt Konturen sauber statt matschig
    // erscheinen.
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.near = 1; sc.far = worldSpan * 2.0;
    sc.left = -worldSpan * 0.46; sc.right = worldSpan * 0.46;
    sc.top = worldSpan * 0.46; sc.bottom = -worldSpan * 0.46;
    sun.shadow.bias = -0.00022;
    sun.shadow.normalBias = 0.35;      // gegen Schattenakne auf Rundungen
    sun.shadow.radius = 2.2;           // weiche Schattenkante
    scene.add(sun); scene.add(sun.target);
    // Beim Selbstfahren rückt die Schattenkarte eng um die Figur: dieselbe Auflösung auf einem Bruchteil der
    // Fläche gibt aus der Nähe scharfe Schatten von Figur, Bäumen und Liften. Der Ausschnitt springt in
    // groben Schritten, damit die Schattenkanten nicht flimmern.
    const sunDir = new THREE.Vector3(-0.35, 0.8, 0.28).normalize();
    const SHADOW_NEAR = 85;
    let shadowTight = false;
    // In der Übersicht gilt dasselbe in Stufen: je näher die Kamera am Boden ist, desto kleiner der Ausschnitt
    // (`half`, in festen Stufen ×1,3) – wer an ein Dorf heranzoomt, bekommt scharfe Schatten statt eines Schleiers.
    let shadowHalf = worldSpan * 0.46;
    const SHADOW_FULL = worldSpan * 0.46;
    const focusShadow = (p, half) => {
        let h = SHADOW_FULL;
        if (p) { h = SHADOW_NEAR; while (h < (half || 0)) h *= 1.3; if (h >= SHADOW_FULL * 0.85) { h = SHADOW_FULL; p = null; } }
        shadowTight = !!p;
        if (h !== shadowHalf) {
            shadowHalf = h;
            sc.left = -h; sc.right = h; sc.top = h; sc.bottom = -h; sc.updateProjectionMatrix();
            sun.shadow.normalBias = Math.max(0.08, 0.35 * h / SHADOW_FULL);   // kleiner Ausschnitt = feinere Karte = weniger Abstand nötig
            if (!p) sun.target.position.set(0, 0, 0);
        }
        if (!p) return;
        const step = h / 7;
        sun.target.position.set(Math.round(p.x / step) * step, 0, Math.round(p.z / step) * step);
        sun.position.copy(sun.target.position).addScaledVector(sunDir, worldSpan * 0.9);
    };
    // Himmelslicht (kühl von oben, warm reflektiert vom Schnee) — sorgt für
    // Plastizität in den Schatten statt flachem Grau.
    const hemiLight = new THREE.HemisphereLight(topC.getHex(), 0xa8bcd2, 0.85);
    scene.add(hemiLight);
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.26);
    scene.add(ambientLight);
    // Schwaches Gegenlicht: hebt Silhouetten von Bergen und Bäumen ab.
    const rim = new THREE.DirectionalLight(0xcfe2f5, 0.34);
    rim.position.set(worldSpan * 0.5, worldSpan * 0.35, -worldSpan * 0.45);
    scene.add(rim);

    // Sichtbare Sonne + weiches Strahlen-Halo (Billboard, additiv)
    // Sie steht weit HINTER der Bergkulisse. Vorher saß sie 1.4 Kartenbreiten vom
    // Mittelpunkt: beim Herauszoomen kam ihr die Kamera so nah, dass sie zum
    // riesigen weißen Fleck wurde. Größe und Halo sind mitskaliert – vom Gebiet aus
    // wirkt sie gleich groß. Der Dunst erfasst sie nicht mehr (er hatte sie abends
    // nur zufällig verschluckt); stattdessen folgt sie dem Sonnenstand und blendet
    // aus, sobald die Abendsonne (sunDisc/sunHalo weiter unten) übernimmt.
    const SUN_ORB_DIST = Math.min(worldSpan * 3.4, Math.min(4200, worldSpan * 4.2) * 0.82);
    const sunOrb = (function addSun() {
        const sunDir = sun.position.clone().normalize();
        const sunPos = sunDir.multiplyScalar(SUN_ORB_DIST);
        const k = SUN_ORB_DIST / (worldSpan * 1.4);
        // Kern
        const core = new THREE.Mesh(new THREE.SphereGeometry(worldSpan * 0.03 * k, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false, transparent: true, depthWrite: false }));   // ohne Tiefe: die Sonnenstrahlen zählen sie zum Himmel
        core.position.copy(sunPos); scene.add(core);
        // radialer Glow via CanvasTexture
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const ctx = cv.getContext('2d');
        const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grd.addColorStop(0, 'rgba(255,244,214,0.9)');
        grd.addColorStop(0.25, 'rgba(255,236,180,0.5)');
        grd.addColorStop(1, 'rgba(255,236,180,0)');
        ctx.fillStyle = grd; ctx.fillRect(0, 0, 128, 128);
        const tex = new THREE.CanvasTexture(cv);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        halo.scale.setScalar(worldSpan * 0.42 * k);
        halo.position.copy(sunPos); scene.add(halo);
        return { core, halo };
    })();

    // Wolken am Himmel
    // ===== HIMMEL =====
    // Verlaufshimmel statt flacher Hintergrundfarbe; er folgt dem Tageslicht. (Die Berge am
    // Horizont sind echtes Gelände – siehe UMLAND weiter unten.)
    const skyDome = makeSkyDome(Math.min(4200, worldSpan * 4.2));
    scene.add(skyDome);
    // ===== UMLAND =====
    // Hinter dem Kartenrand geht dieselbe Landschaft weiter (Surround3D.js): erst das mit erzeugte
    // Gebiet, dahinter die Landschaftsformel bis in den Horizontdunst. Früher standen hier eine
    // Schürze, die rundum gleich abfiel, und Bergketten als Ringe um die Karte.
    const surround = hasOuter ? buildSurround(world, gridSize, {
        hScale, tileSize: tile, theme, rockCol: rockStyle.base, snowUniforms: snowU, terrain,
        waterDepth: outerWorld.waterDepth,
        forest: FOREST_MIX_TABLE[level?.id] || FOREST_MIX_TABLE.alpen,
        inBelt: forestBelt ? inForestBelt : null, beltEnd: BELT_END,
        treeBudget: smallTouch ? 18000 : 28000,
        levelId: level?.id, seed: level?.terrain?.seed || 7, reliefSize: smallTouch ? 512 : 1024        // Gebirgsketten in der Ferne (FarRanges3D.js)
    }) : null;
    if (surround) {
        scene.add(surround);
        snowU.uRim.value.set(surround.userData.reach * 0.68, surround.userData.reach * 0.97);
        surround.userData.setSnowLoad(weather.treeLoad);
    }
    /**
     * Normalen des Spielfelds neu rechnen. Am Rand kennt das Netz nur seine eigene Seite – dort
     * kommt die Normale aus dem Gelände beiderseits der Kante, genau wie beim Umland. Sonst
     * zeichnete sich die Kartenkante als feine Lichtlinie ab.
     */
    const _en = [0, 1, 0];
    let normHold = false;                       // mehrere Eingriffe hintereinander: Normalen erst am Ende rechnen
    const recomputeTerrainNormals = () => {
        if (normHold) return;
        terrain.geometry.computeVertexNormals();
        if (!surround) return;
        const nrm = terrain.geometry.attributes.normal, arr = nrm.array, G = gridSize;
        const fix = (vi) => { surround.userData.edgeNormal(vi, _en); arr[vi * 3] = _en[0]; arr[vi * 3 + 1] = _en[1]; arr[vi * 3 + 2] = _en[2]; };
        for (let k = 0; k < G; k++) { fix(k); fix((G - 1) * G + k); fix(k * G); fix(k * G + G - 1); }
        nrm.needsUpdate = true;
    };
    recomputeTerrainNormals();
    // ===== ORTSCHAFTEN =====
    // Rein dekorativ, aber Ausgangspunkt des Skigebiets: ab Level 2 gibt es
    // mehrere Orte (bis zu drei), die der Spieler mit Liften und Pisten
    // erschließen kann. In jedem Ort kommen Gäste an.
    const villages = [];
    let nearOld = [];                                            // Nebenorte, die im Gebiet stehen (Spielstand: nv)
    const VSTYLE = {
        mittelgebirge: 'schwarzwald', vorland: 'alpin', alpen: 'alpin', schweiz: 'alpin',
        frankreich: 'alpin', italien: 'dolomiten', norwegen: 'nordisch',
        rockies: 'nordamerika', kanada: 'nordamerika', anden: 'anden', japan: 'japan'
    };
    const VNAMES = {
        mittelgebirge: ['Tannbach', 'Hinterzell', 'Falkenau'],
        vorland:       ['Steibach', 'Oberau', 'Weitnau'],
        alpen:         ['Grünwald', 'Sankt Leonhard', 'Achenkirch'],
        schweiz:       ['Zermatten', 'Grindelbach', 'Saas Fee'],
        frankreich:    ['Val Clair', 'Montfort', 'Les Deux Bois'],
        italien:       ['Val Serena', 'Colfosco', 'San Vito'],
        norwegen:      ['Fjordvik', 'Storhaugen', 'Bjørndal'],
        rockies:       ['Elk Ridge', 'Silver Creek', 'Pinehurst'],
        kanada:        ['Cedar Bay', 'Mount Hollis', 'Fraser Falls'],
        anden:         ['Punta Nevada', 'El Cóndor', 'Río Blanco'],
        japan:         ['Yukimura', 'Shirakane', 'Asahidake']
    };
    const clouds = makeClouds(worldSpan, 12, _maxH * hScale * 1.25);
    scene.add(clouds);
    // Wolkenschicht darüber (Sky3D.js): Bedeckung folgt dem Wetter, gestellt in applyDaylight
    const cloudLayer = makeCloudLayer(worldSpan, _maxH * hScale * 1.25 + worldSpan * 0.3);
    scene.add(cloudLayer);
    snowU.uCrag.value = CRAGS[level?.id] ?? 0.5;
    snowU.uAlpenH.value.set(_maxH * hScale * 0.42, _maxH * hScale * 0.95);     // Alpenglühen: von hier an aufwärts
    // Lichtbahnen durch Wolkenlücken (Sky3D.js)
    const lightShafts = makeLightShafts(worldSpan, cloudLayer.userData.height);
    scene.add(lightShafts);
    const _shFocus = new THREE.Vector3(), _shFwd = new THREE.Vector3();
    let SHAFT_K = 1.0;
    let cloudCover = 0.45, skyLastT = null;
    const COVER = { heavy: 0.97, snow: 0.86, light: 0.68, clear: 0.34, mild: 0.22, warm: 0.13 };

    // ===== BAUPHASE: neu geplante Lifte/Gebäude wachsen mit Gerüst hoch =====
    const constructions = [];
    const startConstruction = (obj, dur, onDone, anchor = null, ropeLine = null) => {
        // ===== BAUSTELLE (Construction3D.js) =====
        // Steht als eigene Gruppe in der Szene, NICHT im Gebäude – das Gebäude wächst über seinen Höhenmaßstab, und
        // früher wuchsen Kräne und Zaun gestaucht mit. Beim Nachbauen eines Spielstands entfällt sie.
        const sites = [];
        const addSite = (pos, ry, o) => {
            const c = Math.cos(ry), sn = Math.sin(ry);
            const ground = (lx, lz) => {
                const wx2 = pos.x + lx * c + lz * sn, wz2 = pos.z - lx * sn + lz * c;
                return Math.max(-2.5, Math.min(2.5, yAtSmooth((wx2 + half) / tile, (wz2 + half) / tile) - pos.y));
            };
            const site = makeBuildSite({ ...o, ground, dur, seed: Math.round(pos.x * 7.3 + pos.z * 3.1) });
            site.position.copy(pos); site.rotation.y = ry;
            scene.add(site); nightLit.push(site); sites.push(site);
        };
        if (!replaying) {
            try {
                if (anchor) {
                    const ry = ropeLine ? Math.atan2(ropeLine.b.x - ropeLine.a.x, ropeLine.b.z - ropeLine.a.z) : 0;
                    addSite(anchor, ry, { hx: 2.3, hz: 3.0, h: 4.6, big: true });
                    if (ropeLine) addSite(ropeLine.b, ry + Math.PI, { hx: 2.3, hz: 3.0, h: 4.6, small: true });
                } else {
                    // Grundriss und Höhe des fertigen Baus in seiner eigenen Ausrichtung messen
                    const ry = obj.rotation.y; obj.rotation.y = 0; obj.updateMatrixWorld(true);
                    const bb = new THREE.Box3().setFromObject(obj), p0 = obj.position, hh = Math.min(12, bb.max.y - p0.y);
                    // Grundriss nur aus dem, was wirklich hoch ist (Terrassen, Vorplätze und Gärten zählen nicht mit –
                    // sonst steht ein kleines Haus in einem riesigen Gerüst)
                    const fb = new THREE.Box3(), v = new THREE.Vector3(), yMin = p0.y + Math.max(0.6, hh * 0.3);
                    obj.traverse((ch) => {
                        const pa = ch.isMesh && ch.visible && ch.geometry?.attributes?.position;
                        if (!pa || pa.isInterleavedBufferAttribute) return;
                        const step = Math.max(1, Math.floor(pa.count / 4000));
                        for (let k = 0; k < pa.count; k += step) { v.fromBufferAttribute(pa, k).applyMatrix4(ch.matrixWorld); if (v.y > yMin) fb.expandByPoint(v); }
                    });
                    const use = fb.isEmpty() ? bb : fb;
                    obj.rotation.y = ry; obj.updateMatrixWorld(true);
                    addSite(p0.clone(), ry, { hx: (use.max.x - use.min.x) / 2, hz: (use.max.z - use.min.z) / 2, cx: (use.max.x + use.min.x) / 2 - p0.x, cz: (use.max.z + use.min.z) / 2 - p0.z, h: hh * 0.9 });
                }
            } catch (err) { console.warn('[Baustelle]', err); }
        }
        const grow = !anchor; // Gebäude wachsen; Lifte nicht skalieren (nur Gerüst)
        if (grow) obj.scale.y = 0.04;
        // ===== SEILFLUG MIT DEM LASTENHELIKOPTER =====
        // Beim Bau einer Seilbahn fliegt ein Schwerlasthubschrauber das
        // Zugseil über die gesamte Trasse ein — mehrere Flüge über die
        // Bauzeit verteilt.
        let cargo = null;
        if (ropeLine) {
            cargo = makeCargoHeli();
            cargo.visible = false;
            scene.add(cargo);
        }
        constructions.push({ obj, sites, t: 0, dur, onDone, grow, cargo, ropeLine });
    };
    const updateConstructions = (dt) => {
        for (let i = constructions.length - 1; i >= 0; i--) {
            const c = constructions[i]; c.t += dt; const p = Math.min(1, c.t / c.dur);
            if (c.grow) {
                // Stufenweise wie im Rohbau: 5 "Etagen", jede wächst weich an.
                const steps = 5;
                const st = Math.min(steps - 1, Math.floor(p * steps));
                const within = p * steps - st;
                const e = within * within * (3 - 2 * within);
                c.obj.scale.y = 0.04 + ((st + e) / steps) * 0.96;
            }
            for (const st of c.sites) st.userData.update(c.t, p);
            // Lastenheli: pendelt über der Trasse und legt das Seil aus
            if (c.cargo) {
                const LEG = c.dur / 3;                    // drei Flüge über die Bauzeit
                const f2 = (c.t % LEG) / LEG;
                const backLeg = Math.floor(c.t / LEG) % 2 === 1;
                const fr = backLeg ? 1 - f2 : f2;
                const A2 = c.ropeLine.a, B2 = c.ropeLine.b;
                const hx = A2.x + (B2.x - A2.x) * fr;
                const hz = A2.z + (B2.z - A2.z) * fr;
                const hy = A2.y + (B2.y - A2.y) * fr + 13 + Math.sin(c.t * 0.7) * 0.6;
                c.cargo.visible = p < 0.92;
                c.cargo.position.set(hx, hy, hz);
                // Nase in Flugrichtung
                const dxh = (B2.x - A2.x) * (backLeg ? -1 : 1);
                const dzh = (B2.z - A2.z) * (backLeg ? -1 : 1);
                c.cargo.rotation.y = Math.atan2(dxh, dzh);
                c.cargo.rotation.z = Math.sin(c.t * 0.9) * 0.05;   // leichte Querlage
                if (c.cargo.userData.update) c.cargo.userData.update(c.t);
            }
            if (p >= 1) {
                for (const st of c.sites) { scene.remove(st); const k = nightLit.indexOf(st); if (k >= 0) nightLit.splice(k, 1); st.userData.dispose(); }
                if (c.cargo) scene.remove(c.cargo);
                if (c.grow) c.obj.scale.y = 1;
                if (c.onDone) c.onDone();
                constructions.splice(i, 1);
            }
        }
    };


    // ===== DEMO-ANLAGE =====
    const updaters = [];
    const liftHandles = []; // Lifte mit setOccupancy — für Sessel-Besetzung nach Auslastung
    // Anlagen mit Nachtbeleuchtung (Kabinenlicht + Mast-Blinklichter)
    const nightLit = [];
    if (surround) nightLit.push(surround);          // Lichter der fernen Dörfer
    // Fahrzeuge mit eigener Nachtbeleuchtung (Pistenraupen, Rettungsheli,
    // Skidoo). `cats` lebt in einer inneren Funktion und ist im Renderloop
    // nicht sichtbar — deshalb tragen sich die Meshes hier zentral ein.
    const nightVehicles = [];
    const floodlights = []; // Flutlichtmasten — nachts an (via applyDaylight)
    // ===== WIND: langsam drehende Richtung mit einzelnen Böen =====
    // `wind.x/z` ist die normierte Richtung, `strength` schwankt zwischen
    // leichter Brise und kräftiger Böe. Treibt Schnee, Fahnen und Baumwipfel.
    const wind = { x: 0.8, z: 0.6, strength: 0.35, dir: Math.random() * Math.PI * 2,
                   // Böen: `gust` 1 solange eine läuft, `gustF` ist ihr
                   // Verlauf 0..1, `gustPos` die Lage der Front quer zur Karte.
                   gustT: 12, gust: 0, gustAge: 0, gustPeak: 1.2, gustPos: 0, gustF: 0,
                   // Flauten: `lull` 1 solange eine läuft
                   lullT: 30, lull: 0, lullAge: 0, lullLen: 20 };
    const flags = [];
    let flagTurn = 0;        // wehende Fahnen/Wimpel (werden beim Bau gesammelt)
    const updateWind = (t, dt) => {
        // Richtung dreht sich sehr langsam, Stärke pulsiert in Böen
        wind.dir += dt * 0.05 * Math.sin(t * 0.07);
        wind.x = Math.cos(wind.dir); wind.z = Math.sin(wind.dir);
        // ===== FLAUTEN =====
        // Ohne sie lag der Grundwind nie unter 18 % und die Fahnen standen
        // permanent halb aus. Jetzt schläft der Wind zwischendurch komplett
        // ein und die Tücher hängen senkrecht am Mast.
        wind.lullT -= dt;
        if (wind.lullT <= 0 && wind.lull <= 0) {
            wind.lullT = 55 + Math.random() * 70;
            wind.lull = 1; wind.lullAge = 0;
            wind.lullLen = 16 + Math.random() * 18;
        }
        let calm = 0;
        if (wind.lull > 0) {
            wind.lullAge += dt;
            const u2 = wind.lullAge / wind.lullLen;
            if (u2 >= 1) wind.lull = 0;
            else calm = Math.sin(u2 * Math.PI);      // sanft ein und aus
        }
        const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.13 + 1.7);
        // ===== EINZELNE BÖEN =====
        // Über dem gleichmäßigen Grundwind liegen seltene, kurze Böen. Sie
        // laufen als Front über das Gelände: erst schwillt der Wind an, dann
        // fegt eine Schneefahne durch, dann flaut es wieder ab.
        wind.gustT -= dt;
        if (wind.gustT <= 0 && wind.gust <= 0) {
            wind.gustT = 34 + Math.random() * 46;      // alle ~35-80 s eine Bö
            wind.gust = 1;
            wind.gustAge = 0;
            wind.gustPeak = 0.9 + Math.random() * 0.8;
            // Startpunkt am windzugewandten Kartenrand
            wind.gustPos = -worldSpan * 0.62;
        }
        let gustF = 0;
        if (wind.gust > 0) {
            wind.gustAge += dt;
            const GUST_LEN = 9;                        // Dauer einer Bö
            const u = wind.gustAge / GUST_LEN;
            if (u >= 1) { wind.gust = 0; }
            else {
                // Glockenkurve: sanft an, kurz voll, sanft ab
                gustF = Math.sin(u * Math.PI);
                gustF *= gustF;
                wind.gustPos = -worldSpan * 0.62 + u * worldSpan * 1.24;
            }
        }
        wind.gustF = gustF;
        // Eine Bö bricht jede Flaute sofort — deshalb erst dämpfen, dann Bö.
        wind.strength = Math.min(1.6, (0.18 + gust * 0.82) * (1 - calm * 0.97)
                                      + gustF * wind.gustPeak);
        // Anlagen informieren: hängende Kabinen legen sich in die Bö.
        setWindGust(gustF * wind.gustPeak, wind.dir);
        TREE_WIND.uTW.value.set(t, wind.x, wind.z, wind.strength);      // Bäume wiegen mit
        // ===== FAHNEN =====
        // Der Mast bleibt stehen, das TUCH dreht sich in die Windrichtung und
        // wird von einer wandernden Welle verformt (siehe makeFlagCloth).
        // Die Drehung enthält ein leichtes Gieren, damit nicht alle Fahnen
        // exakt parallel stehen — echte Fahnen pendeln um die Windrichtung.
        flagTurn = (flagTurn + 1) % 3;
        let flagI = 0;
        for (const f of flags) {
            const yaw2 = Math.sin(t * (0.9 + wind.strength * 1.4) + f.phase) * (0.05 + wind.strength * 0.22);
            // Das Tuch hängt oft in einer schon gedrehten Gruppe (Station,
            // Gebäude). Ohne Abzug dieser Elterndrehung zeigte es nicht in
            // die echte Windrichtung.
            f.mesh.rotation.y = -wind.dir - f.parentYaw + yaw2;
            if (f.wave) {
                // Die Tuchwelle rechnet jede Fahne neu (samt Normalen) – bei vielen Stationen ein Fünftel der Rechenzeit
                // je Bild. Deshalb reihum: jede Fahne nur in jedem dritten Bild.
                // Nur Fahnen in der Nähe wehen wirklich: weiter weg sieht man die Welle nicht (dort selten, damit das Tuch
                // der Windstärke folgt).
                if (flagI++ % 3 === flagTurn) {
                    if (!f.wp) { f.mesh.updateWorldMatrix(true, false); f.wp = new THREE.Vector3().setFromMatrixPosition(f.mesh.matrixWorld); }
                    const fd = f.wp.distanceToSquared(camera.position);
                    if (fd < 110 * 110 || ((f.skip = (f.skip || 0) + 1) % 24 === 0)) f.wave(t, wind.strength);
                }
                f.mesh.rotation.z = Math.sin(t * 1.7 + f.phase) * 0.04 * wind.strength;
            } else {
                // Fallback für einfache Brett-Fahnen ohne Tuchgeometrie
                const flutter = Math.sin(t * (5 + wind.strength * 6) + f.phase) * (0.1 + wind.strength * 0.35);
                f.mesh.rotation.z = flutter;
                if (f.mesh.scale) f.mesh.scale.x = 0.55 + wind.strength * 0.45;
            }
        }
    };
    // Fahnen registrieren, damit sie im Wind wehen
    const registerFlags = (obj) => {
        obj.traverse?.((o) => {
            if (o.isMesh && o.userData && o.userData.isFlag) {
                // Aufsummierte Y-Drehung aller Elterngruppen
                let py = 0;
                for (let q = o.parent; q; q = q.parent) py += q.rotation?.y || 0;
                flags.push({ mesh: o, phase: Math.random() * 6.28, parentYaw: py,
                             wave: o.userData.flagWave || null });
            }
        });
    };

    (function buildResort() {
        // Tal- und Bergstation auf bebaubaren Grund setzen (nie auf Fels/Wasser)
        const vSnap = snapToBuildable(RVX, RVY), sSnap = snapToBuildable(RSX, RSY);
        const sx = Math.round(sSnap.gx), sy = Math.round(sSnap.gy), vx = Math.round(vSnap.gx), vy = Math.round(vSnap.gy);
        const valley=worldPos(vx,vy), summit=worldPos(sx,sy);

        if (!START_EMPTY) {
        // Terrain-Profil entlang der Liftlinie (Seil folgt dem Berg)
        const samples = liftSamples(vx, vy, sx, sy);

        const lift = makeLift(valley, summit, samples, { maxMast: 14, ...liftOpts });
        // Startlift: Felsen entlang seiner Trasse ebenfalls räumen
        if (rocks?.userData?.clearAlong) {
            rocks.userData.clearAlong([{ gx: RVX, gy: RVY }, { gx: RSX, gy: RSY }], 4.5);
        }
        scene.add(lift.group); applyGlassEnv(lift.group); registerFlags(lift.group); updaters.push(lift.update);
        if (lift.group.userData.setNight) nightLit.push(lift.group); if (lift.setOccupancy) liftHandles.push(lift);
        // Fahrzeuge an die Lift-Route hängen (echte Sitzplatzvergabe).
        // `demoLift` selbst liegt in einer anderen Funktion — die Route wird
        // deshalb über guestRoutes gesucht.
        {
            const lr = guestRoutes.find(r => r.kind === 'lift' && !r.model);
            if (lr) lr.model = lift;
        }
        // Der Start-Lift zählt wie ein gebauter Lift: Gäste kommen, kaufen Tickets,
        // er ist anklickbar und erscheint in Aufgaben/Statistik.
        built.lift++;
        addSelectable({ type: 'lift', cost: 15000, x: valley.x, z: valley.z, r: 3.0 });
        placedBuildings.push({ mesh: lift.group, cost: 15000, rec: { x: valley.x, z: valley.z, r: 3.0 }, type: 'lift' });
        // ===== STARTLIFT BELEGT SEIN GRUNDSTÜCK =====
        // Der Start-Lift landete zwar in `placedBuildings`, hat aber NIE
        // Kacheln im Belegungsraster beansprucht. Ortschaften, Straßen und
        // Parkplätze wussten deshalb nichts von ihm — und der Ortsparkplatz
        // landete regelmäßig genau auf der Talstation.
        for (const st0 of [{ gx: vx, gy: vy }, { gx: sx, gy: sy }]) {
            parcelClaim(st0.gx - 3, st0.gy - 3, 7, OCC_BUILD, 'lift');
        }
        }

        const place=(obj,gx,gy,rotY=0,r=2.6,selType=null,selCost=0)=>{
            // ===== AUCH DIE STARTGEBÄUDE RASTEN EIN =====
            // Sie laufen jetzt durch dieselbe Parzellenlogik wie alles, was
            // der Spieler baut: ganze Kacheln, Gebäude mittig darauf.
            const nP = footprintSize(r);
            const tryAt = (cx, cy) => {
                const par = snapToParcel(cx, cy, r);
                if (!par.free) return null;
                for (let yy = par.oy; yy < par.oy + nP; yy++)
                    for (let xx = par.ox; xx < par.ox + nP; xx++)
                        if (!tileBuildable(xx, yy)) return null;
                return par;
            };
            let par = tryAt(gx, gy);
            if (!par) {
                // Spiralsuche in ganzen Kacheln statt auf krummen Kreisbahnen
                outer: for (let ring = 1; ring <= 12; ring++) {
                    for (let a = 0; a < ring * 8; a++) {
                        const an = (a / (ring * 8)) * Math.PI * 2;
                        const nx = Math.round(gx + Math.cos(an) * ring * 1.5);
                        const ny = Math.round(gy + Math.sin(an) * ring * 1.5);
                        if (nx < 3 || ny < 3 || nx > gridSize - 4 || ny > gridSize - 4) continue;
                        const cand = tryAt(nx, ny);
                        if (cand) { par = cand; break outer; }
                    }
                }
            }
            if (!par) par = snapToParcel(gx, gy, r);        // Notnagel: trotzdem setzen
            parcelClaim(par.ox, par.oy, par.n, OCC_BUILD, selType || 'start');
            const fx = par.gx, fy = par.gy;
            const fy2 = footprintStats(fx, fy, r * 0.8).minY;
            // ===== UNTERGRUND EINEBNEN — ABER SPÄTER =====
            // Gebaute Häuser bekommen das seit jeher, die VORGEBAUTEN nicht:
            // sie standen auf dem tiefsten Fußpunkt eines schrägen Hangs und
            // kippten optisch aus dem Gelände. Genau das ließ die
            // Anfangsbebauung schief wirken.
            // `flattenUnderBuilding` ist an dieser Stelle aber noch gar nicht
            // initialisiert (const, weiter unten). Ein `typeof`-Test hilft
            // nicht — bei einem const in der temporalen Todeszone wirft
            // schon der typeof. Die Fälle werden deshalb gesammelt und
            // nachträglich abgearbeitet.
            pendingFlatten.push({ obj, gx: fx, gy: fy, r: Math.max(1.2, par.n * 0.62), y: fy2 });
            obj.position.set(par.x, fy2, par.z); obj.rotation.y = snapYaw(rotY); scene.add(obj); registerFlags(obj); if(obj.userData.update) updaters.push(obj.userData.update);
            if (selType) {
                // Initiale Gebäude laufen durchs selbe System wie gebaute:
                // anklickbar, abreißbar, zählen in Simulation & Statistik
                addSelectable({ type: selType, cost: selCost, x: obj.position.x, z: obj.position.z, r });
                placedBuildings.push({ mesh: obj, cost: selCost, rec: { x: obj.position.x, z: obj.position.z, r },
                                       type: selType, parcel: { ox: par.ox, oy: par.oy, n: par.n } });
                if (built[selType] !== undefined) built[selType]++;
            }
            return obj;
        };
        // (Straßenbau + roadAt sind jetzt global in createScene3D verfügbar: addRoad/roadAt)

        // ===== BASISPLATZ: alles um das flache Pad-Zentrum (Talstation) anordnen =====
        // Richtung bergauf (zum Lift/Gipfel) und quer dazu
        let upx = sx - vx, upy = sy - vy; const ul = Math.hypot(upx, upy) || 1; upx /= ul; upy /= ul;
        const rgx = -upy, rgy = upx;
        const P = (u, s) => ({ gx: vx + upx * u + rgx * s, gy: vy + upy * u + rgy * s });
        // Großer Teer-Parkplatz, talwärts vom Zentrum, aufs Raster eingerastet
        const pk0r = P(-9, 0);
        const pk0 = { gx: snapRoad(pk0r.gx), gy: snapRoad(pk0r.gy) };
        // Achsen-ausgerichteter Parkplatz: nächste Kartenkante bestimmt die Ausrichtung
        const _eL = pk0.gx - IN0 - 2, _eR = (IN1 - 2) - pk0.gx, _eT = pk0.gy - IN0 - 2, _eB = (IN1 - 2) - pk0.gy;
        const _mE = Math.min(_eL, _eR, _eT, _eB);
        const parkEdge = (_mE === _eT) ? 'T' : (_mE === _eB) ? 'B' : (_mE === _eL) ? 'L' : 'R';
        const edgeDir = parkEdge === 'T' ? { x: 0, y: -1 } : parkEdge === 'B' ? { x: 0, y: 1 } : parkEdge === 'L' ? { x: -1, y: 0 } : { x: 1, y: 0 };
        const parkRot = (parkEdge === 'T' || parkEdge === 'B') ? 0 : Math.PI / 2;
        // Kein Parkplatz am Lift — der Startbereich hat nur Lift und Kasse.
        const pgx = pk0.gx, pgy = pk0.gy;   // Bezugspunkt des ehemaligen Parkplatzes
        const xzToPos = (x, z) => worldPosSmooth((x + half) / tile, (z + half) / tile);
        // vordere Reihe zeigt zur Straße; hintere Reihe = Deko-Autos
        // (keine Deko-Autos und keine Stellplätze mehr am Lift — der
        //  Startbereich hat keinen Parkplatz, das erledigen die Ortschaften)

        // Ticketschalter (Kasse) zwischen Parkplatz und Lift
        const tk = P(-3, 3);
        // Leerer Start: auch die Kasse baut der Spieler selbst. Die Stelle bleibt als Treffpunkt im Ort bestehen
        // (Ziel der Anreisenden), bis eine echte Kasse steht.
        const ticket = START_EMPTY ? null : place(makeTicketOffice(), tk.gx, tk.gy, Math.atan2(upx, upy), 2.0, 'ticket', 29200);
        const ticketPos = ticket ? ticket.position.clone() : worldPosSmooth(tk.gx, tk.gy);  // Kasse zählt via place() wie ein gebautes Gebäude
        // Startzustand: NUR Lift + Kasse. Alles andere baut der Spieler selbst.

        // Initiale Zufahrt: GERADE, achsenparallele Straße von der VORDERKANTE des
        // Parkplatzes (NICHT über das Pad) senkrecht zur nächsten Kartenkante.
        const edgeOff = 6; // Tiles vom Pad-Zentrum zur Vorderkante (~Pad-Tiefe/2)
        const sPk = { gx: snapRoad(pgx + edgeDir.x * edgeOff), gy: snapRoad(pgy + edgeDir.y * edgeOff) };
        const border = parkEdge === 'T' ? { gx: sPk.gx, gy: IN0 + 1 }
            : parkEdge === 'B' ? { gx: sPk.gx, gy: IN1 - 1 }
            : parkEdge === 'L' ? { gx: IN0 + 1, gy: sPk.gy }
            : { gx: IN1 - 1, gy: sPk.gy };
        // KEIN initialer Parkplatz mehr: jede Ortschaft bringt ihre eigene
        // Zufahrt und ihren eigenen Parkplatz mit, dort kommen die Gäste an.
        // Der Startbereich besteht nur noch aus Lift und Kasse.
        const bgx = border.gx, bgy = border.gy;
        carEntryKey = roadKey(bgx, bgy);
        mainTicketPos = ticketPos;
        recomputeCarPath();

        // ===== ANKUNFTS-ZYKLUS: reinfahren -> parken -> Leute laufen Skifahren ->
        //        Auto WARTET -> Leute kommen zurück -> rausfahren =====
        // Fahrzeuge werden NACH UND NACH freigeschaltet (siehe activeVehicles unten).
        // Jedes 4. Fahrzeug ist ein Bus mit deutlich mehr Insassen.
        // Deutlich mehr Fahrzeuge als vorher (12): der Pool muss reichen,
        // damit bei hoher Attraktivität in JEDEM Ort laufend Verkehr ist.
        const nCars = 52;
        const arrCars = [], arrWalkers = [];
        _dbgWalkers = arrWalkers;
        _dbgCars = arrCars;
        for (let i = 0; i < nCars; i++) {
            const isBus = (i % 4) === 3;
            const veh = isBus ? makeBus(i >> 2) : makeCar(20 + i);
            veh.visible = false; scene.add(veh);
            const nppl = isBus ? 6 + Math.floor(Math.random() * 5)      // Bus: 6-10 Gäste
                : 1 + Math.floor(Math.random() * 4);                    // Auto: 1-4 Gäste
            // Jedes Fahrzeug gehört zu einem Ort — so kommen in ALLEN
            // Ortschaften Gäste an, nicht nur im Hauptort.
            arrCars.push({ mesh: veh, off: i / nCars, i, nppl, isBus,
                           village: villages.length ? villages[i % villages.length] : null });
            for (let k = 0; k < nppl; k++) {
                const w = makeWalker(30 + i * 11 + k); w.visible = false; scene.add(w);
                const prof = makeGuestProfile(w); prof.state = 'arrive';   // anklickbar
                arrWalkers.push({ mesh: w, carIdx: i, koff: (k - (nppl - 1) / 2) * 0.7, tphase: k * 0.01, prof });
            }
        }
        // =================================================================
        //  ANREISE MIT ECHTER STELLPLATZVERWALTUNG
        //  ----------------------------------------------------------------
        //  Vorher lief jedes Fahrzeug eine feste Zyklusanimation ab und der
        //  "Überlauf" war nur ein Index-Vergleich — ein Auto parkte also auch
        //  auf einem längst vollen Platz, und niemand fuhr je endgültig weg.
        //
        //  Jetzt hat jeder Parkplatz eine Liste echter Stellplätze. Ein Auto
        //  BELEGT einen davon für die Dauer des Skitags und gibt ihn erst am
        //  Ende wieder frei. Ist nichts frei, hält es gar nicht erst an:
        //  es fährt durch und niemand steigt aus.
        //
        //  Busse haben eine eigene Logik: sie brauchen keinen Stellplatz,
        //  halten kurz an der Bushaltestelle und fahren dann wieder ab.
        //  Ohne Haltestelle fahren sie ohne Halt durch.
        // =================================================================
        // ===== GESCHLOSSENE URLAUBSLOGIK =====
        // Wer ankommt, bucht einen Skipass für 1 bis 6 Tage (ein Spieltag =
        // 30 s, siehe sim.dayAcc). Genau so lange steht das Auto, dann
        // reisen die Gäste ab und der Stellplatz wird frei. Tagesgäste sind
        // häufig, Wochenurlauber selten — und mit Hotelbetten im Gebiet
        // bleiben die Leute länger.
        const DAY_SEC = 30;
        const bookDays = () => {
            const r = Math.random();
            const hotels = totalBeds() > 0;
            if (r < 0.45) return 1;
            if (r < 0.75) return 2;
            if (r < 0.90) return hotels ? 3 : 2;
            return hotels ? 4 + Math.floor(Math.random() * 3) : 3;
        };
        const BUS_DWELL = 7;                   // Sekunden Halt an der Haltestelle
        const activeVehicles = () => {
            if (!built.lift) return 0;                                   // ohne Lift kommt niemand
            const lots = parkingLots.filter(l => l.roadPath && l.spots.length).length;
            const busses = built.busstop > 0 ? Math.min(6, 2 + Math.floor((sim.attract || 0) / 25)) : 0;
            if (!lots && !busses) return 0;
            // ===== ZUSTROM AUS DER ATTRAKTIVITÄT =====
            // Bei 100 % Attraktivität fährt der ganze Pool, bei 0 % nur das
            // Minimum von einem Auto je Parkplatz. Werbung steckt bereits im
            // Score. So kommt bei einem guten Gebiet spürbar mehr Verkehr.
            const a = (sim.attract || 0) / 100;
            // Grundverkehr: vier Autos je Parkplatz, darüber wächst es gleichmäßig mit der Attraktivität
            // (mit dem Quadrat kamen bei mittlerem Ruf nur zwei, drei Autos – die Straße wirkte leer).
            const floor = Math.min(nCars, lots * 4);
            // … und wie viele Leute aus den Orten im Tal gerade zu dir wollen statt zu Protzmann
            const wanted = Math.round((floor + a * (nCars - floor)) * (rivalGame.state.met ? 0.7 + 0.6 * rivalGame.tal.flow() : 1));
            return Math.max(lots + busses, Math.min(nCars, wanted + busses));
        };
        const lerpXZ = (ax, az, bx, bz, f) => ({ x: ax + (bx - ax) * f, z: az + (bz - az) * f });
        const faceTo = (mesh, tx, tz) => { const dxx = tx - mesh.position.x, dzz = tz - mesh.position.z; if (Math.hypot(dxx, dzz) > 0.001) mesh.rotation.y = Math.atan2(dxx, dzz); };
        /** Freien Stellplatz auf einem Parkplatz suchen und belegen. */
        const takeSpot = (lot, car) => {
            if (!lot.taken) lot.taken = new Map();
            for (let i = 0; i < lot.spots.length; i++) {
                if (!lot.taken.has(i)) { lot.taken.set(i, car); return i; }
            }
            return -1;
        };
        const freeSpot = (lot, idx) => { if (lot.taken) lot.taken.delete(idx); };
        /** Position der nächsten Bushaltestelle (oder null). */
        /** Nächste Bushaltestelle zu einem Parkplatz — jeder Ort hat seine eigene. */
        const busStopPos = (lot) => {
            let best = null, bd = Infinity;
            for (const b of placedBuildings) {
                if (b.type !== 'busstop') continue;
                if (!lot) return b;
                const d = Math.hypot((b.rec.x + half) / tile - lot.gx, (b.rec.z + half) / tile - lot.gy);
                if (d < bd) { bd = d; best = b; }
            }
            return best;
        };
        // ===== FAHRMODELL DER AUTOS UND BUSSE =====
        // Gefahren wird mit echtem Tempo statt in fester Zeit über die Strecke: anfahren und bremsen, vor Kurven und
        // vor dem Ziel langsamer, Abstand zum Vordermann, rechts auf der eigenen Spur. Der Wagen folgt dem Gefälle
        // (Nase hoch/runter) und neigt sich leicht in die Kurve. `dir` −1 = hinein (p sinkt), +1 = hinaus.
        const CAR_LANE = 0.85;
        const pathLen = (rp) => { if (rp._L == null) { let L = 0; for (let i = 1; i < rp.length; i++) L += Math.hypot(rp[i].gx - rp[i - 1].gx, rp[i].gy - rp[i - 1].gy); rp._L = Math.max(1, L * tile); } return rp._L; };
        const _rdA = {}, _rdB = {}, _rdC = {};
        const xzT = (x, z) => wpTmp((x + half) / tile, (z + half) / tile);
        const pathHead = (rp, p, dir) => {
            const a = roadAt(rp, Math.max(0, Math.min(1, p - dir * 0.012)), _rdA), b = roadAt(rp, Math.max(0, Math.min(1, p + dir * 0.012)), _rdB);
            return Math.atan2(b.gx - a.gx, b.gy - a.gy);
        };
        const carDrive = (c, rp, dir, dt, pEnd, vmax) => {
            const L = pathLen(rp), key = dir + ':' + pEnd;
            if (c._drv !== key || c._rp !== rp) { c._drv = key; c._rp = rp; c.v = dir < 0 ? vmax * 0.85 : 0; c._yaw = null; }
            c._dir = dir;
            const hd = pathHead(rp, c.p, dir);
            // Kurve voraus (rund sieben Einheiten): je enger, desto langsamer
            const ahead = Math.max(0, Math.min(1, c.p + dir * 7 / L));
            let bend = pathHead(rp, ahead, dir) - hd; bend = Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend)));
            let want = vmax / (1 + bend * 2.4);
            // rechtzeitig vor dem Ziel abbremsen
            const dEnd = Math.abs(c.p - pEnd) * L;
            want = Math.min(want, Math.sqrt(2 * 3.5 * dEnd) + 1.0);
            // Abstand zum Vordermann auf derselben Strecke und in derselben Richtung
            for (const o of arrCars) {
                if (o === c || o._rp !== rp || o._dir !== dir || !o.mesh.visible || (o.phase !== 'in' && o.phase !== 'out' && o.phase !== 'stop')) continue;      // auch hinter einem haltenden Bus anstellen
                const gap = (o.p - c.p) * dir * L;
                if (gap > 0 && gap < 9) want = Math.min(want, Math.max(0, (gap - (o.isBus ? 4.4 : 3.2)) * 1.4));
            }
            const dv = want - c.v;
            c.braking = dv < -0.4;
            c.v += Math.max(-7 * dt, Math.min(2.6 * dt, dv));
            if (c.v < 0) c.v = 0;
            c.p += dir * c.v * dt / L;
            if ((dir < 0 && c.p < pEnd) || (dir > 0 && c.p > pEnd)) c.p = pEnd;
            // Lage: rechts der Mittellinie, Nase am Gefälle, leichte Neigung in der Kurve
            const g = roadAt(rp, c.p, _rdC), h2 = pathHead(rp, c.p, dir), hx = Math.sin(h2), hz = Math.cos(h2);
            const cx = g.gx * tile - half - hz * CAR_LANE, cz = g.gy * tile - half + hx * CAR_LANE;
            const wp = xzT(cx, cz), wf = xzT(cx + hx * 0.9, cz + hz * 0.9), wb = xzT(cx - hx * 0.9, cz - hz * 0.9);
            if (c._yaw == null) c._yaw = h2;
            let dy = h2 - c._yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            const turn = Math.max(-3.2 * dt, Math.min(3.2 * dt, dy));
            c._yaw += turn;
            c.mesh.rotation.order = 'YXZ';
            c.mesh.rotation.set(-Math.atan2(wf.y - wb.y, 1.8), c._yaw, Math.max(-0.07, Math.min(0.07, -(turn / Math.max(1e-4, dt)) * c.v * 0.012)));
            c.mesh.position.set(wp.x, (wf.y + wb.y) / 2 + 0.05, wp.z); c.mesh.visible = true;
            if (c.mesh.userData.setBrake) c.mesh.userData.setBrake(c.braking);
            return Math.abs(c.p - pEnd) < 1e-4;
        };
        let _lastT2 = 0, _lastBuildN = -1;
        updaters.push((t) => {
            sim._tNow = t;
            /**
             * ===== WOHIN NACH DEM AUSSTEIGEN? =====
             * Gibt es in Gehweite eine Kasse, gehen die Ankommenden dorthin
             * und kaufen einen Skipass. Gibt es KEINE, laufen sie zum
             * Ortsplatz und bleiben dort stehen — sichtbar wartend, bis der
             * Spieler eine Kasse baut. Vorher liefen sie stur zur
             * Hauptkasse, egal wie weit weg die war.
             */
            const lotDesk = (lot) => {
                if (lot._deskN === placedBuildings.length && lot._desk !== undefined) return lot._desk;
                lot._deskN = placedBuildings.length;
                let best = null, bd = 110;                // max. Gehweite zur Kasse (wie TICKET_WALK_FAR)
                for (const b of placedBuildings) {
                    if (!isTicket(b.type)) continue;
                    const d = Math.hypot((b.rec.x + half) / tile - lot.gx, (b.rec.z + half) / tile - lot.gy);
                    if (d < bd) { bd = d; best = b; }
                }
                lot._desk = best ? { x: best.rec.x, z: best.rec.z, real: true }
                                 : { x: lot.ticketPos.x, z: lot.ticketPos.z, real: false };
                return lot._desk;
            };

            const dt2 = Math.max(0, Math.min(0.2, t - _lastT2)); _lastT2 = t;
            const conn = parkingLots.filter(l => l.roadPath && l.spots.length);
            const nActive = activeVehicles();
            for (let i = nActive; i < arrCars.length; i++) {
                const c = arrCars[i];
                if (c._lot && c._spotIdx >= 0) { freeSpot(c._lot, c._spotIdx); c._spotIdx = -1; }
                c.mesh.visible = false; c._spot = null; c.phase = null;
            }
            if (nActive === 0) {
                for (const c of arrCars) { c.mesh.visible = false; c._spot = null; c.phase = null; }
                for (const w of arrWalkers) w.mesh.visible = false;
                sim.carActive = 0;
                for (const l of parkingLots) { l.occ = 0; if (l.taken) l.taken.clear(); }
                return;
            }
            // Haltepunkt neu bestimmen, sobald sich der Gebäudebestand ändert
            if (_lastBuildN !== placedBuildings.length) {
                _lastBuildN = placedBuildings.length;
                for (const c of arrCars) c._stopP = null;
            }
            for (let ci = 0, cn = Math.min(nActive, arrCars.length); ci < cn; ci++) {
                const c = arrCars[ci];
                // ---- Startzustand ----
                if (!c.phase) {
                    c.phase = 'wait';
                    c.timer = Math.random() * 18;
                    c._spotIdx = -1;
                }
                c.timer -= dt2;

                // ================= BUS =================
                if (c.isBus) {
                    // Ein Bus braucht KEINEN Stellplatz. Er fährt zur
                    // Haltestelle, hält kurz, lässt aussteigen, fährt weiter.
                    const lot = c._lot || conn[c.i % Math.max(1, conn.length)] || conn[0];
                    if (!lot) { c.mesh.visible = false; continue; }
                    c._lot = lot;
                    const rp = lot.roadPath;
                    const bstop = busStopPos(lot);          // Haltestelle DIESES Ortes
                    if (c.phase === 'wait') {
                        c.mesh.visible = false;
                        if (c.timer <= 0) { c.phase = 'in'; c.timer = 9; c.p = 1; }
                        continue;
                    }
                    // ===== HALTEPUNKT =====
                    // Der Bus hält an der Haltestelle, nicht an der Parkplatz-
                    // einfahrt. Dazu wird auf dem Fahrweg der Punkt gesucht,
                    // der der Haltestelle am nächsten liegt.
                    if (bstop && c._stopP == null) {
                        let bi = 0, bd = Infinity;
                        const sx5 = (bstop.rec.x + half) / tile, sy5 = (bstop.rec.z + half) / tile;
                        for (let k = 0; k < rp.length; k++) {
                            const d = Math.hypot(rp[k].gx - sx5, rp[k].gy - sy5);
                            if (d < bd) { bd = d; bi = k; }
                        }
                        // nur wenn die Haltestelle wirklich an DIESER Strasse liegt
                        c._stopP = bd < 7 ? bi / Math.max(1, rp.length - 1) : -1;
                    }
                    const stopP = (bstop && c._stopP != null && c._stopP >= 0) ? c._stopP : -1;
                    if (c.phase === 'in') {                       // Anfahrt über die Straße
                        carDrive(c, rp, -1, dt2, stopP >= 0 ? stopP : 0, 6.5);
                        // Haltestelle erreicht -> anhalten
                        if (stopP >= 0 && c.p <= stopP) {
                            c.p = stopP; c.phase = 'stop'; c.timer = BUS_DWELL; c._dropped = false;
                        }
                        // OHNE Haltestelle an dieser Strasse: durchfahren und wenden
                        else if (c.p <= 0.001) { c.phase = 'out'; c.timer = 0; c.p = 0; c._dropped = false; }
                        continue;
                    }
                    if (c.phase === 'stop') {                     // kurzer Halt an der Haltestelle
                        const g = roadAt(rp, stopP >= 0 ? stopP : 0, _rdC), wp = xzT(g.gx * tile - half, g.gy * tile - half);
                        c.mesh.position.set(wp.x, wp.y + 0.05, wp.z); c.mesh.visible = true;
                        if (!c._dropped) {
                            c._dropped = true;
                            const rev = c.nppl * skiPassPrice() * passBuyShare() * (1 + totalHotels() * 0.12);
                            sim.revenue += rev; sim.dayRevenue += rev; money += rev;
                            sim.served += c.nppl; sim.carActive += c.nppl; sim.carGuestsToday += c.nppl;
                            if (onMoney) onMoney(money);
                        }
                        if (c.timer <= 0) { c.phase = 'out'; c.p = stopP >= 0 ? stopP : 0; }
                        continue;
                    }
                    // 'out' — wieder hinaus und Runde neu beginnen
                    carDrive(c, rp, 1, dt2, 1, 6.5);
                    if (c.p >= 1) {
                        if (c._dropped) sim.carActive = Math.max(0, sim.carActive - c.nppl);
                        c.phase = 'wait'; c.timer = 20 + Math.random() * 30; c.mesh.visible = false;
                    }
                    continue;
                }

                // ================= AUTO =================
                // Jeder Ort bekommt seinen Anteil: Fahrzeug i fährt Parkplatz
                // i mod n an — bei 36 Fahrzeugen und 3 Orten sind das 12 je Ort.
                const lot = c._lot || conn[c.i % Math.max(1, conn.length)];
                if (!lot) { c.mesh.visible = false; continue; }
                c._lot = lot;
                const rp = lot.roadPath, lpadY = lot.padY;
                const ent = rp[0], entW = xzT(ent.gx * tile - half, ent.gy * tile - half);

                if (c.phase === 'wait') {
                    c.mesh.visible = false;
                    if (c.timer <= 0) {
                        // ===== VOLL IST VOLL — ABER ERST WOANDERS SUCHEN =====
                        // Ist der eigene Parkplatz belegt, probiert das Auto
                        // die anderen angebundenen Parkplätze durch — den
                        // nächstgelegenen zuerst. Erst wenn im ganzen Gebiet
                        // nichts frei ist, fährt es an, dreht ab und die
                        // Gäste bleiben aus. Das zählt als Warnung im HUD.
                        c._spotIdx = takeSpot(lot, c);
                        if (c._spotIdx < 0) {
                            const alts = conn.filter(l => l !== lot)
                                .sort((a, b) => Math.hypot(a.gx - lot.gx, a.gy - lot.gy)
                                              - Math.hypot(b.gx - lot.gx, b.gy - lot.gy));
                            for (const alt of alts) {
                                const idx = takeSpot(alt, c);
                                if (idx >= 0) { c._lot = alt; c._spotIdx = idx; c._rerouted = true; break; }
                            }
                        }
                        if (c._spotIdx >= 0) {
                            c.phase = 'in';
                        } else {
                            c.phase = 'reject';
                            // Zähler der jüngsten Abweisungen: nach 40 s Ruhe
                            // beginnt er von vorn, sonst zählt er hoch.
                            if (sim.parkingRejectT == null || t - sim.parkingRejectT > 40) sim.parkingRejects = 0;
                            sim.parkingRejects = (sim.parkingRejects || 0) + 1;
                            sim.parkingRejectT = t;
                        }
                        c.timer = 10; c.p = 1;
                    }
                    continue;
                }
                if (c.phase === 'reject') {
                    // Hinein bis zur Einfahrt, dort wenden, wieder hinaus
                    c.p -= dt2 / 12;
                    const pp = Math.max(0, Math.min(1, c.p < -0 ? 0 : c.p));
                    const g = roadAt(rp, Math.abs(pp), _rdC), wp = xzT(g.gx * tile - half, g.gy * tile - half);
                    c.mesh.position.set(wp.x, wp.y + 0.05, wp.z); c.mesh.visible = true;
                    const ga = roadAt(rp, Math.max(0, Math.abs(pp) + (c.p > 0 ? -0.03 : 0.03)), _rdA);
                    const wa = xzT(ga.gx * tile - half, ga.gy * tile - half);
                    faceTo(c.mesh, wa.x, wa.z);
                    if (c.p <= -1) { c.phase = 'wait'; c.timer = 12 + Math.random() * 20; c.mesh.visible = false; }
                    else if (c.p <= 0) { c.p -= dt2 / 12; }      // Rückweg
                    continue;
                }
                const spot = lot.spots[c._spotIdx % lot.spots.length];
                c._spot = spot; c._padY = lpadY; c._tpos = lot.ticketPos || ticketPos;
                if (c.phase === 'in') {
                    carDrive(c, rp, -1, dt2, 0, 8.5);
                    if (c.p <= 0.001) { c.phase = 'park'; c.timer = 1.4; c.mesh.rotation.x = 0; c.mesh.rotation.z = 0; if (c.mesh.userData.setBrake) c.mesh.userData.setBrake(false); }
                    continue;
                }
                if (c.phase === 'park') {                        // Einparken
                    const f = 1 - Math.max(0, c.timer) / 1.4;
                    const q = lerpXZ(entW.x, entW.z, spot.x, spot.z, f);
                    c.mesh.position.set(q.x, entW.y + (lpadY - entW.y) * f + 0.05, q.z);
                    c.mesh.visible = true;
                    // Erst zum Platz rollen, auf den letzten 30 % gerade in
                    // die Lücke drehen.
                    if (f < 0.7 || lot.rowYaw == null) faceTo(c.mesh, spot.x, spot.z);
                    else {
                        const cur = c.mesh.rotation.y, tgt = lot.rowYaw;
                        let d = tgt - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
                        c.mesh.rotation.y = cur + d * Math.min(1, (f - 0.7) / 0.3);
                    }
                    c._cyc = 0.14;
                    if (c.timer <= 0) {
                        c.phase = 'stay';
                        c.days = bookDays();
                        c.timer = c.days * DAY_SEC;
                        c._stayTotal = c.timer;
                        // Parkgebühr + Skipässe genau EINMAL je Aufenthalt
                        const fee = (lot.price != null ? lot.price : lot.basePrice) || 0;
                        money += fee; sim.revenue += fee; sim.dayRevenue += fee;
                        lot.income = (lot.income || 0) + fee;
                        // Skipässe gibt es nur, wenn im Ort eine Kasse steht.
                        // Ohne Kasse steigen die Leute aus und warten — Geld
                        // fließt dann keins.
                        if (lotDesk(lot).real) {
                            // Mehrtagespass: Tage werden bezahlt, mit leichtem
                            // Mengenrabatt ab dem zweiten Tag.
                            const tage = c.days || 1;
                            const passFaktor = 1 + (tage - 1) * 0.82;
                            const rev = c.nppl * skiPassPrice() * passBuyShare() * passFaktor * (1 + totalHotels() * 0.12);
                            sim.revenue += rev; sim.dayRevenue += rev; money += rev;
                            sim.served += c.nppl; sim.carGuestsToday += c.nppl;
                        }
                        sim.carActive += c.nppl;
                        if (onMoney) onMoney(money);
                    }
                    continue;
                }
                if (c.phase === 'stay') {                        // steht den Skitag über
                    c.mesh.position.set(spot.x, lpadY, spot.z); c.mesh.visible = true;
                    // Ordentlich eingeparkt: alle Autos einer Reihe zeigen in
                    // dieselbe Richtung (quer zur Reihe), statt in dem Winkel
                    // stehen zu bleiben, in dem sie hereingerollt sind.
                    if (lot.rowYaw != null) c.mesh.rotation.y = lot.rowYaw;
                    // ===== FORTSCHRITT FÜR DIE INSASSEN =====
                    // Die Fußgänger-Animation rechnet weiter mit einem
                    // 0..1-Zyklus. Der Aufenthalt wird deshalb auf genau das
                    // Fenster abgebildet, in dem sie unterwegs sind (0.17
                    // aussteigen bis 0.80 zurück am Auto).
                    const stayTotal = c._stayTotal || (c._stayTotal = Math.max(1, c.timer));
                    const done = 1 - Math.max(0, c.timer) / stayTotal;
                    c._cyc = 0.17 + done * 0.63;
                    if (c.timer <= 0) { c.phase = 'leave'; c.timer = 1.4; c._stayTotal = null; }
                    continue;
                }
                if (c.phase === 'leave') {                       // Ausparken
                    c._cyc = 0.84;
                    const f = 1 - Math.max(0, c.timer) / 1.4;
                    const q = lerpXZ(spot.x, spot.z, entW.x, entW.z, f);
                    c.mesh.position.set(q.x, lpadY + (entW.y - lpadY) * f + 0.05, q.z);
                    c.mesh.visible = true; faceTo(c.mesh, entW.x, entW.z);
                    if (c.timer <= 0) {
                        c.phase = 'out'; c.p = 0;
                        // Stellplatz JETZT freigeben — der Nächste darf rein.
                        freeSpot(lot, c._spotIdx); c._spotIdx = -1;
                        sim.carActive = Math.max(0, sim.carActive - c.nppl);
                    }
                    continue;
                }
                // 'out' — Heimfahrt
                carDrive(c, rp, 1, dt2, 1, 8.5);
                if (c.p >= 1) { c.phase = 'wait'; c.timer = 5 + Math.random() * 14; c.mesh.visible = false; }
                if (c.phase === 'in' || c.phase === 'out') c._spot = null;
            }
            // Belegung je Parkplatz für Anzeige und Simulation
            for (const l of parkingLots) l.occ = l.taken ? l.taken.size : 0;
            // Talstation als Lift-Einstieg (dort übernimmt die bestehende Lift-Warteschlange)
            const liftQ = worldPosSmooth(vx + 1.5, vy + 1);
            /**
             * Lift-Sammelpunkt JE PARKPLATZ.
             *
             * Vorher liefen ALLE Ankommenden zur Warteschlange des Startlifts —
             * auch die aus einem 300 Kacheln entfernten Ort. Weil dieser Weg in
             * 12 % des Zyklus abgefahren wird, schossen sie förmlich über die
             * Karte. Jetzt zählt nur ein Lift in echter Gehweite; gibt es
             * keinen, bleiben die Gäste im Ort und warten.
             */
            const lotLiftQ = (lot) => {
                if (lot._liftQ !== undefined && lot._liftQN === guestRoutes.length) return lot._liftQ;
                lot._liftQN = guestRoutes.length;
                let best = null, bd = 26;                 // max. Gehweite zum Lift
                for (const r of guestRoutes) {
                    if (r.kind !== 'lift') continue;
                    const b = routeBottom(r);
                    const d = Math.hypot(b.gx - lot.gx, b.gy - lot.gy);
                    if (d < bd) { bd = d; best = b; }
                }
                lot._liftQ = best ? worldPosSmooth(best.gx + 1.5, best.gy + 1) : null;
                return lot._liftQ;
            };
            for (const w of arrWalkers) {
                const c = arrCars[w.carIdx];
                if (!c._spot) { w.mesh.visible = false; continue; }
                const cyc = (c._cyc + w.tphase) % 1;
                // Wegpunkte: Auto -> Kassen-Schlange -> Lift-Schlange -> (Skifahren) -> Auto
                const S = [c._spot.x, c._spot.z];
                const desk = lotDesk(c._lot);
                const hasDesk = desk.real;
                const K = [desk.x, desk.z];
                const bl = Math.hypot(S[0] - K[0], S[1] - K[1]) || 1;            // Richtung Kasse->Auto
                const bx = (S[0] - K[0]) / bl, bz = (S[1] - K[1]) / bl;
                const qi = (w.koff + 1) * 0.55 + 0.6;                            // Position in der Schlange
                const KQ = [K[0] + bx * qi + w.koff * 0.3, K[1] + bz * qi];      // Kassen-Schlange
                // Lift-Sammelpunkt des EIGENEN Parkplatzes (null = kein Lift in Gehweite)
                const myQ = lotLiftQ(c._lot) || liftQ;
                const hasLift = !!lotLiftQ(c._lot);
                const LQ = [myQ.x + w.koff * 0.5, myQ.z + (w.koff % 2) * 0.5];
                // ===== ECHTES GEHEN STATT ZEITFENSTER =====
                // Vorher wurde die Position aus dem Zyklusanteil interpoliert:
                // ein weiter Weg (Kasse/Lift bis 34 Kacheln) musste in dasselbe
                // Zeitfenster passen wie ein kurzer — die Leute SCHOSSEN dann
                // in gerader Linie über die Karte. Jetzt läuft jeder Gast mit
                // festem Tempo (1.3 Kacheln/s) von seiner aktuellen Position
                // zum Ziel der jeweiligen Phase; dauert es länger, kommt er
                // später an — aber er fliegt nie.
                const WALK_V = 1.3;
                const dtw = Math.max(0, Math.min(0.2, t - (w._t ?? t))); w._t = t;
                let target = null, look = null, hide = false, resetTo = null;
                const canSki = hasLift && hasDesk;
                if (cyc < 0.17) { hide = true; resetTo = S; }
                else if (cyc < 0.34) { target = KQ; look = cyc < 0.27 ? KQ : K; }
                else if (cyc < 0.50) { target = canSki ? LQ : KQ; look = canSki ? [myQ.x, myQ.z] : K; }
                else if (cyc < 0.68) {
                    if (canSki) { hide = true; resetTo = LQ; }             // im Lift / auf der Piste
                    else { target = [KQ[0] + Math.sin(t * 0.7 + w.tphase * 30) * 0.15, KQ[1]]; look = K; }
                }
                else if (cyc < 0.84) { target = S; look = S; }
                else { hide = true; resetTo = S; }
                if (hide) { w.mesh.visible = false; if (resetTo) w._pos = { x: resetTo[0], z: resetTo[1] }; continue; }
                if (!w._pos) w._pos = { x: S[0], z: S[1] };
                let walking = false;
                {
                    const ddx = target[0] - w._pos.x, ddz = target[1] - w._pos.z;
                    const dist = Math.hypot(ddx, ddz);
                    const step = Math.min(dist, WALK_V * dtw);
                    if (step > 1e-4) { w._pos.x += ddx / dist * step; w._pos.z += ddz / dist * step; walking = step > 0.01; }
                }
                const pos = { x: w._pos.x, z: w._pos.z };
                const g = xzToPos(pos.x, pos.z);
                // Höhe: auf dem Teer-Pad starten, weich aufs Gelände übergehen (kein Schweben)
                const nearPad = Math.min(1, Math.hypot(pos.x - c._spot.x, pos.z - c._spot.z) / 4);
                const yb = c._padY * (1 - nearPad) + g.y * nearPad;
                const ph = t * 8 + w.tphase * 40;
                const bob = walking ? Math.abs(Math.sin(ph)) * 0.03 : 0;
                w.mesh.position.set(pos.x, yb + 0.02 + bob, pos.z);
                w.mesh.visible = true;
                if (look) faceTo(w.mesh, look[0] ?? look.x, look[1] ?? look.z);
                const sw = walking ? Math.sin(ph) * 0.5 : 0;                     // Bein-Wackeln nur beim Gehen
                if (w.mesh.userData.legL) { const u = w.mesh.userData; u.legL.rotation.x = sw; u.legR.rotation.x = -sw; if (u.armL) { u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8; } }
            }
        });
        // (kein Deko-Bus mehr — Busse kommen als echte Anreise-Fahrzeuge)

        // (keine Deko-Schneekanonen mehr — Beschneiung baut der Spieler selbst,
        //  sonst stünden Kanonen da, die im Wasserhaushalt gar nicht auftauchen)

        // Pistenraupen: erscheinen erst, wenn eine Garage gebaut ist, und fahren
        // sichtbar AUS der Garage auf die Piste (Anzahl = Stellplätze der Garagen).
        const routeAt = (p) => { // p in 0..1 -> {gx,gy} entlang routePts
            if (!routePts.length) return { gx: RVX, gy: RVY };       // leerer Start: noch keine Abfahrt
            const fi = Math.max(0, Math.min(routePts.length - 1, p * (routePts.length - 1)));
            const i0 = Math.floor(fi), i1 = Math.min(routePts.length - 1, i0 + 1), f = fi - i0;
            const a = routePts[i0], b = routePts[i1];
            return { gx: a.gx + (b.gx - a.gx) * f, gy: a.gy + (b.gy - a.gy) * f };
        };
        const cats = [];   // {mesh, off}
        catList = cats;
        /**
         * Darf eine Pistenraupe hier fahren? Wald, Wasser, Fels und die
         * Grundflächen von Gebäuden sind tabu — gefahren wird auf freien
         * Schneeflächen, Wiesen und natürlich auf den Pisten.
         */
        // ===== GEBÄUDE ALS RASTER FÜR DIE FAHRZEUGE =====
        // catPassable verglich bei JEDEM Aufruf den Punkt mit allen Gebäuden. Die Wegsuche der Raupen ruft es bis zu
        // 20.000-mal auf, und das alle 0,8 s, solange keine freie Sicht zum Ziel besteht – im vollen Gebiet gab das
        // Hänger von 0,4 bis 1,9 s. Jetzt markiert ein Feld je Kachel, ob ihre Mitte im Sperrkreis eines Gebäudes liegt
        // (Radius + 0,6 wie zuvor); neu gerechnet wird nur, wenn sich die Gebäudeliste ändert.
        let bldGrid = null, bldN = -1, bldLast = null;
        const bldFree = (x, y) => {
            const n = placedBuildings.length, last = n ? placedBuildings[n - 1] : null;
            if (!bldGrid || n !== bldN || last !== bldLast) {
                bldN = n; bldLast = last;
                if (!bldGrid) bldGrid = new Uint8Array(gridSize * gridSize); else bldGrid.fill(0);
                for (const b of placedBuildings) {
                    const R = (b.rec.r || 2) + 0.6, cx = (b.rec.x + half) / tile, cy = (b.rec.z + half) / tile, rg = R / tile;
                    const x0 = Math.max(0, Math.floor(cx - rg - 1)), x1 = Math.min(gridSize - 1, Math.ceil(cx + rg + 1));
                    const y0 = Math.max(0, Math.floor(cy - rg - 1)), y1 = Math.min(gridSize - 1, Math.ceil(cy + rg + 1));
                    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
                        if (Math.hypot(b.rec.x - (xx * tile - half), b.rec.z - (yy * tile - half)) < R) bldGrid[yy * gridSize + xx] = 1;
                    }
                }
            }
            return bldGrid[y * gridSize + x] === 0;
        };
        const VEH_NODES = 70000;                          // Wegsuche der Fahrzeuge: höchstens so viele Kacheln
        const catPassable = (gx, gy, maxSlope = 11) => {
            const x = Math.round(gx), y = Math.round(gy);
            if (x < 1 || y < 1 || x >= gridSize - 1 || y >= gridSize - 1) return false;
            // Auf einer Piste ist IMMER frei: sie ist gerodet und gewalzt, auch wenn die Bodenart darunter noch Wald
            // heißt oder der Hang steil ist. Sonst mieden die Raupen genau die Pisten, die sie pflegen sollen.
            try { if (pisteCover && pisteCover.o1[y * gridSize + x] !== 0) return true; } catch { /* ganz am Anfang gibt es die Tabelle noch nicht */ }
            const lc = world.landcover[y * gridSize + x];
            if (lc === 1 || lc === 5 || lc === 6) return false;     // Wald
            if (lc === 2) return false;                             // Wasser
            if (lc === 3) return false;                             // Fels
            // Steilheit erst prüfen, wenn die Hilfsfunktion bereit ist: der
            // Updater kann theoretisch im allerersten Frame laufen.
            if (maxSlope > 0 && typeof slopeAtRaw === 'function' && slopeAtRaw(gx, gy) > maxSlope) return false;
            // keine Fahrt durch Gebäude – aus dem gerasterten Belegungsfeld (eine Abfrage statt einer Rechnung je Gebäude)
            return bldFree(x, y);
        };
        /**
         * Sucht in der Nähe eines Zielpunkts eine befahrbare Stelle. So
         * hangelt sich die Raupe an Waldrändern und Felsen entlang, statt
         * hindurchzufahren.
         */
        const catAvoid = (gx, gy, refX, refY) => {
            if (catPassable(gx, gy)) return { gx, gy };
            // senkrecht zur Fahrtrichtung ausweichen, in wachsendem Abstand
            const dx = gx - refX, dy = gy - refY;
            const l = Math.hypot(dx, dy) || 1;
            const px = -dy / l, py = dx / l;
            for (let d = 1.5; d <= 9; d += 1.5) {
                for (const sgn of [1, -1]) {
                    const nx = gx + px * d * sgn, ny = gy + py * d * sgn;
                    if (catPassable(nx, ny)) return { gx: nx, gy: ny };
                }
            }
            return { gx: refX, gy: refY };   // nichts frei: an Ort und Stelle bleiben
        };
        // NACH der Deklaration zuweisen (sonst TDZ): auch das Rettungs-Skidoo
        // umfährt damit Wald, Fels und Wasser.
        vehAvoid = catAvoid;
        /**
         * Ein Fahrschritt der Raupe: Kurs auf den Zielpunkt nehmen (max.
         * Drehrate), dann in Blickrichtung vorfahren. Ist die Bahn vor der
         * Raupe versperrt, wird nach links/rechts ausgewichen; ist alles zu,
         * bleibt sie stehen. Bewegung entsteht NUR aus Kurs × Geschwindigkeit,
         * damit die Maschine nie quer über den Hang „driftet".
         */
        const CAT_TURN = 1.7;                                    // rad/s
        /**
         * Fahrschritt eines Kettenfahrzeugs (Raupe, Skidoo): Kurs auf den
         * Zielpunkt nehmen (max. Drehrate), in Blickrichtung vorfahren.
         * Versperrte Bahn → Ausweichen mit MERKEN der Seite (Hysterese),
         * damit die Maschine nicht jedes Bild zwischen links und rechts
         * hin und her zuckt. Bewegung entsteht NUR aus Kurs × Tempo.
         */
        const driveVehicle = (v, dt, speedTiles, turnRate, pass = catPassable) => {
            const tg = v._target; if (!tg || dt <= 0) return false;
            const cur = worldToGrid(v.mesh.position.x, v.mesh.position.z);
            const dx = tg.gx - cur.gx, dy = tg.gy - cur.gy;
            const dist = Math.hypot(dx, dy);
            if (v._hdg == null) v._hdg = dist > 1e-3 ? Math.atan2(dx, dy) : 0;
            const setDir = () => { v._dir = { dx: Math.sin(v._hdg), dy: Math.cos(v._hdg) }; };
            if (dist < 0.08) { setDir(); v._route = null; return true; }
            const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
            const foot = v.mesh.userData.foot || { l: 0.8 };
            // Probe knapp vor der Nase: das Raster hält bereits Abstand
            // (catPassable prüft Kachelmitten); ein großer Vorlauf würde
            // Wege sperren, die der Planer gerade freigegeben hat.
            const margin = 0.2;
            // Sichtlinie: ist die Gerade zum Punkt frei (in halben Kacheln abgetastet)?
            // Endpunkt selbst zählt nicht: Station und Verletzter dürfen
            // neben einem Gebäude oder am Steilhang liegen.
            const los = (ax, ay, bx, by) => {
                const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.25));
                for (let k = 1; k < n; k++) { const u = k / n; if (!pass(ax + (bx - ax) * u, ay + (by - ay) * u)) return false; }
                return true;
            };
            const curFree = pass(cur.gx, cur.gy);
            // ===== ROUTE =====
            // Direkt, wenn frei. Sonst wird EINMAL ein Weg um das Hindernis
            // geplant (Pfadsuche auf dem Raster) und danach Wegpunkt für
            // Wegpunkt abgefahren — kein reaktives Hin- und Herzucken.
            let aim = tg;
            // Liegt das Ziel selbst im Sperrbereich (Station, Verletzter am
            // Steilhang), führt der Endanflug ab 6 Kacheln GERADE hinein —
            // ohne Route und ohne Probe, sonst bleibt das Fahrzeug davor stehen.
            const tgBlocked = !pass(tg.gx, tg.gy);
            const finalRun = tgBlocked && dist < 6;
            if (finalRun) { v._route = null; v._noRoute = false; }
            else if (!los(cur.gx, cur.gy, tg.gx, tg.gy)) {
                const R = v._route;
                const stale = !R || Math.hypot(R.tgx - tg.gx, R.tgy - tg.gy) > 2.0;
                if (stale && !(v._planT > 0)) {
                    const A = { x: Math.round(cur.gx), y: Math.round(cur.gy) }, B = { x: Math.round(tg.gx), y: Math.round(tg.gy) };
                    // (Planer prüft Kachelmitten mit derselben Passierbarkeit)
                    // Steht das Fahrzeug selbst im Sperrbereich (Abfahrt an der
                    // Station), dürfen die Nachbarkacheln als Ausfahrt dienen —
                    // sonst gilt das Raster strikt (kein Eckenschneiden).
                    const startBlocked = !pass(A.x, A.y);
                    const chain = findPath(A, B, (x, y) => pass(x, y) || (startBlocked && Math.abs(x - A.x) <= 1 && Math.abs(y - A.y) <= 1), gridSize, 20000, v._nodes || VEH_NODES);
                    v._noWay = !chain;
                    v._planT = chain ? 0.8 : 15;                           // frühestens in 0.8 s neu planen (ohne Weg erst nach 15 s)
                    let pts = null;
                    if (chain) {
                        // Diagonalschritte, deren Mitte ein Hindernis streift
                        // (Gebäuderadius!), über eine Achsen-Ecke führen.
                        for (let k = 0; k + 1 < chain.length; k++) {
                            const p0 = chain[k], p1 = chain[k + 1];
                            if (p0.gx === p1.gx || p0.gy === p1.gy) continue;
                            // Diagonale nur, wenn BEIDE Nachbarkacheln frei sind
                            // (sonst schneidet die Bahn eine belegte Kachel)
                            const e1 = { gx: p1.gx, gy: p0.gy }, e2 = { gx: p0.gx, gy: p1.gy };
                            const ok1 = pass(e1.gx, e1.gy), ok2 = pass(e2.gx, e2.gy);
                            if (ok1 && ok2 && pass((p0.gx + p1.gx) / 2, (p0.gy + p1.gy) / 2)) continue;
                            if (ok1) chain.splice(k + 1, 0, e1); else if (ok2) chain.splice(k + 1, 0, e2);
                            k++;
                        }
                        // Geglättet nur, wenn KEIN Teilstück eine Ecke schneidet;
                        // sonst die rohe Kachelkette (Glätten prüft nur Punkte).
                        pts = smoothPath(chain, pass, 2);
                        for (let k = 0; k + 1 < pts.length; k++) {
                            if (!los(pts[k].gx, pts[k].gy, pts[k + 1].gx, pts[k + 1].gy)) { pts = chain; break; }
                        }
                    }
                    v._route = pts ? { pts, i: 0, tgx: tg.gx, tgy: tg.gy } : null;
                }
                if (v._planT > 0) v._planT -= dt;
                const R2 = v._route;
                if (R2 && R2.pts.length) {
                    // Wegpunkte, die schon erreicht sind, überspringen; dann den
                    // ersten anpeilen, der ~1 Kachel voraus liegt (weiche Kurven)
                    while (R2.i < R2.pts.length - 1 && Math.hypot(R2.pts[R2.i].gx - cur.gx, R2.pts[R2.i].gy - cur.gy) < 0.7) R2.i++;
                    let j = R2.i;
                    while (j < R2.pts.length - 1 && Math.hypot(R2.pts[j].gx - cur.gx, R2.pts[j].gy - cur.gy) < 1.2 && los(cur.gx, cur.gy, R2.pts[j + 1].gx, R2.pts[j + 1].gy)) j++;
                    aim = R2.pts[j];
                } else {
                    // Kein Weg im Raster (z. B. rundum steil): geradeaus aufs
                    // Ziel, nur Wald/Wasser/Fels/Gebäude bremsen noch (hardPass).
                    aim = tg; v._noRoute = true;
                }
            } else { v._route = null; v._noRoute = false; }
            const want = Math.atan2(aim.gx - cur.gx, aim.gy - cur.gy);
            const maxTurn = turnRate * dt;
            const diff = wrap(want - v._hdg);
            v._hdg += Math.max(-maxTurn, Math.min(maxTurn, diff));
            const slow = Math.abs(diff) > 1.2 ? 0.35 : Math.abs(diff) > 0.5 ? 0.7 : 1;
            const step = Math.min(dist, speedTiles * dt * slow);
            setDir();
            // Letzte Sicherung direkt vor der Nase (z. B. frisch gebautes Haus)
            const px = cur.gx + Math.sin(v._hdg) * (step + margin), py = cur.gy + Math.cos(v._hdg) * (step + margin);
            // Nur sperren, wenn wir NICHT ohnehin schon im Sperrbereich stehen
            // (Abfahrt an der Station) und das Ziel nicht direkt vor uns liegt.
            // Ausnahme: das Ziel liegt selbst im Sperrbereich (Station, Verletzter
            // am Steilhang) — dann darf der Endanflug hinein, wenn er geradeaus
            // aufs Ziel zeigt und nicht mehr weit ist.
            const probeOk = v._noRoute ? pass(px, py, 0) : pass(px, py);
            if (curFree && !finalRun && !probeOk) {
                // Noch in der Drehung: Weg behalten und auf der Stelle weiterdrehen. Ihn hier zu verwerfen ließ das Fahrzeug
                // wieder geradeaus aufs Ziel schauen, neu planen, zurückdrehen – ohne je loszufahren.
                if (Math.abs(diff) < 0.12) v._route = null;
                return false;
            }
            v.mesh.position.x = (cur.gx + Math.sin(v._hdg) * step) * tile - half;
            v.mesh.position.z = (cur.gy + Math.cos(v._hdg) * step) * tile - half;
            return false;
        };
        // ===== RAUPEN KOMMEN IMMER WEITER (25. Dez. 2026) =====
        // Sie blieben hängen, wenn die Wegsuche nichts fand (Piste zu weit weg oder von Steilhang umgeben): dann ging es stur
        // geradeaus, bis etwas im Weg stand – und dort standen sie minutenlang. Jetzt sucht die Raupe in drei Stufen: wie
        // bisher, dann auch über steile Hänge, zuletzt auch durch Wald und Fels (nie durch Wasser oder Gebäude). Hilft das
        // alles nicht, gibt sie den Auftrag ab (`_lvl` 3) und nimmt sich den nächsten.
        const CAT_NODES = 300000;
        const catLevels = [catPassable, (x, y) => catPassable(x, y, 30), (gx, gy) => {
            const x = Math.round(gx), y = Math.round(gy);
            if (x < 1 || y < 1 || x >= gridSize - 1 || y >= gridSize - 1) return false;
            if (pisteCover && pisteCover.o1[y * gridSize + x] !== 0) return true;
            return world.landcover[y * gridSize + x] !== 2 && bldFree(x, y);
        }];
        const catReset = (c) => { c._lvl = 0; c._route = null; c._planT = 0; c._noWay = false; c._stillT = 0; c._stillAt = null; };
        const driveCat = (c, dt) => {
            c._nodes = CAT_NODES;
            // Die Halle ist selbst Baufläche: rund um die Garage und um eine Stelle, an der die Raupe schon in einer Sperrfläche
            // steht, darf sie heraus- und hineinfahren. Ohne das fand die Wegsuche schon am Tor keinen Weg.
            const lv = catLevels[Math.min(2, c._lvl || 0)], here = worldToGrid(c.mesh.position.x, c.mesh.position.z);
            if (lv(here.gx, here.gy)) { if (c._exit && Math.hypot(here.gx - c._exit.gx, here.gy - c._exit.gy) > 9) c._exit = null; }
            else if (!c._exit || Math.hypot(here.gx - c._exit.gx, here.gy - c._exit.gy) > 9) c._exit = here;
            const near = (q, x, y) => q && Math.abs(x - q.gx) < 9 && Math.abs(y - q.gy) < 9 && Math.hypot(x - q.gx, y - q.gy) < 9;
            const pass = (x, y) => lv(x, y) || ((near(garagePos, x, y) || near(c._exit, x, y)) && x > 1 && y > 1 && x < gridSize - 2 && y < gridSize - 2 && lcAt(x, y) !== 2);
            driveVehicle(c, dt, MAX_SPEED.cat / tile, CAT_TURN, pass);
            const m = c.mesh.position; c._stillT = (c._stillT || 0) + dt;
            if (!c._stillAt || Math.hypot(m.x - c._stillAt.x, m.z - c._stillAt.z) > 0.8) { c._stillAt = { x: m.x, z: m.z }; c._stillT = 0; }
            // kein Weg gefunden oder drei Sekunden nicht vom Fleck: nächste Stufe
            if (c._noWay || c._stillT > 3) { const l = (c._lvl || 0) + 1; catReset(c); c._lvl = Math.min(3, l); }
        };
        /** Auf der eigenen Piste: einfach der Bahn nach. Dort steht nichts im Weg, also braucht es weder Wegsuche noch Probe. */
        const followPiste = (c, dt) => {
            const cur = worldToGrid(c.mesh.position.x, c.mesh.position.z), dx = c._target.gx - cur.gx, dy = c._target.gy - cur.gy, d = Math.hypot(dx, dy);
            if (c._hdg == null) c._hdg = Math.atan2(dx, dy);
            let df = Math.atan2(dx, dy) - c._hdg; df -= Math.PI * 2 * Math.round(df / (Math.PI * 2));
            c._hdg += Math.max(-CAT_TURN * dt, Math.min(CAT_TURN * dt, df));
            const st = Math.min(d, MAX_SPEED.cat / tile * dt * (Math.abs(df) > 1.2 ? 0.25 : Math.abs(df) > 0.5 ? 0.7 : 1));
            c.mesh.position.x += Math.sin(c._hdg) * st * tile; c.mesh.position.z += Math.cos(c._hdg) * st * tile;
            c._dir = { dx: Math.sin(c._hdg), dy: Math.cos(c._hdg) }; c._route = null; c._stillT = 0; c._stillAt = null;
        };
        const sledPassable = (gx, gy, maxSlope = 18) => catPassable(gx, gy, maxSlope);
        sledDrive = (v, dt) => driveVehicle(v, dt, 2.6 / tile, 2.4, sledPassable);
        searchDrive = (v, dt, sp) => driveVehicle(v, dt, sp / tile, 3, sledPassable);
        // Erreichbarkeit: gibt es überhaupt einen Weg (Wald, Wasser, Fels,
        // Gebäude umfahrbar)? Start und Ziel dürfen im Sperrbereich liegen.
        sledCanReach = (from, to) => {
            const A = { x: Math.round(from.gx), y: Math.round(from.gy) }, B = { x: Math.round(to.gx), y: Math.round(to.gy) };
            const near = (x, y, P) => Math.abs(x - P.x) <= 1 && Math.abs(y - P.y) <= 1;
            const chain = findPath(A, B, (x, y) => sledPassable(x, y) || near(x, y, A) || near(x, y, B), gridSize, 20000, VEH_NODES);
            if (chain) return true;
            // Kein Rasterweg — dann zählt nur, ob die Luftlinie wasserfrei ist
            // (die Notfahrt geht geradeaus, nur harte Hindernisse bremsen).
            return !crossesWater(from, to);
        };
        updaters.push((t) => {
            const cap = catCapacity() - catPending;
            while (cats.length < cap) {                                  // neue Raupe je Stellplatz
                // Welche Klasse fehlt noch? Erst die großen Maschinen, dann die kleinen.
                const have = (mdl) => cats.filter(q => q.model === mdl).length;
                const model = have('600') < cat600Count() ? '600' : have('500') < cat500Count() ? '500' : '300';
                const m2 = makeSnowcat(SNOWCAT_COLOR, model, have(model) % 2 === 1);            // je Klasse abwechselnd neu und Oldtimer
                m2.visible = false; scene.add(m2);
                if (m2.userData.setNight) nightVehicles.push(m2);
                // Sofort losfahren: der Zyklus startet am Garagentor, damit die
                // frisch gebaute Raupe direkt sichtbar herausfährt.
                const isBig = model !== '300';
                // 300er zuckelt, 500er ist zügiger, die 600er am schnellsten
                const spd = model === '600' ? 0.0128 : isBig ? 0.011 : 0.0075;
                cats.push({
                    mesh: m2, big: isBig, model, speed: spd,
                    // WICHTIG: der Versatz muss mit DERSELBEN Geschwindigkeit
                    // gerechnet werden, sonst läuft der Zyklus ins Negative und
                    // die Raupe wird außerhalb der Strecke platziert — genau
                    // deshalb erschien sie bisher „aus dem Nichts".
                    off: -(t * spd) + cats.length * 0.06
                });
                if (garagePos) {                                         // am Tor einsetzen
                    const gp = worldPosSmooth(garagePos.gx, garagePos.gy);
                    m2.position.copy(gp);
                }
            }
            // Alle vorhandenen Pisten (inkl. Demo-Abfahrt) sind Arbeitsgebiet der Raupen
            const allPistes = guestRoutes.filter(r => r.kind === 'piste' && r.path && r.path.length >= 2);
            const avaHold = (r) => !!r._ava && r._ava === avalanche && avaSearch.buried().length > 0;      // solange dort Verschüttete gesucht werden, bleiben die Raupen weg
            const catS = (c) => Math.max(0.6, (c.mesh.userData.foot?.l || 0.8) / tile);
            const catW = (c) => Math.max(0.35, (c.mesh.userData.foot?.w || 0.45) / tile);
            const pisteAt = (path, p) => {
                const fi = Math.max(0, Math.min(path.length - 1, p * (path.length - 1)));
                const i0 = Math.floor(fi), i1 = Math.min(path.length - 1, i0 + 1), f = fi - i0;
                const a = path[i0], b = path[i1];
                return { gx: a.gx + (b.gx - a.gx) * f, gy: a.gy + (b.gy - a.gy) * f };
            };
            for (let i = 0; i < cats.length; i++) {
                const c = cats[i];
                if (!c._prevPos) c._prevPos = new THREE.Vector3();
                c._prevVisible = c.mesh.visible;
                c._prevPos.copy(c.mesh.position);
                // Erst wenn die Garage FERTIG gebaut ist, fährt eine Raupe aus.
                if (i >= cap || !garagePos || !garageReady) { c.mesh.visible = false; continue; }
                c.mesh.visible = true;
                // ===== ARBEITSWEISE =====
                // Die Raupe fährt nicht mehr nach der Uhr hin und her, sondern dorthin, wo Arbeit ist: Sie nimmt
                // sich die Piste mit dem schlechtesten Zustand (die noch keine andere Raupe hat), fährt zur
                // nächstgelegenen Stelle dieser Piste, walzt sie in zwei versetzten Bahnen ab und wechselt dann
                // direkt zur nächsten – zurück in die Garage geht es erst, wenn alles in Ordnung ist.
                // Gewalzt wird IMMER unter der Raupe, also auch auf jeder Piste, die sie unterwegs kreuzt.
                const here = worldToGrid(c.mesh.position.x, c.mesh.position.z);
                const need = (r) => { const g2 = r.bed && r.bed.groom; if (!g2) return 0; let sum = 0; for (let k = 0; k < g2.length; k++) sum += g2[k]; return 1 - sum / g2.length; };
                const pickJob = () => {
                    let best = null, bs = 0.22;                              // erst ab spürbarem Verschleiß ausrücken
                    for (const r of allPistes) {
                        if (avaHold(r) || r._noCat > t) continue;           // gesperrt oder gerade nicht erreichbar
                        if (r._cat && r._cat !== c && cats.includes(r._cat) && r._cat._job === r) continue;
                        const nd = need(r); if (nd < 0.22) continue;
                        const d = Math.min(...[r.path[0], r.path[r.path.length - 1]].map(q => Math.hypot(q.gx - here.gx, q.gy - here.gy)));
                        const sc = nd + 0.3 / (1 + d / 40);                  // schlechter Zustand zählt, Nähe auch
                        if (sc > bs) { bs = sc; best = r; }
                    }
                    return best;
                };
                if (c._job && (avaHold(c._job) || !allPistes.includes(c._job))) { c._job = null; c._st = 'home'; }
                if (!c._st) c._st = 'idle';
                const dtc = Math.min(0.1, Math.max(0, t - (c._tPrev ?? t)));
                c._tPrev = t;
                if (c._st === 'idle') {
                    const job = pickJob();
                    if (!job) { c.mesh.visible = false; continue; }          // nichts zu tun: bleibt in der Garage
                    c._job = job; job._cat = c; c._st = 'to'; c._pass = 0; c._i = null; catReset(c);
                }
                c.mesh.visible = true;
                const route = c._job;
                if (c._st === 'to' && route) {
                    // Einstieg an der nächstgelegenen Stelle der Piste, von dort zuerst zum näheren Ende
                    if (c._i == null) {
                        let bi = 0, bd = Infinity;
                        route.path.forEach((q, k) => { const d = Math.hypot(q.gx - here.gx, q.gy - here.gy); if (d < bd) { bd = d; bi = k; } });
                        c._i = bi; c._dirS = bi < route.path.length / 2 ? -1 : 1;
                    }
                    const q = route.path[c._i];
                    c._target = q;                                           // Pisten sind immer befahrbar
                    if (Math.hypot(q.gx - here.gx, q.gy - here.gy) < 3) { c._st = 'work'; catReset(c); }
                    else if (c._lvl >= 3) {                                  // kommt wirklich nicht hin: Auftrag abgeben
                        route._noCat = t + 120; route._cat = null; c._i = null; catReset(c);
                        const next = pickJob(); c._job = next; if (next) { next._cat = c; c._pass = 0; } else c._st = 'home';
                    }
                } else if (c._st === 'work' && route) {
                    // die Piste entlang: Wegpunkt für Wegpunkt, jede Bahn seitlich versetzt
                    const p = route.path, k = Math.max(0, Math.min(p.length - 1, c._i));
                    const a2 = p[Math.max(0, k - 1)], b2 = p[Math.min(p.length - 1, k + 1)], l2 = Math.hypot(b2.gx - a2.gx, b2.gy - a2.gy) || 1;
                    const lane = (c._pass % 2 ? -1 : 1) * Math.min(2.2, (route.snowW || 2.6) * 0.45);
                    const tgx = p[k].gx - (b2.gy - a2.gy) / l2 * lane, tgy = p[k].gy + (b2.gx - a2.gx) / l2 * lane;
                    c._target = { gx: tgx, gy: tgy };
                    if (Math.hypot(p[k].gx - here.gx, p[k].gy - here.gy) > l2 + 8) { c._st = 'to'; c._i = null; catReset(c); }      // abgekommen: Weg zurück suchen
                    // weiter zum nächsten Wegpunkt: erreicht, oder schon daran vorbei (sonst kreist sie um einen Punkt, der im Wendekreis liegt)
                    const pastIt = ((here.gx - tgx) * (b2.gx - a2.gx) + (here.gy - tgy) * (b2.gy - a2.gy)) / l2 * c._dirS > 0;
                    if (c._st === 'work' && (Math.hypot(tgx - here.gx, tgy - here.gy) < 1.4 || pastIt)) {
                        c._i += c._dirS;
                        if (c._i < 0 || c._i >= p.length) {                  // Ende erreicht: wenden, nach zwei vollen Bahnen fertig
                            c._dirS = -c._dirS; c._i = Math.max(0, Math.min(p.length - 1, c._i + c._dirS * 2)); c._pass++;
                            if (c._pass >= 3 || need(route) < 0.06) {
                                route._cat = null; c._job = null; c._i = null; catReset(c);
                                const next = pickJob();
                                if (next) { c._job = next; next._cat = c; c._st = 'to'; c._pass = 0; } else c._st = 'home';
                            }
                        }
                    }
                } else {                                                     // zurück in die Garage
                    c._st = 'home';
                    c._target = garagePos;
                    // angekommen: vor dem Tor (die Halle selbst ist Baufläche). Gibt es inzwischen wieder Arbeit, dreht sie gleich um;
                    // findet sie gar keinen Heimweg, räumt der Betrieb sie weg, statt sie am Hang stehen zu lassen.
                    const again = pickJob();
                    if (again) { c._job = again; again._cat = c; c._st = 'to'; c._pass = 0; c._i = null; catReset(c); }
                    else if (Math.hypot(garagePos.gx - here.gx, garagePos.gy - here.gy) < 6 || c._lvl >= 3) { c._st = 'idle'; c._i = null; catReset(c); c.mesh.visible = false; continue; }
                }
                // walzen, wo sie gerade fährt (ein paarmal je Sekunde genügt)
                c._gAcc = (c._gAcc || 0) + (t - (c._gT ?? t)); c._gT = t;
                if (c._gAcc > 0.3) { c._gAcc = 0; groomAround(here.gx, here.gy, c.model === '600' ? 3.0 : c.big ? 2.4 : 1.7); }
                if (c.mesh.userData.update) c.mesh.userData.update(t);
                // FAHRZEUGMODELL: Die Raupe FÄHRT zum Zielpunkt — sie wird
                // nicht hingezogen. Lenken mit begrenzter Drehrate, Vortrieb
                // nur in Blickrichtung (kein Driften), Hindernisprobe vor
                // jedem Schritt (kein Wald, kein Gebäude, kein Wasser).
                if (!c._prevVisible) {                                   // am Tor einsetzen
                    const gp = worldPosSmooth(garagePos.gx, garagePos.gy);
                    c.mesh.position.set(gp.x, gp.y, gp.z);
                    c._hdg = null;
                } else if (c._st === 'work') followPiste(c, dtc); else if (c._target) driveCat(c, dtc);
                settleCat(c.mesh, c._dir, catS(c), catW(c));
            }
        });

        // ===== PISTENRAND-STANGEN entlang der Route =====
        const startMarks = [];
        for (let i = 4; i < routePts.length - 3; i += 6) {
            const rp = routePts[i];
            // seitlicher Versatz (senkrecht zur Fahrtrichtung)
            const nxt = routePts[Math.min(routePts.length - 1, i + 1)];
            const dx = nxt.gx - rp.gx, dy = nxt.gy - rp.gy;
            const len = Math.hypot(dx, dy) || 1;
            const px = -dy / len, py = dx / len;
            for (const side of [-3.2, 3.2]) startMarks.push(worldPosSmooth(rp.gx + px * side, rp.gy + py * side).clone());
        }
        { const mk = makePisteMarkers(startMarks); if (mk) scene.add(mk); }

        // ===== SKIFAHRER wedeln die Piste hinunter =====
        const skiers = [];
        for (let i = 0; i < (START_EMPTY ? 0 : 8); i++) {
            const sk = makeSkier(i);
            scene.add(sk);
            // Jeder Skifahrer individuell: Tempo, Schwungradius und -frequenz (Anfänger bis Raser)
            const prof = makeGuestProfile(sk); prof.state = 'piste';   // anklickbar
            skiers.push({
                prof, mesh: sk, off: i / 8,
                speed: 0.03 + Math.random() * 0.055,     // langsamer Genießer .. schneller Carver
                amp: 1.0 + Math.random() * 2.4,          // enge .. weite Schwünge
                freq: 1.8 + Math.random() * 2.4          // hektisch .. lang gezogen
            });
        }
        // Gefälle-Faktor: flach = gemütlich, steil = zügig (adaptiert ans Gelände)
        const slopeSpeed = (a, b) => {
            const ya = worldPosSmooth(a.gx, a.gy).y, yb = worldPosSmooth(b.gx, b.gy).y;
            const run = Math.hypot(b.gx - a.gx, b.gy - a.gy) * tile || 1;
            const grade = Math.max(0, (ya - yb) / run);                  // 0 = eben
            return Math.max(0.3, Math.min(1.7, 0.3 + grade * 9));       // sehr flach -> 0.3x
        };
        updaters.push((t) => {
            for (const s of skiers) {
                const dtl = s._lt == null ? 0.016 : Math.min(0.1, t - s._lt); s._lt = t;
                if (s.p == null) s.p = s.off;
                // Fortschritt integrieren, Tempo hängt vom lokalen Gefälle ab
                const fiPre = Math.min(routePts.length - 2, Math.floor(s.p * (routePts.length - 1)));
                // Vortrieb merken: der Fußgänger-Zweig unten rechnet ihn auf
                // ein festes Gehtempo um. Vorher wurde pauschal mehr abgezogen
                // als je addiert wurde — netto liefen die Figuren rückwärts
                // gegen null und traten sichtbar auf der Stelle.
                s.lastAdv = dtl * s.speed * slopeSpeed(routePts[Math.max(0, fiPre)], routePts[Math.min(routePts.length - 1, fiPre + 1)]);
                s.p += s.lastAdv;
                if (s.p >= 1) s.p = 0;
                const p = s.p;
                const fi = p * (routePts.length - 1);
                const i0 = Math.max(0, Math.min(routePts.length - 2, Math.floor(fi)));
                const fr = fi - i0;
                const a = routePts[i0], b = routePts[i0 + 1];
                const gx = a.gx + (b.gx - a.gx) * fr;
                const gy = a.gy + (b.gy - a.gy) * fr;
                // seitliches Wedeln senkrecht zur Falllinie
                const dx = b.gx - a.gx, dy = b.gy - a.gy;
                const len = Math.hypot(dx, dy) || 1;
                const px = -dy / len, py = dx / len;
                // Auf aperem Boden wird auch hier gelaufen statt gefahren
                const snowOK = hasSnowAt(gx, gy);
                const sway = snowOK ? Math.sin(t * s.freq + s.off * 10) * s.amp : 0;
                const pos = worldPosSmooth(gx + px * sway, gy + py * sway);
                pos.y += 0.05;
                if (!snowOK) {
                    // Netto ein FESTES Gehtempo: erst den Fahr-Vortrieb wieder
                    // abziehen, dann den Fußweg addieren.
                    s.p += dtl * s.speed * 0.5 - (s.lastAdv || 0);
                    pos.y += 0.04 + walkPose(s.mesh, t, s.off);   // Ski geschultert, echter Schritt
                } else if (s.mesh.userData.carrying) {
                    ridePose(s.mesh, s.mesh.userData.isBoarder);
                }
                s.mesh.position.lerp(pos, 0.4);
                if (!snowOK) {
                    // Zu Fuß bleibt der Körper AUFRECHT: faceDir dreht nur um
                    // die Hochachse. Die lookAt-Matrix unten zielt auf einen
                    // tiefer liegenden Punkt und hat die Läufer am Hang nach
                    // vorn umkippen lassen.
                    faceDir(s.mesh, dx, dy);
                } else {
                    // Blickrichtung bergab (Richtung nächster Punkt) + Kurvenlage
                    const ahead = worldPosSmooth(gx + dx * 0.05 + px * sway, gy + dy * 0.05 + py * sway);
                    const m = new THREE.Matrix4().lookAt(s.mesh.position, ahead, new THREE.Vector3(0,1,0));
                    const q = new THREE.Quaternion().setFromRotationMatrix(m);
                    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1), -Math.cos(t*s.freq + s.off*10) * 0.3));
                    s.mesh.quaternion.slerp(q, 0.3);
                }
            }
        });

        // ===== GIPFELKREUZE nur auf BEFAHRBAREN Gipfeln (mit flacher Flanke) =====
        // Prüft, ob vom Gipfel aus mind. eine Richtung eine skibare (flache,
        // absteigende) Flanke hat. Reine Felszinnen (allseitig steil) bekommen
        // kein Kreuz, da niemand hochfährt.
        const hasSkiableFlank = (px, py) => {
            for (let a = 0; a < 16; a++) {
                const ang = a / 16 * Math.PI * 2, sx = Math.cos(ang) * 2, sy = Math.sin(ang) * 2;
                let good = 0, cx = px, cy = py, prevH = heightmap[Math.round(cy) * gridSize + Math.round(cx)];
                for (let s = 1; s <= 6; s++) {
                    cx += sx; cy += sy;
                    if (cx < 2 || cy < 2 || cx >= gridSize - 2 || cy >= gridSize - 2) break;
                    const h = heightmap[Math.round(cy) * gridSize + Math.round(cx)];
                    if (tileBuildable(cx, cy) && h <= prevH + 0.5) { good++; prevH = h; } else break;
                }
                if (good >= 4) return true;
            }
            return false;
        };
        const names = PEAK_NAMES[level.id] || PEAK_NAMES.sandbox;
        const cand = findTopPeaks(heightmap, gridSize, 9, INS * 0.12).filter(pk => !world.valley?.peakIn(...world.valley.toAE(pk.x - half, pk.y - half)));
        const peaks = cand.filter(pk => hasSkiableFlank(pk.x, pk.y)).slice(0, 3);
        plumeSpots = cand.slice(0, 4).map(pk => worldPos(pk.x, pk.y));
        if (world.valley?.peak) { const V = world.valley, [x, z] = V.toXZ(V.peak.a, V.peak.e); mapPeaks.push({ gx: (x + half) / tile, gy: (z + half) / tile, name: V.peak.name, alt: Math.round(baseAltitude + V.peak.y) }); }
        peaks.forEach((pk, i) => {
            const cross = makeSummitCross(i === 0 ? 1.25 : 1.0);
            cross.position.copy(worldPos(pk.x, pk.y)); cross.rotation.y = 0.3 + i;
            scene.add(cross);
            // Namensschild darüber (echte Meereshöhe)
            const sign = makeTextSprite(names[i] || ('Gipfel ' + (i+1)), Math.round(baseAltitude + pk.h) + ' m');
            mapPeaks.push({ gx: pk.x, gy: pk.y, name: names[i] || ('Gipfel ' + (i + 1)), alt: Math.round(baseAltitude + pk.h) });
            const cp = worldPos(pk.x, pk.y); // genau auf dem Gipfelpunkt
            sign.position.set(cp.x, cp.y + 3.1, cp.z); // knapp über dem Kreuz
            scene.add(sign);
            {
                const n8 = footprintSize(2.5), o8 = parcelOrigin(Math.round(pk.x), Math.round(pk.y), n8);
                parcelClaim(o8.gx, o8.gy, n8, OCC_BUILD, 'peak');
            }
        });
        place(makeSignpost(), vx + 2, vy + 2, 0.5, 1.4);
        if (firstLake) place(makeBench(), firstLake.gx, firstLake.gy, firstLake.rot, 1.2);

        // ===== FLANIERENDE GÄSTE an der Talstation =====
        const hubs = [[vx+3,vy+1],[vx-1,vy+4],[vx+6,vy-3],[vx-3,vy+2],[vx+2,vy+6],[vx+9,vy+2]];
        const walkers = [];
        for (let i = 0; i < 14; i++) {
            const wk = makeWalker(i);
            const h0 = hubs[i % hubs.length];
            wk.position.copy(worldPos(h0[0], h0[1]));
            scene.add(wk);
            const prof = makeGuestProfile(wk); prof.state = 'stroll';   // anklickbar
            walkers.push({ mesh: wk, from: h0, to: hubs[(i+2) % hubs.length], t: Math.random(), spd: 0.06 + Math.random()*0.05, prof });
        }
        updaters.push((tt) => {
            for (const w of walkers) {
                w.t += w.spd * 0.016;
                if (w.t >= 1) { w.t = 0; w.from = w.to; w.to = hubs[Math.floor(Math.random()*hubs.length)]; }
                const gx = w.from[0] + (w.to[0]-w.from[0])*w.t;
                const gy = w.from[1] + (w.to[1]-w.from[1])*w.t;
                const pos = worldPosSmooth(gx, gy); pos.y += GROUND_CLEAR;
                w.mesh.position.lerp(pos, 0.5);
                const ah = worldPosSmooth(w.from[0]+(w.to[0]-w.from[0])*Math.min(1,w.t+0.05), w.from[1]+(w.to[1]-w.from[1])*Math.min(1,w.t+0.05));
                w.mesh.lookAt(ah.x, w.mesh.position.y, ah.z);
                // Bein-Wackeln
                const sw = Math.sin(tt*8 + w.t*20) * 0.5;
                if (w.mesh.userData.legL) { const u = w.mesh.userData; u.legL.rotation.x = sw; u.legR.rotation.x = -sw; if (u.armL) { u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8; } }
                w.mesh.position.y += Math.abs(Math.sin(tt*8 + w.t*20)) * 0.03;
            }
        });
    })();

    // Kamera
    // Weitsicht deutlich erhöht: Himmelskuppel und Bergkulisse liegen weit
    // außerhalb der Karte und würden bei 900 einfach weggeschnitten.
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.5, 6000);

    // ===================== BILDAUFBEREITUNG =====================
    // Reihenfolge: Szene rendern -> Glühen auf hellen Flächen -> Color-Grading
    // -> Kantenglättung. Fällt der Composer aus (alte GPU), rendert das Spiel
    // ganz normal weiter.
    let composer = null, bloomPass = null, gradePass = null, smaaPass = null, aoPass = null, raysPass = null;
    try {
        // Die Zwischenbilder tragen ihre Tiefe als Textur: daraus rechnet die Umgebungsverdeckung, ohne die Szene
        // ein zweites Mal zu zeichnen.
        const rt0 = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(window.innerWidth, window.innerHeight) });
        composer = new EffectComposer(renderer, rt0);
        composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        const scenePass = new RenderPass(scene, camera);
        const sceneRender = scenePass.render.bind(scenePass);
        // Tiefe des Szenenbilds merken: die Sonnenstrahlen lesen sie später (die Zwischenbilder danach tragen keine eigene)
        scenePass.render = (r, wb, rb, dt, m) => { if (raysPass) raysPass.depth = rb.depthTexture; sceneRender(r, wb, rb, dt, m); };
        composer.addPass(scenePass);
        // Umgebungsverdeckung (obere Qualitätsstufen): dunkelt Ecken, Dachüberstände, Fugen und den Fuß von
        // Gebäuden, Bäumen und Figuren leicht ab – das gibt allem Halt am Boden. Der Radius zählt in Welteinheiten,
        // in der Ferne wird die Wirkung deshalb von selbst kleiner als ein Bildpunkt.
        try {
            aoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
            // Nur aus der Tiefe rechnen (Normalen daraus abgeleitet) – der eigene Normalen-Durchgang der Stufe entfällt.
            // (`setGBuffer` mit fremder Tiefe stolpert in dieser three-Fassung, deshalb von Hand.)
            aoPass._renderGBuffer = false;
            for (const m of [aoPass.gtaoMaterial, aoPass.pdMaterial]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.defines.DEPTH_SWIZZLING = 'x'; m.uniforms.tNormal.value = null; m.needsUpdate = true; }
            aoPass.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.2, thickness: 1.4, scale: 1.9, samples: 12, screenSpaceRadius: false });
            aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
            aoPass.blendIntensity = 1;
            const aoRender = aoPass.render.bind(aoPass);
            aoPass.render = (r, wb, rb, dt, m) => {          // die Tiefe liegt an dem Bild, in das die Szene eben gezeichnet wurde
                aoPass.gtaoMaterial.uniforms.tDepth.value = rb.depthTexture; aoPass.pdMaterial.uniforms.tDepth.value = rb.depthTexture;
                aoRender(r, wb, rb, dt, m);
            };
            aoPass.enabled = false;
            composer.addPass(aoPass);
        } catch { aoPass = null; }
        // Sonnenstrahlen durch Wolkenlücken und über Grate (SunRays.js) – nur wenn die Sonne im Bild steht
        try { raysPass = new SunRaysPass(); raysPass.enabled = false; composer.addPass(raysPass); } catch { raysPass = null; }
        // Bloom: nur wirklich helle Stellen (Schnee im Gegenlicht, Sonne,
        // Fenster, Neon) glühen weich aus.
        bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.34,    // Stärke — bewusst dezent
            0.72,    // Radius
            0.86     // Schwelle: darunter passiert nichts
        );
        composer.addPass(bloomPass);
        // Color-Grading: leichter Kontrast-S-Kurve, kühle Schatten, warme
        // Lichter, sanfte Vignette und eine Spur Filmkorn. Das ist der
        // Unterschied zwischen „Render" und „Bild".
        const GradeShader = {
            uniforms: {
                tDiffuse: { value: null },
                uTime:    { value: 0 },
                // Dezent: leichte Aufhellung, sanfter Kontrast, KEINE
                // zusätzliche Sättigung (das Grün war sonst zu kräftig).
                uVignette:{ value: 0.16 },
                uContrast:{ value: 1.04 },
                uSat:     { value: 0.94 },
                uLift:    { value: new THREE.Color(0x121c28) },
                uGain:    { value: new THREE.Color(0xfff8ee) },
                // Leichtes Nachschärfen: gleicht die Weichheit der Kantenglättung aus
                uTexel:   { value: new THREE.Vector2(1 / 1280, 1 / 720) },
                uSharp:   { value: 0.3 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform float uTime, uVignette, uContrast, uSat, uSharp;
                uniform vec3 uLift, uGain;
                uniform vec2 uTexel;
                varying vec2 vUv;
                void main() {
                    vec3 c = texture2D(tDiffuse, vUv).rgb;
                    // Nachschärfen: Abstand zum Mittel der vier Nachbarn verstärken
                    if (uSharp > 0.0) {
                        vec3 nb = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb
                                + texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
                        c = max(vec3(0.0), c + (c - nb * 0.25) * uSharp);
                    }
                    // Kontrast um die Bildmitte
                    c = (c - 0.5) * uContrast + 0.5;
                    // Schatten kühl anheben, Lichter warm tönen
                    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
                    c += uLift * (1.0 - l) * 0.42;
                    c *= mix(vec3(1.0), uGain, l * 0.5);
                    // Sättigung
                    c = mix(vec3(l), c, uSat);
                    // Vignette
                    vec2 d = vUv - 0.5;
                    c *= 1.0 - uVignette * dot(d, d) * 1.9;
                    // feines Korn, damit Verläufe nicht bandieren
                    float g = fract(sin(dot(vUv * uTime, vec2(12.9898, 78.233))) * 43758.5453);
                    c += (g - 0.5) * 0.010;
                    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
                }`
        };
        gradePass = new ShaderPass(GradeShader);
        composer.addPass(gradePass);
        smaaPass = new SMAAPass(window.innerWidth, window.innerHeight);
        composer.addPass(smaaPass);
    } catch (e) {
        composer = null;                 // Fallback: direkter Renderpfad
    }

    // ===================== BILDQUALITÄT PASST SICH AN =====================
    // Jede Stufe legt fest, wie fein gerechnet wird (Bildpunkte je CSS-Pixel, gedeckelt durch
    // das Gerät), wie groß die Schattenkarte ist und ob Glühen und Kantenglättung laufen.
    // Die Szene wird in genau der Auflösung gerechnet, in der sie angezeigt wird – früher
    // lag ein Verkleinerungsschritt dazwischen, das Bild wirkte dadurch weich (am Handy mit
    // seinen dichten Displays besonders).
    // Hält ein Gerät die Bildrate nicht, geht es stufenweise herunter; läuft es flüssig,
    // geht es vorsichtig hinauf – bis zur vollen Schärfe (Stufe 4).
    // shadow = Kantenlänge der Schattenkarte (0 = keine Schatten), shEvery = Schatten nur in jedem n-ten Bild neu
    // rechnen. Überall 1: das Auslassen machte abwechselnd kurze und lange Bilder – auf dem Tablet ein sichtbares
    // Zittern, schlimmer als die gleichmäßig etwas niedrigere Bildrate.
    // Die beiden untersten Stufen sind für ältere Geräte: weniger Bildpunkte, zuletzt ganz ohne Schatten.
    const QUALITY = [
        { px: 0.7,  shadow: 0,    shEvery: 1, bloom: false, smaa: false, sharp: 0.30 },
        { px: 0.85, shadow: 1024, shEvery: 1, bloom: false, smaa: false, sharp: 0.20 },
        { px: 1.0,  shadow: 1024, shEvery: 1, bloom: false, smaa: false, sharp: 0 },
        { px: 1.25, shadow: 2048, shEvery: 1, bloom: false, smaa: true,  sharp: 0.30 },
        { px: 1.5,  shadow: 2048, shEvery: 1, bloom: true,  smaa: true,  sharp: 0.30 },
        { px: 1.75, shadow: smallTouch ? 2048 : 4096, shEvery: 1, bloom: true, smaa: true, sharp: 0.28, ao: true },
        { px: 2.0,  shadow: smallTouch ? 2048 : 4096, shEvery: 1, bloom: true, smaa: true, sharp: 0.25, ao: true }
    ];
    const Q_MAX = QUALITY.length - 1;
    let qTier = smallTouch ? 4 : 5;              // Startstufe: Handy vorsichtiger als Rechner
    try {
        // 'mt.quality3': neu gezählt, seit Bäume und Figuren wieder sparsamer sind (Nov. 2026). Zwischenzeitlich
        // waren sie zu aufwendig – viele Geräte sind dabei auf die unterste Stufe (ohne Schatten) gefallen und
        // dort geblieben. Der alte Stand gilt deshalb nur als Anhalt: zwei Stufen darüber, mindestens mit Schatten.
        const prev = parseInt(localStorage.getItem('mt.quality2'), 10);
        const now = parseInt(localStorage.getItem('mt.quality3'), 10);
        const stored = Number.isFinite(now) ? now : Number.isFinite(prev) ? Math.max(2, Math.min(qTier, prev + 2)) : NaN;
        if (stored >= 0 && stored <= Q_MAX) qTier = stored;      // letzter Stand dieses Geräts
    } catch { /* privater Modus */ }
    /** Bildgröße, Auflösung und Blickwinkel an Fenster und Qualitätsstufe anpassen. */
    const applySize = () => {
        const w = window.innerWidth, h = window.innerHeight, q = QUALITY[qTier];
        const dpr = window.devicePixelRatio || 1;
        camera.aspect = w / Math.max(1, h);
        // Hochkant (Handy) ist das Bild schmal: ein weiterer Blickwinkel zeigt wieder genug vom Gebiet.
        camera.fov = camera.aspect >= 1 ? 50 : Math.min(66, 50 + (1 - camera.aspect) * 32);
        camera.updateProjectionMatrix();
        const ratio = q.px < 1 ? q.px : Math.min(dpr, q.px);       // unter 1: bewusst gröber als der Bildschirm (alte Geräte)
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h);
        if (composer) {
            composer.setPixelRatio(ratio);
            composer.setSize(w, h);          // gibt die Größe an alle Stufen der Bildaufbereitung weiter
        }
        if (gradePass) {
            gradePass.uniforms.uTexel.value.set(1 / Math.max(1, w * ratio), 1 / Math.max(1, h * ratio));
            gradePass.uniforms.uSharp.value = q.sharp;
        }
    };
    // Feste Stufe auf Wunsch des Spielers ('mt.qualityFix'); ohne Eintrag regelt sich die Qualität selbst.
    let qFix = -1, onQuality = null;
    try {
        const f = parseInt(localStorage.getItem('mt.qualityFix'), 10);
        if (f >= 0 && f <= Q_MAX) { qFix = f; qTier = f; }
    } catch { /* privater Modus */ }
    let treeFxNow = null, raysOK = false, skyTier = 3;
    const TREE_NEAR_R = [0, 0, 16, 26, 30, 42, 48];     // Umkreis der feinen Baumform je Qualitätsstufe (Welteinheiten)
    let treeNearK = 1;                                   // __mtCam.treeNear(k)
    const applyQuality = () => {
        const q = QUALITY[qTier];
        if (onQuality) onQuality({ tier: qTier, fix: qFix, max: Q_MAX });
        if (bloomPass) bloomPass.enabled = q.bloom;
        if (smaaPass) smaaPass.enabled = q.smaa;
        if (aoPass) aoPass.enabled = !!q.ao;
        raysOK = !!q.bloom;                                  // Sonnenstrahlen wie das Glühen ab Stufe 4
        skyTier = qTier;
        if (water) water.userData.setReflect(qTier >= 3);    // Berge und Wald spiegeln sich im See
        SURF.uSurf.value = qTier <= 2 ? 0 : 1;              // Oberflächenmuster (Holz, Putz, Mauerwerk …)
        // Nadelfransen (discard je Bildpunkt) nur oben, Wiegen ab der Mitte. Jeder Wechsel übersetzt die Baum-Shader neu
        // und stockt selbst – die Automatik schaltet deshalb nur AB (höchstens einmal je Effekt und Sitzung), nie wieder an;
        // eine feste Wahl des Spielers gilt immer.
        if (qFix >= 0 || !treeFxNow) treeFxNow = { fringe: qTier >= 5, sway: qTier >= 3 };
        else treeFxNow = { fringe: treeFxNow.fringe && qTier >= 5, sway: treeFxNow.sway && qTier >= 3 };
        setTreeFx(treeFxNow);
        snowU.uDetail.value = qTier <= 2 ? 0 : 1;           // Windrippen und Glitzern: auf den kleinen Stufen aus
        sun.castShadow = q.shadow > 0;
        sun.shadow.autoUpdate = false;                       // neu gerechnet wird im Bildtakt, siehe animate (shEvery)
        sun.shadow.needsUpdate = true;
        if (q.shadow > 0 && sun.shadow.mapSize.x !== q.shadow) {
            sun.shadow.mapSize.set(q.shadow, q.shadow);
            if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }   // wird in neuer Größe neu angelegt
        }
        applySize();
        if (qFix < 0) try { localStorage.setItem('mt.quality3', String(qTier)); } catch { /* privater Modus */ }
    };
    applyQuality();
    // Messung: mittlere Bildrate je Zwei-Sekunden-Fenster. Pausen (Tab im Hintergrund)
    // und die Ladephase zählen nicht.
    //   unter 26 Bilder/s           → eine Stufe herunter
    //   über 52 Bilder/s, mehrfach  → eine Stufe hinauf – auf Probe: fällt die Bildrate danach
    //                                 unter 45, geht es zurück und der nächste Versuch wartet länger
    // Gezählt werden auch einzelne LANGE Bilder (Ruckler): viele davon gelten wie eine zu niedrige Bildrate.
    // Jeder Stufenwechsel ruckelt selbst – deshalb wird selten hinauf probiert, und eine Stufe, die zweimal
    // nicht gehalten hat, bleibt für diese Sitzung tabu.
    let qFrames = 0, qTime = 0, qGood = 0, qNeed = 4, qWarm = 0, qProbe = 0, qLong = 0, qCap = Q_MAX;
    const qFails = new Array(Q_MAX + 1).fill(0);
    let lodRef = null;
    const qualityFrame = (rawDt) => {
        if (qFix >= 0) return;                               // vom Spieler fest gewählt
        if (document.visibilityState !== 'visible' || rawDt > 0.4) { qFrames = 0; qTime = 0; qLong = 0; return; }
        if (qWarm < 4) { qWarm += rawDt; return; }
        qFrames++; qTime += rawDt;
        if (rawDt > 0.05) qLong++;
        if (qTime < 2) return;
        const fps = qFrames / qTime, jerky = qLong / qFrames > 0.2;
        qFrames = 0; qTime = 0; qLong = 0;
        const probing = qProbe > 0;
        if (probing) qProbe--;
        if (!probing && lodRef && lodRef.state().load < 0.9 && fps > 14) { qGood = 0; return; }      // erst vereinfacht der Lastausgleich – das stockt nicht
        if (qTier > 0 && (fps < 30 || jerky || (probing && fps < 45))) {
            if (probing) {                                              // der Schritt hinauf war zu viel
                qNeed = Math.min(150, qNeed * 4); qProbe = 0;
                if (++qFails[qTier] >= 2) qCap = qTier - 1;
            }
            qTier--; qGood = 0; qWarm = 3; applyQuality();
        } else if (fps > 54 && qTier < Math.min(Q_MAX, qCap) && !probing && !(skiRun && skiRun.active())) {      // beim Selbstfahren keine Probe-Stufe hinauf: jeder Wechsel stockt
            if (++qGood >= qNeed) { qTier++; qGood = 0; qWarm = 3; qProbe = 3; applyQuality(); }
        } else if (fps <= 54) qGood = 0;
    };

    // Startblick auf das Resort: Ziel zwischen Talstation und Gipfel, Distanz nach Kartengröße
    // Startblick UNTEN am Basisplatz (Talpunkt), leicht Richtung Berg versetzt
    const camG = worldPos(BASE_GX + (RSX - BASE_GX) * 0.22, BASE_GY + (RSY - BASE_GY) * 0.22);
    const target = new THREE.Vector3(camG.x, camG.y + worldSpan * 0.03, camG.z);
    // Oberfläche an einem beliebigen Weltpunkt: auf der Karte die Schneedecke, außerhalb das
    // Umland – genau die gezeichnete Fläche. Daran richtet sich die Kamera aus: sie kann
    // nirgends in den Boden eintauchen.
    const surfaceAt = (wx, wz) => {
        const ax = Math.abs(wx), az = Math.abs(wz);
        if (ax <= half && az <= half) return yAtSmooth((wx + half) / tile, (wz + half) / tile);
        const y = surround ? surround.userData.heightAt(wx, wz) : null;
        if (y != null) return y + 0.4;
        // ohne Umland: Höhe des nächsten Randpunkts
        const k = half / Math.max(ax, az);
        return yAtSmooth((wx * k + half) / tile, (wz * k + half) / tile);
    };
    // Für die Kamera selbst zählt zusätzlich alles Feste, das aus dem Schnee ragt (Felsblöcke).
    const solidAt = (wx, wz) => Math.max(surfaceAt(wx, wz), rockTopAt(wx, wz));
    // Die erste Kulissenkette steht bei 1.30 Kartenbreiten – die Kamera bleibt davor.
    let skiRun = null;        // „Selbst fahren“ (SkiRun.js) – übernimmt dann die Kamera
    let skiPick = false;      // Startpunkt wird gerade gewählt: der nächste Klick setzt die Figur ab
    let dropSki = null;
    const viewDistNow = () => (skiRun && skiRun.active()) ? skiRun.viewDist() : orbit.viewDist();
    const orbit = attachOrbit(camera, canvas, target, worldSpan, { groundAt: surfaceAt, solidAt, bound: half + (level && !level.isSandbox ? 40 : 0), maxRadius: worldSpan * 1.15,
        far: world.valley ? { x: world.valley.west, d: world.valley.FAR + world.valley.INS * 0.9 } : null });
    orbit.setDist(worldSpan * 0.62);
    // ===== DUNST WANDERT MIT =====
    // Die festen Werte (95 … 560) waren auf die kleinste Karte (291 breit) abgestimmt.
    // Auf großen Karten lag dadurch schon der Startblick halb im Nebel, und im
    // Überblick verschwand das ganze Gebiet. Der Dunst skaliert jetzt mit der
    // Kartengröße und weicht beim Herauszoomen zurück: der Bereich um den
    // Drehpunkt bleibt so klar wie beim Startblick, nur die Ferne verblasst.
    const FOG_NEAR = worldSpan * (95 / 291), FOG_DEPTH = worldSpan * (465 / 291), FOG_LEAD = worldSpan * 0.29;
    const updateFog = () => {
        if (!scene.fog) return;
        const near = Math.max(FOG_NEAR, viewDistNow() - FOG_LEAD);
        scene.fog.near = near; scene.fog.far = near + FOG_DEPTH;
    };
    updateFog();
    if (import.meta.env.DEV) window.__mtCam = { farLod: FAR_LOD, ao: () => aoPass, orbit, camera, surfaceAt, solidAt, terrain, surround, snowU, rocks, forest, scene, sun, renderer, THREE, half, world, heightmap, hScale, gridSize, weather };   // nur beim Entwickeln: Kamera und Szene prüfen

    // Punkte werden nah an der Kamera riesig (Größe ~ 1/Abstand) – hier bei `px` Bildpunkten (mal Pixeldichte) gedeckelt.
    const capPoints = (m, px) => { m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\n gl_PointSize = min(gl_PointSize, ${px.toFixed(1)} * ${Math.min(2, window.devicePixelRatio || 1).toFixed(2)});`); }; return m; };
    // Schnee-Partikel
    const snow = (() => {
        const N=2600; const g=new THREE.BufferGeometry(); const p=new Float32Array(N*3);
        for(let i=0;i<N;i++){ p[i*3]=(Math.random()-0.5)*worldSpan; p[i*3+1]=Math.random()*worldSpan*0.4+5; p[i*3+2]=(Math.random()-0.5)*worldSpan; }
        g.setAttribute('position', new THREE.BufferAttribute(p,3));
        const pts=new THREE.Points(g, capPoints(new THREE.PointsMaterial({ color:0xffffff, size:0.17, transparent:true, opacity:0.7 }), 3.2));
        scene.add(pts); return pts;
    })();

    // RAUCH, ABGASE, SCHNEESPRITZER, VERWEHUNGEN: alles aus Puffs3D.js (Grate und Gipfel für die Fahnen: `findCrests`).
    const findCrests = () => {
        const Q = 7, st = 3, top = Math.max(...plumeSpots.map(p => p.y), 1), base = yAt(BASE_GX, BASE_GY), out = plumeSpots.map((p, i) => ({ x: p.x, y: p.y, z: p.z, w: 5 - i * 0.6 })), c = [];
        for (let y = Q; y < gridSize - Q; y += st) for (let x = Q; x < gridSize - Q; x += st) {
            const h = heightmap[y * gridSize + x] * hScale; if (h < base + (top - base) * 0.5) continue;
            const m = (yAt(x - Q, y) + yAt(x + Q, y) + yAt(x, y - Q) + yAt(x, y + Q)) / 4;
            if (h - m > 2.2) c.push({ x: x * tile - half, y: h, z: y * tile - half, s: h - m + (h - base) / (top - base) * 3, w: 1 });
        }
        c.sort((a, b) => b.s - a.s);
        for (const q of c) { if (out.length >= 38) break; if (out.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 13)) out.push(q); }
        return out;
    };
    const crests = findCrests();
    initPuffs(scene, { wind, crests, crestW: crests.reduce((a, c) => a + c.w, 0), groundAt: (x, z) => surfaceAt(x, z), snowAt: (x, z) => Math.abs(x) < half && Math.abs(z) < half && hasSnowAt((x + half) / tile, (z + half) / tile) });

    /**
     * Gangbild für Gäste, die abschnallen und laufen müssen. Die Beine
     * schwingen gegenläufig aus der Hüfte, die Arme pendeln dazu gegengleich,
     * der Oberkörper beugt sich leicht vor und wiegt mit. Rückgabe ist der
     * vertikale Versatz — bei jedem Schritt hebt sich der Körper kurz.
     */
    /**
     * Figur in eine Gitterrichtung drehen. Bewusst NICHT über lookAt(): wenn
     * Ziel- und Standpunkt fast zusammenfallen (kurze Segmente, nachhinkende
     * Position), entartet dessen Matrix und die Figur kippt um — genau das
     * ließ einzelne Gäste "liegen" statt laufen.
     */
    /**
     * FAHRZEUG PLAN AUFS GELÄNDE LEGEN.
     *
     * `faceDir` dreht nur um die Hochachse — ein Kettenfahrzeug steht damit
     * am Hang schief in der Luft bzw. gräbt sich vorn ein. Diese Funktion
     * ergänzt Nicken (in Fahrtrichtung) und Wanken (quer dazu) aus dem
     * tatsächlichen Geländegefälle.
     */
    /**
     * Raupe auf den Boden setzen: Nach dem Nachziehen (lerp) und dem
     * Schrittbegrenzer stimmt die Höhe nicht mehr zwingend mit dem Gelände an
     * der tatsächlichen XZ-Position überein, und auf Kuppen liegt die Mitte
     * tiefer als die Kettenenden. Deshalb die vier Kettenecken im lokalen
     * Rahmen abtasten und den Körper auf die höchste davon heben — so
     * versinkt nie eine Ecke in der Landschaft.
     */
    const _catCorner = new THREE.Vector3();
    /**
     * Raupe auf den Boden setzen — an der TATSÄCHLICHEN Position, nach lerp
     * und Schrittbegrenzer. (Vorher wurde die Lage am Zielpunkt berechnet,
     * die Raupe hing aber dahinter: Neigung und Höhe passten zu einer
     * anderen Stelle → abheben, verkippen.)
     * Ablauf: Fahrtrichtung beibehalten, Ebene durch die vier Kettenenden
     * legen, Mitte auf deren Mittel setzen, zuletzt kein Ende im Boden lassen.
     */
    function settleCat(mesh, dir, S, SW) {
        const ft = mesh.userData.foot || { w: 0.45, l: 0.8 };
        const L = ft.l, W = ft.w;
        const { gx, gy } = worldToGrid(mesh.position.x, mesh.position.z);
        const d = dir && (Math.abs(dir.dx) > 1e-6 || Math.abs(dir.dy) > 1e-6) ? dir : (mesh.userData._lastDir || { dx: 0, dy: 1 });
        mesh.userData._lastDir = d;
        alignToSlope(mesh, gx, gy, d.dx, d.dy, S || L / tile, SW || W / tile);
        mesh.position.y = mesh.userData._groundY + 0.05;
        let lift = 0;
        for (const [b, a] of [[W, L], [-W, L], [W, -L], [-W, -L]]) {
            _catCorner.set(b, 0, a).applyQuaternion(mesh.quaternion);
            const wx = mesh.position.x + _catCorner.x, wz = mesh.position.z + _catCorner.z;
            const expect = mesh.position.y + _catCorner.y;
            const c = worldToGrid(wx, wz);
            const sink = yAtSmooth(c.gx, c.gy) + 0.03 - expect;
            if (sink > lift) lift = sink;
        }
        if (lift > 0) mesh.position.y += lift;
        // Höhe zeitlich glätten (nur nach unten hart: nie im Boden)
        const ud = mesh.userData;
        if (ud._yS != null && ud._yS < mesh.position.y) mesh.position.y = ud._yS + (mesh.position.y - ud._yS) * 0.35;
        ud._yS = mesh.position.y;
    }
    function alignToSlope(mesh, gx, gy, dx, dy, S = 1.6, SW = S) {
        const len = Math.hypot(dx, dy) || 1;
        const fx = dx / len, fy = dy / len;         // Fahrtrichtung
        const px = -fy, py = fx;                    // quer dazu
        // S = halbe Länge, SW = halbe Breite der Aufstandsfläche (Kacheln).
        // Raupen: die VIER KETTENENDEN abtasten und die Lage als Ebene durch
        // diese Punkte bestimmen — so liegen beide Ketten vorn und hinten auf.
        const c = (a, b) => yAtSmooth(gx + fx * a + px * b, gy + fy * a + py * b);
        const yFL = c(S, SW), yFR = c(S, -SW), yBL = c(-S, SW), yBR = c(-S, -SW);
        const yF = (yFL + yFR) / 2, yB = (yBL + yBR) / 2;
        const yL = (yFL + yBL) / 2, yR = (yFR + yBR) / 2;
        const yaw = Math.atan2(fx, fy);
        // Nicken: negativ = Nase hoch (bergauf)
        const pitch = Math.atan2(yF - yB, 2 * S);
        const roll = Math.atan2(yL - yR, 2 * SW);
        // Fahrzeugmitte = Mittel der vier Auflagepunkte (starre Ebene)
        mesh.userData._groundY = (yFL + yFR + yBL + yBR) / 4;
        // Zeitliche Glättung für Fahrzeuge mit Aufstandsfläche: das Gelände
        // wird jedes Bild neu abgetastet — ohne Dämpfung zittert die Lage.
        let P = pitch, Rl = roll;
        if (mesh.userData.foot) {
            const pr = mesh.userData._pr;
            if (pr) { P = pr.p + (pitch - pr.p) * 0.16; Rl = pr.r + (roll - pr.r) * 0.16; }
            mesh.userData._pr = { p: P, r: Rl };
        }
        mesh.rotation.set(0, 0, 0);
        mesh.rotation.y = yaw;
        // in lokalen Achsen anlegen, damit Reihenfolge stimmt
        mesh.rotateX(-P);
        // Lokal +x zeigt nach RECHTS (entgegen px/py). roll > 0 heißt „links
        // höher“ — dafür muss die rechte Seite SINKEN, also negatives Vorzeichen.
        // (Vorher seitenverkehrt: eine Kette grub sich am Querhang ein.)
        mesh.rotateZ(-Rl);
    }
    function faceDir(mesh, dx, dy) {
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;   // Richtung unbekannt -> Haltung behalten
        mesh.rotation.set(0, Math.atan2(dx, dy), 0);
    }
    function walkPose(mesh, t, off, pace = 1) {
        const ud = mesh.userData;
        const ph = t * 6.2 * pace + off * 7;
        const sw = Math.sin(ph);
        if (ud.legL) {
            ud.legL.rotation.set(sw * 0.62, 0, 0);      // z=0 löscht Carving-Reste
            ud.legR.rotation.set(-sw * 0.62, 0, 0);
        }
        if (ud.armL) {
            ud.armL.rotation.x = -sw * 0.5; ud.armR.rotation.x = sw * 0.5;
            ud.armL.rotation.z = 0.12;      ud.armR.rotation.z = -0.12;
        }
        if (ud.torso) {
            // y=0 löscht die Gegenrotation aus der Skitechnik
            ud.torso.rotation.set(0.16 + Math.cos(ph * 2) * 0.035, 0, -sw * 0.05);
        }
        if (!ud.carrying && ud.setCarry) ud.setCarry(true);          // Ski schultern
        return Math.abs(Math.cos(ph)) * 0.045;
    }
    /** Zurück in die Fahrhaltung: Gliedmaßen neutral, Ausrüstung angeschnallt. */
    function ridePose(mesh, isBoarder) {
        const ud = mesh.userData;
        // ALLE Achsen zurücksetzen — vom Carving bleiben sonst seitliche
        // Bein-/Armwinkel stehen und die Figur wirkt schief.
        if (ud.legL) { ud.legL.rotation.set(0, 0, 0); ud.legR.rotation.set(0, 0, 0); }
        if (ud.armL) { ud.armL.rotation.set(0, 0, 0); ud.armR.rotation.set(0, 0, 0); }
        if (ud.torso) ud.torso.rotation.set(0, 0, 0);
        if (ud.setCarry) ud.setCarry(false);
        if (ud.setSnowboard) ud.setSnowboard(!!isBoarder);
        else if (ud.gear) ud.gear.visible = true;
    }

    // ===== SICHTBARE GÄSTE (Skifahrer, die auf Routen zirkulieren) =====
    const guestPool = [];
    // Gäste-KI: jeder Gast wählt sich selbst Lift und Piste, fährt Lift hoch,
    // sucht sich oben eine (nahe) Piste, wedelt runter, sucht unten einen (nahen)
    // Lift usw. Kein Vollgas quer über die Karte — nur nahe Anschlüsse (Radius R).
    const routeTop = (r) => (r.path ? r.path[0] : r.top);
    const routeBottom = (r) => (r.path ? r.path[r.path.length - 1] : r.bottom);
    const R_LINK = 26; // max. Kachel-Distanz für einen "nahen" Anschluss
    const pickNear = (list, from, key) => {
        if (!list.length) return null;
        const near = list.filter(r => Math.hypot(key(r).gx - from.gx, key(r).gy - from.gy) < R_LINK);
        const pool = near.length ? near : list;
        // unter den Nahen zufällig, sonst der nächstgelegene
        if (near.length) return pool[(Math.random() * pool.length) | 0];
        let best = null, bd = Infinity;
        for (const r of list) { const d = Math.hypot(key(r).gx - from.gx, key(r).gy - from.gy); if (d < bd) { bd = d; best = r; } }
        return best;
    };
    // ===== WEGENETZ-LOGIK =====
    // Grundregel: durchs Skigebiet bewegt man sich mit den LIFTEN. Zu Fuß geht
    // nur, wer ein Ziel in unmittelbarer Nähe hat. Niemand marschiert quer
    // über den Berg zu einer Hütte am anderen Ende der Karte.
    // ===== ANZIEHUNGSKRAFT EINER ANLAGE =====
    // Eine große, schnelle Bahn ist das Ziel im Gebiet: dorthin läuft man
    // auch ein Stück, und dort stellt man sich lieber an als am Tellerlift.
    // `pull` wächst mit Förderleistung (Plätze/Takt) und Fahrgeschwindigkeit.
    const liftPull = (L) => {
        const cap = L.cap || 2, gap = L.gap || 6, spd = L.rideSpeed || 1;
        const perMin = (cap / Math.max(1, gap)) * 60;      // Personen pro Minute
        return Math.pow(perMin, 0.62) * (0.7 + spd * 0.35);
    };
    /** Wie weit läuft ein Gast für DIESE Anlage? Große Bahnen ziehen weiter. */
    // Spreizung bewusst flach, aber über den ganzen Bereich: zum Tellerlift
    // läuft man 22 Kacheln, zur großen Einseilumlaufbahn über 60.
    const walkRangeFor = (L) => Math.min(72, 22 + liftPull(L) * 1.25);
    const WALK_MAX = 20;          // Kacheln, die ein Gast höchstens zu Fuß geht
    const BRANCH_RADIUS = 10;     // Umkreis, in dem auf eine andere Piste gewechselt wird
    const dist2D = (a, b) => Math.hypot(a.gx - b.gx, a.gy - b.gy);
    /**
     * Nächstgelegene Kasse (nur dort gibt es den Skipass) — aber NUR in
     * Gehweite. Ohne diese Grenze lief jeder Gast ohne Skipass zur einzigen
     * Kasse im Gebiet, notfalls quer über die gesamte Karte. Genau daher kam
     * die Wanderung aus den Nebenorten.
     */
    // Seit ein Gebiet ohne Kasse beginnt, steht sie dort, wo der Spieler sie hinbaut – oft an der Talstation
    // statt im Ort. Deshalb gilt die kurze Gehweite nur als Vorzug: liegt keine Kasse so nah, gehen die Gäste
    // auch den längeren Weg (TICKET_WALK_FAR). Weiter entfernte Orte warten weiterhin auf eine eigene Kasse.
    const TICKET_WALK_MAX = 30, TICKET_WALK_FAR = 110;
    // Schalter: die kleine Kasse bedient einen Gast zur Zeit, die große vier. Wer ankommt, während alle Schalter
    // besetzt sind, wartet davor, bis einer frei wird.
    function isTicket(t) { return t === "ticket" || t === "ticket_l"; }
    const TICKET_SECS = 3.2;
    // Ein Teil der Gäste bringt den Skipass schon mit (online, im Hotel gekauft) – sonst standen nach jedem Laden fast alle
    // Figuren minutenlang an der einen Kasse: 325 Figuren × 3,2 s ≈ 17 Minuten, und am Hang war niemand.
    const PASS_ONLINE = 0.7;
    /**
     * WARTESCHLANGE AN DER KASSE. Wer ankommt, während die Schalter besetzt sind, stellt sich in eine Reihe vor die
     * Kasse (`b._line`, Reihenfolge der Ankunft) – früher standen alle Wartenden auf demselben Punkt übereinander.
     * Bedient werden nur die vordersten (so viele wie Schalter). Gibt `true` zurück, solange der Gast wartet.
     */
    const ticketWait = (g, t) => {
        const dk = g.ticketDesk;
        if (!dk || !placedBuildings.includes(dk)) { g._wq = false; g._served = true; return false; }
        const line = dk._line || (dk._line = []);
        if (dk._lineT !== t) {                         // einmal je Bild aufräumen
            dk._lineT = t;
            for (let i = line.length - 1; i >= 0; i--) { const q = line[i]; if (!q._wq || q.ticketDesk !== dk || q.state !== 'walk' || q.visitType !== 'ticket') line.splice(i, 1); }
        }
        let k = line.indexOf(g);
        if (k < 0) { line.push(g); k = line.length - 1; }
        const n = dk.type === 'ticket_l' ? 4 : 1;
        if (k < n && ticketDeskFree(dk, t)) { line.splice(k, 1); g._wq = false; g._served = true; return false; }
        const per = n > 1 ? 4 : 2, row = Math.floor(k / per), col = (k % per) - (per - 1) / 2;
        const fx = dk.frontX ?? 0, fy = dk.frontY ?? 1, d0 = (dk.radius || 2) + 0.9 + row * 0.75;
        const qp = wpTmp(g.walkTo.gx + fx * d0 + fy * col * 0.72, g.walkTo.gy + fy * d0 - fx * col * 0.72);
        const moving = g.mesh.position.distanceToSquared(qp) > 0.04;
        const bob = walkPose(g.mesh, t, g.off, moving ? 0.8 : 0.05);
        qp.y += 0.09 + (moving ? bob : 0);
        g.mesh.visible = true;
        g.mesh.position.lerp(qp, 0.12);
        faceDir(g.mesh, -fx, -fy);                     // Blick zur Kasse
        return true;
    };
    const ticketDeskFree = (b, now) => {
        if (!b) return true;
        const n = b.type === 'ticket_l' ? 4 : 1;
        if (!b._desks || b._desks.length !== n) b._desks = new Array(n).fill(0);
        let k = 0; for (let i = 1; i < n; i++) if (b._desks[i] < b._desks[k]) k = i;
        if (b._desks[k] > now) return false;
        b._desks[k] = now + TICKET_SECS;
        return true;
    };
    const nearestTicketDesk = (from) => {
        let best = null, bd = TICKET_WALK_FAR;
        for (const b of placedBuildings) {
            if (!isTicket(b.type)) continue;
            const p = { gx: (b.rec.x + half) / tile, gy: (b.rec.z + half) / tile };
            const d = dist2D(p, from);
            if (d < bd) { bd = d; best = { pos: p, d, b }; }
        }
        return best;
    };
    /** Einkehrziel in Gehweite — je dringender das Bedürfnis, desto eher. */
    const nearbyVisit = (g, from) => {
        const cands = [];
        for (const b of placedBuildings) {
            if (!VISIT_TYPES.includes(b.type)) continue;
            const p = { gx: (b.rec.x + half) / tile, gy: (b.rec.z + half) / tile };
            const d = dist2D(p, from);
            if (d <= WALK_MAX) cands.push({ b, p, d });
        }
        if (!cands.length) return null;
        // Volle Blase hat VORRANG: gibt es eine Toilette in Reichweite, wird
        // sie angesteuert. Vorher war 'toilet' überhaupt kein Besuchsziel —
        // die Blase stieg immer weiter und drückte dauerhaft die Laune.
        if (g.bladder > 62) {
            const wc = cands.filter(c => c.b.type === 'toilet');
            if (wc.length) {
                wc.sort((x, y) => x.d - y.d);
                return wc[0];
            }
        }
        // Hunger/Durst ziehen zur Gastro, Müdigkeit zum Bett
        const wantFood = g.hunger > 60 || g.thirst > 60;
        const wantBed = g.mood < 35 || g.bladder > 80;
        const pref = cands.filter(c =>
            (wantFood && PARTY_TYPES.includes(c.b.type)) ||
            (wantBed && SLEEP_TYPES.includes(c.b.type)));
        const pool = pref.length ? pref : cands;
        return pool[(Math.random() * pool.length) | 0];
    };
    /**
     * Gast auf einen kurzen Fußweg schicken.
     *
     * HARTE SICHERUNG: Fußwege sind IMMER kurz. Egal welcher Aufrufer ein Ziel
     * vorschlägt — liegt es weiter als WALK_HARD_MAX entfernt, wird der Weg
     * verweigert und der Gast bleibt stehen. Das verhindert zuverlässig, dass
     * irgendeine Suchfunktion jemanden quer über die Karte marschieren lässt.
     */
    const WALK_HARD_MAX = 34;
    const WALK_HARD_MAX_LIFT = 66;   // zur Talstation läuft man deutlich weiter
    /** Liegt an dieser Stelle Wasser? (See, Fluss, Meer) */
    const isWaterAt = (gx, gy) => {
        const x = Math.round(gx), y = Math.round(gy);
        if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
        return world.landcover[y * gridSize + x] === 2;
    };
    /** Kreuzt die direkte Verbindung ein Gewässer? */
    /** Wie viele Kacheln eines geraden Wegs liegen im Wasser? */
    const waterSteps = (a, b) => {
        const steps = Math.max(2, Math.ceil(dist2D(a, b)));
        let n = 0;
        for (let k = 0; k <= steps; k++) { const f = k / steps; if (isWaterAt(a.gx + (b.gx - a.gx) * f, a.gy + (b.gy - a.gy) * f)) n++; }
        return n;
    };
    const crossesWater = (a, b) => {
        const steps = Math.max(2, Math.ceil(dist2D(a, b)));
        for (let k = 0; k <= steps; k++) {
            const f = k / steps;
            if (isWaterAt(a.gx + (b.gx - a.gx) * f, a.gy + (b.gy - a.gy) * f)) return true;
        }
        return false;
    };
    const sendWalk = (g, from, to, visitType, meta) => {
        // Für den Weg zu einer Talstation gilt eine großzügigere Grenze als
        // für einen Hüttenbesuch: 34 Kacheln waren so knapp, dass eine große
        // Bahn am anderen Ende des Basisplatzes gar nicht erreichbar war und
        // die Gäste stattdessen herumstanden.
        // Zur Kasse gilt die weite Grenze: ohne Skipass geht sonst gar nichts, und die Kasse steht, wo der Spieler sie baut.
        const cap = visitType === 'ticket' ? TICKET_WALK_FAR : visitType === 'liftwalk' ? WALK_HARD_MAX_LIFT : WALK_HARD_MAX;
        if (dist2D(from, to) > cap) return false;
        // NIEMAND läuft durchs Wasser. Führt der direkte Weg über einen See,
        // einen Fluss oder ins Meer, wird er verworfen.
        // (Ausnahme: auf dem Weg zur Kasse oder zur Talstation wird ein schmaler Bach überquert – sonst sperrt jedes Rinnsal den ganzen Ort aus.)
        if (visitType === 'ticket' || visitType === 'liftwalk' ? waterSteps(from, to) > 5 : crossesWater(from, to)) return false;
        g.state = 'walk'; g.prog = 0; g._wq = false; g._served = false;
        g.walkFrom = { gx: from.gx, gy: from.gy };
        g.walkTo = { gx: to.gx, gy: to.gy };
        g.walkLen = Math.max(1, dist2D(from, to));
        g.visitType = visitType;
        g.frontX = meta?.frontX ?? 0; g.frontY = meta?.frontY ?? 1;
        g.tgtR = meta?.radius || 2.5;
        return true;
    };
    /**
     * An einer Liftschlange anstellen.
     *
     * SICHERHEITSNETZ: Ohne gültigen Skipass wird NIEMAND eingereiht — egal
     * welcher Aufrufer es versucht. Die Regel steckt damit an genau einer
     * Stelle und lässt sich durch keinen neuen Pfad umgehen.
     */
    const joinLiftQueue = (g, L, down = false) => {
        if (!g.hasTicket) return false;
        if (g.queueOf) leaveQueue(g);
        // Fahrten je Anlage merken — Grundlage für die Neugier bei der Wahl
        if (!g.ridden) g.ridden = new Map();
        g.ridden.set(L, (g.ridden.get(L) || 0) + 1);
        g.state = 'queue'; g.route = L; g.prog = 0;
        g.queueOf = L; g.queueDown = down;
        (down ? L.queueDown : L.queue).push(g);
        g.mesh.visible = true;
        ridePose(g.mesh, g.isBoarder);
        return true;
    };
    const leaveQueue = (g) => {
        if (!g.queueOf) return;
        for (const arr of [g.queueOf.queue, g.queueOf.queueDown]) {
            const i = arr.indexOf(g);
            if (i >= 0) arr.splice(i, 1);
        }
        g.queueOf = null; g.queueDown = false;
    };
    /**
     * Was tut der Gast an dieser Stelle als Nächstes?
     * `atTop` = er steht an einer Bergstation und hat die freie Wahl:
     * Piste hinunter, Anschlusslift höher, oder Einkehr in der Nähe.
     */
    const planNext = (g, at, atTop, lifts, pistes) => {
        // 1) Ohne Skipass geht gar nichts — erst zur Kasse.
        // OHNE GÜLTIGEN SKIPASS FÄHRT NIEMAND — keine Ausnahme. Ist keine
        // Kasse in Gehweite, wartet der Gast an Ort und Stelle. Er bekommt
        // den Pass NICHT geschenkt; der Spieler muss eine Kasse hinbauen.
        if (!g.hasTicket) {
            const desk = nearestTicketDesk(at);
            if (desk && sendWalk(g, at, desk.pos, 'ticket', desk.b)) { g.ticketDesk = desk.b; return; }
            g.noTicket = true;                       // fürs Infofeld
            g.state = 'idle'; g.prog = 0;
            g.idleAt = { gx: at.gx, gy: at.gy };
            g.inVillage = null;
            for (const vv of villages) if (dist2D(vv, at) < 22) { g.inVillage = vv.name; break; }
            return;
        }
        g.noTicket = false;

        // ===== WELCHE WEGE FÜHREN VON HIER WEITER? =====
        // Erst alle Möglichkeiten sammeln, dann entscheiden. Stranden ist die
        // ALLERLETZTE Option — sobald der Spieler irgendwo in der Nähe baut,
        // greift wieder eine der Optionen und der Stau löst sich von selbst.
        // Abfahrten, die von HIER aus noch bergab führen. Es zählt nicht nur der
        // Pistenanfang: kreuzt oder streift eine Piste diese Stelle, kann man
        // dort einfach einsteigen — solange noch Strecke nach unten übrig ist.
        const downhill = [];
        for (const r of pistes) {
            if (dist2D(routeTop(r), at) < R_LINK) { downhill.push({ r, at: 0 }); continue; }
            if (!r.path || r.path.length < 3) continue;
            let bi = -1, bd = Infinity;
            for (let k = 0; k < r.path.length - 1; k++) {
                const dd = dist2D(r.path[k], at);
                if (dd < bd) { bd = dd; bi = k; }
            }
            // in Reichweite UND es bleibt noch ein gutes Stück Abfahrt übrig
            if (bd <= BRANCH_RADIUS && bi >= 0 && bi < r.path.length - 3) {
                downhill.push({ r, at: bi / (r.path.length - 1) });
            }
        }
        /** Eine der gefundenen Abfahrten aufnehmen (ggf. mitten auf der Strecke). */
        const takeDownhill = () => {
            // Gewichtet statt zufällig: unbekannte Pisten locken, und lange
            // Abfahrten sind interessanter als kurze Stummel. So wandern die
            // Gäste mit der Zeit in entlegene Teile des Gebiets.
            let sum = 0;
            const w = downhill.map(d => {
                const ridden = (g.ridden && g.ridden.get(d.r)) || 0;
                const len = d.r.lenTiles || (d.r.path ? d.r.path.length : 20);
                const v = Math.max(0.05, Math.pow(len, 0.6) / (1 + ridden * 0.8));
                sum += v; return v;
            });
            let pk = Math.random() * sum, pick = downhill[downhill.length - 1];
            for (let i = 0; i < downhill.length; i++) { pk -= w[i]; if (pk <= 0) { pick = downhill[i]; break; } }
            g.state = 'piste'; g.route = pick.r; g.prog = pick.at;
            if (!g.ridden) g.ridden = new Map();
            g.ridden.set(pick.r, ((g.ridden.get(pick.r)) || 0) + 1);
        };
        const liftsUp  = lifts.filter(r => dist2D(routeBottom(r), at) < R_LINK);    // Talstation hier
        // Bergstation hier UND die Anlage lässt eine Talfahrt zu
        const liftsDown = lifts.filter(r => r.canDescend && dist2D(routeTop(r), at) < R_LINK);
        // In Gehweite erreichbare Talstationen (etwas weiter als R_LINK)
        // Zu einer kleinen Anlage läuft niemand weit — zu einer großen
        // Kabinen- oder Pendelbahn dagegen schon. Deshalb wird nicht mehr die
        // NÄCHSTE Talstation genommen, sondern die mit dem besten Verhältnis
        // aus Anziehungskraft und Weg.
        let walkLift = null, wBest = -Infinity;
        for (const r of lifts) {
            const d = dist2D(routeBottom(r), at);
            if (d <= R_LINK) continue;
            if (d > walkRangeFor(r)) continue;
            // Wegstrecke zählt weniger, Schlange und Bekanntheit mehr:
            // ein unbekannter Lift weiter weg schlägt den überfüllten daneben.
            const riddenW = (g.ridden && g.ridden.get(r)) || 0;
            const score = liftPull(r) / (1 + riddenW * 0.7) - d * 0.32 - (r.queue.length * 0.6);
            if (score > wBest) { wBest = score; walkLift = r; }
        }
        // Zu Fuß NIE in eine andere Ortschaft: wer in Ort B steht, wandert
        // nicht quer über die Karte nach Ort A. Ein Ziel, das näher an einem
        // FREMDEN Ort liegt als am eigenen Standort, fällt weg.
        // (Die Regel gilt nur für Gäste, die selbst IN einem Ort stehen. Wer am Ende einer Abfahrt am Hang steht,
        // gehört zu keinem Ort – ihm wurde sonst die Talstation neben dem Dorf verwehrt, und er blieb stehen.)
        const inOwnVillage = villages.some(v => dist2D(v, at) < 22);
        if (walkLift && inOwnVillage) {
            const tgt = routeBottom(walkLift);
            for (const v of villages) {
                if (dist2D(v, at) < 22) continue;          // der eigene Ort zählt nicht
                if (dist2D(v, tgt) < 26) { walkLift = null; break; }
            }
        }
        /**
         * Anlage aus einer Liste wählen — NICHT mehr rein zufällig.
         * Gewichtet nach Anziehungskraft, gedämpft durch die aktuelle
         * Schlangenlänge: die große Bahn zieht den Pulk, aber wenn dort schon
         * alles steht, weichen einzelne auf die kleinere aus. Genau daraus
         * entsteht ein sichtbarer Ansturm statt gleichmäßiger Verteilung.
         */
        const pickLift = (list) => {
            if (list.length === 1) return list[0];
            let sum = 0;
            const w = list.map(r => {
                const wait = (r.queue.length + r.queueDown.length) / Math.max(1, r.cap || 2);
                // ===== NEUGIER =====
                // Wer eine Bahn schon mehrfach gefahren ist, zieht es zu
                // einer anderen — je öfter gefahren, desto schwächer der Sog.
                // Dazu drückt eine lange Schlange deutlich stärker als vorher.
                // Beides zusammen verteilt die Gäste über das ganze Gebiet
                // statt sie am ersten Lift zu stapeln.
                const ridden = (g.ridden && g.ridden.get(r)) || 0;
                const novelty = 1 / (1 + ridden * 0.7);
                const v = Math.max(0.05, liftPull(r) * novelty / (1 + wait * 1.1));
                sum += v; return v;
            });
            let pick = Math.random() * sum;
            for (let i = 0; i < list.length; i++) { pick -= w[i]; if (pick <= 0) return list[i]; }
            return list[list.length - 1];
        };
        /**
         * Zur Station und anstellen. „In der Nähe" reicht bis R_LINK – wer weiter als ein paar Schritte entfernt
         * steht (Kasse oder Ort neben der Talstation), GEHT erst hin. Sonst zöge ihn die Schlange in gerader Linie
         * quer übers Gelände: die Gäste schwebten stehend zur Station.
         */
        const queueAt = (L, down = false) => {
            if (!g.hasTicket) return false;
            const st = down ? routeTop(L) : routeBottom(L);
            if (dist2D(st, at) > 5 && sendWalk(g, at, st, 'liftwalk', null)) return true;
            return joinLiftQueue(g, L, down);
        };
        const hasOnward = downhill.length || liftsUp.length || liftsDown.length || walkLift;

        // 2) Einkehr in Gehweite — aber nur, wenn es danach auch weitergeht.
        //    Am blinden Ende soll die Hütte das Problem nicht kaschieren.
        if (hasOnward) {
            const hungry = g.hunger > 55 || g.thirst > 55 || g.mood < 40;
            if (Math.random() < (hungry ? 0.55 : 0.16)) {
                const v = nearbyVisit(g, at);
                if (v && sendWalk(g, at, v.p, v.b.type, v.b)) return;
            }
        }

        // 3) Oben an der Bergstation: zuerst eine Abfahrt, sonst weiter hinauf
        if (atTop) {
            // UMSTEIGEN: führt von hier eine Anlage weiter hinauf, nimmt ein Teil der Gäste sie statt der Abfahrt –
            // so verteilen sie sich bis in die oberen Teile des Gebiets. Wer die Anschlussbahn noch nie gefahren
            // ist, ist neugieriger; wer gerade erst umgestiegen ist, fährt eher erst einmal ab.
            if (liftsUp.length && downhill.length) {
                const next = pickLift(liftsUp);
                const known = (g.ridden && g.ridden.get(next)) || 0;
                const chance = (known ? 0.3 : 0.6) * (g.hops ? 0.6 : 1);
                if (Math.random() < chance && queueAt(next)) { g.hops = (g.hops || 0) + 1; return; }
            }
            g.hops = 0;
            if (downhill.length) { takeDownhill(); return; }
            if (liftsUp.length && queueAt(pickLift(liftsUp))) return;
            // Keine Abfahrt und kein Anschluss: mit Sessel oder Gondel einfach
            // wieder hinunterfahren. Das ist völlig normal — nur am Schlepplift
            // geht es nicht, dort sitzt man fest.
            if (liftsDown.length && queueAt(pickLift(liftsDown), true)) return;
        }

        // 4) Talstation in Reichweite -> anstellen
        if (liftsUp.length && queueAt(pickLift(liftsUp))) return;
        // 5) Auch unten kann eine Abfahrt weiterführen (verzweigtes Gebiet)
        if (downhill.length) { takeDownhill(); return; }
        // 6) Talfahrt als Rückweg, falls die Anlage das hergibt
        if (liftsDown.length && queueAt(pickLift(liftsDown), true)) return;
        // 7) Zu Fuß zur nächsten Talstation, wenn sie in Gehweite liegt
        if (walkLift && sendWalk(g, at, routeBottom(walkLift), 'liftwalk', null)) return;
        // 7b) Ehe jemand strandet: zur NÄCHSTEN Talstation, auch wenn es eine kleine Anlage ist, zu der man sonst
        //     nicht so weit ginge. Stehenbleiben neben einem Lift ist das schlechtere Ergebnis.
        if (!inOwnVillage) {
            let near = null, nd = WALK_HARD_MAX_LIFT;
            for (const r of lifts) { const d = dist2D(routeBottom(r), at); if (d > R_LINK && d < nd) { nd = d; near = r; } }
            if (near && sendWalk(g, at, routeBottom(near), 'liftwalk', null)) return;
        }

        // 8) Wirklich nichts erreichbar: Der Gast strandet sichtbar. Sobald der
        //    Spieler hier einen Lift oder eine Piste baut, greift Schritt 3–7
        //    beim nächsten Versuch und der Gast zieht von selbst weiter.
        //    Vorher darf er noch einmal einkehren, wenn eine Hütte da ist.
        if (!g.deadEndVisit) {
            const v = nearbyVisit(g, at);
            if (v && sendWalk(g, at, v.p, v.b.type, v.b)) { g.deadEndVisit = true; return; }
        }
        // Wartepunkt notfalls ans Ufer verschieben — niemand steht im See.
        let ix = at.gx, iy = at.gy;
        if (isWaterAt(ix, iy)) {
            outer2: for (let r = 1; r <= 8; r++) {
                for (let a = 0; a < 12; a++) {
                    const nx = at.gx + Math.cos(a / 12 * Math.PI * 2) * r * 1.5;
                    const ny = at.gy + Math.sin(a / 12 * Math.PI * 2) * r * 1.5;
                    if (!isWaterAt(nx, ny)) { ix = nx; iy = ny; break outer2; }
                }
            }
        }
        g.state = 'idle'; g.prog = 0; g.idleAt = { gx: ix, gy: iy };
        // Steht der Gast in einer noch nicht erschlossenen ORTSCHAFT, ist das
        // kein Notfall, sondern der normale Ausgangszustand: er wartet dort,
        // bis der Spieler einen Lift oder eine Piste hinbaut.
        g.inVillage = null;
        for (const v of villages) {
            if (dist2D(v, at) < 22) { g.inVillage = v.name; break; }
        }
    };


    // ===================== BERGRETTUNG =====================
    // Gestürzte Gäste werden geborgen: die Sanitätsstation schickt ein Skidoo,
    // die Klinik einen Helikopter. Ohne beides bleibt der Verletzte liegen —
    // das drückt die Zufriedenheit und ist für den Spieler sichtbar.
    // 0.00012 = Normalbetrieb (etwa alle paar Minuten stürzt jemand),
    // 0.0004  = Testwert, damit man das Rettungssystem schneller zu sehen bekommt.
    // ===== STURZRATE =====
    // 0.0004 je Gast und Sekunde war viel zu selten: bei 40 Fahrern auf
    // roten Pisten und gutem Pistenzustand kam rechnerisch alle zwei Minuten
    // EIN Sturz — und der war meist schon geborgen, bevor man hinsah.
    // 0.0012 ergibt bei denselben Bedingungen rund alle 30 Sekunden einen
    // Sturz, also durchgehend ein bis zwei Verletzte im Gebiet.
    const FALL_RATE = 0.00045;       // Nov. 2026 deutlich gesenkt: es lagen ständig mehrere Verletzte im Gebiet
    let playerRescue = false;        // die Spielfigur fährt gerade selbst Rettung (dann rückt sonst niemand aus)
    const injured = [];              // wartende Verletzte
    const rescues = [];              // laufende Einsätze
    // (Einzel-Meshes ersetzt durch heliFleet / sledFleet)
    // Parkhöhen: das Helipad liegt am Modell hinterlegt, das Skidoo steht
    // ebenerdig neben der Sanitätsstation.
    const HELIPAD_Y = 4.12, SLED_PARK_OFF = 2.4;

    const rescueGround = (x, z) => skiSurfaceAt(x, z);      // Boden für die Retter – samt Schneewall einer Lawine

    /** Stellplatz, Tür und Blickrichtung einer Station bzw. Klinik in Weltkoordinaten (das Modell nennt sie lokal, siehe Medic3D.js). */
    function medicSpots(b) {
        const u = b.mesh && b.mesh.userData; if (!u || !u.door) return null;
        const yaw = b.mesh.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), w = (q) => ({ x: b.rec.x + q.x * c + q.z * s, z: b.rec.z - q.x * s + q.z * c });
        const D = (q) => ({ ...w(q), in: w(q.in) }), p = u.park && w(u.park);
        return { yaw, door: D(u.door), padDoor: u.padDoor ? D(u.padDoor) : null, park: p ? { gx: (p.x + half) / tile, gy: (p.z + half) / tile, yaw: yaw + u.park.yaw } : null };
    }
    /** Zwei Schritte vor der Tür (dort steht, wer auf dem Dach aussteigt). */
    const outAt = (b) => { const D = medicSpots(b).door, l = Math.hypot(D.x - D.in.x, D.z - D.in.z) || 1; return { x: D.x + (D.x - D.in.x) / l * 2, z: D.z + (D.z - D.in.z) / l * 2 }; };
    /** Landeplatz unter dem Punkt: { y, on } – `on` = hier kann der Heli aufsetzen, sonst steht dort das Klinikgebäude. */
    function padAt(x, z) {
        for (const b of placedBuildings) {
            const u = b.type === 'hospital' && b.mesh && b.mesh.userData; if (!u || !u.helipadY) continue;
            const d = Math.hypot(x - b.rec.x, z - b.rec.z); if (d < 5) return { y: b.mesh.position.y + u.helipadY * (b.mesh.scale.y || 1), on: d < 2.1, out: outAt(b) };
        }
        return null;
    }
    let playerHome = null;     // Station, deren Fahrzeug gerade der Spieler hat – dort steht solange keines
    const outWithPlayer = (st) => !!playerHome && Math.abs(st.b.rec.x - playerHome.x) + Math.abs(st.b.rec.z - playerHome.z) < 0.1;
    const handovers = [];      // laufende Übergaben an den Türen (Trage kommt heraus, Patient geht hinein)
    /** Patient an einer Station übergeben. from = { x, z } Fahrzeug, pad = auf dem Landeplatz, y = Höhe dort. */
    function handover(b, at, look, pad, mate, onDone) {
        const sp = medicSpots(b); if (!sp) { if (onDone) onDone(); return; }
        const y = pad ? b.mesh.position.y + b.mesh.userData.helipadY : 0;
        handovers.push({ b, onDone, act: createHandover({ scene, groundAt: pad ? () => y : rescueGround, door: pad ? sp.padDoor : sp.door, at, look, mate, open: () => b.mesh.userData.openDoor(pad ? 'pad' : 'main') }) });
    }
    /** Liegeplatz neben der Winde, auf der Seite des Aufzugsturms. */
    const padSpot = (st) => { const a = (st.yaw || 0) + Math.PI * 0.25, w = st.b.rec; return { x: w.x + Math.cos(a) * 1.25, z: w.z - Math.sin(a) * 1.25 }; };

    /** Gitterposition und Fußpunkt des nächstgelegenen Gebäudes eines Typs. */
    /** ALLE Stationen eines Typs mit Position — je Station ein Fahrzeug. */
    function allBuildingPos(type) {
        const out = [];
        for (const b of placedBuildings) {
            if (b.type !== type) continue;
            out.push({
                b,
                gx: (b.rec.x + half) / tile,
                gy: (b.rec.z + half) / tile,
                baseY: b.mesh ? b.mesh.position.y : null,
                // Höhe des Landeplatzes am Modell (skaliert mit der Bauphase)
                padY: b.mesh ? (b.mesh.userData.helipadY || 0) * (b.mesh.scale.y || 1) : 0,
                ...medicSpots(b)
            });
        }
        return out;
    }
    function nearestBuildingPos(type) { return allBuildingPos(type)[0] || null; }

    // ===== RETTUNGSFLOTTE =====
    // Vorher gab es genau EIN Heli-Mesh und EIN Skidoo-Mesh, egal wie viele
    // Kliniken standen. Ein zweites Krankenhaus brachte deshalb keinen
    // zweiten Heli. Jetzt hält jede Station ihr eigenes Fahrzeug; Einsätze
    // gehen an das nächste freie.
    const heliFleet = [];   // [{ mesh, station, busy }]
    const sledFleet = [];
    const syncFleet = (fleet, type, make) => {
        const stations = allBuildingPos(type);
        // je Station ein Fahrzeug anlegen
        while (fleet.length < stations.length) {
            const m = make(); m.visible = false; scene.add(m);
            if (m.userData.setNight) nightVehicles.push(m);
            fleet.push({ mesh: m, station: null, busy: false });
        }
        // überzählige (Station abgerissen) ausblenden
        for (let i = 0; i < fleet.length; i++) {
            fleet[i].station = stations[i] || null;
            if (!fleet[i].station) fleet[i].mesh.visible = false;
        }
    };

    /**
     * Fahrzeuge stehen einsatzbereit an ihrer Station, sobald diese gebaut ist —
     * der Heli auf dem Dach der Klinik, das Skidoo davor.
     */
    const _sledQ = new THREE.Quaternion(), _sledUp = new THREE.Vector3(0, 1, 0);
    const sledPark = (st) => st.park || { gx: st.gx, gy: st.gy + SLED_PARK_OFF, yaw: Math.PI * 0.15 };
    function parkRescueVehicles(t) {
        syncFleet(heliFleet, 'hospital', () => makeRescueHeli());
        syncFleet(sledFleet, 'medical', () => dressRider(makeRescueSled(sledFleet.length % 2 === 1)));
        for (const h of heliFleet) {
            if (!h.station || h.busy) continue;
            if (outWithPlayer(h.station)) { h.mesh.visible = false; continue; }
            const hp = h.station, wp = worldPosSmooth(hp.gx, hp.gy);
            const baseY = hp.baseY ?? wp.y;
            h.mesh.visible = true;
            h.mesh.position.set(wp.x, baseY + (hp.padY || HELIPAD_Y), wp.z);
            h.mesh.rotation.set(0, (hp.yaw || 0) + Math.PI * 0.25, 0);
            h.mesh.userData.setRotor(0);
            h.mesh.userData.setWinch(0.05);
            h.mesh.userData.victim.visible = false;
            if (h.mesh.userData.update) h.mesh.userData.update(t, 0);
        }
        for (const sd of sledFleet) {
            if (!sd.station || sd.busy) continue;
            if (outWithPlayer(sd.station)) { sd.mesh.visible = false; continue; }
            if (sd.mesh.userData.setRider) sd.mesh.userData.setRider(false);      // in Bereitschaft sitzt niemand drauf
            const mp = sledPark(sd.station), wp = worldPosSmooth(mp.gx, mp.gy); _sledQ.setFromAxisAngle(_sledUp, mp.yaw);
            sd.mesh.visible = true;
            const p = sd.mesh.position, near = Math.hypot(p.x - wp.x, p.z - wp.z) < 2.5 ? 0.06 : 1;      // nach dem Einsatz rollt es an seinen Platz
            p.set(p.x + (wp.x - p.x) * near, wp.y + 0.05, p.z + (wp.z - p.z) * near);
            sd.mesh.quaternion.slerp(_sledQ, near);
            sd.mesh.userData.patient.visible = false;
            if (sd.mesh.userData.update) sd.mesh.userData.update(t);
        }
    }

    /** Startet einen Einsatz für den ersten wartenden Verletzten. */
    function dispatchRescue() {
        if (!injured.length || playerRescue) return;       // der Spieler ist selbst mit Skidoo oder Heli unterwegs: er holt sie
        syncFleet(heliFleet, 'hospital', () => makeRescueHeli());
        syncFleet(sledFleet, 'medical', () => dressRider(makeRescueSled(sledFleet.length % 2 === 1)));
        // Freie Fahrzeuge mit Station
        const freeH = heliFleet.filter(h => h.station && !h.busy);
        const freeS = sledFleet.filter(x => x.station && !x.busy);
        if (!freeH.length && !freeS.length) return;
        const g = injured.shift();
        if (!g || g.state !== 'down') return;
        // ===== WER RÜCKT AUS? =====
        // Für den Verletzten wird das NÄCHSTE freie Skidoo und der NÄCHSTE
        // freie Heli bestimmt. Nahe, befahrbare Fälle bekommen das Skidoo,
        // ferne den Heli. Mit zwei Kliniken fliegen auch zwei Helis.
        const SLED_RANGE = 85;
        let bestS = null, dS = Infinity;
        for (const sd of freeS) {
            const d = Math.hypot(sd.station.gx - g.downAt.gx, sd.station.gy - g.downAt.gy);
            if (d >= dS || d > SLED_RANGE) continue;
            // Vorher: nur die LUFTLINIE auf Wasser geprüft. Sobald ein Bach
            // zwischen Station und Piste lag, rückte das Skidoo NIE aus —
            // obwohl es Wasser längst umfahren kann. Jetzt echte Pfadsuche.
            const reach = typeof sledCanReach === 'function' ? sledCanReach(sd.station, g.downAt) : !crossesWater(sd.station, g.downAt);
            if (reach) { dS = d; bestS = sd; }
        }
        let bestH = null, dH = Infinity;
        for (const h of freeH) {
            const d = Math.hypot(h.station.gx - g.downAt.gx, h.station.gy - g.downAt.gy);
            if (d < dH) { dH = d; bestH = h; }
        }
        const useHeli = bestH && (!bestS || dS > 42);
        if (!useHeli && !bestS) { injured.unshift(g); return; }
        if (useHeli) {
            bestH.busy = true; bestH.mesh.visible = true;
            rescues.push({ kind: 'heli', g, from: bestH.station, to: { ...g.downAt },
                           phase: 'fly', t: 0, veh: bestH });
        } else {
            bestS.busy = true; bestS.mesh.visible = true;
            rescues.push({ kind: 'sled', g, from: bestS.station, to: { ...g.downAt },
                           phase: 'out', t: 0, veh: bestS });
        }
    }

    /** Einsätze fortschreiben. */
    function updateRescues(t, dt) {
        rescueLamps(1 - dayNow);
        parkRescueVehicles(t);            // Fahrzeuge stehen sichtbar bereit
        for (let i = handovers.length - 1; i >= 0; i--) { const H = handovers[i], gone = !placedBuildings.includes(H.b); if (gone || H.act.step(dt, t)) { H.act.dispose(); handovers.splice(i, 1); if (H.onDone) H.onDone(); } }
        // Blaulicht, solange ein Einsatz läuft; der Hund ist weg, solange nach einer Lawine gesucht wird
        for (const b of placedBuildings) { const u = (b.type === 'medical' || b.type === 'hospital') && b.mesh && b.mesh.userData; if (!u || !u.door) continue; u.alarm = rescues.some(R => R.from.b === b); if (u.dog) u.dog.visible = !avaSearch.active(); }
        sim.rescAcc = (sim.rescAcc || 0) + dt;
        if (sim.rescAcc > 1.5) { sim.rescAcc = 0; dispatchRescue(); }
        for (let i = rescues.length - 1; i >= 0; i--) {
            const R = rescues[i];
            R.t += dt;
            const A = R.from, B = R.to;
            const sledMesh = R.veh.mesh, heliMesh = R.veh.mesh;
            if (R.kind === 'sled') {
                // ---- SKIDOO: hinfahren, aufladen, zurückfahren ----
                // Deutlich gemächlicher als vorher — ein Motorschlitten im
                // Rettungseinsatz rast nicht über die Piste.
                // Fahrzeit richtet sich nach der Strecke: ein Einsatz gleich
                // neben der Station dauert nicht so lange wie einer am
                // anderen Ende des Gebiets.
                const distTiles = Math.hypot(B.gx - A.gx, B.gy - A.gy);
                const dur = Math.max(5, Math.min(26, distTiles * 0.42));
                const out = R.phase === 'out';
                // FAHREN statt interpolieren: gleiches Fahrzeugmodell wie die
                // Raupe (Kurs, Drehrate, Hindernisprobe) — kein Driften, kein
                // Zucken um Häuser und Bäume. Zeitlimit nur als Notbremse.
                if (!R._veh) {
                    R._veh = { mesh: sledMesh, _target: null, _hdg: null };
                    if (sledMesh.userData.setRider) sledMesh.userData.setRider(true);
                    if (!A.park) { const sp = worldPosSmooth(A.gx, A.gy); sledMesh.position.set(sp.x, sp.y, sp.z); }      // sonst fährt es vom Stellplatz los
                    else R._veh._hdg = A.park.yaw;
                    if (!sledMesh.userData.foot) sledMesh.userData.foot = { w: 0.3, l: 0.55 };
                }
                if (!R.care) R.care = createSledCare({ scene, groundAt: rescueGround, sled: sledMesh });
                if (sledMesh.userData.update) sledMesh.userData.update(t);
                if (R.phase === 'care') {                    // am Unfallort: absteigen, versorgen, auf den Akja legen
                    if (R.care.step(dt, t)) { R.phase = 'back'; R.t = 0; R.g.carried = true; R.g.mesh.visible = false; R._veh._route = null; }
                    continue;
                }
                if (R.phase === 'unload') {                  // an der Station: der Patient wird hineingetragen
                    if (A.door && R.care.phase() === 'bring') A.b.mesh.userData.openDoor('main');
                    if (R.care.step(dt, t)) { R.care.dispose(); R.veh.busy = false; finishRescue(R.g); rescues.splice(i, 1); }
                    continue;
                }
                // Halt ein paar Schritte vor dem Verletzten bzw. auf dem Stellplatz der Station
                const park = sledPark(A), to = out ? B : park, near = out ? 2.7 : 0.9;
                const tw = out ? R.g.mesh.position : worldPosSmooth(park.gx, park.gy), p = sledMesh.position;
                const left = Math.hypot(tw.x - p.x, tw.z - p.z);
                R._veh._target = to;
                let arrived = left < near;
                if (!arrived && R.t < dur * 2.5) arrived = typeof sledDrive === 'function' && !!sledDrive(R._veh, dt);
                else if (!arrived) {                         // Notbremse: kommt es nicht durch, geht es geradewegs hin
                    const h = Math.atan2(tw.x - p.x, tw.z - p.z), st = Math.min(left, 6 * dt); p.x += Math.sin(h) * st; p.z += Math.cos(h) * st;
                    R._veh._hdg = h; R._veh._dir = { dx: Math.sin(h), dy: Math.cos(h) };
                }
                settleCat(sledMesh, R._veh._dir, 0.55 / tile, 0.3 / tile);
                R.care.attach(t);
                if (arrived) {
                    R.t = 0;
                    if (out) { R.phase = 'care'; R.care.begin(R.g); }
                    else { const st = A.door ? A.door.in : worldPosSmooth(A.gx, A.gy); R.phase = 'unload'; R.care.unload(st.x, st.z); }
                }
                continue;
            }
            // ---- HELIKOPTER: starten, anfliegen, winden, zurück aufs Pad ----
            const wpB = worldPosSmooth(B.gx, B.gy);
            const wpA = worldPosSmooth(A.gx, A.gy);
            const CRUISE = 14;
            let px, py, pz, rotor = 1, wash = 0, winch = 0.05;
            // Die Winde sitzt seitlich am Rumpf: über der Stelle steht nicht der Heli, sondern sein Seil
            const ry = heliMesh.rotation.y, wq = heliMesh.userData.winchAt, wox = Math.cos(ry) * wq.x + Math.sin(ry) * wq.z, woz = -Math.sin(ry) * wq.x + Math.cos(ry) * wq.z;
            /**
             * ===== HINDERNISFREIE FLUGHÖHE =====
             * Der Heli flog bisher auf einer GERADEN zwischen zwei Punkten.
             * Liegt ein Grat dazwischen, ging er mitten hindurch. Hier wird
             * das Gelände entlang der Reststrecke abgetastet und die höchste
             * Erhebung plus Sicherheitsabstand als Mindesthöhe erzwungen.
             */
            const safeY = (fx, fz, e2) => {
                let top = -Infinity;
                // 12 Stützstellen reichen: die Kuppe dazwischen wird durch
                // den Sicherheitsabstand mit abgedeckt.
                for (let k = 0; k <= 12; k++) {
                    const u = k / 12;
                    // von der aktuellen Position bis zum Ziel schauen, plus
                    // ein Stück über die aktuelle Stelle hinaus zurück
                    const sx2 = fx + (wpB.x - fx) * u, sz2 = fz + (wpB.z - fz) * u;
                    const gg2 = worldToGrid(sx2, sz2);
                    const yh = yAtSmooth(gg2.gx, gg2.gy);
                    if (yh > top) top = yh;
                }
                // Nah am Ziel darf er absinken, sonst würde er nie landen
                const clearNeed = 6.5 * Math.min(1, e2 * 4);
                return top + clearNeed;
            };
            if (R.phase === 'fly') {
                const f = Math.min(1, R.t / 7);
                const e = f * f * (3 - 2 * f);
                const spin = Math.min(1, R.t / 1.6);          // Rotor läuft hoch
                rotor = spin;
                const climb = Math.min(1, R.t / 3);
                px = wpA.x + (wpB.x - wpA.x) * e;
                pz = wpA.z + (wpB.z - wpA.z) * e;
                const startY = (A.baseY ?? wpA.y) + (A.padY || HELIPAD_Y);
                py = startY + (wpA.y + CRUISE - startY) * climb + (wpB.y - wpA.y) * e;
                if (R.t > 1.4) { const d = Math.atan2(wpB.x - wpA.x, wpB.z - wpA.z) - ry; heliMesh.rotation.y = ry + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2.4); }
                heliMesh.rotation.z = -0.16 * climb;
                // Über Grate steigen statt hindurch: die Reststrecke wird
                // abgetastet, `py` nie unter die freie Höhe gedrückt.
                py = Math.max(py, safeY(px, pz, 1 - f));
                if (f >= 1) { R.phase = 'down'; R.t = 0; }
            } else if (R.phase === 'down') {
                const f = Math.min(1, R.t / 3.5);
                if (!R.care) R.care = createHeliCare({ scene, groundAt: rescueGround, heli: heliMesh, guest: R.g, onBag: () => { R.g.carried = true; } });
                const sp = R.care.spot(), e = f * f * (3 - 2 * f);
                px = wpB.x + (sp.x - wox - wpB.x) * e; pz = wpB.z + (sp.z - woz - wpB.z) * e;
                py = Math.max(wpB.y + 5.5, wpB.y + CRUISE - (CRUISE - 5.5) * f);
                heliMesh.rotation.z = -0.16 * (1 - f);
                wash = f * 0.85;
                if (f >= 1) { R.phase = 'winch'; R.t = 0; }
            } else if (R.phase === 'winch') {
                // Retter ans Seil, versorgen, Bergesack einhängen, gemeinsam hinauf (Rescue3D.js)
                const q = R.res || (R.res = R.care.step(0, t)), sp = R.care.spot(), k = Math.min(1, dt * 1.6), p = heliMesh.position;
                px = p.x + (sp.x - wox - p.x) * k; pz = p.z + (sp.z - woz - p.z) * k; py = p.y + (wpB.y + 5.5 + q.up - p.y) * Math.min(1, dt * 3);
                wash = q.wash; winch = q.winch;
                if (q.done) { R.phase = 'home'; R.t = 0; R.hx = px; R.hz = pz; }
            } else {
                const f = Math.min(1, R.t / 8);
                const e = f * f * (3 - 2 * f);
                px = R.hx + (wpA.x - R.hx) * e;
                pz = R.hz + (wpA.z - R.hz) * e; winch = 0.55;
                const padY = (A.baseY ?? wpA.y) + (A.padY || HELIPAD_Y);
                const cruiseY = wpB.y + 5.5 + (CRUISE - 5.5) * Math.sin(Math.min(1, f * 2) * Math.PI / 2)
                     + (wpA.y - wpB.y) * e;
                const land = Math.max(0, (f - 0.72) / 0.28);
                py = cruiseY + (padY - cruiseY) * (land * land * (3 - 2 * land));
                // Rückweg ebenfalls über die Grate — hier zählt das Gelände
                // zwischen aktueller Position und LANDEPLATZ.
                {
                    let top = -Infinity;
                    for (let k = 0; k <= 12; k++) {
                        const u = k / 12;
                        const sx2 = px + (wpA.x - px) * u, sz2 = pz + (wpA.z - pz) * u;
                        const gg2 = worldToGrid(sx2, sz2);
                        const yh = yAtSmooth(gg2.gx, gg2.gy);
                        if (yh > top) top = yh;
                    }
                    py = Math.max(py, top + 6.5 * (1 - land));
                }
                { const d = (land > 0 && A.b ? (A.yaw || 0) + Math.PI * 0.25 : Math.atan2(wpA.x - wpB.x, wpA.z - wpB.z)) - ry;      // zum Aufsetzen dreht er sich auf den Platz
                   heliMesh.rotation.y = ry + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * (land > 0 ? 3 : 1.8)); }
                heliMesh.rotation.z = -0.16 * Math.min(1, f * 3) * (1 - land);
                wash = Math.max(0, 0.7 - f * 1.4);
                rotor = 1 - land * 0.85;
                if (f >= 1) {
                    heliMesh.userData.bag.visible = false; R.care.dispose();
                    const V = R.veh, cols = R.g.mesh.userData.cols; heliMesh.userData.setRotor(0); heliMesh.userData.setWinch(0.05);
                    heliMesh.position.set(wpA.x, (A.baseY ?? wpA.y) + (A.padY || HELIPAD_Y), wpA.z); heliMesh.rotation.z = 0;
                    if (placedBuildings.includes(A.b)) handover(A.b, padSpot(A), cols, true, true, () => { V.busy = false; }); else V.busy = false;      // frei, sobald der Patient drinnen ist
                    finishRescue(R.g);
                    rescues.splice(i, 1);
                    continue;   // ab jetzt parkt parkRescueVehicles() den Heli wieder
                }
            }
            heliMesh.position.set(px, py, pz);
            heliMesh.userData.setRotor(rotor);
            heliMesh.userData.setWinch(winch);
            if (heliMesh.userData.update) heliMesh.userData.update(t, dt);
            // Retter und Bergesack hängen am Seil: erst jetzt gestellt, damit sie genau unter dem Haken sitzen
            if (R.care && (R.phase === 'winch' || R.phase === 'home')) R.res = R.care.step(dt, t);
            if (wash > 0.03 && hasSnowAt((wpB.x + half) / tile, (wpB.z + half) / tile)) downwash(wpB.x, wpB.y, wpB.z, wash, dt);
        }
    }
    // ===== FUNK =====
    // Die Betriebsleitung meldet sich per Funk, wenn im Gebiet etwas fehlt oder schiefläuft – immer nur das
    // Dringendste, jedes Thema höchstens alle paar Minuten. Die Liste ist nach Dringlichkeit geordnet.
    const radio = { wait: 22, last: {}, t: 0 };
    // =====================================================================
    //  LIFTPANNEN UND WERKSTATT
    //  Von Zeit zu Zeit bleibt eine Anlage stehen, der Antrieb an der Talstation raucht. Steht eine Werkstatt,
    //  rückt von dort der Mechaniker auf dem Skidoo aus, repariert und fährt zurück. Ohne Werkstatt kommt der
    //  Kundendienst von auswärts: das dauert lange und kostet. Es ist immer nur eine Anlage zugleich defekt.
    // =====================================================================
    const BREAK = { first: 240, every: 300, spread: 240, fixSecs: 11, extSecs: 85, extCost: 4000, ownCost: 600 };
    let breakWait = BREAK.first + Math.random() * 120;
    let breakdown = null;              // { L, smoke, t, phase: 'wait'|'out'|'fix'|'back'|'ext', from, veh, fixT }
    const mechFleet = [];              // je Werkstatt ein Skidoo (gelb)
    const makeMechSled = () => {
        const m = makeRescueSled(true);          // die Werkstatt fährt den Oldtimer
        m.traverse(o => {
            if (!o.isMesh || !o.material || !o.material.color) return;
            const hex = o.material.color.getHex();
            if (hex === 0xdc2626) { o.material = o.material.clone(); o.material.color.setHex(0xf2b705); }        // Rumpf gelb statt rot
            else if (hex === 0xf97316) { o.material = o.material.clone(); o.material.color.setHex(0x1d4ed8); }   // Fahrer im Blaumann
            else if (hex === 0x60a5fa) { o.material = o.material.clone(); o.material.color.setHex(0xfbbf24); o.material.emissive.setHex(0xf59e0b); }
        });
        if (m.userData.patient) m.userData.patient.visible = false;
        return m;
    };
    const makeSmoke = () => {
        const g = attachFx(new THREE.Object3D(), { type: 'fire', at: [0, 0.3, 0] });
        g.userData.update = () => {}; g.userData.dispose = () => detachFx(g);
        return g;
    };
    const breakSay = (tone, text) => { const L = breakdown && breakdown.L, wp = L ? worldPosSmooth(L.bottom.gx, L.bottom.gy) : null; if (onRadio) onRadio({ id: 'break', tone, text, who: 'tech', at: wp ? { x: wp.x, z: wp.z } : null }); radio.wait = Math.max(radio.wait, 12); };
    const startBreakdown = (L, cause = '') => {
        const bp = worldPosSmooth(L.bottom.gx, L.bottom.gy);
        const smoke = makeSmoke(); smoke.position.set(bp.x, bp.y + 2.2, bp.z); scene.add(smoke);
        L.broken = true;
        breakdown = { L, smoke, t: 0, phase: 'wait', from: null, veh: null, fixT: 0 };
        sim.breakdowns = (sim.breakdowns || 0) + 1;
        if (cause === 'rival') { /* Protzmann war's: die Karte des Rivalen sagt schon Bescheid */ }
        else if (cause === 'avalanche') breakSay('warn', built.workshop > 0 ? `Die Lawine hat die ${L.name || 'Bahn'} erwischt, sie steht! Ich fahre mit dem Skidoo hin.` : `Die Lawine hat die ${L.name || 'Bahn'} erwischt, sie steht! Ohne eigene Werkstatt dauert die Reparatur – und kostet ${BREAK.extCost.toLocaleString('de-DE')} €.`);
        else if (built.workshop > 0) breakSay('warn', `Die ${L.name || 'Bahn'} steht, an der Talstation raucht der Antrieb! Ich bin mit dem Skidoo unterwegs.`);
        else breakSay('warn', `Die ${L.name || 'Bahn'} steht, an der Talstation raucht der Antrieb! Ohne eigene Werkstatt muss der Kundendienst aus dem Tal kommen – das dauert und kostet ${BREAK.extCost.toLocaleString('de-DE')} €.`);
    };
    const endBreakdown = (cost, text) => {
        const B = breakdown; if (!B) return;
        B.L.broken = false;
        scene.remove(B.smoke); B.smoke.userData.dispose();
        B.smoke = null;
        money -= cost; sim.dayCost += cost; if (onMoney) onMoney(money);
        breakSay('good', text);
    };
    function updateBreakdowns(t, dt) {
        if (replaying || dt <= 0) return;
        // Skidoos stehen an ihrer Werkstatt bereit
        syncFleet(mechFleet, 'workshop', makeMechSled);
        for (const sd of mechFleet) {
            if (!sd.station || sd.busy) continue;
            const wp = worldPosSmooth(sd.station.gx + 2.6, sd.station.gy + 1.2);
            sd.mesh.visible = true; sd.mesh.position.set(wp.x, wp.y, wp.z); sd.mesh.rotation.set(0, Math.PI * 0.5, 0);
        }
        if (!breakdown) {
            breakWait -= dt;
            if (breakWait > 0 || (ev && ev.key === 'avalanche')) return;          // während einer Lawine nicht auch noch eine Zufallspanne: sie verdarb den Erfolg
            const cand = guestRoutes.filter(r => r.kind === 'lift' && r.ready && !r.broken);
            if (!cand.length || sim.active < 10) { breakWait = 40; return; }
            breakWait = BREAK.every + Math.random() * BREAK.spread;
            startBreakdown(cand[Math.floor(Math.random() * cand.length)]);
            return;
        }
        const B = breakdown, L = B.L;
        B.t += dt;
        if (B.smoke) B.smoke.userData.update(t);
        // Anlage inzwischen abgerissen?
        if (!guestRoutes.includes(L)) { if (B.smoke) { scene.remove(B.smoke); B.smoke.userData.dispose(); } if (B.veh) B.veh.busy = false; breakdown = null; return; }
        if (B.phase === 'wait') {
            const free = mechFleet.filter(x => x.station && !x.busy);
            if (free.length) {
                let best = free[0], bd = Infinity;
                for (const f of free) { const d = Math.hypot(f.station.gx - L.bottom.gx, f.station.gy - L.bottom.gy); if (d < bd) { bd = d; best = f; } }
                best.busy = true; B.veh = best; B.from = { gx: best.station.gx + 2.6, gy: best.station.gy + 1.2 };
                B.drive = { mesh: best.mesh, _target: null, _hdg: null };
                if (!best.mesh.userData.foot) best.mesh.userData.foot = { w: 0.3, l: 0.55 };
                B.to = { gx: L.bottom.gx + 2.2, gy: L.bottom.gy + 1.4 };
                B.limit = Math.max(14, bd * 1.1); B.t = 0; B.phase = 'out';
                if (B.said !== 'own') { B.said = 'own'; if (B.ext) breakSay('tip', 'Werkstatt steht – ich übernehme das und fahre gleich los.'); }
            } else if (!B.ext) { B.ext = true; B.t = 0; }
            else if (B.t > BREAK.extSecs) {
                endBreakdown(BREAK.extCost, `Der Kundendienst war da, die ${L.name || 'Bahn'} läuft wieder. Rechnung: ${BREAK.extCost.toLocaleString('de-DE')} €. Mit einer eigenen Werkstatt ginge das in einem Bruchteil der Zeit.`);
                breakdown = null;
            }
            return;
        }
        const sm = B.veh.mesh;
        if (B.phase === 'out' || B.phase === 'back') {
            B.drive._target = B.phase === 'out' ? B.to : B.from;
            let arrived = typeof sledDrive === 'function' ? sledDrive(B.drive, dt) : true;
            settleCat(sm, B.drive._dir, 0.55 / tile, 0.3 / tile);
            if (sm.userData.update) sm.userData.update(t);
            if (!arrived && B.t > B.limit * 2.5) {           // Notbremse: kommt er nicht durch, steht er dann eben dort
                const wp = worldPosSmooth(B.drive._target.gx, B.drive._target.gy); sm.position.set(wp.x, wp.y, wp.z); arrived = true;
            }
            if (arrived) {
                if (B.phase === 'out') { B.phase = 'fix'; B.fixT = 0; }
                else { B.veh.busy = false; breakdown = null; }
            }
            return;
        }
        if (B.phase === 'fix') {
            B.fixT += dt;
            if (sm.userData.update) sm.userData.update(t);
            if (B.fixT >= BREAK.fixSecs) {
                endBreakdown(BREAK.ownCost, `Erledigt – die ${L.name || 'Bahn'} läuft wieder. War nur ein Lager am Antrieb.`);
                B.phase = 'back'; B.t = 0; B.drive._hdg = null;
            }
        }
    }
    // =====================================================================
    //  LAWINE
    //  Geht von Zeit zu Zeit als Ereignis ab: sie löst sich oberhalb einer Piste, rauscht die Falllinie hinunter und
    //  hinterlässt einen Lawinenkegel. Getroffene Pistenabschnitte sind verschüttet (Zustand 0, die Raupen müssen
    //  räumen), eine getroffene Bahn steht (Pannen-Ablauf), wer gerade dort fährt, kann verschüttet werden.
    // =====================================================================
    let avalanche = null;              // { pts, t (negativ = Riss, noch kein Abgang), fx (Avalanche3D.js), lumps, hit }
    let avaPlan = null;
    const AVA = { dur: 9, width: 5 };
    let avaSaved = 0;                 // so oft hat eine Verbauung eine Lawine verhindert
    const AVA_GUARD_R = 30;           // Schutzradius in Kacheln (rund 100 m)
    const avaGuarded = (pts) => {
        for (const b of placedBuildings) {
            if (b.type !== 'avaguard') continue;
            const gx = (b.rec.x + half) / tile, gy = (b.rec.z + half) / tile;
            // geschützt, wenn Anriss oder oberes Drittel der Bahn im Schutzradius liegt
            const n = Math.max(1, Math.floor(pts.length / 3));
            for (let i = 0; i < n; i++) if (Math.hypot(pts[i].gx - gx, pts[i].gy - gy) < AVA_GUARD_R) return true;
        }
        return false;
    };
    const planAvalanche = () => {
        const cand = guestRoutes.filter(r => r.kind === 'piste' && r.path && r.path.length >= 2);
        for (let tries = 0; tries < 8 && cand.length; tries++) {
            const rt = cand[Math.floor(Math.random() * cand.length)];
            const k = Math.min(rt.path.length - 1, Math.max(0, Math.round((0.25 + Math.random() * 0.5) * (rt.path.length - 1))));
            const grad = (gx, gy) => ({ x: yAtSmooth(gx + 1, gy) - yAtSmooth(gx - 1, gy), y: yAtSmooth(gx, gy + 1) - yAtSmooth(gx, gy - 1) });
            const walk = (gx, gy, n, sign) => {
                const out = [{ gx, gy }];
                for (let i = 0; i < n; i++) {
                    const g = grad(gx, gy), l = Math.hypot(g.x, g.y);
                    if (l < 0.04) break;
                    gx += sign * g.x / l * 1.5; gy += sign * g.y / l * 1.5;
                    if (gx < 6 || gy < 6 || gx > gridSize - 7 || gy > gridSize - 7) break;
                    if (world.landcover[Math.round(gy) * gridSize + Math.round(gx)] === 2 || occAt(Math.round(gx), Math.round(gy)) === OCC_BUILD) break;
                    out.push({ gx, gy });
                }
                return out;
            };
            const up = walk(rt.path[k].gx, rt.path[k].gy, 22, 1), top = up[up.length - 1];
            // die Bahn endet ein gutes Stück unterhalb der Piste: dort liegt der Kegel, also auch auf der Piste
            const pts = walk(top.gx, top.gy, Math.min(60, Math.round(up.length * 1.55) + 8), -1);
            if (up.length < 8 || pts.length < 22) continue;
            if (avaGuarded(pts)) { avaSaved++; continue; }
            if (yAtSmooth(pts[0].gx, pts[0].gy) - yAtSmooth(pts[pts.length - 1].gx, pts[pts.length - 1].gy) < 6) continue;
            return pts;
        }
        return null;
    };
    // =====================================================================
    //  FANGNETZE UND STÜTZENPOLSTER (PisteGuards3D.js): entstehen von selbst und werden neu gelegt, sobald sich Pisten, Bahnen,
    //  Gebäude oder das Gelände ändern (`guardsDirty` = Sekunden bis zum Neubau).
    // =====================================================================
    let guards = null;
    var guardsDirty = 1;
    const rebuildGuards = () => {
        if (guards) { scene.remove(guards.group); guards.group.userData.dispose(); guards = null; }
        const list = guestRoutes.filter(r => r.kind === 'piste' && !r.rodel && r.path && r.path.length > 1), ids = new Map();
        guestRoutes.filter(r => r.kind === 'piste' && r.path && r.path.length > 1 && r.bed).forEach((r, i) => ids.set(r, i + 1));
        const ends = []; for (const r of guestRoutes) if (r.kind === 'lift') ends.push(r.top, r.bottom); else if (r.path) ends.push(r.path[0], r.path[r.path.length - 1]);
        const ava = avalanche && avalanche.hit ? avalanche.pts : null, courses = placedBuildings.filter(b => b.rec && COURSES[b.type]).map(b => worldToGrid(b.rec.x, b.rec.z));
        const blocked = (gx, gy, rt) => {
            const x = Math.round(gx), y = Math.round(gy); if (x < 3 || y < 3 || x > gridSize - 4 || y > gridSize - 4) return true;
            const o = occAt(x, y); if (o === OCC_BUILD || o === OCC_ROAD || world.landcover[y * gridSize + x] === 2) return true;
            if (!rt) return false;
            if (pisteCover) { const a = pisteCover.o1[y * gridSize + x], b = pisteCover.o2[y * gridSize + x], id = ids.get(rt); if ((a && a !== id) || (b && b !== id)) return true; }
            for (const q of ends) if (Math.abs(q.gx - gx) < 8 && Math.abs(q.gy - gy) < 8) return true;
            for (const q of courses) if (Math.hypot(q.gx - gx, q.gy - gy) < 48) return true;      // Rennstrecken haben eigene Zäune
            if (loipen.at(gx, gy)) return true;
            return !!(ava && nearPath(ava, gx, gy, AVA.width + 1));
        };
        const masts = [];
        for (const r of guestRoutes) {
            const ms = r.kind === 'lift' && r.model && r.model.masts; if (!ms) continue;
            const dx = r.top.gx - r.bottom.gx, dy = r.top.gy - r.bottom.gy, l = Math.hypot(dx, dy) || 1;
            for (const m of ms) {
                m.pad = false; const g = worldToGrid(m.x, m.z), on = list.some(p => { for (let i = 0; i < p.path.length - 1; i++) { const a = p.path[i], b = p.path[i + 1], ex = b.gx - a.gx, ey = b.gy - a.gy, f = Math.max(0, Math.min(1, ((g.gx - a.gx) * ex + (g.gy - a.gy) * ey) / (ex * ex + ey * ey || 1))); if (Math.hypot(g.gx - a.gx - ex * f, g.gy - a.gy - ey * f) < (p.snowW || 3) + 1.1) return true; } return false; });
                if (on) { m.pad = true; masts.push({ x: m.x, y: surfaceAt(m.x, m.z), z: m.z, r: m.r || 0.42, leg: m.r === 0.4, dx: dx / l, dz: dy / l }); }
            }
        }
        guards = buildGuards({ list: list.map(r => Object.assign(r, { w: r.snowW || PISTE_WIDTHS[r.width] || 3 })), masts, tile, blocked, H: yAtSmooth, toWorld: (gx, gy) => worldPosSmooth(gx, gy), groundAt: surfaceAt });
        scene.add(guards.group);
    };
    const nearPath = (pts, gx, gy, r) => { const r2 = r * r; for (const q of pts) { const dx = q.gx - gx, dy = q.gy - gy; if (dx * dx + dy * dy < r2) return true; } return false; };
    const _aw = new THREE.Vector3();
    const startAvalanche = (pts) => {
        clearAvalanche(); avaSearch.warm();
        const fx = createAvalancheFx({ pts, width: AVA.width, dur: AVA.dur, tile, at: (gx, gy) => worldPosSmooth(gx, gy), dust: [0.15, 0.3, 0.5, 0.7, 0.85, 1, 1][qTier] ?? 0.7, look: (m, key) => matchSnowLook(m, snowU, key) });
        scene.add(fx.group);
        // Bäume in der Bahn: einmal suchen, umgelegt werden sie, wenn die Front sie erreicht
        const trees = [], n = pts.length - 1;
        for (const sp of forest?.userData?.spots || []) {
            if (sp.cut) continue; let bd = AVA.width * 0.85, bi = -1;
            for (let k = 0; k <= n; k++) { const d = Math.hypot(sp.gx - pts[k].gx, sp.gy - pts[k].gy); if (d < bd) { bd = d; bi = k; } }
            if (bi >= 0) trees.push([bi / n, sp]);
        }
        trees.sort((a, b) => a[0] - b[0]);
        avalanche = { pts, t: -AVA_WARN, fx, trees, ti: 0, lumps: null, hit: false, buried: 0, under: [], near: false, caught: false, snd: null, gt: 0 };
    };
    const avalancheDamage = (A) => {
        const pts = A.pts; let beds = 0, liftHit = null;
        for (const bed of pisteBeds) {
            if (!bed.groom || !bed.grid) continue;
            const grid = bed.grid, gi = bed.gIdx, last = bed.groom.length - 1; let any = false;
            for (let v = 0, k = 0; v < gi.length; v++, k += 2) if (nearPath(pts, grid[k], grid[k + 1], AVA.width)) { bed.groom[Math.min(last, gi[v])] = 0; any = true; }
            if (any) beds++;
        }
        for (const L of guestRoutes) {
            if (L.kind !== 'lift' || !L.ready || L.broken || liftHit) continue;
            const n = Math.max(4, Math.round(Math.hypot(L.top.gx - L.bottom.gx, L.top.gy - L.bottom.gy) / 3));
            for (let i = 0; i <= n; i++) { const f = i / n; if (nearPath(pts, L.bottom.gx + (L.top.gx - L.bottom.gx) * f, L.bottom.gy + (L.top.gy - L.bottom.gy) * f, AVA.width + 1.5)) { liftHit = L; break; } }
        }
        if (liftHit && !breakdown) startBreakdown(liftHit, 'avalanche');
        sim.satisfaction = Math.max(10, sim.satisfaction - 3);
        A.result = { beds, lift: liftHit ? (liftHit.name || 'Bahn') : '', buried: A.buried };
        // Der Lawinenkegel liegt schon (Avalanche3D.js); ab jetzt zählt er und die Raupen räumen ihn (`clearDebris`)
        A.lumps = A.fx.lumps; for (const q of A.lumps) { const r = pisteRouteAt(q.gx, q.gy); q.piste = !!r; if (r) r._ava = A; }
        guardsDirty = 0.1;                          // Fangnetze in der Bahn sind mitgerissen
    };
    /** Raupe (selbst gefahren oder allein unterwegs) räumt die Lawinenbrocken in ihrer Breite weg. */
    const clearDebris = (gx, gy, rad) => {
        const A = avalanche; if (!A || !A.lumps) return 0;
        for (const v of avaSearch.buried()) if (Math.hypot(v.x + half - gx, v.z + half - gy) < rad + 6) return 0;      // hier wird noch gesucht
        const n = A.fx.clear(gx, gy, rad + 0.6);
        if (n) A.left = A.lumps.reduce((m, q) => m + (q.on ? 1 : 0), 0);
        return n;
    };
    /** Wie viele Brocken liegen noch AUF einer Piste? Nur die zählen fürs Räumen – der Rest darf im Gelände liegen bleiben. */
    const pisteDebrisLeft = () => {
        const A = avalanche; if (!A || !A.lumps) return 0;
        let n = 0;
        for (const q of A.lumps) if (q.on && q.piste) n++;
        return n;
    };
    const clearAvalanche = () => {
        const A = avalanche; if (!A) return;
        avaSearch.finish(); for (const g of A.under) if (g.buried) unbury(g, null);
        scene.remove(A.fx.group); A.fx.dispose(); if (A.snd) A.snd.stop(); guardsDirty = 0.1;
        avalanche = null;
    };
    function updateAvalanche(t, dt) {
        const A = avalanche; if (!A || dt <= 0) return;
        const t0 = A.t; A.t += dt;
        const n = A.pts.length - 1, f = avaFront(A.t / AVA.dur), run = A.t > 0 && A.t < AVA.dur;
        A.fx.step(A.t, dt, { day: dayNow, sun: sun.position, wind: _aw.set(wind.x || 0, 0, wind.z || 0).multiplyScalar(0.4) });
        // Ton: „Wumm“ beim Reißen, dann Grollen, das mit der Front läuft
        const q = A.pts[Math.round(f * n)], wq = worldPosSmooth(q.gx, q.gy), dist = camera.position.distanceTo(wq);
        if (!A.snd && A.t < AVA.dur * 0.5) A.snd = showSound.avalanche(dist, AVA_WARN, AVA.dur) || { set() {}, stop() {} };
        if (A.snd) { const v = run ? Math.min(1, A.t * 0.8) * Math.min(1, (AVA.dur + 1.5 - A.t) * 0.4) : A.t > 0 ? Math.max(0, 1 - (A.t - AVA.dur) / 2.5) * 0.5 : 0.05; A.snd.set(v, dist); if (A.t > AVA.dur + 3) { A.snd.stop(); A.snd = { set() {}, stop() {} }; } }
        if (run || (t0 < AVA.dur && A.t >= AVA.dur)) {
            while (A.ti < A.trees.length && A.trees[A.ti][0] <= f + 0.01) { const sp = A.trees[A.ti++][1]; if (!sp.cut) cutTree(sp); }
            // Gäste unter der Front (viermal je Sekunde)
            if ((A.gt -= dt) <= 0) { A.gt = 0.25; for (const g of guestPool) {
                if (A.buried >= 3) break; if (g.state !== 'piste' || g.hurt || !g.mesh || !g.mesh.visible) continue;
                const gg = worldToGrid(g.mesh.position.x, g.mesh.position.z); if (Math.hypot(gg.gx - q.gx, gg.gy - q.gy) < AVA.width * 1.15) { startFall(g, gg); const k = injured.indexOf(g); if (k >= 0) injured.splice(k, 1); g.buried = true; A.under.push(g); A.buried++; }
            } }
            // der Spieler: wer in der Bahn ist, wird erfasst – oder fährt ihr davon
            if (skiRun && skiRun.active()) {
                const w = skiRun.where(), pg = worldToGrid(w.x, w.z), d = Math.hypot(pg.gx - q.gx, pg.gy - q.gy), dir = A.fx.pathAt(f);
                const ahead = (pg.gx - q.gx) * dir.tx + (pg.gy - q.gy) * dir.ty, side = Math.abs(-(pg.gx - q.gx) * dir.ty + (pg.gy - q.gy) * dir.tx);
                if (side < AVA.width && ahead > 1 && ahead < 26) A.near = true;
                if (!A.caught && side < AVA.width * 0.95 && ahead < 1.2 && ahead > -5 && f > 0.03) { if (skiRun.swept(dir.tx, dir.ty, 9 + 5 * (1 - f))) A.caught = true; }
                if (d < 45) skiRun.shake(0.5 * (1 - d / 45));
            }
        }
        if (t0 < AVA.dur && A.t >= AVA.dur && A.near && !A.caught && skiRun.active()) { skiRun.addScore(500); skiRun.say('Der Lawine davongefahren! +500', 4); }
        if (!A.hit && A.t >= AVA.dur * 0.97) {
            A.hit = true; avalancheDamage(A); startSearch(A);
            const r = A.result, parts = [];
            if (r.beds) parts.push(r.beds === 1 ? 'eine Piste ist verschüttet' : `${r.beds} Pisten sind verschüttet`);
            if (r.lift) parts.push(`die ${r.lift} steht`);
            if (r.buried) parts.push(r.buried === 1 ? 'ein Gast ist verschüttet' : `${r.buried} Gäste sind verschüttet`);
            evSay('warn', parts.length ? `Die Lawine ist durch: ${parts.join(', ')}. ${r.buried ? 'Die Bergrettung rückt mit Suchhunden aus – wer Ski anhat, kann mitsuchen!' : 'Raupen raus und räumen!'}` : 'Die Lawine ist durch – zum Glück ohne Schaden an Pisten und Bahnen.', r.buried ? 'rescue' : 'piste');
        }
    }
    // Luftverkehr: Werbeflugzeug (solange eine Kampagne läuft) und Gäste am Gleitschirm
    const airTraffic = createAirTraffic({ scene, half, heightAt: (x, z) => surfaceAt(x, z), topY: () => yAtSmooth(RSX, RSY), makeTourHeli: () => makeTourHeli() });
    let playerTour = false;            // der Spieler fliegt gerade selbst einen Rundflug
    const airState = { adText: '', launches: [], land: { x: 0, z: 0 }, day: true, guests: 0, storm: false, onLanded: null };
    const heliSki = createHeliSki({ scene, heightAt: (x, z) => surfaceAt(x, z), makeSkier: (i) => makeSkier(i) });
    const heliState = {};
    /** Absetzpunkt: hoch oben, abseits der Pisten, nicht zu steil und nicht zu flach, kein Wasser, kein Gebäude */
    const heliDrop = () => {
        const v = villages.find(q => q.main) || villages[0];
        const lo = v ? yAtSmooth(v.gx, v.gy) : 0, hi = yAtSmooth(RSX, RSY);
        let best = null;
        for (let i = 0; i < 60; i++) {
            const gx = IN0 + 10 + Math.random() * (IN1 - IN0 - 20), gy = IN0 + 10 + Math.random() * (IN1 - IN0 - 20);
            const y = yAtSmooth(gx, gy);
            if (y < lo + (hi - lo) * 0.5) continue;
            const ix = Math.round(gx), iy = Math.round(gy);
            if (world.landcover[iy * gridSize + ix] === 2 || occAt(ix, iy) === OCC_BUILD || pisteRouteAt(gx, gy)) continue;
            const sl = Math.hypot(yAtSmooth(gx + 2, gy) - yAtSmooth(gx - 2, gy), yAtSmooth(gx, gy + 2) - yAtSmooth(gx, gy - 2)) / (4 * tile);
            if (sl < 0.16 || sl > 0.8) continue;
            if (solidHit && solidHit((gx * tile) - half, (gy * tile) - half, 2.5)) continue;
            if (!best || y > best.y) best = { gx, gy, y };
            if (best && i > 24) break;
        }
        return best ? { x: best.gx * tile - half, z: best.gy * tile - half } : null;
    };
    // ===== FACKELABFAHRT UND FEUERWERK =====
    // Jede zweite Nacht fahren die Skilehrer mit Fackeln die schönste Piste hinunter (nur mit Bahn, Gästen und ohne Sturm);
    // nach einem Wettkampf oder einem geschafften Gebiet gibt es bei der nächsten Dunkelheit ein Feuerwerk über dem Ort.
    const showSound = createFireworkSound(), _shV = new THREE.Vector3(), _shR = new THREE.Vector3();
    // ===== LAWINENSUCHE (AvaSearch3D.js): Bergretter und Suchhunde holen die Verschütteten aus dem Kegel =====
    // Mit Sanitätsstation oder Klinik kommen drei Retter mit zwei Hunden von dort, sonst die Bergwacht aus dem Ort (ein Hund, später).
    const avaSearch = createAvaSearch({
        scene, half, groundAt: (x, z) => surfaceAt(x, z), makeSled: () => dressRider(makeRescueSled(false)),
        drive: (v, dt, sp) => (searchDrive ? searchDrive(v, dt, sp) : false), settle: (m, dx, dz) => settleCat(m, { dx, dy: dz }, 0.55, 0.3),
        free: (x, z) => { const ix = Math.round(x + half), iy = Math.round(z + half); return ix > 4 && iy > 4 && ix < gridSize - 5 && iy < gridSize - 5 && world.landcover[iy * gridSize + ix] !== 2 && world.landcover[iy * gridSize + ix] !== 3 && occAt(ix, iy) !== OCC_BUILD && !solidHit(x, z, 1.4); },
        bark: (x, y, z) => showSound.bark(camera.position.distanceTo(_shV.set(x, y, z)), 0.9 + Math.random() * 0.12),
        onNews: (kind, v, dog) => {
            const left = avaSearch.buried().length;
            if (kind === 'out') {
                if (v.g) unbury(v.g, v); if (avalanche) avalanche.saved = (avalanche.saved || 0) + (v.by === 'late' ? 0 : 1);
                if (v.by === 'late') return;
                sim.satisfaction = Math.min(100, sim.satisfaction + 1.5); if (v.by === 'player') sim.aRescue = (sim.aRescue || 0) + 1;
                evSay('good', `${v.by === 'player' ? 'Du hast jemanden herausgeholt' : 'Ausgegraben'}: durchgefroren, aber ansprechbar! ${left ? `Noch ${left === 1 ? 'eine Person' : `${left} Leute`} unter dem Schnee, weitersuchen.` : 'Damit sind alle gefunden – die Raupen dürfen räumen.'}`, 'rescue');
            } else if (kind === 'scent') evSay('warn', `${dog} schlägt an! Da liegt jemand unter dem Schnee, die Retter graben.`, 'rescue');
            else if (kind === 'done') { const w = guestPool.filter(g => g.selfT > 0 && g.state === 'down' && !g.carried && !rescues.some(r => r.g === g)); w.forEach(takeAlong); return w.length > 0; }
            else if (kind === 'clear') evSay('good', `${dog} hat den ganzen Kegel abgesucht: niemand verschüttet. Entwarnung!`, 'rescue');
        }
    });
    /** Der Suchtrupp versorgt den Gast selbst (keine Station in Reichweite). */
    function takeAlong(g) { const k = injured.indexOf(g); if (k >= 0) injured.splice(k, 1); finishRescue(g); }
    /** Verschütteter Gast kommt frei: ab jetzt holt ihn die normale Bergrettung (ohne Station nimmt ihn der Trupp mit). */
    function unbury(g, v) {
        g.buried = false; if (g.state !== 'down') return;
        if (v) { g.downAt = { gx: v.x + half, gy: v.z + half }; g.mesh.position.set(v.x, surfaceAt(v.x, v.z) + 0.12, v.z); }
        g.hurtT = 0; if (hasAnyBuilding(['medical', 'hospital'])) { if (!injured.includes(g)) injured.push(g); g.selfT = 60; } else g.selfT = 9;      // spätestens dann ist er versorgt
    }
    function startSearch(A) {
        const vics = [];
        A.under.forEach((g, i) => {
            if (!g.buried || g.state !== 'down') return;
            let q = null; for (let k = 0; k < 12; k++) { q = A.fx.spot(0.52 + Math.random() * 0.38, Math.random() * 1.3 - 0.65); if (!vics.some(w => Math.hypot(w.x + half - q.gx, w.z + half - q.gy) < 4)) break; }
            g.downAt = { gx: q.gx, gy: q.gy }; vics.push({ x: q.gx - half, z: q.gy - half, g, i });
        });
        const end = A.pts[A.pts.length - 1], st = [...allBuildingPos('medical'), ...allBuildingPos('hospital')].sort((a, b) => Math.hypot(a.gx - end.gx, a.gy - end.gy) - Math.hypot(b.gx - end.gx, b.gy - end.gy))[0];
        const v0 = villages.find(q => q.main) || villages[0], from = st ? { gx: st.gx, gy: st.gy + SLED_PARK_OFF } : v0 || end;
        avaSearch.start({ pts: A.pts.map(q => ({ x: q.gx - half, z: q.gy - half })), wide: A.fx.wide, topAt: (x, z) => A.fx.topAt(x + half, z + half), dig: (x, z, r, k) => A.fx.clear(x + half, z + half, r, k),
            victims: vics, from: { x: from.gx - half, z: from.gy - half }, dogs: vics.length && st ? 2 : 1, men: vics.length ? (st ? 3 : 2) : 1, delay: st ? 2 : 7 });
    }
    const nightShow = createNightShow({ scene, groundAt: (x, z) => skiSurfaceAt(x, z), makeBearer: () => makeSkiInstructor(5),
        onShell: (s) => {
            _shV.set(s.x, s.y, s.z); const dist = _shV.distanceTo(camera.position); _shV.sub(camera.position).normalize();
            showSound.shell({ ...s, dist, pan: _shV.dot(_shR.setFromMatrixColumn(camera.matrixWorld, 0)), whistle: Math.random() < 0.45 });
        } });
    const show = { night: false, wait: 0, rest: false, party: false };
    /** Piste für die Fackelabfahrt: lang, und sie endet möglichst nah am Ort. */
    const torchPiste = () => {
        const v = villages.find(q => q.main) || villages[0];
        let best = null, bs = 0;
        for (const r of guestRoutes) {
            if (r.kind !== 'piste' || r.rodel || !r.path || r.path.length < 2) continue;
            const len = routeTiles(r), a = r.path[0], e = r.path[r.path.length - 1];
            if (len < 35 || yAtSmooth(a.gx, a.gy) - yAtSmooth(e.gx, e.gy) < 5) continue;
            const sc = Math.min(len, 260) - (v ? Math.hypot(e.gx - v.gx, e.gy - v.gy) * 0.6 : 0) + 400;
            if (sc > bs) { bs = sc; best = r; }
        }
        return best;
    };
    const startTorches = () => {
        const r = torchPiste(); if (!r) return false;
        const ok = nightShow.torches(r.path.map(q => ({ x: q.gx * tile - half, z: q.gy * tile - half })), { wide: Math.min(1.7, (r.snowW || 2.5) * 0.5),
            onEnd: () => { sim.satisfaction = Math.min(100, sim.satisfaction + 3); sim.reput = Math.min(1, (sim.reput || 0) + 0.01); } });
        const m = r.path[Math.floor(r.path.length * 0.6)], w = worldPosSmooth(m.gx, m.gy);
        if (ok && onRadio && !ev) { onRadio({ id: 'torch', tone: 'good', who: 'piste', text: 'Fackelabfahrt! Unsere Skilehrer kommen gerade mit Licht den Hang herunter, unten wartet das Feuerwerk. Tipp hier drauf und schau zu.', secs: 26, cine: 'torch', at: { x: w.x, z: w.z } }); radio.wait = Math.max(radio.wait, 28); }
        return ok;
    };
    const partyFireworks = () => { const v = villages.find(q => q.main) || villages[0]; if (!v) return; const w = worldPosSmooth(v.gx, v.gy); nightShow.fireworks(w.x, w.z, 26, 1.15);
        if (onRadio && !ev) { onRadio({ id: 'party', tone: 'good', who: 'boss', text: 'Heute wird gefeiert! Über dem Ort steigt gerade das Feuerwerk. Tipp hier drauf und schau zu.', secs: 20, cine: 'party', at: { x: w.x, z: w.z } }); radio.wait = Math.max(radio.wait, 28); } };
    function updateShow(dt) {
        if (replaying) return;
        if (dayNow > 0.5) show.night = false;
        else if (!show.night) {
            if (dayNow < 0.3) showSound.warm();
            show.wait -= dt;
            // erste Nachthälfte; passt es gerade nicht (Ereignis, Sturm, zu wenig Gäste), wird jede Sekunde neu gefragt
            if (dayNow < 0.06 && show.wait <= 0 && (clock.getElapsedTime() / CYCLE) % 1 < 0.54) {
                show.wait = 1;
                if (show.party) { show.party = false; show.night = true; partyFireworks(); }
                else if (show.rest) { show.rest = false; show.night = true; }          // nur jede zweite Nacht
                else if (!ev && weather.snowfall < STORM && sim.active >= 15 && guestRoutes.some(r => r.kind === 'lift') && startTorches()) { show.night = true; show.rest = true; }
            }
        }
        nightShow.update(dt, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)), 1 - dayNow);
    }
    function updateAir(t, dt) {
        if (replaying) return;
        heliState.bases = placedBuildings.filter(b => b.type === 'heliski').map(b => ({ x: b.rec.x, z: b.rec.z, y: b.mesh.position.y + (b.mesh.userData.padY || 0.3), yaw: b.mesh.rotation.y }));
        if (heliState.bases.length || heliSki.state().riders) {
            heliState.day = dayNow > 0.45; heliState.guests = sim.active; heliState.storm = weather.snowfall > STORM;
            heliState.pickDrop = heliDrop;
            heliState.blocked = (x, z) => { const ix = Math.round((x + half) / tile), iy = Math.round((z + half) / tile); return ix < 4 || iy < 4 || ix > gridSize - 5 || iy > gridSize - 5 || world.landcover[iy * gridSize + ix] === 2 || occAt(ix, iy) === OCC_BUILD; };
            heliState.onPiste = (x, z) => !!pisteRouteAt((x + half) / tile, (z + half) / tile);
            heliState.onFlight = () => { const fee = 4 * 320; money += fee; sim.revenue += fee; sim.dayRevenue += fee; sim.satisfaction = Math.min(100, sim.satisfaction + 0.5); if (onMoney) onMoney(money); };
            heliSki.update(t, dt, heliState);
        }
        const v = villages.find(q => q.main) || villages[0];
        airState.adText = eco.ad && eco.ad.daysLeft > 0 ? `SKI ${(v && v.name) || 'ALPIN'} – JETZT!`.toUpperCase() : rivalGame.plane();
        airState.adRival = !(eco.ad && eco.ad.daysLeft > 0);
        airState.launches = placedBuildings.filter(b => b.type === 'paraglide').map(b => ({ x: b.rec.x, z: b.rec.z }));
        if (v) { const wp = worldPosSmooth(v.gx, v.gy); airState.land.x = wp.x; airState.land.z = wp.z; }
        airState.day = dayNow > 0.45; airState.guests = sim.active; airState.storm = weather.snowfall > STORM;
        airState.onLanded = () => { money += 45; sim.revenue += 45; sim.dayRevenue += 45; if (onMoney) onMoney(money); };
        airState.heliports = placedBuildings.filter(b => b.type === 'heliport').map(b => ({ x: b.rec.x, z: b.rec.z, y: b.mesh.position.y + (b.mesh.userData.padY || 0.3), yaw: b.mesh.rotation.y }));
        { const sp = worldPosSmooth(RSX, RSY); airState.summit = { x: sp.x, z: sp.z }; }
        airState.tourPaused = playerTour;
        airState.onTour = () => { const fee = 4 * 140; money += fee; sim.revenue += fee; sim.dayRevenue += fee; sim.satisfaction = Math.min(100, sim.satisfaction + 0.4); if (onMoney) onMoney(money); };
        airTraffic.update(t, dt, airState);
    }
    /** Wo spielt das Thema eines Funkspruchs? Weltpunkt für den Sprung der Kamera – oder null, wenn es keinen Ort hat. */
    function radioSpot(id) {
        const P = (v) => (v ? { x: v.x, z: v.z } : null);
        const G = (gx, gy) => P(worldPosSmooth(gx, gy));
        const lifts = guestRoutes.filter(r => r.kind === 'lift');
        const bld = (types) => { const b = placedBuildings.find(q => types.includes(q.type)); return b ? { x: b.rec.x, z: b.rec.z } : null; };
        const town = () => { const v = villages.find(q => q.main) || villages[0]; return v ? G(v.gx, v.gy) : null; };
        if (id === 'queue') { let m = null; for (const r of lifts) if (!m || (r.queue || []).length > (m.queue || []).length) m = r; return m ? G(m.bottom.gx, m.bottom.gy) : null; }
        if (id === 'hurtWait' || id === 'hurtMany') { const g = injured.slice().sort((a, b) => (b.hurtT || 0) - (a.hurtT || 0))[0]; return g && g.mesh ? P(g.mesh.position) : null; }
        if (id === 'groom') {
            let worst = null, wv = 2;
            for (const bed of pisteBeds) { if (!bed.groom || bed.noWear || !bed.grid) continue; let sum = 0; for (let k = 0; k < bed.groom.length; k++) sum += bed.groom[k]; const m = sum / Math.max(1, bed.groom.length); if (m < wv) { wv = m; worst = bed; } }
            if (!worst) return null;
            const k = (worst.grid.length >> 2) * 2; return G(worst.grid[k], worst.grid[k + 1]);
        }
        if (id === 'parking') { let full = null, fr = -1; for (const l of parkingLots) { if (!l.spots?.length) continue; const r = (l.taken ? l.taken.size : 0) / l.spots.length; if (r > fr) { fr = r; full = l; } } return full ? G(full.gx, full.gy) : null; }
        if (id === 'piste') return lifts[0] ? G(lifts[0].top.gx, lifts[0].top.gy) : null;
        if (id === 'lift') return bld(['ticket']) || town();
        if (id === 'demo' || id === 'price' || id === 'cheap') return bld(['ticket', 'ticket_l']) || town();
        if (id === 'ticket' || id === 'toilet' || id === 'beds') return town();
        if (id === 'medic') return bld(['medical', 'hospital']);
        if (id === 'gastro2') return bld(['huette', 'restaurant', 'bergrest', 'imbiss', 'apres', 'panorama', 'sterne']);
        if (id === 'race') return bld(['racecourse', 'race_sl', 'race_gs', 'race_dh']);
        if (id === 'avalanche' && avalanche) { const q = avalanche.pts[avalanche.pts.length >> 1]; return G(q.gx, q.gy); }
        if (id === 'mood') { const g = guestPool.find(q => q.gripe && q.mesh && q.mesh.visible); return g ? P(g.mesh.position) : null; }
        return null;
    }
    function radioTick(dt) {
        radio.t += dt; radio.wait -= dt;
        if (!onRadio || replaying || radio.wait > 0) return;
        const lifts = guestRoutes.filter(r => r.kind === 'lift'), pistes = guestRoutes.filter(r => r.kind === 'piste');
        const guests = sim.active + sim.carActive, hurt = injured.length;
        const longWait = injured.some(g => (g.hurtT || 0) > 22);
        const queueL = lifts.reduce((m, r) => (!m || (r.queue || []).length > (m.queue || []).length) ? r : m, null);
        const queue = queueL ? (queueL.queue || []).length : 0;
        const fullLots = parkingLots.length > 0 && (sim.parkingRejects || 0) > 0 && (sim._tNow || 0) - (sim.parkingRejectT || 0) < 40
            && parkingLots.every(l => l.taken && l.taken.size >= l.spots.length);   // belegt = jeder Stellplatz hat ein Auto (occ zählt Autos, cap Gäste)
        const cats = catCapacity(), medic = built.medical + built.hospital;
        const msgs = [
            ['ticket',  built.ticket === 0, 'warn', 'Chef, ohne Kasse kauft niemand einen Skipass. Stell eine an den Ortsrand.'],
            ['lift',    built.ticket > 0 && lifts.length === 0, 'warn', 'Die Kasse steht – jetzt fehlt eine Bahn den Hang hinauf.'],
            ['piste',   lifts.length > 0 && pistes.length === 0, 'warn', 'Die Leute kommen hoch, aber nicht runter: wir brauchen eine Piste von der Bergstation ins Tal.'],
            ['demo',    (sim.protesters || 0) >= PROTEST.min, 'warn', `Chef, vor der Kasse wird demonstriert! ${sim.protesters} Leute mit Schildern gegen den Skipass für ${skiPassPrice()} €. Angemessen wären rund ${fairPass()} € – runter mit dem Preis, sonst leidet unser Ruf.`],
            ['price',   (sim.passRefuseT || -99) > (sim._tNow || 0) - 40 && (sim.protesters || 0) < PROTEST.min, 'warn', `Die Leute drehen an der Kasse um: ${skiPassPrice()} € für den Skipass sind ihnen zu viel. Für unser Angebot wären rund ${fairPass()} € angemessen.`],
            ['cheap',   passRatio() < 0.7 && guests > 30, 'tip', `Wir verschenken Geld: der Skipass kostet ${skiPassPrice()} €, die Gäste würden für unser Angebot gut ${fairPass()} € zahlen.`],
            ['money',   money < 0, 'warn', 'Die Kasse ist im Minus. Erst Einnahmen abwarten, bevor wir weiterbauen.'],
            ['hurtWait', longWait, 'warn', medic ? 'Ein Verletzter wartet schon viel zu lange! Schnapp dir Skidoo oder Heli und hol ihn.' : 'Ein Verletzter liegt auf der Piste und niemand kommt – wir brauchen dringend eine Sanitätsstation.'],
            ['hurtMany', hurt >= 3, 'warn', medic ? `${hurt} Verletzte warten auf Hilfe. Eine zweite Station oder die Klinik mit Heli würde helfen.` : `${hurt} Verletzte und keine Bergrettung. Bau eine Sanitätsstation!`],
            ['medic',   medic === 0 && guests > 45, 'tip', 'Bei so viel Betrieb passiert bald etwas. Eine Sanitätsstation wäre jetzt klug.'],
            ['groom',   sim.groom < (cats ? 32 : 42) && pistes.length > 0, 'warn', cats ? `Pistenzustand nur noch ${Math.round(sim.groom)} %, die Raupen kommen nicht nach. Noch eine Garage – oder fahr selbst eine Runde.` : 'Die Pisten sind zerfahren und wir haben keine Pistenraupe. Bau eine Garage.'],
            ['queue',   queue >= 14, 'warn', `An der Talstation der ${(queueL && queueL.name) || 'Bahn'} stehen ${queue} Leute an. Eine zweite Bahn oder eine größere entlastet.`],
            ['toilet',  built.toilet === 0 && guests > 35, 'warn', 'Die Gäste suchen verzweifelt ein WC. Toiletten kosten wenig und heben die Laune.'],
            ['gastro',  totalGastro() === 0 && guests > 25, 'warn', 'Hunger am Berg! Keine einzige Hütte – ein Imbiss oder eine Hütte bringt Geld und gute Laune.'],
            ['gastro2', totalGastro() > 0 && guests > 70 * totalGastro(), 'tip', 'Die Hütten sind überlaufen. Eine weitere Einkehr lohnt sich.'],
            ['beds',    totalBeds() === 0 && guests > 80, 'tip', 'Alle fahren abends wieder heim. Mit einer Pension oder einem Hotel bleiben sie über Nacht.'],
            ['parking', fullLots, 'tip', 'Die Parkplätze sind voll, Autos drehen wieder um. Mehr Stellplätze oder eine Bushaltestelle.'],
            ['mood',    sim.satisfaction < 48 && guests > 20, 'warn', 'Die Stimmung kippt. Schau nach Wartezeiten, Pistenzustand und Einkehr.'],
            ['powder',  (weather.powder || 0) > 0.85 && pistes.length > 0, 'good', 'Es hat kräftig geschneit – abseits der Pisten liegt jetzt richtig Tiefschnee. Wer fährt die erste Spur?'],
            ['fine',    guests > 30 && sim.satisfaction > 82 && sim.groom > 75, 'good', 'Läuft rund hier oben: volle Pisten, gute Laune. Weiter so!']
        ];
        // wer spricht: die Bergrettung über Verletzte, der Pistenchef über die Pisten, sonst die Betriebsleitung
        const WHO = { hurtWait: 'rescue', hurtMany: 'rescue', medic: 'rescue', groom: 'piste', powder: 'piste' };
        if (ev) { radio.wait = 6; return; }                        // während eines Ereignisses spricht nur das Ereignis
        for (const [id, cond, tone, text] of msgs) {
            if (!cond || radio.t - (radio.last[id] ?? -1e9) < (tone !== 'warn' || id === 'groom' ? 420 : 170)) continue;      // der Pistenzustand schwankt ständig – nicht dauernd darüber funken
            radio.last[id] = radio.t; radio.wait = 28;
            onRadio({ id, tone, text, who: WHO[id] || 'boss', at: radioSpot(id) });
            return;
        }
        radio.wait = 6;
    }
    // ===== EREIGNISSE =====
    // Alle paar Minuten passiert etwas im Gebiet: ein Ansturm, ein Schneesturm, ein Massensturz, Besuch von der
    // Presse. Jedes Ereignis hat eine Frist und ein Ziel; wer es schafft, bekommt eine Prämie. Der Funk kündigt
    // es an und meldet den Ausgang, das HUD zeigt Ziel und Restzeit.
    let ev = null, evWait = 140, crashed = [];
    const evSay = (tone, text, who = 'boss', venue = '') => { const vb = venue && placedBuildings.find(b => b.type === venue); if (onRadio) onRadio({ id: 'event', tone, text, who, at: vb ? { x: vb.rec.x, z: vb.rec.z } : radioSpot(avalanche ? 'avalanche' : ev && ev.def === EVENTS.accident ? 'hurtWait' : ev && ev.def === EVENTS.race ? 'race' : ev && ev.def === EVENTS.storm ? 'groom' : '') }); radio.wait = 25; };
    const evPay = (sum) => { money += sum; sim.revenue += sum; sim.dayRevenue += sum; if (onMoney) onMoney(money); };
    const EVENTS = {
        rush: {
            name: 'Ferienansturm', secs: 90, goal: 'Zufriedenheit am Ende mindestens 68 %',
            start() { eventBoost = 1.6; evSay('warn', 'Ferienbeginn! Gleich rollt die halbe Stadt an. Halt die Leute bei Laune – wenn die Stimmung hält, zahlt sich das aus.'); },
            end() { eventBoost = 1; const ok = sim.satisfaction >= 68, sum = 4000 + Math.round(sim.active * 40);
                if (ok) evPay(sum);
                evSay(ok ? 'good' : 'tip', ok ? `Ansturm gemeistert, alle zufrieden. Das bringt ${sum.toLocaleString('de-DE')} € extra.` : 'Der Ansturm ist durch – aber viele waren genervt. Beim nächsten Mal mehr Lifte und Einkehr.'); }
        },
        storm: {
            name: 'Schneesturm', secs: 80, goal: 'Pistenzustand am Ende mindestens 60 %',
            start() { weather.targetFall = 1; weather.timer = 95; evSay('warn', 'Sturmwarnung! Es schneit waagerecht. Die Pisten wehen zu – halt sie in Schuss, notfalls mit der Raupe selbst.', 'piste'); },
            tick(dt) { for (const bed of pisteBeds) if (bed.groom && !bed.noWear) for (let k = 0; k < bed.groom.length; k++) bed.groom[k] = Math.max(0, bed.groom[k] - dt * 0.006);
                if (wind.gust <= 0 && wind.gustT > 7) wind.gustT = 7; },
            end() { const ok = sim.groom >= 60;
                if (ok) evPay(6000);
                evSay(ok ? 'good' : 'tip', ok ? 'Sturm überstanden und die Pisten stehen da wie geleckt. 6.000 € Prämie vom Tourismusverband – und draußen liegt jetzt Tiefschnee.' : 'Der Sturm ist vorbei, die Pisten sehen wüst aus. Immerhin: abseits liegt jetzt Tiefschnee.', 'piste'); }
        },
        accident: {
            name: 'Massensturz', secs: 160, goal: 'Alle Verletzten versorgen, bevor die Zeit abläuft',
            // nur mit Bergrettung (sonst käme niemand), und es zählen nur die Leute aus diesem Sturz – wer daneben stolpert, gehört nicht dazu
            ok() { return built.medical + built.hospital > 0 && guestPool.filter(g => g.state === 'piste' && !g.hurt && g.mesh && g.mesh.visible).length >= 3; },
            start() { const list = guestPool.filter(g => g.state === 'piste' && !g.hurt && g.mesh && g.mesh.visible).slice(0, 3);
                for (const g of list) startFall(g, worldToGrid(g.mesh.position.x, g.mesh.position.z));
                crashed = list;
                evSay('warn', `Massensturz auf der Piste, ${list.length} Verletzte! Alles, was Kufen und Rotoren hat, raus – du kannst selbst mitfahren.`, 'rescue'); },
            tick() { crashed = crashed.filter(g => g.hurt); const n = crashed.length;
                ev.goal = n > 1 ? `Noch ${n} Verletzte bergen, bevor die Zeit abläuft` : 'Noch ein Verletzter, bevor die Zeit abläuft';
                if (!n) ev.left = 0; },
            end() { const ok = !crashed.some(g => g.hurt);
                if (ok) evPay(5000);
                evSay(ok ? 'good' : 'warn', ok ? 'Alle versorgt, niemand ernsthaft verletzt. Saubere Arbeit – 5.000 € von der Versicherung.' : 'Die Zeit ist um und es liegen noch Leute draußen. Das spricht sich herum.', 'rescue');
                if (!ok) sim.satisfaction = Math.max(10, sim.satisfaction - 6); }
        },
        avalanche: {
            name: 'Lawine', secs: 215, goal: 'Verschüttete finden, Lawinenkegel auf den Pisten räumen, alle Bahnen laufen',
            ok() { avaPlan = planAvalanche(); return !!avaPlan; },
            start() { avaPlan = avaPlan || planAvalanche(); if (!avaPlan) { ev.left = 0; return; } startAvalanche(avaPlan); avaPlan = null; evSay('warn', 'Wumm – da reißt ein Schneebrett an! Lawine oberhalb der Piste, sofort raus aus dem Hang!', 'piste'); },
            tick() { const n = avaSearch.buried().length; if (avalanche && avalanche.hit) ev.goal = n ? `Noch ${n} ${n === 1 ? 'Verschütteter' : 'Verschüttete'}: die Suche läuft – auf Ski kannst du mithelfen` : 'Lawinenkegel auf den Pisten räumen, alle Bahnen laufen';
                if (avalanche && avalanche.hit && avalanche.t > AVA.dur + 6 && !n && pisteDebrisLeft() === 0 && !breakdown) ev.left = Math.min(ev.left, 0.5); },
            end() { const miss = avaSearch.buried().length, ok = !miss && pisteDebrisLeft() === 0 && !breakdown, sv = (avalanche && avalanche.saved) || 0, sum = 7000 + sv * 1500;
                clearAvalanche();
                if (ok) evPay(sum); if (miss) { sim.satisfaction = Math.max(10, sim.satisfaction - 5); evSay('warn', 'Der Einsatz dauerte zu lange. Die Bergrettung hat am Ende alle gefunden, aber das spricht sich herum. Eine Sanitätsstation in der Nähe bringt mehr Hunde und spart Zeit.', 'rescue'); return; }
                evSay(ok ? 'good' : 'tip', ok ? `${sv ? (sv === 1 ? 'Verschütteter gerettet' : `Alle ${sv} Verschütteten gerettet`) + ', Kegel geräumt' : 'Lawinenkegel geräumt'}, alles läuft wieder. Die Gemeinde zahlt ${sum.toLocaleString('de-DE')} € für den schnellen Einsatz.` : 'Der Lawinenkegel ist weg, aber Pisten oder Bahn sind noch nicht wieder in Schuss. Mehr Raupen und eine Werkstatt hätten geholfen.', 'piste'); }
        },
        race: {
            name: 'Vereinsrennen', secs: 150, goal: 'Selbst auf der Rennstrecke eine Medaillenzeit fahren',
            ok() { return built.racecourse + built.race_sl + built.race_gs + built.race_dh > 0; },
            start() { eventBoost = 1.25; evSay('tip', 'Heute ist Vereinsrennen auf unserer Strecke! Zuschauer kommen – und wenn du selbst eine Medaille holst, legt der Skiclub ordentlich was drauf.'); },
            tick() { if (ev.rank >= 3) ev.left = Math.min(ev.left, 0.5); },
            end() { eventBoost = 1; const rk = ev0rank; const sum = [1500, 3000, 5000, 8000][rk] || 1500;
                evPay(sum);
                evSay(rk ? 'good' : 'tip', rk ? `${['', 'Bronze', 'Silber', 'Gold'][rk]} beim Vereinsrennen – das Publikum tobt! ${sum.toLocaleString('de-DE')} € für die Kasse.` : `Das Rennen ist gelaufen, die Zuschauer haben ${sum.toLocaleString('de-DE')} € dagelassen. Nächstes Mal fährst du selbst mit, dann gibt es mehr.`); }
        },
        press: {
            name: 'Presse im Gebiet', secs: 80, goal: 'Zufriedenheit am Ende mindestens 78 %',
            start() { evSay('tip', 'Ein Reiseblatt testet heute unser Gebiet. Wenn die Stimmung stimmt, gibt das Werbung, die kein Geld kaufen kann.'); },
            end() { const ok = sim.satisfaction >= 78;
                if (ok) { evPay(5000); sim.reput = Math.min(1, (sim.reput || 0) + 0.06); }
                evSay(ok ? 'good' : 'tip', ok ? 'Fünf Sterne im Reiseblatt! Das hebt unseren Ruf – und 5.000 € Werbewert obendrauf.' : 'Der Bericht ist lauwarm ausgefallen. Mehr Einkehr, kürzere Schlangen, dann klappt es beim nächsten Mal.'); }
        }
    };
    // ===== WETTKÄMPFE =====
    // Der Skiverband vergibt Wettkämpfe zu einem festen Tag (ein Spieltag = 30 s). Bis dahin muss die Infrastruktur
    // stehen: die Anlage der Disziplin, genug Betten, ordentliche Pisten. Steht alles, läuft der Wettkampf als
    // Ereignis (Zuschauer, Preisgeld, Ruf); fehlt etwas, wird abgesagt und der Ruf leidet. Mit jedem ausgerichteten
    // Wettkampf steigt die Klasse. Der Stand steckt in `sim` (dayNo, compN, compDay, compWon) und damit im Spielstand.
    // Disziplinen und Klassen: constants/competitions.js. Jedes Gebiet beginnt zwei Klassen unter seiner höchsten (`compCapFor`).
    const compTierNow = () => Math.min(compCap(), Math.max(0, compCap() - 2) + (sim.compWon || 0));
    const compCap = () => compCapFor(compLvl());
    /** Zuschauerplätze der größten Strecke dieser Art (Tribünen-Ausbau `STANDS`). */
    const compSeats = (type) => { let n = 0; for (const b of placedBuildings) if (b.type === type) n = Math.max(n, STANDS[b.mesh.userData.stand | 0].seats); return n; };
    const courseAt = (wx, wz) => { const q = skiRunAt(wx, wz); return q && q.course ? placedBuildings.find(b => b.mesh === q.rn.mesh) || null : null; };
    /** Wald roden, wo die Tribünen stehen (Streifen längs der Strecke, je Seite). */
    function standClear(b) {
        let rn = null;
        for (const rt of guestRoutes) if (rt.runs) for (const r of rt.runs) if (r.mesh === b.mesh) rn = r;
        const cs = COURSES[b.type], st = STANDS[b.mesh.userData.stand | 0];
        if (!rn || !cs) return;
        const z1 = rn.hl - COURSE_FIN + 1, z0 = z1 - st.len - 3, bA = rn.bendA || (() => 0);
        for (const sd of st.both ? [-1, 1] : [1]) for (let off = cs.w + 2; off < cs.w + st.rows * 0.85 + 5; off += 4) {
            const pts = [];
            for (let z = z0; z <= z1 + 0.1; z += 4) { const ac = sd * off + bA(z); pts.push({ gx: rn.gx + rn.dx * z - rn.dy * ac, gy: rn.gy + rn.dy * z + rn.dx * ac }); }
            clearForestAlongPath(pts);
        }
    }
    // ===== SCHANZE AUSBAUEN =====
    // Die gebaute Schanze ist die kleinste; sie wächst in zwei Stufen (das ganze Bauwerk maßstäblich, `hillK`).
    // Dafür muss rundherum Platz sein: keine Gebäude, kein Wasser, keine Piste im neuen Umkreis. Werkzeug wie die
    // Tribünen (Schanze anklicken, bestätigen); Spielstand-Aktion `ju`. Große Wettkämpfe verlangen die größere Schanze.
    const JUMP_STAGES = [
        { k: 1,    name: 'Jugendschanze K60',  cost: 0 },
        { k: 1.4,  name: 'Normalschanze K85',  cost: 900000 },
        { k: 1.8,  name: 'Großschanze K110',   cost: 2400000 }
    ];
    const jumpStage = () => { let n = -1; for (const b of placedBuildings) if (b.type === 'skijump') n = Math.max(n, b.mesh.userData.hillLv | 0); return n; };
    const jumpAt = (wx, wz) => placedBuildings.find(b => b.type === 'skijump' && Math.hypot(b.rec.x - wx, b.rec.z - wz) < b.rec.r + 2) || null;
    function jumpUpWhy(b) {
        const S = JUMP_STAGES[(b.mesh.userData.hillLv | 0) + 1];
        if (!S) return 'größer geht es nicht';
        const R = HILL.r * S.k, cx = (b.rec.x + half) / tile, cy = (b.rec.z + half) / tile;
        for (const o of placedBuildings) if (o !== b && o.rec && Math.hypot(o.rec.x - b.rec.x, o.rec.z - b.rec.z) < R + (o.rec.r || 2)) return 'ein Gebäude steht im Weg – die Schanze braucht rundherum Platz';
        for (let a = 0; a < 40; a++) for (const rr of [0.55, 0.8, 1]) {
            const gx = Math.round(cx + Math.cos(a / 40 * 6.283) * R * rr), gy = Math.round(cy + Math.sin(a / 40 * 6.283) * R * rr);
            if (gx < 3 || gy < 3 || gx > gridSize - 4 || gy > gridSize - 4) return 'zu nah am Kartenrand';
            if (isWaterAt(gx, gy)) return 'Wasser im Weg';
            if (pisteRouteAt(gx, gy)) return 'eine Piste liegt im Weg';
            if (occAt(gx, gy) === OCC_BUILD && Math.hypot(gx - cx, gy - cy) > b.rec.r * 1.15 + 1.5) return 'ein Gebäude steht im Weg – die Schanze braucht rundherum Platz';
            if (!landOK(gx, gy)) return LAND_WHY;
        }
        return null;
    }
    function upgradeJump(b, log = true) {
        const lv = (b.mesh.userData.hillLv | 0) + 1, S = JUMP_STAGES[lv];
        if (!S) return false;
        const R = HILL.r * S.k, cx = (b.rec.x + half) / tile, cy = (b.rec.z + half) / tile;
        flattenUnderBuilding(cx, cy, R, b.mesh.position.y - 0.1);
        for (let oy = -R; oy <= R + 0.01; oy += 2.2) { const hw = Math.sqrt(Math.max(0, R * R - oy * oy)); clearForestAlongPath([{ gx: cx - hw, gy: cy + oy }, { gx: cx + hw, gy: cy + oy }]); }
        if (rocks?.userData?.clearAlong) rocks.userData.clearAlong([{ gx: cx - R * 0.5, gy: cy }, { gx: cx + R * 0.5, gy: cy }], R * 0.9);
        b.mesh.scale.setScalar(S.k); clearUnder(b.mesh); b.mesh.userData.hillLv = lv; b.mesh.userData.hillK = S.k; b.rec.r = R; b.radius = R;
        if (log) logAction({ a: 'ju', x: +b.rec.x.toFixed(2), z: +b.rec.z.toFixed(2) });
        compShown = '';
        return true;
    }
    function upgradeStand(b, log = true) {
        const lv = (b.mesh.userData.stand | 0) + 1;
        if (!STANDS[lv] || !b.mesh.userData.setStand) return false;
        b.mesh.userData.setStand(lv);
        standClear(b); clearUnder(b.mesh);
        if (ev && ev.comp && ev.comp.d.need === b.type) b.mesh.userData.setCrowd(true);
        if (log) logAction({ a: 'su', x: +b.rec.x.toFixed(2), z: +b.rec.z.toFixed(2) });
        compShown = '';
        return true;
    }
    const COMP_PATIENCE = 2;         // so oft wird ein Termin ohne Anlage vergeben, danach wartet der Verband, bis eine steht
    const COMP_LEAD = 15, COMP_SECS = 200, COMP_GROOM = 55;
    // Der Spieler tritt selbst an: zählt einmal je Wettkampf (`sim.compJoin`, Zieltyp `comp_join`), die beste Platzierung bleibt
    const COMP_HOW = {
        sl: 'Geh mit „Fahren“ an den Slalomhang und fahr den Lauf vom Starthaus ins Ziel.', gs: 'Geh mit „Fahren“ an die Riesenslalom-Strecke und fahr den Lauf vom Starthaus ins Ziel.',
        dh: 'Geh mit „Fahren“ an die Abfahrtsstrecke und fahr den Lauf vom Starthaus ins Ziel.', bia: 'Geh mit „Fahren“ an den Schießstand und starte dort den Biathlon-Lauf.',
        pipe: 'Geh mit „Fahren“ in die Halfpipe und zeig Tricks – ab 300 Punkten bist du gewertet.', jump: 'Geh mit „Fahren“ an die Schanze und spring.' };
    function compJoin(rank) {
        if (!ev || !ev.comp) return;
        const first = !ev.joined;
        ev.joined = true; ev.rank = Math.max(ev.rank || 0, rank || 0);
        if (first) {
            sim.compJoin = (sim.compJoin || 0) + 1;
            evSay('good', `Du bist ${ev.comp.f.bei} selbst angetreten${rank ? ` – ${['', 'Bronze', 'Silber', 'Gold'][rank]}!` : ' – gewertet!'} Das Publikum feiert den Chef auf der Strecke.`);
            if (onEvent) onEvent({ kind: 'comp', name: ev.def.name, goal: 'Du bist gewertet. Noch ein Versuch? Die beste Platzierung zählt.', left: ev.left });
            emitStats();
        }
    }
    let onComp = null, compShown = '', compSaid = -1;
    const compLvl = () => ((level && level.isSandbox) || !Number.isFinite(level?.index) ? 99 : level.index);
    /** Der anstehende Wettkampf: Disziplin reihum aus dem, was im Level baubar ist; Klasse nach ausgerichteten Wettkämpfen. */
    function compNow() {
        const el = Object.keys(COMP_DISC).filter(k => COMP_DISC[k].min <= compLvl());
        if (!el.length) return null;
        const d = COMP_DISC[el[(sim.compN || 0) % el.length]], ti = compTierNow(), tier = COMP_TIERS[ti];
        const beds = Math.round(totalBeds());
        const needs = [{ label: `${d.what} gebaut`, ok: built[d.need] > 0 }];
        if (tier.beds) needs.push({ label: `${tier.beds} Gästebetten (jetzt ${beds})`, ok: beds >= tier.beds });
        const seats = d.race ? compSeats(d.need) : 0, want = Math.max(300, tier.seats);
        if (d.race && tier.seats) needs.push({ label: `Tribünen für ${tier.seats.toLocaleString('de-DE')} Zuschauer (jetzt ${seats.toLocaleString('de-DE')})`, ok: seats >= tier.seats });
        // Zuschauer: an den Rennstrecken so viele, wie Plätze da sind (bis ein Viertel über dem Soll), sonst Stehplätze
        const crowd = Math.round(d.race ? Math.min(Math.max(seats, 300), want * 1.25) : want * 0.4), gate = crowd * tier.ticket;
        if (d.need === 'skijump') { const want = ti >= 5 ? 2 : ti >= 3 ? 1 : 0; if (want) needs.push({ label: `${JUMP_STAGES[want].name} (Schanze ausbauen)`, ok: jumpStage() >= want }); }
        needs.push({ label: `Pistenzustand mindestens ${COMP_GROOM} % (jetzt ${Math.round(sim.groom)} %)`, ok: sim.groom >= COMP_GROOM });
        return { d, tier, ti, needs, crowd, gate, name: `${tier.name} ${d.name}`, f: compForms(tier, d.name) };
    }
    // Anlagen ohne eigene Strecke (Schießstand, Halfpipe, Schanze) bekommen am Wettkampftag einen Ring aus Zuschauern,
    // Banden, Fahnen und Flutlicht (`makeVenueDressing`) – er steht in der Szene und verschwindet danach wieder.
    const venueKits = [];
    function venueDress(b, text) {
        const R = Math.max(7, (BUILD_DEFS[b.type]?.r || 6) + (b.type === 'halfpipe' ? 6 : 2.5)), wx = b.mesh.position.x, wz = b.mesh.position.z, y0 = b.mesh.position.y;
        const gOf = (x, z) => [(wx + x + half) / tile, (wz + z + half) / tile];
        const kit = makeVenueDressing(R, (x, z) => { const q = gOf(x, z); return yAtSmooth(q[0], q[1]) - y0; },
            (x, z) => { const q = gOf(x, z), gx = Math.round(q[0]), gy = Math.round(q[1]); return gx < 2 || gy < 2 || gx > gridSize - 3 || gy > gridSize - 3 || !!pisteRouteAt(gx, gy) || isWaterAt(gx, gy) || occAt(gx, gy) === OCC_BUILD || !!pipeAt(q[0], q[1]); }, text);
        kit.position.set(wx, y0, wz); scene.add(kit); venueKits.push(kit);
        // Biathlon: das Publikum steht zusätzlich die ganze Strecke entlang – beidseits des Rundkurses, außen an der Strafrunde
        if (b.bia && b.bia.lap) {
            const wOf = (x, z) => [(x + half) / tile, (z + half) / tile];
            const track = makeTrackCrowd([
                { pts: b.bia.lap, sides: [1, -1], dens: 0.6, off: 2.4 },
                { pts: b.bia.pen, sides: [1], dens: 0.9, off: 2.0, boards: false }
            ], (x, z) => { const q = wOf(x, z); return yAtSmooth(q[0], q[1]); },
            (x, z) => {
                const q = wOf(x, z), gx = Math.round(q[0]), gy = Math.round(q[1]);
                if (gx < 2 || gy < 2 || gx > gridSize - 3 || gy > gridSize - 3) return true;
                if (!!pisteRouteAt(gx, gy) || isWaterAt(gx, gy) || occAt(gx, gy) === OCC_BUILD) return true;
                // nicht auf der eigenen Spur stehen (Rundkurs und Strafrunde kommen sich nahe)
                for (const P of [b.bia.lap, b.bia.pen]) for (let i = 0; i < P.length; i += 2) if (Math.hypot(P[i].x - x, P[i].z - z) < 1.6) return true;
                return false;
            });
            scene.add(track); venueKits.push(track);
        }
    }
    const compCrowd = (type, on, text = '') => {
        while (venueKits.length) { const k = venueKits.pop(); scene.remove(k); k.traverse(q => { if (q.geometry) q.geometry.dispose(); }); }
        for (const b of placedBuildings) if (b.type === type) { if (b.mesh.userData.setCrowd) b.mesh.userData.setCrowd(on); else if (on) venueDress(b, text); }
    };
    const eur = (n) => n.toLocaleString('de-DE') + ' €';
    function compStart(c) {
        const miss = c.needs.filter(n => !n.ok);
        if (miss.length) {
            sim.reput = Math.max(0, (sim.reput || 0) - 0.05); sim.satisfaction = Math.max(10, sim.satisfaction - 4);
            sim.compN = (sim.compN || 0) + 1; sim.compDay = 0;
            sim.compMiss = c.needs[0].ok ? 0 : (sim.compMiss || 0) + 1;
            evSay('warn', `Der Verband hat uns ${c.f.akk} wieder entzogen – es fehlte: ${miss.map(n => n.label).join(', ')}. Das kostet Ansehen. ${sim.compMiss >= COMP_PATIENCE ? 'Er meldet sich erst wieder, wenn hier eine Wettkampfanlage steht.' : 'Der nächste Termin kommt bestimmt.'}`);
            return;
        }
        const def = {
            name: c.name, secs: COMP_SECS,
            goal: 'Tritt selbst an! ' + COMP_HOW[Object.keys(COMP_DISC).find(k => COMP_DISC[k] === c.d)],
            start() { eventBoost = 1.5; compCrowd(c.d.need, true, c.d.name.toUpperCase()); evSay('good', `Heute ist es so weit: ${c.name} bei uns! Die Tribüne ist voll – und du stehst auf der Startliste. ${COMP_HOW[Object.keys(COMP_DISC).find(k => COMP_DISC[k] === c.d)]}`, 'boss', c.d.need); },
            end() {
                eventBoost = 1; compCrowd(c.d.need, false);
                const rk = ev0rank, joined = ev0joined, sum = Math.round(c.tier.prize * (1 + rk * 0.15 + (joined ? 0.1 : 0))) + c.gate;
                evPay(sum); sim.reput = Math.min(1, (sim.reput || 0) + 0.04);
                sim.compTop = Math.max(sim.compTop || 0, c.ti + 1);
                show.party = true; sim.compWon = (sim.compWon || 0) + 1; sim.compN = (sim.compN || 0) + 1; sim.compDay = 0;
                evSay('good', `${c.f.nom} gelaufen – ein voller Erfolg${rk ? ` (und du mit ${['', 'Bronze', 'Silber', 'Gold'][rk]} dabei)` : joined ? ' (und du warst selbst am Start)' : ' – nur du hast am Start gefehlt; beim nächsten Mal trittst du selbst an'}. ${c.crowd.toLocaleString('de-DE')} Zuschauer, ${eur(sum)} aus Eintritt, Preis- und Fernsehgeldern, und unser Ruf steigt.`);
            }
        };
        ev = { def, key: 'comp', comp: c, left: def.secs, secs: def.secs };
        def.start();
        if (onEvent) onEvent({ kind: 'comp', name: def.name, goal: def.goal, left: def.secs });
    }
    /** Zweimal abgesagt, weil gar keine Anlage stand: der Verband wartet, bis eine steht, und nimmt dann deren Disziplin. */
    function compWaits() {
        if (sim.compDay || (ev && ev.comp) || (sim.compMiss || 0) < COMP_PATIENCE) return false;
        const el = Object.keys(COMP_DISC).filter(k => COMP_DISC[k].min <= compLvl()), n0 = sim.compN || 0;
        const i = el.findIndex((_, j) => built[COMP_DISC[el[(n0 + j) % el.length]].need] > 0);
        if (i >= 0) { sim.compN = n0 + i; sim.compMiss = 0; return false; }
        if (compShown !== 'wartet') { compShown = 'wartet'; if (onComp) onComp(null); }
        return true;
    }
    function compTick() {
        if (compWaits()) return;
        const c = compNow();
        if (!c) return;
        const day = sim.dayNo || 0, running = !!(ev && ev.comp);
        if (!sim.compDay && !running) {
            if (!guestRoutes.some(r => r.kind === 'lift') || !guestRoutes.some(r => r.kind === 'piste')) return;      // erst wenn das Gebiet läuft
            sim.compDay = day + (compLvl() <= 2 ? 8 : compLvl() <= 4 ? 11 : COMP_LEAD) + (sim.compN ? 0 : 2);      // frühe Gebiete: kürzere Fristen, man soll zügig durchkommen
            compSaid = -1;
            const miss = c.needs.filter(n => !n.ok);
            evSay('tip', `Post vom Skiverband: am Tag ${sim.compDay}, in ${sim.compDay - day} Tagen, sollen wir ${c.f.akk} ausrichten. ${miss.length ? 'Bis dahin brauchen wir: ' + miss.map(n => n.label).join(', ') + '.' : 'Es steht schon alles – nur die Pisten in Schuss halten.'} Zu holen: ${eur(c.tier.prize + c.gate)} mit Eintritt.`);
        }
        const left = running ? 0 : sim.compDay - day;
        if (onComp) {
            const out = { need: c.d.need, name: running ? ev.comp.name : c.name, day: sim.compDay, today: day, left, running, prize: c.tier.prize, gate: c.gate, crowd: c.crowd, needs: running ? [] : c.needs };
            const key = JSON.stringify(out);
            if (key !== compShown) { compShown = key; onComp(out); }
        }
        if (running) return;
        if (left > 0) {
            if ((left === 5 || left === 1) && compSaid !== left) {
                compSaid = left;
                const miss = c.needs.filter(n => !n.ok);
                evSay(miss.length ? 'warn' : 'good', miss.length ? `Noch ${left === 1 ? 'ein Tag' : left + ' Tage'} bis ${c.f.zu} – es fehlt noch: ${miss.map(n => n.label).join(', ')}.` : `Noch ${left === 1 ? 'ein Tag' : left + ' Tage'} bis ${c.f.zu}. Alles bereit, der Verband ist zufrieden.`);
            }
        } else if (!ev) compStart(c);
    }
    function eventTick(dt) {
        if (replaying) return;
        compTick(); rivalTick(dt);
        if (ev) {
            ev.left -= dt;
            if (ev.def.tick) ev.def.tick(dt);
            if (ev.left <= 0) { const d = ev.def; ev0rank = ev.rank || 0; ev0joined = !!ev.joined; ev = null; d.end(); evWait = 210 + Math.random() * 120; if (onEvent) onEvent(null); return; }
            // nur melden, wenn die Sekunde umspringt – sonst zeichnet das HUD in jedem Bild neu und verschluckt Klicks
            const sec = Math.ceil(ev.left);
            if (sec !== ev.shown) { ev.shown = sec; if (onEvent) onEvent({ kind: ev.key || '', name: ev.def.name, goal: ev.goal || ev.def.goal, left: sec }); }
            return;
        }
        evWait -= dt;
        if (evWait > 0) return;
        if (rivalGame.ask) { evWait = 8; return; }                 // erst die Antwort an den Rivalen, dann das nächste Ereignis
        const lifts = guestRoutes.some(r => r.kind === 'lift'), pistes = guestRoutes.some(r => r.kind === 'piste');
        if (!lifts || !pistes || sim.active < 15) { evWait = 30; return; }      // erst wenn das Gebiet läuft
        // reihum statt gewürfelt: zuerst, was am längsten nicht dran war – sonst kam in einer halben Stunde dreimal dasselbe und nie ein Sturm
        const keys = Object.keys(EVENTS).filter(k => k !== lastEvent && (!EVENTS[k].ok || EVENTS[k].ok()));
        const least = Math.min(...keys.map(k => evSeen[k] || 0)), pick = keys.filter(k => (evSeen[k] || 0) === least);
        const key = pick[Math.floor(Math.random() * pick.length)];
        if (!key) { evWait = 30; return; }
        lastEvent = key; evSeen[key] = least + 1;
        ev = { def: EVENTS[key], key, left: EVENTS[key].secs, secs: EVENTS[key].secs };
        ev.def.start();
        if (onEvent) onEvent({ kind: ev.key || '', name: ev.def.name, goal: ev.def.goal, left: ev.secs });
    }
    const evSeen = {};
    let lastEvent = '', ev0rank = 0, ev0joined = false;
    /** Alle Pisten- und Loipenbänder im Umkreis (Rasterkoordinaten) frisch walzen; liefert die Zahl der Abschnitte. */
    function groomAround(gx, gy, rad) {
        let n = 0;
        if (avalanche && avalanche.lumps) clearDebris(gx, gy, rad);
        for (const bed of pisteBeds) {
            if (!bed.groom || !bed.grid) continue;
            const grid = bed.grid, gi = bed.gIdx, last = bed.groom.length - 1;
            for (let v = 0, k = 0; v < gi.length; v++, k += 2) {
                if (Math.abs(grid[k] - gx) > rad || Math.abs(grid[k + 1] - gy) > rad) continue;
                const i = Math.min(last, gi[v]);
                if (bed.groom[i] < 0.98) { bed.groom[i] = 1; n++; }
            }
        }
        return n;
    }
    /** Geborgener Gast: erholt sich und startet wieder unten. */
    function finishRescue(g) {
        g.carried = false; g.buried = false; g.selfT = 0; g.care = 0;
        g.hurt = false;
        g.hurtT = 0;
        g.state = null; g.prog = 0; g.route = null;
        if (g.carrier) {
            const i4 = g.carrier.slots.indexOf(g);
            if (i4 >= 0) g.carrier.slots.splice(i4, 1);
            g.carrier = null;
        }
        g.dragRisk = false;
        g.justAte = false;
        g.inVillage = null;
        g.noTicket = false;
        g.mesh.scale.set(1, 1, 1);
        g.atPos = null;
        g.mood = Math.max(30, g.mood);
        g.mesh.visible = true;
        g.mesh.rotation.set(0, 0, 0);
        if (g.mark) g.mark.visible = false;
        if (g.sad) g.sad.visible = false;
        ridePose(g.mesh, g.isBoarder);
    }

    /** Gibt es im Gebiet überhaupt ein Gebäude eines dieser Typen? */
    function hasAnyBuilding(types) {
        for (const b of placedBuildings) if (types.includes(b.type)) return true;
        return false;
    }
    /**
     * Laune-Abzüge aus unerfüllten Grundbedürfnissen. Wird jeden Frame je
     * Gast aufgerufen und wirkt sich auch auf die Gesamtzufriedenheit aus.
     */
    function applyNeedPenalty(g, dt) {
        // Nur wenn der Gast das Bedürfnis auch NICHT stillen kann: steht ein
        // passendes Gebäude im Gebiet, ist ein voller Bauch nur eine Frage
        // der Zeit und keinen Laune-Abzug wert.
        let drain = 0;
        if (g.bladder > 96 && !hasAnyBuilding(['toilet'])) drain += 1.2;
        if (g.hunger > 96 && !hasAnyBuilding(PARTY_TYPES)) drain += 1.0;
        if (g.thirst > 96 && !hasAnyBuilding(PARTY_TYPES)) drain += 0.8;
        if (drain > 0) {
            g.mood = Math.max(2, g.mood - dt * drain);
            sim.satisfaction = Math.max(10, sim.satisfaction - dt * 0.03);
        }
    }
    /**
     * Aktuelles Ärgernis eines Gastes ermitteln. Rückgabe: Kurztext oder null.
     * Reihenfolge = Dringlichkeit; das erste Treffer bestimmt die Anzeige.
     */
    function guestGripe(g) {
        if (g.state === 'down') {
            return g.hurtT > 25 ? '🚑 wartet viel zu lange auf Hilfe'
                 : g.hurtT > 12 ? '🚑 wartet auf die Bergrettung' : null;
        }
        if (g.noTicket) return '🎫 findet keine Kasse für den Skipass';
        if ((g.stranded || 0) > 5) {
            return g.inVillage
                ? '🏘️ wartet in ' + g.inVillage + ' auf einen Lift'
                : '🚧 kommt hier nicht weiter';
        }
        if (g.walking) return '🥾 muss laufen — hier liegt kein Schnee';
        // Nur melden, wenn es im Gebiet auch nichts Passendes gibt.
        if (g.bladder > 96 && !hasAnyBuilding(['toilet'])) return '🚻 findet keine Toilette';
        if (g.hunger > 96 && !hasAnyBuilding(PARTY_TYPES)) return '🍽️ findet nichts zu essen';
        if (g.thirst > 96 && !hasAnyBuilding(PARTY_TYPES)) return '🥤 findet nichts zu trinken';
        return null;
    }
    // ===== GARANTIERTER STURZ-TAKT =====
    // Die reine Wahrscheinlichkeit pro Bild ist tückisch: sie hängt an dt,
    // an der Zahl der gerade wirklich fahrenden Gäste und an mehreren
    // vorgelagerten `continue`s in der Gästeschleife. In der Praxis kam
    // dadurch minutenlang gar nichts. Deshalb zusätzlich ein Taktgeber, der
    // in festen Abständen GARANTIERT jemanden stürzen lässt — solange nicht
    // ohnehin schon genug Verletzte auf Bergung warten.
    let _fallTimer = 14;
    const FALL_MIN_GAP = 45, FALL_MAX_GAP = 110, FALL_MAX_WAITING = 2;     // vorher 11–26 s und bis zu 4 Wartende: es stürzte ständig jemand
    const tickScheduledFalls = (dt) => {
        _fallTimer -= dt;
        if (_fallTimer > 0) return;
        _fallTimer = FALL_MIN_GAP + Math.random() * (FALL_MAX_GAP - FALL_MIN_GAP);
        if (injured.length >= FALL_MAX_WAITING) return;
        // Kandidaten: wer gerade wirklich auf einer Piste unterwegs ist
        const cand = [];
        for (const g of guestPool) {
            if (!g.mesh.visible || g.hurt) continue;
            if (g.state !== 'piste' || !g.route) continue;
            if (g.prog < 0.06 || g.prog > 0.94) continue;
            cand.push(g);
        }
        if (!cand.length) return;
        // Schlechte Pisten erhöhen die Chance, dass der Takt auch greift
        const groomBad = Math.max(0, (85 - sim.groom) / 85);
        if (Math.random() > 0.3 + groomBad * 0.5) return;
        const g = cand[(Math.random() * cand.length) | 0];
        const p = g.route.path;
        let at = g.lastGrid || null;
        if (!at && p && p.length >= 2) {
            const fi = Math.min(p.length - 1, Math.max(0, Math.round(g.prog * (p.length - 1))));
            at = { gx: p[fi].gx, gy: p[fi].gy };
        }
        if (!at) return;
        startFall(g, at);
    };

    /** Gast stürzt und bleibt verletzt liegen — Rettung wird angefordert. */
    function startFall(g, at) {
        g.state = 'down'; g.hurt = true; g.prog = 0;
        g.downAt = at || g.downAt || null;
        leaveQueue(g);
        if (!injured.includes(g)) injured.push(g);
        sim.satisfaction = Math.max(10, sim.satisfaction - 0.6);
    }
    /** Talnächstes bergwärts fahrendes Fahrzeug einer Anlage (für den Einstieg). */
    function pickBoardingCarrier(L) {
        const cars = L.model?.carriers;
        if (!cars || !cars.length) return null;
        let best = null, bd = Infinity;
        for (const c of cars) {
            if (!c.up) continue;
            if (c.along < bd) { bd = c.along; best = c; }
        }
        if (best) best.slots = [];       // neues Fahrzeug, Plätze frei
        return best;
    }
    /** Liegt auf der Lifttrasse durchgehend Schnee? */
    function liftTrackHasSnow(L) {
        const a = routeBottom(L), b = routeTop(L);
        for (let k = 1; k < 8; k++) {
            const f = k / 8;
            const gx = Math.round(a.gx + (b.gx - a.gx) * f);
            const gy = Math.round(a.gy + (b.gy - a.gy) * f);
            if (!hasSnowAt(gx, gy)) return false;
        }
        return true;
    }
    // =====================================================================
    //  SKIKURS
    //  --------------------------------------------------------------------
    //  Jede gebaute Skischule stellt einen Skilehrer. Er sammelt bis zu
    //  sechs Gäste ein und fährt mit ihnen in einer Reihe die Piste hinunter
    //  — die Gruppe hält dabei einen festen Abstand und fährt exakt seine
    //  Spur nach. Danach löst sich der Kurs auf und die Gäste machen wieder
    //  ihr eigenes Ding.
    //
    //  Zur Dauer: die Spieluhr ist stark gerafft (ein voller Tag = 90 s),
    //  eine halbe Spielstunde wären keine zwei Sekunden. Eine Kursstunde
    //  wird deshalb als eine vollständige Abfahrt mit der Gruppe modelliert,
    //  gedeckelt auf CLASS_MAX Sekunden.
    // =====================================================================
    const cachedInstructor = {};   // Lehrer-Meshes, Schlüssel = Schule + Slot
    const CLASS_SIZE = 6;          // Gäste je Kurs
    const CLASS_RIDE = 600;        // 10 Minuten Echtzeit unterwegs
    const CLASS_REST = 300;        // danach 5 Minuten Pause vor der Schule
    const INSTRUCTORS_PER_SCHOOL = 2;
    const skiClasses = [];         // laufende Kurse
    const classSlots = new Map();  // Zustand je Lehrer: 'rest' bis wann

    /**
     * Schlüssel eines Lehrers: Platz der Schule in `placedBuildings` plus
     * Slotnummer. Jede Schule stellt INSTRUCTORS_PER_SCHOOL Lehrer, die
     * unabhängig voneinander Kurse führen.
     */
    const slotKey = (b, slot) => {                // je Bild mehrfach gefragt: die Texte je Schule merken statt neu bauen
        const i = placedBuildings.indexOf(b);
        if (b._skI !== i) { b._skI = i; b._skK = []; }
        return b._skK[slot] || (b._skK[slot] = 's' + i + '_' + slot);
    };

    const instructorFor = (b, slot) => {
        const key = slotKey(b, slot);
        let im = cachedInstructor[key];
        if (!im) {
            im = makeSkiInstructor(1000 + Object.keys(cachedInstructor).length * 7);
            scene.add(im); registerFlags(im);
            cachedInstructor[key] = im;
        }
        return im;
    };

    /**
     * Lehrer ohne laufenden Kurs stehen vor ihrer Schule und warten — so ist
     * auch zwischen zwei Kursen zu sehen, dass es sie gibt. Zwei Lehrer je
     * Schule stellen sich nebeneinander.
     */
    const parkIdleInstructors = (t) => {
        for (const b of placedBuildings) {
            if (b.type !== 'skischool') continue;
            for (let slot = 0; slot < INSTRUCTORS_PER_SCHOOL; slot++) {
                if (skiClasses.some(c => c.school === b && c.slot === slot)) continue;
                const im = instructorFor(b, slot);
                // ACHTUNG: frontX/frontY ist eine RICHTUNG (sin/cos der
                // Drehung), keine Gitterposition.
                const bgx = (b.rec.x + half) / tile, bgy = (b.rec.z + half) / tile;
                const fx = b.frontX ?? 0, fy = b.frontY ?? 1;
                const sideX = fy, sideY = -fx;                 // quer zur Blickrichtung
                const off = (slot - (INSTRUCTORS_PER_SCHOOL - 1) / 2) * 1.4;
                const wp = wpTmp(bgx + fx * 2.2 + sideX * off,
                                          bgy + fy * 2.2 + sideY * off);
                im.visible = true;
                im.position.set(wp.x, wp.y + GROUND_CLEAR, wp.z);
                im.rotation.set(0, Math.atan2(fx, fy), 0);
                // wartend: leicht wippen, gelegentlich winken, versetzt je Slot
                const ud = im.userData;
                const ph = slot * 2.1;
                if (ud.torso) ud.torso.rotation.x = 0.03 * Math.sin(t * 1.1 + ph);
                if (ud.armL) {
                    const wave = Math.sin(t * 0.5 + ph) > 0.85;
                    ud.armL.rotation.x = wave ? -2.2 + Math.sin(t * 9) * 0.35 : 0;
                    ud.armR.rotation.x = 0;
                }
            }
        }
    };

    /** Kurs auflösen: Schüler dürfen wieder selbst entscheiden. */
    const endSkiClass = (cls) => {
        for (const g of cls.members) {
            g.inClass = null; g.classFollow = false;
            g.prog = Math.min(0.995, g.prog);
        }
        cls.members.length = 0;
        cls.done = true;
    };

    /** Eine Piste suchen, deren Anfang nah an `at` (Weltkoordinaten) liegt. */
    const pisteNear = (pistes, wx, wz, maxD) => {
        let best = null, bd = maxD;
        for (const r of pistes) {
            if (!r.path || r.path.length < 4) continue;
            const tp = routeTop(r);
            const w = wpTmp(tp.gx, tp.gy);
            const d = Math.hypot(w.x - wx, w.z - wz);
            if (d < bd) { bd = d; best = r; }
        }
        return best;
    };

    /**
     * Ablauf eines Kurses – ohne dass je ein Gast versetzt wird:
     *  gather  Der Lehrer steht oben an einer Piste und winkt. Gäste, die dort gerade losfahren wollen, stellen
     *          sich zu ihm (beim ersten Sammeln jeder, später nur die eigenen Schüler). Sind genug da, geht es los.
     *  ride    Der Lehrer fährt in ruhigen Schwüngen vor, die Schüler in einer Schlange hinterher – jeder hält
     *          seinen Abstand und fährt erst an, wenn der Vordermann weit genug weg ist.
     *  lift    Unten löst sich die Schlange auf, alle fahren selbst mit der Bahn hinauf (der Lehrer ist solange
     *          nicht zu sehen). Wo der erste Schüler oben ankommt, wird wieder gesammelt.
     */
    const CLASS_MIN = 3;           // so viele Schüler braucht eine Abfahrt
    const CLASS_TILES = 3.2;       // Abstand in der Schlange (Kacheln)
    const CLASS_SPEED = 5.0;       // Tempo des Lehrers (Kacheln je Sekunde)
    const CLASS_TOP = 0.035;       // hier oben auf der Piste wartet der Lehrer
    const routeTiles = (r) => Math.max(8, arcAt(r, 1));
    const closeSkiClass = (cls, t, rest) => {
        endSkiClass(cls);
        cls.mesh.rotation.z = 0;
        classSlots.set(slotKey(cls.school, cls.slot), t + rest);
        const k = skiClasses.indexOf(cls); if (k >= 0) skiClasses.splice(k, 1);
    };
    const placeOnRoute = (mesh, r, prog, lane = 0) => {
        const fi = Math.max(0, Math.min(1, prog)) * (r.path.length - 1);
        const i0 = Math.min(r.path.length - 2, Math.floor(fi)), fr = fi - i0, pa = r.path[i0], pb = r.path[i0 + 1];
        let dx = pb.gx - pa.gx, dy = pb.gy - pa.gy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const gx = pa.gx + (pb.gx - pa.gx) * fr - dy * lane, gy = pa.gy + (pb.gy - pa.gy) * fr + dx * lane;
        const wp = wpTmp(gx, gy), ah = wpTmp(gx + dx * 3, gy + dy * 3);
        mesh.position.set(wp.x, wp.y + GROUND_CLEAR, wp.z);
        mesh.lookAt(ah.x, mesh.position.y, ah.z);
    };

    let classOpenT = 0;
    const updateSkiClasses = (t, dt, pistes) => {
        // =============== LAUFENDE KURSE ===============
        for (let i = skiClasses.length - 1; i >= 0; i--) {
            const cls = skiClasses[i];
            cls.age += dt;
            // Ausgefallene Schüler (verletzt, heimgefahren) verlassen die Gruppe
            { const M = cls.members; let w = 0; for (let k = 0; k < M.length; k++) { const g = M[k]; if (g.inClass === cls && !g.hurt && g.mesh.visible) M[w++] = g; } M.length = w; }
            const im = cls.mesh, r = cls.route;
            const routeGone = !r || !r.path || r.path.length < 2 || !pistes.includes(r);
            if (cls.age > CLASS_RIDE || (cls.formed && cls.members.length === 0) || (routeGone && cls.mode !== 'lift')) {
                closeSkiClass(cls, t, cls.formed ? CLASS_REST : 30);
                continue;
            }

            // ---- BERGFAHRT: jeder fährt selbst hoch; wo der erste oben ankommt, wird gesammelt ----
            if (cls.mode === 'lift') {
                im.visible = false;
                cls.wait += dt;
                const lead = cls.members.find(g => g.state === 'piste' && g.route && g.route.path && g.prog < 0.08 && pistes.includes(g.route));
                if (lead) { cls.route = lead.route; cls.mode = 'gather'; cls.wait = 0; cls.prog = CLASS_TOP; }
                else if (cls.wait > 150) closeSkiClass(cls, t, CLASS_REST);      // niemand kommt mehr hoch
                continue;
            }

            const gap = Math.max(0.006, Math.min(0.05, CLASS_TILES / routeTiles(r)));
            const followers = cls.members.filter(g => g.classFollow && g.route === r);

            // ---- SAMMELN oben an der Piste ----
            if (cls.mode === 'gather') {
                cls.wait += dt;
                im.visible = true;
                placeOnRoute(im, r, CLASS_TOP, 0);
                im.rotation.z = 0;
                const ud = im.userData; if (ud.setStance) ud.setStance('stand');
                if (ud.torso) ud.torso.rotation.x = 0.04 * Math.sin(t * 1.3);
                if (ud.armL) { ud.armL.rotation.x = -2.2 + Math.sin(t * 8) * 0.35; if (ud.armR) ud.armR.rotation.x = 0; }   // winkt die Gruppe zusammen
                // Wer hier gerade losfährt, stellt sich dazu
                for (const g of guestPool) {
                    if (followers.length >= CLASS_SIZE) break;
                    if (g.classFollow || g.hurt || !g.mesh.visible || g.state !== 'piste' || g.route !== r || g.prog > 0.09) continue;
                    if (cls.formed ? g.inClass !== cls : !!g.inClass) continue;
                    if (!cls.formed) { g.inClass = cls; cls.members.push(g); g.mood = Math.min(100, g.mood + 8); }
                    g.classFollow = true; followers.push(g);
                    if (g.mark) g.mark.visible = false;
                    if (g.sad) g.sad.visible = false;
                }
                // in zwei kurzen Reihen neben und hinter dem Lehrer aufstellen
                // … Schritt für Schritt, nie mit einem Satz (sonst zieht der Schrittbegrenzer sie quer durchs Bild)
                const creep = dt * 1.6 / routeTiles(r);
                followers.forEach((g, k) => {
                    const want = Math.max(0.004, CLASS_TOP - gap * 0.45 * (1 + (k >> 1)));
                    g.prog += Math.max(-creep, Math.min(creep, want - g.prog));
                    g.classLane = ((k % 2) ? 1 : -1) * (0.9 + (k >> 1) * 0.25);
                });
                const need = cls.formed ? Math.min(cls.members.length, 2) : CLASS_MIN;
                const full = followers.length >= (cls.formed ? cls.members.length : CLASS_SIZE);
                if (followers.length >= need && (full || cls.wait > (cls.formed ? 18 : 26))) {
                    if (!cls.formed) { cls.formed = true; if (onToast && !replaying) onToast('Skikurs gestartet – ' + followers.length + ' Schüler'); }
                    cls.mode = 'ride'; cls.prog = CLASS_TOP; cls.wait = 0;
                    if (ud.armL) ud.armL.rotation.x = 0;
                } else if (cls.wait > (cls.formed ? 60 : 75)) {
                    // es kommt niemand: die Wartenden fahren allein weiter, der Lehrer versucht es später wieder
                    for (const g of followers) g.classFollow = false;
                    if (cls.formed) { cls.mode = 'lift'; cls.wait = 0; } else closeSkiClass(cls, t, 30);
                }
                continue;
            }

            // ---- FAHREN: Lehrer voraus, Schlange hinterher ----
            cls.prog += dt * CLASS_SPEED / routeTiles(r);
            if (cls.prog >= 1) {
                // Unten: die Schlange löst sich auf, jeder stellt sich selbst am Lift an
                for (const g of followers) g.classFollow = false;      // wer noch zurückliegt, fährt den Rest allein
                cls.mode = 'lift'; cls.wait = 0; im.visible = false; im.rotation.z = 0;
                continue;
            }
            im.visible = true;
            // ruhige Vorfahrschwünge mit demselben Fahrmodell wie die Gäste; die Schüler folgen genau dieser Spur
            const lg = cls.ski || (cls.ski = { mesh: im, off: 9.3, _sk: 0.95 }); lg.mesh = im; lg.prog = cls.prog;
            im.userData.setStance('ski');
            _skO.t = t; _skO.dt = dt; _skO.W = r.snowW || 2.6; _skO.sway = null; _skO.lift = 0; _skO.y = null; _skO.air = 0; _skO.race = false; _skO.cls = true; _skO.sled = false;
            guestSki.place(lg, r, _skO);
            // Nachzügler der eigenen Gruppe, die erst jetzt oben losfahren, hängen sich hinten an
            // (nur solange der Lehrer selbst noch oben ist – wer später kommt, fährt allein; früher wurden solche
            //  Nachzügler mit einem Satz an die Schlange gesetzt und flogen dabei quer über den Hang)
            if (cls.prog < 0.12) for (const g of cls.members) {
                if (!g.classFollow && g.state === 'piste' && g.route === r && g.prog < 0.06 && followers.length < CLASS_SIZE) { g.classFollow = true; followers.push(g); }
            }
            const catchUp = dt * CLASS_SPEED * 1.7 / routeTiles(r);      // aufholen ja, springen nie
            followers.forEach((g, k) => {
                // jeder fährt erst an, wenn der Vordermann weit genug weg ist – so entsteht die Schlange von selbst
                const want = Math.min(0.999, cls.prog - (k + 1) * gap);
                if (want > g.prog) g.prog = Math.min(want, g.prog + catchUp);
                g.classLane = ((k % 2) ? 1 : -1) * 0.3;
            });
        }

        // =============== NEUE KURSE ERÖFFNEN ===============
        parkIdleInstructors(t);
        if (pistes.length === 0) return;
        if (t < classOpenT) return;                        // zweimal je Sekunde genügt (lief je Bild über alle Pisten × Gäste)
        classOpenT = t + 0.5;
        for (const b of placedBuildings) {
            if (b.type !== 'skischool') continue;
            for (let slot = 0; slot < INSTRUCTORS_PER_SCHOOL; slot++) {
                const key = slotKey(b, slot);
                if (skiClasses.some(c => c.school === b && c.slot === slot)) continue;
                // Pause noch nicht vorbei? Beim allerersten Mal die beiden Lehrer versetzt starten lassen.
                if (!classSlots.has(key)) classSlots.set(key, t + 5 + slot * 45);
                if (t < classSlots.get(key)) continue;
                // Dorthin, wo gerade am meisten los ist (bei Gleichstand die nächstgelegene Piste) – und nicht
                // auf eine Piste, an der schon ein anderer Kurs sammelt
                let best = null, bs = -1;
                for (const r of pistes) {
                    if (!r.path || r.path.length < 4 || r.rodel || skiClasses.some(c => c.route === r && c.mode === 'gather')) continue;
                    let n = 0; for (const g of guestPool) if (g.state === 'piste' && g.route === r && g.mesh.visible) n++;
                    const tp = routeTop(r), w = wpTmp(tp.gx, tp.gy);
                    const sc = n - Math.hypot(w.x - b.rec.x, w.z - b.rec.z) * 0.004;
                    if (n > 0 && sc > bs) { bs = sc; best = r; }
                }
                if (!best) continue;
                skiClasses.push({ school: b, slot, route: best, prog: CLASS_TOP, age: 0, wait: 0, mode: 'gather',
                                  formed: false, mesh: instructorFor(b, slot), members: [], done: false });
                return;                                    // pro Tick nur ein Kurs
            }
        }
    };

    // =====================================================================
    //  KEIN HUSCHEN — SCHRITTBEGRENZER
    //  --------------------------------------------------------------------
    //  Gäste und Pistenraupen bewegen sich an vielen Stellen per lerp() oder
    //  position.set(). Springt ein Ziel (neue Route, Zustandswechsel), zog
    //  das die Figur in wenigen Bildern quer über den Hang. Dieser Filter
    //  sitzt HINTER allen Bewegungen: pro Bild darf sich niemand weiter
    //  bewegen, als es sein Fortbewegungsmittel hergibt. Ist das Ziel weit,
    //  läuft die Figur sichtbar dorthin — auf dem üblichen Weg, so lange es
    //  eben dauert.
    //
    //  Ausnahmen (echte Sprünge sind dort korrekt):
    //   - im Lift/in der Kabine: Position kommt vom Fahrzeug
    //   - unsichtbar (im Hotel, im Auto, noch nicht gespawnt)
    //   - `_spawn`-Flag: einmaliges Einsetzen an einem neuen Startpunkt
    // =====================================================================
    const MAX_SPEED = { piste: 18.0, walk: 3.4, cat: 4.5 };
    /** Bogenlänge (Kacheln) an Fortschritt prog auf einer Route — INTERPOLIERT
     *  zwischen den Stützpunkten (die liegen mehrere Kacheln auseinander). */
    const arcAt = (r, prog) => {
        if (!r.cum) { r.cum = [0]; for (let k = 1; k < r.path.length; k++) r.cum[k] = r.cum[k - 1] + Math.hypot(r.path[k].gx - r.path[k - 1].gx, r.path[k].gy - r.path[k - 1].gy); }
        const fi = Math.max(0, Math.min(r.path.length - 1, prog * (r.path.length - 1)));
        const i0 = Math.min(r.path.length - 2, Math.floor(fi)), f = fi - i0;
        return r.cum[i0] + (r.cum[i0 + 1] - r.cum[i0]) * f;
    };
    const _skO = {};               // Angaben an GuestSki.place (wiederverwendet)
    const _stepV = new THREE.Vector3();
    let jumpLog = null;            // nur beim Entwickeln: `__mtCam.jumps()` zählt, wen der Schrittbegrenzer einfängt
    let _jumpD = 0;
    const clampStep = (mesh, prev, maxDist) => {
        _stepV.subVectors(mesh.position, prev);
        const d = _stepV.length();
        _jumpD = d;
        if (d <= maxDist || d < 1e-6) return false;
        _stepV.multiplyScalar(maxDist / d);
        mesh.position.copy(prev).add(_stepV);
        return true;
    };
    const guestSki = createGuestSki({ yAt: yAtSmooth, tile, half });      // Fahrmodell der Gäste (GuestSki.js)
    const _seatV = new THREE.Vector3();
    const updateGuests = (t, dt) => {
        const lifts = guestRoutes.filter(r => r.kind === 'lift');
        const pistes = guestRoutes.filter(r => r.kind === 'piste');
        guestSki.nextFrame();
        updateSkiClasses(t, dt, pistes);
        tickScheduledFalls(dt);
        // ===== LIFT-TAKT: alle `gap` Sekunden fährt ein Fahrzeug ein =====
        for (const L of lifts) {
            if (L.broken) continue;                       // Panne: niemand steigt ein
            L.timer -= dt;
            if (L.timer <= 0) {
                L.timer = L.gap;
                // Bergfahrt
                // ===== EINSTEIGEN MIT ECHTEM SITZPLATZ =====
                // Es fahren GENAU die Gäste hoch, die einsteigen — jeder
                // bekommt einen konkreten Platz an einem konkreten Fahrzeug
                // und wird dort auch gezeichnet.
                const car = pickBoardingCarrier(L);
                let n = Math.min(L.cap, L.queue.length);
                let slot = 0;
                while (n-- > 0) {
                    const gg = L.queue.shift();
                    if (!gg) break;
                    gg.queueOf = null; gg.liftDown = false;
                    gg.state = 'lift'; gg.route = L; gg.prog = 0;
                    gg.carrier = car || null;
                    gg.seatSlot = car ? Math.min(slot++, car.info.seats - 1) : 0;
                    if (car) car.slots.push(gg);
                    // Auf unbeschneiter Trasse hält sich am Schlepplift niemand:
                    // Bügel und Teller brauchen Schnee unter den Ski.
                    gg.dragRisk = (L.kind === 'tbar' || L.kind === 'platter') && !liftTrackHasSnow(L);
                }
                // Talfahrt (nur wo möglich) — die Gegenrichtung fährt ohnehin mit
                let m = Math.min(L.cap, L.queueDown.length);
                while (m-- > 0) {
                    const gg = L.queueDown.shift();
                    if (!gg) break;
                    gg.queueOf = null; gg.liftDown = true;
                    gg.state = 'lift'; gg.route = L; gg.prog = 0;
                }
            }
        }
        const haveRoutes = lifts.length + pistes.length > 0;
        // Figuren sind eine STICHPROBE des Publikums (bei 2.000 Gästen nie alle). Wie viele es höchstens sind, hängt an der
        // Grafikstufe – ferne Figuren zeichnet der Lastausgleich fast umsonst, teuer sind nur die nahen. Mit dem Ruf
        // wächst die Zahl bis zur Obergrenze. Neue Figuren entstehen höchstens vier je Bild: nach dem Laden wurden sonst
        // über 300 in einem einzigen Bild gebaut.
        const gCap = qTier >= 4 ? 500 : qTier >= 2 ? 400 : 300;
        const want = haveRoutes ? Math.max(16, Math.min(Math.round(gCap * (0.66 + 0.34 * Math.min(1, sim.reput || 0))), Math.round(sim.active / 1.2))) : 0;
        for (let made = 0; guestPool.length < want && made < 4; made++) {
            const sk = makeSkier(guestPool.length);
            sk.userData.lodFig = true;          // ferne Gäste zeichnet der Lastausgleich als Instanz
            scene.add(sk);
            // Hinweiszeichen über dem Kopf (Sackgasse / Sturz)
            const mark = makeAlertMark();
            mark.position.y = 1.35; sk.add(mark);
            // Trauriges Gesicht für konkrete Ärgernisse (kein Schnee, Hunger…)
            const sad = makeSadMark();
            sad.position.y = 1.05; sk.add(sad);
            // Gast-Steckbrief (2D-Konzept: Name, Kategorie, Zufriedenheit) — fürs Infofeld
            const g = makeGuestProfile(sk);
            Object.assign(g, {
                off: Math.random() * 10, amp: 1.2 + Math.random() * 0.7, route: null, prog: 0, mark, sad,
                // Deutlich gemächlicher als vorher: eine Abfahrt dauert jetzt
                // spürbar Zeit, eine Liftfahrt ebenso.
                vLift: 0.012 + Math.random() * 0.004, vPiste: 0.030 + Math.random() * 0.016,
                spent: Math.round(skiPassPrice() * (0.9 + Math.random() * 0.6))
            });
            guestPool.push(g);
        }
        // Ausgangsposition je Gast merken (für den Schrittbegrenzer unten)
        for (let i = 0; i < guestPool.length; i++) {
            const g = guestPool[i];
            if (!g._prevPos) g._prevPos = new THREE.Vector3();
            g._prevVisible = g.mesh.visible;
            g._prevPos.copy(g.mesh.position);
        }
        let nProtest = 0;
        sim.protesters = sim._nProt || 0; sim._nProt = 0;
        for (let i = 0; i < guestPool.length; i++) {
            const g = guestPool[i];
            g.mesh.visible = i < want && !g.carried;
            // Beine und Stöcke passend zum Zustand: beim Fahren in Skistellung, im Lift und in der Schlange aufrecht
            if (g.mesh.userData.setStance) {
                const ud = g.mesh.userData, st = g.state, on = !g.isBoarder && ud.gear.visible && !ud.carrying;
                if (st === 'piste' && !g.walking && !g._sled) ud.setStance('ski', on);
                else ud.setStance(on && (st === 'lift' || st === 'queue' || st === 'idle') ? 'stand' : 'walk');
            }
            if (g._sled && !(g.state === 'piste' && g.route && g.route.rodel && !g.hurt)) {      // runter vom Schlitten
                g._sled = false; if (g.mesh.userData.sled) g.mesh.userData.sled.visible = false; ridePose(g.mesh, g.isBoarder);
            }
            if (i >= want) { if (g.protest) endProtest(g); continue; }
            if (g.protest) {
                // Protest: mit Schild um die Kasse ziehen. Sinkt der Preis unter die eigene Grenze, wird gekauft;
                // wer lange genug gestanden hat, fährt wieder heim (und ist als Gast erst einmal weg).
                const pr = g.protest; pr.t += dt; nProtest++;
                const here = placedBuildings.includes(pr.desk);
                if (!here || skiPassPrice() <= passLimit(g)) {
                    endProtest(g);
                    if (here) { g.hasTicket = true; const pay = skiPassPrice(); money += pay; sim.revenue += pay; sim.dayRevenue += pay; g.spent += pay; if (onMoney) onMoney(money); g.mood = Math.min(100, g.mood + 15); }
                    ridePose(g.mesh, g.isBoarder); g.state = null; g.prog = 0; continue;
                }
                if (pr.t > PROTEST.stay + (g.seed % 40)) {
                    endProtest(g); g.atPos = null; g.state = null; g.prog = 0; g.mesh.visible = false; g.tol = 0;
                    sim.active = Math.max(0, sim.active - 1); sim.passLeft = (sim.passLeft || 0) + 1; continue;
                }
                const an = (g.seed % 628) / 100 + t * 0.22 * (pr.r > 3.4 ? 1 : -1), px = pr.gx + Math.cos(an) * pr.r, py = pr.gy + Math.sin(an) * pr.r;
                const bobP = walkPose(g.mesh, t, g.off, 0.8), posP = wpTmp(px, py); posP.y += 0.09 + bobP + Math.max(0, Math.sin(t * 5 + g.off)) * 0.05;
                g.mesh.visible = true; g.mesh.position.lerp(posP, 0.3);
                faceDir(g.mesh, -Math.sin(an) * (pr.r > 3.4 ? 1 : -1), Math.cos(an) * (pr.r > 3.4 ? 1 : -1));
                g.mood = Math.max(5, g.mood - dt * 0.6);
                sim._nProt = nProtest;
                continue;
            }
            if (g.mark && g.state !== 'idle' && g.state !== 'down' && g.mark.visible) {
                g.mark.visible = false; g.stranded = 0;
            }
            // Bedürfnisse steigen mit der Zeit (2D-Konzept), Einkehr senkt sie
            // Deutlich gemächlicher als vorher: die Bedürfnisse sollen den
            // Spieler zum Bauen anregen, nicht die Laune dauerhaft ruinieren.
            g.hunger = Math.min(100, g.hunger + dt * 0.55);
            g.thirst = Math.min(100, g.thirst + dt * 0.7);
            g.bladder = Math.min(100, g.bladder + dt * 0.4);
            // Stimmung: eine gepflegte Piste hebt sie stetig an. Der Abzug für
            // unerfüllte Bedürfnisse steckt AUSSCHLIESSLICH in
            // applyNeedPenalty() — vorher zog beides gleichzeitig und die
            // Laune sackte doppelt so schnell ab.
            // Wer skifährt, Lift fährt oder einkehrt, erholt sich SPÜRBAR —
            // sonst kann die Laune die kurzen Abzüge nie wieder aufholen.
            const busy = g.state === 'piste' || g.state === 'lift'
                      || g.state === 'visit' || g.state === 'queue';
            const rec = busy ? (sim.groom > 60 ? 2.6 : 1.6) : 0.5;
            g.mood = Math.max(5, Math.min(100, g.mood + dt * rec));
            // ===== NEUEINPLANUNG =====
            // Wer kein Ziel hat, startet unten an der Talstation und wird von
            // dort aus regulär eingeplant (Kasse -> anstellen -> Lift).
            if (!g.state) {
                if (!lifts.length && !pistes.length) { g.mesh.visible = false; continue; }
                // Gäste starten in einer ORTSCHAFT — reihum, damit in allen
                // Orten Betrieb ist. Erschließt der Spieler einen Ort nicht
                // mit Lift oder Piste, sammeln sich dort sichtbar Gäste.
                let start = g.atPos;
                if (!start && villages.length) {
                    const v = villages[(g.seed | 0) % villages.length];
                    start = { gx: v.gx + (Math.random() - 0.5) * 6,
                              gy: v.gy + 8 + (Math.random() - 0.5) * 4 };
                    g.homeVillage = v.name;
                }
                if (!start) start = lifts.length ? routeBottom(lifts[0]) : routeBottom(pistes[0]);
                g.atPos = null;
                // Echter Neueinsatz an einem Startpunkt — dieser eine Sprung
                // ist erlaubt; ab dann gilt der Schrittbegrenzer.
                g._spawn = true;
                // Die Figur steht AB SOFORT an ihrem Startpunkt. Eine neue Figur entsteht in der Kartenmitte – ohne
                // diesen Schritt zöge sie der Schrittbegrenzer von dort in gerader Linie zum Ort: Leute, die quer
                // über die Karte schweben.
                {
                    const sp0 = wpTmp(start.gx, start.gy);
                    if (Math.hypot(g.mesh.position.x - sp0.x, g.mesh.position.z - sp0.z) > 3) {
                        g.mesh.position.set(sp0.x, sp0.y + 0.09, sp0.z);
                        g._prevPos.copy(g.mesh.position);
                    }
                }
                if (!g.hasTicket && !g._passTried) {             // Skipass schon dabei (online / im Hotel gekauft)
                    g._passTried = true;
                    if (Math.random() < PASS_ONLINE && skiPassPrice() <= passLimit(g) && nearestTicketDesk(start)) {
                        g.hasTicket = true; const pay = skiPassPrice();
                        money += pay; sim.revenue += pay; sim.dayRevenue += pay; g.spent += pay; if (onMoney) onMoney(money);
                    }
                }
                planNext(g, start, false, lifts, pistes);
                if (!g.state) { g.mesh.visible = false; continue; }
            }
            // ===== WARTEN IN DER LIFTSCHLANGE =====
            if (g.state === 'queue') {
                const L = g.queueOf;
                if (!L) { g.state = null; continue; }
                const arr = g.queueDown ? L.queueDown : L.queue;
                const idx = arr.indexOf(g);
                if (idx < 0) { g.queueOf = null; g.state = null; continue; }
                // Aufstellung an der jeweiligen Station: bergauf unten,
                // talwärts oben — jeweils Blick Richtung Einstieg.
                const st = g.queueDown ? L.top : L.bottom;
                const other = g.queueDown ? L.bottom : L.top;
                const bx = st.gx, by = st.gy;
                const ddx = other.gx - bx, ddy = other.gy - by;
                const dl = Math.hypot(ddx, ddy) || 1;
                const ux = ddx / dl, uy = ddy / dl;
                // ===== AUFSTELLUNG =====
                // Vor einer großen Anlage steht kein Gänsemarsch, sondern ein
                // breiter Pulk. Die Reihenbreite wächst mit der Kabinengröße,
                // dadurch sieht ein Ansturm auch wie einer aus.
                const perRowQ = Math.max(2, Math.min(7, Math.ceil((L.cap || 2) / 2.5)));
                const row = Math.floor(idx / perRowQ);
                const col = (idx % perRowQ) - (perRowQ - 1) / 2;
                const qx = bx - ux * (1.2 + row * 0.78) + (-uy) * col * 0.72;
                const qy = by - uy * (1.2 + row * 0.78) + (ux) * col * 0.72;
                const qp = wpTmp(qx, qy); qp.y += 0.06;
                g.mesh.visible = true;
                g.mesh.position.lerp(qp, 0.18);
                faceDir(g.mesh, ux, uy);
                // leichtes Warte-Wippen, vorderste rücken merklich auf
                const ud = g.mesh.userData;
                if (ud.legL) { const sw = Math.sin(t * 2.2 + idx) * 0.1; ud.legL.rotation.x = sw; ud.legR.rotation.x = -sw; }
                g.stuck = 0; g.lastProg = -1;
                continue;
            }
            // ===== SACKGASSE =====
            // Von hier führt kein Lift und keine Piste weiter, und auch zu Fuß
            // ist nichts erreichbar. Der Gast VERSCHWINDET NICHT — er bleibt
            // stehen, die Laune sinkt und über ihm blinkt ein Hinweiszeichen.
            // So sieht der Spieler sofort, wo sein Skigebiet nicht aufgeht.
            if (g.state === 'idle') {
                g.prog += dt;
                g.stranded = (g.stranded || 0) + dt;
                // KARENZZEIT: erst wer länger als 4 Sekunden wirklich nicht
                // weiterkommt, ärgert sich. Vorher zog schon der kurze
                // Moment zwischen zwei Zielen an der Laune.
                if (g.stranded > 4) {
                    // In einer unerschlossenen Ortschaft wartet man geduldiger
                    // als mitten am Berg — dort ist es eine echte Sackgasse.
                    const patient = !!g.inVillage;
                    g.mood = Math.max(patient ? 25 : 3, g.mood - dt * (patient ? 0.35 : 1.4));
                    if (!patient) sim.satisfaction = Math.max(10, sim.satisfaction - dt * 0.06);
                }
                // Gestrandete sammeln sich locker um den Punkt statt zu stapeln
                const ring = 0.9 + (g.seed % 5) * 0.55;
                const ang = (g.seed % 29) / 29 * Math.PI * 2;
                const ip = wpTmp(g.idleAt.gx + Math.cos(ang) * ring,
                                          g.idleAt.gy + Math.sin(ang) * ring);
                ip.y += 0.09;
                g.mesh.visible = true; g.mesh.position.lerp(ip, 0.12);
                // unruhig umsehen
                g.mesh.rotation.set(0, Math.sin(t * 0.6 + g.off) * 0.9, 0);
                if (g.mark) {
                    // Wartende in der Ortschaft bekommen KEIN Alarmzeichen —
                    // sie stehen dort völlig regulär und warten auf Anschluss.
                    g.mark.visible = g.stranded > 2 && !g.inVillage;
                    g.mark.material.opacity = 0.55 + Math.abs(Math.sin(t * 2.2)) * 0.35;
                }
                // Alle zwei Sekunden neu prüfen, ob inzwischen etwas gebaut
                // wurde. Die Einkehr-Sperre wird dabei zurückgesetzt, damit ein
                // frisch gebauter Lift sofort greift und der Stau sich auflöst.
                if (g.prog > 2) {
                    g.prog = 0; g.deadEndVisit = false;
                    planNext(g, g.idleAt, false, lifts, pistes);
                    if (g.state !== 'idle') { g.stranded = 0; if (g.mark) g.mark.visible = false; }
                }
                g.stuck = 0; g.lastProg = -1;
                continue;
            }
            // ===== GESTÜRZT =====
            // Selten, aber sichtbar: der Gast liegt und wartet auf Rettung.
            if (g.state === 'down') {
                if (g.buried) { g.mesh.visible = false; if (g.mark) g.mark.visible = false; g.stuck = 0; g.lastProg = -1; continue; }      // liegt noch unter dem Lawinenschnee
                if (g.care) { g.prog += dt; g.stuck = 0; g.lastProg = -1; if (g.mark) g.mark.visible = false; if (g.care === 2) g.mesh.visible = false; continue; }      // Retter sind da: Figur stellt Rescue3D.js
                if (g.selfT > 0 && !g.carried && (g.selfT -= dt) <= 0) { if (rescues.some(r => r.g === g)) g.selfT = 5; else { takeAlong(g); continue; } }
                g.prog += dt;
                g.hurtT = (g.hurtT || 0) + dt;
                // Je länger jemand unversorgt liegt, desto stärker der
                // Laune-Verlust — und das schlägt aufs Gesamtklima durch.
                const wait = g.hurtT > 25 ? 3.5 : g.hurtT > 12 ? 2.2 : 1.4;
                g.mood = Math.max(2, g.mood - dt * wait);
                if (g.hurtT > 12) sim.satisfaction = Math.max(10, sim.satisfaction - dt * 0.1);
                // Liegt er schon auf dem Schlitten (Skidoo), wird er dort
                // gezeichnet — nicht mehr an der Unfallstelle.
                if (g.carried) { g.mesh.visible = false; continue; }
                const dp = wpTmp(g.downAt.gx, g.downAt.gy); dp.y += 0.12;
                g.mesh.visible = true; g.mesh.position.lerp(dp, 0.25);
                // seitlich liegend
                g.mesh.rotation.set(0, g.off, Math.PI / 2);
                if (g.mark) {
                    g.mark.visible = true;
                    g.mark.material.opacity = 0.6 + Math.abs(Math.sin(t * 4.5)) * 0.4;
                }
                g.stuck = 0; g.lastProg = -1;
                continue;
            }
            // ===== BESUCHS-STATES (2D-Ziellogik): hinlaufen, einkehren/schlafen/Funpark =====
            if (g.state === 'walk' || g.state === 'visit') {
                if (!g.walkTo || !g.walkFrom) { g.state = null; g.prog = 0; g._wq = false; continue; }   // ohne Ziel: neu einplanen statt abstürzen
                if (g.state === 'walk') {
                    if (g._wq && ticketWait(g, t)) continue;            // steht in der Schlange vor der Kasse
                    // Gehtempo ist eine feste STRECKE pro Sekunde — ein langer
                    // Weg dauert damit auch wirklich länger als ein kurzer.
                    // (der lange Weg zur Kasse wird zügiger gegangen – sonst dauert es Minuten, bis der erste Gast ankommt)
                    g.prog += dt * ((g.visitType === 'liftwalk' ? 2.2 : g.visitType === 'ticket' && g.walkLen > TICKET_WALK_MAX ? 2.0 : 1.15) / (g.walkLen || 6));   // zur Station geht es flott
                    const f = Math.min(1, g.prog);
                    const gx2 = g.walkFrom.gx + (g.walkTo.gx - g.walkFrom.gx) * f;
                    const gy2 = g.walkFrom.gy + (g.walkTo.gy - g.walkFrom.gy) * f;
                    const bob2 = walkPose(g.mesh, t, g.off, 0.8);          // Ski geschultert, echter Schritt
                    const pos2 = wpTmp(gx2, gy2); pos2.y += 0.09 + bob2;
                    g.mesh.visible = true;
                    g.mesh.position.lerp(pos2, 0.3);
                    faceDir(g.mesh, g.walkTo.gx - g.walkFrom.gx, g.walkTo.gy - g.walkFrom.gy);
                    if (f >= 1) {
                        // Kasse erreicht: Skipass lösen, danach regulär weiter
                        g.atPos = { gx: g.walkTo.gx, gy: g.walkTo.gy };
                        if (g.visitType === 'ticket') {
                            // alle Schalter besetzt: vor der Kasse warten
                            if (!g._served && g.ticketDesk && placedBuildings.includes(g.ticketDesk)) { g._wq = true; g.prog = 1; if (ticketWait(g, t)) continue; }
                            g._served = false;
                            // zu teuer für diesen Gast: kein Kauf – er protestiert vor der Kasse
                            if (skiPassPrice() > passLimit(g)) {
                                const desk = g.ticketDesk && placedBuildings.includes(g.ticketDesk) ? g.ticketDesk : placedBuildings.find(q => isTicket(q.type));
                                g.ticketDesk = null; g.mood = Math.max(5, g.mood - 25);
                                sim.passRefused = (sim.passRefused || 0) + 1; sim.passRefuseT = t;
                                if (desk) {
                                    g.protest = { desk, gx: g.walkTo.gx, gy: g.walkTo.gy, r: 2.8 + (g.seed % 5) * 0.4, t: 0 };
                                    if (!g.sign) { g.sign = protestSign(g.seed); g.mesh.add(g.sign); }
                                    g.sign.visible = true; g.state = 'protest'; g.prog = 0;
                                } else { g.state = null; g.prog = 0; }
                                continue;
                            }
                            g.ticketDesk = null;
                            g.hasTicket = true;
                            const pay = skiPassPrice();
                            money += pay; sim.revenue += pay; sim.dayRevenue += pay; g.spent += pay;
                            if (onMoney) onMoney(money);
                            ridePose(g.mesh, g.isBoarder);
                            g.state = null; g.prog = 0;
                            continue;
                        }
                        // reiner Fußweg zur Talstation: dort anstellen
                        if (g.visitType === 'liftwalk') {
                            ridePose(g.mesh, g.isBoarder);
                            g.state = null; g.prog = 0;
                            continue;
                        }
                        ridePose(g.mesh, g.isBoarder);
                        g.state = 'visit'; g.prog = 0;
                        const sleeping = SLEEP_TYPES.includes(g.visitType);
                        g.visitT = sleeping ? 9 + Math.random() * 6 : 3 + Math.random() * 4;   // Übernachten dauert länger
                        // Umsatz je Ort (Luxus & Nightlife bringen mehr)
                        const spend = ({ hotel_mega: 46, hotel_lux: 40, sterne: 35, therme: 30, chalet_lux: 28, skybar: 26, disco: 22,
                            panorama: 20, hotel_mid: 18, sauna: 16, bergrest: 14, apres: 14, eisbahn: 12,
                            hotel_budget: 10, chalet_l: 10, hotel: 12, huette: 8, partyzelt: 7, chalet_s: 6 })[g.visitType] || 5;
                        money += spend; sim.revenue += spend; sim.dayRevenue += spend;
                        g.spent += spend;
                        // Bedürfnisse werden gestillt + Wunsch erfüllt -> bessere Laune
                        if (PARTY_TYPES.includes(g.visitType)) { g.hunger = 5; g.thirst = 10; g.mood = Math.min(100, g.mood + 12); }
                        if (SLEEP_TYPES.includes(g.visitType)) { g.bladder = 0; g.mood = Math.min(100, g.mood + 18); }
                        if (g.visitType === 'toilet') { g.bladder = 0; g.mood = Math.min(100, g.mood + 8); }
                        if (isFunType(g.visitType)) g.mood = Math.min(100, g.mood + 15);
                        g.doneWishes = g.doneWishes || [];
                        if (!g.doneWishes.includes(g.visitType)) g.doneWishes.push(g.visitType);
                    }
                    continue;
                }
                g.prog += dt / g.visitT;
                const isFun = isFunType(g.visitType);
                if (isFun) {
                    // ===== FUNPARK-RUN =====
                    // Gerade DURCH die Anlage, in deren Baurichtung — kein Kreisen
                    // mehr. Unterwegs genau EIN Sprung mit dem Lieblingstrick.
                    // Die Anlage steht in der Falllinie: dirX/dirY zeigen bergab.
                    // Der Gast durchfährt sie EINMAL von oben nach unten.
                    const dirX = g.frontX ?? 0, dirY = g.frontY ?? 1;
                    const runLen = DIRECTED[g.visitType] || ((g.tgtR || 3) * 2.4 + 5);
                    const s = (g.prog - 0.5) * runLen;                    // Einfahrt -> Ausfahrt
                    // Rennstrecke: Slalom um die Tore, kein Sprung
                    const isRace = g.visitType === 'racecourse';
                    const swing = isRace ? Math.sin(g.prog * Math.PI * 5) * 2.4 : 0;
                    const px2 = -dirY, py2 = dirX;                        // quer zur Fahrtrichtung
                    const gx2 = g.walkTo.gx + dirX * s + px2 * swing;
                    const gy2 = g.walkTo.gy + dirY * s + py2 * swing;
                    const pos2 = wpTmp(gx2, gy2);
                    // Sprungfenster in der Mitte der Durchfahrt (entfällt beim Rennen)
                    const jp = (g.prog - 0.34) / 0.34;
                    const air = !isRace && jp > 0 && jp < 1 ? Math.sin(jp * Math.PI) : 0;
                    const high = g.trick === 'Big Air' ? 2.4 : 1.6;
                    pos2.y += 0.06 + air * high;
                    g.mesh.visible = true; g.mesh.position.lerp(pos2, 0.35);
                    // Blick bergab, beim Slalom in die jeweilige Kurve gelegt
                    const lean = isRace ? Math.cos(g.prog * Math.PI * 5) * 0.5 : 0;
                    faceDir(g.mesh, dirX + px2 * lean * 0.5, dirY + py2 * lean * 0.5);
                    if (isRace) g.mesh.rotateZ(-lean * 0.55);             // Kurvenlage
                    if (air > 0.02) {
                        // Der Trick läuft über den Sprung ab und ist am Ende sauber gelandet
                        const ud5 = g.mesh.userData;
                        if (g.trick === 'Backflip')      g.mesh.rotateX(-jp * Math.PI * 2);
                        else if (g.trick === '360°')     g.mesh.rotateY(jp * Math.PI * 2);
                        else if (g.trick === 'Drift')    g.mesh.rotateY(Math.sin(jp * Math.PI) * 1.5);
                        else if (g.trick === 'Big Air')  g.mesh.rotateX(-Math.sin(jp * Math.PI) * 0.5);
                        else                             g.mesh.rotateZ(Math.sin(jp * Math.PI) * 0.85);  // Grab
                        // Beine anziehen — sieht in der Luft deutlich besser aus
                        if (ud5.legL) { ud5.legL.rotation.x = -air * 1.1; ud5.legR.rotation.x = -air * 1.1; }
                        if (ud5.armL) { ud5.armL.rotation.z = air * 1.3; ud5.armR.rotation.z = -air * 1.3; }
                    } else {
                        const ud5 = g.mesh.userData;
                        if (ud5.legL) { ud5.legL.rotation.x = 0; ud5.legR.rotation.x = 0; }
                        if (ud5.armL) { ud5.armL.rotation.z = 0; ud5.armR.rotation.z = 0; }
                    }
                } else if (g.visitType === 'eisbahn') {
                    // ===== EISLAUFEN: Gäste gleiten wirklich auf der Eisfläche =====
                    if (g.mesh.userData.gear) g.mesh.userData.gear.visible = false;
                    if (g.mesh.userData.board) g.mesh.userData.board.visible = false;
                    const fx = g.frontX ?? 0, fy = g.frontY ?? 1;
                    const lane = 0.6 + (g.seed % 4) * 0.85;                  // Bahn-Radius
                    const dir = (g.seed % 2) ? 1 : -1;                       // Laufrichtung
                    const sp = 0.55 + (g.seed % 5) * 0.09;
                    const a = t * sp * dir + (g.seed % 17) * 0.37;
                    // Ellipse passend zur rechteckigen Bahn, leicht nach vorn versetzt
                    const ex = Math.cos(a) * lane * 1.5, ey = Math.sin(a) * lane;
                    // die Bahn kann gedreht stehen: Längsachse = lokales x des Gebäudes
                    const px2 = g.walkTo.gx + ex * fy + ey * fx;
                    const py2 = g.walkTo.gy - ex * fx + ey * fy;
                    const pos2 = wpTmp(px2, py2);
                    g.mesh.visible = true;
                    g.mesh.position.lerp(_tv.set(pos2.x, pos2.y + 0.2, pos2.z), 0.25);
                    // in Fahrtrichtung schauen + Kurvenlage
                    const ax2 = Math.cos(a + 0.25 * dir) * lane * 1.5, ay2 = Math.sin(a + 0.25 * dir) * lane;
                    const ah = wpTmp(g.walkTo.gx + ax2 * fy + ay2 * fx, g.walkTo.gy - ax2 * fx + ay2 * fy);
                    g.mesh.lookAt(ah.x, g.mesh.position.y, ah.z);
                    g.mesh.rotation.z = -dir * 0.16;
                    const ud2 = g.mesh.userData;
                    if (ud2.armL) {          // Arme schwingen beim Laufen
                        ud2.armL.rotation.x = Math.sin(t * 3.4 + g.seed) * 0.5;
                        ud2.armR.rotation.x = -Math.sin(t * 3.4 + g.seed) * 0.5;
                    }
                } else if (PARTY_TYPES.includes(g.visitType)) {
                    // ===== APRÈS-SKI: Ski ausziehen, direkt VOR der Hütte feiern =====
                    if (g.mesh.userData.gear) g.mesh.userData.gear.visible = false;   // Ski/Board abgelegt
                    if (g.mesh.userData.board) g.mesh.userData.board.visible = false;
                    // Sitz-/Stehplätze liegen auf der Terrasse VOR dem Eingang,
                    // nicht rundherum ums Haus. Vorderseite kommt aus dem Gebäude.
                    const fx = g.frontX ?? 0, fy = g.frontY ?? 1;
                    const sx3 = -fy, sy3 = fx;                               // seitliche Achse
                    const R = g.tgtR || 2.5;
                    const idx = g.seed % 24;
                    const row = Math.floor(idx / 6);                         // 4 Reihen à 6 Plätze
                    const col = idx % 6;
                    const jitterA = ((g.seed * 53) % 100) / 100 * 0.3 - 0.15;
                    const jitterB = ((g.seed * 37) % 100) / 100 * 0.3 - 0.15;
                    // vor dem Haus, aber mit klarem Abstand — sonst stecken
                    // die Gäste in der Fassade und sind nicht mehr zu sehen
                    // Direkt AN der Terrasse: knapp vor der Fassade, dichte
                    // Reihen — nicht mehr 20 Meter davor auf freiem Feld.
                    const fwd = R * 0.72 + 0.5 + row * 0.72 + jitterA * 0.5;
                    const side = (col - 2.5) * 0.72 + jitterB * 0.5;
                    const px2 = g.walkTo.gx + fx * fwd + sx3 * side;
                    const py2 = g.walkTo.gy + fy * fwd + sy3 * side;
                    const cx2 = g.walkTo.gx, cy2 = g.walkTo.gy;              // alle schauen zur Hütte
                    const pos2 = wpTmp(px2, py2);
                    // Gemeinsamer Takt für alle (Musik!), nur leicht versetzt -> Wellenbewegung
                    const beat = t * 5.5 + (g.seed % 7) * 0.28;
                    const hop = Math.abs(Math.sin(beat)) * 0.17;      // hüpfen zur Musik
                    g.mesh.visible = true;
                    g.mesh.position.lerp(_tv.set(pos2.x, pos2.y + GROUND_CLEAR + hop, pos2.z), 0.25);
                    // zur Gruppenmitte schauen (man steht im Kreis beisammen)
                    const mid = wpTmp(cx2, cy2);
                    g.mesh.lookAt(mid.x, g.mesh.position.y, mid.z);
                    g.mesh.rotation.z = Math.sin(beat * 0.5) * 0.14;  // schunkeln
                    // Arme hoch und mitwippen
                    const ud = g.mesh.userData;
                    if (ud.armL) {
                        const raise = -2.1 - Math.sin(beat) * 0.5;
                        ud.armL.rotation.z = -raise * 0.45; ud.armL.rotation.x = raise;
                        ud.armR.rotation.z = raise * 0.45;  ud.armR.rotation.x = raise + Math.sin(beat + 1) * 0.3;
                    }
                } else {
                    // Hotel/Chalet: erst an die Tür treten, dann hineingehen (verschwinden)
                    const atDoor = g.prog < 0.12;
                    if (atDoor) {
                        const f2 = g.prog / 0.12;
                        const px2 = g.walkTo.gx + (1 - f2) * 1.6, py2 = g.walkTo.gy + (1 - f2) * 1.6;
                        const pos2 = wpTmp(px2, py2); pos2.y += GROUND_CLEAR;
                        g.mesh.visible = true; g.mesh.position.lerp(pos2, 0.3);
                        const face = wpTmp(g.walkTo.gx, g.walkTo.gy);
                        g.mesh.lookAt(face.x, g.mesh.position.y, face.z);
                    } else g.mesh.visible = false;                          // drinnen: schläft/ruht
                }
                if (g.prog >= 1) {
                    // Besuch vorbei: Ausrüstung wieder anlegen, Arme normalisieren
                    const ud = g.mesh.userData;
                    if (ud.setSnowboard) ud.setSnowboard(!!g.isBoarder);
                    else if (ud.gear) ud.gear.visible = true;
                    if (ud.armL) { ud.armL.rotation.set(0, 0, 0); ud.armR.rotation.set(0, 0, 0); }
                    g.mesh.rotation.z = 0;
                    // Wichtig: der Gast plant von HIER aus weiter, nicht vom Tal
                    g.atPos = { gx: g.walkTo.gx, gy: g.walkTo.gy };
                    g.state = null; g.route = null; g.mesh.visible = true;
                }
                continue;
            }
            const r = g.route;
            // ohne Route gibt es nichts zu fahren (z. B. ein verwaister Zustand) – neu einplanen statt abzustürzen
            if (!r && (g.state === 'protest' || g.state === 'piste' || g.state === 'lift')) { g.state = null; g.prog = 0; continue; }
            // WÄCHTER: kommt ein Gast über längere Zeit nicht vom Fleck (kaputte
            // Route, Nullsegment, Rundungsfalle), wird er neu eingeplant statt
            // für immer an derselben Stelle zu stehen.
            if (Math.abs(g.prog - (g.lastProg ?? -1)) < 1e-6 && !g.classFollow && !(g._rest > 0)) {      // im Kurs wird beim Sammeln gewartet
                g.stuck = (g.stuck || 0) + dt;
                if (g.stuck > 6) { g.stuck = 0; leaveQueue(g); g.state = null; g.route = null; g.prog = 0; g.mesh.visible = true; continue; }
            } else g.stuck = 0;
            g.lastProg = g.prog;
            // Fortschritt entlang der aktuellen Route (Piste: Tempo ans Gefälle adaptiert)
            // Liftfahrt: schnellere Anlagen (Gondel, Pendelbahn) brauchen weniger
            // lange als ein Tellerlift — die Fahrtdauer richtet sich nach der Bauart.
            // Grundbedürfnisse drücken auf die Laune, das Gesicht zeigt es an.
            applyNeedPenalty(g, dt);
            if (g.sad) {
                const gripe = guestGripe(g);
                // im Lift bleiben beide Zeichen aus
                g.sad.visible = g.state !== 'lift' && !!gripe && !(g.mark && g.mark.visible);
                if (g.sad.visible) g.sad.material.opacity = 0.6 + Math.abs(Math.sin(t * 1.8)) * 0.3;
                g.gripe = gripe;
            }
            g.uphill = false;                        // wird unten ggf. neu gesetzt
            let spd = g.state === 'lift' ? (r.broken ? 0 : g.vLift * (r.rideSpeed || 1)) : g.vPiste, ownProg = false;
            if (g.state === 'piste' && r.path && r.path.length >= 2) {
                // Tempo in Kacheln je Sekunde nach Gefälle und Können (GuestSki.js), nicht mehr „Anteil der Piste je Sekunde“
                let inRun = null;
                if (r.runs && r.runs.length) {
                    const sH = arcAt(r, g.prog);
                    for (const rn of r.runs) if (sH >= rn.s0 - 1 && sH <= rn.s1 + 1) { inRun = rn; break; }
                }
                g.uphill = !!g._up;
                if (!g.classFollow && !g.walking) {
                    ownProg = true;
                    guestSki.traffic(g, i, r, guestPool);
                    const vRun = !inRun ? 0 : inRun.type === 'racecourse' ? 7.5 : COURSES[inRun.type] ? { sl: 6.5, gs: 8.5, dh: 11 }[COURSES[inRun.type].disc] : inRun.type === 'skitunnel' || inRun.type === 'skibridge' ? 4.5 : 6;
                    guestSki.advance(g, r, dt, vRun, !!r.rodel);
                } else if (g.classFollow) g.uphill = false;
                g._up = g.uphill;
            }
            // ===== MITFAHREN AM ZUGEWIESENEN FAHRZEUG =====
            // Sitzt der Gast an einem Bügel/Sessel/in einer Kabine, folgt er
            // exakt dessen Position — nicht mehr einer eigenen Interpolation.
            if (g.state === 'lift' && g.carrier && r.model?.seatPos) {
                const car = g.carrier;
                // Nach einem langen Bild (Hänger, Tab war im Hintergrund) kann das Fahrzeug die Bergstation schon
                // durchlaufen haben und wieder unten einsetzen – dann ist der Gast oben, nicht noch einmal unterwegs.
                if (g._lc !== car) { g._lc = car; g._la = car.along; g._mid = false; }
                const wrapped = car.along < g._la - 0.3;
                g._la = car.along;
                g.prog = wrapped ? 1 : Math.max(0, Math.min(1, car.along));
                if (wrapped) g._lc = null;
                // Mittelstation: ein Teil steigt aus, wenn dort eine Piste beginnt
                if (r.mid && !g.liftDown && !g._mid && !wrapped && g.prog >= r.mid.t && g.prog < r.mid.t + 0.08) {
                    g._mid = true;
                    if (Math.random() < MID.share && pistes.some(q => q.path && Math.hypot(q.path[0].gx - r.mid.gx, q.path[0].gy - r.mid.gy) < R_LINK)) {
                        const i5 = car.slots.indexOf(g); if (i5 >= 0) car.slots.splice(i5, 1);
                        g.carrier = null; g._lc = null; g.mesh.scale.set(1, 1, 1); g.mesh.visible = true; g.prog = 0;
                        const mp = wpTmp(r.mid.gx + 3.6 * Math.cos(r.mid.mesh.rotation.y), r.mid.gy - 3.6 * Math.sin(r.mid.mesh.rotation.y));
                        g.mesh.position.set(mp.x, mp.y + 0.06, mp.z); if (g._prevPos) g._prevPos.copy(g.mesh.position);
                        planNext(g, { gx: r.mid.gx, gy: r.mid.gy }, true, lifts, pistes);
                        continue;
                    }
                }
                if (g.prog < 0.985) {
                    r.model.seatPos(car, g.seatSlot || 0, _seatV);
                    g.mesh.position.copy(_seatV);
                    g.mesh.rotation.copy(car.mesh.rotation);
                    // Sitzt der Spieler selbst in dieser Kabine, stünden ihm die Mitfahrer direkt vor der Kamera
                    g.mesh.visible = !(skiRun && skiRun.cabinCar() === car);
                    // In Kabinen sind die Figuren auf Innenhöhe geschrumpft,
                    // damit sie WIRKLICH drinstehen und durch die Scheiben zu
                    // sehen sind. Sessel/Bügel bleiben unskaliert.
                    const sc5 = car.info.scale || 1;
                    g.mesh.scale.set(sc5, sc5, sc5);
                    // In der Kabine kein Hinweiszeichen — es würde durch die
                    // Verglasung hindurch schweben.
                    if (g.mark) g.mark.visible = false;
                    if (g.sad) g.sad.visible = false;
                    ridePose(g.mesh, g.isBoarder);
                    // Schlepplift ohne Schnee: der Gast verliert den Halt und
                    // stürzt unterwegs aus der Spur.
                    if (g.dragRisk && g.prog > 0.18) {
                        g.dragRisk = false;
                        const idx2 = car.slots.indexOf(g);
                        if (idx2 >= 0) car.slots.splice(idx2, 1);
                        g.carrier = null;
                        g.mesh.scale.set(1, 1, 1);
                        const gp = wpTmp(
                            routeBottom(r).gx + (routeTop(r).gx - routeBottom(r).gx) * g.prog,
                            routeBottom(r).gy + (routeTop(r).gy - routeBottom(r).gy) * g.prog);
                        g.mesh.position.set(gp.x, gp.y + 0.06, gp.z);
                        startFall(g, {
                            gx: routeBottom(r).gx + (routeTop(r).gx - routeBottom(r).gx) * g.prog,
                            gy: routeBottom(r).gy + (routeTop(r).gy - routeBottom(r).gy) * g.prog
                        });
                        continue;
                    }
                    continue;
                }
                // Bergstation erreicht: aussteigen
                const idx3 = car.slots.indexOf(g);
                if (idx3 >= 0) car.slots.splice(idx3, 1);
                g.carrier = null;
                g.mesh.scale.set(1, 1, 1);      // wieder normale Größe
                g.prog = 1;
            }
            // Kursteilnehmer bekommen ihre Position vom Lehrer vorgegeben —
            // sie dürfen sich NICHT zusätzlich selbst vorwärts bewegen,
            // sonst schert die Reihe auseinander.
            if (!g.classFollow && !ownProg) g.prog += dt * spd;
            if (g.prog >= 1 && !g.classFollow) {
                if (g.state === 'piste' && r.rodel) { money += RODEL_FEE; sim.revenue += RODEL_FEE; sim.dayRevenue += RODEL_FEE; }   // Schlittenverleih
                g.prog = 0;
                if (g.state === 'lift') {
                    // Ausgestiegen — je nach Fahrtrichtung oben oder unten
                    g.mesh.visible = true;
                    const wasDown = g.liftDown;
                    g.liftDown = false;
                    planNext(g, wasDown ? routeBottom(r) : routeTop(r), !wasDown, lifts, pistes);
                } else {
                    // Abfahrt beendet — unten neu einplanen
                    planNext(g, routeBottom(r), false, lifts, pistes);
                }
                continue;
            }
            const cur = g.route, p = g.prog;
            let gx, gy, dx, dy;
            if (g.state === 'piste' && cur.path && cur.path.length >= 2) {
                const fi = p * (cur.path.length - 1), i0 = Math.min(cur.path.length - 2, Math.floor(fi)), fr = fi - i0;
                const a = cur.path[i0], b = cur.path[i0 + 1];
                gx = a.gx + (b.gx - a.gx) * fr; gy = a.gy + (b.gy - a.gy) * fr;
                dx = b.gx - a.gx; dy = b.gy - a.gy;
            } else {
                // Lift: Tal->Gipfel ; synthetische Piste: Gipfel->Tal
                const top = routeTop(cur), bot = routeBottom(cur);
                // Lift: normal Tal->Gipfel, bei Talfahrt umgekehrt.
                // Synthetische Piste: immer Gipfel->Tal.
                const upRide = g.state === 'lift' && !g.liftDown;
                const from = g.state === 'lift' ? (upRide ? bot : top) : top;
                const to   = g.state === 'lift' ? (upRide ? top : bot) : bot;
                gx = from.gx + (to.gx - from.gx) * p;
                gy = from.gy + (to.gy - from.gy) * p;
                dx = to.gx - from.gx; dy = to.gy - from.gy;
            }
            const len = Math.hypot(dx, dy) || 1;
            const px = -dy / len, py = dx / len;
            // ===== ABZWEIGUNG AUF EINE ANDERE PISTE =====
            // Beginnt oder kreuzt unterwegs eine andere Abfahrt in der Nähe,
            // kann der Gast dorthin wechseln. So entsteht aus mehreren Pisten
            // ein echtes Netz statt lauter getrennter Einbahnstraßen.
            // ===== EINKEHREN AN DER PISTE =====
            // Steht direkt neben der Abfahrt eine Hütte oder Bar, kann der
            // Gast dort einkehren — muss aber nicht. Hunger und Durst erhöhen
            // die Wahrscheinlichkeit deutlich.
            if (g.state === 'piste' && g.prog > 0.08 && g.prog < 0.9 && !g.justAte && !g.classFollow && !g._run) {
                g.stopAcc = (g.stopAcc || 0) + dt;
                if (g.stopAcc > 1.5) {
                    g.stopAcc = 0;
                    const wpNow = wpTmp(gx, gy);
                    let near = null, nd2 = 7.5;
                    for (const b of placedBuildings) {
                        if (!PARTY_TYPES.includes(b.type)) continue;
                        const d2 = Math.hypot(b.mesh.position.x - wpNow.x, b.mesh.position.z - wpNow.z);
                        if (d2 < nd2) { nd2 = d2; near = b; }
                    }
                    if (near) {
                        const appetite = (g.hunger > 55 ? 0.5 : 0) + (g.thirst > 55 ? 0.45 : 0) + 0.1;
                        if (Math.random() < appetite) {
                            g.state = 'visit'; g.visitType = near.type; g.prog = 0;
                            g.visitT = 3 + Math.random() * 4;
                            g.justAte = true;                 // nicht sofort wieder
                            g.resumeRoute = r; g.resumeProg = g.prog;
                            const bp = near.mesh.position;
                            const gp2 = worldToGrid(bp.x, bp.z);
                            // Ziel des Besuchs festhalten: der Besuchszweig liest walkTo/walkFrom. Seit die meisten Gäste den
                            // Skipass mitbringen, sind viele nie zu Fuß gegangen und hatten kein walkTo – Absturz (Dez. 2026).
                            g.walkTo = { gx: gp2.gx, gy: gp2.gy }; g.walkFrom = { gx, gy }; g.walkLen = 1;
                            g.frontX = near.frontX ?? 0; g.frontY = near.frontY ?? 1; g.tgtR = near.radius || 2.5;
                            const wpv = wpTmp(gp2.gx, gp2.gy + 2.2);
                            g.mesh.position.set(wpv.x, wpv.y + 0.06, wpv.z);
                            ridePose(g.mesh, g.isBoarder);
                            const spend2 = ({ sterne: 35, skybar: 26, panorama: 20, bergrest: 14, apres: 14,
                                restaurant: 12, eisbahn: 12, huette: 8, partyzelt: 7, imbiss: 6 })[near.type] || 6;
                            money += spend2; sim.revenue += spend2; sim.dayRevenue += spend2;
                            g.spent += spend2;
                            g.hunger = 5; g.thirst = 10; g.mood = Math.min(100, g.mood + 12);
                            continue;
                        }
                    }
                }
            }
            if (g.state === 'piste' && g.prog > 0.12 && g.prog < 0.85 && !g._run && !g.classFollow) {      // nicht mitten in einer Anlage oder aus dem Kurs heraus
                g.branchAcc = (g.branchAcc || 0) + dt;
                if (g.branchAcc > 1.2) {
                    g.branchAcc = 0;
                    const here = { gx, gy };
                    const opts2 = [];
                    for (const alt of pistes) {
                        if (alt === r || !alt.path || alt.path.length < 2) continue;
                        // nächstliegenden Punkt der anderen Piste suchen
                        let bi = -1, bd = Infinity;
                        for (let k = 0; k < alt.path.length - 1; k++) {
                            const dd = dist2D(alt.path[k], here);
                            if (dd < bd) { bd = dd; bi = k; }
                        }
                        // nur abbiegen, wenn es dort auch noch bergab weitergeht
                        if (bd <= BRANCH_RADIUS && bi >= 0 && bi < alt.path.length - 2) {
                            opts2.push({ alt, at: bi / (alt.path.length - 1), d: bd });
                        }
                    }
                    if (opts2.length && Math.random() < 0.45) {
                        const pick2 = opts2[(Math.random() * opts2.length) | 0];
                        g.route = pick2.alt;
                        g.prog = pick2.at;
                        continue;
                    }
                }
            }
            // ===== STURZRISIKO =====
            // Erst HIER prüfen: gx/gy (die Unfallstelle) stehen zu diesem
            // Zeitpunkt fest. Vorher waren sie noch gar nicht berechnet — der
            // Zugriff hat das Spiel bei jedem Sturz zum Absturz gebracht.
            // Schlechter Pistenzustand und schwere Abfahrten erhöhen das Risiko.
            if (g.state === 'piste' && !g.hurt) {
                const groomBad = Math.max(0, (70 - sim.groom) / 70);      // 0 = top präpariert
                const hard = r.diff === 'black' ? 2.2 : r.diff === 'red' ? 1.4 : 1;
                // Auch auf perfekt präparierter Piste stürzt gelegentlich
                // jemand — der Sockel darf nicht zu klein sein.
                // Aktuelle Position merken — der Taktgeber oben braucht eine
                // gültige Unfallstelle, auch wenn er in einem anderen Bild feuert.
                g.lastGrid = { gx, gy };
                if (Math.random() < FALL_RATE * hard * (0.55 + groomBad * 1.3) * dt) {
                    startFall(g, { gx, gy });
                    continue;
                }
            }
            // ===== APERE STELLEN: ohne Schnee wird gelaufen statt gefahren =====
            const snowHere = g.state !== 'piste' || hasSnowAt(gx, gy);
            if (!snowHere) {
                g.walking = true;
                g.mood = Math.max(5, g.mood - dt * 1.8);    // Ärger über den fehlenden Schnee
                sim.satisfaction = Math.max(15, sim.satisfaction - dt * 0.08);
                // Gehtempo ist eine feste STRECKE pro Sekunde. Der Fortschritt
                // ist aber auf die GESAMTE Pistenlänge normiert — ohne diese
                // Umrechnung liefen die Gäste auf langen Pisten praktisch auf
                // der Stelle: die Beine schwangen, die Position stand.
                if (!r.lenTiles && r.path) {
                    let L2 = 0;
                    for (let k2 = 1; k2 < r.path.length; k2++) {
                        L2 += Math.hypot(r.path[k2].gx - r.path[k2 - 1].gx, r.path[k2].gy - r.path[k2 - 1].gy);
                    }
                    r.lenTiles = Math.max(4, L2);
                }
                const walkSpd = 1.1 / (r.lenTiles || 30);   // ~1,1 Kacheln pro Sekunde
                if (!g.classFollow) g.prog += dt * (ownProg ? walkSpd : walkSpd - spd);             // Fahranteil auf Gehtempo korrigieren (Kursteilnehmer führt der Lehrer)
                const bob = walkPose(g.mesh, t, g.off);     // Ski geschultert, Beine schwingen
                const wpos = wpTmp(gx, gy);
                g.mesh.position.lerp(_tv.set(wpos.x, wpos.y + 0.09 + bob, wpos.z), 0.3);
                faceDir(g.mesh, dx, dy);                    // stabile Blickrichtung, kein Umkippen
                continue;
            } else if (g.walking) {
                g.walking = false; g.v = 1;
                ridePose(g.mesh, g.isBoarder);              // wieder Schnee: anschnallen
            }
            // Im Lift: Gast sitzt IN der Gondel/im Sessel (besetzte Sitze zeigen ihn),
            // keine Figur mehr, die unter dem Seil herschwebt
            if (g.state === 'lift') {
                g.mesh.visible = false;
                const pos0 = wpTmp(gx, gy); g.mesh.position.copy(pos0); // Position tracken für nahtloses Aussteigen
                continue;
            }
            // ===== SCHWUNGRHYTHMUS =====
            // Die seitliche Spur folgt einer Sinuswelle. Dazu kommt die
            // Hoch-Tief-Bewegung: am Kurvenwechsel (sway ≈ 0) streckt sich der
            // Körper (Hochentlastung), am Scheitel (|sway| ≈ 1) taucht er in
            // die Beugung ab. Erst dieses Atmen macht den Schwung glaubwürdig.
            // Der freie Schwung, die Höhe über dem Schnee und die ganze Körperhaltung stehen in GuestSki.js. Hier wird nur noch
            // die feste Linie durch Anlagen bestimmt (`sway` = Kacheln quer zur Pistenmitte, null = frei fahren).
            let sway = null, runSide = 0;
            const onSled = !!r.rodel && !g.uphill;
            if (!onSled && g._sled) { g._sled = false; if (g.mesh.userData.sled) g.mesh.userData.sled.visible = false; ridePose(g.mesh, g.isBoarder); }
            // ===== DURCH DIE ANLAGE =====
            // Liegt auf dieser Piste eine Halfpipe, ein Funpark, Kicker oder
            // eine Rennstrecke im aktuellen Abschnitt, wird sie GENUTZT: die
            // Spur wechselt in die Anlage (Pipe-Walls, Sprung, Torlauf).
            let runLift = 0; g._run = null;
            if (g.state === 'piste' && !g.uphill && r.runs && r.runs.length && r.path) {
                if (!r.cum) { r.cum = [0]; for (let k = 1; k < r.path.length; k++) r.cum[k] = r.cum[k - 1] + Math.hypot(r.path[k].gx - r.path[k - 1].gx, r.path[k].gy - r.path[k - 1].gy); }
                const sHere = arcAt(r, g.prog);
                for (const rn of r.runs) {
                    if (sHere < rn.s0 - (rn.type === 'halfpipe' ? 3 : 0) || sHere > rn.s1 + (rn.type === 'halfpipe' ? 3 : 0)) continue;
                    const u = (sHere - rn.s0) / Math.max(1, rn.s1 - rn.s0);     // 0..1 durch die Anlage
                    g._run = { rn, u, air: 0, turn: 0 };
                    if (rn.type === 'halfpipe') {
                        // von Wall zu Wall (die Mulde ist im Gelände, der Boden
                        // trägt), oben an der Kante ein Trick in der Luft
                        // (auf den Rampen an beiden Enden wachsen Ausschlag und Sprünge erst mit den Wänden)
                        const al = sHere - rn.sMid, wl = pipeTp(Math.abs(al));
                        const ph = u * Math.PI * 2 * 2 + g.off;
                        sway = Math.sin(ph) * 3.1 * wl;
                        const air = Math.max(0, (Math.abs(Math.sin(ph)) - 0.66) / 0.34) * Math.max(0, Math.min(1, (wl - 0.7) / 0.3));
                        // Nicht jeder Hit ist gleich: an manchen Walls (je Gast und
                        // Wall zufällig, ~40 %) geht es RICHTIG hoch — 7 m über die
                        // Kante mit Double/Cork — sonst ein normaler Air (~3 m).
                        const wallIdx = Math.floor(ph / Math.PI);
                        const hs = Math.sin(wallIdx * 12.9898 + g.off * 78.233) * 43758.5453;
                        const huge = (hs - Math.floor(hs)) < 0.4;
                        runLift = Math.sin(air * Math.PI * 0.5) * (huge ? 2.2 : 1.1);   // Luft über der Kante (7 bzw. 3 Einheiten waren Flüge, keine Sprünge)
                        g._run.air = air; g._run.jp = Math.max(0, Math.min(1, ((((ph / Math.PI) % 1 + 1) % 1) * Math.PI - 0.7208) / 1.7)); g._run.big = true; g._run.huge = huge;
                        // Höhe aus der Schneeform (dieselbe Formel wie Schale und Spielfigur), nicht aus dem
                        // Gelände darunter – die Mulde ist absichtlich tiefer und breiter.
                        if (rn.strip) { const la = g.lat ?? sway; g._run.yOverride = pipeWorldY(rn.strip, al, la) + 0.05; runSide = (pipeWorldY(rn.strip, al, la + 0.25) - pipeWorldY(rn.strip, al, la - 0.25)) / (0.5 * tile); }
                    } else if (rn.type === 'racecourse') {
                        // Riesentorlauf: Schlangenlinie um die Tore (Tore alle
                        // ~3.3 Kacheln im Wechsel), tief in der Hocke, schnell
                        // Tore stehen (siehe makeRunDressing) bei z = −hl+2.5 + (i+0.5)/gates·(len−5.5),
                        // Seite (−1)^i, Versatz 1.7 — die Linie führt exakt durch jedes Tor.
                        const len = rn.s1 - rn.s0, gates = Math.max(4, Math.round(len / 14));
                        const uu = Math.max(0, Math.min(1, (u * len - 2.5) / (len - 5.5)));
                        const ph = Math.PI * uu * gates - Math.PI / 2;
                        sway = -2.6 * Math.cos(ph);                          // außen um die ÄUSSERE Torstange (bei 2.15) herum
                        g._run.turn = -Math.sin(ph);
                    } else if (COURSES[rn.type]) {
                        // Wettkampfstrecke: dieselbe Ideallinie wie im Modell (courseLine), Slalomfahrer räumen die Kippstangen ab
                        const cs = COURSES[rn.type], len = rn.s1 - rn.s0, nG = courseGateCount(rn.type);
                        const uu = Math.max(0, Math.min(1, (u * len - 5) / (len - 10)));
                        const lay = rn.layout || (rn.layout = courseLayout(rn.type, rn.bendA ? (z) => -rn.bendA(z) : null)), zc = (u - 0.5) * cs.len;
                        sway = -0.9 * lay.line(zc);                            // dieselbe Linie wie im Modell – samt Toren, die dem Pistenbogen folgen
                        g._run.turn = Math.max(-1, Math.min(1, (lay.line(zc + 0.6) - lay.line(zc - 0.6)) / 1.2 * lay.step / (Math.PI * cs.amp)));
                        const gk = Math.floor(uu * nG - 0.5);
                        if (gk !== g._gk) { g._gk = gk; if (cs.disc === 'sl' && gk >= 0 && gk < nG && rn.mesh.userData.knock) rn.mesh.userData.knock(gk, 0, 0.8); }
                    } else {
                        // Funpark/Kicker: die Schanzen sind im Gelände — hier nur
                        // gerade anfahren; Absprung dort, wo der Tisch abbricht
                        sway = Math.sin(g.off * 7) * 0.35;
                        // Absprungkanten (u 0..1) je Anlage — passend zu SCULPT; die
                        // Flugphase dauert ~4.5 Kacheln, unabhängig von der Anlagenlänge
                        const tables = (PARK[rn.type]?.jumps || []).map(jd => (jd[0] + 1) / 2);
                        // auf der glatten Schneeform fahren (sie liegt etwas über dem groben Gelände)
                        if (PARK[rn.type]) runLift += parkHeight(rn, gx + px * sway * 0.2, gy + py * sway * 0.2);
                        if (rn.type === 'race_dh') runLift += courseHeight(rn, gx, gy);
                        if (rn.type === 'skibridge') runLift += bridgeHeight(rn, gx + px * sway, gy + py * sway);
                        for (let q = 0; q < tables.length; q++) {
                            const tc = tables[q], flight = Math.min(4.5 / Math.max(6, rn.s1 - rn.s0), ((tables[q + 1] ?? 1) - tc) * 0.92);      // gelandet wird vor der nächsten Kante bzw. dem Ende
                            const j = (u - tc) / flight;             // 0 Absprung .. 1 Landung
                            if (j > 0 && j < 1) {
                                g._run.air = Math.sin(j * Math.PI); g._run.jp = j; g._run.big = rn.type === 'funpark_l' || rn.type === 'funpark';
                                // von der Kante weg fliegen: die Flugbahn beginnt auf Kantenhöhe, auch wenn der Schnee dahinter abbricht
                                runLift = Math.max(runLift, PARK[rn.type].jumps[q][1] * (1 - j)) + g._run.air * (rn.type === 'kicker' ? 1.5 : rn.type === 'funpark_l' ? 1.7 : 1.2);
                            }
                        }
                    }
                    if (!g._usedRun || g._usedRun !== rn) {          // einmal je Anlage: Laune-Bonus
                        g._usedRun = rn; g.mood = Math.min(100, g.mood + 6);
                    }
                    break;
                }
            }
            const R = g._run;
            if (onSled) {
                const ud3 = g.mesh.userData;
                if (!ud3.sled) { ud3.sled = makeSled(); ud3.sled.position.y = SLED_DROP / (g.mesh.scale.y || 1); g.mesh.add(ud3.sled); }
                if (!g._sled) { g._sled = true; ridePose(g.mesh, g.isBoarder); }
                ud3.sled.visible = true;
                if (ud3.gear) ud3.gear.visible = false;
                if (ud3.board) ud3.board.visible = false;
            }
            _skO.t = t; _skO.dt = dt; _skO.W = r.snowW || 2.6; _skO.sway = R ? sway : null; _skO.lift = runLift; _skO.y = R && R.yOverride != null ? R.yOverride : null;
            _skO.side = runSide; _skO.air = R ? R.air : 0; _skO.jp = R ? R.jp : 0; _skO.big = !!(R && R.big); _skO.huge = !!(R && R.huge);
            _skO.race = !!R && (R.rn.type === 'racecourse' || !!COURSES[R.rn.type]); _skO.cls = !!g.classFollow; _skO.sled = onSled; _skO.sledDrop = SLED_DROP;
            guestSki.place(g, r, _skO);
        }
        // ===== SCHRITTBEGRENZER ANWENDEN =====
        // Läuft nach ALLEN Zustandslogiken. Wer in diesem Bild zu weit
        // gesprungen ist, wird auf einen Schritt in Richtung Ziel
        // zurückgeholt — er läuft dann sichtbar dorthin.
        for (let i = 0; i < guestPool.length; i++) {
            const g = guestPool[i];
            if (!g.mesh.visible || !g._prevVisible) continue;      // Spawn / aus dem Hotel
            if (g.state === 'lift' || g.carrier) {                 // fährt mit
                if (jumpLog && g._prevState === 'lift' && g.state === 'lift') { const d = g.mesh.position.distanceTo(g._prevPos); if (d > 5) { jumpLog.n++; if (jumpLog.list.length < 80) jumpLog.list.push({ st: 'lift', kind: g.route && g.route.liftKind, d: +d.toFixed(1), prog: +(g.prog || 0).toFixed(3), car: !!g.carrier }); } }
                if (jumpLog) g._prevState = g.state;
                continue;
            }
            if (g._spawn) { g._spawn = false; continue; }
            if (g._run && g._run.air > 0.02) continue;              // in der Luft (Pipe/Kicker): hoher Sprung darf nicht gebremst werden
            const vmax = g.state === 'piste' ? MAX_SPEED.piste : MAX_SPEED.walk;
            const caught = clampStep(g.mesh, g._prevPos, vmax * dt);
            // Wer unterwegs eingefangen wurde, geht über den BODEN zum Ziel – die gerade Linie dorthin führte über Mulden durch
            // die Luft und unter Kuppen durch den Berg.
            if (caught && !g.hurt && !g._run && !(g.state === 'piste' && g._hi > 0.05)) { const m = g.mesh.position, gy0 = surfaceAt(m.x, m.z); if (m.y < gy0 || m.y > gy0 + 0.5) m.y = gy0 + 0.09; }
            if (caught && jumpLog && _jumpD > 3 + vmax * dt * 3) {
                jumpLog.n++;
                if (jumpLog.list.length < 80) jumpLog.list.push({ st: g.state, was: g._prevState, cls: !!g.classFollow, d: +_jumpD.toFixed(1), prog: +(g.prog || 0).toFixed(3) });
            }
            if (jumpLog) g._prevState = g.state;
        }
    };

    // ===== WARTESCHLANGE an der untersten Talstation =====
    // (Die frühere Deko-Warteschlange ist entfallen: an den Talstationen
    //  stehen jetzt die ECHTEN Gäste an, siehe planNext/joinLiftQueue.)
    const updateQueue = () => {};

    // ===== SONNE: weich auslaufende Scheibe mit Streulicht-Halo =====
    // Beide nutzen einen radialen Verlauf (Canvas-Textur) statt harter Kanten,
    // damit die Sonne nicht wie ein aufgeklebter Kreis wirkt.
    const radialTex = (stops) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const cx = cv.getContext('2d');
        const grd = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (const [p, c] of stops) grd.addColorStop(p, c);
        cx.fillStyle = grd; cx.fillRect(0, 0, 128, 128);
        const tx = new THREE.CanvasTexture(cv); tx.needsUpdate = true; return tx;
    };
    // Kern: innen fast weiß, nach außen weich ausblendend
    const discTex = radialTex([[0, 'rgba(255,255,250,1)'], [0.30, 'rgba(255,248,232,0.99)'],
                               [0.46, 'rgba(255,236,200,0.92)'], [0.60, 'rgba(255,222,172,0.62)'],
                               [0.74, 'rgba(255,206,150,0.28)'], [0.88, 'rgba(255,194,138,0.08)'],
                               [1, 'rgba(255,188,132,0)']]);
    const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(worldSpan * 0.16, worldSpan * 0.16),
        new THREE.MeshBasicMaterial({ map: discTex, transparent: true, opacity: 0.9, depthWrite: false,
            depthTest: true, fog: false, blending: THREE.AdditiveBlending }));
    scene.add(sunDisc);
    // Streulicht: großer, sehr weicher Schein rundherum
    // Mehr Stützstellen = weicherer Abfall. Mit nur vier Stopps sah man die
    // Übergänge als konzentrische Ringe.
    const haloTex = radialTex([[0, 'rgba(255,232,196,0.50)'], [0.14, 'rgba(255,220,178,0.34)'],
                               [0.28, 'rgba(255,208,160,0.21)'], [0.44, 'rgba(255,196,146,0.12)'],
                               [0.62, 'rgba(255,186,136,0.055)'], [0.80, 'rgba(255,178,128,0.02)'],
                               [1, 'rgba(255,172,122,0)']]);
    const sunHalo = new THREE.Mesh(new THREE.PlaneGeometry(worldSpan * 0.62, worldSpan * 0.62),
        new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0.5, depthWrite: false,
            depthTest: true, fog: false, blending: THREE.AdditiveBlending }));
    scene.add(sunHalo);
    // Strahlenkranz aus schmalen Dreiecken (Godrays-Andeutung)
    // ===== MOND =====
    // Steht der Sonne gegenüber, zieht mit ihr über den Himmel und wechselt
    // von Nacht zu Nacht die Phase — Neumond bis Vollmond in acht Spieltagen.
    // KEINE Sterne: feine helle Punkte am Himmel sind von den Schneeflocken
    // kaum zu unterscheiden und stiften mehr Verwirrung als Atmosphäre.
    const moon = makeMoon(worldSpan * 0.062);
    scene.add(moon.group);
    const _moonPos = new THREE.Vector3();
    // ===== STRAHLENKRANZ =====
    // Vorher: 16 exakt gleich breite, gleich lange Dreiecke mit harter Kante
    // und überall derselben Deckkraft — ein Comic-Stern, kein Sonnenlicht.
    // Echte Dämmerungsstrahlen sind wenige, unterschiedlich breite, weiche
    // Bänder, die nach aussen ausbleichen und sich waagerecht am Horizont
    // langziehen. Deshalb jetzt eine gemalte Textur statt Geometrie: nur so
    // lassen sich weiche Kanten und ein Abfall entlang der Strahlenlänge
    // überhaupt darstellen.
    const sunRaysTex = (() => {
        const S2 = 512, C = S2 / 2;
        const cv = document.createElement('canvas');
        cv.width = cv.height = S2;
        const c = cv.getContext('2d');
        c.clearRect(0, 0, S2, S2);
        c.globalCompositeOperation = 'lighter';
        // feste Pseudozufallsfolge — die Strahlen sollen nicht bei jedem
        // Spielstart anders stehen, aber untereinander ungleich sein
        let rs = 20240917;
        const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
        const NR = 9;                                   // wenige, dafür breite Bänder
        for (let i = 0; i < NR; i++) {
            // ungleichmässig verteilte Winkel: perfekte Symmetrie wirkt künstlich
            const a = (i / NR) * Math.PI * 2 + (rnd() - 0.5) * 0.55;
            const len = C * (0.45 + rnd() * 0.5);       // unterschiedlich lang
            const halfW = 0.035 + rnd() * 0.075;        // unterschiedlich breit
            const strength = 0.10 + rnd() * 0.16;
            // Weiche Kante durch gestapelte Streifen mit wachsender Breite
            // und fallender Deckkraft — ersetzt einen Weichzeichner, der
            // nicht überall verfügbar ist.
            const LAYERS = 6;
            for (let l = 0; l < LAYERS; l++) {
                const f = l / (LAYERS - 1);
                const wI = halfW * (0.25 + f * 1.9);
                const alpha = strength * (1 - f) * (1 - f) / LAYERS * 3.2;
                // Längsverlauf: innen hell, aussen auf Null
                const gx = Math.cos(a) * len, gy = Math.sin(a) * len;
                const grd = c.createLinearGradient(C, C, C + gx, C + gy);
                grd.addColorStop(0.00, 'rgba(255,236,200,' + (alpha * 0.9).toFixed(4) + ')');
                grd.addColorStop(0.18, 'rgba(255,222,170,' + alpha.toFixed(4) + ')');
                grd.addColorStop(0.55, 'rgba(255,198,142,' + (alpha * 0.45).toFixed(4) + ')');
                grd.addColorStop(1.00, 'rgba(255,180,120,0)');
                c.fillStyle = grd;
                c.beginPath();
                c.moveTo(C + Math.cos(a - wI) * C * 0.035, C + Math.sin(a - wI) * C * 0.035);
                c.lineTo(C + Math.cos(a - wI * 0.55) * len, C + Math.sin(a - wI * 0.55) * len);
                c.lineTo(C + Math.cos(a + wI * 0.55) * len, C + Math.sin(a + wI * 0.55) * len);
                c.lineTo(C + Math.cos(a + wI) * C * 0.035, C + Math.sin(a + wI) * C * 0.035);
                c.closePath();
                c.fill();
            }
        }
        // Der Kern muss die Strahlenansätze überdecken, sonst sieht man den
        // Sternmittelpunkt als harten Knoten.
        const core = c.createRadialGradient(C, C, 0, C, C, C * 0.30);
        core.addColorStop(0, 'rgba(255,240,210,0.55)');
        core.addColorStop(0.5, 'rgba(255,224,178,0.18)');
        core.addColorStop(1, 'rgba(255,210,160,0)');
        c.fillStyle = core; c.fillRect(0, 0, S2, S2);
        c.globalCompositeOperation = 'source-over';
        const tx = new THREE.CanvasTexture(cv);
        tx.anisotropy = 4; tx.needsUpdate = true;
        return tx;
    })();
    const sunRays = new THREE.Mesh(
        new THREE.PlaneGeometry(worldSpan * 0.95, worldSpan * 0.95),
        new THREE.MeshBasicMaterial({ map: sunRaysTex, transparent: true, opacity: 0,
            depthWrite: false, depthTest: true, fog: false,
            blending: THREE.AdditiveBlending }));
    sunRays.visible = false;
    scene.add(sunRays);

    // ===== TAG-/ABEND-ZYKLUS =====
    const dayBg = scene.background.clone();
    const eveBg = new THREE.Color(0x35496f);       // dämmriges Blau (heller als früher: die Nacht soll spielbar bleiben)
    const _moodLift = new THREE.Color(0x121c28), _moodLiftDusk = new THREE.Color(0x10262e), _moodLiftNight = new THREE.Color(0x0e1c3c);
    const _moodGain = new THREE.Color(0xfff8ee), _moodGainGold = new THREE.Color(0xffd9a0), _moodGainNight = new THREE.Color(0xdde6ff);
    let moodBloom = 0;                              // zusätzliches Glühen in Dämmerung und Nacht
    const daySun = new THREE.Color(0xfff2dc), eveSun = new THREE.Color(0xffb36b); // warmes Abendlicht
    const moonSun = new THREE.Color(0xbfd3f2);     // kühles Mondlicht für die Nacht
    // Sekunden pro voller Zyklus (Tag->Abend->Nacht->Tag). Früher 110 s: da dämmerte es
    // gefühlt ununterbrochen. Jetzt dauert ein Spieltag fünf Minuten, gut die Hälfte davon ist heller Tag.
    // ===== KAMERAFAHRTEN (Dez. 2026) =====
    // Kurze Filme im ECHTEN Gebiet: die Kamera fährt vorgegebene Einstellungen ab (Drehpunkt, Richtung, Neigung,
    // Abstand – jeweils Anfang und Ende), dazwischen wird hart geschnitten. Das HUD legt Breitbild-Balken und die
    // Textzeile darüber (`setOnCine`), die Simulation läuft weiter. `CINE` baut die Einstellungen aus dem, was im
    // Gebiet steht – eine neue Szene ist ein weiterer Eintrag dort. Bausteine für eine spätere Spielgeschichte.
    let cine = null, onCine = null;
    const cineCtx = () => {
        const sm = worldPosSmooth(RSX, RSY), bs = worldPosSmooth(BASE_GX, BASE_GY);
        return { sm, bs, az: Math.atan2(bs.x - sm.x, bs.z - sm.z), d: Math.hypot(bs.x - sm.x, bs.z - sm.z), S: worldSpan,
            lifts: guestRoutes.filter(r => r.kind === 'lift').map(r => ({ name: r.name, a: worldPosSmooth(r.bottom.gx, r.bottom.gy), b: worldPosSmooth(r.top.gx, r.top.gy) })),
            name: (level && level.name) || 'Das Gebiet', boss: null, demo: demoSpot(sm, bs) };
    };
    // VORGESCHMACK (Dez. 2026, Wunsch: „eine fertige Bahn, das soll Lust machen"): in der Ankunft steht für EINE
    // Einstellung eine fertige, laufende Bahn vom Ort Richtung Gipfel – nur das Modell, keine Route, kein Bauplatz,
    // nichts im Spielstand. `endCine` räumt sie wieder weg. Art nach Level: 6er-Sessel, 8er-Kabine, große Umlaufbahn.
    let demoLift = null;
    const demoSpot = (sm, bs) => {
        const li = level?.index ?? 0, kind = li >= 5 ? 'mega' : li >= 2 ? 'gondola8' : 'chair6';
        const d = Math.hypot(sm.x - bs.x, sm.z - bs.z) || 1, ux = (sm.x - bs.x) / d, uz = (sm.z - bs.z) / d;
        const len = Math.min(LIFT_PARAMS[kind].max * tile * 0.9, d * 0.82 - 14);
        if (!(len > 36)) return null;
        const a = { x: bs.x + ux * 14 - uz * 9, z: bs.z + uz * 14 + ux * 9 };
        return { kind, a, b: { x: a.x + ux * len, z: a.z + uz * len } };
    };
    const demoBuild = (dm) => {
        const g0 = worldToGrid(dm.a.x, dm.a.z), g1 = worldToGrid(dm.b.x, dm.b.z), samples = liftSamples(g0.gx, g0.gy, g1.gx, g1.gy);
        const A = new THREE.Vector3(dm.a.x, surfaceAt(dm.a.x, dm.a.z), dm.a.z), B = new THREE.Vector3(dm.b.x, surfaceAt(dm.b.x, dm.b.z), dm.b.z);
        const m = dm.kind === 'mega' ? makeMegaGondola(A, B, samples, { ...liftOpts }) : dm.kind === 'gondola8' ? makeGondola8(A, B, samples, liftOpts) : makeChairlift6(A, B, samples, liftOpts);
        scene.add(m.group); applyGlassEnv(m.group); m.group.visible = false;
        return m;
    };
    const demoClear = () => {
        if (!demoLift) return;
        scene.remove(demoLift.group);
        demoLift.group.traverse(o => { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
        demoLift = null;
    };
    // Die Betriebsleitung steht in ihrem BÜRO (Dez. 2026, Wunsch: keine Leute im Hintergrund): eine Kulisse hoch über dem
    // Ort – niemand läuft durchs Bild, durchs Fenster sieht man das Gebiet. Die Figur schaut zur Sonne (leicht schräg),
    // sonst ist das Gesicht im Gegenlicht schwarz. Büro und Figur sind nur in dieser einen Einstellung sichtbar.
    let bossFig = null, bossRoom = null, cineFov = 0;
    const BOSS_UP = 16;
    const bossSpot = (sm, bs) => ({ x: bs.x, z: bs.z, az: Math.atan2(sunDir.x, sunDir.z) + 0.3 });
    const mixP = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
    // TALFLUG (Dez. 2026, Wunsch: „einmal das ganze Tal fliegen und sagen, wo die Orte sind"): die Kamera fliegt über dem Fluss
    // die Talstraße entlang, den Blick schräg voraus zu Straße und Orten. Die Namen setzt das HUD aus `cineMarks` darüber.
    const valleyShot = (secs, text = '', sub = '') => {
        const V = world.valley; if (!V || !valTowns.length) return null;
        const P = valTowns.map(t => V.toAE(t.x, t.z)[0]), lo = Math.min(...P), hi = Math.max(...P), gate = V.toAE(...(valEntries[0]?.p || [0, 0]))[0];
        const s = V.peak ? V.peak.up : gate >= (lo + hi) / 2 ? 1 : -1, SP = V.peak, a0 = s > 0 ? lo - (SP ? 60 : 128) : hi + 128, a1 = s > 0 ? hi - (SP ? 130 : 96) : lo + 96, mid = (f) => valTowns.reduce((q, t) => q + f(V.toAE(t.x, t.z)), 0) / valTowns.length, eR = V.old ? 108 : Math.max(84, mid(([a]) => V.riverE(a))), eT = V.old ? 50 : mid(q => q[1]) - 10;      // Ende auf der Seite, wo die Straße zu dir abzweigt – oder vor dem Streitberg
        // Kamera und Blickpunkt gleiten je auf einer GERADEN hoch über dem Fluss: am Boden entlang gerechnet wackelte das Bild bei jeder Welle
        const Y = (a, e) => surfaceAt(...V.toXZ(a, e)), n = 24, F = Array.from({ length: n + 1 }, (_, i) => V.floorAt(a0 + (a1 - a0) * i / n) * hScale), f0 = F[0], f1 = F[n];
        let up = 58; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, y = f0 + (f1 - f0) * i / n; for (let e = eR - 22; e <= eR + 24; e += 8) up = Math.max(up, Y(a, e) + 16 - y); }
        const path = (u) => {
            const a = a0 + (a1 - a0) * u, y = f0 + (f1 - f0) * u, [ex, ez] = V.toXZ(a, eR), [lx, lz] = V.toXZ(a + s * 140, eT);
            return { eye: [ex, y + up, ez], look: [lx, y - 2, lz] };
        };
        const at = (u) => { const q = path(u).look; return { x: q[0], z: q[2], az: 0, pol: 1.2, dist: 70 }; };
        return { key: 'valley', secs, text, sub, path, marks: true, from: at(0), to: at(1) };
    };
    /** Der umkämpfte Gipfel am Talende: vom letzten Ort hinauf, dann halb um ihn herum. */
    const peakShot = (secs) => {
        const V = world.valley, K = V?.peak; if (!K || !peakMark) return null; const T = peakMark.position, H = T.y - V.floorAt(K.a - K.up * K.ra) * hScale, home = { x: 0, z: 0, az: 0, pol: 1.3, dist: 90 };
        const P = (a, e, h) => { const [x, z] = V.toXZ(a, e); return { x, y: Math.max(T.y + h, surfaceAt(x, z) + 14), z }; }, L = (dy) => ({ x: T.x, y: T.y + dy, z: T.z });
        const own = rivalGame.state.pk; return { key: 'peak', secs, text: K.name, sub: own > 0 ? 'Gehört dir.' : own < 0 ? 'Gehört Protzmann.' : 'Gehört noch niemandem.', from: home, to: home, eye: [P(K.a - K.up * 175, K.e + 26, -H * 0.42), P(K.a - K.up * 88, K.e + 16, 12)], look: [L(-H * 0.28), L(1)] };
    };
    /** Blick vom Tal hinüber zum Turm des Rivalen: im Ankunftsfilm ab dem zweiten Gebiet. */
    const rivalShot = (secs) => {
        if (!rivTower || !rivHubs.length) return null; const T = rivTower.position, V = world.valley, [ta, te] = V.toAE(T.x, T.z), P = (a, e, h) => { const [x, z] = V.toXZ(a, e); return { x, y: Math.max(T.y + h, rivHubs[0].site.userData.clearY?.({ x, z }, { x, z }) ?? -1e9, surfaceAt(x, z) + 14), z }; };
        const home = { x: 0, z: 0, az: 0, pol: 1.3, dist: 90 }, L = (dy) => ({ x: T.x, y: T.y + dy, z: T.z });
        return { key: 'rival', secs, text: rivalGame.view()?.resort || 'Gegenüber', sub: 'Gipfelgold AG', from: home, to: home, eye: [P(ta - 58, te - 72, 34), P(ta + 26, te - 56, 27)], look: [L(5), L(7)] };
    };
    /** Ortsschilder zur laufenden Einstellung: Lage im Bild (0…1) und Sichtbarkeit – das HUD fragt sie je Bild ab. */
    const _mk = new THREE.Vector3();
    const cineMarks = () => {
        const sh = cine && cine.shots[cine.i]; if (!sh || !sh.marks) return null;
        camera.updateMatrixWorld();
        return valTowns.map((t, i) => {
            const d = Math.hypot(t.x - camera.position.x, t.z - camera.position.z);
            _mk.set(t.x, (t.y ?? surfaceAt(t.x, t.z)) + 13, t.z).project(camera);
            const on = _mk.z < 1 && Math.abs(_mk.x) < 1.05 && Math.abs(_mk.y) < 1.05;
            return { i, name: t.name, kind: t.kind, label: t.label, x: (_mk.x + 1) / 2, y: (1 - _mk.y) / 2, k: on ? Math.max(0, Math.min(1, (300 - d) / 60)) * Math.max(0, Math.min(1, (d - 40) / 20)) : 0 };
        });
    };
    const CINE = {
        /** Fackelabfahrt aus der Nähe, solange sie läuft (Antippen des Funkspruchs). Ohne Musikwechsel, damit man das Feuerwerk hört. */
        torch: () => {
            let q = nightShow.watch(); if (!q) return null; const home = { x: 0, z: 0, az: 0, pol: 1.3, dist: 90 };
            return { shots: [{ secs: nightShow.left(), text: 'Fackelabfahrt', sub: 'Deine Skilehrer kommen ins Tal.', from: home, to: home, path: () => { q = nightShow.watch() || q; return q; } }] };
        },
        /** Feuerwerk über dem Ort: steht auf der Seite, wo der Blick frei ist, und zieht langsam vorbei. */
        party: () => {
            const v = villages.find(q => q.main) || villages[0]; if (!v || !nightShow.busy()) return null;
            const w = worldPosSmooth(v.gx, v.gy), y0 = surfaceAt(w.x, w.z), home = { x: 0, z: 0, az: 0, pol: 1.3, dist: 90 };
            const P = (a) => { let y = -1e9; for (let r = 20; r <= 62; r += 6) y = Math.max(y, surfaceAt(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r)); return { x: w.x + Math.cos(a) * 58, y: Math.max(y0 + 8, y + 7), z: w.z + Math.sin(a) * 58 }; };
            let a0 = 0, best = 1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, h = P(a).y + P(a + 0.45).y; if (h < best) { best = h; a0 = a; } }
            return { shots: [{ secs: 24, text: 'Feuerwerk', sub: 'Heute wird gefeiert.', from: home, to: home, eye: [P(a0), P(a0 + 0.45)], look: [{ x: w.x, y: y0 + 18, z: w.z }, { x: w.x, y: y0 + 19, z: w.z }] }] };
        },
        /** Talflug einzeln (Knopf in der Gebietsübersicht). */
        valley: () => { const v = valleyShot(24), q = peakShot(9); return v && { tape: 'gletscher', shots: q ? [v, q] : [v] }; },
        /** Ankunft in einem neuen Gebiet: vom Gipfel hinunter in den Ort. Tief und nah am Gelände – von weit oben wirkt es wie eine Karte. */
        // Die Einstellungen sind lang genug, dass die Betriebsleitung dazu spricht (Texte: `arrivalBrief` in World3D.jsx).
        // Zuerst die Betriebsleitung selbst im Ort, mit langer Brennweite (`fov`) – näher als `minDist` kommt die Kamera nicht.
        arrival: (c) => ({ tape: 'gletscher', boss: c.boss, demo: c.demo, shots: [
            ...(c.boss ? [{ secs: 8, text: c.name, fov: 27, boss: true,
                from: { x: c.boss.x, z: c.boss.z, az: c.boss.az + 0.28, pol: 1.45, dist: 14 }, to: { x: c.boss.x, z: c.boss.z, az: c.boss.az - 0.1, pol: 1.45, dist: 14 } }] : []),
            { key: 'hello', secs: 12, text: c.name, sub: 'Ein Berg, noch unberührt.',
                from: { ...c.sm, az: c.az + 0.9, pol: 1.44, dist: 120 }, to: { ...c.sm, az: c.az + 0.35, pol: 1.38, dist: 92 } },
            ...((v) => (v ? [v] : []))(valleyShot(22, 'Das Tal')),
            ...((v) => (v ? [v] : []))(peakShot(10.5)),
            ...((v) => (v ? [v] : []))(rivalShot(12.5)),
            c.demo ? ((dm) => { const az = Math.atan2(dm.a.x - dm.b.x, dm.a.z - dm.b.z), len = Math.hypot(dm.b.x - dm.a.x, dm.b.z - dm.a.z);
                return { key: 'news', secs: 11, text: 'So kann es hier bald aussehen.', demo: true,
                    from: { ...mixP(dm.a, dm.b, 0.04), az: az + 1.15, pol: 1.42, dist: 40 }, to: { ...mixP(dm.a, dm.b, Math.min(0.4, 70 / len)), az: az + 0.5, pol: 1.36, dist: 56 } }; })(c.demo)
            : { key: 'news', secs: 11, text: 'Kein Lift. Keine Piste. Nur Schnee.',
                // Talflug: die Kamera steht BERGSEITIG und schaut hinunter (talseitig füllte die Felswand das ganze Bild)
                from: { ...mixP(c.sm, c.bs, 0.4), az: c.az + Math.PI - 0.35, pol: 1.18, dist: 84 }, to: { ...mixP(c.sm, c.bs, 0.8), az: c.az + Math.PI + 0.1, pol: 1.3, dist: 62 } },
            { key: 'tasks', secs: 14, text: 'Hier fängt alles an.', sub: 'Bau die erste Bahn, eine Piste und eine Kasse.',
                from: { ...c.bs, az: c.az + 1.0, pol: 1.44, dist: 56 }, to: { ...c.bs, az: c.az + 0.35, pol: 1.47, dist: 38 } },
        ] }),
        /** Die erste Bahn steht: an der Talstation, dann die Trasse hinauf. */
        firstLift: (c) => {
            const L = c.lifts[c.lifts.length - 1]; if (!L) return null;
            const az = Math.atan2(L.a.x - L.b.x, L.a.z - L.b.z), len = Math.hypot(L.b.x - L.a.x, L.b.z - L.a.z);
            return { tape: 'kantenstrom', shots: [
                { secs: 7, text: L.name || 'Die erste Bahn', sub: 'Deine erste Bahn.',
                    from: { ...L.a, az: az + 1.3, pol: 1.38, dist: 44 }, to: { ...L.a, az: az + 0.5, pol: 1.42, dist: 30 } },
                { secs: 8, text: 'Jetzt geht es hinauf.',
                    from: { ...mixP(L.a, L.b, 0.15), az: az + 0.35, pol: 1.25, dist: Math.max(40, len * 0.5) }, to: { ...mixP(L.a, L.b, 0.85), az: az - 0.2, pol: 1.3, dist: Math.max(34, len * 0.38) } },
                { secs: 7, text: 'Die Gäste werden kommen.',
                    from: { ...L.b, az: az + Math.PI - 0.5, pol: 1.3, dist: Math.max(50, len * 0.6) }, to: { ...L.b, az: az + Math.PI + 0.1, pol: 1.36, dist: Math.max(40, len * 0.45) } },
            ] };
        },
        /** Blick hinüber zum Gebiet des Rivalen (Knopf im Feld „Protzmann" der Insel). */
        rival: () => {
            if (!rivTower || !rivHubs.length) return null;
            const T = rivTower.position, w = rivalGame.view(), q0 = w.site, home = { x: 0, z: 0, az: 0, pol: 1.3, dist: 90 };
            const d = Math.hypot(T.x, T.z) || 1, ix = -T.x / d, iz = -T.z / d, V = (x, y, z) => ({ x, y, z });
            const shots = [{ secs: 6.5, text: w.resort, sub: w.gone ? 'Geschlossen.' : 'Gipfelgold AG', from: home, to: home,
                eye: [V(T.x + ix * 62 - iz * 40, T.y + 20, T.z + iz * 62 + ix * 40), V(T.x + ix * 58 + iz * 26, T.y + 26, T.z + iz * 58 - ix * 26)], look: [V(T.x, T.y + 15, T.z), V(T.x, T.y + 13, T.z)] }];
            // je Standort seine neueste Bahn; beim ersten zwei, solange es der einzige ist
            const ls = rivHubs.flatMap((h, n) => { const k = h.site.userData.info().lifts; return h.site.userData.plan.lifts.slice(0, k).slice(rivalGame.state.hub > 1 ? -1 : -2).map(l => ({ l, n })); });
            ls.forEach(({ l, n }, i) => { const ux = (l.b.x - l.a.x) / l.len, uz = (l.b.z - l.a.z) / l.len, sg = (ix * -uz + iz * ux) > 0 ? 1 : -1, sx = -uz * sg, sz = ux * sg, m = (l.a.y + l.b.y) / 2;
                shots.push({ secs: 6.5, text: n ? (n === 1 ? 'Sein zweiter Standort.' : 'Der ganze Berg gehört ihm.') : i ? 'Und er baut weiter.' : 'Sein Gebiet', sub: q0.next && i === ls.length - 1 ? `Als Nächstes: ${q0.next}` : '', from: home, to: home,
                    eye: [V(l.a.x - ux * 14 + sx * 24, l.a.y + 12, l.a.z - uz * 14 + sz * 24), V(l.a.x + ux * l.len * 0.35 + sx * 40, m + 14, l.a.z + uz * l.len * 0.35 + sz * 40)], look: [V(l.a.x + ux * 14, l.a.y + 5, l.a.z + uz * 14), V(l.a.x + ux * l.len * 0.6, m + 4, l.a.z + uz * l.len * 0.6)] }); });
            for (const q of shots) { const y = Math.max(...rivHubs.map(h => h.site.userData.clearY(q.eye[0], q.eye[1]))); for (const e of q.eye) e.y = Math.max(e.y, y); }
            return { tape: 'chromgipfel', shots };
        },
        /** Gebiet geschafft: am Ort vorbei, dann der Blick hinauf zum Gipfel. */
        victory: (c) => ({ tape: 'jodeltape', shots: [
            { secs: 7, text: 'Geschafft.',
                from: { ...c.bs, az: c.az - 0.9, pol: 1.46, dist: 44 }, to: { ...c.bs, az: c.az - 0.2, pol: 1.42, dist: 64 } },
            { secs: 9, text: c.name, sub: 'Dein Berg. Dein Gebiet.',
                from: { ...mixP(c.sm, c.bs, 0.7), az: c.az + 0.5, pol: 1.4, dist: 90 }, to: { ...mixP(c.sm, c.bs, 0.5), az: c.az - 0.1, pol: 1.3, dist: 150 } },
        ] }),
        /** Rundflug über das, was der Spieler gebaut hat (Knopf „Kamerafahrt"). */
        tour: (c) => {
            const shots = [{ secs: 6.5, text: c.name,
                from: { ...mixP(c.sm, c.bs, 0.6), az: c.az + 0.7, pol: 1.36, dist: 150 }, to: { ...mixP(c.sm, c.bs, 0.65), az: c.az + 0.2, pol: 1.4, dist: 110 } }];
            { const v = valleyShot(15, 'Das Tal'); if (v) shots.push(v); const q = peakShot(8); if (q) shots.push(q); }
            const big = placedBuildings.filter(b => b.type !== 'lift' && b.rec && BUILD_DEFS[b.type]).sort((p, q) => (q.cost || 0) - (p.cost || 0)).slice(0, 2);
            c.lifts.slice(-3).forEach((L, i) => {
                const az = Math.atan2(L.a.x - L.b.x, L.a.z - L.b.z), len = Math.hypot(L.b.x - L.a.x, L.b.z - L.a.z), sg = i % 2 ? -1 : 1;
                shots.push({ secs: 6.5, text: L.name || 'Bahn',
                    from: { ...mixP(L.a, L.b, 0.1), az: az + sg * 0.9, pol: 1.36, dist: Math.max(34, len * 0.3) }, to: { ...mixP(L.a, L.b, 0.6), az: az + sg * 0.3, pol: 1.3, dist: Math.max(40, len * 0.42) } });
            });
            big.forEach((b, i) => {
                const sg = i % 2 ? -1 : 1, P = { x: b.rec.x, z: b.rec.z };
                let nm = null; try { const sel = selectables.find(q => Math.hypot(q.x - P.x, q.z - P.z) < 1.2); nm = sel ? infoFor(sel) : null; } catch { nm = null; }
                shots.push({ secs: 6, text: (nm && nm.name) || '',
                    from: { ...P, az: c.az + sg * 1.2, pol: 1.4, dist: 26 + (b.rec.r || 3) * 3 }, to: { ...P, az: c.az + sg * 0.4, pol: 1.34, dist: 20 + (b.rec.r || 3) * 3 } });
            });
            shots.push({ secs: 7, text: 'Dein Berg. Dein Gebiet.',
                from: { ...c.bs, az: c.az + 0.3, pol: 1.45, dist: 46 }, to: { ...mixP(c.sm, c.bs, 0.8), az: c.az - 0.3, pol: 1.34, dist: 120 } });
            return { tape: 'gletscher', shots };
        },
    };
    let cineBack = null;
    const cineTell = () => { if (onCine) { const sh = cine && cine.shots[cine.i]; onCine(cine ? { kind: cine.kind, tape: cine.tape, i: cine.i, n: cine.shots.length, key: sh.key || '', marks: !!sh.marks, text: sh.text || '', sub: sh.sub || '', secs: sh.secs } : null); } };
    const playCine = (kind) => {
        if (cine || !CINE[kind] || (skiRun && skiRun.active())) return false;
        const def = CINE[kind](cineCtx());
        if (!def || !def.shots.length) return false;
        cineBack = orbit.getState();
        cine = { kind, tape: def.tape, shots: def.shots, i: 0, t: 0, T: 0 };
        if (def.boss) {
            try {
                if (!bossFig) { bossFig = makeBoss(level && level.id); scene.add(bossFig); bossRoom = makeOffice(); scene.add(bossRoom); }
                bossFig.position.set(def.boss.x, surfaceAt(def.boss.x, def.boss.z) + BOSS_UP, def.boss.z); bossFig.rotation.y = def.boss.az; bossFig.visible = true;
                bossRoom.position.copy(bossFig.position); bossRoom.rotation.y = def.boss.az; bossRoom.visible = true;
            } catch (e) { console.warn('[Kamerafahrt] Figur der Betriebsleitung fehlt', e); }
        }
        if (def.demo) { try { demoLift = demoBuild(def.demo); } catch (e) { console.warn('[Kamerafahrt] Vorschau-Bahn fehlt', e); } }
        cineFov = camera.fov;
        orbit.setEnabled(false); cineTell();
        return true;
    };
    function endCine() {
        if (!cine) return;
        cine = null; orbit.setEnabled(true);
        if (bossFig) bossFig.visible = false;
        if (bossRoom) bossRoom.visible = false;
        demoClear();
        if (cineFov && camera.fov !== cineFov) { camera.fov = cineFov; camera.updateProjectionMatrix(); }
        if (cineBack) orbit.setState(cineBack);
        cineBack = null; cineTell();
    }
    function cineStep(dt) {
        const c = cine; c.dt = c.dt == null ? Math.min(dt, 0.05) : c.dt + (Math.min(dt, 0.5) - c.dt) * 0.15; dt = c.dt;      // geglätteter Takt: einzelne lange Bilder rucken nicht
        c.t += Math.min(dt, 0.5);
        if (c.t >= c.shots[c.i].secs) { c.i++; c.t = 0; if (c.i >= c.shots.length) { endCine(); return; } cineTell(); }
        c.T += Math.min(dt, 0.5);
        if (bossFig) { bossFig.visible = !!c.shots[c.i].boss; if (bossRoom) bossRoom.visible = bossFig.visible; if (bossFig.visible) bossFig.userData.wave(c.T); }
        if (demoLift) { demoLift.group.visible = !!c.shots[c.i].demo; if (demoLift.group.visible) demoLift.update(100 + c.T); }
        { const f = c.shots[c.i].fov || cineFov; if (f && camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } }
        const sh = c.shots[c.i], u = c.t / sh.secs, e = u * (0.35 + 0.65 * u * (3 - 2 * u)), a = sh.from, b = sh.to;      // ruhige Fahrt, zum Ende leicht auslaufend
        const k = Math.min(1, e);
        orbit.setState({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, az: a.az + (b.az - a.az) * k, pol: a.pol + (b.pol - a.pol) * k, dist: a.dist + (b.dist - a.dist) * k });
        if (sh.eye) {                                            // freie Kamera, auch jenseits der Kartenkante (Gebiet des Rivalen)
            const [p, q] = sh.eye, [m, n] = sh.look, x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k;
            camera.position.set(x, Math.max(p.y + (q.y - p.y) * k, surfaceAt(x, z) + 3.5), z);
            camera.lookAt(m.x + (n.x - m.x) * k, m.y + (n.y - m.y) * k, m.z + (n.z - m.z) * k);
        }
        if (sh.path) {                                           // Flug entlang einer Bahn: gleichmäßig, nur an beiden Enden sanft
            const E = 0.14, w = u < E ? u * u / (2 * E) : u > 1 - E ? 1 - E - (1 - u) * (1 - u) / (2 * E) : u - E / 2, q = sh.path(Math.max(0, Math.min(1, w / (1 - E))));
            camera.position.set(...q.eye); camera.lookAt(...q.look);
        }
        if (sh.boss && bossFig) {
            // Nahaufnahme: die Kamera steht direkt vor der Figur (näher, als die Orbit-Steuerung es zulässt). Der Blick zielt
            // auf Hüfthöhe, damit die Figur über der Sprecherkarte steht.
            const az = a.az + (b.az - a.az) * k, d = 3.9 - 0.6 * k, p = bossFig.position;
            const cx = p.x + Math.sin(az) * d, cz = p.z + Math.cos(az) * d;
            camera.position.set(cx, p.y + 0.95, cz);
            camera.lookAt(p.x, p.y + 0.56, p.z);
        }
    }

    const CYCLE = 300;
    // Nicht jeder Abend wird ein Postkarten-Sonnenuntergang: pro Zyklus wird
    // gewürfelt, ob es einen gibt und wie kräftig er ausfällt.
    const glowSun = new THREE.Color(0xff8b4a);     // tief glühendes Orange
    const sunsetBg = new THREE.Color(0xf0855c);    // warmer Abendhimmel
    // Wiederverwendete Farbobjekte (kein Neuanlegen je Frame)
    const _skyA = new THREE.Color(), _skyB = new THREE.Color(), _skyC = new THREE.Color();
    const _skyD = new THREE.Color(), _skyE = new THREE.Color(), _skyF = new THREE.Color();
    const _skyG = new THREE.Color(), _skyH = new THREE.Color(), _skyI = new THREE.Color();
    let lastCycle = -1, sunsetStrength = 0;
    const _raysV = new THREE.Vector3(), _raysW = new THREE.Color(1, 0.97, 0.9);
    let RAYS_K = 1.0;                                // Grundstärke der Sonnenstrahlen (__mtCam.rays)
    const oc0 = (c) => Math.max(0, Math.min(1, (c - 0.5) / 0.45));     // wie dicht die Decke ist (0 = locker, 1 = geschlossen)
    const applyDaylight = (t) => {
        // 1 = heller Tag, 0 = tiefe Dämmerung (nie ganz Nacht)
        // ===== TAGESVERLAUF MIT MITTAGS-PLATEAU =====
        // Eine reine Kosinuswelle verbringt überall gleich viel Zeit — Mittag
        // ist dann nur ein kurzer Moment und es dämmert gefühlt dauernd.
        // Der Rohwert wird deshalb gespreizt: oberhalb von 0.62 gilt voller
        // Tag, unterhalb von 0.10 Nacht, dazwischen liegt der Übergang.
        const rawDay = 0.5 + 0.5 * Math.cos((t / CYCLE) * Math.PI * 2);
        // Plateau ab 0.52 (vorher 0.62): gut die Hälfte des Zyklus ist voller Tag.
        const dayT = Math.max(0, Math.min(1, (rawDay - 0.15) / 0.40));   // Nacht unter 0,15 (bis Dez. 2026: 0,10) – etwas länger, für den Flutlichtbetrieb
        const day = dayT * dayT * (3 - 2 * dayT);      // weiches Ein-/Ausblenden
        dayNow = day;
        setValleyDay(day); setLiftDay(0.14 + 0.86 * day);          // Spiegelung der Bahnen folgt dem Tageslicht – sonst leuchtet Metall nachts
        // Neuer Zyklus -> neu auswürfeln (ca. jeder dritte Abend wird spektakulär)
        const cyc = Math.floor(t / CYCLE);
        if (cyc !== lastCycle) {
            lastCycle = cyc;
            sunsetStrength = Math.random() < 0.35 ? 0.55 + Math.random() * 0.45 : 0;
        }
        // Der Effekt wirkt nur in der Dämmerungsphase, am stärksten bei day≈0.35
        const dusk = Math.max(0, 1 - Math.abs(rawDay - 0.30) / 0.26);
        const glow = sunsetStrength * dusk;
        const dl = 0.3 + 0.7 * day;                // 0.3..1.0
        // ===== HELLERE NACHT =====
        // Früher blieb nachts nur ein schwaches, orangefarbenes Restlicht – Pisten und
        // Gebäude versanken im Dunkel. Jetzt übernimmt ein kühles Mondlicht, und das
        // Himmelslicht hellt die Schatten zusätzlich auf: man kann nachts weiterbauen.
        const deepNight = Math.max(0, Math.min(1, (0.30 - day) / 0.30));    // 1 = tiefe Nacht
        sun.intensity = 1.05 + 1.25 * day + glow * 0.5;
        sun.color.copy(eveSun).lerp(daySun, day);
        if (deepNight > 0) sun.color.lerp(moonSun, deepNight * 0.85);
        if (glow > 0) sun.color.lerp(glowSun, glow * 0.75);
        // ===== STIMMUNG =====
        // Die Farbabstimmung des Bildes folgt Tageszeit und Wetter. Am hellen Tag gelten die gewohnten Werte;
        // gegen Abend wird das Licht golden mit kühlen Schatten und mehr Kontrast, nachts kühl und gedämpft
        // (die warmen Fenster und Strahler stechen dann heraus), bei Schneefall flach und blass.
        if (gradePass) {
            const u = gradePass.uniforms, fall = Math.max(0, Math.min(1, weather.snowfall || 0));
            const gold = dusk * (0.5 + 0.5 * glow) * (1 - fall * 0.7);
            u.uContrast.value = 1.04 + 0.07 * gold + 0.03 * deepNight - 0.05 * fall;
            u.uSat.value = 0.94 + 0.09 * gold - 0.13 * deepNight - 0.12 * fall;
            u.uVignette.value = 0.16 + 0.1 * dusk + 0.14 * deepNight;
            u.uLift.value.copy(_moodLift).lerp(_moodLiftDusk, dusk * 0.6).lerp(_moodLiftNight, deepNight * 0.9);
            u.uGain.value.copy(_moodGain).lerp(_moodGainGold, gold).lerp(_moodGainNight, deepNight * 0.8);
            moodBloom = 0.1 * gold + 0.14 * deepNight;
        }
        hemiLight.intensity = 0.85 + 0.30 * (1 - day);
        ambientLight.intensity = 0.26 + 0.16 * (1 - day);
        sun.position.set(-worldSpan * 0.35, worldSpan * (0.25 + 0.6 * day), worldSpan * (0.5 - 0.4 * day));
        sunDir.copy(sun.position).normalize();
        // Tagessonne: steht dort, wo das Licht herkommt. Unterhalb von day≈0.55 zeigt
        // der Abschnitt „Sonnenscheibe + Strahlenkranz" die Abendsonne – bis dahin
        // ist die Tagessonne ausgeblendet, sonst stünden zwei Sonnen am Himmel.
        const orbFade = Math.max(0, Math.min(1, (day - 0.5) / 0.2));
        sunOrb.core.position.copy(sun.position).normalize().multiplyScalar(SUN_ORB_DIST);
        sunOrb.halo.position.copy(sunOrb.core.position);
        sunOrb.core.material.opacity = orbFade;
        sunOrb.halo.material.opacity = orbFade;
        sunOrb.core.visible = sunOrb.halo.visible = orbFade > 0.01;
        scene.background.copy(eveBg).lerp(dayBg, day);
        if (glow > 0) scene.background.lerp(sunsetBg, glow * 0.65);
        if (scene.fog) scene.fog.color.copy(scene.background);
        // ===== HIMMELSKUPPEL & KULISSE dem Tageslicht nachführen =====
        if (skyDome && skyDome.userData.setColors) {
            const zenith = _skyA.set(0x16406b).lerp(_skyB.set(0x3d79b4), day);
            const middle = _skyC.set(0x476890).lerp(_skyD.set(0x9ecbe8), day);
            const horiz  = _skyE.copy(scene.background).lerp(_skyF.set(0xe4eef6), 0.6 * day);
            if (glow > 0) {
                middle.lerp(_skyG.set(0xf4a06a), glow * 0.55);
                horiz.lerp(_skyH.set(0xffcb95), glow * 0.7);
            }
            // Bedeckter Himmel: bei dichter Wolkendecke wird er grau statt blau
            const oc = Math.max(0, Math.min(1, (cloudCover - 0.5) / 0.45));
            if (oc > 0) {
                const gl = 0.25 + 0.6 * day;
                zenith.lerp(_skyI.setRGB(0.52 * gl, 0.57 * gl, 0.63 * gl), oc * 0.75);
                middle.lerp(_skyI.setRGB(0.66 * gl, 0.7 * gl, 0.75 * gl), oc * 0.7);
            }
            skyDome.userData.setColors(zenith, middle, horiz);
            snowU.uHorizon.value.copy(horiz);            // ganz außen geht das Umland in diese Farbe über
            // Der Himmel spiegelt sich im Wasser
            if (water) water.userData.setEnv({ day, sunDir: sun.position, sunColor: sun.color, zenith: middle, horizon: horiz });
        } else if (water) {
            water.userData.setEnv({ day, sunDir: sun.position, sunColor: sun.color, horizon: scene.background });
        }
        // Kulisse voll beleuchten: Sonnenazimut, Tageszeit und Abendrot.
        // So glühen genau die Grate auf, die zur Sonne zeigen.
        // ===== NACHTBELEUCHTUNG DER ANLAGEN =====
        // `day` 1 = heller Tag, 0 = Nacht. Kabinenlicht und Blinkfeuer
        // blenden mit der Dunkelheit ein.
        {
            const dark = 1 - day;
            for (const g2 of nightLit) g2.userData.setNight(dark, t);
            if (ev && ev.comp) { setEventNight(dark); for (const k of venueKits) k.userData.update(t); }
            // Fahrzeuge: Pistenraupen und Rettungsheli schalten nachts ihre
            // Arbeits- und Suchscheinwerfer ein.
            // (Helis und Skidoos tragen sich beim Anlegen selbst in
            //  nightVehicles ein — siehe syncFleet)
            for (const v3 of nightVehicles) v3.userData.setNight(dark);
        }
        // Schneedecke: Sonnenstand und Lichtfarbe für Glitzern, Ausaperung der Sonnenhänge und den
        // Schattenton (tags kräftig blau, nachts kaum – das Mondlicht ist ohnehin kühl)
        snowU.uSunDirW.value.copy(sun.position).normalize();
        snowU.uSunCol.value.copy(sun.color).multiplyScalar(0.35 + 0.65 * day);
        // Schatten auf Schnee: am Tag kräftig blau (Himmelslicht) – der Kontrast zum warmen Sonnenschnee macht das Relief
        snowU.uShade.value.setRGB(1 - 0.42 * day, 1 - 0.17 * day, 1 + 0.2 * day);
        // ===== MOND =====
        // Gegenüber der Sonne, also gespiegelt an der Weltmitte, und etwas
        // höher, damit er nicht im Gelände klebt. `cyc` zählt die Spieltage:
        // acht Tage ergeben einen vollen Phasenzyklus.
        {
            const night = 1 - day;
            const sd = sun.position.clone().normalize();
            // Weiter draußen als das Umland (reicht bis 2,6 Kartenbreiten von der Mitte),
            // damit er hinter dessen Bergen untergehen kann.
            _moonPos.set(-sd.x, Math.abs(sd.y) * 0.42 + 0.40, -sd.z)
                    .normalize().multiplyScalar(worldSpan * 3.3);
            moon.setPhase((cyc % 8) / 8 + 0.06);
            moon.setLook(_moonPos, camera.position, night);
        }
        // Sonnenscheibe + Strahlenkranz am Horizont
        if (sunDisc) {
            // Es steht immer nur EINE Sonne am Himmel: die Abendsonne blendet in dem Maß ein,
            // wie die Tagessonne (sunOrb) geht – beide stehen in derselben Richtung, aber
            // verschieden weit weg, und lagen sonst je nach Kamerastand nebeneinander.
            // Und sie geht unter: in tiefer Nacht blieb sie bisher als orange Scheibe am
            // Horizont stehen, während gegenüber schon der Mond schien.
            const eveFade = (1 - orbFade) * (1 - deepNight);
            const show = (glow > 0.05 || day < 0.55) && eveFade > 0.02;
            sunDisc.visible = show;
            if (show) {
                sunDisc.position.copy(sun.position).multiplyScalar(0.82);
                sunDisc.lookAt(camera.position);
                const warm = 0.35 + glow * 0.65;
                // tief stehende Sonne wird größer und wärmer (atmosphärische Streuung)
                const low = 1 - Math.min(1, day * 1.6);
                // Refraktion drückt die tief stehende Sonne sichtbar flach.
                const sd6 = 0.75 + low * 0.5 + glow * 0.35;
                sunDisc.scale.set(sd6 * (1 + low * 0.10), sd6 * (1 - low * 0.14), 1);
                sunDisc.material.opacity = (0.55 + glow * 0.4) * eveFade;
                sunDisc.material.color.set(0xffffff).lerp(glowSun, warm * 0.55 + low * 0.25);
                sunHalo.visible = show;
                sunHalo.position.copy(sunDisc.position);
                sunHalo.quaternion.copy(sunDisc.quaternion);
                // Auch der Hof legt sich am Horizont breit — Streuung in der
                // dichten Luftschicht wirkt fast nur waagerecht.
                const sc6 = 0.7 + low * 0.6 + glow * 0.5;
                sunHalo.scale.set(sc6 * (1 + low * 0.55), sc6 * (1 - low * 0.20), 1);
                sunHalo.material.opacity = (0.14 + glow * 0.34) * eveFade;
                sunHalo.material.color.set(0xffe0b0).lerp(glowSun, warm * 0.7);
                // Strahlen drehen sich ganz langsam
                sunRays.visible = glow > 0.05;
                if (sunRays.visible) {
                    sunRays.position.copy(sunDisc.position);
                    sunRays.quaternion.copy(sunDisc.quaternion);
                    // Sehr langsame Drehung, dazu ein leichtes Atmen — starre
                    // Strahlen verraten sofort, dass es gemalt ist.
                    sunRays.rotateZ(t * 0.006);
                    // Tief stehendes Licht streut in der dichten Luft weit
                    // WAAGERECHT und kaum nach oben. Der Kranz wird deshalb
                    // in die Breite gezogen, je tiefer die Sonne steht.
                    const lowR = 1 - Math.min(1, day * 1.6);
                    const breathe = 1 + Math.sin(t * 0.23) * 0.05;
                    sunRays.scale.set((1.0 + lowR * 0.75) * breathe,
                                      (0.72 - lowR * 0.22) * breathe, 1);
                    sunRays.material.opacity = Math.min(0.34, glow * glow * 0.42 + glow * 0.08) * eveFade;
                    sunRays.material.color.copy(sunDisc.material.color);
                }
            } else { sunHalo.visible = false; sunRays.visible = false; }
        }
        // ===== WOLKENSCHICHT, ALPENGLÜHEN, SONNENSTRAHLEN =====
        {
            const dtS = skyLastT == null ? 1 : Math.max(0, Math.min(1, t - skyLastT)); skyLastT = t;
            const want = COVER[weather.phase && weather.phase.key] ?? 0.45;
            cloudCover += (want - cloudCover) * Math.min(1, dtS * 0.06);
            const u = cloudLayer.userData.uniforms;
            u.uCover.value = cloudCover;
            // mit dem Wind ziehen (wie die Haufenwolken) und langsam quellen
            const wv = (2.2 + (wind.strength || 0) * 7) * dtS;
            u.uOff.value.x -= (wind.x ?? 1) * wv; u.uOff.value.y -= (wind.z ?? 0) * wv;
            u.uTime.value += dtS;
            u.uSunDir.value.copy(sunDir);
            const br = 0.2 + 0.74 * day;                  // knapp unter der Glühschwelle – sonst blühen die Wolken zu weißen Flecken auf
            u.uLit.value.setRGB(br, br, br).lerp(_skyI.copy(sun.color).multiplyScalar(br), 0.25 + 0.45 * glow + 0.3 * (1 - day));
            u.uShadow.value.setRGB(0.6, 0.65, 0.73).multiplyScalar(0.26 + 0.7 * day);
            if (glow > 0) u.uShadow.value.lerp(_skyI.setRGB(0.55, 0.42, 0.5), glow * 0.5);
            u.uSunCol.value.copy(sun.color).multiplyScalar(day * (0.55 + 0.9 * glow) * (1 - 0.6 * oc0(cloudCover)));
            u.uHorizon.value.copy(snowU.uHorizon.value);
            const H = cloudLayer.userData.height;
            u.uFade.value = Math.max(0, Math.min(1, (H - camera.position.y) / (worldSpan * 0.08)));
            cloudLayer.visible = u.uFade.value > 0.01 && skyTier >= 1;      // auf der untersten Stufe nur die Haufenwolken
            // Alpenglühen: tief stehende Sonne färbt die hohen, ihr zugewandten Schneeflächen rosa-orange, die Täler liegen schon im Schatten
            const ag = Math.max(0, 1 - Math.abs(day - 0.28) / 0.3) * (0.35 + 0.65 * glow) * (1 - 0.75 * oc0(cloudCover));
            snowU.uAlpen.value.setRGB(1.0, 0.44, 0.42).multiplyScalar(ag * 0.38);
            // Sonnenstrahlen: nur wenn die Sonne vor der Kamera steht, tagsüber, kräftiger bei tiefer Sonne und lockeren Wolken
            let rs = 0;
            if (raysPass && raysOK && day > 0.03) {
                _raysV.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera);
                const off = Math.max(Math.abs(_raysV.x), Math.abs(_raysV.y));
                if (_raysV.z < 1 && off < 1.6) {
                    const onS = 1 - Math.max(0, Math.min(1, (off - 1.0) / 0.6));
                    const gaps = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, cloudCover));     // halb bewölkt = die schönsten Lücken
                    rs = onS * gaps * (0.45 + 0.75 * (1 - day) + 0.5 * glow) * (1 - 0.7 * Math.max(0, (weather.snowfall || 0) - 0.2));
                    raysPass.set(_raysV.x * 0.5 + 0.5, _raysV.y * 0.5 + 0.5, rs * RAYS_K, _skyI.copy(sun.color).lerp(_raysW, 0.4));
                }
            }
            if (raysPass) raysPass.enabled = rs > 0.01;
            // Lichtbahnen: bei aufgelockerter Decke, tagsüber, abends kräftiger
            {
                const broken = Math.max(0, Math.min(1, (cloudCover - 0.42) / 0.18)) * (1 - Math.max(0, Math.min(1, (cloudCover - 0.9) / 0.08)));
                const shS = day < 0.08 ? 0 : broken * (0.55 + 0.45 * (1 - day) + 0.4 * glow) * (1 - Math.max(0, (weather.snowfall || 0) - 0.25)) * u.uFade.value * SHAFT_K * 0.16 * (skyTier >= 3 ? 1 : 0);
                camera.getWorldDirection(_shFwd); _shFwd.y = 0; _shFwd.normalize();
                _shFocus.copy(camera.position).addScaledVector(_shFwd, worldSpan * 0.3);
                lightShafts.material.uniforms.uCol.value.copy(sun.color).lerp(_raysW, 0.35);
                lightShafts.userData.update({ dt: dtS, off: u.uOff.value, cover: cloudCover, sunDir, focus: _shFocus, strength: shS,
                    ground: (x, z) => (Math.abs(x) < half && Math.abs(z) < half) ? surfaceAt(x, z) : surround ? surround.userData.heightAt(x, z) : 0 });
            }
        }
        // Fenster leuchten abends stärker
        MATS.winGlow.emissiveIntensity = 0.06 + (1 - day) * 1.25;
        MATS.winGlow.color.setHex(0xffd27a).lerp(_winDay, Math.min(1, day * 1.3));        // am Tag spiegelndes Glas statt gelber Flächen
        // Flutlicht an den Pisten: ab Dämmerung an, tagsüber aus
        const night = Math.max(0, 1 - day * 1.4); // 0 am hellen Tag, ~1 in der Dämmerung
        for (const f of floodlights) {
            f.lampMat.emissiveIntensity = 0.2 + night * 2.2;
            if (f.glow) {
                // Strahler der Anlagen (Funpark, Halfpipe, Rennstrecke): Kegel nur als Hauch und erst bei Dunkelheit –
                // kräftig sahen sie aus wie gelbe Zelte
                const on = f.isFlood ? night > 0.35 : night > 0.12;
                f.glow.visible = on;
                if (on) f.glow.material.opacity = f.isFlood ? night * 0.07 : 0.12 + night * 0.3;
            }
        }
        return day;
    };

    /**
     * DIAMANTSTAUB: nach Neuschnee funkeln an klaren Tagen feine Eiskristalle in der Luft. Zwei Punktwolken rings
     * um die Kamera, die abwechselnd aufblitzen und langsam sinken; nur auf den höheren Qualitätsstufen und nur,
     * solange lockerer Neuschnee liegt, die Sonne scheint und es nicht schneit.
     */
    /**
     * ATMOSPHÄRE (Atmo3D.js): Talnebel – am Talboden am dichtesten, morgens, abends und bei Schneefall kräftiger, am
     * hellen Mittag nur ein Hauch – und Schneefahnen an den Gipfeln, sobald der Wind auffrischt (ab Qualitätsstufe 3).
     */
    // NEBELFETZEN (Mist3D.js, ab Stufe 3): kleine flaue Felder, die an den Hängen entstehen und mit dem Wind ziehen – am
    // meisten morgens und abends, bei Schneefall etwas mehr, nachts und bei Sturm kaum. `__mtCam.mist(0…1)` stellt sie fest.
    let mist = null, mistTest = null;
    const mistDir = new THREE.Vector3(), mistTint = new THREE.Color(), mistGlow = new THREE.Color();
    const updateMist = (t, relief) => {
        if (qTier < 3) { if (mist) mist.visible = false; return; }
        if (!mist) {
            mist = makeMist(() => {
                for (let k = 0; k < 12; k++) {
                    const gx = IN0 + 6 + Math.random() * (INS - 12), gy = IN0 + 6 + Math.random() * (INS - 12), y = yAtSmooth(gx, gy);
                    const h = (y - hazeY0) / relief;
                    if (h > 0.12 && h < 0.85) return { x: gx * tile - half, y: y + 9 + Math.random() * 14, z: gy * tile - half };
                }
                return null;
            });
            scene.add(mist);
        }
        const amt = mistTest ?? Math.min(1, (0.3 + 2.6 * dayNow * (1 - dayNow) + 0.5 * Math.min(1, weather.snowfall * 2)) * (0.15 + 0.85 * Math.min(1, dayNow * 3)) * Math.max(0.25, 1 - wind.strength * 0.9));
        mistDir.copy(sun.position).sub(sun.target.position).normalize();
        mistTint.setRGB(0.8, 0.85, 0.94).multiplyScalar(0.25 + 0.75 * dayNow);
        mistGlow.copy(sun.color).multiplyScalar(0.9 * dayNow);
        mist.userData.update(t, wind, amt, mistDir, mistTint, mistGlow);
    };
    const puffSun = new THREE.Vector3();
    let hazeY0 = null, plumeTest = null;   // plumeTest: feste Stärke zum Ausprobieren (`__mtCam.plume(0…1)`)
    const updateAtmo = (t, dt) => {
        if (hazeY0 == null) hazeY0 = worldPos(BASE_GX, BASE_GY).y;
        const relief = Math.max(20, (plumeSpots[0] ? plumeSpots[0].y : hazeY0 + 60) - hazeY0);
        // am dichtesten in der Dämmerung; nachts wenig, sonst verschluckt er die Lichter im Ort
        HAZE.v[0] = 0.0035 + 0.013 * 4 * dayNow * (1 - dayNow) + 0.003 * (1 - dayNow) + 0.012 * Math.min(1, weather.snowfall * 2);
        HAZE.v[1] = hazeY0;
        HAZE.v[2] = 1 / Math.max(5, relief * 0.09);
        HAZE.v[3] = 0.62;
        updateMist(t, relief);
        // Verwehungen: ab frischem Wind, in Böen kräftig; bei dichtem Schneefall sieht man sie kaum
        const blow = plumeTest ?? Math.max(0, Math.min(1.2, (wind.strength - 0.3) * 1.15 + (wind.gustF || 0) * 0.5)) * Math.max(0.35, 1 - weather.snowfall * 1.5) * (0.4 + 0.6 * dayNow);
        // Schneetreiben im Schneematerial: die Richtung wechselt nur bei Flaute, sonst schwenkte das ganze Muster um die Kartenmitte
        const spin = snowU.uSpin.value; spin.z += (Math.min(1, blow) - spin.z) * Math.min(1, dt * 0.9);
        if (spin.z < 0.03) { spin.x = wind.x; spin.y = wind.z; spin.w = 0; }
        spin.w += dt * (3.5 + 8 * spin.z);
        camera.updateMatrixWorld();
        stepPuffs(dt, { camera, day: dayNow, sunDir: puffSun.copy(sun.position).sub(sun.target.position).normalize(), sunCol: sun.color, blow, tier: qTier });
    };
    let diamond = null;
    const updateDiamondDust = (t) => {
        const want = qTier >= 3 ? Math.max(0, Math.min(1, ((weather.powder ?? 0.45) - 0.4) * 2.2)) * dayNow * Math.max(0, 1 - weather.snowfall * 4) : 0;
        if (want < 0.03) { if (diamond) for (const d of diamond) d.visible = false; return; }
        if (!diamond) {
            const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g2 = c.getContext('2d'), gr = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
                gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 32, 32);
                g2.fillRect(15, 2, 2, 28); g2.fillRect(2, 15, 28, 2); return new THREE.CanvasTexture(c); })();
            diamond = [0, 1].map((k) => {
                const N = 170, pos = new Float32Array(N * 3);
                for (let i = 0; i < N * 3; i++) pos[i] = Math.random();
                const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: k ? 0xfff4d6 : 0xdff0ff, size: 0.34, map: tex, transparent: true, opacity: 0,
                    depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true }));
                pts.frustumCulled = false; pts.renderOrder = 8; pts.userData.seed = pos.slice(); scene.add(pts); return pts;
            });
        }
        const R = 46, H = 22, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
        diamond.forEach((pts, k) => {
            pts.visible = true;
            const sd = pts.userData.seed, arr = pts.geometry.attributes.position.array, n = sd.length / 3;
            const wrap = (a, c, span) => c + ((((a - c) % span) + span * 1.5) % span) - span / 2;
            for (let i = 0; i < n; i++) {
                // feste Plätze im Raum (rund um die Kamera wiederholt), langsam sinkend und leicht treibend
                arr[i * 3] = wrap(sd[i * 3] * 2 * R + Math.sin(t * 0.3 + i) * 0.6, cx, 2 * R);
                arr[i * 3 + 1] = wrap(sd[i * 3 + 1] * H - t * (0.25 + (i % 5) * 0.05), cy - 3, H);
                arr[i * 3 + 2] = wrap(sd[i * 3 + 2] * 2 * R + Math.cos(t * 0.27 + i * 1.7) * 0.6, cz, 2 * R);
            }
            pts.geometry.attributes.position.needsUpdate = true;
            pts.material.opacity = want * (0.35 + 0.65 * Math.pow(Math.abs(Math.sin(t * (1.7 + k * 0.9) + k * 1.3)), 3));
        });
    };
    let raf=0; const clock=new THREE.Clock(); let lastT=0;
    let shadowTick = 0;
    let skipRender = false;   // nur beim Entwickeln: Bild auslassen, um die Rechenzeit je Bild zu messen
    if (import.meta.env.DEV && window.__mtCam) {   // nur beim Entwickeln: Tageszeit und Qualitätsstufe stellen
        Object.assign(window.__mtCam, { puffs: puffState, cineAt: (kind, i, u = 0.5) => { if (!cine) playCine(kind); if (!cine || !cine.shots[i]) return null; cine.i = i; cine.t = u * cine.shots[i].secs; cineTell(); cineStep(0); return cine.shots.length; }, cineEnd: () => endCine(), cineShot: (kind, i, u) => { const d = CINE[kind](cineCtx()), sh = d && d.shots[i]; if (!sh) return null; const a = sh.from, b = sh.to; orbit.setState({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, az: a.az + (b.az - a.az) * u, pol: a.pol + (b.pol - a.pol) * u, dist: a.dist + (b.dist - a.dist) * u }); return sh.text; }, wind, plume: (v) => { plumeTest = v; }, mist: (v) => { mistTest = v; return mist; }, clock, CYCLE, villages, guestRoutes, roadEntries, base: { gx: BASE_GX, gy: BASE_GY }, edge: { gx: EDGE_GX, gy: EDGE_GY }, summit: { gx: RSX, gy: RSY }, raycastTerrain: (x, y) => raycastTerrain(x, y),
            ski: () => skiRun,
            perf: () => PERF, treeFx: setTreeFx, lod: () => lod, updaters: () => updaters, guests: () => guestPool, villagesNow: () => villages, noRender: (v) => { skipRender = !!v; },
            railTune: () => RAIL_TUNE, railTry: (a, b, kind) => { const pr = railProfile(railPath([a, b]), kind, false); let run = 0, runs = []; for (const t of pr.types) { if (t === 't') run++; else if (run) { runs.push(run); run = 0; } } let dmin = 0, dmax = 0; pr.ys.forEach((y, i) => { dmin = Math.min(dmin, y - pr.gs[i]); dmax = Math.max(dmax, y - pr.gs[i]); }); return { n: pr.n, t: pr.tunnels, b: pr.bridges, runs, dmin: +dmin.toFixed(1), dmax: +dmax.toFixed(1) }; },
            setPass: (v) => { eco.skiPass = v; }, fair: () => ({ fair: fairPass(), demand: skiPassAttract(), protesters: sim.protesters || 0 }),
            rival: () => rivalGame, rivalTower: () => rivTower, rivalSite: (n = 0) => rivHubs[n] && rivHubs[n].site, valley: () => ({ entries: valEntries, towns: valTowns, V: world.valley }), rivalTowns: () => rivTowns, peakMark: () => peakMark, peakTo: (n, g) => peakTo(n, g), landPeak: () => LAND_P, peakFree: () => peakFree(), valDecor: () => valDecor?.userData, roadNet: () => rivNet, rivalTick: (dt) => rivalTick(dt), startDuel: (n = 1000) => startDuel(n),
            comp: () => ({ now: compNow(), day: sim.dayNo || 0, compDay: sim.compDay || 0, n: sim.compN || 0, won: sim.compWon || 0, ev: ev ? ev.key : null }), dropSki: (x, z) => dropSki({ x, z }), standUp: (n = 1) => { const b = placedBuildings.find(q => COURSES[q.type]); let k = 0; while (b && k < n && upgradeStand(b)) k++; return b ? b.mesh.userData.seats : null; }, compIn: (days) => { sim.compDay = (sim.dayNo || 0) + days; }, compN: (n) => { sim.compN = n; }, jumpUp: () => { const b = placedBuildings.find(q => q.type === 'skijump'); return b ? (jumpUpWhy(b) || upgradeJump(b)) : null; }, compTick: () => compTick(), dayAdd: (n = 1) => { sim.dayNo = (sim.dayNo || 0) + n; },
            walkers: () => _dbgWalkers, classes: () => skiClasses, classDbg: () => ({ schools: placedBuildings.filter(b => b.type === 'skischool').length, slots: [...classSlots.entries()], now: clock.getElapsedTime() }), land: () => landState(), landHash: () => { let h = 2166136261; for (let i = 0; i < landMap.length; i++) h = Math.imul(h ^ landMap[i], 16777619) >>> 0; return h; }, ownAllLand: () => ownAllLand(), buyLand: (i) => buyLand(i), cars: () => _dbgCars, radio: () => { radio.wait = 0; radioTick(0); }, sim: () => sim, event: (k) => { evWait = 0; if (k) { lastEvent = ''; ev = { def: EVENTS[k], left: EVENTS[k].secs, secs: EVENTS[k].secs }; ev.def.start(); } else eventTick(0.01); return ev && ev.def.name; }, eventStep: (dt) => eventTick(dt), getSave: () => getSave(), loadSave: (d) => loadSave(d), roads: () => ({ tiles: roadTiles, entries: roadEntries, discs: roadDiscs, lines: roadLines, lots: parkingLots }), breakLift: () => { const L = guestRoutes.find(r => r.kind === 'lift' && !r.broken); if (L && !breakdown) startBreakdown(L); return breakdown && { name: breakdown.L.name, phase: breakdown.phase }; }, runAt: (x, z, w) => skiRunAt(x, z, w), buildMid: (i, f) => buildMid(guestRoutes.filter(r => r.kind === 'lift')[i], f), lightPiste: (i) => { const rt = guestRoutes.filter(r => r.kind === 'piste')[i]; return rt && { cost: floodCost(rt), n: floodMasts(rt).length, ok: lightPiste(rt) !== false, lit: rt.lit, night: totalNight() }; }, air: () => airTraffic, show: () => nightShow, torches: () => startTorches(), party: () => partyFireworks(), heliSki: () => heliSki, heliDrop: () => heliDrop(), avaSaved: () => avaSaved, groomAt: (gx, gy, r) => groomAround(gx, gy, r), debris: () => avalanche && avalanche.lumps ? { all: avalanche.lumps.length, left: avalanche.lumps.filter(q => q.on).length, onPiste: pisteDebrisLeft(), pts: avalanche.pts } : null, airStep: (t, dt) => updateAir(t, dt), guards: () => { rebuildGuards(); return { nets: guards.nets, tris: guards.group.children.map(c => (c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count) / 3), pads: guestRoutes.reduce((n, r) => n + (r.model && r.model.masts ? r.model.masts.filter(m => m.pad).length : 0), 0) }; }, avaSearch: () => avaSearch, avaObj: () => avalanche, avaStep: (t, dt) => updateAvalanche(t, dt), avalanche: () => { const pts = planAvalanche(); if (pts) startAvalanche(pts); return pts && pts.length; }, avaState: () => avalanche && { t: avalanche.t, hit: avalanche.hit, result: avalanche.result }, removePiste: (i) => removePiste(guestRoutes.filter(r => r.kind === 'piste')[i]), removeLoipe: (i) => removeLoipe(loipen.list()[i]), eco: () => eco, breakStep: (t, dt) => updateBreakdowns(t, dt), breakState: () => breakdown && { phase: breakdown.phase, t: breakdown.t, broken: breakdown.L.broken },
            // Prüfhilfe: einen Gast an dieser Stelle verletzt hinlegen (braucht Gäste im Vorrat)
            terraform: (kind, gx, gy) => terraWhy(kind, gx, gy) || terraform(kind, gx, gy),      // Gelände formen (Prüfungen)
            jumps: (on = true) => { if (on && !jumpLog) jumpLog = { n: 0, list: [] }; const j = jumpLog; if (!on) jumpLog = null; return j; },
            hurt: (gx, gy) => { const g = guestPool.find(q => !q.hurt && q.mesh); if (!g) return false; const w = worldPosSmooth(gx, gy); g.mesh.position.copy(w); g._prevPos?.copy?.(w); g.mesh.visible = true; startFall(g, { gx, gy }); return true; },
            buildPiste: (pts, width) => { if (width) pisteWidth = width; return buildPistePath(pts); }, loipen: () => loipen, rodel: () => rodel,
            // Gäste und Anlagen vorspulen (Prüfungen): n Schritte zu je dt Sekunden; `each` wird nach jedem Schritt gerufen
            cats: () => catList || [],        // Zustand der Pistenraupen
            fastForward: (n, dt, each) => { let tt = clock.getElapsedTime(); for (let i = 0; i < n; i++) { tt += dt; for (const u of updaters) u(tt); updateGuests(tt, dt); loipen.update(dt, true); rodel.update(dt, 1); if (each) each(i); } clock.elapsedTime = tt; },   // die Uhr läuft mit: Fahrzeuge springen danach nicht zurück
            // Gebäude oder Anlage ohne Bauzeit hinstellen (Prüfungen)
            why: () => runFailReason,
            wearAll: (g = 0) => { for (const bed of pisteBeds) if (bed.groom && !bed.noWear) bed.groom.fill(g); },
            venue: (type, on = true, dark = 1) => { compCrowd(type, on, 'TEST'); setEventNight(dark); return venueKits.length; },
            placeWhy: (t, x, y) => placeWhy(t, x, y), loipeWhy: (a, b) => { const w0 = pisteWidth; pisteWidth = 'loipe'; const r = segmentWhy(a, b); pisteWidth = w0; return r; }, grade: (x, y) => gradeAt(x, y), ownLand: (x, y) => landOK(x, y), height: (x, y) => yAtSmooth(x, y) / hScale, buildDefs: () => BUILD_DEFS, gridN: () => gridSize, inner: () => ({ IN0, IN1 }),
            treesIn: () => { const o = []; for (const b of placedBuildings) { if (!b.mesh || !b.mesh.isObject3D) continue; const n = treesOn(footprintOf(b.mesh)).length; if (n) o.push([b.type, n]); } for (const rt of guestRoutes) if (rt.rm?.lift) { const e = [rt.bottom, rt.top].map(q => worldPosSmooth(q.gx, q.gy)); const n = treesOn(footprintOf(rt.rm.lift.group || rt.rm.lift, (x, z) => e.some(p => Math.hypot(p.x - x, p.z - z) < 9))).length; if (n) o.push(['bahn ' + rt.liftKind, n]); } if (rivTowns) { const n = treesOn(footprintOf(rivTowns)).length; if (n) o.push(['orte im tal', n]); } for (const v of scene.children) if (v.userData && v.userData.layout) { const n = treesOn(footprintOf(v)).length; if (n) o.push(['dorf', n]); } return o; }, defs: () => BUILD_DEFS, foot: (m) => footprintOf(m).size, pay: (n) => { money += n; },
            place: (type, gx, gy) => { try { return placeBuildingAt(type, { gx, gy }); } finally { for (const c of constructions) c.t = c.dur; } },
            placeSlow: (type, gx, gy) => placeBuildingAt(type, { gx, gy }), con: () => constructions,      // Baustelle ansehen: c.t setzen, c.dur groß
            // Lift ohne Dialog bauen (Prüfungen): Art, Tal- und Bergpunkt in Weltkoordinaten
            removeLift: (i = 0) => removeLift(guestRoutes.filter(r => r.kind === 'lift' && r.rm)[i]), liftAt: (gx, gy) => liftRouteAt(gx, gy),
            buildLift: (kind, ax, az, bx, bz) => { liftKind = kind; const g0 = worldToGrid(ax, az); try { return constructLift({ pt: new THREE.Vector3(ax, surfaceAt(ax, az), az), gx: g0.gx, gy: g0.gy }, new THREE.Vector3(bx, surfaceAt(bx, bz), bz), 0); } finally { for (const c of constructions) c.t = c.dur; } },   // Bauzeit überspringen
            quality: { get: () => qTier, set: (n) => { qTier = Math.max(0, Math.min(Q_MAX, n | 0)); applyQuality(); } },
            sky: () => ({ cover: cloudCover, layer: cloudLayer, rays: raysPass, alpen: snowU.uAlpen.value }),
            rays: (k) => { RAYS_K = k; }, cover: (c) => { cloudCover = c; }, glow: (v) => { sunsetStrength = v; }, shafts: (k) => { SHAFT_K = k; return lightShafts; }, treeNear: (k) => { treeNearK = k; } });
    }
    for (const g of guestPool) g.mesh.userData.lodFig = true;
    const lod = createLod(scene, camera, { guests: () => guestPool }); lodRef = lod;
    const PERF = { n: 0, sim: 0, draw: 0, calls: 0, tris: 0, log: 0, spikes: [] };      // Zeitmessung je Bild (Lastregler, Prüfen)
    const animate=()=>{
        const pf0 = performance.now();
        renderer.info.autoReset = false; renderer.info.reset();
        const t=clock.getElapsedTime();
        const rawDt=t-lastT;
        // Nie rückwärts: eine negative Zeitspanne ließe Gäste „vor" den Anfang ihrer Strecke laufen.
        const dt=Math.max(0, Math.min(0.1, rawDt)); lastT=t;
        qualityFrame(rawDt);   // Bildrate messen, Qualität bei Bedarf anpassen
        if (sun.castShadow && (++shadowTick % QUALITY[qTier].shEvery === 0)) sun.shadow.needsUpdate = true;
        playSeconds += dt;
        const dayNow = applyDaylight(t);
        if (clouds.userData.update) clouds.userData.update(dt, wind);
        // Wolken sind Himmelsschmuck: steigt die Kamera in ihre Höhe oder darüber,
        // blenden sie aus – sonst liegen sie im Überblick als weiße Flecken über dem Gebiet.
        for (const spr of clouds.children) {
            const k = Math.max(0, Math.min(1, (spr.position.y - camera.position.y) / (worldSpan * 0.05)));
            spr.material.opacity = (spr.userData.op || 0.55) * k;
            spr.visible = k > 0.01;
            // nachts nicht grellweiß vor dunklem Himmel, sondern gedämpft im Mondlicht
            spr.material.color.setScalar(0.30 + 0.70 * dayNow);
        }
        // Ökonomie: alle ~1s ein Tick, danach HUD aktualisieren
        sim.timeAcc += dt;
        if (sim.timeAcc >= 1) {
            const q0 = performance.now(); eventTick(sim.timeAcc); const q1 = performance.now(); radioTick(sim.timeAcc); const q2 = performance.now(); simTick(sim.timeAcc); const q3 = performance.now();
            sim.timeAcc = 0; emitStats(); const q4 = performance.now(); if (selectedSel && onSelect) onSelect(infoFor(selectedSel));
            if (PERF.log) PERF.tick = { ev: +(q1 - q0).toFixed(1), radio: +(q2 - q1).toFixed(1), sim: +(q3 - q2).toFixed(1), stats: +(q4 - q3).toFixed(1) };
        }
        const pfA = performance.now();
        updateGuests(t, dt);
        const pfB = performance.now();
        updateRescues(t, dt);
        updateBreakdowns(t, dt);
        updateAvalanche(t, dt); avaSearch.update(dt, t, 1 - dayNow);
        if (guardsDirty > 0 && !replaying && (guardsDirty -= dt) <= 0) { guardsDirty = 0; rebuildGuards(); }
        updateAir(t, dt);
        updateShow(dt);
        if (rivTower) { rivTower.userData.update(t); for (const h of rivHubs) h.site.userData.update(t, camera); }
        if (peakMark) peakMark.userData.update(t, camera);
        if (rivTowns) { rivNet.userData.update(t); rivTowns.userData.update(t, camera, !cine && !(skiRun && skiRun.active())); }
        if (cine) cineStep(dt); else if (!(skiRun && skiRun.active())) orbit.step();     // Kamerafahrt bzw. laufender Kameraflug
        updateFog();           // Dunst an Kartengröße und Zoom anpassen
        updateConstructions(dt);
        updateQueue(t);
        const pfC = performance.now();
        setCarrierView(camera.position);         // Sessel und Kabinen: nah ausführlich, fern als schlichte Form
        if (forest?.userData?.updateNear) forest.userData.updateNear(camera.position, TREE_NEAR_R[qTier] * treeNearK, rawDt);   // Bäume nahe der Kamera in feiner Form
        for (const u of updaters) u(t);
        const pfD = performance.now();
        loipen.update(dt, dayNow > 0.3);          // Langläufer: tagsüber unterwegs
        rodel.update(dt, dayNow);                 // Rodler: auch abends, dann mit Laternen
        // Der Spieler fährt selbst: Kamera hängt an der Figur. Erst NACH den Anlagen – in der Kabine
        // zählt deren Lage in diesem Bild, sonst hinge man eine Bildlänge hinterher.
        const pfE = performance.now();
        if (skiRun && skiRun.active()) skiRun.step(dt, t);
        const pfF = performance.now();
        if (skiRun && skiRun.active()) focusShadow(!(import.meta.env.DEV && window.__mtCam?.wideShadow) ? skiRun.where() : null, 0);
        else { const os = orbit.getState(); focusShadow(os, os.eff * 2.1); }
        if (water) water.userData.update(dt);     // Wellen und Strömung
        // ===== WIND: Böen treiben Schnee, Fahnen und Wipfel =====
        updateWind(t, dt);
        // Schneefall folgt dem Wetter: bei Föhn rieselt nichts, im Sturm dicht.
        const fall = weather.snowfall;
        snow.visible = fall > 0.02;
        snow.material.opacity = 0.16 + fall * 0.74;
        snow.material.size = 0.13 + fall * 0.09;      // kleine Flocken (0,24…0,54 wirkten nah wie Wattebäusche)
        const sp=snow.geometry.attributes.position;
        const halfSpan = worldSpan * 0.5;
        // sichtbare Flockenzahl skaliert mit der Schneefallstärke
        const active = Math.max(1, Math.round(sp.count * Math.min(1, 0.10 + fall * 1.05)));
        snow.geometry.setDrawRange(0, active);
        for(let i=0;i<active;i++){
            let y=sp.getY(i)-0.045*(1+wind.strength*0.5)*(0.6+fall);
            // seitlich verwehen, je nach Windrichtung und Stärke
            let x=sp.getX(i)+wind.x*dt*(2.5+wind.strength*9)+Math.sin(t*1.7+i)*0.012;
            let z=sp.getZ(i)+wind.z*dt*(2.5+wind.strength*9);
            if(y<0){ y=worldSpan*0.4; x=(Math.random()-0.5)*worldSpan; z=(Math.random()-0.5)*worldSpan; }
            if(x> halfSpan) x-=worldSpan; else if(x<-halfSpan) x+=worldSpan;
            if(z> halfSpan) z-=worldSpan; else if(z<-halfSpan) z+=worldSpan;
            sp.setXYZ(i,x,y,z);
        }
        sp.needsUpdate=true;
        updateDiamondDust(t);
        updateAtmo(t, dt);
        const pfG = performance.now();
        snowJobStep(false);
        lod.step(rawDt, false); FAR_LOD.load = lod.state().load;          // Lastausgleich: Kleinteile und ferne Gäste vereinfachen (Lod3D.js)
        const pf1 = performance.now();
        if (skipRender) { /* nur rechnen (Zeitmessung beim Entwickeln) */ }
        else if (composer) {
            snowU.uTime.value = t % 1000;
            if (gradePass) gradePass.uniforms.uTime.value = t;
            if (bloomPass && bloomPass.enabled) {
                // Nah am Gelände strahlten Schneekappen und Dächer als weiße Höfe aus. Das
                // Glühen nimmt deshalb mit der Nähe ab und ist erst im Überblick voll da.
                const far = Math.max(0, Math.min(1, (viewDistNow() - 26) / Math.max(1, worldSpan * 0.42 - 26)));
                bloomPass.strength = 0.09 + 0.25 * far + moodBloom;        // im Überblick 0.34 wie bisher; abends und nachts etwas mehr
                bloomPass.radius = 0.46 + 0.26 * far;
                bloomPass.threshold = 0.96 - 0.10 * far;
            }
            composer.render();
        } else {
            renderer.render(scene, camera);
        }
        { const pf2 = performance.now(); PERF.n++; PERF.sim += pf1 - pf0; PERF.draw += pf2 - pf1; PERF.calls = renderer.info.render.calls; PERF.tris = renderer.info.render.triangles;
          if (PERF.log) { const A = PERF.acc || (PERF.acc = { pre: 0, guests: 0, mid: 0, upd: 0, ski: 0, rest: 0, lod: 0 }); A.pre += pfA - pf0; A.guests += pfB - pfA; A.mid += pfC - pfB; A.upd += pfD - pfC; A.ski += pfF - pfE; A.rest += pfG - pfF; A.lod += pf1 - pfG; }
          if (PERF.log && pf1 - pf0 > PERF.log) PERF.spikes.push({ t: +t.toFixed(2), ms: +(pf1 - pf0).toFixed(1), pre: +(pfA - pf0).toFixed(1), guests: +(pfB - pfA).toFixed(1), mid: +(pfC - pfB).toFixed(1), upd: +(pfD - pfC).toFixed(1), ski: +(pfF - pfE).toFixed(1), rest: +(pfG - pfF).toFixed(1), lod: +(pf1 - pfG).toFixed(1) }); }
        raf=requestAnimationFrame(animate);
    };
    animate();

    // Fenstergröße geändert, Handy gedreht oder Adressleiste ein-/ausgeblendet
    const onResize = () => applySize();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    // ============================================================
    // INTERAKTIVES BAUEN: Raycast aufs Terrain, Ghost-Vorschau, Klick platziert
    // ============================================================
    /** Heliport für Rundflüge: Betonplatte mit gelbem H und Randmarkierung, kleines Abfertigungshäuschen, Windsack. */
    const makeHeliport = () => {
        const g = new THREE.Group();
        const conc = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.9 });
        const yel = new THREE.MeshStandardMaterial({ color: 0xf5c518, roughness: 0.7 });
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.3, 28), conc); pad.position.y = 0.15; pad.receiveShadow = true; g.add(pad);
        const ring = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.25, 36), yel); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.31; g.add(ring);
        for (const [x, z, w, d] of [[-0.7, 0, 0.32, 2.0], [0.7, 0, 0.32, 2.0], [0, 0, 1.4, 0.32]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), yel); b.position.set(x, 0.32, z); g.add(b); }
        const hut = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.3), new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.85 })); hut.position.set(-3.6, 0.65, 2.9); hut.castShadow = true; g.add(hut);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.6), new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.95 })); roof.position.set(-3.6, 1.38, 2.9); g.add(roof);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.36, 0.06), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 })); sign.position.set(-3.6, 1.05, 3.58); g.add(sign);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), conc); pole.position.set(3.7, 1.6, 3.0); g.add(pole);
        const sock = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8452c, roughness: 0.8, side: THREE.DoubleSide }));
        sock.rotation.z = Math.PI / 2; sock.position.set(4.2, 3.05, 3.0); g.add(sock);
        g.userData.padY = 0.32;
        return g;
    };
    /** Rundflug-Heli: der Rettungsheli in Blau-Weiß, ohne Bergesack. */
    const makeTourHeli = () => {
        const m = makeRescueHeli('tour');
        if (m.userData.victim) m.userData.victim.visible = false;
        if (m.userData.setWinch) m.userData.setWinch(0.05);
        m.scale.setScalar(0.9);
        return m;
    };
    const BUILD_DEFS = {
        chalet:     { cost: 40000,  r: 2.2, make: () => makeChalet({ w: 2.4, d: 2 }, 1) },
        hotel:      { cost: 180000, r: 3.2, make: () => makeHotelClass('standard') },
        restaurant: { cost: 60000,  r: 2.6, make: () => makeRestaurant() },
        ticket:     { cost: 29200,  r: 2.0, make: () => makeTicketOffice() },
        ticket_l:   { cost: 86000,  r: 4.2, make: () => makeTicketOffice('large') },
        snowcannon: { cost: 29200,  r: 1.2, make: () => makeSnowCannon() },
        funpark_s:  { cost: 90000,  r: 3.6, make: () => makeRunDressing('funpark_s', 7) },
        funpark:    { cost: 220000, r: 5.2, make: () => makeRunDressing('funpark', 10) },
        funpark_l:  { cost: 420000, r: 7.5, make: () => makeRunDressing('funpark_l', 14) },
        toilet:     { cost: 18000,  r: 1.6, make: () => makeToilet() },
        parking:    { cost: 12000,  r: 4.2, make: () => makeParking(8, 7) },
        parkgarage: { cost: 95000,  r: 5.6, make: () => makeParkingGarage(3, 12, 9) },
        // Katalog aus dem 2D-Spiel (Kosten aus buildings.js übernommen/angepasst)
        skischool:  { cost: 45000,  r: 2.2, make: () => makeSkiSchool() },
        skirental:  { cost: 38000,  r: 2.2, make: () => makeSkiRental() },
        shop:       { cost: 52000,  r: 2.2, make: () => makeShop() },
        imbiss:     { cost: 26000,  r: 1.8, make: () => makeImbiss() },
        busstop:    { cost: 15000,  r: 1.8, make: () => makeBusStop() },
        // Garagen für Pistenbär 300 (kompakt) und 500 (groß)
        garage:      { cost: 32500,  r: 2.6, make: () => makeSnowcatGarage(1, '300') },
        garage2:     { cost: 58000,  r: 3.4, make: () => makeSnowcatGarage(2, '300') },
        garage4:     { cost: 104000, r: 4.8, make: () => makeSnowcatGarage(4, '300') },
        garage5_1:   { cost: 52000,  r: 3.2, make: () => makeSnowcatGarage(1, '500') },
        garage5_2:   { cost: 92000,  r: 4.2, make: () => makeSnowcatGarage(2, '500') },
        garage5_4:   { cost: 168000, r: 5.8, make: () => makeSnowcatGarage(4, '500') },
        garage6_1:   { cost: 88000,  r: 3.6, make: () => makeSnowcatGarage(1, '600') },
        garage6_2:   { cost: 158000, r: 4.8, make: () => makeSnowcatGarage(2, '600') },
        garage6_4:   { cost: 290000, r: 6.6, make: () => makeSnowcatGarage(4, '600') },
        // ===== Restlicher 2D-Katalog (Kosten 1:1 aus buildings.js) =====
        // ===== SECHS HOTELSTUFEN, 25 bis 250 BETTEN =====
        hotel_pension:{ cost: 42000,  r: 2.4, make: () => makeHotelClass('pension') },
        hotel_budget: { cost: 97500,  r: 3.0, make: () => makeHotelClass('budget') },
        hotel_mid:    { cost: 227500, r: 3.4, make: () => makeHotelClass('mid') },
        hotel_resort: { cost: 380000, r: 4.0, make: () => makeHotelClass('resort') },
        hotel_lux:    { cost: 520000, r: 4.2, make: () => makeHotelClass('luxury') },
        hotel_mega:   { cost: 1900000, r: 9.6, make: () => makeMegaHotel() },
        chalet_s:     { cost: 130000, r: 2.2, make: () => makeChaletClass('small') },
        chalet_l:     { cost: 325000, r: 2.9, make: () => makeChaletClass('large') },
        chalet_lux:   { cost: 975000, r: 3.6, make: () => makeChaletClass('luxury') },
        huette:       { cost: 39000,  r: 2.2, make: () => makeGastro('huette') },
        bergrest:     { cost: 130000, r: 3.2, make: () => makeGastro('berg') },
        panorama:     { cost: 260000, r: 3.6, make: () => makeGastro('panorama') },
        sterne:       { cost: 520000, r: 3.4, make: () => makeGastro('sterne') },
        apres:        { cost: 65000,  r: 3.0, make: () => makeApresSkiBar() },
        partyzelt:    { cost: 16200,  r: 2.8, make: () => makePartyTent() },
        disco:        { cost: 325000, r: 3.6, make: () => makeDisco() },
        skybar:       { cost: 420000, r: 3.6, make: () => makeSkyBar() },
        souvenir:     { cost: 39000,  r: 2.0, make: () => makeShop() },
        medical:      { cost: 65000,  r: 2.2, make: () => makeMedicalStation() },
        hospital:     { cost: 325000, r: 4.4, make: () => makeHospital() },
        workshop:     { cost: 80000,  r: 3.0, make: () => makeWorkshop() },
        reservoir:    { cost: 97500,  r: 5.2, make: () => makeReservoir() },
        reservoir_l:  { cost: 420000, r: 11.5, make: () => makeBigReservoir() },
        kicker:       { cost: 18500,  r: 3.4,  make: () => makeRunDressing('kicker', 8) },
        halfpipe:     { cost: 186000, r: 6.5,  make: () => makeRunDressing('halfpipe', 20) },
        racecourse:   { cost: 340000, r: 10.0, make: () => makeRunDressing('racecourse', 84) },
        race_sl:      { cost: 240000, r: 6.0, make: () => makeCompCourse('race_sl') },
        race_gs:      { cost: 420000, r: 6.0, make: () => makeCompCourse('race_gs') },
        race_dh:      { cost: 680000, r: 6.0, make: () => makeCompCourse('race_dh') },
        cannon_s:     { cost: 9800,   r: 1.0, make: () => makeSnowCannon('small') },
        cannon_l:     { cost: 55200,  r: 1.6, make: () => makeSnowCannon('large') },
        sauna:        { cost: 195000, r: 2.6, make: () => makeSauna() },
        therme:       { cost: 2600000,r: 5.6, make: () => makeThermalBath() },
        eisbahn:      { cost: 975000, r: 7.5, make: () => makeIceRink() },
        biathlon:     { cost: 160000, r: BIATHLON_R, make: () => makeBiathlonRange() },
        paraglide:    { cost: 68000, r: LAUNCH_R, make: () => makeGliderLaunch() },
        heliport:     { cost: 260000, r: 4.6, make: () => makeHeliport() },
        skijump:      { cost: 620000, r: HILL.r, make: () => makeSkiJump() },
        skibridge:    { cost: 95000,  r: 2.4, make: () => makeSkiBridge() },
        skitunnel:    { cost: 160000, r: 2.6, make: () => makeSkiTunnel() },
        avaguard:     { cost: 140000, r: 5, steep: true, make: () => makeAvaGuard() },
        skywalk:      { cost: 320000, r: 3, high: true, fall: true, make: () => makeSkywalk() },
        heliski:      { cost: 380000, r: 4.6, make: () => makeHeliskiBase() },
        // Flugplatz: sehr groß und nur auf fast ebenem Grund (`flat`) – notfalls vorher mit den Gelände-Werkzeugen einebnen
        airport:      { cost: 4800000, r: 17, flat: true, make: () => makeAirport() }
    };
    let currentBuild = null;
    let ghost = null;
    let ghostRot = 0; // Planungs-Rotation (Q/E oder R drehen das Gebäude)
    /** Bauvorschau drehen (Tasten Q/E/R, am Handy der Dreh-Knopf in der Bestätigen-Leiste). */
    const rotateGhost = (step) => {
        if (!ghost || !step) return;
        ghostRot += step;
        ghost.rotation.y = ghostRot;
        // Beschneiungs-Sektor und Richtungspfeil drehen mit dem Modell mit
        if (snowRing) snowRing.rotation.y = ghostRot;
        if (dirArrow) dirArrow.rotation.y = ghostRot;
    };
    window.addEventListener('keydown', (e) => {
        if (!ghost) return;
        const k = e.key.toLowerCase();
        // Q/E drehen in beide Richtungen (so steht es auch im HUD), R zusätzlich
        // 90°-Schritte statt 22.5°: alles andere passt nicht auf eine
        // quadratische Parzelle und ragt über deren Kanten hinaus.
        rotateGhost(k === 'q' ? -Math.PI / 2 : (k === 'e' || k === 'r') ? Math.PI / 2 : 0);
    });
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let downX = 0, downY = 0;
    // ===== FINGER: Antippen von Kamerabewegung und Zwei-Finger-Gesten unterscheiden =====
    const touchIds = new Set();        // gerade aufliegende Finger
    let gestureSeen = false;           // in dieser Berührung lag zeitweise mehr als ein Finger auf
    let lastPointerType = 'mouse';
    const isTouchEvent = (e) => !!e && !!e.pointerType && e.pointerType !== 'mouse';
    /** Klick bzw. Antippen – also kein Ziehen der Kamera und keine Zwei-Finger-Geste. */
    const isTap = (e) => {
        if (e.__confirmed) return true;
        if (isTouchEvent(e) && gestureSeen) return false;
        return Math.hypot(e.clientX - downX, e.clientY - downY) <= (isTouchEvent(e) ? 10 : 5);
    };
    // ===== TIPPEN UND BESTÄTIGEN (Finger) =====
    // Mit der Maus sieht man die Vorschau schon beim Bewegen. Mit dem Finger gibt es
    // kein „Darüberfahren": das Antippen setzt deshalb nur die Vorschau samt Preis,
    // gebaut (oder abgerissen) wird erst nach der Bestätigung im HUD.
    let pending = null;                // {kind, pt, cost, ok, why, count, building}
    let onPending = null;
    let demolishMark = null;           // rote Scheibe über dem zum Abriss angetippten Gebäude
    const setPending = (p) => {
        pending = p;
        // Abriss vormerken: zeigen, WELCHES Gebäude gemeint ist
        if (demolishMark) { scene.remove(demolishMark); demolishMark.geometry.dispose(); demolishMark.material.dispose(); demolishMark = null; }
        if (p && (p.kind === 'demolish' || p.kind === 'flood') && (p.piste || p.lift || p.loipe)) {   // (Mittelstation: keine Linie)
            // zum Abriss vorgemerkte Piste oder Bahn: rote Linie über ihre ganze Länge
            const pts3 = p.lift ? [p.lift.rm.a, p.lift.rm.b].map(w => new THREE.Vector3(w.x, w.y + 1.2, w.z))
                : (p.piste ? p.piste.path : p.loipe.mid).map(q => { const w = worldPosSmooth(q.gx, q.gy); return new THREE.Vector3(w.x, w.y + 0.7, w.z); });
            demolishMark = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts3),
                new THREE.LineBasicMaterial({ color: p.kind === 'flood' ? 0xfcd34d : 0xff3b3b, depthTest: false, fog: false }));
            demolishMark.renderOrder = 999; demolishMark.frustumCulled = false;
            scene.add(demolishMark);
        }
        if (p && p.kind === 'demolish' && p.building) {
            const r = (p.building.rec?.r || 2) + 0.9;
            demolishMark = new THREE.Mesh(
                new THREE.CircleGeometry(r, 40),
                new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false, fog: false }));
            demolishMark.rotation.x = -Math.PI / 2;
            demolishMark.position.set(p.building.rec.x, p.building.mesh.position.y + 0.4, p.building.rec.z);
            demolishMark.renderOrder = 999;
            scene.add(demolishMark);
        }
        if (onPending) onPending(p ? { kind: p.kind, cost: p.cost || 0, ok: !!p.ok, why: p.why || '', count: p.count || 0, label: p.label || '' } : null);
    };

    // Straßen-Werkzeug (zwei Klicks: Start, Ende) — Gamer baut Straßen wie im 2D
    let roadMode = false;
    let roadStart = null;      // {gx, gy}
    let roadMarker = null;
    let roadPreview = null;
    const ROAD_COST_PER = 220; // € pro Kachel-Länge
    const endRoad = () => { roadMode = false; roadStart = null; if (roadMarker) { scene.remove(roadMarker); roadMarker = null; } if (roadPreview) { scene.remove(roadPreview); roadPreview.userData.dispose?.(); roadPreview = null; } showParcelGrid(false); };

    // Lift-Werkzeug
    let liftMode = false;
    let liftStart = null;      // {pt, gx, gy}
    let liftMarker = null;
    let liftPreview = null;
    let liftPreviewKey = '';
    /**
     * Baut eine transparente Vorschau der kompletten Liftanlage (Stationen,
     * Stützen, Seil, Kabinen) an der geplanten Stelle — grün = baubar,
     * rot = zu teuer. Wird nur neu erzeugt, wenn sich der Endpunkt ändert.
     */
    const buildLiftPreview = (start, end, ok) => {
        const key = `${Math.round(end.gx)}|${Math.round(end.gy)}|${liftKind}|${ok}`;
        if (key === liftPreviewKey && liftPreview) return;
        liftPreviewKey = key;
        if (liftPreview) { scene.remove(liftPreview); liftPreview = null; }
        const samples = liftSamples(start.gx, start.gy, end.gx, end.gy);
        const a = new THREE.Vector3(start.pt.x, start.pt.y, start.pt.z);
        const b = new THREE.Vector3(end.pt.x, end.pt.y, end.pt.z);
        const mk = (isRack(liftKind) || liftKind === 'train') ? railModel([start, end], liftKind, false)
            : liftKind === 'chair' ? makeChairlift(a, b, samples, liftOpts)
            : liftKind === 'chair2' ? makeChairlift2(a, b, samples, liftOpts)
            : liftKind === 'chair6' ? makeChairlift6(a, b, samples, liftOpts)
            : liftKind === 'chair8' ? makeChairlift8(a, b, samples, liftOpts)
            : liftKind === 'platter' ? makePlatterLift(a, b, samples, liftOpts)
            : liftKind === 'carpet' ? makeMagicCarpet(a, b, samples, liftOpts)
            : liftKind === 'tbar' ? makeSurfaceLift(a, b, samples, liftOpts)
            : liftKind === 'tram' ? makeAerialTram(a, b, samples, { ...liftOpts, neonAd: nextNeonAd() })
            : liftKind === 'tramxl' ? makeAerialTramXL(a, b, samples, { ...liftOpts, neonAd: nextNeonAd() })
            : liftKind === 'mega' ? makeMegaGondola(a, b, samples, { ...liftOpts, neonAd: nextNeonAd() })
            : liftKind === 'gondola4' ? makeGondola4(a, b, samples, liftOpts)
            : liftKind === 'gondola8' ? makeGondola8(a, b, samples, liftOpts)
            : makeLift(a, b, samples, { maxMast: 14, ...liftOpts });
        const g = mk.group || mk;
        // Alles durchsichtig einfärben (Geister-Optik)
        const tint = new THREE.Color(ok ? 0x66ff88 : 0xff5555);
        g.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = false; o.receiveShadow = false;
            o.material = new THREE.MeshBasicMaterial({
                color: tint, transparent: true, opacity: 0.42,
                depthWrite: false, side: THREE.DoubleSide
            });
        });
        liftPreview = g; scene.add(g);
    };
    let liftKind = 'gondola'; // 'gondola' | 'chair' | 'tbar' | 'tram'
    // Aus dem Baudialog übernommene Einstellungen für die NÄCHSTE Anlage
    let pendingLift = null;
    const liftBaseName = (kind) => ({
        gondola: 'Gondelbahn', gondola4: '4er-Gondelbahn', gondola8: 'Kabinenbahn', mega: 'Einseilumlaufbahn', tram: 'Pendelbahn', tramxl: 'Jumbo-Pendelbahn',
        chair: 'Sesselbahn', chair2: 'Sesselbahn', chair6: 'Sesselbahn', chair8: 'Sesselbahn',
        tbar: 'Schlepplift', platter: 'Tellerlift', carpet: 'Förderband', rack: 'Zahnradbahn', rack2: 'Zahnradbahn Express', train: 'Talbahn'
    }[kind] || 'Lift');
    /**
     * Trasse einer Schienenbahn entlang eines Wegs aus Rasterpunkten (rund einer je Kachel): Gleishöhe und Art jedes
     * Abschnitts. Das Gleis folgt dem Gelände nur geglättet – über Senken und Wasser wird es zur Brücke ('b'), durch
     * Buckel zum Tunnel ('t'), dazwischen liegt es auf dem Boden ('s': Einschnitt oder Damm). Ein Tunnel beginnt erst,
     * wo genug Berg über dem Gleis liegt, damit das Portal im Hang sitzt statt frei davor zu stehen. Mit `apply` wird
     * der Boden unter den 's'-Abschnitten auf Gleishöhe gebracht, sonst nur gerechnet (Vorschau).
     */
    const RAIL_TUNE = { w: 14, pass: 3, mix: 0.8, depth: 2.8, wide: 44, lift: -0.5 };
    const isRack = (k) => k === 'rack' || k === 'rack2';
    const railProfile = (path, kind, apply) => {
        const n = path.length - 1;
        const gs = path.map(q => yAtSmooth(q.gx, q.gy)), wet = path.map(q => lcAt(q.gx, q.gy) === 2);
        const W = kind === 'train' ? 18 : RAIL_TUNE.w;
        let ys = gs.slice();
        for (let pass = 0; pass < (kind === 'train' ? 3 : RAIL_TUNE.pass); pass++) {
            const nx = ys.slice();
            for (let i = 1; i < n; i++) { let a = 0, c = 0; for (let k = -W; k <= W; k++) { const j = Math.max(0, Math.min(n, i + k)); a += ys[j]; c++; } nx[i] = a / c; }
            ys = nx;
        }
        // Zahnradbahn: zum Teil zur geraden Rampe zwischen den Bahnhöfen ziehen – so geht sie durch Rücken hindurch
        // (Tunnel) und über Mulden hinweg (Viadukt), statt jeder Welle des Hangs zu folgen
        // (nur nach UNTEN: eine Rampe über einem durchhängenden Hang ergäbe ein einziges langes Viadukt)
        if (kind !== 'train') {
            const sm = (src, w) => src.map((_, i) => { let a = 0, c = 0; for (let k = -w; k <= w; k++) { a += src[Math.max(0, Math.min(n, i + k))]; c++; } return a / c; });
            const wide = sm(sm(gs, RAIL_TUNE.wide), RAIL_TUNE.wide);
            for (let i = 0; i <= n; i++) { const ramp = gs[0] + (gs[n] - gs[0]) * i / n; ys[i] = Math.min(ys[i], ys[i] + (ramp - ys[i]) * RAIL_TUNE.mix, wide[i] + RAIL_TUNE.lift); }
            ys = sm(ys, 3);
        }
        const PIN = Math.min(10, n * 0.2);
        for (let i = 0; i <= n; i++) {
            const e = Math.min(1, Math.min(i, n - i) / PIN), k = e * e * (3 - 2 * e);
            const endY = i < n / 2 ? gs[0] : gs[n];
            ys[i] = endY + (ys[i] - endY) * k + 0.12;
        }
        const types = ys.map((y, i) => (wet[i] ? 'b' : y - gs[i] < -RAIL_TUNE.depth ? 't' : y - gs[i] > 1.2 ? 'b' : 's'));
        // sehr kurze Tunnel und Brücken lohnen nicht: dort wird eingeschnitten bzw. aufgeschüttet
        for (let i = 0; i <= n;) {
            let j = i; while (j <= n && types[j] === types[i]) j++;
            if (types[i] !== 's' && j - i < (types[i] === 't' ? 7 : 4) && !wet.slice(i, j).some(Boolean)) for (let k = i; k < j; k++) types[k] = 's';
            i = j;
        }
        for (let i = 0; i < Math.min(7, n); i++) { types[i] = 's'; types[n - i] = 's'; }              // Bahnhöfe liegen immer offen
        if (apply) {
            const pos = terrain?.geometry?.attributes?.position, IN = 1.7, OUT = 4.6;
            // je Kachel den nächsten Gleispunkt merken, dann in einem Zug formen (Stempel überlappen sich sonst)
            const near = new Map();
            let bx0 = gridSize, by0 = gridSize, bx1 = 0, by1 = 0;
            for (let i = 0; i <= n; i++) {
                if (types[i] !== 's') continue;
                const q = path[i], open = 1;
                for (let gy = Math.max(1, Math.floor(q.gy - OUT)); gy <= Math.min(gridSize - 2, Math.ceil(q.gy + OUT)); gy++)
                    for (let gx = Math.max(1, Math.floor(q.gx - OUT)); gx <= Math.min(gridSize - 2, Math.ceil(q.gx + OUT)); gx++) {
                        const d = Math.hypot(gx - q.gx, gy - q.gy);
                        if (d > OUT) continue;
                        const vi = gy * gridSize + gx, old = near.get(vi);
                        if (!old || d < old.d) near.set(vi, { d, y: ys[i] - 0.3, open });
                    }
            }
            if (pos) for (const [vi, e] of near) {
                const gx = vi % gridSize, gy = (vi / gridSize) | 0;
                if (lcAt(gx, gy) === 2 || occAt(gx, gy) === OCC_BUILD) continue;
                const w = e.d <= IN ? 1 : 1 - (e.d - IN) / (OUT - IN), k = w * w * (3 - 2 * w) * e.open;
                const h = heightmap[vi], nh = h + (e.y / hScale - h) * k;
                heightmap[vi] = nh; pos.setY(vi, nh * hScale);
                if (gx < bx0) bx0 = gx; if (gx > bx1) bx1 = gx; if (gy < by0) by0 = gy; if (gy > by1) by1 = gy;
            }
            if (pos && bx1 >= bx0) {
                pos.needsUpdate = true;
                syncOuter(bx0, by0, bx1, by1);
                const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, rr = Math.max(bx1 - bx0, by1 - by0) / 2 + 3;
                for (const bed of pisteBeds) if (bed.reseat) bed.reseat(cx, cy, rr);
                if (forest?.userData?.reseat) forest.userData.reseat(cx, cy, rr);
                if (glacier?.userData?.reseat) glacier.userData.reseat(cx, cy, rr);
                recomputeTerrainNormals();
                reseatRoads(bx0, by0, bx1, by1);
            }
            for (let i = 0; i <= n; i++) gs[i] = yAtSmooth(path[i].gx, path[i].gy);       // Pfeiler und Portale stehen auf dem neuen Boden
        }
        return { ys, gs, types, tunnels: types.filter(t => t === 't').length, bridges: types.filter(t => t === 'b').length, n };
    };
    /** Weg aus Rasterpunkten für eine Bahn: gerade (zwei Punkte) oder als weiche Kurve durch mehrere. */
    const railPath = (ptsG) => {
        if (ptsG.length < 2) return [];
        const cv = new THREE.CatmullRomCurve3(ptsG.map(q => new THREE.Vector3(q.gx, 0, q.gy)), false, 'centripetal');
        let L = 0; for (let i = 1; i < ptsG.length; i++) L += Math.hypot(ptsG[i].gx - ptsG[i - 1].gx, ptsG[i].gy - ptsG[i - 1].gy);
        return cv.getSpacedPoints(Math.max(8, Math.round(L))).map(v => ({ gx: Math.max(1, Math.min(gridSize - 2, v.x)), gy: Math.max(1, Math.min(gridSize - 2, v.z)) }));
    };
    /** Modell einer Schienenbahn. Zahnradbahn: gerade, die tiefere Seite ist der Anfang. Talbahn: folgt den Punkten, ein Zug. */
    const railModel = (ptsG, kind, apply, color) => {
        let list = ptsG.slice();
        if (isRack(kind) && yAtSmooth(list[0].gx, list[0].gy) > yAtSmooth(list[list.length - 1].gx, list[list.length - 1].gy)) list.reverse();
        const path = railPath(list);
        const prof = railProfile(path, kind, apply);
        const pts3 = path.map((q, i) => new THREE.Vector3(q.gx * tile - half, prof.ys[i], q.gy * tile - half));
        const m = makeRailway(pts3, prof, { rack: isRack(kind), modern: kind === 'rack2', single: kind === 'train', color: color ?? undefined });
        m.prof = prof; m.path = path;
        return m;
    };
    /** Talbahn bauen: Punkte wie beim Pistenzeichnen, Kurven erlaubt. Keine Gäste-Route – sie wirkt über die Kennzahlen. */
    const RAIL_COST = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].gx - pts[i - 1].gx, pts[i].gy - pts[i - 1].gy); return Math.round((300000 + d * 3400) / 1000) * 1000; };
    const buildTrainPath = (rawPts) => {
        const pts = [];
        for (const q of rawPts) { const last = pts[pts.length - 1]; if (!last || Math.hypot(last.gx - q.gx, last.gy - q.gy) > 4) pts.push({ gx: q.gx, gy: q.gy }); }
        if (pts.length < 2) return null;
        clearForestAlongPath(railPath(pts).filter((_, i) => i % 3 === 0));
        const model = railModel(pts, 'train', true);
        scene.add(model.group); applyGlassEnv(model.group);
        updaters.push(model.update);
        for (const q of [pts[0], pts[pts.length - 1]]) addSelectable({ type: 'train', cost: RAIL_COST(pts), x: q.gx * tile - half, z: q.gy * tile - half, r: 3.0 });
        built.train++;
        if (onToast && !replaying) onToast('Talbahn gebaut' + (model.prof.tunnels ? ' · mit Tunnel' : '') + (model.prof.bridges ? ' · mit Brücke' : ''));
        return model;
    };
    const nextLiftName = (kind) => liftBaseName(kind) + ' ' + (built.lift + 1);
    // Lifttypen wie im 2D (LIFT_TYPES): Preise skaliert auf die 3D-Ökonomie
    /** Länge in Metern, wie sie dem Spieler gezeigt wird (30 Kacheln ≙ 100 m). */
    const liftMeters = (tiles) => Math.round(tiles / tile * (100 / 30) / 10) * 10;
    /** Zu lang für diese Liftart? Liefert dann den Hinweistext, sonst ''. Pendelbahnen haben keine Grenze. */
    const liftTooLong = (a, b) => {
        const max = (LIFT_PARAMS[liftKind] || {}).max;
        const len = Math.hypot(a.x - b.x, a.z - b.z) / tile;
        return max && len > max ? `zu lang: höchstens ${liftMeters(max)} m, gewählt ${liftMeters(len)} m` : '';
    };
    const liftCost = (a, b) => { const p = LIFT_PARAMS[liftKind]; return Math.round(p.base + a.distanceTo(b) * p.per); };

    // ===== PISTEN-WERKZEUG (Multi-Wegpunkt, wie im 2D) =====
    let pisteMode = false;
    let pisteLit = false;     // "Piste mit Flutlicht" gewählt?
    // Pistenbreiten (Flutlicht-Variante ist immer mittelbreit)
    // Pistenbreiten in Kacheln (Halbbreite des Schneebetts).
    // `xwide` = Talabfahrt/Autobahn: sehr breit, teurer, aber hohe Kapazität.
    const PISTE_WIDTHS = { narrow: 1.8, medium: 2.6, wide: 3.8, xwide: 5.6, rodel: RODEL_W };
    let pisteWidth = 'medium';
    let pistePts = [];        // gesetzte Wegpunkte {gx,gy}
    let pistePreview = null;  // Vorschau-Polyline
    const pisteDots = [];     // kleine Marker der gesetzten Punkte
    const piste = { total: 0, blue: 0, red: 0, black: 0 };
    let pisteNo = 0;                      // fortlaufende Pistennummer (wie im 2D)
    const pisteBeds = [];                 // {geo, grid} -> Schneebett folgt der Schneedecke
    // Nummernschild am Pistenende (anklickbar fürs Pisten-Infofeld)
    const addPisteSign = (at, no, diffHex) => {
        const grp = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), MATS.metal);
        post.position.y = 0.7; grp.add(post);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.08),
            new THREE.MeshStandardMaterial({ color: diffHex, roughness: 0.45 }));
        board.position.y = 1.7; grp.add(board);
        const label = makeTextSprite('Piste ' + no);
        label.position.set(0, 2.35, 0); label.scale.multiplyScalar(0.62); grp.add(label);
        const wp = worldPosSmooth(at.gx, at.gy); grp.position.copy(wp); scene.add(grp);
        return grp;
    };
    const PISTE_HEX = { blue: 0x3b82f6, red: 0xef4444, black: 0x111827 };
    const PISTE_RGB = { blue: [0.23, 0.51, 0.96], red: [0.94, 0.27, 0.27], black: [0.11, 0.11, 0.16] };
    // ===== PISTENBAND =====
    // Die präparierte Fläche einer Piste: ein schmales Netz knapp über dem Gelände, fünf Punkte
    // quer, etwa einer je Kachel längs. Wie es aussieht (frisch gewalzt mit Raupenbahnen und
    // Rillen, verspurt, ausgeapert, Farbe der Schwierigkeit), rechnet das Material aus dem
    // Zustand je Eckpunkt (makePisteMaterial in SnowSurface.js); repaintPisteBeds schreibt ihn fort.
    // (Früher gab es ein weißes Band und eine farbige Markierung als zwei Netze – beide mit
    //  verkehrtem Drehsinn, also von oben unsichtbar. Man sah Pisten nur an den Randstangen.)
    const pisteMat = makePisteMaterial(snowU);
    const BAND_ACROSS = [-1, -0.5, 0, 0.5, 1];
    const BAND_LIFT = 0.06;                 // so weit liegt das Band über dem Gelände
    // ===== KREUZUNGEN =====
    // Welche Kacheln gehören zu welcher Piste? Zwei Einträge je Kachel reichen, um „hier liegt noch eine
    // andere" zu erkennen. Daraus bekommt jeder Eckpunkt eines Bands seinen Kreuzungsanteil (aJoin), und eine
    // neue Piste weiß, ob sie auf einer anderen beginnt oder endet (dann läuft sie dort trichterförmig aus).
    let pisteCover = null;
    const coverAt = (gx, gy, selfId = 0) => {
        if (!pisteCover) return 0;
        const x = Math.round(gx), y = Math.round(gy);
        if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return 0;
        const a = pisteCover.o1[y * gridSize + x], b = pisteCover.o2[y * gridSize + x];
        return a !== 0 && (a !== selfId || b !== 0) ? 1 : 0;
    };
    const refreshPisteJoins = () => {
        guardsDirty = 0.6;
        const N = gridSize, o1 = new Int16Array(N * N), o2 = new Int16Array(N * N);
        const list = guestRoutes.filter(r => r.kind === 'piste' && r.path && r.path.length > 1 && r.bed);
        list.forEach((r, ri) => {
            const id = ri + 1, W = (r.snowW || PISTE_WIDTHS[r.width] || 3) * 0.95, R = Math.ceil(W);
            for (let k = 0; k < r.path.length - 1; k++) {
                const a = r.path[k], b = r.path[k + 1], n = Math.max(1, Math.round(Math.hypot(a.gx - b.gx, a.gy - b.gy)));
                for (let q = 0; q <= n; q++) {
                    const cx = a.gx + (b.gx - a.gx) * q / n, cy = a.gy + (b.gy - a.gy) * q / n;
                    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
                        const x = Math.round(cx) + dx, y = Math.round(cy) + dy;
                        if (x < 0 || y < 0 || x >= N || y >= N || Math.hypot(x - cx, y - cy) > W) continue;
                        const i = y * N + x;
                        if (o1[i] === 0 || o1[i] === id) o1[i] = id; else if (o2[i] === 0) o2[i] = id;
                    }
                }
            }
        });
        pisteCover = { o1, o2 };
        list.forEach((r, ri) => {
            const id = ri + 1, rec = r.bed, n = rec.grid.length / 2;
            let attr = rec.geo.getAttribute('aJoin');
            if (!attr) { attr = new THREE.BufferAttribute(new Float32Array(n), 1); rec.geo.setAttribute('aJoin', attr); }
            for (let i = 0; i < n; i++) {
                const gx = rec.grid[i * 2], gy = rec.grid[i * 2 + 1];
                // über die Nachbarkacheln gemittelt: der Übergang ist weich statt gerastert
                let v = 0;
                for (const [dx, dy] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) v += coverAt(gx + dx, gy + dy, id);
                attr.array[i] = v / 5;
            }
            attr.needsUpdate = true;
        });
    };
    const buildPisteBand = (pts, snowW, rgb) => {
        // Mittellinie in gleichmäßigen Schritten
        const mid = [];
        for (let seg = 0; seg < pts.length - 1; seg++) {
            const a = pts[seg], b = pts[seg + 1];
            const n = Math.max(1, Math.round(Math.hypot(b.gx - a.gx, b.gy - a.gy)));
            for (let k = seg === 0 ? 0 : 1; k <= n; k++) mid.push({ gx: a.gx + (b.gx - a.gx) * k / n, gy: a.gy + (b.gy - a.gy) * k / n });
        }
        const NA = BAND_ACROSS.length, W0 = snowW * 1.06;     // etwas über die Sollbreite: der Rand läuft weich aus
        // Beginnt oder endet die Piste AUF einer anderen, weitet sie sich dort zum Trichter: sie mündet ein
        const FL = 9, endOn = (q) => coverAt(q.gx, q.gy) > 0;
        const flareA = mid.length > FL * 2 && endOn(mid[0]), flareB = mid.length > FL * 2 && endOn(mid[mid.length - 1]);
        const flareAt = (i) => {
            const t = Math.max(flareA ? 1 - i / FL : 0, flareB ? 1 - (mid.length - 1 - i) / FL : 0);
            return t <= 0 ? 0 : t * t * (3 - 2 * t);
        };
        const pos = [], col = [], band = [], axis = [], grid = [], idx = [], gIdx = [];
        let along = 0;
        for (let i = 0; i < mid.length; i++) {
            const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], c = mid[i];
            let tx = b.gx - a.gx, ty = b.gy - a.gy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const px = -ty, py = tx;
            if (i > 0) along += Math.hypot(c.gx - mid[i - 1].gx, c.gy - mid[i - 1].gy) * tile;
            const W = W0 * (1 + 0.85 * flareAt(i));
            for (let j = 0; j < NA; j++) {
                const sd = BAND_ACROSS[j], gx = c.gx + px * W * sd, gy = c.gy + py * W * sd;
                const wp = worldPosSmooth(gx, gy);
                pos.push(wp.x, wp.y + BAND_LIFT, wp.z);
                col.push(rgb[0], rgb[1], rgb[2]);
                band.push(W * sd * tile, sd, along);
                axis.push(px, py);
                grid.push(gx, gy);
                // Zustand je Querschnitt in zwei Hälften (links/rechts) – so viele Einträge hat `groom`
                gIdx.push(2 * i + (sd > 0 ? 1 : 0));
            }
            if (i > 0) {
                const r0 = (i - 1) * NA, r1 = i * NA;
                for (let j = 0; j < NA - 1; j++) idx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
            }
        }
        // Drehsinn prüfen: die Fläche muss nach oben zeigen
        if (idx.length) {
            const A = idx[0] * 3, B = idx[1] * 3, C = idx[2] * 3;
            const ny = (pos[B + 2] - pos[A + 2]) * (pos[C] - pos[A]) - (pos[B] - pos[A]) * (pos[C + 2] - pos[A + 2]);
            if (ny < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        geo.setAttribute('aBand', new THREE.Float32BufferAttribute(band, 3));
        geo.setAttribute('aAxis', new THREE.Float32BufferAttribute(axis, 2));
        geo.setAttribute('aState', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(1), 2));
        geo.setAttribute('aJoin', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
        geo.setIndex(idx); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, pisteMat);
        mesh.receiveShadow = true; mesh.renderOrder = 1;
        scene.add(mesh);
        const rec = { geo, grid, gIdx, mesh, groom: new Float32Array(Math.max(4, mid.length * 2)).fill(1), hidden: new Set() };
        // Band auf verändertes Gelände nachsetzen (Gebäude ebnen ein, Funpark und Halfpipe graben
        // sich in die Piste). Über einer modellierten Anlage würde das flache Band die Form zudecken –
        // dort wird es dauerhaft unter das Gelände gelegt (`hidden`), auch bei späterem Nachsetzen.
        rec.reseat = (cgx, cgy, rad, hideFn = null) => {
            const pa = geo.attributes.position;
            let touched = false;
            for (let i = 0, gi = 0; i < pa.count; i++, gi += 2) {
                const gx = grid[gi], gy = grid[gi + 1];
                if (Math.hypot(gx - cgx, gy - cgy) > rad) continue;
                if (hideFn && hideFn(gx, gy)) rec.hidden.add(i);
                pa.setY(i, rec.hidden.has(i) ? yAtSmooth(gx, gy) - 8 : yAtSmooth(gx, gy) + BAND_LIFT);   // −8: sicher unter der 3-m-Mulde
                touched = true;
            }
            if (touched) { pa.needsUpdate = true; geo.computeVertexNormals(); }
        };
        return rec;
    };
    /** Schwierigkeit einer Strecke aus ihrem Durchschnittsgefälle (wie im 2D-Spiel). */
    /**
     * Schwierigkeit einer Piste. Früher zählte das mittlere Gefälle der ganzen Strecke – ein langer flacher
     * Auslauf machte dann jede Abfahrt blau, egal wie steil ihr Hang war. Jetzt entscheidet das steilste
     * Fünftel: die Strecke wird in Stücke von rund sechs Kacheln zerlegt, und das Gefälle, das nur von den
     * steilsten 20 % übertroffen wird, bestimmt die Farbe (Grenzen wie bisher: 35 % rot, 55 % schwarz).
     */
    const pisteDifficulty = (pts) => {
        // Strecke in Schritten von einer Kachel abtasten
        const hs = [];
        for (let k = 0; k < pts.length - 1; k++) {
            const a = pts[k], b = pts[k + 1], n = Math.max(1, Math.round(Math.hypot(a.gx - b.gx, a.gy - b.gy)));
            for (let i = 0; i < n; i++) hs.push(yAtSmooth(a.gx + (b.gx - a.gx) * i / n, a.gy + (b.gy - a.gy) * i / n) / hScale);
        }
        const last = pts[pts.length - 1];
        hs.push(yAtSmooth(last.gx, last.gy) / hScale);
        const W = Math.min(6, hs.length - 1);
        if (W < 1) return 'blue';
        const grads = [];
        for (let i = 0; i + W < hs.length; i++) grads.push(Math.abs(hs[i] - hs[i + W]) / W * 10 / 1.5);
        grads.sort((p, q) => p - q);
        const grad = grads[Math.min(grads.length - 1, Math.floor(grads.length * 0.8))];
        return grad >= 55 ? 'black' : grad >= 35 ? 'red' : 'blue';
    };
    // Initiale Abfahrt = Piste 1 (läuft durchs selbe System wie gebaute Pisten)
    if (routePts.length > 1) {
        pisteNo = 1;
        let km0 = 0;
        for (let i = 1; i < routePts.length; i++) km0 += Math.hypot(routePts[i].gx - routePts[i-1].gx, routePts[i].gy - routePts[i-1].gy) * 0.02;
        const sAt = routePts[Math.max(0, Math.floor(routePts.length * 0.9))];
        addPisteSign(sAt, 1, PISTE_HEX.red);
        const bw0 = worldPosSmooth(sAt.gx, sAt.gy);
        addSelectable({ type: 'piste', cost: 0, x: bw0.x, z: bw0.z, r: 3.2, piste: { no: 1, km: +km0.toFixed(1), diff: 'red' } });
    }
    // Schwierigkeit eines Segments aus dem Gefälle (2D-Formel: <35% blau, <55% rot, sonst schwarz)
    const segDifficulty = (a, b) => {
        const dh = Math.abs((yAtSmooth(a.gx, a.gy) - yAtSmooth(b.gx, b.gy)) / hScale);
        const dist = Math.hypot(a.gx - b.gx, a.gy - b.gy) || 1;
        const grad = (dh / dist) * 10 / 1.5;
        if (grad >= 55) return 'black';
        if (grad >= 35) return 'red';
        return 'blue';
    };
    // Landcover an einer Grid-Kachel
    const lcAt = (gx, gy) => {
        const x = Math.max(0, Math.min(gridSize - 1, Math.round(gx)));
        const y = Math.max(0, Math.min(gridSize - 1, Math.round(gy)));
        return world.landcover[y * gridSize + x];
    };
    // rohe Hangneigung (max. Höhendifferenz zu Nachbarn) — wie in buildRocks
    const ROCK_SLOPE = 11; // ab hier ist es echter Fels -> keine Piste (steilere Hänge erlaubt)
    const slopeAtRaw = (gx, gy) => {
        const x = Math.max(1, Math.min(gridSize - 2, Math.round(gx)));
        const y = Math.max(1, Math.min(gridSize - 2, Math.round(gy)));
        const hm = world.heightmap, i = y * gridSize + x, z = hm[i];
        return Math.max(Math.abs(z - hm[i - 1]), Math.abs(z - hm[i + 1]), Math.abs(z - hm[i - gridSize]), Math.abs(z - hm[i + gridSize]));
    };
    // kein Wasser (2), kein Fels-Landcover (3) und keine felsig-steile Fläche
    const isBuildableGround = (gx, gy) => { const lc = lcAt(gx, gy); return lc !== 2 && lc !== 3 && slopeAtRaw(gx, gy) < ROCK_SLOPE; };
    // Abschnitt einer Piste prüfen – liefert den Grund, warum es nicht geht, oder null.
    //  - Ein schmaler Bach oder ein kurzes Felsband hält die Piste nicht auf (Schneebrücke bzw. Sprengung): gesperrt ist
    //    erst ein längeres Stück Wasser oder Fels. Früher sperrte jede einzelne Kachel – in felsigen Gebieten ließ sich
    //    dann stellenweise gar nichts zeichnen, ohne dass man sah, warum.
    //  - Die Zeichenrichtung ist frei: der erste Abschnitt legt fest, ob von oben nach unten oder von unten nach oben
    //    gezeichnet wird (`pisteUp`); gebaut wird ohnehin talwärts ausgerichtet.
    let pisteUp = null;                                   // null = noch offen, false = bergab gezeichnet, true = bergauf
    const segmentWhy = (a, b) => {
        const dist = Math.hypot(a.gx - b.gx, a.gy - b.gy);
        if (dist < 0.5) return null;
        if (pisteWidth === 'rail') {
            // Talbahn: Wasser und Buckel sind kein Hindernis (Brücke, Tunnel) – nur zu steil darf es nicht werden,
            // und zu eng abknicken auch nicht
            if (dist < 8) return 'die Punkte liegen zu dicht beieinander';
            const rise = Math.abs(yAtSmooth(b.gx, b.gy) - yAtSmooth(a.gx, a.gy));
            if (rise / (dist * tile) > 0.08) return 'zu steil für die Talbahn – für den Berg gibt es die Zahnradbahn';
            if (pistePts.length >= 2) {
                const p = pistePts[pistePts.length - 2], ux = a.gx - p.gx, uy = a.gy - p.gy, vx = b.gx - a.gx, vy = b.gy - a.gy;
                if ((ux * vx + uy * vy) / ((Math.hypot(ux, uy) || 1) * (Math.hypot(vx, vy) || 1)) < 0.25) return 'die Kurve ist zu eng für einen Zug';
            }
            return null;
        }
        const steps = Math.max(1, Math.round(dist));
        let wet = 0, rock = 0, wetMax = 0, rockMax = 0;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps, gx = a.gx + (b.gx - a.gx) * t, gy = a.gy + (b.gy - a.gy) * t, lc = lcAt(gx, gy);
            wet = lc === 2 ? wet + 1 : 0; wetMax = Math.max(wetMax, wet);
            rock = lc !== 2 && (lc === 3 || slopeAtRaw(gx, gy) >= ROCK_SLOPE) ? rock + 1 : 0; rockMax = Math.max(rockMax, rock);
        }
        if (wetMax > 4) return 'hier liegt ein See oder breiter Bach im Weg';
        if (rockMax > 7) return 'hier ist zu viel Fels bzw. eine Steilwand im Weg';
        if (!isBuildableGround(b.gx, b.gy)) return lcAt(b.gx, b.gy) === 2 ? 'der Punkt liegt im Wasser' : 'der Punkt liegt auf Fels';
        const ya = yAtSmooth(a.gx, a.gy) / hScale, yb = yAtSmooth(b.gx, b.gy) / hScale;
        const rise = yb - ya;                 // > 0 = bergauf von a nach b
        const distM = dist * 20;              // 1 Kachel = 20 m
        const ang = Math.atan2(rise, distM) * 180 / Math.PI;
        if (pisteWidth === 'loipe') return Math.abs(ang) <= 9 ? null : 'für eine Loipe zu steil (höchstens 9°)';
        if (pisteWidth === 'rodel' && Math.abs(ang) > 17) return 'für eine Rodelbahn zu steil (höchstens 17°)';
        const up = pistePts.length <= 1 ? ang > 5 : pisteUp;       // der erste Abschnitt entscheidet die Zeichenrichtung
        if (up ? ang < -5 : ang > 5) return up ? 'du zeichnest bergauf – dieser Abschnitt führt wieder hinunter' : 'dieser Abschnitt führt bergauf – eine Piste läuft talwärts';
        return null;
    };
    const segmentValid = (a, b) => !segmentWhy(a, b);
    // Wald entlang der Pisten-Wegpunkte roden (Baum-Instanzen verstecken)
    /** Einen einzelnen Baum entfernen (Krone, Stamm, Schneehaube). */
    function cutTree(sp, wood = forest) {
        const dummy = wood.userData.dummy || new THREE.Object3D();
        dummy.position.set(0, -9999, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        // Baum in der richtigen Instanz-Gruppe entfernen (+ Stamm bei Laubbäumen)
        const meshes = wood.userData.meshes || [wood];
        const target = meshes[sp.meshIdx ?? 0] || wood;
        target.setMatrixAt(sp.index, dummy.matrix);
        target.instanceMatrix.needsUpdate = true;
        if (sp.meshIdx === 2 && wood.userData.trunks) {
            wood.userData.trunks.setMatrixAt(sp.index, dummy.matrix);
            wood.userData.trunks.instanceMatrix.needsUpdate = true;
        }
        // Die Schneehaube gehört zum Baum — ohne diesen Schritt bleibt
        // nach der Rodung eine weiße Haube in der Luft hängen.
        if (sp.snowIdx != null && wood.userData.snowInsts) {
            const si5 = wood.userData.snowInsts[sp.snowMesh ?? sp.meshIdx];
            if (si5) {
                si5.setMatrixAt(sp.snowIdx, dummy.matrix);
                si5.instanceMatrix.needsUpdate = true;
            }
        }
        sp.cut = true;
    }
    const clearForestAlongPath = (pts) => {
        if (valDecor && pts.length) valDecor.userData.clear((x, z, r) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], px = (x + half) / tile, pz = (z + half) / tile, dx = b.gx - a.gx, dy = b.gy - a.gy, t = Math.max(0, Math.min(1, ((px - a.gx) * dx + (pz - a.gy) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(a.gx + dx * t - px, a.gy + dy * t - pz) < r + 1.6) return true; } return false; });
        if (!forest || !forest.userData.spots) return;
        const rad = 2.6;
        let changed = false, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const q of pts) { x0 = Math.min(x0, q.gx); x1 = Math.max(x1, q.gx); y0 = Math.min(y0, q.gy); y1 = Math.max(y1, q.gy); }
        for (const sp of forest.userData.spots) {
            if (sp.cut || sp.gx < x0 - rad || sp.gx > x1 + rad || sp.gy < y0 - rad || sp.gy > y1 + rad) continue;
            let near = false;
            for (let seg = 0; seg < pts.length - 1 && !near; seg++) {
                const a = pts[seg], b = pts[seg + 1];
                const dist = Math.hypot(a.gx - b.gx, a.gy - b.gy) || 1;
                const steps = Math.max(1, Math.round(dist));
                for (let i = 0; i <= steps; i++) {
                    const t = i / steps;
                    const cx = a.gx + (b.gx - a.gx) * t, cy = a.gy + (b.gy - a.gy) * t;
                    if (Math.hypot(sp.gx - cx, sp.gy - cy) <= rad) { near = true; break; }
                }
            }
            if (near) {
                cutTree(sp); changed = true;
            }
        }
        if (changed) forest.instanceMatrix.needsUpdate = true;
    };
    /**
     * GRUNDRISS EINES BAUWERKS als Raster (Weltkoordinaten, Zellen von einer Einheit): jede Zelle, über der ein Teil des
     * Modells liegt. Damit wird gerodet, was wirklich im Weg steht – der Radius der Bauliste ist nur ein grobes Maß, und
     * viele Häuser ragen darüber hinaus. `keep(x, z)` begrenzt es auf eine Gegend (Stationen einer langen Bahn).
     */
    const footprintOf = (obj, keep = null) => {
        const cells = new Set(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        const put = (x, z) => { if (!keep || keep(x, z)) cells.add(Math.floor(x) * 65536 + Math.floor(z)); };
        obj.updateWorldMatrix(true, true);
        const walk = (o) => {
            if (o.isLight || o.isSprite || o.isPoints || o.isLine || o.isInstancedMesh) return;
            const m = Array.isArray(o.material) ? o.material[0] : o.material;
            if (o.isMesh && o.geometry?.attributes?.position && !(m && (m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.2)))) {
                const pos = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : pos.count;
                for (let i = 0; i + 2 < n; i += 3) {
                    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
                    const [a, b, c] = v, L = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z), Math.abs(a.x - c.x), Math.abs(a.z - c.z), Math.abs(b.x - c.x), Math.abs(b.z - c.z));
                    if (!(L < 400)) continue;
                    const q = Math.ceil(L / 0.8) || 1;                            // große Flächen (Dächer, Platten) fein genug abtasten
                    for (let e = 0; e <= q; e++) for (let f = 0; f <= q - e; f++) { const s = e / q, t = f / q; put(a.x + (b.x - a.x) * s + (c.x - a.x) * t, a.z + (b.z - a.z) * s + (c.z - a.z) * t); }
                }
            }
            for (const ch of o.children) walk(ch);
        };
        walk(obj);
        return cells;
    };
    /** Bäume, deren Stamm oder Krone in den Grundriss (oder in den Umkreis `disc` = { x, z, r }) ragt. */
    const treesOn = (cells, disc = null) => {
        const out = [], ud = forest && forest.userData;
        if (!ud || !ud.spots || !ud.posOf) return out;
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const c of cells) { const z = ((c % 65536) + 65536 + 32768) % 65536 - 32768, x = (c - z) / 65536; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (disc) { x0 = Math.min(x0, disc.x - disc.r); x1 = Math.max(x1, disc.x + disc.r); z0 = Math.min(z0, disc.z - disc.r); z1 = Math.max(z1, disc.z + disc.r); }
        for (const sp of ud.spots) {
            if (sp.cut) continue;
            const wx = sp.gx * tile - half, wz = sp.gy * tile - half;
            if (wx < x0 - 5 || wx > x1 + 6 || wz < z0 - 5 || wz > z1 + 6) continue;
            const p = ud.posOf(sp.gx, sp.gy);
            let hit = !!disc && Math.hypot(p[0] - disc.x, p[2] - disc.z) < disc.r;
            for (let j = -1; j <= 1 && !hit; j++) for (let i = -1; i <= 1 && !hit; i++) hit = cells.has(Math.floor(p[0] + i) * 65536 + Math.floor(p[2] + j));
            if (hit) out.push(sp);
        }
        return out;
    };
    /** Alles roden, was in ein Bauwerk ragt; `r` rodet zusätzlich den Umkreis. */
    const clearUnder = (obj, { r = 0, keep = null } = {}) => {
        const list = treesOn(footprintOf(obj, keep), r ? { x: obj.position.x, z: obj.position.z, r } : null);
        for (const sp of list) cutTree(sp);
        if (list.length) forest.instanceMatrix.needsUpdate = true;
        return list.length;
    };
    // Färbt den Terrain-BODEN entlang der Piste weiß (Schnee) — nicht nur das Band,
    // damit gerodeter Wald-/Wiesenboden nicht grün durchscheint.
    // Sanftes Plateau unter einem neuen Gebäude: innen exakt auf Bauhöhe,
    // nach außen weich auslaufend — so verschwindet nichts halb im Hang.
    /**
     * Liegt eine Kachel auf einer Piste oder unter einer Liftlinie?
     * Der AccessPlanner bekommt das als Sperrfläche: weder Straße noch
     * Parkplatz gehören in eine Abfahrt oder unter eine Bahn.
     */
    const nearPisteOrLift = (gx, gy, r) => {
        const r2 = r * r;
        for (const rt of guestRoutes) {
            if (rt.kind === 'piste' && rt.path) {
                for (const p of rt.path) {
                    const dx2 = p.gx - gx, dy2 = p.gy - gy;
                    if (dx2 * dx2 + dy2 * dy2 < r2) return true;
                }
            } else if (rt.kind === 'lift') {
                const a = rt.bottom, b = rt.top;
                if (!a || !b) continue;
                const vx2 = b.gx - a.gx, vy2 = b.gy - a.gy;
                const L2 = vx2 * vx2 + vy2 * vy2 || 1;
                let t2 = ((gx - a.gx) * vx2 + (gy - a.gy) * vy2) / L2;
                t2 = Math.max(0, Math.min(1, t2));
                const px3 = a.gx + vx2 * t2 - gx, py3 = a.gy + vy2 * t2 - gy;
                if (px3 * px3 + py3 * py3 < r2) return true;
            }
        }
        return false;
    };

    const flattenUnderBuilding = (cgx, cgy, radius, targetY) => {
        guardsDirty = 0.6;
        const pos = terrain?.geometry?.attributes?.position;
        if (!pos) return;
        const targetH = targetY / hScale;                       // Weltkoordinate -> Heightmap
        // Der voll eingeebnete Kern muss GRÖSSER sein als das Gebäude selbst,
        // sonst drückt das Gelände an den Rändern wieder hoch und das Haus
        // sieht aus, als stecke es im Schnee.
        const inner = radius * 1.2, outer = radius * 2.3;
        const gx0 = Math.max(1, Math.floor(cgx - outer)), gx1 = Math.min(gridSize - 2, Math.ceil(cgx + outer));
        const gy0 = Math.max(1, Math.floor(cgy - outer)), gy1 = Math.min(gridSize - 2, Math.ceil(cgy + outer));
        for (let gy = gy0; gy <= gy1; gy++) {
            for (let gx = gx0; gx <= gx1; gx++) {
                const d = Math.hypot(gx - cgx, gy - cgy);
                if (d > outer) continue;
                // 1 = voll einebnen (unter dem Haus), 0 = Gelände unverändert
                const w = d <= inner ? 1 : 1 - (d - inner) / (outer - inner);
                const sm = w * w * (3 - 2 * w);                  // weicher Übergang
                const vi = gy * gridSize + gx;
                const h = heightmap[vi];
                const nh = h + (targetH - h) * sm;
                heightmap[vi] = nh;
                pos.setY(vi, nh * hScale);
            }
        }
        pos.needsUpdate = true;
        syncOuter(gx0, gy0, gx1, gy1);                       // das äußere Gebiet kennt die neue Höhe ebenfalls
        // Pistenbänder in Reichweite liegen sonst über oder unter dem neuen Boden
        for (const bed of pisteBeds) if (bed.reseat) bed.reseat(cgx, cgy, outer + 1);
        // Bäume im veränderten Bereich mitziehen — sonst schweben sie.
        if (forest?.userData?.reseat) forest.userData.reseat(cgx, cgy, outer + 2);
        if (glacier?.userData?.reseat) glacier.userData.reseat(cgx, cgy, outer + 2);
        recomputeTerrainNormals();
        reseatRoads(gx0, gy0, gx1, gy1);
    };
    /**
     * Steilste Abwärtsrichtung (Falllinie) an einer Stelle. Danach richten
     * sich Funpark, Kicker, Halfpipe und Rennstrecke aus — durchfahren wird
     * immer bergab, nie quer zum Hang.
     */
    /**
     * Durchfahrts-Anlagen (Funpark, Kicker, Halfpipe, Rennstrecke) stehen NUR
     * auf EXTRABREITEN Pisten — mittig auf der Pistenachse, in Fahrtrichtung
     * (bergab entlang der Piste, nicht einfach in die Falllinie). Liefert
     * die eingerastete Mitte und die Richtung oder null, wenn hier keine
     * passende Piste liegt bzw. die Anlage nicht mehr hineinpasst.
     */
    let runFailReason = '';                 // warum die letzte Prüfung scheiterte (für den Hinweis)
    function pisteRunAt(gx, gy, len, any = false, curvy = false) {
        let best = null, bd = Infinity, anyXW = false;
        for (const rt of guestRoutes) {
            if (rt.kind !== 'piste' || !rt.path) continue;
            // extrabreit: per Breitenkennung — oder (ältere Pisten) per Schneebettbreite
            const isXW = rt.width === 'xwide' || (rt.width == null && (rt.snowW || 0) >= PISTE_WIDTHS.xwide - 0.01);
            if (!isXW && !any) continue;
            anyXW = true;
            // Der Pistenpfad besteht nur aus den geklickten Wegpunkten (oft
            // nur 2). Deshalb NICHT auf den nächsten Wegpunkt springen, sondern
            // den Cursor auf das nächste SEGMENT projizieren — sonst rastet
            // die Anlage immer nur an Anfang/Ende der Piste ein.
            let sAcc = 0;
            for (let i = 0; i < rt.path.length - 1; i++) {
                const a = rt.path[i], b = rt.path[i + 1];
                const ddx = b.gx - a.gx, ddy = b.gy - a.gy, L2 = ddx * ddx + ddy * ddy || 1;
                const t = Math.max(0, Math.min(1, ((gx - a.gx) * ddx + (gy - a.gy) * ddy) / L2));
                const px = a.gx + ddx * t, py = a.gy + ddy * t;
                const d = Math.hypot(px - gx, py - gy);
                if (d < bd) { bd = d; best = { rt, s: sAcc + Math.sqrt(L2) * t }; }
                sAcc += Math.sqrt(L2);
            }
        }
        if (!best) { runFailReason = any ? 'hier liegt keine Piste' : anyXW ? 'keine extrabreite Piste unter dem Cursor' : 'es gibt noch keine EXTRABREITE Piste — erst eine bauen (Piste → extrabreit)'; return null; }
        const rt = best.rt, path = rt.path;
        if (bd > (rt.snowW || PISTE_WIDTHS.xwide) * 0.9 + (any ? 1.5 : 0)) { runFailReason = 'Cursor liegt neben der ' + (any ? '' : 'extrabreiten ') + 'Piste (' + bd.toFixed(0) + ' Kacheln)'; return null; }
        // Passt die Anlage der Länge nach noch auf die Piste? (halbe Länge
        // nach oben UND unten muss innerhalb des Pistenverlaufs liegen)
        // Bogenlänge entlang der Piste: die Anlage braucht len/2 + 1 nach
        // oben UND unten. Reicht es an der Cursorstelle nicht, wird die Mitte
        // entlang der Piste verschoben, bis es passt (statt abzulehnen) —
        // so rastet die Anlage ÜBERALL auf der Piste ein, nur nicht darüber hinaus.
        const cum = [0];
        for (let k = 1; k < path.length; k++) cum[k] = cum[k - 1] + Math.hypot(path[k].gx - path[k - 1].gx, path[k].gy - path[k - 1].gy);
        const total = cum[path.length - 1], need = len * 0.5 + 1;
        if (total < need * 2) { runFailReason = 'Piste zu kurz für diese Anlage (' + Math.round(total) + ' von ' + Math.ceil(need * 2) + ' Kacheln)'; return null; }
        const at = (sv) => { let q = 0; while (q < path.length - 2 && cum[q + 1] < sv) q++; const ff = (sv - cum[q]) / Math.max(1e-6, cum[q + 1] - cum[q]); return { gx: path[q].gx + (path[q + 1].gx - path[q].gx) * ff, gy: path[q].gy + (path[q + 1].gy - path[q].gy) * ff }; };
        // ===== PASSENDSTE STELLE =====
        // Eine gerade Anlage kann einer Kurve nicht folgen. Rund um die
        // Cursorstelle wird deshalb die Lage gesucht, an der die Piste über die
        // Anlagenlänge am geradesten UND am ebensten ist (seitliche Abweichung
        // der Pistenachse von der Sekante + Höhenabweichung vom Hang).
        const fitAt = (sm, ha = len * 0.5) => {
            const a = at(sm - ha), b = at(sm + ha);
            const ddx = b.gx - a.gx, ddy = b.gy - a.gy, L = Math.hypot(ddx, ddy) || 1;
            const ux = ddx / L, uy = ddy / L;
            const ya = yAtSmooth(a.gx, a.gy), yb = yAtSmooth(b.gx, b.gy);
            let lat = 0, vert = 0;
            for (let k = 0; k <= 10; k++) {
                const sv = sm - ha + ha * 2 * k / 10, pq = at(sv);
                lat = Math.max(lat, Math.abs(-(pq.gx - a.gx) * uy + (pq.gy - a.gy) * ux));
                const yp = ya + (yb - ya) * (k / 10);
                vert = Math.max(vert, Math.abs(yAtSmooth(pq.gx, pq.gy) - yp));
            }
            return { score: lat + vert * 0.9, lat, vert, ux, uy, ya, yb, L };
        };
        const sCur = Math.max(need, Math.min(total - need, best.s));
        // Bereits gebaute Anlagen auf dieser Piste: keine Überlappung (2 Kacheln Luft)
        const clash = (sm, ha = len * 0.5) => (rt.runs || []).some(rn => sm + ha > rn.s0 - 2 && sm - ha < rn.s1 + 2);
        // Wettkampfstrecken folgen der Piste auch durch Kurven: der Pistenbogen wird so weit gefasst, dass seine SEHNE
        // die Streckenlänge hat (in der Kurve also mehr Pistenmeter). Zu eng ist es erst, wenn die Piste irgendwo mehr
        // als gut 40° (Riesenslalom, Abfahrt: gut 55°) von der Sehne wegdreht oder seitlich über 30 % (45 %) der Länge ausschert.
        const spans = new Map();
        const spanAt = (sm) => {
            if (spans.has(sm)) return spans.get(sm);
            let out = null;
            const long = len > 100, turn = long ? 0.56 : 0.74;               // Riesenslalom und Abfahrt dürfen bis gut 55° von der Sehne wegdrehen
            for (let ha = len * 0.5; ha <= len * (long ? 0.92 : 0.8); ha += 0.5) {
                if (sm - ha < 0.5 || sm + ha > total - 0.5) break;
                const f = fitAt(sm, ha);
                if (f.L < len - 0.3) continue;
                let ok = f.lat <= len * (long ? 0.45 : 0.3) && !clash(sm, ha), prev = null;
                for (let k = 0; k <= 24 && ok; k++) {
                    const pq = at(sm - ha + ha * 2 * k / 24), al = pq.gx * f.ux + pq.gy * f.uy;
                    if (prev != null && al - prev < ha * 2 / 24 * (k <= 3 || k >= 22 ? 0.74 : turn)) ok = false;      // an Start und Ziel bleibt es beim alten Maß – Starthaus und Zielraum stehen in der Achse
                    prev = al;
                }
                if (ok) { f.ha = ha; out = f; }
                break;
            }
            spans.set(sm, out); return out;
        };
        // ===== WO GENAU? =====
        // Grundsatz: die Anlage bleibt DORT, wo der Spieler klickt. Verschoben
        // wird nur, wenn es dort wirklich nicht geht (zu kurvig/uneben oder
        // schon belegt) — dann zur NÄCHSTEN Stelle, an der es geht.
        const tolOK = (rt.snowW || 5.6) * 0.8 + 0.5;          // großzügig: Gelände wird ohnehin modelliert
        const okAt = (sm) => curvy ? !!spanAt(sm) : !clash(sm) && fitAt(sm).score <= tolOK;
        let sMid = sCur, best2 = null;
        const fitOf = (sm) => curvy ? spanAt(sm) : fitAt(sm);
        if (okAt(sCur)) best2 = fitOf(sCur);
        else {
            for (let off = 1; off <= total; off += 1) {
                let any = false;
                for (const sg of [-1, 1]) {
                    const sm = sCur + off * sg;
                    if (sm < need || sm > total - need) continue;
                    any = true;
                    if (okAt(sm)) { sMid = sm; best2 = fitOf(sm); break; }
                }
                if (best2 || !any) break;
            }
        }
        if (!best2) {
            runFailReason = curvy ? ((rt.runs || []).length ? 'kein freier Abschnitt mehr auf dieser Piste' : 'die Piste dreht hier zu eng für diese Strecke – sanftere Kurven oder ein anderer Abschnitt')
                : (rt.runs || []).length ? 'kein freier, gerader Abschnitt mehr auf dieser Piste' : 'Piste zu kurvig/uneben für diese Anlage (' + len + ' Kacheln gerade nötig)';
            return null;
        }
        runFailReason = '';
        const hA = curvy ? best2.ha : len * 0.5;
        let c0 = at(sMid);
        if (curvy) { const a = at(sMid - hA), b = at(sMid + hA); c0 = { gx: (a.gx + b.gx) / 2, gy: (a.gy + b.gy) / 2 }; }      // Mitte der Sehne: so reicht die Strecke längs genau von Bogenanfang bis -ende
        let dx = best2.ux, dy = best2.uy;
        if (best2.ya < best2.yb) { dx = -dx; dy = -dy; }               // Sicherheit: immer bergab
        // Wettkampfstrecken: seitliche Lage der Pistenmitte gegenüber der geraden Achse (längs → quer), damit Tore und Zäune der Piste folgen
        let bendA = null;
        if (curvy) {
            const smp = [];
            const NS = 64, sg = best2.ya < best2.yb ? -1 : 1;
            for (let k = 0; k <= NS; k++) { const pq = at(sMid + sg * (-hA + hA * 2 * k / NS)), ox = pq.gx - c0.gx, oy = pq.gy - c0.gy; smp.push([ox * dx + oy * dy, -ox * dy + oy * dx]); }
            for (let k = 1; k < smp.length; k++) if (smp[k][0] <= smp[k - 1][0]) smp[k][0] = smp[k - 1][0] + 1e-3;
            // Knicke der gezeichneten Piste ausrunden – Zäune und Torlinie sollen in Bögen laufen
            for (let it = 0; it < 6; it++) { const o = smp.map(q => q[1]); for (let k = 1; k < NS; k++) smp[k][1] = (o[k - 1] + o[k] * 2 + o[k + 1]) / 4; }
            bendA = (al) => { let k = 0; while (k < smp.length - 2 && smp[k + 1][0] < al) k++; const f = Math.max(0, Math.min(1, (al - smp[k][0]) / (smp[k + 1][0] - smp[k][0]))); return smp[k][1] + (smp[k + 1][1] - smp[k][1]) * f; };
        }
        return { gx: c0.gx, gy: c0.gy, dx, dy, rot: Math.atan2(dx, dy), rt, s0: sMid - hA, s1: sMid + hA, sMid, bendA };
    }
    /**
     * GELÄNDEMODELLIERUNG der Durchfahrts-Anlagen: Höhenänderung (Weltmeter)
     * an der Stelle (u längs −1..1 von oben nach unten, a quer in Kacheln).
     * Die Form entsteht IM Schnee — Pipe-Mulde, Schanzentisch, Wellen —
     * und die Gäste fahren darüber wie über jede andere Stelle der Piste.
     */
    const sm = (x) => smooth01(x);
    const bump = (u, c, w) => { const d = Math.abs(u - c) / w; return d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(d * Math.PI); };
    /** Schanzentisch: Anlauf steigt sanft an, Absprungkante, dahinter ein Loch, dann Landung */
    const tableJump = (u, c, h, lenU) => {
        const r = (u - c) / lenU;                  // −1 Anlaufbeginn .. 0 Absprung .. +1 Landung
        if (r < -1 || r > 1.1) return 0;
        // Tisch-Sprung wie im echten Park: Anlauf, der zum Absprung hin steiler wird (Kick), dann ein flacher
        // Tisch, dahinter die Landung als gleichmäßiger Hang zurück auf die Piste.
        if (r > 1.3) return 0;
        if (r <= 0) return h * (1 - Math.cos((r + 1) * Math.PI / 2));            // Anlauf mit Kick
        if (r < 0.45) return h * (1 - 0.1 * r / 0.45);                           // Tisch, ganz leicht fallend
        return h * 0.9 * (1 - sm((r - 0.45) / 0.85));                            // Landehang
    };
    // Sprünge je Anlage: [Lage des Absprungs (u), Höhe, Anlauflänge (Anteil der halben Anlagenlänge)], dazu
    // die halbe Breite und kleine Wellen am Ende. Gelände, Schneeform und Fahrfläche lesen dieselbe Tabelle.
    const PARK = {
        kicker:    { w: 2.0, jumps: [[-0.1, 1.5, 0.75]], rollers: [] },
        funpark_s: { w: 2.0, jumps: [[-0.2, 0.9, 0.6]], rollers: [] },
        funpark:   { w: 2.2, jumps: [[-0.35, 1.0, 0.45], [0.55, 0.9, 0.35]], rollers: [] },
        funpark_l: { w: 2.4, jumps: [[-0.55, 0.9, 0.3], [0.0, 1.2, 0.34], [0.55, 0.9, 0.3]], rollers: [] }
    };
    const parkShape = (type) => (u, a) => {
        const P = PARK[type], w = 1 - sm((Math.abs(a) - P.w) / 1.3);
        if (w <= 0) return 0;
        let y = 0;
        for (const [c, h, l] of P.jumps) y += tableJump(u, c, h, l);
        for (const [c, wd, h] of P.rollers) y += bump(u, c, wd) * h;
        return y * w;
    };
    // ===== HALFPIPE: EIN PROFIL FÜR ALLES =====
    // Schneeform, Mulde im Gelände und Fahrfläche (Spielfigur, Gäste) lesen dieselbe Formel `pipeY` (Höhe über der
    // Ebene der Anlage, längs/quer in Kacheln; längs > 0 = bergab). Der Boden läuft flacher als der Hang: oben ist
    // die Rinne `top` tief eingeschnitten (Einfahrt = lange Rampe hinunter), unten liegt er – je nach Gefälle – nur noch `bot` unter
    // der Piste, die Wände stehen dort entsprechend höher über dem Hang – so fährt man unten fast eben hinaus statt
    // über einen Buckel. An beiden Enden (`full` → `end`) sinken die Wände auf null. Außen fallen die Decks als
    // Böschung auf den Hang ab.
    const PIPE = { R: 3.3, flat: 1.4, lip: 4.7, top: 2.2, bot: 0.7, deck: 6.0, W: 9.4, full: 6.0, end: 12.6, L: 13.3 };
    const pipeTp = (Z) => 1 - smooth01((Z - PIPE.full) / (PIPE.end - PIPE.full));
    const pipeArc = (A) => { const xr = Math.max(0, A - PIPE.flat); return xr >= PIPE.R ? PIPE.R : PIPE.R - Math.sqrt(PIPE.R * PIPE.R - xr * xr); };
    // Um wie viel der Boden bis unten aufholt: höchstens 60 % dessen, was der Hang auf der Strecke fällt – sonst
    // liefe die Rinne auf flachem Hang bergauf.
    const pipeLift = (pitch) => Math.max(0, Math.min(PIPE.top - PIPE.bot, Math.tan(pitch || 0) * PIPE.full * 2 * 0.6));
    const pipeFloor = (along, tp, lift) => -(PIPE.top - lift * Math.max(0, Math.min(1, (along + PIPE.full) / (PIPE.full * 2)))) * tp;
    const pipeY = (along, across, pitch) => {
        const A = Math.abs(across), tp = pipeTp(Math.abs(along)), fl = pipeFloor(along, tp, pipeLift(pitch));
        if (A < PIPE.lip) return fl + pipeArc(A) * tp;
        return (fl + PIPE.R * tp) * (1 - smooth01((A - PIPE.deck) / (PIPE.W - 0.5 - PIPE.deck)));
    };
    // Anteil der starren Ebene: im Kern 1, zum Rand der Schneeform hin 0 – dort gilt wieder der gewachsene Hang. Ohne das
    // lag die Anlage an welligen und steilen Hängen als Platte mit Stufen an allen vier Kanten im Gelände (Dez. 2026).
    const pipeK = (along, across) => (1 - smooth01((Math.abs(across) - PIPE.deck) / (PIPE.W - 0.3 - PIPE.deck)))
        * (1 - smooth01((Math.abs(along) - PIPE.full - 1.5) / (PIPE.L - 0.3 - PIPE.full - 1.5)));
    /** Halfpipe an diesem Rasterpunkt (auch auf den Rampen jenseits der Anlagenlänge): Anlage, längs, quer. */
    const pipeAt = (gx, gy) => {
        for (const rt of guestRoutes) {
            if (!rt.runs) continue;
            for (const rn of rt.runs) {
                if (rn.type !== 'halfpipe' || !rn.strip) continue;
                const ox = gx - rn.gx, oy = gy - rn.gy;
                const along = ox * rn.dx + oy * rn.dy, across = -ox * rn.dy + oy * rn.dx;
                if (Math.abs(along) < PIPE.L && Math.abs(across) < PIPE.W) return { rn, along, across };
            }
        }
        return null;
    };
    /** Höhe der Pipe-Oberfläche in der Welt (ohne Überblendung am Rand). */
    const pipeWorldY = (st, along, across) => {
        const y = st.midY - Math.tan(st.pitch) * along * tile + Math.tan(st.roll || 0) * across * tile + pipeY(along, across, st.pitch);
        if (!st.hill) return y;
        const k = pipeK(along, across);
        return k >= 1 ? y : st.hill(along, across) + (y - st.hill(along, across)) * k;
    };
    const SCULPT = {
        // Gelände unter der Schneeform (längs, quer in Kacheln): überall knapp darunter. In der Rinne breiter und
        // tiefer als die Form, weil das Gelände zwischen seinen Stützpunkten gerade läuft und eine Gerade immer
        // über dem Bogen liegt; zum Rampenende hin geht der Abstand auf null.
        halfpipe: (along, a, pitch) => {
            const A = Math.abs(a), tp = pipeTp(Math.abs(along));
            if (A >= PIPE.lip + 0.2) return pipeY(along, a, pitch) - 0.06;
            return pipeFloor(along, tp, pipeLift(pitch)) + pipeArc(Math.max(0, A - 1.2)) * tp - 0.9 * Math.min(1, tp * 2.5) - 0.06;
        },
        racecourse: (u, a) => 0,                   // Rennstrecke: Piste bleibt, nur Tore
        skibridge: (u, a) => -bridgeDip(u * DIRECTED.skibridge * 0.5, a)     // Durchlass unter der Brücke
    };
    SCULPT.halfpipe.plane = true;
    // (Keine Einfärbung des Geländes mehr: über Kicker und Funpark liegt jetzt die glatte Schneeform.)
    // ===== GLATTE SCHNEEFORM DER PARK-ANLAGEN =====
    // Das Gelände hat nur einen Stützpunkt je Kachel – ein Sprung daraus sieht aus wie ein Zackenhaufen. Kicker und
    // Funpark verändern das Gelände deshalb gar nicht mehr: sie sind eine fein gerasterte Schneefläche AUF der Piste.
    // Dieselbe Rechnung (`parkHeight`) ist die Fahrfläche der Spielfigur und der Gäste.
    /** Höhe der Schneeform über der Piste an dieser Stelle (Rasterkoordinaten). */
    const parkHeight = (rn, fgx, fgy) => {
        const rx = fgx - rn.gx, ry = fgy - rn.gy, along = rx * rn.dx + ry * rn.dy, across = -rx * rn.dy + ry * rn.dx;
        if (Math.abs(along) > rn.hl) return 0;
        const h = parkShape(rn.type)(along / rn.hl, across);
        return h + 0.075 * Math.min(1, Math.abs(h) / 0.15);            // liegt knapp über dem Pistenband
    };
    /** Wettkampfstrecke: Höhe der Sprungkanten (Abfahrt) über der Piste an dieser Stelle. */
    const courseHeight = (rn, fgx, fgy) => {
        const rx = fgx - rn.gx, ry = fgy - rn.gy, along = rx * rn.dx + ry * rn.dy, across = -rx * rn.dy + ry * rn.dx;
        if (Math.abs(along) > rn.hl) return 0;
        const h = courseBump(rn.type, along, across - (rn.bendA ? rn.bendA(along) : 0));
        return h + 0.075 * Math.min(1, h / 0.15);
    };
    /** Skibrücke: Höhe der Fahrbahn über dem (ausgehobenen) Gelände an dieser Stelle – 0 neben der Brücke. */
    const bridgeHeight = (rn, fgx, fgy) => {
        if (rn.yA == null) return 0;
        const rx = fgx - rn.gx, ry = fgy - rn.gy, along = rx * rn.dx + ry * rn.dy, across = -rx * rn.dy + ry * rn.dx;
        if (Math.abs(along) > BRIDGE.S || Math.abs(across) > BRIDGE.W + 0.15) return 0;
        const line = rn.yA + (rn.yB - rn.yA) * (along + BRIDGE.S) / (2 * BRIDGE.S) + 0.08;
        return Math.max(0, line - yAtSmooth(fgx, fgy));
    };
    const parkSnowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true });
    matchSnowLook(parkSnowMat, snowU, 'snow-look-park');
    /** Schneefläche der Anlage in den Koordinaten ihres Modells (lokal +z = bergab, +x = −quer). */
    const makeParkSnow = (rn, baseY) => {
        const P = PARK[rn.type], STEP = 0.25, W = P.w + 1.5, L = rn.hl;
        const nx = Math.round(W * 2 / STEP), nz = Math.round(L * 2 / STEP);
        const pos = [], col = [], idx = [];
        for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
            const along = -L + iz * STEP, across = -W + ix * STEP, u = along / L;
            const gx = rn.gx + along * rn.dx - across * rn.dy, gy = rn.gy + along * rn.dy + across * rn.dx;
            const h = parkHeight(rn, gx, gy);
            pos.push(-across * tile, yAtSmooth(gx, gy) + h - baseY, along * tile);
            // Schnee, an steilen Flanken leicht eisig; am Absprung eine blaue Kante wie im Park.
            // Wo keine Form liegt, ist die Fläche durchsichtig: sie läuft ohne Rand in die Piste aus.
            let lip = 0;
            for (const [c, , l] of P.jumps) { const r = (u - c) / l; if (r > -0.07 && r <= 0.005 && Math.abs(across) < P.w) lip = 1; }
            const ice = Math.min(1, Math.abs(h) * 0.25), alpha = Math.min(1, Math.abs(h) / 0.14);
            if (lip) col.push(0.16, 0.42, 0.84, alpha); else col.push(0.95 - ice * 0.07, 0.97 - ice * 0.03, 1.0, alpha);
        }
        for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
            const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, d = c + 1;
            idx.push(a, b, c, b, d, c);          // lokal +x = −quer: so zeigt die Fläche nach oben
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
        geo.setIndex(idx); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, parkSnowMat);
        m.castShadow = true; m.receiveShadow = true; m.renderOrder = 2;
        return m;
    };
    /**
     * Halfpipe als Schneeform: eine glatte Fläche über der ganzen Anlage samt Rampen und Böschungen (`pipeY`),
     * gleich in die Ebene der Anlage geschert (Nicken, Wanken) – so liegt jeder Punkt genau dort, wo Gelände und
     * Fahrfläche ihn erwarten. Nur am äußersten Rand wird sie durchsichtig und läuft in Piste und Hang aus.
     */
    const makePipeSnow = (pitch = 0, roll = 0, st = null) => {
        const STEP = 0.25, W = PIPE.W, L = PIPE.L, R = PIPE.R, tp0 = Math.tan(pitch), tr = Math.tan(roll);
        const nx = Math.round(W * 2 / STEP), nz = Math.round(L * 2 / STEP);
        const pos = [], col = [], idx = [];
        for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
            const z = -L + iz * STEP, x = -W + ix * STEP, A = Math.abs(x), Z = Math.abs(z), tp = pipeTp(Z);
            // kleine Schneewulst an der Kante (Coping)
            const lipH = Math.max(0, 1 - Math.abs(A - PIPE.lip - 0.15) / 0.35) * 0.10 * tp;
            let yv = pipeY(z, x, pitch) + lipH - tp0 * z * tile - tr * x * tile;
            if (st && st.hill) { const k = pipeK(z, -x); if (k < 1) { const yh = st.hill(z, -x) - st.midY + 0.05; yv = yh + (yv - yh) * k; } }   // am Rand auf den gewachsenen Hang
            pos.push(x * tile, yv, z * tile);   // lokal +x = −quer
            const wall = A < PIPE.lip ? Math.min(1, pipeArc(A) / R) * (1 - Math.min(1, Math.max(0, (1.9 - A)) / 0.5)) * tp : 0;   // Wände eisig, Boden Schnee
            const alpha = smooth01((W - A) / 1.8) * smooth01((L - Z) / 1.8);
            const edge = A > PIPE.lip + 0.02 && A < PIPE.lip + 0.28 ? Math.min(1, Math.max(0, (tp - 0.12) / 0.25)) : 0;
            col.push(0.95 - wall * 0.07 + (0.16 - 0.95) * edge, 0.97 - wall * 0.04 + (0.42 - 0.97) * edge, 1.0 + (0.84 - 1.0) * edge, alpha);
        }
        for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
            const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, d = c + 1;
            idx.push(a, c, b, b, c, d);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
        geo.setIndex(idx); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, parkSnowMat);
        m.castShadow = false; m.receiveShadow = true; m.renderOrder = 2;
        m.userData.pipeR = R;
        return m;
    };
    function fallLineAt(cgx, cgy, len) {
        const R = Math.max(3, len * 0.5);
        let best = null, bestDrop = -1e9;
        for (let a = 0; a < 24; a++) {
            const ang = (a / 24) * Math.PI * 2;
            const dx = Math.sin(ang), dy = Math.cos(ang);
            const hi = yAtSmooth(cgx - dx * R, cgy - dy * R);
            const lo = yAtSmooth(cgx + dx * R, cgy + dy * R);
            const drop = hi - lo;                       // je größer, desto steiler bergab
            if (drop > bestDrop) { bestDrop = drop; best = { rot: ang, dx, dy }; }
        }
        return best || { rot: 0, dx: 0, dy: 1 };
    }
    /**
     * Ebnet einen Streifen entlang der Falllinie zu einer glatten, geneigten
     * Rinne — so liegt die Anlage IM Hang statt darauf. Gibt Mittelhöhe und
     * Neigungswinkel zurück, damit das Modell passend gekippt werden kann.
     */
    function flattenRunStrip(cgx, cgy, fall, len, width, sculpt = null) {
        const pos = terrain.geometry.attributes.position;
        const halfLen = len * 0.5, halfW = Math.max(2.5, width * 0.85);
        const topY = yAtSmooth(cgx - fall.dx * halfLen, cgy - fall.dy * halfLen);
        const botY = yAtSmooth(cgx + fall.dx * halfLen, cgy + fall.dy * halfLen);
        // Lage der Anlage: Nicken aus oben/unten, Wanken aus links/rechts —
        // die Anlage folgt dem Hang, das Gelände bleibt, wie es ist.
        const px = -fall.dy, py = fall.dx;
        const lY = yAtSmooth(cgx + px * halfW * 0.6, cgy + py * halfW * 0.6);
        const rY = yAtSmooth(cgx - px * halfW * 0.6, cgy - py * halfW * 0.6);
        const midY = (topY + botY + lY + rY) * 0.25;
        const pitch = Math.atan2(topY - botY, len * tile);
        const roll = Math.atan2(lY - rY, halfW * 1.2 * tile);
        // KEIN Einebnen mehr (der Streifen wurde vorher zur Ebene gezogen —
        // das sah wie ein planierter Platz aus). Nur die Halfpipe bekommt ihre
        // Mulde, und zwar RELATIV zum vorhandenen Gelände.
        if (!sculpt) return { midY, pitch, roll };
        // Ebenen-Anlagen (Halfpipe) bekommen lange, sanfte Ein-/Ausfahrtsrampen:
        // der Aushub reicht über die Anlagenlänge hinaus und läuft flach aus.
        const ext = sculpt.plane ? PIPE.L + 2.4 - halfLen : 0, sideW = sculpt.plane ? PIPE.W + 2.2 : halfW + 3;
        const rad = Math.ceil(Math.max(halfLen + ext, sideW - 3, halfW)) + 3;
        const x0 = Math.max(1, Math.floor(cgx - rad)), x1 = Math.min(gridSize - 2, Math.ceil(cgx + rad));
        const y0 = Math.max(1, Math.floor(cgy - rad)), y1 = Math.min(gridSize - 2, Math.ceil(cgy + rad));
        const changed = [];                                   // [vi, alteHöhe] — für den Abriss
        // gewachsener Hang vor dem Eingriff (für die Überblendung am Rand der Halfpipe): Ausschnitt der Höhenkarte
        const bx0 = Math.max(0, x0 - 2), by0 = Math.max(0, y0 - 2), bw = Math.min(gridSize - 1, x1 + 2) - bx0 + 1, bh = Math.min(gridSize - 1, y1 + 2) - by0 + 1;
        const orig = new Float32Array(bw * bh);
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) orig[j * bw + i] = heightmap[(by0 + j) * gridSize + bx0 + i] * hScale;
        const hillG = (fx, fy) => {
            const u = Math.max(0, Math.min(bw - 1.001, fx - bx0)), v = Math.max(0, Math.min(bh - 1.001, fy - by0)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * bw + i;
            return (orig[q] * (1 - a) + orig[q + 1] * a) * (1 - b) + (orig[q + bw] * (1 - a) + orig[q + bw + 1] * a) * b;
        };
        const hill = sculpt.plane ? (al, ac) => hillG(cgx + al * fall.dx - ac * fall.dy, cgy + al * fall.dy + ac * fall.dx) : null;
        for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
            const rx = gx - cgx, ry = gy - cgy;
            const along = rx * fall.dx + ry * fall.dy;          // längs zur Falllinie
            const across = -rx * fall.dy + ry * fall.dx;        // quer dazu
            if (Math.abs(along) > halfLen + ext || Math.abs(across) > sideW) continue;
            const dh = sculpt.plane ? sculpt(along, across, pitch) : sculpt(Math.max(-1, Math.min(1, along / halfLen)), across);
            const vi = gy * gridSize + gx;
            // Einfärbung: Mulde/Tisch eisig (nach Tiefe/Höhe), Deckkante als blaue Linie
            if (sculpt.tint) { const tv = sculpt.tint(along / halfLen, across, dh); if (tv > RUN_TINT[vi]) { RUN_TINT[vi] = tv; markDirty = true; } }
            const h = heightmap[vi];
            let nh;
            if (sculpt.plane) {
                // ===== BAUWERK AUF EBENE (Halfpipe) =====
                // Die Schale ist ein starres, ebenes Bauteil. Das Gelände wird
                // deshalb im Grundriss auf DIESE Ebene + Profil gesetzt (gesenkt
                // ODER angehoben) — nicht relativ zum welligen Hang, sonst ragt
                // an einer Kuppe der Schnee mitten durch Boden und Walls.
                const planeY = midY - Math.tan(pitch) * along * tile + Math.tan(roll) * across * tile;
                const kP = pipeK(along, across);
                // im Randstreifen liegt die Schneeform auf dem gewachsenen Hang: das Gelände darunter etwas absenken, sonst stechen seine Kanten durch
                const sink = 0.3 * (1 - kP) * smooth01((PIPE.W - Math.abs(across)) / 1.6) * smooth01((PIPE.L - Math.abs(along)) / 1.6);
                const target = (h * hScale + (planeY + dh - h * hScale) * kP - sink) / hScale;
                // volle Form über die ganze Schneefläche, dahinter über gut zwei Kacheln zurück auf den Hang
                const wA = 1 - smooth01((Math.abs(across) - PIPE.W) / 2.2);
                const wL = 1 - smooth01((Math.abs(along) - PIPE.L) / 2.4);
                const w = Math.max(0, Math.min(1, wA * wL));
                if (w <= 0.01) continue;
                nh = h + (target - h) * w;
            } else {
                // Form relativ zur vorhandenen Höhe (u = −1 oben .. +1 unten)
                if (Math.abs(dh) < 0.01) continue;
                nh = h + dh / hScale;
            }
            changed.push(vi, h);
            heightmap[vi] = nh;
            pos.setY(vi, nh * hScale);
        }
        pos.needsUpdate = true;
        recomputeTerrainNormals();
        // auch hier die Bäume auf die neue Geländehöhe nachsetzen
        if (forest?.userData?.reseat) forest.userData.reseat(cgx, cgy, Math.max(len, width) + 4);
        // Gletschereis liegt als eigenes Mesh auf dem Gelände — mitziehen, sonst
        // deckt es die Mulde wie eine alte Schneedecke zu.
        if (glacier?.userData?.reseat) glacier.userData.reseat(cgx, cgy, Math.max(len, width) + 6);
        if (sculpt.tint) repaintSnowCover();                 // Einfärbung sofort sichtbar
        return { midY, pitch, roll, changed, rad, hill };
    }
    /** Geländeänderung einer Anlage rückgängig machen (Abriss). */
    function restoreRunStrip(cgx, cgy, strip) {
        if (!strip?.changed?.length) return;
        const pos = terrain.geometry.attributes.position;
        for (let k = 0; k < strip.changed.length; k += 2) {
            const vi = strip.changed[k], h = strip.changed[k + 1];
            heightmap[vi] = h; pos.setY(vi, h * hScale); if (RUN_TINT[vi]) { RUN_TINT[vi] = 0; markDirty = true; }
        }
        pos.needsUpdate = true;
        recomputeTerrainNormals();
        const r = (strip.rad || 16) + 4;
        if (forest?.userData?.reseat) forest.userData.reseat(cgx, cgy, r);
        if (glacier?.userData?.reseat) glacier.userData.reseat(cgx, cgy, r);
        repaintSnowCover();
    }

    // ===== SCHNEEDECKE, WETTER & TAUWETTER =====
    // Die Schneegrenze ist NICHT fix: sie wandert mit dem Wetter. Bei starkem
    // Schneefall sinkt sie bis ins Tal (alles weiß), in Warmphasen steigt sie
    // weit den Berg hinauf und legt die Wiesen frei. Kunstschnee aus den
    // Kanonen hält sich auch unterhalb der Grenze — bis er wegtaut.
    // (SNOW_BASE / _snowLine / cannons / CANNON_ARC sind oben deklariert)
    function snowLineY() { return _maxH * weather.snowLine; }
    /** 0..1 mit weichem Ein-/Ausblenden (smoothstep) — für sanfte Ränder. */
    function smooth01(x) {
        const v = Math.max(0, Math.min(1, x));
        return v * v * (3 - 2 * v);
    }
    const rollPhase = () => {
        const total = WEATHER_PHASES.reduce((s, p) => s + p.w, 0);
        let r = Math.random() * total;
        for (const q of WEATHER_PHASES) { r -= q.w; if (r <= 0) return q; }
        return WEATHER_PHASES[0];
    };
    /** Nächste Phase übernehmen und gleich die übernächste vorhersagen. */
    const pickWeather = () => {
        const p = weather.next || rollPhase();
        weather.phase = p;
        weather.next = rollPhase();                   // das ist die Vorhersage im HUD
        // Ziel-Schneegrenze, nach oben auf den Gipfel begrenzt
        weather.target = Math.min(0.92, SNOWLINE_NORM * p.line);
        weather.targetFall = p.snowfall;
        weather.timer = 45 + Math.random() * 60;      // Phase hält 45–105 s
    };
    // Wetter fortschreiben; gibt true zurück, wenn sich die Schneegrenze
    // spürbar verschoben hat und das Terrain neu eingefärbt werden muss.
    function updateWeather(dt) {
        weather.timer -= dt;
        if (weather.timer <= 0) pickWeather();
        // weiche Annäherung, damit der Schnee nicht springt. Absinken (es
        // schneit zu) geht schneller als Ansteigen (Tauen braucht länger).
        const falling = weather.target < weather.snowLine;
        weather.snowLine += (weather.target - weather.snowLine) * Math.min(1, dt * (falling ? 0.16 : 0.06));
        weather.snowfall += (weather.targetFall - weather.snowfall) * Math.min(1, dt * 0.35);
        // Schnee auf den Baumkronen: baut sich beim Schneien auf und rutscht
        // in Warmphasen langsam wieder ab.
        // Die Schneelast auf den Kronen folgt dem SCHNEEFALL: leichtes Rieseln
        // zuckert an, starker Schneefall packt voll zu. Hört es auf zu
        // schneien (oder kommt der Föhn), taut die Last über die langsame
        // Abwärts-Annäherung unten von selbst wieder ab.
        // Neuschnee abseits der Pisten: wächst, solange es schneit (bei dichtem Fall in gut einer Minute auf
        // volle Tiefe), und setzt sich danach über viele Minuten – tagsüber in der Sonne etwas schneller.
        weather.powder = Math.max(0, Math.min(1, (weather.powder ?? 0.45)
            + dt * (Math.max(0, weather.snowfall - 0.08) * 0.02 - 0.0016 - 0.0014 * dayNow)));
        const loadTarget = smooth01((weather.snowfall - 0.05) / 0.75);
        weather.treeLoad += (loadTarget - weather.treeLoad) * Math.min(1, dt * (loadTarget > weather.treeLoad ? 0.22 : 0.05));
        if (forest?.userData?.setSnowLoad) forest.userData.setSnowLoad(weather.treeLoad);
        if (forestBelt?.userData?.setSnowLoad) forestBelt.userData.setSnowLoad(weather.treeLoad);
        // Der Wald im Umland zieht mit, sonst stünde hinter der Kante ein dunkler Wald neben einem verschneiten.
        if (surround) surround.userData.setSnowLoad(weather.treeLoad);
        snowU.uFreshLoad.value = weather.treeLoad;
        snowU.uPowder.value = Math.max(0.3, Math.min(1, ((weather.powder ?? 0.45) - 0.12) * 1.5));     // Aussehen: nie ganz Altschnee (nur die Optik – das Fahren liest weather.powder)
        // Tauwetter: bei mildem Wetter und Föhn wird der Schnee zu Sulz (nasser Glanz, Schmelzmulden), tagsüber stärker
        {
            const mk = weather.phase && weather.phase.key, want = (mk === 'warm' ? 1 : mk === 'mild' ? 0.5 : 0) * (0.45 + 0.55 * dayNow);
            snowU.uMelt.value += (want - snowU.uMelt.value) * Math.min(1, dt * 0.05);
        }
        // Felsen bekommen nur einen Hauch Schnee — halb so viel wie die Bäume.
        if (rocks?.userData?.setSnow) rocks.userData.setSnow(weather.treeLoad * 0.5);
        _snowLine = snowLineY();
        updateSnowLine();                              // die Schneegrenze wandert stufenlos (Stellgröße des Materials)
        return Math.abs(weather.snowLine - _lastPaintedLine) > 0.003;
    }
    // ===== SCHNEEDECKE IN SCHEIBEN =====
    // Dieselbe Rechnung wie `stepSnowCover` + `repaintSnowCover`, aber über mehrere Bilder verteilt (`SNOW_SLICE` Rasterpunkte
    // je Bild). Hochgeladen wird am Ende nur, wenn sich wirklich etwas geändert hat – liegt kein Neuschnee und taut nichts,
    // bleibt die Grafikkarte in Ruhe.
    const SNOW_SLICE = 70000;
    var snowJob = null;      // `var`: der Bildtakt läuft schon während des Aufbaus der Szene und fragt danach
    function startSnowJob(sdt) {
        if (snowJob) snowJobStep(true);                  // ein alter Auftrag wird erst zu Ende gebracht
        applySnowmaking();                               // Kanonen schneien ihren Sektor nach
        const f = weather.snowfall, limit = snowLineY();
        snowJob = { i: 0, add: f >= 0.22 ? sdt * 0.075 * f : 0, rate: sdt * 0.025, limit, warm: Math.max(1, limit * 0.6), ch: false };
    }
    function snowJobStep(all) {
        const J = snowJob; if (!J) return;
        const geo = terrain?.geometry, sn = geo?.attributes?.aSnow, arr = sn ? sn.array : null;
        const n = gridSize * gridSize, lcs = world.landcover, end = all ? n : Math.min(n, J.i + SNOW_SLICE);
        const { add, rate, limit, warm } = J;
        let ch = J.ch;
        for (let vi = J.i; vi < end; vi++) {
            const lc = lcs[vi];
            let s = 0;
            if (lc !== 2) {                              // auf Wasser bleibt nichts liegen
                s = SNOW_BASE[vi];
                if (add > 0 && s < 1) s = Math.min(1, s + add);
                if (s > 0) {
                    const h = heightmap[vi] || 0;
                    if (h < limit) s = Math.max(0, s - rate * (0.25 + Math.min(1, (limit - h) / warm)));      // unterhalb der Grenze taut es
                }
                SNOW_BASE[vi] = s;
            }
            if (arr) {
                const a = lc === 8 ? 1 : s;              // Gletscher immer weiß
                if (a !== arr[vi]) { arr[vi] = a; ch = true; }
            }
        }
        J.i = end; J.ch = ch;
        if (end < n) return;
        snowJob = null;
        const bins = snowU.uFresh.value;
        for (let b = 0; b < FRESH_BINS; b++) {
            let s = bins[b];
            if (add > 0 && s < 1) s = Math.min(1, s + add);
            if (s > 0) {
                const h = (b / (FRESH_BINS - 1)) * FRESH_TOP;
                if (h < limit) s = Math.max(0, s - rate * (0.25 + Math.min(1, (limit - h) / warm)));
            }
            bins[b] = s;
        }
        _lastPaintedLine = weather.snowLine;
        updateSnowLine();
        if (sn && ch) sn.needsUpdate = true;
        if (geo && markDirty) {
            const mk = geo.attributes.aMark, ma = mk.array;
            for (let vi = 0; vi < RUN_TINT.length; vi++) ma[vi * 2] = RUN_TINT[vi];
            mk.needsUpdate = true; markDirty = false;
        }
        if (geo && groundDirty) { geo.attributes.color.needsUpdate = true; geo.attributes.aMark.needsUpdate = true; groundDirty = false; }
        repaintPisteBeds();
        repaintBuildingPads();
    }
    // Beschneiung anwenden: alle Kanonen mit Wasser machen ihren Sektor weiß
    function applySnowmaking() {
        if (!cannons.length) return;
        // Ohne Stausee läuft die Kanone nur im Notbetrieb (kurze Reichweite),
        // mit genug Wasser erreicht sie ihre volle Wurfweite.
        const power = cannonPower();
        for (const c of cannons) {
            // Die Kanone bläst entlang ihrer lokalen +X-Achse (so steht das Modell).
            // Bei rotation.y = rot zeigt +X im Weltraum auf (cos rot, -sin rot).
            const dirX = Math.cos(c.rot), dirY = -Math.sin(c.rot);
            const R = c.range * power;
            const x0 = Math.max(0, Math.floor(c.gx - R)), x1 = Math.min(gridSize - 1, Math.ceil(c.gx + R));
            const y0 = Math.max(0, Math.floor(c.gy - R)), y1 = Math.min(gridSize - 1, Math.ceil(c.gy + R));
            for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
                const dx = gx - c.gx, dy = gy - c.gy;
                const dist = Math.hypot(dx, dy);
                if (dist > R || dist < 0.5) continue;
                // nur im Strahlkegel (Richtung + Öffnungswinkel)
                const dot = (dx / dist) * dirX + (dy / dist) * dirY;
                const cosHalf = Math.cos(CANNON_ARC / 2);
                if (dot < cosHalf) continue;
                const vi = gy * gridSize + gx;
                if (lcAt(gx, gy) === 2) continue;                    // kein Schnee auf Wasser
                // WEICHER RAND: zum Rand des Kegels und zur maximalen Wurfweite
                // hin nimmt die Schneemenge ab, statt hart abzubrechen.
                const fRad = smooth01((R - dist) / (R * 0.32));
                const fArc = smooth01((dot - cosHalf) / ((1 - cosHalf) * 0.45));
                const cover = Math.min(1, fRad * fArc);
                if (cover <= 0.02) continue;
                if (cover > SNOW_BASE[vi]) SNOW_BASE[vi] = cover;
            }
        }
    }
    // Einfärbung modellierter Anlagen (0..1): Pipe-Mulde eisig-blau, Deckkante blau —
    // sonst ist eine weiße Mulde im weißen Schnee praktisch unsichtbar.
    const RUN_TINT = new Float32Array(gridSize * gridSize);
    let markDirty = false;        // Anlagen-Einfärbung bzw. Kronendach geändert -> aMark neu hochladen
    let groundDirty = false;      // Untergrundfarbe geändert (gerodet, planiert) -> color neu hochladen
    // Höhe der obersten Neuschnee-Stufe fürs Umland (dort können Berge etwas über die Karte hinausragen)
    const FRESH_TOP = _maxH * 1.5;
    snowU.uFreshTop.value = FRESH_TOP * hScale;
    /** Schneegrenze ans Material geben: darüber liegt Naturschnee, im Band darunter läuft er aus. */
    function updateSnowLine() {
        const limit = snowLineY();
        snowU.uSnowLine.value = limit * hScale;
        snowU.uSnowBand.value = Math.max(1, limit * 0.30) * hScale;
    }
    /**
     * Schneedecke neu zeichnen. Wie der Schnee aussieht, rechnet das Schnee-Material für jeden
     * Bildpunkt (SnowSurface.js); hier werden nur seine Eingaben nachgeführt: die Schneegrenze,
     * der liegende Neu-/Kunstschnee je Rasterpunkt und – wenn sich etwas geändert hat – die
     * Einfärbung der Anlagen und der Untergrund. Läuft alle paar Sekunden.
     */
    function repaintSnowCover() {
        const geo = terrain?.geometry;
        if (!geo?.attributes?.aSnow) return;
        _lastPaintedLine = weather.snowLine;
        updateSnowLine();
        const sn = geo.attributes.aSnow, arr = sn.array, lcs = world.landcover;
        for (let vi = 0; vi < arr.length; vi++) {
            const lc = lcs[vi];
            arr[vi] = lc === 8 ? 1 : lc === 2 ? 0 : SNOW_BASE[vi];    // Gletscher immer weiß, Wasser nie
        }
        sn.needsUpdate = true;
        if (markDirty) {
            const mk = geo.attributes.aMark, ma = mk.array;
            for (let vi = 0; vi < RUN_TINT.length; vi++) ma[vi * 2] = RUN_TINT[vi];
            mk.needsUpdate = true; markDirty = false;
        }
        if (groundDirty) { geo.attributes.color.needsUpdate = true; geo.attributes.aMark.needsUpdate = true; groundDirty = false; }
        repaintPisteBeds();
        repaintBuildingPads();
    }
    /**
     * Vorplätze der Gebäude einfärben. Liegt Schnee, sind sie hell; ist der
     * Boden getaut, werden sie zu einem gräulich-erdigen Platz — sonst bliebe
     * mitten auf der grünen Wiese eine weiße Scheibe stehen.
     */
    function repaintBuildingPads() {
        for (const pd of buildingPads) {
            const x = Math.max(0, Math.min(gridSize - 1, Math.round(pd.gx)));
            const y = Math.max(0, Math.min(gridSize - 1, Math.round(pd.gy)));
            const cov = smooth01(snowCoverAt(y * gridSize + x));
            // aper: heller Kies-/Erdton, verschneit: fast weiß
            pd.mat.color.setRGB(
                0.55 + (0.93 - 0.55) * cov,
                0.54 + (0.95 - 0.54) * cov,
                0.50 + (0.98 - 0.50) * cov);
        }
    }
    /**
     * Schneebetten der gebauten Pisten an den Schneezustand angleichen. Weiß,
     * solange Schnee liegt; grün, wo die Piste ausgeapert ist. Der Gast muss
     * dort ohnehin laufen — jetzt sieht man auch, warum.
     */
    /**
     * Verschleiß-Geometrie an ein Pistenbett hängen: Schneehaufen und
     * Dreckflecken mit eigener Schwelle, die mit dem Abschnitts-Verschleiß
     * wachsen und hinter der Walze wieder verschwinden. Funktioniert für
     * gebaute Pisten UND die Startabfahrt (die hat kein Band-Mesh).
     */
    function attachWearFx(bedRec, pts, widthTiles) {
        const nPairs = bedRec.groom.length;
        const mounds = [], muds = [];
        let trav = 0;
        for (let seg = 0; seg < pts.length - 1; seg++) {
            const a4 = pts[seg], b4 = pts[seg + 1];
            const segL = Math.hypot(b4.gx - a4.gx, b4.gy - a4.gy) || 0.001;
            const px4 = -(b4.gy - a4.gy) / segL, py4 = (b4.gx - a4.gx) / segL;
            trav += segL;
            // Deutlich DICHTER als vorher: viele kleine Buckel statt weniger
            // grober Klumpen. Pro Stelle streuen drei Punkte quer zur Piste.
            if (trav > 0.85) {
                trav = 0;
                for (let k4 = 0; k4 < 3; k4++) {
                    const h4 = ((seg * 2654435761 + k4 * 40503) >>> 7) & 4095;
                    const lat = (((h4 & 255) / 255) - 0.5) * widthTiles * 1.7;
                    const jitter = (((h4 >> 8) & 15) / 15 - 0.5) * 0.8;
                    const gx4 = a4.gx + px4 * lat + (b4.gx - a4.gx) / segL * jitter;
                    const gy4 = a4.gy + py4 * lat + (b4.gy - a4.gy) / segL * jitter;
                    const rec4 = { gx: gx4, gy: gy4,
                        segIdx: Math.min(nPairs - 1, Math.round(seg / (pts.length - 1) * (nPairs - 1))),
                        thr: 0.1 + ((h4 >> 4) & 15) / 15 * 0.62,   // breit gestreute Schwellen
                        rot: h4 * 0.11,
                        size: 0.5 + ((h4 >> 9) & 7) / 7 * 0.75,    // stark variierende Größe
                        gi: 0 };
                    rec4.gi = Math.max(0, Math.min(gridSize - 1, Math.round(gy4))) * gridSize
                            + Math.max(0, Math.min(gridSize - 1, Math.round(gx4)));
                    mounds.push(rec4);
                    // Jede vierte Stelle ist zusätzlich ein Matsch-Kandidat —
                    // sichtbar wird sie aber nur, wo KEIN Schnee liegt.
                    if ((h4 & 3) === 0) muds.push({ ...rec4, size: rec4.size * 0.9 });
                }
            }
        }
        // Kleine, flache Schneebuckel — bewusst zart, sie sollen die Piste
        // texturieren und nicht als Findlinge herumliegen.
        const moundGeo = new THREE.SphereGeometry(0.2, 6, 4);
        moundGeo.scale(1, 0.3, 1.5);
        const moundInst = new THREE.InstancedMesh(moundGeo,
            new THREE.MeshStandardMaterial({ color: 0xe8eef7, roughness: 0.95 }),
            Math.max(1, mounds.length));
        // Matsch: flache braune Lachen auf aperem Grund
        const mudGeo = new THREE.SphereGeometry(0.26, 7, 4);
        mudGeo.scale(1.3, 0.1, 1.1);
        const mudInst = new THREE.InstancedMesh(mudGeo,
            new THREE.MeshStandardMaterial({ color: 0x6b5b45, roughness: 1 }),
            Math.max(1, muds.length));
        const zero = new THREE.Matrix4().makeScale(0.001, 0.001, 0.001);
        for (let k = 0; k < moundInst.count; k++) moundInst.setMatrixAt(k, zero);
        for (let k = 0; k < mudInst.count; k++) mudInst.setMatrixAt(k, zero);
        scene.add(moundInst); scene.add(mudInst);
        bedRec.wearFx = [
            { inst: moundInst, list: mounds, maxS: 1.0, needSnow: true },
            { inst: mudInst, list: muds, maxS: 1.0, needSnow: false }
        ];
    }
    function repaintPisteBeds() {
        for (const bed of pisteBeds) {
            // Zustand je Eckpunkt ans Band geben: liegt dort Schnee, und wie frisch ist der
            // Abschnitt gewalzt? Das Material macht daraus Raupenbahnen und Rillen (frisch),
            // graublaue Fahrspuren (verspurt) oder blendet das Band aus (ausgeapert). Direkt
            // hinter der Raupe springt der Abschnitt deshalb sichtbar auf „frisch" zurück.
            const st = bed.geo ? bed.geo.attributes.aState : null;
            if (st) {
                const arr = st.array, grid = bed.grid, gi2 = bed.gIdx, gr = bed.groom, last = gr.length - 1;
                for (let v = 0, gi = 0; v < gi2.length; v++, gi += 2) {
                    const gx = Math.max(0, Math.min(gridSize - 1, Math.round(grid[gi])));
                    const gy = Math.max(0, Math.min(gridSize - 1, Math.round(grid[gi + 1])));
                    arr[v * 2] = smooth01(snowCoverAt(gy * gridSize + gx));
                    arr[v * 2 + 1] = gr[Math.min(last, gi2[v])];
                }
                st.needsUpdate = true;
            }
            // Buckel/Dreck: wachsen mit dem Verschleiß, verschwinden hinter
            // der Walze (groom springt auf 1 -> Skalierung auf 0).
            if (bed.wearFx) {
                for (const fx of bed.wearFx) {
                    for (let k = 0; k < fx.list.length; k++) {
                        const rec4 = fx.list[k];
                        const wear = 1 - (bed.groom ? bed.groom[rec4.segIdx] : 1);
                        // Schneebuckel nur auf Schnee, Matsch nur auf aperem
                        // Grund — auf der Wiese bilden sich keine Schneehügel.
                        const cov4 = snowCoverAt(rec4.gi);
                        const gate = fx.needSnow ? smooth01((cov4 - 0.35) / 0.3)
                                                 : smooth01((0.45 - cov4) / 0.3);
                        // Matsch verschwindet beim Walzen nicht, er verteilt
                        // sich nur — daher bleibt ein Sockel stehen.
                        const wr2 = fx.needSnow ? wear : Math.max(wear, 0.35);
                        const sc = Math.max(0.001,
                            smooth01((wr2 - rec4.thr) / 0.3) * fx.maxS * rec4.size * gate);
                        const wp4 = worldPosSmooth(rec4.gx, rec4.gy);
                        _fxV.set(wp4.x, wp4.y + 0.03, wp4.z);
                        _fxQ.setFromAxisAngle(_fxUp, rec4.rot);
                        _fxS.set(sc, sc, sc);
                        _fxM.compose(_fxV, _fxQ, _fxS);
                        fx.inst.setMatrixAt(k, _fxM);
                    }
                    fx.inst.instanceMatrix.needsUpdate = true;
                }
            }
        }
    }
    // Wiederverwendete Rechenobjekte für die Verschleiß-Geometrie
    const _fxM = new THREE.Matrix4(), _fxQ = new THREE.Quaternion();
    const _fxV = new THREE.Vector3(), _fxS = new THREE.Vector3();
    const _fxUp = new THREE.Vector3(0, 1, 0);
    // Auch die STARTABFAHRT ist eine präparierte Piste: sie bekommt dasselbe Band wie jede
    // gebaute (Zustand je Abschnitt, Raupenbahnen, Farbe der Schwierigkeit) samt Haufen und
    // Dreck. Früher hatte sie gar kein Band und sah immer gleich aus, egal wie viele Gäste
    // durch waren.
    for (const rt of guestRoutes) {
        if (rt.kind !== 'piste' || !rt.path || rt.bed) continue;
        const w = rt.snowW || PISTE_WIDTHS.wide;
        if (!rt.diff) rt.diff = pisteDifficulty(rt.path);
        const bedRec = buildPisteBand(rt.path, w, PISTE_RGB[rt.diff] || PISTE_RGB.blue);
        attachWearFx(bedRec, rt.path, w);
        bedRec.route = rt;
        rt.bed = bedRec;
        pisteBeds.push(bedRec);
    }
    refreshPisteJoins();

    /**
     * ORTSCHAFTEN PLATZIEREN.
     *
     * Läuft bewusst SPÄT, weil flattenUnderBuilding/place erst hier verfügbar
     * sind — nur so lassen sich Ortsplatz und Parkplatz sauber ins Gelände
     * einebnen statt schief im Hang zu hängen.
     *
     * Die Orte liegen in verschiedenen ECKEN der Karte, damit sie weit
     * auseinanderliegen und jeder ein eigenes Einzugsgebiet hat.
     */
    function placeVillages() {
        // Zahl der Orte nach der URSPRÜNGLICHEN Stellung des Levels in der Kampagne: die Reihenfolge darf sich
        // ändern (neues Level eingeschoben), ohne dass bestehende Gebiete einen Ort dazubekommen oder verlieren.
        const VILL_RANK = { mittelgebirge: 0, vorland: 1, alpen: 1, schweiz: 2, frankreich: 3, italien: 4, norwegen: 5, rockies: 6, kanada: 7, anden: 8, japan: 9 };
        const lvlIdx = VILL_RANK[level?.id] ?? level?.index ?? 0;
        const nVill = lvlIdx === 0 ? 1 : lvlIdx >= 6 ? 3 : 2;
        const style = VSTYLE[level?.id] || 'alpin';
        const names = (VNAMES[level?.id] || VNAMES.alpen).slice();

        // --- Kandidaten: die vier Kartenecken, nach Eignung bewertet ---
        const M = 34;
        const CORNERS = [
            { gx: IN0 + M, gy: IN0 + M }, { gx: IN1 - M, gy: IN0 + M },
            { gx: IN1 - M, gy: IN1 - M }, { gx: IN0 + M, gy: IN1 - M }
        ];
        /** Sucht nahe einem Zielpunkt die flachste, tiefste bebaubare Stelle. */
        const bestNear = (cx, cy, radius) => {
            let best = null;
            for (let gy = Math.max(IN0 + M, cy - radius); gy <= Math.min(IN1 - M, cy + radius); gy += 4) {
                for (let gx = Math.max(IN0 + M, cx - radius); gx <= Math.min(IN1 - M, cx + radius); gx += 4) {
                    const idx = gy * gridSize + gx;
                    const lc2 = world.landcover[idx];
                    if (lc2 === 2 || lc2 === 3 || lc2 === 8) continue;    // Wasser/Fels/Eis
                    // auch die Umgebung muss trocken sein — ein Ort am
                    // Seeufer hätte sonst Häuser im Wasser stehen
                    let wet = false;
                    for (let dy = -8; dy <= 8 && !wet; dy += 4)
                        for (let dx = -8; dx <= 8; dx += 4) {
                            const ni = (gy + dy) * gridSize + (gx + dx);
                            if (world.landcover[ni] === 2) { wet = true; break; }
                        }
                    if (wet) continue;
                    const h0 = heightmap[idx];
                    let span2 = 0;
                    for (let dy = -6; dy <= 6; dy += 3)
                        for (let dx = -6; dx <= 6; dx += 3) {
                            const hh = heightmap[(gy + dy) * gridSize + (gx + dx)];
                            span2 = Math.max(span2, Math.abs(hh - h0));
                        }
                    if (span2 > 11) continue;                              // zu steil
                    // Bewertung: flach und tief gelegen ist gut, Nähe zur Ecke auch
                    const score = span2 * 2 + h0 * 0.15 + Math.hypot(gx - cx, gy - cy) * 0.35;
                    if (!best || score < best.score) best = { gx, gy, score };
                }
            }
            return best;
        };

        const spots = [];

        // --- HAUPTORT: neben der Talstation, aber NICHT darauf ---
        // Er muss zu Fuß erreichbar bleiben (sonst kämen die Startgäste nie
        // zum Lift), liegt aber quer zur Liftachse versetzt, damit der Lift
        // nicht mitten im Dorf beginnt.
        {
            const axX = RSX - RVX, axY = RSY - RVY;
            const axL = Math.hypot(axX, axY) || 1;
            const px2 = -axY / axL, py2 = axX / axL;
            let main = null;
            for (const side of [1, -1]) {
                for (const dist of [17, 20, 14, 23]) {
                    const cx = RVX + px2 * side * dist - (axX / axL) * 6;
                    const cy = RVY + py2 * side * dist - (axY / axL) * 6;
                    const f = bestNear(Math.round(cx), Math.round(cy), 10);
                    if (f && Math.hypot(f.gx - RVX, f.gy - RVY) > 12) { main = f; break; }
                }
                if (main) break;
            }
            // Notplatz, falls nichts Passendes frei ist: neben der Talstation, aber mit Abstand zum Kartenrand
            spots.push(main || { gx: Math.max(IN0 + M, Math.min(IN1 - M, RVX)), gy: Math.max(IN0 + M, Math.min(IN1 - M, RVY + (RVY > (IN0 + IN1) / 2 ? -18 : 18))) });
        }

        // --- NEBENORTE: in den ENTFERNTESTEN Ecken, weit weg vom Hauptort ---
        if (nVill > 1) {
            const far = CORNERS.map((c, i) => ({ i, c,
                d: Math.hypot(c.gx - spots[0].gx, c.gy - spots[0].gy) }));
            far.sort((a, b) => b.d - a.d);                 // entfernteste Ecke zuerst
            for (const { c } of far) {
                if (spots.length >= nVill) break;
                const f = bestNear(c.gx, c.gy, 30);
                if (!f) continue;
                if (spots.some(sp => Math.hypot(sp.gx - f.gx, sp.gy - f.gy) < 95)) continue;
                spots.push(f);
            }
        }

        // Kampagne: die Orte liegen draußen im Tal (rivalSetup), im Gebiet bleibt nur der Hauptort. Nebenorte alter Stände stehen weiter,
        // wenn der Spieler dort schon gebaut hat – sonst hingen seine Häuser und Bahnen ohne Straße in der Luft.
        if (world.valley) {
            const sv = opts.save, sh = !sv ? 0 : sv.land >= 3 ? 0 : sv.land === 2 ? IN0 - 64 : IN0, near = (sp) => (sv?.log || []).some(a => {
                const hit = (x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - sp.gx, y - sp.gy) < 48, w = (x, z) => hit((+x + half) / tile, (+z + half) / tile);
                return a.a === 'b' ? hit(+a.x + sh, +a.y + sh) : a.a === 'p' ? (a.pts || []).some(q => hit(+q[0] + sh, +q[1] + sh)) : a.a === 'r' ? hit(+a.x0 + sh, +a.y0 + sh) || hit(+a.x1 + sh, +a.y1 + sh) : a.a === 'l' ? w(a.ax, a.az) || w(a.bx, a.bz) : false;
            });
            nearOld = Array.isArray(sv?.nv) ? sv.nv.filter(k => k > 0 && spots[k]) : spots.map((_, k) => k).filter(k => k > 0 && near(spots[k]));
        } else nearOld = spots.map((_, k) => k).slice(1);
        spots.forEach((sp, i) => {
            if (i && !nearOld.includes(i)) return;
            const vname = names[i % names.length];
            // Jeder Ort ist anders: Größe und Ausrichtung variieren.
            // ===== ORTSGRÖSSE WÜRFELN =====
            // Der Hauptort ist der größte, die Nebenorte streuen deutlich —
            // vom Weiler mit fünf Höfen bis zum ausgewachsenen Bergdorf.
            // Der Seed ist ortsspezifisch, damit dieselbe Karte reproduzierbar
            // bleibt, die Orte untereinander sich aber klar unterscheiden.
            let vseed = ((i + 1) * 2246822519 + INS * 374761393) >>> 0;
            const vrand = () => { vseed = (vseed * 1664525 + 1013904223) >>> 0; return vseed / 4294967296; };
            const wish = i === 0 ? 2.4 + vrand() * 1.0        // Hauptort: gross
                       : 0.7 + vrand() * vrand() * 2.6;       // Nebenorte: meist klein
            const v = makeVillage({ style, name: vname, size: wish, seed: i * 977 + INS });
            // Tatsächliche Ausdehnung aus dem Modell übernehmen: ein grosser
            // Ort braucht mehr eingeebnete und waldfreie Fläche als ein Weiler.
            const vRad = Math.ceil((v.userData.radius || 8) + 2.5);
            const wx = sp.gx * tile - half, wz = sp.gy * tile - half;
            const st2 = footprintStats(sp.gx, sp.gy, vRad);
            flattenUnderBuilding(sp.gx, sp.gy, vRad, st2.minY);            // Ortsplatz einebnen
            v.position.set(wx, st2.minY - 0.05, wz);
            // Auch der Ort steht achsenparallel — die zufällige Schrägstellung
            // ließ Häuser, Straßen und Parkplatz gegeneinander verdreht wirken.
            // Die Variation steckt jetzt in der Viertelumdrehung, nicht im Winkel.
            v.rotation.y = snapYaw(Math.atan2(-wx, -wz)) + Math.floor(vrand() * 4) * (Math.PI / 2);
            scene.add(v);
            // Ortsfläche im Raster sperren, damit weder Straßen noch
            // Gebäude mitten im Dorf landen.
            {
                // Als SCHEIBE sperren, nicht als Quadrat: der Ort ist rund,
                // ein Quadrat mit Kantenlänge 2·vRad blockierte an den Ecken
                // viel freies Land und drängte Straße und Parkplatz unnötig
                // weit weg.
                const r2 = vRad * vRad;
                for (let dy = -vRad; dy <= vRad; dy++) for (let dx = -vRad; dx <= vRad; dx++) {
                    if (dx * dx + dy * dy > r2) continue;
                    const x = Math.round(sp.gx + dx), y = Math.round(sp.gy + dy);
                    if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) continue;
                    occGrid[y * gridSize + x] = OCC_BUILD;
                    occOwner.set(x + ',' + y, 'village');
                }
            }
            // Kein Dorf im Wald: Bäume im Ortsbereich weichen. Zwei gekreuzte
            // Linien decken die runde Ortsfläche zuverlässig ab.
            clearForestAlongPath([{ gx: sp.gx - vRad, gy: sp.gy }, { gx: sp.gx + vRad, gy: sp.gy }]);
            clearForestAlongPath([{ gx: sp.gx, gy: sp.gy - vRad }, { gx: sp.gx, gy: sp.gy + vRad }]);
            clearUnder(v);                                       // und jedes Haus, das zwischen den Linien steht
            // Bei einem Straßendorf reichen zwei Linien nicht — die Diagonalen
            // decken die längliche Fläche mit ab.
            if (v.userData.layout === 'strasse') {
                const dq = Math.round(vRad * 0.72);
                clearForestAlongPath([{ gx: sp.gx - dq, gy: sp.gy - dq }, { gx: sp.gx + dq, gy: sp.gy + dq }]);
                clearForestAlongPath([{ gx: sp.gx - dq, gy: sp.gy + dq }, { gx: sp.gx + dq, gy: sp.gy - dq }]);
            }

            // ===================================================
            //  ERSCHLIESSUNG — geplant vom AccessPlanner
            //  -------------------------------------------------
            //  Die gesamte Planung (Ortseingang, Hauptstraße um Hindernisse,
            //  Parkplatz außerhalb des Ortes, Einfahrtsstich, Haltestelle)
            //  steckt in einem eigenen, isoliert getesteten Modul. Hier
            //  wird nur noch gebaut, was der Plan vorgibt.
            const vgx = Math.round(sp.gx), vgy = Math.round(sp.gy);
            const plan = planVillageAccess({
                gridSize, vgx, vgy, vRad, lo: IN0, hi: IN1,
                blocked: (x, y) => occAt(x, y) === OCC_BUILD,
                buildable: (x, y) => tileBuildable(x, y),
                avoid: (x, y) => nearPisteOrLift(x, y, 5),
                lotSize: footprintSize(6.5),
                anchorX: (i === 0) ? RVX : sp.gx,
                anchorY: (i === 0) ? RVY : sp.gy,
                wantBusStop: i === 0
            });
            const { dirX, dirY } = plan;
            const bx = plan.edge.x, by = plan.edge.y;

            // ----- Ort zur Zufahrt drehen: das Ortsschild steht am Eingang -----
            v.rotation.y = snapYaw(Math.atan2(plan.entry.x - vgx, plan.entry.y - vgy));
            clearUnder(v);                                       // erst jetzt stehen die Häuser an ihrem Platz

            // ----- Hauptstraße -----
            for (let k = 1; k < plan.mainWay.length; k++) clearForestAlongPath([plan.mainWay[k - 1], plan.mainWay[k]]);
            const mainRoad = addRoadCurve(plan.mainWay, 4.2);         // Ortseingang -> Kante
            // Am Ortseingang endet die Fahrbahn in einem Wendeplatz statt stumpf im Schnee …
            {
                const k0 = mainRoad.findIndex(c => occAt(Math.round(c.gx), Math.round(c.gy)) !== OCC_BUILD);
                const e0 = mainRoad[Math.max(0, k0)];
                if (e0) addRoadDisc(e0.gx, e0.gy, 3.1);
            }
            // … und am Kartenrand kommt sie aus einem Tunnel (Hauptort in der Kampagne: aus der Galerie der Stichstraße vom Tal).
            if (i === 0) outRoad = { x: bx * tile - half, z: by * tile - half, dx: dirX, dz: dirY };
            if (mainRoad.length > 2 && !(world.valley && i === 0)) addTunnelPortal(mainRoad[mainRoad.length - 1], mainRoad[mainRoad.length - 3], 4.2);
            const entryKeyV = roadKey(bx, by);
            roadEntries.push({ key: entryKeyV, gx: bx, gy: by });
            if (!carEntryKey) carEntryKey = entryKeyV;

            // ----- Parkplatz + Stich -----
            const pgxV = plan.lot ? plan.lot.gx : Math.round(vgx + dirX * (vRad + 8));
            const pgyV = plan.lot ? plan.lot.gy : Math.round(vgy + dirY * (vRad + 8));
            const yawP = plan.lot ? plan.yaw : snapYaw(Math.atan2(dirX, dirY));
            flattenUnderBuilding(pgxV, pgyV, 6, footprintStats(pgxV, pgyV, 6).minY);
            let stub = [];
            if (plan.lot && plan.stub) {
                clearForestAlongPath([plan.stub[0], plan.stub[plan.stub.length - 1]]);
                stub = addRoad(plan.stub[0].gx, plan.stub[0].gy,
                               plan.junction.gx, plan.junction.gy, 3.2);
            }
            // Fahrweg: rp[0] = Padkante, rp[last] = Kante. Der Anschluss an
            // die Hauptstraße erfolgt am Knoten; von dort der Rest der Straße.
            let jRoad = 0, jd = Infinity;
            if (plan.junction) for (let k = 0; k < mainRoad.length; k++) {
                const d = Math.hypot(mainRoad[k].gx - plan.junction.gx, mainRoad[k].gy - plan.junction.gy);
                if (d < jd) { jd = d; jRoad = k; }
            }
            const rp = stub.length ? stub.concat(mainRoad.slice(jRoad + 1)) : mainRoad.slice();

            // ----- Bushaltestelle (nur Hauptort) -----
            if (plan.busStop) {
                const B = plan.busStop;
                const bs = makeBusStop();
                const stB = footprintStats(B.gx, B.gy, 1.5);
                flattenUnderBuilding(B.gx, B.gy, 1.5, stB.minY);
                bs.position.set(B.gx * tile - half, stB.minY, B.gy * tile - half);
                bs.rotation.y = B.yaw;
                scene.add(bs); registerFlags(bs); clearUnder(bs);
                parcelClaim(B.ox, B.oy, B.n, OCC_BUILD, 'busstop');
                placedBuildings.push({ mesh: bs, cost: 15000,
                    rec: { x: bs.position.x, z: bs.position.z, r: 1.8 }, type: 'busstop',
                    parcel: { ox: B.ox, oy: B.oy, n: B.n }, stopAt: B.stopAt });
                addSelectable({ type: 'busstop', cost: 15000, x: bs.position.x, z: bs.position.z, r: 1.8 });
                built.busstop++;
            }
            const pS = footprintStats(pgxV, pgyV, 6);

            const lotMesh = makeParking(10, 7);
            lotMesh.position.set(pgxV * tile - half, pS.minY, pgyV * tile - half);
            // Pad nach der EINFAHRT ausrichten (Stichrichtung), damit die
            // Stellplatzreihen parallel zu den aufgemalten Linien liegen.
            lotMesh.rotation.y = yawP;
            scene.add(lotMesh);
            {
                const g7 = worldToTile(lotMesh.position.x, lotMesh.position.z);
                const n7 = footprintSize(6.5), o7 = parcelOrigin(g7.gx, g7.gy, n7);
                parcelClaim(o7.gx, o7.gy, n7, OCC_BUILD, 'parking');
            }
            // auch am Parkplatz und entlang der Einfahrt freischlagen
            clearForestAlongPath([{ gx: pgxV - 6, gy: pgyV }, { gx: pgxV + 6, gy: pgyV }]);
            // (der Weg Parkplatz -> Ort wird oben schon freigeschlagen)
            // ===== STELLPLÄTZE ORDENTLICH IN REIHEN =====
            // Vorher standen vier Autos in einer losen Linie quer über den
            // Platz. Jetzt zwei saubere Reihen mit gleichem Abstand, längs
            // zur Zufahrt ausgerichtet — so parken sie sortiert ein statt
            // kreuz und quer.
            const vSpots = [];
            {
                const COLS = 5, ROWS = 2;
                const colStep = 2.0, rowStep = 3.08;      // Mitte der aufgemalten Buchten
                // längs = quer zur Zufahrtsrichtung, damit die Autos von der
                // Straße aus direkt in die Lücke einbiegen
                // Einfahrtsrichtung aus dem Pad-Yaw ableiten
                const eDX = Math.round(Math.sin(yawP)), eDY = Math.round(Math.cos(yawP));
                const lx = -eDY, ly = eDX;           // Längsachse des Pads (quer zur Einfahrt)
                for (let r2 = 0; r2 < ROWS; r2++) {
                    for (let c2 = 0; c2 < COLS; c2++) {
                        const along = (c2 - (COLS - 1) / 2) * colStep;
                        const across = (r2 - (ROWS - 1) / 2) * rowStep;
                        vSpots.push({
                            x: (pgxV + lx * along + eDX * across) * tile - half,
                            z: (pgyV + ly * along + eDY * across) * tile - half
                        });
                    }
                }
            }
            // WICHTIG: eigener Zielpunkt im Ort. Ohne ihn liefen die
            // Ankommenden quer über die Karte zur Hauptkasse.
            const localTarget = new THREE.Vector3(vgx * tile - half, st2.minY, vgy * tile - half);
            const vLot = { gx: pgxV, gy: pgyV, padY: pS.minY, spots: vSpots,
                           cap: vSpots.length * 8, occ: 0, basePrice: 10, price: null,
                           income: 0, ticketPos: localTarget, roadPath: rp, village: vname,
                           // Diese Zufahrt wurde beim Bau geplant (Kurve um
                           // Hindernisse herum) und darf nicht durch eine
                           // Kachelsuche ersetzt werden.
                           fixedPath: true, entryKey: entryKeyV,
                           // Blickrichtung geparkter Autos: quer zur Reihe,
                           // also entlang der Einfahrtsrichtung.
                           rowYaw: yawP };
            parkingLots.push(vLot);
            addSelectable({ type: 'parking', cost: 0, x: lotMesh.position.x,
                            z: lotMesh.position.z, r: 6.5, lot: vLot });
            villages.push({ gx: sp.gx, gy: sp.gy, name: vname, mesh: v,
                            main: i === 0, lot: vLot });
            addSelectable({ type: 'village', cost: 0, x: wx, z: wz, r: 11,
                            villageName: vname });
        });
    }
    placeVillages();
    // ===== EINFAHRTEN VOM TAL =====
    // Je Level zwei bis fünf Stichstraßen von der Talstraße in dein Gebiet; jede endet in einem Kreisverkehr. Die Fahrbahn gehört zum
    // Straßenraster: ein Parkplatz oder Parkhaus daneben schließt sich von selbst an, eigene Straßen lassen sich ansetzen.
    if (world.valley && outRoad) {
        const V = world.valley, g = (a, e) => { const [x, z] = V.toXZ(a, e); return [(x + half) / tile, (z + half) / tile]; }, H = (a, e) => yAtSmooth(...g(a, e));
        const main = V.toAE(outRoad.x, outRoad.z)[0], n = valleyEntries(level?.index || 0), pts = savePoints(opts.save, IN0, half).map(([x, y, r]) => [...V.toAE(x - half, y - half), r]);
        const busy = (a, e) => { const [x, y] = g(a, e), i = Math.round(y) * gridSize + Math.round(x); return occGrid[i] !== OCC_FREE || world.landcover[i] === 2 || world.landcover[i] === 8 || Math.hypot(x - RVX, y - RVY) < 24; };
        valEntries = [{ a: main, main: 1 }, ...planEntries({ H0: V.H0, main, n, H, busy, floor: (a) => V.floorAt(a) * hScale, room: (a, e) => pts.reduce((d, p) => Math.min(d, Math.hypot(p[0] - a, p[1] - e) - p[2]), 99), given: opts.save?.vl?.ein, open: (a) => V.open(a, 30) })];
        normHold = true;
        valEntries.forEach((q, k) => {
            if (q.main) return;
            const P = (a, e) => { const [gx, gy] = g(a, e); return { gx, gy }; }, c = P(q.a, -q.d), st = footprintStats(c.gx, c.gy, 8);
            flattenUnderBuilding(c.gx, c.gy, 7.5, (st.minY + worldPosSmooth(c.gx, c.gy).y) / 2);
            const way = [0, 1, 2, 3].map(j => P(q.a, 0.5 - (q.d - RING_R + 0.5) * j / 3)); for (let i = 1; i < way.length; i++) clearForestAlongPath([way[i - 1], way[i]]);
            for (let o = -9; o <= 9; o += 2.2) clearForestAlongPath([P(q.a - Math.sqrt(81 - o * o) - 0.5, -q.d + o), P(q.a + Math.sqrt(81 - o * o) + 0.5, -q.d + o)]);
            if (rocks?.userData?.clearAlong) { rocks.userData.clearAlong([way[0], way[3]], 5); rocks.userData.clearAlong([P(q.a - 3, -q.d), P(q.a + 3, -q.d)], 9); }
            addRoadCurve(way, 4.2);
            const ring = []; for (let i = 0; i <= 36; i++) ring.push({ gx: c.gx + Math.cos(i / 36 * Math.PI * 2) * RING_R, gy: c.gy + Math.sin(i / 36 * Math.PI * 2) * RING_R });
            roadRibbon(ring, 3.6, false, false);
            const isl = makeIsland(RING_R - 1.9, k + (level?.index || 0)), p = worldPosSmooth(c.gx, c.gy); isl.position.set(p.x, p.y + 0.06, p.z); isl.rotation.y = k * 1.3; scene.add(isl); roadDiscs.push({ mesh: isl, gx: c.gx, gy: c.gy, off: 0.06 });
            for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y < 11) { const i = Math.round(c.gy + y) * gridSize + Math.round(c.gx + x); if (occGrid[i] === OCC_FREE) { occGrid[i] = OCC_BUILD; occOwner.set(Math.round(c.gx + x) + ',' + Math.round(c.gy + y), 'insel'); } }
            const e0 = { gx: Math.round(way[0].gx), gy: Math.round(way[0].gy) }; q.g = [c.gx, c.gy]; roadEntries.push({ key: roadKey(e0.gx, e0.gy), gx: e0.gx, gy: e0.gy });
        });
        normHold = false; recomputeTerrainNormals();
    }
    // ===== NACHGEZOGENES EINEBNEN DER STARTBEBAUUNG =====
    // Erst hier existiert flattenUnderBuilding. Nach dem Einebnen muss das
    // Gebäude neu aufgesetzt werden, weil sich der Boden darunter geändert hat.
    for (const pf of pendingFlatten) {
        // Höhe JETZT bestimmen, mit etwas Umgriff: die Ortschaft hat das Gelände ringsum inzwischen eingeebnet –
        // mit der Höhe von vorhin stünde das Gebäude (die Kasse) auf einem Sockel über dem Ort.
        pf.y = Math.min(pf.y, footprintStats(pf.gx, pf.gy, pf.r * 2.4).minY);
        flattenUnderBuilding(pf.gx, pf.gy, pf.r, pf.y);
        const st9 = footprintStats(pf.gx, pf.gy, pf.r);
        pf.obj.position.y = st9.minY;
    }
    pendingFlatten.length = 0;

    repaintSnowCover();   // Ausgangszustand der Schneedecke
    /**
     * Schneedecke an einer Gitterzelle als Wert 0..1. Das ist die EINE Quelle
     * der Wahrheit — sie bestimmt sowohl die Einfärbung des Bodens als auch,
     * ob dort gefahren oder gelaufen werden muss. Dadurch kann eine Piste
     * niemals weiß aussehen und trotzdem aper sein (oder umgekehrt).
     */
    function snowCoverAt(vi) {
        const lc = world.landcover[vi];
        if (lc === 8) return 1;                            // Gletscher
        if (lc === 2) return 0;                            // Wasser
        const limit = _snowLine;
        const band = Math.max(1, limit * 0.30);
        const nat = smooth01(((heightmap[vi] || 0) - (limit - band)) / band);
        return Math.max(nat, SNOW_BASE[vi]);
    }
    /**
     * Liegt an dieser Stelle genug Schnee zum Fahren? Aper ist es unterhalb
     * der Schneegrenze, sofern dort nicht beschneit wurde oder frisch fiel.
     */
    function hasSnowAt(gx, gy) {
        const x = Math.max(0, Math.min(gridSize - 1, Math.round(gx)));
        const y = Math.max(0, Math.min(gridSize - 1, Math.round(gy)));
        const vi = y * gridSize + x;
        return snowCoverAt(vi) > 0.35;                  // erst ab echter Decke fahrbar
    }
    /**
     * Untergrund einer Kachel auf „offenes Land" setzen. Nötig überall dort, wo gerodet oder
     * planiert wurde: der Waldboden ist dunkel und zählt als Kronendach – ohne diese Korrektur
     * bliebe eine verschneite Pistenschneise schmutzig-dunkel.
     */
    function setBaseToSnow(vi) {
        const geo = terrain.geometry;
        const c = terrain.userData.groundAt(vi, 0);
        geo.attributes.color.setXYZ(vi, c[0], c[1], c[2]);
        geo.attributes.aMark.array[vi * 2 + 1] = 0;
        groundDirty = true;
    }
    const snowifyGroundAlongPath = (pts, radius = 3.4) => {
        const sn = terrain?.geometry?.attributes?.aSnow;
        if (!sn) return;
        // Bounding-Box des Pfads bestimmen (nur diesen Bereich scannen)
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        for (const p of pts) { minX = Math.min(minX, p.gx); maxX = Math.max(maxX, p.gx); minY = Math.min(minY, p.gy); maxY = Math.max(maxY, p.gy); }
        const gx0 = Math.max(0, Math.floor(minX - radius)), gx1 = Math.min(gridSize - 1, Math.ceil(maxX + radius));
        const gy0 = Math.max(0, Math.floor(minY - radius)), gy1 = Math.min(gridSize - 1, Math.ceil(maxY + radius));
        const r2 = radius * radius;
        let changed = false;
        for (let gy = gy0; gy <= gy1; gy++) {
            for (let gx = gx0; gx <= gx1; gx++) {
                // nächster Abstand zur Polylinie
                let near = false;
                for (let seg = 0; seg < pts.length - 1 && !near; seg++) {
                    const a = pts[seg], b = pts[seg + 1];
                    const dx = b.gx - a.gx, dy = b.gy - a.gy, l2 = dx * dx + dy * dy || 1;
                    let t = ((gx - a.gx) * dx + (gy - a.gy) * dy) / l2; t = Math.max(0, Math.min(1, t));
                    const px = a.gx + dx * t, py = a.gy + dy * t;
                    if ((gx - px) * (gx - px) + (gy - py) * (gy - py) <= r2) near = true;
                }
                if (!near) continue;
                const vi = gy * gridSize + gx;
                SNOW_BASE[vi] = 1;      // Piste ist präpariert -> hier liegt Schnee
                setBaseToSnow(vi);      // Waldboden darunter zählt ab jetzt als offener Grund
                sn.array[vi] = 1;
                changed = true;
            }
        }
        if (changed) {
            sn.needsUpdate = true;
            terrain.geometry.attributes.color.needsUpdate = true;
            terrain.geometry.attributes.aMark.needsUpdate = true;
            groundDirty = false;
        }
    };
    const pisteCostForPts = (pts) => {
        let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].gx - pts[i-1].gx, pts[i].gy - pts[i-1].gy);
        // Breitere Pisten kosten mehr Erdbewegung und Präparierung
        if (pisteWidth === 'rail') return RAIL_COST(pts);
        const wMul = { narrow: 0.8, medium: 1, wide: 1.35, xwide: 1.95, loipe: 0.45, rodel: 0.7 }[pisteWidth] || 1;
        return Math.round((2000 + d * 400) * wMul);
    };
    /**
     * Loipe: schmales gewalztes Band in der gezeichneten Richtung (auf und ab erlaubt, auch als Runde).
     * Wald und Felsblöcke weichen, der Boden wird beschneit; Läufer und Spuren kommen aus Loipe3D.js.
     */
    const buildLoipePath = (pts0) => {
        let pts = pts0.map(q => ({ gx: q.gx, gy: q.gy }));
        for (let round = 0; round < 2 && pts.length >= 3; round++) {          // Ecken runden wie bei den Pisten
            const sm = [pts[0]];
            for (let i = 0; i < pts.length - 1; i++) {
                const a = pts[i], b = pts[i + 1];
                sm.push({ gx: a.gx * 0.75 + b.gx * 0.25, gy: a.gy * 0.75 + b.gy * 0.25 });
                sm.push({ gx: a.gx * 0.25 + b.gx * 0.75, gy: a.gy * 0.25 + b.gy * 0.75 });
            }
            sm.push(pts[pts.length - 1]);
            pts = sm;
        }
        const sceneMark = scene.children.length;
        const bedRec = buildPisteBand(pts, LOIPE_W, LOIPE_RGB);
        bedRec.noWear = true; bedRec.route = null;
        pisteBeds.push(bedRec);
        clearForestAlongPath(pts);
        if (rocks?.userData?.clearAlong) rocks.userData.clearAlong(pts, LOIPE_W + 1.0);
        snowifyGroundAlongPath(pts, 2.4);
        const rec = loipen.add(pts, LOIPE_W);
        if (!rec) return null;
        rec.bed = bedRec;
        // Loipenschilder: an beiden Enden und alle rund 25 Kacheln ein Pfosten am Rand
        const loipeMarks = [];
        for (let i = 0; i < rec.mid.length; i += 25) {
            const a = rec.mid[Math.max(0, i - 1)], b = rec.mid[Math.min(rec.mid.length - 1, i + 1)], l = Math.hypot(b.gx - a.gx, b.gy - a.gy) || 1;
            loipeMarks.push(worldPosSmooth(rec.mid[i].gx - (b.gy - a.gy) / l * (LOIPE_W + 0.35), rec.mid[i].gy + (b.gx - a.gx) / l * (LOIPE_W + 0.35)).clone());
        }
        { const mk = makePisteMarkers(loipeMarks, LOIPE_HEX); if (mk) scene.add(mk); }
        rec.parts = scene.children.slice(sceneMark).filter(m => m !== rec.tracks && !rec.skaters.some(k => k.fig === m));
        { const w0 = pisteWidth; pisteWidth = 'loipe'; rec.cost = pisteCostForPts(pts0); pisteWidth = w0; }
        return rec;
    };
    // ===== BIATHLON: RUNDKURS UND STRAFRUNDE =====
    // Zu jedem Schießstand gehören zwei Loipen-Runden, die beim Bau von selbst entstehen: der Rundkurs (ein Kreis,
    // der auf einer Seite am Stand vorbeiführt – Seite und Größe so gewählt, dass möglichst wenig Wasser, Häuser und
    // Steilstücke im Weg liegen) und die Strafrunde einmal um die Anlage. Beides sind gewöhnliche Loipen (Läufer,
    // Spuren, Abriss); die Wegpunkte stehen zusätzlich an der Anlage (`b.bia`), dort liest sie der Biathlon-Lauf.
    const BIA = { pen: BIATHLON_R + 3.5, gap: 4, laps: [22, 17, 13] };
    function biaLoops(b) {
        const cx = (b.rec.x + half) / tile, cy = (b.rec.z + half) / tile, yaw = b.mesh.rotation.y;
        const ring = (ox, oy, R, a0) => { const n = Math.max(12, Math.round(Math.PI * 2 * R / 3)), out = []; for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI * 2; out.push({ gx: ox + Math.sin(a) * R, gy: oy + Math.cos(a) * R }); } return out; };
        const bad = (q, prev) => {
            const gx = Math.round(q.gx), gy = Math.round(q.gy);
            if (gx < 5 || gy < 5 || gx > gridSize - 6 || gy > gridSize - 6) return 3;
            if (isWaterAt(gx, gy) || (occAt(gx, gy) === OCC_BUILD && Math.hypot(q.gx - cx, q.gy - cy) > BIATHLON_R + 1.5)) return 1;
            if (!landOwned[landIdx(gx, gy)]) return 1;
            return prev && Math.abs(yAtSmooth(q.gx, q.gy) - yAtSmooth(prev.gx, prev.gy)) / Math.max(0.5, Math.hypot(q.gx - prev.gx, q.gy - prev.gy)) > 0.2 ? 0.5 : 0;
        };
        let best = null;
        BIA.laps.forEach((R, ri) => [0, 1.05, -1.05, 2.09, -2.09, Math.PI].forEach((da, di) => {
            const fx = Math.sin(yaw + da), fy = Math.cos(yaw + da), D = BIA.pen + BIA.gap + R;
            const pts = ring(cx + fx * D, cy + fy * D, R, Math.atan2(-fx, -fy));
            let sc = ri * 0.6 + di * 0.02;
            for (let i = 0; i < pts.length; i++) sc += bad(pts[i], pts[i - 1]) / pts.length * 8;
            if (!best || sc < best.sc) best = { sc, pts, a: yaw + da };
        }));
        const penPts = ring(cx, cy, BIA.pen, best.a);
        const toW = (rec, pts) => (rec ? rec.mid : pts).map(q => ({ x: q.gx * tile - half, z: q.gy * tile - half }));
        const close = (P) => { P.push({ x: P[0].x, z: P[0].z }); return P; };
        const lapRec = best.sc < 4 ? buildLoipePath(best.pts) : null, penRec = buildLoipePath(penPts);
        for (const r of [lapRec, penRec]) if (r) r.auto = true;
        b.bia = { lap: close(toW(lapRec, lapRec ? null : penPts)), pen: close(toW(penRec, penPts)), recs: [lapRec, penRec] };
    }
    /** Loipe abreißen: Band, Spuren, Schilder und Läufer verschwinden; 30 % Erstattung. */
    const removeLoipe = (rec, refund = true, log = true) => {
        if (!rec || !loipen.remove(rec)) return false;
        for (const m of rec.parts || []) { scene.remove(m); m.traverse?.(o => { o.geometry?.dispose?.(); }); }
        const bi = pisteBeds.indexOf(rec.bed); if (bi >= 0) pisteBeds.splice(bi, 1);
        if (log) logAction({ a: 'dq', x: +rec.mid[0].gx.toFixed(2), y: +rec.mid[0].gy.toFixed(2) });
        if (refund && !replaying) { money += Math.round((rec.cost || 0) * 0.3); if (onMoney) onMoney(money); }
        emitStats();
        return true;
    };
    // Baut das gefärbte Pistenband entlang der Wegpunkte; km je Schwierigkeit zählen.
    const buildPistePath = (rawPts) => {
        // aufeinanderfolgende zu nahe Punkte entfernen (Doppelklick-Duplikate)
        const pts = [];
        for (const q of rawPts) { const last = pts[pts.length-1]; if (!last || Math.hypot(last.gx-q.gx, last.gy-q.gy) > 1.5) pts.push(q); }
        if (pts.length < 2) return null;
        if (pisteWidth === 'rail') return buildTrainPath(rawPts);
        if (pisteWidth === 'loipe' && !pisteLit) return buildLoipePath(pts);
        const isRodel = pisteWidth === 'rodel' && !pisteLit;
        const sceneMark = scene.children.length;      // alles, was ab hier in die Szene kommt, gehört zu dieser Piste (für den Abriss)
        // so orientieren, dass Punkt 0 oben (höchster) ist
        if (yAtSmooth(pts[0].gx, pts[0].gy) < yAtSmooth(pts[pts.length-1].gx, pts[pts.length-1].gy)) pts.reverse();
        // Zusammenlaufende Pisten intelligent verbinden: Start/Ende nahe einer
        // bestehenden Piste -> exakt auf deren Achse einfädeln (kein Versatz-Chaos)
        const snapToPiste = (q) => {
            let best = null, bd = 7;
            for (const rt of guestRoutes) {
                if (rt.kind !== 'piste' || !rt.path) continue;
                for (const pp of rt.path) {
                    const d = Math.hypot(pp.gx - q.gx, pp.gy - q.gy);
                    if (d < bd) { bd = d; best = pp; }
                }
            }
            return best ? { gx: best.gx, gy: best.gy } : q;
        };
        // Beim Einfädeln nicht einfach den Endpunkt versetzen (das gab einen
        // sichtbaren Knick), sondern die letzten eigenen Punkte weich zur
        // Achse der bestehenden Piste hinbiegen.
        const blendInto = (end) => {
            const idx0 = end ? pts.length - 1 : 0;
            const snapped = snapToPiste(pts[idx0]);
            if (snapped === pts[idx0]) return;
            const dxs = snapped.gx - pts[idx0].gx, dys = snapped.gy - pts[idx0].gy;
            const reach = Math.min(3, pts.length - 1);       // so viele Punkte biegen mit
            for (let k = 0; k <= reach; k++) {
                const i2 = end ? pts.length - 1 - k : k;
                const f = Math.pow(1 - k / (reach + 1), 2);  // quadratisch auslaufend
                pts[i2] = { gx: pts[i2].gx + dxs * f, gy: pts[i2].gy + dys * f };
            }
        };
        if (!isRodel) { blendInto(false); blendInto(true); }      // die Rodelbahn bleibt für sich
        // Ecken runden (Chaikin): aus jedem Knick werden zwei sanfte Punkte.
        // Das glättet sowohl die Klick-Ecken des Spielers als auch die
        // Übergänge an den Einfädelstellen.
        for (let round = 0; round < 2; round++) {
            if (pts.length < 3) break;
            const sm2 = [pts[0]];
            for (let i2 = 0; i2 < pts.length - 1; i2++) {
                const a3 = pts[i2], b3 = pts[i2 + 1];
                sm2.push({ gx: a3.gx * 0.75 + b3.gx * 0.25, gy: a3.gy * 0.75 + b3.gy * 0.25 });
                sm2.push({ gx: a3.gx * 0.25 + b3.gx * 0.75, gy: a3.gy * 0.25 + b3.gy * 0.75 });
            }
            sm2.push(pts[pts.length - 1]);
            pts.length = 0; pts.push(...sm2);
        }

        // Breite je nach gewählter Variante (Flutlicht = immer mittel)
        const snowW = PISTE_WIDTHS[pisteLit ? 'medium' : pisteWidth] || PISTE_WIDTHS.medium;
        // Durchschnittsgefälle der GESAMTEN Piste bestimmt die Schwierigkeit (wie im 2D)
        const avgDiff = isRodel ? 'blue' : pisteDifficulty(pts);
        const diffLen = { blue: 0, red: 0, black: 0 }; let totalKm = 0;   // für Pisteninfo
        for (let seg = 0; seg < pts.length - 1; seg++) {
            const segDist = Math.hypot(pts[seg + 1].gx - pts[seg].gx, pts[seg + 1].gy - pts[seg].gy) || 1;
            if (!isRodel) { piste[avgDiff] += segDist * 0.02; piste.total += segDist * 0.02; }
            diffLen[avgDiff] += segDist; totalKm += segDist * 0.02;
        }
        // Das Band: präparierter Schnee, Zustand je Abschnitt (1 = frisch gewalzt, 0 = völlig
        // verspurt) – so verschleißt die Piste abschnittsweise und die Raupe richtet gezielt
        // einzelne Stücke wieder her.
        const bedRec = buildPisteBand(pts, snowW, isRodel ? RODEL_RGB : PISTE_RGB[avgDiff]);
        pisteBeds.push(bedRec);
        bedRec.route = null;                            // wird gleich verknüpft
        if (isRodel) {
            bedRec.noWear = true;                       // verspurt nicht, keine Raupe nötig
            const deco = rodel.deco(pts);               // Starttor, Zielbogen, Banden, Laternen
            if (deco) scene.add(deco);
        } else attachWearFx(bedRec, pts, snowW);
        // Randstangen entlang der Piste — mit GLOBALEM Abstand über die ganze
        // Strecke. Vorher wurde pro Segment mindestens ein Paar gesetzt; seit
        // dem Kurvenrunden sind die Segmente viel kürzer und die Piste stand
        // voller Pfosten.
        if (!isRodel) {
            const edge = snowW + 0.4;
            const SPACING = 6;                       // Kacheln zwischen den Stangenpaaren
            const edgeMarks = [];
            let travelled2 = 0, nextAt2 = 1.5;
            for (let seg = 0; seg < pts.length - 1; seg++) {
                const a = pts[seg], b = pts[seg + 1];
                const dx = b.gx - a.gx, dy = b.gy - a.gy, len = Math.hypot(dx, dy) || 1;
                const px = -dy / len, py = dx / len;
                while (nextAt2 <= travelled2 + len) {
                    const t = (nextAt2 - travelled2) / len;
                    const cx = a.gx + dx * t, cy = a.gy + dy * t;
                    for (const side of [edge, -edge]) edgeMarks.push(worldPosSmooth(cx + px * side, cy + py * side).clone());
                    nextAt2 += SPACING;
                }
                travelled2 += len;
            }
            { const mk = makePisteMarkers(edgeMarks, PISTE_HEX[avgDiff]); if (mk) scene.add(mk); }
        }
        // Bäume unter der Piste roden + Boden weiß einfärben (Schnee)
        clearForestAlongPath(pts);
        if (rocks?.userData?.clearAlong) rocks.userData.clearAlong(pts, snowW + 1.2);
        snowifyGroundAlongPath(pts);
        // Piste als befahrbare Gäste-Route (Gäste wählen sie selbst)
        // diff mitgeben: schwere Pisten führen häufiger zu Stürzen
        const rt = { top: pts[0], bottom: pts[pts.length - 1], path: pts.slice(), kind: 'piste', diff: avgDiff, bed: bedRec,
                     width: pisteLit ? 'medium' : pisteWidth, snowW, rodel: isRodel };
        bedRec.route = rt;
        guestRoutes.push(rt);
        refreshPisteJoins();                 // Kreuzungen mit den bestehenden Pisten neu bestimmen
        // Pistennummer + anklickbares Schild am unteren Ende (wie im 2D)
        pisteNo++;
        const domDiff = diffLen.black > diffLen.red && diffLen.black > diffLen.blue ? 'black'
            : diffLen.red > diffLen.blue ? 'red' : 'blue';
        const bot = pts[pts.length - 1];
        addPisteSign(bot, pisteNo, isRodel ? RODEL_HEX : PISTE_HEX[domDiff]);
        const bw = worldPosSmooth(bot.gx, bot.gy);
        addSelectable({ type: 'piste', cost: 0, x: bw.x, z: bw.z, r: 3.2,
            piste: { no: pisteNo, km: +totalKm.toFixed(1), diff: domDiff, width: pisteLit ? 'medium' : pisteWidth, rodel: isRodel } });
        rt.no = pisteNo; rt.km = totalKm; rt.parts = scene.children.slice(sceneMark);
        if (pisteLit) lightPiste(rt, false);          // alte Spielstände: Piste samt Flutlicht in einem Zug gebaut
        return true;
    };
    /** Piste, die an dieser Stelle (Rasterkoordinaten) liegt – die nächstgelegene Achse innerhalb ihrer Breite. */
    const pisteRouteAt = (gx, gy) => {
        let best = null, bd = Infinity;
        for (const rt of guestRoutes) {
            if (rt.kind !== 'piste' || !rt.path || !rt.parts) continue;
            for (let i = 0; i < rt.path.length - 1; i++) {
                const a = rt.path[i], b = rt.path[i + 1], ex = b.gx - a.gx, ey = b.gy - a.gy, l2 = ex * ex + ey * ey || 1;
                const f = Math.max(0, Math.min(1, ((gx - a.gx) * ex + (gy - a.gy) * ey) / l2));
                const d = Math.hypot(gx - (a.gx + ex * f), gy - (a.gy + ey * f));
                if (d < (rt.snowW || 3) + 0.6 && d < bd) { bd = d; best = rt; }
            }
        }
        return best;
    };
    /**
     * Flutlicht: macht aus JEDER Piste eine Nachtpiste – Masten im Wechsel links und rechts am Pistenrand. Sie hängen in
     * `rt.parts` und verschwinden mit der Piste. Beleuchtete Pisten zählen als Abendangebot (`litCount` in `totalNight`).
     */
    const FLOOD = { spacing: 16, perMast: 900 };
    const floodMasts = (rt) => { let L = 0; for (let k = 1; k < rt.path.length; k++) L += Math.hypot(rt.path[k].gx - rt.path[k - 1].gx, rt.path[k].gy - rt.path[k - 1].gy); return Math.max(1, Math.floor((L - FLOOD.spacing * 0.6) / FLOOD.spacing) + 1); };
    const floodCost = (rt) => floodMasts(rt) * FLOOD.perMast;
    const lightPiste = (rt, log = true) => {
        if (!rt || rt.kind !== 'piste' || rt.lit || !rt.path) return false;
        const pts = rt.path, edge = (rt.snowW || 3) + 1.2;
        let travelled = 0, nextAt = FLOOD.spacing * 0.6, sideFlip = 1;
        for (let seg = 0; seg < pts.length - 1; seg++) {
            const a = pts[seg], b = pts[seg + 1];
            const dx = b.gx - a.gx, dy = b.gy - a.gy, segLen = Math.hypot(dx, dy) || 1;
            const px = -dy / segLen, py = dx / segLen;
            while (nextAt <= travelled + segLen) {
                const t = (nextAt - travelled) / segLen;
                const side = edge * sideFlip;
                const wp = worldPosSmooth(a.gx + dx * t + px * side, a.gy + dy * t + py * side);
                const mast = makeFloodlight(6);
                mast.position.copy(wp);
                // +Z (Ausleger/Kegel) zur Pistenmitte drehen: Richtung = -side*perp
                mast.rotation.y = Math.atan2(-px * Math.sign(side), -py * Math.sign(side));
                scene.add(mast);
                if (rt.parts) rt.parts.push(mast);
                if (mast.userData.lampMat) floodlights.push(mast.userData);
                nextAt += FLOOD.spacing; sideFlip *= -1;
            }
            travelled += segLen;
        }
        rt.lit = true;
        if (log) logAction({ a: 'fl', x: +pts[0].gx.toFixed(2), y: +pts[0].gy.toFixed(2) });
        emitStats();
        return true;
    };
    const pisteRefund = (rt) => { const w0 = pisteWidth; pisteWidth = rt.width || 'medium'; const c = pisteCostForPts(rt.path); pisteWidth = w0; return Math.round(c * 0.3); };
    /**
     * Piste abreißen: Band, Stangen, Flutlicht und Schild verschwinden, Anlagen darauf (Funpark, Rennstrecke …) gehen
     * mit, Gäste auf der Piste planen neu. Der gerodete Wald und der Schnee am Boden bleiben, wie sie sind.
     */
    const removePiste = (rt, refund = true) => {
        const ri = guestRoutes.indexOf(rt);
        if (ri < 0 || rt.kind !== 'piste') return false;
        for (const rn of (rt.runs || []).slice()) { const bi = placedBuildings.findIndex(b => b.mesh === rn.mesh); if (bi >= 0) demolishIndex(bi, true); }
        for (const m of rt.parts || []) {
            scene.remove(m);
            const fi = floodlights.indexOf(m.userData); if (fi >= 0) floodlights.splice(fi, 1);
            m.traverse?.(o => { o.geometry?.dispose?.(); });
        }
        const bi = pisteBeds.indexOf(rt.bed); if (bi >= 0) pisteBeds.splice(bi, 1);
        guestRoutes.splice(ri, 1);
        if (!rt.rodel) { piste[rt.diff] = Math.max(0, piste[rt.diff] - (rt.km || 0)); piste.total = Math.max(0, piste.total - (rt.km || 0)); }
        const si = selectables.findIndex(q => q.type === 'piste' && q.piste && q.piste.no === rt.no); if (si >= 0) selectables.splice(si, 1);
        if (selectedSel && selectedSel.type === 'piste' && selectedSel.piste?.no === rt.no) { selectedSel = null; if (onSelect) onSelect(null); }
        for (const g of guestPool) if (g.route === rt) { g.route = null; g.state = null; g._run = null; }
        refreshPisteJoins();
        logAction({ a: 'dp', x: +rt.path[0].gx.toFixed(2), y: +rt.path[0].gy.toFixed(2) });
        if (refund && !replaying) { money += pisteRefund(rt); if (onMoney) onMoney(money); }
        emitStats();
        return true;
    };
    // ===== MITTELSTATION =====
    // Sessel- und Kabinenbahnen bekommen auf der Strecke einen Ausstieg: ein Teil der Fahrgäste steigt dort aus und
    // nimmt eine Piste, die in der Nähe beginnt. Eingestiegen wird weiter nur unten.
    const MID = { cost: 120000, lo: 0.25, hi: 0.75, share: 0.45 };
    const midWhy = (rt, f) => !rt || !rt.rm || !rt.model || !rt.model.ropeAt || rt.model.surface ? 'nur an Sessel- und Kabinenbahnen'
        : rt.mid ? 'diese Bahn hat schon eine Mittelstation' : (f < MID.lo || f > MID.hi) ? 'nur im mittleren Teil der Strecke' : null;
    const liftFrac = (rt, gx, gy) => { const a = rt.bottom, b = rt.top, ex = b.gx - a.gx, ey = b.gy - a.gy; return ((gx - a.gx) * ex + (gy - a.gy) * ey) / (ex * ex + ey * ey || 1); };
    const buildMid = (rt, f, log = true) => {
        if (midWhy(rt, f)) return false;
        const p = rt.model.ropeAt(f), p0 = rt.model.ropeAt(f - 0.02), p1 = rt.model.ropeAt(f + 0.02);
        const gy0 = surfaceAt(p.x, p.z);
        const run = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1;
        const m = makeMidStation({ h: p.y - gy0, ga: rt.model.ga || 0.7, slope: (p1.y - p0.y) / run, color: rt.model.color, cabinLook: level.id, vw: rt.model.vw || 1.6 });
        m.position.set(p.x, gy0, p.z); m.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
        scene.add(m);
        const g = worldToGrid(p.x, p.z);
        rt.mid = { t: f, gx: g.gx, gy: g.gy, mesh: m };
        clearForestAlongPath([{ gx: g.gx - 3, gy: g.gy }, { gx: g.gx + 3, gy: g.gy }]); clearUnder(m);
        if (log) logAction({ a: 'ms', x: +rt.rm.a.x.toFixed(2), z: +rt.rm.a.z.toFixed(2), f: +f.toFixed(3) });
        return true;
    };
    const liftRefund = (rt) => Math.round(((rt.rm && rt.rm.cost) || 0) * 0.3);
    /** Bahn an dieser Stelle (Station oder Trasse) – nur selbst gebaute (`rm`). */
    const liftRouteAt = (gx, gy, stationsOnly = false) => {
        let best = null, bd = Infinity;
        for (const rt of guestRoutes) {
            if (rt.kind !== 'lift' || !rt.rm) continue;
            const a = rt.bottom, b = rt.top, ex = b.gx - a.gx, ey = b.gy - a.gy, l2 = ex * ex + ey * ey || 1;
            const dS = Math.min(Math.hypot(gx - a.gx, gy - a.gy), Math.hypot(gx - b.gx, gy - b.gy));
            const f = Math.max(0, Math.min(1, ((gx - a.gx) * ex + (gy - a.gy) * ey) / l2));
            const dL = Math.hypot(gx - (a.gx + ex * f), gy - (a.gy + ey * f));
            const d = dS < 4.5 ? dS * 0.3 : (!stationsOnly && dL < 1.6) ? 2 + dL : Infinity;
            if (d < bd) { bd = d; best = rt; }
        }
        return best;
    };
    /**
     * Bahn abreißen: Modell, Baustelle, Auswahlpunkte und Bauplätze der Stationen verschwinden, wer gerade ansteht oder
     * mitfährt, steht wieder an der Talstation und plant neu. Gerodeter Wald und (bei der Zahnradbahn) der Einschnitt
     * im Gelände bleiben. Eine Bahn mit Panne wird erst repariert.
     */
    const removeLift = (rt, refund = true) => {
        guardsDirty = 0.6;
        const ri = guestRoutes.indexOf(rt);
        if (ri < 0 || rt.kind !== 'lift' || !rt.rm) return false;
        if (rt.broken) { if (onToast && !replaying) onToast('Die Bahn hat eine Panne – erst reparieren lassen'); return false; }
        const R = rt.rm, grp = R.lift.group;
        // Baustelle, falls die Bahn noch im Bau ist
        for (let i = constructions.length - 1; i >= 0; i--) {
            const c = constructions[i]; if (c.obj !== grp) continue;
            for (const st of c.sites || []) { scene.remove(st); const ni = nightLit.indexOf(st); if (ni >= 0) nightLit.splice(ni, 1); }
            if (c.cargo) scene.remove(c.cargo);
            constructions.splice(i, 1);
        }
        let k = updaters.indexOf(R.liftUpdate); if (k >= 0) updaters.splice(k, 1);
        k = liftHandles.indexOf(R.lift); if (k >= 0) liftHandles.splice(k, 1);
        k = nightLit.indexOf(grp); if (k >= 0) nightLit.splice(k, 1);
        const inGrp = (o) => { for (let q = o; q; q = q.parent) if (q === grp) return true; return false; };
        for (let i = flags.length - 1; i >= 0; i--) if (inGrp(flags[i].mesh)) flags.splice(i, 1);
        // Gäste: wer ansteht oder mitfährt, steht wieder unten
        const bp = worldPosSmooth(rt.bottom.gx, rt.bottom.gy);
        for (const g of guestPool) {
            if (g.route !== rt && g.queueOf !== rt) continue;
            const riding = g.state === 'lift' || !!g.carrier;
            if (g.carrier) { const i4 = g.carrier.slots.indexOf(g); if (i4 >= 0) g.carrier.slots.splice(i4, 1); g.carrier = null; }
            g.queueOf = null; g.liftDown = false; g.dragRisk = false; g._lc = null;
            g.route = null; g.state = null; g.prog = 0; g._run = null;
            if (riding && g.mesh) {
                g.mesh.scale.set(1, 1, 1); g.mesh.visible = true;
                g.mesh.position.set(bp.x + (Math.random() - 0.5) * 3, bp.y + 0.06, bp.z + (Math.random() - 0.5) * 3);
                if (g._prevPos) g._prevPos.copy(g.mesh.position);
            }
        }
        if (rt.mid) { scene.remove(rt.mid.mesh); rt.mid.mesh.traverse(o => { o.geometry?.dispose?.(); }); rt.mid = null; }
        scene.remove(grp);
        grp.traverse(o => { o.geometry?.dispose?.(); });
        for (const se of R.sels) { const si = selectables.indexOf(se); if (si >= 0) selectables.splice(si, 1); }
        if (selectedSel && R.sels.includes(selectedSel)) { selectedSel = null; if (onSelect) onSelect(null); }
        for (const q of [R.a, R.b]) {
            const g9 = worldToTile(q.x, q.z), n9 = footprintSize(2), o9 = parcelOrigin(g9.gx, g9.gy, n9);
            parcelRelease(o9.gx, o9.gy, n9);
        }
        guestRoutes.splice(ri, 1);
        built.lift = Math.max(0, built.lift - 1);
        logAction({ a: 'dl', x: +R.a.x.toFixed(2), z: +R.a.z.toFixed(2) });
        if (refund && !replaying) { money += liftRefund(rt); if (onMoney) onMoney(money); if (onToast) onToast(`${rt.name || 'Bahn'} abgerissen`); }
        emitStats();
        return true;
    };
    const clearPisteDraft = () => {
        pistePts = []; pisteUp = null;
        if (pistePreview) { scene.remove(pistePreview); pistePreview = null; }
        for (const d of pisteDots) scene.remove(d);
        pisteDots.length = 0;
    };
    const refreshPistePreview = (hoverPt) => {
        const chain = pistePts.map(q => worldPosSmooth(q.gx, q.gy).clone().add(new THREE.Vector3(0, 0.25, 0)));
        let valid = true;
        if (hoverPt) {
            const gr = worldToGrid(hoverPt.x, hoverPt.z);
            if (pistePts.length > 0) valid = segmentValid(pistePts[pistePts.length - 1], { gx: gr.gx, gy: gr.gy });
            else valid = isBuildableGround(gr.gx, gr.gy);
            chain.push(hoverPt.clone().add(new THREE.Vector3(0, 0.25, 0)));
        }
        if (chain.length < 2) { if (pistePreview) { scene.remove(pistePreview); pistePreview = null; } return; }
        const col = valid ? 0xfcd34d : 0xff5555;
        // Transparentes Pistenband in der gewählten Breite — zeigt schon vor dem
        // Bau, wie breit die Piste wirklich wird.
        const gpts = pistePts.slice();
        if (hoverPt) { const gr = worldToGrid(hoverPt.x, hoverPt.z); gpts.push({ gx: gr.gx, gy: gr.gy }); }
        const wHalf = (PISTE_WIDTHS[pisteLit ? 'medium' : pisteWidth] || PISTE_WIDTHS.medium);
        const pos = [], idx = []; let v = 0;
        for (let seg = 0; seg < gpts.length - 1; seg++) {
            const A = gpts[seg], B = gpts[seg + 1];
            const dx = B.gx - A.gx, dy = B.gy - A.gy, len = Math.hypot(dx, dy) || 1;
            const px = -dy / len, py = dx / len;
            const sub = Math.max(1, Math.round(len));
            for (let k = 0; k <= sub; k++) {
                const t = k / sub, cx = A.gx + dx * t, cy = A.gy + dy * t;
                const l = worldPosSmooth(cx + px * wHalf, cy + py * wHalf);
                const r = worldPosSmooth(cx - px * wHalf, cy - py * wHalf);
                pos.push(l.x, l.y + 0.18, l.z, r.x, r.y + 0.18, r.z);
                if (k > 0) { const bi = v - 2; idx.push(bi, bi + 1, bi + 2, bi + 1, bi + 3, bi + 2); }
                v += 2;
            }
        }
        if (pistePreview) { scene.remove(pistePreview); pistePreview = null; }
        if (!pos.length) return;
        const gg = new THREE.BufferGeometry();
        gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        gg.setIndex(idx); gg.computeVertexNormals();
        pistePreview = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide
        }));
        scene.add(pistePreview);
    };

    const worldToGrid = (wx, wz) => ({ gx: (wx + half) / tile, gy: (wz + half) / tile });

    // Schneekanonen schneien in EINE Richtung — der Sektor wird in der
    // Bauvorschau angezeigt und dreht sich mit der Bau-Rotation (Q/E).
    let snowRing = null;
    const showSnowRange = (type, wx, wz, y, rot, existing = false) => {
        const r = CANNON_RANGE[type];
        if (!r) { if (snowRing) { scene.remove(snowRing); snowRing = null; } return; }
        if (!snowRing) {
            snowRing = new THREE.Group();
            // Kreissektor in Blickrichtung (Radius 1, wird skaliert)
            const sector = new THREE.CircleGeometry(1, 40, -CANNON_ARC / 2, CANNON_ARC);
            sector.rotateX(-Math.PI / 2);
            const fill = new THREE.Mesh(sector, new THREE.MeshBasicMaterial({
                color: 0x7dd3fc, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));
            const edge = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 40, 1, -CANNON_ARC / 2, CANNON_ARC).rotateX(-Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95,
                    depthWrite: false, side: THREE.DoubleSide }));
            snowRing.add(fill); snowRing.add(edge);
            snowRing.userData.parts = { edge, fill };
            scene.add(snowRing);
        }
        // Vorschau zeigt die TATSÄCHLICHE Wurfweite inkl. dieser neuen Kanone,
        // damit sichtbar ist, wie stark Wassermangel die Reichweite kürzt.
        // existing = die Kanone steht schon und ist im Bedarf mitgezählt
        const needAfter = waterNeed() + (existing ? 0 : (CANNON_WATER[type] || 0));
        const ratioAfter = needAfter === 0 ? 0 : Math.max(0, Math.min(1, waterSupply() / needAfter));
        const R = r * tile * (0.4 + 0.6 * ratioAfter);
        snowRing.scale.set(R, 1, R);
        snowRing.position.set(wx, y + 0.35, wz);
        // Der Sektor zeigt entlang +X — genau dorthin, wohin das Kanonenmodell bläst.
        snowRing.rotation.y = (rot || 0);
        const enough = waterSupply() >= needAfter;
        snowRing.userData.parts.edge.material.color.setHex(enough ? 0x38bdf8 : 0xf87171);
        snowRing.userData.parts.fill.material.color.setHex(enough ? 0x7dd3fc : 0xfca5a5);
        snowRing.visible = true;
    };
    const hideSnowRange = () => { if (snowRing) { scene.remove(snowRing); snowRing = null; } };

    // ===== FAHRTRICHTUNGS-PFEIL (Funpark, Halfpipe, Kicker, Rennstrecke) =====
    // Diese Anlagen werden in EINER Richtung durchfahren. Der Pfeil zeigt beim
    // Bauen, wohin die Gäste laufen werden — und dreht mit Q/E mit.
    let dirArrow = null;
    const showDirArrow = (type, wx, wz, y, rot) => {
        const len = DIRECTED[type];
        if (!len) { hideDirArrow(); return; }
        if (!dirArrow) {
            dirArrow = new THREE.Group();
            const mat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true,
                opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
            // Schaft entlang +Z (Länge 1, wird skaliert)
            const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.78), mat);
            shaft.rotation.x = -Math.PI / 2; shaft.position.z = 0.39 - 0.5;
            const head = new THREE.Mesh(new THREE.CircleGeometry(0.2, 3), mat);
            head.rotation.x = -Math.PI / 2; head.rotation.z = -Math.PI / 2;
            head.position.z = 0.42; head.scale.set(1, 1.5, 1);
            dirArrow.add(shaft); dirArrow.add(head);
            dirArrow.userData.mat = mat;
            scene.add(dirArrow);
        }
        dirArrow.scale.set(len * tile * 0.2, 1, len * tile);   // schlank, verdeckt die Anlage nicht
        dirArrow.position.set(wx, y + 0.45, wz);
        dirArrow.rotation.y = rot || 0;      // +Z = Fahrtrichtung, wie beim Modell
        dirArrow.visible = true;
    };
    const hideDirArrow = () => { if (dirArrow) { scene.remove(dirArrow); dirArrow = null; } };

    const makeGhost = (type) => {
        if (ghost) { scene.remove(ghost); ghost = null; }
        const def = BUILD_DEFS[type];
        if (!def) return;
        const g = def.make();
        g.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } });
        g.userData.def = def;
        g.userData.type = type;
        ghost = g; ghost.visible = false; scene.add(ghost);
    };

    // Punkt auf dem Gelände unter einem Bildschirmpunkt.
    // Früher wurde dafür das ganze Geländenetz Dreieck für Dreieck geprüft (bis zu
    // 770 000 – bei jeder Mausbewegung, auf dem Handy bei jedem Antippen spürbar).
    // Jetzt wandert der Strahl über die Höhenkarte: erst in kleinen Schritten bis
    // unter die Oberfläche, dann per Halbierung genau an den Schnittpunkt.
    const raycastTerrain = (clientX, clientY) => {
        const rect = canvas.getBoundingClientRect();
        ptr.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ptr.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ptr, camera);
        const o = raycaster.ray.origin, d = raycaster.ray.direction;
        // Abschnitt des Strahls, der über der Karte (Quadrat ±half) liegt
        let t0 = 0, t1 = camera.far;
        for (const [oc, dc] of [[o.x, d.x], [o.z, d.z]]) {
            if (Math.abs(dc) < 1e-9) { if (oc < -half || oc > half) return null; continue; }
            let a = (-half - oc) / dc, b = (half - oc) / dc;
            if (a > b) { const s = a; a = b; b = s; }
            if (a > t0) t0 = a;
            if (b < t1) t1 = b;
            if (t0 > t1) return null;
        }
        const above = (t) => (o.y + d.y * t) - yAtSmooth((o.x + d.x * t + half) / tile, (o.z + d.z * t + half) / tile);
        if (above(t0) <= 0) return null;               // Strahl tritt schon unterhalb der Oberfläche in die Karte ein
        const STEP = 0.6 * tile;
        let ta = t0, tb = -1;
        for (let t = t0 + STEP; ; t += STEP) {
            const tt = Math.min(t, t1);
            if (above(tt) <= 0) { tb = tt; break; }
            ta = tt;
            if (tt >= t1) break;
        }
        if (tb < 0) return null;                        // über die Karte hinweg, ohne den Boden zu treffen
        for (let i = 0; i < 12; i++) { const tm = (ta + tb) * 0.5; if (above(tm) > 0) ta = tm; else tb = tm; }
        const t = (ta + tb) * 0.5;
        const x = o.x + d.x * t, z = o.z + d.z * t;
        return new THREE.Vector3(x, yAtSmooth((x + half) / tile, (z + half) / tile), z);
    };
    /** Geländepunkt zu einem Ereignis: vom Bildschirm – oder ein mitgegebener Weltpunkt (Bestätigen am Handy). */
    const pickPoint = (e) => (e && e.__pt) ? e.__pt.clone() : raycastTerrain(e.clientX, e.clientY);

    const MAX_SLOPE = 1.6; // max. Gefälle der Grundfläche (Welt-Einheiten)
    // Große Gebäude überspannen mehr Gelände: ihre Grundfläche darf entsprechend mehr Höhenunterschied haben
    // (der Bauplatz wird ohnehin eingeebnet) – sonst fände das Riesenhotel am Berg nie einen Platz.
    /** Gipfelplattform: nur im oberen Teil des Bergs */
    const highOK = (gx, gy) => { const v = villages.find(q => q.main) || villages[0]; const lo = v ? yAtSmooth(v.gx, v.gy) : 0, hi = yAtSmooth(RSX, RSY); return yAtSmooth(gx, gy) >= lo + (hi - lo) * 0.6; };
    const slopeLimit = (def) => def.steep ? 1e9 : def.high ? MAX_SLOPE * 2.4 : def.flat ? MAX_SLOPE * 1.25 : MAX_SLOPE * Math.max(1, (def.r || 2) / 4.2);
    const onMove = (e) => {
        if (roadMode) {
            if (!roadStart) return;
            const pt = pickPoint(e);
            if (!pt) return;
            const gr = worldToGrid(pt.x, pt.z);
            // Vorschau muss GENAU dieselbe Einrastung benutzen wie der Bau,
            // sonst zeigt die Linie woanders hin als die Strasse spaeter liegt.
            let egx = Math.round(gr.gx), egy = Math.round(gr.gy);
            {
                const dx = egx - roadStart.gx, dy = egy - roadStart.gy;
                const ax = Math.abs(dx), ay = Math.abs(dy);
                if (ax > ay * 2.4)      egy = roadStart.gy;
                else if (ay > ax * 2.4) egx = roadStart.gx;
                else {
                    const d = Math.round((ax + ay) / 2);
                    egx = roadStart.gx + Math.sign(dx) * d;
                    egy = roadStart.gy + Math.sign(dy) * d;
                }
                egx = Math.max(1, Math.min(gridSize - 2, egx));
                egy = Math.max(1, Math.min(gridSize - 2, egy));
            }
            // Blockiert ein Gebaeude die Trasse? Dann Vorschau rot.
            let blockedPrev = false;
            {
                const ln = Math.hypot(egx - roadStart.gx, egy - roadStart.gy);
                const steps = Math.max(2, Math.round(ln));
                for (let k = 0; k <= steps && !blockedPrev; k++) {
                    const f = k / steps;
                    const bx = Math.round(roadStart.gx + (egx - roadStart.gx) * f);
                    const by = Math.round(roadStart.gy + (egy - roadStart.gy) * f);
                    for (let oy = -2; oy <= 2 && !blockedPrev; oy++)
                        for (let ox = -2; ox <= 2; ox++)
                            if (occAt(bx + ox, by + oy) === OCC_BUILD) { blockedPrev = true; break; }
                }
            }
            const ok = !blockedPrev && roadGradeOK(roadStart.gx, roadStart.gy, egx, egy);
            // Vorschau als echtes Band: gleiche Stützpunkte wie der spätere
            // Bau, gleiche Breite, folgt dem Gelände.
            const dist = Math.hypot(egx - roadStart.gx, egy - roadStart.gy) || 1;
            const steps = Math.max(2, Math.round(dist));
            const samples = [];
            for (let k = 0; k <= steps; k++) {
                const f = k / steps;
                samples.push({ gx: roadStart.gx + (egx - roadStart.gx) * f,
                               gy: roadStart.gy + (egy - roadStart.gy) * f });
            }
            if (roadPreview) { scene.remove(roadPreview); roadPreview.userData.dispose?.(); }
            roadPreview = buildRoadPreview(samples, 3.6, ok);
            scene.add(roadPreview);
            return;
        }
        if (liftMode) {
            if (!liftStart) return;
            const pt = pickPoint(e);
            if (!pt) return;
            const pts = [liftStart.pt.clone().add(new THREE.Vector3(0,2.4,0)), pt.clone().add(new THREE.Vector3(0,2.4,0))];
            // Echte, transparente Vorschau der kompletten Anlage
            const tooLong = liftTooLong(liftStart.pt, pt);
            const okBuild = money >= liftCost(liftStart.pt, pt) && !tooLong;
            if (onBuildHint) onBuildHint(tooLong);
            const gr2 = worldToGrid(pt.x, pt.z);
            buildLiftPreview(liftStart, { pt, gx: gr2.gx, gy: gr2.gy }, okBuild);
            return;
        }
        if (pisteMode) {
            if (pistePts.length === 0) return;
            const pt = pickPoint(e);
            if (pt) refreshPistePreview(pt);
            return;
        }
        if (!currentBuild || !ghost) return;
        const pt = pickPoint(e);
        if (!pt) { ghost.visible = false; return; }
        const def = ghost.userData.def;
        // ===== AUF DIE PARZELLE EINRASTEN =====
        // Das Gebäude sitzt exakt MITTIG auf seinem Kachelquadrat, nicht mehr
        // irgendwo auf einer Kachelecke.
        const gr0 = worldToGrid(pt.x, pt.z);
        const par = snapToParcel(gr0.gx, gr0.gy, def.r);
        const gr = { gx: par.gx, gy: par.gy };
        const wx = par.x, wz = par.z;
        const st = footprintStats(gr.gx, gr.gy, def.r * 0.8);
        ghost.visible = true;
        ghost.position.set(wx, st.minY, wz); // bündig auf tiefstem Fußpunkt, gerastert
        // Parkplatz und Parkhaus richten sich selbst zur nächsten Straße aus
        const dockPrev = (ghost.userData.type === 'parking' || ghost.userData.type === 'parkgarage')
            ? findRoadDock(gr.gx, gr.gy) : null;
        ghost.rotation.y = dockPrev ? dockPrev.yaw : ghostRot;
        ghost.rotation.x = 0; ghost.rotation.z = 0;
        // Jede Kachel der Parzelle muss bebaubar sein, nicht nur die Mitte
        let tilesOK = true;
        for (let yy = par.oy; yy < par.oy + par.n && tilesOK; yy++)
            for (let xx = par.ox; xx < par.ox + par.n; xx++)
                if (!tileBuildable(xx, yy)) { tilesOK = false; break; }
        const onLandOK = landOK(gr.gx, gr.gy);
        ghost.userData.offLand = !onLandOK;
        const lowBad = !!def.high && !highOK(gr.gx, gr.gy);
        ghost.userData.lowBad = lowBad;
        if (def.steep || def.fall) ghost.rotation.y = fallLineAt(gr.gx, gr.gy, 6).rot;
        if (def.steep) ghost.position.y = yAtSmooth(gr.gx, gr.gy);
        const ok = par.free && tilesOK && onLandOK && !lowBad && money >= def.cost && st.slope <= slopeLimit(def);
        showParcel(par, ok);
        const tint = ok ? 0x66ff88 : 0xff5555;
        ghost.traverse(o => { if (o.material && o.material.emissive) { o.material.emissive.setHex(tint); o.material.emissiveIntensity = 0.5; } });
        ghost.userData.buildable = ok;
        // Beschneiungsfläche einblenden, wenn eine Schneekanone platziert wird
        showSnowRange(ghost.userData.type, wx, wz, st.minY, ghostRot);
        // Fahrtrichtung anzeigen. Durchfahrts-Anlagen richten sich automatisch
        // in die Falllinie — der Pfeil zeigt deshalb bergab, nicht die Bau-Rotation.
        if (DIRECTED[ghost.userData.type]) {
            const run = pisteRunAt(gr0.gx, gr0.gy, DIRECTED[ghost.userData.type], !!ANY_PISTE[ghost.userData.type], !!COURSES[ghost.userData.type]);
            if (run) {
                // mittig auf die Pistenachse, in Fahrtrichtung
                const rx = run.gx * tile - half, rz = run.gy * tile - half;
                ghost.position.set(rx, yAtSmooth(run.gx, run.gy), rz);
                ghost.rotation.order = 'YXZ';
                ghost.rotation.y = run.rot;
                {   // Vorschau-Neigung entlang der Piste
                    const hl = DIRECTED[ghost.userData.type] * 0.5;
                    const yT = yAtSmooth(run.gx - run.dx * hl, run.gy - run.dy * hl), yB = yAtSmooth(run.gx + run.dx * hl, run.gy + run.dy * hl);
                    ghost.rotation.x = Math.atan2(yT - yB, DIRECTED[ghost.userData.type] * tile);
                    const hw = Math.max(2.5, def.r * 0.85) * 0.6, px2 = -run.dy, py2 = run.dx;
                    const yL = yAtSmooth(run.gx + px2 * hw, run.gy + py2 * hw), yR = yAtSmooth(run.gx - px2 * hw, run.gy - py2 * hw);
                    ghost.rotation.z = -Math.atan2(yL - yR, hw * 2 * tile);
                }
                showDirArrow(ghost.userData.type, rx, rz, yAtSmooth(run.gx, run.gy), run.rot);
                showParcel(par, money >= def.cost);
                ghost.userData.buildable = money >= def.cost;
                if (onBuildHint) onBuildHint(money >= def.cost ? '' : 'zu wenig Geld');
                const t2 = ghost.userData.buildable ? 0x66ff88 : 0xff5555;
                ghost.traverse(o => { if (o.material && o.material.emissive) { o.material.emissive.setHex(t2); o.material.emissive.setHex(t2); } });
            } else {
                // keine extrabreite Piste unter dem Cursor: nicht baubar
                if (onBuildHint) onBuildHint(runFailReason);
                if (onToast && runFailReason !== ghost.userData._lastReason) { ghost.userData._lastReason = runFailReason; onToast('Nicht baubar: ' + runFailReason); }
                hideDirArrow();
                ghost.userData.buildable = false;
                ghost.traverse(o => { if (o.material && o.material.emissive) o.material.emissive.setHex(0xff5555); });
                showParcel(par, false);
            }
        } else {
            showDirArrow(ghost.userData.type, wx, wz, st.minY, ghostRot);
        }
    };
    /**
     * Lift zwischen zwei Geländepunkten bauen (Art: `liftKind`, Name/Lackierung: `pendingLift`).
     * Eigene Funktion, damit auch ein geladener Spielstand Lifte nachbauen kann.
     */
    const constructLift = (start, pt, cost) => {
        guardsDirty = 0.6;
        const grE = worldToGrid(pt.x, pt.z);
        const samples = liftSamples(start.gx, start.gy, grE.gx, grE.gy);
        const a = new THREE.Vector3(start.pt.x, start.pt.y, start.pt.z);
        const b = new THREE.Vector3(pt.x, pt.y, pt.z);
        // Lackierung aus dem Baudialog — nur Gondel-/Kabinenbahnen
        const lo = (pendingLift && pendingLift.color != null)
            ? { ...liftOpts, cabinColor: pendingLift.color } : liftOpts;
        const isRail = isRack(liftKind) || liftKind === 'train';
        if (liftKind === 'train' && !replaying) {
            // Die Talbahn ist keine Bergbahn: mehr als rund 7 % mittlere Steigung schafft sie nicht
            const rise = Math.abs(yAtSmooth(start.gx, start.gy) - yAtSmooth(grE.gx, grE.gy)), run = Math.hypot(grE.gx - start.gx, grE.gy - start.gy) * tile;
            if (rise / Math.max(1, run) > 0.07) { if (onToast) onToast('Talbahn: zu steil – für den Berg gibt es die Zahnradbahn'); return false; }
        }
        if (isRail) clearForestAlongPath([{ gx: start.gx, gy: start.gy }, { gx: grE.gx, gy: grE.gy }]);
        const lift = isRail ? railModel([start, { gx: grE.gx, gy: grE.gy }], liftKind, true, pendingLift && pendingLift.color != null ? pendingLift.color : null)
            : liftKind === 'chair' ? makeChairlift(a, b, samples, lo)
            : liftKind === 'chair2' ? makeChairlift2(a, b, samples, lo)
            : liftKind === 'chair6' ? makeChairlift6(a, b, samples, lo)
            : liftKind === 'chair8' ? makeChairlift8(a, b, samples, lo)
            : liftKind === 'platter' ? makePlatterLift(a, b, samples, lo)
            : liftKind === 'carpet' ? makeMagicCarpet(a, b, samples, lo)
            : liftKind === 'tbar' ? makeSurfaceLift(a, b, samples, lo)
            : liftKind === 'tram' ? makeAerialTram(a, b, samples, { ...lo, neonAd: nextNeonAd() })
            : liftKind === 'tramxl' ? makeAerialTramXL(a, b, samples, { ...lo, neonAd: nextNeonAd() })
            : liftKind === 'mega' ? makeMegaGondola(a, b, samples, { ...lo, neonAd: nextNeonAd() })
            : liftKind === 'gondola4' ? makeGondola4(a, b, samples, lo)
            : liftKind === 'gondola8' ? makeGondola8(a, b, samples, lo)
            : makeLift(a, b, samples, { maxMast: 14, ...lo });
        scene.add(lift.group); applyGlassEnv(lift.group); registerFlags(lift.group);
        if (lift.group.userData.setNight) nightLit.push(lift.group);
        // Bauphase: Gerüst/Kran an der Talstation, danach fährt der Lift an
        // Die Anlage läuft auf einer eigenen Uhr: steht sie wegen einer Panne, bleibt die Uhr stehen – Sessel und
        // Kabinen halten an und fahren nach der Reparatur an derselben Stelle weiter.
        const liftClock = { route: null, off: 0, last: null };
        const liftUpdate = (tt) => {
            const rr = liftClock.route;
            if (rr) rr.ready = true;
            if (liftClock.last != null && rr && rr.broken) liftClock.off += tt - liftClock.last;
            liftClock.last = tt;
            lift.update(tt - liftClock.off);
        };
        startConstruction(lift.group, 18, () => { updaters.push(liftUpdate); if (lift.setOccupancy) liftHandles.push(lift); },
            a.clone(), { a: a.clone(), b: b.clone() });
        // Felsen entlang der Trasse räumen — sonst verschwinden
        // Stützen und Stationen zwischen den Blöcken.
        if (rocks?.userData?.clearAlong) {
            rocks.userData.clearAlong(
                [{ gx: start.gx, gy: start.gy }, { gx: grE.gx, gy: grE.gy }], 4.5);
        }
        // Bodengebundene Lifte (Schlepp-, Tellerlift, Förderband): Wald roden + Boden beschneien entlang der Trasse –
        // dort fährt man auf dem Schnee, zwischen Bäumen hindurch geht das nicht
        if (['tbar', 'platter', 'carpet'].includes(liftKind)) {
            const lane = [{ gx: start.gx, gy: start.gy }, { gx: grE.gx, gy: grE.gy }];
            clearForestAlongPath(lane);
            snowifyGroundAlongPath(lane, 3.0);
        } else if (!isRail) {
            // Seilbahnen: Bauplatz beider Stationen roden (samt Ein- und Ausfahrt) – sonst stehen Bäume in der Halle
            const dl = Math.hypot(grE.gx - start.gx, grE.gy - start.gy) || 1, dx = (grE.gx - start.gx) / dl, dy = (grE.gy - start.gy) / dl;
            for (const [q, s] of [[start, 1], [grE, -1]]) clearForestAlongPath([{ gx: q.gx - dx * 3 * s, gy: q.gy - dy * 3 * s }, { gx: q.gx + dx * 3.5 * s, gy: q.gy + dy * 3.5 * s }]);
        }
        // … und alles, was sonst noch in Stationshallen, Bahnsteige oder Stützen ragt
        clearUnder(lift.group, { keep: (x, z) => Math.hypot(x - start.pt.x, z - start.pt.z) < 13 || Math.hypot(x - pt.x, z - pt.z) < 13 || (lift.masts || []).some(m => Math.abs(m.x - x) < 1.6 && Math.abs(m.z - z) < 1.6) });
        // Beide Stationen im Raster sperren
        for (const q of [start.pt, pt]) {
            const g9 = worldToTile(q.x, q.z);
            const n9 = footprintSize(2), o9 = parcelOrigin(g9.gx, g9.gy, n9);
            parcelClaim(o9.gx, o9.gy, n9, OCC_BUILD, 'lift');
        }
        if (liftKind === 'train') {
            // Talbahn: verbindet Orte, bringt Tagesgäste und hebt die Attraktivität – Skifahrer befördert sie nicht
            for (const st2 of [start.pt, pt]) addSelectable({ type: 'train', cost, x: st2.x, z: st2.z, r: 3.0 });
            const tname = (pendingLift && pendingLift.name) || ('Talbahn ' + (built.train + 1));
            logAction({ a: 'l', k: liftKind, n: tname, c: (pendingLift && pendingLift.color != null) ? pendingLift.color : null,
                ax: +start.pt.x.toFixed(2), az: +start.pt.z.toFixed(2), bx: +pt.x.toFixed(2), bz: +pt.z.toFixed(2) });
            pendingLift = null;
            money -= cost; built.train++;
            if (onMoney) onMoney(money); emitStats();
            if (onToast && !replaying) onToast(`${tname} gebaut` + (lift.prof.tunnels ? ' · mit Tunnel' : '') + (lift.prof.bridges ? ' · mit Brücke' : ''));
            return true;
        }
        if (isRack(liftKind) && onToast && !replaying && (lift.prof.tunnels || lift.prof.bridges)) onToast('Zahnradbahn' + (lift.prof.tunnels ? ' · mit Tunnel' : '') + (lift.prof.bridges ? ' · mit Viadukt' : ''));
        // Gäste-Route: höherer Endpunkt = oben
        const s0 = { gx: start.gx, gy: start.gy }, s1 = { gx: grE.gx, gy: grE.gy };
        const topSt = yAtSmooth(s0.gx, s0.gy) >= yAtSmooth(s1.gx, s1.gy) ? s0 : s1;
        const botSt = topSt === s0 ? s1 : s0;
        const lp = LIFT_PARAMS[liftKind] || LIFT_PARAMS.chair;
        const route = makeLiftRoute(topSt, botSt, liftKind, lp);
        // BEIDE Stationen anklickbar machen — sonst gibt es keine Infos
        // zur Anlage, wenn man auf die Berg- oder Talstation klickt.
        const liftSels = [];
        for (const st2 of [start.pt, pt]) {
            const se = { type: 'lift', cost, x: st2.x, z: st2.z, r: 3.0 };
            addSelectable(se); liftSels.push(se);
        }
        route.name = (pendingLift && pendingLift.name) || nextLiftName(liftKind);
        // was removeLift braucht, um die Anlage wieder restlos aus der Szene zu nehmen
        route.rm = { lift, liftUpdate, sels: liftSels, cost, a: a.clone(), b: b.clone() };
        route.model = lift;      // Fahrzeuge für die echte Sitzplatzvergabe
        liftClock.route = route;
        guestRoutes.push(route);
        logAction({ a: 'l', k: liftKind, n: route.name, c: (pendingLift && pendingLift.color != null) ? pendingLift.color : null,
            ax: +start.pt.x.toFixed(2), az: +start.pt.z.toFixed(2), bx: +pt.x.toFixed(2), bz: +pt.z.toFixed(2) });
        pendingLift = null;
        money -= cost; built.lift++;
        if (onMoney) onMoney(money); emitStats();
        return true;
    };
    /** Finger: Bauvorschau an die angetippte Stelle setzen und zum Bestätigen vormerken. */
    const buildPending = (pt) => {
        if (!ghost) return;
        onMove({ __pt: pt.clone() });
        const gdef = BUILD_DEFS[ghost.userData.type];
        const cost = gdef ? gdef.cost : 0;
        setPending({ kind: 'build', pt: pt.clone(), cost, ok: !!ghost.userData.buildable,
            why: ghost.userData.offLand ? LAND_WHY : ghost.userData.lowBad ? 'nur in Gipfelnähe möglich' : money < cost ? 'zu wenig Geld'
                : (DIRECTED[ghost.userData.type] && runFailReason) ? runFailReason
                : 'belegt, zu steil oder hier nicht erlaubt' });
    };
    /** Finger: Stand der gezeichneten Piste in der Bestätigen-Leiste zeigen. */
    const pistePending = (why) => {
        if (pistePts.length === 0) { setPending(why ? { kind: 'piste', ok: false, count: 0, why } : null); return; }
        const pc = pisteCostForPts(pistePts);
        const ok = pistePts.length >= 2 && money >= pc;
        setPending({ kind: 'piste', cost: pc, ok, count: pistePts.length,
            why: why || (pistePts.length < 2 ? 'noch ein Punkt nötig' : money < pc ? 'zu wenig Geld' : '') });
    };
    const onDown = (e) => {
        lastPointerType = e.pointerType || 'mouse';
        if (isTouchEvent(e)) {
            // Erster Finger einer neuen Berührung: liegen noch alte Einträge herum (Loslassen ging verloren), wären
            // sonst alle weiteren Antipper „Gesten“ – und es ließe sich nichts mehr bauen.
            if (e.isPrimary) { touchIds.clear(); gestureSeen = false; }
            touchIds.add(e.pointerId);
            if (touchIds.size > 1) { gestureSeen = true; return; }   // zweiter Finger: Geste, kein Antippen
        }
        downX = e.clientX; downY = e.clientY;
    };
    /** Nach dem Loslassen aufräumen – als LETZTER pointerup-Lauscher, damit alle anderen den Stand noch sehen. */
    const onTouchEnd = (e) => {
        if (!isTouchEvent(e)) return;
        touchIds.delete(e.pointerId);
        if (touchIds.size === 0) gestureSeen = false;
    };
    const onUp = (e) => {
        if (skiRun && skiRun.active()) return;   // beim Selbstfahren wird nicht gebaut
        if (!isTap(e)) return;
        if (skiPick) { const pt = pickPoint(e); if (pt) dropSki(pt); return; }   // Startpunkt fürs Selbstfahren // war Kamera-Drag oder Zwei-Finger-Geste
        const needConfirm = isTouchEvent(e) && !e.__confirmed;
        // --- STRASSEN-BAU (zwei Klicks: Start, dann Ende; danach weiter ab Endpunkt) ---
        if (roadMode) {
            const pt = pickPoint(e);
            if (!pt) return;
            const gr = worldToGrid(pt.x, pt.z);
            // ===== AUF GANZE KACHELN, ACHSENPARALLEL ODER 45° =====
            // Freie Winkel erzeugten Straßenbänder, die schräg über die
            // Kacheln liefen und Grundstücke anschnitten. Vom Startpunkt aus
            // wird deshalb auf die nächste Achse bzw. Diagonale gerundet.
            let sgx = Math.round(gr.gx), sgy = Math.round(gr.gy);
            if (roadStart) {
                const dx = sgx - roadStart.gx, dy = sgy - roadStart.gy;
                const ax = Math.abs(dx), ay = Math.abs(dy);
                if (ax > ay * 2.4)      sgy = roadStart.gy;                  // waagerecht
                else if (ay > ax * 2.4) sgx = roadStart.gx;                  // senkrecht
                else {                                                       // 45°
                    const d = Math.round((ax + ay) / 2);
                    sgx = roadStart.gx + Math.sign(dx) * d;
                    sgy = roadStart.gy + Math.sign(dy) * d;
                }
                sgx = Math.max(1, Math.min(gridSize - 2, sgx));
                sgy = Math.max(1, Math.min(gridSize - 2, sgy));
            }
            if (!roadStart) {
                roadStart = { gx: sgx, gy: sgy };
                const mp = worldPosSmooth(sgx, sgy);
                roadMarker = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.6 }));
                roadMarker.position.set(mp.x, mp.y + 0.4, mp.z); scene.add(roadMarker);
                if (isTouchEvent(e)) setPending({ kind: 'roadStart', ok: false });   // Finger: Zwischenstand zeigen, ✕ setzt zurück
                return;
            }
            const len = Math.hypot(sgx - roadStart.gx, sgy - roadStart.gy);
            const cost = Math.round(400 + len * ROAD_COST_PER);
            // Führt die Trasse über ein Gebäude? Dann gar nicht erst bauen —
            // "belegt ist belegt" gilt auch für Straßen.
            const blocked = (() => {
                const steps = Math.max(2, Math.round(len));
                for (let k = 0; k <= steps; k++) {
                    const f = k / steps;
                    const bx = Math.round(roadStart.gx + (sgx - roadStart.gx) * f);
                    const by = Math.round(roadStart.gy + (sgy - roadStart.gy) * f);
                    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++)
                        if (occAt(bx + ox, by + oy) === OCC_BUILD) return true;
                }
                return false;
            })();
            const roadLand = landOK(sgx, sgy) && landOK(roadStart.gx, roadStart.gy);
            if (!roadLand && onBuildHint) onBuildHint(LAND_WHY);
            const roadOK = len >= 2 && !blocked && roadLand && money >= cost && roadGradeOK(roadStart.gx, roadStart.gy, sgx, sgy);
            if (needConfirm) {
                onMove({ __pt: pt.clone() });              // Vorschau der Trasse bis zum angetippten Punkt
                setPending({ kind: 'road', pt: pt.clone(), cost, ok: roadOK,
                    why: !roadLand ? LAND_WHY : len < 2 ? 'zu kurz' : blocked ? 'Gebäude im Weg' : money < cost ? 'zu wenig Geld' : 'zu steil' });
                return;
            }
            // Finger: nach dem Bestätigen geht es am Endpunkt weiter – das zeigt die Leiste wieder an
            if (e.__confirmed) setPending({ kind: 'roadStart', ok: false });
            if (roadOK) {
                addRoad(roadStart.gx, roadStart.gy, sgx, sgy, 3.6);
                logAction({ a: 'r', x0: roadStart.gx, y0: roadStart.gy, x1: sgx, y1: sgy });
                money -= cost; if (onMoney) onMoney(money); emitStats();
                recomputeCarPath();                                   // Autos nutzen das erweiterte Netz
                roadStart = { gx: sgx, gy: sgy };                     // ab Endpunkt weiterbauen (Kette)
                const mp = worldPosSmooth(sgx, sgy);
                if (roadMarker) roadMarker.position.set(mp.x, mp.y + 0.4, mp.z);
                // Vorschau des gerade gebauten Stücks wegräumen — sonst
                // liegt das grüne Band noch über der fertigen Straße.
                if (roadPreview) { scene.remove(roadPreview); roadPreview.userData.dispose?.(); roadPreview = null; }
            }
            return;
        }
        // --- LIFT-BAU (zwei Klicks) ---
        if (liftMode) {
            const pt = pickPoint(e);
            if (!pt) return;
            if (!liftStart) {
                const gr = worldToGrid(pt.x, pt.z);
                if (!landOK(gr.gx, gr.gy)) { if (onBuildHint) onBuildHint(LAND_WHY); if (isTouchEvent(e)) setPending({ kind: 'liftStart', ok: false, why: LAND_WHY }); return; }
                liftStart = { pt: pt.clone(), gx: gr.gx, gy: gr.gy };
                liftMarker = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.6 }));
                liftMarker.position.copy(pt); scene.add(liftMarker);
                if (isTouchEvent(e)) setPending({ kind: 'liftStart', ok: false });   // Finger: Zwischenstand zeigen, ✕ setzt zurück
                return;
            }
            // zweiter Klick: bauen
            const cost = liftCost(liftStart.pt, pt);
            if (needConfirm) {
                onMove({ __pt: pt.clone() });              // Vorschau der ganzen Anlage zum angetippten Punkt
                const longEnough = liftStart.pt.distanceTo(pt) > 6;
                const tooLongT = liftTooLong(liftStart.pt, pt);
                const endG = worldToGrid(pt.x, pt.z), endOK = landOK(endG.gx, endG.gy);
                setPending({ kind: 'lift', pt: pt.clone(), cost, ok: money >= cost && longEnough && !tooLongT && endOK,
                    why: !endOK ? LAND_WHY : !longEnough ? 'zu kurz' : tooLongT || 'zu wenig Geld' });
                return;
            }
            { const endG = worldToGrid(pt.x, pt.z); if (!landOK(endG.gx, endG.gy)) { if (onBuildHint) onBuildHint(LAND_WHY); return; } }
            // zu lang für diese Liftart: nichts bauen, die Talstation bleibt gesetzt – einfach näher klicken
            if (!e.__confirmed && liftTooLong(liftStart.pt, pt)) { if (onBuildHint) onBuildHint(liftTooLong(liftStart.pt, pt)); return; }
            if (money >= cost && liftStart.pt.distanceTo(pt) > 6) constructLift(liftStart, pt, cost);
            // aufräumen + abwählen
            if (liftMarker) { scene.remove(liftMarker); liftMarker = null; }
            if (liftPreview) { scene.remove(liftPreview); liftPreview = null; }
            liftStart = null; liftMode = false;
            if (onBuildDone) onBuildDone();
            return;
        }
        // --- PISTEN-BAU: Wegpunkt setzen (Einzelklick), Doppelklick beendet ---
        if (pisteMode) {
            const pt = pickPoint(e);
            if (!pt) return;
            const gr = worldToGrid(pt.x, pt.z);
            const np = { gx: gr.gx, gy: gr.gy };
            // Regeln: kein Wasser/Fels, nicht bergauf > 5°
            if (!landOK(np.gx, np.gy)) { if (onBuildHint) onBuildHint(LAND_WHY); if (isTouchEvent(e)) pistePending(LAND_WHY); return; }
            const why = pistePts.length === 0
                ? (pisteWidth === 'rail' ? (lcAt(np.gx, np.gy) === 2 ? 'ein Bahnhof kann nicht im Wasser stehen' : null) : isBuildableGround(np.gx, np.gy) ? null : lcAt(np.gx, np.gy) === 2 ? 'der Punkt liegt im Wasser' : 'der Punkt liegt auf Fels')
                : segmentWhy(pistePts[pistePts.length - 1], np);
            if (why) {
                // immer sagen, WARUM es nicht geht – die rote Vorschaulinie allein ließ einen raten
                if (isTouchEvent(e)) pistePending(why); else if (onToast) onToast('Piste: ' + why);
                if (onBuildHint) onBuildHint(why);
                return; // ungültiges Segment -> ignorieren
            }
            if (pistePts.length === 1 && pisteWidth !== 'loipe' && pisteWidth !== 'rail') {
                const p0 = pistePts[0];
                pisteUp = yAtSmooth(np.gx, np.gy) > yAtSmooth(p0.gx, p0.gy) + Math.hypot(np.gx - p0.gx, np.gy - p0.gy) * 20 * hScale * Math.tan(5 * Math.PI / 180);
            }
            pistePts.push(np);
            const dot = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfcd34d, emissive: 0xf59e0b, emissiveIntensity: 0.5 }));
            dot.position.copy(pt); scene.add(dot); pisteDots.push(dot);
            refreshPistePreview(null);
            // Finger: statt Doppelklick beendet ein Knopf im HUD die Piste
            if (isTouchEvent(e)) pistePending();
            return;
        }
        // --- GEBÄUDE-BAU ---
        if (!currentBuild || !ghost) return;
        const pt = pickPoint(e);
        if (!pt) return;
        if (needConfirm) { buildPending(pt); return; }
        const gr0 = worldToGrid(pt.x, pt.z);
        placeBuildingAt(ghost.userData.type, gr0);
    };
    /**
     * Gebäude an Rasterposition setzen — die komplette Baulogik in EINER
     * Funktion, damit sie auch ohne Maus (Tests) durchlaufen werden kann.
     * Liefert true, wenn gebaut wurde.
     */
    /** Trockenprüfung (nur Entwicklung/Prüfskripte): würde placeBuildingAt hier bauen? null = ja, sonst der Grund. Dieselben
     *  Regeln wie unten, ohne Geld. Damit prüft tools/levelcheck.mjs, ob jedes Ziel eines Levels baubar ist. */
    const placeWhy = (type, gx, gy) => {
        const def = BUILD_DEFS[type];
        if (!def) return 'unbekannt';
        const par = snapToParcel(gx, gy, def.r);
        if (!landOK(par.gx, par.gy)) return 'fremder Grund';
        if (DIRECTED[type]) return pisteRunAt(gx, gy, DIRECTED[type], !!ANY_PISTE[type], !!COURSES[type]) ? null : 'keine passende Piste';
        if (!par.free) return 'belegt';
        for (let yy = par.oy; yy < par.oy + par.n; yy++)
            for (let xx = par.ox; xx < par.ox + par.n; xx++)
                if (!tileBuildable(xx, yy)) return 'Wasser/Fels/steil';
        if (footprintStats(par.gx, par.gy, def.r * 0.8).slope > slopeLimit(def)) return 'zu steil';
        if (def.high && !highOK(par.gx, par.gy)) return 'nicht in Gipfelnähe';
        return null;
    };
    /** Gefälle in Prozent wie bei der Pistenfarbe (`pisteDifficulty`: über sechs Kacheln), steilste der acht Richtungen. */
    const gradeAt = (gx, gy) => {
        const h0 = yAtSmooth(gx, gy) / hScale; let g = 0;
        for (let a = 0; a < 8; a++) { const dx = Math.cos(a * Math.PI / 4) * 6, dy = Math.sin(a * Math.PI / 4) * 6; g = Math.max(g, Math.abs(h0 - yAtSmooth(gx + dx, gy + dy) / hScale) / 6 * 10 / 1.5); }
        return g;
    };
    const placeBuildingAt = (type, gr0) => {
        const def = BUILD_DEFS[type];
        if (!def) return false;
        const par = snapToParcel(gr0.gx, gr0.gy, def.r);
        let gr = { gx: par.gx, gy: par.gy };
        let wx = par.x, wz = par.z;
        if (!landOK(gr.gx, gr.gy)) { if (onBuildHint) onBuildHint(LAND_WHY); return false; }
        // Durchfahrts-Anlagen: nur auf extrabreiter Piste, Mitte auf der Pistenachse
        const run = DIRECTED[type] ? pisteRunAt(gr0.gx, gr0.gy, DIRECTED[type], !!ANY_PISTE[type], !!COURSES[type]) : null;
        if (DIRECTED[type]) {
            if (!run || money < def.cost) return false;
            gr = { gx: run.gx, gy: run.gy };
            wx = run.gx * tile - half; wz = run.gy * tile - half;
        }
        const st = footprintStats(gr.gx, gr.gy, def.r * 0.8);
        let tilesOK2 = true;
        for (let yy = par.oy; yy < par.oy + par.n && tilesOK2; yy++)
            for (let xx = par.ox; xx < par.ox + par.n; xx++)
                if (!tileBuildable(xx, yy)) { tilesOK2 = false; break; }
        if (!DIRECTED[type] && (!par.free || !tilesOK2 || money < def.cost || st.slope > slopeLimit(def))) return false;
        if (def.high && !replaying && !highOK(gr.gx, gr.gy)) { if (onBuildHint) onBuildHint('Die Gipfelplattform geht nur in Gipfelnähe.'); return false; }
        const g = def.make();
        // Einzelteile zusammenfassen: ein volles Gebiet zeichnete sonst über zehntausend Teile je Bild (Dez. 2026).
        // Durchfahrtsanlagen setzen ihre Teile einzeln aufs Gelände und bleiben, wie sie sind.
        if (!DIRECTED[type] && type !== 'road' && !def.steep) bakeBuilding(g);
        // ===== STANDFLÄCHE =====
        // Eine flache, leicht überstehende Platte unter dem Gebäude. Sie fängt
        // Restunebenheiten ab, sodass nie eine Ecke im Schnee verschwindet.
        if (!DIRECTED[type] && type !== 'road' && !def.steep) {
            const padR = Math.max(1.2, def.r * 1.05);
            const pad = new THREE.Mesh(
                new THREE.CylinderGeometry(padR, padR * 1.06, 0.22, 20),
                new THREE.MeshStandardMaterial({ color: 0xeef3fa, roughness: 0.92 }));
            pad.position.y = -0.06;          // Oberkante knapp über Grund
            pad.receiveShadow = true;
            g.add(pad);
            // Merken, damit der Vorplatz mit dem Untergrund mitfärbt: auf Schnee
            // hell, auf getauter Wiese ein gräulicher Vorplatz statt weißem Fleck.
            buildingPads.push({ mat: pad.material, gx: gr.gx, gy: gr.gy });
        }
        // Normale Gebäude rasten auf 90° ein; Durchfahrtsanlagen (Funpark,
        // Kicker, Rennstrecke) behalten ihre Falllinien-Ausrichtung, weil sie
        // sonst quer zum Hang stünden.
        let placeRot = snapYaw(ghostRot);
        // Parkflächen übernehmen die Ausrichtung zur Straße aus der Vorschau
        if (type === 'parking' || type === 'parkgarage') {
            const dk = findRoadDock(gr.gx, gr.gy);
            if (dk) placeRot = dk.yaw;
        }
        let placeY = st.minY;
        if (DIRECTED[type]) {
            // ===== DURCHFAHRTS-ANLAGEN =====
            // Funpark, Kicker, Halfpipe und Rennstrecke werden von OBEN NACH
            // UNTEN durchfahren. Sie richten sich deshalb automatisch in die
            // Falllinie und werden als geneigte Rinne ins Gelände eingebettet,
            // statt waagerecht obenauf zu sitzen.
            // Richtung = Pistenverlauf bergab (pisteRunAt), nicht die Falllinie
            const fall = run ? { rot: run.rot, dx: run.dx, dy: run.dy } : fallLineAt(gr.gx, gr.gy, DIRECTED[type]);
            placeRot = fall.rot;
            const sculptFn = SCULPT[type] || null;
            let strip;
            try {
                strip = flattenRunStrip(gr.gx, gr.gy, fall, DIRECTED[type], def.r, sculptFn);
            } catch (err) {
                console.error('[Anlage] Fehler beim Modellieren des Geländes:', err);
                if (onToast) onToast('FEHLER beim Modellieren: ' + (err && err.message));
                strip = { midY: yAtSmooth(gr.gx, gr.gy), pitch: 0, roll: 0 };
            }
            placeY = strip.midY;
            // Die Form steckt jetzt im Gelände; die Ausstattung (Tore, Banner,
            // Marker, Rails) wird NICHT als Ganzes gekippt, sondern jedes
            // Element einzeln auf die Pistenoberfläche gesetzt (siehe unten).
            g.rotation.order = 'YXZ';
            g.rotation.x = 0; g.rotation.z = 0;
            // Halfpipe: zusätzlich eine gekrümmte Schale (Boden, Walls, Decks
            // mit blauen Kanten) IN der Geländemulde — die weiche Mulde allein
            // ist im Schnee kaum zu erkennen. Die Schale folgt dem Hang (Nicken/
            // Wanken), ihre Decks liegen auf dem Pistenniveau.
            if (type === 'skibridge' || type === 'skitunnel') {
                // Vorschau-Modell (eben) gegen das an den Hang angepasste tauschen
                while (g.children.length) g.remove(g.children[0]);
                const yOn = (al) => yAtSmooth(gr.gx + fall.dx * al, gr.gy + fall.dy * al);
                placeY = yOn(0);
                if (type === 'skibridge') g.add(makeSkiBridge({ yA: yOn(-BRIDGE.S) - placeY - 0.05, yB: yOn(BRIDGE.S) - placeY - 0.05 }));
                else g.add(makeSkiTunnel({ yAt: (z) => Math.min(yOn(z), yAtSmooth(gr.gx + fall.dx * z - fall.dy * TUNNEL.W, gr.gy + fall.dy * z + fall.dx * TUNNEL.W), yAtSmooth(gr.gx + fall.dx * z + fall.dy * TUNNEL.W, gr.gy + fall.dy * z - fall.dx * TUNNEL.W)) - placeY - 0.05 }));
            }
            if (COURSES[type]) {
                // Wettkampfstrecke: Vorschau-Modell (gerade, eben) gegen eines tauschen, das Piste und Boden folgt
                while (g.children.length) g.remove(g.children[0]);
                placeY = yAtSmooth(gr.gx, gr.gy);
                const sy0 = Math.sin(placeRot), cy0 = Math.cos(placeRot), bA = run && run.bendA ? run.bendA : (() => 0);
                const y0 = placeY;
                // Tribünen-Ausbau baut das Modell neu (`setStand`); `update` bleibt dieselbe Funktion, weil sie in `updaters` steht
                const mk = (stand) => {
                    while (g.children.length) g.remove(g.children[0]);
                    const m = makeCompCourse(type, { stand, snowMat: parkSnowMat, bend: (z) => -bA(z),
                        ground: (lx, lz) => yAtSmooth((wx + lx * cy0 + lz * sy0 + half) / tile, (wz - lx * sy0 + lz * cy0 + half) / tile) - y0 - 0.05 });
                    while (m.children.length) g.add(m.children[0]);
                    Object.assign(g.userData, m.userData);
                    g.userData.upd = m.userData.update; g.userData.update = (t) => g.userData.upd(t);
                };
                mk(0); g.userData.setStand = mk;
            }
            if (PARK[type]) g.add(makeParkSnow({ type, gx: gr.gx, gy: gr.gy, dx: fall.dx, dy: fall.dy, hl: DIRECTED[type] * 0.5, r: def.r }, placeY + 0.05));
            if (type === 'halfpipe') {
                const shell = makePipeSnow(strip.pitch, strip.roll || 0, strip);
                shell.position.set(0, 0.03, 0);   // Decks knapp über dem Pistenband (bündig im Schnee)
                g.add(shell);
            }
            // Pistenbett unter der Anlage nachziehen (Schnee liegt jetzt tiefer/geneigt)
            {
                // Schneebänder ALLER Pisten im Bereich der Anlage nachziehen bzw.
                // ausblenden — nicht nur das der Zielpiste. Liegt eine zweite
                // (überlappend gezogene oder kreuzende) Piste über der Pipe,
                // deckte deren Band die Mulde sonst weiter zu.
                // Nur die Halfpipe unterbricht das Pistenband (ihre Schale ersetzt es). Kicker und Funpark
                // sind Schneeformen IN der Piste: das Band bleibt liegen und wird nur auf die neue Höhe
                // nachgesetzt – die Schanzen wachsen aus der gewalzten Fläche heraus.
                const hl = DIRECTED[type] * 0.5, sculpted = type === 'halfpipe';
                const hideFn = sculpted
                    ? (gx2, gy2) => {
                        const ax = gx2 - gr.gx, ay = gy2 - gr.gy;
                        const along = ax * fall.dx + ay * fall.dy, across = -ax * fall.dy + ay * fall.dx;
                        return type === 'halfpipe' ? Math.abs(along) <= PIPE.L - 0.4 && Math.abs(across) <= PIPE.W - 0.4 : Math.abs(along) <= hl + 3 && Math.abs(across) <= def.r + 1.5;
                    }
                    : null;
                for (const rt2 of guestRoutes) {
                    if (rt2.kind !== 'piste' || !rt2.bed?.reseat) continue;
                    rt2.bed.reseat(gr.gx, gr.gy, hl + def.r + 9, hideFn);
                }
            }
            // An der Piste registrieren: Skifahrer, die hier vorbeikommen,
            // fahren DURCH die Anlage (Halfpipe-Walls, Sprünge, Torlauf).
            if (run?.rt) {
                if (!run.rt.runs) run.rt.runs = [];
                run.rt.runs.push({ type, s0: run.s0, s1: run.s1, sMid: run.sMid, mesh: g, strip, gx: gr.gx, gy: gr.gy, dx: fall.dx, dy: fall.dy, hl: DIRECTED[type] * 0.5, r: def.r, bendA: run.bendA || null,
                    yA: type === 'skibridge' ? yAtSmooth(gr.gx - fall.dx * BRIDGE.S, gr.gy - fall.dy * BRIDGE.S) : null, yB: type === 'skibridge' ? yAtSmooth(gr.gx + fall.dx * BRIDGE.S, gr.gy + fall.dy * BRIDGE.S) : null });
            }
        } else if (def.steep) {
            // Lawinenverbauung: steht IM Steilhang – nichts einebnen, in die Falllinie drehen, Teile einzeln aufsetzen
            placeRot = fallLineAt(gr.gx, gr.gy, 6).rot;
            placeY = yAtSmooth(gr.gx, gr.gy);
        } else {
            if (def.fall) placeRot = fallLineAt(gr.gx, gr.gy, 8).rot;      // Gipfelplattform ragt talwärts hinaus
            // Gelände sanft an das Gebäude anpassen (kein halbes Versinken im Hang)
            flattenUnderBuilding(gr.gx, gr.gy, def.r, st.minY);
        }
        g.position.set(wx, placeY + 0.05, wz);   // knapp über Grund, nie darin
        g.rotation.y = placeRot; // Planungs-Rotation bzw. Falllinie übernehmen
        scene.add(g); applyGlassEnv(g);
        if (g.userData.setNight) nightLit.push(g);       // eigenes Flutlicht (Eisbahn, Schießstand)
        // Durchfahrts-Anlagen: jedes Ausstattungselement auf seine eigene
        // Geländehöhe setzen (userData.ground) — so steht nichts in der Luft
        // oder im Schnee, auch wenn der Hang gewölbt ist.
        if (DIRECTED[type] || def.steep) {
            const cy = Math.cos(placeRot), sy = Math.sin(placeRot);
            const seat = (node, ox, oz) => {
                node.traverse((ch) => {
                    if (!ch.userData?.ground) return;
                    const lx = ch.position.x + ox, lz = ch.position.z + oz;   // lokal (inkl. Gruppenversatz)
                    const wx2 = wx + lx * cy + lz * sy, wz2 = wz - lx * sy + lz * cy;
                    const gy2 = yAtSmooth((wx2 + half) / tile, (wz2 + half) / tile);
                    ch.position.y = gy2 - g.position.y + (ch.userData.lift || 0) + 0.02;
                });
            };
            seat(g, 0, 0);
            // Stadion-Strahler der Anlage ans Nachtlicht hängen
            g.traverse((ch) => { if (ch.userData?.lampMat && ch.userData?.isFlood) floodlights.push(ch.userData); });
        }
        // Für ein Gebäude muss der Wald weichen: Bäume im Baufeld werden
        // gerodet (inkl. ihrer Schneehauben), sonst wachsen Fichten durch
        // Dach und Terrasse.
        {
            const cg = { gx: (wx + half) / tile, gy: (wz + half) / tile };
            const rr = def.r + 1.2;
            clearForestAlongPath([
                { gx: cg.gx - rr * 0.5, gy: cg.gy },
                { gx: cg.gx + rr * 0.5, gy: cg.gy }
            ]);
            // Der Streifen oben ist nur gut fünf Kacheln breit: dazu der ganze Umkreis und der wirkliche Grundriss des
            // Modells (Dachüberstand, Vorplatz, Flügel) – sonst wachsen Fichten durch die Hausecken.
            clearUnder(g, { r: DIRECTED[type] ? 0 : def.steep ? def.r : def.r + 2 });
            // Große Anlagen (Eisbahn, Schießstand …): die ganze Kreisfläche roden, sonst stehen Bäume in der Schussbahn.
            if (def.r > 4.5) {
                for (let oy = -rr; oy <= rr + 0.01; oy += 2.2) {
                    const hw = Math.sqrt(Math.max(0, rr * rr - oy * oy));
                    clearForestAlongPath([{ gx: cg.gx - hw, gy: cg.gy + oy }, { gx: cg.gx + hw, gy: cg.gy + oy }]);
                }
            }
            if (rocks?.userData?.clearAlong) {
                rocks.userData.clearAlong([{ gx: cg.gx - rr * 0.5, gy: cg.gy },
                                           { gx: cg.gx + rr * 0.5, gy: cg.gy }], rr * 0.8);
            }
        }
        // Bauphase: Gebäude wächst mit Gerüst hoch, danach Betrieb (Rauch/Animation)
        startConstruction(g, 12, () => { if (g.userData.update) updaters.push(g.userData.update); });
        const rec = { x: wx, z: wz, r: def.r };
        // Parzelle belegen und am Gebäude vermerken, damit der Abriss sie
        // exakt wieder freigeben kann.
        parcelClaim(par.ox, par.oy, par.n, OCC_BUILD, type);
        registerFlags(g);                         // Fahnen wehen im Wind
        // Vorderseite merken (Richtung, in die das Gebäude schaut) — dort
        // sitzen später die Gäste an den Tischen, nicht hinter dem Haus.
        const frontX = Math.sin(placeRot), frontY = Math.cos(placeRot);
        placedBuildings.push({ mesh: g, cost: def.cost, rec, type, frontX, frontY, radius: def.r,
                               parcel: { ox: par.ox, oy: par.oy, n: par.n } });
        if (built[type] !== undefined) built[type]++;
        if (type === 'ticket_l') built.ticket++;                 // die große Kasse zählt überall als Kasse
        if (type === 'biathlon') { try { biaLoops(placedBuildings[placedBuildings.length - 1]); } catch (e) { console.warn('[Biathlon] Rundkurs', e); } }
        // Neuer Parkplatz/Parkhaus -> als Auto-Ziel registrieren (wenn per Straße verbunden)
        if (type === 'parking' || type === 'parkgarage') {
            const pry2 = g.rotation.y, padY2 = st.minY + 0.14;
            // Parkhaus: große Kapazität -> viele Stellplätze auf dem Vorplatz
            // Parkplatz: genau die aufgemalten Buchten, beide Reihen (vorher nur eine Reihe neben den Linien)
            const cols = type === 'parkgarage' ? [-5, -3, -1, 1, 3, 5] : [-3, -1, 1, 3];
            const zz = type === 'parkgarage' ? 6 : 1.54;
            const toWorld = (cx, z2) => ({ x: wx + cx * Math.cos(pry2) + z2 * Math.sin(pry2), z: wz - cx * Math.sin(pry2) + z2 * Math.cos(pry2) });
            const spots = type === 'parkgarage'
                ? cols.flatMap(cx => [toWorld(cx, zz), toWorld(cx, zz + 2.4)])   // zwei Reihen = doppelte Kapazität
                : cols.flatMap(cx => [toWorld(cx, zz), toWorld(cx, -zz)]);
            const lot = { gx: gr.gx, gy: gr.gy, padY: padY2, spots, cap: spots.length * 10, occ: 0, basePrice: type === 'parkgarage' ? 20 : 10, price: null, income: 0, ticketPos: mainTicketPos,
                          rowYaw: pry2 };
            // ===== EINFAHRT ZUR STRASSE =====
            // Liegt eine Straße in der Nähe, wird automatisch eine kurze
            // Stichstraße dorthin gebaut. Ohne sie hätte der Parkplatz keine
            // `roadPath` und es käme trotz Bau kein einziges Auto an.
            const dock = findRoadDock(gr.gx, gr.gy, 10);
            if (dock) {
                // Der Stich beginnt an der PADKANTE, nicht in der Mitte —
                // sonst läuft die Straße über die Stellplätze.
                const ddx = dock.gx - gr.gx, ddy = dock.gy - gr.gy;
                const dl = Math.hypot(ddx, ddy) || 1;
                const edgeOff = type === 'parkgarage' ? 5.4 : 4.0;
                const sx0 = gr.gx + (ddx / dl) * edgeOff, sy0 = gr.gy + (ddy / dl) * edgeOff;
                if (dl > edgeOff + 0.8) {
                    const stubP = addRoad(sx0, sy0, dock.gx, dock.gy, 3.0);
                    // Fahrweg: Stich + Straße bis zur eigenen Einfahrt. Wird
                    // unten von recomputeCarPath auf Kachelbasis vervollständigt;
                    // der Stich sorgt dafür, dass die Autos an der Padkante
                    // starten und nicht mitten auf dem Platz.
                    lot._stub = stubP; lot._dock = roadKey(dock.gx, dock.gy);
                }
            }
            // Nächste Randeinfahrt als eigene merken, damit die Autos nicht
            // quer über die Karte zu einer fremden Zufahrt fahren.
            {
                // Variable NICHT `e` nennen — in dieser Datei heißt der
                // Event-Parameter so, und der TDZ-Prüfer verwechselt beides.
                let nah = null, nd2 = Infinity;
                for (const ent2 of roadEntries) {
                    const d2 = Math.hypot(ent2.gx - gr.gx, ent2.gy - gr.gy);
                    if (d2 < nd2) { nd2 = d2; nah = ent2; }
                }
                if (nah) lot.entryKey = nah.key;
            }
            parkingLots.push(lot);
            addSelectable({ type, cost: def.cost, x: wx, z: wz, r: def.r, lot });
            recomputeCarPath();
            // Ticketschalter des nächstgelegenen Ortes zuweisen, damit die
            // Gäste nicht quer über die Karte zur Hauptkasse laufen.
            {
                let bestT = null, btd = 1e9;
                for (const b of placedBuildings) {
                    if (!isTicket(b.type)) continue;
                    const d = Math.hypot(b.rec.x - wx, b.rec.z - wz);
                    if (d < btd) { btd = d; bestT = b; }
                }
                if (bestT) lot.ticketPos = { x: bestT.rec.x, z: bestT.rec.z };
            }
        } else {
            addSelectable({ type, cost: def.cost, x: wx, z: wz, r: def.r });
            // Garage gebaut -> Raupen starten und enden hier
            if (type.startsWith('garage')) {
                const pos = { gx: gr.gx, gy: gr.gy };
                if (!garagePos) garagePos = pos;
                if (replaying) garagePos = pos;
                else {
                    // Nur die NEUEN Raupen warten, bis der Bau steht (12 s) – die vorhandenen arbeiten weiter.
                    const n = Number(type.split('_')[1] || type.slice(6) || 1);
                    catPending += n;
                    setTimeout(() => { catPending -= n; garagePos = pos; garageReady = true; }, 12000);
                }
            }
            // Schneekanone: Richtung merken und den Sektor sofort beschneien
            if (CANNON_RANGE[type]) {
                cannons.push({ gx: gr.gx, gy: gr.gy, rot: ghostRot, range: CANNON_RANGE[type], type });
                applySnowmaking();
            }
            // Neuer Stausee -> vorhandene Kanonen bekommen Wasser und beschneien nach
            if (type === 'reservoir' || type === 'reservoir_l') { applySnowmaking(); repaintSnowCover(); }
        }
        money -= def.cost;
        if (onMoney) onMoney(money); emitStats();
        currentBuild = null;
        showParcelGrid(false);                       // Baumodus beendet -> Raster aus
        hideSnowRange(); hideDirArrow();
        if (ghost) { scene.remove(ghost); ghost = null; }
        logAction({ a: 'b', t: type, x: +gr0.gx.toFixed(3), y: +gr0.gy.toFixed(3), r: +ghostRot.toFixed(4) });
        if (onBuildDone) onBuildDone();
        return true;
    };

    // ===== ABRISS-MODUS =====
    let demolishMode = false;
    let onBuildDone = null;
    let onBuildHint = null;      // Grund, warum gerade nicht gebaut werden kann (HUD)
    let onToast = null;          // kurze Meldung im HUD
    let onRadio = null;          // Funkspruch der Betriebsleitung (siehe radioTick)
    let onEvent = null;          // laufendes Ereignis fürs HUD: { name, goal, left } oder null
    const onDemolish = (e) => {
        if (!demolishMode || skiPick || (skiRun && skiRun.active())) return;
        if (!isTap(e)) return;
        const pt = pickPoint(e);
        if (!pt) return;
        // nächstes gebautes Gebäude in Reichweite finden
        let best = -1, bestD = 1e9;
        placedBuildings.forEach((b, i) => {
            const d = Math.hypot(b.rec.x - pt.x, b.rec.z - pt.z);
            if (d < b.rec.r + 1 && d < bestD) { bestD = d; best = i; }
        });
        if (best < 0) {
            // kein Gebäude getroffen: liegt hier eine Piste? Die wird immer erst nach Rückfrage abgerissen –
            // ein Fehlklick soll keine ganze Abfahrt kosten.
            const gq = worldToGrid(pt.x, pt.z);
            // Station einer Bahn geht vor Piste, die Trasse dazwischen zählt erst, wenn dort keine Piste liegt
            const lrt = liftRouteAt(gq.gx, gq.gy, true) || (pisteRouteAt(gq.gx, gq.gy) ? null : liftRouteAt(gq.gx, gq.gy));
            if (lrt) { setPending({ kind: 'demolish', lift: lrt, cost: -liftRefund(lrt), ok: !lrt.broken, why: 'erst reparieren lassen', label: lrt.name || 'Bahn' }); return; }
            const prt = pisteRouteAt(gq.gx, gq.gy);
            if (prt) setPending({ kind: 'demolish', piste: prt, cost: -pisteRefund(prt), ok: true, label: (prt.rodel ? 'Rodelbahn ' : 'Piste ') + prt.no });
            else {
                const lrec = loipen.at(gq.gx, gq.gy);
                if (lrec) setPending({ kind: 'demolish', loipe: lrec, cost: -Math.round((lrec.cost || 0) * 0.3), ok: true, label: 'Loipe' });
                else if (isTouchEvent(e) || pending) setPending(null);
            }
            return;
        }
        // Finger: ein Fehltipper soll kein Hotel kosten – erst nachfragen
        if (isTouchEvent(e)) {
            const b = placedBuildings[best];
            setPending({ kind: 'demolish', building: b, cost: -Math.round((b.cost || 0) * 0.6), ok: true });
            return;
        }
        demolishIndex(best);
    };
    /** Gebäude mit Index in placedBuildings abreißen (auch ohne Maus, für Tests). */
    const demolishIndex = (best) => {
        guardsDirty = 0.6;
        const b = placedBuildings[best];
        if (!b) return false;
        scene.remove(b.mesh);
        // Parzelle wieder freigeben — beim Abriss muss das Grundstück
        // vollständig zurück ins Raster, sonst bleibt es für immer gesperrt.
        if (b.parcel) parcelRelease(b.parcel.ox, b.parcel.oy, b.parcel.n);
        else {
            const g5 = worldToTile(b.rec.x, b.rec.z), n5 = footprintSize(b.rec.r);
            const o5 = parcelOrigin(g5.gx, g5.gy, n5);
            parcelRelease(o5.gx, o5.gy, n5);
        }
        placedBuildings.splice(best, 1);
        if (b.type && built[b.type] !== undefined) built[b.type]--;
        if (b.type === 'ticket_l') built.ticket--;
        if (b.bia) for (const r of b.bia.recs) if (r) removeLoipe(r, false, false);
        // Durchfahrts-Anlage: Registrierung an der Piste lösen (sonst bleibt der
        // Abschnitt für immer „belegt“), Schneeband wieder hochholen, Gelände
        // zurücksetzen
        if (DIRECTED[b.type]) {
            for (const rt2 of guestRoutes) {
                if (rt2.kind !== 'piste' || !rt2.runs) continue;
                const idx = rt2.runs.findIndex(x => x.mesh === b.mesh);
                if (idx < 0) continue;
                const rn = rt2.runs[idx];
                rt2.runs.splice(idx, 1);
                restoreRunStrip(rn.gx, rn.gy, rn.strip);
                const inside = (gx2, gy2) => {
                    const ax = gx2 - rn.gx, ay = gy2 - rn.gy;
                    const along = ax * rn.dx + ay * rn.dy, across = -ax * rn.dy + ay * rn.dx;
                    return b.type === 'halfpipe' ? Math.abs(along) <= PIPE.L - 0.4 && Math.abs(across) <= PIPE.W - 0.4 : Math.abs(along) <= rn.hl + 3 && Math.abs(across) <= rn.r + 1.5;
                };
                for (const rt3 of guestRoutes) {
                    if (rt3.kind !== 'piste' || !rt3.bed?.reseat) continue;
                    if (rt3.bed.hidden) {
                        const grid = rt3.bed.grid;
                        for (const i of [...rt3.bed.hidden]) if (inside(grid[i * 2], grid[i * 2 + 1])) rt3.bed.hidden.delete(i);
                    }
                    rt3.bed.reseat(rn.gx, rn.gy, rn.hl + rn.r + 6, null);
                }
                break;
            }
        }
        // zugehöriges Selectable + Parkplatz-Lot entfernen
        const si = selectables.findIndex(s => Math.abs(s.x - b.rec.x) < 0.6 && Math.abs(s.z - b.rec.z) < 0.6);
        if (si >= 0) {
            const rl = selectables[si].lot; selectables.splice(si, 1);
            if (rl) { const li = parkingLots.indexOf(rl); if (li >= 0) parkingLots.splice(li, 1); recomputeCarPath(); }
        }
        selectedSel = null; if (onSelect) onSelect(null);
        money += Math.round(b.cost * 0.6); // 60% Erstattung
        if (onMoney) onMoney(money); emitStats();
        logAction({ a: 'd', t: b.type, x: +b.rec.x.toFixed(2), z: +b.rec.z.toFixed(2) });
        return true;
    };
    // ===== INFO-AUSWAHL: Gebäude/Parkplatz anklicken -> Infofeld =====
    const _pickV = new THREE.Vector3(), _pickW = new THREE.Vector3();
    const onPick = (e) => {
        if (skiPick || (skiRun && skiRun.active())) return;
        if (currentBuild || demolishMode || liftMode || pisteMode || roadMode) return;
        if (!isTap(e)) return;  // war Kamera-Drag oder Zwei-Finger-Geste
        const pt = pickPoint(e);
        // ===== WAS WURDE ANGEKLICKT? =====
        // Früher kamen die Gäste zuerst dran und fingen jeden Klick im Umkreis von 48 Bildpunkten
        // ab – an Kasse und Talstation, wo immer Leute stehen, bekam man deshalb kaum ein Gebäude
        // zu fassen. Jetzt gilt:
        //   1) Was der Zeiger wirklich trifft, gewinnt. Steht eine getroffene Figur direkt vor einem
        //      ebenfalls getroffenen Gebäude, zählt das Gebäude; eine Figur im freien Gelände
        //      (oder weit vor dem Haus) bleibt anklickbar.
        //   2) Trifft der Zeiger nichts, zählt die Nähe am Bildschirm. Gebäude zählen mit ihrer
        //      Größe (ein Klick auf ihre Fläche ist ein Treffer); eine Figur gewinnt nur, wenn der
        //      Klick ihr deutlich näher liegt.
        //   3) Erst zuletzt der Bodenpunkt unter dem Zeiger.
        const rectC = canvas.getBoundingClientRect();
        const cxp = e.clientX - rectC.left, cyp = e.clientY - rectC.top;
        const ptr = new THREE.Vector2((cxp / canvas.clientWidth) * 2 - 1, -(cyp / canvas.clientHeight) * 2 + 1);
        raycaster.setFromCamera(ptr, camera);
        const touchPick = lastPointerType !== 'mouse';
        const pickGuest = (g) => {
            selectedSel = { type: 'guest', guest: g, x: g.mesh.position.x, z: g.mesh.position.z, r: 1 };
            hideSnowRange(); hideDirArrow();
            if (onSelect) onSelect(infoFor(selectedSel));
        };
        // ---- 1) direkte Treffer ----
        let hitGuest = null, hitGuestD = 1e9;
        for (const g of clickableGuests) {
            if (!g.mesh.visible) continue;
            const hit = raycaster.intersectObject(g.mesh, true)[0];
            if (hit && hit.distance < hitGuestD) { hitGuestD = hit.distance; hitGuest = g; }
        }
        // Gebäude: Der Start-Lift ist EIN riesiges Objekt quer über den halben Hang; sein
        // Talstationsgebäude steht direkt neben der Kasse. Deshalb gewinnt bei annähernd gleicher
        // Entfernung das KLEINERE Objekt.
        const selIndexOf = (b) =>
            selectables.findIndex(s => Math.hypot(s.x - b.rec.x, s.z - b.rec.z) < 1.2);
        let best = -1, bestD = 1e9, hitBuild = null;
        {
            const hits = [];
            for (const b of placedBuildings) {
                if (!b.mesh || b.mesh.visible === false) continue;
                const hit = raycaster.intersectObject(b.mesh, true)[0];
                if (hit) hits.push({ b, d: hit.distance, r: b.rec?.r ?? 3 });
            }
            if (hits.length) {
                hits.sort((p1, p2) => p1.d - p2.d);
                const near = hits[0].d;
                // alles, was fast gleich weit vorn liegt, gilt als gleichwertig –
                // darunter gewinnt der kleinste Grundriss
                let pick = hits[0];
                for (const h of hits) {
                    if (h.d > near + 4.0) break;
                    if (h.r < pick.r) pick = h;
                }
                if (selIndexOf(pick.b) >= 0) hitBuild = pick;
            }
        }
        // Figur getroffen: sie gilt, wenn dahinter kein Gebäude liegt oder dieses weit weg ist
        // (PICK_BEHIND Welteinheiten) – wer AM Haus steht, verdeckt es nicht mehr.
        const PICK_BEHIND = 6;
        if (hitGuest && (!hitBuild || hitBuild.d - hitGuestD > PICK_BEHIND)) { pickGuest(hitGuest); return; }
        if (hitBuild) { best = selIndexOf(hitBuild.b); bestD = 0; }
        // ---- 2) nichts getroffen: Nähe am Bildschirm ----
        if (best < 0) {
            const GUEST_PX = touchPick ? 26 : 14;          // Figuren sind klein – ein wenig Spielraum
            let nearGuest = null, nearGuestD = GUEST_PX;
            for (const g of clickableGuests) {
                if (!g.mesh.visible) continue;
                const sp = _pickV.copy(g.mesh.position).project(camera);
                if (sp.z >= 1) continue;
                const d = Math.hypot((sp.x * 0.5 + 0.5) * rectC.width - cxp, (-sp.y * 0.5 + 0.5) * rectC.height - cyp);
                if (d < nearGuestD) { nearGuestD = d; nearGuest = g; }
            }
            // Gebäude: Reichweite = ihre Größe am Bildschirm (mindestens ein Fingerbreit).
            // Unter allen in Reichweite gewinnt das, dessen Mitte dem Klick am nächsten liegt –
            // so setzt sich das kleine Haus vor der großen Fläche (Dorf, Parkplatz) durch.
            const tanHalf = Math.tan(camera.fov * Math.PI / 360);
            let nearSel = -1, nearSelD = 1e9;
            for (let i = 0; i < selectables.length; i++) {
                const sSel = selectables[i];
                const y2 = yAtSmooth((sSel.x + half) / tile, (sSel.z + half) / tile);
                _pickW.set(sSel.x, y2 + 1.0, sSel.z);
                const dist = Math.max(1, camera.position.distanceTo(_pickW));
                const sp = _pickV.copy(_pickW).project(camera);
                if (sp.z >= 1) continue;
                const d = Math.hypot((sp.x * 0.5 + 0.5) * rectC.width - cxp, (-sp.y * 0.5 + 0.5) * rectC.height - cyp);
                const rpx = (sSel.r || 2) * (rectC.height / 2) / (dist * tanHalf);
                const reach = Math.max(touchPick ? 44 : 30, rpx * 1.15);
                if (d < reach && d < nearSelD) { nearSelD = d; nearSel = i; }
            }
            // die Figur nur, wenn der Klick ihr deutlich näher liegt als dem Gebäude
            if (nearGuest && (nearSel < 0 || nearGuestD < nearSelD * 0.5)) { pickGuest(nearGuest); return; }
            if (nearSel >= 0) { best = nearSel; bestD = 0; }
        }
        if (best < 0 && !pt) { selectedSel = null; if (onSelect) onSelect(null); return; }
        // Stufe 3: nächstes Objekt zum Bodenpunkt
        if (best < 0) {
            selectables.forEach((sSel, i) => {
                const d = Math.hypot(sSel.x - pt.x, sSel.z - pt.z);
                if (d < sSel.r + 2.4 && d < bestD) { bestD = d; best = i; }
            });
        }
        selectedSel = best >= 0 ? selectables[best] : null;
        // Bei einer angeklickten Schneekanone ihren Beschneiungssektor zeigen
        if (selectedSel && CANNON_RANGE[selectedSel.type]) {
            const c = cannons.find(cc => Math.abs(cc.gx * tile - half - selectedSel.x) < 1.2
                && Math.abs(cc.gy * tile - half - selectedSel.z) < 1.2);
            showSnowRange(selectedSel.type, selectedSel.x, selectedSel.z,
                yAtSmooth((selectedSel.x + half) / tile, (selectedSel.z + half) / tile), c ? c.rot : 0, true);
        } else hideSnowRange();
        // Bei angeklickter Richtungsanlage ihre Fahrtrichtung zeigen
        if (selectedSel && DIRECTED[selectedSel.type]) {
            const pb = placedBuildings.find(b => Math.abs(b.rec.x - selectedSel.x) < 1.2 && Math.abs(b.rec.z - selectedSel.z) < 1.2);
            showDirArrow(selectedSel.type, selectedSel.x, selectedSel.z,
                yAtSmooth((selectedSel.x + half) / tile, (selectedSel.z + half) / tile),
                pb ? Math.atan2(pb.frontX, pb.frontY) : 0);
        } else hideDirArrow();
        if (onSelect) onSelect(selectedSel ? infoFor(selectedSel) : null);
    };
    // Wird auch bei jedem Werkzeugwechsel aufgerufen – eine vorgemerkte Aktion gilt dann nicht mehr.
    const deselect = () => { selectedSel = null; if (onSelect) onSelect(null); if (pending) setPending(null); };
    const endLift = () => { liftMode = false; liftStart = null; if (liftMarker) { scene.remove(liftMarker); liftMarker = null; } if (liftPreview) { scene.remove(liftPreview); liftPreview = null; } liftPreviewKey = ''; };
    const endPiste = () => { pisteMode = false; clearPisteDraft(); };
    /** Gezeichnete Piste bauen und den Pistenmodus beenden (Doppelklick bzw. „Fertig" am Handy). */
    const finishPiste = () => {
        if (!pisteMode) return;
        const cost = pisteCostForPts(pistePts), what = pisteWidth === 'rail' ? 'Talbahn' : pisteWidth === 'rodel' ? 'Rodelbahn' : 'Piste';
        if (pistePts.length < 2) { if (onToast) onToast(what + ': mindestens zwei Punkte setzen'); }
        else if (money < cost) { if (onToast) onToast(`${what}: dafür fehlt Geld (${cost.toLocaleString('de-DE')} € nötig)`); }
        if (pistePts.length >= 2 && money >= cost) {
            const ok = buildPistePath(pistePts);
            if (!ok && onToast) onToast('Piste: die Punkte liegen zu dicht beieinander');
            if (ok) {
                money -= cost; if (onMoney) onMoney(money); emitStats();
                logAction({ a: 'p', w: pisteWidth, lit: pisteLit, pts: pistePts.map(q => [+q.gx.toFixed(2), +q.gy.toFixed(2)]) });
            }
        }
        clearPisteDraft();
        pisteMode = false;
        if (onBuildDone) onBuildDone();
    };
    const onDblClick = (e) => {
        if (!pisteMode) return;
        e.preventDefault();
        if (lastPointerType !== 'mouse') return;       // am Handy beendet der Knopf im HUD, nicht der Doppeltipp
        finishPiste();
    };
    /** Bestätigung aus dem HUD (Finger): die vorgemerkte Aktion jetzt ausführen. */
    // ===== GELÄNDE FORMEN =====
    // Für viel Geld lässt sich das Gelände stellenweise einebnen, anheben oder absenken – immer nach Rückfrage.
    // Nicht unter Gebäuden, im Wasser, auf fremdem Grund oder dicht an einer Bahn (deren Seil ist auf den alten Boden
    // gerechnet). Spielstand-Aktion `t` (Art, Kachel).
    const TERRA = {
        flat: { cost: 220000, r: 6.5, name: 'Einebnen' },
        up:   { cost: 160000, r: 6.5, dh: 1.3, name: 'Anheben' },
        down: { cost: 160000, r: 6.5, dh: -1.3, name: 'Absenken' },
    };
    let terraMode = null, terraMark = null;
    const terraWhy = (kind, cgx, cgy) => {
        const T = TERRA[kind], outer = T.r * 1.9;
        if (cgx < outer + 2 || cgy < outer + 2 || cgx > gridSize - outer - 3 || cgy > gridSize - outer - 3) return 'zu nah am Kartenrand';
        if (!landOK(cgx, cgy)) return LAND_WHY;
        for (const b of placedBuildings) if (Math.hypot((b.rec.x + half) / tile - cgx, (b.rec.z + half) / tile - cgy) < outer + b.rec.r) return 'zu nah an einem Gebäude';
        for (const r of guestRoutes) {
            if (r.kind !== 'lift' || !r.top || !r.bottom) continue;
            const ex = r.top.gx - r.bottom.gx, ey = r.top.gy - r.bottom.gy, l2 = ex * ex + ey * ey || 1;
            const u = Math.max(0, Math.min(1, ((cgx - r.bottom.gx) * ex + (cgy - r.bottom.gy) * ey) / l2));
            if (Math.hypot(r.bottom.gx + ex * u - cgx, r.bottom.gy + ey * u - cgy) < outer + 2) return 'zu nah an einer Bahn';
        }
        for (let a = 0; a < 12; a++) for (const rr of [0, T.r * 0.6, T.r]) {
            const gx = Math.round(cgx + Math.cos(a / 12 * Math.PI * 2) * rr), gy = Math.round(cgy + Math.sin(a / 12 * Math.PI * 2) * rr);
            if (lcAt(gx, gy) === 2) return 'hier ist Wasser';
            if (occAt(gx, gy) === OCC_BUILD) return 'hier ist bebaut';
        }
        return null;
    };
    const terraform = (kind, cgx, cgy) => {
        guardsDirty = 0.6;
        const T = TERRA[kind], pos = terrain?.geometry?.attributes?.position;
        if (!T || !pos) return false;
        const inner = T.r, outer = T.r * 1.9;
        const gx0 = Math.max(1, Math.floor(cgx - outer)), gx1 = Math.min(gridSize - 2, Math.ceil(cgx + outer));
        const gy0 = Math.max(1, Math.floor(cgy - outer)), gy1 = Math.min(gridSize - 2, Math.ceil(cgy + outer));
        let target = 0;
        if (kind === 'flat') {                               // Zielhöhe: Mittel der Kernfläche
            let sum = 0, n = 0;
            for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) if (Math.hypot(gx - cgx, gy - cgy) <= inner) { sum += heightmap[gy * gridSize + gx]; n++; }
            target = n ? sum / n : heightmap[Math.round(cgy) * gridSize + Math.round(cgx)];
        }
        for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
            const d = Math.hypot(gx - cgx, gy - cgy);
            if (d > outer) continue;
            const w = d <= inner * 0.55 ? 1 : 1 - (d - inner * 0.55) / (outer - inner * 0.55), k = w * w * (3 - 2 * w);
            const vi = gy * gridSize + gx, h = heightmap[vi];
            const nh = kind === 'flat' ? h + (target - h) * Math.min(1, k * 1.25) : h + (T.dh / hScale) * k;
            heightmap[vi] = nh; pos.setY(vi, nh * hScale);
        }
        pos.needsUpdate = true;
        syncOuter(gx0, gy0, gx1, gy1);
        for (const bed of pisteBeds) if (bed.reseat) bed.reseat(cgx, cgy, outer + 1);
        if (forest?.userData?.reseat) forest.userData.reseat(cgx, cgy, outer + 2);
        if (glacier?.userData?.reseat) glacier.userData.reseat(cgx, cgy, outer + 2);
        recomputeTerrainNormals();
        reseatRoads(gx0, gy0, gx1, gy1);
        logAction({ a: 't', k: kind, x: +cgx.toFixed(1), y: +cgy.toFixed(1) });
        return true;
    };
    const setTerraMark = (pt, kind, ok) => {
        if (terraMark) { scene.remove(terraMark); terraMark.geometry.dispose(); terraMark.material.dispose(); terraMark = null; }
        if (!pt) return;
        terraMark = new THREE.Mesh(new THREE.RingGeometry(TERRA[kind].r * 0.92, TERRA[kind].r, 40),
            new THREE.MeshBasicMaterial({ color: ok ? 0xf2c21c : 0xef4444, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
        terraMark.rotation.x = -Math.PI / 2; terraMark.position.set(pt.x, pt.y + 0.6, pt.z); terraMark.renderOrder = 999;
        scene.add(terraMark);
    };
    const onTerra = (e) => {
        if (!terraMode || skiPick || (skiRun && skiRun.active())) return;
        if (!isTap(e)) return;
        const pt = pickPoint(e);
        if (!pt) return;
        const g2 = worldToGrid(pt.x, pt.z);
        if (terraMode === 'flood') {
            // Flutlicht: Piste antippen, die Masten kommen nach der Bestätigung
            const prt = pisteRouteAt(g2.gx, g2.gy);
            if (!prt) { if (onToast) onToast('Flutlicht: eine Piste antippen'); setPending(null); return; }
            const fc = floodCost(prt), why = prt.lit ? 'hat schon Flutlicht' : !landOK(g2.gx, g2.gy) ? LAND_WHY : money < fc ? 'zu wenig Geld' : null;
            setPending({ kind: 'flood', piste: prt, cost: fc, ok: !why, why, label: 'Piste ' + prt.no + ' · ' + floodMasts(prt) + ' Masten' });
            return;
        }
        if (terraMode === 'stand') {
            // Tribünen ausbauen: Wettkampfstrecke antippen, die nächste Stufe kommt nach der Bestätigung
            const cb = courseAt(pt.x, pt.z), jb = cb ? null : jumpAt(pt.x, pt.z);
            if (jb) {
                const S = JUMP_STAGES[(jb.mesh.userData.hillLv | 0) + 1];
                if (!S) { if (onToast) onToast('Das ist schon die Großschanze'); setPending(null); return; }
                const why = jumpUpWhy(jb) || (money < S.cost ? 'zu wenig Geld' : null);
                if (why && onToast) onToast('Geht hier nicht: ' + why);
                setPending({ kind: 'stand', jump: true, b: jb, cost: S.cost, ok: !why, why, label: `Ausbau zur ${S.name}` });
                return;
            }
            if (!cb) { if (onToast) onToast('Ausbauen: eine Wettkampfstrecke oder die Schanze antippen'); setPending(null); return; }
            const lv = (cb.mesh.userData.stand | 0) + 1, S = STANDS[lv];
            if (!S) { if (onToast) onToast('Hier steht schon die größte Arena'); setPending(null); return; }
            const why = money < S.cost ? 'zu wenig Geld' : null;
            if (why && onToast) onToast('Geht hier nicht: ' + why);
            setPending({ kind: 'stand', b: cb, cost: S.cost, ok: !why, why, label: `${S.name} · ${S.seats.toLocaleString('de-DE')} Plätze` });
            return;
        }
        if (terraMode === 'mid') {
            const lrt = liftRouteAt(g2.gx, g2.gy);
            if (!lrt) { if (onToast) onToast('Mittelstation: die Trasse einer Bahn antippen'); setPending(null); return; }
            const f = liftFrac(lrt, g2.gx, g2.gy);
            const why = midWhy(lrt, f) || (!landOK(g2.gx, g2.gy) ? LAND_WHY : money < MID.cost ? 'zu wenig Geld' : null);
            if (why && onToast) onToast('Geht hier nicht: ' + why);
            setPending({ kind: 'mid', lift: lrt, f, cost: MID.cost, ok: !why, why, label: lrt.name || 'Bahn' });
            return;
        }
        const T = TERRA[terraMode];
        const why = terraWhy(terraMode, g2.gx, g2.gy) || (money < T.cost ? 'nicht genug Geld' : null);
        setTerraMark(pt, terraMode, !why);
        if (why && onToast) onToast('Geht hier nicht: ' + why);
        setPending({ kind: 'terra', terra: terraMode, pt: pt.clone(), gx: g2.gx, gy: g2.gy, cost: T.cost, ok: !why, label: T.name });
    };
    const confirmPending = () => {
        const p = pending;
        if (!p || !p.ok) return;
        setPending(null);
        if (p.kind === 'terra') {
            setTerraMark(null);
            const T = TERRA[p.terra];
            if (money >= T.cost && !terraWhy(p.terra, p.gx, p.gy) && terraform(p.terra, p.gx, p.gy)) { money -= T.cost; sim.dayCost += T.cost; if (onMoney) onMoney(money); if (onToast) onToast(T.name + ' – erledigt'); }
            return;
        }
        if (p.kind === 'flood') {
            const fc = floodCost(p.piste);
            if (money >= fc && lightPiste(p.piste)) { money -= fc; sim.dayCost += fc; if (onMoney) onMoney(money); if (onToast) onToast('Flutlicht steht – abends wird hier gefahren'); }
            return;
        }
        if (p.kind === 'stand' && p.jump) {
            const S = JUMP_STAGES[(p.b.mesh.userData.hillLv | 0) + 1];
            if (S && money >= S.cost && !jumpUpWhy(p.b) && upgradeJump(p.b)) { money -= S.cost; sim.dayCost += S.cost; if (onMoney) onMoney(money); if (onToast) onToast(`${S.name} steht – jetzt geht es weiter hinaus`); }
            return;
        }
        if (p.kind === 'stand') {
            const S = STANDS[(p.b.mesh.userData.stand | 0) + 1];
            if (S && money >= S.cost && upgradeStand(p.b)) { money -= S.cost; sim.dayCost += S.cost; if (onMoney) onMoney(money); if (onToast) onToast(`${S.name} steht – Platz für ${S.seats.toLocaleString('de-DE')} Zuschauer`); }
            return;
        }
        if (p.kind === 'mid') {
            if (money >= MID.cost && buildMid(p.lift, p.f)) { money -= MID.cost; sim.dayCost += MID.cost; if (onMoney) onMoney(money); if (onToast) onToast('Mittelstation steht – ein Teil der Gäste steigt hier aus'); }
            return;
        }
        if (p.kind === 'piste') { finishPiste(); return; }
        if (p.kind === 'demolish') { if (p.lift) { removeLift(p.lift); return; } if (p.piste) { removePiste(p.piste); return; } if (p.loipe) { removeLoipe(p.loipe); return; } const i = placedBuildings.indexOf(p.building); if (i >= 0) demolishIndex(i); return; }
        onUp({ __confirmed: true, __pt: p.pt, pointerType: 'touch', clientX: 0, clientY: 0 });
    };
    /** Vorgemerkte Aktion verwerfen; das Werkzeug bleibt aktiv, man kann neu antippen. */
    const cancelPending = () => {
        const p = pending;
        if (!p) return;
        setPending(null);
        if (p.kind === 'piste') { clearPisteDraft(); }                // Entwurf weg, Werkzeug bleibt: neu ansetzen
        else if (p.kind === 'lift' || p.kind === 'liftStart') {
            // zurück auf Anfang: die Talstation wird neu gesetzt
            if (liftMarker) { scene.remove(liftMarker); liftMarker = null; }
            if (liftPreview) { scene.remove(liftPreview); liftPreview = null; }
            liftPreviewKey = '';
            liftStart = null;
        } else if (p.kind === 'road') {
            // nur das angetippte Stück verwerfen – der Startpunkt bleibt stehen
            if (roadPreview) { scene.remove(roadPreview); roadPreview.userData.dispose?.(); roadPreview = null; }
            setPending({ kind: 'roadStart', ok: false });
        } else if (p.kind === 'roadStart') {
            roadStart = null;
            if (roadMarker) { scene.remove(roadMarker); roadMarker = null; }
            if (roadPreview) { scene.remove(roadPreview); roadPreview.userData.dispose?.(); roadPreview = null; }
        } else if (p.kind === 'build') {
            if (ghost) ghost.visible = false;
            hideSnowRange(); hideDirArrow(); showParcel(null, false);
        }
    };
    /** Finger: letzten gesetzten Pistenpunkt zurücknehmen. */
    const undoPistePoint = () => {
        if (!pisteMode || pistePts.length === 0) return;
        pistePts.pop();
        const d = pisteDots.pop();
        if (d) scene.remove(d);
        refreshPistePreview(null);
        pistePending();
    };
    /** Finger: vorgemerktes Gebäude um 90° drehen (ersetzt die Tasten Q/E). */
    const rotateBuild = () => {
        if (!ghost) return;
        rotateGhost(Math.PI / 2);
        if (pending && pending.kind === 'build') buildPending(pending.pt);
    };
    // Vorschau beim Darüberfahren gibt es nur mit der Maus; der Finger setzt sie durch Antippen.
    const onHover = (e) => { if (!isTouchEvent(e) && !(skiRun && skiRun.active())) onMove(e); };
    canvas.addEventListener('pointermove', onHover);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerup', onDemolish);
    canvas.addEventListener('pointerup', onTerra);
    canvas.addEventListener('pointerup', onPick);
    canvas.addEventListener('pointerup', onTouchEnd);
    canvas.addEventListener('pointercancel', onTouchEnd);
    canvas.addEventListener('dblclick', onDblClick);

    // ===== SELBST FAHREN =====
    let onSki = null;
    /** Anlage auf einer Piste an diesem Weltpunkt: Lage längs (bergab positiv) und quer zur Achse. */
    /**
     * Rennstrecke fürs Selbstfahren: Lage der Tore (aus dem gebauten Modell, damit Seite und Abstand sicher stimmen)
     * und die Richtzeit `par` = Goldzeit. Sie hängt vom Gefälle ab: steile Strecken sind schneller.
     */
    const raceSetup = (rn) => {
        if (COURSES[rn.type]) {
            // Wettkampfstrecke: Tore aus derselben Tabelle wie das Modell; quer gerechnet zur geraden Achse (samt Pistenbogen)
            const cs = COURSES[rn.type], bA = rn.bendA || (() => 0), L = cs.len;
            const lay = rn.layout || (rn.layout = courseLayout(rn.type, rn.bendA ? (z) => -rn.bendA(z) : null));
            rn.gates = lay.gates.map(gt => ({ i: gt.i, along: gt.z * tile, across: (bA(gt.z) - gt.side * gt.off) * tile, sg: -gt.side, tol: cs.tol }));
            const pt = (al) => { const ac = bA(al); return yAtSmooth(rn.gx + rn.dx * al - rn.dy * ac, rn.gy + rn.dy * al + rn.dx * ac); };
            const grade = Math.max(0.05, Math.min(0.8, (pt(-rn.hl) - pt(rn.hl)) / (L * tile)));
            rn.par = (L * tile) / (RACE_V0 + RACE_V1 * grade) * cs.par + rn.gates.length * 0.12;
            return;
        }
        const len = rn.hl * 2, n = Math.max(4, Math.round(len / 14)), gates = [], v3 = new THREE.Vector3();
        rn.mesh.updateWorldMatrix(true, false);
        for (let i = 0; i < n; i++) {
            const z = -rn.hl + 2.5 + (i + 0.5) / n * (len - 5.5), side = i % 2 === 0 ? 1 : -1;
            v3.set(side * 1.5, 0, z).applyMatrix4(rn.mesh.matrixWorld);
            const ox = (v3.x + half) / tile - rn.gx, oy = (v3.z + half) / tile - rn.gy;
            gates.push({ along: (ox * rn.dx + oy * rn.dy) * tile, across: (-ox * rn.dy + oy * rn.dx) * tile });
        }
        gates.sort((a, b) => a.along - b.along);
        const drop = yAtSmooth(rn.gx - rn.dx * rn.hl, rn.gy - rn.dy * rn.hl) - yAtSmooth(rn.gx + rn.dx * rn.hl, rn.gy + rn.dy * rn.hl);
        const grade = Math.max(0.05, Math.min(0.8, drop / (len * tile)));
        rn.gates = gates;
        rn.par = (len * tile) / (RACE_V0 + RACE_V1 * grade) + n * 0.12;
    };
    const RACE_V0 = 5.6, RACE_V1 = 13.3;      // Tempo der Richtzeit: Grundwert + Anteil je Gefälle (an Probefahrten abgeglichen)
    // `wide`: während eines Laufs zählt auch ein Streifen neben und hinter der Strecke noch dazu (wer weit ausholt, bleibt im Rennen)
    // Liegen mehrere Strecken hintereinander auf einer Piste, überlappen sich ihre breiten Streifen: der laufende Lauf (`pref`)
    // geht deshalb vor, dann zählt, wer wirklich AUF einer Anlage steht, und erst zuletzt der breite Streifen.
    const skiRunAt = (wx, wz, wide, pref) => {
        const gx = (wx + half) / tile, gy = (wz + half) / tile;
        for (let pass = pref ? 0 : 1; pass < (wide ? 3 : 2); pass++)
        for (const rt of guestRoutes) {
            if (!rt.runs) continue;
            for (const rn of rt.runs) {
                if (pass === 0 && rn !== pref) continue;
                const ox = gx - rn.gx, oy = gy - rn.gy;
                const along = ox * rn.dx + oy * rn.dy, across = -ox * rn.dy + oy * rn.dx;
                const cs = COURSES[rn.type];
                const wd = wide && cs && pass !== 1 ? 1 : 0;
                if (Math.abs(along) > rn.hl + wd * 10 || Math.abs(across - (cs && rn.bendA ? rn.bendA(along) : 0)) > (rn.type === 'halfpipe' ? 6.5 : cs ? cs.w * (rn.layout ? rn.layout.k(along) : 1) + 1.2 + wd * 9 : rn.r + 1.5)) continue;
                if ((rn.type === 'racecourse' || cs) && !rn.gates) raceSetup(rn);
                if (cs) return { type: 'racecourse', course: rn.type, label: cs.name, fin: (rn.hl - COURSE_FIN) * tile, bend: rn.bendA ? (a) => rn.bendA(a / tile) * tile : null, knock: rn.mesh.userData.knock || null,
                         along: along * tile, across: across * tile, hl: rn.hl * tile, axis: Math.atan2(rn.dx, rn.dy), px: -rn.dy, pz: rn.dx, key: rn, rn, gates: rn.gates || null, par: rn.par || 0 };
                return { type: rn.type, along: along * tile, across: across * tile, hl: rn.hl * tile, axis: Math.atan2(rn.dx, rn.dy), px: -rn.dy, pz: rn.dx, key: rn, rn,
                         gates: rn.gates || null, par: rn.par || 0 };
            }
        }
        return null;
    };
    // Fahrfläche für den Spieler: in der Halfpipe die SCHALE (wie bei den Gästen), nicht die tiefer
    // ausgehobene Mulde darunter.
    /**
     * Eisbahn an dieser Stelle: Lage in den Koordinaten der Bahn (lx längs, lz quer, vorn = +z), `inside` = auf
     * dem Eis, `zone` = Eis samt Vorplatz (dort darf die Spielfigur trotz Baufläche hin).
     */
    const rinkAt = (wx, wz) => {
        for (const b of placedBuildings) {
            if (b.type !== 'eisbahn' || !b.mesh.userData.rink) continue;
            const dx = wx - b.rec.x, dz = wz - b.rec.z;
            if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue;
            const rk = b.mesh.userData.rink, rot = b.mesh.rotation.y, c = Math.cos(rot), s = Math.sin(rot);
            const lx = dx * c - dz * s, lz = dx * s + dz * c;
            const zone = Math.abs(lx) < rk.hw + 0.4 && lz > -rk.hd - 0.4 && lz < rk.hd + 10;
            if (!zone) continue;
            return { rink: rk, lx, lz, c, s, zone, inside: Math.abs(lx) < rk.hw - 0.12 && Math.abs(lz) < rk.hd - 0.12, y: b.mesh.position.y + rk.iceY };
        }
        return null;
    };
    const skiSurfaceAt = (wx, wz) => {
        const base = surfaceAt(wx, wz);
        if (valRoadAt) { const y = valRoadAt(wx, wz); if (y != null) return Math.max(base, y); }      // Talstraße, Damm, Brücke
        const ri = rinkAt(wx, wz);
        if (ri && Math.abs(ri.lx) < ri.rink.hw && Math.abs(ri.lz) < ri.rink.hd) return ri.y;
        if (rivHubs.length && rivHubs.some(h => h.site.userData.onPiste(wx, wz))) return base + 0.17;      // sein Pistenband liegt etwas über dem Gelände
        const q = skiRunAt(wx, wz);
        if (q && q.type === 'skibridge') return base + bridgeHeight(q.rn, (wx + half) / tile, (wz + half) / tile);
        if (q && q.course === 'race_dh') return base + courseHeight(q.rn, (wx + half) / tile, (wz + half) / tile);      // Sprungkanten der Abfahrt
        if (q && PARK[q.type]) {                       // Kicker/Funpark: auf der glatten Schneeform fahren, nicht auf dem groben Gelände
            return base + parkHeight(q.rn, (wx + half) / tile, (wz + half) / tile);
        }
        const pp = pipeAt((wx + half) / tile, (wz + half) / tile);
        if (!pp) return avalanche && avalanche.hit ? base + avalanche.fx.topAt((wx + half) / tile, (wz + half) / tile) : base;      // auf dem Schneewall der Lawine
        // am äußersten Rand der Schneeform weich aufs Gelände
        const k = Math.min(1, (PIPE.W - Math.abs(pp.across)) / 0.9) * Math.min(1, (PIPE.L - Math.abs(pp.along)) / 0.9);
        const yShell = pipeWorldY(pp.rn.strip, pp.along, pp.across) + 0.05;
        return base + (yShell - base) * Math.max(0, k);
    };
    if (typeof window !== 'undefined' && window.__mtCam) window.__mtCam.skiSurface = skiSurfaceAt, window.__mtCam.rescueStep = (dt, t) => updateRescues(t, dt);      // Prüfen: Fahrfläche (Halfpipe, Park)
    const HUT_NAMES = { restaurant: 'Restaurant', imbiss: 'Imbiss', huette: 'Hütte', bergrest: 'Bergrestaurant', panorama: 'Panoramarestaurant', sterne: 'Sternerestaurant', apres: 'Après-Ski-Bar', skybar: 'Skybar' };
    // ===== KOLLISIONSMODELL (Selbstfahren) =====
    // Feste Hindernisse als Kreise: jeder Baumstamm (Standort aus dem Wald, gerodete zählen nicht) und jede
    // Liftstütze. `solidHit` liefert für einen Kreis (x, z, r) das am tiefsten eingedrungene Hindernis:
    // Richtung vom Hindernis weg (nx, nz), Eindringtiefe und Art. Gebäude, Wasser und Fels bleiben beim
    // Flächenraster (`blockedAt` in SkiRun.js).
    let treeMap = null;
    const TRUNK_R = [0.15, 0.15, 0.2];              // Fichte, Tanne, Laubbaum
    const solidHit = (x, z, r, noTrees, noPeople) => {
        let best = null;
        const take = (ox, oz, or, kind) => {
            const ddx = x - ox, ddz = z - oz, d = Math.hypot(ddx, ddz), depth = r + or - d;
            if (depth <= 0 || (best && best.depth >= depth)) return;
            best = { nx: d > 1e-4 ? ddx / d : 1, nz: d > 1e-4 ? ddz / d : 0, depth, kind };
        };
        const spots = forest?.userData?.spots, posOf = forest?.userData?.posOf;
        if (!noTrees && spots && posOf) {
            if (!treeMap) { treeMap = new Map(); for (const sp of spots) treeMap.set(sp.gy * gridSize + sp.gx, sp); }
            const cx = Math.round((x + half) / tile), cy = Math.round((z + half) / tile), rr = Math.ceil(r + 0.7);
            for (let yy = cy - rr; yy <= cy + rr; yy++) for (let xx = cx - rr; xx <= cx + rr; xx++) {
                const sp = treeMap.get(yy * gridSize + xx);
                if (!sp || sp.cut) continue;
                const p = posOf(sp.gx, sp.gy);
                take(p[0], p[2], TRUNK_R[sp.meshIdx] || 0.15, 'tree');
            }
        }
        for (const rt of guestRoutes) {
            const ms = rt.kind === 'lift' && rt.model && rt.model.masts;
            if (!ms) continue;
            for (const m of ms) if (Math.abs(m.x - x) < r + 1 && Math.abs(m.z - z) < r + 1) take(m.x, m.z, (m.r || 0.42) + (m.pad ? 0.28 : 0), m.pad ? 'pad' : 'mast');
        }
        for (const h of rivHubs) for (const m of h.site.userData.masts) if (Math.abs(m.x - x) < r + 1 && Math.abs(m.z - z) < r + 1) take(m.x, m.z, m.r || 0.42, 'mast');
        // Fangnetze: nächster Punkt des Netzzugs
        if (!noTrees && guards) for (const q of guards.nets) {
            if (x < q.x0 - 1 || x > q.x1 + 1 || z < q.z0 - 1 || z > q.z1 + 1) continue;
            for (let i = 0; i + 1 < q.pts.length; i++) { const [ax, az] = q.pts[i], [bx, bz] = q.pts[i + 1], ex = bx - ax, ez = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); take(ax + ex * f, az + ez * f, 0.14, 'net'); }
        }
        // Gäste, die am Boden stehen oder fahren (wer im Lift sitzt, hängt weit über dem Boden)
        if (!noPeople) for (const g of clickableGuests) {
            const m = g.mesh; if (!m.visible) continue;
            const px = m.position.x, pz = m.position.z;
            if (Math.abs(px - x) > r + 0.5 || Math.abs(pz - z) > r + 0.5) continue;
            if (Math.abs(m.position.y - skiSurfaceAt(px, pz)) < 1.1) take(px, pz, 0.2, 'guest');
        }
        // Pistenraupen im Dienst
        if (catList) for (const c of catList) {
            const m = c.mesh; if (!m || !m.visible) continue;
            if (Math.abs(m.position.x - x) < r + 2 && Math.abs(m.position.z - z) < r + 2) take(m.position.x, m.position.z, c.big ? 1.25 : 1.0, 'cat');
        }
        return best;
    };
    skiRun = createSkiRun({
        solidHit,
        scene, camera, dom: canvas, surfaceAt: skiSurfaceAt, solidAt: (wx, wz) => Math.max(solidAt(wx, wz), skiSurfaceAt(wx, wz)), half, tile, lcAt, hasSnowAt,
        runAt: skiRunAt,
        huts: () => placedBuildings.filter(b => HUT_NAMES[b.type] && b.rec).map(b => ({ x: b.rec.x, z: b.rec.z, name: HUT_NAMES[b.type] })),
        isBuilt: (gx, gy) => occAt(gx, gy) === OCC_BUILD && !(valRoadAt && valRoadAt(gx * tile - half, gy * tile - half) != null),
        routes: () => guestRoutes,
        rinkAt,
        rivalPiste: (x, z) => rivHubs.some(h => h.site.userData.onPiste(x, z)),
        loipeAt: (wx, wz) => !!loipen.at((wx + half) / tile, (wz + half) / tile),
        // Präparierzustand der Piste unter diesem Punkt (0 zerfahren … 1 frisch gewalzt), `null` = keine Piste
        pisteGroom: (wx, wz) => {
            const gx = (wx + half) / tile, gy = (wz + half) / tile; let sum = 0, n = 0;
            for (const bed of pisteBeds) {
                if (!bed.groom || bed.noWear || !bed.grid) continue;
                const grid = bed.grid, gi = bed.gIdx, last = bed.groom.length - 1;
                for (let v = 0, k = 0; v < gi.length; v++, k += 2) if (Math.abs(grid[k] - gx) < 2.5 && Math.abs(grid[k + 1] - gy) < 2.5) { sum += bed.groom[Math.min(last, gi[v])]; n++; }
            }
            return n ? sum / n : null;
        },
        rodelAt: (wx, wz) => { const rt = pisteRouteAt((wx + half) / tile, (wz + half) / tile); return !!(rt && rt.rodel); },
        loipeTrack: (wx, wz) => { const q = loipen.trackAt((wx + half) / tile, (wz + half) / tile); return q ? { ang: q.ang, x: q.cx * tile - half, z: q.cy * tile - half, end: q.end } : null; },
        // eigene Einsätze mitzählen (für die Levelziele): 'max' hält den Bestwert, sonst wird addiert
        achieve: (k, v, max) => { sim[k] = max ? Math.max(sim[k] || 0, v) : (sim[k] || 0) + v; },
        // Rennen gefahren: Preisgeld für eine neue Medaille; läuft gerade das Vereinsrennen, zählt die beste Stufe
        raceDone: (r) => {
            if (r.prize > 0) { money += r.prize; sim.revenue += r.prize; sim.dayRevenue += r.prize; if (onMoney) onMoney(money); }
            if (ev && ev.def === EVENTS.race) ev.rank = Math.max(ev.rank || 0, r.rank);
            if (ev && ev.comp && ev.comp.d.race && r.course === ev.comp.d.need) compJoin(r.rank);
        },
        // selbst angetreten: Biathlon, Halfpipe, Schanze (die Rennstrecken melden sich über raceDone)
        compDone: (disc, r) => {
            if (!ev || !ev.comp || ev.comp.d !== COMP_DISC[disc]) return;
            if (disc === 'pipe') { ev.pipePts = (ev.pipePts || 0) + r.pts; if (ev.pipePts >= 300) compJoin(ev.pipePts >= 2400 ? 3 : ev.pipePts >= 1500 ? 2 : ev.pipePts >= 800 ? 1 : 0); }
            else if (disc === 'jump') compJoin(r.m >= r.k * 1.08 ? 3 : r.m >= r.k ? 2 : r.m >= r.k * 0.88 ? 1 : 0);
            else compJoin(r.rank || 0);
        },
        /** Duell mit dem Rivalen entschieden: Einsatz, Ruf und Zugkraft; liefert seinen Spruch. */
        duelDone: (r) => { if (r.won) { sim.satisfaction = Math.min(100, sim.satisfaction + 3); show.party = true; } return rivalGame.duelDone(r); },
        wind: () => wind,
        powder: () => weather.powder ?? 0.45,
        // Pistenraupe zum Selbstfahren: die größte Klasse, für die eine Garage steht
        // Rundflug selbst fliegen: am Heliport einsteigen; solange der Spieler fliegt, bleiben die Rundflug-Helis am Boden unsichtbar
        tour: {
            ports: () => placedBuildings.filter(b => b.type === 'heliport').map(b => ({ x: b.rec.x, z: b.rec.z })),
            make: () => makeTourHeli(),
            route: (home) => {
                const sp = worldPosSmooth(RSX, RSY), R = half * 0.2, a0 = Math.atan2(home.x - sp.x, home.z - sp.z), out = [];
                for (let k = 0; k < 5; k++) { const a = a0 + (k + 0.5) / 5 * Math.PI * 2; out.push({ x: Math.max(-half + 12, Math.min(half - 12, sp.x + Math.sin(a) * R)), z: Math.max(-half + 12, Math.min(half - 12, sp.z + Math.cos(a) * R)) }); }
                return out;
            },
            done: () => { const fee = 4 * 140; money += fee; sim.revenue += fee; sim.dayRevenue += fee; sim.satisfaction = Math.min(100, sim.satisfaction + 0.4); if (onMoney) onMoney(money); return fee; },
            active: (on) => { playerTour = !!on; }
        },
        // Auto selbst fahren: an jedem Parkplatz steht eines bereit
        car: {
            lots: () => parkingLots.map(l => { const wp = worldPosSmooth(l.gx, l.gy); return { x: wp.x, z: wp.z }; }),
            make: () => makeCar(3 + Math.floor(Math.random() * 40)),
            settle: (mesh, dx, dz) => settleCat(mesh, { dx, dy: dz }, 0.9 / tile, 0.45 / tile),
            onRoad: (wx, wz) => roadTiles.has(roadKey((wx + half) / tile, (wz + half) / tile)) || !!valRoadAt && valRoadAt(wx, wz) != null
        },
        cat: {
            garages: () => placedBuildings.filter(b => b.type.startsWith('garage')).map(b => ({ x: b.rec.x, z: b.rec.z })),
            make: () => {
                const model = cat600Count() > 0 ? '600' : cat500Count() > 0 ? '500' : '300';
                const m = makeSnowcat(SNOWCAT_COLOR, model, Math.random() < 0.3); m.userData.model = model;       // manchmal steht der Oldtimer bereit
                return m;
            },
            settle: (mesh, dx, dz) => settleCat(mesh, { dx, dy: dz }),
            night: () => 1 - dayNow,
            /** Alles im Umkreis frisch walzen (Pisten und Loipen). */
            groom: (wx, wz, rad) => groomAround((wx + half) / tile, (wz + half) / tile, rad)
        },
        // Rettung selbst fahren: Skidoo an der Sanitätsstation, Heli an der Klinik
        rescue: {
            stations: () => placedBuildings.filter(b => b.type === 'medical' || b.type === 'hospital')
                .map(b => ({ x: b.rec.x, z: b.rec.z, kind: b.type === 'hospital' ? 'heli' : 'sled' })),
            padAt,
            make: (kind) => (kind === 'heli' ? makeRescueHeli() : dressRider(makeRescueSled())),
            settle: (mesh, dx, dz) => settleCat(mesh, { dx, dy: dz }),
            night: () => 1 - dayNow,
            active: (v, home) => { playerRescue = !!v; playerHome = v && home ? home : null; },
            waiting: () => injured.filter(g => g.state === 'down' && !g.carried && g.mesh).map(g => ({ g, x: g.mesh.position.x, z: g.mesh.position.z })),
            pickup: (g) => {
                const i = injured.indexOf(g);
                if (i < 0 || g.state !== 'down') return false;
                injured.splice(i, 1); if (g.mark) g.mark.visible = false;
                return true;
            },
            /** Versorgung am Unfallort (Rescue3D.js) – beim Selbstfahren zügiger; `loaded`, wenn er an Bord ist. */
            care: (kind, m, g) => { const o = { scene, groundAt: rescueGround, pace: 1.8 }; if (kind === 'heli') return createHeliCare({ ...o, heli: m, guest: g }); const c = createSledCare({ ...o, sled: m, men: 1 }); c.begin(g); return c; },
            loaded: (g) => { g.care = 0; g.carried = true; g.mesh.visible = false; },
            /** Abgeliefert: der Gast erholt sich, es gibt eine Prämie. */
            deliver: (g, home, m) => {
                // die Übergabe läuft für sich: das Personal kommt heraus, der Spieler kann schon wieder losfahren
                const b = home && placedBuildings.find(q => q.rec.x === home.x && q.rec.z === home.z), hp = b && b.type === 'hospital', pd = hp && padAt(m.position.x, m.position.z), on = !!(pd && pd.on);
                if (b && m && b.mesh.userData.door) {
                    const ry = m.rotation.y, D = medicSpots(b)[on ? 'padDoor' : 'door'], s = (D.x - m.position.x) * Math.cos(ry) - (D.z - m.position.z) * Math.sin(ry) >= 0 ? 1 : -1, q = on ? 1.2 : hp ? 1.5 : 0.95, l = hp ? 0 : -1.2;
                    const at = { x: m.position.x + Math.cos(ry) * s * q + Math.sin(ry) * l, z: m.position.z - Math.sin(ry) * s * q + Math.cos(ry) * l };
                    if ((at.x - D.x) * (D.x - D.in.x) + (at.z - D.z) * (D.z - D.in.z) > 0.1) handover(b, at, g.mesh.userData.cols, on, hp);      // hinter dem Haus: ohne Szene
                }
                finishRescue(g);
                money += 350; sim.revenue += 350; sim.dayRevenue += 350; if (onMoney) onMoney(money);
                sim.satisfaction = Math.min(100, sim.satisfaction + 1.5);
                sim.aRescue = (sim.aRescue || 0) + 1;
            },
            /** Fahrt abgebrochen: der Verletzte liegt wieder dort, wo er lag, und wartet. */
            drop: (g) => { g.carried = false; g.care = 0; g.mesh.visible = true; if (g.state === 'down' && !injured.includes(g)) injured.push(g); }
        },
        // Lawinen-Suchgerät: Verschüttete orten und selbst ausgraben
        search: { list: () => avaSearch.buried(), dig: (v) => avaSearch.free(v) },
        launches: () => placedBuildings.filter(b => b.type === 'paraglide').map(b => ({ x: b.rec.x, z: b.rec.z })),
        jumps: () => placedBuildings.filter(b => b.type === 'skijump').map(b => ({ x: b.rec.x, z: b.rec.z, y: b.mesh.position.y, yaw: b.mesh.rotation.y, k: b.mesh.userData.hillK || 1 })),
        loipeDir: (wx, wz) => loipen.dirAt((wx + half) / tile, (wz + half) / tile),
        ranges: () => placedBuildings.filter(b => b.type === 'biathlon' && b.mesh.userData.shoot).map(b => ({ x: b.rec.x, z: b.rec.z, obj: b.mesh, bia: b.bia || null })),
        touch: () => lastPointerType !== 'mouse',
        onState: (info) => { if (onSki) onSki(info); }
    });
    const clearTools = () => {
        deselect(); currentBuild = null; demolishMode = false; endLift(); endPiste(); endRoad();
        showParcelGrid(false); hideSnowRange(); hideDirArrow();
        if (ghost) { scene.remove(ghost); ghost = null; }
    };
    /** Startpunkt wählen: der nächste Klick (bzw. das nächste Antippen) setzt die Figur dort ab. */
    const pickSki = (want) => {
        if (skiRun.active()) return;
        skiPick = !!want;
        if (skiPick) clearTools();
        if (onSki) onSki(skiPick ? { picking: true, hint: '' } : null);
    };
    dropSki = (pt) => {
        // Auf einer Wettkampfstrecke abgesetzt: Start oben im Starthaus, Blick die Strecke hinunter
        const cq = skiRunAt(pt.x, pt.z);
        let why;
        if (cq && cq.course) {
            const rn = cq.rn, al = -rn.hl + 0.5, ac = rn.bendA ? rn.bendA(al) : 0;
            why = skiRun.start((rn.gx + rn.dx * al - rn.dy * ac) * tile - half, (rn.gy + rn.dy * al + rn.dx * ac) * tile - half, { th: cq.axis, drop: 0.25, comp: true });
        } else why = skiRun.start(pt.x, pt.z);
        if (why) { if (onSki) onSki({ picking: true, hint: why }); return; }
        skiPick = false;
        orbit.setEnabled(false);
    };
    const stopSki = () => {
        const at = skiRun.stop();
        orbit.setEnabled(true);
        if (at) orbit.setState({ x: at.x, z: at.z, dist: worldSpan * 0.2 });
    };

    // ===== SPIELSTAND: SICHERN UND LADEN =====
    const SIM_KEYS = ['served', 'revenue', 'satisfaction', 'dayProfit', 'bestDayProfit', 'dayAcc', 'dayRevenue',
                      'dayCost', 'groom', 'reput', 'attract', 'mood', 'carGuestsToday',
                      // eigene Einsätze des Spielers (Levelziele)
                      'aSki', 'aLoipe', 'aGroom', 'aRescue', 'aBiath', 'aGoals', 'aFlights', 'aLoops', 'aTricks', 'aRace', 'aJump',
                      // Kalender: laufender Tag, Wettkämpfe (Zahl der Termine, nächster Termin, ausgerichtete)
                      'dayNo', 'compN', 'compDay', 'compWon', 'compTop', 'compJoin', 'compMiss', 'aBiaRace'];
    /** Aktueller Spielstand als schlichtes Objekt (JSON-tauglich). */
    /**
     * ===== GRUNDSTÜCKE =====
     * Das Startgebiet (IN0…IN1) gehört dem Betrieb von Anfang an. Rundherum liegt ein Ring kaufbares Land, geteilt
     * in zwölf Stücke: vier Ecken und je Seite zwei Hälften. Als 4 × 4-Raster gedacht ist die Mitte (2 × 2) das
     * Startgebiet. Gekauft wird im Land-Menü, immer angrenzend an eigenen Grund. Gebaut werden darf nur auf eigenem
     * Grund; die Außengrenze ist mit kleinen gelben Pfählen abgesteckt. Die Sandbox besitzt alles.
     */
    // Grundstücke folgen dem Gelände: von einigen Keimpunkten im Ring aus wächst jedes Stück über die Kacheln, und
    // jeder Schritt bergauf oder bergab kostet extra. Die Grenzen bleiben deshalb an Graten, Steilstufen und in Rinnen
    // hängen statt schnurgerade zu laufen, und die Stücke fallen verschieden groß aus (jeder Keim startet mit eigenem
    // Vorsprung). `landMap` nennt je Kachel das Stück: 0 = Startgebiet, 1…LAND_K = kaufbar.
    // 1…8 = kaufbar rundherum; in der Kampagne dazu je Ort im Tal ein Stück (LAND_V + Nummer des Ortes): neutraler Boden zwischen beiden Gebieten.
    const LAND_R = 8, LAND_V = LAND_R + 1, LAND_K = LAND_R + (world.valley ? world.valley.towns.length + (world.valley.peak ? 1 : 0) : 0), LAND_P = world.valley?.peak ? LAND_K : 0, landWas = [];
    const landMap = new Uint8Array(gridSize * gridSize);
    const landArea = new Float64Array(LAND_K + 1), landCx = new Float64Array(LAND_K + 1), landCy = new Float64Array(LAND_K + 1);
    const landAdj = Array.from({ length: LAND_K + 1 }, () => new Set());
    {
        const G = gridSize, inIn = (x, y) => x >= IN0 && x <= IN1 && y >= IN0 && y <= IN1;
        if (IN0 >= 1) {
            let sd = ((level?.terrain?.seed || 7) * 2654435761) >>> 0;
            const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
            // Keime: auf der Mittellinie des Rings verteilt, dann auf die höchste bzw. tiefste Stelle der Umgebung gezogen
            const c = (G - 1) / 2, hs = INS / 2 + IN0 / 2, per = hs * 8, off0 = rnd();
            const heap = [];                                       // [Kosten, Kachel, Stück]
            const push = (k, i, id) => { heap.push([k, i, id]); let n = heap.length - 1; while (n > 0) { const m = (n - 1) >> 1; if (heap[m][0] <= heap[n][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } };
            for (let k = 0; k < LAND_R; k++) {
                const u = (((k + off0 + (rnd() - 0.5) * 0.55) / LAND_R) % 1 + 1) % 1 * per;
                let x, y;
                if (u < hs * 2) { x = c - hs + u; y = c - hs; } else if (u < hs * 4) { x = c + hs; y = c - hs + (u - hs * 2); }
                else if (u < hs * 6) { x = c + hs - (u - hs * 4); y = c + hs; } else { x = c - hs; y = c + hs - (u - hs * 6); }
                let bx = Math.round(x), by = Math.round(y), bh = null;
                const want = k % 2 ? 1 : -1, R = Math.round(IN0 * 0.3);
                for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
                    const qx = Math.round(x + dx), qy = Math.round(y + dy);
                    if (qx < 2 || qy < 2 || qx > G - 3 || qy > G - 3 || inIn(qx, qy)) continue;
                    const h = heightmap[qy * G + qx] * want;
                    if (bh === null || h > bh) { bh = h; bx = qx; by = qy; }
                }
                push(rnd() * IN0 * 0.9, by * G + bx, k + 1);
            }
            // Ausbreitung von den Keimen: Kosten doppelt genau, je Kachel beim Eintragen festgelegt, Warteschlange in
            // festen Zahlenfeldern. Die frühere Fassung (Kosten halb genau gespeichert, Einträge als kleine Felder) rechnete
            // in steilen Gebieten dieselben Kacheln immer wieder neu: Wallis 15 Mio. Schritte, Savoyen lief der Speicher
            // über – das Level blieb am Ladebildschirm hängen (Dez. 2026). Das Ergebnis ist Kachel für Kachel dasselbe.
            const seeds = heap;
            const lm2 = landMap;
            {
                const c2 = new Float64Array(G * G).fill(Infinity), cap = G * G * 4 + 64;
                const hk = new Float64Array(cap), hi = new Int32Array(cap), DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
                let hn = 0;
                const put = (k, i) => { let n = hn++; while (n > 0) { const m = (n - 1) >> 1; if (hk[m] <= k) break; hk[n] = hk[m]; hi[n] = hi[m]; n = m; } hk[n] = k; hi[n] = i; };
                for (const [k, i, id] of seeds) if (k < c2[i]) { c2[i] = k; lm2[i] = id; put(k, i); }
                while (hn) {
                    const kst = hk[0], i = hi[0]; hn--;
                    if (hn) { const k = hk[hn], v = hi[hn]; let n = 0; for (;;) { let m = n * 2 + 1; if (m >= hn) break; if (m + 1 < hn && hk[m + 1] < hk[m]) m++; if (k <= hk[m]) break; hk[n] = hk[m]; hi[n] = hi[m]; n = m; } hk[n] = k; hi[n] = v; }
                    if (kst > c2[i]) continue;
                    const x = i % G, y = (i / G) | 0, h = heightmap[i], id = lm2[i];
                    for (let d = 0; d < 4; d++) {
                        const nx = x + DX[d], ny = y + DY[d];
                        if (nx < 0 || ny < 0 || nx >= G || ny >= G || inIn(nx, ny)) continue;
                        const j = ny * G + nx, nk = kst + 1 + Math.abs(heightmap[j] - h) * 1.1;
                        if (nk < c2[j]) { c2[j] = nk; lm2[j] = id; put(nk, j); }
                    }
                }
            }
        }
        // Talstreifen: jede Kachel gehört zum nächsten Ort. Was von einem alten Stück übrig bleibt und zu klein ist, geht im Nachbarn auf.
        if (world.valley && IN0 >= 1) {
            const V = world.valley, left = new Float64Array(LAND_K + 1), near = (a) => { let b = 0, bd = 1e9; V.towns.forEach((t, k) => { const d = Math.abs(t.a + Math.sin(k * 5) * 6 - a); if (d < bd) { bd = d; b = k; } }); return LAND_V + b; };
            for (let k = 0; k <= LAND_K; k++) landWas.push(new Float64Array(LAND_K + 1));
            for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * G + x, [a, e] = V.toAE(x - half, y - half); if (e > 0.5 && landMap[i]) { const n = near(a + Math.sin(e * 0.09) * 5); landWas[n][landMap[i]]++; landMap[i] = n; } else left[landMap[i]]++; }
            for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * G + x, id = landMap[i]; if (id && id < LAND_V && left[id] < 2600) { landWas[near(V.toAE(x - half, y - half)[0])][id]++; landMap[i] = near(V.toAE(x - half, y - half)[0]); } }
            // der Streitberg ist ein eigenes Stück: von beiden Gebieten aus zu haben
            if (LAND_P) for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * G + x; if (landMap[i] && V.peakIn(...V.toAE(x - half, y - half))) landMap[i] = LAND_P; }
        }
        for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
            const i = y * G + x, id = landMap[i];
            landArea[id]++; landCx[id] += x; landCy[id] += y;
            if (x + 1 < G && landMap[i + 1] !== id) { landAdj[id].add(landMap[i + 1]); landAdj[landMap[i + 1]].add(id); }
            if (y + 1 < G && landMap[i + G] !== id) { landAdj[id].add(landMap[i + G]); landAdj[landMap[i + G]].add(id); }
        }
        for (let id = 0; id <= LAND_K; id++) if (landArea[id]) { landCx[id] /= landArea[id]; landCy[id] /= landArea[id]; }
    }
    const landOwned = new Uint8Array(LAND_K + 1);
    const landHis = new Uint8Array(LAND_K + 1);                       // Stücke, die sich der Rivale gesichert hat
    let landBought = 0, onLand = null, landStakes = null, landHi = null;
    const landIdx = (gx, gy) => landMap[Math.max(0, Math.min(gridSize - 1, Math.round(gy))) * gridSize + Math.max(0, Math.min(gridSize - 1, Math.round(gx)))];
    const landOK = (gx, gy) => replaying || !!landOwned[landIdx(gx, gy)];
    const LAND_WHY = 'außerhalb deines Gebiets – Land dazukaufen (Menü „Land")';
    const landAvg = () => { let a = 0, n = 0; for (let id = 1; id <= LAND_K; id++) if (landArea[id]) { a += landArea[id]; n++; } return n ? a / n : 1; };
    // Preis: je gekauftem Stück teurer, dazu nach Größe (ein großes Stück kostet mehr als ein kleines)
    // Der Streitberg hat einen festen Preis; mit jedem Besitzerwechsel wird er ein Viertel teurer
    const landPrice = (i) => i && i === LAND_P ? Math.round((level?.startingMoney || 2000000) * 0.8 * (1 + 0.25 * Math.min(8, rivalGame.state.pkN)) / 10000) * 10000 : Math.round(((level && level.startingMoney) || 2000000) * (0.5 + 0.22 * landBought)
        * Math.max(0.55, Math.min(1.9, (landArea[i] || landAvg()) / landAvg())) / 10000) * 10000;
    const landBuyable = (i) => { if (!(i >= 1 && i <= LAND_K) || landOwned[i] || landHis[i] && i !== LAND_P || !landArea[i]) return false; for (const j of landAdj[i]) if (landOwned[j]) return true; return false; };
    // Übersichtskarte fürs Menü: das Stück je Punkt eines groben Rasters
    const LAND_MAP_N = 72;
    const landMini = (() => { const out = new Array(LAND_MAP_N * LAND_MAP_N); for (let y = 0; y < LAND_MAP_N; y++) for (let x = 0; x < LAND_MAP_N; x++) out[y * LAND_MAP_N + x] = landIdx((x + 0.5) / LAND_MAP_N * (gridSize - 1), (y + 0.5) / LAND_MAP_N * (gridSize - 1)); return out; })();
    const landState = () => ({ v: 4, v0: LAND_V, names: Array.from(landOwned, (_, i) => (i && i === LAND_P ? world.valley.peak.name : i >= LAND_V && valTowns[i - LAND_V] ? valTowns[i - LAND_V].name : '')), peak: LAND_P, rent: Array.from(landOwned, (_, i) => (i >= LAND_V && i !== LAND_P ? townRent(i - LAND_V) : 0)), n: LAND_K + 1, mapN: LAND_MAP_N, map: landMini, owned: Array.from(landOwned), his: Array.from(landHis), buyable: Array.from(landOwned, (_, i) => landBuyable(i)),
        prices: Array.from(landOwned, (_, i) => landPrice(i)), sizes: Array.from(landArea, a => Math.round(a / landAvg() * 100)),
        all: landOwned.every((v, i) => v || landHis[i] || !landArea[i]) });
    /** Grenzpfähle: gelber Stab mit orangem Kopf entlang der Grenze zwischen eigenem und fremdem Grund (und am Kartenrand). */
    const rebuildLandStakes = () => {
        if (landStakes) { scene.remove(landStakes); landStakes.geometry.dispose(); landStakes = null; }
        const pts = [], G = gridSize;
        for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) {
            if ((x + y * 2) % 3) continue;                                   // rund alle drei Kacheln einer
            const i = y * G + x;
            if (!landOwned[landMap[i]]) continue;
            const edge = x === 1 || y === 1 || x === G - 2 || y === G - 2;
            if (!edge && landOwned[landMap[i + 1]] && landOwned[landMap[i - 1]] && landOwned[landMap[i + G]] && landOwned[landMap[i - G]]) continue;
            if (lcAt(x, y) !== 2) pts.push([x, y]);
        }
        if (!pts.length) return;
        if (!rebuildLandStakes.geo) {
            const col = (g2, hex) => { const c = new THREE.Color(hex), n = g2.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } g2.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g2; };
            const pole = col(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 5).translate(0, 0.5, 0), 0xf7c81e);
            const band = col(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 5).translate(0, 0.72, 0), 0x1d2430);
            const head = col(new THREE.SphereGeometry(0.085, 6, 5).translate(0, 1.04, 0), 0xff7a1a);
            rebuildLandStakes.geo = mergeGeometries([pole, band, head]).scale(2.2, 1.7, 2.2);
            rebuildLandStakes.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xb08a00, emissiveIntensity: 0.8 });
        }
        landStakes = new THREE.InstancedMesh(rebuildLandStakes.geo, rebuildLandStakes.mat, pts.length);
        const m4 = new THREE.Matrix4();
        pts.forEach(([gx, gy], k) => { m4.makeTranslation(gx * tile - half, yAtSmooth(gx, gy), gy * tile - half); landStakes.setMatrixAt(k, m4); });
        landStakes.instanceMatrix.needsUpdate = true; landStakes.frustumCulled = false;
        scene.add(landStakes);
    };
    /** Ein Grundstück im Gelände hervorheben (Umriss knapp über dem Boden) – oder mit -1 wieder ausblenden. */
    const showLand = (i) => {
        if (landHi) { scene.remove(landHi); landHi.geometry.dispose(); landHi = null; }
        if (!(i >= 0 && i <= LAND_K)) return;
        const v = [], G = gridSize, Y = (x, y) => yAtSmooth(Math.max(0, Math.min(G - 1, x)), Math.max(0, Math.min(G - 1, y))) + 0.7;
        const seg = (ax, ay, bx, by) => v.push(ax * tile - half, Y(ax, ay), ay * tile - half, bx * tile - half, Y(bx, by), by * tile - half);
        for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
            if (landMap[y * G + x] !== i) continue;
            if (x === G - 1 || landMap[y * G + x + 1] !== i) seg(x + 0.5, y - 0.5, x + 0.5, y + 0.5);
            if (x === 0 || landMap[y * G + x - 1] !== i) seg(x - 0.5, y - 0.5, x - 0.5, y + 0.5);
            if (y === G - 1 || landMap[(y + 1) * G + x] !== i) seg(x - 0.5, y + 0.5, x + 0.5, y + 0.5);
            if (y === 0 || landMap[(y - 1) * G + x] !== i) seg(x - 0.5, y - 0.5, x + 0.5, y - 0.5);
        }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        landHi = new THREE.LineSegments(g2, new THREE.LineBasicMaterial({ color: landOwned[i] ? 0x66ff88 : 0xffd23a, depthTest: false, transparent: true, opacity: 0.95, fog: false }));
        landHi.renderOrder = 20; landHi.frustumCulled = false; scene.add(landHi);
    };
    const landChanged = () => { rebuildLandStakes(); if (onLand) onLand(landState()); };
    const ownAllLand = () => { landOwned.fill(1); landChanged(); };
    const buyLand = (i, free = false) => {
        if (!landBuyable(i)) return false;
        const cost = landPrice(i);
        if (!free && money < cost) { if (onToast) onToast('Zu wenig Geld für dieses Grundstück'); return false; }
        if (!free) { money -= cost; if (onMoney) onMoney(money); }
        landOwned[i] = 1; if (i !== LAND_P) landBought++;
        logAction({ a: 'ld', i });
        if (i && i === LAND_P) { if (!replaying) rivalGame.peakIs(1, world.valley.peak.name); peakSync(); }
        else if (i >= LAND_V) { townOwners(); if (!replaying) rivalGame.tal.owned(i - LAND_V); }
        landChanged(); showLand(-1);
        if (!free) { emitStats(); if (onToast) onToast(`Grundstück gekauft · −${cost.toLocaleString('de-DE')} €`); }
        return true;
    };
    if ((level && level.isSandbox) || IN0 < 1) landOwned.fill(1);
    else landOwned[0] = 1;                                            // das Startgebiet
    rebuildLandStakes();

    const getSave = () => {
        const simOut = {};
        for (const k of SIM_KEYS) if (Number.isFinite(sim[k])) simOut[k] = +sim[k].toFixed(3);
        return {
            v: 1, st: START_EMPTY ? 1 : 0, land: 4, gen: world.gen || 1, level: level?.id || '', t: Date.now(),
            money: Math.round(money), played: Math.round(playSeconds),
            sim: simOut,
            rival: rivalGame.save(), nv: nearOld.slice(),
            // Lage der Orte und Einfahrten: sie weichen beim ersten Mal dem aus, was schon gebaut ist, und bleiben dann, wo sie sind
            ...(world.valley ? { vl: { towns: world.valley.towns.map(t => { const [x, z] = world.valley.toXZ(t.a, t.e); return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }; }), ...(world.valley.old ? {} : { f: 2 }), berg: world.valley.spurs.map(q => Math.round(q.a * 10) / 10), ein: valEntries.filter(q => !q.main).map(q => ({ a: q.a, d: q.d })) } } : {}),
            eco: { skiPass: eco.skiPass, ad: { id: eco.ad.id, daysLeft: eco.ad.daysLeft } },
            lots: parkingLots.filter(l => l.price != null).map(l => ({ x: +l.gx.toFixed(1), y: +l.gy.toFixed(1), p: l.price })),
            // Kurzfassung für die Anzeige im Menü: was der Spieler selbst gebaut hat
            sum: {
                lifts: Math.max(0, saveLog.filter(a => a.a === 'l').length - saveLog.filter(a => a.a === 'dl').length),
                buildings: Math.max(0, saveLog.filter(a => a.a === 'b').length - saveLog.filter(a => a.a === 'd').length),
                km: +piste.total.toFixed(1), revenue: Math.round(sim.revenue),
                gen: world.gen || 1            // Version der Landschaft – das Menü blendet unpassende Stände aus
            },
            log: saveLog.slice()
        };
    };
    /**
     * Spielstand laden: die gemerkten Aktionen der Reihe nach nachbauen, dann Kontostand
     * und Kennzahlen übernehmen. Was sich nicht mehr bauen lässt (etwa nach einer
     * Änderung am Spiel), wird übersprungen – der Rest bleibt erhalten.
     */
    const loadSave = (data) => {
        if (!data || data.v !== 1 || !Array.isArray(data.log)) return { ok: false, applied: 0, skipped: 0 };
        // Während des Nachbauens bleibt das HUD stumm (keine Meldungen, kein Werkzeugwechsel)
        const keep = { onMoney, onStats, onBuildDone, onToast, onSelect, onBuildHint, onPending,
                       ghostRot, liftKind, pisteWidth, pisteLit, pendingLift };
        onMoney = onStats = onBuildDone = onToast = onSelect = onBuildHint = onPending = null;
        replaying = true;
        // Stände aus der Zeit vor dem Landring zählen ihre Kacheln ab der alten Spielfeldkante: um den Ring verschieben.
        // (Weltkoordinaten – Lifte, Abriss – sind gleich geblieben.)
        // land: 3 = heutiger Ring; 2 = der frühere, schmalere Ring (64 Kacheln); ohne Angabe = vor dem Landring.
        const sh = data.land >= 3 ? 0 : data.land === 2 ? IN0 - 64 : IN0;
        const at = (x, z) => new THREE.Vector3(x, yAtSmooth((x + half) / tile, (z + half) / tile), z);
        let applied = 0, skipped = 0, back = 0, gone = 0;
        const shifted = (a) => {
            if (!sh) return a;
            if (a.a === 'b' || a.a === 'dp' || a.a === 'dq' || a.a === 't') return { ...a, x: +a.x + sh, y: +a.y + sh };
            if (a.a === 'p') return { ...a, pts: (a.pts || []).map(q => [+q[0] + sh, +q[1] + sh]) };
            if (a.a === 'r') return { ...a, x0: +a.x0 + sh, y0: +a.y0 + sh, x1: +a.x1 + sh, y1: +a.y1 + sh };
            return a;
        };
        for (const a0 of data.log.slice(0, 5000)) {
            const a = shifted(a0);
            money = 1e12;                                  // Nachbauen kostet nichts
            let ok = false;
            try {
                if (a.a === 'b') {
                    ghostRot = +a.r || 0;
                    ok = !!placeBuildingAt(a.t, { gx: +a.x, gy: +a.y });
                } else if (a.a === 'l') {
                    const A = at(+a.ax, +a.az), B = at(+a.bx, +a.bz);
                    if (LIFT_PARAMS[a.k] && A.distanceTo(B) > 6) {
                        liftKind = a.k;
                        pendingLift = { name: String(a.n || ''), color: a.c ?? null };
                        const gA = worldToGrid(A.x, A.z);
                        ok = !!constructLift({ pt: A, gx: gA.gx, gy: gA.gy }, B, liftCost(A, B));
                    }
                } else if (a.a === 'p') {
                    pisteWidth = a.w || 'medium'; pisteLit = !!a.lit;
                    ok = !!buildPistePath((a.pts || []).map(q => ({ gx: +q[0], gy: +q[1] })));
                } else if (a.a === 'r') {
                    addRoad(+a.x0, +a.y0, +a.x1, +a.y1, 3.6); ok = true;
                } else if (a.a === 't') {
                    ok = TERRA[a.k] ? terraform(a.k, +a.x, +a.y) : false;
                } else if (a.a === 'ls') {
                    if (LAND_P && a.i === LAND_P) { landOwned[LAND_P] = 0; ok = true; }
                } else if (a.a === 'ld') {
                    const li = +a.i;
                    let id = -1;
                    if (data.land >= 3) id = li;
                    else if (data.land === 2 && li >= 0 && li < 16) {
                        // Stand mit dem alten 4 × 4-Raster: das heutige Stück nehmen, in dem die Mitte des alten Felds liegt
                        const G0 = INS, B = [0, 64, 64 + G0 / 2, 64 + G0, G0 + 128], lx = li % 4, ly = Math.floor(li / 4);
                        id = landIdx((B[lx] + B[lx + 1]) / 2 + sh, (B[ly] + B[ly + 1]) / 2 + sh);
                    }
                    if (id >= 1 && id <= LAND_K && !landOwned[id]) { landOwned[id] = 1; landBought++; ok = true; }
                    else if (id >= 0 && id <= LAND_K && landOwned[id]) ok = true;
                } else if (a.a === 'ju') {
                    const jb = placedBuildings.find(b => b.type === 'skijump' && Math.hypot(b.rec.x - a.x, b.rec.z - a.z) < 1.5);
                    if (jb) ok = !!upgradeJump(jb, false);
                } else if (a.a === 'su') {
                    const cb = placedBuildings.find(b => COURSES[b.type] && Math.hypot(b.rec.x - a.x, b.rec.z - a.z) < 1.5);
                    if (cb) ok = !!upgradeStand(cb, false);
                } else if (a.a === 'ms') {
                    const lrt = guestRoutes.find(r => r.kind === 'lift' && r.rm && Math.hypot(r.rm.a.x - a.x, r.rm.a.z - a.z) < 1.5);
                    if (lrt) ok = !!buildMid(lrt, a.f, false);
                } else if (a.a === 'fl') {
                    const prt = guestRoutes.find(r => r.kind === 'piste' && r.parts && Math.hypot(r.path[0].gx - a.x, r.path[0].gy - a.y) < 1.5);
                    if (prt) ok = !!lightPiste(prt, false);
                } else if (a.a === 'dl') {
                    const lrt = guestRoutes.find(r => r.kind === 'lift' && r.rm && Math.hypot(r.rm.a.x - a.x, r.rm.a.z - a.z) < 1.5);
                    if (lrt) ok = !!removeLift(lrt, false);
                } else if (a.a === 'dq') {
                    const lrec = loipen.list().find(r => Math.hypot(r.mid[0].gx - a.x, r.mid[0].gy - a.y) < 1.5);
                    if (lrec) ok = !!removeLoipe(lrec, false);
                } else if (a.a === 'dp') {
                    const prt = guestRoutes.find(r => r.kind === 'piste' && r.parts && Math.hypot(r.path[0].gx - a.x, r.path[0].gy - a.y) < 1.5);
                    if (prt) ok = !!removePiste(prt, false);
                } else if (a.a === 'd') {
                    const i = placedBuildings.findIndex(b => b.type === a.t && Math.abs(b.rec.x - a.x) < 0.8 && Math.abs(b.rec.z - a.z) < 0.8);
                    if (i >= 0) ok = !!demolishIndex(i);
                }
            } catch (err) {
                console.warn('[Spielstand] Aktion übersprungen:', a, err);
            }
            if (ok) { applied++; saveLog.push(a); } else {
                skipped++;
                // Umzug eines Stands aus der Zeit vor dem Tal: was dort jetzt nicht mehr stehen kann, wird voll erstattet
                if (!(data.land >= 4)) { if (a.a === 'b') { back += BUILD_DEFS[a.t]?.cost || 0; gone++; } else if (a.a === 'l' && LIFT_PARAMS[a.k]) { liftKind = a.k; back += liftCost(at(+a.ax, +a.az), at(+a.bx, +a.bz)) || 0; gone++; } }
            }
        }
        // Bauzeiten überspringen: alles steht sofort fertig da
        for (const c of constructions) c.t = c.dur;
        updateConstructions(0);
        if (garagePos) garageReady = true;
        recomputeCarPath();
        // Zahlen übernehmen
        money = (Number.isFinite(data.money) ? data.money : ((level && level.startingMoney) || 2000000)) + back;
        playSeconds = Number.isFinite(data.played) ? data.played : 0;
        for (const k of SIM_KEYS) if (data.sim && Number.isFinite(data.sim[k])) sim[k] = data.sim[k];
        rivalGame.load(data.rival);
        if (data.eco) {
            eco.skiPass = Number.isFinite(data.eco.skiPass) ? data.eco.skiPass : null;
            const ad = data.eco.ad;
            eco.ad = (ad && AD_PACKAGES.some(pk => pk.id === ad.id) && ad.daysLeft > 0) ? { id: ad.id, daysLeft: +ad.daysLeft } : { id: null, daysLeft: 0 };
        }
        // Stand aus der Zeit vor dem Tal: wem ein Talstück vorher überwiegend gehörte, dem gehört es weiter
        if (!(data.land >= 4)) for (let k = LAND_V; k <= LAND_K; k++) if (k !== LAND_P) { const w = landWas[k]; if (!w) continue; let a = 0, b = 0; for (let i = 1; i < LAND_V; i++) { a += w[i]; if (landOwned[i]) b += w[i]; } if (a && b / a > 0.5 && !landOwned[k]) { landOwned[k] = 1; logAction({ a: 'ld', i: k, g: 1 }); } }
        for (const q of (Array.isArray(data.lots) ? data.lots : [])) {
            const lot = parkingLots.find(l => Math.abs(l.gx - (q.x + sh)) < 1 && Math.abs(l.gy - (q.y + sh)) < 1);
            if (lot && Number.isFinite(q.p)) lot.price = q.p;
        }
        replaying = false;
        landChanged();
        ({ onMoney, onStats, onBuildDone, onToast, onSelect, onBuildHint, onPending, ghostRot, liftKind, pisteWidth, pisteLit, pendingLift } = keep);
        deselect();
        if (onMoney) onMoney(money);
        emitStats();
        if (gone && onToast) onToast(`Im Tal liegt jetzt eine Straße: ${gone === 1 ? 'ein Bau musste' : gone + ' Bauten mussten'} weichen, der volle Preis ist zurück auf dem Konto.`);
        return { ok: true, applied, skipped };
    };

    return {
        // ----- Spielstand -----
        getSave(){ return getSave(); },
        loadSave(data){ return loadSave(data); },
        prepareValley,
        /** Talkarte: Straßen, Karte, seine Standorte (fest) – Orte und Zahlen kommen über `rival`. */
        getValley: () => (rivNet ? { half, home: INS / 2 * tile, west: world.valley.west, far: world.valley.FAR, river: rivNet.userData.river ??= (() => { const V = world.valley, l = []; for (let a = -V.END[0]; a <= V.END[1]; a += 12) if (V.open(a)) l.push(V.toXZ(a, V.riverE(a)).map(Math.round)); return { l, w: V.fjord ? 24 : 5, lakes: V.lakes.map(q => [...V.toXZ(q.a, q.e).map(Math.round), q.ra, q.re]) }; })(), peak: peakMark ? [Math.round(peakMark.position.x), Math.round(peakMark.position.z)] : null, roads: rivNet.userData.lines(), gates: valEntries.map(q => [q.p, q.g ? [Math.round(q.g[0] * tile - half), Math.round(q.g[1] * tile - half)] : null]), hubs: rivHubs.map(h => [Math.round(h.at.x), Math.round(h.at.z)]) } : null),
        setOnSaveChange(cb){ onSaveChange = cb; },
        // ----- Selbst fahren -----
        pickSki(on){ pickSki(on); },
        stopSki(){ stopSki(); },
        skiInput(part){ skiRun.setInput(part); },
        skiAddScore(n){ skiRun.addScore(n); },
        skiTakeLift(){ return skiRun.takeLift(); },
        skiToggleHut(){ return skiRun.toggleHut(); },
        skiSound(on){ skiRun.setSound(on); },
        skiCam(){ return skiRun.nextCam(); },
        skiCatCtl(what){ return skiRun.catCtl(what); },
        skiToggleShoot(){ return skiRun.toggleShoot(); },
        skiFire(){ return skiRun.fire(); },
        skiGlide(){ return skiRun.launchGlider() || skiRun.startJump() || skiRun.startRace(); },
        skiRace(){ return skiRun.startRace(); },
        skiBia(){ return skiRun.startBia(); },
        skiRaceEnd(){ return skiRun.endRace(); },
        skiCat(){ return skiRun.toggleCat(); },
        setOnSki(cb){ onSki = cb; },
        dispose(){ cancelAnimationFrame(raf); disposePuffs(); showSound.dispose(); skiRun.dispose(); orbit.dispose(); window.removeEventListener('resize',onResize); window.visualViewport?.removeEventListener('resize',onResize); canvas.removeEventListener('pointermove',onHover); canvas.removeEventListener('pointerdown',onDown); canvas.removeEventListener('pointerup',onUp); canvas.removeEventListener('pointerup',onDemolish); canvas.removeEventListener('pointerup',onPick); canvas.removeEventListener('pointerup',onTouchEnd); canvas.removeEventListener('pointercancel',onTouchEnd); canvas.removeEventListener('dblclick',onDblClick); renderer.dispose(); scene.traverse(o=>{o.geometry?.dispose?.(); if(o.material&&!Array.isArray(o.material))o.material.dispose?.();}); },
        // ----- Bedienung per Finger: vorgemerkte Aktion bestätigen oder verwerfen -----
        setOnPending(cb){ onPending = cb; },
        confirmPending(){ confirmPending(); },
        cancelPending(){ cancelPending(); },
        undoPistePoint(){ undoPistePoint(); },
        rotateBuild(){ rotateBuild(); },
        setBuild(type){ deselect(); currentBuild = type; demolishMode = false; endLift(); endPiste(); endRoad(); showParcelGrid(!!type); if (!type) { hideSnowRange(); hideDirArrow(); } if (type) makeGhost(type); else if (ghost) { scene.remove(ghost); ghost = null; } },
        deselect(){ deselect(); },
        /** Gelände-Werkzeug wählen: 'flat' | 'up' | 'down' oder null. */
        setTerra(kind){ terraMode = (TERRA[kind] || kind === 'flood' || kind === 'mid' || kind === 'stand') ? kind : null; setTerraMark(null); if (terraMode) { deselect(); currentBuild = null; demolishMode = false; endLift(); endPiste(); endRoad(); if (ghost) { scene.remove(ghost); ghost = null; } } else if (pending && pending.kind === 'terra') setPending(null); },
        setDemolish(on){ deselect(); demolishMode = on; currentBuild = null; endLift(); endPiste(); endRoad(); if (ghost) { scene.remove(ghost); ghost = null; } },
        setLift(on, kind, cfg){
            deselect(); endLift(); endPiste(); endRoad();
            liftMode = !!on; if (kind) liftKind = kind;
            // Vom Baudialog: Anlagenname und Kabinenlackierung
            pendingLift = cfg ? { name: cfg.name || '', color: cfg.color ?? null } : null;
            currentBuild = null; demolishMode = false;
            if (ghost) { scene.remove(ghost); ghost = null; }
        },
        /** Vorschlag für den nächsten Anlagennamen (fortlaufend nummeriert). */
        suggestLiftName(kind){ return nextLiftName(kind); },
        /** Größte Länge einer Liftart in Metern (0 = unbegrenzt). */
        liftMaxMeters(kind){ const m = (LIFT_PARAMS[kind] || {}).max; return m ? liftMeters(m) : 0; },
        setPiste(on, lit, width){ deselect(); endLift(); endPiste(); endRoad(); pisteMode = !!on; pisteLit = !!lit; if (width) pisteWidth = width; currentBuild = null; demolishMode = false; if (ghost) { scene.remove(ghost); ghost = null; } },
        setRoad(on){ deselect(); endLift(); endPiste(); endRoad(); roadMode = !!on; showParcelGrid(!!on); currentBuild = null; demolishMode = false; if (ghost) { scene.remove(ghost); ghost = null; } },
        getMoney(){ return money; },
        getStats(){ return getStats(); },
        /** Nur für Tests: Blick auf innere Zustände (kein Spiel-API). */
        __say(list){ for (const m of list) if (onRadio) onRadio(m); },
        __dbg(){ return { placedBuildings, selectables, clickableGuests, guestPool, rescues, sledFleet, heliFleet, injured, startFall, built, sim, half, tile, worldToGrid, worldPosSmooth, walkers: _dbgWalkers, guestRoutes, pisteRunAt, yAtSmooth, buildPistePath, setPisteWidth: (w) => { pisteWidth = w; }, placeBuildingAt, demolishIndex, setMoney: (m) => { money = m; }, terrain, heightmap, gridSize }; },
        setOnMoney(cb){ onMoney = cb; },
        setOnStats(cb){ onStats = cb; },
        setOnBuildDone(cb){ onBuildDone = cb; },
        setOnBuildHint(cb){ onBuildHint = cb; },
        setOnToast(cb){ onToast = cb; },
        setOnRadio(cb){ onRadio = cb; },
        setOnCine(cb){ onCine = cb; },
        playCine(kind){ return playCine(kind); },
        stopCine(){ endCine(); },
        cineMarks: () => cineMarks(),
        /** Feuerwerk über dem Ort, sobald es das nächste Mal dunkel ist. */
        celebrate(){ show.party = true; },
        setOnEvent(cb){ onEvent = cb; },
        setOnComp(cb){ onComp = cb; compShown = ''; },
        // ----- Der Rivale: Anzeige, Antwort auf seinen Zug, Herausforderung, Duell -----
        setOnRival(cb){ onRival = cb; rivShown = ''; },
        rivalAnswer(i) { const r = rivalGame.answer(i); if (r && r.duel && !startDuel(r.duel.stake)) { rivalGame.duelOff(); if (onToast) onToast('Am Start ist kein Platz für zwei – das Duell fällt aus.'); } return r; },
        rivalDuel(again) { const c = rivalGame.challenge(!!again); if (!c) return false; return startDuel(c.stake); },
        /** Maßnahme für einen Ort: 'bus' | 'card' | 'fest'; 'look' = Kamera dorthin. */
        townAct(i, k) {
            if (k === 'gipfel') return buyLand(LAND_P);
            if (k === 'gipfelLook') return !!peakMark && this.focusAt(peakMark.position.x, peakMark.position.z);
            const t = rivalGame.tal.towns[i]; if (!t) return false;
            if (k === 'look') return this.focusAt(t.x, t.z);
            if (k === 'grund') return buyLand(LAND_V + i);
            const q = rivalGame.townAct(i, k); if (q.why && onToast) onToast(q.why);
            if (q.fest) nightShow.fireworks(t.x, t.z, 9, 0.9);
            if (q.ok && rivTowns) rivTowns.userData.sync(rivalGame.tal.view());
            return q.ok;
        },
        rivalDuelEnd(){ return skiRun.endDuel(); },
        rivalLevelWon(){ return rivalGame.levelWon(); },
        // Bildqualität: fix = -1 regelt sich selbst, sonst feste Stufe 0…Q_MAX.
        /** Stimmung für die Musik: Tageslicht 0…1 und Schneefall 0…1. */
        getMood(){ return { day: dayNow, fall: weather.snowfall }; },
        setOnQuality(cb){ onQuality = cb; if (cb) cb({ tier: qTier, fix: qFix, max: Q_MAX }); },
        setQualityFix(n){
            qFix = (n >= 0 && n <= Q_MAX) ? (n | 0) : -1;
            try { if (qFix < 0) localStorage.removeItem('mt.qualityFix'); else localStorage.setItem('mt.qualityFix', String(qFix)); } catch { /* privater Modus */ }
            if (qFix >= 0) qTier = qFix;
            else { qGood = 0; qNeed = 4; qCap = Q_MAX; qFails.fill(0); }
            qWarm = 3; applyQuality();
        },
        setOnSelect(cb){ onSelect = cb; },
        /**
         * Kamera zum Problem führen. `kind` ist 'stranded' oder 'injured'.
         * Bei Gestrandeten wird die GRÖSSTE Ansammlung angeflogen, bei
         * Verletzten der erste Wartende — so sieht der Spieler sofort, wo es hakt.
         */
        /** Kamera zu einem Weltpunkt führen (Funkspruch angeklickt). Beim Selbstfahren bleibt die Kamera bei der Figur. */
        /** Grundstücke: Stand abfragen, kaufen, im Gelände zeigen (Kamera fliegt hin). */
        /**
         * Pistenplan fürs HUD: grobes Raster (Höhe, Bodenart, eigener Grund) und alles Gebaute als Linien und Punkte.
         * Orte sind 0…1 über das Spielfeld (x nach rechts, y nach unten); `half`/`span` rechnen zurück in Weltpunkte.
         */
        getMap() {
            const N = 240, G = gridSize - 1;
            const h = new Float32Array(N * N), lc = new Uint8Array(N * N), own = new Uint8Array(N * N), par = new Uint8Array(N * N);
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const i = Math.round(y / (N - 1) * G) * gridSize + Math.round(x / (N - 1) * G);
                h[y * N + x] = heightmap[i] * hScale; lc[y * N + x] = world.landcover[i]; own[y * N + x] = landOwned[landMap[i]] ? 1 : 0; par[y * N + x] = landMap[i];
            }
            const n = (p) => [p.gx / G, p.gy / G];
            const thin = (pts, k) => { const out = []; for (let i = 0; i < pts.length; i += k) out.push(n(pts[i])); out.push(n(pts[pts.length - 1])); return out; };
            return {
                N, h, lc, own, par, land: landState(), cell: G / (N - 1) * tile, half, span: G * tile,
                lifts: guestRoutes.filter(r => r.kind === 'lift').map(r => ({ a: n(r.bottom), b: n(r.top), name: r.name || '', k: r.liftKind, broken: !!r.broken })),
                pistes: guestRoutes.filter(r => r.kind === 'piste' && !r.rodel && r.path && r.path.length > 1).map(r => ({ pts: thin(r.path, 2), diff: r.diff || pisteDifficulty(r.path) })),
                loipen: loipen.list().map(r => thin(r.mid, 3)),
                rodel: guestRoutes.filter(r => r.rodel && r.path).map(r => thin(r.path, 2)),
                roads: [...roadLines.filter(l => l.samples && l.samples.length > 1).map(l => thin(l.samples, 3)), ...(rivNet ? rivNet.userData.lines().map(l => l.map(p => [(p[0] + half) / tile / G, (p[1] + half) / tile / G])) : [])],
                villages: villages.map(v => ({ p: n(v), name: v.name, main: !!v.main })),
                towns: valTowns.map((t, i) => ({ p: [(t.x + half) / tile / G, (t.z + half) / tile / G], name: t.name, kind: t.kind, label: t.label, side: rivalGame.state.met ? rivalGame.tal.towns[i]?.side || 0 : 0 })),
                rival: rivHubs.map(h => { const w = (p) => [(p.x + half) / tile / G, (p.z + half) / tile / G], P = h.site.userData.plan, k = h.site.userData.info(); return { at: w(h.at), lifts: P.lifts.slice(0, k.lifts).map(l => ({ a: w(l.a), b: w(l.b) })), pistes: h.site.userData.open().map(p => p.filter((_, i) => i % 2 === 0).map(w)) }; }),
                valley: rivTowns ? rivTowns.userData.towns.length : 0, peak: world.valley?.peak ? world.valley.peak.name : '',
                entries: valEntries.filter(q => q.g).map(q => n({ gx: q.g[0], gy: q.g[1] })),
                peaks: mapPeaks.map(p => ({ p: n(p), name: p.name, alt: p.alt })),
                houses: placedBuildings.filter(b => b.type !== 'lift' && b.type !== 'village' && b.rec).map(b => n(worldToTile(b.rec.x, b.rec.z)))
            };
        },
        getLand: () => landState(),
        setOnLand(cb) { onLand = cb; if (cb) cb(landState()); },
        buyLand: (i) => buyLand(i),
        showLand(i) {
            showLand(i);
            if (i >= 0 && !(skiRun && skiRun.active())) {
                const cx = landCx[i] * tile - half, cz = landCy[i] * tile - half;
                orbit.flyTo(new THREE.Vector3(cx, surfaceAt(cx, cz), cz), worldSpan * 0.22);
            }
        },
        focusAt(x, z) {
            if (skiRun && skiRun.active()) return false;
            orbit.flyTo(new THREE.Vector3(x, surfaceAt(x, z), z), worldSpan * 0.11);
            return true;
        },
        focusProblem(kind) {
            // Parkplätze voll: Kamera zum vollsten Parkplatz, damit man sieht,
            // wo Platz fehlt — und ihn gleich im Infofeld hat.
            if (kind === 'hotel') {
                let full = null, fr = -1;
                for (const b of placedBuildings) {
                    const cap = bedsOf(b.type); if (!cap) continue;
                    const r = (b.occ || 0) / cap;
                    if (r > fr) { fr = r; full = b; }
                }
                if (!full) return false;
                orbit.flyTo(full.mesh.position, worldSpan * 0.13);
                const sel = selectables.find(sx => Math.abs(sx.x - full.rec.x) < 0.5 && Math.abs(sx.z - full.rec.z) < 0.5);
                if (sel) { selectedSel = sel; if (onSelect) onSelect(infoFor(selectedSel)); }
                return true;
            }
            if (kind === 'parking') {
                let full = null, fr = -1;
                for (const l of parkingLots) {
                    if (!l.spots?.length) continue;
                    const r = (l.taken ? l.taken.size : 0) / l.spots.length;
                    if (r > fr) { fr = r; full = l; }
                }
                if (!full) return false;
                const wp = worldPosSmooth(full.gx, full.gy);
                orbit.flyTo(wp, worldSpan * 0.13);
                const sel = selectables.find(sx => sx.lot === full);
                if (sel) { selectedSel = sel; if (onSelect) onSelect(infoFor(selectedSel)); }
                return true;
            }
            const pool = guestPool.filter(g => kind === 'injured'
                ? g.state === 'down'
                : kind === 'grumpy'
                ? !!g.gripe
                : (g.state === 'idle' && (g.stranded || 0) > 2));
            if (!pool.length) return false;
            let best = pool[0];
            if (kind !== 'injured') {
                // Gast mit den meisten Nachbarn = Mittelpunkt der größten Gruppe
                let bestN = -1;
                for (const g of pool) {
                    let n = 0;
                    for (const o of pool) {
                        if (o === g) continue;
                        if (g.mesh.position.distanceTo(o.mesh.position) < 14) n++;
                    }
                    if (n > bestN) { bestN = n; best = g; }
                }
            }
            orbit.flyTo(best.mesh.position, worldSpan * 0.13);
            // Den betroffenen Gast gleich im Infofeld zeigen
            selectedSel = { type: 'guest', guest: best, x: best.mesh.position.x, z: best.mesh.position.z, r: 1 };
            if (onSelect) onSelect(infoFor(selectedSel));
            return true;
        },
        // Preis des ausgewählten Objekts anpassen (Kasse = Skipass global, Parkplatz/Parkhaus = Parkschein)
        /**
         * Werbekampagne an der Kasse buchen. Kostet einmalig und läuft
         * AD_DAYS Spieltage (= zwei Monate). Eine laufende Kampagne wird
         * ersetzt, die Restlaufzeit verfällt dabei.
         */
        bookAdPackage(id){
            const pk = AD_PACKAGES.find(a => a.id === id);
            if (!pk) return false;
            if (money < pk.cost) return false;
            money -= pk.cost;
            eco.ad = { id: pk.id, daysLeft: AD_DAYS };
            if (onSaveChange) onSaveChange();
            if (onMoney) onMoney(money);
            emitStats();
            if (onSelect && selectedSel) onSelect(infoFor(selectedSel));
            return true;
        },
        cancelAdPackage(){
            eco.ad = { id: null, daysLeft: 0 };
            if (onSaveChange) onSaveChange();
            emitStats();
            if (onSelect && selectedSel) onSelect(infoFor(selectedSel));
        },
        setSelectedPrice(v){
            if (!selectedSel) return;
            const p = Math.max(1, Math.round(v));
            if (isTicket(selectedSel.type)) eco.skiPass = p;
            else if (selectedSel.lot) selectedSel.lot.price = p;
            if (onSaveChange) onSaveChange();
            if (onSelect) onSelect(infoFor(selectedSel));
        },
        buildDefs: BUILD_DEFS
    };
}
