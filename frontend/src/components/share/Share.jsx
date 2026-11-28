import { Analytics, Face, Gif, Image } from "@mui/icons-material";
import axios from "axios";
import React, { useContext, useRef, useState } from "react";
import { AuthContext } from "../../state/AuthContext";
import { uploadImage } from "../../uploadImage";
import "./Share.css";
import { profileImageUrl } from "../../imageUrl";

export default function Share() {
  const { user: loggedInUser } = useContext(AuthContext);
  const desc = useRef();
  const [file, setFile] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newPost = {
      desc: desc.current.value,
    };
    if (file) {
      try {
        newPost.img = await uploadImage(file, "post");
      } catch (err) {
        // 画像なしで投稿されないよう、ここで止める
        console.log(err);
        return;
      }
    }
    try {
      await axios.post("/posts", newPost);
      window.location.reload();
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <div className="share">
      <div className="shareWrapper">
        <div className="sharetop">
          <img
            src={
              profileImageUrl(loggedInUser.profileImage)
            }
            alt=""
            className="shareProfileImg"
          />
          <input
            type="text"
            name="desc"
            className="shareInput"
            placeholder="今何してるの？"
            ref={desc}
          />
        </div>
        <hr className="shareHr" />
        <form className="sharebuttons" onSubmit={handleSubmit}>
          <div className="shareOptions">
            <label htmlFor="file" className="shareOption">
              <Image className="shareIcon" htmlColor="blue" />
              <span className="shareOptionText">写真</span>
              <input
                type="file"
                id="file"
                accept=".png,.jpg,.jpeg"
                style={{ display: "none" }}
                onChange={(e) => setFile(e.target.files[0])}
              />
            </label>
            <div className="shareOption">
              <Gif className="shareIcon" htmlColor="hotpink" />
              <span className="shareOptionText">GIF</span>
            </div>
            <div className="shareOption">
              <Face className="shareIcon" htmlColor="green" />
              <span className="shareOptionText">気持ち</span>
            </div>
            <div className="shareOption">
              <Analytics className="shareIcon" htmlColor="red" />
              <span className="shareOptionText">投票</span>
            </div>
          </div>
          <button className="shareButton" type="submit">
            投稿
          </button>
        </form>
      </div>
    </div>
  );
}
