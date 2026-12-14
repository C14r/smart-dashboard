---
docId: 03-settings-and-backup
lang: de
title: Einstellungen, Secrets & Datensicherung
summary: Überblick über Einstellungs-Tabs, sichere Zugangsdaten, JSON-Backups und App-Installation (PWA).
icon: ph-floppy-disk
category: guides
order: 3
---

# Einstellungen, Secrets & Datensicherung

Unter **Einstellungen** steuerst du das globale Erscheinungsbild, Sprache und Suchleiste, aktive Pakete sowie alle Zugangsdaten und Backups an einem zentralen Ort.

## Orientierung in den Einstellungen

- **Design**: Farbmodus (Hell/Dunkel/System), globale Akzentfarbe sowie Standard für den Glas-Effekt (pro Dashboard überschreibbar).
- **System**: Sprache (Deutsch/Englisch), Lesezeichen-Tabverhalten, Demo-Modus für Testdaten, App-Installation (PWA), Datensicherung & Wiederherstellung sowie Start-Vorlagen (_Minimal_, _Demo_, _Showcase_).
- **Pakete**: Pakete einzeln aktivieren oder ausblenden, um Katalog und Suchbefehle schlank zu halten.
- **Suchfeld**: Standardsuchmaschine, Zwischenablage-Erkennung sowie `!`-Schnellsprünge und `?`-Zielsuchen.
- **Dashboards & Paket-Tabs**: Individuelle Seiten-Layouts (inkl. Glas-Modus pro Dashboard) und direkte Konfiguration der jeweiligen Integrationen.

## Zugangsdaten, Secrets & Demo-Modus

- **Geschützte Speicherung (Write-Only)**: Passwörter, API-Tokens und private Kalender-URLs (z. B. für FRITZ!Box, Philips Hue, Portainer, Kalender, Mail, Shopify oder eigene APIs) werden getrennt von der normalen Dashboard-Konfiguration in `data/secrets.json` (Dateirechte `0600`) abgelegt und niemals im Klartext an den Browser zurückgegeben.
- **Secret-Platzhalter & Isolation**: In Kacheln und Paket-Konfigurationen erscheinen gespeicherte Geheimnisse lediglich als Platzhalter wie `{{secret:NAME}}`. Zugangsdaten der eingebauten Pakete (`hue.*`, `fritz.*`, `calendar.*`, `mail.*`, `portainer.*`, `shop.*`) sind strikt für ihre jeweilige Integration reserviert und werden in **API-Abfrage**- (`custom-api`) und **Webhook**-Kacheln serverseitig blockiert.
- **Host-Bindung & Antwort-Filter für Custom API / Webhook**: Eigene Secrets für API- oder Webhook-Kacheln müssen explizit an einen oder mehrere erlaubte Ziel-Hosts (z. B. `api.example.com` oder `*.home.arpa`) gebunden werden. Der Server blockiert Weiterleitungen an andere Hosts und filtert aufgelöste Secret-Werte (inkl. URL- und Base64-Kodierung) automatisch aus zurückgesendeten API-Antworten und Vorschauen heraus.
- **Live- vs. Demo-Modus**: Ist der globale _Demo-Modus_ unter **Einstellungen → System** ausgeschaltet, zeigen nicht eingerichtete Integrationen einen direkten Einrichtungs-Hinweis statt Beispieldaten. Aktiviere den Demo-Modus nur zum Ausprobieren mit Testdaten.

## Datensicherung, fehlende Secrets & Server-Umzug

Öffne **Einstellungen → System → Datensicherung & Wiederherstellung**:

1. **Export (`Backup herunterladen`)**: Sichert alle aktuellen Änderungen und lädt eine kompakte JSON-Datei herunter — inklusive deiner hochgeladenen Dashboard-Hintergrundbilder.
2. **Import (`Backup importieren`)**: Wähle eine gespeicherte Backup-Datei aus. Vor dem Überschreiben zeigt dir die App eine Vorschau mit der Anzahl an Dashboards, Kacheln, eingebetteten Bildern und dem Exportdatum.
3. **Warum Secrets im JSON-Backup fehlen**: Aus Sicherheitsgründen enthalten über die Weboberfläche heruntergeladene JSON-Backups **niemals** gespeicherte Passwörter, API-Tokens oder private URLs — so bleiben Secrets geschützt, falls eine Backup-Datei im Download-Ordner oder in Cloud-Backups liegt. In der Datei steht lediglich `requiredSecrets` als Liste der benötigten Schlüsselnamen.
   - **Wiederherstellung auf demselben Server**: Solange `data/secrets.json` auf dem Server vorhanden ist, funktionieren nach dem Backup-Import alle Integrationen sofort weiter.
   - **Umzug auf einen neuen Server (ohne Neueingabe)**: Kopiere zusätzlich zum JSON-Backup vom alten Server die Datei **`data/secrets.json`** (oder das gesamte Docker-Volume **`./data`**) sowie eine verwendete **`.env`**-Datei auf den neuen Server und achte auf restriktive Rechte (`chmod 600 data/secrets.json`). Alternativ listet dir der Import-Dialog unter _Benötigte Secrets nach der Wiederherstellung_ genau auf, welche Schlüssel in den Paket-Einstellungen neu hinterlegt werden müssen.

## Als eigenständige App installieren (PWA)

Smart Dashboard lässt sich wie eine native App ohne Browser-Adressleiste installieren:

1. **Desktop (Chrome / Edge) & Android**: Klicke in der Kopfzeile oder unter **Einstellungen → System → App-Installation (PWA)** auf **App installieren**. Im installierten App-Fenster blendet sich der Hinweis automatisch aus.
2. **iPhone & iPad (Safari)**: Öffne den Bereich **App-Installation (PWA)** für die Schritt-für-Schritt-Anleitung (_Teilen-Symbol → Zum Home-Bildschirm_).
3. **Offline-Hinweis**: Bricht die Netzwerkverbindung ab, informiert ein dezentes Banner über den Offline-Zustand und verhindert versehentliche Fehleingaben.

> **Wichtig:** Außerhalb von `localhost` setzen Browser für die App-Installation und den Zwischenablage-Zugriff eine verschlüsselte **HTTPS**-Verbindung voraus.
