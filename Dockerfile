FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev

COPY server/src ./server/src
COPY src ./src

USER node
CMD ["node", "server/src/index.mjs"]
