---
docId: pkg-shop
lang: de
title: Shopify
summary: Shopify Admin API über den Secret Store oder .env verbinden und Umsatz, Bestellungen, Lagerbestand, Bestseller sowie Kundenkennzahlen überwachen.
icon: ph-shopping-bag
category: packages
pkg: shop
order: 19
---

## Einrichtung & Live-Anbindung

Das **Shopify**-Paket bindet deinen Store direkt über die Shopify Admin REST API (`2025-01`) an:

1. **Store & Token hinterlegen**: Trage unter **Einstellungen → Shopify** deine Store-Domain (z. B. `mein-shop.myshopify.com`) sowie den Shopify Admin API Token (`shpat_...`) ein. Der Token wird ausschließlich serverseitig im Secret Store gespeichert.
2. **Verbindung & Berechtigungen testen**: Mit **Verbindung testen** prüft das Dashboard automatisch den Store sowie die drei API-Scopes (`read_orders`, `read_products`, `read_customers`).
3. **Optionaler `.env`-Fallback**: Alternativ können `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_TOKEN` und `SHOPIFY_API_VERSION` weiterhin in der Server-`.env` gesetzt werden.

## Verfügbare Kacheln

- **Shopify Store (`shop:shopify`)**: Tages- und 7-Tage-Umsatz, Ø Bestellwert, 7-Tage-Balkendiagramm und Zahlungsstatus-Übersicht.
- **Shopify Bestellungen (`shop:orders`)**: Liste offener, unversendeter oder aktueller Bestellungen mit Umschalter. Ein Klick auf eine Bestellung öffnet das **Detail-Modal** mit Artikelpositionen, Versand-/Zahlungsstatus, Bestellnotiz und Direktlink in den Shopify-Admin. _(Scope: `read_orders`)_
- **Shopify Lagerbestand (`shop:inventory`)**: Zeigt ausverkaufte und kritisch niedrige Varianten unterhalb des konfigurierbaren Schwellenwerts. _(Scope: `read_products`)_
- **Shopify Bestseller (`shop:bestsellers`)**: Top-Produkte nach Umsatz und verkauften Einheiten über 7 Tage oder Heute. _(Scope: `read_orders`)_
- **Shopify Kunden (`shop:customers`)**: Gesamtkunden, Neukunden (7 Tage), Wiederkäufer-Anteil, Erfüllungsrate und Ø Bestellwert. _(Scopes: `read_orders`, optional `read_customers`)_
