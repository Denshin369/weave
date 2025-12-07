import { useState, useEffect, useRef, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { toast } from 'sonner';
import { Message } from '@/components/structured-chat/MessageStream';
import { loadSessionData, saveSessionData, updateSessionTitle } from '@/utils/sessionManager';
import { checkUsageLimit, incrementUsageCount } from '@/utils/limitChecker';
import { SYSTEM_PROMPT, THREAD_PROMPT_SUFFIX } from '@/utils/prompts';
import { getStorageKey, getModelKey } from '@/src/utils/storage';

export const useChatRoom = (sessionId: string | null, user: User | null, refreshList: () => void) => {
    // --- State ---
    const [messages, setMessages] = useState<Message[]>([]);
    const [threads, setThreads] = useState<Record<string, any[]>>({});
    const [activeThread, setActiveThread] = useState<{ blockId: string, content: string } | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const lastSavedTime = useRef<number>(0);
    const messagesRef = useRef(messages);
    const threadsRef = useRef(threads);

    useEffect(() => {
        messagesRef.current = messages;
        threadsRef.current = threads;
    }, [messages, threads]);

    // --- Helpers ---
    const getModel = () => {
        if (!user) throw new Error("User not found");

        const userKey = localStorage.getItem(getStorageKey(user.id));
        const apiKey = userKey || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

        if (!apiKey) throw new Error("API Key not found");

        // ★修正: ユーザーキーがある時だけ、保存されたモデルを使う
        // キーがない（デフォルト）なら、強制的に 'gemini-1.5-flash' にする
        let modelName = 'gemini-2.5-flash';

        if (userKey) {
            // 自分のキーがある人だけ、好きなモデルを選べる
            modelName = localStorage.getItem(getModelKey(user.id)) || 'gemini-2.5-flash';
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        return genAI.getGenerativeModel({ model: modelName });
    };

    // --- Session Loading ---
    useEffect(() => {
        if (!sessionId) {
            setMessages([]);
            setThreads({});
            setActiveThread(null);
            return;
        }

        const load = async () => {
            const data = await loadSessionData(sessionId);
            if (data) {
                try {
                    const parsed = JSON.parse(data.main_text);
                    setMessages(Array.isArray(parsed) ? parsed : []);
                } catch {
                    setMessages(data.main_text ? [{ role: 'model', content: data.main_text }] : []);
                }
                setThreads(data.threads || {});
            } else {
                setMessages([]);
                setThreads({});
            }
            setActiveThread(null);
        };
        load();
    }, [sessionId]);

    // --- Auto Save ---
    useEffect(() => {
        if (!sessionId || !user) return;

        // データが空なら保存しない（ロード直後の上書き防止）
        if (messages.length === 0 && Object.keys(threads).length === 0) return;

        const save = async () => {
            setIsSaving(true);
            await saveSessionData(sessionId, {
                main_text: JSON.stringify(messages),
                threads
            });
            lastSavedTime.current = Date.now(); // 追加: 保存時間を更新
            setIsSaving(false);
        };

        const timer = setTimeout(save, 1000); // Debounce
        return () => clearTimeout(timer);
    }, [messages, threads, sessionId, user]);


    // --- Actions: Main Chat ---
    const sendMessage = async (prompt: string, imageBase64?: string | null, pdfContent?: string | null) => {
        if (!sessionId || !user) return;
        if (!checkUsageLimit(user.id)) {
            toast.error("利用制限に達しました", { description: "設定からAPIキーを登録してください。" });
            return;
        }

        // ユーザーメッセージ追加
        let displayContent = prompt;
        if (imageBase64) displayContent += "\n[画像添付]";
        if (pdfContent) displayContent += "\n[PDF添付]";

        const newUserMsg: Message = {
            role: 'user',
            content: displayContent
        };
        const newHistory = [...messages, newUserMsg];
        setMessages(newHistory);

        // AIプレースホルダー追加
        setMessages(prev => [...prev, { role: 'model', content: '' }]);
        const aiIndex = newHistory.length;

        try {
            const model = getModel();
            const chat = model.startChat({
                history: [
                    { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
                    { role: 'model', parts: [{ text: 'OK' }] },
                    ...messages.map(m => ({ role: m.role, parts: [{ text: m.content }] }))
                ]
            });

            let finalPrompt = prompt;
            if (pdfContent) {
                finalPrompt = `
以下の資料（PDF）の内容を踏まえて回答してください。

--- 資料開始 ---
${pdfContent}
--- 資料終了 ---

ユーザーの質問: ${prompt}
`;
            }

            let result;
            if (imageBase64) {
                const data = imageBase64.split(',')[1];
                result = await chat.sendMessageStream([finalPrompt, { inlineData: { data, mimeType: "image/jpeg" } }]);
            } else {
                result = await chat.sendMessageStream(finalPrompt);
            }

            let fullResponse = "";
            let chunkCount = 0;
            for await (const chunk of result.stream) {
                fullResponse += chunk.text();
                setMessages(prev => {
                    const updated = [...prev];
                    updated[aiIndex] = { role: 'model', content: fullResponse };
                    return updated;
                });

                // ★追加: 2秒ごとに保存
                chunkCount++;
                const now = Date.now();
                if (now - lastSavedTime.current > 2000) {
                    // 現在の threads はクロージャ外の最新 state ではない可能性があるが、
                    // メインチャット生成中にスレッド操作は稀なので、とりあえず今の threads ref があれば理想だが
                    // ここでは簡易的に直前の threads を使う (あるいは一旦無視して main_text だけ保存したいが、上書きが怖い)
                    // -> 上書き防止のため、実は useEffect の save を呼ぶのが一番安全だが、
                    //    useEffect は debounce されているので、ここで直接 saveSessionData を呼ぶ。
                    //    threads は state から参照するが、非同期ループ内だと stale になるリスクがある。
                    //    しかし、setState(prev => ...) パターンではないので、
                    //    useRef で threads を追跡するのがベスト。

                    // 今回は簡易的に、ここでの保存は main_text のみ更新し、threads は fetch しないと壊れる可能性があるため
                    // saveSessionData を呼ぶ。
                    // リスク回避のため、threadsRef を用意する。
                    await saveSessionData(sessionId, {
                        main_text: JSON.stringify([...newHistory, { role: 'model', content: fullResponse }]),
                        threads: threadsRef.current // Use ref for latest threads
                    });
                    lastSavedTime.current = now;
                }
            }

            incrementUsageCount();

            // 初回ならタイトル更新
            if (messages.length === 0) {
                const newTitle = prompt.slice(0, 20) + "...";
                await updateSessionTitle(sessionId, newTitle);
                refreshList(); // リスト更新
            }
            return fullResponse;

        } catch (error: any) {
            toast.error("エラーが発生しました", { description: error.message });
            // エラー時はAIメッセージを削除するなどしても良い
            return "";
        }
    };

    // --- Actions: Thread Chat ---
    const sendThreadMessage = async (query: string, context: string, imageBase64?: string | null) => {
        if (!activeThread || !user) return "";
        const blockId = activeThread.blockId;

        if (!checkUsageLimit(user.id)) {
            toast.error("利用制限に達しました");
            return "";
        }

        // ユーザー & AIプレースホルダー追加
        const userMsg: Message = { role: 'user', content: query + (imageBase64 ? " [画像]" : "") };
        const aiMsg: Message = { role: 'model', content: '' };

        setThreads(prev => ({
            ...prev,
            [blockId]: [...(prev[blockId] || []), userMsg, aiMsg]
        }));

        try {
            const model = getModel();
            const prompt = `${SYSTEM_PROMPT}\n${THREAD_PROMPT_SUFFIX}\n---引用---\n${context}\n--------\n質問: ${query}`;

            let result;
            if (imageBase64) {
                const data = imageBase64.split(',')[1];
                result = await model.generateContentStream([prompt, { inlineData: { data, mimeType: "image/jpeg" } }]);
            } else {
                result = await model.generateContentStream(prompt);
            }

            let fullResponse = "";
            for await (const chunk of result.stream) {
                fullResponse += chunk.text();
                setThreads(prev => {
                    const list = [...(prev[blockId] || [])];
                    list[list.length - 1] = { role: 'model', content: fullResponse };

                    const newThreads = { ...prev, [blockId]: list };

                    // ★追加: 2秒ごとに保存
                    const now = Date.now();
                    if (now - lastSavedTime.current > 2000 && sessionId) {
                        saveSessionData(sessionId, {
                            main_text: JSON.stringify(messagesRef.current), // Use ref for latest messages
                            threads: newThreads
                        });
                        lastSavedTime.current = now;
                    }

                    return newThreads;
                });
            }
            incrementUsageCount();
            return fullResponse;

        } catch (error: any) {
            toast.error("スレッドエラー", { description: error.message });
            return "";
        }
    };

    const deleteThread = async (blockId: string) => {
        setThreads(prev => {
            const newThreads = { ...prev };
            delete newThreads[blockId];
            return newThreads;
        });

        if (activeThread?.blockId === blockId) {
            setActiveThread(null);
        }
    };

    return {
        messages,
        setMessages,
        threads,
        setThreads,
        activeThread,
        setActiveThread,
        isSaving,
        sendMessage,
        sendThreadMessage,
        deleteThread
    };
};

