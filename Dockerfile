# syntax=docker/dockerfile:1

FROM --platform=$BUILDPLATFORM node:22.18.0-slim AS builder-deps
ARG BUILDARCH
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN --mount=type=cache,id=npm-${BUILDARCH:-default},target=/root/.npm,sharing=locked \
    npm ci --no-audit --no-fund --prefer-offline

FROM builder-deps AS builder

COPY index.html tsconfig.json vite.config.ts vite-plugin-dashboard-plugins.ts dashboard.plugins.ts ./
COPY public ./public
COPY docs ./docs
COPY src ./src
COPY server.ts ./
COPY server ./server

ARG VITE_USE_BACKEND=
ARG VITE_API_BASE_URL=
ENV VITE_USE_BACKEND=${VITE_USE_BACKEND}
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

FROM node:22.18.0-slim AS prod-deps
ARG TARGETARCH
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN --mount=type=cache,id=npm-${TARGETARCH:-default},target=/root/.npm,sharing=locked \
    npm ci --omit=dev --no-audit --no-fund --prefer-offline

FROM node:22.18.0-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

RUN mkdir -p /app/data/uploads \
    && chown -R node:node /app/data

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json dashboard.plugins.ts ./
COPY --chown=node:node server.ts ./
COPY --chown=node:node server ./server
COPY --from=builder --chown=node:node /app/dist ./dist
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && chmod +x /usr/local/bin/docker-entrypoint.sh

VOLUME ["/app/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "server.ts"]
