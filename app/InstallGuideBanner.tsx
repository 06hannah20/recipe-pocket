"use client";

import { useState } from "react";

export default function InstallGuideBanner() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-6 z-[9999] mx-auto max-w-md px-4">
      <div className="rounded-2xl border-2 border-neutral-900 bg-white p-4 text-neutral-900 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold">
              ホーム画面に追加して使うと便利です
            </p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-700">
              ブラウザの下にある「共有」マークまたは「メニュー（⋮）」から「ホーム画面に追加」を押して使ってね。なつ美より
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="shrink-0 rounded-lg bg-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-800"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}