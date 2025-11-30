// Data Model based on User Request

// 1. Sessions Collection
export interface Session {
    sessionId: string;           // UUID
    userId: string;              // Owner ID
    title: string;               // Chat title
    createdAt: string;           // ISO 8601
    updatedAt: string;           // ISO 8601
    summary?: string;            // Optional summary
    status: 'active' | 'archived';

    // In a real DB, these would be sub-collections. 
    // For local state, we keep them nested or linked.
    messages: Message[];
    threads: Thread[]; // Flattened list of threads for this session
}

// 2. Messages Sub-collection (Main Stream)
export interface Message {
    messageId: string;
    role: 'user' | 'model';
    createdAt: string;

    // Raw Markdown
    contentRaw: string;

    // Parsed Blocks
    blocks: Block[];
}

// Block Field (inside Message)
export interface Block {
    blockId: string;        // Immutable UUID
    type: BlockType;        // heading, paragraph, code, list, etc.
    content: string;        // Display text
    startIndex: number;     // Start index in contentRaw
    endIndex: number;       // End index in contentRaw
    hasThread: boolean;     // True if a thread exists for this block

    // Optional metadata for UI rendering
    level?: number;         // For headings
    language?: string;      // For code blocks
}

export type BlockType = 'section' | 'heading' | 'paragraph' | 'code' | 'list' | 'other';

// 3. Threads Sub-collection (Deep Dive)
export interface Thread {
    threadId: string;
    parentMessageId: string;
    parentBlockId: string;      // The specific block being discussed
    createdAt: string;
    topicSummary?: string;      // Summary for tree view

    replies: ThreadReply[];
}

export interface ThreadReply {
    replyId: string;
    role: 'user' | 'model';
    content: string;
    createdAt: string;
}
