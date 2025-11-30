"use client";

import { useState, useRef, useEffect } from 'react';
import { User } from '@supabase/supabase-js';
import { Settings, LogOut, Moon, Sun, Monitor, Key } from 'lucide-react';
import { useTheme } from 'next-themes';

interface UserMenuProps {
    user: User;
    hasCustomKey: boolean;
    onOpenSettings: () => void;
    onLogout: () => void;
}

export const UserMenu = ({ user, hasCustomKey, onOpenSettings, onLogout }: UserMenuProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const { theme, setTheme } = useTheme();

    // 外側クリックで閉じる処理
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={menuRef}>
            {/* 1. アバターアイコン (トリガーボタン) */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="block w-9 h-9 rounded-full overflow-hidden border border-gray-200 hover:ring-2 hover:ring-blue-100 transition-all focus:outline-none"
            >
                <img
                    src={user.user_metadata.avatar_url || "/default-avatar.png"}
                    alt="User"
                    className="w-full h-full object-cover"
                />
            </button>

            {/* 2. ドロップダウンメニュー */}
            {isOpen && (
                <div className="absolute right-0 top-12 w-72 bg-white dark:bg-gray-900 border dark:border-gray-800 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">

                    {/* ヘッダー: ユーザー情報 */}
                    <div className="p-4 border-b dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-center">
                        <div className="font-bold text-gray-800 dark:text-gray-100 truncate">
                            {user.user_metadata.full_name || "User"}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {user.email}
                        </div>

                        {/* APIキーの状態バッジ */}
                        <div className="mt-3 flex justify-center">
                            {hasCustomKey ? (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] font-medium border border-green-200 dark:border-green-800">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                    Custom Key Active
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 text-[10px] border border-gray-200 dark:border-gray-700">
                                    Default Key
                                </span>
                            )}
                        </div>
                    </div>

                    {/* メニュー項目 */}
                    <div className="p-2 space-y-1">
                        <button
                            onClick={() => { onOpenSettings(); setIsOpen(false); }}
                            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                        >
                            <Settings size={18} />
                            設定
                        </button>

                        {/* テーマ切り替え (インライン) */}
                        <div className="flex items-center justify-between px-3 py-2 text-sm text-gray-700 dark:text-gray-200">
                            <div className="flex items-center gap-3">
                                {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
                                <span>外観モード</span>
                            </div>
                            <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
                                <button onClick={() => setTheme('light')} className={`p-1.5 rounded ${theme === 'light' ? 'bg-white shadow text-blue-600' : 'text-gray-400'}`}><Sun size={14} /></button>
                                <button onClick={() => setTheme('dark')} className={`p-1.5 rounded ${theme === 'dark' ? 'bg-gray-700 shadow text-blue-400' : 'text-gray-400'}`}><Moon size={14} /></button>
                                <button onClick={() => setTheme('system')} className={`p-1.5 rounded ${theme === 'system' ? 'bg-white dark:bg-gray-700 shadow text-blue-600' : 'text-gray-400'}`}><Monitor size={14} /></button>
                            </div>
                        </div>

                        <div className="h-px bg-gray-100 dark:bg-gray-800 my-1" />

                        <button
                            onClick={() => { onLogout(); setIsOpen(false); }}
                            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                            <LogOut size={18} />
                            ログアウト
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
