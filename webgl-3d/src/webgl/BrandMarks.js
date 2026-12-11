// Markenzeichen der ERFUNDENEN Marken (Ski und Kleidung): schlichte eigene Embleme als Pfad in einem 24er-Feld.
// Bewusst keine Anlehnung an die Zeichen echter Hersteller – nur allgemeine Formen (Ring, Raute, Welle …).
// Benutzt im Figuren-Editor (als SVG neben dem Namen), auf dem Jackenaufdruck und auf dem Ski (auf die Zeichenfläche).
export const MARKS = {
    ring:    'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
    bars:    'M3 20L8 4h4L7 20zM9.5 20l5-16h4l-5 16zM16 20l3.1-10h4L20 20z',
    star:    'M12 1.5L14.6 9.4 22.5 12 14.6 14.6 12 22.5 9.4 14.6 1.5 12 9.4 9.4z',
    wave:    'M2 9c3.3-4 6.7-4 10 0s6.7 4 10 0v4c-3.3 4-6.7 4-10 0s-6.7-4-10 0zM2 16c3.3-4 6.7-4 10 0s6.7 4 10 0v3.5c-3.3 4-6.7 4-10 0s-6.7-4-10 0z',
    hex:     'M12 2l8.7 5v10L12 22l-8.7-5V7zM12 6.6L7.3 9.3v5.4l4.7 2.7 4.7-2.7V9.3z',
    sun:     'M4 18a8 8 0 0 1 16 0zM11 3h2v4h-2zM3.2 8.6l1.5-1.4 2.8 2.9-1.5 1.4zM20.8 8.6l-1.5-1.4-2.8 2.9 1.5 1.4zM2 20h20v2H2z',
    flake:   'M11 2h2v20h-2zM20.16 17.87L2.84 7.87 3.84 6.13 21.16 16.13zM3.84 17.87L2.84 16.13 20.16 6.13 21.16 7.87z',
    diamond: 'M12 1.5L22.5 12 12 22.5 1.5 12zM12 7L7 12l5 5 5-5z',
    peaks:   'M1.5 20L8.5 7l3.6 6.2L15 9l7.5 11z',
    chevron: 'M3 11l9-8 9 8v3.6l-9-8-9 8zM3 18.4l9-8 9 8V22l-9-8-9 8z',
    shield:  'M12 2l8.5 3v7c0 5-3.6 8.4-8.5 10C7.1 20.4 3.5 17 3.5 12V5zM12 6.2L7.5 7.8V12c0 2.6 1.7 4.6 4.5 5.7 2.8-1.1 4.5-3.1 4.5-5.7V7.8z',
    bolt:    'M14 1.5L4.5 13.5h6L8.5 22.5 19.5 9.5h-6.2z',
    drop:    'M12 2c4 5.2 7 8.6 7 12.5a7 7 0 0 1-14 0C5 10.6 8 7.2 12 2z',
    leaf:    'M3.5 20.5C3.5 9.5 9.5 3.5 20.5 3.5c0 11-6 17-17 17z',
    crown:   'M3 18L2 7l5.5 4.5L12 4l4.5 7.5L22 7l-1 11zM3 19.5h18V22H3z'
};
// Zuordnung je Marke; alles andere bekommt ein Zeichen aus dem Namen gewürfelt (bleibt also je Name gleich)
const OF = {
    Atomik: 'ring', Hedd: 'bars', Rossignal: 'star', Fischerl: 'wave', 'Völkel': 'hex', Salomo: 'sun', Blizzart: 'flake', Nordika: 'diamond',
    Elahn: 'leaf', K3: 'peaks', 'Stöckl': 'shield', Dynastern: 'crown', Fraktion: 'chevron', 'Armada-Lu': 'drop', Kneissel: 'bolt',
    'Kästel': 'diamond', Eschenholz: 'leaf', Gipfelwerk: 'peaks',
    Bognar: 'crown', Mammuth: 'hex', Monclair: 'sun', Spyda: 'bolt', Burten: 'bars', Descento: 'ring', Ellessa: 'leaf', 'Sportalm-Sepp': 'flake',
    Lodenfrei: 'shield', Nordwandl: 'chevron', 'Schöffl': 'star', Kjuss: 'diamond', 'Peak Pension': 'wave', 'Hagelöfs': 'drop', Ortofox: 'chevron', Zieners: 'bars'
};
const IDS = Object.keys(MARKS);
/** Pfad (24er-Feld, füllen) des Zeichens einer Marke. */
export function markPath(name) {
    let id = OF[name];
    if (!id) { let h = 7; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; id = IDS[h % IDS.length]; }
    return MARKS[id];
}
/** Zeichnet das Zeichen auf eine Zeichenfläche: linke obere Ecke (x, y), Kantenlänge `size`, in der aktuellen Füllfarbe. */
export function drawMark(ctx, name, x, y, size) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24); ctx.fill(new Path2D(markPath(name))); ctx.restore();
}
