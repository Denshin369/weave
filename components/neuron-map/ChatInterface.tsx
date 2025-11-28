import { useState } from 'react';

interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
    timestamp: number;
}

interface ChatInterfaceProps {
    messages: ChatMessage[];
    onSendMessage: (message: string) => void;
    onSaveAsMemo: () => void;
    isDarkMode: boolean;
    isLoading?: boolean;
}

export function ChatInterface({
    messages,
    onSendMessage,
    onSaveAsMemo,
    isDarkMode,
    isLoading = false,
}: ChatInterfaceProps) {
    const [inputMessage, setInputMessage] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (inputMessage.trim() && !isLoading) {
            onSendMessage(inputMessage);
            setInputMessage('');
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto space-y-3 mb-4">
                {messages.length === 0 ? (
                    <div className={`text-center py-8 ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"
                        }`}>
                        <p className="text-sm italic">AIとチャットを開始...</p>
                    </div>
                ) : (
                    messages.map((msg, index) => (
                        <div
                            key={index}
                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'
                                }`}
                        >
                            <div
                                className={`max-w-[80%] rounded-lg px-4 py-2 ${msg.role === 'user'
                                        ? isDarkMode
                                            ? 'bg-[#474747] text-[#EBEBEB]'
                                            : 'bg-[#E0E0E0] text-[#37352F]'
                                        : isDarkMode
                                            ? 'bg-[#3F3F3F] text-[#D4D4D4]'
                                            : 'bg-[#F7F7F5] text-[#37352F]'
                                    }`}
                            >
                                <div className="text-sm mb-1 font-semibold opacity-70">
                                    {msg.role === 'user' ? 'あなた' : 'AI'}
                                </div>
                                <div className="text-sm leading-relaxed whitespace-pre-wrap">
                                    {msg.content}
                                </div>
                                <div className={`text-xs mt-1 opacity-50`}>
                                    {new Date(msg.timestamp).toLocaleTimeString('ja-JP', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </div>
                            </div>
                        </div>
                    ))
                )}

                {isLoading && (
                    <div className="flex justify-start">
                        <div className={`rounded-lg px-4 py-2 ${isDarkMode ? 'bg-[#3F3F3F]' : 'bg-[#F7F7F5]'
                            }`}>
                            <div className="flex items-center gap-2">
                                <div className="animate-pulse">AI が考え中...</div>
                                <div className="flex gap-1">
                                    <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                    <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                    <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            {messages.length > 0 && (
                <div className="mb-3">
                    <button
                        onClick={onSaveAsMemo}
                        className={`w-full py-2 px-3 rounded text-sm font-medium transition-colors ${isDarkMode
                                ? 'bg-[#474747] text-[#EBEBEB] hover:bg-[#5A5A5A]'
                                : 'bg-[#E0E0E0] text-[#37352F] hover:bg-[#D0D0D0]'
                            }`}
                    >
                        💾 この会話をメモとして保存
                    </button>
                </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="メッセージを入力..."
                    disabled={isLoading}
                    className={`flex-1 px-3 py-2 rounded border outline-none transition-colors ${isDarkMode
                            ? 'bg-[#2F2F2F] border-[#3F3F3F] text-[#EBEBEB] placeholder:text-[#5A5A5A] focus:border-[#474747]'
                            : 'bg-white border-[#E0E0E0] text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#D0D0D0]'
                        } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                />
                <button
                    type="submit"
                    disabled={!inputMessage.trim() || isLoading}
                    className={`px-4 py-2 rounded font-medium text-sm transition-colors ${!inputMessage.trim() || isLoading
                            ? 'bg-gray-400 text-white cursor-not-allowed'
                            : isDarkMode
                                ? 'bg-[#474747] text-[#EBEBEB] hover:bg-[#5A5A5A]'
                                : 'bg-[#E0E0E0] text-[#37352F] hover:bg-[#D0D0D0]'
                        }`}
                >
                    送信
                </button>
            </form>
        </div>
    );
}
