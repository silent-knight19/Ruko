import { useEffect,useRef,useState } from 'react';
import { canUseContext,revisionToken } from '../app/incident';
import type { IncidentEvent,IncidentState } from '../app/incident';
import { getCapabilities,extractContext } from '../ai/client';
import { preparePreview } from '../ai/privacy';
import { mergeContext,LINK_QUESTION } from '../ai/merge';
import type { ApprovedClause,Provider } from '../ai/contract';
import type { ContextOwnership,ContextToken } from '../ai/ownership';
import type { QuestionAnswer } from '../domain/types';
import { ANSWER,INDICATOR } from '../content/hindi';
import { suggestedFindings,aiWarningIndex } from '../ai/findings';
import { suggestedScamGuide } from '../ai/guide';
import { guideStatistics } from '../content/scam-statistics';
import { ScamStatistics } from './ScamStatistics';
import type { ScamGuide } from '../content/scam-library';
type Phase='idle'|'checking'|'preview'|'pending'|'proposal'|'done'|'unavailable'|'cancelled';
const NAME:Record<Provider,string>={groq:'Groq',gemini:'Gemini'};
export function ContextAssist({state,current,owner,dispatch,liveOnly=false,primary=false}:{state:IncidentState;current:()=>IncidentState;owner:ContextOwnership;dispatch:(event:IncidentEvent)=>void;liveOnly?:boolean;primary?:boolean}){
  const [phase,setPhase]=useState<Phase>('idle');
  const [preview,setPreview]=useState<readonly ApprovedClause[]>([]);
  const [providers,setProviders]=useState<readonly Provider[]>([]);
  const [selection,setSelection]=useState<readonly Provider[]>([]);
  const [mode,setMode]=useState<'disabled'|'synthetic-only'|'opt-in'>('disabled');
  const [notice,setNotice]=useState('');
  const [suggestion,setSuggestion]=useState<ScamGuide|undefined>(undefined);
  const [findings,setFindings]=useState<ReturnType<typeof suggestedFindings>>([]);
  const [noDetectedRequests,setNoDetectedRequests]=useState(false);
  const operation=useRef<ContextToken|null>(null);
  const proposalHeading=useRef<HTMLHeadingElement>(null);
  const clearPreview=()=>{setPreview([]);setProviders([]);setSelection([]);};
  const permitted=(token:ContextToken)=>document.visibilityState==='visible'&&canUseContext(current())&&owner.current(token,revisionToken(current()));
  useEffect(()=>()=>{if(operation.current)owner.cancel(operation.current);},[owner]);
  useEffect(()=>{if(phase==='proposal')proposalHeading.current?.focus();},[phase]);
  function finish(next:Phase,message:string){
    clearPreview();setNotice(message);setPhase(next);
  }
  async function open(){
    setSuggestion(undefined);setFindings([]);setNoDetectedRequests(false);
    const now=current();
    if(!canUseContext(now)||document.visibilityState!=='visible'||!now.description)return;
    const clauses=preparePreview(now.description.sanitized);
    if(!clauses){finish('unavailable','विवरण लंबा है या इसमें निजी जानकारी हो सकती है। विवरण सुधारकर छोटे वाक्यों में दोबारा जाँचें। स्थानीय सलाह उपलब्ध है।');return;}
    const active=owner.open(revisionToken(now));
    if(!active){finish('unavailable','इस विवरण की AI जाँच सीमा पूरी हुई। ऊपर की सलाह अपनाएँ।');return;}
    operation.current=active.token;setPhase('checking');
    const caps=await getCapabilities(active.signal);
    if(!permitted(active.token))return;
    setMode(caps.mode);
    if(!caps.enabled){finish('unavailable','ऑनलाइन AI अभी उपलब्ध नहीं है। स्थानीय सलाह उपलब्ध है।');return;}
    if(liveOnly&&caps.mode!=='opt-in'){finish('unavailable','AI अभी केवल परीक्षण मामलों के लिए चालू है। असली मामले की जाँच के लिए व्यवस्थापक को ऑनलाइन AI चालू करना होगा।');return;}
    setPreview(clauses);setProviders(caps.providers);setSelection(caps.mode==='opt-in'?['groq']:[]);setNotice('');setPhase('preview');
  }
  async function submit(){
    const token=operation.current,now=current();
    if(!token||phase!=='preview'||!permitted(token)||!now.description||selection.length===0||
      selection.some(p=>!providers.includes(p)))return;
    const exact=preparePreview(now.description.sanitized);
    if(!exact||JSON.stringify(exact)!==JSON.stringify(preview)){finish('unavailable','विवरण बदल गया। फिर से जाँचें।');return;}
    let requestId:string;
    try{requestId=crypto.randomUUID();}catch{finish('unavailable','AI जाँच अभी उपलब्ध नहीं है।');return;}
    const signal=owner.send(token,revisionToken(now));
    if(!signal)return;
    setPhase('pending');
    const snapshot=preview,order=selection;
    const result=await extractContext({version:'1',requestId,clauses:snapshot,consent:true,providerOrder:order},signal);
    if(!permitted(token))return;
    if(!result.ok){finish('unavailable',result.error==='blocked'?'AI केवल पहले से तय काल्पनिक परीक्षण विवरण स्वीकार करता है। स्थानीय सलाह अपनाएँ।':result.error==='unauthorized'?'AI सेवा का API प्रमाणीकरण विफल है।':result.error==='timeout'?'AI ने समय सीमा में जवाब नहीं दिया। स्थानीय सलाह उपलब्ध है।':result.error==='rate_limited'?'AI की अनुरोध सीमा पूरी हो गई है।':result.error==='invalid_output'?'AI का जवाब सत्यापित नहीं हो सका। स्थानीय सलाह अपनाएँ।':'AI जाँच अभी उपलब्ध नहीं है। ऊपर की सलाह अपनाएँ।');return;}
    const d=current().description;
    if(!d)return;
    setFindings(suggestedFindings(result.extraction,snapshot));
    setNoDetectedRequests(d.analysis.risk==='UNCLEAR'&&result.extraction.candidates.every(c=>c.assertion==='NEGATED'||c.assertion==='PROTECTIVE'||c.assertion==='QUOTED_EDUCATIONAL'));
    const decision=mergeContext(d.analysis,result.extraction,snapshot,{urgent:false,questionUsed:Boolean(d.clarification||d.context?.questionUsed)});
    if(decision.question==='link-request'){
      dispatch({type:'offer-context-link',token:revisionToken(current())});
      if(!permitted(token)||current().description?.context?.proposalRevision!==token.revision)return;
      finish('proposal',NAME[result.provider]+' की सुझाई बात — पुष्टि करें');return;
    }
    if(liveOnly||primary)setSuggestion(suggestedScamGuide(result.extraction,snapshot));
    finish('done',NAME[result.provider]+': '+(decision.template?'संदर्भ जाँच ने ऊपर की सावधानी की सलाह का समर्थन किया।':'AI से कोई नई पुष्ट बात नहीं मिली। ऊपर की सलाह अपनाएँ।'));
  }
  function answer(value:QuestionAnswer){
    const token=operation.current;
    if(!token||phase!=='proposal'||!permitted(token))return;
    dispatch({type:'answer-context-link',token:revisionToken(current()),answer:value});
  }
  function cancel(){
    if(phase==='proposal'){answer('unknown');return;}
    if(operation.current)owner.cancel(operation.current);
    operation.current=null;finish('cancelled','AI जाँच रद्द की गई। स्थानीय सलाह उपलब्ध है।');
  }
  const aiScore=aiWarningIndex(findings)??(noDetectedRequests?0:null);
  const orders:readonly Provider[][]=providers.length===2?[[providers[0]!] ,[providers[1]!],[providers[0]!,providers[1]!],[providers[1]!,providers[0]!]]:providers.map(p=>[p]);
  return <section className="panel context-panel" data-ai-phase={phase} aria-labelledby="context-title">
    <h2 id="context-title">{primary?'AI से मामले की विस्तृत जाँच':'अतिरिक्त AI संदर्भ जाँच'}</h2>
    <p>{primary?'ऊपर का आकलन स्थानीय नियमों से है। विस्तृत AI जाँच के लिए नीचे दबाएँ और भेजे जाने वाले विवरण की पुष्टि करें।':'वैकल्पिक · अतिरिक्त संदर्भ जाँच। जरूरी सलाह AI के बिना उपलब्ध है।'}</p>
    {(phase==='idle'||phase==='cancelled')&&<button type="button" className={primary?'primary':'secondary'} data-ai-open onClick={()=>void open()}>AI से और समझें</button>}
    {(phase==='checking'||phase==='pending')&&<p role="status">{phase==='checking'?'AI उपलब्धता देख रहे हैं।':'AI संदर्भ देख रहा है — जरूरी सलाह अभी उपलब्ध है।'}</p>}
    {phase==='preview'&&<>
      {mode==='synthetic-only'&&<p role="status">यह परीक्षण मोड है; असली मामले भेजने पर सर्वर उन्हें रोक देगा।</p>}
      <p>नीचे दिखाया गया सीमित विवरण ही चुनी गई ऑनलाइन सेवा को भेजा जाएगा। निजी जानकारी न भेजें। ऑनलाइन सेवा का उपयोग वैकल्पिक है।</p>
      <ul className="context-preview" data-ai-preview>{preview.map(c=><li key={c.id}>{c.text}</li>)}</ul>
      <fieldset><legend>ऑनलाइन सेवा चुनें</legend><div className="choices">
        {orders.map(order=><button key={order.join(',')} type="button" data-ai-choice={order.join(',')} aria-pressed={selection.join(',')===order.join(',')} onClick={()=>setSelection(order)}>{order.map(p=>NAME[p]).join(' → ')}</button>)}
      </div></fieldset>
      <p>दो सेवाएँ चुनने पर पहली उपलब्ध न हो तो यही विवरण दूसरी सेवा को भी भेजा जा सकता है।</p>
      <button type="button" className="primary" data-ai-send disabled={selection.length===0} onClick={()=>void submit()}>यह विवरण भेजें</button>
    </>}
    {phase==='proposal'&&<><h3 ref={proposalHeading} tabIndex={-1}>{LINK_QUESTION}</h3><div className="choices">{(['yes','no','unknown'] as const).map(v=><button type="button" key={v} data-ai-answer={v} onClick={()=>answer(v)}>{ANSWER[v]}</button>)}</div></>}
    {['checking','preview','pending','proposal'].includes(phase)&&<button type="button" className="secondary" data-ai-cancel onClick={cancel}>बिना AI के जारी रखें</button>}
    {notice&&<p role="status" data-ai-notice>{notice}</p>}
    {(phase==='done'||phase==='proposal')&&<div data-ai-detailed-report className="ai-detailed-report"><h3>AI ने क्या पाया?</h3>{aiScore!==null&&<div className="score-card" data-ai-warning-score={aiScore}><p className="section-kicker">AI के संभावित संकेतों का स्कोर</p><p className="score-number">{aiScore}<span> / 10</span></p><p>{aiScore===0?'AI को भेजे गए विवरण में स्पष्ट धोखाधड़ी की माँग नहीं मिली। यह सुरक्षित होने का प्रमाण नहीं है; बैंक की पहचान स्वतंत्र रूप से जाँचें।':'AI के सुझाए संकेत अभी अपुष्ट हैं। यह धोखे की प्रमाणित संभावना नहीं है।'}</p></div>}
      {findings.length?<><p>नीचे संभावित संकेत हैं, पुष्ट तथ्य नहीं। ये अपने आप आपका स्कोर या जरूरी मदद नहीं बदलते।</p><ul className="analysis-signals">{findings.map(f=><li key={f.indicator}><h3>{INDICATOR[f.indicator]}</h3><p className="evidence-quote">“{f.quote}”</p><p>{f.reason}</p></li>)}</ul></>:<p>दिए गए विवरण से कोई नया स्पष्ट संकेत नहीं मिला। इसका अर्थ सुरक्षित होना नहीं है।</p>}
      <p>AI ने कॉल करने वाले की पहचान या आपके बैंक खाते की जाँच नहीं की है।</p></div>}
    {phase==='done'&&suggestion&&<div className="cached-answer panel" data-ai-suggested-guide={suggestion.id}><h3>{suggestion.title}</h3><p>AI द्वारा सुझाया गया संबंधित विषय। यह सामान्य जानकारी है, पक्का आकलन नहीं।</p><p>{suggestion.explanation}</p><ol className="guide-steps">{suggestion.steps.map(step=><li key={step}>{step}</li>)}</ol></div>}
    {phase==='done'&&suggestion&&<ScamStatistics rows={guideStatistics(suggestion.id)} national={false}/>}
    {state.description?.context?.questionUsed&&phase==='idle'&&<p>इस विवरण के लिए अतिरिक्त सवाल पहले दिखाया जा चुका है।</p>}
  </section>;
}
