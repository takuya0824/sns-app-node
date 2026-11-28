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
