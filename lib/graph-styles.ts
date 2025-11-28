import { GraphNode } from "@/types/graph";

export const getNodeStyle = (node: GraphNode, centerWord: string, isDarkMode: boolean) => {
    const isCenter = node.id === centerWord;
    const nodeType = node.type || "word";

    // Notion-like sizing
    // Base size for normal nodes, slightly larger for center
    const fontSize = isCenter ? 24 : 16;
    const padding = isCenter ? 24 : 16;

    // Calculate width based on text length roughly
    // This is an approximation since we don't have canvas context here
    const charWidth = fontSize * 0.6;
    const textWidth = node.title.length * charWidth;
    const width = Math.max(textWidth + padding * 3, isCenter ? 160 : 120);
    const height = fontSize + padding * 2;

    // Node Type Color Palette
    // Light Mode (Futuristic & Clean)
    const lightColors = {
        memo: {
            bg: "#F0F9FF", // Light Blue
            border: "#BAE6FD",
            text: "#0369A1",
        },
        chat: {
            bg: "#F5F3FF", // Light Purple
            border: "#DDD6FE",
            text: "#7C3AED",
        },
        section: {
            bg: "#F8FAFC", // Slate 50
            border: "#E2E8F0",
            text: "#475569",
        },
        word: {
            bg: "#FFFFFF", // White
            border: "#E2E8F0", // Slate 200
            text: "#1E293B", // Slate 800
        },
        center: {
            bg: "#EFF6FF", // Blue 50
            border: "#BFDBFE",
            text: "#1E40AF",
        },
        captured: {
            bg: "#F1F5F9", // Slate 100
            border: "#CBD5E1",
            text: "#64748B",
        },
        question: {
            bg: "#FFF7ED", // Orange 50
            border: "#FFEDD5",
            text: "#C2410C",
        },
    };

    // Dark Mode (Deep Space & Neon)
    const darkColors = {
        memo: {
            bg: "#0C4A6E", // Sky 900
            border: "#0EA5E9", // Sky 500 (Neon)
            text: "#E0F2FE",
        },
        chat: {
            bg: "#4C1D95", // Violet 900
            border: "#8B5CF6", // Violet 500 (Neon)
            text: "#EDE9FE",
        },
        section: {
            bg: "#1E293B", // Slate 800
            border: "#475569",
            text: "#CBD5E1",
        },
        word: {
            bg: "#0F172A", // Slate 900
            border: "#334155", // Slate 700
            text: "#F8FAFC",
        },
        center: {
            bg: "#1E3A8A", // Blue 900
            border: "#3B82F6", // Blue 500 (Neon)
            text: "#DBEAFE",
        },
        captured: {
            bg: "#334155", // Slate 700
            border: "#64748B",
            text: "#E2E8F0",
        },
        question: {
            bg: "#7C2D12", // Orange 900
            border: "#F97316", // Orange 500 (Neon)
            text: "#FFEDD5",
        },
    };

    const colors = isDarkMode ? darkColors : lightColors;
    let style;

    // Priority: center > captured > node type
    if (isCenter) {
        style = colors.center;
    } else if (node.captured) {
        style = colors.captured;
    } else {
        // Use node type color
        // Use node type color
        // @ts-ignore - Dynamic access
        style = colors[nodeType] || colors.word;
    }

    return {
        width,
        height,
        fontSize,
        gradientStart: style.bg,
        gradientEnd: style.bg, // Flat color for minimal look
        borderColor: style.border,
        shadowColor: isDarkMode ? style.border : "rgba(0, 0, 0, 0.05)", // Neon glow in dark mode
        borderWidth: isCenter ? 0 : 1, // No border for center node for cleaner look
        borderRadius: 24, // "Pebble" shape (more rounded)
        textColor: style.text,
    };
};
