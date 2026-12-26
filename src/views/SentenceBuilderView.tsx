import React, {useMemo, useState} from 'react';
import {ArrowLeft, Volume2, RotateCcw, ArrowRight, CheckCircle2} from 'lucide-react';
import {SENTENCE_PATTERNS} from '../data/curriculum';
import {playStarChime, playTapPop, speakBuddy} from '../services/voiceService';
import type {ParentSettings} from '../types/buddy';

interface SentenceBuilderViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onCompleteSentence: () => void;
}

export const SentenceBuilderView: React.FC<SentenceBuilderViewProps> = ({
  settings,
  onBack,
  onCompleteSentence,
}) => {
  const [idx, setIdx] = useState(0);
  const [chosenIndices, setChosenIndices] = useState<number[]>([]);
  const [completed, setCompleted] = useState(false);

  const current = SENTENCE_PATTERNS[idx % SENTENCE_PATTERNS.length];

  // Deterministic friendly shuffle of token indices
  const shuffledOrder = useMemo(() => {
    const arr = current.displayTokens.map((_, i) => i);
    if (arr.length <= 2) return arr.reverse();
    return [arr[arr.length - 1], ...arr.slice(0, arr.length - 1)];
  }, [current]);

  const handleTapTile = (tokenIdx: number) => {
    if (completed || chosenIndices.includes(tokenIdx)) return;
    const expectedNext = chosenIndices.length;
    const token = current.displayTokens[tokenIdx];

    if (tokenIdx === expectedNext) {
      playTapPop(settings.soundEffects);
      speakBuddy(token.text.replace('.', ''), {rate: settings.speakingSpeed});
      const updated = [...chosenIndices, tokenIdx];
      setChosenIndices(updated);

      if (updated.length === current.displayTokens.length) {
        setCompleted(true);
        playStarChime(settings.soundEffects);
        onCompleteSentence();
        window.setTimeout(() => {
          speakBuddy(`Wonderful! ${current.pattern}`, {rate: settings.speakingSpeed});
        }, 350);
      }
    } else {
      // Gentle guidance without harsh buzzers
      const hintToken = current.displayTokens[expectedNext];
      speakBuddy(`Try "${hintToken.text.replace('.', '')}" next!`, {
        rate: settings.speakingSpeed,
      });
    }
  };

  const resetCurrent = () => {
    setChosenIndices([]);
    setCompleted(false);
  };

  const nextSentence = () => {
    setIdx((i) => (i + 1) % SENTENCE_PATTERNS.length);
    setChosenIndices([]);
    setCompleted(false);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Home</span>
        </button>

        <h1 className="font-display text-2xl font-semibold text-[#2A333C]">
          Sentence Builder
        </h1>

        <span className="text-sm font-semibold text-[#5C6B77] tabular-nums">
          {(idx % SENTENCE_PATTERNS.length) + 1} / {SENTENCE_PATTERNS.length}
        </span>
      </div>

      <div className="max-w-3xl mx-auto soft-card rounded-[2rem] p-6 sm:p-8 text-center space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-bold text-[#55429E]">
            Level 3 · {current.category}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A333C]">
            {current.promptQuestion}
          </h2>
          {settings.hindiAssist !== 'off' && (
            <p className="text-base font-semibold text-[#8C6410]">
              {current.hindiMeaning}
            </p>
          )}
        </div>

        {/* Built Sentence Tray */}
        <div className="min-h-[88px] rounded-3xl bg-[#F5F2EA] border-2 border-dashed border-[#D8D0C0] p-4 flex flex-wrap items-center justify-center gap-3">
          {chosenIndices.length === 0 ? (
            <span className="text-sm font-semibold text-[#7A8793]">
              Tap the glowing picture block first…
            </span>
          ) : (
            chosenIndices.map((ti) => {
              const t = current.displayTokens[ti];
              return (
                <div
                  key={ti}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E7F5EC] border border-[#96CFA8] text-[#225838] font-display text-xl font-semibold"
                >
                  <span aria-hidden="true">{t.emoji}</span>
                  <span>{t.text}</span>
                </div>
              );
            })
          )}
        </div>

        {/* Word Block Choices */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {shuffledOrder.map((tokenIdx) => {
            const token = current.displayTokens[tokenIdx];
            const used = chosenIndices.includes(tokenIdx);
            const isNextHint = !completed && tokenIdx === chosenIndices.length;

            return (
              <button
                key={tokenIdx}
                type="button"
                disabled={used}
                onClick={() => handleTapTile(tokenIdx)}
                className={`min-h-[72px] px-5 py-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-default ${
                  isNextHint
                    ? 'bg-[#FFF5D6] border-[#F5B83D] scale-[1.03]'
                    : 'bg-white border-[#EAE4D8] hover:border-[#7C6BC4]'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">{token.emoji}</span>
                <span className="font-display text-lg font-bold text-[#2A333C]">{token.text}</span>
                {settings.hindiAssist === 'full' && (
                  <span className="text-xs text-[#5C6B77]">{token.hindi}</span>
                )}
              </button>
            );
          })}
        </div>

        {completed && (
          <div className="rounded-2xl bg-[#E7F5EC] text-[#2F754B] px-5 py-4 font-display text-xl font-semibold inline-flex items-center gap-2">
            <CheckCircle2 className="w-6 h-6" />
            <span>You built: “{current.pattern}”</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => speakBuddy(current.pattern, {rate: settings.speakingSpeed})}
            className="inline-flex items-center gap-2 min-h-[50px] px-5 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>Hear Sentence</span>
          </button>

          <button
            type="button"
            onClick={resetCurrent}
            className="inline-flex items-center gap-2 min-h-[50px] px-5 rounded-2xl bg-[#F4F1EA] text-[#2A333C] font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>

          {completed && (
            <button
              type="button"
              onClick={nextSentence}
              className="inline-flex items-center gap-2 min-h-[54px] px-7 rounded-2xl bg-[#E86F5B] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
            >
              <span>Next Sentence</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
