---
docId: pkg-core
lang: de
title: Basis-Funktionen
summary: Uhr, Timer, Aufgaben, Notizfelder, Lesezeichen, Dienst-Checks, IP-Monitor, Webhooks und eigene API-Kacheln einrichten.
icon: ph-squares-four
category: packages
pkg: core
order: 10
---

## Einrichtung & Nutzung

Alle Basis-Kacheln stehen ohne externe Konten sofort nach dem Hinzufügen bereit:

1. **Uhr, Stoppuhr & Countdown**: Standardformat (`24h`/`12h`), Sekundenanzeige und Standard-Countdown-Dauer in den Paket-Einstellungen festlegen.
2. **Aufgaben & Notizfelder**: To-Dos synchronisieren sich automatisch mit dem Dashboard. Notizfelder unterstützen Markdown inklusive klickbarer Checklisten (`- [ ] Aufgabe`) sowie einen optionalen Klartext-Modus pro Kachel.
3. **Lesezeichen & Navigation**: Lesezeichen lassen sich direkt über die Header-Suche finden und zeigen optional einen Hintergrund-Erreichbarkeitsstatus. Mit **Vorheriges Dashboard** und **Nächstes Dashboard** blätterst du in deiner sortierten Dashboard-Reihenfolge (optional mit Umlauf, Ziel-Icon samt kleinem Pfeil, Ziel-Beschreibung und Zielnamen ab `2×1`).
4. **Dienst-Checks & IP-Monitor**: Überwacht konfigurierte Dienste auf Erreichbarkeit und Antwortzeit und zeigt LAN-/WAN-IPs inklusive optionaler WAN-Maskierung (auch für FRITZ!Box-Widgets).
5. **Custom API & Webhooks**: Für geschützte Header oder API-Tokens lassen sich `{{secret:NAME}}`-Platzhalter verwenden. Falls lokale LAN-Ziele abgefragt werden sollen, muss der Administrator lokale Netzwerkziele serverseitig freigegeben haben.
