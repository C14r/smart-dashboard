# Smart Dashboard

![Built with Google AI Studio](https://img.shields.io/badge/Built%20with-Google%20AI%20Studio-4285F4?style=flat&logo=google&logoColor=white)

A modular, self-hosted startpage and homelab dashboard built with React, TypeScript, Tailwind CSS, Express, and Vite PWA. Designed for self-hosted production deployments via Docker or Node.js with server-side persistence, encrypted/file-permissioned secret management, live widget integrations, portable JSON backups, and installable PWA support.

> **Documentation split:** This `README.md` covers **installation, Docker & reverse proxy setup, environment variables, security, API endpoints, and developer architecture**. Everyday dashboard usage, search shortcuts, UI settings, and concise per-package setup checklists live directly inside the app under **Settings → Documentation** (bilingual: German & English).

---

## Features & Integrations

- **Multi-Dashboard Grid & Customization**: Organize multiple dashboards with Arrange mode drag-and-drop, flexible tile spans (`1x1` up to `3x4`), configurable tile sizes/gaps, Light/Dark/System themes, accent colors, Frosted Glass mode, and per-dashboard background wallpapers.
- **Server-Side Persistence & Secret Store**: Dashboards, widget configs, shortcuts, to-dos, search history, settings, and uploaded wallpapers are stored in `DATA_DIR` (`dashboard-state.json`, `search-history.json`, `uploads/`). Credentials (`hue.apiUser`, `fritz.password`, `portainer.apiKey`, `portainer.password`, `calendar.password`, per-source calendar secrets, and `{{secret:NAME}}` placeholders) live separately in `DATA_DIR/secrets.json` (`0o600`) and are never returned to the browser.
- **Optional Password Protection**: Protect `/api/*` with `DASHBOARD_ACCESS_PASSWORD` (signed `HttpOnly` cookie, 30-day session, brute-force protection) or explicitly opt out with `DASHBOARD_AUTH=off` behind reverse-proxy SSO or on an isolated LAN.
- **Production & Demo Profiles (`APP_PROFILE`)**:
  - `prod` (default in Docker / production): Launches with a clean starter dashboard and filters the catalog to production-ready live integrations.
  - `demo`: Loads the showcase dashboards (`Smart Home`, `Netzwerk`, `Bibel`, `Lesezeichen`) and exposes UI preview packs as well.
  - Presets can also be switched anytime inside the app via **Settings → System**.
- **Smart Header Search & Command Bar**: Press `/` or `Ctrl/Cmd+K` to search across dashboards, widgets & bookmarks, `!` quick jumps, `?` scoped searches (with aliases & inline chips), `/` modular package commands (`/hue:*`, `/docker:*`, system actions), live calculator/unit/hex/timestamp converters, clipboard detection, direct URLs, and server-side Frecency history.
- **Live-Integrated Packages**:
  - **Core (`core`)**: Clock, Stopwatch, Countdown, To-Do List, Markdown Quick Notes, Bookmarks (with optional background HTTP reachability status), Dashboard Links, Custom API tile (`{{path}}` templates & thresholds), Webhook trigger buttons, Host Info, Theme Toggle, Settings shortcut, Layout Spacers.
  - **Philips Hue (`hue`)**: Bridge discovery, one-button pairing or manual API token, live room/light/scene control with dimming, and `/hue:*` search bar commands.
  - **FRITZ!Box (`fritzbox`)**: Router overview, LAN/Mesh devices with Wake-on-LAN, call log, AHA Smart Home switches & thermostats, Guest Wi-Fi toggle + QR code, and live WAN traffic via TR-064 & AHA.
  - **Homelab & Network (`homelab`)**: Service uptime/latency checks, public/LAN IP & GeoIP monitor, and live **Portainer** integration (environment overview, container toggle/start/stop/restart/logs, stacks start/stop, host telemetry, and `/docker:*` commands). *(Proxmox node card is currently a UI preview shown in `demo` profile.)*
  - **Calendar & Family (`calendar`)**: Centralized household calendar aggregator combining a main CalDAV server (with auto-discovery) plus any number of private ICS/iCal links and additional CalDAV accounts, per-tile source filters, Daily/Agenda/Month/Countdown views, and Waste Collection CSV/ICS schedule.
  - **Weather (`weather`)**: Live forecasts via Open-Meteo with GeoIP location detection or manual city override.
  - **News & Knowledge (`news`)**: RSS/Atom feeds, Wikipedia summaries, Picture of the Day, On This Day, Most Read, Current News, Daily Bible Verse (`/api/bible/daily`), Quotes, and Jokes.
  - **Finance (`finance`)**: Stock/ETF quotes and live multi-currency FX converter.
  - **Sports & Clubs (`sports`)**: Live and recent scores, league standings, form strips, and upcoming fixtures via OpenLigaDB and TheSportsDB.
  - **Online Shop (`shop`)**: Shopify Admin REST API order & revenue metrics when server credentials are configured (or Demo preview when unset / `SHOPIFY_ALLOW_DEMO=true`).
  - *(Prototype UI preview pack in `demo` profile: **IMAP Mail** (`mail`).)*
- **Backup & Restore**: Portable JSON export/import including embedded wallpapers.
- **Installable PWA**: Full Web App Manifest, service worker precaching (excluding `/api/*`), in-app install prompt (Desktop + iOS Safari instructions), and automatic offline banner.

---

## Quick Start with Docker (Recommended)

### 1. Start the container

```bash
docker compose up -d --build
```

The dashboard will be available at `http://localhost:3000`.

### 2. Persistent storage & defaults

By default, `docker-compose.yml`:
- Mounts `./data:/app/data` so your dashboard state, secrets, session secret, and uploaded wallpapers persist across rebuilds and updates.
- Runs with `APP_PROFILE=prod` and `NODE_ENV=production`.
- Runs a container health check against `GET /api/health`.
- Ensures `/app/data` and `/app/data/uploads` are owned by `node` (`1000:1000`) via `docker-entrypoint.sh` before dropping privileges, avoiding `EACCES` permission errors on Linux/Raspberry Pi bind mounts. If mounting a pre-existing directory with custom permissions, verify `chown -R 1000:1000 ./data`.

To customize host port, timezone, LAN access, or initial profile, create a `.env` file alongside `docker-compose.yml`:

```env
HOST_PORT=8080
APP_PROFILE=prod
TZ=Europe/Berlin
ALLOW_PRIVATE_API_TARGETS=true
```

---

## Local Development

### Prerequisites

- **Node.js `22.18.0+`** (uses native Node TypeScript stripping for `server.ts` in production; see `.nvmrc`)
- **npm** (`package-lock.json`)

### Setup & Run

```bash
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`. When `NODE_ENV=development`, `APP_PROFILE` defaults to `demo` unless overridden in `.env`.

### Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Express backend with Vite middleware on port `3000` (`tsx server.ts`) |
| `npm run build` | Builds the production React bundle and PWA assets into `dist/` |
| `npm run preview` | Previews the built `dist/` bundle via Vite |
| `npm start` | Runs the production server (`node server.ts`) serving `dist/` and `/api/*` |
| `npm run typecheck` | Runs client (`tsconfig.json`) and server (`tsconfig.server.json`) TypeScript checks |
| `npm run lint` | Runs ESLint across the entire repository |
| `npm test` | Runs the Vitest unit & integration test suite (`vitest run`) |
| `npm run test:watch` | Runs Vitest in interactive watch mode |
| `npm run format:check` | Checks formatting with Prettier |
| `npm run check:lockfile` | Verifies `package.json`, `package-lock.json`, and cross-architecture native bindings stay in sync |
| `npm run clean` | Removes build and dev-SW artifacts (`dist/` and `dev-dist/`) |

> **Dependency & lockfile policy:** Use `npm` (`npm install` / `npm ci`) rather than editing `package.json` manually or mixing lockfiles, and run `npm run check:lockfile` before committing dependency changes so Docker builds stay reproducible on `linux/amd64`, `linux/arm64`, `linux/arm/v7`, macOS, and Windows.

---

## Environment Variables Reference

### Server, Storage & Auth

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Internal port the Express server listens on |
| `HOST_PORT` | `3000` | Host port mapping in `docker-compose.yml` |
| `NODE_ENV` | `development` / `production` | Serves Vite dev middleware in `development` or compiled `dist/` in `production` |
| `APP_PROFILE` | `demo` (dev) / `prod` (prod) | Initial workspace preset when `dashboard-state.json` does not exist yet (`demo` or `prod`) |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Storage directory for `dashboard-state.json`, `search-history.json`, `secrets.json`, `session-secret`, and `uploads/` |
| `TZ` | `Europe/Berlin` | Container timezone for logs and server timestamps |
| `DASHBOARD_ACCESS_PASSWORD` | *(unset)* | Enables login protection for `/api/*` when set (overrides `DASHBOARD_AUTH`) |
| `DASHBOARD_AUTH` | *(unset)* | Set `"password"` to fail fast if no password is set; set `"off"` to disable auth cleanly without production warning |
| `DASHBOARD_SESSION_SECRET` | *(auto-generated)* | HMAC key for `dashboard_session` cookies; auto-generated into `DATA_DIR/session-secret` (`0o600`) when auth is enabled |
| `TRUST_PROXY` | `loopback, linklocal, uniquelocal` | Express `trust proxy` configuration for reverse proxies |
| `ALLOW_PRIVATE_API_TARGETS` | `false` | Set `"true"` on trusted LAN / homelab hosts so Bookmark status checks, Custom API tiles, Webhooks, Portainer, and private feeds can reach local hosts (`192.168.x.x`, `localhost`, `.local`, `.home.arpa`) |
| `CUSTOM_API_RATE_LIMIT_MAX` | `60` | Max requests per IP per window for `POST /api/core/custom-api` |
| `WEBHOOK_RATE_LIMIT_MAX` | `30` | Max requests per IP per window for `POST /api/core/webhook/trigger` |
| `API_RATE_LIMIT_WINDOW_MS` | `60000` | Window size in ms for Custom API and Webhook rate limiters |

### Integration Environment Overrides (Optional)

Credentials can be configured directly in the UI (stored server-side in `DATA_DIR/secrets.json`), or pre-populated via `.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `HUE_BRIDGE_IP` | *(unset)* | Optional Philips Hue Bridge LAN IP/host override |
| `HUE_API_USER` | *(unset)* | Optional existing Philips Hue API user/token override (skips Bridge button pairing) |
| `HUE_DEVICE_TYPE` | `smart_dashboard#local` | Pairing device identifier sent to the Hue Bridge (`DEVICE_TYPE` also accepted, max 40 chars) |
| `FRITZ_HOST` | *(unset)* | Optional FRITZ!Box hostname or LAN IP (e.g. `fritz.box` or `192.168.178.1`) |
| `FRITZ_USERNAME` | *(unset)* | Optional FRITZ!Box user account name |
| `FRITZ_PASSWORD` | *(unset)* | Optional FRITZ!Box password override (alternative to saving `fritz.password` in UI Settings) |
| `CALENDAR_CALDAV_SERVER` | *(unset)* | Optional primary CalDAV server URL override |
| `CALENDAR_CALDAV_USERNAME` | *(unset)* | Optional primary CalDAV username override |
| `CALENDAR_CALDAV_PASSWORD` | *(unset)* | Optional primary CalDAV password override (alternative to saving `calendar.password` in UI) |
| `SHOPIFY_STORE_DOMAIN` | *(unset)* | Shopify store domain (e.g. `my-store.myshopify.com`) |
| `SHOPIFY_ADMIN_TOKEN` | *(unset)* | Shopify Admin REST API access token (requires `read_orders` scope) |
| `SHOPIFY_API_VERSION` | `2025-01` | Shopify Admin REST API version |
| `SHOPIFY_ALLOW_DEMO` | `false` | Set `"true"` if the server should serve demo metrics when Shopify credentials are missing |

### Frontend Build & Runtime Flags

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_USE_BACKEND` | *(unset)* | Build-time flag: unset uses live backend endpoints; `"false"` forces client mock data; `"true"` forces backend for all requests |
| `VITE_API_BASE_URL` | *(empty)* | Optional API base URL if frontend and backend are served from different origins |
| `VITE_MOCK_MODE` | `"false"` | Default demo/mock mode flag for credential-requiring widgets |
| `VITE_GITHUB_REPO_URL` | *(repo URL)* | Optional repository link shown in the app footer |

---

## Security, Local LAN Targets & Reverse Proxy

### Authentication & Secret Store

1. **Password enabled (`DASHBOARD_ACCESS_PASSWORD` set)**: All `/api/*` endpoints (except `GET /api/health`, `GET /api/auth/status`, and `POST /api/auth/login`) require a signed `HttpOnly` `dashboard_session` cookie (30-day lifetime, brute-force throttling after 5 failed attempts per IP).
2. **Intentionally disabled (`DASHBOARD_AUTH=off`)**: Runs without a login screen or startup warning (recommended behind Authentik/Authelia/Caddy forward-auth or on an isolated LAN).
3. **Strict startup (`DASHBOARD_AUTH=password`)**: Aborts startup if `DASHBOARD_ACCESS_PASSWORD` is missing.
4. **Write-only secrets**: Secrets stored via the UI or `/api/secrets` are written to `DATA_DIR/secrets.json` (`0o600`), never included in `/api/state` or JSON backups, and resolved strictly on the server via `{{secret:NAME}}` placeholders.

### Local Network Targets (`ALLOW_PRIVATE_API_TARGETS`)

Because Bookmark status checks, Custom API tiles, Webhooks, and feed/service fetches execute from the Express backend, requests to private/loopback IP ranges (`127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) and internal suffixes (`.local`, `.home.arpa`, `.internal`, `localhost`) are **blocked by default** to protect public deployments against SSRF.

When self-hosting inside your own trusted LAN (e.g. Raspberry Pi or homelab VM):

```env
ALLOW_PRIVATE_API_TARGETS=true
```

- Link-local & cloud metadata IPs (such as `169.254.169.254`) remain **always blocked** even with `ALLOW_PRIVATE_API_TARGETS=true`, and DNS resolutions are validated at TCP connect time to mitigate DNS-rebinding.
- If referencing mDNS hostnames such as `nas.local` from Docker on Linux, uncomment `network_mode: host` in `docker-compose.yml` or configure a LAN DNS resolver.

### Reverse Proxy Recommendations (Caddy / Nginx / Traefik)

- Terminate **HTTPS/TLS** at the proxy so PWA installation works on desktop and mobile browsers and session cookies automatically set the `Secure` attribute.
- Forward `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Real-IP`, `Origin`, and `Host`. Express defaults to `TRUST_PROXY=loopback, linklocal, uniquelocal`; adjust if your proxy runs on another hop or subnet.
- Uncomment `network_mode: host` in `docker-compose.yml` on Linux if the IP widget should inspect the host machine's LAN interfaces directly.

---

## Backup & Restore

Dashboard state lives entirely in `DATA_DIR`:

- **In-App Export/Restore**: Open **Settings → System → Backup & Restore** to download a portable `smart-dashboard-backup-YYYY-MM-DD.json` bundle (including uploaded wallpapers) or preview & restore an existing backup file. Note that server-side secrets are intentionally excluded from backups for security—after restoring onto a new host, the UI lists any secret keys that need to be re-entered.
- **Filesystem Backup**: Back up `./data` (`DATA_DIR`) directly (note that `secrets.json` and `session-secret` use `0o600` permissions).

---

## API Overview

| Area | Endpoint(s) | Purpose |
| --- | --- | --- |
| **Health & Auth** | `GET /api/health`, `GET /api/auth/status`, `POST /api/auth/login`, `POST /api/auth/logout` | Health check, session inspection, and cookie login/logout |
| **Secrets** | `GET / PUT / DELETE /api/secrets`, `PUT / DELETE /api/secrets/:key` | Inspect secret presence (`{ key, isSet }[]`), save or delete server-side secrets |
| **State & Backups** | `GET / PUT / DELETE /api/state`, `GET / POST /api/state/backup` | Load, save, or reset persisted dashboard state; export/restore full JSON bundles |
| **Search & Media** | `GET / POST / DELETE /api/state/search-history` (+ `/:id`), `POST /api/state/wallpaper`, `GET /api/state/uploads/:filename` | Frecency search history (`search-history.json`) and custom wallpaper upload/serving (max 6 MB) |
| **Core** | `POST /api/core/custom-api`, `POST /api/core/webhook/trigger`, `POST /api/core/bookmark-status`, `GET /api/core/host-info` | Proxied JSON API tiles, webhook triggers, bookmark reachability, host telemetry |
| **Weather** | `GET /api/weather/forecast` | Live Open-Meteo weather forecasts & GeoIP resolution |
| **News & Bible** | `GET /api/news/rss`, `GET /api/news/wiki`, `/wiki/potd`, `/wiki/onthisday`, `/wiki/mostread`, `/wiki/news`, `/joke`, `/quote`, `GET /api/bible/daily` | RSS/Atom feeds, Wikipedia endpoints, quotes/jokes, and daily Bible verse |
| **Homelab & Portainer** | `GET /api/homelab/uptime`, `GET /api/homelab/ip`, `GET /api/homelab/portainer/*`, `POST /api/homelab/portainer/test` | Uptime checks, IP/GeoIP, Portainer status/endpoints/containers/logs/stacks/host actions |
| **Philips Hue** | `GET /api/hue/status`, `/discover`, `/catalog`, `/rooms/:targetId`, `/lights/:targetId`, `/scenes`, `POST /pair`, `/toggle`, `/scenes/activate`, `/all-off` | Bridge discovery, pairing, and live room/light/scene control |
| **FRITZ!Box** | `GET /api/fritzbox/config-status`, `/status`, `/devices`, `/calls`, `/smarthome`, `/guest-wifi`, `/traffic`, `POST /test`, `/devices/wake`, `/smarthome/switch`, `/smarthome/temperature`, `/guest-wifi` | TR-064 & AHA status, Mesh devices, WoL, calls, thermostats/switches, Guest Wi-Fi |
| **Calendar & Waste** | `GET /api/calendar/status`, `/calendars`, `/events`, `/agenda`, `/month`, `/countdown`, `/waste`, `POST /test`, `/source/test`, `/waste/toggle` | Multi-source CalDAV/ICS calendar aggregation, connection/source tests, waste schedule |
| **Finance & Sports** | `GET /api/finance/stocks`, `GET /api/finance/fx`, `GET /api/sports/club`, `GET /api/sports/teams` | Stock quotes, FX exchange rates, OpenLigaDB & TheSportsDB club matches/tables |
| **Shopify & Plugins** | `GET /api/shop/shopify`, `GET /api/plugins`, `/api/plugins/:prefix/*` | Shopify store metrics and auto-mounted external plugin API routers |

---

## Developer Guide

### 1. Extending Packages, Commands & Search

Each built-in package lives under `src/packages/<slug>/` and exports a `DashboardPackageManifest`:

- **Slash Commands (`/`)**: Define `PackageCommandDefinition[]` (`id`, `trigger`, `aliases`, `title`, `description`, `packageSlug`, `category`, `icon`, `execute(ctx, args)`) and attach as `commands` on the manifest.
- **Widget Search Index (`searchProvider`)**: Implement `PackageSearchProvider` (`getEntries(widget, ctx): PackageSearchEntry[]`) to expose custom widget fields, links, or items in header search.
- **Live Search Providers (`suggestionProviders`)**: Add `PackageSuggestionProvider[]` on the manifest:
  - `execution: 'sync'`: Runs immediately in Phase 1 (e.g. calculator/unit converters).
  - `execution: 'async'`: Runs in Phase 2 with debouncing (`debounceMilliseconds`), `AbortSignal` forwarding, per-provider timeout (`timeoutMilliseconds`), and error isolation (`Promise.allSettled`).
- **External Plugins**: External workspace or npm plugins can be registered via `plugins/` or `dashboard.plugins.ts`, with optional server routers mounted automatically at `/api/plugins/<apiPrefix>` (`server/pluginLoader.ts`).

### 2. Persisted State Schema Migrations

Persisted `dashboard-state.json` files (schema version `11`+) are migrated exclusively on the server (`server/state/stateMigrations.ts`) before normalization/validation. Every migration creates a timestamped backup (`dashboard-state.json.bak-v<from>-<timestamp>`) first.

Whenever you change `PersistedDashboardState`:

1. **Bump `CURRENT_STATE_VERSION`** by `+1` in both `server/state/stateMigrations.ts` and `src/services/constants.ts` (keep `OLDEST_MIGRATABLE_STATE_VERSION` intact).
2. **Register a gapless step (`fromVersion: N → toVersion: N + 1`)** in `STATE_MIGRATIONS` inside `server/state/stateMigrations.ts`. Keep transforms deterministic and pure—**never import from `src/`**, since `src/` is not copied into the Docker runner image.
3. **Add a fixture test** in `tests/stateMigrations.test.ts` validating migration from version `N` through `validateAndNormalizeState`, then run:

```bash
npm run typecheck && npm run lint && npm test
```

> **Note:** Changing default widgets inside starter presets (`prod` vs `demo`) does **not** require a schema migration—presets only affect freshly initialized states or explicit preset resets.
