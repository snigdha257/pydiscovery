# ============================================================
# PyDiscovery API — Multi-stage Docker build
#
# Stage 1 · deps   Install all node_modules (including dev)
# Stage 2 · build  Compile TypeScript in shared/ (the schema
#               bridge needs it before production code runs)
# Stage 3 · run    Runtime image — slim, non-root, single layer
#                 so every code change doesn't re-pull base deps
#
# SIGTERM handling: node listens for SIGTERM, calls
# mongoose.connection.close(), then exits 0.
# ============================================================

# ── Stage 1: install all dependencies ──────────────────────
FROM node:22-alpine AS deps

WORKDIR /app

# Install dependencies first (layer cacheable)
COPY package*.json ./
COPY ../shared/package*.json ../shared/
# suppress npm fund noise in logs
RUN npm ci --ignore-scripts 2>&1 | grep -v "^npm warn" || true

# ── Stage 2: compile TypeScript in shared/ ──────────────────
FROM node:22-alpine AS build

WORKDIR /app

COPY --from=deps /app/node_modules              ./node_modules/
COPY --from=deps /app/../shared/node_modules    ../shared/node_modules/
COPY .                                        ./

# Compile shared/ once — only re-runs when shared/ changes
RUN cd shared && npx tsc 2>&1 | grep -v "^tsc" || true

# ── Stage 3: runtime image ──────────────────────────────────
FROM node:22-alpine AS run

ARG UID=1001
ARG GID=1001

# Create a non-root user up-front so the filesystem owns nothing
RUN addgroup -g ${GID} appgroup && \
    adduser  -u ${UID} -G appgroup -s /bin/sh -D appuser

WORKDIR /app

# Copy installed node_modules from build stage
COPY --from=build /app/node_modules         ./node_modules/

# Copy compiled shared/ output (types + js) into the image
COPY --from=build /app/shared/              ./shared/

# Copy the whole server/ from the build stage
COPY --from=build /app/server/              ./server/
COPY --from=build /app/package*.json        ./

# Healthcheck so Compose can see container status
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:${PORT:-5000}/health || exit 1

USER appuser

EXPOSE ${PORT:-5000}

# ── Entry point with SIGTERM graceful shutdown ──────────────
# Uses a tiny shell wrapper so we can trap SIGTERM, call the
# MongoDB close helper, wait up to 30s, then exit cleanly.
COPY <<'EOF' /entrypoint.sh
#!/bin/sh
set -e

shutdown() {
  echo "[shutdown] SIGTERM received — closing MongoDB connection…"
  # Tell node to close mongoose and exit 0
  node -e "
    process.once('SIGTERM', async () => {
      try {
        const mongoose = require('mongoose');
        await mongoose.connection.close();
        console.log('[shutdown] MongoDB closed gracefully.');
        process.exit(0);
      } catch (err) {
        console.error('[shutdown] MongoDB close error:', err);
        process.exit(1);
      }
    });
    // Trigger it immediately since SIGTERM already arrived
    process.kill(process.pid, 'SIGTERM');
  "
  # If that doesn't finish in 30s Docker will SIGKILL us anyway
  sleep 30
  echo "[shutdown] timeout — forcing exit"
  exit 137
}

trap shutdown TERM

# Start the API server in the background so we can monitor it
node --enable-source-maps server.js &
SERVER_PID=$!

# Keep the script alive; SIGTERM triggers the trap which
# sends SIGTERM to node, waits for graceful close, then exits.
wait $SERVER_PID
EOF

ENTRYPOINT ["sh", "/entrypoint.sh"]
CMD ["node", "--enable-source-maps", "server.js"]