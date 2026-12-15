# GymFlow

Fitness-Tracking-App: React 19 + Vite + TypeScript, Tailwind CSS v4, Framer Motion, Lucide, Recharts, Firebase (Firestore + Auth, Projekt `gymflow-917db`).

## Start

```bash
npm install
npm run dev
```

Die Firebase-Web-Config liegt in `.env.local` (nicht im Git, Vorlage: `.env.example`). Ohne diese Werte läuft die App im **Demo-Modus** mit localStorage, die UI verhält sich identisch.

### Einmalig in der Firebase Console

1. **Firestore Database** anlegen (Production Mode).
2. **Authentication → Anmeldemethoden → E-Mail/Passwort** aktivieren. Die Option „Anonym“ und gegebenenfalls „Google“ deaktivieren, beide werden nicht mehr genutzt.
3. Security Rules deployen: `npx firebase-tools deploy --only firestore:rules --project gymflow-917db`
4. **Ersten Admin anlegen.** Alle anderen registrieren sich selbst in der App (oder der Admin legt sie im Admin-Bereich an).
   1. *Authentication → Nutzer → Nutzer hinzufügen*: E-Mail und Passwort eingeben und die angezeigte **Nutzer-UID** kopieren.
   2. *Firestore Database → Sammlung `users`* (bei Bedarf „Sammlung starten“) → Dokument mit **Dokument-ID = UID** und diesen Feldern:

      | Feld | Typ | Wert |
      |---|---|---|
      | `email` | string | die Login-E-Mail |
      | `displayName` | string | z. B. „Karsten Lamest“ |
      | `role` | string | `admin` |
      | `status` | string | `active` |
      | `weeklyGoalDays` | number | `3` |
      | `createdBy` | null | – |

   3. In der App mit dieser E-Mail anmelden. Am Computer erscheint „Admin“ in der Seitenleiste, am Handy steht „Nutzerverwaltung“ im Profil (Avatar oben rechts).

## Authentifizierung & Rollen

- **Öffentliche Freemium-App (seit 05.12.2026):** Jeder legt sich auf dem Login-Screen unter „Konto anlegen“ selbst ein Konto an: Name, Benutzername (Vorschlag aus dem Namen), E-Mail, Passwort (mind. 8 Zeichen). Login, Konto-Dokument und Benutzername entstehen zusammen (`signUp` in `services/firestoreRepository.ts`); scheitert der Batch, wird der neue Login wieder gelöscht. Nur E-Mail/Passwort, kein Google/Apple. Admins können Konten weiterhin im Admin-Bereich anlegen (über eine zweite, unsichtbare Firebase-Instanz, damit der Admin angemeldet bleibt).
- **Weiche E-Mail-Bestätigung:** Nach der Registrierung geht ein Bestätigungslink raus. Die App funktioniert sofort; im Profil steht eine Erinnerung mit „Link erneut senden“ und „Ich habe bestätigt“, bis der Link geklickt wurde.
- **Free und Premium** (`lib/plan.ts`, `features/plan/`): Kostenlos gibt es die ersten Übungen des Katalogs (`FREE_EXERCISE_IDS` in `data/guest.ts`) und den Tracker, mit Konto auch den Cloud-Sync. **Premium** schaltet alle Übungen, Statistik, eigene Vorlagen und den CSV-Export frei. Premium hat, wer Admin ist, wem ein Admin es von Hand gibt (`users/{uid}.premium`, Schalter in der Nutzerverwaltung) oder wer es in der iPhone-/Android-App gekauft hat (RevenueCat-Berechtigung auf dem Gerät, wie journalapp ADR 0005; keine Cloud Functions). Die Sperren sind reine Oberfläche: Keine Rule hängt an Premium. Ohne Antwort vom Store (offline) gilt die letzte bekannte Berechtigung, damit Gekauftes nicht verschwindet. Gäste kaufen ohne Konto; beim Anlegen eines Kontos zieht der Kauf mit um.
- **Paywall:** Ein Tipp auf etwas Gesperrtes öffnet die Paywall (`features/plan/Paywall.tsx`), für Gäste mit „Konto anlegen“ als Angebot: das Jahresabo als Empfehlung, die anderen Pakete der aktuellen RevenueCat-Offering darunter, Kauf, „Käufe wiederherstellen“, Verlängerungshinweis, Links zu Nutzungsbedingungen und Datenschutz. Im Web erklärt sie, dass Premium in der App gekauft wird.
- **Konto löschen** (App-Store-Richtlinie 5.1.1(v)): Profil (Avatar oben rechts) → Konto → „Konto löschen“, mit Passwort. Gelöscht werden alle Trainingsdaten, Benutzername, Konto-Dokument und der Login selbst. Admins können sich nicht selbst löschen, gesperrte Konten auch nicht (sonst könnten sie sich neu registrieren).
- **Zugriff:** Firebase Auth weist nur die Identität nach. Zugriff auf Daten gibt es erst, wenn das Dokument `users/{uid}` existiert und `status: 'active'` hat. Das prüfen die Security Rules bei jeder Anfrage. Ein Konto-Dokument legt der Nutzer bei der Registrierung selbst an, aber nur als aktiver `user` ohne Premium und ohne Fortschritt, mit der E-Mail seines Logins und zusammen mit seinem Benutzernamen.
- **Rollen** (`role: 'admin' | 'user'`) stehen im selben Dokument. Niemand kann die eigene Rolle oder den eigenen Status ändern, damit sich auch kein Admin aussperrt. Im Client steuert die Rolle nur, was angezeigt wird. Durchgesetzt wird sie von den Rules.
- **Sperren** setzt `status: 'disabled'`. Die Sperre wirkt sofort, auch in bereits offenen Sitzungen, weil das Konto-Dokument live abonniert wird.
- **Löschen durch den Admin** entfernt das Konto-Dokument und alle Trainingsdaten. Den Login selbst kann man im kostenlosen Spark-Tarif dann nur in der Firebase Console löschen (Authentication → Nutzer); er hat ohne Konto-Dokument keinen Zugriff mehr, und die App bietet ihm „Abmelden“ an. Löscht der Nutzer sein Konto selbst, ist auch der Login weg.
- **Anmelden mit Google und Apple** (`lib/signInProviders.ts`, `features/auth/ProviderButtons.tsx`, seit 13.12.2026, wie SentiaFlow und Vitae): „Mit Apple fortfahren“ und „Mit Google fortfahren“ unter der Anmelde- und Registrierkarte. **Nur beide zusammen**: Apples Richtlinie 4.8 verlangt „Sign in with Apple“ neben jeder Fremd-Anmeldung, `check:release` schlägt bei Google allein fehl. Die Sitzung bleibt im JS-SDK (in der App holt das native Plugin mit `skipNativeAuth` nur das Token), damit Offline-Cache und Abgleich funktionieren. Die erste Anmeldung legt Konto-Dokument und einen aus dem Namen vorgeschlagenen, freien Benutzernamen in einem Batch an, wie die Rules es verlangen, und nimmt die Gast-Daten mit; bis alles auf dem Server ist, zeigt die App „lädt“ (sonst starten ihre Listener zu früh und die Rules lehnen sie ab — das galt auch für die Registrierung mit Passwort und ist seitdem behoben). Löschen bestätigt der Anbieter statt eines Passworts, „Passwort ändern“ entfällt. Eingeschaltet über `VITE_SIGN_IN_PROVIDERS=google,apple` (erst nach dem Aktivieren beider Anbieter in Firebase) und in der App zusätzlich `VITE_NATIVE_SIGN_IN=1`, sobald das native Plugin und die `GoogleService-Info.plist` im iOS-Projekt sind — ohne die Datei stürzt das Plugin beim Start ab, darum ist es noch nicht installiert. Getestet gegen den Emulator in `e2e/emulator/providerSignIn.spec.ts` (`npm run test:emulator`); dort reicht die App dem Auth-Emulator eine Test-Identität als unsigniertes Token, weil dessen Anmeldefenster im Headless-Browser Klicks verschluckt.
- **Anmelden mit Face ID** (`lib/biometricSignIn.ts`, wie SentiaFlow und Vitae): Nach einer Anmeldung mit Passwort in der iPhone-/Android-App liegen Login und Passwort im Schlüsselbund, geschützt durch Face ID / Touch ID. Ab dann bietet der Login-Screen „Mit Face ID anmelden“ an, das ganz normal `signIn` aufruft. Scheitert das (Passwort anderswo geändert), wird der Eintrag gelöscht; ebenso, wenn das Konto gelöscht wird. Abmelden behält ihn. Im Browser gibt es den Knopf nicht. iOS braucht dafür `NSFaceIDUsageDescription` in `Info.plist`.
- **Passwort vergessen / ändern:** über Firebases Reset-Mail mit deutscher Vorlage, erreichbar über den Login-Screen (mit Benutzername oder E-Mail), das Profil oder den Admin.
- **Benutzername-Login:** Firebase Auth kennt nur E-Mail und Passwort. Jeder Benutzername steht deshalb zusätzlich in `usernames/{name}` mit der Login-E-Mail. Enthält die Eingabe im Login ein `@`, ist sie eine E-Mail, sonst schlägt die App den Benutzernamen dort nach und meldet sich mit der E-Mail an. Der Admin vergibt den Benutzernamen beim Anlegen (Vorschlag aus dem Namen) und kann ihn in der Nutzerverwaltung setzen oder ändern; Konto und Eintrag werden immer gemeinsam in einem Batch geschrieben. Erlaubt sind 3–20 Zeichen aus Kleinbuchstaben, Ziffern, `.`, `-` und `_`.
- **Gastmodus:** „Als Gast ausprobieren“ auf dem Login startet eine Sitzung ohne Konto. Sie liegt nur im localStorage dieses Browsers (eigener Namensraum `gymflow-guest:*`) und erreicht Firestore nie, braucht also keine Rule. `services/repository.ts` leitet jeden Aufruf für die uid `guest` an diesen lokalen Speicher, die Screens brauchen für ihre Daten keine Sonderfälle. Gäste haben den kostenlosen Umfang ohne Sync. Ein Tipp auf etwas Gesperrtes öffnet die Erklärung mit „Konto anlegen“, das direkt zum Registrierungsformular führt. **Wer sich auf diesem Gerät registriert, nimmt die Gast-Daten mit** (Trainingstage, Vorlagen, Körpergewicht; `importGuestData`); der Gast-Speicher wird erst geleert, wenn alles angekommen ist. „Gastmodus beenden“ führt zum Login und behält die Daten, „Gast-Daten löschen“ entfernt sie. Eine Anmeldung mit einem bestehenden Konto übernimmt nichts.
- **Bewusster Kompromiss:** Weil das Nachschlagen vor der Anmeldung passiert, darf jeder einzelne Benutzernamen abfragen. Wer einen Benutzernamen kennt, erfährt also die zugehörige E-Mail. Eine Liste aller Benutzernamen gibt es nicht. Ohne Cloud Functions lässt sich das nicht vermeiden.

**Rechteverteilung** (umgesetzt in [firestore.rules](firestore.rules), geprüft mit `npm run test:rules`):

| Daten | Nutzer (aktiv) | Nutzer (gesperrt) | Admin | Login ohne Konto |
|---|---|---|---|---|
| eigenes `users/{uid}` | lesen; nur `weeklyGoalDays`/`dumbbellKg`/`lastLoginAt`, die XP-Felder und einmalig `onboardingCompletedAt` ändern; **löschen** | lesen | lesen; Name, Benutzername und Premium ändern; nicht löschen | (fehlt) lesen; **anlegen** als aktiver `user` ohne Premium, mit eigener Login-E-Mail und Benutzername im selben Batch |
| fremde `users/{uid}` | – | – | lesen, anlegen, Name/Benutzername/Rolle/Status/Premium ändern, löschen (XP **nie**) | – |
| `usernames/{name}` | einzeln lesen; den eigenen nur zusammen mit dem Konto löschen | einzeln lesen | einzeln lesen; anlegen/löschen nur zusammen mit dem Konto | einzeln lesen (auch abgemeldet); den eigenen bei der Registrierung anlegen |
| eigene `workout_logs` | lesen, schreiben, löschen | – | lesen, schreiben, löschen | – |
| fremde `workout_logs` | – | – | lesen und löschen (für Kontolöschung), **nie** schreiben | – |
| eigene `templates`, `body_weights` | lesen, schreiben, löschen (mit Validierung) | – | wie bei `workout_logs` | – |
| fremde `templates`, `body_weights` | – | – | lesen und löschen, **nie** schreiben | – |
| `exercises` | gibt es nicht: fester Katalog im Code | | | |

### Tests

```bash
npm test             # Unit-Tests (Vitest): XP & Level, Rekorde, Wochenrückblick, CSV, Körpergewicht, Statistik, Datum, Benutzernamen, Animationen
npm run test:watch   # dasselbe im Watch-Modus
npm run test:rules   # Security Rules gegen den Firestore-Emulator
npm run test:sync    # Abgleich der Trainings gegen den Firestore-Emulator (services/logSync.ts)
npm run test:emulator # alle Tests gegen die Emulatoren (Kostentest, Google/Apple-Anmeldung)
npm run test:cost    # Kostentest: echte App gegen die Emulatoren, Lese- und Schreibzugriffe je Schritt mit Obergrenzen (e2e/emulator/)
npm run test:e2e     # End-to-End-Tests (Playwright): die echte App im Browser, einmalig vorher: npx playwright install chromium webkit
npm run test:iphone      # nur die iPhone-Projekte: iPhone 17 Pro und iPhone SE (WebKit)
npm run test:iphone:ui   # dasselbe im UI-Modus: jeder Schritt mit Bild, zum Zuschauen und Lernen
npm run test:report      # HTML-Bericht des letzten Laufs (mit Trace bei Fehlern)
npm run iphone:preview   # von Hand durchklicken: WebKit als iPhone, gegen ein laufendes npm run dev
npm run iphone:codegen   # wie iphone:preview, schreibt jeden Klick als Test-Code mit
npm run test:perf        # Performance-Budgets auf dem ältesten unterstützten iPhone (iPhone 8, CPU gedrosselt), e2e/perf/
npm run screenshots      # App-Store-Screenshots 6,9″ (1320 × 2868) nach docs/release/screenshots/
```

- **Unit-Tests** liegen neben dem Code (`*.test.ts` in `src/`), gemeinsame Testdaten in `src/test/fixtures.ts`. Sie laufen in der Zeitzone Europe/Berlin, damit Sommer-/Winterzeit überall gleich geprüft wird.
- **Rules-Tests** (`tests/`) starten den Firestore-Emulator mit dem Projekt `demo-gymflow`, ohne Zugriff auf echte Daten, und prüfen 132 Fälle über alle Rollen hinweg, auch Registrierung, Premium und Selbstlöschung. Voraussetzungen: Firebase CLI und Java 21+ im PATH.
- **End-to-End-Tests** (`e2e/`) bauen die App im Demo-Modus (die Firebase-Werte aus `.env.local` werden dafür geleert, echte Daten werden nie berührt) und klicken sie auf einem simulierten Handy auf Deutsch durch: Anmelden, Einführung mit Wochenziel, Übung hinzufügen, Sätze abhaken, Satzpause (verlängern, beenden, Überzeit), Neuladen, Statistik, Nachtragen an einem früheren Tag mit „Letztes Mal“, Gastmodus mit Schloss und Sprachwechsel, Registrierung aus dem Gastmodus mit Übernahme der Daten, Paywall, E-Mail-Erinnerung, Premium durch den Admin und Konto löschen (`e2e/freemium.spec.ts`). Sie springen in der Zeit mit der Fake-Uhr von Playwright; das geht nur als letzter Schritt eines Tests, weil die Animationen der Uhr des Browsers folgen (siehe Kommentar in `e2e/training.spec.ts`). Bei Fehlern liegen Screenshot und Trace in `test-results/` (`npx playwright show-trace …`).
- **iPhone ohne Mac:** Dieselben Tests laufen noch zweimal, in den Projekten `iphone` und `iphone-se`: WebKit, die Engine der WKWebView der iOS-App, mit Bildschirm, Pixeldichte, Touch und Safari-Kennung eines iPhone 17 Pro und des kleinsten iPhone (SE, 375 pt breit). Das fängt Fehler in CSS, Layout und Touch, die es nur in WebKit gibt. Es ist aber kein iOS: Native Plugins fehlen (`Capacitor.isNativePlatform()` bleibt `false`), und `env(safe-area-inset-*)` ist 0. `e2e/desktop.spec.ts` bringt seinen eigenen Laptop mit und läuft dort nicht. Zum Durchklicken von Hand: `npm run dev`, dann in einem zweiten Terminal `npm run iphone:preview`. Das nutzt `.env.local`, spricht also wie `npm run dev` mit dem echten Projekt.
- **Store-Screenshots:** `npm run screenshots` (Projekt `store`, `e2e/store-screenshots.spec.ts`) meldet sich im Demo-Modus an, schreibt fünf Wochen Training direkt in den `localStorage` (gebaut mit `buildWorkoutLog` aus der App) und fotografiert Heute, Satz-Modus, Übungen, Statistik und Profil auf Deutsch und Englisch in 1320 × 2868 px.
- **Schutz vor Schleifen:** `src/lib/usageGuard.ts` zählt jeden Datenzugriff über `repository` (Abos als Lesen, Speichern/Löschen als Schreiben) und meldet `[firestore-guard]` in der Konsole, sobald in 10 Sekunden mehr als 50 Schreib- oder 100 Lesezugriffe zusammenkommen. Das ist das Tempo einer Schleife, nicht eines Menschen. Aktiv in der Entwicklung, in Tests und im E2E-Build (`VITE_FIRESTORE_GUARD=1`), im echten Build ein No-op. Die Specs importieren `test` aus `e2e/fixtures.ts`; ein Test, bei dem der Alarm kommt, schlägt fehl.
- **CI:** Die GitHub Action [ci.yml](.github/workflows/ci.yml) führt bei jedem Push Lint, Unit-Tests, Build, die End-to-End-Tests und die Rules-Tests aus. Schlägt ein End-to-End-Test fehl, hängt der Bericht mit Screenshots als Artefakt am Lauf.

## Übungskatalog

GymFlow hat einen **festen Übungskatalog** in [src/data/exercises.ts](src/data/exercises.ts). Nutzer können keine eigenen Übungen anlegen, bearbeiten oder löschen. Dadurch ist jede Übung exakt den richtigen Muskelgruppen zugeordnet, und die Statistiken bleiben verlässlich. Der Katalog liegt nicht in Firestore: Er kostet keine Reads, funktioniert offline und wird mit der App versioniert.

**Neue Übung hinzufügen**: Eintrag im Array `DEFINITIONS` mit neuer, eindeutiger Slug-ID ergänzen (z. B. `cable-rows`). IDs bestehender Übungen **nie ändern oder wiederverwenden**, denn gespeicherte Trainings referenzieren sie. Die neue ID außerdem in `CATALOG_ORDER` einsortieren: Diese Liste legt die Reihenfolge in Katalog, Übungsauswahl und Vorschlägen fest (einfach und wirksam zuerst, Profi-Übungen am Ende); ein Test prüft, dass sie vollständig ist. Für die Animation zusätzlich einen Eintrag in `EXERCISE_ANIMATIONS` anlegen (siehe unten); ohne ihn zeigt die Übung einfach keine.

**Animationen:** Jede Übung hat eine animierte 3D-Figur, die eine Wiederholung im passenden Tempo vormacht (langsam in der exzentrischen Phase). Der Zielmuskel leuchtet neongrün, unterstützende Muskeln heller. Im Katalog steht die Figur still und bewegt sich beim Hovern, jeweils aus dem Blickwinkel, der die Bewegung am besten zeigt. In der Detailansicht läuft sie in Schleife, lässt sich anhalten und per Ziehen (oder Pfeiltasten) frei drehen; „Schräg“, „Vorne“ und „Seite“ gleiten zu festen Winkeln. Mit „Bewegung reduzieren“ im Betriebssystem bleibt sie stehen. Aufbau in [animation/](src/features/exercises/animation/): [rig.ts](src/features/exercises/animation/rig.ts) ist ein kleines 3D-Skelett, dessen Posen Richtungen der Körpersegmente sind. Interpoliert wird per Slerp, damit die Gliedmaßen ihre Länge behalten. Hände und Füße können per Inverse Kinematics an Zielpunkte gesetzt werden (Hanteln auf gerader Bahn, Hände und Füße fest am Boden oder auf der Bank). [poses.ts](src/features/exercises/animation/poses.ts) enthält pro Übung Start- und Umkehrpose, Griff, Tempo, Muskeln, Equipment und Kamera. [scene.ts](src/features/exercises/animation/scene.ts) baut daraus Kapseln, Kugeln und Rumpf-Hüllen, [camera.ts](src/features/exercises/animation/camera.ts) projiziert sie perspektivisch. [ExerciseFigure.tsx](src/features/exercises/animation/ExerciseFigure.tsx) zeichnet alles von hinten nach vorn als SVG, mit Glanzlicht, Tiefen-Abblendung, Bodenschatten und einer Plattform, die sich mitdreht. Die Reihenfolge legt [paintOrder.ts](src/features/exercises/animation/paintOrder.ts) fest. Damit nichts flackert, gelten dabei einige Regeln: Die Tiefe wird um die Wirbelsäule gemessen. Fast gleich tiefe Teile behalten ihre Reihenfolge. Bauch und Brust ordnet die Ebene, an der sie sich treffen. Ellbogen, Knie und Knöchel werden ohne Überlappung zwischen den beiden Segmenten aufgeteilt, sodass ein Wechsel der Reihenfolge dort unsichtbar bleibt. Die Übungen sind für zwei leichte Kurzhanteln ausgelegt (z. B. 5 kg) oder kommen ganz ohne Hanteln aus, und die Figur zeigt genau das; ein Test prüft, dass Animation und Katalog dieselbe Ausrüstung nennen. Kein WebGL, keine Bilddateien, keine Lizenzfragen, und es funktioniert offline.

Felder: `id`, `name`, `description`, `instructions`, `formCues[]`, `primaryMuscle`, `secondaryMuscles[]`, `category`, `equipment`, `difficulty`, `usesWeight`, `defaultSets`, `defaultReps`, `aliases[]` (Suchbegriffe).

## Firestore-Schema

```
users/{uid}                               Konto: Rolle, Status, Profil
users/{uid}/workout_logs/{YYYY-MM-DD}     Genau ein Dokument pro Trainingstag
users/{uid}/templates/{id}                Eigene Trainingsvorlagen
users/{uid}/body_weights/{YYYY-MM-DD}     Körpergewicht, ein Eintrag pro Tag
usernames/{name}                          Benutzername → { uid, email } für den Login
```

**`users/{uid}`** (Dokument-ID = Firebase-Auth-UID):
```jsonc
{
  "email": "anna@example.de",     // Login-E-Mail beim Anlegen (Registrierung oder Admin), unveränderlich
  "username": "anna.schneider",   // alternativer Login, eindeutig, danach nur vom Admin änderbar; fehlt bei alten Konten
  "premium": true,                // optional, nur von Admins gesetzt (von Hand freigeschaltet); fehlt = false
  "displayName": "Anna Schneider",
  "role": "user",                 // "admin" | "user", nur ein anderer Admin darf es ändern
  "status": "active",             // "active" | "disabled", nur ein anderer Admin darf es ändern
  "weeklyGoalDays": 3,            // 1–7, vom Nutzer selbst änderbar
  "createdAt": Timestamp, "createdBy": "admin-uid", "updatedAt": Timestamp,
  "lastLoginAt": Timestamp,       // für „Zuletzt aktiv“ in der Nutzerverwaltung
  "onboardingCompletedAt": Timestamp,  // Einführung abgeschlossen/übersprungen; fehlt = Einführung erscheint beim Start

  // Gamification: fehlt bis zum ersten Sync der App, danach immer vollständig (siehe „Level & Erfolge“)
  "currentXP": 1200,              // XP innerhalb des aktuellen Levels
  "totalXP": 1700,                // alle je verdienten XP, bestimmen Level und Rang
  "level": 2,
  "rank": "iron",                 // iron | bronze | silver | gold | platinum | diamond | grandmaster
  "unlockedAchievements": { "iron-will": "2026-10-19" }  // Achievement-ID → Tag der Freischaltung
}
```

Das Farbschema (Hell/Dunkel/System) wird pro Gerät in `localStorage` gespeichert, nicht in Firestore.

**`users/{uid}/workout_logs/{date}`**:
```jsonc
{
  "userId": "abc",              // redundant zum Pfad, ermöglicht Collection-Group-Queries
  "date": "2026-10-18",         // = Dokument-ID, lexikografisch sortierbar
  "entries": [{
    "id": "uuid", "exerciseId": "squats", "position": 0,
    "exerciseName": "Squats (Kniebeugen)",  // denormalisiert: Historie bleibt bei Umbenennung intakt
    "primaryMuscle": "quads", "secondaryMuscles": ["glutes"], "usesWeight": true,
    "sets": [{ "id": "uuid", "reps": 8, "weightKg": 80 }]
  }],
  "totals": { "exercises": 1, "sets": 1, "reps": 8, "volumeKg": 640 },  // bei jedem Write voraggregiert
  "muscleGroupReps": { "quads": 8 },
  "createdAt": Timestamp, "updatedAt": Timestamp
}
```

**`users/{uid}/templates/{id}`**: `{ "name": "Push Montag", "exercises": [{ "exerciseId": "squats", "sets": [{ "reps": 8, "weightKg": 80 }] }], "createdAt": Timestamp }` (Name 1–40 Zeichen, 1–20 Übungen). Die mitgelieferten Vorlagen stehen in [templates.ts](src/data/templates.ts), nicht in Firestore.

**`users/{uid}/body_weights/{date}`**: `{ "date": "2026-10-24", "weightKg": 82.4, "updatedAt": Timestamp }` (20–400 kg; ein zweiter Eintrag am selben Tag überschreibt den ersten).

**Designentscheidungen**
- *Ein Dokument pro Tag* statt eines Dokuments pro Satz: Ein Tag kostet einen Read und einen Write, und das Jahres-Heatmap braucht höchstens 365 Reads.
- *Voraggregierte `totals`/`muscleGroupReps`*: Dashboard-Charts lesen nur Zahlen und iterieren nicht über Sätze.
- *Subcollection pro User*: Range-Queries (`date >= x && date <= y`) laufen auf einem Feld, brauchen also keinen Composite-Index, und die Rules hängen direkt am Pfad.
- *Denormalisierte Übungsdaten in Einträgen* (Name, Muskeln): Die Historie bleibt korrekt, auch wenn eine Übung im Katalog später umbenannt wird.
- **Kostentest** (`npm run test:cost`, `e2e/emulator/`, seit 13.12.2026): Die echte App läuft gegen Auth- und Firestore-Emulator mit den echten Rules; `lib/meteredFirestore.ts` zählt jeden Lese- und Schreibzugriff so, wie Firestore abrechnet (in Dokumenten, nicht in Aufrufen, darum fängt er auch eine einzelne Abfrage, die bei jedem Start die ganze Historie liest). Der Test registriert sich, bekommt ein Jahr Trainings und prüft Obergrenzen: ein Start ≤ 6 Lesezugriffe (gemessen 3), ein Training mit zwei Sätzen ≤ 8 Schreibzugriffe (gemessen 2), alle Tabs ≤ 3 Lesezugriffe (gemessen 1), 70 s offen ohne Bedienung **0**. Er hat beim Einbau gleich einen Fehler gefunden: Mit `updatedAt >= Cursor` las jeder Start nach einer Gast-Übernahme alle übernommenen Tage neu, weil ein Batch allen Dokumenten denselben Zeitstempel gibt; seitdem `>`. Die Zahlen gibt der Test pro Schritt und Sammlung aus.
- **Trainings werden nur geändert nachgeladen** (`services/logSync.ts`, seit 13.12.2026): Eine einzige Abfrage hält die ganze Historie, Woche, 90 Tage und Jahr filtern die Bildschirme daraus (`hooks/useData.ts`); vorher waren es bis zu vier, jede einzeln abgerechnet. Beim Start kommt die Historie aus dem Gerätespeicher, vom Server nur, was seit dem letzten Abgleich einen neueren `updatedAt` hat (meist ein Lesezugriff statt einer pro Trainingstag). Gelöschte Tage findet danach eine Zählabfrage (ein Lesezugriff je 1000 Trainings); stimmt die Zahl nicht, wird einmal alles geladen. Eigene Einträge erscheinen sofort, auch offline. Geprüft ohne Firestore in `logSync.test.ts` und gegen den Emulator mit `npm run test:sync` (zwei Geräte: anlegen, löschen, abgleichen).
- Offline-first über `persistentLocalCache`: Writes landen sofort lokal und synchronisieren, sobald wieder Empfang da ist. Auch nach einem Neustart ohne Netz sind die Daten da (IndexedDB), und die Warteschlange geht nicht verloren. Ohne Empfang zeigt ein schmales Band oben „Offline · dein Training bleibt auf dem Gerät“ (`components/layout/OfflineBanner.tsx`, über die `online`/`offline`-Events, wie SentiaFlow), danach kurz „Wieder online · wird abgeglichen“. Die Speicheranzeige im Tracker sagt offline „Auf dem Gerät“ statt endlos „Speichert“: Firestore bestätigt einen Write erst, wenn der Server ihn hat. Geprüft in `e2e/offline.spec.ts` (Demo-Modus; die Warteschlange selbst ist die des SDK). Anders als SentiaFlow braucht GymFlow keinen eigenen Ausgangskorb: Die Anmeldung läuft im JS-SDK (nur E-Mail/Passwort), also funktioniert dessen Offline-Cache auch im iPhone-WebView, mit Long Polling wie bei Vitae.

## Statistik

Der Tab „Statistik“ lädt die Logs der letzten 12 Monate (höchstens 365 Reads) und berechnet alles clientseitig ([src/lib/stats.ts](src/lib/stats.ts)):

- **Diese Woche:** Wochenziel-Ring, Wiederholungen, Volumen (jeweils im Vergleich mit denselben Wochentagen der Vorwoche) und die Serie aktiver Wochen
- **Pro Woche:** Säulen über die letzten 12 Kalenderwochen, umschaltbar zwischen Wiederholungen, Sätzen und Volumen; die laufende Woche ist heller dargestellt
- **Muskelgruppen:** Sätze pro Muskelgruppe für 7, 30 oder 90 Tage; Hilfsmuskeln zählen optional mit ½
- **Aktivität:** Heatmap über 12 Monate auf dem Desktop bzw. 6 Monate auf dem Handy, Stufen nach Quartilen
- **Fortschritt:** schwerster Satz bzw. Wiederholungen pro Training und Übung, dazu Bestleistungen

Die Diagrammfarben stehen in [chartTheme.ts](src/features/stats/chartTheme.ts) und sind gegen die Kartenflächen auf Kontrast geprüft. Im Light Mode ist das Grün deshalb dunkler als die Akzentfarbe.

## Level & Erfolge

Im Profil zeigt GymFlow Level, Rang (Liga) und Erfolge. Logik: [gamificationService.ts](src/services/gamificationService.ts), Ränge: [ranks.ts](src/data/ranks.ts), Erfolge: [achievements.ts](src/data/achievements.ts).

- **XP:** 15 pro Satz, 150 pro Workout (= Trainingstag mit mindestens einem Satz), 500 Bonus an jedem 3. Tag am Stück (Tag 3, 6, 9, … einer Serie). Dazu ein Gewichts-Bonus: +1 XP je 20 kg Volumen eines Satzes, höchstens 15 XP pro Satz, damit absurde Gewichte nichts bringen. Beispiel: 12 Wdh. mit zwei 5-kg-Hanteln = 120 kg → +6 XP.
- **Gewicht je Hantel:** Alle Übungen mit Gewicht sind für zwei Kurzhanteln ausgelegt (Übungen mit dem eigenen Körpergewicht haben kein Gewichtsfeld). Eingetragen wird das Gewicht einer Hantel (Spalte „kg je Hantel“, ±1 kg), das Volumen zählt beide Hände (Wdh. × 2 × kg). Neue Übungen starten mit einem Satz à 10 Wiederholungen (die Katalog-Angabe `defaultSets × defaultReps` ist nur eine Empfehlung) und dem Hantelgewicht aus dem Profil („Meine Kurzhanteln“, Standard 5 kg, gespeichert als `users/{uid}.dumbbellKg`, 0,5–50 kg); Vorlagen behalten ihre geplanten Gewichte. Neue Einträge merken sich das in `perDumbbell`; ältere Einträge ohne das Feld gelten weiter als Gesamtgewicht und werden nicht verdoppelt. Bestleistungen und der Verlauf pro Übung zeigen das Gewicht je Hantel.
- **Level:** Für den Schritt von Level `n` auf `n + 1` braucht es `floor(100 · n^1,1)` XP (100, 214, 334, …). Bei rund 450 XP pro Workout und 3–4 Workouts pro Woche heißt das: Bronze nach ~12 Workouts, Silber nach ~54, Gold nach ~1,3 Jahren, Platin nach ~3, Diamant nach ~5,7 und Grandmaster nach ~9 Jahren. Die ursprünglich vorgesehene Kurve `500 · n^1,5` hätte für Gold ~4.400 Workouts gebraucht. Die Konstanten stehen oben in `gamificationService.ts`.
- **Ränge:** Eisen (1–9), Bronze (10–19), Silber (20–39), Gold (40–59), Platin (60–79), Diamant (80–99), Grandmaster (ab 100).
- **Abgeleitet statt vergeben:** XP werden bei jeder Änderung aus der gesamten Trainingshistorie neu berechnet, nicht pro Aktion aufaddiert. Weil Trainingstage bearbeitbar sind, ließen sich XP sonst durch Löschen und erneutes Anlegen von Sätzen farmen, und Korrekturen an alten Tagen würden sie verfälschen. Wer Sätze löscht, verliert die XP dafür wieder. Erfolge bleiben dagegen dauerhaft freigeschaltet.
- **Erst am nächsten Tag gutgeschrieben:** Gezählt werden nur abgeschlossene Tage (vor heute). Der laufende Tag erscheint als „+X XP für heute“ im Tracker und im Profil, Level-Up, Erfolge und Toasts kommen erst am nächsten Tag. So bringt eine versehentlich angelegte und wieder gelöschte Übung weder XP noch einen dauerhaften Erfolg. Nachträge an vergangenen Tagen zählen sofort, weil diese Tage schon abgeschlossen sind.
- **Sync:** Der `GamificationProvider` lädt alle Trainingstage (ein kleines Dokument pro Tag), berechnet den Stand und spiegelt ihn in `users/{uid}`. Bei einem Level-Up, neuen Rang oder Erfolg erscheint ein Toast. Der erste Sync eines Kontos mit bestehender Historie läuft still, damit nicht alles auf einmal gefeiert wird.
- **Grenze ohne Server:** Die Rules prüfen nur Form und Plausibilität der XP-Felder. Da der Client sie berechnet, könnte ein manipulierter Client sich eigene XP schreiben, aber nie die eines anderen. Für eine Rangliste müsste die Berechnung in eine Cloud Function (Blaze-Tarif).

## Training im Tracker

Gebaut für den Ablauf „Satz machen, eintragen, Pause, nächster Satz“ mit einer Hand.

- **Nur erledigte Sätze werden gespeichert.** Eine neue Übung hat 0 Sätze, kommt aber mit aufgeklapptem Satz 1 (bei einer Vorlage nur die erste Übung). **„Satz hinzufügen“** öffnet den nächsten Satz mit vorbelegten Werten in den Steppern, **„Satz abhaken“** speichert ihn; mit ✕ wird er verworfen. Gespeicherte Sätze öffnet ein Tipp zum Korrigieren (Änderungen gelten sofort, „Satz abhaken“ oder die Kopfzeile „Satz n ˄“ klappt wieder zu); der Papierkorb an jeder Zeile fragt „Satz n löschen?“, bevor er löscht. Bis zum Abhaken ist er nur ein Entwurf; der liegt pro Übung in `localStorage` ([setDrafts.ts](src/lib/setDrafts.ts)) und übersteht so Tab-Wechsel, Neuladen und das Öffnen eines älteren Satzes (nach 12 Stunden verfällt er). Eine versehentlich hinzugefügte Übung zählt so für nichts: Statistik, Heatmap und Wochenstreifen beachten nur Tage mit mindestens einem Satz (`trainingDays` in [stats.ts](src/lib/stats.ts)).
- **Woher die vorbelegten Werte kommen** ([plannedSet.ts](src/lib/plannedSet.ts)): Satz n der letzten Einheit dieser Übung vor dem gewählten Tag, sonst die Werte der Vorlage (`plannedSets` am Eintrag), sonst eine Kopie des letzten Satzes von heute, sonst 10 Wiederholungen mit dem eigenen Hantelgewicht. Ältere Einträge mit Gesamtgewicht statt Gewicht je Hantel liefern nur die Wiederholungen.
- **Die 3D-Figur begleitet das Training** ([WaveFigure.tsx](src/features/exercises/animation/WaveFigure.tsx)): In der Übungsauswahl hat jede Übung ein Vorschaubild (bewegt sich beim Überfahren mit der Maus), aufgeklappt läuft sie groß neben der Beschreibung; das Info-Feld einer Übung in „Heute“ zeigt sie neben der Anleitung. In der Vorschau der Trainingswelle macht sie eine Wiederholung im eingestellten Tempo vor, während der Welle jede Wiederholung synchron zum Punkt. `waveProgress` in [poses.ts](src/features/exercises/animation/poses.ts) rechnet die Höhe der Welle in das Animationsbild um; Fortschritt 0 ist die Startposition des Satzes, außer bei `waveStart: 'to'` (Thrusters). Ein Test prüft für jede Übung, dass Welle und Animation in dieselbe Richtung laufen. Im Tracker wird die Figur nachgeladen (`lazyFigures.ts`), der Startbundle bleibt fast gleich groß.
- **„Letztes Mal“** steht unter dem Übungsnamen mit allen Wiederholungszahlen („12, 10, 8 Wdh. mit 8 kg“), weil man sich mit einem festen Hantelpaar vor allem über Wiederholungen steigert.
- **Satz-Timer** ([restTimer.ts](src/lib/restTimer.ts), [features/rest/](src/features/rest/)): Jeder abgehakte Satz von heute startet die Pause (Einstellung unter „Einstellungen“, 30 s bis 5 min, Standard 90 s, pro Gerät). Die Leiste über der Tab-Leiste bleibt auf allen Tabs, mit ±15 s und Beenden; danach zählt sie die Überzeit. Gespeichert sind nur Startzeit und Dauer in `localStorage`, darum stimmt sie auch nach Neuladen oder gesperrtem Bildschirm. Während der Pause hält die Wake-Lock-API den Bildschirm an. Am Ende kommen drei Töne über Web Audio ([sound.ts](src/lib/sound.ts)), freigeschaltet beim Tipp auf ✓, wie iOS es verlangt. Vibration gibt es auf dem iPhone nicht.

## Motivation & Komfort

- **Bestleistungen feiern:** Schlägt ein Satz den bisherigen Rekord einer Übung (schwerstes Gewicht, bei Körpergewichtsübungen die meisten Wiederholungen), erscheint ein Reward-Toast mit altem und neuem Wert. Die App wartet 1,5 Sekunden, bis das Gewicht nicht mehr verändert wird, und meldet jede Übung höchstens einmal pro Tag. Rekorde aus der Vergangenheit lösen beim Start nichts aus. Logik: [records.ts](src/lib/records.ts).
- **Trainingsvorlagen:** Im Tracker unter „Vorlagen“: neun mitgelieferte Vorlagen (Push, Pull, Beine & Core, Arme & Schultern, Ganzkörper, Profi, Ohne Hanteln, Hantelbank: Oberkörper und Ganzkörper) und eigene, die man aus einem eingetragenen Tag speichert, mit allen Sätzen und Gewichten. Beim Anwenden kommen nur Übungen dazu, die an dem Tag noch fehlen, und zwar ohne Sätze: Die Werte der Vorlage füllen nur die Vorschau von Übungen, die man noch nie gemacht hat. Sonst gilt das letzte Mal.
- **Wochenrückblick:** Montag bis Mittwoch oben im Tab „Heute“: Trainingstage gegenüber dem Wochenziel, Sätze und Volumen im Vergleich zur Woche davor, neue Bestleistungen und freigeschaltete Erfolge der Woche. Wegklicken gilt pro Gerät für diese Woche. Logik: [weeklyRecap.ts](src/lib/weeklyRecap.ts).
- **Körpergewicht:** Im Profil: Eintrag pro Tag, Veränderung über 30 Tage und Verlauf der letzten 90 Tage.
- **CSV-Export:** Im Profil, für Trainingsdaten (eine Zeile pro Satz) und Körpergewicht. Format für deutsches Excel: Semikolon, Dezimalkomma, UTF-8 mit BOM. Die Datei entsteht im Browser, es wird nichts hochgeladen.

## Einführung (Onboarding)

Beim ersten Start zeigt GymFlow eine kurze Tour in fünf Schritten: Begrüßung, Tracker, Übungen mit Animation, Level & XP und das Wochenziel (direkt wählbar). Sie erscheint, solange `users/{uid}.onboardingCompletedAt` fehlt, also auch nach einem Neuladen mitten in der Tour und auf jedem Gerät, bis sie abgeschlossen oder übersprungen wird. Gesetzt wird das Feld mit der Serverzeit, und die Rules erlauben es nur einmal und nur dem Nutzer selbst. Im Profil lässt sich die Tour über „Einführung ansehen“ jederzeit wieder öffnen, ohne dass sich am gespeicherten Status etwas ändert. Der Code der Tour wird nur geladen, wenn sie gebraucht wird.

## Ladezeit

Beim Start lädt GymFlow rund 344 KB (gzip). Den Großteil machen Firestore (171 KB, nötig für Echtzeit und Offline-Cache) und React (68 KB) aus. Was dafür sorgt, dass es nicht mehr wird:
- **Tabs lazy:** Übungen, Statistik (inkl. Recharts, 119 KB), Einstellungen, Profil und Admin sind eigene Chunks und werden nach dem Start im Leerlauf vorgeladen.
- **Framer Motion per `LazyMotion`:** Die Komponenten heißen `m.*` statt `motion.*`; die Animations-Engine (19 KB) kommt als eigener Chunk direkt nach dem ersten Rendern. `strict` meldet versehentliche `motion.*`-Komponenten als Fehler.
- **Firebase Auth über `initializeAuth`** statt `getAuth`, damit der ungenutzte Code für Popup-/Redirect-Logins entfällt.
- Firebase und React liegen in eigenen, lange cachebaren Chunks; ein App-Update lädt sie nicht neu.

## PWA

GymFlow lässt sich als App installieren: über `public/manifest.webmanifest` mit Icons und einen Service Worker (`public/sw.js`, nur im Production-Build registriert), der die App-Hülle offline bereithält. Die Trainingsdaten selbst puffert Firestore offline. Die Installation setzt HTTPS voraus, deshalb läuft GymFlow auf Vercel.

## Native App (iOS/Android, Capacitor)

Derselbe Vite-Build läuft in einer nativen Hülle: `capacitor.config.ts`, Projekte in `ios/` und `android/`, Bundle-ID `com.karstenlamest.gymflow`. Die Unterschiede zur PWA stehen gesammelt in `src/lib/native.ts`: kein Service Worker und keine Zeile „App installieren“, Firestore mit Single-Tab-Cache und Long Polling (WKWebView), kein Analytics, kein Web-App-Check (reCAPTCHA läuft nicht unter `capacitor://localhost`), Android-Zurück-Taste.

```bash
npm run cap:ios       # Build + Sync, öffnet Xcode (nur auf einem Mac)
npm run cap:android   # dasselbe für Android Studio
npm run cap:run:android  # Build + Sync, startet die App im Android-Emulator oder auf einem Handy
npm run cap:sync      # nur Build + Sync, z. B. nach Code-Änderungen
node scripts/generate-app-assets.mjs && npm run cap:assets   # Icons und Splash neu erzeugen
```

- **Icons und Splash** entstehen aus derselben Hantelscheibe wie `public/icon.svg`: `scripts/generate-app-assets.mjs` schreibt die Vorlagen nach `assets/`, `cap:assets` rendert daraus alle Größen (nur iOS und Android, die PWA-Icons bleiben unberührt). Das iOS-Icon hat keinen Alphakanal, sonst lehnt der App Store es ab.
- **Android unter Windows:** `..ndroid-app.ps1 gymflow` im Antigravity-Ordner startet den Emulator (AVD `Pixel_9`), baut, installiert und öffnet die App; die WebView lässt sich in Chrome unter `chrome://inspect` debuggen. iOS braucht einen Mac. `plugins.SystemBars.style: 'DARK'` in `capacitor.config.ts` hält die Statusleisten-Symbole hell: Capacitors eigene Systemleisten-Steuerung richtet sich sonst nach dem Systemdesign und malt auf einem hellen Android dunkle Symbole über den dunklen Kopf. Den Startbildschirm ab Android 12 zeichnet das System selbst aus `windowSplashScreenBackground` (`android/app/src/main/res/values/styles.xml`), nicht aus `@drawable/splash`.
- **App Store:** `ios/App/App/Info.plist` setzt Deutsch und Englisch, nur Hochformat auf dem iPhone und `ITSAppUsesNonExemptEncryption = false` (keine Exportfrage beim Upload). `ios/App/App/PrivacyInfo.xcprivacy` deklariert, was erhoben wird: E-Mail, Name, Konto-ID, Kaufhistorie, Trainingsdaten, Körpergewicht, alles mit dem Konto verknüpft, nur für die App-Funktion, kein Tracking. Die Angaben unter „App-Datenschutz“ in App Store Connect müssen dazu passen.
- Gebaut wird mit den Firebase-Werten aus `.env.local`. Ohne sie startet auch die native App im Demo-Modus.
- **Käufe (RevenueCat):** `src/services/purchases.ts` ist nur nativ und nur mit Schlüssel aktiv (`VITE_REVENUECAT_IOS_KEY`, `VITE_REVENUECAT_ANDROID_KEY` in `.env.local`, die öffentlichen `appl_`/`goog_`-Keys, nie `sk_`). Einrichtung: in RevenueCat die App mit Bundle-ID anlegen, den In-App-Purchase-Key (P8) aus App Store Connect hochladen, die Berechtigung **`premium`** anlegen, Produkte (Monat/Jahr als Abo in einer Gruppe, optional Lifetime als Non-Consumable) zuordnen und eine Offering als *Current* markieren (Pakete `$rc_monthly`, `$rc_annual`, `$rc_lifetime`). Käufe testen nur auf einem echten Gerät mit Sandbox-Tester. Ohne Schlüssel zeigt die Paywall „derzeit keine Angebote“ und Premium gibt es nur über den Admin.
- **Rechtliches:** `public/privacy.html` und `public/terms.html` (eigenes Stylesheet `public/legal.css`). Die App verlinkt immer die absoluten URLs auf Vercel (`src/lib/legal.ts`), damit sie in der nativen App im Browser aufgehen. Name und E-Mail des Anbieters stehen drin; **vor dem Store-Upload noch Straße und PLZ eintragen** (gelb markiert). In App Store Connect die Datenschutz-URL eintragen und bei Abos den Link zu den Nutzungsbedingungen (oder Apples Standard-EULA) in die Beschreibung.
- **Absturzberichte (Sentry):** `src/lib/crashReporting.ts`, aus, solange `VITE_SENTRY_DSN` leer ist; dann wird das SDK gar nicht geladen. Keine Konsolen-Breadcrumbs, kein Tracing, nur die Konto-ID, nie E-Mail oder Trainingsdaten. Render-Abstürze meldet `onUncaughtError` in `main.tsx`.
- **Launch-Reihenfolge:** [docs/release/launch-checklist.md](docs/release/launch-checklist.md).
- **App Review:** Ein Demo-Konto (Benutzername + Passwort) in den Review-Notizen angeben und erwähnen, wo „Konto löschen“ ist (Avatar oben rechts → Profil → Konto). Für die Prüfung der Paywall braucht das Konto **kein** Premium.

## Hosting

GymFlow liegt auf **Vercel** unter **https://gym-flow-alpha-six.vercel.app**. Das Vercel-Projekt ist mit dem GitHub-Repo verbunden: Jeder Push auf `main` wird automatisch gebaut und veröffentlicht. Die Firebase-Config steht dort als Umgebungsvariablen (`VITE_FIREBASE_*`, wie in `.env.example`); fehlen sie, läuft online der Demo-Modus. Die Domain muss in der Firebase Console unter Authentication → Einstellungen → Autorisierte Domains stehen.

Nicht über Vercel laufen die **Security Rules**. Nach jeder Änderung an `firestore.rules`:

```bash
npx firebase-tools deploy --only firestore:rules --project gymflow-917db
```

## Struktur

```
src/
  types/models.ts            Domain-Typen (Exercise, WorkoutLog, …)
  data/exercises.ts          Fester Übungskatalog inkl. Ausführungserklärungen
  data/muscleGroups.ts       Labels & Farben
  data/ranks.ts              Ränge (Ligen) mit Level-Schwellen, Farben, Icons
  data/achievements.ts       Erfolge (Schwellenwerte auf Trainingskennzahlen)
  data/templates.ts          Mitgelieferte Trainingsvorlagen
  services/                  Repository-Interface + Firestore- und localStorage-Implementierung
  services/gamificationService.ts  XP-Kurve, Level, Rang, Erfolge, Level-Up-Erkennung
  lib/stats.ts               Auswertungen für das Dashboard
  lib/records.ts             Bestleistungen und deren Verbesserungen
  lib/weeklyRecap.ts         Wochenrückblick (letzte Woche vs. Woche davor)
  lib/bodyWeight.ts          Körpergewicht: Eingabe, Trend, Diagrammpunkte
  lib/csv.ts                 CSV-Export für Excel
  lib/exerciseHistory.ts     Einheiten pro Übung, „Letztes Mal“
  lib/plannedSet.ts          Vorbelegte Werte des nächsten Satzes
  lib/restTimer.ts           Satz-Timer: Restzeit, Anzeige, Einstellung
  lib/sound.ts               Ton am Pausenende (Web Audio)
  lib/pwa.ts                 Service-Worker-Registrierung, Install-Prompt
  lib/passwords.ts           Sichere Startpasswörter für neue Konten
  lib/usernames.ts           Benutzernamen: Format, Normalisierung, Vorschlag aus dem Namen
  auth/                      AuthProvider, useAuth/useSession, deutsche Fehlermeldungen
  hooks/                     useLogsInRange, useAllLogs, useAllUsers, useDayDraft, useTheme
  components/                AppShell (Sidebar/TabBar), Sheet, Toasts, SegmentedControl, NumberStepper, AnimatedNumber
  features/tracker/          Daily Tracker (WeekStrip, DaySummary, ExerciseEntryCard, ExercisePicker, TemplateSheet, WeeklyRecapCard)
  features/rest/             Satz-Timer: Provider (Speicher, Ton, Wake Lock) und Pausenleiste
  features/exercises/        Übungskatalog und Detail-Sheet; animation/ mit 3D-Skelett, Posen, Kamera und SVG-Figur
  features/stats/            Statistik-Dashboard (Recharts, lazy geladen)
  features/auth/             Login-Screen (inkl. Passwort vergessen), Kein-Zugang-Screen
  features/admin/            Nutzerverwaltung: Liste (mit Level), Anlegen, Bearbeiten, Sperren, Löschen
  features/gamification/     GamificationProvider (Sync + Toasts), GamificationDashboard (Level, Rang, Erfolge), RankBadge/LevelBadge
  features/onboarding/       Einführung beim ersten Start (lazy geladen)
  features/profile/          Profil: Konto, Level & Erfolge, Körpergewicht, Export, Passwort ändern, Wochenziel, Darstellung, App installieren, Einführung
  test/fixtures.ts           Testdaten-Bausteine für die Unit-Tests (*.test.ts neben dem Code)
public/                      Manifest, Icons, Service Worker
firestore.rules              Security Rules (RBAC)
tests/                       Rules-Tests gegen den Firestore-Emulator
.github/workflows/ci.yml     CI: Lint, Unit-Tests, Build, Rules-Tests
```
