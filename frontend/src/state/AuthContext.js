import axios from "axios";
import { createContext, useEffect, useReducer } from "react";
import AuthReducer from "./AuthReducer";

// ログイン状態はサーバーのセッション（HttpOnly の Cookie）が正。ブラウザには保存しない
// 起動時に GET /auth/me で確かめ、終わるまでは checked が false
const initialState = {
  user: null,
  checked: false,
  isFetching: false,
  error: false,
};

export const AuthContext = createContext(initialState);

export const AuthContextProvider = ({ children }) => {
  const [state, dispatch] = useReducer(AuthReducer, initialState);

  useEffect(() => {
    // 以前は localStorage にユーザーを保存していたので、残っていれば消す
    localStorage.removeItem("user");

    axios
      .get("/auth/me")
      .then((response) => dispatch({ type: "SESSION_CHECKED", payload: response.data }))
      .catch(() => dispatch({ type: "SESSION_CHECKED", payload: null }));

    // セッションが切れたら（API が 401 を返したら）ログアウトした状態にする
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const url = error.config?.url ?? "";
        if (error.response?.status === 401 && !url.startsWith("/auth/")) {
          dispatch({ type: "LOGOUT" });
        }
        return Promise.reject(error);
      },
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: state.user,
        checked: state.checked,
        isFetching: state.isFetching,
        error: state.error,
        dispatch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
