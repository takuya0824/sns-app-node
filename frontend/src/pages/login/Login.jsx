import React, { useContext, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { loginCall } from "../../actionCalls";
import { AuthContext } from "../../state/AuthContext";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();
  const email = useRef();
  const password = useRef();
  const { dispatch } = useContext(AuthContext);
  const handleSubmit = async (e) => {
    e.preventDefault();
    loginCall(
      { email: email.current.value, password: password.current.value },
      dispatch,
    );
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
          <button className="loginButton">ログイン</button>
          <span className="loginForgot">パスワードを忘れた方へ</span>
          <button
            className="loginRegisterButton"
            onClick={() => navigate("/register")}
          >
            アカウント作成
          </button>
        </form>
      </div>
    </div>
  );
}
