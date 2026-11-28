import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY が設定されていません。" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const title = String(body?.title ?? "").trim().slice(0, 120);
    const memo = String(body?.memo ?? "").trim().slice(0, 2000);
    const url = String(body?.url ?? "").trim().slice(0, 500);

    if (!title && !memo && !url) {
      return NextResponse.json(
        { error: "料理名かメモを入力してください。" },
        { status: 400 }
      );
    }

    const prompt = `
あなたはレシピの食材抽出アシスタントです。
以下のレシピ情報から、必要な食材名を抽出し、「読点またはカンマ区切りの1行テキスト」のみで出力してください。
説明文や前置き、箇条書き、番号は一切不要です。分量は原則省き、買い出しや検索で使いやすい食材名にしてください（例：鶏むね肉, 絹豆腐, ねぎ, だし）。
メモに材料が書かれていない場合は、料理名から一般的な材料を推測してください。

【料理名】${title || "未入力"}
【メモ・作り方】${memo || "なし"}
【参考URL】${url || "なし"}
`.trim();

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 200,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API error:", errText);
      return NextResponse.json(
        { error: "AIからの応答取得に失敗しました。" },
        { status: 502 }
      );
    }

    const data = await response.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

    // 改行や余計な記号を整理してカンマ区切りに整える
    const cleanedIngredients = rawText
      .replace(/^食材[:：]\s*/i, "")
      .replace(/\n+/g, ", ")
      .replace(/、/g, ", ")
      .replace(/\s*,\s*/g, ", ")
      .replace(/^,\s*|,\s*$/g, "")
      .trim();

    if (!cleanedIngredients) {
      return NextResponse.json(
        { error: "食材を抽出できませんでした。" },
        { status: 422 }
      );
    }

    return NextResponse.json({ ingredients: cleanedIngredients });
  } catch (error) {
    console.error("Extract ingredients error:", error);
    return NextResponse.json(
      { error: "予期しないエラーが発生しました。" },
      { status: 500 }
    );
  }
}