"use client";

import { useRef, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { GraphNode, GraphLink } from "@/types/graph";
import { use3DLayout } from "@/hooks/use3DLayout";
import { getNodeStyle } from "@/lib/graph-styles";

// ForceGraph3Dを動的にインポート（SSR回避）
const ForceGraph3D = dynamic(() => import("react-force-graph-3d"), {
    ssr: false,
});

interface NeuronMap3DProps {
    graphData: { nodes: GraphNode[]; edges: GraphLink[] };
    centerWord: string;
    isDarkMode: boolean;
    onNodeSelect: (nodeId: string | null, position: { x: number; y: number } | null) => void;
}

// 3D表示用の定数
const NODE_SIZE_3D = 12;
const BOX_WIDTH_MULTIPLIER = 6;
const BOX_HEIGHT_MULTIPLIER = 2;
const BOX_DEPTH_MULTIPLIER = 0.5;
const FONT_SIZE_3D = 48;
const CANVAS_WIDTH = 512;
const CANVAS_HEIGHT = 128;
const SPRITE_SCALE = 0.5;
const NODE_DISTANCE = 1200;
const CAMERA_DISTANCE = 1000;

export default function NeuronMap3D({
    graphData,
    centerWord,
    isDarkMode,
    onNodeSelect,
}: NeuronMap3DProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const threeRef = useRef<any>(null);
    const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const lastClickTimeRef = useRef<number>(0);
    const lastClickedNodeRef = useRef<string | null>(null);

    // 3Dレイアウト計算
    const graph3DData = use3DLayout({
        is3DMode: true,
        graphData,
        centerWord,
    });

    // Three.jsの読み込み（動的インポートされたコンポーネント内で使用されるため、ここでは参照のみ）
    useEffect(() => {
        import("three").then((THREE) => {
            threeRef.current = THREE;
        });
    }, []);

    // 3Dオブジェクト生成
    const nodeThreeObject = useCallback((node: any) => {
        const THREE = threeRef.current || (window as any).THREE;
        if (!THREE) return null;

        try {
            const group = new THREE.Group();

            // ノードのスタイル取得
            const style = getNodeStyle(node, centerWord, isDarkMode);

            // ボックス作成
            const boxWidth = NODE_SIZE_3D * BOX_WIDTH_MULTIPLIER;
            const boxHeight = NODE_SIZE_3D * BOX_HEIGHT_MULTIPLIER;
            const boxDepth = NODE_SIZE_3D * BOX_DEPTH_MULTIPLIER;
            const radius = Math.min(boxWidth, boxHeight, boxDepth) * 0.1;

            let geometry;
            try {
                // RoundedBoxGeometryがあれば使用、なければBoxGeometry
                if ((THREE as any).RoundedBoxGeometry) {
                    geometry = new (THREE as any).RoundedBoxGeometry(boxWidth, boxHeight, boxDepth, 3, radius);
                } else {
                    geometry = new THREE.BoxGeometry(boxWidth, boxHeight, boxDepth);
                }
            } catch {
                geometry = new THREE.BoxGeometry(boxWidth, boxHeight, boxDepth);
            }

            // 色の変換（hex -> rgb）
            const hexColor = style.gradientStart;
            const r = parseInt(hexColor.slice(1, 3), 16);
            const g = parseInt(hexColor.slice(3, 5), 16);
            const b = parseInt(hexColor.slice(5, 7), 16);

            // 透明度計算（深度に基づく）
            const normalizedZ = node._normalizedZ ?? 0;
            const opacity = Math.max(0.15, 1.0 - normalizedZ * 0.85);

            const material = new THREE.MeshPhongMaterial({
                color: new THREE.Color(hexColor),
                transparent: true,
                opacity: 0.5,
                emissive: new THREE.Color(hexColor),
                emissiveIntensity: 0.2,
            });

            const box = new THREE.Mesh(geometry, material);
            box.castShadow = true;
            box.receiveShadow = true;
            group.add(box);

            // テキストスプライト作成
            const canvas = document.createElement('canvas');
            canvas.width = CANVAS_WIDTH;
            canvas.height = CANVAS_HEIGHT;
            const context = canvas.getContext('2d');

            if (context) {
                const fontSize = FONT_SIZE_3D;
                const fontFamily = "'Noto Sans JP', 'Inter', sans-serif";
                const text = node.title || node.id;

                context.font = `500 ${fontSize}px ${fontFamily}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

                // 影
                context.fillStyle = 'rgba(0, 0, 0, 0.8)';
                context.fillText(text, CANVAS_WIDTH / 2 + 3, CANVAS_HEIGHT / 2 + 3);
                // 本体
                context.fillStyle = '#FFFFFF';
                context.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);

                const texture = new THREE.CanvasTexture(canvas);
                const spriteMaterial = new THREE.SpriteMaterial({
                    map: texture,
                    transparent: true,
                    depthTest: false,
                    depthWrite: false,
                });

                const sprite = new THREE.Sprite(spriteMaterial);
                sprite.scale.set(SPRITE_SCALE * boxWidth * 1.5, SPRITE_SCALE * boxHeight * 1.0, 1);
                sprite.position.set(0, 0, 0);
                group.add(sprite);
            }

            return group;
        } catch (error) {
            console.error("Error creating 3D object:", error);
            return null;
        }
    }, [centerWord, isDarkMode]);

    const linkColor = useCallback((link: any) => {
        const sourceNormalizedZ = link.source._normalizedZ ?? 0;
        const targetNormalizedZ = link.target._normalizedZ ?? 0;
        const avgNormalizedZ = (sourceNormalizedZ + targetNormalizedZ) / 2;
        const opacity = Math.max(0.05, 0.4 - avgNormalizedZ * 0.35);
        return `rgba(99, 102, 241, ${opacity})`;
    }, []);

    const linkWidth = useCallback((link: any) => {
        const sourceNormalizedZ = link.source._normalizedZ ?? 0;
        const targetNormalizedZ = link.target._normalizedZ ?? 0;
        const avgNormalizedZ = (sourceNormalizedZ + targetNormalizedZ) / 2;
        return Math.max(1, 3 - avgNormalizedZ * 2);
    }, []);

    if (!graph3DData || graph3DData.nodes.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center text-gray-500">
                3D表示を準備中...
            </div>
        );
    }

    const fgRef = useRef<any>(null);

    useEffect(() => {
        if (fgRef.current) {
            // d3Force configuration
            const force = fgRef.current.d3Force;
            if (force) {
                fgRef.current.d3Force('charge').strength(-3000);
                fgRef.current.d3Force('link').distance(NODE_DISTANCE).strength(0.1);
            }
        }
    }, [graph3DData]);

    return (
        <div ref={containerRef} className="w-full h-full relative">
            <style jsx global>{`
        .scene-container canvas {
          cursor: default !important;
        }
      `}</style>
            <ForceGraph3D
                ref={fgRef}
                graphData={graph3DData}
                nodeLabel={(node: any) => node.title || node.id}
                nodeThreeObject={nodeThreeObject}
                linkColor={linkColor}
                linkWidth={linkWidth}
                linkDirectionalArrowLength={8}
                linkDirectionalArrowRelPos={1}
                backgroundColor={isDarkMode ? "rgba(0,0,0,0)" : "rgba(255,255,255,0)"}
                showNavInfo={false}
                controlType="orbit"
                onNodeClick={(node: any, event: any) => {
                    const nodeId = node.id;
                    const currentTime = Date.now();
                    lastClickTimeRef.current = currentTime;
                    lastClickedNodeRef.current = nodeId;

                    clickTimeoutRef.current = setTimeout(() => {
                        if (lastClickTimeRef.current === currentTime && lastClickedNodeRef.current === nodeId) {
                            // クリック位置の計算（簡易的）
                            // 実際には3D座標からスクリーン座標への変換が必要だが、
                            // ここではイベント座標を使用
                            let screenX = 0;
                            let screenY = 0;

                            if (event && event.clientX && event.clientY && containerRef.current) {
                                const rect = containerRef.current.getBoundingClientRect();
                                screenX = event.clientX - rect.left;
                                screenY = event.clientY - rect.top;
                            }

                            onNodeSelect(nodeId, { x: screenX, y: screenY });
                        }
                        clickTimeoutRef.current = null;
                    }, 200);
                }}
                onBackgroundClick={() => {
                    onNodeSelect(null, null);
                }}
            />
        </div>
    );
}
