import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateChildResponse,
  isChildPronunciationMatch,
} from './teachingEngine';
import {VOCAB_ITEMS} from '../data/curriculum';

const apple = VOCAB_ITEMS.find((v) => v.id === 'apple')!;
const water = VOCAB_ITEMS.find((v) => v.id === 'water')!;

test('accepts age-appropriate pronunciation variations', () => {
  assert.equal(isChildPronunciationMatch('aple', 'Apple', apple.phoneticVariants), true);
  assert.equal(isChildPronunciationMatch('appul', 'Apple', apple.phoneticVariants), true);
  assert.equal(isChildPronunciationMatch('doggy', 'Dog', ['doggy', 'doggie']), true);
  assert.equal(isChildPronunciationMatch('banana', 'Apple', apple.phoneticVariants), false);
});

test('expands one-word correct answer into a complete sentence', () => {
  const decision = evaluateChildResponse({
    childUtterance: 'Apple',
    targetWord: 'Apple',
    vocabMatch: apple,
    hindiAssist: 'full',
    consecutiveStruggles: 0,
    consecutiveSuccesses: 0,
  });
  assert.equal(decision.outcome, 'ONE_WORD_EXPANSION');
  assert.equal(decision.praise, true);
  assert.equal(decision.awardStar, true);
  assert.match(decision.buddyText, /This is a red apple/i);
});

test('bridges Hindi phrase into encouraging English modeling', () => {
  const decision = evaluateChildResponse({
    childUtterance: 'Mujhe paani chahiye',
    targetSentence: 'I want water.',
    vocabMatch: water,
    hindiAssist: 'full',
    consecutiveStruggles: 0,
    consecutiveSuccesses: 0,
  });
  assert.equal(decision.outcome, 'HINDI_BRIDGE');
  assert.equal(decision.awardStar, true);
  assert.match(decision.buddyText, /I want water/i);
  assert.match(decision.hindiHint, /I want water/i);
});

test('handles silence with gentle hint and no negative penalty', () => {
  const decision = evaluateChildResponse({
    childUtterance: '',
    targetWord: 'Apple',
    hindiAssist: 'full',
    consecutiveStruggles: 0,
    consecutiveSuccesses: 0,
    isSilent: true,
  });
  assert.equal(decision.outcome, 'SILENT_HINT');
  assert.equal(decision.awardStar, false);
  assert.match(decision.buddyText, /Take your time/i);
});

test('uncertain speech recognition never marks the answer incorrect', () => {
  const decision = evaluateChildResponse({
    childUtterance: 'umm',
    targetWord: 'Apple',
    hindiAssist: 'reduced',
    consecutiveStruggles: 0,
    consecutiveSuccesses: 0,
    confidence: 0.2,
  });
  assert.equal(decision.outcome, 'UNCERTAIN_RETRY');
  assert.match(decision.buddyText, /one more time/i);
});

test('repeated struggles suggest dropping to an easier activity', () => {
  const decision = evaluateChildResponse({
    childUtterance: 'wrongword',
    targetWord: 'Elephant',
    hindiAssist: 'full',
    consecutiveStruggles: 3,
    consecutiveSuccesses: 0,
  });
  assert.equal(decision.outcome, 'STRUGGLE_EASIER');
  assert.equal(decision.suggestLowerLevel, true);
});
