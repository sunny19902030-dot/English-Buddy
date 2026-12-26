import React from 'react';
import {ArrowLeft, MessageCircle} from 'lucide-react';
import {FREE_CHAT_TOPICS} from '../data/curriculum';
import type {FreeChatTopic, ParentSettings} from '../types/buddy';

interface FreeChatViewProps {
  settings: ParentSettings;
  onBack: () => void;
  onStartTopic: (topic: FreeChatTopic) => void;
}

export const FreeChatView: React.FC<FreeChatViewProps> = ({
  settings,
  onBack,
  onStartTopic,
}) => {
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
          Free Conversation
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      <p className="text-sm text-[#5C6B77] text-center max-w-xl mx-auto">
        Level 6 — Pick a safe, happy topic and chat freely with Buddy using the words you know!
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FREE_CHAT_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => onStartTopic(topic)}
            className="soft-card rounded-3xl p-6 text-left flex flex-col gap-3 hover:border-[#3A9E99] transition-all cursor-pointer min-h-[172px]"
          >
            <div className={`w-14 h-14 rounded-2xl ${topic.bgClass} flex items-center justify-center text-3xl`}>
              {topic.emoji}
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#2A333C]">{topic.title}</h2>
              {settings.hindiAssist !== 'off' && (
                <p className="text-xs font-semibold text-[#8C6410]">{topic.hindiTitle}</p>
              )}
              <p className="text-sm text-[#5C6B77] mt-1">“{topic.starter}”</p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-bold text-[#3A9E99]">
              <MessageCircle className="w-4 h-4" />
              <span>Chat with Buddy</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
