import React from "react";
import ComingSoon from "../../components/comingSoon/ComingSoon";
import Sidebar from "../../components/sidebar/Sidebar";
import Topbar from "../../components/topbar/Topbar";
import "./Search.css";

export default function uSearch() {
  return (
    <>
      <Topbar />
      <div className="searchContainer">
        <Sidebar />
        <div className="searchWrapper">
          <ComingSoon title="検索" />
        </div>
      </div>
    </>
  );
}
