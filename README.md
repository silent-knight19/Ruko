# Ruko (रुको)

A Hindi-first, voice-in/voice-out scam intervention and emergency action companion for older Indians and first-time smartphone users. Built for Scaler × Wispr Flow — India Runs on Voice, Round 2, as an extension of the original Ruko concept.

## Status

Phase 3 candidate: Hindi typed descriptions, fictional examples and browser speech recognition feed the same local deterministic analyzer. Web Speech API is STT (recognition); Kokoro-82M q8 is TTS (speech synthesis). Runtime-only Kokoro replaces prerecorded MP3s; written safety advice is immediate even if synthesis fails. The optional AI gateway remains synthetic-only. Actual runtime speech quality, device performance and provider acceptance remain unverified until the relevant tests pass. This is cautious guidance, not caller verification.

## Evaluator startup

Requires Docker with Compose v2 and network access for initial package/image/model downloads. No credentials, .env, local Python or manual model preparation are required. The default build prepares the pinned Hindi Kokoro model inside Docker. Start with:

```sh
docker compose up --build
```

Open http://localhost:3000/. Stop with Ctrl+C, then run `docker compose down --remove-orphans`. The default mapping is localhost port 3000. If occupied, run `RUKO_WEB_PORT=3002 docker compose up --build` and open http://localhost:3002/. The default Compose service is bound to host loopback for local evaluation; public hosting is a separate deployment decision.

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

Default build has no backend, account, database, analytics, external fonts or remote scripts. The optional synthetic-only AI gateway is documented below. Ruko will provide cautious guidance, not verify callers, stop transactions or guarantee recovery. Browser speech recognition may send audio to a browser-vendor service **before app-side transcript masking**; microphone support requires a secure origin (localhost or HTTPS). A non-localhost HTTP IP/LAN URL may block the microphone. No claim of offline voice, browser-vendor privacy or guaranteed masking. Always choose typing/scenarios if speech fails. The app does not make a separate recording or upload audio itself.

Do not enter actual banking secrets. For suspected financial fraud, contact 1930 and your bank through its official channel immediately.

Browser smoke uses a locally installed Chrome/Chromium, a fresh temporary profile, localhost only and a bounded DevTools connection. Set CHROME_BIN if the executable is installed elsewhere. The ephemeral GitHub-hosted test runner uses --no-sandbox solely for synthetic local browser tests; local executions retain the browser sandbox. This does not affect nginx or browser security settings in the deployed app.


## P2-01 physical microphone check (not completed by CI)

On the participant's computer with Chrome or another speech-capable browser, use `http://localhost:3000/` after starting Compose from the current main branch. Choose **बोलकर बताइए** directly, grant microphone permission, and speak a **fictional Hindi/Hinglish scenario without any actual OTP, PIN, account number or identifying information**. Observe the listening status and masked transcript, use **बात पूरी हुई**, review the displayed result, choose **और बोलिए** for a deliberate continuation, and verify typed/scenario fallback after a denied permission or unsupported browser. Choose emergency or start a new investigation during an additional fictional attempt and verify recognition stops. Never capture someone else's call. Record only device/OS/browser/version, synthetic scenario, observed result and PASS/FAIL; do not save/share actual microphone audio or raw transcript. Speech recognition may require the browser vendor's network service. The participant confirmed real voice and spoken fraud guidance on the ARM64 Mac build of 6b82ce4; precise device latency and exhaustive message listening remain unverified. See the [release checklist](docs/release-checklist.md).

## Runtime audio (supersedes P2-02 recordings)

No prerecorded MP3s are needed or served. All 15 reviewed Hindi messages remain in src/content/audio.ts; spoken variants preserve meaning and add natural punctuation, acronym pronunciation, and digit-by-digit 1930. The model synthesizes only those fixed safety texts, never a user's transcript or arbitrary AI output.

Default Compose prepares all voice assets automatically inside the image. An explicit model-free build for troubleshooting is `RUKO_WITH_KOKORO=0 docker compose up --build`. For Vite development only (without Docker), one-time preparation on a connected Mac/Linux with Node 24 and Python 3.12:

```sh
python3.12 scripts/setup-kokoro.py
npm run dev
```

For Vite development open the URL printed by Vite (normally http://localhost:5173/); Docker uses the Compose port. The setup downloads and verifies the pinned model and voice, compiles Hindi phoneme tokens, and installs exact-version standalone ORT browser assets in ignored public/kokoro. No generated WAV/MP3 is saved. Assets are copied into the local app build; the browser fetches them from its own origin only when voice output is requested. Initial download is substantial (roughly 100+ MB); actual sizes are printed. The explicit model-free build works without audio. Docker ignores host-generated assets so the default build cannot accidentally use a stale manifest. If setup fails, do not substitute unverified tokens or audio. Move an existing public/kokoro folder aside before preparing a fresh one.

With the model-bearing build running, run `RUKO_ORIGIN=http://localhost:3000 RUKO_REQUIRE_KOKORO=1 npm run test:e2e`. Actual all-message listening, pronunciation, desktop/low-cost Android timing and native cancellation are release requirements. Standard CI covers model-free behavior; a separate model-bearing workflow exercises default Docker startup and actual browser playback. Neither establishes listening quality. Do not publish third-party artifacts until notices and redistribution rights are checked.

## Official handoffs (P2-03)

Ruko offers fixed 1930 and NCRP links, bank contact guidance, optional explicit Chakshu eligibility with official homepage fallback, a placeholder report script and a generic WhatsApp/copy preview. No automatic call, report, recipient collection or message send. For a potentially compromised device use a trusted second phone. Do not test-call 1930, send family messages or submit fabricated reports. In a local fictional scenario inspect link targets/dialer preview then cancel; check the actual NCRP and Sanchar Saathi page on your device without filing; verify the optional 30-day/channel/sender controls and copy generic text only. Sanchar Saathi direct and homepage requests returned HTTP 403 to research on 28 Nov; actual form remains NOT RUN. The automated tests inspect fixed links and stub clipboard/recognition; no external requests or real communication.

## Interface

Voice-led Hindi UI, original local vector icons, high-contrast cream/forest palette, desktop split workspace and mobile-first stacking. Recording status and native remaining-time progress reflect the existing recognition lifecycle; waveform is decorative, not measured microphone amplitude. Animations are limited and respect reduced motion. The original safety, privacy, reporting, and no-key startup contract remains unchanged. Automated browser checks cover 1280/768/320 CSS pixels and 200% text enlargement; physical accessibility and visual acceptance still require device testing.

## Focused navigation

Ruko uses a memory-only, four-destination navigation model: जाँच (check), उदाहरण (fictional examples), रिपोर्ट (official reporting), परिवार (trusted-person sharing). The check journey separates initial safety guidance, capture/input, review/assessment and optional triage; reporting eligibility and family preview have dedicated views. Privacy and limits can be opened separately. In-app navigation preserves the current sanitized draft and answers, cancels media before transition and does not automatically resume it. Urgent actions stay visible whenever harm is indicated; the emergency shortcut and call-status control are accessible across views. No history of incidents is stored; browser URLs are unchanged and the in-app back control returns to the case. Physical visual and usability verification remains a participant task.

Assessment evidence and the priority clarification lead the review view; ordinary triage and reporting are separate. Reporting and family views show actual actions directly. The secondary call-status control follows the focused task and remains available; ordinary replay is on check/triage views, with urgent replay whenever harm is present. No case-specific reporting eligibility is shown while an edit is unsubmitted.

## Kokoro runtime architecture

[EDR-TTS-02](docs/edr-tts-02.md) supersedes the conflicting fixed-recording provisions of [EDR-TTS-01](docs/edr-tts-01.md). A single browser worker loads the local q8 model and Hindi voice; it receives only approved clip IDs, their bounded sentence indexes and incident ownership tokens. A version-2 manifest preserves every sentence in order, with 1930 digits kept together. Each sentence has an eight-second synthesis deadline, and uses the same model session during a playback queue. A bounded generated WAV is played through the existing exclusive audio controller, then its object URL is revoked. One next sentence may synthesize while the current one plays. A normally completed worker retains its session and up to 16 reviewed sentence WAVs (8 MiB maximum) for 30 seconds in RAM only. Explicit stop, mic, navigation, reset, hidden page, error or invalidation destroys the worker and cache. A failed prefetched sentence cannot cut off an already audible safety sentence. Preparation must be rerun if an old version-1 manifest is present. Call-active, microphone use, reset, navigation, hidden page and emergency transitions cancel obsolete synthesis/playback. Written emergency guidance never waits. Browser ASR may still use its vendor network service.

## Optional private AI gateway (synthetic evaluation only)

Default Compose is unchanged and performs no AI calls. The optional configuration uses a separate internal gateway, bound through Nginx to the host loopback at `http://localhost:3001`. Do not expose it publicly or to LAN. Provider keys remain runtime server environment only; never put them into Vite, browser code, screenshots or commits. Verify free quota before setting RUKO_AI_ENABLE=1. Groq (openai/gpt-oss-120b) and Gemini (gemini-3.5-flash-lite) are provisional fixed model IDs, not account-verified live choices. Copy .env.example to ignored .env, set only keys for selected providers, set RUKO_AI_ENABLE=1, then `docker compose -f compose.ai.yml up --build`. No keys/disabled flag => core works and capability disabled. Only exact canonical snapshots of frozen synthetic evaluation cases may leave the server; real narratives are rejected regardless of consent. Explicit ordered provider pair supports bounded availability fallback only; no silent provider switch. User-facing consent and cancellation are integrated. Do not claim real inference, privacy-policy clearance or mobile performance until tested.

The optional AI control is shown only on eligible ordinary results after the call is confirmed inactive. Click AI से और समझें, review the exact preview, select one provider or a named ordered fallback pair, then explicitly send. In this release the server rejects any snapshot outside its frozen fictional test corpus. Try the exact fictional text `Someone sent a link` or `Unknown caller asked me to click a link on WhatsApp`; model behavior may abstain, and no real inference has been validated. Confirmation of a specific novel link request can raise UNCLEAR to POSSIBLY_SCAM but never create a harm route or override local evidence. All navigation, reset, capture and emergency operations cancel stale requests. No arbitrary AI text is rendered or spoken.

### Optional live provider smoke

After explicitly enabling the private gateway with locally supplied free-tier credentials, run `node scripts/evaluate-providers.mjs --live` (Node 24). This sends only three exact frozen fictional inputs per enabled provider, at most six requests, and prints case IDs, bounded result classifications and latency only. Run `--check` without any network calls. The test is a small development smoke, not an independent accuracy comparison. For a different private gateway port set `RUKO_EVAL_ORIGIN=http://localhost:PORT`. Never share keys in chat or commit them. If no free quota or credentials are available, keep the gateway disabled.

## Default redesigned experience

Open http://localhost:3000/ after rebuilding. The redesign has a direct voice/text entry, consented full-narrative assessment, detailed written report, separately sourced historical figures and a documented prior case, conditional forecast, urgent safety routes and an actual microphone-level waveform. In the configured loopback gateway use http://localhost:3001/; a real narrative requires operator-verified Groq ZDR plus explicit consent. Otherwise only matched fictional fixtures or clearly labeled local fallback are available. Personalized spoken summaries use a local Hindi browser voice where present; reviewed Kokoro safety clips provide a shorter fallback. Dynamic Kokoro synthesis of arbitrary Hindi remains unimplemented. The redesign is the default. Microphone capture and summary playback require no call-status checkbox or confirmation. Recording remains user-initiated. The previous UI is retained only for explicit regression access via ?legacy=1, not linked from the redesigned interface. Live model evaluation, real microphone/browser compatibility and dynamic Kokoro verification remain pending.
