# JARVIS for Meta Ray-Ban Display

JARVIS is a Meta Wearables Web App built with Meta's official [Web Apps UI Toolkit](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web). The app uses toolkit directional focus and activation so Neural Band D-pad movement and pinch selection work through standard controls.

## Features

- Secure AI chat with locally stored conversation history and server-generated British-English speech.
- Explicit web research through OpenAI web search, with returned source links and a generated-audio playback check.
- Explicitly requested camera capture and still-image object recognition; frames are sent only after selecting **Recognize object**.
- Voice recording and transcription with explicit microphone permission.
- Live geolocation, compass, Open-Meteo current weather, Google Places search, and walking turn-by-turn directions.
- In-app reminders for 1 minute to 24 hours while JARVIS remains open; browser notifications are optional and device-dependent.
- WebMCP status and assistant tools when `document.modelContext.registerTool` is enabled on the device.
- Capability and backend diagnostics with explicit unsupported/permission/error states.

The original black/electric-blue JARVIS HUD, reactor rings, local clock/date, live status panels, and HOME/SCAN/NAV/INFO controls are retained. Mode controls use Meta's UI Toolkit focusable buttons and rails for standard wearable directional focus and selection. The browser never contains provider API keys. Weather uses Open-Meteo without an API key. Conversation history stays in the current browser's local storage; the Worker does not persist chat, recordings, or camera frames. OpenAI processes submitted prompts, speech text, audio, and requested still images under the configured API account's retention policy.

## Secure backend setup

The existing GitHub Pages site is static, so provider credentials belong in a Cloudflare Worker:

1. Create or sign in to a Cloudflare account, install Wrangler, and authenticate with `npx wrangler login`.
2. From the repository root, deploy with `npx wrangler deploy --config worker/wrangler.jsonc`.
3. Enable **Places API (New)** and **Routes API** in a Google Cloud project, enable billing, and set quotas/budget alerts. Create a key restricted to those APIs. Since calls originate from Cloudflare, restrict the key by API rather than browser referrer.
4. Add provider credentials directly to the Worker; never commit them:

   ```sh
   npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.jsonc
   npx wrangler secret put GOOGLE_MAPS_API_KEY --config worker/wrangler.jsonc
   ```

   The Worker uses OpenAI chat, vision, audio transcription (`whisper-1`), text-to-speech (`gpt-4o-mini-tts`), and Responses API web search, plus Google Places and Routes. The default chat/vision model is `gpt-4o-mini`; optionally set `OPENAI_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`, or `OPENAI_RESEARCH_MODEL` as Worker variables if you have access to alternate compatible models or voices. Chat and web search require an OpenAI key/model with the corresponding API access.

5. Set the Worker `ALLOWED_ORIGINS` variable to the exact website origins that should call it. Keep the existing Pages origin (`https://kamdenkash.github.io`) and add a custom domain only if the app is hosted there.
6. In **kamdenkash/JARVIS → Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. The existing branch-based Jekyll deployment cannot bundle this Vite app; the repository's Pages workflow builds the app and publishes `dist`.
7. In **kamdenkash/JARVIS → Settings → Secrets and variables → Actions → Variables**, create `VITE_API_BASE_URL` with the deployed Worker URL, for example `https://jarvis-backend.<account>.workers.dev`. This URL is public configuration, not a secret. The Pages workflow reads it at build time. Re-run the Pages workflow after setting it.
8. The public Worker accepts requests only from the configured browser origins and validates inputs, but CORS is not authentication. Configure Cloudflare rate limiting and provider quotas before sharing the app broadly.

Without those provider keys, the UI reports the unavailable backend explicitly; it does not show simulated AI or map results.

## Meta device permissions and testing

- In the Meta AI app, enable Developer Mode for the verified developer account. Camera/microphone capture requires compatible glasses software (v131 or later), a top-level HTTPS page, and device/project eligibility. Production capture requires Meta approval; a personal Developer Mode test does not grant production access.
- Camera, microphone, geolocation, and compass start only from their visible controls and are stopped when their screen is left or the app is hidden.
- Generated speech is returned by `/api/speech` and played as audio; **Test generated audio** verifies both the backend endpoint and browser/device playback. A denied or unavailable endpoint, model, permission, or speaker is reported in the UI. It is not silently replaced by browser speech synthesis.
- For Meta AI voice operation, enable WebMCP on the device and relaunch JARVIS. If WebMCP is not enabled or supported, the rest of the app remains available. JARVIS does not continuously listen for “Hey JARVIS”; no supported public wake-word API is assumed. Start microphone capture explicitly, or use Meta AI/WebMCP voice commands when enabled.
- Reminders are in-memory timers and only fire while the app remains open. This web app does not have a documented Meta wearable background-reminder or notification API; browser notifications may be unavailable on glasses.
- Install Meta's official **Meta Ray-Ban Display Simulator** Chrome extension from the Chrome Web Store, open the deployed HTTPS app, and use its 600×600 display, D-pad, and Select controls. Desktop browser checks alone cannot validate real glasses permissions, sensors, audio, or Neural Band behavior.

## Local development

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Vite serves the app at `/JARVIS/` to match the existing GitHub Pages deployment. Set `VITE_API_BASE_URL` in the local shell to the Worker URL when testing backend-backed features.
