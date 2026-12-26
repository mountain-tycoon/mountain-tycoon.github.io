// Warteschlange für Funksprüche. Früher ersetzte jeder neue Spruch sofort den alten: im Langzeitlauf kamen Rettung, Verband
// und Rivale oft innerhalb einer Sekunde – gelesen hat man nur den letzten. Jetzt bleibt jeder mindestens so lange stehen, wie
// man zum Lesen braucht; was dahinter wartet, rückt nach. Dringendes (Warnung aus einem Ereignis) darf früher ablösen.
const READ = (m) => Math.min(11, Math.max(5, 2.5 + (m.text || '').length * 0.05));
const URGENT = 3, STALE = 50, MAX = 5;
const urgent = (m) => !!m.cine || (m.tone === 'warn' && (m.id === 'event' || m.id === 'hurtWait'));      // `cine`: gerade läuft etwas zum Zuschauen

/** @param show  zeigt einen Spruch an (`null` = nichts mehr)   @param now  Uhr in Sekunden (nur zum Prüfen austauschbar) */
export function createRadioQueue(show, now = () => performance.now() / 1000) {
    let cur = null, since = 0, held = false, timer = 0;
    const wait = [];
    const put = (m) => { cur = m; since = now(); show(m); };
    const step = () => {
        const t = now();
        for (let i = wait.length - 1; i >= 0; i--) if (t - wait[i].at > STALE) wait.splice(i, 1);          // überholt, bevor es dran war
        const next = wait[0];
        if (held && !cur) return;
        if (cur) {
            const on = t - since;
            const over = on >= (cur.secs || 11), read = on >= (next && urgent(next.m) ? Math.min(URGENT, READ(cur)) : READ(cur));
            if (!over && !(next && read && !held)) return;
        }
        if (next && !held) { wait.shift(); put(next.m); } else if (cur) { cur = null; show(null); }
    };
    const api = {
        push(m) {
            if (!m) return;
            // vom selben Absender zum selben Thema zählt nur das Neueste; Ereignisse erzählen dagegen eine Folge
            if (m.id && m.id !== 'event') { const k = wait.findIndex(w => w.m.id === m.id); if (k >= 0) wait.splice(k, 1); }
            const w = { m, at: now() };
            if (urgent(m)) { const k = wait.findIndex(q => !urgent(q.m)); wait.splice(k < 0 ? wait.length : k, 0, w); } else wait.push(w);
            while (wait.length > MAX) { const k = wait.findLastIndex(q => !urgent(q.m) && q.m.tone !== 'good'); wait.splice(k < 0 ? 0 : k, 1); }
            step();
        },
        /** Weggewischt: der nächste rückt sofort nach. */
        close() { cur = null; show(null); step(); },
        /** Kamerafahrt: nichts Neues zeigen, solange das HUD ausgeblendet ist. */
        hold(on) { held = on; if (!on) step(); },
        step, size: () => wait.length,
        start() { api.stop(); timer = setInterval(step, 400); },
        stop() { clearInterval(timer); timer = 0; }
    };
    return api;
}
