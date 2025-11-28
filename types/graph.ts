export interface GraphNode {
  id: string;
  title: string; // Previously 'word'
  type: "memo" | "chat" | "word" | "section" | "question"; // 'word' kept for legacy/compatibility
  content?: string; // Full memo content or chat summary
  summary?: string; // Short summary for display
  tags?: string[];
  timestamp?: number; // Creation timestamp
  captured?: boolean;
  depth?: number;
  label: string;
  x?: number;
  y?: number;
  fixed?: boolean;
  opacity?: number;
  scale?: number;
  createdAt?: number;
  updatedAt?: number;
  parentQuestion?: string; // The question this section belongs to
  sectionId?: string;      // Section ID
  collapsed?: boolean;     // Whether the node's children are hidden
  images?: Array<{         // Attached images
    base64: string;
    mimeType: string;
  }>;
  index?: number;          // Section index for numbering
}

export interface GraphLink {
  from: string;
  to: string;
  relationType?: "回答セクション" | "関連質問" | string;
  type?: "manual" | "auto" | "chat-context"; // Link origin
  opacity?: number;
  createdAt?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphLink[];
  centerWord?: string;
  updatedAt: Date;
}

export interface SavedMap {
  id: string;
  name: string;
  nodes: GraphNode[];
  edges: GraphLink[];
  centerWord?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  role: "user" | "model";
  content: string;
  timestamp: number;
  images?: Array<{
    base64: string;
    mimeType: string;
  }>;
}

export interface Chat {
  id: string;
  userId: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}
