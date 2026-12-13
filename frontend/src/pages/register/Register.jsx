import axios from "axios";
import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Register.css";

export default function Register() {
  const name = useRef();
  const email = useRef();
  const password = useRef();
  const passwordConfirm = useRef();

  const navigate = useNavigate();
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password.current.value !== passwordConfirm.current.value) {
      setError("パスワードが一致しません");
      return;
    }

    setIsFetching(true);
    try {
      const user = {
        name: name.current.value,
        email: email.current.value,
        password: password.current.value,
      };
      await axios.post("/auth/register", user);
      // 確認コードがメールで届くので、確認の画面へ
      navigate("/confirm", { state: { email: user.email } });
    } catch (err) {
      // 400・409 はサーバーのメッセージ（入力の長さ、ユーザー名かメールアドレスの重複）を出す
      // それ以外（サーバーのエラー、通信の失敗）は、中身を見せずに決まった文言にする
      const status = err.response?.status;
      setError(
        status === 400 || status === 409
          ? err.response.data
          : "登録に失敗しました。時間をおいてもう一度お試しください",
      );
      setIsFetching(false);
    }
  };

  return (
    <div className="register">
      <div className="registerWrapper">
        <div className="registerLeft">
          <h3 className="registerLogo">SNS</h3>
          <span className="registerDesc">
            友達とつながり、思い出をシェアしよう。あなたの毎日をもっと豊かに。
          </span>
        </div>
      </div>
      <div className="registerRight">
        <form className="registerBox" onSubmit={handleSubmit}>
          <p className="registerMsg">新規登録はこちら</p>
          <input
            type="text"
            name="name"
            autoComplete="username"
            className="registerInput"
            placeholder="ユーザー名"
            required
            ref={name}
          />
          <input
            type="email"
            name="email"
            autoComplete="email"
            className="registerInput"
            placeholder="Eメール"
            required
            ref={email}
          />
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            className="registerInput"
            placeholder="パスワード"
            required
            minLength="8"
            ref={password}
          />
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            className="registerInput"
            placeholder="確認用パスワード"
            required
            minLength="8"
            ref={passwordConfirm}
          />
          {error && (
            <p className="registerError" role="alert">
              {error}
            </p>
          )}
          <button className="registerButton" type="submit" disabled={isFetching}>
            {isFetching ? "登録中…" : "サインアップ"}
          </button>
          <button
            className="registerLoginButton"
            type="button"
            onClick={() => navigate("/login")}
          >
            ログイン
          </button>
        </form>
      </div>
    </div>
  );
}
