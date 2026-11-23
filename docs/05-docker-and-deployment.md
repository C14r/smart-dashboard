---
title: Docker & Deployment
summary: Container deployment, persistent volumes, reverse proxies, and environment variables.
icon: ph-cube
order: 5
---

# Docker & Production Deployment

The repository includes a multi-stage `Dockerfile` and `docker-compose.yml` tailored for self-hosted production setups.

## Quick Start

```bash
docker compose up -d --build
```

The container exposes port `3000` (configurable via `HOST_PORT` in `.env`), mounts `./data:/app/data`, sets `APP_PROFILE=prod` and `NODE_ENV=production`, and verifies liveness via `/api/health`.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Internal Express server port |
| `HOST_PORT` | `3000` | Host port mapped by Docker Compose |
| `NODE_ENV` | `production` (Docker) | Serves compiled `dist/` assets in production or Vite middleware in development |
| `APP_PROFILE` | `prod` (prod) / `demo` (dev) | Default workspace preset when `dashboard-state.json` does not exist yet |
| `DATA_DIR` | `/app/data` (Docker) / `./data` | Storage folder for `dashboard-state.json` and uploaded wallpapers |
| `TZ` | `Europe/Berlin` | Container timezone for server logs and timestamps |
| `VITE_USE_BACKEND` | *(unset)* | Build-time flag (`true`, `false`, or unset for automatic integrated backend routing) |
| `VITE_API_BASE_URL` | *(empty)* | Optional API origin override if hosted separately from the frontend |

## Reverse Proxy Recommendations

When running behind **Caddy**, **Nginx**, or **Traefik**:

- Terminate **TLS/HTTPS** at the proxy so PWA installation works on desktop and mobile clients.
- Forward `X-Forwarded-For`, `X-Real-IP`, and `Host` headers. Express runs with `trust proxy` enabled so Weather GeoIP and the IP widget detect your client's public IP cleanly.
- On Linux hosts, uncomment `network_mode: host` in `docker-compose.yml` if you want the IP widget to inspect the host's local LAN interface directly.
