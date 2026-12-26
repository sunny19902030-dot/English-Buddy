import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  Trash2,
  Download,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {VOCAB_ITEMS} from '../data/curriculum';
import {computeMasteryStats} from '../engine/spacedRepetition';
import {getLevelDescription} from '../engine/curriculumPlanner';
import {PWAInstallButton} from '../components/PWAInstallButton';
import type {
  BuddyVoiceOption,
  DailyDuration,
  DifficultyMode,
  HindiAssistLevel,
  PersistedAppData,
  ParentSettings,
} from '../types/buddy';

interface ParentDashboardViewProps {
  data: PersistedAppData;
  aiAvailable: boolean;
  onBack: () => void;
  onUpdateSettings: (partial: Partial<ParentSettings>) => void;
  onResetAll: () => void;
}

export const ParentDashboardView: React.FC<ParentDashboardViewProps> = ({
  data,
  aiAvailable,
  onBack,
  onUpdateSettings,
  onResetAll,
}) => {
  // Parental Gate state (friendly grown-up arithmetic check)
  const [unlocked, setUnlocked] = useState(false);
  const [gateA] = useState(7);
  const [gateB] = useState(5);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(
    () => computeMasteryStats(VOCAB_ITEMS, data.wordProgress),
    [data.wordProgress]
  );

  const totals = useMemo(() => {
    const totalSeconds = data.sessions.reduce((a, s) => a + s.durationSeconds, 0);
    const sentencesSpoken = data.sessions.reduce((a, s) => a + s.sentencesSpoken, 0);
    const listenCorrect = data.sessions.reduce((a, s) => a + s.listeningCorrect, 0);
    const listenTotal = data.sessions.reduce((a, s) => a + s.listeningTotal, 0);
    const conversationTurns = data.sessions.reduce((a, s) => a + s.conversationTurns, 0);
    return {
      totalMinutes: Math.max(1, Math.round(totalSeconds / 60)),
      rawMinutes: Math.round(totalSeconds / 60),
      sentencesSpoken,
      listeningPct: listenTotal > 0 ? Math.round((listenCorrect / listenTotal) * 100) : stats.accuracyPercent,
      conversationTurns,
    };
  }, [data.sessions, stats.accuracyPercent]);

  const weeklyBars = useMemo(() => {
    const days: Array<{label: string; minutes: number}> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', {weekday: 'short'});
      const secs = data.sessions
        .filter((s) => s.date === key)
        .reduce((acc, s) => acc + s.durationSeconds, 0);
      days.push({label, minutes: secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0});
    }
    return days;
  }, [data.sessions]);

  const maxMinutes = Math.max(10, ...weeklyBars.map((b) => b.minutes));

  const recommendedNext =
    stats.needsRevisionCount >= 2
      ? 'Daily Revision — revisit tricky words gently'
      : stats.totalPractised < 6
        ? 'Learn New Words — Level 1 Fruits & Animals'
        : totals.sentencesSpoken < 4
          ? 'Sentence Builder — short everyday patterns'
          : 'Everyday Role Play — practice real-life speaking';

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(gateInput.trim()) === gateA + gateB) {
      setUnlocked(true);
      setGateError('');
    } else {
      setGateError('Please try again — this area is for parents.');
    }
  };

  const update = (partial: Partial<ParentSettings>) => {
    onUpdateSettings(partial);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-english-buddy-progress-${data.settings.childName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-10 space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Buddy</span>
        </button>

        <form
          onSubmit={handleUnlock}
          className="soft-card rounded-[2rem] p-8 text-center space-y-5"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#E1F5F3] text-[#1F6E6A] flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-[#2A333C]">
              Grown-Ups Only
            </h1>
            <p className="text-sm text-[#5C6B77]">
              Please solve this quick sum to open the Parent Dashboard:
            </p>
          </div>
          <p className="font-display text-4xl font-bold text-[#2A333C] tabular-nums">
            {gateA} + {gateB} = ?
          </p>
          <div>
            <label htmlFor="parent-gate-input" className="sr-only">
              Answer
            </label>
            <input
              id="parent-gate-input"
              type="number"
              inputMode="numeric"
              value={gateInput}
              onChange={(e) => setGateInput(e.target.value)}
              placeholder="Enter answer"
              className="w-full min-h-[52px] px-4 rounded-2xl border border-[#D8D1C2] text-center font-display text-2xl tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3A9E99]"
            />
          </div>
          {gateError && <p className="text-sm font-semibold text-[#B34332]">{gateError}</p>}
          <button
            type="submit"
            className="w-full min-h-[54px] rounded-2xl bg-[#3A9E99] hover:bg-[#2F8580] text-white font-display text-lg font-semibold cursor-pointer"
          >
            Unlock Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Child View</span>
        </button>

        <div className="flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#3A9E99]" />
          <h1 className="font-display text-2xl font-bold text-[#2A333C]">
            Parent Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2F754B]">
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Real Progress Summary Grid */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
        <div className="soft-card rounded-3xl p-5">
          <p className="text-xs font-bold text-[#5C6B77]">Vocabulary Learned</p>
          <p className="font-display text-3xl font-bold text-[#2A333C] mt-1">
            {stats.totalLearned}
            <span className="text-base font-semibold text-[#7A8793]"> / {VOCAB_ITEMS.length}</span>
          </p>
          <p className="text-xs text-[#5C6B77] mt-1">{stats.totalPractised} words practised</p>
        </div>

        <div className="soft-card rounded-3xl p-5">
          <p className="text-xs font-bold text-[#5C6B77]">Needs Revision</p>
          <p className="font-display text-3xl font-bold text-[#B34332] mt-1">
            {stats.needsRevisionCount}
          </p>
          <p className="text-xs text-[#5C6B77] mt-1">Scheduled automatically</p>
        </div>

        <div className="soft-card rounded-3xl p-5">
          <p className="text-xs font-bold text-[#5C6B77]">Sentences Spoken</p>
          <p className="font-display text-3xl font-bold text-[#55429E] mt-1">
            {totals.sentencesSpoken}
          </p>
          <p className="text-xs text-[#5C6B77] mt-1">{totals.conversationTurns} chat turns</p>
        </div>

        <div className="soft-card rounded-3xl p-5">
          <p className="text-xs font-bold text-[#5C6B77]">Listening Score</p>
          <p className="font-display text-3xl font-bold text-[#2F754B] mt-1">
            {totals.listeningPct}%
          </p>
          <p className="text-xs text-[#5C6B77] mt-1">{totals.rawMinutes} min total time</p>
        </div>
      </section>

      {/* Weekly Chart + Level / Recommendation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 soft-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#2A333C]">
              Weekly Learning Minutes
            </h2>
            <span className="text-xs font-semibold text-[#5C6B77] tabular-nums">
              Goal: {data.settings.dailyDuration} min/day
            </span>
          </div>
          <div className="h-44 flex items-end justify-between gap-2 pt-4">
            {weeklyBars.map((bar) => {
              const heightPct = bar.minutes > 0 ? Math.max(10, Math.round((bar.minutes / maxMinutes) * 100)) : 4;
              return (
                <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#5C6B77] tabular-nums">
                    {bar.minutes > 0 ? `${bar.minutes}m` : ''}
                  </span>
                  <div
                    className={`w-full max-w-[44px] rounded-xl transition-all ${
                      bar.minutes >= data.settings.dailyDuration
                        ? 'bg-[#4E9F6E]'
                        : bar.minutes > 0
                          ? 'bg-[#3A9E99]'
                          : 'bg-[#ECE7DC]'
                    }`}
                    style={{height: `${heightPct}%`}}
                  />
                  <span className="text-xs font-semibold text-[#5C6B77]">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 soft-card rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#2A333C]">
            Current Level & Next Step
          </h2>
          <div className="rounded-2xl bg-[#E6F4F9] p-4 space-y-1">
            <p className="text-xs font-bold text-[#1F6B8C]">
              Day {data.journey.currentDay} of 90
            </p>
            <p className="font-display text-lg font-semibold text-[#2A333C] leading-snug">
              Level {data.journey.currentLevel} — {getLevelDescription(data.journey.currentLevel).phase}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#5C6B77]">Recommended Next Lesson</p>
            <p className="text-sm font-semibold text-[#2A333C]">{recommendedNext}</p>
          </div>
          <div className="text-xs text-[#5C6B77] pt-2 border-t border-[#EFECE4] space-y-1">
            <p>Stars earned: <strong className="text-[#2A333C] tabular-nums">{data.rewards.totalStars}</strong></p>
            <p>Stories completed: <strong className="text-[#2A333C] tabular-nums">{data.rewards.storiesCompleted}</strong></p>
            <p>Role plays finished: <strong className="text-[#2A333C] tabular-nums">{data.rewards.rolePlaysCompleted}</strong></p>
          </div>
        </div>
      </section>

      {/* Child Profile & Learning Settings */}
      <section className="soft-card rounded-3xl p-6 space-y-6">
        <h2 className="font-display text-xl font-semibold text-[#2A333C]">
          Child & Lesson Settings
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label htmlFor="child-name-input" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Child’s Nickname
            </label>
            <input
              id="child-name-input"
              type="text"
              value={data.settings.childName}
              maxLength={24}
              onChange={(e) => update({childName: e.target.value || 'Little Star'})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold focus:outline-none focus:ring-2 focus:ring-[#3A9E99]"
            />
          </div>

          <div>
            <label htmlFor="child-age-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Age
            </label>
            <select
              id="child-age-select"
              value={data.settings.childAge}
              onChange={(e) => update({childAge: Number(e.target.value) as 3 | 4 | 5 | 6})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value={3}>3 years</option>
              <option value={4}>4 years</option>
              <option value={5}>5 years</option>
              <option value={6}>6 years</option>
            </select>
          </div>

          <div>
            <label htmlFor="primary-lang-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Primary Language
            </label>
            <select
              id="primary-lang-select"
              value={data.settings.primaryLanguage}
              onChange={(e) =>
                update({primaryLanguage: e.target.value as 'Hindi' | 'Hinglish' | 'Other'})
              }
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="duration-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Daily Session Duration
            </label>
            <select
              id="duration-select"
              value={data.settings.dailyDuration}
              onChange={(e) => update({dailyDuration: Number(e.target.value) as DailyDuration})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value={5}>5 minutes (Quick)</option>
              <option value={10}>10 minutes (Recommended)</option>
              <option value={15}>15 minutes (Extended)</option>
            </select>
          </div>

          <div>
            <label htmlFor="hindi-assist-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Hindi Assistance
            </label>
            <select
              id="hindi-assist-select"
              value={data.settings.hindiAssist}
              onChange={(e) => update({hindiAssist: e.target.value as HindiAssistLevel})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value="full">Full Hindi support</option>
              <option value="reduced">Reduced (Gentle fade-out)</option>
              <option value="off">English only</option>
            </select>
          </div>

          <div>
            <label htmlFor="difficulty-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Difficulty Level
            </label>
            <select
              id="difficulty-select"
              value={String(data.settings.difficultyMode)}
              onChange={(e) => {
                const v = e.target.value;
                update({difficultyMode: v === 'auto' ? 'auto' : (Number(v) as DifficultyMode)});
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value="auto">Adaptive (Auto)</option>
              <option value="1">Level 1: Vocabulary</option>
              <option value="2">Level 2: Identification</option>
              <option value="3">Level 3: Sentences</option>
              <option value="4">Level 4: Q&A</option>
              <option value="5">Level 5: Role Play</option>
              <option value="6">Level 6: Free Chat</option>
            </select>
          </div>

          <div>
            <label htmlFor="speed-range" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Speaking Speed: {data.settings.speakingSpeed.toFixed(2)}×
            </label>
            <input
              id="speed-range"
              type="range"
              min={0.65}
              max={1.0}
              step={0.05}
              value={data.settings.speakingSpeed}
              onChange={(e) => update({speakingSpeed: Number(e.target.value)})}
              className="w-full accent-[#3A9E99] min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="voice-select" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Buddy’s Voice (Online TTS)
            </label>
            <select
              id="voice-select"
              value={data.settings.voiceName}
              onChange={(e) => update({voiceName: e.target.value as BuddyVoiceOption})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold bg-white"
            >
              <option value="Puck">Puck (Cheerful & playful)</option>
              <option value="Kore">Kore (Warm & gentle)</option>
              <option value="Zephyr">Zephyr (Bright & clear)</option>
              <option value="Aoede">Aoede (Soft storyteller)</option>
            </select>
          </div>

          <div>
            <label htmlFor="reminder-time" className="block text-sm font-bold text-[#2A333C] mb-1.5">
              Daily Reminder Time
            </label>
            <input
              id="reminder-time"
              type="time"
              value={data.settings.reminderTime}
              onChange={(e) => update({reminderTime: e.target.value, reminderEnabled: true})}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#D8D1C2] font-semibold"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={data.settings.soundEffects}
            onChange={(e) => update({soundEffects: e.target.checked})}
            className="w-5 h-5 accent-[#3A9E99]"
          />
          <span className="text-sm font-semibold text-[#2A333C]">
            Play soft celebration chimes when earning stars
          </span>
        </label>
      </section>

      {/* Child Safety, Privacy & Live AI Consent */}
      <section className="soft-card rounded-3xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#3A9E99] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#2A333C]">
              Child Safety, Privacy & Online AI Voice
            </h2>
            <p className="text-sm text-[#5C6B77] leading-relaxed">
              By default, My English Buddy runs in <strong>parent-operated offline-safe mode</strong> using built-in lessons and your device’s speech engine. No raw voice recordings are stored, there are no ads, and all learning history stays inside this browser.
            </p>
            <p className="text-sm text-[#5C6B77] leading-relaxed">
              If you turn on Online AI Teacher below, short spoken transcripts or live audio streams are sent securely through our server to generate Buddy’s child-safe preschool replies without server-side prompt retention. Parents should confirm this aligns with their local guidelines and AI provider terms before enabling.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F6F3EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-[#2A333C]">
              Enable Online AI Conversation & Live Voice
            </p>
            <p className="text-xs text-[#5C6B77]">
              {aiAvailable
                ? 'Requires internet connectivity and parent permission.'
                : 'Offline mode active (online AI server key not attached).'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={data.settings.liveAiEnabled && data.settings.parentalConsentAccepted}
              onChange={(e) => {
                const enabled = e.target.checked;
                update({
                  liveAiEnabled: enabled,
                  parentalConsentAccepted: enabled,
                  parentalConsentDate: enabled ? new Date().toISOString() : null,
                });
              }}
              className="w-5 h-5 accent-[#3A9E99]"
            />
            <span className="text-sm font-bold text-[#2A333C]">
              {data.settings.liveAiEnabled ? 'Enabled by Parent' : 'Off (Guided Mode)'}
            </span>
          </label>
        </div>
      </section>

      {/* Data Export & Reset */}
      <section className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-white border border-[#EAE4D8] font-semibold text-[#2A333C] cursor-pointer hover:bg-[#F6F2E9]"
        >
          <Download className="w-4 h-4" />
          <span>Export Progress JSON</span>
        </button>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-[#FCEAE6] text-[#B34332] font-semibold cursor-pointer hover:bg-[#FADCD6]"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset Learning History</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 bg-[#FCEAE6] rounded-2xl p-2">
            <AlertTriangle className="w-4 h-4 text-[#B34332] ml-2" />
            <span className="text-xs font-bold text-[#B34332]">Delete all progress?</span>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="min-h-[38px] px-3 rounded-xl bg-[#B34332] text-white text-xs font-bold cursor-pointer"
            >
              Yes, Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[38px] px-3 rounded-xl bg-white text-[#2A333C] text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
