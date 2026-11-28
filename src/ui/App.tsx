import { useEffect, useReducer, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { initialIncident, incidentReducer, incidentGuidance, revisionToken } from '../app/incident';
import { descriptionEvent, editDraft, emptyDraft } from '../app/description';
import { DISCLAIMER, PRIVACY, SCENARIOS } from '../content/hindi';
import { Baseline, FamilyPreview, Prevention, Questions, Urgent, Verdict } from './Guidance';
import type { CallStatus } from '../domain/types';

const CALL_OPTIONS: readonly [CallStatus,string][] = [['active','हाँ'],['inactive','नहीं / कॉल काट दी'],['unknown','पता नहीं']];
export function App() {
  const [state,dispatch]=useReducer(incidentReducer,undefined,initialIncident);
  const [draft,setDraft]=useState(emptyDraft);
  const [notice,setNotice]=useState('');
  const [examples,setExamples]=useState(false);
  const [editingExample,setEditingExample]=useState(false);
  const brandTitle=useRef<HTMLHeadingElement>(null);
  const gate=useRef<HTMLFieldSetElement>(null);
  const screenTitle=useRef<HTMLHeadingElement>(null);
  const input=useRef<HTMLTextAreaElement>(null);
  const guidance=incidentGuidance(state);
  const isResult=state.screen==='review-result'||state.screen==='action'||state.screen==='clarification';
  const isExample=state.description?.source==='scenario';
  useEffect(()=>{
    if(state.screen==='input')input.current?.focus();
    else if(state.screen!=='home')screenTitle.current?.focus();
    else if(state.sessionId>1)brandTitle.current?.focus();
  },[state.screen,state.sessionId]);
  useEffect(()=>{
    const onVisibility=()=>dispatch({type:'visibility',visible:document.visibilityState==='visible'});
    document.addEventListener('visibilitychange',onVisibility);
    return ()=>document.removeEventListener('visibilitychange',onVisibility);
  },[]);
  function reset(){
    dispatch({type:'reset'});setDraft(emptyDraft());setNotice('');setExamples(false);setEditingExample(false);
  }
  function mic(){
    if(state.callStatus!=='inactive'){
      setNotice('पहले बताइए कि संदिग्ध कॉल अभी चालू है या नहीं। आवाज़ बंद है।');
      gate.current?.focus();return;
    }
    setNotice('अभी आवाज़ से बताने की सुविधा उपलब्ध नहीं है। लिखकर बताइए या उदाहरण चुनें।');
  }
  function openInput(edit=false){
    setNotice('');setExamples(false);
    if(!edit&&isExample){
      reset();dispatch({type:'navigate',screen:'input'});return;
    }
    setEditingExample(edit&&isExample);
    setDraft(edit&&state.description?state.description.sanitized:emptyDraft());
    dispatch({type:'navigate',screen:'input'});
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const next=descriptionEvent(state,draft,editingExample?'scenario':'typed');
    if(!next){setNotice('कुछ लिखिए या उदाहरण चुनें। खाली विवरण का आकलन नहीं किया गया।');return;}
    dispatch(next);setDraft(emptyDraft());setNotice('');setEditingExample(false);
  }
  function chooseExample(text:string){
    const next=descriptionEvent(state,editDraft(text,emptyDraft()),'scenario');
    if(next){dispatch(next);setDraft(emptyDraft());setExamples(false);setNotice('');setEditingExample(false);}
  }
  return <main className="shell" aria-labelledby="ruko-title" data-app="ruko" data-screen={state.screen}>
    <header className="brand"><p className="eyebrow">सावधानी पहले</p><h1 id="ruko-title" ref={brandTitle} tabIndex={-1}>रुको <span lang="en">(Ruko)</span></h1>
      <p>कॉल या मैसेज में क्या कहा गया, बताइए।</p></header>
    <button type="button" className="emergency primary" onClick={()=>{
      if(isExample)reset();
      dispatch({type:'emergency'});setNotice('');setDraft(emptyDraft());setExamples(false);setEditingExample(false);
    }}>
      पैसे भेज दिए या खाते से कटे?
    </button>
    {isResult&&<h2 className="screen-title" tabIndex={-1} ref={screenTitle}>{guidance.harm.modules.length?'अभी जरूरी मदद':'आपका आकलन'}</h2>}
    <Urgent guidance={guidance} example={isExample}/>
    {isResult&&isExample&&<p className="panel" data-example>यह एक काल्पनिक उदाहरण है, आपका असली मामला नहीं।</p>}
    {isResult&&state.description&&<Verdict state={state}/>}
    {!isResult&&!guidance.harm.modules.length&&<section className="panel"><h2>पहले सुरक्षित कदम उठाइए</h2><Baseline/></section>}
    <fieldset className="panel gate" ref={gate} tabIndex={-1} aria-describedby="gate-help">
      <legend>क्या संदिग्ध कॉल अभी चालू है?</legend>
      <div className="choices">{CALL_OPTIONS.map(([status,label])=><button type="button" key={status} aria-pressed={state.callStatus===status}
        onClick={()=>{dispatch({type:'set-call-status',status});setNotice('');}}>{label}</button>)}</div>
      <p id="gate-help">अगर कॉल चालू है, पहले काटिए। अगर सिर्फ मैसेज आया है, ‘नहीं / कॉल काट दी’ चुनें।</p>
      {state.callStatus!=='inactive'&&<p className="warning">आवाज़ बंद है। लिखकर मदद ले सकते हैं।</p>}
    </fieldset>
    <p role="status" className="status" aria-live="polite">{notice}</p>
    {!isResult&&<section className="panel" aria-label="विवरण देने के तरीके">
      <button type="button" className="primary mic" aria-describedby="voice-status" onClick={mic}>बोलिए</button>
      <p id="voice-status">आवाज़ की सुविधा अभी उपलब्ध नहीं है।</p>
      <p>OTP, PIN, कार्ड या आधार नंबर न लिखें या बोलें।</p>
      {state.screen!=='input'&&<button type="button" className="primary secondary" onClick={()=>openInput()}>लिखकर बताइए</button>}
      {state.screen==='input'&&<form onSubmit={submit}>
        {editingExample&&<p>आप काल्पनिक उदाहरण सुधार रहे हैं, नया असली मामला नहीं।</p>}
        {!editingExample&&state.description&&<p>इसी मामले में पहले बताए नुकसान के जवाब बने रहेंगे। अलग मामले के लिए “नया मामला / सब साफ़ करें” चुनें।</p>}
        <label htmlFor="description">क्या कहा गया था? अपने शब्दों में लिखिए।</label>
        <textarea ref={input} id="description" name="description" rows={5} value={draft.text} maxLength={4000}
          autoComplete="off" spellCheck={false} aria-describedby="privacy"
          onChange={event=>setDraft(editDraft(event.currentTarget.value,draft))}/>
        {draft.masks.length>0&&<p>कुछ गोपनीय जानकारी छिपाई गई है। असली कोड फिर से न लिखें।</p>}
        <button type="submit" className="primary">आकलन देखिए</button>
      </form>}
    </section>}
    {isResult&&state.description&&<>
      <section className="panel" aria-labelledby="review-title"><h2 id="review-title">क्या मैंने सही समझा?</h2>
        <p className="transcript" data-transcript>{state.description.sanitized.text}</p>
        {state.description.sanitized.masks.length>0&&<p>गोपनीय जानकारी छिपाने की कोशिश की गई है। उसे फिर से न लिखें।</p>}
        {!state.description.confirmed&&<button type="button" className="primary secondary"
          onClick={()=>dispatch({type:'confirm-description',token:revisionToken(state)})}>हाँ, सही है</button>}
        <button type="button" className="secondary" onClick={()=>openInput(true)}>विवरण सुधारें</button>
        <button type="button" className="quiet" onClick={()=>openInput()}>दोबारा लिखिए</button>
        {!isExample&&<p>इसी मामले का विवरण सुधारने या दोबारा लिखने पर पहले बताए नुकसान के जवाब बने रहेंगे। अलग मामले के लिए नीचे “नया मामला / सब साफ़ करें” चुनें।</p>}
      </section>
      {!guidance.harm.modules.length&&<Prevention guidance={guidance}/>}
    </>}
    {isResult&&!state.description&&<button type="button" className="secondary" onClick={()=>openInput()}>लिखकर बताइए</button>}
    <div id="incident-questions" key="incident-questions">
      {isResult?<Questions key={state.sessionId+':'+state.revision} state={state} guidance={guidance} dispatch={dispatch}/>:null}
    </div>
    {state.emergency&&<button type="button" className="quiet" onClick={()=>dispatch({type:'dismiss-emergency'})}>आपातकालीन मदद का अनुरोध बंद करें</button>}
    <section className="panel">
      <button type="button" className="secondary" aria-expanded={examples} onClick={()=>setExamples(v=>!v)}>उदाहरण / स्थिति चुनें</button>
      {examples&&<div data-scenarios><p>काल्पनिक उदाहरण चुनने से पिछला मामला साफ़ होगा।</p>
        {SCENARIOS.map(s=><button type="button" key={s.id} className="secondary" data-example-id={s.id}
          onClick={()=>chooseExample(s.text)}>{s.label}</button>)}</div>}
    </section>
    <FamilyPreview key={state.sessionId}/>
    <button type="button" className="quiet" disabled aria-describedby="audio-status">सलाह सुनिए (अभी उपलब्ध नहीं)</button>
    <p id="audio-status">रिकॉर्ड की गई हिंदी सलाह अभी उपलब्ध नहीं है। ऊपर लिखी सलाह पढ़ें।</p>
    <button type="button" className="secondary" onClick={reset}>नया मामला / सब साफ़ करें</button>
    <footer className="panel"><p id="privacy">{PRIVACY}</p><p>{DISCLAIMER}</p>
      <p>तत्काल शारीरिक खतरे में स्थानीय आपातकालीन मदद लें।</p></footer>
  </main>;
}
