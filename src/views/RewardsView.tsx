import React from 'react';
import {ArrowLeft, Star, Flame, Lock, CheckCircle2} from 'lucide-react';
import {BADGE_REWARDS, STICKER_REWARDS, STORYBOOK_IMAGES} from '../data/curriculum';
import type {RewardsState} from '../types/buddy';

interface RewardsViewProps {
  rewards: RewardsState;
  childName: string;
  onBack: () => void;
}

export const RewardsView: React.FC<RewardsViewProps> = ({rewards, childName, onBack}) => {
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
          Rewards & Stars
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      {/* Hero Star Shelf */}
      <section className="soft-card rounded-[2rem] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center">
        <div className="md:col-span-6 h-56 md:h-full bg-[#FFF5D6]">
          <img
            src={STORYBOOK_IMAGES.rewardsShelf}
            alt="Wooden shelf with star jar and stickers"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-6 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#2A333C]">
            {childName}’s Star Jar
          </h2>
          <div className="flex flex-wrap gap-6 tabular-nums">
            <div className="flex items-center gap-2.5">
              <Star className="w-8 h-8 fill-[#F5B83D] text-[#D99B1D]" />
              <div>
                <p className="font-display text-3xl font-bold text-[#2A333C] leading-none">
                  {rewards.totalStars}
                </p>
                <p className="text-xs font-semibold text-[#5C6B77]">Total Stars</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Flame className="w-8 h-8 text-[#E86F5B]" />
              <div>
                <p className="font-display text-3xl font-bold text-[#2A333C] leading-none">
                  {rewards.streakDays}
                </p>
                <p className="text-xs font-semibold text-[#5C6B77]">Day Streak</p>
              </div>
            </div>
          </div>
          <p className="text-sm text-[#5C6B77]">
            Every genuine attempt earns encouragement, and finishing words, stories, and sentences fills your jar with stars!
          </p>
        </div>
      </section>

      {/* Sticker Book */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#2A333C]">
          Sticker Book ({rewards.unlockedStickers.length}/{STICKER_REWARDS.length})
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3">
          {STICKER_REWARDS.map((st) => {
            const unlocked = rewards.totalStars >= st.requiredStars;
            return (
              <div
                key={st.id}
                className={`rounded-3xl p-4 text-center border flex flex-col items-center justify-center gap-1.5 min-h-[120px] ${
                  unlocked ? `${st.bgClass} border-transparent` : 'bg-[#F4F1EA] border-[#E4DDD0] opacity-65'
                }`}
              >
                <span className={`text-4xl ${unlocked ? '' : 'grayscale opacity-50'}`} aria-hidden="true">
                  {st.emoji}
                </span>
                <p className="text-xs font-bold text-[#2A333C]">{st.label}</p>
                <p className="text-[11px] font-semibold text-[#5C6B77] tabular-nums inline-flex items-center gap-1">
                  {unlocked ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2F754B]" />
                  ) : (
                    <>
                      <Lock className="w-3 h-3" /> {st.requiredStars}★
                    </>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#2A333C]">
          Achievement Badges ({rewards.unlockedBadges.length}/{BADGE_REWARDS.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BADGE_REWARDS.map((b) => {
            const unlocked = rewards.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`soft-card rounded-3xl p-5 flex items-center gap-4 ${
                  unlocked ? 'bg-[#FFFDF6] border-[#F0D589]' : 'opacity-70'
                }`}
              >
                <span className={`text-4xl ${unlocked ? '' : 'grayscale'}`} aria-hidden="true">
                  {b.emoji}
                </span>
                <div>
                  <h3 className="font-display font-semibold text-[#2A333C]">{b.title}</h3>
                  <p className="text-xs text-[#5C6B77]">{b.description}</p>
                  <p className={`text-xs font-bold mt-1 ${unlocked ? 'text-[#2F754B]' : 'text-[#7A8793]'}`}>
                    {unlocked ? 'Unlocked!' : 'Keep playing to unlock'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
