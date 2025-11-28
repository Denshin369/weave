"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { GraphNode } from "@/types/graph";
import { MemoEditor } from "./MemoEditor";
import { ChatInterface } from "./ChatInterface";
import { parseMarkdown } from "@/lib/markdown-utils";

interface NodeInfoOverlayProps {
    selectedNode: GraphNode | null;
    nodePosition: { x: number; y: number } | null;
    isDarkMode: boolean;
    onClose: () => void;
    onExplore?: (question: string) => void;
    onDelete?: (nodeId: string) => void;
    onUpdateMeaning: (word: string, meaning: string) => Promise<void>;
    onUpdateNode?: (nodeId: string, updates: Partial<GraphNode>) => Promise<void>;
    onToggleCollapse?: (nodeId: string) => void;
    hasChildren?: boolean;
}

export default function NodeInfoOverlay({
    selectedNode,
    nodePosition,
    isDarkMode,
    onClose,
    onExplore,
    onDelete,
    onUpdateMeaning,
    onUpdateNode,
    onToggleCollapse,
    hasChildren = false,
}: NodeInfoOverlayProps) {
    const [editMode, setEditMode] = useState(false);
    const [editedTitle, setEditedTitle] = useState("");
    const [editedContent, setEditedContent] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [exploreQuestion, setExploreQuestion] = useState("");
    const [showExploreInput, setShowExploreInput] = useState(false);

    // ChatInterface用のstate（将来的な実装）
    const [chatMessages, setChatMessages] = useState<any[]>([]);
    const [isLoadingChat, setIsLoadingChat] = useState(false);

    useEffect(() => {
        if (selectedNode) {
            setEditedTitle(selectedNode.title);
            setEditedContent(selectedNode.content || "");
            setEditMode(false);
            setShowExploreInput(false);
            setExploreQuestion("");
        }
    }, [selectedNode]);

    if (!selectedNode || !nodePosition) return null;

    const nodeType = selectedNode.type || "word";

    // グラデーションの決定（ノードタイプやIDに基づく）- NeuronMap2Dと同じロジック
    const getGradient = (id: string) => {
        const hash = id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const hue = hash % 360;
        return `linear-gradient(135deg, hsl(${hue}, 70%, 85%) 0%, hsl(${hue + 40}, 70%, 95%) 100%)`;
    };
    const gradient = getGradient(selectedNode.id);

    const handleStartEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        setEditMode(true);
    };

    const handleCancelEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        setEditMode(false);
        setEditedTitle(selectedNode.title);
        setEditedContent(selectedNode.content || "");
    };

    const handleSave = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!selectedNode) return;

        setIsSaving(true);
        try {
            // 新しいonUpdateNodeがあれば使用、なければ古いonUpdateMeaningにフォールバック
            if (onUpdateNode) {
                await onUpdateNode(selectedNode.id, {
                    title: editedTitle,
                    content: editedContent,
                });
            } else {
                await onUpdateMeaning(editedTitle, editedContent);
            }
            setEditMode(false);
        } catch (error) {
            console.error("Error saving node:", error);
            alert("保存に失敗しました");
        } finally {
            setIsSaving(false);
        }
    };

    const handleExplore = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onExplore && selectedNode) {
            // 質問が空の場合はノードのタイトルを質問として扱う
            const question = exploreQuestion || selectedNode.title;
            onExplore(question);
            onClose();
        }
    };

    const handleSendChatMessage = async (message: string) => {
        // TODO: AI Chat実装（Phase 3）
        setIsLoadingChat(true);
        // Placeholder: AIへのリクエスト処理
        setTimeout(() => {
            setChatMessages([
                ...chatMessages,
                { role: 'user', content: message, timestamp: Date.now() },
                { role: 'ai', content: 'この機能は開発中です', timestamp: Date.now() },
            ]);
            setIsLoadingChat(false);
        }, 1000);
    };

    const handleSaveChatAsMemo = () => {
        // TODO: Chat内容をMemoとして保存（Phase 3）
        alert("チャット内容をメモとして保存する機能は開発中です");
    };

    const renderNodeContent = () => {
        if (nodeType === "memo") {
            return (
                <div className="mb-3">
                    {editMode ? (
                        <div className="space-y-3">
                            <MemoEditor
                                title={editedTitle}
                                content={editedContent}
                                onTitleChange={setEditedTitle}
                                onContentChange={setEditedContent}
                                isDarkMode={isDarkMode}
                                placeholder="メモを入力..."
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className={`flex-1 py-1.5 px-3 rounded text-sm font-medium transition-colors ${isSaving
                                        ? "bg-gray-400 text-white cursor-not-allowed"
                                        : isDarkMode
                                            ? "bg-[#474747] text-[#EBEBEB] hover:bg-[#5A5A5A]"
                                            : "bg-[#E0E0E0] text-[#37352F] hover:bg-[#D0D0D0]"
                                        }`}
                                >
                                    {isSaving ? "保存中..." : "保存"}
                                </button>
                                <button
                                    onClick={handleCancelEdit}
                                    disabled={isSaving}
                                    className={`flex-1 py-1.5 px-3 rounded text-sm font-medium transition-colors ${isDarkMode
                                        ? "text-[#A0A0A0] hover:text-[#EBEBEB] hover:bg-[#3F3F3F]"
                                        : "text-[#787774] hover:text-[#37352F] hover:bg-[#F7F7F5]"
                                        }`}
                                >
                                    キャンセル
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {/* Title is now in header, so we only show content here */}
                            {selectedNode.content ? (
                                <div
                                    className={`text-sm leading-relaxed prose prose-sm max-w-none ${isDarkMode ? "prose-invert text-[#D4D4D4]" : "text-[#37352F]"
                                        }`}
                                    dangerouslySetInnerHTML={{ __html: selectedNode.content }}
                                />
                            ) : (
                                <p className={`text-sm leading-relaxed italic ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"}`}>
                                    メモが空です
                                </p>
                            )}
                            <button
                                onClick={handleStartEdit}
                                className={`text-xs py-1 px-2 rounded transition-colors ${isDarkMode
                                    ? "text-[#A0A0A0] hover:bg-[#3F3F3F] hover:text-[#EBEBEB]"
                                    : "text-[#9B9A97] hover:bg-[#F7F7F5] hover:text-[#37352F]"
                                    }`}
                            >
                                編集
                            </button>
                        </div>
                    )}
                </div>
            );
        } else if (nodeType === "chat") {
            return (
                <div className="mb-3 h-96">
                    {/* Title is in header */}
                    <ChatInterface
                        messages={chatMessages}
                        onSendMessage={handleSendChatMessage}
                        onSaveAsMemo={handleSaveChatAsMemo}
                        isDarkMode={isDarkMode}
                        isLoading={isLoadingChat}
                    />
                </div>
            );
        } else if (nodeType === "section") {
            return (
                <div className="mb-3">
                    {/* Title is in header */}
                    {selectedNode.content ? (
                        <div
                            className={`text-sm leading-relaxed prose prose-sm max-w-none ${isDarkMode ? "prose-invert text-[#D4D4D4]" : "text-[#37352F]"
                                }`}
                            dangerouslySetInnerHTML={{ __html: parseMarkdown(selectedNode.content) }}
                        />
                    ) : (
                        <p className={`text-sm leading-relaxed italic ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"}`}>
                            内容がありません
                        </p>
                    )}
                </div>
            );
        } else {
            // Legacy "word" type
            return (
                <div className="mb-3">
                    {/* Title is in header */}
                    {selectedNode.summary && (
                        <div
                            className={`mb-3 text-xs p-2 rounded ${isDarkMode ? "bg-[#3F3F3F] text-[#D4D4D4]" : "bg-[#F7F7F5] text-[#37352F]"
                                }`}
                        >
                            <span className="font-bold block mb-1 opacity-70">要約:</span>
                            {selectedNode.summary}
                        </div>
                    )}

                    {selectedNode.content ? (
                        <div
                            className={`text-sm leading-relaxed prose prose-sm max-w-none ${isDarkMode ? "prose-invert text-[#D4D4D4]" : "text-[#37352F]"
                                }`}
                            dangerouslySetInnerHTML={{ __html: parseMarkdown(selectedNode.content) }}
                        />
                    ) : (
                        <p className={`text-sm leading-relaxed italic ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"}`}>
                            定義が設定されていません
                        </p>
                    )}
                </div>
            );
        }
    };

    return (
        <>
            {/* Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 bg-black/50 z-[100] backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Overlay */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: "-40%", x: "-50%" }}
                animate={{ opacity: 1, scale: 1, y: "-50%", x: "-50%" }}
                exit={{ opacity: 0, scale: 0.95, y: "-40%", x: "-50%" }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`fixed z-[101] rounded-xl shadow-2xl border flex flex-col overflow-hidden transition-colors ${isDarkMode ? "bg-[#191919] border-[#373737]" : "bg-white border-[#E0E0E0]"
                    }`}
                style={{
                    left: "50%",
                    top: "45%", // Slightly higher than center
                    // transform is handled by motion
                    width: "90vw",
                    maxWidth: "600px",
                    maxHeight: "85vh",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header with Gradient */}
                <div
                    style={{ background: gradient }}
                    className="p-6 flex flex-col justify-end min-h-[100px]"
                >
                    <div className="text-xs text-[#555] opacity-70 uppercase tracking-wider mb-2">
                        {selectedNode.type || 'Note'}
                    </div>
                    <div className="flex justify-between items-start gap-4">
                        <h3 className="text-2xl font-bold text-[#333] leading-tight">
                            {selectedNode.title}
                        </h3>
                        <button
                            onClick={onClose}
                            className="text-[#555] hover:text-[#000] transition-colors p-1.5 rounded-full hover:bg-black/5 -mr-2 -mt-2"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Content Body */}
                <div className="p-6 overflow-y-auto flex-1">
                    {renderNodeContent()}

                    {/* Attached Images */}
                    {selectedNode.images && selectedNode.images.length > 0 && (
                        <div className="mt-6 mb-4">
                            <h4 className="text-xs font-bold text-[#555] uppercase tracking-wider opacity-70 mb-3">
                                添付画像
                            </h4>
                            <div className="grid grid-cols-2 gap-3">
                                {selectedNode.images.map((img, index) => (
                                    <div key={index} className="relative aspect-video rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm group">
                                        <img
                                            src={`data:${img.mimeType};base64,${img.base64}`}
                                            alt={`Attached image ${index + 1}`}
                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-col gap-3 pt-6 border-t border-opacity-10 border-gray-500 mt-4">
                        {/* Question Feature - Only for Answer (section) nodes */}
                        {onExplore && nodeType === "section" && (
                            <div className="space-y-3">
                                <h4 className="text-xs font-bold text-[#555] uppercase tracking-wider opacity-70">
                                    質問
                                </h4>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={exploreQuestion}
                                        onChange={(e) => setExploreQuestion(e.target.value)}
                                        placeholder="質問を入力..."
                                        className={`flex-1 p-2 text-sm rounded-lg border ${isDarkMode
                                            ? "bg-[#2F2F2F] border-[#373737] text-[#EBEBEB] placeholder-[#808080] focus:border-[#505050]"
                                            : "bg-white border-[#E0E0E0] text-[#37352F] placeholder-[#9B9A97] focus:border-[#D0D0D0]"
                                            } focus:outline-none transition-colors`}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" && !e.nativeEvent.isComposing && exploreQuestion.trim()) {
                                                handleExplore(e as any);
                                            }
                                        }}
                                    />
                                    <button
                                        onClick={handleExplore}
                                        disabled={!exploreQuestion.trim()}
                                        className={`px-4 py-2 text-sm font-medium rounded-lg transition-all border shadow-sm ${!exploreQuestion.trim()
                                            ? "opacity-50 cursor-not-allowed " + (isDarkMode ? "bg-[#2F2F2F] border-[#373737] text-[#808080]" : "bg-gray-100 border-gray-200 text-gray-400")
                                            : isDarkMode
                                                ? "bg-[#2F2F2F] text-[#EBEBEB] border-[#373737] hover:bg-[#3F3F3F] hover:border-[#505050]"
                                                : "bg-white text-[#37352F] border-[#E0E0E0] hover:bg-[#F7F7F5] hover:border-[#D0D0D0]"
                                            }`}
                                    >
                                        送信
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Delete Action */}
                        {onDelete && (
                            <div className="pt-4 mt-2 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-2">
                                {onToggleCollapse && hasChildren && (
                                    <button
                                        onClick={() => {
                                            onToggleCollapse(selectedNode.id);
                                            onClose();
                                        }}
                                        className={`w-full py-2 px-4 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${isDarkMode
                                            ? "bg-[#2F2F2F] text-[#EBEBEB] hover:bg-[#3F3F3F]"
                                            : "bg-gray-100 text-[#37352F] hover:bg-gray-200"
                                            }`}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                            {selectedNode.collapsed ? (
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                                            ) : (
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" />
                                            )}
                                        </svg>
                                        {selectedNode.collapsed ? "ブランチを展開" : "ブランチを折りたたむ"}
                                    </button>
                                )}
                                <button
                                    onClick={() => {
                                        if (confirm("このノードを削除してもよろしいですか？")) {
                                            onDelete(selectedNode.id);
                                            onClose();
                                        }
                                    }}
                                    className="w-full py-2 px-4 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                    </svg>
                                    ノードを削除
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </>
    );
}
