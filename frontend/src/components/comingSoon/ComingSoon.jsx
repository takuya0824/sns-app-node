import React from "react";
import "./ComingSoon.css";

export default function ComingSoon({ title }) {
  return (
    <>
      <div className="comingSoonContainer">
        <div className="comingSoonIcon">🚧</div>
        <h2 className="comingSoonTitle">{title}</h2>
        <p className="comingSoonText">この画面は現在作成中です</p>
      </div>
    </>
  );
}
