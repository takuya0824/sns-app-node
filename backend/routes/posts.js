const router = require("express").Router();
const { eq, and } = require("drizzle-orm");
const { db } = require("../db");
const { posts, likes } = require("../db/schema");
const { isUuid, findPosts, timelineWhere, pgCode } = require("../db/queries");
const { deleteUserImages } = require("../lib/s3");

// 投稿で更新できる項目
const UPDATABLE_FIELDS = ["desc", "img"];

// 投稿作成（投稿者はログイン中のユーザー）
router.post("/", async (req, res) => {
  const { desc, img } = req.body;
  const userId = req.user.id;
  if (!desc && !img) return res.status(400).json("本文か画像を入れてください");
  try {
    const [savedPost] = await db.insert(posts).values({ userId, desc, img }).returning();
    return res.status(200).json({ ...savedPost, likeCount: 0, likedByMe: false });
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// 投稿更新
router.put("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("投稿が見つかりません");
  try {
    const [post] = await db.select().from(posts).where(eq(posts.id, req.params.id));
    if (!post) return res.status(404).json("投稿が見つかりません");
    if (post.userId !== req.user.id)
      return res.status(403).json("自分以外の投稿を更新することはできません");
    const values = Object.fromEntries(
      UPDATABLE_FIELDS.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]),
    );
    if (Object.keys(values).length > 0)
      await db.update(posts).set(values).where(eq(posts.id, post.id));
    // 画像を差し替えたら、前の画像を消す
    if (values.img !== undefined && values.img !== post.img) await deleteUserImages(post.userId, [post.img]);
    return res.status(200).json("投稿が更新されました");
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// 投稿削除（いいねは ON DELETE CASCADE で消える。S3 の画像も消す）
router.delete("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("投稿が見つかりません");
  try {
    const [post] = await db.select().from(posts).where(eq(posts.id, req.params.id));
    if (!post) return res.status(404).json("投稿が見つかりません");
    if (post.userId !== req.user.id)
      return res.status(403).json("自分以外の投稿を削除することはできません");
    await db.delete(posts).where(eq(posts.id, post.id));
    await deleteUserImages(post.userId, [post.img]);
    return res.status(200).json("投稿が削除されました");
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// プロフィール専用タイムライン取得（いいね状態はログイン中のユーザーのもの）
router.get("/profile/:userId", async (req, res) => {
  if (!isUuid(req.params.userId)) return res.status(404).json("ユーザーが見つかりません");
  try {
    const userPosts = await findPosts(eq(posts.userId, req.params.userId), req.user.id);
    return res.status(200).json(userPosts);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// タイムライン取得（ログイン中のユーザーと、フォロー中のユーザーの投稿）
router.get("/timeline", async (req, res) => {
  try {
    const timeline = await findPosts(timelineWhere(req.user.id), req.user.id);
    return res.status(200).json(timeline);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// 投稿詳細取得
router.get("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json("投稿が見つかりません");
  try {
    const [post] = await findPosts(eq(posts.id, req.params.id), req.user.id);
    if (!post) return res.status(404).json("投稿が見つかりません");
    return res.status(200).json(post);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

// いいねボタン押下（いいね済みなら解除、まだなら追加）
router.put("/:id/like", async (req, res) => {
  const userId = req.user.id;
  const postId = req.params.id;
  if (!isUuid(postId)) return res.status(404).json("投稿が見つかりません");
  try {
    const removed = await db
      .delete(likes)
      .where(and(eq(likes.userId, userId), eq(likes.postId, postId)))
      .returning();
    if (removed.length > 0) return res.status(200).json("投稿のいいねを解除しました");
    await db.insert(likes).values({ userId, postId }).onConflictDoNothing();
    return res.status(200).json("投稿にいいねしました");
  } catch (err) {
    if (pgCode(err) === "23503") return res.status(404).json("投稿が見つかりません");
    console.log(err);
    return res.status(500).json(err);
  }
});

module.exports = router;
