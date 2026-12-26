import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Home,
  Mic,
  BookOpen,
  Star,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import {
  clearAllAppData,
  createDefaultAppData,
  evaluateUnlockedRewards,
  getTodayKey,
  loadAppData,
  saveAppData,
  updateStreak,
} from './storage/db';
import {VOCAB_ITEMS} from './data/curriculum';
import {computeMasteryStats, scheduleNextReview} from './engine/spacedRepetition';
import {advanceJourneyByMastery, buildDailySessionPlan} from './engine/curriculumPlanner';
import {speakBuddy} from './services/voiceService';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {CelebrationOverlay} from './components/CelebrationOverlay';
import {HomeView} from './views/HomeView';
import {TalkToBuddyView} from './views/TalkToBuddyView';
import {LearnWordsView} from './views/LearnWordsView';
import {ListenRepeatView} from './views/ListenRepeatView';
import {PictureQuizView} from './views/PictureQuizView';
import {SentenceBuilderView} from './views/SentenceBuilderView';
import {StoryTimeView} from './views/StoryTimeView';
import {RolePlayView} from './views/RolePlayView';
import {DailyRevisionView} from './views/DailyRevisionView';
import {RewardsView} from './views/RewardsView';
import {LearningJourneyView} from './views/LearningJourneyView';
import {FreeChatView} from './views/FreeChatView';
import {ParentDashboardView} from './views/ParentDashboardView';
import type {
  FreeChatTopic,
  LearningSessionLog,
  ModuleId,
  ParentSettings,
  PersistedAppData,
  VocabCategoryId,
} from './types/buddy';

export default function App() {
  const [data, setData] = useState<PersistedAppData>(() => createDefaultAppData());
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ModuleId>('home');
  const [chatContext, setChatContext] = useState<{
    topic?: string;
    prompt?: string;
    hindi?: string;
  }>({});
  const [aiAvailable, setAiAvailable] = useState(false);
  const [celebration, setCelebration] = useState<{visible: boolean; message: string}>({
    visible: false,
    message: '',
  });
  const [updateAvailable, setUpdateAvailable] = useState<(() => void) | null>(null);
  const isOnline = useOnlineStatus();
  const sessionStartRef = useRef<number>(Date.now());

  // Load persisted IndexedDB data on boot
  useEffect(() => {
    let active = true;
    loadAppData().then((loaded) => {
      if (!active) return;
      setData(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Check if server-side AI teacher is configured
  useEffect(() => {
    if (!isOnline) return;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (info && typeof info.aiConfigured === 'boolean') {
          setAiAvailable(info.aiConfigured);
        }
      })
      .catch(() => {
        setAiAvailable(false);
      });
  }, [isOnline]);

  // Listen for PWA update events dispatched from main.tsx
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{applyUpdate: () => void}>).detail;
      if (detail?.applyUpdate) {
        setUpdateAvailable(() => detail.applyUpdate);
      }
    };
    window.addEventListener('buddy-pwa-update', handler);
    return () => window.removeEventListener('buddy-pwa-update', handler);
  }, []);

  // Persist every meaningful update to IndexedDB + localStorage fallback
  const commit = useCallback((updater: (prev: PersistedAppData) => PersistedAppData) => {
    setData((prev) => {
      const next = updater(prev);
      saveAppData(next).catch(() => {});
      return next;
    });
  }, []);

  const flashCelebration = useCallback((message: string) => {
    setCelebration({visible: true, message});
    window.setTimeout(() => {
      setCelebration({visible: false, message: ''});
    }, 2000);
  }, []);

  const appendSessionDelta = useCallback(
    (
      prev: PersistedAppData,
      delta: {
        module: ModuleId;
        stars?: number;
        items?: number;
        sentences?: number;
        listenCorrect?: number;
        listenTotal?: number;
        turns?: number;
      }
    ): LearningSessionLog[] => {
      const todayKey = getTodayKey();
      const now = Date.now();
      const elapsedSec = Math.max(10, Math.min(300, Math.round((now - sessionStartRef.current) / 1000)));
      sessionStartRef.current = now;

      const existingIdx = prev.sessions.findIndex(
        (s) => s.date === todayKey && s.module === delta.module
      );

      if (existingIdx >= 0) {
        const clone = [...prev.sessions];
        const cur = clone[existingIdx];
        clone[existingIdx] = {
          ...cur,
          timestamp: now,
          durationSeconds: cur.durationSeconds + elapsedSec,
          itemsCompleted: cur.itemsCompleted + (delta.items ?? 0),
          sentencesSpoken: cur.sentencesSpoken + (delta.sentences ?? 0),
          listeningCorrect: cur.listeningCorrect + (delta.listenCorrect ?? 0),
          listeningTotal: cur.listeningTotal + (delta.listenTotal ?? 0),
          conversationTurns: cur.conversationTurns + (delta.turns ?? 0),
          starsEarned: cur.starsEarned + (delta.stars ?? 0),
        };
        return clone;
      }

      const fresh: LearningSessionLog = {
        id: `${todayKey}-${delta.module}-${now}`,
        date: todayKey,
        timestamp: now,
        durationSeconds: elapsedSec,
        module: delta.module,
        itemsCompleted: delta.items ?? 0,
        sentencesSpoken: delta.sentences ?? 0,
        listeningCorrect: delta.listenCorrect ?? 0,
        listeningTotal: delta.listenTotal ?? 0,
        conversationTurns: delta.turns ?? 0,
        starsEarned: delta.stars ?? 0,
      };
      return [...prev.sessions.slice(-60), fresh];
    },
    []
  );

  const handleRecordWord = useCallback(
    (wordId: string, quality: 'good' | 'hard' | 'retry') => {
      const planLen = buildDailySessionPlan(data.settings.dailyDuration).length;
      const todayKey = getTodayKey();
      commit((prev) => {
        const updatedWord = scheduleNextReview(prev.wordProgress[wordId], wordId, quality);
        const wordProgress = {...prev.wordProgress, [wordId]: updatedWord};
        const starsAdded = quality === 'good' ? 1 : 0;
        const sessions = appendSessionDelta(prev, {
          module: activeView,
          stars: starsAdded,
          items: 1,
          listenCorrect: quality === 'good' ? 1 : 0,
          listenTotal: 1,
        });
        const baseRewards = updateStreak(
          {...prev.rewards, totalStars: prev.rewards.totalStars + starsAdded},
          todayKey
        );
        const rewards = evaluateUnlockedRewards(baseRewards, wordProgress, sessions);
        const journey = advanceJourneyByMastery(
          prev.journey,
          quality !== 'retry',
          planLen,
          todayKey
        );
        return {...prev, wordProgress, sessions, rewards, journey};
      });
      if (quality === 'good') flashCelebration('+1 Star! Wonderful!');
    },
    [activeView, appendSessionDelta, commit, data.settings.dailyDuration, flashCelebration]
  );

  const handleEarnStars = useCallback(
    (opts: {stars?: number; sentences?: number; turns?: number; module?: ModuleId; segmentId?: string}) => {
      const starsAdded = opts.stars ?? 1;
      const todayKey = getTodayKey();
      const planLen = buildDailySessionPlan(data.settings.dailyDuration).length;
      commit((prev) => {
        const sessions = appendSessionDelta(prev, {
          module: opts.module ?? activeView,
          stars: starsAdded,
          sentences: opts.sentences ?? 0,
          turns: opts.turns ?? 0,
        });
        const baseRewards = updateStreak(
          {...prev.rewards, totalStars: prev.rewards.totalStars + starsAdded},
          todayKey
        );
        const rewards = evaluateUnlockedRewards(baseRewards, prev.wordProgress, sessions);
        const journey = advanceJourneyByMastery(
          prev.journey,
          true,
          planLen,
          todayKey,
          opts.segmentId
        );
        return {...prev, sessions, rewards, journey};
      });
      flashCelebration(starsAdded > 1 ? `+${starsAdded} Stars! Hooray!` : '+1 Star! Great job!');
    },
    [activeView, appendSessionDelta, commit, data.settings.dailyDuration, flashCelebration]
  );

  const handleCompleteStory = useCallback(() => {
    const todayKey = getTodayKey();
    const planLen = buildDailySessionPlan(data.settings.dailyDuration).length;
    commit((prev) => {
      const sessions = appendSessionDelta(prev, {
        module: 'story',
        stars: 2,
        items: 1,
        listenCorrect: 1,
        listenTotal: 1,
      });
      const baseRewards = updateStreak(
        {
          ...prev.rewards,
          totalStars: prev.rewards.totalStars + 2,
          storiesCompleted: prev.rewards.storiesCompleted + 1,
        },
        todayKey
      );
      const rewards = evaluateUnlockedRewards(baseRewards, prev.wordProgress, sessions);
      const journey = advanceJourneyByMastery(prev.journey, true, planLen, todayKey, 'conversation');
      return {...prev, sessions, rewards, journey};
    });
    flashCelebration('+2 Stars! Story Complete!');
  }, [appendSessionDelta, commit, data.settings.dailyDuration, flashCelebration]);

  const handleCompleteRolePlay = useCallback(() => {
    const todayKey = getTodayKey();
    const planLen = buildDailySessionPlan(data.settings.dailyDuration).length;
    commit((prev) => {
      const sessions = appendSessionDelta(prev, {
        module: 'roleplay',
        stars: 2,
        sentences: 2,
        turns: 2,
      });
      const baseRewards = updateStreak(
        {
          ...prev.rewards,
          totalStars: prev.rewards.totalStars + 2,
          rolePlaysCompleted: prev.rewards.rolePlaysCompleted + 1,
        },
        todayKey
      );
      const rewards = evaluateUnlockedRewards(baseRewards, prev.wordProgress, sessions);
      const journey = advanceJourneyByMastery(prev.journey, true, planLen, todayKey, 'conversation');
      return {...prev, sessions, rewards, journey};
    });
    flashCelebration('+2 Stars! Super Speaking!');
  }, [appendSessionDelta, commit, data.settings.dailyDuration, flashCelebration]);

  const handleCompleteSegment = useCallback(
    (segmentId: string) => {
      const todayKey = getTodayKey();
      const planLen = buildDailySessionPlan(data.settings.dailyDuration).length;
      commit((prev) => ({
        ...prev,
        journey: advanceJourneyByMastery(prev.journey, true, planLen, todayKey, segmentId),
      }));
    },
    [commit, data.settings.dailyDuration]
  );

  const handleSaveResume = useCallback(
    (category: VocabCategoryId, index: number, label: string) => {
      commit((prev) => ({
        ...prev,
        resume: {module: 'words', category, index, label, updatedAt: Date.now()},
      }));
    },
    [commit]
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<ParentSettings>) => {
      commit((prev) => ({
        ...prev,
        settings: {...prev.settings, ...partial},
      }));
    },
    [commit]
  );

  const handleResetAll = useCallback(async () => {
    const fresh = await clearAllAppData();
    setData(fresh);
  }, []);

  const handleOpenFreeTopic = (topic: FreeChatTopic) => {
    setChatContext({
      topic: topic.title,
      prompt: topic.starter,
      hindi: topic.hindiHint,
    });
    setActiveView('talk');
  };

  const navigate = (module: ModuleId) => {
    if (module !== 'talk') {
      setChatContext({});
    }
    sessionStartRef.current = Date.now();
    setActiveView(module);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const stats = useMemo(
    () => computeMasteryStats(VOCAB_ITEMS, data.wordProgress),
    [data.wordProgress]
  );

  const handleSpeakGreeting = () => {
    speakBuddy(
      `Hello ${data.settings.childName}! I am Buddy, your English friend. Let us learn and play together!`,
      {rate: data.settings.speakingSpeed}
    );
  };

  const activeNavTab: 'home' | 'talk' | 'words' | 'rewards' | 'journey' | 'parent' =
    activeView === 'home'
      ? 'home'
      : activeView === 'talk' || activeView === 'free-chat'
        ? 'talk'
        : activeView === 'rewards'
          ? 'rewards'
          : activeView === 'journey'
            ? 'journey'
            : activeView === 'parent'
              ? 'parent'
              : 'words';

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF5] text-[#2A333C]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FDFBF5]/92 backdrop-blur-md border-b border-[#EAE4D8]">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display text-xl font-bold tracking-tight text-[#2A333C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            My English Buddy
          </button>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#5C6B77]"
          >
            <button
              type="button"
              onClick={() => navigate('words')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2A333C] transition-colors ${
                activeNavTab === 'words' ? 'text-[#2A333C] underline underline-offset-8 decoration-2 decoration-[#3A9E99]' : ''
              }`}
            >
              Learn
            </button>
            <button
              type="button"
              onClick={() => navigate('talk')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2A333C] transition-colors ${
                activeNavTab === 'talk' ? 'text-[#2A333C] underline underline-offset-8 decoration-2 decoration-[#3A9E99]' : ''
              }`}
            >
              Talk
            </button>
            <button
              type="button"
              onClick={() => navigate('journey')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2A333C] transition-colors ${
                activeNavTab === 'journey' ? 'text-[#2A333C] underline underline-offset-8 decoration-2 decoration-[#3A9E99]' : ''
              }`}
            >
              Journey
            </button>
            <button
              type="button"
              onClick={() => navigate('rewards')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2A333C] transition-colors ${
                activeNavTab === 'rewards' ? 'text-[#2A333C] underline underline-offset-8 decoration-2 decoration-[#3A9E99]' : ''
              }`}
            >
              Rewards
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate('parent')}
              className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#2A333C] text-white text-sm font-semibold hover:bg-[#3B4753] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Parents
            </button>
          </div>
        </div>
      </header>

      {/* Celebration Star Burst */}
      <CelebrationOverlay visible={celebration.visible} message={celebration.message} />

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-10">
        {!hydrated ? (
          <div className="py-20 text-center text-[#5C6B77] font-semibold">
            Waking up Buddy…
          </div>
        ) : activeView === 'home' ? (
          <HomeView
            settings={data.settings}
            rewards={data.rewards}
            journey={data.journey}
            resume={data.resume}
            wordsLearnedCount={stats.totalLearned}
            wordsDueCount={stats.needsRevisionCount}
            isOnline={isOnline}
            onNavigate={navigate}
            onSpeakGreeting={handleSpeakGreeting}
          />
        ) : activeView === 'talk' ? (
          <TalkToBuddyView
            settings={data.settings}
            level={data.journey.currentLevel}
            isOnline={isOnline}
            aiAvailable={aiAvailable}
            topicLabel={chatContext.topic}
            initialPrompt={chatContext.prompt}
            initialHindi={chatContext.hindi}
            onBack={() => navigate('home')}
            onEarnStar={(opts) =>
              handleEarnStars({stars: 1, sentences: opts.sentences, turns: opts.turns, segmentId: 'greetings'})
            }
            onOpenParentSettings={() => navigate('parent')}
          />
        ) : activeView === 'words' ? (
          <LearnWordsView
            settings={data.settings}
            wordProgress={data.wordProgress}
            initialCategory={data.resume?.category}
            initialIndex={data.resume?.index ?? 0}
            isOnline={isOnline}
            aiAvailable={aiAvailable}
            onBack={() => navigate('home')}
            onRecordWord={handleRecordWord}
            onSaveResume={handleSaveResume}
            onCompleteSegment={() => handleCompleteSegment('vocab')}
          />
        ) : activeView === 'listen-repeat' ? (
          <ListenRepeatView
            settings={data.settings}
            onBack={() => navigate('home')}
            onEarnStar={(sentences) => handleEarnStars({stars: 1, sentences, turns: 1})}
            onRecordWord={handleRecordWord}
          />
        ) : activeView === 'quiz' ? (
          <PictureQuizView
            settings={data.settings}
            onBack={() => navigate('home')}
            onRecordQuizResult={(wordId, correct) =>
              handleRecordWord(wordId, correct ? 'good' : 'retry')
            }
          />
        ) : activeView === 'sentences' ? (
          <SentenceBuilderView
            settings={data.settings}
            onBack={() => navigate('home')}
            onCompleteSentence={() =>
              handleEarnStars({stars: 1, sentences: 1, segmentId: 'sentence'})
            }
          />
        ) : activeView === 'story' ? (
          <StoryTimeView
            settings={data.settings}
            onBack={() => navigate('home')}
            onCompleteStory={handleCompleteStory}
          />
        ) : activeView === 'roleplay' ? (
          <RolePlayView
            settings={data.settings}
            onBack={() => navigate('home')}
            onCompleteRolePlay={handleCompleteRolePlay}
          />
        ) : activeView === 'revision' ? (
          <DailyRevisionView
            settings={data.settings}
            wordProgress={data.wordProgress}
            onBack={() => navigate('home')}
            onRecordWord={handleRecordWord}
            onCompleteSegment={() => handleCompleteSegment('revision')}
          />
        ) : activeView === 'rewards' ? (
          <RewardsView
            rewards={data.rewards}
            childName={data.settings.childName}
            onBack={() => navigate('home')}
          />
        ) : activeView === 'journey' ? (
          <LearningJourneyView
            settings={data.settings}
            journey={data.journey}
            onBack={() => navigate('home')}
            onNavigate={navigate}
          />
        ) : activeView === 'free-chat' ? (
          <FreeChatView
            settings={data.settings}
            onBack={() => navigate('home')}
            onStartTopic={handleOpenFreeTopic}
          />
        ) : (
          <ParentDashboardView
            data={data}
            aiAvailable={aiAvailable}
            onBack={() => navigate('home')}
            onUpdateSettings={handleUpdateSettings}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (<= 15% combined sticky height cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#EAE4D8] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {[
            {id: 'home' as const, label: 'Home', icon: <Home className="w-5 h-5" />},
            {id: 'talk' as const, label: 'Talk', icon: <Mic className="w-5 h-5" />},
            {id: 'words' as const, label: 'Learn', icon: <BookOpen className="w-5 h-5" />},
            {id: 'rewards' as const, label: 'Stars', icon: <Star className="w-5 h-5" />},
          ].map((tab) => {
            const active = activeNavTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] cursor-pointer ${
                  active ? 'text-[#3A9E99]' : 'text-[#5C6B77]'
                }`}
              >
                {tab.icon}
                <span className="text-[11px] font-bold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline & PWA Update Toast (non-intrusive) */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-40 rounded-2xl bg-[#8C6410] text-white px-4 py-2 text-xs font-bold shadow-lg inline-flex items-center gap-2">
          <WifiOff className="w-4 h-4" />
          <span>Offline Mode — Cached lessons ready</span>
        </div>
      )}

      {updateAvailable && (
        <div className="fixed bottom-20 md:bottom-5 right-4 z-40 rounded-2xl bg-[#2A333C] text-white px-4 py-2.5 text-xs font-semibold shadow-lg inline-flex items-center gap-3">
          <span>New Buddy update ready!</span>
          <button
            type="button"
            onClick={() => updateAvailable()}
            className="inline-flex items-center gap-1 bg-[#3A9E99] text-white px-3 py-1 rounded-xl font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Update</span>
          </button>
        </div>
      )}
    </div>
  );
}
