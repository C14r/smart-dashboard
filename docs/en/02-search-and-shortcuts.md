---
docId: 02-search-and-shortcuts
lang: en
title: Search, Shortcuts & Commands
summary: !Quick Jumps, ?Scoped Searches, /Commands, live calculators, clipboard suggestions, and history.
icon: ph-magnifying-glass
category: guides
order: 2
---

# Search, Shortcuts & Commands

The header search bar combines workspace navigation, custom shortcuts, live utility tools, package actions, and web search in a single keyboard-first bar.

## Keyboard Shortcuts

| Shortcut                                   | Action                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `/` (outside inputs) or `Ctrl+K` / `Cmd+K` | Focus the empty search bar and show top suggestions                                      |
| `ArrowUp` / `ArrowDown`                    | Move through grouped results in the dropdown                                             |
| `Tab`                                      | Autocomplete the selected command, prefix chip, or clipboard text                        |
| `Enter`                                    | Execute the active result (open link, switch dashboard, run action, or copy math result) |
| `Ctrl+Enter` / `Cmd+Enter`                 | Open the selected URL suggestion in a new tab                                            |
| `Backspace` (at start of input)            | Remove an active `?Scoped Search` chip                                                   |
| `Escape`                                   | Close dropdowns, modals, or exit Arrange mode                                            |

> **Note on `/`:** Pressing `/` outside inputs opens the search bar empty so you can immediately type any query. Press `/` once inside the search bar to enter Command mode.

## Prefixes (`!`, `?`, `/`)

### `!` Quick Jumps

Jump straight to saved destinations or dashboards without typing a query:

- Examples: `!nas`, `!fritz`, `!net` (including optional aliases).
- When automatic local matching is enabled, your dashboards and bookmark tiles are also available via `!`.
- Configure custom jumps under **Settings → Search Bar → Quick Jumps**.

### `?` Scoped Searches

Start with `?` followed by a source prefix and your search query:

- `?yt lo-fi` or `?youtube lo-fi` — Search YouTube
- `?gh react` or `?github react` — Search GitHub
- `?w observatory` or `?wiki observatory` — Search Wikipedia
- `?maps munster` or `?osm munster` — Search OpenStreetMap
- Once recognized, the prefix turns into a visual chip. Pressing `Enter` with no query opens the site's home page.
- Manage sources under **Settings → Search Bar → Scoped Searches**.

### `/` Commands

Run built-in workspace actions or control connected packages directly:

- **Workspace & Settings**: `/settings`, `/shortcuts`, `/history`, `/clear`, `/theme`, `/arrange`, `/fullscreen`, `/refresh`, `/packages`, `/docs`
- **Philips Hue**: `/hue:light`, `/hue:room`, `/hue:scene`, `/hue:all-off` (supports `on`, `off`, and `toggle` plus `Tab` completion from your live Bridge targets)
- **Portainer / Docker**: `/docker:start`, `/docker:stop`, `/docker:restart` (available once Portainer is connected)

## Prefix-Free Search

Typing normally without a prefix searches multiple sources at once:

1. **Live Calculator & Converters**: Evaluates math (`129 * 1.19`, `45 + 15%`), units (`10 km in mi`, `24 px in rem`, `22 °C in °F`), hex colors (`#ff6b00` → `rgb(...)` with swatch), and Unix timestamps (`now`, `1735689600`). Press `Enter` or click to copy the result.
2. **Dashboards & Tile Contents**: Matches dashboard names, bookmarks, notes, open to-dos, and upcoming calendar events with clear source labels.
3. **Direct URLs & Web Search**: Recognizes domains and local hosts (`example.com`, `192.168.178.1`) and provides your configured default search engine as a fallback.

## Clipboard Detection & Search History

- **Clipboard Detection**: When _Check clipboard on focus_ is enabled under **Settings → Search Bar → General**, focusing the empty bar surfaces copied URLs or short search phrases (`Enter` searches right away; `Tab` inserts the text for editing).
- **Frecency History**: Frequently and recently used entries appear automatically in the zero-state list. Remove individual entries with `×` or manage everything via `/history` and `/clear`.
