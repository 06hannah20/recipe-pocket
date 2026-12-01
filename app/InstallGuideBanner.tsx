"use client";

import { useEffect, useState } from "react";

const DISMISS_KEY = "recipe_pocket_hide_install_guide_v1";

export default function InstallGuideBanner() {
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    try {
      const hidden = localStorage.getItem(DISMISS_KEY) === "true";
      if (!hidden) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, []);

  const handleClose = () => {
    if (dontShowAgain) {
      try {
        localStorage.setItem(DISMISS_KEY, "true");
      } catch {
        // 保存失敗時は無視
      }
    }
    setOpen(false);
  };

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

        <label
          style={{
            marginTop: "12px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13px",
            color: "#333333",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            style={{ width: "16px", height: "16px" }}
          />
          今後この表示しない
        </label>

        <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={handleClose}
            style={{
              backgroundColor: "#111111",
              color: "#ffffff",
              border: "none",
              borderRadius: "10px",
              padding: "10px 20px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}