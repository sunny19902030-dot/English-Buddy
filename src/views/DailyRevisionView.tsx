import React, {useMemo, useState} from 'react';
import {ArrowLeft, Volume2, CheckCircle2, RotateCcw} from 'lucide-react';
import {VOCAB_ITEMS} from '../data/curriculum';
import {getWordsDueForRevision} from '../engine/spacedRepetition';
import {playStarChime, speakBuddy} from '../services/voiceService';
import type {ParentSettings, WordProgress} from '../types/buddy';

interface DailyRevisionViewProps {
  settings: ParentSettings;
  wordProgress: Record<string, WordProgress>;
  onBack: () => void;
  onRecordWord: (wordId: string, quality: 'good' | 'hard' | 'retry') => void;
  onCompleteSegment: () => void;
}

export const DailyRevisionView: React.FC<DailyRevisionViewProps> = ({
  settings,
  wordProgress,
  onBack,
  onRecordWord,
  onCompleteSegment,
}) => {
  const dueWords = useMemo(
    () => getWordsDueForRevision(VOCAB_ITEMS, wordProgress, Date.now(), 6),
    [wordProgress]
  );
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);

  const current = dueWords[idx];

  const handleMark = (quality: 'good' | 'hard') => {
    if (!current) return;
    if (quality === 'good') playStarChime(settings.soundEffects);
    onRecordWord(current.id, quality);
    if (idx + 1 < dueWords.length) {
      setIdx(idx + 1);
    } else {
      setDone(true);
      onCompleteSegment();
      speakBuddy('Awesome revision! Your memory is getting super strong!', {
        rate: settings.speakingSpeed,
      });
    }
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
          Daily Revision
        </h1>
        <span className="text-sm font-semibold text-[#5C6B77] tabular-nums">
          {done ? dueWords.length : idx + 1} / {dueWords.length}
        </span>
      </div>

      <div className="max-w-xl mx-auto soft-card rounded-[2rem] p-6 sm:p-8 text-center space-y-5">
        {done || !current ? (
          <div className="space-y-4 py-6">
            <div className="text-6xl" aria-hidden="true">🌼</div>
            <h2 className="font-display text-3xl font-bold text-[#2A333C]">
              All Revised for Today!
            </h2>
            <p className="text-[#5C6B77]">
              Spaced repetition helps these friendly words stay forever.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[54px] px-8 rounded-2xl bg-[#3A9E99] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
            >
              Back Home
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm font-bold text-[#2B8CB5]">
              Do you remember this word?
            </p>
            <div
              className="mx-auto w-44 h-44 rounded-[2rem] flex items-center justify-center text-8xl"
              style={{backgroundColor: current.accentBg}}
            >
              {current.emoji}
            </div>
            <h2 className="font-display text-4xl font-bold text-[#2A333C]">
              {current.word}
            </h2>
            {settings.hindiAssist !== 'off' && (
              <p className="text-base font-semibold text-[#8C6410]">
                {current.hindiDevanagari} ({current.hindiWord})
              </p>
            )}
            <p className="text-sm text-[#5C6B77]">“{current.expansionSentence}”</p>

            <button
              type="button"
              onClick={() =>
                speakBuddy(`${current.word}. ${current.expansionSentence}`, {
                  rate: settings.speakingSpeed,
                })
              }
              className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold cursor-pointer"
            >
              <Volume2 className="w-5 h-5" />
              <span>Hear Word</span>
            </button>

            <div className="grid grid-cols-2 gap-3 pt-3">
              <button
                type="button"
                onClick={() => handleMark('hard')}
                className="min-h-[58px] rounded-2xl bg-[#FFF5D6] border border-[#F0D589] text-[#8C6410] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Practise More</span>
              </button>
              <button
                type="button"
                onClick={() => handleMark('good')}
                className="min-h-[58px] rounded-2xl bg-[#4E9F6E] text-white font-bold soft-btn-shadow inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>I Remember!</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
