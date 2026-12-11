const { createUser } = require("./helper");
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

let alice;
beforeEach(async () => {
  alice = await createUser("alice");
});

const presign = (body) => alice.call("POST", "/upload/presign", body);

const prefixes = {
  post: (id) => `posts/${id}`,
  profile: (id) => `users/${id}/profile`,
  cover: (id) => `users/${id}/cover`,
};
for (const [kind, prefix] of Object.entries(prefixes)) {
  test(`${kind} のキーは、ログイン中のユーザーのフォルダになる`, async () => {
    // userId を送っても無視する
    const res = await presign({ contentType: "image/png", kind, userId: "other" });
    assert.equal(res.status, 200);
    assert.match(res.body.key, new RegExp(`^${prefix(alice.id)}/[0-9a-f-]{36}\\.png$`));
    assert.equal(res.body.fields.key, res.body.key);
  });
}

test("署名の条件で、キー・種類・5MB までのサイズ・60 秒の期限を縛る", async () => {
  const { key, fields } = (await presign({ contentType: "image/jpeg", kind: "post" })).body;
  assert.match(key, /\.jpg$/);
  const policy = JSON.parse(Buffer.from(fields.Policy, "base64").toString());
  const has = (condition) =>
    policy.conditions.some((c) => JSON.stringify(c) === JSON.stringify(condition));
  assert.ok(has({ bucket: "test-bucket" }));
  assert.ok(has({ key }));
  assert.ok(has(["eq", "$Content-Type", "image/jpeg"]));
  assert.ok(has(["content-length-range", 1, 5 * 1024 * 1024]));
  const secondsLeft = (new Date(policy.expiration) - Date.now()) / 1000;
  assert.ok(secondsLeft > 50 && secondsLeft <= 60, `期限まで ${secondsLeft} 秒`);
});

test("JPEG・PNG 以外は 400", async () => {
  for (const contentType of ["image/gif", "image/svg+xml", "text/html", undefined]) {
    assert.equal((await presign({ contentType, kind: "post" })).status, 400);
  }
});

test("kind が不正なら 400", async () => {
  for (const kind of ["other", "../post", undefined]) {
    assert.equal((await presign({ contentType: "image/png", kind })).status, 400);
  }
});
