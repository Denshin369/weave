"use client";

import { useState, FormEvent, useRef, useEffect } from "react";
import { createPreviewUrl, revokePreviewUrl } from "@/lib/image-utils";
import { Paperclip, Send, X, Zap, Sparkles } from "lucide-react";

type GeminiModel = "gemini-2.5-flash" | "gemini-2.0-flash-exp";

interface QueryInputProps {
    onSubmit: (text: string, images: File[], model?: GeminiModel) => void;
    placeholder?: string;
    isLoading?: boolean;
}

function ImagePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
    const [previewUrl, setPreviewUrl] = useState<string>("");

    useEffect(() => {
        const url = createPreviewUrl(file);
        setPreviewUrl(url);
        return () => revokePreviewUrl(url);
    }, [file]);

    return (
        <div className="relative group">
            <div className="aspect-square rounded-lg overflow-hidden border border-[#E0E0E0] dark:border-[#3F3F3F]">
                <img
                    src={previewUrl}
                    alt={file.name}
                    className="w-full h-full object-cover"
                />
            </div>
            <button
                type="button"
                onClick={onRemove}
                className="absolute top-1 right-1 p-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200 bg-white/80 text-gray-600 hover:bg-white dark:bg-black/50 dark:text-white dark:hover:bg-black/70"
                title="削除"
            >
                <X size={14} />
            </button>
        </div>
    );
}

export function QueryInput({
    onSubmit,
    placeholder = "Memo Neuronに質問",
    isLoading = false,
}: QueryInputProps) {
    const [text, setText] = useState("");
    const [images, setImages] = useState<File[]>([]);
    const [isComposing, setIsComposing] = useState(false);
    const [selectedModel, setSelectedModel] = useState<GeminiModel>("gemini-2.5-flash");
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [text]);

    const handleSubmit = (e?: FormEvent | React.KeyboardEvent) => {
        if (e) {
            e.preventDefault();
        }
        if (!text.trim() && images.length === 0) {
            return;
        }
        onSubmit(text, images, selectedModel);
        // Clear form after submission
        setText("");
        setImages([]);
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    };

    const removeImage = (index: number) => {
        const newImages = images.filter((_, i) => i !== index);
        setImages(newImages);
    };

    const hasContent = text.trim().length > 0 || images.length > 0;

    return (
        <form onSubmit={handleSubmit} className="w-full">
            <div className="relative flex flex-col w-full rounded-[24px] transition-all duration-300 glass-panel shadow-lg hover:shadow-xl border-white/40 hover:border-blue-500/30 dark:border-white/10 dark:hover:border-blue-500/30">
                {/* Image Preview Area */}
                {images.length > 0 && (
                    <div className="px-6 pt-4">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                            {images.map((image, index) => (
                                <ImagePreview
                                    key={index}
                                    file={image}
                                    onRemove={() => removeImage(index)}
                                />
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex items-end w-full p-2 md:p-4 min-h-[60px] md:min-h-[72px]">
                    {/* Model Selection - Futuristic Pill Style */}
                    <div className="hidden md:flex items-center gap-1 mr-3 bg-black/5 dark:bg-white/5 p-1 rounded-lg backdrop-blur-sm">
                        <button
                            type="button"
                            onClick={() => setSelectedModel("gemini-2.5-flash")}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 ${selectedModel === "gemini-2.5-flash"
                                ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-sm glow-text"
                                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                                }`}
                        >
                            <Zap size={12} className={selectedModel === "gemini-2.5-flash" ? "fill-current" : ""} />
                            Flash
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedModel("gemini-2.0-flash-exp")}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 ${selectedModel === "gemini-2.0-flash-exp"
                                ? "bg-white dark:bg-purple-600 text-purple-600 dark:text-white shadow-sm glow-text"
                                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                                }`}
                        >
                            <Sparkles size={12} className={selectedModel === "gemini-2.0-flash-exp" ? "fill-current" : ""} />
                            Pro
                        </button>
                    </div>
                    {/* Mobile Model Indicator (Icon only) */}
                    <button
                        type="button"
                        onClick={() => setSelectedModel(prev => prev === "gemini-2.5-flash" ? "gemini-2.0-flash-exp" : "gemini-2.5-flash")}
                        className="md:hidden p-2 mr-1 text-gray-500 dark:text-gray-400"
                    >
                        {selectedModel === "gemini-2.5-flash" ? <Zap size={18} /> : <Sparkles size={18} />}
                    </button>
                    {/* Attachment Button */}
                    <button
                        type="button"
                        onClick={() => {
                            const input = document.createElement("input");
                            input.type = "file";
                            input.accept = "image/*";
                            input.multiple = true;
                            input.onchange = (e) => {
                                const target = e.target as HTMLInputElement;
                                if (target.files) {
                                    const newImages = [...images, ...Array.from(target.files)];
                                    setImages(newImages.slice(0, 5));
                                }
                            };
                            input.click();
                        }}
                        disabled={isLoading || images.length >= 5}
                        className="p-2 rounded-full transition-all duration-300 hover:bg-blue-50 text-blue-500 hover:text-blue-600 dark:hover:bg-white/10 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:shadow-[0_0_10px_rgba(59,130,246,0.5)] disabled:opacity-50"
                        title="画像を添付"
                    >
                        <Paperclip size={20} />
                    </button>

                    {/* Text Input */}
                    <textarea
                        ref={textareaRef}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={placeholder}
                        disabled={isLoading}
                        rows={1}
                        className="flex-1 px-3 py-2.5 bg-transparent resize-none focus:outline-none max-h-[200px] overflow-y-auto text-[#1f1f1f] placeholder-[#9B9A97] dark:text-[#e3e3e3] dark:placeholder-[#707070]"
                        onCompositionStart={() => setIsComposing(true)}
                        onCompositionEnd={() => setIsComposing(false)}
                        onKeyDown={(e) => {
                            // Shift + Enter: 改行
                            // Enter: 送信（日本語入力中は除く）
                            // Cmd/Ctrl + Enter: 送信
                            if (e.key === "Enter") {
                                if (e.shiftKey) {
                                    // Shift + Enter は改行のまま
                                    return;
                                }
                                // 日本語入力中は送信しない
                                if (isComposing) {
                                    return;
                                }
                                e.preventDefault();
                                if (hasContent && !isLoading) {
                                    handleSubmit(e);
                                }
                            } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                                e.preventDefault();
                                if (hasContent && !isLoading) {
                                    handleSubmit(e);
                                }
                            }
                        }}
                    />

                    {/* Send Button */}
                    {hasContent && (
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="p-2.5 rounded-full transition-all duration-300 shadow-lg bg-gradient-to-r from-blue-500 to-purple-500 text-white hover:shadow-[0_0_15px_rgba(59,130,246,0.4)] hover:scale-105 dark:from-blue-600 dark:to-purple-600 dark:hover:shadow-[0_0_15px_rgba(59,130,246,0.6)]"
                        >
                            {isLoading ? (
                                <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin" />
                            ) : (
                                <Send size={18} className="ml-0.5" />
                            )}
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
}

