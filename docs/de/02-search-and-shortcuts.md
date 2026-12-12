---
docId: 02-search-and-shortcuts
lang: de
title: Suche, Kürzel & Befehle
summary: Schnellsprünge (!), Zielsuchen (?), App-Befehle (/), Live-Rechner, Zwischenablage und Verlauf.
icon: ph-magnifying-glass
category: guides
order: 2
---

# Suche, Kürzel & Befehle

Die Suchleiste im Kopf des Dashboards verbindet Navigation, eigene Kürzel, direkte App-Steuerung, Live-Werkzeuge und Websuche in einem tastaturfreundlichen Eingabefeld.

## Wichtige Tastenkürzel

| Tastenkürzel                                            | Aktion                                                                            |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `/` (außerhalb von Textfeldern) oder `Strg+K` / `Cmd+K` | Suchleiste leer fokussieren und Startvorschläge öffnen                            |
| `Pfeil hoch` / `Pfeil runter`                           | Durch die gruppierten Vorschläge navigieren                                       |
| `Tab`                                                   | Ausgewählten Befehl, Kürzel-Chip oder Zwischenablage-Text übernehmen              |
| `Enter`                                                 | Markierten Vorschlag direkt ausführen (öffnen, umschalten oder Ergebnis kopieren) |
| `Strg+Enter` / `Cmd+Enter`                              | Markierten Link in einem neuen Browser-Tab öffnen                                 |
| `Backspace` (am Zeilenanfang)                           | Aktiven `?`-Zielsuche-Chip entfernen                                              |
| `Escape`                                                | Vorschlagsliste schließen, Dialog beenden oder Anpassen-Modus verlassen           |

> **Hinweis zu `/`:** Einmaliges Drücken von `/` öffnet die Suchleiste zunächst leer. Tippe `/` direkt danach noch einmal, um den Befehlsmodus zu starten.

## Die drei Präfixe (`!`, `?`, `/`)

### `!` Schnellsprünge (Direktziele)

Springe ohne Umweg zu häufig genutzten Webseiten oder eigenen Dashboards:

- Beispiele: `!nas`, `!fritz`, `!net` (inklusive optionaler Aliase).
- Wenn automatische Treffer aktiviert sind, stehen auch deine Dashboards und Lesezeichen direkt als `!`-Kürzel bereit.
- Eigene Einträge pflegst du unter **Einstellungen → Suchfeld → Schnellsprünge**.

### `?` Zielsuchen (Externe Suche)

Starte mit `?` gefolgt vom Quellenkürzel und deinem Suchbegriff:

- `?yt lo-fi` oder `?youtube lo-fi` — YouTube durchsuchen
- `?gh react` oder `?github react` — GitHub durchsuchen
- `?w sternwarte` oder `?wiki sternwarte` — Wikipedia durchsuchen
- `?maps berlin` oder `?osm berlin` — OpenStreetMap durchsuchen
- Sobald Kürzel + Leerzeichen erkannt werden, verwandelt sich die Eingabe in einen klaren Chip. Ohne Suchbegriff öffnet `Enter` die Startseite der Quelle.
- Verwaltung unter **Einstellungen → Suchfeld → Zielsuchen**.

### `/` Befehle (App- & Paket-Aktionen)

Steuere das Dashboard und verbundene Integrationen direkt über Textbefehle:

- **Oberfläche & Einstellungen**: `/settings`, `/shortcuts`, `/history`, `/clear`, `/theme`, `/arrange`, `/fullscreen`, `/refresh`, `/packages`, `/docs`
- **Philips Hue**: `/hue:light`, `/hue:room`, `/hue:scene`, `/hue:all-off` (unterstützt `on`/`an`/`ein`, `off`/`aus`, `toggle`/`umschalten` sowie `Tab`-Vervollständigung für deine Lampen, Räume und Szenen)
- **Portainer / Docker**: `/docker:start`, `/docker:stop`, `/docker:restart` (sobald Portainer eingerichtet ist)

## Suchen ohne Präfix

Beim ganz normalen Tippen durchsucht die Leiste mehrere Bereiche gleichzeitig:

1. **Live-Rechner & Umrechner**: Berechnet Ausdrücke (`129 * 1,19`, `45 + 15%`), Einheiten (`10 km in mi`, `24 px in rem`, `22 °C in °F`), Farbwerte (`#ff6b00` → `rgb(...)` mit Farbvorschau) sowie Unix-Zeitstempel (`now`, `1735689600`). Mit `Enter` oder Klick kopierst du das Ergebnis in die Zwischenablage.
2. **Dashboards & Kachel-Inhalte**: Findet passende Dashboards, Lesezeichen, Notizen, offene Aufgaben und kommende Kalendereinträge mit Herkunftsangabe.
3. **Direkte URLs & Websuche**: Erkennt Domains wie `example.com` oder lokale Adressen (`192.168.178.1`) und bietet am Ende immer deine eingestellte Standard-Suchmaschine an.

## Zwischenablage & Suchverlauf

- **Zwischenablage-Vorschlag**: Wenn unter **Einstellungen → Suchfeld → Allgemein** die Option _Zwischenablage beim Fokus prüfen_ aktiv ist, erkennt die leere Suchleiste kopierte Links (`Kopierte URL öffnen`) oder kurze Suchbegriffe (`Enter` sucht sofort, `Tab` übernimmt den Text zum Ergänzen).
- **Suchverlauf (Frecency)**: Häufig und zuletzt genutzte Treffer erscheinen automatisch oben bei leerem Suchfeld. Einzelne Einträge kannst du über `×` entfernen oder komplett über `/history` bzw. `/clear` verwalten.
