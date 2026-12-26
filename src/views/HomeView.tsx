import React from 'react';
import {
  Play,
  Mic,
  BookOpen,
  Repeat,
  HelpCircle,
  Puzzle,
  BookMarked,
  Theater,
  RotateCcw,
  Star,
  Map,
  MessageCircle,
  ShieldCheck,
  Volume2,
  ArrowRight,
  WifiOff,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {BuddyAvatar} from '../components/BuddyAvatar';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {STORYBOOK_IMAGES} from '../data/curriculum';
import {buildDailySessionPlan, getLevelDescription} from '../engine/curriculumPlanner';
import type {
  JourneyState,
  ModuleId,
  ParentSettings,
  ResumeState,
  RewardsState,
} from '../types/buddy';

interface HomeViewProps {
  settings: ParentSettings;
  rewards: RewardsState;
  journey: JourneyState;
  resume: ResumeState | null;
  wordsLearnedCount: number;
  wordsDueCount: number;
  isOnline: boolean;
  onNavigate: (module: ModuleId) => void;
  onSpeakGreeting: () => void;
}

const MODULE_TILES: Array<{
  id: ModuleId;
  title: string;
  hindi: string;
  icon: React.ReactNode;
  bg: string;
  text: string;
  offlineReady: boolean;
}> = [
  {id: 'words', title: 'Learn New Words', hindi: 'नए शब्द सीखें', icon: <BookOpen className="w-6 h-6" />, bg: 'bg-[#FCEAE6]', text: 'text-[#B34332]', offlineReady: true},
  {id: 'listen-repeat', title: 'Listen & Repeat', hindi: 'सुनो और दोहराओ', icon: <Repeat className="w-6 h-6" />, bg: 'bg-[#E1F5F3]', text: 'text-[#1F6E6A]', offlineReady: true},
  {id: 'quiz', title: 'Picture Quiz', hindi: 'तस्वीर प्रश्नोत्तरी', icon: <HelpCircle className="w-6 h-6" />, bg: 'bg-[#FFF5D6]', text: 'text-[#8C6410]', offlineReady: true},
  {id: 'sentences', title: 'Sentence Builder', hindi: 'वाक्य बनाओ', icon: <Puzzle className="w-6 h-6" />, bg: 'bg-[#EFEBF9]', text: 'text-[#55429E]', offlineReady: true},
  {id: 'story', title: 'Story Time', hindi: 'कहानी का समय', icon: <BookMarked className="w-6 h-6" />, bg: 'bg-[#FFEFE2]', text: 'text-[#A65319]', offlineReady: true},
  {id: 'roleplay', title: 'Role Play', hindi: 'रोल प्ले खेलो', icon: <Theater className="w-6 h-6" />, bg: 'bg-[#E7F5EC]', text: 'text-[#2F754B]', offlineReady: true},
  {id: 'revision', title: 'Daily Revision', hindi: 'रोज़ाना दोहराव', icon: <RotateCcw className="w-6 h-6" />, bg: 'bg-[#E6F4F9]', text: 'text-[#1F6B8C]', offlineReady: true},
  {id: 'free-chat', title: 'Free Chat', hindi: 'खुली बातचीत', icon: <MessageCircle className="w-6 h-6" />, bg: 'bg-[#FCEAF2]', text: 'text-[#9C3B66]', offlineReady: false},
];

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  rewards,
  journey,
  resume,
  wordsLearnedCount,
  wordsDueCount,
  isOnline,
  onNavigate,
  onSpeakGreeting,
}) => {
  const hour = new Date().getHours();
  const greetingTime = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const plan = buildDailySessionPlan(settings.dailyDuration);
  const levelMeta = getLevelDescription(journey.currentLevel);
  const completedSet = new Set(journey.completedSegmentsToday);

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Play Stage */}
      <section className="rounded-[2rem] bg-gradient-to-br from-[#E6F4F9] via-[#FDFBF5] to-[#FFF5D6] border border-[#E6DFD1] p-5 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-center">
          {/* Left: Buddy Character */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="relative">
              <BuddyAvatar expression="idle" size="lg" className="sm:w-56 sm:h-56 lg:w-64 lg:h-64" />
              <button
                type="button"
                onClick={onSpeakGreeting}
                className="absolute bottom-1 right-1 min-w-[46px] min-h-[46px] rounded-full bg-white border border-[#EAE4D8] shadow-md flex items-center justify-center text-[#2B8CB5] hover:bg-[#E6F4F9] transition-colors cursor-pointer"
                aria-label="Hear Buddy greet you"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#5C6B77] text-center">
              Day {journey.currentDay} of 90 · Level {journey.currentLevel}: {levelMeta.phase}
            </p>
          </div>

          {/* Right: Greeting & Primary CTAs */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-3.5 sm:space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs sm:text-sm font-bold text-[#2B8CB5]">
                {isOnline ? 'Online & offline ready' : 'Offline learning mode active'}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#2A333C] leading-tight text-balance">
                {greetingTime}, {settings.childName}!
              </h1>
              <p className="text-sm sm:text-lg text-[#5C6B77] max-w-xl mx-auto lg:mx-0">
                Let’s listen, repeat, and speak happy English sentences together with Buddy.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate(resume ? resume.module : 'words')}
                className="inline-flex items-center justify-center gap-3 min-h-[54px] sm:min-h-[60px] px-7 py-3 rounded-3xl bg-[#E86F5B] hover:bg-[#D95E4A] text-white font-display text-lg sm:text-xl font-semibold soft-btn-shadow transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                <span>{resume ? 'Continue Learning' : 'Start Learning'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('talk')}
                className="inline-flex items-center justify-center gap-3 min-h-[54px] sm:min-h-[60px] px-7 py-3 rounded-3xl bg-[#3A9E99] hover:bg-[#2F8580] text-white font-display text-lg sm:text-xl font-semibold soft-btn-shadow transition-all cursor-pointer"
              >
                <Mic className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>Talk to Buddy</span>
              </button>
            </div>

            {resume && (
              <p className="text-xs sm:text-sm text-[#5C6B77]">
                Last time: <strong className="text-[#2A333C]">{resume.label}</strong>
              </p>
            )}

            {/* Quiet Summary Row (no pills!) */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-1.5 pt-1 text-xs sm:text-sm text-[#5C6B77] tabular-nums">
              <button
                type="button"
                onClick={() => onNavigate('rewards')}
                className="inline-flex items-center gap-1.5 font-bold text-[#8C6410] hover:underline cursor-pointer min-h-[36px]"
              >
                <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-[#F5B83D] text-[#D99B1D]" />
                <span>
                  {rewards.totalStars} {rewards.totalStars === 1 ? 'Star' : 'Stars'}
                </span>
              </button>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#2A333C]">{wordsLearnedCount}</strong>{' '}
                {wordsLearnedCount === 1 ? 'word' : 'words'} learned
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#2A333C]">{rewards.streakDays}</strong> day streak
              </span>
              {wordsDueCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[#B34332]">{wordsDueCount}</strong> to revise
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Today's Guided Learning Plan */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A333C]">
              Today’s {settings.dailyDuration}-Minute Plan
            </h2>
            <p className="text-sm text-[#5C6B77]">
              Short, joyful steps designed for young listeners.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('journey')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2B8CB5] hover:underline min-h-[44px] cursor-pointer"
          >
            <span>See 90-day journey</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {plan.map((seg) => {
            const done = completedSet.has(seg.id);
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => onNavigate(seg.module)}
                className={`text-left rounded-2xl p-4 border transition-all min-h-[112px] flex flex-col justify-between cursor-pointer ${
                  done
                    ? 'bg-[#E7F5EC] border-[#B6DFC3]'
                    : 'bg-white border-[#EAE4D8] hover:border-[#3A9E99]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl" aria-hidden="true">{seg.emoji}</span>
                  <span className="text-xs font-bold text-[#5C6B77] tabular-nums">
                    {done ? 'Done' : `${seg.minutes} min`}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="font-display font-semibold text-[#2A333C] leading-snug">
                    {seg.title}
                  </p>
                  <p className="text-xs text-[#5C6B77] mt-0.5 line-clamp-1">{seg.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* All Play & Learn Activities */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A333C]">
            Choose an Activity
          </h2>
          {!isOnline && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C6410]">
              <WifiOff className="w-4 h-4" /> Offline activities ready
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {MODULE_TILES.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => onNavigate(tile.id)}
              className="soft-card rounded-3xl p-5 text-left hover:scale-[1.01] active:scale-[0.99] transition-transform cursor-pointer flex flex-col gap-3 min-h-[144px]"
            >
              <div className={`w-12 h-12 rounded-2xl ${tile.bg} ${tile.text} flex items-center justify-center`}>
                {tile.icon}
              </div>
              <div className="mt-auto">
                <h3 className="font-display text-lg font-semibold text-[#2A333C] leading-tight">
                  {tile.title}
                </h3>
                {settings.hindiAssist !== 'off' && (
                  <p className="text-sm text-[#5C6B77] mt-0.5">{tile.hindi}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Visual Storybook & Rewards Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('story')}
          className="group soft-card rounded-3xl overflow-hidden text-left cursor-pointer"
        >
          <div className="h-36 overflow-hidden bg-[#FFF5D6]">
            <img
              src={STORYBOOK_IMAGES.morningGarden}
              alt="Sunny apple garden story illustration"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <div className="p-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2A333C]">Storybook Corner</h3>
              <p className="text-xs text-[#5C6B77]">3 illustrated tales to read aloud</p>
            </div>
            <ArrowRight className="w-5 h-5 text-[#5C6B77] shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rewards')}
          className="group soft-card rounded-3xl overflow-hidden text-left cursor-pointer"
        >
          <div className="h-36 overflow-hidden bg-[#FFF5D6]">
            <img
              src={STORYBOOK_IMAGES.rewardsShelf}
              alt="Wooden shelf with star jar and colorful stickers"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <div className="p-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2A333C]">My Star Jar</h3>
              <p className="text-xs text-[#5C6B77]">
                {rewards.unlockedStickers.length} stickers · {rewards.unlockedBadges.length} badges
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-[#5C6B77] shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journey')}
          className="group soft-card rounded-3xl overflow-hidden text-left cursor-pointer"
        >
          <div className="h-36 overflow-hidden bg-[#E6F4F9] flex items-center justify-center px-4">
            <img
              src={STORYBOOK_IMAGES.buddyHero}
              alt="Buddy the bear cub holding a picture book"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <div className="p-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2A333C]">90-Day Journey</h3>
              <p className="text-xs text-[#5C6B77]">Currently Day {journey.currentDay} · Level {journey.currentLevel}</p>
            </div>
            <Map className="w-5 h-5 text-[#5C6B77] shrink-0" />
          </div>
        </button>
      </section>

      {/* Quiet Grown-Up Strip: PWA Install + Parent Gate */}
      <footer className="rounded-3xl bg-[#F4F0E6] border border-[#E6DFD1] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <p className="font-display font-semibold text-[#2A333C]">
            Grown-Ups Corner
          </p>
          <p className="text-sm text-[#5C6B77]">
            Add Buddy to your home screen or check progress behind the parent gate.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
              } else {
                document.exitFullscreen?.().catch(() => {});
              }
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-2xl bg-white border border-[#DED7C8] text-[#2A333C] font-semibold text-sm hover:bg-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {typeof document !== 'undefined' && document.fullscreenElement ? (
              <Minimize2 className="w-4 h-4 text-[#2B8CB5]" />
            ) : (
              <Maximize2 className="w-4 h-4 text-[#2B8CB5]" />
            )}
            <span>Full Screen</span>
          </button>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => onNavigate('parent')}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-2xl bg-white border border-[#DED7C8] text-[#2A333C] font-semibold text-sm hover:bg-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 text-[#3A9E99]" />
            <span>Parent Dashboard</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
