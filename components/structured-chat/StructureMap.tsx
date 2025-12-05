import React from 'react';
import { MessageSquare, X } from 'lucide-react';
import { Block, Thread } from '@/types/chat';
import { stripMarkdown } from '@/utils/markdown';

interface StructureMapProps {
    blocks: Block[];
    threads: Thread[];
    activeBlockId: string | null;
    onJumpToBlock: (blockId: string) => void;
    onDeleteThread: (blockId: string) => void;
}

export const StructureMap: React.FC<StructureMapProps> = ({
    blocks,
    threads,
    activeBlockId,
    onJumpToBlock,
    onDeleteThread,
}) => {
    // Filter blocks that have active threads
    const activeDiscussions = blocks.filter(block =>
        threads.some(t => t.parentBlockId === block.blockId && t.replies.length > 0)
    );

    return (
        <div className="w-full h-full border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#191919] flex flex-col">
            <div className="flex-1 overflow-y-auto p-2">
                {activeDiscussions.length === 0 ? (
                    <p className="text-sm text-gray-400 italic p-2">No discussions yet.</p>
                ) : (
                    <ul className="space-y-1">
                        {activeDiscussions.map((block) => {
                            // Find the thread for this block
                            const thread = threads.find(t => t.parentBlockId === block.blockId);
                            const threadMessages = thread?.replies || [];

                            // Find the first user question
                            const firstQuestion = threadMessages.find(m => m.role === 'user');

                            // Determine display title
                            const displayTitle = firstQuestion
                                ? firstQuestion.content
                                : stripMarkdown(block.content);

                            return (
                                <li key={block.blockId} className="relative group">
                                    <button
                                        onClick={() => onJumpToBlock(block.blockId)}
                                        className={`w-full text-left p-2 pr-8 rounded text-sm flex items-start gap-2 transition-colors
                                            ${activeBlockId === block.blockId
                                                ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
                                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                                            }`}
                                    >
                                        <MessageSquare size={14} className="mt-1 flex-shrink-0" />

                                        <div className="flex-1 min-w-0">
                                            {/* Main Title (Question or Block Content) */}
                                            <span className="block truncate">
                                                {displayTitle}
                                            </span>

                                            {/* Subtitle (Original Block Content if Question exists) */}
                                            {firstQuestion && (
                                                <span className="block text-[10px] text-gray-400 truncate mt-0.5">
                                                    引用: {stripMarkdown(block.content)}
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (window.confirm("このスレッドを削除しますか？")) {
                                                onDeleteThread(block.blockId);
                                            }
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                        title="スレッドを削除"
                                    >
                                        <X size={14} />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
};
