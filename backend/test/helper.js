// 各テストファイルで使うもの。読み込むと、テストの前後にサーバーの起動・停止と DB の初期化をする
require("./env");
const { before, beforeEach, after } = require("node:test");
const { sql } = require("drizzle-orm");
const app = require("../app");
const { db, pool } = require("../db");
const { users } = require("../db/schema");
const { hashPassword } = require("../lib/password");
const { s3 } = require("../lib/s3");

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

beforeEach(async () => {
  await db.execute(sql`truncate sessions, likes, follows, posts, users`);
  s3Objects.clear();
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

// ユーザーを作ってログインし、ID と、そのユーザーとして API を呼ぶ call を返す
const createUser = async (name, values = {}) => {
  const email = `${name}@example.com`;
  const [{ id }] = await db
    .insert(users)
    .values({ name, email, passwordHash: await hashPassword(PASSWORD), ...values })
    .returning({ id: users.id });
  const login = await request("POST", "/auth/login", { body: { email, password: PASSWORD } });
  const cookie = login.setCookie.split(";")[0];
  const call = (method, path, body) => request(method, path, { body, cookie });
  return { id, cookie, call };
};

module.exports = { request, createUser, PASSWORD, s3Objects };
