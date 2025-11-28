import { motion, AnimatePresence } from "framer-motion";
import { User } from "firebase/auth";
import { SavedMap, Chat } from "@/types/graph";
import {
    Plus,
    FileText,
    MessageSquare,
    Settings,
    HelpCircle,
    LogOut,
    LogIn,
    Trash2,
    X,
    Moon,
    Sun,
    Map as MapIcon,
    Menu
} from "lucide-react";

interface SideMenuProps {
    isOpen: boolean;
    onClose: () => void;
    user: User | null;
    signOut: () => void;
    handleCreateMemo: (title: string, content: string) => void;
    savedMaps: SavedMap[];
    handleLoadMap: (map: SavedMap) => void;
    chats: Chat[];
    currentChatId: string | null;
    onSelectChat: (chatId: string) => void;
    onDeleteChat: (chatId: string) => void;
    onCreateChat: () => void;
    isDarkMode: boolean;
    toggleTheme: () => void;
    signInWithGoogle: () => void;
}

export default function SideMenu({
    isOpen,
    onClose,
    user,
    signOut,
    handleCreateMemo,
    savedMaps,
    handleLoadMap,
    chats,
    currentChatId,
    onSelectChat,
    onDeleteChat,
    onCreateChat,
    isDarkMode,
    toggleTheme,
    signInWithGoogle,
}: SideMenuProps) {

    // Helper to group chats by date
    const groupChats = (chats: Chat[]) => {
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const groups = {
            "今日": [] as Chat[],
            "昨日": [] as Chat[],
            "過去7日間": [] as Chat[],
            "過去30日間": [] as Chat[],
        };

        chats.forEach(chat => {
            const chatDate = new Date(chat.updatedAt);

            // Reset times for accurate date comparison
            const d1 = new Date(chatDate.getFullYear(), chatDate.getMonth(), chatDate.getDate());
            const dToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
            const dYesterday = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
            const dSeven = new Date(sevenDaysAgo.getFullYear(), sevenDaysAgo.getMonth(), sevenDaysAgo.getDate());
            const dThirty = new Date(thirtyDaysAgo.getFullYear(), thirtyDaysAgo.getMonth(), thirtyDaysAgo.getDate());

            if (d1.getTime() === dToday.getTime()) {
                groups["今日"].push(chat);
            } else if (d1.getTime() === dYesterday.getTime()) {
                groups["昨日"].push(chat);
            } else if (d1 > dSeven) {
                groups["過去7日間"].push(chat);
            } else if (d1 > dThirty) {
                groups["過去30日間"].push(chat);
            }
        });

        const refinedGroups: { label: string; chats: Chat[] }[] = [];
        if (groups["今日"].length > 0) refinedGroups.push({ label: "今日", chats: groups["今日"] });
        if (groups["昨日"].length > 0) refinedGroups.push({ label: "昨日", chats: groups["昨日"] });
        if (groups["過去7日間"].length > 0) refinedGroups.push({ label: "過去7日間", chats: groups["過去7日間"] });
        if (groups["過去30日間"].length > 0) refinedGroups.push({ label: "過去30日間", chats: groups["過去30日間"] });

        // Handle chats older than 30 days
        const olderChats = chats.filter(c => {
            const d = new Date(c.updatedAt);
            const dThirty = new Date(thirtyDaysAgo.getFullYear(), thirtyDaysAgo.getMonth(), thirtyDaysAgo.getDate());
            // Reset time for comparison
            const dChat = new Date(d.getFullYear(), d.getMonth(), d.getDate());
            return dChat <= dThirty;
        });
        if (olderChats.length > 0) refinedGroups.push({ label: "それ以前", chats: olderChats });

        return refinedGroups;
    };

    const chatGroups = groupChats(chats);

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Menu */}
                    <motion.div
                        initial={{ x: "-100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "-100%" }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className="fixed left-0 top-0 h-full w-80 z-50 shadow-2xl glass-panel border-r border-white/20 flex flex-col bg-white/90 dark:bg-gray-900/95 backdrop-blur-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header / Top Section */}
                        <div className="p-4">
                            <div className="flex items-center justify-between mb-6">
                                <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-gray-600 dark:text-gray-300">
                                    <Menu size={24} />
                                </button>
                            </div>

                            <button
                                onClick={() => {
                                    onCreateChat();
                                    onClose();
                                }}
                                className="flex items-center gap-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm font-medium py-3 px-4 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 w-full mb-2"
                            >
                                <Plus size={18} className="text-gray-500 dark:text-gray-400" />
                                <span className="whitespace-nowrap">新しいチャット</span>
                            </button>

                            <button
                                onClick={() => {
                                    const title = prompt("メモのタイトルを入力してください:");
                                    if (title) {
                                        handleCreateMemo(title, "");
                                        onClose();
                                    }
                                }}
                                className="flex items-center gap-3 bg-transparent text-gray-700 dark:text-gray-200 text-sm font-medium py-3 px-4 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-200 w-full mb-2"
                            >
                                <FileText size={18} className="text-gray-500 dark:text-gray-400" />
                                <span className="whitespace-nowrap">新しいメモ</span>
                            </button>
                        </div>

                        {/* Scrollable Content */}
                        <div className="flex-1 overflow-y-auto px-3 custom-scrollbar">
                            {/* Recent Chats Grouped */}
                            <div className="mb-6">
                                <h3 className="px-4 py-2 text-xs font-medium text-gray-500 dark:text-gray-400">最近</h3>

                                {chatGroups.length === 0 && savedMaps.length === 0 && (
                                    <div className="px-4 py-2 text-sm text-gray-400 dark:text-gray-500 italic">
                                        履歴はありません
                                    </div>
                                )}

                                {chatGroups.map((group) => (
                                    <div key={group.label} className="mb-4">
                                        <h4 className="px-4 py-1 text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                            {group.label}
                                        </h4>
                                        <ul className="space-y-0.5">
                                            {group.chats.map((chat) => (
                                                <li key={chat.id} className="group relative">
                                                    <button
                                                        onClick={() => {
                                                            onSelectChat(chat.id);
                                                            onClose();
                                                        }}
                                                        className={`w-full text-left flex items-center gap-3 px-4 py-2 rounded-full transition-all duration-200 text-sm truncate ${currentChatId === chat.id
                                                            ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium"
                                                            : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                                                            }`}
                                                    >
                                                        <MessageSquare size={16} className={`shrink-0 ${currentChatId === chat.id ? "text-blue-500" : "text-gray-400"}`} />
                                                        <span className="truncate flex-1">{chat.title}</span>
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onDeleteChat(chat.id);
                                                        }}
                                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                                        title="削除"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}

                                {savedMaps.length > 0 && (
                                    <div className="mt-6">
                                        <h4 className="px-4 py-1 text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                            保存されたマップ
                                        </h4>
                                        <ul className="space-y-0.5">
                                            {savedMaps.slice(0, 5).map((map) => (
                                                <li key={map.id}>
                                                    <button
                                                        onClick={() => {
                                                            handleLoadMap(map);
                                                            onClose();
                                                        }}
                                                        className="w-full text-left flex items-center gap-3 px-4 py-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-200 text-sm truncate text-gray-700 dark:text-gray-300"
                                                    >
                                                        <MapIcon size={16} className="text-gray-400 shrink-0" />
                                                        <span className="truncate flex-1">{map.name}</span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Bottom Section */}
                        <div className="p-3 mt-auto border-t border-gray-100 dark:border-gray-800">
                            <ul className="space-y-1 mb-2">
                                <li>
                                    <button className="w-full text-left flex items-center gap-3 px-4 py-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-200 text-sm text-gray-700 dark:text-gray-300">
                                        <HelpCircle size={18} className="text-gray-400" />
                                        <span>ヘルプ</span>
                                    </button>
                                </li>
                                <li>
                                    <button className="w-full text-left flex items-center gap-3 px-4 py-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-200 text-sm text-gray-700 dark:text-gray-300">
                                        <Settings size={18} className="text-gray-400" />
                                        <span>設定</span>
                                    </button>
                                </li>
                            </ul>

                            {user ? (
                                <button
                                    onClick={() => {
                                        if (confirm("ログアウトしますか？")) {
                                            signOut();
                                            onClose();
                                        }
                                    }}
                                    className="w-full text-left flex items-center gap-3 px-4 py-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 text-sm text-red-600 dark:text-red-400"
                                >
                                    <LogOut size={18} />
                                    <span>ログアウト</span>
                                </button>
                            ) : (
                                <button
                                    onClick={() => {
                                        signInWithGoogle();
                                        onClose();
                                    }}
                                    className="w-full text-left flex items-center gap-3 px-4 py-2 rounded-full hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-200 text-sm text-blue-600 dark:text-blue-400 font-medium"
                                >
                                    <LogIn size={18} />
                                    <span>Googleでログイン</span>
                                </button>
                            )}

                            <div className="px-4 py-2 mt-2 flex items-center justify-between text-xs text-gray-400 dark:text-gray-500">
                                <div className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                    <span>v1.0.0</span>
                                </div>
                                <button
                                    onClick={toggleTheme}
                                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-500 dark:text-gray-400"
                                    title={isDarkMode ? "ライトモードに切り替え" : "ダークモードに切り替え"}
                                >
                                    {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
