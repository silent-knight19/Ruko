# Hindi audio recording manifest — Phase 0 §8.2

Status: **15 Sarvam Bulbul v3 Suhani candidate files generated and participant listening review PASS; public redistribution permission PENDING; no MP3s committed.** EDR-AI-01 permits fixed synthetic audio as an alternative to consented recordings, never runtime TTS or placeholders. The 15 expected local MP3 files below must contain the exact approved line. Record without personal information, background music or someone else's conversation. Speak abbreviations clearly (OTP, PIN, UPI, 1930). Review every final clip for complete words, intelligibility, matching filename and text, no clipping or private details. Use mono MP3 at 32–48 kbps, 24 kHz or equivalent browser-compatible MP3. Target total <1 MB; do not truncate a line to meet size.

| Filename | Exact Hindi line |
|---|---|
| `stop_first.mp3` | संदिग्ध कॉल काटिए। पैसे मत भेजिए। बैंक का OTP या PIN मत बताइए। |
| `verdict_vls.mp3` | धोखे के गंभीर संकेत हैं। |
| `verdict_ps.mp3` | यह धोखा हो सकता है। |
| `verdict_u.mp3` | अभी तय नहीं कर पाए। शक हो तो पैसे, बैंक के कोड या ऐप न दें। |
| `play_digital.mp3` | वीडियो कॉल पर गिरफ़्तारी का दावा सही गिरफ़्तारी की प्रक्रिया नहीं है। दबाव में पैसे न दें। किसी अपने से बात करें। |
| `play_bank.mp3` | अपने बैंक की आधिकारिक ऐप, वेबसाइट या शाखा से खुद पता करें। कॉल करने वाले को बैंक का कोड न दें। |
| `play_courier.mp3` | पार्सल की जानकारी अपने ऑर्डर या कंपनी की आधिकारिक सेवा से जाँचें। संदिग्ध भुगतान न करें। |
| `play_payment.mp3` | पैसे पाने के लिए किसी अनजान व्यक्ति के कहने पर UPI PIN न डालें। संदिग्ध भुगतान अनुरोध स्वीकार न करें। |
| `play_device.mp3` | संदिग्ध ऐप न लगाएँ। स्क्रीन शेयर करना बंद करें। |
| `play_forward.mp3` | कॉल करने वाले के बताए कोड न डायल करें। अपने मोबाइल सेवा प्रदाता से खुद संपर्क करें। |
| `play_generic.mp3` | किसी भरोसेमंद व्यक्ति से बात करें। पहले खुद पुष्टि करें। |
| `route_loss.mp3` | तुरंत 1930 और अपने बैंक के आधिकारिक नंबर पर संपर्क करें। दोनों में से किसी के लिए इंतज़ार न करें। |
| `route_exposure.mp3` | बैंक को तुरंत बताइए और अपने खाते की सुरक्षा करवाइए। |
| `route_device.mp3` | स्क्रीन शेयर बंद करें। अगर फोन किसी और के नियंत्रण में है, इंटरनेट बंद करें और किसी भरोसेमंद दूसरे फोन से मदद लें। |
| `route_unknown.mp3` | अपने बैंक या किसी भरोसेमंद व्यक्ति से तुरंत पता करें। आर्थिक धोखाधड़ी का शक हो तो 1930 पर कॉल करें। |

## Participant recording workflow

1. Use Voice Memos or QuickTime on Mac, quiet room, record each of the 15 lines individually. Name each source file after the clip ID; retain originals privately. Record in your own voice or with a consenting fluent speaker. Do not use browser TTS, unlicensed generated audio, stock voices or actual scam recordings.
2. Export each as M4A or WAV in a private directory outside the repository. With ffmpeg installed, convert each to MP3, e.g. `ffmpeg -i ~/Desktop/ruko-recordings/stop_first.m4a -ac 1 -ar 24000 -c:a libmp3lame -b:a 48k assets/audio/stop_first.mp3`. Repeat for all 15 IDs. Verify each encoded clip by listening. Do not commit original recordings or unrelated files.
3. Fill the consent/provenance record below (public repository; do not add private contact information). Confirm the speaker permits recording and public redistribution in this hackathon project, and confirm review of all clips. Send the 15 encoded files plus permission confirmation, or commit them on the P2-02 branch after coordination. Do not merge the PR yourself.
4. Run `ls -lh assets/audio/*.mp3`, `du -ch assets/audio/*.mp3` and, if available, ffprobe for each clip; physical browser playback and exact source comparison are still required. The app disables all playback until all expected filenames are included in its build. Filename presence alone is not proof of intelligibility or permission.

## Consented human recording fallback (if rights cannot be cleared)

- Speaker/author attribution: NOT PROVIDED (public attribution alias acceptable).
- Consent to record and redistribute publicly: NOT PROVIDED.
- Recording date and encoding method: NOT PROVIDED.
- Reviewer, date, exact copy and intelligibility: NOT RUN.
- Actual encoded inventory, duration and byte size: NOT RUN.

Never substitute generated placeholders, fabricate consent, or declare G05 passed before actual recordings and playback evidence exist.

## Synthetic candidate provenance — participant evidence, not a release license

- Sarvam Bulbul v3, Suhani, hi-IN, pace 0.95, temperature 0.4; generated 28 Nov 2026; MP3 mono 24 kHz 48 kbps.
- Uploaded ZIP: 15/15 exact source-copy records and candidate hashes verified, total 568,323 bytes and 94.128 seconds. Participant confirms 15/15 human listening review, including technical terms and 1930. No audio or request IDs published by this commit.
- Provider terms: [commercial licensing](https://docs.sarvam.ai/api/getting-started/commercial-licensing), [ToS §10.2](https://www.sarvam.ai/terms-of-service), [EULA](https://www.sarvam.ai/eula). Eligible-credit embedded product use is documented; raw standalone public GitHub MP3 redistribution is not explicitly cleared. Confirm eligible credits and written product-specific permission for the repo before publication, or use consented human recordings. Do not encode/obfuscate the files to evade this restriction.
- Local-only candidate validation: extract the 15 MP3s (not the generation report) into assets/audio, rebuild, then run `RUKO_ORIGIN=http://localhost:3001 RUKO_REQUIRE_AUDIO=1 npm run test:e2e` using Node 24. This requires all exact filenames, verifies HTTP asset SHA-256 against checkout, exercises each real MP3 to native ended state and checks native playback controls with mocked recognition. Listening, actual microphone and visibility/device checks remain manual. No private audio bytes or API key in CI.
- Do not git add or push candidates without clearance. No-assets CI is explicitly a draft fallback test; it is not G05.

