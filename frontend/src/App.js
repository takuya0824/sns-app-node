import { useContext } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Bookmarks from "./pages/bookmarks/Bookmarks";
import Confirm from "./pages/confirm/Confirm";
import EditProfile from "./pages/editProfile/EditProfile";
import Home from "./pages/home/Home";
import Login from "./pages/login/Login";
import Messages from "./pages/messages/Messages";
import Notifications from "./pages/notifications/Notifications";
import Profile from "./pages/profile/Profile";
import Register from "./pages/register/Register";
import ResetPassword from "./pages/resetPassword/ResetPassword";
import Search from "./pages/search/Search";
import Settings from "./pages/settings/Settings";
import { AuthContext } from "./state/AuthContext";

function App() {
  const { user: loggedInUser, checked } = useContext(AuthContext);
  // ログイン状態を確かめ終わるまでは何も出さない（ログイン画面が一瞬出るのを防ぐ）
  if (!checked) return null;
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/register"
          element={loggedInUser ? <Navigate to="/" /> : <Register />}
        />
        <Route
          path="/login"
          element={loggedInUser ? <Navigate to="/" /> : <Login />}
        />
        <Route
          path="/confirm"
          element={loggedInUser ? <Navigate to="/" /> : <Confirm />}
        />
        <Route
          path="/reset-password"
          element={loggedInUser ? <Navigate to="/" /> : <ResetPassword />}
        />
        <Route path="/" element={loggedInUser ? <Home /> : <Register />} />
        <Route
          path="/search"
          element={loggedInUser ? <Search /> : <Navigate to="/login" />}
        />
        <Route
          path="/notifications"
          element={loggedInUser ? <Notifications /> : <Navigate to="/login" />}
        />
        <Route
          path="/messages"
          element={loggedInUser ? <Messages /> : <Navigate to="/login" />}
        />
        <Route
          path="/bookmarks"
          element={loggedInUser ? <Bookmarks /> : <Navigate to="/login" />}
        />
        <Route
          path="/profile/:userId"
          element={loggedInUser ? <Profile /> : <Navigate to="/login" />}
        />
        <Route
          path="/edit-profile"
          element={loggedInUser ? <EditProfile /> : <Navigate to="/login" />}
        />
        <Route
          path="/settings"
          element={loggedInUser ? <Settings /> : <Navigate to="/login" />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
