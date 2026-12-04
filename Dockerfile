# syntax=docker/dockerfile:1.7

# Next 16 + node:sqlite requieren Node >= 22.5. Node 20 no incluye node:sqlite.
FROM node:22-alpine AS deps
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV NPM_CONFIG_UPDATE_NOTIFIER=false

RUN apk add --no-cache libc6-compat python3 make g++

COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV DATA_DIR=/app/datos

RUN apk add --no-cache libc6-compat \
  && addgroup -S nodejs -g 1001 \
  && adduser -S nextjs -u 1001 -G nodejs

# El servidor standalone debe ser el único punto de entrada.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Diagnóstico temporal de arranque. No imprimir el valor del secreto.
RUN sed -i '1i console.log("[BOOT DEBUG] standalone", { cronSecret: Boolean(process.env.CRON_SECRET), length: process.env.CRON_SECRET?.length, nodeEnv: process.env.NODE_ENV });' server.js

RUN mkdir -p /app/datos && chown -R nextjs:nodejs /app/datos

USER nextjs

EXPOSE 3000

# No usar "npm start" aquí: Coolify/Railpack podría sustituirlo.
# server.js es el entrypoint generado por output: "standalone".
CMD ["node", "server.js"]
