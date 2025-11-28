import { useState, useEffect, useRef } from "react";
import { GraphNode, GraphLink, GraphData } from "@/types/graph";
import { AnswerSections, AnswerSection } from "@/lib/gemini";
import { saveGraphData } from "@/lib/cache";
import { linkExists, removeOrphanLinks, removeSameDepthLinks } from "@/lib/graph-utils";

interface UseGraphDataProps {
    centerWord: string; // This will now be the question or question summary
    answerSections: AnswerSections | null;
    initialGraphData?: { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string };
}

export function useGraphData({
    centerWord,
    answerSections,
    initialGraphData,
}: UseGraphDataProps) {
    // グラフデータを生成（初期データがあればそれを使用）
    const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphLink[] }>(() => {
        if (initialGraphData) {
            return {
                nodes: initialGraphData.nodes.map((node) => ({
                    ...node,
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

    // 新しい検索結果が来た場合にグラフデータを生成
    const lastProcessedWordRef = useRef<string>("");
    const lastProcessedSectionsRef = useRef<AnswerSections | null>(null);

    useEffect(() => {
        if (!centerWord || !answerSections) {
            return;
        }

        // 保存されたデータから初期化した場合は、新しい検索結果で上書きしない（ユーザーが明示的に検索した場合のみ）
        if (hasInitializedFromSavedData.current && initialGraphData) {
            // ユーザーが明示的に新しい検索をした場合のみ処理
            if (lastProcessedWordRef.current === centerWord && lastProcessedSectionsRef.current === answerSections) {
                return;
            }
            // 新しい検索が来たので、保存されたデータからの初期化フラグをリセット
            hasInitializedFromSavedData.current = false;
        }

        // 同じ単語とanswerSectionsの組み合わせを連続して処理しない
        if (lastProcessedWordRef.current === centerWord && lastProcessedSectionsRef.current === answerSections) {
            return;
        }
        lastProcessedWordRef.current = centerWord;
        lastProcessedSectionsRef.current = answerSections;

        setGraphData((prev) => {
            // 既存のノードを保持するかどうか...
            // 最初の質問の場合はリセットするが、既存のマップに追加する場合は保持する
            // ここでは、centerWordが変更された場合は新しいマップとして扱う（既存のロジックを踏襲）

            // 中心ノードのID（質問のハッシュまたは質問そのもの）
            // ここではcenterWordをIDとして使用
            const centerNodeId = centerWord;

            // 中心ノード（質問）
            const centerNode: GraphNode = {
                id: centerNodeId,
                title: answerSections.question || centerWord, // Question text
                label: answerSections.question || centerWord,
                content: answerSections.answer, // Summary answer (optional, maybe just keep it)
                type: "question",
                depth: 0,
                fixed: true,
                x: 0,
                y: 0,
                parentQuestion: answerSections.question,
                images: answerSections.images,
            };

            const newNodes: GraphNode[] = [centerNode];
            const newEdges: GraphLink[] = [];

            // セクションノードを生成
            answerSections.sections.forEach((section, index) => {
                const angle = (index * 2 * Math.PI) / answerSections.sections.length - Math.PI / 2;
                const radius = 400;
                const sectionNodeId = `${centerNodeId}-section-${section.id}`;

                newNodes.push({
                    id: sectionNodeId,
                    title: section.title,
                    label: section.title,
                    content: section.content,
                    type: "section",
                    depth: 1,
                    x: Math.cos(angle) * radius,
                    y: Math.sin(angle) * radius,
                    parentQuestion: answerSections.question,
                    sectionId: section.id,
                    index: index + 1, // 1-based index
                });

                newEdges.push({
                    from: centerNodeId,
                    to: sectionNodeId,
                    type: "chat-context",
                    relationType: "回答セクション",
                });
            });

            return {
                nodes: newNodes,
                edges: newEdges,
            };
        });
    }, [centerWord, answerSections, initialGraphData]);

    // グラフデータが変更されたときに自動保存
    const lastSavedGraphDataRef = useRef<string>("");
    useEffect(() => {
        if (graphData.nodes.length === 0) return;

        const graphDataString = JSON.stringify({
            nodes: graphData.nodes.map(({ x, y, ...node }) => node),
            edges: graphData.edges,
            centerWord,
        });

        if (lastSavedGraphDataRef.current === graphDataString) {
            return;
        }

        lastSavedGraphDataRef.current = graphDataString;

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

    const addAnswerSections = (sourceNodeId: string, newAnswerSections: AnswerSections) => {
        setGraphData((prev) => {
            const sourceNode = prev.nodes.find(n => n.id === sourceNodeId);
            if (!sourceNode) return prev;

            const newNodes: GraphNode[] = [];
            const newEdges: GraphLink[] = [];

            // 新しい中心ノード（新しい質問の要約）
            const newCenterNodeId = `${sourceNodeId}-question-${Date.now()}`;

            // 配置計算: 親（sourceNode）の親（grandParent）を探して、進行方向を決定する
            // sourceNodeへ繋がっているエッジを探す
            const parentEdge = prev.edges.find(e => e.to === sourceNodeId);
            let directionAngle = 0;

            if (parentEdge) {
                const grandParentNode = prev.nodes.find(n => n.id === parentEdge.from);
                if (grandParentNode && grandParentNode.x !== undefined && grandParentNode.y !== undefined && sourceNode.x !== undefined && sourceNode.y !== undefined) {
                    // 親 -> 自分 のベクトルから角度を計算
                    directionAngle = Math.atan2(sourceNode.y - grandParentNode.y, sourceNode.x - grandParentNode.x);
                } else {
                    directionAngle = Math.random() * 2 * Math.PI;
                }
            } else {
                // 親がいない（中心ノードの場合など）、または座標がない場合はランダムまたはデフォルト
                if (sourceNode.x !== undefined && sourceNode.y !== undefined) {
                    // 中心(0,0)からの角度
                    directionAngle = Math.atan2(sourceNode.y, sourceNode.x);
                } else {
                    directionAngle = Math.random() * 2 * Math.PI;
                }
            }

            const distance = 600; // 少し広めに
            const baseX = sourceNode.x || 0;
            const baseY = sourceNode.y || 0;
            const newCenterX = baseX + Math.cos(directionAngle) * distance;
            const newCenterY = baseY + Math.sin(directionAngle) * distance;

            const newCenterNode: GraphNode = {
                id: newCenterNodeId,
                title: newAnswerSections.question, // Question text
                label: newAnswerSections.question,
                content: newAnswerSections.answer,
                type: "question",
                captured: false,
                depth: (sourceNode.depth || 0) + 1,
                fixed: false,
                x: newCenterX,
                y: newCenterY,
                parentQuestion: newAnswerSections.question,
                images: newAnswerSections.images,
            };

            newNodes.push(newCenterNode);

            // 元のノードから新しい中心ノードへのエッジ
            newEdges.push({
                from: sourceNodeId,
                to: newCenterNodeId,
                type: "chat-context",
                relationType: "関連質問",
            });

            // 新しいセクションノードを生成
            // 進行方向を中心に、扇状（Fan）に配置する
            const sectionCount = newAnswerSections.sections.length;
            // 展開角度の幅（例: 120度 = 2/3 PI）
            const arcAngle = (2 * Math.PI) / 3;
            const startAngle = directionAngle - arcAngle / 2;

            newAnswerSections.sections.forEach((section, index) => {
                // 均等配置
                const angleStep = sectionCount > 1 ? arcAngle / (sectionCount - 1) : 0;
                // 1つの場合は中心（進行方向）に配置
                const sectionAngle = sectionCount > 1 ? startAngle + angleStep * index : directionAngle;

                const sectionRadius = 400;
                const sectionNodeId = `${newCenterNodeId}-section-${section.id}`;

                newNodes.push({
                    id: sectionNodeId,
                    title: section.title,
                    label: section.title,
                    content: section.content,
                    type: "section",
                    captured: false,
                    depth: (newCenterNode.depth || 0) + 1,
                    x: newCenterX + Math.cos(sectionAngle) * sectionRadius,
                    y: newCenterY + Math.sin(sectionAngle) * sectionRadius,
                    parentQuestion: newAnswerSections.question,
                    sectionId: section.id,
                    index: index + 1, // 1-based index
                });

                newEdges.push({
                    from: newCenterNodeId,
                    to: sectionNodeId,
                    type: "chat-context",
                    relationType: "回答セクション",
                });
            });

            return {
                nodes: [...prev.nodes, ...newNodes],
                edges: [...prev.edges, ...newEdges],
            };
        });
    };

    // ノード追加機能
    const addNode = (newNode: Partial<GraphNode>, linkFrom?: string) => {
        setGraphData((prev) => {
            const nodeId = newNode.id || `node-${Date.now()}`;
            const node: GraphNode = {
                id: nodeId,
                title: newNode.title || "Untitled",
                label: newNode.label || newNode.title || "Untitled",
                content: newNode.content || "",
                type: newNode.type || "memo",
                captured: newNode.captured || false,
                depth: newNode.depth || 0,
                timestamp: Date.now(),
                updatedAt: Date.now(),
                ...newNode,
            };

            const newEdges: GraphLink[] = [];
            if (linkFrom) {
                newEdges.push({
                    from: linkFrom,
                    to: nodeId,
                    type: "manual",
                });
            }

            return {
                nodes: [...prev.nodes, node],
                edges: [...prev.edges, ...newEdges],
            };
        });
    };

    // ノード更新機能
    const updateNode = (nodeId: string, updates: Partial<GraphNode>) => {
        setGraphData((prev) => ({
            ...prev,
            nodes: prev.nodes.map((node) =>
                node.id === nodeId
                    ? { ...node, ...updates, updatedAt: Date.now() }
                    : node
            ),
        }));
    };

    // ノード削除機能
    const removeNode = (nodeId: string) => {
        console.log("removeNode called for:", nodeId);
        setGraphData((prev) => {
            // 再帰的に削除対象のノードIDを収集する関数
            const collectDescendants = (id: string, edges: GraphLink[], visited: Set<string> = new Set()): string[] => {
                if (visited.has(id)) return [];
                visited.add(id);

                const children = edges
                    .filter(e => e.from === id)
                    .map(e => e.to);

                let descendants = [...children];
                children.forEach(childId => {
                    descendants = [...descendants, ...collectDescendants(childId, edges, visited)];
                });
                return descendants;
            };

            // 削除対象のノードとその子孫を特定
            // 注: ここでは「削除」なので、子孫も消すべきか？
            // ユーザーの意図としては「このノードを消す」=「このブランチを消す」が自然。
            // 単純な削除だと浮いたノードが残る可能性があるため、子孫も削除する。
            const descendants = collectDescendants(nodeId, prev.edges);
            const nodesToRemove = new Set([nodeId, ...descendants]);

            const newNodes = prev.nodes.filter((n) => !nodesToRemove.has(n.id));
            const newEdges = prev.edges.filter(
                (e) => !nodesToRemove.has(e.from) && !nodesToRemove.has(e.to)
            );

            console.log(`Removing node ${nodeId} and ${descendants.length} descendants.`);
            console.log("New nodes count:", newNodes.length);

            // 新しいオブジェクト参照を返して再レンダリングを強制
            return {
                nodes: [...newNodes],
                edges: [...newEdges],
            };
        });
    };

    // ノードの折りたたみ切り替え機能
    const toggleNodeCollapse = (nodeId: string) => {
        setGraphData((prev) => {
            return {
                ...prev,
                nodes: prev.nodes.map((node) =>
                    node.id === nodeId
                        ? { ...node, collapsed: !node.collapsed }
                        : node
                ),
            };
        });
    };

    return { graphData, setGraphData, addAnswerSections, addNode, updateNode, removeNode, toggleNodeCollapse };
}
