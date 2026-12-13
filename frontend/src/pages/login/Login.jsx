import React, { useContext, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginCall } from "../../actionCalls";
import { AuthContext } from "../../state/AuthContext";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();
  // メールアドレスの確認（Confirm）・パスワードの再設定（ResetPassword）から来たときのお知らせ
  const { state } = useLocation();
  const email = useRef();
  const password = useRef();
  const { dispatch } = useContext(AuthContext);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsFetching(true);
    setError("");
    try {
      // 成功すると App.js がホームに切り替えるので、この画面は消える
      await loginCall(
        { email: email.current.value, password: password.current.value },
        dispatch,
      );
    } catch (err) {
      const status = err.response?.status;
      // 403: パスワードは合っているが、メールアドレスの確認がまだ。確認コードの画面へ
      if (status === 403) {
        navigate("/confirm", { state: { email: email.current.value } });
        return;
      }
      // 400・401 はサーバーのメッセージ（入力の不足、メールアドレスかパスワードの間違い）を出す
      // それ以外（サーバーのエラー、通信の失敗）は、中身を見せずに決まった文言にする
      setError(
        status === 400 || status === 401
          ? err.response.data
          : "ログインに失敗しました。時間をおいてもう一度お試しください",
      );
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
          <p className="loginMsg">ログインはこちら</p>
          <input
            type="email"
            name="email"
            autoComplete="email"
            className="loginInput"
            placeholder="Eメール"
            required
            ref={email}
          />
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            className="loginInput"
            placeholder="パスワード"
            required
            minLength="8"
            ref={password}
          />
          {state?.info && !error && <p className="loginInfo">{state.info}</p>}
          {error && (
            <p className="loginError" role="alert">
              {error}
            </p>
          )}
          <button className="loginButton" type="submit" disabled={isFetching}>
            {isFetching ? "ログイン中…" : "ログイン"}
          </button>
          <Link className="loginForgot" to="/reset-password">
            パスワードを忘れた方へ
          </Link>
          <button
            className="loginRegisterButton"
            type="button"
            onClick={() => navigate("/register")}
          >
            アカウント作成
          </button>
        </form>
      </div>
    </div>
  );
}
