output "app_url" {
  description = "アプリの URL"
  value       = local.app_origin
}

output "media_url" {
  description = "フロントのビルドで REACT_APP_MEDIA_URL に入れる値"
  value       = "${local.app_origin}/media"
}

output "ecr_repository_url" {
  description = "バックエンドのイメージを push する先"
  value       = aws_ecr_repository.backend.repository_url
}

output "frontend_bucket" {
  description = "フロントのビルド結果を置くバケット"
  value       = aws_s3_bucket.frontend.bucket
}

output "media_bucket" {
  description = "ユーザーの画像のバケット"
  value       = aws_s3_bucket.media.bucket
}

output "cloudfront_distribution_id" {
  description = "キャッシュを消すときに使う"
  value       = aws_cloudfront_distribution.main.id
}

output "ecs_cluster" {
  value = aws_ecs_cluster.main.name
}

output "ecs_service" {
  value = aws_ecs_service.backend.name
}

# GitHub Actions のデプロイ（.github/workflows/deploy-backend.yml・deploy-frontend.yml）で使う値。GitHub のリポジトリの変数に登録する
# 登録のしかたは README の「インフラのデプロイ」を参照
output "github_variables" {
  value = <<-EOT
    AWS_DEPLOY_ROLE_ARN=${aws_iam_role.deploy.arn}
    ECR_REPOSITORY_URL=${aws_ecr_repository.backend.repository_url}
    ECS_CLUSTER=${aws_ecs_cluster.main.name}
    ECS_SERVICE=${aws_ecs_service.backend.name}
    FRONTEND_BUCKET=${aws_s3_bucket.frontend.bucket}
    CLOUDFRONT_DISTRIBUTION_ID=${aws_cloudfront_distribution.main.id}
    MEDIA_URL=${local.app_origin}/media
  EOT
}

# GitHub の Secret（AWS_ACCOUNT_ID）に登録する値。デプロイのログでアカウント ID を伏せるために使う
output "aws_account_id" {
  value = data.aws_caller_identity.current.account_id
}
