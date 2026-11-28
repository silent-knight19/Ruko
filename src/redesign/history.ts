import type { ResearchTopic } from '../content/public-research';
export interface PublicFact {readonly label:string;readonly detail:string;readonly source:string;readonly published:string;readonly url:string}
const dot='https://www.pib.gov.in/PressReleasePage.aspx?PRID=2223779&lang=1&reg=3';
const counts:Partial<Record<ResearchTopic,[string,string]>>={
  'bank-kyc':['बैंक / बिजली / गैस / बीमा KYC और भुगतान','1,06,483'],
  'digital-arrest':['पुलिस, CBI, कस्टम, आधार, RBI आदि की नकली पहचान','54,639'],
  investment:['निवेश, शेयर बाजार और ट्रेडिंग','29,140'],
  phishing:['संदिग्ध लिंक या वेबसाइट','19,418'],
  'customer-care':['नकली ग्राहक सेवा','60,985'],
  telecom:['DoT या TRAI की नकली पहचान','15,595'],
  'family-voice':['रिश्तेदार या दोस्त की नकली पहचान','19,564'],
  job:['नौकरी, लॉटरी, उपहार या लोन ऑफर','58,560'],
};
export function historicalFacts(topic:ResearchTopic|'other'):readonly PublicFact[]{
  const facts:PublicFact[]=[];
  const count=topic==='other'?undefined:counts[topic];
  if(count)facts.push({label:'मिलती-जुलती रिपोर्ट — '+count[0],detail:'2025 में चक्षु पर '+count[1]+' संदिग्ध संपर्क रिपोर्ट हुए। यह व्यापक श्रेणी है, ठगे गए लोगों की संख्या नहीं।',source:'दूरसंचार विभाग / PIB',published:'5 फरवरी 2026',url:dot});
  if(topic==='digital-arrest')facts.push({label:'दर्ज मामला — डिजिटल गिरफ्तारी',detail:'CBI के अनुसार एक वरिष्ठ नागरिक से धमकी देकर ₹25.65 लाख ट्रांसफर करवाए गए। जाँच के दौरान सक्षम अदालत के आदेश से ₹2.65 लाख की वापसी करवाई गई। यह आंशिक वापसी थी, सभी मामलों की संभावना नहीं।',source:'CBI / PIB',published:'2 जुलाई 2026',url:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2280197&lang=2&reg=48'});
  facts.push({label:'भारत — सभी वित्तीय साइबर धोखाधड़ी',detail:'2025 में NCRP पर 24,02,579 वित्तीय धोखाधड़ी शिकायतें और ₹22,495 करोड़ की रिपोर्ट की गई राशि। इस विशेष प्रकार की घटना का आँकड़ा नहीं।',source:'गृह मंत्रालय / PIB',published:'11 फरवरी 2026',url:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2226441&lang=1&reg=1'});
  facts.push({label:'रिपोर्ट करने के बाद सहायता',detail:'30 जून 2026 तक CFCFRMS के अनुसार 32.80 लाख से अधिक शिकायतों में ₹11,158 करोड़ से अधिक बचाए गए। अलग अवधि, वित्त वर्ष 2023–24 से 2025–26 में ₹206 करोड़ से अधिक वापस किए गए। बैंक समन्वय, शिकायत प्रक्रिया और धन वापसी में मदद का प्रावधान है। बचाई गई राशि और लौटाई गई राशि अलग हैं।',source:'गृह मंत्रालय / PIB',published:'22 जुलाई 2026',url:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287674&lang=1&reg=1'});
  return facts;
}
export const HISTORY_LIMIT='इस घटना जैसे सभी पीड़ितों की सटीक संख्या, सफलता दर और भविष्य की संभावना उपलब्ध स्रोतों से तय नहीं होती। शिकायत, व्यक्ति, बचाई गई राशि और वापस की गई राशि अलग हैं। पैसे लौटने की गारंटी नहीं है।';
