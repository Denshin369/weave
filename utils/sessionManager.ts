import { createClient } from '@/utils/supabase/client';

// 型定義
export interface ChatSession {
    id: string;
    title: string;
    last_modified: string; // DBからは文字列(ISO)で返ってきます
}

export interface SessionData {
    main_text: string;
    threads: Record<string, any[]>;
}

const supabase = createClient();

// --- セッション一覧の取得 ---
export const getSessionList = async (): Promise<ChatSession[]> => {
    const { data, error } = await supabase
        .from('sessions')
        .select('id, title, last_modified')
        .order('last_modified', { ascending: false });

    if (error) {
        console.error('Error fetching sessions:', error);
        return [];
    }
    return data || [];
};

// --- 新規セッション作成 ---
export const createNewSession = async (): Promise<ChatSession | null> => {
    // 1. ユーザーID取得
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // 2. sessionsテーブルに作成
    const { data: sessionData, error: sessionError } = await supabase
        .from('sessions')
        .insert({
            user_id: user.id,
            title: "New Chat",
        })
        .select() // 作成したデータを返す
        .single();

    if (sessionError || !sessionData) {
        console.error('Error creating session:', sessionError);
        return null;
    }

    // 3. session_dataテーブルに空データを作成
    const { error: dataError } = await supabase
        .from('session_data')
        .insert({
            session_id: sessionData.id,
            main_text: "",
            threads: {} // 空のJSON
        });

    if (dataError) {
        console.error('Error creating session data:', dataError);
    }

    return sessionData;
};

// --- データの保存 (Auto Save用) ---
// DB負荷を減らすため、呼び出し側でDebounce（間引き）することを推奨しますが、まずは直書きします
export const saveSessionData = async (
    sessionId: string,
    data: SessionData,
    title?: string // タイトル更新がある場合
): Promise<string | null> => {
    // 1. 中身の更新
    const { error: dataError } = await supabase
        .from('session_data')
        .upsert({
            session_id: sessionId,
            main_text: data.main_text,
            threads: data.threads
        });

    if (dataError) console.error('Error saving data:', dataError);

    // 2. 更新日時（とタイトル）の更新
    const now = new Date().toISOString();
    const updatePayload: any = { last_modified: now };
    if (title) updatePayload.title = title;

    const { error: sessionError } = await supabase
        .from('sessions')
        .update(updatePayload)
        .eq('id', sessionId);

    if (sessionError) {
        console.error('Error updating session meta:', sessionError);
        return null;
    }

    return now;
};

// --- データの読み込み ---
export const loadSessionData = async (sessionId: string): Promise<SessionData | null> => {
    const { data, error } = await supabase
        .from('session_data')
        .select('main_text, threads')
        .eq('session_id', sessionId)
        .single();

    if (error) {
        console.error('Error loading data:', error);
        return null;
    }

    return {
        main_text: data.main_text || "",
        threads: data.threads || {} // JSONBはオブジェクトとして返ってくる
    };
};

// --- 削除 ---
export const deleteSession = async (sessionId: string) => {
    // 1. まず関連データを削除 (Cascadeがない場合の保険)
    const { error: dataError } = await supabase
        .from('session_data')
        .delete()
        .eq('session_id', sessionId);

    if (dataError) {
        console.error('Error deleting session data:', dataError);
        throw new Error(`Failed to delete session data: ${dataError.message}`);
    }

    // 2. セッション本体を削除
    const { error: sessionError } = await supabase
        .from('sessions')
        .delete()
        .eq('id', sessionId);

    if (sessionError) {
        console.error('Error deleting session:', sessionError);
        throw new Error(`Failed to delete session: ${sessionError.message}`);
    }
};

// --- タイトル更新用ユーティリティ ---
export const updateSessionTitle = async (sessionId: string, newTitle: string) => {
    await supabase
        .from('sessions')
        .update({ title: newTitle })
        .eq('id', sessionId);
};
