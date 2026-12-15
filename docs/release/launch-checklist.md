# App-Store-Launch

Eine geordnete Liste vom heutigen Stand bis „Zur Prüfung einreichen“, aufgebaut wie die
Launch-Checkliste von journalapp. Von oben nach unten abarbeiten; die Reihenfolge folgt den
Abhängigkeiten. Stand: 06.12.2026.

## Erledigt

- Native Hülle (Capacitor 8), Bundle-ID `com.karstenlamest.gymflow` auf iOS und Android gleich
- App-Icon ohne Alphakanal, Splash, Deutsch und Englisch, `ITSAppUsesNonExemptEncryption = false`
- Datenschutz-Manifest `ios/App/App/PrivacyInfo.xcprivacy` (E-Mail, Name, Konto-ID, Kaufhistorie,
  Training, Körpergewicht, Absturzdaten; kein Tracking)
- Selbst-Registrierung, weiche E-Mail-Bestätigung, Gast → Konto mit Datenübernahme
- **Konto löschen in der App** (Richtlinie 5.1.1(v)): Avatar oben rechts → Profil → Konto → „Konto löschen“
- Paywall mit Preis, Verlängerungshinweis, „Käufe wiederherstellen“ und Links zu Nutzungsbedingungen
  und Datenschutz (Richtlinie 3.1.2), Premium aus der RevenueCat-Berechtigung (journalapp ADR 0005)
- Kein Google-Login, also ist Sign in with Apple nicht nötig (Richtlinie 4.8)
- Sentry eingebaut, aber aus, bis `VITE_SENTRY_DSN` gesetzt ist (`src/lib/crashReporting.ts`)
- Rechtstexte mit Name und E-Mail des Anbieters; Datenschutzerklärung nennt Firebase, RevenueCat,
  Vercel und Sentry

## 1. Rechtliches 🔴

- [x] **Straße, Hausnummer und PLZ** in `public/privacy.html` und `public/terms.html` (12.12.2026).
- [x] https://gym-flow-alpha-six.vercel.app/privacy.html, `/terms.html` und `/support.html` zeigen die
  statischen Seiten, nicht die App (geprüft 11.12.). Nach dem Eintragen der Adresse erneut prüfen.

## 2. Backend

- [x] **Rules deployt** am 11.12.2026 nach 132 grünen Emulator-Tests (Registrierung, Premium-Sperre,
  Konto löschen). Bei Änderungen erneut:
  `npx firebase-tools deploy --only firestore:rules --project gymflow-917db`
- [ ] Firebase Console → Authentication → Einstellungen → Nutzeraktionen: „Registrierung“ und
  „Löschen“ **an**.
- [ ] E-Mail-Vorlagen „Adresse bestätigen“ und „Passwort zurücksetzen“ auf Deutsch prüfen.
- [ ] Firebase Analytics im Web: `VITE_FIREBASE_MEASUREMENT_ID` in Vercel leeren (sonst braucht es
  einen Einwilligungsdialog nach § 25 TDDDG).
- [ ] App Check **nicht erzwingen**, solange die native App keinen nativen Anbieter hat.

## 3. App Store Connect und Käufe

- [ ] Apple Developer Program, **Paid Applications Agreement**, Bank- und Steuerdaten.
- [ ] Prüfen, ob der Name „GymFlow“ im App Store frei ist; sonst einen Untertitel-Namen wählen
  (z. B. „GymFlow – Kurzhantel-Training“).
- [ ] Neue App: Bundle-ID `com.karstenlamest.gymflow`, Sprachen Deutsch (primär) und Englisch,
  Kategorie **Health & Fitness**, Altersfreigabe 4+.
- [ ] Produkte (Preise entschieden am 13.12.2026, Details in [../setup/revenuecat.md](../setup/revenuecat.md)):
  Monatsabo **3,99 €** und Jahresabo **29,99 €** in einer Gruppe `Premium`, Lifetime **59,99 €** als
  Non-Consumable.
- [ ] RevenueCat Schritt für Schritt mit allen Werten: [../setup/revenuecat.md](../setup/revenuecat.md).
  App, P8-Key, Berechtigung **`premium`**, Produkte, Offering als *Current*
  (Pakete `$rc_monthly`, `$rc_annual`, `$rc_lifetime`); `VITE_REVENUECAT_IOS_KEY` (`appl_…`) in `.env.local`.
- [ ] Sandbox-Tester anlegen.

## 4. Xcode

- [ ] Signing: automatisch, Version 1.0, Build 1. Seit 11.12. steht das Team `DN7TDCWFA9` im Projekt;
  das ist das kostenlose Personal Team, nach dem Beitritt zum Developer Program durch die neue Team-ID ersetzen.
- [x] **iPad entschieden (11.12.): 1.0 nur fürs iPhone** (`TARGETED_DEVICE_FAMILY = 1`), also keine
  iPad-Screenshots und keine Prüfung auf dem iPad.
  **Schalter (13.12.2026):** `npm run ipad:on` baut eine echte iPad-App zum
  Ausprobieren (iPad oder iPad-Simulator), `npm run ipad:off` schaltet zurück,
  `npm run ipad:status` zeigt den Stand. `npm run check:release` schlägt fehl,
  solange er an ist, außer `IPAD_RELEASE=1` sagt, dass das iPad bewusst mitgeht
  (dann: 13″-iPad-Screenshots und ein Test auf dem iPad). Ist eine Version mit
  iPad draußen, können spätere sie nicht mehr streichen.
- [ ] Optional Sentry: Projekt auf sentry.io anlegen, `VITE_SENTRY_DSN` in `.env.local` und Vercel.

## 5. Build und Upload

```bash
npm run build && npx cap sync ios
```

- [ ] `npm run check:release` ist komplett grün (Store-Schlüssel, Rechtsseiten, Icons).
- [ ] Xcode → Schema **App**, Ziel **Any iOS Device (arm64)** → Product → **Archive** → Distribute App →
  App Store Connect → Upload. Zuerst über **TestFlight** auf dem eigenen iPhone testen.

## 6. Store-Eintrag und Datenschutz-Angaben

- [x] Screenshots 6,9″ (1320 × 2868 px), Deutsch und Englisch: `npm run screenshots` →
  `docs/release/screenshots/` (Heute mit Sätzen, Satz-Modus, Übungen mit 3D-Figur, Statistik, Profil mit Level).
  Nach Änderungen an der Oberfläche neu erzeugen.
- [x] Texte (Name, Untertitel, Werbetext, Schlüsselwörter, Beschreibung, DE/EN) in
  [store-listing.md](store-listing.md), Längen geprüft.
- [x] **Support-URL** `https://gym-flow-alpha-six.vercel.app/support.html` (`public/support.html`).
- [ ] Texte, Screenshots, Support-URL und **Datenschutz-URL**
  `https://gym-flow-alpha-six.vercel.app/privacy.html` in App Store Connect eintragen; nach dem Push prüfen,
  dass `/support.html` die Seite zeigt und nicht die App.
- [ ] **App-Datenschutz** passend zum Manifest, nicht „keine Daten“ ankreuzen:

  | Daten | Zweck | Erhoben | Tracking |
  |---|---|---|---|
  | E-Mail, Name, Nutzer-ID | Konto, Anmeldung | ja (Firebase Auth/Firestore) | nein |
  | Fitness (Training) | App-Funktion | ja (Firestore) | nein |
  | Gesundheit (Körpergewicht, freiwillig) | App-Funktion | ja (Firestore) | nein |
  | Kaufhistorie | In-App-Käufe | ja (RevenueCat) | nein |
  | Absturzdaten | Stabilität | nur mit Sentry-DSN | nein |

## 7. Prüfung und Einreichen

- [ ] Gerätetest: Ton am Pausenende (stumm, mit Musik), Bildschirm bleibt an, Pause nach Sperren
  (siehe `NEXT_STEPS.md` → „Kernablauf auf dem iPhone prüfen“).
- [ ] Live-Test: Registrieren, Bestätigungsmail, Gast-Daten übernehmen, Premium vom Admin, Konto
  löschen (der Login muss auch in Authentication → Nutzer weg sein).
- [ ] Ein Sandbox-Kauf und „Käufe wiederherstellen“ auf einem echten Gerät.
- [ ] 🔴 **Demo-Konto** für App Review, Zugangsdaten in die Review-Notizen. Notiz: „Tap ‚Als Gast
  ausprobieren‘ to use the app without an account. Premium can be bought as a guest; creating an account later is
  optional and takes the purchase along. Delete account: Profile → Account.“ (Registrierung vor einem
  Kauf ist ein bekannter Ablehnungsgrund nach 5.1.1, deshalb kaufen Gäste seit 15.12.2026 ohne Konto.)
- [ ] Build wählen → **Zur Prüfung einreichen** (meist 24–48 h).

## Später

- Android (Google Play): `VITE_REVENUECAT_ANDROID_KEY`, Data-Safety-Formular, Konto-löschen-URL.
- RevenueCat-Webhook (Blaze-Plan), damit in der App gekauftes Premium auch im Web gilt.
- Native Abstürze (nicht nur JavaScript) bräuchte `@sentry/capacitor`.
