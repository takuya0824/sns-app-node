// アプリの組み立て。起動は server.js、テストは test/helper.js から使う
// db/index.js と lib/s3.js・lib/session.js が import の時点で環境変数を使うので、読み込む前に設定しておく
const express = require("express");
const cookieParser = require("cookie-parser");
const usersRouter = require("./routes/users");
const authRouter = require("./routes/auth");
const postsRouter = require("./routes/posts");
const uploadRouter = require("./routes/upload");
const { requireAuth, checkOrigin } = require("./lib/session");

const app = express();

// ミドルウェア
// 画像は S3（ローカルは LocalStack、AWS は CloudFront 経由）から配信するので、ここでは静的配信しない
app.use(express.json());
app.use(cookieParser());
app.use(checkOrigin);

// ロードバランサーのヘルスチェック用（ログイン不要）
app.get("/health", (req, res) => res.status(200).json("ok"));

// /auth（登録・ログイン・ログアウト・me）以外はログイン必須
app.use("/auth", authRouter);
app.use("/users", requireAuth, usersRouter);
app.use("/posts", requireAuth, postsRouter);
app.use("/upload", requireAuth, uploadRouter);

// requireAuth などで起きた予期しないエラー
app.use((err, req, res, next) => {
  console.log(err);
  res.status(500).json("サーバーでエラーが起きました");
});

module.exports = app;
