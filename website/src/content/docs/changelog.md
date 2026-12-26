---
title: "Changelog"
description: "Versionshistorie und neue Funktionen von Smart Dashboard."
sidebar:
  order: 90
---
Alle nennenswerten Änderungen an diesem Projekt werden in dieser Datei dokumentiert.

## [Unreleased]

### Features

- `feat(household)`: add multi-child Family Timetable (`household:timetable`) with a shared period grid, individual breaks per child placed chronologically, `Alle heute` live overview + per-child week tabs, inline lesson editor (subject, room, teacher, note), live current/next lesson highlight, strict global Demo Mode handling (no manual demo-data buttons), and `/household:school` Command Bar command plus global search indexing
- `feat(household)`: finish Waste Collection (`household:waste`) with RFC 5545 `.ics`/`.ical` import (unfolding, `EXDATE`, simple `RRULE` expansion) & export, German public holiday detection across all 16 states (`wasteHolidayRegion`), one-click holiday workday shift (+1 Mon–Sat skipping consecutive holidays), subtle tile holiday hints, and inline delete-all confirmation
- `feat(household)`: add weekly Meal Planner (`household:meals`) with ISO calendar week navigation (Mon–Sun), configurable meal slots (`dinner`, `lunch + dinner`, or all 3), optional notes & safe `http(s)` recipe links, and one-click ingredient transfer into any `household:shopping` widget with open-item deduplication
- `feat(household)`: add `/household:meal` Command Bar command showing today's and tomorrow's planned meals plus search indexing for dishes, dates, slots, and ingredients
- `feat(household)`: add independent per-widget Shopping List (`household:shopping`) with 8 categories, DE/EN keyword auto-detection, optional quantities, inline editing, bulk text import, view toggle, and collapsible completed section with one-click clear
- `feat(state)`: bump persisted dashboard state schema to v20 with lossless migrations (`16 → 17 → 18 → 19 → 20`) and server-side validation for shopping list, meal planner, waste holiday region, and timetable fields

### Docs & Tests

- `docs`: mark `household:timetable` completed in `ROADMAP.md`, and sync `README.md`, `docs/{de,en}/pkg-household.md`, and `website/` docs with 72 tiles, `household:timetable`, `/household:school`, and state version 20
- `test`: add unit tests for timetable helpers, chronological break merging, live status resolution, `/household:school` command, search indexing, and v19→v20 migration (`tests/householdTimetable.test.ts`, `tests/stateMigrations.test.ts`, `tests/dashboardStateClient.test.ts`)

## [1.0.0] - 2026-12-12

### Features

- `feat(household)`: add dedicated Household package, backend service, and Waste Collection (`household:waste`) widget with CSV/text import, bin colors, and day-before reminders
- `feat(mail)`: add live multi-account IMAP backend (`imapflow` / `mailparser`), provider presets, folder discovery, per-tile folder assignment, header unread filter, sanitized preview modal, and `\Seen` status sync
- `feat(docker)`: extract standalone Docker package (`docker:containers`, `docker:stacks`, `docker:host`) with Portainer start/stop/restart actions, live logs modal, status cycle filter, and `/docker:*` commands
- `feat(shop)`: expand Shopify integration with `shop:orders` (incl. Order Detail Modal), `shop:inventory`, `shop:bestsellers`, and `shop:customers` widgets plus live scope verification
- `feat(ui)`: support per-dashboard **Glass Mode** overrides alongside global Design default, squircle card styling refinements, and `showcase` workspace preset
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

- `refactor(widgets)`: extract shared widget card shell, header, cycle filter, empty/unconfigured states, integration query hooks, and settings UI primitives
- `fix(demo-mode)`: require explicit Demo Mode for sample data and show direct setup prompts for unconfigured integrations in live mode
- `refactor(i18n)`: standardize widget naming across Core, FRITZ!Box, News (Wikipedia), Emails (`E-Mail Ordner`), and Shopify
- `refactor`: update environment config and dev server
- `refactor`: move note markdown helpers to dedicated file
- `fix`: fixes from code review
- `refactor`: decouple settings tabs from state props
- `refactor`: improve security, proxy handling, and API cache
- `refactor`: migrate project to React and TypeScript

### Chore, Docs & Infrastructure

- `docs`: overhaul `README.md` with hero visual, 12-package widget guide, and developer/extension handbook; sync bilingual in-app docs
- `test`: add unit tests for locale consistency, mail providers, household waste parsing, auth client, strict Demo Mode, and cycle filters
- `chore`: revise `.env.example` with new variables and comments
- `chore(docker)`: improve container startup and permissions
- `chore`: clean up project dependencies
- `chore`: setup linting, formatting, and testing
- `chore`: rename project and standardize environment
- `chore`: initial commit

