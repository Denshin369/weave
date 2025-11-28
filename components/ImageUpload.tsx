"use client";

import { useState, useRef, useEffect, DragEvent, ChangeEvent } from "react";
import { validateImage, createPreviewUrl, revokePreviewUrl } from "@/lib/image-utils";

interface ImageUploadProps {
    images: File[];
    setImages: (images: File[]) => void;
    isDarkMode: boolean;
    maxImages?: number;
}

export function ImageUpload({ images, setImages, isDarkMode, maxImages = 5 }: ImageUploadProps) {
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleDrag = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        const files = Array.from(e.dataTransfer.files);
        handleFiles(files);
    };

    const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const files = Array.from(e.target.files);
            handleFiles(files);
        }
    };

    const handleFiles = (files: File[]) => {
        const validFiles: File[] = [];
        const errors: string[] = [];

        files.forEach(file => {
            const validation = validateImage(file);
            if (validation.valid) {
                validFiles.push(file);
            } else if (validation.error) {
                errors.push(`${file.name}: ${validation.error}`);
            }
        });

        if (errors.length > 0) {
            alert(`以下の画像を追加できませんでした:\n${errors.join('\n')}`);
        }

        const newImages = [...images, ...validFiles].slice(0, maxImages);
        setImages(newImages);
    };

    const removeImage = (index: number) => {
        const newImages = images.filter((_, i) => i !== index);
        setImages(newImages);
    };

    const handleButtonClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className="space-y-2">
            {/* 画像が添付されていない場合のみドラッグ&ドロップエリアを表示 */}
            {images.length === 0 && (
                <div
                    className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${dragActive
                        ? isDarkMode
                            ? "border-blue-400 bg-blue-900/20"
                            : "border-blue-500 bg-blue-50"
                        : isDarkMode
                            ? "border-[#3F3F3F] hover:border-[#5A5A5A]"
                            : "border-[#E0E0E0] hover:border-[#C0C0C0]"
                        }`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={handleButtonClick}
                        className={`w-full py-3 px-4 rounded transition-colors ${isDarkMode
                            ? "hover:bg-[#3F3F3F] text-[#A0A0A0]"
                            : "hover:bg-[#F7F7F5] text-[#787774]"
                            }`}
                    >
                        <div className="flex items-center justify-center gap-2">
                            <span className="text-2xl">📎</span>
                            <span className="text-sm">
                                画像をドラッグ＆ドロップ、またはクリックして選択
                            </span>
                        </div>
                        <div className={`text-xs mt-1 ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"}`}>
                            JPEG, PNG, WebP, GIF（最大4MB、{maxImages}枚まで）
                        </div>
                    </button>
                </div>
            )}

            {/* 画像プレビュー */}
            {images.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                    {images.map((image, index) => (
                        <ImagePreview
                            key={index}
                            file={image}
                            onRemove={() => removeImage(index)}
                            isDarkMode={isDarkMode}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

interface ImagePreviewProps {
    file: File;
    onRemove: () => void;
    isDarkMode: boolean;
}

function ImagePreview({ file, onRemove, isDarkMode }: ImagePreviewProps) {
    const [previewUrl, setPreviewUrl] = useState<string>("");

    useEffect(() => {
        const url = createPreviewUrl(file);
        setPreviewUrl(url);
        return () => revokePreviewUrl(url);
    }, [file]);

    return (
        <div className="relative group">
            <div
                className={`aspect-square rounded overflow-hidden border ${isDarkMode ? "border-[#3F3F3F]" : "border-[#E0E0E0]"
                    }`}
            >
                <img
                    src={previewUrl}
                    alt={file.name}
                    className="w-full h-full object-cover"
                />
            </div>
            <button
                type="button"
                onClick={onRemove}
                className={`absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity ${isDarkMode
                    ? "bg-red-900 text-white hover:bg-red-800"
                    : "bg-red-500 text-white hover:bg-red-600"
                    }`}
                title="削除"
            >
                ×
            </button>
            <div
                className={`text-xs mt-1 truncate ${isDarkMode ? "text-[#808080]" : "text-[#9B9A97]"
                    }`}
            >
                {file.name}
            </div>
        </div>
    );
}
