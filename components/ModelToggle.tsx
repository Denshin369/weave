import React from 'react';
import { Zap, Sparkles } from 'lucide-react';

export type GeminiModel = "gemini-2.5-flash" | "gemini-2.5-pro";

interface ModelToggleProps {
    model: string;
    onChange: (model: string) => void;
    className?: string;
    disabled?: boolean;
}

export const ModelToggle: React.FC<ModelToggleProps> = ({ model, onChange, className = "", disabled = false }) => {
    return (
        <div className={`flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-lg backdrop-blur-sm ${className}`}>
            <button
                type="button"
                onClick={() => onChange("gemini-2.5-flash")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 ${model === "gemini-2.5-flash"
                    ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-sm glow-text"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                    }`}
            >
                <Zap size={12} className={model === "gemini-2.5-flash" ? "fill-current" : ""} />
                Flash
            </button>
            <button
                type="button"
                onClick={() => !disabled && onChange("gemini-2.5-pro")}
                disabled={disabled}
                title={disabled ? "カスタムキーが必要です" : ""}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 ${disabled
                    ? "opacity-50 cursor-not-allowed text-gray-400 dark:text-gray-600"
                    : model === "gemini-2.5-pro"
                        ? "bg-white dark:bg-purple-600 text-purple-600 dark:text-white shadow-sm glow-text"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                    }`}
            >
                <Sparkles size={12} className={model === "gemini-2.5-pro" ? "fill-current" : ""} />
                Pro
            </button>
        </div>
    );
};
