"use client";

import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import { Network } from "vis-network";
import { Data, Node, Edge, Options } from "vis-network/standalone";
import { WordRelations } from "@/lib/gemini";
import { saveGraphData, updateWordMeaning } from "@/lib/cache";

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

export interface NeuronMapRef {
  getCurrentGraphData: () => { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string } | null;
}

interface NeuronMapProps {
  centerWord: string;
  relations: WordRelations;
  capturedWords: Set<string>;
  onNodeClick: (word: string) => void;
  onNodeCapture: (word: string) => void;
  onNodeUncapture?: (word: string) => void;
  onExploreNode?: (word: string) => Promise<WordRelations | null>;
  isDarkMode?: boolean;
  initialGraphData?: { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string };
}

const NeuronMap = forwardRef<NeuronMapRef, NeuronMapProps>(({
  centerWord,
  relations,
  capturedWords,
  onNodeClick,
  onNodeCapture,
  onNodeUncapture,
  onExploreNode,
  isDarkMode = true,
  initialGraphData,
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);
  const hasInitialZoomedRef = useRef<boolean>(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [nodePosition, setNodePosition] = useState<{ x: number; y: number } | null>(null);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastClickTimeRef = useRef<number>(0);
  const lastClickedNodeRef = useRef<string | null>(null);
  const [editingMeaning, setEditingMeaning] = useState<boolean>(false);
  const [editedMeaning, setEditedMeaning] = useState<string>("");
  const [isSavingMeaning, setIsSavingMeaning] = useState<boolean>(false);

  // リンクが存在するかチェックする関数
  const linkExists = (edges: GraphLink[], fromId: string, toId: string): boolean => {
    return edges.some((edge) => {
      return (edge.from === fromId && edge.to === toId) ||
             (edge.from === toId && edge.to === fromId);
    });
  };

  // 同じ階層のノード同士かチェックする関数
  const isSameDepth = (nodes: GraphNode[], nodeId1: string, nodeId2: string): boolean => {
    const node1 = nodes.find((n) => n.id === nodeId1);
    const node2 = nodes.find((n) => n.id === nodeId2);
    if (!node1 || !node2) return false;
    const depth1 = node1.depth ?? 0;
    const depth2 = node2.depth ?? 0;
    return depth1 === depth2;
  };

  // 孤立リンク（存在しないノードを参照するリンク）を削除する関数
  const removeOrphanLinks = (nodes: GraphNode[], edges: GraphLink[]): GraphLink[] => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    return edges.filter((edge) => {
      return nodeIds.has(edge.from) && nodeIds.has(edge.to);
    });
  };

  // 同じ階層のノード同士のリンクを削除する関数
  const removeSameDepthLinks = (nodes: GraphNode[], edges: GraphLink[]): GraphLink[] => {
    return edges.filter((edge) => {
      return !isSameDepth(nodes, edge.from, edge.to);
    });
  };

  // ノードのスタイルを取得（モダンでスタイリッシュなデザイン、サイズ2倍）
  const getNodeStyle = (node: GraphNode) => {
    const isCenter = node.id === centerWord;
    // サイズを2倍に
    const fontSize = isCenter ? 112 : 96; // 2倍: 56→112, 48→96
    const padding = 64; // 2倍: 32→64
    const textWidth = node.word.length * fontSize * 0.7;
    const width = Math.max(textWidth + padding * 2, 400); // 2倍: 200→400
    const height = fontSize + padding * 2;

    // シンプルなデザイン：単色背景とシンプルなボーダー
    if (node.captured) {
      // キャプチャ済み：目立つ金色のグラデーション
      return {
        width,
        height,
        fontSize,
        gradientStart: "#FFD700", // 鮮やかな金色
        gradientEnd: "#FFA500", // オレンジ
        borderColor: "#FF8C00", // 濃いオレンジのボーダー（より目立つ）
        shadowColor: "rgba(255, 215, 0, 0.5)", // 金色のシャドウ（より目立つ）
        borderWidth: 6, // より太いボーダー
        borderRadius: 12,
      };
    }

    // 通常ノード：シンプルな単色デザイン
    if (isDarkMode) {
      // ダークモード：ライトグレー背景にダークパープルボーダー
      return {
        width,
        height,
        fontSize,
        gradientStart: "#F3F4F6", // ライトグレー背景
        gradientEnd: "#F3F4F6", // グラデーションなし（単色）
        borderColor: "#6366F1", // ダークパープルブルーのボーダー
        shadowColor: "rgba(99, 102, 241, 0.2)", // 控えめなシャドウ
        borderWidth: 3,
        borderRadius: 12,
      };
    } else {
      // ライトモード：オフホワイト背景にダークパープルボーダー
      return {
        width,
        height,
        fontSize,
        gradientStart: "#FAFAFA", // オフホワイト背景
        gradientEnd: "#FAFAFA", // グラデーションなし（単色）
        borderColor: "#6366F1", // ダークパープルブルーのボーダー
        shadowColor: "rgba(99, 102, 241, 0.15)", // 控えめなシャドウ
        borderWidth: 3,
        borderRadius: 12,
      };
    }
  };

  // グラフデータを生成（初期データがあればそれを使用）
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphLink[] }>(() => {
    if (initialGraphData) {
      return {
        nodes: initialGraphData.nodes.map((node) => ({
          ...node,
          captured: capturedWords.has(node.id),
        })),
        edges: initialGraphData.edges,
      };
    }
    return {
      nodes: [],
      edges: [],
    };
  });
  
  // 初期グラフデータが設定されたかどうかを追跡
  const hasInitializedFromSavedData = useRef<boolean>(!!initialGraphData);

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

    // 保存されたデータから初期化した場合は、新しい検索結果で上書きしない（ユーザーが明示的に検索した場合のみ）
    if (hasInitializedFromSavedData.current && initialGraphData) {
      // ユーザーが明示的に新しい検索をした場合のみ処理
      if (lastProcessedWordRef.current === centerWord && lastProcessedRelationsRef.current === relations) {
        return;
      }
      // 新しい検索が来たので、保存されたデータからの初期化フラグをリセット
      hasInitializedFromSavedData.current = false;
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
          const existingNode = prev.nodes.find((n) => n.id === relatedWord.word);
          if (existingNode) {
            // 同じ階層のノード同士はリンクを作らない
            const existingDepth = existingNode.depth ?? 0;
            if (existingDepth !== 0 && !linkExists(prev.edges, centerWord, relatedWord.word)) {
              newEdges.push({
                from: centerWord,
                to: relatedWord.word,
              });
            }
          } else if (!linkExists(prev.edges, centerWord, relatedWord.word)) {
            // 新しいノードへのリンクは作成
            newEdges.push({
              from: centerWord,
              to: relatedWord.word,
            });
          }
        });

        const updatedEdges = [...prev.edges, ...newEdges];
        const cleanedEdges = removeOrphanLinks(prev.nodes, updatedEdges);
        // 同じ階層のノード同士のリンクを削除
        const finalEdges = removeSameDepthLinks(prev.nodes, cleanedEdges);

        return {
          nodes: prev.nodes.map((node) =>
            node.id === centerWord
              ? { ...node, meaning: relations.meaning, captured: capturedWords.has(centerWord) }
              : node
          ),
          edges: finalEdges,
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
            // 既存のノードの場合、同じ階層でない場合のみリンクを作成
            const existingNode = nodesWithoutCenters.find((n) => n.id === relatedWord.word);
            if (existingNode) {
              const existingDepth = existingNode.depth ?? 0;
              // 中心ノードはdepth 0なので、既存ノードがdepth 0でない場合のみリンクを作成
              if (existingDepth !== 0 && !linkExists(edgesWithoutCenters, centerWord, relatedWord.word)) {
                newEdges.push({
                  from: centerWord,
                  to: relatedWord.word,
                });
              }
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
        // 同じ階層のノード同士のリンクを削除
        const finalEdges = removeSameDepthLinks(allNodes, cleanedEdges);

        return {
          nodes: allNodes,
          edges: finalEdges,
        };
      }
    });
    
    hasInitialZoomedRef.current = false;
  }, [centerWord, relations, capturedWords, initialGraphData]);

  // グラフデータが変更されたときに自動保存
  const lastSavedGraphDataRef = useRef<string>("");
  useEffect(() => {
    if (graphData.nodes.length === 0) return;
    
    // 前回保存したデータと同じ場合はスキップ（無限ループを防ぐ）
    const graphDataString = JSON.stringify({
      nodes: graphData.nodes.map(({ x, y, ...node }) => node),
      edges: graphData.edges,
      centerWord,
    });
    
    if (lastSavedGraphDataRef.current === graphDataString) {
      return;
    }
    
    lastSavedGraphDataRef.current = graphDataString;
    
    // デバウンス：2秒後に保存（パフォーマンスを改善）
    const saveTimeout = setTimeout(() => {
      saveGraphData({
        nodes: graphData.nodes,
        edges: graphData.edges,
        centerWord,
      }).catch((error) => {
        console.error("Error saving graph data:", error);
      });
    }, 2000);
    
    return () => clearTimeout(saveTimeout);
  }, [graphData, centerWord]);

  // graphDataの参照を保持するためのref
  const graphDataRef = useRef(graphData);
  useEffect(() => {
    graphDataRef.current = graphData;
  }, [graphData]);

  // ref経由で現在のグラフデータを取得できるようにする
  useImperativeHandle(ref, () => ({
    getCurrentGraphData: () => {
      if (graphData.nodes.length === 0) {
        return null;
      }
      return {
        nodes: graphData.nodes,
        edges: graphData.edges,
        centerWord,
      };
    },
  }), [graphData, centerWord]);

  // vis-networkの初期化と更新
  useEffect(() => {
    if (!containerRef.current || graphData.nodes.length === 0) {
      return;
    }

    const nodes: Node[] = graphData.nodes.map((node) => {
      const style = getNodeStyle(node);
      const isCenter = node.id === centerWord;
      
      return {
        id: node.id,
        label: node.label,
        x: node.x,
        y: node.y,
        fixed: node.fixed,
        shape: "box",
        width: style.width,
        height: style.height,
        margin: { top: 40, right: 40, bottom: 40, left: 40 }, // 2倍: 20→40
        // モダンなグラデーション背景（vis-networkでは直接グラデーションは使えないため、中間色を使用）
        color: {
          background: style.gradientStart,
          border: style.borderColor,
          highlight: {
            background: style.gradientEnd,
            border: style.borderColor,
          },
          hover: {
            background: style.gradientEnd,
            border: style.borderColor,
          },
        },
        font: {
          size: style.fontSize,
          color: node.captured ? "#B45309" : "#6366F1", // キャプチャ済みは濃いオレンジ、通常はダークパープルブルー
          face: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
          weight: node.captured ? "700" : (isCenter ? "600" : "500"), // キャプチャ済みは太字
        },
        borderWidth: style.borderWidth,
        borderWidthSelected: node.captured ? style.borderWidth + 4 : style.borderWidth + 2, // キャプチャ済みは選択時により太く
        shadow: {
          enabled: true,
          color: style.shadowColor,
          size: node.captured ? (isCenter ? 20 : 15) : (isCenter ? 8 : 6), // キャプチャ済みはより大きなシャドウ
          x: node.captured ? 0 : 2,
          y: node.captured ? 4 : 2,
        },
        // 角丸を設定（vis-networkのbox shapeでは制限があるため、CSSで補完）
        shapeProperties: {
          borderRadius: style.borderRadius,
        },
      };
    });

    const edges: Edge[] = graphData.edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      color: {
        color: "rgba(99, 102, 241, 0.3)", // シンプルなダークパープルブルー
        highlight: "rgba(99, 102, 241, 0.5)", // ハイライト時は少し濃く
        hover: "rgba(99, 102, 241, 0.4)", // ホバー時は少し濃く
      },
      width: 2, // シンプルな細いリンク
      smooth: {
        enabled: true,
        type: "continuous",
        roundness: 0.3, // 控えめな曲線
      },
      dashes: false,
      shadow: {
        enabled: false, // シャドウなし（シンプルに）
      },
    }));

    const data: Data = { nodes, edges };

    const options: Options = {
      physics: {
        enabled: true,
        stabilization: {
          enabled: true,
          iterations: 50, // 反復回数を減らしてパフォーマンスを改善
          fit: true,
        },
        barnesHut: {
          gravitationalConstant: -50000, // 反発力（負の値で反発、大きく設定）
          centralGravity: 0.1,
          springLength: 500, // リンク距離
          springConstant: 0.04, // リンク強度
          damping: 0.15, // ダンピングを増やして安定性を向上
        },
      },
      interaction: {
        dragNodes: true,
        dragView: true,
        zoomView: true,
        zoomSpeed: 1.0,
        wheelSensitivity: 1.0, // 感度を上げる
        zoomMin: 0.1,
        zoomMax: 4,
        keyboard: false,
        multiselect: false,
        selectConnectedEdges: false,
      },
      configure: {
        enabled: false,
      },
      // 背景を透明にして親要素のグラデーションが見えるように
      nodes: {
        font: {
          color: "#ffffff",
        },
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

          // クリック位置を先に取得
          let clickX = 0;
          let clickY = 0;
          
          if (params.event && (params.event as any).srcEvent) {
            const event = (params.event as any).srcEvent as MouseEvent;
            clickX = event.clientX;
            clickY = event.clientY;
          } else if ((params as any).pointer) {
            const pointer = (params as any).pointer;
            clickX = pointer.DOM.x;
            clickY = pointer.DOM.y;
          }

          clickTimeoutRef.current = setTimeout(() => {
            if (lastClickTimeRef.current === currentTime && lastClickedNodeRef.current === nodeId) {
              // 最新のgraphDataからノードを取得（refを使用）
              const node = graphDataRef.current.nodes.find((n) => n.id === nodeId);
              if (node) {
                setSelectedNode(node);
                
                if (containerRef.current) {
                  const rect = containerRef.current.getBoundingClientRect();
                  setNodePosition({ 
                    x: clickX - rect.left, 
                    y: clickY - rect.top 
                  });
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

      network.on("stabilizationIterationsDone", () => {
        if (!hasInitialZoomedRef.current && networkRef.current) {
          // アニメーションを無効化してパフォーマンスを改善
          networkRef.current.fit({
            animation: false,
          });
          hasInitialZoomedRef.current = true;
        }
        
        // キャプチャ済みノードにクラスを追加
        updateCapturedNodeClasses();
      });

      networkRef.current = network;
    } else {
      // 既存のネットワークを更新（最適化：物理シミュレーションを一時的に無効化）
      networkRef.current.setOptions({ physics: { enabled: false } });
      networkRef.current.setData(data);
      
      // データ更新後、物理シミュレーションを再有効化
      setTimeout(() => {
        if (networkRef.current) {
          networkRef.current.setOptions({ physics: { enabled: true } });
        }
      }, 50);
      
      // データ更新後、キャプチャ済みノードにクラスを追加
      setTimeout(() => {
        updateCapturedNodeClasses();
      }, 100);
    }
    
    // キャプチャ済みノードのDOM要素にクラスを追加する関数
    const updateCapturedNodeClasses = () => {
      if (!containerRef.current || !networkRef.current) return;
      
      const capturedNodeIds = new Set(
        graphData.nodes
          .filter((node) => node.captured)
          .map((node) => node.id)
      );
      
      // vis-networkのDOM要素からノード要素を取得
      // vis-networkでは、ノードは`.vis-node`クラスと`[id*="node-"]`属性を持つ
      const nodeElements = containerRef.current.querySelectorAll('.vis-node');
      
      nodeElements.forEach((element) => {
        // vis-networkのノードIDを取得（DOM要素のIDから抽出）
        const elementId = element.id;
        if (elementId) {
          // vis-networkのノードID形式: "node-{nodeId}"
          const nodeIdMatch = elementId.match(/node-(.+)/);
          if (nodeIdMatch) {
            const nodeId = nodeIdMatch[1];
            if (capturedNodeIds.has(nodeId)) {
              element.classList.add('captured');
            } else {
              element.classList.remove('captured');
            }
          }
        }
      });
    };

    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
    };
  }, [graphData, onNodeClick]);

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

  const handleStartEditMeaning = () => {
    if (selectedNode) {
      setEditedMeaning(selectedNode.meaning || "");
      setEditingMeaning(true);
    }
  };

  const handleCancelEditMeaning = () => {
    setEditingMeaning(false);
    setEditedMeaning("");
  };

  const handleSaveMeaning = async () => {
    if (!selectedNode) return;

    setIsSavingMeaning(true);
    try {
      // Firebaseに保存
      await updateWordMeaning(selectedNode.word, editedMeaning);
      
      // グラフデータのノードを更新
      setGraphData((prev) => ({
        ...prev,
        nodes: prev.nodes.map((node) =>
          node.id === selectedNode.id
            ? { ...node, meaning: editedMeaning }
            : node
        ),
      }));
      
      // 選択中のノードも更新
      setSelectedNode((prev) =>
        prev ? { ...prev, meaning: editedMeaning } : null
      );
      
      setEditingMeaning(false);
    } catch (error) {
      console.error("Error saving meaning:", error);
      alert("意味の保存に失敗しました");
    } finally {
      setIsSavingMeaning(false);
    }
  };

  const handleNodeExpand = async (nodeId: string) => {
    if (!onExploreNode) return;

    // 最新のgraphDataからノードを取得
    const node = graphDataRef.current.nodes.find((n) => n.id === nodeId);
    if (!node) {
      console.error("Node not found:", nodeId);
      return;
    }

    try {
      const newRelations = await onExploreNode(nodeId);
      if (!newRelations) {
        console.log("No relations returned (likely error occurred)");
        return;
      }

      setGraphData((prev) => {
        const existingNodeIds = new Set(prev.nodes.map((n) => n.id));
        const exploreNode = prev.nodes.find((n) => n.id === nodeId);

        if (!exploreNode) {
          console.error("Explore node not found in graphData:", nodeId);
          return prev;
        }

        // vis-networkから実際のノード位置を取得
        let nodeX = exploreNode.x || 0;
        let nodeY = exploreNode.y || 0;
        
        if (networkRef.current) {
          const positions = networkRef.current.getPositions([nodeId]);
          if (positions[nodeId]) {
            nodeX = positions[nodeId].x;
            nodeY = positions[nodeId].y;
          }
        }

        if (nodeX === 0 && nodeY === 0 && !exploreNode.fixed) {
          // 位置が取得できない場合は、中心ノードの位置を使用
          const centerNode = prev.nodes.find((n) => n.fixed);
          if (centerNode && centerNode.x !== undefined && centerNode.y !== undefined) {
            nodeX = centerNode.x;
            nodeY = centerNode.y;
          }
        }

        const newNodes: GraphNode[] = [];
        const newEdges: GraphLink[] = [];
        const limitedRelatedWords = newRelations.relatedWords.slice(0, 5);
        const starRadius = 500;
        const parentDepth = exploreNode.depth ?? 0;
        const newDepth = parentDepth + 1;

        limitedRelatedWords.forEach((relatedWord, index) => {
          if (existingNodeIds.has(relatedWord.word)) {
            // 既存のノードの場合
            const existingNode = prev.nodes.find((n) => n.id === relatedWord.word);
            if (existingNode) {
              // 同じ階層のノード同士はリンクを作らない
              const existingDepth = existingNode.depth ?? 0;
              if (existingDepth !== parentDepth && !linkExists(prev.edges, nodeId, relatedWord.word)) {
                // 拡張元ノード（parentDepth）から既存ノードへのリンクのみ作成
                // ただし、既存ノードが拡張元ノードと同じ階層でない場合のみ
                newEdges.push({
                  from: nodeId,
                  to: relatedWord.word,
                });
              }
            }
            return;
          }

          // 新しいノードを作成（拡張元ノードから生成されたノード）
          const angle = (index * 2 * Math.PI) / limitedRelatedWords.length - Math.PI / 2;
          newNodes.push({
            id: relatedWord.word,
            word: relatedWord.word,
            label: relatedWord.word,
            meaning: relatedWord.meaning,
            type: relatedWord.type,
            captured: capturedWords.has(relatedWord.word),
            depth: newDepth,
            x: nodeX + Math.cos(angle) * starRadius,
            y: nodeY + Math.sin(angle) * starRadius,
          });

          // 拡張元ノードから新しいノードへのリンクのみ作成
          newEdges.push({
            from: nodeId,
            to: relatedWord.word,
          });
        });

        const allNodes = [...prev.nodes, ...newNodes];
        const allEdges = [...prev.edges, ...newEdges];
        const cleanedEdges = removeOrphanLinks(allNodes, allEdges);
        // 同じ階層のノード同士のリンクを削除
        const finalEdges = removeSameDepthLinks(allNodes, cleanedEdges);

        return {
          nodes: allNodes,
          edges: finalEdges,
        };
      });
    } catch (error) {
      console.error("Error exploring node:", error);
    }
  };

  return (
    <div className="w-full h-full relative">
      <style jsx global>{`
        /* vis-networkの背景を透明に */
        .vis-network {
          background: transparent !important;
        }
        
        .vis-network canvas {
          background: transparent !important;
        }
        
        /* シンプルなノードスタイル */
        .vis-network .vis-node {
          border-radius: 12px !important;
          transition: all 0.2s ease !important;
          box-shadow: 2px 2px 4px rgba(99, 102, 241, 0.15) !important;
        }
        
        .vis-network .vis-node:hover {
          transform: translateY(-1px) !important;
          box-shadow: 3px 3px 6px rgba(99, 102, 241, 0.2) !important;
        }
        
        .vis-network .vis-node.vis-selected {
          box-shadow: 3px 3px 8px rgba(99, 102, 241, 0.25) !important;
          transform: translateY(-1px) !important;
        }
        
        /* キャプチャ済みノード：目立つアニメーション */
        .vis-network .vis-node.captured {
          border-color: #FF8C00 !important;
          animation: capturedGlow 2s ease-in-out infinite !important;
          box-shadow: 0 4px 12px rgba(255, 215, 0, 0.4), 0 0 20px rgba(255, 215, 0, 0.3) !important;
        }
        
        @keyframes capturedGlow {
          0%, 100% {
            box-shadow: 0 4px 12px rgba(255, 215, 0, 0.4), 0 0 20px rgba(255, 215, 0, 0.3) !important;
            transform: scale(1);
          }
          50% {
            box-shadow: 0 6px 16px rgba(255, 215, 0, 0.6), 0 0 30px rgba(255, 215, 0, 0.5) !important;
            transform: scale(1.02);
          }
        }
        
        .vis-network .vis-node.captured:hover {
          animation: none !important;
          box-shadow: 0 8px 20px rgba(255, 215, 0, 0.6), 0 0 40px rgba(255, 215, 0, 0.5) !important;
          transform: translateY(-2px) scale(1.03) !important;
        }
        
        /* シンプルなリンクスタイル */
        .vis-network .vis-edge {
          transition: all 0.2s ease !important;
        }
        
        .vis-network .vis-edge:hover {
          stroke-width: 3px !important; // ホバー時は少し太く
        }
      `}</style>
      <div ref={containerRef} className="w-full h-full" />
      
      {/* ノード情報オーバーレイ */}
      {selectedNode && nodePosition && (
        <div
          className={`absolute z-50 glass-effect rounded-2xl shadow-2xl border p-6 min-w-[320px] max-w-[380px] backdrop-blur-xl ${
            isDarkMode ? "border-white/20" : "border-black/20"
          }`}
          style={{
            left: `${nodePosition.x}px`,
            top: `${nodePosition.y + 40}px`,
            transform: 'translateX(-50%)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-4">
            <h3 className="text-2xl font-bold mb-3 bg-gradient-to-r from-[#ff006e] to-[#8338ec] bg-clip-text text-transparent">
              {selectedNode.word}
            </h3>
            {editingMeaning ? (
              <div className="space-y-2">
                <textarea
                  value={editedMeaning}
                  onChange={(e) => setEditedMeaning(e.target.value)}
                  className={`w-full p-3 rounded-lg text-sm leading-relaxed resize-none border ${
                    isDarkMode
                      ? "bg-white/10 border-white/20 text-white placeholder-white/50"
                      : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"
                  } focus:outline-none focus:ring-2 focus:ring-[#ff006e]`}
                  placeholder="意味を入力してください..."
                  rows={4}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveMeaning}
                    disabled={isSavingMeaning}
                    className={`flex-1 py-2 px-4 rounded-lg font-semibold text-sm transition-all ${
                      isSavingMeaning
                        ? "bg-gray-500 text-white cursor-not-allowed opacity-60"
                        : "bg-gradient-to-r from-[#10b981] to-[#059669] text-white hover:opacity-90"
                    }`}
                  >
                    {isSavingMeaning ? "保存中..." : "保存"}
                  </button>
                  <button
                    onClick={handleCancelEditMeaning}
                    disabled={isSavingMeaning}
                    className={`flex-1 py-2 px-4 rounded-lg font-semibold text-sm transition-all ${
                      isDarkMode
                        ? "bg-gray-700 text-white hover:bg-gray-600"
                        : "bg-gray-200 text-gray-800 hover:bg-gray-300"
                    }`}
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedNode.meaning ? (
                  <p className={`text-sm leading-relaxed ${
                    isDarkMode ? "text-white/80" : "text-gray-700"
                  }`}>{selectedNode.meaning}</p>
                ) : (
                  <p className={`text-sm leading-relaxed italic ${
                    isDarkMode ? "text-white/50" : "text-gray-500"
                  }`}>意味が設定されていません</p>
                )}
                <button
                  onClick={handleStartEditMeaning}
                  className={`text-xs py-1 px-3 rounded-lg transition-all ${
                    isDarkMode
                      ? "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  ✏️ 編集
                </button>
              </div>
            )}
          </div>
          
          <div className="flex flex-col gap-3">
            {onExploreNode && selectedNode && (
              <button
                onClick={() => {
                  handleNodeExpand(selectedNode.id);
                  setSelectedNode(null);
                  setNodePosition(null);
                }}
                className="w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all bg-gradient-to-r from-[#10b981] to-[#059669] text-white hover:opacity-90 flex items-center justify-center gap-2 shadow-lg"
              >
                <span className="text-lg">🌱</span>
                <span>探索</span>
              </button>
            )}
            <div className="flex gap-2">
              {selectedNode.captured && onNodeUncapture ? (
                <button
                  onClick={handleUncapture}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm transition-all bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] text-white hover:opacity-90 flex items-center justify-center gap-2 shadow-lg"
                >
                  <span className="text-lg">★</span>
                  <span>キャプチャ解除</span>
                </button>
              ) : (
                <button
                  onClick={handleCapture}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm transition-all bg-gradient-to-r from-[#ff006e] to-[#8338ec] text-white hover:opacity-90 flex items-center justify-center gap-2 shadow-lg"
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
});

NeuronMap.displayName = "NeuronMap";

export default NeuronMap;

