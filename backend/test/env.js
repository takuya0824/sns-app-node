// テスト用の環境変数。アプリのファイルより先に読み込む（.env は使わない）
process.env.DATABASE_URL = "postgresql://sns:sns@localhost:5433/sns_app_test"; // ローカル開発用の値 secret-scan:allow
process.env.APP_ORIGIN = "http://app.test";
process.env.AWS_REGION = "ap-northeast-1";
process.env.S3_BUCKET = "test-bucket";
process.env.COGNITO_USER_POOL_ID = "ap-northeast-1_test";
process.env.COGNITO_CLIENT_ID = "test-client";
process.env.COGNITO_CLIENT_SECRET = "test-secret";
// S3 と Cognito は test/helper.js の偽物を使う。間違えて本物の AWS を呼んでも、手元の認証情報を使わないようにダミーにしておく
process.env.AWS_ACCESS_KEY_ID = "test";
process.env.AWS_SECRET_ACCESS_KEY = "test";
