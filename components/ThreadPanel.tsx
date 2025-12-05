import React, { useState, useRef } from 'react';
import { Send, X, Image as ImageIcon, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { stripMarkdown } from '@/utils/markdown';

import { ThreadReply } from '@/types/chat';

interface ThreadPanelProps {
    blockContent: string; // 引用元のテキスト
    blockId: string;
    messages: ThreadReply[]; // 親から履歴を受け取る
    onClose: () => void;
    // ここでAPIを叩く関数を受け取る
    onSendMessage: (query: string, context: string, image?: string | null) => Promise<string>;
    onDelete: () => void;
}

export const ThreadPanel: React.FC<ThreadPanelProps> = ({
    blockContent,
    blockId,
    messages,
    onClose,
    onSendMessage,
    onDelete
}) => {
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => setSelectedImage(reader.result as string);
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if ((!input.trim() && !selectedImage) || isLoading) return;

        const userMsg = input;
        const imageToSend = selectedImage;

        setInput('');
        setSelectedImage(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsLoading(true);

        try {
            await onSendMessage(userMsg, blockContent, imageToSend);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = () => {
        if (window.confirm("このスレッドを削除しますか？\n会話履歴は完全に消去されます。")) {
            onDelete();
        }
    };

    // ★ タイトルを決定するロジック
    // 1. まだ会話がない -> "新しいスレッド"
    // 2. 会話がある -> "最初の質問内容"
    const firstUserMsg = messages.find(m => m.role === 'user');
    const threadTitle = firstUserMsg ? firstUserMsg.content : "新しいスレッド";

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 border-l dark:border-gray-800">
            {/* --- ヘッダー部分の修正 --- */}
            <div className="p-4 bg-white dark:bg-gray-900 border-b dark:border-gray-800 flex justify-between items-start shadow-sm z-10">
                <div className="flex-1 min-w-0 mr-4">

                    {/* A. メインタイトル (質問内容) */}
                    <h2 className="font-bold text-gray-800 dark:text-gray-100 text-base leading-tight truncate mb-1.5">
                        {threadTitle}
                    </h2>

                    {/* B. 引用元の表示 (控えめに) */}
                    <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800/50 p-1.5 rounded border border-gray-200 dark:border-gray-700">
                        <span className="flex-shrink-0 font-semibold text-blue-600 dark:text-blue-400 text-[10px] uppercase">
                            Context
                        </span>
                        <span className="truncate opacity-80 italic">
                            {stripMarkdown(blockContent)}
                        </span>
                    </div>

                </div>

                <div className="flex items-center gap-1">
                    <button
                        onClick={handleDelete}
                        className="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                        title="スレッドを削除"
                    >
                        <Trash2 size={18} />
                    </button>

                    {/* 閉じるボタン */}
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1">
                        <X size={20} />
                    </button>
                </div>
            </div>

            {/* チャットエリア */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-3 rounded-lg text-sm ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-gray-800 border dark:border-gray-700 text-gray-800 dark:text-gray-200'
                            }`}>
                            <div className="markdown-body prose dark:prose-invert max-w-none break-words overflow-hidden">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm, remarkMath]}
                                    rehypePlugins={[rehypeKatex]}
                                    components={{
                                        code({ node, inline, className, children, ...props }: any) {
                                            const match = /language-(\w+)/.exec(className || '');

                                            if (!inline) {
                                                return (
                                                    <SyntaxHighlighter
                                                        {...props}
                                                        style={vscDarkPlus}
                                                        language={match ? match[1] : 'text'}
                                                        PreTag="div"
                                                        className="rounded-md my-2 !bg-[#1e1e1e] overflow-x-auto"
                                                        wrapLongLines={true}
                                                    >
                                                        {String(children).replace(/\n$/, '')}
                                                    </SyntaxHighlighter>
                                                );
                                            }

                                            return (
                                                <code className="bg-gray-100 dark:bg-gray-700 text-red-500 dark:text-red-400 rounded px-1 py-0.5 whitespace-pre-wrap break-all" {...props}>
                                                    {children}
                                                </code>
                                            );
                                        },
                                        pre: ({ node, ...props }) => (
                                            <div className="overflow-x-auto my-2 rounded-md bg-[#1e1e1e]">
                                                <pre {...props} />
                                            </div>
                                        ),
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
                {/* 画像プレビュー */}
                {selectedImage && (
                    <div className="mb-2 relative inline-block">
                        <img src={selectedImage} alt="Preview" className="h-16 w-auto rounded border border-gray-200 dark:border-gray-700" />
                        <button
                            onClick={() => { setSelectedImage(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                            className="absolute -top-2 -right-2 bg-gray-800 text-white rounded-full p-1 hover:bg-black"
                        >
                            <X size={12} />
                        </button>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="flex gap-2">
                    {/* 画像ボタン */}
                    <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleImageSelect}
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition"
                        title="画像を添付"
                    >
                        <ImageIcon size={20} />
                    </button>

                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="質問を入力..."
                        className="flex-1 border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-[#252525] text-gray-900 dark:text-gray-100"
                    />
                    <button type="submit" disabled={isLoading} className="bg-blue-600 text-white p-2 rounded hover:bg-blue-700 disabled:opacity-50">
                        <Send size={18} />
                    </button>
                </form>
            </div>
        </div >
    );
};
