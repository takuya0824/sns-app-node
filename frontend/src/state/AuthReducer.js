const AuthReducer = (state, action) => {
  switch (action.type) {
    // 起動時のログイン状態の確認が終わった（payload はユーザーか null）
    case "SESSION_CHECKED":
      return { ...state, user: action.payload, checked: true };
    case "LOGIN_SUCCESS":
      return { ...state, user: action.payload };
    case "UPDATE_USER":
      return { ...state, user: action.payload };
    case "LOGOUT":
      return { ...state, user: null };
    default:
      return state;
  }
};

export default AuthReducer;
