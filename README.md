# Ruko (रुको)

A Hindi-first, voice-in/voice-out scam intervention and emergency action companion for older Indians and first-time smartphone users. Built for Scaler × Wispr Flow — India Runs on Voice, Round 2, as an extension of the original Ruko concept.

## Status

Phase 2 P2-03 redesigned candidate: Hindi typed descriptions, three labelled examples and browser speech recognition feed the same local deterministic analyzer. The speech path feature-detects standard/prefixed recognition, requires an explicitly ended suspicious call and HTTPS/localhost, masks interim/final transcripts, allows manual Stop/Continue (30 seconds cumulative) and has typed/scenario fallbacks. Automated voice tests use **mocked** browser events, not real Hindi recognition: physical Hindi/Hinglish recognition and safety checks passed by participant report on the P2-01 branch; see PR #6 and the ledger. The fixed audio controller is in progress; all 15 candidate audio files exist privately and passed participant listening review, but no MP3s are committed pending public redistribution clearance. P2-03 adds fixed official reporting destinations, optional Chakshu eligibility, placeholder report script, and generic voluntary family sharing; physical handoff review remains pending. Until all 15 real recordings are present, playback remains unavailable and text remains readable. This is cautious guidance, not a caller verification service.

## Evaluator startup

Requires Docker with Compose v2 and network access for initial package/image downloads. No credentials or .env are required. Start with:

```sh
docker compose up --build
```

Open http://localhost:3000/. Stop with Ctrl+C, then run `docker compose down --remove-orphans`. The app uses a fixed port mapping 3000:80.

## Development

Use Node 24.22.1 (Node 24 LTS) and npm.

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e # requires Chrome/Chromium and the running Compose app at localhost:3000
```

The production build uses Node 24.22.1 and nginx 1.30.8 Alpine. Docker and CI checks must pass before this increment merges; see the engineering ledger and PR evidence.

## Scope and privacy

Current build has no backend, account, database, analytics, runtime LLM, external fonts or scripts. The approved hybrid AI amendment is documented in [EDR-AI-01](docs/edr-ai-01.md); optional gateway implementation has not begun. Ruko will provide cautious guidance, not verify callers, stop transactions or guarantee recovery. Browser speech recognition may send audio to a browser-vendor service **before app-side transcript masking**; microphone support requires a secure origin (localhost or HTTPS). A non-localhost HTTP IP/LAN URL may block the microphone. No claim of offline voice, browser-vendor privacy or guaranteed masking. Always choose typing/scenarios if speech fails. The app does not make a separate recording or upload audio itself.

Do not enter actual banking secrets. For suspected financial fraud, contact 1930 and your bank through its official channel immediately.

Browser smoke uses a locally installed Chrome/Chromium, a fresh temporary profile, localhost only and a bounded DevTools connection. Set CHROME_BIN if the executable is installed elsewhere. The ephemeral GitHub-hosted test runner uses --no-sandbox solely for synthetic local browser tests; local executions retain the browser sandbox. This does not affect nginx or browser security settings in the deployed app.


## P2-01 physical microphone check (not completed by CI)

On the participant's computer with Chrome or another speech-capable browser, use `http://localhost:3000/` after starting Compose from the **P2-01 branch**. Select **नहीं / कॉल काट दी**, choose **बोलिए**, grant microphone permission, and speak a **fictional Hindi/Hinglish scenario without any actual OTP, PIN, account number or identifying information**. Observe the listening status and masked transcript, use **बात पूरी हुई**, review the displayed result, choose **और बोलिए** for a deliberate continuation, and verify typed/scenario fallback after a denied permission or unsupported browser. Change the call gate to active or choose emergency during an additional fictional attempt and verify recognition stops. Never capture someone else's call. Record only device/OS/browser/version, synthetic scenario, observed result and PASS/FAIL; do not save/share actual microphone audio or raw transcript. Speech recognition may require the browser vendor's network service. The final required real Hindi voice-to-spoken-guidance gate stays NOT RUN until P2-02 audio is integrated and tested.

## P2-02 audio recordings

See [the exact recording manifest and instructions](assets/audio/README.md). Use only fixed approved Hindi copy, not a user's description. Consented human recordings or licensed synthetic clips are permitted; no fake/placeholder/unverified voice asset. All 15 MP3s and redistribution/quality evidence are required before audio acceptance. The draft permits a no-assets build, with disabled playback and full text.

For the asset-bearing local check, after legally obtaining all 15 clips and rebuilding on the local port, run `RUKO_ORIGIN=http://localhost:3001 RUKO_REQUIRE_AUDIO=1 npm run test:e2e` with Node 24. Use only a localhost origin. Default CI without assets explicitly reports media acceptance NOT RUN. Never upload private candidates or API keys to CI.

## Official handoffs (P2-03)

Ruko offers fixed 1930 and NCRP links, bank contact guidance, optional explicit Chakshu eligibility with official homepage fallback, a placeholder report script and a generic WhatsApp/copy preview. No automatic call, report, recipient collection or message send. For a potentially compromised device use a trusted second phone. Do not test-call 1930, send family messages or submit fabricated reports. In a local fictional scenario inspect link targets/dialer preview then cancel; check the actual NCRP and Sanchar Saathi page on your device without filing; verify the optional 30-day/channel/sender controls and copy generic text only. Sanchar Saathi direct and homepage requests returned HTTP 403 to research on 28 Nov; actual form remains NOT RUN. The automated tests inspect fixed links and stub clipboard/recognition; no external requests or real communication.

## Interface

Voice-led Hindi UI, original local vector icons, high-contrast cream/forest palette, desktop split workspace and mobile-first stacking. Recording status and native remaining-time progress reflect the existing recognition lifecycle; waveform is decorative, not measured microphone amplitude. Animations are limited and respect reduced motion. The original safety, privacy, reporting, and no-key startup contract remains unchanged. Automated browser checks cover 1280/768/320 CSS pixels and 200% text enlargement; physical accessibility and visual acceptance still require device testing.

## Focused navigation

Ruko uses a memory-only, four-destination navigation model: जाँच (check), उदाहरण (fictional examples), रिपोर्ट (official reporting), परिवार (trusted-person sharing). The check journey separates initial safety guidance, capture/input, review/assessment and optional triage; reporting eligibility and family preview have dedicated views. Privacy and limits can be opened separately. In-app navigation preserves the current sanitized draft and answers, cancels media before transition and does not automatically resume it. Urgent actions stay visible whenever harm is indicated; the emergency shortcut and call-status control are accessible across views. No history of incidents is stored; browser URLs are unchanged and the in-app back control returns to the case. Physical visual and usability verification remains a participant task.

Assessment evidence and the priority clarification lead the review view; ordinary triage and reporting are separate. Reporting and family views show actual actions directly. The secondary call-status control follows the focused task and remains available; ordinary replay is on check/triage views, with urgent replay whenever harm is present. No case-specific reporting eligibility is shown while an edit is unsubmitted.

## Kokoro TTS preparation (P3-TTS-01, foundation only)

[EDR-TTS-01](docs/edr-tts-01.md) authorizes bounded local Kokoro-82M q8 speech synthesis in a later increment. Current app does not run Kokoro or fetch weights. To prepare the pinned model and two Hindi candidate voices explicitly in a connected Node 24 environment, run `node scripts/prepare-kokoro.mjs` (roughly 94 MB of artifact downloads; not required for normal startup), then `node scripts/prepare-kokoro.mjs --verify-only`. The script validates SHA-256 and bounded size, saves only ignored local assets, and never receives incident data. These assets are excluded from default Docker build context and are NOT ready for runtime or redistribution merely because hash checks pass. Actual Hindi G2P, voice review, model execution, runtime dependency and performance remain pending.

## Optional private AI gateway (synthetic evaluation only)

Default Compose is unchanged and performs no AI calls. The optional configuration uses a separate internal gateway, bound through Nginx to the host loopback at `http://localhost:3001`. Do not expose it publicly or to LAN. Provider keys remain runtime server environment only; never put them into Vite, browser code, screenshots or commits. Verify free quota before setting RUKO_AI_ENABLE=1. Groq (openai/gpt-oss-20b) and Gemini (gemini-3.5-flash-lite) are provisional fixed model IDs, not account-verified live choices. Copy .env.example to ignored .env, set only keys for selected providers, set RUKO_AI_ENABLE=1, then `docker compose -f compose.ai.yml up --build`. No keys/disabled flag => core works and capability disabled. Only exact canonical snapshots of frozen synthetic evaluation cases may leave the server; real narratives are rejected regardless of consent. Explicit ordered provider pair supports bounded availability fallback only; no silent provider switch. Current increment supplies transport/API only; user-facing consent and cancellation integration follows. Do not claim real inference, privacy-policy clearance or mobile performance until tested.

The optional AI control is shown only on eligible ordinary results after the call is confirmed inactive. Click AI से और समझें, review the exact preview, select one provider or a named ordered fallback pair, then explicitly send. In this release the server rejects any snapshot outside its frozen fictional test corpus. Try the exact fictional text `Someone sent a link` or `Unknown caller asked me to click a link on WhatsApp`; model behavior may abstain, and no real inference has been validated. Confirmation of a specific novel link request can raise UNCLEAR to POSSIBLY_SCAM but never create a harm route or override local evidence. All navigation, reset, capture and emergency operations cancel stale requests. No arbitrary AI text is rendered or spoken.