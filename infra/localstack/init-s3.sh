#!/bin/sh
# LocalStack の起動が終わったときに実行される（docker-compose.yml でマウント）
# バケットを作り、初期データ（backend/seed/s3、db/seed.js のユーザー・投稿の画像）を同じキーで入れる
set -e
BUCKET=sns-app-images

awslocal s3 mb "s3://$BUCKET" 2>/dev/null || true
awslocal s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration file:///opt/sns-app/s3-cors.json
awslocal s3 sync /opt/sns-app/seed-s3 "s3://$BUCKET/" --exclude ".DS_Store"
echo "S3 bucket $BUCKET is ready"
