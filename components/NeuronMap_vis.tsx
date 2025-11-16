"use client";

import { useEffect, useRef, useState } from "react";
import { Network } from "vis-network";
import { Data, Node, Edge, Options } from "vis-network/standalone";
import { WordRelations } from "@/lib/gemini";

interface GraphNode {
  id: string;
  word: string;
  meaning?: string;
  type?: "synonym" | "antonym" | "related";
  captured?: boolean;
  depth?: number;
  label: string;
  x?: number;
  y?: number;
  fixed?: boolean;
  opacity?: number;
  scale?: number;
  createdAt?: number;
}

interface GraphLink {
  from: string;
  to: string;
  opacity?: number;
  createdAt?: number;
}

interface NeuronMapProps {
  centerWord: string;
  relations: WordRelations;
  capturedWords: Set<string>;
  onNodeClick: (word: string) => void;
  onNodeDoubleClick?: (word: string) => void;
  onNodeCapture: (word: string) => void;
  onNodeUncapture?: (word: string) => void;
  onExploreNode?: (word: string) => Promise<WordRelations | null>;
}

export default function NeuronMap({
  centerWord,
  relations,
  capturedWords,
  onNodeClick,
  onNodeDoubleClick,
  onNodeCapture,
  onNodeUncapture,
  onExploreNode,
}: NeuronMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);
  const hasInitialZoomedRef = useRef<boolean>(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [nodePosition, setNodePosition] = useState<{ x: number; y: number } | null>(null);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastClickTimeRef = useRef<number>(0);
  const lastClickedNodeRef = useRef<string | null>(null);

  // リンクが存在するかチェックする関数
  const linkExists = (edges: GraphLink[], fromId: string, toId: string): boolean => {
    return edges.some((edge) => {
      return (edge.from === fromId && edge.to === toId) ||
             (edge.from === toId && edge.to === fromId);
    });
  };

  // 孤立リンク（存在しないノードを参照するリンク）を削除する関数
  const removeOrphanLinks = (nodes: GraphNode[], edges: GraphLink[]): GraphLink[] => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    return edges.filter((edge) => {
      return nodeIds.has(edge.from) && nodeIds.has(edge.to);
    });
  };

  // ノードのスタイルを取得
  const getNodeStyle = (node: GraphNode) => {
    const isCenter = node.id === centerWord;
    const fontSize = isCenter ? 16 : 14;
    const padding = 8;
    const textWidth = node.word.length * fontSize * 1.0;
    const width = textWidth + padding * 2;
    const height = fontSize + padding * 2;

    // 階層に応じた色
    let backgroundColor = "#4285F4"; // デフォルト（青）
    let borderColor = "#1A73E8";
    
    if (node.depth === 0) {
      backgroundColor = "#4285F4"; // 青
      borderColor = "#1A73E8";
    } else if (node.depth === 1) {
      backgroundColor = "#34A853"; // 緑
      borderColor = "#137333";
    } else if (node.depth === 2) {
      backgroundColor = "#FBBC05"; // 黄
      borderColor = "#F9AB00";
    } else if (node.depth && node.depth >= 3) {
      backgroundColor = "#EA4335"; // 赤
      borderColor = "#C5221F";
    }

    // キャプチャ済みの場合は金色
    if (node.captured) {
      backgroundColor = "#F59E0B";
      borderColor = "#D97706";
    }

    return {
      width,
      height,
      fontSize,
      backgroundColor,
      borderColor,
      borderWidth: node.captured ? 2 : 1,
    };
  };

  // グラフデータを生成
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphLink[] }>({
    nodes: [],
    edges: [],
  });

  // キャプチャ状態の更新
  useEffect(() => {
    setGraphData((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) => ({
        ...node,
        captured: capturedWords.has(node.id),
      })),
    }));
  }, [capturedWords]);

  // 新しい検索結果が来た場合にグラフデータを生成
  const lastProcessedWordRef = useRef<string>("");
  const lastProcessedRelationsRef = useRef<WordRelations | null>(null);
  useEffect(() => {
    if (!centerWord || !relations) {
      return;
    }

    // 同じ単語とrelationsの組み合わせを連続して処理しない（無限ループを防ぐ）
    if (lastProcessedWordRef.current === centerWord && lastProcessedRelationsRef.current === relations) {
      return;
    }
    lastProcessedWordRef.current = centerWord;
    lastProcessedRelationsRef.current = relations;

    setGraphData((prev) => {
      const existingNodeIds = new Set(prev.nodes.map((n) => n.id));
      const centerNodes = prev.nodes.filter((n) => n.fixed === true);
      
      // 既存の中心ノードがある場合、それを更新
      if (centerNodes.length > 0 && centerNodes.some((n) => n.id === centerWord)) {
        const newEdges: GraphLink[] = [];
        relations.relatedWords.slice(0, 5).forEach((relatedWord) => {
          if (!linkExists(prev.edges, centerWord, relatedWord.word)) {
            newEdges.push({
              from: centerWord,
              to: relatedWord.word,
            });
          }
        });

        const updatedEdges = [...prev.edges, ...newEdges];
        const cleanedEdges = removeOrphanLinks(prev.nodes, updatedEdges);

        return {
          nodes: prev.nodes.map((node) =>
            node.id === centerWord
              ? { ...node, meaning: relations.meaning, captured: capturedWords.has(centerWord) }
              : node
          ),
          edges: cleanedEdges,
        };
      } else {
        // 新しい中心ノードを作成（既存の中心ノードを削除）
        const nodesWithoutCenters = prev.nodes.filter((n) => !n.fixed);
        const oldCenterNodeIds = new Set(centerNodes.map((n) => n.id));
        const edgesWithoutCenters = prev.edges.filter((edge) => {
          return !oldCenterNodeIds.has(edge.from) && !oldCenterNodeIds.has(edge.to);
        });

        const centerNode: GraphNode = {
          id: centerWord,
          word: centerWord,
          label: centerWord,
          meaning: relations.meaning,
          captured: capturedWords.has(centerWord),
          depth: 0,
          fixed: true,
          x: 0,
          y: 0,
        };

        const newNodes: GraphNode[] = [centerNode];
        const newEdges: GraphLink[] = [];

        relations.relatedWords.slice(0, 5).forEach((relatedWord, index) => {
          if (existingNodeIds.has(relatedWord.word)) {
            if (!linkExists(edgesWithoutCenters, centerWord, relatedWord.word)) {
              newEdges.push({
                from: centerWord,
                to: relatedWord.word,
              });
            }
            return;
          }

          const angle = (index * 2 * Math.PI) / 5 - Math.PI / 2;
          const radius = 500;
          newNodes.push({
            id: relatedWord.word,
            word: relatedWord.word,
            label: relatedWord.word,
            meaning: relatedWord.meaning,
            type: relatedWord.type,
            captured: capturedWords.has(relatedWord.word),
            depth: 1,
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
          });

          newEdges.push({
            from: centerWord,
            to: relatedWord.word,
          });
        });

        const allNodes = [...nodesWithoutCenters, ...newNodes];
        const allEdges = [...edgesWithoutCenters, ...newEdges];
        const cleanedEdges = removeOrphanLinks(allNodes, allEdges);

        return {
          nodes: allNodes,
          edges: cleanedEdges,
        };
      }
    });
    
    hasInitialZoomedRef.current = false;
  }, [centerWord, relations, capturedWords]);

  // vis-networkの初期化と更新
  useEffect(() => {
    if (!containerRef.current || graphData.nodes.length === 0) {
      return;
    }

    const nodes: Node[] = graphData.nodes.map((node) => {
      const style = getNodeStyle(node);
      return {
        id: node.id,
        label: node.label,
        x: node.x,
        y: node.y,
        fixed: node.fixed,
        shape: "box",
        width: style.width,
        height: style.height,
        color: {
          background: style.backgroundColor,
          border: style.borderColor,
          highlight: {
            background: style.backgroundColor,
            border: style.borderColor,
          },
        },
        font: {
          size: style.fontSize,
          color: "#000000",
        },
        borderWidth: style.borderWidth,
      };
    });

    const edges: Edge[] = graphData.edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      color: {
        color: edge.opacity !== undefined 
          ? `rgba(107, 114, 128, ${0.3 * edge.opacity})`
          : "rgba(107, 114, 128, 0.3)",
        highlight: "rgba(107, 114, 128, 0.5)",
      },
      width: 2,
    }));

    const data: Data = { nodes, edges };

    const options: Options = {
      physics: {
        enabled: true,
        stabilization: {
          enabled: true,
          iterations: 200,
        },
        barnesHut: {
          gravitationalConstant: -50000, // 反発力（負の値で反発、大きく設定）
          centralGravity: 0.1,
          springLength: 500, // リンク距離
          springConstant: 0.04, // リンク強度
          damping: 0.09,
        },
      },
      interaction: {
        dragNodes: true,
        dragView: true,
        zoomView: true,
      },
    };

    if (!networkRef.current) {
      // 初回のみネットワークを作成
      const network = new Network(containerRef.current, data, options);

      // イベントハンドラー
      network.on("click", (params) => {
        // 既存のタイマーをクリア
        if (clickTimeoutRef.current) {
          clearTimeout(clickTimeoutRef.current);
          clickTimeoutRef.current = null;
        }

        if (params.nodes.length > 0) {
          const nodeId = params.nodes[0] as string;
          const currentTime = Date.now();
          lastClickTimeRef.current = currentTime;
          lastClickedNodeRef.current = nodeId;

          clickTimeoutRef.current = setTimeout(() => {
            if (lastClickTimeRef.current === currentTime && lastClickedNodeRef.current === nodeId) {
              const node = graphData.nodes.find((n) => n.id === nodeId);
              if (node) {
                setSelectedNode(node);
                if (params.event) {
                  const event = params.event as MouseEvent;
                  if (containerRef.current) {
                    const rect = containerRef.current.getBoundingClientRect();
                    setNodePosition({ 
                      x: event.clientX - rect.left, 
                      y: event.clientY - rect.top 
                    });
                  }
                }
                onNodeClick(nodeId);
              }
            }
            clickTimeoutRef.current = null;
          }, 200);
        } else {
          setSelectedNode(null);
          setNodePosition(null);
        }
      });

      network.on("doubleClick", (params) => {
        if (params.nodes.length > 0 && onNodeDoubleClick) {
          const nodeId = params.nodes[0] as string;
          onNodeDoubleClick(nodeId);
        }
      });

      // stabilizationEndイベントは型定義に含まれていないため、型アサーションを使用
      (network.on as any)("stabilizationEnd", () => {
        if (!hasInitialZoomedRef.current && networkRef.current) {
          networkRef.current.fit({
            animation: {
              duration: 400,
              easingFunction: "easeInOutQuad",
            },
          });
          hasInitialZoomedRef.current = true;
        }
      });

      networkRef.current = network;
    } else {
      // 既存のネットワークを更新
      networkRef.current.setData(data);
    }

    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
    };
  }, [graphData, onNodeClick, onNodeDoubleClick]);

  const handleCapture = () => {
    if (selectedNode) {
      onNodeCapture(selectedNode.id);
      setSelectedNode(null);
      setNodePosition(null);
    }
  };

  const handleUncapture = () => {
    if (selectedNode && onNodeUncapture) {
      onNodeUncapture(selectedNode.id);
      setSelectedNode(null);
      setNodePosition(null);
    }
  };

  const handleNodeExpand = async (nodeId: string) => {
    if (!onExploreNode) return;

    const node = graphData.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    try {
      const newRelations = await onExploreNode(nodeId);
      if (!newRelations) return;

      setGraphData((prev) => {
        const existingNodeIds = new Set(prev.nodes.map((n) => n.id));
        const exploreNode = prev.nodes.find((n) => n.id === nodeId);

        if (!exploreNode || exploreNode.x === undefined || exploreNode.y === undefined) {
          return prev;
        }

        const newNodes: GraphNode[] = [];
        const newEdges: GraphLink[] = [];
        const limitedRelatedWords = newRelations.relatedWords.slice(0, 5);
        const starRadius = 500;
        const parentDepth = exploreNode.depth ?? 0;
        const newDepth = parentDepth + 1;

        limitedRelatedWords.forEach((relatedWord, index) => {
          if (existingNodeIds.has(relatedWord.word)) {
            // リンクが存在しない場合は追加
            if (!linkExists(prev.edges, nodeId, relatedWord.word)) {
              newEdges.push({
                from: nodeId,
                to: relatedWord.word,
              });
            }
            return;
          }

          const angle = (index * 2 * Math.PI) / limitedRelatedWords.length - Math.PI / 2;
          newNodes.push({
            id: relatedWord.word,
            word: relatedWord.word,
            label: relatedWord.word,
            meaning: relatedWord.meaning,
            type: relatedWord.type,
            captured: capturedWords.has(relatedWord.word),
            depth: newDepth,
            x: exploreNode.x! + Math.cos(angle) * starRadius,
            y: exploreNode.y! + Math.sin(angle) * starRadius,
          });

          newEdges.push({
            from: nodeId,
            to: relatedWord.word,
          });
        });

        const allNodes = [...prev.nodes, ...newNodes];
        const allEdges = [...prev.edges, ...newEdges];
        const cleanedEdges = removeOrphanLinks(allNodes, allEdges);

        return {
          nodes: allNodes,
          edges: cleanedEdges,
        };
      });
    } catch (error) {
      console.error("Error exploring node:", error);
    }
  };

  return (
    <div className="w-full h-full relative">
      <div ref={containerRef} className="w-full h-full" />
      
      {/* ノード情報オーバーレイ */}
      {selectedNode && nodePosition && (
        <div
          className="absolute z-50 bg-white rounded-lg shadow-xl border-2 border-gray-300 p-4 min-w-[280px] max-w-[320px]"
          style={{
            left: `${nodePosition.x}px`,
            top: `${nodePosition.y + 40}px`,
            transform: 'translateX(-50%)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3">
            <h3 className="text-xl font-bold mb-2">{selectedNode.word}</h3>
            {selectedNode.meaning && (
              <p className="text-gray-700 text-sm leading-relaxed">{selectedNode.meaning}</p>
            )}
          </div>
          
          <div className="flex flex-col gap-2">
            {onExploreNode && selectedNode && (
              <button
                onClick={() => {
                  handleNodeExpand(selectedNode.id);
                  setSelectedNode(null);
                  setNodePosition(null);
                }}
                className="w-full py-2 px-3 rounded-lg font-semibold text-sm transition-all bg-green-500 text-white hover:bg-green-600 flex items-center justify-center gap-2"
              >
                <span className="text-lg">🌱</span>
                <span>マップ拡張</span>
              </button>
            )}
            <div className="flex gap-2">
              {selectedNode.captured && onNodeUncapture ? (
                <button
                  onClick={handleUncapture}
                  className="flex-1 py-2 px-3 rounded-lg font-semibold text-sm transition-all bg-yellow-50 border-2 border-yellow-400 text-yellow-700 hover:bg-yellow-100 flex items-center justify-center gap-2"
                >
                  <span className="text-lg">★</span>
                  <span>キャプチャ解除</span>
                </button>
              ) : (
                <button
                  onClick={handleCapture}
                  className="flex-1 py-2 px-3 rounded-lg font-semibold text-sm transition-all bg-blue-500 text-white hover:bg-blue-600 flex items-center justify-center gap-2"
                >
                  <span className="text-lg">☆</span>
                  <span>キャプチャ</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

