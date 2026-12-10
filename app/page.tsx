"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type Recipe = {
  id: string;
  title: string;
  url: string;
  category: string;
  ingredients: string;
  tags: string[];
  cookTimeMinutes: number | null;
  kidFriendly: boolean;
  memo: string;
  favorite: boolean;
  createdAt: string;
};

const STORAGE_KEY = "recipe_pocket_recipes_v1";
const AI_USAGE_KEY = "recipe_pocket_ai_usage_v1";
const DAILY_AI_LIMIT = 30;

const PRESET_TAGS = [
  "#ワインに合う",
  "#おつまみ",
  "#作り置き",
  "#時短",
  "#お弁当",
  "#ヘルシー",
  "#おもてなし",
  "#リピ確定",
];

const TAG_COLOR_PALETTE = [
  "border-rose-200 bg-rose-100/90 text-rose-800 hover:bg-rose-200/80",
  "border-amber-200 bg-amber-100/90 text-amber-800 hover:bg-amber-200/80",
  "border-emerald-200 bg-emerald-100/90 text-emerald-800 hover:bg-emerald-200/80",
  "border-sky-200 bg-sky-100/90 text-sky-800 hover:bg-sky-200/80",
  "border-violet-200 bg-violet-100/90 text-violet-800 hover:bg-violet-200/80",
  "border-pink-200 bg-pink-100/90 text-pink-800 hover:bg-pink-200/80",
  "border-teal-200 bg-teal-100/90 text-teal-800 hover:bg-teal-200/80",
  "border-indigo-200 bg-indigo-100/90 text-indigo-800 hover:bg-indigo-200/80",
];

const TAG_ACTIVE_PALETTE = [
  "border-rose-500 bg-rose-500 text-white",
  "border-amber-500 bg-amber-500 text-white",
  "border-emerald-600 bg-emerald-600 text-white",
  "border-sky-500 bg-sky-500 text-white",
  "border-violet-500 bg-violet-500 text-white",
  "border-pink-500 bg-pink-500 text-white",
  "border-teal-600 bg-teal-600 text-white",
  "border-indigo-500 bg-indigo-500 text-white",
];

function getTagColorIndex(tag: string): number {
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) {
    hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  }
  return hash % TAG_COLOR_PALETTE.length;
}

function getTagClasses(tag: string, active = false): string {
  const idx = getTagColorIndex(tag);
  return active ? TAG_ACTIVE_PALETTE[idx] : TAG_COLOR_PALETTE[idx];
}

function getCategoryBadgeClasses(category: string): string {
  switch (category) {
    case "主菜":
      return "border-rose-200 bg-rose-100 text-rose-800";
    case "副菜":
      return "border-amber-200 bg-amber-100 text-amber-800";
    case "汁物・スープ":
      return "border-sky-200 bg-sky-100 text-sky-800";
    case "ごはん・麺":
      return "border-violet-200 bg-violet-100 text-violet-800";
    case "おやつ・離乳食":
      return "border-pink-200 bg-pink-100 text-pink-800";
    default:
      return "border-emerald-200 bg-emerald-100 text-emerald-800";
  }
}

const INITIAL_RECIPES: Recipe[] = [];

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseTags(raw: string): string[] {
  const parts = raw
    .split(/[,、\s]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .map((t) => (t.startsWith("#") || t.startsWith("＃") ? `#${t.slice(1)}` : `#${t}`));

  return Array.from(new Set(parts));
}

function toggleTagInString(currentRaw: string, tag: string): string {
  const normalized = tag.startsWith("#") ? tag : `#${tag}`;
  const current = parseTags(currentRaw);
  const exists = current.includes(normalized);
  const next = exists
    ? current.filter((t) => t !== normalized)
    : [...current, normalized];
  return next.join(", ");
}

export default function RecipePocketPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loaded, setLoaded] = useState(false);

  // 新規追加フォームの開閉状態
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);

  // 検索・タグ絞り込み・音声入力の状態
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // 新規登録フォームの状態
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("主菜");
  const [ingredients, setIngredients] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [cookTime, setCookTime] = useState("10");
  const [kidFriendly, setKidFriendly] = useState(true);
  const [memo, setMemo] = useState("");

  // 編集中のレシピIDと編集フォームの状態
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editCategory, setEditCategory] = useState("主菜");
  const [editIngredients, setEditIngredients] = useState("");
  const [editTagsInput, setEditTagsInput] = useState("");
  const [editCookTime, setEditCookTime] = useState("10");
  const [editKidFriendly, setEditKidFriendly] = useState(true);
  const [editMemo, setEditMemo] = useState("");
  const [isEditExtracting, setIsEditExtracting] = useState(false);
  const [editAiStatus, setEditAiStatus] = useState("");

  // AI食材抽出の状態
  const [isExtracting, setIsExtracting] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [aiCountToday, setAiCountToday] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Recipe[];
        setRecipes(
          parsed.map((r) => ({
            ...r,
            tags: Array.isArray(r.tags) ? r.tags : [],
          }))
        );
      } else {
        setRecipes(INITIAL_RECIPES);
      }
    } catch {
      setRecipes(INITIAL_RECIPES);
    } finally {
      setLoaded(true);
    }

    try {
      const rawUsage = localStorage.getItem(AI_USAGE_KEY);
      if (rawUsage) {
        const parsed = JSON.parse(rawUsage) as { date?: string; count?: number };
        if (parsed.date === getTodayKey() && typeof parsed.count === "number") {
          setAiCountToday(parsed.count);
        }
      }
    } catch {
      // 読み込み失敗時は無視
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const sharedTitle = (params.get("title") || "").trim();
    const sharedText = (params.get("text") || "").trim();
    const sharedUrl = (params.get("url") || "").trim();

    const urlRegex = /(https?:\/\/[^\s]+)/i;
    const extractedUrl =
      sharedUrl ||
      sharedText.match(urlRegex)?.[1] ||
      sharedTitle.match(urlRegex)?.[1] ||
      "";

    const cleanedText = sharedText.replace(urlRegex, "").trim();
    const nextTitle = sharedTitle || cleanedText.slice(0, 80);

    if (extractedUrl) {
      setUrl(extractedUrl);
    }
    if (nextTitle) {
      setTitle((prev) => prev || nextTitle);
    }
    if (cleanedText && cleanedText !== nextTitle) {
      setMemo((prev) => prev || cleanedText);
    }

    if (sharedTitle || sharedText || sharedUrl) {
      setIsAddFormOpen(true);
      window.history.replaceState({}, "", "/");
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
    } catch {
      // 保存失敗時は無視
    }
  }, [recipes, loaded]);

  const recordAiUsage = () => {
    const today = getTodayKey();
    const nextCount = aiCountToday + 1;
    setAiCountToday(nextCount);
    try {
      localStorage.setItem(AI_USAGE_KEY, JSON.stringify({ date: today, count: nextCount }));
    } catch {
      // 保存失敗時は無視
    }
  };

  const handleExtractIngredients = async () => {
    if (!title.trim() && !memo.trim()) {
      setAiStatus("先に「料理名」か「メモ・作り方」を入力してみてください。");
      return;
    }

    if (aiCountToday >= DAILY_AI_LIMIT) {
      setAiStatus(`本日のAI自動入力の上限（${DAILY_AI_LIMIT}回）に達しました。明日またお試しください。`);
      return;
    }

    setIsExtracting(true);
    setAiStatus("AIが食材を抽出しています…");

    try {
      const res = await fetch("/api/extract-ingredients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          memo: memo.trim(),
          url: url.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ingredients) {
        setAiStatus(data?.error || "食材の自動入力に失敗しました。");
        return;
      }

      setIngredients(data.ingredients);
      recordAiUsage();
      setAiStatus("食材を自動入力しました。必要に応じて微調整してください。");
    } catch {
      setAiStatus("通信エラーが発生しました。時間をおいてもう一度お試しください。");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleExtractEditIngredients = async () => {
    if (!editTitle.trim() && !editMemo.trim()) {
      setEditAiStatus("先に「料理名」か「メモ」を入力してみてください。");
      return;
    }

    if (aiCountToday >= DAILY_AI_LIMIT) {
      setEditAiStatus(`本日のAI自動入力の上限（${DAILY_AI_LIMIT}回）に達しました。`);
      return;
    }

    setIsEditExtracting(true);
    setEditAiStatus("AIが食材を抽出しています…");

    try {
      const res = await fetch("/api/extract-ingredients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          memo: editMemo.trim(),
          url: editUrl.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ingredients) {
        setEditAiStatus(data?.error || "食材の自動入力に失敗しました。");
        return;
      }

      setEditIngredients(data.ingredients);
      recordAiUsage();
      setEditAiStatus("食材を自動入力しました。");
    } catch {
      setEditAiStatus("通信エラーが発生しました。");
    } finally {
      setIsEditExtracting(false);
    }
  };

  const handleVoiceSearch = () => {
    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    if (!SpeechRecognitionCtor) {
      setVoiceStatus("このブラウザは音声認識に未対応です。Chromeなどで試してみてください。");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      setVoiceStatus("音声入力を停止しました");
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "ja-JP";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      setSearchQuery(transcript);
      setVoiceStatus(`認識結果：「${transcript}」`);
    };

    recognition.onerror = () => {
      setVoiceStatus("音声を聞き取れませんでした。マイクの許可を確認してもう一度お試しください。");
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    setVoiceStatus("話しかけてください…（例：「鶏むね肉と豆腐」「10分以内」「ワインに合う」）");
    recognition.start();
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) => {
      (r.tags || []).forEach((t) => set.add(t));
    });
    return Array.from(set);
  }, [recipes]);

  const parsedFilters = useMemo(() => {
    const raw = searchQuery.trim();
    const lower = raw.toLowerCase();

    const maxTimeMatch = raw.match(/(\d+)\s*分\s*(以内|以下|くらい|位)/);
    const maxMinutes = maxTimeMatch ? Number(maxTimeMatch[1]) : null;

    const wantsKidFriendly =
      raw.includes("子ども") ||
      raw.includes("子供") ||
      raw.includes("キッズ") ||
      raw.includes("食べられる");

    const cleanedKeywords = raw
      .replace(/(\d+)\s*分\s*(以内|以下|くらい|位)/g, " ")
      .replace(/(子ども向け|子供向け|子どもが食べられる|子供が食べられる|子ども|子供|キッズ|簡単|簡単な|料理|レシピ|を探して|を作って|保存済み|前に保存した)/g, " ")
      .replace(/(と|や|で|の|を使った|を使った料理|を)/g, " ")
      .split(/\s+/)
      .map((w) => w.trim().replace(/^[#＃]/, ""))
      .filter((w) => w.length > 0);

    return {
      raw,
      lower,
      maxMinutes,
      wantsKidFriendly,
      keywords: cleanedKeywords,
    };
  }, [searchQuery]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (onlyFavorites && !r.favorite) return false;
      if (selectedTag && !(r.tags || []).includes(selectedTag)) return false;
      if (parsedFilters.wantsKidFriendly && !r.kidFriendly) return false;
      if (
        parsedFilters.maxMinutes !== null &&
        (r.cookTimeMinutes === null || r.cookTimeMinutes > parsedFilters.maxMinutes)
      ) {
        return false;
      }

      if (parsedFilters.keywords.length > 0) {
        const tagsJoined = (r.tags || []).join(" ");
        const haystack = `${r.title} ${r.category} ${r.ingredients} ${tagsJoined} ${r.memo}`.toLowerCase();
        const matchesAll = parsedFilters.keywords.every((kw) =>
          haystack.includes(kw.toLowerCase())
        );
        if (!matchesAll) return false;
      }
      return true;
    });
  }, [recipes, onlyFavorites, selectedTag, parsedFilters]);

  const handleAddRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedTime = cookTime.trim() === "" ? null : Number(cookTime);
    const newRecipe: Recipe = {
      id: `${Date.now()}`,
      title: title.trim(),
      url: url.trim(),
      category,
      ingredients: ingredients.trim(),
      tags: parseTags(tagsInput),
      cookTimeMinutes: Number.isFinite(parsedTime) ? parsedTime : null,
      kidFriendly,
      memo: memo.trim(),
      favorite: false,
      createdAt: new Date().toISOString(),
    };

    setRecipes((prev) => [newRecipe, ...prev]);
    setTitle("");
    setUrl("");
    setIngredients("");
    setTagsInput("");
    setMemo("");
    setAiStatus("");
    setIsAddFormOpen(false);
  };

  const startEditing = (recipe: Recipe) => {
    setEditingId(recipe.id);
    setEditTitle(recipe.title);
    setEditUrl(recipe.url);
    setEditCategory(recipe.category);
    setEditIngredients(recipe.ingredients);
    setEditTagsInput((recipe.tags || []).join(", "));
    setEditCookTime(recipe.cookTimeMinutes !== null ? String(recipe.cookTimeMinutes) : "");
    setEditKidFriendly(recipe.kidFriendly);
    setEditMemo(recipe.memo);
    setEditAiStatus("");
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditAiStatus("");
  };

  const handleSaveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;

    const parsedTime = editCookTime.trim() === "" ? null : Number(editCookTime);
    const updatedTags = parseTags(editTagsInput);

    setRecipes((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              title: editTitle.trim(),
              url: editUrl.trim(),
              category: editCategory,
              ingredients: editIngredients.trim(),
              tags: updatedTags,
              cookTimeMinutes: Number.isFinite(parsedTime) ? parsedTime : null,
              kidFriendly: editKidFriendly,
              memo: editMemo.trim(),
            }
          : r
      )
    );
    if (selectedTag && !updatedTags.includes(selectedTag)) {
      setSelectedTag(null);
    }
    setEditingId(null);
    setEditAiStatus("");
  };

  const toggleFavorite = (id: string) => {
    setRecipes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r))
    );
  };

  const deleteRecipe = (id: string) => {
    if (editingId === id) {
      setEditingId(null);
    }
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  const newFormTags = useMemo(() => parseTags(tagsInput), [tagsInput]);
  const editFormTags = useMemo(() => parseTags(editTagsInput), [editTagsInput]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-b from-emerald-50/70 via-neutral-100 to-stone-100 text-neutral-900">
      {/* 柔らかな光の滲み演出（背景） */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-emerald-100/70 blur-3xl" />
        <div className="absolute top-44 -left-20 h-72 w-72 rounded-full bg-white/80 blur-3xl" />
        <div className="absolute bottom-16 -right-16 h-80 w-80 rounded-full bg-neutral-200/50 blur-3xl" />
      </div>

      {/* 最上部＆ヘッダー（薄めグリーン） */}
      <header className="sticky top-0 z-20 border-b border-emerald-200/80 bg-emerald-100/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-wide text-neutral-900">
              🌿 マイレシピメモ
            </h1>
            <p className="mt-1 text-xs leading-relaxed tracking-wide text-emerald-950/75">
              snsでいいねや保存したレシピのURLをここに集約🍽️
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-wide transition ${
              onlyFavorites
                ? "border-emerald-700 bg-emerald-700 text-white shadow-[0_0_14px_rgba(16,185,129,0.2)]"
                : "border-emerald-300/80 bg-white/90 text-neutral-700 hover:border-emerald-400 hover:bg-white"
            }`}
          >
            {onlyFavorites ? "★ お気に入りのみ" : "☆ お気に入り"}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl space-y-5 px-4 py-6">
        {/* 最上部：新規追加ボタン ＆ 展開時の入力フォーム */}
        <section>
          {!isAddFormOpen ? (
            <button
              type="button"
              onClick={() => setIsAddFormOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-600/80 bg-neutral-700 px-5 py-3.5 text-sm font-semibold tracking-wider text-white shadow-[0_6px_22px_rgba(0,0,0,0.12)] transition hover:bg-neutral-600 active:scale-[0.995]"
            >
              <span>マイレシピメモ新規追加＋</span>
            </button>
          ) : (
            <form
              onSubmit={handleAddRecipe}
              className="space-y-4 rounded-2xl border border-neutral-300/80 bg-white/90 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.06)] backdrop-blur-md"
            >
              <div className="flex items-center justify-between border-b border-neutral-200/80 pb-3">
                <h2 className="text-sm font-semibold tracking-wide text-neutral-900">
                  マイレシピメモ新規追加
                </h2>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] text-neutral-500">
                    AI {aiCountToday}/{DAILY_AI_LIMIT}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddFormOpen(false)}
                    className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs text-neutral-600 transition hover:border-neutral-500 hover:text-neutral-900"
                  >
                    ✕ 閉じる
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium tracking-wide text-neutral-700">
                  料理名（必須）
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例：鮭のホイル焼き"
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium tracking-wide text-neutral-700">
                  参考URL
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium tracking-wide text-neutral-700">
                    カテゴリ
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3 py-2 text-base text-neutral-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  >
                    <option value="主菜">主菜</option>
                    <option value="副菜">副菜</option>
                    <option value="汁物・スープ">汁物・スープ</option>
                    <option value="ごはん・麺">ごはん・麺</option>
                    <option value="おやつ・離乳食">おやつ・離乳食</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium tracking-wide text-neutral-700">
                    目安時間（分）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={cookTime}
                    onChange={(e) => setCookTime(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium tracking-wide text-neutral-700">
                    食材（カンマ区切り）
                  </label>
                  <button
                    type="button"
                    onClick={handleExtractIngredients}
                    disabled={isExtracting}
                    className="rounded-full border border-emerald-300/80 bg-emerald-100/80 px-2.5 py-0.5 text-xs font-medium text-emerald-900 transition hover:bg-emerald-200/80 disabled:opacity-50"
                  >
                    {isExtracting ? "抽出中…" : "AIで自動入力"}
                  </button>
                </div>
                <input
                  type="text"
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder="例：生鮭, しめじ, バター"
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
                {aiStatus && (
                  <p className="mt-1.5 text-xs text-neutral-600">{aiStatus}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium tracking-wide text-neutral-700">
                  タグ（カンマ・スペース区切り）
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="例：#時短, #作り置き"
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_TAGS.map((tag) => {
                    const selected = newFormTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setTagsInput((prev) => toggleTagInString(prev, tag))
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${getTagClasses(
                          tag,
                          selected
                        )}`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-neutral-700">
                <input
                  type="checkbox"
                  checked={kidFriendly}
                  onChange={(e) => setKidFriendly(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-400 accent-emerald-700"
                />
                子ども向け・取り分けOK
              </label>

              <div>
                <label className="block text-xs font-medium tracking-wide text-neutral-700">
                  メモ・作り方ポイント
                </label>
                <textarea
                  rows={3}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="味付けのメモやアレンジなど"
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddFormOpen(false)}
                  className="w-1/3 rounded-xl border border-neutral-300 bg-white py-2.5 text-xs font-medium tracking-wide text-neutral-700 transition hover:bg-neutral-100"
                >
                  閉じる
                </button>
                <button
                  type="submit"
                  className="w-2/3 rounded-xl border border-neutral-600/80 bg-neutral-700 py-2.5 text-sm font-semibold tracking-wider text-white shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition hover:bg-neutral-600"
                >
                  保存する
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 検索＋タグ絞り込み＋レシピ一覧 */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-neutral-200/90 bg-white/85 p-4 shadow-[0_8px_24px_rgba(0,0,0,0.04)] backdrop-blur-md">
            <label htmlFor="recipe-search" className="block text-xs font-semibold tracking-wider text-neutral-800">
              検索・音声入力
            </label>
            <div className="mt-2.5 flex gap-2">
              <input
                id="recipe-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="例：鶏むね肉 / 10分以内 / ワインに合う"
                className="flex-1 rounded-xl border border-neutral-300 bg-white/90 px-3.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleVoiceSearch}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold tracking-wide transition ${
                  isListening
                    ? "animate-pulse border-emerald-500 bg-emerald-500 text-white"
                    : "border-emerald-300 bg-emerald-100 text-emerald-950 hover:bg-emerald-200"
                }`}
              >
                {isListening ? "停止" : "🎤 音声"}
              </button>
              {(searchQuery || selectedTag) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedTag(null);
                    setVoiceStatus("");
                  }}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-600 transition hover:bg-neutral-100"
                >
                  クリア
                </button>
              )}
            </div>

            {voiceStatus && (
              <p className="mt-2 text-xs text-neutral-600">{voiceStatus}</p>
            )}

            {allTags.length > 0 && (
              <div className="mt-3.5 border-t border-neutral-200/70 pt-3">
                <p className="mb-2 text-[11px] font-medium tracking-wider text-neutral-500">
                  タグで絞り込み
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((tag) => {
                    const active = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(active ? null : tag)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${getTagClasses(
                          tag,
                          active
                        )}`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(parsedFilters.wantsKidFriendly || parsedFilters.maxMinutes !== null) && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {parsedFilters.wantsKidFriendly && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-100/80 px-2.5 py-0.5 font-medium text-emerald-900">
                    子ども向け条件を認識
                  </span>
                )}
                {parsedFilters.maxMinutes !== null && (
                  <span className="rounded-full border border-sky-200 bg-sky-100/80 px-2.5 py-0.5 font-medium text-sky-900">
                    {parsedFilters.maxMinutes}分以内を認識
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold tracking-wider text-neutral-700">
              保存済みレシピ（{filteredRecipes.length}件）
            </h2>
          </div>

          {filteredRecipes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white/75 p-8 text-center text-xs leading-relaxed text-neutral-500 backdrop-blur-xs">
              {recipes.length === 0
                ? "まだレシピが登録されていません。上の「マイレシピメモ新規追加＋」から集約してみてください。"
                : "条件に合うレシピが見つかりませんでした。検索条件やタグを変えてみてください。"}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredRecipes.map((recipe) => {
                const isEditing = editingId === recipe.id;

                return (
                  <article
                    key={recipe.id}
                    className="rounded-2xl border border-neutral-200/90 bg-white/88 p-4 shadow-[0_6px_22px_rgba(0,0,0,0.04)] backdrop-blur-md transition hover:border-neutral-300"
                  >
                    {isEditing ? (
                      <form onSubmit={(e) => handleSaveEdit(e, recipe.id)} className="space-y-3">
                        <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2">
                          <h3 className="text-xs font-semibold tracking-wide text-neutral-900">
                            レシピを編集
                          </h3>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            className="text-xs text-neutral-500 hover:text-neutral-900"
                          >
                            キャンセル
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700">
                            料理名（必須）
                          </label>
                          <input
                            type="text"
                            required
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700">
                            参考URL
                          </label>
                          <input
                            type="url"
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            placeholder="https://..."
                            className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-medium text-neutral-700">
                              カテゴリ
                            </label>
                            <select
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                            >
                              <option value="主菜">主菜</option>
                              <option value="副菜">副菜</option>
                              <option value="汁物・スープ">汁物・スープ</option>
                              <option value="ごはん・麺">ごはん・麺</option>
                              <option value="おやつ・離乳食">おやつ・離乳食</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700">
                              目安時間（分）
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={240}
                              value={editCookTime}
                              onChange={(e) => setEditCookTime(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-medium text-neutral-700">
                              食材（カンマ区切り）
                            </label>
                            <button
                              type="button"
                              onClick={handleExtractEditIngredients}
                              disabled={isEditExtracting}
                              className="rounded-full border border-emerald-300/80 bg-emerald-100/80 px-2.5 py-0.5 text-xs font-medium text-emerald-900 hover:bg-emerald-200 disabled:opacity-50"
                            >
                              {isEditExtracting ? "抽出中…" : "AIで自動入力"}
                            </button>
                          </div>
                          <input
                            type="text"
                            value={editIngredients}
                            onChange={(e) => setEditIngredients(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                          />
                          {editAiStatus && (
                            <p className="mt-1 text-xs text-neutral-600">{editAiStatus}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700">
                            タグ（カンマ・スペース区切り）
                          </label>
                          <input
                            type="text"
                            value={editTagsInput}
                            onChange={(e) => setEditTagsInput(e.target.value)}
                            placeholder="例：#ワインに合う, #おつまみ"
                            className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                          />
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {PRESET_TAGS.map((tag) => {
                              const selected = editFormTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() =>
                                    setEditTagsInput((prev) => toggleTagInString(prev, tag))
                                  }
                                  className={`rounded-full border px-2 py-0.5 text-xs font-medium transition ${getTagClasses(
                                    tag,
                                    selected
                                  )}`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-neutral-700">
                          <input
                            type="checkbox"
                            checked={editKidFriendly}
                            onChange={(e) => setEditKidFriendly(e.target.checked)}
                            className="h-4 w-4 rounded border-neutral-400 accent-emerald-700"
                          />
                          子ども向け・取り分けOK
                        </label>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700">
                            メモ・作り方ポイント
                          </label>
                          <textarea
                            rows={2}
                            value={editMemo}
                            onChange={(e) => setEditMemo(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-base text-neutral-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={cancelEditing}
                            className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            やめる
                          </button>
                          <button
                            type="submit"
                            className="rounded-xl border border-neutral-600/80 bg-neutral-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-600"
                          >
                            変更を保存
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getCategoryBadgeClasses(
                                  recipe.category
                                )}`}
                              >
                                {recipe.category}
                              </span>
                              {recipe.cookTimeMinutes !== null && (
                                <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[11px] text-neutral-600">
                                  ⏱ 約{recipe.cookTimeMinutes}分
                                </span>
                              )}
                              {recipe.kidFriendly && (
                                <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                                  子ども向け
                                </span>
                              )}
                            </div>
                            <h3 className="mt-2 text-base font-semibold tracking-wide text-neutral-900">
                              {recipe.title}
                            </h3>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleFavorite(recipe.id)}
                              aria-label="お気に入り切替"
                              className="rounded-lg px-1.5 py-1 text-base text-neutral-800 transition hover:bg-neutral-100"
                            >
                              {recipe.favorite ? "★" : "☆"}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditing(recipe)}
                              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:border-neutral-400 hover:bg-neutral-50"
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRecipe(recipe.id)}
                              className="rounded-lg px-1.5 py-1 text-xs text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
                            >
                              削除
                            </button>
                          </div>
                        </div>

                        {recipe.tags && recipe.tags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {recipe.tags.map((tag) => {
                              const active = selectedTag === tag;
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() =>
                                    setSelectedTag((prev) => (prev === tag ? null : tag))
                                  }
                                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${getTagClasses(
                                    tag,
                                    active
                                  )}`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {recipe.ingredients && (
                          <p className="mt-2.5 text-xs leading-relaxed text-neutral-600">
                            <span className="font-semibold text-neutral-800">食材：</span>
                            {recipe.ingredients}
                          </p>
                        )}

                        {recipe.memo && (
                          <p className="mt-2 rounded-xl border border-neutral-200/70 bg-neutral-50/90 px-3 py-2 text-xs leading-relaxed text-neutral-700">
                            {recipe.memo}
                          </p>
                        )}

                        {recipe.url && (
                          <p className="mt-2.5">
                            <a
                              href={recipe.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 underline decoration-emerald-400 underline-offset-4 transition hover:text-emerald-950"
                            >
                              <span>参考レシピを開く</span>
                              <span>↗</span>
                            </a>
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}