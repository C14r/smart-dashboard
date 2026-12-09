---
docId: pkg-docker
lang: en
title: Docker
summary: Connect Portainer with an API key, manage containers and Compose stacks, and monitor host metrics.
icon: ph-cube
category: packages
pkg: docker
order: 13
---

## Connecting Portainer (Live Mode)

1. In Portainer, generate an API token under **My Account → Access Tokens** (or switch the auth toggle to *Username & Password*).
2. Enter your **Portainer URL** including port in package settings (for example `https://192.168.178.50:9443` or `http://...:9000`).
3. If your Portainer instance uses a self-signed HTTPS certificate, enable **Allow Self-Signed TLS Certificate**.
4. Save your API key and click **Test Connection**. Pick your default Endpoint ID if you have multiple hosts—as soon as URL and credentials are configured, Portainer automatically switches from Demo to Live.

## Tiles & Search Commands

- **Containers, Compose Stacks & Host Metrics**: Start, stop, or restart containers, inspect live logs, control full stacks, and monitor CPU, memory, images, and volumes.
- **Search Bar Commands**: Control containers directly from the search bar with `/docker: <name>`, `/docker:start <name>`, `/docker:stop <name>`, and `/docker:restart <name>` (with optional confirmation prompts).
