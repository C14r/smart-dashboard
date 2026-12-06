---
docId: pkg-fritzbox
lang: en
title: FRITZ!Box
summary: Enable TR-064, create a FRITZ!Box user, and connect Mesh devices, Smart Home, and Guest Wi-Fi.
icon: ph-router
category: packages
pkg: fritzbox
order: 12
---

## Preparation on Your FRITZ!Box

1. Open your FRITZ!Box web interface (*fritz.box*).
2. Under **Home Network → Network → Network Settings**, enable **Allow access for applications (TR-064)**.
3. Under **System → FRITZ!Box Users**, create a dedicated user with permissions for settings, telephony, and smart home as needed.

## Setup in Smart Dashboard

1. Enter your FRITZ!Box **Host** (`fritz.box` or LAN IP), **Username**, and optional **Guest Wi-Fi SSID** in package settings.
2. Pick `HTTP` (port `49000`) or `HTTPS / TLS` (port `49443`).
3. Save the password via **Set password** and click **Test connection** to verify both TR-064 (devices, calls, WAN traffic) and AHA (smart switches & thermostats).
