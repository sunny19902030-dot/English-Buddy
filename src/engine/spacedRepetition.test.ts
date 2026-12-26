import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMasteryStats,
  getWordsDueForRevision,
  scheduleNextReview,
} from './spacedRepetition';
import {
  advanceJourneyByMastery,
  buildDailySessionPlan,
  get90DayRoadmap,
} from './curriculumPlanner';
import {VOCAB_ITEMS} from '../data/curriculum';

test('spaced repetition increases interval on good answers and marks mastered', () => {
  const t0 = 1_700_000_000_000;
  const p1 = scheduleNextReview(undefined, 'apple', 'good', t0);
  assert.equal(p1.intervalDays, 1);
  assert.equal(p1.streak, 1);
  assert.equal(p1.needsRevision, false);

  const p2 = scheduleNextReview(p1, 'apple', 'good', t0 + 1000);
  assert.equal(p2.intervalDays, 3);
  assert.equal(p2.mastered, true);
});

test('retry marks word as needing revision and schedules quick follow-up', () => {
  const t0 = 1_700_000_000_000;
  const p1 = scheduleNextReview(undefined, 'mango', 'good', t0);
  const p2 = scheduleNextReview(p1, 'mango', 'retry', t0 + 5000);
  assert.equal(p2.needsRevision, true);
  assert.equal(p2.mastered, false);
  assert.equal(p2.streak, 0);

  const due = getWordsDueForRevision(VOCAB_ITEMS, {mango: p2}, t0 + 6000);
  assert.equal(due[0]?.id, 'mango');
});

test('computeMasteryStats reports accurate learned and revision counts', () => {
  const t0 = 1_700_000_000_000;
  let apple = scheduleNextReview(undefined, 'apple', 'good', t0);
  apple = scheduleNextReview(apple, 'apple', 'good', t0 + 1000);
  const banana = scheduleNextReview(undefined, 'banana', 'retry', t0);

  const stats = computeMasteryStats(VOCAB_ITEMS, {apple, banana});
  assert.equal(stats.totalPractised, 2);
  assert.equal(stats.totalLearned, 1);
  assert.equal(stats.needsRevisionCount, 1);
  assert.equal(stats.accuracyPercent, 67);
});

test('daily session planner scales accurately to 5, 10, and 15 minutes', () => {
  const sum = (mins: Array<{minutes: number}>) => mins.reduce((a, b) => a + b.minutes, 0);
  assert.equal(sum(buildDailySessionPlan(5)), 5);
  assert.equal(sum(buildDailySessionPlan(10)), 10);
  assert.equal(sum(buildDailySessionPlan(15)), 15);
  assert.equal(get90DayRoadmap().length, 90);
});

test('journey advances level by mastery rather than calendar only', () => {
  let state = {
    currentDay: 1,
    currentLevel: 1 as 1 | 2 | 3 | 4 | 5 | 6,
    completedSegmentsToday: [] as string[],
    lastSegmentDate: null as string | null,
    consecutiveStruggles: 0,
    consecutiveSuccesses: 5,
  };
  state = advanceJourneyByMastery(state, true, 6, '2026-12-26', 'greetings');
  assert.equal(state.currentLevel, 2);
});
