const AuthReducer = (state, action) => {
  switch (action.type) {
    // 起動時のログイン状態の確認が終わった（payload はユーザーか null）
    case "SESSION_CHECKED":
      return { ...state, user: action.payload, checked: true };
    case "LOGIN_START":
      return { ...state, user: null, isFetching: true, error: false };
    case "LOGIN_SUCCESS":
      return { ...state, user: action.payload, isFetching: false, error: false };
    case "LOGIN_FAILURE":
      return { ...state, user: null, isFetching: false, error: action.payload };
    case "UPDATE_USER":
      return { ...state, user: action.payload };
    case "LOGOUT":
      return { ...state, user: null, isFetching: false, error: false };
    default:
      return state;
  }
};

export default AuthReducer;
