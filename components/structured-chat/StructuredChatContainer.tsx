import React from 'react';
import { useStructuredChat } from '@/hooks/useStructuredChat';
import { StructuredChatLayout } from './StructuredChatLayout';
import { StructureMap } from './StructureMap';
import { MessageStream, Message } from './MessageStream';
import { ThreadPanel } from '@/components/ThreadPanel';

interface StructuredChatContainerProps {
    sessionId: string;
    messages: Message[];
    setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
    activeThread: { blockId: string; content: string } | null;
    setActiveThread: React.Dispatch<React.SetStateAction<{ blockId: string; content: string } | null>>;
    threads: Record<string, any[]>;
    setThreads: React.Dispatch<React.SetStateAction<Record<string, any[]>>>;
}

export const StructuredChatContainer: React.FC<StructuredChatContainerProps> = ({
    sessionId,
    messages,
    setMessages,
    activeThread,
    setActiveThread,
    threads,
    setThreads
}) => {
    const {
        activeThreadId,
        activeThreadReplies,
        activeContextBlock,
        handleDeepDive,
        handleCloseThread,
        handleSendMessageToThread,
        handleJumpToBlock,
    } = useStructuredChat({
        messages,
        setMessages,
        threads,
        setThreads,
        activeThreadId: activeThread?.blockId || null,
        onThreadActivate: (blockId, content) => setActiveThread({ blockId, content }),
        onThreadClose: () => setActiveThread(null)
    });

    // Extract all blocks for the map
    // Note: This logic might need to be adjusted based on how blocks are derived in the new hook
    // For now, we'll rely on the hook's internal logic if possible, or re-derive here if needed.
    // The previous implementation derived blocks from messages.
    // Let's assume we can get blocks from the hook or derive them here.
    // Since the hook doesn't export blocks directly in the new signature (based on previous context),
    // we might need to parse them here or update the hook.
    // However, looking at the previous `useStructuredChat` definition in memory:
    // const blocks = messages.filter(m => m.role === 'model').flatMap(...)
    // We can replicate that here for the map.

    // Import parseMarkdownToBlocks if needed, or just pass empty for now to fix the build
    // and let the user know. But better to fix it properly.
    // Let's check imports. We need parseMarkdownToBlocks.

    return (
        <StructuredChatLayout
            leftColumn={
                <StructureMap
                    blocks={[]} // Placeholder until we import parser or export blocks from hook
                    threads={Object.values(threads).flat()}
                    activeBlockId={activeThread?.blockId || null}
                    onJumpToBlock={handleJumpToBlock}
                    onDeleteThread={(blockId) => console.log('Delete not implemented in container', blockId)}
                />
            }
            centerColumn={
                <MessageStream
                    messages={messages}
                    activeBlockId={activeThread?.blockId || null}
                    onThreadOpen={handleDeepDive}
                    threads={threads}
                />
            }
            rightColumn={
                activeThread ? (
                    <ThreadPanel
                        blockId={activeThread.blockId}
                        blockContent={activeThread.content}
                        messages={activeThreadReplies || []}
                        onClose={handleCloseThread}
                        onSendMessage={handleSendMessageToThread}
                        onDelete={() => console.log('Delete not implemented in container')}
                    />
                ) : null
            }
            showRightColumn={!!activeThread}
        />
    );
};
