import React, { useState, useEffect } from 'react';
import { X, Save, Key, Moon, Sun, Monitor, Loader2, AlertCircle } from 'lucide-react';
import { useTheme } from 'next-themes';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { User } from '@supabase/supabase-js';
import { getStorageKey, getModelKey } from '@/src/utils/storage';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    user: User | null;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, user }) => {
    const [apiKey, setApiKey] = useState('');
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    // ★追加: 検証用のState
    const [isValidating, setIsValidating] = useState(false);
    const [validationError, setValidationError] = useState<string | null>(null);

    // クライアントサイドでのみレンダリングを確認
    useEffect(() => {
        setMounted(true);
    }, []);

    // 開いたときに既存のキーを読み込む
    useEffect(() => {
        if (isOpen && user) {
            setValidationError(null); // エラーリセット
            const savedKey = localStorage.getItem(getStorageKey(user.id));
            if (savedKey) setApiKey(savedKey);
        }
    }, [isOpen, user]);

    const handleSave = async () => {
        if (!user) return;
        setValidationError(null);

        // 1. キーが空の場合は「削除」なので、テストせず保存して終了
        if (!apiKey.trim()) {
            localStorage.removeItem(getStorageKey(user.id));
            window.dispatchEvent(new Event('local-storage-update'));
            onClose();
            alert('設定を保存しました（デフォルトキーを使用します）。');
            return;
        }

        // 2. キーがある場合は「接続テスト」を実行
        setIsValidating(true);
        try {
            const genAI = new GoogleGenerativeAI(apiKey.trim());
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" }); // テストは軽いモデルでOK

            // 最小限の生成リクエストを送ってテスト
            await model.generateContent("test");

            // 3. 成功したら保存
            localStorage.setItem(getStorageKey(user.id), apiKey.trim());
            window.dispatchEvent(new Event('local-storage-update'));

            onClose();
            alert(`接続確認に成功しました！\n設定を保存しました。`);

        } catch (error: any) {
            // 4. 失敗したらエラーを表示して閉じない
            console.error(error);
            // エラーメッセージを詳細に表示
            const errorMessage = error?.message || String(error);
            setValidationError(`エラー: ${errorMessage}`);
        } finally {
            setIsValidating(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-[#1e1e1e] rounded-lg shadow-xl w-full max-w-md p-6 border border-gray-200 dark:border-gray-700">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 dark:text-gray-100">
                        <Key className="text-blue-600" />
                        設定
                    </h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                        <X size={24} />
                    </button>
                </div>

                <div className="space-y-6">
                    {/* テーマ設定 */}
                    <div>
                        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                            <Monitor size={16} />
                            外観設定
                        </h3>
                        {mounted && (
                            <div className="flex bg-gray-100 dark:bg-[#252525] p-1 rounded-lg">
                                <button
                                    onClick={() => setTheme('light')}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm transition-colors ${theme === 'light'
                                        ? 'bg-white dark:bg-[#333] text-blue-600 shadow-sm'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                        }`}
                                >
                                    <Sun size={16} />
                                    ライト
                                </button>
                                <button
                                    onClick={() => setTheme('dark')}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm transition-colors ${theme === 'dark'
                                        ? 'bg-white dark:bg-[#333] text-blue-600 shadow-sm'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                        }`}
                                >
                                    <Moon size={16} />
                                    ダーク
                                </button>
                                <button
                                    onClick={() => setTheme('system')}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm transition-colors ${theme === 'system'
                                        ? 'bg-white dark:bg-[#333] text-blue-600 shadow-sm'
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                        }`}
                                >
                                    <Monitor size={16} />
                                    自動
                                </button>
                            </div>
                        )}
                    </div>

                    <hr className="border-gray-200 dark:border-gray-700" />


                    {/* API設定 */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center justify-between">
                            <span className="flex items-center gap-1"><Key size={16} /> Gemini API Key</span>
                            {apiKey ? (
                                <span className="text-xs text-green-600 font-bold flex items-center gap-1">
                                    ✅ 適用中
                                </span>
                            ) : (
                                <span className="text-xs text-gray-400">
                                    未設定 (デフォルトキー使用)
                                </span>
                            )}
                        </label>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => {
                                setApiKey(e.target.value);
                                setValidationError(null);
                            }}
                            placeholder="AIzaSy..."
                            className={`w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 bg-white dark:bg-[#252525] text-gray-900 dark:text-gray-100 ${validationError
                                ? 'border-red-500 focus:ring-red-500 ring-1 ring-red-500'
                                : apiKey
                                    ? 'border-green-500 ring-1 ring-green-100 focus:ring-blue-500'
                                    : 'border-gray-300 dark:border-gray-700 focus:ring-blue-500'
                                }`}
                        />

                        {/* ★ エラーメッセージ表示エリア */}
                        {validationError && (
                            <div className="mt-2 text-xs text-red-600 flex items-center gap-1 font-bold animate-pulse">
                                <AlertCircle size={12} />
                                {validationError}
                            </div>
                        )}

                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            ※ キーはブラウザ内にのみ保存され、開発者には送信されません。
                            <br />
                            未入力の場合は、デフォルト（開発者提供）のキーが使用されます（制限あり）。
                        </p>
                    </div>

                    <div className="flex justify-end gap-2 mt-6">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d2d2d] rounded"
                            disabled={isValidating}
                        >
                            キャンセル
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={isValidating}
                            className={`px-4 py-2 text-white rounded flex items-center gap-2 transition-all ${isValidating ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                                }`}
                        >
                            {isValidating ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    確認中...
                                </>
                            ) : (
                                <>
                                    <Save size={18} />
                                    保存＆テスト
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
