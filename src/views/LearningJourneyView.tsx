import React from 'react';
import {ArrowLeft, CheckCircle2, ArrowRight} from 'lucide-react';
import {buildDailySessionPlan, get90DayRoadmap, getLevelDescription} from '../engine/curriculumPlanner';
import type {JourneyState, ModuleId, ParentSettings} from '../types/buddy';

interface LearningJourneyViewProps {
  settings: ParentSettings;
  journey: JourneyState;
  onBack: () => void;
  onNavigate: (module: ModuleId) => void;
}

const LEVELS: Array<{level: 1 | 2 | 3 | 4 | 5 | 6; days: string; module: ModuleId; color: string}> = [
  {level: 1, days: 'Days 1–15', module: 'words', color: 'bg-[#FCEAE6] text-[#B34332]'},
  {level: 2, days: 'Days 16–30', module: 'quiz', color: 'bg-[#FFF5D6] text-[#8C6410]'},
  {level: 3, days: 'Days 31–45', module: 'sentences', color: 'bg-[#EFEBF9] text-[#55429E]'},
  {level: 4, days: 'Days 46–60', module: 'listen-repeat', color: 'bg-[#E6F4F9] text-[#1F6B8C]'},
  {level: 5, days: 'Days 61–75', module: 'roleplay', color: 'bg-[#E7F5EC] text-[#2F754B]'},
  {level: 6, days: 'Days 76–90', module: 'free-chat', color: 'bg-[#FCEAF2] text-[#9C3B66]'},
];

export const LearningJourneyView: React.FC<LearningJourneyViewProps> = ({
  settings,
  journey,
  onBack,
  onNavigate,
}) => {
  const plan = buildDailySessionPlan(settings.dailyDuration);
  const roadmap = get90DayRoadmap();
  const completedSet = new Set(journey.completedSegmentsToday);
  const pct = Math.min(100, Math.round((journey.currentDay / 90) * 100));

  return (
    <div className="space-y-8 pb-8">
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
          90-Day Learning Journey
        </h1>
        <span className="text-sm font-bold text-[#3A9E99] tabular-nums">
          Day {journey.currentDay}/90
        </span>
      </div>

      {/* Mastery Progress Bar */}
      <section className="soft-card rounded-[2rem] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2A333C]">
              Adaptive Level {journey.currentLevel}: {getLevelDescription(journey.currentLevel).phase}
            </h2>
            <p className="text-sm text-[#5C6B77]">
              You move forward by understanding words & sentences — never rushed by the calendar!
            </p>
          </div>
          <span className="font-display text-2xl font-bold text-[#2B8CB5] tabular-nums">{pct}%</span>
        </div>
        <div className="h-4 rounded-full bg-[#EFECE4] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3A9E99] to-[#F5B83D] transition-all duration-500"
            style={{width: `${Math.max(4, pct)}%`}}
          />
        </div>
      </section>

      {/* Today's Session Structure */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2A333C]">
          Today’s {settings.dailyDuration}-Minute Routine
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {plan.map((seg) => {
            const done = completedSet.has(seg.id);
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => onNavigate(seg.module)}
                className={`soft-card rounded-2xl p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${
                  done ? 'bg-[#E7F5EC] border-[#A8D5B6]' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">{seg.emoji}</span>
                  <div>
                    <p className="font-display font-semibold text-[#2A333C]">{seg.title}</p>
                    <p className="text-xs text-[#5C6B77] tabular-nums">{seg.minutes} min · {seg.description}</p>
                  </div>
                </div>
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-[#2F754B] shrink-0" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#7A8793] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 6 Progressive Levels */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#2A333C]">
          Six Progressive Learning Levels
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {LEVELS.map((lv) => {
            const meta = getLevelDescription(lv.level);
            const isCurrent = journey.currentLevel === lv.level;
            return (
              <button
                key={lv.level}
                type="button"
                onClick={() => onNavigate(lv.module)}
                className={`soft-card rounded-3xl p-5 text-left space-y-2 cursor-pointer transition-all ${
                  isCurrent ? 'ring-2 ring-[#3A9E99]' : 'hover:border-[#3A9E99]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`px-3 py-1 rounded-xl text-xs font-bold ${lv.color}`}>
                    Level {lv.level}
                  </span>
                  <span className="text-xs font-semibold text-[#5C6B77] tabular-nums">
                    {isCurrent ? 'Active' : lv.days}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#2A333C] flex items-center gap-2">
                  <span aria-hidden="true">{meta.emoji}</span>
                  <span>{meta.phase}</span>
                </h3>
                <p className="text-sm text-[#5C6B77]">{meta.focus}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact 90-Day Stepping Stones Grid */}
      <section className="soft-card rounded-[2rem] p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#2A333C]">
          90-Day Stepping Stones
        </h2>
        <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5 tabular-nums">
          {roadmap.map((d) => {
            const done = d.day < journey.currentDay;
            const current = d.day === journey.currentDay;
            return (
              <div
                key={d.day}
                title={`Day ${d.day}: Level ${d.level} ${d.phaseTitle}`}
                className={`h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                  done
                    ? 'bg-[#4E9F6E] text-white'
                    : current
                      ? 'bg-[#F5B83D] text-[#2A333C] ring-2 ring-[#D99B1D]'
                      : 'bg-[#F4F1EA] text-[#7A8793]'
                }`}
              >
                {d.day}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
