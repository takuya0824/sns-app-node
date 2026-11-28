import React from "react";
import ComingSoon from "../../components/comingSoon/ComingSoon";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import "./Bookmarks.css";

export default function Bookmarks() {
  return (
    <>
      <Topbar />
      <div className="bookmarksContainer">
        <Sidebar />
        <div className="bookmarksWrapper">
          <ComingSoon title="ブックマーク" />
        </div>
      </div>
    </>
  );
}
