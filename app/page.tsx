"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import NeuronMap, { NeuronMapRef } from "@/components/NeuronMap";
import SparkleEffect from "@/components/SparkleEffect";
import { getRelatedWords, WordRelations, generateMapName } from "@/lib/gemini";
import { getCachedWordRelations, cacheWordRelations, captureWord, uncaptureWord, getCapturedWords, loadGraphData, GraphData, saveMapSession, GraphNode, GraphLink, getSavedMap, getSavedMaps, SavedMap } from "@/lib/cache";

function HomeContent() {
  const searchParams = useSearchParams();
  const [currentWord, setCurrentWord] = useState<string>("");
  const [relations, setRelations] = useState<WordRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedWord, setLastFailedWord] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [capturedWords, setCapturedWords] = useState<Set<string>>(new Set());
  const MAX_RETRY_COUNT = 3; // 最大リトライ回数
  const [showSparkle, setShowSparkle] = useState<boolean>(false);
  const [sparklePosition, setSparklePosition] = useState<{ x: number; y: number } | null>(null);
  const [searchBarVisible, setSearchBarVisible] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isSavingMap, setIsSavingMap] = useState<boolean>(false);
  const neuronMapRef = useRef<NeuronMapRef>(null);
  const [savedMaps, setSavedMaps] = useState<SavedMap[]>([]);

  // テーマをローカルストレージから読み込む
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light") {
      setIsDarkMode(false);
    } else {
      setIsDarkMode(true);
    }
  }, []);

  // テーマ切り替え
  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    localStorage.setItem("theme", newTheme ? "dark" : "light");
  };

  // 保存されたグラフデータを読み込む（初回のみ）
  const [savedGraphData, setSavedGraphData] = useState<GraphData | null>(null);
  const hasLoadedSavedData = useRef<boolean>(false);
  
  const loadSavedMap = async (mapId: string) => {
    try {
      const savedMap = await getSavedMap(mapId);
      if (savedMap && savedMap.nodes.length > 0) {
        // 保存されたマップのデータをGraphData形式に変換
        const graphData: GraphData = {
          nodes: savedMap.nodes,
          edges: savedMap.edges,
          centerWord: savedMap.centerWord,
          updatedAt: savedMap.updatedAt,
        };
        setSavedGraphData(graphData);
        // 保存された中心ノードがあれば、その単語を設定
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
  };

  // URLパラメータから単語またはマップIDを読み込む（初回のみ）
  const hasLoadedFromUrl = useRef<boolean>(false);
  useEffect(() => {
    if (!hasLoadedFromUrl.current) {
      const wordParam = searchParams?.get("word");
      const mapIdParam = searchParams?.get("mapId");
      
      if (mapIdParam) {
        // マップIDが指定されている場合は、保存されたマップを読み込む
        loadSavedMap(mapIdParam);
        hasLoadedFromUrl.current = true;
      } else if (wordParam) {
        setCurrentWord(wordParam);
        hasLoadedFromUrl.current = true;
      }
    }
  }, [searchParams]);
  
  useEffect(() => {
    const loadSavedData = async () => {
      if (hasLoadedSavedData.current) return;
      hasLoadedSavedData.current = true;
      
      // URLパラメータにwordまたはmapIdがある場合のみ、保存データを読み込む
      const wordParam = searchParams?.get("word");
      const mapIdParam = searchParams?.get("mapId");
      
      // URLパラメータがない場合は、保存されたマップの一覧を読み込む
      if (!wordParam && !mapIdParam) {
        loadCapturedWords();
        loadSavedMapsForHome();
        return;
      }
      
      // URLパラメータにmapIdがない場合のみ、通常の保存データを読み込む
      if (!mapIdParam && wordParam) {
        const saved = await loadGraphData();
        if (saved && saved.nodes.length > 0 && saved.centerWord === wordParam) {
          setSavedGraphData(saved);
        }
      }
    };
    
    loadSavedData();
    loadCapturedWords();
  }, [searchParams]);

  useEffect(() => {
    // currentWordが空の場合は何もしない
    if (!currentWord) {
      setRelations(null);
      return;
    }

    // エラー状態をリセット
    setError(null);
    loadWordRelations(currentWord);
  }, [currentWord]);

  const loadCapturedWords = async () => {
    const words = await getCapturedWords();
    setCapturedWords(new Set(words.map((w) => w.word)));
  };

  const loadSavedMapsForHome = async () => {
    try {
      const maps = await getSavedMaps();
      // 最新の5件のみ表示
      setSavedMaps(maps.slice(0, 5));
    } catch (error) {
      console.error("Error loading saved maps for home:", error);
    }
  };

  const handleLoadMap = (map: SavedMap) => {
    // 保存されたマップで探索を再開
    if (map.centerWord) {
      const url = new URL(window.location.href);
      url.searchParams.set("word", map.centerWord);
      url.searchParams.set("mapId", map.id);
      window.history.pushState({}, "", url.toString());
      // マップを読み込む
      loadSavedMap(map.id);
    } else {
      alert("このマップには中心単語が設定されていません");
    }
  };

  const loadWordRelations = async (word: string, retryAttempt: number = 0): Promise<WordRelations | null> => {
    // 最大リトライ回数を超えた場合は再試行しない
    if (retryAttempt >= MAX_RETRY_COUNT) {
      setError("リトライ回数の上限に達しました。しばらく待ってから再度お試しください。");
      setLoading(false);
      setLastFailedWord(word);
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
      // まずキャッシュを確認
      let cached = await getCachedWordRelations(word);
      
      if (cached) {
        setRelations(cached);
        setLastFailedWord(null);
        setRetryCount(0);
        setLoading(false);
        return cached;
      }

      // キャッシュがない場合はGemini APIを呼び出し
      const newRelations = await getRelatedWords(word);
      setRelations(newRelations);
      setLastFailedWord(null);
      setRetryCount(0);
      
      // キャッシュに保存
      await cacheWordRelations(newRelations);
      setLoading(false);
      return newRelations;
    } catch (error: any) {
      console.error("Error loading word relations:", error);
      const errorMessage = error?.message || "関連語の取得に失敗しました";
      
      // 503エラー（過負荷）や一時的なエラーの場合のみリトライ
      const isRetryableError = 
        errorMessage.includes("503") ||
        errorMessage.includes("overloaded") ||
        errorMessage.includes("try again later") ||
        errorMessage.includes("rate limit");
      
      if (isRetryableError && retryAttempt < MAX_RETRY_COUNT) {
        // 指数バックオフでリトライ（1秒、2秒、4秒）
        const delay = Math.pow(2, retryAttempt) * 1000;
        setError(`${errorMessage} (${retryAttempt + 1}/${MAX_RETRY_COUNT}回目の試行。${delay / 1000}秒後に再試行します...)`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        
        // リトライ
        return loadWordRelations(word, retryAttempt + 1);
      } else {
        // リトライ不可能なエラー、または最大リトライ回数に達した場合
        setError(errorMessage);
        setLastFailedWord(word);
        setRetryCount(0);
        setRelations(null);
        setLoading(false);
        return null;
      }
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      const word = searchQuery.trim();
      setSearchQuery("");
      // URLパラメータを更新してページを遷移
      const url = new URL(window.location.href);
      url.searchParams.set("word", word);
      // mapIdパラメータがある場合は削除
      url.searchParams.delete("mapId");
      window.history.pushState({}, "", url.toString());
      // currentWordを設定（これにより検索が開始される）
      setCurrentWord(word);
    }
  };

  const handleNodeClick = (word: string) => {
    // NeuronMapコンポーネント内でノード情報を表示するため、ここでは何もしない
  };

  // マップ拡張専用の関数（ローディング状態を更新せず、relationsも更新しない）
  const loadWordRelationsForExpand = async (word: string): Promise<WordRelations | null> => {
    try {
      // まずキャッシュを確認
      let cached = await getCachedWordRelations(word);
      
      if (cached) {
        return cached;
      }

      // キャッシュがない場合はGemini APIを呼び出し
      const newRelations = await getRelatedWords(word);
      
      // キャッシュに保存
      await cacheWordRelations(newRelations);
      
      return newRelations;
    } catch (error: any) {
      // エラーはログに記録するだけで、UIには表示しない
      console.error("Error loading word relations for expand:", error);
      return null;
    }
  };

  const handleCapture = async (word: string) => {
    try {
      const relatedWord = relations?.relatedWords.find((rw) => rw.word === word);
      await captureWord(word, relatedWord?.meaning);
      setCapturedWords((prev) => new Set([...prev, word]));
      
      // キラキラエフェクトの位置を設定（画面中央に表示）
      setSparklePosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      setShowSparkle(true);
    } catch (error) {
      console.error("Error capturing word:", error);
      alert("キャプチャに失敗しました");
    }
  };

  const handleUncapture = async (word: string) => {
    try {
      await uncaptureWord(word);
      setCapturedWords((prev) => {
        const newSet = new Set(prev);
        newSet.delete(word);
        return newSet;
      });
    } catch (error) {
      console.error("Error uncapturing word:", error);
      alert("キャプチャ解除に失敗しました");
    }
  };

  const handleSaveMap = async () => {
    if (!neuronMapRef.current) {
      alert("マップが読み込まれていません");
      return;
    }

    const currentGraphData = neuronMapRef.current.getCurrentGraphData();
    if (!currentGraphData || currentGraphData.nodes.length === 0) {
      alert("保存するマップがありません");
      return;
    }

    setIsSavingMap(true);
    try {
      // 既存のマップがあるかチェック（同じcenterWordを持つマップ）
      const existingMaps = await getSavedMaps();
      const existingMap = currentGraphData.centerWord 
        ? existingMaps.find(map => map.centerWord === currentGraphData.centerWord)
        : null;
      
      if (existingMap) {
        // 既存のマップがある場合、自動的に上書き（マップ名は既存のものを保持）
        await saveMapSession(currentGraphData, existingMap.name);
        alert("マップを更新しました！");
      } else {
        // 既存のマップがない場合、Gemini APIで自動生成
        let mapName: string;
        try {
          // Gemini APIでマップ名を自動生成
          mapName = await generateMapName(
            currentGraphData.centerWord || "",
            currentGraphData.nodes.map(n => ({ word: n.word, meaning: n.meaning })),
            currentGraphData.edges
          );
        } catch (error) {
          console.error("Error generating map name:", error);
          // エラーが発生した場合は、デフォルトの名前を使用
          mapName = `マップ ${new Date().toLocaleString("ja-JP")}`;
        }
        
        await saveMapSession(currentGraphData, mapName);
        alert(`マップを保存しました！\n名前: ${mapName}`);
        // 保存されたマップの一覧を更新
        await loadSavedMapsForHome();
      }
    } catch (error) {
      console.error("Error saving map:", error);
      alert("マップの保存に失敗しました");
    } finally {
      setIsSavingMap(false);
    }
  };


  // テーマに応じてbodyクラスを更新
  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.remove("light-mode");
    } else {
      document.body.classList.add("light-mode");
    }
  }, [isDarkMode]);

  return (
    <main className={`flex flex-col h-screen w-screen overflow-hidden ${
      isDarkMode 
        ? "bg-gradient-to-br from-[#0a0a0a] via-[#1a0a2e] to-[#16213e]" 
        : "bg-gradient-to-br from-[#f8f9fa] via-[#e9ecef] to-[#dee2e6]"
    }`}>
      {/* ヘッダー */}
      <header className="flex justify-between items-center p-4 glass-effect z-10 border-b border-white/10 dark:border-white/10 border-black/10">
        <button 
          className={`text-2xl hover:opacity-70 transition-opacity p-2 rounded-lg hover:bg-white/10 dark:hover:bg-white/10 hover:bg-black/10 ${
            isDarkMode ? "text-white" : "text-gray-800"
          }`}
          onClick={() => setMenuOpen(true)}
          title="メニュー"
        >
          ☰
        </button>
        <Link 
          href="/"
          className="text-xl font-bold bg-gradient-to-r from-[#ff006e] to-[#8338ec] bg-clip-text text-transparent hover:opacity-80 transition-opacity cursor-pointer"
          onClick={(e) => {
            e.preventDefault();
            // URLパラメータをクリアして初期画面に戻る
            window.history.pushState({}, "", "/");
            setCurrentWord("");
            setRelations(null);
            setSearchQuery("");
          }}
        >
          Word Neuron
        </Link>
        <div className="flex items-center gap-3">
          {/* マップを保存ボタン（マップが表示されている場合のみ） */}
          {relations && currentWord && (
            <button
              onClick={handleSaveMap}
              disabled={isSavingMap}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all shadow-md ${
                isSavingMap
                  ? "bg-gray-500 text-white cursor-not-allowed opacity-60"
                  : isDarkMode
                    ? "bg-gradient-to-r from-[#10b981] to-[#059669] text-white hover:opacity-90 hover:shadow-lg"
                    : "bg-gradient-to-r from-[#10b981] to-[#059669] text-white hover:opacity-90 hover:shadow-lg"
              }`}
              title="現在のマップを保存"
            >
              {isSavingMap ? (
                <>
                  <span className="animate-spin">⏳</span>
                  <span>保存中...</span>
                </>
              ) : (
                <>
                  <span className="text-base">💾</span>
                  <span>保存</span>
                </>
              )}
            </button>
          )}
          {/* トグルスイッチ */}
          <button
            onClick={toggleTheme}
            className={`relative inline-flex items-center h-6 w-11 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              isDarkMode 
                ? "bg-gray-600 focus:ring-gray-500" 
                : "bg-blue-500 focus:ring-blue-400"
            }`}
            title={isDarkMode ? "ライトモードに切り替え" : "ダークモードに切り替え"}
            role="switch"
            aria-checked={!isDarkMode}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                isDarkMode ? "translate-x-1" : "translate-x-6"
              }`}
            />
          </button>
          <Link 
            href="/my-map" 
            className={`text-2xl text-yellow-400 hover:opacity-70 transition-opacity p-2 rounded-lg hover:bg-white/10 dark:hover:bg-white/10 hover:bg-black/10`}
            title="マイ・マップ"
          >
          ☆
        </Link>
        </div>
      </header>

      {/* ハンバーガーメニュー */}
      {menuOpen && (
        <div 
          className={`fixed inset-0 backdrop-blur-sm z-50 ${
            isDarkMode ? "bg-black/60" : "bg-black/40"
          }`}
          onClick={() => setMenuOpen(false)}
        >
          <div 
            className={`fixed left-0 top-0 h-full w-80 shadow-2xl ${
              isDarkMode 
                ? "bg-gray-900 border-r border-gray-700" 
                : "bg-white border-r border-gray-200"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between p-6 border-b ${
              isDarkMode ? "border-gray-700" : "border-gray-200"
            }`}>
              <h2 className={`text-xl font-bold ${
                isDarkMode ? "text-white" : "text-gray-900"
              }`}>メニュー</h2>
              <button
                onClick={() => setMenuOpen(false)}
                className={`text-2xl transition-colors p-2 rounded-lg ${
                  isDarkMode 
                    ? "text-gray-400 hover:text-white hover:bg-gray-800" 
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                }`}
              >
                ×
              </button>
            </div>
            <nav className="p-4">
              <ul className="space-y-3">
                <li>
                  <Link
                    href="/my-map"
                    className={`block px-5 py-4 rounded-xl transition-all font-medium ${
                      isDarkMode
                        ? "text-white bg-gray-800 hover:bg-gray-700 border border-gray-700"
                        : "text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200"
                    }`}
                    onClick={() => setMenuOpen(false)}
                  >
                    マイ・マップ
                  </Link>
                </li>
                <li>
                  <button
                    className={`w-full text-left px-5 py-4 rounded-xl transition-all font-medium ${
                      isDarkMode
                        ? "text-white bg-gray-800 hover:bg-gray-700 border border-gray-700"
                        : "text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200"
                    }`}
                    onClick={() => {
                      alert("この機能は今後実装予定です。");
                      setMenuOpen(false);
                    }}
                  >
                    設定
                  </button>
                </li>
                <li>
                  <button
                    className={`w-full text-left px-5 py-4 rounded-xl transition-all font-medium ${
                      isDarkMode
                        ? "text-white bg-gray-800 hover:bg-gray-700 border border-gray-700"
                        : "text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200"
                    }`}
                    onClick={() => {
                      alert("Word Neuronへようこそ！\n\nこのアプリは単語の関連性を探索し、知識のネットワークを広げるためのツールです。\n\n使い方:\n1. 検索バーで単語を検索\n2. ノードをクリックして詳細を表示\n3. 気に入った単語をキャプチャ\n4. マイ・マップでキャプチャした単語を確認");
                      setMenuOpen(false);
                    }}
                  >
                    ヘルプ
                  </button>
                </li>
                <li className={`border-t pt-4 mt-4 ${
                  isDarkMode ? "border-gray-700" : "border-gray-200"
                }`}>
                  <div className={`px-5 py-3 ${
                    isDarkMode ? "text-gray-400" : "text-gray-600"
                  }`}>
                    <p className={`font-semibold mb-1 ${
                      isDarkMode ? "text-white" : "text-gray-900"
                    }`}>Word Neuron</p>
                    <p className="text-sm">バージョン 1.0.0</p>
                  </div>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="flex-1 relative">
        {loading ? (
          <div className={`absolute inset-0 flex items-center justify-center backdrop-blur-sm z-20 ${
            isDarkMode ? "bg-black/40" : "bg-white/60"
          }`}>
            <div className={`text-center glass-effect rounded-2xl p-8 border ${
              isDarkMode ? "border-white/10" : "border-black/10"
            }`}>
              <div className="animate-spin rounded-full h-12 w-12 border-2 border-t-transparent border-[#ff006e] mx-auto mb-4"></div>
              <p className={isDarkMode ? "text-white" : "text-gray-800"}>関連語を取得中...</p>
            </div>
          </div>
      ) : error && !error.includes("マップ拡張エラー") ? (
        // エラー表示：マップ拡張エラーは表示しない（通常のエラーのみ表示）
        <div className={`absolute inset-0 flex items-center justify-center backdrop-blur-sm z-20 ${
          isDarkMode ? "bg-black/40" : "bg-white/60"
        }`}>
          <div className={`text-center max-w-md mx-4 glass-effect rounded-2xl p-8 border ${
            isDarkMode ? "border-white/10" : "border-black/10"
          }`}>
            <div className="text-red-400 text-4xl mb-4">⚠️</div>
            <h2 className={`text-xl font-bold mb-2 ${
              isDarkMode ? "text-white" : "text-gray-800"
            }`}>エラーが発生しました</h2>
            <p className={`mb-4 ${
              isDarkMode ? "text-white/70" : "text-gray-600"
            }`}>{error}</p>
              <button
                onClick={() => {
                  setError(null);
                  setLastFailedWord(null);
                  setRetryCount(0);
                  loadWordRelations(currentWord, 0);
                }}
              className="px-6 py-2 bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white rounded-xl hover:opacity-90 transition-opacity font-semibold"
              >
                再試行
              </button>
            </div>
          </div>
        ) : relations && currentWord ? (
          <>
            <NeuronMap
              ref={neuronMapRef}
              centerWord={currentWord}
              relations={relations}
              capturedWords={capturedWords}
              onNodeClick={handleNodeClick}
              onNodeCapture={handleCapture}
              onNodeUncapture={handleUncapture}
              onExploreNode={loadWordRelationsForExpand}
              isDarkMode={isDarkMode}
              initialGraphData={savedGraphData ? {
                nodes: savedGraphData.nodes,
                edges: savedGraphData.edges,
                centerWord: savedGraphData.centerWord,
              } : undefined}
            />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 overflow-y-auto">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold mb-4 bg-gradient-to-r from-[#ff006e] to-[#8338ec] bg-clip-text text-transparent">
                How can I help you?
              </h2>
              <p className={`text-lg ${
                isDarkMode ? "text-white/60" : "text-gray-600"
              }`}>単語を検索して知識のネットワークを探索しましょう</p>
            </div>
            
            {/* 保存されたマップの一覧 */}
            {savedMaps.length > 0 && (
              <div className="w-full max-w-2xl">
                <h3 className={`text-lg font-semibold mb-4 ${
                  isDarkMode ? "text-white" : "text-gray-800"
                }`}>
                  保存されたマップ
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {savedMaps.map((map) => (
                    <button
                      key={map.id}
                      onClick={() => handleLoadMap(map)}
                      className={`glass-effect rounded-2xl shadow-xl p-5 border transition-all backdrop-blur-xl text-left hover:scale-105 ${
                        isDarkMode 
                          ? "border-white/20 hover:border-white/30 bg-white/5" 
                          : "border-black/20 hover:border-black/30 bg-white/80"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">🗺️</span>
                        <div className="flex-1 min-w-0">
                          <h4 className={`text-base font-bold mb-1 truncate ${
                            isDarkMode ? "text-white" : "text-gray-800"
                          }`}>
                            {map.name}
                          </h4>
                          {map.centerWord && (
                            <p className={`text-sm mb-2 truncate ${
                              isDarkMode ? "text-white/70" : "text-gray-700"
                            }`}>
                              中心単語: {map.centerWord}
                            </p>
                          )}
                          <p className={`text-xs ${
                            isDarkMode ? "text-white/50" : "text-gray-500"
                          }`}>
                            {map.nodes.length}ノード · {map.updatedAt.toLocaleDateString("ja-JP")}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                {savedMaps.length >= 5 && (
                  <div className="mt-4 text-center">
                    <Link
                      href="/my-map"
                      className={`text-sm underline ${
                        isDarkMode ? "text-white/60 hover:text-white/80" : "text-gray-600 hover:text-gray-800"
                      }`}
                    >
                      すべてのマップを見る →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </div>

      {/* フローティング検索バー */}
      <div 
        className={`fixed bottom-6 left-1/2 transform -translate-x-1/2 z-10 transition-all duration-300 ${
          searchBarVisible ? "opacity-100 scale-100" : "opacity-50 scale-95"
        }`}
        onMouseEnter={() => setSearchBarVisible(true)}
        onMouseLeave={() => {
          // マウスが離れた後も少し待ってから半透明化
          setTimeout(() => {
            if (relations && !searchQuery) {
              setSearchBarVisible(false);
            }
          }, 2000);
        }}
      >
        <form 
          onSubmit={handleSearch} 
          className={`flex gap-0 rounded-full shadow-lg overflow-hidden ${
            isDarkMode 
              ? "bg-white/10 backdrop-blur-xl border border-white/20" 
              : "bg-white border border-gray-200"
          }`}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchBarVisible(true);
            }}
            onFocus={() => setSearchBarVisible(true)}
            placeholder="Ask me anything..."
            className={`flex-1 px-6 py-3 border-0 focus:outline-none focus:ring-0 bg-transparent text-lg ${
              isDarkMode 
                ? "text-white placeholder-white/50" 
                : "text-gray-900 placeholder-gray-400"
            }`}
          />
          <button
            type="submit"
            className="px-8 py-3 bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white font-semibold hover:opacity-90 transition-opacity shadow-md"
          >
            検索
          </button>
        </form>
      </div>


      {/* キラキラエフェクト */}
      <SparkleEffect
        show={showSparkle}
        position={sparklePosition}
        onComplete={() => {
          setShowSparkle(false);
          setSparklePosition(null);
        }}
      />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <main className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </main>
    }>
      <HomeContent />
    </Suspense>
  );
}
