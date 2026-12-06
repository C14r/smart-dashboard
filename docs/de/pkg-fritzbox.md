---
docId: pkg-fritzbox
lang: de
title: FRITZ!Box
summary: TR-064 aktivieren, FRITZ!Box-Benutzer anlegen und Heimnetz, Smart Home sowie Gast-WLAN verbinden.
icon: ph-router
category: packages
pkg: fritzbox
order: 12
---

## Vorbereitung auf der FRITZ!Box

1. Öffne die Oberfläche deiner FRITZ!Box (*fritz.box*).
2. Aktiviere unter **Heimnetz → Netzwerk → Netzwerkeinstellungen** den Punkt **Zugriff für Anwendungen zulassen (TR-064)**.
3. Lege unter **System → FRITZ!Box-Benutzer** einen eigenen Benutzer (z. B. *dashboard-ro*) mit den passenden Rechten für Einstellungen, Telefonie und Smart Home an.

## Einrichtung im Dashboard

1. Gib in den Paket-Einstellungen die **Adresse** (`fritz.box` oder LAN-IP), den **Benutzernamen** sowie optional deine **Gast-WLAN-SSID** ein.
2. Wähle bei Bedarf `HTTP` (Port `49000`) oder `HTTPS / TLS` (Port `49443`).
3. Speichere das Passwort über **Passwort setzen** und prüfe mit **Verbindung testen**, ob sowohl TR-064 (Geräte, Anrufe, Traffic) als auch AHA (Smart-Home-Schalter & Thermostate) erreichbar sind.
