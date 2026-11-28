import { parseExtraction } from './contract';
import type { ApprovedClause } from './contract';
import { analyze } from '../domain/analyze';
import { sanitize } from '../domain/sanitize';
import { validateApprovedClauses } from './privacy';
import { LINK_ADVICE } from '../content/hindi';
import type { AnalysisResult,QuestionAnswer,Risk } from '../domain/types';

export const LINK_TEMPLATE=LINK_ADVICE;
export const LINK_QUESTION='क्या कॉल करने वाले ने आपको भेजा हुआ लिंक खोलने को कहा था?';
export type ContextDecision=Readonly<{risk:Risk;template:'LINK'|null;question:'link-request'|null;confirmedFact:'link-request'|null}>;
/** Separate context result, never a mutation of local harm, evidence or actions.
 * Caller must bind this to the exact approved snapshot and incident revision.
 * Only one novel proposition (link request) is supported in v1.
 */
export function mergeContext(local:AnalysisResult,raw:unknown,clauses:readonly ApprovedClause[],gate:{urgent:boolean;questionUsed:boolean},answer?:QuestionAnswer):ContextDecision{
  const base:ContextDecision={risk:local.risk,template:null,question:null,confirmedFact:null};
  if(gate.urgent||local.risk==='VERY_LIKELY_SCAM')return base;
  const approved=validateApprovedClauses(clauses);
  if(!approved)return base;
  const valid=parseExtraction(raw,approved);
  if(!valid)return base;
  const links=valid.candidates.filter(c=>c.behavior==='SUSPICIOUS_LINK_REQUEST'&&c.actor==='CALLER'&&c.assertion==='AFFIRMED_REQUEST');
  if(links.length===0)return base;
  // Conflicting semantic labels within one clause are not actionable.
  if(links.some(link=>valid.candidates.some(c=>c.clauseId===link.clauseId&&c.behavior===link.behavior&&(c.actor!==link.actor||c.assertion!==link.assertion))))return base;
  const corroborated=local.evidence.some(e=>e.indicator==='suspicious-link')&&links.some(c=>{
    const clause=clauses.find(x=>x.id===c.clauseId);
    if(!clause)return false;
    const sanitized=sanitize(clause.text);
    if(sanitized.text!==clause.text)return false;
    const result=analyze(sanitized);
    return result?.evidence.some(e=>e.indicator==='suspicious-link'&&clause.text.slice(e.span.start,e.span.end).includes(c.quote))===true;
  });
  if(corroborated)return {...base,template:'LINK'};
  if(gate.questionUsed||local.clarification!==null)return base;
  if(answer==='yes')return {...base,risk:local.risk==='UNCLEAR'?'POSSIBLY_SCAM':local.risk,template:'LINK',confirmedFact:'link-request'};
  if(answer==='no'||answer==='unknown')return base;
  return {...base,question:'link-request'};
}
