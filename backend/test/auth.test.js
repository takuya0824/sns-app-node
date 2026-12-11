const { request, createUser, PASSWORD } = require("./helper");
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { eq } = require("drizzle-orm");
const { db } = require("../db");
const { users, sessions } = require("../db/schema");

const ALICE = { name: "alice", email: "alice@example.com", password: PASSWORD };
const register = (body) => request("POST", "/auth/register", { body });
const login = (body) => request("POST", "/auth/login", { body });

test("GET /health はログインしなくても 200 を返す", async () => {
  const res = await request("GET", "/health");
  assert.equal(res.status, 200);
});

describe("登録", () => {
  test("登録できて、パスワードはハッシュで保存し、レスポンスには含めない", async () => {
    const res = await register(ALICE);
    assert.equal(res.status, 200);
    assert.equal(res.body.name, "alice");
    assert.equal("passwordHash" in res.body, false);
    assert.equal(res.setCookie, undefined);

    const [saved] = await db.select().from(users);
    assert.match(saved.passwordHash, /^scrypt\$/);
    assert.equal(saved.passwordHash.includes(PASSWORD), false);
  });

  test("isAdmin を送っても管理者にはならない", async () => {
    const res = await register({ ...ALICE, isAdmin: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.isAdmin, false);
  });

  test("ユーザー名かメールアドレスが重複すると 409", async () => {
    await register(ALICE);
    assert.equal((await register({ ...ALICE, email: "other@example.com" })).status, 409);
    assert.equal((await register({ ...ALICE, name: "other" })).status, 409);
  });

  test("長さが範囲の端なら登録できる", async () => {
    const shortest = { name: "abc", email: "a@example.com", password: "12345678" };
    const longest = { name: "a".repeat(20), email: "a".repeat(50), password: "a".repeat(72) };
    assert.equal((await register(shortest)).status, 200);
    assert.equal((await register(longest)).status, 200);
  });

  const invalid = {
    "ユーザー名が短い": { name: "ab" },
    "ユーザー名が長い": { name: "a".repeat(21) },
    "メールアドレスが空だ": { email: "" },
    "メールアドレスが長い": { email: "a".repeat(51) },
    "パスワードが短い": { password: "1234567" },
    "パスワードが長い": { password: "a".repeat(73) },
    "パスワードがない": { password: undefined },
  };
  for (const [name, override] of Object.entries(invalid)) {
    test(`${name}と 400`, async () => {
      assert.equal((await register({ ...ALICE, ...override })).status, 400);
    });
  }
});

describe("ログイン", () => {
  test("成功すると HttpOnly・SameSite=Lax の Cookie を発行し、パスワードのハッシュは返さない", async () => {
    await register(ALICE);
    const res = await login(ALICE);
    assert.equal(res.status, 200);
    assert.equal(res.body.name, "alice");
    assert.equal("passwordHash" in res.body, false);
    assert.match(res.setCookie, /^sid=/);
    assert.match(res.setCookie, /HttpOnly/);
    assert.match(res.setCookie, /SameSite=Lax/);
  });

  test("DB には Cookie のトークンそのものを保存しない", async () => {
    const alice = await createUser("alice");
    const [session] = await db.select().from(sessions);
    assert.equal(session.userId, alice.id);
    assert.notEqual(session.tokenHash, alice.cookie.replace("sid=", ""));
  });

  test("パスワード違いとメールアドレスなしは、どちらも同じ 401", async () => {
    await register(ALICE);
    const wrongPassword = await login({ ...ALICE, password: "wrong-password" }); // テスト用のダミー secret-scan:allow
    const unknownEmail = await login({ ...ALICE, email: "unknown@example.com" });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
  });

  test("メールアドレスかパスワードを送らないと 400", async () => {
    assert.equal((await login({ email: ALICE.email })).status, 400);
    assert.equal((await login({ password: PASSWORD })).status, 400);
  });
});

describe("セッション", () => {
  test("GET /auth/me はログイン中のユーザーを返す", async () => {
    const alice = await createUser("alice");
    const res = await alice.call("GET", "/auth/me");
    assert.equal(res.status, 200);
    assert.equal(res.body.id, alice.id);
    assert.equal("passwordHash" in res.body, false);
  });

  test("ログアウトすると、同じ Cookie は使えなくなる", async () => {
    const alice = await createUser("alice");
    assert.equal((await alice.call("POST", "/auth/logout")).status, 200);
    assert.equal((await alice.call("GET", "/auth/me")).status, 401);
    assert.equal((await db.select().from(sessions)).length, 0);
  });

  test("期限が切れたセッションは 401 になり、次のログインのときに消える", async () => {
    const alice = await createUser("alice");
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.userId, alice.id));
    assert.equal((await alice.call("GET", "/auth/me")).status, 401);
    assert.equal((await alice.call("GET", "/posts/timeline")).status, 401);

    await login(ALICE);
    assert.equal((await db.select().from(sessions)).length, 1);
  });

  const protectedRoutes = [
    ["GET", "/auth/me"],
    ["GET", "/users/all"],
    ["GET", "/posts/timeline"],
    ["POST", "/posts"],
    ["POST", "/upload/presign"],
  ];
  for (const [method, path] of protectedRoutes) {
    test(`${method} ${path} は、Cookie がないか不正なら 401`, async () => {
      assert.equal((await request(method, path)).status, 401);
      assert.equal((await request(method, path, { cookie: "sid=invalid" })).status, 401);
    });
  }
});

describe("Origin の確認", () => {
  const loginFrom = (origin) => request("POST", "/auth/login", { body: ALICE, origin });

  test("ほかのサイトからの書き込みは 403", async () => {
    await register(ALICE);
    const res = await loginFrom("http://evil.test");
    assert.equal(res.status, 403);
    assert.equal(res.setCookie, undefined);
  });

  test("自分のサイトからの書き込みと、Origin のない書き込みは通す", async () => {
    await register(ALICE);
    assert.equal((await loginFrom(process.env.APP_ORIGIN)).status, 200);
    assert.equal((await loginFrom(undefined)).status, 200);
  });

  test("読み取り（GET）は、ほかのサイトからでも通す", async () => {
    const res = await request("GET", "/health", { origin: "http://evil.test" });
    assert.equal(res.status, 200);
  });
});
