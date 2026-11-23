---
title: Backup & App Installation (PWA)
summary: Exporting/restoring JSON bundles with wallpapers and installing as a standalone PWA.
icon: ph-floppy-disk
order: 4
---

# Backup & App Installation (PWA)

All dashboard data lives on the server in `DATA_DIR` (`dashboard-state.json` and `uploads/`) rather than browser `localStorage`, so your layout stays consistent across browsers and devices.

## Backup Export & Restore

Open **Settings → Design & System → Datensicherung & Wiederherstellung**:

- **Export (`Backup herunterladen`)**: Flushes any pending changes to the server and downloads a portable `smart-dashboard-backup-YYYY-MM-DD.json` file containing all dashboards, widgets, settings, shortcuts, to-dos, and embedded custom uploaded wallpapers.
- **Import (`Backup importieren`)**: Select a previously exported `.json` backup (or a raw `dashboard-state.json`). The app validates the file structure and shows a preview summary (dashboard count, tile count, embedded wallpapers, export date) before asking you to confirm.
- Embedded wallpaper images are verified by file signature and size (max 6 MB each) before being restored into `DATA_DIR/uploads/`.

## Installing as a Progressive Web App (PWA)

Smart Local Dashboard ships with a Web App Manifest (`SmartDash`) and service worker:

1. **Chromium / Edge / Android**: Click the **App installieren** button in the header or under **Settings → Design & System → App-Installation (PWA)**. Once launched in standalone mode, the install button hides automatically.
2. **iPhone / iPad (Safari)**: Tap **Installieren / iOS-Anleitung** for step-by-step instructions (*Share → Add to Home Screen*).
3. **Offline Mode**: Static UI assets are precached by the service worker, while `/api/*` endpoints always bypass navigation fallback so live widget telemetry and state saves are never stale. If network connectivity drops, an offline banner appears automatically.

> Remember: Outside of `http://localhost`, browsers require **HTTPS** for PWA installation and service worker registration.
