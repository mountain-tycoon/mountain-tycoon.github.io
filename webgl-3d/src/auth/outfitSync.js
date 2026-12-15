// Die Figur (Garderobe, Körper, Ski, Sportarten) folgt dem Konto: was auf einem Gerät geändert wird, gilt auf allen.
// Abgelegt wird sie wie ein Spielstand unter dem Namen `_outfit` – dafür braucht der Anmeldeserver keine neue
// Schnittstelle. Es gilt die jüngere Fassung. Eine Auswahl, die noch nie mit Stempel gespeichert wurde (aus der Zeit
// vor dem Abgleich), wird NICHT hochgeladen: sonst gewänne das Gerät, das zufällig zuerst geöffnet wird.
import { outfitBlob, adoptOutfit } from '../webgl/SkiOutfits.js';
import { api, authEnabled, getSession, SERVER_SAVES } from './authClient';

const SLOT = '_outfit';
let ready = null;
const cloud = () => {
    if (!authEnabled() || !getSession()) return Promise.resolve(false);
    if (!ready) ready = api.version().then((j) => (j.v || 0) >= SERVER_SAVES).catch(() => { ready = null; return false; });
    return ready;
};
const push = (b) => api.putSave(SLOT, { v: 1, t: b.t, log: [], outfit: b.raw });

/** @returns {Promise<boolean>} true, wenn die Figur dieses Geräts durch die des Kontos ersetzt wurde */
export async function syncOutfit() {
    if (!(await cloud())) return false;
    const mine = outfitBlob();
    const r = await api.getSave(SLOT);
    const far = r && r.save && typeof r.save.outfit === 'string' && r.save.outfit[0] === '{' ? r.save : null;
    if (far && far.t > mine.t && far.outfit !== mine.raw) { adoptOutfit(far.outfit, far.t); return true; }
    if (mine.raw && mine.t > ((far && far.t) || 0)) await push(mine);
    return false;
}

/** Lädt jede Änderung an der Figur kurz danach hoch. */
export function installOutfitSync() {
    if (!authEnabled() || typeof window === 'undefined') return () => {};
    let timer = null;
    const onChange = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { cloud().then((ok) => { const b = outfitBlob(); return ok && b.raw && b.t ? push(b) : null; }).catch(() => { /* offline: beim nächsten Start */ }); }, 5000);
    };
    window.addEventListener('mt:outfit', onChange);
    return () => { clearTimeout(timer); window.removeEventListener('mt:outfit', onChange); };
}
