import axios from "axios";

// 画像を S3 に直接アップロードし、保存先のキーを返す
// kind: "post"（投稿の画像）・"profile"（プロフィール画像）・"cover"（カバー画像）
// S3 のキーは、サーバーがログイン中のユーザーのフォルダに決める（posts/<userId>/...、users/<userId>/...）
// 1. バックエンドから署名付き POST をもらう
// 2. S3 に fields とファイルを送る（ファイルは最後に入れる必要がある）
export const uploadImage = async (file, kind) => {
  const { data } = await axios.post("/upload/presign", {
    contentType: file.type,
    kind,
  });

  const form = new FormData();
  Object.entries(data.fields).forEach(([name, value]) =>
    form.append(name, value),
  );
  form.append("file", file);

  const response = await fetch(data.url, { method: "POST", body: form });
  if (!response.ok) {
    throw new Error(`S3 へのアップロードに失敗しました（${response.status}）`);
  }
  return data.key;
};
