import React from "react";
import ComingSoon from "../../components/comingSoon/ComingSoon";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import "./Messages.css";

export default function Messages() {
  return (
    <>
      <Topbar />
      <div className="messagesContainer">
        <Sidebar />
        <div className="messagesWrapper">
          <ComingSoon title="メッセージ" />
        </div>
      </div>
    </>
  );
}
