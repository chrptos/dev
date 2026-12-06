# 受付とワーカーで同じイメージを使い、環境変数 APP_ROLE で起動するものを選ぶ。
#   受付:     APP_ROLE=receiver（既定）
#   ワーカー: APP_ROLE=worker
# コンテナの引数ではなく環境変数で選ぶのは、Terraform が最初に作るプレースホルダーのイメージに
# 引数が渡って起動に失敗しないようにするため（infra/README.md）。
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
ENV APP_ROLE=receiver
CMD ["sh", "-c", "case \"$APP_ROLE\" in receiver|worker) exec node \"dist/$APP_ROLE/main.js\" ;; *) echo \"unknown APP_ROLE: $APP_ROLE\" >&2; exit 1 ;; esac"]
