import axios from "axios";
import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
// 見た目はログイン画面と同じにする
import "../login/Login.css";

// パスワードの再設定。メールアドレスに確認コードを送り、確認コードと新しいパスワードを入れる
export default function ResetPassword() {
  const navigate = useNavigate();
  const email = useRef();
  const code = useRef();
  const password = useRef();
  // 確認コードを送ったら、確認コードと新しいパスワードの欄を出す
  const [sent, setSent] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // 400・429 はサーバーのメッセージ（入力の不足、コードの間違いや期限切れ、試行回数の上限）を出す
  // それ以外（サーバーのエラー、通信の失敗）は、中身を見せずに決まった文言にする
  const showError = (err, fallback) => {
    const status = err.response?.status;
    setInfo("");
    setError(status === 400 || status === 429 ? err.response.data : fallback);
  };

  const sendCode = async () => {
    if (!email.current.reportValidity()) return;
    setIsFetching(true);
    setError("");
    try {
      const res = await axios.post("/auth/forgot-password", { email: email.current.value });
      setInfo(res.data);
      setSent(true);
    } catch (err) {
      showError(err, "確認コードの送信に失敗しました。時間をおいてもう一度お試しください");
    }
    setIsFetching(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sent) return sendCode();
    setIsFetching(true);
    setError("");
    try {
      await axios.post("/auth/reset-password", {
        email: email.current.value,
        code: code.current.value,
        password: password.current.value,
      });
      navigate("/login", { state: { info: "パスワードを再設定しました。新しいパスワードでログインしてください" } });
    } catch (err) {
      showError(err, "パスワードの再設定に失敗しました。時間をおいてもう一度お試しください");
      setIsFetching(false);
    }
  };

  return (
    <div className="login">
      <div className="loginWrapper">
        <div className="loginLeft">
          <h3 className="loginLogo">SNS</h3>
          <span className="loginDesc">
            友達とつながり、思い出をシェアしよう。あなたの毎日をもっと豊かに。
          </span>
        </div>
      </div>
      <div className="loginRight">
        <form className="loginBox" onSubmit={handleSubmit}>
          <p className="loginMsg">パスワードの再設定</p>
          <input
            type="email"
            name="email"
            autoComplete="email"
            className="loginInput"
            placeholder="Eメール"
            required
            ref={email}
          />
          {sent && (
            <>
              <input
                type="text"
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                className="loginInput"
                placeholder="確認コード（6 桁）"
                required
                ref={code}
              />
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                className="loginInput"
                placeholder="新しいパスワード（8 文字以上）"
                required
                minLength="8"
                maxLength="72"
                ref={password}
              />
            </>
          )}
          {info && !error && <p className="loginInfo">{info}</p>}
          {error && (
            <p className="loginError" role="alert">
              {error}
            </p>
          )}
          <button className="loginButton" type="submit" disabled={isFetching}>
            {isFetching ? "処理中…" : sent ? "パスワードを再設定する" : "確認コードを送る"}
          </button>
          {sent && (
            <button className="loginRegisterButton" type="button" disabled={isFetching} onClick={sendCode}>
              確認コードを送り直す
            </button>
          )}
          <button className="loginRegisterButton" type="button" onClick={() => navigate("/login")}>
            ログインに戻る
          </button>
        </form>
      </div>
    </div>
  );
}
