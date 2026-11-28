// ローカル開発用の初期データ（npm run db:seed）
// 既存のデータを全部消してから入れ直す。接続先が localhost のときだけ動く
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { sql } = require("drizzle-orm");
const { db, pool } = require("./index");
const { users, posts, follows, likes, sessions } = require("./schema");
const { hashPassword } = require("../lib/password");

const host = new URL(process.env.DATABASE_URL).hostname;
if (!["localhost", "127.0.0.1"].includes(host)) {
  console.error(`DATABASE_URL が localhost ではないので中止します（${host}）`);
  process.exit(1);
}

// パスワードはすべて password123
// ID は固定。画像は backend/seed/s3/ に S3 と同じキーで置いてあり、LocalStack が起動時に入れる
// （LocalStack を再起動して画像が入り直しても、DB のキーと食い違わないようにするため）
const SEED_USERS = [
  { id: "a461adca-3dac-4a5e-99a3-75d603810f04", name: "ShinCode", city: "東京" },
  { id: "d8c644da-f942-485e-a0cd-b9ca2a1a4cc7", name: "Yamaki", city: "大阪" },
  { id: "f64784d2-243d-4362-83d5-181c61d6e982", name: "Koga", city: "福岡" },
  { id: "bf880348-b2be-4a9a-a8ec-63d07acd7a9f", name: "Matukubo", city: "札幌" },
  { id: "a0826085-b39e-4563-80fc-af563ca253ab", name: "Kikukawa", city: "名古屋" },
];
const SEED_POSTS = [
  { author: 0, desc: "コツコツの積み重ねが大事。", minutesAgo: 5 },
  { author: 1, desc: "MERNスタックが楽しすぎる", minutesAgo: 2 },
  { author: 2, desc: "ShinCodeさんの解説が分かりやすい。", minutesAgo: 10 },
  { author: 3, desc: null, minutesAgo: 1 },
  { author: 4, desc: "定期的に散歩した方が生産性が上がる。", minutesAgo: 1 },
];
// [フォローする側, される側]（SEED_USERS の添字）
const SEED_FOLLOWS = [[0, 1], [0, 2], [1, 0], [2, 0], [3, 0], [4, 0], [1, 2]];
// [いいねしたユーザー, 投稿]（添字）
const SEED_LIKES = [[1, 0], [2, 0], [0, 1], [0, 2], [3, 2], [4, 2], [0, 4]];

async function main() {
  const passwordHash = await hashPassword("password123");
  await db.transaction(async (tx) => {
    await tx.execute(sql`truncate ${sessions}, ${likes}, ${follows}, ${posts}, ${users}`);
    const insertedUsers = await tx
      .insert(users)
      .values(
        SEED_USERS.map((u) => ({
          ...u,
          profileImage: `users/${u.id}/profile/seed.jpeg`,
          email: `${u.name.toLowerCase()}@example.com`,
          passwordHash,
          desc: `${u.name} です。よろしくお願いします。`,
        })),
      )
      .returning({ id: users.id });
    const userId = (i) => insertedUsers[i].id;

    const now = Date.now();
    const insertedPosts = await tx
      .insert(posts)
      .values(
        SEED_POSTS.map((p) => ({
          userId: userId(p.author),
          desc: p.desc,
          img: `posts/${userId(p.author)}/seed.jpeg`,
          createdAt: new Date(now - p.minutesAgo * 60 * 1000),
        })),
      )
      .returning({ id: posts.id });

    await tx.insert(follows).values(
      SEED_FOLLOWS.map(([a, b]) => ({ followerId: userId(a), followeeId: userId(b) })),
    );
    await tx.insert(likes).values(
      SEED_LIKES.map(([u, p]) => ({ userId: userId(u), postId: insertedPosts[p].id })),
    );
  });
  console.log(`seeded: ${SEED_USERS.length} users, ${SEED_POSTS.length} posts（ログイン: shincode@example.com / password123）`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
