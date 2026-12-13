// テーブル定義（Drizzle ORM）。変更したら npm run db:generate でマイグレーションを作る
const {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  primaryKey,
  index,
  check,
} = require("drizzle-orm/pg-core");
const { sql } = require("drizzle-orm");

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 20 }).notNull().unique(),
  email: varchar("email", { length: 50 }).notNull().unique(),
  // Cognito のユーザー ID（sub）。パスワードはアプリでは持たず、Cognito で照合する（lib/cognito.js）
  cognitoSub: uuid("cognito_sub").notNull().unique(),
  // 画像は S3 のキー（例: users/<userId>/profile/<uuid>.jpg）。空なら UI の既定の画像
  profileImage: text("profile_image").notNull().default(""),
  coverImage: text("cover_image").notNull().default(""),
  isAdmin: boolean("is_admin").notNull().default(false),
  desc: varchar("desc", { length: 50 }),
  city: varchar("city", { length: 50 }),
  ...timestamps,
});

const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    desc: varchar("desc", { length: 200 }),
    // S3 のキー（例: posts/<userId>/<uuid>.png）
    img: text("img"),
    ...timestamps,
  },
  (t) => [index("posts_user_id_created_at_idx").on(t.userId, t.createdAt)],
);

// フォロー関係。followerId が followeeId をフォローしている
const follows = pgTable(
  "follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followeeId: uuid("followee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followeeId] }),
    index("follows_followee_id_idx").on(t.followeeId),
    check("follows_no_self_follow", sql`${t.followerId} <> ${t.followeeId}`),
  ],
);

// いいね。主キーで同じユーザーの二重いいねを防ぐ
const likes = pgTable(
  "likes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.postId] }),
    index("likes_post_id_idx").on(t.postId),
  ],
);

// ログインのセッション。Cookie には生のトークンを入れ、DB にはその SHA-256 だけを保存する
// （DB が漏れてもセッションを乗っ取られないようにするため）
const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

module.exports = { users, posts, follows, likes, sessions };
