import React from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { profileImageUrl } from "../../imageUrl";

const StyledLink = styled(Link)`
  text-decoration: none;
  color: inherit;
`;

export default function Close({ user }) {
  return (
    <StyledLink to={`/profile/${user.id}`}>
      <li className="sidebarFriend">
        <img
          src={
            profileImageUrl(user.profileImage)
          }
          alt=""
          className="sidebarFriendImg"
        />
        <span className="sidebarFriendName">{user.name}</span>
      </li>
    </StyledLink>
  );
}
