import React from 'react';
import {Mic, MicOff, Volume2, Sparkles, WifiOff, Smile} from 'lucide-react';
import type {VoiceState} from '../types/buddy';

interface VoiceStateBarProps {
  state: VoiceState;
}

const STATE_CONFIG: Record<
  VoiceState,
  {label: string; bg: string; text: string; icon: React.ReactNode}
> = {
  idle: {
    label: 'Buddy is ready to play',
    bg: 'bg-[#E6F4F9]',
    text: 'text-[#1F6B8C]',
    icon: <Smile className="w-4 h-4 shrink-0" />,
  },
  speaking: {
    label: 'Buddy is speaking',
    bg: 'bg-[#FFF5D6]',
    text: 'text-[#8C6410]',
    icon: <Volume2 className="w-4 h-4 shrink-0" />,
  },
  listening: {
    label: 'Buddy is listening',
    bg: 'bg-[#E1F5F3]',
    text: 'text-[#1F6E6A]',
    icon: <Mic className="w-4 h-4 shrink-0" />,
  },
  thinking: {
    label: 'Buddy is thinking',
    bg: 'bg-[#EFEBF9]',
    text: 'text-[#55429E]',
    icon: <Sparkles className="w-4 h-4 shrink-0" />,
  },
  'mic-disabled': {
    label: 'Microphone is disabled',
    bg: 'bg-[#EEF1F6]',
    text: 'text-[#4B5866]',
    icon: <MicOff className="w-4 h-4 shrink-0" />,
  },
  interrupted: {
    label: 'Connection is interrupted',
    bg: 'bg-[#FCEAE6]',
    text: 'text-[#B34332]',
    icon: <WifiOff className="w-4 h-4 shrink-0" />,
  },
};

export const VoiceStateBar: React.FC<VoiceStateBarProps> = ({state}) => {
  const cfg = STATE_CONFIG[state];
  return (
    <div
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-semibold ${cfg.bg} ${cfg.text}`}
      role="status"
      aria-live="polite"
    >
      {cfg.icon}
      <span className="whitespace-nowrap">{cfg.label}</span>
    </div>
  );
};
