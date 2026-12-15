# Multi-stage Dockerfile for Summer Academy (Next.js + Prisma + SQLite)
#
# The SQLite database lives in /app/data (mount a persistent volume there).
# On start the container applies the schema (prisma db push) and seeds missing data, then runs Next.js.
FROM node:20-alpine AS base
# Prisma's query engine needs OpenSSL on Alpine
RUN apk add --no-cache openssl libc6-compat

# Install dependencies (incl. dev deps: prisma CLI and tsx are needed at runtime for db push / seed)
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma/
RUN npm ci

# Generate Prisma Client and build the app
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# Runtime image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1
# Writable home for npx / Prisma CLI / tsx caches (the app user has no home directory)
ENV HOME=/tmp

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=builder /app/package.json /app/package-lock.json /app/next.config.ts /app/tsconfig.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# Checkouts from OneDrive/Windows can carry owner-only permissions; make everything readable to the app user
RUN chmod -R a+rX /app

# The schema points at prisma/dev.db: link it (and backups) into the persistent /app/data volume
RUN mkdir -p /app/data \
 && ln -sf /app/data/dev.db /app/prisma/dev.db \
 && ln -sfn /app/data/backups /app/prisma/backups \
 && chmod +x /app/docker-entrypoint.sh \
 && chown -R nextjs:nodejs /app/data /app/.next

USER nextjs

VOLUME ["/app/data"]
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
