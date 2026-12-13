const router = require("express").Router();
const { eq, or, sql, inArray } = require("drizzle-orm");
const { db } = require("../db");
const { users, sessions } = require("../db/schema");
const { publicUserColumns, pgCode } = require("../db/queries");
const {
  signUp,
  confirmSignUp,
  resendConfirmationCode,
  forgotPassword,
  confirmForgotPassword,
  authenticate,
  deleteCognitoUser,
} = require("../lib/cognito");
const { startSession, endSession, findSessionUser } = require("../lib/session");

const DUPLICATE = "そのユーザー名かメールアドレスはすでに使われています";
const INVALID_CODE = "確認コードが正しくないか、期限が切れています";
const TOO_MANY = "試行回数が多すぎます。時間をおいてもう一度お試しください";
const PASSWORD_LENGTH = "パスワードは 8〜72 文字で入力してください";
const validPassword = (password) => typeof password === "string" && password.length >= 8 && password.length <= 72;

// 入力の長さの検証（DB の列の長さと合わせる。パスワードの長さは Cognito のルール（8 文字以上）と合わせる）
const validateRegister = ({ name, email, password }) => {
  if (typeof name !== "string" || name.length < 3 || name.length > 20)
    return "ユーザー名は 3〜20 文字で入力してください";
  if (typeof email !== "string" || !email || email.length > 50)
    return "メールアドレスは 50 文字以内で入力してください";
  if (!validPassword(password)) return PASSWORD_LENGTH;
  return null;
};

// ユーザー登録。Cognito に登録し（確認コードがメールで届く）、DB にユーザーを作る。ログインはしない
// DB に作れなかったら Cognito のユーザーを消して、片方にだけユーザーがいる状態を残さない
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  const error = validateRegister({ name, email, password });
  if (error) return res.status(400).json(error);
  try {
    // Cognito に登録する前に、DB で重複を確かめる（Cognito に余分なユーザーを作らないため）
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.name, name), eq(users.email, email)));
    if (taken) return res.status(409).json(DUPLICATE);

    const cognitoSub = await signUp(email, password);
    try {
      await db.insert(users).values({ name, email, cognitoSub });
    } catch (err) {
      await deleteCognitoUser(cognitoSub);
      throw err;
    }
    return res.status(200).json("確認コードをメールで送りました");
  } catch (err) {
    // 同時に同じ名前で登録された（DB）、メールアドレスが Cognito に登録済み
    if (pgCode(err) === "23505" || err.name === "UsernameExistsException")
      return res.status(409).json(DUPLICATE);
    // Cognito のパスワードのルールなど（長さは上で確かめているので、ふつうは起きない）
    if (err.name === "InvalidPasswordException" || err.name === "InvalidParameterException")
      return res.status(400).json("メールアドレスかパスワードの形式が正しくありません");
    console.log(err);
    return res.status(500).json("登録に失敗しました");
  }
});

// メールアドレスの確認（登録時にメールで届いた確認コード）
router.post("/confirm", async (req, res) => {
  const { email, code } = req.body;
  if (typeof email !== "string" || !email || typeof code !== "string" || !code)
    return res.status(400).json("メールアドレスと確認コードを入力してください");
  try {
    await confirmSignUp(email, code);
    return res.status(200).json("メールアドレスを確認しました");
  } catch (err) {
    // ユーザーがいない場合も、コードの間違いと区別しない（登録済みのメールアドレスを探られないようにする）
    if (["CodeMismatchException", "ExpiredCodeException", "UserNotFoundException", "NotAuthorizedException"].includes(err.name))
      return res.status(400).json(INVALID_CODE);
    if (err.name === "LimitExceededException" || err.name === "TooManyFailedAttemptsException")
      return res.status(429).json(TOO_MANY);
    console.log(err);
    return res.status(500).json("確認に失敗しました");
  }
});

// 確認コードの再送
router.post("/resend-code", async (req, res) => {
  const { email } = req.body;
  if (typeof email !== "string" || !email) return res.status(400).json("メールアドレスを入力してください");
  try {
    await resendConfirmationCode(email);
    return res.status(200).json("確認コードを送り直しました");
  } catch (err) {
    if (err.name === "LimitExceededException") return res.status(429).json(TOO_MANY);
    console.log(err);
    return res.status(500).json("確認コードの再送に失敗しました");
  }
});

// パスワードの再設定。確認コードをメールで送る
// 登録していないメールアドレスでも同じ 200 を返す（登録済みのメールアドレスを探られないようにする）
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (typeof email !== "string" || !email) return res.status(400).json("メールアドレスを入力してください");
  try {
    await forgotPassword(email);
  } catch (err) {
    if (err.name === "LimitExceededException") return res.status(429).json(TOO_MANY);
    // ユーザーがいない、メールアドレスの確認がまだ（確認済みのメールアドレスにしか送れない）は、送ったことにする
    if (err.name !== "UserNotFoundException" && err.name !== "InvalidParameterException") {
      console.log(err);
      return res.status(500).json("確認コードの送信に失敗しました");
    }
  }
  return res.status(200).json("登録されているメールアドレスなら、確認コードを送りました");
});

// パスワードの再設定。確認コードと新しいパスワードを受け取る
// パスワードが漏れていた場合に備えて、そのユーザーのセッションをすべて消す（ほかの端末もログアウトさせる）
router.post("/reset-password", async (req, res) => {
  const { email, code, password } = req.body;
  if (typeof email !== "string" || !email || typeof code !== "string" || !code)
    return res.status(400).json("メールアドレスと確認コードを入力してください");
  if (!validPassword(password)) return res.status(400).json(PASSWORD_LENGTH);
  try {
    await confirmForgotPassword(email, code, password);
    // Cognito はメールアドレスの大文字・小文字を区別しないので、DB でも区別せずに探す
    await db
      .delete(sessions)
      .where(
        inArray(
          sessions.userId,
          db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = lower(${email})`),
        ),
      );
    return res.status(200).json("パスワードを再設定しました");
  } catch (err) {
    if (["CodeMismatchException", "ExpiredCodeException", "UserNotFoundException", "NotAuthorizedException"].includes(err.name))
      return res.status(400).json(INVALID_CODE);
    if (err.name === "InvalidPasswordException") return res.status(400).json(PASSWORD_LENGTH);
    if (err.name === "LimitExceededException" || err.name === "TooManyFailedAttemptsException")
      return res.status(429).json(TOO_MANY);
    console.log(err);
    return res.status(500).json("パスワードの再設定に失敗しました");
  }
});

// ログイン。Cognito でパスワードを照合し、成功したらセッションの Cookie を発行してユーザーを返す
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string")
    return res.status(400).json("メールアドレスとパスワードを入力してください");
  try {
    const cognitoSub = await authenticate(email, password);
    const [user] = await db.select(publicUserColumns).from(users).where(eq(users.cognitoSub, cognitoSub));
    // Cognito にはいるが DB にいない（登録の途中で失敗した、など）
    if (!user) throw new Error(`Cognito のユーザー ${cognitoSub} が DB にいません`);

    await startSession(res, user.id);
    return res.status(200).json(user);
  } catch (err) {
    // ユーザーがいない場合とパスワードが違う場合を区別しない（登録済みのメールアドレスを探られないようにする）
    if (err.name === "NotAuthorizedException" || err.name === "UserNotFoundException")
      return res.status(401).json("メールアドレスかパスワードが間違っています");
    // パスワードは合っているが、メールアドレスの確認がまだ
    if (err.name === "UserNotConfirmedException")
      return res.status(403).json("メールアドレスの確認がまだです。メールで届いた確認コードを入力してください");
    if (err.name === "TooManyRequestsException") return res.status(429).json(TOO_MANY);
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
