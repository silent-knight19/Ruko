FROM node:24.22.1-bookworm-slim AS node-runtime
FROM python:3.12-slim-bookworm AS build
# Same Debian family; Python and Node only in the build stage.
COPY --from=node-runtime /usr/local/bin/node /usr/local/bin/node
COPY --from=node-runtime /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 && rm -rf /var/lib/apt/lists/* \
    && ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && node --version && python3.12 --version
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
COPY assets ./assets
COPY scripts ./scripts
COPY docs/third-party/onnxruntime-MIT.txt ./docs/third-party/onnxruntime-MIT.txt
ARG RUKO_WITH_KOKORO=1
RUN case "$RUKO_WITH_KOKORO" in \
    1) python3.12 scripts/setup-kokoro.py ;; \
    0) echo "Explicit text-only build" ;; \
    *) echo "RUKO_WITH_KOKORO must be 0 or 1" >&2; exit 1 ;; \
    esac
RUN npm run build

FROM nginx:1.30.8-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
