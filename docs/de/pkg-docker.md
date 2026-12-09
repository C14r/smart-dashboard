---
docId: pkg-docker
lang: de
title: Docker
summary: Portainer mit API-Key verbinden, Container und Compose-Stacks steuern sowie Host-Metriken anzeigen.
icon: ph-cube
category: packages
pkg: docker
order: 13
---

## Portainer verbinden (Live-Modus statt Demo)

1. Erzeuge in Portainer unter **My Account → Access Tokens** einen API-Key (alternativ kannst du auch *Benutzername & Passwort* als Anmeldemethode wählen).
2. Trage in den Paket-Einstellungen deine **Portainer-URL** inklusive Port ein (z. B. `https://192.168.178.50:9443` oder `http://...:9000`).
3. Falls Portainer lokal ein selbstsigniertes HTTPS-Zertifikat nutzt, aktiviere **Selbstsigniertes TLS-Zertifikat erlauben**.
4. Speichere deinen API-Key und klicke auf **Verbindung testen**. Wähle bei Bedarf die gewünschte Standard-Umgebung (`Endpoint-ID`) aus — sobald URL und Zugangsdaten erfolgreich geprüft sind, schaltet das Status-Banner auf *Live*.

## Kacheln & Suchbefehle

- **Container, Compose-Stacks & Host-Metriken**: Starte, stoppe oder starte Container neu, prüfe Live-Logs, steuere ganze Stacks und behalte CPU, RAM, Images sowie Volumes im Blick.
- **Suchleisten-Befehle**: Über `/docker: <Name>`, `/docker:start <Name>`, `/docker:stop <Name>` und `/docker:restart <Name>` steuerst du Container direkt aus der Suchleiste (auf Wunsch mit Bestätigungsabfrage).
