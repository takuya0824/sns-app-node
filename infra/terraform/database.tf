# RDS for PostgreSQL（シングル AZ・小さいインスタンス 1 台、プライベートサブネット）
# マスターパスワードは Terraform で作って Secrets Manager に入れ、ECS がタスクの起動時に環境変数へ入れる
# （RDS 管理のパスワードは 7 日ごとに自動で変わり、起動中のタスクが古いパスワードのままになるため使わない）

resource "random_password" "db" {
  length           = 32
  special          = true
  override_special = "!#%*-_=+"
}

resource "aws_secretsmanager_secret" "db_password" {
  name                    = "${var.project}/db-password"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "db_password" {
  secret_id     = aws_secretsmanager_secret.db_password.id
  secret_string = random_password.db.result
}

resource "aws_db_subnet_group" "main" {
  name       = var.project
  subnet_ids = aws_subnet.private[*].id
}

resource "aws_db_parameter_group" "main" {
  name   = "${var.project}-pg17"
  family = "postgres17"

  # TLS 以外の接続を断る（PostgreSQL 17 では初期値も 1。再起動で反映する種類の設定なので pending-reboot）
  parameter {
    name         = "rds.force_ssl"
    value        = "1"
    apply_method = "pending-reboot"
  }
}

resource "aws_db_instance" "main" {
  identifier     = var.project
  engine         = "postgres"
  engine_version = "17"

  instance_class         = var.db_instance_class
  allocated_storage      = var.db_allocated_storage
  storage_type           = "gp3"
  storage_encrypted      = true
  multi_az               = false
  publicly_accessible    = false
  db_subnet_group_name   = aws_db_subnet_group.main.name
  parameter_group_name   = aws_db_parameter_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]

  db_name  = local.db_name
  username = local.db_user
  password = random_password.db.result

  backup_retention_period    = 7
  auto_minor_version_upgrade = true

  # terraform destroy のときは最後のスナップショットを残す
  skip_final_snapshot       = false
  final_snapshot_identifier = "${var.project}-final"
}
