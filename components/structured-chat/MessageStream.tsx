import React, { useMemo } from 'react';
import { parseMarkdownToBlocks } from '@/lib/markdown-parser';
import { Block } from './Block';

// メッセージの型定義
export interface Message {
    role: 'user' | 'model';
    content: string;
}

interface MessageStreamProps {
    messages: Message[];
    activeBlockId: string | null;
    onThreadOpen: (blockId: string, contextText: string) => void;
}

export const MessageStream: React.FC<MessageStreamProps> = ({
    messages,
    activeBlockId,
    onThreadOpen
}) => {

    return (
        <div className="w-full max-w-3xl mx-auto p-6 bg-white dark:bg-[#1e1e1e] min-h-screen pb-32">
            {messages.map((msg, index) => (
                <div key={index} className="mb-8">

                    {/* --- ユーザーの発言 (右側の吹き出し) --- */}
                    {msg.role === 'user' ? (
                        <div className="flex justify-end">
                            <div className="bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 p-4 rounded-2xl rounded-tr-sm max-w-[80%] whitespace-pre-wrap">
                                {msg.content}
                            </div>
                        </div>
                    ) : (

                        /* --- AIの発言 (左側のブロック表示) --- */
                        <div className="space-y-1">
                            {/* アイコン */}
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-300 font-bold text-xs">
                                    AI
                                </div>
                                <span className="font-semibold text-gray-700 dark:text-gray-300 text-sm">Gemini</span>
                            </div>

                            {/* AIの回答をブロック分割して表示 */}
                            <AIResponseRenderer
                                content={msg.content}
                                activeBlockId={activeBlockId}
                                onThreadOpen={onThreadOpen}
                            />
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
};

// ヘルパーコンポーネント: AIのテキストをブロックに変換して表示
const AIResponseRenderer = ({ content, activeBlockId, onThreadOpen }: any) => {
    // Use a stable ID for parsing to ensure consistent block IDs if content doesn't change structure
    // But here we might want unique IDs per message? 
    // parseMarkdownToBlocks generates IDs if not provided. 
    // If we re-parse on every render, IDs might change if they are random.
    // The parser uses uuidv4 if no ID is present in the markdown (it doesn't persist IDs in markdown text usually).
    // However, for this app, we rely on block IDs.
    // If we re-parse, we get new IDs, breaking thread links?
    // Wait, `parseMarkdownToBlocks` in this project might be simple.
    // Let's check `lib/markdown-parser.ts`.

    const blocks = useMemo(() => parseMarkdownToBlocks(content), [content]);

    return (
        <div className="pl-8">
            {blocks.map((block: any) => (
                <Block
                    key={block.blockId}
                    block={block}
                    isActive={block.blockId === activeBlockId}
                    onDeepDive={onThreadOpen}
                />
            ))}
        </div>
    );
};
