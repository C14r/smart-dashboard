---
title: Getting Started & Profiles
summary: Profiles (prod vs. demo), workspace presets, multi-dashboards, and tile arrangement.
icon: ph-rocket-launch
order: 1
---

# Getting Started & Profiles

Smart Dashboard organizes your services, bookmarks, and live widgets into customizable grid-based dashboards with server-side persistence.

## Application Profiles (`prod` vs. `demo`)

When no saved configuration exists on the server, the initial workspace depends on `APP_PROFILE`:

| Profile | Default Environment | Initial Workspace | Widget Catalog |
| --- | --- | --- | --- |
| `prod` | `NODE_ENV=production` / Docker | Single **Smart Home** dashboard with Clock, Tasks, Notes, Bookmarks, Host System, Settings, and Documentation | Shows only production-ready live integrations |
| `demo` | `NODE_ENV=development` | Four demo dashboards (`Smart Home`, `Netzwerk`, `Bibel`, `Lesezeichen`) | Shows all packs including UI prototypes |

You can switch between the **Minimal (Production)** preset and the **Demo** workspace at any time under **Settings → Design & System → Start-Vorlage & Profil**.

## Managing Dashboards & Tiles

1. **Switch or Create Dashboards**: Click the dashboard title in the top-left header to switch dashboards or create a new custom dashboard.
2. **Arrange Mode (`Anpassen`)**: Toggle Arrange mode in the header to drag-and-drop tiles, resize tiles via their bottom-right handle (`1x1` up to `3x4`), or add new tiles from the catalog.
3. **Quick Edit**: While in Arrange mode, click a tile's edit button to rename it, change its icon, resize it, duplicate it, or adjust widget-specific options.
4. **Themes & Backgrounds**: Switch between Light, Dark, and System mode, toggle Frosted Glass surfaces, or upload custom per-dashboard wallpapers (stored on the server in `DATA_DIR/uploads/`).
