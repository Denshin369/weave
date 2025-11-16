import { GoogleGenerativeAI } from "@google/generative-ai";

// クライアントサイドでのみ初期化（サーバーサイドではundefined）
let genAI: GoogleGenerativeAI | null = null;

if (typeof window !== "undefined") {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
  
  if (!apiKey) {
    console.warn("NEXT_PUBLIC_GEMINI_API_KEY is not set. Please configure it in .env.local");
  } else {
    genAI = new GoogleGenerativeAI(apiKey);
  }
}

export interface RelatedWord {
  word: string;
  type: "synonym" | "antonym" | "related";
  meaning?: string;
}

export interface WordRelations {
  word: string;
  meaning?: string;
  relatedWords: RelatedWord[];
}

// リクエスト間隔を制御するためのキュー
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 500; // 最小リクエスト間隔（ミリ秒）

export async function getRelatedWords(word: string): Promise<WordRelations> {
  // APIキーの検証
  if (!genAI) {
    throw new Error("Gemini APIキーが設定されていません。.env.localファイルにNEXT_PUBLIC_GEMINI_API_KEYを設定してください。");
  }

  // レート制限対策：リクエスト間隔を制御
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  // 利用可能なモデル名を使用
  // gemini-2.5-flash-liteは軽量で高速なモデルです
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

  const prompt = `以下の単語の関連語（類義語、対義語、関連する語）をJSON形式で返してください。
単語: ${word}

以下の形式で返してください：
{
  "word": "${word}",
  "meaning": "この単語の意味や説明",
  "relatedWords": [
    {
      "word": "関連語1",
      "type": "synonym",
      "meaning": "意味1"
    },
    {
      "word": "関連語2",
      "type": "antonym",
      "meaning": "意味2"
    },
    {
      "word": "関連語3",
      "type": "related",
      "meaning": "意味3"
    }
  ]
}

typeは "synonym"（類義語）、"antonym"（対義語）、"related"（関連語）のいずれかです。
"meaning"には、その単語の意味や説明を簡潔に記載してください。
関連語は5〜10個程度返してください。
JSONのみを返し、説明文は含めないでください。`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    if (!text || text.trim().length === 0) {
      throw new Error("Gemini APIから空の応答が返されました");
    }
    
    // JSONを抽出（```json や ``` で囲まれている場合がある）
    let jsonText = text.trim();
    
    // コードブロックを削除
    jsonText = jsonText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    
    // JSONオブジェクトを抽出
    const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("Received text:", text);
      throw new Error("JSON形式の応答が取得できませんでした。応答: " + text.substring(0, 100));
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    // データ構造の検証
    if (!parsed.word || !Array.isArray(parsed.relatedWords)) {
      throw new Error("無効なデータ形式が返されました");
    }
    
    // relatedWordsが空の場合はエラー
    if (parsed.relatedWords.length === 0) {
      throw new Error("関連語が見つかりませんでした");
    }
    
    return parsed as WordRelations;
  } catch (error: any) {
    console.error("Gemini API error:", error);
    
    // エラーメッセージを取得（複数の方法で試行）
    const errorMessage = 
      error?.message || 
      error?.toString() || 
      (error?.stack && error.stack.split('\n')[0]) || 
      String(error);
    const errorString = errorMessage.toLowerCase();
    
    // エラーメッセージを改善
    if (errorString.includes("api_key_invalid") || errorString.includes("api key")) {
      throw new Error("Gemini APIキーが無効です。.env.localファイルのNEXT_PUBLIC_GEMINI_API_KEYを確認してください。");
    }
    
    if (errorString.includes("quota_exceeded") || errorString.includes("quota")) {
      throw new Error("Gemini APIの使用制限に達しました。しばらく待ってから再試行してください。");
    }
    
    // 503エラー（過負荷）や429エラー（レート制限）を特別に処理
    // GoogleGenerativeAIFetchErrorの場合、エラーメッセージに "503" や "overloaded" が含まれる
    if (errorString.includes("503") || errorString.includes("overloaded") || errorString.includes("model is overloaded")) {
      throw new Error("サーバーが過負荷です。しばらく待ってから再試行してください。");
    }
    
    if (errorString.includes("429") || errorString.includes("rate limit")) {
      throw new Error("リクエストが多すぎます。しばらく待ってから再試行してください。");
    }
    
    if (error instanceof SyntaxError) {
      throw new Error("APIからの応答を解析できませんでした。もう一度お試しください。");
    }
    
    // 既にエラーメッセージがある場合はそのまま、ない場合は汎用メッセージ
    throw error instanceof Error ? error : new Error("関連語の取得に失敗しました: " + String(error));
  }
}

// マップの内容から適切な名前を生成
export async function generateMapName(
  centerWord: string,
  nodes: Array<{ word: string; meaning?: string }>,
  edges: Array<{ from: string; to: string }>
): Promise<string> {
  // APIキーの検証
  if (!genAI) {
    throw new Error("Gemini APIキーが設定されていません。.env.localファイルにNEXT_PUBLIC_GEMINI_API_KEYを設定してください。");
  }

  // レート制限対策：リクエスト間隔を制御
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

  // ノードの単語リストを作成（重複を除く）
  const uniqueWords = Array.from(new Set(nodes.map(n => n.word)));
  const wordsList = uniqueWords.slice(0, 20).join("、"); // 最大20個まで

  const prompt = `以下の知識マップの内容に基づいて、適切な日本語の名前を1つだけ提案してください。

中心単語: ${centerWord}
含まれる単語: ${wordsList}
ノード数: ${nodes.length}
エッジ数: ${edges.length}

要件:
- 10文字以内の簡潔な名前
- マップのテーマや内容を表す名前
- 日本語で記述
- 説明や補足は不要で、名前のみを返してください

例:
- "自然に関する英単語"
- "感情表現の語彙"
- "ビジネス用語集"
- "科学技術の基礎"

名前のみを返してください。`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();
    
    if (!text || text.length === 0) {
      throw new Error("Gemini APIから空の応答が返されました");
    }
    
    // 改行や余分な文字を削除
    const name = text.replace(/\n/g, "").replace(/^["']|["']$/g, "").trim();
    
    // 名前が長すぎる場合は切り詰める
    if (name.length > 30) {
      return name.substring(0, 30) + "...";
    }
    
    return name || `マップ ${new Date().toLocaleString("ja-JP")}`;
  } catch (error: any) {
    console.error("Gemini API error (generateMapName):", error);
    
    // エラーが発生した場合は、デフォルトの名前を返す
    return `マップ ${new Date().toLocaleString("ja-JP")}`;
  }
}

