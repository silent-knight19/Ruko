import { clauses } from './normalize';
import { emptyHarmHints, PLAYBOOK_PRIORITY } from './types';
import type { AnalysisResult, ClarificationFact, Evidence, HarmHint, HarmKind, Indicator, Playbook, RiskQuestion, SanitizedDescription } from './types';

const SECRET=/\b(?:otp|cvv|pin|password|bank code|banking code)\b/iu;
const DELIVERY=/\b(?:delivery|parcel|courier|fedex|amazon)\b/iu;
const BANK=/\b(?:bank|kyc|otp|cvv|pin|account|card)\b/iu;
const AUTH=/\b(?:cbi|police|officer|authority|rto|customs|arrest|warrant|custody)\b/iu;
const VIDEO=/\b(?:video call|video|screen share|screen sharing)\b/iu;
const FORWARD=/\b(?:call forward|forwarding|forward code)\b/iu;
const DEVICE=/\b(?:app|apk|anydesk|teamviewer|screen share|screen sharing|sharing my screen|sharing screen|remote access|remote control)\b/iu;
const PAYMENT=/\b(?:money|payment|transfer|deposit|upi|collect request|rupees|thousand|pay|paid|send|sent)\b/iu;
const THREAT=/\b(?:threat|threatened|warrant|custody|will close|arrest warrant|under police threat)\b|वरना|घर आएगी/iu;
const DEMAND=/\b(?:asked|ask|asks|asking|said|says|demand|demands|demanded|told|instructed|insisted|made| करवाया)\b|को कहा|को\s+said/iu;
const NEG=/\b(?:not|never|dont|don't|didn't|did not|no|na|refused)\b/iu;
const EDU=/\b(?:educational|education|awareness|training|news|example of|scammers often|fraudsters often)\b|(?:बेटे|बेटी|दोस्त).{0,24}ठग|समाचार|जागरूकता/iu;
const DIRECT_ACTOR=/\b(?:caller|they|he|she|officer|bank|police)\b.{0,40}\b(?:ask|asks|asked|tell|tells|told|said|says|instructed|demanded|requested)\b/iu;
const NOT_REQUIRED=/\b(?:not required|not needed|need not|no need)\b|(?:जरूरत|ज़रूरत|आवश्यकता)\s+not/iu;
const VERIFIED=/\b(?:i called|user initiated|independently)\b.*\b(?:official|verified)\b|\b(?:official|verified)\b.*\b(?:support app|portal|branch)\b/iu;

/** Link mention is not a request. Require a directed actor and instruction,
 * and keep ordinary, protective and educational contexts out. */
export function suspiciousLinkRequest(t:string):boolean{
  if(!/\b(?:link|links|url)\b/iu.test(t)||EDU.test(t)||VERIFIED.test(t))return false;
  if(/\b(?:not|never|dont|don't|didn't|did not|no)\b.{0,45}\b(?:ask|asked|click|open|follow|visit|request)\b/iu.test(t)||
     /\b(?:link|links|url)\b.{0,24}\b(?:not|dont|don't|never)\b.{0,18}\b(?:open|click|asked|ask)\b/iu.test(t))return false;
  if(/^\s*(?:i|we|user)\s+(?:asked|requested|opened|clicked|chose|told|said|instructed)\b/iu.test(t))return false;
  const actor=/\b(?:caller|stranger|scammer|fraudster|unknown (?:person|number|sender)|officer)\b/iu.test(t);
  const directed=/\b(?:asked|told|said|instructed|requested|demanded|ask|tells)\b/iu.test(t)&&/\b(?:click|open|follow|visit|tap)\b/iu.test(t);
  return actor&&directed;
}

function secretDemand(t:string):boolean{
  if(!SECRET.test(t))return false;
  if(NOT_REQUIRED.test(t)&&!/\b(?:asked|demanded|requested)\b.{0,35}\b(?:otp|cvv|pin|password)\b/iu.test(t))return false;
  // A request initiated by the user to a bank is not a caller solicitation.
  if(/^\s*(?:i|we|user)\s+(?:asked|requested)\b.{0,35}\b(?:bank|branch|official portal)\b/iu.test(t)
    &&!/\b(?:caller|they|he|she)\s+(?:asked|demanded|requested)\b/iu.test(t))return false;
  if(/(?:delivery|parcel|order)\s*(?:otp|code)/iu.test(t)&&!/\b(?:banking|bank|card|upi|cvv|pin)\b/iu.test(t))return false;
  if(/\b(?:not|never|no|didn't|did not)\b.{0,30}\b(?:ask|asked|request|said|tell|share|send)\b/iu.test(t)
    ||/\b(?:otp|cvv|pin|password)\b.{0,22}\b(?:not|dont|don't|na|never)\b.{0,12}\b(?:ask|asked|requested|demanded|tell|share|give|told)\b/iu.test(t)
    ||/\b(?:dont|don't|na|never)\b.{0,15}\b(?:tell|share|give)\b/iu.test(t)) return false;
  // A request and the user's later refusal are not the same proposition.
  return /\b(?:asked|ask|asks|asking|demanded|requested|demands)\b.{0,35}\b(?:otp|cvv|pin|password)\b/iu.test(t)
    ||/\b(?:otp|cvv|pin|password)\b.{0,30}\b(?:asked|ask|requested|demanded|tell|share|give|send)\b/iu.test(t)
    ||/\b(?:tell|share|give|send)\b.{0,28}\b(?:otp|cvv|pin|password)\b/iu.test(t);
}
function paymentDemand(t:string):boolean{
  if(!PAYMENT.test(t))return false;
  if(NOT_REQUIRED.test(t)&&!/\b(?:asked|demanded|requested)\b.{0,35}\b(?:money|payment|transfer|deposit)\b/iu.test(t))return false;
  if(/\b(?:not|never|no|dont|don't|didn't|did not)\b.{0,35}\b(?:said|ask|asked|send|pay|payment|transfer|deposit)\b/iu.test(t)
    ||/\b(?:money|payment|transfer|send|pay)\b.{0,16}\b(?:not|dont|don't|never)\b.{0,12}\b(?:send|pay|asked|give)\b/iu.test(t))return false;
  if(/\b(?:sent|paid)\b/iu.test(t)&&!/\b(?:send|transfer|deposit|demand|demands|asked)\b/iu.test(t))return false;
  return /\b(?:send|deposit|transfer|pay)\b/iu.test(t)&&
    (DEMAND.test(t)||THREAT.test(t)||/\b(?:now|immediately|thousand|secrecy)\b/iu.test(t)) ||
    /\b(?:money|payment|transfer)\b.{0,25}\b(?:asked|demand|demands|demanded)\b/iu.test(t) ||
    /\b(?:asked|demand|demands|demanded)\b.{0,35}\b(?:money|payment|transfer|deposit)\b/iu.test(t);
}
function isolation(t:string):boolean{
  return /\b(?:anyone|mummy|mother|family|nobody|anybody)\b.{0,22}\b(?:dont|don't|not|na)\b.{0,12}\b(?:tell|share)\b/iu.test(t)||
    /\b(?:dont|don't|not|never)\b.{0,12}\b(?:tell|inform)\b.{0,25}\b(?:anyone|family|mother|mummy|anybody)\b/iu.test(t);
}
function control(t:string):boolean{
  return VIDEO.test(t)&&!/\b(?:not|never|dont|don't)\b.{0,15}\b(?:stay|remain|keep on)\b/iu.test(t)&&/\b(?:stay|keep on|remain|must|keep|not leave|not disconnect)\b/iu.test(t);
}
function remoteArrest(t:string):boolean{
  return /\bdigital arrest\b/iu.test(t)&&DEMAND.test(t)||
    VIDEO.test(t)&&/\b(?:arrest|arrested)\b/iu.test(t)&&
    /(?:already|claimed|says|said|arrested you|arrested them|आपको|जा चुका|किया जा चुका)/iu.test(t);
}
function hint(p=false,n=false,u=false):HarmHint{return {positive:p,negative:n,uncertain:u};}
function combine(a:HarmHint,b:HarmHint):HarmHint{return hint(a.positive||b.positive,a.negative||b.negative,a.uncertain||b.uncertain);}
function harmFor(t:string,verified:boolean,callerContext:boolean):Partial<Record<HarmKind,HarmHint>>{
  const result:Partial<Record<HarmKind,HarmHint>>={};
  const lossUnknown=/\bunsure\b|पता not|पता नहीं|not sure|unknown whether/iu.test(t)&&/\b(?:money|account|debit|debited)\b/iu.test(t);
  const lossNeg=/\b(?:money|payment|paise)\b.{0,18}\b(?:not|no)\b.{0,18}\b(?:sent|send|debited|दिए|दिया|दिये)\b|\b(?:no loss|no payment|not paid|didn't pay|did not pay|money not debited|no money debited)\b/iu.test(t);
  const actualDebit=/\b(?:unauthorized debit|unknown debit|money debited|money has been debited|account.{0,35}debited|money.{0,25}debited|debited|account.{0,20}(?:drained|emptied))\b/iu.test(t);
  const explicitSuspicion=/\b(?:caller|scam|fraud|coercion|threat|unknown|unauthorized|safe account)\b/iu.test(t);
  const actualTransfer=/\b(?:money sent|money paid|sent money|money.{0,35}sent|lost money|transferred money|money.{0,20}transferred)\b/iu.test(t)||
    (/\bpaid\b/iu.test(t)&&(callerContext||explicitSuspicion));
  const ordinaryPayment=/\b(?:bill|rent|groceries|fees|legitimate purchase|verified merchant|own account)\b/iu.test(t)&&!explicitSuspicion;
  const laterRefusal=/\b(?:did not|didn't|not)\s+(?:pay|send|transfer)\b.{0,25}\b(?:again|second time|more)\b/iu.test(t);
  const lossPos=(actualDebit||actualTransfer&&!ordinaryPayment)&&(!lossNeg||laterRefusal)&&!lossUnknown&&
    !/\b(?:to be debited|will be debited)\b/iu.test(t)&&
    (!/\b(?:asked|demanded)\b/iu.test(t)||/\b(?:i|we|user)\b.{0,25}\b(?:paid|sent|lost|transferred|debited)\b/iu.test(t));
  if(lossUnknown||lossNeg||lossPos)result.loss=hint(lossPos,lossNeg&&!laterRefusal,lossUnknown);
  const denied=/\b(?:not|never|didn't|did not|no)\b.{0,24}\b(?:share|shared|told|tell|give|gave|disclose|disclosed|दिए|दिया)\b|\b(?:otp|cvv|pin|code)\b.{0,15}\bnot\b.{0,12}\b(?:told|shared|tell)\b|\bno secrets\b/iu.test(t);
  // The caller telling/asking the victim to disclose is not a report that
  // the victim already disclosed. Standalone past-tense victim cues remain valid.
  const callerSpeech=/\b(?:caller|they|he|she|officer|bank|police)\b.{0,20}\b(?:told|said|asked|instructed|shared|gave)\b/iu.test(t);
  const victimDisclosure=/\b(?:i|we|user)\b.{0,20}\b(?:told|shared|gave|disclosed)\b/iu.test(t);
  const disclosed=/\b(?:told|shared|gave|disclosed)\b/iu.test(t)&&!denied&&
    (!callerSpeech||victimDisclosure)&&!/\b(?:caller asked|asked me|said no|protective)\b/iu.test(t);
  const genericCode=/\bcode\b/iu.test(t)&&!SECRET.test(t)&&!/\b(?:delivery|parcel|order)\b/iu.test(t);
  if(denied&&(SECRET.test(t)||/didn't share it|did not share it|no secrets/iu.test(t)))result.credential=hint(false,true);
  else if(disclosed&&SECRET.test(t)&&!/\b(?:delivery|order|parcel)\s+(?:otp|code)\b/iu.test(t))result.credential=hint(true);
  else if(disclosed&&genericCode)result.credential=hint(false,false,true);
  const coercedInstall=/\b(?:caller|they|officer|scammer|fraudster|stranger)\b.{0,25}\bmade (?:me|us) install\b/iu.test(t)&&!NEG.test(t);
  const installed=coercedInstall||/\b(?:installed|install made|install करवाया|screen share did|screen shared|already installed|app install made|sharing my screen|sharing screen|remote access is active)\b/iu.test(t)||
    /\b(?:i|we|user)\s+(?:am|are|was|were)\s+screen sharing\b/iu.test(t);
  const suspiciousInstallation=/\b(?:apk|anydesk|teamviewer|screen share|screen shared|screen sharing|sharing my screen|sharing screen|remote access|remote control|suspect|suspicious|unknown caller)\b/iu.test(t)||
    /\b(?:caller|they|officer)\b.{0,35}\b(?:made|asked|told)\b/iu.test(t);
  if(installed&&DEVICE.test(t)&&suspiciousInstallation&&!verified&&!/\b(?:refused|not installed|didn't install|did not install|not sharing|never shared|did not share)\b/iu.test(t))result.device=hint(true);
  if(FORWARD.test(t)&&/\b(?:already enabled|enabled|activated|dialed|dialled)\b/iu.test(t)&&!NEG.test(t))result.forwarding=hint(true);
  return result;
}

/** Pure deterministic analysis of sanitized text, never the raw input. Empty is not a verdict. */
export function analyze(description: SanitizedDescription, clarification?: ClarificationFact):AnalysisResult|null {
  if(!description.text.trim())return null;
  const pieces=clauses(description.text),joined=pieces.map(p=>p.text).join(' ');
  const evidence:Evidence[]=[];const playbooks=new Set<Playbook>();
  const harms={...emptyHarmHints()};
  const add=(indicator:Indicator,span:Evidence['span'])=>{if(!evidence.some(e=>e.indicator===indicator))evidence.push({indicator,span});};
  const has=(i:Indicator)=>evidence.some(e=>e.indicator===i);
  const verified=VERIFIED.test(joined);
  let secret=false,pinReceive=false,pay=false,threat=false,secrecy=false,video=false,arrest=false,apk=false,forward=false,device=false,linked=false;
  let authority=false,requestAuthority=false,pretextVideo=false,educational=false,callerContext=false,deviceContext=false,previousForwardRequest=false;
  for(const {text:t,span} of pieces){
    const educationalClause=EDU.test(t)&&!DIRECT_ACTOR.test(t)&&!/\b(?:i|we|user)\b.{0,25}\b(?:paid|sent|lost|installed|shared|disclosed|transferred)\b/iu.test(t);
    const unsolicited=DIRECT_ACTOR.test(t);
    const verifiedClause=!unsolicited&&(VERIFIED.test(t) || (verified && /\bofficial support app\b/iu.test(t)));
    const h=educationalClause?{}:harmFor(t,verifiedClause,callerContext);
    if(!educationalClause&&!verifiedClause&&deviceContext&&/\b(?:already installed|installed)\b/iu.test(t)&&
        !/\b(?:refused|not installed|didn't install|did not install)\b/iu.test(t))h.device=hint(true);
    if(!educationalClause&&!verifiedClause&&previousForwardRequest&&/^(?:i|we|user) (?:have )?already (?:enabled|activated|turned on) it$/iu.test(t))h.forwarding=hint(true);
    previousForwardRequest=false;
    for(const kind of Object.keys(h) as HarmKind[]){const v=h[kind];if(v){harms[kind]=combine(harms[kind],v);if(v.positive||v.uncertain)add('harm',span);}}
    if(BANK.test(t))playbooks.add('BANK_KYC');
    if(DELIVERY.test(t))playbooks.add('COURIER');
    if(educationalClause){educational=true;continue;}
    const a=AUTH.test(t);const v=VIDEO.test(t);
    const p=paymentDemand(t)||(!NOT_REQUIRED.test(t)&&!NEG.test(t)&&callerContext&&/\b(?:money send|send money|pay now|deposit)\b/iu.test(t));
    const s=secretDemand(t);const iso=isolation(t)&&!/(?:\b(?:otp|pin|cvv|password)\b.{0,20}\banyone\b|\banyone\b.{0,15}\b(?:otp|pin|cvv|password)\b)/iu.test(t);
    const ctrl=control(t);const thr=THREAT.test(t)&&!/\b(?:no|not|never)\b.{0,16}\bthreat\b/iu.test(t)&&
      (DEMAND.test(t)||callerContext||/\b(?:threat|threatened|will close|under police threat)\b|वरना|घर आएगी/iu.test(t));
    const ar=remoteArrest(t)&&!/\b(?:not|never)\b.{0,15}\barrest/iu.test(t);
    authority ||= a;pretextVideo ||= a&&v;
    callerContext ||= DEMAND.test(t)||/\b(?:caller|officer)\b/iu.test(t);
    if(a)add('authority',span);
    if(s){secret=true;add('bank-secret-demand',span);}
    if(p){pay=true;playbooks.add('PAYMENT');add('payment-demand',span);}
    if(iso){secrecy=true;add('secrecy',span);}
    if(ctrl){video=true;add('video-control',span);}
    if(thr){threat=true;add('threat',span);}
    if(ar){arrest=true;add('remote-arrest',span);}
    if(a&&(p||ctrl||thr||ar))requestAuthority=true;
    if(/\bpin\b/iu.test(t)&&/\b(?:credit|receive|receiving|collect request|refund)\b/iu.test(t)&&/\b(?:enter|approve|type)\b/iu.test(t)&&!NEG.test(t)){
      pinReceive=true;playbooks.add('PAYMENT');add('pin-to-receive',span);
    }
    if(FORWARD.test(t)){
      playbooks.add('FORWARDING');
      // A report of an already-enabled feature is harm, not an instruction.
      const instruction=/\b(?:dial|enable|activate|turn on)\b/iu.test(t) &&
        (DEMAND.test(t)||callerContext||/\b(?:unknown caller|caller)\b/iu.test(t));
      if(instruction&&!/\b(?:not|dont|don't|never)\b.{0,18}\b(?:dial|enable|activate|turn on|forward)\b/iu.test(t)){
        forward=true;previousForwardRequest=true;add('forwarding-demand',span);
      }
    }
    if(DEVICE.test(t)){
      playbooks.add('DEVICE');
      const userInitiated=/^\s*(?:i|we|user)\s+(?:asked|requested|decided|chose|install|share)\b/iu.test(t)&&!unsolicited;
      const explicitRemote=/\b(?:caller|they|officer|scammer|fraudster|stranger)\b.{0,30}\b(?:requested|asked for|demanded) (?:my |our )?remote access\b/iu.test(t)&&!NEG.test(t);
      const request=!userInitiated&&(explicitRemote||((DEMAND.test(t)||callerContext)&&/\b(?:install|screen share|screen sharing|remote control|share screen|made)\b/iu.test(t)))&&
        !/\b(?:not|dont|don't|never)\b.{0,18}\b(?:install|share)\b/iu.test(t)&&!verifiedClause;
      if(request){device=true;deviceContext=true;add('suspicious-app',span);if(/(?:\bapk\b|\.apk)/iu.test(t))apk=true;if(explicitRemote||/anydesk|teamviewer|screen share|screen sharing|remote control|share screen/iu.test(t))add('remote-control',span);
        if((p||/\b(?:transfer money|safe account|payment)\b/iu.test(t))&&(thr||a))linked=true;}
    }
    if(!verifiedClause&&suspiciousLinkRequest(t)){add('suspicious-link',span);}
  }
  if(clarification?.answer==='yes'&&pieces[0]){
    const span=pieces[0].span;
    switch(clarification.question){
      case 'video-stay':video=true;add('video-control',span);break;
      case 'bank-secret-request':secret=true;add('bank-secret-demand',span);break;
      case 'payment-request':pay=true;playbooks.add('PAYMENT');add('payment-demand',span);break;
      case 'app-request':device=true;playbooks.add('DEVICE');add('suspicious-app',span);break;
    }
  }
  // An authority pretext alone is not proof; require directed control, threat,
  // secrecy or payment. Historical harm does not establish a coercive request.
  const digital=arrest||(authority&&((video&&(threat||secrecy||pay))||(threat&&(secrecy||pay))||requestAuthority&&pay))||(secrecy&&video);
  const vls=secret||pinReceive||digital||forward||apk||linked||(pay&&(threat||secrecy||requestAuthority));
  const ps=pay||secrecy||threat||device||has('suspicious-link')||video;
  const risk=vls?'VERY_LIKELY_SCAM':ps?'POSSIBLY_SCAM':'UNCLEAR';
  if(digital||pretextVideo)playbooks.add('DIGITAL_ARREST');
  if(!playbooks.size&&risk!=='UNCLEAR')playbooks.add('GENERIC');
  let question:RiskQuestion|null=null;
  if(!clarification&&risk!=='VERY_LIKELY_SCAM'&&!educational){
    if(pretextVideo&&!video)question='video-stay';
    else if(risk==='POSSIBLY_SCAM'&&device&&!linked)question='payment-request';
  }
  return {risk,playbooks:PLAYBOOK_PRIORITY.filter(p=>playbooks.has(p)),evidence,harmHints:harms,clarification:question,
    suspectedCommunication:risk!=='UNCLEAR'||/\bfake call\b/iu.test(joined),
    suspectedFinancialFraud:vls&&(secret||pinReceive||pay||digital)};
}
