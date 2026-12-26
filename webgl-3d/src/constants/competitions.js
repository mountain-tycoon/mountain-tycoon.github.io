// Wettkämpfe: Disziplinen (ab welchem Level-Index, welche Anlage) und Klassen. Eigene Datei, damit Szene und
// Prüfskript (tools/levelcheck.mjs) dieselben Regeln lesen.

export const COMP_DISC = {
    sl:   { name: 'Slalom',           need: 'race_sl',  what: 'Slalomhang',           min: 2, race: true },
    bia:  { name: 'Biathlon',         need: 'biathlon', what: 'Biathlon-Schießstand', min: 1 },
    pipe: { name: 'Halfpipe-Contest', need: 'halfpipe', what: 'Halfpipe',             min: 2 },
    gs:   { name: 'Riesenslalom',     need: 'race_gs',  what: 'Riesenslalom-Strecke', min: 3, race: true },
    jump: { name: 'Skispringen',      need: 'skijump',  what: 'Skisprungschanze',     min: 3 },
    dh:   { name: 'Abfahrt',          need: 'race_dh',  what: 'Abfahrtsstrecke',      min: 5, race: true }
};
export const COMP_TIERS = [
    { name: 'Vereinsmeisterschaft', g: 'f', beds: 0,    seats: 0,     prize: 25000,   ticket: 8 },
    { name: 'Bezirkscup', g: 'm',           beds: 40,   seats: 300,   prize: 60000,   ticket: 12 },
    { name: 'Landesmeisterschaft', g: 'f',  beds: 120,  seats: 1500,  prize: 120000,  ticket: 18 },
    { name: 'Europacup', g: 'm',            beds: 260,  seats: 5000,  prize: 240000,  ticket: 28 },
    { name: 'Weltcup', g: 'm',              beds: 450,  seats: 12000, prize: 450000,  ticket: 42 },
    { name: 'Weltmeisterschaft', g: 'f',    beds: 700,  seats: 25000, prize: 800000,  ticket: 60 },
    { name: 'Winterspiele', g: 'p',         beds: 1000, seats: 40000, prize: 1500000, ticket: 85 }
];

/** „die Vereinsmeisterschaft Slalom", „zum Bezirkscup Slalom", „bei den Winterspielen Slalom" – Artikel und Beugung je Klasse. */
export const compForms = (tier, disc) => {
    const n = `${tier.name} ${disc}`, d = tier.g === 'p' ? `${tier.name}n ${disc}` : n, w = (f, m, p) => (tier.g === 'f' ? f : tier.g === 'm' ? m : p);
    return { nom: `${w('Die', 'Der', 'Die')} ${n} ${w('ist', 'ist', 'sind')}`, akk: `${w('die', 'den', 'die')} ${n}`, zu: `${w('zur', 'zum', 'zu den')} ${d}`, bei: `${w('bei der', 'beim', 'bei den')} ${d}` };
};

/** Höchste Klasse (Index in COMP_TIERS), die ein Gebiet ausrichten darf: je zwei Level eine mehr (2. Level Bezirkscup … 11. Winterspiele). */
export const compCapFor = (levelIndex) => Math.min(COMP_TIERS.length - 1, Math.floor((levelIndex + 2) / 2));
/** Disziplinen, die in einem Level reihum vergeben werden. */
export const compDiscFor = (levelIndex) => Object.keys(COMP_DISC).filter(k => COMP_DISC[k].min <= levelIndex);
