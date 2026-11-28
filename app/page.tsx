// 共有シート（Web Share Target）やURLクエリからの受け取り
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const sharedTitle = (params.get("title") || "").trim();
    const sharedText = (params.get("text") || "").trim();
    const sharedUrl = (params.get("url") || "").trim();

    // text や title の中にURLが含まれているケースに対応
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

    // 受け取り後にURLのクエリを掃除して見やすくする
    if (sharedTitle || sharedText || sharedUrl) {
      window.history.replaceState({}, "", "/");
    }
  }, []);