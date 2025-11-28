"use client";

import { useEffect, useState } from "react";

interface SparkleEffectProps {
  show: boolean;
  position?: { x: number; y: number } | null;
  onComplete: () => void;
}

export default function SparkleEffect({ show, position, onComplete }: SparkleEffectProps) {
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; delay: number; size: number; color: string }>>([]);

  useEffect(() => {
    if (show) {
      const centerX = position?.x || window.innerWidth / 2;
      const centerY = position?.y || window.innerHeight / 2;

      // Notion-like celebration colors (Gold, Yellow, Confetti style)
      const colors = ["#F5C518", "#E3B341", "#F0D060", "#D4AF37", "#FFD700"];

      const newParticles = Array.from({ length: 40 }, (_, i) => {
        const angle = (i / 40) * Math.PI * 2;
        const distance = 60 + Math.random() * 120;
        const x = centerX + Math.cos(angle) * distance;
        const y = centerY + Math.sin(angle) * distance;

        return {
          id: i,
          x: x,
          y: y,
          delay: Math.random() * 0.4,
          size: 4 + Math.random() * 6, // Slightly smaller
          color: colors[Math.floor(Math.random() * colors.length)],
        };
      });
      setParticles(newParticles);

      const timer = setTimeout(() => {
        onComplete();
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [show, position, onComplete]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50">
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute rounded-full"
          style={{
            left: `${particle.x}px`,
            top: `${particle.y}px`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            animationDelay: `${particle.delay}s`,
            transform: "translate(-50%, -50%)",
            background: `radial-gradient(circle, ${particle.color} 0%, transparent 70%)`,
            boxShadow: `0 0 ${particle.size * 2}px ${particle.color}`,
            animation: "sparklePulse 1.5s ease-out forwards",
          }}
        />
      ))}
      <style jsx>{`
        @keyframes sparklePulse {
          0% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(0);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.5);
          }
        }
      `}</style>
    </div>
  );
}

