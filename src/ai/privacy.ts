import { MASK,normalizeDigits,sanitize } from '../domain/sanitize';
import type { SanitizedDescription } from '../domain/types';
import { exactObject,MAX_CLAUSES,MAX_CLAUSE_POINTS,MAX_CONTEXT_BYTES,MAX_TOTAL_POINTS,points,safeText,utf8 } from './contract';
import type { ApprovedClause } from './contract';
export const REDACTED='[REDACTED]';
// This is intentionally stricter than UI masking. Unknown personal details
// still cannot be guaranteed absent: default live mode must be synthetic-only.
const PERSONAL_CUE=/\b(?:my name|full name|named|my address|lives? at|house no|street address|passport|pan number|account holder|date of birth|dob|transaction id|reference id|customer id)\b|मेरा नाम|मेरा पता|घर का पता|जन्म तिथि|खाता धारक/iu;
const ASSIGNED_SECRET=/(?:\b(?:otp|pin|cvv|password|passcode|security code|verification code)\b|ओटीपी|पिन|पासवर्ड|सीवीवी)\s*(?:is\b|was\b|है|[:=])\s*(?!\[REDACTED\])\S/iu;
const URL=/(?:\b(?:https?|hxxps?|ftp):\/\/|\bwww\.)[^\s<>]+/giu;
const DOMAIN=/\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:[^\s<>]*)/giu;
const HANDLE=/[\p{L}\p{N}._+-]+@[\p{L}\p{N}._-]+/gu;
const MIXED=/[\p{L}\p{N}_-]+/gu;
const NUMBER_WORD=/\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|hundred|thousand|lakh|crore)\b|(?<![\p{L}\p{M}])(?:शून्य|जीरो|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|सौ|हजार|हज़ार|लाख|करोड़)(?![\p{L}\p{M}])/giu;
function redact(input:string):string|null{
  if(input.length>4000||/[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(input.replace(/[\n\r\t]/g,' ')))return null;
  let t=normalizeDigits(input).replaceAll(MASK,REDACTED);
  if(PERSONAL_CUE.test(t))return null;
  t=t.replace(URL,REDACTED).replace(HANDLE,REDACTED).replace(DOMAIN,REDACTED);
  t=t.replace(MIXED,token=>/\p{N}/u.test(token)?REDACTED:token);
  t=t.replace(/\p{N}+/gu,REDACTED).replace(NUMBER_WORD,REDACTED)
    .replace(/(?:\[REDACTED\][\s,./:-]*){2,}/g,REDACTED+' ')
    .replace(/[\t\r]/g,' ').replace(/ +/g,' ').trim();
  // Do not silently export suspicious syntax, identifiers or unresolved
  // assignments. Mask placeholders alone are not useful semantic content.
  if(ASSIGNED_SECRET.test(t)||/[\p{N}@<>\\%\x60]/u.test(t)||/(?:\b(?:https?|hxxps?|ftp)\s*[:/]|\bwww\s*\.|\b(?:dot|डॉट)\s+(?:com|in|net|org)\b)/iu.test(t))return null;
  return t;
}
function useful(text:string):boolean{
  const remaining=text.replaceAll(REDACTED,'').match(/\p{L}/gu)?.length??0;
  return remaining>=8&&remaining>=Math.floor(points(text)/5);
}
export function preparePreview(description:SanitizedDescription):readonly ApprovedClause[]|null{
  const safe=sanitize(description.text,description);
  const t=redact(safe.text);
  if(!t||!useful(t))return null;
  const parts=t.split(/[.!?;।॥\n]+/u).map(s=>s.trim()).filter(Boolean);
  if(parts.length<1||parts.length>MAX_CLAUSES)return null;
  const clauses=parts.map((text,i)=>({id:'c'+(i+1),text}));
  return validateApprovedClauses(clauses);
}
/** Same strict canonical check on client AND server. Never alter approved bytes. */
export function validateApprovedClauses(value:unknown):readonly ApprovedClause[]|null{
  if(!Array.isArray(value)||value.length<1||value.length>MAX_CLAUSES)return null;
  const clauses:ApprovedClause[]=[];
  let total=0;
  for(let i=0;i<value.length;i++){
    const c:unknown=value[i];
    if(!exactObject(c,['id','text'])||c.id!=='c'+(i+1)||!safeText(c.text,MAX_CLAUSE_POINTS)||!useful(c.text)||redact(c.text)!==c.text)return null;
    total+=points(c.text);if(total>MAX_TOTAL_POINTS)return null;
    clauses.push({id:c.id,text:c.text});
  }
  return utf8(JSON.stringify(clauses))<=MAX_CONTEXT_BYTES?clauses:null;
}

/** Full narrative preview for the replacement assessment; preserve order and punctuation. */
export function prepareAssessmentNarrative(description:SanitizedDescription):string|null{
  const t=redact(sanitize(description.text,description).text.replace(/\s+/gu,' ').trim());
  return t&&validateAssessmentNarrative(t)?t:null;
}
export function validateAssessmentNarrative(value:unknown):value is string{
  return safeText(value,1800)&&utf8(value)<=6000&&useful(value)&&redact(value)===value;
}
