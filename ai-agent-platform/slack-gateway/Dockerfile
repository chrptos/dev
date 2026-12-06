# 受付とワーカーで同じイメージを使い、起動するファイルだけを変える。
#   受付:     node dist/receiver/main.js（既定）
#   ワーカー: Cloud Run のコンテナの引数で dist/worker/main.js を指定する
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
ENTRYPOINT ["node"]
CMD ["dist/receiver/main.js"]
