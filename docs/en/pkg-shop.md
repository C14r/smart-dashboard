---
docId: pkg-shop
lang: en
title: Shopify
summary: Connect the Shopify Admin API via Secret Store or .env and monitor revenue, orders, inventory, bestsellers, and customer KPIs.
icon: ph-shopping-bag
category: packages
pkg: shop
order: 19
---

## Setup & Live Connection

The **Shopify** package connects directly to your store via the Shopify Admin REST API (`2025-01`):

1. **Store Domain & Token**: Open **Settings → Shopify**, enter your store domain (e.g. `my-store.myshopify.com`) and your Admin API access token (`shpat_...`). Tokens are saved strictly on the server in the Secret Store.
2. **Test Connection & Scopes**: Click **Test connection** to verify store reachability and inspect granted scopes (`read_orders`, `read_products`, `read_customers`).
3. **Optional `.env` Fallback**: Server operators can alternatively configure `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_TOKEN`, and `SHOPIFY_API_VERSION` via environment variables.

## Included Tiles

- **Shopify Store (`shop:shopify`)**: Today and 7-day revenue, average order value, 7-day trend bars, and payment breakdown.
- **Shopify Orders (`shop:orders`)**: Filterable list of open, unfulfilled, or recent orders. Clicking any order opens the **Order Detail Modal** with line items, payment/fulfillment state, order notes, and a direct Shopify Admin link. _(Scope: `read_orders`)_
- **Shopify Inventory (`shop:inventory`)**: Tracks out-of-stock and low-stock variants below your configurable threshold. _(Scope: `read_products`)_
- **Shopify Bestsellers (`shop:bestsellers`)**: Top-selling products ranked by revenue and units sold over 7 days or today. _(Scope: `read_orders`)_
- **Shopify Customers (`shop:customers`)**: Total customers, new customers (7d), repeat buyer share, fulfillment rate, and average order value. _(Scopes: `read_orders`, optional `read_customers`)_
