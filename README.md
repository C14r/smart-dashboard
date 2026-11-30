# Smart Local Dashboard

A modular, self-hosted startpage and homelab dashboard built with React, TypeScript, Tailwind CSS, Express, and Vite PWA. Designed for clean production deployments via Docker with full server-side persistence, live widget backends, JSON backup/restore, and installable PWA support.

## Features

- **Multi-Dashboard Grid & Customization**: Create and organize multiple dashboards with drag-and-drop tile reordering, flexible tile spans (`1x1` up to `3x4`), configurable tile sizes/gaps, light/dark/system themes, frosted glass mode, and per-dashboard background wallpapers.
- **Server-Side Persistence (No `localStorage`)**: All dashboards, widget configurations, shortcuts, to-dos, search history, settings, and uploaded wallpapers are persisted on the server inside `DATA_DIR` (`dashboard-state.json`, `search-history.json`, and `uploads/`).
- **Production & Demo Profiles (`APP_PROFILE`)**:
  - `prod` (default in Docker / production): Launches with a clean starter dashboard (Clock, Header Search, Weather, Settings) and filters the widget catalog to production-ready integrations.
  - `demo`: Loads the full showcase (`Smart Home` plus dedicated package dashboards) and exposes all prototype packs for development and testing.
  - Switch presets anytime via **Settings → System → Start-Vorlage & Profil**.
- **Smart Header Search & Command Bar**: Press `/` or `Ctrl/Cmd+K` to search across dashboards, widgets & bookmarks, `!` quick jumps, `?` scoped searches (with aliases & inline chips), `/` modular package commands, live calculator/unit/hex/timestamp converters, clipboard detection, direct URLs, and server-side Frecency search history.
- **Live-Integrated Widgets**:
  - **Core**: Clock & Countdown timer, Bookmarks, Dashboard links, To-Do list, Quick Notes, Theme toggle, Settings shortcut, Layout spacers.
  - **Weather**: Live forecast powered by Open-Meteo with automatic client IP/GeoIP detection or manual city override.
  - **News & Knowledge**: Custom RSS/Atom feed reader, Wikipedia article summaries, and Daily Bible Verse (`/api/bible/daily`).
  - **Homelab & Network**: Service uptime/latency checks and public/local IP & geolocation overview.
  - **Finance**: Stock/ETF quotes and multi-currency FX converter.
  - **Sports & Clubs**: Favorite club match results, live scores, league standings, form strip, and upcoming fixtures via OpenLigaDB (German leagues) and TheSportsDB (international clubs).
  - **Smart Home, Waste & Shop**: Philips Hue Bridge control (`/api/hue/*`), Waste Collection schedule (`/api/calendar/waste`), and Shopify store metrics (`/api/shop/shopify`).
  - *(Demo-only UI packs included for future integrations: FRITZ!Box, Proxmox, Portainer, Calendar Events, IMAP Mail.)*
- **Backup & Restore**: Export your complete setup—including embedded uploaded wallpapers—as a portable JSON bundle and restore it with an inline preview confirmation.
- **Installable PWA**: Full Web App Manifest, service worker precaching (excluding `/api/*`), in-app install prompt (including iOS Safari instructions), and offline connectivity banner.

---

## Quick Start with Docker (Recommended)

### 1. Start the container

```bash
docker compose up -d --build
```

The dashboard will be available at `http://localhost:3000`.

### 2. Persistent storage & defaults

By default, `docker-compose.yml`:
- Mounts `./data:/app/data` so your dashboard configuration and uploaded wallpapers survive container rebuilds and updates.
- Starts with `APP_PROFILE=prod` and `NODE_ENV=production`.
- Runs a built-in container health check against `GET /api/health`.

To customize the host port, timezone, or initial profile, create a `.env` file alongside `docker-compose.yml`:

```env
HOST_PORT=8080
APP_PROFILE=prod
TZ=Europe/Berlin
```

> **Note on Reverse Proxies & PWA**:
> - To install the app as a PWA from a remote host or custom domain, serve it over **HTTPS** via a reverse proxy (e.g., Caddy, Nginx, or Traefik).
> - Forward standard proxy headers (`X-Forwarded-For`, `X-Real-IP`, `Host`) so the Weather and IP widgets detect the client's public IP/location instead of the proxy's address. The server has `trust proxy` enabled.
> - On Linux hosts, uncomment `network_mode: host` in `docker-compose.yml` if you want the IP widget to inspect the host machine's LAN interface directly.

---

## Local Development

### Prerequisites

- **Node.js 22.18+** (uses native unflagged Node TypeScript type-stripping for `server.ts` in production; see `.nvmrc`)
- **npm** (uses `package-lock.json` for reproducible installs)

### Setup & Run

```bash
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`. In development mode (`NODE_ENV=development`), `APP_PROFILE` defaults to `demo` unless overridden in `.env`.

> Note: `.env.example` leaves `VITE_USE_BACKEND` commented out by default, so live-integrated widgets automatically use the backend endpoints. Set `VITE_USE_BACKEND="false"` only if you want to force client-side mock data.

### Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Express backend with Vite middleware on port `3000` |
| `npm run build` | Builds the production React bundle and PWA assets into `dist/` |
| `npm run preview` | Previews the built `dist/` bundle via Vite |
| `npm start` | Runs the production server (`node server.ts`) serving `dist/` and `/api/*` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes build and dev-SW artifacts (`dist/` and `dev-dist/`) |

---

## Configuration (Environment Variables)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port the Express server listens on |
| `HOST_PORT` | `3000` | Host port mapping in `docker-compose.yml` |
| `NODE_ENV` | `development` / `production` | Enables Vite dev middleware in `development` or static serving from `dist/` in `production` |
| `APP_PROFILE` | `demo` (dev) / `prod` (prod) | Initial workspace preset when no saved state exists (`demo` or `prod`) |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Directory for `dashboard-state.json` and `uploads/` |
| `TZ` | `Europe/Berlin` | Container timezone in `docker-compose.yml` |
| `VITE_USE_BACKEND` | *(unset)* | Build-time flag: unset uses live backend for integrated widgets; `false` forces mock data; `true` forces backend for all requests |
| `VITE_API_BASE_URL` | *(empty)* | Optional base URL if frontend and API are hosted on different origins |

---

## Backup & Restore

1. Open **Settings → Design & System → Datensicherung & Wiederherstellung**.
2. Click **Backup herunterladen** to save a `smart-dashboard-backup-YYYY-MM-DD.json` file containing all dashboards, widgets, settings, shortcuts, to-dos, and uploaded wallpapers.
3. To restore on a new instance, click **Backup importieren**, select the JSON file, review the summary (dashboards, tiles, embedded images), and confirm with **Backup wiederherstellen**.

---

## API Overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Container & server health check |
| `GET / PUT / DELETE /api/state` | Load, save, or reset persisted dashboard state |
| `GET / POST / DELETE /api/state/search-history` | Read, record, or clear Frecency search history (`search-history.json`) |
| `DELETE /api/state/search-history/:id` | Delete a single entry from Frecency search history |
| `GET / POST /api/state/backup` | Export or restore full JSON backup bundle (incl. wallpapers) |
| `POST /api/state/wallpaper` | Upload custom dashboard background image (`PNG`, `JPG`, `WebP`, `GIF`, max 6 MB) |
| `GET /api/state/uploads/:filename` | Serve uploaded dashboard wallpapers |
| `GET /api/weather/forecast` | Weather forecast via Open-Meteo & GeoIP |
| `GET /api/news/rss` | Parsed RSS/Atom feed entries |
| `GET /api/news/wiki` | Wikipedia article summary |
| `GET /api/homelab/uptime` | HTTP status & latency checks for configured services |
| `GET /api/homelab/ip` | Client/server IP & geolocation details |
| `GET /api/finance/stocks` | Stock/index quotes |
| `GET /api/finance/fx` | Currency exchange rates |
| `GET /api/sports/club` | Match results, standing, form, and upcoming fixtures for a club |
| `GET /api/sports/teams` | Available league clubs for quick selection |

---

## Documentation

Detailed English guides live in [`docs/`](./docs) and are also rendered directly inside the app under **Settings → Dokumentation**:

- [Getting Started & Profiles](./docs/01-getting-started.md)
- [Search & Shortcuts](./docs/02-search-and-shortcuts.md)
- [Widgets & Integrations](./docs/03-widgets-and-integrations.md)
- [Backup & App Installation (PWA)](./docs/04-backup-and-pwa.md)
- [Docker & Deployment](./docs/05-docker-and-deployment.md)

