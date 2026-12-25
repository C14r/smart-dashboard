# Schritt-für-Schritt-Anleitung: Doku-Website fertigstellen & live schalten

Diese Checkliste zeigt dir alles, was du nach dem aktuellen Stand noch kurz selbst erledigen musst.

---

## Schritt 1: Änderungen zu GitHub pushen

Stelle sicher, dass alle neuen und geänderten Dateien auf GitHub im Branch `main` liegen – insbesondere:

- `website/` (Astro-Starlight-Website)
- `.github/workflows/docs.yml` (automatischer Build & Deploy)
- `scripts/sync-website-docs.mjs` (Synchronisiert Doku, Bilder & Widget-Katalog)
- `scripts/capture-docs-screenshots.mjs` (optionaler Screenshot-Helfer)
- `docs/de/` & `docs/en/` (inkl. aktualisierter Haushalts-Doku)
- `tsconfig.json` & `tsconfig.server.json` (damit `npm run typecheck` sauber durchläuft)

---

## Schritt 2: Lokal kurz ansehen *(optional, aber empfohlen)*

Führe auf deinem Rechner im Projektordner aus:

```bash
cd website
npm install
npm run dev
```

Danach öffnest du die angezeigte Adresse (meistens `http://localhost:4321`) im Browser und prüfst kurz:

- [ ] Startseite sieht auf Deutsch und Englisch gut aus
- [ ] Sprachumschalter (oben rechts) wechselt sauber zwischen **Deutsch** und **English**
- [ ] Im **Widget-Katalog** erscheinen alle 12 Pakete und 70 Widgets
- [ ] Links zu **Guides**, **Paketen**, **Changelog** und **Roadmap** funktionieren

Zum Beenden im Terminal `Strg + C` drücken.

---

## Schritt 3: GitHub Pages einmalig aktivieren

1. Öffne dein Repository auf GitHub.
2. Gehe zu **Settings** → **Pages**.
3. Wähle unter **Build and deployment → Source** den Eintrag **GitHub Actions** aus.
4. Wechsle oben im Repo zu **Actions**.
   - Wenn der Workflow **Deploy Docs Website** noch nicht automatisch gestartet ist, klicke links darauf und rechts auf **Run workflow** (`main`).
5. Sobald der Lauf grün ist, steht die fertige Live-URL direkt unter **Settings → Pages** (typischerweise `https://<dein-name>.github.io/smart-dashboard/`).

> **Alternative (Cloudflare Pages / Vercel):** Wenn du lieber dort hostest, verbinde einfach dein Repo und stelle als **Root Directory** `website`, als **Build command** `npm run build` und als **Output directory** `dist` ein.

---

## Schritt 4: Screenshots erstellen *(optional in 2 Wegen)*

Aktuell wird das Hero-Banner (`docs/images/hero-banner.jpg`) bereits automatisch eingebunden. Für echte Screenshots der Oberfläche hast du zwei Möglichkeiten:

### Weg A — Schnell von Hand (für den Start völlig ausreichend)
1. Starte Smart Dashboard im **Demo-Modus** (oder mit dem **Showcase**-Preset).
2. Mache Screenshots (`1440×900`) und speichere sie unter `docs/images/`:
   - `screenshot-dashboard.png` (Hauptansicht)
   - `screenshot-glass-mode.png` (Glas-Modus mit Hintergrundbild)
   - `screenshot-arrange-search.png` (Command Bar oder Anpassen-Modus)
3. Danach kannst du die Bilder in den gewünschten Seiten unter `docs/de/` / `docs/en/` einbinden (als `![Beschreibung](/images/dateiname.png)`) und in der `README.md` die Kommentarzeichen bei **Workspace Screenshots** entfernen.

### Weg B — Automatisch per Playwright (für alle Kacheln in Light & Dark)
1. Starte dein Smart Dashboard lokal, z. B. unter `http://localhost:3000` (im Demo-Modus).
2. Führe in einem zweiten Terminal im Hauptordner aus:

   ```bash
   npm install -D playwright
   npx playwright install chromium
   node scripts/capture-docs-screenshots.mjs --url http://localhost:3000
   ```

3. Prüfe die erzeugten Bilder in `docs/images/` und `docs/images/widgets/`.
4. Lösche unbrauchbare Bilder, falls nötig, und binde die schönsten in den Paket-Seiten (`docs/de/pkg-*.md` & `docs/en/pkg-*.md`) ein.

---

## Schritt 5: So pflegst du die Doku danach (minimaler Aufwand)

Du musst in `website/` **nichts doppelt pflegen**:

- **Neue Widgets / Größen / Texte im Code** → landen beim nächsten Build automatisch im **Widget-Katalog** und in `website/src/data/catalog.json`.
- **Anleitungen & Paket-Erklärungen** → einfach nur in `docs/de/` und `docs/en/` ändern.
- **Änderungen & Pläne** → einfach wie gewohnt `CHANGELOG.md` und `ROADMAP.md` pflegen.
- **Bilder** → einfach in `docs/images/` ablegen.
- Nach dem **Push auf `main`** baut GitHub die Website automatisch neu.

---

## Schritt 6: Kurzer End-Check auf der Live-Website

- [ ] Startseite & Hero-Bild laden ohne Fehler (auch bei Unterpfad `/smart-dashboard/`)
- [ ] Suche findet z. B. `Einkaufsliste`, `Docker`, `Hue` und `FRITZ!Box`
- [ ] Dark Mode & Light Mode in der Doku sind gut lesbar
- [ ] „Diese Seite bearbeiten“-Link führt ins richtige GitHub-Verzeichnis
- [ ] URL der Doku-Website oben in den GitHub-Repo-Details (Zahnrad bei **About → Website**) eintragen
