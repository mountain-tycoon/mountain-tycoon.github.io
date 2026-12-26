// Der Rivale als Gegenspieler – reine Regeln ohne Grafik, damit `tools/rivaltest.mjs` sie im Schnelldurchlauf prüfen kann.
// Ablauf: sobald dein Betrieb läuft, meldet er sich per Funk, fordert dich zum ersten Duell und macht danach alle paar
// Minuten einen Zug. Auf jeden Zug antwortest du mit einer von zwei oder drei Möglichkeiten (Frist `ASK_SECS`, sonst gilt
// die letzte – die bequemste und meist schlechteste). `pow` ist die Zugkraft seines Resorts (0…100); aus ihr und deinem
// Angebot ergibt sich dein Anteil an den Gästen im Tal (`share`), und der hebt oder senkt deinen Zustrom (`guestF`).
import { RIVAL_STORY, RIVAL_SITE, RIVAL_END, TAUNT } from '../constants/rival.js';
import { createValley } from './valley.js';

// Banner hinter seinem Werbeflugzeug, wenn er gerade nichts Besonderes vorhat (wechselt mit jedem Neubau)
const PLANE = ['GIPFELGOLD – DRÜBEN IST MEHR LOS', 'PROTZMANN: WARUM NOCH HIER?', 'GIPFELGOLD – JETZT NOCH GOLDENER', 'BEI MIR IST DER SITZ BEHEIZT', 'GRÜSSE VON GEGENÜBER! – F. P.'];

export const ASK_SECS = 75;
const FIRST_ASK = 55, GAP = [105, 165], DUEL_COOL = 120, GONE_AT = 8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eur = (n) => Math.round(n).toLocaleString('de-DE') + ' €';

/**
 * @param o.env  Zugriff auf das Gebiet: money(), pay(±n), attract(), reput(), addReput(d), addMood(d), addGroom(d),
 *               breakLift() → Name | '', running(), canDuel(), laune(), say(ton, text, miene), changed(), news(ton, text, ort),
 *               hub(n) → gibt es Platz für seinen Standort n?, openHub(n) (er eröffnet ihn),
 *               peak() → null | { name, price, can, free } – der umkämpfte Gipfel am Talende; peakTo(1 | 0 | −1, Erlös) (er wechselt den Besitzer)
 *               townLand(i) → null (vergeben) | { price, can } – Grund des Ortes i; buyTown(i) (du kaufst ihn), hisTown(i) (er bekommt ihn)
 */
export function createRival({ levelId = '', idx = 0, last = false, rec = null, env, rnd = Math.random }) {
    const story = RIVAL_STORY[levelId];
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const E = (k) => Math.round(k * (1 + idx * 0.3) / 500) * 500;                   // Beträge wachsen mit dem Gebiet
    const R = rec && typeof rec === 'object' ? rec : {};
    // über alle Gebiete: gewonnene und verlorene Duelle, Fairness, Zahl der Antworten
    const all = { w: R.w | 0, l: R.l | 0, ehre: R.ehre | 0, n: R.n | 0 };
    const s = { met: 0, pow: 22 + idx * 3, w: 0, l: 0, streak: 0, wait: 18, cool: 0, gone: 0, hot: 0, day: null, log: [], eff: [], used: [], moves: 0, bau: 0, prog: 0, tell: -1,
        hub: 1, hold: 0, /* Streitberg: Besitzer (1 du, −1 er) und Zahl der Besitzerwechsel */ land9: [], pk: 0, pkN: 0, end: RIVAL_SITE.length, geo: null };              // Standorte, Baupause, Orte, deren Grund er gekauft hat (stellt die Szene), Ausbaugrenze, Lage (stellt die Szene)
    let ask = null, share = 0.5, said = '', out = null, outN = 0;
    const target = () => Math.min(86, 34 + idx * 4 + Math.min(20, s.bau * 1.1) - tal.balance() * 9);      // je mehr er drüben gebaut hat, desto stärker zieht er
    const tal = createValley({ E, env: { ...env, changed: () => env.changed() }, onAll: (side) => {
        if (side > 0) { effect('Das ganze Tal steht hinter dir', 6, { g: 1.15 }); env.addReput(0.1); hit(-12); say('warn', 'ALLE Orte? Alle?! Sogar der mit meinem Brunnen? Ich verlange eine Nachzählung!', 'angry'); }
        else { effect('Protzmann hat das ganze Tal', 6, { g: 0.88 }); say('warn', 'Schau dich um: Gold, Gold, Gold. Jeder Ort im Tal gehört zu mir. Nur dein Hang stört noch das Bild.'); }
    } });
    const hit = (d) => { s.pow = clamp(s.pow + d, 0, 100); };
    const note = (t) => { s.log.unshift(t); s.log.length = Math.min(4, s.log.length); };
    /** Wirkung auf Zeit: `g` Zustrom, `p` Einnahmen je Skipass, `w` Verschleiß der Pisten – jeweils als Faktor, Dauer in Tagen. */
    const effect = (txt, days, f) => { s.eff = s.eff.filter(e => e.txt !== txt); s.eff.push({ txt, left: days, g: 1, p: 1, w: 1, ...f }); };
    const mul = (k) => s.eff.reduce((m, e) => m * (e[k] ?? 1), 1);
    const say = (tone, text, face = 'smug') => { said = text; env.say(tone, text, face); };
    const fair = (d) => { all.ehre += d; };

    /** Sein eigenes Gebiet wächst mit den Spieltagen; ist er schwach, ruht der Bau und die Hälfte seiner Bahnen steht. */
    const WEAK = 16, more = () => !s.gone && s.bau < Math.min(s.end, RIVAL_SITE.length);
    const grab = (h) => { s.hub = h + 1; env.openHub(h); env.changed(); };
    const build = (dd) => {
        s.hold = Math.max(0, s.hold - dd);
        if (!s.met || s.gone || s.bau >= Math.min(s.end, RIVAL_SITE.length) || s.pow < WEAK || s.hold > 0) return;
        const h = RIVAL_SITE[s.bau].hub;
        if (h >= s.hub) { if (!env.hub(h)) { s.end = s.bau; return; } grab(h); }      // der nächste Standort auf seinem Berg
        s.prog += dd * (0.38 + s.pow / 140) * (s.bau ? 1 : 2);
        if (s.prog < 1) return;
        s.prog = 0; if (RIVAL_SITE[s.bau].say) s.tell = s.bau;
        s.bau++; env.changed();
    };

    // ===== SEINE ZÜGE =====
    // Jede Antwort: label, sub (was sie kostet oder riskiert), cost, run() → Folge als Satz. Die LETZTE gilt, wenn die Frist abläuft.
    const MOVES = {
        dump: { title: 'Skipässe zum halben Preis', plane: 'GIPFELGOLD – HALBER PREIS!',
            text: 'Halber Preis bei Gipfelgold! Und ein Flugzeug, das es allen sagt. Schau mal hoch, dein Himmel gehört jetzt auch mir.',
            opts: () => [
                { label: 'Mitziehen', sub: '4 Tage lang 25 % weniger je Skipass', run: () => { effect('Deine Kampfpreise', 4, { p: 0.75, g: 1.12 }); hit(-4); return 'Du hältst dagegen. Der Hang bleibt voll, die Kasse klingelt leiser.'; } },
                { label: 'Gratis-Glühwein für alle', cost: E(9000), run: () => { env.addMood(6); env.addReput(0.05); hit(-3); fair(1); return 'Der Parkplatz bei Protzmann leert sich. Glühwein schlägt Rabatt.'; } },
                { label: 'Aussitzen', sub: 'ein paar Tage weniger Gäste', run: () => { effect('Protzmanns Rabattschlacht', 4, { g: 0.8 }); hit(3); return 'Ein Teil deiner Gäste fährt zum Schnäppchen gegenüber.'; } }] },
        poach: { title: 'Er will deinen Pistenchef',
            text: 'Dein Pistenchef hat bei mir Kaffee getrunken. Goldrand, Kekse, doppeltes Gehalt. Er überlegt noch.',
            opts: () => [
                { label: 'Gehalt erhöhen', cost: E(12000), run: () => { fair(1); hit(-3); return 'Dein Pistenchef bleibt. Die Kekse hat er trotzdem mitgenommen.'; } },
                { label: 'Seinen Koch abwerben', cost: E(8000), sub: 'klappt etwa jedes zweite Mal', run: () => { fair(-1); if (rnd() < 0.55) { hit(-11); env.addMood(4); return 'Der Koch kocht jetzt bei dir. Drüben gibt es Tiefkühlpizza.'; }
                    effect('Pisten ohne Chef', 3, { w: 1.8 }); return 'Der Koch hat abgelehnt, und dein Pistenchef hat für drei Tage gekündigt.'; } },
                { label: 'Ziehen lassen', sub: 'die Pisten leiden', run: () => { effect('Pisten ohne Chef', 5, { w: 2 }); hit(4); return 'Fünf Tage ohne Pistenchef. Fahr am besten selbst Raupe.'; } }] },
        rumor: { title: 'Ein Gerücht in der Zeitung',
            text: 'Hast du die Zeitung gesehen? „Quietscht der Lift, wackelt der Hang?“ Ich frage ja nur. Ich frage ja immer nur.',
            opts: () => { const good = env.laune() >= 65; return [
                { label: 'Presse auf den Berg einladen', cost: E(6000), sub: good ? 'deine Gäste sind zufrieden, das hilft' : 'riskant: die Laune ist gerade mäßig', run: () => { fair(1); if (good) { env.addReput(0.12); hit(-7); return 'Die Zeitung schwärmt. Überschrift: „Hier quietscht nur der Neid.“'; }
                    env.addReput(-0.06); return 'Die Presse hat die Schlangen fotografiert. Das ging nach hinten los.'; } },
                { label: 'Zurücksticheln', sub: 'trifft ihn, kostet aber Ruf', run: () => { fair(-1); hit(-7); env.addReput(-0.04); return 'Deine Schlagzeile: „Protzmanns Gold ist nur Lack.“ Er tobt.'; } },
                { label: 'Ignorieren', sub: 'das Gerücht bleibt hängen', run: () => { env.addReput(-0.12); hit(3); return 'Das Gerücht macht die Runde. Dein Ruf leidet.'; } }]; } },
        wrench: { title: 'Goldener Schraubenschlüssel',
            text: 'Meine Leute an deiner Talstation? Unsinn. Und wenn, dann suchen sie nur einen Schraubenschlüssel. Einen goldenen.',
            opts: () => [
                { label: 'Wachdienst holen', cost: E(7000), run: () => { hit(-3); return 'Der Wachdienst hat zwei Männer in goldenen Overalls zur Straße begleitet.'; } },
                { label: 'Selbst auf die Lauer legen', sub: 'halbe-halbe: erwischen oder Panne', run: () => { if (rnd() < 0.5) { hit(-14); env.addReput(0.08); return 'Erwischt! Ein goldener Overall im Scheinwerferlicht. Das Foto hängt jetzt im ganzen Tal.'; }
                    const n = env.breakLift(); return n ? `Du bist eingeschlafen. Die ${n} steht.` : 'Du bist eingeschlafen. Zum Glück hat er die falsche Schraube erwischt.'; } },
                { label: 'Wird schon nichts sein', sub: 'eine Bahn wird stehen', run: () => { const n = env.breakLift(); hit(2); return n ? `Die ${n} steht. An der Schraube klebt Goldlack.` : 'Er hat die falsche Schraube erwischt. Glück gehabt.'; } }] },
        buyout: { title: 'Er will deinen Berg kaufen',
            text: 'Machen wir es kurz: Ich kaufe deinen Berg. Du kriegst einen Koffer Geld und darfst bei mir Schlepplift fahren. Na?',
            opts: () => [
                { label: 'Ihm 1 € für seinen Turm bieten', sub: 'er fordert dich zum Duell, doppelter Einsatz', run: () => { hit(-4); s.hot = 2; s.wait = Math.min(s.wait, 30); return 'Er wird knallrot und sucht seine Skischuhe.'; } },
                { label: 'Sein Geld nehmen, Berg behalten', sub: `+${eur(E(35000))}, dafür wirbt er bei dir`, run: () => { env.pay(E(35000)); hit(12); env.addReput(-0.06); fair(-1); return `${eur(E(35000))} für ein bisschen Goldwerbung an deinem Hang. Dein Großonkel hätte die Augen verdreht.`; } },
                { label: 'Auflegen', run: () => { hit(1); fair(1); return 'Du hast einfach aufgelegt. Das hat noch nie jemand gemacht.'; } }] },
        star: { title: 'Ein Filmstar sucht einen Skihang',
            text: 'Ein Filmstar will diese Woche Ski fahren. Ich habe schon den goldenen Teppich ausgerollt. Was hast du? Eine Fußmatte?',
            opts: () => [
                { label: 'Großer Empfang mit Blaskapelle', cost: E(16000), run: () => { effect('Der Filmstar fährt bei dir', 5, { g: 1.22 }); env.addReput(0.1); hit(-8); return 'Der Star fährt bei dir und schickt Fotos in alle Welt. Drüben rollen sie den Teppich wieder ein.'; } },
                { label: 'Ehrliche Einladung auf die Hütte', sub: 'kostet nichts, klappt oft bei gutem Ruf', run: () => { fair(1); if (rnd() < 0.3 + env.reput() * 0.5) { effect('Der Filmstar fährt bei dir', 4, { g: 1.16 }); hit(-9); return 'Keine Kameras, eine Suppe, Ruhe. Genau das hat der Star gesucht.'; } hit(4); return 'Der Star hat gelächelt und ist zum goldenen Teppich gefahren.'; } },
                { label: 'Kein Interesse', run: () => { hit(7); return 'Der Star winkt vom goldenen Balkon herüber.'; } }] },
        snow: { title: 'Goldene Raupen auf deinem Hang',
            text: 'Schneemangel bei mir, Schnee bei dir. Meine Raupen haben sich heute Nacht ein bisschen verfahren. Mit vollem Schild.',
            opts: () => [
                { label: 'Schnee zurückholen', cost: E(5000), run: () => { env.addGroom(-0.08); hit(-6); return 'Deine Leute haben den Schnee zurückgeholt. Und seinen Gartenzwerg.'; } },
                { label: 'Rechnung schicken', sub: 'mal zahlt er, mal nicht', run: () => { fair(1); env.addGroom(-0.22); if (rnd() < 0.5) { const n = E(14000); env.pay(n); return `Er hat bezahlt: ${eur(n)}, in kleinen Münzen.`; } return 'Die Rechnung kam als Papierflieger zurück.'; } },
                { label: 'Schwamm drüber', sub: 'deine Pisten sind dünner', run: () => { env.addGroom(-0.3); hit(3); return 'Drüben ist jetzt Pulverschnee. Deiner.'; } }] },
        staff: { ok: () => share > 0.5, title: 'Seine Leute wollen zu dir',
            text: 'Meine Mannschaft hat heute früh gekündigt. Alle elf. Sie stehen vor DEINER Tür, sagt man mir. Das ist Diebstahl!',
            opts: () => [
                { label: 'Alle einstellen', cost: E(10000), run: () => { hit(-13); env.addMood(5); return 'Elf neue Leute, elf goldene Overalls. Einer kann sogar Akkordeon.'; } },
                { label: 'Zwischen beiden vermitteln', run: () => { fair(2); hit(-3); env.addReput(0.06); return 'Protzmann zahlt jetzt Überstunden. Das ganze Tal redet gut über dich.'; } },
                { label: 'Raushalten', run: () => { hit(-2); return 'Sie sind an die See gezogen. Auch schön.'; } }] },
        truce: { ok: () => share > 0.56, title: 'Er bietet Waffenruhe',
            text: 'Hör zu. Ich sage das nur ein Mal, und ich sage es leise: Waffenruhe. Ein paar Tage. Meine Nerven!',
            opts: () => [
                { label: 'Einschlagen', sub: '5 Tage Ruhe, mehr Gäste für beide', run: () => { fair(2); effect('Waffenruhe', 5, { g: 1.12 }); s.wait = 210; return 'Handschlag auf der Talstraße. Er hat sogar die Handschuhe ausgezogen.'; } },
                { label: 'Nachsetzen', sub: 'ihn trifft es hart, fein ist es nicht', cost: E(12000), run: () => { fair(-2); hit(-18); return 'Großplakate vor seiner Einfahrt. Er hat die Vorhänge zugezogen.'; } },
                { label: 'Bedenkzeit', run: () => 'Er nimmt das Angebot beleidigt zurück.' }] }
    };
    /** Ein Ort, dessen Grund noch keinem gehört, am liebsten einer, der schon zu ihm neigt. */
    const plot = () => { if ((s.land9 || []).length >= 2) return null; let b = null; tal.towns.forEach((t, i) => { const q = !t.own && env.townLand(i); if (q && (!b || t.v < b.t.v)) b = { t, i, ...q }; }); return b; };
    // Züge um die Ortschaften: wirken auf einen bestimmten Ort
    Object.assign(MOVES, {
        dorf: { ok: () => !!tal.target(rnd), make: () => { const t = tal.target(rnd); return { title: `Ein goldener Brunnen für ${t.name}`, text: `${t.name} bekommt von mir einen Brunnen. Aus Gold. Wenn sie dafür nur noch MEINEN Skipass verkaufen. Ist doch fair.`,
            opts: [
                { label: 'Dorffest dagegenhalten', cost: E(9000), run: () => { fair(1); hit(-2); tal.push(t, 20); return `In ${t.name} spielt die Blaskapelle bis zwei Uhr früh. Vom Brunnen redet keiner mehr.`; } },
                t.bus ? { label: 'Den Skibus öfter fahren lassen', cost: E(6000), run: () => { tal.push(t, 14); return `Alle zehn Minuten ein Bus nach ${t.name}. Bequem schlägt Gold.`; } }
                    : { label: 'Skibus einrichten', cost: E(14000), sub: 'bindet den Ort auf Dauer', run: () => { t.bus = 1; tal.push(t, 16); return `Der Skibus hält jetzt mitten in ${t.name}. Direkt vor dem Brunnen.`; } },
                { label: 'Soll er doch', sub: `${t.name} rückt näher an ihn heran`, run: () => { tal.push(t, -30); hit(2); return `Der Brunnen steht. In ${t.name} werfen sie schon Münzen hinein.`; } }] }; } },
        wahl: { ok: () => !!tal.target(rnd), make: () => { const t = tal.target(rnd), c = clamp(0.5 + t.v / 160 + (env.reput() - 0.4) * 0.3, 0.15, 0.9); return { title: `Bürgerversammlung in ${t.name}`, text: `Heute Abend stimmt ${t.name} ab: dein Berg oder meiner. Ich habe Häppchen dabei. Mit Blattgold.`,
            opts: [
                { label: 'Hingehen und offen reden', sub: `deine Aussichten stehen ${c > 0.62 ? 'gut' : c > 0.42 ? 'halbe-halbe' : 'schlecht'}`, run: () => { fair(1); if (rnd() < c) { tal.push(t, 34); hit(-4); return `Die Mehrheit in ${t.name} ist für dich. Er hat die Häppchen wieder eingepackt.`; } tal.push(t, -18); return `Knapp verloren. In ${t.name} hängt jetzt sein Plakat.`; } },
                { label: 'Freibier für alle', cost: E(7000), sub: 'hebt die Aussichten deutlich', run: () => { fair(-1); if (rnd() < c + 0.28) { tal.push(t, 30); return `${t.name} hat für dich gestimmt. Soweit man das noch erkennen konnte.`; } tal.push(t, -14); return `Sie haben dein Bier getrunken und ihn gewählt. So ist ${t.name}.`; } },
                { label: 'Nicht hingehen', run: () => { tal.push(t, -28); return `Er war der einzige Redner in ${t.name}. Es gab stehenden Applaus fürs Essen.`; } }] }; } },
        // Der Grund der Orte im Tal ist neutral und zu haben – für dich wie für ihn; mehr als zwei kauft er nicht
        grund: { ok: () => !!plot(), make: () => { const q = plot(); if (!q) return null; const { t, i, price, can } = q; return { title: `Er will den Grund von ${t.name} kaufen`, text: `${t.name} ist zu verkaufen. Wiesen, Marktplatz, alles. Ich habe den Füller schon in der Hand. Er ist aus Gold.`,
            opts: [
                { label: 'Selbst kaufen', cost: price, no: !can, sub: can ? 'bindet den Ort, bringt Pacht, und du darfst dort bauen' : 'der Grund grenzt noch nicht an deinen', run: () => { env.buyTown(i); hit(-5); return `Du warst schneller am Notartisch. ${t.name} steht jetzt auf deinem Grund.`; } },
                { label: 'Den Gemeinderat umstimmen', cost: E(8000), sub: 'klappt meistens, dann bleibt der Ort neutral', run: () => { if (rnd() < 0.7) { fair(1); tal.push(t, 8); return `Der Gemeinderat von ${t.name} verkauft nicht. An niemanden. Vorerst.`; } env.hisTown(i); tal.push(t, -16); return `Der Gemeinderat hat dein Gebäck gegessen und seinen Füller genommen.`; } },
                { label: 'Ziehen lassen', sub: `${t.name} gehört dann ihm`, run: () => { env.hisTown(i); tal.push(t, -22); hit(3); return `${t.name} steht jetzt auf Protzmanns Grund. Das Ortsschild wird vergoldet.`; } }] }; } }
    });
    // Der Streitberg: der höchste Gipfel zwischen beiden Gebieten. Wer ihn hat, zieht Gäste an; beide können ihn sich wieder abkaufen.
    const peak = () => (env.peak ? env.peak() : null), pkStep = (to) => { s.pk = to; s.pkN++; };
    Object.assign(MOVES, {
        gipfel: { ok: () => !s.pk && !!peak(), make: () => { const q = peak(); if (!q) return null; return { title: `Er greift nach dem ${q.name}`, text: `Der ${q.name}. Der höchste Gipfel weit und breit, und er gehört niemandem. Noch. Ich habe schon eine Fahne nähen lassen. Rate, welche Farbe.`,
            opts: [
                { label: 'Selbst kaufen', cost: q.price, no: !q.can, sub: q.can ? 'bringt mehr Gäste, solange er dir gehört' : 'der Grund grenzt noch nicht an deinen', run: () => { env.peakTo(1); return `Deine Fahne weht auf dem ${q.name}. Er steht unten und schaut nach oben. Lange.`; } },
                { label: 'Den Bergsteigerverein einschalten', cost: E(9000), sub: 'klappt meistens, dann bleibt der Gipfel frei', run: () => { if (rnd() < 0.7) { fair(1); hit(-3); return `Der Verein hat das Gipfelbuch von 1911 vorgelegt. Der ${q.name} bleibt frei. Vorerst.`; } env.peakTo(-1); return 'Der Verein hat jetzt eine goldene Vereinshütte und keine Einwände mehr.'; } },
                { label: 'Ihm den Gipfel lassen', sub: 'zieht Gäste zu ihm', run: () => { env.peakTo(-1); hit(4); return `Auf dem ${q.name} glänzt jetzt Gold. Man sieht es im ganzen Tal.`; } }] }; } },
        gipfelAb: { ok: () => s.pk === 1 && !!peak(), make: () => { const q = peak(); if (!q) return null; const bid = Math.round(q.price * 1.15 / 10000) * 10000, no = !q.free; return { title: `Er will dir den ${q.name} abkaufen`, text: `Ich sehe jeden Morgen DEINE Fahne aus MEINEM Schlafzimmer. ${eur(bid)}, und ich hänge eine schönere hin.`,
            opts: [
                { label: 'Verkaufen', sub: no ? 'geht nicht: dort oben stehen deine Bauten' : `+${eur(bid)}, zurückkaufen kannst du ihn jederzeit`, no, run: () => { env.peakTo(-1, bid); hit(5); return `Der ${q.name} gehört jetzt ihm. Dein Konto freut sich, dein Pistenchef nicht.`; } },
                { label: 'Das Doppelte verlangen', sub: no ? 'geht nicht: dort oben stehen deine Bauten' : 'mal zahlt er, mal platzt er', no, run: () => { if (rnd() < 0.4) { env.peakTo(-1, bid * 2); hit(-4); return `Er hat gezahlt. ${eur(bid * 2)}, und er zählt die Scheine noch einmal nach.`; } hit(-3); return 'Er ist rot angelaufen und ohne Gipfel gegangen. Die Fahne bleibt blau.'; } },
                { label: 'Ablehnen', run: () => { fair(1); return 'Der Gipfel bleibt deiner. Er hat sich neue Vorhänge bestellt.'; } }] }; } }
    });
    const nextMove = (force) => {
        // der freie Gipfel lässt ihm keine Ruhe
        if (!force && !s.pk && s.moves >= 2 && MOVES.gipfel.ok() && !s.used.slice(-4).includes('gipfel') && rnd() < 0.45) force = 'gipfel';
        const keys = Object.keys(MOVES).filter(k => (!MOVES[k].ok || MOVES[k].ok()) && !s.used.slice(-5).includes(k));
        // mindestens jeder dritte Zug dreht sich um einen Ort
        const near = ['dorf', 'wahl'].filter(q => MOVES[q].ok() && !s.used.slice(-2).includes(q)), k = force || (near.length && rnd() < 0.45 ? pick(near) : pick(keys.length ? keys : ['dump', 'rumor', 'star']));
        const m = MOVES[k].make ? MOVES[k].make() : { ...MOVES[k], opts: MOVES[k].opts() };
        if (!m) return;
        s.used.push(k); if (s.used.length > 8) s.used.shift();
        ask = { id: k, kind: 'move', title: m.title, text: m.text, plane: m.plane || '', opts: m.opts, left: ASK_SECS, secs: ASK_SECS };
        s.moves++; said = m.text; env.changed();              // die Karte im HUD spricht für ihn – kein zusätzlicher Funkspruch
    };
    const askDuel = () => {
        const stake = E(12000) * (s.hot || 1);
        const text = s.hot ? 'EIN Euro?! Raus auf die Piste! Doppelter Einsatz! Jetzt!' : s.w + s.l === 0 ? 'Weißt du was? Klären wir das wie richtige Bergleute. Du und ich, deine längste Piste. Wer zuerst unten ist, kassiert.'
            : s.streak > 0 ? 'Revanche! Diesmal mit frischem Wachs. Und ohne Mitleid.' : 'Lust auf noch eine Abreibung? Ich habe gerade zehn Minuten.';
        ask = { id: 'duel', kind: 'duel', title: s.hot ? 'Duell mit doppeltem Einsatz' : 'Duell auf deiner Piste', text, stake, left: ASK_SECS, secs: ASK_SECS,
            opts: [
                { label: 'Annehmen und fahren', sub: `Einsatz ${eur(stake)}, ihr startet sofort`, duel: true, run: () => '' },
                { label: 'Kneifen', sub: 'er wird es herumerzählen', run: () => { hit(5); env.addReput(-0.04); say('tip', pick(TAUNT.chicken)); return 'Du hast gekniffen. Das halbe Tal gackert.'; } }] };
        s.hot = 0; said = text; env.changed();
    };
    const answer = (i, late = false) => {
        if (!ask) return null;
        const a = ask, o = a.opts[i];
        if (!o) return null;
        if (o.no) return { ok: false, why: 'Das geht gerade nicht' };
        if (o.cost && env.money() < o.cost) return { ok: false, why: 'Dafür reicht das Geld nicht' };
        ask = null; s.wait = GAP[0] + rnd() * (GAP[1] - GAP[0]);
        if (o.cost) env.pay(-o.cost);
        all.n++;
        if (o.duel) { env.changed(); return { ok: true, duel: { stake: a.stake } }; }
        const res = o.run();
        if (res) { note(res); out = { n: ++outN, title: a.title, pick: o.label, text: res, late }; }
        env.changed();
        return { ok: true, text: res, late };
    };
    const leave = (text) => {
        s.gone = 1; ask = null; s.eff = s.eff.filter(e => e.g >= 1 && e.p >= 1 && e.w <= 1); hit(-100);
        note('Protzmann hat sein Resort geschlossen.'); say('good', text, 'angry'); env.changed();
    };
    return {
        get state() { return s; }, get rec() { return all; }, get ask() { return ask; },
        /** Zustrom, Skipass-Erlös und Verschleiß als Faktoren für die Wirtschaft. */
        guestF: () => (s.met ? clamp(clamp(0.82 + 0.36 * share, 0.85, 1.16) * mul('g') * (1 + 0.16 * tal.balance()) * (1 + 0.07 * s.pk), 0.65, 1.45) : 1), passF: () => mul('p') * tal.passF(), wearF: () => mul('w'),
        /** Je Sekunde. `quiet` = gerade nicht stören (Ereignis, Kamerafahrt, Selbstfahren, Laden): Fristen und Züge ruhen. */
        tick(dt, { day = 0, quiet = false } = {}) {
            if (s.day == null) s.day = day;
            const dd = Math.max(0, day - s.day); s.day = day;
            if (dd) { for (const e of s.eff) e.left -= dd; s.eff = s.eff.filter(e => e.left > 0); if (!s.gone) hit((target() - s.pow) * 0.045 * dd); build(Math.min(dd, 3)); if (s.met) tal.days(Math.min(dd, 5), { attract: env.attract(), reput: env.reput(), pow: s.pow, gone: s.gone }, day); }
            const mine = 14 + env.attract() * 0.8 + env.reput() * 24, his = s.gone ? 4 : 12 + s.pow * 0.9;
            share += (mine / (mine + his) - share) * Math.min(1, dt * 0.2);
            s.cool = Math.max(0, s.cool - dt);
            if (!story || quiet || !env.running()) return;
            if (ask) { ask.left -= dt; if (ask.left <= 0) answer(ask.opts.length - 1, true); return; }
            if (s.gone) return;
            if (!last && s.pow <= GONE_AT && s.moves > 8) { leave('Zu! Alles zu! Das Licht im Turm ist aus, die goldenen Overalls sind verkauft. Bist du jetzt zufrieden?'); return; }
            s.wait -= dt;
            if (s.tell >= 0 && s.wait > 12) { say('warn', RIVAL_SITE[s.tell].say); s.tell = -1; env.changed(); }
            if (s.wait > 0) return;
            if (!s.met) { s.met = 1; s.wait = FIRST_ASK; say('warn', story.hello); env.changed(); return; }
            if ((s.hot || s.moves === 0 && s.w + s.l === 0 || s.moves % 3 === 0 && s.used[s.used.length - 1] !== 'duel') && env.canDuel() && s.cool <= 0) { s.used.push('duel'); askDuel(); if (!s.moves) s.moves = 1; } else nextMove();
        },
        answer: (i) => answer(i),
        /** Der Spieler fordert ihn selbst heraus. */
        challenge(again = false) { if (!s.met || s.gone || ask || (s.cool > 0 && !(again && s.streak < 0)) || !env.canDuel()) return null; return { stake: E(6000) }; },
        /** Duell kam nicht zustande (kein Platz am Start): nichts passiert. */
        duelOff() { s.wait = Math.max(s.wait, 40); },
        /** Wie gut er fährt: 1 = etwa so schnell wie eine saubere Fahrt; wird mit den Gebieten und deinen Siegen besser. */
        skill: () => clamp(0.86 + idx * 0.018 + Math.max(-2, Math.min(5, s.streak)) * 0.022, 0.8, 1.12),
        duelDone({ won, stake = 0, gap = 0 }) {
            s.cool = DUEL_COOL; s.streak = won ? Math.max(1, s.streak + 1) : Math.min(-1, s.streak - 1);
            const g = Math.abs(gap).toFixed(1).replace('.', ',');
            if (won) { s.w++; all.w++; env.pay(stake); hit(-10); env.addReput(0.06); for (const t of tal.towns) if (t.side !== 1) tal.push(t, 9); note(`Duell gewonnen, ${g} s Vorsprung.`); }
            else { s.l++; all.l++; env.pay(-Math.min(stake, Math.max(0, env.money()))); hit(5); for (const t of tal.towns) if (t.side !== -1) tal.push(t, -5); note(`Duell verloren, ${g} s zurück.`); }
            all.n++; s.wait = Math.max(s.wait, 60); env.changed();
            return pick(won ? TAUNT.lost : TAUNT.won);
        },
        /** Der Streitberg hat den Besitzer gewechselt (Kauf im Land-Menü oder über einen seiner Züge). */
        peakIs(to, name = '') {
            if (s.pk === to) return; const was = s.pk; pkStep(to);
            if (to > 0) { env.addReput(was ? 0.05 : 0.1); hit(-6); note(`Der ${name} gehört dir.`); if (s.met && !s.gone) say('warn', was < 0 ? 'Du hast mir meinen Gipfel abgekauft?! Die Fahne war maßgeschneidert!' : 'Du warst zuerst oben. Na schön. Ich habe ein sehr gutes Fernglas und sehr viel Geduld.', 'angry'); }
            else if (to < 0) note(`Der ${name} gehört Protzmann.`);
            env.changed();
        },
        /** Gebiet geschafft: er gibt hier auf. */
        levelWon() { if (!story || !s.met || s.gone) return false; leave(last ? (all.ehre >= 0 ? RIVAL_END.fair : RIVAL_END.hart) : story.win); return true; },
        view: () => (story && s.met ? {
            resort: story.resort, share: Math.round(share * 100), pow: Math.round(s.pow), gone: !!s.gone, w: s.w, l: s.l, tw: all.w, tl: all.l, said,
            cool: Math.ceil(s.cool), can: !ask && s.cool <= 0 && env.canDuel(), stake: E(6000), log: s.log.slice(0, 3),
            peak: ((q) => (q ? { name: q.name, own: s.pk, price: q.price, can: q.can } : null))(peak()),
            tal: tal.view(), flow: Math.round(tal.flow() * 100), talCost: tal.costs(), hub: s.hub,
            site: { n: s.bau, all: Math.min(s.end, RIVAL_SITE.length), wait: s.hold > 0, done: RIVAL_SITE.slice(0, s.bau).map(e => e.what), next: !more() ? '' : RIVAL_SITE[s.bau].what, prog: Math.round(s.prog * 20) * 5, weak: s.pow < WEAK },
            out, eff: s.eff.map(e => ({ txt: e.txt, left: Math.max(1, Math.ceil(e.left)), good: e.g > 1 })),
            ask: ask ? { id: ask.id, kind: ask.kind, title: ask.title, text: ask.text, left: Math.ceil(ask.left), secs: ask.secs,
                opts: ask.opts.map(o => ({ label: o.label, sub: o.sub || '', cost: o.cost || 0, no: !!o.no || !!o.cost && env.money() < o.cost })) } : null
        } : null),
        /** Größe seines Turms gegenüber: 0 = dunkel und verlassen, 1…4. */
        stage: () => (s.gone ? 0 : s.pow < 25 ? 1 : s.pow < 45 ? 2 : s.pow < 65 ? 3 : 4),
        /** Zustand seines Gebiets für die Szene: fertige Teile, Baufortschritt des nächsten, Betrieb 0 (zu) … 1. */
        site: () => ({ n: s.bau, hub: s.hub, prog: s.pow < WEAK || s.gone ? 0 : s.prog, busy: s.gone ? 0 : clamp(0.25 + s.pow / 75, 0.25, 1), weak: s.pow < WEAK, gone: !!s.gone }),
        tal, townAct: (i, k) => (s.met ? tal.act(i, k) : { ok: false }),
        plane: () => (ask && ask.plane) || (s.eff.some(e => e.txt === 'Protzmanns Rabattschlacht') ? MOVES.dump.plane : s.met && !s.gone && s.pow >= 25 && s.bau >= 3 ? PLANE[s.bau % PLANE.length] : ''),        // sonst sein eigenes Banner, solange es ihm gut geht
        save: () => ({ ...s, day: null, tal: tal.towns.length ? tal.save() : s.tal || [], rec: { ...all } }),
        load(d) {
            if (!d || typeof d !== 'object' || !story) return;                                        // Gebiet ohne ihn (das erste Level)
            for (const k of ['met', 'pow', 'w', 'l', 'streak', 'wait', 'gone', 'hot', 'moves', 'bau', 'prog', 'tell', 'hub', 'hold', 'pk', 'pkN']) if (Number.isFinite(d[k])) s[k] = d[k];
            if (s.met && !Number.isFinite(d.bau)) s.bau = Math.min(5, 1 + s.moves);                    // Stand aus der Zeit vor seinem Gebiet
            s.bau = clamp(s.bau | 0, 0, RIVAL_SITE.length); if (!RIVAL_SITE[s.tell]?.say) s.tell = -1;
            s.hub = clamp(s.hub | 0, 1, 3); s.pk = clamp(s.pk | 0, -1, 1); if (d.geo && typeof d.geo === 'object') s.geo = d.geo; if (Array.isArray(d.land9)) s.land9 = d.land9.filter(Number.isInteger).slice(0, 5); s.tal = Array.isArray(d.tal) ? d.tal : [];
            if (Array.isArray(d.log)) s.log = d.log.filter(x => typeof x === 'string').slice(0, 4);
            if (Array.isArray(d.used)) s.used = d.used.slice(-8);
            if (Array.isArray(d.eff)) s.eff = d.eff.filter(e => e && typeof e.txt === 'string' && e.left > 0);
            if (d.rec && (d.rec.n | 0) > all.n) for (const k of ['w', 'l', 'ehre', 'n']) all[k] = d.rec[k] | 0;       // der Stand mit mehr Antworten ist der jüngere
            s.wait = Math.max(25, s.wait);
        }
    };
}
