# Roadmap & TODO

## Styling
- [x] Corner-shape squircle vor all rounded corners

## Refactor
- [ ] Demo Daten nur im Demo Mode, sonst empty State oder nicht konfiguriert State
- [ ] DRY-Componenten für widgets (z.B. Filter)
- [ ] DRY-Componenten für settings

## Core & Display
- [ ] Core-Widgets: Bild, Gallery, Datei, Dateien
- [ ] Blättern-Modus (Carousel / Auto-Rotate zwischen Screens)
- [ ] Kiosk-Modus-Dokumentation (Raspberry Pi / Vollbild / Autostart)
- [ ] Multi-Device-Handoff zwischen aktiven Instanzen

## Live-Anbindungen (aktuell Mock / Hybrid)
- [x] FRITZ!Box (`fritzbox:status`, `devices`, `calls`, `smarthome`, `guestwifi`, `traffic`) – TR-064 & AHA-HTTP Smart-Home-Anbindung
- [x] Portainer – Container-Status & Start/Stop
- [x] Kalender-Termine (`calendar:events`, `agenda`, `month`, `countdown`) – CalDAV Auto-Discovery & ICS-Feeds
- [x] IMAP Mail (`mail:imap`) – Posteingang, Multi-Konto, sichere Vorschau & Gelesen-Status
- [ ] Optional: Persistenz für Müllabholung („Rausgestellt“) & Hue-Live-Ausbau

## Weitere Integrations-Ideen
- [x] News-Paket: Witz des Tages & Zitat des Tages (`news:joke`, `news:quote`)
- [x] Command-Bar-Aktionen: Docker-Container steuern/neustarten (via Portainer oder Socket-Proxy) & weitere Integrations-Commands
- [ ] Dev-Paket: GitHub, GitLab, Packagist, npm (Repos, Releases, CI-Status, Paket-Stats)
- [ ] Homelab: Pi-hole / AdGuard Home, Docker-Auto-Discovery (über Container-Tags/Labels), Drucker-Status (CUPS)
- [ ] Smart Home & Media: Home Assistant, Jellyfin / Plex, Sonarr / Radarr / qBittorrent, Spotify / Sonos / IKEA Hub
- [ ] Produktivität: Einkaufsliste, Budget-Planning (Firefly III / Actual), Client-Agent für Programmstarts
