---
title: "Widget Catalog"
description: "Auto-generated overview of all 72 widgets across 12 built-in packages."
sidebar:
  order: 2
---

Smart Dashboard currently ships with **12 packages** and **72 widgets**. This page is automatically generated from package manifests under `src/packages/*/index.ts` and locale files.

## Core (`core`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Clock & Date** | `clock` | Live time display with optional seconds and current date | `2x1` | `1x1, 2x1, 3x1, 2x2, 3x2` |
| **Stopwatch** | `stopwatch` | Compact stopwatch with start, pause, and reset | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Countdown** | `countdown` | Quick timer with switchable preset durations | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Tasks** | `todo` | Compact task list for checking off items directly on the dashboard | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Notes** | `notes` | Compact text pad for quick notes, reminders, or shopping lists | `2x2` | `2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Bookmark** | `bookmark` | Quick access to a local service or external website | `2x1` | `1x1, 2x1, 3x1, 2x2` |
| **Dashboard Shortcut** | `dashboard` | Jump directly to another dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Back** | `back` | Navigation tile back to the main dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Previous Dashboard** | `prev-dashboard` | Jumps to the previous dashboard in your order | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Next Dashboard** | `next-dashboard` | Jumps to the next dashboard in your order | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Dashboard Switcher** | `screen-switcher` | Compact list of all available dashboards for quick navigation | `2x2` | `2x1, 3x1, 1x2, 2x2, 3x2, 2x3, 3x3` |
| **Search** | `search-trigger` | Focuses the search bar on click – optionally prefilling a !jump, ?search, or /command | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **API Query** | `custom-api` | Display live values from any REST endpoint via JSON path or template | `2x1` | `1x1, 2x1, 3x1, 1x2, 2x2, 3x2` |
| **Webhook Switch** | `webhook` | Action button tile to trigger HTTP webhooks on click | `2x1` | `1x1, 2x1, 3x1, 1x2, 2x2, 3x2` |
| **Service Status** | `uptime` | Online status and response latency of monitored services | `2x1` | `2x2, 3x2, 2x3, 3x3` |
| **IP & Location** | `ip` | Local and WAN IP addresses with one-click copy | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **System Status** | `host-info` | CPU load, RAM, disk space, and uptime of the dashboard host | `2x2` | `1x1, 2x1, 3x1, 2x2, 3x2` |
| **Settings** | `settings` | Direct shortcut to dashboard settings | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Color Scheme** | `theme` | Quick switcher between system, light, and dark mode | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Arrange** | `arrange` | Triggers arrange mode for moving and resizing dashboard tiles | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Maximize** | `fullscreen` | Toggles between fullscreen mode and restored window view | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Packages** | `packages` | Direct shortcut to the package manager to enable or disable packages | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Documentation** | `docs` | Opens the built-in documentation and package references directly | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Language** | `language` | Switches directly between German and English on click | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Glass Mode** | `glass` | Toggles the translucent frosted-blur surface for this dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Add Tile** | `add-tile` | Opens the tile catalog directly for the active dashboard | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Refresh** | `refresh` | Reloads live data for all visible widgets at once | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Slideshow** | `slideshow` | Starts or pauses automatic cycling across dashboards | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Empty Spacer** | `empty` | Completely blank invisible tile for bridging open grid cells | `1x1` | `1x1, 2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Recessed Spacer** | `recessed` | Empty, subtly recessed tile as a calm grid resting space | `1x1` | `1x1, 2x1, 1x2, 2x2, 3x1, 3x2, 2x3, 3x3` |
| **Section** | `section` | Full-width divider bar for grouping tiles inside a dashboard | `2x1` | `2x1` |
| **Divider Line** | `divider` | Slim full-width divider line with optional small label | `2x1` | `2x1` |

## Calendar (`calendar`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Calendar** | `calendar:events` | Daily events with day-by-day navigation (CalDAV & ICS) | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Multi-Day Agenda** | `calendar:agenda` | Chronological feed of upcoming events across multiple days (CalDAV & ICS) | `2x3` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Month Overview** | `calendar:month` | Compact monthly grid with event markers and selected-day details | `3x2` | `2x2, 3x2, 2x3, 3x3` |
| **Clock & Month Overview** | `calendar:clock-month` | Dark clock with day progress combined with monthly grid and day events (4x2 / 5x2) | `4x2` | `4x2, 5x2` |
| **Event Countdown** | `calendar:countdown` | Live countdown to the next upcoming event or milestone | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## Docker (`docker`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Docker Containers** | `docker:containers` | Docker containers with start/stop/restart, filters, and logs | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Docker Stacks** | `docker:stacks` | Start and stop Compose and Swarm stacks with service status | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Docker Host Metrics** | `docker:host` | CPU, memory, container counts, images, and volumes of the Docker host | `3x2` | `2x2, 3x2, 2x3, 3x3` |

## Finance (`finance`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Market Quotes** | `finance:stocks` | Live prices for DAX, ETFs, and individual stocks | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Currency Exchange** | `finance:fx` | Quick converter for EUR, USD, CHF, and GBP | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## FRITZ!Box (`fritzbox`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **FRITZ!Box Status** | `fritzbox:status` | DSL sync, up/downstream speeds, external IP, and guest Wi-Fi switch | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Devices** | `fritzbox:devices` | Connected LAN, Wi-Fi, and Mesh clients including Wake-on-LAN | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Call List** | `fritzbox:calls` | Incoming, outgoing, and missed calls at a glance | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Smart Home** | `fritzbox:smarthome` | Control FRITZ!DECT smart plugs (W/kWh) and radiator thermostats | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Guest Wi-Fi** | `fritzbox:guestwifi` | Toggle guest Wi-Fi and share credentials via offline QR code | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **FRITZ!Box Live Traffic** | `fritzbox:traffic` | Current throughput utilization, history chart, and byte counters | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |

## Household (`household`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Waste Collection** | `household:waste` | Upcoming pickup dates with placed-out checklist | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopping List** | `household:shopping` | Independent shopping list per tile with categories and quantities | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Meal Planner** | `household:meals` | Weekly meal plan with ingredient handoff to shopping lists | `3x2` | `2x2, 3x2, 2x3, 3x3, 4x2, 5x2` |
| **Timetable** | `household:timetable` | Family school timetable for multiple kids with individual breaks | `3x2` | `2x2, 3x2, 2x3, 3x3, 4x2, 5x2` |

## Philips Hue (`hue`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Hue Room Switch** | `hue:room` | Toggle lighting for an entire room directly | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Hue Single Light** | `hue:light` | Switch an individual lamp or smart plug on and off | `1x1` | `1x1, 2x1, 1x2, 2x2` |
| **Hue Light Scene** | `hue:scene` | Cycle lighting scenes on click (Evening, Focus, Cinema) | `1x1` | `1x1, 2x1, 1x2, 2x2` |

## Emails (`mail`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Email Folder** | `mail:imap` | Unread emails at a glance with read/unread toggle | `2x2` | `2x2, 3x2, 2x3, 3x3` |

## News (`news`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **RSS News Feed** | `news:rss` | Custom RSS feed configurable per dashboard | `3x4` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Wikipedia Article** | `news:wiki` | Featured article of the day or a custom knowledge topic | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Wikipedia Picture of the Day** | `news:wiki-potd` | Daily featured photo from Wikimedia Commons with caption | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Wikipedia On This Day** | `news:wiki-onthisday` | Historical anniversaries and notable events with stepping | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |
| **Wikipedia Most Read Articles** | `news:wiki-mostread` | Today's trending Wikipedia articles with view counts | `2x2` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Wikipedia In the News** | `news:wiki-news` | Curated Wikipedia news summaries and world headlines | `2x2` | `2x2, 3x2, 2x3, 3x3, 2x4, 3x4` |
| **Verse of the Day** | `daily-verse` | Daily Bible verse with quick next navigation | `3x1` | `2x1, 3x1, 2x2, 3x2` |
| **Joke of the Day** | `news:joke` | Daily joke in German or English with Safe Mode and categories | `3x1` | `2x1, 3x1, 2x2, 3x2` |
| **Quote of the Day** | `news:quote` | Daily quote with author in German or English | `3x1` | `2x1, 3x1, 2x2, 3x2` |

## Shopify (`shop`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Shopify Store** | `shop:shopify` | Daily revenue and open orders overview | `2x1` | `2x1, 3x1, 2x2, 3x2` |
| **Shopify Orders** | `shop:orders` | Open and unfulfilled orders list with detail modal | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Inventory** | `shop:inventory` | Low-stock alerts and out-of-stock variants | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Bestsellers** | `shop:bestsellers` | Top-selling products by revenue and units sold | `2x2` | `2x2, 3x2, 2x3, 3x3` |
| **Shopify Customers** | `shop:customers` | Customer count, new buyers, repeat rate, and fulfillment | `2x1` | `2x1, 3x1, 2x2, 3x2` |

## Sports (`sports`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Favorite Club & Schedule** | `sports:club` | Recent match results, standings, form guide, and upcoming fixtures | `2x2` | `2x1, 3x1, 2x2, 3x2, 2x3, 3x3` |

## Weather (`weather`)

| Widget | Type ID | Description | Default | Sizes |
| --- | --- | --- | --- | --- |
| **Weather & Forecast** | `weather:forecast` | Current temperature, conditions, and 3-day forecast | `2x2` | `2x2, 3x2, 2x3, 3x3` |
