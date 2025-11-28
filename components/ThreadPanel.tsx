import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { ThreadReply } from '@/types/chat';

interface ThreadPanelProps {
    blockContent: string; // 引用元のテキスト
    blockId: string;
    messages: ThreadReply[]; // 親から履歴を受け取る
    onClose: () => void;
    // ここでAPIを叩く関数を受け取る
    onSendMessage: (query: string, context: string) => Promise<string>;
}

export const ThreadPanel: React.FC<ThreadPanelProps> = ({
    blockContent,
    blockId,
    messages,
    onClose,
    onSendMessage
}) => {
    const [input, setInput] = useState('');
    // const [messages, setMessages] = useState<ThreadMessage[]>([]); // 削除: 親から受け取る
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMsg = input;
        setInput('');
        setIsLoading(true);

        try {
            await onSendMessage(userMsg, blockContent);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-[#191919] border-l border-gray-200 dark:border-gray-800 shadow-xl">
            {/* ヘッダー: 引用表示 */}
            <div className="p-4 bg-white dark:bg-[#1e1e1e] border-b border-gray-200 dark:border-gray-800 flex justify-between items-start">
                <div>
                    <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                        Thread on Block
                    </h3>
                    <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 p-2 rounded border-l-4 border-blue-500 line-clamp-3 italic">
                        "{blockContent}"
                    </div>
                </div>
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                    <X size={20} />
                </button>
            </div>

            {/* チャットエリア */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-3 rounded-lg text-sm ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-gray-800 border dark:border-gray-700 text-gray-800 dark:text-gray-200'
                            }`}>
                            <div className="markdown-body">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
                                        code: ({ node, ...props }) => <code className="bg-gray-100 dark:bg-gray-700 p-1 rounded" {...props} />,
                                        pre: ({ node, ...props }) => <pre className="overflow-x-auto bg-gray-100 dark:bg-gray-700 p-2 rounded my-2" {...props} />,
                                        table: ({ node, ...props }) => <div className="overflow-x-auto my-2"><table className="border-collapse border border-gray-300 dark:border-gray-700 w-full text-xs" {...props} /></div>,
                                        th: ({ node, ...props }) => <th className="border border-gray-300 dark:border-gray-700 px-2 py-1 bg-gray-100 dark:bg-gray-800 font-semibold text-left" {...props} />,
                                        td: ({ node, ...props }) => <td className="border border-gray-300 dark:border-gray-700 px-2 py-1" {...props} />,
                                    }}
                                >
                                    {m.content}
                                </ReactMarkdown>
                            </div>
                        </div>
                    </div>
                ))}
                {isLoading && <div className="text-xs text-gray-400 animate-pulse">Gemini is thinking...</div>}
            </div>

            {/* 入力フォーム */}
            <div className="p-4 bg-white dark:bg-[#1e1e1e] border-t border-gray-200 dark:border-gray-800">
                <div className="flex gap-2">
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
                        placeholder="この部分について質問..."
                        className="flex-1 border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-[#252525] text-gray-900 dark:text-gray-100"
                    />
                    <button
                        type="button"
                        onClick={() => handleSubmit()}
                        disabled={isLoading}
                        className="bg-blue-600 text-white p-2 rounded hover:bg-blue-700 disabled:opacity-50"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};
