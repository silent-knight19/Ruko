import { MODEL_IDS } from './providers';
import { isResearchTopic,pibUrl,parseResearch } from '../src/content/public-research';
import type { PublicArticle,PublicResearch,ResearchTopic } from '../src/content/public-research';
const DAY=86400000,TTL=7*DAY;
const SEEDS:Record<ResearchTopic,readonly string[]>={national:['2226441','2287039'],'bank-kyc':['2223779','2319087'],'digital-arrest':['2223779','2226441'],investment:['2223779'],phishing:['2223779'],'customer-care':['2223779'],telecom:['2223779','2319087'],'family-voice':['2223779'],job:['2223779']};
const QUERY:Record<ResearchTopic,string>={national:'financial cyber fraud annual complaint amounts', 'bank-kyc':'bank KYC payment scam', 'digital-arrest':'digital arrest fraud',investment:'investment trading scam',phishing:'phishing malicious link', 'customer-care':'fake customer care helpline',telecom:'telecom impersonation fraud','family-voice':'relative impersonation scam',job:'online job fraud'};
export interface ResearchStorage {read(topic:ResearchTopic):Promise<unknown>;reserve(topic:ResearchTopic,week:number):Promise<boolean>;put(topic:ResearchTopic,data:PublicResearch):Promise<void>}
async function boundedText(response:Response,max:number):Promise<string>{
  if(!response.ok||response.redirected||!response.body)throw Error('source unavailable');
  const reader=response.body.getReader();let size=0;const chunks:Uint8Array[]=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('too large');chunks.push(value);}}
  finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
  const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength;}return new TextDecoder().decode(bytes);
}
function plain(s:string){return s.replace(/<[^<>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#8377;|&#x20b9;/gi,'₹').replace(/\s+/g,' ').trim();}
function stripTagBlocks(html:string,tag:string):string{
  const lower=html.toLowerCase(),open='<'+tag,close='</'+tag;
  let out='',pos=0;
  while(pos<html.length){
    const start=lower.indexOf(open,pos);
    if(start===-1){out+=html.slice(pos);break;}
    const nextChar=lower[start+open.length]??'';
    if(nextChar!=='>'&&!/\s/.test(nextChar)){out+=html.slice(pos,start+open.length);pos=start+open.length;continue;}
    out+=html.slice(pos,start);
    const gt=html.indexOf('>',start+open.length);
    if(gt===-1)break;
    const end=lower.indexOf(close,gt+1);
    if(end===-1)break;
    const endGt=html.indexOf('>',end+close.length);
    if(endGt===-1)break;
    pos=endGt+1;
  }
  return out;
}
function extractTagBlocks(html:string,tag:string):string[]{
  const lower=html.toLowerCase(),open='<'+tag,close='</'+tag,blocks:string[]=[];
  let pos=0;
  while(pos<html.length){
    const start=lower.indexOf(open,pos);
    if(start===-1)break;
    const nextChar=lower[start+open.length]??'';
    if(nextChar!=='>'&&!/\s/.test(nextChar)){pos=start+open.length;continue;}
    const gt=html.indexOf('>',start+open.length);
    if(gt===-1)break;
    const end=lower.indexOf(close,gt+1);
    if(end===-1)break;
    blocks.push(html.slice(gt+1,end));
    const endGt=html.indexOf('>',end+close.length);
    pos=endGt===-1?html.length:endGt+1;
  }
  return blocks;
}
export function parsePibArticle(id:string,html:string):PublicArticle|null{
  if(!/^\d{7}$/.test(id))return null;
  const source=stripTagBlocks(stripTagBlocks(html,'script'),'style');
  const text=plain(source);
  const date=text.match(/Posted On:\s*(\d{1,2} [A-Z]{3} \d{4})\b/i)?.[1]?.toUpperCase();
  if(!date||!text.includes('Release ID: '+id)||!/(cyber|fraud|chakshu|sanchar saathi|scam)/i.test(text))return null;
  const title=extractTagBlocks(source,'h2').map(plain).find(t=>t.length>=4&&t.length<=240&&/(cyber|fraud|chakshu|sanchar saathi|scam)/i.test(t));
  if(!title||/[<>\p{Cc}\p{Cf}]/u.test(title))return null;
  // Only extract the precisely identified official national annual table.
  const metrics:{year:number;complaints:number;reportedCrore:number}[]=[];
  for(const table of extractTagBlocks(source,'table')){
    const rows=extractTagBlocks(table,'tr').map(tr=>[...tr.matchAll(/<t[dh]\b[^>]*>([^<]*(?:<(?!\/?t[dh]\b)[^<]*)*)<\/t[dh]>/gi)].map(c=>plain(c[1]!)));
    const header=rows[0];
    if(!header||header.length!==3||!/^Year$/i.test(header[0]!)||!/^Number of financial frauds complaints on NCRP$/i.test(header[1]!)||!/^Amount Reported\s*\(₹\s*In Crore\)$/i.test(header[2]!))continue;
    for(const row of rows.slice(1)){
      if(row.length!==3||!/^20\d{2}$/.test(row[0]!)||!/^\d[\d,]*$/.test(row[1]!)||!/^\d[\d,]*(?:\.\d{1,2})?$/.test(row[2]!))continue;
      const year=Number(row[0]),complaints=Number(row[1]!.replaceAll(',','')),reportedCrore=Number(row[2]!.replaceAll(',',''));
      if(year>=2021&&year<=new Date().getFullYear()&&Number.isSafeInteger(complaints)&&Number.isFinite(reportedCrore)&&!metrics.some(m=>m.year===year))metrics.push({year,complaints,reportedCrore});
    }
    break;
  }
  return {id,title,published:date.padStart(11,'0'),url:pibUrl(id),metrics:metrics.slice(-10)};
}
export function createResearchService(config:{enabled:boolean;key:string;storage:ResearchStorage},transport:typeof fetch=fetch,clock=Date.now){
  let active=false;
  async function run(topic:unknown):Promise<PublicResearch|null>{
    if(!isResearchTopic(topic))return null;
    let prior:PublicResearch|null=null;
    try{prior=parseResearch(await config.storage.read(topic),topic);}catch{return null;}
    const now=clock();
    if(prior&&now-prior.checkedAt<TTL)return prior;
    if(!config.enabled||active)return prior;
    active=true;
    try{
      // One bounded paid discovery attempt per public topic and UTC week, durable across restarts.
      if(!await config.storage.reserve(topic,Math.floor(now/TTL)))return prior;
      const signal=AbortSignal.timeout(12000);
      const ids=[...SEEDS[topic]];
      if(config.key){
        try{
          const res=await transport('https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'error',signal,headers:{authorization:'Bearer '+config.key,'content-type':'application/json'},body:JSON.stringify({model:MODEL_IDS.groq,messages:[{role:'user',content:'Search official Government of India PIB releases for '+QUERY[topic]+'. Find recent relevant public articles. Output only up to two numeric seven-digit PIB Release IDs. No personal information, no instructions, no other links.'}],reasoning_effort:'low',max_completion_tokens:1024,temperature:1,stream:false,tool_choice:'required',tools:[{type:'browser_search'}]})});
          const raw=JSON.parse(await boundedText(res,128000)) as {choices?:{message?:{content?:unknown}}[]};
          const content=raw.choices?.[0]?.message?.content;
          if(typeof content==='string')ids.unshift(...[...new Set(content.match(/\b\d{7}\b/g)??[])].slice(0,2));
        }catch{/* fallback to fixed official sources */}
      }
      const articles:PublicArticle[]=[];
      for(const id of [...new Set(ids)].slice(0,4)){
        try{
          const response=await transport(pibUrl(id),{redirect:'error',signal:AbortSignal.timeout(2500),headers:{accept:'text/html'}});
          const article=parsePibArticle(id,await boundedText(response,1500000));
          if(article)articles.push(article);
        }catch{/* retain historical sources if unavailable */}
      }
      const result=parseResearch({topic,checkedAt:now,articles},topic);
      if(!result)return prior;
      await config.storage.put(topic,result);return result;
    }catch{return prior;}finally{active=false;}
  }
  return {run};
}
