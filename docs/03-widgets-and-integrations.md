---
title: Widgets & Integrations
summary: Live-connected production widgets vs. demo-only prototype packs.
icon: ph-squares-four
order: 3
---

# Widgets & Integrations

In `prod` mode, the widget catalog highlights and filters exclusively to production-ready widgets backed by live client/server functionality.

## Production-Ready Packages

### Core (`core`)
Organized into four subsections in both the widget catalog and Core package settings:
- **Uhr & Timer**: Live clock (`clock`) with optional seconds and 12h/24h toggle, stopwatch (`stopwatch`), and countdown timer (`countdown`).
- **Aufgaben & Notizen**: Persistent To-Do List (`todo`) and per-tile Quick Notes (`notes`, `Notizfeld`) with GFM Markdown formatting, clickable checklists (`- [ ]`), external links, view/edit toggle, and optional plain-text mode per tile.
- **Navigation & Links**: Web bookmarks (`bookmark`) with optional background HTTP reachability status badges via `/api/core/bookmark-status`, dashboard switcher links (`dashboard`), header search trigger (`search-trigger`), and back-to-home tiles (`back`). Bookmarks, notes, and to-dos are indexed directly in header search.
- **APIs & Webhooks**: Generic REST/JSON tile (`custom-api`) with `{{path}}` templates, custom headers, and threshold alerts via `/api/core/custom-api`; plus clickable HTTP trigger buttons (`webhook`) with optional confirmation and JSON payload via `/api/core/webhook/trigger`.
- **System & Layout**: Settings shortcut (`settings`), theme toggle (`theme`), empty spacer (`empty`), and recessed spacer (`recessed`). Core also registers system slash commands (`/settings`, `/shortcuts`, `/history`, `/clear`, `/theme`, `/arrange`, `/fullscreen`, `/refresh`, `/packages`, `/docs`) for the header search bar.
- *Local LAN targets*: For security in cloud/public setups, private IPs and `.local`/`.home.arpa`/`localhost` hosts are blocked by default. On a self-hosted Raspberry Pi or homelab server, set `ALLOW_PRIVATE_API_TARGETS="true"` (see **Docker & Deployment**) to allow Bookmark status checks, Custom API, and Webhook tiles to query local services.

### Weather (`weather`)
- Fetches live current conditions, min/max temperatures, wind, humidity, and multi-day forecasts from **Open-Meteo** via `/api/weather/forecast`.
- Automatically detects approximate location via the request's client IP (GeoIP), or uses a manual city/coordinate override configured in Weather Settings.

### News & Knowledge (`news`)
- **RSS / Atom Feed**: Server-side feed parser (`/api/news/rss`) supporting custom feed URLs and configurable article counts per widget.
- **Wikipedia Article**: Displays article summaries and links via `/api/news/wiki` in your selected language.
- **Verse of the Day (`daily-verse`)**: Daily Bible verse widget powered live via `/api/bible/daily` with translation support and click-to-cycle next verse.

### Homelab & Network (`homelab`)
- **Service Uptime Checks**: Monitors HTTP status and response latency for configured endpoints via `/api/homelab/uptime`.
- **IP & Location**: Displays public IP, GeoIP location, and LAN interface details with one-click copy via `/api/homelab/ip`.

### Finance (`finance`)
- **Stock & ETF Quotes**: Watchlist ticker quotes via `/api/finance/stocks`.
- **Currency Converter (FX)**: Live exchange rates across common currencies via `/api/finance/fx`.

### Sports & Clubs (`sports`)
- **Favorite Club Results & Fixtures**: Live and recent scores, league table rank/points, recent form strip, and upcoming fixtures for German clubs (`bl1`, `bl2`, `bl3`, `dfb`) via **OpenLigaDB** and international clubs via **TheSportsDB** through `/api/sports/club`.
- Supports per-tile club/league overrides as well as global default club and polling settings.

## Demo-Only Prototype Packs

The following packs are available in `demo` mode for UI preview and future backend integration:

- **Philips Hue** (`hue`) — Room switches, single lights with dimming, scenes, and header search bar commands (`/hue:light`, `/hue:room`, `/hue:scene`, `/hue:all-off`) backed by a local Bridge or Demo simulator.
- **FRITZ!Box** (`fritzbox`)
- **Proxmox & Portainer** (`homelab:proxmox`, `homelab:portainer`)
- **Calendar & Waste Collection** (`calendar`)
- **IMAP Mail** (`mail`) and **Shopify** (`shop`)

## Search Suggestion Providers (`suggestionProviders`)

Packages can extend normal header search (without `/`, `?`, or `!` prefixes) by declaring `suggestionProviders` on `DashboardPackageManifest`:

- **`execution: 'sync'`**: Runs immediately in Phase 1 (e.g. `core.live-tools` for calculator/unit/color/timestamp evaluation).
- **`execution: 'async'`**: Runs in Phase 2 after debouncing (`debounceMilliseconds`, default `200`) with per-query `AbortSignal` cancellation, per-provider timeout (`timeoutMilliseconds`, default `1500`), and error isolation (`Promise.allSettled`). Async providers should call their package's `api.ts` client and forward `context.signal` so mock fallbacks and request cancellation work automatically.

```ts
import { fetchRssFeed } from '@/packages/news/api';
import type { PackageSuggestionProvider } from '@/types/dashboard';

export const newsSuggestionProviders: PackageSuggestionProvider[] = [
    {
        id: 'news.article-lookup',
        priority: 40,
        execution: 'async',
        minimumQueryLength: 3,
        debounceMilliseconds: 250,
        timeoutMilliseconds: 1500,
        provide: async (context) => {
            const articles = await fetchRssFeed(
                { feedUrl: 'https://www.heise.de/rss/heise-atom.xml', limit: 5 },
                context.signal,
            );
            const lowerQuery = context.query.toLowerCase();
            return articles
                .filter((article) => article.title.toLowerCase().includes(lowerQuery))
                .map((article) => ({
                    key: `news-async-${article.id}`,
                    kind: 'package',
                    group: 'package',
                    title: article.title,
                    meta: article.category,
                    typeLabel: 'News',
                    icon: 'ph-duotone ph-newspaper',
                    iconColor: 'text-sky-500',
                    url: article.url,
                }));
        },
    },
];
```

