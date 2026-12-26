import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LISTEN_WINDOW_MS,
  MIN_LISTEN_WINDOW_MS,
  resolveListenWindowMs,
  shouldAutoContinueAfterTurn,
  shouldRestartRecognition,
} from './listeningPolicy.ts';

describe('listeningPolicy', () => {
  it('enforces a minimum 10 second listening window', () => {
    assert.equal(resolveListenWindowMs(undefined), DEFAULT_LISTEN_WINDOW_MS);
    assert.equal(resolveListenWindowMs(4000), MIN_LISTEN_WINDOW_MS);
    assert.equal(resolveListenWindowMs(6500), MIN_LISTEN_WINDOW_MS);
    assert.equal(resolveListenWindowMs(10000), 10000);
    assert.equal(resolveListenWindowMs(15000), 15000);
    assert.ok(DEFAULT_LISTEN_WINDOW_MS >= 10000);
  });

  it('restarts recognition on premature mobile onend or no-speech before deadline', () => {
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: false,
        hasFinalResult: false,
        nowMs: 3000,
        deadlineMs: 12000,
        restartCount: 0,
      }),
      true
    );
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: false,
        hasFinalResult: false,
        nowMs: 4500,
        deadlineMs: 12000,
        errorCode: 'no-speech',
        restartCount: 1,
      }),
      true
    );
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: false,
        hasFinalResult: false,
        nowMs: 12000,
        deadlineMs: 12000,
        errorCode: 'no-speech',
        restartCount: 1,
      }),
      false
    );
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: true,
        hasFinalResult: false,
        nowMs: 2000,
        deadlineMs: 12000,
        restartCount: 0,
      }),
      false
    );
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: false,
        hasFinalResult: false,
        nowMs: 2000,
        deadlineMs: 12000,
        errorCode: 'not-allowed',
        restartCount: 0,
      }),
      false
    );
    assert.equal(
      shouldRestartRecognition({
        manuallyStopped: false,
        hasFinalResult: true,
        nowMs: 2000,
        deadlineMs: 12000,
        restartCount: 0,
      }),
      false
    );
  });

  it('keeps one-tap conversation going and stops cleanly after max consecutive silences', () => {
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: true,
        oneTapEnabled: true,
        liveModeActive: false,
        isSilent: false,
        consecutiveSilences: 0,
      }),
      true
    );
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: true,
        oneTapEnabled: true,
        liveModeActive: false,
        isSilent: true,
        consecutiveSilences: 1,
      }),
      true
    );
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: true,
        oneTapEnabled: true,
        liveModeActive: false,
        isSilent: true,
        consecutiveSilences: 2,
      }),
      false
    );
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: false,
        oneTapEnabled: true,
        liveModeActive: false,
        isSilent: false,
        consecutiveSilences: 0,
      }),
      false
    );
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: true,
        oneTapEnabled: false,
        liveModeActive: false,
        isSilent: false,
        consecutiveSilences: 0,
      }),
      false
    );
    assert.equal(
      shouldAutoContinueAfterTurn({
        conversationActive: true,
        oneTapEnabled: true,
        liveModeActive: true,
        isSilent: false,
        consecutiveSilences: 0,
      }),
      false
    );
  });
});
