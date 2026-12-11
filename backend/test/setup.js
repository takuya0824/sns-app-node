// テスト専用の DB（sns_app_test）を作り直し、マイグレーションを当てる（npm test の最初に実行される）
// 開発用の DB（sns_app）には、DB を作るために接続するだけで、データには触らない
require("./env");
const path = require("path");
const { Client } = require("pg");
const { migrate } = require("drizzle-orm/node-postgres/migrator");
const { db, pool } = require("../db");

async function main() {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = "/sns_app";
  const client = new Client({ connectionString: url.href });
  await client.connect();
  await client.query("drop database if exists sns_app_test with (force)");
  await client.query("create database sns_app_test");
  await client.end();

  await migrate(db, { migrationsFolder: path.join(__dirname, "../db/migrations") });
  await pool.end();
}

main().catch((err) => {
  console.error("テスト用の DB を用意できませんでした。docker compose up -d db で PostgreSQL を起動してください");
  console.error(err);
  process.exit(1);
});
