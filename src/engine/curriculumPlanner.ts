import type {DailyDuration, DailySegmentPlan, JourneyState} from '../types/buddy';

export function buildDailySessionPlan(duration: DailyDuration): DailySegmentPlan[] {
  if (duration === 5) {
    return [
      {id: 'greetings', title: 'Greetings', minutes: 1, module: 'talk', description: 'Say hello to Buddy', emoji: '👋'},
      {id: 'revision', title: 'Quick Revision', minutes: 1, module: 'revision', description: 'Remember yesterday’s words', emoji: '🌻'},
      {id: 'vocab', title: 'New Word', minutes: 1, module: 'words', description: 'Meet friendly picture cards', emoji: '🍎'},
      {id: 'sentence', title: 'Sentence Play', minutes: 1, module: 'sentences', description: 'Build one short sentence', emoji: '🧩'},
      {id: 'recap', title: 'Stars & Recap', minutes: 1, module: 'rewards', description: 'Collect today’s shiny stars', emoji: '⭐'},
    ];
  }

  if (duration === 15) {
    return [
      {id: 'greetings', title: 'Greetings', minutes: 1, module: 'talk', description: 'Warm hello and how are you', emoji: '👋'},
      {id: 'revision', title: 'Lesson Revision', minutes: 3, module: 'revision', description: 'Spaced repetition review', emoji: '🌻'},
      {id: 'vocab', title: 'New Vocabulary', minutes: 3, module: 'words', description: 'Explore picture word cards', emoji: '🍎'},
      {id: 'sentence', title: 'Sentence Formation', minutes: 3, module: 'sentences', description: 'Speak short sentence patterns', emoji: '🧩'},
      {id: 'conversation', title: 'Interactive Conversation', minutes: 4, module: 'roleplay', description: 'Real-life speaking practice', emoji: '💬'},
      {id: 'recap', title: 'Rewards & Recap', minutes: 1, module: 'rewards', description: 'Celebrate stickers and progress', emoji: '⭐'},
    ];
  }

  // Default 10-minute plan matching exact curriculum allocation
  return [
    {id: 'greetings', title: 'Greetings', minutes: 1, module: 'talk', description: 'Warm hello with Buddy', emoji: '👋'},
    {id: 'revision', title: 'Lesson Revision', minutes: 2, module: 'revision', description: 'Revise familiar words', emoji: '🌻'},
    {id: 'vocab', title: 'New Vocabulary', minutes: 2, module: 'words', description: 'Learn colourful new words', emoji: '🍎'},
    {id: 'sentence', title: 'Sentence Formation', minutes: 2, module: 'sentences', description: 'Tap blocks to build sentences', emoji: '🧩'},
    {id: 'conversation', title: 'Interactive Conversation', minutes: 2, module: 'roleplay', description: 'Play a mini real-life scene', emoji: '💬'},
    {id: 'recap', title: 'Rewards & Recap', minutes: 1, module: 'rewards', description: 'Cheer and earn stars', emoji: '⭐'},
  ];
}

export interface JourneyDayMeta {
  day: number;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  phaseTitle: string;
  focusLabel: string;
  emoji: string;
}

const PHASE_NAMES: Record<1 | 2 | 3 | 4 | 5 | 6, {phase: string; focus: string; emoji: string}> = {
  1: {phase: 'Vocabulary Recognition', focus: 'First words & sounds', emoji: '🍎'},
  2: {phase: 'Object Identification', focus: 'What is this?', emoji: '🔎'},
  3: {phase: 'Sentence Formation', focus: 'Short happy sentences', emoji: '🧩'},
  4: {phase: 'Questions & Answers', focus: 'Everyday Q&A', emoji: '❓'},
  5: {phase: 'Everyday Role Play', focus: 'Real-life dialogues', emoji: '🎭'},
  6: {phase: 'Independent Conversation', focus: 'Free friendly chat', emoji: '💬'},
};

export function getLevelForDay(day: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (day <= 15) return 1;
  if (day <= 30) return 2;
  if (day <= 45) return 3;
  if (day <= 60) return 4;
  if (day <= 75) return 5;
  return 6;
}

export function get90DayRoadmap(): JourneyDayMeta[] {
  return Array.from({length: 90}, (_, idx) => {
    const day = idx + 1;
    const level = getLevelForDay(day);
    const meta = PHASE_NAMES[level];
    return {
      day,
      level,
      phaseTitle: meta.phase,
      focusLabel: meta.focus,
      emoji: meta.emoji,
    };
  });
}

export function getLevelDescription(level: 1 | 2 | 3 | 4 | 5 | 6) {
  return PHASE_NAMES[level];
}

/**
 * Progresses by demonstrated understanding rather than calendar days:
 * - advance level after steady mastery
 * - step down gently after repeated struggles
 */
export function advanceJourneyByMastery(
  journey: JourneyState,
  wasSuccess: boolean,
  totalSegmentsRequired: number,
  todayKey: string,
  segmentId?: string
): JourneyState {
  const isNewDay = journey.lastSegmentDate !== todayKey;
  const completedToday = isNewDay ? [] : [...journey.completedSegmentsToday];
  if (segmentId && !completedToday.includes(segmentId)) {
    completedToday.push(segmentId);
  }

  const nextStruggles = wasSuccess ? 0 : journey.consecutiveStruggles + 1;
  const nextSuccesses = wasSuccess ? journey.consecutiveSuccesses + 1 : 0;

  let nextLevel = journey.currentLevel;
  if (nextSuccesses >= 6 && nextLevel < 6) {
    nextLevel = (nextLevel + 1) as 1 | 2 | 3 | 4 | 5 | 6;
  } else if (nextStruggles >= 4 && nextLevel > 1) {
    nextLevel = (nextLevel - 1) as 1 | 2 | 3 | 4 | 5 | 6;
  }

  const shouldAdvanceDay =
    completedToday.length >= totalSegmentsRequired &&
    (journey.lastSegmentDate !== todayKey || journey.completedSegmentsToday.length < totalSegmentsRequired);

  return {
    currentDay: shouldAdvanceDay ? Math.min(90, journey.currentDay + 1) : journey.currentDay,
    currentLevel: nextLevel,
    completedSegmentsToday: completedToday,
    lastSegmentDate: todayKey,
    consecutiveStruggles: nextStruggles >= 4 ? 0 : nextStruggles,
    consecutiveSuccesses: nextSuccesses >= 6 ? 0 : nextSuccesses,
  };
}
