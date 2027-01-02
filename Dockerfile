# The ready image: twelve games, settings as environment variables, a party's folder at /event.
#   docker run -p 8787:8787 -v party:/data ghcr.io/uburuntu/partysmith:0.1.4
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:24-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json LICENSE ASSETS.md ./
COPY bin ./bin
COPY engine ./engine
COPY games ./games
COPY voices ./voices
# Languages of the host's voice to put inside. Empty: a silent image that is 100 MB smaller.
ARG CLIPS="en ru"
RUN for l in $CLIPS; do node bin/partysmith.js clips $l; done && mkdir -p /data /event && chown node:node /data
ENV NODE_ENV=production PORT=8787 DATA_DIR=/data DIST_DIR=/tmp/dist EVENT=/event
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s CMD wget -qO- http://127.0.0.1:$PORT/healthz || exit 1
# The screens are built at every start, in about a second, so a changed party folder only needs a restart.
CMD ["node", "bin/partysmith.js", "start"]
