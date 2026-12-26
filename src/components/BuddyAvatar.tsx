import React from 'react';
import type {BuddyExpression} from '../types/buddy';

interface BuddyAvatarProps {
  expression: BuddyExpression;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-16 h-16',
  md: 'w-28 h-28',
  lg: 'w-44 h-44',
  xl: 'w-56 h-56 sm:w-64 sm:h-64',
};

export const BuddyAvatar: React.FC<BuddyAvatarProps> = ({
  expression,
  size = 'lg',
  className = '',
}) => {
  const isSpeaking = expression === 'speaking';
  const isListening = expression === 'listening';
  const isThinking = expression === 'thinking';
  const isHappy = expression === 'happy';
  const isEncouraging = expression === 'encouraging';
  const isMuted = expression === 'muted' || expression === 'offline';

  const bodyAnimation = isHappy
    ? 'animate-buddy-happy'
    : isSpeaking
      ? 'animate-buddy-float'
      : isListening
        ? ''
        : 'animate-buddy-float';

  const headTilt = isListening
    ? 'rotate(-6 100 108)'
    : isThinking
      ? 'rotate(5 100 108)'
      : isEncouraging
        ? 'rotate(-3 100 108)'
        : 'rotate(0 100 108)';

  return (
    <div
      className={`relative flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
      role="img"
      aria-label={`Buddy the bear cub is ${expression}`}
    >
      {/* Gentle listening halo ring */}
      {isListening && (
        <span
          className="absolute inset-0 rounded-full border-4 border-[#3A9E99]/50 animate-buddy-listen pointer-events-none"
          aria-hidden="true"
        />
      )}
      {isSpeaking && (
        <span
          className="absolute inset-1 rounded-full bg-[#FFF5D6]/70 animate-buddy-listen pointer-events-none"
          aria-hidden="true"
        />
      )}

      <svg
        viewBox="0 0 200 200"
        className={`relative w-full h-full drop-shadow-sm transition-transform duration-300 ${bodyAnimation}`}
      >
        {/* Warm pastel halo disc */}
        <circle
          cx="100"
          cy="104"
          r="84"
          fill={
            isListening
              ? '#E1F5F3'
              : isSpeaking
                ? '#FFF5D6'
                : isHappy
                  ? '#E7F5EC'
                  : isMuted
                    ? '#EEF1F6'
                    : '#E6F4F9'
          }
        />

        {/* Animated Head & Body Group */}
        <g transform={headTilt} style={{transition: 'transform 300ms ease-out'}}>
          {/* Cute round shoulders */}
          <ellipse cx="100" cy="170" rx="52" ry="30" fill="#D4A366" />
          {/* Cozy teal knitted scarf */}
          <path
            d="M54 146 Q100 166 146 146 L150 163 Q100 183 50 163 Z"
            fill="#4DB6AC"
          />
          <path
            d="M66 153 L64 166 M84 157 L83 171 M100 159 L100 173 M116 157 L117 171 M134 153 L136 166"
            stroke="#368E86"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Scarf tail */}
          <rect x="118" y="156" width="16" height="28" rx="7" fill="#3FA69C" transform="rotate(8 126 170)" />

          {/* Waving little paw */}
          <g className={isHappy || isEncouraging || isSpeaking ? 'animate-buddy-wave' : ''}>
            <ellipse cx="42" cy="140" rx="14" ry="18" fill="#D4A366" transform="rotate(-24 42 140)" />
            <circle cx="38" cy="134" r="5" fill="#F4C7C3" />
            <circle cx="44" cy="130" r="3" fill="#F4C7C3" />
            <circle cx="34" cy="139" r="3" fill="#F4C7C3" />
          </g>

          {/* Left ear */}
          <circle cx="56" cy="58" r="22" fill="#D4A366" />
          <circle cx="56" cy="58" r="12" fill="#F3B8B2" />

          {/* Right ear */}
          <circle cx="144" cy="58" r="22" fill="#D4A366" />
          <circle cx="144" cy="58" r="12" fill="#F3B8B2" />

          {/* Head */}
          <ellipse cx="100" cy="100" rx="58" ry="53" fill="#E3B678" />
          {/* Soft fur tuft */}
          <path d="M92 49 Q98 37 104 49 Q109 42 111 51" fill="#E3B678" />

          {/* Cream snout */}
          <ellipse cx="100" cy="114" rx="26" ry="20" fill="#FFF3DA" />

          {/* Rosy cheeks */}
          <ellipse cx="64" cy="110" rx="10" ry="6.5" fill="#F29489" opacity="0.65" />
          <ellipse cx="136" cy="110" rx="10" ry="6.5" fill="#F29489" opacity="0.65" />

          {/* Eyes */}
          {isHappy ? (
            <g stroke="#3F2E27" strokeWidth="4.5" strokeLinecap="round" fill="none">
              <path d="M68 94 Q76 84 84 94" />
              <path d="M116 94 Q124 84 132 94" />
            </g>
          ) : isMuted ? (
            <g stroke="#5C6B77" strokeWidth="4" strokeLinecap="round" fill="none">
              <path d="M69 94 Q76 100 83 94" />
              <path d="M117 94 Q124 100 131 94" />
            </g>
          ) : (
            <g className="animate-buddy-blink">
              <circle cx={isThinking ? 79 : 76} cy={isThinking ? 89 : 92} r="7.5" fill="#3F2E27" />
              <circle cx={isThinking ? 77 : 74} cy={isThinking ? 86 : 89} r="2.6" fill="#FFFFFF" />
              <circle cx={isThinking ? 127 : 124} cy={isThinking ? 89 : 92} r="7.5" fill="#3F2E27" />
              <circle cx={isThinking ? 125 : 122} cy={isThinking ? 86 : 89} r="2.6" fill="#FFFFFF" />
            </g>
          )}

          {/* Friendly eyebrows */}
          <path
            d={isListening ? 'M67 79 Q76 73 84 79' : 'M68 80 Q76 76 83 80'}
            stroke="#8B6342"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={isListening ? 'M116 79 Q124 73 133 79' : 'M117 80 Q124 76 132 80'}
            stroke="#8B6342"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />

          {/* Nose */}
          <ellipse cx="100" cy="105" rx="9" ry="6.5" fill="#5D4037" />
          <ellipse cx="97" cy="103" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.45" />

          {/* Mouth expressing state */}
          {isSpeaking ? (
            <ellipse cx="100" cy="120" rx="10" ry="8" fill="#6D3B35">
              <animate
                attributeName="ry"
                values="3.5;9;4.5;10;3.5"
                dur="0.55s"
                repeatCount="indefinite"
              />
            </ellipse>
          ) : isHappy ? (
            <path d="M86 116 Q100 132 114 116 Z" fill="#E86F5B" stroke="#5D4037" strokeWidth="3" strokeLinejoin="round" />
          ) : isListening ? (
            <path d="M90 119 Q100 125 110 119" stroke="#5D4037" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          ) : isThinking ? (
            <circle cx="103" cy="120" r="4" fill="#5D4037" />
          ) : (
            <path d="M86 117 Q100 129 114 117" stroke="#5D4037" strokeWidth="3.8" strokeLinecap="round" fill="none" />
          )}
        </g>

        {/* Subtle state sparkle / thought dot when thinking */}
        {isThinking && (
          <g fill="#7C6BC4">
            <circle cx="158" cy="44" r="5" />
            <circle cx="169" cy="34" r="7" />
            <circle cx="149" cy="54" r="3" />
          </g>
        )}
      </svg>
    </div>
  );
};
