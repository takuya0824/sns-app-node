// ユーザーの画像（S3）向け: /media/users/<id>/... の /media を外して、バケットのキー（users/<id>/...）にする
function handler(event) {
  var request = event.request;
  request.uri = request.uri.replace(/^\/media/, "");
  return request;
}
