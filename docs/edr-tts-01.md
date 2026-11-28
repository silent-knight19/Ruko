# EDR-TTS-01 — Kokoro local TTS amendment (v2.1)
Participant explicitly requested quantized Kokoro-82M for text-to-speech, retaining Web Speech API for speech-to-text. Supersedes only the conflicting runtime TTS prohibition, Sarvam preference and task order in EDR-AI-01 and plan v2.0. All original safety and release gates preserved. P2-03 merged PR8 to dfdc6385a552b12ac5b06c4732120d4e6c5bfcc8; exact post-merge main CI 46140486739 success; participant confirms UI, voice and handoffs.

## Architecture
- STT unchanged, hi-IN Web Speech API, provider network caveat. Optional Groq extracts grounded facts; deterministic engine selects reviewed Hindi copy. No raw transcript, evidence quotations, LLM free text, generated URL or unconfirmed fact spoken.
- Pin onnx-community/Kokoro-82M-v1.0-ONNX revision 468588286ebb2dd77c25b9771e5d165896538cce and published SHA-256 in src/audio/kokoro-assets.ts; q8 model ~92.4 MB, q4 matmul 305 MB, q4f16 154 MB. Smaller q8 first, not claimed mobile benchmark. Hindi hf_alpha/hf_beta candidates; actual intelligibility review required, previous Kokoro quality concern. Apache-2.0 model metadata, verify complete rights/notices before redistribution.
- Standard kokoro-js frontend supports English, not a verified Hindi pipeline (maintainer issue #209). Use build-time pinned Hindi G2P and model tokenizer to compile only reviewed copy into token manifest; confirm exact ONNX style row/inputs/output, actual Hindi synthesis, no silently discarded phonemes. No unrestricted G2P or arbitrary input. Optional ONNX Runtime Web worker, WASM baseline, WebGPU only tested compatible; no mandatory remote model download or CDN at app startup.
- Original 15 reviewed fixed clips required for immediate safety path. Generate Kokoro candidates from exact copy, listen to all and verify rights; if Hindi quality fails use consented human recordings. Sarvam bytes remain private. No urgent runtime synthesis, no delay to emergency text. Fixed clips may also cover known ordinary plans; runtime optional for AI-selected approved sentences.
- Existing call inactive + visible + recognition idle + explicit replay + current revision gate; singleton media controller, cancel synthesis on route/edit/mic/reset/hidden/handoff/new request; terminate in-flight worker, discard late outputs, revoke WAV object URLs after detach. No automatic restart from model-ready or AI response. No app-managed audio storage. Model download size disclosed and optional; model/voice artifacts only, no user data. Text fallback always available.
- G15 added for any runtime synthesis claim: actual Hindi q8 inference, exact artifact hash, real phone and desktop performance/quality, bounded outputs/timeout/cancellation/no ASR overlap, missing/invalid model and no-key no-download fallback. Warm short phrase <=2s preferred, deadline <=8s, RTF <=1 preferred; not measured. G03/G05 still require all 15 legal clips and physical/native playback, no placeholders.

## Serial sequence
P3-TTS-01 pinned preparation and bounded contract (this increment; no exposed runtime or dependency); P3-AI-01 local contextual contracts and evaluation fixtures; P3-AI-02 gateway; P3-AI-03 UI; P3-TTS-02/P2-02B actual Hindi synthesis, reviewed licensed clips; P3-TTS-03 optional local worker, real device tests; P3-AI-04 comparative combined evaluation; P4-01 release; P5 seven-hour protected submission reserve. No dependency PR before exact main CI. If optional TTS misses gates explicitly disable it; fixed reviewed clips remain release blocking. No new paid service or public inference exposure.

## Sources
https://huggingface.co/hexgrad/Kokoro-82M
https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/commit/468588286ebb2dd77c25b9771e5d165896538cce
https://github.com/hexgrad/kokoro/issues/209
https://github.com/hexgrad/kokoro/blob/main/kokoro/pipeline.py

No model download, runtime install, real inference, phone benchmark or new listening test performed in this increment. Container npm DNS unavailable. Do not claim Kokoro works on all budget phones. Full v2.1 implementation amendment supplied separately.
