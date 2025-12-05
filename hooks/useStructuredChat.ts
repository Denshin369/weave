import { useState, useEffect, useCallback, Dispatch, SetStateAction } from 'react';
import { Thread, Block, ThreadReply } from '@/types/chat';
import { parseMarkdownToBlocks } from '@/lib/markdown-parser';
import { streamChat, streamThreadResponse } from '@/lib/gemini';
import { v4 as uuidv4 } from 'uuid';
import { Message } from '@/components/structured-chat/MessageStream';

// Props definition for the controlled hook
interface UseStructuredChatProps {
    messages: Message[];
    setMessages: Dispatch<SetStateAction<Message[]>>;
    threads: Record<string, any[]>;
    setThreads: Dispatch<SetStateAction<Record<string, any[]>>>;
    activeThreadId: string | null;
    onThreadActivate: (blockId: string, content: string) => void;
    onThreadClose: () => void;
    onSave?: (threads: Record<string, any[]>) => void;
}

export const useStructuredChat = ({
    messages,
    setMessages,
    threads,
    setThreads,
    activeThreadId,
    onThreadActivate,
    onThreadClose,
    onSave
}: UseStructuredChatProps) => {
    const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

    // Parse blocks from all messages for StructureMap
    // We only parse 'model' messages as they contain the structured content
    // Parse blocks from all messages for StructureMap
    // We only parse 'model' messages as they contain the structured content
    // Use deterministic IDs (msg-{index}) to ensure threads persist across reloads
    const blocks = messages.flatMap((m, i) => {
        if (m.role !== 'model') return [];
        return parseMarkdownToBlocks(m.content, `msg-${i}`);
    });

    const activeThreadReplies = activeThreadId && threads[activeThreadId] ? threads[activeThreadId] : null;

    // Find the block context for the active thread
    const activeContextBlock = activeBlockId ? blocks.find(b => b.blockId === activeBlockId) || null : null;

    const handleDeepDive = (blockId: string) => {
        setActiveBlockId(blockId);
        const block = blocks.find(b => b.blockId === blockId);
        if (block) {
            onThreadActivate(blockId, block.content);
        }
    };

    const handleCloseThread = () => {
        onThreadClose();
        setActiveBlockId(null);
    };

    const handleJumpToBlock = (blockId: string) => {
        handleDeepDive(blockId);
        setTimeout(() => {
            const element = document.getElementById(`chat-block-${blockId}`);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 100);
    };

    const handleSendMessageToThread = async (content: string, context: string): Promise<string> => {
        if (!activeThreadId) return "Error: No active thread";

        const newReply: ThreadReply = {
            replyId: uuidv4(),
            role: 'user',
            content,
            createdAt: new Date().toISOString(),
        };

        // Optimistic update
        const currentReplies = threads[activeThreadId] || [];
        const updatedReplies = [...currentReplies, newReply];

        setThreads({
            ...threads,
            [activeThreadId]: updatedReplies
        });

        // 即時保存 (ユーザーメッセージ)
        if (onSave) {
            onSave({
                ...threads,
                [activeThreadId]: updatedReplies
            });
        }

        try {
            const aiReplyId = uuidv4();
            const initialAiReply: ThreadReply = {
                replyId: aiReplyId,
                role: 'model',
                content: '',
                createdAt: new Date().toISOString(),
            };

            // Add empty AI message
            setThreads({
                ...threads,
                [activeThreadId]: [...updatedReplies, initialAiReply]
            });

            const aiResponseText = await streamThreadResponse(content, context, (chunkText) => {
                setThreads((prevThreads) => {
                    return {
                        ...prevThreads,
                        [activeThreadId]: prevThreads[activeThreadId].map((r: ThreadReply) =>
                            r.replyId === aiReplyId ? { ...r, content: chunkText } : r
                        )
                    };
                });
            });

            // 即時保存 (AI回答完了後)
            if (onSave) {
                // 最新の状態を取得するために再構築する必要がありますが、
                // ここでは簡略化のために現在のthreadsにAIの完全な回答を追加した形を作ります
                const finalAiReply = { ...initialAiReply, content: aiResponseText };
                const finalThreads = {
                    ...threads,
                    [activeThreadId]: [...updatedReplies, finalAiReply]
                };
                onSave(finalThreads);
            }

            return aiResponseText;
        } catch (error) {
            console.error("Error in thread chat:", error);
            return "エラーが発生しました。";
        }
    };

    // handleSendMessageToMain is now handled in page.tsx directly, 
    // but we can keep a helper here if needed, or remove it.
    // The user's request implements it in page.tsx. 
    // We'll remove it from here to avoid duplication and confusion.

    return {
        blocks,
        activeThreadId,
        activeThreadReplies,
        activeContextBlock,
        handleDeepDive,
        handleCloseThread,
        handleSendMessageToThread,
        handleJumpToBlock,
    };
};
