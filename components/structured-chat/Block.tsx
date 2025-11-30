import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Block as BlockType } from '@/types/chat';
import { MessageSquarePlus } from 'lucide-react';

interface BlockProps {
    block: BlockType;
    isActive?: boolean;
    onDeepDive: (blockId: string, content: string) => void;
}

export const Block: React.FC<BlockProps> = ({ block, isActive, onDeepDive }) => {
    const [isHovered, setIsHovered] = useState(false);

    // Style definition based on block type
    const getStyle = () => {
        if (isActive) {
            return 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 shadow-sm ring-1 ring-blue-100 dark:ring-blue-900 my-4 py-4 px-3 rounded-r transition-all duration-300 text-gray-900 dark:text-gray-100';
        }

        switch (block.type) {
            case 'code':
                // Code block styling is handled by SyntaxHighlighter, but we keep the container style
                return 'my-2 overflow-x-auto border-l-4 border-transparent';
            case 'heading':
                return 'border-b border-gray-200 dark:border-gray-700 pb-2 mt-6 mb-2 font-bold text-gray-800 dark:text-gray-200 border-l-4 border-transparent';
            default:
                return 'text-gray-700 dark:text-gray-300 leading-relaxed my-2 py-1 px-2 hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded border-l-4 border-transparent transition-colors';
        }
    };

    return (
        <div
            className={`relative group transition-all duration-200 ${getStyle()}`}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <div className="prose dark:prose-invert max-w-none">
                <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                        code({ node, inline, className, children, ...props }: any) {
                            const match = /language-(\w+)/.exec(className || '');
                            return !inline && match ? (
                                <SyntaxHighlighter
                                    {...props}
                                    style={vscDarkPlus}
                                    language={match[1]}
                                    PreTag="div"
                                    className="rounded-md my-2 !bg-[#1e1e1e]"
                                >
                                    {String(children).replace(/\n$/, '')}
                                </SyntaxHighlighter>
                            ) : (
                                <code className="bg-gray-100 dark:bg-gray-800 text-red-500 dark:text-red-400 rounded px-1 py-0.5" {...props}>
                                    {children}
                                </code>
                            );
                        },
                        table: ({ node, ...props }) => <div className="overflow-x-auto my-4"><table className="border-collapse border border-gray-300 dark:border-gray-700 w-full text-sm" {...props} /></div>,
                        th: ({ node, ...props }) => <th className="border border-gray-300 dark:border-gray-700 px-4 py-2 bg-gray-100 dark:bg-gray-800 font-semibold text-left" {...props} />,
                        td: ({ node, ...props }) => <td className="border border-gray-300 dark:border-gray-700 px-4 py-2" {...props} />,
                    }}
                >
                    {block.content}
                </ReactMarkdown>
            </div>

            {/* Focus (Deep Dive) Button: Visible on Hover */}
            {isHovered && (
                <button
                    onClick={() => onDeepDive(block.blockId, block.content)}
                    className="absolute right-0 top-0 translate-x-1/2 -translate-y-1/2 
                     bg-blue-600 text-white p-2 rounded-full shadow-lg 
                     hover:bg-blue-700 transition-transform hover:scale-110 z-10
                     flex items-center gap-2 text-xs"
                    title="この部分について質問する"
                >
                    <MessageSquarePlus size={16} />
                    <span className="hidden group-hover:inline pr-1">Ask</span>
                </button>
            )}

            {/* Thread Indicator (if thread exists) */}
            {block.hasThread && (
                <div className="absolute left-0 top-0 w-1 h-full bg-blue-500 opacity-50" />
            )}
        </div>
    );
};
