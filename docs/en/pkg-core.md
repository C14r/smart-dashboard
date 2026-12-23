---
docId: pkg-core
lang: en
title: Core Utilities
summary: Configure clocks, timers, tasks, Markdown notes, bookmarks, service checks, IP monitor, webhooks, and custom API tiles.
icon: ph-squares-four
category: packages
pkg: core
order: 10
---

## Setup & Everyday Usage

All Core tiles work immediately after adding them—no external accounts required:

1. **Clock, Stopwatch & Countdown**: Set 24h/12h format, seconds display, and default countdown duration in package settings.
2. **Tasks & Notes**: To-Dos sync automatically. Notes tiles support Markdown including interactive checklists (`- [ ] Task`) and an optional plain-text mode per tile.
3. **Bookmarks & Navigation**: Bookmarks are searchable right from the header search bar and can optionally show background reachability status. Use **Previous Dashboard** and **Next Dashboard** to step through your dashboard order (with optional wrap-around, target icon with small directional arrow, target description, and target names at `2×1` and wider).
4. **Service Checks & IP Monitor**: Monitors configured services for availability/latency and displays LAN/WAN IP details with optional public WAN IP masking (shared with FRITZ!Box tiles).
5. **Custom API & Webhooks**: Use `{{secret:NAME}}` placeholders for protected API tokens or headers. Querying private LAN hosts requires your server administrator to enable local network targets.
