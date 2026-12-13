import axios from "axios";
import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
// 見た目はログイン画面と同じにする
import "../login/Login.css";

// メールアドレスの確認。新規登録の後と、確認前にログインしようとしたとき（403）に、メールアドレスを受け取って来る
export default function Confirm() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const email = useRef();
  const code = useRef();
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(state?.email ? "メールで届いた確認コードを入力してください" : "");

  // 400・429 はサーバーのメッセージ（入力の不足、コードの間違いや期限切れ、試行回数の上限）を出す
  // それ以外（サーバーのエラー、通信の失敗）は、中身を見せずに決まった文言にする
  const showError = (err, fallback) => {
    const status = err.response?.status;
    setInfo("");
    setError(status === 400 || status === 429 ? err.response.data : fallback);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsFetching(true);
    setError("");
    try {
      await axios.post("/auth/confirm", { email: email.current.value, code: code.current.value });
      navigate("/login", { state: { info: "メールアドレスを確認しました。ログインしてください" } });
    } catch (err) {
      showError(err, "確認に失敗しました。時間をおいてもう一度お試しください");
      setIsFetching(false);
    }
  };

  const resend = async () => {
    if (!email.current.reportValidity()) return;
    setIsFetching(true);
    setError("");
    try {
      await axios.post("/auth/resend-code", { email: email.current.value });
      setInfo("確認コードを送り直しました");
    } catch (err) {
      showError(err, "確認コードの再送に失敗しました。時間をおいてもう一度お試しください");
    }
    setIsFetching(false);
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
          <p className="loginMsg">メールアドレスの確認</p>
          <input
            type="email"
            name="email"
            autoComplete="email"
            className="loginInput"
            placeholder="Eメール"
            required
            defaultValue={state?.email}
            ref={email}
          />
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
          {info && <p className="loginInfo">{info}</p>}
          {error && (
            <p className="loginError" role="alert">
              {error}
            </p>
          )}
          <button className="loginButton" type="submit" disabled={isFetching}>
            {isFetching ? "処理中…" : "確認する"}
          </button>
          <button className="loginRegisterButton" type="button" disabled={isFetching} onClick={resend}>
            確認コードを送り直す
          </button>
        </form>
      </div>
    </div>
  );
}
