import { Block, BlockType } from '@/types/chat';
import { v4 as uuidv4 } from 'uuid';

export function parseMarkdownToBlocks(markdown: string, idPrefix?: string): Block[] {
    const blocks: Block[] = [];
    const lines = markdown.split('\n');

    let currentBuffer: string[] = [];
    let inCodeBlock = false;

    // バッファを確定してブロックにする関数
    const flushBuffer = () => {
        if (currentBuffer.length === 0) return;

        const content = currentBuffer.join('\n').trim();
        if (content) {
            blocks.push({
                blockId: idPrefix ? `${idPrefix}-block-${blocks.length}` : uuidv4(),
                type: 'section',
                content: content,
                startIndex: 0, // Dummy value
                endIndex: 0,   // Dummy value
                hasThread: false,
            });
        }
        currentBuffer = [];
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // 1. コードブロック内の判定 (```)
        // コードブロックの中に # コメント があっても見出しとして扱わないようにするため
        if (line.trim().startsWith('```')) {
            inCodeBlock = !inCodeBlock;
            currentBuffer.push(line);
            continue;
        }

        if (inCodeBlock) {
            currentBuffer.push(line);
            continue;
        }

        // 2. 見出しの検知 ( #, ##, ### )
        // 「見出しが来たら、そこまでを前のブロックとして確定し、新しいブロックを始める」
        if (line.match(/^#{1,3}\s/)) {
            // 既にバッファに中身があれば（＝前のセクションがあれば）、それを確定する
            if (currentBuffer.length > 0) {
                flushBuffer();
            }

            // 見出し行を新しいバッファの1行目にする
            currentBuffer.push(line);
            continue;
        }

        // 3. その他の行（本文、リストなど）はバッファに溜める
        currentBuffer.push(line);
    }

    // 最後のセクションを確定
    flushBuffer();

    return blocks;
}
