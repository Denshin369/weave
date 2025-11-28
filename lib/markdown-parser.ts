import { Block, BlockType } from '@/types/chat';
import { v4 as uuidv4 } from 'uuid';

export function parseMarkdownToBlocks(markdown: string, idPrefix?: string): Block[] {
    const blocks: Block[] = [];
    const lines = markdown.split('\n');

    let currentBuffer: string[] = [];
    let bufferStartIndex = 0;
    let currentIndex = 0;

    let currentType: BlockType = 'paragraph';
    let inCodeBlock = false;
    let codeBlockLanguage = '';

    const flushBuffer = () => {
        if (currentBuffer.length === 0) return;

        const content = currentBuffer.join('\n');
        const endIndex = bufferStartIndex + content.length;

        if (content.trim()) {
            blocks.push({
                blockId: idPrefix ? `${idPrefix}-block-${blocks.length}` : uuidv4(),
                type: currentType,
                content: content.trim(),
                startIndex: bufferStartIndex,
                endIndex: endIndex,
                hasThread: false,
                language: currentType === 'code' ? codeBlockLanguage : undefined,
                level: currentType === 'heading' ? (content.match(/^#{1,6}/)?.[0].length || 1) : undefined
            });
        }
        currentBuffer = [];
        currentType = 'paragraph'; // Reset type
        codeBlockLanguage = '';
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineLength = line.length + 1; // +1 for newline

        // Start of buffer logic
        if (currentBuffer.length === 0) {
            bufferStartIndex = currentIndex;
        }

        // 1. Code Block Detection (```)
        if (line.trim().startsWith('```')) {
            if (inCodeBlock) {
                // End of code block
                currentBuffer.push(line);
                currentType = 'code';
                flushBuffer();
                inCodeBlock = false;
            } else {
                // Start of code block
                flushBuffer(); // Flush previous content
                inCodeBlock = true;
                currentType = 'code';
                codeBlockLanguage = line.trim().replace('```', '');
                currentBuffer.push(line);
                bufferStartIndex = currentIndex; // Reset start index for code block
            }
            currentIndex += lineLength;
            continue;
        }

        if (inCodeBlock) {
            currentBuffer.push(line);
            currentIndex += lineLength;
            continue;
        }

        // 2. Heading Detection (# )
        if (line.match(/^#{1,6}\s/)) {
            flushBuffer(); // Flush previous paragraph

            currentBuffer.push(line);
            currentType = 'heading';
            bufferStartIndex = currentIndex;
            flushBuffer(); // Flush heading immediately as its own block

            currentIndex += lineLength;
            continue;
        }

        // 3. Normal Paragraph
        currentBuffer.push(line);
        currentIndex += lineLength;
    }

    flushBuffer(); // Flush remaining buffer

    return blocks;
}
