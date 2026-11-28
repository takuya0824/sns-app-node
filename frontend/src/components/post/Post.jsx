import { MoreVert } from "@mui/icons-material";
import axios from "axios";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TimeAgo from "react-timeago";
import buildFormatter from "react-timeago/lib/formatters/buildFormatter";
import jaStrings from "react-timeago/lib/language-strings/ja";
import "./Post.css";
import heartIcon from "../../assets/heart.png";
import { mediaUrl, profileImageUrl } from "../../imageUrl";

const formatter = buildFormatter(jaStrings);

export default function Post({ post }) {
  const [like, setLike] = useState(post.likeCount);
  const [user, setUser] = useState({});
  const [isLiked, setIsLiked] = useState(post.likedByMe);

  useEffect(() => {
    const fetchUser = async () => {
      const response = await axios.get(`/users?userId=${post.userId}`);
      setUser(response.data);
    };
    fetchUser();
  }, [post.userId]);

  const handleLike = async () => {
    try {
      await axios.put(`/posts/${post.id}/like`);
    } catch (err) {
      console.log(err);
    }
    setLike(isLiked ? like - 1 : like + 1);
    setIsLiked(!isLiked);
  };

  return (
    <div className="post">
      <div className="postWrapper">
        <div className="postTop">
          <div className="postTopLeft">
            <Link to={`/profile/${post.userId}`}>
              <img
                src={
                  profileImageUrl(user.profileImage)
                }
                alt=""
                className="postProfileImg"
              />
            </Link>
            <span className="postUsername">{user.name}</span>
            <span className="postDate">
              {post.createdAt ? (
                <TimeAgo date={post.createdAt} formatter={formatter} />
              ) : (
                ""
              )}
            </span>
          </div>
          <div className="postTopRight">
            <MoreVert />
          </div>
        </div>
        <div className="postCenter">
          <span className="postText">{post.desc}</span>
          {post.img && (
            <img src={mediaUrl(post.img)} alt="" className="postImg" />
          )}
        </div>
        <div className="postBottom">
          <div className="postBottomLeft">
            <img
              src={heartIcon}
              alt=""
              className="likeIcon"
              onClick={() => handleLike()}
            />
            <span className="postLikeCounter">
              {like}人がいいねを押しました
            </span>
          </div>
          <div className="postBottomRight">
            <span className="postCommentText">{post.comment}:コメント</span>
          </div>
        </div>
      </div>
    </div>
  );
}
