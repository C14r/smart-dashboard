---
title: Search, Commands & Shortcuts
summary: !Quick Jumps, ?Scoped Searches, /Commands, live calculators/converters, clipboard detection, and Frecency history.
icon: ph-magnifying-glass
order: 2
---

# Search, Commands & Shortcuts

The header search bar unifies dashboard navigation, widget/bookmark lookup, custom quick jumps, scoped searches, app commands, live calculator/converter tools, clipboard hints, and Frecency search history in a single keyboard-first bar.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` (outside inputs) or `Ctrl+K` / `Cmd+K` | Focus the header search bar empty and inspect zero-state suggestions |
| `ArrowUp` / `ArrowDown` | Navigate through grouped suggestions in the dropdown |
| `Tab` | Autocomplete the selected command, prefix, or clipboard text into the input |
| `Enter` | Execute the active suggestion (switch dashboard, run command, copy math result, or open URL) |
| `Ctrl+Enter` / `Cmd+Enter` | Open the selected URL suggestion in a new tab |
| `Backspace` (at start of input) | Remove an active `?Scoped Search` chip |
| `Escape` | Close open dropdowns, modals, or exit Arrange mode |

> **Note on `/`**: Pressing `/` outside editable inputs opens the search bar empty (so you can immediately start typing any query). Press `/` a second time inside the search bar to enter Command mode.

## Prefix System

### `!` Schnellsprünge (Quick Jumps)
Start with `!` to open a target URL or switch to a dashboard directly without a search term:
- `!nas`, `!fritz`, `!net` — Custom quick jumps (with optional aliases such as `!synology` or `!homelab`).
- Automatic local matches (when enabled) also index your dashboards and bookmark tiles (e.g. `!tagesschau`).
- Configured under **Settings → Suchfeld → ! Schnellsprünge**.

### `?` Zielsuche (Scoped Search)
Start with `?` followed by a source shortcut (whitespace after `?` is tolerated, e.g. `? yt Test`) and optional aliases:
- `?yt lo-fi` or `?youtube lo-fi` — Search YouTube
- `?gh react` or `?github react` — Search GitHub
- `?w astrolabium` or `?wiki astrolabium` — Search Wikipedia
- `?maps münster` or `?osm münster` — Search OpenStreetMap
- Once a valid prefix + space is typed, it renders as a visual chip (`?yt · YouTube`) in the input.
- Pressing `Enter` without a search term opens the configured base URL of that source.
- Configured under **Settings → Suchfeld → ? Zielsuchen**.

### `/` Befehle (Commands)
Start with `/` to trigger built-in and package-registered app actions:
- `/settings` — Open Dashboard Settings
- `/shortcuts` — Open Quick Jumps & Scoped Searches settings
- `/history` — Open and manage your Search History modal
- `/clear` — Clear saved search history
- `/theme`, `/arrange`, `/fullscreen`, `/refresh`, `/packages`, `/docs` — Quick workspace controls (dashboards themselves are switched directly via normal search without a prefix or via `!` quick jumps).
- `/hue:light`, `/hue:room`, `/hue:scene`, `/hue:all-off` — Control Philips Hue lights, rooms, and scenes with live target suggestions from your Bridge & tiles (e.g. `/hue:light Tischlampe off`, `/hue:room Wohnzimmer on`, `/hue:scene Abend`, or `/hue:all-off`). Supports `on`/`an`/`ein`, `off`/`aus`, and `toggle`/`umschalten`, `Tab` completion, toast confirmation, and automatic widget refresh.

## Search Without Prefix

Typing normally without a prefix searches multiple sources simultaneously with clear type & origin badges:
1. **Live Calculator & Converters** — Automatically evaluates arithmetic (`129 * 1,19`, `45 + 15%`), length/weight/temperature/CSS units (`10 km in mi`, `24 px in rem`, `22 °C in °F`), hex colors (`#ff6b00` → `rgb(255, 107, 0)` with color swatch), and Unix timestamps (`now`, `1735689600`). Press `Enter` or click to copy the result to the clipboard.
2. **Dashboards** — Instant matches across dashboard titles and descriptions (`News` → switch directly to the matching dashboard).
3. **Widgets & Bookmarks** — Searches bookmark titles/URLs, widget titles/notes/configs, and open to-do items with clear origin labels (e.g. `Bookmark · Smart Home`).
4. **Fuzzy Quick Jumps, Commands & History** — Surfaces matching shortcuts, commands, and past Frecency entries.
5. **Direct URLs & Web Search Fallback** — Recognizes domains/URLs (`example.com`, `192.168.178.1`) and always offers your configured default web search engine as a reliable fallback.

## Clipboard Detection & Frecency History

- **Clipboard Detection**: When focusing the empty search bar (controlled via **Settings → Suchfeld → Allgemein → Zwischenablage beim Fokus prüfen**, on by default), the bar checks single-line clipboard content (`<= 120` chars, respecting browser permission):
  - URLs appear at the top as `Kopierte URL öffnen: …`
  - Plain text appears as `Nach „…“ suchen` (`Enter` searches immediately; `Tab` copies the text into the input so you can prepend e.g. `?yt `).
- **Frecency Search History**: Executed dashboards, bookmarks, quick jumps, scoped searches, commands, URLs, and web searches are persisted server-side in `DATA_DIR/search-history.json` via `/api/state/search-history` with frequency (`count`) and recency (`lastUsed`). The empty focused bar displays your Top 5 Frecency entries, each individually removable with `×` or managed via `/history` and `/clear`.

## Developer Guide: Extending Commands & Widget Search

Packages under `src/packages/<slug>/` can register both `/` commands and searchable widget content declaratively via their `DashboardPackageManifest`:

1. Create `src/packages/<slug>/commands/index.ts` exporting `PackageCommandDefinition[]` (`id`, `trigger`, optional `aliases`, `title`, `description`, `packageSlug`, `category`, `icon`, `execute(ctx, args)`).
2. Optionally create `src/packages/<slug>/searchProvider.ts` implementing `PackageSearchProvider` (`getEntries(widget, ctx): PackageSearchEntry[]`) to expose custom widget fields, items, or deep links to header search.
3. Attach `commands` and `searchProvider` in `src/packages/<slug>/index.ts`. Disabled packages automatically hide their commands and widget search entries.
