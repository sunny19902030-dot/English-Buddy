import React from 'react';

interface CelebrationOverlayProps {
  visible: boolean;
  message?: string;
}

const PIECES = [
  {left: '12%', delay: '0s', emoji: '⭐'},
  {left: '26%', delay: '0.12s', emoji: '🌟'},
  {left: '40%', delay: '0.06s', emoji: '✨'},
  {left: '56%', delay: '0.18s', emoji: '🎉'},
  {left: '70%', delay: '0.08s', emoji: '💛'},
  {left: '84%', delay: '0.15s', emoji: '⭐'},
];

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({visible, message}) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 top-16 z-50 flex flex-col items-center pointer-events-none px-4"
      aria-live="polite"
    >
      <div className="relative w-full max-w-md h-28 overflow-hidden">
        {PIECES.map((p, idx) => (
          <span
            key={idx}
            className="absolute top-0 text-2xl animate-confetti"
            style={{left: p.left, animationDelay: p.delay}}
          >
            {p.emoji}
          </span>
        ))}
      </div>
      {message && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FFF5D6] text-[#8C6410] border border-[#F0D589] rounded-2xl px-6 py-2.5 shadow-lg font-display text-lg font-semibold">
          {message}
        </div>
      )}
    </div>
  );
};
