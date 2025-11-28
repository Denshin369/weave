import { useMemo, useRef, useEffect } from "react";
import { GraphNode, GraphLink } from "@/types/graph";

interface Use3DLayoutProps {
    is3DMode: boolean;
    graphData: { nodes: GraphNode[]; edges: GraphLink[] };
    centerWord: string;
}

export function use3DLayout({ is3DMode, graphData, centerWord }: Use3DLayoutProps) {
    const nodePositions3DRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());
    const NODE_DISTANCE = 1200;

    const graph3DData = useMemo(() => {
        if (!is3DMode || graphData.nodes.length === 0) return null;

        // 親ノードを探すためのエッジマップを作成（子ノード -> 親ノード）
        const parentMap = new Map<string, string>();
        graphData.edges.forEach((edge) => {
            const sourceNode = graphData.nodes.find((n) => n.id === edge.from);
            const targetNode = graphData.nodes.find((n) => n.id === edge.to);
            if (sourceNode && targetNode) {
                // 深度が小さい方が親
                if ((sourceNode.depth ?? 0) < (targetNode.depth ?? 0)) {
                    parentMap.set(targetNode.id, sourceNode.id);
                } else if ((targetNode.depth ?? 0) < (sourceNode.depth ?? 0)) {
                    parentMap.set(sourceNode.id, targetNode.id);
                }
            }
        });

        // ノードを深度順にソート（深度が小さいノードから順に位置を計算）
        const sortedNodes = [...graphData.nodes].sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0));

        // 計算済みのノード位置を保持（深度順に計算するため、親ノードの位置が常に利用可能）
        const computedPositions = new Map<string, { x: number; y: number; z: number }>();

        // 同じ親ノードから生成される子ノードの数をカウント（均等に分散するため）
        const childrenCountByParent = new Map<string, number>();
        const childrenByParent = new Map<string, string[]>();
        sortedNodes.forEach((node) => {
            const parentId = parentMap.get(node.id);
            if (parentId) {
                if (!childrenByParent.has(parentId)) {
                    childrenByParent.set(parentId, []);
                    childrenCountByParent.set(parentId, 0);
                }
                childrenByParent.get(parentId)!.push(node.id);
                childrenCountByParent.set(parentId, childrenCountByParent.get(parentId)! + 1);
            }
        });

        // 各親ノードの子ノードのインデックスを追跡
        const childIndexByParent = new Map<string, number>();

        // 球面上に均等に配置する関数（距離を一定に保ち、奥行き方向にも均等に広がる）
        const placeNodeOnSphere = (
            parentPos: { x: number; y: number; z: number },
            index: number,
            totalSiblings: number,
            distance: number
        ): { x: number; y: number; z: number } => {
            // 黄金角を使用して球面上に均等に配置（Z方向にも均等に広がる）
            const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // 黄金角
            const theta = goldenAngle * index;

            // Y座標を均等に分布（-1から1の範囲、奥行き方向にも均等に広がる）
            const y = totalSiblings > 1
                ? 1 - (index / (totalSiblings - 1)) * 2  // -1 から 1 の範囲に均等に分布
                : 0;

            // 球面上の半径を計算（Y座標に基づく）
            const radius = Math.sqrt(Math.max(0, 1 - y * y));

            // 親ノードからの相対位置を計算（距離を一定に保ち、3D空間全体に均等に配置）
            // X, Y, Zすべての方向に均等に広がるようにする
            const dx = Math.cos(theta) * radius * distance;
            const dy = y * distance;
            const dz = Math.sin(theta) * radius * distance;

            return {
                x: parentPos.x + dx,
                y: parentPos.y + dy,
                z: parentPos.z + dz,
            };
        };

        // 深度順にノードの位置を計算
        sortedNodes.forEach((node) => {
            const savedPos = nodePositions3DRef.current.get(node.id);

            if (savedPos) {
                // 既に保存されている位置を使用
                computedPositions.set(node.id, savedPos);
            } else {
                // 親ノードの位置を取得
                const parentId = parentMap.get(node.id);
                const parentPos = parentId ? computedPositions.get(parentId) : null;

                if (parentPos && parentId) {
                    // 同じ親ノードから生成される子ノードの数を取得
                    const siblingCount = childrenCountByParent.get(parentId) ?? 1;
                    const currentIndex = childIndexByParent.get(parentId) ?? 0;

                    // 球面上に均等に配置（距離を一定に保つ）
                    const pos = placeNodeOnSphere(parentPos, currentIndex, siblingCount, NODE_DISTANCE);
                    computedPositions.set(node.id, pos);

                    // 次の子ノードのインデックスを更新
                    childIndexByParent.set(parentId, currentIndex + 1);
                } else if (node.id === centerWord) {
                    // 中心ノードは原点に配置
                    computedPositions.set(node.id, { x: 0, y: 0, z: 0 });
                } else {
                    // 親ノードがない場合は、原点から一定距離に配置
                    const angle = Math.random() * 2 * Math.PI;
                    const elevation = (Math.random() - 0.5) * Math.PI; // -π/2 から π/2

                    computedPositions.set(node.id, {
                        x: Math.cos(elevation) * Math.cos(angle) * NODE_DISTANCE,
                        y: Math.sin(elevation) * NODE_DISTANCE,
                        z: Math.cos(elevation) * Math.sin(angle) * NODE_DISTANCE,
                    });
                }
            }
        });

        // ノードをマップに変換（linksで参照できるように）
        const nodeMap = new Map(
            graphData.nodes.map((node) => {
                const pos = computedPositions.get(node.id)!;

                let initialX: number;
                let initialY: number;
                let initialZ: number;

                if (pos) {
                    initialX = pos.x;
                    initialY = pos.y;
                    initialZ = pos.z;
                } else {
                    // フォールバック（通常は発生しない）
                    initialX = (Math.random() - 0.5) * 1000;
                    initialY = (Math.random() - 0.5) * 1000;
                    initialZ = (Math.random() - 0.5) * 1000;
                }

                return [
                    node.id,
                    {
                        id: node.id,
                        title: node.title,
                        content: node.content,
                        type: node.type,
                        captured: node.captured,
                        depth: node.depth,
                        label: node.label,
                        // 3D専用の座標（2Dとは独立）
                        x: initialX,
                        y: initialY,
                        z: initialZ,
                    },
                ];
            })
        );

        const nodes = Array.from(nodeMap.values());

        // Z座標の範囲を事前に計算（パフォーマンス最適化）
        const zValues = nodes.map((n: any) => Math.abs(n.z ?? 0));
        const maxZ = Math.max(...zValues);
        const minZ = Math.min(...zValues);
        const zRange = maxZ - minZ;

        // 各ノードのnormalizedZを事前に計算してノードに追加
        nodes.forEach((node: any) => {
            const z = Math.abs(node.z ?? 0);
            node._normalizedZ = zRange > 0 ? (z - minZ) / zRange : 0;
        });

        const links = graphData.edges
            .map((edge) => {
                const source = nodeMap.get(edge.from);
                const target = nodeMap.get(edge.to);
                if (!source || !target) return null;
                return {
                    source,
                    target,
                };
            })
            .filter((link): link is { source: any; target: any } => link !== null);

        return {
            nodes,
            links,
            _zRange: { maxZ, minZ, zRange }, // 計算結果をキャッシュ
        };
    }, [graphData, is3DMode, centerWord]);

    return graph3DData;
}
