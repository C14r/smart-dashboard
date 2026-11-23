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
- **Aufgaben & Notizen**: Persistent To-Do List (`todo`) and per-tile Quick Notes scratchpad (`notes`, `Notizfeld`).
- **Navigation & Links**: Web bookmarks (`bookmark`), dashboard switcher links (`dashboard`), and back-to-home tiles (`back`).
- **System & Layout**: Settings shortcut (`settings`), theme toggle (`theme`), empty spacer (`empty`), and recessed spacer (`recessed`).

### Weather (`weather`)
- Fetches live current conditions, min/max temperatures, wind, humidity, and multi-day forecasts from **Open-Meteo** via `/api/weather/forecast`.
- Automatically detects approximate location via the request's client IP (GeoIP), or uses a manual city/coordinate override configured in Weather Settings.

### News & Knowledge (`news`)
- **RSS / Atom Feed**: Server-side feed parser (`/api/news/rss`) supporting custom feed URLs and configurable article counts per widget.
- **Wikipedia Article**: Displays article summaries and links via `/api/news/wiki` in your selected language.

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

- **Philips Hue** (`hue`)
- **FRITZ!Box** (`fritzbox`)
- **Proxmox & Portainer** (`homelab:proxmox`, `homelab:portainer`)
- **Calendar & Waste Collection** (`calendar`)
- **IMAP Mail** (`mail`), **Shopify** (`shop`), and **Bible** (`bible`)
