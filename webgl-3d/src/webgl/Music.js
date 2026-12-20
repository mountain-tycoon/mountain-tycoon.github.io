// ============================================================
// MUSIK – ohne Tondateien, alles im Browser erzeugt (Web Audio).
//
// Aufbau:
//   Klangerzeuger  gezupfte Saiten (Karplus-Strong, je Ton einmal gerechnet und aufgehoben: Zither, Hackbrett,
//                  Harfe, Mandoline, Banjo, Charango, Koto, Gitarre), Flächen aus verstimmten Sägezähnen,
//                  Bässe, Schlagzeug aus Rauschen und Sinus, Melodiestimmen (Flöte, Akkordeon, Horn, Geige,
//                  Pfeife, Synthesizer)
//   Raum           erzeugter Hall (Faltung), Ping-Pong-Echo, Summenkompressor
//   Komposition    je Gebiet Tonart, Tonleiter und Instrumente (REGIONS). Aus einem Startwert entstehen
//                  Akkordfolgen, Zupfmuster und Melodien in achttaktigen Abschnitten (Motiv, Wiederholung,
//                  Gegenmotiv, Schluss) – es wiederholt sich nie wörtlich, bleibt aber wiedererkennbar.
//   Stimmungen     menu  ruhig, ohne Schlagzeug
//                  build Aufbau-Ansicht: entspannter Alpen-Chill, am Tag voller, abends ruhiger, nachts fast nur Fläche
//                  ski   Selbstfahren: treibend; Bass und Fläche immer, Schlagzeug und Melodie mit dem Tempo
//                  hut   Einkehr: Polka mit Augenzwinkern
//                  dazu  tense (Sturm, Lawine: Moll, dunkler), air (Sprung: Bässe weg), crash (Sturz: dumpf)
//
// Die Maschine (`createMusicEngine`) arbeitet mit jedem AudioContext – auch mit einem OfflineAudioContext,
// damit sich Pegel ohne Lautsprecher prüfen lassen (tools/musictest.html). `music` ist die eine Instanz
// des Spiels: `music.set({ mode, level, day, intensity, air, crash, tense })`.
// ============================================================
import { albumOf } from './Albums.js';

const KEY_ON = 'mt.music', KEY_VOL = 'mt.musicVol';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (rng, arr) => arr[Math.min(arr.length - 1, (rng() * arr.length) | 0)];

// ---- Tonleitern (Halbtöne über dem Grundton) ----
const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixo: [0, 2, 4, 5, 7, 9, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    minor: [0, 2, 3, 5, 7, 8, 10],
};
const isMinor = (m) => m === 'minor' || m === 'dorian';

// Akkordfolgen (Stufen, 0 = Grundakkord), je vier Takte
const PROG_MAJOR = [[0, 4, 5, 3], [0, 5, 3, 4], [3, 0, 4, 5], [0, 2, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [0, 4, 3, 3], [3, 4, 0, 5]];
const PROG_MINOR = [[0, 5, 2, 6], [0, 3, 6, 2], [0, 6, 5, 6], [5, 6, 0, 0], [0, 2, 6, 3], [0, 5, 3, 6], [3, 5, 0, 6]];
const PROG_OPEN = [[0, 3, 0, 4], [0, 5, 3, 4], [0, 0, 3, 4], [3, 4, 0, 0]];

/**
 * Klangfarbe je Gebiet: Grundton (MIDI), Tonleiter, Melodietöne (Stufen der Leiter; fünf Töne = Pentatonik),
 * Zupfinstrument, Melodiestimme, Tempo-Zuschlag. `open` = Quintklänge statt Dreiklängen.
 */
const REGIONS = {
    menu:          { root: 62, mode: 'major',  pluck: 'harp',      lead: 'horn' },
    mittelgebirge: { root: 62, mode: 'major',  pluck: 'hackbrett', lead: 'horn' },
    vorland:       { root: 67, mode: 'major',  pluck: 'zither',    lead: 'accordion', bpm: 2 },
    schweiz:       { root: 60, mode: 'lydian', pluck: 'hackbrett', lead: 'horn', mel: [0, 1, 2, 3, 4, 6] },
    frankreich:    { root: 57, mode: 'dorian', pluck: 'guitar',    lead: 'accordion' },
    alpen:         { root: 65, mode: 'major',  pluck: 'zither',    lead: 'accordion', bpm: 2 },
    italien:       { root: 64, mode: 'major',  pluck: 'mandolin',  lead: 'fiddle' },
    norwegen:      { root: 62, mode: 'dorian', pluck: 'harp',      lead: 'fiddle', bpm: -6 },
    rockies:       { root: 67, mode: 'major',  pluck: 'banjo',     lead: 'whistle', mel: [0, 1, 2, 4, 5], bpm: 6 },
    kanada:        { root: 64, mode: 'mixo',   pluck: 'guitar',    lead: 'fiddle', bpm: 3 },
    anden:         { root: 57, mode: 'minor',  pluck: 'charango',  lead: 'flute', mel: [0, 2, 3, 4, 6] },
    japan:         { root: 62, mode: 'minor',  pluck: 'koto',      lead: 'flute', mel: [0, 1, 2, 4, 5], open: true, bpm: -8 },
};

// Gezupfte Saiten: Helligkeit des Anschlags, Anschlagstelle, Nachklang (s), Dämpfung, Doppelsaite (Cent), Länge (s)
const PLUCKS = {
    zither:    { bright: 0.9,  pos: 0.18, t60: 3.2, damp: 0.22, len: 2.6 },
    hackbrett: { bright: 0.5,  pos: 0.3,  t60: 2.4, damp: 0.3,  len: 2.4, dbl: 7, hammer: true },
    harp:      { bright: 0.4,  pos: 0.45, t60: 3.0, damp: 0.4,  len: 2.8 },
    mandolin:  { bright: 0.8,  pos: 0.15, t60: 1.1, damp: 0.25, len: 1.4, dbl: 9, trem: true },
    banjo:     { bright: 1,    pos: 0.08, t60: 0.7, damp: 0.12, len: 1.0 },
    charango:  { bright: 0.85, pos: 0.14, t60: 0.9, damp: 0.2,  len: 1.2, dbl: 11, oct: 12 },
    koto:      { bright: 0.95, pos: 0.07, t60: 2.2, damp: 0.18, len: 2.4, bend: 45 },
    guitar:    { bright: 0.6,  pos: 0.22, t60: 2.2, damp: 0.32, len: 2.4 },
};

// Rhythmen einer Melodie je Takt: [Beginn, Länge] in Sechzehnteln
const RH_CALM = [
    [[0, 6], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 6], [14, 2]], [[2, 2], [4, 4], [8, 4], [12, 4]],
    [[0, 3], [3, 3], [6, 2], [8, 8]], [[0, 8], [10, 2], [12, 4]], [[4, 4], [8, 2], [10, 2], [12, 4]],
    [[0, 6], [8, 6]], [[0, 2], [2, 2], [4, 8], [12, 4]],
];
const RH_LIVE = [
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]],
    [[0, 2], [2, 1], [3, 1], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 4], [6, 2], [8, 2], [10, 2], [12, 4]],
    [[0, 6], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], [[2, 2], [4, 2], [6, 2], [8, 6], [14, 2]],
];
// Zupfmuster: [Sechzehntel, Akkordton (0 = unten)]
const ARPS = [
    [[0, 0], [2, 2], [4, 1], [6, 2], [8, 3], [10, 2], [12, 1], [14, 2]],
    [[0, 0], [2, 2], [5, 1], [6, 3], [8, 4], [10, 3], [12, 2], [14, 1]],
    [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [6, 3], [8, 2], [9, 1], [10, 2], [12, 3], [14, 1]],
    [[0, 0], [6, 2], [8, 3], [14, 1]],
    [[0, 0], [3, 2], [6, 3], [8, 1], [11, 2], [14, 4]],
    [[0, 1], [2, 3], [4, 2], [8, 0], [10, 3], [12, 4], [13, 3]],
];
// Aufbau der Abschnitte: was mitspielt (pl Zupfen, ld Melodie, dr Schlagzeug, bs Bass, hi Oberstimme, brk Pause am Anfang)
const FORMS = {
    menu:  [{ pl: 1, ld: 0, dr: 0, bs: 0.5 }, { pl: 0.8, ld: 1, dr: 0, bs: 0.6 }, { pl: 1, ld: 0, dr: 0, bs: 0.6 }, { pl: 0.6, ld: 1, dr: 0, bs: 0.6, hi: 1 }],
    build: [{ pl: 1, ld: 0, dr: 0, bs: 0.6 }, { pl: 1, ld: 0, dr: 1, bs: 1 }, { pl: 0.7, ld: 1, dr: 1, bs: 1 }, { pl: 1, ld: 1, dr: 1, bs: 1, hi: 1 },
            { pl: 0.5, ld: 0, dr: 0, bs: 0.5 }, { pl: 1, ld: 1, dr: 1, bs: 1 }],
    ski:   [{ pl: 0.6, ld: 0, dr: 1, bs: 1 }, { pl: 0.8, ld: 1, dr: 1, bs: 1 }, { pl: 1, ld: 1, dr: 1, bs: 1, hi: 1 }, { pl: 1, ld: 0, dr: 1, bs: 1, brk: 1 }, { pl: 0.8, ld: 1, dr: 1, bs: 1 }],
    hut:   [{ pl: 1, ld: 1, dr: 1, bs: 1 }, { pl: 1, ld: 1, dr: 1, bs: 1, hi: 1 }],
};
FORMS.hop = FORMS.build; FORMS.trap = FORMS.ski;
const TEMPO = { menu: 74, build: 84, ski: 122, hut: 118, hop: 87, trap: 138 };
const SWING = { menu: 0.1, build: 0.14, ski: 0, hut: 0.04, hop: 0.24, trap: 0 };
// Stilrichtungen je Lage: jeder neue Titel nimmt die nächste (hop = Hip-Hop-Beat, trap = Trap mit tiefem Bass)
const STYLES = { menu: ['menu', 'hop'], build: ['build', 'hop'], ski: ['ski', 'trap'], hut: ['hut'] };
export const MUSIC_STYLE_COUNT = 6;

// Titel und Interpreten (alles erfunden) – nur für die Einblendung „läuft gerade"
const ARTISTS = {
    menu: 'Mountain Tycoon Orchester', mittelgebirge: 'Kuckucksruf Ensemble', vorland: 'Voralpen Saitenmusi', schweiz: 'Hackbrett & Horn',
    frankreich: 'Les Trois Chalets', alpen: 'Tiroler Stubenklang', italien: 'Trio Tre Cime', norwegen: 'Fjellklang', rockies: 'Powder Creek Pickers',
    kanada: 'Maple Ridge Band', anden: 'Viento Alto', japan: 'Yuki no Oto',
};
const CREW = { hop: ['MC Murmeltier', 'DJ Almöhi', 'Gamsbart Crew', 'Sennerin Beats'], trap: ['Lil Lawine', 'Young Yeti', '808 Gletscher', 'Big Pistenbully'] };
const TITLES = {
    menu:  [['Erstes', 'Stilles', 'Weites', 'Blaues', 'Klares'], ['Licht', 'Tal', 'Morgenrot', 'Gipfelglück', 'Panorama']],
    build: [['Sonnen', 'Firn', 'Pulver', 'Alm', 'Gipfel', 'Tal', 'Wolken', 'Lärchen', 'Schnee'], ['terrasse', 'blick', 'traum', 'weg', 'stunde', 'ruhe', 'leuchten', 'wiese', 'zauber']],
    night: [['Nacht über', 'Sterne über', 'Mond über', 'Stille über', 'Lichter über'], ['dem Tal', 'dem Grat', 'der Hütte', 'den Pisten', 'dem Dorf']],
    ski:   [['Kanten', 'Schuss', 'Carving', 'Pulver', 'Steilhang', 'Neon', 'Flutlicht', 'Tempo'], ['rausch', 'fieber', 'express', 'welle', 'jagd', 'linie', 'sturm', 'nacht']],
    hut:   [['Hütten', 'Jagertee', 'Kaiserschmarrn', 'Stammtisch', 'Schuhplattler', 'Germknödel'], ['-Polka', '-Galopp', '-Schottisch', '-Marsch', '-Boarischer']],
    hop:   [['Gondel', 'Tal', 'Pisten', 'Schnee', 'Lift', 'Almdudler', 'Kuhglocken', 'Gipfel'], ['-Flow', '-Cypher', '-Bars', '-Boom-Bap', '-Freestyle', '-Tape', '-Session']],
    trap:  [['Lawinen', 'Steilhang', 'Flutlicht', 'Eiskanal', 'Schwarze-Piste', 'Powder', 'Gletscher'], ['-Drip', '-Drill', '-Bounce', '-808', '-Mode', '-Trap']],
    tense: [['Wetter', 'Sturm', 'Lawinen', 'Föhn', 'Nebel'], ['warnung', 'front', 'wacht', 'nacht', 'grenze']],
};

// ============================================================
// KOMPONIERTE STÜCKE – feste Melodien und Akkorde, damit man die Titel wiedererkennt und sie sich deutlich
// unterscheiden (Tonart, Tempo, Taktart, Instrumente). Schreibweise:
//   ch   Akkord je Takt als Stufe (1 = Grundakkord)
//   m    Melodie je Takt: "Stufe:Länge" in Sechzehnteln, r = Pause; Stufe 1 = Grundton, 8 = eine Oktave höher
//   form Reihenfolge der Teile; bpb Schläge je Takt (3 = Walzer); style = Begleitung (wie STYLES, dazu 'waltz')
// Ein neues Stück ist nur ein weiterer Eintrag; `in` nennt die Lagen, in denen es läuft.
// ============================================================
const SONGS = [
    { name: 'Almsommer', by: 'Voralpen Saitenmusi', in: ['build', 'menu'], style: 'build', bpm: 84, root: 60, mode: 'major', pluck: 'zither', lead: 'accordion', lead2: 'flute', form: 'AABABA', arp: 0,
      A: { ch: [1, 5, 6, 4, 1, 5, 4, 1], m: ['3:2 5:2 8:2 7:2 8:4 5:4', '7:2 9:2 12:2 11:2 9:4 7:4', '8:2 10:2 13:2 12:2 10:4 8:4', '11:2 10:2 8:2 6:2 8:4 9:4', '10:2 8:2 5:2 8:2 10:4 12:4', '11:2 9:2 7:2 9:2 12:4 9:4', '8:2 9:2 11:2 13:2 12:2 11:2 9:2 7:2', '8:8 r:8'] },
      B: { ch: [4, 1, 5, 6, 4, 1, 5, 1], m: ['13:4 11:2 13:2 15:4 13:4', '12:4 10:2 12:2 15:4 12:4', '14:2 12:2 11:2 9:2 11:4 12:4', '10:2 12:2 13:2 15:2 13:8', '13:4 11:2 13:2 15:4 16:4', '17:4 15:2 12:2 10:4 12:4', '14:2 12:2 11:2 9:2 7:2 9:2 11:4', '8:12 r:4'] } },
    { name: 'Ländler am Sonnenhang', by: 'Hackbrett & Horn', in: ['build', 'menu'], style: 'waltz', bpb: 3, bpm: 126, root: 62, mode: 'major', pluck: 'hackbrett', lead: 'accordion', form: 'AABBAABA',
      A: { ch: [1, 1, 5, 5, 5, 5, 1, 1], m: ['5:4 8:4 10:4', '12:8 10:4', '11:4 9:4 7:4', '9:8 5:4', '5:4 7:4 9:4', '11:8 9:4', '10:4 8:4 5:4', '8:8 r:4'] },
      B: { ch: [4, 4, 1, 1, 5, 5, 1, 1], m: ['6:2 8:2 11:4 13:4', '13:8 11:4', '12:4 10:4 8:4', '10:8 5:4', '9:2 10:2 11:4 9:4', '7:4 9:4 12:4', '10:4 12:4 10:4', '8:12'] } },
    { name: 'Sternenlift', by: 'Fjellklang', in: ['build', 'menu'], style: 'build', bpm: 70, root: 57, mode: 'minor', pluck: 'harp', lead: 'flute', lead2: 'fiddle', form: 'ABABA', arp: 3,
      A: { ch: [1, 6, 3, 7, 1, 6, 4, 5], m: ['5:2 8:2 10:2 9:2 8:4 5:4', '6:2 8:2 10:2 13:2 12:4 10:4', '10:2 12:2 14:2 12:2 10:4 7:4', '9:2 11:2 14:2 12:2 11:4 9:4', '8:2 10:2 12:2 15:2 14:4 12:4', '13:2 12:2 10:2 8:2 6:4 8:4', '11:2 10:2 8:2 6:2 4:4 6:4', '5:4 7:4 9:8'] },
      B: { ch: [6, 7, 1, 1, 6, 7, 3, 1], m: ['13:4 15:2 13:2 10:4 8:4', '14:4 16:2 14:2 11:4 9:4', '15:2 14:2 12:2 10:2 12:8', '8:2 10:2 12:2 10:2 8:4 5:4', '13:4 15:2 17:2 15:4 13:4', '14:4 16:2 18:2 16:4 14:4', '17:2 15:2 14:2 12:2 10:2 12:2 14:4', '15:12 r:4'] } },
    { name: 'Gipfelkreuz', by: 'Kuckucksruf Ensemble', in: ['build', 'menu'], style: 'build', bpm: 66, root: 55, mode: 'major', pluck: 'guitar', lead: 'horn', lead2: 'fiddle', form: 'AABABA', arp: 4,
      A: { ch: [1, 4, 1, 5, 1, 4, 5, 1], m: ['1:4 3:4 5:4 8:4', '6:4 8:2 6:2 4:8', '5:4 3:4 5:4 8:4', '9:6 7:2 5:8', '8:4 10:4 12:4 10:4', '11:4 13:2 11:2 8:8', '7:4 9:4 11:4 9:4', '8:16'] },
      B: { ch: [6, 4, 1, 5, 6, 4, 5, 1], m: ['10:4 8:2 6:2 8:4 10:4', '11:4 13:4 11:2 8:2 6:4', '10:4 12:4 15:4 12:4', '14:4 12:2 11:2 9:8', '13:4 12:2 10:2 8:4 6:4', '11:4 13:4 15:8', '14:4 12:4 11:4 9:4', '8:16'] } },
    { name: 'Gondel-Tape', by: 'MC Murmeltier', in: ['build', 'menu'], style: 'hop', bpm: 87, root: 57, mode: 'minor', pluck: 'guitar', lead: 'whistle', form: 'AABABA', arp: 5, vox: 1,
      A: { ch: [1, 4, 6, 5, 1, 4, 6, 5], m: ['r:2 5:2 8:2 7:2 5:4 3:4', '4:6 3:2 1:8', 'r:2 6:2 8:2 10:2 8:4 6:4', '5:6 7:2 5:8', 'r:2 5:2 8:2 7:2 5:4 10:4', '11:6 10:2 8:8', '10:2 8:2 6:4 8:2 6:2 3:4', '5:4 7:4 5:8'] },
      B: { ch: [6, 7, 1, 1, 6, 7, 5, 1], m: ['10:4 8:4 6:4 8:4', '9:4 7:4 11:8', '12:6 10:2 8:8', 'r:8 5:2 8:2 10:4', '13:4 10:4 8:4 10:4', '14:4 11:4 9:8', '12:4 9:4 7:4 5:4', '8:16'] } },
    { name: 'Kantenrausch', by: 'Neon Nordwand', in: ['ski'], style: 'ski', bpm: 124, root: 57, mode: 'minor', pluck: 'koto', lead: 'synth', shout: 'hey', form: 'AABABA', 
      A: { ch: [1, 6, 3, 7, 1, 6, 3, 7], m: ['8:3 10:3 12:2 15:8', '13:3 12:3 10:2 8:8', '10:3 12:3 14:2 17:8', '16:3 14:3 12:2 11:8', '8:3 10:3 12:2 15:6 17:2', '18:3 17:3 15:2 13:8', '14:4 12:4 10:4 12:4', '11:8 9:8'] },
      B: { ch: [6, 7, 1, 1, 6, 7, 3, 7], m: ['15:4 13:4 10:8', '14:4 11:4 9:8', '12:2 10:2 8:4 10:2 12:2 15:4', '12:12 r:4', '13:2 15:2 17:4 15:4 13:4', '14:2 16:2 18:4 16:4 14:4', '17:4 14:4 12:4 10:4', '11:4 12:4 14:8'] } },
    { name: 'Pulverexpress', by: 'Powder Creek Pickers', in: ['ski'], style: 'ski', bpm: 130, root: 55, mode: 'major', pluck: 'banjo', lead: 'synth', form: 'AABABA',
      A: { ch: [1, 5, 6, 4, 1, 5, 6, 4], m: ['5:2 8:2 10:4 9:2 8:2 5:4', '7:2 9:2 12:4 11:2 9:2 7:4', '8:2 10:2 13:4 12:2 10:2 8:4', '11:4 10:4 8:4 6:4', '5:2 8:2 10:4 9:2 8:2 12:4', '12:4 11:2 9:2 14:8', '13:4 12:4 10:4 8:4', '11:4 10:4 8:8'] },
      B: { ch: [4, 5, 6, 6, 4, 5, 1, 1], m: ['13:6 11:2 8:8', '14:6 12:2 9:8', '15:4 13:4 12:4 10:4', '12:8 10:8', '13:6 11:2 15:8', '16:6 14:2 12:8', '15:4 12:4 10:4 12:4', '15:16'] } },
    { name: 'Lawinen-Drip', by: 'Lil Lawine', in: ['ski'], style: 'trap', bpm: 138, root: 53, mode: 'minor', pluck: 'harp', lead: 'synth', form: 'AABABA', arp: 3, vox: 1,
      A: { ch: [1, 1, 6, 5, 1, 1, 6, 5], m: ['8:3 10:3 12:2 r:8', '12:3 11:3 10:2 8:8', '13:3 12:3 10:2 r:8', '12:3 14:3 12:2 9:8', '8:3 10:3 12:2 15:8', '12:3 11:3 10:2 8:8', '13:6 12:2 10:4 8:4', '9:4 7:4 9:8'] },
      B: { ch: [6, 7, 1, 1, 6, 7, 1, 1], m: ['10:6 13:2 15:8', '14:6 11:2 9:8', '12:2 10:2 8:4 r:8', '8:2 10:2 12:4 r:8', '15:6 13:2 10:8', '16:6 14:2 11:8', '15:4 12:4 10:4 12:4', '8:16'] } },
    { name: 'Hüttengaudi-Polka', by: 'Tiroler Stubenklang', in: ['hut'], style: 'hut', bpm: 118, root: 60, mode: 'major', pluck: 'zither', lead: 'accordion', shout: 'juhu', form: 'AABABA',
      A: { ch: [1, 1, 5, 5, 5, 5, 1, 1], m: ['5:2 8:2 10:2 8:2 5:2 8:2 10:4', '12:2 10:2 8:2 10:2 12:8', '11:2 9:2 7:2 9:2 11:2 9:2 7:4', '5:2 7:2 9:2 11:2 12:8', '12:2 11:2 9:2 7:2 5:2 7:2 9:4', '11:2 12:2 11:2 9:2 7:8', '8:2 10:2 12:2 10:2 8:2 5:2 3:4', '5:4 7:4 8:8'] },
      B: { ch: [4, 4, 1, 1, 5, 5, 1, 1], m: ['6:2 8:2 11:2 8:2 13:4 11:4', '13:2 11:2 8:2 11:2 13:8', '12:2 10:2 8:2 10:2 12:4 10:4', '8:2 5:2 8:2 10:2 12:8', '11:2 9:2 7:2 9:2 11:4 9:4', '7:2 9:2 11:2 12:2 14:8', '15:2 12:2 10:2 12:2 15:4 12:4', '8:4 5:4 8:8'] } },
    { name: 'Schunkelrunde', by: 'Tiroler Stubenklang', in: ['hut'], style: 'waltz', bpb: 3, bpm: 108, root: 65, mode: 'major', pluck: 'zither', lead: 'accordion', shout: 'juhu', form: 'AABABA',
      A: { ch: [1, 1, 4, 4, 5, 5, 1, 1], m: ['3:8 5:4', '8:8 5:4', '6:8 8:4', '11:8 8:4', '9:8 7:4', '5:4 7:4 9:4', '10:8 8:4', '8:12'] },
      B: { ch: [5, 5, 1, 1, 5, 5, 1, 1], m: ['9:4 11:4 9:4', '7:8 5:4', '8:4 10:4 8:4', '5:8 3:4', '9:4 11:4 12:4', '14:8 11:4', '12:4 10:4 8:4', '8:12'] } },
    // ---- Ohrwürmer: kurzes Motiv, dreimal fast gleich und einmal aufgelöst; kleine Schritte, ein Sprung, fester Rhythmus ----
    { name: 'Sessellift-Serenade', by: 'Die Pfeifenden Liftwarte', in: ['build', 'menu'], style: 'build', bpm: 92, root: 60, mode: 'major', pluck: 'guitar', lead: 'whistle', lead2: 'accordion', form: 'AABABA', arp: 1,
      A: { ch: [1, 4, 1, 5, 1, 4, 5, 1], m: ['5:2 6:2 5:2 3:2 5:8', '6:2 8:2 6:2 4:2 6:8', '5:2 6:2 5:2 3:2 5:4 8:4', '7:4 6:4 5:8', '5:2 6:2 5:2 3:2 5:8', '6:2 8:2 6:2 4:2 6:8', '9:4 7:4 5:4 7:4', '8:12 r:4'] },
      B: { ch: [6, 4, 1, 5, 6, 4, 1, 5], m: ['10:4 8:4 6:8', '11:4 8:4 6:8', '10:4 8:4 5:8', '9:2 8:2 7:2 5:2 7:8', '10:4 8:4 6:8', '11:4 13:4 11:8', '12:4 10:4 8:4 10:4', '9:8 7:8'] } },
    { name: 'Jodel-Express', by: 'Tiroler Stubenklang', in: ['build', 'menu', 'hut'], style: 'build', bpm: 104, root: 58, mode: 'major', pluck: 'zither', lead: 'yodel', lead2: 'accordion', shout: 'juhu', form: 'AABABA', arp: 2,
      A: { ch: [1, 1, 5, 5, 5, 5, 1, 1], m: ['5:2 10:2 8:2 10:2 5:2 10:2 8:4', '5:2 10:2 8:2 10:2 12:8', '5:2 9:2 7:2 9:2 5:2 9:2 7:4', '5:2 9:2 7:2 9:2 11:8', '11:2 9:2 7:2 9:2 11:4 12:4', '11:2 9:2 7:2 5:2 7:8', '5:2 10:2 8:2 10:2 12:4 10:4', '8:8 r:8'] },
      B: { ch: [4, 4, 1, 1, 5, 5, 1, 1], m: ['8:4 11:4 13:8', '13:2 11:2 13:2 11:2 8:8', '8:4 10:4 12:8', '12:2 10:2 12:2 10:2 8:8', '7:4 9:4 11:8', '12:2 11:2 9:2 7:2 5:8', '5:2 10:2 8:2 10:2 12:4 15:4', '8:8 r:8'] } },
    { name: 'Laternenweg', by: 'Fjellklang', in: ['build', 'menu'], style: 'waltz', bpb: 3, bpm: 96, root: 57, mode: 'minor', pluck: 'harp', lead: 'flute', form: 'AABABA',
      A: { ch: [1, 1, 6, 6, 3, 3, 5, 5], m: ['5:4 8:4 10:4', '9:8 8:4', '6:4 8:4 10:4', '9:8 8:4', '7:4 10:4 12:4', '11:8 10:4', '9:4 7:4 5:4', '9:12'] },
      B: { ch: [6, 6, 7, 7, 1, 1, 5, 1], m: ['13:8 12:4', '10:8 8:4', '14:8 12:4', '11:8 9:4', '12:4 10:4 8:4', '10:8 8:4', '9:4 7:4 9:4', '8:12'] } },
    { name: 'Gipfelstürmer', by: 'Neon Nordwand', in: ['ski'], style: 'ski', bpm: 126, root: 55, mode: 'major', pluck: 'zither', lead: 'synth', shout: 'hey', form: 'AABABA',
      A: { ch: [1, 5, 6, 4, 1, 5, 6, 4], m: ['5:2 8:2 10:2 12:2 10:4 8:4', '5:2 7:2 9:2 12:2 11:4 9:4', '6:2 8:2 10:2 13:2 12:4 10:4', '11:2 10:2 8:2 6:2 8:4 9:4', '5:2 8:2 10:2 12:2 15:4 12:4', '14:2 12:2 11:2 9:2 7:4 9:4', '13:2 12:2 10:2 8:2 10:4 13:4', '11:4 9:4 8:8'] },
      B: { ch: [4, 1, 5, 6, 4, 1, 5, 5], m: ['13:6 15:2 13:8', '12:6 15:2 12:8', '12:4 14:4 16:8', '15:4 13:4 10:8', '13:6 15:2 13:8', '12:6 15:2 17:8', '16:4 14:4 12:2 11:2 9:4', '9:12 r:4'] } },
    { name: 'Flutlicht', by: 'Nachtschicht 3000', in: ['ski'], style: 'ski', bpm: 120, root: 57, mode: 'minor', pluck: 'koto', lead: 'synth', form: 'AABABA',
      A: { ch: [1, 6, 7, 1, 1, 6, 7, 5], m: ['8:2 10:2 12:2 10:2 15:4 12:4', '13:2 12:2 10:2 8:2 10:4 6:4', '14:2 12:2 11:2 9:2 11:4 7:4', '8:2 9:2 10:2 12:2 10:4 8:4', '8:2 10:2 12:2 10:2 15:4 17:4', '13:2 15:2 17:2 15:2 13:4 10:4', '14:2 16:2 18:2 16:2 14:4 11:4', '12:4 9:4 7:8'] },
      B: { ch: [6, 7, 1, 1, 6, 7, 5, 5], m: ['13:6 12:2 10:8', '14:6 12:2 11:8', '15:4 12:4 10:4 12:4', '12:12 r:4', '13:6 12:2 10:8', '14:6 16:2 14:8', '12:4 12:4 12:2 14:2 12:4', '9:8 7:8'] } },
    { name: 'Buckelpisten-Boogie', by: 'Powder Creek Pickers', in: ['ski'], style: 'ski', bpm: 132, swing: 0.2, root: 55, mode: 'mixo', pluck: 'banjo', lead: 'synth', oct: 1, form: 'AABABA',
      A: { ch: [1, 1, 4, 1, 5, 4, 1, 5], m: ['1:2 3:2 5:2 6:2 8:4 6:2 5:2', '1:2 3:2 5:2 6:2 8:8', '4:2 6:2 8:2 9:2 11:4 9:2 8:2', '1:2 3:2 5:2 6:2 8:8', '5:2 7:2 9:2 7:2 5:4 9:4', '4:2 6:2 8:2 6:2 4:4 8:4', '8:2 6:2 5:2 3:2 1:8', '5:4 5:4 7:4 9:4'] },
      B: { ch: [1, 1, 4, 1, 5, 4, 1, 5], m: ['8:4 r:2 8:2 10:4 8:4', '12:4 10:4 8:8', '11:4 r:2 11:2 13:4 11:4', '12:4 10:4 8:8', '12:2 12:2 14:4 12:2 12:2 9:4', '11:2 11:2 13:4 11:2 11:2 8:4', '8:2 10:2 12:2 10:2 8:8', '9:4 7:4 5:8'] } },
];
FORMS.waltz = FORMS.build;
export const MUSIC_SONG_COUNT = SONGS.length;

// ============================================================
// AUFGENOMMENE STÜCKE („Almrausch Tapes") – Tondateien in public/music, erzeugt mit dem freien Musikmodell
// ACE-Step (tools/gen-music.py). Ein Stil mit Wiedererkennung: Lo-fi-Beat mit Zither, mal elektronischer, mal mit
// Jodler. Wo eine Lage (`in`) Stücke hat, laufen sie statt der erzeugten Musik; diese bleibt für Sturm/Lawine
// (`tense`), die Einwürfe und als Ersatz, falls eine Datei nicht lädt. `night` = bevorzugt bei Dunkelheit.
// Ein neues Stück: Datei erzeugen, hier eintragen. Cover: Kassette, Farbe aus dem Titel (`NowPlaying.jsx`).
// ============================================================
const TAPES = [
    // Reihenfolge = Abspielfolge je Lage: die Stücke des Albums „Almrausch Tapes Vol. 2“ (erfundene Band „Kabine 4“: Dub-Bass, Melodica,
    // schräge Synths, lässiger Gesang – gejodelt wird dort nur in „Firn“) wechseln sich mit den älteren ab
    // „Funkhaus Lawine“ (Dez. 2026): Nu-Disco / French House mit Vocoder und Talkbox, polierter Studio-Klang
    { id: 'schneekristall', title: 'Schneekristall', artist: 'Funkhaus Lawine', in: ['build', 'menu', 'ski'] },
    { id: 'sternenpiste', title: 'Sternenpiste', artist: 'Funkhaus Lawine', in: ['build', 'menu', 'ski'] },
    { id: 'brummjodler', title: 'Brummbär-Jodler', artist: 'Sennerin Beats', in: ['build', 'menu', 'ski'] },
    { id: 'juchizer', title: 'Juchizer', artist: 'Sennerin Beats', in: ['build', 'menu', 'ski'] },
    { id: 'gondeldub', title: 'Gondel-Dub', artist: 'Kabine 4', in: ['build', 'menu'] },
    { id: 'morgentau', title: 'Morgentau', artist: 'Sennerin Beats', in: ['build', 'menu'] },
    { id: 'tiefschnee', title: 'Tiefschnee-Groove', artist: 'Kurbelkabine', in: ['build', 'menu'] },
    { id: 'juchizer2', title: 'Juchizer, Teil 2', artist: 'Sennerin Beats', in: ['build', 'menu', 'ski'] },
    { id: 'talstation', title: 'Talstation', artist: 'Kabine 4', in: ['build', 'menu'] },
    { id: 'nachtgondel', title: 'Nachtgondel', artist: 'Funkhaus Lawine', in: ['build', 'menu'] },
    { id: 'pulverherz', title: 'Pulverherz', artist: 'Funkhaus Lawine', in: ['build', 'menu', 'ski'] },
    { id: 'geisterbahn', title: 'Geistergondel', artist: 'Kabine 4', in: ['build', 'menu', 'ski'] },
    { id: 'plastikinsel', title: 'Plastikinsel', artist: 'Kabine 4', in: ['build', 'menu', 'ski'] },
    { id: 'abendrot', title: 'Abendrot', artist: 'Kabine 4', in: ['build', 'menu'] },
    { id: 'windrad', title: 'Windrad', artist: 'Kabine 4', in: ['build', 'menu'] },
    { id: 'wackelbeat', title: 'Wackelbeat', artist: 'Kabine 4', in: ['build', 'menu', 'ski'] },
    { id: 'almtape', title: 'Alm-Tape Nr. 1', artist: 'DJ Almöhi', in: ['build', 'menu'] },
    { id: 'kuhfunk', title: 'Kuhglocken-Funk', artist: 'Kabine 4', in: ['build', 'menu'] },
    { id: 'sennerin', title: 'Quetschn im Sampler', artist: 'Sennerin Beats', in: ['build', 'menu'] },
    { id: 'sesselblues', title: 'Letzter Sessel', artist: 'Kabine 4', in: ['build'] },
    { id: 'hackbrett', title: 'Hackbrett & Rhodes', artist: 'Gamsbart Crew', in: ['build', 'menu'] },
    { id: 'gletscher', title: 'Gletscherstrom', artist: 'Kurbelkabine', in: ['build', 'menu'] },
    { id: 'jodeltape', title: 'Jodel-Tape', artist: 'Sennerin Beats', in: ['build', 'menu'], sig: true },      // Erkennungsstück: eröffnet jede Sitzung und den Vorspann
    { id: 'chromgipfel', title: 'Chromgipfel', artist: 'Funkhaus Lawine', in: ['ski', 'build'] },
    { id: 'laserlift', title: 'Laserlift', artist: 'Funkhaus Lawine', in: ['ski', 'build'] },
    { id: 'bergfunk', title: 'Bergfunk', artist: 'Kabine 4', in: ['ski'] },
    { id: 'bassgipfel', title: 'Bassgipfel', artist: 'Kurbelkabine', in: ['ski', 'build'] },
    { id: 'kantenstrom', title: 'Kantenstrom', artist: 'Kurbelkabine', in: ['ski'] },
    { id: 'firnjodler', title: 'Firn', artist: 'Kabine 4 feat. Sennerin Beats', in: ['ski'] },
    { id: 'neonjodler', title: 'Neonjodler', artist: 'DJ Almöhi', in: ['ski'] },
    { id: 'schussfahrt', title: 'Schussfahrt', artist: 'Kabine 4', in: ['ski'] },
    { id: 'pulver', title: 'Pulverrausch', artist: 'Kurbelkabine', in: ['ski'] },
    { id: 'nacht', title: 'Nachtschicht am Berg', artist: 'Sennerin Beats', in: ['build'], night: true },   // läuft nur bei Dunkelheit
    { id: 'mondgondel', title: 'Mondgondel', artist: 'Kabine 4', in: ['build'], night: true },
    { id: 'huettendub', title: 'Hütten-Dub', artist: 'Kabine 4', in: ['hut'] },
    { id: 'stubenbeat', title: 'Stubenbeat', artist: 'Gamsbart Crew', in: ['hut'] },
];
const TAPE_GAIN = 0.85;
export const MUSIC_TAPE_COUNT = TAPES.length;

export function createMusicEngine(ctx, dest, onTrack = null) {
    const sr = ctx.sampleRate;

    // ---------- Summenweg ----------
    const out = ctx.createGain(); out.gain.value = 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.25;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.Q.value = 0.5;
    const bus = ctx.createGain(); bus.gain.value = 0.72;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 5500; air.gain.value = 3.5;      // etwas Glanz obenherum
    bus.connect(hp); hp.connect(lp); const lim = ctx.createDynamicsCompressor();          // Begrenzer am Ende: fängt Spitzen, wenn vieles zugleich anschlägt
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
    lp.connect(air); air.connect(comp); comp.connect(lim); lim.connect(out); out.connect(dest);
    const duck = ctx.createGain(); duck.connect(bus);          // Fläche, Bass und Läufe weichen der Bassdrum aus
    const panner = (p) => { if (!ctx.createStereoPanner) return ctx.createGain(); const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; };

    // Hall: erzeugte Impulsantwort – erste Rückwürfe, dann ein Nachhall, der oben schneller ausklingt als unten
    const revIn = ctx.createGain();
    {
        const len = Math.floor(sr * 3.0), ir = ctx.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c); let z = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr, w = Math.random() * 2 - 1;
                const k = 0.75 - 0.6 * Math.min(1, t / 1.6);             // Tiefpass schließt sich über die Zeit
                z += k * (w - z);
                d[i] = z * Math.exp(-t * 2.3) * Math.min(1, t / 0.012);
            }
            for (let r = 0; r < 7; r++) { const i = Math.floor(sr * (0.011 + 0.013 * r + 0.004 * c + Math.random() * 0.006)); d[i] += (r % 2 ? -0.5 : 0.5) / (1 + r * 0.6); }
        }
        const pre = ctx.createDelay(0.1); pre.delayTime.value = 0.022;
        const conv = ctx.createConvolver(); conv.buffer = ir;
        const rOut = ctx.createGain(); rOut.gain.value = 0.85;
        const rHp = ctx.createBiquadFilter(); rHp.type = 'highpass'; rHp.frequency.value = 180;
        revIn.connect(pre); pre.connect(rHp); rHp.connect(conv); conv.connect(rOut); rOut.connect(bus);
    }
    // Echo: links/rechts im Wechsel, jede Wiederholung dumpfer
    const dlyIn = ctx.createGain();
    const dL = ctx.createDelay(1.5), dR = ctx.createDelay(1.5);
    {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
        const fb = ctx.createGain(); fb.gain.value = 0.36;
        const pL = panner(-0.65), pR = panner(0.65);
        dlyIn.connect(dL); dL.connect(f); f.connect(dR); dR.connect(fb); fb.connect(dL);
        dL.connect(pL); dR.connect(pR); pL.connect(bus); pR.connect(bus);
    }
    const layer = (target, rv, dl, g0 = 1) => {
        const inp = ctx.createGain(), g = ctx.createGain(); g.gain.value = g0;
        inp.connect(g); g.connect(target);
        if (rv) { const s = ctx.createGain(); s.gain.value = rv; g.connect(s); s.connect(revIn); }
        if (dl) { const s = ctx.createGain(); s.gain.value = dl; g.connect(s); s.connect(dlyIn); }
        return { in: inp, g };
    };
    const L = {
        drums: layer(bus, 0.1, 0), bass: layer(duck, 0.03, 0), pad: layer(duck, 0.5, 0),
        pluck: layer(bus, 0.42, 0.26), arp: layer(duck, 0.28, 0.36), lead: layer(bus, 0.42, 0.3), fx: layer(bus, 0.5, 0.1),
    };

    const noise = (() => { const b = ctx.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const noiseSrc = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s; };
    const biq = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const env = (t, a, peak, d, sus, hold, r) => {          // Hüllkurve: Anstieg, Abfall auf sus·peak, halten, ausklingen
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + a);
        g.gain.setTargetAtTime(peak * sus, t + a, Math.max(0.005, d / 3));
        g.gain.setTargetAtTime(0, t + Math.max(a + 0.01, hold), Math.max(0.005, r / 3));
        return g;
    };
    const osc = (type, f, t, stop, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.start(t); o.stop(stop); return o; };

    // ---------- gezupfte Saite (Karplus-Strong mit Feinstimmung) ----------
    const pluckCache = new Map();
    const pluckBuf = (name, midi) => {
        const key = name + midi; let buf = pluckCache.get(key);
        if (buf) return buf;
        const P = PLUCKS[name], n = Math.floor(sr * P.len * (midi > 76 ? 0.7 : 1)), data = new Float32Array(n);
        const string = (cents, amp) => {
            const f = mtof(midi) * Math.pow(2, cents / 1200), d = P.damp * (midi > 72 ? 0.7 : 1);
            let N = Math.floor(sr / f - d - 1e-4), fr = sr / f - d - N;
            if (fr < 0.1) { N -= 1; fr += 1; }
            if (N < 2) return;
            const C = (1 - fr) / (1 + fr), ring = new Float32Array(N), g = Math.pow(10, -3 / (f * P.t60));
            let z = 0, z2 = 0;
            for (let i = 0; i < N; i++) {                       // Anschlag: gefiltertes Rauschen
                const w = Math.random() * 2 - 1; z += P.bright * (w - z);
                if (P.hammer) { z2 += 0.5 * (z - z2); ring[i] = z2 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)) * 2; } else ring[i] = z;
            }
            const off = Math.max(1, Math.floor(N * P.pos));      // Anschlagstelle: Kammfilter
            const tmp = ring.slice(); for (let i = 0; i < N; i++) ring[i] = tmp[i] - 0.9 * tmp[(i + N - off) % N];
            let mean = 0; for (let i = 0; i < N; i++) mean += ring[i]; mean /= N; for (let i = 0; i < N; i++) ring[i] -= mean;
            let p = 0, prev = 0, apIn = 0, apOut = 0;
            for (let i = 0; i < n; i++) {
                const o = ring[p], l = (1 - d) * o + d * prev; prev = o;
                const a = C * l + apIn - C * apOut; apIn = l; apOut = a;
                ring[p] = a * g; data[i] += o * amp;
                if (++p >= N) p = 0;
            }
        };
        string(0, 1); if (P.dbl) string(P.dbl, 0.8);
        let peak = 1e-6; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
        const fade = Math.floor(sr * 0.08), att = Math.floor(sr * (P.hammer ? 0.003 : 0.0012));
        for (let i = 0; i < n; i++) data[i] *= (0.9 / peak) * Math.min(1, i / att) * Math.min(1, (n - i) / fade);
        buf = ctx.createBuffer(1, n, sr); buf.getChannelData(0).set(data);
        pluckCache.set(key, buf); return buf;
    };
    const pluck = (t, midi, vel, pan, name, to = L.pluck, bend = 0) => {
        const P = PLUCKS[name], m = clamp(Math.round(midi + (P.oct || 0)), 36, 96);
        const s = ctx.createBufferSource(); s.buffer = pluckBuf(name, m);
        const b = bend || (P.bend && Math.random() < 0.3 ? P.bend : 0);
        if (b && s.detune) { s.detune.setValueAtTime(-b, t); s.detune.linearRampToValueAtTime(0, t + 0.1); }
        const g = ctx.createGain(); g.gain.value = vel * 1.5; const p = panner(pan);
        s.connect(g); g.connect(p); p.connect(to.in); s.start(t);
    };

    // ---------- Fläche ----------
    let pads = [];
    const pad = (t, dur, notes, synth, I) => {
        const end = t + dur + 0.5, atk = synth ? 0.12 : 0.7, f = biq('lowpass', synth ? 900 : 650, 0.7);
        const top = synth ? 1800 + 3400 * I : 2300;
        f.frequency.setValueAtTime(synth ? 900 : 650, t); f.frequency.linearRampToValueAtTime(top, t + dur * 0.5); f.frequency.linearRampToValueAtTime(synth ? 1100 : 800, end);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + atk); g.gain.setValueAtTime(1, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, end);
        const ph = biq('highpass', 170, 0.5); f.connect(ph); ph.connect(g); g.connect(L.pad.in);
        notes.forEach((m, i) => {
            const fr = mtof(m), p = panner((i / Math.max(1, notes.length - 1) - 0.5) * 1.3), v = ctx.createGain(); v.gain.value = synth ? 0.046 : 0.048;
            osc('sawtooth', fr, t, end + 0.1, -8 - i).connect(v); osc('sawtooth', fr, t, end + 0.1, 8 + i * 1.5).connect(v);
            if (!synth) { const tr = ctx.createGain(); tr.gain.value = 1.4; osc('triangle', fr, t, end + 0.1).connect(tr); tr.connect(v); }
            v.connect(p); p.connect(f);
        });
        pads.push({ g, end }); if (pads.length > 6) pads = pads.filter((x) => x.end > t - 1);
    };
    const cutPads = (t) => { for (const p of pads) if (p.end > t) { try { p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, 0.12); } catch { /* schon vorbei */ } } pads = []; };

    // ---------- Bass ----------
    const bass = (t, dur, midi, vel, kind, I = 0) => {
        const f = mtof(midi), stop = t + dur + 0.4;
        if (kind === 'synth') {
            const fl = biq('lowpass', 220, 5), top = 500 + 1900 * I;
            fl.frequency.setValueAtTime(top, t); fl.frequency.exponentialRampToValueAtTime(190, t + Math.min(dur, 0.22));
            const g = env(t, 0.004, vel * 0.25, 0.1, 0.55, dur * 0.85, 0.05);
            osc('sawtooth', f, t, stop, -5).connect(fl); osc('square', f / 2, t, stop).connect(fl); fl.connect(g); g.connect(L.bass.in);
        } else if (kind === 'sub') {        // tiefer, langer Bass mit kurzem Anschlag von oben (808)
            const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
            const sh = ctx.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.2); } sh.curve = cv;
            const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.36, t + 0.006); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.3);
            const pre = ctx.createGain(); pre.gain.value = 0.8; o.connect(pre); pre.connect(sh); sh.connect(g); g.connect(L.bass.in); o.start(t); o.stop(stop + dur);
        } else if (kind === 'tuba') {
            const fl = biq('lowpass', 380, 1.2), g = env(t, 0.03, vel * 0.36, 0.12, 0.7, dur * 0.7, 0.08);
            osc('sawtooth', f, t, stop).connect(fl); osc('sine', f, t, stop).connect(fl); fl.connect(g); g.connect(L.bass.in);
        } else {
            const g = env(t, 0.02, vel * 0.25, 0.3, 0.6, dur * 0.8, 0.25), h = ctx.createGain(); h.gain.value = 0.3;
            osc('sine', f, t, stop).connect(g); osc('triangle', f * 2, t, stop).connect(h); h.connect(g); g.connect(L.bass.in);
        }
    };

    // ---------- Schlagzeug ----------
    const kick = (t, vel, punch) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(punch ? 155 : 110, t); o.frequency.exponentialRampToValueAtTime(punch ? 46 : 42, t + 0.11);
        const g = ctx.createGain(); g.gain.setValueAtTime(vel * (punch ? 0.78 : 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + (punch ? 0.34 : 0.26));
        o.connect(g); g.connect(L.drums.in); o.start(t); o.stop(t + 0.4);
        const c = env(t, 0.001, vel * (punch ? 0.22 : 0.08), 0.01, 0, 0.012, 0.01), n = noiseSrc(t, 0.03), f = biq('highpass', 1800);
        n.connect(f); f.connect(c); c.connect(L.drums.in);
        if (punch) { duck.gain.setTargetAtTime(0.42, t, 0.004); duck.gain.setTargetAtTime(1, t + 0.06, 0.1); }
    };
    const snare = (t, vel) => {
        const n = noiseSrc(t, 0.25), f = biq('bandpass', 1900, 0.6), h = biq('highpass', 650), g = env(t, 0.001, vel * 0.5, 0.09, 0, 0.02, 0.12);
        n.connect(f); f.connect(h); h.connect(g); g.connect(L.drums.in);
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(205, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.07);
        const og = env(t, 0.001, vel * 0.3, 0.05, 0, 0.01, 0.06); o.connect(og); og.connect(L.drums.in); o.start(t); o.stop(t + 0.2);
    };
    const clap = (t, vel) => {
        const n = noiseSrc(t, 0.3), f = biq('bandpass', 1250, 1.1), g = ctx.createGain(); g.gain.setValueAtTime(0, t);
        for (let i = 0; i < 3; i++) { g.gain.setValueAtTime(vel * 0.4, t + i * 0.011); g.gain.exponentialRampToValueAtTime(vel * 0.08, t + i * 0.011 + 0.009); }
        g.gain.setValueAtTime(vel * 0.4, t + 0.034); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        n.connect(f); f.connect(g); g.connect(L.drums.in); g.connect(revIn);
    };
    const hat = (t, vel, open, pan = 0.25) => {
        const d = open ? 0.24 : 0.04, n = noiseSrc(t, d + 0.1), f = biq('highpass', 7600), g = env(t, 0.001, vel * 0.34, d, 0, 0.005, d), p = panner(pan);
        n.connect(f); f.connect(g); g.connect(p); p.connect(L.drums.in);
    };
    const shaker = (t, vel) => {
        const n = noiseSrc(t, 0.12), f = biq('bandpass', 5600, 1.4), g = env(t, 0.014, vel * 0.3, 0.05, 0, 0.016, 0.05), p = panner(-0.35);
        n.connect(f); f.connect(g); g.connect(p); p.connect(L.drums.in);
    };
    const rim = (t, vel) => {
        const g = env(t, 0.001, vel * 0.26, 0.025, 0, 0.004, 0.03), f = biq('bandpass', 1750, 4), p = panner(0.2);
        osc('triangle', 820, t, t + 0.1).connect(f); osc('square', 1730, t, t + 0.1).connect(f); f.connect(g); g.connect(p); p.connect(L.drums.in);
        const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(revIn);
    };
    const tom = (t, f0, vel, len = 0.3) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(f0 * 1.5, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.09);
        const g = ctx.createGain(); g.gain.setValueAtTime(vel * 0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g); g.connect(L.drums.in); o.start(t); o.stop(t + len + 0.05);
    };
    const cymbal = (t, vel, len = 1.5) => {
        const n = noiseSrc(t, len), f = biq('highpass', 5200), g = ctx.createGain(); g.gain.setValueAtTime(vel * 0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        n.connect(f); f.connect(g); g.connect(L.fx.in);
    };

    const VOWEL = { a: [800, 1250, 2600], e: [480, 1900, 2600], i: [300, 2300, 3000], o: [460, 820, 2500], u: [340, 720, 2400], uh: [620, 1100, 2500] };
    // ---------- Melodiestimmen ----------
    let lastLeadF = 0, jodN = 0;
    const vibrato = (o, t, dur, rate, cents, delay) => {
        if (dur < delay + 0.12) return;
        const l = osc('sine', rate, t, t + dur + 0.3), g = ctx.createGain(); g.gain.setValueAtTime(0, t + delay); g.gain.linearRampToValueAtTime(cents, t + delay + 0.25);
        l.connect(g); for (const x of o) g.connect(x.detune);
    };
    const lead = (t, midi, dur, vel, kind, to = L.lead, I = 0.5) => {
        const f = mtof(midi), stop = t + dur + 0.6;
        if (kind === 'flute' || kind === 'whistle') {
            const wh = kind === 'whistle', g = env(t, wh ? 0.03 : 0.06, vel * 0.3, 0.2, 0.8, dur, 0.12), a = osc('sine', f, t, stop), b = osc('triangle', f * 2, t, stop);
            const bg = ctx.createGain(); bg.gain.value = wh ? 0.05 : 0.16; a.connect(g); b.connect(bg); bg.connect(g);
            const n = noiseSrc(t, dur + 0.2), nf = biq('bandpass', f * 2, 2.5), ng = ctx.createGain();
            ng.gain.setValueAtTime(wh ? 0.12 : 0.5, t); ng.gain.setTargetAtTime(wh ? 0.03 : 0.1, t + 0.03, 0.04);
            n.connect(nf); nf.connect(ng); ng.connect(g);
            vibrato([a, b], t, dur, wh ? 5.6 : 4.8, wh ? 9 : 12, 0.22); g.connect(to.in);
        } else if (kind === 'accordion') {
            const fl = biq('lowpass', 2600, 0.6), g = env(t, 0.035, vel * 0.13, 0.15, 0.85, dur, 0.09);
            const a = osc('sawtooth', f, t, stop, -9), b = osc('sawtooth', f, t, stop, 9), c = osc('square', f, t, stop, 2), cg = ctx.createGain(); cg.gain.value = 0.35;
            a.connect(fl); b.connect(fl); c.connect(cg); cg.connect(fl); fl.connect(g); g.connect(to.in);
        } else if (kind === 'horn') {
            const fl = biq('lowpass', 420, 0.8), g = env(t, 0.09, vel * 0.26, 0.3, 0.8, dur, 0.18);
            fl.frequency.setValueAtTime(380, t); fl.frequency.linearRampToValueAtTime(1150, t + 0.16); fl.frequency.setTargetAtTime(800, t + 0.2, 0.4);
            const a = osc('sawtooth', f, t, stop, -3), b = osc('triangle', f, t, stop, 4);
            a.connect(fl); b.connect(fl); fl.connect(g); vibrato([a, b], t, dur, 4.6, 7, 0.35); g.connect(to.in);
        } else if (kind === 'fiddle') {
            const f1 = biq('peaking', 780, 1.6), f2 = biq('lowpass', 3400, 0.7), h = biq('highpass', 240), g = env(t, 0.07, vel * 0.16, 0.2, 0.85, dur, 0.1);
            f1.gain.value = 5; const a = osc('sawtooth', f, t, stop), b = osc('sawtooth', f, t, stop, 6), bg = ctx.createGain(); bg.gain.value = 0.4;
            a.connect(f1); b.connect(bg); bg.connect(f1); f1.connect(f2); f2.connect(h); h.connect(g); vibrato([a, b], t, dur, 5.6, 15, 0.16); g.connect(to.in);
        } else if (kind === 'yodel') {      // Jodler: unten Bruststimme („jo", „hol"), oben Kopfstimme („di", „hu"), dazwischen der Kehlkopfschlag
            const m2 = midi - 12, fy = mtof(m2), head = m2 >= 60, vw = VOWEL[head ? (jodN++ % 2 ? 'u' : 'i') : (jodN++ % 2 ? 'a' : 'o')];
            const o = ctx.createOscillator(); o.type = head ? 'triangle' : 'sawtooth';
            const from = lastLeadF && lastLeadF !== fy ? lastLeadF : fy * 0.94;
            o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(fy, t + 0.028);
            const src = ctx.createGain(); src.gain.value = head ? 1.5 : 1; o.connect(src); o.start(t); o.stop(stop);
            const g = env(t, 0.018, vel * (head ? 0.5 : 0.42), 0.2, 0.8, dur, 0.09);
            for (let j = 0; j < 3; j++) { const fl = biq('bandpass', vw[j], j ? 7 : 4), fg = ctx.createGain(); fg.gain.value = [1, 0.55, 0.25][j]; src.connect(fl); fl.connect(fg); fg.connect(g); }
            const dry = ctx.createGain(); dry.gain.value = head ? 0.35 : 0.08; src.connect(dry); dry.connect(g);
            vibrato([o], t, dur, 5.4, head ? 14 : 9, 0.2); g.connect(to.in);
            lastLeadF = fy; return;
        } else {       // Synthesizer: gleitet vom vorigen Ton herüber
            const fl = biq('lowpass', 1200, 2.5), top = 1500 + 3800 * I, g = env(t, 0.012, vel * 0.15, 0.2, 0.75, dur, 0.1);
            fl.frequency.setValueAtTime(top, t); fl.frequency.setTargetAtTime(top * 0.45, t + 0.02, 0.18);
            const a = osc('sawtooth', f, t, stop, -7), b = osc('sawtooth', f, t, stop, 7), c = osc('square', f / 2, t, stop), cg = ctx.createGain(); cg.gain.value = 0.3;
            if (lastLeadF && Math.abs(Math.log2(f / lastLeadF)) < 0.6) for (const o of [a, b]) { o.frequency.setValueAtTime(lastLeadF, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045); }
            a.connect(fl); b.connect(fl); c.connect(cg); cg.connect(fl); fl.connect(g); vibrato([a, b], t, dur, 5.2, 10, 0.25); g.connect(to.in);
        }
        lastLeadF = f;
    };
    const stab = (t, midi, dur, vel) => {         // kurzer Synthesizer-Ton für die Läufe beim Fahren
        const f = mtof(midi), fl = biq('lowpass', 900, 3), g = env(t, 0.003, vel * 0.2, 0.08, 0.2, dur, 0.06), p = panner(Math.random() * 0.8 - 0.4);
        fl.frequency.setValueAtTime(900 + 4200 * vel, t); fl.frequency.exponentialRampToValueAtTime(500, t + 0.16);
        osc('sawtooth', f, t, t + dur + 0.3, -6).connect(fl); osc('square', f, t, t + dur + 0.3, 6).connect(fl); fl.connect(g); g.connect(p); p.connect(L.arp.in);
    };

    const keys = (t, notes, dur, vel) => {      // E-Piano: weicher Grundton, glockiger Anschlag, leichtes Schweben
        notes.forEach((m, i) => {
            const f = mtof(m), g = env(t + i * 0.012, 0.006, vel * 0.07, 0.5, 0.35, dur, 0.3), p = panner((i - 1.5) * 0.3), b = ctx.createGain();
            b.gain.setValueAtTime(0.5, t); b.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
            osc('sine', f, t, t + dur + 1.2, -4).connect(g); osc('triangle', f, t, t + dur + 1.2, 5).connect(g); osc('sine', f * 4, t, t + 0.4).connect(b); b.connect(g);
            g.connect(p); p.connect(L.pluck.in);
        });
    };

    // ---------- Stimm-Einwürfe ----------
    // Keine Aufnahme: ein Sägezahn als Stimmband, dazu Hauch aus Rauschen, durch drei Formantfilter (Vokale);
    // die Formanten gleiten von Vokal zu Vokal („hey" = e→i, „yeah" = i→e→a). Mehrere leicht versetzte Stimmen = Chor.
    const SAY = {      // Vokalfolge, Dauer (s), Hauch am Anfang, Tonfall (Halbtöne über die Dauer)
        hey:  { v: ['e', 'i'], d: 0.26, h: 0.5, fall: -2 },
        uh:   { v: ['uh', 'uh'], d: 0.16, h: 0.15, fall: -3 },
        yeah: { v: ['i', 'e', 'a'], d: 0.42, h: 0.1, fall: -4 },
        ha:   { v: ['a', 'a'], d: 0.14, h: 0.7, fall: -1 },
        oh:   { v: ['o', 'u'], d: 0.5, h: 0.05, fall: -2 },
        juhu: { v: ['u', 'u', 'i'], d: 0.62, h: 0.12, fall: 12 },          // Juchzer: zieht eine Oktave hinauf
    };
    const vox = (t, word, f0, vel, crowd = 1) => {
        const W = SAY[word];
        for (let k = 0; k < crowd; k++) {
            const tt = t + (k ? Math.random() * 0.022 : 0), f = f0 * Math.pow(2, (k ? (Math.random() - 0.5) * 0.9 : 0) / 12) * (k === 2 ? 2 : 1), d = W.d * (0.95 + Math.random() * 0.1);
            const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.06, tt); o.frequency.exponentialRampToValueAtTime(f * Math.pow(2, W.fall / 12), tt + d);
            const src = ctx.createGain(); src.gain.value = 1; o.connect(src); o.start(tt); o.stop(tt + d + 0.15);
            const n = noiseSrc(tt, d + 0.1), ng = ctx.createGain(); ng.gain.setValueAtTime(W.h * 1.2, tt); ng.gain.setTargetAtTime(0.06, tt + 0.03, 0.02); n.connect(ng); ng.connect(src);
            const g = env(tt, 0.012, vel * 0.5 / Math.sqrt(crowd), d * 0.5, 0.7, d * 0.8, 0.07), p = panner(crowd > 1 ? (k / (crowd - 1) - 0.5) * 1.2 : 0.15);
            for (let j = 0; j < 3; j++) {
                const fl = biq('bandpass', VOWEL[W.v[0]][j], j === 0 ? 5 : 8), fg = ctx.createGain(); fg.gain.value = [1, 0.6, 0.3][j];
                W.v.forEach((v, i) => { if (i) fl.frequency.linearRampToValueAtTime(VOWEL[v][j], tt + d * i / (W.v.length - 1) * 0.85); else fl.frequency.setValueAtTime(VOWEL[v][j], tt); });
                src.connect(fl); fl.connect(fg); fg.connect(g);
            }
            g.connect(p); p.connect(L.fx.in);
        }
    };

    // ---------- Harmonie und Melodie ----------
    const scaleOf = (reg, tense, shift) => {
        const mode = MODES[tense && !isMinor(reg.mode) ? 'minor' : reg.mode], root = reg.root + shift;
        const deg = (d) => root + 12 * Math.floor(d / 7) + mode[((d % 7) + 7) % 7];
        const mel = reg.mel || [0, 1, 2, 3, 4, 5, 6], ladder = [];
        for (let o = -3; o <= 3; o++) for (const d of mel) { const m = deg(d + 7 * o); if (m >= 40 && m <= 98) ladder.push(m); }
        ladder.sort((a, b) => a - b);
        const tones = (c) => (reg.open ? [c, c + 4, c + 7, c + 10, c + 11] : [c, c + 2, c + 4, c + 7, c + 9]).map(deg);     // zum Zupfen, aufsteigend
        const padNotes = (c, rich) => {
            const ds = reg.open ? [c, c + 3, c + 4] : rich ? [c, c + 2, c + 4, c + (rich > 1 ? 8 : 6)] : [c, c + 2, c + 4];
            const ns = ds.map((d) => { let m = deg(d); while (m > 69) m -= 12; while (m < 57) m += 12; return m; });
            return [...new Set(ns)].sort((a, b) => a - b);
        };
        const near = (c, center) => {             // Index in der Melodieleiter: Akkordton am nächsten zur Mitte
            const pcs = (reg.open ? [c, c + 4] : [c, c + 2, c + 4]).map((d) => ((deg(d) % 12) + 12) % 12);
            let best = -1, bd = 99, any = 0, ad = 99;
            ladder.forEach((m, i) => { const d = Math.abs(m - center); if (d < ad) { ad = d; any = i; } if (pcs.includes(m % 12) && d < bd) { bd = d; best = i; } });
            return best < 0 ? any : best;
        };
        return { deg, ladder, tones, padNotes, near, root };
    };
    const walk = (rng, n) => { const o = []; let p = 0; for (let i = 0; i < n; i++) { o.push(p); p += pick(rng, [-2, -1, -1, 1, 1, 2, 0, 3, -3]); if (p > 4) p -= 3; if (p < -4) p += 3; } return o; };
    const makePhrase = (rng, S, prog, lively, center) => {
        const R = lively ? RH_LIVE : RH_CALM;
        const A = [pick(rng, R), pick(rng, R)], B = [pick(rng, R), pick(rng, R)];
        const cA = A.map((r) => walk(rng, r.length)), cB = B.map((r) => walk(rng, r.length).map((x) => x + 2));
        const plan = [[A[0], cA[0]], [A[1], cA[1]], [A[0], cA[0]], [A[1], cA[1].map((x, i, a) => (i === a.length - 1 ? x + 1 : x))],
                      [B[0], cB[0]], [B[1], cB[1]], [A[0], cA[0]], [[[0, 4], [4, 10]], [1, 0]]];
        return plan.map(([rh, con], bar) => {
            const base = S.near(prog[bar], center);
            return rh.map(([s, len], i) => {
                let li = base + con[i];
                if ((s % 8 === 0 && len >= 3) || bar === 7 && i === rh.length - 1) { const m = S.ladder[clamp(li, 0, S.ladder.length - 1)]; li = S.near(prog[bar], m); }
                return { s, len, m: S.ladder[clamp(li, 0, S.ladder.length - 1)] };
            });
        });
    };

    // ---------- Ablauf ----------
    const st = { mode: 'menu', level: 'menu', day: 1, intensity: 0, air: 0, crash: 0, tense: false };   // gewünscht
    let cur = null;                // was gerade läuft: { mode, style, level, reg, spb, swing, seed }
    let trackN = 0, skip = false, restT = 0;
    const songOff = (Math.random() * 97) | 0;        // jede Sitzung beginnt mit einem anderen Stück
    let sec = null, secN = 0, bar = 0, beat = 0, nextT = 0, I = 0, airS = 0, crashT = 0, crashWas = false, started = false;
    const setLayer = (l, v, t, tc = 0.35) => l.g.gain.setTargetAtTime(v, t, tc);

    const begin = (t) => {
        const songs = st.tense ? [] : SONGS.filter((x) => x.in.includes(st.mode)), song = (st.song && SONGS.find((x) => x.name === st.song)) || (songs.length ? songs[(trackN + songOff) % songs.length] : null);      // st.song: nur zum Prüfen
        const list = STYLES[st.mode] || STYLES.build, style = song ? song.style : list[trackN % list.length];
        const reg = song || REGIONS[st.level] || REGIONS.menu, bpm = song ? song.bpm : TEMPO[style] + (style === 'ski' ? (reg.bpm || 0) * 0.5 : style === 'trap' || style === 'hop' ? 0 : (reg.bpm || 0));
        skip = false;
        const vx = song ? (song.vox || 0) : (style === 'hop' || style === 'trap') && trackN % 4 < 2 ? 1 + ((trackN >> 2) % 2) : 0;     // manche Titel mit Stimm-Einwürfen, in zwei Arten
        cur = { song, bpb: (song && song.bpb) || 4, vox: vx, mode: st.mode, style, level: st.level, tense: st.tense, reg, spb: 60 / bpm / 4, swing: (song && song.swing) ?? SWING[style] ?? 0, seed: hashStr(st.level + st.mode) + ((Math.random() * 1e6) | 0) };
        secN = 0; bar = 0; beat = 0; sec = null; lastLeadF = 0;
        const d = cur.spb * 3; dL.delayTime.setTargetAtTime(d, t, 0.05); dR.delayTime.setTargetAtTime(d, t, 0.05);
        cutPads(t); lastLoop = -1;
    };
    let lastLoop = -1;
    const announce = (loop) => {
        if (!onTrack) return;
        const kind = cur.style === 'hop' || cur.style === 'trap' ? cur.style : cur.tense ? 'tense' : cur.mode === 'build' && st.day < 0.3 ? 'night' : cur.mode, T = TITLES[kind] || TITLES.build, r = rngOf(cur.seed + loop * 31 + kind.length);
        if (cur.song) { onTrack({ title: cur.song.name, artist: cur.song.by, kind: kind === 'night' || kind === 'menu' ? (cur.style === 'hop' ? 'hop' : kind) : cur.style === 'waltz' ? (cur.mode === 'hut' ? 'hut' : 'build') : cur.style, n: trackN, level: cur.level, seed: hashStr(cur.song.name) }); return; }
        const title = pick(r, T[0]) + (kind === 'night' || kind === 'menu' ? ' ' : '') + pick(r, T[1]);
        onTrack({ title, artist: CREW[kind] ? pick(r, CREW[kind]) + ' feat. ' + (ARTISTS[cur.level] || ARTISTS.menu) : ARTISTS[cur.level] || ARTISTS.menu, kind, n: trackN, level: cur.level, seed: (cur.seed + loop * 977) >>> 0 });
    };
    const planSection = () => {
        const form = FORMS[cur.style], n = form.length, feat = form[secN < n ? secN : (n > 2 ? 1 + ((secN - 1) % (n - 1)) : secN % n)];
        const rngH = rngOf(cur.seed + Math.floor(secN / 2) * 7919), rng = rngOf(cur.seed + secN * 104729 + 13);
        const loop = Math.floor(secN / Math.max(2, n - 1)), shift = cur.mode === 'hut' || cur.song ? 0 : [0, 0, 5, -2, 0, 3][loop % 6] - (loop % 6 === 2 ? 12 * (cur.reg.root > 62 ? 1 : 0) : 0);
        if (lastLoop < 0) { lastLoop = 0; announce(trackN); }       // ein Titel = ein Aufruf von begin()
        const S = scaleOf(cur.reg, cur.tense || cur.style === 'trap', shift);
        let prog;
        if (cur.mode === 'hut') prog = secN % 2 ? [3, 3, 0, 0, 4, 4, 0, 0] : [0, 0, 4, 4, 4, 4, 0, 0];
        else {
            const dark = cur.tense || cur.style === 'trap';
            const pool = cur.reg.open ? PROG_OPEN : (isMinor(cur.reg.mode) || dark) ? PROG_MINOR : PROG_MAJOR, p = pick(rngH, pool), q = rngH() < 0.5 ? p : pick(rngH, pool);
            prog = [...p, ...q]; if (!cur.reg.open && !isMinor(cur.reg.mode) && !dark && rngH() < 0.5) prog[7] = 4;
        }
        if (cur.song) {
            const letter = cur.song.form[Math.min(secN, cur.song.form.length - 1)], part = cur.song[letter];
            prog = part.ch.map((d) => d - 1);
            const mel = part.m.map((b) => { let at = 0; const o = []; for (const tok of b.split(' ')) { const [d, l] = tok.split(':'), len = +l; if (d !== 'r') o.push({ s: at, len, m: S.deg(+d - 1) + 12 * (cur.song.oct || 0) }); at += len; } return o; });
            const first = secN === 0, last = secN === cur.song.form.length - 1;
            sec = { harm: letter === 'B' || last, lead: letter === 'B' && cur.song.lead2 ? cur.song.lead2 : cur.song.lead, feat: { ...feat, ld: 1, soft: first, hi: last || feat.hi ? 1 : 0, pl: first ? 1 : feat.pl, dr: first && cur.style !== 'hut' ? 0 : 1, bs: first ? 0.6 : 1 }, S, prog,
                    arp: ARPS[cur.song.arp ?? secN % ARPS.length], arp2: ARPS[((cur.song.arp ?? 0) + 1 + secN) % ARPS.length], rich: secN % 2 ? 1 : 0, mel, rng, fill: true, bassOct: secN % 2 === 1 };
            return;
        }
        const lively = cur.style === 'ski' || cur.style === 'hut';
        sec = { feat, S, prog, arp: pick(rng, ARPS), arp2: pick(rng, ARPS), rich: rng() < 0.6 ? (rng() < 0.4 ? 2 : 1) : 0,
                mel: makePhrase(rng, S, prog, lively, S.root + (cur.style === 'ski' ? 14 : 12)), rng, fill: rng() < 0.7, bassOct: rng() < 0.5 };
    };

    const swingT = (t0, s) => t0 + s * cur.spb + (s % 2 ? cur.swing * cur.spb : 0);
    const scheduleBeat = (t0) => {
        if (bar === 0 && beat === 0) planSection();
        const { feat, S, prog, rng } = sec, mode = cur.style, c = prog[bar], cNext = prog[(bar + 1) % 8], spb = cur.spb, barLen = spb * 4 * cur.bpb;
        const waltz = mode === 'waltz', stube = cur.mode === 'hut';
        const day = cur.mode === 'build' ? st.day : 1, ski = mode === 'ski', hutM = mode === 'hut', hop = mode === 'hop', trap = mode === 'trap', tense = cur.tense;
        const Ix = cur.mode === 'ski' ? I : 1;                 // Trap außerhalb des Fahrens: volle Besetzung
        const hum = () => (Math.random() - 0.5) * 0.012;
        const tones = S.tones(c), rootB = S.deg(c) - (S.deg(c) > S.root + 6 ? 36 : 24);

        if (beat === 0) {
            // Fläche: ein Akkord je Takt
            if (hutM || (waltz && stube)) { /* in der Stube spielt das Akkordeon die Akkorde als Nachschlag */ } else pad(t0, barLen, S.padNotes(c, hop ? 2 : sec.rich), ski, I);
            if (hop) { keys(t0, S.padNotes(c, 2), spb * 5, 0.9); if (bar % 2 === 0) keys(swingT(t0, 7) , S.padNotes(c, 1), spb * 3, 0.55); else keys(t0 + spb * 10, S.padNotes(c, 2).map((m) => m + 12).slice(0, 3), spb * 4, 0.45); }
            if (bar === 0 && ski && I > 0.3 && secN > 0) cymbal(t0, 0.5 + 0.4 * I);
            if (tense && !ski) { tom(t0, 52, 0.7, 0.5); tom(t0 + spb * 3, 52, 0.45, 0.5); }
        }
        for (let s = beat * 4; s < beat * 4 + 4; s++) {
            const t = swingT(t0, s - beat * 4), acc = s % 4 === 0 ? 1 : s % 2 === 0 ? 0.8 : 0.62;

            // ----- Schlagzeug -----
            if (waltz) {
                if (feat.dr && (stube || day > 0.35)) { if (s === 0) kick(t, 0.6, false); if (s === 4 || s === 8) { rim(t + hum() * 0.4, 0.5); if (stube) hat(t, 0.4); } if (bar === 7 && s === 10) snare(t, 0.3); }
            } else if (trap) {
                const brk = feat.brk && bar < 2, alt = bar % 2 === 1;
                if (Ix > 0.18 && !brk && (s === 0 || s === 6 || (alt && s === 10) || (!alt && s === 11) || (bar % 4 === 3 && s === 14))) kick(t, 0.95, true);
                if (Ix > 0.34 && s === 8 && !brk) { clap(t, 0.9); snare(t, 0.5); }
                if (Ix > 0.28 && s % 2 === 0) hat(t, s % 4 === 0 ? 0.7 : 0.5);
                if (Ix > 0.55) {                                           // Hi-Hat-Wirbel: Triolen bzw. Zweiunddreißigstel, anschwellend
                    const roll = (s === 6 && alt) || (s === 14) || (s === 3 && bar % 4 === 2), tri = (bar + s) % 3 === 0, k = tri ? 3 : 4;
                    if (roll) for (let i = 1; i < k; i++) hat(t + i * spb * (s === 14 ? 2 : 1) / k, 0.3 + i * 0.12);
                    else if (s % 2 === 1 && rng() < 0.35) hat(t, 0.32);
                }
                if (Ix > 0.45 && s === 12 && bar % 4 === 1) hat(t, 0.6, true);
                if (bar === 7 && sec.fill && Ix > 0.4 && s >= 12) snare(t, 0.35 + (s - 12) * 0.14);
            } else if (hop && !tense) {
                if (feat.dr && day > 0.35) {
                    if (s === 0 || s === 10 || (s === 7 && bar % 2 === 1) || (s === 3 && bar % 4 === 2)) kick(t, s === 0 ? 0.8 : 0.62, true);
                    if (s === 4 || s === 12) { snare(t + 0.008, 0.85); if (bar % 4 === 3 && s === 12) clap(t, 0.5); }
                    if (s % 2 === 0) hat(t + hum() * 0.5, s % 4 === 2 ? 0.6 : 0.4);
                    else if (rng() < 0.3) hat(t, 0.22);
                    if (s === 15 && bar % 4 === 3) snare(t, 0.3);
                } else if (s % 4 === 2) shaker(t, 0.5);
            } else if (ski) {
                const brk = feat.brk && bar < 2, fillBar = bar === 7 && sec.fill && I > 0.4;
                if (I > 0.18 && s % 4 === 0 && !brk) kick(t, 0.9, true);
                if (I > 0.34 && (s === 4 || s === 12) && !brk) { snare(t, 0.8); if (I > 0.6) clap(t, 0.6); }
                if (I > 0.48 && s % 4 === 2) hat(t, 0.75, s === 14 && bar % 2 === 1);
                if (I > 0.72 && s % 2 === 1) hat(t + hum() * 0.3, 0.38);
                if (fillBar && s >= 8) { if (s >= 12) snare(t, 0.4 + (s - 12) * 0.13); else if (s % 2 === 0) tom(t, s === 8 ? 150 : 110, 0.7); }
                if (I <= 0.18 && s % 8 === 0) shaker(t, 0.5);
            } else if (hutM) {
                if (s % 4 === 0) kick(t, 0.6, false);
                if (s % 4 === 2) { snare(t, 0.32); hat(t, 0.5); }
                if (bar === 7 && s >= 12) snare(t, 0.3 + (s - 12) * 0.1);
            } else if (feat.dr && mode === 'build' && !tense) {
                if (s === 0 || s === 10 || (s === 7 && bar % 4 === 3)) kick(t, s === 0 ? 0.8 : 0.55, false);
                if (s === 4 || s === 12) rim(t + hum() * 0.4, 0.7);
                if (s % 2 === 0) shaker(t + hum() * 0.5, s % 4 === 2 ? 0.8 : 0.5);
                else if (bar % 2 === 1 && s > 10) shaker(t, 0.35);
                if (s === 14 && bar % 4 === 3) hat(t, 0.5, true);
            }

            // ----- Stimm-Einwürfe (nur manche Titel) -----
            if (cur.vox && secN > 0 && !tense && (trap ? Ix > 0.4 : feat.dr && day > 0.35)) {
                const vf = mtof(S.deg(c)) / (S.deg(c) > 64 ? 4 : 2), b4 = bar % 4;
                if (trap) {
                    if (cur.vox === 1 ? (b4 >= 2 && (s === 4 || s === 12)) : (s === 12 && b4 % 2 === 1)) vox(t, 'hey', vf * 2, 0.8, 3);
                    if (b4 === 3 && s === 14 && feat.hi) vox(t, 'ha', vf * 2, 0.6, 2);
                    if (bar === 7 && s === 8) vox(t, 'yeah', vf * 1.5, 0.7);
                } else {
                    if (s === 6 && b4 === 1) vox(t, 'uh', vf, 0.8);
                    if (s === 14 && b4 === 3) vox(t, cur.vox === 1 ? 'yeah' : 'hey', vf * 1.5, 0.75, cur.vox === 1 ? 1 : 3);
                    if (cur.vox === 2 && s === 0 && bar === 4) vox(t, 'oh', vf * 2, 0.5, 3);
                    if (s === 11 && bar === 6) vox(t, 'ha', vf * 1.5, 0.6);
                }
            }

            // ----- Juchzer und Rufe (Stücke mit `shout`) -----
            if (cur.song && cur.song.shout && secN > 0 && (ski ? I > 0.6 : true) && (cur.mode !== 'build' || day > 0.4)) {
                if (cur.song.shout === 'juhu' && bar === 7 && s === (cur.bpb === 3 ? 4 : 8) && secN % 2 === 1) vox(t, 'juhu', 300 + 60 * (secN % 3), 0.7);
                if (cur.song.shout === 'hey' && bar % 4 === 3 && s === 12) vox(t, 'hey', 250, 0.6, 3);
            }

            // ----- Bass -----
            if (feat.bs) {
                if (waltz) {
                    if (s === 0) bass(t, spb * 5, bar % 2 ? rootB + (tones[2] - tones[0]) - (rootB + 7 > 50 ? 12 : 0) : rootB, 0.9, stube ? 'tuba' : 'soft');
                } else if (trap) {
                    const alt = bar % 2 === 1, slide = s === 14 && cNext !== c && Ix > 0.3;
                    if (s === 0) bass(t, spb * 6, rootB, 1, 'sub');
                    else if (s === 6) bass(t, spb * 4, rootB, 0.85, 'sub');
                    else if ((alt && s === 10) || (!alt && s === 11)) bass(t, spb * 3, rootB + (alt ? 12 : 0), 0.8, 'sub');
                    else if (slide) bass(t, spb * 2, rootB + 7, 0.7, 'sub');
                } else if (hop) {
                    if (s === 0) bass(t, spb * 5, rootB, 0.95, 'sub');
                    if (s === 7 && bar % 2 === 1) bass(t, spb * 2, rootB + 12, 0.6, 'sub');
                    if (s === 10) bass(t, spb * 3.5, rootB + (bar % 4 === 3 ? (tones[2] - tones[0]) - 12 + 12 : 0), 0.8, 'sub');
                } else if (ski) {
                    if (s % 2 === 0) {
                        const up = sec.bassOct && s % 4 === 2, pass = s === 14 && cNext !== c;
                        bass(t, spb * 1.7, pass ? rootB + (S.deg(cNext) > S.deg(c) ? -2 : 2) : rootB + (up ? 12 : 0), up ? 0.72 : 0.92, 'synth', I);
                    }
                } else if (hutM) {
                    if (s % 4 === 0) bass(t, spb * 2.2, s % 8 === 0 ? rootB : rootB + (tones[2] - tones[0]) - 12 + (rootB + (tones[2] - tones[0]) - 12 < 34 ? 12 : 0), 0.9, 'tuba');
                } else {
                    if (s === 0) bass(t, spb * 9, rootB, 0.9 * feat.bs, 'soft');
                    if (s === 10 && feat.bs >= 1) bass(t, spb * 4, rootB + (tones[2] - tones[0]), 0.6, 'soft');
                    if (s === 14 && feat.bs >= 1 && cNext !== c && bar % 2 === 1) bass(t, spb * 2, rootB + 12, 0.45, 'soft');
                }
            }

            // ----- Zupfen / Läufe -----
            if (waltz) {                                   // Nachschlag auf zwei und drei
                if (s === 4 || s === 8) for (let k = 1; k < 4; k++) {
                    if (stube) lead(t, tones[k] + (tones[k] < 60 ? 12 : 0), spb * 1.6, 0.42, 'accordion', L.pluck);
                    else pluck(t + k * 0.012 + hum(), tones[k], (s === 4 ? 0.36 : 0.28) * feat.pl * (0.5 + 0.5 * day), (k - 2) * 0.35, cur.reg.pluck);
                }
            } else if (trap) {
                if (Ix > 0.22) for (const [as, ai] of sec.arp) if (as === s && (as % 2 === 0 || rng() < 0.4)) {       // dunkle „Glocke": das Zupfinstrument des Gebiets, hoch und mit Echo
                    pluck(t, tones[ai] + 12, (0.3 + 0.2 * Ix) * acc * feat.pl, (ai - 2) * 0.3, cur.reg.pluck);
                    if (bar % 4 >= 2 && as % 4 === 0) stab(t, tones[ai] + 24, spb * 1.5, 0.3);
                }
            } else if (hop) {
                for (const [as, ai] of (bar % 2 ? sec.arp2 : sec.arp)) if (as === s && as % 2 === 0 && rng() < 0.55 * feat.pl) pluck(t + hum(), tones[ai] + 12, 0.3 * acc, (ai - 2) * 0.3, cur.reg.pluck);
            } else if (ski) {
                if (I > 0.22) {
                    const seq = [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 3, 4, 3, 2, 1], i = seq[s], oct = (bar % 4 >= 2 ? 12 : 0);
                    if (rng() > 0.06) stab(t, tones[i] + oct, spb * 0.9, (0.45 + 0.4 * I) * acc * feat.pl);
                }
                if (I > 0.4 && bar % 2 === 0) for (const [as, ai] of sec.arp2) if (as === s && as % 2 === 0) pluck(t + hum(), tones[ai] + 12, 0.2 * acc, s % 4 ? 0.5 : -0.5, cur.reg.pluck);
            } else if (hutM) {
                if (s % 4 === 2) for (let k = 1; k < 4; k++) lead(t, tones[k] + (tones[k] < 60 ? 12 : 0), spb * 1.1, 0.5, 'accordion', L.pluck);
            } else {
                const dens = feat.pl * (mode === 'menu' ? 0.9 : 0.45 + 0.55 * day), P = PLUCKS[cur.reg.pluck];
                for (const [as, ai] of (bar % 4 === 3 ? sec.arp2 : sec.arp)) if (as === s && rng() < dens + (s === 0 ? 0.5 : 0)) {
                    const m = tones[ai] + (bar % 8 >= 4 && ai > 1 && sec.rich ? 12 : 0), v = (0.34 + 0.2 * rng()) * acc;
                    pluck(t + hum(), m, v, (ai - 2) * 0.28, cur.reg.pluck);
                    if (P.trem && rng() < 0.5) for (let k = 1; k < 4; k++) pluck(t + k * spb * 0.5, m, v * (0.75 - k * 0.1), (ai - 2) * 0.28, cur.reg.pluck);
                    else if (rng() < 0.08) pluck(t + spb * 0.5, m + (tones[1] - tones[0]), v * 0.5, 0.4, cur.reg.pluck);
                }
            }

            // ----- Melodie -----
            const melOn = feat.ld && !tense && (ski ? I > (cur.song ? 0.3 : 0.58) : trap ? Ix > (cur.song ? 0.3 : 0.58) : hutM || stube || cur.song ? true : day > 0.3);      // komponierte Stücke behalten ihre Melodie auch nachts
            if (melOn) for (const n of sec.mel[bar]) if (n.s === s) {
                const dur = n.len * spb * 0.92, tt = t + hum();
                if (feat.soft) { pluck(tt, n.m, 0.62, 0.1, cur.reg.pluck); continue; }
                const third = sec.harm && n.len >= 2 ? S.ladder[S.ladder.indexOf(n.m) - 2] : 0;        // zweite Stimme eine Terz tiefer
                if (cur.song && !ski && !trap) {
                    const ld = sec.lead || cur.reg.lead;
                    lead(tt, n.m, dur, 0.95, ld); if (third) lead(tt + 0.01, third, dur, 0.5, ld === 'yodel' ? 'accordion' : ld);
                    if (feat.hi) pluck(tt, n.m + 12, 0.24, -0.3, cur.reg.pluck);
                    continue;
                }
                if (third && ski) lead(tt, third, dur, 0.45, 'synth', L.lead, I);             // erster Durchgang: das Zupfinstrument stellt die Melodie vor
                if (ski || trap) { lead(tt, n.m - (trap ? 12 : 0), dur, trap ? 0.6 : 0.85, 'synth', L.lead, I); if (feat.hi || trap) pluck(tt, n.m, trap ? 0.5 : 0.3, 0.3, cur.reg.pluck); }
                else if (hutM) { lead(tt, n.m, dur, 0.95, 'accordion'); if (feat.hi && S.ladder.includes(n.m)) lead(tt, S.ladder[Math.max(0, S.ladder.indexOf(n.m) - 2)], dur, 0.5, 'accordion'); }
                else { lead(tt, n.m, dur, 0.8, cur.reg.lead); if (feat.hi) pluck(tt, n.m + 12, 0.22, -0.3, cur.reg.pluck); }
            }
        }
        if (++beat >= cur.bpb) { beat = 0; if (++bar >= 8) { bar = 0; secN++; const n = FORMS[cur.style].length; if (secN >= (cur.song ? cur.song.form.length : n > 2 ? n + (n - 1) : 6)) { trackN++; skip = true; } } }
        return spb * 4;
    };

    /** Lautstärken der Stimmen und Klangfarbe der Summe an den Zustand anpassen. */
    const mix = (t, dt) => {
        const ski = st.mode === 'ski', want = ski ? clamp(st.intensity, 0, 1) : 0;
        I += (want - I) * Math.min(1, dt / (want > I ? 1.2 : 3.2));
        const a0 = airS; airS += (clamp(st.air, 0, 1) - airS) * Math.min(1, dt / 0.12);
        if (a0 > 0.5 && st.air < 0.5 && ski && I > 0.3) { kick(t + 0.02, 0.9, true); cymbal(t + 0.02, 0.35, 0.9); }       // Landung
        if (st.crash && !crashWas) crashT = 1.7;
        crashWas = !!st.crash; if (crashT > 0) crashT -= dt;
        const d = st.mode === 'build' ? clamp(st.day, 0, 1) : 1, dark = st.tense ? 0.45 : 1, cr = crashT > 0 ? 1 : 0;
        lp.frequency.setTargetAtTime(cr ? 320 : ((cur && cur.song ? 3400 : 1900) + 14000 * Math.pow(d, 1.5)) * dark, t, cr ? 0.05 : 0.5);
        hp.frequency.setTargetAtTime(28 + 620 * airS * (ski ? 1 : 0.4), t, 0.07);
        const trim = cur && cur.style === 'trap' ? 0.68 : cur && cur.style === 'hop' ? 0.8 : 1;       // gleiche Lautheit über die Stilrichtungen
        bus.gain.setTargetAtTime((cr ? 0.4 : 0.72) * trim, t, cr ? 0.05 : 0.6);
        const drumDay = st.mode === 'build' ? sstep(0.35, 0.6, d) : 1;
        setLayer(L.drums, (ski ? 0.85 : st.mode === 'hut' ? 0.7 : 0.6 * drumDay) * (1 - 0.9 * airS), t, 0.1);
        setLayer(L.bass, (ski ? 0.5 + 0.4 * I : 0.75 * (0.6 + 0.4 * d)) * (1 - airS), t, 0.12);
        setLayer(L.pad, ski ? 0.5 + 0.25 * I : st.mode === 'hut' ? 0 : 0.8 + 0.25 * (1 - d), t);
        setLayer(L.pluck, ski ? 0.7 : st.mode === 'hut' ? 0.75 : 0.5 + 0.5 * d, t);
        setLayer(L.arp, ski ? 0.35 + 0.55 * I : 0.5, t);
        setLayer(L.lead, ski ? 0.85 : st.mode === 'hut' ? 0.9 : 0.75 * Math.max(cur && cur.song ? 0.6 : 0, sstep(0.2, 0.5, d)), t);
    };

    return {
        /** Zustand setzen (nur die genannten Felder ändern sich). */
        set(o) { Object.assign(st, o); },
        state: () => ({ ...st, I, bar, secN, mode: cur && cur.mode }),
        /** Alles bis `until` (Zeit des AudioContext) einplanen. `dt` = seit dem letzten Aufruf vergangen. */
        schedule(until, dt = 0.06) {
            const now = ctx.currentTime;
            // Ruhe: ein aufgenommenes Stück läuft (TAPES). Erst ausblenden, dann die Summe wieder öffnen – Einwürfe (stinger) bleiben hörbar.
            if (st.rest) { started = false; restT += dt; bus.gain.setTargetAtTime(restT < 2.5 ? 0 : 0.72, now, 0.15); return; }
            restT = 0;
            if (!started || nextT < now - 0.5) { nextT = now + 0.08; started = true; begin(nextT); }
            mix(now, dt);
            let guard = 0;
            while (nextT < until && guard++ < 4000) {
                if (skip || cur.mode !== st.mode || cur.level !== st.level || cur.tense !== st.tense) begin(nextT);
                nextT += scheduleBeat(nextT);
            }
        },
        /** Kurzer Einwurf über der laufenden Musik: 'win' Fanfare, 'goal' ein heller Lauf. */
        stinger(kind) {
            const t = ctx.currentTime + 0.06, S = scaleOf((cur && cur.reg) || REGIONS.menu, false, 0), r = S.root;
            if (kind === 'win') {
                bus.gain.setTargetAtTime(0.3, t, 0.05); bus.gain.setTargetAtTime(0.72, t + 3.2, 0.5);
                const maj = (m) => [m, m + 4, m + 7], seq = [[0, r + 7, 0.24], [0.28, r + 7, 0.12], [0.42, r + 7, 0.12], [0.56, r + 12, 0.5], [1.12, r + 9, 0.3], [1.5, r + 11, 0.3], [1.9, r + 12, 1.6]];
                for (const [dt, m, len] of seq) { lead(t + dt, m, len, 1, 'horn', L.fx); lead(t + dt, m + 12, len, 0.5, 'horn', L.fx); }
                for (const [dt, m, len] of [[0.56, r - 12, 0.5], [1.12, r - 7, 0.7], [1.9, r - 12, 1.6]]) for (const n of maj(m)) lead(t + dt, n + 12, len, 0.5, 'horn', L.fx);
                for (const dt of [0, 0.28, 0.42, 0.56, 1.9]) tom(t + dt, 70, 0.8, 0.5);
                cymbal(t + 0.56, 0.5); cymbal(t + 1.9, 0.9, 2.4);
            } else {
                const tn = S.tones(0); [0, 1, 2, 3, 4].forEach((i, k) => pluck(t + k * 0.07, tn[i] + 12, 0.4, k * 0.3 - 0.6, (cur && cur.reg.pluck) || 'harp', L.fx));
            }
        },
        /** Nächster Titel (andere Stilrichtung, neue Akkorde und Melodie) – ab dem nächsten Schlag. */
        next() { trackN++; skip = true; },
        setVolume(v, t = ctx.currentTime) { out.gain.setTargetAtTime(v, t, 0.08); },
    };
}

// ============================================================
// Die Musik des Spiels: eine Instanz, startet nach der ersten Eingabe (Browser-Regel).
// ============================================================
function createMusic() {
    let ctx = null, eng = null, timer = 0, last = 0, hooked = false, track = null;
    const trackL = new Set();
    const rd = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
    let on = rd(KEY_ON, '1') !== '0', vol = clamp(parseFloat(rd(KEY_VOL, '0.6')) || 0, 0, 1);
    const pending = { mode: 'menu', level: 'menu' };
    const listeners = new Set(), tell = () => { for (const f of listeners) f({ on, vol }); };

    // ---------- aufgenommene Stücke: ein <audio>, durch den AudioContext geführt (am iPhone lässt sich nur so die Lautstärke regeln) ----------
    let el = null, tapeG = null, tape = null, tapeN = (Math.random() * 97) | 0, swapT = 0, tapeSkip = false, tapeWant = null, tapeFirst = true, tapeHold = null;
    const bad = new Set();
    const tapesFor = (mode) => (pending.tense ? [] : TAPES.filter((x) => x.in.includes(mode) && !bad.has(x.id)));
    const tapeLevel = () => { if (tapeG) tapeG.gain.setTargetAtTime(tape && !swapT ? vol * TAPE_GAIN * (pending.crash ? 0.35 : 1) : 0, ctx.currentTime, 0.12); };
    const tapeTick = (now) => {
        const list = tapesFor(pending.mode);
        eng.set({ rest: list.length > 0 || !!tapeHold || !!tapeWant });
        if (!el) {
            if (!list.length && !tapeWant) return;
            el = new Audio(); el.preload = 'auto';
            el.addEventListener('ended', () => { tapeSkip = true; });
            el.addEventListener('error', () => { if (tape) { bad.add(tape.id); tape = null; } });
            tapeG = ctx.createGain(); tapeG.gain.value = 0;
            ctx.createMediaElementSource(el).connect(tapeG); tapeG.connect(ctx.destination);
        }
        const fits = tape && (list.includes(tape) || tape === tapeHold);      // ein gewünschtes Stück (Vorspann, Kamerafahrt) läuft auch in einer fremden Lage zu Ende
        if ((tape && !fits) || (fits && tapeSkip)) { if (!swapT) swapT = now + (el.ended ? 0 : 450); }      // erst ausblenden …
        else if (!tape && (list.length || tapeWant) && !swapT) swapT = now;
        if (swapT && now >= swapT) {                                                                          // … dann das nächste Stück
            swapT = 0; tapeSkip = false; el.pause();
            const dark = pending.mode === 'build' && pending.day < 0.3, pool = dark && list.some((x) => x.night) ? list.filter((x) => x.night) : list;
            let nx = (tapeWant && TAPES.find((x) => x.id === tapeWant && !bad.has(x.id))) || (tapeFirst && list.find((x) => x.sig)) || null;
            if (!nx && pool.length) { nx = pool[++tapeN % pool.length]; if (nx === tape && pool.length > 1) nx = pool[++tapeN % pool.length]; }
            tapeHold = tapeWant && nx ? nx : null; tapeWant = null;
            if (nx) {
                tapeFirst = false;
                tape = nx; el.src = import.meta.env.BASE_URL + 'music/' + tape.id + '.mp3'; el.play().catch(() => {});
                track = { title: tape.title, artist: tape.artist, kind: 'tape', n: tapeN, level: pending.level, seed: hashStr(tape.id), id: tape.id, album: albumOf(tape.id).title, albumId: albumOf(tape.id).id };
                for (const f of trackL) f(track);
            } else tape = null;
        }
        if (tape && !swapT && el.paused && !el.ended) el.play().catch(() => {});
        tapeLevel();
    };

    const tick = () => {
        if (!ctx || ctx.state !== 'running') return;
        const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
        tapeTick(now);
        eng.schedule(ctx.currentTime + 0.3, dt);
    };
    const start = () => {
        if (!on || typeof window === 'undefined') return;
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try { ctx = new AC({ latencyHint: 'playback' }); } catch { ctx = new AC(); }
            try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* nur neuere iPhones/iPads: spielt dann auch bei Stummschalter */ }
            eng = createMusicEngine(ctx, ctx.destination, (tr) => { track = tr; if (ctx.state === 'running') for (const f of trackL) f(tr); }); eng.set(pending); eng.setVolume(0, 0); eng.setVolume(vol);
        }
        if (ctx.state !== 'running' && !document.hidden) ctx.resume().then(() => { if (track) for (const f of trackL) f(track); }).catch(() => {});
        if (!timer) { last = performance.now(); timer = setInterval(tick, 60); }
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = 0; } if (el) el.pause(); if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
    const hook = () => {
        if (hooked || typeof window === 'undefined') return; hooked = true;
        const go = () => start();
        // am Finger gilt erst das LOSLASSEN als Eingabe (iPhone/iPad) – nur auf pointerdown zu hören, blieb dort stumm
        for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, go, { passive: true, capture: true });
        document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (ctx) start(); });
    };
    return {
        /** Zustand melden: { mode, level, day, intensity, air, crash, tense } – nur Genanntes ändert sich. */
        set(o) { hook(); Object.assign(pending, o); if (eng) eng.set(o); },
        stinger(kind) { if (eng && on && ctx.state === 'running') eng.stinger(kind); },
        next() { if (tape) tapeSkip = true; else if (eng) eng.next(); },
        /** Ein bestimmtes aufgenommenes Stück als Nächstes spielen (Vorspann). */
        play(id) { hook(); if (tape && tape.id === id) return; tapeWant = id; if (tape) tapeSkip = true; },
        on: () => on, vol: () => vol,
        setOn(v) { on = !!v; try { localStorage.setItem(KEY_ON, on ? '1' : '0'); } catch { /* egal */ } if (on) { hook(); start(); if (track) for (const f of trackL) f(track); } else stop(); tell(); },
        setVol(v) { vol = clamp(v, 0, 1); try { localStorage.setItem(KEY_VOL, String(vol)); } catch { /* egal */ } if (eng) eng.setVolume(vol); if (ctx) tapeLevel(); tell(); },
        subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
        /** Meldet jeden neuen Titel: { title, artist, kind, level, seed }. */
        onTrack(f) { trackL.add(f); return () => trackL.delete(f); },
        track: () => track, running: () => !!ctx && ctx.state === 'running',
        __engine: () => eng,
    };
}
export const music = createMusic();
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__mtMusic = music;      // nur beim Entwickeln: zum Nachsehen
