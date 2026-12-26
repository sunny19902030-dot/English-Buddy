export type ModuleId =
  | 'home'
  | 'talk'
  | 'words'
  | 'listen-repeat'
  | 'quiz'
  | 'sentences'
  | 'story'
  | 'roleplay'
  | 'revision'
  | 'rewards'
  | 'journey'
  | 'free-chat'
  | 'parent';

export type VocabCategoryId =
  | 'fruits'
  | 'vegetables'
  | 'animals'
  | 'colours'
  | 'numbers'
  | 'toys'
  | 'body'
  | 'family'
  | 'household';

export type HindiAssistLevel = 'full' | 'reduced' | 'off';
export type DifficultyMode = 'auto' | 1 | 2 | 3 | 4 | 5 | 6;
export type DailyDuration = 5 | 10 | 15;
export type BuddyVoiceOption = 'Puck' | 'Kore' | 'Zephyr' | 'Aoede';

export type BuddyExpression =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'thinking'
  | 'happy'
  | 'encouraging'
  | 'muted'
  | 'offline';

export type VoiceState =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'thinking'
  | 'mic-disabled'
  | 'interrupted';

export interface VocabItem {
  id: string;
  category: VocabCategoryId;
  word: string;
  article: string;
  expansionSentence: string;
  simpleQuestion: string;
  hindiWord: string;
  hindiDevanagari: string;
  hindiAliases: string[];
  phoneticVariants: string[];
  emoji: string;
  colorHex: string;
  accentBg: string;
  level: 1 | 2;
}

export interface VocabCategory {
  id: VocabCategoryId;
  label: string;
  hindiLabel: string;
  emoji: string;
  bgClass: string;
  textClass: string;
}

export interface SentencePattern {
  id: string;
  pattern: string;
  displayTokens: Array<{
    text: string;
    emoji: string;
    hindi: string;
  }>;
  hindiMeaning: string;
  promptQuestion: string;
  category: string;
  level: 3;
}

export interface QaPrompt {
  id: string;
  question: string;
  hindiHint: string;
  expectedAnswers: string[];
  quickReplies: Array<{label: string; spoken: string; emoji: string}>;
  buddyPraise: string;
  followUp: string;
  emoji: string;
  level: 4;
}

export interface RolePlayStep {
  buddyLine: string;
  hindiHint: string;
  targetPhrase: string;
  emoji: string;
  quickReplies: Array<{label: string; spoken: string; emoji: string}>;
}

export interface RolePlayScenario {
  id: string;
  title: string;
  hindiTitle: string;
  emoji: string;
  bgClass: string;
  accentColor: string;
  summary: string;
  image?: string;
  steps: RolePlayStep[];
}

export interface StoryPage {
  text: string;
  hindiHint: string;
  promptQuestion: string;
  targetWord: string;
  choices: Array<{label: string; emoji: string; isTarget: boolean}>;
  highlightEmoji: string;
}

export interface StoryItem {
  id: string;
  title: string;
  hindiTitle: string;
  durationLabel: string;
  coverImage: string;
  summary: string;
  pages: StoryPage[];
}

export interface FreeChatTopic {
  id: string;
  title: string;
  hindiTitle: string;
  emoji: string;
  bgClass: string;
  starter: string;
  hindiHint: string;
  followUps: string[];
  sampleReplies: string[];
}

export interface StickerReward {
  id: string;
  label: string;
  emoji: string;
  requiredStars: number;
  bgClass: string;
}

export interface BadgeReward {
  id: string;
  title: string;
  description: string;
  emoji: string;
  conditionType: 'words' | 'sentences' | 'streak' | 'stars' | 'stories' | 'roleplay';
  targetValue: number;
}

export interface WordProgress {
  wordId: string;
  attempts: number;
  correctCount: number;
  streak: number;
  easeFactor: number;
  intervalDays: number;
  nextReviewAt: number;
  needsRevision: boolean;
  lastPracticedAt: number;
  mastered: boolean;
}

export interface LearningSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  durationSeconds: number;
  module: ModuleId;
  itemsCompleted: number;
  sentencesSpoken: number;
  listeningCorrect: number;
  listeningTotal: number;
  conversationTurns: number;
  starsEarned: number;
}

export interface ParentSettings {
  childName: string;
  childAge: 3 | 4 | 5 | 6;
  primaryLanguage: 'Hindi' | 'Hinglish' | 'Other';
  speakingSpeed: number; // 0.65 (slow) to 1.0 (normal)
  hindiAssist: HindiAssistLevel;
  dailyDuration: DailyDuration;
  difficultyMode: DifficultyMode;
  voiceName: BuddyVoiceOption;
  liveAiEnabled: boolean;
  parentalConsentAccepted: boolean;
  parentalConsentDate: string | null;
  soundEffects: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  onboardingDone: boolean;
}

export interface RewardsState {
  totalStars: number;
  streakDays: number;
  lastActiveDate: string | null;
  unlockedBadges: string[];
  unlockedStickers: string[];
  storiesCompleted: number;
  rolePlaysCompleted: number;
}

export interface JourneyState {
  currentDay: number; // 1..90
  currentLevel: 1 | 2 | 3 | 4 | 5 | 6;
  completedSegmentsToday: string[];
  lastSegmentDate: string | null;
  consecutiveStruggles: number;
  consecutiveSuccesses: number;
}

export interface ResumeState {
  module: ModuleId;
  category?: VocabCategoryId;
  index: number;
  label: string;
  updatedAt: number;
}

export interface PersistedAppData {
  settings: ParentSettings;
  wordProgress: Record<string, WordProgress>;
  sessions: LearningSessionLog[];
  rewards: RewardsState;
  journey: JourneyState;
  resume: ResumeState | null;
}

export type TeachingOutcome =
  | 'CORRECT'
  | 'ONE_WORD_EXPANSION'
  | 'HINDI_BRIDGE'
  | 'UNCERTAIN_RETRY'
  | 'SILENT_HINT'
  | 'STRUGGLE_EASIER';

export interface TeachingDecision {
  outcome: TeachingOutcome;
  buddyText: string;
  hindiHint: string;
  expression: BuddyExpression;
  praise: boolean;
  awardStar: boolean;
  shouldExpand: boolean;
  expandedSentence?: string;
  suggestLowerLevel: boolean;
  suggestHigherLevel: boolean;
  stage: 'Listen' | 'Understand' | 'Repeat' | 'Respond' | 'Converse';
}

export interface DailySegmentPlan {
  id: string;
  title: string;
  minutes: number;
  module: ModuleId;
  description: string;
  emoji: string;
}
