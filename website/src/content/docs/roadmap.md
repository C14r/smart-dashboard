---
title: "Roadmap"
description: "Geplante Funktionen und nächste Ideen für Smart Dashboard."
sidebar:
  order: 91
---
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
- [ ] Optional: Hue-Live-Ausbau

## Weitere Integrations-Ideen

- [x] News-Paket: Witz des Tages & Zitat des Tages (`news:joke`, `news:quote`)
- [x] Command-Bar-Aktionen: Docker-Container steuern/neustarten (via Portainer oder Socket-Proxy) & weitere Integrations-Commands
- [ ] Dev-Paket: GitHub, GitLab, Packagist, npm (Repos, Releases, CI-Status, Paket-Stats)
- [ ] Homelab: Pi-hole / AdGuard Home, Docker-Auto-Discovery (über Container-Tags/Labels), Drucker-Status (CUPS)
- [ ] Smart Home & Media: Home Assistant, Jellyfin / Plex, Sonarr / Radarr / qBittorrent, Spotify / Sonos / IKEA Hub
- [ ] Produktivität: Budget-Planning (Firefly III / Actual), Client-Agent für Programmstarts

## Haushalt & Familie (`household`)

- [x] Einkaufsliste (`household:shopping`) – unabhängige Liste pro Widget mit Kategorien, optionaler Menge, einklappbarem Erledigt-Bereich & `/household:`-Befehl
- [x] Stundenplan (`household:timetable`) – Familien-Wochenplan für mehrere Kinder mit gemeinsamem Zeitraster, individuellen Pausen, Raum/Lehrkraft/Notiz, Live-Hervorhebung & `/household:school`
- [x] Müllabholung (`household:waste`) ausbauen – serverseitige Persistenz für „Rausgestellt“, ICS-/iCal-Import & -Export sowie deutsche Feiertags-Erkennung & -Verschiebung
- [ ] Putz- & Wartungsplan (`household:chores`) – wiederkehrende Aufgaben mit Intervall und Überfällig-Markierung
- [x] Essensplan (`household:meals`) – Wochenplan (Mo–So) mit ISO-KW-Navigation, Rezept-Links, `/household:meal` & Zutaten-Übergabe an Einkaufslisten
- [ ] Zählerstände & Verbrauch (`household:meters`) – Strom, Gas, Wasser inkl. Monatsverlauf
- [ ] Pakete & Sendungen (`household:parcels`) – aktive Lieferungen mit direkter Carrier-Tracking-Erkennung
- [ ] Vorrats- & Haltbarkeits-Tracker (`household:pantry`) – Bestand & Mindesthaltbarkeitsdaten
- [ ] Haushalts-Infos & Notfallkontakte (`household:contacts`) – Handwerker, Ärzte, Zählernummern & Öffnungszeiten

