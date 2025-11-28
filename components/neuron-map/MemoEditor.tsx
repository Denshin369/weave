import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { useEffect } from 'react';

interface MemoEditorProps {
    title: string;
    content: string;
    onTitleChange: (title: string) => void;
    onContentChange: (content: string) => void;
    isDarkMode: boolean;
    placeholder?: string;
    readOnly?: boolean;
}

export function MemoEditor({
    title,
    content,
    onTitleChange,
    onContentChange,
    isDarkMode,
    placeholder = "メモを入力...",
    readOnly = false,
}: MemoEditorProps) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: {
                    levels: [1, 2, 3],
                },
            }),
            Placeholder.configure({
                placeholder,
            }),
        ],
        content,
        editable: !readOnly,
        onUpdate: ({ editor }) => {
            onContentChange(editor.getHTML());
        },
    });

    useEffect(() => {
        if (editor && content !== editor.getHTML()) {
            editor.commands.setContent(content);
        }
    }, [content, editor]);

    if (!editor) {
        return null;
    }

    return (
        <div className="space-y-3">
            {/* Title Input */}
            <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="タイトル"
                readOnly={readOnly}
                className={`w-full text-2xl font-bold border-none outline-none bg-transparent ${isDarkMode ? "text-[#EBEBEB] placeholder:text-[#5A5A5A]" : "text-[#37352F] placeholder:text-[#9B9A97]"
                    }`}
            />

            {/* Content Editor */}
            <div
                className={`memo-editor prose prose-sm max-w-none ${isDarkMode ? "prose-invert" : ""
                    }`}
            >
                <EditorContent editor={editor} />
            </div>

            {/* Toolbar */}
            {!readOnly && (
                <div className={`flex gap-1 border-t pt-2 ${isDarkMode ? "border-[#3F3F3F]" : "border-[#E0E0E0]"
                    }`}>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleBold().run()}
                        active={editor.isActive('bold')}
                        isDarkMode={isDarkMode}
                        title="太字"
                    >
                        <strong>B</strong>
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleItalic().run()}
                        active={editor.isActive('italic')}
                        isDarkMode={isDarkMode}
                        title="斜体"
                    >
                        <em>I</em>
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                        active={editor.isActive('heading', { level: 1 })}
                        isDarkMode={isDarkMode}
                        title="見出し1"
                    >
                        H1
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                        active={editor.isActive('heading', { level: 2 })}
                        isDarkMode={isDarkMode}
                        title="見出し2"
                    >
                        H2
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleBulletList().run()}
                        active={editor.isActive('bulletList')}
                        isDarkMode={isDarkMode}
                        title="箇条書き"
                    >
                        •
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => editor.chain().focus().toggleOrderedList().run()}
                        active={editor.isActive('orderedList')}
                        isDarkMode={isDarkMode}
                        title="番号付きリスト"
                    >
                        1.
                    </ToolbarButton>
                </div>
            )}
        </div>
    );
}

// Toolbar Button Component
interface ToolbarButtonProps {
    onClick: () => void;
    active: boolean;
    isDarkMode: boolean;
    title: string;
    children: React.ReactNode;
}

function ToolbarButton({ onClick, active, isDarkMode, title, children }: ToolbarButtonProps) {
    return (
        <button
            onClick={onClick}
            title={title}
            className={`px-2 py-1 rounded text-sm transition-colors ${active
                    ? isDarkMode
                        ? "bg-[#474747] text-[#EBEBEB]"
                        : "bg-[#E0E0E0] text-[#37352F]"
                    : isDarkMode
                        ? "hover:bg-[#3F3F3F] text-[#A0A0A0]"
                        : "hover:bg-[#F7F7F5] text-[#787774]"
                }`}
        >
            {children}
        </button>
    );
}
