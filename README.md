# My English Buddy

A playful, voice-first **Progressive Web App (PWA)** that helps children aged **3–6** learn conversational English from Hindi with **Buddy**, a patient, animated preschool teacher.

Built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite**, **Express**, and optional server-side **Gemini AI** integrations (kept strictly behind explicit parental consent).

---

## Key Features

- **Voice-First One-Tap Chat**: Tap the microphone once to start a natural back-and-forth conversation. Buddy listens for **at least 12 seconds** per turn, shows a live countdown and interim speech preview, automatically restarts recognition if mobile browsers (such as Android Chrome) stop early, replies slowly and clearly, and reopens the microphone for the next turn.
- **No Reading or Typing Required**: Every speaking activity also provides large, colourful tap-to-answer picture buttons so young children can use the app independently after parental setup.
- **Hindi-to-English Bridge**: Accepts Hindi words and short phrases (for example, *"Mujhe paani chahiye"*), gently models the English equivalent (*"I want water."*), and gradually reduces Hindi hints as confidence grows.
- **Child-Friendly Teaching Methodology**: Follows *Listen → Understand → Repeat → Respond → Converse* with encouragement, pronunciation variation tolerance, gentle silence nudges (stopping cleanly after two quiet cycles), and step-down hints when a child struggles.
- **6-Level Adaptive Curriculum & 90-Day Plan**:
  - **Level 1**: Vocabulary recognition (**9 categories / 54 words** — fruits, vegetables, animals, colours, numbers, toys, body parts, family, and household objects)
  - **Level 2**: Object identification & picture quizzes
  - **Level 3**: Sentence formation (**8 core patterns**)
  - **Level 4**: Everyday questions & answers (**6 Q&A prompts**)
  - **Level 5**: Real-life role play (**9 scenarios** including morning routine, brushing teeth, supermarket, school, and bedtime)
  - **Level 6**: Guided free conversation (**6 topics**)
  - Daily sessions scale to **5, 10, or 15 minutes**, powered by lightweight spaced repetition.
- **Storybook & Rewards**: Includes **3 illustrated stories**, daily revision, **9 collectible stickers**, **8 achievement badges**, star streaks, and a Learning Journey view.
- **Offline-Ready PWA**: Installable on Android, iOS/iPadOS, and desktop browsers with service worker caching (`vite-plugin-pwa`) and local persistence via **IndexedDB** (with `localStorage` fallback). Offline deterministic teaching and device speech synthesis work without an internet connection or API key.
- **Parent Dashboard Behind a Gate**: Protected by a simple math gate, allowing grown-ups to customize child profile, speaking speed, Hindi assistance level, daily duration, and explicit consent for online AI features, view progress stats, export data as JSON, or reset progress.

---

## Privacy & Safety Design

- **Local-First Progress**: Learning progress, streaks, stickers, and settings are stored locally on the device in IndexedDB (`my-english-buddy-db`). No raw voice recordings are stored.
- **Parental Consent Gate for Online AI**: Server-side Gemini AI features (conversational replies, natural TTS, and Live Voice WebSocket calls) are **disabled until a parent explicitly accepts consent and enables Live AI** inside the Parent Dashboard.
- **Server-Side API Key Handling**: `GEMINI_API_KEY` stays strictly on the Express backend (`server.ts`) and is never exposed to the browser. Without a key (or while offline), the app runs smoothly using the built-in offline teaching engine and browser speech APIs.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons, Vite 8
- **PWA**: `vite-plugin-pwa` (Workbox precaching, Web App Manifest, install prompt)
- **Backend**: Express 4, `ws` WebSocket bridge (`/ws/live`), `dotenv`, `tsx`
- **AI (Optional, Server-Side)**: `@google/genai` (conversational replies, TTS, and Live API)
- **Storage**: IndexedDB with `localStorage` fallback
- **Testing**: Built-in Node test runner (`node:test`) with `tsx`

---

## Getting Started

### Prerequisites

- **Node.js 20+** (tested with Node 22)
- **npm**

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd my-english-buddy
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Available variables:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables server-side Gemini conversational replies, TTS, and Live Voice API when parents turn them on in the Parent Dashboard. If omitted, the app runs in full offline mode. |
| `APP_URL` | Optional | Hosted public URL for the app. |
| `PORT` | Optional | Server port (defaults to `3000`). |

> Never commit your `.env` file or expose `GEMINI_API_KEY` in client-side code.

### 3. Run in Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The Express server mounts Vite middleware on port `3000` along with the `/api/*` and `/ws/live` routes.

### 4. Build & Run for Production

```bash
npm run build
npm start
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production frontend into `dist/` |
| `npm start` | Start production server (`node server.ts`) |
| `npm run lint` | Type-check the codebase (`tsc --noEmit`) |
| `npm run preview` | Preview the built frontend with Vite |
| `npm run clean` | Remove build artifacts |

### Run Unit Tests

```bash
npx tsx --test src/engine/teachingEngine.test.ts src/engine/spacedRepetition.test.ts src/engine/listeningPolicy.test.ts
```

Covers the teaching decision engine, Hindi-to-English bridging, spaced repetition scheduling, daily session planner, and the 10+ second listening/auto-restart policy.

---

## Server API Endpoints

| Route | Method / Protocol | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Reports server health and whether online AI / Live API are configured. |
| `/api/buddy/respond` | `POST` | Generates short, child-friendly structured responses (requires `parentalConsent: true`). |
| `/api/buddy/tts` | `POST` | Synthesizes calm, slow speech audio with graceful fallback to device TTS. |
| `/ws/live` | `WebSocket` | Real-time bidirectional voice bridge with consent checks, rate limiting, and session cap. |

---

## Project Structure

```text
├── public/                 # PWA icons, apple-touch-icon, favicon
├── server.ts               # Express server, Gemini API routes, /ws/live bridge
├── vite.config.ts          # Vite + vite-plugin-pwa configuration
├── .env.example            # Environment variable template
└── src/
    ├── App.tsx             # App shell & view routing
    ├── main.tsx            # Entry point & service worker registration
    ├── index.css           # Tailwind v4 theme & animations
    ├── components/         # BuddyAvatar, VoiceStateBar, CelebrationOverlay, PWAInstallButton
    ├── data/               # Curriculum, vocabulary, stories, role plays, rewards
    ├── engine/             # Pure logic: teachingEngine, spacedRepetition, curriculumPlanner, listeningPolicy + tests
    ├── hooks/              # usePWAInstall, useOnlineStatus
    ├── services/           # voiceService (TTS + 12s auto-restarting STT), liveBuddyClient
    ├── storage/            # IndexedDB + localStorage persistence
    ├── types/              # Shared TypeScript interfaces
    └── views/              # All 13 screens (Home, Talk to Buddy, Learn Words, Listen & Repeat,
                            # Picture Quiz, Sentence Builder, Story Time, Role Play,
                            # Daily Revision, Rewards, Learning Journey, Free Chat, Parent Dashboard)
```

---

## Browser & Device Compatibility

- **Android**: Google Chrome (mobile-first layout verified at `390×844`; built with mobile `SpeechRecognition` auto-restart handling for devices such as OPPO Reno7 5G on Android 13)
- **iPhone / iPad**: Safari (installable via *Share → Add to Home Screen*)
- **Desktop / Laptop**: Chrome and Edge (recommended for best Web Speech API support)

---

## License

This project is intended for educational and personal use. Add a `LICENSE` file if you plan to distribute it under a specific open-source license.
