"use client";

import { useState, useEffect } from 'react';
import { useAuth } from '@/src/hooks/useAuth';
import { useChatList } from '@/src/hooks/useChatList';
import { useChatRoom } from '@/src/hooks/useChatRoom';
import { useStructuredChat } from '@/hooks/useStructuredChat';
import { useUsageLimit } from '@/src/hooks/useUsageLimit';
import { getModelKey, getStorageKey } from '@/src/utils/storage';

// UI Components
import { MessageStream } from '@/components/structured-chat/MessageStream';
import { ThreadPanel } from '@/components/ThreadPanel';
import { StructureMap } from '@/components/structured-chat/StructureMap';
import { UserMenu } from '@/components/UserMenu';
import { SettingsModal } from '@/components/SettingsModal';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Skeleton } from '@/components/Skeleton';
import { Menu, PanelLeftClose, PanelLeftOpen, Image as ImageIcon, Send, X, ArrowLeft } from 'lucide-react';
import { QueryInput } from '@/components/QueryInput';
import { createPreviewUrl } from '@/lib/image-utils';

export default function Home() {
  // 1. 認証フック
  const { user, loading: authLoading, loginWithGoogle, logout } = useAuth();

  // 2. リスト管理フック
  const {
    sessionList, currentSessionId, setCurrentSessionId, isLoadingList,
    handleNewChat, handleDeleteSession, refreshList
  } = useChatList(user);

  // 3. チャットルーム管理フック (ここが脳みそ)
  const {
    messages, setMessages, threads, setThreads, activeThread, setActiveThread, isSaving,
    sendMessage, sendThreadMessage, deleteThread
  } = useChatRoom(currentSessionId, user, refreshList);

  // 4. 構造化チャットフック (Map機能など)
  const {
    blocks,
    activeThreadId,
    handleDeepDive,
    handleCloseThread,
    handleJumpToBlock,
  } = useStructuredChat({
    messages,
    setMessages,
    threads,
    setThreads,
    activeThreadId: activeThread?.blockId ?? null,
    onThreadActivate: (id, content) => setActiveThread({ blockId: id, content }),
    onThreadClose: () => setActiveThread(null),
  });

  // 5. Usage Limit Hook
  const { remaining, isUnlimited, max, usage } = useUsageLimit(messages.length, user);

  // UI State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(600);
  const [isResizing, setIsResizing] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'map' | 'history'>('map');
  const [currentModel, setCurrentModel] = useState<string>('gemini-2.5-flash');

  // Load model from local storage on mount
  useEffect(() => {
    if (user) {
      const savedModel = localStorage.getItem(getModelKey(user.id));
      if (savedModel) {
        setCurrentModel(savedModel);
      }
    }
  }, [user]);

  const handleModelChange = (model: string) => {
    setCurrentModel(model);
    if (user) {
      localStorage.setItem(getModelKey(user.id), model);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  // --- UI Helpers ---
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setSelectedImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const onMainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !selectedImage) return;
    sendMessage(input, selectedImage);
    setInput('');
    setSelectedImage(null);
  };

  // --- Render ---
  if (authLoading) return <div className="flex h-screen items-center justify-center dark:bg-gray-950"><Skeleton className="w-10 h-10 rounded-full" /></div>;

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <button onClick={loginWithGoogle} className="bg-white p-4 rounded shadow">Sign in with Google</button>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-gray-950 dark:text-gray-100 relative"
      onMouseMove={(e) => { if (isResizing && e.clientX < window.innerWidth - 300) setSidebarWidth(window.innerWidth - e.clientX); }}
      onMouseUp={() => setIsResizing(false)}
    >

      {/* --- 左サイドバー --- */}
      <div className={`
        bg-gray-50 dark:bg-gray-900 border-r dark:border-gray-800 flex-col z-40
        md:relative md:transition-all md:duration-300
        ${isSidebarOpen ? 'md:w-80' : 'md:w-0 md:overflow-hidden md:border-none'}
        fixed inset-0 w-3/4 shadow-2xl transition-transform duration-300
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Sidebar Header (Menu Button) */}
        <div className="h-16 flex items-center px-4 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-600 dark:text-gray-300 hidden md:block">
            <Menu size={24} />
          </button>
          <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-600 dark:text-gray-300 md:hidden">
            <ArrowLeft size={24} />
          </button>
        </div>

        {/* タブ切り替え */}
        <div className="flex border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 flex-shrink-0">
          <button
            onClick={() => setSidebarMode('map')}
            className={`flex-1 p-3 text-xs font-bold transition-colors ${sidebarMode === 'map'
              ? 'bg-white dark:bg-gray-900 text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
          >
            THREADS
          </button>
          <button
            onClick={() => setSidebarMode('history')}
            className={`flex-1 p-3 text-xs font-bold transition-colors ${sidebarMode === 'history'
              ? 'bg-white dark:bg-gray-900 text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
          >
            HISTORY
          </button>
        </div>

        {/* リスト */}
        <div className="flex-1 overflow-y-auto">
          {sidebarMode === 'map' ? (
            <StructureMap
              blocks={blocks}
              threads={Object.entries(threads).map(([blockId, replies]) => ({
                threadId: blockId,
                parentBlockId: blockId,
                parentMessageId: "",
                createdAt: replies[0]?.createdAt || new Date().toISOString(),
                replies: replies
              }))}
              activeBlockId={activeThreadId || null}
              onJumpToBlock={handleJumpToBlock}
              onDeleteThread={deleteThread}
            />
          ) : (
            <div className="p-4 space-y-2">
              <button
                onClick={() => handleNewChat()}
                className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700 flex items-center justify-center gap-2 mb-6 transition-all active:scale-95"
              >
                <span className="font-medium">New Chat</span>
              </button>
              {isLoadingList ? (
                <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
              ) : (
                sessionList.map(session => (
                  <div
                    key={session.id}
                    onClick={() => setCurrentSessionId(session.id)}
                    className={`p-3 rounded cursor-pointer group flex justify-between items-center transition-colors
                       ${currentSessionId === session.id
                        ? 'bg-white dark:bg-gray-800 shadow border border-gray-200 dark:border-gray-700 text-blue-600 dark:text-blue-400'
                        : 'hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'}
                     `}
                  >
                    <div className="truncate text-sm font-medium flex-1 mr-2">{session.title}</div>
                    <button
                      onClick={(e) => handleDeleteSession(session.id, e)}
                      className="p-2 text-gray-400 hover:text-red-500 transition-colors md:opacity-0 md:group-hover:opacity-100"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Sidebar Footer: Usage Limit & User Info */}
        <div className="border-t bg-white dark:bg-gray-950 p-3 flex-shrink-0">
          {!isUnlimited && (
            <div className="mb-3 px-2">
              <div className="flex justify-between text-[10px] text-gray-500 dark:text-gray-400 mb-1">
                <span>Daily Usage</span>
                <span>{usage} / {max}</span>
              </div>
              <div className="h-1.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${remaining < 5 ? 'bg-red-500' : 'bg-blue-500'
                    }`}
                  style={{ width: `${(usage / max) * 100}%` }}
                />
              </div>
              {remaining === 0 && (
                <p className="text-[10px] text-red-500 mt-1 font-bold">
                  制限に達しました。キーを設定してください。
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* --- メインエリア --- */}
      <div className="flex-1 flex flex-col min-w-0 relative h-full">
        {/* ヘッダー (固定) */}
        <div className="absolute top-0 left-0 right-0 h-16 z-10 flex items-center justify-between px-4 bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            {/* PCサイドバー開閉ボタン (サイドバーが閉じている時のみ表示) */}
            {!isSidebarOpen && (
              <div className="hidden md:block">
                <button onClick={() => setIsSidebarOpen(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-600 dark:text-gray-300">
                  <Menu size={24} />
                </button>
              </div>
            )}

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-600 dark:text-gray-300">
                <Menu size={24} />
              </button>
            </div>

            {/* Chat Title */}
            <h1 className="text-lg font-semibold text-gray-700 dark:text-gray-200 truncate max-w-md">
              {sessionList.find(s => s.id === currentSessionId)?.title || "New Chat"}
            </h1>
          </div>

          {/* 右上ユーザーメニュー */}
          <div>
            <UserMenu user={user} hasCustomKey={!!(user && localStorage.getItem(getStorageKey(user.id)))} onOpenSettings={() => setIsSettingsOpen(true)} onLogout={logout} />
          </div>
        </div>

        {/* チャットストリーム (スクロール可能) */}
        <div className="flex-1 overflow-y-auto pt-16 scroll-smooth">
          <MessageStream
            messages={messages}
            activeBlockId={activeThread?.blockId ?? null}
            onThreadOpen={(id) => handleDeepDive(id)}
            threads={threads}
          />
        </div>

        {/* 入力フォーム */}
        <div className="p-4 border-t dark:border-gray-800 bg-white dark:bg-gray-950">
          <div className="max-w-4xl mx-auto">
            <QueryInput
              onSubmit={async (text, images, model) => {
                let imageBase64 = null;
                if (images && images.length > 0) {
                  try {
                    imageBase64 = await fileToBase64(images[0]);
                  } catch (e) {
                    console.error("Failed to convert image", e);
                  }
                }
                sendMessage(text, imageBase64);
              }}
              isLoading={false}
              currentModel={currentModel}
              onModelChange={handleModelChange}
              hasCustomKey={!!(user && localStorage.getItem(getStorageKey(user.id)))}
            />
          </div>
          <div className="text-center text-xs text-gray-400 mt-2">
            Gemini can make mistakes. Consider checking important information.
          </div>
        </div>
      </div>

      {/* --- 右スレッドパネル --- */}
      {
        activeThread && (
          <div style={{ width: sidebarWidth }} className="bg-white dark:bg-gray-900 border-l dark:border-gray-800 shadow-xl relative z-30 flex flex-col h-full">
            {/* リサイズハンドル */}
            <div onMouseDown={() => setIsResizing(true)} className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-500 z-50" />

            <ThreadPanel
              blockId={activeThread.blockId}
              blockContent={activeThread.content}
              messages={threads[activeThread.blockId] || []}
              onSendMessage={(query, context, image) => sendThreadMessage(query, context, image)}
              onClose={handleCloseThread}
              onDelete={() => deleteThread(activeThread.blockId)}
            />
          </div>
        )
      }

      {/* モーダル */}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} user={user} />

      {/* スマホ用オーバーレイ */}
      {isMobileMenuOpen && <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
    </div >
  );
}
