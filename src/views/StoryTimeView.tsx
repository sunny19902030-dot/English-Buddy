import React, {useState} from 'react';
import {ArrowLeft, Volume2, ArrowRight, CheckCircle2, BookOpen} from 'lucide-react';
import {STORIES} from '../data/curriculum';
import {playStarChime, speakBuddy} from '../services/voiceService';
import type {ParentSettings, StoryItem} from '../types/buddy';

interface StoryTimeViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onCompleteStory: () => void;
}

export const StoryTimeView: React.FC<StoryTimeViewProps> = ({
  settings,
  onBack,
  onCompleteStory,
}) => {
  const [selectedStory, setSelectedStory] = useState<StoryItem | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const openStory = (story: StoryItem) => {
    setSelectedStory(story);
    setPageIdx(0);
    setAnswered(false);
    setFeedback(null);
    setFinished(false);
    speakBuddy(story.pages[0].text, {rate: settings.speakingSpeed});
  };

  if (!selectedStory) {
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
            Interactive Story Time
          </h1>
          <span className="w-16" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STORIES.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => openStory(story)}
              className="group soft-card rounded-[2rem] overflow-hidden text-left flex flex-col cursor-pointer"
            >
              <div className="h-48 overflow-hidden bg-[#FFF5D6]">
                <img
                  src={story.coverImage}
                  alt={story.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col gap-2">
                <p className="text-xs font-bold text-[#A65319]">
                  {story.durationLabel} · {story.pages.length} pages
                </p>
                <h2 className="font-display text-xl font-semibold text-[#2A333C]">
                  {story.title}
                </h2>
                {settings.hindiAssist !== 'off' && (
                  <p className="text-sm font-semibold text-[#8C6410]">{story.hindiTitle}</p>
                )}
                <p className="text-sm text-[#5C6B77] mt-auto pt-1">{story.summary}</p>
                <div className="pt-3 inline-flex items-center gap-2 text-sm font-bold text-[#3A9E99]">
                  <BookOpen className="w-4 h-4" />
                  <span>Read Together</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const page = selectedStory.pages[pageIdx];

  const handleChoice = (label: string, isTarget: boolean) => {
    if (isTarget) {
      setAnswered(true);
      setFeedback(`Yay! You found ${label}!`);
      playStarChime(settings.soundEffects);
      speakBuddy(`Yay! ${label}! Wonderful listening!`, {rate: settings.speakingSpeed});
    } else {
      setFeedback(`Good try! Look for ${page.targetWord}.`);
      speakBuddy(`Good try! Can you find ${page.targetWord}?`, {rate: settings.speakingSpeed});
    }
  };

  const handleNextPage = () => {
    if (pageIdx + 1 < selectedStory.pages.length) {
      const next = pageIdx + 1;
      setPageIdx(next);
      setAnswered(false);
      setFeedback(null);
      speakBuddy(selectedStory.pages[next].text, {rate: settings.speakingSpeed});
    } else {
      setFinished(true);
      playStarChime(settings.soundEffects);
      onCompleteStory();
      speakBuddy('Hooray! We finished the story together! You earned two stars!', {
        rate: settings.speakingSpeed,
      });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSelectedStory(null)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-white border border-[#EAE4D8] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Stories</span>
        </button>
        <span className="font-display font-semibold text-[#2A333C] truncate px-2">
          {selectedStory.title}
        </span>
        <span className="text-sm font-semibold text-[#5C6B77] tabular-nums">
          {pageIdx + 1} / {selectedStory.pages.length}
        </span>
      </div>

      <div className="max-w-3xl mx-auto soft-card rounded-[2rem] overflow-hidden">
        <div className="relative h-56 sm:h-72 bg-[#FFF5D6]">
          <img
            src={selectedStory.coverImage}
            alt={selectedStory.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-4 right-4 w-16 h-16 rounded-2xl bg-white/95 border border-[#EAE4D8] flex items-center justify-center text-4xl shadow-md">
            {page.highlightEmoji}
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5 text-center">
          {finished ? (
            <div className="space-y-4 py-4">
              <div className="text-6xl" aria-hidden="true">🎉</div>
              <h2 className="font-display text-3xl font-bold text-[#2A333C]">
                The End! Amazing Listening!
              </h2>
              <p className="text-[#5C6B77]">
                You finished “{selectedStory.title}” and earned 2 shiny stars!
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedStory(null)}
                  className="min-h-[54px] px-7 rounded-2xl bg-[#3A9E99] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
                >
                  Pick Another Story
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[54px] px-6 rounded-2xl bg-[#F4F1EA] text-[#2A333C] font-semibold cursor-pointer"
                >
                  Back Home
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#2A333C] leading-snug">
                {page.text}
              </p>
              {settings.hindiAssist !== 'off' && (
                <p className="text-sm font-semibold text-[#8C6410]">{page.hindiHint}</p>
              )}

              <button
                type="button"
                onClick={() => speakBuddy(page.text, {rate: settings.speakingSpeed})}
                className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-[#E6F4F9] text-[#1F6B8C] font-bold cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
                <span>Read Aloud</span>
              </button>

              <div className="pt-3 border-t border-[#EFECE4] space-y-3">
                <p className="text-sm font-bold text-[#5C6B77]">{page.promptQuestion}</p>
                <div className="grid grid-cols-3 gap-3">
                  {page.choices.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => handleChoice(ch.label, ch.isTarget)}
                      className={`min-h-[96px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        answered && ch.isTarget
                          ? 'bg-[#E7F5EC] border-[#4E9F6E]'
                          : 'bg-[#FBF9F4] border-[#EAE4D8] hover:border-[#3A9E99]'
                      }`}
                    >
                      <span className="text-4xl" aria-hidden="true">{ch.emoji}</span>
                      <span className="font-bold text-sm text-[#2A333C]">{ch.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {feedback && (
                <div
                  className={`rounded-2xl px-4 py-3 font-bold inline-flex items-center gap-2 ${
                    answered ? 'bg-[#E7F5EC] text-[#2F754B]' : 'bg-[#FFF5D6] text-[#8C6410]'
                  }`}
                >
                  {answered && <CheckCircle2 className="w-5 h-5" />}
                  <span>{feedback}</span>
                </div>
              )}

              {answered && (
                <div>
                  <button
                    type="button"
                    onClick={handleNextPage}
                    className="inline-flex items-center gap-2 min-h-[54px] px-8 rounded-2xl bg-[#E86F5B] text-white font-display text-lg font-semibold soft-btn-shadow cursor-pointer"
                  >
                    <span>{pageIdx + 1 === selectedStory.pages.length ? 'Finish Story' : 'Next Page'}</span>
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
