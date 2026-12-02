# TODO – Live-Integrationen & offene Umbauten

Diese Übersicht dokumentiert alle Widgets, die aktuell **ausschließlich Mock-Daten** verwenden und noch auf echte Backend-/API-Integrationen umgebaut werden müssen.

- [ ] Core Widget - Bild
- [ ] Core Widget - Gallery
- [ ] Core Widget - Datei
- [ ] Core Widget - Dateien

---

## 1. Umbau von Mock-Widgets auf Live-Daten

Aktuell besitzen die folgenden 6 Widget-Typen noch keine aktive Backend-Route (und setzen kein `preferBackend: true` in ihren API-Clients):

- [x] **Nachrichten & Wissen – Bibelvers des Tages (`daily-verse`)**
  - Live-Anbindung über `/api/bible/daily` (OurManna Tagesvers-Referenz + Bolls.life Übersetzungen mit Caching) und `preferBackend: true` in `src/packages/news/api.ts` umgesetzt.

- [ ] **FRITZ!Box – Router-Status & Gast-WLAN (`fritzbox:status`)**
  - Backend-Routen `/api/fritzbox/*` über TR-064 / FRITZ!Box-API (WAN-Status, DSL/Cable-Datenrate, verbundene Geräte, Gast-WLAN-Schalter) umsetzen.
  - Zugangsdaten/Host sicher über `process.env` (z. B. `FRITZBOX_HOST`, `FRITZBOX_USER`, `FRITZBOX_PASSWORD`) konfigurieren und in `.env.example` ergänzen.
  - In `src/packages/fritzbox/api.ts` `preferBackend: true` aktivieren.

- [ ] **Homelab – Proxmox Host-Monitor (`homelab:proxmox`)**
  - Backend-Route `/api/homelab/proxmox` in `server/routes/homelab.ts` an die Proxmox VE API anbinden (Node-CPU, RAM, Storage, VMs/LXCs).
  - Authentifizierung über `PVEAPIToken` via `process.env` sowie saubere TLS-/Self-Signed-Zertifikatsbehandlung konfigurierbar machen.
  - In `src/packages/homelab/api.ts` `preferBackend: true` für `fetchProxmoxTelemetry` setzen.

- [ ] **Homelab – Portainer Container (`homelab:portainer`)**
  - Backend-Routen `/api/homelab/portainer/*` in `server/routes/homelab.ts` implementieren (Container-Liste abrufen und Start/Stop-Aktionen ausführen).
  - Portainer-URL und `X-API-Key` über `process.env` bereitstellen und in `.env.example` dokumentieren.
  - In `src/packages/homelab/api.ts` `preferBackend: true` für `fetchPortainerContainers` und `togglePortainerContainer` setzen.

- [ ] **Kalender – Termine (`calendar:events`)**
  - Backend-Route `/api/calendar/events` in `server/routes/calendar.ts` umsetzen (echter CalDAV-Client bzw. ICS-Feed-Parser mit SSRF-Schutz).
  - Zugangsdaten für private Kalender sicher über `process.env` verwalten.
  - In `src/packages/calendar/api.ts` `preferBackend: true` für `fetchCalendarEvents` setzen.

- [ ] **E-Mail – IMAP Posteingang (`mail:imap`)**
  - Backend-Routen `/api/mail/*` mittels IMAP-Client (z. B. `imapflow`) für Posteingang-Abruf (ungelesene/aktuelle Mails) und Gelesen/Ungelesen-Toggle implementieren.
  - IMAP-Host, Port und Zugangsdaten über `process.env` definieren und in `.env.example` ergänzen.
  - In `src/packages/mail/api.ts` `preferBackend: true` aktivieren.

- [x] **Shop – Shopify Store (`shop:shopify`)**
  - Backend-Route `/api/shop/shopify` an die Shopify Admin REST API angebunden (Tages-/7-Tage-Umsatz, Bestellungen, offene unversendete Orders, Store-Zeitzone & Währung).
  - Shop-Domain (`SHOPIFY_STORE_DOMAIN`) und Admin-API-Access-Token (`SHOPIFY_ADMIN_TOKEN`) serverseitig über `process.env` konfiguriert und in `.env.example` dokumentiert.
  - In `src/packages/shop/api.ts` `preferBackend: true` aktiviert.

---

## 2. Standard-Checkliste pro Widget-Umbau

Bei jedem oben genannten Umbau sollten einheitlich folgende Punkte umgesetzt werden:

- [ ] Express-Route und Service-Logik in `server/routes/` bzw. `server/services/` anlegen.
- [ ] Eingabevalidierung und SSRF-Schutz bei vom Nutzer konfigurierbaren Hosts/URLs integrieren.
- [ ] Alle API-Keys, Tokens und Zugangsdaten ausschließlich serverseitig über `process.env` nutzen und in `.env.example` ohne echte Secrets dokumentieren.
- [ ] Im Frontend-Client (`src/packages/<paket>/api.ts`) `preferBackend: true` setzen und sinnvolle Fehler-/Konfigurationshinweise liefern, falls Env-Variablen fehlen.

---

## 3. Hinweis: Hybrid-Widgets (optionaler Ausbau)

Diese Widgets sind bereits an echte Backend-Routen angebunden, fallen aber im Demo-Kontext noch teilweise auf Mock-/In-Memory-Logik zurück:

- [ ] **Kalender – Müllabholung (`calendar:waste`)**: Persistenz für den „Rausgestellt“-Status (`demoPlacedState` im Server-Speicher) bei Bedarf in die Datenbank/State-Datei überführen.
- [ ] **Philips Hue (`hue:room`, `hue:light`, `hue:scene`)**: Live-Integration über `/api/hue/*` vorhanden; nutzt Demo-Simulator solange `apiUser === 'hue-demo-token'`.
