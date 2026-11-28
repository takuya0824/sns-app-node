import axios from "axios";
import React, { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import { AuthContext } from "../../state/AuthContext";
import { uploadImage } from "../../uploadImage";
import "./EditProfile.css";
import { coverImageUrl, profileImageUrl } from "../../imageUrl";

export default function EditProfile() {
  const { user: loggedInUser, dispatch } = useContext(AuthContext);
  const navigate = useNavigate();

  const nameRef = useRef();
  const descRef = useRef();
  const cityRef = useRef();

  const [profileImageFile, setProfileImageFile] = useState(null);
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState(
    profileImageUrl(loggedInUser.profileImage),
  );
  const [coverImagePreview, setCoverImagePreview] = useState(
    coverImageUrl(loggedInUser.coverImage),
  );

  const handleProfileImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfileImageFile(file);
      setProfileImagePreview(URL.createObjectURL(file));
    }
  };

  const handleCoverImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setCoverImageFile(file);
      setCoverImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const updatedUser = {
      name: nameRef.current.value,
      desc: descRef.current.value,
      city: cityRef.current.value,
    };

    try {
      if (profileImageFile) {
        updatedUser.profileImage = await uploadImage(profileImageFile, "profile");
      }
      if (coverImageFile) {
        updatedUser.coverImage = await uploadImage(coverImageFile, "cover");
      }
      await axios.put(`/users/${loggedInUser.id}`, updatedUser);
      dispatch({
        type: "UPDATE_USER",
        payload: { ...loggedInUser, ...updatedUser },
      });
      navigate(`/profile/${loggedInUser.id}`);
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <>
      <Topbar />
      <div className="editProfileContainer">
        <Sidebar />
        <div className="editProfileWrapper">
          <h2 className="editProfileTitle">プロフィール編集</h2>
          <form className="editProfileForm" onSubmit={handleSubmit}>
            <div className="editProfileCoverSection">
              <label className="editProfileCoverLabel">
                <img
                  src={coverImagePreview}
                  alt=""
                  className="editProfileCoverPreview"
                />
                <span className="editProfileImageOverlay">
                  カバー画像を変更
                </span>
                <input
                  type="file"
                  name="coverImage"
                  accept=".png,.jpg,.jpeg"
                  style={{ display: "none" }}
                  onChange={handleCoverImageChange}
                />
              </label>
              <label className="editProfileAvatarLabel">
                <img
                  src={profileImagePreview}
                  alt=""
                  className="editProfileAvatarPreview"
                />
                <span className="editProfileAvatarOverlay">変更</span>
                <input
                  type="file"
                  name="profileImage"
                  accept=".png,.jpg,.jpeg"
                  style={{ display: "none" }}
                  onChange={handleProfileImageChange}
                />
              </label>
            </div>
            <div className="editProfileFields">
              <div className="editProfileField">
                <label htmlFor="name" className="editProfileLabel">
                  ユーザー名
                </label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  autoComplete="username"
                  className="editProfileInput"
                  defaultValue={loggedInUser.name}
                  ref={nameRef}
                />
              </div>
              <div className="editProfileField">
                <label htmlFor="desc" className="editProfileLabel">
                  自己紹介
                </label>
                <input
                  id="desc"
                  type="text"
                  name="desc"
                  className="editProfileInput"
                  defaultValue={loggedInUser.desc}
                  ref={descRef}
                />
              </div>
              <div className="editProfileField">
                <label htmlFor="city" className="editProfileLabel">
                  出身
                </label>
                <input
                  id="city"
                  type="text"
                  name="city"
                  className="editProfileInput"
                  defaultValue={loggedInUser.city}
                  ref={cityRef}
                />
              </div>
            </div>
            <div className="editProfileButtons">
              <button type="submit" className="editProfileSaveButton">
                保存
              </button>
              <button
                type="button"
                className="editProfileCancelButton"
                onClick={() => navigate(`/profile/${loggedInUser.id}`)}
              >
                キャンセル
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
