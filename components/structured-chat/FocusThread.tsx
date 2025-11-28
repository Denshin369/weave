import React, { useState, useRef, useEffect } from 'react';
import { Thread, Block } from '@/types/chat';
import { X, Send } from 'lucide-react';

interface FocusThreadProps {
    thread: Thread | null;
    contextBlock: Block | null;
    onClose: () => void;
    onSendMessage: (content: string) => void;
}

export const FocusThread: React.FC<FocusThreadProps> = ({
    thread,
    contextBlock,
    onClose,
    onSendMessage,
}) => {
    const [input, setInput] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [thread?.replies]);

    if (!thread && !contextBlock) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;
        onSendMessage(input);
        setInput('');
    };

    return (
        <div className="w-96 h-full border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-[#1e1e1e] flex flex-col shadow-xl z-20">
            {/* Header */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-gray-50 dark:bg-[#191919]">
                <h3 className="font-semibold text-gray-700 dark:text-gray-200">ディープダイブ</h3>
                <button
                    onClick={onClose}
                    className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-500"
                >
                    <X size={18} />
                </button>
            </div>

            {/* Context Block Preview */}
            {contextBlock && (
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-100 dark:border-blue-900/30">
                    <div className="text-xs font-bold text-blue-600 dark:text-blue-400 mb-1 uppercase tracking-wider">
                        コンテキスト
                    </div>
                    <div className="text-sm text-gray-700 dark:text-gray-300 line-clamp-3 italic">
                        "{contextBlock.content}"
                    </div>
                </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {thread?.replies.map((msg) => (
                    <div
                        key={msg.replyId}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[85%] p-3 rounded-lg text-sm ${msg.role === 'user'
                                ? 'bg-blue-500 text-white rounded-br-none'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-bl-none'
                                }`}
                        >
                            {msg.content}
                        </div>
                    </div>
                ))}
                <div ref={bottomRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#191919]">
                <div className="relative">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="このブロックについて質問..."
                        className="w-full pl-4 pr-10 py-2 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#252525] text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                        type="submit"
                        disabled={!input.trim()}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 bg-blue-500 text-white rounded-full hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Send size={14} />
                    </button>
                </div>
            </form>
        </div>
    );
};
