import type { AnalysisResult,Playbook,Indicator } from '../domain/types';
// Public historical snapshots, not estimates or input to the risk engine.
export const STATS_VERSION='2026-11-28.1';
export const STAT_SOURCES={
  i4c:{label:'गृह मंत्रालय / I4C — 11 फरवरी 2026',url:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2226441&lang=1&reg=1'},
  dot:{label:'दूरसंचार विभाग / चक्षु — 5 फरवरी 2026',url:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2223779&lang=2&reg=48'},
  arrest:{label:'गृह मंत्रालय — राज्यसभा प्रश्न 1505, 12 मार्च 2025',url:'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2025-pdfs/RS12032025/1505.pdf'},
  social:{label:'गृह मंत्रालय — लोकसभा प्रश्न 2944, 18 मार्च 2025',url:'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2025-pdfs/LS18032025/2944.pdf'},
} as const;
export const NATIONAL_SUSPECTED={year:2025,count:519662} as const;
export const NATIONAL_FINANCIAL=[
  {year:2023,complaints:1310357,reportedCrore:7465},
  {year:2024,complaints:1918835,reportedCrore:22848},
  {year:2025,complaints:2402579,reportedCrore:22495},
] as const;
type Source=keyof typeof STAT_SOURCES;
export interface TopicStat {readonly title:string;readonly year:number;readonly count:number;readonly countLabel:string;readonly source:Source;readonly defraudedCrore?:number}
const communication=(title:string,count:number):TopicStat=>({title,year:2025,count,countLabel:'चक्षु पर रिपोर्ट किए गए संदिग्ध संपर्क',source:'dot'});
export const TOPIC_STATS={
  arrest:{title:'डिजिटल गिरफ्तारी और संबंधित साइबर अपराध',year:2024,count:123672,countLabel:'NCRP पर रिपोर्ट हुई घटनाएँ',source:'arrest',defraudedCrore:1935.51},
  impersonation:communication('पुलिस, CBI, कस्टम, आधार, RBI आदि का रूप धारण करना',54639),
  kyc:communication('बैंक, बिजली, गैस, बीमा आदि से जुड़े KYC और भुगतान',106483),
  links:communication('संदिग्ध लिंक या वेबसाइट',19418),
  investment:communication('निवेश, शेयर बाजार और ट्रेडिंग',29140),
  customer:communication('नकली ग्राहक सेवा हेल्पलाइन',60985),
  telecom:communication('DoT या TRAI का रूप धारण करना',15595),
  relative:communication('रिश्तेदार या दोस्त का रूप धारण करना',19564),
  offers:communication('ऑनलाइन नौकरी, लॉटरी, उपहार और लोन ऑफर',58560),
  sextortion:communication('यौन सामग्री के नाम पर धमकी या वसूली (सेक्सटॉर्शन)',21189),
  job:{title:'ऑनलाइन नौकरी धोखाधड़ी',year:2024,count:10461,countLabel:'NCRP पर रिपोर्ट हुई घटनाएँ',source:'social'},
  matrimony:{title:'ऑनलाइन वैवाहिक धोखाधड़ी',year:2024,count:854,countLabel:'NCRP पर रिपोर्ट हुई घटनाएँ',source:'social'},
  phishing:{title:'ईमेल फिशिंग (सिर्फ ईमेल श्रेणी)',year:2024,count:2009,countLabel:'NCRP पर रिपोर्ट हुई घटनाएँ',source:'social'},
  profile:{title:'प्रोफाइल हैकिंग और पहचान की चोरी',year:2024,count:38295,countLabel:'NCRP पर रिपोर्ट हुई घटनाएँ',source:'social'},
} as const satisfies Record<string,TopicStat>;
type StatId=keyof typeof TOPIC_STATS;
const GUIDE_STATS:Readonly<Partial<Record<string,readonly StatId[]>>>={
  'digital-arrest':['arrest','impersonation'],'bank-kyc':['kyc'],'upi-qr':['kyc'],otp:['kyc'],phishing:['links','phishing'],
  investment:['investment'],job:['job','offers'],electricity:['kyc'],'customer-care':['customer'],'sim-block':['telecom'],
  'family-voice':['relative'],lottery:['offers'],loan:['offers'],matrimony:['matrimony'],blackmail:['sextortion'],
  'whatsapp-takeover':['profile'],
};
const PLAYBOOK_STATS:Readonly<Partial<Record<Playbook,readonly StatId[]>>>={
  DIGITAL_ARREST:['arrest','impersonation'],BANK_KYC:['kyc'],PAYMENT:['kyc'],
};
const INDICATOR_STATS:Readonly<Partial<Record<Indicator,readonly StatId[]>>>={
  'suspicious-link':['links'],'remote-arrest':['arrest','impersonation'],'bank-secret-demand':['kyc'],'pin-to-receive':['kyc'],
};
function collect(keys:readonly StatId[]):readonly TopicStat[]{return [...new Set(keys)].map(k=>TOPIC_STATS[k]);}
export function guideStatistics(id:string):readonly TopicStat[]{return collect(GUIDE_STATS[id]??[]);}
export function caseStatistics(a:AnalysisResult|null,confirmedLink=false):readonly TopicStat[]{
  // Topic mentions without positive risk must never trigger fear-based statistics.
  if(!a||a.risk==='UNCLEAR')return [];
  const keys=a.playbooks.flatMap(p=>PLAYBOOK_STATS[p]??[]);
  for(const e of a.evidence)keys.push(...(INDICATOR_STATS[e.indicator]??[]));
  if(confirmedLink)keys.push('links');
  return collect(keys);
}
export const formatIndia=(value:number)=>value.toLocaleString('en-IN',{maximumFractionDigits:2});
export const STAT_LIMIT='ये रिपोर्ट या शिकायतों की गिनती हैं, अलग-अलग लोगों या कुल कॉल की नहीं। सभी कॉल पाने वालों में कितने ठगे गए, इसका भरोसेमंद आँकड़ा इन स्रोतों में नहीं है। अलग श्रेणियों की संख्या जोड़कर या भाग देकर ठगी की संभावना नहीं निकाली जा सकती।';
export function statsSummary(a:AnalysisResult|null,confirmedLink=false):string[]{
  const n=NATIONAL_FINANCIAL[2];
  const rows=caseStatistics(a,confirmedLink);
  return [
    'भारत में वित्तीय साइबर धोखाधड़ी ('+n.year+'): '+formatIndia(n.complaints)+' शिकायतें; ₹'+formatIndia(n.reportedCrore)+' करोड़ रिपोर्ट की गई राशि। सभी प्रकार की वित्तीय धोखाधड़ी का आँकड़ा है, इस घटना का नहीं।',
    'स्रोत: '+STAT_SOURCES.i4c.label+' — '+STAT_SOURCES.i4c.url,
    ...rows.flatMap(s=>[s.title+' ('+s.year+'): '+formatIndia(s.count)+' '+s.countLabel+(s.defraudedCrore===undefined?'। इस श्रेणी की सालाना ठगी की राशि यहाँ उपलब्ध नहीं है।':'; ₹'+formatIndia(s.defraudedCrore)+' करोड़ ठगी की रिपोर्ट।'),'स्रोत: '+STAT_SOURCES[s.source].label+' — '+STAT_SOURCES[s.source].url]),
    'चक्षु ('+NATIONAL_SUSPECTED.year+'): '+formatIndia(NATIONAL_SUSPECTED.count)+' संदिग्ध संपर्क की रिपोर्ट (सभी श्रेणियाँ; वास्तविक नुकसान के मामले नहीं)। स्रोत: '+STAT_SOURCES.dot.label+' — '+STAT_SOURCES.dot.url,
    STAT_LIMIT,
  ];
}
