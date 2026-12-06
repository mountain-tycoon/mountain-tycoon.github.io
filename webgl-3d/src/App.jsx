import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import MainMenu from './components/menu/MainMenu';
import LoadingScreen from './components/menu/LoadingScreen.jsx';
import World3D from './webgl/World3D';
import AuthGate from './auth/AuthGate.jsx';
import AccountBar from './auth/AccountBar.jsx';
import { api, authEnabled, getSession, clearSession } from './auth/authClient';
import { syncProgress, installProgressSync } from './auth/progressSync';
import { canSave, loadBestSave, discardSave } from './savegames';
import { checkForNewBuild } from './buildInfo';
import { CAMPAIGN_LEVELS } from './constants/campaign';
import { music } from './webgl/Music.js';
import NowPlaying from './components/NowPlaying.jsx';

// ============================================================
// APP ROOT — Anmeldung → Hauptmenü ↔ Spiel
// ============================================================
const App = () => {
  const [activeLevel, setActiveLevel] = useState(null);
  // Level wartet auf den Ladebildschirm, bevor die Welt gebaut wird
  const [pendingLevel, setPendingLevel] = useState(null);
  const [sessionKey, setSessionKey] = useState(0);
  // Anmeldung (nur wenn ein Anmeldeserver eingetragen ist – siehe auth/authClient.js)
  const [account, setAccount] = useState(() => (authEnabled() ? getSession() : null));
  const [menuKey, setMenuKey] = useState(0);
  // Spielstand des gestarteten Levels (3D): wird während des Ladebildschirms geholt
  const [activeSave, setActiveSave] = useState(null);

  // Beim Seitenstart: neue Fassung online? Dann einmal frisch laden.
  useEffect(() => { checkForNewBuild(); }, []);
  // Musik im Menü; im Spiel meldet World3D die Stimmung selbst
  useEffect(() => { if (!activeLevel) music.set({ mode: 'menu', level: 'menu', intensity: 0, air: 0, crash: false, tense: false }); }, [activeLevel]);
  const [musicOn, setMusicOn] = useState(music.on());
  useEffect(() => music.subscribe((m) => setMusicOn(m.on)), []);
  // Nur beim Entwickeln: ?level=<id> startet ein Kampagnen-Level direkt in 3D (ohne Menü und Ladebildschirm).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const id = new URLSearchParams(window.location.search).get('level');
    const lv = id && CAMPAIGN_LEVELS.find(l => l.id === id);
    if (lv) setActiveLevel(lv);
  }, []);
  // Jeden neuen Kampagnen-Fortschritt ans Konto melden.
  useEffect(() => installProgressSync(), []);
  // Anmeldung prüfen und den Fortschritt mit dem Konto abgleichen.
  useEffect(() => {
    if (!authEnabled() || !account) return undefined;
    let alive = true;
    (async () => {
      try { await api.me(); }
      catch (e) {
        // Abgelaufen, gesperrt oder entfernt → zurück zur Anmeldung. Ohne Netz bleibt man drin.
        if (e.status === 401 && alive) { clearSession(); setAccount(null); setActiveLevel(null); setPendingLevel(null); }
        return;
      }
      try { if ((await syncProgress()) && alive) setMenuKey(k => k + 1); }
      catch { /* offline: der lokale Stand bleibt */ }
    })();
    return () => { alive = false; };
  }, [account]);

  const handleLogout = () => {
    api.logout().catch(() => { /* Token läuft sonst von selbst ab */ });
    clearSession();
    setAccount(null);
    setActiveLevel(null);
    setPendingLevel(null);
  };

  // Beim Levelstart erst den Ladebildschirm zeigen, dann die Welt aufbauen.
  // opts.fresh: „Neu beginnen" – ein vorhandener Spielstand wird verworfen.
  const startSeq = useRef(0);
  const handleStartLevel = (level, opts = {}) => {
    let saveP = Promise.resolve(null);
    if (canSave(level)) {
      if (opts.fresh) discardSave(level.id);
      else saveP = loadBestSave(level.id).catch(() => null);   // läuft, während der Ladebildschirm steht
    }
    const seq = ++startSeq.current;
    setPendingLevel({ level });
    // Der Ladebildschirm dauert genau so lange wie das Laden: kurz warten, bis sein Bild steht, dann die Welt
    // dahinter aufbauen. World3D meldet sich über onReady, erst dann verschwindet er.
    const shown = new Promise((r) => setTimeout(r, 350));
    const capped = Promise.race([saveP, new Promise((r) => setTimeout(() => r(null), 9000))]);
    Promise.all([capped, shown]).then(([save]) => {
      if (seq !== startSeq.current) return;
      setActiveSave(save || null);
      setSessionKey(k => k + 1);
      setActiveLevel(level);
    });
  };
  const finishLoading = () => setPendingLevel(null);

  const handleExitToMenu = () => {
    startSeq.current++;
    setPendingLevel(null);
    setActiveLevel(null);
    setActiveSave(null);
    setMenuKey(k => k + 1);     // Menü frisch aufbauen: es zeigt dann den eben gesicherten Spielstand
  };

  if (authEnabled() && !account) {
    return <AuthGate onSignedIn={setAccount} />;
  }

  if (pendingLevel && !activeLevel) {
    return <LoadingScreen level={pendingLevel.level} />;
  }

  if (!activeLevel) {
    return (
      <>
        <MainMenu key={menuKey} onStartLevel={handleStartLevel} />
        <NowPlaying />
        <button onClick={() => music.setOn(!musicOn)} title="Musik ein- oder ausschalten"
                style={{ position: 'fixed', right: 'calc(12px + env(safe-area-inset-right))', bottom: 'calc(10px + env(safe-area-inset-bottom))', zIndex: 40,
                         background: 'rgba(10,14,20,0.55)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 8, color: '#e8eef6', cursor: 'pointer',
                         padding: '6px 10px', fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: musicOn ? 0.9 : 0.55 }}>
          Musik {musicOn ? 'an' : 'aus'}
        </button>
        {authEnabled() && account && <AccountBar session={account} onLogout={handleLogout} />}
      </>
    );
  }

  return (
    <>
      <World3D
        key={`3d-${activeLevel.id}-${sessionKey}`}
        level={activeLevel}
        initialSave={activeSave}
        onExit={handleExitToMenu}
        onReady={finishLoading}
      />
      {pendingLevel && <LoadingScreen level={pendingLevel.level} />}
      <NowPlaying />
    </>
  );
};

export default App;
