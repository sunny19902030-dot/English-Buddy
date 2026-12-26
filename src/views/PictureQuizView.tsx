import React, {useMemo, useState} from 'react';
import {ArrowLeft, Volume2, ArrowRight, CheckCircle2} from 'lucide-react';
import {VOCAB_ITEMS} from '../data/curriculum';
import {playStarChime, speakBuddy} from '../services/voiceService';
import type {ParentSettings, VocabItem} from '../types/buddy';

interface PictureQuizViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onRecordQuizResult: (wordId: string, correct: boolean) => void;
}

function buildQuestion(seedIndex: number): {target: VocabItem; options: VocabItem[]} {
  const pool = VOCAB_ITEMS;
  const target = pool[seedIndex % pool.length];
  const others = pool.filter((v) => v.id !== target.id);
  const opt1 = others[(seedIndex * 3 + 2) % others.length];
  const opt2 = others[(seedIndex * 5 + 7) % others.length];
  const raw = [target, opt1, opt2 === opt1 ? others[0] : opt2];
  // deterministic rotation
  const shift = seedIndex % 3;
  const options = [raw[shift], raw[(shift + 1) % 3], raw[(shift + 2) % 3]];
  return {target, options};
}

export const PictureQuizView: React.FC<PictureQuizViewProps> = ({
  settings,
  onBack,
  onRecordQuizResult,
}) => {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [hintText, setHintText] = useState<string>('');

  const {target, options} = useMemo(() => buildQuestion(round), [round]);

  const askQuestion = () => {
    speakBuddy(`Where is the ${target.word}? Tap the ${target.word}!`, {
      rate: settings.speakingSpeed,
    });
  };

  const handlePick = (item: VocabItem) => {
    setSelectedId(item.id);
    if (item.id === target.id) {
      setStatus('correct');
      setScore((s) => s + 1);
      setHintText(`Yes! ${target.expansionSentence}`);
      playStarChime(settings.soundEffects);
      onRecordQuizResult(target.id, true);
      speakBuddy(`Yes! ${target.expansionSentence}`, {rate: settings.speakingSpeed});
    } else {
      setStatus('retry');
      setHintText(
        settings.hindiAssist === 'off'
          ? `Nice try! Look for the ${target.word}.`
          : `अच्छी कोशिश! "${target.hindiDevanagari}" (${target.word}) ढूँढो।`
      );
      onRecordQuizResult(target.id, false);
      speakBuddy(`Nice try! Can you find the ${target.word}?`, {
        rate: settings.speakingSpeed,
      });
    }
  };

  const handleNext = () => {
    setRound((r) => r + 1);
    setSelectedId(null);
    setStatus('idle');
    setHintText('');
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
          Picture Quiz
        </h1>

        <span className="text-sm font-bold text-[#2F754B] tabular-nums">
          Score: {score}
        </span>
      </div>

      <div className="max-w-3xl mx-auto soft-card rounded-[2rem] p-6 sm:p-8 text-center space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-bold text-[#8C6410]">
            Offline Quiz · Level 2 Object Identification
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#2A333C]">
            Find the {target.word}!
          </h2>
          {settings.hindiAssist !== 'off' && (
            <p className="text-base font-semibold text-[#5C6B77]">
              ({target.hindiDevanagari} — {target.hindiWord})
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={askQuestion}
          className="inline-flex items-center gap-2 min-h-[50px] px-6 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold hover:bg-[#D4EBF4] cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          <span>Hear the Question</span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {options.map((item) => {
            const isPicked = selectedId === item.id;
            const isCorrectChoice = status === 'correct' && item.id === target.id;
            const isGentleRetry = status === 'retry' && isPicked;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item)}
                className={`rounded-3xl p-6 border-2 flex flex-col items-center justify-center gap-3 min-h-[180px] transition-all cursor-pointer ${
                  isCorrectChoice
                    ? 'bg-[#E7F5EC] border-[#4E9F6E] scale-[1.03]'
                    : isGentleRetry
                      ? 'bg-[#FFF5D6] border-[#F5B83D]'
                      : 'bg-[#FBF9F4] border-[#EAE4D8] hover:border-[#3A9E99]'
                }`}
              >
                <span className="text-7xl select-none" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="font-display text-xl font-semibold text-[#2A333C]">
                  {item.word}
                </span>
                {isCorrectChoice && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2F754B]">
                    <CheckCircle2 className="w-4 h-4" /> Great job!
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hintText && (
          <div
            className={`rounded-2xl px-4 py-3 text-base font-bold ${
              status === 'correct'
                ? 'bg-[#E7F5EC] text-[#2F754B]'
                : 'bg-[#FFF5D6] text-[#8C6410]'
            }`}
          >
            {hintText}
          </div>
        )}

        {status === 'correct' && (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 min-h-[56px] px-8 rounded-2xl bg-[#E86F5B] text-white font-display text-xl font-semibold soft-btn-shadow cursor-pointer"
          >
            <span>Next Picture</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
