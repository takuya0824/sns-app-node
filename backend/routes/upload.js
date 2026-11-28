const router = require("express").Router();
const { randomUUID } = require("crypto");
const { createPresignedPost } = require("@aws-sdk/s3-presigned-post");
const { s3, bucket } = require("../lib/s3");

// 受け付ける画像の種類と、保存するときの拡張子
const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
};
// 用途ごとの保存先。ユーザーの画像はユーザー ID ごとにまとめる
// （投稿はアップロードの時点で投稿 ID がまだないので、投稿者の ID でまとめる）
const KEY_PREFIX = {
  post: (userId) => `posts/${userId}`,
  profile: (userId) => `users/${userId}/profile`,
  cover: (userId) => `users/${userId}/cover`,
};
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const EXPIRES_SECONDS = 60;

// S3 へ直接アップロードするための署名付き POST を発行する（キーはログイン中のユーザーのフォルダ）
// ブラウザは返された url に fields とファイルを送り、成功したら key を投稿やユーザーに保存する
router.post("/presign", async (req, res) => {
  const { contentType, kind } = req.body;
  const userId = req.user.id;
  const ext = ALLOWED_TYPES[contentType];
  const prefix = KEY_PREFIX[kind];
  if (!ext) return res.status(400).json("JPEG か PNG の画像を選んでください");
  if (!prefix) return res.status(400).json("kind が不正です");

  try {
    // ファイル名はサーバーで決める（既存の画像を上書きさせない）
    const key = `${prefix(userId)}/${randomUUID()}.${ext}`;
    const { url, fields } = await createPresignedPost(s3, {
      Bucket: bucket,
      Key: key,
      Conditions: [
        ["content-length-range", 1, MAX_SIZE],
        ["eq", "$Content-Type", contentType],
      ],
      Fields: { "Content-Type": contentType },
      Expires: EXPIRES_SECONDS,
    });
    return res.status(200).json({ url, fields, key });
  } catch (err) {
    console.log(err);
    return res.status(500).json("アップロードの準備に失敗しました");
  }
});

module.exports = router;
