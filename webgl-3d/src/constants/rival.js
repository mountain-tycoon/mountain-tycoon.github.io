// Der Rivale: Falk Protzmann von der Gipfelgold AG (beides erfunden). Er zieht durch die ganze Kampagne mit und baut in
// jedem Gebiet gegenüber sein eigenes Resort. Hier stehen Texte je Level; die Regeln stehen in `engine/rivalGame.js`.

export const RIVAL = { name: 'Falk Protzmann', short: 'Protzmann', firm: 'Gipfelgold AG', role: 'Gipfelgold AG' };

// resort = sein Haus gegenüber, hello = erster Funkspruch, win = wenn das Gebiet geschafft ist (er zieht ab)
export const RIVAL_STORY = {
    mittelgebirge: { resort: 'Goldtanne',
        hello: 'Ach, wie süß, ein Hang vom Großonkel! Protzmann mein Name, Gipfelgold AG. Siehst du den Turm gegenüber? Meiner. In vier Wochen fahren deine Gäste bei mir.',
        win: 'Zufall! Reiner Zufall! Den Schwarzwald schenke ich dir, der war mir eh zu grün. Wir sehen uns im Alpenvorland. Und da mache ich ernst.' },
    vorland: { resort: 'Goldrücken',
        hello: 'Na, Kleiner? Du dachtest, du bist mich los? Ich habe den Hügel gegenüber gekauft. Bar. Der Verband kommt übrigens gern zu mir zum Essen.',
        win: 'Deine Vereinsmeisterschaft war … ganz nett. Ich gehe ins Wallis. Da gibt es richtige Berge, und richtige Berge gehören mir.' },
    schweiz: { resort: 'Goldhorn',
        hello: 'Grüezi! Bei mir gibt es Fondue aus vergoldeten Töpfen. Und bei dir? Eine Bank und ein Mülleimer? Köstlich.',
        win: 'Der Bezirk hat dich genommen? Mich hat noch nie jemand NICHT genommen! Savoyen. Da habe ich Freunde. Teure Freunde.' },
    frankreich: { resort: 'Mont d’Or Palace',
        hello: 'Bonjour, Hobbybergsteiger. Das Geld im Nachbartal, von dem alle reden? Das bin ich.',
        win: 'Meine teuren Freunde gehen nicht mehr ans Telefon. Egal! In Tirol kennt mich jeder. Leider.' },
    alpen: { resort: 'Goldalm Residenz',
        hello: 'Servus! Ich habe hier eine Almhütte gebaut. Zwölf Stockwerke, Hubschrauberdeck. Urig, oder?',
        win: 'Die Tiroler haben bei meiner Eröffnung gelacht. Gelacht! Das merke ich mir. Und dich merke ich mir auch.' },
    italien: { resort: 'Torre d’Oro',
        hello: 'Ciao, bello! Der Europacup gehört in ein Haus mit Stil. Also zu mir. Schau dir nur den Turm an!',
        win: 'Na gut, dein Europacup hatte … Atmosphäre. Ich habe jetzt Schulden. Schulden sind auch eine Form von Größe!' },
    norwegen: { resort: 'Gullfjell Lodge',
        hello: 'Brr. Hier redet keiner mit mir. Dann rede ich eben mit dir: Dein Schießstand ist schief.',
        win: 'Die Norweger haben mir zum Abschied Fisch geschenkt. War das nett oder böse gemeint? Ach, vergiss es. Amerika wartet!' },
    rockies: { resort: 'Goldrush Tower',
        hello: 'HOWDY! Hier versteht man endlich, was groß heißt. Mein Turm hat eine Rutsche. Aus der Suite. In die Suite.',
        win: 'Der Weltcup ist bei dir geblieben, und meine Bank hat angerufen. Dreimal. Sag, wie machst du das eigentlich?' },
    kanada: { resort: 'Golden Moose Lodge',
        hello: 'Generalprobe, soso. Ich habe dem Verband eine Mappe über dich geschickt. Mit Bildern. Die meisten sind sogar echt.',
        win: 'Die Prüfer haben meine Mappe als Untersetzer benutzt. Ich gebe es ungern zu: Dein Laden läuft. Ein Mal noch. Anden!' },
    anden: { resort: 'Cumbre de Oro',
        hello: 'Dünne Luft hier oben. Das ist meine letzte Kreditlinie, mein letzter Turm. Einer von uns fährt danach heim.',
        win: 'Ich habe den Turm verkauft. An ein Lama-Museum. Fahr nach Hokkaidō. Ich … schaue vielleicht mal vorbei.' },
    japan: { resort: 'Kinzan Tower',
        hello: 'Du hast gedacht, ich komme nicht? Falk Protzmann kommt immer! Einer von uns eröffnet die Winterspiele. Der andere trägt die Koffer.',
        win: '' }
};
// Was er drüben nacheinander baut (Aussehen und Trassen: `RivalResort3D.js`). `what` = steht im Feld der Insel, `say` = sein Funkspruch
export const RIVAL_SITE = [
    { id: 'lift', what: 'Sesselbahn „Goldesel“', say: 'Bitte einmal nach drüben schauen: Meine erste Bahn läuft! Beheizte Sessel. Goldene, versteht sich.' },
    { id: 'piste', what: 'Piste „Sonnenkönig“' },
    { id: 'haus', what: 'Goldene Chalets', say: 'Meine Chalets sind fertig. Aus jedem Fenster sieht man deinen Berg. Als Warnung.' },
    { id: 'piste', what: 'Piste „Ego-Trip“' },
    { id: 'lift', what: 'Kabinenbahn „Protz-Express“', say: 'Kabinenbahn! Ledersitze! Champagnerhalter! Was hat deine? Eine Tür?' },
    { id: 'hotel', what: 'Grandhotel „Zum Goldenen Falk“', say: 'Mein Grandhotel ist eröffnet. Die Betten sind so weich, dass wir schon zwei Gäste nicht mehr finden.' },
    { id: 'piste', what: 'Piste „Goldgrube“' },
    { id: 'licht', what: 'Flutlicht und goldene Raupe', say: 'Ab heute wird bei mir auch nachts gefahren. Schlaf gut.' },
    { id: 'lift', what: 'Sesselbahn „Gipfel der Bescheidenheit“', say: 'Dritte Bahn! Ich habe sie „Gipfel der Bescheidenheit“ genannt. Weil ich so bescheiden bin.' },
    { id: 'piste', what: 'Piste „Tausend Taler“' }
];
// Schluss der Kampagne: je nachdem, wie du ihn unterwegs behandelt hast (`ehre`)
export const RIVAL_END = {
    fair: 'Weißt du, du hättest mich zehnmal plattmachen können. Hast du nicht. Dein Großonkel und ich haben früher zusammen Lifte geschmiert, wusstest du das? Er wäre stolz. Ich trage dir die Koffer. Ein Mal.',
    hart: 'Du hast gewonnen. Mit meinen eigenen Tricks! Ich weiß nicht, ob ich heulen oder dich einstellen soll. Pass auf, dass du nicht eines Tages goldene Türme baust.'
};

// Sprüche rund ums Duell
export const TAUNT = {
    start: ['Ich fahre das mit einer Hand am Telefon.', 'Meine Ski kosten mehr als deine Bahn.', 'Winken nicht vergessen, wenn ich vorbeifahre!', 'Ich habe die Siegerehrung schon gebucht.'],
    pass: ['Aus dem Weg, hier kommt Gold!', 'Tschüssikowski!', 'War das schon alles?'],
    passed: ['He! Das war MEINE Linie!', 'Das zählt nicht!', 'Warte nur!'],
    won: ['Und das war mit der Jacke von gestern.', 'Nimm es nicht schwer. Nimm lieber einen Skikurs.', 'Meine Leute schicken dir die Rechnung.'],
    lost: ['Meine Bindung! Es war die Bindung!', 'Der Schnee war auf deiner Seite!', 'Ich habe dich gewinnen lassen. Aus Mitleid.', 'Das bleibt unter uns. Ist das klar?'],
    chicken: ['Bock-bock-bock! Hört ihr das Huhn am Berg?', 'Dachte ich mir. Großer Hang, kleiner Mut.']
};
