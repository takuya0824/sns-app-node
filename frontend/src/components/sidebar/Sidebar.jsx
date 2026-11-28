import {
  Bookmark,
  Home,
  MessageRounded,
  Notifications,
  Person,
  Search,
  Settings,
} from "@mui/icons-material";
import axios from "axios";
import React, { useContext, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import styled from "styled-components";
import { AuthContext } from "../../state/AuthContext";
import Close from "../close/Close";
import "./Sidebar.css";

const StyledNavLink = styled(NavLink)`
  text-decoration: none;
  color: inherit;
  display: contents;
`;

export default function Sidebar() {
  const { user: loggedInUser } = useContext(AuthContext);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const fetchUsers = async () => {
      const response = await axios.get("/users/all");
      setUsers(response.data.filter((u) => u.id !== loggedInUser.id));
    };
    fetchUsers();
  }, [loggedInUser.id]);

  return (
    <div className="sidebar">
      <div className="sidebarWrapper">
        <ul className="sidebarList">
          <StyledNavLink to="/" end>
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Home className="sidebarIcon" />
                <span className="sidebarListItemText">ホーム</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to="/search">
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Search className="sidebarIcon" />
                <span className="sidebarListItemText">検索</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to="/notifications">
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Notifications className="sidebarIcon" />
                <span className="sidebarListItemText">通知</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to="/messages">
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <MessageRounded className="sidebarIcon" />
                <span className="sidebarListItemText">メッセージ</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to="/bookmarks">
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Bookmark className="sidebarIcon" />
                <span className="sidebarListItemText">ブックマーク</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to={`/profile/${loggedInUser.id}`}>
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Person className="sidebarIcon" />
                <span className="sidebarListItemText">プロフィール</span>
              </li>
            )}
          </StyledNavLink>
          <StyledNavLink to="/settings">
            {({ isActive }) => (
              <li className={`sidebarListItem${isActive ? " active" : ""}`}>
                <Settings className="sidebarIcon" />
                <span className="sidebarListItemText">設定</span>
              </li>
            )}
          </StyledNavLink>
        </ul>
        <hr className="sidebarHr" />
        <p className="sidebarSuggestTitle">おすすめユーザー</p>
        <ul className="sidebarFriendList">
          {users.map((user) => (
            <Close user={user} key={user.id} />
          ))}
        </ul>
      </div>
    </div>
  );
}
