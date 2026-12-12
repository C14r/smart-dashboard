---
docId: pkg-mail
lang: de
title: E-Mails
summary: Mehrere IMAP-Postfächer verbinden, pro Kachel zuweisen, filtern und E-Mails sicher in der Vorschau lesen.
icon: ph-envelope-simple
category: packages
pkg: mail
order: 20
---

## Überblick & Live-Einrichtung

Das **E-Mails**-Paket unterstützt beliebig viele IMAP-Konten (z. B. _Privat_ und _Arbeit_), die jeweils einer eigenen Dashboard-Kachel zugewiesen werden können:

1. **IMAP-Konto anlegen**: Unter **Einstellungen → Pakete → E-Mails** auf **Konto hinzufügen** klicken und bei Bedarf eine Provider-Vorlage wählen.
2. **Zugangsdaten & Verschlüsselung**: Host, Port (Standard `993` mit `TLS / SSL` oder `143` mit `STARTTLS`), Benutzername und Passwort bzw. App-Passwort eingeben. Passwörter werden ausschließlich serverseitig im geschützten Secret Store gespeichert.
3. **Verbindung testen & Ordner laden**: Mit **Verbindung testen** prüft das Backend Login und TLS-Zertifikat und lädt verfügbare IMAP-Ordner (`INBOX`, `Sent`, `Archive`, ...).

## Kachel-Einstellungen & Vorschau

- **Konto & Ordner pro Kachel**: Im Bearbeiten-Dialog einer `E-Mail Ordner`-Kachel lassen sich das gewünschte Konto, der Zielordner (inkl. Schnellauswahl der erkannten Ordner), die maximale Nachrichtenanzahl und der Standardfilter (**Alle** / **Ungelesen**) festlegen.
- **Filter im Widget**: Über den Trichter-Button in der Kachel-Kopfzeile kann jederzeit zwischen allen neuesten und nur ungelesenen E-Mails gewechselt werden.
- **Sichere Vorschau**: Ein Klick auf eine E-Mail öffnet den Vorschau-Dialog mit bereinigtem Inhalt (Skripte werden entfernt, externe Bilder nur auf Knopfdruck geladen), Anhang-Übersicht und einem Schalter zum Synchronisieren des `\Seen`-Status (**Als gelesen / ungelesen markieren**).
