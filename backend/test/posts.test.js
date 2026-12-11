const { createUser } = require("./helper");
const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { db } = require("../db");
const { posts, likes } = require("../db/schema");

let alice, bob;
beforeEach(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
});

const createPost = async (user, desc = "投稿") => (await user.call("POST", "/posts", { desc })).body;
const getPost = (user, id) => user.call("GET", `/posts/${id}`);

describe("作成", () => {
  test("本文だけでも画像だけでも作成できる", async () => {
    const withDesc = await alice.call("POST", "/posts", { desc: "本文" });
    assert.equal(withDesc.status, 200);
    assert.equal(withDesc.body.desc, "本文");
    assert.equal(withDesc.body.likeCount, 0);
    assert.equal(withDesc.body.likedByMe, false);
    const withImg = await alice.call("POST", "/posts", { img: "posts/a.jpg" });
    assert.equal(withImg.status, 200);
    assert.equal(withImg.body.img, "posts/a.jpg");
  });

  test("本文も画像もないと 400", async () => {
    assert.equal((await alice.call("POST", "/posts", { desc: "" })).status, 400);
  });

  test("本文に userId を入れても、投稿者はログイン中のユーザーになる", async () => {
    const res = await alice.call("POST", "/posts", { desc: "なりすまし", userId: bob.id });
    assert.equal(res.body.userId, alice.id);
  });
});

describe("更新・削除", () => {
  test("自分の投稿を更新できる。投稿者は変えられない", async () => {
    const post = await createPost(alice);
    const res = await alice.call("PUT", `/posts/${post.id}`, { desc: "更新後", userId: bob.id });
    assert.equal(res.status, 200);
    const updated = (await getPost(alice, post.id)).body;
    assert.equal(updated.desc, "更新後");
    assert.equal(updated.userId, alice.id);
  });

  test("自分の投稿を削除すると、いいねも消える", async () => {
    const post = await createPost(alice);
    await bob.call("PUT", `/posts/${post.id}/like`);
    assert.equal((await alice.call("DELETE", `/posts/${post.id}`)).status, 200);
    assert.equal((await getPost(alice, post.id)).status, 404);
    assert.equal((await db.select().from(likes)).length, 0);
  });

  test("ほかのユーザーの投稿は更新も削除もできない", async () => {
    const post = await createPost(bob, "bob の投稿");
    assert.equal((await alice.call("PUT", `/posts/${post.id}`, { desc: "改ざん" })).status, 403);
    assert.equal((await alice.call("DELETE", `/posts/${post.id}`)).status, 403);
    const [saved] = await db.select().from(posts);
    assert.equal(saved.desc, "bob の投稿");
  });
});

describe("いいね", () => {
  test("押すたびに、付ける・外すが切り替わる", async () => {
    const post = await createPost(bob);
    const like = () => alice.call("PUT", `/posts/${post.id}/like`);

    assert.equal((await like()).status, 200);
    const liked = (await getPost(alice, post.id)).body;
    assert.equal(liked.likeCount, 1);
    assert.equal(liked.likedByMe, true);

    assert.equal((await like()).status, 200);
    const unliked = (await getPost(alice, post.id)).body;
    assert.equal(unliked.likeCount, 0);
    assert.equal(unliked.likedByMe, false);
  });

  test("likedByMe は見ているユーザーごとに変わり、likeCount は全員の合計になる", async () => {
    const carol = await createUser("carol");
    const post = await createPost(bob);
    await alice.call("PUT", `/posts/${post.id}/like`);
    await carol.call("PUT", `/posts/${post.id}/like`);
    const seenByAlice = (await getPost(alice, post.id)).body;
    const seenByBob = (await getPost(bob, post.id)).body;
    assert.deepEqual([seenByAlice.likeCount, seenByAlice.likedByMe], [2, true]);
    assert.deepEqual([seenByBob.likeCount, seenByBob.likedByMe], [2, false]);
  });
});

describe("一覧", () => {
  test("タイムラインは自分とフォロー中のユーザーの投稿だけを、新しい順に返す", async () => {
    const carol = await createUser("carol");
    await alice.call("PUT", `/users/${bob.id}/follow`);
    await carol.call("PUT", `/users/${alice.id}/follow`); // フォローされているだけでは表示しない
    const first = await createPost(alice);
    const second = await createPost(bob);
    await createPost(carol);
    const third = await createPost(alice);

    const res = await alice.call("GET", "/posts/timeline");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.map((p) => p.id), [third.id, second.id, first.id]);
  });

  test("プロフィールは、そのユーザーの投稿だけを新しい順に返す", async () => {
    const first = await createPost(bob);
    await createPost(alice);
    const second = await createPost(bob);
    await alice.call("PUT", `/posts/${first.id}/like`);

    const res = await alice.call("GET", `/posts/profile/${bob.id}`);
    assert.deepEqual(res.body.map((p) => p.id), [second.id, first.id]);
    assert.deepEqual(res.body.map((p) => p.likedByMe), [false, true]);
  });
});

describe("存在しないか不正な ID は 404", () => {
  for (const [method, suffix] of [["GET", ""], ["PUT", ""], ["DELETE", ""], ["PUT", "/like"]]) {
    test(`${method} /posts/:id${suffix}`, async () => {
      for (const id of [randomUUID(), "invalid"]) {
        assert.equal((await alice.call(method, `/posts/${id}${suffix}`)).status, 404);
      }
    });
  }
});
