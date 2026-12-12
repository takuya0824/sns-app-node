const { createUser, s3Objects } = require("./helper");
const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { s3 } = require("../lib/s3");

let alice, bob;
beforeEach(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
});

// バケットに画像を置く（アップロードした状態にする）
const put = (...keys) => keys.forEach((key) => s3Objects.add(key));
const remaining = () => [...s3Objects].sort();

describe("投稿", () => {
  test("投稿を削除すると、その画像も消える", async () => {
    put(`posts/${alice.id}/a.jpg`, `posts/${alice.id}/b.jpg`);
    const post = (await alice.call("POST", "/posts", { img: `posts/${alice.id}/a.jpg` })).body;
    assert.equal((await alice.call("DELETE", `/posts/${post.id}`)).status, 200);
    assert.deepEqual(remaining(), [`posts/${alice.id}/b.jpg`]);
  });

  test("画像を差し替えると前の画像が消え、本文だけの更新では消えない", async () => {
    put(`posts/${alice.id}/a.jpg`, `posts/${alice.id}/b.jpg`);
    const post = (await alice.call("POST", "/posts", { img: `posts/${alice.id}/a.jpg` })).body;
    await alice.call("PUT", `/posts/${post.id}`, { desc: "本文だけ" });
    assert.equal(s3Objects.size, 2);
    await alice.call("PUT", `/posts/${post.id}`, { img: `posts/${alice.id}/b.jpg` });
    assert.deepEqual(remaining(), [`posts/${alice.id}/b.jpg`]);
  });

  test("他人の画像のキーを登録した投稿を削除しても、他人の画像は消えない", async () => {
    put(`posts/${bob.id}/b.jpg`, `users/${bob.id}/profile/p.jpg`);
    for (const img of [`posts/${bob.id}/b.jpg`, `users/${bob.id}/profile/p.jpg`]) {
      const post = (await alice.call("POST", "/posts", { img })).body;
      assert.equal((await alice.call("DELETE", `/posts/${post.id}`)).status, 200);
    }
    assert.equal(s3Objects.size, 2);
  });
});

describe("ユーザー", () => {
  test("プロフィール画像・カバー画像を変えると、前の画像が消える", async () => {
    const [p1, p2, c1, c2] = ["profile/1", "profile/2", "cover/1", "cover/2"].map((k) => `users/${alice.id}/${k}.jpg`);
    put(p1, p2, c1, c2);
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: p1, coverImage: c1 });
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: p2, city: "東京" });
    assert.deepEqual(remaining(), [c1, c2, p2].sort());
    await alice.call("PUT", `/users/${alice.id}`, { coverImage: c2 });
    assert.deepEqual(remaining(), [c2, p2].sort());
  });

  test("同じ画像のまま更新しても消えない", async () => {
    const p1 = `users/${alice.id}/profile/1.jpg`;
    put(p1);
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: p1 });
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: p1, desc: "自己紹介" });
    assert.deepEqual(remaining(), [p1]);
  });

  test("他人の画像のキーを登録してから変えても、他人の画像は消えない", async () => {
    const bobImage = `users/${bob.id}/profile/1.jpg`;
    put(bobImage);
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: bobImage });
    await alice.call("PUT", `/users/${alice.id}`, { profileImage: "" });
    assert.deepEqual(remaining(), [bobImage]);
  });

  test("ユーザーを削除すると、投稿に使っていない画像も含めて、そのユーザーの画像がすべて消える", async () => {
    const bobImages = [`users/${bob.id}/profile/1.jpg`, `posts/${bob.id}/1.jpg`];
    put(`users/${alice.id}/profile/1.jpg`, `users/${alice.id}/cover/1.jpg`, `posts/${alice.id}/unused.jpg`, ...bobImages);
    assert.equal((await alice.call("DELETE", `/users/${alice.id}`)).status, 200);
    assert.deepEqual(remaining(), bobImages.sort());
  });
});

test("S3 の削除に失敗しても、投稿やユーザーの削除は成功する", async (t) => {
  t.mock.method(s3, "send", async () => {
    throw new Error("S3 に接続できない");
  });
  t.mock.method(console, "log", () => {});
  const post = (await alice.call("POST", "/posts", { img: `posts/${alice.id}/a.jpg` })).body;
  assert.equal((await alice.call("DELETE", `/posts/${post.id}`)).status, 200);
  assert.equal((await alice.call("DELETE", `/users/${alice.id}`)).status, 200);
  assert.equal(console.log.mock.callCount(), 3); // 投稿の画像の削除と、2 つのフォルダの一覧の取得
});
