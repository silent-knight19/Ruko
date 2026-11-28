import { exactObject, isMember, safeText } from '../ai/contract';
import { RESEARCH_TOPICS } from '../content/public-research';
import type { ResearchTopic } from '../content/public-research';
import type { Risk,HarmKind } from '../domain/types';
const RISKS=['VERY_LIKELY_SCAM','POSSIBLY_SCAM','UNCLEAR'] as const;
export const PREVENTION_IDS=['stop-call','no-payment','no-bank-secret','verify-independently','family-share','avoid-link','avoid-app','stop-screen-share','verify-order','verify-police','verify-family','avoid-receive-pin','avoid-forwarding','avoid-investment-pressure','verify-employer','preserve-evidence','secure-bank'] as const;
export const PREVENTION_COPY:Record<PreventionId,string>={
  'stop-call':'संदिग्ध कॉल बंद करें।',
  'no-payment':'दबाव में पैसे या फीस न भेजें।',
  'no-bank-secret':'बैंक का OTP, PIN या पासवर्ड किसी को न बताएं।',
  'verify-independently':'कॉल करने वाले के नंबर के बजाय संबंधित संस्था का आधिकारिक संपर्क खुद खोजकर पुष्टि करें।',
  'family-share':'किसी भरोसेमंद व्यक्ति से बात करें।',
  'avoid-link':'कॉल या मैसेज में दिया संदिग्ध लिंक न खोलें। आधिकारिक ऐप या वेबसाइट खुद खोलें।',
  'avoid-app':'अनजान व्यक्ति के कहने पर ऐप या APK न लगाएं।',
  'stop-screen-share':'संदिग्ध स्क्रीन शेयर या रिमोट एक्सेस बंद करें।',
  'verify-order':'अपनी आधिकारिक खरीदारी ऐप में ऑर्डर की स्थिति और डिलीवरी कोड का उद्देश्य जाँचें।',
  'verify-police':'कॉल काटकर संबंधित पुलिस या विभाग के आधिकारिक कार्यालय से खुद संपर्क करें।',
  'verify-family':'परिवार के व्यक्ति से उनके पहले से ज्ञात नंबर पर स्वतंत्र रूप से बात करें।',
  'avoid-receive-pin':'पैसे पाने के नाम पर अनजान भुगतान अनुरोध मंजूर न करें या UPI PIN न डालें।',
  'avoid-forwarding':'कॉल करने वाले के बताए कोड न डायल करें। अपने मोबाइल सेवा प्रदाता से खुद जाँचें।',
  'avoid-investment-pressure':'दबाव में निवेश न करें; निवेश संस्था और पंजीकरण की जानकारी आधिकारिक माध्यम से जाँचें।',
  'verify-employer':'नौकरी की पेशकश कंपनी के आधिकारिक भर्ती माध्यम से जाँचें। अज्ञात व्यक्ति को अग्रिम शुल्क न दें।',
  'preserve-evidence':'संदेश, रसीद और घटना का समय इस ऐप के बाहर सुरक्षित रखें।',
  'secure-bank':'अगर बैंक की जानकारी दी है या अनजान भुगतान हुआ है, तो बैंक से उसके आधिकारिक माध्यम पर तुरंत मदद लें।',
};
const HARM_KINDS=['loss','credential','device','forwarding'] as const;
const HARM_STATES=['reported','uncertain'] as const;
export type PreventionId=typeof PREVENTION_IDS[number];
const TOPICS=[...RESEARCH_TOPICS,'other'] as const;
export interface InvestigationReport {
  readonly verdict:Risk;
  readonly topic:ResearchTopic|'other';
  readonly summary:string;
  readonly explanation:string;
  readonly evidence:readonly {quote:string;meaning:string}[];
  readonly alternatives:readonly string[];
  readonly uncertainties:readonly string[];
  readonly forecast:string;
  readonly prevention:readonly PreventionId[];
  readonly clarification:string;
  readonly harm:readonly {kind:HarmKind;status:'reported'|'uncertain';quote:string}[];
}
const str=(max:number)=>({type:'string',maxLength:max});
const list=(max:number)=>({type:'array',maxItems:max,items:str(300)});
export const REPORT_SCHEMA={
  type:'object',additionalProperties:false,
  required:['verdict','topic','summary','explanation','evidence','alternatives','uncertainties','forecast','prevention','clarification','harm'],
  properties:{
    verdict:{type:'string',enum:RISKS},topic:{type:'string',enum:TOPICS},
    summary:str(300),explanation:str(1200),forecast:str(600),clarification:str(300),
    evidence:{type:'array',maxItems:6,items:{type:'object',additionalProperties:false,required:['quote','meaning'],properties:{quote:str(300),meaning:str(400)}}},
    alternatives:list(4),uncertainties:list(4),
    prevention:{type:'array',maxItems:6,items:{type:'string',enum:PREVENTION_IDS}},
    harm:{type:'array',maxItems:4,items:{type:'object',additionalProperties:false,required:['kind','status','quote'],properties:{kind:{type:'string',enum:HARM_KINDS},status:{type:'string',enum:HARM_STATES},quote:str(300)}}},
  },
} as const;
// Model prose cannot supply phone numbers, statistics, URLs or contact destinations.
// Historical quantitative claims are rendered from separately reviewed public records.
function prose(value:unknown,max:number,empty=false):value is string{
  return (empty&&value==='')||(safeText(value,max)&&!/[^\p{L}\p{M}\p{P}\p{Zs}]/u.test(value)&&!/(?:https?|www\.|[\w-]+\.(?:com|in|org|net)\b|@)/iu.test(value));
}
function strings(value:unknown,max:number):value is string[]{
  return Array.isArray(value)&&value.length<=max&&value.every(x=>prose(x,300));
}
export function validateReport(value:unknown,narrative:string):InvestigationReport|null{
  if(!exactObject(value,REPORT_SCHEMA.required))return null;
  const {verdict,topic,summary,explanation,evidence,alternatives,uncertainties,forecast,prevention,clarification,harm}=value;
  if(!isMember(RISKS,verdict)||!isMember(TOPICS,topic)||!prose(summary,300)||!prose(explanation,1200)||!prose(forecast,600)||!prose(clarification,300,true)||!strings(alternatives,4)||!strings(uncertainties,4))return null;
  if(!Array.isArray(evidence)||evidence.length>6||!Array.isArray(prevention)||prevention.length>6||!Array.isArray(harm)||harm.length>4)return null;
  const verified:{quote:string;meaning:string}[]=[];
  for(const item of evidence){
    if(!exactObject(item,['quote','meaning'])||!safeText(item.quote,300)||!narrative.includes(item.quote)||!prose(item.meaning,400))return null;
    verified.push({quote:item.quote,meaning:item.meaning});
  }
  if(verdict!=='UNCLEAR'&&!verified.length)return null;
  const actions:PreventionId[]=[];
  for(const id of prevention){if(!isMember(PREVENTION_IDS,id)||actions.includes(id))return null;actions.push(id);}
  const hints:InvestigationReport['harm'][number][]=[];
  for(const hint of harm){
    if(!exactObject(hint,['kind','status','quote'])||!isMember(HARM_KINDS,hint.kind)||!isMember(HARM_STATES,hint.status)||!safeText(hint.quote,300)||!narrative.includes(hint.quote)||hints.some(h=>h.kind===hint.kind))return null;
    hints.push({kind:hint.kind,status:hint.status,quote:hint.quote});
  }
  return {verdict,topic,summary,explanation,evidence:verified,alternatives,uncertainties,forecast,prevention:actions,clarification,harm:hints};
}
