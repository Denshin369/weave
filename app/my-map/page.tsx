"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCapturedWords, getSavedMaps, deleteSavedMap, SavedMap } from "@/lib/cache";

interface CapturedWord {
  id: string;
  word: string;
  meaning?: string;
  capturedAt: Date;
}

type SortOption = "date" | "alphabetical";
type TabType = "list" | "savedMaps";

export default function MyMap() {
  const router = useRouter();
  const [capturedWords, setCapturedWords] = useState<CapturedWord[]>([]);
  const [savedMaps, setSavedMaps] = useState<SavedMap[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [sortOption, setSortOption] = useState<SortOption>("date");
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TabType>("list");
  const [deletingMapId, setDeletingMapId] = useState<string | null>(null);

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

  // テーマに応じてbodyクラスを更新
  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.remove("light-mode");
    } else {
      document.body.classList.add("light-mode");
    }
  }, [isDarkMode]);

  useEffect(() => {
    loadCapturedWords();
    loadSavedMaps();
  }, []);

  const loadCapturedWords = async () => {
    setLoading(true);
    try {
      const words = await getCapturedWords();
      setCapturedWords(words);
    } catch (error) {
      console.error("Error loading captured words:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadSavedMaps = async () => {
    try {
      const maps = await getSavedMaps();
      setSavedMaps(maps);
    } catch (error) {
      console.error("Error loading saved maps:", error);
    }
  };

  const handleDeleteMap = async (mapId: string) => {
    if (!confirm("このマップを削除しますか？")) {
      return;
    }

    setDeletingMapId(mapId);
    try {
      await deleteSavedMap(mapId);
      await loadSavedMaps(); // 一覧を再読み込み
    } catch (error) {
      console.error("Error deleting map:", error);
      alert("マップの削除に失敗しました");
    } finally {
      setDeletingMapId(null);
    }
  };

  const handleLoadMap = (map: SavedMap) => {
    // 保存されたマップで探索を再開
    if (map.centerWord) {
      router.push(`/?word=${encodeURIComponent(map.centerWord)}&mapId=${map.id}`);
    } else {
      alert("このマップには中心単語が設定されていません");
    }
  };

  const handleGoToMapWithWord = (word: string) => {
    // その単語が含まれている保存済みマップを検索
    const mapWithWord = savedMaps.find((map) => {
      // 中心単語が一致するか、ノードにその単語が含まれているかチェック
      return map.centerWord === word || map.nodes.some((node) => node.word === word);
    });

    if (mapWithWord) {
      // マップが見つかった場合、そのマップに移動
      handleLoadMap(mapWithWord);
    } else {
      // マップが見つからない場合
      alert(`「${word}」を含む保存済みマップが見つかりませんでした。\n新しいマップを作成するか、既存のマップでこの単語を探索してください。`);
    }
  };

  // ソート機能
  const sortedWords = [...capturedWords].sort((a, b) => {
    if (sortOption === "date") {
      return b.capturedAt.getTime() - a.capturedAt.getTime(); // 新しい順
    } else {
      // 五十音順
      return a.word.localeCompare(b.word, "ja");
    }
  });

  return (
    <main className={`flex flex-col h-screen w-screen ${
      isDarkMode 
        ? "bg-gradient-to-br from-[#0a0a0a] via-[#1a0a2e] to-[#16213e]" 
        : "bg-gradient-to-br from-[#f8f9fa] via-[#e9ecef] to-[#dee2e6]"
    }`}>
      {/* ヘッダー */}
      <header className={`flex items-center p-4 glass-effect border-b ${
        isDarkMode ? "border-white/10" : "border-black/10"
      }`}>
        <Link 
          href="/" 
          className={`text-2xl mr-4 p-2 rounded-lg transition-colors ${
            isDarkMode 
              ? "text-white hover:bg-white/10" 
              : "text-gray-800 hover:bg-black/10"
          }`}
        >
          ←
        </Link>
        <h1 className="text-xl font-bold bg-gradient-to-r from-[#ff006e] to-[#8338ec] bg-clip-text text-transparent">
          マイ・マップ
        </h1>
        <div className="ml-auto">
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
        </div>
      </header>

      {/* タブ */}
      <div className={`flex border-b glass-effect ${
        isDarkMode ? "border-white/10" : "border-black/10"
      }`}>
        <button 
          onClick={() => setActiveTab("list")}
          className={`flex-1 py-3 px-4 text-center border-b-2 font-semibold transition-colors ${
            activeTab === "list"
              ? `border-[#ff006e] ${isDarkMode ? "text-white" : "text-gray-800"}`
              : `border-transparent ${isDarkMode ? "text-white/50" : "text-gray-500"}`
          }`}
        >
          リストビュー
        </button>
        <button 
          onClick={() => setActiveTab("savedMaps")}
          className={`flex-1 py-3 px-4 text-center border-b-2 font-semibold transition-colors ${
            activeTab === "savedMaps"
              ? `border-[#ff006e] ${isDarkMode ? "text-white" : "text-gray-800"}`
              : `border-transparent ${isDarkMode ? "text-white/50" : "text-gray-500"}`
          }`}
        >
          保存済みマップ
        </button>
      </div>

      {/* ソートオプション */}
      {!loading && capturedWords.length > 0 && (
        <div className={`flex items-center justify-between p-4 border-b ${
          isDarkMode 
            ? "bg-gray-900 border-gray-700" 
            : "bg-white border-gray-200"
        }`}>
          <span className={`text-sm ${
            isDarkMode ? "text-white/70" : "text-gray-600"
          }`}>並び替え:</span>
          <div className="flex gap-2">
            <button
              onClick={() => setSortOption("date")}
              className={`px-4 py-2 rounded-xl text-sm transition-all font-medium ${
                sortOption === "date"
                  ? "bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white shadow-lg"
                  : isDarkMode
                    ? "bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700"
                    : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200"
              }`}
            >
              日付順
            </button>
            <button
              onClick={() => setSortOption("alphabetical")}
              className={`px-4 py-2 rounded-xl text-sm transition-all font-medium ${
                sortOption === "alphabetical"
                  ? "bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white shadow-lg"
                  : isDarkMode
                    ? "bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700"
                    : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200"
              }`}
            >
              五十音順
            </button>
          </div>
        </div>
      )}

      {/* コンテンツエリア */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "list" ? (
          // リストビュー
          loading ? (
            <div className="flex items-center justify-center h-full">
              <div className={`text-center glass-effect rounded-2xl p-8 border ${
                isDarkMode ? "border-white/10" : "border-black/10"
              }`}>
                <div className="animate-spin rounded-full h-12 w-12 border-2 border-t-transparent border-[#ff006e] mx-auto mb-4"></div>
                <p className={isDarkMode ? "text-white" : "text-gray-800"}>読み込み中...</p>
              </div>
            </div>
          ) : capturedWords.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <p className={`text-lg ${
                  isDarkMode ? "text-white/60" : "text-gray-600"
                }`}>まだキャプチャした単語がありません</p>
                <p className={`text-sm mt-2 ${
                  isDarkMode ? "text-white/40" : "text-gray-500"
                }`}>単語を検索してキャプチャしてみましょう</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedWords.map((word) => (
                <div
                  key={word.id}
                  className={`glass-effect rounded-2xl shadow-xl p-5 border transition-all backdrop-blur-xl ${
                    isDarkMode 
                      ? "border-white/20 hover:border-white/30" 
                      : "border-black/20 hover:border-black/30"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className={`text-xl font-bold mb-2 flex items-center gap-2 ${
                        isDarkMode ? "text-white" : "text-gray-800"
                      }`}>
                        <span className="text-yellow-400 text-2xl">☆</span>
                        {word.word}
                      </h3>
                      {word.meaning && (
                        <p className={`text-sm mb-3 leading-relaxed ${
                          isDarkMode ? "text-white/80" : "text-gray-700"
                        }`}>{word.meaning}</p>
                      )}
                      <p className={`text-xs ${
                        isDarkMode ? "text-white/50" : "text-gray-500"
                      }`}>
                        {word.capturedAt.toLocaleDateString("ja-JP")}
                      </p>
                    </div>
                    <button
                      onClick={() => handleGoToMapWithWord(word.word)}
                      className="ml-4 px-5 py-2 bg-gradient-to-r from-[#10b981] to-[#059669] text-white rounded-xl hover:opacity-90 transition-opacity text-sm font-semibold shadow-lg"
                    >
                      🗺️ マップへ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          // 保存済みマップタブ
          savedMaps.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <p className={`text-lg ${
                  isDarkMode ? "text-white/60" : "text-gray-600"
                }`}>まだ保存されたマップがありません</p>
                <p className={`text-sm mt-2 ${
                  isDarkMode ? "text-white/40" : "text-gray-500"
                }`}>探索画面で「このマップを保存」ボタンから保存できます</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {savedMaps.map((map) => (
                <div
                  key={map.id}
                  className={`glass-effect rounded-2xl shadow-xl p-5 border transition-all backdrop-blur-xl ${
                    isDarkMode 
                      ? "border-white/20 hover:border-white/30" 
                      : "border-black/20 hover:border-black/30"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className={`text-xl font-bold mb-2 flex items-center gap-2 ${
                        isDarkMode ? "text-white" : "text-gray-800"
                      }`}>
                        <span className="text-2xl">🗺️</span>
                        {map.name}
                      </h3>
                      <div className="space-y-1 mb-3">
                        {map.centerWord && (
                          <p className={`text-sm ${
                            isDarkMode ? "text-white/70" : "text-gray-700"
                          }`}>
                            <span className="font-semibold">中心単語:</span> {map.centerWord}
                          </p>
                        )}
                        <p className={`text-xs ${
                          isDarkMode ? "text-white/50" : "text-gray-500"
                        }`}>
                          ノード数: {map.nodes.length} | エッジ数: {map.edges.length}
                        </p>
                        <p className={`text-xs ${
                          isDarkMode ? "text-white/50" : "text-gray-500"
                        }`}>
                          更新日時: {map.updatedAt.toLocaleString("ja-JP")}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 ml-4">
                      <button
                        onClick={() => handleLoadMap(map)}
                        className="px-5 py-2 bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white rounded-xl hover:opacity-90 transition-opacity text-sm font-semibold shadow-lg"
                      >
                        探索を再開
                      </button>
                      <button
                        onClick={() => handleDeleteMap(map.id)}
                        disabled={deletingMapId === map.id}
                        className={`px-5 py-2 rounded-xl hover:opacity-90 transition-opacity text-sm font-semibold shadow-lg ${
                          deletingMapId === map.id
                            ? "bg-gray-500 text-white cursor-not-allowed"
                            : isDarkMode
                              ? "bg-red-600 text-white"
                              : "bg-red-500 text-white"
                        }`}
                      >
                        {deletingMapId === map.id ? "削除中..." : "削除"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </main>
  );
}

