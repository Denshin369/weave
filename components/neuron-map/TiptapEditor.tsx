"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { useEffect } from "react";

interface TiptapEditorProps {
    content: string;
    onChange: (content: string) => void;
    editable?: boolean;
    placeholder?: string;
    isDarkMode?: boolean;
}

export default function TiptapEditor({
    content,
    onChange,
    editable = true,
    placeholder = "メモを入力...",
    isDarkMode = false,
}: TiptapEditorProps) {
    const editor = useEditor({
        extensions: [
            StarterKit,
            Placeholder.configure({
                placeholder,
            }),
        ],
        content,
        editable,
        onUpdate: ({ editor }) => {
            onChange(editor.getHTML());
        },
        editorProps: {
            attributes: {
                class: `prose prose-sm max-w-none focus:outline-none min-h-[100px] ${isDarkMode ? "prose-invert text-[#EBEBEB]" : "text-[#37352F]"
                    }`,
            },
        },
    });

    // 外部からのcontent変更を反映
    useEffect(() => {
        if (editor && content !== editor.getHTML()) {
            // カーソル位置を保持しつつ更新するのは難しいため、
            // 編集中の更新は避けるか、単純にsetContentする
            // ここでは簡易的に、内容が大きく異なるときだけ更新する
            if (editor.getText() === "" && content === "") return;
            // 编集中は更新しないように制御が必要だが、
            // 今回は保存時のみ親から再レンダリングされる想定であれば
            // このuseEffectは初期表示用として機能する
        }
    }, [content, editor]);

    useEffect(() => {
        if (editor) {
            editor.setEditable(editable);
        }
    }, [editable, editor]);

    if (!editor) {
        return null;
    }

    return (
        <div className={`rounded-md border p-2 ${isDarkMode
                ? "bg-[#3F3F3F] border-[#505050]"
                : "bg-[#F7F7F5] border-[#E0E0E0]"
            }`}>
            {editable && (
                <div className={`flex gap-1 mb-2 pb-2 border-b ${isDarkMode ? "border-[#505050]" : "border-[#E0E0E0]"
                    }`}>
                    <button
                        onClick={() => editor.chain().focus().toggleBold().run()}
                        className={`p-1 rounded text-xs font-bold ${editor.isActive("bold")
                                ? isDarkMode ? "bg-[#5A5A5A] text-white" : "bg-[#E0E0E0] text-black"
                                : isDarkMode ? "text-[#A0A0A0] hover:bg-[#474747]" : "text-[#9B9A97] hover:bg-[#E0E0E0]"
                            }`}
                        title="太字"
                    >
                        B
                    </button>
                    <button
                        onClick={() => editor.chain().focus().toggleItalic().run()}
                        className={`p-1 rounded text-xs italic ${editor.isActive("italic")
                                ? isDarkMode ? "bg-[#5A5A5A] text-white" : "bg-[#E0E0E0] text-black"
                                : isDarkMode ? "text-[#A0A0A0] hover:bg-[#474747]" : "text-[#9B9A97] hover:bg-[#E0E0E0]"
                            }`}
                        title="斜体"
                    >
                        I
                    </button>
                    <button
                        onClick={() => editor.chain().focus().toggleStrike().run()}
                        className={`p-1 rounded text-xs line-through ${editor.isActive("strike")
                                ? isDarkMode ? "bg-[#5A5A5A] text-white" : "bg-[#E0E0E0] text-black"
                                : isDarkMode ? "text-[#A0A0A0] hover:bg-[#474747]" : "text-[#9B9A97] hover:bg-[#E0E0E0]"
                            }`}
                        title="取り消し線"
                    >
                        S
                    </button>
                    <div className={`w-px mx-1 ${isDarkMode ? "bg-[#505050]" : "bg-[#E0E0E0]"}`} />
                    <button
                        onClick={() => editor.chain().focus().toggleBulletList().run()}
                        className={`p-1 rounded text-xs ${editor.isActive("bulletList")
                                ? isDarkMode ? "bg-[#5A5A5A] text-white" : "bg-[#E0E0E0] text-black"
                                : isDarkMode ? "text-[#A0A0A0] hover:bg-[#474747]" : "text-[#9B9A97] hover:bg-[#E0E0E0]"
                            }`}
                        title="箇条書き"
                    >
                        •
                    </button>
                    <button
                        onClick={() => editor.chain().focus().toggleOrderedList().run()}
                        className={`p-1 rounded text-xs ${editor.isActive("orderedList")
                                ? isDarkMode ? "bg-[#5A5A5A] text-white" : "bg-[#E0E0E0] text-black"
                                : isDarkMode ? "text-[#A0A0A0] hover:bg-[#474747]" : "text-[#9B9A97] hover:bg-[#E0E0E0]"
                            }`}
                        title="番号付きリスト"
                    >
                        1.
                    </button>
                </div>
            )}
            <EditorContent editor={editor} />
            <style jsx global>{`
        .ProseMirror p.is-editor-empty:first-child::before {
          color: ${isDarkMode ? "#808080" : "#9B9A97"};
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }
        .ProseMirror ul {
            list-style-type: disc;
            padding-left: 1.5em;
        }
        .ProseMirror ol {
            list-style-type: decimal;
            padding-left: 1.5em;
        }
      `}</style>
        </div>
    );
}
