import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AnswerSections, queryWithMultiModal, generateMapName, AnswerSection } from "@/lib/gemini";
import {
    getCachedAnswerSections,
    cacheAnswerSections,
    captureWord,
    uncaptureWord,
    getCapturedWords,
    loadGraphData,
    getSavedMap,
    getSavedMaps,
    saveMapSession,
} from "@/lib/cache";
import { SavedMap, GraphData, Chat, Message } from "@/types/graph";
import { NeuronMapRef } from "@/components/neuron-map/NeuronMapContainer";
import { useAuth } from "@/components/AuthContext";
import {
    createChat,
    getChats,
    getChat,
    saveMessage,
    deleteChat,
    updateChatTitle
} from "@/lib/chat-service";

export function useHomeLogic() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth();
    const [currentWord, setCurrentWord] = useState<string>("");
    const [answerSections, setAnswerSections] = useState<AnswerSections | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [lastFailedWord, setLastFailedWord] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState<number>(0);
    const [capturedWords, setCapturedWords] = useState<Set<string>>(new Set());
    const [showSparkle, setShowSparkle] = useState<boolean>(false);
    const [sparklePosition, setSparklePosition] = useState<{ x: number; y: number } | null>(null);
    const [searchBarVisible, setSearchBarVisible] = useState<boolean>(true);
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
    const [isSavingMap, setIsSavingMap] = useState<boolean>(false);
    const [savedMaps, setSavedMaps] = useState<SavedMap[]>([]);
    const [savedGraphData, setSavedGraphData] = useState<GraphData | null>(null);
    const [chats, setChats] = useState<Chat[]>([]);
    const [currentChatId, setCurrentChatId] = useState<string | null>(null);

    const neuronMapRef = useRef<NeuronMapRef>(null);
    const MAX_RETRY_COUNT = 3;
    const hasLoadedSavedData = useRef<boolean>(false);
    const hasLoadedFromUrl = useRef<boolean>(false);

    // テーマ初期化
    useEffect(() => {
        const savedTheme = localStorage.getItem("theme");
        const shouldBeDark = savedTheme !== "light";
        setIsDarkMode(shouldBeDark);

        // 初期化時にbodyクラスを設定
        if (shouldBeDark) {
            document.body.classList.remove("light-mode");
            document.body.classList.add("dark-mode");
        } else {
            document.body.classList.remove("dark-mode");
            document.body.classList.add("light-mode");
        }
    }, []);

    // テーマ切り替え
    const toggleTheme = useCallback(() => {
        const newTheme = !isDarkMode;
        setIsDarkMode(newTheme);
        localStorage.setItem("theme", newTheme ? "dark" : "light");
    }, [isDarkMode]);

    // テーマ反映
    useEffect(() => {
        if (isDarkMode) {
            document.body.classList.remove("light-mode");
            document.body.classList.add("dark-mode");
        } else {
            document.body.classList.remove("dark-mode");
            document.body.classList.add("light-mode");
        }
    }, [isDarkMode]);

    // データ読み込み関連
    const loadCapturedWords = useCallback(async () => {
        if (!user) return;
        const words = await getCapturedWords(user.uid);
        setCapturedWords(new Set(words.map((w) => w.word)));
    }, [user]);

    const loadSavedMapsForHome = useCallback(async () => {
        if (!user) return;
        try {
            const maps = await getSavedMaps(user.uid);
            setSavedMaps(maps.slice(0, 5));
        } catch (error) {
            console.error("Error loading saved maps for home:", error);
        }
    }, [user]);

    const loadSavedMap = useCallback(async (mapId: string) => {
        if (!user) return;
        try {
            const savedMap = await getSavedMap(mapId, user.uid);
            if (savedMap && savedMap.nodes.length > 0) {
                const graphData: GraphData = {
                    nodes: savedMap.nodes,
                    edges: savedMap.edges,
                    centerWord: savedMap.centerWord,
                    updatedAt: savedMap.updatedAt,
                };
                setSavedGraphData(graphData);
                if (savedMap.centerWord) {
                    setCurrentWord(savedMap.centerWord);
                }
            } else {
                alert("マップが見つかりませんでした");
            }
        } catch (error) {
            console.error("Error loading saved map:", error);
            alert("マップの読み込みに失敗しました");
        }
    }, []);

    // Chat Management
    const loadChats = useCallback(async () => {
        if (!user) return;
        try {
            const userChats = await getChats(user.uid);
            setChats(userChats);
        } catch (error) {
            console.error("Error loading chats:", error);
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            loadChats();
        } else {
            setChats([]);
            setCurrentChatId(null);
        }
    }, [user, loadChats]);

    // URLパラメータ処理
    useEffect(() => {
        const loadSavedData = async () => {
            if (hasLoadedSavedData.current) return;
            hasLoadedSavedData.current = true;

            const wordParam = searchParams?.get("word");
            const mapIdParam = searchParams?.get("mapId");
            const chatIdParam = searchParams?.get("chatId");

            if (!wordParam && !mapIdParam && !chatIdParam) {
                loadCapturedWords();
                loadSavedMapsForHome();
                return;
            }

            if (!mapIdParam && wordParam) {
                const saved = await loadGraphData();
                if (saved && saved.nodes.length > 0 && saved.centerWord === wordParam) {
                    setSavedGraphData(saved);
                }
            }
        };

        loadSavedData();
        loadCapturedWords();
    }, [searchParams, loadCapturedWords, loadSavedMapsForHome, user]);

    // Restore state from URL


    // 単語関連データの読み込み（回答セクションの読み込み）
    const loadAnswerSections = useCallback(async (question: string, retryAttempt: number = 0): Promise<AnswerSections | null> => {
        if (retryAttempt >= MAX_RETRY_COUNT) {
            setError("リトライ回数の上限に達しました。しばらく待ってから再度お試しください。");
            setLoading(false);
            setLastFailedWord(question);
            setRetryCount(0);
            return null;
        }

        setLoading(true);
        if (retryAttempt === 0) {
            setError(null);
            setRetryCount(0);
        } else {
            setRetryCount(retryAttempt);
        }

        try {
            let cached = await getCachedAnswerSections(question);

            if (cached) {
                setAnswerSections(cached);
                setLastFailedWord(null);
                setRetryCount(0);
                setLoading(false);
                return cached;
            }

            // API呼び出し
            const response = await queryWithMultiModal({ text: question });

            // AnswerSections形式に変換
            const newAnswerSections: AnswerSections = {
                question: question,
                answer: response.answer,
                sections: response.sections || [], // フォールバック
                summary: response.questionSummary || question,
            };

            // セクションがない場合のフォールバック（AIがセクションを返さなかった場合）
            if (newAnswerSections.sections.length === 0) {
                newAnswerSections.sections = [
                    {
                        id: "default",
                        title: "回答",
                        content: response.answer.substring(0, 300) + (response.answer.length > 300 ? "..." : ""),
                        order: 1,
                    }
                ];
            }

            setAnswerSections(newAnswerSections);
            setLastFailedWord(null);
            setRetryCount(0);

            await cacheAnswerSections(question, newAnswerSections);
            setLoading(false);
            return newAnswerSections;
        } catch (error: any) {
            console.error("Error loading answer sections:", error);
            const errorMessage = error?.message || "回答の取得に失敗しました";

            const isRetryableError =
                errorMessage.includes("503") ||
                errorMessage.includes("overloaded") ||
                errorMessage.includes("try again later") ||
                errorMessage.includes("rate limit");

            if (isRetryableError && retryAttempt < MAX_RETRY_COUNT) {
                const delay = Math.pow(2, retryAttempt) * 1000;
                setError(`${errorMessage} (${retryAttempt + 1}/${MAX_RETRY_COUNT}回目の試行。${delay / 1000}秒後に再試行します...)`);

                await new Promise(resolve => setTimeout(resolve, delay));
                return loadAnswerSections(question, retryAttempt + 1);
            } else {
                setError(errorMessage);
                setLastFailedWord(question);
                setRetryCount(0);
                setAnswerSections(null);
                setLoading(false);
                return null;
            }
        }
    }, []);

    // Restore state from URL
    useEffect(() => {
        if (!hasLoadedFromUrl.current) {
            const wordParam = searchParams?.get("word");
            const mapIdParam = searchParams?.get("mapId");
            const chatIdParam = searchParams?.get("chatId");

            if (chatIdParam) {
                setCurrentChatId(chatIdParam);
                const restoreChat = async () => {
                    try {
                        const chat = await getChat(chatIdParam);
                        if (chat && chat.messages.length > 0) {
                            // Restore last state
                            const lastMessage = chat.messages[chat.messages.length - 1];
                            const contentToLoad = lastMessage.role === "user"
                                ? lastMessage.content
                                : [...chat.messages].reverse().find(m => m.role === "user")?.content;

                            if (contentToLoad) {
                                setCurrentWord(contentToLoad);
                                loadAnswerSections(contentToLoad);
                                setSearchBarVisible(false);
                            }
                        }
                    } catch (e) {
                        console.error("Failed to restore chat", e);
                    }
                };
                restoreChat();
                hasLoadedFromUrl.current = true;
            } else if (mapIdParam) {
                loadSavedMap(mapIdParam);
                hasLoadedFromUrl.current = true;
            } else if (wordParam) {
                setCurrentWord(wordParam);
                hasLoadedFromUrl.current = true;
            }
        }
    }, [searchParams, loadSavedMap, loadAnswerSections]);

    useEffect(() => {
        if (!currentWord) {
            setAnswerSections(null);
            return;
        }
        setError(null);
        loadAnswerSections(currentWord);
    }, [currentWord, loadAnswerSections]);

    const handleCreateChat = useCallback(async () => {
        if (!user) {
            alert("チャットを作成するにはログインが必要です");
            return;
        }
        try {
            const newChatId = await createChat(user.uid);
            setCurrentChatId(newChatId);

            // Update URL
            const url = new URL(window.location.href);
            url.searchParams.set("chatId", newChatId);
            url.searchParams.delete("word");
            url.searchParams.delete("mapId");
            window.history.pushState({}, "", url.toString());

            await loadChats();
            // Reset current view
            setCurrentWord("");
            setAnswerSections(null);
            setSearchBarVisible(true);
        } catch (error) {
            console.error("Error creating chat:", error);
            alert("チャットの作成に失敗しました");
        }
    }, [user, loadChats]);

    const handleSelectChat = useCallback(async (chatId: string) => {
        setCurrentChatId(chatId);

        // Update URL
        const url = new URL(window.location.href);
        url.searchParams.set("chatId", chatId);
        url.searchParams.delete("word");
        url.searchParams.delete("mapId");
        window.history.pushState({}, "", url.toString());

        const chat = chats.find(c => c.id === chatId);
        if (chat && chat.messages.length > 0) {
            // Restore the last message context
            const lastMessage = chat.messages[chat.messages.length - 1];
            if (lastMessage.role === "user") {
                setCurrentWord(lastMessage.content);
                // loadAnswerSections will be triggered by useEffect [currentWord]
            } else {
                // If last message was model, try to find the previous user message
                const lastUserMessage = [...chat.messages].reverse().find(m => m.role === "user");
                if (lastUserMessage) {
                    setCurrentWord(lastUserMessage.content);
                    // loadAnswerSections will be triggered by useEffect [currentWord]
                }
            }
            setSearchBarVisible(false);
        } else {
            // Empty chat
            setCurrentWord("");
            setAnswerSections(null);
            setSearchBarVisible(true);
        }
    }, [chats]);

    const handleDeleteChat = useCallback(async (chatId: string) => {
        if (!confirm("このチャットを削除してもよろしいですか？")) return;
        try {
            await deleteChat(chatId);
            if (currentChatId === chatId) {
                setCurrentChatId(null);
                setCurrentWord("");
                setAnswerSections(null);
                setSearchBarVisible(true);

                // Update URL
                const url = new URL(window.location.href);
                url.searchParams.delete("chatId");
                url.searchParams.delete("word");
                window.history.pushState({}, "", url.toString());
            }
            await loadChats();
        } catch (error) {
            console.error("Error deleting chat:", error);
            alert("チャットの削除に失敗しました");
        }
    }, [currentChatId, loadChats]);

    // アクションハンドラー
    const handleSearch = useCallback((e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            const word = searchQuery.trim();
            setSearchQuery("");
            const url = new URL(window.location.href);
            url.searchParams.set("word", word);
            url.searchParams.delete("mapId");
            url.searchParams.delete("chatId");
            window.history.pushState({}, "", url.toString());
            setCurrentWord(word);
            setCurrentChatId(null);
        }
    }, [searchQuery]);

    const handleLoadMap = useCallback((map: SavedMap) => {
        if (map.centerWord) {
            const url = new URL(window.location.href);
            url.searchParams.set("word", map.centerWord);
            url.searchParams.set("mapId", map.id);
            url.searchParams.delete("chatId");
            window.history.pushState({}, "", url.toString());
            loadSavedMap(map.id);
            setCurrentChatId(null);
        } else {
            alert("このマップには中心単語が設定されていません");
        }
    }, [loadSavedMap]);

    const expandFromSection = useCallback(async (question: string): Promise<AnswerSections | null> => {
        try {
            // 質問がある場合はキャッシュを使わずにAPIを呼び出す（文脈依存のため）
            // ただし、同じ質問に対するキャッシュがあればそれを使うべきか？
            // ガイドでは「セクションからの拡張」なので、新しい質問として扱う

            // API呼び出し
            const response = await queryWithMultiModal({ text: question });

            const newAnswerSections: AnswerSections = {
                question: question,
                answer: response.answer,
                sections: response.sections || [],
                summary: response.questionSummary || question,
            };

            if (newAnswerSections.sections.length === 0) {
                newAnswerSections.sections = [
                    {
                        id: "default",
                        title: "回答",
                        content: response.answer.substring(0, 300) + (response.answer.length > 300 ? "..." : ""),
                        order: 1,
                    }
                ];
            }

            // キャッシュに保存
            await cacheAnswerSections(question, newAnswerSections);

            return newAnswerSections;
        } catch (error: any) {
            console.error("Error expanding from section:", error);
            return null;
        }
    }, []);

    const handleSaveMap = useCallback(async (silent: boolean = false) => {
        if (!neuronMapRef.current) {
            if (!silent) alert("マップが読み込まれていません");
            return;
        }

        const currentGraphData = neuronMapRef.current.getCurrentGraphData();
        if (!currentGraphData || currentGraphData.nodes.length === 0) {
            if (!silent) alert("保存するマップがありません");
            return;
        }

        setIsSavingMap(true);
        try {
            if (!user) {
                if (!silent) alert("保存するにはログインが必要です");
                setIsSavingMap(false);
                return;
            }
            const existingMaps = await getSavedMaps(user.uid);
            const existingMap = currentGraphData.centerWord
                ? existingMaps.find(map => map.centerWord === currentGraphData.centerWord)
                : null;

            if (existingMap) {
                await saveMapSession(currentGraphData, existingMap.name, user.uid);
                if (!silent) alert("マップを更新しました！");
            } else {
                let mapName: string;
                try {
                    mapName = await generateMapName(
                        currentGraphData.centerWord || "",
                        currentGraphData.nodes.map(n => ({ word: n.title, meaning: n.content })),
                        currentGraphData.edges
                    );
                } catch (error) {
                    console.error("Error generating map name:", error);
                    mapName = `マップ ${new Date().toLocaleString("ja-JP")}`;
                }

                await saveMapSession(currentGraphData, mapName, user.uid);
                if (!silent) alert(`マップを保存しました！\n名前: ${mapName}`);
                await loadSavedMapsForHome();
            }
        } catch (error) {
            console.error("Error saving map:", error);
            if (!silent) alert("マップの保存に失敗しました");
        } finally {
            setIsSavingMap(false);
        }
    }, [loadSavedMapsForHome, user]);

    const handleCapture = useCallback(async (word: string) => {
        if (!user) {
            alert("キャプチャするにはログインが必要です");
            return;
        }
        try {
            // セクションIDからコンテンツを取得する必要があるが、ここでは簡易的にwordをそのまま使う
            // または、answerSectionsから検索する
            // const section = answerSections?.sections.find(s => s.title === word);

            await captureWord(word);
            setCapturedWords((prev) => new Set([...prev, word]));
            setSparklePosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
            setShowSparkle(true);
            // Auto-save
            setTimeout(() => handleSaveMap(true), 500);
        } catch (error) {
            console.error("Error capturing word:", error);
            alert("キャプチャに失敗しました");
        }
    }, [handleSaveMap, user]);

    const handleUncapture = useCallback(async (word: string) => {
        if (!user) return;
        try {
            await uncaptureWord(word, user.uid);
            setCapturedWords((prev) => {
                const newSet = new Set(prev);
                newSet.delete(word);
                return newSet;
            });
            // Auto-save
            setTimeout(() => handleSaveMap(true), 500);
        } catch (error) {
            console.error("Error uncapturing word:", error);
            alert("キャプチャ解除に失敗しました");
        }
    }, [handleSaveMap, user]);

    const handleRetry = useCallback(() => {
        setError(null);
        setLastFailedWord(null);
        setRetryCount(0);
        loadAnswerSections(currentWord, 0);
    }, [currentWord, loadAnswerSections]);

    // メモノード作成機能
    const handleCreateMemo = useCallback((title: string, content: string = "") => {
        if (!neuronMapRef.current) {
            alert("マップが読み込まれていません");
            return;
        }

        // 新しいメモノードをグラフに追加
        const newNode = {
            title,
            content,
            type: "memo" as const,
        };

        neuronMapRef.current.addNode(newNode);
        alert(`メモ「${title}」を作成しました！`);
        // Auto-save
        setTimeout(() => handleSaveMap(true), 500);
    }, [handleSaveMap]);

    // ノード更新機能
    const handleUpdateNode = useCallback(async (nodeId: string, updates: any) => {
        if (!neuronMapRef.current) {
            throw new Error("マップが読み込まれていません");
        }

        neuronMapRef.current.updateNode(nodeId, updates);
        // Auto-save
        setTimeout(() => handleSaveMap(true), 500);
    }, [handleSaveMap]);

    // 画像を含む質問処理
    const handleQueryWithImages = useCallback(async (text: string, images: File[], model?: "gemini-2.5-flash" | "gemini-2.0-flash-exp") => {
        setLoading(true);
        setError(null);

        try {
            // 画像をBase64に変換
            const { processImage } = await import("@/lib/image-utils");
            const { queryWithMultiModal } = await import("@/lib/gemini");
            const { getMimeType } = await import("@/lib/image-utils");

            const imageData: Array<{ base64: string; mimeType: string }> = [];

            for (const image of images) {
                const result = await processImage(image);
                if (result.success && result.data) {
                    imageData.push({
                        base64: result.data,
                        mimeType: getMimeType(image),
                    });
                } else {
                    throw new Error(result.error || "画像の処理に失敗しました");
                }
            }

            // マルチモーダル質問をGemini APIに送信
            const response = await queryWithMultiModal({
                text,
                images: imageData.length > 0 ? imageData : undefined,
                model,
            });

            // AnswerSections形式に変換
            const newAnswerSections: AnswerSections = {
                question: text,
                answer: response.answer,
                sections: response.sections || [],
                summary: response.questionSummary || text,
                images: imageData.length > 0 ? imageData : undefined,
            };

            if (newAnswerSections.sections.length === 0) {
                newAnswerSections.sections = [
                    {
                        id: "default",
                        title: "回答",
                        content: response.answer.substring(0, 300) + (response.answer.length > 300 ? "..." : ""),
                        order: 1,
                    }
                ];
            }

            // UIを更新
            setCurrentWord(text);
            setAnswerSections(newAnswerSections);
            setSearchBarVisible(false);

            // キャッシュに保存
            cacheAnswerSections(text, newAnswerSections);

            // Save to Chat History
            if (user) {
                let chatId = currentChatId;
                if (!chatId) {
                    // Create new chat if none exists
                    const userMessage: Message = {
                        id: crypto.randomUUID(),
                        role: "user",
                        content: text,
                        timestamp: Date.now(),
                        images: imageData,
                    };
                    chatId = await createChat(user.uid, userMessage);
                    setCurrentChatId(chatId);

                    // Update URL
                    const url = new URL(window.location.href);
                    url.searchParams.set("chatId", chatId);
                    window.history.pushState({}, "", url.toString());

                    await loadChats(); // Refresh list to show title
                } else {
                    // Append to existing chat
                    const userMessage: Message = {
                        id: crypto.randomUUID(),
                        role: "user",
                        content: text,
                        timestamp: Date.now(),
                        images: imageData,
                    };
                    await saveMessage(chatId, userMessage);
                }

                if (chatId) {
                    const modelMessage: Message = {
                        id: crypto.randomUUID(),
                        role: "model",
                        content: response.answer,
                        timestamp: Date.now(),
                    };
                    await saveMessage(chatId, modelMessage);
                }
            }
        } catch (error) {
            console.error("Error in handleQueryWithImages:", error);
            setError(error instanceof Error ? error.message : "質問の処理中にエラーが発生しました");
        } finally {
            setLoading(false);
        }
    }, [currentChatId, user, loadChats]); // Added dependencies

    return {
        user,
        signInWithGoogle,
        signOut,
        currentWord,
        setCurrentWord,
        answerSections,
        setAnswerSections,
        searchQuery,
        setSearchQuery,
        loading,
        error,
        setError,
        setLastFailedWord,
        setRetryCount,
        showSparkle,
        setShowSparkle,
        sparklePosition,
        setSparklePosition,
        searchBarVisible,
        setSearchBarVisible,
        menuOpen,
        setMenuOpen,
        isDarkMode,
        isSavingMap,
        savedMaps,
        savedGraphData,
        neuronMapRef,
        toggleTheme,
        handleSearch,
        handleLoadMap,
        expandFromSection,
        handleSaveMap,
        handleRetry,
        handleCreateMemo,
        handleUpdateNode,
        handleQueryWithImages,
        authLoading,
        lastFailedWord,
        chats,
        currentChatId,
        handleCreateChat,
        handleSelectChat,
        handleDeleteChat,
    };
}
