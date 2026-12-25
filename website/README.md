# Smart Dashboard Docs Website (Astro Starlight)

Diese eigenständige Dokumentations-Website liegt im Unterordner `website/` desselben Repos und übernimmt automatisch alle Inhalte aus:

- `docs/de/` & `docs/en/` (Guides & alle 12 Paket-Dokumentationen)
- `docs/images/` (Hero-Banner & Screenshots)
- `src/packages/*/index.ts` & `src/locales/*.json` (generiert automatisch den kompletten Widget-Katalog inkl. `src/data/catalog.json`)
- `CHANGELOG.md` & `ROADMAP.md`

## Lokal starten

```bash
cd website
npm install
npm run dev
```

Vor jedem `dev` und `build` läuft automatisch `node ../scripts/sync-website-docs.mjs`. Du pflegst Texte also **nur einmal** im Hauptprojekt.

## Veröffentlichen (GitHub Pages)

Der Workflow `.github/workflows/docs.yml` ist bereits vorbereitet:

1. Änderungen nach GitHub pushen.
2. In GitHub unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stellen.
3. Bei jedem Push auf `main` (mit Änderungen an Doku, Paketen, `CHANGELOG.md`, `ROADMAP.md` oder `website/`) baut und veröffentlicht GitHub die Website automatisch.

Alternativ kannst du **Cloudflare Pages** oder **Vercel** mit Root Directory `website` verbinden (Build-Command: `npm run build`, Output Directory: `dist`).

## Screenshots erstellen

Du kannst Screenshots entweder manuell in `docs/images/` ablegen (siehe `docs/images/README.md`) oder automatisch mit dem vorbereiteten Playwright-Skript aufnehmen:

```bash
npm install -D playwright
npx playwright install chromium
node scripts/capture-docs-screenshots.mjs --url http://localhost:3000
```
