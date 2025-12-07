"use server";

// Import directly from lib to avoid the test file check in index.js of v1.1.1
const pdf = require("pdf-parse/lib/pdf-parse.js");

export async function extractTextFromPdf(formData: FormData): Promise<{ text: string; error?: string }> {
    try {
        const file = formData.get("file") as File;
        if (!file) {
            throw new Error("No file uploaded");
        }

        // FileオブジェクトをBufferに変換
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // pdf-parse v1.1.1 usage (it's a function)
        const data = await pdf(buffer);

        // 抽出されたテキストを返す
        return { text: data.text };

    } catch (error: any) {
        console.error("PDF Parse Error:", error);
        return { text: "", error: `PDFの読み込みに失敗しました: ${error.message}` };
    }
}
