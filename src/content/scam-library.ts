// Public, versioned, build-time guidance; never a personal verdict or transcript cache.
export const SCAM_LIBRARY_VERSION='2026-11-28.1';
export const SCAM_SOURCES={
  "rbi": {
    "label": "RBI — वित्तीय धोखाधड़ी",
    "url": "https://rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=53185"
  },
  "kyc": {
    "label": "RBI — KYC धोखाधड़ी",
    "url": "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=57244"
  },
  "cert": {
    "label": "CERT-In — ऑनलाइन धोखाधड़ी",
    "url": "https://www.cert-in.org.in/s2cMainServlet?VLCODE=CIAD-2024-0050&pageid=PUBVLNOTES02"
  },
  "i4c": {
    "label": "I4C — साइबर अपराध चेतावनी",
    "url": "https://cybercrime.gov.in/Webform/Advisory.aspx"
  },
  "crime": {
    "label": "I4C — साइबर अपराध के प्रकार",
    "url": "https://cybercrime.gov.in/webform/crimecatdes.aspx"
  },
  "upi": {
    "label": "NPCI — भुगतान सुरक्षा",
    "url": "https://www.npci.org.in/fraud-awareness"
  },
  "sebi": {
    "label": "SEBI — निवेश धोखाधड़ी",
    "url": "https://investor.sebi.gov.in/spot-any-scam.html"
  },
  "arrest": {
    "label": "गृह मंत्रालय — डिजिटल गिरफ्तारी",
    "url": "https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2020570&lang=2&reg=48"
  },
  "pension": {
    "label": "पेंशन विभाग — पेंशन चेतावनी",
    "url": "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2247259&lang=2&reg=48"
  },
  "telecom": {
    "label": "TRAI — दूरसंचार धोखाधड़ी",
    "url": "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2153153&lang=2&reg=48"
  },
  "deepfake": {
    "label": "CERT-In — नकली आवाज़ और वीडियो",
    "url": "https://www.cert-in.org.in/s2cMainServlet?VLCODE=CIAD-2024-0060&pageid=PUBVLNOTES02"
  },
  "remote": {
    "label": "CERT-In — नकली ग्राहक सहायता",
    "url": "https://www.cert-in.org.in/s2cMainServlet?VLCODE=CIAD-2020-0003&pageid=PUBVLNOTES02"
  },
  "challan": {
    "label": "CERT-In — नकली ई-चालान ऐप",
    "url": "https://www.cert-in.org.in/s2cMainServlet?CACODE=CICA-2026-3492&pageid=PUBADV01"
  },
  "offers": {
    "label": "CERT-In — नकली उपहार संदेश",
    "url": "https://www.cert-in.org.in/s2cMainServlet?CACODE=CICA-2022-3113&pageid=PUBADV01"
  },
  "payments": {
    "label": "RBI — भुगतान धोखाधड़ी",
    "url": "https://m.rbi.org.in/commonperson/english/scripts/Notification.aspx?Id=3221"
  },
  "forwarding": {
    "label": "DoT — कॉल फॉरवर्डिंग दुरुपयोग",
    "url": "https://www.dot.gov.in/static/uploads/2026/02/b5de3272e5a3883f735a2505eccae930.pdf"
  }
} as const;
type SourceId=keyof typeof SCAM_SOURCES;
export type GuideRoute='call'|'arrest'|'message'|'credential'|'other';
export interface ScamGuide {
  readonly id:string; readonly title:string; readonly aliases:readonly string[];
  readonly explanation:string; readonly steps:readonly [string,string,string];
  readonly sources:readonly SourceId[]; readonly route:GuideRoute;
}
export const SCAM_GUIDES:readonly ScamGuide[]=[
  {
    "id": "digital-arrest",
    "title": "डिजिटल गिरफ्तारी",
    "aliases": [
      "digital arrest",
      "online arrest",
      "police cbi",
      "ncb",
      "ed police",
      "डिजिटल अरेस्ट",
      "ऑनलाइन गिरफ्तारी",
      "पुलिस सीबीआई",
      "giraftari"
    ],
    "explanation": "नकली अधिकारी गिरफ्तारी का डर दिखाकर वीडियो कॉल पर रहने या पैसे भेजने को कह सकते हैं।",
    "steps": [
      "कॉल काटें; अनजान खाते में पैसे न भेजें।",
      "स्थानीय पुलिस से स्वतंत्र रूप से बात करें।",
      "भरोसेमंद व्यक्ति को बताएं।"
    ],
    "sources": [
      "arrest",
      "i4c"
    ],
    "route": "arrest"
  },
  {
    "id": "bank-kyc",
    "title": "बैंक KYC बंद होने का डर",
    "aliases": [
      "bank kyc",
      "kyc update",
      "account block",
      "pan update",
      "केवाईसी",
      "बैंक खाता बंद",
      "के वाई सी",
      "पैन अपडेट"
    ],
    "explanation": "बैंक बनकर खाता बंद होने का डर दिखाकर जानकारी या ऐप माँगी जा सकती है।",
    "steps": [
      "मैसेज का लिंक न खोलें।",
      "बैंक की अपनी ऐप या शाखा से जाँचें।",
      "OTP, PIN या पासवर्ड किसी को न दें।"
    ],
    "sources": [
      "kyc",
      "rbi"
    ],
    "route": "credential"
  },
  {
    "id": "upi-qr",
    "title": "UPI / QR से पैसे मिलने का झाँसा",
    "aliases": [
      "upi qr",
      "qr code",
      "receive money",
      "scan qr",
      "collect request",
      "payment request",
      "क्यूआर",
      "यूपीआई",
      "पैसे लेने",
      "स्कैन",
      "paise receive"
    ],
    "explanation": "पैसे मिलने का वादा करके भुगतान करने वाला QR या अनुरोध भेजा जा सकता है।",
    "steps": [
      "पैसे प्राप्त करने के लिए UPI PIN न डालें।",
      "अनजान भुगतान अनुरोध अस्वीकार करें।",
      "अपनी ऐप में राशि और प्राप्तकर्ता जाँचें।"
    ],
    "sources": [
      "upi",
      "rbi"
    ],
    "route": "credential"
  },
  {
    "id": "otp",
    "title": "OTP या बैंक PIN माँगना",
    "aliases": [
      "otp",
      "pin",
      "cvv",
      "password",
      "bank otp",
      "ओटीपी",
      "ओ टी पी",
      "पिन",
      "कोड",
      "पासवर्ड"
    ],
    "explanation": "कोई बैंक या सहायता कर्मी बनकर गोपनीय बैंक कोड माँग सकता है।",
    "steps": [
      "बैंक OTP, PIN, CVV या पासवर्ड साझा न करें।",
      "संदिग्ध कॉल या संदेश से संपर्क बंद करें।",
      "कोड बता चुके हैं तो बैंक से तुरंत संपर्क करें।"
    ],
    "sources": [
      "rbi",
      "payments"
    ],
    "route": "credential"
  },
  {
    "id": "phishing",
    "title": "नकली लिंक और वेबसाइट",
    "aliases": [
      "phishing",
      "smishing",
      "link",
      "fake website",
      "whatsapp link",
      "sms link",
      "लिंक",
      "नकली वेबसाइट",
      "फिशिंग",
      "व्हाट्सएप"
    ],
    "explanation": "असली जैसी दिखने वाली वेबसाइट या संदेश गोपनीय जानकारी लेने का प्रयास कर सकता है।",
    "steps": [
      "अनजान लिंक या फाइल न खोलें।",
      "सेवा की वेबसाइट खुद खोलें।",
      "जानकारी डाल चुके हैं तो भरोसेमंद डिवाइस से खाते सुरक्षित करें।"
    ],
    "sources": [
      "rbi",
      "crime"
    ],
    "route": "message"
  },
  {
    "id": "remote-app",
    "title": "स्क्रीन शेयर / फोन का नियंत्रण",
    "aliases": [
      "anydesk",
      "teamviewer",
      "screen share",
      "remote access",
      "quick support",
      "स्क्रीन शेयर",
      "रिमोट",
      "फोन कंट्रोल",
      "स्क्रीन दिखाओ"
    ],
    "explanation": "सहायता के बहाने दूसरे को फोन या कंप्यूटर का नियंत्रण देने को कहा जा सकता है।",
    "steps": [
      "स्क्रीन शेयरिंग या रिमोट ऐप की अनुमति न दें।",
      "नियंत्रण दिया है तो इंटरनेट बंद करें।",
      "दूसरे भरोसेमंद फोन से बैंक और सहायता से संपर्क करें।"
    ],
    "sources": [
      "remote",
      "rbi"
    ],
    "route": "credential"
  },
  {
    "id": "fake-apk",
    "title": "नकली APK या ऐप",
    "aliases": [
      "apk",
      "android app",
      "malware",
      "app install",
      "एपीके",
      "ऐप डाउनलोड",
      "नकली ऐप",
      "अनजान ऐप"
    ],
    "explanation": "मैसेज से मिली ऐप बैंक की जानकारी या फोन की अनुमति का दुरुपयोग कर सकती है।",
    "steps": [
      "अनजान APK इंस्टॉल न करें।",
      "इंस्टॉल कर चुके हैं तो इंटरनेट बंद करें।",
      "भरोसेमंद डिवाइस से बैंक की सुरक्षा जाँचें।"
    ],
    "sources": [
      "kyc",
      "challan"
    ],
    "route": "credential"
  },
  {
    "id": "investment",
    "title": "नकली निवेश और ट्रेडिंग ऐप",
    "aliases": [
      "investment",
      "stock trading",
      "share market",
      "crypto",
      "guaranteed returns",
      "telegram trading",
      "निवेश",
      "शेयर बाजार",
      "क्रिप्टो",
      "गारंटीड रिटर्न"
    ],
    "explanation": "बहुत अधिक या पक्के मुनाफे का लालच देकर नकली निवेश में पैसे मँगाए जा सकते हैं।",
    "steps": [
      "अधिक पैसे या निकासी शुल्क न भेजें।",
      "SEBI पंजीकरण और प्लेटफॉर्म स्वतंत्र रूप से जाँचें।",
      "दिए गए निवेश लिंक पर भरोसा न करें।"
    ],
    "sources": [
      "sebi",
      "cert"
    ],
    "route": "other"
  },
  {
    "id": "job",
    "title": "नकली नौकरी / घर बैठे कमाई",
    "aliases": [
      "job scam",
      "fake job",
      "work from home",
      "task scam",
      "part time",
      "captcha job",
      "review task",
      "नौकरी",
      "घर बैठे",
      "टास्क",
      "रिव्यू",
      "job offer",
      "नोकरी"
    ],
    "explanation": "नौकरी या छोटे ऑनलाइन काम के नाम पर पहले पैसे जमा करने को कहा जा सकता है।",
    "steps": [
      "नौकरी या कमाई खोलने के लिए पैसे न दें।",
      "कंपनी की आधिकारिक भर्ती वेबसाइट जाँचें।",
      "अनजान व्यक्ति को बैंक जानकारी न दें।"
    ],
    "sources": [
      "i4c",
      "cert"
    ],
    "route": "other"
  },
  {
    "id": "pension",
    "title": "पेंशन और जीवन प्रमाण पत्र",
    "aliases": [
      "pension",
      "life certificate",
      "ppo",
      "jeevan pramaan",
      "पेंशन",
      "जीवन प्रमाण",
      "पीपीओ",
      "पेंशन बंद"
    ],
    "explanation": "पेंशन अपडेट या लाभ के बहाने निजी जानकारी या बैंक कोड माँगे जा सकते हैं।",
    "steps": [
      "फोन पर गोपनीय बैंक कोड न दें।",
      "पेंशन कार्यालय या बैंक से सीधे जाँचें।",
      "अनजान ऐप या लिंक का प्रयोग न करें।"
    ],
    "sources": [
      "pension",
      "kyc"
    ],
    "route": "call"
  },
  {
    "id": "electricity",
    "title": "बिजली बिल और कनेक्शन काटने की धमकी",
    "aliases": [
      "electricity bill",
      "power cut",
      "electric bill",
      "bijli bill",
      "बिजली बिल",
      "बिजली काट",
      "बिजली कनेक्शन"
    ],
    "explanation": "नकली बकाया बिल या बिजली काटने का डर दिखाकर भुगतान करवाया जा सकता है।",
    "steps": [
      "अनजान नंबर या लिंक से भुगतान न करें।",
      "बिजली कंपनी की आधिकारिक सेवा में बिल जाँचें।",
      "किसी को फोन का नियंत्रण न दें।"
    ],
    "sources": [
      "i4c",
      "rbi"
    ],
    "route": "message"
  },
  {
    "id": "courier",
    "title": "कूरियर / पार्सल की धमकी",
    "aliases": [
      "courier",
      "parcel",
      "customs",
      "fedex",
      "illegal parcel",
      "कूरियर",
      "पार्सल",
      "कस्टम"
    ],
    "explanation": "पार्सल में गैरकानूनी सामान होने का डर दिखाकर पैसे या वीडियो कॉल की माँग की जा सकती है।",
    "steps": [
      "कॉल काटें और पैसे न भेजें।",
      "कूरियर की आधिकारिक सेवा से खुद पुष्टि करें।",
      "पुलिस की धमकी हो तो स्थानीय पुलिस से बात करें।"
    ],
    "sources": [
      "arrest",
      "i4c"
    ],
    "route": "arrest"
  },
  {
    "id": "customer-care",
    "title": "नकली ग्राहक सेवा नंबर",
    "aliases": [
      "customer care",
      "helpline",
      "refund support",
      "support number",
      "कस्टमर केयर",
      "हेल्पलाइन",
      "ग्राहक सेवा",
      "रिफंड नंबर"
    ],
    "explanation": "खोज में मिला नकली सहायता नंबर रिफंड या शिकायत के बहाने जानकारी माँग सकता है।",
    "steps": [
      "कंपनी की असली ऐप या वेबसाइट से नंबर लें।",
      "OTP या स्क्रीन शेयरिंग न दें।",
      "अनजान भुगतान अनुरोध न स्वीकारें।"
    ],
    "sources": [
      "remote",
      "i4c"
    ],
    "route": "call"
  },
  {
    "id": "sim-block",
    "title": "SIM बंद / TRAI की धमकी",
    "aliases": [
      "sim block",
      "sim deactivate",
      "trai",
      "dot",
      "mobile number block",
      "सिम बंद",
      "ट्राई",
      "मोबाइल नंबर बंद",
      "सिम कट"
    ],
    "explanation": "नकली दूरसंचार अधिकारी मोबाइल नंबर बंद करने या कानूनी कार्रवाई की धमकी दे सकते हैं।",
    "steps": [
      "कॉल काटें; माँगी गई जानकारी न दें।",
      "अपने मोबाइल ऑपरेटर से खुद जाँचें।",
      "किसी के कहने पर पैसे न भेजें।"
    ],
    "sources": [
      "telecom"
    ],
    "route": "call"
  },
  {
    "id": "sim-swap",
    "title": "SIM बदलना या फोन का नेटवर्क गायब",
    "aliases": [
      "sim swap",
      "sim replacement",
      "no signal",
      "network lost",
      "सिम स्वैप",
      "सिम बदल",
      "नेटवर्क गायब"
    ],
    "explanation": "बिना अनुमति SIM बदलने पर बैंक संदेश दूसरे व्यक्ति तक जा सकते हैं। नेटवर्क गायब होना अकेले इसका प्रमाण नहीं है।",
    "steps": [
      "दूसरे फोन से मोबाइल ऑपरेटर से संपर्क करें।",
      "बैंक से खाते की सुरक्षा जाँचें।",
      "OTP और निजी जानकारी साझा न करें।"
    ],
    "sources": [
      "crime",
      "payments"
    ],
    "route": "credential"
  },
  {
    "id": "call-forward",
    "title": "कॉल फॉरवर्डिंग",
    "aliases": [
      "call forwarding",
      "divert call",
      "call divert",
      "कॉल फॉरवर्ड",
      "कॉल डायवर्ट"
    ],
    "explanation": "किसी के निर्देश पर कॉल दूसरी जगह भेजने की सेटिंग चालू हो सकती है।",
    "steps": [
      "अनजान व्यक्ति के बताए कोड न डायल करें।",
      "मोबाइल ऑपरेटर से कॉल फॉरवर्डिंग की जाँच करवाएं।",
      "बैंक से खाते की सुरक्षा जाँचें।"
    ],
    "sources": [
      "forwarding",
      "payments"
    ],
    "route": "credential"
  },
  {
    "id": "family-voice",
    "title": "परिवार की नकली आवाज़ / आपात मदद",
    "aliases": [
      "voice clone",
      "deepfake",
      "family emergency",
      "relative money",
      "ai voice",
      "नकली आवाज",
      "आवाज़ की नकल",
      "परिवार पैसे",
      "बेटा पैसे",
      "रिश्तेदार"
    ],
    "explanation": "नकली आवाज़ या संदेश किसी अपने की परेशानी बताकर तुरंत पैसे माँग सकता है।",
    "steps": [
      "जाने-पहचाने पुराने नंबर पर खुद फोन करें।",
      "किसी दूसरे परिवारजन से पुष्टि करें।",
      "पुष्टि से पहले पैसा न भेजें।"
    ],
    "sources": [
      "deepfake"
    ],
    "route": "call"
  },
  {
    "id": "lottery",
    "title": "लॉटरी / इनाम / मुफ्त उपहार",
    "aliases": [
      "lottery",
      "prize",
      "reward",
      "cashback",
      "free gift",
      "lucky draw",
      "लॉटरी",
      "इनाम",
      "पुरस्कार",
      "मुफ्त उपहार",
      "कैशबैक",
      "रिवॉर्ड"
    ],
    "explanation": "इनाम या उपहार मिलने के बहाने शुल्क, कोड या संदिग्ध लिंक भेजा जा सकता है।",
    "steps": [
      "इनाम लेने के लिए शुल्क न दें।",
      "अनजान लिंक और QR से बचें।",
      "आयोजक की असली सेवा से जाँचें।"
    ],
    "sources": [
      "offers",
      "cert",
      "upi"
    ],
    "route": "message"
  },
  {
    "id": "loan",
    "title": "नकली लोन और क्रेडिट कार्ड ऑफर",
    "aliases": [
      "loan",
      "credit card",
      "instant loan",
      "loan app",
      "advance fee",
      "लोन",
      "कर्ज",
      "ऋण",
      "क्रेडिट कार्ड",
      "प्रोसेसिंग फीस"
    ],
    "explanation": "आसान ऋण का वादा करके पहले शुल्क या निजी जानकारी माँगी जा सकती है।",
    "steps": [
      "अनजान खाते में अग्रिम शुल्क न दें।",
      "ऋणदाता की आधिकारिक वेबसाइट से जाँचें।",
      "अनजान ऐप को संपर्क या संदेश की अनुमति न दें।"
    ],
    "sources": [
      "cert",
      "kyc"
    ],
    "route": "other"
  },
  {
    "id": "shopping",
    "title": "नकली ऑनलाइन दुकान / खरीदारी",
    "aliases": [
      "online shopping",
      "fake shop",
      "seller",
      "cheap deal",
      "shopping scam",
      "ऑनलाइन खरीदारी",
      "नकली दुकान",
      "सस्ता सामान",
      "ऑफर"
    ],
    "explanation": "नकली दुकान बहुत सस्ती कीमत दिखाकर भुगतान ले सकती है और सामान नहीं भेज सकती।",
    "steps": [
      "विक्रेता और वेबसाइट स्वतंत्र रूप से जाँचें।",
      "अनजान निजी खाते में भुगतान न करें।",
      "ऑर्डर और भुगतान के प्रमाण रखें।"
    ],
    "sources": [
      "cert",
      "rbi"
    ],
    "route": "other"
  },
  {
    "id": "marketplace",
    "title": "पुराना सामान बेचने के नाम पर धोखा",
    "aliases": [
      "olx",
      "marketplace",
      "buyer scam",
      "sell furniture",
      "army buyer",
      "सामान बेचना",
      "पुराना सामान",
      "खरीदार",
      "फौजी खरीदार"
    ],
    "explanation": "खरीदार बनकर पैसे भेजने का बहाना करके आपसे भुगतान करवाया जा सकता है।",
    "steps": [
      "रकम पाने के लिए UPI PIN न डालें।",
      "भुगतान अपनी ऐप में स्वयं जाँचें।",
      "अनजान व्यक्ति की पहचान पर भरोसा न करें।"
    ],
    "sources": [
      "upi",
      "i4c"
    ],
    "route": "other"
  },
  {
    "id": "matrimony",
    "title": "शादी / दोस्ती और निवेश का झाँसा",
    "aliases": [
      "matrimonial",
      "romance scam",
      "dating",
      "marriage",
      "love scam",
      "शादी",
      "दोस्ती",
      "मैट्रिमोनी",
      "प्रेम"
    ],
    "explanation": "नकली प्रोफाइल विश्वास बनाकर निवेश या आपात मदद के नाम पर पैसे माँग सकती है।",
    "steps": [
      "अनजान व्यक्ति को पैसे या निजी फोटो न दें।",
      "पहचान स्वतंत्र रूप से जाँचें।",
      "निवेश ऐप या लिंक पर भरोसा न करें।"
    ],
    "sources": [
      "i4c",
      "sebi"
    ],
    "route": "other"
  },
  {
    "id": "blackmail",
    "title": "निजी फोटो से ब्लैकमेल",
    "aliases": [
      "sextortion",
      "blackmail",
      "private photo",
      "video blackmail",
      "ब्लैकमेल",
      "निजी फोटो",
      "वीडियो धमकी"
    ],
    "explanation": "कोई निजी सामग्री फैलाने की धमकी देकर पैसे या और सामग्री माँग सकता है।",
    "steps": [
      "और पैसे या निजी सामग्री न भेजें।",
      "धमकी के प्रमाण सुरक्षित रखें और संपर्क बंद करें।",
      "भरोसेमंद व्यक्ति और साइबर पुलिस से मदद लें।"
    ],
    "sources": [
      "crime",
      "i4c"
    ],
    "route": "other"
  },
  {
    "id": "whatsapp-takeover",
    "title": "WhatsApp खाता चोरी",
    "aliases": [
      "whatsapp hack",
      "whatsapp web",
      "account takeover",
      "verification code",
      "व्हाट्सएप हैक",
      "व्हाट्सएप वेब",
      "खाता चोरी"
    ],
    "explanation": "लॉगिन कोड या लिंक्ड डिवाइस का दुरुपयोग करके खाते पर नियंत्रण लिया जा सकता है।",
    "steps": [
      "लॉगिन कोड साझा न करें।",
      "अपनी ऐप में लिंक्ड डिवाइस जाँचकर अनजान डिवाइस हटाएं।",
      "परिचित लोगों को अलग माध्यम से सावधान करें।"
    ],
    "sources": [
      "i4c",
      "payments"
    ],
    "route": "credential"
  },
  {
    "id": "e-challan",
    "title": "नकली ई-चालान / RTO संदेश",
    "aliases": [
      "e challan",
      "echallan",
      "traffic fine",
      "rto",
      "challan apk",
      "चालान",
      "ई चालान",
      "आरटीओ",
      "ट्रैफिक जुर्माना"
    ],
    "explanation": "जुर्माने का नकली संदेश भुगतान लिंक या हानिकारक ऐप भेज सकता है।",
    "steps": [
      "मैसेज से APK या लिंक न खोलें।",
      "सरकारी चालान सेवा खुद खोलकर जाँचें।",
      "ऐप इंस्टॉल की है तो इंटरनेट बंद करके मदद लें।"
    ],
    "sources": [
      "challan",
      "i4c"
    ],
    "route": "message"
  },
  {
    "id": "caller-id",
    "title": "नकली बैंक या सरकारी कॉलर पहचान",
    "aliases": [
      "caller id",
      "spoofing",
      "fake bank call",
      "government caller",
      "नकली कॉल",
      "कॉलर आईडी",
      "सरकारी कॉल",
      "बैंक का कॉल"
    ],
    "explanation": "फोन पर दिखने वाला नाम या नंबर नकली हो सकता है; वह पहचान का प्रमाण नहीं है।",
    "steps": [
      "फोन पर पैसे या निजी जानकारी न दें।",
      "कॉल काटकर आधिकारिक नंबर खुद खोजें।",
      "किसी अनजान लिंक या ऐप पर भरोसा न करें।"
    ],
    "sources": [
      "i4c",
      "rbi"
    ],
    "route": "call"
  },
  {
    "id": "tower",
    "title": "मोबाइल टावर लगाने का ऑफर",
    "aliases": [
      "mobile tower",
      "tower installation",
      "tower rent",
      "टावर",
      "मोबाइल टावर",
      "टावर किराया"
    ],
    "explanation": "टावर लगाने और किराया देने के नाम पर पहले शुल्क माँगा जा सकता है।",
    "steps": [
      "अनजान व्यक्ति को जमा राशि न दें।",
      "मोबाइल कंपनी से स्वतंत्र पुष्टि करें।",
      "सरकारी लोगो वाले पत्र को अकेले प्रमाण न मानें।"
    ],
    "sources": [
      "telecom"
    ],
    "route": "other"
  },
  {
    "id": "advance-fee",
    "title": "विरासत / बड़ी रकम का झाँसा",
    "aliases": [
      "inheritance",
      "advance fee",
      "foreign money",
      "business partnership",
      "विरासत",
      "विदेशी रकम",
      "बड़ी रकम",
      "पार्टनरशिप"
    ],
    "explanation": "बड़ी रकम मिलने का दावा करके उसे जारी करने के लिए शुल्क माँगा जा सकता है।",
    "steps": [
      "अग्रिम शुल्क न भेजें।",
      "प्रस्ताव की स्वतंत्र जाँच करें।",
      "गोपनीय बैंक विवरण साझा न करें।"
    ],
    "sources": [
      "i4c",
      "cert"
    ],
    "route": "other"
  }
];
export const FEATURED_GUIDES=['digital-arrest','bank-kyc','upi-qr','pension'] as const;
const byId=new Map(SCAM_GUIDES.map(g=>[g.id,g] as const));
export function getScamGuide(id:string):ScamGuide|undefined{return byId.get(id);}
function normalize(value:string){return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();}
const ignored=new Set(['scam','fraud','धोखा','धोखाधड़ी','का','की','के','से','है','में','और','the']);
const index=SCAM_GUIDES.map(guide=>({guide,keys:[guide.title,...guide.aliases].map(normalize)}));
// Search only public topic names/aliases; never infer a diagnosis from a match.
export function searchScamGuides(query:string):readonly ScamGuide[]{
  const normalized=normalize(query.slice(0,80));
  const tokens=normalized.split(/\s+/).filter(t=>t&&!ignored.has(t));
  if(!tokens.length)return normalized?[]:SCAM_GUIDES;
  return index.map(({guide,keys})=>{
    if(!tokens.every(t=>keys.some(k=>k.split(' ').some(word=>word.startsWith(t)))))return {guide,score:0};
    return {guide,score:keys.some(k=>k===normalized)?3:keys.some(k=>k.includes(tokens.join(' ')))?2:1};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.guide);
}

// Incident discovery is conservative and entirely local. Unlike search, require
// a complete distinctive alias in context; ambiguous matches must abstain.
// The returned topic is education only, not a verdict or a confirmed fact.
const distinctiveSingle=new Set(['kyc','केवाईसी','anydesk','teamviewer','deepfake','sextortion','simswap','फिशिंग','मैट्रिमोनी','फॉरवर्डिंग','पेंशन','echallan','olx']);
export function matchScamGuide(description:string):ScamGuide|undefined{
  const text=' '+normalize(description.slice(0,4000))+' ';
  const hits=index.filter(({keys})=>keys.some(key=>key&&(key.includes(' ')||distinctiveSingle.has(key))&&text.includes(' '+key+' ')));
  return hits.length===1?hits[0]!.guide:undefined;
}
