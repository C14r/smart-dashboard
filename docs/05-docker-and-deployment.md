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

At startup, the container entrypoint automatically ensures `DATA_DIR` (`/app/data` and `/app/data/uploads`) is owned by the unprivileged `node` user (`1000:1000`) before dropping privileges, preventing `EACCES: permission denied` errors on Linux/Raspberry Pi host bind mounts. If you mount an existing host directory under a custom UID/GID, ensure it is writable (`chown -R 1000:1000 ./data`).

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Internal Express server port |
| `HOST_PORT` | `3000` | Host port mapped by Docker Compose |
| `NODE_ENV` | `production` (Docker) | Serves compiled `dist/` assets in production or Vite middleware in development |
| `APP_PROFILE` | `prod` (prod) / `demo` (dev) | Default workspace preset when `dashboard-state.json` does not exist yet |
| `DATA_DIR` | `/app/data` (Docker) / `./data` | Storage folder for `dashboard-state.json`, `secrets.json`, `session-secret`, and uploaded wallpapers |
| `TZ` | `Europe/Berlin` | Container timezone for server logs and timestamps |
| `DASHBOARD_ACCESS_PASSWORD` | *(unset)* | Enables login protection for `/api/*` when set (overrides `DASHBOARD_AUTH`) |
| `DASHBOARD_AUTH` | *(unset)* | `"password"` enforces a password at startup; `"off"` disables auth cleanly without a warning when no password is set |
| `DASHBOARD_SESSION_SECRET` | *(auto-generated)* | Secret used to sign `dashboard_session` cookies; generated into `DATA_DIR/session-secret` (`0o600`) when auth is enabled |
| `TRUST_PROXY` | `loopback, linklocal, uniquelocal` | Express `trust proxy` configuration so proxy headers are only trusted from local/private proxies |
| `CUSTOM_API_RATE_LIMIT_MAX` | `60` | Max requests per IP per window for `POST /api/core/custom-api` |
| `WEBHOOK_RATE_LIMIT_MAX` | `30` | Max requests per IP per window for `POST /api/core/webhook/trigger` |
| `API_RATE_LIMIT_WINDOW_MS` | `60000` | Window size (ms) for Custom API and Webhook rate limiters |
| `ALLOW_PRIVATE_API_TARGETS` | `false` | Set to `true` when self-hosting on a private LAN (e.g., Raspberry Pi) so Bookmark status checks, Custom API tiles, and Webhooks can reach local hosts (`192.168.x.x`, `localhost`, `.local`, `.home.arpa`) |
| `HUE_BRIDGE_IP` | *(unset)* | Optional Philips Hue Bridge LAN IP/host override (used unless a custom non-default Bridge IP is set in the UI) |
| `HUE_API_USER` | *(unset)* | Optional existing Philips Hue API user/token override so you do not need to press the Bridge link button |
| `HUE_DEVICE_TYPE` | `smart_dashboard#local` | Optional device identifier sent during Hue Bridge pairing (`DEVICE_TYPE` is also accepted as an alias, max 40 chars) |
| `VITE_USE_BACKEND` | *(unset)* | Build-time flag (`true`, `false`, or unset for automatic integrated backend routing) |
| `VITE_API_BASE_URL` | *(empty)* | Optional API origin override if hosted separately from the frontend |

## Authentication & Secrets

Smart Dashboard supports optional password authentication without forcing it on private LAN setups or reverse-proxy SSO environments:

1. **Password enabled (`DASHBOARD_ACCESS_PASSWORD` set)**: All `/api/*` routes except `GET /api/health`, `GET /api/auth/status`, and `POST /api/auth/login` require an `HttpOnly` `dashboard_session` cookie (valid 30 days, brute-force protected after 5 failed attempts per IP).
2. **Intentionally disabled (`DASHBOARD_AUTH=off`, no password)**: Disables the login screen and suppresses the production security warning—useful behind Authentik/Authelia/Caddy forward-auth or on an isolated LAN.
3. **Unconfigured in production (neither password nor `DASHBOARD_AUTH`)**: Logs a prominent startup warning pointing to `DASHBOARD_ACCESS_PASSWORD` and `DASHBOARD_AUTH=off`.
4. **`DASHBOARD_AUTH=password` without `DASHBOARD_ACCESS_PASSWORD`**: Aborts startup so misconfigured deployments never start unprotected.

Secrets (`hue.apiUser` and `{{secret:NAME}}` placeholders used in Custom API / Webhook widgets) are stored server-side in `DATA_DIR/secrets.json` (`0o600`) and are never returned via `/api/state` or JSON backups. When restoring a backup on a new host, the restore confirmation lists any required secret keys to re-enter. For Philips Hue, you can also reuse an existing API token without pressing the Bridge link button either via *Settings → Philips Hue → Set token* or by setting `HUE_BRIDGE_IP`, `HUE_API_USER`, and optionally `HUE_DEVICE_TYPE` (or `DEVICE_TYPE`) in `.env`.

## Local Network Targets (Raspberry Pi / Homelab)

Because Bookmark status checks, Custom API tiles, and Webhook actions are executed via the backend server, requests to private IP ranges (`127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) and local hostnames (`localhost`, `.local`, `.home.arpa`, `.internal`) are **blocked by default** (`Lokal`). This prevents public or cloud deployments from being abused to probe internal infrastructure.

When running on your own Raspberry Pi or home server inside a trusted LAN, enable local targets in `.env` (or your container/service environment) and restart the server:

```env
ALLOW_PRIVATE_API_TARGETS="true"
```

- Link-local and cloud metadata addresses (such as `169.254.169.254`) remain blocked even when `ALLOW_PRIVATE_API_TARGETS="true"` is set, and outbound DNS resolutions are validated at TCP connect time to mitigate DNS-rebinding attacks.
- If you reference mDNS hostnames such as `nas.local` inside Docker on Linux, you may also need `network_mode: host` (or a reachable LAN DNS resolver) so the container can resolve `.local` names.

## Reverse Proxy Recommendations

When running behind **Caddy**, **Nginx**, or **Traefik**:

- Terminate **TLS/HTTPS** at the proxy so PWA installation works on desktop and mobile clients and the `dashboard_session` cookie automatically receives the `Secure` attribute.
- Forward `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Real-IP`, `Origin`, and `Host` headers. Express uses `TRUST_PROXY=loopback, linklocal, uniquelocal` by default; adjust `TRUST_PROXY` if your proxy runs on another hop or subnet.
- On Linux hosts, uncomment `network_mode: host` in `docker-compose.yml` if you want the IP widget to inspect the host's local LAN interface directly.

