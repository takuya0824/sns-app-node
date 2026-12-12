const router = require("express").Router();
const { eq, and, sql } = require("drizzle-orm");
const { db } = require("../db");
const { users, follows } = require("../db/schema");
const { publicUserColumns, isUuid, pgCode } = require("../db/queries");
const { deleteUserImages, deleteAllUserImages } = require("../lib/s3");
const { deleteCognitoUser } = require("../lib/cognito");

// 本人が更新できる項目
const UPDATABLE_FIELDS = ["name", "desc", "city", "profileImage", "coverImage"];

// 権限の判定: ログイン中のユーザー本人、または管理者
const canEdit = (user, targetId) => user.id === targetId || user.isAdmin;

// ユーザー情報更新
router.put("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("ユーザーが見つかりません");
  if (!canEdit(req.user, req.params.id)) return res.status(403).json("権限がありません");
  const values = Object.fromEntries(
    UPDATABLE_FIELDS.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]),
  );
  if (Object.keys(values).length === 0) return res.status(400).json("更新する項目がありません");
  try {
    const [before] = await db
      .select({ profileImage: users.profileImage, coverImage: users.coverImage })
      .from(users)
      .where(eq(users.id, req.params.id));
    await db.update(users).set(values).where(eq(users.id, req.params.id));
    // 画像を変えたら、前の画像を消す
    if (before) {
      const replaced = ["profileImage", "coverImage"]
        .filter((key) => values[key] !== undefined && values[key] !== before[key])
        .map((key) => before[key]);
      await deleteUserImages(req.params.id, replaced);
    }
    return res.status(200).json("ユーザー情報が更新されました");
  } catch (err) {
    if (pgCode(err) === "23505") return res.status(409).json("そのユーザー名はすでに使われています");
    console.log(err);
    return res.status(500).json(err);
  }
});

// ユーザー情報削除（投稿・フォロー・いいねは外部キーの ON DELETE CASCADE で消える。Cognito のユーザーと S3 の画像も消す）
// Cognito を先に消す。DB の削除で失敗しても、もう一度呼べば続きから消せる（Cognito にいなければ飛ばす）
// 逆の順だと、Cognito の削除で失敗したときにユーザーが Cognito にだけ残り、同じメールアドレスで登録し直せなくなる
router.delete("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("ユーザーが見つかりません");
  if (!canEdit(req.user, req.params.id)) return res.status(403).json("権限がありません");
  try {
    const [user] = await db.select({ cognitoSub: users.cognitoSub }).from(users).where(eq(users.id, req.params.id));
    if (user) await deleteCognitoUser(user.cognitoSub);
    await db.delete(users).where(eq(users.id, req.params.id));
    await deleteAllUserImages(req.params.id);
    return res.status(200).json("ユーザー情報が削除されました");
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// ユーザー情報取得（?userId= か ?username=）
// フォロー数・フォロワー数と、ログイン中のユーザーがフォロー中かを付ける
router.get("/", async (req, res) => {
  const { userId, username } = req.query;
  if (userId && !isUuid(userId)) return res.status(404).json("ユーザーが見つかりません");
  try {
    const viewer = req.user.id;
    const [user] = await db
      .select({
        ...publicUserColumns,
        followerCount: sql`(select count(*) from ${follows} where ${follows.followeeId} = ${users.id})`.mapWith(Number),
        followingCount: sql`(select count(*) from ${follows} where ${follows.followerId} = ${users.id})`.mapWith(Number),
        isFollowing: sql`exists(select 1 from ${follows} where ${follows.followeeId} = ${users.id} and ${follows.followerId} = ${viewer})`.mapWith(Boolean),
      })
      .from(users)
      .where(userId ? eq(users.id, userId) : eq(users.name, username ?? ""));
    if (!user) return res.status(404).json("ユーザーが見つかりません");
    return res.status(200).json(user);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// 全ユーザー取得
router.get("/all", async (req, res) => {
  try {
    const all = await db.select(publicUserColumns).from(users).orderBy(users.createdAt);
    return res.status(200).json(all);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// ユーザーのフォロー（ログイン中のユーザーが :id をフォローする）
router.put("/:id/follow", async (req, res) => {
  const followerId = req.user.id;
  const followeeId = req.params.id;
  if (!isUuid(followeeId)) return res.status(404).json("ユーザーが見つかりません");
  if (followerId === followeeId) return res.status(403).json("自分自身をフォローすることはできません");
  try {
    const inserted = await db
      .insert(follows)
      .values({ followerId, followeeId })
      .onConflictDoNothing()
      .returning();
    if (inserted.length === 0) return res.status(403).json("すでにフォローしています");
    return res.status(200).json("フォローしました");
  } catch (err) {
    // 23503: 外部キー違反（どちらかのユーザーが存在しない）
    if (pgCode(err) === "23503") return res.status(404).json("ユーザーが見つかりません");
    console.log(err);
    return res.status(500).json(err);
  }
});

// ユーザーのフォロー解除
router.put("/:id/unfollow", async (req, res) => {
  const followerId = req.user.id;
  const followeeId = req.params.id;
  if (!isUuid(followeeId)) return res.status(404).json("ユーザーが見つかりません");
  if (followerId === followeeId) return res.status(403).json("自分自身をフォロー解除することはできません");
  try {
    const deleted = await db
      .delete(follows)
      .where(and(eq(follows.followerId, followerId), eq(follows.followeeId, followeeId)))
      .returning();
    if (deleted.length === 0) return res.status(403).json("すでにフォロー解除しています");
    return res.status(200).json("フォロー解除しました");
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// フォローしているユーザー一覧取得
router.get("/:id/friends", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("ユーザーが見つかりません");
  try {
    const friends = await db
      .select(publicUserColumns)
      .from(follows)
      .innerJoin(users, eq(users.id, follows.followeeId))
      .where(eq(follows.followerId, req.params.id))
      .orderBy(follows.createdAt);
    return res.status(200).json(friends);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

module.exports = router;
