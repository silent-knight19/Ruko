/** Provider-neutral protocol. No browser key, URL or free-form model advice. */
export const BEHAVIORS=['SUSPICIOUS_LINK_REQUEST','BANK_SECRET_REQUEST','PAYMENT_REQUEST','PIN_TO_RECEIVE','REMOTE_APP_REQUEST','FORWARDING_REQUEST','REMOTE_ARREST_CLAIM','COERCIVE_THREAT','DIRECTED_SECRECY','FORCED_VIDEO','OTHER_MANIPULATION'] as const;
export const ACTORS=['CALLER','USER','THIRD_PARTY','UNKNOWN'] as const;
export const ASSERTIONS=['AFFIRMED_REQUEST','NEGATED','PROTECTIVE','QUOTED_EDUCATIONAL','UNCLEAR'] as const;
export const PROVIDERS=['groq','gemini'] as const;
export type Provider=typeof PROVIDERS[number];
export type Behavior=typeof BEHAVIORS[number];
export interface ApprovedClause {readonly id:string;readonly text:string}
export interface ContextCandidate {readonly clauseId:string;readonly quote:string;readonly behavior:Behavior;readonly actor:typeof ACTORS[number];readonly assertion:typeof ASSERTIONS[number]}
export interface ContextExtraction {readonly version:'1';readonly candidates:readonly ContextCandidate[]}
export const MAX_CONTEXT_BYTES=8192;
export const MAX_CLAUSES=8;
export const MAX_CLAUSE_POINTS=1200;
export const MAX_TOTAL_POINTS=1800;
export const MAX_CANDIDATES=4;
export const MAX_QUOTE_POINTS=160;
export function exactObject(value:unknown,keys:readonly string[]):value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&
    (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)&&
    Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
}
export const points=(s:string)=>Array.from(s).length;
export const utf8=(s:string)=>new TextEncoder().encode(s).length;
export function safeText(s:unknown,max:number):s is string {
  return typeof s==='string'&&s.trim()===s&&s.length>0&&points(s)<=max&&
    !/[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(s);
}
export function isMember<T extends string>(values:readonly T[],v:unknown):v is T{
  return typeof v==='string'&&values.some(x=>x===v);
}
export function parseExtraction(value:unknown,clauses:readonly ApprovedClause[]):ContextExtraction|null{
  if(!exactObject(value,['version','candidates'])||value.version!=='1'||!Array.isArray(value.candidates)||value.candidates.length>MAX_CANDIDATES)return null;
  const candidates:ContextCandidate[]=[];
  const seen=new Set<string>();
  for(const raw of value.candidates){
    if(!exactObject(raw,['clauseId','quote','behavior','actor','assertion']))return null;
    const {clauseId,quote,behavior,actor,assertion}=raw;
    if(typeof clauseId!=='string'||!safeText(quote,MAX_QUOTE_POINTS)||!isMember(BEHAVIORS,behavior)||!isMember(ACTORS,actor)||!isMember(ASSERTIONS,assertion))return null;
    const clause=clauses.find(c=>c.id===clauseId);
    if(!clause||!clause.text.includes(quote))return null;
    const key=JSON.stringify([clauseId,quote,behavior,actor,assertion]);
    if(seen.has(key))return null;
    seen.add(key);candidates.push({clauseId,quote,behavior,actor,assertion});
  }
  return {version:'1',candidates};
}
export function parseExtractionJson(raw:string,clauses:readonly ApprovedClause[]):ContextExtraction|null{
  if(utf8(raw)>MAX_CONTEXT_BYTES)return null;
  try{return parseExtraction(JSON.parse(raw) as unknown,clauses);}catch{return null;}
}
/** Schema is a provider hint; parseExtraction is the authority. */
export const CONTEXT_SCHEMA={
  type:'object',additionalProperties:false,required:['version','candidates'],
  properties:{version:{type:'string',enum:['1']},candidates:{type:'array',maxItems:MAX_CANDIDATES,items:{
    type:'object',additionalProperties:false,required:['clauseId','quote','behavior','actor','assertion'],
    properties:{clauseId:{type:'string'},quote:{type:'string',minLength:1,maxLength:MAX_QUOTE_POINTS},
      behavior:{type:'string',enum:BEHAVIORS},actor:{type:'string',enum:ACTORS},assertion:{type:'string',enum:ASSERTIONS}}
  }}}
} as const;
