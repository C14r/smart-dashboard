# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden in dieser Datei dokumentiert.

## [1.0.0] - 2026-12-04

### Features
- `feat(calendar)`: add CalDAV auto-discovery and ICS feed integration with recurring/all-day event support plus Agenda (`calendar:agenda`), Month Overview (`calendar:month`), and Event Countdown (`calendar:countdown`) widgets
- `feat(news)`: add Joke of the Day (`news:joke`) and Quote of the Day (`news:quote`) widgets with DE/EN support, Safe-Mode, categories, and automatic daily rotation
- `feat(fritzbox)`: add live TR-064 & AHA-HTTP backend integration with devices, call list, Smart Home, guest Wi-Fi QR code, and live traffic widgets
- `feat(todo)`: restrict sizes to 2x2+ and add split view, header filter toggle, progress bar, and inline editing
- `feat(notes)`: remove 1x1 size and add formatting toolbar, split view, copy action, and task progress for large tiles
- `feat(widgets)`: add responsive layouts, progress bar, and presets to countdown widget
- `feat(widgets)`: add responsive layouts and lap tracking to stopwatch widget
- `feat(ui)`: expand Phosphor icon catalog and Tailwind color palette across pickers and accents
- `feat(widgets)`: refactor clock widget and add calendar view
- `feat`: implement state versioning and validation
- `feat`: add floating effect to arrange toolbar
- `feat`: add asynchronous search suggestion providers
- `feat(hue)`: add custom device type and status endpoint
- `feat`: implement password authentication and secret storage
- `feat`: implement optimistic concurrency control
- `feat`: add Shopify integration and update API models
- `feat(notes)`: add GFM markdown support to notes widget
- `feat`: add server-side search history and commands
- `feat(core)`: add bookmark, API, and webhook features
- `feat`: implement dashboard state v4 and widget refresh
- `feat`: implement extensible plugin architecture
- `feat`: implement sectioned dashboard grid
- `feat(settings)`: add package management system
- `feat`: add i18n support and dynamic accent colors
- `feat(core)`: add Daily Verse widget and update dependencies

### Refactoring & Fixes
- `refactor`: update environment config and dev server
- `refactor`: move note markdown helpers to dedicated file
- `fix`: fixes from code review
- `refactor`: decouple settings tabs from state props
- `refactor`: improve security, proxy handling, and API cache
- `refactor`: migrate project to React and TypeScript

### Chore & Infrastructure
- `chore`: revise `.env.example` with new variables and comments
- `chore(docker)`: improve container startup and permissions
- `chore`: clean up project dependencies
- `chore`: setup linting, formatting, and testing
- `chore`: rename project and standardize environment
- `chore`: initial commit
