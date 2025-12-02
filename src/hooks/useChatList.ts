import { useState, useEffect, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import {
    getSessionList,
    createNewSession,
    deleteSession,
    ChatSession
} from '@/utils/sessionManager';
import { toast } from 'sonner';

export const useChatList = (user: User | null) => {
    const [sessionList, setSessionList] = useState<ChatSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [isLoadingList, setIsLoadingList] = useState(false);

    // 一覧のロード
    const loadSessions = useCallback(async () => {
        if (!user) return;
        setIsLoadingList(true);
        try {
            const list = await getSessionList();
            setSessionList(list);
            // まだ選択されておらず、リストがあるなら最新を選択
            if (!currentSessionId && list.length > 0) {
                setCurrentSessionId(list[0].id);
            } else if (list.length === 0) {
                // セッションがなければ新規作成
                await handleNewChat();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoadingList(false);
        }
    }, [user, currentSessionId]);

    // 初回ロード
    useEffect(() => {
        if (user) loadSessions();
    }, [user]); // currentSessionIdを依存に入れると無限ループするので注意

    // 新規チャット
    const handleNewChat = async () => {
        try {
            const newSession = await createNewSession();
            if (newSession) {
                setSessionList(prev => [newSession, ...prev]);
                setCurrentSessionId(newSession.id);
                return newSession.id;
            }
        } catch (error) {
            toast.error("新規チャットの作成に失敗しました");
        }
        return null;
    };

    // 削除
    const handleDeleteSession = async (sessionId: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (!confirm("本当に削除しますか？")) return;

        try {
            await deleteSession(sessionId);
            setSessionList(prev => prev.filter(s => s.id !== sessionId));
            toast.success("削除しました");

            // 開いているチャットを消した場合
            if (currentSessionId === sessionId) {
                // 他のチャットがあればそれに切り替え、なければ新規作成
                const remaining = sessionList.filter(s => s.id !== sessionId);
                if (remaining.length > 0) {
                    setCurrentSessionId(remaining[0].id);
                } else {
                    handleNewChat();
                }
            }
        } catch (error) {
            toast.error("削除に失敗しました");
        }
    };

    // タイトル更新の反映（リスト側の表示更新用）
    const refreshList = async () => {
        const list = await getSessionList();
        setSessionList(list);
    };

    return {
        sessionList,
        currentSessionId,
        setCurrentSessionId,
        isLoadingList,
        handleNewChat,
        handleDeleteSession,
        refreshList
    };
};
