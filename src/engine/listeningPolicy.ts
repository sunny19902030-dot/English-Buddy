export const MIN_LISTEN_WINDOW_MS = 10000;
export const DEFAULT_LISTEN_WINDOW_MS = 12000;
export const MAX_SILENCE_RETRIES = 2;
export const POST_SPEECH_PAUSE_MS = 450;
export const INTERIM_FINALIZE_MS = 1800;
export const MAX_SPEECH_RESTARTS = 8;

const FATAL_MIC_ERRORS = new Set([
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'network',
  'unsupported',
  'language-not-supported',
]);

/**
 * Ensures any listening window is at least 10 seconds so young children have
 * patient breathing room to think, repeat, and finish short sentences.
 */
export function resolveListenWindowMs(requestedMs?: number): number {
  if (typeof requestedMs !== 'number' || !Number.isFinite(requestedMs)) {
    return DEFAULT_LISTEN_WINDOW_MS;
  }
  return Math.max(MIN_LISTEN_WINDOW_MS, Math.round(requestedMs));
}

export interface RestartCheckParams {
  manuallyStopped: boolean;
  hasFinalResult: boolean;
  nowMs: number;
  deadlineMs: number;
  errorCode?: string;
  restartCount: number;
  maxRestarts?: number;
}

/**
 * Android Chrome and mobile Safari often end SpeechRecognition early after 3-5s
 * with `no-speech` or a silent `onend`. Restart gently inside the active window.
 */
export function shouldRestartRecognition(params: RestartCheckParams): boolean {
  if (params.manuallyStopped || params.hasFinalResult) return false;
  if (params.nowMs >= params.deadlineMs) return false;
  if (params.restartCount >= (params.maxRestarts ?? MAX_SPEECH_RESTARTS)) return false;
  if (params.errorCode && FATAL_MIC_ERRORS.has(params.errorCode)) return false;
  return true;
}

export interface AutoContinueParams {
  conversationActive: boolean;
  oneTapEnabled: boolean;
  liveModeActive: boolean;
  isSilent: boolean;
  consecutiveSilences: number;
  maxSilenceRetries?: number;
}

/**
 * Decides whether Talk to Buddy should automatically reopen the mic after
 * Buddy finishes speaking a reply.
 */
export function shouldAutoContinueAfterTurn(params: AutoContinueParams): boolean {
  if (!params.conversationActive || !params.oneTapEnabled || params.liveModeActive) {
    return false;
  }
  if (!params.isSilent) return true;
  return params.consecutiveSilences < (params.maxSilenceRetries ?? MAX_SILENCE_RETRIES);
}
