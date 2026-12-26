import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Mic,
  Volume2,
  CheckCircle2,
  Languages,
} from 'lucide-react';
import {VOCAB_CATEGORIES, VOCAB_ITEMS} from '../data/curriculum';
import {playStarChime, speakBuddy, startListening, type RecognitionHandle} from '../services/voiceService';
import {DEFAULT_LISTEN_WINDOW_MS} from '../engine/listeningPolicy';
import {evaluateChildResponse} from '../engine/teachingEngine';
import type {
  ParentSettings,
  VocabCategoryId,
  WordProgress,
} from '../types/buddy';

interface LearnWordsViewProps {
  settings: ParentSettings;
  wordProgress: Record<string, WordProgress>;
  initialCategory?: VocabCategoryId;
  initialIndex?: number;
  isOnline: boolean;
  aiAvailable: boolean;
  onBack: () => void;
  onRecordWord: (wordId: string, quality: 'good' | 'hard' | 'retry') => void;
  onSaveResume: (category: VocabCategoryId, index: number, label: string) => void;
  onCompleteSegment: () => void;
}

export const LearnWordsView: React.FC<LearnWordsViewProps> = ({
  settings,
  wordProgress,
  initialCategory = 'fruits',
  initialIndex = 0,
  isOnline,
  aiAvailable,
  onBack,
  onRecordWord,
  onSaveResume,
  onCompleteSegment,
}) => {
  const [category, setCategory] = useState<VocabCategoryId>(initialCategory);
  const [index, setIndex] = useState(initialIndex);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [showHindi, setShowHindi] = useState(settings.hindiAssist !== 'off');
  const recRef = useRef<RecognitionHandle | null>(null);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const items = useMemo(
    () => VOCAB_ITEMS.filter((v) => v.category === category),
    [category]
  );
  const safeIndex = Math.min(index, Math.max(0, items.length - 1));
  const current = items[safeIndex];
  const progress = current ? wordProgress[current.id] : undefined;

  useEffect(() => {
    if (current) {
      const cat = VOCAB_CATEGORIES.find((c) => c.id === category);
      onSaveResume(category, safeIndex, `${cat?.label ?? 'Words'} · ${current.word}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, safeIndex]);

  const speakWord = (slow = false) => {
    if (!current) return;
    const text = `This is ${current.article ? current.article + ' ' : ''}${current.word}. Can you say ${current.word}?`;
    speakBuddy(text, {
      rate: slow ? 0.65 : settings.speakingSpeed,
      voiceName: settings.voiceName,
      useOnlineTts: settings.liveAiEnabled && settings.parentalConsentAccepted && isOnline && aiAvailable,
      parentalConsent: settings.parentalConsentAccepted,
    });
  };

  const handlePracticeMic = () => {
    if (!current) return;
    if (listening) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      setFeedback('Tap Speak whenever you are ready!');
      return;
    }
    recRef.current?.stop();
    setListening(true);
    setFeedback(`Listening… say ${current.word}!`);
    recRef.current = startListening({
      lang: 'en-IN',
      silenceMs: DEFAULT_LISTEN_WINDOW_MS,
      onCountdown: (secs) => {
        setFeedback(`Listening (${secs}s)… say ${current.word}!`);
      },
      onResult: (spoken, confidence) => {
        recRef.current = null;
        setListening(false);
        const decision = evaluateChildResponse({
          childUtterance: spoken,
          targetWord: current.word,
          vocabMatch: current,
          hindiAssist: settings.hindiAssist,
          consecutiveStruggles: 0,
          consecutiveSuccesses: 0,
          confidence,
        });
        setFeedback(decision.buddyText);
        if (decision.praise) {
          playStarChime(settings.soundEffects);
          onRecordWord(current.id, 'good');
          speakBuddy(decision.buddyText, {rate: settings.speakingSpeed});
        } else {
          onRecordWord(current.id, 'retry');
        }
      },
      onSilence: () => {
        recRef.current = null;
        setListening(false);
        setFeedback(`No worries! Tap the speaker and try saying ${current.word}.`);
      },
      onError: (msg) => {
        recRef.current = null;
        setListening(false);
        setFeedback(msg);
      },
    });
  };

  const handleISaidIt = () => {
    if (!current) return;
    playStarChime(settings.soundEffects);
    onRecordWord(current.id, 'good');
    setFeedback(`Wonderful! ${current.expansionSentence}`);
    speakBuddy(`Wonderful! ${current.expansionSentence}`, {rate: settings.speakingSpeed});
  };

  const handleNext = () => {
    setFeedback(null);
    if (safeIndex + 1 < items.length) {
      setIndex(safeIndex + 1);
    } else {
      onCompleteSegment();
      setIndex(0);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer hover:bg-[#F6F2E9]"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Home</span>
        </button>

        <h1 className="font-display text-2xl font-semibold text-[#2A333C]">
          Learn New Words
        </h1>

        <button
          type="button"
          onClick={() => setShowHindi((s) => !s)}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-sm font-semibold border cursor-pointer ${
            showHindi
              ? 'bg-[#FFF5D6] border-[#F0D589] text-[#8C6410]'
              : 'bg-white border-[#EAE4D8] text-[#5C6B77]'
          }`}
        >
          <Languages className="w-4 h-4" />
          <span>Hindi</span>
        </button>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {VOCAB_CATEGORIES.map((cat) => {
          const active = cat.id === category;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setIndex(0);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-2 min-h-[46px] px-4 rounded-2xl border font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-[#2A333C] text-white border-[#2A333C]'
                  : `${cat.bgClass} ${cat.textClass} border-transparent hover:brightness-95`
              }`}
            >
              <span className="text-lg" aria-hidden="true">{cat.emoji}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Big Tactile Flashcard */}
      {current && (
        <div className="max-w-2xl mx-auto soft-card rounded-[2rem] p-6 sm:p-8 text-center space-y-5">
          <div className="flex items-center justify-between text-sm text-[#5C6B77] tabular-nums">
            <span>
              Word {safeIndex + 1} of {items.length}
            </span>
            {progress?.mastered ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2F754B]">
                <CheckCircle2 className="w-4 h-4" /> Learned
              </span>
            ) : (
              <span>{progress?.attempts ? `Practised ${progress.attempts}×` : 'New word'}</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => speakWord(false)}
            className="mx-auto w-44 h-44 sm:w-52 sm:h-52 rounded-[2.25rem] flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer border-2 border-black/5"
            style={{backgroundColor: current.accentBg}}
            aria-label={`Hear ${current.word}`}
          >
            <span className="text-8xl sm:text-9xl select-none" aria-hidden="true">
              {current.emoji}
            </span>
          </button>

          <div className="space-y-1.5">
            <h2 className="font-display text-4xl sm:text-5xl font-bold text-[#2A333C]">
              {current.word}
            </h2>
            {showHindi && (
              <p className="text-lg font-semibold text-[#8C6410]">
                {current.hindiDevanagari} ({current.hindiWord})
              </p>
            )}
            <p className="text-base text-[#5C6B77] pt-1">
              “{current.expansionSentence}”
            </p>
          </div>

          {feedback && (
            <div className="rounded-2xl bg-[#E7F5EC] text-[#2F754B] px-4 py-3 text-sm font-bold">
              {feedback}
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => speakWord(true)}
              className="inline-flex items-center gap-2 min-h-[54px] px-5 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold hover:bg-[#D4EBF4] cursor-pointer"
            >
              <Volume2 className="w-5 h-5" />
              <span>Slow</span>
            </button>

            <button
              type="button"
              onClick={handlePracticeMic}
              className={`inline-flex items-center gap-2 min-h-[54px] px-6 rounded-2xl text-white font-bold soft-btn-shadow cursor-pointer ${
                listening ? 'bg-[#E86F5B]' : 'bg-[#3A9E99] hover:bg-[#2F8580]'
              }`}
            >
              <Mic className="w-5 h-5" />
              <span>{listening ? 'Listening…' : 'Say It'}</span>
            </button>

            <button
              type="button"
              onClick={handleISaidIt}
              className="inline-flex items-center gap-2 min-h-[54px] px-5 rounded-2xl bg-[#FFF5D6] text-[#8C6410] font-bold border border-[#F0D589] hover:bg-[#FDEBA9] cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>I Said It!</span>
            </button>
          </div>

          {/* Prev / Next */}
          <div className="flex items-center justify-between pt-4 border-t border-[#EFECE4]">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => {
                setFeedback(null);
                setIndex(Math.max(0, safeIndex - 1));
              }}
              className="inline-flex items-center gap-1 min-h-[48px] px-4 rounded-2xl bg-[#F4F1EA] text-[#2A333C] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 min-h-[48px] px-6 rounded-2xl bg-[#E86F5B] text-white font-bold soft-btn-shadow hover:bg-[#D95E4A] cursor-pointer"
            >
              <span>{safeIndex + 1 === items.length ? 'Finish Set' : 'Next Word'}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
