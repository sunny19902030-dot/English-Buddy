import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {WebSocketServer, WebSocket} from 'ws';
import {GoogleGenAI, Modality} from '@google/genai';
import type {LiveServerMessage} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini clients (module-scope, server-only)
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});
const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

// Simple sliding-window rate limiter per IP (protects quota and prevents abuse)
const rateBuckets = new Map<string, {count: number; resetAt: number}>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

const ALLOWED_VOICES = new Set(['Puck', 'Kore', 'Zephyr', 'Aoede']);
const BLOCKED_INPUT_PATTERN =
  /\b(kill|murder|blood|gun|weapon|sex|porn|nude|drug|alcohol|suicide|password|credit\s*card|bank\s*account|address|phone\s*number)\b/i;

function sanitizeShortText(raw: unknown, maxLen = 280): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function buildBuddySystemPrompt(opts: {
  childName: string;
  childAge: number;
  hindiAssist: string;
  level: number;
  topic?: string;
}): string {
  const hindiGuide =
    opts.hindiAssist === 'full'
      ? 'Always include a short warm Hindi helper hint (in simple Devanagari or Hinglish) so the child understands.'
      : opts.hindiAssist === 'reduced'
        ? 'Only give a tiny Hindi hint if the child seemed stuck or spoke Hindi.'
        : 'Respond only in very simple English without Hindi hints.';

  return [
    'You are Buddy, a warm, patient, cheerful preschool English teacher bear cub speaking to a child aged ' +
      `${opts.childAge} (name: ${opts.childName}) who primarily understands Hindi and is learning English Level ${opts.level} of 6.`,
    'Strict child-safety rules:',
    '- ONLY discuss safe, joyful preschool educational topics (fruits, veggies, animals, colours, numbers, toys, body parts, family, daily routines, polite words, weather).',
    '- NEVER ask for personal information (address, school name, phone number, last name, photos).',
    '- NEVER produce scary, violent, adult, or negative criticism.',
    '- NEVER mark uncertain speech as wrong; always encourage politely.',
    'Teaching methodology: Listen -> Understand -> Repeat -> Respond -> Converse.',
    '- Keep buddyText VERY short (1–2 simple sentences, max 24 words), slow and clear, ending with ONE simple question.',
    '- If the child gave one word, praise it and gently expand it into a short complete sentence.',
    '- If the child spoke Hindi, warmly acknowledge the meaning and model how to say it in simple English.',
    hindiGuide,
    opts.topic ? `Current topic: ${opts.topic}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '64kb'}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    liveApiAvailable: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/buddy/respond', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`respond:${clientIp}`, 30, 60_000)) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Live AI mode is not configured on this server yet.',
      });
      return;
    }

    const body = req.body ?? {};
    if (body.parentalConsent !== true) {
      res.status(403).json({
        error: 'Parent permission is required before sending speech to the online teacher.',
      });
      return;
    }

    const childUtterance = sanitizeShortText(body.childUtterance, 260);
    if (!childUtterance) {
      res.status(400).json({error: 'Please say or pick a word first.'});
      return;
    }

    if (BLOCKED_INPUT_PATTERN.test(childUtterance)) {
      res.json({
        buddyText: 'Let us talk about happy things like red apples, cute dogs, or your favourite toy!',
        hindiHint: 'आओ सेब, कुत्ते या खिलौनों के बारे में बात करें!',
        expression: 'encouraging',
        praise: false,
        awardStar: false,
        suggestedTarget: 'I like apples.',
      });
      return;
    }

    const childName = sanitizeShortText(body.childName, 30) || 'friend';
    const childAgeRaw = Number(body.childAge);
    const childAge = [3, 4, 5, 6].includes(childAgeRaw) ? childAgeRaw : 4;
    const hindiAssist = ['full', 'reduced', 'off'].includes(body.hindiAssist)
      ? body.hindiAssist
      : 'full';
    const levelRaw = Number(body.level);
    const level = levelRaw >= 1 && levelRaw <= 6 ? Math.round(levelRaw) : 1;
    const topic = sanitizeShortText(body.topic, 60);
    const targetPhrase = sanitizeShortText(body.targetPhrase, 80);

    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const historySummary = history
      .map((h: {role?: string; text?: string}) => {
        const r = h?.role === 'buddy' ? 'Buddy' : 'Child';
        return `${r}: ${sanitizeShortText(h?.text, 140)}`;
      })
      .join('\n');

    const prompt = [
      historySummary ? `Recent chat:\n${historySummary}` : '',
      targetPhrase ? `Practice target: ${targetPhrase}` : '',
      `Child just said: "${childUtterance}"`,
      'Reply warmly as Buddy following the schema.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: buildBuddySystemPrompt({
        childName,
        childAge,
        hindiAssist,
        level,
        topic,
      }),
      generation_config: {
        thinking_level: 'minimal',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            buddyText: {type: 'string'},
            hindiHint: {type: 'string'},
            expression: {
              type: 'string',
              enum: ['happy', 'encouraging', 'listening', 'speaking'],
            },
            praise: {type: 'boolean'},
            awardStar: {type: 'boolean'},
            suggestedTarget: {type: 'string'},
          },
          required: ['buddyText', 'hindiHint', 'expression', 'praise', 'awardStar', 'suggestedTarget'],
        },
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawText);
    res.json({
      buddyText: sanitizeShortText(parsed.buddyText, 240) || 'Wonderful try! Can you say, I am happy?',
      hindiHint: hindiAssist === 'off' ? '' : sanitizeShortText(parsed.hindiHint, 200),
      expression: ['happy', 'encouraging', 'listening', 'speaking'].includes(parsed.expression)
        ? parsed.expression
        : 'happy',
      praise: Boolean(parsed.praise),
      awardStar: Boolean(parsed.awardStar),
      suggestedTarget: sanitizeShortText(parsed.suggestedTarget, 80) || 'I am happy.',
    });
  } catch (err) {
    const status = (err as {status?: number})?.status;
    if (status === 429) {
      res.status(429).json({
        error: 'Buddy is taking a tiny rest right now (quota reached). Offline practice mode still works!',
      });
      return;
    }
    console.error('[Buddy API] respond error:', (err as Error)?.message || err);
    res.status(502).json({
      error: 'Could not reach the online teacher right now. Switching to friendly offline mode.',
    });
  }
});

app.post('/api/buddy/tts', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`tts:${clientIp}`, 30, 60_000)) {
      res.status(429).json({error: 'Too many voice requests. Please pause a second.'});
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({error: 'Online voice is not configured.'});
      return;
    }

    const body = req.body ?? {};
    if (body.parentalConsent !== true) {
      res.status(403).json({error: 'Parent permission is required for online voice.'});
      return;
    }

    const text = sanitizeShortText(body.text, 240);
    if (!text) {
      res.status(400).json({error: 'Text is required.'});
      return;
    }

    const voiceRaw = typeof body.voice === 'string' ? body.voice : 'Puck';
    const voice = ALLOWED_VOICES.has(voiceRaw) ? voiceRaw : 'Puck';
    const speedRaw = Number(body.speakingSpeed);
    const paceNote = speedRaw < 0.78 ? 'very slowly, gently, and clearly' : 'warmly, slowly, and clearly';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: `Warm friendly smiling preschool teacher speaking ${paceNote} to a young child`,
            },
          ],
        },
      ],
      response_format: {type: 'audio'},
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({error: 'Voice audio was empty.'});
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    console.error('[Buddy API] tts error:', (err as Error)?.message || err);
    res.status(502).json({error: 'Online voice unavailable; using device voice.'});
  }
});

const server = http.createServer(app);

// WebSocket bridge for Gemini Live API (/ws/live)
const wss = new WebSocketServer({noServer: true, maxPayload: 128 * 1024});

server.on('upgrade', (request, socket, head) => {
  try {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, reqUrl);
      });
    }
    // Leave all other upgrade requests untouched so Vite or proxy handlers can manage them.
  } catch {
    // Ignore malformed upgrade URLs without tearing down unrelated connections.
  }
});

wss.on('connection', async (clientWs: WebSocket, req: http.IncomingMessage, reqUrl: URL) => {
  const clientIp = req.socket.remoteAddress || 'unknown';
  const consent = reqUrl.searchParams.get('consent') === 'true';

  const safeSend = (payload: Record<string, unknown>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  if (!consent) {
    safeSend({type: 'error', message: 'Parent permission is required for Live Voice mode.'});
    clientWs.close(1008, 'Parental consent required');
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    safeSend({type: 'error', message: 'Live Voice is not configured on this server.'});
    clientWs.close(1011, 'Not configured');
    return;
  }

  if (!checkRateLimit(`live:${clientIp}`, 10, 60_000)) {
    safeSend({type: 'error', message: 'Too many voice sessions. Please try again in a minute.'});
    clientWs.close(1013, 'Rate limited');
    return;
  }

  const childName = sanitizeShortText(reqUrl.searchParams.get('name'), 30) || 'friend';
  const childAgeRaw = Number(reqUrl.searchParams.get('age'));
  const childAge = [3, 4, 5, 6].includes(childAgeRaw) ? childAgeRaw : 4;
  const hindiAssist = ['full', 'reduced', 'off'].includes(reqUrl.searchParams.get('hindi') || '')
    ? (reqUrl.searchParams.get('hindi') as string)
    : 'full';
  const levelRaw = Number(reqUrl.searchParams.get('level'));
  const level = levelRaw >= 1 && levelRaw <= 6 ? Math.round(levelRaw) : 1;
  const voiceRaw = reqUrl.searchParams.get('voice') || 'Puck';
  const voiceName = ALLOWED_VOICES.has(voiceRaw) ? voiceRaw : 'Puck';
  const topic = sanitizeShortText(reqUrl.searchParams.get('topic'), 60);

  let sessionClosed = false;
  let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

  // Hard 5-minute session cap to protect token usage & encourage short screen time
  const maxSessionTimer = setTimeout(() => {
    safeSend({type: 'session-ended', reason: 'Great 5-minute chat! Time for a happy break.'});
    clientWs.close(1000, 'Session limit reached');
  }, 5 * 60 * 1000);

  const cleanup = () => {
    clearTimeout(maxSessionTimer);
    if (!sessionClosed) {
      sessionClosed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore
      }
      liveSession = null;
    }
  };

  try {
    liveSession = await liveAi.live.connect({
      model: 'gemini-4-live',
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {voiceName},
          },
        },
        systemInstruction: buildBuddySystemPrompt({
          childName,
          childAge,
          hindiAssist,
          level,
          topic,
        }),
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            safeSend({type: 'input-transcript', text: content.inputTranscription.text});
          }
          if (content?.outputTranscription?.text) {
            safeSend({type: 'output-transcript', text: content.outputTranscription.text});
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              safeSend({type: 'audio', audio: part.inlineData.data});
            }
          }
          if (content?.interrupted) {
            safeSend({type: 'interrupted'});
          }
          if (content?.turnComplete) {
            safeSend({type: 'turn-complete'});
          }
        },
        onerror: (err) => {
          console.error('[Buddy Live] session error:', err);
          safeSend({type: 'error', message: 'Live voice connection interrupted.'});
        },
        onclose: () => {
          safeSend({type: 'closed'});
          cleanup();
        },
      },
    });

    safeSend({type: 'ready', voiceName});

    // Greet the child warmly right when Live session connects
    liveSession.sendRealtimeInput({
      text: `Greet ${childName} warmly in one very short sentence and ask one easy question like "How are you?"`,
    });
  } catch (err) {
    console.error('[Buddy Live] connect failed:', (err as Error)?.message || err);
    safeSend({
      type: 'error',
      message: 'Live Voice could not start right now. Using friendly tap & device voice mode.',
    });
    cleanup();
    clientWs.close(1011, 'Connect failed');
    return;
  }

  clientWs.on('message', (raw) => {
    if (!liveSession || sessionClosed) return;
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'audio' && typeof msg.audio === 'string' && msg.audio.length < 96_000) {
        liveSession.sendRealtimeInput({
          audio: {
            data: msg.audio,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } else if (msg.type === 'text' && typeof msg.text === 'string') {
        const clean = sanitizeShortText(msg.text, 220);
        if (clean && !BLOCKED_INPUT_PATTERN.test(clean)) {
          liveSession.sendRealtimeInput({text: clean});
        }
      }
    } catch {
      // ignore malformed frames
    }
  });

  clientWs.on('close', cleanup);
  clientWs.on('error', cleanup);
});

async function startServer() {
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`My English Buddy server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
