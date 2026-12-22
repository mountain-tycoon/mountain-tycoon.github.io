// ============================================================
// GARDEROBE DES FAHRERS: Outfits von Retro bis modern.
// Jedes Outfit ist nur ein Satz Farben und ein paar Formschalter –
// die Figur selbst baut SkiFigure.js daraus.
//   head   'helmet' | 'beanie' | 'bobble' (Bommelmütze) | 'headband' | 'cap' (Schirmmütze)
//   eyes   'goggles' | 'shades' (Sonnenbrille) | 'none'
//   torso  'jacket' | 'sweater' (ohne Schulterpolster, mit Bündchen) | 'suit' (Einteiler, eng)
//   bands  Zahl der Querstreifen auf der Brust (0–3)
//   fit    'loose' | 'tight' | (ohne Angabe: normal) – weite Kleidung flattert im Fahrtwind, ein Rennanzug gar nicht
// Die Wahl liegt je Gerät und Konto in localStorage (siehe key()) und folgt dem Konto (auth/outfitSync.js).
// ============================================================
import { TOPS, PANTS, BOOTS, GLOVES, SKIS, HATS_NEW, SPECS_NEW, HAT_COLS, SPEC_COLS, colsFrom, dress } from './SkiCatalog.js';

// Je Konto eine eigene Auswahl (wie bei den Spielständen): ein neu angemeldeter Spieler kleidet seine Figur selbst
// ein, auch wenn auf dem Gerät schon jemand anders gespielt hat. Ohne Anmeldung gilt der gemeinsame Schlüssel.
const BASE_KEY = 'mt.outfit';
const key = () => {
    try { const u = localStorage.getItem('mt.user'); return u ? `${BASE_KEY}:${u}` : BASE_KEY; } catch { return BASE_KEY; }
};

// Schreiben der Auswahl: mit Zeitstempel, damit sie dem Konto folgen kann (`auth/outfitSync.js` – es gilt die jüngere
// Fassung). `quiet` = Nebensache wie der Wachsverbrauch: kein Stempel, kein Hochladen.
function putStore(json, quiet) {
    localStorage.setItem(key(), json);
    if (quiet) return;
    localStorage.setItem(key() + '.t', String(Date.now()));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('mt:outfit'));
}
/** Für den Abgleich mit dem Konto: gespeicherte Auswahl als Text samt Zeitstempel (0 = nie geändert, seit es den Abgleich gibt). */
export function outfitBlob() {
    try { return { raw: localStorage.getItem(key()), t: Number(localStorage.getItem(key() + '.t')) || 0 }; } catch { return { raw: null, t: 0 }; }
}
/** Auswahl vom Konto übernehmen. */
export function adoptOutfit(raw, t) {
    try { localStorage.setItem(key(), raw); localStorage.setItem(key() + '.t', String(t)); } catch { /* privater Modus */ }
}

export const OUTFITS = [
    { id: 'modern', name: 'Pistenprofi', era: 'Heute', head: 'helmet', eyes: 'goggles', torso: 'jacket', bands: 1, pack: true,
      jacket: 0xd9482b, yoke: 0x1d2530, panel: 0x1d2530, trim: 0xf3efe6, pants: 0x222c3a, knee: 0x151b25, boot: 0xe9e6df, bootDark: 0x1d2128, glove: 0x15181d,
      headCol: 0x20252d, headTrim: 0xd9482b, lens: 0xf7a21b, strap: 0xf3efe6, ski: 0x1f5fbf, skiTop: 0xf3efe6, pole: 0x9aa3ad, packCol: 0x2a3442, hair: 0x3b2a1e },
    { id: 'freeride', name: 'Freerider', era: 'Heute', head: 'helmet', eyes: 'goggles', torso: 'jacket', bands: 0, pack: true, fit: 'loose',
      jacket: 0x1f8a8a, sleeve: 0x176e70, yoke: 0xe8b23a, panel: 0x12343a, trim: 0xe8b23a, pants: 0xd9a129, knee: 0xb07f17, boot: 0x23272e, bootDark: 0x101216, glove: 0x23272e,
      headCol: 0xf2efe8, headTrim: 0x1f8a8a, lens: 0x58d0e6, strap: 0x12343a, ski: 0xe8b23a, skiTop: 0x12343a, pole: 0x23272e, packCol: 0x12343a, hair: 0x5a3a22 },
    { id: 'white', name: 'Alpin Chic', era: 'Heute', head: 'helmet', eyes: 'goggles', torso: 'jacket', bands: 1, pack: false,
      jacket: 0xf2f1ec, yoke: 0xd9d6cc, panel: 0x16191e, trim: 0x16191e, pants: 0x16191e, knee: 0x0c0e11, boot: 0xf2f1ec, bootDark: 0x16191e, glove: 0xf2f1ec,
      headCol: 0xf2f1ec, headTrim: 0xc9a227, lens: 0xc9a227, strap: 0x16191e, ski: 0x16191e, skiTop: 0xc9a227, pole: 0xc9a227, packCol: 0x16191e, hair: 0xd8b77a },
    { id: 'night', name: 'Nachtschicht', era: 'Heute', head: 'helmet', eyes: 'goggles', torso: 'jacket', bands: 2, pack: true,
      jacket: 0x14171c, sleeve: 0x22272e, panel: 0x9be53a, trim: 0x9be53a, pants: 0x14171c, knee: 0x0b0d10, boot: 0x14171c, bootDark: 0x9be53a, glove: 0x9be53a,
      headCol: 0x14171c, headTrim: 0x9be53a, lens: 0x9be53a, strap: 0x9be53a, ski: 0x9be53a, skiTop: 0x14171c, pole: 0x9be53a, packCol: 0x0b0d10, hair: 0x14171c },
    { id: 'vest', name: 'Hüttenrunde', era: 'Heute', head: 'beanie', eyes: 'goggles', torso: 'vest', bands: 0, pack: false,
      jacket: 0x2f5d8a, yoke: 0x244a70, under: 0xe9e3d3, panel: 0x16191e, trim: 0xe9e3d3, pants: 0x3a3f47, knee: 0x2a2e35, boot: 0x23272e, bootDark: 0x101216, glove: 0x16191e,
      headCol: 0xe9e3d3, headTrim: 0x2f5d8a, lens: 0xd24a8a, strap: 0x16191e, ski: 0x2f5d8a, skiTop: 0xe9e3d3, pole: 0x23272e, packCol: 0x16191e, hair: 0x6a4424 },
    { id: 'park', name: 'Snowpark', era: '2005', head: 'beanie', eyes: 'goggles', torso: 'jacket', bands: 0, pack: false, fit: 'loose',
      jacket: 0x6b7a3a, sleeve: 0x4b5628, yoke: 0x4b5628, panel: 0x2b2b2b, trim: 0xf08a24, pants: 0x8a6a4a, knee: 0x6f553a, boot: 0x2b2b2b, bootDark: 0x151515, glove: 0xf08a24,
      headCol: 0xf08a24, headTrim: 0x2b2b2b, lens: 0xe0409a, strap: 0x2b2b2b, ski: 0xf08a24, skiTop: 0x2b2b2b, pole: 0x2b2b2b, packCol: 0x2b2b2b, hair: 0x2a1c12 },
    { id: 'racer', name: 'Rennläufer', era: '1992', head: 'helmet', eyes: 'goggles', torso: 'suit', bands: 3, pack: false, fit: 'tight',
      jacket: 0xd41f2d, panel: 0xd41f2d, trim: 0xffffff, pants: 0xd41f2d, knee: 0xffffff, boot: 0xf4d21f, bootDark: 0x1a1a1a, glove: 0x1a1a1a,
      headCol: 0xffffff, headTrim: 0xd41f2d, lens: 0x2e6bd6, strap: 0xd41f2d, ski: 0xf4d21f, skiTop: 0xd41f2d, pole: 0xd41f2d, packCol: 0x1a1a1a, hair: 0x3b2a1e },
    { id: 'neon', name: 'Neon-Einteiler', era: '1986', head: 'headband', eyes: 'shades', torso: 'suit', bands: 2, pack: false, fit: 'tight',
      jacket: 0xff3ea5, panel: 0x18c8c8, trim: 0xf6ef2e, pants: 0xff3ea5, knee: 0x18c8c8, boot: 0xf6ef2e, bootDark: 0x8a2be2, glove: 0x18c8c8,
      headCol: 0xf6ef2e, headTrim: 0x18c8c8, lens: 0x30e0ff, strap: 0x18c8c8, ski: 0xf6ef2e, skiTop: 0xff3ea5, pole: 0x18c8c8, packCol: 0x8a2be2, hair: 0xe8c25a },
    { id: 'seventies', retro: true, name: 'Skilehrer', era: '1975', head: 'bobble', eyes: 'shades', torso: 'jacket', bands: 2, pack: false,
      jacket: 0xc8371f, panel: 0xc8371f, trim: 0xf4e9c8, pants: 0x1f2f55, knee: 0x1f2f55, boot: 0xb3261a, bootDark: 0x2a1a14, glove: 0x4a2c18,
      headCol: 0xc8371f, headTrim: 0xf4e9c8, lens: 0x2a2018, strap: 0x2a2018, ski: 0xf4e9c8, skiTop: 0xc8371f, pole: 0xc9cdd2, packCol: 0x4a2c18, hair: 0x6a4424 },
    { id: 'sixties', retro: true, name: 'Wirtschaftswunder', era: '1962', head: 'headband', eyes: 'shades', torso: 'sweater', bands: 3, pack: false,
      jacket: 0x1d3f73, panel: 0x1d3f73, trim: 0xf2ead8, pants: 0x1a1c22, knee: 0x1a1c22, boot: 0x1a1c22, bootDark: 0x0e0f12, glove: 0xf2ead8,
      headCol: 0xf2ead8, headTrim: 0xc8371f, lens: 0x16130f, strap: 0x16130f, ski: 0x9c2f22, skiTop: 0xf2ead8, pole: 0xb9a16a, packCol: 0x4a2c18, hair: 0x2a1a10 },
    { id: 'pioneer', retro: true, name: 'Skipionier', era: '1935', head: 'cap', eyes: 'none', torso: 'sweater', bands: 2, pack: true, fit: 'loose',
      jacket: 0xd9cdb0, panel: 0x7a5a3a, trim: 0x8a2f24, pants: 0x5a4632, knee: 0x9a8a6a, boot: 0x4a3222, bootDark: 0x2a1c12, glove: 0x7a5a3a,
      headCol: 0x5a4632, headTrim: 0x3a2c1e, lens: 0x16130f, strap: 0x3a2c1e, ski: 0x9a6a3a, skiTop: 0x7a4f26, pole: 0x8a6a3e, packCol: 0x6a5234, hair: 0x4a3222 }
];

// ===== SPORTARTEN =====
// Alpin ist die frei kombinierbare Garderobe oben. Für die anderen Sportarten gibt es je eine Handvoll
// ganzer Ausrüstungen – mit dem, was dazugehört: schmale Ski und lange Stöcke beim Langlauf (ohne Helm),
// Gewehr beim Biathlon, Helm mit Gitter und Trikot beim Eishockey, Helm und Gurtzeug am Gleitschirm.
//   gear   'nordic' | 'hockey' | 'glider'   – stellt in SkiFigure.js Ski, Stöcke und Zubehör um
//   rifle  Biathlongewehr auf dem Rücken      eyes 'cage' = Gitter vor dem Gesicht
export const SPORTS = [
    { id: 'alpin', name: 'Alpin', hint: 'Piste, Park und Tiefschnee – jedes Teil frei kombinierbar.' },
    { id: 'nordic', name: 'Langlauf', hint: 'Auf der Loipe und am Schießstand: schmale Ski, lange Stöcke, kein Helm.' },
    { id: 'hockey', name: 'Eishockey', hint: 'Auf der Eisbahn: Schlittschuhe, Schläger, Helm.' },
    { id: 'glider', name: 'Gleitschirm', hint: 'Am Startplatz: Helm und Gurtzeug, die Ski bleiben dran.' }
];
const NORDIC = { gear: 'nordic', pack: false, boot: 0x1b1e24, bootDark: 0x0e1014, hair: 0x4a3222 };
const HOCKEY = { gear: 'hockey', head: 'helmet', torso: 'sweater', pack: false, fit: 'loose', boot: 0x15171b, bootDark: 0x0b0c0f, hair: 0x3b2a1e,
    ski: 0x15171b, skiTop: 0xf2f2f0, pole: 0x8a8f96, packCol: 0x15171b };
const GLIDER = { gear: 'glider', head: 'helmet', eyes: 'goggles', torso: 'jacket', pack: true, hair: 0x3b2a1e };
export const SPORT_OUTFITS = {
    nordic: [
        { ...NORDIC, id: 'n_race', name: 'Rennanzug', era: 'Heute', head: 'headband', eyes: 'shades', torso: 'suit', bands: 2, fit: 'tight',
          jacket: 0xd3202c, panel: 0x12305e, trim: 0xf4f4f2, pants: 0x12305e, knee: 0xd3202c, glove: 0x15171b,
          headCol: 0xd3202c, headTrim: 0xf4f4f2, lens: 0xf2a21b, strap: 0x15171b, ski: 0xf2d21a, skiTop: 0x15171b, pole: 0x15171b, packCol: 0x15171b },
        { ...NORDIC, id: 'n_biathlon', name: 'Biathlet', era: 'Heute', head: 'beanie', eyes: 'shades', torso: 'suit', bands: 1, fit: 'tight', rifle: true,
          jacket: 0xf2f2f0, panel: 0x16181c, trim: 0xf2b01e, pants: 0x16181c, knee: 0xf2b01e, glove: 0x16181c,
          headCol: 0x16181c, headTrim: 0xf2b01e, lens: 0x2e6bd6, strap: 0x16181c, ski: 0xe8452c, skiTop: 0xf2f2f0, pole: 0x16181c, packCol: 0x16181c },
        { ...NORDIC, id: 'n_tour', name: 'Genussläufer', era: 'Heute', head: 'bobble', eyes: 'shades', torso: 'jacket', bands: 0,
          jacket: 0x1f8a6a, panel: 0x14483a, trim: 0xf2ead8, pants: 0x1c2430, knee: 0x14181f, glove: 0x1c2430,
          headCol: 0xf2ead8, headTrim: 0x1f8a6a, lens: 0x2a2018, strap: 0x2a2018, ski: 0x1b62b8, skiTop: 0xf4f4f2, pole: 0x8a8f96, packCol: 0x14483a },
        { ...NORDIC, id: 'n_retro', name: 'Loipenklassiker', era: '1978', head: 'bobble', eyes: 'none', torso: 'sweater', bands: 3, hair: 0x6a4424,
          jacket: 0x1d3f73, panel: 0x1d3f73, trim: 0xf2ead8, pants: 0x7a1f1f, knee: 0xf2ead8, glove: 0xf2ead8, boot: 0x3a2618, bootDark: 0x21160e,
          headCol: 0xc8371f, headTrim: 0xf2ead8, lens: 0x16130f, strap: 0x16130f, ski: 0x9a6a3a, skiTop: 0x7a4f26, pole: 0xb9a16a, packCol: 0x4a2c18 },
        { ...NORDIC, id: 'n_gold', name: 'Weltcup-Gold', era: '★ 3', unlock: 3, head: 'headband', eyes: 'shades', torso: 'suit', bands: 3, fit: 'tight', rifle: true,
          jacket: 0xd9a520, panel: 0x16181c, trim: 0xfaf6e6, pants: 0x16181c, knee: 0xd9a520, glove: 0xfaf6e6,
          headCol: 0xd9a520, headTrim: 0xfaf6e6, lens: 0x2e6bd6, strap: 0x16181c, ski: 0xfaf6e6, skiTop: 0xd9a520, pole: 0xd9a520, packCol: 0x16181c }
    ],
    hockey: [
        { ...HOCKEY, id: 'h_home', name: 'Heimtrikot', era: 'Heute', eyes: 'cage', bands: 2,
          jacket: 0x1f4fb5, panel: 0x12305e, trim: 0xf4f4f2, pants: 0x12305e, knee: 0xf4f4f2, glove: 0x12305e,
          headCol: 0x1f4fb5, headTrim: 0xf4f4f2, lens: 0x9aa3ad, strap: 0xc9ced4 },
        { ...HOCKEY, id: 'h_away', name: 'Auswärtstrikot', era: 'Heute', eyes: 'cage', bands: 2,
          jacket: 0xf2f2f0, panel: 0xc8222c, trim: 0xc8222c, pants: 0x16181c, knee: 0xc8222c, glove: 0xc8222c,
          headCol: 0xf2f2f0, headTrim: 0xc8222c, lens: 0x9aa3ad, strap: 0xc9ced4 },
        { ...HOCKEY, id: 'h_pond', name: 'Teichhockey', era: '1965', head: 'bobble', eyes: 'none', bands: 3, fit: undefined, hair: 0x6a4424,
          jacket: 0x7a1f1f, panel: 0x7a1f1f, trim: 0xf2ead8, pants: 0x3a3226, knee: 0x3a3226, glove: 0x6a4a2a, boot: 0x3a2618, bootDark: 0x21160e,
          headCol: 0xf2ead8, headTrim: 0x7a1f1f, lens: 0x16130f, strap: 0x16130f }
    ],
    glider: [
        { ...GLIDER, id: 'g_pilot', name: 'Streckenpilot', era: 'Heute', bands: 0,
          jacket: 0x2a6fd0, panel: 0x16305a, trim: 0xf2f2f0, pants: 0x1c2430, knee: 0x14181f, boot: 0xe9e6df, bootDark: 0x1d2128, glove: 0x15181d,
          headCol: 0xf2f2f0, headTrim: 0x2a6fd0, lens: 0x58d0e6, strap: 0x16305a, ski: 0xf2f2f0, skiTop: 0x2a6fd0, pole: 0x9aa3ad, packCol: 0xe8452c },
        { ...GLIDER, id: 'g_speed', name: 'Speedrider', era: 'Heute', bands: 1, fit: 'tight',
          jacket: 0x16181c, panel: 0x0b0d10, trim: 0xf2b01e, pants: 0x16181c, knee: 0xf2b01e, boot: 0x16181c, bootDark: 0xf2b01e, glove: 0xf2b01e,
          headCol: 0x16181c, headTrim: 0xf2b01e, lens: 0xf2b01e, strap: 0xf2b01e, ski: 0xf2b01e, skiTop: 0x16181c, pole: 0x16181c, packCol: 0xf2b01e },
        { ...GLIDER, id: 'g_acro', name: 'Acro-Pilotin', era: 'Heute', bands: 0, fit: 'loose', hair: 0xd8b77a,
          jacket: 0xe0409a, panel: 0x7a1f5a, trim: 0x58d0e6, pants: 0x1f8a8a, knee: 0x12343a, boot: 0xf2f2f0, bootDark: 0x1d2128, glove: 0x58d0e6,
          headCol: 0x58d0e6, headTrim: 0xe0409a, lens: 0xe0409a, strap: 0x7a1f5a, ski: 0xe0409a, skiTop: 0x58d0e6, pole: 0x58d0e6, packCol: 0x7a1f5a },
        { ...GLIDER, id: 'g_legend', name: 'Fluglegende', era: '★ 6', unlock: 6, bands: 2,
          jacket: 0xf2f2f0, panel: 0xd9a520, trim: 0xd9a520, pants: 0x16181c, knee: 0xd9a520, boot: 0xf2f2f0, bootDark: 0x16181c, glove: 0xd9a520,
          headCol: 0xd9a520, headTrim: 0xf2f2f0, lens: 0x58d0e6, strap: 0x16181c, ski: 0xd9a520, skiTop: 0xf2f2f0, pole: 0x16181c, packCol: 0x16181c }
    ]
};

// ===== BELOHNUNGEN =====
// Manche Stücke gibt es erst für geschaffte Kampagnen-Level: `unlock` = so viele Level müssen geschafft sein.
// Alles ohne `unlock` ist von Anfang an da. Beim Entwickeln und für Admins ist nichts gesperrt.
export const REWARD_OUTFITS = [
    { id: 'patrol', name: 'Bergrettung', era: '★ 2', unlock: 2, head: 'helmet', eyes: 'goggles', torso: 'jacket', bands: 2, pack: true,
      jacket: 0xd3202c, panel: 0x16181c, trim: 0xf4d21f, pants: 0x16181c, knee: 0xf4d21f, boot: 0x16181c, bootDark: 0xd3202c, glove: 0xf4d21f,
      headCol: 0xf4f4f2, headTrim: 0xd3202c, lens: 0xf2a21b, strap: 0xd3202c, ski: 0xd3202c, skiTop: 0xf4f4f2, pole: 0xf4d21f, packCol: 0xd3202c, hair: 0x3b2a1e },
    { id: 'groomer', name: 'Pistenchef', era: '★ 4', unlock: 4, head: 'beanie', eyes: 'shades', torso: 'jacket', bands: 1, pack: false, fit: 'loose',
      jacket: 0xf07a1c, panel: 0x2a2e36, trim: 0xe9eef2, pants: 0x2a2e36, knee: 0x1a1d23, boot: 0x2a2018, bootDark: 0x15100c, glove: 0x2a2e36,
      headCol: 0x2a2e36, headTrim: 0xf07a1c, lens: 0x2a2018, strap: 0x2a2018, ski: 0xf07a1c, skiTop: 0x2a2e36, pole: 0x8a8f96, packCol: 0x2a2e36, hair: 0x6a4424 },
    { id: 'champion', name: 'Gesamtsieger', era: '★ 7', unlock: 7, head: 'helmet', eyes: 'goggles', torso: 'suit', bands: 3, pack: false, fit: 'tight',
      jacket: 0xd9a520, panel: 0xb07f17, trim: 0xfaf6e6, pants: 0xd9a520, knee: 0xfaf6e6, boot: 0xfaf6e6, bootDark: 0xb07f17, glove: 0xfaf6e6,
      headCol: 0xd9a520, headTrim: 0xfaf6e6, lens: 0x2e6bd6, strap: 0xfaf6e6, ski: 0xfaf6e6, skiTop: 0xd9a520, pole: 0xd9a520, packCol: 0xb07f17, hair: 0x3b2a1e }
];
// Gleitschirme: Farben der Kappe von Spitze zu Spitze
export const CANOPIES = [
    { id: 'c_classic', name: 'Klassik', cols: [0xe8452c, 0xf2f4f7, 0xf2b01e, 0xf2f4f7, 0xe8452c] },
    { id: 'c_ocean', name: 'Ozean', cols: [0x1f4fb5, 0x58d0e6, 0xf2f4f7, 0x58d0e6, 0x1f4fb5] },
    { id: 'c_forest', name: 'Bergwald', cols: [0x14483a, 0x1f8a6a, 0xf2ead8, 0x1f8a6a, 0x14483a] },
    { id: 'c_rainbow', name: 'Regenbogen', unlock: 1, cols: [0xd3202c, 0xf07a1c, 0xf2d21a, 0x2fa64a, 0x1f6fd0, 0x7a3fc4] },
    { id: 'c_night', name: 'Nachtflug', unlock: 5, cols: [0x16181c, 0x9be53a, 0x16181c, 0x9be53a, 0x16181c] },
    { id: 'c_gold', name: 'Gold', unlock: 9, cols: [0xfaf6e6, 0xd9a520, 0xb07f17, 0xd9a520, 0xfaf6e6] }
];
/** Was wird mit dem n-ten geschafften Level frei? (für die Meldung nach dem Levelende) */
export const rewardsAt = (n) => [...REWARD_OUTFITS, ...Object.values(SPORT_OUTFITS).flat(), ...CANOPIES].filter(o => o.unlock === n).map(o => o.name);
/** Ist dieses Stück schon freigespielt? `done` = Zahl der geschafften Level. */
export const isUnlocked = (o, done) => !o.unlock || done >= o.unlock;

// ===== SKIMARKEN =====
// Erfundene Marken, die an bekannte Hersteller erinnern (Name abgewandelt, typische Farben) – keine echten Namen,
// keine Logos, keine nachgebauten Dekore. Der Name steht als Schrift auf dem Ski (`skiBrand`, siehe SkiFigure.js).
// Die Ids sind die alten geblieben, damit gespeicherte Auswahlen weiter gelten.
export const SKI_BRANDS = SKIS;      // Modelle, Dekore und Farbstellungen stehen im Katalog (SkiCatalog.js)
// Bekleidungsmarken der Outfits – ebenfalls abgewandelt. `brand` = Jacke/Hose, `skiBrand` = Schrift auf dem Ski.
const LABELS = {
    modern: ['Bognar', 'Atomik'], freeride: ['Mammuth', 'Fraktion'], white: ['Monclair', 'Stöckl'], night: ['Spyda', 'Hedd'],
    park: ['Burten', 'Armada-Lu'], racer: ['Descento', 'Fischerl'], neon: ['Ellessa', 'Blizzart'], seventies: ['Sportalm-Sepp', 'Kneissel'],
    sixties: ['Bognar', 'Kästel'], pioneer: ['Lodenfrei', 'Eschenholz']
};
OUTFITS.push(...REWARD_OUTFITS);
for (const o of OUTFITS) { const l = LABELS[o.id]; o.brand = o.brand || (l ? l[0] : 'Gipfelwerk'); o.skiBrand = o.skiBrand || (l ? l[1] : 'Gipfelwerk'); }

// ===== OBERTEILE ALS MODELLE =====
// (Dez. 2026, Wunsch des Nutzers: „spezielle Modelle, spezielle Farbkombinationen … nicht alles auf alles anpassbar".)
// Jedes Oberteil ist EIN Modell eines (erfundenen) Herstellers in fester Farbstellung – gewählt wird das Modell, nichts
// daran ist einzeln verstellbar. Die Oberteile der Outfits tragen ihren Modellnamen in `TOP_NAMES`; dazu kommen Stücke,
// die zu keinem ganzen Outfit gehören (`EXTRA_TOPS`: Strickpullis, T-Shirts, Hawaii-Hemden). `torso: 'tee'` = T-Shirt, `'shirt'` = offenes Hemd über
// einem T-Shirt in der Farbe `under` (eigene Netze im Körpermodell, nackte Arme = `ski_skin`), `pattern` = aufgelegtes Muster ('knit' Norweger-Passe, 'hawaii' Blüten).
const TOP_NAMES = { modern: 'Kandahar', freeride: 'Nordwand Shell', white: 'Mont Blanc', night: 'Nachtfalter', vest: 'Hüttenrunde', park: 'Pipeline',
    racer: 'Weltcup', neon: 'Neon 86', seventies: 'Skilehrer', sixties: 'Kitz 62', pioneer: 'Arlberg', patrol: 'Bergwacht', groomer: 'Frühschicht', champion: 'Kristallkugel' };
const XT = { bands: 0, pack: false, packCol: 0x16191e, glove: 0x16191e, fit: 'normal' };
export const EXTRA_TOPS = [
    { ...XT, id: 't_knit', name: 'Norweger', kind: 'Strickpulli', brand: 'Lodenfrei', torso: 'sweater', pattern: 'knit', jacket: 0x1d3f73, panel: 0xf2ead8, trim: 0xc8371f, glove: 0xf2ead8 },
    { ...XT, id: 't_tee', name: 'Firn', kind: 'T-Shirt', brand: 'Burten', torso: 'tee', jacket: 0xf2f2f0, panel: 0x16191e, trim: 0x16191e },
    { ...XT, id: 't_hawaii', name: 'Aloha', kind: 'Hawaii-Hemd über T-Shirt', brand: 'Ellessa', torso: 'shirt', pattern: 'hawaii', under: 0xf4f2ec, jacket: 0xd9412b, panel: 0xf6e9c8, trim: 0x1f8a6a }
];
const TOP_KIND = { sweater: 'Pullover', suit: 'Rennanzug', vest: 'Steppweste' };
for (const o of OUTFITS) { o.topName = TOP_NAMES[o.id] || o.name; o.kind = o.torso === 'jacket' ? (o.fit === 'loose' ? 'Weite Jacke' : 'Steppjacke') : TOP_KIND[o.torso] || 'Jacke'; }
for (const t of EXTRA_TOPS) t.topName = t.name;
// „Weniger, dafür besser" (Wunsch des Nutzers): gezeigt werden zuerst nur diese Oberteile, der Rest steckt hinter „mehr zeigen".
const TOP_CORE = ['modern', 'freeride', 'white', 'vest', 'racer'];
for (const o of OUTFITS) o.rare = !TOP_CORE.includes(o.id);
/** Alle wählbaren Oberteile (Modelle): die der Outfits und die Einzelstücke. */
export const topModels = () => [...TOPS, ...EXTRA_TOPS, ...OUTFITS];

// ===== MÜTZEN UND BRILLEN ALS MODELLE =====
// Wie die Oberteile: einzelne Stücke erfundener Hersteller in fester Farbstellung. Gewählt im Schritt „Kopf" – eine
// Kopfbedeckung (`HATS`) bzw. Brille (`SPECS`) ersetzt die des gewählten Kopfteils; ohne Wahl (`null`) gilt das Outfit.
// `hatStyle`: Form der Strickmütze (slouch, fisher, flap, rings), `head: 'trucker'` = Kappe; `shadeStyle`: Fassung.
export const HATS = [
    { id: 'hat_slouch', brand: 'Burten', name: 'Lawine', kind: 'Lange Mütze', head: 'beanie', hatStyle: 'slouch', headCol: 0x39424e, headTrim: 0xe9e4d8 },
    { id: 'hat_fisher', brand: 'Nordwandl', name: 'Hafen', kind: 'Fischermütze', head: 'beanie', hatStyle: 'fisher', headCol: 0xc8612c, headTrim: 0xf1e9da },
    { id: 'hat_ringel', brand: 'Kjuss', name: 'Ringel', kind: 'Bommelmütze', head: 'bobble', hatStyle: 'rings', headCol: 0x1f3a5f, headTrim: 0xf2efe6 },
    { id: 'hat_inka', brand: 'Peak Pension', name: 'Anden', kind: 'Ohrenklappen', head: 'bobble', hatStyle: 'flap', headCol: 0x8c2f39, headTrim: 0xf0e6cf },
    { id: 'hat_cap', brand: 'Fraktion', name: 'Parkrat', kind: 'Kappe', head: 'trucker', headCol: 0x20242b, headTrim: 0xf2f2f0 },
    { id: 'hat_cap2', brand: 'Mammuth', name: 'Sonnseite', kind: 'Kappe', head: 'trucker', headCol: 0xe3b23c, headTrim: 0x20242b },
    { id: 'hat_helm_w', brand: 'Hedd', name: 'Firn', kind: 'Helm', head: 'helmet', headCol: 0xf1f1ee, headTrim: 0x20242b },
    { id: 'hat_helm_o', brand: 'Atomik', name: 'Granit', kind: 'Helm', head: 'helmet', headCol: 0x55603f, headTrim: 0xe8a23a }
];
export const SPECS = [
    { id: 'sp_aviator', brand: 'Monclair', name: 'Pilot', kind: 'Pilotenbrille', eyes: 'shades', shadeStyle: 'aviator', lens: 0x3d5a45, strap: 0xc9a24a },
    { id: 'sp_round', brand: 'Lodenfrei', name: 'Nickel', kind: 'Runde Brille', eyes: 'shades', shadeStyle: 'round', lens: 0x2a2f3a, strap: 0x7a5a3a },
    { id: 'sp_shield', brand: 'Spyda', name: 'Visor', kind: 'Sportbrille', eyes: 'shades', shadeStyle: 'shield', lens: 0xff7a2a, strap: 0x15171b },
    { id: 'sp_classic', brand: 'Ellessa', name: 'Hüttenwirt', kind: 'Sonnenbrille', eyes: 'shades', lens: 0x2b2f38, strap: 0x111318 },
    { id: 'sp_white', brand: 'Ellessa', name: 'Après', kind: 'Sonnenbrille', eyes: 'shades', lens: 0x7b4aa8, strap: 0xf2f2f0 },
    { id: 'sp_fire', brand: 'Hedd', name: 'Feuer', kind: 'Skibrille', eyes: 'goggles', lens: 0xff6a1f, strap: 0x16181d },
    { id: 'sp_ice', brand: 'Atomik', name: 'Eis', kind: 'Skibrille', eyes: 'goggles', lens: 0x39b6ff, strap: 0xf1f1ee },
    { id: 'sp_none', brand: '', name: 'Ohne Brille', kind: 'nichts im Gesicht', eyes: 'none' }
];

HATS.push(...HATS_NEW); SPECS.splice(SPECS.length - 1, 0, ...SPECS_NEW);              // „ohne Brille" bleibt am Ende
const H_TAGS = { hat_slouch: ['free', 'wild'], hat_fisher: ['chic', 'warm'], hat_ringel: ['warm', 'retro'], hat_inka: ['wild', 'warm'], hat_cap: ['wild', 'free'], hat_cap2: ['wild', 'free'], hat_helm_w: ['sport', 'chic'], hat_helm_o: ['free', 'sport'],
    sp_aviator: ['chic', 'retro'], sp_round: ['retro', 'warm'], sp_shield: ['sport', 'wild'], sp_classic: ['warm', 'chic'], sp_white: ['retro', 'wild'], sp_fire: ['sport', 'free'], sp_ice: ['sport', 'free'], sp_none: [] };
for (const h of HATS) { h.tags = h.tags || H_TAGS[h.id] || []; if (HAT_COLS[h.id]) h.cols = colsFrom(['headCol', 'headTrim'], HAT_COLS[h.id]); }
for (const h of SPECS) { h.tags = h.tags || H_TAGS[h.id] || []; if (SPEC_COLS[h.id]) h.cols = colsFrom(['lens', 'strap'], SPEC_COLS[h.id]); }

// ===== KATALOG JE FACH =====
// Zuerst die Modelle mit Farbstellungen, dahinter die Einzelteile der Outfits (feste Farbe, `set` = Name des Outfits).
const O_TAGS = { modern: ['sport'], freeride: ['free'], white: ['chic'], night: ['sport', 'wild'], vest: ['warm'], park: ['free', 'wild'], racer: ['sport'], neon: ['retro', 'wild'], seventies: ['retro'], sixties: ['retro', 'chic'],
    pioneer: ['retro', 'warm'], patrol: ['sport'], groomer: ['free', 'warm'], champion: ['sport', 'wild'], t_knit: ['warm', 'retro'], t_tee: ['sport', 'wild'], t_hawaii: ['wild'] };
const PANT_KIND = (o) => (o.torso === 'suit' ? 'Rennhose' : o.fit === 'loose' ? 'Weite Hose' : o.fit === 'tight' ? 'Enge Hose' : 'Skihose');
const fromOutfit = (kindOf, brandOf = (o) => o.brand) => OUTFITS.map(o => ({ ...o, tags: O_TAGS[o.id] || [], kind: kindOf(o), brand: brandOf(o), set: o.name }));
for (const o of [...OUTFITS, ...EXTRA_TOPS]) o.tags = O_TAGS[o.id] || [];
export const CATALOG = {
    top: topModels().map(o => (o.topName ? { ...o, name: o.topName, set: OUTFITS.includes(o) ? o.name : undefined } : o)),
    pants: [...PANTS, ...fromOutfit(PANT_KIND)], boots: [...BOOTS, ...fromOutfit(() => 'Skischuh')], ski: [...SKIS, ...fromOutfit(() => 'Ski', (o) => o.skiBrand)],
    hat: HATS, specs: SPECS, glove: GLOVES
};
export const catItem = (slot, id) => (CATALOG[slot] || []).find(i => i.id === id) || null;

// ===== BEKLEIDUNGSMARKE =====
// Schriftzug auf Brust und Rücken der Jacke (SkiBody.js). Ohne eigene Wahl gilt die Marke des gewählten Oberteils.
// Wie bei den Ski: erfundene, nur angelehnte Namen – keine echten Marken, keine Logos.
export const CLOTH_BRANDS = [...new Set([...OUTFITS.map(o => o.brand), 'Nordwandl', 'Schöffl', 'Kjuss', 'Peak Pension', 'Hagelöfs', 'Ortofox', 'Zieners'])];
export const getLabel = () => { const l = readStore().label; return CLOTH_BRANDS.includes(l) ? l : null; };
export function setLabel(name) {
    try { putStore(JSON.stringify({ ...getSelection(), ...readStore(), label: name })); } catch { /* privater Modus */ }
}

// ===== KÖRPER =====
// Größe, Statur, Hautton, Frisur, Haarfarbe und Bart gelten für die Figur in jeder Sportart. Gespeichert als `body`
// im selben Speicher wie die Garderobe. Haarfarbe `null` = die des gewählten Kopfteils (wie früher).
export const BODY = {
    sexes: [{ id: 'm', name: 'Mann' }, { id: 'f', name: 'Frau' }],
    heights: [{ id: 'xs', name: 'klein', v: 0.92 }, { id: 's', name: 'eher klein', v: 0.96 }, { id: 'm', name: 'mittel', v: 1 }, { id: 'l', name: 'groß', v: 1.04 }, { id: 'xl', name: 'sehr groß', v: 1.08 }],
    builds: [{ id: 'slim', name: 'schlank', v: 0.9 }, { id: 'normal', name: 'normal', v: 1 }, { id: 'strong', name: 'kräftig', v: 1.1 }, { id: 'heavy', name: 'stämmig', v: 1.22 }],
    skins: [0xf6d9c4, 0xe2b594, 0xd29f78, 0xb07c56, 0x86583a, 0x5a3a2a],
    hairStyles: [{ id: 'short', name: 'kurz' }, { id: 'buzz', name: 'Stoppeln' }, { id: 'bob', name: 'kinnlang' }, { id: 'long', name: 'lang' },
        { id: 'pony', name: 'Pferdeschwanz' }, { id: 'braids', name: 'Zöpfe' }, { id: 'curly', name: 'Locken' }, { id: 'bald', name: 'Glatze' },
        { id: 'short2', name: 'kurz, voll' }, { id: 'fringe', name: 'Fransen' }, { id: 'side', name: 'Scheitel' }, { id: 'bob2', name: 'Bob' }],
    hairCols: [0x16120f, 0x3b2a1e, 0x6a4424, 0x9a6a3a, 0xd8b77a, 0xb5482a, 0x9aa0a6, 0xf0ece4, 0xe04a9a, 0x2f7fd0],
    beards: [{ id: 'none', name: 'ohne' }, { id: 'stubble', name: 'Dreitagebart' }, { id: 'mustache', name: 'Schnauzer' }, { id: 'full', name: 'Vollbart' }]
};
// `hat: false` = ohne Kopfbedeckung fahren (nur Alpin) – dann sieht man die Frisur als Modell
const BODY_DEFAULT = { sex: 'm', height: 'm', build: 'normal', skin: 1, hairStyle: 'short', hairCol: null, beard: 'none', hat: true };
export function getBody() {
    let b = null;
    try { const raw = localStorage.getItem(key()); b = raw && raw[0] === '{' ? JSON.parse(raw).body : null; } catch { b = null; }
    return { ...BODY_DEFAULT, ...(b && typeof b === 'object' ? b : {}) };
}
export function setBody(b) {
    try { const raw = localStorage.getItem(key()); const old = raw && raw[0] === '{' ? JSON.parse(raw) : {};
        putStore(JSON.stringify({ ...old, body: b })); } catch { /* privater Modus */ }
}
/** Die Körper-Felder, die SkiFigure liest. */
const bodyFields = (b) => {
    const f = { height: (BODY.heights.find(h => h.id === b.height) || BODY.heights[2]).v, build: (BODY.builds.find(x => x.id === b.build) || BODY.builds[1]).v,
        skin: BODY.skins[b.skin] ?? BODY.skins[1], hairStyle: b.hairStyle, beard: b.sex === 'f' ? 'none' : b.beard, sex: b.sex === 'f' ? 'f' : 'm' };
    if (typeof b.hairCol === 'number') f.hair = b.hairCol;
    return f;
};
const bodyKey = (b) => [b.sex, b.height, b.build, b.skin, b.hairStyle, b.hairCol, b.beard, b.hat, getLabel()].join(',');

// ===== SKITYP =====
// Bauart des Alpinskis – bestimmt, wie er carvt (SkiRun.js, Block „CARVING"): `r` = Taillierungsradius in Metern
// (sauber geschnitten wird rund zwischen dem halben und dem 1,7-fachen davon), `agile` = wie eng er überhaupt dreht,
// `quick` = wie schnell er auf die Kante geht, `float` = Auftrieb im Tiefschnee, `len`/`wide` = Maße am Modell.
export const SKI_TYPES = [
    { id: 'allround', name: 'Allround',     r: 15, agile: 1.0,  quick: 5.0, float: 0.25, len: 1.0,  wide: 1.0,  glide: 1, stats: { turn: 3, speed: 3, powder: 2, grip: 4 }, best: 'Kann alles ordentlich – der richtige Ski für jeden Tag.', text: 'Radius 15 m – carvt mittlere Bögen bei fast jedem Tempo.' },
    { id: 'slalom',   name: 'Slalom',       r: 12, agile: 1.14, quick: 6.6, float: 0.1,  len: 0.93, wide: 0.97, glide: 0.97, stats: { turn: 5, speed: 2, powder: 1, grip: 5 }, best: 'Rennstrecke und enge Pisten: dreht am engsten und geht am schnellsten auf die Kante.', text: 'Radius 12 m – kurze, schnelle Schwünge; bei hohem Tempo wird er unruhig.' },
    { id: 'gs',       name: 'Riesenslalom', r: 24, agile: 0.9,  quick: 3.8, float: 0.15, len: 1.09, wide: 0.97, glide: 1.06, stats: { turn: 2, speed: 5, powder: 2, grip: 4 }, best: 'Lange, steile Abfahrten: gleitet am besten und bleibt bei hohem Tempo ruhig.', text: 'Radius 24 m – lange Bögen bei hohem Tempo; enge Kurven rutscht er nur.' },
    { id: 'free',     name: 'Freeride',     r: 19, agile: 0.95, quick: 4.3, float: 0.85, len: 1.05, wide: 1.32, glide: 1, stats: { turn: 3, speed: 3, powder: 5, grip: 2 }, best: 'Abseits der Piste: schwimmt im Tiefschnee auf, wo andere stecken bleiben.', text: 'Radius 19 m, breit – schwimmt im Tiefschnee auf, auf der Piste weniger Kantengriff.', grip: 0.8 }
];
export const getSkiType = () => SKI_TYPES.find(t => t.id === readStore().skiType) || SKI_TYPES[0];
export function setSkiType(id) {
    try { putStore(JSON.stringify({ ...getSelection(), ...readStore(), skiType: id })); } catch { /* privater Modus */ }
}

// ===== WACHS =====
// Der Belag lässt sich wachsen (Garderobe, Schritt „Ski"): frisches Wachs gleitet besser, mit den gefahrenen Metern lässt es
// nach (`life` in Metern), danach läuft der Ski stumpf. `glide` = Gleitgewinn frisch gewachst auf der Piste, `powder` =
// derselbe im Neuschnee. Gespeichert als `wax: { id, m }` im Outfit-Speicher; SkiRun.js zählt die Meter (`addWaxWear`).
export const WAXES = [
    { id: 'uni',  name: 'Universalwachs', glide: 0.10, powder: 0.10, life: 9000, text: 'Für jeden Schnee, hält lange.' },
    { id: 'cold', name: 'Pulverwachs',    glide: 0.05, powder: 0.22, life: 7000, text: 'Hart und kalt: im Neuschnee und abseits der Piste deutlich schneller.' },
    { id: 'race', name: 'Rennwachs',      glide: 0.18, powder: 0.06, life: 3000, text: 'Das schnellste auf der Piste – aber nach wenigen Abfahrten herunter.' }
];
const WAX_DULL = 0.05;          // abgefahrener Belag bremst leicht
/** Zustand des Belags: Wachs, Frische 0…1 und der Gleitfaktor (1 = neutral, > 1 = schneller) auf Piste und im Neuschnee. */
export function getWax() {
    const st = readStore().wax, w = WAXES.find(x => x.id === (st && st.id)) || null, m = st && typeof st.m === 'number' ? st.m : 0;
    const fresh = w ? Math.max(0, 1 - m / w.life) : 0;
    return { wax: w, m, fresh, piste: 1 + (w ? w.glide * fresh : 0) - WAX_DULL * (1 - fresh), powder: 1 + (w ? w.powder * fresh : 0) - WAX_DULL * (1 - fresh) };
}
export function setWax(id) {
    try { putStore(JSON.stringify({ ...getSelection(), ...readStore(), wax: { id, m: 0 } })); } catch { /* privater Modus */ }
}
export function addWaxWear(m) {
    const st = readStore().wax; if (!st || !(m > 0)) return;
    try { putStore(JSON.stringify({ ...readStore(), wax: { id: st.id, m: (st.m || 0) + m } }), true); } catch { /* privater Modus */ }
}

// ===== EINZELTEILE =====
// Jedes Teil lässt sich einzeln aus einem der Outfits nehmen. Ein Teil = die Felder, die es mitbringt.
export const SLOTS = [
    { key: 'head',  label: 'Kopf',     fields: ['head', 'headCol', 'headTrim', 'hair', 'eyes', 'lens', 'strap'] },
    { key: 'top',   label: 'Oberteil', fields: ['torso', 'pattern', 'jacket', 'yoke', 'sleeve', 'under', 'panel', 'trim', 'bands', 'pack', 'packCol', 'glove', 'brand'], fit: 'topFit' },
    { key: 'pants', label: 'Hose',     fields: ['pants', 'knee', 'pantsPattern', 'pantsB'], fit: 'pantsFit' },
    { key: 'boots', label: 'Schuhe',   fields: ['boot', 'bootDark'] },
    { key: 'ski',   label: 'Ski',      fields: ['ski', 'skiTop', 'pole', 'skiBrand', 'skiDesign'] }
];
export const outfitById = (id) => OUTFITS.find(o => o.id === id) || OUTFITS[0];

/** Gespeicherte Auswahl: je Teil die Id des Outfits, aus dem es stammt. */
export function getSelection() {
    const sel = {};
    let raw = null;
    try { raw = localStorage.getItem(key()); } catch { /* privater Modus */ }
    let data = null;
    if (raw && raw[0] === '{') { try { data = JSON.parse(raw); } catch { data = null; } }
    for (const sl of SLOTS) {
        const id = data ? data[sl.key] : raw;                 // früher stand hier nur die Id eines ganzen Outfits
        const ok = OUTFITS.some(o => o.id === id) || !!catItem(sl.key, id);
        sel[sl.key] = ok ? id : OUTFITS[0].id;
    }
    sel.hat = data && HATS.some(h => h.id === data.hat) ? data.hat : null;                // einzelne Mütze / Brille statt der des Kopfteils
    sel.specs = data && SPECS.some(h => h.id === data.specs) ? data.specs : null;
    sel.glove = data && GLOVES.some(h => h.id === data.glove) ? data.glove : null;          // eigene Handschuhe statt der des Oberteils
    sel.cw = data && data.cw && typeof data.cw === 'object' ? { ...data.cw } : {};           // Farbstellung je Fach (Index in `cols`)
    return sel;
}
const readStore = () => {
    try { const raw = localStorage.getItem(key()); return raw && raw[0] === '{' ? JSON.parse(raw) : {}; } catch { return {}; }
};
export function setSelection(sel) {
    // die Wahl der anderen Sportarten (sport_…) bleibt daneben erhalten
    try { putStore(JSON.stringify({ ...readStore(), ...sel })); } catch { /* privater Modus */ }
}
/** Gewählte Ausrüstung einer Sportart (Id aus SPORT_OUTFITS) – ohne Wahl die erste. */
export function getSportChoice(sport) {
    const list = SPORT_OUTFITS[sport] || [], id = readStore()['sport_' + sport];
    return (list.find(o => o.id === id) || list[0] || {}).id || '';
}
/** Farben des gewählten Gleitschirms. */
export function canopyColors() {
    const id = readStore().sport_canopy;
    return (CANOPIES.find(c => c.id === id) || CANOPIES[0]).cols;
}
export const getCanopyChoice = () => (CANOPIES.find(c => c.id === readStore().sport_canopy) || CANOPIES[0]).id;
export function setSportChoice(sport, id) {
    try { putStore(JSON.stringify({ ...getSelection(), ...readStore(), ['sport_' + sport]: id })); } catch { /* privater Modus */ }
}
/** Auswahl für alle Teile aus einem Outfit. */
export const presetSelection = (id) => ({ ...Object.fromEntries(SLOTS.map(sl => [sl.key, id])), hat: null, specs: null, glove: null, cw: {} });
// Eigene Looks: bis zu acht gemerkte Zusammenstellungen (im selben Speicher, wandern also mit dem Konto)
export const LOOKS_MAX = 8;
export const getLooks = () => { const l = readStore().looks; return Array.isArray(l) ? l.filter(x => x && x.top).slice(0, LOOKS_MAX) : []; };
export function setLooks(list) {
    try { putStore(JSON.stringify({ ...getSelection(), ...readStore(), looks: list.slice(0, LOOKS_MAX) })); } catch { /* privater Modus */ }
}
/** Aus der Auswahl das Outfit zusammensetzen, das SkiFigure baut. */
export function composeOutfit(sel = getSelection(), sport = 'alpin', sportId = null, body = getBody()) {
    if (sport !== 'alpin' && SPORT_OUTFITS[sport]) {
        const id = sportId || getSportChoice(sport), src = SPORT_OUTFITS[sport].find(o => o.id === id) || SPORT_OUTFITS[sport][0];
        return { ...src, topFit: src.fit || 'normal', pantsFit: src.fit || 'normal', brand: getLabel() || src.brand || 'Gipfelwerk', ...bodyFields(body) };
    }
    const out = {}, cw = sel.cw || {};
    const topIt = catItem('top', sel.top);
    for (const sl of SLOTS) {
        const src = dress(sl.key === 'head' ? outfitById(sel.head) : catItem(sl.key, sel[sl.key]) || outfitById(sel[sl.key]), cw[sl.key]);
        for (const f of sl.fields) out[f] = src[f];
        if (sl.fit) out[sl.fit] = src.fit || 'normal';
    }
    if (topIt && topIt.one) { out.pants = out.jacket; out.knee = out.panel; out.pantsPattern = undefined; out.pantsFit = 'tight'; }        // Einteiler: die Hose gehört dazu
    const hat = dress(HATS.find(h => h.id === sel.hat), cw.hat), sp = dress(SPECS.find(h => h.id === sel.specs), cw.specs), gl = dress(GLOVES.find(h => h.id === sel.glove), cw.glove);
    if (hat.id) { out.head = hat.head; out.hatStyle = hat.hatStyle; out.headCol = hat.headCol; out.headTrim = hat.headTrim; }
    if (sp.id) { out.eyes = sp.eyes; out.shadeStyle = sp.shadeStyle; if (sp.lens !== undefined) { out.lens = sp.lens; out.strap = sp.strap; } }
    if (gl.id) { out.glove = gl.glove; out.cuff = gl.cuff; }
    const st = getSkiType(); out.skiLen = st.len; out.skiWide = st.wide;
    if (body.hat === false) { out.head = 'none'; if (out.eyes === 'goggles') out.eyes = 'none'; }
    if (body.hat === false && ['long', 'pony', 'braids'].includes(body.hairStyle)) out.pack = false;      // langes Haar läge sonst im Rucksack
    return Object.assign(out, bodyFields(body));
}
/** Kurzer Schlüssel der Auswahl (ändert er sich, wird die Figur neu gebaut). */
export const selectionKey = (sel = getSelection(), sport = 'alpin', body = getBody()) => (sport !== 'alpin' && SPORT_OUTFITS[sport] ? getSportChoice(sport) : SLOTS.map(sl => sel[sl.key]).join('|') + '|' + (sel.hat || '') + '|' + (sel.specs || '') + '|' + (sel.glove || '') + '|' + JSON.stringify(sel.cw || {}) + '|' + getSkiType().id) + '#' + bodyKey(body);

/** Hat dieser Spieler seine Figur schon einmal eingekleidet? (Sonst zeigt das Spiel beim ersten Start die Garderobe.) */
export function hasChosenOutfit() {
    try { return !!localStorage.getItem(key()); } catch { return true; }
}
