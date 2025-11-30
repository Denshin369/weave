import React, { useEffect, useRef, useState } from 'react';
import { Block as BlockType } from '@/types/chat';
import { Block } from './Block';
import { Send } from 'lucide-react';

interface MainStreamProps {
    blocks: BlockType[];
    onDeepDive: (blockId: string) => void;
    onSendMessage: (content: string) => void;
    activeBlockId?: string;
    isProcessing?: boolean;
}

export const MainStream: React.FC<MainStreamProps> = ({
    blocks,
    onDeepDive,
    onSendMessage,
    activeBlockId,
    isProcessing,
}) => {
    const [input, setInput] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);

    const handleSubmit = () => {
        if (!input.trim()) return;
        onSendMessage(input);
        setInput('');
    };

    useEffect(() => {
        // Scroll to bottom when blocks change (new content)
        // bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        // Actually, for document editing, maybe we don't want to auto-scroll always?
        // But for chat-like experience we do.
        // Let's keep it for now.
    }, [blocks.length]); // Only scroll if block count changes? Or content?

    return (
        <div className="flex-1 h-full flex flex-col bg-white dark:bg-[#1e1e1e] relative">
            <div className="flex-1 overflow-y-auto">
                <div className="max-w-3xl mx-auto p-8 pb-4">
                    {/* Render Blocks Directly */}
                    <div className="pl-8">
                        {blocks.map((block) => (
                            <Block
                                key={block.blockId}
                                block={block}
                                isActive={block.blockId === activeBlockId}
                                onDeepDive={onDeepDive}
                                threadCount={0}
                            />
                        ))}
                    </div>

                    {isProcessing && (
                        <div className="flex items-center gap-2 pl-8 opacity-50 mt-4">
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-75" />
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-150" />
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>
            </div>

            {/* Input Area */}
            <div className="w-full bg-white dark:bg-[#1e1e1e] border-t border-gray-200 dark:border-gray-800 p-4">
                <div className="max-w-3xl mx-auto relative">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                if (e.nativeEvent.isComposing) return;
                                e.preventDefault();
                                handleSubmit();
                            }
                        }}
                        placeholder="続きを書く / 質問する..."
                        className="w-full pl-4 pr-12 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-[#252525] text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                    />
                    <button
                        onClick={handleSubmit}
                        disabled={!input.trim()}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};
