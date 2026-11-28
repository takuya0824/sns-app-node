import axios from "axios";
import React, { useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./Register.css";

export default function Register() {
  const name = useRef();
  const email = useRef();
  const password = useRef();
  const passwordConfirm = useRef();

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    // パスワードの確認が一致しない場合はエラーを表示;
    if (password.current.value !== passwordConfirm.current.value) {
      passwordConfirm.current.setCustomValidity("パスワードが一致しません");
      return;
    } else {
      try {
        const user = {
          name: name.current.value,
          email: email.current.value,
          password: password.current.value,
        };
        await axios.post("/auth/register", user);
        navigate("/login");
      } catch (err) {
        console.log(err);
      }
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
          <button className="registerButton" type="submit">
            サインアップ
          </button>
          <button
            className="registerLoginButton"
            onClick={() => navigate("/login")}
          >
            ログイン
          </button>
        </form>
      </div>
    </div>
  );
}
