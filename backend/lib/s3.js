const { S3Client } = require("@aws-sdk/client-s3");

// 画像の保存先。どちらも必須なので、未設定なら起動時に止める
const region = process.env.AWS_REGION;
const bucket = process.env.S3_BUCKET;
if (!region || !bucket) {
  throw new Error("AWS_REGION と S3_BUCKET を backend/.env に設定してください");
}

// S3_ENDPOINT はローカル開発の LocalStack（docker-compose.yml）を使うときだけ設定する
// LocalStack は http://localhost:4566/<バケット>/<キー> の形（パス形式）で受け付けるため forcePathStyle にする
const endpoint = process.env.S3_ENDPOINT;

// 認証情報は AWS SDK の標準の探し方に任せる
// （ローカル: .env の AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY、AWS: IAM ロール）
const s3 = new S3Client({
  region,
  ...(endpoint && { endpoint, forcePathStyle: true }),
});

module.exports = { s3, bucket };
