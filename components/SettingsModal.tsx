import React, { useState, useEffect } from 'react';
import { X, Save, Key, Moon, Sun, Monitor } from 'lucide-react';
import { useTheme } from 'next-themes';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
    const [apiKey, setApiKey] = useState('');
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    // クライアントサイドでのみレンダリングを確認
    useEffect(() => {
        setMounted(true);
    }, []);

    // 開いたときに既存のキーを読み込む
    useEffect(() => {
        if (isOpen) {
            const savedKey = localStorage.getItem('user_gemini_api_key');
            if (savedKey) setApiKey(savedKey);
        }
    }, [isOpen]);

    const handleSave = () => {
        if (!apiKey.trim()) {
            // 空なら削除（リセット）
            localStorage.removeItem('user_gemini_api_key');
        } else {
            localStorage.setItem('user_gemini_api_key', apiKey.trim());
        }
        onClose();
        alert('設定を保存しました。次回からこのキーが使用されます。');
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
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Gemini API Key
                        </label>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder="AIzaSy..."
                            className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-[#252525] text-gray-900 dark:text-gray-100"
                        />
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
                        >
                            キャンセル
                        </button>
                        <button
                            onClick={handleSave}
                            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-2"
                        >
                            <Save size={18} />
                            保存する
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
