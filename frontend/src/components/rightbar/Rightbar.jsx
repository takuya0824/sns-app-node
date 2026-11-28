import axios from "axios";
import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../state/AuthContext";
import Online from "../online/Online";
import "./Rightbar.css";
import starIcon from "../../assets/star.png";
import fireworkImg from "../../assets/firework.png";
import shoppingImg from "../../assets/promotion/shopping.jpeg";
import carImg from "../../assets/promotion/car.jpeg";
import officeImg from "../../assets/promotion/office.jpeg";
import { profileImageUrl } from "../../imageUrl";

export default function Rightbar({ user }) {
  const { user: loggedInUser } = useContext(AuthContext);
  const [friends, setFriends] = useState([]);

  useEffect(() => {
    const targetId = user ? user.id : loggedInUser.id;
    if (!targetId) return;
    const fetchFriends = async () => {
      const response = await axios.get(`/users/${targetId}/friends`);
      setFriends(response.data);
    };
    fetchFriends();
  }, [user, loggedInUser]);

  const HomeRightbar = () => {
    return (
      <>
        <div className="eventContainer">
          <img src={starIcon} alt="" className="starImg" />
          <span className="eventText">
            <b>イベント開催中！</b>
          </span>
        </div>
        <img src={fireworkImg} alt="" className="eventImg" />
        <h4 className="rightbarTitle">友達</h4>
        <ul className="rightbarFriendList">
          {friends.map((friend) => (
            <Online user={friend} key={friend.id} />
          ))}
        </ul>
        <p className="promotionTitle">プロモーション</p>
        <img
          src={shoppingImg}
          alt=""
          className="rightbarPromotionImg"
        />
        <p className="promotionName">ショッピング</p>
        <img src={carImg} alt="" className="rightbarPromotionImg" />
        <p className="promotionName">カーショップ</p>
        <img
          src={officeImg}
          alt=""
          className="rightbarPromotionImg"
        />
        <p className="promotionName">会社</p>
      </>
    );
  };

  const ProfileRightbar = () => {
    return (
      <>
        <h4 className="rightbarTitle">ユーザー情報</h4>
        <div className="rightbarInfo">
          <div className="rightbarInfoItem">
            <span className="rightbarInfoKey">出身：</span>
            <span className="rightbarInfoValue">{user?.city || "未設定"}</span>
          </div>
        </div>
        <h4 className="rightbarTitle">フォロー中</h4>
        <div className="rightbarFollowings">
          {friends.map((friend) => (
            <div className="rightbarFollowing" key={friend.id}>
              <img
                src={
                  profileImageUrl(friend.profileImage)
                }
                alt=""
                className="rightbarFollowingImg"
              />
              <span className="rightbarFollowingName">{friend.name}</span>
            </div>
          ))}
        </div>
      </>
    );
  };

  return (
    <div className="rightbar">
      <div className="rightbarWrapper">
        {user ? <ProfileRightbar /> : <HomeRightbar />}
      </div>
    </div>
  );
}
