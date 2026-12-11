# --- build: dependencias + build de Vite -------------------------------------------------
# La plataforma (linux/amd64) la fijan el compose (platform:) y el CI (platforms:).
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# version.json: el deploy confirma que el contenedor nuevo está arriba cuando
# builtAt (segundos desde epoch) es posterior al disparo del webhook.
# config.json lo sirve nginx según APP_ENV: el de public/ (local) no va a la imagen.
RUN pnpm build \
  && rm -f dist/config.json \
  && printf '{"builtAt":%s}\n' "$(date +%s)" > dist/version.json \
  && cat dist/version.json

# --- runtime: nginx sin root, puerto 8080 -------------------------------------------------
FROM nginxinc/nginx-unprivileged:stable-alpine

# APP_ENV no tiene valor por defecto: el compose lo exige y 05-validar-app-env.sh corta el
# arranque si falta o no es local/pruebas/prod.
# TRUSTED_PROXY_CIDR: el proxy de TI (un CIDR). El default no confía en ningún proxy.
ENV BACKEND_UPSTREAM=http://backend:3000 \
    TRUSTED_PROXY_CIDR=127.0.0.1/32 \
    NGINX_ENVSUBST_FILTER="^(APP_ENV|BACKEND_UPSTREAM|TRUSTED_PROXY_CIDR)$"

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --chmod=755 nginx/05-validar-app-env.sh /docker-entrypoint.d/05-validar-app-env.sh
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/version.json || exit 1
