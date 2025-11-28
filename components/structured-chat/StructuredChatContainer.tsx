import React from 'react';
import { useStructuredChat } from '@/hooks/useStructuredChat';
import { StructuredChatLayout } from './StructuredChatLayout';
import { StructureMap } from './StructureMap';
import { MainStream } from './MainStream';
import { ThreadPanel } from '@/components/ThreadPanel';

interface StructuredChatContainerProps {
    sessionId: string;
}

export const StructuredChatContainer: React.FC<StructuredChatContainerProps> = ({ sessionId }) => {
    const {
        currentSession,
        activeThread,
        activeContextBlock,
        handleDeepDive,
        handleCloseThread,
        handleSendMessageToThread,
        handleSendMessageToMain,
        handleJumpToBlock,
    } = useStructuredChat(sessionId);

    // Extract all blocks from current session messages for the map
    const allBlocks = currentSession?.messages.flatMap(m => m.blocks) || [];

    return (
        <StructuredChatLayout
            leftColumn={
                <StructureMap
                    blocks={allBlocks}
                    threads={currentSession?.threads || []}
                    activeBlockId={activeThread?.parentBlockId || null}
                    onJumpToBlock={handleJumpToBlock}
                />
            }
            centerColumn={
                <MainStream
                    messages={currentSession?.messages || []}
                    activeBlockId={activeThread?.parentBlockId}
                    onDeepDive={handleDeepDive}
                    onSendMessage={handleSendMessageToMain}
                />
            }
            rightColumn={
                activeThread ? (
                    <ThreadPanel
                        blockId={activeThread.parentBlockId}
                        blockContent={activeContextBlock?.content || ""}
                        messages={activeThread.replies}
                        onClose={handleCloseThread}
                        onSendMessage={handleSendMessageToThread}
                    />
                ) : null
            }
            showRightColumn={!!activeThread}
        />
    );
};
