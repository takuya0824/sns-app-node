import axios from "axios";
import React, { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AuthContext } from "../../state/AuthContext";
import Rightbar from "../../components/rightbar/Rightbar";
import Sidebar from "../../components/sidebar/Sidebar";
import Timeline from "../../components/timeline/Timeline";
import Topbar from "../../components/topbar/Topbar";
import "./Profile.css";
import { coverImageUrl, profileImageUrl } from "../../imageUrl";

export default function Profile() {
  const [user, setUser] = useState({});
  const userId = useParams().userId;
  const { user: loggedInUser } = useContext(AuthContext);
  const [isFollowing, setIsFollowing] = useState(false);
  const navigate = useNavigate();
  const isOwnProfile = loggedInUser.id === userId;

  useEffect(() => {
    const fetchUser = async () => {
      const response = await axios.get(`/users?userId=${userId}`);
      setUser(response.data);
      setIsFollowing(response.data.isFollowing);
    };
    fetchUser();
  }, [userId, loggedInUser]);

  const handleFollow = async () => {
    try {
      if (isFollowing) {
        await axios.put(`/users/${userId}/unfollow`);
      } else {
        await axios.put(`/users/${userId}/follow`);
      }
      setIsFollowing(!isFollowing);
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <>
      <Topbar />
      <div className="profileContainer">
        <Sidebar />
        <div className="profileRight">
          <div className="profileRightTop">
            <div className="profileCover">
              <img
                src={
                  coverImageUrl(user.coverImage)
                }
                alt=""
                className="profileCoverImg"
              />
              <img
                src={
                  profileImageUrl(user.profileImage)
                }
                alt=""
                className="profileUserImg"
              />
            </div>
            <div className="profileInfo">
              <h4 className="profileInfoName">{user.name}</h4>
              <span className="profileInfoDesc">{user.desc}</span>
              {isOwnProfile ? (
                <button
                  className="profileFollowButton"
                  onClick={() => navigate("/edit-profile")}
                >
                  プロフィールを編集
                </button>
              ) : (
                <button className="profileFollowButton" onClick={handleFollow}>
                  {isFollowing ? "フォロー解除" : "フォロー"}
                </button>
              )}
            </div>
          </div>
          <div className="profileRightBottom">
            <Timeline userId={userId} />
            <Rightbar user={user} />
          </div>
        </div>
      </div>
    </>
  );
}
