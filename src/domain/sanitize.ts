import type { MaskKind, MaskOccurrence, SanitizedDescription } from './types';

export const MASK = '[गोपनीय जानकारी छिपाई गई]';
const SECRET = /(?:\b(?:otp|pin|cvv|password|passcode|verification code|security code|bank code|banking code)\b|ओ[\s-]*टी[\s-]*पी|पिन|सीवीवी|पासवर्ड|वेरिफिकेशन कोड)/giu;
const DELIVERY = /(?:delivery|parcel|order|डिलीवरी|पार्सल|ऑर्डर)\s*(?:code|otp|कोड|ओटीपी)/iu;
const BANK = /(?:bank|banking|card|upi|account|बैंक|कार्ड|यूपीआई|खात[ेा])/iu;
const CODE = /(?:code|कोड)/iu;
const ID_CONTEXT = /(?:phone|mobile|account|aadhaar|aadhar|number|नंबर|मोबाइल|आधार|खाता|खाते)/iu;
const AMOUNT = /(?:₹|rs\.?|inr|rupees?|रुपये|रुपए|रुपया|हज़ार|हजार|lakh|lakhs|लाख)/iu;
const DIGIT_WORD = '(?:zero|one|two|three|four|five|six|seven|eight|nine|शून्य|जीरो|ज़ीरो|एक|दो|तीन|चार|पांच|पाँच|पाँच|छह|छ:|सात|आठ|नौ|दस)';
const NUMBER_WORDS = new RegExp('(?<![\\p{L}\\p{M}])'+DIGIT_WORD+'(?:[\\s-]+'+DIGIT_WORD+')*(?![\\p{L}\\p{M}])','giu');
const NUMBER_RUN = /\d(?:[\d \t\u00a0-]*\d)?(?:,\d{3})*/g;
const SECRET_FRAGMENT = /\d(?:[.,/: \t\u00a0-]*\d)+/gu;
const MIXED_TOKEN = /[a-zA-Z0-9]+(?:[-_.][a-zA-Z0-9]+)*/gu;
const HANDLE = /[\p{L}\p{N}._+-]+@[\p{L}\p{N}._-]+/gu;
const DIAL = /\*(?:401|21)(?:[ \t*-]*\d+)*#?/g;
const DELIMITER = /[.!?;\n]|,(?!\d)|\b(?:but|then|phir)\b|लेकिन|परंतु/iu;
export function normalizeDigits(text: string): string {
  return text.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/gu,'').replace(/[०-९]/g, digit => String(digit.charCodeAt(0)-0x966))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0)-0x660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0)-0x6f0));
}
interface Replacement { start: number; end: number; kind: MaskKind; text?: string }
export interface SanitizeOptions {
  readonly streaming?: boolean;
  readonly pending?: MaskKind | null;
  readonly previous?: SanitizedDescription;
}
export interface SanitizedSegment {
  readonly description: SanitizedDescription;
  readonly pending: MaskKind | null;
}
function nearby(text: string, start: number, end: number) {
  const left = text.slice(Math.max(0,start-65),start).split(DELIMITER).at(-1) ?? '';
  const right = text.slice(end,end+35).split(DELIMITER)[0] ?? '';
  return { left, right };
}
function secretKind(left: string, right: string): MaskKind | null {
  // Only the closest contextual terms can claim a numeric run; a currency
  // amount after a separate secret clause is not part of that secret.
  const combined = left+' '+right;
  const matches = [...left.matchAll(SECRET)];
  const closest = matches.at(-1);
  const tail = closest ? left.slice((closest.index ?? 0)+closest[0].length) : '';
  const after = right.match(/^\s*(?:is |का |वाला |है )?(?:otp|pin|cvv|ओटीपी|पिन|सीवीवी)/iu);
  const delivery=[...left.matchAll(new RegExp(DELIVERY.source,'giu'))].at(-1);
  if(delivery && (!closest || (delivery.index??0)+delivery[0].length>(closest.index??0)) &&
      !/(?:banking otp|bank otp|बैंक का ओटीपी|बैंक का otp)/iu.test(left.slice(Math.max(0,(delivery.index??0)-12)))) return 'delivery-reference';
  if ((closest && tail.length <= 34 && !/(?:रुपये|रुपए|rupees|balance|बचे|कटे|debited|account balance)/iu.test(tail)) || after) {
    return BANK.test(combined) || /pin|cvv|password|पिन|सीवीवी|पासवर्ड/iu.test(closest?.[0] ?? after?.[0] ?? '')
      ? 'banking-secret' : 'ambiguous-otp';
  }
  if (CODE.test(left) && /(?:code|कोड)\s*(?:is|है|था|[:=])?\s*$/iu.test(left)) return BANK.test(left)?'banking-secret':'ambiguous-otp';
  return null;
}
export function sanitizeSegment(raw: string, options: SanitizeOptions = {}): SanitizedSegment {
  const text = normalizeDigits(raw);
  const replacements: Replacement[] = [];
  const onlyFragments=(value:string)=>value.replace(NUMBER_WORDS,'').replace(/[\d\s.,/:-]/gu,'').length===0;
  const pendingAt=(start:number)=>options.pending&&onlyFragments(text.slice(0,start))?options.pending:null;
  const add = (start: number,end: number,kind: MaskKind,replacement?: string) => {
    if (start >= end || replacements.some(r => start < r.end && end > r.start)) return;
    replacements.push({ start,end,kind,text:replacement });
  };
  // A placeholder is not evidence by itself. Preserve existing metadata only
  // when that exact placeholder survives an unchanged prefix/suffix of an edit.
  const prior = options.previous;
  if (prior) {
    let prefix=0,suffix=0;
    while(prefix<prior.text.length&&prefix<text.length&&prior.text[prefix]===text[prefix]) prefix++;
    while(suffix<prior.text.length-prefix&&suffix<text.length-prefix&&prior.text[prior.text.length-1-suffix]===text[text.length-1-suffix]) suffix++;
    for(const m of prior.masks){
      const offset=m.span.end<=prefix?0:m.span.start>=prior.text.length-suffix?text.length-prior.text.length:null;
      if(offset!==null&&text.slice(m.span.start+offset,m.span.end+offset)===MASK) add(m.span.start+offset,m.span.end+offset,m.kind);
    }
  }
  // Explicit password assignments are secrets even when the value is not numeric.
  const assigned=/(?:\b(?:password|passcode)\b|पासवर्ड)\s*(?:[:=]\s*|\b(?:is|was)\s+|(?:है|था|थी)\s+)(\S+)/giu;
  for(const m of text.matchAll(assigned)){
    const value=m[1];
    if(!value)continue;
    const start=m.index+m[0].length-value.length;
    // An existing placeholder is not a new secret. Otherwise redact the full
    // assigned token, including internal punctuation and leading brackets.
    if(!text.startsWith(MASK,start))add(start,start+value.length,'banking-secret');
  }
  for(const match of text.matchAll(HANDLE)) add(match.index,match.index+match[0].length,'identifier');
  for(const match of text.matchAll(DIAL)) add(match.index,match.index+match[0].length,'identifier','call forward '+MASK);
  // Explicit secret context owns separated runs before ordinary punctuation
  // becomes a clause boundary. Preserve nonsecret currency and identifier rules.
  for(const match of text.matchAll(MIXED_TOKEN)){
    if(!/\p{L}/u.test(match[0])||!/\d/u.test(match[0]))continue;
    const {left,right}=nearby(text,match.index,match.index+match[0].length);
    const kind=pendingAt(match.index)??secretKind(left,right);
    if(kind) add(match.index,match.index+match[0].length,kind);
  }
  for(const match of text.matchAll(SECRET_FRAGMENT)){
    const {left,right}=nearby(text,match.index,match.index+match[0].length);
    const kind=pendingAt(match.index)??secretKind(left,right);
    if(kind) add(match.index,match.index+match[0].length,kind);
  }
  const assignedCode=/(?:\b(?:otp|cvv|pin|verification code|security code|bank code|banking code)\b|ओ[\s-]*टी[\s-]*पी|पिन|सीवीवी)\s*(?:[:=]\s*|\b(?:is|was)\s+|(?:है|था|थी)\s+)(\S+)/giu;
  for(const m of text.matchAll(assignedCode)){
    const v=m[1];
    if(!v||!/\d/u.test(v))continue;
    const start=m.index+m[0].length-v.length;
    if(text.startsWith(MASK,start))continue;
    const context=nearby(text,start,start+v.length);
    add(start,start+v.length,secretKind(context.left,context.right)??'ambiguous-otp');
  }
  for(const match of text.matchAll(NUMBER_RUN)){
    const start=match.index,end=start+match[0].length;
    const {left,right}=nearby(text,start,end);
    const digits=match[0].replace(/\D/g,'').length;
    const pending=pendingAt(start);
    const kind=pending??secretKind(left,right);
    if(kind && digits>=1) {add(start,end,kind);continue;}
    const currency=AMOUNT.test(left.slice(-8)+' '+right.slice(0,14));
    if(digits>=12&&digits<=19 || (!currency&&digits>=4&&ID_CONTEXT.test(left)) || (!currency&&digits>=4&&!(match[0]==='1930'&&/(?:helpline|officer|ऑफिसर|call|पर\s*(?:कॉल|फोन))/iu.test(left+' '+right))))
      add(start,end,'identifier');
  }
  for(const match of text.matchAll(NUMBER_WORDS)){
    const start=match.index,end=start+match[0].length;
    const {left,right}=nearby(text,start,end);
    const kind=pendingAt(start)??secretKind(left,right);
    if(kind) add(start,end,kind);
  }
  replacements.sort((a,b)=>a.start-b.start);
  let output='',cursor=0;
  const masks: MaskOccurrence[]=[];
  for(const r of replacements){
    output+=text.slice(cursor,r.start);
    const value=r.text??MASK;
    const start=output.length+value.indexOf(MASK);
    output+=value;
    masks.push({kind:r.kind,span:{start,end:start+MASK.length}});
    cursor=r.end;
  }
  output+=text.slice(cursor);
  // No values or digit counts cross segment boundaries. Carry context only
  // while the last clause is still a secret context.
  const finalClause=text.split(DELIMITER).at(-1)??'';
  const pending=secretKind(finalClause,'') ?? (options.pending && (onlyFragments(text) ||
    (masks.some(m=>m.kind===options.pending) && /^[\s.,/:-]*$/u.test(output.replaceAll(MASK,'')))) ? options.pending : null);
  return {description:{text:output,masks},pending};
}
export function sanitize(raw: string, previous?: SanitizedDescription): SanitizedDescription {
  return sanitizeSegment(raw,{previous}).description;
}
export function appendSanitized(previous: SanitizedDescription, next: SanitizedDescription): SanitizedDescription {
  const separator=previous.text&&next.text?' ':'';
  const offset=previous.text.length+separator.length;
  const combined={text:previous.text+separator+next.text,masks:[...previous.masks,...next.masks.map(m=>({
    kind:m.kind,span:{start:m.span.start+offset,end:m.span.end+offset},
  }))]};
  return sanitize(combined.text,combined);
}
