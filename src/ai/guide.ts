import { parseExtraction } from './contract';
import type { ApprovedClause,Behavior } from './contract';
import { getScamGuide } from '../content/scam-library';
import type { ScamGuide } from '../content/scam-library';
const TOPIC:Partial<Record<Behavior,string>>={
  SUSPICIOUS_LINK_REQUEST:'phishing',BANK_SECRET_REQUEST:'otp',
  PIN_TO_RECEIVE:'upi-qr',REMOTE_APP_REQUEST:'remote-app',
  FORWARDING_REQUEST:'call-forward',REMOTE_ARREST_CLAIM:'digital-arrest',
};
/** AI can suggest an already reviewed educational topic, not an incident
 * verdict, harm assertion or arbitrary advice. Conflicting/ambiguous output abstains. */
export function suggestedScamGuide(raw:unknown,clauses:readonly ApprovedClause[]):ScamGuide|undefined{
  const extraction=parseExtraction(raw,clauses);
  if(!extraction)return undefined;
  const candidates=extraction.candidates;
  const affirmed=candidates.filter(c=>c.actor==='CALLER'&&c.assertion==='AFFIRMED_REQUEST'&&TOPIC[c.behavior]);
  if(affirmed.some(c=>candidates.some(other=>other.behavior===c.behavior&&(other.actor!==c.actor||other.assertion!==c.assertion))))return undefined;
  const topics=new Set(affirmed.map(c=>TOPIC[c.behavior]));
  return topics.size===1?getScamGuide([...topics][0]!):undefined;
}
