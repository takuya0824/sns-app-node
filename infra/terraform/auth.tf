# Cognito のユーザープール（AWS 環境用）
# 設定はローカル用（infra/cognito-local/）と同じ。DB が別なのでユーザープールも分ける。
# 名前は -local で終わらせない（db/seed.js は -local のユーザープールでしか動かない）

resource "aws_cognito_user_pool" "main" {
  name = var.project

  # メールアドレスをユーザー名にする（大文字・小文字は区別しない）
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  username_configuration {
    case_sensitive = false
  }

  # 8 文字以上だけ（大文字・数字・記号は必須にしない）
  password_policy {
    minimum_length    = 8
    require_lowercase = false
    require_uppercase = false
    require_numbers   = false
    require_symbols   = false
  }

  # 登録時のメール確認は、リンクではなく確認コード
  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "【sns-app-node】確認コード"
    email_message        = "確認コードは {####} です。"
  }

  # パスワードの再設定は、確認済みのメールアドレスに送る
  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  # Cognito の標準のメール送信（1 日 50 通まで、無料）
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }
}

# バックエンド（Express）から呼ぶクライアント
resource "aws_cognito_user_pool_client" "backend" {
  name         = "${var.project}-backend"
  user_pool_id = aws_cognito_user_pool.main.id

  # シークレットを知っているバックエンドだけが SignUp などを呼べるようにする
  generate_secret = true

  # バックエンドがメールアドレスとパスワードで照合する（Cognito のトークンは更新しない）
  explicit_auth_flows = ["ALLOW_USER_PASSWORD_AUTH"]

  # 「ユーザーがいない」と「パスワード違い」を同じエラーにする
  prevent_user_existence_errors = "ENABLED"
}

# クライアントシークレットは Secrets Manager に入れ、ECS がタスクの起動時に環境変数へ入れる
resource "aws_secretsmanager_secret" "cognito_client_secret" {
  name                    = "${var.project}/cognito-client-secret"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "cognito_client_secret" {
  secret_id     = aws_secretsmanager_secret.cognito_client_secret.id
  secret_string = aws_cognito_user_pool_client.backend.client_secret
}
