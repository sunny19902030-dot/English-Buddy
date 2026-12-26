import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Volume2, Mic, CheckCircle2, ArrowRight} from 'lucide-react';
import {BuddyAvatar} from '../components/BuddyAvatar';
import {ROLEPLAY_SCENARIOS} from '../data/curriculum';
import {playStarChime, speakBuddy, startListening, type RecognitionHandle} from '../services/voiceService';
import {DEFAULT_LISTEN_WINDOW_MS} from '../engine/listeningPolicy';
import type {ParentSettings, RolePlayScenario} from '../types/buddy';

interface RolePlayViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onCompleteRolePlay: () => void;
}

export const RolePlayView: React.FC<RolePlayViewProps> = ({
  settings,
  onBack,
  onCompleteRolePlay,
}) => {
  const [scenario, setScenario] = useState<RolePlayScenario | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [replied, setReplied] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [finished, setFinished] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<RecognitionHandle | null>(null);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const openScenario = (s: RolePlayScenario) => {
    setScenario(s);
    setStepIdx(0);
    setReplied(false);
    setFeedback('');
    setFinished(false);
    speakBuddy(s.steps[0].buddyLine, {rate: settings.speakingSpeed});
  };

  if (!scenario) {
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
            Everyday Role Play
          </h1>
          <span className="w-16" aria-hidden="true" />
        </div>

        <p className="text-sm text-[#5C6B77] text-center max-w-xl mx-auto">
          Level 5 — Practise real-life polite English conversations for home, school, and the market!
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROLEPLAY_SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openScenario(s)}
              className="soft-card rounded-3xl p-5 text-left flex items-start gap-4 hover:border-[#3A9E99] transition-colors cursor-pointer min-h-[120px]"
            >
              <div className={`w-14 h-14 rounded-2xl ${s.bgClass} flex items-center justify-center text-3xl shrink-0`}>
                {s.emoji}
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#2A333C]">{s.title}</h2>
                {settings.hindiAssist !== 'off' && (
                  <p className="text-xs font-semibold text-[#8C6410]">{s.hindiTitle}</p>
                )}
                <p className="text-sm text-[#5C6B77]">{s.summary}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const step = scenario.steps[stepIdx];

  const handleReply = (spokenText: string) => {
    setReplied(true);
    setFeedback(`Awesome! You said: "${spokenText}"`);
    playStarChime(settings.soundEffects);
    speakBuddy(`Awesome! ${spokenText}! You did so well!`, {rate: settings.speakingSpeed});
  };

  const handleMic = () => {
    if (listening) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      setFeedback('Tap Speak whenever you are ready!');
      return;
    }
    recRef.current?.stop();
    setListening(true);
    recRef.current = startListening({
      lang: 'en-IN',
      silenceMs: DEFAULT_LISTEN_WINDOW_MS,
      onCountdown: (secs) => {
        setFeedback(`Listening (${secs}s)… say "${step.targetPhrase}"`);
      },
      onResult: (transcript) => {
        recRef.current = null;
        setListening(false);
        handleReply(transcript);
      },
      onSilence: () => {
        recRef.current = null;
        setListening(false);
        setFeedback(`No rush! Try tapping a button or say "${step.targetPhrase}".`);
      },
      onError: (msg) => {
        recRef.current = null;
        setListening(false);
        setFeedback(msg);
      },
    });
  };

  const handleNext = () => {
    if (stepIdx + 1 < scenario.steps.length) {
      const next = stepIdx + 1;
      setStepIdx(next);
      setReplied(false);
      setFeedback('');
      speakBuddy(scenario.steps[next].buddyLine, {rate: settings.speakingSpeed});
    } else {
      setFinished(true);
      playStarChime(settings.soundEffects);
      onCompleteRolePlay();
      speakBuddy('Hooray! You completed this role play scene!', {rate: settings.speakingSpeed});
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setScenario(null)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Scenes</span>
        </button>
        <span className="font-display font-semibold text-[#2A333C] truncate px-2">
          {scenario.title}
        </span>
        <span className="text-sm font-semibold text-[#5C6B77] tabular-nums">
          Step {stepIdx + 1}/{scenario.steps.length}
        </span>
      </div>

      <div className="max-w-2xl mx-auto soft-card rounded-[2rem] overflow-hidden">
        {scenario.image && (
          <div className="h-44 overflow-hidden bg-[#FFF5D6]">
            <img
              src={scenario.image}
              alt={scenario.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-8 text-center space-y-5">
          {finished ? (
            <div className="space-y-4 py-4">
              <div className="text-6xl" aria-hidden="true">🌟</div>
              <h2 className="font-display text-3xl font-bold text-[#2A333C]">
                Bravo! Role Play Complete!
              </h2>
              <p className="text-[#5C6B77]">
                You practised “{scenario.title}” like a polite little champion!
              </p>
              <button
                type="button"
                onClick={() => setScenario(null)}
                className="min-h-[54px] px-8 rounded-2xl bg-[#3A9E99] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
              >
                Try Another Scene
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center gap-5">
                <BuddyAvatar expression={replied ? 'happy' : 'speaking'} size="md" />
                <span className="text-6xl" aria-hidden="true">{step.emoji}</span>
              </div>

              <div className="space-y-2">
                <p className="font-display text-2xl font-semibold text-[#2A333C]">
                  {step.buddyLine}
                </p>
                {settings.hindiAssist !== 'off' && (
                  <p className="text-sm font-semibold text-[#8C6410]">{step.hindiHint}</p>
                )}
              </div>

              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => speakBuddy(step.buddyLine, {rate: settings.speakingSpeed})}
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={handleMic}
                  className={`inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl text-white font-bold cursor-pointer ${
                    listening ? 'bg-[#E86F5B]' : 'bg-[#3A9E99]'
                  }`}
                >
                  <Mic className="w-5 h-5" />
                  <span>{listening ? 'Listening…' : 'Speak'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {step.quickReplies.map((qr) => (
                  <button
                    key={qr.label}
                    type="button"
                    onClick={() => handleReply(qr.spoken)}
                    className="min-h-[60px] px-4 rounded-2xl border-2 border-[#EAE4D8] bg-[#FBF9F4] hover:border-[#3A9E99] flex items-center justify-center gap-2.5 font-bold text-[#2A333C] cursor-pointer"
                  >
                    <span className="text-2xl" aria-hidden="true">{qr.emoji}</span>
                    <span>{qr.label}</span>
                  </button>
                ))}
              </div>

              {feedback && (
                <div className="rounded-2xl bg-[#E7F5EC] text-[#2F754B] px-4 py-3 font-bold inline-flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{feedback}</span>
                </div>
              )}

              {replied && (
                <div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 min-h-[54px] px-8 rounded-2xl bg-[#E86F5B] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
                  >
                    <span>{stepIdx + 1 === scenario.steps.length ? 'Finish Scene' : 'Next Step'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
