import { normalizeDigits } from './sanitize';
import type { TextSpan } from './types';

export interface Clause { readonly text: string; readonly span: TextSpan }
const substitutions: readonly [RegExp,string][] = [
  [/व्हाट्स[\s-]*(?:ऐप|एप|अप)|वाट्स[\s-]*(?:ऐप|एप|अप)|वॉट्सऐप|वॉट्सएप/gu,'whatsapp'],
  [/लिंक|लिन्क/gu,'link'],[/क्लिक/gu,'click'],[/खोलने|खोलना|खोलो|खोलिए/gu,'open'],
  [/\b(?:kholne|kholna|kholo|kholiye)\b/gu,'open'],[/\b(?:click karne|click karo|click karna)\b/gu,'click'],
  [/ठग|स्कैमर/gu,'scammer'],[/कॉल करने वाले|कॉल करने वाला|कॉलर/gu,'caller'],
  [/ओ[\s-]*टी[\s-]*पी/gu,'otp'],[/सी\s*वी\s*वी|सीवीवी/gu,'cvv'],[/के\s*वाई\s*सी|केवाईसी/gu,'kyc'],
  [/सी\s*बी\s*आई|सीबीआई/gu,'cbi'],[/यू\s*पी\s*आई|यूपीआई/gu,'upi'],[/पिन/gu,'pin'],
  [/डिजिटल अरेस्ट/gu,'digital arrest'],[/वीडियो कॉल/gu,'video call'],[/स्क्रीन शेयर/gu,'screen share'],
  [/कॉल फॉरवर्ड/gu,'call forward'],[/फॉरवर्डिंग/gu,'forwarding'],[/पार्सल/gu,'parcel'],
  [/कुरियर|कूरियर/gu,'courier'],[/एपीके/gu,'apk'],[/ऐप/gu,'app'],[/पुलिस/gu,'police'],
  [/कॉल/gu,'call'],[/बैंक/gu,'bank'],[/कार्ड/gu,'card'],[/ब्रांच|शाखा/gu,'branch'],[/अरेस्ट वारंट/gu,'arrest warrant'],
  [/गिरफ्तार|गिरफ़्तार|गिरफ्तारी|गिरफ़्तारी/gu,'arrest'],[/अफसर|ऑफिसर/gu,'officer'],
  [/रिफंड/gu,'refund'],[/अनजान/gu,'unknown'],[/फर्जी|फ़र्जी/gu,'fake'],
  [/खाते|खाता/gu,'account'],[/ट्रांसफर कर दिए|ट्रांसफर कर दिया/gu,'transferred'],[/निकल गए|निकल गये|निकाल लिए|निकाल लिया/gu,'debited'],[/डेबिट/gu,'debit'],[/इंस्टॉल|इन्स्टॉल/gu,'install'],
  [/पैसे|पैसा|रुपये|रुपए/gu,'money'],[/भेजने|भेजना|भेजो|भेजिए/gu,'send'],
  [/भेज दिए|भेज दिया|भेजे थे|भेजे/gu,'sent'],[/मांगा|माँगा|मांगे|माँगे|मांग रहा था|मांगते हैं/gu,'asked'],
  [/बताओ|बता दो|बताने|बताना|बताइए|बताएं|बताये/gu,'tell'],
  [/बताया था|बता दिया|बताया|बताई/gu,'told'],[/नहीं|नही/gu,'not'],[/मत/gu,'dont'],
  [/किसी को|किसीसे/gu,'anyone'],[/धमकी/gu,'threat'],[/रहने|रहो|रहिए|बने रहने/gu,'stay'],
  [/चालू रखना/gu,'keep on'],[/कहा|बोला/gu,'said'],[/उन्होंने|उन्होने/gu,'they'],
  [/मैंने/gu,'i'],[/कट गए|कट गये|कटे|कट गई/gu,'debited'],[/करवाया/gu,'made'],
  [/की थी|किया था/gu,'did'],[/जमा करो/gu,'deposit'],[/डालकर|डालो/gu,'enter'],
  [/क्रेडिट/gu,'credit'],[/कलेक्ट रिक्वेस्ट/gu,'collect request'],[/अप्रूव/gu,'approve'],
  [/डायल/gu,'dial'],[/कोड/gu,'code'],[/पता नहीं|पता not/gu,'unsure'],
  [/\b(?:nahi|nahin|nai)\b/gu,'not'],[/\bmat\b/gu,'dont'],[/\b(?:manga|maanga|maange|mang raha tha)\b/gu,'asked'],
  [/\b(?:batana|batayein|bataye|bata do|batao|bataiye)\b/gu,'tell'],[/\b(?:bata diya|bataya)\b/gu,'told'],
  [/\b(?:paise|paisa)\b/gu,'money'],[/\b(?:bhejo|bhejiye|bhejne|bhejna)\b/gu,'send'],
  [/\b(?:bheje the|bhej diya|bhej diye)\b/gu,'sent'],[/\b(?:kat gaye|kate|kat gaya)\b/gu,'debited'],
  [/\b(?:kisi ko|kisi se)\b/gu,'anyone'],[/\b(?:rahiye|raho|rehna)\b/gu,'stay'],
  [/\b(?:kaha|bola)\b/gu,'said'],[/\b(?:pakda gaya)\b/gu,'custody'],[/\b(?:band ho jayega)\b/gu,'will close'],
  [/\b(?:nikal gaye|nikal gaya)\b/gu,'debited'],[/\b(?:hazaar|hazar)\b/gu,'thousand'],[/\b(?:abhi)\b/gu,'now'],
];
export function normalize(text: string): string {
  let value=normalizeDigits(text).toLowerCase().replace(/[’‘]/gu,"'");
  value=value.replace(/\b(?:one[- ]time password|bank(?:ing)? (?:verification code|passcode|security code|code)|verification code|passcode)\b/gu,'otp');
  for(const [pattern,replacement] of substitutions) value=value.replace(pattern,' '+replacement+' ');
  return value.replace(/\s+/gu,' ').trim();
}
export function clauses(text: string): readonly Clause[] {
  // Preserve commas inside amounts and all offsets in sanitized display text.
  const breaks=/[.!?;\n]|,(?!\d)|\b(?:but|then|phir|however)\b|लेकिन|परंतु|(?<=मांगा\s)पर(?=\s)|(?<=बताया\s)पर(?=\s)|\band\s+(?=(?:i|we|the caller|caller|they)\b)|\band\s+(?=(?:did not|didn't|never)\s+(?:pay|send|transfer|share|install)\b)|और\s*(?=मैंने|उन्होंने)/giu;
  const result: Clause[]=[];
  let cursor=0;
  const add=(start:number,end:number)=>{
    const original=text.slice(start,end),left=original.length-original.trimStart().length,right=original.trimEnd().length;
    if(right>left) result.push({text:normalize(original.trim()),span:{start:start+left,end:start+right}});
  };
  for(const match of text.matchAll(breaks)){add(cursor,match.index);cursor=match.index+match[0].length;}
  add(cursor,text.length);
  return result;
}
