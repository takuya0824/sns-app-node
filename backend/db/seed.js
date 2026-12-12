// ローカル開発用の初期データ（npm run db:seed）
// DB と Cognito のユーザーを全部消してから入れ直す。接続先が localhost の DB と、ローカル用のユーザープールのときだけ動く
// Cognito の操作には AWS CLI と同じ認証情報（~/.aws/credentials）を使う
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { sql } = require("drizzle-orm");
const {
  DescribeUserPoolCommand,
  ListUsersCommand,
  AdminDeleteUserCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
} = require("@aws-sdk/client-cognito-identity-provider");
const { db, pool } = require("./index");
const { users, posts, follows, likes, sessions } = require("./schema");
const { cognito } = require("../lib/cognito");

const host = new URL(process.env.DATABASE_URL).hostname;
if (!["localhost", "127.0.0.1"].includes(host)) {
  console.error(`DATABASE_URL が localhost ではないので中止します（${host}）`);
  process.exit(1);
}

const UserPoolId = process.env.COGNITO_USER_POOL_ID;
const PASSWORD = "password123";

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

// ユーザープールのユーザーを全部消す
const deleteAllCognitoUsers = async () => {
  for (;;) {
    // 消しながら一覧するので、いつも先頭から取る
    const { Users } = await cognito.send(new ListUsersCommand({ UserPoolId }));
    if (Users.length === 0) return;
    for (const { Username } of Users) {
      await cognito.send(new AdminDeleteUserCommand({ UserPoolId, Username }));
    }
  }
};

// メールアドレス確認済み・パスワード確定のユーザーを作り、Cognito のユーザー ID（sub）を返す
const createCognitoUser = async (email) => {
  const { User } = await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId,
      Username: email,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
      ],
      MessageAction: "SUPPRESS", // 仮パスワードのメールを送らない
    }),
  );
  await cognito.send(new AdminSetUserPasswordCommand({ UserPoolId, Username: email, Password: PASSWORD, Permanent: true }));
  return User.Attributes.find((attr) => attr.Name === "sub").Value;
};

async function main() {
  // AWS 環境のユーザーを消さないように、ローカル用のユーザープール（infra/cognito-local/）だけで動かす
  const { UserPool } = await cognito.send(new DescribeUserPoolCommand({ UserPoolId }));
  if (!UserPool.Name.endsWith("-local")) {
    throw new Error(`ローカル用のユーザープールではないので中止します（${UserPool.Name}）`);
  }

  await deleteAllCognitoUsers();
  const seedUsers = [];
  for (const u of SEED_USERS) {
    const email = `${u.name.toLowerCase()}@example.com`;
    seedUsers.push({ ...u, email, cognitoSub: await createCognitoUser(email) });
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`truncate ${sessions}, ${likes}, ${follows}, ${posts}, ${users}`);
    const insertedUsers = await tx
      .insert(users)
      .values(
        seedUsers.map((u) => ({
          ...u,
          profileImage: `users/${u.id}/profile/seed.jpeg`,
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
  console.log(`seeded: ${SEED_USERS.length} users, ${SEED_POSTS.length} posts（ログイン: shincode@example.com / ${PASSWORD}）`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
