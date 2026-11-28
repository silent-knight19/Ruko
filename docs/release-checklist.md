# Release acceptance — Ruko
Evidence baseline: 6b82ce4432019a7a18f14473b7c5868f702a52d6 (main, PR #15). Feature freeze. This is a source and execution evidence register, not production certification.

| Gate | State | Evidence / remaining |
|---|---|---|
| G01 Docker | PASS on baseline | Clean model-bearing CI 46147297648; participant fresh ARM64 build (105282514 runtime bytes) and local port 3002 operation confirmed. No credentials or manual preparation. Final SHA rerun required. |
| G02 Input fallback | Automated PASS | Standard Chromium, typed/scenario parity; current main CI 46147467213. |
| G03 Real voice | Participant PASS (basic flow) | Fresh Mac Chrome build; user reported fraud scenario and audible response working. Exact OS/browser versions, utterance used, latency not supplied. Android deferred. |
| G04 Capture/state | Partial | Earlier physical speech tests and current mocked lifecycle/cancellation checks. Final physical cancellation/timer/permission retest not separately documented. |
| G05 Audio | Incomplete — participant deferred exhaustive listening | Model-bearing CI played three stop-first sentences, cached replay 36 ms, cold output 5382 ms, uncached next sentences 4925/6877 ms. All 15 token rows compile, not all 15 listened to. Cannot assert pronunciation, complete coverage or all-message deadline success. |
| G06 Harm | Automated PASS | Frozen fixture and harm-state regression suite; no live incident or emergency call. |
| G07 Classifier | Partial | Development fixture regression; no independent unseen external evaluation or calibrated accuracy claim. |
| G08 Privacy | Partial | Automated seeded masking/no storage or unexpected external requests in harness; browser ASR vendor caveat remains, no blanket privacy guarantee. |
| G09 Handoffs | Partial | Fixed targets and simulated actions tested, participant earlier reported checks; final exact-SHA external form/link test not documented. No real call/report/send. |
| G10 Accessibility | Partial | Chromium geometry, keyboard, 320 px and 200% reflow; physical Android and accessibility acceptance deferred. |
| G11 Environment | Partial | Linux AMD64 CI and ARM64 Mac fresh build; public HTTPS/Android not yet verified. |
| G12 Submission | NOT RUN | Public source exists; signed-out repo/video, final PDF, original source count, exact release SHA and authenticated deadline need evidence. |
| G15 Kokoro | Incomplete | Fixed model/voice verification and native playback evidenced; all-message listening and low-cost Android/desktop timing not complete. |

## Additional limits
- Model runtime uses local WASM, not verified WebGPU. Longer reviewed sentences may exceed the eight-second inference bound on slower hardware; written advice remains immediate. Cached replay is not evidence of fast uncached synthesis.
- Full third-party model/voice/ORT attribution and public redistribution clearance must be established before public hosting. Local reproducible build is not a published hosted service.
- Optional AI is disabled by default and must remain synthetic-only. Live Groq/Gemini credentials, quotas, actual model compatibility and comparison are unverified. The optional three-case smoke is not independent classifier accuracy evidence.
- User explicitly requested skipping all-15 listening and postponing Android until after deployment. Record as deferred/waived by participant, not a passed gate or change to original safety policy. No full release approval while core gates incomplete.
- No actual fraud prevention, funds saved, official affiliation, verified caller identity or production security certification claimed.

## Submission work
Protect the submission reserve. Prepare PDF with problem/solution, users/market, dependencies/contingencies, launch/growth; real demo ≤180 s; public/unlisted YouTube and signed-out GitHub checks; authenticated deadline and one-shot submission confirmed by participant. Optional live URL only if tested; do not delay mandatory deliverables for optional provider or hosting work.
