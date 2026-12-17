# Multi-stage:
#   dev  -> usado pelo docker-compose.yml (bind mount + Vite dev server)
#   prod -> usado pelo docker-compose.prod.yml (build estatico servido pelo nginx)

# ---------- dev ----------
# Dependencias sao instaladas no start porque o bind mount do
# docker-compose sobrepoe /app com o codigo do host.
FROM node:22-alpine AS dev
WORKDIR /app
EXPOSE 5173
CMD ["sh", "-c", "npm install && npm run dev -- --host 0.0.0.0 --port 5173"]

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# VITE_API_URL vai para o bundle publico: nunca coloque segredo aqui.
# Padrao "/api/": o nginx do container faz proxy para o backend (mesma origem).
ARG VITE_API_URL=/api/
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---------- prod ----------
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
