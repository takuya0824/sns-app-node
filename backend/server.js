// .env は最初に読み込む（db/index.js と lib/s3.js が import の時点で設定を使うため）
require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const usersRouter = require("./routes/users");
const authRouter = require("./routes/auth");
const postsRouter = require("./routes/posts");
const uploadRouter = require("./routes/upload");
const { requireAuth, checkOrigin } = require("./lib/session");

const app = express();
const port = 5000;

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

// サーバー起動
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
