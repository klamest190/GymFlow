# GymFlow: Stand & nächste Schritte

Stand: 05.12.2026. **Neu: GymFlow ist eine öffentliche Freemium-App** (Entscheidung vom 05.12.): Selbst-Registrierung mit E-Mail/Passwort, weiche E-Mail-Bestätigung, Free/Premium mit RevenueCat-Paywall, Premium-Schalter für den Admin, „Konto löschen“ in der App, Datenschutzerklärung und Nutzungsbedingungen, Schrift lokal statt Google Fonts, native iOS-/Android-Hülle (Capacitor). Offen dafür: siehe „Offen: Freemium live schalten“. Ebenfalls 05.12.: Clipping-Fehler der Figur sind behoben, und jede Übung hat Technik-Hinweise pro Bewegungsphase. Seit dem 04.12.: 10 Übungen für die Hantelbank (Katalog jetzt 36 Übungen), ein Filter nach Ausrüstung und zwei Hantelbank-Vorlagen. Seit dem 27.11.: Die App ist zweisprachig (Deutsch/Englisch) und hat zwei weitere Vorlagen, „Profi: Ganzkörper“ und „Ohne Hanteln“. Seit dem 22.11.: ein Gastmodus zum Ausprobieren ohne Konto (8 Übungen, Rest mit Schloss). Der Katalog hat jetzt 26 Übungen: am 22.11. kamen 8 schwerere dazu (4 mit zwei Kurzhanteln, 4 ohne Hanteln), und die Übersicht zeigt die Schwierigkeit als Skala. Am 20.11. kam Teilprojekt 3 (Katalog für Kurzhanteln) mit 7 Übungen und der Vorlage „Pull“. Die Animationen sind realistischer (Unterarm dreht beim Bizeps-Curl, Gelenke bewegen sich gestaffelt). GymFlow läuft auf **Vercel** unter https://gym-flow-alpha-six.vercel.app (automatischer Deploy bei jedem Push auf `main`) und auf dem Handy. Die Firestore-Rules sind aktuell: Ein Deploy am 20.11. meldete „already up to date“.

## Ziel und Roadmap (festgelegt am 30.10.)

**Ziel:** GymFlow wird zur App, die Karsten selbst beim Training nutzt, **zu Hause, nur mit Kurzhanteln**. 9/10 heißt: im Training selbstverständlich zur App greifen statt zu Notizen, ein Satz ist in Sekunden mit einer Hand eingetragen. Admin und Nutzerverwaltung bleiben, wie sie sind.

Einschätzung am 30.10.: als Code etwa 7,5/10, als Produkt etwa 5/10, weil die App noch nie im echten Training benutzt wurde.

| # | Teilprojekt | Status |
|---|---|---|
| 1 | **Auf das Handy bringen:** Rules, Console, PWA installieren, Live-Test | 🔄 Hosting läuft (Vercel), App läuft auf dem Handy, Rules aktuell (geprüft 20.11.); Live-Test der Nutzerverwaltung offen |
| 2 | **Kernablauf im Training:** Werte vom letzten Mal je Übung, Satz-Timer, Satz mit einem Tipp übernehmen. Steigerungsziele bewusst weggelassen (entschieden am 31.10.) | ✅ umgesetzt am 31.10., Test auf dem iPhone offen |
| 3 | **Katalog für Kurzhanteln ergänzen:** einarmiges Rudern, vorgebeugtes Rudern, Reverse Flys, rumänisches Kreuzheben, Trizeps-Überkopfdrücken, Hammer-Curls, optional Wadenheben (je eine 3D-Pose) | ✅ umgesetzt am 20.11., alle 7 inklusive Wadenheben |
| 4 | **Nachschärfen nach zwei Wochen echter Nutzung** | offen |

## Weitermachen

```bash
cd C:\Users\klame\Documents\Antigravity\gymflow
npm install        # nur nötig auf einem neuen Rechner / nach frischem Clone
npm run dev
```

- `.env.local` mit der Firebase-Config muss vorhanden sein (nicht im Git, Vorlage: `.env.example`). Ohne sie startet die App im Demo-Modus.
- Für Claude reicht als Einstieg: **„Lies NEXT_STEPS.md und mach mit den offenen Punkten weiter.“**

## Erledigt

| Briefing / Roadmap | Status |
|---|---|
| Firestore-Schema, TypeScript-Interfaces | ✅ `src/types/models.ts`, Schema in `README.md` |
| Standard-Übungen mit Ausführungserklärungen | ✅ 11 Übungen in `src/data/exercises.ts` |
| 1. Übungs-Katalog | ✅ Tab „Übungen“ |
| 2. Custom Exercises | ❌ **Bewusst verworfen.** Nur der feste Katalog, damit die Muskelgruppen exakt bleiben |
| 3. Daily Workout Tracker | ✅ Tab „Heute“ |
| 4. Analytics & Dashboard | ✅ Tab „Statistik“: Wochen-KPIs mit Zielring, Säulen pro Woche, Muskelgruppen, Aktivitäts-Heatmap, Fortschritt pro Übung, Bestleistungen |
| Profil-Tab | ✅ Konto (Name, E-Mail, Rolle), Passwort ändern, Abmelden, Wochenziel 1–7, Hell/Dunkel/System, „App installieren“ |
| Firestore-Rules deployt | ✅ 19.10. (inkl. Validierung des Profils) |
| Live-Test mit Firebase | ✅ 19.10. mit dem damaligen Gast-Login; für das neue E-Mail-Login steht er noch aus (siehe unten) |
| Bundle verkleinern | ✅ Tabs lazy geladen (Recharts nur in der Statistik), Firebase/React/Motion als eigene, lange cachebare Chunks |
| PWA | ✅ Manifest, App-Icons, Service Worker (Offline-App-Hülle) |
| GitHub | ✅ https://github.com/klamest190/GymFlow |
| **Briefing v2:** E-Mail/Passwort-Login ohne Registrierung | ✅ Login-Screen mit „Passwort vergessen“, deutsche Fehlermeldungen |
| **Briefing v2:** Rollen admin/user | ✅ im Dokument `users/{uid}`, durchgesetzt von den Security Rules (48 Tests, `npm run test:rules`), deployt am 19.10. |
| **Briefing v2:** Admin-Panel | ✅ Tab „Admin“: Nutzer anlegen (mit Startpasswort und Reset-Mail), Name/Rolle ändern, sperren, löschen |
| **Briefing v2:** Custom Exercises | ❌ weiterhin bewusst nicht: fester Katalog (bestätigt am 19.10.) |
| **Premium-Feinschliff** (23.10.) | ✅ Übungen: Skeletons, Hover-Lift mit Schatten, neongrüne Filter-Pills, leerer Zustand mit „Filter zurücksetzen“. Statistik: Trend-Badges für Wdh./Sätze/Volumen, Glas-Tooltip mit Vorwochenvergleich, Heatmap-Tooltips, Linie zeichnet sich ein, Übungs-Dropdown. Daten-Hooks `useExercises` und `useWorkoutStats` |
| **Level & Erfolge** (23.10.) | ✅ XP-Kurve `floor(100 · n^1,1)` (statt der vorgegebenen `500 · n^1,5`, siehe README), Level-Spalte und Level-Details in der Nutzerverwaltung, 7 Ränge Eisen bis Grandmaster, 8 Erfolge, Reward-Toasts bei Level-Up/neuem Rang/Erfolg, Dashboard im Profil. XP werden aus der Historie abgeleitet und in `users/{uid}` gespiegelt. Rules erweitert, 63 Tests grün, deployt am 23.10. |
| **Benutzername-Login** (23.10.) | ✅ Login mit Benutzername oder E-Mail (auch „Passwort vergessen“). Admin vergibt den Benutzernamen beim Anlegen (Vorschlag aus dem Namen) und kann ihn in der Nutzerverwaltung setzen/ändern. Lookup über `usernames/{name}`, Rules erweitert, 84 Tests grün |
| **Ruhigere Oberfläche** (23.10.) | ✅ Sidebar springt beim Tab-Wechsel nicht mehr (`scrollbar-gutter`), Tabs werden im Hintergrund vorgeladen, Skeletons nur bei spürbarer Ladezeit (`Loadable`) |
| **Übungs-Animationen** (23.10.) | ✅ Animierte Vektor-Figur für alle 11 Übungen: Zielmuskel neongrün, Tempo mit langsamer exzentrischer Phase, Hell/Dunkel. Katalog: Standbild, Bewegung beim Hovern. Detailansicht: Schleife mit Legende und Pause |
| **3D-Animationen** (24.10.) | ✅ Figuren in echtem 3D: perspektivische Kamera, Schattierung, Tiefen-Abblendung, Bodenschatten. Pro Übung ein schräger Standard-Blickwinkel; in der Detailansicht frei drehbar (Ziehen/Pfeiltasten) mit den Ansichten Schräg, Vorne und Seite |
| **Kurzhanteln & Zeichenreihenfolge** (24.10.) | ✅ Alle 11 Übungen mit zwei kleinen Kurzhanteln, in Animation und Katalog (Ausrüstung, Texte; Lunges, Crunches und Russian Twists jetzt mit Gewicht). Kein Flackern mehr zwischen Hand und Hantel; Gelenke und Bauch/Brust wechseln die Reihenfolge ohne sichtbaren Sprung; Regressionstest gegen Flackern |
| **Gewicht je Hantel & XP** (24.10.) | ✅ Eingabe „kg je Hantel“ (±1 kg); Volumen zählt beide Hanteln (alte Einträge bleiben Gesamtgewicht); Gewichts-Bonus +1 XP je 20 kg Volumen, max. 15 je Satz, eigene Kachel im Profil und in der Einführung; CSV mit Spalte „Gewicht gilt“ |
| **Hantelgewicht im Profil** (25.10.) | ✅ Karte „Meine Kurzhanteln“ (Standard 5 kg): neue Übungen starten mit diesem Gewicht je Hantel, pro Satz weiter änderbar. Rules erlauben `dumbbellKg` (0,5–50) dem Nutzer selbst; **Rules-Deploy nötig** |
| **Einführung** (24.10.) | ✅ Tour in 5 Schritten beim ersten Start, mit Wochenziel-Auswahl. Abschluss in `users/{uid}.onboardingCompletedAt` (Serverzeit, nur einmal setzbar), erneut ansehen im Profil |
| **Tests & CI** (24.10.) | ✅ 90 Unit-Tests mit Vitest (`npm test`), 93 Rules-Tests; GitHub Action für Lint, Tests, Build und Rules. Ein Test fand einen Fehler in der Heatmap: Die dunkelste Stufe war bei wenigen Trainingstagen unerreichbar (behoben) |
| **Ladezeit** (24.10.) | ✅ Start 363 → 344 KB gzip: Framer Motion per `LazyMotion`, Firebase Auth ohne Popup-Code |
| **Motivation & Komfort** (24.10.) | ✅ Reward-Toast bei neuer Bestleistung; Vorlagen (4 mitgeliefert + eigene aus einem Tag speichern); Wochenrückblick Mo–Mi auf „Heute“; Körpergewicht mit 90-Tage-Verlauf im Profil; CSV-Export für Training und Körpergewicht. Jetzt 121 Unit-Tests und 109 Rules-Tests |
| **Design „Eisen“** (25.10.) | ✅ Neue visuelle Identität statt Neon-Lime mit Glas (Regeln siehe „Design-Regeln“ unten). „Heute“ als Satz-Protokoll mit großen Zahlen und einem aufgeklappten Satz; Statistik mit Wochenziel als Scheiben-Balken; Profil in die Abschnitte Training und App gegliedert; Login mit 3D-Figur; neue App-Icons. Behoben: Übungskarten zuckten und glitten beim Hovern seitlich (volle Layout-Animation plus Hover-Lift). Kontraste aller Farbpaare geprüft, Tastatur-Fokus überall sichtbar |
| **Kleinerer Start & XP am Folgetag** (25.10.) | ✅ Neue Übungen starten mit 1 Satz × 10 Wdh. (Katalogwerte heißen jetzt „Empfohlen“). XP, Level und Erfolge zählen nur abgeschlossene Tage; der laufende Tag zeigt „+X XP für heute“ im Tracker und im Profil und wird am nächsten Tag gutgeschrieben (mit Toast). Versehentlich angelegte und wieder gelöschte Übungen bringen so nichts mehr |
| **Kernablauf im Training** (31.10.) | ✅ Neue Übungen haben 0 Sätze. „Satz hinzufügen“ öffnet den nächsten Satz mit Satz n vom letzten Mal in den Steppern, „Satz abhaken“ speichert ihn (vorher nur Entwurf). Zuerst als grauer Vorschau-Satz mit ✓ gebaut, auf Wunsch am 31.10. durch den expliziten Button ersetzt (zwei Tipps pro Satz, dafür eindeutig). „Letztes Mal: 12, 10, 8 Wdh. mit 8 kg“ unter dem Namen. Satz-Timer nach jedem Satz von heute: Leiste auf allen Tabs, ±15 s, Überzeit, Ton, Bildschirm bleibt an; Pausenzeit im Profil (pro Gerät). Vorlagen setzen nur noch Übungen, ihre Werte füllen die Vorschau ohne Historie. Statistik, Heatmap und Wochenstreifen zählen nur Tage mit Sätzen. Keine Rules-Änderung nötig. Offene Entwürfe überstehen Tab-Wechsel und Neuladen. Gespeicherte Sätze schließen wie neue mit „Satz abhaken“ oder über ihre Kopfzeile (kein grauer „Fertig“-Button mehr). Neu hinzugefügte Übungen (Tracker, Katalog, erste Übung einer Vorlage) kommen mit aufgeklapptem Satz 1 und lassen sich auch zugeklappt löschen, mit Rückfrage in der Zeile. 189 Unit-Tests |
| **Trainingswelle** (16.11.) | ✅ Der offene Satz zeigt eine Welle wie am Milon-Gerät. „Welle starten“ zählt 5 Sekunden herunter und führt dann durch jede Wiederholung: Ein Punkt fährt die Kurve ab, dazu Zähler, „Heben“/„Senken“ mit Atemhinweis (beim Heben ausatmen, beim Senken einatmen), Töne an den Wendepunkten, Bildschirm bleibt an. Nach der letzten Wiederholung wird der Satz abgehakt und die Pause startet; „Vorzeitig beenden“ trägt die geschafften Wiederholungen in den Satz ein. Tempo im Profil (pro Gerät, Standard 2 s heben, 3 s senken, höchstens 6 s je Phase, weil sehr langsame Wiederholungen ab etwa 10 s weniger Muskelaufbau bringen). Russian Twists haben keine Welle (`noWave`, kein Heben und Senken). Übungen, die oben beginnen (Brustdrücken, Butterflies, Squats, Lunges), haben `lowersFirst` im Katalog und starten mit Senken. „Satz abhaken“ ohne Welle bleibt. Jede Übung hat einen Atemhinweis (`breathing`): Abschnitt „Atmung“ im Übungs-Detail und im Info-Feld der Übung in „Heute“. 200 Unit-Tests |
| **Realistischere Animationen** (20.11.) | ✅ Der Unterarm kann sich drehen (`forearmRoll`): Bizeps-Curls beginnen im Neutralgriff und drehen beim Hochführen in den Untergriff, die Hantel dreht sichtbar mit (Anleitung angepasst). Körperteile können gestaffelt laufen (`phases`): bei Crunches zuerst das Kinn, dann der Rücken; bei Squats beginnt die Hüfte |
| **Katalog für Kurzhanteln** (20.11.) | ✅ Teilprojekt 3: einarmiges Rudern (Schrittstellung, freie Hand auf dem Oberschenkel), vorgebeugtes Rudern, Reverse Flys, rumänisches Kreuzheben (Hanteln gleiten an den Beinen entlang), Trizeps-Überkopfdrücken, Hammer-Curls, Wadenheben (Fersen heben, Fußballen bleiben stehen). Die Figur hat jetzt eine Rückenseite am Rumpf, die bei Rückenübungen leuchtet, und Waden. Neue Vorlage „Pull: Rücken, Bizeps“; Push, Beine & Core, Arme & Schultern und Ganzkörper (Rudern statt Curls) ergänzt. 247 Unit-Tests |
| **Schwierigkeit & schwerere Übungen** (22.11.) | ✅ Übungskarten zeigen die Schwierigkeit als Skala aus drei Balken (Einsteiger, Fortgeschritten, Profi), graphitfarben wie alles Beschreibende. Neu mit zwei Kurzhanteln: bulgarische Kniebeugen (hinterer Fuß auf der Bank), Thrusters, Renegade Rows, Arnold Press (Handgelenke drehen beim Drücken). Neu ohne Hanteln: Liegestütze, Diamond-Liegestütze, Pike-Liegestütze, V-Ups. Das Rig kann jetzt auch Füße per Inverse Kinematics festhalten (`stance`), und die Ellbogenrichtung darf sich während einer Wiederholung ändern. Bei Übungen ohne Gewicht zeigt das Detail „Bester Satz“ statt „Best je Hantel“. Noch in keiner Vorlage. Die Übungen stehen nicht mehr alphabetisch, sondern in fester Reihenfolge `CATALOG_ORDER`: einfach und wirksam zuerst (Bizeps-Curls, einarmiges Rudern, Lunges, Seitheben), dann die Grundübungen, dann Isolation, Profi-Übungen am Ende; das gilt auch für Übungsauswahl und Vorschläge in „Heute“. 293 Unit-Tests |
| **Design-Feinschliff** (22.11.) | ✅ Katalog als Galerie nach Körperregion (Ziehen, Beine, Drücken, Rumpf; Reihenfolge folgt der ersten Übung, also Bizeps-Curls oben), die Figur nimmt die obere Hälfte jeder Karte ein, „Zuletzt …“ als Marke auf dem Bild. Ein leerer Tag schlägt die Region vor, die am längsten wartet („Heute dran: Ziehen“), mit drei Übungen zum Eintragen in einem Tipp; die Tagesübersicht erscheint erst ab dem ersten Satz statt Nullen zu zeigen. Anleitungen als nummerierte Schritte (Satz für Satz). Eigene Icons in der Tab-Leiste (Scheibe, Hantel, Scheibenstapel). Login „Anmelden“ statt „Willkommen zurück“. „Schnell hinzufügen“ mit Figuren. 311 Unit-Tests |
| **3D-Figur im Training** (22.11.) | ✅ Die Figur erscheint jetzt auch in der Übungsauswahl (Vorschaubild je Übung, aufgeklappt groß und laufend), im Info-Feld der Übung in „Heute“ und in der Trainingswelle: In der Vorschau macht sie eine Wiederholung im eingestellten Tempo vor, während der Welle läuft sie synchron zum Punkt, wie ein Vorturner. Wird im Tracker nachgeladen. 303 Unit-Tests |
| **Gastmodus** (22.11.) | ✅ Wie in der CVApp: „Als Gast ausprobieren“ auf dem Login, ohne Konto und nur auf diesem Gerät gespeichert. Frei sind die ersten 8 Übungen der Katalogreihenfolge, Tracker, Level und Einstellungen. Die übrigen 18 Übungen (Katalog und Übungsauswahl), Statistik (Tab mit Schloss und Vorschau), Vorlagen und CSV-Export zeigen ein Schloss und erklären, was ein Zugang freischaltet. Gastmodus beenden behält die Daten, löschen geht im Profil. Keine Rules-Änderung nötig. 300 Unit-Tests |
| **Zweisprachig** (26./27.11.) | ✅ Deutsch und Englisch, umschaltbar im Profil, ohne Einstellung nach Browsersprache. Alle Texte in `src/i18n/messages`, englische Übungstexte in `src/data/exercises.en.ts`; auch Seitenbeschreibung und Installations-Manifest folgen der Sprache. Neue Texte immer in beiden Sprachen anlegen. 323 Unit-Tests |
| **Vorlagen für alle Übungen** (27.11.) | ✅ „Profi: Ganzkörper“ (Thrusters, bulgarische Kniebeugen, Renegade Rows, Arnold Press, V-Ups) und „Ohne Hanteln: Drücken & Core“ (Liegestütze, Pike- und Diamond-Liegestütze, V-Ups). Ein Test sorgt dafür, dass jede Katalogübung in mindestens einer Vorlage steht |
| **Satz-Modus** (01.12.) | ✅ „Welle starten“ öffnet einen Vollbild-Screen ohne Tab-Leiste: große Figur, Wiederholungszähler, „Heben“/„Senken“ mit Atemhinweis, Welle über die volle Breite. Nach der letzten Wiederholung wird derselbe Screen zur Pause: der abgehakte Satz schlägt einmal gestanzt ein, die Pause läuft als Scheibe mit gelbem Rand, −15/+15 sitzen wie Verschlüsse links und rechts. Darunter der nächste Satz mit Steppern und „Satz n starten“ (startet die nächste Welle und beendet die Pause); „Zurück zum Tag“ oder Escape lässt die Pause in der Leiste weiterlaufen. Auf kurzen Screens (≤ 720 px) wird die Welle flacher, damit die Buttons ohne Scrollen sichtbar bleiben. Ein Satz ohne Welle läuft wie bisher in der Karte. Neuer E2E-Test |
| **Ruhigerer offener Satz** (01.12.) | ✅ Stepper mit Kontur statt schwarzer Füllung, damit „Satz abhaken“ die einzige dunkle Fläche bleibt. Das Rändelmuster nur noch als Griffband oben am offenen Satz. Statt Wellenvorschau und zweitem Button eine Zeile „Welle starten“ mit Figur und Tempo, die den Satz-Modus öffnet. Abgehakte Sätze ohne eigenen Mülleimer: löschen nach Antippen des Satzes. Kopf von „Heute“ ohne Farbschema-Taste (bleibt im Profil) und ohne Datumszeile; die Woche zeigt den Monat des gewählten Tages (vorher stand über der Woche vom 30.11. bis 6.12. am 1.12. „November“) |
| **Profil neu geordnet** (01.12.) | ✅ Name und Benutzername direkt auf dem Grund statt in einer Karte; „Passwort ändern“ und „Abmelden“ (Gast: beenden, löschen) als Zeilen im neuen Abschnitt „Konto“ ganz unten. Level-Karte: Rang als Text, Rang-Scheibe und Rangleiter in massiven Metallfarben statt Verläufen (`fill` in `data/ranks.ts`, gilt auch für die Level-Marke im Admin), XP-Quellen als ruhige Zahlen statt vier Kacheln. Erfolge als Reihe gestanzter Medaillen mit Fortschrittsring; ein Tipp zeigt Beschreibung und Fortschritt, vorgewählt ist der Erfolg, der am nächsten dran ist |
| **Nachttraining** (01.12.) | ✅ Dunkel ist jetzt der Standard (ohne gespeicherte Wahl), Hell und System bleiben im Profil wählbar. Nachtblau-Graphit (`#0c1120`) mit einem ruhigen Sternenfeld aus zwei SVG-Kacheln (`src/assets/stars-*.svg`, Utility `starry` auf `body` und im Satz-Modus), Funkelsterne nur im Seitenrand. Karten bleiben massiv, Gelb der einzige Akzent. Kontraste geprüft (Text 14:1, gedämpft 6,4:1, Regionsfarben ≥ 3,7:1). Theme-Color, Manifeste und Diagrammfarben angepasst |
| **Hantelbank** (04.12.) | ✅ 10 neue Übungen mit Kurzhanteln auf der verstellbaren Bank, je mit 3D-Figur, Anleitung, Technik-Hinweisen und Atmung (DE/EN): Schrägbankdrücken und Schrägbank-Butterflies (30°), Schulterdrücken sitzend (80°), brustgestütztes Rudern (35°, Bauchlage), Schrägbank-Curls (55°), Überzüge mit einer Hantel, liegendes Trizepsstrecken, Konzentrationscurls, Hip Thrust (Bank quer, Hantel auf der Hüfte) und Step-ups. Die Figur kennt jetzt eine verstellbare Bank (Lehne mit Stütze, drehbar und verschiebbar, `animation/bench.ts`) und eine einzelne Hantel (in einer Hand oder in beiden). Übungen auf der Bank tragen den Lehnenwinkel im Katalog (`bench`), Karten zeigen „Schrägbank 30°“ oder „Flachbank“. Neuer Filter „Alle Geräte · Hantelbank · Nur Kurzhanteln · Ohne Hanteln“ im Katalog. Vorlagen „Hantelbank: Oberkörper“ und „Hantelbank: Ganzkörper“. Im Gastmodus gesperrt. 378 Unit-Tests |
| **Clipping & Phasen-Hinweise** (05.12.) | ✅ Clipping behoben: einarmiges Rudern (Stützhand ohne Hantel), Konzentrationscurls, Trizeps-Überkopf (Handgelenke 45° aus dem Neutralgriff), Renegade Rows (Hanteln stehen flach), Front Raises, Thrusters (Neutralgriff), Füße bleiben über dem Boden (`onFloor`). Neuer Regressionstest `clipping.test.ts` prüft alle Übungen auf Durchdringung von Körperteilen, Hanteln und Boden (Toleranz 2,6 für aufliegende Teile). Jede Übung hat `phaseCues` (Heben/Senken, DE/EN): im Satz-Modus unter dem Zähler, unter der Animation im Katalog-Detail und in der Übungsauswahl synchron zur Figur, im Detail als Abschnitt „Bewegungsphasen“. Eine Frauenfigur wurde ausprobiert und auf Wunsch verworfen: die Figur bleibt das neutrale Modell. Filterleisten haben mit der Maus Pfeile und Mausrad-Scrollen (`ScrollRow`) |
| **Frischer wie SentiaFlow** (11.12.) | ✅ Tab-Leiste schwebt als Pille über dem Rand, der aktive Tab ist eine Graphit-Kapsel hinter dem Icon (statt gelbem Strich); die Pausenleiste schwebt darüber. „Heute“: die Tageszusammenfassung ist die eine Karte des Screens, Volumen als große Zahl, Sätze und Wiederholungen daneben. Behoben: auf einem 402-px-iPhone war die Übungsspalte 443 px breit (implizite Grid-Spalte wuchs mit dem Inhalt, jetzt `grid-cols-1`), Karten und „Vorlagen“ liefen rechts aus dem Bild |
| **Farbiger** (11.12.) | ✅ Die vier Regionsfarben tragen jetzt mehr: Säulen pro Woche nach Region gestapelt (vorher alles gelb, mit Legende, Tooltip pro Region und 2-px-Fugen), Muskelgruppen-Balken in ihrer Regionsfarbe, Übungskarten auf „Heute“ mit einer Lasche in der Regionsfarbe oben, Katalogkarten und Übungsdetail mit der Figur auf einem Hauch der Regionsfarbe, Trainingstage im Wochenstreifen in der Farbe der meisttrainierten Region (`dominantRegion`). Gelb bleibt Aktion und Fortschritt. Paletten-Validator hell und dunkel bestanden |
| **Pause bei gesperrtem Handy, Store-Bilder** (14.12.) | ✅ Am Ende der Satzpause kommt eine Benachrichtigung, wenn die App im Hintergrund oder das Handy gesperrt ist (`@capacitor/local-notifications`, `features/rest/restNotification.ts`; geplant beim Verlassen der App, zurückgezogen bei der Rückkehr; Erlaubnis bei der ersten Pause). Lange Übungsnamen brechen zweizeilig um statt „Military Press (Schulterdrüc…“. Der Stern ✦ am linken Rand (aus `stars-far.svg`) ist raus. Das Screenshot-Skript friert die Uhr auf einen Samstag ein und legt 12 Wochen an: Wochenziel erreicht, Trends positiv, kein leerer Verlauf. **Offen:** Benachrichtigung auf einem echten Gerät prüfen; Store-Bilder auf dem Mac neu erzeugen (WebKit unter Windows rendert die Schriftstärken falsch) |

### Behobener Fehler (19.10.)

Beim allerersten Start eines neuen Nutzers erzeugte die App zwei anonyme Konten, weil `signIn()` doppelt lief (React StrictMode). Danach merkte sie sich das falsche, und Firestore lehnte alle Lese- und Schreibzugriffe ab, bis die Seite neu geladen wurde. `signIn()` war danach idempotent. Das Gast-Login wurde inzwischen durch E-Mail/Passwort ersetzt; der `AuthProvider` legt keine Konten mehr selbst an, damit kann der Fehler nicht wieder auftreten.

## Offen: Design auf 10/10 (Schritte 4 und 5, geplant für 02.12.)

Aus dem Design-Review vom 01.12. (Schritte 1 bis 3 und „Nachttraining“ sind erledigt).

- [ ] **Schritt 4, Statistik:**
  - Neue Nutzer sehen heute fast nur leere Diagramme (ein Balken, ein Punkt, dreimal „Vorwoche: –“). Solange die Daten für eine Kurve nicht reichen, einen klaren Startzustand zeigen statt leerer Achsen.
- [ ] **Schritt 5, Konsistenz-Runde:**
  - Filter-Chips überall gleich: im Katalog mit Punkt und „Alle Muskeln“, in der Übungsauswahl ohne Punkt und „Alle“.
  - Chips bis an den Bildschirmrand scrollen lassen; im Katalog steckt die Suche in einer Karte und die Chips werden abgeschnitten („Schulte…“).
  - Abkürzungen ausschreiben („Mal in 90 T.“ im Übungsdetail).
  - „1 Wiederholungen“ im Vorlesetext eines Satzes (Einzahl).
  - Zum Schluss alle Screens in 360 px, hell und dunkel, mit Screenshots prüfen.

## Offen: Kernablauf auf dem iPhone prüfen (Teilprojekt 2)

- [ ] Ein Training mit der installierten App machen und dabei prüfen:
  - Ist der **Ton am Pausenende** zu hören, auch bei stummgeschaltetem iPhone und mit laufender Musik? (`navigator.audioSession.type = 'transient'` in `src/lib/sound.ts`; falls stumm, `'playback'` probieren, das stoppt aber Musik.)
  - Bleibt der **Bildschirm während der Pause an** (Wake Lock; im Stromsparmodus verweigert iOS ihn)?
  - Stimmt die Pause nach **Sperren und Entsperren** des Handys?
- [ ] Alles notieren, was im echten Training stört: Grundlage für Teilprojekt 4.

## Offen: Freemium live schalten (Stand 05.12.)

Seit 06.12. gibt es die vollständige, geordnete Liste bis zum Einreichen in
[docs/release/launch-checklist.md](docs/release/launch-checklist.md). Ebenfalls 06.12.: Sentry eingebaut (aus ohne
`VITE_SENTRY_DSN`), Name und E-Mail in den Rechtstexten; offen sind dort nur noch Straße und PLZ.

Ebenfalls 06.12. (nachmittags): Store-Screenshots per Playwright (`npm run screenshots`, 6,9″, DE/EN nach
`docs/release/screenshots/`), Store-Texte in `docs/release/store-listing.md`, Support-Seite `public/support.html`,
iPhone-Tests auch als iPhone SE (`npm run test:iphone`, `npm run test:iphone:ui` zum Zuschauen).

- [x] **Rules deployt am 11.12.2026** (Selbst-Registrierung, `premium` nur vom Admin, Konto selbst löschen). Ohne Deploy scheitert jede Registrierung mit „Dafür fehlen dir die Berechtigungen“:
  ```bash
  npx firebase-tools deploy --only firestore:rules --project gymflow-917db
  ```
- [ ] **Straße und PLZ in `public/privacy.html` und `public/terms.html` eintragen** (gelb markiert; Name und E-Mail stehen seit 06.12. drin).
- [ ] **Firebase Console → Authentication → Einstellungen → Nutzeraktionen:** „Registrierung (Erstellen) aktivieren“ und „Löschen aktivieren“ müssen **an** sein.
- [ ] **E-Mail-Vorlage „Adresse bestätigen“** (Authentication → Vorlagen) auf Deutsch prüfen.
- [ ] **Firebase Analytics im Web:** braucht in Deutschland eine Einwilligung (§ 25 TDDDG). Entweder `VITE_FIREBASE_MEASUREMENT_ID` in Vercel leeren (empfohlen, dann ist Analytics aus) oder später einen Einwilligungsdialog bauen.
- [ ] **App Check nicht erzwingen**, solange die native App im Umlauf ist (sie hat noch keinen nativen App-Check-Anbieter).
- [ ] **RevenueCat + App Store Connect:** Produkte, Berechtigung `premium`, Offering, Keys in `.env.local` (Anleitung in README → Native App → Käufe). Paid Applications Agreement muss unterschrieben sein.
- [ ] **App Store Connect:** Datenschutz-URL `https://gym-flow-alpha-six.vercel.app/privacy.html`, Nutzungsbedingungen-Link in die Beschreibung, App-Datenschutz-Angaben passend zu `PrivacyInfo.xcprivacy`, Demo-Konto für App Review.
- [ ] Danach **Live-Test:** Registrieren, Bestätigungsmail, Gast-Daten übernehmen, Premium vom Admin, Konto löschen (prüfen, dass auch der Login in Authentication → Nutzer weg ist).

## Offen: Auf das Handy bringen (Teilprojekt 1)

- [x] **Rules deployen:** am 20.11. von Claude auf Wunsch ausgeführt, Firebase meldete „already up to date“ (waren also schon live). Bei künftigen Rules-Änderungen erneut nötig, Vercel deployt nur die App:
  ```bash
  npx firebase-tools deploy --only firestore:rules --project gymflow-917db
  ```
- [x] **CI prüfen:** am 20.11. geprüft, alle Läufe auf `main` grün.
- [ ] **Eigenen Benutzernamen setzen:** Admin → eigenes Konto öffnen → „Benutzername“. Bestehende Konten haben noch keinen.

## Offen: nur in der Firebase Console möglich (sonst kann sich niemand anmelden)

- [ ] **E-Mail/Passwort aktivieren:** Authentication → Anmeldemethoden → E-Mail/Passwort.
- [ ] **Anonym und Google deaktivieren:** werden nicht mehr genutzt.
- [ ] **Ersten Admin anlegen.** Anleitung mit Feldtabelle in `README.md` → „Einmalig in der Firebase Console“, Punkt 4:
  1. Authentication → Nutzer hinzufügen
  2. Firestore → `users/{UID}` mit `role: admin`, `status: active`
- [ ] Danach: **Live-Test** auf https://gym-flow-alpha-six.vercel.app mit dem Admin. Einen Testnutzer anlegen, mit ihm anmelden, sperren und prüfen, dass er sofort ausgesperrt ist.
- [ ] **Auf dem Handy:** die Adresse öffnen, anmelden, „Zum Startbildschirm hinzufügen“ bzw. „App installieren“, einen Satz eintragen, im Flugmodus erneut öffnen (App und Daten müssen da sein).
- [ ] Optional: alte anonyme Test-Gastkonten unter Authentication → Nutzer löschen. Sie haben keinen Zugriff mehr.

## Offen: lokal

- [ ] **Ordner umbenennen** von `gymflow` in `GymFlow`. Das geht nur bei geschlossenem VS Code. Die Git-Verbindung bleibt erhalten.

## Grenzen ohne Server (kostenloser Spark-Tarif, bewusst so gewählt)

- Beim Löschen eines Nutzers bleibt der Login in Firebase Auth bestehen. Er hat aber keinerlei Zugriff, weil das Konto-Dokument fehlt. Endgültig löschen lässt er sich in der Console. Soll dieselbe E-Mail neu angelegt werden, muss der alte Login vorher dort entfernt werden.
- Gekauftes Premium gilt nur in der nativen App (Berechtigung auf dem Gerät). Im Web sieht ein Käufer weiter den kostenlosen Plan, bis ein RevenueCat-Webhook (Cloud Functions) `premium` in Firestore schreiben könnte.
- Eine Sperre greift über die Rules sofort; der Login selbst bleibt bestehen. Gesperrte Konten können sich nicht selbst löschen und dadurch neu registrieren.
- Mit Cloud Functions (Blaze-Tarif) ließen sich Logins echt sperren und löschen und Rollen als Custom Claims führen. Das ist ein späterer Ausbau, falls nötig.

## Ideen für danach (optional)

- **Katalog erweitern:** Neue Einträge kommen in `DEFINITIONS` in `src/data/exercises.ts`, bestehende IDs nie ändern. Für die Animation zusätzlich eine Pose in `src/features/exercises/animation/poses.ts` anlegen. Werkzeuge dafür: `forearmRoll` (Griff dreht mit dem Unterarm), `phases` (Körperteile bewegen sich gestaffelt), `grip` (Hände per inverser Kinematik, z. B. an den Beinen entlang), Hervorheben von `back`, `lowerBack` und `calves`. Neue Posen immer auch als Bild prüfen, nicht nur per Test.
- **Seitheben:** Laut Anleitung führen die Ellbogen. Dafür bräuchten Ober- und Unterarm getrennte Phasen (bisher nur der ganze Arm).

## Getroffene Entscheidungen

- **Fester Übungskatalog, keine eigenen Übungen.** Die Muskelgruppen-Zuordnung bleibt exakt.
- **„Weites/Enges Brustrücken“** ist umgesetzt als Bankdrücken mit weitem bzw. engem Griff.
- **Firestore enthält nur Nutzerdaten:** `users/{uid}` (Konto mit Rolle/Status/Wochenziel) und `users/{uid}/workout_logs/{YYYY-MM-DD}`.
- **Geschlossenes System ohne Server** (19.10. bis 05.12.): Rollen und Status im Konto-Dokument statt Custom Claims, Nutzer-Anlage über eine zweite Firebase-Instanz im Admin-Client.
- **Öffentliche Freemium-App** (entschieden am 05.12.): Selbst-Registrierung nur mit E-Mail/Passwort; weiche E-Mail-Bestätigung wie cvapp (Erinnerung, keine Sperre); Free = die kostenlosen Übungen + Tracker + Sync, Premium = alle Übungen, Statistik, eigene Vorlagen, CSV-Export; Käufe über RevenueCat mit der Berechtigung auf dem Gerät (journalapp ADR 0005, weiter ohne Cloud Functions); Admin bleibt und kann Premium von Hand vergeben; Gast-Daten wandern bei der Registrierung ins Konto.
- **Muskelverteilung in Sätzen** (nicht in Wiederholungen); Hilfsmuskeln zählen umschaltbar mit ½.
- **Heatmap-Stufen nach Quartilen** der eigenen Trainingstage, damit sie für Einsteiger wie Fortgeschrittene aussagekräftig ist.
- **Farbschema pro Gerät** (localStorage), nicht synchronisiert.
- **Benutzername zusätzlich zur E-Mail** (entschieden am 23.10.): E-Mail bleibt Pflicht, damit „Passwort vergessen“ immer funktioniert. In Kauf genommen: Wer einen Benutzernamen kennt, kann die zugehörige E-Mail abfragen (öffentlicher Lookup vor dem Login, ohne Cloud Functions nicht vermeidbar).
- **XP abgeleitet statt pro Aktion vergeben:** Trainingstage sind bearbeitbar, also wird alles aus der Historie neu berechnet (nicht farmbar, geräteübergreifend gleich). Ein „abgeschlossenes Workout“ ist ein Trainingstag mit mindestens einem Satz. Den 3-Tage-Streak-Bonus gibt es an jedem 3. Tag einer Serie. Erfolge bleiben auch nach dem Löschen von Tagen freigeschaltet, XP nicht.
- **XP erst für abgeschlossene Tage** (entschieden am 25.10.): Der heutige Tag zählt erst ab morgen, damit Fehleingaben keine XP und keine dauerhaften Erfolge auslösen. Nachträge an vergangenen Tagen zählen sofort.
- **Gespeichert wird nur, was gemacht wurde** (entschieden am 31.10.): Der nächste Satz ist bis zum Abhaken nur ein Entwurf mit berechneten Startwerten, kein gespeicherter „geplanter“ Satz. Verworfen: ein Feld `done` pro Satz (hätte alle ~14 Auswertungen betroffen, vergessene Haken fehlen in der Statistik) und „Satz fertig“ legt den nächsten an (übrig bleibender Geistersatz).
- **Keine Steigerungsziele** (entschieden am 31.10.): Die App zeigt das letzte Mal und übernimmt dessen Werte, gibt aber kein „Ziel: +1“ vor.
- **Pausenzeit eine für alles, pro Gerät** (entschieden am 31.10.): in `localStorage` wie das Farbschema, keine Rules-Änderung. Timer nur für heute, nicht beim Nachtragen.
- **Design „Eisen“ statt Neongrün mit Glas** (entschieden am 25.10.): Das alte Design war sauber gebaut, sah aber aus wie viele generierte Apps. Die neue Identität kommt aus der Welt der Hantelscheiben. Verworfen: Lime behalten und nur entrümpeln („Evolution“), und ein Papier-Trainingsheft (zu weit weg vom Studio).
- **„Im Tempo trainieren“ statt „Welle starten“** (entschieden am 14.12.): Der Knopf sagt, was passiert; die Einstellung heißt „Trainingstempo“. Im Code und in der Darstellung (Punkt auf der Wellenlinie) bleibt es die Welle (`TrainingWave`, `tempoWave.ts`).

## Design-Regeln

Damit neue Screens im Stil bleiben. Tokens in `src/index.css`, Bewegung in `src/lib/motion.ts`.

- **Farben:** Standard ist „Nachttraining“: Nachtblau-Graphit `#0c1120` mit ruhigem Sternenfeld (nur im Dunkelmodus, statisch, Funkelsterne nur im Seitenrand, nie hinter Text). Hell: Kreide-Grund `#e8eae7`, Graphit-Text, Stahl-Flächen, ohne Sterne. **Ein Akzent: Scheiben-Gelb `#f2c200`**, nur als Fläche. Als Text immer `text-accent-fg` (dunkles Senf im hellen Modus), als kleine Markierung ohne Text daneben `bg-accent-mark` (≥ 3:1). Rote Flächen mit weißem Inhalt nutzen `bg-danger-fill`.
- **Graphit heißt Auswahl, Gelb heißt Aktion oder Fortschritt.** Gewählte Tage, Filter und Segmente sind `bg-fg text-bg`. Gelb tragen nur Haupt-Buttons und Fortschrittsbalken (Trainingstage seit 11.12. in ihrer Regionsfarbe); der aktive Tab ist seit 11.12. eine Graphit-Kapsel. Pro Screen höchstens eine gelbe Fläche, die ins Auge springt.
- **Muskelgruppen** sind nach vier Körperregionen eingefärbt (Drücken, Ziehen, Rumpf, Beine) in Wettkampf-Scheibenfarben, immer mit dem Namen daneben. Sie sind seit 11.12. die zweite Farbebene neben Gelb: alles, was eine Übung oder einen Trainingstag zeigt, trägt seine Region (Diagramme über `chartTheme.regions`, Flächen über `REGION_TINTS`/`REGION_WASHES`), nie Gelb. Zwölf eigene Farben wären nicht unterscheidbar. Neue Farben vorher mit dem Paletten-Validator prüfen (Farbenblindheit, Kontrast).
- **Icons:** Tab-Leiste mit eigenen Icons in `src/components/icons/TabIcons.tsx` (24er-Raster, runde Enden wie Lucide); sonst Lucide.
- **Schrift:** nur Archivo. `headline` für Titel (schmal, fett), `numeral` für Zahlen (noch schmaler, gestanzt), sonst normale Breite. Labels in normaler Schreibung, keine GROSSBUCHSTABEN mit Sperrung, keine Ketten mit Mittelpunkten („A · B · C“), sondern Sätze oder Kommas.
- **Flächen:** massiv, kein Glas, kein Glow. Radien nach Rang: Flächen 20 px (`rounded-3xl`), Steuerelemente 12 px (`rounded-xl`), Sheets 28 px. Pillenform nur für Filter und Chips. Nicht alles ist eine Karte: Zusammenfassungen stehen direkt auf dem Grund, Einstellungen als Zeilen (`SettingsList`/`SettingRow`). Ausnahme seit 11.12.: die Tageszusammenfassung auf „Heute“ ist eine Karte, der eine Blickfang des Screens. Tab- und Pausenleiste schweben als Pille bzw. Fläche über dem Rand.
- **Einziges Ornament:** das Rändelmuster (`knurl`) wie am Hantelgriff, nur als Griffband oben am offenen Satz, am Wochenziel und am XP-Balken. Nie als Hintergrund ganzer Flächen.
- **Bewegung:** nur die Presets `snap` (Reaktion auf Tipp), `settle` (Umstellungen), `fade`, `reveal` (Aufklappen). Keine Federn, die nachwippen, keine gestaffelten Einblendungen, kein Hover-Lift. Nur `transform` und `opacity` animieren; `layout="position"` statt vollem `layout`, sonst verzerren Karten oder springen beim Neu-Rendern. `MotionConfig reducedMotion="user"` respektiert „Bewegung reduzieren“. Einziger Moment ohne Tipp als Auslöser: der abgehakte Satz im Satz-Modus, der einmal gestanzt einschlägt.
