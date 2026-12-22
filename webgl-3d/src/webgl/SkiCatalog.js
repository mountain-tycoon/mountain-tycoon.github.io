// ============================================================
// KATALOG DER ANKLEIDE (Dez. 2026, Wunsch: „alle Marken, verschiedene Farben, nicht repetitiv und sehr smart").
//
// Jedes Stück ist ein MODELL eines erfundenen Herstellers mit eigenem Schnitt bzw. Muster und mehreren FARBSTELLUNGEN.
// Keine echten Marken, keine nachgebauten Dekore. Ein neues Stück = ein Eintrag; `SkiOutfits.js` setzt daraus das Outfit
// zusammen, `WardrobeThumbs.jsx` zeichnet das Vorschaubild, `StyleAdvisor.js` sucht Passendes heraus.
//   id     bleibt für immer (gespeicherte Auswahl), Farbstellung = Index in `cols` (nur hinten anfügen)
//   tags   Stil für die Beratung: chic · sport · free · retro · warm · wild
//   cols   [Name, Farben …] – die Reihenfolge der Farben steht je Liste in `F_…`
// ============================================================

// Hersteller der Bekleidung: ein Satz, wofür die Marke steht (steht im Editor, sobald man nach ihr filtert)
export const BRANDS = {
    Bognar: 'Eleganz von der Sonnenterrasse bis zur letzten Abfahrt.', Monclair: 'Daunen, Glanz und keine Eile.', Mammuth: 'Für Wände, vor denen andere umdrehen.',
    Ortofox: 'Schnitt und Farbe vom langen Aufstieg.', Spyda: 'Laut, schnell, unübersehbar.', Burten: 'Aus dem Park, für den Park.', Fraktion: 'Freeride ohne Kompromiss.',
    'Peak Pension': 'Klare Flächen, skandinavisch ruhig.', 'Hagelöfs': 'Nordische Hüllen mit Landkarte im Kopf.', Kjuss: 'Sitzt wie angegossen.', Descento: 'Rennanzüge für die Uhr.',
    Ellessa: 'Streifen, Sonne, achtziger Jahre.', 'Schöffl': 'Warm eingepackt auf jede Hütte.', Zieners: 'Ehrliche Skikleidung für jeden Tag.', Nordwandl: 'Strick, der nach Winter riecht.',
    Lodenfrei: 'Wolle, Karo und Geduld.', 'Sportalm-Sepp': 'Tracht trifft Tiefschnee.', Gipfelwerk: 'Aus der eigenen Werkstatt.',
    Atomik: 'Rennstall mit rotem Herzen.', Hedd: 'Technik in Schwarz und Weiß.', Rossignal: 'Klassiker mit drei Farben.', Fischerl: 'Gelb. Präzise. Schnell.', 'Völkel': 'Von Hand gebaut, hart im Eis.',
    Salomo: 'Leicht, blau, vielseitig.', Blizzart: 'Orange gegen Schlechtwetter.', Nordika: 'Breite Schulter, tiefer Schwung.', Elahn: 'Grün und wendig.', K3: 'Frech aus dem Park.',
    'Stöckl': 'Manufaktur aus den Bergen.', Dynastern: 'Blau-gelb auf Bestzeit.', Langer: 'Schuhe für Leute, die Ernst machen.', Teknika: 'Fester Schaft, warmer Fuß.',
    Reuschel: 'Handschuhe mit Griff.', Hesterna: 'Leder wie vom Sattler.', Uvexx: 'Helme und Gläser mit klarer Sicht.', Okuley: 'Gläser in allen Spiegelfarben.', Poccio: 'Ruhige Formen, volle Deckung.'
};

const colsOf = (names, list) => list.map(([name, ...v]) => { const c = {}; names.forEach((n, i) => { if (v[i] !== undefined && v[i] !== null) c[n] = v[i]; }); return { name, c }; });
const K = 0x16191e, W = 0xf2f1ec;

// ---------- Oberteile ----------
const F_TOP = ['jacket', 'yoke', 'sleeve', 'panel', 'trim'];
const TB = { bands: 0, pack: false, packCol: 0x22272f, glove: K, fit: 'normal' };
const top = (id, brand, name, kind, tags, f, list, text) => ({ ...TB, id, brand, name, topName: name, kind, tags, text, ...f, cols: colsOf(F_TOP, list) });
const J = 'jacket', SH = { torso: J, fit: 'loose', pack: true };
export const TOPS = [
    top('j_engadin', 'Bognar', 'Engadin', 'Steppjacke', ['chic'], { torso: J }, [
        ['Champagner', 0xe6d9be, 0xf4efe2, null, 0xb08d4a, 0xb08d4a], ['Nachtblau', 0x1b2a4a, 0x24365e, null, 0xc9a24a, 0xc9a24a], ['Bordeaux', 0x6e1f2e, 0x561623, null, 0xe6d9be, 0xe6d9be],
        ['Tannengrün', 0x1f4a3a, 0x17382c, null, 0xe6d9be, 0xc9a24a], ['Schwarz', 0x15171b, 0x22262c, null, 0xc9a24a, 0xc9a24a]], 'Gesteppte Daune mit Goldkante.'),
    top('j_puder', 'Monclair', 'Puderzucker', 'Steppjacke', ['chic', 'warm'], { torso: J }, [
        ['Schnee', 0xf6f5f1, null, null, 0xd8d6ce, 0x1b1d22], ['Rosé', 0xe8b7b4, null, null, 0xf4e4e0, 0x5a2f38], ['Flieder', 0xa99ac8, null, null, 0xe5e0f0, 0x3c3258],
        ['Karamell', 0xb57a45, null, null, 0xe8d5b8, 0x3a2416], ['Lackschwarz', 0x101216, null, null, 0x2b2f36, 0xf6f5f1], ['Kirsche', 0xb01c2e, null, null, 0x5a0f18, 0xf6f5f1]], 'Einfarbig von oben bis unten – mehr braucht es nicht.'),
    top('j_wetter', 'Zieners', 'Wetterfleck', 'Skijacke', ['sport'], { torso: J, bands: 1 }, [
        ['Feuer/Marine', 0xe2492c, 0x1c2c4c, null, 0x1c2c4c, W], ['Himmel/Weiß', 0x3f8fd0, W, null, 0x1c2c4c, W], ['Zitrone/Grau', 0xe9cc2e, 0x4a525d, null, 0x4a525d, W],
        ['Petrol/Orange', 0x1c6470, 0xf08a2c, null, 0x123f48, 0xf08a2c], ['Beere/Rosa', 0x8e2457, 0xe58bb0, null, 0x5b1236, W]], 'Zweifarbige Passe, die man am Lift wiedererkennt.'),
    top('j_kjuss', 'Kjuss', 'Tempo 90', 'Schmale Jacke', ['sport', 'chic'], { torso: J, fit: 'tight' }, [
        ['Grafit', 0x343a44, null, 0x22272f, 0x22272f, 0x4cc3e0], ['Signalrot', 0xcf2230, null, 0x8f1420, 0x15171b, W], ['Eisblau', 0x9fc4dc, null, 0x6f9fc0, 0x1c2c4c, W], ['Elfenbein', 0xeee8d8, null, 0xd9cfb6, 0x15171b, 0xcf2230]], 'Eng geschnitten, Ärmel eine Spur dunkler.'),
    top('j_spyda', 'Spyda', 'Blitzeis', 'Skijacke', ['sport', 'wild'], { torso: J, pattern: 'bolt' }, [
        ['Gift', 0x15171b, null, null, 0x9be53a, 0x4d7a1a], ['Lava', 0x1a1416, null, null, 0xff5a1f, 0x9a1f12], ['Polar', 0xf2f4f6, null, null, 0x2e7fe0, 0x15223c], ['Ultraviolett', 0x2a1650, null, null, 0xd05cff, 0x5fe0ff]], 'Zacken quer über Brust und Ärmel.'),
    top('j_retro84', 'Ellessa', 'Retro 84', 'Skijacke', ['retro', 'wild'], { torso: J, pattern: 'stripes' }, [
        ['Riviera', 0xf4efe2, null, null, 0x1f5fa8, 0xd9412b], ['Eisdiele', 0x7fd1c4, null, null, 0xf5a3b8, 0xfaf3d8], ['Mandarine', 0x1c2c4c, null, null, 0xf08a2c, 0xf6e7b0], ['Kaugummi', 0xf07fb0, null, null, 0x3fc3d6, 0xf7ee6a]], 'Breite Brustbänder wie auf alten Postkarten.'),
    top('j_heimweh', 'Schöffl', 'Heimweh', 'Weste über Strick', ['warm'], { torso: 'vest' }, [], 'Steppweste, darunter ein Pullover.'),
    top('s_steilwand', 'Mammuth', 'Steilwand', 'Weite Shell', ['free'], { ...SH }, [
        ['Gletscher', 0x2f7fa8, 0xf08a2c, 0x25678a, 0x123446, 0xf08a2c], ['Rost', 0xb5482a, 0x2a2f38, 0x9a3b20, 0x2a2f38, 0xe9d8b8], ['Moos', 0x6d7a3c, 0xe3c64a, 0x59652f, 0x2b301a, 0xe3c64a],
        ['Granit', 0x5a626c, 0xd9412b, 0x4a515a, 0x22262c, 0xd9412b], ['Nacht', 0x1c2238, 0x5a6fd0, 0x161b2e, 0x0e1120, 0x9fb0ff]], 'Drei Lagen, abgesetzte Schultern, Rucksack dabei.'),
    top('s_aufstieg', 'Ortofox', 'Morgenrot', 'Weite Shell', ['free', 'warm'], { ...SH, pattern: 'fade' }, [
        ['Sonnenaufgang', 0xf2a13a, null, null, 0xb8304f, 0x3a1c4a], ['Meerestiefe', 0x5fc6c0, null, null, 0x1c5f8c, 0x0e2444], ['Aurora', 0x7be0a0, null, null, 0x2f6fa8, 0x3b2370], ['Glut', 0xf4c25a, null, null, 0xd0421f, 0x3a1210]], 'Farbverlauf vom Saum bis zur Kapuze.'),
    top('s_camo', 'Burten', 'Unterholz', 'Weite Shell', ['wild', 'free'], { ...SH, pack: false, pattern: 'camo' }, [
        ['Wald', 0x7d8455, null, null, 0x4a5433, 0x2b2f20], ['Schneehase', 0xeef0f2, null, null, 0xbfc7d0, 0x7f8a96], ['Bonbon', 0xf4a6c6, null, null, 0xd0568e, 0x6a2d6e], ['Ozean', 0x6fb3d0, null, null, 0x2f6f98, 0x173a5a]], 'Flecken, in denen dich trotzdem jeder sieht.'),
    top('s_splat', 'Fraktion', 'Farbunfall', 'Weite Shell', ['wild', 'free'], { ...SH, pattern: 'splat' }, [
        ['Atelier', 0xf2f1ec, null, null, 0xe0408a, 0x2f9fe0], ['Neonregen', 0x15171b, null, null, 0xf2e030, 0x2fe0a0], ['Tinte', 0xd8e2ea, null, null, 0x1c2c6c, 0x15171b], ['Ketchup', 0xf0c22e, null, null, 0xd0302a, 0x15171b]], 'Jeder Spritzer sitzt, wo er will.'),
    top('s_block', 'Peak Pension', 'Fläche', 'Weite Shell', ['free', 'sport'], { ...SH, pack: false }, [
        ['Dreiklang', 0xe9e4d8, 0x2c5a4a, 0xd98a3a, 0x15171b, 0x15171b], ['Fjord', 0x24405e, 0xd7e3ea, 0x3f7398, 0x15171b, 0xe9c14a], ['Lehm', 0xb87a5a, 0xefe0cc, 0x7a4632, 0x3a2016, 0x3a2016], ['Limette', 0xc6d84a, 0x3a4048, 0xe9ecef, 0x3a4048, 0x3a4048],
        ['Pflaume', 0x5a2f58, 0xe7a13a, 0x7c4a78, 0x2c142b, 0xe7a13a]], 'Drei große Farbflächen, sonst nichts.'),
    top('s_topo', 'Hagelöfs', 'Höhenlinie', 'Weite Shell', ['free'], { ...SH, pattern: 'topo' }, [
        ['Karte', 0xe4dcc4, null, null, 0x9a6f45, 0x4a6f5a], ['Tiefsee', 0x14324a, null, null, 0x4fb0c8, 0x9fe0e8], ['Vulkan', 0x2a2022, null, null, 0xe0602c, 0xf4b45a], ['Birke', 0x7aa08a, null, null, 0xeef2e6, 0x2c4a3c]], 'Höhenlinien – Gipfel meist auf der Brust.'),
    top('r_bahn', 'Descento', 'Bahnrekord', 'Rennanzug', ['sport'], { torso: 'suit', fit: 'tight', bands: 0, pattern: 'speed', one: true }, [
        ['Rot-Weiß', 0xd01f2e, null, null, 0xf4f4f2, 0x7a0f1a], ['Eis', 0x1f6fd0, null, null, 0xd8f0ff, 0x0e2a5a], ['Schwarz-Gelb', 0x15171b, null, null, 0xf4d21f, 0x8a7410], ['Minze', 0x2fb89a, null, null, 0xf4f4f2, 0x0e4a40], ['Magenta', 0xd01f7a, null, null, 0xffd0e4, 0x5a0f3a]], 'Einteiler mit Tempolinien. Die Hose gehört dazu.'),
    top('r_hex', 'Spyda', 'Wabenflug', 'Rennanzug', ['sport', 'wild'], { torso: 'suit', fit: 'tight', bands: 0, pattern: 'hex', one: true }, [
        ['Reptil', 0x16301f, null, null, 0x58d060, 0x0a180f], ['Hornisse', 0xf2c21a, null, null, 0x15171b, 0xc08a10], ['Kobalt', 0x16245a, null, null, 0x4f8fff, 0x0a1030]], 'Waben, die im Wind kleiner aussehen als die Konkurrenz.'),
    top('k_fjord', 'Nordwandl', 'Fjordstrick', 'Strickpulli', ['warm', 'retro'], { torso: 'sweater', pattern: 'knit' }, [
        ['Hafenblau', 0x2a4c78, null, null, 0xf2ead8, 0xd9b23a], ['Preiselbeere', 0x9a2230, null, null, 0xf2ead8, 0x1c2c4c], ['Flechte', 0x5f7050, null, null, 0xf2ead8, 0xb5482a], ['Rohwolle', 0xe6dcc6, null, null, 0x6a4a30, 0x9a2230], ['Kohle', 0x2c2f35, null, null, 0xd8dbe0, 0x4cc3e0]], 'Rundpasse, handgestrickt gerechnet.'),
    top('k_karo', 'Lodenfrei', 'Holzfäller', 'Karohemd aus Wolle', ['warm', 'retro'], { torso: 'sweater', pattern: 'check' }, [
        ['Rot-Schwarz', 0xb3262a, null, null, 0x1a1a1c, 0xf0e4d0], ['Waldgrün', 0x2f5a40, null, null, 0x14241c, 0xe0c060], ['Senf', 0xc8952e, null, null, 0x3a2a18, 0xf4ead0], ['Nebel', 0x8f9aa6, null, null, 0x3a424c, 0xf2f4f6]], 'Großes Karo. Bart nicht vorgeschrieben.'),
    top('k_raute', 'Sportalm-Sepp', 'Rautenschwung', 'Strickpulli', ['chic', 'retro'], { torso: 'sweater', pattern: 'argyle' }, [
        ['Heide', 0x6a7a8c, null, null, 0xe8dcc4, 0xb0304a], ['Marille', 0xe8a060, null, null, 0xfaf0dc, 0x8a3a2a], ['Kellerbar', 0x3a2c44, null, null, 0xc9a24a, 0xe8dcc4], ['Pistazie', 0xa8c08a, null, null, 0xfaf6e6, 0x3a5a44]], 'Rauten für die Sonnenterrasse.'),
    top('t_berg', 'Burten', 'Bergfest', 'T-Shirt', ['wild'], { torso: 'tee', pattern: 'sunset' }, [
        ['Abendrot', 0x1f2a4a, null, null, 0xf08a3a, 0xd0405a], ['Creme', 0xf2ead8, null, null, 0xe0a03a, 0x2f6a7a], ['Schwarz', 0x15171b, null, null, 0x5fe0c0, 0xb05cff], ['Kornblume', 0x4a7fd0, null, null, 0xf7ee9a, 0xf4f4f2]], 'Für den Firn im April.'),
    top('t_palme', 'Ellessa', 'Palmenpiste', 'Hawaii-Hemd über T-Shirt', ['wild'], { torso: 'shirt', pattern: 'hawaii', under: 0xf4f2ec }, [
        ['Lagune', 0x1f8fa8, null, null, 0xf6e9c8, 0x0e5a4a], ['Mango', 0xf0a030, null, null, 0xe0405a, 0x2f7a4a], ['Mitternacht', 0x1a2038, null, null, 0xf07fb0, 0x2fa08a], ['Hibiskus', 0xf4f0e6, null, null, 0xd0304a, 0x2f8a5a]], 'Offen getragen, flattert ab dem ersten Schwung.'),
    top('t_tee2', 'Gipfelwerk', 'Schichtende', 'T-Shirt', ['sport'], { torso: 'tee' }, [
        ['Weiß', 0xf2f2f0, null, null, K, K], ['Salbei', 0x9ab09a, null, null, K, K], ['Koralle', 0xe8705a, null, null, K, K], ['Tinte', 0x24304a, null, null, W, W]], 'Einfach ein gutes T-Shirt.')
];
{   // Weste: je Farbstellung auch die Farbe des Pullovers darunter
    const v = TOPS.find(t => t.id === 'j_heimweh');
    v.cols = colsOf([...F_TOP, 'under'], [['Almwiese', 0x3f6a48, 0x2f5238, null, K, 0xf2ead8, 0xf2ead8], ['Glühwein', 0x8a2438, 0x6a1828, null, K, 0xe8c9a0, 0xe8c9a0], ['Schiefer', 0x4a525d, 0x3a414b, null, K, 0xe2932c, 0xe2932c],
        ['Bernstein', 0xd08a2a, 0xa86a18, null, 0x2c1c10, 0x2c3a54, 0x2c3a54], ['Kreide', 0xe9e6de, 0xd4cfc2, null, K, 0x9a2f3a, 0x9a2f3a]]);
}

// ---------- Hosen ----------
const pants = (id, brand, name, kind, tags, f, list, text) => ({ id, brand, name, kind, tags, fit: 'normal', text, ...f, cols: colsOf(['pants', 'knee', 'pantsB'], list) });
export const PANTS = [
    pants('p_alltag', 'Zieners', 'Alltag', 'Skihose', ['sport'], {}, [['Schwarz', 0x16191e, 0x0c0e11], ['Marine', 0x1c2c4c, 0x131f38], ['Rot', 0xb8222e, 0x861420], ['Weiß', 0xeeede8, 0xcfcdc5], ['Himmel', 0x3f8fd0, 0x2a6ca4], ['Senf', 0xd0a02e, 0xa67c1c]], 'Gerade geschnitten, sitzt immer.'),
    pants('p_engadin', 'Bognar', 'Engadin Pant', 'Skihose', ['chic'], {}, [['Champagner', 0xdccfb2, 0xc4b48e], ['Schwarz', 0x15171b, 0x24282f], ['Nachtblau', 0x1b2a4a, 0x142038], ['Bordeaux', 0x5e1a28, 0x46111c], ['Taupe', 0x8a7c6c, 0x6e6153]], 'Mit Bügelfalte – im Gedanken jedenfalls.'),
    pants('p_kjuss', 'Kjuss', 'Kontur', 'Enge Hose', ['sport', 'chic'], { fit: 'tight' }, [['Grafit', 0x2c323b, 0x4cc3e0], ['Elfenbein', 0xe8e2d2, 0x15171b], ['Signalrot', 0xb01c28, 0x15171b], ['Petrol', 0x1c5560, 0x9fe0e8]], 'Eng wie im Rennen.'),
    pants('p_steil', 'Mammuth', 'Steilhang', 'Weite Hose', ['free'], { fit: 'loose' }, [['Orange', 0xe0782a, 0xb0561a], ['Granit', 0x4a515a, 0x343a42], ['Moos', 0x626e36, 0x464f26], ['Gletscher', 0x2f6f98, 0x205070], ['Sand', 0xc8b48a, 0xa8925f]], 'Weit, flattert, hält alles aus.'),
    pants('p_camo', 'Burten', 'Unterholz Pant', 'Weite Hose', ['wild', 'free'], { fit: 'loose', pantsPattern: 'camo' }, [['Wald', 0x7d8455, 0x4a5433, 0x2b2f20], ['Schneehase', 0xeef0f2, 0xbfc7d0, 0x7f8a96], ['Grau', 0x8a9098, 0x5a6068, 0x2f343a], ['Bonbon', 0xf4a6c6, 0xd0568e, 0x6a2d6e]], 'Tarnmuster für Leute ohne Tarnabsicht.'),
    pants('p_karo', 'Lodenfrei', 'Golfplatz', 'Karohose', ['retro', 'chic'], { pantsPattern: 'check' }, [['Heide', 0x7a7a8a, 0x3a3a48, 0xe8dcc4], ['Tartan', 0x8a2430, 0x1c2c4c, 0xe8c040], ['Moor', 0x4a5a44, 0x24301f, 0xd8b868]], 'Großvaters Karo, neu geschnitten.'),
    pants('p_flicken', 'Fraktion', 'Farbunfall Pant', 'Weite Hose', ['wild', 'free'], { fit: 'loose', pantsPattern: 'splat' }, [['Atelier', 0xe9e8e3, 0xe0408a, 0x2f9fe0], ['Neonregen', 0x15171b, 0xf2e030, 0x2fe0a0], ['Tinte', 0x24304a, 0xd8e2ea, 0x6fa8ff]], 'Passt zur Jacke. Oder gerade nicht.'),
    pants('p_retro', 'Ellessa', 'Steghose 78', 'Enge Hose', ['retro'], { fit: 'tight' }, [['Marine', 0x1f2f55, 0xf4e9c8], ['Tomate', 0xc8371f, 0xf4e9c8], ['Türkis', 0x18a8a8, 0xff3ea5], ['Schwarz', 0x1a1c22, 0xf2ead8]], 'Mit Steg unter der Ferse.'),
    pants('p_flaeche', 'Peak Pension', 'Fläche Pant', 'Weite Hose', ['free', 'sport'], { fit: 'loose' }, [['Fichte', 0x2c5a4a, 0x1f4034], ['Kreide', 0xe9e4d8, 0xccc4b0], ['Ocker', 0xc98a34, 0x9c6820], ['Pflaume', 0x5a2f58, 0x3f1f3e], ['Limette', 0xb8ca40, 0x8a9a28]], 'Eine Farbe, viel Platz.')
];

// ---------- Schuhe ----------
const boots = (id, brand, name, tags, list, text) => ({ id, brand, name, kind: 'Skischuh', tags, text, cols: colsOf(['boot', 'bootDark'], list) });
export const BOOTS = [
    boots('b_nordika', 'Nordika', 'Festung', ['sport'], [['Rot', 0xc81e28, 0x15171a], ['Schwarz', 0x1a1c20, 0xc81e28], ['Weiß', 0xf0efeb, 0xc81e28]], 'Harter Schaft für schnelle Leute.'),
    boots('b_langer', 'Langer', 'Kompressor', ['sport', 'chic'], [['Blau', 0x1f4fb5, 0x101a34], ['Weiß/Gold', 0xf2f1ec, 0xb08d4a], ['Schwarz/Gold', 0x16181c, 0xc9a24a], ['Orange', 0xf07a1c, 0x1a1c20]], 'Der Klassiker unter den Rennschuhen.'),
    boots('b_teknika', 'Teknika', 'Grat', ['free'], [['Oliv', 0x6d7a3c, 0x22261a], ['Orange/Blau', 0xe8702a, 0x1c3a5e], ['Grau/Lime', 0x5a626c, 0x9be53a]], 'Mit Gehfunktion für den Aufstieg.'),
    boots('b_salomo', 'Salomo', 'Schrittmacher', ['free', 'sport'], [['Petrol', 0x1c6470, 0x0e2c34], ['Sand', 0xcbb88e, 0x4a3c26], ['Schwarz/Blau', 0x181a1f, 0x3f8fd0]], 'Leicht und bequem.'),
    boots('b_k3', 'K3', 'Druckpunkt', ['wild'], [['Kaugummi', 0xf07fb0, 0x2c2030], ['Neongelb', 0xe8f030, 0x15171b], ['Türkis', 0x2fc0b8, 0xf2f1ec], ['Lila', 0x7a4ac8, 0xf2e030]], 'Weich gefedert für den Park.'),
    boots('b_atomik', 'Atomik', 'Reaktor', ['sport'], [['Rot-Schwarz', 0xd8232a, 0x16181c], ['Weiß-Rot', 0xf4f4f2, 0xd8232a], ['Mitternacht', 0x1c2238, 0xd8232a]], 'Aus dem Rennstall.'),
    boots('b_leder', 'Lodenfrei', 'Bergsteiger', ['retro', 'warm'], [['Cognac', 0x9a5a2c, 0x3a2012], ['Kastanie', 0x5a3220, 0x24120a], ['Schwarz', 0x201a18, 0x0e0b0a]], 'Sieht aus wie Leder, fährt wie Kunststoff.')
];

// ---------- Handschuhe ----------
const gloves = (id, brand, name, tags, list, text) => ({ id, brand, name, kind: 'Handschuhe', tags, text, cols: colsOf(['glove', 'cuff'], list) });
export const GLOVES = [
    gloves('g_leder', 'Hesterna', 'Sattler', ['chic', 'warm', 'retro'], [['Cognac', 0xa8642e, 0x5a3218], ['Sand', 0xd8bc8a, 0x8a6a3e], ['Schwarz', 0x1a1a1c, 0x3a3a3e], ['Tanne', 0x2f4a38, 0xd8bc8a]], 'Leder mit langer Stulpe.'),
    gloves('g_renn', 'Reuschel', 'Torwächter', ['sport'], [['Rot', 0xd01f2e, 0xf4f4f2], ['Blau', 0x1f5fbf, 0xf4d21f], ['Weiß', 0xf2f2f0, 0x15171b], ['Schwarz-Gelb', 0x15171b, 0xf4d21f]], 'Verstärkte Knöchel.'),
    gloves('g_neon', 'Spyda', 'Warnblinker', ['wild'], [['Gift', 0x9be53a, 0x15171b], ['Pink', 0xff3ea5, 0x2fe0e0], ['Orange', 0xff7a1f, 0x15171b], ['Gelb', 0xf2e830, 0x7a4ac8]], 'Die sieht man auch bei Nebel.'),
    gloves('g_strick', 'Nordwandl', 'Fäustling', ['warm', 'retro'], [['Rohwolle', 0xe6dcc6, 0x9a2230], ['Hafenblau', 0x2a4c78, 0xf2ead8], ['Preiselbeere', 0x9a2230, 0xf2ead8]], 'Doppelt gestrickt.'),
    gloves('g_shell', 'Mammuth', 'Zupacker', ['free'], [['Granit', 0x4a515a, 0xf08a2c], ['Gletscher', 0x2f7fa8, 0x123446], ['Moos', 0x6d7a3c, 0x2b301a], ['Rost', 0xb5482a, 0x2a2f38]], 'Griffig und trocken.')
];

// ---------- Kopfbedeckungen ----------
const hat = (id, brand, name, kind, tags, f, list) => ({ id, brand, name, kind, tags, ...f, cols: colsOf(['headCol', 'headTrim'], list) });
const HELM = { head: 'helmet' }, BN = (hatStyle, bob) => ({ head: bob ? 'bobble' : 'beanie', hatStyle });
export const HATS_NEW = [
    hat('hat_uvexx', 'Uvexx', 'Klarsicht', 'Helm', ['sport'], HELM, [['Weiß/Rot', 0xf4f4f2, 0xd0202c], ['Schwarz/Lime', 0x16181c, 0x9be53a], ['Blau', 0x1f5fbf, 0xf4f4f2], ['Rot', 0xc81e28, 0xf4f4f2], ['Gelb', 0xf2c81a, 0x15171b]]),
    hat('hat_poccio', 'Poccio', 'Stille', 'Helm', ['chic', 'free'], HELM, [['Kreide', 0xe9e6de, 0xc9c4b6], ['Salbei', 0x9ab09a, 0x5a705c], ['Aubergine', 0x4a2848, 0xc89ac0], ['Terrakotta', 0xb86a4a, 0x5a2c1c], ['Nachtblau', 0x1c2844, 0xc9a24a]]),
    hat('hat_bommel', 'Peak Pension', 'Bommel', 'Bommelmütze', ['warm', 'retro'], BN(undefined, true), [['Fichte', 0x2c5a4a, 0xf2ead8], ['Himbeere', 0xc0305a, 0xf6d0dc], ['Ocker', 0xc98a34, 0x3a2a18], ['Eisblau', 0x9fc4dc, 0xf2f4f6]]),
    hat('hat_glatt', 'Kjuss', 'Merino', 'Strickmütze', ['chic', 'sport'], BN(undefined), [['Grafit', 0x343a44, 0x4cc3e0], ['Champagner', 0xe0d3b6, 0xb08d4a], ['Signalrot', 0xcf2230, 0x15171b], ['Schwarz', 0x15171b, 0x6a7078]]),
    hat('hat_band', 'Descento', 'Fliegerband', 'Stirnband', ['sport', 'retro'], { head: 'headband' }, [['Weiß/Rot', 0xf4f4f2, 0xd01f2e], ['Marine/Gold', 0x1c2c4c, 0xc9a24a], ['Neongelb', 0xeef030, 0xff3ea5], ['Türkis', 0x18c8c8, 0xf4f4f2]])
];
/** Farbstellungen für die schon vorhandenen Mützen (die erste ist immer die alte). */
export const HAT_COLS = {
    hat_slouch: [['Schiefer', 0x39424e, 0xe9e4d8], ['Weinrot', 0x6e1f2e, 0xe9d0b0], ['Senf', 0xc8952e, 0x2c2418], ['Minze', 0x8fc8b0, 0x24463a]],
    hat_fisher: [['Rost', 0xc8612c, 0xf1e9da], ['Marine', 0x1c2c4c, 0xf1e9da], ['Oliv', 0x5f6a38, 0xe0c060], ['Natur', 0xe2d8c0, 0x6a4a30]],
    hat_ringel: [['Blau', 0x1f3a5f, 0xf2efe6], ['Rot', 0xb8222e, 0xf2efe6], ['Schwarz-Gelb', 0x1a1c20, 0xf2c81a], ['Rosa', 0xf0a0c0, 0x7a2f5a]],
    hat_inka: [['Kaktusfeige', 0x8c2f39, 0xf0e6cf], ['Lagune', 0x1f6f7a, 0xf4c25a], ['Alpaka', 0x8a6a4a, 0xf0e6cf], ['Fiesta', 0x7a3fa0, 0xf08a2c]],
    hat_cap: [['Schwarz', 0x20242b, 0xf2f2f0], ['Rot', 0xc0242e, 0xf2f2f0], ['Petrol', 0x1c5f6a, 0xf4d8a0], ['Wüste', 0xc4a878, 0x4a3826]],
    hat_cap2: [['Gelb', 0xe3b23c, 0x20242b], ['Lachs', 0xf08a78, 0xf4f0e6], ['Waldgrün', 0x2f5a40, 0xf0e6cf], ['Himmel', 0x6ab0e0, 0xf4f4f2]],
    hat_helm_w: [['Weiß', 0xf1f1ee, 0x20242b], ['Schwarz', 0x17191e, 0xf1f1ee], ['Silber', 0xb8bec6, 0x20242b], ['Königsblau', 0x1f4fb5, 0xf1f1ee]],
    hat_helm_o: [['Oliv', 0x55603f, 0xe8a23a], ['Rot', 0xd8232a, 0x16181c], ['Granit', 0x5a626c, 0xd8232a], ['Orange', 0xf07a1c, 0x16181c]]
};
// ---------- Brillen ----------
const spec = (id, brand, name, kind, tags, f, list) => ({ id, brand, name, kind, tags, ...f, cols: colsOf(['lens', 'strap'], list) });
export const SPECS_NEW = [
    spec('sp_okuley', 'Okuley', 'Spiegelsee', 'Skibrille', ['sport', 'free'], { eyes: 'goggles' }, [['Regenbogen/Schwarz', 0xc05cff, 0x15171b], ['Smaragd/Weiß', 0x2fd08a, 0xf2f2f0], ['Gold/Schwarz', 0xf2b02a, 0x15171b], ['Rubin/Rot', 0xff3050, 0xb8222e], ['Türkis/Gelb', 0x2fd8e0, 0xf2d21a]]),
    spec('sp_uvexx', 'Uvexx', 'Weitwinkel', 'Skibrille', ['sport', 'chic'], { eyes: 'goggles' }, [['Silber/Weiß', 0xb8c8d8, 0xf2f2f0], ['Rosé/Creme', 0xf0a090, 0xe9dfc8], ['Blau/Marine', 0x2f7fe0, 0x1c2c4c], ['Rauch/Schwarz', 0x4a505a, 0x15171b]]),
    spec('sp_poccio', 'Poccio', 'Nebelhorn', 'Skibrille', ['free', 'warm'], { eyes: 'goggles' }, [['Bernstein/Oliv', 0xf0a030, 0x5f6a38], ['Lachs/Aubergine', 0xff8a7a, 0x4a2848], ['Lime/Grau', 0xc0f040, 0x5a626c]])
];
export const SPEC_COLS = {
    sp_aviator: [['Gold/Grün', 0x3d5a45, 0xc9a24a], ['Silber/Blau', 0x3f7fc0, 0xc4cad2], ['Schwarz/Rauch', 0x24272c, 0x1a1c20], ['Roségold', 0xc8788a, 0xd8a080]],
    sp_round: [['Horn', 0x2a2f3a, 0x7a5a3a], ['Gold/Tee', 0x8a5a2a, 0xc9a24a], ['Schwarz/Rot', 0xb0303a, 0x1a1c20]],
    sp_shield: [['Feuer', 0xff7a2a, 0x15171b], ['Polar', 0x4fc8ff, 0xf2f2f0], ['Gift', 0x9be53a, 0x15171b], ['Magenta', 0xff3ea5, 0x1c2c4c]],
    sp_classic: [['Schwarz', 0x2b2f38, 0x111318], ['Schildpatt', 0x4a3018, 0x6a4020], ['Rot', 0x2b2f38, 0xb8222e], ['Blau', 0x2f5f9f, 0x1c2c6c]],
    sp_white: [['Weiß', 0x7b4aa8, 0xf2f2f0], ['Pink', 0x30303a, 0xff5aa8], ['Neongelb', 0x2fb0e0, 0xeef030], ['Mint', 0xf08a78, 0x9ae0c8]],
    sp_fire: [['Feuer', 0xff6a1f, 0x16181d], ['Feuer/Weiß', 0xff6a1f, 0xf2f2f0], ['Violett', 0x8a4aff, 0x16181d]],
    sp_ice: [['Eis', 0x39b6ff, 0xf1f1ee], ['Eis/Rot', 0x39b6ff, 0xd8232a], ['Frost', 0xc8e8f4, 0x1c2c4c]]
};

// ---------- Ski ----------
// `design` = Zeichnung der Oberseite (skiTopSheet in SkiFigure.js). Die Ids der ersten zwölf sind die alten Marken-Ids;
// ihre erste Farbstellung ist die alte.
const ski = (id, brand, name, design, tags, list, text) => ({ id, brand, name, kind: 'Ski', design, skiDesign: design, tags, text, skiBrand: brand, cols: colsOf(['ski', 'skiTop', 'pole'], list) });
export const SKIS = [
    ski('ski_atomic', 'Atomik', 'Rotglut', 'wedge', ['sport'], [['Rot', 0xd8232a, 0xf4f4f2, 0xd8232a], ['Schwarz', 0x16181c, 0xd8232a, 0xd8232a], ['Weiß', 0xf4f4f2, 0xd8232a, 0x16181c]]),
    ski('ski_head', 'Hedd', 'Monochrom', 'split', ['chic', 'sport'], [['Schwarz-Weiß', 0x16181c, 0xf4f4f2, 0xe2e4e8], ['Weiß-Schwarz', 0xf4f4f2, 0x16181c, 0x16181c], ['Schwarz-Orange', 0x16181c, 0xf07a1c, 0xf07a1c]]),
    ski('ski_rossignol', 'Rossignal', 'Trikolore', 'bands', ['retro', 'sport'], [['Weiß-Rot', 0xf2f2f0, 0xd21f2b, 0x1f3f8f], ['Blau-Weiß', 0x1f3f8f, 0xf2f2f0, 0xd21f2b], ['Rot-Weiß', 0xc81e28, 0xf2f2f0, 0x1f3f8f]]),
    ski('ski_fischer', 'Fischerl', 'Zitronenfalter', 'speed', ['sport'], [['Gelb', 0xf2d21a, 0x15171a, 0x15171a], ['Schwarz', 0x15171a, 0xf2d21a, 0xf2d21a], ['Weiß', 0xf2f2f0, 0xf2d21a, 0x15171a]]),
    ski('ski_voelkl', 'Völkel', 'Eisbrecher', 'hex', ['sport', 'free'], [['Schwarz-Gelb', 0x1a1c20, 0xf2d21a, 0xf2d21a], ['Petrol', 0x12404a, 0x7fe0d8, 0x7fe0d8], ['Rot-Schwarz', 0xb8222e, 0x15171a, 0x15171a]]),
    ski('ski_salomon', 'Salomo', 'Leichtfuß', 'chevron', ['free', 'sport'], [['Blau', 0x1b62b8, 0xf4f4f2, 0x15171a], ['Orange', 0xe8702a, 0x16243a, 0x16243a], ['Mint', 0x8fd8c0, 0x14463c, 0x14463c]]),
    ski('ski_blizzard', 'Blizzart', 'Nordfront', 'flake', ['free', 'warm'], [['Orange', 0xf06a1c, 0x15171a, 0xf06a1c], ['Eisblau', 0x8fc4e0, 0x173a5a, 0x173a5a], ['Violett', 0x4a2f7a, 0xe0c8ff, 0xe0c8ff]]),
    ski('ski_nordica', 'Nordika', 'Schulterschluss', 'peaks', ['free'], [['Rot', 0xc81e28, 0x15171a, 0x8a8f96], ['Oliv', 0x5f6a38, 0xe9d8a8, 0xe9d8a8], ['Marine', 0x1c2c4c, 0xf08a2c, 0xf08a2c]]),
    ski('ski_elan', 'Elahn', 'Laubfrosch', 'wave', ['sport', 'wild'], [['Grün', 0x2fa64a, 0x15171a, 0x2fa64a], ['Lime', 0xb8e030, 0x15171a, 0x15171a], ['Türkis', 0x18a8a8, 0xf4f4f2, 0xf4f4f2]]),
    ski('ski_k2', 'K3', 'Stickerbomb', 'splat', ['wild', 'free'], [['Schwarz-Rot', 0x15171a, 0xd8232a, 0xd8232a], ['Pink', 0xf07fb0, 0x2c1f5a, 0x2c1f5a], ['Gelb', 0xf2e030, 0xd0305a, 0x15171a], ['Weiß', 0xf2f2f0, 0x2f9fe0, 0xe0408a]]),
    ski('ski_stoeckli', 'Stöckl', 'Manufaktur', 'line', ['chic'], [['Silber', 0xc9ced4, 0x1f4f9f, 0x1f4f9f], ['Schwarz-Gold', 0x16181c, 0xc9a24a, 0xc9a24a], ['Weiß-Rot', 0xf4f4f2, 0xb8222e, 0xb8222e]]),
    ski('ski_dynastar', 'Dynastern', 'Sternfahrt', 'star', ['sport', 'retro'], [['Blau-Gelb', 0x1f4fb5, 0xf2d21a, 0xf2d21a], ['Schwarz-Silber', 0x16181c, 0xc4cad2, 0xc4cad2], ['Rot-Gold', 0xb01c2e, 0xf2c85a, 0xf2c85a]]),
    ski('ski_holz', 'Eschenholz', 'Werkbank', 'wood', ['retro', 'warm', 'chic'], [['Esche', 0xc89a5e, 0x5a3418, 0x8a6a3e], ['Nussbaum', 0x6a4226, 0xe8c890, 0xc9a46a], ['Kirsche', 0x9a4a2a, 0xf0d8b0, 0xd8b080]]),
    ski('ski_kaestel', 'Kästel', 'Sonnenbad', 'sun', ['retro', 'wild'], [['Siebziger', 0xf0d8a0, 0xd0502a, 0xc88a3a], ['Dämmerung', 0x2a2050, 0xf08a5a, 0xf08a5a], ['Himmel', 0x5fb0e0, 0xf7ee9a, 0xf4f4f2]]),
    ski('ski_armada', 'Armada-Lu', 'Kontur', 'topo', ['free'], [['Karte', 0xe4dcc4, 0x6a5a3a, 0x4a6f5a], ['Tiefsee', 0x14324a, 0x6fd0e0, 0x6fd0e0], ['Vulkan', 0x2a2022, 0xe0702c, 0xe0702c]]),
    ski('ski_kneissel', 'Kneissel', 'Skiwoche 70', 'race', ['retro'], [['Rot', 0xc02a24, 0xf4e9c8, 0xc9cdd2], ['Blau', 0x24508a, 0xf4e9c8, 0xc9cdd2], ['Schwarz', 0x1c1c1e, 0xf0c040, 0xc9cdd2]])
];

/** Alles je Fach. Kopf und Brille ergänzt SkiOutfits.js um die alten Stücke. */
export const colsFrom = (names, list) => colsOf(names, list);
/** Felder eines Katalogstücks in Farbstellung `n`. */
export function dress(item, n = 0) {
    if (!item) return {};
    const c = item.cols && item.cols.length ? item.cols[Math.max(0, Math.min(item.cols.length - 1, n | 0))].c : null;
    return c ? { ...item, ...c } : item;
}
