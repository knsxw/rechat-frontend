# REChat frontend

Responsive React + TypeScript frontend for the RE senior-services question-answering assistant. RELY green/lime branding, ReConnect accents, Thai/English UI, adjustable text size, sample answers with source previews, and real browser microphone transcription.

## Run

Node 18.17+ (Node 20/22 recommended).

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. `npm run build` creates `dist`; `npm run preview` serves that build.

## Microphone

Click the microphone, select English or Thai, then Start microphone. Allow browser/OS microphone access. Stop recording, review/edit the transcript, and choose Use transcript. The text is inserted into the composer; sending is always a separate action. Cancellation discards the recording, and capture is aborted on modal close, tab hiding, or component unmount. Sessions stop at 60 seconds. Typed drafts are preserved.

Uses `SpeechRecognition` / `webkitSpeechRecognition`, not a mock transcription or an audio file upload. Support varies by browser, OS, language and browser service availability. Use Chrome/Edge on localhost or HTTPS. Some implementations transmit audio to their speech service and need an internet connection; this frontend does not store audio or call an AI API. No API keys are required. Unsupported browsers and denied permissions have explicit fallback messages. Mobile LAN testing needs HTTPS; a plain HTTP IP address does not provide a secure context.

Live audio must be manually checked on the target device: test English and Thai, deny permission, disconnect the microphone, stop/cancel, and confirm the transcript. Automated tests use a fake browser speech implementation to verify UI lifecycle and error handling, and cannot prove live recognition accuracy.

## Mock data

`src/data.ts` contains illustrative RE service descriptions and deterministic topic matching. These are **mock answers**, not an AI model or verified current service information. Requests for prices, bookings, schedules, availability and service areas return a confirmation-needed fallback. No booking/payment actions exist. Feedback and conversation state live in memory and reset on refresh.

Replace `mockAnswer` with an authenticated backend API when ready; keep provider secrets on the server. A server transcription integration would be needed for consistent cross-browser speech support.

## Design

Uses the supplied RELY logo, #173F35 / #13322B / #C0DF16, and sampled ReConnect accents. Montserrat is the temporary English substitute for unavailable Metropolis; Thai uses IBM Plex Sans Thai. Google Fonts require network access and fall back to system sans-serif.

## Checks

```sh
npm run build
npm test
```

Tests use the locally installed Google Chrome at the path in `playwright.config.ts`. On another machine remove `executablePath` and run `npx playwright install chromium`.

Speech API reference: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition

## Appearance and demo accounts

- Use the sun/moon button for light or dark mode. The initial theme follows the device preference; your choice is stored locally.
- Use **Aa** to adjust reading text from 14–24 px in 1 px steps, or reset to 16 px.
- Guests can chat without signing in. Guest conversations are held in memory and disappear on refresh.
- **Sign in** uses an email label for a browser-only demo profile, without passwords or identity verification. Signing in saves the current conversation and subsequent messages automatically.
- Saved conversations can be reopened or deleted from the sidebar. On mobile, open the menu to access history. Signing out clears the visible conversation but keeps saved history.
- Profiles/history use localStorage; the active profile uses sessionStorage. This is not secure authentication: anyone using the browser can enter the same email to see that profile's history. No cross-device synchronization is provided; clearing browser storage removes saved chats. Use sample information for demonstrations. Production accounts require a backend, verified authentication, and server-side ownership checks.
- Chat answers remain mock data; browser speech recognition is unchanged.
