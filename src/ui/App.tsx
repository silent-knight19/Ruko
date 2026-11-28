import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { initialIncident, incidentReducer, incidentGuidance, canUseContext, incidentAudioPlan, isCurrentPlayback, playbackToken, isCurrentRecognition, recognitionToken, revisionToken } from '../app/incident';
import { descriptionEvent, editDraft, emptyDraft } from '../app/description';
import { analyze } from '../domain/analyze';
import { SpeechCapture, browserRecognitionFactory, speechAvailability } from '../voice/speech';
import type { SpeechEnd } from '../voice/speech';
import type { IncidentEvent, IncidentState, OperationToken } from '../app/incident';
import { DISCLAIMER, PRIVACY, SCENARIOS } from '../content/hindi';
import { AssessmentBreakdown,Baseline, Prevention, Reporting, Questions, Urgent, Verdict } from './Guidance';
import { FamilyPreview, GeneralReporting } from './Handoffs';
import { BankSupport } from './BankSupport';
import { AUDIO_COPY } from '../content/audio';
import { kokoroAssetsReady } from '../audio/availability';
import { speechDevicePolicy } from '../audio/device-policy';
import { speechCloudAvailable } from '../audio/deepgram';
import { KokoroPlayback } from '../audio/kokoro-playback';
import type { AudioStatus } from '../audio/controller';
import type { ClipId } from '../content/contracts';
import { Icon, VoiceBars } from './Visuals';
import { ContextAssist } from './ContextAssist';
import { ContextOwnership } from '../ai/ownership';
import { AgeStep,IssueStep,ScamGuideStep,ISSUE_PROMPT } from './Journey';
import type { ScamGuide } from '../content/scam-library';
import { matchScamGuide } from '../content/scam-library';
import { FloatingMic,VoiceDialog } from './FloatingVoice';
import type { Issue,JourneyStage } from './Journey';

const URGENT_AUDIO_LABEL: Partial<Record<ClipId,string>>={
  route_device:'फोन की सुरक्षा', route_loss:'पैसों की मदद', route_exposure:'बैंक की जानकारी की सुरक्षा',
  play_forward:'कॉल फॉरवर्डिंग', route_unknown:'तुरंत जाँच और मदद',
};

type View='case'|'questions'|'examples'|'report'|'family'|'privacy';
const NAV=[{view:'case',label:'जाँच',icon:'shield'},{view:'examples',label:'उदाहरण',icon:'info'},{view:'report',label:'रिपोर्ट',icon:'phone'},{view:'family',label:'परिवार',icon:'family'}] as const;
const errorCopy:Record<Exclude<SpeechEnd['reason'],'ended'|'limit'>,string>={
  unsupported:'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। लिखकर बताइए या उदाहरण चुनें।',
  insecure:'माइक के लिए HTTPS या localhost खोलें। लिखकर बताने की सुविधा उपलब्ध है।',
  denied:'माइक की अनुमति नहीं मिली। ब्राउज़र की अनुमति देखें या लिखकर बताइए।',
  network:'आवाज़ पहचान सेवा से संपर्क नहीं हुआ। फिर कोशिश करें या लिखें।',
  'no-speech':'कोई साफ़ आवाज़ नहीं मिली। फिर बोलिए या लिखें।',
  aborted:'आवाज़ पहचान रुक गई। लिखकर बताइए या दोबारा बोलिए।',
  failed:'माइक या आवाज़ पहचान उपलब्ध नहीं है। कॉल बंद करके फिर कोशिश करें या लिखें।',
};

export function App() {
  const [state,dispatch]=useReducer(incidentReducer,undefined,initialIncident);
  const [stage,setStage]=useState<JourneyStage>('age');
  const [issue,setIssue]=useState<Issue>('call');
  const [selectedGuide,setSelectedGuide]=useState<ScamGuide|null>(null);
  const [voiceDialog,setVoiceDialog]=useState(false);
  const [floatingJourney,setFloatingJourney]=useState(false);
  const dialogOrigin=useRef<{stage:JourneyStage;view:View;issue:Issue;guide:ScamGuide|null;screen:IncidentState['screen'];draft:typeof draft;showFallback:boolean;editingExample:boolean;floating:boolean;notice:string}|null>(null);
  const [draft,setDraft]=useState(emptyDraft);
  const [notice,setNotice]=useState('');
  const [view,setView]=useState<View>('case');
  const [showFallback,setShowFallback]=useState(false);
  const [editingExample,setEditingExample]=useState(false);
  const [voicePreview,setVoicePreview]=useState(emptyDraft);
  const [voiceSeconds,setVoiceSeconds]=useState(30);
  const [canContinue,setCanContinue]=useState(false);
  const [audioStatus,setAudioStatus]=useState<AudioStatus>('idle');
  const [aiPanelEpoch,setAiPanelEpoch]=useState(0);
  const [speechReady,setSpeechReady]=useState(kokoroAssetsReady);
  const speechReadyRef=useRef(kokoroAssetsReady);
  const audioRef=useRef<KokoroPlayback|null>(null);
  const captureRef=useRef<SpeechCapture|null>(null);
  const captureToken=useRef<OperationToken|null>(null);
  const stateRef=useRef<IncidentState>(state);
  const contextOwner=useRef(new ContextOwnership());
  useLayoutEffect(()=>{stateRef.current=state;},[state]);
  // Synchronously invalidate browser ownership before React applies the
  // corresponding reducer event; prevents late recognition callbacks racing a
  // reset, visibility transition, emergency or navigation in the same task.
  function send(event:IncidentEvent) {
    const current=stateRef.current;
    const next=incidentReducer(current,event);
    // An ignored/no-op event must not cancel a live browser operation or
    // clear continuation ownership while the reducer still considers it valid.
    if(next===current)return;
    if(next.revision!==current.revision||next.sessionId!==current.sessionId)contextOwner.current.invalidate();
    if(['reset','navigate','emergency','set-call-status','enter-post-call','visibility','external-handoff','describe'].includes(event.type) ||
       (event.type!=='recognition-ended' && current.recognition!=='idle' && next.recognitionGeneration!==current.recognitionGeneration)){
      captureRef.current?.cancel();
      captureToken.current=null;
      setVoicePreview(emptyDraft());
      setCanContinue(false);
    }
    stateRef.current=next;
    if(next.playbackGeneration!==current.playbackGeneration){
      const plan=incidentAudioPlan(next);
      const token=playbackToken(next);
      if(speechReadyRef.current&&plan.length>0&&document.visibilityState==='visible'){
        audioRef.current?.start(plan,()=>document.visibilityState==='visible'&&isCurrentPlayback(stateRef.current,token),token);
      }else if(event.type==='navigate'||event.type==='describe'&&next.description?.source!=='scenario'||(event.type==='set-call-status'||event.type==='enter-post-call')&&next.callStatus==='inactive')audioRef.current?.pauseForInput();
      else audioRef.current?.stop();
    }
    dispatch(event);
  }
  const brandTitle=useRef<HTMLHeadingElement>(null);
  const input=useRef<HTMLTextAreaElement>(null);
  const viewTitle=useRef<HTMLHeadingElement>(null);
  const focusView=useRef(false);
  const moreMenu=useRef<HTMLDetailsElement>(null);
  const guidance=incidentGuidance(state);
  const isResult=state.screen==='review-result'||state.screen==='action'||state.screen==='clarification';
  const isExample=state.description?.source==='scenario';
  const matchedGuide=floatingJourney&&state.description&&!isExample&&!guidance.harm.modules.length&&!guidance.offerExposureQuestion?matchScamGuide(state.description.sanitized.text):undefined;
  const audioPreview=incidentAudioPlan({...state,callStatus:'inactive',visible:true,recognition:'idle',audioIntent:{kind:'playlist',origin:'explicit'}});
  const audioAllowed=speechReady&&state.callStatus==='inactive'&&state.visible&&state.recognition==='idle'&&audioPreview.length>0;
  const audioBusy=audioStatus==='loading'||audioStatus==='playing';
  const currentView=view==='questions'&&!isResult?'case':view;
  const onCase=currentView==='case';
  const onQuestions=currentView==='questions';
  const entryView=onCase&&!isResult;
  const showAudio=audioBusy||guidance.harm.modules.length>0||onQuestions||(onCase&&state.screen!=='listening');
  const priorityQuestions=guidance.offerExposureQuestion||Boolean(state.description?.analysis.clarification&&!state.description.clarification);
  useLayoutEffect(()=>{if(stage!=='flow')document.getElementById('journey-title')?.focus();else viewTitle.current?.focus();},[stage]);
  useLayoutEffect(()=>{
    if(focusView.current){focusView.current=false;viewTitle.current?.focus();}
    // An answer can remove the only priority question. Recover focus if its
    // button was unmounted; never override focus recovered by a child panel.
    else if(state.revision>0&&document.activeElement===document.body)viewTitle.current?.focus();
  },[currentView,state.revision]);
  useEffect(()=>{
    if(currentView!=='case')return;
    if(state.screen==='input')input.current?.focus();
    else if(state.screen!=='home')viewTitle.current?.focus();
    else if(state.sessionId>1)brandTitle.current?.focus();
  },[state.screen,state.sessionId,currentView]);
  useEffect(()=>{
    const ownedContext=contextOwner.current;
    const media=new Audio();
    media.preload='none';
    audioRef.current=new KokoroPlayback(media,setAudioStatus,()=>new Worker(new URL('../audio/kokoro.worker.ts',import.meta.url),{type:'module'}));
    const policy=speechDevicePolicy(navigator,kokoroAssetsReady,typeof WebAssembly!=='undefined',window.crossOriginIsolated);
    const capabilityCheck=new AbortController();
    speechReadyRef.current=policy.allowLocal;setSpeechReady(policy.allowLocal);
    if(policy.prefer==='local'&&document.visibilityState==='visible')audioRef.current.warmup();
    // Cloud-only builds and memory-constrained devices can play reviewed
    // server audio without fetching Kokoro. Capability discovery is not synthesis.
    if(!policy.allowLocal)void speechCloudAvailable(fetch,capabilityCheck.signal).then(ready=>{
      if(!capabilityCheck.signal.aborted){speechReadyRef.current=ready;setSpeechReady(ready);}
    });
    const factory=browserRecognitionFactory(window);
    // The adapter owns a single browser recognition instance at a time.
    // No getUserMedia, recording, uploads or third-party API is added.
    if(factory)captureRef.current=new SpeechCapture(factory,{
      update: update=>{
        const token=captureToken.current;
        if(token && isCurrentRecognition(stateRef.current,token)){
          setVoicePreview(update.description);
          setVoiceSeconds(update.secondsLeft);
        }
      },
      end: result=>{
        const token=captureToken.current;
        captureToken.current=null;
        if(!token || !isCurrentRecognition(stateRef.current,token))return;
        setVoiceSeconds(result.secondsLeft);
        setCanContinue(result.canContinue);
        // The failed-voice fallback is immediately visible; never require
        // another permission prompt before revealing typed/scenario help.
        if(!result.final)setShowFallback(true);
        if(result.final){
          const analysis=analyze(result.final);
          if(analysis){
            send({type:'recognition-ended',token,result:{sanitized:result.final,analysis},suppressAutoplay:!result.nativeEnded});
            setVoiceDialog(false);dialogOrigin.current=null;
          }else send({type:'recognition-ended',token});
        }else{
          send({type:'recognition-ended',token});
          if(result.provisional){
            setDraft(result.provisional);
            setNotice('आखिरी शब्द पक्के नहीं मिले। छिपाया हुआ विवरण सुधारकर आकलन देखें।');
          }
        }
        if(result.reason==='limit')setNotice('30 सेकंड की सीमा पूरी हुई। विवरण जाँचिए या नया प्रयास करें।');
        else if(result.reason!=='ended' && !result.provisional)setNotice(errorCopy[result.reason]);
        else if(!result.final && !result.provisional)setNotice('कोई पक्का विवरण नहीं मिला। दोबारा बोलिए या लिखिए।');
      },
    });
    const onVisibility=()=>send({type:'visibility',visible:document.visibilityState==='visible'});
    const onPageHide=()=>send({type:'visibility',visible:false});
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pagehide',onPageHide);
    onVisibility();
    return ()=>{
      ownedContext.invalidate();
      capabilityCheck.abort();audioRef.current?.dispose();audioRef.current=null;
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',onPageHide);
      captureToken.current=null;
      captureRef.current?.dispose();captureRef.current=null;
    };
  },[]);
  function changeView(next:View){
    if(next===currentView)return;
    // View changes cancel media synchronously without discarding incident facts or draft.
    send({type:'external-handoff'});setVoiceDialog(false);dialogOrigin.current=null;
    if(moreMenu.current)moreMenu.current.open=false;
    focusView.current=true;setView(next);
  }
  function reset(toIssue=true){
    setVoiceDialog(false);setFloatingJourney(false);dialogOrigin.current=null;
    if(moreMenu.current)moreMenu.current.open=false;
    setSelectedGuide(null);setStage(toIssue?'issue':'flow');setIssue('call');setView('case');send({type:'reset'});setDraft(emptyDraft());setNotice('');setShowFallback(false);setEditingExample(false);
    if(!toIssue)send({type:'enter-post-call'});
  }
  function chooseIssue(value:Issue){
    setFloatingJourney(false);setSelectedGuide(null);setIssue(value);setStage('flow');setView('case');setNotice('');
    send({type:'enter-post-call'});
    // Only the explicit actual-loss choice is a factual harm answer. All other
    // choices personalize the prompt, not the detector or risk classification.
    if(value==='loss')send({type:'answer-harm',kind:'loss',answer:'yes'});
  }
  function openFloating(){
    if(voiceDialog||!stateRef.current.visible)return;
    const now=stateRef.current;
    if(now.description?.source==='scenario'){
      // A deliberate new real incident should not inherit fictional facts.
      reset(false);setIssue('other');
    }
    else {
      dialogOrigin.current={stage,view:currentView,issue,guide:selectedGuide,screen:now.screen,draft,showFallback,editingExample,floating:floatingJourney,notice};
      if(stage!=='flow'){setIssue('other');setSelectedGuide(null);setStage('flow');send({type:'enter-post-call'});}
      setView('case');
      if(now.screen==='review-result'||now.screen==='action'||now.screen==='clarification')send({type:'navigate',screen:'home'});
      else if(now.recognition==='idle'&&stage==='flow')send({type:'external-handoff'});
    }
    setNotice('');setFloatingJourney(true);setVoiceDialog(true);
  }
  function closeFloating(){
    send({type:'external-handoff'});setVoiceDialog(false);setNotice('');
    const origin=dialogOrigin.current;dialogOrigin.current=null;
    if(!origin)return;
    setStage(origin.stage);setView(origin.view);setIssue(origin.issue);setSelectedGuide(origin.guide);
    if(origin.screen!=='listening')send({type:'navigate',screen:origin.screen});
    setFloatingJourney(origin.floating);setDraft(origin.draft);setShowFallback(origin.showFallback);setEditingExample(origin.editingExample);setNotice(origin.notice);
  }
  function emergencyHelp(){
    if(stateRef.current.description?.source==='scenario')reset(false);
    setVoiceDialog(false);setFloatingJourney(false);dialogOrigin.current=null;
    setSelectedGuide(null);setStage('flow');setIssue('loss');setView('case');send({type:'enter-post-call'});send({type:'emergency'});setNotice('');setDraft(emptyDraft());setShowFallback(false);setEditingExample(false);
  }
  function mic(continuation=false){
    const current=stateRef.current;
    if(current.description?.source==='scenario'){
      reset(false);
      setNotice('काल्पनिक उदाहरण साफ़ किया गया। अपने मामले के लिए फिर बोलिए।');
      return;
    }
    if(current.callStatus!=='inactive'||!current.visible||document.visibilityState!=='visible'){
      setNotice('आवाज़ अभी उपलब्ध नहीं है। पेज खोलकर फिर कोशिश करें या लिखें।');
      return;
    }
    const failure=speechAvailability(window.isSecureContext, browserRecognitionFactory(window));
    if(failure){setNotice(errorCopy[failure]);setShowFallback(true);return;}
    if(current.recognition!=='idle')return;
    const adapter=captureRef.current;
    if(!adapter){setNotice(errorCopy.unsupported);return;}
    // A deliberate new attempt resets the cumulative capture budget. Only
    // explicit continuation retains finalized segments from the last instance.
    const next=incidentReducer(current,{type:'start-recognition'});
    if(next===current)return;
    contextOwner.current.invalidate();
    audioRef.current?.pauseForInput();
    captureToken.current=recognitionToken(next);
    stateRef.current=next;
    dispatch({type:'start-recognition'});
    setVoicePreview(emptyDraft());
    setVoiceSeconds(Math.ceil((continuation?adapter.remainingMs:30_000)/1000));
    setCanContinue(false);setNotice('');
    const error=adapter.start(continuation);
    if(error){
      captureToken.current=null;
      send({type:'cancel-recognition'});
      setNotice(errorCopy[error]);
      setShowFallback(true);
    }
  }
  function stopMic(){
    const token=captureToken.current;
    if(!token||!isCurrentRecognition(stateRef.current,token))return;
    captureRef.current?.stop();
    send({type:'stop-recognition',token});
  }
  function cancelMic(){
    captureRef.current?.cancel();
    captureToken.current=null;
    setVoicePreview(emptyDraft());
    setCanContinue(false);
    send({type:'cancel-recognition'});
    setNotice('आवाज़ पहचान रद्द की गई। लिखकर बताइए या दोबारा बोलिए।');
  }
  function openInput(edit=false){
    setView('case');setNotice('');setShowFallback(false);
    if(!edit&&isExample){
      reset(false);send({type:'navigate',screen:'input'});return;
    }
    setEditingExample(edit&&isExample);
    setDraft(edit&&state.description?state.description.sanitized:emptyDraft());
    send({type:'navigate',screen:'input'});
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const next=descriptionEvent(state,draft,editingExample?'scenario':'typed');
    if(!next){setNotice('कुछ लिखिए या उदाहरण चुनें। खाली विवरण का आकलन नहीं किया गया।');return;}
    setView('case');send(next);setVoiceDialog(false);dialogOrigin.current=null;if(editingExample)send({type:'enter-post-call'});setDraft(emptyDraft());setNotice('');setEditingExample(false);
  }
  function chooseExample(text:string){
    const next=descriptionEvent(state,editDraft(text,emptyDraft()),'scenario');
    if(next){setFloatingJourney(false);setVoiceDialog(false);dialogOrigin.current=null;setView('case');send(next);send({type:'enter-post-call'});setDraft(emptyDraft());setShowFallback(false);setNotice('');setEditingExample(false);}
  }
  const reviewControls=state.description?(<details key={state.sessionId+':'+state.revision} className="panel review-panel" open={!state.description.confirmed}><summary id="review-title">{state.description.confirmed?'अपना विवरण देखें या सुधारें':'क्या मैंने सही समझा?'}</summary>
        <p className="transcript" data-transcript>{state.description.sanitized.text}</p>
        {state.description.sanitized.masks.length>0&&<p>गोपनीय जानकारी छिपाने की कोशिश की गई है। उसे फिर से न लिखें।</p>}
        {!state.description.confirmed&&<button type="button" className="primary"
          onClick={()=>send({type:'confirm-description',token:revisionToken(state)})}><Icon name="check"/>हाँ, सही है</button>}
        <button type="button" className="secondary" onClick={()=>openInput(true)}>विवरण सुधारें</button>
        {state.description.source==='voice'&&<>
          {canContinue&&<button type="button" className="primary secondary" onClick={()=>mic(true)}>और बोलिए</button>}
        </>}
        <details className="retry-options"><summary>फिर से बताएं</summary>
          {state.description.source==='voice'&&<button type="button" className="secondary" onClick={()=>mic(false)}>दोबारा बोलिए</button>}
          <button type="button" className="secondary" onClick={()=>openInput()}>दोबारा लिखिए</button>
        </details>
        {!isExample&&<p>नुकसान के पुराने जवाब बने रहेंगे। अलग मामले के लिए नया मामला चुनें।</p>}
      </details>):null;
  const audioControls=showAudio?(<section className="audio-panel compact-audio" aria-label="आवाज़ में सलाह">
      {!entryView&&<p className="post-call-note">कॉल चालू हो तो पहले काटें।</p>}
      <button type="button" className="secondary" disabled={!audioAllowed} aria-describedby="audio-status"
        onClick={()=>send({type:'replay'})}><Icon name="sound"/>{speechReady?'सलाह सुनिए / फिर सुनिए':'सलाह सुनिए (अभी उपलब्ध नहीं)'}</button>
      {audioBusy&&<button type="button" className="secondary" onClick={()=>send({type:'stop-audio'})}>सलाह बंद करें</button>}
      <p id="audio-status" role="status">{!speechReady?'आवाज़ उपलब्ध नहीं है। लिखी सलाह पढ़ें।':
        !audioAllowed?'माइक बंद होने पर सलाह सुनें।':
        audioStatus==='failed'?'आवाज़ नहीं चल सकी। फिर सुनिए या लिखी सलाह पढ़ें।':
        audioStatus==='loading'?'हिंदी आवाज़ तैयार हो रही है।':audioStatus==='playing'?'हिंदी सलाह चल रही है।':''}</p>
      {audioPreview.length>0&&<details><summary>सलाह के शब्द और अन्य आवाज़ विकल्प</summary>
        {audioPreview.map(clip=><p key={clip}>{AUDIO_COPY[clip]}</p>)}
        {guidance.harm.modules.length>0&&audioPreview.map(clip=><button type="button" className="secondary" key={clip}
          disabled={!audioAllowed} onClick={()=>send({type:'replay',clip})}>सुनिए: {URGENT_AUDIO_LABEL[clip]??AUDIO_COPY[clip]}</button>)}
      </details>}
    </section>):null;
  const voicePanel=(<section className="panel voice-panel" aria-label="विवरण देने के तरीके">
      {state.screen==='input'&&<h2>आपका विवरण</h2>}
      <p id="voice-status" className="voice-status">{state.screen==='listening'?'सुन रहे हैं।': 'कॉल चालू हो तो पहले काटें। आवाज़ पहचान के लिए ब्राउज़र ऑनलाइन सेवा इस्तेमाल कर सकता है।'}</p>
      <p className="privacy-callout" id="privacy"><Icon name="lock"/>OTP, PIN, कार्ड या आधार नंबर न बताएं।{state.screen==='listening'&&' ब्राउज़र आवाज़ ऑनलाइन भेज सकता है।'}</p>
      {state.screen!=='listening'&&<div className="entry-actions">
        <button type="button" className="primary mic" aria-describedby="voice-status privacy" onClick={()=>mic()}><span className="mic-symbol"><Icon name="mic"/></span>बोलिए</button>
        {state.screen!=='input'&&<button type="button" className="secondary write-action" onClick={()=>openInput()}><Icon name="write"/>लिखकर बताइए</button>}
      </div>}
      {state.screen==='listening'&&<div className="capture-panel">
        <div className="capture-meter"><span className="capture-orb"><Icon name="mic"/></span><VoiceBars listening={state.recognition==='listening'}/></div>
        <p className="capture-status">सुनने की स्थिति: {state.recognition==='stopping'?'रुक रहा है':'सुन रहे हैं'}</p>
        <p data-voice-timer>बाकी समय: {voiceSeconds} सेकंड (कुल सीमा 30 सेकंड)</p>
        <progress className="voice-progress" aria-label="बोलने का बाकी समय" max={30} value={Math.max(0,Math.min(30,voiceSeconds))}/>
        <p className="transcript" data-voice-interim aria-live="off">{voicePreview.text||'आपकी आवाज़ के शब्द यहाँ दिखेंगे।'}</p>
        <p>यह अभी अंतिम विवरण नहीं है।</p>
        <button type="button" className="primary" disabled={state.recognition==='stopping'} onClick={stopMic}>बात पूरी हुई</button>
        <button type="button" className="secondary" onClick={cancelMic}>रद्द करें</button>
      </div>}
      {state.screen==='input'&&<form onSubmit={submit}>
        {editingExample&&<p>आप काल्पनिक उदाहरण सुधार रहे हैं, नया असली मामला नहीं।</p>}
        {!editingExample&&state.description&&<p>नुकसान के पुराने जवाब बने रहेंगे। अलग मामले के लिए नया मामला चुनें।</p>}
        <label htmlFor="description">क्या कहा गया था? अपने शब्दों में लिखिए।</label>
        <textarea ref={input} id="description" name="description" rows={5} value={draft.text} maxLength={4000}
          autoComplete="off" spellCheck={false} aria-describedby="privacy"
          onChange={event=>setDraft(editDraft(event.currentTarget.value,draft))}/>
        {draft.masks.length>0&&<p>कुछ गोपनीय जानकारी छिपाई गई है। असली कोड फिर से न लिखें।</p>}
        <button type="submit" className="primary">आकलन देखिए</button>
      </form>}
      {showFallback&&state.screen==='input'&&<button type="button" className="secondary" onClick={()=>changeView('examples')}>उदाहरण / स्थिति चुनें</button>}
    </section>);
  return <main className="shell" aria-labelledby="ruko-title" data-app="ruko" data-screen={state.screen} data-view={currentView} data-stage={stage}
    onClickCapture={event=>{
      // Existing official links remain user-initiated. Before an external
      // handoff, abort recognition and invalidate any future audio queue.
      if(event.target instanceof Element && event.target.closest('a[data-handoff],button[data-handoff-copy]'))
        send({type:'external-handoff'});
    }} onAuxClickCapture={event=>{
      if(event.button===1&&event.target instanceof Element&&event.target.closest('a[data-handoff]'))send({type:'external-handoff'});
    }} onContextMenuCapture={event=>{
      if(event.target instanceof Element&&event.target.closest('a[data-handoff]'))send({type:'external-handoff'});
    }}>
    <div className="topbar"><header className="brand">
      <div className="brand-identity"><span className="brand-mark"><Icon name="shield"/></span>
        <div><h1 id="ruko-title" ref={brandTitle} tabIndex={-1}>रुको <span lang="en">Ruko</span></h1><p className="brand-subtitle">सावधानी पहले</p></div>
      </div>

    </header>
    <button type="button" className="emergency primary" onClick={emergencyHelp}>
      <Icon name="alert"/>पैसे भेज दिए या खाते से कटे?<Icon name="arrow"/>
    </button></div>

    <p role="status" className="status" aria-live="polite">{notice}</p>
    {stage==='age'?<AgeStep advance={()=>setStage('issue')}/>:stage==='issue'?<IssueStep choose={chooseIssue} openGuide={guide=>{setSelectedGuide(guide);setStage('guide');}} practice={()=>{setStage('flow');send({type:'enter-post-call'});changeView('examples');}}/>:stage==='guide'&&selectedGuide?<ScamGuideStep guide={selectedGuide} back={()=>{setSelectedGuide(null);setStage('issue');}} describe={chooseIssue} urgent={()=>chooseIssue('loss')}/>:<>
    <div className="view-heading"><h2 ref={viewTitle} tabIndex={-1}>{currentView==='examples'?'काल्पनिक उदाहरण':currentView==='report'?'रिपोर्ट और सहायता':currentView==='family'?'परिवार से मदद':currentView==='privacy'?'आपकी गोपनीयता':onQuestions?'कुछ जरूरी बातें':state.screen==='listening'?'आप बोल रहे हैं':isResult?'आपका आकलन':ISSUE_PROMPT[issue]}</h2>
      {currentView!=='case'&&<button type="button" className="quiet back-link" onClick={()=>changeView('case')}>जाँच पर वापस</button>}
    </div>

    <Urgent guidance={guidance} example={isExample}/>
    {guidance.harm.modules.length>0&&audioControls}
    {isExample&&<p className="panel example-banner" data-example>यह एक काल्पनिक उदाहरण है, आपका असली मामला नहीं।</p>}
    {onCase&&!isResult?<div className={'workspace'+(!guidance.harm.modules.length&&state.screen==='home'?' workspace-split':'')}>
      {state.screen==='home'&&!guidance.harm.modules.length&&<section className="panel home-safety">
        <h2>पहले रुकिए।</h2><Baseline/>
      </section>}
      <div className="interaction">
    {!voiceDialog&&!isResult&&voicePanel}

      </div>
    </div>:null}
    {onCase&&isResult&&state.description&&<Verdict state={state}/>}
    {isResult&&(onQuestions||onCase&&priorityQuestions)&&<div id="incident-questions">
      <Questions key={state.sessionId+':'+state.revision+':'+(onQuestions?'all':'priority')} state={state} guidance={guidance} dispatch={send} priorityOnly={!onQuestions}/>
    </div>}
    {onCase&&isResult&&matchedGuide&&<section className="panel cached-answer" data-matched-guide={matchedGuide.id} aria-labelledby="cached-title"><p className="section-kicker"><Icon name="check"/>आपके शब्दों से जुड़ा विषय</p><h2 id="cached-title">{matchedGuide.title}</h2><p>यह सामान्य जानकारी है, आपके मामले का अलग से आकलन ऊपर है।</p><p>{matchedGuide.explanation}</p><ol className="guide-steps">{matchedGuide.steps.map(step=><li key={step}>{step}</li>)}</ol></section>}
    {onCase&&isResult&&state.description&&<div className="assessment-grid">
      {!guidance.harm.modules.length&&<><Prevention guidance={guidance}/>{audioControls}</>}
      {!state.description.confirmed&&reviewControls}
    </div>}
    {!guidance.harm.modules.length&&!(onCase&&isResult&&state.description)&&!entryView&&audioControls}
    {onCase&&isResult&&!state.description&&<button type="button" className="secondary" onClick={()=>openInput()}>लिखकर बताइए</button>}
    {onCase&&isResult&&state.description&&<AssessmentBreakdown state={state}/>}
    {floatingJourney&&onCase&&isResult&&!matchedGuide&&canUseContext(state)&&<ContextAssist liveOnly key={'live:'+state.sessionId+':'+state.revision} state={state} current={()=>stateRef.current} owner={contextOwner.current} dispatch={send}/>}
    {onCase&&isResult&&<div className="next-steps">
      <button type="button" data-result-view="questions" className="primary" onClick={()=>changeView('questions')}>जरूरी सवाल देखें<Icon name="arrow"/></button>
      {!isExample&&<button type="button" className="secondary" data-share-report-open onClick={()=>changeView('family')}><Icon name="family"/>किसी से मदद लें / रिपोर्ट साझा करें</button>}
      {!isExample&&<button type="button" className="secondary" data-bank-support-open onClick={()=>changeView('report')}><Icon name="phone"/>अपने बैंक से मदद लें</button>}
      
    </div>}

    {currentView==='examples'&&<section className="panel scenario-panel" data-scenarios>
      <p className="section-kicker"><Icon name="info"/> अभ्यास करें</p>
      <p>ये काल्पनिक स्थितियाँ हैं। उदाहरण चुनने से पिछला मामला साफ़ होगा।</p>
      <div className="scenario-grid">{SCENARIOS.map(s=><button type="button" key={s.id} className="secondary scenario-card" data-example-id={s.id}
        onClick={()=>chooseExample(s.text)}>{s.label}<Icon name="arrow"/></button>)}</div>
    </section>}
    {currentView==='report'&&<div className="report-view">
      {isResult&&state.description&&!guidance.harm.modules.length?<Reporting guidance={guidance} state={state} dispatch={send}/>:!guidance.harm.modules.length?<GeneralReporting expanded/>:null}
      <p className="support-hint">असली जानकारी केवल खुद खोली गई आधिकारिक सेवा पर दें। Ruko अपने आप कोई रिपोर्ट नहीं भेजता।</p>
      <BankSupport key={state.sessionId} state={state} friend={()=>changeView('family')}/>
      {isResult&&<button type="button" className="secondary" data-result-view="questions" onClick={()=>changeView('questions')}>जरूरी सवाल देखें</button>}
    </div>}
    {currentView==='family'&&<FamilyPreview key={state.sessionId} expanded state={state} example={isExample} trustedDevice={guidance.harm.modules.includes('DEVICE')||guidance.harm.modules.includes('FORWARD')}/>}
    {currentView==='family'&&<button type="button" className="secondary" data-bank-support-open onClick={()=>changeView('report')}><Icon name="phone"/>अपने बैंक से मदद लें</button>}
    {currentView==='privacy'&&<section className="panel privacy-footer"><p>{PRIVACY}</p><p>{DISCLAIMER}</p><p>तत्काल शारीरिक खतरे में स्थानीय आपातकालीन मदद लें।</p></section>}
    {state.emergency&&<button type="button" className="quiet" onClick={()=>send({type:'dismiss-emergency'})}>आपातकालीन मदद का अनुरोध बंद करें</button>}


    <div className="utility-footer">
      {entryView&&state.screen==='home'&&<button type="button" className="quiet change-issue" onClick={()=>reset()}>समस्या बदलें</button>}
      {isResult&&<button type="button" className="quiet reset-button" onClick={()=>reset()}><Icon name="reset"/>नया मामला / सब साफ़ करें</button>}
      <details ref={moreMenu} className="more-menu" onToggle={event=>{if(!event.currentTarget.open){const ai=event.currentTarget.querySelector<HTMLDetailsElement>('.experimental-ai');if(ai)ai.open=false;}}}><summary>और मदद व विकल्प</summary>
        {entryView&&!guidance.harm.modules.length&&audioControls}
        {onCase&&isResult&&state.description?.confirmed&&reviewControls}
        {!floatingJourney&&onCase&&isResult&&canUseContext(state)&&<details key={state.sessionId+':'+state.revision} className="panel experimental-ai" onToggle={event=>{if(!event.currentTarget.open){contextOwner.current.invalidate();setAiPanelEpoch(v=>v+1);}}}><summary>अतिरिक्त AI परीक्षण (काल्पनिक)</summary><ContextAssist key={state.sessionId+':'+state.revision+':'+aiPanelEpoch} state={state} current={()=>stateRef.current} owner={contextOwner.current} dispatch={send}/></details>}
        {!isResult&&<button type="button" className="quiet reset-button" onClick={()=>reset()}><Icon name="reset"/>नया मामला / सब साफ़ करें</button>}
        <nav className="main-nav" aria-label="अन्य मदद">{NAV.map(item=><button type="button" key={item.view} data-nav={item.view}
          aria-current={(currentView==='questions'?'case':currentView)===item.view?'page':undefined}
          onClick={()=>changeView(item.view)}><Icon name={item.icon}/>{item.label}</button>)}</nav>
        <button type="button" className="quiet" data-nav-utility="privacy" aria-current={currentView==='privacy'?'page':undefined} onClick={()=>changeView('privacy')}><Icon name="lock"/>गोपनीयता और सीमाएँ</button>
      </details>
    </div>
    </>}
    {voiceDialog&&<VoiceDialog close={closeFloating} emergency={emergencyHelp}>{notice&&<p className="status" role="status">{notice}</p>}{voicePanel}</VoiceDialog>}
    {stage!=='age'&&<FloatingMic open={openFloating}/>}
    <footer className="app-footer"><p>यह सावधानी की सलाह है, पक्का फैसला नहीं। आर्थिक धोखाधड़ी की मदद: 1930।</p></footer>
  </main>;
}
