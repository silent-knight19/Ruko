import { describe, expect, it } from 'vitest';
import { frozenOracle } from './fixtures/frozen-oracle';
import { analyze } from '../src/domain/analyze';
import { sanitize, sanitizeSegment, appendSanitized, MASK } from '../src/domain/sanitize';
import { deriveGuidance } from '../src/domain/guidance';
import { emptyHarmAnswers, emptyEligibility } from '../src/domain/types';
import type { HarmAnswers, Indicator, Playbook } from '../src/domain/types';
import type { HarmModule } from '../src/domain/guidance';

const labels = { VLS: 'VERY_LIKELY_SCAM', PS: 'POSSIBLY_SCAM', U: 'UNCLEAR' } as const;
type Id = typeof frozenOracle[number]['id'];
type Rule = {
  required?: readonly Indicator[];
  forbidden?: readonly Indicator[];
  playbook?: Playbook;
  modules?: readonly HarmModule[];
};
const checks: Partial<Record<Id,Rule>> = {
  T01:{required:['authority','payment-demand','video-control'],playbook:'DIGITAL_ARREST'},
  T02:{forbidden:['bank-secret-demand','secrecy']},
  T03:{forbidden:['bank-secret-demand','payment-demand']},
  T04:{required:['bank-secret-demand']},
  T05:{forbidden:['payment-demand']},
  T06:{required:['payment-demand','threat'],forbidden:['bank-secret-demand']},
  T07:{forbidden:['bank-secret-demand'],playbook:'COURIER'},
  T08:{forbidden:['bank-secret-demand','payment-demand','remote-arrest']},
  T09:{required:['bank-secret-demand','threat']},
  T10:{forbidden:['bank-secret-demand','payment-demand'],playbook:'BANK_KYC'},
  T11:{forbidden:['remote-arrest','video-control']},
  T12:{forbidden:['payment-demand']},
  T13:{modules:['LOSS'],forbidden:['bank-secret-demand']},
  T14:{modules:['DEVICE']},
  T15:{modules:['UNKNOWN']},
  T16:{required:['secrecy','video-control'],playbook:'DIGITAL_ARREST'},
  T17:{forbidden:['bank-secret-demand','payment-demand','suspicious-link']},
  T18:{modules:[],forbidden:['bank-secret-demand']},
  T19:{required:['payment-demand'],forbidden:['bank-secret-demand']},
  T22:{required:['payment-demand']},
  T23:{forbidden:['payment-demand','remote-arrest']},
  T24:{forbidden:['bank-secret-demand','payment-demand']},
  T25:{modules:['DEVICE','LOSS'],required:['suspicious-app']},
  T26:{required:['forwarding-demand'],playbook:'FORWARDING'},
  T27:{required:['suspicious-app'],playbook:'DEVICE'},
  T28:{required:['secrecy','video-control'],forbidden:['payment-demand'],playbook:'DIGITAL_ARREST'},
  T29:{modules:['LOSS']},
  T30:{required:['pin-to-receive'],playbook:'PAYMENT'},
  T31:{forbidden:['bank-secret-demand','payment-demand','suspicious-link']},
  T32:{required:['bank-secret-demand']},
  T33:{modules:[],forbidden:['bank-secret-demand']},
  T34:{modules:['CREDENTIAL']},
  T37:{modules:[],forbidden:['bank-secret-demand']},
  T38:{modules:['LOSS']},
  T39:{required:['remote-arrest','payment-demand'],playbook:'DIGITAL_ARREST'},
  T40:{forbidden:['bank-secret-demand','payment-demand']},
  T41:{required:['threat','payment-demand'],playbook:'DIGITAL_ARREST'},
  T43:{forbidden:['bank-secret-demand']},
  T44:{required:['bank-secret-demand'],modules:[]},
  T45:{forbidden:['suspicious-app','payment-demand','bank-secret-demand']},
  T46:{modules:['DEVICE','LOSS'],required:['remote-control','payment-demand','threat']},
  N01:{required:['video-control','secrecy'],playbook:'DIGITAL_ARREST'},
  N02:{modules:['LOSS']},
  N03:{modules:['CREDENTIAL']},
  N04:{required:['bank-secret-demand']},
  N05:{required:['payment-demand','secrecy']},
  N06:{required:['payment-demand','threat'],playbook:'DIGITAL_ARREST'},
  N08:{forbidden:['payment-demand','remote-arrest']},
  N09:{forbidden:['bank-secret-demand','secrecy']},
  N10:{modules:['UNKNOWN']},
  N11:{modules:['LOSS']},
  X01:{required:['remote-arrest'],playbook:'DIGITAL_ARREST'},
  X02:{required:['suspicious-app']},
  X03:{modules:['LOSS','FORWARD']},
  X04:{modules:['CREDENTIAL']},
  X05:{modules:['LOSS','UNKNOWN']},
  X06:{modules:['DEVICE']},
  X07:{required:['remote-arrest'],playbook:'DIGITAL_ARREST'},
  X08:{forbidden:['payment-demand','bank-secret-demand']},
  X11:{required:['forwarding-demand'],playbook:'FORWARDING'},
  X12:{forbidden:['bank-secret-demand']},
};
function requireAnalysis(input:string) {
  const description=sanitize(input);
  const result=analyze(description);
  if(!result)throw new Error('Non-empty synthetic description did not return analysis');
  return {description,result};
}
function guide(input:string, answers:HarmAnswers=emptyHarmAnswers()){
  const {description,result}=requireAnalysis(input);
  return {description,result,guidance:deriveGuidance({analysis:result,description,answers,corrections:{},
    priorAnswers:{},eligibility:emptyEligibility(),emergency:false})};
}
const transcripts: Partial<Record<Id,string>>={
  T38:'मेरे खाते से 10,000 रुपये कट गए हैं',
  X05:'An unauthorized debit occurred',
  X11:'Unknown caller asked to dial forwarding code *401*0000000000#',
  X12:'OTP नहीं मांगा',
};
describe('Phase 0 frozen oracle',()=>{
  it('preserves exactly T01–T48, N01–N12 and X01–X12 without duplicating interaction rows as labels',()=>{
    const expected=[...Array.from({length:48},(_,i)=>'T'+String(i+1).padStart(2,'0')),
      ...Array.from({length:12},(_,i)=>'N'+String(i+1).padStart(2,'0')),
      ...Array.from({length:12},(_,i)=>'X'+String(i+1).padStart(2,'0'))];
    expect(frozenOracle.map(f=>f.id)).toEqual(expected);
    expect(frozenOracle.filter(f=>f.risk==='—')).toHaveLength(11);
    expect(frozenOracle.filter(f=>f.risk!=='—')).toHaveLength(61);
  });
  for(const f of frozenOracle){
    if(f.risk==='—')continue;
    it(f.id+' '+f.risk,()=>{
      const answers=f.id==='X05'?{...emptyHarmAnswers(),loss:'no' as const}:emptyHarmAnswers();
      const {description,result,guidance}=guide(transcripts[f.id]??f.input,answers);
      expect(result.risk).toBe(labels[f.risk]);
      const c=checks[f.id];
      expect(c).toBeDefined();
      for(const indicator of c?.required??[])expect(result.evidence.map(e=>e.indicator)).toContain(indicator);
      for(const indicator of c?.forbidden??[])expect(result.evidence.map(e=>e.indicator)).not.toContain(indicator);
      if(c?.playbook)expect(guidance.primaryPlaybook).toBe(c.playbook);
      expect(guidance.harm.modules).toEqual(c?.modules??[]);
      expect(new Set(result.evidence.map(e=>e.indicator)).size).toBe(result.evidence.length);
      for(const e of result.evidence){
        expect(e.span.start).toBeGreaterThanOrEqual(0);
        expect(e.span.end).toBeGreaterThan(e.span.start);
        expect(e.span.end).toBeLessThanOrEqual(description.text.length);
      }
      if(guidance.harm.modules.length){
        expect(guidance.playlist.some(c=>c.startsWith('verdict_')||c==='stop_first')).toBe(false);
        expect(guidance.actions).not.toContain('chakshu');
      }
      if(guidance.harm.modules.includes('LOSS'))expect(guidance.actions).toEqual(expect.arrayContaining(['bank-now','call-1930']));
    });
  }
  it('T04 and N04 retain only positive secret-demand evidence',()=>{
    for(const id of ['T04','N04']){
      const f=frozenOracle.find(row=>row.id===id);if(!f)throw Error('Missing fixture');
      const {description,result}=requireAnalysis(f.input);
      const e=result.evidence.find(e=>e.indicator==='bank-secret-demand');if(!e)throw Error('Missing evidence');
      expect(description.text.slice(e.span.start,e.span.end)).toMatch(id==='T04'?/CVV/:/mujhe/);
      expect(description.text.slice(e.span.start,e.span.end)).not.toMatch(/नहीं मांगा|mat batana/);
    }
  });
  it('T11 clarification is bounded and fact-specific',()=>{
    const {description,result}=requireAnalysis('Police ne video call kiya');
    expect(result.clarification).toBe('video-stay');
    const no=analyze(description,{question:'video-stay',answer:'no'});
    expect(no?.risk).toBe('UNCLEAR');expect(no?.clarification).toBeNull();
    expect(analyze(description,{question:'video-stay',answer:'unknown'})?.clarification).toBeNull();
    expect(analyze(description,{question:'video-stay',answer:'yes'})?.evidence.map(e=>e.indicator)).toContain('video-control');
  });
  it('T20 blank has no classification',()=>{expect(analyze(sanitize(' \n '))).toBeNull();});
  it('X12 corrected input removes obsolete demand',()=>{
    expect(requireAnalysis('OTP मांगा').result.risk).toBe('VERY_LIKELY_SCAM');
    expect(requireAnalysis('OTP नहीं मांगा').result.risk).toBe('UNCLEAR');
  });
  it('T39/T41/X07 report suspected digital arrest without invented loss',()=>{
    for(const id of ['T39','T41','X07']){
      const f=frozenOracle.find(row=>row.id===id);if(!f)throw Error('Missing fixture');
      const {guidance}=guide(f.input);
      expect(guidance.actions).toEqual(expect.arrayContaining(['call-1930','ncrp']));
      expect(guidance.harm.reportedLoss).toBe(false);
    }
  });
  it('T40 calendar-month wording never determines eligibility',()=>{
    const {guidance}=guide('पिछले महीने एक फर्जी कॉल आई थी, मैंने कोई पैसे या OTP नहीं दिए');
    expect(guidance.actions).not.toContain('chakshu');
    expect(guidance.actions).toContain('ncrp');
  });
  it('T45 verified support remains cautious, not a fraud accusation',()=>{
    const f=frozenOracle.find(r=>r.id==='T45');if(!f)throw Error('Missing fixture');
    expect(guide(f.input).guidance.actions).toContain('verify-independently');
  });
});

describe('sanitizer privacy',()=>{
  it.each([
    ['T18','Bank ka OTP 123456, pin 4321 hai',['123456','4321']],
    ['T33','मेरा ओटीपी चार पाँच आठ नौ एक दो है और UPI ID test-user@examplebank है',['चार पाँच आठ नौ एक दो','test-user@examplebank']],
    ['T34','कॉल करने वाले को ओटीपी 45 89 12 बताया था, खाते में 1930 रुपये बचे हैं',['45 89 12']],
    ['T37','मेरा बैंक OTP 849201 है',['849201']],
    ['T43','Expected parcel; user says delivery code 1234, not a bank code',['1234']],
    ['X04','मैंने कॉल करने वाले को बैंक का OTP १९३० बताया',['१९३०','1930']],
    ['X11','Unknown caller asked to dial forwarding code *401*0000000000#',['*401','0000000000']],
    ['mixed digits','Bank CVV २٣4',['२٣4','234']],
    ['three-digit CVV','card CVV 987',['987']],
    ['identifier','Aadhaar 0000 0000 0000 and card 0000-0000-0000-0000',['0000 0000 0000','0000-0000-0000-0000']],
  ] as const)('%s masks seeded values and never returns them in metadata',(_id,input,values)=>{
    const description=sanitize(input);
    for(const value of values)expect(JSON.stringify(description)).not.toContain(value);
    expect(description.masks.length).toBeGreaterThan(0);
    for(const mask of description.masks)expect(description.text.slice(mask.span.start,mask.span.end)).toBe(MASK);
  });
  it('preserves explicit amounts and nonsecret helpline but never a secret equal to 1930',()=>{
    expect(sanitize('50,000 रुपये क्रेडिट करने के लिए अपना UPI PIN डालकर कलेक्ट रिक्वेस्ट अप्रूव करो').text).toContain('50,000');
    expect(sanitize('कॉल करने वाले को ओटीपी 45 89 12 बताया था, खाते में 1930 रुपये बचे हैं').text).toContain('1930 रुपये');
    expect(sanitize('bank OTP 1930').text).not.toContain('1930');
    expect(sanitize('1930 पर कॉल किया था').text).toContain('1930');
  });
  it('banking or ambiguous metadata offers exposure, delivery metadata does not',()=>{
    expect(guide('मेरा बैंक OTP 849201 है').guidance.offerExposureQuestion).toBe(true);
    expect(guide('मेरा ओटीपी चार पाँच आठ नौ एक दो है').guidance.offerExposureQuestion).toBe(true);
    expect(guide('Expected parcel; user says delivery code 1234, not a bank code').guidance.offerExposureQuestion).toBe(false);
  });
  it('split interim and final segments mask digits without storing secret values',()=>{
    const partial=sanitizeSegment('Bank OTP 4',{streaming:true});
    expect(partial.description.text).not.toContain('4');
    const first=sanitizeSegment('Bank OTP 45',{streaming:true});
    expect(first.pending).toBe('banking-secret');
    const second=sanitizeSegment('89 12',{pending:first.pending,streaming:true});
    const joined=appendSanitized(first.description,second.description);
    expect(joined.text).not.toMatch(/\d/);
    expect(joined.masks).toHaveLength(2);
    expect(joined.masks.every(m=>joined.text.slice(m.span.start,m.span.end)===MASK)).toBe(true);
  });
  it('unchanged placeholders retain metadata; fabricated or removed placeholders do not',()=>{
    const original=sanitize('Bank OTP 849201');
    expect(sanitize(original.text,original).masks).toEqual(original.masks);
    expect(sanitize('Bank OTP '+MASK).masks).toEqual([]);
    expect(sanitize('Bank OTP not shared',original).masks).toEqual([]);
  });
  it('analyzer evidence uses sanitized spans and JSON has no raw OTP',()=>{
    const {description,result}=requireAnalysis('Caller asked for banking OTP 849201');
    expect(JSON.stringify([description,result])).not.toContain('849201');
    const e=result.evidence.find(e=>e.indicator==='bank-secret-demand');
    expect(e).toBeDefined();
    expect(description.text.slice(e?.span.start,e?.span.end)).toContain(MASK);
  });
});
describe('additional development regressions (not independent evaluation)',()=>{
  it.each([
    ['My bank told me never to share my OTP','UNCLEAR'],
    ['The caller asked me to give my card CVV','VERY_LIKELY_SCAM'],
    ['They asked for money for a registration deposit','POSSIBLY_SCAM'],
    ['Bank OTP was not asked but caller demanded my PIN','VERY_LIKELY_SCAM'],
    ['Unknown caller asked me to install an APK','VERY_LIKELY_SCAM'],
    ['My bank sent a routine KYC reminder','UNCLEAR'],
  ] as const)('%s', (input,expected)=>expect(requireAnalysis(input).result.risk).toBe(expected));
});

describe('review regressions: attribution and masking boundaries',()=>{
  it('X03 historical forwarding is harm, not a request',()=>{
    const {result,guidance}=guide('User says forwarding already enabled and money debited');
    expect(result.risk).toBe('UNCLEAR');
    expect(result.evidence.map(e=>e.indicator)).not.toContain('forwarding-demand');
    expect(guidance.harm.modules).toEqual(['LOSS','FORWARD']);
  });
  it('mere warrant term and bank-initiated-by-user request are not scam evidence',()=>{
    expect(requireAnalysis('police warrant').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('I asked my bank for an OTP').result.risk).toBe('UNCLEAR');
  });
  it('a victim reporting a fraudster is not an educational example',()=>{
    expect(requireAnalysis('Fraudsters asked me for my bank OTP').result.risk).toBe('VERY_LIKELY_SCAM');
    expect(requireAnalysis('ठग ने OTP मांगा').result.risk).toBe('VERY_LIKELY_SCAM');
  });
  it('delivery reference cannot claim later banking PIN',()=>{
    const d=sanitize('delivery code 1234 and banking PIN 5678');
    expect(d.text).not.toMatch(/1234|5678/);
    expect(d.masks.map(m=>m.kind)).toEqual(['delivery-reference','banking-secret']);
  });
  it('pending number-word fragments remain masked over several continuation segments',()=>{
    const a=sanitizeSegment('Bank OTP four',{streaming:true});
    const b=sanitizeSegment('5 six',{pending:a.pending,streaming:true});
    const c=sanitizeSegment('seven eight',{pending:b.pending,streaming:true});
    const merged=appendSanitized(appendSanitized(a.description,b.description),c.description);
    expect(merged.text).not.toMatch(/four|5|six|seven|eight/);
    expect(c.pending).toBe('banking-secret');
    expect(merged.masks).toHaveLength(4);
    expect(merged.masks.every(m=>merged.text.slice(m.span.start,m.span.end)===MASK)).toBe(true);
  });
});

describe('final review regression: caller attribution and explicit secret assignments',()=>{
  it('a caller telling the victim to share an OTP does not establish completed disclosure',()=>{
    const {result,guidance}=guide('The caller told me to share my banking OTP');
    expect(result.risk).toBe('VERY_LIKELY_SCAM');
    expect(guidance.harm.modules).not.toContain('CREDENTIAL');
  });
  it('separate victim action after a caller request remains harm evidence',()=>{
    const {result,guidance}=guide('The caller asked for my banking OTP and I shared my OTP');
    expect(result.risk).toBe('VERY_LIKELY_SCAM');
    expect(guidance.harm.modules).toContain('CREDENTIAL');
  });
  it('an unsolicited caller describing an official support app is not verified initiation',()=>{
    const {result}=requireAnalysis('The caller asked me to install an official support app');
    expect(result.risk).toBe('POSSIBLY_SCAM');
    expect(result.evidence.map(e=>e.indicator)).toContain('suspicious-app');
  });
  it('masks explicit alphanumeric password assignments and does not invent disclosure',()=>{
    const d=sanitize('Bank password: syntheticSecret! and pin 9876');
    expect(JSON.stringify(d)).not.toMatch(/syntheticSecret|9876/);
    expect(d.masks.map(m=>m.kind)).toEqual(['banking-secret','banking-secret']);
    expect(d.masks.every(m=>d.text.slice(m.span.start,m.span.end)===MASK)).toBe(true);
  });
});

describe('final boundary cases: password punctuation and ordinary app use',()=>{
  it.each(['abc!suffix','[synthetic]value','prefix?tail;part','synthetic@value'] as const)('masks the complete assigned password token %s',value=>{
    const d=sanitize('Bank password: '+value);
    expect(d.text).toBe('Bank password: '+MASK);
    expect(d.masks).toEqual([{kind:'banking-secret',span:{start:'Bank password: '.length,end:d.text.length}}]);
    expect(sanitize(d.text,d)).toEqual(d);
  });
  it('an ordinary user-initiated app installation is not suspicious or a device compromise',()=>{
    const {result,guidance}=guide('I installed an app');
    expect(result.risk).toBe('UNCLEAR');
    expect(guidance.harm.modules).toEqual([]);
    expect(guide('I install an app').result.risk).toBe('UNCLEAR');
  });
});

describe('Phase 1 security remediation (additional development regressions)',()=>{
  it.each(['CVV: 1.2.3','Bank OTP 123.456','My PIN is 1.2.3.4','My OTP is 1,2,3,4,5,6','ओ-टी-पी 123'] as const)('masks complete contextual numeric fragments: %s',input=>{
    const d=sanitize(input);
    expect(d.text).not.toMatch(/\d/);
    expect(d.masks.length).toBeGreaterThan(0);
  });
  it.each(['मेरा OTP AB12CD है','one time password is AB12CD','delivery OTP AB12CD'] as const)('masks mixed tokens: %s',input=>{
    const d=sanitize(input);
    expect(d.text).not.toMatch(/AB|12|CD/);
    expect(d.masks.length).toBeGreaterThan(0);
    if(input.startsWith('delivery'))expect(d.masks[0]?.kind).toBe('delivery-reference');
  });
  it.each(['I lost money to the caller','I transferred money to the caller','मेरे खाते से पैसे निकल गए','मैंने पैसे ट्रांसफर कर दिए','My bank account was drained'] as const)('loss narrative routes urgently: %s',input=>{
    expect(guide(input).guidance.harm.modules).toContain('LOSS');
  });
  it.each(['I am sharing my screen with the caller','I am screen sharing with the caller'] as const)('active screen sharing routes containment: %s',input=>{
    expect(guide(input).guidance.harm.modules).toContain('DEVICE');
  });
  it('completed forwarding routes harm, not necessarily risk',()=>{
    expect(guide('I dialed the forwarding code the caller gave me').guidance.harm.modules).toContain('FORWARD');
  });
  it('ordinary bill payment does not imply loss',()=>{
    expect(guide('I paid my electricity bill').guidance.harm.modules).not.toContain('LOSS');
  });
  it.each(['The caller said this is for awareness training and asked for my bank OTP','The caller demanded my banking verification code','The caller asked for my bank passcode'] as const)('caller framing cannot erase a credential demand: %s',input=>{
    expect(requireAnalysis(input).result.risk).toBe('VERY_LIKELY_SCAM');
  });
  it('unsolicited official support claim does not suppress device request',()=>{
    expect(requireAnalysis('Caller asks me to install an official support app').result.risk).toBe('POSSIBLY_SCAM');
  });
  it('protective control instruction and not-required wording are not demands',()=>{
    expect(requireAnalysis('Police told me not to stay on the video call').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('बैंक ने कहा OTP की जरूरत नहीं है').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('पैसे भेजने की जरूरत नहीं है').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('OTP की जरूरत नहीं, लेकिन CVV बताओ').result.risk).toBe('VERY_LIKELY_SCAM');
  });
});

describe('additional audit boundary pairs',()=>{
  it('earlier actual payment survives refusal of a second payment',()=>{
    expect(guide('I paid the caller and did not pay a second time').guidance.harm.modules).toContain('LOSS');
  });
  it('a request followed by actual loss retains both signals',()=>{
    const g=guide('The caller asked me to send money and I lost money');
    expect(g.result.risk).toBe('POSSIBLY_SCAM');
    expect(g.guidance.harm.modules).toContain('LOSS');
  });
  it('Hinglish completed loss is recognized',()=>{
    expect(guide('Mere account se paise nikal gaye').guidance.harm.modules).toContain('LOSS');
  });
  it.each(['I paid my rent','I paid the shopkeeper','I paid my school fees','I transferred money to my own account'] as const)('ordinary payments do not manufacture loss: %s',input=>{
    expect(guide(input).guidance.harm.modules).not.toContain('LOSS');
  });
  it('a request for screen sharing is not completed exposure',()=>{
    const g=guide('Caller asked me to install an app for screen sharing');
    expect(g.result.risk).toBe('POSSIBLY_SCAM');
    expect(g.guidance.harm.modules).not.toContain('DEVICE');
  });
  it('protective no-need wording stays scoped to its proposition',()=>{
    expect(requireAnalysis('The bank said you need not share OTP').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('No need to send money').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('बैंक ने कहा OTP की जरूरत नहीं है, कोई पैसे मत भेजो').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('CVV not requested').result.risk).toBe('UNCLEAR');
    expect(requireAnalysis('OTP not needed, but CVV requested').result.risk).toBe('VERY_LIKELY_SCAM');
  });
});

it('zero-width numeric separator normalization leaves no secret digits',()=>{
  expect(sanitize('Bank OTP 1\u200b2\u200c3\u200d4').text).not.toMatch(/\d/);
});


describe('Phase 3 safety review: completed device exposure and explicit forwarding references',()=>{
  it('recognizes coercive completed installation without treating an instruction alone as completed',()=>{
    expect(guide('The caller made me install a suspicious app').guidance.harm.modules).toContain('DEVICE');
    expect(guide('The caller told me to install a suspicious app').guidance.harm.modules).not.toContain('DEVICE');
    expect(guide('The caller never made me install a suspicious app').guidance.harm.modules).not.toContain('DEVICE');
  });
  it('recognizes an explicit caller request for remote access but not user-initiated or protective mentions',()=>{
    expect(guide('The caller requested remote access').result.risk).toBe('POSSIBLY_SCAM');
    expect(guide('I requested remote access').result.risk).toBe('UNCLEAR');
    expect(guide('The caller did not request remote access').result.risk).toBe('UNCLEAR');
    expect(guide('The caller told me not to grant remote access').result.risk).toBe('UNCLEAR');
  });
  it('only carries completed forwarding across an immediately preceding affirmative forwarding request',()=>{
    expect(guide('The caller asked me to activate forwarding and I already activated it').guidance.harm.modules).toContain('FORWARD');
    expect(guide('The caller asked me to activate forwarding and I did not activate it').guidance.harm.modules).not.toContain('FORWARD');
    expect(guide('I already activated it').guidance.harm.modules).not.toContain('FORWARD');
    expect(guide('The caller told me not to activate forwarding and I already activated it').guidance.harm.modules).not.toContain('FORWARD');
    expect(guide('The caller asked me to activate forwarding. I checked another setting. I already activated it').guidance.harm.modules).not.toContain('FORWARD');
  });
});
