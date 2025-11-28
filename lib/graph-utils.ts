import { GraphNode, GraphLink } from "@/types/graph";

export const linkExists = (edges: GraphLink[], fromId: string, toId: string): boolean => {
    return edges.some((edge) => {
        return (edge.from === fromId && edge.to === toId) ||
            (edge.from === toId && edge.to === fromId);
    });
};

export const isSameDepth = (nodes: GraphNode[], nodeId1: string, nodeId2: string): boolean => {
    const node1 = nodes.find((n) => n.id === nodeId1);
    const node2 = nodes.find((n) => n.id === nodeId2);
    if (!node1 || !node2) return false;
    const depth1 = node1.depth ?? 0;
    const depth2 = node2.depth ?? 0;
    return depth1 === depth2;
};

export const removeOrphanLinks = (nodes: GraphNode[], edges: GraphLink[]): GraphLink[] => {
    const nodeIds = new Set(nodes.map((n) => n.id));
    return edges.filter((edge) => {
        return nodeIds.has(edge.from) && nodeIds.has(edge.to);
    });
};

export const removeSameDepthLinks = (nodes: GraphNode[], edges: GraphLink[]): GraphLink[] => {
    return edges.filter((edge) => {
        return !isSameDepth(nodes, edge.from, edge.to);
    });
};

export const getNodeConnectionCount = (nodeId: string, edges: GraphLink[]): number => {
    return edges.filter((edge) => edge.from === nodeId || edge.to === nodeId).length;
};

export const getReachableNodes = (
    startNodeIds: Set<string>,
    nodes: GraphNode[],
    edges: GraphLink[]
): Set<string> => {
    const reachable = new Set<string>(startNodeIds);
    const queue = Array.from(startNodeIds);
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const adjacencyList = new Map<string, Set<string>>();

    // 隣接リストを構築
    edges.forEach((edge) => {
        if (!adjacencyList.has(edge.from)) {
            adjacencyList.set(edge.from, new Set());
        }
        if (!adjacencyList.has(edge.to)) {
            adjacencyList.set(edge.to, new Set());
        }
        adjacencyList.get(edge.from)!.add(edge.to);
        adjacencyList.get(edge.to)!.add(edge.from);
    });

    // BFSで到達可能なノードを探索
    while (queue.length > 0) {
        const currentId = queue.shift()!;
        const neighbors = adjacencyList.get(currentId) || new Set();

        neighbors.forEach((neighborId) => {
            if (!reachable.has(neighborId) && nodeMap.has(neighborId)) {
                reachable.add(neighborId);
                queue.push(neighborId);
            }
        });
    }

    return reachable;
};

export const removeUnexploredWeakNodes = (
    nodes: GraphNode[],
    edges: GraphLink[],
    exploredNodes: Set<string>,
    minConnections: number = 1
): { nodes: GraphNode[]; edges: GraphLink[] } => {
    // 保持すべきノードのセットを作成
    const keepNodes = new Set<string>();

    // 1. 中心ノード（fixed: true）は常に保持
    nodes.forEach((node) => {
        if (node.fixed) {
            keepNodes.add(node.id);
        }
    });

    // 2. キャプチャされたノードは保持
    nodes.forEach((node) => {
        if (node.captured) {
            keepNodes.add(node.id);
        }
    });

    // 3. 探索されたノードから到達可能なノードは保持
    const reachableFromExplored = getReachableNodes(exploredNodes, nodes, edges);
    reachableFromExplored.forEach((nodeId) => {
        keepNodes.add(nodeId);
    });

    // 4. 接続数がminConnectionsより多いノードは保持
    nodes.forEach((node) => {
        const connectionCount = getNodeConnectionCount(node.id, edges);
        if (connectionCount > minConnections) {
            keepNodes.add(node.id);
        }
    });

    // 削除対象のノードをフィルタリング
    const filteredNodes = nodes.filter((node) => keepNodes.has(node.id));
    const filteredNodeIds = new Set(filteredNodes.map((n) => n.id));

    // 孤立したリンクを削除
    const filteredEdges = edges.filter((edge) => {
        return filteredNodeIds.has(edge.from) && filteredNodeIds.has(edge.to);
    });

    return {
        nodes: filteredNodes,
        edges: filteredEdges,
    };
};
