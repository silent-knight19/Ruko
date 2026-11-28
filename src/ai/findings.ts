import { parseExtraction } from './contract';
import type { ApprovedClause,Behavior } from './contract';
import { INDICATOR_REASON } from '../domain/assessment-report';
import type { Indicator } from '../domain/types';
const MAPPING:Record<Behavior,Indicator|null>={
  SUSPICIOUS_LINK_REQUEST:'suspicious-link',BANK_SECRET_REQUEST:'bank-secret-demand',
  PAYMENT_REQUEST:'payment-demand',PIN_TO_RECEIVE:'pin-to-receive',
  REMOTE_APP_REQUEST:'suspicious-app',FORWARDING_REQUEST:'forwarding-demand',
  REMOTE_ARREST_CLAIM:'remote-arrest',COERCIVE_THREAT:'threat',
  DIRECTED_SECRECY:'secrecy',FORCED_VIDEO:'video-control',OTHER_MANIPULATION:null,
};
/** Unconfirmed model suggestions, never input to the risk or harm router.
 * Only exact grounded quotes and fixed explanations are rendered. */
export function suggestedFindings(raw:unknown,clauses:readonly ApprovedClause[]){
  const extraction=parseExtraction(raw,clauses);
  if(!extraction)return [];
  const result:{indicator:Indicator;quote:string;reason:string}[]=[];
  for(const c of extraction.candidates){
    const indicator=MAPPING[c.behavior];
    if(!indicator||c.actor!=='CALLER'||c.assertion!=='AFFIRMED_REQUEST')continue;
    if(extraction.candidates.some(other=>other.behavior===c.behavior&&(other.actor!==c.actor||other.assertion!==c.assertion)))continue;
    if(result.some(x=>x.indicator===indicator))continue;
    result.push({indicator,quote:c.quote,reason:INDICATOR_REASON[indicator]});
  }
  return result;
}
