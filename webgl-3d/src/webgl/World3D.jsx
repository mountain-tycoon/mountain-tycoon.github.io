import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildLevelWorld } from '../engine/utils';
import { createScene3D } from './Scene3D.js';
import { evaluateObjective, objectiveLabel, formatObjectiveValue, markLevelCompleted, loadProgress, CAMPAIGN_LEVELS, MASSIFS } from '../constants/campaign';
import { rewardsAt } from './SkiOutfits.js';
import { music } from './Music.js';
import { GameIsland } from '../components/NowPlaying.jsx';
import MapPanel from '../components/MapPanel.jsx';
import { canSave, createAutosave } from '../savegames';

// ===== BILDSCHIRM UND EINGABEART =====
// Steuert das kompakte Layout fürs Handy: Werkzeuge unten statt links, Bedienfelder
// als Karten von unten, alles dauerhaft sichtbar (ohne Maus gibt es kein „Drüberfahren").
const readViewport = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const coarse = !!window.matchMedia?.('(hover: none), (pointer: coarse)').matches
        || ((navigator.maxTouchPoints || 0) > 0 && Math.min(w, h) < 520);
    return { w, h, coarse, compact: w < 760 || h < 520, portrait: h >= w };
};
const useViewport = () => {
    const [vp, setVp] = useState(readViewport);
    useEffect(() => {
        const update = () => setVp(readViewport());
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        return () => { window.removeEventListener('resize', update); window.removeEventListener('orientationchange', update); };
    }, []);
    return vp;
};
/** Bedienfelder dauerhaft voll sichtbar? (Finger-Geräte und kleine Bildschirme) */
const hudAlwaysOn = () => { const v = readViewport(); return v.coarse || v.compact; };
// Abstand zu Notch und Home-Balken (wirkt mit viewport-fit=cover)
const SAFE_T = 'env(safe-area-inset-top, 0px)', SAFE_B = 'env(safe-area-inset-bottom, 0px)';
const SAFE_L = 'env(safe-area-inset-left, 0px)', SAFE_R = 'env(safe-area-inset-right, 0px)';
const BAR_H = 62;      // Höhe der unteren Werkzeugleiste im kompakten Layout

// ===== GLAS-OPTIK =====
// Halbtransparente Milchglasfläche mit weichem Rand und Innenlicht — wird
// von allen HUD-Elementen geteilt, damit die Oberfläche einheitlich wirkt.
const glass = {
    background: 'rgba(16,20,27,0.55)',
    border: '1px solid rgba(255,255,255,0.14)',
    backdropFilter: 'blur(18px) saturate(1.25)',
    WebkitBackdropFilter: 'blur(18px) saturate(1.25)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.10)'
};


// Bau-Kategorien mit ihren Werkzeugen.
// `group` fasst Größenvarianten zusammen (Untermenü statt endloser Liste),
// `variant` ist das kurze Label innerhalb der Gruppe.
// ===== FREISCHALTUNG JE LEVEL =====
// In den ersten Leveln gibt es noch nicht alles: Stufe = Index des Kampagnen-Levels, ab dem ein Werkzeug
// wählbar ist. Was hier nicht steht, gibt es von Anfang an. Die Sandbox (kein Index) hat immer alles.
const UNLOCK = {
    // ab dem 2. Level
    chair6: 1, chair8: 3, lift4: 1, lift: 1, piste_xw: 1, piste_lit: 1, bergrest: 1, apres: 1, hotel: 1, chalet_l: 1,
    garage2: 1, garage5_1: 1, medical: 1, snowcannon: 1, ticket_l: 1, sauna: 1, funpark_s: 1, kicker: 1, loipe: 1, rodel: 1, biathlon: 1, paraglide: 1, skijump: 3,
    // ab dem 3. Level
    lift8: 2, tram: 2, panorama: 2, partyzelt: 2, hotel_mid: 2, parkgarage: 2, garage4: 2, garage5_2: 2,
    garage6_1: 2, cannon_l: 2, reservoir_l: 2, eisbahn: 2, funpark: 2, halfpipe: 2, racecourse: 2, race_sl: 2, race_gs: 3, race_dh: 5, stand: 2,
    // ab dem 4. Level
    liftmega: 3, lifttramxl: 3, sterne: 3, disco: 3, skybar: 2, hotel_resort: 3, hotel_lux: 3, hotel_mega: 5, chalet_lux: 3,
    garage5_4: 3, garage6_2: 3, garage6_4: 3, hospital: 3, therme: 3, funpark_l: 3,
    // ab dem 6. Level
    heliport: 5, airport: 5, midstation: 2, skibridge: 1, skitunnel: 2, avaguard: 2, skywalk: 3, heliski: 6, liftrack: 2, liftrack2: 5, train: 1, terra_flat: 2, terra_up: 2, terra_down: 2
};
/** Index des Levels, ab dem das Werkzeug frei ist – oder -1, wenn es hier schon gewählt werden darf. */
const lockedUntil = (item, level) => {
    const need = UNLOCK[item.key] || 0, have = Number.isInteger(level?.index) ? level.index : 99;
    return have < need ? need : -1;
};

const CATEGORIES = [
    {
        key: 'lifte', label: 'Lifte', icon: '🚡',
        items: [
            { key: 'carpet', tool: 'lift', kind: 'carpet',  icon: '🟨', name: 'Magic Carpet', cost: 'ab €700' },
            { key: 'platter',tool: 'lift', kind: 'platter', icon: '🍽️', name: 'Tellerlift',   cost: 'ab €1.5k' },
            { key: 'tbar',  tool: 'lift', kind: 'tbar',    icon: '🎣', name: 'Schlepplift', cost: 'ab €4k' },
            { key: 'chair2',tool: 'lift', kind: 'chair2',  icon: '💺', name: 'Sessellift', group: 'Sessellift', variant: '2er', cost: 'ab €7.7k' },
            { key: 'chair', tool: 'lift', kind: 'chair',   icon: '🪑', name: 'Sessellift', group: 'Sessellift', variant: '4er', cost: 'ab €8k' },
            { key: 'chair6',tool: 'lift', kind: 'chair6',  icon: '🛋️', name: 'Sessellift', group: 'Sessellift', variant: '6er Haube', cost: 'ab €25k' },
            { key: 'chair8',tool: 'lift', kind: 'chair8',  icon: '🛋️', name: 'Sessellift', group: 'Sessellift', variant: '8er Haube', cost: 'ab €38k' },
            { key: 'midstation', tool: 'terra', kind: 'mid', icon: '🚏', name: 'Mittelstation', cost: 120000 },
            // Umlaufbahnen, aufsteigend nach Größe und Kapazität
            { key: 'lift4', tool: 'lift', kind: 'gondola4', icon: '🚡', name: 'Gondelbahn', group: 'Kabinenbahn', variant: '4er', cost: 'ab €19k' },
            { key: 'lift',  tool: 'lift', kind: 'gondola', icon: '🚡', name: 'Gondelbahn', group: 'Kabinenbahn', variant: '6er', cost: 'ab €15k' },
            { key: 'lift8',  tool: 'lift', kind: 'gondola8', icon: '🚠', name: 'Kabinenbahn', group: 'Kabinenbahn', variant: '8er', cost: 'ab €34k' },
            { key: 'liftmega', tool: 'lift', kind: 'mega', icon: '🚡', name: 'Einseilumlaufbahn', group: 'Kabinenbahn', variant: '10er XL', cost: 'ab €96k' },
            // Pendelbahnen zuletzt, ebenfalls klein -> groß
            { key: 'tram',  tool: 'lift', kind: 'tram',    icon: '🚠', name: 'Pendelbahn', group: 'Pendelbahn', variant: '12er', cost: 'ab €40k' },
            { key: 'lifttramxl', tool: 'lift', kind: 'tramxl', icon: '🚟', name: 'Pendelbahn', group: 'Pendelbahn', variant: '20er Jumbo', cost: 'ab €128k' },
            // Zahnradbahn: fährt auf Schienen den Berg hinauf, mit Tunneln und Viadukten – teuer, aber sie kommt überall durch
            { key: 'liftrack', tool: 'lift', kind: 'rack', icon: '🚞', name: 'Zahnradbahn', group: 'Zahnradbahn', variant: 'klassisch', cost: 'ab €420k' },
            { key: 'liftrack2', tool: 'lift', kind: 'rack2', icon: '🚄', name: 'Zahnradbahn', group: 'Zahnradbahn', variant: 'Express', cost: 'ab €780k' }
        ]
    },
    {
        key: 'pisten', label: 'Pisten', icon: '🎿',
        items: [
            { key: 'piste_n', tool: 'piste', lit: false, width: 'narrow', icon: '🎿', name: 'Piste', group: 'Piste', variant: 'schmal', cost: 'ab €1.5k' },
            { key: 'piste',   tool: 'piste', lit: false, width: 'medium', icon: '🎿', name: 'Piste', group: 'Piste', variant: 'mittel', cost: 'ab €2k' },
            { key: 'piste_w', tool: 'piste', lit: false, width: 'wide',   icon: '🎿', name: 'Piste', group: 'Piste', variant: 'breit',  cost: 'ab €3k' },
            { key: 'piste_xw', tool: 'piste', lit: false, width: 'xwide', icon: '🎿', name: 'Piste', group: 'Piste', variant: 'extrabreit', cost: 'ab €4k' },
            { key: 'piste_lit', tool: 'terra', kind: 'flood', icon: '💡', name: 'Flutlicht', cost: '€900 je Mast' },
            { key: 'loipe', tool: 'piste', lit: false, width: 'loipe', icon: '⛷️', name: 'Langlaufloipe', cost: 'ab €1k' },
            { key: 'rodel', tool: 'piste', lit: false, width: 'rodel', icon: '🛷', name: 'Rodelbahn', cost: 'ab €1.5k' }
        ]
    },
    {
        key: 'gastro', label: 'Gastro', icon: '🍽️',
        items: [
            { key: 'imbiss',     tool: 'build', icon: '🌭', name: 'Imbiss',     cost: 26000 },
            { key: 'huette',     tool: 'build', icon: '🛖', name: 'Berghütte',  cost: 39000 },
            { key: 'restaurant', tool: 'build', icon: '🍽️', name: 'Restaurant', group: 'Restaurant', variant: 'normal',   cost: 60000 },
            { key: 'bergrest',   tool: 'build', icon: '🍲', name: 'Restaurant', group: 'Restaurant', variant: 'Berg',     cost: 130000 },
            { key: 'panorama',   tool: 'build', icon: '🌄', name: 'Restaurant', group: 'Restaurant', variant: 'Panorama', cost: 260000 },
            { key: 'sterne',     tool: 'build', icon: '⭐', name: 'Restaurant', group: 'Restaurant', variant: 'Sterne',   cost: 520000 },
            { key: 'apres',      tool: 'build', icon: '🍻', name: 'Après-Ski-Bar', cost: 65000 },
            { key: 'partyzelt',  tool: 'build', icon: '⛺', name: 'Partyzelt',  cost: 16200 },
            { key: 'disco',      tool: 'build', icon: '🪩', name: 'Diskothek',  cost: 325000 },
            { key: 'skybar',     tool: 'build', icon: '🍸', name: 'Skybar',     cost: 420000 }
        ]
    },
    {
        key: 'schlafen', label: 'Übernachten', short: 'Betten', icon: '🏨',
        items: [
            // Sechs Stufen, nach Bettenzahl sortiert (25 -> 250)
            { key: 'hotel_pension',tool: 'build', icon: '🏠', name: 'Hotel', group: 'Hotel', variant: 'Pension · 25 B', cost: 42000 },
            { key: 'hotel_budget', tool: 'build', icon: '🏨', name: 'Hotel', group: 'Hotel', variant: 'Budget · 60 B',  cost: 97500 },
            { key: 'hotel',        tool: 'build', icon: '🏨', name: 'Hotel', group: 'Hotel', variant: 'Alpen · 90 B',   cost: 180000 },
            { key: 'hotel_mid',    tool: 'build', icon: '🏨', name: 'Hotel', group: 'Hotel', variant: '4 Sterne · 130 B', cost: 227500 },
            { key: 'hotel_resort', tool: 'build', icon: '🏨', name: 'Hotel', group: 'Hotel', variant: 'Resort · 180 B',  cost: 380000 },
            { key: 'hotel_lux',    tool: 'build', icon: '🏩', name: 'Hotel', group: 'Hotel', variant: 'Grand · 250 B',   cost: 520000 },
            { key: 'hotel_mega',   tool: 'build', icon: '🏙️', name: 'Hotel', group: 'Hotel', variant: 'Riesenhotel · 600 B', cost: 1900000 },
            { key: 'chalet_s',     tool: 'build', icon: '🏡', name: 'Chalet', group: 'Chalet', variant: 'klein', cost: 130000 },
            { key: 'chalet_l',     tool: 'build', icon: '🏡', name: 'Chalet', group: 'Chalet', variant: 'groß',  cost: 325000 },
            { key: 'chalet_lux',   tool: 'build', icon: '🏰', name: 'Chalet', group: 'Chalet', variant: 'Luxus', cost: 975000 }
        ]
    },
    {
        key: 'wellness', label: 'Wellness', short: 'Spa', icon: '🧖',
        items: [
            { key: 'sauna',   tool: 'build', icon: '🧖', name: 'Sauna-Anlage', cost: 195000 },
            { key: 'eisbahn', tool: 'build', icon: '⛸️', name: 'Eislaufbahn',  cost: 975000 },
            { key: 'therme',  tool: 'build', icon: '♨️', name: 'Große Therme', cost: 2600000 }
        ]
    },
    {
        key: 'infra', label: 'Infrastruktur', short: 'Infra', icon: '🎫',
        items: [
            { key: 'road',       tool: 'road',  icon: '🛣️', name: 'Straße',      cost: 'ab €400' },
            { key: 'terra_flat', tool: 'terra', kind: 'flat', icon: '⛏️', name: 'Gelände einebnen', cost: 220000 },
            { key: 'terra_up',   tool: 'terra', kind: 'up',   icon: '⛰️', name: 'Gelände anheben',  cost: 160000 },
            { key: 'terra_down', tool: 'terra', kind: 'down', icon: '🕳️', name: 'Gelände absenken', cost: 160000 },
            { key: 'airport',    tool: 'build', icon: '✈️', name: 'Flugplatz', cost: 4800000 },
            { key: 'train',      tool: 'piste', lit: false, width: 'rail', icon: '🚆', name: 'Talbahn (verbindet Orte)', cost: 'ab €300k' },
            { key: 'ticket',     tool: 'build', icon: '🎫', name: 'Kleine Kasse', cost: 29200 },
            { key: 'ticket_l',   tool: 'build', icon: '🎫', name: 'Große Kasse',  cost: 86000 },
            { key: 'parking',    tool: 'build', icon: '🅿️', name: 'Parken', group: 'Parken', variant: 'Platz',    cost: 12000 },
            { key: 'parkgarage', tool: 'build', icon: '🏢', name: 'Parken', group: 'Parken', variant: 'Parkhaus', cost: 95000 },
            { key: 'busstop',    tool: 'build', icon: '🚌', name: 'Bushaltestelle', cost: 15000 },
            { key: 'toilet',     tool: 'build', icon: '🚻', name: 'Toiletten',    cost: 18000 },
            { key: 'garage',     tool: 'build', icon: '🚜', name: 'Garage PB 300', group: 'Garage PB 300', variant: '1×', cost: 32500 },
            { key: 'garage2',    tool: 'build', icon: '🚜', name: 'Garage PB 300', group: 'Garage PB 300', variant: '2×', cost: 58000 },
            { key: 'garage4',    tool: 'build', icon: '🚜', name: 'Garage PB 300', group: 'Garage PB 300', variant: '4×', cost: 104000 },
            { key: 'garage5_1',  tool: 'build', icon: '🚛', name: 'Garage PB 500', group: 'Garage PB 500', variant: '1×', cost: 52000 },
            { key: 'garage5_2',  tool: 'build', icon: '🚛', name: 'Garage PB 500', group: 'Garage PB 500', variant: '2×', cost: 92000 },
            { key: 'garage5_4',  tool: 'build', icon: '🚛', name: 'Garage PB 500', group: 'Garage PB 500', variant: '4×', cost: 168000 },
            { key: 'garage6_1',  tool: 'build', icon: '🚛', name: 'Garage PB 600 Winde', group: 'Garage PB 600 Winde', variant: '1×', cost: 88000 },
            { key: 'garage6_2',  tool: 'build', icon: '🚛', name: 'Garage PB 600 Winde', group: 'Garage PB 600 Winde', variant: '2×', cost: 158000 },
            { key: 'garage6_4',  tool: 'build', icon: '🚛', name: 'Garage PB 600 Winde', group: 'Garage PB 600 Winde', variant: '4×', cost: 290000 },
            { key: 'workshop',   tool: 'build', icon: '🔧', name: 'Werkstatt',   cost: 80000 },
            { key: 'medical',    tool: 'build', icon: '⛑️', name: 'Medizin', group: 'Medizin', variant: 'Station', cost: 65000 },
            { key: 'hospital',   tool: 'build', icon: '🏥', name: 'Medizin', group: 'Medizin', variant: 'Klinik',  cost: 325000 },
            { key: 'cannon_s',   tool: 'build', icon: '❄️', name: 'Beschneiung', group: 'Beschneiung', variant: 'klein',  cost: 9800 },
            { key: 'skibridge',  tool: 'build', icon: '🌉', name: 'Skibrücke', cost: 95000 },
            { key: 'skitunnel',  tool: 'build', icon: '🚇', name: 'Skitunnel', cost: 160000 },
            { key: 'avaguard',   tool: 'build', icon: '🛡️', name: 'Lawinenverbauung', cost: 140000 },
            { key: 'snowcannon', tool: 'build', icon: '❄️', name: 'Beschneiung', group: 'Beschneiung', variant: 'mittel', cost: 29200 },
            { key: 'cannon_l',   tool: 'build', icon: '🗼', name: 'Beschneiung', group: 'Beschneiung', variant: 'Lanze',  cost: 55200 },
            { key: 'reservoir',   tool: 'build', icon: '💧', name: 'Wasser', group: 'Wasser', variant: 'Speicher', cost: 97500 },
            { key: 'reservoir_l', tool: 'build', icon: '🌊', name: 'Wasser', group: 'Wasser', variant: 'Stausee',  cost: 420000 }
        ]
    },
    {
        key: 'extra', label: 'Extras', icon: '🏂',
        items: [
            { key: 'funpark_s', tool: 'build', icon: '🏂', name: 'Funpark', group: 'Funpark', variant: 'klein',  cost: 90000 },
            { key: 'funpark',   tool: 'build', icon: '🏂', name: 'Funpark', group: 'Funpark', variant: 'mittel', cost: 220000 },
            { key: 'funpark_l', tool: 'build', icon: '🏂', name: 'Funpark', group: 'Funpark', variant: 'groß',   cost: 420000 },
            { key: 'kicker',     tool: 'build', icon: '⛷️', name: 'Kicker',      cost: 18500 },
            { key: 'halfpipe',   tool: 'build', icon: '🏂', name: 'Halfpipe',    cost: 186000 },
            { key: 'racecourse', tool: 'build', icon: '🏁', name: 'Gäste-Rennstrecke', cost: 340000 },
            { key: 'race_sl', tool: 'build', icon: '🚩', name: 'Wettkampfstrecke', group: 'Wettkampfstrecke', variant: 'Slalom', cost: 240000 },
            { key: 'race_gs', tool: 'build', icon: '🏁', name: 'Wettkampfstrecke', group: 'Wettkampfstrecke', variant: 'Riesenslalom', cost: 420000 },
            { key: 'race_dh', tool: 'build', icon: '⏱️', name: 'Wettkampfstrecke', group: 'Wettkampfstrecke', variant: 'Abfahrt', cost: 680000 },
            { key: 'stand', tool: 'terra', kind: 'stand', icon: '🏟️', name: 'Tribünen / Schanze ausbauen', cost: 'ab €150k' },
            { key: 'biathlon',   tool: 'build', icon: '🎯', name: 'Biathlon-Schießstand', cost: 160000 },
            { key: 'paraglide',  tool: 'build', icon: '🪂', name: 'Gleitschirm-Startplatz', cost: 68000 },
            { key: 'heliport',   tool: 'build', icon: '🚁', name: 'Heliport (Rundflüge)', cost: 260000 },
            { key: 'skijump',    tool: 'build', icon: '🎿', name: 'Skisprungschanze', cost: 620000 },
            { key: 'skywalk',    tool: 'build', icon: '🔭', name: 'Gipfelplattform', cost: 320000 },
            { key: 'heliski',    tool: 'build', icon: '🚁', name: 'Heli-Skiing', cost: 380000 },
            { key: 'skischool', tool: 'build', icon: '🎿', name: 'Skischule',  cost: 45000 },
            { key: 'skirental', tool: 'build', icon: '⛷️', name: 'Skiverleih', cost: 38000 },
            { key: 'shop',      tool: 'build', icon: '🛍️', name: 'Sport-Shop', cost: 52000 },
            { key: 'souvenir',  tool: 'build', icon: '🎁', name: 'Souvenir-Shop', cost: 39000 }
        ]
    }
];

/**
 * Menü-Icon: nutzt automatisch ein PNG aus `public/icons/<key>.png`,
 * sobald die Datei existiert — sonst bleibt das Emoji stehen.
 * Einfach die von ChatGPT erzeugten Icons unter diesem Namen ablegen.
 */
const BuildIcon = ({ itemKey, emoji, size = 26 }) => {
    const [ok, setOk] = useState(true);
    if (!ok) return <span style={{ fontSize: size }}>{emoji}</span>;
    return (
        <>
            <img
                src={`${import.meta.env.BASE_URL || '/'}icons/${itemKey}.png`}
                alt="" width={size * 1.5} height={size * 1.5}
                onError={() => setOk(false)}
                style={{ display: 'block', objectFit: 'contain', imageRendering: 'auto' }}
            />
        </>
    );
};

/**
 * Beschneiungs-Zentrale oben in der Mitte: zeigt auf einen Blick, wieviel
 * Wasser die Stauseen liefern und wieviel die Kanonen davon brauchen —
 * plus das aktuelle Wetter, das über die Schneegrenze entscheidet.
 */
/**
 * Betriebsanzeige oben in der Mitte — angelehnt an die Anzeigetafeln an
 * Talstationen: schmales Glaspanel mit Kennzahlen, das sich auf einen
 * Streifen einklappen lässt. Warnungen führen per Klick zur Kamera.
 */
/**
 * Minimalistische Strich-Symbole (24er-Raster, currentColor). Keine Emojis:
 * die wirken je nach System unterschiedlich und bunt; diese hier bleiben
 * einfarbig und passen sich der Textfarbe an.
 */
const ICON_PATHS = {
    sun:   'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
    cloud: 'M7 18h10a4 4 0 0 0 .5-8a5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z',
    snow:  'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4',
    wind:  'M3 8h10a2.5 2.5 0 1 0-2.5-2.5M3 13h14a2.5 2.5 0 1 1-2.5 2.5M3 18h7a2 2 0 1 1-2 2',
    fire:  'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 1-3s.5 2 2 2c0-3-1-5 2-9z',
    smile: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M9 10h.01M15 10h.01M9 14.5c1.5 1.5 4.5 1.5 6 0',
    meh:   'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M9 10h.01M15 10h.01M9 15h6',
    frown: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M9 10h.01M15 10h.01M9 16c1.5-1.5 4.5-1.5 6 0',
    star:  'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8z',
    drop:  'M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z',
    alert: 'M12 4L2.5 20h19zM12 10v4M12 17h.01',
    users: 'M9 12a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 5.5a3.5 3.5 0 0 1 0 6.6M17 14.5c2.5.4 4 2.3 4 5.5',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    coin:  'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M14.5 9.5c-.4-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2 0 2.5 5 1.2 5 4 0 1.2-1 2-2.5 2-1.2 0-2.2-.6-2.6-1.6M12 6.5v1.5M12 16v1.5',
    target:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2',
    flag:  'M5 21V4M5 4h11l-2 3.5 2 3.5H5',
    mega:  'M3 10v4h3l7 4V6l-7 4zM17 9a4 4 0 0 1 0 6',
    back:  'M15 5l-7 7 7 7',
    // Bedienknöpfe (Handy): als Strichsymbole, weil Pfeil-Schriftzeichen je nach Gerät fehlen oder bunt ausfallen
    check: 'M5 12.5l4.5 4.5L19 7.5',
    close: 'M6 6l12 12M18 6L6 18',
    turnR: 'M21.5 4.5v6h-6M19.4 15a8.5 8.5 0 1 1-2-8.8l4.1 4.3',
    undo:  'M9 14L4 9l5-5M20 20v-7a4 4 0 0 0-4-4H4',
    bed:   'M3 18V8M3 14h18v4M3 14V11h7v3M21 14v-2a2 2 0 0 0-2-2h-9'
};
const Ico = ({ name, size = 13, style }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
         style={{ flex: 'none', display: 'block', ...style }}>
        <path d={ICON_PATHS[name] || ''} />
    </svg>
);
const WEATHER_ICON = { heavy: 'snow', snow: 'snow', light: 'cloud', clear: 'sun', mild: 'sun', warm: 'fire', wind: 'wind' };

/**
 * Hover-Einblendung: Bedienfelder liegen im Ruhezustand nur schemenhaft über
 * der Szene und werden voll sichtbar, sobald die Maus darüber ist (oder das
 * Feld gerade in Benutzung ist, `force`).
 */
const useReveal = (force = false) => {
    const [hov, setHov] = useState(false);
    // Ohne Maus gibt es kein Drüberfahren: dort bleiben die Felder voll sichtbar.
    const on = hov || force || hudAlwaysOn();
    return {
        on,
        props: { onMouseEnter: () => setHov(true), onMouseLeave: () => setHov(false) },
        style: { opacity: on ? 1 : 0.28, transition: 'opacity .22s ease' }
    };
};

/** Ein Wert in der Kopfleiste: kleines Kürzel, Zahl, Tooltip mit Bedeutung. */
const Stat = ({ icon, value, col, tip, dot, onClick, onTip }) => (
    <div title={tip} onClick={onClick || (onTip && tip ? () => onTip(tip) : undefined)}
         style={{ display: 'flex', alignItems: 'center', gap: 5, flex: 'none', cursor: (onClick || onTip) ? 'pointer' : 'default', color: col }}>
        <Ico name={icon} size={13} style={{ opacity: 0.75 }} />
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{value}</span>
        {dot && <span style={{ width: 5, height: 5, borderRadius: 3, background: dot }} />}
    </div>
);

/** Kabinenfarben zur Auswahl — kräftige, gut unterscheidbare Lackierungen. */
const CABIN_COLORS = [
    { name: 'Rot',      hex: 0xe23b3b }, { name: 'Blau',    hex: 0x2f8fd6 },
    { name: 'Gelb',     hex: 0xf5b60a }, { name: 'Grün',    hex: 0x22a06b },
    { name: 'Orange',   hex: 0xf97316 }, { name: 'Violett', hex: 0x8b5cf6 },
    { name: 'Anthrazit',hex: 0x3f4652 }, { name: 'Weiß',    hex: 0xeef2f7 }
];
/** Bahnen, bei denen es überhaupt Kabinen zum Lackieren gibt. */
const COLORABLE = ['gondola', 'gondola4', 'gondola8', 'mega', 'tram', 'tramxl', 'rack', 'rack2', 'train'];

/**
 * Kleines Baumenü, das VOR dem Ziehen der Trasse erscheint: hier legt der
 * Spieler den Anlagennamen fest und — bei Gondel- und Kabinenbahnen — die
 * Lackierung der Kabinen. Sessel- und Schlepplifte haben keine Farbwahl.
 */
const LiftSetup = ({ kind, suggestion, onConfirm, onCancel, touch }) => {
    const [name, setName] = useState('');
    const [color, setColor] = useState(CABIN_COLORS[0].hex);
    const colorable = COLORABLE.includes(kind);
    const label = { gondola: 'Gondelbahn', gondola4: '4er-Gondelbahn', gondola8: '8er-Kabinenbahn', mega: 'Einseilumlaufbahn', tram: 'Pendelbahn', tramxl: 'Jumbo-Pendelbahn',
        chair: '4er-Sesselbahn', chair2: '2er-Sesselbahn', chair6: '6er-Sesselbahn', chair8: '8er-Sesselbahn',
        tbar: 'Schlepplift', platter: 'Tellerlift', carpet: 'Förderband', rack: 'Zahnradbahn', rack2: 'Zahnradbahn Express', train: 'Talbahn' }[kind] || 'Lift';
    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 40, display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      background: 'rgba(4,6,10,0.5)', backdropFilter: 'blur(3px)' }}>
            <div style={{ ...glass, width: 'min(380px, calc(100vw - 24px))', maxHeight: 'calc(100% - 24px)', overflowY: 'auto',
                          boxSizing: 'border-box', padding: '22px 24px', borderRadius: 20, color: '#e8eaed' }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.22em',
                              textTransform: 'uppercase', color: '#9aa0a8' }}>Neue Anlage</div>
                <h3 style={{ margin: '6px 0 18px', fontSize: 20, fontWeight: 700 }}>{label}</h3>

                <label style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase',
                                color: '#9aa0a8', display: 'block', marginBottom: 6 }}>Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={suggestion}
                       autoFocus={!touch}
                       onKeyDown={(e) => { if (e.key === 'Enter') onConfirm({ name: name.trim() || suggestion, color: colorable ? color : null }); }}
                       style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px',
                                borderRadius: 10, background: 'rgba(255,255,255,0.07)',
                                border: '1px solid rgba(255,255,255,0.16)', color: '#e8eaed', userSelect: 'text', WebkitUserSelect: 'text',
                                // Handy: ab 16 px zoomt der Browser beim Antippen nicht in das Feld hinein
                                fontSize: touch ? 16 : 14, outline: 'none' }} />
                <div style={{ fontSize: 10.5, color: '#8b9098', marginTop: 6 }}>
                    Leer lassen für „{suggestion}"
                </div>

                {colorable && (
                    <>
                        <label style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase',
                                        color: '#9aa0a8', display: 'block', margin: '18px 0 8px' }}>Kabinenfarbe</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {CABIN_COLORS.map(c => (
                                <button key={c.hex} onClick={() => setColor(c.hex)} title={c.name}
                                        style={{ width: 34, height: 34, borderRadius: 10, cursor: 'pointer',
                                                 background: '#' + c.hex.toString(16).padStart(6, '0'),
                                                 border: color === c.hex ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
                                                 boxShadow: color === c.hex ? '0 0 0 3px rgba(255,255,255,0.16)' : 'none' }} />
                            ))}
                        </div>
                    </>
                )}

                <div style={{ display: 'flex', gap: 9, marginTop: 22 }}>
                    <button onClick={() => onConfirm({ name: name.trim() || suggestion, color: colorable ? color : null })}
                            style={{ flex: 2, padding: '11px 0', borderRadius: 10, border: 0, cursor: 'pointer',
                                     background: '#e8eaed', color: '#0b1220', fontSize: 12,
                                     fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                        Trasse ziehen
                    </button>
                    <button onClick={onCancel}
                            style={{ flex: 1, padding: '11px 0', borderRadius: 10, cursor: 'pointer',
                                     background: 'transparent', border: '1px solid rgba(255,255,255,0.22)',
                                     color: '#c8ccd2', fontSize: 12, fontWeight: 600 }}>
                        Abbrechen
                    </button>
                </div>
            </div>
        </div>
    );
};

/**
 * Gäste-Portrait: zeigt das gerenderte Avatarbild aus `public/icons/guest_*.png`,
 * fällt auf das prozedurale SVG-Gesicht zurück, solange kein Bild vorliegt.
 */
const GuestAvatar = ({ avatarKey, portrait }) => {
    const [ok, setOk] = useState(true);
    if (avatarKey && ok) {
        return (
            <img
                src={`${import.meta.env.BASE_URL || '/'}icons/${avatarKey}.png`}
                alt="" onError={() => setOk(false)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
        );
    }
    return <GuestPortrait p={portrait} />;
};

/** Prozedurales Gäste-Portrait — 1:1 nach dem 2D-Spiel (Seed steuert Gesicht/Frisur/Accessoires). */
const GuestPortrait = ({ p }) => {
    const s = p.seed;
    const skin = ['#f2d3b1', '#d9a37d', '#b97a56', '#8d5a3c'][s % 4];
    const hair = ['#111827', '#7c2d12', '#92400e', '#374151'][s % 4];
    const mouthStyle = s % 4, eyeStyle = s % 3, hairStyle = s % 4;
    const accessory = s % 6, faceShape = s % 3, helmetStyle = s % 5;
    const hasGlasses = s % 5 === 0, hasBeard = s % 7 === 0;
    return (
        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
                <linearGradient id={`bgG-${s}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#334155" /><stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
                <linearGradient id={`jkG-${s}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={p.jacket} /><stop offset="100%" stopColor="#111827" />
                </linearGradient>
                <linearGradient id={`hmG-${s}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={p.helmet} /><stop offset="100%" stopColor="#334155" />
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="100" height="100" fill={`url(#bgG-${s})`} />
            <path d="M0 84 Q50 70 100 84 L100 100 L0 100 Z" fill={p.pants} opacity="0.7" />
            <path d="M20 68 Q50 56 80 68 L78 100 L22 100 Z" fill={`url(#jkG-${s})`} />
            <path d="M34 70 Q50 60 66 70" stroke="#e8eaed" strokeWidth="1.4" opacity="0.5" fill="none" />
            <ellipse cx="50" cy="38" rx={faceShape === 0 ? 16 : faceShape === 1 ? 18 : 14} ry={faceShape === 0 ? 20 : faceShape === 1 ? 18 : 22} fill={skin} />
            <ellipse cx="35" cy="42" rx="2.2" ry="4.5" fill={skin} opacity="0.9" />
            <ellipse cx="65" cy="42" rx="2.2" ry="4.5" fill={skin} opacity="0.9" />
            {helmetStyle === 0 && <path d="M30 28 Q50 12 70 28 L67 36 Q50 30 33 36 Z" fill={`url(#hmG-${s})`} />}
            {helmetStyle === 1 && <path d="M28 30 Q50 10 72 30 L68 38 Q50 32 32 38 Z" fill={`url(#hmG-${s})`} />}
            {helmetStyle === 2 && <path d="M31 24 Q50 16 69 24 L72 34 Q50 30 28 34 Z" fill={hair} />}
            {helmetStyle === 3 && <path d="M30 26 Q50 14 70 26 L70 34 Q50 28 30 34 Z" fill={`url(#hmG-${s})`} />}
            {helmetStyle === 4 && <path d="M32 30 Q50 8 68 30 L64 36 Q50 31 36 36 Z" fill={hair} />}
            {helmetStyle <= 3 && <rect x="33" y="32" width="34" height="4" rx="2" fill="#0f172a" opacity="0.45" />}
            {hairStyle === 0 && <path d="M33 34 Q50 24 67 34 L64 38 Q50 34 36 38 Z" fill={hair} />}
            {hairStyle === 1 && <path d="M32 36 Q50 22 68 36 L64 40 Q50 35 36 40 Z" fill={hair} />}
            {hairStyle === 2 && <path d="M35 33 Q50 27 65 33 L62 38 Q50 34 38 38 Z" fill={hair} />}
            {hairStyle === 3 && <path d="M34 35 Q50 25 66 35 L63 39 Q50 35 37 39 Z" fill={hair} />}
            <ellipse cx="43" cy="44" rx={eyeStyle === 0 ? 2.6 : 2.1} ry="2.4" fill="#0f172a" />
            <ellipse cx="57" cy="44" rx={eyeStyle === 1 ? 2.7 : 2.1} ry="2.4" fill="#0f172a" />
            <circle cx="42.4" cy="43.4" r="0.8" fill="#f8fafc" />
            <circle cx="56.4" cy="43.4" r="0.8" fill="#f8fafc" />
            {eyeStyle === 2 && <path d="M39 41 L47 41 M53 41 L61 41" stroke="#0f172a" strokeWidth="1.6" />}
            {hasGlasses && (<>
                <rect x="36" y="40" width="12" height="9" rx="2" fill="none" stroke="#111827" strokeWidth="1.3" />
                <rect x="52" y="40" width="12" height="9" rx="2" fill="none" stroke="#111827" strokeWidth="1.3" />
                <line x1="48" y1="44.5" x2="52" y2="44.5" stroke="#111827" strokeWidth="1.1" />
            </>)}
            <path d="M49 47 L51 47 L50 52 Z" fill="#7c4a2b" opacity="0.6" />
            <ellipse cx="41" cy="50" rx="2.8" ry="1.2" fill="#fca5a5" opacity="0.35" />
            <ellipse cx="59" cy="50" rx="2.8" ry="1.2" fill="#fca5a5" opacity="0.35" />
            <path d={mouthStyle === 0 ? 'M42 57 Q50 63 58 57' : mouthStyle === 1 ? 'M42 58 Q50 54 58 58' : mouthStyle === 2 ? 'M44 58 L56 58' : 'M44 56 Q50 60 56 56'}
                stroke={p.mood > 55 ? '#7f1d1d' : '#111827'} strokeWidth="2" fill="none" />
            {hasBeard && <path d="M37 60 Q50 72 63 60 Q61 71 50 76 Q39 71 37 60 Z" fill="#374151" opacity="0.9" />}
            {accessory === 1 && <circle cx="66" cy="57" r="4" fill="#f59e0b" />}
            {accessory === 2 && <rect x="22" y="30" width="8" height="20" rx="2" fill={p.helmet} />}
            {accessory === 3 && <path d="M26 27 L74 27 L67 34 L33 34 Z" fill={p.helmet} />}
            {accessory === 4 && <circle cx="34" cy="58" r="3" fill="#ef4444" />}
            {accessory === 5 && <rect x="63" y="64" width="8" height="12" rx="2" fill="#16a34a" />}
            <path d="M23 72 L77 72" stroke="#0f172a" strokeWidth="1.4" opacity="0.25" />
            <path d="M23 79 L77 79" stroke="#0f172a" strokeWidth="1.2" opacity="0.2" />
        </svg>
    );
};

/**
 * Bestätigen-Leiste (Finger). Mit der Maus sieht man die Vorschau schon beim
 * Bewegen; mit dem Finger setzt das Antippen erst die Vorschau samt Preis –
 * gebaut oder abgerissen wird erst mit dem Haken.
 */
const ConfirmBar = ({ p, fmt, onOk, onCancel, onRotate, onUndo }) => {
    // Zwischenschritt (erster Punkt gesetzt): nur Hinweis und Zurück, noch nichts zu bestätigen
    const step = p.kind === 'liftStart' || p.kind === 'roadStart';
    const title = { build: 'Hier bauen?', road: 'Straßenstück bauen?', lift: 'Lift so bauen?', piste: 'Piste bauen?',
                    demolish: 'Abreißen?', flood: 'Flutlicht aufstellen?', mid: 'Mittelstation hier bauen?', terra: 'Gelände hier formen?', liftStart: 'Talstation gesetzt', roadStart: 'Startpunkt gesetzt' }[p.kind] || 'Ausführen?';
    let sub;
    if (p.kind === 'liftStart') sub = 'Jetzt die Bergstation antippen';
    else if (p.kind === 'roadStart') sub = 'Jetzt das Ende antippen';
    else if (p.kind === 'demolish') sub = (p.label ? p.label + ' · ' : '') + 'Erstattung ' + fmt(Math.abs(p.cost || 0));
    else if (p.kind === 'stand') sub = (p.label || '') + ' · ' + fmt(p.cost || 0);
    else if (p.kind === 'mid') sub = (p.label || '') + ' · ' + fmt(p.cost || 0);
    else if (p.kind === 'flood') sub = (p.label || '') + ' · ' + fmt(p.cost || 0);
    else if (p.kind === 'terra') sub = (p.label || '') + ' · ' + fmt(p.cost || 0);
    else if (p.kind === 'piste') sub = p.count + (p.count === 1 ? ' Punkt' : ' Punkte') + (p.count >= 2 ? ' · ' + fmt(p.cost || 0) : '');
    else sub = fmt(p.cost || 0);
    const bad = !step && !p.ok;
    const round = { flex: 'none', width: 46, height: 46, borderRadius: 14, padding: 0, cursor: 'pointer',
                    fontSize: 20, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.18)', color: '#e8eaed' };
    return (
        <div style={{ ...glass, pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 8, padding: 6,
                      borderRadius: 20, maxWidth: '100%', boxSizing: 'border-box', color: '#e8eaed' }}>
            <button onClick={onCancel} title="Verwerfen" style={round}><Ico name="close" size={19} /></button>
            {p.kind === 'build' && <button onClick={onRotate} title="Um 90° drehen" style={round}><Ico name="turnR" size={19} /></button>}
            {p.kind === 'piste' && <button onClick={onUndo} title="Letzten Punkt zurücknehmen" style={round}><Ico name="undo" size={19} /></button>}
            <div style={{ flex: '1 1 auto', minWidth: 0, padding: '0 6px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>{title}</div>
                <div style={{ fontSize: 11.5, lineHeight: 1.3, color: bad ? '#fca5a5' : '#a8aeb6' }}>
                    {sub}{bad && p.why ? ' · ' + p.why : ''}
                </div>
            </div>
            {!step && (
                <button onClick={onOk} disabled={!p.ok} title="Bestätigen"
                        style={{ ...round, width: 60, cursor: p.ok ? 'pointer' : 'not-allowed',
                                 background: p.ok ? 'linear-gradient(135deg,#16a34a,#22c55e)' : 'rgba(255,255,255,0.05)',
                                 border: p.ok ? '1px solid rgba(134,239,172,0.7)' : '1px solid rgba(255,255,255,0.12)',
                                 color: p.ok ? '#fff' : '#6b7280' }}><Ico name="check" size={24} style={{ strokeWidth: 2.4 }} /></button>
            )}
        </div>
    );
};

/** Große, zurückhaltende Lenktaste (Finger): wirkt, solange sie gedrückt ist. */
const SteerPad = ({ side, onHold }) => {
    const [down, setDown] = useState(false);
    const set = (v) => (e) => {
        e.preventDefault(); e.stopPropagation();
        if (v) { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } }
        setDown(v); onHold(v);
    };
    const left = side === 'left';
    return (
        <button aria-label={left ? 'Links' : 'Rechts'} onPointerDown={set(true)} onPointerUp={set(false)} onPointerCancel={set(false)}
                onLostPointerCapture={() => { setDown(false); onHold(false); }} onContextMenu={e => e.preventDefault()}
                style={{ position: 'fixed', zIndex: 20, bottom: `calc(14px + ${SAFE_B})`,
                         ...(left ? { left: `calc(12px + ${SAFE_L})` } : { right: `calc(12px + ${SAFE_R})` }),
                         width: 'min(31vw, 190px)', height: 'min(42vh, 190px)', borderRadius: 26, padding: 0, cursor: 'pointer', touchAction: 'none',
                         background: down ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.045)',
                         border: '1px solid ' + (down ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.11)'),
                         color: down ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.4)',
                         display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background .12s, color .12s' }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                 style={left ? undefined : { transform: 'scaleX(-1)' }}><path d="M15 5l-7 7 7 7" /></svg>
        </button>
    );
};

// Wer am Funk spricht: Betriebsleitung, Bergrettung, Pistenchef, Werkstatt – in jedem Gebiet eine eigene Mannschaft
// mit Namen aus der Gegend (Bilder aus public/icons). Ohne Eintrag (Sandbox) gilt die erste Mannschaft.
const RADIO_ROLES = { boss: 'Betriebsleitung', rescue: 'Bergrettung', piste: 'Pistenchef', tech: 'Werkstatt' };
// Bilder: public/icons/radio_<level>_<rolle>.png – gezeichnete Comic-Porträts aus Bausteinen (Haut, Frisur, Bart,
// Kopfbedeckung und Jacke je Rolle; erzeugt mit tools/make-radio-faces.cjs).
const RADIO_TEAMS = {
    mittelgebirge: { boss: 'Toni', rescue: 'Vroni', piste: 'Sepp', tech: 'Lois' },
    vorland:       { boss: 'Resi', rescue: 'Flori', piste: 'Hias', tech: 'Wastl' },
    schweiz:       { boss: 'Urs', rescue: 'Reto', piste: 'Beat', tech: 'Heidi' },
    frankreich:    { boss: 'Élodie', rescue: 'Luc', piste: 'Mathieu', tech: 'Gaston' },
    alpen:         { boss: 'Franz', rescue: 'Anna', piste: 'Luis', tech: 'Burgl' },
    italien:       { boss: 'Chiara', rescue: 'Marco', piste: 'Luca', tech: 'Enzo' },
    norwegen:      { boss: 'Ingrid', rescue: 'Lars', piste: 'Liv', tech: 'Sven' },
    rockies:       { boss: 'Jack', rescue: 'Kate', piste: 'Tyler', tech: 'Hank' },
    kanada:        { boss: 'Claire', rescue: 'Ben', piste: 'Maya', tech: 'Doug' },
    anden:         { boss: 'Diego', rescue: 'Camila', piste: 'Mateo', tech: 'Pablo' },
    japan:         { boss: 'Kenji', rescue: 'Yuki', piste: 'Haru', tech: 'Aiko' }
};
const radioPerson = (level, who) => {
    const id = RADIO_TEAMS[level?.id] ? level.id : 'mittelgebirge', team = RADIO_TEAMS[id], role = team[who] ? who : 'boss';
    return { name: team[role], icon: `radio_${id}_${role}`, role: RADIO_ROLES[role] };
};

/** Heli am Handy: zwei Tasten zum Steigen und Sinken (am Rechner R / F). */
const HeliPad = ({ onInput }) => {
    const mk = (key, label, title) => (
        <button title={title} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } onInput({ [key]: true }); }}
                onPointerUp={() => onInput({ [key]: false })} onPointerCancel={() => onInput({ [key]: false })} onContextMenu={(e) => e.preventDefault()}
                style={{ ...glass, width: 58, height: 58, borderRadius: 16, color: '#e8eef6', fontSize: 22, fontWeight: 700, cursor: 'pointer', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>{label}</button>
    );
    return (
        <div style={{ position: 'fixed', zIndex: 21, right: `calc(14px + ${SAFE_R})`, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 10, pointerEvents: 'auto' }}>
            {mk('up', '▲', 'Steigen')}{mk('down', '▼', 'Sinken')}
        </div>
    );
};

// Arbeitsgeräte der Pistenraupe: Schild, Fräse, Licht – drei Schalter am rechten Rand (Tasten Q / E / L)
const CatPad = ({ ctl, onCtl, touch }) => {
    const mk = (key, label, on, hint) => (
        <button key={key} title={hint} onClick={() => onCtl(key)}
                style={{ ...glass, minWidth: 92, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', userSelect: 'none', WebkitUserSelect: 'none',
                         color: '#e8eef6', border: on ? '1px solid rgba(120,220,160,0.55)' : '1px solid rgba(232,238,246,0.16)' }}>
            <div style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.7 }}>{label}{touch ? '' : ` · ${hint}`}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: on ? '#9be8b8' : '#c9ced6' }}>{on ? (key === 'blade' ? 'unten' : key === 'tiller' ? 'läuft' : 'an') : (key === 'blade' ? 'oben' : 'aus')}</div>
        </button>
    );
    return (
        <div style={{ position: 'fixed', zIndex: 21, right: `calc(14px + ${SAFE_R})`, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'auto' }}>
            {mk('blade', 'Schild', ctl.blade, 'Q')}{mk('tiller', 'Fräse', ctl.tiller, 'E')}{mk('lights', 'Licht', ctl.lights, 'L')}
        </div>
    );
};

// ===== HÜTTENSPIELE (Einkehr) =====
// Drei kleine Spiele am Stammtisch: „17 und 4" gegen den Wirt, Nageln (den Hammer im richtigen Augenblick schlagen)
// und Darts (werfen, wenn das wandernde Fadenkreuz gut steht).
// Gespielt wird um Punkte – wer verliert, zahlt die Runde nur in der Vorstellung.
const CARD_SUITS = ['♠', '♥', '♦', '♣'];
const CARD_NAMES = { 11: 'A', 2: 'B', 3: 'D', 4: 'K' };          // Ass 11, Bube 2, Dame 3, König 4 – wie beim 17 und 4 mit dem 32er-Blatt
const drawCard = () => { const v = [7, 8, 9, 10, 2, 3, 4, 11][Math.floor(Math.random() * 8)]; return { v, s: CARD_SUITS[Math.floor(Math.random() * 4)], n: CARD_NAMES[v] || String(v) }; };
const cardSum = (cards) => cards.reduce((a, c) => a + c.v, 0);
const PlayCard = ({ c, hidden }) => (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: 34, height: 48, borderRadius: 6, margin: '0 2px',
                   background: hidden ? 'rgba(232,238,246,0.14)' : '#f4f1e6', color: hidden ? 'transparent' : (c.s === '♥' || c.s === '♦' ? '#b91c1c' : '#111827'),
                   border: '1px solid rgba(0,0,0,0.25)', fontWeight: 700, fontSize: 14, lineHeight: 1.1 }}>
        <span>{hidden ? '?' : c.n}</span><span style={{ fontSize: 13 }}>{hidden ? '?' : c.s}</span>
    </span>
);
/**
 * Die Stube als Hintergrund der Stammtisch-Spiele: Holzwand, Fenster mit Bergblick und Schneefall, Kachelofen mit
 * flackerndem Feuer, pendelnde Lampe, Wanduhr, dampfende Krüge auf dem Tisch. Alles gezeichnet (SVG) und per CSS bewegt;
 * `memo`, damit die Stube nicht mit jedem Bild des Nagel-Zeigers neu aufgebaut wird.
 */
const HutScene = React.memo(() => {
    const flakes = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: 610 + ((i * 97) % 380), r: 1.6 + (i % 4) * 0.7, d: 5 + (i % 7) * 1.1, o: -((i * 0.83) % 9) })), []);
    const planks = useMemo(() => Array.from({ length: 13 }, (_, i) => i * 128), []);
    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 19, pointerEvents: 'auto', background: '#1a120c', animation: 'mtHutIn 0.5s ease-out' }}>
            <style>{`
                @keyframes mtHutIn { from { opacity: 0 } to { opacity: 1 } }
                @keyframes mtSnow { from { transform: translate(0, -40px) } to { transform: translate(-46px, 330px) } }
                @keyframes mtFlame { 0%,100% { transform: scale(1, 1) } 25% { transform: scale(0.92, 1.14) } 50% { transform: scale(1.06, 0.9) } 75% { transform: scale(0.96, 1.08) } }
                @keyframes mtGlow { 0%,100% { opacity: 0.55 } 30% { opacity: 0.8 } 60% { opacity: 0.45 } 80% { opacity: 0.7 } }
                @keyframes mtLamp { 0%,100% { transform: rotate(-3.2deg) } 50% { transform: rotate(3.2deg) } }
                @keyframes mtPend { 0%,100% { transform: rotate(-11deg) } 50% { transform: rotate(11deg) } }
                @keyframes mtSteam { 0% { transform: translate(0, 0) scale(0.6); opacity: 0 } 25% { opacity: 0.5 } 100% { transform: translate(8px, -70px) scale(1.5); opacity: 0 } }
                @keyframes mtCloud { from { transform: translateX(-220px) } to { transform: translateX(420px) } }
                @keyframes mtLift { from { transform: translate(0, 0) } to { transform: translate(190px, -84px) } }
            `}</style>
            <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
                <defs>
                    <linearGradient id="mtSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f93b8" /><stop offset="1" stopColor="#c9d9e6" /></linearGradient>
                    <radialGradient id="mtFire" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffb347" stopOpacity="0.55" /><stop offset="1" stopColor="#ffb347" stopOpacity="0" /></radialGradient>
                    <radialGradient id="mtLampG" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.5" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
                    <linearGradient id="mtShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.5" /><stop offset="0.35" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.55" /></linearGradient>
                    <clipPath id="mtWin"><rect x="600" y="170" width="400" height="300" rx="6" /></clipPath>
                </defs>
                {/* Holzwand */}
                <rect width="1600" height="900" fill="#4a3220" />
                {planks.map((x, i) => <rect key={x} x={x} y="0" width="124" height="900" fill={i % 2 ? '#523824' : '#46301e'} />)}
                {planks.map((x) => <rect key={'l' + x} x={x + 124} y="0" width="4" height="900" fill="#2c1d12" />)}
                <rect x="0" y="560" width="1600" height="26" fill="#2f2014" />
                {/* Fenster mit Bergblick: Wolke zieht, Sessel fährt, es schneit */}
                <rect x="582" y="152" width="436" height="336" rx="10" fill="#2a1b10" />
                <g clipPath="url(#mtWin)">
                    <rect x="600" y="170" width="400" height="300" fill="url(#mtSky)" />
                    <g style={{ animation: 'mtCloud 46s linear infinite' }}><ellipse cx="640" cy="225" rx="70" ry="20" fill="#eef4f9" opacity="0.85" /><ellipse cx="690" cy="212" rx="46" ry="18" fill="#eef4f9" opacity="0.85" /></g>
                    <polygon points="560,470 720,250 800,340 880,220 1040,470" fill="#dfe8f0" />
                    <polygon points="720,250 752,296 728,300 704,290" fill="#f7fafc" /><polygon points="880,220 918,278 888,286 858,268" fill="#f7fafc" />
                    <polygon points="560,470 700,360 820,420 930,350 1040,470" fill="#eef3f8" />
                    <polygon points="600,470 640,404 660,430 690,392 720,470" fill="#27412f" /><polygon points="900,470 930,410 952,438 978,400 1000,470" fill="#27412f" />
                    <line x1="640" y1="440" x2="960" y2="300" stroke="#3b4652" strokeWidth="2" />
                    <g style={{ animation: 'mtLift 13s linear infinite' }}><line x1="700" y1="414" x2="700" y2="430" stroke="#3b4652" strokeWidth="2" /><rect x="691" y="430" width="18" height="10" rx="2" fill="#c0392b" /></g>
                    <g style={{ animation: 'mtLift 13s linear infinite', animationDelay: '-6.5s' }}><line x1="700" y1="414" x2="700" y2="430" stroke="#3b4652" strokeWidth="2" /><rect x="691" y="430" width="18" height="10" rx="2" fill="#c0392b" /></g>
                    {flakes.map((f, i) => <circle key={i} cx={f.x} cy="160" r={f.r} fill="#fff" opacity="0.9" style={{ animation: `mtSnow ${f.d}s linear infinite`, animationDelay: `${f.o}s` }} />)}
                </g>
                <rect x="796" y="170" width="8" height="300" fill="#2a1b10" /><rect x="600" y="316" width="400" height="8" fill="#2a1b10" />
                <rect x="570" y="482" width="460" height="16" rx="3" fill="#33220f" />
                <path d="M600 170 q50 150 -14 300 h-30 v-300z" fill="#8c2f2a" opacity="0.92" /><path d="M1000 170 q-50 150 14 300 h30 v-300z" fill="#8c2f2a" opacity="0.92" />
                {/* Kachelofen mit Feuer */}
                <rect x="150" y="300" width="250" height="290" rx="10" fill="#3d6b55" /><rect x="136" y="280" width="278" height="30" rx="6" fill="#2f5243" />
                {[0, 1, 2].map(r => [0, 1, 2].map(c => <rect key={r + '-' + c} x={166 + c * 76} y={324 + r * 46} width="66" height="38" rx="5" fill="#4a7f66" opacity="0.6" />))}
                <rect x="208" y="478" width="134" height="96" rx="8" fill="#140c07" />
                <g style={{ transformOrigin: '275px 572px', animation: 'mtFlame 0.9s ease-in-out infinite' }}>
                    <path d="M230 572 q10 -60 30 -44 q8 -40 26 -10 q22 -20 30 54z" fill="#ff8a1f" /><path d="M250 572 q8 -36 22 -26 q10 -20 20 26z" fill="#ffd257" />
                </g>
                <circle cx="275" cy="530" r="210" fill="url(#mtFire)" style={{ animation: 'mtGlow 1.7s ease-in-out infinite' }} />
                {/* Wanduhr mit Pendel */}
                <rect x="1210" y="170" width="92" height="118" rx="8" fill="#2f2014" /><circle cx="1256" cy="216" r="30" fill="#efe6d0" /><line x1="1256" y1="216" x2="1256" y2="196" stroke="#222" strokeWidth="3" /><line x1="1256" y1="216" x2="1270" y2="222" stroke="#222" strokeWidth="3" />
                <g style={{ transformOrigin: '1256px 288px', animation: 'mtPend 2s ease-in-out infinite' }}><line x1="1256" y1="288" x2="1256" y2="372" stroke="#b08d3c" strokeWidth="4" /><circle cx="1256" cy="380" r="14" fill="#c9a14a" /></g>
                {/* Hängelampe */}
                <g style={{ transformOrigin: '800px 0px', animation: 'mtLamp 5.5s ease-in-out infinite' }}>
                    <line x1="800" y1="0" x2="800" y2="96" stroke="#1c120a" strokeWidth="4" /><path d="M740 132 q60 -62 120 0z" fill="#1f150c" /><ellipse cx="800" cy="134" rx="58" ry="8" fill="#ffe2a1" />
                    <circle cx="800" cy="170" r="250" fill="url(#mtLampG)" />
                </g>
                {/* Tisch mit Krügen, Brotzeitbrett und Karten */}
                <rect x="0" y="690" width="1600" height="210" fill="#5d3f26" /><rect x="0" y="690" width="1600" height="14" fill="#7a5433" />
                {[0, 1].map(k => (
                    <g key={k} transform={`translate(${k ? 1270 : 220} 0)`}>
                        <rect x="0" y="612" width="74" height="96" rx="9" fill="#d9c9a8" /><rect x="0" y="612" width="74" height="16" rx="8" fill="#f7f1e3" /><path d="M74 632 q38 4 34 34 q-2 26 -34 26" fill="none" stroke="#d9c9a8" strokeWidth="11" />
                        {[0, 1, 2].map(i => <circle key={i} cx={22 + i * 16} cy="600" r="12" fill="#fff" opacity="0" style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: 'mtSteam 3.4s ease-out infinite', animationDelay: `${-i * 1.1 - k * 0.6}s` }} />)}
                    </g>
                ))}
                <ellipse cx="480" cy="712" rx="96" ry="18" fill="#7d5a36" /><rect x="430" y="690" width="60" height="18" rx="6" fill="#e3c27a" /><circle cx="520" cy="700" r="12" fill="#b23b2e" />
                <g transform="translate(1090 676) rotate(-12)"><rect width="42" height="60" rx="5" fill="#f4f1e6" stroke="#2a1b10" /><text x="21" y="38" textAnchor="middle" fontSize="24" fill="#b91c1c">♥</text></g>
                <g transform="translate(1130 684) rotate(9)"><rect width="42" height="60" rx="5" fill="#f4f1e6" stroke="#2a1b10" /><text x="21" y="38" textAnchor="middle" fontSize="24" fill="#111827">♠</text></g>
                <rect width="1600" height="900" fill="url(#mtShade)" />
            </svg>
        </div>
    );
});

// Dartscheibe: Felder im Uhrzeigersinn ab oben, Radien in Einheiten der Zeichnung (Scheibe = 100)
const DART_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const DART_R = { bull: 4.5, outer: 11, t0: 57, t1: 64, d0: 93, d1: 100 };
const dartScore = (x, y) => {
    const r = Math.hypot(x, y);
    if (r <= DART_R.bull) return { pts: 50, name: 'Bullseye' };
    if (r <= DART_R.outer) return { pts: 25, name: 'Bull' };
    if (r > DART_R.d1) return { pts: 0, name: 'Daneben' };
    let a = Math.atan2(x, -y) + Math.PI / 20; if (a < 0) a += Math.PI * 2;
    const n = DART_ORDER[Math.floor(a / (Math.PI / 10)) % 20];
    if (r >= DART_R.d0) return { pts: n * 2, name: `Doppel ${n}` };
    if (r >= DART_R.t0 && r <= DART_R.t1) return { pts: n * 3, name: `Triple ${n}` };
    return { pts: n, name: String(n) };
};
const DartBoard = React.memo(() => {
    const wedge = (i, r0, r1) => {
        const a0 = (i - 0.5) * Math.PI / 10, a1 = (i + 0.5) * Math.PI / 10, P = (r, a) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
        return `M${P(r0, a0)} L${P(r1, a0)} A${r1} ${r1} 0 0 1 ${P(r1, a1)} L${P(r0, a1)} A${r0} ${r0} 0 0 0 ${P(r0, a0)}Z`;
    };
    const R = DART_R;
    return (
        <g>
            <circle r="110" fill="#14100c" />
            {DART_ORDER.map((n, i) => {
                const single = i % 2 ? '#efe6d0' : '#1b1b1b', ring = i % 2 ? '#1f7a3d' : '#b3261e';
                return (<g key={n}>
                    <path d={wedge(i, R.outer, R.t0)} fill={single} /><path d={wedge(i, R.t0, R.t1)} fill={ring} />
                    <path d={wedge(i, R.t1, R.d0)} fill={single} /><path d={wedge(i, R.d0, R.d1)} fill={ring} />
                    <text x={Math.sin(i * Math.PI / 10) * 105.5} y={-Math.cos(i * Math.PI / 10) * 105.5 + 3} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#e8eef6">{n}</text>
                </g>);
            })}
            <circle r={R.outer} fill="#1f7a3d" /><circle r={R.bull} fill="#b3261e" />
        </g>
    );
});

const HutGames = ({ onScore, compact }) => {
    const [game, setGame] = useState(null);                 // null | 'cards' | 'nail'
    const [cards, setCards] = useState(null);               // { me, host, done, text }
    const [nail, setNail] = useState(null);                 // { depth, hits, pos, text, done }
    const raf = useRef(0);
    const posRef = useRef(0);
    const [darts, setDarts] = useState(null);               // { hits: [{x, y, pts, name}], aim: {x, y}, done, text }
    const aimRef = useRef({ x: 0, y: 0 });
    // --- 17 und 4 ---
    const deal = () => setCards({ me: [drawCard(), drawCard()], host: [drawCard()], done: false, text: 'Noch eine Karte – oder bleiben?' });
    const finish = (me, host0) => {
        const host = host0.slice();
        while (cardSum(host) < 17) host.push(drawCard());
        const a = cardSum(me), b = cardSum(host);
        let text, pts = 0;
        if (a > 21) text = `${a} – überkauft. Die Runde geht an den Wirt.`;
        else if (b > 21 || a > b) { pts = a === 21 ? 120 : 60; text = `${a} gegen ${b} – gewonnen! +${pts} Punkte`; }
        else if (a === b) { pts = 10; text = `${a} gegen ${b} – unentschieden. +10 Punkte`; }
        else text = `${a} gegen ${b} – der Wirt gewinnt.`;
        if (pts) onScore(pts);
        setCards({ me, host, done: true, text });
    };
    const hit = () => { const me = [...cards.me, drawCard()]; if (cardSum(me) >= 21) finish(me, cards.host); else setCards({ ...cards, me }); };
    // --- Nageln: der Zeiger pendelt, in der Mitte trifft der Hammer voll ---
    useEffect(() => {
        if (game !== 'nail' || !nail || nail.done) return undefined;
        const t0 = performance.now();
        const tick = () => {
            const t = (performance.now() - t0) / 1000;
            posRef.current = Math.sin(t * (3.4 + nail.hits * 0.5));       // −1 … 1, mit jedem Schlag schneller
            setNail(n => (n && !n.done ? { ...n, pos: posRef.current } : n));
            raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf.current);
    }, [game, nail?.hits, nail?.done]);                                // eslint-disable-line react-hooks/exhaustive-deps
    // --- Darts: das Fadenkreuz wandert über die Scheibe, „Wurf!" setzt den Pfeil dorthin (mit etwas Streuung) ---
    useEffect(() => {
        if (game !== 'darts' || !darts || darts.done) return undefined;
        const t0 = performance.now(), ph = Math.random() * 6, sp = 1 + darts.hits.length * 0.18;
        const tick = () => {
            const t = (performance.now() - t0) / 1000 * sp;
            aimRef.current = { x: Math.sin(t * 1.7 + ph) * 62 + Math.sin(t * 4.1) * 16, y: Math.sin(t * 2.3 + ph * 0.7) * 62 + Math.cos(t * 3.3) * 16 };
            setDarts(d => (d && !d.done ? { ...d, aim: aimRef.current } : d));
            raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf.current);
    }, [game, darts?.hits.length, darts?.done]);                      // eslint-disable-line react-hooks/exhaustive-deps
    const startDarts = () => setDarts({ hits: [], aim: { x: 0, y: 0 }, done: false, text: 'Drei Pfeile – wirf, wenn das Fadenkreuz gut steht.' });
    const throwDart = () => {
        const x = aimRef.current.x + (Math.random() - 0.5) * 7, y = aimRef.current.y + (Math.random() - 0.5) * 7;
        const sc = dartScore(x, y), hits = [...darts.hits, { x, y, ...sc }], total = hits.reduce((a, h) => a + h.pts, 0);
        if (hits.length >= 3) { if (total) onScore(total); setDarts({ hits, aim: aimRef.current, done: true, text: `${sc.name} – zusammen ${total}. ${total >= 100 ? 'Stark geworfen!' : total >= 50 ? 'Ordentlich.' : 'Da geht mehr.'}${total ? ` +${total} Punkte` : ''}` }); }
        else setDarts({ ...darts, hits, text: `${sc.name} – bisher ${total}` });
    };
    const startNail = () => setNail({ depth: 0, hits: 0, pos: 0, done: false, text: 'Schlag zu, wenn der Zeiger in der Mitte steht – drei Schläge.' });
    const strike = () => {
        const acc = 1 - Math.min(1, Math.abs(posRef.current) / 0.85);       // 1 = genau Mitte
        const depth = nail.depth + (acc > 0.15 ? 12 + acc * 28 : 2), hits = nail.hits + 1;
        if (depth >= 100 || hits >= 3) {
            const d = Math.min(100, Math.round(depth)), pts = d >= 100 ? 150 : d >= 80 ? 80 : d >= 55 ? 30 : 0;
            if (pts) onScore(pts);
            setNail({ depth: d, hits, pos: posRef.current, done: true, text: d >= 100 ? `Versenkt! +${pts} Punkte – die Runde zahlt der Wirt.` : pts ? `Nagel zu ${d} % drin. +${pts} Punkte` : `Nur ${d} % – daneben gehauen. Die Runde geht auf dich.` });
        } else setNail({ ...nail, depth, hits, text: acc > 0.7 ? 'Satter Treffer!' : acc > 0.15 ? 'Getroffen.' : 'Abgerutscht …' });
    };
    const small = { ...btn, pointerEvents: 'auto', padding: '10px 14px' };
    const panel = { ...glass, pointerEvents: 'auto', padding: 14, borderRadius: 16, color: '#e8eef6', width: compact ? 'min(92vw, 340px)' : 340, boxSizing: 'border-box', textAlign: 'center' };
    const label = { fontSize: 9.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#9aa0a8' };
    if (!game) return (
        <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
            <button style={small} onClick={() => { setGame('cards'); deal(); }}>17 und 4</button>
            <button style={small} onClick={() => { setGame('nail'); startNail(); }}>Nageln</button>
            <button style={small} onClick={() => { setGame('darts'); startDarts(); }}>Darts</button>
        </div>
    );
    const stage = { position: 'fixed', inset: 0, zIndex: 20, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: '5vh', boxSizing: 'border-box', pointerEvents: 'none' };   // unten am Tisch – das Fenster bleibt frei
    if (game === 'cards' && cards) return (
        <><HutScene /><div style={stage}><div style={panel}>
            <div style={label}>Stammtisch · 17 und 4</div>
            <div style={{ margin: '10px 0 4px' }}><span style={{ ...label, marginRight: 8 }}>Wirt</span>{cards.host.map((c, i) => <PlayCard key={i} c={c} />)}{!cards.done && <PlayCard c={{}} hidden />}</div>
            <div style={{ margin: '6px 0 10px' }}><span style={{ ...label, marginRight: 8 }}>Du · {cardSum(cards.me)}</span>{cards.me.map((c, i) => <PlayCard key={i} c={c} />)}</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.4, minHeight: 34 }}>{cards.text}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
                {!cards.done ? (<><button style={small} onClick={hit}>Karte</button><button style={small} onClick={() => finish(cards.me, cards.host)}>Bleiben</button></>)
                             : (<button style={small} onClick={deal}>Noch eine Runde</button>)}
                <button style={{ ...small, opacity: 0.8 }} onClick={() => setGame(null)}>Aufhören</button>
            </div>
        </div></div></>
    );
    if (game === 'nail' && nail) return (
        <><HutScene /><div style={stage}><div style={panel}>
            <div style={label}>Stammtisch · Nageln</div>
            <div style={{ position: 'relative', height: 16, margin: '14px 6px 6px', borderRadius: 8, background: 'rgba(232,238,246,0.12)' }}>
                <div style={{ position: 'absolute', left: '42%', width: '16%', top: 0, bottom: 0, background: 'rgba(134,239,172,0.45)', borderRadius: 4 }} />
                <div style={{ position: 'absolute', left: `calc(${50 + nail.pos * 46}% - 3px)`, top: -4, width: 6, height: 24, borderRadius: 3, background: '#fcd34d' }} />
            </div>
            <div style={{ height: 8, margin: '10px 6px', borderRadius: 4, background: 'rgba(232,238,246,0.12)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, nail.depth)}%`, height: '100%', background: '#e8eef6' }} />
            </div>
            <div style={{ ...label, marginBottom: 6 }}>Nagel {Math.min(100, Math.round(nail.depth))} % · Schlag {Math.min(3, nail.hits + (nail.done ? 0 : 1))} von 3</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.4, minHeight: 34 }}>{nail.text}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
                {!nail.done ? <button style={{ ...small, padding: '12px 26px', border: '1px solid rgba(252,211,77,0.75)' }} onPointerDown={strike}>Schlag!</button>
                            : <button style={small} onClick={startNail}>Noch einmal</button>}
                <button style={{ ...small, opacity: 0.8 }} onClick={() => setGame(null)}>Aufhören</button>
            </div>
        </div></div></>
    );
    if (game === 'darts' && darts) return (
        <><HutScene /><div style={stage}><div style={panel}>
            <div style={label}>Stammtisch · Darts</div>
            <svg viewBox="-112 -112 224 224" style={{ width: compact ? 'min(64vw, 230px)' : 230, height: 'auto', margin: '8px auto 4px', display: 'block' }}>
                <DartBoard />
                {darts.hits.map((h, i) => (<g key={i}><circle cx={h.x} cy={h.y} r="3.2" fill="#fcd34d" stroke="#1b1b1b" strokeWidth="1" /><line x1={h.x} y1={h.y} x2={h.x + 7} y2={h.y - 9} stroke="#fcd34d" strokeWidth="1.6" /></g>))}
                {!darts.done && (<g stroke="#ffffff" strokeWidth="1.4" fill="none" opacity="0.95"><circle cx={darts.aim.x} cy={darts.aim.y} r="6" /><line x1={darts.aim.x - 10} y1={darts.aim.y} x2={darts.aim.x + 10} y2={darts.aim.y} /><line x1={darts.aim.x} y1={darts.aim.y - 10} x2={darts.aim.x} y2={darts.aim.y + 10} /></g>)}
            </svg>
            <div style={{ ...label, marginBottom: 6 }}>Pfeil {Math.min(3, darts.hits.length + (darts.done ? 0 : 1))} von 3 · {darts.hits.reduce((a, h) => a + h.pts, 0)} Punkte</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.4, minHeight: 20 }}>{darts.text}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
                {!darts.done ? <button style={{ ...small, padding: '12px 26px', border: '1px solid rgba(252,211,77,0.75)' }} onPointerDown={throwDart}>Wurf!</button>
                             : <button style={small} onClick={startDarts}>Noch einmal</button>}
                <button style={{ ...small, opacity: 0.8 }} onClick={() => setGame(null)}>Aufhören</button>
            </div>
        </div></div></>
    );
    return null;
};

/** Anzeige und Steuerung beim Selbstfahren. */
/**
 * Wertungslauf auf einer Wettkampfstrecke: Countdown im Starthaus, „LOS“, und im Ziel die Ergebnistafel
 * (Zeit, Strafen, Medaille, Platz im Feld), während die Kamera um die Figur kreist.
 */
const RaceCard = ({ comp, touch, compact, onAgain, onEnd }) => {
    const s1 = (t) => t.toFixed(2).replace('.', ',');
    const cap = { fontSize: 10, fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#9aa0a8' };
    if (comp.ph === 'count' || comp.ph === 'ready') {
        const go = comp.ph === 'ready';
        return (
            <div style={{ position: 'fixed', left: 0, right: 0, top: '22%', zIndex: 26, pointerEvents: 'none', textAlign: 'center', color: '#e8eef6' }}>
                <div style={cap}>{comp.label} · Starthaus</div>
                <div key={go ? 'go' : comp.n} style={{ fontSize: compact ? 84 : 120, fontWeight: 900, lineHeight: 1.05, color: go ? '#86efac' : '#fcd34d', textShadow: '0 4px 24px rgba(0,0,0,0.55)', fontVariantNumeric: 'tabular-nums' }}>
                    {go ? 'LOS!' : comp.n || '·'}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textShadow: '0 2px 10px rgba(0,0,0,0.7)' }}>
                    {go ? (touch ? 'Bild antippen und halten = Start' : 'W drücken = Start') : 'Bereit machen …'}
                </div>
            </div>
        );
    }
    if (comp.ph === 'replay') {
        // Wiederholung der besten Momente: Breitbild-Balken, kleine Beschriftung
        const bar = { position: 'fixed', left: 0, right: 0, height: compact ? '7vh' : '10vh', background: '#000', zIndex: 26, pointerEvents: 'none' };
        return (
            <div className="mt-replay-ui" style={{ position: 'fixed', inset: 0, zIndex: 26, pointerEvents: 'none' }}>
                <style>{'.mt-replay > *:not(canvas):not(.mt-replay-ui){opacity:0 !important;pointer-events:none !important}'}</style>
                <div style={{ ...bar, top: 0 }} />
                <div style={{ ...bar, bottom: 0 }} />
                <div style={{ position: 'fixed', left: compact ? 14 : 28, top: compact ? 'calc(7vh + 10px)' : 'calc(10vh + 14px)', zIndex: 27, pointerEvents: 'none', color: '#e8eef6', textShadow: '0 2px 10px rgba(0,0,0,0.7)' }}>
                    <div style={{ ...cap, color: '#fcd34d' }}>Wiederholung · {comp.label}</div>
                    <div style={{ fontSize: compact ? 18 : 24, fontWeight: 900 }}>Die besten Momente{comp.clip ? ` · ${comp.clip.i}/${comp.clip.of}` : ''}</div>
                    {comp.clip && comp.clip.txt && <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.9 }}>{comp.clip.txt}</div>}
                </div>
                <div style={{ position: 'fixed', right: compact ? 14 : 28, bottom: compact ? 'calc(7vh + 10px)' : 'calc(10vh + 14px)', zIndex: 27, pointerEvents: 'none', ...cap, color: '#e8eef6', textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}>
                    {touch ? 'Antippen = überspringen' : 'Taste = überspringen'}
                </div>
            </div>
        );
    }
    const r = comp.res;
    if (comp.ph !== 'show' || !r) return null;
    const medalCol = { Gold: '#fcd34d', Silber: '#d5dbe3', Bronze: '#d99a5b' }[r.medal] || '#9aa0a8';
    return (
        <div style={{ position: 'fixed', ...(compact ? { left: '50%', transform: 'translateX(-50%)', bottom: `calc(12px + ${SAFE_B})` } : { right: 18, top: '50%', transform: 'translateY(-50%)' }), zIndex: 26, pointerEvents: 'auto',
            width: compact ? 'min(340px, calc(100vw - 20px))' : 380, padding: '14px 16px', borderRadius: 18, color: '#e8eef6', ...glass }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={cap}>{comp.label} · im Ziel</span>
                {r.best && <span style={{ ...cap, color: '#86efac' }}>neue Bestzeit</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, margin: '4px 0 8px' }}>
                <div style={{ fontSize: 44, fontWeight: 900, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{s1(r.t)}<span style={{ fontSize: 16, fontWeight: 700, marginLeft: 4 }}>s</span></div>
                <div style={{ flex: 1, textAlign: 'right' }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: r.place <= 3 ? medalCol : '#e8eef6' }}>Platz {r.place}<span style={{ fontSize: 12, fontWeight: 700, color: '#9aa0a8' }}> von {r.of}</span></div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: medalCol }}>{r.medal ? r.medal + '-Zeit' : 'keine Medaillenzeit'}{r.prize ? ` · +${r.prize.toLocaleString('de-DE')} €` : ''}</div>
                </div>
            </div>
            <div style={{ fontSize: 12, opacity: 0.85, lineHeight: 1.5 }}>
                {r.pen > 0 ? <>Fahrzeit {s1(r.raw)} s · <span style={{ color: '#fca5a5' }}>{r.miss} {r.miss === 1 ? 'Tor' : 'Tore'} verpasst, +{s1(r.pen)} s</span></> : <span style={{ color: '#86efac' }}>Alle {r.gates} Tore sauber</span>}
                {' · '}{r.place > 1 ? `${s1(r.gap)} s hinter der Spitze` : r.lead ? `${s1(r.lead)} s Vorsprung` : ''}
                {r.react > 0 ? ` · Start nach ${s1(r.react)} s` : ''}
            </div>
            <div style={{ margin: '8px 0 10px', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 6 }}>
                {(compact ? r.rows.filter(w => w.p === 1 || Math.abs(w.p - r.place) <= 1) : r.rows).map((w, i, rows) => (
                    <div key={w.p} style={{ display: 'flex', gap: 8, fontSize: 12.5, padding: '2px 0', fontWeight: w.me ? 800 : 500, color: w.me ? '#fcd34d' : '#e8eef6',
                        borderTop: i > 0 && w.p - rows[i - 1].p > 1 ? '1px dashed rgba(255,255,255,0.18)' : 'none' }}>
                        <span style={{ width: 22, textAlign: 'right', opacity: 0.7 }}>{w.p}.</span>
                        <span style={{ flex: 1, textAlign: 'left' }}>{w.n}</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{s1(w.t)}</span>
                    </div>
                ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={onAgain} style={{ ...btn, flex: 1, border: '1px solid rgba(252,211,77,0.75)' }}>Noch einmal</button>
                <button onClick={onEnd} style={{ ...btn, flex: 1 }}>Weiterfahren</button>
            </div>
        </div>
    );
};
const SkiHud = ({ ski, touch, compact, onStop, onLift, onHut, onSound, onCam, onCatCtl, onInput, onShoot, onFire, onGlide, onCat, onScore, onRace, onRaceEnd, onBia }) => {
    const musicOn = useMusic().on;
    // Zwei Lenktasten: eine = lenken, beide zugleich = bremsen
    const held = useRef({ l: false, r: false });
    const hold = (k, v) => {
        held.current[k] = v;
        const { l, r } = held.current;
        onInput({ left: l && !r, right: r && !l, brake: l && r });
    };
    const aim = ski.shooting;
    const steering = touch && !ski.riding && !ski.resting && !aim;
    // Puls: beim Langlauf, am Schießstand und solange er merklich über der Ruhe liegt
    const hasPower = typeof ski.power === 'number';
    // Puls: nur beim Langlauf und am Schießstand – sonst spielt er keine Rolle
    const showPulse = ski.pulse > 0 && (aim || ski.nordic || hasPower);
    const pulseCol = ski.pulse >= 150 ? '#f87171' : ski.pulse >= 120 ? '#fcd34d' : '#e8eef6';
    return (
        <>
            <div style={{ position: 'fixed', zIndex: 21, top: `calc(${compact ? 8 : 14}px + ${SAFE_T})`, left: `calc(${compact ? 8 : 14}px + ${SAFE_L})` }}>
                <button onClick={onStop} style={{ ...btn, display: 'flex', alignItems: 'center', gap: 6 }} title="Zurück zum Bauen (Esc)">
                    <Ico name="back" size={12} /> Beenden
                </button>
            </div>
            <div style={{ position: 'fixed', zIndex: 21, top: `calc(${compact ? 8 : 14}px + ${SAFE_T})`, right: `calc(${compact ? 8 : 14}px + ${SAFE_R})` }}>
                {ski.cam && !ski.shooting && (
                    <button onClick={onCam} style={{ ...btn, marginRight: 6 }} title="Kameraperspektive wechseln (Taste C)">
                        Kamera · {ski.cam}
                    </button>
                )}
                <button onClick={() => music.setOn(!music.on())} style={{ ...btn, marginRight: 6, opacity: musicOn ? 1 : 0.6 }} title="Musik ein- oder ausschalten">
                    Musik {musicOn ? 'an' : 'aus'}
                </button>
                <button onClick={() => onSound(!ski.sound)} style={{ ...btn, opacity: ski.sound ? 1 : 0.6 }} title="Ton ein- oder ausschalten">
                    Ton {ski.sound ? 'an' : 'aus'}
                </button>
            </div>
            {aim && (
                <>
                    {/* Visier: Diopterring in der Bildmitte, außen abgedunkelt. Das Bild dahinter schwankt mit dem Puls. */}
                    <div style={{ position: 'fixed', inset: 0, zIndex: 19, pointerEvents: 'none',
                                  background: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 0, rgba(0,0,0,0) 20vmin, rgba(6,9,14,0.42) 30vmin, rgba(6,9,14,0.74) 50vmin)' }} />
                    <div style={{ position: 'fixed', zIndex: 19, left: '50%', top: '50%', width: `${(aim.ring * 100).toFixed(2)}vh`, height: `${(aim.ring * 100).toFixed(2)}vh`, transform: 'translate(-50%, -50%)',
                                  boxSizing: 'border-box', borderRadius: '50%', border: '0.5vmin solid rgba(8,10,14,0.92)', pointerEvents: 'none' }} />
                    <div style={{ position: 'fixed', zIndex: 19, left: '50%', top: '50%', width: 4, height: 4, marginLeft: -2, marginTop: -2,
                                  borderRadius: '50%', background: 'rgba(8,10,14,0.9)', pointerEvents: 'none' }} />
                </>
            )}
            {!ski.cabin && (
                <div style={{ position: 'fixed', zIndex: 20, top: `calc(${compact ? (aim || showPulse || ski.flying || ski.driving || ski.powder > 0 ? 54 : 8) : 14}px + ${SAFE_T})`, left: 0, right: 0,
                              display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
                    {/* am Handy rutscht die breitere Anzeige (Puls, Scheiben) unter die beiden Knöpfe */}
                    <div style={{ ...chip, color: '#e8eef6', display: 'flex', alignItems: 'baseline', gap: 6 }}>
                        {!aim && <span style={{ fontSize: 19, fontWeight: 700, minWidth: 34, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{ski.kmh}</span>}
                        {!aim && <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8' }}>km/h</span>}
                        {aim && (
                            <span style={{ display: 'inline-flex', gap: 5, alignSelf: 'center', marginRight: 4 }}>
                                {aim.marks.map((hit, i) => (
                                    <i key={i} style={{ width: 11, height: 11, borderRadius: '50%', boxSizing: 'border-box',
                                                        background: hit ? '#f2f4f7' : '#14171b', border: '1.5px solid rgba(232,238,246,0.7)' }} />
                                ))}
                            </span>
                        )}
                        {aim && <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8' }}>{aim.left} Schuss</span>}
                        {ski.flying && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: '#c8ccd2', fontVariantNumeric: 'tabular-nums' }}>{ski.flying.alt} m über Grund</span>}
                        {ski.flying?.wind && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: ski.flying.wind.gust ? '#fcd34d' : '#c8ccd2', fontVariantNumeric: 'tabular-nums' }}>{ski.flying.wind.gust ? 'Bö · ' : ''}{ski.flying.wind.from} {ski.flying.wind.kmh} km/h</span>}
                        {ski.powder > 0 && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: '#c8ccd2', fontVariantNumeric: 'tabular-nums' }}>Tiefschnee {ski.powder} cm</span>}
                        {ski.carve && ski.kmh > 14 && (ski.carve.q > 0.3 || ski.carve.skid > 0.25 || ski.carve.flut > 0.4) && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, fontVariantNumeric: 'tabular-nums', color: ski.carve.q > 0.3 ? '#86efac' : '#fcd34d' }}>{ski.carve.power ? `Power Carve · ${ski.carve.r} m` : ski.carve.q > 0.3 ? `Carving · ${ski.carve.r} m` : ski.carve.skid > 0.25 ? 'rutscht – Bogen zu eng' : 'unruhig – Bogen zu weit'}</span>}
                        {ski.driving && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: '#c8ccd2' }}>{ski.driving}</span>}
                        {ski.heli && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: ski.heli.low ? '#86efac' : '#e8eef6', fontVariantNumeric: 'tabular-nums' }}>Höhe {ski.heli.alt} m</span>}
                        {typeof ski.load === 'number' && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: ski.load > 5 ? '#e8eef6' : '#9aa0a8', fontVariantNumeric: 'tabular-nums' }}>Schild {ski.load} %</span>}
                        {ski.tour && (
                            <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: ski.tour.guide?.home ? '#86efac' : '#93c5fd', fontVariantNumeric: 'tabular-nums' }}>
                                {ski.tour.guide?.home ? 'Heliport' : `Wegpunkt ${Math.min(ski.tour.i + 1, ski.tour.n)}/${ski.tour.n}`}{ski.tour.guide ? ` ${ski.tour.guide.arrow} ${ski.tour.guide.m} m` : ''}
                            </span>
                        )}
                        {ski.rescue && (
                            <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: ski.rescue.carry ? '#86efac' : ski.rescue.waiting ? '#fcd34d' : '#9aa0a8', fontVariantNumeric: 'tabular-nums' }}>
                                {ski.rescue.carry ? 'Verletzter an Bord · Station' : ski.rescue.waiting ? `${ski.rescue.waiting} ${ski.rescue.waiting === 1 ? 'Verletzter wartet' : 'Verletzte warten'}` : 'kein Notfall'}
                                {ski.rescue.guide ? ` ${ski.rescue.guide.arrow} ${ski.rescue.guide.m} m` : ''}
                            </span>
                        )}
                        {hasPower && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginLeft: 10, alignSelf: 'center' }}>
                                <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: ski.spent ? '#f87171' : '#9aa0a8' }}>{ski.spent ? 'Erschöpft' : 'Kraft'}</span>
                                <span style={{ display: 'inline-flex', gap: 2 }}>
                                    {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
                                        <i key={i} style={{ width: 5, height: 12, borderRadius: 1,
                                                            background: ski.power * 8 > i + 0.3 ? (i >= 6 ? '#f87171' : i >= 4 ? '#fcd34d' : '#e8eef6') : 'rgba(232,238,246,0.16)' }} />
                                    ))}
                                </span>
                            </span>
                        )}
                        {showPulse && (
                            <>
                                <span style={{ fontSize: 13, marginLeft: 10, color: pulseCol, alignSelf: 'center' }}>♥</span>
                                <span style={{ fontSize: 16, fontWeight: 700, minWidth: 30, textAlign: 'right', color: pulseCol, fontVariantNumeric: 'tabular-nums' }}>{ski.pulse}</span>
                                <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#9aa0a8' }}>Puls</span>
                            </>
                        )}
                        {ski.score > 0 && <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 10, color: '#c8ccd2', fontVariantNumeric: 'tabular-nums' }}>{ski.score.toLocaleString('de-DE')} P</span>}
                        {ski.timer && <span style={{ fontSize: 15, fontWeight: 700, marginLeft: 10, color: '#fcd34d', fontVariantNumeric: 'tabular-nums' }}>{ski.timer}</span>}
                        {ski.bia && (
                            <span style={{ fontSize: 11.5, fontWeight: 700, marginLeft: 8, color: '#e8eef6', fontVariantNumeric: 'tabular-nums' }}>
                                {ski.bia.ph === 'pen' ? `Strafrunde · noch ${ski.bia.pens}` : ski.bia.ph === 'shoot' ? 'Schießen' : `Runde ${ski.bia.lap}/${ski.bia.laps}`}{ski.bia.miss ? ` · ${ski.bia.miss} Fehler` : ''}
                            </span>
                        )}
                        {ski.race && ski.race.gates > 0 && (
                            <span style={{ fontSize: 11.5, fontWeight: 700, marginLeft: 8, color: '#e8eef6', fontVariantNumeric: 'tabular-nums' }}>
                                Tor {ski.race.gate}/{ski.race.gates}
                                {ski.race.pen > 0 && <span style={{ color: '#fca5a5' }}> · +{ski.race.pen.toFixed(1).replace('.', ',')} s</span>}
                                {ski.race.gold != null && <span style={{ color: '#9aa0a8', fontWeight: 600 }}> · Gold {ski.race.gold.toFixed(1).replace('.', ',')} · Silber {ski.race.silver.toFixed(1).replace('.', ',')} · Bronze {ski.race.bronze.toFixed(1).replace('.', ',')}</span>}
                            </span>
                        )}
                    </div>
                </div>
            )}
            <div style={{ position: 'fixed', zIndex: 21, left: 0, right: 0, bottom: `calc(20px + ${SAFE_B})`, boxSizing: 'border-box',
                          padding: steering ? '0 calc(min(31vw, 190px) + 24px)' : `0 calc(8px + ${SAFE_R}) 0 calc(8px + ${SAFE_L})`,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, pointerEvents: 'none', textAlign: 'center' }}>
                {ski.hint && <div style={{ ...chip, color: '#fcd34d', fontSize: 12 }}>{ski.hint}</div>}
                {ski.riding && (
                    <div style={{ ...chip, color: '#e8eef6', fontSize: 12 }}>
                        {ski.waiting ? `${ski.riding} · gleich geht es los`
                            : ski.look ? `${ski.riding} · ${touch ? 'wischen' : 'mit der Maus ziehen'} zum Umsehen`
                            : `Bergfahrt · ${ski.riding}`}
                    </div>
                )}
                {ski.resting && (
                    <>
                        <HutGames onScore={onScore} compact={compact} />
                        <div style={{ ...chip, color: '#e8eef6', fontSize: 12 }}>Einkehr · {ski.resting} · {touch ? 'wischen' : 'mit der Maus ziehen'} zum Umsehen</div>
                        <button onClick={onHut} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                            Weiterfahren{touch ? '' : ' (E)'}
                        </button>
                    </>
                )}
                {aim && !aim.done && (
                    <div style={{ display: 'flex', gap: 10, pointerEvents: 'auto' }}>
                        <button onClick={onShoot} style={{ ...btn, padding: '14px 18px' }}>Fertig{touch ? '' : ' (B)'}</button>
                        <button onClick={onFire} style={{ ...btn, padding: '14px 34px', fontWeight: 700, border: '1px solid rgba(252,211,77,0.75)' }}>
                            Schuss{touch ? '' : ' (Leertaste)'}
                        </button>
                    </div>
                )}
                {(ski.cat || ski.driving) && (
                    <button onClick={onCat} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        {ski.driving ? 'Aussteigen' : ski.cat === 'tour' ? 'Rundflug fliegen' : ski.cat === 'heli' ? 'Rettungsheli fliegen' : ski.cat === 'sled' ? 'Skidoo fahren' : ski.cat === 'car' ? 'Auto fahren' : 'Pistenraupe fahren'}{touch ? '' : ' (P)'}
                    </button>
                )}
                {ski.raceOffer && !ski.launch && !ski.hillOffer && (
                    <button onClick={onRace} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        {ski.raceOffer} fahren · ins Starthaus{touch ? '' : ' (G)'}
                    </button>
                )}
                {ski.hillOffer && !ski.launch && (
                    <button onClick={onGlide} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        Auf die Schanze{touch ? '' : ' (G)'}
                    </button>
                )}
                {ski.launch && (
                    <button onClick={onGlide} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        Gleitschirm starten{touch ? '' : ' (G)'}
                    </button>
                )}
                {ski.biaOffer && (
                    <button onClick={onBia} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        Biathlon-Lauf starten
                    </button>
                )}
                {ski.range && (
                    <button onClick={onShoot} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        Schießstand · anlegen{touch ? '' : ' (B)'}
                    </button>
                )}
                {ski.hut && (
                    <button onClick={onHut} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        Einkehren · {ski.hut}{touch ? '' : ' (E)'}
                    </button>
                )}
                {ski.lift && (
                    <button onClick={onLift} style={{ ...btn, pointerEvents: 'auto', padding: '12px 18px', border: '1px solid rgba(252,211,77,0.75)' }}>
                        {ski.lift} nach oben{touch ? '' : ' (L)'}
                    </button>
                )}
                {!ski.riding && !ski.resting && !aim && !ski.hint && (touch ? ski.kmh < 4 : true) && (
                    <div style={{ ...chip, color: '#c8ccd2', fontSize: 11.5, lineHeight: 1.45 }}>
                        {ski.heli
                            ? (touch ? 'Bild halten = fliegen · Seitentasten drehen · ▲ ▼ steigen und sinken' : 'W fliegen · A / D drehen · S bremsen · R steigen · F sinken · P aussteigen (am Boden)')
                            : ski.driving
                            ? (touch ? 'Bild halten = Gas · Seitentasten lenken · beide = bremsen, dann rückwärts' : 'W Gas · A / D lenken · S bremsen, dann rückwärts · P aussteigen')
                            : ski.flying
                            ? (touch ? 'Lange einlenken = Steilspirale · links–rechts im Takt = Wingover · schnell, dann bremsen = Looping' : 'A / D lenken · lange halten = Steilspirale · im Takt wechseln = Wingover · W, dann S = Looping')
                            : hasPower
                            ? (touch ? 'Loipe: rechte Taste = mehr Kraft · linke = weniger · gelenkt wird von selbst' : 'Loipe: W = mehr Kraft · S = weniger · gelenkt wird von selbst')
                            : ski.ice
                            ? (touch ? 'Eisbahn: Bild halten = laufen · beide Tasten = Sprung, am Puck = Schuss' : 'Eisbahn: W laufen · A / D lenken · S = Sprung, am Puck = Schuss')
                            : ski.nordic
                            ? (touch ? 'Loipe: Bild gedrückt halten = Skatingschritt · Seitentasten lenken' : 'Loipe: W halten = Skatingschritt · A / D lenken · S bremsen')
                            : touch ? 'Seitentasten lenken · beide zugleich bremsen, kurz antippen = Hüpfer (mit gehaltener Taste = Trick) · Bild gedrückt halten: Schuss und gehen'
                               : 'A / D oder ← / → lenken · W Schuss und gehen · S bremsen · S antippen = Hüpfer, mit A / D / W gehalten = Trick · Esc beenden'}
                    </div>
                )}
            </div>
            {steering && <SteerPad side="left" onHold={(v) => hold('l', v)} />}
            {steering && <SteerPad side="right" onHold={(v) => hold('r', v)} />}
            {touch && ski.heli && <HeliPad onInput={onInput} />}
            {ski.catCtl && <CatPad ctl={ski.catCtl} onCtl={onCatCtl} touch={touch} />}
            {ski.comp && <RaceCard comp={ski.comp} touch={touch} compact={compact} onAgain={onRace} onEnd={onRaceEnd} />}
        </>
    );
};

/**
 * Land-Menü: das Gebiet als kleines Raster. Eigene Stücke grün, kaufbare (an eigenes Land grenzend) gelb mit Preis.
 * Antippen zeigt das Stück im Gelände (die Kamera fliegt hin), „Kaufen" erwirbt es.
 */
const LandPanel = ({ land, money, fmt, compact, onPick, onBuy, onClose }) => {
    const [sel, setSel] = useState(-1);
    const cvRef = useRef(null);
    // Karte der Grundstücke: jedes Stück eine Fläche (grün = eigenes, gelb = kaufbar, grau = noch nicht erreichbar),
    // das gewählte heller, dunkle Linien an den Grenzen
    useEffect(() => {
        const cv = cvRef.current;
        if (!cv || !land || !land.map) return;
        const N = land.mapN, ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
        for (let i = 0; i < N * N; i++) {
            const id = land.map[i], x = i % N, y = (i / N) | 0;
            const edge = (x + 1 < N && land.map[i + 1] !== id) || (y + 1 < N && land.map[i + N] !== id);
            let c = land.owned[id] ? [58, 160, 92] : land.buyable[id] ? [214, 172, 40] : [86, 94, 106];
            if (id === sel) c = c.map(v => Math.min(255, v + 60));
            if (edge) c = c.map(v => v * 0.45);
            img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 235;
        }
        ctx.putImageData(img, 0, 0);
    }, [land, sel]);
    if (!land) return null;
    const pick = (e) => {
        const r = e.currentTarget.getBoundingClientRect(), N = land.mapN;
        const x = Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N))), y = Math.max(0, Math.min(N - 1, Math.floor((e.clientY - r.top) / r.height * N)));
        const id = land.map[y * N + x];
        setSel(id); onPick(id);
    };
    const price = sel >= 0 ? land.prices[sel] : 0;
    const canBuy = sel >= 0 && land.buyable[sel] && money >= price;
    return (
        <div style={{ position: 'fixed', top: `calc(${compact ? 56 : 64}px + ${SAFE_T})`, left: `calc(${compact ? 8 : 100}px + ${SAFE_L})`, zIndex: 30,
            width: compact ? 'min(300px, calc(100vw - 16px))' : 300, padding: 14, borderRadius: 16, color: '#e8eef6', ...glass }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase' }}>Land</span>
                <button onClick={onClose} title="Schließen" style={{ background: 'none', border: 'none', color: '#e8eef6', fontSize: 18, cursor: 'pointer', padding: '0 4px' }}>×</button>
            </div>
            <canvas ref={cvRef} width={land.mapN} height={land.mapN} onClick={pick}
                    style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 10, cursor: 'pointer', display: 'block', border: '1px solid rgba(255,255,255,0.18)' }} />
            <div style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45, opacity: .92 }}>
                {land.all ? 'Das ganze Gebiet gehört dir.'
                    : sel < 0 ? 'Grün ist dein Gebiet – gelbe Pfähle im Gelände zeigen die Grenze. Die Stücke rundherum folgen dem Gelände und sind verschieden groß: tippe ein gelbes an, um es dir anzusehen.'
                    : land.owned[sel] ? 'Dieses Stück gehört dir bereits.'
                    : land.buyable[sel] ? <>Größe: <b>{land.sizes[sel]} %</b> eines mittleren Stücks · Preis: <b>{fmt(price)}</b>{money < price ? ' – dafür reicht das Geld noch nicht.' : ''}<br />Jedes weitere Stück wird teurer.</>
                    : 'Dieses Stück grenzt nicht an dein Gebiet. Kaufe zuerst ein Nachbarstück.'}
            </div>
            {sel >= 0 && land.buyable[sel] && (
                <button disabled={!canBuy} onClick={() => { if (onBuy(sel)) setSel(-1); }} style={{
                    marginTop: 10, width: '100%', padding: '10px 12px', borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: canBuy ? 'pointer' : 'default',
                    border: '1px solid rgba(255,255,255,0.25)', color: '#10141b', background: canBuy ? '#f7c81e' : 'rgba(255,255,255,0.25)', opacity: canBuy ? 1 : .6 }}>
                    Kaufen · {fmt(price)}
                </button>
            )}
        </div>
    );
};

/** Bildqualität wählen: selbst regelnd oder eine feste Stufe. Zeigt, was die aktuelle Stufe mitbringt. */
/**
 * Kamerafahrt: Breitbild-Balken, Textzeile der Einstellung, kurzer Schwarzschnitt bei jedem Wechsel. Das übrige HUD
 * blendet die Klasse `mt-cine` an der Wurzel aus. Antippen oder Esc überspringt.
 */
const CINE_CSS = `
.mt-cine > *:not(canvas):not(.mt-cine-ui){opacity:0 !important;pointer-events:none !important}
.mt-cine-ui{position:fixed;inset:0;z-index:400;cursor:pointer;color:#e8eef6;-webkit-tap-highlight-color:transparent}
.mt-cine-bar{position:absolute;left:0;right:0;height:11vh;background:#000;animation:mt-cine-bar .7s ease both}
.mt-cine-bar.t{top:0;transform-origin:top}.mt-cine-bar.b{bottom:0;transform-origin:bottom}
@keyframes mt-cine-bar{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.mt-cine-vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 50%,rgba(0,0,0,0.42) 100%)}
.mt-cine-cut{position:absolute;inset:0;background:#000;animation:mt-cine-cut .9s ease both}
@keyframes mt-cine-cut{0%{opacity:1}100%{opacity:0}}
.mt-cine-txt{position:absolute;left:0;right:0;bottom:16vh;text-align:center;padding:0 24px;text-shadow:0 2px 18px rgba(0,0,0,0.95);animation:mt-cine-txt var(--secs) ease both}
@keyframes mt-cine-txt{0%{opacity:0;transform:translateY(8px)}16%{opacity:1;transform:none}84%{opacity:1}100%{opacity:0}}
.mt-cine-h{font-size:clamp(16px,2.4vw,28px);font-weight:300;letter-spacing:0.16em}
.mt-cine-s{margin-top:8px;font-size:11px;font-weight:700;letter-spacing:0.3em;text-transform:uppercase;color:#c8d2de}
@keyframes mt-cine-say{0%{opacity:0;transform:translateY(10px)}8%{opacity:1;transform:none}92%{opacity:1}100%{opacity:0}}
.mt-cine-say{position:absolute;left:50%;bottom:14vh;width:min(720px,calc(100vw - 28px));margin-left:calc(min(720px,calc(100vw - 28px)) / -2);box-sizing:border-box;display:flex;align-items:center;gap:14px;
 padding:12px 16px 12px 12px;border-radius:20px;background:rgba(8,12,20,0.78);box-shadow:inset 0 0 0 1px rgba(255,255,255,0.12);text-align:left;animation:mt-cine-say var(--secs) ease both}
.mt-cine-say img{flex:none;width:clamp(64px,11vw,96px);height:clamp(64px,11vw,96px);border-radius:50%;object-fit:cover;background:rgba(255,255,255,0.12);box-shadow:0 0 0 2px #f7c81e}
.mt-cine-who{font-size:10px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:#f7c81e;margin-bottom:5px}
.mt-cine-line{font-size:clamp(13px,1.6vw,16px);line-height:1.45}
@keyframes mt-cine-tile{from{opacity:0;transform:translateY(14px) scale(0.92)}to{opacity:1;transform:none}}
.mt-cine-new{position:absolute;left:0;right:0;top:15vh;display:flex;flex-wrap:wrap;justify-content:center;gap:10px;padding:0 14px;animation:mt-cine-say var(--secs) ease both}
.mt-cine-tile{position:relative;width:clamp(86px,12vw,118px);padding:10px 8px 9px;border-radius:16px;background:rgba(8,12,20,0.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,0.12);display:flex;flex-direction:column;align-items:center;gap:6px;opacity:0;animation:mt-cine-tile 0.6s ease forwards}
.mt-cine-newh{flex:0 0 100%;text-align:center;font-size:10px;font-weight:800;letter-spacing:0.3em;text-transform:uppercase;color:#f7c81e;text-shadow:0 1px 6px rgba(0,0,0,0.7)}
.mt-cine-tile span{display:none;font-size:34px;line-height:1.5}
.mt-cine-tile img{position:relative;width:clamp(48px,7vw,68px);height:clamp(48px,7vw,68px);object-fit:contain}
.mt-cine-tile b{font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:center;line-height:1.25}
.mt-cine-skip{position:absolute;right:20px;bottom:calc(3.4vh + env(safe-area-inset-bottom,0px));font-size:10px;font-weight:700;letter-spacing:0.28em;text-transform:uppercase;color:rgba(232,238,246,0.6)}
`;
const HELLO = { mittelgebirge: 'Grüß dich', vorland: 'Servus', schweiz: 'Grüezi', frankreich: 'Salut', alpen: 'Servus', italien: 'Ciao', norwegen: 'Hei', rockies: 'Howdy',
    kanada: 'Hey', anden: 'Hola', japan: 'Konnichiwa' };
/**
 * Was die Betriebsleitung bei der Ankunft sagt – je Einstellung ein Absatz: Begrüßung mit Fakten zum Gebiet (Gipfel und
 * Höhen aus der Szene, Text des Levels), dann Gelände, zuletzt die Aufgaben. `map` = api.getMap().
 */
// Gebiete, in denen nichts Neues freigeschaltet wird: Werkzeuge, die für die Aufgaben dort zählen (Schlüssel aus dem Baumenü)
const FOCUS = {
    mittelgebirge: ['tbar', 'piste', 'ticket', 'huette'],
    alpen: ['medical', 'biathlon', 'bergrest', 'liftmega'],
    rockies: ['liftmega', 'funpark', 'medical', 'piste_xw'],
    kanada: ['paraglide', 'eisbahn', 'racecourse', 'hotel_resort'],
    anden: ['liftrack2', 'lifttramxl', 'paraglide', 'hotel_lux'],
    japan: ['hotel_mega', 'hospital', 'halfpipe', 'therme']
};
const arrivalBrief = (level, map) => {
    const who = radioPerson(level, 'boss'), pk = map?.peaks?.[0], vil = map?.villages?.find(v => v.main) || map?.villages?.[0];
    const base = level?.terrain?.baseAltitude, objs = level?.objectives || [];
    const first = objs.slice(0, 4).map(objectiveLabel);
    const N = map ? map.lc.length : 0; let ice = 0, wood = 0;
    for (let i = 0; i < N; i++) { const c = map.lc[i]; if (c === 8) ice++; else if (c === 1 || c === 5 || c === 6) wood++; }
    const land = [];
    if (pk && base) land.push(`Vom Ort bis zum Gipfel sind es rund ${Math.round((pk.alt - base) / 50) * 50} Höhenmeter.`);
    if (N && ice / N > 0.04) land.push('Oben liegt ein Gletscher – dort hält der Schnee die ganze Saison.');
    if (N && wood / N > 0.3) land.push('Viel Wald: für Pisten und Bodenlifte wird gerodet.');
    else if (N && wood / N < 0.1) land.push('Kaum Wald, viel freies Gelände für breite Pisten.');
    if (map?.villages?.length > 1) land.push(`${map.villages.length} Orte liegen im Gebiet – jeder braucht seine Kasse.`);
    // Was in diesem Gebiet zum ersten Mal gebaut werden kann (je Gruppe nur ein Eintrag), mit Bild aus dem Baumenü
    const fresh = [], seen = new Set();
    if (Number.isInteger(level?.index) && level.index > 0 && !level.isSandbox) for (const cat of CATEGORIES) for (const it of (cat.items || [])) {
        if ((UNLOCK[it.key] || 0) !== level.index) continue;
        const nm = it.group || it.name; if (!nm || seen.has(nm)) continue;
        seen.add(nm); fresh.push({ key: it.key, name: nm, icon: it.icon });
    }
    // Gebiete ohne eigene Neuheiten zeigen stattdessen, worauf es dort ankommt (`FOCUS`)
    const isNew = fresh.length > 0;
    if (!isNew && !level?.isSandbox) for (const cat of CATEGORIES) for (const it of (cat.items || [])) {
        if (!(FOCUS[level?.id] || []).includes(it.key)) continue;
        const nm = it.group || it.name; if (!nm || seen.has(nm)) continue;
        seen.add(nm); fresh.push({ key: it.key, name: nm, icon: it.icon });
    }
    const names = fresh.slice(0, 5).map(f => f.name);
    const hello = `${HELLO[level?.id] || 'Grüß dich'}, ich bin ${who.name}, deine Betriebsleitung. Willkommen in ${level?.name || 'unserem Gebiet'}${level?.country ? ', ' + level.country : ''}.`
        + (level?.story ? ` ${level.story.plot}` : level?.tagline ? ` ${level.tagline}` : '');
    const facts = (pk ? `Höchster Punkt ist ${pk.name === 'Dom' ? 'der Dom' : pk.name.startsWith('Gipfel') ? 'der Hauptgipfel' : pk.name} mit ${pk.alt.toLocaleString('de-DE')} m` + (vil && base ? `, ${vil.name} liegt auf ${base.toLocaleString('de-DE')} m. ` : '. ') : '')
        + (level?.description ? level.description.split('. ')[0].replace(/\.$/, '') + '. ' : '') + (fresh.length ? land[0] || '' : '');
    const news = isNew
        ? `So kann es hier bald aussehen. Neu in diesem Gebiet: ${names.join(', ')}${fresh.length > names.length ? ` und ${fresh.length - names.length} weitere` : ''}. Du findest alles im Baumenü.`
        : fresh.length ? `So kann es hier bald aussehen. Darauf kommt es hier an: ${names.join(', ')}. ${land.slice(1, 3).join(' ')}`.trim()
        : land.slice(0, 3).join(' ') || 'Schau dir das Gelände in Ruhe an, bevor du baust.';
    const tasks = level?.story ? `Dein Auftrag: ${level.story.brief} Alle Ziele stehen oben rechts${objs.some(o => o.type === 'comp_join') ? ' – der Verband meldet sich per Funk, sobald Bahn und Piste laufen.' : '.'}`
        : objs.length ? `Deine Aufgaben: ${first.join(' · ')}${objs.length > first.length ? ` – und ${objs.length - first.length} weitere, sie stehen oben rechts.` : '.'} Fang mit einer Bahn, einer Piste und einer Kasse an.`
        : 'Hier gibt es keine Vorgaben – bau, was dir gefällt. Fang mit einer Bahn, einer Piste und einer Kasse an.';
    // Reihenfolge wie die Einstellungen der Szene `arrival`; ohne Figur im Bild (n = 3) rücken Gruß und Fakten zusammen
    return { who, fresh: fresh.slice(0, 6), head: isNew ? 'Neu in diesem Gebiet' : 'Darauf kommt es hier an', lines4: [hello, facts, news, tasks], lines3: [hello + ' ' + facts, news, tasks] };
};
function CineOverlay({ cine, onSkip, brief }) {
    const say = brief ? ((cine.n === 4 ? brief.lines4 : brief.lines3)[cine.i] || null) : null;
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') onSkip(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onSkip]);
    return (
        <div className="mt-cine-ui" onClick={onSkip} role="presentation">
            <style>{CINE_CSS}</style>
            <div className="mt-cine-vig" />
            <div key={'c' + cine.i} className="mt-cine-cut" />
            <div className="mt-cine-bar t" /><div className="mt-cine-bar b" />
            {say && brief.fresh.length > 0 && cine.i === cine.n - 2 && (
                <div key="new" className="mt-cine-new" style={{ '--secs': cine.secs + 's' }}>
                    <div className="mt-cine-newh">{brief.head}</div>
                    {brief.fresh.map((f, k) => (
                        <div key={f.key} className="mt-cine-tile" style={{ animationDelay: (0.5 + k * 0.35) + 's' }}>
                            <span>{f.icon}</span>
                            <img src={`${import.meta.env.BASE_URL || '/'}icons/${f.key}.png`} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.previousSibling.style.display = 'block'; }} />
                            <b>{f.name}</b>
                        </div>
                    ))}
                </div>
            )}
            {say ? (
                <div key={'s' + cine.i} className="mt-cine-say" style={{ '--secs': cine.secs + 's' }}>
                    <img src={`${import.meta.env.BASE_URL || '/'}icons/${brief.who.icon}.png`} alt="" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                    <div style={{ minWidth: 0 }}>
                        <div className="mt-cine-who">{brief.who.name} · {brief.who.role}</div>
                        <div className="mt-cine-line">{say}</div>
                    </div>
                </div>
            ) : cine.text && (
                <div key={'t' + cine.i} className="mt-cine-txt" style={{ '--secs': cine.secs + 's' }}>
                    <div className="mt-cine-h">{cine.text}</div>
                    {cine.sub && <div className="mt-cine-s">{cine.sub}</div>}
                </div>
            )}
            <div className="mt-cine-skip">Überspringen</div>
        </div>
    );
}

const GFX_CHOICES = [
    { n: -1, name: 'Automatisch', sub: 'passt sich der Bildrate an' },
    { n: 1, name: 'Sparsam', sub: 'grob, einfache Schatten' },
    { n: 3, name: 'Mittel', sub: 'Oberflächen, Schneefahnen, Glättung' },
    { n: 5, name: 'Hoch', sub: 'dazu Glühen und Umgebungsverdeckung' },
    { n: 6, name: 'Maximal', sub: 'volle Auflösung' },
];
/** Musik: an/aus und Lautstärke (unabhängig vom Ton beim Selbstfahren). */
const useMusic = () => {
    const [m, setM] = useState({ on: music.on(), vol: music.vol() });
    useEffect(() => music.subscribe(setM), []);
    return m;
};

const World3D = ({ level, onExit, initialSave = null, onReady = null }) => {
    const canvasRef = useRef(null);
    const apiRef = useRef(null);
    const wonRef = useRef(false);        // Level geschafft? Steht mit im Spielstand.
    const vp = useViewport();
    const compact = vp.compact;          // Handy-Layout: Werkzeuge unten, Felder als Karten von unten
    const touch = vp.coarse;             // Bedienung mit dem Finger
    const narrow = vp.w < 560;           // Hochkant-Handy: Karten über die ganze Breite
    const [pendingAct, setPendingAct] = useState(null);   // angetippte, noch nicht bestätigte Aktion
    const [ski, setSki] = useState(null);                 // Selbst fahren: Tempo, Lift-Angebot … (null = aus)
    // Einmaliger Hinweis auf die Finger-Gesten
    const [gestureHelp, setGestureHelp] = useState(() => {
        try { return !localStorage.getItem('mt.touchHelp'); } catch { return true; }
    });
    const dismissGestureHelp = () => {
        setGestureHelp(false);
        try { localStorage.setItem('mt.touchHelp', '1'); } catch { /* privater Modus */ }
    };
    const [money, setMoney] = useState(level?.startingMoney || 2000000);
    const [active, setActive] = useState(null);      // aktives Item-key
    const [openCat, setOpenCat] = useState(null);    // geöffnete Kategorie
    const [stats, setStats] = useState(null);
    const bornRef = useRef(0);
    const [cine, setCine] = useState(null);       // laufende Kamerafahrt: { kind, i, n, text, sub, secs }
    const [won, setWon] = useState(false);
    const [wonDismissed, setWonDismissed] = useState(false);
    const [selInfo, setSelInfo] = useState(null);   // Infofeld für angeklicktes Objekt
    const [buildHint, setBuildHint] = useState('');  // Grund, warum es gerade nicht baubar ist
    const [land, setLand] = useState(null);             // Grundstücke { n, owned[], buyable[], price, all }
    const [landOpen, setLandOpen] = useState(false);
    const [brief, setBrief] = useState(null);        // Ansprache der Betriebsleitung zur Ankunftsfahrt
    const [mapData, setMapData] = useState(null);    // geöffneter Pistenplan (Momentaufnahme aus getMap)
    const [gfx, setGfx] = useState(null);               // Bildqualität { tier, fix, max }
    const closeLand = () => { setLandOpen(false); apiRef.current?.showLand?.(-1); };
    const [comp, setComp] = useState(null);             // anstehender Wettkampf { name, day, today, left, needs, prize, running }
    const [gameEvent, setGameEvent] = useState(null);   // laufendes Ereignis { name, goal, left }
    const [radioMsg, setRadioMsg] = useState(null);     // Funkspruch der Betriebsleitung { tone, text }
    const radioAt = useRef(0);
    const [toast, setToast] = useState('');
    // Funk, Teil zwei: ist länger nichts gemeldet worden, erinnert die Leitung an das nächste offene Ziel –
    // bevorzugt eines, das schon in Reichweite ist – und meldet sich, wenn eines geschafft ist.
    const statsRef = useRef(null);
    const doneRef = useRef(null);
    useEffect(() => {
        if (!level?.objectives?.length) return undefined;
        const say = (m) => { radioAt.current = Date.now(); setRadioMsg(m); clearTimeout(window.__radioT); window.__radioT = setTimeout(() => setRadioMsg(null), 11000); };
        const iv = setInterval(() => {
            const st = statsRef.current;
            if (!st) return;
            const res = level.objectives.map(o => ({ o, r: evaluateObjective(o, st) }));
            const done = res.filter(x => x.r.done).map(x => objectiveLabel(x.o));
            if (doneRef.current) {
                const fresh = done.filter(l => !doneRef.current.includes(l));
                const left = res.length - done.length;
                if (fresh.length && left > 0) { doneRef.current = done; music.stinger('goal'); say({ tone: 'good', text: `Ziel geschafft: ${fresh[0]}. Noch ${left} ${left === 1 ? 'Ziel' : 'Ziele'} bis zum nächsten Gebiet.` }); return; }
            }
            doneRef.current = done;
            if (Date.now() - radioAt.current < 75000) return;
            const open = res.filter(x => !x.r.done).sort((a, b) => b.r.pct - a.r.pct)[0];
            if (!open) return;
            const near = open.r.pct > 0.6;
            say({ tone: 'tip', text: `${near ? 'Fast geschafft' : 'Nächstes Ziel'}: ${objectiveLabel(open.o)} – Stand ${formatObjectiveValue(open.o, open.r.current)}.` });
        }, 9000);
        return () => clearInterval(iv);
    }, [level]);           // kurze Meldung (Diagnose), verschwindet nach 25 s
    const rvGoals = useReveal(false);
    // Aufgaben starten eingeklappt — sie öffnen sich nur per Klick aufs Symbol
    const [goalsOpen, setGoalsOpen] = useState(false); // Aufgaben-Panel auf/zu

    useEffect(() => {
        if (!canvasRef.current) return;
        // ===== SPIELFELD UND UMLAND =====
        // Erzeugt wird ein größeres Stück Gebirge (Gipfelgerüst nach dem echten Vorbild des
        // Gebiets); das Spielfeld ist dessen Mitte, je Seite um den Faktor 1,75 hochgerechnet.
        // Das Umland drumherum (world.outer, world.far) zeichnet die Szene als Fortsetzung.
        const t0 = performance.now();
        const world = buildLevelWorld(level, MASSIFS[level?.id]);
        const gridSize = world.gridSize;
        const t1 = performance.now();
        // Spielstände aus der Zeit, als jedes Gebiet mit Bahn und Abfahrt begann, behalten diese Startanlage
        const api = createScene3D(canvasRef.current, world, gridSize, level?.theme || {}, level || {}, { legacyStart: !!(initialSave && !initialSave.st) });
        if (import.meta.env.DEV) console.info(`[Welt] Landschaft ${Math.round(t1 - t0)} ms, Szene ${Math.round(performance.now() - t1)} ms`);
        apiRef.current = api;
        // Zwei Bilder abwarten, dann steht die Welt wirklich im Bild – erst dann geht der Ladebildschirm weg.
        if (onReady) requestAnimationFrame(() => requestAnimationFrame(() => onReady()));
        // Ankunft: ein neu begonnenes Gebiet stellt sich mit einer Kamerafahrt vor (nicht beim Fortsetzen)
        const direct = import.meta.env.DEV && new URLSearchParams(window.location.search).get('level') && !new URLSearchParams(window.location.search).get('cine');
        bornRef.current = performance.now();
        const cineT = !initialSave && !direct ? setTimeout(() => apiRef.current?.playCine?.('arrival'), 1400) : 0;
        if (import.meta.env.DEV) window.__mtApi = api;      // nur beim Entwickeln: Szene von der Konsole aus prüfen
        setMoney(api.getMoney());
        api.setOnMoney((m) => setMoney(m));
        api.setOnBuildDone(() => setActive(null));
        api.setOnBuildHint?.((h) => setBuildHint(h || ''));
        api.setOnEvent?.((e) => setGameEvent(e));
        api.setOnComp?.((c) => setComp(c));
        api.setOnLand?.((l) => setLand(l));
        api.setOnQuality?.((q) => setGfx(q));
        api.setOnCine?.((c) => { if (c && c.kind === 'arrival' && c.i === 0) setBrief(arrivalBrief(level, api.getMap?.())); setCine(c); if (c && c.i === 0 && c.tape) music.play(c.tape); });
        api.setOnRadio?.((m) => { radioAt.current = Date.now(); setRadioMsg(m); clearTimeout(window.__radioT); window.__radioT = setTimeout(() => setRadioMsg(null), 11000); });
        api.setOnToast?.((m) => { setToast(m); clearTimeout(window.__toastT); window.__toastT = setTimeout(() => setToast(''), 25000); });
        api.setOnSelect?.((info) => setSelInfo(info));
        api.setOnPending?.((p) => setPendingAct(p));
        api.setOnSki?.((info) => setSki(info));
        api.setOnStats((st) => {
            // die erste Bahn dieses Gebiets bekommt ihre Kamerafahrt (nur wenn sie jetzt gebaut wurde, nicht beim Laden)
            if (statsRef.current && (statsRef.current.liftCount || 0) === 0 && (st.liftCount || 0) === 1 && performance.now() - bornRef.current > 6000) setTimeout(() => apiRef.current?.playCine?.('firstLift'), 900);
            statsRef.current = st;
            setStats(st);
            if ((level?.objectives?.length > 0) && level.objectives.every(o => evaluateObjective(o, st).done)) {
                wonRef.current = true;
                setWon(prev => {
                    if (!prev) { setTimeout(() => music.stinger('win'), 200); setTimeout(() => apiRef.current?.playCine?.('victory'), 1600); }
                    if (!prev && level?.story?.outro && !level.isSandbox) setTimeout(() => { radioAt.current = Date.now(); setRadioMsg({ tone: 'good', who: 'boss', text: level.story.outro }); clearTimeout(window.__radioT); window.__radioT = setTimeout(() => setRadioMsg(null), 16000); }, 22000);
                    if (!prev && level?.id && !level.isSandbox) {
                        const before = loadProgress().completed.length;
                        markLevelCompleted(level.id);
                        const now = loadProgress().completed.length, got = now > before ? rewardsAt(now) : [];
                        if (got.length) setTimeout(() => { radioAt.current = Date.now(); setRadioMsg({ tone: 'good', who: 'boss', text: `Gebiet geschafft! Dafür gibt es neue Ausrüstung in der Garderobe: ${got.join(', ')}.` }); clearTimeout(window.__radioT); window.__radioT = setTimeout(() => setRadioMsg(null), 16000); }, 1500);
                    }
                    return true;
                });
            }
        });
        // ===== SPIELSTAND =====
        // Fortsetzen: das gespeicherte Skigebiet wieder aufbauen. Danach sichert das Spiel von
        // selbst – nach jeder Bauaktion, regelmäßig und beim Verlassen (Gerät und Konto).
        const saving = canSave(level);
        if (saving && initialSave) {
            const res = api.loadSave(initialSave);
            if (res.ok && initialSave.won) { wonRef.current = true; setWon(true); setWonDismissed(true); }   // nicht bei jedem Fortsetzen neu gratulieren
            if (res.ok && res.skipped > 0) {
                setToast(res.skipped === 1 ? 'Ein Bauwerk ließ sich nicht wiederherstellen.' : `${res.skipped} Bauwerke ließen sich nicht wiederherstellen.`);
                clearTimeout(window.__toastT); window.__toastT = setTimeout(() => setToast(''), 12000);
            }
            setMoney(api.getMoney());
        }
        const saver = saving ? createAutosave(level.id, () => ({ ...api.getSave(), won: wonRef.current })) : null;
        if (saver) api.setOnSaveChange(() => saver.changed());
        setStats(api.getStats());
        return () => {
            if (saver) { saver.flush(true); saver.dispose(); }
            clearTimeout(cineT); api.dispose(); apiRef.current = null;
        };
    }, [level, initialSave]);

    // ===== SELBST FAHREN =====
    const startSki = () => {
        setActive(null); setOpenCat(null); setSelInfo(null); setLiftSetup(null); setGoalsOpen(false);
        apiRef.current?.pickSki?.(true);
    };
    const stopSki = () => apiRef.current?.stopSki?.();
    const skiing = !!ski && !ski.picking;
    // ---- Musik: Stimmung aus dem Spielzustand (Gebiet, Tageszeit, Selbstfahren, Einkehr, Ereignisse) ----
    const moodRef = useRef({ day: 1, fall: 0 });
    useEffect(() => {
        const read = () => { const m = apiRef.current?.getMood?.(); if (m) { moodRef.current = m; music.set({ day: m.day }); } };
        read(); const id = setInterval(read, 2500); return () => clearInterval(id);
    }, []);
    const evKind = gameEvent?.kind || gameEvent?.id || '';
    useEffect(() => {
        const tense = /storm|avalanche|accident/.test(evKind);       // Schneefall allein zählt nicht mehr – sonst liefen die Stücke kaum
        if (!skiing) { music.set({ mode: 'build', level: level?.id || 'menu', intensity: 0, air: 0, crash: false, tense }); return; }
        const kmh = ski.kmh || 0, fly = !!ski.flying, veh = !!ski.driving;
        const I = ski.resting ? 0 : ski.riding ? 0.14 : ski.shooting ? 0.05 : fly ? 0.36 : Math.min(1, 0.16 + kmh / (veh ? 55 : 68));
        music.set({ mode: ski.resting ? 'hut' : 'ski', level: level?.id || 'menu', intensity: I, air: fly ? 0.45 : ski.air ? 1 : 0, crash: !!ski.crash, tense });
    }, [skiing, ski, level?.id, evKind]);
    const picking = !!ski?.picking;
    useEffect(() => {
        if (!skiing && !picking) return undefined;
        const onKey = (e) => {
            if (e.key === 'Escape') { if (picking) apiRef.current?.pickSki?.(false); else apiRef.current?.stopSki?.(); }
            else if (e.key.toLowerCase() === 'l') apiRef.current?.skiTakeLift?.();
            else if (e.key.toLowerCase() === 'e') apiRef.current?.skiToggleHut?.();
            else if (e.key.toLowerCase() === 'b') apiRef.current?.skiToggleShoot?.();
            else if (e.key.toLowerCase() === 'g') apiRef.current?.skiGlide?.();
            else if (e.key.toLowerCase() === 'p') apiRef.current?.skiCat?.();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [skiing, picking]);

    const applyTool = (item) => {
        const api = apiRef.current; if (!api) return;
        setBuildHint('');
        api.pickSki?.(false);
        // alles zurücksetzen
        api.setBuild(null); api.setDemolish(false); api.setLift(false); api.setPiste(false); api.setRoad?.(false); api.setTerra?.(null);
        if (item.tool === 'build') api.setBuild(item.key);
        else if (item.tool === 'lift') {
            // Nicht sofort bauen: erst Name und Lackierung abfragen
            setLiftMax(api.liftMaxMeters?.(item.kind) || 0);
            setLiftSetup({ kind: item.kind, key: item.key,
                           suggestion: api.suggestLiftName?.(item.kind) || 'Lift' });
        }
        else if (item.tool === 'piste') api.setPiste(true, item.lit, item.width);
        else if (item.tool === 'road') api.setRoad?.(true);
        else if (item.tool === 'terra') api.setTerra?.(item.kind);
    };
    // Vor dem Liftbau erscheint der Einrichtungsdialog
    const [liftSetup, setLiftSetup] = useState(null);
    const [liftMax, setLiftMax] = useState(0);          // Höchstlänge der gewählten Liftart in Metern (0 = unbegrenzt)
    /** Kamera zum gemeldeten Problem führen (Klick auf die HUD-Warnung). */
    const focusProblem = (kind) => { apiRef.current?.focusProblem?.(kind); };
    /** Aktives Werkzeug ganz beenden (× im Hinweis). */
    const clearTool = () => {
        const api = apiRef.current;
        setActive(null); setBuildHint('');
        if (!api) return;
        api.setBuild(null); api.setDemolish(false); api.setLift(false); api.setPiste(false); api.setRoad?.(false); api.setTerra?.(null);
    };
    const selectItem = (item) => {
        if (active === item.key) { clearTool(); return; }
        setActive(item.key);
        applyTool(item);
        if (compact) setOpenCat(null);        // Handy: Karte wieder frei, gebaut wird im Gelände
    };
    const toggleDemolish = () => {
        const on = active !== 'demolish';
        setActive(on ? 'demolish' : null);
        apiRef.current?.pickSki?.(false);
        apiRef.current?.setBuild(null); apiRef.current?.setLift(false); apiRef.current?.setPiste(false); apiRef.current?.setRoad?.(false); apiRef.current?.setTerra?.(null);
        apiRef.current?.setDemolish(on);
        if (compact) setOpenCat(null);
    };
    /** Kategorie öffnen/schließen; am Handy teilt sie sich den Platz mit dem Infofeld. */
    const toggleCat = (key) => {
        const willOpen = openCat !== key;
        setOpenCat(willOpen ? key : null);
        if (willOpen && compact && selInfo) { apiRef.current?.deselect?.(); setSelInfo(null); }
    };

    const fmt = (n) => typeof n === 'number' ? '€' + Math.round(n).toLocaleString('de-DE') : n;
    // Welches Werkzeug ist aktiv – und aus welcher Kategorie stammt es?
    const activeCat = active && active !== 'demolish' ? CATEGORIES.find(c => c.items.some(i => i.key === active)) : null;
    const activeItem = activeCat ? activeCat.items.find(i => i.key === active) : null;
    const hint = () => {
        if (active === 'demolish') return touch
            ? 'Gebäude, Bahn, Piste, Loipe oder Rodelbahn antippen, dann mit ✓ abreißen'
            : 'Gebäude anklicken zum Abreißen (60 % Erstattung) · Bahn (Station) oder Piste anklicken und mit ✓ bestätigen (30 %)';
        if (!activeItem) return null;
        if (activeItem.tool === 'lift') {
            const max = liftMax;
            return (buildHint ? '⛔ ' + buildHint + ' · ' : '') + (touch
                ? 'Lift: erst die Talstation antippen, dann die Bergstation – mit ✓ bauen'
                : 'Lift ziehen: 1. Klick Talstation, 2. Klick Bergstation') + (max ? ` · höchstens ${max} m` : '');
        }
        if (activeItem.tool === 'piste' && activeItem.width === 'loipe') return touch
            ? 'Loipe: Punkt für Punkt antippen (auf und ab, auch als Runde), dann mit ✓ bauen'
            : 'Loipe zeichnen: pro Klick ein Punkt · Doppelklick beendet · sanft auf und ab, gern als Runde';
        if (activeItem.tool === 'piste' && activeItem.width === 'rodel') return touch
            ? 'Rodelbahn: Punkt für Punkt antippen (talwärts, gern mit Kurven), dann mit ✓ bauen'
            : 'Rodelbahn zeichnen: pro Klick ein Punkt · Doppelklick beendet · talwärts, höchstens 17° steil, Kurven machen sie schöner';
        if (activeItem.tool === 'piste' && activeItem.width === 'rail') return touch
            ? 'Talbahn: Bahnhof antippen, dann Punkt für Punkt die Strecke – Kurven sind erlaubt. Mit ✓ bauen.'
            : 'Talbahn zeichnen: erster Klick = Bahnhof, weitere Klicks = Streckenpunkte (Kurven erlaubt) · Doppelklick baut · Tunnel und Brücken entstehen von selbst';
        if (activeItem.tool === 'piste') return touch
            ? 'Piste: Punkt für Punkt bergab antippen, dann mit ✓ bauen'
            : 'Piste zeichnen: pro Klick ein Kurvenpunkt · Doppelklick beendet · Schwierigkeit ergibt sich aus dem Gefälle';
        if (activeItem.tool === 'terra' && activeItem.kind === 'stand') return 'Ausbauen: eine Wettkampfstrecke oder die Schanze ' + (touch ? 'antippen' : 'anklicken') + ' und mit ✓ bestätigen – je Ausbau mehr Zuschauerplätze. Große Wettkämpfe verlangen große Tribünen.';
        if (activeItem.tool === 'terra' && activeItem.kind === 'mid') return 'Mittelstation: die Trasse einer Sessel- oder Kabinenbahn im mittleren Teil ' + (touch ? 'antippen' : 'anklicken') + ' und mit ✓ bestätigen – dort steigt ein Teil der Gäste aus.';
        if (activeItem.tool === 'terra' && activeItem.kind === 'flood') return 'Flutlicht: eine fertige Piste ' + (touch ? 'antippen' : 'anklicken') + ' und mit ✓ bestätigen – Masten an beiden Rändern, abends wird dort gefahren.';
        if (activeItem.tool === 'terra') return 'Gelände formen: Stelle ' + (touch ? 'antippen' : 'anklicken') + ', der gelbe Ring zeigt den Bereich – dann mit ✓ bestätigen. Nicht unter Gebäuden, im Wasser oder dicht an einer Bahn.';
        if (activeItem.tool === 'road') return touch
            ? 'Straße: Start antippen, dann das Ende – mit ✓ bauen, danach geht es am Endpunkt weiter'
            : 'Straße ziehen: 1. Klick Start, 2. Klick Ende · danach geht es am Endpunkt weiter';
        if (active === 'skibridge' || active === 'skitunnel')
            return (buildHint ? '⛔ ' + buildHint + ' · ' : '') + 'Auf eine fertige Piste setzen · rastet mittig ein, Fahrtrichtung bergab';
        if (['race_sl', 'race_gs', 'race_dh'].includes(active))
            return (buildHint ? '⛔ ' + buildHint + ' · ' : '') + `Wettkampfstrecke: braucht ${{ race_sl: 270, race_gs: 500, race_dh: 870 }[active]} m EXTRABREITE Piste · folgt dem Pistenverlauf`;
        if (['funpark_s', 'funpark', 'funpark_l', 'kicker', 'halfpipe', 'racecourse'].includes(active))
            return (buildHint ? '⛔ ' + buildHint + ' · ' : '') + 'Nur auf EXTRABREITEN Pisten baubar · rastet mittig ein, Fahrtrichtung bergab';
        return touch
            ? 'Bauplatz antippen · grün = frei, rot = geht hier nicht · mit ✓ bauen'
            : 'Klicke aufs Gelände zum Platzieren · grün = frei, rot = belegt/zu steil/zu teuer';
    };
    const hintText = hint();
    // Unterkante für alles, was über der Werkzeugleiste des Handy-Layouts sitzt
    const aboveBar = `calc(${BAR_H + 8}px + ${SAFE_B})`;
    const sheetMaxH = Math.max(150, Math.round(narrow ? vp.h * 0.46 : vp.h - BAR_H - 96));

    return (
        <div className={cine ? 'mt-cine' : ski && ski.comp && ski.comp.ph === 'replay' ? 'mt-replay' : undefined} style={{ position: 'fixed', inset: 0, background: '#0b1a30', overflow: 'hidden',
                      // Die Seite selbst soll weder zoomen noch scrollen noch Text markieren – nur das Spiel reagiert.
                      touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none', WebkitUserSelect: 'none',
                      WebkitTouchCallout: 'none', WebkitTapHighlightColor: 'transparent' }}>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: active || picking ? 'crosshair' : 'grab' }} />
            {cine && <CineOverlay cine={cine} brief={cine.kind === 'arrival' ? brief : null} onSkip={() => apiRef.current?.stopCine?.()} />}

            {/* Kopfzeile: nur der Rückweg ins Menü; alle Zahlen sitzen zentriert oben */}
            {skiing ? (
                <SkiHud ski={ski} touch={touch} compact={compact} onStop={stopSki}
                        onLift={() => apiRef.current?.skiTakeLift?.()} onHut={() => apiRef.current?.skiToggleHut?.()} onScore={(n) => apiRef.current?.skiAddScore?.(n)}
                        onSound={(v) => apiRef.current?.skiSound?.(v)} onCam={() => apiRef.current?.skiCam?.()} onCatCtl={(w) => apiRef.current?.skiCatCtl?.(w)}
                        onGlide={() => apiRef.current?.skiGlide?.()} onCat={() => apiRef.current?.skiCat?.()}
                        onRace={() => apiRef.current?.skiRace?.()} onRaceEnd={() => apiRef.current?.skiRaceEnd?.()}
                        onShoot={() => apiRef.current?.skiToggleShoot?.()} onBia={() => apiRef.current?.skiBia?.()} onFire={() => apiRef.current?.skiFire?.()} onInput={(part) => apiRef.current?.skiInput?.(part)} />
            ) : compact ? (
                <div style={{ position: 'fixed', top: `calc(8px + ${SAFE_T})`, left: `calc(8px + ${SAFE_L})`, zIndex: 10, display: 'flex' }}>
                    <button onClick={onExit} title="Zurück zum Hauptmenü"
                            style={{ width: 42, height: 42, borderRadius: 21, padding: 0, cursor: 'pointer', color: '#fff', border: 'none', background: '#000',
                                     boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Ico name="back" size={16} />
                    </button>
                </div>
            ) : (
                <div style={{ position: 'fixed', top: 12, left: 14, zIndex: 10, display: 'flex' }}>
                    <button onClick={onExit} title="Zurück zum Hauptmenü"
                            style={{ display: 'flex', alignItems: 'center', gap: 6, height: 42, width: 64, justifyContent: 'center', padding: 0, borderRadius: 21, border: 'none', cursor: 'pointer', color: '#fff',
                                     fontSize: 10.5, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', background: '#000',
                                     boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
                        <Ico name="back" size={12} /> Menü
                    </button>
                </div>
            )}


            {mapData && !skiing && <MapPanel map={mapData} title={level?.name} money={money} fmt={fmt} onClose={() => setMapData(null)}
                onBuy={(i) => { const ok = apiRef.current?.buyLand?.(i); if (ok) setMapData(apiRef.current.getMap()); return ok; }}
                onPick={(x, z) => { setMapData(null); apiRef.current?.focusAt?.(x, z); }} />}
            {landOpen && !skiing && <LandPanel land={land} money={money} fmt={fmt} compact={compact}
                onPick={(i) => apiRef.current?.showLand?.(i)} onBuy={(i) => apiRef.current?.buyLand?.(i)} onClose={closeLand} />}

            {/* Beschneiungs-Zentrale: Wasservorrat, Bedarf und aktuelles Wetter */}

            {skiing ? null : compact ? (
                /* Handy: Werkzeugleiste unten – alle Kategorien nebeneinander, mit dem Daumen erreichbar */
                <div className="mt-noscrollbar" style={{
                    position: 'fixed', left: `calc(8px + ${SAFE_L})`, right: `calc(8px + ${SAFE_R})`, bottom: `calc(6px + ${SAFE_B})`, zIndex: 11, boxSizing: 'border-box',
                    height: BAR_H - 8, padding: 5, borderRadius: 24,
                    display: 'flex', alignItems: 'stretch', gap: 3, overflowX: 'auto', touchAction: 'pan-x', background: '#000', boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)'
                }}>
                    {CATEGORIES.map(cat => {
                        const isOpen = openCat === cat.key;
                        const inUse = activeCat?.key === cat.key;      // hier steckt das aktive Werkzeug
                        return (
                            <button key={cat.key} title={cat.label} onClick={() => toggleCat(cat.key)} style={{
                                flex: '1 0 40px', minWidth: 40, padding: '2px 1px', borderRadius: 19, cursor: 'pointer',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
                                border: 'none', boxShadow: inUse && !isOpen ? 'inset 0 0 0 1.5px #f7c81e' : 'none',
                                background: isOpen ? 'rgba(255,255,255,0.18)' : inUse ? 'rgba(247,200,30,0.14)' : 'transparent',
                                color: '#fff', transition: 'background .2s'
                            }}>
                                <BuildIcon itemKey={'cat_' + cat.key} emoji={cat.icon} size={19} />
                                <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.02em', textTransform: 'uppercase', opacity: .85,
                                    maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.short || cat.label}</span>
                            </button>
                        );
                    })}
                    <button title="Selbst durchs Skigebiet fahren" onClick={startSki} style={{
                        flex: '1 0 40px', minWidth: 40, padding: '2px 1px', borderRadius: 19, cursor: 'pointer',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
                        border: 'none', background: 'transparent', color: '#fff'
                    }}>
                        <span style={{ fontSize: 19, lineHeight: '19px' }}>⛷️</span>
                        <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.02em', textTransform: 'uppercase', opacity: .85 }}>Fahren</span>
                    </button>
                    <button title="Abriss" onClick={toggleDemolish} style={{
                        flex: '1 0 40px', minWidth: 40, padding: '2px 1px', borderRadius: 19, cursor: 'pointer',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
                        border: 'none', boxShadow: active === 'demolish' ? 'inset 0 0 0 1.5px #f87171' : 'none',
                        background: active === 'demolish' ? 'rgba(220,38,38,0.4)' : 'transparent', color: '#fff'
                    }}>
                        <BuildIcon itemKey="demolish" emoji="🗑️" size={19} />
                        <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.02em', textTransform: 'uppercase', opacity: .85 }}>Abriss</span>
                    </button>
                </div>
            ) : (
            /* Bau-Seitenleiste links: Kategorien untereinander, Varianten als Untergruppe */
            <div className="mt-noscrollbar" style={{
                position: 'fixed', top: 64, left: 14, zIndex: 11, width: 64, maxHeight: 'calc(100vh - 80px)', overflowY: 'auto', boxSizing: 'border-box',
                display: 'flex', flexDirection: 'column', gap: 2, padding: 5, borderRadius: 26, background: '#000', boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)'
            }}>
                {CATEGORIES.map(cat => {
                    const isOpen = openCat === cat.key, inUse = activeCat?.key === cat.key;      // inUse: hier steckt das aktive Werkzeug
                    return (
                        <button key={cat.key} className="mt-dock" title={cat.label} onClick={() => toggleCat(cat.key)} style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, flex: 'none',
                            padding: '7px 2px 6px', borderRadius: 21, cursor: 'pointer', border: 'none',
                            boxShadow: inUse && !isOpen ? 'inset 0 0 0 1.5px #f7c81e' : 'none',
                            background: isOpen ? 'rgba(255,255,255,0.18)' : inUse ? 'rgba(247,200,30,0.14)' : undefined,
                            color: '#fff', transition: 'background .2s'
                        }}>
                            <BuildIcon itemKey={'cat_' + cat.key} emoji={cat.icon} size={24} />
                            <span style={{ fontSize: 7, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: .8,
                                width: '100%', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.short || cat.label.split(' ')[0]}</span>
                        </button>
                    );
                })}
                <div style={{ flex: 'none', height: 1, margin: '4px 10px', background: 'rgba(255,255,255,0.14)' }} />
                <button className="mt-dock" title="Selbst durchs Skigebiet fahren – Start oben an der Piste, die dem Blick am nächsten liegt" onClick={startSki} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, flex: 'none',
                    padding: '7px 2px 6px', borderRadius: 21, cursor: 'pointer', border: 'none', color: '#fff'
                }}>
                    <span style={{ fontSize: 24, lineHeight: '24px' }}>⛷️</span>
                    <span style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: .8 }}>Fahren</span>
                </button>
                <button className="mt-dock" title="Abriss" onClick={toggleDemolish} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, flex: 'none',
                    padding: '7px 2px 6px', borderRadius: 21, cursor: 'pointer', border: 'none',
                    boxShadow: active === 'demolish' ? 'inset 0 0 0 1.5px #f87171' : 'none',
                    background: active === 'demolish' ? 'rgba(220,38,38,0.4)' : undefined, color: '#fff'
                }}>
                    <BuildIcon itemKey="demolish" emoji="🗑️" size={24} />
                    <span style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: .8 }}>Abriss</span>
                </button>
            </div>
            )}

            {/* Ausklapp-Panel: am Rechner rechts neben der Leiste, am Handy als Karte über der Werkzeugleiste */}
            {openCat && !skiing && (
                <div className={compact ? 'mt-noscrollbar' : undefined} style={compact ? {
                    position: 'fixed', zIndex: 12, left: `calc(8px + ${SAFE_L})`, bottom: aboveBar,
                    ...(narrow ? { right: `calc(8px + ${SAFE_R})` } : { width: 340 }),
                    maxHeight: sheetMaxH, overflowY: 'auto', touchAction: 'pan-y', overscrollBehavior: 'contain',
                    boxSizing: 'border-box', padding: 12, borderRadius: 24, color: '#fff', background: '#000', boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)', animation: 'mtIslIn 0.32s cubic-bezier(.3,1.25,.4,1)'
                } : {
                    position: 'fixed', top: 64, left: 86, zIndex: 11, width: 256,
                    maxHeight: 'calc(100vh - 96px)', overflowY: 'auto',
                    padding: 12, borderRadius: 24, color: '#fff', background: '#000', boxShadow: '0 6px 22px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)', animation: 'mtIslIn 0.32s cubic-bezier(.3,1.25,.4,1)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#e8eaed', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                            {CATEGORIES.find(c => c.key === openCat).icon} {CATEGORIES.find(c => c.key === openCat).label}
                        </div>
                        <button onPointerDown={e => e.stopPropagation()} onClick={() => setOpenCat(null)} style={{ background: 'none', border: 'none', color: '#8b9098', fontSize: compact ? 24 : 17, padding: compact ? '2px 10px' : undefined, cursor: 'pointer', lineHeight: 1 }}>×</button>
                    </div>
                    {(() => {
                        // Items nach `group` bündeln — Größenvarianten erscheinen als Zeile
                        const items = CATEGORIES.find(c => c.key === openCat).items;
                        const blocks = [];
                        for (const it of items) {
                            const last = blocks[blocks.length - 1];
                            if (it.group && last && last.group === it.group) last.items.push(it);
                            else blocks.push({ group: it.group || null, items: [it] });
                        }
                        return blocks.map((b, bi) => {
                            if (!b.group) {
                                const it = b.items[0];
                                const lock = lockedUntil(it, level);
                                const affordable = lock < 0 && (typeof it.cost !== 'number' || money >= it.cost);
                                const sel = active === it.key;
                                return (
                                    <button key={it.key} onClick={() => selectItem(it)} disabled={!affordable}
                                            title={lock >= 0 ? `Freigeschaltet ab ${CAMPAIGN_LEVELS[lock]?.name || 'einem späteren Level'}` : undefined} style={{
                                        display: 'flex', alignItems: 'center', gap: 9, width: '100%', marginBottom: 5,
                                        padding: '8px 12px 8px 9px', borderRadius: 16, cursor: affordable ? 'pointer' : 'not-allowed',
                                        border: 'none', boxShadow: sel ? 'inset 0 0 0 1.5px #f7c81e' : 'none',
                                        background: sel ? 'rgba(247,200,30,0.16)' : 'rgba(255,255,255,0.08)',
                                        color: '#e8eaed', opacity: affordable ? 1 : 0.4, textAlign: 'left', transition: 'all .12s'
                                    }}>
                                        <BuildIcon itemKey={it.key} emoji={it.icon} size={25} />
                                        <span style={{ flex: 1, fontSize: 12, fontWeight: 600 }}>{it.name}</span>
                                        <span style={{ fontSize: 10, color: '#a8aeb6' }}>{lock >= 0 ? `🔒 ab ${CAMPAIGN_LEVELS[lock]?.name || 'später'}` : fmt(it.cost)}</span>
                                    </button>
                                );
                            }
                            // Gruppe mit Größenvarianten
                            return (
                                <div key={'g' + bi} style={{ marginBottom: 6, padding: '8px 9px', borderRadius: 16, background: 'rgba(255,255,255,0.06)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                                        <BuildIcon itemKey={b.items[0].key} emoji={b.items[0].icon} size={23} />
                                        <span style={{ fontSize: 12, fontWeight: 700, color: '#d4d8dd' }}>{b.group}</span>
                                    </div>
                                    {/* Handy: mehr als drei Varianten brechen in eine zweite Reihe um, Knöpfe fingergroß */}
                                    <div style={{ display: 'flex', gap: 5, flexWrap: compact ? 'wrap' : 'nowrap' }}>
                                        {b.items.map(it => {
                                            const lock = lockedUntil(it, level);
                                            const affordable = lock < 0 && (typeof it.cost !== 'number' || money >= it.cost);
                                            const sel = active === it.key;
                                            return (
                                                <button key={it.key} onClick={() => selectItem(it)} disabled={!affordable}
                                                        title={lock >= 0 ? `Freigeschaltet ab ${CAMPAIGN_LEVELS[lock]?.name || 'einem späteren Level'}` : undefined} style={{
                                                    flex: compact && b.items.length > 3 ? '1 0 30%' : 1,
                                                    padding: compact ? '10px 3px' : '6px 3px', borderRadius: 11, cursor: affordable ? 'pointer' : 'not-allowed',
                                                    border: 'none', boxShadow: sel ? 'inset 0 0 0 1.5px #f7c81e' : 'none',
                                                    background: sel ? 'rgba(247,200,30,0.18)' : 'rgba(255,255,255,0.1)',
                                                    color: '#e8eaed', opacity: affordable ? 1 : 0.4, transition: 'all .12s'
                                                }}>
                                                    <div style={{ fontSize: 10.5, fontWeight: 700 }}>{it.variant}</div>
                                                    <div style={{ fontSize: 9, color: '#a8aeb6', marginTop: 1 }}>{lock >= 0 ? `🔒 ${CAMPAIGN_LEVELS[lock]?.name || 'später'}` : fmt(it.cost)}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        });
                    })()}
                </div>
            )}

            {/* Liftbau: erst Name und Farbe festlegen, dann Trasse ziehen */}
            {liftSetup && (
                <LiftSetup
                    kind={liftSetup.kind}
                    suggestion={liftSetup.suggestion}
                    touch={touch}
                    onCancel={() => { setLiftSetup(null); setActive(null); }}
                    onConfirm={(cfg) => {
                        apiRef.current?.setLift(true, liftSetup.kind, cfg);
                        setLiftSetup(null);
                    }}
                />
            )}

            {/* ===== AUFGABEN: nur ein Symbol, klappt bei Klick auf ===== */}
            {level?.objectives?.length > 0 && stats && !skiing && (() => {
                const done = level.objectives.filter(o => evaluateObjective(o, stats).done).length;
                const all = level.objectives.length;
                return (
                    <div {...rvGoals.props} style={{ position: 'fixed', zIndex: 10,
                                  ...(compact ? { top: `calc(8px + ${SAFE_T})`, right: `calc(8px + ${SAFE_R})` } : { top: 58, right: 14 }),
                                  display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8,
                                  opacity: (rvGoals.on || goalsOpen) ? 1 : 0.28, transition: 'opacity .22s ease' }}>
                        <button onClick={() => setGoalsOpen(o => !o)} title="Aufgaben"
                                style={{ ...glass, width: compact ? 42 : 44, height: compact ? 40 : 44, borderRadius: 14, padding: 0,
                                         display: 'flex', flexDirection: 'column', alignItems: 'center',
                                         justifyContent: 'center', gap: 1, cursor: 'pointer',
                                         color: done === all ? '#4ade80' : '#e8eaed' }}>
                            <Ico name="target" size={15} />
                            <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.04em' }}>{done}/{all}</span>
                        </button>
                        {goalsOpen && (
                            <div style={{ ...glass, width: 'min(268px, calc(100vw - 16px))', boxSizing: 'border-box',
                                          maxHeight: compact ? Math.max(140, vp.h - BAR_H - 80) : undefined, overflowY: compact ? 'auto' : undefined,
                                          touchAction: 'pan-y', padding: '13px 14px', borderRadius: 16, color: '#e8eaed',
                                          ...(compact ? { background: 'rgba(16,20,27,0.82)' } : null) }}>
                                <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.22em',
                                              textTransform: 'uppercase', color: '#9aa0a8', marginBottom: 10 }}>Aufgaben</div>
                                {level.objectives.map((obj, i) => {
                                    const r = evaluateObjective(obj, stats);
                                    return (
                                        <div key={i} style={{ marginBottom: 8 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11,
                                                          marginBottom: 4, color: r.done ? '#4ade80' : '#d4d8dd' }}>
                                                <span>{r.done ? '✓ ' : ''}{objectiveLabel(obj)}</span>
                                                <span style={{ fontWeight: 600 }}>{formatObjectiveValue(obj, r.current)}</span>
                                            </div>
                                            <div style={{ height: 3, background: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' }}>
                                                <div style={{ width: `${Math.round(r.pct * 100)}%`, height: '100%',
                                                              background: r.done ? '#4ade80' : 'rgba(255,255,255,0.75)',
                                                              transition: 'width .4s ease' }} />
                                            </div>
                                        </div>
                                    );
                                })}
                                <div style={{ fontSize: 10, color: '#8b9098', marginTop: 6 }}>Baue Kasse + Lift, damit Gäste kommen</div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* Infofeld: angeklicktes Gebäude / Parkplatz */}
            {selInfo && !skiing && (
                <div className={compact ? 'mt-noscrollbar' : undefined} style={{ position: 'fixed', zIndex: 14, overflowY: 'auto', padding: '12px 14px', borderRadius: 14, background: 'rgba(7,15,30,0.94)', border: '1px solid rgba(255,255,255,0.3)', color: '#e8eaed', boxShadow: '0 10px 40px rgba(0,0,0,0.4)',
                              ...(compact
                                  // Handy: Karte über der Werkzeugleiste (hochkant über die ganze Breite)
                                  ? { bottom: aboveBar, right: `calc(8px + ${SAFE_R})`, ...(narrow ? { left: `calc(8px + ${SAFE_L})` } : { width: 300 }),
                                      maxHeight: sheetMaxH, boxSizing: 'border-box', touchAction: 'pan-y', overscrollBehavior: 'contain' }
                                  : { bottom: 16, right: 14, width: 272, maxHeight: 'calc(100vh - 300px)' }) }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            {selInfo.iconKey
                                ? <BuildIcon itemKey={selInfo.iconKey} emoji={selInfo.icon} size={34} />
                                : <span style={{ fontSize: 17 }}>{selInfo.icon}</span>}
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#e8eaed' }}>{selInfo.name}</div>
                        </div>
                        <button onPointerDown={e => e.stopPropagation()} onClick={() => { apiRef.current?.deselect?.(); setSelInfo(null); }} style={{ background: 'none', border: 'none', color: '#8b9098', fontSize: compact ? 24 : 18, padding: compact ? '2px 10px' : undefined, cursor: 'pointer', lineHeight: 1 }}>×</button>
                    </div>
                    {/* Gäste-Portrait wie im 2D: prozedurales Gesicht aus dem Seed */}
                    {selInfo.portrait && (
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                            <div style={{ width: 74, height: 74, borderRadius: 3, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.3)', flexShrink: 0, background: 'linear-gradient(180deg,#334155,#0f172a)' }}>
                                {/* Echtes Avatarbild, falls vorhanden — sonst prozedurales Gesicht */}
                                <GuestAvatar avatarKey={selInfo.avatarKey} portrait={selInfo.portrait} />
                            </div>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 11, color: '#8b9098', lineHeight: 1.35 }}>{selInfo.desc}</div>
                                <div style={{ marginTop: 6, fontSize: 11, color: '#d4d8dd' }}>Laune {selInfo.mood}% {selInfo.mood > 75 ? '😃' : selInfo.mood > 45 ? '🙂' : '😕'}</div>
                                <div style={{ height: 6, background: 'rgba(255,255,255,0.12)', borderRadius: 4, overflow: 'hidden', marginTop: 3 }}>
                                    <div style={{ width: `${selInfo.mood}%`, height: '100%', background: selInfo.mood >= 70 ? '#22c55e' : selInfo.mood >= 40 ? '#f59e0b' : '#ef4444' }} />
                                </div>
                            </div>
                        </div>
                    )}
                    {selInfo.desc && !selInfo.portrait && <div style={{ fontSize: 11, color: '#8b9098', marginBottom: 8, lineHeight: 1.4 }}>{selInfo.desc}</div>}
                    {selInfo.lines?.map((l, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', borderTop: i === 0 ? '1px solid rgba(255,255,255,0.08)' : 'none' }}>
                            <span style={{ color: '#8b9098' }}>{l.k}</span>
                            <span style={{ fontWeight: 600, color: '#e8eaed' }}>{l.v}</span>
                        </div>
                    ))}
                    {/* Bedürfnisse (2D: Hunger/Durst/Toilette) */}
                    {selInfo.needs && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            {selInfo.needs.map((n, i) => (
                                <div key={i} style={{ marginBottom: 5 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#8b9098' }}>
                                        <span>{n.k}</span><span>{n.v}%</span>
                                    </div>
                                    <div style={{ height: 5, background: 'rgba(255,255,255,0.12)', borderRadius: 3, overflow: 'hidden' }}>
                                        <div style={{ width: `${n.v}%`, height: '100%', background: n.v > 70 ? '#ef4444' : n.v > 45 ? '#f59e0b' : '#22c55e' }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {/* Wünsche (2D: erfüllte Wünsche abgehakt) */}
                    {selInfo.wishes && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#c8ccd2', marginBottom: 4 }}>💭 Wünsche</div>
                            {selInfo.wishes.map((w, i) => (
                                <div key={i} style={{ fontSize: 11, padding: '2px 0', color: w.done ? '#4ade80' : '#d4d8dd' }}>
                                    {w.done ? '✓' : '○'} {w.label}
                                </div>
                            ))}
                        </div>
                    )}
                    {/* Preis-Slider (Konzept aus dem 2D-Spiel: 50%..200% der Basis) */}
                    {selInfo.price && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                <span style={{ color: '#8b9098' }}>🏷️ {selInfo.price.label}</span>
                                <span style={{ fontWeight: 700, color: '#fbbf24' }}>€{selInfo.price.value}</span>
                            </div>
                            <input type="range" min={selInfo.price.min} max={selInfo.price.max} value={selInfo.price.value}
                                onChange={(e) => apiRef.current?.setSelectedPrice?.(parseInt(e.target.value))}
                                style={{ width: '100%', cursor: 'pointer', accentColor: '#fbbf24' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: '#64748b' }}>
                                <span>€{selInfo.price.min}</span><span>€{selInfo.price.base} {selInfo.price.baseLabel || 'Normal'}</span><span>€{selInfo.price.max}</span>
                            </div>
                        </div>
                    )}
                    {/* Bettenbelegung — bei allen Unterkünften */}
                    {selInfo.occupancy && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                <span style={{ color: '#8b9098' }}>🛏️ Belegung</span>
                                <span style={{ fontWeight: 700, color: selInfo.occupancy.pct > 92 ? '#f87171'
                                    : selInfo.occupancy.pct > 65 ? '#fbbf24' : '#4ade80' }}>
                                    {selInfo.occupancy.used} / {selInfo.occupancy.cap} Betten
                                </span>
                            </div>
                            <div style={{ height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                                <div style={{
                                    width: Math.min(100, selInfo.occupancy.pct) + '%', height: '100%',
                                    background: selInfo.occupancy.pct > 92 ? 'linear-gradient(90deg,#dc2626,#f87171)'
                                        : selInfo.occupancy.pct > 65 ? 'linear-gradient(90deg,#d97706,#fbbf24)'
                                        : 'linear-gradient(90deg,#16a34a,#4ade80)',
                                    transition: 'width 0.4s ease'
                                }} />
                            </div>
                            <div style={{ textAlign: 'right', fontSize: 9.5, color: '#64748b', marginTop: 2 }}>
                                {selInfo.occupancy.pct}% ausgelastet
                            </div>
                        </div>
                    )}
                    {/* Werbekampagnen — nur an der Kasse */}
                    {selInfo.ads && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                                <span style={{ fontSize: 11, fontWeight: 700, color: '#c8ccd2' }}>📣 Werbung · 2 Monate</span>
                                {selInfo.ads.activeId && (
                                    <span style={{ fontSize: 10, color: '#4ade80', fontWeight: 700 }}>
                                        +{selInfo.ads.boostPct}% · {selInfo.ads.daysLeft} Tage
                                    </span>
                                )}
                            </div>
                            {selInfo.ads.packages.map((a) => {
                                const active = selInfo.ads.activeId === a.id;
                                const dis = !a.affordable && !active;
                                return (
                                    <button key={a.id}
                                        disabled={dis}
                                        onClick={() => apiRef.current?.bookAdPackage?.(a.id)}
                                        title={a.desc}
                                        style={{
                                            display: 'block', width: '100%', textAlign: 'left',
                                            margin: '0 0 4px', padding: '6px 8px', borderRadius: 4,
                                            cursor: dis ? 'not-allowed' : 'pointer',
                                            background: active ? 'rgba(74,222,128,0.16)' : 'rgba(255,255,255,0.04)',
                                            border: '1px solid ' + (active ? 'rgba(74,222,128,0.5)' : 'rgba(255,255,255,0.08)'),
                                            color: dis ? '#5b636d' : '#e6e9ee',
                                            opacity: dis ? 0.55 : 1, font: 'inherit'
                                        }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700 }}>
                                            <span>{a.icon} {a.name}</span>
                                            <span style={{ color: active ? '#4ade80' : '#fbbf24' }}>
                                                {active ? 'aktiv' : '€' + a.cost.toLocaleString('de-DE')}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: '#8b9098', marginTop: 1 }}>
                                            <span>{a.desc}</span>
                                            <span style={{ color: '#7dd3fc', fontWeight: 700, whiteSpace: 'nowrap', marginLeft: 6 }}>
                                                +{a.boostPct}% Gäste
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                            {selInfo.ads.activeId && (
                                <button onClick={() => apiRef.current?.cancelAdPackage?.()}
                                    style={{ width: '100%', padding: '4px 8px', marginTop: 2, borderRadius: 4,
                                        background: 'transparent', border: '1px solid rgba(255,255,255,0.10)',
                                        color: '#8b9098', fontSize: 10, cursor: 'pointer', font: 'inherit' }}>
                                    Kampagne beenden (keine Erstattung)
                                </button>
                            )}
                        </div>
                    )}
                    {/* Gäste-Attraktivität je Kategorie (wie im 2D) */}
                    {selInfo.appeal && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#c8ccd2', marginBottom: 4 }}>📈 Gäste-Zustrom</div>
                            {selInfo.appeal.map((a, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '2px 0' }}>
                                    <span style={{ color: '#d4d8dd' }}>{a.icon} {a.name}</span>
                                    <span style={{ fontWeight: 600, color: a.color }}>{a.pct}%</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Unterer Stapel: Meldung, Werkzeug-Hinweis und (Finger) die Bestätigen-Leiste.
                Der Stapel selbst fängt keine Berührungen ab – das Gelände dahinter bleibt bedienbar. */}
            {/* ===== FUNK UND EREIGNIS: oben in der Mitte, unter der Kopfleiste ===== */}
            <GameIsland compact={compact} event={gameEvent} comp={skiing ? null : comp} stats={skiing ? null : stats} money={money} fmt={fmt} level={level} onFocus={focusProblem}
                        more={skiing ? null : { onMap: () => setMapData(apiRef.current?.getMap?.() || null), onCine: () => apiRef.current?.playCine?.('tour'), land: !!land && !land.all, landOpen, onLand: () => (landOpen ? closeLand() : setLandOpen(true)), gfx, choices: GFX_CHOICES,
                                                onGfx: (n) => apiRef.current?.setQualityFix?.(n) }}
                        icons={Ico} wIcon={WEATHER_ICON[stats?.weatherKey]}
                        pos={skiing ? { left: 0, right: 0, top: `calc(${compact ? 104 : 64}px + ${SAFE_T})`, padding: `0 calc(8px + ${SAFE_R}) 0 calc(8px + ${SAFE_L})` }
                            : compact ? { top: `calc(8px + ${SAFE_T})`, left: `calc(54px + ${SAFE_L})`, right: `calc(58px + ${SAFE_R})` }
                            : { top: 12, left: 120, right: 110 }}
                        radio={radioMsg ? { msg: radioMsg, person: radioPerson(level, radioMsg.who), canJump: !!radioMsg.at && !skiing,
                                            onJump: () => apiRef.current?.focusAt?.(radioMsg.at.x, radioMsg.at.z),
                                            onClose: () => { clearTimeout(window.__radioT); setRadioMsg(null); } } : null} />
            <div style={{ position: 'fixed', left: 0, right: 0, bottom: skiing ? `calc(96px + ${SAFE_B})` : compact ? aboveBar : 20, zIndex: 13, boxSizing: 'border-box',
                          padding: `0 calc(8px + ${SAFE_R}) 0 calc(8px + ${SAFE_L})`,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, pointerEvents: 'none' }}>
                {toast && (
                    <div style={{ ...chip, pointerEvents: 'auto', color: '#e8eaed', fontSize: 12, maxWidth: 'min(90vw, 100%)', boxSizing: 'border-box',
                                  background: 'rgba(7,15,30,0.94)', border: '1px solid rgba(255,255,255,0.35)',
                                  userSelect: 'text', WebkitUserSelect: 'text' }}>
                        {toast}
                    </div>
                )}
                {/* Einmaliger Hinweis auf die Gesten, solange kein Werkzeug aktiv ist */}
                {touch && gestureHelp && !skiing && !picking && !hintText && !pendingAct && !selInfo && !openCat && (
                    <div style={{ ...chip, pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%',
                                  boxSizing: 'border-box', color: '#e8eaed', fontSize: 11.5, lineHeight: 1.4, padding: '8px 6px 8px 13px' }}>
                        <span>1 Finger: verschieben · 2 Finger: zoomen und drehen · 2 Finger hoch/runter: neigen</span>
                        <button onClick={dismissGestureHelp} title="Verstanden"
                                style={{ flex: 'none', width: 34, height: 34, borderRadius: 10, padding: 0, cursor: 'pointer',
                                         display: 'flex', alignItems: 'center', justifyContent: 'center',
                                         background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.16)', color: '#e8eaed' }}><Ico name="close" size={15} /></button>
                    </div>
                )}
                {picking && (
                    <div style={{ ...chip, pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%',
                                  boxSizing: 'border-box', color: '#fcd34d', fontSize: 12, lineHeight: 1.4,
                                  ...(compact ? { padding: '7px 6px 7px 12px', fontSize: 11.5 } : { padding: '5px 6px 5px 14px' }) }}>
                        <span>{ski.hint ? ski.hint + ' · ' : ''}{touch ? 'Tippe auf die Stelle, an der du losfahren willst' : 'Klicke auf die Stelle, an der du losfahren willst'}</span>
                        <button onClick={() => apiRef.current?.pickSki?.(false)} title="Abbrechen"
                                style={{ flex: 'none', width: compact ? 34 : 26, height: compact ? 34 : 26, borderRadius: 9, padding: 0, cursor: 'pointer',
                                         display: 'flex', alignItems: 'center', justifyContent: 'center',
                                         background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.16)', color: '#e8eaed' }}><Ico name="close" size={compact ? 15 : 12} /></button>
                    </div>
                )}
                {hintText && !(compact && openCat) && (
                    <div style={{ ...chip, pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%',
                                  boxSizing: 'border-box', color: '#fcd34d', fontSize: 12, lineHeight: 1.4,
                                  ...(compact ? { padding: '7px 6px 7px 12px', fontSize: 11.5 } : { padding: '5px 6px 5px 14px' }) }}>
                        <span>{hintText}</span>
                        <button onClick={clearTool} title="Werkzeug beenden"
                                style={{ flex: 'none', width: compact ? 34 : 26, height: compact ? 34 : 26, borderRadius: 9, padding: 0, cursor: 'pointer',
                                         display: 'flex', alignItems: 'center', justifyContent: 'center',
                                         background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.16)', color: '#e8eaed' }}><Ico name="close" size={compact ? 15 : 12} /></button>
                    </div>
                )}
                {pendingAct && !(compact && openCat) && (
                    <ConfirmBar p={pendingAct} fmt={fmt}
                                onOk={() => apiRef.current?.confirmPending?.()}
                                onCancel={() => apiRef.current?.cancelPending?.()}
                                onRotate={() => apiRef.current?.rotateBuild?.()}
                                onUndo={() => apiRef.current?.undoPistePoint?.()} />
                )}
            </div>

            {/* Sieg-Overlay */}
            {won && !wonDismissed && (() => {
                const next = CAMPAIGN_LEVELS[(level?.index ?? 0) + 1];
                return (
                    <div style={{ position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(4,10,22,0.72)', backdropFilter: 'blur(4px)' }}>
                        <div style={{ width: 'min(460px,90vw)', padding: 34, borderRadius: 6, textAlign: 'center', color: '#fff', background: 'linear-gradient(180deg,#10233d,#0a1626)', border: '1px solid rgba(74,222,128,0.4)', boxShadow: '0 20px 80px rgba(34,197,94,0.25)' }}>
                            <div style={{ fontSize: 54, marginBottom: 6 }}>🏆</div>
                            <h1 style={{ margin: '0 0 6px', fontSize: 28, letterSpacing: 1 }}>LEVEL GESCHAFFT!</h1>
                            <p style={{ color: '#c8ccd2', margin: '0 0 4px', fontSize: 15 }}>{level?.flag} {level?.name} · {level?.country}</p>
                            <p style={{ color: '#8b9098', fontSize: 13, lineHeight: 1.5 }}>
                                Alle {level?.objectives?.length} Aufgaben erfüllt!
                                {next ? ` Freigeschaltet: ${next.flag} ${next.name}.` : ' Du hast die ganze Weltreise gemeistert!'}
                            </p>
                            <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
                                <button onClick={() => setWonDismissed(true)} style={{ flex: 1, padding: 13, borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.08)', color: '#e8eaed', cursor: 'pointer', fontSize: 15 }}>Weiterbauen</button>
                                <button onClick={onExit} style={{ flex: 1, padding: 13, borderRadius: 3, border: 'none', background: 'linear-gradient(135deg,#16a34a,#22c55e)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 15 }}>Zum Menü ▸</button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

const btn = { ...glass, padding: '9px 16px', borderRadius: 12, color: '#e8eaed', cursor: 'pointer', fontWeight: 700, fontSize: 11.5, letterSpacing: '0.12em', textTransform: 'uppercase' };
const chip = { ...glass, padding: '9px 14px', borderRadius: 12, fontSize: 12.5, letterSpacing: '0.03em' };

export default World3D;
