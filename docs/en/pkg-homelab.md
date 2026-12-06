---
docId: pkg-homelab
lang: en
title: Homelab & Network
summary: Connect Portainer with an API key, exit demo mode, and monitor service uptime and IPs.
icon: ph-server
category: packages
pkg: homelab
order: 13
---

## Connecting Portainer (Live Mode)

1. In Portainer, generate an API token under **My Account → Access Tokens** (or switch the auth toggle to *Username & Password*).
2. Enter your **Portainer URL** including port in package settings (for example `https://192.168.178.50:9443` or `http://...:9000`).
3. If your Portainer instance uses a self-signed HTTPS certificate, enable **Allow self-signed TLS certificates**.
4. Save your API key and click **Test connection & discover endpoints**. Pick your default Environment ID if you have multiple hosts—as soon as URL and credentials are configured, Portainer automatically switches from Demo to Live.

## Uptime, IP Monitor & Commands

- **Uptime & IP**: Monitors configured service URLs for availability/latency and displays WAN/LAN IP details (with optional public IP masking in package settings).
- **Docker Commands**: Start, stop, or restart containers straight from the search bar with `/docker:start`, `/docker:stop`, and `/docker:restart`.
- **Proxmox**: Currently included as a UI preview tile in the `demo` profile.
