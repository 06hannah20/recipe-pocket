"use client";

import { useEffect, useState } from "react";

const DISMISSED_KEY = "recipe-pocket-install-guide-dismissed";

export default function InstallGuideBanner() {
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIOS(ios);

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in window.navigator &&
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

    const dismissed = window.localStorage.getItem(DISMISSED_KEY) === "1";

    if (!isStandalone && !dismissed) {
      setVisible(true);
    }
  }, []);

  const handleClose = () => {
    window.localStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto max-w-md px-4">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-neutral-900">
              ホーム画面に追加して使うと便利です
            </p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              {isIOS
                ? "ブラウザの「共有」ボタンから「ホーム画面に追加」を押して使ってね。"
                : "ブラウザの「メニュー（⋮）」から「ホーム画面に追加」を押して使ってね。"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}