const fs = require("fs");
const { drizzle } = require("drizzle-orm/node-postgres");
const { Pool } = require("pg");
const schema = require("./schema");

// 接続先は 2 通り
// - ローカル: DATABASE_URL（docker-compose.yml の PostgreSQL）
// - AWS（ECS）: pg が標準で読む PGHOST・PGPORT・PGDATABASE・PGUSER・PGPASSWORD
//   （パスワードは Secrets Manager から ECS が環境変数に入れる。URL に組み立てられないので分けて渡す）
if (!process.env.DATABASE_URL && !process.env.PGHOST) {
  throw new Error("DATABASE_URL（ローカル）か PGHOST など（AWS）を設定してください");
}

// AWS の RDS は TLS 必須。PGSSLROOTCERT に RDS の CA 証明書（Dockerfile で入れる）を指定し、証明書を検証して接続する
const ssl = process.env.PGSSLROOTCERT
  ? { ca: fs.readFileSync(process.env.PGSSLROOTCERT, "utf8"), rejectUnauthorized: true }
  : undefined;

const pool = new Pool({
  ...(process.env.DATABASE_URL && { connectionString: process.env.DATABASE_URL }),
  ssl,
});
const db = drizzle(pool, { schema });

module.exports = { db, pool };
