"use client";

import { useState } from "react";

export default function InstallGuideBanner() {
  const [open, setOpen] = useState(true);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483647,
        backgroundColor: "rgba(0, 0, 0, 0.55)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          backgroundColor: "#ffffff",
          color: "#111111",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
        }}
      >
        <p style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>
          ホーム画面に追加して使うと便利です
        </p>
        <p style={{ fontSize: "13px", lineHeight: 1.6, marginTop: "8px", color: "#333333" }}>
          iPhoneは「共有」マークから「ホーム画面に追加」、Androidは右上の「メニュー（⋮）」から「ホーム画面に追加」を押して使ってね。
        </p>
        <p style={{ fontSize: "12px", lineHeight: 1.5, marginTop: "10px", color: "#555555", textAlign: "right" }}>
          なつ美より
        </p>
        <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{
              backgroundColor: "#111111",
              color: "#ffffff",
              border: "none",
              borderRadius: "10px",
              padding: "10px 20px",
              fontSize: "13px",
              fontWeight: 700,
            }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}