# AWS（ECS Fargate）用のイメージ。ビルドは README の「バックエンドのビルド & デプロイ」を参照
FROM node:22-slim

WORKDIR /app
ENV NODE_ENV=production

# 依存（drizzle-kit などの devDependencies は入れない）
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# RDS の TLS 接続で使う CA 証明書（db/index.js が PGSSLROOTCERT から読む）
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
# ADD で取ったファイルは root しか読めないので、アプリを動かす node ユーザーからも読めるようにする
RUN chmod 755 /app/certs && chmod 644 /app/certs/rds-global-bundle.pem
ENV PGSSLROOTCERT=/app/certs/rds-global-bundle.pem

COPY app.js server.js ./
COPY db ./db
COPY lib ./lib
COPY routes ./routes

USER node
EXPOSE 5000
# 起動のたびに、まだ当てていないマイグレーションを当ててからサーバーを起動する
CMD ["sh", "-c", "node db/migrate.js && node server.js"]
