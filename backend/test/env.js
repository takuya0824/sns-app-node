// テスト用の環境変数。アプリのファイルより先に読み込む（.env は使わない）
process.env.DATABASE_URL = "postgresql://sns:sns@localhost:5433/sns_app_test"; // ローカル開発用の値 secret-scan:allow
process.env.APP_ORIGIN = "http://app.test";
process.env.AWS_REGION = "ap-northeast-1";
process.env.S3_BUCKET = "test-bucket";
process.env.AWS_ACCESS_KEY_ID = "test";
process.env.AWS_SECRET_ACCESS_KEY = "test";
