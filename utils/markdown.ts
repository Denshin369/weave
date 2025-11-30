export const stripMarkdown = (text: string) => {
    if (!text) return "";
    return text
        .replace(/^#+\s/gm, '') // 見出し (#) を削除
        .replace(/\*\*/g, '')   // 太字 (**) を削除
        .replace(/\*/g, '')     // イタリック/リスト (*) を削除
        .replace(/`/g, '')      // コード (`) を削除
        .replace(/\[(.*?)\]\(.*?\)/g, '$1') // リンク [text](url) -> text
        .replace(/\n/g, ' ')    // 改行をスペースに
        .trim();
};
