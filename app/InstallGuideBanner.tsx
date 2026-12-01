"use client";

import { useEffect, useState } from "react";

const DISMISS_KEY = "recipe_pocket_hide_install_guide_v1";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallGuideBanner() {
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // すでにホーム画面（スタンドアロンモード）から開いている場合は表示しない
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // 「今後表示しない」が保存されていれば表示しない
    try {
      if (localStorage.getItem(DISMISS_KEY) === "true") return;
    } catch {
      // 読み込み失敗時は続行
    }

    const ua = window.navigator.userAgent;
    const iosDetected = /iPad|iPhone|iPod/.test(ua);
    setIsIos(iosDetected);

    // Android / PC Chrome などの直接インストールイベントを捕捉
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setOpen(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // iPhoneの場合は少し遅らせて手順ガイドを表示
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (iosDetected) {
      timer = setTimeout(() => {
        setOpen(true);
      }, 1200);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const saveDismissPreference = () => {
    if (dontShowAgain) {
      try {
        localStorage.setItem(DISMISS_KEY, "true");
      } catch {
        // 保存失敗時は無視
      }
    }
  };

  // Android / PC で「ホームに追加する」を押したとき
  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      handleClose();
      return;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      try {
        localStorage.setItem(DISMISS_KEY, "true");
      } catch {
        // 無視
      }
    } else {
      saveDismissPreference();
    }
    setDeferredPrompt(null);
    setOpen(false);
  };

  // 閉じる（iPhoneのOK、またはAndroid/PCのあとで）
  const handleClose = () => {
    saveDismissPreference();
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
        {deferredPrompt ? (
          <>
            <p style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>
              ホーム画面に追加しますか？
            </p>
            <p style={{ fontSize: "13px", lineHeight: 1.6, marginTop: "8px", color: "#333333" }}>
              「追加する」を押すとスマホのホーム画面にアイコンが保存され、いつでもすぐ開けます。
            </p>
          </>
        ) : isIos ? (
          <>
            <p style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>
              ホーム画面に追加して使うと便利です
            </p>
            <p style={{ fontSize: "13px", lineHeight: 1.6, marginTop: "8px", color: "#333333" }}>
              画面下の <strong>「共有（□↑）」</strong> を押して、メニューの <strong>「ホーム画面に追加」</strong> を選ぶだけで保存できます。
            </p>
          </>
        ) : null}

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

        <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          {deferredPrompt ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                style={{
                  backgroundColor: "#f3f4f6",
                  color: "#333333",
                  border: "none",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                あとで
              </button>
              <button
                type="button"
                onClick={handleInstallClick}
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
                追加する
              </button>
            </>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}