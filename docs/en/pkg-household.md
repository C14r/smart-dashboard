---
docId: pkg-household
lang: en
title: Household
summary: Waste collection schedules with CSV import and day-before reminders plus independent shopping lists with categories, quantities, and /household: commands.
icon: ph-house-line
category: packages
pkg: household
order: 15
---

## Setting Up Waste Collection

1. **Import CSV or Paste Text**: Open the tile settings for **Waste Collection** and upload your pickup schedule CSV (semicolon or comma separated, `DD.MM.YYYY` or ISO dates) or paste rows directly.
2. **Custom Dates & Bin Colors**: Add individual pickup dates manually, pick matching bin colors (residual, organic, recycling, paper, hazardous), or start from editable sample pickups.
3. **Mark Placed Out & Reminders**: Check off due bins directly on the tile as _Out_. Use package settings to toggle the **day-before reminder** highlight for pickups due today or tomorrow.

## Using Shopping Lists

1. **Independent List per Tile**: Add as many **Shopping List** tiles as you need (e.g. _Supermarket_, _Drugstore_, _Hardware Store_). Each tile stores its own list persistently on the server.
2. **Quick Add with Quantities & Categories**: Type items directly (e.g. `2x Oat milk` or `500 g Flour`). Leading quantities and 8 categories (_Produce_, _Chilled_, _Bakery_, _Pantry_, _Beverages_, _Drugstore_, _Household_, _Other_) are auto-detected and can be adjusted anytime.
3. **Inline Editing & Completed Section**: Click any item label to edit name, quantity, or category inline. Checked items move into a collapsible **Completed (n)** section at the bottom with a one-click **Clear** button.
4. **View Mode & Bulk Import**: Toggle between category-grouped and flat views, set a default category, or bulk-import multi-line text in tile settings (e.g. `500 g;Flour;pantry`).

## Command Bar (`/household:*`)

- `/household:` — Browse all visible shopping lists with open item counts.
- `/household:add [@ListName] <item>` — Add an item (with automatic leading quantity and category detection) straight from the header search bar.
- Standard prefix-free search indexes all shopping items with quantity, category, and the `household` prefix.

