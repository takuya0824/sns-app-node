# sns-app-node

ユーザー登録・ログイン、画像つきの投稿、いいね、フォローができる SNS アプリ。

## 主な機能

- メールアドレスとパスワードでのユーザー登録（確認コードでメールアドレスを確認）・ログイン（Cookie のセッション）
- パスワードの再設定（メールで届く確認コードで新しいパスワードにする。ほかの端末のログインも解除）
- テキストと画像（JPEG / PNG、5MB まで）の投稿
- 投稿へのいいね・いいねの解除
- ユーザーのフォロー・フォロー解除
- 自分とフォロー中のユーザーの投稿を新しい順に並べたタイムライン
- プロフィール（ユーザー名・自己紹介・出身・プロフィール画像・カバー画像）の編集

## スクリーンショット

ホーム（自分とフォロー中のユーザーの投稿を新しい順に表示し、ここから投稿できる）

![ホーム](./docs/images/screenshot-home.png)

プロフィール（カバー画像・自己紹介・出身・フォロー中のユーザーと、そのユーザーの投稿を表示）

![プロフィール](./docs/images/screenshot-profile.png)

## 技術スタック

| レイヤー | 技術 | バージョン |
|---|---|---|
| フロントエンド | React + react-router-dom（Create React App）、MUI アイコン、styled-components | React 19.2 / react-router-dom 7.16 / react-scripts 5.0 |
| バックエンド | Node.js / Express | Express 5.2 |
| データベース | PostgreSQL（Drizzle ORM + pg） | PostgreSQL 17 / drizzle-orm 0.45 |
| 認証 | Amazon Cognito（パスワードの照合・メール確認・パスワードの再設定）+ Cookie のセッション（DB に保存） | - |
| 画像ストレージ | Amazon S3（ローカルは LocalStack）、署名付き POST でブラウザから直接アップロード | LocalStack 4.14 |
| ホスティング | CloudFront（画面・API・画像をパスで振り分け）+ S3 | - |
| コンテナ | ECS Fargate + ALB + ECR | Node.js 22 |
| データベース（AWS） | Amazon RDS for PostgreSQL | 17 |
| IaC | Terraform | Terraform 1.12 / AWS プロバイダー 6.74 |
| ローカル開発 | Docker Compose（PostgreSQL・LocalStack） | - |

## アーキテクチャ構成図

![アーキテクチャ構成図](./docs/images/architecture.png)

## ディレクトリ構成

```
sns-app-node/
├── frontend/                  # React の画面（CRA）
│   ├── src/
│   │   ├── pages/             # 画面（ホーム・プロフィール・ログインなど）
│   │   ├── components/        # 画面の部品（タイムライン・投稿・サイドバーなど）
│   │   ├── state/             # ログイン状態（AuthContext）
│   │   ├── assets/            # UI の画像（アイコン・プロモーションなど）
│   │   ├── imageUrl.js        # ユーザーの画像の URL を作る
│   │   └── uploadImage.js     # 画像を S3 に直接アップロードする
│   └── .env.example           # フロントの環境変数サンプル
├── backend/                   # Express の API
│   ├── server.js              # 入口（サーバーの起動）
│   ├── app.js                 # アプリの組み立て（ルーターとミドルウェアの割り当て）
│   ├── routes/                # API（auth・users・posts・upload）
│   ├── db/
│   │   ├── schema.js          # テーブル定義
│   │   ├── migrations/        # マイグレーションの SQL
│   │   └── seed.js            # ローカル用の初期データ
│   ├── lib/                   # S3・Cognito・セッション
│   ├── test/                  # API のテスト
│   ├── seed/s3/               # 初期データの画像（S3 と同じキーで配置）
│   ├── drizzle.config.js      # drizzle-kit の設定
│   ├── Dockerfile             # AWS（ECS）用のイメージ
│   └── .env.example           # バックエンドの環境変数サンプル
├── infra/
│   ├── terraform/             # AWS 環境（Terraform）
│   │   ├── network.tf         # VPC・サブネット・セキュリティグループ
│   │   ├── backend.tf         # ECR・ALB・ECS・IAM
│   │   ├── database.tf        # RDS・DB のパスワード（Secrets Manager）
│   │   ├── auth.tf            # Cognito のユーザープール・クライアントシークレット（Secrets Manager）
│   │   ├── storage.tf         # S3（フロント用・ユーザーの画像用）
│   │   ├── cdn.tf             # CloudFront（パスごとの振り分け）
│   │   └── functions/         # CloudFront Functions
│   ├── cognito-local/         # ローカル開発用の Cognito ユーザープール（Terraform）
│   ├── s3-cors.json           # ローカル（LocalStack）の S3 の CORS 設定
│   └── localstack/init-s3.sh  # LocalStack の起動時にバケットと初期画像を用意する
├── docs/images/               # README の画像（スクリーンショット・アーキテクチャ構成図）
└── docker-compose.yml         # ローカル開発用の PostgreSQL と LocalStack
```

## 必要な環境

| ツール | バージョン |
|---|---|
| Node.js | 22 以上 |
| Docker / Docker Compose | Compose v2 |
| Terraform | 1.12 以上 |
| AWS CLI（認証情報を設定済み） | v2 |

ローカル開発でも、Cognito は本物の AWS のユーザープールを使う（LocalStack の無料版に Cognito がないため）。Terraform と AWS CLI の認証情報が要る。

## セットアップ手順

### 1. ローカル開発

PostgreSQL と LocalStack（S3 の代わり）を起動する。LocalStack は起動時にバケットを作り、初期データの画像を入れる。

```bash
docker compose up -d
```

ローカル開発用の Cognito のユーザープールを作る（初回だけ。月 10,000 人まで無料なので、作ったまま残してよい）。

```bash
cd infra/cognito-local
terraform init
terraform apply
terraform output -raw backend_env   # COGNITO_ の 3 つを、下の backend/.env に入れる
```

バックエンドを用意して起動する。初回はマイグレーションと初期データの投入を行う。初期データは、DB と Cognito のユーザーを全部消してから入れ直す。

```bash
cd backend
npm install
cp .env.example .env   # COGNITO_ の 3 つを入れる
npm run db:migrate
npm run db:seed
npm run dev
```

別のターミナルでフロントエンドを起動する。

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

http://localhost:3000 を開き、初期データのユーザー（`yamaki@example.com` / `password123`）でログインする。

| サービス | URL |
|---|---|
| フロントエンド | http://localhost:3000 |
| バックエンド API | http://localhost:5000（フロントの開発サーバーが `/auth`・`/users`・`/posts`・`/upload` を転送する） |
| DB（PostgreSQL） | localhost:5433（sns / sns、DB 名 `sns_app`） |
| S3（LocalStack） | http://localhost:4566（バケット `sns-app-node-images`） |

LocalStack はデータを保存しないので、コンテナを止めるとアップロードした画像は消える。初期データの画像は起動のたびに入り直す。

#### 環境変数

バックエンド（`backend/.env`）

| 変数名 | 説明 | 例 |
|---|---|---|
| `DATABASE_URL` | PostgreSQL の接続先 | `postgresql://sns:sns@localhost:5433/sns_app` |
| `AWS_REGION` | S3・Cognito のリージョン | `ap-northeast-1` |
| `S3_BUCKET` | ユーザーの画像を保存するバケット | `sns-app-node-images` |
| `S3_ENDPOINT` | S3 の接続先。LocalStack を使うときだけ設定する | `http://localhost:4566` |
| `COGNITO_USER_POOL_ID` | Cognito のユーザープール ID | `terraform output -raw backend_env` の値 |
| `COGNITO_CLIENT_ID` | Cognito のクライアント ID | 同上 |
| `COGNITO_CLIENT_SECRET` | Cognito のクライアントシークレット | 同上 |
| `APP_ORIGIN` | 書き込みのリクエストを許可する送信元（カンマ区切り、CSRF 対策） | `http://localhost:3000,http://localhost:5000` |

フロントエンド（`frontend/.env`）

| 変数名 | 説明 | 例 |
|---|---|---|
| `REACT_APP_MEDIA_URL` | ユーザーの画像を配信する URL（末尾の `/` は付けない） | `http://localhost:4566/sns-app-node-images` |

#### DB のスキーマを変えるとき

`backend/db/schema.js` を変えたら、マイグレーションを作って当てる。

```bash
cd backend
npm run db:generate
npm run db:migrate
```

### 2. インフラのデプロイ（Terraform）

AWS の認証情報を設定したうえで、`infra/terraform/` で実行する。リージョンは `ap-northeast-1`。独自ドメインは使わず、CloudFront のドメイン（`https://xxxx.cloudfront.net`）で公開する。

ECS のタスクはイメージがないと起動できないので、先に ECR だけ作り、イメージを push してから全体を作る。

```bash
cd infra/terraform
terraform init

# 1. ECR だけ作る
terraform apply -target=aws_ecr_repository.backend

# 2. バックエンドのイメージを push する（下の「3. バックエンドのビルド & デプロイ」の docker の手順）

# 3. 全体を作る（CloudFront と RDS の作成に 10〜15 分ほどかかる）
terraform apply

# 4. CD（main へのマージで自動でデプロイする）を使うときは、デプロイに使う値を GitHub の変数に、
#    アカウント ID を GitHub の Secret に登録する
terraform output -raw github_variables > /tmp/github-variables.env
gh variable set -f /tmp/github-variables.env
terraform output -raw aws_account_id | gh secret set AWS_ACCOUNT_ID
```

state（`terraform.tfstate`）はローカルに置く。DB のパスワードが入るので git に入れない。

GitHub Actions が AWS にログインするための OIDC プロバイダー（`token.actions.githubusercontent.com`）は、AWS アカウントに 1 つしか作れない。ほかのプロジェクトですでに作っていると `terraform apply` が失敗するので、そのときは `deploy.tf` を既存のものを参照する形に変える。

CD を使うときは、下の 3・4 の手順は main へのマージで自動で実行される（`.github/workflows/deploy-backend.yml`・`deploy-frontend.yml`）。手で実行するのは、最初のイメージの push と、CD を使わないときだけ。

#### GitHub の変数と Secret

上の手順 4 で、リポジトリの **Settings → Secrets and variables → Actions** に登録される。

Variables には次の値が入る。どれも秘密情報ではないが、いくつかは AWS のアカウント ID を含む。

| 変数名 | 説明 | 例 |
|---|---|---|
| `AWS_DEPLOY_ROLE_ARN` | デプロイに使う AWS のロール。未登録だと CD はスキップされる | `arn:aws:iam::<アカウント ID>:role/sns-app-node-deploy` |
| `ECR_REPOSITORY_URL` | バックエンドのイメージの push 先 | `<アカウント ID>.dkr.ecr.ap-northeast-1.amazonaws.com/sns-app-node-backend` |
| `ECS_CLUSTER` | 入れ替えるサービスがある ECS のクラスター | `sns-app-node` |
| `ECS_SERVICE` | 新しいイメージで入れ替える ECS のサービス | `backend` |
| `FRONTEND_BUCKET` | ビルドしたフロントエンドを置くバケット | `sns-app-node-frontend-<アカウント ID>` |
| `CLOUDFRONT_DISTRIBUTION_ID` | フロントエンドを入れ替えたあとにキャッシュを消す CloudFront | `E1234567890ABC` |
| `MEDIA_URL` | フロントエンドのビルドで `REACT_APP_MEDIA_URL` に入れる、ユーザーの画像の配信元 | `https://xxxx.cloudfront.net/media` |

Secrets には `AWS_ACCOUNT_ID`（AWS のアカウント ID）だけが入る。リポジトリは公開していて Actions のログは誰でも読めるが、Variables の値はログで伏せられない。Secret に登録した値は、ログのどこに出ても `***` に置き換わるので、Variables に含まれるアカウント ID もこれで伏せる。未登録のまま Variables だけがあると、デプロイは最初のステップで止まる。

### 3. バックエンドのビルド & デプロイ

ECS のタスクは x86_64 で動くので、`linux/amd64` でビルドする。タスクは起動のたびに、まだ当てていないマイグレーションを当ててからサーバーを起動する。

```bash
ECR_URL=$(terraform -chdir=infra/terraform output -raw ecr_repository_url)
aws ecr get-login-password --region ap-northeast-1 | docker login --username AWS --password-stdin "${ECR_URL%%/*}"

docker build --platform linux/amd64 -t "${ECR_URL}:latest" backend
docker push "${ECR_URL}:latest"

# 新しいイメージでタスクを入れ替える（初回の terraform apply 前は不要）
aws ecs update-service --region ap-northeast-1 \
  --cluster "$(terraform -chdir=infra/terraform output -raw ecs_cluster)" \
  --service "$(terraform -chdir=infra/terraform output -raw ecs_service)" \
  --force-new-deployment
```

### 4. フロントエンドのビルド & デプロイ

`REACT_APP_MEDIA_URL` はビルドの時点で埋め込まれるので、AWS 環境の値を渡してビルドする。

```bash
cd frontend
REACT_APP_MEDIA_URL=$(terraform -chdir=../infra/terraform output -raw media_url) npm run build

aws s3 sync build/ "s3://$(terraform -chdir=../infra/terraform output -raw frontend_bucket)" --delete
aws cloudfront create-invalidation \
  --distribution-id "$(terraform -chdir=../infra/terraform output -raw cloudfront_distribution_id)" \
  --paths "/*"
```

### 動作確認

```bash
curl "$(terraform -chdir=infra/terraform output -raw app_url)/health"
# → "ok"
```

`terraform output -raw app_url` の URL をブラウザで開き、新規登録してログインする（AWS 環境には初期データを入れない）。

### 環境の削除

`terraform destroy` は、中身が残っている S3 のバケットと ECR のリポジトリを消せずに止まる。先にそれらを空にしてから消す。**ユーザーが投稿した画像も消え、元に戻せない。**

```bash
cd infra/terraform

# 1. フロントのバケットと画像のバケットを空にする（画像のバケットはバージョニングが有効なので、前の版も消す）
for BUCKET in "$(terraform output -raw frontend_bucket)" "$(terraform output -raw media_bucket)"; do
  aws s3api list-object-versions --bucket "$BUCKET" \
    --query '{Objects: [Versions[].{Key:Key,VersionId:VersionId}, DeleteMarkers[].{Key:Key,VersionId:VersionId}][], Quiet: `true`}' \
    --output json > /tmp/delete.json
  # バケットがすでに空だと delete-objects がエラーになることがある。そのときは飛ばしてよい
  aws s3api delete-objects --bucket "$BUCKET" --delete file:///tmp/delete.json
done

# 2. ECR のイメージを消す
aws ecr batch-delete-image --region ap-northeast-1 --repository-name sns-app-node-backend \
  --image-ids "$(aws ecr list-images --region ap-northeast-1 --repository-name sns-app-node-backend --query 'imageIds' --output json)"

# 3. 全部消す（CloudFront と RDS の削除に 15〜20 分ほどかかる）
terraform destroy

# 4. GitHub の変数と Secret を消す（変数を消すと CD はスキップされる）
for NAME in AWS_DEPLOY_ROLE_ARN ECR_REPOSITORY_URL ECS_CLUSTER ECS_SERVICE FRONTEND_BUCKET CLOUDFRONT_DISTRIBUTION_ID MEDIA_URL; do
  gh variable delete "$NAME"
done
gh secret delete AWS_ACCOUNT_ID
```

RDS は、消すときに最後のスナップショット `sns-app-node-final` を残す（`database.tf` の `final_snapshot_identifier`）。DB のデータはそこから戻せる。スナップショットには保存料がかかる。

- **スナップショットも消すとき**: `aws rds delete-db-snapshot --region ap-northeast-1 --db-snapshot-identifier sns-app-node-final`
- **もう一度構築して消すとき**: 同じ名前のスナップショットが残っていると、次の `terraform destroy` が失敗する。その前に消すか、別の名前にしておく。

Cognito のユーザープールはスナップショットを残さず、ユーザーごと消える。スナップショットから DB を戻しても、そのユーザーはログインできない（登録し直すと、メールアドレスが DB にあるので 409 になる）。

## テスト

バックエンドの API のテスト。PostgreSQL を起動して実行する（LocalStack は不要）。

```bash
docker compose up -d db
cd backend
npm test
```

実行のたびに、テスト専用の DB `sns_app_test` を作り直す。開発用の DB `sns_app` のデータは変わらない。

## CI/CD

GitHub Actions が次を実行する。

| ワークフロー | いつ | 内容 |
|---|---|---|
| `deploy-backend.yml` | develop・main への PR と main へのマージ（`backend/`・`deploy-backend.yml` を変えたときだけ。PR では `docker-compose.yml` も）。手動でも実行できる | PR ではバックエンドのテスト。main ではテストのあと、イメージの push と ECS の入れ替え |
| `deploy-frontend.yml` | develop・main への PR と main へのマージ（`frontend/`・`deploy-frontend.yml` を変えたときだけ）。手動でも実行できる | PR ではフロントエンドのビルド。main ではビルドのあと、S3 への配置と CloudFront のキャッシュの削除 |
| `branch-policy.yml` | develop・main への PR | PR の向きとブランチ名の検査 |

リリース PR（develop → main）では、テストとビルドは実行しない（develop への PR で確認済み）。テストとビルドは必須チェックにしておらず、成功を確かめてからマージする。

デプロイは、GitHub の変数 `AWS_DEPLOY_ROLE_ARN` などを登録しているとき（AWS 環境があるとき）だけ動き、ないときはスキップする。登録と削除は「インフラのデプロイ」と「環境の削除」の手順にある。AWS へのログインは GitHub の OIDC で、アクセスキーは GitHub に置かない。

## ライセンス

MIT License。詳細は [LICENSE](./LICENSE) を参照。
