"use client";

import { SYSTEM_PROMPT, THREAD_PROMPT_SUFFIX } from '@/utils/prompts';
import React, { useState, useEffect } from "react";
import { StructuredChatLayout } from "@/components/structured-chat/StructuredChatLayout";
import { StructureMap } from "@/components/structured-chat/StructureMap";
import { MessageStream, Message } from "@/components/structured-chat/MessageStream";
import { ThreadPanel } from "@/components/ThreadPanel";
import { useStructuredChat } from '@/hooks/useStructuredChat';
import { streamChat, getGenAI } from '@/lib/gemini';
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
import { Plus, MessageSquare, Trash2, LogOut, Settings, Menu, ArrowLeft, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { User } from '@supabase/supabase-js';
import { SettingsModal } from '@/components/SettingsModal';
import { ConfirmationModal } from '@/components/ConfirmationModal';
import { processImage } from '@/lib/image-utils';
import { toast } from 'sonner';
import { Skeleton } from '@/components/Skeleton';
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from '@/components/UserMenu';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  // --- State定義 ---
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionList, setSessionList] = useState<ChatSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash');

  // コンテンツState (Supabase移行に伴い、ここで管理)
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeThread, setActiveThread] = useState<{ blockId: string; content: string } | null>(null);
  const [threads, setThreads] = useState<Record<string, any[]>>({});

  // 保存中フラグ
  const [isSaving, setIsSaving] = useState(false);
  // セッションロード完了フラグ (誤って空データを保存しないため)
  const [isSessionLoaded, setIsSessionLoaded] = useState(false);

  // 削除確認モーダル用
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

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
      setIsLoadingSessions(true);
      const list = await getSessionList();
      setSessionList(list);
      setIsLoadingSessions(false);

      // Load saved model
      const savedModel = localStorage.getItem('user_gemini_model');
      if (savedModel) {
        setSelectedModel(savedModel);
      }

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
    if (!currentSessionId || !user || !isSessionLoaded) return;

    const save = async () => {
      setIsSaving(true);
      // ★重要: 配列をJSON文字列に変換して保存
      const updatedTime = await saveSessionData(currentSessionId, {
        main_text: JSON.stringify(messages),
        threads
      });

      if (updatedTime) {
        updateLocalSessionList(currentSessionId, updatedTime);
      }

      setIsSaving(false);
    };

    const timer = setTimeout(save, 1000);
    return () => clearTimeout(timer);

  }, [messages, threads, currentSessionId, isSessionLoaded]);

  // --- ヘルパー関数 ---
  const updateLocalSessionList = (sessionId: string, lastModified: string) => {
    setSessionList(prev => {
      const targetIndex = prev.findIndex(s => s.id === sessionId);
      if (targetIndex === -1) return prev;

      const target = { ...prev[targetIndex], last_modified: lastModified };
      const newList = [...prev];
      newList.splice(targetIndex, 1); // Remove from current pos
      newList.unshift(target); // Add to top
      return newList;
    });
  };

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
      setThreads({});
      setCurrentSessionId(newSession.id);
      setIsSessionLoaded(true);
    }
  };

  const switchSession = async (sessionId: string) => {
    setIsSessionLoaded(false); // ロード開始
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
      setThreads(data.threads);
      setActiveThread(null);
      setIsSessionLoaded(true); // ロード完了
    }
  };

  const handleDeleteClick = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessionToDelete(sessionId);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return;

    try {
      await deleteSession(sessionToDelete);
    } catch (error) {
      console.error("Failed to delete session:", error);
      toast.error("削除に失敗しました", {
        description: "もう一度お試しください。"
      });
      return;
    }

    const list = await getSessionList();
    setSessionList(list);

    if (currentSessionId === sessionToDelete) {
      if (list.length > 0) {
        await switchSession(list[0].id);
      } else {
        await handleNewChat();
      }
    }
    setSessionToDelete(null);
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
    return (
      <div className="flex h-screen items-center justify-center bg-white dark:bg-[#191919]">
        <div className="animate-spin h-10 w-10 border-4 border-blue-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAFAFA] dark:bg-[#0A0A0A] relative overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-500/20 blur-[120px] rounded-full mix-blend-multiply dark:mix-blend-screen animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-purple-500/20 blur-[120px] rounded-full mix-blend-multiply dark:mix-blend-screen animate-pulse" style={{ animationDelay: '2s' }} />

        <div className="relative z-10 p-8 md:p-12 bg-white/70 dark:bg-black/40 backdrop-blur-xl shadow-2xl rounded-3xl border border-white/50 dark:border-white/10 max-w-md w-full mx-4 text-center">
          {/* Logo / Icon */}
          <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl mx-auto mb-8 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Settings className="text-white w-10 h-10 animate-spin-slow" />
          </div>

          <h1 className="text-4xl font-bold mb-3 bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-400 tracking-tight">
            Weave
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mb-10 text-lg font-light">
            Weaving Contexts,<br />Structuring Thoughts.
          </p>

          <button
            onClick={handleLogin}
            className="group relative flex items-center justify-center gap-3 w-full bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-medium py-4 px-6 rounded-xl hover:bg-gray-50 dark:hover:bg-[#252525] transition-all duration-300 shadow-sm hover:shadow-md hover:scale-[1.02]"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            <span className="group-hover:text-gray-900 dark:group-hover:text-white transition-colors">Sign in with Google</span>
          </button>

          <div className="mt-8 text-xs text-gray-400 dark:text-gray-600">
            © 2024 Weave Project. All rights reserved.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white dark:!bg-gray-950 dark:text-gray-100 relative">
      {currentSessionId && (
        <StructuredChatContainerWithSidebar
          user={user}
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
          onDeleteSession={handleDeleteClick}
          onLogout={handleLogout}
          onTitleUpdate={handleTitleUpdate}
          isSaving={isSaving}
          onUpdateSessionList={updateLocalSessionList}
          isLoadingSessions={isLoadingSessions}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
        />
      )}
      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="チャットの削除"
        message="このチャットを削除してもよろしいですか？この操作は取り消せません。"
        confirmText="削除する"
        isDangerous={true}
      />
    </div>
  );
}

// --- 内部コンポーネント ---

interface ContainerProps {
  user: User | null;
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
  onUpdateSessionList: (sessionId: string, lastModified: string) => void;
  isLoadingSessions: boolean;
  selectedModel: string;
  onModelChange: (model: string) => void;
}

const StructuredChatContainerWithSidebar: React.FC<ContainerProps> = ({
  user,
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
  isSaving,
  onUpdateSessionList,
  isLoadingSessions,
  selectedModel,
  onModelChange
}) => {
  const {
    blocks,
    activeThreadId,
    activeThreadReplies,
    activeContextBlock,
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
    onSave: (updatedThreads) => handleThreadSave(updatedThreads)
  });

  // ★リサイズ用のState
  const [sidebarWidth, setSidebarWidth] = useState(600); // 初期幅 600px
  const [isResizing, setIsResizing] = useState(false);
  // 統一されたサイドバー開閉状態 (デフォルト閉じる)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // ★ドラッグ処理のロジック
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      // 右端からの距離 = 新しい幅
      const newWidth = window.innerWidth - e.clientX;

      // 最小300px, 最大画面の80% などの制限をかけると安全
      if (newWidth > 300 && newWidth < window.innerWidth * 0.8) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = 'default'; // カーソルを戻す
    };

    if (isResizing) {
      // ドラッグ中は画面全体でイベントを拾う
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize'; // カーソルを変更
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleThreadSave = async (updatedThreads: Record<string, any[]>) => {
    if (sessionId) {
      const updatedTime = await saveSessionData(sessionId, {
        main_text: JSON.stringify(messages),
        threads: updatedThreads
      });
      if (updatedTime) {
        onUpdateSessionList(sessionId, updatedTime);
      }
    }
  };

  const handleThreadMessage = async (userQuery: string, contextBlock: string, image?: string | null): Promise<string> => {
    // 現在開いているスレッドIDがない場合は何もしない
    if (!activeThread) return "";
    const blockId = activeThread.blockId;

    // 1. ユーザーのメッセージを履歴に追加
    const userContent = userQuery + (image ? "\n[画像添付]" : "");
    const userMsg: Message = { role: 'user', content: userContent };

    setThreads(prev => {
      const currentHistory = prev[blockId] || [];
      return {
        ...prev,
        [blockId]: [...currentHistory, userMsg]
      };
    });

    // 2. AIの応答準備 (空のメッセージを追加)
    const aiMsg: Message = { role: 'model', content: '' };

    setThreads(prev => {
      const currentHistory = prev[blockId] || [];
      return {
        ...prev,
        [blockId]: [...currentHistory, aiMsg]
      };
    });

    try {
      console.log("Starting thread generation for block:", blockId);
      const genAI = getGenAI();
      // Use state instead of reading localStorage directly
      const model = genAI.getGenerativeModel({ model: selectedModel });

      // プロンプト作成 (システムプロンプト + 文脈 + 質問)
      const finalPrompt = `
${SYSTEM_PROMPT}
${THREAD_PROMPT_SUFFIX}

--- 引用テキスト ---
${contextBlock}
-------------------

ユーザーの質問: ${userQuery}
`;

      console.log("Sending prompt to Gemini...");
      // ストリーミング送信開始
      let result;

      if (image) {
        const base64Data = image.split(',')[1];
        result = await model.generateContentStream([
          finalPrompt,
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/jpeg",
            },
          },
        ]);
      } else {
        result = await model.generateContentStream(finalPrompt);
      }

      let fullResponse = "";

      for await (const chunk of result.stream) {
        const chunkText = chunk.text();
        fullResponse += chunkText;

        // 3. ストリーミング受信のたびにStateを更新
        setThreads(prev => {
          const currentHistory = prev[blockId];
          if (!currentHistory) return prev; // 安全策

          // 配列の最後（今追加したAIメッセージ）の中身を書き換える
          const newHistory = [...currentHistory];
          newHistory[newHistory.length - 1] = {
            role: 'model',
            content: fullResponse
          };

          return {
            ...prev,
            [blockId]: newHistory
          };
        });
      }
      console.log("Thread generation complete");
      return fullResponse;
    } catch (error) {
      console.error("Thread Error:", error);

      // エラーをUIに表示
      setThreads(prev => {
        const currentHistory = prev[blockId];
        if (!currentHistory) return prev;

        const newHistory = [...currentHistory];
        // 最後のメッセージ（空のAIメッセージ）をエラーメッセージに置き換え
        newHistory[newHistory.length - 1] = {
          role: 'model',
          content: "エラーが発生しました: " + (error instanceof Error ? error.message : String(error))
        };

        return {
          ...prev,
          [blockId]: newHistory
        };
      });

      return "Error occurred";
    }
  };

  // const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // 削除 (isSidebarOpenに統合)
  const [sidebarMode, setSidebarMode] = useState<'map' | 'history'>('map');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hasCustomKey, setHasCustomKey] = useState(false);

  // 起動時にチェック
  useEffect(() => {
    const key = localStorage.getItem('user_gemini_api_key');
    setHasCustomKey(!!key);
  }, [isSettingsOpen]);

  const handleMainSubmit = async (content: string, images: File[] = []) => {
    onTitleUpdate(content);

    // ユーザーのメッセージを即座に追加
    const newHistory: Message[] = [
      ...messages,
      { role: 'user', content }
    ];
    setMessages(newHistory);

    // ★即時保存 (ユーザーメッセージを確実に保存)
    if (sessionId) {
      const updatedTime = await saveSessionData(sessionId, {
        main_text: JSON.stringify(newHistory),
        threads
      });
      if (updatedTime) {
        onUpdateSessionList(sessionId, updatedTime);
      }
    }

    // AIの空メッセージを追加（ここに向けてストリーミングする）
    const aiMessageIndex = newHistory.length;
    const initialAiMsg: Message = { role: 'model', content: '' };
    setMessages(prev => [...prev, initialAiMsg]);



    // ...

    try {
      // 履歴の作成
      const history = [
        { role: 'user', parts: SYSTEM_PROMPT },
        { role: 'model', parts: '承知いたしました。その設定で回答します。' },
        ...messages.map(m => ({
          role: m.role,
          parts: m.content
        }))
      ] as { role: "user" | "model"; parts: string }[];

      // 画像の処理
      const processedImages = [];
      if (images && images.length > 0) {
        for (const img of images) {
          const result = await processImage(img);
          if (result.success && result.data) {
            processedImages.push({
              base64: result.data,
              mimeType: img.type
            });
          }
        }
      }

      let fullResponse = "";
      // Use state
      await streamChat(content, history, (chunkText) => {
        fullResponse = chunkText; // streamChat returns accumulated text
        setMessages(prev => {
          const updated = [...prev];
          updated[aiMessageIndex] = { role: 'model', content: fullResponse };
          return updated;
        });
      }, processedImages, selectedModel);

      // ストリーミング完了後にも保存 (念のため)
      if (sessionId) {
        const finalHistory = [...newHistory, { role: 'model', content: fullResponse }];
        const updatedTime = await saveSessionData(sessionId, {
          main_text: JSON.stringify(finalHistory),
          threads
        });
        if (updatedTime) {
          onUpdateSessionList(sessionId, updatedTime);
        }
      }

    } catch (error) {
      console.error(error);
    }
  };

  const SidebarContent = () => {
    if (sidebarMode === 'map') {
      // Convert threads record to array for StructureMap
      const threadArray = Object.entries(threads).map(([blockId, replies]) => ({
        threadId: blockId,
        parentBlockId: blockId,
        parentMessageId: "", // Not strictly needed for map display
        createdAt: replies[0]?.createdAt || new Date().toISOString(),
        replies: replies
      }));

      return (
        <StructureMap
          blocks={blocks}
          threads={threadArray}
          activeBlockId={activeThreadId || null}
          onJumpToBlock={handleJumpToBlock}
        />
      );
    } else {
      return (
        <div className="flex flex-col h-full bg-gray-50 dark:!bg-gray-900">
          <div className="p-4">
            <button
              onClick={onNewChat}
              className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700 flex items-center justify-center gap-2 mb-6 transition-all active:scale-95"
            >
              <Plus size={18} />
              <span className="font-medium">New Chat</span>
            </button>

            <div className="space-y-2">
              {isLoadingSessions ? (
                <div className="space-y-3 mt-4 px-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                sessionList.map(session => (
                  <div
                    key={session.id}
                    onClick={() => onSwitchSession(session.id)}
                    className={`p-3 rounded cursor-pointer group flex justify-between items-center transition-colors
                                          ${sessionId === session.id
                        ? 'bg-white dark:bg-gray-800 shadow border border-gray-200 dark:border-gray-700 text-blue-600 dark:text-blue-400'
                        : 'hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'}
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
                      className="p-2 text-gray-400 hover:text-red-500 transition-colors md:opacity-0 md:group-hover:opacity-100"
                      title="削除"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="border-t bg-white dark:bg-gray-950 p-3 md:hidden">
            {/* A. ユーザー情報 (Googleアイコン + メアド) */}
            {user && (
              <div className="flex items-center gap-3 mb-3 px-2">
                {/* アバター画像 */}
                <img
                  src={user.user_metadata.avatar_url}
                  alt="User"
                  className="w-8 h-8 rounded-full border border-gray-200"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-gray-700 dark:text-gray-200 truncate">
                    {user.user_metadata.full_name || "User"}
                  </div>
                  <div className="text-[10px] text-gray-500 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
            )}

            {/* B. APIキーの状態表示 */}
            <div className="mb-2 px-2">
              {hasCustomKey ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-green-100 text-green-700 text-[10px] font-medium border border-green-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                  Custom Key Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-gray-100 text-gray-500 text-[10px] border border-gray-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                  Default Key
                </span>
              )}
            </div>

            {/* C. 設定・ログアウトボタン (横並びでコンパクトに) */}
            <div className="flex gap-1">
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="flex-1 flex items-center justify-center gap-2 p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition text-xs font-medium"
                title="設定を開く"
              >
                <Settings size={16} />
                Settings
              </button>

              <ThemeToggle /> {/* さっき作ったテーマ切り替えボタン */}

              <button
                onClick={onLogout}
                className="p-2 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition"
                title="ログアウト"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <>
      <div className="flex h-screen overflow-hidden bg-white dark:bg-gray-950 relative w-full">

        {/* --- A. Left Sidebar (History/Map) --- */}
        <div className={`
          bg-gray-50 dark:!bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col z-50
          transition-transform duration-300
          fixed inset-y-0 left-0 shadow-2xl
          w-3/4 md:w-80
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}>
          {/* Menu Button (Replaces Close Button) */}
          <div className="h-14 flex items-center px-4 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 -ml-2 text-gray-600 dark:text-gray-300">
              <Menu />
            </button>
          </div>

          <div className="flex flex-col h-full overflow-hidden">
            {/* Tab Header */}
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

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              <SidebarContent />
            </div>

            {/* Save Indicator */}
            {isSaving && (
              <div className="p-1 bg-yellow-100 text-yellow-800 text-xs text-center flex-shrink-0">
                Saving...
              </div>
            )}
          </div>
        </div>

        {/* Backdrop (Only active on mobile when open) */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 backdrop-blur-sm md:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* --- B. Center Column (Main Chat) --- */}
        <div className={`
          flex-1 flex flex-col w-full min-w-0 bg-white dark:bg-[#191919] relative
          transition-all duration-300 ease-in-out
          ${isSidebarOpen ? 'md:pl-80' : 'md:pl-0'}
        `}>

          {/* User Menu (Desktop Only) */}
          <div className="hidden md:block absolute top-3 right-6 z-20">
            {user && (
              <UserMenu
                user={user}
                hasCustomKey={hasCustomKey}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onLogout={onLogout}
              />
            )}
          </div>

          {/* Header (Always visible) */}
          <div className="h-14 border-b border-gray-200 dark:border-gray-800 flex items-center px-4 bg-white dark:bg-[#1e1e1e] flex-shrink-0 justify-between">
            <div className="flex items-center">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className={`p-2 -ml-2 text-gray-600 dark:text-gray-300 ${isSidebarOpen ? 'hidden' : ''}`}
              >
                <Menu />
              </button>
              <span className={`font-bold text-gray-700 dark:text-gray-200 truncate max-w-[200px] ${isSidebarOpen ? 'ml-0' : 'ml-2'}`}>
                {sessionList.find(s => s.id === sessionId)?.title || "Block Chat"}
              </span>
            </div>
          </div>

          {/* Main Chat Area */}
          <div className="flex-1 overflow-y-auto pb-32">
            <MessageStream
              messages={messages}
              activeBlockId={activeThread?.blockId ?? null}
              onThreadOpen={(blockId, content) => setActiveThread({ blockId, content })}
              threads={threads}
            />
          </div>

          {/* Input Form */}
          <div className={`
            absolute bottom-0 left-0 w-full p-4 z-30
            bg-gradient-to-t from-white via-white to-transparent dark:from-[#191919] dark:via-[#191919]
            transition-all duration-300 ease-in-out
            ${isSidebarOpen ? 'md:pl-80' : 'md:pl-0'}
          `}>
            <div className="max-w-3xl mx-auto w-full">
              <QueryInput
                onSubmit={handleMainSubmit}
                isLoading={false} // TODO: Add loading state if needed
                currentModel={selectedModel}
                onModelChange={(model) => {
                  onModelChange(model);
                  localStorage.setItem('user_gemini_model', model);
                }}
              />
            </div>
          </div>
        </div>

        {/* --- C. Right Sidebar (Thread Panel) --- */}
        {activeThreadId && (
          <div
            style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}
            className={`
            bg-white dark:bg-[#1e1e1e] border-l border-gray-200 dark:border-gray-800 z-50 shadow-2xl
            fixed inset-0 h-full flex flex-col animate-in slide-in-from-right
            w-full md:w-[var(--sidebar-width)]
            md:relative md:block md:animate-none
          `}
          >
            {/* ★★★ ここに追加: リサイズ用のハンドル（つまみ） ★★★ */}
            {/* PC表示の時だけ有効にする (md:block) */}
            <div
              onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
              className="hidden md:block absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-500 hover:w-1.5 transition-all z-50 -ml-0.5"
              title="ドラッグして幅を変更"
            />

            <ThreadPanel
              blockId={activeThreadId}
              blockContent={activeThread?.content || ""}
              messages={activeThreadReplies || []}
              onClose={() => setActiveThread(null)}
              onSendMessage={handleThreadMessage}
            />
          </div>
        )}

      </div>
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </>
  );
};
