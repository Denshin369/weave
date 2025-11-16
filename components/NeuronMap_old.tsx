"use client";

import { useEffect, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import * as d3 from "d3";
import { WordRelations, RelatedWord } from "@/lib/gemini";

interface Node {
  id: string;
  word: string;
  meaning?: string;
  type?: "synonym" | "antonym" | "related";
  captured?: boolean;
  depth?: number; // 階層情報（0: 中心ノード, N+1: 拡張されたノード）
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number; // 固定X座標
  fy?: number; // 固定Y座標
  nodeWidth?: number;
  nodeHeight?: number;
  opacity?: number; // アニメーション用の透明度（0-1）
  scale?: number; // アニメーション用のスケール（0-1）
  createdAt?: number; // ノードが作成された時刻（アニメーション用）
}

interface Link {
  source: string;
  target: string;
  opacity?: number; // アニメーション用の透明度（0-1）
  createdAt?: number; // リンクが作成された時刻（アニメーション用）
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
  const fgRef = useRef<any>();
  const containerRef = useRef<HTMLDivElement>(null);
  const hasInitialZoomedRef = useRef<boolean>(false);
  const [graphData, setGraphData] = useState<{ nodes: Node[]; links: Link[] }>({
    nodes: [],
    links: [],
  });
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [nodePosition, setNodePosition] = useState<{ x: number; y: number } | null>(null);
  const [longPressTimer, setLongPressTimer] = useState<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [lastClickTime, setLastClickTime] = useState<number>(0);
  const [lastClickedNode, setLastClickedNode] = useState<string | null>(null);
  const [touchStartTime, setTouchStartTime] = useState<number>(0);
  const [touchStartNode, setTouchStartNode] = useState<string | null>(null);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastClickTimeRef = useRef<number>(0);
  const lastClickedNodeRef = useRef<string | null>(null);

  // リンクのソース/ターゲットを正規化する関数（文字列として取得）
  const getLinkNodeId = (linkNode: string | Node | any): string => {
    if (typeof linkNode === 'string') {
      return linkNode;
    }
    if (linkNode && typeof linkNode === 'object' && linkNode.id) {
      return linkNode.id;
    }
    return String(linkNode);
  };

  // リンクが存在するかチェックする関数
  const linkExists = (links: Link[], sourceId: string, targetId: string): boolean => {
    return links.some((link) => {
      const linkSource = getLinkNodeId(link.source);
      const linkTarget = getLinkNodeId(link.target);
      // 双方向でチェック（A→BとB→Aは同じリンクとして扱う）
      return (
        (linkSource === sourceId && linkTarget === targetId) ||
        (linkSource === targetId && linkTarget === sourceId)
      );
    });
  };

  // 孤立リンク（存在しないノードを参照するリンク）を削除する関数
  const removeOrphanLinks = (nodes: Node[], links: Link[]): Link[] => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    return links.filter((link) => {
      const sourceId = getLinkNodeId(link.source);
      const targetId = getLinkNodeId(link.target);
      return nodeIds.has(sourceId) && nodeIds.has(targetId);
    });
  };

  // ノードのサイズを計算する関数（一箇所に集約）
  const getNodeSize = (word: string, isCenter: boolean) => {
    const fontSize = isCenter ? 16 : 14;
    const padding = 8;
    const textWidth = word.length * fontSize * 1.0; // 日本語文字の幅を推定
    const width = textWidth + padding * 2;
    const height = fontSize + padding * 2;
    const radius = Math.sqrt(width ** 2 + height ** 2) / 2; // 対角線の半分を半径として使用
    
    return { width, height, radius, fontSize };
  };

  // 新しい検索結果（centerWord/relations）が来た場合にグラフデータを生成
  const lastProcessedWordRef = useRef<string>("");
  const lastProcessedRelationsRef = useRef<WordRelations | null>(null);
  useEffect(() => {
    // centerWordまたはrelationsが空の場合は何もしない
    if (!centerWord || !relations) {
      // リロード時にグラフデータをクリアしない（既存のノードを保持）
      return;
    }

    // 同じ単語とrelationsの組み合わせを連続して処理しない（無限ループを防ぐ）
    if (lastProcessedWordRef.current === centerWord && lastProcessedRelationsRef.current === relations) {
      return;
    }
    lastProcessedWordRef.current = centerWord;
    lastProcessedRelationsRef.current = relations;

    // 新しい検索の場合は、既存のグラフをクリアして新しいグラフを作成
    // 探索機能（onExploreNode）で追加されたノードは保持する
    setGraphData((prev) => {
      // 既存の中心ノード（固定位置のノード）を確認
      const existingCenterNode = prev.nodes.find((n) => n.id === centerWord && n.fx === 0 && n.fy === 0);
      
      if (existingCenterNode) {
        // 既存の中心ノードを更新（意味やキャプチャ状態を更新）
        // 関連語のリンクも追加
        const existingNodeIds = new Set(prev.nodes.map((n) => n.id));
        const newLinks: Link[] = [];
        const limitedRelatedWords = relations.relatedWords.slice(0, 5);

        limitedRelatedWords.forEach((relatedWord) => {
          // リンクが存在しない場合のみ追加
          if (!linkExists(prev.links, centerWord, relatedWord.word)) {
            newLinks.push({
              source: centerWord,
              target: relatedWord.word,
            });
          }
        });

        const updatedLinks = [...prev.links, ...newLinks];
        // 孤立リンクを削除
        const cleanedLinks = removeOrphanLinks(prev.nodes, updatedLinks);
        
        const updated = {
          nodes: prev.nodes.map((node) =>
            node.id === centerWord
              ? { ...node, meaning: relations.meaning, captured: capturedWords.has(centerWord) }
              : node
          ),
          links: cleanedLinks,
        };
        return updated;
      } else {
        // 新しい中心ノードを作成（既存の中心ノードを削除）
        const nodesWithoutCenters = prev.nodes.filter((n) => !(n.fx === 0 && n.fy === 0));
        // 既存の中心ノードに関連するリンクのみを削除（探索で追加されたノード間のリンクは保持）
        const oldCenterNodes = prev.nodes.filter((n) => n.fx === 0 && n.fy === 0);
        const oldCenterNodeIds = new Set(oldCenterNodes.map((n) => n.id));
        const linksWithoutCenters = prev.links.filter((link) => {
          const linkSource = getLinkNodeId(link.source);
          const linkTarget = getLinkNodeId(link.target);
          // 中心ノードに関連するリンクのみを削除（両端が中心ノードでないリンクは保持）
          return !oldCenterNodeIds.has(linkSource) && !oldCenterNodeIds.has(linkTarget);
        });

        const centerNodeSize = getNodeSize(centerWord, true);
        const centerNode: Node = {
          id: centerWord,
          word: centerWord,
          meaning: relations.meaning,
          captured: capturedWords.has(centerWord),
          depth: 0, // 中心ノードはdepth 0
          x: 0,
          y: 0,
          fx: 0,
          fy: 0,
          nodeWidth: centerNodeSize.width,
          nodeHeight: centerNodeSize.height,
        };

        const newNodes: Node[] = [centerNode];
        const newLinks: Link[] = [];
        const limitedRelatedWords = relations.relatedWords.slice(0, 5);
        const starRadius = 250;
        const existingNodeIds = new Set(nodesWithoutCenters.map((n) => n.id));

        limitedRelatedWords.forEach((relatedWord, index) => {
          // 既に存在するノードはスキップ
          if (existingNodeIds.has(relatedWord.word)) {
            // リンクが存在しない場合は追加
            if (!linkExists(linksWithoutCenters, centerWord, relatedWord.word)) {
              newLinks.push({
                source: centerWord,
                target: relatedWord.word,
              });
            }
            return;
          }

          const angle = (index * 2 * Math.PI) / limitedRelatedWords.length - Math.PI / 2;
          const nodeSize = getNodeSize(relatedWord.word, false);

          newNodes.push({
            id: relatedWord.word,
            word: relatedWord.word,
            meaning: relatedWord.meaning,
            type: relatedWord.type,
            captured: capturedWords.has(relatedWord.word),
            depth: 1, // 中心ノードから直接派生したノードはdepth 1
            x: Math.cos(angle) * starRadius,
            y: Math.sin(angle) * starRadius,
            nodeWidth: nodeSize.width,
            nodeHeight: nodeSize.height,
          });

          newLinks.push({
            source: centerWord,
            target: relatedWord.word,
          });
        });

        const allNodes = [...nodesWithoutCenters, ...newNodes];
        const allLinks = [...linksWithoutCenters, ...newLinks];
        // 孤立リンクを削除
        const cleanedLinks = removeOrphanLinks(allNodes, allLinks);
        
        return {
          nodes: allNodes,
          links: cleanedLinks,
        };
      }
    });
    
    hasInitialZoomedRef.current = false;
  }, [centerWord, relations, capturedWords]);

  // 中心ノードの重複を防ぐ（fx: 0, fy: 0のノードは1つだけ）
  const lastCheckedCenterNodes = useRef<number>(0);
  useEffect(() => {
    setGraphData((prev) => {
      const centerNodes = prev.nodes.filter((n) => n.fx === 0 && n.fy === 0);
      // 中心ノードの数が変わった場合のみチェック（無限ループを防ぐ）
      if (centerNodes.length > 1 && centerNodes.length !== lastCheckedCenterNodes.current) {
        lastCheckedCenterNodes.current = centerNodes.length;
        // 複数の中心ノードがある場合、最新の検索結果（centerWord）を優先
        const targetCenterNode = centerNodes.find((n) => n.id === centerWord) || centerNodes[0];
        const updatedNodes = prev.nodes.filter((n) => 
          !(n.fx === 0 && n.fy === 0) || n.id === targetCenterNode.id
        );
        // 削除される中心ノードに関連するリンクのみを削除
        const removedCenterNodeIds = new Set(
          centerNodes.filter((n) => n.id !== targetCenterNode.id).map((n) => n.id)
        );
        const updatedLinks = prev.links.filter((link) => {
          const linkSource = getLinkNodeId(link.source);
          const linkTarget = getLinkNodeId(link.target);
          // 削除される中心ノードに関連するリンクのみを削除
          return !removedCenterNodeIds.has(linkSource) && !removedCenterNodeIds.has(linkTarget);
        });
        
        // 孤立リンクを削除
        const cleanedLinks = removeOrphanLinks(updatedNodes, updatedLinks);
        lastCheckedCenterNodes.current = 1;
        return { nodes: updatedNodes, links: cleanedLinks };
      }
      if (centerNodes.length === 1) {
        lastCheckedCenterNodes.current = 1;
      }
      return prev;
    });
  }, [centerWord]);

  // キャプチャ状態の更新
  useEffect(() => {
    setGraphData((prev) => {
      // ノードの位置情報とサイズ情報を保持しながら、キャプチャ状態のみを更新
      const updatedNodes = prev.nodes.map((node) => {
        const isCaptured = capturedWords.has(node.id);
        const isCenter = node.id === centerWord;
        // ノードのサイズを再計算（境界線の太さが変わるため）
        const nodeSize = getNodeSize(node.word, isCenter);
        
        // 既存のノードのすべてのプロパティを保持し、キャプチャ状態とサイズのみを更新
        // depthが未設定の場合は、中心ノードかどうかで決定
        const nodeDepth = node.depth ?? (isCenter ? 0 : 1);
        const updatedNode: Node = {
          ...node,
          captured: isCaptured,
          depth: nodeDepth,
          nodeWidth: nodeSize.width,
          nodeHeight: nodeSize.height,
        };
        
        // 位置情報が存在する場合は明示的に保持（undefinedの場合は保持しない）
        if (node.x !== undefined) updatedNode.x = node.x;
        if (node.y !== undefined) updatedNode.y = node.y;
        if (node.vx !== undefined) updatedNode.vx = node.vx;
        if (node.vy !== undefined) updatedNode.vy = node.vy;
        if (node.fx !== undefined) updatedNode.fx = node.fx;
        if (node.fy !== undefined) updatedNode.fy = node.fy;
        
        return updatedNode;
      });
      
      return {
        nodes: updatedNodes,
        links: prev.links,
      };
    });
  }, [capturedWords, centerWord]);

  // 階層に基づく色を取得する関数
  const getDepthColor = (depth: number = 0): { bg: string; border: string } => {
    // 仕様に基づくカラーパレット
    const colorMap: Record<number, { bg: string; border: string }> = {
      0: { bg: "#E3F2FD", border: "#4285F4" }, // 中心（青）
      1: { bg: "#E8F5E9", border: "#34A853" }, // 階層1（緑）
      2: { bg: "#FFF9E6", border: "#FBBC05" }, // 階層2（黄）
      3: { bg: "#FFEBEE", border: "#EA4335" }, // 階層3（赤）
    };
    
    // 4階層以上はローテーション（階層3の色を使用）
    const depthKey = depth > 3 ? 3 : depth;
    return colorMap[depthKey] || colorMap[0];
  };

  // ノードのスタイルを決定する関数
  const getNodeStyle = (node: Node) => {
    const isCaptured = node.captured || false;
    const isCenter = node.id === centerWord;
    const size = getNodeSize(node.word, isCenter);
    const depth = node.depth ?? (isCenter ? 0 : 1);
    const depthColor = getDepthColor(depth);
    
    return {
      backgroundColor: isCaptured ? "#FEF3C7" : depthColor.bg, // 背景色（キャプチャ時はキラキラ色）
      borderColor: isCaptured ? "#F59E0B" : depthColor.border, // 境界線の色
      borderWidth: isCaptured ? 3 : 2, // 境界線の太さ
      fontSize: size.fontSize,
      width: size.width,
      height: size.height,
      radius: size.radius,
      depth: depth,
    };
  };

  // ノードの位置を更新（アニメーション中も追跡）
  useEffect(() => {
    if (!selectedNode || !fgRef.current || !containerRef.current) return;

    const updatePosition = () => {
      const node = graphData.nodes.find((n: Node) => n.id === selectedNode.id);
      if (node && node.x !== undefined && node.y !== undefined) {
        // graph2ScreenCoordsメソッドが存在する場合は使用、なければ手動計算
        let screenX: number, screenY: number;
        
        if (typeof fgRef.current.graph2ScreenCoords === 'function') {
          const coords = fgRef.current.graph2ScreenCoords(node.x, node.y);
          screenX = coords.x;
          screenY = coords.y;
        } else {
          // 手動で座標変換（簡易版）
          const rect = containerRef.current!.getBoundingClientRect();
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;
          screenX = centerX + node.x;
          screenY = centerY + node.y;
        }
        
        const rect = containerRef.current!.getBoundingClientRect();
        setNodePosition({
          x: rect.left + screenX,
          y: rect.top + screenY,
        });
      }
    };

    const interval = setInterval(updatePosition, 50);
    return () => clearInterval(interval);
  }, [selectedNode, graphData]);

  // 背景クリックで選択解除
  const handleBackgroundClick = () => {
    // 長押しタイマーをクリア
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
    setSelectedNode(null);
    setNodePosition(null);
  };
  
  // クリーンアップ：コンポーネントのアンマウント時にタイマーとアニメーションフレームをクリア
  useEffect(() => {
    return () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
      }
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [longPressTimer]);

  const handleCapture = () => {
    if (selectedNode) {
      // 長押しタイマーをクリア
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        setLongPressTimer(null);
      }
      onNodeCapture(selectedNode.id);
      setSelectedNode(null);
      setNodePosition(null);
    }
  };

  // ノードを引っ張って離す操作でマップ拡張
  const handleNodeExpand = async (nodeId: string) => {
    if (!onExploreNode) return;
    
    const node = graphData.nodes.find((n: Node) => n.id === nodeId);
    if (!node) return;

    try {
      const newRelations = await onExploreNode(nodeId);
      
      if (!newRelations) {
        return;
      }
      
      const now = Date.now();
      const ANIMATION_DURATION = 800; // アニメーション時間（ミリ秒）
      const STAGGER_DELAY = 100; // ノード間の遅延（ミリ秒）
      
      setGraphData((prev) => {
        const existingNodeIds = new Set(prev.nodes.map((n) => n.id));
        const exploreNode = prev.nodes.find((n) => n.id === nodeId);
        
        if (!exploreNode || exploreNode.x === undefined || exploreNode.y === undefined) {
          return prev;
        }

        const newNodes: Node[] = [];
        const newLinks: Link[] = [];
        const limitedRelatedWords = newRelations.relatedWords.slice(0, 5);
        const starRadius = 250;
        // 拡張元ノードのdepth + 1が新しいノードのdepth
        const parentDepth = exploreNode.depth ?? 0;
        const newDepth = parentDepth + 1;

        limitedRelatedWords.forEach((relatedWord, index) => {
          if (existingNodeIds.has(relatedWord.word)) {
            // リンクが存在しない場合は追加（既存ノードへのリンクは即座に表示）
            if (!linkExists(prev.links, nodeId, relatedWord.word)) {
              newLinks.push({
                source: nodeId,
                target: relatedWord.word,
                opacity: 1,
                createdAt: now,
              });
            }
            return;
          }

          const angle = (index * 2 * Math.PI) / limitedRelatedWords.length - Math.PI / 2;
          const nodeSize = getNodeSize(relatedWord.word, false);
          const createdAt = now + index * STAGGER_DELAY;

          // 新しいノードは拡張元ノードの位置から開始（アニメーションで移動）
          newNodes.push({
            id: relatedWord.word,
            word: relatedWord.word,
            meaning: relatedWord.meaning,
            type: relatedWord.type,
            captured: capturedWords.has(relatedWord.word),
            depth: newDepth,
            // 初期位置は拡張元ノードの位置（アニメーションで目標位置に移動）
            x: exploreNode.x!,
            y: exploreNode.y!,
            nodeWidth: nodeSize.width,
            nodeHeight: nodeSize.height,
            opacity: 0, // 初期は透明
            scale: 0, // 初期は縮小
            createdAt: createdAt,
          });

          newLinks.push({
            source: nodeId,
            target: relatedWord.word,
            opacity: 0, // 初期は透明
            createdAt: createdAt,
          });
        });

        const allNodes = [...prev.nodes, ...newNodes];
        const allLinks = [...prev.links, ...newLinks];
        // 孤立リンクを削除
        const cleanedLinks = removeOrphanLinks(allNodes, allLinks);
        
        return {
          nodes: allNodes,
          links: cleanedLinks,
        };
      });

      // アニメーションを開始
      startNodeAnimation(nodeId, now, ANIMATION_DURATION, STAGGER_DELAY);
    } catch (error) {
      console.error("Error exploring node:", error);
    }
  };

  // ノードのアニメーションを管理する関数
  const startNodeAnimation = (
    parentNodeId: string,
    startTime: number,
    duration: number,
    staggerDelay: number
  ) => {
    const starRadius = 250;
    const limitedRelatedWords = 5;

    const animate = () => {
      const currentTime = Date.now();

      setGraphData((prev) => {
        // 親ノードの現在位置を取得（アニメーション中に位置が変わる可能性があるため、毎回取得）
        const parentNode = prev.nodes.find((n) => n.id === parentNodeId);
        if (!parentNode || parentNode.x === undefined || parentNode.y === undefined) {
          // 親ノードが見つからない場合はアニメーションを停止
          if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
          }
          return prev;
        }
        
        const parentX = parentNode.x;
        const parentY = parentNode.y;

        const updatedNodes = prev.nodes.map((node) => {
          // 新しく追加されたノードのみアニメーション
          if (node.createdAt === undefined || node.createdAt > currentTime) {
            return node;
          }

          const nodeElapsed = currentTime - node.createdAt;
          const nodeIndex = Math.floor((node.createdAt - startTime) / staggerDelay);
          const angle = (nodeIndex * 2 * Math.PI) / limitedRelatedWords - Math.PI / 2;
          const targetX = parentX + Math.cos(angle) * starRadius;
          const targetY = parentY + Math.sin(angle) * starRadius;

          // アニメーション進行度（0-1）
          const progress = Math.min(nodeElapsed / duration, 1);
          // イージング関数（ease-out）
          const easedProgress = 1 - Math.pow(1 - progress, 3);

          // 透明度とスケールのアニメーション
          const opacity = easedProgress;
          const scale = easedProgress;

          // 位置のアニメーション（親ノードの位置から目標位置へ）
          const currentX = parentX + (targetX - parentX) * easedProgress;
          const currentY = parentY + (targetY - parentY) * easedProgress;

          // アニメーション中は位置を固定（物理エンジンとの競合を避ける）
          return {
            ...node,
            x: currentX,
            y: currentY,
            fx: currentX, // 位置を固定
            fy: currentY,
            vx: 0,
            vy: 0,
            opacity: opacity,
            scale: scale,
          };
        });

        const updatedLinks = prev.links.map((link) => {
          // 新しく追加されたリンクのみアニメーション
          if (link.createdAt === undefined || link.createdAt > currentTime) {
            return link;
          }

          const linkElapsed = currentTime - link.createdAt;
          const progress = Math.min(linkElapsed / duration, 1);
          const easedProgress = 1 - Math.pow(1 - progress, 3);

          return {
            ...link,
            opacity: easedProgress,
          };
        });

        // アニメーションが完了したら、createdAtと固定位置を削除して通常状態に
        const finalNodes = updatedNodes.map((node) => {
          if (node.createdAt && currentTime - node.createdAt >= duration) {
            // アニメーションプロパティを削除し、固定位置も解除
            const { createdAt, opacity, scale, fx, fy, ...rest } = node as any;
            return rest as Node;
          }
          return node;
        });

        const finalLinks = updatedLinks.map((link) => {
          if (link.createdAt && currentTime - link.createdAt >= duration) {
            // アニメーションプロパティを削除
            const { createdAt, opacity, ...rest } = link as any;
            return { ...rest, opacity: 1 } as Link;
          }
          return link;
        });

        // アニメーションが進行中かチェック
        const isAnimating = finalNodes.some((n) => (n as any).createdAt !== undefined) ||
                           finalLinks.some((l) => (l as any).createdAt !== undefined);

        if (isAnimating) {
          animationFrameRef.current = requestAnimationFrame(animate);
        } else {
          animationFrameRef.current = null;
        }

        return {
          nodes: finalNodes,
          links: finalLinks,
        };
      });
    };

    animationFrameRef.current = requestAnimationFrame(animate);
  };

  const handleUncapture = () => {
    if (selectedNode && onNodeUncapture) {
      onNodeUncapture(selectedNode.id);
      setSelectedNode(null);
      setNodePosition(null);
    }
  };


  return (
    <div 
      ref={containerRef}
      className="w-full h-full relative"
    >
      <ForceGraph2D
        ref={fgRef}
        graphData={graphData}
        {...({
          d3Force: (force: any) => {
            // リンクフォース: リンクで繋がっているノード同士が離れすぎないようにする
            force.force("link", d3.forceLink(graphData.links)
              .id((d: any) => d.id)
              .distance(5000) // 距離を大幅に大きくしてノード間の間隔を広げる
              .strength(0.005) // 強度を調整
            );
            
            // 反発フォース: 全てのノード同士が反発する（重なりを防ぐため非常に大きく設定）
            force.force("charge", d3.forceManyBody().strength(-50000));
          },
        } as any)}
        nodeColor={(node: Node) => getNodeStyle(node).borderColor}
        nodeVal={(node: Node) => {
          // ノードの半径を返す（衝突検出用）
          const style = getNodeStyle(node);
          return style.radius;
        }}
        linkColor={(link: Link) => {
          const opacity = link.opacity !== undefined ? link.opacity : 1;
          return `rgba(107, 114, 128, ${0.3 * opacity})`;
        }}
        linkWidth={2}
        onNodeClick={(node: Node, event: MouseEvent) => {
          // 既存のタイマーをクリア
          if (clickTimeoutRef.current) {
            clearTimeout(clickTimeoutRef.current);
            clickTimeoutRef.current = null;
          }
          
          const currentTime = Date.now();
          setLastClickTime(currentTime);
          setLastClickedNode(node.id);
          lastClickTimeRef.current = currentTime;
          lastClickedNodeRef.current = node.id;
          
          // シングルクリックでカードを表示
          const clickedNodeId = node.id;
          const clickedNode = graphData.nodes.find((n: Node) => n.id === clickedNodeId);
          const clickX = event.clientX;
          const clickY = event.clientY;
          
          clickTimeoutRef.current = setTimeout(() => {
            // ダブルクリックでない場合のみカードを表示
            if (
              lastClickTimeRef.current === currentTime &&
              lastClickedNodeRef.current === clickedNodeId
            ) {
              if (clickedNode) {
                setSelectedNode(clickedNode);
                if (containerRef.current) {
                  const rect = containerRef.current.getBoundingClientRect();
                  setNodePosition({
                    x: clickX - rect.left,
                    y: clickY - rect.top,
                  });
                }
              }
            }
            clickTimeoutRef.current = null;
          }, 200); // 200ms待ってからカードを表示
          
          onNodeClick(node.id);
        }}
        onBackgroundClick={() => {
          // 背景クリック時に長押しタイマーをクリア
          if (longPressTimer) {
            clearTimeout(longPressTimer);
            setLongPressTimer(null);
          }
          handleBackgroundClick();
        }}
        nodeCanvasObject={(node: Node, ctx: CanvasRenderingContext2D, globalScale?: number) => {
          const style = getNodeStyle(node);
          
          // アニメーション用の透明度とスケール
          const animationOpacity = node.opacity !== undefined ? node.opacity : 1;
          const animationScale = node.scale !== undefined ? node.scale : 1;
          
          // ノードのサイズ計算（アニメーションスケールを考慮）
          const scaledWidth = style.width * animationScale;
          const scaledHeight = style.height * animationScale;
          const x = (node.x || 0) - scaledWidth / 2;
          const y = (node.y || 0) - scaledHeight / 2;
          
          // アニメーション中の透明度を適用
          ctx.globalAlpha = animationOpacity;
          
          // フォント設定
          ctx.font = `${style.fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          
          // 背景の描画
          if (node.captured) {
            // キャプチャ済みノード：キラキラ効果
            const time = Date.now() / 1000;
            const sparkleIntensity = 0.5 + 0.5 * Math.sin(time * 3);
            
            // キラキラのグラデーション（scaledWidth/scaledHeightを使用）
            const gradient = ctx.createLinearGradient(
              x, y,
              x + scaledWidth, y + scaledHeight
            );
            gradient.addColorStop(0, `rgba(245, 158, 11, ${0.3 + sparkleIntensity * 0.3})`);
            gradient.addColorStop(0.5, `rgba(251, 191, 36, ${0.5 + sparkleIntensity * 0.3})`);
            gradient.addColorStop(1, `rgba(245, 158, 11, ${0.3 + sparkleIntensity * 0.3})`);
            
            ctx.fillStyle = gradient;
            ctx.fillRect(x, y, scaledWidth, scaledHeight);
          } else {
            // 通常のノード：階層色分けの背景
            ctx.fillStyle = style.backgroundColor;
            ctx.fillRect(x, y, scaledWidth, scaledHeight);
          }
          
          // 境界線の描画
          ctx.lineWidth = style.borderWidth;

          if (node.captured) {
            // キャプチャ済み：点線の境界線
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = style.borderColor;
            ctx.lineWidth = style.borderWidth;
            ctx.strokeRect(x, y, scaledWidth, scaledHeight);
            ctx.setLineDash([]);
          } else {
            // 通常のノード：通常の境界線
            ctx.strokeStyle = style.borderColor;
            ctx.strokeRect(x, y, scaledWidth, scaledHeight);
          }
          
          // キャプチャ済みノードの星マークとパーティクル効果
          if (node.captured) {
            const time = Date.now() / 1000;
            const sparkleIntensity = 0.5 + 0.5 * Math.sin(time * 3);
            
            // 星マークを追加（キラキラアニメーション）
            ctx.fillStyle = `rgba(245, 158, 11, ${0.8 + sparkleIntensity * 0.2})`;
            ctx.font = "12px Arial";
            ctx.fillText("☆", (node.x || 0) + scaledWidth / 2 - 8, (node.y || 0) - scaledHeight / 2 + 8);
            ctx.font = `${style.fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
            
            // キラキラのパーティクル効果（小さな点をランダムに描画）
            if (globalScale && globalScale > 0.5) { // ズームイン時のみ表示
              for (let i = 0; i < 3; i++) {
                const sparkleX = x + Math.random() * scaledWidth;
                const sparkleY = y + Math.random() * scaledHeight;
                const sparkleSize = 2 + Math.random() * 2;
                ctx.fillStyle = `rgba(251, 191, 36, ${sparkleIntensity})`;
                ctx.beginPath();
                ctx.arc(sparkleX, sparkleY, sparkleSize, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          
          // テキストを描画（常に最後に描画して、他の要素の上に表示）
          ctx.fillStyle = style.borderColor;
          ctx.fillText(node.word, node.x || 0, node.y || 0);
          
          // 透明度をリセット
          ctx.globalAlpha = 1.0;
        }}
        cooldownTicks={200}
        d3AlphaDecay={0.02}
        d3VelocityDecay={0.4}
        onEngineStop={() => {
          if (fgRef.current && !hasInitialZoomedRef.current) {
            // 初回のみ自動ズーム
            fgRef.current.zoomToFit(400, 20);
            hasInitialZoomedRef.current = true;
          }
        }}
      />
      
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


