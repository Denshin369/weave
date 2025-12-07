"use client";

import { useState, FormEvent, useRef, useEffect } from "react";
import { createPreviewUrl, revokePreviewUrl } from "@/lib/image-utils";
import { Paperclip, Send, X, Zap, Sparkles, FileText } from "lucide-react";
import { ModelToggle } from "./ModelToggle";
import { extractTextFromPdf } from "../app/actions";
import { toast } from "sonner";

type GeminiModel = "gemini-2.5-flash" | "gemini-2.5-pro";

interface QueryInputProps {
    onSubmit: (text: string, images: File[], pdfText?: string | null, model?: string) => void;
    placeholder?: string;
    isLoading?: boolean;
    currentModel?: string;
    onModelChange?: (model: string) => void;
    hasCustomKey?: boolean;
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
    placeholder = "Weaveに質問",
    isLoading = false,
    currentModel = "gemini-2.5-flash",
    onModelChange,
    hasCustomKey = false
}: QueryInputProps) {
    const [text, setText] = useState("");
    const [images, setImages] = useState<File[]>([]);
    const [pdfText, setPdfText] = useState<string | null>(null);
    const [pdfName, setPdfName] = useState<string | null>(null);
    const fileInputRefPdf = useRef<HTMLInputElement>(null);
    const [isComposing, setIsComposing] = useState(false);
    // Local state fallback if no prop provided (though page should provide it)
    const [localModel, setLocalModel] = useState(currentModel);

    const activeModel = currentModel || localModel;
    const handleModelChange = (model: string) => {
        setLocalModel(model);
        if (onModelChange) onModelChange(model);
    };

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
        if (!text.trim() && images.length === 0 && !pdfText) {
            return;
        }
        onSubmit(text, images, pdfText, activeModel);
        // Clear form after submission
        setText("");
        setImages([]);
        setPdfText(null);
        setPdfName(null);
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    };

    const removeImage = (index: number) => {
        const newImages = images.filter((_, i) => i !== index);
        setImages(newImages);
    };

    const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setPdfName(file.name);

        const formData = new FormData();
        formData.append("file", file);

        toast.promise(extractTextFromPdf(formData), {
            loading: 'PDFを解析中...',
            success: (data: { text: string; error?: string }) => {
                if (data.error) throw new Error(data.error);
                setPdfText(data.text);
                return `PDFを読み込みました (${data.text.length}文字)`;
            },
            error: (err: any) => err.message || 'PDFの読み込みに失敗しました',
        });

        e.target.value = '';
    };

    const hasContent = text.trim().length > 0 || images.length > 0 || !!pdfText;

    return (
        <form onSubmit={handleSubmit} className="w-full">
            <div className="relative flex flex-col w-full rounded-[24px] transition-all duration-300 bg-[#f0f4f9] dark:bg-[#1e1f20] hover:bg-[#e9eef6] dark:hover:bg-[#2a2b2d]">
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

                {/* PDF Preview */}
                {pdfName && (
                    <div className="px-6 pt-2">
                        <div className="inline-flex items-center gap-2 bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded text-sm text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                            <FileText size={14} className="text-red-500" />
                            <span className="truncate max-w-[200px]">{pdfName}</span>
                            <button onClick={() => { setPdfText(null); setPdfName(null); }} className="hover:text-red-500"><X size={14} /></button>
                        </div>
                    </div>
                )}

                <div className="flex items-center w-full p-2 min-h-[44px]">
                    {/* Model Selection */}
                    <div className="hidden md:block mr-2">
                        <ModelToggle
                            model={activeModel}
                            onChange={handleModelChange}
                            disabled={!hasCustomKey}
                        />
                    </div>

                    {/* Mobile Model Indicator (Icon only) */}
                    <button
                        type="button"
                        onClick={() => {
                            if (!hasCustomKey) return;
                            handleModelChange(activeModel === "gemini-2.5-flash" ? "gemini-2.5-pro" : "gemini-2.5-flash");
                        }}
                        disabled={!hasCustomKey}
                        className={`md:hidden p-2 mr-1 transition-colors ${!hasCustomKey ? 'opacity-50 text-gray-400' : 'text-gray-500 dark:text-gray-400'}`}
                    >
                        {activeModel === "gemini-2.5-flash" ? <Zap size={18} /> : <Sparkles size={18} />}
                    </button>
                    {/* Attachment Button */}
                    <input
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        ref={fileInputRefPdf}
                        onChange={handlePdfSelect}
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRefPdf.current?.click()}
                        className="p-2 mr-1 rounded-full transition-all duration-300 hover:bg-red-50 text-gray-500 hover:text-red-600 dark:hover:bg-white/10 dark:text-gray-400 dark:hover:text-red-400"
                        title="PDFを添付"
                        disabled={isLoading || !!pdfName}
                    >
                        <FileText size={20} />
                    </button>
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
                        className="p-2 mr-2 rounded-full transition-all duration-300 hover:bg-blue-50 text-blue-500 hover:text-blue-600 dark:hover:bg-white/10 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:shadow-[0_0_10px_rgba(59,130,246,0.5)] disabled:opacity-50"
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
                        className="flex-1 w-full py-3 bg-transparent resize-none focus:outline-none max-h-[200px] overflow-y-auto text-[#1f1f1f] placeholder-[#9B9A97] dark:text-[#e3e3e3] dark:placeholder-[#707070] min-h-[44px] leading-relaxed"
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

