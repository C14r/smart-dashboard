---
docId: pkg-household
lang: en
title: Household
summary: Waste collection schedules with CSV import, independent shopping lists, and a weekly meal planner with ingredient handoff and /household: commands.
icon: ph-house-line
category: packages
pkg: household
order: 15
---

## Setting Up Waste Collection

1. **Import CSV or ICS/iCal**: Open the tile settings for **Waste Collection** and upload or paste your schedule. Both CSV (`;` / `,`, `DD.MM.YYYY` / ISO) and **iCalendar (`.ics` / `.ical`)** including line unfolding, `EXDATE`, and recurring `RRULE` events are supported. Export anytime via **Export as CSV / ICS**.
2. **Custom Dates & Bin Colors**: Add individual pickup dates manually, pick matching bin colors (residual, organic, recycling, paper, hazardous), or start from editable sample pickups.
3. **Holiday Detection & Shifting**: Choose your German state (or nationwide). Pickups landing on public holidays are subtly flagged on both the tile and list and can be shifted to the **next workday (Mon–Sat)** in one click.
4. **Mark Placed Out & Reminders**: Check off due bins directly on the tile as _Out_ — persisted server-side (including demo schedules and backups). Use package settings to toggle the **day-before reminder** highlight.

## Using Shopping Lists

1. **Independent List per Tile**: Add as many **Shopping List** tiles as you need (e.g. _Supermarket_, _Drugstore_, _Hardware Store_). Each tile stores its own list persistently on the server.
2. **Quick Add with Quantities & Categories**: Type items directly (e.g. `2x Oat milk` or `500 g Flour`). Leading quantities and 8 categories (_Produce_, _Chilled_, _Bakery_, _Pantry_, _Beverages_, _Drugstore_, _Household_, _Other_) are auto-detected and can be adjusted anytime.
3. **Inline Editing & Completed Section**: Click any item label to edit name, quantity, or category inline. Checked items move into a collapsible **Completed (n)** section at the bottom with a one-click **Clear** button.
4. **View Mode & Bulk Import**: Toggle between category-grouped and flat views, set a default category, or bulk-import multi-line text in tile settings (e.g. `500 g;Flour;pantry`).

## Using the Meal Planner

1. **ISO Calendar Weeks (Mon–Sun)**: Step between weeks with `‹ WXX ›`. Click `WXX` to jump back to the current week; today is softly highlighted.
2. **Meals & Configurable Slots**: Click any empty slot or existing meal to edit **dish title**, **ingredients** (one per line), **note**, and a safe **recipe link** (`http://`/`https://`). Tile settings switch between _Dinner only_, _Lunch + Dinner_ (default), or _All 3 meals_.
3. **One-Click Ingredient Handoff**: Send ingredients from a single dish or the entire week to any **Shopping List** tile. Items already open on the target list are automatically skipped.

## Command Bar (`/household:*`)

- `/household:` — Browse all visible shopping lists with open item counts.
- `/household:add [@ListName] <item>` — Add an item (with automatic leading quantity and category detection) straight from the header search bar.
- `/household:meal` — Show planned meals for today and tomorrow and jump directly to the weekly planner.
- Standard prefix-free search indexes shopping items, planned meals, ingredients, dates, and the `household` prefix.

