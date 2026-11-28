# Engineering ledger

Date: 28 November 2026 (IST). Product and safety scope remains frozen.

| Task | Status | Evidence |
|---|---|---|
| B00 | Completed | Root commit 42c9948c0796c596a7e5d4bf14934bb8e9a5a880; README only; verified main, public metadata and zero parents |
| P1-01 | In progress | PR #1; npm-generated lockfile recovered; latest CI and review required before merge |
| P1-02–04 | Planned | Domain, sanitizer/analyzer, typed journey |
| P2-01–03 | Planned | Speech, local Hindi audio, handoffs |
| P3-01 | Planned | Release acceptance |
| P4 | Planned | Submission package |

All G01–G12 are NOT RUN at bootstrap; incremental checks do not grant release acceptance. Exact test revision and results belong in PR evidence. No independent reviewer or physical-device test has been claimed.

Foundation candidate uses Node 24.22.1, nginx 1.30.8 Alpine and pinned official checkout/setup-node actions (v5). Docker runtime retains default nginx privileges; no privileged container, mounts, or secrets. No app environment variables. No browser recognizer, audio, classifier, or interactive journey is exposed yet. Browser/device and cross-architecture checks remain pending. Main protection is not configured; procedural merge gates apply.

Local execution environment has Node 22.16.0, npm 10.9.2, no Docker executable, and failed npm registry DNS. CI run 46124456296 (quality job 140915851151) generated package-lock.json with Node 24.22.1 and npm 11.19.1 using npm install --package-lock-only --ignore-scripts --no-audit --no-fund. The bootstrap quality job deliberately exited 1; the docker job failed because the lockfile was absent, after Compose config passed. Recovered lock bytes (125391) match the runner SHA-256 649f4e97924a0990d9ac48b456d395f28c4cac4bbb77d92d697b25e5205f18af. Temporary step removed; rerun all checks. Resolved versions: React and React DOM 19.3.1, Vite 7.3.8, Vitest 3.2.7, TypeScript 5.9.3, ESLint 9.39.3, typescript-eslint 8.74.0, hooks 7.1.1. Lockfile metadata references only the public npm registry. Install scripts identified for esbuild and optional macOS fsevents; dependency audit and actual install remain to be verified. No manually fabricated integrity hashes.

CI run 46124543257: npm ci, typecheck, lint, three shell tests and production build passed on the PR merge revision 95f2c3fcb5dac9db220274c4bcfa795a16dcdedb (head 8273aed18a13896654d4e7a534baae21ccfce97e). Audit failed: @vitest/mocker and tinypool advisories GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8, GHSA-5gmw-xhrv-c9v3 and GHSA-85c8-ppgw-ccpr. Dev-only, but CI/toolchain security matters. Reviewed Vitest v5.1.2 upstream manifest: supports Node 24 and Vite 7, does not depend on tinypool; direct upgrade rather than npm audit fix --force. Temporary regeneration step will be removed after checksum-verified lock recovery; full checks required on final head. Prior checks do not count as current-head success.
