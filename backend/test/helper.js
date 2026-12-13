// 各テストファイルで使うもの。読み込むと、テストの前後にサーバーの起動・停止と DB の初期化をする
require("./env");
const { before, beforeEach, after } = require("node:test");
const { sql } = require("drizzle-orm");
const app = require("../app");
const { db, pool } = require("../db");
const { users } = require("../db/schema");
const crypto = require("crypto");
const { s3 } = require("../lib/s3");
const { cognito } = require("../lib/cognito");

const PASSWORD = "password123";
let server;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve); // 0: 空いているポートを使う
  });
});

// S3 の代わり。s3Objects にあるキーを、バケットにある画像として扱う
// （LocalStack を使わずに、どの画像が消されたかを確かめる）
const s3Objects = new Set();
s3.send = async (command) => {
  const { Prefix, Delete } = command.input;
  switch (command.constructor.name) {
    case "ListObjectsV2Command":
      return { Contents: [...s3Objects].filter((Key) => Key.startsWith(Prefix)).map((Key) => ({ Key })) };
    case "DeleteObjectsCommand":
      for (const { Key } of Delete.Objects) s3Objects.delete(Key);
      return {};
    default:
      throw new Error(`テストの S3 で使えないコマンドです: ${command.constructor.name}`);
  }
};

// Cognito の代わり。cognitoUsers（メールアドレス → { sub, password, confirmed }）をユーザープールとして扱う
// 確認コードはいつも CONFIRMATION_CODE。本物と同じく、メールアドレスの大文字・小文字は区別しない（キーは小文字）
const CONFIRMATION_CODE = "123456";
const cognitoUsers = new Map();
const cognitoError = (name) => Object.assign(new Error(name), { name });
const findBySub = (sub) => [...cognitoUsers.entries()].find(([, u]) => u.sub === sub);
cognito.send = async (command) => {
  const input = command.input;
  const email = input.Username ?? input.AuthParameters?.USERNAME;
  const secretHash = input.SecretHash ?? input.AuthParameters?.SECRET_HASH;
  // クライアントシークレットから作る値を、ユーザーを指定するコマンド（Admin〜 と GetUser 以外）で必ず送っているか
  if (!["AdminDeleteUserCommand", "GetUserCommand"].includes(command.constructor.name)) {
    const expected = crypto
      .createHmac("sha256", process.env.COGNITO_CLIENT_SECRET)
      .update(email + process.env.COGNITO_CLIENT_ID)
      .digest("base64");
    if (secretHash !== expected) throw cognitoError("NotAuthorizedException");
  }
  const user = cognitoUsers.get(email?.toLowerCase());
  switch (command.constructor.name) {
    case "SignUpCommand": {
      if (user) throw cognitoError("UsernameExistsException");
      const sub = crypto.randomUUID();
      cognitoUsers.set(email.toLowerCase(), { sub, password: input.Password, confirmed: false });
      return { UserSub: sub };
    }
    case "ConfirmSignUpCommand":
      if (!user) throw cognitoError("UserNotFoundException");
      if (input.ConfirmationCode !== CONFIRMATION_CODE) throw cognitoError("CodeMismatchException");
      user.confirmed = true;
      return {};
    case "ResendConfirmationCodeCommand":
      return {};
    case "ForgotPasswordCommand":
      if (!user) throw cognitoError("UserNotFoundException");
      if (!user.confirmed) throw cognitoError("InvalidParameterException");
      return {};
    case "ConfirmForgotPasswordCommand":
      if (!user) throw cognitoError("UserNotFoundException");
      if (input.ConfirmationCode !== CONFIRMATION_CODE) throw cognitoError("CodeMismatchException");
      user.password = input.Password;
      return {};
    case "InitiateAuthCommand":
      if (!user || user.password !== input.AuthParameters.PASSWORD) throw cognitoError("NotAuthorizedException");
      if (!user.confirmed) throw cognitoError("UserNotConfirmedException");
      return { AuthenticationResult: { AccessToken: `token-${user.sub}` } };
    case "GetUserCommand":
      return { UserAttributes: [{ Name: "sub", Value: input.AccessToken.replace("token-", "") }] };
    case "AdminDeleteUserCommand": {
      const found = findBySub(input.Username);
      if (!found) throw cognitoError("UserNotFoundException");
      cognitoUsers.delete(found[0]);
      return {};
    }
    default:
      throw new Error(`テストの Cognito で使えないコマンドです: ${command.constructor.name}`);
  }
};

beforeEach(async () => {
  await db.execute(sql`truncate sessions, likes, follows, posts, users`);
  s3Objects.clear();
  cognitoUsers.clear();
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

// API を呼ぶ。cookie を渡すとログイン中のユーザーとして呼ぶ
const request = async (method, path, { body, cookie, origin } = {}) => {
  const res = await fetch(`http://localhost:${server.address().port}${path}`, {
    method,
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(cookie && { Cookie: cookie }),
      ...(origin && { Origin: origin }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json(), setCookie: res.headers.getSetCookie()[0] };
};

// ユーザーを（Cognito ではメールアドレス確認済みで）作ってログインし、ID と、そのユーザーとして API を呼ぶ call を返す
const createUser = async (name, values = {}) => {
  const email = `${name}@example.com`;
  const cognitoSub = crypto.randomUUID();
  cognitoUsers.set(email, { sub: cognitoSub, password: PASSWORD, confirmed: true });
  const [{ id }] = await db
    .insert(users)
    .values({ name, email, cognitoSub, ...values })
    .returning({ id: users.id });
  const login = await request("POST", "/auth/login", { body: { email, password: PASSWORD } });
  const cookie = login.setCookie.split(";")[0];
  const call = (method, path, body) => request(method, path, { body, cookie });
  return { id, cookie, call };
};

module.exports = { request, createUser, PASSWORD, s3Objects, cognitoUsers, CONFIRMATION_CODE };
