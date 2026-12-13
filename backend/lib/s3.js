const { S3Client, DeleteObjectsCommand, ListObjectsV2Command } = require("@aws-sdk/client-s3");

// 画像の保存先。どちらも必須なので、未設定なら起動時に止める
const region = process.env.AWS_REGION;
const bucket = process.env.S3_BUCKET;
if (!region || !bucket) {
  throw new Error("AWS_REGION と S3_BUCKET を backend/.env に設定してください");
}

// S3_ENDPOINT はローカル開発の LocalStack（docker-compose.yml）を使うときだけ設定する
// LocalStack は http://localhost:4566/<バケット>/<キー> の形（パス形式）で受け付けるため forcePathStyle にする
const endpoint = process.env.S3_ENDPOINT;

// 認証情報は、LocalStack では決まったダミーの値（LocalStack は検査しない）、AWS では SDK の標準の探し方（IAM ロール）
// （ダミーの値を環境変数 AWS_ACCESS_KEY_ID にすると、本物の AWS を呼ぶ Cognito（lib/cognito.js）まで使ってしまうので、ここでだけ渡す）
const s3 = new S3Client({
  region,
  ...(endpoint && {
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
  }),
});

// ユーザーの画像を置くフォルダ（routes/upload.js のキーの規則と合わせる）
const userFolders = (userId) => [`users/${userId}/`, `posts/${userId}/`];

// 画像を消す。失敗してもエラーにはせず、ログに残すだけ
// （呼ぶのは DB の更新・削除が終わった後なので、DB の結果を優先する）
const deleteKeys = async (keys) => {
  if (keys.length === 0) return;
  try {
    const { Errors } = await s3.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    if (Errors?.length) console.log("S3 の画像を削除できませんでした", Errors);
  } catch (err) {
    console.log("S3 の画像を削除できませんでした", keys, err);
  }
};

// userId のユーザーの画像を消す。DB のキーは書き換えられるので、userId のフォルダの外のキーは消さない
// （他人の画像のキーを登録してから削除して、他人の画像を消せないようにする）
const deleteUserImages = (userId, keys) =>
  deleteKeys(
    keys.filter((key) => key && userFolders(userId).some((folder) => key.startsWith(folder))),
  );

// userId のユーザーの画像をすべて消す（ユーザーの削除時。投稿に使われずに残った画像も消す）
const deleteAllUserImages = async (userId) => {
  for (const Prefix of userFolders(userId)) {
    let ContinuationToken;
    do {
      try {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix, ContinuationToken }));
        await deleteKeys((page.Contents ?? []).map((object) => object.Key));
        ContinuationToken = page.NextContinuationToken;
      } catch (err) {
        console.log("S3 の画像の一覧を取得できませんでした", Prefix, err);
        ContinuationToken = undefined;
      }
    } while (ContinuationToken);
  }
};

module.exports = { s3, bucket, deleteUserImages, deleteAllUserImages };
