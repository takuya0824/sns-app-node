const { request, createUser, cognitoUsers } = require("./helper");
const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { eq } = require("drizzle-orm");
const { db } = require("../db");
const { users, posts, follows, likes, sessions } = require("../db/schema");

let alice, bob;
beforeEach(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
});

const findUser = async (id) => (await db.select().from(users).where(eq(users.id, id)))[0];

describe("取得", () => {
  test("ID でもユーザー名でも取得できる", async () => {
    assert.equal((await alice.call("GET", `/users?userId=${bob.id}`)).body.name, "bob");
    assert.equal((await alice.call("GET", "/users?username=bob")).body.id, bob.id);
  });

  test("パスワードのハッシュは返さない", async () => {
    await alice.call("PUT", `/users/${bob.id}/follow`);
    const one = await alice.call("GET", `/users?userId=${bob.id}`);
    const all = await alice.call("GET", "/users/all");
    const friends = await alice.call("GET", `/users/${alice.id}/friends`);
    assert.equal(all.body.length, 2);
    assert.equal(friends.body.length, 1);
    for (const user of [one.body, ...all.body, ...friends.body]) {
      assert.equal("cognitoSub" in user, false);
    }
  });

  test("存在しないか不正な ID・ユーザー名は 404", async () => {
    assert.equal((await alice.call("GET", `/users?userId=${randomUUID()}`)).status, 404);
    assert.equal((await alice.call("GET", "/users?userId=invalid")).status, 404);
    assert.equal((await alice.call("GET", "/users?username=unknown")).status, 404);
    assert.equal((await alice.call("GET", "/users")).status, 404);
  });
});

describe("更新", () => {
  test("自分のプロフィールを更新できる", async () => {
    const values = { name: "alice2", desc: "自己紹介", city: "東京", profileImage: "p.jpg", coverImage: "c.jpg" };
    assert.equal((await alice.call("PUT", `/users/${alice.id}`, values)).status, 200);
    const { name, desc, city, profileImage, coverImage } = await findUser(alice.id);
    assert.deepEqual({ name, desc, city, profileImage, coverImage }, values);
  });

  test("許可していない項目（isAdmin・email・cognitoSub）は無視する", async () => {
    const before = await findUser(alice.id);
    const body = { city: "東京", isAdmin: true, email: "new@example.com", cognitoSub: randomUUID() };
    assert.equal((await alice.call("PUT", `/users/${alice.id}`, body)).status, 200);
    const after = await findUser(alice.id);
    assert.equal(after.city, "東京");
    assert.equal(after.isAdmin, false);
    assert.equal(after.email, before.email);
    assert.equal(after.cognitoSub, before.cognitoSub);
  });

  test("更新できる項目が 1 つもないと 400", async () => {
    assert.equal((await alice.call("PUT", `/users/${alice.id}`, { isAdmin: true })).status, 400);
  });

  test("ほかのユーザーは更新できない（本文に userId や isAdmin を入れても同じ）", async () => {
    const body = { city: "東京", userId: bob.id, isAdmin: true };
    assert.equal((await alice.call("PUT", `/users/${bob.id}`, body)).status, 403);
    assert.equal((await findUser(bob.id)).city, null);
  });

  test("管理者はほかのユーザーを更新できる", async () => {
    const admin = await createUser("admin", { isAdmin: true });
    assert.equal((await admin.call("PUT", `/users/${bob.id}`, { city: "東京" })).status, 200);
    assert.equal((await findUser(bob.id)).city, "東京");
  });

  test("使われているユーザー名には変えられない", async () => {
    assert.equal((await alice.call("PUT", `/users/${alice.id}`, { name: "bob" })).status, 409);
  });
});

describe("削除", () => {
  test("自分を削除すると、投稿・フォロー・いいね・セッションも消える", async () => {
    const post = (await alice.call("POST", "/posts", { desc: "投稿" })).body;
    const bobPost = (await bob.call("POST", "/posts", { desc: "bob の投稿" })).body;
    await alice.call("PUT", `/users/${bob.id}/follow`);
    await bob.call("PUT", `/users/${alice.id}/follow`);
    await bob.call("PUT", `/posts/${post.id}/like`);
    await alice.call("PUT", `/posts/${bobPost.id}/like`);

    assert.equal((await alice.call("DELETE", `/users/${alice.id}`)).status, 200);
    assert.equal((await alice.call("GET", "/auth/me")).status, 401);
    assert.deepEqual((await db.select().from(users)).map((u) => u.id), [bob.id]);
    assert.deepEqual((await db.select().from(posts)).map((p) => p.id), [bobPost.id]);
    assert.deepEqual((await db.select().from(sessions)).map((s) => s.userId), [bob.id]);
    assert.equal((await db.select().from(follows)).length, 0);
    assert.equal((await db.select().from(likes)).length, 0);
    assert.deepEqual([...cognitoUsers.keys()], ["bob@example.com"]);
  });

  test("Cognito にすでにいなくても、DB のユーザーは消せる（途中で失敗した削除のやり直し）", async () => {
    cognitoUsers.delete("alice@example.com");
    assert.equal((await alice.call("DELETE", `/users/${alice.id}`)).status, 200);
    assert.equal(await findUser(alice.id), undefined);
  });

  test("ほかのユーザーは削除できない", async () => {
    assert.equal((await alice.call("DELETE", `/users/${bob.id}`)).status, 403);
    assert.ok(await findUser(bob.id));
    assert.ok(cognitoUsers.has("bob@example.com"));
  });

  test("管理者はほかのユーザーを削除できる", async () => {
    const admin = await createUser("admin", { isAdmin: true });
    assert.equal((await admin.call("DELETE", `/users/${bob.id}`)).status, 200);
    assert.equal(await findUser(bob.id), undefined);
    assert.equal(cognitoUsers.has("bob@example.com"), false);
  });
});

describe("フォロー", () => {
  test("フォローすると、人数とフォロー中かどうかに反映される", async () => {
    assert.equal((await alice.call("PUT", `/users/${bob.id}/follow`)).status, 200);

    const seenByAlice = (await alice.call("GET", `/users?userId=${bob.id}`)).body;
    assert.equal(seenByAlice.followerCount, 1);
    assert.equal(seenByAlice.followingCount, 0);
    assert.equal(seenByAlice.isFollowing, true);

    // フォローは一方向
    const seenByBob = (await bob.call("GET", `/users?userId=${alice.id}`)).body;
    assert.equal(seenByBob.followerCount, 0);
    assert.equal(seenByBob.followingCount, 1);
    assert.equal(seenByBob.isFollowing, false);
  });

  test("friends はフォロー中のユーザーを返す", async () => {
    await alice.call("PUT", `/users/${bob.id}/follow`);
    const friends = (await alice.call("GET", `/users/${alice.id}/friends`)).body;
    assert.deepEqual(friends.map((f) => f.id), [bob.id]);
    assert.deepEqual((await alice.call("GET", `/users/${bob.id}/friends`)).body, []);
  });

  test("解除できる", async () => {
    await alice.call("PUT", `/users/${bob.id}/follow`);
    assert.equal((await alice.call("PUT", `/users/${bob.id}/unfollow`)).status, 200);
    assert.equal((await alice.call("GET", `/users?userId=${bob.id}`)).body.isFollowing, false);
  });

  test("二重のフォロー・フォローしていない相手の解除・自分自身は 403", async () => {
    assert.equal((await alice.call("PUT", `/users/${bob.id}/unfollow`)).status, 403);
    await alice.call("PUT", `/users/${bob.id}/follow`);
    assert.equal((await alice.call("PUT", `/users/${bob.id}/follow`)).status, 403);
    assert.equal((await alice.call("PUT", `/users/${alice.id}/follow`)).status, 403);
    assert.equal((await alice.call("PUT", `/users/${alice.id}/unfollow`)).status, 403);
  });

  test("存在しないか不正な ID は 404", async () => {
    assert.equal((await alice.call("PUT", `/users/${randomUUID()}/follow`)).status, 404);
    assert.equal((await alice.call("PUT", "/users/invalid/follow")).status, 404);
  });

  test("本文の userId ではなく、ログイン中のユーザーがフォローする", async () => {
    const carol = await createUser("carol");
    await alice.call("PUT", `/users/${bob.id}/follow`, { userId: carol.id });
    const [follow] = await db.select().from(follows);
    assert.equal(follow.followerId, alice.id);
  });
});

test("未ログインでは更新・削除・フォローできない", async () => {
  assert.equal((await request("PUT", `/users/${bob.id}`, { body: { city: "東京" } })).status, 401);
  assert.equal((await request("DELETE", `/users/${bob.id}`)).status, 401);
  assert.equal((await request("PUT", `/users/${bob.id}/follow`)).status, 401);
});
