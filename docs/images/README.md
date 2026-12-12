# README Visuals & Screenshot Checklist

The README currently embeds the generated hero banner (`hero-banner.jpg`) and includes commented placeholders for real screenshots of your live app.

To add live screenshots:

1. Start the app locally (`npm run dev`) or via Docker (`docker compose up -d --build`) using the `demo` or `showcase` workspace preset.
2. Capture screenshots at `1440×900` (or `1600×900`) and save them into this folder using these filenames:
   - `screenshot-dashboard.png` — Main dashboard grid showing bookmarks, weather, calendar, and live homelab widgets.
   - `screenshot-glass-mode.png` — A dashboard with frosted **Glass Mode** enabled over a custom wallpaper.
   - `screenshot-arrange-search.png` — Header command bar open (`/` or `!` / `?`) or Arrange mode / Settings view.
3. Uncomment the `<img>` / Markdown image lines in `../../README.md` under **Workspace Screenshots**.
