---
docId: pkg-household
lang: de
title: Haushalt
summary: Müllabholung mit CSV-Import und Vortags-Erinnerung sowie unabhängige Einkaufslisten mit Kategorien, Mengen und /household:-Befehlen.
icon: ph-house-line
category: packages
pkg: household
order: 15
---

## Müllabholung einrichten

1. **CSV importieren oder Text einfügen**: Öffne die Kachel-Einstellungen von **Müllabholung** und importiere deinen Abfuhrplan per CSV-Datei (Semikolon oder Komma, deutsches `TT.MM.JJJJ`- oder ISO-Datum) oder über das Textfeld.
2. **Eigene Termine & Tonnenfarben**: Ergänze einzelne Abholtermine manuell, wähle eine passende Tonnenfarbe (Restmüll, Biomüll, Wertstoff, Altpapier, Sondermüll) oder starte mit editierbaren Beispielterminen.
3. **Abhaken & Erinnerung**: Markiere fällige Tonnen direkt auf der Kachel als _Steht draußen_. In den Paket-Einstellungen steuerst du die **Vortags-Erinnerung** für heute und morgen anstehende Abfuhren.

## Einkaufsliste nutzen

1. **Unabhängige Listen pro Kachel**: Lege beliebig viele **Einkaufsliste**-Kacheln an (z. B. _Supermarkt_, _Drogerie_, _Baumarkt_). Jede Kachel speichert ihre eigene Liste dauerhaft auf dem Server.
2. **Schnell eingeben mit Menge & Kategorie**: Tippe Artikel direkt ein (z. B. `2x Hafermilch` oder `500 g Mehl`). Führende Mengenangaben und 8 Kategorien (_Obst & Gemüse_, _Kühlregal_, _Backwaren_, _Vorrat_, _Getränke_, _Drogerie_, _Haushalt_, _Sonstiges_) werden automatisch erkannt und lassen sich jederzeit anpassen.
3. **Bearbeiten & Erledigte aufräumen**: Klicke auf einen Artikeltext zum Inline-Bearbeiten. Abgehakte Einträge rutschen nach unten in den einklappbaren Bereich **Erledigt (n)** und lassen sich dort mit einem Klick über **Löschen** entfernen.
4. **Ansicht & Import in den Einstellungen**: Schalte zwischen gruppierter Kategorie-Ansicht und kompakter Liste um, wähle eine Standard-Kategorie oder importiere mehrere Artikel zeilenweise über das Textfeld (z. B. `500 g;Mehl;pantry`).

## Command Bar (`/household:*`)

- `/household:` — Zeigt alle sichtbaren Einkaufslisten mit Anzahl offener Artikel.
- `/household:add [@Listenname] <Artikel>` — Ergänzt einen Artikel (inkl. automatischer Mengen- und Kategorie-Erkennung) direkt über die Suchleiste.
- Über die normale Suche werden alle Artikel samt Menge, Kategorie und Präfix `household` gefunden.

