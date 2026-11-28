import axios from "axios";
import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../state/AuthContext";
import Post from "../post/Post";
import Share from "../share/Share";
import "./Timeline.css";

export default function Timeline({ userId }) {
  const { user: loggedInUser } = useContext(AuthContext);
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    const fetchPosts = async () => {
      const response = userId
        ? await axios.get(`/posts/profile/${userId}`) // プロフィール専用タイムライン
        : await axios.get("/posts/timeline"); // ホーム専用タイムライン
      setPosts(
        response.data.sort(
          (post1, post2) =>
            new Date(post2.createdAt) - new Date(post1.createdAt),
        ),
      );
    };
    fetchPosts();
  }, [userId, loggedInUser]);
  return (
    <div className="timeline">
      <div className="timelineWrapper">
        {(!userId || loggedInUser.id === userId) && <Share />}
        {posts.map((post) => (
          <Post post={post} key={post.id} />
        ))}
      </div>
    </div>
  );
}
