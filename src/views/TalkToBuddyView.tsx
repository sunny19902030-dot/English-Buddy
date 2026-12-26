import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  Languages,
  ArrowLeft,
  Radio,
  RotateCcw,
  Star,
} from 'lucide-react';
import {BuddyAvatar} from '../components/BuddyAvatar';
import {VoiceStateBar} from '../components/VoiceStateBar';
import {evaluateChildResponse} from '../engine/teachingEngine';
import {
  DEFAULT_LISTEN_WINDOW_MS,
  MAX_SILENCE_RETRIES,
  POST_SPEECH_PAUSE_MS,
  shouldAutoContinueAfterTurn,
} from '../engine/listeningPolicy';
import {
  isSpeechRecognitionSupported,
  playStarChime,
  speakBuddy,
  startListening,
  stopSpeaking,
  type RecognitionHandle,
} from '../services/voiceService';
import {LiveBuddyClient} from '../services/liveBuddyClient';
import {VOCAB_ITEMS} from '../data/curriculum';
import type {
  BuddyExpression,
  ParentSettings,
  VoiceState,
} from '../types/buddy';

interface ChatTurn {
  id: string;
  role: 'buddy' | 'child';
  text: string;
  hindiHint?: string;
}

interface TalkToBuddyViewProps {
  settings: ParentSettings;
  level: number;
  isOnline: boolean;
  aiAvailable: boolean;
  topicLabel?: string;
  initialPrompt?: string;
  initialHindi?: string;
  onBack: () => void;
  onEarnStar: (opts: {sentences?: number; turns?: number}) => void;
  onOpenParentSettings: () => void;
}

const METHODOLOGY_STEPS = ['Listen', 'Understand', 'Repeat', 'Respond', 'Converse'] as const;

const QUICK_REPLIES = [
  {label: 'I am happy!', spoken: 'I am happy', emoji: '😊'},
  {label: 'Apple', spoken: 'Apple', emoji: '🍎'},
  {label: 'Mujhe paani chahiye', spoken: 'Mujhe paani chahiye', emoji: '💧', hindi: true},
  {label: 'I like mangoes!', spoken: 'I like mangoes', emoji: '🥭'},
  {label: 'I want to play!', spoken: 'I want to play', emoji: '⚽'},
  {label: 'Dog', spoken: 'Dog', emoji: '🐶'},
];

export const TalkToBuddyView: React.FC<TalkToBuddyViewProps> = ({
  settings,
  level,
  isOnline,
  aiAvailable,
  topicLabel,
  initialPrompt,
  initialHindi,
  onBack,
  onEarnStar,
  onOpenParentSettings,
}) => {
  const starterEnglish =
    initialPrompt ||
    `Hello ${settings.childName}! I am Buddy. How are you today?`;
  const starterHindi =
    initialHindi ||
    'नमस्ते! आप कैसे हैं? कहो: "I am happy." या "Apple" बोलो!';

  const [turns, setTurns] = useState<ChatTurn[]>([
    {id: 't0', role: 'buddy', text: starterEnglish, hindiHint: settings.hindiAssist === 'off' ? '' : starterHindi},
  ]);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [expression, setExpression] = useState<BuddyExpression>('idle');
  const [activeStage, setActiveStage] = useState<(typeof METHODOLOGY_STEPS)[number]>('Listen');
  const [showHindi, setShowHindi] = useState(settings.hindiAssist !== 'off');
  const [liveModeActive, setLiveModeActive] = useState(false);
  const [friendlyNotice, setFriendlyNotice] = useState<string | null>(null);
  const [targetWord, setTargetWord] = useState<string | undefined>(undefined);
  const [oneTapChat, setOneTapChat] = useState(true);
  const [conversationActive, setConversationActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.ceil(DEFAULT_LISTEN_WINDOW_MS / 1000));
  const [interimText, setInterimText] = useState<string>('');
  const [starsThisChat, setStarsThisChat] = useState(0);

  const recRef = useRef<RecognitionHandle | null>(null);
  const liveClientRef = useRef<LiveBuddyClient | null>(null);
  const strugglesRef = useRef(0);
  const successesRef = useRef(0);
  const silenceStreakRef = useRef(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const oneTapChatRef = useRef(oneTapChat);
  const conversationActiveRef = useRef(conversationActive);
  const liveModeActiveRef = useRef(liveModeActive);
  const turnsRef = useRef(turns);
  const targetWordRef = useRef(targetWord);
  const pendingAutoListenTimerRef = useRef<number | null>(null);
  const triggerListenRef = useRef<() => void>(() => {});

  useEffect(() => {
    oneTapChatRef.current = oneTapChat;
  }, [oneTapChat]);
  useEffect(() => {
    conversationActiveRef.current = conversationActive;
  }, [conversationActive]);
  useEffect(() => {
    liveModeActiveRef.current = liveModeActive;
  }, [liveModeActive]);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);
  useEffect(() => {
    targetWordRef.current = targetWord;
  }, [targetWord]);

  const canUseOnlineAi = settings.liveAiEnabled && settings.parentalConsentAccepted && isOnline && aiAvailable;

  const clearPendingAutoListen = useCallback(() => {
    if (pendingAutoListenTimerRef.current !== null) {
      window.clearTimeout(pendingAutoListenTimerRef.current);
      pendingAutoListenTimerRef.current = null;
    }
  }, []);

  const stopConversationLoop = useCallback(() => {
    clearPendingAutoListen();
    conversationActiveRef.current = false;
    setConversationActive(false);
    setInterimText('');
    recRef.current?.stop();
    recRef.current = null;
    stopSpeaking();
    setVoiceState('idle');
    setExpression('idle');
  }, [clearPendingAutoListen]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearPendingAutoListen();
      stopSpeaking();
      recRef.current?.stop();
      liveClientRef.current?.stop();
    };
  }, [clearPendingAutoListen]);

  useEffect(() => {
    if (turns.length > 1) {
      chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
    }
  }, [turns]);

  const speakTurn = useCallback(
    async (text: string, nextAutoListen = false) => {
      if (!mountedRef.current) return;
      clearPendingAutoListen();
      recRef.current?.stop();
      recRef.current = null;
      setInterimText('');
      setVoiceState('speaking');
      setExpression('speaking');
      await speakBuddy(text, {
        rate: settings.speakingSpeed,
        voiceName: settings.voiceName,
        useOnlineTts: canUseOnlineAi,
        parentalConsent: settings.parentalConsentAccepted,
        onStart: () => {
          if (mountedRef.current) {
            setVoiceState('speaking');
            setExpression('speaking');
          }
        },
        onEnd: () => {
          if (!mountedRef.current) return;
          setVoiceState('idle');
          setExpression('idle');
          if (
            nextAutoListen &&
            conversationActiveRef.current &&
            oneTapChatRef.current &&
            !liveModeActiveRef.current
          ) {
            clearPendingAutoListen();
            pendingAutoListenTimerRef.current = window.setTimeout(() => {
              pendingAutoListenTimerRef.current = null;
              if (
                mountedRef.current &&
                conversationActiveRef.current &&
                oneTapChatRef.current &&
                !liveModeActiveRef.current
              ) {
                triggerListenRef.current();
              }
            }, POST_SPEECH_PAUSE_MS);
          }
        },
      });
    },
    [
      canUseOnlineAi,
      clearPendingAutoListen,
      settings.parentalConsentAccepted,
      settings.speakingSpeed,
      settings.voiceName,
    ]
  );

  const handleChildUtterance = useCallback(
    async (spokenRaw: string, confidence = 0.9, isSilent = false) => {
      if (!mountedRef.current) return;
      clearPendingAutoListen();
      setInterimText('');
      const trimmed = spokenRaw.trim();
      setFriendlyNotice(null);

      if (isSilent) {
        silenceStreakRef.current += 1;
      } else {
        silenceStreakRef.current = 0;
      }

      const keepGoing = shouldAutoContinueAfterTurn({
        conversationActive: conversationActiveRef.current,
        oneTapEnabled: oneTapChatRef.current,
        liveModeActive: liveModeActiveRef.current,
        isSilent,
        consecutiveSilences: silenceStreakRef.current,
        maxSilenceRetries: MAX_SILENCE_RETRIES,
      });

      if (isSilent && !keepGoing && conversationActiveRef.current) {
        conversationActiveRef.current = false;
        setConversationActive(false);
        setFriendlyNotice('Buddy is resting — tap the green mic whenever you are ready to chat!');
      }

      if (!isSilent && trimmed) {
        setTurns((prev) => [
          ...prev,
          {id: `c-${Date.now()}`, role: 'child', text: trimmed},
        ]);
      }

      setVoiceState('thinking');
      setExpression('thinking');
      setActiveStage('Understand');

      // Use server-side Gemini teacher when parent consent + online AI enabled
      if (canUseOnlineAi && !isSilent && trimmed) {
        try {
          const resp = await fetch('/api/buddy/respond', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              childUtterance: trimmed,
              childName: settings.childName,
              childAge: settings.childAge,
              hindiAssist: settings.hindiAssist,
              level,
              topic: topicLabel || 'friendly everyday conversation',
              targetPhrase: targetWordRef.current || '',
              parentalConsent: true,
              history: turnsRef.current.slice(-6).map((t) => ({role: t.role, text: t.text})),
            }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              buddyText: string;
              hindiHint: string;
              expression: BuddyExpression;
              praise: boolean;
              awardStar: boolean;
              suggestedTarget?: string;
            };
            if (!mountedRef.current) return;
            setTurns((prev) => [
              ...prev,
              {
                id: `b-${Date.now()}`,
                role: 'buddy',
                text: data.buddyText,
                hindiHint: data.hindiHint,
              },
            ]);
            setExpression(data.expression || 'happy');
            setActiveStage(data.praise ? 'Converse' : 'Repeat');
            if (data.suggestedTarget) setTargetWord(data.suggestedTarget);
            if (data.awardStar) {
              playStarChime(settings.soundEffects);
              setStarsThisChat((s) => s + 1);
              onEarnStar({sentences: trimmed.split(/\s+/).length >= 3 ? 1 : 0, turns: 1});
            }
            await speakTurn(data.buddyText, keepGoing);
            return;
          } else if (resp.status === 429 || resp.status === 502 || resp.status === 503) {
            setFriendlyNotice('Online teacher is taking a short break — continuing in offline Buddy mode!');
          }
        } catch {
          setFriendlyNotice('Internet looks slow — Buddy switched smoothly to offline mode!');
        }
      }

      // Deterministic, always-working offline preschool teaching engine
      const matchedVocab = VOCAB_ITEMS.find(
        (v) =>
          trimmed.toLowerCase().includes(v.word.toLowerCase()) ||
          v.hindiAliases.some((a) => trimmed.toLowerCase().includes(a.toLowerCase()))
      );

      const decision = evaluateChildResponse({
        childUtterance: trimmed,
        targetWord: matchedVocab?.word ?? targetWordRef.current,
        vocabMatch: matchedVocab,
        hindiAssist: settings.hindiAssist,
        consecutiveStruggles: strugglesRef.current,
        consecutiveSuccesses: successesRef.current,
        confidence,
        isSilent,
      });

      if (decision.praise) {
        successesRef.current += 1;
        strugglesRef.current = 0;
      } else {
        strugglesRef.current += 1;
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'buddy',
          text: decision.buddyText,
          hindiHint: decision.hindiHint,
        },
      ]);
      setExpression(decision.expression);
      setActiveStage(decision.stage);
      if (decision.expandedSentence) setTargetWord(decision.expandedSentence);

      if (decision.awardStar) {
        playStarChime(settings.soundEffects);
        setStarsThisChat((s) => s + 1);
        onEarnStar({sentences: trimmed.split(/\s+/).length >= 3 ? 1 : 0, turns: 1});
      }

      await speakTurn(decision.buddyText, keepGoing);
    },
    [
      canUseOnlineAi,
      clearPendingAutoListen,
      level,
      onEarnStar,
      settings.childAge,
      settings.childName,
      settings.hindiAssist,
      settings.soundEffects,
      speakTurn,
      topicLabel,
    ]
  );

  const triggerListen = useCallback(() => {
    if (liveModeActiveRef.current) return;
    if (!isSpeechRecognitionSupported()) {
      conversationActiveRef.current = false;
      setConversationActive(false);
      setVoiceState('mic-disabled');
      setFriendlyNotice(
        'Voice input isn’t supported in this browser. Tap any friendly reply button below!'
      );
      return;
    }

    clearPendingAutoListen();
    stopSpeaking();
    setFriendlyNotice(null);
    setInterimText('');
    setSecondsLeft(Math.ceil(DEFAULT_LISTEN_WINDOW_MS / 1000));
    setActiveStage('Listen');
    recRef.current?.stop();

    const handle = startListening({
      lang: 'en-IN',
      silenceMs: DEFAULT_LISTEN_WINDOW_MS,
      onStart: () => {
        if (!mountedRef.current) return;
        setVoiceState('listening');
        setExpression('listening');
      },
      onCountdown: (secs) => {
        if (!mountedRef.current) return;
        setSecondsLeft(secs);
      },
      onInterim: (text) => {
        if (!mountedRef.current) return;
        setInterimText(text);
      },
      onResult: (transcript, confidence) => {
        if (!mountedRef.current) return;
        recRef.current = null;
        setInterimText('');
        handleChildUtterance(transcript, confidence, false);
      },
      onSilence: () => {
        if (!mountedRef.current) return;
        recRef.current = null;
        setInterimText('');
        handleChildUtterance('', 0, true);
      },
      onError: (msg, code) => {
        if (!mountedRef.current) return;
        recRef.current = null;
        conversationActiveRef.current = false;
        setConversationActive(false);
        setInterimText('');
        setVoiceState(code === 'network' ? 'interrupted' : 'mic-disabled');
        setExpression(code === 'network' ? 'offline' : 'muted');
        setFriendlyNotice(msg);
      },
    });

    recRef.current = handle;
  }, [clearPendingAutoListen, handleChildUtterance]);

  useEffect(() => {
    triggerListenRef.current = triggerListen;
  }, [triggerListen]);

  const stopLiveSession = () => {
    liveClientRef.current?.stop();
    liveClientRef.current = null;
    setLiveModeActive(false);
    setVoiceState('idle');
    setExpression('idle');
  };

  const toggleLiveVoice = async () => {
    if (liveModeActive) {
      stopLiveSession();
      return;
    }

    if (!settings.parentalConsentAccepted || !settings.liveAiEnabled) {
      setFriendlyNotice(
        'Ask a grown-up to enable Live Voice AI inside the Parent Dashboard first.'
      );
      return;
    }
    if (!isOnline) {
      setFriendlyNotice('You are offline right now. Tap-and-speak offline mode is ready!');
      return;
    }

    stopSpeaking();
    recRef.current?.stop();
    setFriendlyNotice(null);

    const client = new LiveBuddyClient(settings, level, topicLabel || 'Preschool English', {
      onStateChange: (state) => {
        if (!mountedRef.current) return;
        if (state === 'connecting') {
          setVoiceState('thinking');
          setExpression('thinking');
        } else if (state === 'listening') {
          setVoiceState('listening');
          setExpression('listening');
          setActiveStage('Listen');
        } else if (state === 'speaking') {
          setVoiceState('speaking');
          setExpression('speaking');
          setActiveStage('Converse');
        } else if (state === 'interrupted') {
          setVoiceState('interrupted');
          setExpression('offline');
        } else {
          setLiveModeActive(false);
          setVoiceState('idle');
          setExpression('idle');
        }
      },
      onInputTranscript: (text) => {
        if (!mountedRef.current || !text.trim()) return;
        setTurns((prev) => [...prev, {id: `li-${Date.now()}`, role: 'child', text}]);
        onEarnStar({turns: 1});
      },
      onOutputTranscript: (text) => {
        if (!mountedRef.current || !text.trim()) return;
        setTurns((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'buddy' && last.id.startsWith('lo-')) {
            return [...prev.slice(0, -1), {...last, text: `${last.text} ${text}`.trim()}];
          }
          return [...prev, {id: `lo-${Date.now()}`, role: 'buddy', text}];
        });
      },
      onError: (msg) => {
        if (!mountedRef.current) return;
        setFriendlyNotice(msg);
        setVoiceState('interrupted');
        setExpression('offline');
      },
      onSessionEnded: (reason) => {
        if (!mountedRef.current) return;
        setFriendlyNotice(reason);
        setLiveModeActive(false);
      },
    });

    liveClientRef.current = client;
    setLiveModeActive(true);
    const ok = await client.start();
    if (!ok && mountedRef.current) {
      setLiveModeActive(false);
      liveClientRef.current = null;
    }
  };

  const latestBuddy = [...turns].reverse().find((t) => t.role === 'buddy');

  return (
    <div className="space-y-5 pb-8">
      {/* Compact View Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopLiveSession();
            stopConversationLoop();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-4 rounded-2xl bg-white border border-[#EAE4D8] text-sm font-semibold text-[#2A333C] hover:bg-[#F6F2E9] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Home</span>
        </button>

        <VoiceStateBar state={voiceState} />

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1 text-sm font-bold text-[#8C6410] tabular-nums px-1.5">
            <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-[#F5B83D] text-[#D99B1D]" />
            {starsThisChat}
          </span>
          <button
            type="button"
            onClick={() => setShowHindi((s) => !s)}
            className={`inline-flex items-center gap-1 min-h-[44px] px-3 rounded-2xl text-xs sm:text-sm font-semibold border cursor-pointer ${
              showHindi
                ? 'bg-[#FFF5D6] border-[#F0D589] text-[#8C6410]'
                : 'bg-white border-[#EAE4D8] text-[#5C6B77]'
            }`}
            aria-pressed={showHindi}
          >
            <Languages className="w-4 h-4" />
            <span>Hindi</span>
          </button>
        </div>
      </div>

      {/* Methodology Step Strip */}
      <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-1">
        {METHODOLOGY_STEPS.map((step, i) => (
          <React.Fragment key={step}>
            <span
              className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${
                activeStage === step ? 'text-[#2B8CB5] underline underline-offset-4' : 'text-[#7A8793]'
              }`}
            >
              {step}
            </span>
            {i < METHODOLOGY_STEPS.length - 1 && (
              <span className="text-[#C7C1B4] text-xs" aria-hidden="true">→</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Friendly Notice (Offline / Mic / Consent) */}
      {friendlyNotice && (
        <div className="rounded-2xl bg-[#FFF5D6] border border-[#F0D589] px-4 py-3 text-sm text-[#7D570B] flex flex-wrap items-center justify-between gap-3">
          <span>{friendlyNotice}</span>
          {!settings.parentalConsentAccepted && (
            <button
              type="button"
              onClick={onOpenParentSettings}
              className="text-xs font-bold underline cursor-pointer whitespace-nowrap"
            >
              Open Parent Settings
            </button>
          )}
        </div>
      )}

      {/* Main Conversational Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Animated Buddy + Voice Controls */}
        <div className="lg:col-span-5 soft-card rounded-[2rem] p-4 sm:p-6 flex flex-col items-center text-center gap-3 sm:gap-4">
          <div className="sm:hidden">
            <BuddyAvatar expression={expression} size="lg" />
          </div>
          <div className="hidden sm:block">
            <BuddyAvatar expression={expression} size="xl" />
          </div>

          <div className="space-y-1 max-w-sm">
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#2A333C] leading-snug">
              {latestBuddy?.text}
            </p>
            {showHindi && latestBuddy?.hindiHint && (
              <p className="text-xs sm:text-sm font-semibold text-[#8C6410]">
                {latestBuddy.hindiHint}
              </p>
            )}
          </div>

          {/* Primary Mic & Replay Controls */}
          <div className="flex items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => latestBuddy && speakTurn(latestBuddy.text, false)}
              className="min-w-[52px] min-h-[52px] sm:min-w-[56px] sm:min-h-[56px] rounded-full bg-[#E6F4F9] text-[#1F6B8C] hover:bg-[#D4EBF4] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Replay Buddy voice"
            >
              <Volume2 className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (voiceState === 'listening' || conversationActive) {
                  stopConversationLoop();
                } else {
                  silenceStreakRef.current = 0;
                  if (oneTapChatRef.current) {
                    conversationActiveRef.current = true;
                    setConversationActive(true);
                  }
                  triggerListen();
                }
              }}
              className={`relative w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex items-center justify-center text-white soft-btn-shadow transition-all cursor-pointer ${
                voiceState === 'listening'
                  ? 'bg-[#E86F5B] scale-105 ring-4 ring-[#E86F5B]/30'
                  : conversationActive
                  ? 'bg-[#D97745] hover:bg-[#C46636]'
                  : 'bg-[#3A9E99] hover:bg-[#2F8580]'
              }`}
              aria-label={
                voiceState === 'listening' || conversationActive
                  ? 'Stop conversation'
                  : 'Tap once to start talking with Buddy'
              }
            >
              {voiceState === 'listening' && (
                <span
                  className="pointer-events-none absolute inset-0 rounded-full border-4 border-[#E86F5B] animate-ping opacity-40"
                  aria-hidden="true"
                />
              )}
              {voiceState === 'listening' || conversationActive ? (
                <MicOff className="w-8 h-8 sm:w-9 sm:h-9" />
              ) : (
                <Mic className="w-8 h-8 sm:w-9 sm:h-9" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleChildUtterance('', 0, true)}
              className="min-w-[52px] min-h-[52px] sm:min-w-[56px] sm:min-h-[56px] rounded-full bg-[#EFEBF9] text-[#55429E] hover:bg-[#E1DAF4] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Ask Buddy for a hint"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-1 min-h-[2.5rem] flex flex-col items-center justify-center">
            <p className="text-xs font-semibold text-[#5C6B77] tabular-nums">
              {voiceState === 'listening'
                ? `Listening… ${secondsLeft}s left · speak slowly!`
                : conversationActive && voiceState === 'speaking'
                ? 'Buddy is talking… mic opens right after!'
                : conversationActive
                ? 'One-Tap Chat is on — tap red mic to pause.'
                : oneTapChat
                ? 'Tap once — Buddy listens for 12s and keeps chatting!'
                : 'Tap the green microphone to speak, or tap a picture button.'}
            </p>
            {voiceState === 'listening' && interimText && (
              <p className="text-xs font-bold text-[#1F6E6A]">
                Heard: “{interimText}”
              </p>
            )}
          </div>

          {/* Optional Hands-free & Live API controls */}
          <div className="w-full pt-3 border-t border-[#EFECE4] flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setOneTapChat((prev) => {
                  const next = !prev;
                  oneTapChatRef.current = next;
                  if (!next && conversationActiveRef.current) {
                    clearPendingAutoListen();
                    conversationActiveRef.current = false;
                    setConversationActive(false);
                  }
                  return next;
                });
              }}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                oneTapChat
                  ? 'bg-[#E1F5F3] border-[#3A9E99] text-[#1F6E6A]'
                  : 'bg-white border-[#EAE4D8] text-[#5C6B77]'
              }`}
              aria-pressed={oneTapChat}
            >
              {oneTapChat ? 'One-Tap Chat: On' : 'One-Tap Chat: Off'}
            </button>

            {canUseOnlineAi && (
              <button
                type="button"
                onClick={toggleLiveVoice}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  liveModeActive
                    ? 'bg-[#E86F5B] border-[#E86F5B] text-white'
                    : 'bg-[#FFF5D6] border-[#F0D589] text-[#8C6410]'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{liveModeActive ? 'End Live Voice' : 'Live Voice Call'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Chat Bubbles & Tap-to-Speak Preschool Buttons */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="soft-card rounded-[2rem] p-5 max-h-[340px] overflow-y-auto space-y-3">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'child' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed ${
                    turn.role === 'child'
                      ? 'bg-[#3A9E99] text-white rounded-br-md'
                      : 'bg-[#F5F2EA] text-[#2A333C] rounded-bl-md'
                  }`}
                >
                  <p className="font-semibold">{turn.text}</p>
                  {showHindi && turn.hindiHint && turn.role === 'buddy' && (
                    <p className="text-xs text-[#8C6410] mt-1 font-medium">{turn.hindiHint}</p>
                  )}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Big Tap-to-Answer Buttons (No typing ever required!) */}
          <div className="soft-card rounded-[2rem] p-5 space-y-3">
            <p className="text-sm font-bold text-[#5C6B77]">
              Or tap to say it out loud:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr.label}
                  type="button"
                  onClick={() => handleChildUtterance(qr.spoken, 1, false)}
                  className={`min-h-[56px] px-3 py-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer ${
                    qr.hindi
                      ? 'bg-[#FFF5D6] border-[#F0D589] text-[#7D570B]'
                      : 'bg-[#FBF9F4] border-[#E8E3D9] text-[#2A333C] hover:border-[#3A9E99]'
                  }`}
                >
                  <span className="text-2xl shrink-0" aria-hidden="true">{qr.emoji}</span>
                  <span className="text-sm font-bold leading-tight">{qr.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
