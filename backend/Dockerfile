# Multi-stage:
#   dev  -> usado pelo docker-compose.yml (bind mount + hot reload)
#   prod -> usado pelo docker-compose.prod.yml (imagem imutavel, sem devDeps)

# ---------- dev ----------
# Dependencias sao instaladas no start porque o bind mount do
# docker-compose sobrepoe /app com o codigo do host.
FROM node:22-alpine AS dev
WORKDIR /app
EXPOSE 3000
CMD ["sh", "-c", "npm install && npm run start:dev"]

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# ---------- prod ----------
FROM node:22-alpine AS prod
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "dist/main"]
