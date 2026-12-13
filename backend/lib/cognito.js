// Cognito（パスワードの照合・メール確認）
// パスワードはアプリでは持たず、Cognito に任せる。ログイン状態はアプリのセッション（lib/session.js）で持つ
const crypto = require("crypto");
const {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  InitiateAuthCommand,
  GetUserCommand,
  AdminDeleteUserCommand,
} = require("@aws-sdk/client-cognito-identity-provider");

// ユーザープールとクライアント。未設定なら起動時に止める
// ローカル: infra/cognito-local/ の terraform output -raw backend_env の値
const { AWS_REGION, COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, COGNITO_CLIENT_SECRET } = process.env;
if (!AWS_REGION || !COGNITO_USER_POOL_ID || !COGNITO_CLIENT_ID || !COGNITO_CLIENT_SECRET) {
  throw new Error("AWS_REGION と COGNITO_USER_POOL_ID・COGNITO_CLIENT_ID・COGNITO_CLIENT_SECRET を backend/.env に設定してください");
}

// 認証情報は AWS SDK の標準の探し方に任せる（ユーザーの削除だけが IAM の権限を使う。ローカル: ~/.aws/credentials、AWS: IAM ロール）
const cognito = new CognitoIdentityProviderClient({ region: AWS_REGION });

// クライアントシークレットがあるクライアントで必要な値（ユーザー名 + クライアント ID の HMAC-SHA256）
const secretHash = (email) =>
  crypto.createHmac("sha256", COGNITO_CLIENT_SECRET).update(email + COGNITO_CLIENT_ID).digest("base64");

// 登録する。確認コードがメールで届く。Cognito のユーザー ID（sub）を返す
const signUp = async (email, password) => {
  const { UserSub } = await cognito.send(
    new SignUpCommand({
      ClientId: COGNITO_CLIENT_ID,
      SecretHash: secretHash(email),
      Username: email,
      Password: password,
    }),
  );
  return UserSub;
};

// 確認コードでメールアドレスを確認する
const confirmSignUp = (email, code) =>
  cognito.send(
    new ConfirmSignUpCommand({
      ClientId: COGNITO_CLIENT_ID,
      SecretHash: secretHash(email),
      Username: email,
      ConfirmationCode: code,
    }),
  );

// 確認コードを送り直す
const resendConfirmationCode = (email) =>
  cognito.send(
    new ResendConfirmationCodeCommand({
      ClientId: COGNITO_CLIENT_ID,
      SecretHash: secretHash(email),
      Username: email,
    }),
  );

// パスワードの再設定の確認コードをメールで送る
const forgotPassword = (email) =>
  cognito.send(
    new ForgotPasswordCommand({
      ClientId: COGNITO_CLIENT_ID,
      SecretHash: secretHash(email),
      Username: email,
    }),
  );

// 確認コードで、パスワードを新しいものにする
const confirmForgotPassword = (email, code, password) =>
  cognito.send(
    new ConfirmForgotPasswordCommand({
      ClientId: COGNITO_CLIENT_ID,
      SecretHash: secretHash(email),
      Username: email,
      ConfirmationCode: code,
      Password: password,
    }),
  );

// メールアドレスとパスワードを照合し、Cognito のユーザー ID（sub）を返す
// sub はアクセストークンで Cognito に問い合わせて取る（Cognito がトークンを確かめるので、アプリで JWT を検証しなくてよい）
// トークンはここで使うだけで、保存しない
const authenticate = async (email, password) => {
  const { AuthenticationResult } = await cognito.send(
    new InitiateAuthCommand({
      ClientId: COGNITO_CLIENT_ID,
      AuthFlow: "USER_PASSWORD_AUTH",
      AuthParameters: { USERNAME: email, PASSWORD: password, SECRET_HASH: secretHash(email) },
    }),
  );
  if (!AuthenticationResult) throw new Error("Cognito のログインで追加の手順を求められました");
  const { UserAttributes } = await cognito.send(new GetUserCommand({ AccessToken: AuthenticationResult.AccessToken }));
  return UserAttributes.find((attr) => attr.Name === "sub").Value;
};

// ユーザーを消す。すでにいなければ何もしない（途中で失敗したユーザーの削除をやり直せるように）
const deleteCognitoUser = async (sub) => {
  try {
    await cognito.send(new AdminDeleteUserCommand({ UserPoolId: COGNITO_USER_POOL_ID, Username: sub }));
  } catch (err) {
    if (err.name !== "UserNotFoundException") throw err;
  }
};

module.exports = {
  cognito,
  signUp,
  confirmSignUp,
  resendConfirmationCode,
  forgotPassword,
  confirmForgotPassword,
  authenticate,
  deleteCognitoUser,
};
