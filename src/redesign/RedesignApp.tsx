import { useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { browserRecognitionFactory,SpeechCapture,speechAvailability } from '../voice/speech';
import { LiveMeter } from './meter';
import { Waveform } from './Waveform';
import { ReportView } from './ReportView';
import { validateReport } from './report';
import type { InvestigationReport } from './report';
import { prepareAssessmentNarrative } from '../ai/privacy';
import { analyze } from '../domain/analyze';
import { deriveGuidance } from '../domain/guidance';
import { emptyEligibility,emptyHarmAnswers,emptyHarmHints } from '../domain/types';
import type { AnalysisResult,HarmKind,HarmAssertions,QuestionAnswer,SanitizedDescription } from '../domain/types';
import { emptyDraft,editDraft } from '../app/description';
import { ANSWER,HEADLINE,HARM_QUESTION,EXPOSURE_QUESTION,VERDICT,ACTION_COPY,SCENARIOS } from '../content/hindi';
import { VERDICT_CLIP,PLAYBOOK_CLIP } from '../content/contracts';
import { ActionList } from '../ui/Handoffs';
import { HANDOFF } from '../content/handoffs';
import { KokoroPlayback } from '../audio/kokoro-playback';
import type { AudioStatus } from '../audio/controller';
import { kokoroAssetsReady } from '../audio/availability';
import { parseResearch } from '../content/public-research';
import type { PublicResearch } from '../content/public-research';

type Stage='home'|'capture'|'review'|'consent'|'investigating'|'result';
type Capability='checking'|'disabled'|'synthetic-only'|'opt-in';

export function RedesignApp(){
  const [stage,setStage]=useState<Stage>('home');
  const [draft,setDraft]=useState<SanitizedDescription>(emptyDraft);
  const [inactive,setInactive]=useState(false);
  const [listening,setListening]=useState(false);
  const [meterAvailable,setMeterAvailable]=useState(false);
  const [level,setLevel]=useState(0);
  const [seconds,setSeconds]=useState(60);
  const [canContinue,setCanContinue]=useState(false);
  const [notice,setNotice]=useState('');
  const [capability,setCapability]=useState<Capability>('checking');
  const [preview,setPreview]=useState('');
  const [report,setReport]=useState<InvestigationReport|null>(null);
  const [answers,setAnswers]=useState(emptyHarmAnswers);
  const [prior,setPrior]=useState<HarmAssertions>({});
  const [emergency,setEmergency]=useState(false);
  const [audioStatus,setAudioStatus]=useState<AudioStatus>('idle');
  const [audioNotice,setAudioNotice]=useState('');
  const [research,setResearch]=useState<PublicResearch|null>(null);
  const [researchStatus,setResearchStatus]=useState('');
  const epoch=useRef(0);
  const gate=useRef(false);
  const capture=useRef<SpeechCapture|null>(null);
  const meter=useRef<LiveMeter|null>(null);
  const playback=useRef<KokoroPlayback|null>(null);
  const pending=useRef<AbortController|null>(null);
  const researchRequest=useRef<AbortController|null>(null);
  const ownSpeech=useRef(false);
  const audioGeneration=useRef(0);

  const stopPlayback=useCallback(()=>{
    ++audioGeneration.current;
    playback.current?.stop();
    if(ownSpeech.current&&'speechSynthesis' in window)window.speechSynthesis.cancel();
    ownSpeech.current=false;setAudioStatus('idle');setAudioNotice('');
  },[]);
  const stopOperations=useCallback((keepCapture=false)=>{
    ++epoch.current;pending.current?.abort();pending.current=null;researchRequest.current?.abort();researchRequest.current=null;
    if(!keepCapture)capture.current?.cancel();
    meter.current?.stop();setListening(false);setMeterAvailable(false);
    stopPlayback();
  },[stopPlayback]);

  useEffect(()=>{
    const factory=browserRecognitionFactory();
    meter.current=new LiveMeter(setLevel);
    if(factory)capture.current=new SpeechCapture(factory,{
      update:value=>{setDraft(value.description);setSeconds(value.secondsLeft);},
      end:value=>{
        meter.current?.stop();setListening(false);setMeterAvailable(false);
        setSeconds(value.secondsLeft);setCanContinue(value.canContinue);
        const description=value.provisional??value.final;
        if(description){setDraft(description);setStage('review');setNotice(value.provisional?'जो सुना गया है उसे जाँचें और सुधारें।':'');}
        else{setStage('review');setNotice('आवाज़ समझ नहीं आई। लिखकर बताएं या फिर बोलें।');}
      },
    });
    playback.current=new KokoroPlayback(new Audio(),setAudioStatus,()=>new Worker(new URL('../audio/kokoro.worker.ts',import.meta.url),{type:'module'}));
    const controller=new AbortController();
    void fetch('/api/investigation/capabilities',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3000)]),cache:'no-store'})
      .then(async r=>r.ok?await r.json():null)
      .then(v=>{if(!controller.signal.aborted)setCapability(v?.enabled===true&&['opt-in','synthetic-only'].includes(v.mode)?v.mode:'disabled');})
      .catch(()=>{if(!controller.signal.aborted)setCapability('disabled');});
    const hidden=()=>{
      if(document.visibilityState!=='visible'){
        stopOperations();setCanContinue(false);
        setStage(s=>s==='capture'||s==='investigating'?'review':s);
        setNotice('जाँच या आवाज़ रोकी गई। तैयार होने पर फिर शुरू करें।');
      }
    };
    document.addEventListener('visibilitychange',hidden);
    return ()=>{controller.abort();stopOperations();capture.current?.dispose();playback.current?.dispose();capture.current=null;meter.current=null;playback.current=null;document.removeEventListener('visibilitychange',hidden);};
  },[stopOperations]);

  const local=useMemo(()=>analyze(draft),[draft]);
  const safetyAnalysis=useMemo<AnalysisResult|null>(()=>{
    if(!report?.harm.length)return local;
    const hints={...(local?.harmHints??emptyHarmHints())};
    // AI harm evidence is provisional; offer help, never assert verified harm.
    for(const hint of report.harm){
      const existing=hints[hint.kind];
      hints[hint.kind]={positive:existing.positive||hint.status==='reported',negative:existing.negative,uncertain:existing.uncertain||hint.status==='uncertain'};
    }
    return {...(local??{risk:'UNCLEAR',playbooks:[],evidence:[],clarification:null,suspectedCommunication:false,suspectedFinancialFraud:false}),harmHints:hints};
  },[local,report]);
  const guidance=useMemo(()=>deriveGuidance({analysis:safetyAnalysis,description:draft,answers,corrections:{},priorAnswers:prior,eligibility:emptyEligibility(),emergency}),[safetyAnalysis,draft,answers,prior,emergency]);
  const urgent=guidance.harm.modules.length>0;
  const explicitStrong=local?.risk==='VERY_LIKELY_SCAM'&&local.evidence.some(e=>['bank-secret-demand','pin-to-receive','remote-arrest'].includes(e.indicator));
  const risk=explicitStrong?'VERY_LIKELY_SCAM':report?.verdict??local?.risk??'UNCLEAR';
  const actions=guidance.actions;

  function reset(){
    stopOperations();gate.current=false;setInactive(false);setStage('home');setDraft(emptyDraft());setAnswers(emptyHarmAnswers());
    setPrior({});setEmergency(false);setReport(null);setPreview('');setNotice('');setResearch(null);setResearchStatus('');setSeconds(60);setCanContinue(false);
  }
  function changeGate(value:boolean){
    gate.current=value;setInactive(value);
    if(!value){stopOperations();setCanContinue(false);setStage(s=>s==='capture'||s==='investigating'?'review':s);}
  }
  function emergencyHelp(){stopOperations();setEmergency(true);setStage('result');setNotice('');}
  function edit(){
    stopOperations();setReport(null);setResearch(null);setResearchStatus('');setCanContinue(false);setStage('review');setNotice('');
  }
  async function startMic(continuation=false){
    if(!gate.current){setNotice('पहले पुष्टि करें कि संदिग्ध कॉल बंद है।');return;}
    if(document.visibilityState!=='visible')return;
    const problem=speechAvailability(window.isSecureContext,browserRecognitionFactory());
    if(problem||!capture.current){setNotice('इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। लिखकर बताएं।');edit();setNotice('इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। लिखकर बताएं।');return;}
    stopOperations(continuation);const token=epoch.current;
    setReport(null);setResearch(null);setResearchStatus('');setNotice('');setStage('capture');setCanContinue(false);
    if(!continuation){setDraft(emptyDraft());setSeconds(60);}
    const track=await meter.current?.start();
    if(token!==epoch.current||!gate.current||document.visibilityState!=='visible'||!capture.current){return;}
    setMeterAvailable(Boolean(track));
    let failure=capture.current.start(continuation,track??undefined);
    if(failure&&track&&!continuation){meter.current?.stop();setMeterAvailable(false);failure=capture.current.start(false);}
    if(failure){meter.current?.stop();setListening(false);setStage('review');setNotice('आवाज़ शुरू नहीं हो सकी। लिखकर बताएं या फिर कोशिश करें।');return;}
    setListening(capture.current.active);
  }
  function localResult(){
    stopOperations();setReport(null);setStage('result');
    setNotice('सीमित स्थानीय जाँच दिखाई जा रही है। ऑनलाइन AI जाँच नहीं हुई।');
  }
  function review(){
    if(!draft.text.trim()){setNotice('पहले अपनी बात बताएं।');return;}
    stopOperations();setCanContinue(false);setReport(null);setResearch(null);
    const safe=prepareAssessmentNarrative(draft);
    if(!safe||capability==='disabled'||capability==='checking'){localResult();return;}
    setPreview(safe);setStage('consent');setNotice('');
  }
  async function investigate(){
    if(!preview||pending.current)return;
    stopOperations();const token=epoch.current,controller=new AbortController();pending.current=controller;
    setStage('investigating');setNotice('');
    try{
      const response=await fetch('/api/investigation/report',{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(14500)]),body:JSON.stringify({narrative:preview,consent:true})});
      if(!response.ok)throw Error('not available');
      const body=await response.json() as {ok?:unknown;report?:unknown};
      const valid=body.ok===true?validateReport(body.report,preview):null;
      if(!valid)throw Error('invalid');
      if(token!==epoch.current)return;
      setReport(valid);setStage('result');setNotice('');
    }catch{
      if(token===epoch.current){setReport(null);setStage('result');setNotice('AI जाँच पूरी नहीं हुई। नीचे सीमित स्थानीय जाँच और मदद उपलब्ध है।');}
    }finally{if(pending.current===controller)pending.current=null;}
  }
  function answer(kind:HarmKind,value:QuestionAnswer,correct=false){
    stopOperations();
    setAnswers(a=>({...a,[kind]:value}));
    setPrior(p=>({...p,[kind]:{positive:value==='yes'||!correct&&p[kind]?.positive===true,negative:value==='no'||!correct&&p[kind]?.negative===true}}));
    // The existing local narrative hint remains visible on conflicting answers.
    setNotice('');
  }
  function speak(){
    if(!gate.current||listening||document.visibilityState!=='visible')return;
    stopPlayback();const token=epoch.current, audioToken=audioGeneration.current;
    const permitted=()=>audioToken===audioGeneration.current&&token===epoch.current&&gate.current&&document.visibilityState==='visible'&&!capture.current?.active;
    const synth='speechSynthesis' in window?window.speechSynthesis:null;
    const voice=synth?.getVoices().find(v=>v.localService&&/^hi(?:-|$)/i.test(v.lang));
    if(!urgent&&report&&voice&&synth&&typeof SpeechSynthesisUtterance!=='undefined'){
      const summary=VERDICT[risk]+' '+report.summary+' '+ACTION_COPY['verify-independently'];
      const utterance=new SpeechSynthesisUtterance(summary);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=0.9;
      utterance.onend=()=>{if(permitted()){ownSpeech.current=false;setAudioStatus('idle');}};
      utterance.onerror=()=>{if(permitted()){ownSpeech.current=false;setAudioStatus('failed');}};
      ownSpeech.current=true;setAudioStatus('playing');try{synth.speak(utterance);}catch{ownSpeech.current=false;setAudioStatus('failed');}return;
    }
    if(!kokoroAssetsReady){setAudioNotice('इस उपकरण पर हिंदी आवाज़ उपलब्ध नहीं है। पूरी सलाह नीचे लिखी है।');return;}
    if(report&&!urgent)setAudioNotice('व्यक्तिगत आवाज़ उपलब्ध नहीं है। सामान्य सुरक्षा सारांश सुनाया जाएगा।');
    const plan=urgent?guidance.playlist:[VERDICT_CLIP[risk],PLAYBOOK_CLIP[guidance.primaryPlaybook??'GENERIC']];
    playback.current?.start(plan,permitted,{sessionId:1,revision:token,generation:token});
  }
  async function publicResearch(){
    if(!report||report.topic==='other'||researchRequest.current)return;
    const topic=report.topic,token=epoch.current,controller=new AbortController();researchRequest.current=controller;
    setResearchStatus('सार्वजनिक स्रोत खोज रहे हैं…');
    try{
      const response=await fetch('/api/research/topic',{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(25000)]),body:JSON.stringify({topic})});
      const found=response.ok?parseResearch(await response.json(),topic):null;
      if(token===epoch.current){setResearch(found);setResearchStatus(found?'सार्वजनिक स्रोत मिले। यह आपकी कॉल का स्वतंत्र सत्यापन नहीं है।':'नए स्रोत उपलब्ध नहीं हैं। नीचे दिनांकित आधिकारिक जानकारी देखें।');}
    }catch{if(token===epoch.current)setResearchStatus('नए स्रोत उपलब्ध नहीं हैं।');}
    finally{if(researchRequest.current===controller)researchRequest.current=null;}
  }

  return <main className="r-shell" data-redesign-app data-stage={stage} lang="hi">
    <header className="r-top"><div><span className="r-brand">रुको<span> RUKO</span></span><p className="r-small">रुकिए। समझिए। सुरक्षित रहिए।</p></div><button className="r-quiet" onClick={reset}>नई जाँच</button></header>
    <button className="r-emergency" onClick={emergencyHelp}>पैसे चले गए हैं? तुरंत मदद लें</button>
    <div className="r-gate"><label><input type="checkbox" checked={inactive} onChange={e=>changeGate(e.currentTarget.checked)}/> संदिग्ध कॉल बंद है / सिर्फ मैसेज आया था</label><p className="r-small">कॉल चालू है तो पहले काटें। आवाज़ के लिए पुष्टि जरूरी है।</p></div>
    {urgent&&<section className="r-urgent" data-redesign-urgent><h2>{HEADLINE[guidance.harm.headline]}</h2>{guidance.harm.reportedLoss||emergency?<p>बैंक और साइबर हेल्पलाइन से तुरंत मदद लें। जाँच पूरी होने की प्रतीक्षा न करें।</p>:null}<ActionList ids={guidance.actions.filter(id=>!['family-share','report-script','chakshu','chakshu-conditional'].includes(id))}/></section>}
    {notice&&<p role="status" className="r-notice">{notice}</p>}
    {stage==='home'&&<section className="r-home">
      <p className="r-eyebrow">आपकी सुरक्षा के लिए</p><h1>कोई संदिग्ध कॉल या मैसेज आया है?</h1>
      <p>हमें अपनी भाषा में पूरी बात बताइए। हम समझने और सही कदम उठाने में मदद करेंगे।</p>
      <button className="r-mic" onClick={()=>void startMic()} aria-label="बोलकर बताइए"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="18" y="6" width="12" height="25" rx="6" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M12 23v2a12 12 0 0 0 24 0v-2M24 37v6M17 43h14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>बोलकर बताइए</button>
      <button className="r-secondary" onClick={edit}>लिखकर बताइए</button>
      <p className="r-small">OTP, PIN, कार्ड, पता या असली पहचान की जानकारी न बोलें। ब्राउज़र आवाज़ ऑनलाइन पहचान सकता है।</p>
      <details className="r-example"><summary>काल्पनिक उदाहरण आज़माएँ</summary>{SCENARIOS.map(s=><button key={s.id} className="r-secondary" onClick={()=>{edit();setDraft(editDraft(s.text,emptyDraft()));}}>{s.label}</button>)}</details>
    </section>}
    {stage==='capture'&&<section className="r-card"><h1>{listening?'मैं सुन रहा हूँ…':'माइक शुरू हो रहा है…'}</h1><p>आराम से बोलिए। {seconds} सेकंड बाकी।</p>
      <Waveform level={level} active={listening} available={meterAvailable}/>
      <p className="r-small">{meterAvailable?'आवाज़ के स्तर पर आधारित दृश्य। चुप रहने पर सीधी रेखा।':'आवाज़ के स्तर का दृश्य उपलब्ध नहीं है।'}</p>
      <p data-redesign-live-text>{draft.text||'आपकी बात यहाँ दिखाई देगी।'}</p>
      <button className="r-primary" onClick={()=>{if(listening){setListening(false);capture.current?.stop();}else{stopOperations();setStage('review');}}}>मेरी बात पूरी हुई</button>
      <button className="r-secondary" onClick={()=>{stopOperations();setStage('review');}}>रोकें और लिखें</button>
    </section>}
    {stage==='review'&&<section className="r-card"><h1>क्या हमने सही समझा?</h1><label htmlFor="redesign-description">आपकी बात</label>
      <textarea id="redesign-description" maxLength={1800} rows={6} value={draft.text} onChange={e=>{const value=e.currentTarget.value;setDraft(d=>editDraft(value,d));setCanContinue(false);}} placeholder="यहाँ पूरी घटना बताइए…"/>
      <p className="r-small">असली OTP, PIN, नाम, पता या खाते की जानकारी न दें।</p>
      <button className="r-primary" onClick={review}>जाँच करें</button>
      <button className="r-secondary" onClick={()=>void startMic(canContinue)}>{canContinue?'और बोलिए':'दोबारा बोलिए'}</button>
    </section>}
    {stage==='consent'&&<section className="r-card"><h1>AI जाँच की अनुमति</h1><p>नीचे दिखाया गया सीमित विवरण ऑनलाइन Groq सेवा को भेजा जाएगा। छिपाने की कोशिश के बाद भी सभी निजी जानकारी हटने की गारंटी नहीं है। जरूरत हो तो सुधारें।</p>
      {capability==='synthetic-only'&&<p>यह सेटअप केवल पहले से तय काल्पनिक परीक्षणों के लिए है।</p>}<blockquote className="r-preview">{preview}</blockquote>
      <button className="r-primary" onClick={()=>void investigate()}>अनुमति दें और AI से जाँचें</button>
      <button className="r-secondary" onClick={edit}>विवरण सुधारें</button><button className="r-secondary" onClick={localResult}>ऑनलाइन भेजे बिना जाँचें</button>
    </section>}
    {stage==='investigating'&&<section className="r-card"><h1>आपकी बात की जाँच हो रही है</h1><p role="status">AI पूरे विवरण को समझकर कारण और बचाव बता रहा है।</p><progress aria-label="AI जाँच जारी है"/><p>जाँच पूरी होने तक संदिग्ध भुगतान या जानकारी न दें।</p><button className="r-secondary" onClick={localResult}>AI रोकें और स्थानीय मदद देखें</button></section>}
    {stage==='result'&&<>
      {draft.text.trim()&&<section className="r-card"><p className="r-eyebrow">{report?'AI की समीक्षा':'सीमित स्थानीय समीक्षा'}</p><h1>{urgent?'पहले जरूरी मदद लें':VERDICT[risk]}</h1>{!urgent&&report&&<p>{report.summary}</p>}
        <button className="r-primary" disabled={!inactive||audioStatus==='playing'||audioStatus==='loading'} onClick={speak}>सारांश सुनें</button>
        {(audioStatus==='playing'||audioStatus==='loading')&&<button className="r-secondary" onClick={stopPlayback}>आवाज़ रोकें</button>}
        {audioStatus==='failed'&&<p role="status">आवाज़ नहीं चल सकी। लिखी सलाह देखें।</p>}{audioNotice&&<p role="status">{audioNotice}</p>}
        {!inactive&&<p className="r-small">सारांश सुनने के लिए ऊपर कॉल बंद होने की पुष्टि करें।</p>}
        <button className="r-secondary" onClick={edit}>अपनी बात सुधारें</button>
      </section>}
      <section className="r-card"><h2>नुकसान या जानकारी देने की जाँच</h2>{report?.harm.length? <p>AI को संभावित नुकसान या जानकारी देने के संकेत मिले हैं। नीचे खुद पुष्टि करें; मदद लेने में देर न करें।</p>:null}{guidance.harm.questions.map(kind=><fieldset key={kind}><legend>{kind==='credential'&&guidance.offerExposureQuestion?EXPOSURE_QUESTION:HARM_QUESTION[kind]}</legend><div className="r-answers">{(['yes','no','unknown'] as const).map(v=><button className="r-secondary" aria-pressed={answers[kind]===v} key={v} onClick={()=>answer(kind,v)}>{ANSWER[v]}</button>)}</div>{guidance.harm.contradictions.includes(kind)&&<p className="r-small">दो अलग बातें मिलीं। जरूरी मदद जारी है। पहले विवरण सुधारें; फिर सही उत्तर चुनें।</p>}</fieldset>)}</section>
      {report?.clarification&&<section className="r-card"><h2>एक बात और स्पष्ट करें</h2><p>{report.clarification}</p><button className="r-secondary" onClick={edit}>अपनी बात में जवाब जोड़ें</button></section>}
      {draft.text.trim()&&<ReportView report={report} risk={risk} description={draft.text} analysis={local} actions={actions} mode={report?'ai':'local'}/>}
      {report&&report.topic!=='other'&&<section className="r-card"><h2>अतिरिक्त आधिकारिक स्रोत</h2><button className="r-secondary" onClick={()=>void publicResearch()} disabled={Boolean(researchRequest.current)}>सार्वजनिक जानकारी देखें</button><p role="status">{researchStatus}</p>{research?.articles.map(a=><p key={a.id}><a href={a.url} target="_blank" rel="noreferrer noopener">{a.title} — {a.published}</a></p>)}</section>}
      <section className="r-card"><h2>भरोसेमंद व्यक्ति से बात करें</h2><a className="r-primary r-link" href={HANDOFF.family} target="_blank" rel="noreferrer noopener">परिवार से मदद लें</a><p className="r-small">सिर्फ सामान्य मदद का संदेश खुलेगा। आपकी निजी रिपोर्ट नहीं भेजी जाएगी।</p></section>
    </>}
    <footer className="r-small">कोई खाता नहीं। इस ऐप में घटना का इतिहास नहीं रखा जाता। यह कॉल करने वाले की पहचान का प्रमाण नहीं है।</footer>
  </main>;
}
