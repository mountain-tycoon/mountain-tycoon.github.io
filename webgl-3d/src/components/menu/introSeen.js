// Vorspann: läuft von selbst höchstens einmal am Tag; im Menü lässt er sich jederzeit wieder ansehen.
const KEY = 'mt.introDay';
const today = () => new Date().toISOString().slice(0, 10);
export const introDue = () => { try { return localStorage.getItem(KEY) !== today(); } catch { return false; } };
export const markIntroSeen = () => { try { localStorage.setItem(KEY, today()); } catch { /* egal */ } };
