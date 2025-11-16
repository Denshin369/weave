"use client";

interface WordCardProps {
  word: string;
  meaning?: string;
  isCaptured: boolean;
  onCapture: () => void;
  onUncapture?: () => void;
  onExplore?: () => void;
  onClose: () => void;
}

export default function WordCard({
  word,
  meaning,
  isCaptured,
  onCapture,
  onUncapture,
  onExplore,
  onClose,
}: WordCardProps) {
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50" onClick={onClose}>
      <div 
        className="bg-white rounded-lg shadow-lg p-6 max-w-sm w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-2xl font-bold">{word}</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-xl"
          >
            ×
          </button>
        </div>
        
        {meaning && (
          <p className="text-gray-700 mb-6">{meaning}</p>
        )}
        
        <div className="flex gap-2">
          {onExplore && (
            <button
              onClick={onExplore}
              className="flex-1 py-3 px-4 rounded-lg font-semibold transition-all bg-green-500 text-white hover:bg-green-600"
            >
              探索
            </button>
          )}
          {isCaptured && onUncapture ? (
            <button
              onClick={onUncapture}
              className="flex-1 py-3 px-4 rounded-lg font-semibold transition-all bg-red-500 text-white hover:bg-red-600"
            >
              ✕ キャプチャ解除
            </button>
          ) : (
            <button
              onClick={onCapture}
              className="flex-1 py-3 px-4 rounded-lg font-semibold transition-all bg-blue-500 text-white hover:bg-blue-600"
            >
              ☆ キャプチャ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

