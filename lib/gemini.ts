import { GoogleGenerativeAI } from "@google/generative-ai";

import { SYSTEM_PROMPT, THREAD_PROMPT_SUFFIX } from '@/utils/prompts';
// クライアントサイドでのみ初期化（サーバーサイドではundefined）
// クライアントサイドでのみ初期化（サーバーサイドではundefined）
// let genAI: GoogleGenerativeAI | null = null; // Removed static initialization

export const getGenAI = (): GoogleGenerativeAI => {
  if (typeof window === "undefined") {
    throw new Error("Gemini API can only be used in the browser");
  }

  const userKey = localStorage.getItem('user_gemini_api_key');
  const apiKey = userKey || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";

  if (!apiKey) {
    throw new Error("Gemini APIキーが設定されていません。設定画面からキーを入力するか、.env.localファイルにNEXT_PUBLIC_GEMINI_API_KEYを設定してください。");
  }

  return new GoogleGenerativeAI(apiKey);
};

export interface RelatedWord {
  word: string;
  type: "synonym" | "antonym" | "related";
  relationType?: string;
  meaning?: string;
}

export interface WordRelations {
  word: string;
  meaning?: string;
  summary?: string;
  relatedWords: RelatedWord[];
}

export interface AnswerSection {
  id: string;      // Section ID (e.g., "section-1")
  title: string;   // Section title (within 20 chars)
  content: string; // Section content (100-300 chars)
  order: number;   // Display order (starts from 1)
}

export interface AnswerSections {
  question: string;        // Question content
  answer: string;          // Full answer
  sections: AnswerSection[]; // Sectioned answer
  summary?: string;        // Question summary
  images?: Array<{         // Attached images
    base64: string;
    mimeType: string;
  }>;
}

// リクエスト間隔を制御するためのキュー
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 500; // 最小リクエスト間隔（ミリ秒）

/**
 * @deprecated This function is deprecated. Use queryWithMultiModal instead.
 */
export async function getRelatedWords(word: string, question?: string): Promise<WordRelations> {
  // APIキーの検証
  // APIキーの検証 & インスタンス取得
  const genAI = getGenAI();

  // レート制限対策：リクエスト間隔を制御
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  // 利用可能なモデル名を使用
  // gemini-2.5-flashを使用
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  let prompt = "";

  if (question) {
    prompt = `以下の単語について、ユーザーからの質問「${question}」に対する答えとなる関連語をJSON形式で返してください。
単語: ${word}

以下の形式で返してください：
{
  "word": "${word}",
  "meaning": "この単語の意味や説明",
  "summary": "質問「${question}」に対する回答の要約（100文字以内）",
  "relatedWords": [
    {
      "word": "関連語1",
      "type": "related",
      "relationType": "回答/理由/具体例など",
      "meaning": "意味1"
    },
    {
      "word": "関連語2",
      "type": "related",
      "relationType": "回答/理由/具体例など",
      "meaning": "意味2"
    }
  ]
}

relationTypeには、元の単語と関連語の関係性（例：回答、理由、具体例、対義語、類義語など）を短い日本語で記述してください。
typeは "synonym"（類義語）、"antonym"（対義語）、"related"（関連語）のいずれかです。
関連語は5〜10個程度返してください。
JSONのみを返し、説明文は含めないでください。`;
  } else {
    prompt = `以下の単語の関連語（類義語、対義語、関連する語）をJSON形式で返してください。
単語: ${word}

以下の形式で返してください：
{
  "word": "${word}",
  "meaning": "この単語の意味や説明",
  "summary": "この単語の概要（50文字以内）",
  "relatedWords": [
    {
      "word": "関連語1",
      "type": "synonym",
      "relationType": "類義語",
      "meaning": "意味1"
    },
    {
      "word": "関連語2",
      "type": "antonym",
      "relationType": "対義語",
      "meaning": "意味2"
    },
    {
      "word": "関連語3",
      "type": "related",
      "relationType": "関連",
      "meaning": "意味3"
    }
  ]
}

typeは "synonym"（類義語）、"antonym"（対義語）、"related"（関連語）のいずれかです。
relationTypeには、関係性を短い日本語（類義語、対義語、関連、包含、部分など）で記述してください。
"meaning"には、その単語の意味や説明を簡潔に記載してください。
関連語は5〜10個程度返してください。
JSONのみを返し、説明文は含めないでください。`;
  }

  try {
    // タイムアウト設定（15秒）
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Gemini API request timed out")), 15000)
    );

    const result = await Promise.race([
      model.generateContent(prompt),
      timeoutPromise
    ]);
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
  // APIキーの検証 & インスタンス取得
  const genAI = getGenAI();

  // レート制限対策：リクエスト間隔を制御
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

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

// AIとのチャット
export async function chatWithAI(message: string, context: string[]): Promise<{
  response: string;
  suggestedNodes: Array<{ title: string; type: "memo" | "chat"; content: string }>;
}> {
  const genAI = getGenAI();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
    Context: ${context.join("\n")}
    User: ${message}
    
    Respond to the user's message based on the context. 
    Also, suggest up to 3 related topics or memos that could be created based on this conversation.

    【重要: フォーマットの指示】
    回答は必ず**Markdownの見出し（## または ###）**を使って論理的なセクションに分割してください。
    単なる太字（**Bold**）を見出しとして使わないでください。
    これにより、ユーザーはセクションごとにあなたの回答を引用・質問できるようになります。

    Return JSON format:
    {
      "response": "AI response here",
      "suggestedNodes": [
        { "title": "Topic 1", "type": "memo", "content": "Brief description" }
      ]
    }
  `;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const text = response.text();

  // Parse JSON (simplified for brevity, add robust parsing in production)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Failed to parse AI response");

  return JSON.parse(jsonMatch[0]);
}

// 質問を要約してノードタイトル用の短いタイトルを生成
export async function summarizeQuestion(question: string, maxLength: number = 20): Promise<string> {
  // 空の質問の場合はそのまま返す
  if (!question.trim()) {
    return question;
  }

  let genAI;
  try {
    genAI = getGenAI();
  } catch (e) {
    // APIが利用できない場合は単純に切り詰める
    return question.length > maxLength ? question.substring(0, maxLength) + "..." : question;
  }

  // レート制限対策：リクエスト間隔を制御
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `以下の質問を、${maxLength}文字以内の簡潔なタイトルに要約してください。

質問: ${question}

要件:
- ${maxLength}文字以内
- 質問の核心を捉えた簡潔なタイトル
- 日本語で記述
- 説明や補足は不要で、タイトルのみを返してください
- 質問が短い場合でも、より簡潔で分かりやすいタイトルに要約してください

タイトルのみを返してください。`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();

    // 余分な引用符や説明文を削除
    let summary = text.replace(/^["']|["']$/g, "").trim();

    // 最大長を超えている場合は切り詰める
    if (summary.length > maxLength) {
      summary = summary.substring(0, maxLength) + "...";
    }

    return summary || (question.length > maxLength ? question.substring(0, maxLength) + "..." : question);
  } catch (error) {
    console.error("Error summarizing question:", error);
    // エラーが発生した場合は単純に切り詰める
    return question.length > maxLength ? question.substring(0, maxLength) + "..." : question;
  }
}

// コンテンツ分析とタグ/リンク提案
export async function analyzeContent(content: string): Promise<{
  summary: string;
  tags: string[];
  relatedKeywords: string[];
}> {
  const genAI = getGenAI();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
    Analyze the following content:
    "${content}"
    
    Provide a summary (max 50 chars), 3-5 tags, and 3-5 related keywords for linking.
    Return JSON format:
    {
      "summary": "...",
      "tags": ["tag1", ...],
      "relatedKeywords": ["keyword1", ...]
    }
  `;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const text = response.text();

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Failed to parse AI response");

  return JSON.parse(jsonMatch[0]);
}

// Multi-modal query types
export type GeminiModel = "gemini-2.5-flash" | "gemini-3.0-pro" | "gemini-1.5-flash" | "gemini-1.5-pro" | "gemini-2.5-pro";

export interface QueryWithImages {
  text: string;
  images?: Array<{
    base64: string;
    mimeType: string;
  }>;
  model?: GeminiModel;
}

export interface SuggestedNode {
  title: string;
  content: string;
  type: 'memo' | 'chat' | 'word';
  relationType?: string;
}

export interface QueryResponse {
  answer: string;
  suggestedNodes: SuggestedNode[];
  keywords: string[];
  relatedConcepts: string[];
  sections?: AnswerSection[]; // Added for section-based display
  questionSummary?: string;   // Added for section-based display
}

// Multi-modal query function using Gemini Vision
// Helper to clean and parse JSON
function parseJSONResponse(text: string): any {
  try {
    // 1. Try direct parse
    return JSON.parse(text);
  } catch (e) {
    // 2. Try extracting from code blocks
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      try {
        return JSON.parse(codeBlockMatch[1]);
      } catch (e2) {
        // continue
      }
    }

    // 3. Try finding the first '{' and last '}'
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
      const jsonStr = text.substring(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(jsonStr);
      } catch (e3) {
        // continue
      }
    }

    throw new Error("Failed to parse JSON response");
  }
}

// Multi-modal query function using Gemini Vision
export async function queryWithMultiModal(query: QueryWithImages): Promise<QueryResponse> {
  const genAI = getGenAI();

  // Use specified model or default based on images
  // Using gemini-2.5-flash as the robust default
  let modelName: string;
  if (query.model) {
    modelName = query.model;
  } else if (query.images && query.images.length > 0) {
    modelName = "gemini-2.5-flash";
  } else {
    modelName = "gemini-2.5-flash";
  }

  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: "application/json" // Force JSON output
    }
  });

  let prompt = `
    User Query: "${query.text}"
    
    Please provide:
    1. A comprehensive answer to the user's question
    2. Break down the answer into 3-7 sections. Each section should have:
       - id: unique identifier (e.g., "section-1")
       - title: concise title (max 20 chars)
       - content: section content (100-300 chars)
       - order: display order (starts from 1)
    3. Suggested nodes (3-5) that would be relevant to add to a knowledge graph (with title, content, and type: memo/chat/word)
    4. Keywords extracted from the query (3-5)
    5. Related concepts that could be explored further (3-5)
    6. A concise summary of the question (max 20 chars)
    
    Return ONLY valid JSON in this exact format:
    {
      "answer": "Your detailed answer here",
      "sections": [
        {
          "id": "section-1",
          "title": "Section Title",
          "content": "Section content...",
          "order": 1
        }
      ],
      "suggestedNodes": [
        {
          "title": "Node title",
          "content": "Node content/description",
          "type": "memo",
          "relationType": "related to query"
        }
      ],
      "keywords": ["keyword1", "keyword2"],
      "relatedConcepts": ["concept1", "concept2"],
      "questionSummary": "Question Summary"
    }
  `;

  try {
    let result;

    // タイムアウト設定（30秒 - 余裕を持たせる）
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Gemini API request timed out")), 30000)
    );

    if (query.images && query.images.length > 0) {
      // Multi-modal request with images
      const parts = [
        { text: prompt },
        ...query.images.map(img => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64
          }
        }))
      ];

      result = await Promise.race([
        model.generateContent(parts),
        timeoutPromise
      ]);
    } else {
      // Text-only request
      result = await Promise.race([
        model.generateContent(prompt),
        timeoutPromise
      ]);
    }

    const response = await result.response;
    const text = response.text();

    const parsedResponse: QueryResponse = parseJSONResponse(text);

    // Validate response structure
    if (!parsedResponse.answer || !Array.isArray(parsedResponse.suggestedNodes)) {
      console.error("Invalid response structure:", parsedResponse);
      throw new Error("Invalid response format from AI");
    }

    return parsedResponse;
  } catch (error) {
    console.error("Error in queryWithMultiModal:", error);

    // Return a fallback response
    return {
      answer: "申し訳ございません。質問の処理中にエラーが発生しました。もう一度お試しください。",
      suggestedNodes: [],
      keywords: [],
      relatedConcepts: [],
    };
  }
}
// Streaming Chat Function
export async function streamChat(
  message: string,
  history: { role: "user" | "model"; parts: string }[],
  onChunk: (text: string) => void,
  images?: { base64: string; mimeType: string }[],
  modelName: string = "gemini-2.5-flash"
): Promise<string> {
  console.log("streamChat called with message:", message);
  const genAI = getGenAI();

  const model = genAI.getGenerativeModel({ model: modelName });
  console.log("Model initialized");

  try {
    const chat = model.startChat({
      history: history.map(h => ({
        role: h.role,
        parts: [{ text: h.parts }],
      })),
    });

    console.log("Sending message stream...");
    let result;

    if (images && images.length > 0) {
      const parts = [
        { text: message },
        ...images.map(img => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64
          }
        }))
      ];
      result = await chat.sendMessageStream(parts);
    } else {
      result = await chat.sendMessageStream(message);
    }

    let fullText = "";

    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      console.log("Received chunk:", chunkText.substring(0, 20) + "...");
      fullText += chunkText;
      onChunk(fullText);
    }
    console.log("Stream complete");
    return fullText;
  } catch (e) {
    console.error("Error in streamChat:", e);
    throw e;
  }
}



// ...

// スレッド（Focus Thread）用のストリーミング回答生成
export async function streamThreadResponse(
  query: string,
  context: string,
  onChunk: (text: string) => void,
  modelName: string = "gemini-2.5-flash"
): Promise<string> {
  const genAI = getGenAI();

  const model = genAI.getGenerativeModel({ model: modelName });

  const prompt = `
${SYSTEM_PROMPT}

${THREAD_PROMPT_SUFFIX}

--- 引用テキスト ---
${context}
-------------------

ユーザーの質問: ${query}
`;

  try {
    const result = await model.generateContentStream(prompt);
    let fullText = "";

    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      onChunk(fullText);
    }
    return fullText;
  } catch (error) {
    console.error("Error in streamThreadResponse:", error);
    throw error;
  }
}

