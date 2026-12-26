---
title: "Widget-Katalog"
description: "Automatisch generierte Übersicht aller 72 Widgets aus 12 integrierten Paketen."
sidebar:
  order: 2
---

Smart Dashboard enthält aktuell **12 Pakete** und **72 Widgets**. Diese Seite wird automatisch aus den Paket-Manifesten unter `src/packages/*/index.ts` und den Sprachdateien erzeugt.

## Kern (`core`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Uhrzeit & Datum** | `clock` | Live-Uhrzeit mit optionalen Sekunden und Tagesdatum | `2x1` | `1x1, 2x1, 3x1, 2x2, 3x2` |
| **Stoppuhr** | `stopwatch` | Kompakte Stoppuhr mit Start, Pause und Zurücksetzen | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Countdown** | `countdown` | Schnelltimer mit wechselbaren Zeitvorgaben | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Aufgaben** | `todo` | Kompakte Aufgabenliste zum schnellen Abhaken direkt auf dem Dashboard | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Notizen** | `notes` | Kompaktes Textfeld für schnelle Notizen, Merksätze oder Einkaufszettel | `2x2` | `2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Lesezeichen** | `bookmark` | Schnellzugriff auf einen lokalen Dienst oder eine Website | `2x1` | `1x1, 2x1, 3x1, 2x2` |
| **Dashboard-Verknüpfung** | `dashboard` | Direkter Sprung auf ein anderes Dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Zurück** | `back` | Navigationskachel zurück zum Haupt-Dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Vorheriges Dashboard** | `prev-dashboard` | Springt zum vorherigen Dashboard in deiner Reihenfolge | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Nächstes Dashboard** | `next-dashboard` | Springt zum nächsten Dashboard in deiner Reihenfolge | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Dashboard-Umschalter** | `screen-switcher` | Kompakte Liste aller verfügbaren Dashboards zum direkten Umschalten | `2x2` | `2x1, 3x1, 1x2, 2x2, 3x2, 2x3, 3x3` |
| **Suche** | `search-trigger` | Fokussiert die Suchleiste per Klick – optional direkt mit !Schnellsprung, ?Zielsuche oder /Befehl | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **API-Abfrage** | `custom-api` | Beliebigen REST-Endpunkt per JSON-Path oder Template live anzeigen | `2x1` | `1x1, 2x1, 3x1, 1x2, 2x2, 3x2` |
| **Webhook-Schalter** | `webhook` | Schalt-Kachel zum Auslösen von HTTP-Webhooks per Klick | `2x1` | `1x1, 2x1, 3x1, 1x2, 2x2, 3x2` |
| **Dienst-Status** | `uptime` | Online-Status und Antwortzeiten überwachter Dienste | `2x1` | `2x2, 3x2, 2x3, 3x3` |
| **IP & Standort** | `ip` | Lokale IP-Adresse mit Ein-Klick-Kopierfunktion | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **System-Status** | `host-info` | CPU-Auslastung, RAM, Speicherplatz und Laufzeit des Dashboard-Hosts | `2x2` | `1x1, 2x1, 3x1, 2x2, 3x2` |
| **Einstellungen** | `settings` | Direktzugriff auf die Dashboard-Einstellungen | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Farbschema** | `theme` | Schneller Umschalter zwischen System, Hell und Dunkel | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Anpassen** | `arrange` | Aktiviert den Anpassen-Modus zum Verschieben und Skalieren von Kacheln | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Maximieren** | `fullscreen` | Wechselt zwischen Vollbild-Modus und normaler Fensteransicht | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Pakete** | `packages` | Direktzugriff auf die Paketverwaltung zum Aktivieren oder Deaktivieren von Paketen | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Dokumentation** | `docs` | Öffnet direkt die integrierte Dokumentation und Paket-Referenzen | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Sprache** | `language` | Wechselt per Klick direkt zwischen Deutsch und Englisch | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Glas-Modus** | `glass` | Schaltet den transluzenten Frosted-Blur-Effekt für dieses Dashboard um | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Kachel hinzufügen** | `add-tile` | Öffnet direkt die Kachel-Auswahl für das aktuelle Dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Neu laden** | `refresh` | Aktualisiert alle Live-Daten der sichtbaren Widgets auf Knopfdruck | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Diashow** | `slideshow` | Startet oder pausiert den automatischen Wechsel zwischen Dashboards | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Leere Kachel** | `empty` | Komplett leere, unsichtbare Kachel zum Überbrücken freier Grid-Felder | `1x1` | `1x1, 2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Eingesunkene Leerkachel** | `recessed` | Leere, optisch vertiefte Kachel als ruhige Ablage im Raster | `1x1` | `1x1, 2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Abschnitt** | `section` | Trennleiste über die volle Breite zum Strukturieren eines Dashboards | `2x1` | `2x1` |
| **Trennlinie** | `divider` | Schmale Trennlinie über die volle Breite – optional mit kleinem Text | `2x1` | `2x1` |

## Kalender (`calendar`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Kalender** | `calendar:events` | Tagestermine mit Blättern durch die Woche (CalDAV & ICS) | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Mehr-Tage-Agenda** | `calendar:agenda` | Chronologische Terminliste der kommenden Tage (CalDAV & ICS) | `2x3` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Monatsübersicht** | `calendar:month` | Kompakter Monatskalender mit Terminmarkierungen und Tagesdetails | `3x2` | `2x2, 3x2, 2x3, 3x3` |
| **Uhr & Monatskalender** | `calendar:clock-month` | Dunkle Uhr mit Tagesverlauf kombiniert mit Monatsübersicht und Terminen (4x2 / 5x2) | `4x2` | `4x2, 5x2` |
| **Ereignis-Countdown** | `calendar:countdown` | Live-Countdown bis zum nächsten Termin oder Meilenstein | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## Docker (`docker`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Docker Container** | `docker:containers` | Docker-Container mit Start/Stopp/Neustart, Filter und Logs | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Docker Stacks** | `docker:stacks` | Compose- und Swarm-Stacks mit Service-Status starten und stoppen | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Docker Host-Metriken** | `docker:host` | CPU, RAM, Container-Status, Images und Volumes des Docker-Hosts | `3x2` | `2x2, 3x2, 2x3, 3x3` |

## Finanzen (`finance`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Börsenkurs** | `finance:stocks` | Aktuelle Kurse für DAX, ETFs und Einzelaktien | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Wechselkurs** | `finance:fx` | Schnell-Umrechner für EUR, USD, CHF und GBP | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## FRITZ!Box (`fritzbox`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **FRITZ!Box Status** | `fritzbox:status` | DSL-Sync, Up-/Downstream, externe IP und Gast-WLAN-Schalter | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Geräte** | `fritzbox:devices` | Verbundene LAN-, WLAN- und Mesh-Clients inkl. Wake-on-LAN | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Anrufliste** | `fritzbox:calls` | Eingehende, ausgehende und verpasste Anrufe im Überblick | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Smart Home** | `fritzbox:smarthome` | FRITZ!DECT Steckdosen (Watt/kWh) und Heizkörperthermostate steuern | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Gast-WLAN** | `fritzbox:guestwifi` | Gast-WLAN direkt schalten und per QR-Code teilen | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Live-Traffic** | `fritzbox:traffic` | Aktuelle Auslastung, Verlaufsgrafik und Datenvolumen | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |

## Haushalt (`household`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Müllabholung** | `household:waste` | Anstehende Abfuhrtermine inkl. Rausgestellt-Haken | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Einkaufsliste** | `household:shopping` | Unabhängige Einkaufsliste pro Kachel mit Kategorien und Mengen | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Essensplan** | `household:meals` | Wochenplan für Mahlzeiten mit Zutaten-Übergabe an Einkaufslisten | `3x2` | `2x2, 3x2, 2x3, 3x3, 4x2, 5x2` |
| **Stundenplan** | `household:timetable` | Familien-Stundenplan für mehrere Kinder mit individuellen Pausen | `3x2` | `2x2, 3x2, 2x3, 3x3, 4x2, 5x2` |

## Philips Hue (`hue`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Hue Raumschalter** | `hue:room` | Beleuchtung für einen Raum direkt umschalten | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Hue Einzellampe** | `hue:light` | Einzelne Lampe oder Steckdose ein- und ausschalten | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Hue Lichtszene** | `hue:scene` | Szenenwechsel per Klick (Abend, Fokus, Kino) | `1x1` | `1x1, 2x1, 1x2, 2x2` |

## E-Mails (`mail`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **E-Mail Ordner** | `mail:imap` | Ungelesene E-Mails im Überblick mit Statuswechsel | `2x2` | `2x2, 3x2, 2x3, 3x3` |

## Nachrichten (`news`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **RSS-Nachrichtenfeed** | `news:rss` | Individueller RSS-Feed pro Dashboard konfigurierbar | `3x4` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Wikipedia Artikel** | `news:wiki` | Artikel des Tages oder frei gewähltes Wissensthema | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Wikipedia Bild des Tages** | `news:wiki-potd` | Tagesaktuelles Foto von Wikimedia Commons mit Bildbeschreibung | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Wikipedia Was geschah heute** | `news:wiki-onthisday` | Historische Jahrestage und Ereignisse mit Blättern | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **Wikipedia Meistgelesene Artikel** | `news:wiki-mostread` | Die aktuell gefragtesten Wikipedia-Einträge mit Aufrufzahlen | `2x2` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Wikipedia Aktuelle Ereignisse** | `news:wiki-news` | Kuratierte Wikipedia-Meldungen und Tagesgeschehen | `2x2` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Bibelvers des Tages** | `daily-verse` | Tagesvers mit direktem Weiterblättern | `3x1` | `2x1, 3x1, 2x2, 3x2` |
| **Witz des Tages** | `news:joke` | Täglicher Witz in Deutsch oder Englisch mit Safe-Mode und Kategorien | `3x1` | `2x1, 3x1, 2x2, 3x2` |
| **Zitat des Tages** | `news:quote` | Tägliches Zitat mit Autor in Deutsch oder Englisch | `3x1` | `2x1, 3x1, 2x2, 3x2` |

## Shopify (`shop`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Shopify Store** | `shop:shopify` | Tagesumsatz und offene Bestellungen im Shop | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Shopify Bestellungen** | `shop:orders` | Offene und unversendete Bestellungen mit Detail-Ansicht | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Lagerbestand** | `shop:inventory` | Low-Stock-Warnung und ausverkaufte Varianten im Blick | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Bestseller** | `shop:bestsellers` | Meistverkaufte Produkte nach Umsatz und Stückzahl | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Kunden** | `shop:customers` | Kundenanzahl, Neukunden, Wiederkäufer-Quote und Erfüllungsrate | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## Sport (`sports`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Lieblingsverein & Spielplan** | `sports:club` | Aktuelle Spielergebnisse, Live-Stand, Formkurve und nächstes Spiel | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |

## Wetter (`weather`)

| Widget | Typ-ID | Beschreibung | Standard | Größen |
| --- | --- | --- | --- | --- |
| **Wetter & Vorhersage** | `weather:forecast` | Aktuelle Temperatur, Wetterlage und 3-Tage-Vorschau | `2x2` | `2x2, 3x2, 2x3, 3x3` |
