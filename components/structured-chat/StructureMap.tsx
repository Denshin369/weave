import React from 'react';
import { MessageSquare } from 'lucide-react';
import { Block, Thread } from '@/types/chat';

interface StructureMapProps {
    blocks: Block[];
    threads: Thread[];
    activeBlockId: string | null;
    onJumpToBlock: (blockId: string) => void;
}

export const StructureMap: React.FC<StructureMapProps> = ({
    blocks,
    threads,
    activeBlockId,
    onJumpToBlock,
}) => {
    // Filter blocks that have active threads
    const activeDiscussions = blocks.filter(block =>
        threads.some(t => t.parentBlockId === block.blockId && t.replies.length > 0)
    );

    return (
        <div className="w-64 h-full border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#191919] flex flex-col">
            <div className="p-4 border-b border-gray-200 dark:border-gray-800">
                <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Discussion Map
                </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
                {activeDiscussions.length === 0 ? (
                    <p className="text-sm text-gray-400 italic p-2">No discussions yet.</p>
                ) : (
                    <ul className="space-y-1">
                        {activeDiscussions.map((block) => (
                            <li key={block.blockId}>
                                <button
                                    onClick={() => onJumpToBlock(block.blockId)}
                                    className={`w-full text-left p-2 rounded text-sm flex items-start gap-2 transition-colors
                                        ${activeBlockId === block.blockId
                                            ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
                                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                                        }`}
                                >
                                    <MessageSquare size={14} className="mt-1 flex-shrink-0" />
                                    <span className="line-clamp-2">
                                        {block.type === 'heading' ? block.content.replace(/^#+\s*/, '') : block.content}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};
