locals {
  backend_port = 5000
  db_name      = "sns_app"
  db_user      = "sns"

  # 独自ドメインは使わず、CloudFront が割り当てるドメインで公開する
  app_origin = "https://${aws_cloudfront_distribution.main.domain_name}"

  # API として ALB に振り分けるパス（backend/server.js のルーターと合わせる）
  api_path_patterns = ["/auth*", "/users*", "/posts*", "/upload*", "/health"]
}
