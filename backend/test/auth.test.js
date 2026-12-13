const { request, createUser, PASSWORD, cognitoUsers, CONFIRMATION_CODE } = require("./helper");
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { eq } = require("drizzle-orm");
const { db } = require("../db");
const { users, sessions } = require("../db/schema");
const { cognito } = require("../lib/cognito");

const ALICE = { name: "alice", email: "alice@example.com", password: PASSWORD };
const register = (body) => request("POST", "/auth/register", { body });
const confirm = (body) => request("POST", "/auth/confirm", { body });
const login = (body) => request("POST", "/auth/login", { body });

test("GET /health はログインしなくても 200 を返す", async () => {
  const res = await request("GET", "/health");
  assert.equal(res.status, 200);
});

describe("登録", () => {
  test("Cognito に確認前のユーザーを作り、DB のユーザーと Cognito のユーザー ID で結びつける。ログインはしない", async () => {
    const res = await register(ALICE);
    assert.equal(res.status, 200);
    assert.equal(res.setCookie, undefined);

    const cognitoUser = cognitoUsers.get(ALICE.email);
    assert.equal(cognitoUser.confirmed, false);
    const [saved] = await db.select().from(users);
    assert.equal(saved.name, "alice");
    assert.equal(saved.cognitoSub, cognitoUser.sub);
  });

  test("isAdmin を送っても管理者にはならない", async () => {
    assert.equal((await register({ ...ALICE, isAdmin: true })).status, 200);
    const [saved] = await db.select().from(users);
    assert.equal(saved.isAdmin, false);
  });

  test("ユーザー名かメールアドレスが重複すると 409 で、Cognito に余分なユーザーを作らない", async () => {
    await register(ALICE);
    assert.equal((await register({ ...ALICE, email: "other@example.com" })).status, 409);
    assert.equal((await register({ ...ALICE, name: "other" })).status, 409);
    assert.deepEqual([...cognitoUsers.keys()], [ALICE.email]);
  });

  test("メールアドレスが Cognito にだけ登録済みでも 409", async () => {
    cognitoUsers.set(ALICE.email, { sub: randomUUID(), password: PASSWORD, confirmed: true });
    assert.equal((await register(ALICE)).status, 409);
    assert.equal((await db.select().from(users)).length, 0);
  });

  test("DB に作れなかったら、Cognito のユーザーを消す", async () => {
    // Cognito への登録の間に、同じユーザー名で別の人が登録した場合
    const send = cognito.send;
    cognito.send = async (command) => {
      const result = await send(command);
      if (command.constructor.name === "SignUpCommand") {
        await db.insert(users).values({ name: "alice", email: "other@example.com", cognitoSub: randomUUID() });
      }
      return result;
    };
    try {
      assert.equal((await register(ALICE)).status, 409);
    } finally {
      cognito.send = send;
    }
    assert.equal(cognitoUsers.has(ALICE.email), false);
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
      assert.equal(cognitoUsers.size, 0);
    });
  }
});

describe("メールアドレスの確認", () => {
  test("確認するまではログインできず 403、確認するとログインできる", async () => {
    await register(ALICE);
    assert.equal((await login(ALICE)).status, 403);
    assert.equal((await confirm({ email: ALICE.email, code: CONFIRMATION_CODE })).status, 200);
    assert.equal((await login(ALICE)).status, 200);
  });

  test("確認コードの間違いと、登録していないメールアドレスは、どちらも同じ 400", async () => {
    await register(ALICE);
    const wrongCode = await confirm({ email: ALICE.email, code: "000000" });
    const unknownEmail = await confirm({ email: "unknown@example.com", code: CONFIRMATION_CODE });
    assert.equal(wrongCode.status, 400);
    assert.equal(unknownEmail.status, 400);
    assert.deepEqual(wrongCode.body, unknownEmail.body);
    assert.equal(cognitoUsers.get(ALICE.email).confirmed, false);
  });

  test("メールアドレスか確認コードを送らないと 400", async () => {
    assert.equal((await confirm({ email: ALICE.email })).status, 400);
    assert.equal((await confirm({ code: CONFIRMATION_CODE })).status, 400);
  });

  test("確認コードを送り直せる。メールアドレスを送らないと 400", async () => {
    await register(ALICE);
    assert.equal((await request("POST", "/auth/resend-code", { body: { email: ALICE.email } })).status, 200);
    assert.equal((await request("POST", "/auth/resend-code", { body: {} })).status, 400);
  });
});

describe("ログイン", () => {
  test("成功すると HttpOnly・SameSite=Lax の Cookie を発行し、Cognito のユーザー ID は返さない", async () => {
    const alice = await createUser("alice");
    const res = await login(ALICE);
    assert.equal(res.status, 200);
    assert.equal(res.body.id, alice.id);
    assert.equal("cognitoSub" in res.body, false);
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
    await createUser("alice");
    const wrongPassword = await login({ ...ALICE, password: "wrong-password" }); // テスト用のダミー secret-scan:allow
    const unknownEmail = await login({ ...ALICE, email: "unknown@example.com" });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
  });

  test("Cognito にはいるが DB にいないユーザーは 500 で、セッションを作らない", async () => {
    cognitoUsers.set(ALICE.email, { sub: randomUUID(), password: PASSWORD, confirmed: true });
    const res = await login(ALICE);
    assert.equal(res.status, 500);
    assert.equal(res.setCookie, undefined);
  });

  test("メールアドレスかパスワードを送らないと 400", async () => {
    assert.equal((await login({ email: ALICE.email })).status, 400);
    assert.equal((await login({ password: PASSWORD })).status, 400);
  });
});

describe("パスワードの再設定", () => {
  const forgot = (body) => request("POST", "/auth/forgot-password", { body });
  const reset = (body) => request("POST", "/auth/reset-password", { body });
  const NEW_PASSWORD = `${PASSWORD}-new`;

  test("確認コードで新しいパスワードにすると、古いパスワードではログインできず、新しいパスワードでできる", async () => {
    await createUser("alice");
    assert.equal((await forgot({ email: ALICE.email })).status, 200);
    const res = await reset({ email: ALICE.email, code: CONFIRMATION_CODE, password: NEW_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal((await login(ALICE)).status, 401);
    assert.equal((await login({ email: ALICE.email, password: NEW_PASSWORD })).status, 200);
  });

  test("再設定すると、そのユーザーのセッションはすべて消え、ほかのユーザーのセッションは残る", async () => {
    const alice = await createUser("alice");
    const bob = await createUser("bob");
    // メールアドレスの大文字・小文字が違っても、同じユーザーとして扱う
    await reset({ email: "Alice@Example.com", code: CONFIRMATION_CODE, password: NEW_PASSWORD });
    assert.equal((await alice.call("GET", "/auth/me")).status, 401);
    assert.equal((await bob.call("GET", "/auth/me")).status, 200);
  });

  test("登録していないメールアドレスと確認前のユーザーでも、送ったときと同じ 200", async () => {
    await register(ALICE);
    const sent = await forgot({ email: ALICE.email });
    const unknown = await forgot({ email: "nobody@example.com" });
    assert.deepEqual([sent.status, unknown.status], [200, 200]);
    assert.equal(sent.body, unknown.body);
  });

  test("確認コードの間違いと、登録していないメールアドレスは、どちらも同じ 400 で、パスワードは変わらない", async () => {
    await createUser("alice");
    const wrong = await reset({ email: ALICE.email, code: "000000", password: NEW_PASSWORD });
    const unknown = await reset({ email: "nobody@example.com", code: CONFIRMATION_CODE, password: NEW_PASSWORD });
    assert.deepEqual([wrong.status, unknown.status], [400, 400]);
    assert.equal(wrong.body, unknown.body);
    assert.equal((await login(ALICE)).status, 200);
  });

  test("新しいパスワードが 8 文字未満か、メールアドレス・確認コードを送らないと 400", async () => {
    await createUser("alice");
    assert.equal((await reset({ email: ALICE.email, code: CONFIRMATION_CODE, password: "short" })).status, 400);
    assert.equal((await reset({ email: ALICE.email, password: NEW_PASSWORD })).status, 400);
    assert.equal((await forgot({})).status, 400);
    assert.equal((await login(ALICE)).status, 200);
  });
});

describe("セッション", () => {
  test("GET /auth/me はログイン中のユーザーを返す", async () => {
    const alice = await createUser("alice");
    const res = await alice.call("GET", "/auth/me");
    assert.equal(res.status, 200);
    assert.equal(res.body.id, alice.id);
    assert.equal("cognitoSub" in res.body, false);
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
    await createUser("alice");
    const res = await loginFrom("http://evil.test");
    assert.equal(res.status, 403);
    assert.equal(res.setCookie, undefined);
  });

  test("自分のサイトからの書き込みと、Origin のない書き込みは通す", async () => {
    await createUser("alice");
    assert.equal((await loginFrom(process.env.APP_ORIGIN)).status, 200);
    assert.equal((await loginFrom(undefined)).status, 200);
  });

  test("読み取り（GET）は、ほかのサイトからでも通す", async () => {
    const res = await request("GET", "/health", { origin: "http://evil.test" });
    assert.equal(res.status, 200);
  });
});
