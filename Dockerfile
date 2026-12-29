
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY *.js *.css *.mjs index.html ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app

COPY --from=build /app/dist ./dist
COPY package.json character.js data.js languages.js container.mjs server.mjs api.mjs pilot.mjs match.mjs world-server.mjs special-boards.js ./
COPY world ./world

RUN mkdir -p /accounts && chown node:node /accounts

ENV HOST=0.0.0.0 \
    PORT=4173 \
    GAME_DATA=/accounts \
    SECURE_COOKIE=1

EXPOSE 4173

CMD ["node", "container.mjs"]
