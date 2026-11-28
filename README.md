# Ruko (रुको)

A Hindi-first, voice-in/voice-out scam intervention and emergency action companion for older Indians and first-time smartphone users. Built for Scaler × Wispr Flow — India Runs on Voice, Round 2, as an extension of the original Ruko concept.

## Status

Phase 1 typed prototype: Hindi typed descriptions and three labelled examples use the same local deterministic analyzer. Emergency text, harm questions and editable masked review are available. Voice, audio and external handoff controls are not yet implemented. This is cautious guidance, not a caller verification service.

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

No backend, account, database, analytics, runtime LLM, external fonts or scripts. Ruko will provide cautious guidance, not verify callers, stop transactions or guarantee recovery. Browser speech recognition, when implemented, may send audio to a browser-vendor service; microphone support requires a secure origin (localhost or HTTPS). No claim of offline voice or guaranteed masking.

Do not enter actual banking secrets. For suspected financial fraud, contact 1930 and your bank through its official channel immediately.

Browser smoke uses a locally installed Chrome/Chromium, a fresh temporary profile, localhost only and a bounded DevTools connection. Set CHROME_BIN if the executable is installed elsewhere. The ephemeral GitHub-hosted test runner uses --no-sandbox solely for synthetic local browser tests; local executions retain the browser sandbox. This does not affect nginx or browser security settings in the deployed app.
