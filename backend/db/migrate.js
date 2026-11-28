// db/migrations のマイグレーションを、まだ当てていない分だけ当てる（npm run db:migrate）
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const path = require("path");
const { migrate } = require("drizzle-orm/node-postgres/migrator");
const { db, pool } = require("./index");

migrate(db, { migrationsFolder: path.join(__dirname, "migrations") })
  .then(() => console.log("migrations applied"))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
