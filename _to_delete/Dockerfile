# syntax=docker/dockerfile:1
#
# Chess Stats as one container: the Vite build plus a small Node server
# (docker/server.ts) that does what Netlify does for the site.
#
#   docker compose up --build        then open http://localhost:3000
#
# The VITE_* settings are baked into the JavaScript at build time, so the
# build reads .env through a BuildKit secret: it's there for `vite build`
# and never lands in an image layer. GEMINI_API_KEY and the Supabase
# settings for the keep-awake job are read at runtime instead (compose's
# env_file), so the image itself holds no keys.

ARG NODE_VERSION=22

# ---- build -----------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The site's public address, for index.html's preview tags, robots.txt and
# sitemap.xml (vite.config.ts reads it as URL, the way Netlify sets it).
ARG SITE_URL=http://localhost:3000
RUN --mount=type=secret,id=env,target=/app/.env,required=false \
    URL="$SITE_URL" npm run build

RUN npx esbuild docker/server.ts --bundle --platform=node --format=esm \
      --target=node${NODE_VERSION} --outfile=/app/server/server.mjs

# ---- run -------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080

COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server/server.mjs ./server.mjs

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["node", "server.mjs"]
