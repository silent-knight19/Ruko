// Public category-only web research. Never accept a transcript, query or URL from the client.
export const RESEARCH_TOPICS=['national','bank-kyc','digital-arrest','investment','phishing','customer-care','telecom','family-voice','job'] as const;
export type ResearchTopic=typeof RESEARCH_TOPICS[number];
export const TOPIC_LABEL:Record<ResearchTopic,string>={national:'भारत में साइबर धोखाधड़ी','bank-kyc':'बैंक KYC और भुगतान','digital-arrest':'डिजिटल गिरफ्तारी',investment:'निवेश धोखाधड़ी',phishing:'संदिग्ध लिंक','customer-care':'नकली ग्राहक सेवा',telecom:'दूरसंचार धोखाधड़ी','family-voice':'रिश्तेदार की नकली पहचान',job:'नकली नौकरी'};
export interface PublicArticle {readonly id:string;readonly title:string;readonly published:string;readonly url:string;readonly metrics:readonly {year:number;complaints:number;reportedCrore:number}[]}
export interface PublicResearch {readonly topic:ResearchTopic;readonly checkedAt:number;readonly articles:readonly PublicArticle[]}
export function isResearchTopic(t:unknown):t is ResearchTopic{return typeof t==='string'&&RESEARCH_TOPICS.some(x=>x===t);}
export const pibUrl=(id:string)=>'https://www.pib.gov.in/PressReleasePage.aspx?PRID='+id+'&lang=1&reg=3';
export function parseResearch(value:unknown,topic:ResearchTopic):PublicResearch|null{
  if(!value||typeof value!=='object')return null;
  const v=value as Partial<PublicResearch>;
  if(v.topic!==topic||!Number.isSafeInteger(v.checkedAt)||v.checkedAt!<=0||v.checkedAt!>Date.now()+60000||!Array.isArray(v.articles)||v.articles.length<1||v.articles.length>4)return null;
  for(const a of v.articles){
    if(!a||typeof a.id!=='string'||!/^\d{7}$/.test(a.id)||a.url!==pibUrl(a.id)||typeof a.title!=='string'||a.title.length<4||a.title.length>240||/[<>\p{Cc}\p{Cf}]/u.test(a.title)||typeof a.published!=='string'||!/^\d{2} [A-Z]{3} \d{4}$/.test(a.published)||!Array.isArray(a.metrics)||a.metrics.length>10)return null;
    for(const m of a.metrics)if(!m||!Number.isInteger(m.year)||m.year<2021||m.year>2100||!Number.isSafeInteger(m.complaints)||m.complaints<0||!Number.isFinite(m.reportedCrore)||m.reportedCrore<0)return null;
  }
  return v as PublicResearch;
}
