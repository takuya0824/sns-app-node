import { Chat, Logout, Notifications } from "@mui/icons-material";
import axios from "axios";
import React, { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import styled from "styled-components";
import { AuthContext } from "../../state/AuthContext";
import "./Topbar.css";
import { profileImageUrl } from "../../imageUrl";

const StyledLink = styled(Link)`
  text-decoration: none;
  color: inherit;
`;

export default function Topbar() {
  const { user, dispatch } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await axios.post("/auth/logout");
    } catch (err) {
      console.log(err);
    }
    dispatch({ type: "LOGOUT" });
    navigate("/login");
  };

  return (
    <div className="topbarContainer">
      <div className="topbarLeft">
        <StyledLink to="/">
          <div className="topbarLogo">
            <div className="topbarLogoIcon">✦</div>
            <span className="topbarLogoText">SNS App</span>
          </div>
        </StyledLink>
      </div>

      <div className="topbarCenter">
        {/* <div className="searchbar">
          <Search className="searchIcon" />
          <input
            type="text"
            name="search"
            placeholder="検索..."
            className="searchInput"
          />
        </div> */}
      </div>

      <div className="topbarRight">
        <div className="topbarIconItem">
          <Link to="/messages">
            <Chat className="topbarIcon" />
            <span className="topbarIconBadge">1</span>
          </Link>
        </div>
        <div className="topbarIconItem">
          <Link to="/notifications">
            <Notifications className="topbarIcon" />
            <span className="topbarIconBadge">2</span>
          </Link>
        </div>
        <div className="topbarAvatarWrapper">
          <Link to={`/profile/${user.id}`}>
            <img
              src={
                profileImageUrl(user.profileImage)
              }
              alt=""
              className="topbarImg"
            />
          </Link>
        </div>
        <div className="topbarIconItem" onClick={handleLogout}>
          <Logout className="topbarIcon" />
        </div>
      </div>
    </div>
  );
}
