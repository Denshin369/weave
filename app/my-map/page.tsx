"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCapturedWords, getSavedMaps, deleteSavedMap } from "@/lib/cache";
import { SavedMap } from "@/types/graph";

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
  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    localStorage.setItem("theme", newTheme ? "dark" : "light");
  };

  // テーマに応じてbodyクラスを更新
  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.remove("light-mode");
      document.body.classList.add("dark-mode");
    } else {
      document.body.classList.remove("dark-mode");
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

  const handleLoadMap = (mapId: string) => {
    router.push(`/?mapId=${mapId}`);
  };

  // ソート機能
  const sortedWords = [...capturedWords].sort((a, b) => {
    if (sortOption === "date") {
      return new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime();
    } else {
      return a.word.localeCompare(b.word);
    }
  });

  const sortedMaps = [...savedMaps].sort((a, b) => {
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300">
      {/* ヘッダー */}
      <header className="flex justify-between items-center px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-lg font-semibold text-[var(--text-primary)] hover:opacity-70 transition-opacity"
          >
            Memo Neuron
          </Link>
          <span className="text-[var(--text-tertiary)]">/</span>
          <h1 className="text-lg font-medium text-[var(--text-secondary)]">マイマップ</h1>
        </div>

        <div className="flex items-center gap-3">
          {/* トグルスイッチ */}
          <button
            onClick={toggleTheme}
            className={`relative inline-flex items-center h-6 w-11 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${isDarkMode
              ? "bg-gray-600 focus:ring-gray-500"
              : "bg-blue-500 focus:ring-blue-400"
              }`}
            title={isDarkMode ? "ライトモードに切り替え" : "ダークモードに切り替え"}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isDarkMode ? "translate-x-6" : "translate-x-1"
                }`}
            />
          </button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* タブ切り替え */}
        <div className="flex border-b border-[var(--border-subtle)] mb-8">
          <button
            className={`px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === "list"
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              }`}
            onClick={() => setActiveTab("list")}
          >
            キャプチャした単語
            {activeTab === "list" && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-[var(--text-primary)]" />
            )}
          </button>
          <button
            className={`px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === "savedMaps"
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              }`}
            onClick={() => setActiveTab("savedMaps")}
          >
            保存されたマップ
            {activeTab === "savedMaps" && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-[var(--text-primary)]" />
            )}
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--text-primary)]"></div>
          </div>
        ) : (
          <>
            {activeTab === "list" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <p className="text-[var(--text-secondary)] text-sm">
                    {sortedWords.length} 個の単語
                  </p>
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-[var(--text-secondary)]">並び替え:</label>
                    <select
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value as SortOption)}
                      className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded px-2 py-1 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-strong)]"
                    >
                      <option value="date">日付順</option>
                      <option value="alphabetical">五十音順</option>
                    </select>
                  </div>
                </div>

                {sortedWords.length === 0 ? (
                  <div className="text-center py-12 text-[var(--text-tertiary)] bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-subtle)] border-dashed">
                    <p>まだキャプチャした単語はありません</p>
                    <Link href="/" className="text-blue-500 hover:underline mt-2 inline-block text-sm">
                      マップに戻って単語を探す
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {sortedWords.map((item) => (
                      <div
                        key={item.id}
                        className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg p-4 hover:border-[var(--border-strong)] transition-colors group"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-semibold text-lg text-[var(--text-primary)] group-hover:text-blue-500 transition-colors">
                            {item.word}
                          </h3>
                        </div>
                        {item.meaning && (
                          <p className="text-[var(--text-secondary)] text-sm line-clamp-2 mb-3 h-10">
                            {item.meaning}
                          </p>
                        )}
                        <div className="flex justify-between items-center text-xs text-[var(--text-tertiary)] mt-2 pt-2 border-t border-[var(--border-subtle)]">
                          <span>
                            {new Date(item.capturedAt).toLocaleDateString()}
                          </span>
                          <button
                            className="text-[var(--text-tertiary)] hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                            onClick={() => {/* 削除機能は未実装 */ }}
                          >
                            削除
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "savedMaps" && (
              <div className="space-y-6">
                <p className="text-[var(--text-secondary)] text-sm">
                  {sortedMaps.length} 個の保存されたマップ
                </p>

                {sortedMaps.length === 0 ? (
                  <div className="text-center py-12 text-[var(--text-tertiary)] bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-subtle)] border-dashed">
                    <p>保存されたマップはありません</p>
                    <Link href="/" className="text-blue-500 hover:underline mt-2 inline-block text-sm">
                      新しいマップを作成する
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {sortedMaps.map((map) => (
                      <div
                        key={map.id}
                        className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg p-5 hover:border-[var(--border-strong)] transition-all hover:shadow-sm flex flex-col"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <h3 className="font-semibold text-lg text-[var(--text-primary)]">
                            {map.name}
                          </h3>
                          <span className="text-xs text-[var(--text-tertiary)] bg-[var(--bg-primary)] px-2 py-1 rounded border border-[var(--border-subtle)]">
                            {map.nodes.length} ノード
                          </span>
                        </div>

                        <div className="flex-1">
                          <p className="text-xs text-[var(--text-tertiary)] mb-4">
                            最終更新: {new Date(map.updatedAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="flex gap-3 mt-auto pt-4 border-t border-[var(--border-subtle)]">
                          <button
                            onClick={() => handleLoadMap(map.id)}
                            className="flex-1 bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)] py-1.5 px-3 rounded text-sm transition-colors font-medium"
                          >
                            開く
                          </button>
                          <button
                            onClick={() => handleDeleteMap(map.id)}
                            disabled={deletingMapId === map.id}
                            className="px-3 py-1.5 text-sm text-[var(--text-tertiary)] hover:text-red-500 hover:bg-[var(--bg-hover)] rounded transition-colors"
                          >
                            {deletingMapId === map.id ? "..." : "削除"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
