import defaultCover from "./assets/defaultCover.jpeg";
import noImg from "./assets/noImg.png";

// ユーザーの画像（投稿・プロフィール・カバー）は S3 にあり、DB にはそのキーを保存している
// ローカルは LocalStack、AWS は CloudFront の URL（frontend/.env の REACT_APP_MEDIA_URL）
const MEDIA_URL = process.env.REACT_APP_MEDIA_URL;

export const mediaUrl = (key) => `${MEDIA_URL}/${key}`;

// 未設定のときは UI の部品（src/assets）の画像を使う
export const profileImageUrl = (key) => (key ? mediaUrl(key) : noImg);
export const coverImageUrl = (key) => (key ? mediaUrl(key) : defaultCover);
