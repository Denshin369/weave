"use client";

import React, { useState, useEffect } from "react";
import { StructuredChatLayout } from "@/components/structured-chat/StructuredChatLayout";
import { StructureMap } from "@/components/structured-chat/StructureMap";
import { MessageStream, Message } from "@/components/structured-chat/MessageStream";
import { ThreadPanel } from "@/components/ThreadPanel";
import { useStructuredChat } from '@/hooks/useStructuredChat';
import { streamChat } from '@/lib/gemini';
import { QueryInput } from "@/components/QueryInput";
import {
  getSessionList,
  createNewSession,
  loadSessionData,
  saveSessionData,
  deleteSession,
  updateSessionTitle,
  ChatSession
} from '@/utils/sessionManager';
import { Plus, MessageSquare, Trash2, LogOut, Settings } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { User } from '@supabase/supabase-js';
import { SettingsModal } from '@/components/SettingsModal';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  // --- State定義 ---
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionList, setSessionList] = useState<ChatSession[]>([]);

  // コンテンツState (Supabase移行に伴い、ここで管理)
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeThread, setActiveThread] = useState<{ blockId: string; content: string } | null>(null);
  const [threads, setThreads] = useState<Record<string, any[]>>({});

  // 保存中フラグ
  const [isSaving, setIsSaving] = useState(false);

  // --- 認証状態の監視 ---
  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- 1. 初期ロード (ログイン後に実行) ---
  useEffect(() => {
    if (!user) return;

    const init = async () => {
      const list = await getSessionList();
      setSessionList(list);

      if (list.length > 0) {
        // 最新のセッションをロード
        await switchSession(list[0].id);
      } else {
        // なければ作成
        await handleNewChat();
      }
    };
    init();
  }, [user]);

  // --- 2. 自動保存 ---
  useEffect(() => {
    if (!currentSessionId || !user) return;

    const save = async () => {
      setIsSaving(true);
      // ★重要: 配列をJSON文字列に変換して保存
      await saveSessionData(currentSessionId, {
        main_text: JSON.stringify(messages),
        threads
      });
      setIsSaving(false);
    };

    const timer = setTimeout(save, 1000);
    return () => clearTimeout(timer);

  }, [messages, threads, currentSessionId]);

  // --- アクション関数 ---

  const handleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/auth/callback`,
      },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSessionList([]);
    setCurrentSessionId(null);
    setSessionList([]);
    setCurrentSessionId(null);
    setMessages([]);
    setActiveThread(null);
    setThreads({});
  };

  const handleNewChat = async () => {
    const newSession = await createNewSession();
    if (newSession) {
      const list = await getSessionList();
      setSessionList(list);

      setMessages([]);
      setActiveThread(null);
      setThreads({});
      setCurrentSessionId(newSession.id);
    }
  };

  const switchSession = async (sessionId: string) => {
    setCurrentSessionId(sessionId);
    const data = await loadSessionData(sessionId);
    if (data) {
      // DBにはJSON文字列として入っているのでパースする
      try {
        const parsed = JSON.parse(data.main_text);
        if (Array.isArray(parsed)) {
          setMessages(parsed);
        } else {
          // もし配列じゃなければ（古いデータ）、無理やりメッセージ化
          setMessages(data.main_text ? [{ role: 'model', content: data.main_text }] : []);
        }
      } catch (e) {
        // JSONパース失敗時（古いデータ）
        setMessages(data.main_text ? [{ role: 'model', content: data.main_text }] : []);
      }

      setThreads(data.threads);
      setActiveThread(null);
    }
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("このチャットを削除しますか？")) return;

    await deleteSession(sessionId);

    const list = await getSessionList();
    setSessionList(list);

    if (currentSessionId === sessionId) {
      if (list.length > 0) {
        await switchSession(list[0].id);
      } else {
        await handleNewChat();
      }
    }
  };

  // タイトル更新ロジック (ラッパー)
  const handleTitleUpdate = async (prompt: string) => {
    if (messages.length === 0 && currentSessionId) {
      const newTitle = prompt.length > 20 ? prompt.substring(0, 20) + "..." : prompt;
      await updateSessionTitle(currentSessionId, newTitle);
      const list = await getSessionList();
      setSessionList(list);
    }
  };

  if (loading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="p-8 bg-white shadow-lg rounded-lg text-center">
          <h1 className="text-2xl font-bold mb-6 text-gray-800">Block Chat App</h1>
          <button
            onClick={handleLogin}
            className="flex items-center justify-center gap-3 w-full bg-white border border-gray-300 text-gray-700 font-medium py-3 px-6 rounded hover:bg-gray-50 transition shadow-sm"
          >
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white dark:bg-[#191919]">
      {currentSessionId && (
        <StructuredChatContainerWithSidebar
          sessionId={currentSessionId}
          sessionList={sessionList}
          messages={messages}
          setMessages={setMessages}
          activeThread={activeThread}
          setActiveThread={setActiveThread}
          threads={threads}
          setThreads={setThreads}
          onNewChat={handleNewChat}
          onSwitchSession={switchSession}
          onDeleteSession={handleDeleteSession}
          onLogout={handleLogout}
          onTitleUpdate={handleTitleUpdate}
          isSaving={isSaving}
        />
      )}
    </div>
  );
}

// --- 内部コンポーネント ---

interface ContainerProps {
  sessionId: string;
  sessionList: ChatSession[];
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  activeThread: { blockId: string; content: string } | null;
  setActiveThread: React.Dispatch<React.SetStateAction<{ blockId: string; content: string } | null>>;
  threads: Record<string, any[]>;
  setThreads: React.Dispatch<React.SetStateAction<Record<string, any[]>>>;
  onNewChat: () => void;
  onSwitchSession: (id: string) => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onLogout: () => void;
  onTitleUpdate: (prompt: string) => void;
  isSaving: boolean;
}

const StructuredChatContainerWithSidebar: React.FC<ContainerProps> = ({
  sessionId,
  sessionList,
  messages,
  setMessages,
  activeThread,
  setActiveThread,
  threads,
  setThreads,
  onNewChat,
  onSwitchSession,
  onDeleteSession,
  onLogout,
  onTitleUpdate,
  isSaving
}) => {
  const {
    blocks,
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
    activeThreadId: activeThread?.blockId ?? null,
    onThreadActivate: (id, content) => setActiveThread({ blockId: id, content }),
    onThreadClose: () => setActiveThread(null)
  });

  const [sidebarMode, setSidebarMode] = useState<'map' | 'history'>('map');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const handleMainSubmit = async (content: string) => {
    onTitleUpdate(content);

    // ユーザーのメッセージを即座に追加
    const newHistory: Message[] = [
      ...messages,
      { role: 'user', content }
    ];
    setMessages(newHistory);

    // AIの空メッセージを追加（ここに向けてストリーミングする）
    const aiMessageIndex = newHistory.length;
    const initialAiMsg: Message = { role: 'model', content: '' };
    setMessages(prev => [...prev, initialAiMsg]);

    try {
      // 履歴の作成
      const history = messages.map(m => ({
        role: m.role,
        parts: m.content
      }));

      let fullResponse = "";
      await streamChat(content, history, (chunkText) => {
        fullResponse = chunkText; // streamChat returns accumulated text
        setMessages(prev => {
          const updated = [...prev];
          updated[aiMessageIndex] = { role: 'model', content: fullResponse };
          return updated;
        });
      });

    } catch (error) {
      console.error(error);
    }
  };

  const SidebarContent = () => {
    if (sidebarMode === 'map') {
      return (
        <StructureMap
          blocks={blocks}
          threads={[]} // Map doesn't need threads array in new model, or we can convert Record to array if needed
          activeBlockId={activeThreadId || null}
          onJumpToBlock={handleJumpToBlock}
        />
      );
    } else {
      return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-[#1e1e1e]">
          <div className="p-4">
            <button
              onClick={onNewChat}
              className="w-full py-2 px-4 bg-blue-600 text-white rounded shadow hover:bg-blue-700 flex items-center justify-center gap-2 mb-4 transition-colors"
            >
              <Plus size={16} />
              <span>New Chat</span>
            </button>

            <div className="space-y-2">
              {sessionList.map(session => (
                <div
                  key={session.id}
                  onClick={() => onSwitchSession(session.id)}
                  className={`p-3 rounded cursor-pointer group flex justify-between items-center transition-colors
                                        ${sessionId === session.id
                      ? 'bg-white dark:bg-[#2d2d2d] shadow border border-gray-200 dark:border-gray-700 text-blue-600 dark:text-blue-400'
                      : 'hover:bg-gray-200 dark:hover:bg-[#2d2d2d] text-gray-700 dark:text-gray-300'}
                                    `}
                >
                  <div className="truncate text-sm font-medium flex-1 mr-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare size={14} className="opacity-50" />
                      <span className="truncate">{session.title}</span>
                    </div>
                    <div className="text-xs text-gray-400 font-normal mt-1 ml-6">
                      {new Date(session.last_modified).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={(e) => onDeleteSession(session.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-opacity"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="p-4 border-t border-gray-200 dark:border-gray-800">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="w-full py-2 px-4 text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#2d2d2d] rounded flex items-center justify-center gap-2 mb-2 transition-colors"
            >
              <Settings size={16} />
              <span>Settings</span>
            </button>
            <button
              onClick={onLogout}
              className="w-full py-2 px-4 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      );
    }
  };

  return (
    <>
      <StructuredChatLayout
        leftColumn={
          <div className="flex flex-col h-full">
            {/* タブヘッダー */}
            <div className="flex border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#1e1e1e]">
              <button
                onClick={() => setSidebarMode('map')}
                className={`flex-1 p-3 text-xs font-bold transition-colors ${sidebarMode === 'map'
                  ? 'bg-white dark:bg-[#1e1e1e] text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-[#252525]'
                  }`}
              >
                DISCUSSION MAP
              </button>
              <button
                onClick={() => setSidebarMode('history')}
                className={`flex-1 p-3 text-xs font-bold transition-colors ${sidebarMode === 'history'
                  ? 'bg-white dark:bg-[#1e1e1e] text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-[#252525]'
                  }`}
              >
                HISTORY
              </button>
            </div>

            {/* コンテンツ */}
            <div className="flex-1 overflow-y-auto">
              <SidebarContent />
            </div>

            {/* 保存インジケータ */}
            {isSaving && (
              <div className="p-1 bg-yellow-100 text-yellow-800 text-xs text-center">
                Saving...
              </div>
            )}
          </div>
        }
        centerColumn={
          <div className="flex flex-col h-full relative">
            <div className="flex-1 overflow-y-auto pb-32">
              <MessageStream
                messages={messages}
                activeBlockId={activeThread?.blockId ?? null}
                onThreadOpen={(blockId, content) => setActiveThread({ blockId, content })}
              />
            </div>
            {/* Input Area */}
            <div className="absolute bottom-0 left-0 w-full p-4 bg-gradient-to-t from-white via-white to-transparent dark:from-[#191919] dark:via-[#191919]">
              <div className="max-w-3xl mx-auto">
                <QueryInput
                  onSubmit={(text) => handleMainSubmit(text)}
                  placeholder="続きを書く / 質問する..."
                />
              </div>
            </div>
          </div>
        }
        rightColumn={
          activeThreadId ? (
            <ThreadPanel
              blockId={activeThreadId}
              blockContent={activeThread?.content || ""}
              messages={activeThreadReplies || []}
              onClose={handleCloseThread}
              onSendMessage={handleSendMessageToThread}
            />
          ) : null
        }
        showRightColumn={!!activeThreadId}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </>
  );
};
