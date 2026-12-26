import type {
  LearningSessionLog,
  ParentSettings,
  PersistedAppData,
  ResumeState,
  RewardsState,
  WordProgress,
} from '../types/buddy';
import {BADGE_REWARDS, STICKER_REWARDS} from '../data/curriculum';

const DB_NAME = 'my-english-buddy-db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary_profile';
const LOCAL_FALLBACK_KEY = 'my_english_buddy_fallback_v1';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_SETTINGS: ParentSettings = {
  childName: 'Little Star',
  childAge: 4,
  primaryLanguage: 'Hindi',
  speakingSpeed: 0.82,
  hindiAssist: 'full',
  dailyDuration: 10,
  difficultyMode: 'auto',
  voiceName: 'Puck',
  liveAiEnabled: false,
  parentalConsentAccepted: false,
  parentalConsentDate: null,
  soundEffects: true,
  reminderEnabled: false,
  reminderTime: '17:30',
  onboardingDone: true,
};

export function createDefaultAppData(): PersistedAppData {
  return {
    settings: {...DEFAULT_SETTINGS},
    wordProgress: {},
    sessions: [],
    rewards: {
      totalStars: 0,
      streakDays: 0,
      lastActiveDate: null,
      unlockedBadges: [],
      unlockedStickers: [],
      storiesCompleted: 0,
      rolePlaysCompleted: 0,
    },
    journey: {
      currentDay: 1,
      currentLevel: 1,
      completedSegmentsToday: [],
      lastSegmentDate: null,
      consecutiveStruggles: 0,
      consecutiveSuccesses: 0,
    },
    resume: null,
  };
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalFallback(): PersistedAppData | null {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedAppData;
  } catch {
    return null;
  }
}

function writeLocalFallback(data: PersistedAppData): void {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // Storage quota full or unavailable
  }
}

export async function loadAppData(): Promise<PersistedAppData> {
  const defaults = createDefaultAppData();
  const db = await openDB();

  let loaded: Partial<PersistedAppData> | null = null;
  if (db) {
    loaded = await new Promise<Partial<PersistedAppData> | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as Partial<PersistedAppData>) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
  }

  if (!loaded) {
    loaded = readLocalFallback();
  }
  if (!loaded) {
    return defaults;
  }

  return {
    settings: {...defaults.settings, ...(loaded.settings ?? {})},
    wordProgress: loaded.wordProgress ?? {},
    sessions: Array.isArray(loaded.sessions) ? loaded.sessions : [],
    rewards: {...defaults.rewards, ...(loaded.rewards ?? {})},
    journey: {...defaults.journey, ...(loaded.journey ?? {})},
    resume: loaded.resume ?? null,
  };
}

export async function saveAppData(data: PersistedAppData): Promise<void> {
  writeLocalFallback(data);
  const db = await openDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

export async function clearAllAppData(): Promise<PersistedAppData> {
  try {
    localStorage.removeItem(LOCAL_FALLBACK_KEY);
  } catch {
    // ignore
  }
  const db = await openDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  }
  return createDefaultAppData();
}

export function evaluateUnlockedRewards(
  rewards: RewardsState,
  wordProgress: Record<string, WordProgress>,
  sessions: LearningSessionLog[]
): RewardsState {
  const wordsPractised = Object.values(wordProgress).filter((w) => w.attempts > 0).length;
  const sentencesSpoken = sessions.reduce((acc, s) => acc + s.sentencesSpoken, 0);

  const unlockedStickers = STICKER_REWARDS.filter((s) => rewards.totalStars >= s.requiredStars).map(
    (s) => s.id
  );

  const unlockedBadges = BADGE_REWARDS.filter((b) => {
    switch (b.conditionType) {
      case 'words':
        return wordsPractised >= b.targetValue;
      case 'sentences':
        return sentencesSpoken >= b.targetValue;
      case 'streak':
        return rewards.streakDays >= b.targetValue;
      case 'stars':
        return rewards.totalStars >= b.targetValue;
      case 'stories':
        return rewards.storiesCompleted >= b.targetValue;
      case 'roleplay':
        return rewards.rolePlaysCompleted >= b.targetValue;
      default:
        return false;
    }
  }).map((b) => b.id);

  return {
    ...rewards,
    unlockedStickers,
    unlockedBadges,
  };
}

export function updateStreak(rewards: RewardsState, todayKey = getTodayKey()): RewardsState {
  if (rewards.lastActiveDate === todayKey) {
    return rewards;
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getTodayKey(yesterday);

  const nextStreak = rewards.lastActiveDate === yesterdayKey ? rewards.streakDays + 1 : 1;
  return {
    ...rewards,
    streakDays: nextStreak,
    lastActiveDate: todayKey,
  };
}

export function formatResumeHint(resume: ResumeState | null): string | null {
  if (!resume) return null;
  return resume.label;
}
