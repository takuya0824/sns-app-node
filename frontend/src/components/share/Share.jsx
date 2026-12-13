import { Close, Image } from "@mui/icons-material";
import axios from "axios";
import React, { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../../state/AuthContext";
import { uploadImage } from "../../uploadImage";
import "./Share.css";
import { profileImageUrl } from "../../imageUrl";

export default function Share() {
  const { user: loggedInUser } = useContext(AuthContext);
  const desc = useRef();
  const fileInput = useRef();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // 選んだ画像をプレビューする。ブラウザの中だけの URL を作り、画像を変えたり画面を離れたりしたら解放する
  useEffect(() => {
    if (!file) return setPreviewUrl("");
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // 選んだ画像を取り消す（同じファイルを選び直せるように、ファイルの欄も空にする）
  const removeFile = () => {
    setFile(null);
    fileInput.current.value = "";
  };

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
        {previewUrl && (
          <div className="sharePreview">
            <img src={previewUrl} alt="選んだ画像" className="sharePreviewImg" />
            <button type="button" className="sharePreviewRemove" aria-label="画像を取り消す" onClick={removeFile}>
              <Close fontSize="small" />
            </button>
          </div>
        )}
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
                ref={fileInput}
                onChange={(e) => setFile(e.target.files[0] ?? null)}
              />
            </label>
          </div>
          <button className="shareButton" type="submit">
            投稿
          </button>
        </form>
      </div>
    </div>
  );
}
