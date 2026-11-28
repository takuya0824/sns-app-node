import React from "react";
import ComingSoon from "../../components/comingSoon/ComingSoon";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import "./Settings.css";

export default function Settings() {
  return (
    <>
      <Topbar />
      <div className="settingsContainer">
        <Sidebar />
        <div className="settingsWrapper">
          <ComingSoon title="設定" />
        </div>
      </div>
    </>
  );
}
