import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Volume2, Mic, CheckCircle2, ArrowRight} from 'lucide-react';
import {BuddyAvatar} from '../components/BuddyAvatar';
import {QA_PROMPTS, VOCAB_ITEMS} from '../data/curriculum';
import {playStarChime, speakBuddy, startListening, type RecognitionHandle} from '../services/voiceService';
import {DEFAULT_LISTEN_WINDOW_MS} from '../engine/listeningPolicy';
import {evaluateChildResponse} from '../engine/teachingEngine';
import type {BuddyExpression, ParentSettings} from '../types/buddy';

interface ListenRepeatViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onEarnStar: (sentences?: number) => void;
  onRecordWord: (wordId: string, quality: 'good' | 'hard' | 'retry') => void;
}

const PRACTICE_ITEMS = [
  ...VOCAB_ITEMS.slice(0, 8).map((v) => ({
    id: v.id,
    kind: 'word' as const,
    prompt: `Can you say ${v.word}?`,
    target: v.word,
    sentence: v.expansionSentence,
    hindi: `${v.hindiDevanagari} (${v.hindiWord})`,
    emoji: v.emoji,
    accentBg: v.accentBg,
    phoneticVariants: v.phoneticVariants,
  })),
  ...QA_PROMPTS.slice(0, 4).map((q) => ({
    id: q.id,
    kind: 'qa' as const,
    prompt: q.question,
    target: q.quickReplies[0].spoken,
    sentence: q.quickReplies[0].spoken,
    hindi: q.hindiHint,
    emoji: q.emoji,
    accentBg: '#EFEBF9',
    phoneticVariants: q.expectedAnswers,
  })),
];

export const ListenRepeatView: React.FC<ListenRepeatViewProps> = ({
  settings,
  onBack,
  onEarnStar,
  onRecordWord,
}) => {
  const [index, setIndex] = useState(0);
  const [expression, setExpression] = useState<BuddyExpression>('idle');
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string>('Tap Listen, then repeat after Buddy!');
  const [doneThisStep, setDoneThisStep] = useState(false);
  const recRef = useRef<RecognitionHandle | null>(null);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const item = PRACTICE_ITEMS[index % PRACTICE_ITEMS.length];

  const handleListen = () => {
    setExpression('speaking');
    speakBuddy(`${item.prompt} ${item.target}.`, {
      rate: Math.max(0.65, settings.speakingSpeed - 0.08),
      onEnd: () => setExpression('idle'),
    });
  };

  const handleSpeak = () => {
    if (listening) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      setExpression('idle');
      setMessage('Tap Speak whenever you are ready!');
      return;
    }
    recRef.current?.stop();
    setListening(true);
    setExpression('listening');
    setMessage('Buddy is listening carefully…');
    recRef.current = startListening({
      lang: 'en-IN',
      silenceMs: DEFAULT_LISTEN_WINDOW_MS,
      onCountdown: (secs) => {
        setMessage(`Buddy is listening (${secs}s)… say "${item.target}"`);
      },
      onResult: (spoken, conf) => {
        recRef.current = null;
        setListening(false);
        const dec = evaluateChildResponse({
          childUtterance: spoken,
          targetWord: item.kind === 'word' ? item.target : undefined,
          targetSentence: item.kind === 'qa' ? item.target : undefined,
          hindiAssist: settings.hindiAssist,
          consecutiveStruggles: 0,
          consecutiveSuccesses: 0,
          confidence: conf,
        });
        setExpression(dec.expression);
        setMessage(dec.buddyText);
        if (dec.praise) {
          playStarChime(settings.soundEffects);
          setDoneThisStep(true);
          onEarnStar(item.kind === 'qa' ? 1 : 0);
          if (item.kind === 'word') onRecordWord(item.id, 'good');
        }
      },
      onSilence: () => {
        recRef.current = null;
        setListening(false);
        setExpression('encouraging');
        setMessage(`Take your time! Say "${item.target}" softly.`);
      },
      onError: (msg) => {
        recRef.current = null;
        setListening(false);
        setExpression('muted');
        setMessage(msg);
      },
    });
  };

  const handleTapRepeat = () => {
    playStarChime(settings.soundEffects);
    setExpression('happy');
    setDoneThisStep(true);
    setMessage(`Super speaking! "${item.sentence}"`);
    onEarnStar(item.kind === 'qa' ? 1 : 0);
    if (item.kind === 'word') onRecordWord(item.id, 'good');
    speakBuddy(`Super speaking! ${item.sentence}`, {rate: settings.speakingSpeed});
  };

  const handleNext = () => {
    setIndex((i) => (i + 1) % PRACTICE_ITEMS.length);
    setDoneThisStep(false);
    setExpression('idle');
    setMessage('Tap Listen, then repeat after Buddy!');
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
          Listen & Repeat
        </h1>
        <span className="text-sm font-semibold text-[#5C6B77] tabular-nums">
          {(index % PRACTICE_ITEMS.length) + 1} / {PRACTICE_ITEMS.length}
        </span>
      </div>

      <div className="max-w-2xl mx-auto soft-card rounded-[2rem] p-6 sm:p-8 text-center space-y-5">
        <div className="flex items-center justify-center gap-6">
          <BuddyAvatar expression={expression} size="md" />
          <div
            className="w-28 h-28 rounded-3xl flex items-center justify-center text-6xl"
            style={{backgroundColor: item.accentBg}}
          >
            {item.emoji}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-bold text-[#2B8CB5]">
            {item.kind === 'word' ? 'Repeat this word' : 'Question & Answer'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#2A333C]">
            {item.prompt}
          </h2>
          <p className="text-xl font-bold text-[#3A9E99]">“{item.target}”</p>
          {settings.hindiAssist !== 'off' && (
            <p className="text-sm font-semibold text-[#8C6410]">{item.hindi}</p>
          )}
        </div>

        <div className="rounded-2xl bg-[#F6F3EC] px-4 py-3 text-sm font-semibold text-[#2A333C]">
          {message}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleListen}
            className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold hover:bg-[#D4EBF4] cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen Slowly</span>
          </button>

          <button
            type="button"
            onClick={handleSpeak}
            className={`inline-flex items-center gap-2 min-h-[56px] px-6 rounded-2xl text-white font-bold soft-btn-shadow cursor-pointer ${
              listening ? 'bg-[#E86F5B]' : 'bg-[#3A9E99] hover:bg-[#2F8580]'
            }`}
          >
            <Mic className="w-5 h-5" />
            <span>{listening ? 'Listening…' : 'Repeat Now'}</span>
          </button>

          <button
            type="button"
            onClick={handleTapRepeat}
            className="inline-flex items-center gap-2 min-h-[56px] px-5 rounded-2xl bg-[#FFF5D6] text-[#8C6410] font-bold border border-[#F0D589] cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>I Repeated!</span>
          </button>
        </div>

        {doneThisStep && (
          <div className="pt-2">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 min-h-[54px] px-8 rounded-2xl bg-[#E86F5B] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
            >
              <span>Next Challenge</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
