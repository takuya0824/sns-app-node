// フロント（S3）向け: 拡張子のないパス（/login・/profile/<id> など、画面のルート）は index.html を返す
// react-router が画面を切り替えるため。/static/js/main.xxx.js などのファイルはそのまま返す
function handler(event) {
  var request = event.request;
  if (request.uri.indexOf(".") === -1) {
    request.uri = "/index.html";
  }
  return request;
}
