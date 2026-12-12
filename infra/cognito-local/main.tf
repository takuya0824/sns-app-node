# ローカル開発用の Cognito ユーザープール
# Cognito は LocalStack の無料版では使えないので、ローカルでも本物のユーザープールを使う。
# AWS 環境（infra/terraform/）とは DB が別なので、ユーザープールも分ける（共有すると「Cognito にはいるが DB にはいない」ユーザーができる）。
# 月 10,000 人（MAU）まで無料なので、AWS 環境と違って作ったまま残す。
#
# state はローカル（terraform.tfstate）。クライアントシークレットが入るので git に入れない

terraform {
  required_version = ">= 1.12"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.74"
    }
  }
}

provider "aws" {
  region = "ap-northeast-1"

  default_tags {
    tags = {
      Project = "sns-app-node"
    }
  }
}

resource "aws_cognito_user_pool" "local" {
  name = "sns-app-node-local"

  # メールアドレスをユーザー名にする（大文字・小文字は区別しない）
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  username_configuration {
    case_sensitive = false
  }

  # 今のアプリと同じく 8 文字以上だけ（大文字・数字・記号は必須にしない）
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
  name         = "sns-app-node-backend"
  user_pool_id = aws_cognito_user_pool.local.id

  # シークレットを知っているバックエンドだけが SignUp などを呼べるようにする
  # （シークレットがないと、クライアント ID だけで誰でも Cognito に直接ユーザーを作れ、DB にいないユーザーができる）
  generate_secret = true

  # バックエンドがメールアドレスとパスワードで照合する。ログイン状態はアプリのセッションで持ち、
  # Cognito のトークンは更新しないので、ALLOW_REFRESH_TOKEN_AUTH は許可しない
  explicit_auth_flows = ["ALLOW_USER_PASSWORD_AUTH"]

  # 「ユーザーがいない」と「パスワード違い」を同じエラーにする（登録済みのメールアドレスを探られないように）
  prevent_user_existence_errors = "ENABLED"
}

output "backend_env" {
  description = "backend/.env に書く Cognito の設定（terraform output -raw backend_env）"
  value       = <<-EOT
    COGNITO_USER_POOL_ID=${aws_cognito_user_pool.local.id}
    COGNITO_CLIENT_ID=${aws_cognito_user_pool_client.backend.id}
    COGNITO_CLIENT_SECRET=${aws_cognito_user_pool_client.backend.client_secret}
  EOT
  sensitive   = true
}
