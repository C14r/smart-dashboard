---
docId: 03-settings-and-backup
lang: en
title: Settings, Secrets & Backup
summary: Navigating Settings tabs, safe credential storage, JSON backups, and installing as a PWA.
icon: ph-floppy-disk
category: guides
order: 3
---

# Settings, Secrets & Backup

The **Settings** dialog brings global appearance, language, search behavior, active packages, integration credentials, and backups together in one place.

## Finding Your Way Around Settings

- **Design**: Color mode (Light/Dark/System), global accent color, and frosted Glass mode default (overridable per dashboard).
- **System**: Interface language (German/English), bookmark tab preference, global Demo mode toggle, App installation (PWA), Backup & Restore, and workspace presets (_Minimal_, _Demo_, _Showcase_).
- **Packages**: Enable or hide packages to keep your widget catalog and search bar focused.
- **Search Bar**: Default search provider, clipboard detection, `!` Quick Jumps, and `?` Scoped Searches.
- **Dashboards & Package Tabs**: Per-dashboard layout adjustments (including per-dashboard Glass Mode) and integration-specific settings.

## Credentials, Secrets & Demo Mode

- **Protected Storage**: Passwords, API tokens, and private calendar URLs (such as FRITZ!Box, Philips Hue, Portainer, Calendar, or Custom API headers) are stored securely on the server separately from normal dashboard JSON and are never sent back to the browser in plain text.
- **Secret Placeholders**: Inside widget and package configs, saved credentials appear strictly as safe placeholders such as `{{secret:NAME}}`.
- **Live vs. Demo Mode**: When global _Demo Mode_ under **Settings → System** is turned off, unconfigured integrations show a direct setup prompt instead of sample data. Enable Demo Mode whenever you want to preview widgets with sample data.

## Backup & Restore

Open **Settings → System → Backup & Restore**:

1. **Export (`Download backup`)**: Flushes pending edits and downloads a portable JSON bundle containing all dashboards, widgets, settings, shortcuts, to-dos, and embedded custom wallpapers.
2. **Import (`Import backup`)**: Select a previously exported `.json` backup file. Before restoring, the dialog shows a preview summary (dashboard count, tiles, embedded images, and export timestamp) for confirmation.
3. **Credentials Note**: For security reasons, exported backups **do not** include saved passwords or API tokens. When moving to a new server, the restore summary lists which secret keys need to be re-entered in package settings.

## Installing as a Standalone App (PWA)

Smart Dashboard can be installed like a native desktop or mobile app without browser chrome:

1. **Desktop (Chrome / Edge) & Android**: Click **Install App** in the header or under **Settings → System → App Installation (PWA)**. Once launched as a standalone app, the install prompt hides automatically.
2. **iPhone & iPad (Safari)**: Open **App Installation (PWA)** for step-by-step instructions (_Share button → Add to Home Screen_).
3. **Offline Awareness**: If connectivity drops, an offline banner appears automatically so you know live telemetry is paused.

> **Important:** Outside of `localhost`, browsers require **HTTPS** for PWA installation and clipboard access.
