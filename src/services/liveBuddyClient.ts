import type {ParentSettings} from '../types/buddy';

export interface LiveBuddyCallbacks {
  onStateChange: (state: 'connecting' | 'listening' | 'speaking' | 'interrupted' | 'closed') => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onError: (friendlyMessage: string) => void;
  onSessionEnded: (reason: string) => void;
}

function float32ToInt16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Int16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const count = Math.floor(bytes.byteLength / 2);
  const arrayBuffer = new ArrayBuffer(count * 4);
  const float32 = new Float32Array(arrayBuffer);
  for (let i = 0; i < count; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export class LiveBuddyClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextPlayTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private isBuddySpeaking = false;
  private closedManually = false;
  private reconnectAttempts = 0;
  private callbacks: LiveBuddyCallbacks;
  private settings: ParentSettings;
  private level: number;
  private topic: string;

  constructor(
    settings: ParentSettings,
    level: number,
    topic: string,
    callbacks: LiveBuddyCallbacks
  ) {
    this.settings = settings;
    this.level = level;
    this.topic = topic;
    this.callbacks = callbacks;
  }

  async start(): Promise<boolean> {
    this.closedManually = false;
    this.callbacks.onStateChange('connecting');

    if (!navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onError('This browser cannot access the microphone. Use tap mode instead!');
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      this.callbacks.onError(
        'Microphone permission is off. Ask a grown-up to allow the mic, or use tap buttons!'
      );
      return false;
    }

    return this.openSocket();
  }

  private openSocket(): boolean {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      consent: this.settings.parentalConsentAccepted ? 'true' : 'false',
      name: this.settings.childName || 'friend',
      age: String(this.settings.childAge),
      hindi: this.settings.hindiAssist,
      level: String(this.level),
      voice: this.settings.voiceName,
      topic: this.topic,
    });

    try {
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live?${params.toString()}`);
      this.ws = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string);
          if (msg.type === 'ready') {
            this.reconnectAttempts = 0;
            this.setupAudioPipelines();
            this.callbacks.onStateChange('listening');
          } else if (msg.type === 'audio' && msg.audio) {
            this.queuePlayback(msg.audio);
          } else if (msg.type === 'input-transcript' && msg.text) {
            this.callbacks.onInputTranscript(msg.text);
          } else if (msg.type === 'output-transcript' && msg.text) {
            this.callbacks.onOutputTranscript(msg.text);
          } else if (msg.type === 'interrupted') {
            this.clearPlayback();
            this.callbacks.onStateChange('listening');
          } else if (msg.type === 'turn-complete') {
            if (!this.activeSources.length) {
              this.isBuddySpeaking = false;
              this.callbacks.onStateChange('listening');
            }
          } else if (msg.type === 'session-ended') {
            this.callbacks.onSessionEnded(msg.reason || 'Great talking with you!');
            this.stop();
          } else if (msg.type === 'error') {
            this.callbacks.onError(msg.message || 'Live voice paused. Using offline tap mode.');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        if (!this.closedManually) {
          this.callbacks.onStateChange('interrupted');
        }
      };

      ws.onclose = () => {
        if (this.closedManually) return;
        if (this.reconnectAttempts < 2 && navigator.onLine) {
          this.reconnectAttempts += 1;
          this.callbacks.onStateChange('interrupted');
          window.setTimeout(() => {
            if (!this.closedManually) this.openSocket();
          }, 1500);
        } else {
          this.callbacks.onError('Connection interrupted. Switching to friendly tap & device voice!');
          this.stop();
        }
      };
      return true;
    } catch {
      this.callbacks.onError('Could not connect to Live Voice right now.');
      this.stop();
      return false;
    }
  }

  private setupAudioPipelines(): void {
    if (!this.stream) return;
    if (!this.inputCtx) {
      const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      this.inputCtx = new Ctx({sampleRate: 16000});
      this.outputCtx = new Ctx({sampleRate: 24000});

      const source = this.inputCtx.createMediaStreamSource(this.stream);
      const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
      this.processor = processor;

      processor.onaudioprocess = (e) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        // Gate mic briefly while Buddy speaks loudly to prevent echo feedback loop
        if (this.isBuddySpeaking) return;
        const data = e.inputBuffer.getChannelData(0);
        // Simple energy floor to suppress quiet room hiss
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length);
        if (rms < 0.008) return;
        this.ws.send(JSON.stringify({type: 'audio', audio: float32ToInt16Base64(data)}));
      };

      source.connect(processor);
      processor.connect(this.inputCtx.destination);
    }
  }

  private queuePlayback(base64: string): void {
    if (!this.outputCtx) return;
    if (this.outputCtx.state === 'suspended') {
      this.outputCtx.resume().catch(() => {});
    }
    const floats = base64Int16ToFloat32(base64);
    const audioBuffer = this.outputCtx.createBuffer(1, floats.length, 24000);
    audioBuffer.copyToChannel(floats, 0);

    const src = this.outputCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextPlayTime);
    this.nextPlayTime = startAt + audioBuffer.duration;
    this.isBuddySpeaking = true;
    this.activeSources.push(src);
    this.callbacks.onStateChange('speaking');

    src.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== src);
      if (this.activeSources.length === 0) {
        this.isBuddySpeaking = false;
        if (!this.closedManually) {
          this.callbacks.onStateChange('listening');
        }
      }
    };

    src.start(startAt);
  }

  private clearPlayback(): void {
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    this.isBuddySpeaking = false;
    this.nextPlayTime = 0;
  }

  sendText(text: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({type: 'text', text}));
    }
  }

  stop(): void {
    this.closedManually = true;
    this.clearPlayback();
    try {
      this.processor?.disconnect();
    } catch {
      // ignore
    }
    this.processor = null;
    try {
      this.stream?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    this.stream = null;
    try {
      this.inputCtx?.close();
      this.outputCtx?.close();
    } catch {
      // ignore
    }
    this.inputCtx = null;
    this.outputCtx = null;
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;
    this.callbacks.onStateChange('closed');
  }
}
