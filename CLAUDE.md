# Mountain Tycoon – Hinweise für Claude-Sitzungen

Skigebiets-Simulation im Browser (React 19 + Vite, 3D mit three.js). Den früheren 2D-Modus gibt es nicht mehr.
Live: https://mountain-tycoon.github.io/ · Antworten an den Nutzer auf Deutsch.

## Aufbau
- `webgl-3d/` – **das Spiel**. Hier wird entwickelt.
  - `src/App.jsx` – App-Wurzel (Anmeldung → Hauptmenü → Ladebildschirm → Spiel)
  - `src/engine/terrainGen.js` – Landschaftserzeugung (Spielfeld samt Umland), siehe „Landschaft" unten
  - `src/webgl/` – 3D-Renderer (`World3D.jsx`, `Scene3D.js`, `TerrainMesh.js`, `SnowSurface.js`, `Surround3D.js`,
    `Water3D.js`, `Buildings3D.js`, `Vehicles3D.js`, `Sky3D.js`, `SkiRun.js`, `SkiFigure.js`, `SkiOutfits.js`,
    `SkiSound.js`, `Loipe3D.js`, `Biathlon3D.js`, `IceRink3D.js`, `Paraglider3D.js`). Die ganze Simulation (Gäste, Lifte, Wirtschaft) steckt in `Scene3D.js`.
  - `src/savegames.js` – Spielstände des 3D-Spiels (Gerät + Konto), siehe „Spielstände" unten
  - `src/components/menu/` – Hauptmenü (Kampagne, Sandbox, Fahrer-Garderobe `Wardrobe.jsx`) und Ladebildschirm
  - `src/constants/campaign.js` – Level, Aufgaben, Fortschritt
  - `src/auth/` – Anmeldung: Anmeldeseite, Konto-Leiste, Verwaltung, Fortschritts-Abgleich
  - `worker/` – Anmeldeserver (Cloudflare Worker + KV), siehe `worker/README.md`
  - `tools/` – Prüfskripte für Node: `authtest.mjs` (Anmeldeserver), `relief.mjs` (Landschaft als Bild +
    Kennzahlen), `terrainstat.mjs`, `baseslope.mjs`, `accesstest.mjs`, `gridtest.mjs`. Die Szenen-Attrappen
    `runtest.mjs` und `sim/` laufen seit dem Umbau von Wasser, Gondeln und Gelände nicht mehr durch (sie
    ersetzen three.js durch Platzhalter, denen die neuen Bausteine fehlen) – vor Gebrauch nachziehen.
  - `public/` – Bilder: Menü-Fotos (`bg/`), Level-Grafiken (`levels/`), Ladebilder (`loading/`), Icons
- Projektwurzel (`src/`, `package.json`, …) – **ältere 2D-Fassung** (Stand August 2026), nur noch Archiv.
  Nicht weiterentwickeln, außer es wird ausdrücklich gewünscht.

## Entwickeln
```bash
cd webgl-3d
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci   # Electron wird für die Web-Fassung nicht gebraucht
npm run dev                              # http://localhost:5180 – ohne Anmeldung
npm run build                            # muss fehlerfrei durchlaufen, bevor etwas nach main geht
```
- Neue Dateien sollen `npx eslint <datei>` bestehen. Die großen alten Dateien haben Altlasten – dort nichts
  „aufräumen", was nicht zur Aufgabe gehört.
- Anmeldung lokal ausprobieren: `worker/README.md` (Abschnitt „Lokal testen"), Server-Tests mit
  `node tools/authtest.mjs`.

## 3D-Modus: Bedienung, Handy, Grafik
- **Eingabe** (`attachOrbit` in `Scene3D.js`, Pointer Events): Maus – links drehen, rechts/Shift verschieben, Rad zoomen.
  Finger – einer verschiebt (der berührte Punkt bleibt unter dem Finger), zwei zoomen/drehen, beide gemeinsam
  hoch/runter neigen.
- **Anklicken** (`onPick` in `Scene3D.js`): Gebäude gehen vor Figuren. (1) Was der Zeiger wirklich trifft, gewinnt –
  steht die getroffene Figur aber direkt vor einem ebenfalls getroffenen Gebäude (bis `PICK_BEHIND` Einheiten
  davor), zählt das Gebäude. (2) Trifft er nichts, zählt die Nähe am Bildschirm: Gebäude mit ihrer Größe im Bild
  als Reichweite (unter mehreren das mit der nächsten Mitte), Figuren nur im kleinen Umkreis (14 px Maus, 26 px
  Finger) und nur, wenn der Klick ihnen deutlich näher liegt. (3) Zuletzt der Bodenpunkt. Der frühere große
  Fangradius der Figuren (48 px, und Figuren zuerst) verschluckte an Kasse und Talstation fast jeden Klick –
  nicht wieder einführen.
- **Finger bauen nie direkt:** Antippen merkt die Aktion nur vor (`setPending`), das HUD zeigt die
  Bestätigen-Leiste (`ConfirmBar` in `World3D.jsx`), erst `confirmPending()` führt aus. Mit der Maus bleibt es
  beim sofortigen Klick. Wer ein Werkzeug ergänzt, muss in `onUp` beide Wege bedienen (`needConfirm`).
- **Handy-Layout** in `World3D.jsx`: `useViewport()` liefert `compact` (kleiner Bildschirm → Leiste unten, Felder
  als Karten von unten) und `coarse` (Finger → andere Hinweistexte). Nichts darf nur per Drüberfahren
  erreichbar sein. Eigene Kamera-Knöpfe gibt es bewusst nicht – die Gesten genügen.
- **Bildqualität** regelt sich selbst: Stufen `QUALITY` (0–6: Auflösung, Schatten, Glühen, Glättung) und Messung
  `qualityFrame` in `Scene3D.js` (Stand je Gerät in `localStorage['mt.quality3']`). ACHTUNG: wird die Szene
  spürbar aufwendiger, fallen ältere Geräte auf Stufe 0 (ohne Schatten) und bleiben dort – so geschehen im
  Nov. 2026 nach aufwendigeren Bäumen. Dreiecke je Baum deshalb beim alten Budget halten; beim Selbstfahren
  wird nicht auf Probe hochgeschaltet (jeder Wechsel stockt). Die beiden untersten Stufen sind
  für alte Geräte (gröber als der Bildschirm, zuletzt ohne Schatten). Schatten werden in JEDEM Bild neu gerechnet
  (`shEvery: 1`): sie nur jedes n-te Bild zu rechnen ergab abwechselnd kurze und lange Bilder – auf dem Tablet ein
  sichtbares Zittern. Nicht wieder einführen. Herunter geht es bei unter 30 Bildern/s
  oder vielen langen Einzelbildern, hinauf selten und auf Probe; eine Stufe, die zweimal nicht hielt, bleibt für
  die Sitzung gesperrt – jeder Wechsel ruckelt selbst. Neue teure Effekte an eine Stufe hängen.
  Gemessen (Nov. 2026): die Spiellogik braucht unter 2 ms je Bild; Ruckeln kommt von der Grafikseite.
  Messen: `__mtCam.noRender(true)` lässt das Zeichnen aus, dann zeigt ein CPU-Profil die reine Rechenzeit.
- **Stufe von Hand** (Knopf „Grafik <Stufe>" neben „Menü", `GfxPanel` in `World3D.jsx`): Automatisch oder fest Sparsam (1),
  Mittel (3), Hoch (5), Maximal (6). Fest gewählt steht in `localStorage['mt.qualityFix']`, die Messung ruht dann
  (`qFix`, Schnittstelle `setOnQuality`, `setQualityFix`). Der Knopf zeigt immer die laufende Stufe – wer meldet, neue
  Effekte seien „nicht angekommen", steht meist auf Stufe 0–2 (dort sind Muster, Schneefahnen und AO aus).
- **Umgebungsverdeckung** (`aoPass`, three `GTAOPass`, nur Stufen mit `ao: true` = 5 und 6): dunkelt Ecken, Dachüberstände und
  den Fuß von Gebäuden, Bäumen und Figuren ab. Sie rechnet NUR aus der Tiefe des Szenenbilds (die Zwischenbilder des
  Composers tragen eine Tiefentextur) – kein zweiter Szenendurchgang; durchsichtige Dinge ohne Tiefe (Wolken, Wasser)
  stören deshalb nicht. Radius in Welteinheiten, in der Ferne verschwindet die Wirkung von selbst.
  Reine Schattierung ansehen: `__mtCam.ao().output = 5` (0 = normal).
- **Oberflächen ohne Texturdateien** (`Surface3D.js`, `surface(material, art)`): Holz (`planks`, `boards`), Putz, Mauerwerk,
  Schindeln, Beton und Asphalt bekommen Muster, Rauheit und eine leichte Prägung je Bildpunkt aus dem WELTPUNKT gerechnet
  (die verschmolzenen Kisten haben keine brauchbaren UVs). Deshalb nur für Dinge, die stehen – nie für Fahrzeuge oder
  Figuren. Das Muster blendet aus, sobald es kleiner als ein Bildpunkt wird (`sPx`; feines Korn zuerst – ohne das
  flimmerten Putz und Mauern aus mittlerer Entfernung). `SURF.uSurf` schaltet es auf den Stufen 0–2 ab.
  Auch Baumkronen (`needles`: feine Zweige und Büschel), Rinde (`bark`) und Felsblöcke (`rock`: Bruchkanten als Zellmuster,
  Bankung) tragen so ein Nahmuster – die Dreieckszahl der Bäume bleibt dabei unverändert. Drei Fallstricke, alle
  ausprobiert: die Zufallsfunktion darf keinen Sinus nehmen (verliert bei großen Weltkoordinaten die Genauigkeit),
  die Musterrichtung an Wänden wird in festen 45°-Stufen gewählt (aus der Flächenrichtung je Bildpunkt gerechnet gab es
  gepunktete Flächen), und die Prägung ist in der Neigung begrenzt (sonst dunkle Punkte an scharfen Kanten).
- **Talnebel und Schneefahnen** (`Atmo3D.js`, `updateAtmo` in der Szene): der Talnebel ist KEIN eigener Bilddurchgang –
  das Modul ersetzt beim Laden die Nebel-Bausteine von three.js (`fog_pars_*`, `fog_vertex`, `fog_fragment`) und hängt
  eine Dunstschicht an, die am Talboden am dichtesten ist (Dunstmenge entlang des Sehstrahls, geschlossene Formel).
  Die Stellwerte liegen in EINEM geteilten `Float32Array` (`HAZE.v`: Dichte, Fußhöhe, 1/Schichtdicke, Deckel), das als
  Uniform `uHaze` in allen Materialien mit Nebel steckt; eigene ShaderMaterials brauchen `uHaze: hazeUniform()`, und wer
  `fog_fragment` selbst ersetzt, hängt `HAZE_FRAG` an (`SOFT_FOG` tut das). Am dichtesten in der Dämmerung und bei
  Schneefall, nachts wenig (sonst verschluckt er die Lichter). Schneefahnen: siehe „Rauch, Schneespritzer, Abgase, Verwehungen“ (`makeSnowPlumes` gibt es nicht mehr). Ausprobieren:
  `__mtCam.plume(0…1)` (feste Stärke, `null` = wieder nach Wind), `__mtCam.wind`.
- **Zeichenaufrufe** (Dez. 2026 – „viel gebaut, dann stockt es, auch auf niedrigster Stufe"): die Qualitätsstufen
  sparen Bildpunkte, aber nicht die ANZAHL der Einzelteile, und die war das Problem (gemessen: 14 Bahnen, 26 Gebäude,
  600 Gäste = 5.200 Aufrufe je Bild statt 450 im leeren Gebiet; ein Hotel 250 Teile, ein Gast 25, eine Station 60).
  Deshalb wird zusammengefasst: Gebäude beim Platzieren (`bakeBuilding` in `Buildings3D.js`, von `placeBuildingAt`
  für alles außer Durchfahrtsanlagen – erst je Material, dann einfarbige Reste als Eckfarbe in wenige Materialien
  `TINT`; was sich bei einer PROBE von `update`/`setNight`/`setOccupancy` bewegt oder ändert, unsichtbar ist oder
  `userData` trägt, bleibt einzeln; selten Bewegtes braucht `userData.keep = true`), Stationen ebenso, Gäste und
  Fußgänger je Körperteil ein Netz mit EINEM geteilten Material (`bakeFigure` in `Vehicles3D.js`, 25 → 7), Autos und
  Busse je Material (`mergeByMaterial`). Fahnen rechnen ihre Welle reihum nur jedes dritte Bild. Stand danach: 2.400.
  Wer neue Modelle baut: geteilte Materialien nehmen, Bewegliches in Gruppen. Nachmessen: `renderer.info.autoReset =
  false`, `info.reset()`, ein Bild abwarten, `info.render.calls` lesen. Größter Rest: Gäste (7 je Figur), Stationshauben.
- **Schatten in der Übersicht:** `focusShadow(punkt, halbe Breite)` zieht die Schattenkarte auch ohne Selbstfahren um den
  Blickpunkt zusammen, in festen Stufen (×1,3) je nach Kameraabstand – nah am Dorf sind die Schatten scharf, weit
  herausgezoomt gilt die ganze Karte. `normalBias` schrumpft mit dem Ausschnitt.
- **Schatten beim Selbstfahren:** `focusShadow` legt die Schattenkarte eng um die Figur (`SHADOW_NEAR`), der
  Ausschnitt springt in groben Schritten mit. Gleiche Auflösung auf kleiner Fläche = scharfe Schatten von Figur
  und Bäumen aus der Nähe; in der Übersicht gilt wieder die ganze Karte.
- **Wasser** (`Water3D.js`): `prepareWater` gräbt Seebecken und Bachbetten ein (vor dem Geländenetz),
  `buildWater` legt eine Shader-Fläche darüber (Tiefe, Wellen, Spiegelung, Strömung). Wasserpunkte sind
  `landcover === 2`; die Bodenfarbe darunter kommt aus `waterBedColor`.
- **Gondelkabinen** der 4er-/6er-/8er-Bahnen kommen aus `makeCabinKit` in `Buildings3D.js`: Form einmal je
  Bahn, jede Kabine nur vier Teile. Teile, die sich ein Material teilen, tragen ihre Farbe als Eckfarbe.
- **Stimmung:** Die Farbabstimmung (`gradePass`) folgt Tageszeit und Wetter (Abschnitt „STIMMUNG" in
  `applyDaylight`): am hellen Tag die gewohnten Werte, gegen Abend golden mit kühlen Schatten und mehr Kontrast,
  nachts kühl und gedämpft (Fenster und Strahler stechen heraus, etwas mehr Glühen über `moodBloom`), bei
  Schneefall flach und blass. Nur die Stellwerte ändern sich – der Ausgabepfad bleibt, wie er ist.
- **Farben:** Die Bildaufbereitung (Composer) gibt die Werte ohne Tonwert-/Farbraumstufe aus; das Bild ist darauf
  abgestimmt. Nicht nebenbei auf den direkten Renderpfad oder eine Ausgabestufe umstellen.
- **Fallstrick:** `vertexColors: true` nur setzen, wenn die Geometrie ein Farbattribut hat – sonst wird das
  Material schwarz. Farben je Instanz (`setColorAt`) brauchen den Schalter nicht.
- **Bäume** stehen zu Zehntausenden: Geometrie sparsam halten. Nadelbäume bestehen aus Stern-Kränzen
  (`treeTier` in `TerrainMesh.js`: lange, leicht hängende Astspitzen mit Einschnitten dazwischen – zackige
  Silhouette bei rund 50 Dreiecken je Fichte, Unterseite nur am untersten Kranz, Stamm dreikantig und offen).
  Eckfarben schattieren von innen (dunkel) nach außen (hell); deshalb trägt das Baum-Material jetzt
  `vertexColors` und ALLE drei Baumformen ein Farbattribut. Die Schneehauben sind dieselben Sterne, nur der
  obere Teil (`cap`). Das Umland nutzt `treeTier` ebenfalls. Laubbäume: Krone aus drei verbeulten, flach
  schattierten Ballen (`lump`); der Stamm trägt Geäst (`trunkGeo`), das unter der Krone verschwindet. Gut ein
  Drittel steht kahl (`bare`): dort ist die Krone auf null skaliert und nur Stamm und Geäst sind zu sehen –
  wer Baum-Matrizen setzt, muss Krone und Stamm deshalb getrennt behandeln (siehe `place` und `reseat`). Standorte sind gewürfelt und in der Zelle versetzt
  (`treeCell`, `treeJitter`) – kein Raster, keine Reihen.
- **Ausprobieren:** nur bei `npm run dev` gibt es `window.__mtCam` (Kamera stellen: `orbit.setState`,
  Tageszeit: `clock`/`CYCLE`, Qualitätsstufe: `quality.set`, Wetter: `weather`, Geländepunkt unter einem
  Bildpunkt: `raycastTerrain`) und den Direktstart `http://localhost:5180/?level=<id>` (z. B. `schweiz`).
  Die Uhr dabei nur vorwärts stellen.
  `window.__mtApi` ist die Szene selbst: `__mtApi.__dbg()` gibt u. a. `placeBuildingAt`, `placedBuildings`,
  `selectables` und `clickableGuests` heraus – damit lassen sich Klicks als Pointer-Ereignisse aufs Canvas
  nachstellen (Figur vor ein Gebäude setzen, antippen, mit `setOnSelect` das Ergebnis lesen).
- App-Symbole neu erzeugen: `python3 tools/make-app-icons.py public/bg/logo.png public/pwa` (in `webgl-3d/`).

## Selbst fahren (3D)
- `src/webgl/SkiRun.js`: der Spieler steuert einen eigenen Skifahrer. „Fahren" in der Werkzeugleiste schaltet
  auf Startpunkt-Wahl (`pickSki`), der nächste Klick bzw. das nächste Antippen setzt die Figur dort ab (sie
  fällt aus kurzer Höhe; auf Wasser und Gebäuden geht es nicht). Die Simulation läuft weiter; gespeichert wird
  davon nichts.
- Die Szene schaltet dafür die Kamerasteuerung ab (`orbit.setEnabled`) und ruft im Bildtakt `skiRun.step`
  statt `orbit.step`; Bau-Eingaben sind solange gesperrt. Schnittstelle der Szene: `pickSki`, `stopSki`,
  `skiInput`, `skiTakeLift`, `setOnSki` (meldet dem HUD `{picking}` bzw. Tempo, Lift-Angebot, Hinweis).
- Bedienung: Tasten A/D/W/S; am Handy zwei große, zurückhaltende Lenktasten (`SteerPad` in `World3D.jsx`,
  beide zugleich = bremsen), das Bild gedrückt halten = Schuss bzw. gehen. Weitere Knöpfe sind nicht gewollt.
- Fahrmodell: Hangabtrieb entlang der Fahrtrichtung, Reibung je Untergrund (Piste, Tiefschnee, Wald). Wer steht
  oder bergauf will, geht mit „vorwärts" Schritt für Schritt weiter; auf aperer Wiese werden die Ski geschultert.
  Es blockieren Kartenrand, Gebäude sowie – nur abseits der Piste – Wasser und Felsblöcke (die Felsen sind bloß
  grob gerastert bekannt). Schneestaub: `stepDust` (Wölkchen aus `Puffs3D.js`), mehr in Kurve und beim Bremsen.
- Figur: `SkiFigure.js` (`makePlayerSkier`) – runde Gliedmaßen mit Knie- und Ellbogengelenk, Ski an den
  Füßen, Stöcke in den Händen. `userData.setPose({...})` stellt die ganze Haltung (Kniebeuge je Bein, Pflug,
  Oberkörper, Arme, `sit` für den Sessel) und hält dabei die Ski flach; `setCarry` schultert die Ski.
  `roll`/`twist` richten den Oberkörper gegen die Schräglage der Beine auf (Hüftknick in der Kurve). Aussehen:
  taillierte Jacke mit Schulterpolstern, dunkler Helm mit Zierstreifen, helle Skischuhe, kleiner Rucksack.
  Gliedmaßen verjüngen sich (`limb` mit `taper`), Jacke und Hose tragen eine erzeugte Normalenkarte (`fabricNormal`:
  Falten, nur ein Hauch Gewebe – kräftiger wirkt es wie ein Netz), das Gesicht hat Kinn, Nase, Mund, Ohren und –
  ohne Brille – Augen. Faltenringe an Knie und Ellbogen wurden ausprobiert und verworfen (sahen aus wie Schlaufen).
- Proportionen (Dez. 2026, Wunsch des Nutzers „wie bei GTA die Leute"): die Figur war gedrungen wie ein Spielzeug.
  Jetzt Maße eines Erwachsenen – längere Beine (`THIGH`, `SHIN`, `HIP_Y`), schlankere Glieder, Kopf auf 0,9 skaliert,
  Rumpf mit Taille (Profil `prof`), schmale Fäuste statt Kugelhänden, schmalere Schuhe, flache Kniepartie, Schultern in
  Jackenfarbe. Der Jackenschoß ist ein gewölbter Bogen (`arc`), kein flaches Brett. Wer wieder dicker baut, macht sie
  wieder zum Spielzeug. Freigestellt ansehen: Modul in der Dev-Seite laden und in eigener Szene zeichnen.
- Glieder aus einem Stück (Dez. 2026, `skinTube` in `SkiFigure.js`): jedes Bein und jeder Arm ist EIN `SkinnedMesh` mit
  zwei Knochen (Profile `LEG_PROF`, `ARM_PROF`: Abstand unter dem Gelenk, Radius, Versatz), die Gewichte gehen um Knie und
  Ellbogen weich über – kein Knick zweier Röhren mehr. Die Knochen sind Kinder der Gelenkgruppen (`hip`/`knee`,
  `sh`/`elbow`), `setPose` blieb unverändert. Gebunden wird am Ende von `makePlayerSkier` in der Ruhehaltung (`skins`),
  also VOR der ersten Haltung. Das Flattern der Hose dehnt die Knochen (`cloth` mit festem `r`), nicht die Gruppen –
  sonst würden Schuhe und Ski mitgedehnt. Rumpf, Kopf, Schuhe und Hände sind weiter eigene Teile.
- Kopf (Dez. 2026, `headGeo` in `SkiFigure.js`, Wunsch „richtig menschlich"): EIN modelliertes Netz statt Kugel mit
  Kegelnase – aus einer feinen Kugel geformt (Kiefer und Kinn, Brauenwulst, Augenhöhlen, Nase mit Rücken, Spitze und
  Flügeln, Lippen, Wangenknochen als weiche Buckel), Lippen, Wangenröte und Bartschatten als Eckfarben (eigenes Material
  mit `vertexColors`). Augen: Augapfel in der Höhle, Iris (Farbe aus Haut/Haar), Pupille, Glanzpunkt, Ober- und
  Unterlid, Lidstrich; Brauen als Bogen aus kurzen Stücken; Ohren mit Muschel. Die Hülle ist die der alten Kugel –
  Helm, Mütze, Brille passen weiter. Die Haarkappe ist nach hinten gekippt (Haaransatz über der Stirn; gerade
  aufgesetzt verdeckte sie die Augen). Nase nicht steiler bauen: die Unterseite wirkt sonst wie ein grauer Fleck.
- Körper als Modell (Dez. 2026, Wunsch: Skifahrer „im neuen Design" wie die Betriebsleitung; `SkiBody.js`): die Figur
  bleibt, wie sie ist (Gelenkgruppen, `setPose`, Ski, Stöcke, Schuhe, Handschuhe, Helm, Brille, Frisur). Dazu lädt
  `attachBody` EIN Körpermodell nach (`public/figures/skier.glb`, Eintrag `skier` in `tools/figures.json`: Kopf mit
  Hauttextur, Steppjacke, Hose; ohne Haare, Hände und Füße – `strip`) und führt dessen Skelett bei jedem `setPose` den
  Gelenkgruppen nach (`ud.syncBody`): je Knochen `M = M_Gelenk · C`, wobei `C` in der Ruhehaltung den Knochenanfang auf
  den Gelenkpunkt legt, die Knochenrichtung auf die Gelenkachse dreht (Modell in A-Haltung) und längs auf die Länge der
  Formelfigur streckt; Knochenmatrizen werden direkt gesetzt. Der Kopf wird an den AUGEN ausgerichtet (Formelfigur:
  Augen knapp vor dem Ursprung der Kopfgruppe) und um `headK` vergrößert, damit Helm und Mütze passen. Die ersetzten
  Formelteile stehen in `form` (Rumpf in Jackenfarbe, Ärmel, Hosenbeine, Gesicht, Bart) und werden ausgeblendet; die
  Schultern rücken auf Menschenmaß (`shW`). Farben kommen aus dem Outfit (Jacke, Besatz, Hose, Hautton, Brauen).
  Abschalten:
  `localStorage['mt.figModel'] = '0'`; die Betriebsleitungs-Formelfigur ruft mit `model: false`. Lädt das Modell
  nicht, bleibt die Formelfigur. Freigestellt ansehen: mehrere `makePlayerSkier` mit Haltungen in eigener Szene.
- Körpermodell, Ausbau (Dez. 2026): `skier.glb` trägt VIER Oberteile und ZWEI Hosen als eigene Netze (`tops`, `tights`,
  `tuck` in `figures.json`): `ski_jacket` (Steppjacke), `ski_shell` (glatte weite Jacke: `topFit: 'loose'`),
  `ski_sweater`, `ski_suit` (Rennanzug) sowie `ski_pants` und `ski_tights` (Rennanzug, `pantsFit: 'tight'`). `attachBody`
  zeigt je Outfit eines (`part`). Statur und weite Passform gehen als Maßstab in die `C`-Matrizen (Rumpf um die Hüftmitte,
  Arme/Beine dicker). Bart: zur Laufzeit in die Hauttextur gemalt (`beardMap`, gleiche Masken wie `beard` im
  Python-Skript; je Bart und Haarfarbe eine Textur). Markenschriftzug auf Brust und Rücken: `decal` nimmt die Dreiecke
  des Oberteils im Feld noch einmal knapp darüber, mit denselben Knochengewichten und einer gezeichneten Schrift
  (`labelMap`) – folgt jeder Bewegung. Frisuren als Modell: `public/figures/hair_<id>.glb` (zehn Stück, Einträge
  `hair_…` mit `like: 'skier'`, `only: 'hair'`; Textur grau, im Spiel mit der Haarfarbe getönt), an den Kopfknochen
  gehängt – NUR ohne Kopfbedeckung (`o.head === 'none'`, `HAIR_MODELS`); unter Helm und Mütze bleiben die Formelhaare
  (`hairForm`). Unter Helm/Mütze wird der Schädel etwas flacher skaliert (`cov`), sonst sticht er hinten durch.
  Saum: `shell` zieht ihn NACH dem Aufblasen und Glätten noch einmal gerade (`snap`), und die Hose bleibt unter dem
  Oberteil eng (`tuck` 0,8) – sonst franst der Saum aus und die Hose blitzt durch. Ohne Kopfbedeckung und mit langem
  Haar, Pferdeschwanz oder Zopf entfällt der Rucksack (`composeOutfit`), das Haar läge sonst darin.
  Die Steppjacke wirkte wie ein Muskelpanzer (Nähte + Reißverschluss zeichneten ein Sixpack): breitere Wülste (`per`),
  flachere Steppung (`quilt` 0,55) und `waist` füllt zwischen Hüfte und Brust auf – NUR bei der Steppjacke, die anderen
  Oberteile bekämen davon einen Bauch. Nach dem Neubau lädt der Browser die alte Datei gern aus dem Zwischenspeicher.
- Markenzeichen (Dez. 2026, Wunsch: Marken „auch mit Logo immer nebendran"; `BrandMarks.js`): je erfundener Marke ein
  eigenes schlichtes Emblem als Pfad im 24er-Feld (`MARKS`: Ring, Raute, Welle, Krone …; Zuordnung `OF`, unbekannte Namen
  würfeln eines aus dem Namen). KEINE Anlehnung an Zeichen echter Hersteller – bei neuen Marken eine Form wählen, die
  dem Vorbild NICHT ähnelt. `markPath(name)` für SVG (Editor: Komponente `Mark`, steht überall vor dem Markennamen –
  Karten, Marken-Chips, Titelzeile), `drawMark(ctx, …)` für Zeichenflächen (Jackenaufdruck `labelMap`, Ski `skiTopSheet`).
- Mann/Frau, Weste, Farbflächen (Dez. 2026, Wunsch: „am Anfang auswählen … beim Typen eine Gynäkomastie"): ZWEI Körpermodelle –
  `skier.glb` (Mann, Makro `gender` 0,96) und `skier_f.glb` (Frau, `like: 'skier'`, eigenes `macro` mit kleinem `cupsize`);
  `BODY.sexes`, Feld `sex` im Körper-Speicher, `SkiBody.load(sex)`. Die Frisur-Modelle gibt es deshalb doppelt
  (`hair_<id>.glb` / `hairf_<id>.glb` – der Kopf sitzt je Körper woanders). Frauen haben keinen Bart. Wer an `skier.ski` in
  `figures.json` dreht, baut BEIDE Körper neu (`… public/figures skier skier_f`). Oberteile tragen mit `blocks: true` drei
  weitere Materialien: `ski_sleeve` (Ärmel), `ski_yoke` (Passe über der Brustlinie, gerader Schnitt `cutz`, Höhe `yokeDrop`
  unter dem Hals) und `ski_cap` (Passe am Oberarm) – das Spiel färbt sie aus den Outfit-Feldern `sleeve`, `yoke`
  (ohne Angabe Jackenfarbe). Weste (`torso: 'vest'`, Outfit „Hüttenrunde"): eigenes Netz `ski_vest` (Variante mit
  `vest: true`: Rumpf + Kragen, Armausschnitt als gerade Ebene `VEST_TRIM`), gezeigt ÜBER `ski_sweater` in der Farbe `under`.
- Brust einebnen (`flatChest` in `figures.json`, Dez. 2026 – der Nutzer sah an BEIDEN Geschlechtern Brüste): vor dem
  Einkleiden wird am Körper alles, was vor der Brustbein-Linie liegt, auf sie zurückgedrückt (Wert = Spielraum in Metern:
  Mann 0, Frau 0,014), danach kurz geglättet. Nur zu glätten reichte nicht (60 Durchgänge ließen 8 mm Brustmuskel und die
  Brustwarzen stehen – in Rennanzug und T-Shirt gut zu sehen). Die Modell-Adressen tragen `?v=…` (`FILES` in `SkiBody.js`):
  nach jedem Neubau hochzählen, sonst zeigt der Browser des Nutzers das alte Modell.
- Oberteile sind MODELLE (Dez. 2026, Wunsch: „spezielle Modelle, spezielle Farbkombinationen … nicht ultra komplex"): im
  Schritt „Oberteil" wählt man ein Stück eines erfundenen Herstellers in fester Farbstellung (`topModels()` = Oberteile
  der Outfits mit Modellnamen `TOP_NAMES` + Einzelstücke `EXTRA_TOPS`); die frühere freie Markenwahl ist weg (die Marke
  gehört zum Modell, `getLabel` wirkt bei Alpin nicht mehr). Einzelstücke: Strickpullis (`pattern: 'knit'`), T-Shirts
  und Hawaii-Hemden (`torso: 'tee'`, `pattern: 'hawaii'`). `tee` nimmt das Pullover-Netz und färbt Ärmel unter der Passe,
  Bund und Kragen in Hautfarbe (kurzer Ärmel); Muster sind Zeichenflächen (`patternMap` in `SkiBody.js`), von vorn
  aufgelegt (`frontUV`). Ein neues Modell = ein Eintrag in `EXTRA_TOPS` (Marke, Name, Art, Farben).
- Flattern, T-Shirt, offenes Hemd (Dez. 2026, Wunsch: „weniger, dafür besser … dass die Sachen wirklich flattern“):
  `flapWeights`/`flapMaterial` in `SkiBody.js` – je Ecke des Oberteils ein Gewicht `aFlap` (1 an freien Kanten: Saum,
  Ärmelende, offene Hemdkante; nach innen auf 0, Hals bleibt ruhig; Kanten über ALLE Netze des Oberteils gesucht, Ecken
  nach Ort verschweißt), der Eckpunkt-Shader schiebt sie in Wellen nur nach AUSSEN und nach hinten; Stärke je Oberteil
  `FLAP_AMP` (Hemd viel, Shell mittel, Steppjacke kaum, Rennanzug nichts). Angetrieben über das umhüllte `ud.setWind`.
  Neue Netze im Körpermodell: `ski_tee` (T-Shirt, runder Halsausschnitt `neck`, Ärmel `sleeve` gerade abgeschnitten),
  `ski_shirt` (weit, vorn offen `open`) und `ski_skin` (nackte Arme und Hals, `skin: true`). `torso: 'tee'` = T-Shirt,
  `torso: 'shirt'` = offenes Hemd ÜBER dem T-Shirt in der Farbe `under` (Aloha). Der frühere Behelf (Pullover-Netz mit
  hautfarbenen Ärmeln) ist weg. `collar` je Oberteil = Kragenhöhe (Pullover/Rennanzug flach – der hohe Stummel störte).
  Schnitte (Hals, Hemdkante) erst NACH Aufblasen und Glätten setzen, sonst fransen sie; der Ärmelschnitt gilt nur nahe
  der Armachse (sonst reißt er die Taille auf). Muster werden über alle Netze des Oberteils mit EINEM Maß aufgelegt.
  Im Schritt „Oberteil“ stehen nur noch acht Modelle (`TOP_CORE` + drei Einzelstücke), der Rest hinter „mehr zeigen“
  (`rare`). Strickmütze: echte Rippen im Netz (`ribbed`), lockere Spitze, dicker Rand, Lederetikett mit Markenzeichen.
  Die Modell-Adressen stehen jetzt bei `?v=5`.
- Haare unter Mütze und Helm, Nacken (Dez. 2026, Wunsch: „Haare sollen am Nacken besser abschließen und Mütze oder Helm kommt
  dann auf die Haare"; `SkiBody.js`): das Haarmodell wird jetzt IMMER geladen, nicht nur ohne Kopfbedeckung. Unter Helm, Mütze
  und Kappe schneidet das Material alles über dem Rand weg (`hairCut`: `discard` je Bildpunkt nach Höhe unter dem Scheitel,
  hinten tiefer; Maße je Kopfbedeckung in `HAIR_CUT`) – langes Haar, Bob, Zopf fallen unter dem Rand heraus. Stirnband: ganzes
  Haar. Nackenabschluss (`napeTuck`, einmal je geladener Frisur, nicht bei `HAIR_FREE`: Bob, lang, Zopf, Zöpfe): unterhalb der
  Ohren werden die Ecken zur Halsachse gezogen – die Frisuren des Pakets hingen sonst als Lappen hinter dem Hals (der Kopf ist
  größer als am Modell, der Hals nicht). KEIN `computeVertexNormals` an den Haaren (die gepackten Normalen wurden schwarz).
  Roter Fleck im Nacken: das war die MUNDHÖHLE des Körpernetzes, die bis in den Hals reicht – `noMouth` nimmt ihre Dreiecke beim
  Laden heraus (eigenes Feld der Hauttextur unten rechts: u 0,72…0,95, v > 0,8555; nicht größer wählen, direkt darüber liegt der
  Hinterkopf). Zähne werden ausgeblendet. Stoppelfrisur (`buzz`): in die Kopfhaut gemalt (`scalpMap`, wie der Bart) – die
  Halbkugel der Formelfigur passte nicht auf den Schädel. `make-figures.py` lässt den Nacken bis 4,5 cm unter den Kragenrand
  stehen. Körper-Adressen jetzt `?v=7` (Frisuren weiter `?v=6`).
- Figur, Feinschliff (Dez. 2026, „weiter die Figuren optimieren“; `SkiBody.js`, `SkiFigure.js`): (1) Schultern – die Arme hängen
  jetzt am Schultermaß des MODELLS (`shX` = halber Abstand seiner Schultergelenke, mal Statur und Passform), nicht mehr an
  `J.shW` der Formelfigur: die war je Seite gut 3 cm breiter, die Figur sah aus wie mit Schulterpolstern. Nicht wieder
  verbreitern. (2) Haarfarbe – `hairGrey` rechnet jede Haartextur einmal zu Grau mit gleicher mittlerer Helligkeit um und
  nimmt große Flecken heraus (grobes Raster); vorher kam dieselbe Farbe je Frisur anders heraus (Blond orange, Zopf
  fleckig, Locken ein schwarzer Klumpen). Getönt wird danach mit `hairC × 2,1`. (3) Augenfarbe – `eyeMap` färbt die
  rotbraune Iris der Augentextur um (wie bei der Formelfigur aus Haut, Haar und Jacke gewürfelt; `o.eyeCol` gibt sie vor).
  (4) Locken zählen zu `HAIR_FREE` – der Nackenabschluss riss ihnen einen Zipfel heraus. (5) Handschuhe: Stulpe als
  gedrehtes Profil mit rundem Rand ÜBER dem Ärmelende (dessen Kante ist ausgefranst – schmaler geht nicht), Faust mit
  Fingerwülsten (`CUFF_GEO`, `FIST_GEO`, geteilt), runder Stockgriff; der Stockschaft endet im Griff (ragte als graue
  Schraube aus der Hand).
- Mimik (Dez. 2026, Wunsch: „Gesicht muss mehr Spaß haben“; `faceMorphs` in `SkiBody.js`): drei Morph-Ziele an Haut, Brauen
  und Wimpern des Körpermodells, einmal je geladenem Modell aus der Lage von Zähnen (Mund) und Augäpfeln gerechnet –
  0 Lächeln (Mundwinkel hoch und breit, Wangen, Unterlid), 1 Autsch (Mundwinkel hinunter, Brauen zusammen, Augen zu),
  2 Lidschlag (die Brauen sind davon ausgenommen, sonst rutschten sie aufs Auge), 3 Mund auf (siehe nächster Absatz). `ud.face(t, { smile, ouch })` je Bild: läuft weich nach,
  blinzelt von selbst alle zwei bis fünf Sekunden. `SkiRun.js` ruft es neben `setWind`: im Stand 0,45, mit Tempo und auf
  der Kante mehr, im Sprung und beim Power Carve 1,1, bei Sturz Autsch; der Editor lächelt und blinzelt. Ohne Aufruf
  bleibt ein leichtes Lächeln (0,5). Prüfen: `ski().__mesh()` → `userData.bodyModel` → `morphTargetInfluences`.
- Offenes Lachen (Dez. 2026, Wunsch: „stärker und großer Schritt zum Mund“): Morph-Ziel 3 öffnet den Mund. `lipSeam` sucht
  die offene Kante zwischen den Lippen (seit `noMouth` enden sie dort), daraus Spalthöhe, Mundbreite und welche Ecken zur
  UNTERLIPPE gehören (Suche über das Netz von der unteren Kante aus, NICHT bis in die Mundwinkel – dort hängen die Lippen
  zusammen, die Suche lief sonst in die Oberlippe; und der Rand des Suchfelds darf nicht als Kante zählen). Unterlippe und
  Kinn sinken um `JAW`, die Oberlippe hebt sich. Zähne (`teethMorph`): wieder sichtbar, jeder Zahn ist ein eigenes Stück –
  untere fahren mit dem Kiefer, obere kommen etwas herunter; dahinter eine dunkle Scheibe am Kopfknochen (`MOUTH_GEO`,
  Matrix wie bei den Haaren: Ruhelage⁻¹ · Maßstab `S`), sonst sieht man durch den Mund in den Kopf. Keine Zunge.
  `ud.face` öffnet von selbst: ab Lächeln 0,55 bis 1,05 ganz, beim Autsch zum Schrei (`open` gibt es vor). Das Lächeln
  selbst ist rund ein Drittel kräftiger. Fahren: Stand 0,55 (zu), mit Tempo und Kante bis über 1, Sprung/Power Carve 1,15.
  Nachtrag („verbessern“): Zähne in der Höhe ×1,32 gestreckt (am Modell nur 9 mm), Zunge (`TONGUE_GEO`, fährt zu 60 % mit
  dem Kiefer und mit ihm zurück – sonst sticht sie durch die unteren Zähne), der Mund öffnet als Bogen (Profil
  `1 − (x/Breite)^2,4`, knapp vor den Mundwinkeln auf null – bis ganz hinaus gab es Zacken), Mundwinkel weniger hoch und
  dafür breiter (vorher ein V), Oberlippe hebt sich nur 3 mm (mehr zeigte dunkles Zahnfleisch). `ud.faceRaw(a, b, c, d)`
  setzt die vier Einflüsse direkt (für Standbilder).
- Nacken, Nachtrag (Dez. 2026, „hintere Schädelgrube schließt nicht mit den Haaren ab“; `napeTuck`, `NAPE` in `SkiBody.js`): die
  Kurzfrisuren enden hinten als SPITZE – links und rechts davon lag über dem Kragen der Hals frei. Jetzt wird im Nacken als Ellipse
  eingezogen (in der Tiefe an den Hals, in der Breite fast Nackenbreite; als Kreis lief alles zum Zipfel zusammen) und der Ansatz
  nach unten gezogen, seitlich mehr als in der Mitte (`base`, `drop`) – er läuft waagrecht auf dem Kragen aus. `drop` 0,035 war
  zu viel (zwei Lappen wie ein Vokuhila). Dazu ist die Kopfhaut unter jeder Modell-Frisur in Haarfarbe gemalt (`scalpMap(…, under)`,
  Ansatz hinten tiefer) – wo das Haar dünn aufliegt, scheint keine Haut durch. Prüfen: Rückansicht mit Jacke UND T-Shirt.
- Querstopp und Anschieben (Dez. 2026, „Bewegungen beim Skifahren verbessern“; `stopS`, `stopSide`, `pushK` in `SkiRun.js`): wer aus
  dem Tempo (über 4,5) bremst und hält, stellt die Ski gut 70° quer (`STOP_YAW`), lehnt sich gegen die Fahrt in den Hang, Oberkörper
  und Blick bleiben in Fahrtrichtung, kräftige Schneefahne nach vorn; der Pflug bleibt für langsames Bremsen. Seite = letzte Kurve.
  REINE Darstellung – gebremst wird wie bisher, `th` bleibt. Unter Schritttempo dreht die Figur zurück. Anschieben: aus dem Stand
  mit „vorwärts“ stößt sie sich mit beiden Stöcken ab (Doppelstockschub), statt sofort in der Hocke zu sitzen; die Hocke kommt
  erst mit dem Tempo (`tk` = Hocke ohne Anschieben – im Block „FAHREN“ `tk` statt `tuckS` verwenden).
- Mützen und Brillen als Modelle (Dez. 2026, Wunsch: „verschiedene Mützen, Sonnenbrillen und co"; `HATS`, `SPECS` in
  `SkiOutfits.js`, Formen in `SkiHeadgear.js`): wie die Oberteile feste Stücke erfundener Hersteller. `makeBeanie` kennt
  `o.hatStyle` – `slouch` (lang, Zipfel hängt), `fisher` (kurz, hoher Umschlag, sitzt über den Ohren), `flap` (Ohrenklappen mit
  Kordel und Quaste), `rings` (geringelt); `head: 'trucker'` = Kappe (`makeCap`: Krone vorn in Hauptfarbe, hinten Netz, gebogener
  Schirm, Aufnäher). `makeShades` kennt `o.shadeStyle` – `aviator` (Tropfengläser, dünnes Metall, Doppelsteg), `round`, `shield`
  (eine gebogene verspiegelte Scheibe), sonst die kräftige Fassung. Dazu zwei Helme und zwei Skibrillen in anderen Farben.
  Auswahl: `sel.hat` / `sel.specs` im Outfit-Speicher (`null` = wie das Kopfteil des Outfits), `composeOutfit` legt sie über das
  Kopfteil, `selectionKey` enthält sie; ein ganzes Outfit (`presetSelection`) und ein Kopf-Set setzen beide zurück. Editor:
  Schritt „Kopf" mit drei Blöcken (Mützen/Kappen/Helme, Brillen, Sets aus den Outfits). Ein neues Stück = ein Eintrag.
- Modelle packen (Dez. 2026, Wunsch: „nicht zu viel Speicher“): nach JEDEM `make-figures.py` für Körper oder Frisuren
  `node tools/pack-figures.mjs public/figures/skier.glb public/figures/skier_f.glb` (bzw. die `hair*.glb`) laufen lassen –
  Normalen, UVs und Gewichte als kleine Ganzzahlen plus Meshopt-Kompression: je Körper 3,8 → 1,25 MB, weniger
  Grafikspeicher. Die ORTE der Ecken bleiben Gleitkomma in Metern (Flattern, Muster und Aufdruck rechnen damit – nicht
  mitquantisieren). `SkiBody.js` lädt über `gltfLoader()` mit `setMeshoptDecoder`; ohne den Entpacker lädt nichts.
  Adressen jetzt `?v=6`. T-Shirt und Hemd enden höher als die Jacken (`hemUp`) und sitzen lockerer, Halsausschnitt
  enger (`neck` darf negativ sein = über dem Halsansatz). Die `boss_*.glb` sind nicht gepackt (werden nicht mehr geladen).
- Mützen, Stirnband, Sonnenbrille (`makeBeanie`, `makeHeadband`, `makeShades` in `SkiHeadgear.js`): Strickmütze als
  gedrehtes Profil mit Rippenstrick-Textur, umgeschlagenem Rand, Etikett, zotteligem Bommel; Sonnenbrille mit kräftiger
  Fassung (ausgezogene Form), Verlaufsgläsern, Bügeln. Die Schirmmütze von 1935 ist noch die alte.
- Helm und Skibrille (`SkiHeadgear.js`, Dez. 2026 – die alten Kugelsegmente fand der Nutzer „überhaupt nicht gut"): Helm =
  geformte Schale (hoher Stirnausschnitt, Schirmkante, unter der Kopfmitte gerade über die Ohren hinunter – als Kugel zog
  sie sich ein und die Ohrpolster hingen wie Kopfhörer heraus), Dekor von OBEN aufgelegt (Mittelbahn, Lüftungsschlitze,
  Markenzeichen), Ohrpolster, Kinnriemen, Verstellrad. Brille = zylindrische Scheibe mit Nasenausschnitt, Farbverlauf und
  gespiegeltem Bergkamm als Eigenlicht, Rahmen, breites Band mit Markenschrift (liegt außen um den Helm).
- Ski-Vorteile und Wachs (Dez. 2026): `SKI_TYPES` tragen `stats` (Wendigkeit, Tempo, Tiefschnee, Kantengriff, 1…5 – nur
  Anzeige), `best` (wofür er taugt) und `glide` (Riesenslalom 1,06, Slalom 0,97). `WAXES` (Universal, Pulver, Renn):
  frisch gewachst sinken Reibung und Luftwiderstand um `glide` (Piste) bzw. `powder` (Neuschnee), die Wirkung lässt über
  `life` Meter nach, abgefahren bremst der Belag 5 %. `getWax`/`setWax`/`addWaxWear`, Speicher `wax: { id, m }`; `SkiRun.js`
  rechnet `gl` in Reibung und Widerstand und schreibt die Meter alle 250 m. Gewachst wird in der Garderobe (Schritt „Ski").
- Trick-Kamera: ENTFERNT (Dez. 2026, Urteil des Nutzers: „Perspektivwechsel bei Sprüngen weg, das ist dumm"). Bei Sprüngen
  und Tricks bleibt die gewählte Kamera. Nicht wieder einführen.
- Hüpfer und Tricks, Nachtrag (Dez. 2026, Urteil des Nutzers: „Sprünge zu hoch, verstehe nicht, wie man Tricks auslöst“): der
  Hüpfer ist flach (`gvy + 2,2`, rund 0,27 s Luft, bezogen auf den Hang – absolut gerechnet flog man am Steilhang weit), der
  Auftrieb an Kanten nur noch 0,3. Der Trick wird beim ANTIPPEN gewählt und läuft von selbst ab (`jump.force`): A oder D
  gehalten = Shifty, W gehalten = Spread Eagle (am Handy: eine Seitentaste halten und die andere antippen bzw. Bild halten und
  beide antippen). Im Hüpfer erst zu drücken war zu kurz. Grab geht nur bei längeren Hüpfern an Kanten (S in der Luft). Der
  folgende Absatz nennt noch die alten Werte.
- Kleine Kanten, Hüpfer, kleine Tricks (Dez. 2026, Wunsch: „auch kleinere Kanten sollen bei höherem Tempo zum Sprung führen, kleine
  Tricks während der Fahrt“; Höhen-Abschnitt in `stepSki`, `takeOff`, `land`): die Abhebeschwelle sinkt mit dem Tempo (0,6 → 0,12
  ab rund 13 Einheiten/s), dazu ein kleiner Auftrieb. „Bremsen“ kurz antippen (unter 0,2 s, `brT`, `hopNow`) = Hüpfer aus den Knien.
  Jeder Sprung ohne `tricks` ist `jump.mini`: links/rechts = Shifty (Ski quer, Oberkörper bleibt), Bremsen = Grab, „vorwärts“ =
  Spread Eagle – kleine Punkte, nie ein Sturz. Es zählt nur, was NACH dem Absprung gedrückt wird (`jump.held`), sonst gäbe jeder
  Hüpfer im Schuss einen Spread Eagle. Ein Hüpfer bricht den Power Carve nicht ab. ACHTUNG beim Prüfen: `setInput` MISCHT die
  Eingaben (Object.assign) – nicht Gedrücktes ausdrücklich auf `false` setzen.
- Power Carve, Nachtrag (Dez. 2026, Urteil des Nutzers: „fängt zu spät an, der Arm soll wirklich weit raus“): löst schon nach
  0,4 s aus (`carveS` > 0,42, Lenkung > 0,45, Tempo > 6). Der Innenarm bleibt GESTRECKT und wird weit zur Seite abgespreizt –
  geregelt wird nicht mehr der Ellbogen, sondern der Abspreizwinkel (`pcBend`, 0,55…2,4), bis die Hand den Schnee streift; der
  Außenarm geht als Gegengewicht vor und hoch, das Innenbein beugt tiefer. Der folgende Absatz beschreibt den alten Stand.
- Kleinste Wackler (`mi`, `m1…m3`, `jolt` in `poseSkier`): feines schnelles Zittern von Ski, Knien und Händen mit dem Tempo, dazu
  alle ein bis drei Sekunden ein kleiner Ruck, den der Körper abfängt (ein Arm zuckt hinaus, ein Knie gibt nach). Reine Darstellung.
- Kopfgröße (Dez. 2026: „Kopfbedeckungen alle etwas zu groß“): Kopfgruppe 0,87 statt 0,9, Helm/Mütze/Kappe zusätzlich um `HAT_K`
  (0,93, `SkiHeadgear.js`) kleiner, der Schädel darunter entsprechend knapper (`cov` in `SkiBody.js`). Nicht wieder vergrößern.
- Power Carve (`pcT`, `pcS`, `handDust` in `SkiRun.js`): gut eine Sekunde sauber und schnell auf der Kante (`carveS` > 0,55,
  kräftig gelenkt, über 7,5 Einheiten/s, nicht in der Hocke, nicht gebremst) → die Figur legt sich tiefer, der INNENARM geht
  seitlich hinunter, die Hand schleift im Schnee, der Stock liegt flach nach hinten. Der Ellbogen wird je Bild so weit
  gebeugt (`pcBend`, geregelt über den gemessenen Abstand Hand–Schnee `pcGap`), dass die Hand die Oberfläche gerade streift –
  fest gestreckt tauchte sie bis 28 cm ein. An der Hand eine kleine flache Schneefahne (aus dem Staub-Vorrat), je 25 m zehn
  Punkte, das HUD zeigt „Power Carve · <Radius> m". `ud.hands` (SkiFigure) nennt die beiden Hände. Prüfen: `__state().pc`, `.pcGap`.
  Figur (engerer Bildwinkel), bleibt nach der Landung einen Augenblick und fährt zurück. Nicht in der Ich-Sicht/Halfpipe.
- Ankunft ohne Büro (Dez. 2026, Wunsch des Nutzers): die Einstellung mit der Betriebsleitung als Figur im Büro entfällt
  (`cineCtx` gibt `boss: null`); gesprochen wird nur noch über die Sprecherkarte mit dem Comic-Porträt (drei Absätze,
  `lines3`). `Boss3D.js` und die `boss_*.glb` liegen noch im Repo, werden aber nicht mehr geladen. Nicht wieder einführen.
- Editor-Ablauf (Dez. 2026 neu geordnet): Person (Mann/Frau, Größe, Statur, Haut) → Gesicht → Stil → Kopf → Oberteil →
  Hose → Schuhe → Ski (Bauart mit Kennwert-Balken, Wachs, Marke, Dekor) → Sport. Besuchte Schritte tragen einen Haken
  (`seen`), Einzelteile der Klassiker-Outfits (`retro: true`) erscheinen erst über „Klassiker zeigen".
- Figuren-Editor (Dez. 2026, `components/menu/Wardrobe.jsx` + `Wardrobe.css`, Wunsch: „sukzessives Menü mit Zoom, fancy
  im Rampenlicht"): bildfüllend über dem Menü (`wd-root`), die Figur steht auf einem Podest im Scheinwerferlicht
  (`buildStage`: Spot mit Schatten, zwei farbige Gegenlichter, sichtbare Lichtkegel, Staub), rechts – am Handy unten –
  das Feld mit neun Schritten (`STEPS`: Stil, Körper, Gesicht, Kopf, Oberteil, Hose, Schuhe, Ski, Sport). Je Schritt
  fährt die Kamera an das Körperteil (`cam`: Blickhöhe, Abstand, Drehung der Figur); Ziehen dreht, Rad/zwei Finger
  zoomen. Die Kamera ist per `setViewOffset` auf die freie Fläche neben bzw. über dem Feld gemittelt. Im Schritt
  „Gesicht" nimmt die Figur Helm und Brille ab. Eine neue Figur wird erst gezeigt, wenn ihr Körpermodell da ist (kein
  Aufblitzen der Formelfigur). Die Bühne läuft in `runStage` außerhalb der Komponente (die Lint-Regeln von React 19
  verbieten `performance.now` und Refs im Rendern); was zu zeigen ist, steht in `viewRef`. Neue Auswahl = Feld im
  passenden Schritt, gespeichert wie bisher im Outfit-Speicher.
- Bekleidungsmarke und „ohne Kopfbedeckung": `CLOTH_BRANDS`, `getLabel`/`setLabel` (Speicher `label`; `null` = Marke des
  Oberteils) – erfundene Namen wie bei den Ski. `body.hat === false` setzt bei Alpin `head: 'none'` (Skibrille entfällt).
  Neue Frisuren in `BODY.hairStyles`: `short2`, `fringe`, `side`, `bob2`.
- Gäste (`makeSkier` in `Vehicles3D.js`, Dez. 2026 neu – Wunsch: „die anderen Gäste angehen“): alle Formen geteilt in `GUEST_GEO`
  (einmal angelegt). Kleinerer Kopf mit Hals, Rumpf als gedrehtes Profil (Hüfte, Taille, Brust, Schultern), Hosenbein mit Knie,
  Skischuh mit Schaft und Sohle, Ärmel mit Bündchen und Handschuh. Je Gast gewürfelt: Zweitfarbe der Jacke (Saum, Brustbahn,
  Kragen, Bündchen), Handschuh-, Schuh-, Ski- und Haarfarbe, unter der Mütze manchmal ein Pferdeschwanz; Helm mit Schirmkante,
  Brille mit gebogenem Rahmen und Glas, Stöcke mit Teller und Griff. Gelenkpunkte und `userData` sind die alten (Lift, Rodeln,
  Snowboard, Skilehrer-Weste bauen darauf), und `bakeFigure` macht daraus weiter dieselbe Zahl an Netzen je Figur.
- Fußgänger (`makeWalker` in `Vehicles3D.js`, Dez. 2026 neu): Ankommende an den Parkplätzen und Flanierende im Ort, im Stil der Gäste
  (`GUEST_GEO` mit, dazu `WALK_GEO`): Parka bis über die Hüfte mit Taschen und Reißverschluss, Jeans, Winterstiefel, Mütze/Stirnband/
  Kapuze mit Fellrand, manchmal Schal oder Umhängetasche. Beine und Arme sind GRUPPEN mit Drehpunkt an Hüfte bzw. Schulter (vorher
  drehten die Beine um ihre Mitte); die Szene schwingt `legL/legR` und `armL/armR` beim Gehen. `userData.cols` für die Fernfigur.
- Outfits: `SkiOutfits.js` – je Outfit ein Satz Farben und Formschalter (Kopfbedeckung, Brille, Jacke/Pullover/
  Einteiler, Streifen, Rucksack, Passform `fit`), jedes mit Jahreszahl von heute bis 1935. Die Teile sind einzeln
  kombinierbar: `SLOTS` (Kopf, Oberteil, Hose, Schuhe, Ski) nennt je Teil die Felder, die es mitbringt;
  `composeOutfit(auswahl)` setzt daraus das Outfit zusammen, das `makePlayerSkier` baut. Gewählt wird im Hauptmenü
  unter „Fahrer" (`Wardrobe.jsx`: ganze Outfits und Einzelteile, drehende Vorschau), gespeichert als JSON in
  `localStorage['mt.outfit']` bzw. je Konto `mt.outfit:<Name>`. Ein neues Outfit ist nur ein weiterer Eintrag in
  `OUTFITS`. Für die Ski gibt es zusätzlich `SKI_BRANDS` (bekannte Hersteller in ihren typischen Farben – nur der
  Name als Schrift, keine Logos oder nachgebauten Dekore).
- Marken (Dez. 2026): KEINE echten Markennamen mehr – `SKI_BRANDS` und die Bekleidungsmarken der Outfits (`LABELS`:
  `brand` für Kleidung, `skiBrand` für den Ski) sind erfundene, an bekannte Hersteller angelehnte Namen („Atomik",
  „Völkel", „Bognar" …). Die Ids der Skimarken sind die alten geblieben (gespeicherte Auswahl). Neue Marken ebenso
  abwandeln, keine Logos.
- Körper (`BODY`, `getBody`/`setBody`, im Outfit-Speicher unter `body`): Größe, Statur, Hautton, Frisur (kurz, Stoppeln,
  kinnlang, lang, Pferdeschwanz, Zöpfe, Locken, Glatze), Haarfarbe (`null` = wie das Kopfteil) und Bart – gilt in jeder
  Sportart. `composeOutfit(…, body)` mischt die Felder ins Outfit (`height`, `build`, `skin`, `hairStyle`, `beard`),
  `selectionKey` enthält sie. In `SkiFigure.js` hängt alles am Rumpf in `trunk` (wird mit `bw` breiter), Arme und Beine
  über `limbW`; der Kopf bleibt gleich groß. Frisuren schauen unter Helm und Mütze hervor (Block „Frisur und Bart").
- Ski (`skiGeo`, `skiTopSheet` in `SkiFigure.js`): eine geteilte Form mit Taille und aufgebogener runder Schaufel, drei
  Flächengruppen (Oberseite, Wangen, Belag); die Oberseite trägt ein gezeichnetes Dekor mit dem Markennamen (je
  Farb-/Markenkombination eine Zeichenfläche, zwischengespeichert). Der Ski hat deshalb ein Material-FELD.
- Sportarten: `SPORTS` und `SPORT_OUTFITS` in `SkiOutfits.js`. Alpin ist die frei kombinierbare Garderobe; für
  Langlauf, Eishockey und Gleitschirm gibt es je eine Handvoll ganzer Ausrüstungen (`gear`: schmale Ski und lange
  Stöcke, Gewehr `rifle`, Gitter `eyes: 'cage'`, Gurtzeug). Die Wahl je Sportart liegt im selben Speicher
  (`sport_<id>`, `getSportChoice`/`setSportChoice`); `composeOutfit(auswahl, sportart)` liefert das Outfit. Im Spiel
  zieht sich die Figur selbst um (`dress` in `SkiRun.js`): Loipe und Schießstand = Langlauf, Eisbahn = Eishockey,
  Flug = Gleitschirm, sonst Alpin – zurück zu Alpin erst nach gut zwei Sekunden, damit es am Loipenrand nicht flackert.
- Erster Besuch: hat das Konto noch keine Auswahl (`hasChosenOutfit`), zeigt das Hauptmenü zuerst nur die
  Garderobe mit Begrüßung; erst nach „los geht's" erscheinen die Reiter.
- Anleitung: `components/menu/Guide.jsx` – drei Blätter (Ablauf, Bedienung, Installation als App auf iPhone/iPad
  und Android; das eigene Gerät steht vorn). Beim allerersten Besuch kommt sie VOR der Garderobe (`hasSeenGuide`
  in `guideSeen.js`, gemerkt in `localStorage['mt.guideSeen']` bzw. je Konto), danach liegt sie im Menü unter
  „Anleitung" (am Handy „?"). Ändert sich Ablauf oder Bedienung, die Texte dort nachziehen.
- Stoff im Fahrtwind: `userData.setWind(tempo 0…1, t)` lässt weite Teile flattern (Maßstab von Jacke und
  Hosenbeinen, dazu ein Jackenschoß), normale leicht, enge (`fit: 'tight'`, Einteiler) gar nicht.
- Kameraperspektiven (`CAMS` in `SkiRun.js`, Taste C bzw. Knopf „Kamera" im HUD, gemerkt in
  `localStorage['mt.skiCam']`): nah, weit, tief (dicht am Boden, mehr Bildwinkel und Schräglage) und Ich-Sicht. Sie
  gelten für alles, was man selbst fährt oder fliegt (Ski, Auto, Skidoo, Raupe, Heli, Gleitschirm); `CAM_F` skaliert
  Abstand und Höhe, die Ich-Sicht hat je Zweig einen eigenen Abschnitt in `stepCamera` (beim Skifahren wird die Figur
  dafür ausgeblendet). Die Verfolgerkamera schwebt leicht wie von Hand geführt.
- Fahrhaltung mit kleinen Unsicherheiten (`un`, `w1…w3` in `poseSkier`): Arme rudern leicht, Knie und Oberkörper
  gleichen aus – mit Tempo, Kurve und Tiefschnee mehr, in der Hocke weniger. Reine Darstellung, die Physik bleibt.
- Fahrhaltung (Dez. 2026 neu, Block „FAHREN" in `poseSkier`, Zustand `dyn`): die Haltung folgt dem, was der Körper
  erlebt – Schwungdruck `gF` (Tempo × Kurve), kurzes Innenbein/langes Außenbein, Innenski läuft vor (`swingL/R`),
  Beine federn Bodenwellen ab (`bump`), Bremsen/Antritt kippen den Oberkörper (`acc`), Rumpf und Arme schwingen als
  Federn nach, beim Umkanten setzt die Innenhand den Stock (`plant`; dafür `armXR`, `elbowR`, `poleR` in `setPose`),
  der Kopf schaut in die Kurve (`look`). Im Stand steht die Figur locker. INNEN ist bei Schräglage > 0 das Bein bei −x
  (`L`) – der alte Code beugte das falsche. Die Kniebeuge ist gedeckelt (`cap`), sonst sitzt die Figur als Kugel da.
- Stoff (`setWind(tempo, t, dyn)` in `SkiFigure.js`): Jacke und Hose blähen sich nach HINTEN (Maßstab + Versatz, vorn
  bleibt der Stoff am Körper), flattern in Böen und mit dem Tempo schneller. Loses (`swing`: zweigliedriger Jackenschoß,
  Kapuze, Pferdeschwanz, Zöpfe) sind gedämpfte Pendel – Wind legt sie nach hinten, in der Kurve schwingen sie aus.
- Schneestaub (`stepDust`, `burstDust`): flach und seitlich aus der Kante, kaum nach oben, kleinere Punkte – der Nutzer
  fand die alte Fahne zu hoch. Nicht wieder anheben.
- Carving (Dez. 2026, Block „CARVING" in `SkiRun.js`, Skitypen `SKI_TYPES` in `SkiOutfits.js`, Wahl in der Garderobe
  unter „Skityp", gespeichert als `skiType` im Outfit-Speicher): jeder Ski hat einen Taillierungsradius `r` (Slalom
  12 m, Allround 15, Freeride 19, Riesenslalom 24). Aus Tempo und Drehrate ergibt sich der gefahrene Bogen; liegt er
  zwischen dem halben und dem 1,7-fachen Radius, wird geschnitten (`carveS`: kaum Tempoverlust, tiefere Schräglage,
  zwei feine Linien, wenig Staub). Enger = Rutschen (`skidS`: bremst, staubt, breite Spur, Ski quer), viel weiter bei
  hohem Tempo = unruhig (`flutS`). Wie eng man überhaupt drehen kann, ändert sich nur über `agile` (±10 %) – die
  Rennstrecke ist darauf abgestimmt, das nicht stärker spreizen. Freeride schwimmt im Tiefschnee auf (`float`), greift
  auf der Piste schlechter (`grip`). Das HUD zeigt „Carving · <Radius> m" bzw. warum es nicht schneidet. Maßstab:
  1 Einheit = 10/6 m (`M_U`). Das Skimodell wird je Typ nur skaliert (`skiLen`, `skiWide`).
- Wer steht, bleibt stehen (auch am Hang) – los geht es erst mit „vorwärts".
- Fahrgefühl: Schräglage und Kniebeuge wachsen mit dem Tempo, beim Kantenwechsel entlastet die Figur kurz
  (`hop`), nach Sprüngen federt sie ab und wirft eine Schneewolke (`burstDust`). Die Kamera weitet mit dem Tempo
  den Bildwinkel, legt sich in die Kurve und rüttelt bei hoher Fahrt leicht. Hinter den Skiern bleiben Spuren
  (`stepTrail`, ein Band der letzten Meter).
- Anlagen (`skiRunAt` in der Szene liefert Art, Lage längs/quer und Achse): Kicker und Funpark sind glatte
  Schneeformen AUF der Piste (`PARK`, `parkShape`, `makeParkSnow` in `Scene3D.js`): Tischsprünge mit Anlauf,
  Tisch und Landehang, blaue Absprungkante, zum Rand hin durchsichtig auslaufend. Sie verändern das Gelände NICHT
  (ein Stützpunkt je Kachel ergab nur Zackenhaufen) und unterbrechen das Pistenband nicht – nur die Halfpipe
  ersetzt es durch ihre Schale. `parkHeight` ist zugleich die Fahrfläche für Spielfigur (`skiSurfaceAt`) und Gäste;
  der Sprung ergibt sich aus der Fahrphysik. Die Lichtkegel der Anlagen-Strahler sind nur ein Hauch (`isFlood`). Halfpipe: gefahren wird auf der SCHALE (`skiSurfaceAt`, dieselbe
  Formel wie bei den Gästen), nicht in der tieferen Mulde; in der Rinne gibt es etwas Schwung dazu, an der Kante
  geht es hoch, die Fahrtrichtung wird an der Pipe-Achse gespiegelt, und die Figur treibt in der Luft zurück in
  die Wand und talwärts. Die Kamera steht dort über der Rinne und schaut sie hinunter (nie hinter dem
  Startbanner). Rennstrecke: Zeitnahme vom ersten bis zum letzten Tor, Bestzeit je Strecke (nur für die Sitzung).
  Anlagen belegen Bauplatz, blockieren den Fahrer aber nicht. Das Tempo `v` gilt entlang der Oberfläche
  (`hCos`), sonst stimmt am Steilhang nichts.
- Tricks (`takeOff`/`land`): in der Luft drehen links/rechts die Figur, „vorwärts" ist der Salto vorwärts,
  Bremsen der Salto rückwärts – frei mischbar, die Fahrtrichtung bleibt. Nur bei echten Sprüngen (auf einer
  Anlage oder mit kräftigem Absprung). Gelandet wird sauber, wenn auf halbe Drehungen bzw. ganze Salti
  ausgedreht ist – dann gibt es Namen und Punkte (Pipe ×1,5), sonst einen Sturz (`crashT`).
- Einkehr: nahe einem Gastro-Gebäude (`HUT_NAMES`) bietet das HUD „Einkehren" an (`toggleHut`): Ski geschultert,
  die Kamera kreist langsam um die Stelle, Blick durch Ziehen drehbar. Dazu zwei Stammtisch-Spiele im HUD (`HutGames`
  in `World3D.jsx`): „17 und 4" gegen den Wirt, Nageln (Zeiger pendelt, in der Mitte zuschlagen, drei Schläge)
  und Darts (Fadenkreuz wandert über die Scheibe, drei Pfeile; `dartScore` wertet nach echter Scheibe).
  Gespielt wird um Punkte (`skiAddScore`). Solange ein Spiel läuft, liegt die gezeichnete Stube dahinter (`HutScene`: SVG mit
  CSS-Bewegung – Feuer im Ofen, Schneefall und Sessel vor dem Fenster, pendelnde Lampe, Uhr, dampfende Krüge).
- Ton: `SkiSound.js` erzeugt alles aus Rauschen und Summern (Fahrtwind, Kanten, Liftsurren, Landung), keine
  Dateien. Motoren der selbst gefahrenen Fahrzeuge ebenso (`MOTORS`: Auto, Skidoo, Raupe als tuckernder Diesel; Heli =
  von den Rotorblättern zerhacktes Rauschen plus Turbinenpfeifen) – `SkiRun.js` gibt je Bild `motor: { kind, v, gas, air }` mit. Start erst aus einer Eingabe heraus; „Ton an/aus" im HUD, gespeichert in `localStorage['mt.skiSound']`.
- Lift: nahe einer Talstation bietet das HUD die Bergfahrt an. Die Figur wartet auf das nächste Fahrzeug der
  Anlage (`model.carriers`, Platz über `model.seatPos` wie bei den Gästen) und fährt wirklich mit – aber nur
  in eine fahrende Anlage (im Bau stehen die Fahrzeuge still und sind gestaucht). `skiRun.step` läuft in der
  Szene NACH den Anlagen-Updates und rechnet mit `updateWorldMatrix`, sonst hängt man eine Bildlänge hinter
  der Kabine. Kabine: Kamera auf dem Platz vorn in der Mitte (Nahebene 0.05), Blick durch Ziehen drehbar;
  die Kabinen sind massiv, deshalb hängt `fitCabin` für die Fahrt Decke, Lichtband und Fensterrahmen hinein,
  und die Szene blendet die Mitfahrer dieser Kabine aus (`skiRun.cabinCar()`). Sessel: die
  Figur sitzt (`sit`), Kamera dicht dahinter, rundherum schwenkbar. Schlepp-/Tellerlift: die Figur steht im
  Schnee; `placeTow` zeichnet beim Schlepplift Bügel und Zugseil, beim Tellerlift Teller und Stange. Anlagen ohne Fahrzeuge oder im Bau: Ersatzfahrt am Hang
  entlang. Oben steht man neben der Bergstation (`arrive`) und entscheidet selbst, wohin es geht.
- Prüfen ohne flüssiges Bild: `window.__mtCam.ski()` liefert das Modul; `start(x, z)`, `setInput` und
  `step(1/60, t)` in einer Schleife spulen die Fahrt vor, `__state()` zeigt Ort und Tempo. `__mtCam.buildLift(art,
  ax, az, bx, bz)` stellt ohne Dialog und Bauzeit einen Lift hin, `__mtCam.place(art, gx, gy)` ein Gebäude oder
  eine Anlage (Anlagen brauchen eine extrabreite Piste: `route.width = 'xwide'`). Die Fahrzeuge bewegen sich nur in echten Bildern.

## Seile, Stützen, Mitfahrt (Dez. 2026)
- **Nie in den Boden:** `liftSamples` (Szene) tastet die Trasse dicht ab und gibt in `samples.hi` den höchsten Boden quer
  über die Fahrspur mit; `trackGroundMax` (`Buildings3D.js`) liest daraus Abschnitte. In `makeLift` wird das FERTIGE Seil
  (gerade Felder + Durchhang) gegen den Mindestabstand geprüft; wo er fehlt, kommt dort eine Stütze hin oder die nächste
  wird höher (Schleife nach `hang()`), zuletzt eine harte Untergrenze. Pendelbahn und 3S-Bahn nutzen denselben Höchstwert.
  Wer eine neue Bahn-Art baut, nimmt `trackGroundMax` statt eines einzelnen Messwerts.
- **Stützen:** Rundrohrmast mit Fundament, Querjoch, Rollenbatterien, Laufstegen, Leiter; alle Stützen einer Bahn sind je
  Material EIN Netz (`MAST_MATS`, `put` im Block „STÜTZEN"). Stützen stehen an `mastTops` (nicht mehr gleichmäßig verteilt).
- **Schlepp-/Tellerlift:** die Szene gibt `groundFn` mit (`liftOpts`). `seatPos` setzt die Fahrer auf den Boden, der Bügel
  (`userData.tow`) zieht sich je Bild auf die passende Länge aus und ist leer eingezogen.
- **Pendelbahn selbst fahren:** die Kabine steht planmäßig in der Station (`atStation`) – `stepRide` wartet darauf, statt
  die Anlage für „im Bau" zu halten. Große Kabinen melden `userData.cabinBox`; `fitBigCabin` baut daraus den Innenraum.
- **Cockpits** (`Cockpit3D.js`): in der Ich-Sicht wird das Fahrzeugmodell ausgeblendet (`setCockpit`) und ein Cockpit vor
  die Kamera gehängt (Heli, Skidoo, Auto, Raupe). Alles liegt jenseits der Nahebene 0,5 – nicht näher bauen.
  Instrumente sind gezeichnete Skalen (`dialTex`) mit Zeigern, Bildschirme eine Zeichenfläche (`canvasTex`, bei der
  Raupe zeigt sie Schild/Fräse/Licht und wird nur bei Änderung neu gemalt). `update(camera, dt, {...})` stellt alles.
- **Arbeitsgeräte der Raupe** (`catCtl` in `SkiRun.js`, Tasten Q / E / L, im HUD `CatPad`): Schild oben = nimmt keinen
  Schnee auf und legt keinen ab, Fräse aus = es wird nicht gewalzt und keine Spur gelegt; beides macht die Raupe etwas
  schneller. Licht schaltet die Arbeitsscheinwerfer auch am Tag. Im Cockpit hebt sich das Schild sichtbar; das
  Außenmodell ist verschmolzen und bewegt sein Schild nicht.
- **Pendelbahn-Stützen:** Fachwerktürme (unten breit, Verbände je Feld, Kopfbühne, Joch mit Seilschuh je Fahrbahn,
  Leiter), je Material ein Netz – Block „Fachwerkturm" in `makeAerialTram`.
- **Betriebsgebäude** (Dez. 2026): Raupengarage, Parkhaus (`makeParkingGarage`: Decks mit Autos, Lamellen, Treppenturm,
  Rampe, Schranken), Verkaufshütten (`makeSignHut`), Klinik, Schneekanonen, Speicherseen, Disco und Therme sind ausgestattet. `bakeGroup(g)` verschmilzt die festen
  Teile je Material – was eine Textur trägt, durchsichtig ist oder `userData.keep` hat, bleibt einzeln. `dbox`, `DET`
  und `parkedCar` sind die Bausteine dafür.
- **Kassen:** `ticket` (Kiosk, ein Schalter) und `ticket_l` (Kassenhalle, vier Schalter, ab dem 2. Level). `isTicket(t)` gilt
  überall, wo nach einer Kasse gefragt wird; `built.ticket` zählt beide. Jeder Schalter braucht `TICKET_SECS` je Gast
  (`ticketDeskFree`) – sind alle besetzt, wartet der Gast vor der Kasse.
- **Halfpipe:** keine Kastenschale mehr, sondern `makePipeSnow` (Szene): glatte Schneefläche in der Ebene der Anlage, an
  beiden Enden flach auslaufend, außen durchsichtig. Maße wie die Fahrfläche in `skiSurfaceAt`. `makeHalfpipeShell`
  in `Buildings3D.js` wird nicht mehr benutzt.
- **Halfpipe, Ein- und Ausfahrt** (Dez. 2026, „bei Ein- und Ausgang nicht richtig integriert“; Block „HALFPIPE: EIN PROFIL FÜR
  ALLES“ in `Scene3D.js`): Schneeform, Mulde im Gelände und Fahrfläche (Spielfigur UND Gäste) lesen jetzt EINE Formel
  (`PIPE`, `pipeY(längs, quer, Neigung)`, `pipeWorldY`, `pipeAt`). Vorher endete die Schale bei 9,7 Kacheln, die Mulde lief
  bis 14 weiter und die Fahrfläche blendete bei 7,5…9 um – daher die Stufe. Jetzt: oben `top` tief eingeschnitten mit langer
  Rampe hinunter (`full` → `end`, reicht über die Anlagenlänge hinaus), der Boden läuft flacher als der Hang und liegt unten
  nur noch `bot` unter der Piste (höchstens 60 % des Gefälles holt er auf – `pipeLift`, sonst liefe er auf flachem Hang
  bergauf), die Wände stehen unten entsprechend höher und sinken an beiden Enden auf null; außen Böschungen. Die Schneeform
  deckt alles bis `PIPE.L`/`PIPE.W` und ist in die Ebene GESCHERT (nicht gedreht – gedreht lag sie am Ende eine halbe Kachel
  daneben). Das Gelände liegt überall knapp darunter (`SCULPT.halfpipe`). Prüfen: `__mtCam.skiSurface(x, z)`.
- **Stationen von Sessel- und Kabinenbahnen** (Dez. 2026, `buildHall` in `makeLift`): die Holzhütte (`stationHouse`) stand
  UNTER der Haube und stach mit dem Giebel hinein – sie bleibt nur noch bei Bodenliften. Jetzt: gepflasterter Bahnsteig,
  Haube auf vier Stützen mit Betonsockeln und Querträgern, Seitenschürzen mit dunklem Fensterband, Traufband in Bahnfarbe,
  Glasstirn über der Ausfahrt (liegt über dem Seil, stört die Fahrzeuge nicht), daneben ein Kommandoraum mit Flachdach,
  Geländer, Drehkreuze, Infotafel, Fahne. Geteilte Materialien `ST_…`, die Halle wird verschmolzen (`bakeGroup`).
- **Bahn-Design je Gebiet, Metall** (Dez. 2026, Wunsch: „Bahnen im Design auftunen – Metall hochwertig und von Level zu Level
  unterschiedlich“; `LIFT_LOOKS`, `setLiftLook`, `setLiftEnv`, `setLiftDay` in `Buildings3D.js`): je Level-Id eine Bauart – Metall der
  Stützen (verzinkt mit Zinkblumen, gebürsteter Edelstahl, Lack, wetterfester Stahl), Mastform (`n`: 14 rund, 8/6 gekantet,
  4 Kastenprofil – gekantete Masten sind Netze ohne Index, beim Verschmelzen wird angeglichen), Stationsdach (`shell`: Kupferpatina,
  Aluminium, Zinkblech, Lack), Tragwerk und Sesselrahmen (`frame`), Paneele, Geländer, Markierung am Mastfuß (`mark`), Zierring
  (`band`). Je Eintrag `[Farbe, Rauheit, Metallanteil, Muster, Spiegelung]`. Die Szene ruft `setLiftLook(level.id)` VOR dem ersten
  Bau; die Materialien werden dabei NEU angelegt (ein Muster lässt sich an einem Material nicht wechseln). Muster in
  `Surface3D.js`: `galv`, `brushed`, `paint`, `corten` (ändern auch die Rauheit – daher wirkt das Metall). Spiegelung: `shine(mat,
  stärke)` hängt die Umgebungskarte der Szene an (auch Kabinenlack, Anbauteile, Stahlseil, Stationsglas); `setLiftDay` dimmt sie
  mit dem Tageslicht – die Karte zeigt einen Taghimmel, ungedimmt leuchteten die Masten nachts. Die Stationsfarbe ist ohne gewählte
  Bahnfarbe die Hausfarbe des Gebiets (`CABIN_LOOKS[…].pair[0]`). Bürstmuster nicht feiner als rund 34 Striche je Einheit (190
  flimmerten als Gewebe). Ein neues Level in `LIFT_LOOKS` eintragen, sonst gilt `_default`. Pendelbahn-Türme und Zahnradbahn nutzen
  `MAST_MATS` mit. Freigestellt ansehen: Modul laden, `setLiftLook(id)`, `setLiftEnv(karte)`, `makeGondola8(a, b, null, { cabinLook: id })`.
- **Sesselhaube, 8er-Sessel, Seilabstand** (Dez. 2026, Urteil des Nutzers: „Haube von Sessel ist sehr schlecht“; `makeChairKit`,
  `makeChairlift8`, `GA` in `makeLift`): die Haube war eine Halbkugel, die über das Seil ragte. Jetzt ein Seitenriss (hinter der Lehne
  hoch, flach über die Köpfe, vorn bis vor die Knie – bleibt UNTER dem Seil), über die Sesselbreite gezogen, Enden eingerundet und
  geschlossen; getöntes Glas `LIFT.bubble` (Tönung je Gebiet: `tint` in `LIFT_LOOKS`), Bügel und Kantenrohre im Sesselrahmen. Neue Bahn
  `chair8` (8er-Sessel mit Haube, ab dem 4. Level, `LIFT_PARAMS`/`LIFT_UPKEEP`/`LIFT_SEATS`, Icon `public/icons/chair8.png` = umgefärbtes
  6er-Bild). Breite Sessel (6er, 8er) fahren mit größerem Seilabstand `GA` (halbe Sesselbreite + 0,12 statt fest 0,7) – Seile, Joch,
  Umlenkrad und Stationsbreite hängen daran; vorher liefen Berg- und Talfahrt ineinander. Neue Sesselgrößen: nichts mit 0,7 fest einbauen.
- **Baustellen** (Dez. 2026, Wunsch: „Kräne und Bauarbeiten sollen geiler sein“; `Construction3D.js`, `makeBuildSite`, eingehängt in
  `startConstruction` der Szene): eigene Gruppe in der SZENE, nicht mehr Kind des Gebäudes (das wächst über `scale.y`, die alten
  Kräne wuchsen gestaucht mit). Gittermast-Kran mit Lastspiel (am Lagerplatz aufnehmen, schwenken, Laufkatze fahren, auf Höhe des
  Rohbaus absetzen; drei Lasten im Wechsel; Blinkfeuer), Gerüst je Etage ein Netz – wächst dem Bau eine Etage voraus und wird ab
  93 % von oben abgebaut –, Bagger mit Grabspiel, Betonmischer mit drehender Trommel, Baucontainer, Silo, Bauzaun mit Tor und
  Blinkbaken, Flutlicht (`setNight`, hängt solange in `nightLit`), Arbeiter am Boden und auf dem Gerüst, Schweißfunken, ab 80 % ein
  Richtbaum. Alles Feste ist EIN Netz mit Eckfarben (`SITE_MAT`), jedes Teil steht auf seiner Geländehöhe (`ground`). Der Grundriss
  kommt aus den Ecken des Gebäudes, die über 30 % seiner Höhe liegen (mit der ganzen Hülle stand ein kleines Haus in einem
  Riesengerüst). Bahnen: große Baustelle an der Talstation, kleine (`small`) an der Bergstation. Beim Nachbauen eines Spielstands
  (`replaying`) entsteht keine. Bauzeit jetzt 12 s (Gebäude) bzw. 18 s (Bahnen). Ansehen: `__mtCam.placeSlow(art, gx, gy)`, dann
  an `__mtCam.con()` `dur` groß und `t` setzen.
- **Schnee aus der Nähe** (`SnowSurface.js`, nach GeoPeaks-Bildern): Harschplatten (`snCrust`, ein Zellmuster je Bildpunkt,
  nur nah), vereinzelte helle Eiskörner, grauer Hauch auf dünner Decke am Steilhang. Fels: Schlieren längs der Falllinie
  aus ZWEI festen Projektionen (x/Höhe und z/Höhe), nach der Hangrichtung gemischt – an der Normalen ausgerichtet verzog
  sich das Muster auf gewölbten Flächen zu Wirbeln. Dieselben Schlieren lassen den Schnee in Zungen in den Fels laufen.
- **Sprünge von Gästen finden:** `__mtCam.jumps()` schaltet ein Protokoll ein (wen der Schrittbegrenzer einfängt, Sprünge im
  Lift). `fastForward` stellt die Uhr jetzt mit vor. Kursteilnehmer holen nur noch mit begrenztem Tempo auf (`catchUp`) –
  ein Satz nach vorn ließ sie quer über den Hang fliegen.

## Bahnen abreißen, Flutlicht, Lawinenverbauung, Gipfelplattform, Heli-Skiing (Dez. 2026)
- **Bahn abreißen** (`removeLift`, `liftRouteAt`, `liftRefund` in `Scene3D.js`): das Abriss-Werkzeug auf einer Station (vor einer Piste)
  oder auf der Trasse (wenn dort keine Piste liegt) merkt die Bahn vor – rote Linie, immer mit Bestätigung, 30 % Erstattung. Was
  `constructLift` angelegt hat, steht dafür in `route.rm` (`lift`, `liftUpdate`, `sels`, `cost`, `a`, `b`); Mitfahrer werden an die
  Talstation GESETZT, Wartende planen neu. Eine defekte Bahn lässt sich nicht abreißen (erst reparieren). Spielstand-Aktion `dl`
  (Talstation). Nicht abreißbar: die Talbahn (keine Route) und der Hauptlift alter Stände (ohne `rm`). Prüfen: `__mtCam.removeLift(i)`.
- **Flutlicht** (`FLOOD`, `floodMasts`, `floodCost`, `lightPiste`): die Pistenbreite „Flutlichtpiste“ gibt es nicht mehr. Der Menüeintrag
  „Flutlicht“ ist ein Werkzeug (`tool: 'terra'`, `kind: 'flood'`): Piste anklicken → gelbe Linie, Bestätigen stellt Masten im Wechsel an
  den Rand (900 € je Mast, alle 16 Kacheln), `rt.lit = true`. Spielstand-Aktion `fl`; alte Stände mit Breite `lit` bekommen die Masten
  beim Nachbauen. Die Nacht ist etwas länger (`dayT = (rawDay − 0,15) / 0,40`). Prüfen: `__mtCam.lightPiste(i)`.
- **`Extras3D.js`** (Baukasten `bin()`: Teile mit Eckfarbe sammeln, `beam` = Stab von Punkt zu Punkt, am Ende EIN Netz):
  - Lawinenverbauung (`makeAvaGuard`, Gebäude `avaguard`, Menü „Pisten“, ab dem 3. Level, 140.000 €): Schneebrücken in drei Reihen plus
    Sprengmast. `steep: true` in `BUILD_DEFS` = kein Gefälle-Limit, keine Platte, kein Einebnen, kein Verschmelzen; in die Falllinie
    gedreht, jedes Teil (`userData.ground`) einzeln aufgesetzt. Wirkung: `avaGuarded` in `planAvalanche` verwirft jede Lawine, deren
    oberes Drittel im Umkreis `AVA_GUARD_R` (30 Kacheln) liegt. Prüfen: `__mtCam.avaSaved()`.
  - Gipfelplattform (`makeSkywalk`, `skywalk`, Menü „Extras“, ab dem 4. Level, 320.000 €): `high: true` = nur im oberen Teil des Bergs
    (`highOK`: über 60 % der Höhe Ort–Gipfel), `fall: true` = der Steg zeigt talwärts. Zählt höchstens zweimal (Attraktivität, Laune).
  - Heli-Skiing (`makeHeliskiBase`, `makeOldHeli`, `createHeliSki`; Gebäude `heliski`, ab dem 7. Level, 380.000 €): alter Heli aus
    blankem Aluminium – Blechstöße und Nietreihen sind eine gezeichnete Textur (`rivetTex`, auch als Prägung). Ablauf je Basis:
    warten → steigen → Anflug auf `heliDrop()` (Szene: hoch, abseits der Pisten, 16…80 % Gefälle) → tief schweben, vier Fahrer absetzen
    (`makeSkier`), die in Schwüngen der Falllinie folgen und im Flachen, an einer Piste oder vor einem Hindernis verschwinden → heim.
    Je Flug 4 × 320 €. Fliegt nur tagsüber, ohne Sturm, ab 20 Gästen. Prüfen: `__mtCam.heliSki().force()`, `.state()`.

- **Mittelstation** (`MID`, `midWhy`, `buildMid` in `Scene3D.js`, Modell `makeMidStation`): Werkzeug im Menü „Lifte“ (`tool: 'terra'`,
  `kind: 'mid'`, 120.000 €) – Trasse einer Sessel- oder Kabinenbahn im mittleren Teil (25…75 %) anklicken, bestätigen. Eine je Bahn.
  Das Modell (Bahnsteig auf Stützen unter dem Seil, Dach, Treppe, Dienstraum) richtet sich nach Seilhöhe und -steigung; `makeLift`
  gibt dafür `ropeAt(t)`, `ga`, `surface` heraus. Wirkung in `updateGuests` (Zweig „MITFAHREN“): passiert ein Fahrgast `route.mid.t`,
  steigt er mit 45 % aus, WENN in der Nähe (`R_LINK`) eine Piste beginnt – er wird neben die Station GESETZT und plant neu.
  Eingestiegen wird nur unten. Spielstand-Aktion `ms` (Talstation + Anteil); mit der Bahn wird sie abgerissen. Prüfen: `__mtCam.buildMid(i, f)`.
- **Skibrücke und Skitunnel** (`skibridge`, `skitunnel`; `makeSkiBridge`, `makeSkiTunnel`, `BRIDGE`, `TUNNEL`, `bridgeDip` in `Extras3D.js`):
  Durchfahrtsanlagen wie Kicker und Funpark (`DIRECTED`), gehen aber auf JEDER Piste (`ANY_PISTE` → `pisteRunAt(…, any)`). Brücke:
  `SCULPT.skibridge` hebt unter ihr einen Durchlass aus, die Fahrbahn ist die Gerade zwischen beiden Enden (`rn.yA`/`rn.yB`,
  `bridgeHeight` – Fahrfläche für Gäste und Spielfigur, neben der Brücke fällt man in den Graben). Tunnel: Betonröhre mit verschneitem
  Wall, verändert das Gelände nicht; das Modell folgt der Bodenhöhe längs der Achse. Beide werden beim Platzieren aus den Höhen am Ort
  NEU gebaut (das Modell aus `BUILD_DEFS` ist nur die Vorschau). Gäste fahren in der Mitte hindurch (`sway × 0,2`).

## Wirtschaft, Gelände formen, Flugplatz (Dez. 2026)
- **Warum das Geld früher explodierte:** der laufende Umsatz war `Gäste × Summe aller Betriebe` – er wuchs also quadratisch.
  Jetzt haben die Ausgaben je Gast einen abnehmenden Zuwachs (`2 + 13·(1 − e^(−Angebot/9))` in `simTick`), der
  Skipass-Aufschlag durch Hotels ist bei ×2 gedeckelt.
- **Skipass: Angebot und Nachfrage** (Block „ANGEBOT UND NACHFRAGE" in `Scene3D.js`): `fairPass()` ist der angemessene
  Preis – er wächst mit Angebot und Pistenzustand (`sim.passValue`, 72…136 % von `eco.baseSkiPass`). Die Nachfrage ist eine
  steile S-Kurve über Preis / angemessenem Preis (`passDemand`: bei 145 % die Hälfte, ab dem Doppelten fast null). Ein Teil
  reist trotzdem an (`passArrive`) und entscheidet erst an der Kasse: jeder Gast hat eine eigene Grenze (`passLimit`:
  Kategorie und Zufall, 1,05…2,3 × angemessen). Wer ablehnt, zahlt nicht (`passBuyShare` für die pauschalen Einnahmen) und
  zieht mit einem Schild um die Kasse (`g.protest`, Zustand `'protest'`, Schilder aus `protestSign`). Sinkt der Preis
  unter seine Grenze, kauft er; nach `PROTEST.stay` Sekunden fährt er heim (`sim.active − 1`). Ab `PROTEST.min`
  Protestierenden ist es eine Demonstration: Funk `demo`, der Ruf fällt schnell. Am Tageswechsel verlängert ein Drittel
  derer, denen der Preis inzwischen zu hoch ist, den Pass nicht. Der Regler an der Kasse reicht bis zum Vierfachen.
  Prüfen: `__mtCam.setPass(preis)`, `__mtCam.fair()`.
- **Laufende Kosten:** `liftUpkeep()` (je Bahn nach Art `LIFT_UPKEEP` und Länge, defekte Bahnen 40 %), Raupengaragen rund
  dreimal so teuer wie früher, Personal `wages` wächst überproportional mit der Gästezahl, Gastro/Hotels teurer.
  `sim.upkeepLifts` und `sim.wages` halten die letzten Werte. Baupreise der Bahnen: Aufschlag je Art direkt hinter
  `LIFT_PARAMS` (×1,2 Förderband … ×2,8 Großbahnen). Wer an den Einnahmen dreht, rechnet einmal früh (30 Gäste, ein
  Sessellift) und spät (300 Gäste, viel Angebot) nach – beides muss tragen, das späte darf nicht davonlaufen.
- **Gelände formen** (`TERRA`, `terraform`, `terraWhy`, `onTerra`; HUD-Werkzeug `tool: 'terra'`, Schnittstelle `setTerra`):
  Einebnen (220.000 €), Anheben und Absenken (je 160.000 €, ±1,3) in einem Kreis mit weichem Rand, immer mit Bestätigung.
  Gesperrt unter Gebäuden, im Wasser, auf fremdem Grund und dicht an einer Bahn (deren Seil ist auf den alten Boden
  gerechnet). Spielstand-Aktion `t`. Prüfen: `__mtCam.terraform(art, gx, gy)`.
- **Flugplatz** (`Airport3D.js`, Gebäude `airport`, Menü „Infrastruktur", ab dem 6. Level, 4,8 Mio. €): Bahn, Vorfeld,
  Terminal, Tower, Hangar; eine Maschine fliegt in `userData.update` Platzrunden. `flat: true` in der Bauliste verlangt
  fast ebenen Grund (`slopeLimit`). Wirkung: +420 Gästekapazität, +70 Attraktivität, 160 €/s Betrieb.
- **Gletscher** (`makeIceLook` in `SnowSurface.js`): Farbe, Spalten und Glätte je Bildpunkt aus Rauschen, die Eckfarbe gibt
  nur Grundton und Rand; Normalen des Eisnetzes kommen aus dem Gefälle (`smoothNormals` in `buildGlacier`). Glanzlichter
  sind gedeckelt – ungedeckelt brannten sie in der Bildaufbereitung zu bunten Flecken aus.
- **Piste:** Cordrillen längs der Fahrtrichtung der Raupe (`sin(lat · 44.88)`), Nahtwulst zwischen den Bahnen. Kräftiger
  (Periode 0,2, Hub 7 %) sah es aus wie Wellblech. Der Harsch abseits ist bewusst dezent (`hard` in `FRAG_COLOR`).

## Schienenbahnen und Pistenbau (Dez. 2026)
- **Zahnradbahn** (`liftKind 'rack'`, Menü „Lifte", ab dem 3. Level) und **Talbahn** (Menü „Infrastruktur", ab dem
  2. Level) kommen aus `Rail3D.js` (`makeRailway(punkte, profil, { rack, single })`). Die Zahnradbahn ist GERADE und wird
  mit dem Lift-Werkzeug gebaut (zwei Klicks, Aktion `l`); zwei Züge begegnen sich in der Ausweiche (`loopAt`). Die Talbahn
  darf KURVEN fahren und wird wie eine Piste Punkt für Punkt gezeichnet (Pistenwerkzeug in der „Breite" `'rail'`, Aktion
  `p` mit `w: 'rail'` → `buildTrainPath`); auf ihr pendelt EIN Zug hin und her (`single`, keine Ausweiche). Alte Stände
  mit Aktion `l`/`train` laden weiter als gerade Talbahn.
- Zwei Zahnradbahnen: `rack` (klassisch: Nostalgiewagen mit Plattformen, zwei Wagen, gemächlich) und `rack2`
  („Express", ab dem 6. Level: Stromlinien-Triebzug mit drei Wagen, fast doppelt so schnell, 48 Plätze, teurer in Bau
  und Betrieb). `isRack(k)` in der Szene gilt für beide; `makeRailway` bekommt `modern`. Die Wagen baut
  `makeRailCar(farbe, { style: 'classic' | 'modern' | 'valley', nose, panto, len })` – alle drei Bauarten haben
  dieselben Außenmaße (`dims`), damit Sitzplätze und Innenraum (`cabinBox`) passen.
- Kabinen-Design je Gebiet: `CABIN_LOOKS` in `Buildings3D.js` (je Level-Id Wannen- und Dachhöhe, Eckenradius, Dachfarbe,
  Zierstreifen, Farbpaar). Die Szene gibt die Level-Id als `liftOpts.cabinLook` mit; `makeCabinKit({ look })` formt
  daraus die Kabinen der 4er-/6er-/8er-Bahnen. Wählt der Spieler eine Farbe, bleibt die Form, nur das Farbpaar entfällt.
  Ein neues Level dort eintragen, sonst gilt die Standardkabine.
- Trasse: `railPath` macht aus den Punkten einen Weg (rund ein Punkt je Kachel, bei mehreren Punkten eine weiche Kurve),
  `railProfile(weg, art, apply)` glättet das Gelände entlang des Wegs zur Gleishöhe und teilt in Abschnitte:
  `'s'` auf dem Boden (dort wird eingeschnitten bzw. aufgeschüttet – das Gelände ändert sich), `'b'` Brücke (über Senken
  und Wasser), `'t'` Tunnel – erst wo mindestens 3,3 Einheiten Berg über dem Gleis liegen, sonst stünde das Portal frei
  vor dem Hang. Kurze Tunnel (unter 7 Punkten) und Brücken werden zu Einschnitt bzw. Damm. Die Vorschau rechnet ohne
  Geländeänderung (`apply = false`).
- Zahnradbahn und Tunnel (`RAIL_TUNE`): nur dem geglätteten Hang zu folgen ergab im echten Gelände NIE einen Tunnel
  (gemessen: 0 von 40 Trassen). Deshalb wird ihre Gleishöhe nach UNTEN gezogen – zur geraden Rampe zwischen den
  Bahnhöfen (`mix`) und unter eine sehr weit geglättete Hanglinie (`wide`, `lift`); so geht sie durch Rücken hindurch.
  Nach oben wird nicht gezogen, sonst wird ein durchhängender Hang zu einem einzigen Viadukt. Messen ohne Bauen:
  `__mtCam.railTry(a, b, 'rack')` (Tunnel-/Brückenpunkte, Längen der Tunnel), Stellwerte `__mtCam.railTune()`.
- Gäste ohne Route: wer `g.protest` verliert, muss auch den Zustand `'protest'` verlieren (`endProtest`) – sonst läuft
  die Figur ohne Route in den Fahrzweig von `updateGuests` (Absturz „null … path", Dez. 2026).
- Tunnelportal: Stirnmauer mit gemauertem Bogen, Flügelmauern, Laterne, dahinter eine kurze ausgemauerte Röhre, die in
  Schwarz endet. Das Portal steht `OUTW` VOR dem Übergang im Einschnitt und ist als Vorbau überdeckt – das Gelände
  bildet am Übergang eine steile Stufe, und die muss hinter dem schwarzen Röhrenende liegen (sonst sieht man im Bogen
  Schnee). Die Züge verschwinden im Berg.
- Modell: alles richtet sich nach der Tangente der Gleiskurve (`frameAt`), nicht nach einer festen Richtung. Schotter,
  Schwellen, Schienen (mit Zahnstange), Fahrleitung, gemauerte Viadukte, zwei Bahnhöfe. Schnittstelle wie die Pendelbahn
  (`carriers` mit `atStation`, `seatPos`, `cabinBox`) – die Gäste- und Mitfahrlogik brauchte keine Sonderfälle.
- Die Zahnradbahn ist eine normale Lift-Route (Preis/Leistung in `LIFT_PARAMS.rack`, Betrieb `LIFT_UPKEEP.rack`). Die Talbahn
  ist KEINE Route: sie zählt `built.train` und wirkt nur über die Kennzahlen (+110 Kapazität, +22 Attraktivität, 45 €/s).
  Je Abschnitt höchstens 8 % Steigung, keine zu engen Knicke (`segmentWhy`, Zweig `'rail'`); Preis `RAIL_COST`.
- **Pisten zeichnen** (`segmentWhy`): ein schmaler Bach (bis vier Kacheln) oder ein kurzes Felsband (bis sieben) sperrt
  nicht mehr; die Zeichenrichtung ist frei (der erste Abschnitt legt sie fest, `pisteUp`). Jede Ablehnung nennt ihren
  Grund als Hinweis, auch mit der Maus – früher sah man nur eine rote Linie, und zu wenig Geld beendete das Zeichnen stumm.

## Langlauf und Biathlon
- **Loipe** (`Loipe3D.js`, `buildLoipePath` in `Scene3D.js`): gebaut mit dem Pistenwerkzeug in der Breite `'loipe'`
  (Menü „Pisten", Spielstand-Aktion `p` mit `w: 'loipe'`). Sie wird NICHT bergab ausgerichtet, darf bis 9° steigen
  und fallen und auch eine Runde sein. Das Band ist ein Pistenband (`noWear`: verspurt nicht, keine Raupe nötig),
  dazu klassische Spuren an beiden Rändern. Loipen stehen nicht in `guestRoutes` – die Gäste-Logik kennt sie nicht.
  `createLoipen` verwaltet sie: `add`, `at(gx, gy)`, `dirAt`, `update(dt, tagsüber)`. Die Verwaltung wird früh
  angelegt (gleich nach `sim`), weil der Bildtakt schon während des Aufbaus der Szene läuft.
- **Langläufer:** eigene kleine Schar (höchstens `MAX_SKATERS`, je Läufer vier Netze, ein Material mit Eckfarben),
  Skatingschritt hin und zurück bzw. im Kreis, bergauf langsamer, bergab in der Hocke; nachts und ohne Schnee
  unsichtbar. Jede Ankunft am Loipenende bringt `LOIPE_FEE`.
- **Spielfigur:** auf der Loipe (`deps.loipeAt`) wird „vorwärts" zum Skatingschritt (`skating` in `SkiRun.js`,
  Haltung über `splay`/`outL`/`outR` in `setPose`). Beim Absetzen auf einer Loipe schaut die Figur in Laufrichtung.
- **Kraftregler statt Lenken** (`autoSk`, `power`): läuft man in Loipenrichtung los, lenkt die Figur selbst
  (`deps.loipeTrack` → `loipen.trackAt`, Zielpunkt ein Stück voraus auf der Achse, am Ende einer offenen Loipe
  wird gewendet, in der Wende nimmt sie Tempo heraus). Der Spieler stellt nur die Kraft: „vorwärts" bzw. rechte
  Taste mehr, „bremsen" bzw. linke Taste weniger; sie bleibt stehen, wo man sie lässt. A/D steigen aus der
  Selbstlenkung aus. Kraft bestimmt Tempo und Pulsziel; über 168 Schlägen füllt sich `spentAcc` (rund 5 s), dann
  ist die Figur `spent`: Kraft höchstens 0,22, bis der Puls unter 128 liegt. Das HUD zeigt Kraftbalken und Zustand.
- **Puls** (`stepPulse`): folgt träge der Anstrengung – Skating nach Tempo und Steigung, Gehen bergauf, Abfahren
  nur wenig; hinauf schnell, hinunter langsam. Das HUD zeigt ihn NUR auf der Loipe und am Schießstand – beim
  Abfahren, auf dem Eis und im Flug spielt er keine Rolle.
- **Schießstand** (`Biathlon3D.js`, Gebäude `biathlon`): drei Stände, geschossen wird auf dem mittleren
  (`userData.shoot`: Standpunkt, fünf Scheiben, `reset`, `hit`). Nahe am Stand bietet das HUD „anlegen" an
  (`toggleShoot`): Blick durchs Visier mit engem Bildwinkel, Ziehen richtet es aus, „Schuss"/Leertaste löst aus
  (`fire`). Es schwankt das ganze Bild – Grundunruhe, Atem und ein Ruck je Herzschlag, alles mit dem Puls
  stärker; im Anschlag sinkt der Puls langsam. Getroffen ist die Scheibe unter der Bildmitte im Augenblick des
  Schusses. Der Diopterring im HUD bekommt seine Größe aus der Szene (`shooting.ring`).
- **Flutlicht an Gebäuden:** Schießstand und Eisbahn haben `userData.setNight(dark)` (Strahler, Eigenlicht der
  angestrahlten Flächen, Lichtkegel nur als Hauch und erst bei Dunkelheit – kräftige Kegel wirken aus der Nähe
  wie gelbe Flächen). `placeBuildingAt` hängt jedes Gebäude mit `setNight` an `nightLit`.

## Rodelbahn (Dez. 2026)
- Die Rodelbahn ist eine ECHTE PISTE (Urteil des Nutzers: „wie Piste – die Leute müssen hoch“; die erste Fassung mit eigener
  Rodler-Schar, die oben von selbst wieder auftauchte, ist weg – nicht wieder einführen). Gebaut mit dem Pistenwerkzeug in der
  Breite `'rodel'` (Menü „Pisten", ab dem 2. Level, Aktion `p` mit `w: 'rodel'`, je Abschnitt höchstens 17°): `buildPistePath`
  legt eine normale Route an (`rt.rodel = true`, `PISTE_WIDTHS.rodel` = `RODEL_W`), nur ohne Einfädeln in andere Pisten, ohne
  Randstangen, ohne Verschleiß (`noWear`) und ohne Pistenkilometer. Die Gäste wählen sie wie jede Piste – ohne Bahn zum Start
  kommt also niemand. Abriss wie eine Piste (`removePiste`, Aktion `dp`).
- `Rodel3D.js`: `createRodel().deco(pts)` = EIN Netz je Bahn (Starttor grün, Zielbogen rot, Schlittenständer, Holzbanden an der
  Außenseite der Kurven) plus Laternen (eigenes Netz, leuchten im Dunkeln über `rodel.update(dt, Tageslicht)`); es hängt in
  `rt.parts` und verschwindet mit der Bahn. `makeSled()` = der Holzschlitten (geteilte Form und Material).
- Gäste (`onSled` in `updateGuests`): auf einer Rodel-Route sitzen sie auf dem Schlitten (Kind der Figur, beim ersten Mal
  angelegt; Ski/Board ausgeblendet, Beine voraus, Figur um `SLED_DROP` tiefer, kaum Schwünge). `g._sled` merkt es; wer die Bahn
  verlässt (auch über einen anderen Zweig – Prüfung am Anfang der Gästeschleife), schnallt über `ridePose` wieder an. Je Abfahrt
  `RODEL_FEE` Leihgebühr, je Bahn etwas Laune (höchstens zwei zählen). Skikurse meiden die Rodelbahn.
- Selbst rodeln (`sled` in `SkiRun.js`, `deps.rodelAt`): wer auf der Bahn fährt, sitzt nach einem Augenblick auf dem Schlitten
  (`ud.setSled` in `SkiFigure.js`: Schlitten an, Ski und Stöcke aus; Haltung `setPose({ sit: 'sled' })`, Figur um `ud.sledDrop`
  tiefer); daneben, zu Fuß, im Sturz und auf dem Eis steigt sie ab. REINE Darstellung – gefahren und gebremst wird wie auf Ski.
  Prüfen: `__mtCam.buildPiste(pts, 'rodel')`, `ski().__state().sled`.
- **Loipe abreißen** (`removeLoipe`, `loipen.remove`): Abriss-Werkzeug auf eine Loipe merkt sie vor (rote Linie, Bestätigung,
  30 % Erstattung); Band und Schilder stehen in `rec.parts`, Spuren und Läufer räumt `Loipe3D.js` weg. Aktion `dq` (Anfangspunkt).
  Prüfen: `__mtCam.removeLoipe(i)`.

## Gleitschirm mit Ski
- `Paraglider3D.js`: `makeGliderLaunch` (Gebäude `paraglide`, Menü „Extras": Rampe, Windsack, ausgelegter Schirm)
  und `makeCanopy` (Kappe mit Leinen; Ursprung am Gurtzeug). Nahe am Startplatz bietet das HUD den Start an
  (`launchGlider`, Taste G): die Figur hebt in Falllinie ab, `stepGlide` fliegt mit Gleitzahl rund 10
  (links/rechts lenkt, „vorwärts" schneller und steiler, Bremsen langsamer), am Kartenrand dreht sie zurück.
  Berührt sie den Boden, fällt der Schirm zusammen und es geht auf Ski weiter. Stöcke sind im Flug ausgeblendet
  (`setPoles`). Gebäude und Bäume halten den Flug nicht auf.
- Wind (`deps.wind` = das Windobjekt der Szene): er versetzt den Schirm über Grund (Rücken-/Gegen-/Seitenwind,
  im HUD angezeigt), eine Bö schüttelt ihn (Rollen, Sinken), und wo er einen Hang hinaufweht, trägt er – im Lee
  geht es abwärts.
- Höhe: beim Start hebt der Schirm kräftig an, und wo das Gelände unter der Flugbahn steil abfällt, trägt
  Hangaufwind (bis rund 45 Einheiten über Grund) – sonst klebte der Flug am Hang und es bliebe keine Luft für Manöver.
- Manöver (`stepGlide`): **Steilspirale** – lange in eine Richtung ziehen (`holdT`), enger und steil hinunter, Punkte
  je Umdrehung. **Wingover** – im Takt links/rechts umlenken (`wing`, `swing`), Punkte je Wechsel. **Looping** – mit
  viel Fahrt („vorwärts") kräftig anbremsen, nur mit genug Höhe; Figur und Kappe drehen einmal über Kopf.

## Skisprungschanze (Dez. 2026)
- `SkiJump3D.js` (`makeSkiJump`, Gebäude `skijump`, Menü „Extras", ab dem 4. Level, 620.000 €, Bauplatz `HILL.r` = 14): steht
  als Ganzes auf ebenem Grund – Anlaufturm aus Fachwerk mit Starthaus, Tisch, AUFGESCHÜTTETER Aufsprunghang, Auslauf mit
  Bande, Kampfrichterturm. Alles Feste ist EIN Netz mit Eckfarben (`keep`, `bakeBuilding` lässt es in Ruhe); zwei kleine
  Springer zeigen in `userData.update(t)` reihum Sprünge. Das Seitenprofil (`HILL`, `inrunY`, `inrunSlope`, `landY`,
  `jumpMeters`; lokal +z = Sprungrichtung) gilt für Modell UND Spielfigur – nur dort ändern. Die Schanze ist verkleinert
  gebaut, die Weite wird mit `HILL.m` Metern je Einheit angezeigt (K-Punkt rund 60 m). Wirkung: Laune und Attraktivität.
- Selbst springen (`hill`, `startJump`, `stepHill` in `SkiRun.js`; HUD „Auf die Schanze", Taste G wie der Gleitschirm –
  `skiGlide` versucht erst den Schirm, dann die Schanze): Phasen `gate` → `in` → `fly` → `out`. „Vorwärts" fährt los, an
  der roten Kante noch einmal = Absprung (`pop`: je genauer, desto mehr Höhe), im Flug halten = Vorlage (`aero`, trägt
  weiter), links/rechts hält die Balance (`roll`), „bremsen" kurz vor der Landung = Telemark. Im Flachen gelandet oder
  verkantet = Sturz ohne Wertung. Der Flug läuft leicht gedehnt (×0,7). Beste Weite: `sim.aJump` (Spielstand).
  Haltung: Körper liegt über `mesh.rotation.x` nach vorn, `setPose({ skiTilt })` stellt die Ski dagegen an. Eigene
  Kamera (Zweig `hill` in `stepCamera`): schräg neben der Figur – gerade dahinter stünde sie im Starthaus.
  Prüfen: `ski().__hill()` zeigt Phase, Ort, Absprung, Balance.

## Kollisionsmodell beim Selbstfahren (Dez. 2026)
- `solidHit(x, z, r, ohneBäume)` in `Scene3D.js` (an `createSkiRun` als `deps.solidHit`): feste Hindernisse als Kreise –
  jeder Baumstamm (`forest.userData.spots` + `posOf`, gerodete zählen nicht; Zugriff über eine Karte je Kachel) und jede
  Liftstütze (`model.masts` aus `makeLift`). Liefert Richtung vom Hindernis weg, Eindringtiefe und Art.
- Ski (`step` in `SkiRun.js`): wird herausgeschoben; mit wenig Tempo auf das Hindernis zu gleitet die Figur an der
  Tangente ab und verliert Tempo, ab `CRASH_V` stürzt sie (`crashT`). Der Wald bremst deshalb nur noch wenig
  (`mu` 0,12 statt 0,32) – die Stämme sind das Hindernis. Auto und Skidoo prallen zurück (`vehicleHit`), die Raupe
  schiebt sich weiter durch den Wald und stößt nur an Stützen. `camKick` ruckt die Kamera nach einem Aufprall.
- Gäste am Boden (wer im Lift sitzt, zählt nicht) und die Pistenraupen im Dienst (`catList`) sind ebenfalls Hindernisse:
  Zusammenstoß mit Tempo = Sturz, im Schritttempo schiebt man sich an Leuten vorbei (`noPeople`, sonst käme man durch
  keine Liftschlange); die eigene Raupe ignoriert Leute wie Bäume. Der Gast selbst bleibt unberührt.
- Gebäude, Wasser, Fels und Kartenrand laufen weiter über das Flächenraster (`blockedAt`), aber die Skifigur bleibt
  nicht mehr stehen: geht es in einer Achse weiter, gleitet sie an der Wand bzw. am Ufer entlang und verliert nur das
  Tempo auf das Hindernis zu; frontal und schnell gegen Haus oder Fels = Sturz. Gondeln, Autos und Skidoos
  sind (noch) keine Hindernisse. Neue Hindernisse in `solidHit` einreihen (`take`).

## Wilde Stürze (Dez. 2026)
- `SkiTumble.js` (`createTumble`): bewusst KEIN Physikpaket (hätte rund 1,5 MB gekostet) – die Figur ist ein starrer,
  taumelnder Körper (Ort, Tempo, Drehung), der über das Gelände prallt und rollt, an Bäumen und Stützen abprallt
  (`solidHit`) und an Haus, Fels, Wasser und Kartenrand zurückgeworfen wird; Arme und Beine schlagen über `setPose` um
  sich. Ski und Stöcke lösen sich: `ud.gear` (SkiFigure) nennt die Teile, der Sturz nimmt Kopien und lässt sie einzeln
  fliegen, `ud.setLoose` blendet die echten aus und beim Aufstehen wieder ein (`tumble.regear`).
- `SkiRun.js`: `wipe(v0, nx, nz)` startet den Sturz an allen drei Sturzstellen (Trick nicht ausgedreht, Baum/Stütze/Gast,
  Hauswand/Fels) ab `WIPE_V`; langsamer, zu Fuß und auf dem Eis bleibt es beim alten Umfallen. Solange `tumble.active`,
  führt der Sturz die Figur (`stepSki` und die Haltungsfunktion kehren früh zurück), danach steht sie über `crashT` auf.
  Am Ende meldet das HUD die Weite („Abflug über … m"). Die Reibung am Boden wächst mit der Zeit, sonst rollt man am
  Steilhang ewig; Abflughöhe und Rückprall sind bewusst gezähmt (ungezähmt: 235 m weit, 30 m hoch).
- Abwurf vom Skidoo (`throwRider`, `stepWrecks` in `SkiRun.js`): ab `THROW_V` gegen Baum, Stütze, Raupe, Haus oder Fels und
  nach einer zu harten Landung (`THROW_VY`) fliegt der Fahrer ab – das ist derselbe Sturz wie auf Ski –, der Schlitten
  überschlägt sich (`wrecks`: rutscht aus, rollt um die Längsachse, landet auf den Kufen) und steht danach als
  abgestelltes Fahrzeug da; man kann wieder aufsteigen. Der Fahrer am Modell lässt sich ausblenden
  (`userData.setRider`), abgestellte Schlitten stehen jetzt leer. Prüfen: `ski().__throw(tempo)`.
- Prüfen: `ski().__crash(tempo)` löst einen Sturz aus, `ski().__tumble()` zeigt Zustand, Weite und Aufschläge. Für
  Bilder die Echtzeit anhalten (`const real = sk.step.bind(sk); sk.step = () => 0`) und selbst mit `real(dt, t)`
  weiterschalten – während einer Aufnahme läuft das Spiel sonst weiter und der Sturz ist vorbei.

## Pistenraupe selbst fahren
- Nahe einer Garage bietet das HUD „Pistenraupe fahren" an (`toggleCat` in `SkiRun.js`, Taste P): die Spielfigur
  steigt in die größte Klasse, für die eine Garage steht (`deps.cat` in der Szene: `make`, `settle`, `groom`,
  `garages`). `stepCat`: „vorwärts" Gas, „bremsen" anhalten und dann rückwärts, links/rechts lenkt (auch im Stand);
  im Wald nur Schritttempo, Gebäude/Wasser/Kartenrand halten auf. Was sie überfährt, wird frisch gewalzt
  (`groom` setzt `bed.groom` aller Pisten- und Loipenbänder im Umkreis auf 1). „Aussteigen" stellt die Figur daneben.

- Schnee schieben: auf Schnee füllt sich das Schild (`drive.load`, im HUD „Schild … %"), auf aperem Boden legt die Raupe
  daraus ein Schneeband, bis der Vorrat leer ist. Das Band ist die Walzspur und vergeht mit ihr; für die Spielfigur
  zählt es als Schnee (`onCatTrack`).
- Abseits der Pisten hinterlässt die eigene Raupe eine Walzspur (`stepCatTrail`: geripptes Band der letzten rund
  300 m; das Band braucht sein Normalen-Attribut – ohne es war die Spur schwarz); darauf fährt es sich wie auf der Piste (`onCatTrack` zählt in `onPisteAt` mit).

## Abgestellte Fahrzeuge
- Wer aussteigt, lässt das Fahrzeug stehen (`parkVehicle`, Liste `parked` in `SkiRun.js`, höchstens acht – das älteste
  räumt der Betrieb weg). Steht man direkt daneben, bietet das HUD das Einsteigen in genau dieses Fahrzeug an
  (`catOffer.parked`); es behält Schildfüllung, Rundenzahl usw. Auch nach „Fahren beenden" bleiben sie stehen; nur
  ein Heli, den man in der Luft verlässt, verschwindet.

## Auto selbst fahren
- An jedem Parkplatz bietet das HUD „Auto fahren" an (`catOffer.kind === 'car'`, Taste P; `deps.car` in der Szene:
  `lots`, `make`, `settle`, `onRoad`). `stepCar` in `SkiRun.js`: auf der Straße zügig, abseits davon mühsam (Schnee,
  Wald), lenken nur in Fahrt, rückwärts gegensinnig, Bremslicht. Gebäude, Wasser, Fels und Kartenrand halten auf.
  `isResc(kind)` trennt Rettungsfahrzeuge (Skidoo, Heli) von Raupe und Auto.

## Rettung selbst fahren
- Nahe einer Sanitätsstation steht das Skidoo bereit, nahe einer Klinik der Heli (`catOffer.kind`, dieselbe Taste P;
  `deps.rescue` in der Szene). Solange der Spieler fährt, rückt sonst niemand aus (`playerRescue`).
- `stepRescue`: in der Nähe eines Verletzten langsam werden nimmt ihn auf (`pickup`), an der eigenen Station
  langsam werden liefert ihn ab (`deliver`: Prämie, Laune, Punkte). Das HUD zeigt Zahl der Wartenden sowie
  Richtung und Entfernung zum Ziel. Wer mit einem Verletzten aussteigt, legt ihn wieder ab (`drop`).
- Skidoo-Sprünge (`stepCat`, nur `sled`): der Schlitten merkt sich die Steiggeschwindigkeit des Bodens (`d.vy`); fällt
  der Boden hinter einer Kuppe schneller weg, hebt er ab (`d.air`), fliegt mit `FALL` und landet mit Staubwolke, Nicken
  und Punkten ab knapp einer halben Sekunde Flug. In der Luft wird nicht auf den Hang ausgerichtet (`settle` entfällt).
  Schneestaub: kräftige Fahne, im Tiefschnee abseits der Piste zusätzlich Wolken (`deep` aus `deps.powder`).
- Skidoo am Hang und Spur: bergauf zäher, bergab schneller (`hill` aus der Steigung in Fahrtrichtung, 0,38…1,4 mal
  Höchsttempo); hinter dem Schlitten bleibt eine Spur (`stepTrail` mit breiteren Bändern, im Tiefschnee breiter, in der
  Luft eine Lücke). Schräglage: `setLean(roll > 0)` kippt nach RECHTS – die rechte Seite des Modells liegt bei −x; das
  Vorzeichen war einmal verkehrt, der Schlitten legte sich dann aus der Kurve heraus.
- Der Fahrer auf dem Skidoo ist aus Gelenkpunkten gebaut (`limbTo`: Hüfte → Schulter, Schulter → Ellbogen → Griff,
  Hüfte → Knie → Fuß) – mit frei gedrehten Kapseln griffen die Arme am Lenker vorbei.
- Skidoo (`makeRescueSled` in `Vehicles3D.js`, auch das gelbe der Werkstatt): fährt wie die Raupe, nur schneller und
  wendiger; es legt sich in die Kurve, hebt beim Gasgeben die Nase und nickt beim Bremsen (`userData.setLean`, alles
  außer dem Akja hängt dafür in `core`). Die Materialfarben sind Kennfarben fürs Umfärben – nicht ändern.
- Heli (`stepHeli`): „vorwärts" fliegt, „bremsen" hält an und setzt dann langsam zurück, links/rechts dreht. Steigen und
  Sinken macht der Pilot selbst (R / F, am Handy die Tasten ▲ ▼ – `HeliPad`); die Höhe zählt über Grund, über einem Hang
  steigt er also mit. Gas am Boden hebt ein Stück ab. Aufnehmen geht nur tief (`HELI.pickAlt`) und langsam über dem
  Verletzten, abliefern gelandet an der eigenen Klinik; über Häusern, Wasser und Fels setzt er nicht auf.
- Leitsystem (`stepBeacon`, für Skidoo und Heli): eine Lichtsäule mit Ring steht über dem Ziel – rot über dem nächsten
  Verletzten, grün über der eigenen Station. Das HUD zeigt Pfeil, Entfernung und beim Heli die Höhe; nah am Ziel sagt
  es an, was fehlt (tiefer, langsamer, landen).

## Musik (Dez. 2026)
- `src/webgl/Music.js`: alles im Browser erzeugt, KEINE Tondateien. `createMusicEngine(ctx, dest)` läuft mit jedem
  AudioContext (auch `OfflineAudioContext` – so lassen sich Pegel ohne Lautsprecher prüfen: Modul in der Seite laden,
  `eng.set({...}); eng.schedule(dauer, 100)`, rendern, Spitze/RMS messen). `music` ist die eine Instanz des Spiels.
- Klang: gezupfte Saiten als Karplus-Strong, je Ton einmal gerechnet und aufgehoben (`PLUCKS`: Zither, Hackbrett, Harfe,
  Mandoline, Banjo, Charango, Koto, Gitarre), Flächen aus verstimmten Sägezähnen, drei Bässe, Schlagzeug aus Rauschen
  und Sinus, Melodiestimmen (`lead`: Flöte, Pfeife, Akkordeon, Horn, Geige, Synthesizer). Dazu erzeugter Faltungshall,
  Ping-Pong-Echo, Summenkompressor; Fläche/Bass/Läufe weichen der Bassdrum aus (`duck`).
- Komposition: je Gebiet Tonart, Leiter, Melodietöne und Instrumente (`REGIONS`, Schlüssel = Level-Id; ein neues Level
  dort eintragen, sonst gilt `menu`). Aus einem Startwert entstehen achttaktige Abschnitte (`planSection`): Akkordfolge
  (`PROG_*`), Zupfmuster (`ARPS`), Melodie (`makePhrase`: Motiv, Wiederholung, Gegenmotiv, Schluss), Aufbau (`FORMS`).
  Geplant wird Schlag für Schlag (`scheduleBeat`), ein Wechsel der Stimmung greift am nächsten Schlag.
- Stimmungen: `menu`, `build` (Tag voll, Dämmerung ohne Schlagzeug, nachts fast nur Fläche – über `day`), `ski`
  (Schichten nach `intensity`: Bass/Fläche immer, Bassdrum ab 0,18, Snare 0,34, Hi-Hat 0,48, Melodie 0,58), `hut`
  (Polka). `tense` = Moll und dunkler (Sturm, Lawine, Unfall), `air` nimmt die Bässe weg (Sprung, Gleitschirm), `crash`
  dämpft kurz. `stinger('win' | 'goal')` für Levelsieg bzw. geschafftes Ziel.
- Anbindung: `World3D.jsx` meldet den Zustand (`music.set`, Abschnitt „Musik"; Tageslicht über `api.getMood()`, das
  Ski-HUD-Objekt trägt dafür `air` und `crash`), `App.jsx` das Menü. Schalter: die Insel (siehe unten) und „Musik an/aus" im Fahr-HUD; gespeichert in `localStorage['mt.music']` und
  `['mt.musicVol']` – unabhängig vom Ton (`mt.skiSound`). Start erst nach der ersten Eingabe; bei verdecktem Tab ruht sie.
- Freischalten: der AudioContext startet erst aus einer Eingabe. Am Finger zählt dafür das LOSLASSEN – nur auf
  `pointerdown` zu hören, blieb auf iPhone/iPad stumm (Dez. 2026). Deshalb `pointerdown`, `pointerup`, `touchend`, `click`,
  `keydown`; dazu `navigator.audioSession.type = 'playback'`, damit der Stummschalter die Musik nicht schluckt.
- „Läuft gerade" (`components/NowPlaying.jsx`, in `App.jsx` über Menü und Spiel): bei jedem neuen Titel (`music.onTrack`;
  Wechsel der Stimmung oder neuer Durchlauf der Form) erscheint oben rechts kurz ein gezeichnetes Cover mit erfundenem
  Titel und Interpreten (`TITLES`, `ARTISTS` in `Music.js`; Cover als SVG aus dem Startwert, keine Bilddateien).
- Titel und Stilrichtungen: ein Titel = ein Aufruf von `begin()` (zwei Durchläufe der Form, dann der nächste; `music.next()`
  schaltet sofort weiter). Jeder neue Titel nimmt die nächste Stilrichtung der Lage (`STYLES`): Menü und Aufbau wechseln
  zwischen Chill und Hip-Hop-Beat (`hop`: Boom-Bap mit E-Piano `keys` und 808-Bass `sub`), Fahren zwischen Synthwave und
  Trap (`trap`: Halftime, Hi-Hat-Wirbel, immer Moll). Sechs Stilrichtungen × Klangfarbe je Gebiet; gerappt wird nicht –
  Gesang lässt sich ohne Tondateien nicht glaubwürdig erzeugen. Am Ende der Summe sitzt ein Begrenzer (`lim`).
- Stimm-Einwürfe (`vox`, nur jeder zweite Hip-Hop-/Trap-Titel: `cur.vox`): „hey", „uh", „yeah", „ha", „oh" aus einem
  Sägezahn plus Hauch durch drei gleitende Formantfilter (`VOWEL`, `SAY`), mehrere versetzte Stimmen als Chor. Ein
  Versuch – ob es nach Stimme klingt, kann nur der Nutzer hören.
- Komponierte Stücke (`SONGS` in `Music.js`, Dez. 2026 – die rein erzeugten Titel klangen dem Nutzer zu ähnlich): feste
  Melodien und Akkorde je Stück, eigene Tonart, Tempo, Taktart (`bpb: 3` = Walzer, Begleitung `waltz`), Instrumente und
  Ablauf (`form`, z. B. `AABABA`). Schreibweise steht über der Liste (Stufen:Länge in Sechzehnteln). Gespielt werden sie
  reihum je Lage (`in`: build/menu, ski, hut), Beginn zufällig; im ersten Durchgang stellt das Zupfinstrument die Melodie
  vor. Die erzeugte Musik läuft nur noch, wenn `tense` gilt (Sturm, Lawine) oder eine Lage kein Stück hat. Prüfen:
  `eng.set({ mode, song: '<Name>' })`. Mehr Abwechslung = weitere Einträge mit eigener Melodie, nicht mehr Zufall.
- Ohrwürmer: die Stücke ab „Sessellift-Serenade" folgen einem Rezept – kurzes Motiv, dreimal fast gleich und einmal
  aufgelöst, kleine Schritte mit einem Sprung, fester Rhythmus, Schluss auf dem Grundton. Neue Stücke so bauen und
  KEINE bekannten Melodien nachschreiben. `oct: 1` hebt eine tief notierte Melodie eine Oktave an.
- Melodien (Rückmeldung des Nutzers, Dez. 2026: „zu viel derselbe Ton"): keine Tonwiederholungen als Motiv, keine langen
  Liegetöne am Stück – Bögen aus Achteln mit Sprung und Rückweg, Sequenzen eine Stufe höher. Im B-Teil und im letzten
  Durchgang singt eine zweite Stimme eine Terz tiefer (`sec.harm`), der B-Teil kann ein anderes Soloinstrument haben
  (`lead2`). Jodelstimme: `lead`-Art `yodel` (unten Bruststimme „o/a" als Sägezahn, oben Kopfstimme „i/u" als Dreieck,
  dazwischen ein schneller Tonsprung). Juchzer und Rufe: `shout: 'juhu' | 'hey'` am Stück (über `vox`).
- Insel (`components/NowPlaying.jsx`): im Menü `NowPlaying` oben in der Mitte (nur Musik: Pille mit Cover und Balken,
  angetippt Pause/Weiter/Lautstärke). Im Spiel ist `GameIsland` die GANZE Kopfanzeige (Dez. 2026, ersetzt `StatusBoard`,
  `RadioCard`, Ereigniszeile und den Knopf „Musik"): zugeklappt eine Zeile mit Punkten – Geld (nur Kontostand), Publikum
  (Gästezahl, Punkt = Laune, rote Zahl = offene Probleme), Wetter, laufendes Ereignis, Musik. Antippen klappt den Punkt
  auf: Finanzen (Umsatz, Kosten je Sekunde, Skipass gegen angemessenen Preis – Felder `upkeepLifts`, `wages`,
  `passPrice`, `passFair` aus `getStats`), Publikum (Laune, Attraktivität, Ruf, Betten, Warnknöpfe → `focusProblem`),
  Wetter (Vorhersage, Pistenzustand, Beschneiung), Ereignis (Ziel), Musik. Ein Funkspruch klappt von selbst auf
  (antippen = hinspringen, wischen = schließen). Beim Selbstfahren fehlt `stats` – dann bleiben Ereignis, Funk, Musik.
  Neue Anzeigen für oben als weiteren Punkt (`Seg`) samt Feld bauen, nicht als eigene Karte daneben.
  Der Punkt „•••" (Prop `more`) trägt, was früher als Knöpfe „Land" und „Grafik" in der Kopfleiste saß: Land dazukaufen
  (öffnet `LandPanel`) und die Bildqualität (`GFX_CHOICES`). Links oben bleibt nur „Menü".
- Titel und Menü (Dez. 2026, Wunsch des Nutzers): ein neuer Titel wird NICHT mehr von selbst eingeblendet (kein „peek" –
  er steht im Punkt „Musik"), und im Hauptmenü gibt es keine Insel mehr (`NowPlaying` wird nicht mehr eingebunden; die
  Musik bedient man im Spiel). Nicht wieder einführen.
- Pistenplan (`components/MapPanel.jsx`, Punkt „•••" → „Pistenplan"): gezeichnete Karte des Gebiets aus `api.getMap()`
  (Szene: Raster 240² mit Höhe, Bodenart, eigenem Grund; dazu Bahnen mit Namen, Pisten mit Schwierigkeit, Loipen,
  Straßen, Orte, Gipfel, Gebäude – alles in 0…1 über das Spielfeld). Relief mit Schummerung und Höhenlinien, fremder
  Grund gedämpft, Grundgrenze gelb. Antippen führt die Kamera hin (`focusAt`). Was neu gebaut werden kann und auf die
  Karte gehört (z. B. die Talbahn fehlt noch), in `getMap` und `draw` ergänzen. Am Handy wird größer gezeichnet (`u`).
  Zoomen (Dez. 2026): Mausrad, zwei Finger, Knöpfe + / − (bis `ZMAX`), Ziehen verschiebt; gezeichnet wird einmal groß
  (`PX`), gezoomt wird per CSS. Land kaufen geht direkt dort: `getMap` liefert `par` (Stück je Rasterpunkt) und `land`
  (`landState()`); fremden Grund antippen wählt das Stück (kaufbare sind gelb getönt), darunter Preis und „Kaufen"
  (`onBuy` → `buyLand`, danach wird die Karte neu aufgenommen). Eigenen Grund antippen führt weiter die Kamera hin.
- Bau-Leiste im selben Stil (`World3D.jsx`, Dez. 2026): am Rechner ein schmales schwarzes Dock links (Klasse `mt-dock`,
  Kategorien mit Kurzname `short`, gelber Ring = gewählt, Trennlinie vor Fahren/Abriss), am Handy eine schwebende
  schwarze Pille unten. Das Ausklapp-Feld daneben bzw. darüber ist dieselbe schwarze Fläche mit runden Einträgen.
  „Menü" ist eine kleine Pille links oben. Neue Kategorien bekommen ein `short` (sonst wird der Name abgeschnitten).
- Stücke im Aufbau: `tense` gilt nur noch bei Sturm, Lawine, Unfall (Schneefall allein schaltete die Stücke ab), und
  komponierte Stücke behalten nachts ihre Melodie (leiser) – vorher hörte man sie fast nur beim Fahren.
- Aufgenommene Stücke („Almrausch Tapes", Dez. 2026 – Wunsch des Nutzers: Lo-fi-Beat mit Zither, mal elektronischer, mal
  ein Jodler, eigener erkennbarer Stil): Tondateien `public/music/<id>.mp3`, erzeugt mit dem freien Modell ACE-Step
  (MIT) über Hugging Face – `python3 tools/gen-music.py` (in `webgl-3d/`) erzeugt die noch fehlenden aus der Liste `T`;
  das kostenlose Tageskontingent reicht für rund sechs Stücke, der Schlüssel kommt nur über den Netz-Proxy bzw.
  `HF_TOKEN`, nie ins Repo. Alle Texte dort beginnen mit derselben Klangsignatur `SIG`. Im Spiel: Liste `TAPES` in
  `Music.js` (`in` = Lagen, `night`); hat eine Lage Stücke, spielt `createMusic` sie über EIN `<audio>`, das durch den
  AudioContext geführt wird (`tapeTick`; am iPhone lässt sich die Lautstärke nur so regeln), und die Engine ruht
  (`st.rest`). Bei `tense`, für die Einwürfe und wenn eine Datei nicht lädt, spielt weiter die erzeugte Musik; Lagen
  ohne Stück (derzeit keine; je Lage aber nur ein bis zwei) ebenso. Cover: `TapeCover` in `NowPlaying.jsx` – immer dieselbe Kassette,
  Farbe und Bergkamm aus dem Titel. Zweiter Generator ohne Tageskontingent: der CPU-Space `werecooking-ace-step-cpu` (rund 10 Minuten Rechenzeit je 40 s Musik, länger als 40 s läuft in dessen Zeitgrenze) – daher sind `gletscher`, `jodeltape`, `kantenstrom`, `neonjodler` nur 40 s lang. Die Stücke hat hier niemand gehört – Urteil des Nutzers einholen.
- Album „Almrausch Tapes Vol. 2“ (Dez. 2026, Urteil des Nutzers: das Jodel-Tape ist „mega geil“, ein ganzes Album davon, aber nicht
  immer jodeln, mehr Richtung alternativer Hip-Hop/Trip-Hop mit Dub-Bass und schrägen Synths): acht Stücke der erfundenen Band
  „Kabine 4“ (`gondeldub`, `talstation`, `kuhfunk`, `sesselblues`, `bergfunk`, `firnjodler`, `schussfahrt`, `mondgondel`; Texte
  `V2A…V2E` in `gen-music.py`, eigene Zeilen, KEINE Künstlernamen im Prompt – nur Stilwörter). Gejodelt wird nur in „Firn“.
  `huettendub` (Hütte) steht noch aus – das Tageskontingent war aufgebraucht: `python3 tools/gen-music.py huettendub`, dann in
  `TAPES` eintragen. Die Reihenfolge in `TAPES` ist die Abspielfolge je Lage (neue und alte im Wechsel).
  Nachtrag (Urteil des Nutzers: „nicht so viel Frauen, die singen – Typen, verzerrt“): die Gesangsstücke tragen im Prompt jetzt
  `MV` (verzerrte Männerstimme wie durchs Megafon). Neu erzeugt sind bisher `firnjodler` und `talstation` (CPU-Space, je 40 s);
  `bergfunk`, `sesselblues` (beide mit `MV` neu) und `huettendub` („Hütten-Dub“, Lage Hütte, in `TAPES`) sind seit 13. Dez. erzeugt,
  je 90 s. Damit ist Vol. 2 vollständig; gehört hat die drei hier niemand – Urteil des Nutzers einholen.
  Drei weitere (13. Dez., Wunsch: „mehr Bassbeat, melodischer, progressiver, muss gut ins Ohr gehen“): `bassgipfel` (Fahren und
  Aufbau), `tiefschnee`, `abendrot` (mit Männerstimme, Text `V2F`) – melodischer Progressive/Deep House auf der Klangsignatur.
  Zwei weitere (13. Dez., Wunsch: noch mehr alternativer Hip-Hop/Trip-Hop mit Comic-Band-Flair): `geisterbahn` („Geistergondel“, Text `V2G`:
  gummiger Funkbass, Melodica, halb gesprochene Strophen, Falsett-Refrain) und `windrad` (`V2H`: melancholischer Downtempo-Pop mit
  Dub-Bass). Wie immer nur Stilwörter im Prompt, kein Künstlername.
  Zwei weitere (14. Dez., Wunsch: Stimme noch verzerrter, Beat „abgefahrener“, nicht nach Disco): `plastikinsel` (Text `V2I`: schräge
  verstimmte Synths, Steeldrum, Streicher-Stabs) und `wackelbeat` (`V2J`: holpriger Boom-Bap, Spielzeugklavier, 8-Bit-Läufe) – Stimme `MV2`
  (stark verzerrt, Megafon, Vocoder, Funkgerät). Je 90 s, Fahren und Aufbau. Gehört hat sie hier niemand – Urteil des Nutzers einholen.
  Verworfen (15. Dez., Urteil des Nutzers: „nicht gut“): drei Stücke „Kanal 9“ mit Sprechfunk-Stimme über Electrobeats – wieder entfernt.
  Funkgerät-Sprechgesang nicht noch einmal so versuchen.
  Drei weitere (18. Dez., Urteil des Nutzers zur Richtung: „besser“, Wunsch: Stücke in der Art einer bekannten French-House-Band,
  „eher die neuen Sachen“): erfundene Band „Funkhaus Lawine“ – `schneekristall` (Nu-Disco, Vocoder-Refrain, Text `V3A`), `chromgipfel`
  (gefilterter French House, Vocoder-Chor, `V3B`), `nachtgondel` (verträumter Funk mit Talkbox, `V3C`). Live gespielte Disco-Funk-Band,
  Rhythmusgitarre, Analog-Synths, polierter Studio-Klang: statt `SIG` nur das Zithermotiv (`SIGF`), Stimme `FH` (Vocoder/Talkbox).
  Wie immer nur Stilwörter, KEIN Bandname im Prompt. Je 90 s, weit vorn in `TAPES`. Gehört hat sie hier niemand – Urteil einholen.
  Zwei weitere (18. Dez., Urteil: „ganz gut“, Wunsch: mehr verzerrte Stimme, elektronischer): `datenschnee` (`V3D`) und `laserlift` (`V3E`) mit
  Stimme `FH2` (stark verzerrter Roboter-Vocoder, zerhackte Talkbox), Drumcomputer, verzerrter Analog-/Acid-Bass, pumpende Seitenkette.
  Texte gegenlesen: keine Zeile, die an Titel der Vorbild-Band erinnert (eine solche Zeile in „Laserlift“ wurde ersetzt und neu erzeugt).
  19. Dez. (Urteil: „melodischer, Stimme verzerrter, weniger Technoschranz“): „Datenschnee“ entfernt; neu `sternenpiste` (`V3F`) und
  `pulverherz` (`V3G`) – Stimme `FH3` (stark verzerrter Vocoder, der eine MELODIE singt, Roboterchor), warmer Nu-Disco/Melodic House statt
  Brett. Keine harten Electro-/Acid-Begriffe mehr für diese Band. Gehört hat sie hier niemand – Urteil einholen.
- Ohrwurm „Juchizer“ (19. Dez., Wunsch: „richtig ins Ohr fürs Album Jodel-Tape“; Text `YO2`): wie das Jodel-Tape, aber ein kurzes Jodelmotiv,
  das im Refrain viermal kommt, Ruf und Antwort, Klatschen, Juchzer. Das GPU-Kontingent war aufgebraucht – erzeugt über den CPU-Space
  (Ablauf wie in `call`, Eingaben: Beschreibung, Text, BPM, Dauer, Seed, Schritte 8, LoRA 'None (no LoRA)', LM-Modell), daher 35 s.
  Gehört hat es hier niemand – Urteil einholen; bei Gefallen mit freiem GPU-Kontingent als 90-s-Fassung neu erzeugen.
- „Brummbär-Jodler“ und „Juchizer, Teil 2“ (20. Dez., Urteil zu „Juchizer“: „sehr gut“, Wunsch: noch so eins mit mehr Bass, fröhlich, sehr
  tiefer Männerstimme, lang): `brummjodler` (Stimme `DV`, Text `YO3`, schwerer Sub-Bass, Tuba-Akzente) und `juchizer2` (zweite Aufnahme mit
  den Angaben von `juchizer`, 90 s – eigene Melodie, NICHT die kurze, die dem Nutzer gefiel; die bleibt). Einträge in `T` mit `None` nehmen
  die Angaben des Stücks ohne Ziffer. Am Ende der ACE-Step-Stücke stehen oft 3–5 s Stille – abschneiden und ausblenden.
- Alben und Cover (19. Dez., Wunsch: „bessere Covers im passenden Stil je Album und Interpret“; `src/webgl/Albums.js`): `ALBUMS` ordnet
  jedes Stück einem Album zu (Funkhaus Lawine „Chromgipfel“, Kabine 4 „Gondel-Dub“ = Vol. 2 und „Plastikinsel“, Sennerin Beats
  „Jodel-Tape“, Kurbelkabine „Höhenlinien“, DJ Almöhi „Neon-Alm“, Gamsbart Crew „Stubenbeats“), je Band ein eigener Bildstil
  (`style`: Chromberg, Comic-Gondel mit vier Köpfen, Comic-Insel, Polaroid auf Packpapier, Höhenlinien, Synthwave, Holzstube).
  `coverSVG(album)` = reines SVG, Ids je Album vorangestellt; im Spiel zeigt die Insel das Albumcover (`coverURL`, `track.album`).
  Ein neues Stück: in `TAPES` UND in ein Album; ein neues Album braucht einen Stil (oder nimmt einen vorhandenen).
- Erkennungsstück und Vorspann (Dez. 2026): das „Jodel-Tape" trägt in `TAPES` `sig: true` – es ist das erste Stück jeder
  Sitzung. `music.play(id)` spielt ein bestimmtes aufgenommenes Stück als Nächstes. Der Vorspann
  (`components/menu/Intro.jsx`, in `App.jsx` über dem Menü): fünf Menüfotos vom Dunkel bis zum Sonnenaufgang, langsam
  geschwenkt, Breitbild-Balken, je eine Textzeile, am Ende das Logo – Bewegung per CSS. Fünf der sechs Einstellungen sind erzeugte Filme (`video` in `SHOTS`,
  `public/intro/gipfel.mp4`, `raupen.mp4`, `sessel.mp4`, `huette.mp4`, `sonne.mp4`; nur „Im Osten wird es hell" ist noch ein Foto: je 6 s, ohne Ton; mit Wan 2.2 Bild-zu-Video auf Hugging Face aus
  den Menübildern erzeugt (Aufruf: Warteschlange des Space `zerogpu-aoti/wan2-2-fp8da-aoti-faster`, 5 s je Clip), mit ffmpeg auf 27 Bilder/s zwischengerechnet – das Gratis-Kontingent teilt er sich mit der Musik,
  rund vier Clips am Tag, dann bleibt nichts für Musik). Weitere Filme ebenso: Datei nach `public/intro/`, Eintrag mit `video` und Standbild `img`. Im Hochformat (Handy) füllt das Bild
  nicht den Schirm (das schnitt fast alles weg): ALLE Einstellungen, Foto wie Film, liegen als gleich großes Feld in voller
  Breite in der Mitte (`mi-shot` als Rahmen, `mi-pic` schwenkt darin), der Rand ist einheitlich dunkelblau (`#0b1220`),
  ohne Balken; im Querformat und am Rechner bleibt alles bildfüllend. Er läuft von selbst
  höchstens einmal am Tag (`introSeen.js`, `localStorage['mt.introDay']`) und beginnt mit „Antippen" (Ton darf erst nach
  einer Eingabe laufen); jede weitere Eingabe überspringt ihn. Im Menü: Knopf „Vorspann" (am Handy „▶").
- Kamerafahrten im Spiel (Dez. 2026, Block „KAMERAFAHRTEN" in `Scene3D.js`; Wunsch: echte Spielszenen filmisch, als
  Bausteine für eine spätere Geschichte): `CINE` baut je Szene Einstellungen aus dem, was im Gebiet steht (Drehpunkt,
  `az`, `pol`, `dist` für Anfang und Ende, Text, Unterzeile, Dauer), `playCine(art)` fährt sie ab – zwischen den
  Einstellungen wird hart geschnitten, die Simulation läuft weiter, die Kamera kehrt danach zurück. Szenen: `arrival`
  (neu begonnenes Gebiet), `firstLift` (erste Bahn gebaut), `victory` (Gebiet geschafft), `tour` (Knopf „Kamerafahrt
  durchs Gebiet" im Punkt „•••"). Ausgelöst in `World3D.jsx`; `CineOverlay` legt Breitbild-Balken, Text und einen
  kurzen Schwarzschnitt darüber, die Klasse `mt-cine` an der Wurzel blendet das HUD aus (alle HUD-Teile müssen dafür
  direkte Kinder der Wurzel sein). Jede Szene nennt ihr Musikstück (`tape`); `music.play` spielt es auch in einer
  fremden Lage zu Ende (`tapeHold`). Einstellungen TIEF und NAH halten (`pol` 1,3…1,47, Abstand 40…150) – von weit oben
  wirkt es wie eine Karte; die Kamera nie talseitig vor eine Steilwand stellen. Standbild einer Einstellung:
  `__mtCam.cineShot(art, nr, 0…1)`. Im Direktstart (`?level=`) läuft die Ankunft nur mit `&cine=1`.
- Begrüßung zur Ankunft (Dez. 2026, Wunsch des Nutzers): in der Szene `arrival` spricht die Betriebsleitung des Gebiets
  (`arrivalBrief(level, map)` in `World3D.jsx`: Funk-Porträt und Name aus `radioPerson(level, 'boss')`, Gruß je Gebiet
  `HELLO`) – je Einstellung ein Absatz: (1) Gruß und Motto des Levels, (2) Fakten (höchster Gipfel und Ortshöhe aus
  `getMap`, erster Satz der Beschreibung), (3) „Neu in diesem Gebiet" – alles, was `UNLOCK` genau bei diesem Level
  freigibt, als Kacheln mit den Bildern des Baumenüs (`mt-cine-new`); gibt ein Level nichts Neues frei, zeigt es
  stattdessen „Darauf kommt es hier an" – die Werkzeuge aus `FOCUS` (je Level-Id, passend zu den Aufgaben dort),
  (4) Aufgaben (`objectiveLabel` der ersten vier Ziele). `CineOverlay` zeigt die Sprecherkarte (`mt-cine-say`) statt
  des mittigen Textes. Ein neues Level bekommt einen Gruß in `HELLO`.
- Vorgeschmack in der Ankunft (Dez. 2026, Wunsch „eine fertige Bahn soll Lust machen"): die dritte Einstellung zeigt eine
  fertige, laufende Bahn vom Ort Richtung Gipfel (`demoSpot`, `demoBuild`, `demoClear` in `Scene3D.js`; Einstellung mit
  `demo: true`). Nur das Modell – keine Route, kein Bauplatz, nichts im Spielstand; `endCine` räumt sie weg. Art nach
  Level-Index: 6er-Sessel, ab dem 3. Level 8er-Kabine, ab dem 6. die große Umlaufbahn.
- Betriebsleitung als Figur (`Boss3D.js`, `makeBoss(levelId)`): dieselbe Person wie auf dem Funk-Porträt (Tabelle `LOOK`
  = die „boss"-Zeilen aus `tools/make-radio-faces.cjs`: Haut, Haar, Frisur, Bart, Jacke), gebaut aus der Spielfigur
  ohne Ski und Stöcke, mit Stirnband als Headset; `userData.wave(t)` winkt. Sie steht in der ERSTEN Einstellung der
  Ankunft am Ortsrand (`bossSpot`: freie Stelle, Berg im Rücken). Weil die Kamera nicht näher als `minDist` kommt, hat
  die Einstellung `boss: true`: `cineStep` stellt die Kamera dort selbst rund 4,5 Einheiten vor die Figur (Blick auf Hüfthöhe,
  damit sie über der Sprecherkarte steht; `fov` an der Einstellung, `endCine` setzt ihn zurück). Eine reine Tele-Aufnahme
  aus 14 Einheiten holte Passanten riesig in den Vordergrund. Die Figur schaut zur Sonne (im Gegenlicht war sie schwarz),
  und der Streifen bis zur Kamera muss frei und eben sein.
  Findet sich kein Platz, entfällt die Einstellung (dann drei Absätze, `lines3`). Standbild samt HUD-Text:
  `__mtCam.cineAt(art, nr, 0…1)`, Ende `__mtCam.cineEnd()`. Wer ein Porträt ändert, zieht `LOOK` nach.
- Modellierte Figuren (Dez. 2026, Wunsch „aufwändiger, wie GTA"): die Formelfigur ist am Ende ihrer Möglichkeiten. Für die
  Kamerafahrten gibt es deshalb echte Modelle als GLB (`public/figures/boss_<level>.glb`: Hauttextur, Haare, Kleidung mit
  Falten, Skelett, rund 1,8 MB, 36.000 Dreiecke). Gebaut mit `tools/make-figures.py` (Einstellungen `tools/figures.json`):
  Blender als Python-Modul (`pip install bpy`) + Erweiterung MPFB (von extensions.blender.org, mit
  `bpy.ops.extensions.package_install_files` installiert) + Paket `makehuman_system_assets_cc0.zip` von
  files.makehumancommunity.org (CC0 – Figuren daraus sind frei verwendbar). Das Skript setzt Körper (`macro`), Haut, Haare
  und Kleidung zusammen, färbt die Kleidungstextur um (`recolor`: Regeln der Reihe nach, Masken aus dem Original), malt
  Bartschatten in die Hauttextur (`stubble`) und stellt im GLB die Materialien richtig (alles kam als durchsichtig heraus:
  Körper/Kleidung OPAQUE, Haare/Brauen/Wimpern MASK). Skikleidung gibt es im Paket nicht – die Jacke ist ein umgefärbtes
  Freizeitsakko. `Boss3D.js`: `MODELS` nennt je Level-Id die Datei; `loadModel` lädt sie nach (GLTFLoader als eigener
  Brocken), blendet die Formelfigur aus, hängt ein Headset an den Kopfknochen und stellt Arme/Winken über die Knochen
  (`upperarm_r`, `lowerarm_r` …: Drehung um die lokale z-Achse, negativ = heben). Texturen kommen aus der Bildaufbereitung
  dunkler heraus, deshalb `color × 1,5` und etwas Eigenlicht. Bisher nur `rockies` (Probe) – weitere Gebiete: Eintrag in
  `figures.json`, bauen, in `MODELS` eintragen. Scheitert das Laden, bleibt die Formelfigur.
- Skikleidung, Büro, alle Gebiete (Dez. 2026): alle elf Betriebsleitungen haben ein Modell (`MODELS` = alle Level-Ids,
  `tools/figures.json` je Figur: Körper `macro`, `skin`, `hair` + `hairCol`, `beard` stubble/full/mustache, `ski`).
  Skikleidung gibt es im Paket nicht – `ski_wear` in `make-figures.py` baut sie aus dem Körpernetz: Flächen nach dem
  stärksten Knochen wählen (Jacke: Rumpf, Arme, Kragen; Hose; Handschuhe; Stiefel als Hülle je Fuß), aufblasen, glätten,
  Steppwülste (`roll`), Reißverschluss/Bund als zweites Material; der Körper darunter wird gelöscht. Einfarbige
  Materialien hellt `loadModel` anders auf als Texturen. Bauen: `python tools/make-figures.py -- <paket> public/figures
  [name …]` (ohne Namen alle, je Figur ein Prozess, rund 30 s). Je Datei rund 2,3 MB, geladen wird nur die des Gebiets.
  Die Betriebsleitung steht in einem BÜRO (`makeOffice` in `Boss3D.js`: Rückwand mit Fenster, Pistenplan, Schreibtisch,
  Regal; nichts wirft Schatten), das die Szene `BOSS_UP` über den Ort hängt – so läuft niemand durchs Bild (Wunsch des
  Nutzers) und durchs Fenster sieht man das Gebiet. Büro und Figur sind nur in der Einstellung `boss: true` sichtbar;
  `bossSpot` findet deshalb immer einen Platz. Offen: alle Gesichter haben dieselbe Grundform.
- Album zum Anhören (Dez. 2026, Wunsch: „alle Songs zum Hören exportieren mit coolem Cover“; `tools/make-album.cjs`): liest `TAPES`
  und `ALBUMS` (seit 19. Dez.: nach Alben gegliedert, je Album sein Cover aus `Albums.js`, Tags mit Album und Band) plus Sammelcover, schreibt die
  Hörseite `public/album/index.html` (live unter `/album/`: Liste, Spieler, Weiterschalten, Herunterladen – nutzt die Dateien aus
  `public/music/`) und mit Zielordner getaggte MP3s samt Cover und Wiedergabeliste. Nach neuen oder umbenannten Stücken neu laufen
  lassen: `NODE_PATH=$(npm root -g) node tools/make-album.cjs [zielordner]`.
- Abmischen: hier in der Cloud kann niemand zuhören – nach Änderungen an Lautstärken mindestens die Spitze prüfen
  (unter 1,0 in allen Stimmungen, zuletzt 0,5…0,9) und den Nutzer nach dem Höreindruck fragen.

## Funk
- `radioTick` in `Scene3D.js`: die Betriebsleitung meldet das jeweils Dringendste (keine Kasse/Bahn/Piste, Verletzte,
  zerfahrene Pisten, Schlangen, WC, Einkehr, Betten, Parkplätze, Stimmung – dazu Lob und Tiefschnee), jedes Thema
  höchstens alle paar Minuten. `World3D.jsx` zeigt den Spruch (`radioMsg`) und ergänzt Erinnerungen an das nächste
  offene Ziel sowie „Ziel geschafft". Neue Probleme einfach in die Liste `msgs` einreihen (Reihenfolge = Dringlichkeit).

- Wer spricht: jede Meldung trägt `who` (`boss` Betriebsleitung, `rescue` Bergrettung, `piste` Pistenchef, `tech`
  Werkstatt; Zuordnung je Thema in `WHO`). `World3D.jsx` zeigt die Karte OBEN unter der Kopfleiste mit Bild und Namen.
  Jedes Gebiet hat eine eigene Mannschaft (`RADIO_TEAMS` je Level-Id: Namen aus der Gegend; Bilder
  `public/icons/radio_<level>_<rolle>.png`). Die Bilder sind gezeichnete Comic-Porträts aus Bausteinen (Haut, Frisur,
  Bart, Kopfbedeckung und Jacke je Rolle, Hintergrund je Gebiet): `node tools/make-radio-faces.cjs` baut sie als SVG
  und rastert sie mit dem vorhandenen Chromium – ein neues Level dort (`TEAMS`) und in `RADIO_TEAMS` eintragen, sonst
  spricht die erste Mannschaft. Sie werden nach und nach durch generierte Comic-Bilder ersetzt: `python3 tools/gen-radio-faces.py` (in `webgl-3d/`) holt, so weit das anonyme Tageskontingent des Bildgenerators reicht, die nächsten fehlenden und trägt sie in `tools/radio-faces-done.txt` ein – danach committen und pushen. Solange ein Ereignis läuft, schweigt
  der übrige Funk.
- Ort eines Spruchs: die Szene gibt `at: { x, z }` mit (`radioSpot(id)`: längste Schlange, ältester Verletzter,
  schlechteste Piste, vollster Parkplatz, defekte Talstation …). Antippen der Karte fliegt dorthin (`focusAt`); zur Seite
  wischen schließt sie (`RadioCard`, am Rechner zusätzlich ein Kreuz). Sprüche über eine Bahn nennen ihren Namen – bei neuen Meldungen ebenso halten.
- Pistenzustand: gefunkt wird erst unter 32 % (ohne Raupe 42 %) und höchstens alle sieben Minuten, mit der Zahl im
  Text – der Wert schwankt ständig, die frühere Schwelle von 50 % ergab Dauerfunk. Der Verschleiß (`bedWear`) wurde
  zweimal halbiert (Nov. 2026: jetzt rund ein Viertel des alten Werts).
- Stürze: zwei Quellen – `FALL_RATE` je Fahrer und der Taktgeber `tickScheduledFalls` (alle `FALL_MIN_GAP`…`FALL_MAX_GAP`
  Sekunden, höchstens `FALL_MAX_WAITING` Wartende). Beide wurden Nov. 2026 deutlich gesenkt, weil ständig Verletzte lagen.

## Ereignisse, eigene Einsätze, Belohnungen
- **Ereignisse** (`EVENTS`, `eventTick` in `Scene3D.js`): Ferienansturm, Sturm, Unfall, Presse – kommen von Zeit zu
  Zeit, laufen auf Zeit mit einem Ziel und zahlen bei Erfolg eine Prämie (`evPay`); `eventBoost` hebt solange den
  Andrang. Das HUD zeigt Name, Restzeit und Ziel als Zeile über dem Funk (`setOnEvent` → `gameEvent`). Ausprobieren:
  `__mtCam.event('rush')`, `__mtCam.eventStep(dt)`.
- **Eigene Einsätze als Levelziele:** `SkiRun.js` meldet über `deps.achieve(schlüssel, wert, höchstwert)` gefahrene
  Meter (Ski, Loipe, Raupe), Rettungen, Biathlon-Treffer, Hockey-Tore, Flüge, Loopings und Trickpunkte; die Zähler
  (`a…` in `sim`, Teil des Spielstands über `SIM_KEYS`) erscheinen in `getStats` (`selfSkiM`, `biathlonBest` …).
  Zieltypen dazu in `constants/campaign.js` (`self_ski_km`, `self_loipe_km`, `self_groom_m`, `self_rescues`,
  `biathlon_hits`, `hockey_goals`, `glider_flights`, `glider_loops`, `trick_points`); jedes Level hat ein bis zwei.
  Wer ein solches Ziel vergibt, prüft, dass das nötige Gebäude in dem Level freigeschaltet ist (`UNLOCK`).
- Ziel „Lift mit N+ Personen" (`lift_capacity`): `maxLiftCapacity` in `getStats` ist die größte gebaute Bahn nach Plätzen
  je Fahrzeug, wie das Baumenü sie nennt (`LIFT_SEATS`: 12er-Pendelbahn = 12, Jumbo 20, Zahnradbahn 32/48). Der Wert stand
  bis Dez. 2026 fest auf 8 – das 12er-Ziel im Wallis war unerfüllbar. Neue Bahn-Arten dort eintragen; ein Ziel darf nie
  mehr verlangen, als im Level baubar ist.
- **Belohnungen** (`SkiOutfits.js`): Outfits, Sport-Ausrüstungen und Schirmfarben (`CANOPIES`) mit `unlock` = Zahl
  geschaffter Level; `rewardsAt(n)` nennt, was beim n-ten Level dazukommt (Funkspruch beim Sieg), `isUnlocked` sperrt
  in der Garderobe. Beim Entwickeln und für Admins ist alles frei. Die Schirmfarbe liegt als `sport_canopy` im
  Outfit-Speicher (`getCanopyChoice`, `canopyColors`).

## Rennstrecke als Spiel
- Die Rennstrecke ist 84 Kacheln lang (`DIRECTED.racecourse`), Tore alle rund 14 Kacheln im Wechsel bei ±1,5 (enger
  oder stärker versetzt schafft man die Kurven bei Tempo nicht – ausprobiert), dazu eine blau gestrichelte Ideallinie
  im Schnee. Dieselbe Formel steht an drei Stellen und muss zusammenpassen:
  `makeRunDressing` (Stangen), die Gäste-Linie in `updateGuests` und `raceSetup` (Tore fürs Selbstfahren, aus dem
  gebauten Modell gerechnet). Dazu Fangzäune und karierte Ziellinie.
- `SkiRun.js`: jedes Tor muss auf seiner Seite AUSSEN umfahren werden, sonst `RACE_PEN` Strafzeit. Im Ziel gibt es
  je nach Richtzeit der Strecke (`rn.par` = Gold, aus Länge und Gefälle: `RACE_V0`/`RACE_V1`) Gold, Silber oder Bronze
  (`MEDALS`), Preisgeld nur für eine neue Stufe (`deps.raceDone`), Punkte, und die eigene Bestfahrt fährt als blasser
  Geisterfahrer mit (`bestRuns`, `stepGhost`; nur für die Sitzung). Das HUD zeigt Tor-Zähler, Strafe und Medaillenzeiten.
  Die beste Stufe steht in `sim.aRace` (Zieltyp `race_medal`: 1 Bronze, 2 Silber, 3 Gold).
- Ereignis „Vereinsrennen" (`EVENTS.race`, nur mit Rennstrecke): mehr Andrang; holt der Spieler in der Zeit selbst eine
  Medaille, steigt die Prämie.
- Prüfen: `__mtCam.runAt(x, z)` liefert Tore und Richtzeit; eine Fahrt lässt sich mit `ski().start/setInput/step` vorspulen
  (zwischen zwei Fahrten `ski().stop()`).

## Wettkampfstrecken und Wettkämpfe (Dez. 2026)
- Wunsch des Nutzers: Wettkämpfe zu einem festen Datum, bis dahin muss die Infrastruktur stehen; die alte Rennstrecke sei
  „nur so ein Touristending“ – sie heißt jetzt „Gäste-Rennstrecke“ und bleibt, wie sie ist.
- **Strecken** (`RaceCourse3D.js`, Gebäude `race_sl` Slalom 84 Kacheln, `race_gs` Riesenslalom 150, `race_dh` Abfahrt 260;
  Menü „Extras“ → „Wettkampfstrecke“, ab Level 3 / 4 / 6): Durchfahrtsanlagen auf EXTRABREITER Piste wie die
  Gäste-Rennstrecke, aber sie FOLGEN dem Pistenverlauf – `pisteRunAt(…, curvy)` verlangt nur, dass die Piste über die Länge
  höchstens 14 % seitlich von der Sehne abweicht, und liefert `bendA(längs) → quer` (Lage der Pistenmitte zur geraden
  Achse). `COURSES` ist die EINE Tabelle für Torabstand, Versatz, Ideallinie (`courseGates`, `courseLine`): Modell,
  Gäste-Linie (`updateGuests`, Zweig `COURSES[rn.type]`) und Zeitnahme (`raceSetup`) lesen sie. `makeCompCourse(type,
  { bend, ground })` baut beim Platzieren neu (das Modell aus `BUILD_DEFS` ist nur die gerade Vorschau): alles Feste EIN
  Netz mit Eckfarben (Starthaus, Fangzäune dem Boden nach, Zielbogen, Tribüne, Anzeigetafel, Kameraturm), Linien im Schnee
  ein zweites Netz, einzeln nur die Stangen. ACHTUNG Name: `makeRaceCourse` in `Buildings3D.js` ist eine alte, andere Funktion.
- **Kippstangen:** jede Stange (Slalom) bzw. jedes Flaggentor (RS, Abfahrt) hängt in einer eigenen Gruppe und kippt am Fuß:
  `userData.knock(i, richtung, kraft)` gibt ihr einen Stoß, `userData.update(t)` lässt sie als gedämpfte Feder
  zurückschwingen (schlägt bei 1,45 rad auf den Schnee). Die Spielfigur räumt ab, wenn sie näher als 0,75 an der Stange
  vorbeifährt (`q.knock` aus `skiRunAt`), Slalom-Gäste an jedem Tor.
- **Selbst fahren:** `skiRunAt` meldet Wettkampfstrecken als `type: 'racecourse'` mit `course`, `label`, `fin` (Ziellinie),
  `knock`; die Tore tragen `sg` (auf welcher Seite außen ist) und `tol`. Quer wird zur geraden Achse gerechnet, die Tore
  enthalten den Pistenbogen schon. Richtzeit: Formel der Gäste-Rennstrecke mal `COURSES[…].par`. NICHT an Probefahrten
  abgeglichen (der Testhang war zu steil, die Selbstlenkung des Prüfskripts zu grob) – Urteil des Nutzers einholen.
- **Wettkämpfe** (Block „WETTKÄMPFE“ vor `eventTick` in `Scene3D.js`): `sim.dayNo` zählt die Spieltage (30 s). Sobald Bahn
  und Piste stehen, vergibt der Verband einen Termin (`sim.compDay`, `COMP_LEAD` 15 Tage voraus, beim ersten 18). Disziplin
  reihum aus `COMP_DISC` (Slalom, Biathlon, Halfpipe, Riesenslalom, Skispringen, Abfahrt – nur was im Level baubar ist, `min`
  = Level-Index wie `UNLOCK`), Klasse nach ausgerichteten Wettkämpfen (`COMP_TIERS`: Vereinsmeisterschaft … Weltcup, mit
  Bettenzahl und Preisgeld). Am Termin: steht alles (`compNow().needs`: Anlage, Betten, Pistenzustand ≥ 55 %), läuft der
  Wettkampf 120 s als Ereignis (`ev.comp`, Andrang ×1,5, Zuschauer an der Strecke über `userData.setCrowd`), danach
  Preisgeld, Ruf, nächste Klasse; eine eigene Medaille auf der Strecke erhöht das Preisgeld. Fehlt etwas: Absage, Ruf sinkt.
  Funk erinnert 5 Tage und 1 Tag vorher. HUD: Punkt „Wettkampf in N T“ in der `GameIsland` (`setOnComp`, Prop `comp`) mit
  Abhakliste. Spielstand: `dayNo`, `compN`, `compDay`, `compWon` in `SIM_KEYS`. Level 1 hat keine Wettkämpfe.
  Prüfen: `__mtCam.comp()`, `dayAdd(n)`, `compIn(tage)`, `compTick()`, `eventStep(dt)`.
- **Tribünen, Klassen bis „Winterspiele“, Start im Starthaus, Lenkhilfe** (Dez. 2026, Wunsch: Tribünen am Hang, Wettkämpfe je
  Level verschieden groß „von Vereinsmeisterschaft bis Olympia“, Zuschauerkapazität und Preis nach Level, Start am Starthaus,
  „ein bisschen adaptiver durch die Strecke“): `STANDS` in `RaceCourse3D.js` = sechs Ausbaustufen der Tribünen im Zielraum
  (300 / 1.500 / 5.000 / 12.000 / 25.000 / 40.000 Plätze; Preis je Stufe 150.000 … 3,2 Mio. €). Gebaut in Abschnitten, jeder auf
  seiner Geländehöhe (treppen sich den Hang hinunter), ab Stufe 2 beidseitig, kleine mit Dach, große mit Lichtmasten;
  Zuschauer sitzen auf `seatAt`. Werkzeug „Tribünen ausbauen“ (Menü „Extras“, `tool: 'terra'`, `kind: 'stand'`, wie die
  Mittelstation): Strecke anklicken → bestätigen → nächste Stufe (`upgradeStand` baut das Modell über `userData.setStand` neu
  und rodet den Wald dort, `standClear`). `userData.update` der Strecke ist ein fester Umschlag um `upd` (die Funktion steht
  in `updaters`). Spielstand-Aktion `su` (Ort der Strecke, je Stufe eine). `COMP_TIERS` hat sieben Klassen mit `seats`
  (Tribünenplätze, nur bei Slalom/RS/Abfahrt verlangt), `beds`, `prize`, `ticket`; `compCap()` deckelt die Klasse nach Level
  (je zwei Level eine mehr: 2. Level Bezirkscup … 11. Level und Sandbox Winterspiele). Der Name „Olympia“ wird NICHT benutzt
  (geschützt) – es heißt „Winterspiele“. Einnahmen = Preisgeld + Eintritt (`crowd × ticket`; an Rennstrecken so viele
  Zuschauer wie Plätze, höchstens ein Viertel über dem Soll). Prüfen: `__mtCam.standUp(n)`.
  Selbst fahren: wer sich auf einer Wettkampfstrecke absetzt, steht oben im Starthaus mit Blick bergab (`dropSki` →
  `skiRun.start(x, z, { th, drop, say })`; Prüfen: `__mtCam.dropSki(x, z)`). Lenkhilfe (`SkiRun.js`, nach der Lenkzeile):
  im Rennen auf einer Wettkampfstrecke zieht die Figur von selbst auf einen Punkt voraus auf der Linie außen von Tor zu Tor
  (80 % der Drehrate ohne Eingabe, 30 % wenn der Spieler lenkt). Gemessen auf sehr steilem Testhang ohne jede Eingabe: Slalom
  7 von 9 Toren, Riesenslalom 7 von 11 – eine Hilfe, kein Autopilot. Ob sie so gewollt ist: Urteil des Nutzers einholen.
- **Wertungslauf als geführter Ablauf** (Dez. 2026, Wunsch: Lauf auswählen, im Starthaus stehen, Countdown, selbst starten, Stockschub,
  im Ziel von selbst bremsen, Kamerakreis mit Zeit und Platz; `comp`, `beginComp`, `compStep` in `SkiRun.js`, `RaceCard` in
  `World3D.jsx`): auf einer Wettkampfstrecke bietet das HUD „<Disziplin> fahren · ins Starthaus“ an (`raceOffer`, Taste G –
  `skiGlide` fällt zuletzt auf `startRace` zurück; Schnittstelle `skiRace`, `skiRaceEnd`); wer sich dort absetzt, beginnt gleich
  so (`dropSki` → `start(…, { comp: true })`). Phasen: `count` (3 s, Töne `sound.beep`, Kamera schräg von VORN aufs Starthaus) →
  `ready` („LOS!“ – „vorwärts“ muss NEU gedrückt werden, die Reaktionszeit zählt mit zur Anzeige) → `run` (Stockschub `kickS`:
  rund 1 s kräftiger Antritt mit Doppelstock-Haltung über `pushK`; wer die Strecke verlässt, bricht ab) → `brake` (dreht in die
  Achse, bremst von selbst) → `show` (steht, die Kamera kreist in 11 s einmal um die Figur, Ergebnistafel). Ergebnis `comp.res`:
  Zeit, Strafen, Medaille, Platz in einem Feld aus 29 ERFUNDENEN Namen (`FIELD`; Zeiten aus der Richtzeit gestreut, je Strecke für
  die Sitzung fest – `fields`), Rückstand, Ausschnitt der Rangliste. Die Tafel steht am Rechner rechts, am Handy unten (mittig
  verdeckte sie die Figur). Die Lenkhilfe zielt nach dem letzten Tor auf die Mitte der Ziellinie (`q.bend` aus `skiRunAt`).
  Ohne Wertungslauf (einfach in die Strecke fahren) gilt weiter der alte Selbststart. Prüfen: `ski().__comp()`.
- **Wertungslauf, Nachtrag** (Dez. 2026, Urteil des Nutzers: Start am Haus „klappt noch nicht so gut“, Startuhr soll piepen, Tore
  zu eng für Vollgas, Hilfe soll man nicht merken, Abbremsen und Zeit kamen im Spiel nicht): (1) Der Lauf brach ab, sobald man
  den schmalen Streckenstreifen verließ (weit ausholen genügte) – deshalb weder Bremsen noch Tafel. `skiRunAt(x, z, wide)` zählt
  während eines Laufs 9 Kacheln seitlich und 10 hinter dem Ende noch dazu; und JEDER Lauf auf einer Wettkampfstrecke endet mit
  Abschwingen und Tafel, auch ohne Starthaus (`finishRace` legt `comp` dann selbst an). (2) Startuhr: kurze Pause, fünf kurze
  Pieptöne im Sekundentakt (800 Hz), Startton höher und lang (`COUNT_LEAD`, `COUNT_N`, `sound.beep` = reiner Sinus); wer die
  Taste schon hält, kommt 0,4 s später weg statt hängen zu bleiben. Die Figur steht vorn an der Startschranke (`-hl + 1,25`).
  (3) Tore weiter gesteckt (`COURSES.step`: Slalom 11, RS 18, Abfahrt 32 Kacheln) und großzügiger gewertet (`tol`).
  (4) Unauffällige Hilfe im Lenkhilfe-Block: liegt die Figur innen von der Linie, wird sie quer leicht hinausgezogen (höchstens
  rund 1,4 Einheiten/s, nahe am Tor mehr), und über dem Tempo, bei dem die Bögen gehen (`vEasy`: 10,5 / 14 / 19), bremst der
  Schnee etwas mehr. Gemessen ohne jede Lenkeingabe bei Dauerschuss: Slalom 6 von 7 Toren. Nicht als sichtbaren Autopiloten ausbauen.

- **Wertungslauf, zweiter Nachtrag** (Dez. 2026, Urteil des Nutzers: von oben ans Starthaus gefahren kam kein Angebot; „die fahren
  mitten durch die Riesenslalom-Tore“; Hilfe „arg stark – man muss nur Gas geben“): (1) `nearStart()` in `SkiRun.js` bietet den Lauf
  schon bis 10 Kacheln OBERHALB des Starts an (`runAt(…, true)`). (2) Die Flaggentore (RS, Abfahrt) zeigen jetzt nach INNEN: die
  äußere Stange steht bei `off`, gefahren wird außen um sie herum – vorher lag das Tuch von `off` nach außen und die Ideallinie
  (`amp`) ging mitten hindurch. Nicht wieder umdrehen. (3) Hilfe zurückgenommen: Selbstlenkung 50 % (22 % wenn der Spieler lenkt),
  Querzug schwächer, KEINE Tempobremse mehr; über `vEasy` lässt alle Hilfe nach (`hk`, nach 3,5 Einheiten/s nur noch 15 %) – Vollgas
  kostet Tore. Im Rennen heben kleine Kanten nicht mehr ab (Schwelle 0,75). Gemessen ohne Lenkeingabe auf steilem Testhang: Slalom
  bei gezügeltem Tempo (um 9) 6 von 7 Toren, bei Dauerschuss 3 verpasst; Riesenslalom bei 12,5: 7 von 8. ACHTUNG beim Prüfen: kurzes
  Antippen von „bremsen“ ist ein Hüpfer – ein Testfahrer, der die Bremse flattern lässt, hängt nur in der Luft.

- **Sprungkanten, kurvige Strecken, Wettkampftag, Ziele** (Dez. 2026, Wunsch: Abfahrt mit Kanten und weiten Sprüngen, Strecken sollen
  Kurven folgen, am Wettkampftag „soll was los sein“, Levelziele an Wettkämpfe koppeln):
  (1) Kanten: `DH_JUMP`, `courseJumps`, `courseBump` in `RaceCourse3D.js` – nur `race_dh`, zwei Geländekanten (6 Kacheln nach Tor 1
  und 4: langer flacher Anstieg, kurzer Abbruch, blaue Absprunglinie). Eine glatte Schneefläche AUF der Piste wie beim Kicker
  (`o.snowMat`), das Gelände bleibt. Fahrfläche: `courseHeight` in der Szene (Spielfigur über `skiSurfaceAt`, Gäste über `runLift`).
  Gemessen im Wallis bei Dauerschuss: erste Kante rund 10 m (Tempo 10), zweite rund 32 m (Tempo 18), danach alle Tore getroffen.
  (2) Kurven: `spanAt` in `pisteRunAt` fasst den Pistenbogen so weit, dass seine SEHNE die Streckenlänge hat; abgelehnt wird erst,
  wenn die Piste mehr als gut 40° von der Sehne wegdreht oder seitlich über 30 % der Länge ausschert. Grund der letzten Ablehnung:
  `__mtCam.why()`.
  (3) Wettkampftag: `eventKit` (Werbebanden erfundener Marken `SPONSORS`, Flutlichtmasten mit Lichtkegeln, Fahnen, aufgeblasene
  Bögen, Videowand), an Strecken über `buildEvent` in `setCrowd(true)`, dazu dichtes Publikum am Zaun. Anlagen ohne Strecke
  (Schießstand, Halfpipe, Schanze) bekommen einen Ring `makeVenueDressing` (`venueDress`/`compCrowd` in der Szene, `venueKits`).
  `setEventNight(dunkel)` regelt die Kegel (tags ein Hauch). ACHTUNG: die Szene hängt die Teile der Strecke in ihre eigene Gruppe
  um – Nachträgliches gehört an `crowd.parent`, nicht an `g` (so war die ganze Ausstattung erst unsichtbar). Prüfen:
  `__mtCam.venue(art, an, dunkel)`, an Strecken `mesh.userData.setCrowd(true)`.
  (4) Klassen und Ziele: jedes Gebiet beginnt zwei Klassen unter seiner höchsten (`compTierNow`), `sim.compTop` merkt die höchste
  ausgerichtete Klasse (1 = Vereinsmeisterschaft … 7 = Winterspiele; `getStats().compTier`, `compsHeld`). Zieltypen `comps_held`
  und `comp_tier` in `constants/campaign.js`; Level 2…11 tragen je eines (2: ein Wettkampf … 10: Weltmeisterschaft, 11: Winterspiele).
  Ein Ziel darf nie über `compCap()` des Levels liegen.
- **Halfpipe am Rand** (Dez. 2026, „smoother integrieren“; `pipeK` in `Scene3D.js`): die starre Ebene gilt nur noch im Kern; zum Rand
  der Schneeform hin gehen Gelände, Schneeform und Fahrfläche (`pipeWorldY`) GEMEINSAM in den gewachsenen Hang über (`strip.hill` =
  Höhen vor dem Eingriff). Vorher lag die Anlage an welligen Steilhängen als Platte mit Stufen an allen vier Kanten. Im Randstreifen
  wird das Gelände etwas abgesenkt (`sink`), sonst stechen seine Kanten durch die Form.

- **Rennsprung, Eiskanten, zerfahrene Piste** (Dez. 2026, Urteil des Nutzers: im Rennen machte die Figur beim Sprung einen Trick):
  solange ein Rennen läuft (`race` bzw. `comp.ph === 'run'`), ist jeder Sprung `jump.race` – keine Tricks, auch keine kleinen; die
  Figur bleibt in der Hocke und rudert mit den Armen (Zweig `jump.race` in `poseSkier`). Nicht wieder Tricks zulassen. Ton: im Rennen
  kratzen die Kanten in der Kurve eisig (`ice`, `ice2` in `SkiSound.js`: schmales hohes Rauschband, das flattert; `sound.update({ ice })`),
  auf zerfahrener Piste halb so stark. Pistenzustand: `deps.pisteGroom(x, z)` (Szene) → `roughS` in `SkiRun.js` (ab Zustand unter 60 %,
  voll bei 15 %): mehr Ausgleichsbewegungen und Rucke, die Spur zittert leicht, es bremst etwas. Gemessen bei Zustand 10 %: Abfahrt
  weiter fahrbar, alle Tore, rund 2,4 s langsamer. Prüfen: `__mtCam.wearAll(0…1)`, `ski().__state().rough`. Den Ton hat hier niemand gehört.
- **Slalom: an die Stange, Stangenschlag, Schützer** (Dez. 2026, Urteil des Nutzers: Slalomtore „fast nicht zu bekommen“, die Figur soll
  immer direkt an die Tore heranfahren und die Kippstange mit der gegenüberliegenden Hand wegschlagen): nur `race_sl` (`sl` im
  Lenkhilfe-Block von `SkiRun.js`) – Ziellinie 0,34 neben der Stange statt 0,8, Selbstlenkung 95 % (55 % wenn der Spieler lenkt, dessen
  Lenkung zählt dann nur halb), Querzug in BEIDE Richtungen auf die Linie; Hilfe lässt erst ab 13,5 Einheiten/s nach (`vEasy`) und bei
  wildem Hin-und-her-Lenken (`wildS`: jeder schnelle Richtungswechsel +0,34, klingt ab). Gemessen ohne Lenkeingabe auf sehr steilem
  Testhang: 7 von 7 Toren, auch im Dauerschuss. Schlag: an jedem Tor mit Stangenkontakt `punch` – die ÄUSSERE Faust geht quer vor den
  Körper (`crossL/R` auf `armOutL/R`). Schützer: `ud.setGuards` in `SkiFigure.js` (helle Schienbeinschalen bis übers Knie, Faustschutz
  am Stockgriff), an nur im Rennen auf der Slalomstrecke. RS und Abfahrt sind unverändert. Prüfen: `__state().punch`, `.wild`.
- **Slalom-Seite, Ziel bei mehreren Strecken, Wiederholung** (Dez. 2026, Urteil des Nutzers: Figur fuhr auf der „falschen Seite“ der
  Slalomstange; im Ziel kamen weder Bremsung noch Zeit; Wunsch: bei jedem Zieleinlauf die besten Momente als 5-Sekunden-Video):
  (1) Die Figur kam oft knapp INNEN an der Stange an (wegen `tol` 0,75 trotzdem gewertet). Jetzt Ziellinie 0,5 außen, kurz vor der Stange
  wird Fehlendes zügig nachgeholt (`lack`), `tol` im Slalom 0,3, und im Slalomrennen hebt die Figur gar nicht mehr ab (in der Luft half
  niemand). Gemessen: bei gezügeltem Tempo alle Tore rund 0,3 außen neben der Stange. (2) Lagen zwei Strecken hintereinander auf EINER
  Piste, griff während des Laufs der breite Streifen der Nachbarstrecke – der Lauf lief ohne Ziel in die nächste Strecke weiter.
  `skiRunAt(x, z, wide, pref)`: der laufende Lauf (`pref` = `rn`) geht vor, dann wer wirklich auf einer Anlage steht, zuletzt der breite
  Streifen. (3) Wiederholung (`REP`, `recFrame`, `pickMoments`, `beginReplay`, `stepReplay` in `SkiRun.js`): im Lauf wird 30-mal je
  Sekunde Ort, Drehung und das Argument von `setPose` gemerkt (`setPose` ist dafür umhüllt), dazu Ereignisse (Stangenkontakt, Sprung,
  Höchsttempo). Nach dem Abschwingen Phase `replay`: die drei besten Augenblicke je 1,4 s bei 80 % Tempo aus fester Kamera INNERHALB der
  Strecke (Seite zur Streckenmitte, lange Brennweite), die Stange kippt noch einmal; danach `show` mit Tafel. Jede neue Eingabe
  überspringt. HUD: Zweig `replay` in `RaceCard` (Balken, „Die besten Momente“), die Klasse `mt-replay` an der Wurzel blendet das übrige
  HUD aus. Prüfen: `ski().__comp()` (`clip`, `ri`).
- **Rennen: Kurvenlage, Schneefahne, Flaggenwerbung, früher Stangenschlag** (Dez. 2026, Wunsch des Nutzers; `asS`, `raceS`, `punchGate` in
  `SkiRun.js`): die Lenkhilfe dreht `th` direkt, ohne `steerS` – die Figur stand deshalb im Rennen fast aufrecht. Ihr Ausschlag wird jetzt
  als Lenkausschlag gemerkt (`asS`) und zählt im Rennen für Schräglage (kräftiger, Deckel 1,12 rad) und Staub mit. Scharfe Bögen im Rennen
  (`sharp`) werfen eine dichtere, weiter seitliche, weiterhin FLACHE Fahne (Vorrat `DUST_N` 700, Staub rein weiß). Stangenschlag: beginnt
  rund 0,36 s VOR dem Slalomtor (einmal je Tor: `punchGate`), dauert rund 0,8 s mit weicher Hüllkurve (Höhepunkt am Tor) – vorher ein
  kurzer Ruck erst am Tor. Flaggentore (RS, Abfahrt) tragen in der Tuchmitte einen kleinen weißen Schriftzug einer erfundenen Marke
  (`flagAdGeo`, `flagAdMat` in `RaceCourse3D.js`, aus `SPONSORS`; hängt am Kippgelenk). Schneegeräusch (`edge` in `SkiSound.js`) rund
  die Hälfte lauter, auch geradeaus ein leises Rauschen – gehört hat es hier niemand.
- **Rennhaltung, Schlaghand, Werbung kippt mit** (Dez. 2026, Urteil des Nutzers: Haltung „nicht ganz authentisch“, geschlagen wird mit der
  dem Tor GEGENÜBERLIEGENDEN Hand, die Werbung löste sich vom umkippenden Tor): (1) `punchL = side < 0` – gemessen schlug vorher die
  torseitige Hand vom Tor weg. Nicht wieder umdrehen; prüfen über die Lage beider `ud.hands` zur Stange. (2) Schräglage je Disziplin
  (`leanCap` in `poseSkier`: Slalom 0,6 · RS 1,0 · Abfahrt 0,8) und starker Hüftknick im Rennen (`rollT`: Slalom 92 %, sonst 70 % der
  Schräglage zurück) – mit voller Schräglage lag die Slalomfigur wie gestürzt neben der Stange. Slalom (`slK`): keine Hocke, beide
  Fäuste vorn vor der Brust, Stöcke nach hinten oben; der Schlagarm streckt sich waagrecht nach vorn quer zur Stange. RS/Abfahrt:
  Hocke mit flachem Rücken zwischen den Toren, am Tor tief mit der Innenhand am Schnee. (3) Stangen und Werbung hängen gemeinsam in
  `tip` (= `piv.children[0]`, das Teil, das kippt). Fotos echter Rennen ließen sich hier nicht laden – Haltung nach Kenntnis gebaut.
- **Strecken in Kurven, natürliche Torfolge** (Dez. 2026, Wunsch: Abfahrt und Riesenslalom auf „noch krümmere“ Pisten, die natürliche
  Streckenführung einbeziehen; `courseLayout(type, bend)` in `RaceCourse3D.js`): EINE Quelle für Tore, Ideallinie und Zaunbreite einer
  GEBAUTEN Strecke (`g.userData.layout`, in der Szene `rn.layout`: Gäste-Linie, `raceSetup`, Streifenbreite in `skiRunAt`).
  `courseGates`/`courseLine` gelten nur noch für die gerade Vorschau und die Sprungkanten. Slalom bleibt im Wechsel. RS/Abfahrt lesen
  die Krümmung des Pistenbogens (zweite Differenz von `bend`): in einer deutlichen Kurve steht die Stange auf der KURVENINNENSEITE –
  auch zwei, drei Tore hintereinander auf derselben Seite –, Tore mit der Kurve schwingen weniger aus, quer wird mit der Schräge der
  Piste zur Achse gestreckt (`k`). `spanAt` in `pisteRunAt`: lange Strecken (über 100 Kacheln) dürfen in der Mitte bis gut 55° von der
  Sehne wegdrehen und bis 45 % der Länge seitlich ausscheren; an Start und Ziel bleibt es bei gut 40° (Starthaus und Zielraum stehen
  in der Achse). Gemessen im Wallis ohne Lenkeingabe bei Tempo 12,5: RS auf S-Kurve mit 23 Kacheln Ausschlag, alle 8 Tore. Die Abfahrt
  auf Kurve ist NICHT gefahren (kein Testhang mit 260 Kacheln).
- **Figur folgt dem Konto** (Dez. 2026, „am Computer noch die alte Figur, am Handy die neue“; `auth/outfitSync.js`, `putStore`,
  `outfitBlob`, `adoptOutfit` in `SkiOutfits.js`): die Auswahl lag nur je Gerät in `localStorage`. Jetzt trägt jede Änderung einen
  Zeitstempel (`<Schlüssel>.t`) und geht 5 s später als Spielstand mit der Kennung `_outfit` ans Konto (kein neuer Worker nötig);
  beim Start gilt der jüngere Stand. Wachsverbrauch stempelt nicht (`quiet`). Eine alte Auswahl OHNE Stempel wird nicht hochgeladen –
  sonst gewänne das Gerät, das zufällig zuerst öffnet; man ändert einmal etwas an der Figur, dann wandert sie.
- Schnauzer und Bart sitzen in der Gesichtsmitte (`vc` in `beardMap`, `SkiBody.js`): die Mitte der Hauttextur liegt NICHT bei v = 0,5 –
  sie wird aus den roten Lippenpunkten gemessen. Der Schnauzer ist ein Bogen, der zu den Mundwinkeln schmaler wird.
- **Nebelfetzen** (Dez. 2026, Wunsch: „ganz kleine, flaue Wolken bzw. Nebelfelder, die manchmal durch die Berge ziehen“; `Mist3D.js`,
  `updateMist` in der Szene, ab Stufe 3): neun Felder aus je 15 weichen, flachen Tafeln (EIN Netz, ein Zeichenaufruf, Lage der Felder als
  Uniform-Feld), entstehen an Hängen in mittlerer Höhe, ziehen mit dem Wind, lösen sich nach ein bis zwei Minuten auf und entstehen
  woanders neu. Gegen die Sonne leuchtet der Dunst in der Sonnenfarbe auf (`vSun`). Menge: morgens/abends am meisten, bei Sturm und
  nachts kaum. Auf weißem Schnee sind sie nur ein Hauch – deutlich vor Wald und Fels; der Grundton ist deshalb leicht blaugrau.
  Prüfen: `__mtCam.mist(0…1)` (feste Menge, gibt das Netz zurück; `userData.fields` = Orte).

## Pisten abreißen, Lawine, Luftverkehr
- **Piste abreißen** (`removePiste` in `Scene3D.js`): Abriss-Werkzeug auf eine Piste (`pisteRouteAt`) merkt sie vor (rote
  Linie, immer mit Bestätigung – auch mit der Maus), 30 % Erstattung. Entfernt wird alles, was `buildPistePath` in die
  Szene gelegt hat (`rt.parts` = die Szenen-Kinder ab `sceneMark`), dazu Anlagen auf der Piste; Gäste planen neu.
  Spielstand-Aktion `dp` (Anfangspunkt der Piste). Loipen (`dq`), Rodelbahnen und Bahnen (`dl`) lassen sich inzwischen ebenfalls abreißen.
- **Lawine** (Ereignis `EVENTS.avalanche`): `planAvalanche` sucht oberhalb einer Piste eine Falllinie, `startAvalanche`
  lässt die Staubwolke hinunterlaufen (`updateAvalanche` im Bildtakt), `avalancheDamage` setzt getroffene
  Pistenabschnitte auf Zustand 0, legt eine getroffene Bahn über den Pannen-Ablauf still (`startBreakdown(L,
  'avalanche')`), verschüttet bis zu zwei Fahrer und legt den Lawinenkegel hin: Schollen und Brocken als Instanzen
  (`A.lumps`, zum Auslauf hin breiter). Jede Raupe räumt sie in ihrer Breite sofort weg – `groomAround` ruft
  `clearDebris`, egal ob die Raupe allein fährt oder der Spieler. Das Ereignis ist geschafft, sobald auf den Pisten
  kein Brocken mehr liegt (`pisteDebrisLeft`) und alle Bahnen laufen; was im freien Gelände liegt, zählt nicht.
  Prüfen: `__mtCam.avalanche()`, `avaStep(t, dt)`, `avaState()`, `debris()`, `groomAt(gx, gy, r)`.
- **Luftverkehr** (`AirTraffic3D.js`, `updateAir`): solange eine Werbekampagne läuft (`eco.ad.daysLeft > 0`), fliegt alle
  ein bis zwei Minuten ein Flugzeug mit Banner („SKI <Ort> – JETZT!") quer übers Gebiet. Steht ein Gleitschirm-Startplatz,
  starten tagsüber alle 15 bis 35 Sekunden Gäste (höchstens sechs zugleich; seltener sah man sie praktisch nie), gleiten zum Hauptort und bringen bei der Landung eine kleine
  Gebühr. Prüfen: `__mtCam.air().force('plane' | 'glider')`, `airStep(t, dt)`, `air().state()`.
- **Rundflüge** (Gebäude `heliport`, Menü „Extras", ab dem 6. Level; `makeHeliport`, `makeTourHeli` in `Scene3D.js`,
  Ablauf `stepTours` in `AirTraffic3D.js`): je Heliport ein blau-weißer Heli, der tagsüber bei genug Betrieb abhebt,
  eine Schleife um den Gipfel fliegt (Höhe über Grund) und wieder landet; jeder Flug bringt Geld (`onTour`).
  Prüfen: `air().forceTour()`, `air().tourState()`.
- **Rundflug selbst fliegen** (`catOffer.kind === 'tour'` am Heliport, `deps.tour` in der Szene, `stepTour` in
  `SkiRun.js`): derselbe Heli wie bei der Rettung (`isHeli(kind)`), statt Verletzten gibt es fünf Wegpunkte rund um den
  Gipfel (blaue Lichtsäulen, `tour.route`), danach landen am Heliport – das zahlt die Rundflug-Einnahme (`tour.done`)
  und Punkte, dann beginnt die nächste Runde. Solange der Spieler fliegt, pausieren die Rundflug-Helis (`tourPaused`).
- **Wolken** (`makeClouds` in `Sky3D.js`): jede Wolke ein Haufen aus mehreren Puscheln, die atmen und sich gegeneinander
  verschieben; sie ziehen sichtbar mit dem Wind der Szene. Alle Puschel sind direkte Kinder der Gruppe (die Szene
  blendet sie einzeln aus, Grunddeckkraft in `userData.op`).

## Liftpannen und Werkstatt
- `updateBreakdowns` in `Scene3D.js`: alle paar Minuten (`BREAK`) bleibt eine fertige Anlage stehen (`route.broken`),
  an der Talstation steigt Rauch auf (`makeSmoke`). Es ist immer nur eine Anlage defekt. Die Anlage läuft auf einer
  eigenen Uhr (`liftClock` in `constructLift`): bei einer Panne bleibt sie stehen, Fahrzeuge und Mitfahrer halten an,
  niemand steigt ein.
- Mit Werkstatt rückt der Mechaniker auf dem gelben Skidoo aus (`mechFleet`, eines je Werkstatt; Fahrmodell wie das
  Rettungs-Skidoo), repariert (`fixSecs`) und fährt zurück. Ohne Werkstatt kommt der Kundendienst: `extSecs` Wartezeit
  und `extCost`. Wird währenddessen eine Werkstatt gebaut, übernimmt sie. Funk spricht „Lois · Werkstatt" (`who: 'tech'`).
  Die Werkstatt ist deshalb ab dem ersten Level baubar.
- Prüfen: `__mtCam.breakLift()` löst eine Panne aus, `breakStep(t, dt)` spult sie vor, `breakState()` zeigt die Phase.

## Tiefschnee
- Grundton (Vorbild: GeoPeaks): Sonnenschnee eine Spur warm/cremig (`directDiffuse` im Schnee-Material), Schatten
  am Tag kräftig blau (`snowU.uShade` in `applyDaylight`) – der Kontrast macht das Relief.
- Aussehen: `snowU.uPowder` (aus `weather.powder`) schaltet im Schnee-Material (`SnowSurface.js`) den Neuschnee-Look zu:
  heller und reiner, weiche Kissen statt Windrippen (zweite, weite Normalenstörung, Blau in den Mulden), Samtglanz
  bei flachem Blick, dichteres Glitzern. Das Glitzern besteht aus kleinen RUNDEN Punkten je Zelle in zwei Größen,
  leicht farbig gebrochen, jeder mit eigenem Takt (`uTime`) – ganze Zellen aufblitzen zu lassen sah aus wie Konfetti.
  In der Luft funkelt bei Sonne und Neuschnee Diamantstaub (`updateDiamondDust` in `Scene3D.js`, ab Qualitätsstufe 3).
  Die Staubfahne der Spielfigur (`stepDust`) ist im Tiefschnee höher, breiter und steht länger.
- `weather.powder` (0…1 ≙ bis rund 60 cm): wächst bei Schneefall, setzt sich danach über Minuten (tagsüber
  schneller). Abseits von Piste und Loipe (`deepS` in `SkiRun.js`) bremst er, die Ski drehen träger, die Figur sinkt
  ein und schwimmt mit Tempo auf, es staubt kräftiger und die Spur wird zur Furche; zu Fuß stapft es sich mühsam.
  Das HUD zeigt die Tiefe in Zentimetern.

## Eisbahn (Eishockey)
- `IceRink3D.js` (`makeIceRink`, Gebäude `eisbahn`): Feld mit Linien, Bande mit Eingang vorn in der Mitte (lokal
  +z), zwei Tore, Torhüter, Puck. Das Spiel steckt in `userData.rink` (`step`, `touch`, `shoot`, `onGoal`), alles in
  Koordinaten der Bahn; `userData.update` treibt Puck und Torhüter auch ohne Spieler an.
- Szene: `rinkAt(wx, wz)` rechnet Weltpunkte in die Bahn um (`inside` = auf dem Eis, `zone` = Eis samt Vorplatz,
  dort darf die Spielfigur trotz Baufläche hin); `skiSurfaceAt` liefert auf dem Eis dessen Höhe. Die Gäste laufen
  ihre Ellipse jetzt in der Ausrichtung des Gebäudes.
- Spielfigur (`ice` in `SkiRun.js`): Schlittschuhe und Schläger statt Ski und Stöcken (`setIce` in `SkiFigure.js`),
  „vorwärts" läuft, ohne Eingabe gleitet sie aus. „Bremsen" ist am Puck der Schuss, in Fahrt ein kleiner Sprung
  (links/rechts dreht, anderthalbfache Drehrate, keine Salti – gewertet wie die anderen Tricks), im Stand die
  Bremse. Der Puck wird durch Berühren geführt. Aufs Eis und herunter geht es nur durch den Eingang; an der Bande
  prallt man ab.

## Landschaft, Umland, Schnee
- **Erzeugung** (`engine/terrainGen.js`): kein Aufaddieren breiter Kuppeln mehr (das ergab in jedem Level einen
  runden Klumpen in der Kartenmitte), sondern ein **Gratnetz**: Gipfel aus der Vorlage des Levels (`MASSIFS`),
  Kämme mit Sätteln dazwischen, Seitengrate, ein Haupttal vom Kartenrand Richtung höchstem Gipfel, Nachbarberge
  rings um das Spielfeld. Alles wird weich vereinigt und durch ein Rauschfeld verzogen. Danach Glätten,
  Wald (zusammenhängende Bestände über einen Rang, Anteil je Level), Meer, Bäche, Seen, Startlinie.
  `TERRAIN_GEN` hochzählen, sobald sich das Ergebnis ändert – Spielstände hängen an der Landschaft.
- **Umland:** `buildLevelWorld()` erzeugt ein größeres Stück Gebirge (`OUTER_MARGIN` Kacheln je Seite); das
  Spielfeld ist dessen Mitte. `world.outer` = ganzes Gebiet (das Spielfeld liegt bei `offset`), `world.far` =
  dieselbe Landschaft als Formel für die Ferne. Die Szene gräbt Gewässer im ganzen Gebiet ein und schreibt
  Änderungen am Spielfeld zurück (`syncOuter`).
- **Zeichnen des Umlands** (`Surround3D.js`): ein Ringnetz von der Spielfeldkante bis in den Horizontdunst,
  an der Kante Punkt für Punkt deckungsgleich (Höhe, Farbe, Normale – `recomputeTerrainNormals` in der Szene
  gibt den Randpunkten des Spielfelds dieselbe Normale). Wald: bis `BELT_END` hinter der Kante dieselben Bäume
  wie innen (`forestBelt`), dahinter einfachere, weiter draußen zeichnet das Material die Kronen in den Boden.
  `surround.userData.heightAt` ist die gezeichnete Höhe (Kamera, Bäume). Es gibt keine Schürze und keine
  Ringkulisse mehr – nichts davon wieder einführen.
- **Schnee** (`SnowSurface.js`): Die Eckfarbe des Geländes ist nur der **Untergrund** (`groundColor`); ob Schnee
  liegt und wie er aussieht, rechnet das Material je Bildpunkt (fleckige Schneegrenze, Sonnenhänge apern
  früher, Fels an Steilflanken, blaue Schatten, Windrippen, Glitzern). Eingaben: `snowU` (Schneegrenze,
  Sonne …), je Rasterpunkt `aSnow` (Neu-/Kunstschnee aus `SNOW_BASE`) und `aMark` (Anlagen-Einfärbung,
  Kronendach). `repaintSnowCover` lädt nur noch diese Werte hoch; das Umland liest den Neuschnee aus einer
  Tabelle je Höhenstufe (`uFresh`). Wer etwas Weißes neben den Schnee stellt, gibt ihm mit `matchSnowLook`
  denselben Schattenton und Dunst (`SOFT_FOG`).
- **Pisten:** Jede Piste (auch die Startabfahrt) hat ein Band knapp über dem Gelände (`buildPisteBand` in
  `Scene3D.js`, Material `makePisteMaterial` in `SnowSurface.js`). Der Zustand steht je Eckpunkt in `aState`
  (Schneedecke, Präparierzustand aus `bed.groom`) und wird in `repaintPisteBeds` fortgeschrieben: frisch gewalzt
  = Raupenbahnen und Rillen, verspurt = graue Fahrspuren, ausgeapert = Band blendet aus. Die Farbe der
  Schwierigkeit ist aus der Ferne ein Farbband, aus der Nähe nur ein Hauch und eine Randlinie. Sie richtet sich
  nach dem steilsten Fünftel der Strecke (`pisteDifficulty`: Stücke von sechs Kacheln, 80 %-Wert; ab 35 % rot,
  ab 55 % schwarz), nicht nach dem Mittel – sonst macht jeder flache Auslauf die Abfahrt blau.
  Kreuzungen: `refreshPisteJoins` trägt je Kachel ein, welche Pisten dort liegen, und gibt jedem Eckpunkt den
  Anteil `aJoin`; das Material blendet dort Randlinie, Farbband und Walzmuster aus, sodass die Flächen
  zusammenlaufen. Beginnt oder endet eine Piste auf einer anderen, weitet sich ihr Band dort zum Trichter. Wer Gelände
  unter einer Piste ändert, ruft `bed.reseat` (macht `flattenUnderBuilding` schon).
- **Startpunkt:** Talstation = tiefste Randkachel, von dort mindestens `BASE_IN` Kacheln ins Gebiet (sonst
  klemmt das Dorf am Rand und die Zufahrt findet keinen Weg). Bäche und Seen meiden die Linie Dorf–Gipfel.
  Liegt dieser Punkt schon im Anstieg, sucht die Szene im Umkreis eine flachere, nicht höhere Stelle (Abschnitt
  „Bauplatz für den Ort" in `Scene3D.js`) – sonst stünde der Ort auf einer aufgeschütteten Kuppe. Der Platz wird
  auf das untere Drittel der Höhen eingeebnet (abtragen statt aufschütten) und läuft umso breiter aus, je größer
  der Höhenunterschied ist. Die Startgebäude (Kasse) werden erst NACH den Ortschaften auf Höhe gesetzt.
- **Prüfen ohne Spiel:** `node tools/relief.mjs <ordner> [level …]` zeichnet die Landschaft als Reliefbild
  (mit Umland, Spielfeld als Rahmen) und druckt Hangneigung, Wald-, Wasser- und Eisanteil.

## Start eines Gebiets und Liftlängen
- Ein Gebiet beginnt **leer**: Ort und Zufahrt stehen; Bahn, Piste und Kasse baut der Spieler selbst (`START_EMPTY` in
  `createScene3D`). Die frühere Startanlage (Gondel Basis–Gipfel samt Abfahrt) gibt es nur noch für Spielstände
  ohne `st` im Stand (`legacyStart`, in `World3D.jsx` aus dem geladenen Stand abgeleitet) – ihnen fehlte sonst
  der Hauptlift. Code, der Lifte oder Pisten voraussetzt, muss mit leeren Listen zurechtkommen.
- Kasse: Gäste ohne Skipass gehen zur nächsten Kasse – bevorzugt in kurzer Gehweite, sonst bis `TICKET_WALK_FAR`
  (110 Kacheln; `nearestTicketDesk`, `sendWalk`, `lotDesk`). Ein schmaler Bach hält sie dabei nicht auf, ein See
  schon. Orte ohne Kasse in dieser Reichweite warten, bis der Spieler dort eine baut.
- Gäste und der Schrittbegrenzer (`clampStep` am Ende von `updateGuests`): er bremst jede Figur auf Gehtempo. Wer
  eine Figur an einen entfernten Ort versetzt, muss sie deshalb SETZEN (Position und `_prevPos`), sonst zieht der
  Begrenzer sie in gerader Linie dorthin – Leute, die über die Karte schweben. Neue Gäste werden beim Einsatz an
  ihren Startpunkt gesetzt; zur Station gehen sie (`queueAt` in `planNext`), statt sich aus bis zu `R_LINK`
  Kacheln Entfernung direkt anzustellen. Prüfen: `__mtCam.fastForward(n, dt, each)` spult Gäste und Anlagen vor,
  `__mtCam.guests()` liefert die Figuren.
- Skikurs (`updateSkiClasses`, je Skischule zwei Lehrer): der Lehrer stellt sich oben an die belebteste Piste und
  winkt (`gather`); Gäste, die dort gerade losfahren, stellen sich dazu. Ab `CLASS_MIN` Schülern fährt er vor
  (`ride`, `CLASS_SPEED` Kacheln/s), die Gruppe als Schlange mit `CLASS_TILES` Abstand hinterher – jeder fährt erst
  an, wenn der Vordermann weit genug weg ist. Unten löst sich die Schlange auf, alle nehmen selbst den Lift (`lift`),
  und wo der erste Schüler oben ankommt, wird wieder gesammelt. NIE Gäste in einen Kurs versetzen (das war der alte
  Fehler: sie wurden von überall her an den Pistenanfang gezogen, auch aus dem Lift). Wer `classFollow` trägt, bewegt
  sich nicht selbst – jede Stelle, die `g.prog` weiterzählt, muss das beachten. Prüfen: `__mtCam.classes()`,
  `classDbg()`; `fastForward` bewegt die Liftfahrzeuge nicht und zählt die Uhr je Aufruf neu ab der echten Zeit.
- Gäste am Berg: oben an einer Bergstation steigt ein Teil in eine Anschlussbahn um, wenn eine weiter hinaufführt
  (`planNext`, „Umsteigen"). Wer am Ende einer Abfahrt steht und keinen Anschluss in der Nähe hat, geht zur
  nächsten Talstation bis `WALK_HARD_MAX_LIFT` (Schritt 7b) – die Regel „nie zu Fuß in einen fremden Ort" gilt nur
  für Gäste, die selbst in einem Ort stehen.
- Freischaltung: `UNLOCK` (seit 21. Dez. in `src/constants/buildMenu.js`, zusammen mit `CATEGORIES` und `LIFT_SEATS`) nennt je Werkzeug den Index des Kampagnen-Levels, ab dem es wählbar ist
  (`lockedUntil`); gesperrte Einträge zeigen im Baumenü das Level. Die Sandbox hat alles. Nur das Menü sperrt –
  Spielstände bauen weiterhin alles nach. Neue Werkzeuge dort einsortieren und prüfen, dass die Aufgaben des
  Levels erfüllbar bleiben. Startgeld je Level: `startingMoney` in `constants/campaign.js`.
- Level-Sperre (`isLevelUnlocked`): offen ist alles bis zum Level nach dem weitesten geschafften; ein Level mit
  eigenem Spielstand bleibt spielbar. Beim Entwickeln (`npm run dev`) und für Admins ist alles frei.
- Kampagne: die Reihenfolge im Feld `CAMPAIGN_LEVELS` ist die Reihenfolge der Level (`index` wird daraus gesetzt):
  Schwarzwald, Alpenvorland (`vorland`), Wallis, Savoyen, Tirol (`alpen`), Dolomiten … Die Ids bleiben, Spielstände
  und Fortschritt hängen daran. Ein neues Level braucht Einträge in `MASSIFS`, den Tabellen je Level-Id
  (`ROCK_STYLES`, `VSTYLE`, `VNAMES`, `VILL_RANK` in `Scene3D.js`, `PeakNames.js`, `FOREST_MIX_TABLE`), in
  `LOADING_LEVELS` und zwei Bilder: `public/levels/<id>.png` (Nummer, Name, Land sind Teil der Grafik) und
  `public/loading/<id>.png`. `python3 tools/make-level-cards.py` baut beide aus einem Bildschirmfoto und schreibt
  nach dem Umstellen der Reihenfolge die Nummern auf den Karten neu.
- Pistenraupen arbeiten nach Bedarf (Zustände `idle`/`to`/`work`/`home` im Raupen-Updater): eine freie Raupe nimmt
  sich die Piste mit dem schlechtesten Zustand, fährt zur nächstgelegenen Stelle, walzt sie in versetzten Bahnen
  ab und wechselt direkt zur nächsten; in die Garage geht es erst, wenn nichts mehr zu tun ist. Gewalzt wird immer
  unter der Raupe (`groomAround`), auch auf Pisten, die sie nur kreuzt. Pisten sind für sie immer befahrbar
  (`catPassable` fragt zuerst `pisteCover`). Kommt sie nicht voran, überspringt sie den Wegpunkt.
- Pistenraupen: drei Klassen – Pistenbär 300, 500, 600 Winde (erfundener Name, seit 22. Dez.; KEIN echter Markenname mehr) (`garage…`, `garage5_…`, `garage6_…`; `makeSnowcat`
  in `Vehicles3D.js`, Modell '300' | '500' | '600'). Aufbau (Nov. 2026 neu): Ketten außen als ausgezogener Seitenriss
  mit Stegen und Laufrädern, Kabine VORN mit schräger Panoramascheibe (dunkles Glashaus, Holme in Wagenfarbe),
  Motordeckel hinten, gewölbtes Schild am Schubrahmen, Fräse mit Finisher; alle Maße hängen an `w`, `l` und dem
  Höhenmaßstab `k` – keine festen Zahlen einbauen, sonst passt es nur für eine Klasse. Größere Klassen präparieren mehr (`groomRate`). Am Ende von
  `makeSnowcat` werden alle festen Teile je Material zu einem Netz verschmolzen (rund 30 statt 200 Zeichenaufrufe
  je Raupe) – neue Teile davor anfügen; was sich bewegt oder ein-/ausgeblendet wird, als Gruppe oder mit eigenem
  Material anlegen. Für andere Fahrzeuge mit vielen Einzelteilen gilt dasselbe Rezept.
- Jede Liftart hat eine Höchstlänge (`max` in `LIFT_PARAMS`, in Kacheln; angezeigt in Metern, 30 Kacheln ≙ 100 m):
  Förderband 100 m, Tellerlift 200 m, Schlepplift 300 m, Sessel 450–800 m, Kabinenbahnen 900–1800 m, Pendelbahnen
  2500 bzw. 3000 m. Geprüft
  wird beim Bauen (`liftTooLong`: Vorschau rot, Hinweis im HUD), nicht beim Nachbauen eines Spielstands.
- Bodenlifte (Förderband, Teller-, Schlepplift) roden beim Bau den Wald entlang der Trasse und beschneien sie
  (`constructLift`). Gerodet werden die Bäume selbst (`clearForestAlongPath`), die Bodenart bleibt.

## Grundstücke (Land kaufen)
- Das Spielfeld ist größer als das Startgebiet: `buildLevelWorld` schneidet je Seite `LAND_RING` (96, bis Dez. 2026: 64)
  Rasterpunkte mehr aus dem erzeugten Gebiet (`world.inner = { off, size }`). Die Szene kennt die Kanten des Startgebiets
  als `IN0`…`IN1`; ALLES, was die Anlage eines Levels bestimmt (Gipfel, Talausgang, Ort, Nebenorte, Parkplatz-Ausrichtung,
  Zufahrt samt Tunnel, Saat der Dörfer), rechnet mit `IN0`/`IN1`/`INS` und NICHT mit `gridSize` – sonst wandert der Ort
  an die neue Außenkante. `planVillageAccess` bekommt dafür `lo`/`hi`. Weltkoordinaten sind unverändert geblieben, nur
  die Rasterzählung beginnt weiter außen.
- Stücke (Block „GRUNDSTÜCKE" vor `getSave`): `landMap` nennt je Kachel das Stück – 0 = Startgebiet (gehört von Anfang an
  dazu), 1…`LAND_K` (8) = kaufbar. Die Stücke wachsen von Keimpunkten im Ring aus über die Kacheln, jeder Schritt bergauf
  oder bergab kostet extra: Grenzen bleiben an Graten, Stufen und Rinnen hängen, die Größen fallen verschieden aus.
  Gerechnet wird beim Aufbau der Szene aus der Höhenkarte und dem Seed des Levels – also bei jedem Start gleich. Wer die
  Regel ändert, ändert die Stücke bestehender Spielstände.
- Kauf: immer angrenzend an eigenen Grund (`landAdj`, `landBuyable`). Preis `landPrice(i)`: 50 % des Startgelds, je
  gekauftem Stück 22 Prozentpunkte mehr, mal Größe (55…190 % eines mittleren Stücks). Gebaut wird nur auf eigenem Grund
  (`landOK` in `placeBuildingAt`, Lift-Start und -Ende, Pistenpunkte, Straßen, Gelände formen; Hinweis `LAND_WHY`); beim
  Nachbauen eines Stands (`replaying`) gilt das nicht. Die Sandbox besitzt alles. Wer ein neues Bauwerkzeug ergänzt,
  prüft `landOK`.
- Spielstand: Aktion `ld` (Nummer des Stücks), der Stand trägt `land: 3`. Ältere Stände: `land: 2` (Ring 64, 4 × 4-Raster)
  werden um `IN0 − 64` verschoben und ihre gekauften Felder auf das heutige Stück an derselben Stelle umgelegt; Stände
  ohne Angabe um `IN0` (`shifted` in `loadSave`: Gebäude, Pisten, Straßen, Gelände-Aktionen, Parkplatzpreise).
- Ausbreitung der Stücke (Dez. 2026 behoben – „Schweiz bleibt am Ladebildschirm hängen"): die Kosten standen in einem
  Float32-Feld, verglichen wurde mit voller Genauigkeit – Kacheln wurden deshalb millionenfach neu eingereiht (Schweiz
  29 Mio. Schritte, Savoyen stürzte ab). Jetzt Float64 und ein Heap in festen Feldern; das Ergebnis ist Kachel für
  Kachel dasselbe (`__mtCam.landHash()` vergleicht). Bei langen Ladezeiten: `[Welt]`-Zeiten in der Konsole ansehen.
- Grenze: gelbe Pfähle als Instanzen entlang der Außengrenze des eigenen Landes (`rebuildLandStakes`, rund jede dritte
  Randkachel, nicht im Wasser). HUD: Knopf „Land" öffnet `LandPanel` in `World3D.jsx` – eine kleine Karte
  (`landState().map`, `mapN`), Antippen wählt ein Stück und zeigt seinen Umriss im Gelände (`showLand`). Schnittstelle:
  `getLand`, `setOnLand`, `buyLand`, `showLand`. Prüfen: `__mtCam.land()`, `buyLand(i)`, `ownAllLand()`.
- Kosten: das Geländenetz wächst mit dem Ring (Schwarzwald 703² statt 511² Eckpunkte) – bei Klagen über Ruckeln hier
  zuerst nachsehen (`LAND_RING` kleiner; dann aber `loadSave` um den neuen Versatz ergänzen).

## Ortschaften und Gebäude (Aussehen)
- Riesenhotel (`makeMegaHotel`, Gebäude `hotel_mega`, Menü „Übernachten", ab dem 6. Level, 600 Betten, 1,9 Mio. €):
  Mittelbau mit zwei abgewinkelten Flügeln auf gläsernem Sockel, Vorfahrt, Außenpool mit Dampf, Helideck,
  Leuchtschrift; Fensterbänder je Geschoss ein Streifen, alles Feste je Material verschmolzen. Große Gebäude dürfen
  mehr Gefälle unter sich haben (`slopeLimit` wächst mit `def.r`), sonst fänden sie am Berg keinen Platz.
- Skybar (`makeSkyBar`, Gebäude `skybar`, Menü „Gastro", ab dem 3. Level): Glasbau mit auskragender Dachterrasse,
  Bar, Lounge, Feuerschalen, Lichterkette; acht Figuren schlendern in `userData.update` über die Terrasse. Zählt als
  Nachtleben (`totalNight`), Besuchsziel und Einkehr (`HUT_NAMES`). Menü-Icons lassen sich aus dem Modell rendern
  (durchsichtiger Hintergrund, 256 px) und als `public/icons/<key>.png` ablegen.
- Dorfhäuser (`makeVillage` in `Buildings3D.js`): Steinsockel, verputztes Erdgeschoss, bei höheren Häusern ein
  Obergeschoss aus Holz, Satteldach mit Überstand, Giebeldreiecken, Ortgangbrettern und Schneedecke entlang der
  Neigung (`gable`), Fenster mit Rahmen, Sprossen, Läden und Blumenkästen (`windowAt`), Haustür mit Vordach, Balkon,
  Kamin, Holzstoß; Scheunen mit Tor. Farben je Baustil in `VILLAGE_STYLES` (`wood`, `shutter`, `flower`, `frame`,
  `upperWood`, `plain`). Alle Häuser und Scheunen eines Ortes werden am Ende je Material zu EINEM Netz verschmolzen
  (`bakeHouses`) – deshalb nur geteilte Materialien verwenden, keine Farbe je Haus.
- Lifte (`makeLift`): über dem Umlenkrad von Sessel- und Kabinenbahnen steht eine Stationshaube (`buildHall`:
  gewölbtes Dach, Farbband in der Kabinenfarbe, Glasschürzen, Portalstützen; Breite richtet sich nach Sessel bzw.
  Kabine), Bodenlifte haben ein Stahlportal. Mastkopf: Querjoch quer zur Trasse (mit `yaw` gedreht – das alte Joch
  lag immer in Weltrichtung), Rollenwippen, Wartungssteg. Sessel kommen aus `makeChairKit` (Form einmal je Bahn,
  drei Netze je Sessel: Rahmen, Schale, Polster; Sitzfläche bei y ≈ −0,72 passend zu `seatInfo`). Freigestellt
  ansehen: Modul laden und `makeChairlift(a, b, null, {})` usw. mit zwei `Vector3` aufrufen (`.group`).
- Fußwege im Ort (Dez. 2026, Block „FUSSWEGE, ZÄUNE, BÄNKE" in `makeVillage`): von jeder Haustür (`doors`) ein Kiesweg zur
  Ortsmitte (Platz, Dorfstraße, Brunnen), Nachbarn untereinander verbunden; die Wege weichen Häusern aus und sind EIN
  Netz. Dazu Gartenzäune an jedem zweiten Haus und Bänke – in den verschmolzenen Häusern. Ohne `vr()`, damit die
  Würfelfolge des Ortes bleibt.
- `makePrismRoof` (Satteldach vieler Betriebsgebäude) trägt jetzt eine Schneedecke je Dachseite. Garage, Werkstatt,
  Sanitätsstation, WC und Bushaltestelle haben Sockel, Fenster ringsum, Schnee, Schilder und Beiwerk bekommen.
- Modelle freigestellt ansehen: im Dev-Server lässt sich ein Modul direkt laden
  (`import('/src/webgl/Buildings3D.js')` in der Seite) und mit eigener kleiner Szene zeichnen – schneller als ein
  Bild aus dem Spiel.

## Straßen und Parkplätze
- **Straßenbett** (`gradeRoad` in `Scene3D.js`): jede Straße (Ortszufahrt, Stich, selbst gebaute) formt das Gelände
  unter sich – längs geglättet, quer eben, weich auslaufend; Bauplätze und Wasser bleiben unberührt. Ohne das
  verschwand das Band hinter Kuppen im Boden. Die Bänder merken sich ihre Stützpunkte (`roadSeats`, `roadDiscs`)
  und setzen sich mit `reseatRoads` neu auf, wenn sich der Boden ändert (`flattenUnderBuilding` ruft es auf).
- **Aussehen** (`roadRibbon`): mittelgrauer Asphalt (dunkler wirkt im Bild wie ein Loch), gestrichelte Mittellinie,
  Schneewall je Seite (`bankMat`, an den Schnee angeglichen). An Einmündungen nehmen sich die Bänder gegenseitig
  die Wallstücke heraus (`roadLines`, `openBanks`) – egal, welche Straße zuerst da war.
- **Zufahrt:** am Ortseingang ein Wendeplatz (`addRoadDisc`), am Kartenrand kommt die Straße aus einem Tunnel
  (`addTunnelPortal`: Betonportal mit dunkler Röhre, darüber ein verschneiter Buckel; der Portalmund liegt ein Stück
  vor dem Straßenende, die Autos erscheinen also im Dunkeln). `addRoadBeyond` (Straße ins Umland) gibt es noch, wird
  aber nicht mehr benutzt – eine Straße, die am Rand einfach weiterlief, wirkte wie aus dem Nichts.
- **Fahrmodell der Autos und Busse** (`carDrive`): echtes Tempo statt fester Fahrzeit – anfahren, vor Kurven und vor dem
  Ziel bremsen, Abstand zum Vordermann (auch hinter einem haltenden Bus), rechts auf der eigenen Spur (`CAR_LANE`),
  Nase am Gefälle, leichte Neigung in der Kurve, Bremslicht (`userData.setBrake`). `makeCar` hat drei Bauformen und
  Wintergepäck (Dachbox, Ski, Schnee auf dem Dach).
- **Stellplätze** liegen genau auf den aufgemalten Buchten von `makeParking` (beide Reihen: 8 je gebautem Parkplatz,
  10 am Ortsparkplatz). `lot.occ` zählt Autos, `lot.cap` Gäste – „voll" heißt: jeder Stellplatz belegt
  (`lot.taken.size >= lot.spots.length`) und kürzlich wurde ein Auto abgewiesen (`sim.parkingRejects`).
- Wie viele Autos fahren (`activeVehicles`): mindestens vier je angebundenem Parkplatz, darüber gleichmäßig mit der
  Attraktivität bis `nCars`. Ohne Lift kommt niemand. (Quadratisch gerechnet wirkte die Straße bei mittlerem Ruf leer.)
- Prüfen: `__mtCam.roads()` liefert Bänder, Platten und Parkplätze, `__mtCam.cars()` die Fahrzeuge (Phase, `p`, `v`).

## Spielstände (3D)
- Gespeichert wird nicht die Szene, sondern **was der Spieler getan hat**: jede Bauaktion der Reihe nach
  (`logAction` in `Scene3D.js`), dazu Kontostand und Kennzahlen. `getSave()` liefert das als schlichtes Objekt,
  `loadSave()` baut die Aktionen auf dem frisch erzeugten Gelände nach – ohne Bauzeit und Kosten.
  **Wer eine neue Bauaktion ergänzt, muss sie vormerken und in `loadSave` nachspielen**, sonst fehlt sie nach
  dem Laden. Das Gelände eines Levels muss dafür bei jedem Start gleich entstehen (kein `Math.random()` für
  Dinge, die das Bauen beeinflussen). Ein Stand gilt nur für die Fassung der Landschaft, auf der er entstand
  (`gen` im Stand = `TERRAIN_GEN`); ältere werden ignoriert und beim nächsten Sichern überschrieben.
- `src/savegames.js`: Stand sofort aufs Gerät (`localStorage`, je Spieler und Level), zusätzlich ans Konto
  (`GET/PUT /save`, Übersicht `GET /saves`). Es gilt der jüngere Stand; „Neu beginnen" hinterlässt einen
  Löschvermerk. Hochgeladen wird höchstens alle 90 s und beim Verlassen – das schont das Schreibkontingent.
- Im Menü: „Fortsetzen" / „Neu beginnen" (`MainMenu.jsx`); geladen wird während des Ladebildschirms (`App.jsx`).
- Ladebildschirm (`LoadingScreen.jsx`): hat KEINE feste Dauer mehr (früher 10 s Wartezeit, erst danach begann das echte
  Laden). Er liegt über der Welt, während sie entsteht; `World3D` meldet sich nach zwei gezeichneten Bildern über
  `onReady`, dann nimmt `App.jsx` ihn weg. Der Balken nähert sich dem Ende nur an. Auf den Spielstand vom Konto wird
  höchstens 9 s gewartet.
- Die Sandbox hat keinen Spielstand.

## Verwaltung: Aktivität (Dez. 2026)
- Wunsch des Nutzers: „sehen, wann wer online war und wie viel, und Grafiken, wie viel im Schnitt gespielt wird“. `src/auth/activity.js`
  zählt aktive Sekunden (Seite sichtbar, Eingabe in den letzten 3 Min), meldet alle 4 Min und beim Verlassen `POST /ping {sid, sec,
  where}` (where = 'menu' oder Level-Id, `setWhere` in `App.jsx`). Der Worker (ab `SERVER_V` 3) zählt nur den Zuwachs je Sitzung in
  `act:<konto>`: Sekunden je Tag (Berliner Zeit, 120 Tage), je Stunde, letzte 60 Sitzungen. `GET /admin/activity` liefert das für alle,
  dazu die Spielzeit aus den Spielständen (`sum.played` – gibt es auch für die Zeit vor der Messung). Reiter „Aktivität“ in der
  Verwaltung (`ActivityView.jsx`): Kennzahlen, Säulen Spielzeit je Tag (30 Tage), Anteil je Uhrzeit, Spielerliste mit 14-Tage-Säulen,
  aufklappbar Sitzungen und Spielzeit je Level. Ein Schreibzugriff je Meldung (rund 15 je Spielstunde – das freie KV-Kontingent hat
  1.000 am Tag). Mit älterem Worker fragt die Seite gar nicht (Versionsprüfung). Tests: `node tools/authtest.mjs` (Abschnitt Spielzeit).

## Erreichbarkeit der Level prüfen (Dez. 2026)
- Anlass (Tester-Bericht): in Level 2 sollte ein Biathlon-Wettkampf ausgerichtet werden, der Tester „konnte den Schießstand nicht
  bauen“. Er WAR frei – aber am Handy ist „Extras“ ein kleines Rollfenster, oben standen sechs Einträge mit Schloss, der Schießstand
  lag darunter. Seitdem: im Baumenü stehen gebrauchte Einträge zuerst, dann freie, Gesperrtes zuletzt; was die Ziele des Levels
  oder der angekündigte Wettkampf brauchen, trägt „Für dein Ziel“ (gelb), die Kategorie in der Leiste einen gelben Punkt
  (`pinnedKeys`, `catPinned`, `PinDot` in `World3D.jsx`; die Szene gibt die Anlage des Wettkampfs als `comp.need` mit).
- EINE Wahrheit für Spiel und Prüfung: `src/constants/buildMenu.js` (UNLOCK, CATEGORIES, LIFT_SEATS), `src/constants/competitions.js`
  (COMP_DISC, COMP_TIERS, `compCapFor`, `compDiscFor` – die Szene importiert sie), `src/constants/levelNeeds.js` (Zieltyp → welche
  Menüeinträge es braucht, `checkLevel`, `pinnedKeys`). Ein NEUER Zieltyp gehört dort eingetragen, sonst meldet die Prüfung ihn.
- `node tools/levelcheck.mjs` (Regeln, Sekunden): jedes Ziel jedes Levels braucht eine Anlage, die in DIESEM Level frei ist; jede
  dort vergebene Wettkampf-Disziplin hat eine freie Anlage; `comp_tier` ≤ erlaubter Klasse samt Betten/Tribünen/Schanzenausbau;
  der Auftrag in `story` nennt nichts Gesperrtes. `--terrain` (Dev-Server muss laufen, rund 1 Min. je Level): je Level Bauplätze auf
  dem STARTGRUND für jede gebrauchte Anlage (`__mtCam.placeWhy` = dieselben Regeln wie `placeBuildingAt`), genug steile Kacheln für
  die verlangten roten/schwarzen Kilometer (`__mtCam.grade`, wie `pisteDifficulty`) und Rennstrecken per echtem Bauversuch
  (längste gerade Trasse auf dem Startgrund als extrabreite Piste, darauf Slalom, RS, Abfahrt). Stand 21. Dez.: alle 11 Level bestehen beides.
- PFLICHT: wer Level, Ziele, UNLOCK, Wettkämpfe oder das Gelände (`TERRAIN_GEN`, `MASSIFS`) ändert, lässt vor dem Push
  `node tools/levelcheck.mjs` laufen, bei Gelände- und Bauregeln auch `--terrain`. Code 1 = nicht pushen.

## Himmel, Wolken, Bahnen als Instanzen (21. Dez. 2026)
- Wunsch des Nutzers: „Himmel und Licht“ und „Bahnen detaillierter, aber sparsamer zeichnen“.
- **Fahrzeuge als Instanzen** (`instanceCarriers` in `Buildings3D.js`, aufgerufen am Ende der Fahrzeugschleife in `makeLift`): Sessel,
  Kabinen und Bügel einer Bahn werden je Bauteil in EINEM Aufruf gezeichnet. Die Fahrzeuge bleiben Gruppen (`carriers[i].mesh`: Ort,
  Drehung, `seatPos`, `fitCabin` sucht dort weiter den Wagenkasten), ihre Netze sind nur noch UNSICHTBARE Vorlagen; `sync()` am Ende von
  `update` überträgt je Bild die Lage. `userData.dyn` = Teil bewegt sich je Fahrzeug (Seil/Bügel des Schlepplifts), `userData.tint` =
  Instanzfarbe (Kabinenlack: EIN weißes Material, Farbe je Kabine), `userData.far` = einfachere Form ab `nearR` (45) Einheiten Abstand –
  die Szene meldet die Kamera je Bild über `setCarrierView`. Alle Fahrzeuge einer Bahn müssen gleich aufgebaut sein. Die unsichtbaren
  Attrappen-Fahrgäste (`riders`, je Sessel vier Netze mit eigenen Materialien) sind weg. Gemessen (5 Bahnen, 82 Fahrzeuge):
  1.250 → 887 Aufrufe je Bild bei gleicher Dreieckszahl.
- **Sessel neu** (`makeChairKit`): Klemme mit Laufrollen, gekröpftes Gehänge hinter die Lehne, Querträger, Seitenrahmen, Armlehnen mit
  Auflage, Schließbügel mit Drehlager über die Köpfe nach vorn, Streben zur Fußraste, Sitzschale als EIN gebogenes Teil, Polster je Platz
  mit runden Kanten (`roundSlab`), Rahmen in `LIFT.frameMove` (ohne Weltmuster – das zog über das fahrende Teil). Kabinen: Fensterpfosten,
  Sitzbänke innen, Dachlüfter. Polster sparsam halten (je Platz zwei Platten mit wenigen Segmenten), sonst wächst die Dreieckszahl stark.
- **Wolkenschicht** (`makeCloudLayer` in `Sky3D.js`): große Scheibe hoch über den Gipfeln, Wolken je Bildpunkt aus Rauschen, Bedeckung
  nach Wetter (`COVER` in der Szene: klar 0,34 … starker Schneefall 0,97, weich nachgeführt in `cloudCover`), zieht mit dem Wind, Selbstschatten,
  Silberrand zur Sonne hin, abends in der Sonnenfarbe, ganz außen in den Horizont. Dichte Decke färbt die Himmelskuppel grau. Die
  beleuchtete Seite bleibt unter der Glühschwelle (`br`), sonst blühen die Wolken zu weißen Flecken auf. Die Haufenwolken (Sprites)
  bleiben darunter. Gestellt im Block „WOLKENSCHICHT, ALPENGLÜHEN, SONNENSTRAHLEN“ in `applyDaylight`; auf Stufe 0 aus.
- **Lichtbahnen** (`makeLightShafts`, `cloudDensity` = dieselbe Wolkenform in JS): wo die Decke eine Lücke oder einen Rand hat, fällt
  entlang des Sonnenlichts ein weicher, additiver Schacht aufs Gelände (zur Kamera gedrehtes Band, alle in EINEM Netz). Gesucht wird alle
  2,5 s rund um den Blickpunkt; Schächte blenden weich ein und aus und ziehen mit den Wolken. Nur bei aufgelockerter Decke (0,42…0,95),
  tagsüber, ab Stufe 3. Die Sonne steht im Spiel selbst abends noch hoch – Strahlen nur im Bild (siehe unten) sähe man fast nie, daher diese.
- **Sonnenstrahlen im Bild** (`SunRays.js`, Schritt der Bildaufbereitung vor dem Glühen, ab Stufe 4): helle HIMMELSPUNKTE (Tiefe leer)
  strahlenförmig zur Sonne verwischt, halbe Auflösung; nur aktiv, wenn die Sonne im oder knapp neben dem Bild steht. Die Tiefe kommt vom
  Szenendurchgang (`scenePass.render` merkt sie sich). Der Sonnenkern schreibt deshalb keine Tiefe mehr.
- **Alpenglühen** (`uAlpen`, `uAlpenH` in `SnowSurface.js`): bei tief stehender Sonne leuchten hohe, ihr zugewandte Schneeflächen rosa-orange
  (Stärke nach Tageszeit, Abendrot und Bedeckung).
- Prüfen: `__mtCam.sky()` (Bedeckung, Schicht, Strahlen), `cover(0…1)`, `glow(0…1)` (Abendrot), `rays(k)`, `shafts(k)` (gibt das Netz,
  `userData.shafts`). Für Standbilder die Uhr anhalten (`clock.getElapsedTime` überschreiben) – sonst wird es während der Aufnahme Nacht.

## Schnee auf Fels, Bäume aus der Nähe (21. Dez. 2026)
- Wunsch des Nutzers: „Schnee bzw. Boden und Bäume verbessern“. Gefunden: (1) dünner Schnee auf Fels wurde weich überblendet – an
  Steilhängen sah man braune, verwischte Schlieren; (2) Gletscherspalten lagen auch auf der flachen Gipfelkuppe, parallel wie
  Höhenlinien; (3) das Nadelmuster (`needles`) waren runde Flecken – aus der Nähe ein Tarnmuster; (4) Schneehauben der Bäume waren
  halbdurchsichtig und wirkten über dem Grün grau.
- Jetzt (`FRAG_COLOR` in `SnowSurface.js`): `hold` und `rockFace` haben eine SCHARFE Kante, deren Lage feines Rauschen (`spot`)
  bestimmt – Schnee liegt in Flecken; die Kantenbreite kommt aus `fwidth` (keine Treppen, in der Ferne von selbst weicher). Nicht
  wieder weich überblenden. Felsstreifen längs kürzer, schwächere Rinnen, stellenweise Blockfugen (`snCrust`, nur nah, zurückhaltend –
  kräftig und überall sah es aus wie Fliesen, gestreckt am Hang wie Bögen – wieder entfernt, nicht neu versuchen). Spalten im
  Gletscher nur ab rund 20° Neigung und fleckig.
- `needles` (Surface3D.js): feine Zweige vom Stamm nach außen (Richtung aus der Flächenneigung) plus Büschel, geringerer Kontrast.
- Schneebuckel, Schneearten (Nachtrag, Wunsch: „Art und Qualität vom Schnee besser … kleine Buckel“): `snHum` = weiche Hügelchen von
  1–3 m, als Normale UND Farbe (Mulden blauer) bis rund 800 Einheiten Abstand (`gFar`, weiter als die Feinstruktur); Windgangeln
  (Sastrugi, Sägezahn quer zum Wind) nur in ausgesetzter Höhe (`gHigh` aus `uAlpenH`) und ohne Neuschnee; Tauwetter `uMelt` (Szene: mild
  0,6, Föhn 1, klar 0,12, mal Tageslicht, weich nachgeführt) = Sulz/Firn: Schmelzmulden (`snCrust` als Schüsseln), nasser Glanz
  (Rauheit 0,5), etwas grauer, weniger Glitzern. Pisten haben ein eigenes Material und bleiben glatt. Prüfen: `__mtCam.snowU.uMelt.value`.
- Bäume (Nachtrag): Astspitzen jedes Kranzes verschieden lang und tief (`jit` in `treeTier`, aus den Kranzmaßen – die Haube bekommt
  dieselben), jede vierte Fichte dunkler/blauer, runde Kronen jetzt dunkle Zirben-/Kiefernfarbe statt hellem Herbstlaub, gut die Hälfte
  der Laubbäume kahl, Geäst mit sechs Ästen und Zweigen.
- Nahform der Bäume (Nachtrag, Wunsch: „Bäume detaillierter, da ist viel rauszuholen“; `nearMode`, `updateNear` in `TerrainMesh.js`):
  Bäume im Umkreis um die Kamera zeichnen eigene Instanz-Netze mit feiner Form – Fichte acht Kränze mit bis zu acht Astspitzen und
  Unterseiten (rund 180 Dreiecke), Tanne sechs Kränze, Laubbaum wie bisher; eigene Hauben. Die einfache Form fällt dort im Eckpunkt-
  Shader auf einen Punkt zusammen, die feine außerhalb – beide mit derselben Regel (waagrechter Abstand Baumfuß–Kamera < `uNearR`),
  ein Baum ist nie doppelt. Die Szene ruft je Bild `forest.userData.updateNear(kamera, TREE_NEAR_R[Stufe] · treeNearK)`
  (0/0/16/26/30/42/48 Einheiten); gesammelt wird über ein Raster (16er-Zellen), wenn die Kamera 5 Einheiten weiter ist oder alle
  0,6 s – Matrizen und Farben werden aus den großen Netzen KOPIERT (gerodete Bäume sind dort schon auf null gestellt). Schatten wirft
  weiter die einfache Form. Höchstens 3.200 je Art; sind es mehr, schrumpft der Umkreis. Der Waldgürtel (`near: false`) hat keine.
  Prüfen: `__mtCam.treeNear(k)` (Umkreis-Faktor, 0 = aus).
- Frischer statt Altschnee (Nachtrag, Urteil: „sieht insgesamt zu sehr nach Altschnee aus und die Gletscher passen nicht dazu“):
  Fels erst ab steilerem Hang (`hold` 0,285, `rockFace` 0,23 – vorher lagen an mäßig steilen Hängen überall braune Flecken), Buckel
  flacher (Normale 0,5, Mulden nur leicht blau), Harsch und grauer Hauch auf dünner Decke halbiert, `uPowder` nie unter 0,3 (NUR die
  Optik – das Fahren liest `weather.powder`), Sulz nur bei mild (0,5) und Föhn. Gletscher (`makeIceLook`): überwiegend verschneiter
  Firn in `uSnowCol`, matt wie Schnee (Rauheit 0,84), Sonnenseite cremig wie die Schneedecke; blankes Eis nur an steilen Stellen
  (höchstens 70 %), kaum Randschein – vorher lag er als bläulich glänzende Kappe neben dem Schnee.
- Fels aus der Nähe (Nachtrag, vorher „streifig verwischt“; `snRock`, `gRockH`, `gRockK` in `SnowSurface.js`): bis rund 110 Einheiten
  Abstand bekommt schneefreier Fels Felsbänke (weiche Stufen der Höhe nach), senkrechte Klüfte und waagrechte Schichtfugen als lange,
  stellenweise Linien (stark gestrecktes Kammrauschen) und eine Prägung über die Bildschirm-Ableitungen (Ende von `FRAG_NORMAL`, wie in
  Surface3D, Neigung begrenzt). Verworfen: Kammrauschen in beide Richtungen gleich (wurmartig wie getrockneter Schlamm) und harte
  Stufen (punktierte Linien in der Prägung).
- Eis am Fels in der Höhe (`gIce` in `SnowSurface.js`, Wunsch: „subtil, nicht zu viel“): oberhalb von `uAlpenH.x` in einzelnen Rinnen
  glasig blauweiß, glatt (Rauheit 0,16), nur auf schneefreiem Fels.
- Schneehauben (`snowCapMat` in `buildForest`): deckend; die Last (`capLoad`) bestimmt per `discard` je Bildpunkt, wie viel der Haube
  liegt – wenig Last = einzelne Flecken auf den Zweigen. Dreieckszahl der Bäume unverändert.

## Langläufer, Zuschauer, Fackelabfahrt (22. Dez. 2026)
- **Langläufer** (`makeNordicSkier` in `Loipe3D.js`) im Stil der neuen Gäste: Rennanzug mit Zweitfarbe, Startnummer oder Trinkgurt, Mütze
  oder Stirnband, Sportbrille, gebeugte Arme, Ski mit aufgebogener Spitze. Weiter vier Netze je Läufer, Gelenkpunkte und `pose` unverändert.
- **Zuschauer** (`Crowd3D.js`, `makeCrowd([[x, y, z, Blickrichtung] …])`): eine Quelle für Rennstrecken, Anlagen-Ring und Biathlon-Rundkurs.
  Richtige kleine Figuren (rund 260 Dreiecke) mit eigenen Farben, zur Strecke gedreht; ruhig, jubelnd oder mit Fähnchen (`iMood`). Hüpfen
  und Winken rechnet der Shader (`crowdTime(t)` = eine gemeinsame Uhr) – vorher wurden je Bild alle Matrizen neu geschrieben und
  hochgeladen. Nicht wieder auf dem Prozessor bewegen. Wer Zuschauer ergänzt, gibt die Blickrichtung mit.
- **Fackelabfahrt und Feuerwerk** (`NightShow3D.js`, `updateShow`, `torchPiste` in `Scene3D.js`): jede zweite Nacht (Bahn, ab 15 Gästen, kein
  Sturm) fahren 26 Skilehrer mit Fackeln in gemeinsamen Schwüngen die längste Piste nahe am Ort hinunter, stellen sich unten im Halbkreis
  auf, dahinter 22 s Feuerwerk; danach etwas Laune und Ruf, Funkspruch mit Sprungziel. Nach einem Wettkampf oder geschafften Gebiet
  (`celebrate()`) in der nächsten Nacht Feuerwerk über dem Ort (`show.party`). Fünf Zeichenaufrufe insgesamt, KEINE echten Lichter (jedes neue
  Licht übersetzt alle Materialien neu); Funken rechnet der Shader. Ton: `FireworkSound.js` (Abschuss, Pfeifen bei knapp der Hälfte der
  Raketen, Knall, Echo, Knistern; alles einmal vorgerechnet – 110…190 ms, deshalb `warm()` schon in der Dämmerung; leiser, dumpfer und
  später mit dem Abstand), angestoßen über `onShell` je Rakete, hört auf `mt.skiSound` (Schalter im Punkt „•••“ der Insel). Prüfen: `__mtCam.torches()`, `party()`, `show().state()`.

## Ankleide mit Katalog und Stilberatung (22. Dez. 2026)
- Wunsch des Nutzers: „Ankleidemenü besser, alles Marken, verschiedene Farben, nicht repetitiv und sehr smart“. Gilt vor den älteren
  Absätzen zur Garderobe (Marke/Farbe waren dort noch fest).
- `SkiCatalog.js`: jedes Stück = Modell einer ERFUNDENEN Marke (`brand`, `name`, `kind`, `tags`, `text`) mit mehreren Farbstellungen
  `cols: [{ name, c: { Outfit-Felder } }]` – `TOPS`, `PANTS`, `BOOTS`, `GLOVES`, `HATS_NEW`, `SPECS_NEW`, `SKIS`; `BRANDS` = ein Satz je
  Marke. `dress(stück, n)` legt Farbstellung n darüber. Ein neues Modell = ein Eintrag; neue Marke auch in `BrandMarks.js` (`OF`).
  Die ERSTE Farbe alter Ids (Mützen, Brillen, Ski) ist die frühere – nicht umsortieren, gespeicherte Figuren hängen daran.
- `SkiOutfits.js`: `CATALOG` je Fach (top, pants, hat, specs, boots, glove, ski; Einzelteile der Outfits tragen `set`), Auswahl um `glove` und
  `cw` (Farbstellung je Fach) erweitert, `composeOutfit` mischt. `one: true` = Einteiler, die Hose folgt. `looks` = eigene Looks (bis 8).
- `StyleAdvisor.js`: bewertet Farbpaare in OKLab (`match`), sucht die beste Farbstellung (`bestCol` – beim Modellwechsel von selbst),
  stellt ganze Looks zusammen (`makeLook`: Stimmung `MOODS`, Marke, was bleibt, zuletzt Gezeigtes meiden).
- `Patterns2D.js`: EINE Quelle der Muster (Camo, Kleckse, Höhenlinien, Zacken, Karo, Rauten …) und Skidekore für Figur, Ski und Vorschaubild.
  Alle Muster liegen im selben UV-Maß (`UV_M` in `SkiBody.js`; die Geometrie ist geteilt), Größe über `PAT_SCALE`/`texture.repeat`.
- `WardrobeThumbs.jsx` zeichnet je Stück ein Bild in den echten Farben (kein Bild-Upload nötig); `Shelf` in `Wardrobe.jsx` ist das Regal jedes
  Fachs: gewähltes Stück mit Farbpunkten, „Passt dazu“ (höchstens eins je Marke, drei je Art), Art, Marke. Schritt „Stil“: Stimmung oder Marke
  → drei Vorschläge, „Behalten“, eigene Looks, Rückgängig.

## Fahrzeuge neu, teils alt (22. Dez. 2026)
- Wunsch des Nutzers: „Pistenbullis und Fahrzeuge neu, teils alt, teils neu“.
- `Cars3D.js`: `makeCar(i, art)` mit neun Bauformen (`BUILD`: modern `wagon`, `suv`, `ev`, `pickup`, `van`; alt `mini`, `bulli`, `jeep`, `woody`; Mischung im
  Verkehr = `LINE`), `makeBus(i)` (gerade = Reisebus, ungerade = alter Bergbus mit Haube). Karosserie = `loft` (Querschnitte mit runden Ecken
  entlang z), `greenhouse` = Scheiben + Holme + Dachschale, `kit()` sammelt Teile mit Eckfarben. Je Form/Farbe/Gepäck EINMAL gebaut
  (`cache`), drei geteilte Materialien; je Wagen fünf Netze (früher bis neun), eigen sind nur die Rücklichter (`setBrake`).
  Nur allgemeine Formen, keine Nachbauten echter Modelle oder deren Zeichen. Dunkle Lacke nicht zu dunkel (abends sonst schwarz).
- `makeSnowcat(farbe, klasse, old)`: neu mit Glaskanzel und Geländer; `old` = kantiges Blechhaus, geteilte Scheibe, runde Lampen, Holzleisten
  auf der Kette, Holzpritsche, gerades Schild, hinten Lattenwalze und Glättbrett, Lack `OLD_CAT` je Klasse. Schnittstelle und `foot` gleich. Je
  Klasse wechseln sich neu und alt ab; beim Selbstfahren steht zu 30 % der Oldtimer bereit. Das Cockpit ist für beide dasselbe.
- `makeRescueSled(old)`: neu keilförmig, alt mit runder Haube; Werkstatt fährt alt, Rettung im Wechsel. Fahrer = eigene Gruppe, alles je
  Material verschmolzen (rund 50 → 15 Netze). Kennfarben unverändert. Freigestellt ansehen: Module in der Dev-Seite laden.

## Ferne Gebirge, Dörfer, Hubschrauber (22. Dez. 2026)
- Wunsch des Nutzers: „Hintergrundlandschaft optimieren“. Hinter der Kante lagen nur weiche, gleich hohe Hügel (wie Dünen).
- `FarRanges3D.js`: `makeRanges` setzt Gebirgsketten (Kammrauschen) auf die Landschaft AUF – Beginn `START` hinter dem Waldgürtel, nahe der Kante
  niedrig, nach außen voll, ganz außen wieder aus (`rim`: sonst standen blasse Geisterberge vor dem Himmel). Charakter je Level-Id in `STYLES`
  (Höhe `amp`, Abstand `len`, `soft` = rund, `mesa` = Wandstufen, `cone` = Vulkan) – ein neues Level dort eintragen. `terrainGen.js` und
  Spielstände sind nicht betroffen; Gewässer und Meer bleiben frei (`rangeWeight` in `Surround3D.js`).
- `bakeRelief`: Normale und Mulden der Ferne in EINER Textur (1024², Fingergeräte 512²); das Schnee-Material des Umlands (`SNOW_RANGES`) liest sie je
  Bildpunkt – Grate und Rinnen sind scharf, obwohl das Netz grob ist. Feine Muster (Schichten, Streifen) in der Ferne durch große ersetzen, sonst
  waagrechtes Flimmern. Ferner Wald hat klare Ränder statt verwaschener Flecken.
- Umland wird jetzt ausgesondert, was nicht im Bild ist: vier Netze (je Kartenseite) über denselben Eckpunkten, Bäume in acht Sektoren.
- Ferne Dörfer (`makeFarVillages`): bis zu neun, zwei Zeichenaufrufe, nachts Lichtpunkte (`setNight` über `nightLit`).
- Hubschrauber (`Vehicles3D.js`): `makeRescueHeli(look)` mit `HELI_LOOKS` (`rescue`, `tour`) und `makeCargoHeli` neu aus `loft`/`kit` (27 bzw. 13 Netze),
  verwischte Rotorscheibe (`rotorDisc`). Der alte Heli (`makeOldHeli`) für Heli-Skiing ist der Oldtimer; sein Ausleger war verkehrt herum verjüngt.
- Ansehen ohne langes Warten (Software-Zeichner): `__mtCam.noRender(true)`, Kamera stellen, zwei Bilder zeichnen lassen, wieder anhalten.

## Wasser, Felsblöcke, Höhe der Kulisse (22. Dez. 2026)
- Wunsch des Nutzers: „Wasser und die herumliegenden Felsen besser … das umliegende Gebirge darf nur vereinzelt massiver sein“.
- **Kulisse** (`makeRanges` in `FarRanges3D.js`): die breiten Hügel der Formel sinken draußen auf die Hälfte (`ramp`), die Höhe tragen die Grate; Obergrenze
  = eigener Gipfel (`cap`, nur die Spitze wird gestaucht – alles weich zu stauchen ergab Dünen). Darüber hinaus dürfen nur zwei Bergstöcke (`stocks`)
  und der Vulkan. Gemessen je 30°-Sektor: meist 0,8…0,97 × Gipfelhöhe, zwei bis vier Sektoren darüber (bis 1,4, Vulkan 1,6). Nicht wieder anheben.
- **Wasser** (`Water3D.js`): eine Karte (`uMap`: Wasser, Uferabstand, Höhe, Wald) statt Eckwerten – die Uferlinie ist eine B-Spline-Kurve und folgt nicht
  mehr dem Raster; am See Eissaum mit heller Bruchkante, am Meer auslaufende Wellen. Berge und Wald spiegeln sich (kurzer Strahl durch die
  Höhenkarte, 20 Schritte, ab Stufe 3 über `setReflect`). Strömung in zwei überblendeten Phasen: „Ort minus Strömung mal Zeit“ verzerrte sich mit
  jeder Spielminute weiter, bis nur Zickzack blieb – nie wieder so. Wellen blenden aus, bevor sie flimmern (`px`). An Steilstufen gräbt
  `prepareWater` das Bachbett tiefer, sonst sticht Gelände durch.
- **Felsblöcke** (`Rocks3D.js`, gesetzt in `buildRocks`): konvexe Bruchkörper mit abgespaltenem Stück und Trümmern, rund 100 Dreiecke (früher bis 320), EIN
  Material, Schnee je Bildpunkt auf flachen Seiten und am Fuß. Sie liegen am Hang an; in der Wand kleiner und tiefer. WO Felsen liegen (Kachel `3`),
  ist unverändert – daran hängen Bauplätze. Steine im Bachbett (`wet`) sind nur Zierde. `boundingSphere` ist absichtlich nur der Block (Kollision, Kamera).
  Das Muster `rock` ist jetzt Schichtung mit wenigen Rissen; das alte Zellmuster sah aus wie ein Fußball.

## Veröffentlichen
- Jeder Push auf `main` baut `webgl-3d` und veröffentlicht es über GitHub Actions auf GitHub Pages
  (`.github/workflows/deploy.yml`); nach ein bis zwei Minuten ist es live. Pull Requests werden nur gebaut.
- Prüfen, was online ist: https://mountain-tycoon.github.io/version.txt – der Build-Stempel
  (JJJJMMTTHHMMSS, deutsche Zeit) steht auch im Spiel unten links. Nach einem Deploy kurz gegenprüfen.
- Der **Anmeldeserver** wird nicht automatisch veröffentlicht. Nach Änderungen an `webgl-3d/worker/worker.js`:
  `cd webgl-3d/worker && npx wrangler deploy` – das geht nur auf dem Mac des Nutzers, dort ist Wrangler angemeldet.
  In einer Cloud-Sitzung: Änderung committen und dem Nutzer ausdrücklich sagen, dass der Worker neu deployt
  werden muss. Ändert sich die Schnittstelle, `SERVER_V` in `worker/worker.js` erhöhen. In
  `src/auth/authClient.js` steht, was die Seite braucht: `SERVER_MIN` (darunter warnt der Anmeldebildschirm)
  und `SERVER_SAVES` (darunter bleiben Spielstände nur auf dem Gerät). Neue Fähigkeiten so einbauen, dass die
  Seite auch mit dem älteren Worker läuft – dann ist die Reihenfolge der beiden Veröffentlichungen egal.

## Regeln
- Das Repo ist öffentlich: **keine Geheimnisse** (Passwörter, Tokens, `.dev.vars`) und **keine persönlichen
  Angaben** (Namen, E-Mail-Adressen, Pfade wie `/Users/…`) in Dateien oder Commit-Nachrichten.
  `ADMIN_EMAILS` und `ADMIN_PASSWORD` sind Secrets des Workers.
- Die Anmeldung darf beim Entwickeln nicht im Weg stehen: ohne `VITE_AUTH_ENDPOINT` läuft das Spiel ohne
  Login (so ist es bei `npm run dev`). Die Adresse für die veröffentlichte Seite steht in `webgl-3d/.env.production`.
- Gestaltung wie im Hauptmenü: dunkel und ruhig, Foto-Hintergründe, helle Schrift (`#e8eef6`), gesperrte Versalien
  für kleine Beschriftungen, flache Flächen – kein Leuchten, keine bunten Verläufe auf Bedienelementen.
  Im Spiel-HUD Glas-Optik. Texte im Spiel auf Deutsch.
- Große Dateien (`Scene3D.js`, `Buildings3D.js`, `World3D.jsx`) gezielt ändern, nicht neu schreiben.
- Keine Sicherungskopien wie `datei.js.bak` anlegen – dafür gibt es git.

## Geschichte, Pflicht-Teilnahme, Biathlon-Lauf, Schanzenausbau, Baumwind (Dez. 2026)
- **Geschichte „Der Weg zu den Winterspielen“** (Wunsch des Nutzers: richtiger Plot, in der Levelansage steht immer, was zu tun ist): je Level
  in `constants/campaign.js` ein Feld `story` (`chapter`, `title`, `plot`, `brief` = Auftrag in Worten, `outro` = Funkspruch nach dem Sieg).
  Rahmen: der Großonkel vererbt einen Hang und den Wunsch „einmal die Winterspiele ausrichten“; jedes Gebiet ist eine Klasse höher bis
  Hokkaidō. `arrivalBrief` trägt `plot` im Gruß und `brief` als „Dein Auftrag“ vor; das Menüschild zeigt Kapitel und Plot
  (`mm-sign-story`). Ein neues Level braucht ein `story`; der Auftrag darf nur nennen, was dort baubar ist (`UNLOCK`).
- **Selbst antreten** (Zieltyp `comp_join`, `getStats().compsJoined`, `sim.compJoin`): während ein Wettkampf läuft (`ev.comp`, jetzt 200 s),
  zählt `compJoin(rang)` einmal je Wettkampf – Rennstrecken über `raceDone` (nur die Strecke der Disziplin: `r.course`), Biathlon,
  Halfpipe (ab 300 Trickpunkten in der Pipe) und Schanze über `deps.compDone(disziplin, …)` aus `SkiRun.js`. Teilnahme +10 % Preisgeld,
  Medaille wie bisher; Funk und Ereigniszeile sagen, wohin man muss (`COMP_HOW`), der Funkspruch springt zur Anlage. Level 2…11 tragen
  `comp_join` (1 … 4). Fristen in frühen Gebieten kürzer (8 bzw. 11 statt 15 Tage). Pistenkilometer und Umsatz der Ziele leicht angehoben.
- **Biathlon: Rundkurs, Strafrunde, Lauf** (`BIA`, `biaLoops` in `Scene3D.js`; `bia`, `startBia`, `biaStep` in `SkiRun.js`): mit dem
  Schießstand entstehen zwei Loipen von selbst – der Rundkurs (Kreis neben dem Stand; Seite und Größe nach wenig Wasser/Häusern/Gefälle
  gewählt, deterministisch) und die Strafrunde um die Anlage; Wegpunkte in `b.bia`, mit dem Stand werden sie abgerissen. HUD „Biathlon-Lauf
  starten“ (`skiBia`): drei Runden, dazwischen zweimal schießen, je Fehler eine Strafrunde, im Ziel Zeit und Platz in einem erfundenen
  Feld. Gelenkt wird von selbst (`biaTrk` ersetzt `loipeTrack`), der Spieler stellt die Kraft. Schießen (Urteil: „ging nicht so gut“):
  Visier halb so unruhig, Trefferkreis 1,3 × Scheibe. Prüfen: `ski().startBia()`, `ski().__bia()`, `__mtCam.compN(n)`.
- **Schanze ausbauen** (`JUMP_STAGES`, `upgradeJump`, `jumpUpWhy`): Werkzeug „Tribünen / Schanze ausbauen“ auf die Schanze → K60 → K85 → K110
  (das Bauwerk maßstäblich, `mesh.userData.hillK`/`hillLv`; `SkiRun.js` rechnet Ort und Weite mal `J.k`). Braucht freien Umkreis (kein
  Gebäude, Wasser, Piste) – sonst nennt es den Grund. Aktion `ju`. Europacup/Weltcup verlangen K85, WM/Winterspiele K110 (`compNow`).
  Prüfen: `__mtCam.jumpUp()`.
- **Bäume im Wind, Nadelfransen** (`TREE_WIND`, `treeWind`, `treeFringe` in `TerrainMesh.js`): Biegen mit Höhe² in Windrichtung und Wippen
  der Astspitzen im Eckpunkt-Shader (Krone, Stamm, Schneehaube; `uTW` setzt `updateWind`), Kronenrand per `aRim` in Zähne aufgelöst
  (`discard`, in der Ferne aus). Dreieckszahl unverändert. Schneeflocken und Nebeltafeln kleiner (`capPoints` deckelt die Punktgröße;
  `Mist3D.js` mehr, kleinere Tafeln; Schneefahnen in `Atmo3D.js` gedeckelt) – nicht wieder vergrößern.

## Lastausgleich bei viel Betrieb (Dez. 2026)
- Klage des Nutzers: „hakelt irgendwann, wenn viel los ist“. Gemessen (14 Bahnen, 70 Gebäude, 260 sichtbare Gäste): in der Übersicht
  rund 8.500 Zeichenaufrufe je Bild (leeres Gebiet 320) – Sessel/Kabinen 2.000, Randstangen der Pisten 1.700 (zwei je Stange!),
  Gäste 800 (+ Schatten), Gebäude 900, Stationen 700. Die Spiellogik bleibt klein. Dagegen:
  (1) Randstangen: je Piste/Loipe EIN Netz (`makePisteMarkers` in `Vehicles3D.js`) – nicht wieder einzeln in die Szene stellen.
  (2) `Lod3D.js` (`createLod`, in `animate` als `lod.step(rawDt)`): Kleinteile (Netze bis Radius 2,6), die im Bild kleiner als
  2,2 Bildpunkte sind, werden ausgelassen – über `layers` (Ebene 1 zeichnet die Kamera nicht, auch nicht im Schattendurchgang);
  `visible` bleibt der Spiellogik. Die Liste entsteht alle 2,5 s neu aus der ganzen Szene (verschmolzene, abgerissene, neue Teile
  kommen von selbst hinein bzw. heraus), geprüft werden je Bild 700 reihum. Netze mit `frustumCulled = false`, Instanzen und
  SkinnedMesh bleiben unberührt. Ferne Gäste (unter 11 Bildpunkten Höhe) zeichnet EIN Instanz-Netz als schlichte Figur in
  Jackenfarbe; ihre eigenen Netze liegen solange auf Ebene 1 (`g._far`, `userData.lodFig`).
  (3) Regler `load` 0…1 nach geglätteter Bildrate (unter 48 Bilder/s hinauf, über 56,5 nach 6 s langsam zurück): schiebt die
  Grenzen bis 7 bzw. 30 Bildpunkte. Nichts wird neu angelegt – kein Stocken wie beim Stufenwechsel. Die Qualitätsstufe sinkt
  erst, wenn `load` ≥ 0,9 ist (`lodRef` in `qualityFrame`).
  Gemessen danach: Übersicht 7.050 → 2.450 Aufrufe, unter Volllast 900; nah am Ort 4.800 → 2.300 → 1.370. Im Bild aus mittlerer
  Nähe kein sichtbarer Unterschied. NICHT gemessen: echte Bildrate auf Handy/Tablet (hier nur Software-Zeichner).
- Messen: `__mtCam.perf()` (`calls`, `tris`, `sim`/`draw` in ms je Bild aufsummiert, `n` Bilder; `renderer.info.autoReset` ist jetzt
  aus und wird je Bild in `animate` zurückgesetzt), `__mtCam.lod().state()` (`load`, `hidden`, `far`), `lod().set({ on: false })`
  bzw. `{ fix: 0…1 }` (fester Lastwert). Größter Rest: Gebäude (rund 12 Netze je Haus), 15 Mio. Dreiecke je Bild in der Übersicht
  (Gelände + Wald, auch im Schatten). Sessel und Kabinen sind seit 21. Dez. Instanzen (siehe „Himmel, Wolken, Bahnen als Instanzen“).
- **Nachtrag** (Dez. 2026, Urteil des Nutzers: „besser, aber die Leute sind nicht mehr da … die Abfahrt hakt schon ganz schön“):
  (1) Fernfigur der Gäste bunter und später: Jacke, Hose und Helm in den Farben des Gasts (`userData.cols` aus `makeSkier`,
  Instanz-Attribute `iPants`/`iHead`, Eckattribut `aPart`), mit Armen und zwei Ski; vereinfacht wird erst unter 8 (unter Last 16)
  Bildpunkten Höhe – mit 30 standen beim Selbstfahren fast nur noch Fernfiguren am Hang. Weil ferne Gäste kaum noch kosten,
  dürfen es mehr sein (Vorrat bis 325 statt 260). Fernfiguren von nah ansehen: `lod().set({ fix: 1, gpx: 200 })`.
  (2) Ruckler im Takt, mit CPU-Profil gefunden (`noRender`, Abfahrt): Fahnen waren ein Drittel der Rechenzeit
  (`computeVertexNormals` je Fahne) – `makeFlagCloth` rechnet die Normalen jetzt selbst aus dem Gitter, und nur Fahnen bis 110
  Einheiten vor der Kamera wehen in jedem Durchgang. Schneedecke: Tauen/Neuschnee und das Hochladen von `aSnow` liefen alle
  2,5 s am Stück über das ganze Raster (bis 32 ms) – jetzt als Auftrag in Scheiben (`startSnowJob`, `snowJobStep` im Bildtakt,
  `SNOW_SLICE` Punkte je Bild), hochgeladen wird nur bei Änderung; `repaintSnowCover` bleibt für alles, was sofort neu färben
  muss. Die Kleinteil-Suche des Lastausgleichs geht die Szene ebenfalls in Scheiben ab (`scanStep`, `SCAN_N`).
  Gemessen: Sekundentakt 11–32 ms → 3–6 ms, mittlere Rechenzeit je Bild 6,0 → 5,2 ms bei einem Viertel mehr Gästen.
  Wer wieder Ruckler sucht: `__mtCam.perf()` – `log` (Schwelle in ms) füllt `spikes` mit Abschnittszeiten je Bild, `tick` zeigt
  den Sekundentakt, `acc` die Summen. Etwas, das über das ganze Raster oder die ganze Szene läuft, gehört in Scheiben.
- **Wald in Kacheln, Baum-Effekte nach Stufe** (Dez. 2026, Klage: „stockt immer noch etwas – liegt es an der Bewegung der Bäume?“):
  gemessen kosten Wiegen und Nadelfransen zusammen nur rund 10 % der Bildzeit (Software-Zeichner). Der Hauptposten war die MENGE:
  je Baumart EIN Instanz-Netz hieß, dass immer alle rund 75.000 Bäume gezeichnet wurden (plus Schneehauben, plus noch einmal im
  Schattendurchgang) – 14,5 Mio. Dreiecke je Bild im leeren Gebiet, egal wohin die Kamera schaut. Jetzt (`split` in `buildForest`,
  Block „WALD IN KACHELN“): die Bäume jeder Art stehen nach Waldkachel sortiert (`CH` = 8 × 8), je Kachel zeichnet ein eigenes
  Instanz-Netz mit eigener Hüllkugel – außerhalb von Bild bzw. Schattenausschnitt fällt es weg. Die großen Netze (`forest`,
  `userData.meshes`, `trunks`, `snowInsts`) bleiben als DATENTRÄGER auf Ebene 1 (nie gezeichnet); die Kacheln lesen Ausschnitte
  derselben Felder, `needsUpdate` am großen Netz wird an die Kacheln durchgereicht – Roden, Nachsetzen und Schneelast blieben
  unverändert. Wer Baum-Instanzen anfasst: weiter über die großen Netze, nie `count` oder die Felder neu anlegen. Der Waldgürtel
  bekommt `shadow: false` als Option (Schattenwurf wird beim Teilen vererbt). Gemessen: Abfahrt 14,5 → 4,5…8,5 Mio. Dreiecke je
  Bild (Blick talwärts über alles bleibt teuer), Nahsicht 9,4 Mio.; dafür in der Übersicht rund 500 Zeichenaufrufe mehr.
  Baum-Effekte: `setTreeFx` (in `applyQuality`) – Nadelfransen (`discard` je Bildpunkt) nur auf Stufe 5 und 6, Wiegen ab Stufe 3;
  geschaltet über `#ifdef TREE_FRINGE`/`TREE_SWAY` (Umschalten übersetzt das Baum-Material neu, deshalb nur beim Stufenwechsel).
  Prüfen: `__mtCam.treeFx({ fringe, sway })`, `__mtCam.forest.userData.chunks`. Echte Bildrate auf Handy/Tablet NICHT gemessen.
- **Grundlegend nachgemessen** (Dez. 2026, Klage: „kaum Leute unterwegs, obwohl viel Publikum da ist, und es stockt immer noch
  manchmal“). Vier Ursachen, alle gemessen:
  (1) **Kasse als Nadelöhr:** alle Figuren starteten ohne Skipass, eine kleine Kasse bedient alle 3,2 s einen Gast – nach jedem
  Laden standen fast alle Figuren minutenlang vor der Kasse, übereinander auf EINEM Punkt (325 Figuren, eine Kasse ≈ 17 Minuten).
  Jetzt bringen 70 % den Pass schon mit (`PASS_ONLINE`, einmal je Figur beim ersten Einsatz, nur wenn eine Kasse in Reichweite und
  der Preis recht ist; bezahlt wird wie an der Kasse), und Wartende stehen als Schlange zu zweit (Kassenhalle zu viert) vor dem
  Schalter (`ticketWait`, Reihenfolge der Ankunft in `b._line`, bedient werden nur die vordersten; `g._wq`, `g._served`).
  FOLGE (19. Dez., Absturz „undefined is not an object (S.walkTo.gx)“): Gäste, die nie zu Fuß gingen, haben kein `walkTo`; die
  spontane Einkehr von der Piste aus (Zweig „piste“ → `state = 'visit'`) setzte es nicht, der Besuchszweig liest es aber. Jetzt setzt
  die Einkehr `walkTo`/`walkFrom`/`front…`, und der Geh-/Besuchszweig plant ohne Ziel neu statt abzustürzen. Wer einen Gast in
  `walk` oder `visit` schickt, ohne `sendWalk` zu nehmen, setzt `walkTo` und `walkFrom` selbst.
  (2) **Pistenraupen hingen bis 1,9 s:** `catPassable` verglich bei jedem Aufruf mit allen Gebäuden, die Wegsuche ruft es bis zu
  20.000-mal auf, und das alle 0,8 s bei unerreichbarem Ziel. Jetzt Belegungsraster (`bldFree`, neu gerechnet, wenn sich die
  Gebäudeliste ändert), `findPath` (`AccessPlanner.js`) mit festen Zahlenfeldern statt Text-Schlüsseln – gleiche Suchreihenfolge,
  gleiches Ergebnis (300 Zufallsfälle verglichen), rund zehnmal schneller –, für Fahrzeuge gedeckelt auf `VEH_NODES` Kacheln, und
  ohne Weg wird erst nach 15 s neu gesucht. Gemessen im vollen Gebiet über 150 s: kein Raupen-Update mehr über 20 ms.
  (3) **Speicherabfall 20 MB/s** (alle 1,4 s Speicherbereinigung): Bahnen lesen ihre Seilkurve aus einer Tabelle (`curvePt` in
  `Buildings3D.js`, 1024 Punkte je Kurve), Gäste, Skikurse und Autos nehmen wiederverwendete Hilfsobjekte (`wpTmp` = Ring aus 16
  Vektoren, NUR kurz verwenden; `qAx`, `AX_X/Y/Z`, `_m4`, `_qL`, `_tv`; `roadAt(…, out)`, `xzT`), neue Skikurse werden nur zweimal je
  Sekunde gesucht. Ergebnis 13–15 MB/s bei mehr Figuren – der Rest verteilt sich auf viele Stellen (Gäste-Zweige, Bildtakt, React).
  Messen: `HeapProfiler.startSampling` über CDP; mit `--no-turbo-inlining` sieht man, welche Funktion wirklich anlegt.
  (4) **Figuren-Zahl:** höchstens `gCap` Figuren je Grafikstufe (ab 4: 500, ab 2: 400, sonst 300; mit dem Ruf 66…100 %), höchstens
  vier neue je Bild (vorher alle fehlenden in einem Bild). Fernfiguren-Vorrat im Lastausgleich 560 (`CAP` in `Lod3D.js`).
  Baum-Effekte: die Automatik schaltet `setTreeFx` nur noch AB, nie wieder an (jeder Wechsel übersetzt Shader neu, `treeFxNow`).
  Echte Bildrate auf Handy/Tablet hier NICHT messbar; im Software-Zeichner erscheint nach `noRender(false)` gelegentlich ein
  schwarzes Rechteck – Ursache am 24. Dez. gefunden und behoben (siehe „Rauch, Schneespritzer, Abgase, Verwehungen“).
- **Spielwichtige Kleinteile** (Dez. 2026, Klage: „beim Biathlon sehe ich die Scheiben nicht mehr, beim Eishockey keine Tore mehr –
  so kommt man nicht ins nächste Level“): (1) `bakeBuilding` verschmilzt jedes Teil ohne `userData`, das sich bei seiner PROBE nicht
  bewegt – die Biathlon-Scheiben (Treffer färben sie erst später um) und Puck und Torhüter (ruhen bei der Probe) wurden mitverschmolzen;
  Treffer und Puck bewegten danach nur noch abgehängte Kopien, sichtbar blieb eine eingefrorene. Jetzt tragen sie `userData.keep` UND
  `userData.noLod`. Wer etwas baut, das die Spiellogik später ändert, ohne dass `update`/`setNight` es bei der Probe bewegt: `keep` setzen.
  (2) `Lod3D.js` lässt `noLod`-Teile (samt Unterbaum) nie aus und zeigt bei engem Bildwinkel (Zielfernrohr, `camera.fov < 30`) sofort
  alles. (3) Torhüter (`IceRink3D.js`): deckte bis ±0,8 ab, das Tor reicht bis ±0,645 – er hielt ALLES, Tore fielen nur, wenn der Puck bei
  ruckelnder Bildrate durch ihn hindurchsprang. Jetzt Kreuzungsprüfung an seiner Linie und Halten mit Wahrscheinlichkeit (mittig/langsam
  bis 80 %, Ecke/scharf bis 12 %), etwas langsamer und schmaler. Gemessen: mittig 20–35 %, Ecken 55–85 % Tore; mit der Spielfigur Tore.
- **Biathlon-Publikum an der Strecke** (`makeTrackCrowd` in `RaceCourse3D.js`, in `venueDress`): am Wettkampftag stehen Zuschauer zusätzlich
  beidseits des Rundkurses (`b.bia.lap`) und außen an der Strafrunde (`b.bia.pen`), mit Banden und Fahnen; nicht auf Piste, Wasser,
  Bauplatz oder der eigenen Spur. Alle Zuschauer EIN Instanz-Netz. Prüfen: `__mtCam.venue('biathlon', true)`.

## Kabinen aller Seilbahnen (22. Dez. 2026)
- Wunsch des Nutzers: „weiter mit den Kabinen der Lifte“. Gilt vor den älteren Absätzen zu Gondelkabinen, `CABIN_LOOKS` (Wannen- und Dachhöhe),
  Pendelbahn-Kabine, `cabinBox`/`fitBigCabin` (nur noch für Züge) und der Großkabine als „Tonne“.
- `Cabins3D.js`, `makeCabin({ size, kind: 'gondola' | 'mega' | 'tram', look, k, ad })`: EIN Bausatz für 4er-, 6er-, 8er-Kabine, Großkabine und beide
  Pendelbahnen. Die Hülle (`makeHull`) ist ein abgerundeter Grundriss, dessen Größe von der Höhe abhängt; ALLE Teile (Wand, Glas, Holme, Türen, Dach,
  Schnee, Innenwand) sind Streifen darauf (`strip(U0, U1, [[Höhe, Abstand] …])`, U = Umfang in acht Abschnitten). Neue Teile ebenso bauen, dann passt
  nichts daneben. Bänke richten sich nach der Rundung (`chord`).
- Formen `FORMS`: nostalgie, klassik, modern, ei, panorama, kugel; je Gebiet `form` (dazu `seat`, `stripe`, `zig` = Zackenband) in `CABIN_LOOKS`. Ein
  neues Level dort eintragen. `pair` färbt jetzt auch Pendelbahn und Großkabine.
- Je Bahn fünf Materialien (Lack, Metall, matt, Glas, Lampe) plus Nummerntafel; rund 3.000 Dreiecke nah, einfache Fernform. Auch die Großbahn
  zeichnet ihre Kabinen jetzt als Instanzen (vorher 59 Netze je Kabine), die Pendelbahn hat 18 statt 74 Netze. Kabinennummer: `userData.raw` = Feld der
  Nummerntafel, steht in der Instanzfarbe; `nearOnly` = fehlt in der Ferne. `isLamp`-Materialien schaltet `attachNightLights`.
- Mitfahren: `userData.cabinFit(materialien)` kleidet dieselbe Hülle innen aus; `info.view` = Platz des Spielers (hinten, sonst sieht man nur die
  Rückenlehne), `info.eye` = Augenhöhe. Haltestangen nie in die Mitte stellen.
- Behoben: ob eine Anlage läuft, prüfte `stepRide` an der Summe aller Positionen – bei gerader Kabinenzahl ist die immer gleich, es gab nur die
  Ersatzfahrt am Hang. Jetzt zählt EIN Fahrzeug.

## Häuser, Stationen, Felsrippen je Gebiet (22. Dez. 2026)
- Wunsch des Nutzers: „Lifte und Häuser verbessern! Paar mehr Kanten und Felsen ok, je nach Level“. Gilt vor den älteren Absätzen zu `dressHouse`,
  Hotels, Gasthäusern, `makePrismRoof`, `stationHouse` und `buildHall`.
- **Häuser** (`Houses3D.js`): `HOUSE_LOOKS` je Level-Id (Wand unten/oben, Dach, Neigung, Walm, Balkonart, Läden, Blockbau, Fachwerk) – ein neues Level dort
  eintragen. `houseKit()` sammelt Teile je Material, `block` baut einen Baukörper, `buildChalet`, `buildHotel`, `buildGasthaus` setzen ihn zusammen;
  `finishHouse` in `Buildings3D.js` ergänzt Rauch, Schild, Fahne. `makePrismRoof` = `buildRoof` (Dach im Stil des Gebiets, Schnee, Eiszapfen). Fenster:
  tags dunkles Glas, abends leuchten zwei Drittel (`setHouseDay`); die übrigen Gebäude über `MATS.winGlow` (Farbe und Leuchten stellt die Szene) –
  keine dauergelben Scheiben mehr. Grundrisse und Radien blieben gleich. Dreiecke: Hütte 3.000, Standardhotel 10.000, Grandhotel 36.000 –
  nicht weiter erhöhen.
- **Stationen** (`Station3D.js`, `makeStation`): fünf Dachformen, je Gebiet `hall` in `LIFT_LOOKS` – `arch` Tonne, `glass` Glastonne, `wing` Flügeldach, `flat`
  Flachdach mit Lamellen, `gable` Holzdach (über `buildRoof`). Reifenförderer, Drehsperren unter einem Portal, Glasgeländer, Kommandoraum.
  Das Seil verlässt die Halle fast waagrecht und steigt erst dahinter (`exitT`, Führungspunkte `exit` ohne Stütze in `makeLift`); den Rest gleicht das
  Dach aus (`ropeY`). Gemessen an 56 Bahnen auf steilem Grund: kleinster Abstand Fahrzeug–Boden 0,59. Wer am Seil dreht, misst nach.
- **Felsrippen** (`uCrag`, `snCragH` in `SnowSurface.js`, Stärke je Gebiet `CRAGS` in `Scene3D.js`): NUR Optik – die Normale wird in steilem Gelände entlang
  eines Kammrauschens gekippt, der Schnee reißt an den Kanten auf. Der Anteil quer zum Hang ist gedämpft (sonst Wellen wie im Sand). Höhenkarte,
  Bauplätze und Spielstände sind unberührt.

## Pendelbahn-Halle, Sessel, Schlepplifte (22. Dez. 2026)
- Wunsch des Nutzers: „erst die Pendelbahn-Halle, dann Sessel und Schlepplifte“. Gilt vor den älteren Absätzen zu `mkStation`/`buildPortal` der Pendelbahn,
  `makeChairKit`, `stationHouse`, Stahlportal der Bodenlifte, Schleppbügeln und `makeMagicCarpet`.
- **Pendelbahn-Halle** (`makeTramHall` in `Station3D.js`): Eingangsgeschoss, Bahnsteig mit ZWEI Einfahrten (je Seil eine – vorher standen die Kabinen in der
  Betonplatte), Glaswände, Dach des Gebiets. Dach und Baukasten (`roofOn`, `toolbox`) teilt sie sich mit den übrigen Stationen. Das Dach steigt mit dem Seil,
  den Rest hebt `extra`; an der Bergstation senkt sich der Boden der Einfahrt nach vorn (`pF`), weil die Kabine nach unten hinausfährt. Geprüft bis 74 %
  Steigung. Die Pendelbahn (`tram`) bekam in der Szene kein `liftOpts` – Gebietsform und gewählte Farbe wirkten nicht; behoben.
- **Sessel** (`Chairs3D.js`): Bauart je Level-Id in `CHAIRS` (`klassik`, `sport`, `lounge`, `holz`) – ein neues Level dort eintragen; Polster im Farbpaar des Gebiets
  (Instanzfarbe), Nummer auf der Lehne. Schließbügel und Haube sind eigene Teile mit Drehpunkt (`pivot`, `userData.dyn`) und klappen in den Stationen auf
  (`chairKit.open`, gestellt in `makeLift`). Der Sessel hängt dafür 0,3 tiefer (`DY`) – sonst schlägt der Bügel beim Öffnen ins Seil. Kleinster Bodenabstand
  gemessen: 1,1 (8er), 1,4 (4er).
- **Schlepp- und Tellerlift, Förderband** (`Tow3D.js`): `makeTowStation` (Bock mit Antrieb, Wärterhütte, Anstellspur; oben Spanngewicht, Fangnetz, Unterstand),
  `makeTowKit` (Federtrommel, Holzbügel bzw. Teller; Seillänge stellt weiter `update`), `makeCarpet` (EIN Band entlang des Bodens, läuft über den
  Texturversatz, Laufrost mit Handseil; 105 → 8 Netze).
- Seilbahnen roden jetzt den Bauplatz beider Stationen (`constructLift`) – vorher standen Bäume in der Halle.

## Großkabinenbahn, Mittelstation, Fangnetze, Stützenpolster, Lawine (22. Dez. 2026)
- Wunsch des Nutzers: Station der Großkabinenbahn und Mittelstation neu, „ab und an Sicherheitsnetze an den Pisten“, Polster (mit Werbung) an Liftstützen auf der
  Piste, Lawine besser. Gilt vor den älteren Absätzen zu `mkHall`/Fachwerkstützen der Großbahn, `makeMidStation` in `Extras3D.js` und zur Lawine
  (`puffs`, `A.debris`).
- **Gebäude** (`Station3D.js`): `makeMegaHall` (Glashalle, Zugang mit Vordach und Drehsperren, Leitstand als Turm), `megaMasts` (Rohrmasten, ein Netz je
  Material; `K.frame` im Baukasten = Lage des Mastes), `makeMidHall` (Bahnsteig in drei Terrassen, die der Seilneigung folgen, verglaster Treppenturm). Die
  Szene ruft `makeMidStation` aus `Buildings3D.js` (Bauart des Gebiets, Bahnfarbe). Großbahn und Pendelbahn melden jetzt `masts` (Hindernisse, `r` = Radius).
- **Fangnetze und Polster** (`PisteGuards3D.js`, `rebuildGuards`, `guardsDirty` in der Szene): entstehen VON SELBST, nichts wird gespeichert. Netze an
  Kurvenaußenseiten, Steilstücken und Abbrüchen, höchstens rund ein Viertel der Strecke (`planNets`); nicht an Bahnstationen, Einmündungen, Straßen,
  Gebäuden, Loipen und Rennstrecken. Alles im Gebiet zusammen drei Netze. Wer etwas baut, das Pisten verändert, setzt `guardsDirty = 0.6`.
  Beim Fahren (`solidHit`, Arten `net` und `pad`): Netz fängt ohne Sturz auf, am Polster stürzt man erst mit mehr Tempo. Prüfen: `__mtCam.guards()`.
- **Lawine** (`Avalanche3D.js`, `createAvalancheFx`): 2,4 s vorher „Wumm“ und Anrisskante, dann Staubwolke (EIN Instanz-Netz, rechnet der Shader), Schollen
  rollen mit der Front an ihren endgültigen Platz, darunter wächst ein Schneewall (sinkt beim Räumen ein). Bäume in der Bahn fallen, wenn die Front sie
  erreicht. Die Bahn endet jetzt kurz unterhalb der Piste. Der Spieler wird erfasst (`skiRun.swept`) oder fährt davon (+500 Punkte). Ton:
  `showSound.avalanche` in `FireworkSound.js`. Schollen klein, halb rund und hell halten – groß und kantig sahen sie wie Fels aus. Schrittkosten
  gemessen: höchstens 6 ms, meist unter 1 ms. Prüfen: `__mtCam.avalanche()`, `avaStep(t, dt)`, `avaObj()`.

## Lawinensuche mit Bergrettern und Hunden (22. Dez. 2026)
- Wunsch des Nutzers: nach einer Lawine rücken Bergretter und Suchhunde aus. `AvaSearch3D.js` (`createAvaSearch`, `makeSearchDog`, `makeRescuer`), Anbindung im
  Block „LAWINENSUCHE“ in `Scene3D.js` (`startSearch`, `unbury`, `takeAlong`). Alles in Weltkoordinaten.
- **Verschüttete:** wen die Front erfasst (höchstens drei), der bekommt `g.buried`, ist unsichtbar und steht NICHT in `injured`. Erst ausgegraben übernimmt die normale
  Bergrettung; ohne Station in Reichweite nimmt ihn der Suchtrupp mit (`g.selfT` als Notbremse). Es stirbt niemand – bewusst so.
- **Ablauf:** Skidoo (`searchDrive`, nach 24 s geradeaus) → Hunde im Zickzack (Witterung 3,4 Einheiten), Retter mit Sonden → Hund bellt und scharrt → drei Retter schaufeln
  (`fx.clear(…, anteil)` lässt den Wall stückweise einsinken) → heim. Mit Sanitätsstation oder Klinik zwei Hunde und drei Retter von dort, sonst einer und zwei aus dem
  Ort, später. Ohne Verschüttete sucht ein Hund einmal ab und gibt Entwarnung.
- Solange dort gesucht wird, bleiben die Raupen weg (`avaHold`), und im Umkreis der Verschütteten räumt auch die eigene Raupe nicht (`clearDebris`).
- **Selbst suchen** (`stepLvs` in `SkiRun.js`, `deps.search`): Suchgerät mit Richtung, Entfernung und schneller werdendem Piepen ab 45 Einheiten; direkt darüber anhalten
  gräbt von selbst (vier Sekunden, +400 Punkte, zählt als Rettung). Kein eigener Knopf.
- Ereignis: 215 s, geschafft nur, wenn alle gefunden sind; 7.000 € plus 1.500 € je Gerettetem. `ev.goal` überschreibt den Zieltext laufend.
- `fx.topAt(gx, gy)` = Höhe des Schneewalls; wer auf dem Kegel läuft oder fährt, braucht sie (`skiSurfaceAt` tut es). Schollen jetzt kleiner – große verdeckten die Leute.
- Bellen: `showSound.bark` in `FireworkSound.js`. Prüfen: `__mtCam.avalanche()`, `avaSearch().state()`, `avaSearch().update(dt, t, dunkel)`.

## Bergrettung am Unfallort (23. Dez. 2026)
- Wunsch des Nutzers: Retter steigen ab, versorgen den Verletzten und legen ihn auf den Akja (vorher verschwand er einfach auf dem Schlitten). Gilt vor den älteren
  Absätzen zu Rettung und Winde. `Rescue3D.js` (Ablauf), `Akja3D.js` (Akja, Patient in Matratze und Goldfolie, Schiene, gekreuzte Ski), Retter aus `AvaSearch3D.js`
  (neue Haltungen `kneel`, `lift`, `carry`, `front`, `hold`, `hang`).
- **Skidoo** (`createSledCare`, Phasen in `updateRescues`: `out` → `care` → `back` → `unload`): hält 2,7 Einheiten VOR dem Verletzten, zu zweit (einer fährt, einer steht hinten
  auf dem Akja). Gekreuzte Ski, Untersuchen, Schiene, Folie, zum Akja tragen, festgurten; an der Station wird er hineingetragen. Der Akja hängt gelenkig (`trail`).
- **Heli** (`createHeliCare`): Retter am Seil herab, der Heli steigt solange etwas, dann Bergesack einhängen und gemeinsam hinauf. Das SEIL steht über der Stelle, nicht der
  Rumpf (`userData.winchAt`). `step` erst NACH dem Stellen des Helis rufen, sonst hängt die Figur ein Bild hinterher.
- **`g.care`**: 1 = Figur des Gastes stellt `Rescue3D.js`, 2 = er steckt in der Matratze (Figur aus). Solange zählt `hurtT` nicht weiter. `finishRescue` und `drop` setzen es zurück.
- **Selbst retten** (`stepRescue`, `d.care` in `SkiRun.js`): dieselbe Szene, 1,8-mal so schnell, allein; das Fahrzeug steht solange, die Kamera geht seitlich heran. Aussteigen,
  Abwurf und Fahrtende laufen alle über `dropCarry` – der Gast liegt dann wieder da und wartet.
- Ereignis „Massensturz“ hat dafür 160 statt 110 s. Prüfen: `__mtCam.rescueStep(dt, t)`, `ski().__put(x, z)` (versetzt Figur bzw. Fahrzeug).

## Sanitätsstation und Klinik (23. Dez. 2026)
- Wunsch des Nutzers: beide auf den Stand der Bergrettung bringen. `Medic3D.js` (`buildMedical`, `buildClinic`), im Gebietsstil über `houseKit`/`block`; Schilder, Rauch und Fahne
  ergänzt `finishMedic` in `Buildings3D.js`. Rund 27 bzw. 35 Netze, 6.000 bzw. 12.500 Dreiecke. Gilt vor den älteren Absätzen zu beiden Gebäuden.
- **Schnittstelle** in `userData` (lokale Koordinaten): `door`, `park` (Stellplatz des Skidoos), `helipadY`, `padDoor`, `openDoor('main' | 'pad')` (jedes Bild rufen, solange sie offen sein
  soll), `alarm` (Blaulicht), `dog`, `setNight`. Die Szene rechnet sie mit `medicSpots(b)` in Weltkoordinaten um – nie wieder feste Abstände zur Gebäudemitte, die Gebäude sind drehbar.
- **Übergabe** (`createHandover` in `Rescue3D.js`, Liste `handovers` in der Szene): zwei vom Klinikpersonal (`makeRescuer(9…)`) holen den Patienten mit der Fahrtrage (`makeGurney`). Auf dem Dach nach
  jedem Heli-Einsatz (der Heli ist erst danach wieder frei) und überall, wo der Spieler abliefert. Das Skidoo im Dienst trägt weiter selbst hinein.
- **Dachlandeplatz beim Selbstfliegen** (`padAt`, `d.onPad` in `stepHeli`): über der Klinik zählt die Höhe ab Landeplatz, beim Ein- und Ausfliegen bleibt die absolute Höhe stetig; aufsetzen geht dort
  nur auf dem Platz. Eingestiegen wird auf dem Dach, wer dort aussteigt, steht unten vor der Tür. Abgeliefert wird erst gelandet.
- Hat der Spieler das Fahrzeug einer Station (`playerHome`), steht dort keines; stellt er es an der Station ab, geht es in Bereitschaft zurück. Der Hund an der Hütte fehlt, solange eine Lawinensuche läuft.

## Verschluckter Code in Kommentaren (24. Dez. 2026)
- Klage des Nutzers: „man sieht die Pistenbullis nicht mehr fahren“. Beim Umbau der Raupen war `scene.add(m2)` ans Ende eines `//`-Kommentars gerutscht – sie walzten unsichtbar.
  Ebenso verschluckt waren der Buckel über dem Tunnelportal und zwei Kleinigkeiten. Wer per Skript einen Kommentar in eine Zeile einfügt, prüft, dass dahinter kein Code mehr steht; weder Lint noch Build merken es.
- Eine weitere Garage hält die vorhandenen Raupen nicht mehr an: nur die neuen warten auf den Bau (`catPending`). Prüfen: `__mtCam.cats()` (Zustand `_st`, `mesh`), vorher `wearAll(0.2)` und 12 s auf die Garage warten.

## Rauch, Schneespritzer, Abgase, Verwehungen (24. Dez. 2026)
- Wunsch des Nutzers. Gilt vor den älteren Absätzen zu `makeSmoke`, `makeSnowPlumes`, `stepDust`/`burstDust` (Punkte-Vorrat) und den Rauch- und Schneepunkten an Raupe und Kanone.
- `Puffs3D.js`: EIN Material, drei Instanz-Vorräte (Luft, Schnee, Verwehung), also höchstens drei Zeichenaufrufe für alles. Bewegung, Größe, Licht und Ausblenden rechnet der Shader; je
  Wölkchen wird nur einmal beim Entstehen geschrieben (gemessen: 0,013 ms je Bild). Menge nach Qualitätsstufe (`puffQuality`).
- Neue Quelle: `attachFx(objekt, { type: 'chimney' | 'steam' | 'fire' | 'cannon' | 'cat' | 'car' | 'sled', at | ex, … })` – mehr nicht; Fahrzeuge rauchen und stäuben nach ihrem gemessenen
  Tempo, Quellen fern der Kamera ruhen. Einzelne Spritzer: `powder` (Schleier), `grain` (Körner). Heli-Abwind: `downwash`. Elektroautos haben kein Abgas.
- Farbe nach oben gedeckelt (0,85/0,855/0,905): heller fing der Rauch in der Bildaufbereitung an zu glühen. Skistaub bleibt FLACH und seitlich. Nachts genug Grundlicht lassen, sonst ist Rauch dunkler als der Schnee.
- Schneetreiben am Boden steckt im SCHNEEMATERIAL (`spinLight`, `snSpin`, Uniform `uSpin` in `SnowSurface.js`; auch Piste und Gletscher), nicht in Tafeln – die sahen wie Kleckse aus. Feine Schwaden blenden
  nach Bildpunktgröße aus (sonst Holzmaserung und Moiré), in der Sonne wird nicht aufgehellt (brennt aus). Fahnen an Gipfeln und Graten (`findCrests`) ab Stufe 3.
- **Schwarze Rechtecke bzw. schwarzes Bild: Ursache gefunden.** Auf hauchdünnen Dreiecken (Äste, Stämme) ergab `normalize(cross(dFdx, dFdy))` in `Surface3D.js` eine ungültige Zahl; EIN solcher Bildpunkt wird vom
  Nachleuchten über das ganze Bild verteilt. Jetzt `sUnit` und Abfragen vor dem Teilen (auch Felsprägung). Eigene Shader: nie `normalize` auf Ableitungen ohne Schutz.
  In Shader-Texten (Template-Strings) keine Backticks in Kommentaren.
- Prüfen: `__mtCam.puffs()` (Zähler), `__mtCam.plume(0…1)` (feste Stärke, `null` = nach Wind), `breakLift()` für den Pannenrauch.

## Der Rivale (24. Dez. 2026)
- Wunsch des Nutzers: mehr Bindung an das Spiel; Tagesaufgaben, Serien und Währung überzeugten ihn nicht – gewählt hat er den Gegenspieler. Falk Protzmann, Gipfelgold AG,
  baut in jedem Gebiet gegenüber sein goldenes Resort, zieht Gäste ab, stichelt und fordert zum Duell. Nur in der Kampagne (Sandbox: keine `RIVAL_STORY`).
- `constants/rival.js` = Name, Begrüßung, Abgang je Level-Id (`RIVAL_STORY` – ein neues Level dort eintragen), Schluss in Hokkaidō fair oder hart (nach `ehre`), Sprüche (`TAUNT`).
- `engine/rivalGame.js` (`createRival`) = ALLE Regeln, ohne three.js und React: Zugkraft gegen dein Angebot → `share`, Zustrom `guestF()` (0,65…1,45), zwölf Züge plus Duell, jeder mit
  zwei bis drei Antworten und Folgen über Tage (`eff`). Frist 75 s; ruht bei Ereignis, Kamerafahrt, Lawine und beim Selbstfahren (`quiet`). Bei Ablauf gilt die letzte Antwort.
  Ein neuer Zug = ein Eintrag; danach `node tools/rivaltest.mjs` (Spielverlauf, Antworten, Grenzen des Zustroms).
- Szene (Block „DER RIVALE“): `env` verbindet die Regeln mit Geld, Ruf, Laune, Pisten, Pannen (`startBreakdown(L, 'rival')`); getaktet in `eventTick`. Spielstand: Feld `rival`. Die Bilanz über alle
  Gebiete (`rec`) liegt je Konto in `localStorage['mt.rival…']` UND in jedem Stand (der mit dem größeren `n` gilt) – kein neuer Worker nötig.
- Turm (`Rival3D.js`): steht im Umland (`rivalSpots`), wächst in vier Stufen mit seiner Zugkraft, Stufe 0 = dunkel, „zu verkaufen“. Ohne eigene Werbekampagne fliegt sein Banner.
- Duell (`Duel3D.js`, `duelStep` in `SkiRun.js`): auf der längsten Piste, Start sofort, wer zuerst unten ist. Gäste sind solange keine Hindernisse. Er fährt nach Strecke, Gefälle und Kurven, sein Können
  wächst je Gebiet (`skill()`); gemessen: sauberer Dauerschuss gewinnt mit 1,4…7 s, vorsichtig gefahren wird es knapp. Einsatz, Ruf und Zugkraft regelt `duelDone`.
- HUD (`RivalPanel.jsx`): `RivalCard` (beim Bauen nur eine kleine Pille), `RivalInfo` (Punkt in der Insel), `DuelHud`. Sein Zug steht NUR auf der Karte, nicht zusätzlich im Funk.
- Prüfen: `__mtCam.rival()`, `rivalTick(1)` in Schleife, `startDuel()`, `ski().__duel()`, `rivalTower()`.

## Das Skigebiet des Rivalen und die Orte im Tal (25. Dez. 2026)
- Fragen und Wunsch des Nutzers: „baut er auch wirklich selber ein Skigebiet?“, dann: er soll größer bauen, geografisch an unser Gebiet heranrücken, und die Orte dazwischen soll man sich
  gegenseitig abnehmen können. Das Angebot „drüben selbst fahren“ hat er abgelehnt.
- **Drei Standorte** (`RIVAL_SITE` in `constants/rival.js`: 26 Teile mit `hub` 0…2, 10 + 8 + 8). Turm im Umland, dann zwei weitere; jeder liegt näher am Hauptort als der letzte (zur Not nur näher als der Turm, so in Hokkaidō), der dritte möglichst im Landring. Block
  `rivalSetup` in `Scene3D.js`: `rivCtx.find(n)` sucht, `open(n)` baut; `rivalSpots` (`Rival3D.js`) liefert Kandidaten, `planResort`/`createRivalResort` (`RivalResort3D.js`) Trassen und Modelle. Seine Bahnen sind
  Kulisse (keine Routen, keine Gäste von dir), aber feste Hindernisse; seine Pisten sind beim Selbstfahren Pisten. Mehr als der Bau selbst nutzt er nicht.
- **Land:** braucht ein Standort ein freies Stück, fragt er vorher (Zug `land`: selbst kaufen, Einspruch, ziehen lassen). `landHis[i]` = seines: nicht kaufbar, auf den Karten rotbraun.
- **Orte** (`engine/valley.js` = Regeln, `Valley3D.js` = Aussehen, Namen `TOWNS` je Level-Id – ein neues Level dort eintragen): fünf je Gebiet, die Nebenorte des Startgebiets zählen mit. Neigung `v` −100…100, Anschluss
  ab 45, Absprung unter 22. Das Ziel folgt Angebot, Ruf, seiner Zugkraft und der Entfernung zu beiden; Angebot allein trägt höchstens bis 62, darüber hinaus helfen Skibus, Gästekarte, Dorffest. Er wirbt täglich um den
  leichtesten Ort. Wirkung: Gäste ×(1 ± 0,16), Kurtaxe. Fesselballon und Namensschild zeigen die Seite.
- **Spielstand:** nur `state.geo` (Lage der Standorte und Orte), `tal`, `hub`, `bau`. Alles andere entsteht daraus gleich, WEIL seine Planung nur eigene Stücke und das Umland benutzt – sie darf nie von Bauten des
  Spielers abhängen. Wer `planResort` ändert, verschiebt Trassen in alten Ständen.
- Unter `WEAK` ruht der Bau und jede zweite Bahn steht, nach der Aufgabe steht alles. Kosten: 0,3…1,2 ms je Bild, Aufbau beim ersten Auftritt rund 0,4 s, eine Baustufe rund 0,1 s.
- HUD: `RivalInfo` hat zwei Reiter (Protzmann, Orte), Schnittstelle `townAct(i, 'bus' | 'card' | 'fest' | 'look')`. Der Pistenplan zeigt seine Anlagen in Gold, aber nur, was auf der Karte liegt (der Turm meist nicht).
- Kamerafahrt `CINE.rival`: Einstellungen mit `eye`/`look` stellen die Kamera frei, auch jenseits der Kartenkante.
- Prüfen: `node tools/rivaltest.mjs` (Regeln); im Spiel `Object.assign(__mtCam.rival().state, { met: 1, bau: 10, prog: 0.5, pow: 50 })`, `rivalTick(0.01)`, `rivalCtx().find(1)`, `.open(1)` und `state.hub = 2`;
  `rivalSite(n).userData.info()`, `rivalTowns()`, `cineAt('rival', nr, 0…1)`.

## Fahrmodell der Gäste, Raupen ohne Hänger, Bautempo des Rivalen (25. Dez. 2026)
- Klage des Nutzers: „Pistenwalzen bleiben hängen … Gäste fahren in der Luft und nicht auf der Piste“. Gilt vor den älteren Absätzen zu Gästen auf der Piste (`amp`, `vPiste`, `sway`), zur
  Arbeitsweise der Raupen („überspringt den Wegpunkt“) und zu den Gelenkpunkten von `makeSkier`.
- **Gäste** (`GuestSki.js`, `createGuestSki`: `advance` = Tempo, `traffic` = Vordermann, `place` = Ort, Blick, Haltung). Gemessen vorher: 65 % der Abfahrer neben der Schneeoberfläche (bis 50 Einheiten im Berg), 60 %
  neben der Piste, 99 % schauten RÜCKWÄRTS. Ursache: Tempo als „Anteil der Piste je Sekunde“ und der Schrittbegrenzer, der sie in gerader Linie nachzog. Jetzt Tempo in Kacheln je Sekunde aus Gefälle und Können, Bogen aus
  der gefahrenen Strecke, eigene Spur, Höhe IMMER vom Boden unter der Figur; Übergänge auf eine andere Piste fahren über den Schnee (`ox`, `oz`). Nie wieder `lerp` in 3D auf ein fernes Ziel. Vorn an der Figur ist +z:
  nicht `Matrix4.lookAt(ort, ziel)` nehmen, das dreht sie um.
- In Anlagen gibt die Szene nur die Linie vor (`sway`, `runLift`, `yOverride`); Sprünge sind deutlich niedriger als früher (Halfpipe 1,1/2,2 statt 3/7). Der Lehrer fährt mit demselben Modell, die Schüler in seiner Spur.
- Figur (`makeSkier`): Kopf, Rucksack und Arme hängen am Rumpf, Stöcke in den Händen, je Bein zwei geteilte Formen. `userData.setStance('ski' | 'stand' | 'walk', stöcke)` stellt die Szene je Zustand, `setCrouch` senkt die Figur.
- **Raupen** (`driveCat`, `followPiste`): am Garagentor fand die Wegsuche nie einen Weg (die Halle ist selbst Sperrfläche), und beim Eindrehen warf `driveVehicle` den Weg wieder weg – eine stand 7 Minuten. Jetzt ist rund um
  Garage und Startstelle frei, gesucht wird in drei Stufen (`_lvl`: normal, steil, auch durch Wald), danach gibt sie den Auftrag ab (`_noCat`). Auf der eigenen Piste folgt sie nur der Bahn, ohne Probe.
- Der Rivale baut rund anderthalbmal so schnell (`build` in `rivalGame.js`: `0.38 + pow / 140` je Spieltag).
- Prüfen: Gäste auf Pisten setzen, `fastForward` mit `each`, `mesh.position.y − surfaceAt` und Blick gegen Bewegung messen; Raupen `__mtCam.cats()` (`_st`, `_lvl`), Garage braucht 12 s ECHTE Zeit.

## Orte im Umland, Straßennetz, Verkehr nach Angebot und Nachfrage (26. Dez. 2026)
- Wunsch des Nutzers: „Orte alle außerhalb des Skigebiets, richtiges Straßennetz, die Leute fahren je nach Angebot und Nachfrage in das eigene oder das andere Gebiet, Orte sollen sich mehr
  unterscheiden“. Gilt vor dem älteren Abschnitt zu den Orten im Tal (Lage im Landring, Nebenorte zählen mit, Ortsaussehen, geparkter Skibus). Nur Kampagne, die Sandbox ist unverändert.
- **Lage:** alle fünf Orte stehen jenseits der Karte (`half + 36` … `half + 138`). Im Gebiet bleibt nur der Hauptort an der Talstation. Nebenorte alter Stände bleiben, wenn der Spieler im Umkreis von 48 Kacheln gebaut hat
  (`nearOld`, im Stand `nv`); dafür bekommt `createScene3D` den Stand als `opts.save`.
- **`prepareValley`** (von `World3D.jsx` NACH `loadSave` gerufen) baut Turm, Orte und Netz hinter dem Ladebildschirm, 0,6…1 s. Vor `state.met` sind Turm, Ballons und Schilder unsichtbar, Orte und Straßen nicht. `geo.v` = 2 heißt neue
  Lage; ältere Stände bekommen neue Plätze, `geo.old` merkt ihre Standorte. Gespeichert werden nur die Orte, die Straßen entstehen neu (und dürfen je Gerät leicht abweichen).
- **`RoadNet3D.js`:** `planNet` (Wegsuche im 6er-Raster mit Steigung und Wasser, Talstraße zuerst, dann jeder Ort, höchstens zwei Querverbindungen), `createNet` (Fahrbahn mit höchstens rund 17 % Steigung, Damm, Kreisverkehr auf jedem Platz).
  Deine Einfahrt ist ein zweites Tunnelportal draußen (`gate`), das Bauland dazwischen bleibt frei. Was der Rivale belegt, steht in `mask` – auch seine Häuser (`userData.sites`), sonst läuft die Straße durchs Hotel.
- **Verkehr:** rund 65 Fahrzeuge, je Bauform ein Instanz-Netz, rund 0,1 ms je Bild. Jeder Wagen gehört zu einem Ort und fährt mit Wahrscheinlichkeit `go` zu dir, sonst zu ihm. Skibusse: blau zu dir, gold zu ihm. Ohne Bahn oder Gäste fährt
  niemand zu dir. Die Autos auf deinen Parkplätzen folgen `tal.flow()` (`activeVehicles`, 70…130 %).
- **Charaktere** (`TOWN_KINDS` in `constants/rival.js`, Bauten `BUILD` in `Valley3D.js`): Kurort (gepflegte Pisten), Bergwerksort (Einkehr), Altstadt (Auswahl), Bauerndorf (Preis), Studentenstadt (Action). `env.fit(wunsch)` in der Szene
  sagt 0…1, wie gut du das bietest; es geht mit bis zu ±33 Punkten in die Neigung ein. Neue Attraktionen dort einsortieren. Nachfrage (`dem` in `valley.js`) schwankt mit Wochenende und Dorffest, `balance()` rechnet mit Anteilen.
- HUD: Reiter „Orte“ mit Talkarte (`ValleyMap`, `getValley`), Ortsart, Wunsch und Anteil. Die Kamera darf in der Kampagne 150 Einheiten über die Karte hinaus.
- Prüfen: `__mtCam.roadNet().userData` (`chains`, `cars`, `sent`, `route`, `net`), `node tools/rivaltest.mjs`. Laden auf dem echten Weg: Stand nach `localStorage['mt.devStand']`, dann `?level=<id>&stand=1`.

## Das Tal zwischen den beiden Skigebieten (26. Dez. 2026)
- Wunsch des Nutzers: „Die Orte sollen in einem Tal zwischen den beiden Skigebieten sein, der Gegner baut auf der anderen Seite ein ähnlich großes Gebiet, eine Straße im Tal verbindet die Orte, von ihr gehen
  je nach Level 2 bis 5 Straßen ins Skigebiet, dort ein Kreisverkehr für Parkhaus und so weiter. Die Orte auf neutralem Gebiet, das man kaufen kann. Im ersten Level noch ohne Gegner.“ Gilt vor den beiden älteren
  Abschnitten zu Orten und Straßennetz (Lage rings im Umland, `planNet`, EIN Tunnelportal, Standort im Landring) und vor `land: 3`.
- **`engine/valleyLand.js`** (`shapeValley`, gerufen in `World3D.jsx` direkt nach `buildLevelWorld`, nicht in der Sandbox): formt nur den Streifen HINTER dem Startgebiet, `terrainGen.js`/`TERRAIN_GEN` bleiben unberührt.
  Koordinaten `a` = längs, `e` = Abstand hinter der Startgebietskante (`toXZ`, `toAE`). Reihenfolge: eigener Hangfuß, Talboden mit Orten und Talstraße (`e` um 62), Fluss (104, Norwegen ein Fjord), ab 112 der Berg gegenüber =
  das eigene Gebiet um 180° gedreht. Talseite West bei mittelgebirge, frankreich, alpen, japan, sonst Nord. Der Talboden bleibt über der Schneegrenze (mindestens 9 Höhenwerte), sonst liegen dort apere Flecken.
- **`engine/valleyRoads.js`**: `planEntries` (Einfahrten, Zahl `valleyEntries(idx)` = 2…5; weniger, wo Meer oder Steilkante im Weg sind – Norwegen 2) und `planValleyNet` (Talstraße, Stiche ohne Kreuzungen, möglichst wenig Bauhöhe).
  Jede Einfahrt endet im Gebiet in einem Kreisverkehr (`RING_R`, Schmuckinseln und Galerie aus `ValleyParts3D.js`), Parkplätze und Parkhäuser docken dort an. Der Zufahrtsweg muss aus gleich langen Stücken bestehen:
  `addRoadCurve` verteilt die Punkte je Stück, sonst hat das Straßenraster Lücken und es kommt kein Auto an. Über 3,4 Einheiten Dammhöhe wird in `RoadNet3D.js` ein Viadukt daraus.
- **Land:** acht Stücke rund ums Startgebiet (`LAND_R`), ab `LAND_V` je Ort ein Stück im Tal. Neutral, bis du oder er kauft: bringt Pacht je Tag (`townRent`) und bindet den Ort (`own` in `engine/valley.js`, ±28). Er kauft höchstens zwei (Zug
  `grund`). Kaufen geht im Land-Menü, im Pistenplan und auf der Ortskarte (`townAct(i, 'grund')`).
- **Spielstand:** `land: 4`, `vl: { towns, ein }` = Lage der Orte und Einfahrten; ältere Stände bekommen neue Plätze, Einfahrten weichen vorhandenen Bauten aus (`savePoints`), alte Käufe werden umgelegt (über 50 % Überdeckung). Was beim Umzug nicht mehr stehen kann, wird in `loadSave` voll erstattet.
- **Level 1** (`mittelgebirge`) hat keinen Rivalen (kein Eintrag in `RIVAL_STORY`), aber Tal, drei Orte und Straße; die erste Begegnung ist im Alpenvorland.
- Prüfen: `__mtCam.valley()` (`entries`, `towns`, `V`), `roadNet().userData` (`big` = höchster Damm), `roads().tiles`, Regeln `node tools/rivaltest.mjs`.

## Serpentinen, Tunnel, Brücken, Talsee und Kleinigkeiten im Tal (26. Dez. 2026)
- Wunsch des Nutzers: Straßennetz bleibt, aber „kleine Serpentinen, die Brücken, mal Tunnel … der Fluss soll nicht im Nichts enden, sondern in einem kleinen See“, Orte „liebevoller und abwechslungsreicher“.
- **Gelände** (`valleyLand.js`): zwischen den Orten stehen reihum Felsriegel (`spurs`, `kind: 'tunnel'`) und Passhügel (`'pass'`, Kehrenweg `passes[].pts`), an beiden Talenden verschwindet die Straße im Berg. Unten mündet der
  Fluss in den Talsee (`V.lake`), oben kommt er als Wildbach aus einem Bergsee (`V.tarn`); Norwegen hat den Fjord, Japan mündet ins Meer. Die Riegel stehen im Stand (`vl.sp`), Stände ohne das Feld bekommen sie neu.
  `world.outer.lakeId` trennt Seen von Bächen (`prepareWater`), sonst gräbt sich der Bach in den See.
- **Straßen** (`valleyRoads.js`, `RoadNet3D.js`): Stiche ab 5 Einheiten Höhenunterschied fahren Kehren (`kehren`), Punkte im Berg tragen `p.tun` (kein Band, Portal an der genauen Stelle). `net.mouth` = Zone vor dem Talende: dort ist das
  Ringnetz grob, die Straße hält sich an `net.base` und das Portal (`makePortal(k, tiefe)`) hat einen Vorbau. Brücken `makeBridge`: Stein, Stahlbogen, gedeckte Holzbrücke, Beton, reihum.
- **`ValleyDecor3D.js`**: Leitpfosten, Leitplanken, Alleen, Telegrafenmasten, Weiden mit Heustadel, Höfe, Marterl, Haltestellen, Ruine/Kapelle auf den Riegeln, Gasthof am Pass, Mühle, Stege, Boote, Schilf. Ein neues Ding = ein Eintrag in `MAKE`.
  Je 90 Einheiten Tal EIN Netz mit Eckfarben (`valleyMat`, Eigenlicht über `setValleyDay`). Ein Teil liegt auf kaufbarem Grund: `userData.clear` nimmt weg, wo gebaut wird (hängt in `clearForestAlongPath`).
- **Orte** (`Valley3D.js`): Wege von jedem Haus zum Platz, Kamine, Läden, Balkone, Gauben, Autos, Schneemänner, Holzstöße, Christbaum und Buden am Platz; die Mitte des Kreisels ist je Ortsart anders (Maibaum, Lore, Säule, Skulptur, Brunnen).
- Prüfen: `__mtCam.valDecor()` (`items`, `tris`), `roadNet().userData.portals`. Der Boden darf nirgends über der Straße liegen (gemessen: 0 in allen Leveln). `node tools/levelcheck.mjs --terrain` nach jeder Änderung am Tal.

## Fernformen für Wald, Fels und Gelände, Leute in den Orten (26. Dez. 2026)
- Anlass: „weiter geht's“; gemessen, was das neue Tal kostet. Netz, Orte und Deko sind klein (zusammen rund 0,8 Mio. Dreiecke), teuer waren Wald, Gelände und die Felsblöcke (Japan: 53.000 Zeichnungen je Bild, allein
  5 Mio. Dreiecke). Dreiecke je Bild vorher → nachher: Japan 29 → 12 Mio. (Übersicht), 19 → 8,5 (Hang); Schweiz 10,5 → 5,4; Tirol 12,7 → 5,9. Echte Bildrate am Handy NICHT gemessen.
- `TerrainMesh.js`: `chunkInstances(big, keys, farGeo, …)` teilt ein Instanz-Netz in Kacheln (Wald 8 × 8, Fels 4 × 4), `tileTerrain` das Gelände (6 × 6). Die großen Netze bleiben Datenträger auf Ebene 1: weiter über sie ändern
  (`setMatrixAt`, `terrain.geometry.attributes…`), die Kacheln lesen dieselben Felder. Kacheln tragen `userData.chunk` – wer alle Felsen durchgeht, überspringt sie, sonst zählt alles doppelt.
- Jedes Netz trägt die volle und eine einfache Form hintereinander, `drawRange` wählt kurz vor dem Zeichnen: im Bild nach Größe (`FAR_LOD.px`, unter Last bis doppelt so früh), im Schatten, sobald die Karte grob ist
  (`SHADOW_COARSE`; nah am Boden und beim Fahren volle Schatten). Einfache Baumkronen sind etwas breiter und dunkler als die volle Form, sonst wirkt der ferne Wald lichter. Vergleichen: `__mtCam.farLod.on = false`.
- Leute in den Orten (`TownFolk3D.js`, `makeFolk(wege, rnd)`): 25…60 je Ort gehen die geräumten Wege ab, zu zweit oder mit Kind, verschwinden an der Haustür und kommen wieder; nachts fast niemand. Ein Netz je Ort, alles rechnet
  der Shader (Wege als Textur), weit weg ausgeblendet. Altstadt und Studentenstadt nehmen freie Sichtlinien zwischen den Häusern. Neue Bauten in `BUILD` über `spot` setzen, dann bleiben die Wege frei.
- `dayGlow(material, k)` (`ValleyParts3D.js`): Eigenlicht in der eigenen Farbe, nur am Tag – ohne waren die Häuser auf der Schattenseite fast schwarz.

## Roden nach Grundriss, Gebietsübersicht zum Start (26. Dez. 2026)
- Klage des Nutzers: „manchmal sind noch Bäume dort, wo Gebäude gebaut wurden“. Ursache: kleine und mittlere Gebäude rodeten nur einen gut fünf Kacheln breiten Streifen, Bahnstationen nur ihre
  Mittellinie; gemessen steckten an 21 Gebäudearten und 11 Bahnen rund 1.000 Bäume. Jetzt `clearUnder(obj, { r, keep })` in `Scene3D.js`: `footprintOf` rastert das MODELL (Zellen von einer Einheit),
  `treesOn` findet jeden Baum, der hineinragt. Gerufen für Gebäude, Stationen und Stützen, Mittelstation, Tribünen- und Schanzenausbau, Ortschaften – auch beim Laden, alte Stände sind also mit bereinigt.
  Wer ein neues Bauwerk in die Szene stellt, ruft `clearUnder` (nach dem Setzen von Ort und Drehung). Prüfen: `__mtCam.treesIn()` muss leer sein.
- Wunsch: „am Anfang von jedem Level eine Übersicht, wo die Ortschaften sind und was man machen soll“. `components/AreaBrief.jsx`: Karte, Auftrag, erste Schritte, Ziele, Orte (Antippen = hinsehen). Öffnet sich in
  jedem neu begonnenen Gebiet nach der Ankunftsfahrt, auch wenn man sie überspringt; später über „•••“ → „Auftrag und Orte“. Gezeichnet wird mit `components/mapDraw.js` (gemeinsam mit dem Pistenplan).

## Talflug und Loipen-Ziel (26. Dez. 2026)
- Wunsch des Nutzers: „in den Intro-Videos einmal das ganze Tal fliegen und sagen, wo die Orte sind“; „in den ersten Levels Langlaufloipen bauen müssen“.
- `valleyShot(secs)` in `Scene3D.js` (Block vor `CINE`): Flug über dem Fluss die Talstraße entlang, Ende dort, wo die Straße zu dir abzweigt. Zweite Einstellung der Ankunft, auch in `tour`, einzeln als `CINE.valley`
  (Knopf „Tal abfliegen“ in der Gebietsübersicht). Einstellungen dürfen statt `from`/`to` eine Bahn haben: `path(u)` → `{ eye, look }`. Ohne Tal (Sandbox) entfällt sie.
- Ortsschilder (Name, Art, Wunsch) sind HTML (`CineMarks` in `World3D.jsx`), ihre Lage liefert `api.cineMarks()` je Bild. Der Blick ist so tief, dass die Orte ÜBER der Sprecherkarte stehen – steiler fehlt der Horizont.
- Texte der Ankunft hängen jetzt am Schlüssel `key` der Einstellung (`hello`, `valley`, `news`, `tasks` → `brief.lines`), nicht mehr an ihrer Nummer. Gilt vor den älteren Angaben zu `lines3`/`lines4`.
- Zieltyp `loipe_km` (`getStats().loipeKm`, 50 Kacheln = 1 km wie bei Pisten): Schwarzwald 2, Alpenvorland 3, Wallis 3 km. Die Runden am Biathlon-Schießstand (`rec.auto`) zählen NICHT. Die Loipe ist ab dem ersten Level frei.
  `levelcheck --terrain` sucht dafür Runden auf dem Startgrund.
- Prüfen: `__mtCam.cineAt('arrival', 1, 0…1)`, `__mtCam.loipeWhy(a, b)`; echter Ablauf im Software-Zeichner nur mit `noRender(true)` in Echtzeit.

## Ruhiger Talflug, einzelne Talberge, Orte im Stil des Gebiets, der Rivale im Film (26. Dez. 2026)
- Urteil des Nutzers: Überflug „wackelig, muss nicht so nah sein“, die Hügel mit Kehren im Tal „künstlich“, Orte „repetitiv, entsprechend des Levels anders“, im Ankunftsfilm „zu viel Text“, der Gegner
  gehört ab Level 2 hinein. Gilt vor den älteren Absätzen zu Passhügeln/Felsriegeln (`spurs` mit `kind`, `passes`, `vl.sp`), `valleyShot`, `arrivalBrief` und dem Aussehen der Orte.
- **Talflug:** Kamera und Blickpunkt gleiten je auf einer GERADEN, mindestens 58 Einheiten über dem Talboden. Nie wieder an `surfaceAt` je Bild hängen – jede Bodenwelle wackelt im Bild. `cineStep` glättet den Takt (`c.dt`).
- **Tal** (`valleyLand.js`): keine Hügel mehr zwischen den Orten. Nur `BERG` (schweiz, italien, rockies, anden) stellt EINEN richtigen Berg (36…44 Einheiten hoch) ins Tal, die Straße geht im Tunnel hindurch
  (`s.tl` = Tunnellänge je Seite); die Orte rücken dafür auseinander. Stand: `vl.berg`; ältere Stände haben eng stehende Orte und bekommen keinen Berg.
- **Orte** (`TownStyles3D.js`): `TOWN_STYLE` je Level-Id (Wände, Dachneigung und -farbe, Schneeanteil, Fachwerk, Bohlen, Walm), dazu `CHURCH`, `MARKS` (Wahrzeichen, je Ort ein anderes), `WERK` (Glashütte, Brauerei,
  Fischerei, Sägewerk, Marmorbruch, Sake …), `HOF`, `CENTRE`; `alt` = Bild der Altstadt (Mauer, Palisade, Western, Plaza, Burg, Hafenzeilen). `form` = Grundriss: rund, Straßendorf, Blöcke. Namen der Ortsart je Gebiet:
  `townLabel` in `constants/rival.js` (Wunsch und Regeln bleiben die fünf `TOWN_KINDS`). Ein neues Level in `TOWN_STYLE`, `TOWN_LABELS`, `RIVAL_STORY` (`intro`, `quip`) und `story.short` eintragen.
  Dachfarben sieht man nur, weil der Schnee den unteren Dachrand frei lässt; kräftige Rottöne nicht aufhellen (`hell`), sie werden grell.
- **Film:** `brief.lines[key]` ist eine LISTE kurzer Zeilen (höchstens rund 75 Zeichen), `CineSay` blendet sie nacheinander ein. Neuheiten und Ziele erscheinen einzeln als Kacheln bzw. Liste. Kein Fließtext mehr.
  Einstellung `rival` (`rivalShot`, nur mit `RIVAL_STORY`): Blick auf seinen Turm, zuletzt spricht er selbst. Der Turm steht jetzt von Anfang an da (nicht erst ab `met`). Übersicht (`AreaBrief`) nennt „Dein Gegner“,
  `story.plot` nennt ihn ab Kapitel 2.
- Bäume im Hauptort und an der Haltestelle: der Ort wird nach dem ersten Roden noch zur Zufahrt gedreht (`v.rotation.y`), deshalb danach ein zweites `clearUnder(v)`.

## Fackelabfahrt, die nie kam (26. Dez. 2026)
- Klage des Nutzers: „diese Fackelabfahrt noch nie gesehen“. In `updateShow` stand der Start hinter `else if (dayNow < 0.3 …)` und war dadurch unerreichbar – weder Fackelabfahrt noch Feuerwerk liefen je von selbst; geprüft
  worden war nur über `__mtCam.torches()`. Wer etwas einbaut, das von selbst kommt, prüft es über den ECHTEN Auslöser, nicht nur über den Prüfhaken.
- Jetzt: erste passende Nacht je Sitzung, dann jede zweite; passt es gerade nicht (Ereignis, Sturm, unter 15 Gäste), wird in der ersten Nachthälfte jede Sekunde neu gefragt. Der Rivale schweigt solange.
- Aus der Übersicht ist die Lichterkette nur ein paar Punkte groß. Funksprüche dürfen deshalb `cine: '<Szene>'` (Antippen spielt die Kamerafahrt) und `secs` (Anzeigedauer) tragen. `CINE.torch` fährt vor der Schlange her
  (`nightShow.watch()`, unten Schwenk zum Feuerwerk), `CINE.party` zeigt das Feuerwerk über dem Ort. Beide ohne Musikwechsel.
- Prüfen: Uhr auf 0,30 des Zyklus stellen (`clock.getElapsedTime` überschreiben), `sim().active` ≥ 15, Bahn und Piste (ab 35 Kacheln, 5 Einheiten Gefälle) bauen, warten.

## Schilder der Orte nur aus der Nähe, Betrieb beim Rivalen (26. Dez. 2026)
- Wunsch des Nutzers: der Stand zwischen dir und Protzmann über den Orten soll von weitem nicht eingeblendet sein. Schilder jetzt nur bis `NEAR` (165 Einheiten) in `Valley3D.js`, aus der Ferne zeigt der Ballon die Seite.
- „Beim Gegenspieler sehe ich nie jemanden fahren“: sie fuhren, aber höchstens 16 je Piste, der Vorrat (150) war mit dem ersten Sessellift verbraucht, und sie waren dunkle Punkte von ein bis zwei Bildpunkten. Jetzt 44 je Piste
  (`PER`), Vorrat 460, Eigenlicht am Tag, Sessel ohne Haube (`bubble: false`), und aus der Ferne wird jede Figur bis zum 3,2-Fachen vergrößert (`F_PX` = Mindesthöhe in Bildpunkten; `update(t, camera)`). Kosten rund 0,3 ms je Bild.

## Was von selbst kommen soll, kommt auch: Langzeitlauf, Funk der Reihe nach (26. Dez. 2026)
- Anlass: die Fackelabfahrt, die nie kam. `tools/soak.cjs <level> <klein|gross> <spielsekunden>` (Dev-Server nötig, 600 s ≈ 2 Min.) baut ein Gebiet und schreibt mit, was ohne Zutun passiert.
  Nach jeder Änderung an Ereignissen, Funk, Rivale, Luftverkehr, Raupen oder Rettung laufen lassen; `n: 0` in der Zusammenfassung heißt „kam nie“.
- Gefunden und behoben: `weather.fall` gab es nie (richtig: `weather.snowfall`; ab `STORM` 0,8 fliegt nichts und es gibt keine Fackelabfahrt); das Banner des Rivalen flog nur während EINES Zuges
  (jetzt `PLANE` in `rivalGame.js`, seltener als die eigene Werbung, nur tagsüber); der Massensturz zählte jeden Verletzten im Gebiet mit (jetzt nur `crashed`, und nur mit Bergrettung); Zufallspannen
  während einer Lawine verdarben deren Erfolg.
- Ereignisse kommen reihum (`evSeen`: am längsten nicht dran zuerst), nicht mehr gewürfelt.
- Verband: ohne passende Anlage wird ein Termin höchstens zweimal vergeben (`COMP_PATIENCE`, `sim.compMiss`), dann wartet er, bis eine steht, und nimmt deren Disziplin. Artikel und Beugung der Klassen: `compForms`.
- **Funk** (`engine/radioQueue.js`): Sprüche ersetzen sich nicht mehr sofort (ein Drittel stand unter fünf Sekunden da), jeder bleibt lesbar lang, der nächste rückt nach; Warnungen aus Ereignissen und Sprüche mit
  `cine` dürfen nach 3 s ablösen, nach 50 s ist ein wartender Spruch überholt. In der Oberfläche nur über `radioQ.push`, nie direkt `setRadioMsg`. Tipps wiederholen sich frühestens nach sieben Minuten.
  Prüfen: `__mtApi.__say([...])`.
- Ruckler etwa einmal je Minute (170 ms): jeder Bauabschnitt des Rivalen durchsuchte alle Bäume. `cut(hit, box)` und `cutTrees(hit, box)` suchen nur noch im Rechteck – bei neuen Rodungen die `box` immer mitgeben.
  Seine nächste Baustelle entsteht einen Takt nach dem fertigen Teil. Gefunden über „LANGE BILDER“ in `tools/soak.cjs`; Rest: eine neue Bahn aufzubauen kostet einmalig rund 80 ms.

## Jedes Tal anders, der umkämpfte Gipfel (26. Dez. 2026)
- Wunsch des Nutzers: Täler „zu ähnlich und repetitiv … mal schmaler und tiefer, mal weiter, mal nicht so lang … auch mal ne Sackgasse mit einem hohen Berg, den potentiell beide kaufen können … und sich wieder abkaufen“.
  Gilt vor den älteren Angaben zu festen Abständen im Tal (Straße 62, Fluss 104, Berg ab 112), zur Zahl der Orte (jetzt 3…5) und zu `land9`/`vl`.
- **Gestalt** je Level-Id in der Tabelle `TAL` (`engine/valleyLand.js`): Breite `far`, Fluss `river`/`amp`/`len`, Straße `road`, Windungen `bend`, Kürzung je Talende `ends`, Engstellen `narrow`/`klus`, steile Wände `wall`, Orte am
  anderen Ufer `over`, See `lake`, Streitberg `peak`, Inselberg `berg`. Ein neues Level dort eintragen. Wer etwas ins Tal stellt, fragt `V.roadE(a)`, `V.riverE(a)`, `V.farE(a)`, `V.open(a, abstand)`, `V.END`, `V.lakes` – keine festen
  Zahlen und nicht `V.half`. Bei einer Sackgasse gibt es nur EIN Tor im Straßennetz.
- **Alte Stände:** `vl.f` = 2 heißt neue Gestalt. Stände ohne das Feld, in denen der Spieler im Tal gebaut oder Grund gekauft hat, behalten ihr altes Tal (`KLASSISCH`, `V.old`, ohne Streitberg); alle anderen bekommen das neue. `state.geo.f` ebenso.
- **Streitberg** (`V.peak`, in frankreich, italien, kanada, anden): höher als dein Gipfel und seiner, eigenes Grundstück `LAND_P` (letzte Nummer). Preis 80 % des Startgelds, je Besitzerwechsel ein Viertel mehr (`state.pkN`). Besitzer
  `state.pk` (1 du, −1 er): Zustrom ±7 %, Ruf beim Kauf. Sein Besitz sperrt den Kauf hier NICHT. Züge `gipfel` und `gipfelAb` in `rivalGame.js`; verkaufen geht nur, solange nichts von dir oben steht (`peakFree`).
  Spielstand-Aktionen `ld` (Kauf) und `ls` (Verkauf). Kaufen: Land-Menü, Pistenplan, Punkt „Rivale“ (`townAct(-1, 'gipfel')`). Aussehen `Peak3D.js`, Einstellung `peakShot` im Ankunftsfilm.
- Meeresfläche hinter dem erzeugten Gebiet hat ein eigenes Material OHNE Tiefenversatz (`Water3D.js`) – mit Versatz lag sie von weit oben über flachem Land. In der Ferne (`world.far.forestAt`) endet der Wald ausgefranst, nie an fester Kante.
- Prüfen: `RELIEF_TAL=1 node tools/relief.mjs <ordner> <level>` (Landschaft mit Tal), `__mtCam.peakTo(1 | -1)`, `.landPeak()`, `.peakFree()`, `.peakMark()`, `cineAt('arrival', 2, 0…1)`, `node tools/rivaltest.mjs`.
