---
docId: pkg-homelab
lang: de
title: Homelab & Netzwerk
summary: Portainer mit API-Key verbinden, Demo-Modus abschalten sowie Uptime- und IP-Monitore nutzen.
icon: ph-server
category: packages
pkg: homelab
order: 13
---

## Portainer verbinden (Live-Modus statt Demo)

1. Erzeuge in Portainer unter **My Account → Access Tokens** einen API-Key (alternativ kannst du auch *Benutzername & Passwort* als Anmeldemethode wählen).
2. Trage in den Paket-Einstellungen deine **Portainer-URL** inklusive Port ein (z. B. `https://192.168.178.50:9443` oder `http://...:9000`).
3. Falls Portainer lokal ein selbstsigniertes HTTPS-Zertifikat nutzt, aktiviere **Selbstsignierte TLS-Zertifikate erlauben**.
4. Speichere deinen API-Key und klicke auf **Verbindung testen & Umgebungen erkennen**. Wähle bei Bedarf die gewünschte Standard-Umgebung (`Endpoint-ID`) aus — sobald URL und Zugangsdaten erfolgreich geprüft sind, schaltet das Status-Banner auf *Live*.

## Uptime, IP-Monitor & Suchbefehle

- **Uptime & IP**: Prüft beliebige Dienst-URLs auf Erreichbarkeit/Latenz und zeigt öffentliche sowie lokale IP-Informationen (inklusive optionaler IP-Maskierung in den Paket-Einstellungen).
- **Docker-Befehle**: Über `/docker:start`, `/docker:stop` und `/docker:restart` steuerst du Container direkt aus der Suchleiste.
- **Proxmox**: Befindet sich aktuell als UI-Vorschau im Demo-Profil.
