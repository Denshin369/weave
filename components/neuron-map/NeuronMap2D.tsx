"use client";

import { useEffect, useRef, useState } from "react";
import { Network } from "vis-network";
import { DataSet } from "vis-data";
import { GraphNode, GraphLink } from "@/types/graph";
// import { getNodeStyle } from "@/lib/graph-styles"; // Unused in new design

interface NeuronMap2DProps {
    graphData: { nodes: GraphNode[]; edges: GraphLink[] };
    centerWord: string;
    isDarkMode: boolean;
    onNodeSelect: (nodeId: string | null, position: { x: number; y: number } | null) => void;
}

export default function NeuronMap2D({
    graphData,
    centerWord,
    isDarkMode,
    onNodeSelect,
}: NeuronMap2DProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const networkRef = useRef<Network | null>(null);
    const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const lastClickTimeRef = useRef<number>(0);
    const lastClickedNodeRef = useRef<string | null>(null);
    const hasInitialZoomedRef = useRef<boolean>(false);

    // SVG生成関数
    const createNodeSvg = (node: GraphNode, isCenter: boolean, isDarkMode: boolean) => {
        // Size adjustments
        // Question: Compact, just text
        // Answer (section): Compact, number + title
        const width = 220;
        const height = node.type === "question" || node.type === "section" ? 120 : 240;
        const headerHeight = height; // Full height for header in these types

        // グラデーションの決定（ノードタイプやIDに基づく）
        const getGradient = (id: string, type: string) => {
            if (type === "question") {
                // Distinct gradient for questions (e.g., Light Blue)
                return `linear-gradient(135deg, #E0F2FE 0%, #DBEAFE 100%)`;
            }
            if (type === "section") {
                // Distinct gradient for answers (e.g., Light Green/Mint)
                return `linear-gradient(135deg, #DCFCE7 0%, #D1FAE5 100%)`;
            }
            const hash = id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
            const hue = hash % 360;
            return `linear-gradient(135deg, hsl(${hue}, 70%, 85%) 0%, hsl(${hue + 40}, 70%, 95%) 100%)`;
        };

        const gradient = getGradient(node.id, node.type || "word");
        const bgColor = isDarkMode ? "#191919" : "#ffffff";
        const textColor = isDarkMode ? "#EBEBEB" : "#37352F";
        const subTextColor = isDarkMode ? "#A0A0A0" : "#787774";
        const borderColor = isDarkMode ? "#373737" : "#E0E0E0";

        // サマリーテキストの生成（なければデフォルト）
        // For questions and sections, we don't show summary in the body (header covers it)
        const showContent = node.type !== "question" && node.type !== "section";
        const summary = showContent
            ? (node.summary || node.content?.substring(0, 60) + "..." || "No description available.")
            : "";

        // Label for type
        let typeLabel: string = node.type || 'Note';
        if (node.type === "question") typeLabel = "QUESTION";
        if (node.type === "section") typeLabel = "ANSWER";

        // Numbering for sections
        const numberDisplay = node.index ? String(node.index).padStart(2, '0') : "";

        // SVGの構築
        const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
            <foreignObject width="100%" height="100%">
                <div xmlns="http://www.w3.org/1999/xhtml" style="
                    width: 100%;
                    height: 100%;
                    background-color: ${bgColor};
                    border-radius: 12px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    border: 1px solid ${borderColor};
                    overflow: hidden;
                    font-family: 'Inter', sans-serif;
                    display: flex;
                    flex-direction: column;
                ">
                    <!-- Header -->
                    <div style="
                        height: ${headerHeight}px;
                        background: ${gradient};
                        padding: 16px;
                        display: flex;
                        flex-direction: column;
                        justify-content: center;
                        position: relative;
                    ">
                        ${numberDisplay ? `
                        <div style="
                            position: absolute;
                            top: 12px;
                            right: 16px;
                            font-size: 32px;
                            font-weight: 800;
                            color: rgba(0,0,0,0.1);
                            line-height: 1;
                        ">
                            ${numberDisplay}
                        </div>
                        ` : ''}
                        
                        <div style="
                            font-size: 10px;
                            color: #555;
                            margin-bottom: 4px;
                            opacity: 0.7;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                        ">
                            ${typeLabel}
                        </div>
                        <div style="
                            font-size: 16px;
                            font-weight: 600;
                            color: #333;
                            line-height: 1.3;
                            display: -webkit-box;
                            -webkit-line-clamp: 3;
                            -webkit-box-orient: vertical;
                            overflow: hidden;
                        ">
                            ${node.label}
                        </div>
                    </div>
                    
                    <!-- Content (Hidden for Question and Section nodes) -->
                    ${showContent ? `
                    <div style="
                        padding: 16px;
                        flex: 1;
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                    ">
                        <div style="
                            font-size: 11px;
                            color: ${subTextColor};
                            line-height: 1.5;
                            display: -webkit-box;
                            -webkit-line-clamp: 4;
                            -webkit-box-orient: vertical;
                            overflow: hidden;
                        ">
                            ${summary}
                        </div>
                        
                        <div style="margin-top: auto;"></div>
                    </div>
                    ` : ''}
                </div>
            </foreignObject>
        </svg>
        `;

        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    };

    useEffect(() => {
        if (!containerRef.current || graphData.nodes.length === 0) return;
        console.log("NeuronMap2D updating with nodes:", graphData.nodes.length);

        // 可視ノードの計算
        const visibleNodeIds = new Set<string>();
        const visibleEdgeIds = new Set<string>();

        // 隣接リストの作成 (from -> to[])
        const adjacencyList: Record<string, string[]> = {};
        graphData.edges.forEach(edge => {
            if (!adjacencyList[edge.from]) {
                adjacencyList[edge.from] = [];
            }
            adjacencyList[edge.from].push(edge.to);
        });

        // BFSで可視ノードを探索
        const queue = [centerWord];
        visibleNodeIds.add(centerWord);

        // 孤立したノードや、中心から繋がっていないノードも表示したい場合は、
        // ここでのロジックを調整する必要があるが、基本は中心からの探索でOK。
        // ただし、ユーザーが追加したメモなどは中心から繋がっていない可能性がある。
        // そのため、「中心から辿れるノード」＋「中心から辿れないがcollapsedの影響を受けないノード」を考える必要がある。
        // 簡易実装として、「collapsedなノードの子孫」を除外する方式にする。

        // いや、BFSで「表示すべきもの」を拾う方が自然。
        // しかし、手動追加ノード(manual link)も考慮する。

        // アプローチ変更:
        // 全ノードを対象に、「親がcollapsedなら非表示」という判定を行う。
        // しかし、親が複数いる場合（DAG）はどうするか？
        // 「いずれかの親がcollapsedなら非表示」か「全ての親がcollapsedなら非表示」か。
        // このアプリの構造上、メインはツリー状に広がるので、「親（ソース）がcollapsedなら非表示」で良さそう。

        // 再帰的に「隠すべきID」を収集する
        const hiddenNodeIds = new Set<string>();

        const collectHiddenChildren = (nodeId: string) => {
            const children = adjacencyList[nodeId] || [];
            children.forEach(childId => {
                if (!hiddenNodeIds.has(childId)) {
                    hiddenNodeIds.add(childId);
                    collectHiddenChildren(childId);
                }
            });
        };

        graphData.nodes.forEach(node => {
            if (node.collapsed) {
                collectHiddenChildren(node.id);
            }
        });

        const visibleNodes = graphData.nodes.filter(n => !hiddenNodeIds.has(n.id));
        const visibleEdges = graphData.edges.filter(e =>
            !hiddenNodeIds.has(e.from) && !hiddenNodeIds.has(e.to)
        );

        console.log(`Visible nodes: ${visibleNodes.length} / ${graphData.nodes.length}`);

        // データセットの作成
        const nodes = new DataSet(
            visibleNodes.map((node) => {
                const isCenter = node.id === centerWord;
                const svgUrl = createNodeSvg(node, isCenter, isDarkMode);

                return {
                    id: node.id,
                    label: " ", // ラベルはSVG内に描画するため空にする
                    shape: "image",
                    image: svgUrl,
                    size: 100, // Increased size for better collision detection (SVG is 200x240)
                    shapeProperties: {
                        useImageSize: true, // SVGのサイズを使用
                    },
                };
            })
        );

        const edges = new DataSet(
            visibleEdges.map((edge) => ({
                id: `${edge.from}-${edge.to}`,
                from: edge.from,
                to: edge.to,
                // label: edge.relationType, // エッジのラベルは非表示にしてシンプルに
                color: {
                    color: isDarkMode ? "#4F4F4F" : "#D0D0D0",
                    highlight: isDarkMode ? "#6F6F6F" : "#A0A0A0",
                    hover: isDarkMode ? "#5F5F5F" : "#C0C0C0",
                },
                width: 2,
                smooth: {
                    enabled: true,
                    type: "cubicBezier",
                    forceDirection: "horizontal",
                    roundness: 0.5,
                },
                arrows: {
                    to: {
                        enabled: false, // 矢印も非表示にしてより抽象的に（必要ならtrueに戻す）
                    },
                },
            }))
        );

        const data = { nodes, edges };

        const options = {
            layout: {
                hierarchical: {
                    enabled: false,
                },
            },
            physics: {
                enabled: true,
                solver: 'forceAtlas2Based',
                forceAtlas2Based: {
                    gravitationalConstant: -200, // Stronger repulsion
                    centralGravity: 0.005, // Pull to center
                    springLength: 350, // Increased length
                    springConstant: 0.05, // Softer springs
                    damping: 0.9,
                    avoidOverlap: 1 // Prevent overlap
                },
                maxVelocity: 50,
                minVelocity: 0.1,
                stabilization: {
                    enabled: true,
                    iterations: 1000,
                    updateInterval: 25,
                    onlyDynamicEdges: false,
                    fit: true
                },
                timestep: 0.5,
                adaptiveTimestep: true
            },
            interaction: {
                dragNodes: false,
                dragView: true,
                zoomView: true,
                zoomSpeed: 0.1, // Reduced sensitivity for Mac trackpads
                hover: true,
            },
            nodes: {
                borderWidth: 0,
                borderWidthSelected: 0,
                shadow: {
                    enabled: false, // SVG内でシャドウを描画するため
                },
            },
            edges: {
                selectionWidth: 2,
                hoverWidth: 2,
            }
        };

        // ネットワークが存在しない場合、または完全に再構築が必要な場合
        if (!networkRef.current) {
            const network = new Network(containerRef.current, data, options);
            networkRef.current = network;

            // イベントハンドラーの設定
            network.on("click", (params) => {
                if (clickTimeoutRef.current) {
                    clearTimeout(clickTimeoutRef.current);
                    clickTimeoutRef.current = null;
                }

                // クリックされたノードIDを取得
                let nodeId = params.nodes.length > 0 ? params.nodes[0] : null;

                // params.nodesが空でも、座標からノードを取得できるか試みる（念のため）
                if (!nodeId && params.pointer && params.pointer.DOM) {
                    nodeId = network.getNodeAt(params.pointer.DOM);
                }

                if (nodeId) {
                    const currentTime = Date.now();
                    lastClickTimeRef.current = currentTime;
                    lastClickedNodeRef.current = nodeId as string;

                    // クリック位置の取得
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
                            if (containerRef.current) {
                                const rect = containerRef.current.getBoundingClientRect();
                                onNodeSelect(nodeId as string, {
                                    x: clickX - rect.left,
                                    y: clickY - rect.top
                                });
                            }
                        }
                        clickTimeoutRef.current = null;
                    }, 200);
                } else {
                    // ノード以外をクリックした場合は選択解除
                    onNodeSelect(null, null);
                }
            });

            network.on("stabilizationIterationsDone", () => {
                if (!hasInitialZoomedRef.current && networkRef.current) {
                    networkRef.current.fit({ animation: false });
                    hasInitialZoomedRef.current = true;
                }
            });
        } else {
            // 既存のネットワークを更新（データのみ更新）
            networkRef.current.setData(data);
        }

        return () => {
            // クリーンアップはコンポーネントのアンマウント時のみ行う
        };
    }, [graphData, centerWord, isDarkMode]);

    // コンポーネントのアンマウント時にネットワークを破棄
    useEffect(() => {
        return () => {
            if (networkRef.current) {
                networkRef.current.destroy();
                networkRef.current = null;
            }
        };
    }, []);

    return <div ref={containerRef} className="w-full h-full" />;
}
