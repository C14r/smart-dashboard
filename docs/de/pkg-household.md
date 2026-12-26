---
docId: pkg-household
lang: de
title: Haushalt
summary: Müllabholung mit CSV-Import und Vortags-Erinnerung, unabhängige Einkaufslisten sowie Wochen-Essensplan mit Zutaten-Übergabe und /household:-Befehlen.
icon: ph-house-line
category: packages
pkg: household
order: 15
---

## Müllabholung einrichten

1. **CSV oder ICS/iCal importieren**: Öffne die Kachel-Einstellungen von **Müllabholung** und importiere deinen Abfuhrplan per Datei-Upload oder Textfeld. Unterstützt werden CSV (`;` / `,`, `TT.MM.JJJJ` / ISO) sowie **iCalendar (`.ics` / `.ical`)** inklusive Zeilen-Unfolding, `EXDATE` und wiederkehrender Serientermine (`RRULE`). Über **Als CSV / ICS exportieren** kannst du deinen Plan jederzeit sichern.
2. **Eigene Termine & Tonnenfarben**: Ergänze einzelne Abholtermine manuell, wähle eine passende Tonnenfarbe (Restmüll, Biomüll, Wertstoff, Altpapier, Sondermüll) oder starte mit editierbaren Beispielterminen.
3. **Feiertags-Erkennung & -Verschiebung**: Wähle dein Bundesland (oder bundesweit). Termine an deutschen Feiertagen werden auf der Kachel und in der Liste markiert und lassen sich mit einem Klick **auf den nächsten Werktag (Mo–Sa)** verschieben.
4. **Abhaken & Erinnerung**: Markiere fällige Tonnen direkt auf der Kachel als _Steht draußen_ — der Status wird serverseitig gespeichert (auch im Demo-Modus und in Backups). In den Paket-Einstellungen steuerst du die **Vortags-Erinnerung**.

## Einkaufsliste nutzen

1. **Unabhängige Listen pro Kachel**: Lege beliebig viele **Einkaufsliste**-Kacheln an (z. B. _Supermarkt_, _Drogerie_, _Baumarkt_). Jede Kachel speichert ihre eigene Liste dauerhaft auf dem Server.
2. **Schnell eingeben mit Menge & Kategorie**: Tippe Artikel direkt ein (z. B. `2x Hafermilch` oder `500 g Mehl`). Führende Mengenangaben und 8 Kategorien (_Obst & Gemüse_, _Kühlregal_, _Backwaren_, _Vorrat_, _Getränke_, _Drogerie_, _Haushalt_, _Sonstiges_) werden automatisch erkannt und lassen sich jederzeit anpassen.
3. **Bearbeiten & Erledigte aufräumen**: Klicke auf einen Artikeltext zum Inline-Bearbeiten. Abgehakte Einträge rutschen nach unten in den einklappbaren Bereich **Erledigt (n)** und lassen sich dort mit einem Klick über **Löschen** entfernen.
4. **Ansicht & Import in den Einstellungen**: Schalte zwischen gruppierter Kategorie-Ansicht und kompakter Liste um, wähle eine Standard-Kategorie oder importiere mehrere Artikel zeilenweise über das Textfeld (z. B. `500 g;Mehl;pantry`).

## Essensplan nutzen

1. **Wochenplan (Mo–So) mit ISO-Kalenderwochen**: Blättere über `‹ KW XX ›` zwischen den Wochen. Ein Klick auf `KW XX` springt direkt zur aktuellen Woche zurück; der heutige Tag ist dezent hervorgehoben.
2. **Mahlzeiten & Slots konfigurieren**: Klicke auf einen freien Slot oder ein bestehendes Gericht, um **Titel**, **Zutaten** (eine pro Zeile), **Notiz** und einen sicheren **Rezept-Link** (`http://`/`https://`) zu pflegen. In den Kachel-Einstellungen wählst du zwischen _Nur Abendessen_, _Mittag + Abend_ (Standard) oder _Alle 3 Mahlzeiten_.
3. **Zutaten an Einkaufsliste übergeben**: Über **Auf Einkaufsliste** im Editor oder das Einkaufswagen-Symbol in der Kopfzeile überträgst du die Zutaten eines Gerichts oder der gesamten Woche in eine gewählte **Einkaufsliste**-Kachel. Bereits offene Artikel werden automatisch übersprungen.

## Command Bar (`/household:*`)

- `/household:` — Zeigt alle sichtbaren Einkaufslisten mit Anzahl offener Artikel.
- `/household:add [@Listenname] <Artikel>` — Ergänzt einen Artikel (inkl. automatischer Mengen- und Kategorie-Erkennung) direkt über die Suchleiste.
- `/household:meal` — Zeigt geplante Mahlzeiten für heute und morgen und springt direkt zum Wochenplan.
- Über die normale Suche werden Artikel, Gerichte, Zutaten, Datum und Präfix `household` gefunden.

