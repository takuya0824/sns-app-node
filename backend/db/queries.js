// 複数のルートで使うクエリ
const { sql, getTableColumns, eq, desc, inArray, or } = require("drizzle-orm");
const { db } = require("./index");
const { users, posts, follows, likes } = require("./schema");

// API で返すユーザーの列（passwordHash と updatedAt は返さない）
const { passwordHash, updatedAt, ...publicUserColumns } = getTableColumns(users);

// UUID として正しいか（不正な ID を DB に渡すと 500 になるので、先に 404 / 400 にする）
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value) => typeof value === "string" && UUID_RE.test(value);

// 投稿の一覧。いいね数と、viewerId のユーザーがいいね済みかを付ける。新しい順
const findPosts = async (where, viewerId) => {
  const viewer = isUuid(viewerId) ? viewerId : null;
  return db
    .select({
      ...getTableColumns(posts),
      likeCount: sql`(select count(*) from ${likes} where ${likes.postId} = ${posts.id})`.mapWith(Number),
      likedByMe: viewer
        ? sql`exists(select 1 from ${likes} where ${likes.postId} = ${posts.id} and ${likes.userId} = ${viewer})`.mapWith(Boolean)
        : sql`false`.mapWith(Boolean),
    })
    .from(posts)
    .where(where)
    .orderBy(desc(posts.createdAt));
};

// userId 本人と、userId がフォローしているユーザーの投稿
const timelineWhere = (userId) =>
  or(
    eq(posts.userId, userId),
    inArray(
      posts.userId,
      db.select({ id: follows.followeeId }).from(follows).where(eq(follows.followerId, userId)),
    ),
  );

// PostgreSQL のエラーコード（Drizzle は元のエラーを cause に入れる）
// 23505: 一意制約違反、23503: 外部キー違反
const pgCode = (err) => err?.cause?.code ?? err?.code;

module.exports = { publicUserColumns, isUuid, findPosts, timelineWhere, pgCode };
