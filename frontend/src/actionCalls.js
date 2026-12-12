import axios from "axios";

// ログインする。失敗したら例外を投げる（エラーはログイン画面で表示する）
export const loginCall = async (user, dispatch) => {
  const response = await axios.post("/auth/login", user);
  dispatch({ type: "LOGIN_SUCCESS", payload: response.data });
};
