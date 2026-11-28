# Projekt-Ideen & Feature-Backlog

Strukturierte Ideensammlung für Erweiterungen, neue Widgets und Systemfeatures des Dashboards – inklusive technischer Notizen und priorisierter Roadmap.

---

## 🗺️ Empfohlene Roadmap

### Phase 1: Quick Wins & Kern-Verbesserungen (Hoher Nutzen, geringe Komplexität)
Fokus auf sofort sichtbare Verbesserungen an bestehenden Kacheln und Display-Tauglichkeit.
- [x] **Markdown im Notiz-Widget** (Formatierung, Checklisten, URLs)
- [x] **Status-Badges auf Lesezeichen-Kacheln** (HTTP/Ping-Erreichbarkeit als dezente Farbpunkte)
- [ ] **Kiosk-Modus-Dokumentation** (Doku für Raspberry Pi / Vollbild / Autostart)
- [ ] **Blättern-Modus (Carousel)** (Zeitgesteuertes automatisches Wechseln zwischen Screens)

### Phase 2: Plattform-Power & Generische Kacheln (Maximale Flexibilität)
Ermöglicht Nutzern, beliebige eigene Dienste ohne Code-Änderungen einzubinden.
- [x] **Generische "Custom API" / JSON-Kachel** (Werte per JSON-Path / Template anzeigen)
- [x] **Webhook- & Schalt-Kachel** (Trigger-Button für HTTP POST/GET, Taster-Funktion)
- [ ] **Host-System-Monitor** (CPU-Auslastung, RAM, Disk-Space, Temperatur des Host-Systems)

### Phase 3: Homelab- & Smart-Home-Ökosystem (Die beliebtesten Integrationen)
Direkte Anbindung an die Standard-Dienste im Heimnetzwerk.
- [ ] **Pi-hole / AdGuard Home** (Block-Quote, Anzahl Anfragen, temporär deaktivieren)
- [ ] **Docker-Auto-Discovery** (Automatische Kachelerstellung über Container-Labels)
- [ ] **Home Assistant** (Sensoren ablesen, Entitäten/Lichter direkt schalten)
- [ ] **Jellyfin / Plex** (Now Playing, aktive Streams)
- [ ] **Einkaufsliste-Widget** (Lokale Todo-Liste mit Schnell-Hinzufügen)

### Phase 4: Spezialisierte Integrationen & Fortgeschrittenes (Höhere Komplexität)
Media-Stack, Audio-Steuerung und verteilte Geräte.
- [ ] **Media & Downloads:** Sonarr / Radarr / qBittorrent (aktive Downloads, Kalender)
- [ ] **Audio & Lautsprecher:** Spotify Web-API, Sonos (UPnP), IKEA Dirigera / Trådfri
- [ ] **Drucker-Status:** CUPS / IPP / SNMP (Toner, Papier, Druckerwarteschlange)
- [ ] **Budget-Planning:** Anbindung an Firefly III / Actual Budget oder einfache Budget-Kachel
- [ ] **Client-Agent & Device-Handoff:** Hintergrunddienst für Anwendungsstarts und Screen-Übergabe

---

## 📋 Detaillierte Feature-Spezifikationen

### 1. Core & Plattform-Erweiterungen

#### 1.1 Status-Badge auf Lesezeichen-Kacheln (Quick Win)
- **Konzept:** Jedes Lesezeichen kann optional im Hintergrund auf Erreichbarkeit geprüft werden (HTTP HEAD/GET oder ICMP Ping über das Backend).
- **Darstellung:** Ein dezenter Statuspunkt (Grün = 200 OK, Gelb = Antwort > 1s / Redirect, Rot = Offline / Timeout).
- **Vorteil:** Ersetzt oft eigenständige Uptime-Kacheln und hält das Dashboard aufgeräumt.

#### 1.2 Markdown im Notiz-Widget (Quick Win)
- **Konzept:** Das bestehende Notiz-Widget unterstützt Markdown-Rendering (Überschriften, Listen, fette Schrift, klickbare Links, Checkboxen `- [ ]`).
- **Bedienung:** Umschalten zwischen Bearbeitungsmodus und formatiertem Ansichtsmodus oder Split-Preview.

#### 1.3 Generische "Custom API" / JSON-Kachel
- **Konzept:** Eine universelle Kachel für beliebige REST-Endpunkte.
- **Konfiguration:**
  - URL (z. B. `https://api.meinedomain.de/data`)
  - HTTP-Methode & optionale Header (z. B. `Authorization: Bearer ...`)
  - Abrufintervall (z. B. alle 60 Sekunden)
  - Extraktionsmuster: JSON-Path oder Template-Syntax (z. B. `{{sensors.temp}} °C` oder `{{stats.active_users}} Nutzer`)
  - Schwellenwert-Farben (z. B. rot ab 80%).

#### 1.4 Webhook- / Schalt-Kachel
- **Konzept:** Ein klickbarer Button zum Auslösen von Aktionen.
- **Konfiguration:** Ziel-URL, HTTP-Methode (POST/PUT/GET), optionaler JSON-Payload.
- **Anwendungsfälle:** Home Assistant Automation triggern, Proxmox VM starten, n8n-Workflow starten, Funksteckdose schalten.
- **Feedback:** Visuelle Bestätigung bei Klick (Spinner -> grünes Häkchen bei HTTP 200).

---

### 2. Display, Kiosk & Multi-Screen

#### 2.1 Blättern-Modus (Carousel / Auto-Rotate)
- **Konzept:** Ermöglicht das automatische Durchwechseln aller konfigurierten Screens.
- **Einstellungen:**
  - Aktivieren/Deaktivieren per Klick oder Tastenkürzel (`Space` oder `P`)
  - Verweildauer pro Screen einstellbar (z. B. 15s oder 30s)
  - Pausieren bei Mausbewegung oder Touch-Interaktion
- **Einsatzort:** Wall-Mounted Displays, Info-Screens im Flur oder in der Werkstatt.

#### 2.2 Anleitung für Kiosk-Modus (`docs/`)
- **Konzept:** Schritt-für-Schritt-Anleitung in der Dokumentation für:
  - Raspberry Pi OS mit Chromium im `--kiosk` Flag
  - Automatischer Start via `systemd` oder Desktop-Autostart
  - Deaktivieren des Bildschirmschoners / DPMS
  - Automatisches Ausblenden des Mauszeigers (`unclutter`)

#### 2.3 Multi-Device-Handoff
- **Konzept:** Erkennung aktiver Dashboard-Instanzen im selben Netzwerk; Wechseln des aktiven Screens oder Weiterleiten von Aktionen von einem Tablet auf den Wall-Pi oder PC.

---

### 3. Homelab & Infrastruktur

#### 3.1 Docker-Auto-Discovery via Container-Labels
- **Konzept:** Das Node.js-Backend liest (sofern `/var/run/docker.sock` gemountet ist) Docker-Container und deren Labels aus.
- **Labels:**
  - `dashboard.enable=true`
  - `dashboard.title=Portainer`
  - `dashboard.group=Verwaltung`
  - `dashboard.icon=portainer`
  - `dashboard.url=http://192.168.1.10:9000`
- **Ergebnis:** Neue Container tauchen vollautomatisch in einer dedizierten Gruppe oder als Lesezeichen auf.

#### 3.2 Host-System-Monitor
- **Konzept:** Hardware-Monitoring des Rechners, auf dem das Dashboard läuft.
- **Metriken:** CPU-Auslastung in %, RAM-Verbrauch (Used / Total), Festplattenbelegung der Root-Partition, CPU-Temperatur.
- **Umsetzung:** Über Node.js Bibliotheken (`systeminformation`) oder `/proc` und `/sys`.

#### 3.3 Pi-hole / AdGuard Home
- **Konzept:** Monitoring des DNS-Blockers im Heimnetz.
- **Metriken:** Blockierte Anfragen heute, Prozentsatz geblockter Traffic, Anzahl aktiver Clients.
- **Aktionen:** Button "Schutz temporär pausieren" (z. B. für 5 Minuten).

#### 3.4 CUPS (Drucker-Server)
- **Konzept:** Statusübersicht für Netzwerk- und lokale USB-Drucker.
- **Metriken:** Drucker-Status (Bereit, Druckt, Offline), Füllstände (Toner/Tinte) via IPP/SNMP, verbleibende Druckaufträge.

---

### 4. Smart Home & Multimedia

#### 4.1 Home Assistant
- **Konzept:** Direkte Verbindung zur Home Assistant REST-/WebSocket-API mittels Long-Lived Access Token.
- **Features:** Entitäten-Picker für Schalter, Lichter und Sensoren (Temperatur, Luftfeuchte, Energieverbrauch).

#### 4.2 Jellyfin / Plex
- **Konzept:** Übersicht über den Medienserver.
- **Anzeige:** Aktive Streams mit Cover-Art & Fortschrittsbalken ("Max schaut: Inception"), kürzlich hinzugefügte Filme/Serien.

#### 4.3 Sonos & IKEA Hub (Dirigera/Trådfri)
- **Konzept:**
  - **Sonos:** Lokale Steuerung (Play/Pause, Lautstärke, aktueller Track) via UPnP/Sonos-HTTP-API.
  - **IKEA Hub:** Schneller Zugriff auf Beleuchtung und Rollos.

#### 4.4 Spotify
- **Konzept:** "Now Playing"-Anzeige mit Album-Cover, Titel, Artist und Wiedergabesteuerung über die Spotify Web-API.

---

### 5. Media Automation & Downloads

#### 5.1 Sonarr / Radarr / qBittorrent
- **Konzept:** Dashboard-Kacheln für die *arr-Suite und Torrent-Clients.
- **Metriken:**
  - qBittorrent: Aktuelle Download- & Upload-Geschwindigkeit, Anzahl aktiver Torrents.
  - Sonarr / Radarr: Kalender der nächsten Episoden-/Film-Releases, Speicherplatz-Warnungen.

---

### 6. Produktivität & Tools

#### 6.1 Einkaufsliste
- **Konzept:** Eine schlanke, Touch-freundliche Einkaufsliste für den Kühlschrank/Flur-Monitor.
- **Features:** Schnelles Abhaken per Fingertipp, optionaler Sync mit Nextcloud Deck, Todoist oder lokaler SQLite/JSON-Speicherung.

#### 6.2 Budget-Planning
- **Konzept:** Entweder Anbindung an bestehende Self-Hosted Finanz-Tools (*Firefly III*, *Actual Budget*) zur Anzeige monatlicher Restbudgets oder ein einfaches monatliches Ausgaben-Tracking.

#### 6.3 Client-Agent für Programmstarts
- **Konzept:** Ein kleiner leichtgewichtiger Daemon auf Ziel-PCs (Windows/Linux/Mac), der Befehle oder Programme via Websocket/REST entgegennimmt und startet (z. B. "Steam im Big Picture starten", "PC herunterfahren").