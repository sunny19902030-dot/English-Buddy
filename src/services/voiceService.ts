import type {BuddyVoiceOption} from '../types/buddy';
import {
  INTERIM_FINALIZE_MS,
  resolveListenWindowMs,
  shouldRestartRecognition,
} from '../engine/listeningPolicy';

export interface SpeakOptions {
  rate?: number;
  voiceName?: BuddyVoiceOption;
  useOnlineTts?: boolean;
  parentalConsent?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface RecognitionHandle {
  stop: () => void;
}

export interface ListenOptions {
  lang?: string;
  silenceMs?: number;
  minListenMs?: number;
  onResult: (transcript: string, confidence: number) => void;
  onInterim?: (transcript: string) => void;
  onCountdown?: (secondsLeft: number) => void;
  onSilence: () => void;
  onError: (friendlyMessage: string, code: string) => void;
  onStart?: () => void;
}

let activeAudioEl: HTMLAudioElement | null = null;
let audioCtx: AudioContext | null = null;
let speakGeneration = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (Ctx) {
      try {
        audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playStarChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [523.25, 659.25, 783.99, 1046.5];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + idx * 0.08);
    gain.gain.setValueAtTime(0.001, now + idx * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.08);
    osc.stop(now + idx * 0.08 + 0.38);
  });
}

export function playTapPop(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function stopSpeaking(): void {
  speakGeneration += 1;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function pickFriendlyVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const preferred = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const friendlyNames = ['samantha', 'karen', 'google uk english female', 'google us english', 'india', 'neerja', 'heera', 'zira'];
  for (const needle of friendlyNames) {
    const match = preferred.find((v) => v.name.toLowerCase().includes(needle));
    if (match) return match;
  }
  return preferred[0] ?? voices[0] ?? null;
}

export function speakWithDevice(text: string, opts: SpeakOptions = {}, genId = speakGeneration): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = Math.max(0.6, Math.min(1.1, opts.rate ?? 0.82));
    utterance.pitch = 1.08;

    const voices = window.speechSynthesis.getVoices();
    const picked = pickFriendlyVoice(voices);
    if (picked) {
      utterance.voice = picked;
      utterance.lang = picked.lang;
    }

    let ended = false;
    const finish = () => {
      if (ended || genId !== speakGeneration) return;
      ended = true;
      opts.onEnd?.();
    };

    utterance.onstart = () => {
      if (genId === speakGeneration) opts.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);

    // Safety timer in case Android WebView / Chrome swallows onend
    const estimatedMs = Math.max(2000, text.length * 95 + 1500);
    window.setTimeout(finish, estimatedMs);
  } catch {
    opts.onEnd?.();
  }
}

export async function speakBuddy(text: string, opts: SpeakOptions = {}): Promise<void> {
  stopSpeaking();
  const genId = speakGeneration;
  const cleaned = text.trim();
  if (!cleaned) {
    opts.onEnd?.();
    return;
  }

  // Try natural Gemini TTS only when parent enabled Live AI & browser is online
  if (opts.useOnlineTts && opts.parentalConsent && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const resp = await fetch('/api/buddy/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: cleaned,
          voice: opts.voiceName ?? 'Puck',
          speakingSpeed: opts.rate ?? 0.82,
          parentalConsent: true,
        }),
      });
      if (resp.ok && genId === speakGeneration) {
        const data = (await resp.json()) as {audioBase64?: string; mimeType?: string};
        if (data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          activeAudioEl = audio;
          audio.onplay = () => {
            if (genId === speakGeneration) opts.onStart?.();
          };
          audio.onended = () => {
            if (genId === speakGeneration) {
              activeAudioEl = null;
              opts.onEnd?.();
            }
          };
          audio.onerror = () => {
            if (genId === speakGeneration) {
              activeAudioEl = null;
              speakWithDevice(cleaned, opts, genId);
            }
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // Seamless fallback to device voice
    }
  }

  if (genId === speakGeneration) {
    speakWithDevice(cleaned, opts, genId);
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal?: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export function startListening(opts: ListenOptions): RecognitionHandle | null {
  if (typeof window === 'undefined') {
    opts.onError('Voice listening is not available on this device. You can tap the pictures instead!', 'unsupported');
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };

  const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Rec) {
    opts.onError('Voice listening is not supported in this browser. Tap a big picture button to answer!', 'unsupported');
    return null;
  }

  // Stop Buddy speaking so Buddy never listens to its own voice
  stopSpeaking();

  const listenWindowMs = resolveListenWindowMs(opts.silenceMs ?? opts.minListenMs);
  let deadlineMs = Date.now() + listenWindowMs;
  let manuallyStopped = false;
  let resolved = false;
  let startedNotified = false;
  let restartCount = 0;

  let activeRec: SpeechRecognitionInstance | null = null;
  let restartTimer: number | null = null;
  let deadlineTimer: number | null = null;
  let interimFinalizeTimer: number | null = null;
  let finalGraceTimer: number | null = null;
  let countdownInterval: number | null = null;

  let finalTranscript = '';
  let finalConfidence = 0.85;
  let latestInterim = '';
  let latestInterimConfidence = 0.78;
  let lastCountdownSent = -1;

  const clearTimers = () => {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (deadlineTimer !== null) {
      window.clearTimeout(deadlineTimer);
      deadlineTimer = null;
    }
    if (interimFinalizeTimer !== null) {
      window.clearTimeout(interimFinalizeTimer);
      interimFinalizeTimer = null;
    }
    if (finalGraceTimer !== null) {
      window.clearTimeout(finalGraceTimer);
      finalGraceTimer = null;
    }
    if (countdownInterval !== null) {
      window.clearInterval(countdownInterval);
      countdownInterval = null;
    }
  };

  const stopActiveRec = (abort = false) => {
    if (!activeRec) return;
    const rec = activeRec;
    activeRec = null;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      if (abort && typeof rec.abort === 'function') {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // ignore
    }
  };

  const emitCountdown = () => {
    if (resolved || manuallyStopped) return;
    const secondsLeft = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
    if (secondsLeft !== lastCountdownSent) {
      lastCountdownSent = secondsLeft;
      opts.onCountdown?.(secondsLeft);
    }
  };

  const finalizeWithResult = (transcript: string, confidence: number) => {
    if (resolved || manuallyStopped) return;
    resolved = true;
    clearTimers();
    stopActiveRec(false);
    const cleaned = transcript.trim();
    if (cleaned) {
      opts.onResult(cleaned, confidence);
    } else {
      opts.onSilence();
    }
  };

  const finalizeWithSilence = () => {
    if (resolved || manuallyStopped) return;
    // If child gave partial speech before the window ended, honor it!
    const fallback = `${finalTranscript} ${latestInterim}`.trim();
    if (fallback) {
      finalizeWithResult(fallback, finalTranscript ? finalConfidence : latestInterimConfidence);
      return;
    }
    resolved = true;
    clearTimers();
    stopActiveRec(false);
    opts.onSilence();
  };

  const scheduleDeadlineTimer = () => {
    if (deadlineTimer !== null) window.clearTimeout(deadlineTimer);
    const remaining = Math.max(0, deadlineMs - Date.now());
    deadlineTimer = window.setTimeout(finalizeWithSilence, remaining);
  };

  const extendDeadlineForSpeech = () => {
    const minRemaining = 3500;
    const needed = Date.now() + minRemaining;
    if (needed > deadlineMs) {
      deadlineMs = needed;
      scheduleDeadlineTimer();
      emitCountdown();
    }
  };

  const scheduleRestart = (errorCode?: string) => {
    if (resolved || manuallyStopped) return;
    if (
      !shouldRestartRecognition({
        manuallyStopped,
        hasFinalResult: resolved,
        nowMs: Date.now(),
        deadlineMs,
        errorCode,
        restartCount,
      })
    ) {
      if (Date.now() >= deadlineMs) {
        finalizeWithSilence();
      }
      return;
    }
    restartCount += 1;
    if (restartTimer !== null) window.clearTimeout(restartTimer);
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      if (!resolved && !manuallyStopped) {
        launchInstance();
      }
    }, 220);
  };

  const launchInstance = () => {
    stopActiveRec(true);
    let recognition: SpeechRecognitionInstance;
    try {
      recognition = new Rec();
    } catch {
      resolved = true;
      clearTimers();
      opts.onError('Could not start the microphone right now. Please tap a button instead!', 'start-failed');
      return;
    }

    recognition.lang = opts.lang || 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 2;
    recognition.continuous = true;
    activeRec = recognition;

    recognition.onstart = () => {
      if (resolved || manuallyStopped) return;
      if (!startedNotified) {
        startedNotified = true;
        opts.onStart?.();
        emitCountdown();
      }
    };

    recognition.onresult = (event) => {
      if (resolved || manuallyStopped) return;
      const results = event.results;
      if (!results || results.length === 0) return;

      let combinedFinal = '';
      let combinedInterim = '';
      let bestFinalConf = finalConfidence;
      let bestInterimConf = latestInterimConfidence;

      for (let i = 0; i < results.length; i += 1) {
        const res = results[i];
        const alt = res?.[0];
        if (!alt?.transcript) continue;
        if (res.isFinal) {
          combinedFinal = `${combinedFinal} ${alt.transcript}`.trim();
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            bestFinalConf = alt.confidence;
          }
        } else {
          combinedInterim = `${combinedInterim} ${alt.transcript}`.trim();
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            bestInterimConf = alt.confidence;
          }
        }
      }

      if (combinedFinal) {
        finalTranscript = combinedFinal;
        finalConfidence = bestFinalConf;
        latestInterim = '';
        opts.onInterim?.(combinedFinal);
        if (interimFinalizeTimer !== null) {
          window.clearTimeout(interimFinalizeTimer);
          interimFinalizeTimer = null;
        }
        // Short breath window in case the child adds a second word ("red apple")
        extendDeadlineForSpeech();
        if (finalGraceTimer !== null) window.clearTimeout(finalGraceTimer);
        finalGraceTimer = window.setTimeout(() => {
          finalizeWithResult(`${finalTranscript} ${latestInterim}`.trim(), finalConfidence);
        }, 700);
        return;
      }

      if (combinedInterim) {
        latestInterim = combinedInterim;
        latestInterimConfidence = bestInterimConf;
        opts.onInterim?.(combinedInterim);
        extendDeadlineForSpeech();
        if (interimFinalizeTimer !== null) window.clearTimeout(interimFinalizeTimer);
        interimFinalizeTimer = window.setTimeout(() => {
          const spoken = `${finalTranscript} ${latestInterim}`.trim();
          if (spoken) {
            finalizeWithResult(spoken, finalTranscript ? finalConfidence : latestInterimConfidence);
          }
        }, INTERIM_FINALIZE_MS);
      }
    };

    recognition.onerror = (event) => {
      if (resolved || manuallyStopped) return;
      const code = event.error || 'unknown';
      if (code === 'no-speech' || code === 'aborted') {
        // Android Chrome fires no-speech after ~3-5s; keep listening until deadline!
        if (Date.now() < deadlineMs) {
          stopActiveRec(false);
          scheduleRestart(code);
        } else {
          finalizeWithSilence();
        }
        return;
      }

      resolved = true;
      clearTimers();
      stopActiveRec(false);

      if (code === 'not-allowed' || code === 'service-not-allowed') {
        opts.onError(
          'Microphone is turned off. Please ask a grown-up to allow mic access, or tap a button to answer!',
          code
        );
        return;
      }
      if (code === 'audio-capture') {
        opts.onError('No microphone was found on this device. You can still tap and learn!', code);
        return;
      }
      if (code === 'network') {
        opts.onError('Internet hiccup! You can still tap the picture answers offline.', code);
        return;
      }
      opts.onError('I missed that sound. Try tapping the mic or a picture button!', code);
    };

    recognition.onend = () => {
      if (resolved || manuallyStopped) return;
      activeRec = null;
      // If we already captured a partial utterance and Chrome ended the session, submit it.
      const spoken = `${finalTranscript} ${latestInterim}`.trim();
      if (spoken) {
        finalizeWithResult(spoken, finalTranscript ? finalConfidence : latestInterimConfidence);
        return;
      }
      if (Date.now() < deadlineMs) {
        scheduleRestart();
      } else {
        finalizeWithSilence();
      }
    };

    try {
      recognition.start();
    } catch {
      if (Date.now() < deadlineMs && restartCount < 3) {
        scheduleRestart('start-retry');
      } else {
        resolved = true;
        clearTimers();
        opts.onError('Could not start the microphone right now. Please tap a button instead!', 'start-failed');
      }
    }
  };

  scheduleDeadlineTimer();
  countdownInterval = window.setInterval(emitCountdown, 500);
  launchInstance();

  return {
    stop: () => {
      manuallyStopped = true;
      resolved = true;
      clearTimers();
      stopActiveRec(true);
    },
  };
}
