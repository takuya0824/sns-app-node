import React from "react";
import ComingSoon from "../../components/comingSoon/ComingSoon";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import "./Notifications.css";

export default function Notifications() {
  return (
    <>
      <Topbar />
      <div className="notificationsContainer">
        <Sidebar />
        <div className="notificationsWrapper">
          <ComingSoon title="通知" />
        </div>
      </div>
    </>
  );
}
