// Cookie のセッション
// - Cookie（SESSION_COOKIE）にはランダムなトークンを入れ、DB の sessions には SHA-256 だけを保存する
// - HttpOnly なので JavaScript からは読めない。SameSite=Lax で、他のサイトからの POST などには付かない
const crypto = require("crypto");
const { eq, and, gt, lt } = require("drizzle-orm");
const { db } = require("../db");
const { users, sessions } = require("../db/schema");
const { publicUserColumns } = require("../db/queries");

const SESSION_COOKIE = "sid";
const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  // AWS は HTTPS なので Secure を付ける（ローカルの http では付けると Cookie が保存されない）
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

// セッションを作り、Cookie に入れる（ログイン時）
const startSession = async (res, userId) => {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  // ついでに期限切れのセッションを掃除する
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS });
};

// セッションを消し、Cookie も消す（ログアウト時）
const endSession = async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  res.clearCookie(SESSION_COOKIE, cookieOptions);
};

// Cookie のトークンから、ログイン中のユーザー（password_hash を除く）を引く。なければ null
const findSessionUser = async (req) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  const [row] = await db
    .select(publicUserColumns)
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
};

// ログイン必須のルートの前に置く。ログイン中のユーザーを req.user に入れる
const requireAuth = async (req, res, next) => {
  try {
    const user = await findSessionUser(req);
    if (!user) return res.status(401).json("ログインしてください");
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

// 他のサイトから、ログイン中のユーザーとして書き込ませない（CSRF 対策）
// SameSite=Lax に加えて、書き込みのリクエストは Origin が自分のサイトのときだけ通す
// APP_ORIGIN: 許可する送信元（カンマ区切り）。AWS はアプリのドメイン（例: https://sns.example.com）
// ローカルは CRA の開発サーバーのプロキシが Origin を転送先（http://localhost:5000）に書き換えるので、それも入れる
if (!process.env.APP_ORIGIN) {
  throw new Error("APP_ORIGIN を backend/.env に設定してください");
}
const ALLOWED_ORIGINS = process.env.APP_ORIGIN.split(",").map((origin) => origin.trim());
const checkOrigin = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json("許可されていない送信元です");
  return next();
};

module.exports = { startSession, endSession, findSessionUser, requireAuth, checkOrigin };
