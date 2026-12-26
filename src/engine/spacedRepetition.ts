import type {VocabItem, WordProgress} from '../types/buddy';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialWordProgress(wordId: string, now = Date.now()): WordProgress {
  return {
    wordId,
    attempts: 0,
    correctCount: 0,
    streak: 0,
    easeFactor: 2.5,
    intervalDays: 0,
    nextReviewAt: now,
    needsRevision: false,
    lastPracticedAt: now,
    mastered: false,
  };
}

/**
 * SM-2-lite scheduler tailored for ages 3–6:
 * - gentle intervals (1 day -> 3 days -> 7 days -> 14 days)
 * - uncertain/struggle marks needsRevision without harsh penalties
 */
export function scheduleNextReview(
  existing: WordProgress | undefined,
  wordId: string,
  quality: 'good' | 'hard' | 'retry',
  now = Date.now()
): WordProgress {
  const prev = existing ?? createInitialWordProgress(wordId, now);

  if (quality === 'retry') {
    return {
      ...prev,
      attempts: prev.attempts + 1,
      streak: 0,
      easeFactor: Math.max(1.6, Number((prev.easeFactor - 0.15).toFixed(2))),
      intervalDays: 0,
      nextReviewAt: now + 10 * 60 * 1000, // revisit in 10 minutes
      needsRevision: true,
      lastPracticedAt: now,
      mastered: false,
    };
  }

  if (quality === 'hard') {
    const nextInterval = prev.intervalDays < 1 ? 1 : Math.max(1, Math.round(prev.intervalDays * 1.1));
    return {
      ...prev,
      attempts: prev.attempts + 1,
      correctCount: prev.correctCount + 1,
      streak: prev.streak + 1,
      easeFactor: Math.max(1.7, Number((prev.easeFactor - 0.05).toFixed(2))),
      intervalDays: nextInterval,
      nextReviewAt: now + nextInterval * DAY_MS,
      needsRevision: true,
      lastPracticedAt: now,
      mastered: prev.correctCount + 1 >= 4,
    };
  }

  // quality === 'good'
  let nextInterval = 1;
  if (prev.streak === 0) nextInterval = 1;
  else if (prev.streak === 1) nextInterval = 3;
  else if (prev.streak === 2) nextInterval = 7;
  else nextInterval = Math.min(30, Math.round(prev.intervalDays * prev.easeFactor));

  const nextCorrect = prev.correctCount + 1;
  const nextStreak = prev.streak + 1;
  return {
    ...prev,
    attempts: prev.attempts + 1,
    correctCount: nextCorrect,
    streak: nextStreak,
    easeFactor: Math.min(3.0, Number((prev.easeFactor + 0.08).toFixed(2))),
    intervalDays: nextInterval,
    nextReviewAt: now + nextInterval * DAY_MS,
    needsRevision: false,
    lastPracticedAt: now,
    mastered: nextCorrect >= 2 && nextStreak >= 2,
  };
}

export function getWordsDueForRevision(
  vocab: VocabItem[],
  progressMap: Record<string, WordProgress>,
  now = Date.now(),
  limit = 8
): VocabItem[] {
  const scored: Array<{item: VocabItem; priority: number}> = [];

  for (const item of vocab) {
    const prog = progressMap[item.id];
    if (!prog || prog.attempts === 0) continue;

    if (prog.needsRevision) {
      scored.push({item, priority: 1000 + (now - prog.lastPracticedAt) / 1000});
    } else if (prog.nextReviewAt <= now) {
      scored.push({item, priority: 500 + (now - prog.nextReviewAt) / 1000});
    }
  }

  scored.sort((a, b) => b.priority - a.priority);
  if (scored.length > 0) {
    return scored.slice(0, limit).map((s) => s.item);
  }

  // If no overdue items yet, gently surface the earliest-unpractised items
  return vocab.filter((v) => !progressMap[v.id]?.mastered).slice(0, Math.min(limit, 5));
}

export function computeMasteryStats(
  vocab: VocabItem[],
  progressMap: Record<string, WordProgress>
): {
  totalLearned: number;
  totalPractised: number;
  needsRevisionCount: number;
  accuracyPercent: number;
} {
  let totalLearned = 0;
  let totalPractised = 0;
  let needsRevisionCount = 0;
  let attempts = 0;
  let correct = 0;

  for (const item of vocab) {
    const p = progressMap[item.id];
    if (!p || p.attempts === 0) continue;
    totalPractised += 1;
    attempts += p.attempts;
    correct += p.correctCount;
    if (p.mastered) totalLearned += 1;
    if (p.needsRevision) needsRevisionCount += 1;
  }

  return {
    totalLearned,
    totalPractised,
    needsRevisionCount,
    accuracyPercent: attempts > 0 ? Math.round((correct / attempts) * 100) : 0,
  };
}
