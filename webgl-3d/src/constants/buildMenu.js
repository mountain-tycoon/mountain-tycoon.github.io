// Baumenü: Kategorien, Werkzeuge und ab welchem Level sie frei sind. Eigene Datei, damit Spiel (World3D.jsx) und
// Prüfskript (tools/levelcheck.mjs) dieselbe Liste lesen – Levelziele dürfen nur verlangen, was hier freigeschaltet ist.

// ===== FREISCHALTUNG JE LEVEL =====
// In den ersten Leveln gibt es noch nicht alles: Stufe = Index des Kampagnen-Levels, ab dem ein Werkzeug
// wählbar ist. Was hier nicht steht, gibt es von Anfang an. Die Sandbox (kein Index) hat immer alles.
export const UNLOCK = {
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
export const lockedUntil = (item, level) => {
    const need = UNLOCK[item.key] || 0, have = Number.isInteger(level?.index) ? level.index : 99;
    return have < need ? need : -1;
};

/** Plätze je Fahrzeug, wie das Baumenü sie nennt (Ziel „Lift mit N+ Personen“). */
export const LIFT_SEATS = { carpet: 1, platter: 1, tbar: 2, chair2: 2, chair: 4, chair6: 6, chair8: 8, gondola4: 4, gondola: 6, gondola8: 8, mega: 10, tram: 12, tramxl: 20, rack: 32, rack2: 48 };

// Bau-Kategorien mit ihren Werkzeugen. `group` fasst Größenvarianten zusammen, `variant` ist das kurze Label darin.
export const CATEGORIES = [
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
            { key: 'garage',     tool: 'build', icon: '🚜', name: 'Garage Pistenbär 300', group: 'Garage Pistenbär 300', variant: '1×', cost: 32500 },
            { key: 'garage2',    tool: 'build', icon: '🚜', name: 'Garage Pistenbär 300', group: 'Garage Pistenbär 300', variant: '2×', cost: 58000 },
            { key: 'garage4',    tool: 'build', icon: '🚜', name: 'Garage Pistenbär 300', group: 'Garage Pistenbär 300', variant: '4×', cost: 104000 },
            { key: 'garage5_1',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 500', group: 'Garage Pistenbär 500', variant: '1×', cost: 52000 },
            { key: 'garage5_2',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 500', group: 'Garage Pistenbär 500', variant: '2×', cost: 92000 },
            { key: 'garage5_4',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 500', group: 'Garage Pistenbär 500', variant: '4×', cost: 168000 },
            { key: 'garage6_1',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 600 Winde', group: 'Garage Pistenbär 600 Winde', variant: '1×', cost: 88000 },
            { key: 'garage6_2',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 600 Winde', group: 'Garage Pistenbär 600 Winde', variant: '2×', cost: 158000 },
            { key: 'garage6_4',  tool: 'build', icon: '🚛', name: 'Garage Pistenbär 600 Winde', group: 'Garage Pistenbär 600 Winde', variant: '4×', cost: 290000 },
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
