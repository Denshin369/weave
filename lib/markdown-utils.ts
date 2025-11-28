/**
 * Convert simple markdown to HTML
 * Supports: **bold**, *italic*, line breaks, numbered lists
 */
export function parseMarkdown(text: string): string {
    if (!text) return "";

    let html = text
        // Escape HTML first
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        // Convert **bold**
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        // Convert *italic*
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        //Convert numbered lists (e.g., "1. item")
        .replace(/^(\d+)\.\s+\*\*(.+?)\*\*:?\s*/gm, "<li><strong>$2:</strong> ")
        .replace(/^(\d+)\.\s+(.+?)$/gm, "<li>$2</li>")
        // Convert line breaks
        .replace(/\n\n+/g, "</p><p>")
        .replace(/\n/g, "<br/>");

    // Wrap list items in ol tag
    if (html.includes("<li>")) {
        html = html.replace(/(<li>[\s\S]*?<\/li>)/g, (match) => {
            return `<ol>${match}</ol>`;
        });
    }

    // Wrap in paragraph if not already
    if (!html.startsWith("<p>") && !html.startsWith("<ol>")) {
        html = `<p>${html}</p>`;
    }

    return html;
}
