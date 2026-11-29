# REChat frontend

Responsive React + TypeScript frontend for the RE senior-services question-answering assistant. RELY green/lime branding, ReConnect accents, Thai/English UI, adjustable text size, approved bilingual answers with source links, and real browser microphone transcription.

## Run

Node.js 24+ for the full stack. Start the sibling backend first (see below).

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. `npm run build` creates `dist`; `npm run preview` serves that build; use Docker for the complete built app with API routing.

## Microphone

When the backend has `OPENAI_API_KEY` configured, the app uses MediaRecorder to record audio and uploads it after Stop. The OpenAI transcript is reviewed before insertion into the message field. Recordings are limited to 60 seconds and cancelled on close/tab hiding. Audio is sent to OpenAI through the backend without permanent application storage. See [backend transcription setup](https://github.com/knsxw/rechat-backend/blob/main/docs/TRANSCRIPTION.md). Without a key, the browser mode below remains available.

Click the microphone, select English or Thai, then Start microphone. Allow browser/OS microphone access. Stop recording, review/edit the transcript, and choose Use transcript. The text is inserted into the composer; sending is always a separate action. Cancellation discards the recording, and capture is aborted on modal close, tab hiding, or component unmount. Sessions stop at 60 seconds. Typed drafts are preserved.

Uses `SpeechRecognition` / `webkitSpeechRecognition`, not a mock transcription or an audio file upload. Support varies by browser, OS, language and browser service availability. Use Chrome/Edge on localhost or HTTPS. Some implementations transmit audio to their speech service and need an internet connection; this frontend does not store audio or call an AI API. No API keys are required. Unsupported browsers and denied permissions have explicit fallback messages. Mobile LAN testing needs HTTPS; a plain HTTP IP address does not provide a secure context.

Live audio must be manually checked on the target device: test English and Thai, deny permission, disconnect the microphone, stop/cancel, and confirm the transcript. Automated tests use a fake browser speech implementation to verify UI lifecycle and error handling, and cannot prove live recognition accuracy.

## Approved knowledge answers

`/api/answers` uses OpenAI to select relevant records from the eight approved knowledge entries. The backend returns their exact approved wording and canonical source links. Ten unapproved entries are excluded. Unknown, unrelated and action requests receive fixed safe responses. No booking or payment tools are connected. Browser tests mock model answers; backend tests cover selection validation. Signed-in snapshots include sources and feedback; guest conversations stay in memory.

An LLM/knowledge-base integration can replace the backend answer provider later; provider secrets must remain on the server.

## Design

Uses the supplied RELY logo, #173F35 / #13322B / #C0DF16, and sampled ReConnect accents. Montserrat is the temporary English substitute for unavailable Metropolis; Thai uses IBM Plex Sans Thai. Google Fonts require network access and fall back to system sans-serif.

## Checks

```sh
npm run build
npm test
```

Tests use the locally installed Google Chrome at the path in `playwright.config.ts`. On another machine remove `executablePath` and run `npx playwright install chromium`.

Speech API reference: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition

## Backend integration and accounts

Requires the sibling `../rechat-backend` project and Node.js 24+. Start the API with `npm start` in that folder, then run `npm run dev` here. The frontend calls same-origin `/api` routes; Vite proxies them to `http://127.0.0.1:3001`. Set `API_PROXY_TARGET` only when the backend runs elsewhere during development.

- Guest questions use the backend approved-knowledge provider but are not saved.
- Create an account with email and a 12–128 character password, or sign in to an existing account. The current conversation is saved after authentication.
- Chat history is stored in the backend database and can be opened on another device connected to the same server. Reopen or delete conversations from the sidebar (mobile: open the menu).
- Sessions use an HttpOnly cookie; account tokens/passwords are never stored in localStorage. Signing out clears the visible conversation and revokes the session.
- Saves are serialized and show Saving / saved / error status. Retry failed saves after connectivity returns. A revision conflict requires reopening the conversation to load the server version before editing; this avoids silently overwriting another device's changes.
- Old browser-only demo profiles/history are not imported or trusted as real accounts.
- Email verification and password reset are not yet available. Answers show approved source details when available; microphone transcription uses OpenAI when configured, otherwise the browser's speech service.

## Appearance

Use the sun/moon button for light/dark mode and **Aa** for reading sizes from 14–24 px. These preferences are stored on the device.

## Docker

The multi-stage Dockerfile builds the app and serves it with **Caddy**, which proxies `/api/*` to `backend:3001`. From `../rechat-backend`, run:

```sh
docker compose up --build -d
```

Open `http://localhost:8088`. Both repositories must remain siblings. The backend README documents persistent storage, configuration, HTTPS deployment, and API usage. The frontend Docker image expects a backend reachable as `backend` on its Docker network.

## Integrated tests

`npm test` starts separate Vite and backend servers on ports 5181/3002 with an in-memory database. It checks guest chat, actual account login/history across browser contexts, microphone states, appearance, fixed chat scrolling, and API failure recovery. Keep those test ports free; tests never use the development database.
