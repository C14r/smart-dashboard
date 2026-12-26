# Smart Dashboard

![Smart Dashboard Hero Banner](docs/images/hero-banner.jpg)

A modular, self-hosted startpage, smart-home control center, and homelab dashboard built with React, TypeScript, Tailwind CSS, Express, and Vite PWA. Designed for Raspberry Pi, Docker, and local servers with server-side persistence, write-only secret storage, live integrations, portable JSON backups, and installable PWA support.

> **Bilingual in-app guides:** Everyday usage tips and concise package checklists are also built directly into the app under **Settings → Documentation** (English & German).

---

## Table of Contents

- [What You Can Do With Smart Dashboard](#what-you-can-do-with-smart-dashboard)
- [Workspace Screenshots](#workspace-screenshots)
- [Packages & Widgets](#packages--widgets)
- [Command & Search Bar & Live Tools](#command--search-bar--live-tools)
- [Quick Start & Self-Hosting](#quick-start--self-hosting)
- [Developer & Extension Guide](#developer--extension-guide)

---

## What You Can Do With Smart Dashboard

- **Multi-Dashboard Bento Grids**: Create as many dashboards as you need (e.g., _Home_, _Homelab_, _Shop_, _Family_), switch from the header or tile shortcuts, and customize grid columns, tile sizes (`1x1` up to `5x2` / `3x4`), spacing, and custom uploaded wallpapers per dashboard.
- **Squircle Design & Per-Dashboard Glass Mode**: Choose Light, Dark, or System themes, pick global accent colors, and enable frosted-blur **Glass Mode** globally as a default or override it individually per dashboard.
- **Drag-and-Drop Arrange Mode**: Enter **Arrange** mode (or press `/arrange`) to reorder tiles, drag bottom-right resize handles, duplicate tiles, hide unused widgets without losing config, and insert sections or spacers.
- **Keyboard-First Command & Search Bar**: Focus anywhere with `/` or `Ctrl/Cmd+K`:
  - `!` **Quick Jumps** to bookmarks, URLs, and dashboards (with optional aliases).
  - `?` **Scoped Searches** (`?g`, `?ddg`, `?yt`, `?gh`, `?w`, `?maps`, `?ecosia`, `?sp`, and custom providers with inline tag chips).
  - `/` **Slash Commands** (`/hue:*`, `/docker:*`, `/household:*`, `/arrange`, `/theme`, `/refresh`, `/settings`, and more with `Tab` autocomplete).
  - **Built-in Live Tools**: Inline calculator & percentage phrases, unit/speed/volume/area/data/CSS/temperature converters, calendar week & date arithmetic, hex/RGB color preview, Unix timestamps, and automatic parcel carrier tracking links (DHL, DPD, Hermes, GLS, UPS, FedEx, Deutsche Post)—plus clipboard detection and server-backed frecency history.
- **Protected Credentials & Optional Login**: Passwords, API tokens, and private calendar URLs are stored write-only on the server (`DATA_DIR/secrets.json`, `0o600`), referenced safely as `{{secret:NAME}}`, and never returned to the browser. Built-in package secrets stay isolated from Custom API/Webhook tiles, custom secrets are bound to explicit target hosts with response scrubbing, and optional login (`DASHBOARD_ACCESS_PASSWORD`) protects `/api/*` with a signed `HttpOnly` cookie and brute-force throttling.
- **Workspace Presets & Demo Mode**: Start clean with **Minimal (Production)**, explore everything with **Demo Setup**, or preview tile sizes with **Widget Showcase**—and toggle sample data anytime via Demo Mode in System settings.
- **Portable Backup & Installable PWA**: Export or restore full JSON bundles (including uploaded wallpapers, intentionally omitting secrets) and install Smart Dashboard as a standalone desktop or mobile app with offline status awareness.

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

Smart Dashboard ships with **12 built-in packages and 72 tiles**. Every integration is organized as a modular package that can be enabled or hidden individually under **Settings → Packages** without losing saved configuration, and every tile can be added from the catalog with selectable sizes (`1x1` up to `5x2` / `3x4`).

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

Track local pickup dates and manage independent shopping lists without relying on external cloud services:

- `Waste Collection` (`household:waste`) — Import CSV or iCalendar (`.ics` / `.ical`, incl. `RRULE` & `EXDATE`) schedules, export CSV/ICS, customize bin colors, persist _Out_ status server-side, detect German public holidays by state, and shift holiday pickups to the next workday
- `Shopping List` (`household:shopping`) — Independent shopping list per tile with categories (auto-detected via DE/EN keywords), optional quantities, inline editing, bulk text import, view toggle, and collapsible completed section with one-click clear
- `Meal Planner` (`household:meals`) — Weekly ISO calendar plan (Mon–Sun) with configurable meal slots, optional notes & safe `http(s)` recipe links, and one-click ingredient handoff to any shopping list widget
- `Timetable` (`household:timetable`) — Multi-child family school schedule with a shared period grid, individual breaks per child, room/teacher/note fields, live current/next lesson indicator, editable sample plan, and `/household:school` command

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

## Command & Search Bar & Live Tools

The header search bar is a keyboard-first launcher that combines workspace search, shortcuts, package controls, instant utilities, and web search in one input.

### Keyboard Shortcuts

| Shortcut                             | Action                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `/` (outside inputs) or `Ctrl/Cmd+K` | Focus the search bar empty and open zero-state suggestions (clipboard + frecency history)      |
| `ArrowUp` / `ArrowDown`              | Navigate through grouped suggestions                                                           |
| `Tab`                                | Autocomplete the selected command, prefix chip (`!`, `?`, `/hue:`, `/docker:`, `/household:`), or clipboard |
| `Enter`                              | Execute the active item (open URL, switch dashboard, run command, jump to tile, or copy value) |
| `Ctrl/Cmd+Enter`                     | Open the selected link suggestion in a new browser tab                                         |
| `Backspace` (at empty chip start)    | Remove an active `?Scoped Search` chip                                                         |
| `Escape`                             | Close the dropdown, exit modals, or leave Arrange mode                                         |

> **Tip on `/`:** Pressing `/` anywhere outside an input focuses the search bar empty so you can type normally right away; pressing `/` once inside the bar switches into Command mode.

### `!` Quick Jumps (_Schnellsprünge_)

Jump straight to frequent URLs, homelab services, or dashboards:

- **Built-in starter jumps**: `!nas` (aliases: `!synology`), `!fritz` (`!fritzbox`, `!router`), and `!docker` (`!containers`, `!portainer`).
- **Automatic local matching**: When enabled under **Settings → Search Bar**, your own dashboards and bookmark tiles are also matched via `!` automatically.
- **Custom jumps**: Add, edit, or alias your own targets under **Settings → Search Bar → Quick Jumps**.

### `?` Scoped Searches (_Zielsuche_)

Prefix your query with `?` and a provider tag to turn it into an inline search chip:

| Prefix    | Aliases             | Target Provider            |
| --------- | ------------------- | -------------------------- |
| `?g`      | `google`            | Google Web Search          |
| `?ddg`    | `duckduckgo`        | DuckDuckGo                 |
| `?yt`     | `youtube`           | YouTube                    |
| `?gh`     | `github`            | GitHub Repositories & Code |
| `?w`      | `wiki`, `wikipedia` | Wikipedia (DE)             |
| `?maps`   | `osm`               | OpenStreetMap              |
| `?ecosia` | —                   | Ecosia                     |
| `?sp`     | `startpage`         | Startpage                  |

- Typing a prefix followed by a space converts it into a removable chip (e.g., `?gh react`).
- Pressing `Enter` with an empty query inside an active chip opens the provider's homepage directly.
- Custom scoped providers can be configured under **Settings → Search Bar → Scoped Searches**.

### `/` Commands (_Befehle_)

Execute dashboard actions or control connected packages straight from the bar (with `Tab` autocompletion and localized aliases):

- **Core & Workspace Commands**:
  - `/settings` (`einstellungen`, `config`, `prefs`) — Open Settings modal
  - `/shortcuts` (`kuerzel`, `kürzel`, `bangs`, `jumps`, `zielsuchen`, `schnellsprünge`) — Open Quick Jumps & Scoped Searches settings
  - `/history` (`verlauf`, `recent`) — Open Search History modal
  - `/clear` (`clear-history`, `leeren`, `verlauf-leeren`) — Clear search history
  - `/theme` (`dark`, `light`, `hell`, `dunkel`) — Toggle or set Light/Dark mode
  - `/arrange` (`edit`, `anpassen`, `layout`) — Toggle Arrange mode
  - `/fullscreen` (`vollbild`, `maximieren`) — Toggle browser fullscreen
  - `/refresh` (`reload`, `sync`, `neu-laden`) — Refresh widget data
  - `/packages` (`pakete`, `plugins`) — Open Package Manager
  - `/docs` (`hilfe`, `help`, `doku`) — Open in-app documentation
- **Philips Hue (`/hue:*`)**:
  - `/hue:light <name> [on|off|toggle]` — Switch individual lights (with live Bridge `Tab` suggestions)
  - `/hue:room <name> [on|off|toggle]` — Switch entire rooms/zones
  - `/hue:scene <name>` — Activate a lighting scene
  - `/hue:all-off` — Turn off all Hue lights
- **Docker / Portainer (`/docker:*`)**:
  - `/docker: <name>` — Live container suggestions with inline status
  - `/docker:start <container>`, `/docker:stop <container>`, `/docker:restart <container>` — Control containers directly once Portainer is connected
- **Household (`/household:*`)**:
  - `/household:` — Browse visible shopping lists and select a target list (aliases: `household`, `einkauf`, `shopping`)
  - `/household:add [@list] <item>` — Add an item (with automatic leading quantity & category detection) to a specific or default shopping list
  - `/household:meal` — Show planned meals for today and tomorrow and jump directly to the weekly meal planner

### Built-in Live Tools

Typing directly without a prefix evaluates local **Live Tools** instantly—press `Enter` or click to copy calculated values, or open detected tracking links:

| Tool Category                | Supported Inputs & Units                                                                                                                                                                                                                                 | Examples                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Calculator & Percentages** | `+`, `-`, `*`, `/`, parentheses, unary signs, trailing `%` (`100 + 19%`), natural percentage phrases (`von`/`of`, `auf`/`on`, `in %`)                                                                                                                    | `(129 * 1.19) + 5`, `45 + 15%`, `19% von 120`, `19% auf 100`, `25 von 80 in %`                               |
| **CSS Units**                | `px` ↔ `rem` (16 px base)                                                                                                                                                                                                                                | `24px`, `1.5rem in px`                                                                                       |
| **Length**                   | `km`, `m`, `cm`, `mm`, `mi`, `ft`, `in`                                                                                                                                                                                                                  | `10 km in mi`, `180 cm in ft`                                                                                |
| **Weight**                   | `kg`, `g`, `lbs` / `lb`, `oz`                                                                                                                                                                                                                            | `75 kg in lbs`, `500 g in oz`                                                                                |
| **Temperature**              | `°C` (`celsius`), `°F` (`fahrenheit`), `K` (`kelvin`)                                                                                                                                                                                                    | `22 °C in °F`, `300 K`                                                                                       |
| **Speed**                    | `km/h` (`kmh`), `mph`, `m/s`, `kn` / `kt`                                                                                                                                                                                                                | `120 km/h in mph`, `25 m/s in km/h`                                                                          |
| **Volume**                   | `l` (`liter`), `ml`, `cl`, `dl`, `gal`                                                                                                                                                                                                                   | `1500 ml in l`, `2 gal in l`                                                                                 |
| **Area**                     | `m²` / `m2` / `qm`, `cm²`, `km²`, `ha`, `sqft` / `ft²`, `acre`                                                                                                                                                                                           | `80 qm in sqft`, `2.5 ha in m²`                                                                              |
| **Data Size**                | Decimal (`KB`, `MB`, `GB`, `TB`) and binary IEC (`KiB`, `MiB`, `GiB`, `TiB`)                                                                                                                                                                             | `500 GB in GiB`, `2 TB in GB`                                                                                |
| **Date & Calendar Week**     | Current/specific ISO week (`kw`, `woche`, `cw`, `week`, `kw 24 2026`), date math (`heute`/`today`/`morgen`/`gestern`/`DD.MM.`/`YYYY-MM-DD` `+/-` days/weeks/months/years), day counters (`tage bis`, `days until`, `tage seit`, `days since`)            | `kw`, `kw 12 2026`, `heute + 14 tage`, `24.12.2026 - 3 wochen`, `tage bis 24.12.`                            |
| **Colors (Hex → RGB)**       | 3-digit & 6-digit hex codes with live color swatch preview                                                                                                                                                                                               | `#f60`, `#ff6b00`                                                                                            |
| **Unix Timestamps**          | Current epoch seconds (`now`) and 10-digit seconds or 13-digit milliseconds                                                                                                                                                                              | `now`, `1700000000`                                                                                          |
| **Package Tracking Links**   | Automatic pattern detection (DHL `12`/`16`/`20` digits, `0034…`, `JJD…`, `3S…`, `CY…DE`; UPS `1Z…`; Hermes `H…` or `14` digits; DPD `14` digits) and explicit carrier prefixes (`dhl`, `post` / `deutsche post`, `dpd`, `hermes`, `gls`, `ups`, `fedex`) | `00340434123456789012`, `JJD00039000712345678`, `1Z999AA10123456784`, `dhl 1234567890`, `dpd 01501234567890` |

### Prefix-Free Workspace Search, Clipboard & History

- **Workspace & Package Indexing**: Searching without a prefix finds dashboards, bookmarks (title, URL, tags), Markdown notes, open to-dos, upcoming calendar events, waste schedules, shopping lists (with quantities & categories), configured mail accounts, Docker containers/stacks, and Shopify items, with one-click tile jumping.
- **Direct URL Detection**: Recognizes domains, ports, and local/LAN IP addresses (`example.com`, `192.168.178.1`, `http://...`) and opens them directly when enabled.
- **Clipboard Suggestions**: Focusing the empty search bar surfaces copied URLs (`Open copied URL`) or short search terms (`Enter` searches immediately; `Tab` copies into the input for editing).
- **Frecency Search History & Fallback**: Tracks frequently and recently used selections on the server (`DATA_DIR/search-history.json`, removable individually or via `/history` and `/clear`) and falls back to your configured web search engine (Google, DuckDuckGo, Startpage, Ecosia, Bing, or custom URL).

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

### Security, Secrets, Backups & Server Migration

- **Write-Only Secret Isolation & Host Binding (`data/secrets.json`)**:
  - Passwords, API tokens, and private calendar URLs are stored exclusively on the server (`DATA_DIR/secrets.json`, `0o600`) and never sent back to the browser.
  - Built-in package secret namespaces (`hue.*`, `fritz.*`, `calendar.*`, `mail.*`, `portainer.*`, `shop.*`) are blocked from **API Query** (`custom-api`) and **Webhook** tiles so internal integration credentials cannot be redirected to external URLs.
  - Custom secrets used in Custom API / Webhook headers or payloads must be bound to explicit allowed target hostnames (e.g., `api.example.com` or `*.home.arpa`); cross-host redirects are rejected whenever secrets are attached, and resolved secret values (raw, URL-encoded, and Base64 forms) are scrubbed from API responses and previews before leaving the server.
- **Private LAN Targets (`ALLOW_PRIVATE_API_TARGETS`)**: Server-side fetches for Bookmarks, Custom APIs, Webhooks, Portainer, FRITZ!Box, and feeds block loopback/private IP ranges by default to prevent SSRF on public servers. Set `ALLOW_PRIVATE_API_TARGETS=true` on a trusted LAN or homelab host (cloud metadata & link-local IPs like `169.254.169.254` always stay blocked). For `.local` mDNS resolution inside Docker on Linux, uncomment `network_mode: host` in `docker-compose.yml`.
- **Authentication**: Set `DASHBOARD_ACCESS_PASSWORD` to require login across `/api/*` (30-day signed `HttpOnly` cookie with brute-force rate limiting). Set `DASHBOARD_AUTH=off` to disable login cleanly behind reverse-proxy SSO (Authentik/Authelia) or on an isolated LAN, or `DASHBOARD_AUTH=password` to fail startup if no password is configured.
- **Reverse Proxy (Caddy / Nginx / Traefik)**: Serve over **HTTPS** outside `localhost` so PWA installation and clipboard checks work smoothly. Express trusts `loopback, linklocal, uniquelocal` by default (`TRUST_PROXY`).
- **Backups & Why Secrets Are Omitted**:
  - **Settings → System → Backup & Restore** exports a portable JSON bundle containing dashboards, tiles, settings, shortcuts, to-dos, and embedded wallpapers—**intentionally omitting secret values** so downloaded browser backups never leak plaintext credentials (the bundle only records `requiredSecrets` key names).
  - **Same-server restore**: Restoring a JSON backup on the existing server keeps all credentials in `DATA_DIR/secrets.json` working automatically.
  - **Backing up secrets & migrating servers**: To back up secrets or move Smart Dashboard to a new host without re-entering passwords, back up the `./data` volume (especially `data/secrets.json` with `chmod 600`) plus any `.env` file via SSH/SFTP or volume snapshots alongside your JSON backup. On a fresh server without `secrets.json`, import the JSON backup and re-enter the listed `requiredSecrets` keys in Settings.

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

Server-side state (`CURRENT_STATE_VERSION = 20`, oldest migratable `11`) is migrated automatically in `server/state/stateMigrations.ts` before validation, writing a timestamped `.bak-v<from>-<timestamp>` backup first.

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
