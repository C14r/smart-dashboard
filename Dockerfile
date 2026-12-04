# syntax=docker/dockerfile:1

FROM node:22.18.0-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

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

FROM node:22.18.0-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi

FROM node:22.18.0-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

RUN apk add --no-cache su-exec \
    && mkdir -p /app/data/uploads \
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
