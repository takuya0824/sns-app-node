// .env は最初に読み込む（app.js から読む db/index.js などが import の時点で設定を使うため）
require("dotenv").config();
const app = require("./app");

const port = 5000;

// サーバー起動
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
