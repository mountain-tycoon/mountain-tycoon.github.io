
/**
 * ===== MASSIV-VORLAGEN NACH ECHTEN SKIGEBIETEN =====
 *
 * Statt zufällig gestreuter Kuppen bekommt jedes Level das charakteristische
 * Gipfelgerüst eines realen Gebiets: relative Lage auf der Karte (0..1),
 * Höhenanteil am Hauptgipfel, Grundfläche, Schärfe und Streckungsrichtung
 * des Grats. Die Werte sind aus der tatsächlichen Topografie abgeleitet —
 * Lage der Gipfel zueinander, Ausrichtung der Kämme, Tallage.
 *
 * `sharp`  2.2 = breite Kuppe .. 4.5 = spitzes Horn
 * `stretch` 1.0 = rund .. 2.2 = langgezogener Grat
 * `angle`  Ausrichtung des Grats in Grad
 */
export const MASSIFS = {
    // Feldberg-Gebiet: runde, bewaldete Kuppen ohne dominanten Hauptgipfel
    mittelgebirge: [
        { name: 'Feldberg',    x: 0.55, y: 0.58, h: 1.00, r: 0.62, sharp: 2.2, stretch: 1.35, angle: 70 },
        { name: 'Seebuck',     x: 0.63, y: 0.50, h: 0.90, r: 0.48, sharp: 2.3, stretch: 1.2,  angle: 40 },
        { name: 'Herzogenhorn',x: 0.42, y: 0.68, h: 0.93, r: 0.50, sharp: 2.4, stretch: 1.3,  angle: 110 },
        { name: 'Belchen',     x: 0.34, y: 0.44, h: 0.85, r: 0.45, sharp: 2.5, stretch: 1.25, angle: 20 }
    ],
    // Allgäuer Voralpen: ein breiter Rücken mit Vorgipfeln, davor flaches Seenland
    vorland: [
        { name: 'Hochgrat',    x: 0.58, y: 0.66, h: 1.00, r: 0.60, sharp: 2.5, stretch: 1.7,  angle: 85 },
        { name: 'Rindalphorn', x: 0.70, y: 0.60, h: 0.92, r: 0.46, sharp: 2.7, stretch: 1.4,  angle: 80 },
        { name: 'Stuiben',     x: 0.44, y: 0.64, h: 0.88, r: 0.48, sharp: 2.6, stretch: 1.5,  angle: 95 },
        { name: 'Hündle',      x: 0.36, y: 0.44, h: 0.62, r: 0.44, sharp: 2.3, stretch: 1.3,  angle: 50 },
        { name: 'Imberg',      x: 0.62, y: 0.40, h: 0.55, r: 0.42, sharp: 2.2, stretch: 1.25, angle: 120 }
    ],
    // Stubai/Zillertal: ein hoher Hauptkamm, davor gestaffelte Vorberge
    alpen: [
        { name: 'Hauptkamm',   x: 0.60, y: 0.66, h: 1.00, r: 0.66, sharp: 3.2, stretch: 1.9,  angle: 95 },
        { name: 'Olperer',     x: 0.72, y: 0.58, h: 0.94, r: 0.50, sharp: 3.6, stretch: 1.3,  angle: 80 },
        { name: 'Gefrorene Wand', x: 0.48, y: 0.60, h: 0.88, r: 0.52, sharp: 3.0, stretch: 1.6, angle: 100 },
        { name: 'Ahornspitze', x: 0.66, y: 0.40, h: 0.76, r: 0.46, sharp: 3.1, stretch: 1.4,  angle: 60 },
        { name: 'Penken',      x: 0.40, y: 0.42, h: 0.58, r: 0.44, sharp: 2.6, stretch: 1.5,  angle: 120 },
        { name: 'Rastkogel',   x: 0.30, y: 0.72, h: 0.66, r: 0.42, sharp: 2.8, stretch: 1.3,  angle: 85 }
    ],
    // Zermatt: EIN beherrschendes Horn, ringsum hohe Nebengipfel, tiefes Tal
    schweiz: [
        { name: 'Matterhorn',  x: 0.62, y: 0.70, h: 1.00, r: 0.42, sharp: 4.5, stretch: 1.05, angle: 0 },
        { name: 'Breithorn',   x: 0.74, y: 0.58, h: 0.88, r: 0.55, sharp: 2.9, stretch: 1.8,  angle: 75 },
        { name: 'Monte Rosa',  x: 0.80, y: 0.72, h: 0.96, r: 0.58, sharp: 3.0, stretch: 1.6,  angle: 100 },
        { name: 'Gornergrat',  x: 0.50, y: 0.56, h: 0.70, r: 0.46, sharp: 2.7, stretch: 1.5,  angle: 130 },
        { name: 'Rothorn',     x: 0.42, y: 0.72, h: 0.80, r: 0.44, sharp: 3.4, stretch: 1.2,  angle: 30 },
        { name: 'Weisshorn',   x: 0.34, y: 0.46, h: 0.90, r: 0.48, sharp: 4.0, stretch: 1.15, angle: 15 },
        { name: 'Klein Matterhorn', x: 0.70, y: 0.46, h: 0.84, r: 0.40, sharp: 3.8, stretch: 1.1, angle: 50 }
    ],
    // Trois Vallées: drei parallele Täler, breite Rücken dazwischen
    frankreich: [
        { name: 'Aiguille du Fruit', x: 0.58, y: 0.64, h: 1.00, r: 0.52, sharp: 3.5, stretch: 1.5, angle: 20 },
        { name: 'Mont Vallon',  x: 0.70, y: 0.72, h: 0.92, r: 0.50, sharp: 3.3, stretch: 1.6, angle: 15 },
        { name: 'Saulire',      x: 0.46, y: 0.58, h: 0.86, r: 0.54, sharp: 2.9, stretch: 1.9, angle: 10 },
        { name: 'Cime Caron',   x: 0.78, y: 0.56, h: 0.94, r: 0.48, sharp: 3.4, stretch: 1.4, angle: 25 },
        { name: 'Tougnète',     x: 0.34, y: 0.66, h: 0.74, r: 0.50, sharp: 2.8, stretch: 1.8, angle: 8  },
        { name: 'Roc Merlet',   x: 0.62, y: 0.44, h: 0.78, r: 0.44, sharp: 3.0, stretch: 1.5, angle: 30 },
        { name: 'Bouchet',      x: 0.24, y: 0.50, h: 0.66, r: 0.42, sharp: 2.7, stretch: 1.7, angle: 5  }
    ],
    // Sella/Marmolada: senkrechte Kalktürme auf breitem Sockel
    italien: [
        { name: 'Marmolada',   x: 0.66, y: 0.70, h: 1.00, r: 0.50, sharp: 3.8, stretch: 1.7, angle: 105 },
        { name: 'Sellastock',  x: 0.50, y: 0.56, h: 0.90, r: 0.40, sharp: 4.4, stretch: 1.05, angle: 0 },
        { name: 'Langkofel',   x: 0.40, y: 0.66, h: 0.92, r: 0.34, sharp: 4.5, stretch: 1.1, angle: 60 },
        { name: 'Sassongher',  x: 0.60, y: 0.40, h: 0.80, r: 0.32, sharp: 4.3, stretch: 1.1, angle: 30 },
        { name: 'Pordoi',      x: 0.72, y: 0.52, h: 0.86, r: 0.42, sharp: 3.6, stretch: 1.4, angle: 90 },
        { name: 'Civetta',     x: 0.30, y: 0.44, h: 0.84, r: 0.38, sharp: 4.2, stretch: 1.3, angle: 120 }
    ],
    // Fjordland: rundgeschliffene Plateauberge, tiefe Einschnitte zum Meer
    norwegen: [
        { name: 'Hovedfjell',  x: 0.58, y: 0.70, h: 1.00, r: 0.68, sharp: 2.4, stretch: 2.0, angle: 90 },
        { name: 'Storhaugen',  x: 0.42, y: 0.62, h: 0.88, r: 0.60, sharp: 2.3, stretch: 1.9, angle: 95 },
        { name: 'Blåfjell',    x: 0.70, y: 0.58, h: 0.82, r: 0.55, sharp: 2.5, stretch: 1.8, angle: 85 },
        { name: 'Nordtind',    x: 0.34, y: 0.78, h: 0.76, r: 0.50, sharp: 2.6, stretch: 1.7, angle: 100 },
        { name: 'Vestfjell',   x: 0.62, y: 0.86, h: 0.70, r: 0.48, sharp: 2.4, stretch: 2.1, angle: 80 }
    ],
    // Aspen/Vail: lange bewaldete Rücken, breite Bowls
    rockies: [
        { name: 'Highland Peak', x: 0.60, y: 0.66, h: 1.00, r: 0.60, sharp: 3.0, stretch: 1.6, angle: 45 },
        { name: 'Bell Mountain', x: 0.72, y: 0.56, h: 0.90, r: 0.55, sharp: 3.1, stretch: 1.5, angle: 60 },
        { name: 'Back Bowl',     x: 0.48, y: 0.72, h: 0.84, r: 0.62, sharp: 2.6, stretch: 1.9, angle: 30 },
        { name: 'Snowmass',      x: 0.38, y: 0.54, h: 0.86, r: 0.56, sharp: 2.9, stretch: 1.7, angle: 50 },
        { name: 'Buttermilk',    x: 0.66, y: 0.38, h: 0.68, r: 0.48, sharp: 2.5, stretch: 1.6, angle: 70 },
        { name: 'Red Mountain',  x: 0.28, y: 0.70, h: 0.74, r: 0.46, sharp: 2.8, stretch: 1.5, angle: 40 }
    ],
    // Whistler Blackcomb: ZWEI dominante Berge, dazwischen ein tiefes Tal
    kanada: [
        { name: 'Whistler Mtn',  x: 0.42, y: 0.62, h: 1.00, r: 0.60, sharp: 3.0, stretch: 1.5, angle: 25 },
        { name: 'Blackcomb',     x: 0.72, y: 0.58, h: 0.98, r: 0.58, sharp: 3.1, stretch: 1.5, angle: 35 },
        { name: 'Seventh Heaven',x: 0.80, y: 0.72, h: 0.86, r: 0.48, sharp: 2.9, stretch: 1.4, angle: 40 },
        { name: 'Symphony Bowl', x: 0.32, y: 0.76, h: 0.82, r: 0.50, sharp: 2.7, stretch: 1.6, angle: 20 },
        { name: 'Rainbow',       x: 0.52, y: 0.36, h: 0.72, r: 0.52, sharp: 2.8, stretch: 1.7, angle: 60 },
        { name: 'Sproatt',       x: 0.22, y: 0.44, h: 0.66, r: 0.46, sharp: 2.6, stretch: 1.5, angle: 15 }
    ],
    // Cerro Catedral / Torres: extrem schroffe Granitnadeln, weite Hochflächen
    anden: [
        { name: 'Cerro Torre',   x: 0.62, y: 0.68, h: 1.00, r: 0.38, sharp: 4.5, stretch: 1.05, angle: 0 },
        { name: 'Fitz Roy',      x: 0.72, y: 0.60, h: 0.98, r: 0.42, sharp: 4.4, stretch: 1.15, angle: 20 },
        { name: 'Catedral',      x: 0.46, y: 0.64, h: 0.88, r: 0.55, sharp: 3.4, stretch: 1.7, angle: 95 },
        { name: 'Punta Nevada',  x: 0.56, y: 0.44, h: 0.82, r: 0.50, sharp: 3.6, stretch: 1.4, angle: 70 },
        { name: 'Paine Grande',  x: 0.80, y: 0.76, h: 0.92, r: 0.44, sharp: 4.1, stretch: 1.2, angle: 40 },
        { name: 'Cuernos',       x: 0.34, y: 0.52, h: 0.80, r: 0.40, sharp: 4.2, stretch: 1.25, angle: 110 },
        { name: 'Altiplano',     x: 0.26, y: 0.76, h: 0.62, r: 0.62, sharp: 2.3, stretch: 2.0, angle: 85 }
    ],
    // Niseko: ein dominanter Vulkankegel (Yōtei) plus sanfte Nebenrücken
    japan: [
        { name: 'Yotei',         x: 0.64, y: 0.64, h: 1.00, r: 0.50, sharp: 3.4, stretch: 1.02, angle: 0 },
        { name: 'Annupuri',      x: 0.40, y: 0.58, h: 0.80, r: 0.58, sharp: 2.6, stretch: 1.5, angle: 70 },
        { name: 'Iwaonupuri',    x: 0.32, y: 0.74, h: 0.70, r: 0.50, sharp: 2.7, stretch: 1.4, angle: 55 },
        { name: 'Konbudake',     x: 0.56, y: 0.40, h: 0.66, r: 0.48, sharp: 2.5, stretch: 1.6, angle: 100 },
        { name: 'Moiwa',         x: 0.24, y: 0.48, h: 0.58, r: 0.44, sharp: 2.6, stretch: 1.4, angle: 40 }
    ]
};

// ============================================================
// CAMPAIGN — 7 Level in aufsteigender Größe & Schwierigkeit
// Jedes Level: eigenes Land, eigene Landschaft (Terrain-Config
// für den prozeduralen Generator), eigenes Farbthema und
// eigene Missions-Ziele.
// ============================================================

export const OBJECTIVE_TYPES = {
    guests_total:   { label: (t) => `${t.toLocaleString()} Besucher insgesamt`, unit: '' },
    current_guests: { label: (t) => `${t} Gäste gleichzeitig im Resort`, unit: '' },
    revenue_total:  { label: (t) => `€${t.toLocaleString()} Gesamtumsatz`, unit: '€' },
    money:          { label: (t) => `€${t.toLocaleString()} Kontostand`, unit: '€' },
    piste_km_total: { label: (t) => `${t} km Pisten gesamt`, unit: 'km' },
    piste_km_blue:  { label: (t) => `${t} km blaue Pisten`, unit: 'km' },
    piste_km_red:   { label: (t) => `${t} km rote Pisten`, unit: 'km' },
    piste_km_black: { label: (t) => `${t} km schwarze Pisten`, unit: 'km' },
    loipe_km:       { label: (t) => `${t} km Langlaufloipe bauen`, unit: 'km' },
    lift_count:     { label: (t) => `${t} Lifte bauen`, unit: '' },
    lift_capacity:  { label: (t) => `Lift mit ${t}+ Personen Kapazität`, unit: '' },
    satisfaction:   { label: (t) => `${t}% Gästezufriedenheit`, unit: '%' },
    hotel_beds:     { label: (t) => `${t} Hotelbetten`, unit: '' },
    gastro_count:   { label: (t) => `${t} Restaurants/Hütten`, unit: '' },
    shop_count:     { label: (t) => `${t} Geschäfte`, unit: '' },
    profit_day:     { label: (t) => `€${t.toLocaleString()} Gewinn an einem Tag`, unit: '€' },
    poi_summit:     { label: (t) => `${t} Gäste am Gipfelkreuz ✝`, unit: '' },
    poi_valley:     { label: (t) => `${t} Gäste am Talkreuz ✝`, unit: '' },
    poi_lake:       { label: (t) => `${t} Gäste am Bergsee-Panorama`, unit: '' },
    // ----- Eigene Einsätze (Selbst fahren): der Spieler muss selbst ran -----
    self_ski_km:    { label: (t) => `${t} km selbst Ski fahren`, unit: 'km', self: true },
    self_loipe_km:  { label: (t) => `${t} km selbst auf der Loipe laufen`, unit: 'km', self: true },
    self_groom_m:   { label: (t) => `${t} m Piste selbst walzen`, unit: 'm', self: true },
    self_rescues:   { label: (t) => (t === 1 ? 'Einen Verletzten selbst bergen' : `${t} Verletzte selbst bergen`), unit: '', self: true },
    biathlon_hits:  { label: (t) => `${t} von 5 Treffern am Schießstand`, unit: '', self: true },
    hockey_goals:   { label: (t) => `${t} Tore auf der Eisbahn schießen`, unit: '', self: true },
    glider_flights: { label: (t) => (t === 1 ? 'Einen Gleitschirmflug landen' : `${t} Gleitschirmflüge landen`), unit: '', self: true },
    glider_loops:   { label: (t) => (t === 1 ? 'Einen Looping am Gleitschirm fliegen' : `${t} Loopings am Gleitschirm fliegen`), unit: '', self: true },
    trick_points:   { label: (t) => `${t.toLocaleString()} Trickpunkte sammeln`, unit: '', self: true },
    race_medal:     { label: (t) => `${['', 'Bronze', 'Silber', 'Gold'][t] || 'Medaille'} auf der Rennstrecke holen`, unit: '', self: true },
    // ----- Wettkämpfe: der Verband vergibt Termine, bis dahin muss die Infrastruktur stehen -----
    comps_held:     { label: (t) => (t === 1 ? 'Einen Wettkampf erfolgreich ausrichten' : `${t} Wettkämpfe erfolgreich ausrichten`), unit: '' },
    comp_join:      { label: (t) => (t === 1 ? 'Bei einem Wettkampf selbst antreten' : `Bei ${t} Wettkämpfen selbst antreten`), unit: '' },
    comp_tier:      { label: (t) => `${COMP_GOAL[t] || 'Einen Wettkampf'} ausrichten`, unit: '' }
};
// Klassen der Wettkämpfe (Reihenfolge wie COMP_TIERS in Scene3D.js; Wert im Ziel = Nummer ab 1)
const COMP_GOAL = ['', 'Eine Vereinsmeisterschaft', 'Einen Bezirkscup', 'Eine Landesmeisterschaft', 'Einen Europacup', 'Einen Weltcup', 'Eine Weltmeisterschaft', 'Die Winterspiele'];
const COMP_NAME = ['–', 'Vereinsmeisterschaft', 'Bezirkscup', 'Landesmeisterschaft', 'Europacup', 'Weltcup', 'Weltmeisterschaft', 'Winterspiele'];

/**
 * Evaluate one objective against manager.getMissionStats().
 * Returns { current, target, done, pct }
 */
export function evaluateObjective(obj, stats) {
    let current = 0;
    switch (obj.type) {
        case 'guests_total':   current = stats.totalGuestsServed; break;
        case 'current_guests': current = stats.currentGuests; break;
        case 'revenue_total':  current = stats.totalRevenue; break;
        case 'money':          current = stats.money; break;
        case 'piste_km_total': current = stats.pisteKmTotal; break;
        case 'piste_km_blue':  current = stats.pisteKmBlue; break;
        case 'piste_km_red':   current = stats.pisteKmRed; break;
        case 'piste_km_black': current = stats.pisteKmBlack; break;
        case 'loipe_km':       current = stats.loipeKm || 0; break;
        case 'lift_count':     current = stats.liftCount; break;
        case 'lift_capacity':  current = stats.maxLiftCapacity; break;
        case 'satisfaction':
            // Zufriedenheit zählt erst ab einer Mindestzahl an Gästen
            current = stats.currentGuests >= (obj.minGuests || 10) ? stats.satisfaction : 0;
            break;
        case 'hotel_beds':     current = stats.hotelBeds; break;
        case 'gastro_count':   current = stats.gastroCount; break;
        case 'shop_count':     current = stats.shopCount; break;
        case 'profit_day':     current = stats.bestDailyProfit; break;
        case 'poi_summit':     current = stats.poiSummit || 0; break;
        case 'poi_valley':     current = stats.poiValley || 0; break;
        case 'poi_lake':       current = stats.poiLake || 0; break;
        case 'self_ski_km':    current = (stats.selfSkiM || 0) / 1000; break;
        case 'self_loipe_km':  current = (stats.selfLoipeM || 0) / 1000; break;
        case 'self_groom_m':   current = stats.selfGroomM || 0; break;
        case 'self_rescues':   current = stats.selfRescues || 0; break;
        case 'biathlon_hits':  current = stats.biathlonBest || 0; break;
        case 'hockey_goals':   current = stats.hockeyGoals || 0; break;
        case 'glider_flights': current = stats.gliderFlights || 0; break;
        case 'glider_loops':   current = stats.gliderLoops || 0; break;
        case 'trick_points':   current = stats.trickPoints || 0; break;
        case 'race_medal':     current = stats.raceMedal || 0; break;
        case 'comps_held':     current = stats.compsHeld || 0; break;
        case 'comp_join':      current = stats.compsJoined || 0; break;
        case 'comp_tier':      current = stats.compTier || 0; break;
        default: current = 0;
    }
    const target = obj.target;
    const done = current >= target;
    const pct = Math.max(0, Math.min(1, target > 0 ? current / target : 0));
    return { current, target, done, pct };
}

export function objectiveLabel(obj) {
    const def = OBJECTIVE_TYPES[obj.type];
    let label = def ? def.label(obj.target) : `${obj.target}`;
    if (obj.type === 'satisfaction' && obj.minGuests) {
        label += ` (ab ${obj.minGuests} Gästen)`;
    }
    return label;
}

export function formatObjectiveValue(obj, value) {
    if (obj.type.startsWith('piste_km') || obj.type.endsWith('_km')) return `${value.toFixed(1)} km`;
    if (obj.type === 'self_groom_m') return `${Math.round(value)} m`;
    if (obj.type === 'comp_tier') return COMP_NAME[Math.round(value)] || '–';
    if (obj.type === 'race_medal') return ['–', 'Bronze', 'Silber', 'Gold'][Math.round(value)] || '–';
    if (obj.type === 'satisfaction') return `${Math.round(value)}%`;
    if (OBJECTIVE_TYPES[obj.type]?.unit === '€') return `€${Math.round(value).toLocaleString()}`;
    return `${Math.round(value).toLocaleString()}`;
}

// ------------------------------------------------------------
// LEVELS
// ------------------------------------------------------------

export const CAMPAIGN_LEVELS = [
    {
        id: 'mittelgebirge',
        index: 0,
        story: {
            chapter: 1, title: 'Der Hang vom Großonkel',
            plot: 'Dein Großonkel hat dir seinen stillgelegten Hang vermacht – und einen Zettel: „Einmal die Winterspiele ausrichten.“ Der Skiclub im Ort sucht dringend einen Heimathang.',
            short: ['Dein Großonkel hat dir diesen Hang vermacht.', 'Dazu einen Zettel: „Einmal die Winterspiele ausrichten.“'],
            brief: 'Bring den Hang wieder zum Laufen: zwei Bahnen, Pisten, eine Kasse und eine Langlaufloipe, für die der Schwarzwald bekannt ist. Und fahr deine erste Abfahrt selbst. Wenn hier Betrieb ist, meldet sich der Verband.',
            outro: 'Der Skiclub hat wieder einen Heimathang. Der Verband hat es gehört – im Alpenvorland wartet dein erster Wettkampf.'
        },
        name: 'Schwarzwald',
        country: 'Deutschland',
        flag: '🇩🇪',
        tagline: 'Sanfte Mittelgebirgshänge — der perfekte Einstieg.',
        description: 'Baue dein erstes kleines Skigebiet zwischen bewaldeten Kuppen. Grüne Täler, ein Bach, viel Wald — und Gäste, die auf ihre erste Abfahrt warten.',
        gridSize: 292,
        startingMoney: 1200000,
        terrain: {
            seed: 20261,
            baseAltitude: 800,
            peakSpread: 0.3,
            peakCount: 4,
            peakHeight: 480,
            outerHills: 3,
            ridges: 2,
            ruggedness: 0.3,
            spires: 0, valleyReach: 0.5, valleyCutDepth: 0.12,
            valleyDepth: 10,
            treeLine: 300,
            snowLine: 30,
            glacierLine: null,
            forestDensity: 0.96,
            forestMix: 'mixed',
            riverCount: 1,
            riverWidth: 1.6,
            lakeCount: 2
        },
        theme: {
            skyTop: [96, 148, 210], skyBottom: [186, 214, 240],
            snowWarmth: 0.35,
            grassLight: [140, 176, 96], grassDark: [96, 132, 70],
            hazeColor: [205, 220, 235]
        },
        objectives: [
            { type: 'poi_summit', target: 5 },
            { type: 'lift_count', target: 2 },
            { type: 'piste_km_total', target: 2.5 },
            { type: 'loipe_km', target: 2 },
            { type: 'guests_total', target: 60 },
            { type: 'revenue_total', target: 60000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_ski_km', target: 1 }
        ]
    },
    {
        id: 'vorland',
        index: 1,
        story: {
            chapter: 2, title: 'Die erste Startnummer',
            plot: 'Der Verband gibt dir eine Chance: eine Vereinsmeisterschaft im Biathlon. Klein, aber es ist dein erster Termin im Kalender. Gegenüber hat ein gewisser Falk Protzmann den Nachbarberg gekauft. Er will deine Gäste.',
            short: ['Hier bekommst du deinen ersten Termin im Kalender:', 'eine Vereinsmeisterschaft im Biathlon.'],
            brief: 'Bau Bahn, Piste und Kasse, dazu eine eigene Loipe zum Üben und den Biathlon-Schießstand – dessen Rundkurs entsteht von selbst und zählt extra. Am Wettkampftag trittst du selbst an: laufen, schießen, Strafrunden.',
            outro: 'Dein erster Wettkampf ist gelaufen, und du standest selbst am Start. Im Wallis wird die Bühne größer.'
        },
        name: 'Alpenvorland',
        country: 'Deutschland',
        flag: '🇩🇪',
        tagline: 'Sanfte Voralpen mit Seen — der nächste Schritt.',
        description: 'Zwischen Seen und Wiesen steigen die ersten richtigen Berge auf. Die Hänge sind länger als im Schwarzwald, aber noch gutmütig — ideal für das erste Gebiet mit Sesselbahn und Hütte.',
        gridSize: 316,
        startingMoney: 1500000,
        terrain: {
            seed: 8153,
            baseAltitude: 900,
            peakSpread: 0.34,
            peakCount: 5,
            peakHeight: 600,
            outerHills: 3,
            ridges: 2,
            ruggedness: 0.3,
            spires: 0, valleyReach: 0.55, valleyCutDepth: 0.12,
            valleyDepth: 10,
            treeLine: 320,
            snowLine: 26,
            glacierLine: null,
            forestDensity: 0.8,
            forestMix: 'mixed',
            riverCount: 1,
            riverWidth: 1.8,
            lakeCount: 4
        },
        theme: {
            skyTop: [88, 142, 208], skyBottom: [184, 212, 240],
            snowWarmth: 0.28,
            grassLight: [136, 172, 94], grassDark: [92, 128, 68],
            hazeColor: [203, 218, 236]
        },
        objectives: [
            { type: 'poi_summit', target: 8 },
            { type: 'lift_count', target: 3 },
            { type: 'piste_km_total', target: 5 },
            { type: 'loipe_km', target: 3 },
            { type: 'guests_total', target: 100 },
            { type: 'gastro_count', target: 1 },
            { type: 'revenue_total', target: 130000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_loipe_km', target: 0.5 },
            { type: 'biathlon_hits', target: 3 },
            { type: 'comps_held', target: 1 },
            { type: 'comp_join', target: 1 }
        ]
    },
    {
        id: 'schweiz',
        index: 2,
        story: {
            chapter: 3, title: 'Stangenwald',
            plot: 'Im Wallis schaut der Bezirk zu. Zwischen Viertausendern sollst du zeigen, dass du mehr kannst als ein Vereinsfest. Falk Protzmann ist auch schon da und baut auf der anderen Talseite.',
            short: ['Hier schaut der Bezirk zu.', 'Zeig zwischen den Viertausendern, was du kannst.'],
            brief: 'Bau ein Gebiet mit roten und schwarzen Pisten, steck einen Slalomhang auf extrabreiter Piste und leg eine Höhenloipe an. Richte zwei Wettkämpfe aus und fahr mindestens einen selbst mit.',
            outro: 'Zwei Wettkämpfe, und die Zeitung schreibt deinen Namen richtig. Savoyen ruft – dort geht es um den Landestitel.'
        },
        name: 'Walliser Alpen',
        country: 'Schweiz',
        flag: '🇨🇭',
        tagline: 'Viertausender und ewiges Eis.',
        description: 'Unter den höchsten Gipfeln der Alpen wartet ein gewaltiger Gletscher. Baue ein nobles Resort im Stil von Zermatt — mit Gletscherskigebiet und Panorama-Gondeln.',
        gridSize: 356,
        startingMoney: 2200000,
        terrain: {
            seed: 1291,
            baseAltitude: 1620,
            peakSpread: 0.4,
            peakCount: 7,
            peakHeight: 980,
            outerHills: 3,
            ridges: 4,
            ruggedness: 0.42,
            spires: 2,
            valleyDepth: 10,
            treeLine: 300,
            snowLine: 12,
            glacierLine: 560,
            forestDensity: 0.55,
            forestMix: 'conifer',
            riverCount: 0,
            riverWidth: 2.2,
            lakeCount: 3
        },
        theme: {
            skyTop: [70, 128, 200], skyBottom: [172, 204, 236],
            snowWarmth: -0.1,
            grassLight: [130, 168, 96], grassDark: [90, 126, 70],
            hazeColor: [198, 212, 234]
        },
        objectives: [
            { type: 'poi_summit', target: 15 },
            { type: 'poi_valley', target: 10 },
            { type: 'piste_km_total', target: 9 },
            { type: 'piste_km_red', target: 2 },
            { type: 'piste_km_black', target: 1 },
            { type: 'loipe_km', target: 3 },
            { type: 'guests_total', target: 250 },
            { type: 'lift_capacity', target: 12 },
            { type: 'hotel_beds', target: 30 },
            { type: 'revenue_total', target: 400000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_rescues', target: 1 },
            { type: 'glider_flights', target: 1 },
            { type: 'comps_held', target: 2 },
            { type: 'comp_join', target: 1 }
        ]
    },
    {
        id: 'frankreich',
        index: 3,
        story: {
            chapter: 4, title: 'Zwischen den Toren',
            plot: 'Savoyen ist riesig, und dein Rivale Falk Protzmann gegenüber hat teure Freunde. Der Verband will sehen, wer die Landesmeisterschaft stemmt.',
            short: ['Savoyen ist riesig.', 'Der Verband sucht jemanden für die Landesmeisterschaft.'],
            brief: 'Bau groß: Riesenslalom-Strecke, Schanze oder Halfpipe, dazu Betten und Tribünen. Richte Wettkämpfe bis zum Bezirkscup aus und tritt bei zweien selbst an.',
            outro: 'Savoyen hat geliefert. In Tirol wartet die Landesmeisterschaft – und ein Publikum, das jede Kurve kennt.'
        },
        name: 'Savoyer Alpen',
        country: 'Frankreich',
        flag: '🇫🇷',
        tagline: 'Das größte Skigebiet der Welt bauen.',
        description: 'Weite Hochtäler wie in Les Trois Vallées: verbinde mehrere Berge zu einem riesigen Liftverbund. Gletscher, endlose Grate und französische Gastronomie.',
        gridSize: 372,
        startingMoney: 2600000,
        terrain: {
            seed: 1789,
            baseAltitude: 1400,
            peakSpread: 0.46,
            peakCount: 7,
            peakHeight: 900,
            outerHills: 4,
            ridges: 4,
            ruggedness: 0.36,
            valleyDepth: 10,
            treeLine: 330,
            snowLine: 10,
            glacierLine: 560,
            forestDensity: 0.6,
            forestMix: 'conifer',
            riverCount: 1,
            riverWidth: 2.0,
            lakeCount: 3,
            stretch: 1.5,
            stretchAxis: 'y'
        },
        theme: {
            skyTop: [84, 138, 206], skyBottom: [180, 208, 238],
            snowWarmth: 0.05,
            grassLight: [134, 170, 98], grassDark: [92, 128, 72],
            hazeColor: [202, 214, 234]
        },
        objectives: [
            { type: 'poi_valley', target: 15 },
            { type: 'piste_km_total', target: 12 },
            { type: 'piste_km_red', target: 2 },
            { type: 'piste_km_black', target: 1 },
            { type: 'lift_count', target: 4 },
            { type: 'guests_total', target: 400 },
            { type: 'gastro_count', target: 2 },
            { type: 'satisfaction', target: 74, minGuests: 25 },
            { type: 'revenue_total', target: 600000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_groom_m', target: 300 },
            { type: 'trick_points', target: 500 },
            { type: 'comp_tier', target: 2 },
            { type: 'comp_join', target: 2 }
        ]
    },
    {
        id: 'alpen',
        index: 1,
        story: {
            chapter: 5, title: 'Heimspiel in Tirol',
            plot: 'Tirol kennt jeden Schwung. Wer hier eine Landesmeisterschaft ausrichtet, ist im Verband kein Unbekannter mehr. Leider auch Falk Protzmann nicht, der gegenüber wieder baut.',
            short: ['Tirol kennt jeden Schwung.', 'Wer hier besteht, ist im Verband kein Unbekannter mehr.'],
            brief: 'Bring Gäste, Einkehr und Stimmung zusammen und arbeite dich bis zur Landesmeisterschaft hoch. Zwei Wettkämpfe bestreitest du selbst.',
            outro: 'Landesmeisterschaft in Tirol – abgehakt. In den Dolomiten schaut zum ersten Mal Europa zu.'
        },
        name: 'Tiroler Alpen',
        country: 'Österreich',
        flag: '🇦🇹',
        tagline: 'Das klassische Alpenpanorama — groß und bekannt.',
        description: 'Steilere Hänge, echte Gipfel und anspruchsvollere Gäste. Zeit für rote Pisten und die erste Hütte mit Kaiserschmarrn.',
        gridSize: 340,
        startingMoney: 2750000,
        terrain: {
            seed: 4711,
            baseAltitude: 1400,
            peakSpread: 0.38,
            peakCount: 6,
            peakHeight: 820,
            outerHills: 3,
            ridges: 3,
            ruggedness: 0.34,
            spires: 3, valleyReach: 0.6,
            valleyDepth: 10,
            treeLine: 330,
            snowLine: 18,
            glacierLine: 520,
            forestDensity: 0.65,
            forestMix: 'conifer',
            riverCount: 0,
            riverWidth: 2.0,
            lakeCount: 3,
            stretch: 1.7,
            stretchAxis: 'x'
        },
        theme: {
            skyTop: [80, 136, 205], skyBottom: [178, 208, 238],
            snowWarmth: 0.15,
            grassLight: [128, 165, 92], grassDark: [88, 124, 66],
            hazeColor: [200, 216, 236]
        },
        objectives: [
            { type: 'poi_summit', target: 12 },
            { type: 'piste_km_total', target: 10 },
            { type: 'piste_km_red', target: 2 },
            { type: 'piste_km_black', target: 1 },
            { type: 'guests_total', target: 320 },
            { type: 'gastro_count', target: 2 },
            { type: 'satisfaction', target: 75, minGuests: 25 },
            { type: 'revenue_total', target: 500000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_rescues', target: 3 },
            { type: 'biathlon_hits', target: 5 },
            { type: 'comp_tier', target: 3 },
            { type: 'comp_join', target: 2 }
        ]
    },
    {
        id: 'italien',
        index: 4,
        story: {
            chapter: 6, title: 'Europa schaut zu',
            plot: 'Unter den bleichen Türmen der Dolomiten vergibt der Verband den ersten Europacup. Die Abfahrt hier hat Kanten, über die man spricht. Falk Protzmann will ihn auf seine Talseite holen.',
            short: ['Hier vergibt der Verband den ersten Europacup.', 'Die Abfahrt hat Kanten, über die man spricht.'],
            brief: 'Bau die Abfahrtsstrecke und die Tribünen dazu, hol dir selbst eine Medaille auf einer Rennstrecke und richte einen Europacup aus. Zwei Starts gehen auf dein Konto.',
            outro: 'Der Europacup war ein Fest. Der Verband schickt dich in den Norden – dort entscheidet sich, ob du Weltcup kannst.'
        },
        name: 'Dolomiten',
        country: 'Italien',
        flag: '🇮🇹',
        tagline: 'Bleiche Felstürme über sanften Almwiesen.',
        description: 'Die Dolomiten: senkrechte helle Kalkwände und schroffe Zinnen ragen aus überraschend flachen, weiten Hängen. Perfektes Genussskifahren mit Aperitivo-Kultur zwischen den Felstürmen.',
        gridSize: 380,
        startingMoney: 2900000,
        terrain: {
            seed: 1861,
            baseAltitude: 1500,
            peakSpread: 0.4,
            peakCount: 6,
            peakHeight: 860,
            outerHills: 3,
            ridges: 5,
            ruggedness: 0.62,
            valleyDepth: 12,
            treeLine: 300,
            snowLine: 12,
            glacierLine: 560,
            forestDensity: 0.5,
            forestMix: 'conifer',
            riverCount: 0,
            riverWidth: 1.8,
            lakeCount: 2
        },
        theme: {
            skyTop: [92, 146, 208], skyBottom: [196, 216, 240],
            snowWarmth: 0.25,
            grassLight: [150, 176, 104], grassDark: [104, 132, 76],
            hazeColor: [214, 220, 232]
        },
        objectives: [
            { type: 'poi_summit', target: 15 },
            { type: 'piste_km_total', target: 12 },
            { type: 'piste_km_red', target: 3 },
            { type: 'gastro_count', target: 2 },
            { type: 'guests_total', target: 400 },
            { type: 'satisfaction', target: 76, minGuests: 25 },
            { type: 'revenue_total', target: 600000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'glider_loops', target: 1 },
            { type: 'hockey_goals', target: 3 },
            { type: 'race_medal', target: 1 },
            { type: 'comp_tier', target: 4 },
            { type: 'comp_join', target: 2 }
        ]
    },
    {
        id: 'norwegen',
        index: 5,
        story: {
            chapter: 7, title: 'Nordlichter',
            plot: 'Norwegen ist das Land der Loipen. Hier zählt nicht das Spektakel, sondern ob Strecke, Schießstand und Schanze auf den Punkt bereit sind. Protzmann baut gegenüber trotzdem goldene Türme.',
            short: ['Norwegen ist das Land der Loipen.', 'Strecke, Schießstand und Schanze müssen auf den Punkt bereit sein.'],
            brief: 'Bau am Fjord ein ruhiges, gutes Gebiet mit Loipe, Schießstand und Schanze. Halte den Europacup und lauf und spring selbst mit.',
            outro: 'Der Norden nickt anerkennend – das ist dort viel. Jetzt geht es über den Atlantik: Weltcup in den Rocky Mountains.'
        },
        name: 'Fjordland',
        country: 'Norwegen',
        flag: '🇳🇴',
        tagline: 'Schnee bis ans Wasser, Gletscher am Gipfel.',
        description: 'Hoch über den Fjorden: tiefer Schnee bis ins Tal, ein Gletscherfeld am Grat und lange, kalte Abfahrten. Deine Gäste bleiben über Nacht — baue Hotels.',
        gridSize: 388,
        startingMoney: 3200000,
        terrain: {
            seed: 8841,
            baseAltitude: 300,
            peakSpread: 0.42,
            peakCount: 5,
            peakHeight: 760,
            outerHills: 2,
            ridges: 3,
            ruggedness: 0.38,
            valleyDepth: 8,
            treeLine: 200,
            snowLine: 0,
            glacierLine: 430,
            forestDensity: 0.5,
            forestMix: 'winter',
            riverCount: 1,
            riverWidth: 3.2,
            lakeCount: 11,
            // Küstenlevel: ein Streifen Meer am Kartenrand
            ocean: 0.3,
            stretch: 2.0,
            stretchAxis: 'y'
        },
        theme: {
            skyTop: [70, 110, 168], skyBottom: [160, 192, 226],
            snowWarmth: -0.35,
            grassLight: [120, 150, 110], grassDark: [84, 112, 82],
            hazeColor: [190, 208, 230]
        },
        objectives: [
            { type: 'poi_lake', target: 10 },
            { type: 'piste_km_total', target: 10 },
            { type: 'piste_km_red', target: 2 },
            { type: 'hotel_beds', target: 20 },
            { type: 'guests_total', target: 300 },
            { type: 'lift_capacity', target: 8 },
            { type: 'revenue_total', target: 450000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_loipe_km', target: 2 },
            { type: 'self_groom_m', target: 600 },
            { type: 'comp_tier', target: 4 },
            { type: 'comp_join', target: 2 }
        ]
    },
    {
        id: 'rockies',
        index: 6,
        story: {
            chapter: 8, title: 'Weltcup-Zirkus',
            plot: 'Der Weltcup kommt in die Rockies – mit Fernsehen, Sponsoren und einem Tross, der Betten braucht. Viele Betten. Und mit Falk Protzmann, der auf der anderen Talseite wartet.',
            short: ['Der Weltcup kommt in die Rockies.', 'Mit Fernsehen, Sponsoren und einem Tross, der Betten braucht.'],
            brief: 'Bau steil und groß, mit Hotels und Tribünen für Zehntausende. Richte einen Weltcup aus und geh bei drei Wettkämpfen selbst an den Start.',
            outro: 'Ein Weltcup in den Rockies, und du mittendrin. In Kanada will der Verband sehen, ob das kein Zufall war.'
        },
        name: 'Rocky Mountains',
        country: 'USA',
        flag: '🇺🇸',
        tagline: 'Big Mountain Skiing — steil, hoch, wild.',
        description: 'Schroffe Grate, hohe Gipfel und die ersten schwarzen Abfahrten. Amerikanische Gäste erwarten großes Kino: lange Lifte und breite Bowls.',
        gridSize: 404,
        startingMoney: 3800000,
        terrain: {
            seed: 1776,
            baseAltitude: 2500,
            peakSpread: 0.45,
            peakCount: 6,
            peakHeight: 900,
            outerHills: 3,
            ridges: 4,
            ruggedness: 0.46,
            valleyDepth: 10,
            treeLine: 360,
            snowLine: 0,
            glacierLine: 600,
            forestDensity: 0.9,
            forestMix: 'conifer',
            riverCount: 1,
            riverWidth: 2.2,
            lakeCount: 3
        },
        theme: {
            skyTop: [64, 124, 200], skyBottom: [172, 204, 236],
            snowWarmth: 0.0,
            grassLight: [150, 160, 100], grassDark: [104, 118, 74],
            hazeColor: [198, 212, 232]
        },
        objectives: [
            { type: 'poi_summit', target: 20 },
            { type: 'piste_km_total', target: 14 },
            { type: 'piste_km_black', target: 2 },
            { type: 'lift_count', target: 4 },
            { type: 'guests_total', target: 600 },
            { type: 'satisfaction', target: 75, minGuests: 25 },
            { type: 'revenue_total', target: 800000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'trick_points', target: 2000 },
            { type: 'self_rescues', target: 4 },
            { type: 'comp_tier', target: 5 },
            { type: 'comp_join', target: 3 }
        ]
    },
    {
        id: 'kanada',
        index: 7,
        story: {
            chapter: 9, title: 'Die Generalprobe',
            plot: 'Kanada ist die Generalprobe. Der Verband prüft jedes Detail: Anreise, Betten, Pisten, Ablauf. Wer hier patzt, ist raus aus dem Rennen um die Spiele. Und Protzmann hat dem Verband eine Mappe über dich geschickt.',
            short: ['Kanada ist deine Generalprobe.', 'Der Verband prüft Anreise, Betten, Pisten und Ablauf.'],
            brief: 'Bau ein Gebiet, das auch im Alltag Gewinn macht, und bestätige den Weltcup. Drei Starts und eine Silbermedaille auf der Rennstrecke gehören dazu.',
            outro: 'Generalprobe bestanden. Der Verband gibt dir die Weltmeisterschaft – in den Anden, am Ende der Welt.'
        },
        name: 'British Columbia',
        country: 'Kanada',
        flag: '🇨🇦',
        tagline: 'Endlose Wälder, tiefverschneite Seen.',
        description: 'Powder ohne Ende zwischen riesigen Nadelwäldern und zugefrorenen Seen. Ein komplettes Resort mit Hotels, Gastronomie und Shopping ist gefragt.',
        gridSize: 420,
        startingMoney: 4500000,
        terrain: {
            seed: 1867,
            baseAltitude: 900,
            peakSpread: 0.48,
            peakCount: 6,
            peakHeight: 960,
            outerHills: 4,
            ridges: 3,
            ruggedness: 0.4,
            valleyDepth: 8,
            treeLine: 340,
            snowLine: 0,
            glacierLine: 620,
            forestDensity: 0.9,
            forestMix: 'conifer',
            riverCount: 0,
            riverWidth: 2.6,
            lakeCount: 6,
            stretch: 1.6,
            stretchAxis: 'x'
        },
        theme: {
            skyTop: [58, 112, 186], skyBottom: [164, 198, 232],
            snowWarmth: -0.15,
            grassLight: [126, 158, 104], grassDark: [86, 118, 74],
            hazeColor: [192, 208, 230]
        },
        objectives: [
            { type: 'poi_lake', target: 20 },
            { type: 'piste_km_total', target: 16 },
            { type: 'piste_km_red', target: 3 },
            { type: 'piste_km_black', target: 2 },
            { type: 'guests_total', target: 1000 },
            { type: 'hotel_beds', target: 60 },
            { type: 'gastro_count', target: 2 },
            { type: 'profit_day', target: 5000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'glider_flights', target: 3 },
            { type: 'hockey_goals', target: 5 },
            { type: 'race_medal', target: 2 },
            { type: 'comp_tier', target: 5 },
            { type: 'comp_join', target: 3 }
        ]
    },
    {
        id: 'anden',
        index: 8,
        story: {
            chapter: 10, title: 'Am Ende der Welt',
            plot: 'Eine Weltmeisterschaft in den Anden: dünne Luft, weite Wege, riesige Hänge. Es ist die letzte Prüfung vor der Vergabe der Winterspiele. Für Protzmann drüben ist es die letzte Kreditlinie.',
            short: ['Dünne Luft, weite Wege, riesige Hänge.', 'Die Weltmeisterschaft ist die letzte Prüfung vor den Winterspielen.'],
            brief: 'Bau das größte Gebiet deiner Laufbahn und richte die Weltmeisterschaft aus. Bei drei Wettkämpfen stehst du selbst im Starthaus.',
            outro: 'Weltmeisterschaft in den Anden – die Kommission hat entschieden. Die Winterspiele gehen nach Hokkaidō. Zu dir.'
        },
        name: 'Patagonien',
        country: 'Chile / Argentinien',
        flag: '🇨🇱',
        tagline: 'Skifahren am Ende der Welt.',
        description: 'Karge Grate, gewaltige Gletscher und Wind aus der Ferne des Pazifiks. Kaum Wald, dafür extreme Höhen — hier trennt sich die Spreu vom Pulverschnee.',
        gridSize: 452,
        startingMoney: 5500000,
        terrain: {
            seed: 3333,
            baseAltitude: 1800,
            peakSpread: 0.5,
            peakCount: 7,
            peakHeight: 1150,
            outerHills: 3,
            ridges: 5,
            ruggedness: 0.58,
            spires: 8, spireHeight: 0.9, valleyReach: 0.6,
            valleyDepth: 10,
            treeLine: 190,
            snowLine: 0,
            glacierLine: 720,
            forestDensity: 0.3,
            forestMix: 'winter',
            riverCount: 0,
            riverWidth: 2.0,
            lakeCount: 3
        },
        theme: {
            skyTop: [76, 116, 178], skyBottom: [176, 200, 226],
            snowWarmth: -0.25,
            grassLight: [156, 152, 104], grassDark: [112, 112, 78],
            hazeColor: [196, 208, 226]
        },
        objectives: [
            { type: 'poi_summit', target: 25 },
            { type: 'poi_valley', target: 15 },
            { type: 'piste_km_total', target: 20 },
            { type: 'piste_km_black', target: 4 },
            { type: 'lift_count', target: 6 },
            { type: 'lift_capacity', target: 40 },
            { type: 'guests_total', target: 1500 },
            { type: 'satisfaction', target: 78, minGuests: 35 },
            { type: 'revenue_total', target: 1500000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_ski_km', target: 8 },
            { type: 'glider_loops', target: 2 },
            { type: 'comp_tier', target: 6 },
            { type: 'comp_join', target: 3 }
        ]
    },
    {
        id: 'japan',
        index: 9,
        story: {
            chapter: 11, title: 'Die Winterspiele',
            plot: 'Hokkaidō, der leichteste Schnee der Welt – und der Zettel deines Großonkels in der Jackentasche. Die Winterspiele kommen zu dir. Falk Protzmann auch.',
            short: ['Hokkaidō, der leichteste Schnee der Welt.', 'Die Winterspiele kommen zu dir.'],
            brief: 'Bau alles, was du gelernt hast: alle Strecken, tausend Betten, Tribünen für Vierzigtausend. Richte die Winterspiele aus und tritt viermal selbst an.',
            outro: 'Die Flamme ist erloschen, das Tal ist still. Einmal die Winterspiele ausrichten – erledigt. Dein Großonkel hätte gegrinst.'
        },
        name: 'Hokkaidō',
        country: 'Japan',
        flag: '🇯🇵',
        tagline: 'Japow — der leichteste Schnee der Welt.',
        description: 'Ein perfekter Vulkankegel, Birkenwälder im Pulverschnee und Onsen im Tal. Das große Finale: ein Weltklasse-Resort mit allem, was dazugehört.',
        gridSize: 484,
        startingMoney: 7000000,
        terrain: {
            seed: 7227,
            baseAltitude: 500,
            peakSpread: 0.45,
            peakCount: 5,
            peakHeight: 880,
            volcano: true,
            outerHills: 4,
            ridges: 3,
            ruggedness: 0.3,
            valleyDepth: 10,
            treeLine: 320,
            snowLine: 15,
            glacierLine: 640,
            forestDensity: 0.97,
            forestMix: 'mixed',
            riverCount: 1,
            riverWidth: 1.8,
            lakeCount: 3,
            // Küstenlevel: ein Streifen Meer am Kartenrand
            ocean: 0.24,
            stretch: 1.4,
            stretchAxis: 'x'
        },
        theme: {
            skyTop: [110, 148, 200], skyBottom: [200, 216, 236],
            snowWarmth: 0.1,
            grassLight: [138, 168, 108], grassDark: [96, 128, 80],
            hazeColor: [212, 220, 234]
        },
        objectives: [
            { type: 'poi_summit', target: 30 },
            { type: 'poi_valley', target: 20 },
            { type: 'piste_km_total', target: 22 },
            { type: 'piste_km_blue', target: 5 },
            { type: 'piste_km_red', target: 5 },
            { type: 'piste_km_black', target: 3 },
            { type: 'guests_total', target: 2500 },
            { type: 'hotel_beds', target: 120 },
            { type: 'satisfaction', target: 80, minGuests: 50 },
            { type: 'profit_day', target: 15000 },
            // eigener Einsatz: das schafft nur, wer selbst fährt
            { type: 'self_rescues', target: 6 },
            { type: 'trick_points', target: 4000 },
            { type: 'comp_tier', target: 7 },
            { type: 'comp_join', target: 4 }
        ]
    }
];

// Die Reihenfolge im Feld IST die Reihenfolge der Kampagne
CAMPAIGN_LEVELS.forEach((lvl, i) => { lvl.index = i; });

// Sandbox-Standardwerte (frei einstellbar im Menü)
export const SANDBOX_DEFAULTS = {
    gridSize: 388,
    startingMoney: 5000000,
    terrain: {
        seed: 12345,
        baseAltitude: 1200,
        peakSpread: 0.42,
        peakCount: 4,
        peakHeight: 800,
        outerHills: 3,
        ridges: 3,
        ruggedness: 0.5,
        valleyDepth: 10,
        treeLine: 280,
        snowLine: 40,
        glacierLine: null,
        forestDensity: 0.7,
        forestMix: 'conifer',
        riverCount: 1,
        riverWidth: 2.0,
        lakeCount: 1
    },
    theme: {
        skyTop: [80, 136, 205], skyBottom: [178, 208, 238],
        snowWarmth: 0.1,
        grassLight: [130, 165, 95], grassDark: [90, 125, 68],
        hazeColor: [200, 216, 236]
    }
};

// ------------------------------------------------------------
// Fortschritt (localStorage)
// ------------------------------------------------------------
const PROGRESS_KEY = 'tycoon_campaign_progress_v1';

export function loadProgress() {
    try {
        const raw = localStorage.getItem(PROGRESS_KEY);
        if (!raw) return { completed: [] };
        const data = JSON.parse(raw);
        return { completed: Array.isArray(data.completed) ? data.completed : [] };
    } catch {
        return { completed: [] };
    }
}

export function saveProgress(progress, { silent = false } = {}) {
    try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch { /* storage unavailable */ }
    // Meldet die Änderung, damit der Fortschritt mit dem Konto abgeglichen wird
    // (siehe auth/progressSync.js). silent: der Abgleich selbst hat gespeichert.
    if (!silent && typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('mt:progress'));
    }
}

export function markLevelCompleted(levelId) {
    const progress = loadProgress();
    if (!progress.completed.includes(levelId)) {
        progress.completed.push(levelId);
        saveProgress(progress);
    }
    return progress;
}

export function isLevelUnlocked(levelIndex, progress) {
    // Das nächste Level gibt es erst, wenn das davor geschafft ist. Wer früher schon weiter war (die Reihenfolge
    // der Kampagne hat sich geändert), behält alles bis dorthin. Beim Entwickeln und für Admins ist alles frei.
    if (levelIndex === 0 || import.meta.env?.DEV) return true;
    try { if (localStorage.getItem('mt.role') === 'admin') return true; } catch { /* privater Modus */ }
    // offen ist alles bis einschließlich des Levels NACH dem weitesten, das schon geschafft wurde
    let furthest = -1;
    CAMPAIGN_LEVELS.forEach((l, i) => { if (progress.completed.includes(l.id)) furthest = i; });
    return levelIndex <= furthest + 1;
}
