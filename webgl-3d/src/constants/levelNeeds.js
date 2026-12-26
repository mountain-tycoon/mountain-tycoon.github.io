// Was die Ziele eines Levels zum Bauen voraussetzen – EINE Tabelle für das Spiel (Baumenü hebt diese Einträge hervor)
// und für das Prüfskript tools/levelcheck.mjs (jedes Ziel muss mit dem Freigeschalteten erreichbar sein).
// Neuer Zieltyp in campaign.js → hier eintragen, sonst meldet das Prüfskript „unbekannter Zieltyp“.
import { UNLOCK, CATEGORIES, LIFT_SEATS } from './buildMenu.js';
import { COMP_DISC, COMP_TIERS, compCapFor, compDiscFor } from './competitions.js';

const ITEMS = CATEGORIES.flatMap(c => c.items);
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.key, i]));
const LIFTS = ITEMS.filter(i => i.tool === 'lift').map(i => i.key);
const PISTES = ['piste_n', 'piste', 'piste_w', 'piste_xw'];
const GASTRO = ['imbiss', 'huette', 'restaurant', 'bergrest', 'panorama', 'sterne'];
const BEDS = ['hotel_pension', 'hotel_budget', 'hotel', 'hotel_mid', 'hotel_resort', 'hotel_lux', 'hotel_mega', 'chalet_s', 'chalet_l', 'chalet_lux'];
const GARAGES = ITEMS.filter(i => /^garage/.test(i.key)).map(i => i.key);
export const seatsOf = (key) => LIFT_SEATS[ITEM[key]?.kind] || 0;

/** Ab welchem Level-Index ein Menüeintrag frei ist. */
export const freeFrom = (key) => UNLOCK[key] || 0;
export const isFree = (key, levelIndex) => freeFrom(key) <= levelIndex;

/** Zieltyp → Menüeinträge, von denen MINDESTENS EINER gebaut sein muss (leer = braucht nichts Besonderes).
 *  `pin`: diese Einträge hebt das Baumenü als „Für dein Ziel“ hervor (nur bei gezielten Anlagen, nicht bei Liften/Pisten). */
export const OBJECTIVE_NEEDS = {
    lift_count: { any: LIFTS }, lift_capacity: { any: (t) => LIFTS.filter(k => seatsOf(k) >= t) },
    piste_km_total: { any: PISTES }, piste_km_blue: { any: PISTES }, piste_km_red: { any: PISTES }, piste_km_black: { any: PISTES },
    gastro_count: { any: GASTRO }, hotel_beds: { any: BEDS }, shop_count: { any: ['shop', 'souvenir', 'skirental'] },
    loipe_km: { any: ['loipe'], pin: true }, self_loipe_km: { any: ['loipe'], pin: true }, self_groom_m: { any: GARAGES }, self_rescues: { any: ['medical', 'hospital'], pin: true },
    biathlon_hits: { any: ['biathlon'], pin: true }, hockey_goals: { any: ['eisbahn'], pin: true },
    glider_flights: { any: ['paraglide'], pin: true }, glider_loops: { any: ['paraglide'], pin: true },
    trick_points: { any: ['kicker', 'funpark_s', 'funpark', 'funpark_l', 'halfpipe'], pin: true },
    race_medal: { any: ['racecourse', 'race_sl', 'race_gs', 'race_dh'], pin: true },
    self_ski_km: { any: [] }, guests_total: { any: [] }, current_guests: { any: [] }, revenue_total: { any: [] }, money: { any: [] },
    satisfaction: { any: [] }, profit_day: { any: [] }, poi_summit: { any: [] }, poi_valley: { any: [] }, poi_lake: { any: [] },
    comps_held: { comp: true }, comp_join: { comp: true }, comp_tier: { comp: true }
};

/** Menüeinträge, die das Baumenü in diesem Level oben als „Für dein Ziel“ zeigt (frei und gezielt gebraucht).
 *  compNeed = Anlage des gerade angekündigten Wettkampfs (aus der Szene). */
export function pinnedKeys(level, compNeed) {
    const idx = Number.isInteger(level?.index) ? level.index : 99, out = new Set();
    for (const o of level?.objectives || []) {
        const n = OBJECTIVE_NEEDS[o.type];
        if (n?.pin) for (const k of n.any) if (isFree(k, idx)) out.add(k);
    }
    if (compNeed && isFree(compNeed, idx)) out.add(compNeed);
    return out;
}

/** Statische Prüfung eines Levels: kann jedes Ziel mit dem erreicht werden, was dort freigeschaltet ist?
 *  Liefert eine Liste von Fehlern (Text); leer = in Ordnung. */
export function checkLevel(level) {
    const idx = level.index, bad = [];
    const freeOf = (keys) => keys.filter(k => isFree(k, idx));
    const hasComp = level.objectives.some(o => OBJECTIVE_NEEDS[o.type]?.comp);
    for (const o of level.objectives) {
        const n = OBJECTIVE_NEEDS[o.type];
        if (!n) { bad.push(`unbekannter Zieltyp „${o.type}“ – in levelNeeds.js eintragen`); continue; }
        if (n.comp) continue;
        const any = typeof n.any === 'function' ? n.any(o.target) : n.any;
        if (any.length || typeof n.any === 'function') {
            if (!freeOf(any).length) bad.push(`Ziel ${o.type} (${o.target}) braucht ${any.length ? any.join('/') : 'eine Anlage, die es nicht gibt'} – nichts davon ist hier frei`);
        }
    }
    if (hasComp) {
        const discs = compDiscFor(idx);
        if (!discs.length) bad.push('Wettkampfziele, aber in diesem Level werden keine Wettkämpfe vergeben');
        for (const d of discs) {
            const need = COMP_DISC[d].need;
            if (!isFree(need, idx)) bad.push(`Wettkampf ${COMP_DISC[d].name} wird vergeben, aber ${ITEM[need]?.name || need} ist erst ab Level ${freeFrom(need) + 1} frei`);
        }
        const cap = compCapFor(idx);
        for (const o of level.objectives) {
            if (o.type !== 'comp_tier') continue;
            if (o.target > cap + 1) bad.push(`comp_tier ${o.target} verlangt ${COMP_TIERS[o.target - 1]?.name}, das Level darf höchstens ${COMP_TIERS[cap].name}`);
            const tier = COMP_TIERS[Math.min(o.target - 1, cap)];
            if (tier.beds && !freeOf(BEDS).length) bad.push(`${tier.name} braucht ${tier.beds} Betten – kein Hotel frei`);
            if (tier.seats && discs.some(d => COMP_DISC[d].race) && !isFree('stand', idx)) bad.push(`${tier.name} braucht Tribünen – „Tribünen ausbauen“ ist nicht frei`);
            if (o.target - 1 >= 3 && discs.includes('jump') && !isFree('stand', idx)) bad.push(`${tier.name} Skispringen braucht den Schanzenausbau – nicht frei`);
        }
    }
    // Der Auftrag in der Geschichte darf nur Anlagen nennen, die es hier schon gibt
    const brief = `${level.story?.brief || ''} ${level.story?.plot || ''}`;
    for (const it of ITEMS) {
        const names = [it.name, it.group].filter(Boolean).filter(s => s.length > 6);
        if (names.some(s => brief.includes(s)) && !isFree(it.key, idx) && !ITEMS.some(j => j !== it && j.name === it.name && isFree(j.key, idx)))
            bad.push(`Auftrag nennt „${it.name}“ – erst ab Level ${freeFrom(it.key) + 1} frei`);
    }
    return bad;
}

/** Gebäude (nicht Pisten/Strecken), die die Ziele dieses Levels brauchen – das Prüfskript sucht im Gelände je einen Bauplatz. */
export function buildingsToPlace(level) {
    const idx = level.index, out = new Set();
    for (const o of level.objectives) {
        const n = OBJECTIVE_NEEDS[o.type];
        if (!n) continue;
        if (n.comp) { for (const d of compDiscFor(idx)) out.add(COMP_DISC[d].need); continue; }
        const any = (typeof n.any === 'function' ? n.any(o.target) : n.any).filter(k => isFree(k, idx) && ITEM[k]?.tool === 'build');
        if (any.length && !PISTES.includes(any[0])) out.add(any[0]);
    }
    return [...out];
}
