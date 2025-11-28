"use client";

import { useState, useImperativeHandle, forwardRef } from "react";
import { AnswerSections } from "@/lib/gemini";
import { GraphNode, GraphLink } from "@/types/graph";
import { useGraphData } from "@/hooks/useGraphData";
import NeuronMap2D from "./NeuronMap2D";
// import NeuronMap3D from "./NeuronMap3D"; // 3D mode removed
import NodeInfoOverlay from "./NodeInfoOverlay";
import { AnimatePresence } from "framer-motion";

export interface NeuronMapRef {
    getCurrentGraphData: () => { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string } | null;
    addNode: (newNode: Partial<GraphNode>, linkFrom?: string) => void;
    updateNode: (nodeId: string, updates: Partial<GraphNode>) => void;
    removeNode: (nodeId: string) => void;
}

interface NeuronMapProps {
    centerWord: string;
    answerSections: AnswerSections | null | undefined;
    onNodeClick: (word: string) => void;
    onExploreNode?: (question: string) => Promise<AnswerSections | null>;
    isDarkMode?: boolean;
    initialGraphData?: { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string };
    onSaveMap?: () => void;
    isSaving?: boolean;
    onCreateMemo?: (title: string, content: string) => void;
    onUpdateNode?: (nodeId: string, updates: any) => void;
}

const NeuronMapContainer = forwardRef<NeuronMapRef, NeuronMapProps>(({
    centerWord,
    answerSections,
    onNodeClick,
    onExploreNode,
    isDarkMode = true,
    initialGraphData,
    onSaveMap,
    isSaving,
    onCreateMemo,
    onUpdateNode: propsOnUpdateNode,
}, ref) => {
    const { graphData, setGraphData, addAnswerSections, addNode, updateNode, removeNode, toggleNodeCollapse } = useGraphData({
        centerWord,
        answerSections: answerSections || null,
        initialGraphData,
    });

    // 3Dモードの状態をlocalStorageから復元
    // const [is3DMode, setIs3DMode] = useState<boolean>(() => {
    //     if (typeof window !== 'undefined') {
    //         const saved = localStorage.getItem('neuronMap_3DMode');
    //         return saved === 'true';
    //     }
    //     return false;
    // });

    // const handle3DModeToggle = () => {
    //     const newMode = !is3DMode;
    //     setIs3DMode(newMode);
    //     if (typeof window !== 'undefined') {
    //         localStorage.setItem('neuronMap_3DMode', String(newMode));
    //     }
    // };

    const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
    const [nodePosition, setNodePosition] = useState<{ x: number; y: number } | null>(null);

    const handleNodeSelect = (nodeId: string | null, position: { x: number; y: number } | null) => {
        if (!nodeId) {
            setSelectedNode(null);
            setNodePosition(null);
            return;
        }

        // Toggle off if clicking the same node
        if (selectedNode && selectedNode.id === nodeId) {
            setSelectedNode(null);
            setNodePosition(null);
            return;
        }

        const node = graphData.nodes.find((n) => n.id === nodeId);
        if (node) {
            setSelectedNode(node);
            setNodePosition(position);
            onNodeClick(nodeId);
        }
    };

    const handleUpdateMeaning = async (word: string, meaning: string) => {
        // Firebaseに保存
        const { updateWordMeaning } = await import("@/lib/cache");
        await updateWordMeaning(word, meaning);

        // ノードを更新
        const node = graphData.nodes.find(n => n.id === word || n.title === word);
        if (node) {
            updateNode(node.id, { content: meaning });
        }

        // 選択中のノードも更新
        setSelectedNode((prev) =>
            prev && (prev.id === word || prev.title === word) ? { ...prev, content: meaning } : prev
        );
    };

    const handleExploreFromOverlay = onExploreNode ? async (question: string) => {
        // selectedNode.id is the source node ID
        if (selectedNode) {
            const newAnswerSections = await onExploreNode(question);
            if (newAnswerSections) {
                addAnswerSections(selectedNode.id, newAnswerSections);
            }
        }
    } : undefined;

    useImperativeHandle(ref, () => ({
        getCurrentGraphData: () => {
            if (graphData.nodes.length === 0) return null;
            return {
                nodes: graphData.nodes,
                edges: graphData.edges,
                centerWord,
            };
        },
        addNode: (newNode: any, linkFrom?: string) => {
            addNode(newNode, linkFrom);
        },
        updateNode: (nodeId: string, updates: any) => {
            updateNode(nodeId, updates);
        },
        removeNode: (nodeId: string) => {
            removeNode(nodeId);
        },
    }), [graphData, centerWord, addNode, updateNode, removeNode]);

    // Check if selected node has children
    const hasChildren = selectedNode ? graphData.edges.some(edge => edge.from === selectedNode.id) : false;

    return (
        <div
            className={`relative w-full h-full transition-colors duration-300 ${isDarkMode ? "bg-[#191919]" : "bg-white"
                }`}
            onClick={() => handleNodeSelect(null, null)}
        >
            {/* 2D/3D Toggle Button - REMOVED */}
            {/* <div className="absolute top-20 right-4 z-10">
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        handle3DModeToggle();
                    }}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all border ${isDarkMode
                        ? "border-[#373737] text-[#EBEBEB] hover:bg-[#2F2F2F]"
                        : "border-[#E0E0E0] text-[#37352F] hover:bg-[#F7F7F5]"
                        }`}
                >
                    {is3DMode ? "Switch to 2D" : "Switch to 3D"}
                </button>
            </div> */}

            {/* Tools - REMOVED */}
            {/* <div className="absolute bottom-8 right-8 flex flex-col gap-3 z-10">
                {onCreateMemo && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            const title = prompt("Memo Title:");
                            if (title) {
                                const content = prompt("Memo Content:");
                                onCreateMemo(title, content || "");
                            }
                        }}
                        className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all border ${isDarkMode
                            ? "bg-[#191919] border-[#373737] text-[#EBEBEB] hover:bg-[#2F2F2F]"
                            : "bg-white border-[#E0E0E0] text-[#37352F] hover:bg-[#F7F7F5]"
                            }`}
                        title="Add Memo"
                    >
                        <span className="text-xl">📝</span>
                    </button>
                )}
                {onSaveMap && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onSaveMap();
                        }}
                        disabled={isSaving}
                        className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all border ${isDarkMode
                            ? "bg-[#191919] border-[#373737] text-[#EBEBEB] hover:bg-[#2F2F2F]"
                            : "bg-white border-[#E0E0E0] text-[#37352F] hover:bg-[#F7F7F5]"
                            }`}
                        title="Save Map"
                    >
                        {isSaving ? (
                            <div className="w-5 h-5 border-2 border-t-transparent border-current rounded-full animate-spin" />
                        ) : (
                            <span className="text-xl">💾</span>
                        )}
                    </button>
                )}
            </div> */}

            {/* Always render 2D map */}
            <NeuronMap2D
                graphData={graphData}
                centerWord={centerWord}
                isDarkMode={isDarkMode}
                onNodeSelect={handleNodeSelect}
            />

            {/* Node Info Overlay */}
            <AnimatePresence>
                {selectedNode && nodePosition && (
                    <NodeInfoOverlay
                        selectedNode={selectedNode}
                        nodePosition={nodePosition}
                        isDarkMode={isDarkMode}
                        onClose={() => handleNodeSelect(null, null)}
                        onExplore={handleExploreFromOverlay}
                        onDelete={removeNode}
                        onUpdateMeaning={handleUpdateMeaning}
                        onUpdateNode={async (nodeId, updates) => {
                            updateNode(nodeId, updates);
                        }}
                        onToggleCollapse={toggleNodeCollapse}
                        hasChildren={hasChildren}
                    />
                )}
            </AnimatePresence>
        </div>
    );
});

NeuronMapContainer.displayName = "NeuronMapContainer";
export default NeuronMapContainer;
