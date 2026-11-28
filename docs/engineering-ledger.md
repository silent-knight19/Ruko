# Engineering ledger

Date: 28 November 2026 (IST). Product and safety scope remains frozen.

| Task | Status | Evidence |
|---|---|---|
| B00 | Completed | Root commit 42c9948c0796c596a7e5d4bf14934bb8e9a5a880; README only; verified main, public metadata and zero parents |
| P1-01 | In progress | Foundation branch; CI and genuine npm lockfile required before merge |
| P1-02–04 | Planned | Domain, sanitizer/analyzer, typed journey |
| P2-01–03 | Planned | Speech, local Hindi audio, handoffs |
| P3-01 | Planned | Release acceptance |
| P4 | Planned | Submission package |

All G01–G12 are NOT RUN at bootstrap; incremental checks do not grant release acceptance. Exact test revision and results belong in PR evidence. No independent reviewer or physical-device test has been claimed.

Foundation candidate uses Node 24.22.1, nginx 1.30.8 Alpine and pinned official checkout/setup-node actions (v5). Docker runtime retains default nginx privileges; no privileged container, mounts, or secrets. No app environment variables. No browser recognizer, audio, classifier, or interactive journey is exposed yet. Browser/device and cross-architecture checks remain pending. Main protection is not configured; procedural merge gates apply.

Local execution environment has Node 22.16.0, npm 10.9.2, no Docker executable, and failed npm registry DNS. A temporary CI lockfile recovery step may generate a lock with npm and deliberately fail until it is committed and the temporary step removed. No manual integrity hashes. Verify dependency installation, audit, tests and Docker on the resulting exact revision.
