import { exactObject, isMember, safeText } from '../ai/contract';
import { RESEARCH_TOPICS } from '../content/public-research';
import type { ResearchTopic } from '../content/public-research';
import type { Risk } from '../domain/types';
const RISKS=['VERY_LIKELY_SCAM','POSSIBLY_SCAM','UNCLEAR'] as const;
export const PREVENTION_IDS=['stop-call','no-payment','no-bank-secret','verify-independently','family-share'] as const;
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
}
const str=(max:number)=>({type:'string',maxLength:max});
const list=(max:number)=>({type:'array',maxItems:max,items:str(300)});
export const REPORT_SCHEMA={
  type:'object',additionalProperties:false,
  required:['verdict','topic','summary','explanation','evidence','alternatives','uncertainties','forecast','prevention','clarification'],
  properties:{
    verdict:{type:'string',enum:RISKS},topic:{type:'string',enum:TOPICS},
    summary:str(300),explanation:str(1200),forecast:str(600),clarification:str(300),
    evidence:{type:'array',maxItems:6,items:{type:'object',additionalProperties:false,required:['quote','meaning'],properties:{quote:str(300),meaning:str(400)}}},
    alternatives:list(4),uncertainties:list(4),
    prevention:{type:'array',maxItems:5,items:{type:'string',enum:PREVENTION_IDS}},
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
  const {verdict,topic,summary,explanation,evidence,alternatives,uncertainties,forecast,prevention,clarification}=value;
  if(!isMember(RISKS,verdict)||!isMember(TOPICS,topic)||!prose(summary,300)||!prose(explanation,1200)||!prose(forecast,600)||!prose(clarification,300,true)||!strings(alternatives,4)||!strings(uncertainties,4))return null;
  if(!Array.isArray(evidence)||evidence.length>6||!Array.isArray(prevention)||prevention.length>5)return null;
  const verified:{quote:string;meaning:string}[]=[];
  for(const item of evidence){
    if(!exactObject(item,['quote','meaning'])||!safeText(item.quote,300)||!narrative.includes(item.quote)||!prose(item.meaning,400))return null;
    verified.push({quote:item.quote,meaning:item.meaning});
  }
  if(verdict!=='UNCLEAR'&&!verified.length)return null;
  const actions:PreventionId[]=[];
  for(const id of prevention){if(!isMember(PREVENTION_IDS,id)||actions.includes(id))return null;actions.push(id);}
  return {verdict,topic,summary,explanation,evidence:verified,alternatives,uncertainties,forecast,prevention:actions,clarification};
}
