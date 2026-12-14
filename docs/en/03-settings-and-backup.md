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

- **Protected Storage (Write-Only)**: Passwords, API tokens, and private calendar URLs (such as FRITZ!Box, Philips Hue, Portainer, Calendar, Mail, Shopify, or Custom API headers) are stored separately from normal dashboard JSON inside `data/secrets.json` (mode `0600`) and are never sent back to the browser in plain text.
- **Secret Placeholders & Isolation**: Inside widget and package configs, saved credentials appear strictly as safe placeholders such as `{{secret:NAME}}`. Built-in integration credentials (`hue.*`, `fritz.*`, `calendar.*`, `mail.*`, `portainer.*`, `shop.*`) stay strictly scoped to their own server services and are blocked from **API Query** (`custom-api`) and **Webhook** tiles.
- **Host Binding & Response Scrubbing for Custom API / Webhook**: Custom secrets used in API Query or Webhook tiles must be explicitly bound to one or more allowed target hosts (such as `api.example.com` or `*.home.arpa`). The server blocks cross-host HTTP redirects whenever secrets are attached and scrubs resolved secret values (plus URL-encoded and Base64 forms) from returned payloads and previews.
- **Live vs. Demo Mode**: When global _Demo Mode_ under **Settings → System** is turned off, unconfigured integrations show a direct setup prompt instead of sample data. Enable Demo Mode whenever you want to preview widgets with sample data.

## Backup, Missing Secrets & Server Migration

Open **Settings → System → Backup & Restore**:

1. **Export (`Download backup`)**: Flushes pending edits and downloads a portable JSON bundle containing all dashboards, widgets, settings, shortcuts, to-dos, and embedded custom wallpapers.
2. **Import (`Import backup`)**: Select a previously exported `.json` backup file. Before restoring, the dialog shows a preview summary (dashboard count, tiles, embedded images, and export timestamp) for confirmation.
3. **Why Secrets Are Excluded From JSON Backups**: For security reasons, JSON backups downloaded through the browser **never** contain plaintext passwords, API tokens, or private calendar URLs—preventing accidental credential exposure in local download folders or cloud sync directories. Exported files only keep placeholder names under `requiredSecrets`.
   - **Restoring on the same server**: As long as `data/secrets.json` remains on the server, all integrations keep working immediately after importing a backup.
   - **Migrating to a new server (without re-entering secrets)**: Copy **`data/secrets.json`** (or the entire **`./data`** Docker volume) and any **`.env`** file from the old server to the new server alongside importing your JSON backup, and preserve restrictive permissions (`chmod 600 data/secrets.json`). Alternatively, the import confirmation box lists the exact `requiredSecrets` keys to re-enter in package settings.

## Installing as a Standalone App (PWA)

Smart Dashboard can be installed like a native desktop or mobile app without browser chrome:

1. **Desktop (Chrome / Edge) & Android**: Click **Install App** in the header or under **Settings → System → App Installation (PWA)**. Once launched as a standalone app, the install prompt hides automatically.
2. **iPhone & iPad (Safari)**: Open **App Installation (PWA)** for step-by-step instructions (_Share button → Add to Home Screen_).
3. **Offline Awareness**: If connectivity drops, an offline banner appears automatically so you know live telemetry is paused.

> **Important:** Outside of `localhost`, browsers require **HTTPS** for PWA installation and clipboard access.
