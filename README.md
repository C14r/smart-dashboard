# Smart Dashboard

![Smart Dashboard Hero Banner](docs/images/hero-banner.jpg)

A modular, self-hosted startpage, smart-home control center, and homelab dashboard built with React, TypeScript, Tailwind CSS, Express, and Vite PWA. Designed for Raspberry Pi, Docker, and local servers with server-side persistence, write-only secret storage, live integrations, portable JSON backups, and installable PWA support.

> **Bilingual in-app guides:** Everyday usage tips and concise package checklists are also built directly into the app under **Settings → Documentation** (English & German).

---

## Table of Contents

- [What You Can Do With Smart Dashboard](#what-you-can-do-with-smart-dashboard)
- [Packages & Widgets](#packages--widgets)
- [Workspace Screenshots](#workspace-screenshots)
- [Quick Start & Self-Hosting](#quick-start--self-hosting)
- [Developer & Extension Guide](#developer--extension-guide)

---

## What You Can Do With Smart Dashboard

- **Multi-Dashboard Bento Grids**: Create as many dashboards as you need (e.g., _Home_, _Homelab_, _Shop_, _Family_), switch from the header or tile shortcuts, and customize grid columns, tile sizes (`1x1` up to `5x2` / `3x4`), spacing, and custom uploaded wallpapers per dashboard.
- **Squircle Design & Per-Dashboard Glass Mode**: Choose Light, Dark, or System themes, pick global accent colors, and enable frosted-blur **Glass Mode** globally as a default or override it individually per dashboard.
- **Drag-and-Drop Arrange Mode**: Enter **Arrange** mode (or press `/arrange`) to reorder tiles, drag bottom-right resize handles, duplicate tiles, hide unused widgets without losing config, and insert sections or spacers.
- **Keyboard-First Command & Search Bar**: Focus anywhere with `/` or `Ctrl/Cmd+K`:
  - `!` **Quick Jumps** to bookmarks and dashboards (with optional aliases).
  - `?` **Scoped Searches** (`?w`, `?gh`, `?yt`, `?maps`, and custom providers with inline tag chips).
  - `/` **Slash Commands** (`/hue:*`, `/docker:*`, `/arrange`, `/theme`, `/refresh`, `/settings`).
  - **Built-in Live Tools**: Inline calculator, unit & temperature converter, hex/RGB color preview, Unix timestamp converter, clipboard URL/query detection, and server-backed frecency history.
- **Protected Credentials & Optional Login**: Passwords, API tokens, and private calendar URLs are stored write-only on the server (`DATA_DIR/secrets.json`, `0o600`), referenced safely as `{{secret:NAME}}`, and never returned to the browser. Optionally protect the entire dashboard with `DASHBOARD_ACCESS_PASSWORD` (signed `HttpOnly` cookie with brute-force throttling).
- **Workspace Presets & Demo Mode**: Start clean with **Minimal (Production)**, explore everything with **Demo Setup**, or preview tile sizes with **Widget Showcase**—and toggle sample data anytime via Demo Mode in System settings.
- **Portable Backup & Installable PWA**: Export or restore full JSON bundles (including uploaded wallpapers) and install Smart Dashboard as a standalone desktop or mobile app with offline status awareness.

---

## Workspace Screenshots

> Add your own live captures to [`docs/images/`](docs/images/README.md) and uncomment the image tags below whenever you capture real screens from your deployment.

<!--
![Main Dashboard View](docs/images/screenshot-dashboard.png)
*Main workspace with bookmarks, weather, calendar, and live homelab tiles*

![Frosted Glass Mode & Custom Wallpaper](docs/images/screenshot-glass-mode.png)
*Per-dashboard frosted Glass Mode over a custom uploaded background*

![Arrange Mode, Search Bar & Settings](docs/images/screenshot-arrange-search.png)
*Header command bar (`/` / `!` / `?`), tile resizing, and package settings*
-->

See [`docs/images/README.md`](docs/images/README.md) for recommended screenshot filenames, viewports, and capture checklist.

---

## Packages & Widgets

Every integration is organized as a modular package that can be enabled or hidden individually under **Settings → Packages** without losing saved configuration.

### 1. Core (`core`)

Everyday utilities, dashboard navigation, homelab checks, custom APIs, and layout tools that work right out of the box:

- **Clock & Timers**: `Clock & Date` (`clock` with timezones, 12h/24h & seconds), `Stopwatch` (`stopwatch` with lap tracking), `Countdown` (`countdown` with switchable presets)
- **Tasks & Notes**: `Tasks` (`todo` with inline editing, header filter & progress bar), `Notes` (`notes` with GitHub-flavored Markdown & interactive checklists)
- **Navigation & Links**: `Bookmark` (`bookmark` with optional HTTP reachability indicator), `Dashboard Shortcut` (`dashboard`), `Dashboard Switcher` (`screen-switcher`), `Search` (`search-trigger`), `Back` (`back`)
- **APIs & Webhooks**: `API Query` (`custom-api` with `{{path}}` JSON templates, thresholds & `{{secret:NAME}}` headers), `Webhook Switch` (`webhook` for one-click HTTP triggers)
- **Network & Services**: `Service Status` (`uptime` latency & online checks), `IP & Location` (`ip` with LAN/WAN details & optional WAN IP masking)
- **System & Layout**: `System Status` (`host-info` host CPU, RAM, disk & uptime), `Settings` (`settings`), `Color Scheme` (`theme`), `Arrange` (`arrange`), `Maximize` (`fullscreen`), `Packages` (`packages`), `Documentation` (`docs`), `Language` (`language`), `Glass Mode` (`glass`), `Add Tile` (`add-tile`), `Refresh` (`refresh`), `Slideshow` (`slideshow`), `Empty Spacer` (`empty`), `Recessed Spacer` (`recessed`), `Section` (`section`), `Divider Line` (`divider`)

### 2. Philips Hue (`hue`)

Discover your local Hue Bridge, link via push-button pairing or manual token, and control rooms, lights, and scenes from tiles or `/hue:*` search commands:

- `Hue Room Switch` (`hue:room`) — Toggle and dim entire rooms
- `Hue Single Light` (`hue:light`) — Control individual bulbs or smart plugs
- `Hue Light Scene` (`hue:scene`) — Cycle curated lighting scenes on click

### 3. FRITZ!Box (`fritzbox`)

Live router telemetry, Mesh LAN inspection, telephony history, and smart-home control via TR-064 & AHA-HTTP:

- `FRITZ!Box Status` (`fritzbox:status`) — DSL sync state, up/downstream speeds, WAN IP & quick guest Wi-Fi switch
- `FRITZ!Box Devices` (`fritzbox:devices`) — Filterable LAN, Wi-Fi, and Mesh clients with Wake-on-LAN
- `FRITZ!Box Call List` (`fritzbox:calls`) — Incoming, outgoing, and missed call log
- `FRITZ!Smart Home` (`fritzbox:smarthome`) — FRITZ!DECT smart plugs (live power/energy) and radiator thermostats
- `FRITZ!Box Guest Wi-Fi` (`fritzbox:guestwifi`) — Toggle guest Wi-Fi and display an offline scannable QR code
- `FRITZ!Box Live Traffic` (`fritzbox:traffic`) — Real-time throughput chart and byte counters

### 4. Docker (`docker`)

Connect one or more Portainer endpoints (API access token or username/password, with optional self-signed TLS support) and manage containers from tiles or `/docker:*` commands:

- `Docker Containers` (`docker:containers`) — Filterable container list with start/stop/restart actions and live container logs modal
- `Docker Stacks` (`docker:stacks`) — Start and stop Docker Compose and Swarm stacks with service counts
- `Docker Host Metrics` (`docker:host`) — Host CPU, RAM, container summary, image counts, and volumes

### 5. Calendar & Family (`calendar`)

Aggregate a primary CalDAV server (with automatic calendar discovery) alongside any number of additional CalDAV accounts or private ICS/iCal feeds, with per-tile calendar filtering:

- `Calendar` (`calendar:events`) — Daily agenda with day-by-day navigation
- `Multi-Day Agenda` (`calendar:agenda`) — Chronological stream of upcoming events across multiple days
- `Month Overview` (`calendar:month`) — Interactive monthly grid with event dots and selected-day list
- `Clock & Month Overview` (`calendar:clock-month`) — Wide (`4x2` / `5x2`) combined clock, day progress, and calendar view
- `Event Countdown` (`calendar:countdown`) — Live countdown to your next upcoming milestone or appointment

### 6. Household (`household`)

Track local pickup dates without relying on external cloud services:

- `Waste Collection` (`household:waste`) — Import CSV or pasted schedules (`DD.MM.YYYY` or ISO dates), customize bin colors, check bins off as _Out_, and highlight day-before reminders

### 7. Weather (`weather`)

Live conditions and multi-day forecasts powered by Open-Meteo with GeoIP location detection or per-tile city overrides:

- `Weather & Forecast` (`weather:forecast`) — Current temperature, weather condition summary, and 3-day outlook

### 8. News & Knowledge (`news`)

Read feeds, daily inspiration, and live Wikipedia highlights in German or English without needing accounts:

- `RSS News Feed` (`news:rss`) — Custom RSS/Atom feeds per tile with configurable limits and thumbnails
- `Wikipedia Article` (`news:wiki`) — Featured article of the day or a custom Wikipedia topic
- `Wikipedia Picture of the Day` (`news:wiki-potd`) — Daily Wikimedia Commons featured photo with caption
- `Wikipedia On This Day` (`news:wiki-onthisday`) — Historical events with quick stepping
- `Wikipedia Most Read Articles` (`news:wiki-mostread`) — Trending Wikipedia articles with view counts
- `Wikipedia In the News` (`news:wiki-news`) — Curated current world news summaries
- `Verse of the Day` (`daily-verse`) — Daily Bible verse with translation switcher and next-verse navigation
- `Joke of the Day` (`news:joke`) — Daily DE/EN joke with category filter and Safe Mode
- `Quote of the Day` (`news:quote`) — Daily DE/EN quote with author attribution

### 9. Finance (`finance`)

Follow watchlists and currency exchange rates right on your dashboard:

- `Market Quotes` (`finance:stocks`) — Live prices and daily changes for indices, ETFs, and stocks
- `Currency Exchange` (`finance:fx`) — Quick multi-currency converter (e.g., `EUR`, `USD`, `CHF`, `GBP`)

### 10. Sports & Clubs (`sports`)

Track your favorite club via OpenLigaDB and TheSportsDB:

- `Favorite Club & Schedule` (`sports:club`) — Recent match results, league standings, form strip, and upcoming fixtures

### 11. Emails (`mail`)

Connect multiple named IMAP accounts (`imapflow` + `mailparser`) with built-in provider presets, automatic folder discovery, and safe email reading:

- `Email Folder` (`mail:imap`) — Assign any configured account and mailbox folder per tile, cycle All/Unread filters, read emails in a sanitized preview modal (scripts stripped, remote images blocked on demand), and sync `\Seen` read state

### 12. Shopify (`shop`)

Monitor store performance, fulfillment queues, and catalog alerts directly via the Shopify Admin REST API (`2025-01`) with built-in scope checks:

- `Shopify Store` (`shop:shopify`) — Today & 7-day revenue, average order value, 7-day bar trend, and payment breakdown
- `Shopify Orders` (`shop:orders`) — Filterable open, unfulfilled, and recent orders with an **Order Detail Modal** (line items, notes, status & Admin link; requires `read_orders`)
- `Shopify Inventory` (`shop:inventory`) — Out-of-stock and low-stock variant alerts (requires `read_products`)
- `Shopify Bestsellers` (`shop:bestsellers`) — Top-selling products ranked by revenue and units sold (requires `read_orders`)
- `Shopify Customers` (`shop:customers`) — Total customers, 7-day new buyers, repeat rate, and fulfillment KPIs (requires `read_orders`, optional `read_customers`)

---

## Quick Start & Self-Hosting

### Option 1: Docker Compose (Recommended)

```bash
docker compose up -d --build
```

Smart Dashboard will be available at `http://localhost:3000`.

By default, `docker-compose.yml`:

- Mounts `./data:/app/data` to persist `dashboard-state.json`, `search-history.json`, `secrets.json`, `session-secret`, and `uploads/`.
- Starts with `APP_PROFILE=prod` and `NODE_ENV=production`.
- Runs a container health check against `GET /api/health`.
- Aligns `/app/data` ownership to `node` (`1000:1000`) via `docker-entrypoint.sh` before dropping privileges (avoids `EACCES` on Linux/Raspberry Pi bind mounts).

Optional `.env` beside `docker-compose.yml`:

```env
HOST_PORT=8080
APP_PROFILE=prod
TZ=Europe/Berlin
ALLOW_PRIVATE_API_TARGETS=true
DASHBOARD_ACCESS_PASSWORD=change-me
```

### Security, LAN Targets & Reverse Proxy Notes

- **Private LAN Targets (`ALLOW_PRIVATE_API_TARGETS`)**: Server-side fetches for Bookmarks, Custom APIs, Webhooks, Portainer, FRITZ!Box, and feeds block loopback/private IP ranges by default to prevent SSRF on public servers. Set `ALLOW_PRIVATE_API_TARGETS=true` on a trusted LAN or homelab host (cloud metadata & link-local IPs like `169.254.169.254` always stay blocked). For `.local` mDNS resolution inside Docker on Linux, uncomment `network_mode: host` in `docker-compose.yml`.
- **Authentication**: Set `DASHBOARD_ACCESS_PASSWORD` to require login across `/api/*` (30-day signed `HttpOnly` cookie with brute-force rate limiting). Set `DASHBOARD_AUTH=off` to disable login cleanly behind reverse-proxy SSO (Authentik/Authelia) or on an isolated LAN, or `DASHBOARD_AUTH=password` to fail startup if no password is configured.
- **Reverse Proxy (Caddy / Nginx / Traefik)**: Serve over **HTTPS** outside `localhost` so PWA installation and clipboard checks work smoothly. Express trusts `loopback, linklocal, uniquelocal` by default (`TRUST_PROXY`).
- **Backups**: Export/import portable JSON bundles under **Settings → System → Backup & Restore** (embedded wallpapers included; server-side secrets excluded for security) or back up `./data` directly.

### Environment Variables Overview

All defaults and comments live in [`.env.example`](.env.example).

| Group                         | Key Variables                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core & Storage**            | `PORT` (`3000`), `HOST_PORT` (`3000`), `NODE_ENV`, `APP_PROFILE` (`prod` / `demo` / `showcase`), `DATA_DIR` (`./data`), `TZ`                                                                                                                                                                                                                                                                                                |
| **Auth & Security**           | `DASHBOARD_ACCESS_PASSWORD`, `DASHBOARD_AUTH` (`password` / `off`), `DASHBOARD_SESSION_SECRET`, `TRUST_PROXY`, `ALLOW_PRIVATE_API_TARGETS`                                                                                                                                                                                                                                                                                  |
| **Rate Limits**               | `CUSTOM_API_RATE_LIMIT_MAX` (`60`), `WEBHOOK_RATE_LIMIT_MAX` (`30`), `API_RATE_LIMIT_WINDOW_MS` (`60000`)                                                                                                                                                                                                                                                                                                                   |
| **Optional `.env` Overrides** | `HUE_BRIDGE_IP`, `HUE_API_USER`, `HUE_DEVICE_TYPE` · `FRITZ_HOST`, `FRITZ_USERNAME`, `FRITZ_PASSWORD` · `CALENDAR_CALDAV_SERVER`, `CALENDAR_CALDAV_USERNAME`, `CALENDAR_CALDAV_PASSWORD` · `MAIL_IMAP_HOST`, `MAIL_IMAP_PORT`, `MAIL_IMAP_SECURITY`, `MAIL_IMAP_USERNAME`, `MAIL_IMAP_PASSWORD`, `MAIL_IMAP_ALLOW_SELF_SIGNED` · `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_TOKEN`, `SHOPIFY_API_VERSION`, `SHOPIFY_ALLOW_DEMO` |
| **Frontend Flags**            | `VITE_USE_BACKEND`, `VITE_API_BASE_URL`, `VITE_MOCK_MODE` (`false`), `VITE_GITHUB_REPO_URL`                                                                                                                                                                                                                                                                                                                                 |

---

## Developer & Extension Guide

### 1. Local Setup

- **Node.js `22.18.0+`** (native TypeScript stripping runs `server.ts` in production; see `.nvmrc`)
- **npm** (`package-lock.json`)

```bash
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`. In development (`NODE_ENV=development`), `APP_PROFILE` defaults to `demo` unless overridden in `.env`.

### 2. Scripts & Quality Gates

| Script                   | Purpose                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `npm run dev`            | Express backend + Vite middleware on port `3000` (`tsx server.ts`)                 |
| `npm run build`          | Build production frontend bundle and PWA assets into `dist/`                       |
| `npm run preview`        | Preview built `dist/` bundle via Vite                                              |
| `npm start`              | Start production server (`node server.ts`) serving `dist/` and `/api/*`            |
| `npm run typecheck`      | Run client (`tsconfig.json`) and server (`tsconfig.server.json`) TypeScript checks |
| `npm run lint`           | Run ESLint across the repository (`npm run lint:fix` for auto-fixes)               |
| `npm run format:check`   | Check formatting with Prettier (`npm run format` to apply)                         |
| `npm run check:lockfile` | Verify `package.json`, `package-lock.json`, and cross-arch bindings stay synced    |
| `npm test`               | Run Vitest unit & integration suites (`npm run test:watch` for watch mode)         |
| `npm run clean`          | Remove `dist/` and `dev-dist/` build artifacts                                     |

> **Dependency & lockfile rule:** Always install packages with `npm` and verify with `npm run check:lockfile` so multi-arch Docker builds (`linux/amd64`, `linux/arm64`, `linux/arm/v7`) remain reproducible.

### 3. Extending Packages, Widgets, Search & Plugins

Built-in packages live under `src/packages/<slug>/` and export a `DashboardPackageManifest` registered in `src/services/packageRegistry.ts`:

- **Widgets & Shared Primitives**: Render tiles using the shared card shell (`WidgetCardShell`, `WidgetHeader`, `WidgetFilterButton`, `WidgetUnconfiguredState`, `WidgetEmptyState`) and shared data hooks (`useIntegrationQuery`, `useWidgetCycleFilter`, `useOptimisticWidgetAction`) so styling, Glass Mode, filters, and Demo Mode behave consistently across every package.
- **Settings UI**: Package and per-tile settings reuse the shared settings components (`src/components/settings/*` and `usePackageConfigStatus`) for connection test banners, secret status badges, and field wrappers.
- **Slash Commands (`/`)**: Attach `PackageCommandDefinition[]` (`id`, `trigger`, `aliases`, `title`, `description`, `packageSlug`, `category`, `icon`, `execute(ctx, args)`) to `commands` on the manifest.
- **Widget Search Index (`searchProvider`)**: Implement `getEntries(widget, ctx)` to index custom widget fields or items in the header search bar.
- **Live Search Suggestions (`suggestionProviders`)**: Add `PackageSuggestionProvider[]` with `execution: 'sync'` (Phase 1 instant tools) or `execution: 'async'` (Phase 2 debounced providers with `AbortSignal` & timeout isolation).
- **External Plugins**: Drop external extensions into `plugins/` or `dashboard.plugins.ts`; matching server routers mount automatically via `server/pluginLoader.ts`.
- **Bilingual i18n & In-App Docs**: Add UI keys to both `src/locales/en.json` and `src/locales/de.json` (enforced by `tests/localeConsistency.test.ts`), and add matching Markdown guides under `docs/en/` and `docs/de/`.

### 4. Persisted State Schema Migrations

Server-side state (`CURRENT_STATE_VERSION = 16`, oldest migratable `11`) is migrated automatically in `server/state/stateMigrations.ts` before validation, writing a timestamped `.bak-v<from>-<timestamp>` backup first.

Whenever you change `PersistedDashboardState`:

1. **Bump `CURRENT_STATE_VERSION`** by `+1` in both `server/state/stateMigrations.ts` and `src/services/constants.ts`.
2. **Add a gapless migration step** (`fromVersion: N → toVersion: N + 1`) in `STATE_MIGRATIONS` inside `server/state/stateMigrations.ts` (keep transforms pure and **never import from `src/`**, as `src/` is omitted from the production Docker runner stage).
3. **Add a fixture test** in `tests/stateMigrations.test.ts` and run the full check suite:

```bash
npm run typecheck && npm run lint && npm run format:check && npm test
```

> **Note:** Editing starter dashboard presets (`prod`, `demo`, `showcase`) does **not** require a schema version bump—presets only apply when initializing fresh state or explicitly resetting via Settings.

---

## License

Released under the [GNU General Public License v3.0](LICENSE).
