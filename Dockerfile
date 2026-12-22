# ==========================================
# Stage 1: Build Stage
# ==========================================
FROM node:24.18.0-alpine AS builder

# Install build dependencies for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate

# Set working directory
WORKDIR /app

# Copy workspace config and lockfile
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./

# Copy the application manifest before installing dependencies
COPY packages/app/package.json ./packages/app/

# Install dependencies (including devDependencies for build)
# --no-frozen-lockfile: allows lockfile update when new deps are added (e.g. pdf-lib)
RUN pnpm install --no-frozen-lockfile

# Copy app source code
COPY packages/app ./packages/app

# Build the application
RUN pnpm --filter @dm-hero/app build

# Rebuild better-sqlite3 for production (ensures native bindings are correct)
# Use local headers to avoid downloading from the network at build time
RUN cd packages/app/node_modules/better-sqlite3 && npm_config_nodedir=/usr/local npm run build-release

# ==========================================
# Stage 2: Production Stage
# ==========================================
FROM node:24.18.0-alpine AS runner

# Install build dependencies for native modules (needed for runtime)
RUN apk add --no-cache python3 make g++

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate

# Set working directory
WORKDIR /app

# Copy built output to .output/ (keep Nuxt's directory structure)
COPY --from=builder /app/packages/app/.output .output

# Copy package files for production install
COPY --from=builder /app/packages/app/package.json .output/server/

# Install production dependencies directly into .output/server/node_modules
# Note: Using --no-frozen-lockfile because we only have the app's package.json, not the full monorepo lockfile
WORKDIR /app/.output/server
RUN pnpm install --prod --ignore-workspace

# Build better-sqlite3 native bindings (CRITICAL!)
# Use find to locate better-sqlite3 regardless of version; use local headers to avoid network download
RUN cd $(find node_modules/.pnpm -type d -name "better-sqlite3" -path "*/node_modules/better-sqlite3" | head -1) && \
    npm_config_nodedir=/usr/local npm run build-release

# Go back to app root
WORKDIR /app

# Copy entrypoint script
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["node", ".output/server/index.mjs"]
