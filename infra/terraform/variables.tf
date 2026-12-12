variable "project" {
  description = "リソース名の接頭辞"
  type        = string
  default     = "sns-app-node"
}

variable "region" {
  description = "AWS のリージョン"
  type        = string
  default     = "ap-northeast-1"
}

variable "vpc_cidr" {
  description = "VPC の CIDR"
  type        = string
  default     = "10.0.0.0/16"
}

variable "backend_image_tag" {
  description = "ECS で動かすバックエンドのイメージのタグ（ECR）"
  type        = string
  default     = "latest"
}

variable "backend_cpu" {
  description = "バックエンドのタスクの CPU（1024 = 1 vCPU）"
  type        = number
  default     = 256
}

variable "backend_memory" {
  description = "バックエンドのタスクのメモリ（MiB）"
  type        = number
  default     = 512
}

variable "db_instance_class" {
  description = "RDS のインスタンスクラス"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "RDS のストレージ（GiB）"
  type        = number
  default     = 20
}

variable "github_oidc_sub_prefix" {
  description = "デプロイを許す GitHub のリポジトリ。GitHub が OIDC の sub に入れる形（所有者とリポジトリの ID 付き）で、gh api repos/<所有者>/<名前>/actions/oidc/customization/sub の sub_claim_prefix"
  type        = string
  default     = "repo:takuya0824@92192252/sns-app-node@1475871680"
}
