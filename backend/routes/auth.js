const router = require("express").Router();
const { eq } = require("drizzle-orm");
const { db } = require("../db");
const { users } = require("../db/schema");
const { publicUserColumns, pgCode } = require("../db/queries");
const { hashPassword, verifyPassword } = require("../lib/password");
const { startSession, endSession, findSessionUser } = require("../lib/session");

// 入力の長さの検証（DB の列の長さと合わせる）
const validateRegister = ({ name, email, password }) => {
  if (typeof name !== "string" || name.length < 3 || name.length > 20)
    return "ユーザー名は 3〜20 文字で入力してください";
  if (typeof email !== "string" || !email || email.length > 50)
    return "メールアドレスは 50 文字以内で入力してください";
  if (typeof password !== "string" || password.length < 8 || password.length > 72)
    return "パスワードは 8〜72 文字で入力してください";
  return null;
};

// ユーザー登録（ログインはしない。フロントは登録後にログイン画面へ移る）
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  const error = validateRegister({ name, email, password });
  if (error) return res.status(400).json(error);
  try {
    const [user] = await db
      .insert(users)
      .values({ name, email, passwordHash: await hashPassword(password) })
      .returning(publicUserColumns);
    return res.status(200).json(user);
  } catch (err) {
    if (pgCode(err) === "23505")
      return res.status(409).json("そのユーザー名かメールアドレスはすでに使われています");
    console.log(err);
    return res.status(500).json("登録に失敗しました");
  }
});

// ログイン。成功したらセッションの Cookie を発行し、ユーザー（パスワードを除く）を返す
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string")
    return res.status(400).json("メールアドレスとパスワードを入力してください");
  try {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    // ユーザーがいない場合とパスワードが違う場合を区別しない（登録済みのメールアドレスを探られないようにする）
    if (!user || !(await verifyPassword(password, user.passwordHash)))
      return res.status(401).json("メールアドレスかパスワードが間違っています");

    await startSession(res, user.id);
    const { passwordHash, ...other } = user;
    return res.status(200).json(other);
  } catch (err) {
    console.log(err);
    return res.status(500).json("ログインに失敗しました");
  }
});

// ログアウト
router.post("/logout", async (req, res) => {
  try {
    await endSession(req, res);
    return res.status(200).json("ログアウトしました");
  } catch (err) {
    console.log(err);
    return res.status(500).json("ログアウトに失敗しました");
  }
});

// ログイン中のユーザー（フロントは起動時にこれでログイン状態を確かめる）
router.get("/me", async (req, res) => {
  try {
    const user = await findSessionUser(req);
    if (!user) return res.status(401).json("ログインしてください");
    return res.status(200).json(user);
  } catch (err) {
    console.log(err);
    return res.status(500).json(err);
  }
});

module.exports = router;
