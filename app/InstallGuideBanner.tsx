"use client";

import { useEffect, useState } from "react";

const ACKNOWLEDGED_KEY = "recipe-pocket-install-guide-ok";

export default function InstallGuideBanner() {
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const params = new URLSearchParams(window.location.search);
    if (params.get("reset") === "1") {
      window.localStorage.removeItem(ACKNOWLEDGED_KEY);
      setVisible(true);
      return;
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in window.navigator &&
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

    const acknowledged = window.localStorage.getItem(ACKNOWLEDGED_KEY) === "1";

    if (!isStandalone && !acknowledged) {
      setVisible(true);
    }
  }, []);

  const handleConfirm = () => {
    window.localStorage.setItem(ACKNOWLEDGED_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-2xl">
        <p className="text-base font-bold">
          ホーム画面に追加して使うと便利です
        </p>
        <p className="mt-2 text-xs leading-relaxed text-neutral-700">
          {isIOS
            ? "下の「共有」マークから「ホーム画面に追加」を押して使ってね。"
            : "または右上の「メニュー（⋮）」から「ホーム画面に追加」を押して使ってね。なつ美より"}
        </p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}