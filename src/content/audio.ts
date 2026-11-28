import type { ClipId } from './contracts';

// Phase 0 §8.2, exact approved spoken copy. No user transcript in audio.
export const AUDIO_COPY = {
  "stop_first": "संदिग्ध कॉल काटिए। पैसे मत भेजिए। बैंक का OTP या PIN मत बताइए।",
  "verdict_vls": "धोखे के गंभीर संकेत हैं।",
  "verdict_ps": "यह धोखा हो सकता है।",
  "verdict_u": "अभी तय नहीं कर पाए। शक हो तो पैसे, बैंक के कोड या ऐप न दें।",
  "play_digital": "वीडियो कॉल पर गिरफ़्तारी का दावा सही गिरफ़्तारी की प्रक्रिया नहीं है। दबाव में पैसे न दें। किसी अपने से बात करें।",
  "play_bank": "अपने बैंक की आधिकारिक ऐप, वेबसाइट या शाखा से खुद पता करें। कॉल करने वाले को बैंक का कोड न दें।",
  "play_courier": "पार्सल की जानकारी अपने ऑर्डर या कंपनी की आधिकारिक सेवा से जाँचें। संदिग्ध भुगतान न करें।",
  "play_payment": "पैसे पाने के लिए किसी अनजान व्यक्ति के कहने पर UPI PIN न डालें। संदिग्ध भुगतान अनुरोध स्वीकार न करें।",
  "play_device": "संदिग्ध ऐप न लगाएँ। स्क्रीन शेयर करना बंद करें।",
  "play_forward": "कॉल करने वाले के बताए कोड न डायल करें। अपने मोबाइल सेवा प्रदाता से खुद संपर्क करें।",
  "play_generic": "किसी भरोसेमंद व्यक्ति से बात करें। पहले खुद पुष्टि करें।",
  "route_loss": "तुरंत 1930 और अपने बैंक के आधिकारिक नंबर पर संपर्क करें। दोनों में से किसी के लिए इंतज़ार न करें।",
  "route_exposure": "बैंक को तुरंत बताइए और अपने खाते की सुरक्षा करवाइए।",
  "route_device": "स्क्रीन शेयर बंद करें। अगर फोन किसी और के नियंत्रण में है, इंटरनेट बंद करें और किसी भरोसेमंद दूसरे फोन से मदद लें।",
  "route_unknown": "अपने बैंक या किसी भरोसेमंद व्यक्ति से तुरंत पता करें। आर्थिक धोखाधड़ी का शक हो तो 1930 पर कॉल करें।"
} as const satisfies Record<ClipId,string>;

// Pronunciation-only changes; display and safety meaning remain unchanged.
// Full stops and commas survive Hindi phonemization, and the helpline is
// deliberately spoken digit by digit rather than as a year.
const say=(text:string)=>text.replaceAll('OTP','ओ टी पी').replaceAll('UPI','यू पी आई').replaceAll('PIN','पिन').replaceAll('1930','एक, नौ, तीन, शून्य').replaceAll('।','.').trim();
export const SPOKEN_COPY=Object.fromEntries(Object.entries(AUDIO_COPY).map(([id,text])=>[id,say(text)])) as Readonly<Record<ClipId,string>>;

// Split only at reviewed sentence boundaries, never inside a number or instruction.
export const SPOKEN_SEGMENTS=Object.fromEntries(Object.entries(SPOKEN_COPY).map(([id,text])=>[id,text.split(/(?<=\.)\s+/u)])) as Readonly<Record<ClipId,readonly string[]>>;
