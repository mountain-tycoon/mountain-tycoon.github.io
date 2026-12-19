// Spielzeit fürs Konto (Verwaltung → „Aktivität“): gezählt werden Sekunden, in denen die Seite sichtbar ist und in den
// letzten drei Minuten eine Eingabe kam. Alle vier Minuten und beim Verlassen geht der Stand dieser Sitzung an den
// Anmeldeserver (je Meldung ein Schreibzugriff – das kostenlose Kontingent verträgt das). Ein älterer Server ohne
// Zeitmessung (SERVER_V < 3) wird einfach nicht gefragt.
import { api, authEnabled, getSession } from './authClient';

export const SERVER_ACTIVITY = 3;
const IDLE_MS = 3 * 60 * 1000, SEND_MS = 4 * 60 * 1000;
const sid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
let where = 'menu', sec = 0, sent = 0, lastInput = Date.now(), ok = null;

/** Wo der Spieler gerade ist: 'menu' oder die Level-Id. */
export function setWhere(w) { where = String(w || 'menu'); }

const ready = () => {
    if (!authEnabled() || !getSession()) return Promise.resolve(false);
    if (!ok) ok = api.version().then((j) => (j.v || 0) >= SERVER_ACTIVITY).catch(() => { ok = null; return false; });
    return ok;
};
const flush = (keepalive = false) => {
    if (sec - sent < 5) return;
    const now = Math.round(sec);
    ready().then((yes) => (yes ? api.ping({ sid, sec: now, where }, keepalive).then(() => { sent = Math.max(sent, now); }) : null))
        .catch(() => { /* offline: geht mit der nächsten Meldung mit */ });
};

export function installActivity() {
    if (!authEnabled() || typeof window === 'undefined') return () => {};
    const touch = () => { lastInput = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    let prev = Date.now();
    const tick = setInterval(() => {
        const now = Date.now(), dt = Math.min(5, (now - prev) / 1000); prev = now;
        if (!document.hidden && now - lastInput < IDLE_MS) sec += dt;
    }, 1000);
    const send = setInterval(() => flush(false), SEND_MS);
    const hide = () => { if (document.hidden) flush(true); };
    const leave = () => flush(true);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
        evs.forEach((e) => window.removeEventListener(e, touch));
        clearInterval(tick); clearInterval(send);
        document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', leave);
    };
}
