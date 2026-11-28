import { useLayoutEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { ACTION_COPY, ANSWER, EXPOSURE_QUESTION, HARM_QUESTION, HEADLINE, INDICATOR, LINK_ADVICE, PLAYBOOK_COPY, RISK_QUESTION, VERDICT } from '../content/hindi';
import { BASELINE_ACTIONS } from '../content/contracts';
import type { ActionId } from '../content/contracts';
import type { Guidance } from '../domain/guidance';
import type { HarmKind, QuestionAnswer, Risk } from '../domain/types';
import { analyze } from '../domain/analyze';
import { effectiveAnalysis, revisionToken } from '../app/incident';
import type { IncidentEvent, IncidentState } from '../app/incident';
import { ActionList, ReportingEligibilityPanel, GeneralReporting } from './Handoffs';
import { Icon } from './Visuals';

const ANSWERS = ['yes','no','unknown'] as const;
const REPORT_ACTIONS = new Set<ActionId>(['call-1930','ncrp','financial-report-conditional','chakshu','chakshu-conditional']);
export function Baseline() {
  return <ol className="safety-steps" aria-label="तीन सुरक्षित कदम" data-baseline>{BASELINE_ACTIONS.map(id=><li key={id}>{ACTION_COPY[id]}</li>)}</ol>;
}
export function Urgent({guidance,example}:{guidance:Guidance;example:boolean}) {
  if (!guidance.harm.modules.length) return null;
  return <section className="panel urgent" aria-labelledby="urgent-title" data-urgent>
    <p className="section-kicker"><Icon name="alert"/> तुरंत सहायता</p><h2 id="urgent-title" tabIndex={-1}>{HEADLINE[guidance.harm.headline]}</h2>
    {example&&<p>उदाहरण की सलाह — यह आपके खाते की जाँच नहीं है।</p>}
    {guidance.harm.emergency&&!guidance.harm.reportedLoss&&<p>नुकसान अभी पक्का नहीं है। फिर भी मदद ले सकते हैं।</p>}
    <ActionList ids={guidance.actions.filter(id=>id!=='family-share')}/>
    <p>कॉल या रिपोर्ट खुद शुरू करें। Ruko अपने आप कोई कॉल या रिपोर्ट नहीं करता।</p>
  </section>;
}
export function Verdict({state}:{state:IncidentState}) {
  const d=state.description;
  if(!d)return null;
  const risk:Risk=effectiveAnalysis(state)?.risk??d.analysis.risk;
  return <section className={'panel verdict '+risk.toLowerCase()} aria-labelledby="result-title" data-verdict={risk}>
    <p className="section-kicker"><Icon name={risk==='UNCLEAR'?'info':'alert'}/>{d.confirmed?'आपने विवरण की पुष्टि की':'प्रारंभिक आकलन — विवरण सुधार सकते हैं'}</p>
    <h2 id="result-title" tabIndex={-1}>{VERDICT[risk]}</h2>
    <p>यह बताए गए विवरण का आकलन है, कॉल करने वाले की पहचान की पुष्टि नहीं।</p>
    {d.context?.confirmedLink&&<p data-context-confirmed>आपकी पुष्टि: कॉल करने वाले ने भेजा हुआ लिंक खोलने को कहा। इस आधार पर अतिरिक्त सावधानी की सलाह है।</p>}
    {risk==='UNCLEAR'&&<p>सलाह संदिग्ध माँगों के लिए है। सामान्य डिलीवरी या अपने आधिकारिक संपर्क से जाँचे हुए लेन-देन पर पूरी रोक नहीं है।</p>}
    {d.analysis.evidence.length>0?<ul className="evidence-list" aria-label="मुख्य संकेत" data-evidence>{d.analysis.evidence.slice(0,3).map(e=>
      <li key={e.indicator}><strong>{INDICATOR[e.indicator]}:</strong> {d.sanitized.text.slice(e.span.start,e.span.end).slice(0,180)}</li>)}</ul>:
      !d.context?.confirmedLink&&<p>अभी कोई स्पष्ट संदिग्ध संकेत नहीं मिला। इसका मतलब सुरक्षित होने की पुष्टि नहीं है।</p>}
  </section>;
}
function AnswerButtons({value,onAnswer,correction=false}:{value?:QuestionAnswer;onAnswer:(a:QuestionAnswer)=>void;correction?:boolean}) {
  return <div className="choices">{ANSWERS.map(a=><button type="button" key={a} data-answer={a} data-answer-mode={correction?'correction':'ordinary'} aria-pressed={value===a}
    onClick={()=>onAnswer(a)}>{correction?'सुधार: ':''}{ANSWER[a]}</button>)}</div>;
}
function HarmQuestion({kind,state,guidance,dispatch,exposure=false}:{kind:HarmKind;state:IncidentState;guidance:Guidance;dispatch:Dispatch<IncidentEvent>;exposure?:boolean}) {
  const value=state.answers[kind];
  const conflict=guidance.harm.contradictions.includes(kind);
  const hint=state.description?.analysis.harmHints[kind];
  const correction=state.corrections[kind];
  const [correcting,setCorrecting]=useState(false);
  return <fieldset data-harm={kind} data-conflict={conflict?'yes':'no'} data-selected-answer={value}><legend>{exposure?EXPOSURE_QUESTION:HARM_QUESTION[kind]}</legend>
    {conflict&&<p className="warning" role="status">पहले और अभी की जानकारी अलग है। मदद की सलाह बनी रहेगी जब तक आप साफ़ तौर पर सुधार न करें।</p>}
    {hint?.positive&&correction===undefined&&<p>आपके विवरण से इसका संकेत मिला है। आप इसे सुधार सकते हैं।</p>}
    {hint?.negative&&correction===undefined&&!conflict&&<p>आपके विवरण में इससे इनकार किया गया है।</p>}
    <AnswerButtons value={value==='unanswered'?undefined:value} onAnswer={answer=>dispatch({type:'answer-harm',kind,answer})}/>
    {(conflict||hint?.positive||hint?.negative||value!=='unanswered')&&<button type="button" className="quiet"
      aria-expanded={correcting} onClick={()=>setCorrecting(v=>!v)}>इस जवाब को सुधारें</button>}
    {correcting&&<div><p>सिर्फ इस बात का सही जवाब चुनें।</p><AnswerButtons correction onAnswer={answer=>{
      dispatch({type:'correct-harm',kind,answer});setCorrecting(false);
    }}/></div>}
  </fieldset>;
}
export function Questions({state,guidance,dispatch,priorityOnly=false}:{state:IncidentState;guidance:Guidance;dispatch:Dispatch<IncidentEvent>;priorityOnly?:boolean}) {
  const d=state.description;
  const q=d?.analysis.clarification;
  const panel=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    // A revision can replace the focused harm control. Recover keyboard focus
    // only when it fell back to the body, not when the user chose another control.
    if(document.activeElement===document.body&&state.revision>0) panel.current?.focus();
  },[state.revision]);
  const riskQuestion=d&&q&&!d.clarification?q:null;
  const clarify=(answer:QuestionAnswer)=>{
    if(!d||!riskQuestion)return;
    const fact={question:riskQuestion,answer};
    const analysis=analyze(d.sanitized,fact);
    if(analysis)dispatch({type:'clarify-risk',token:revisionToken(state),fact,analysis});
  };
  const questionOrder=[...new Set<HarmKind|'risk'>([
    ...(guidance.offerExposureQuestion?['credential' as const]:[]),
    ...(riskQuestion?['risk' as const]:[]),
    ...(!priorityOnly?guidance.harm.questions:[]),
  ])];
  return <section className="panel question-panel" ref={panel} tabIndex={-1} data-question-panel aria-labelledby="questions-title"><h2 id="questions-title">कुछ जरूरी बातें</h2>
    <p>जवाब देना जरूरी नहीं है। मदद अभी भी ले सकते हैं।</p>
    {questionOrder.map(kind=>kind==='risk'&&riskQuestion?
      <fieldset key="risk" data-risk-question><legend>{RISK_QUESTION[riskQuestion]}</legend>
        <AnswerButtons onAnswer={clarify}/><button type="button" className="quiet" onClick={()=>clarify('unknown')}>यह सवाल छोड़ें</button>
      </fieldset>:kind!=='risk'?
        <HarmQuestion key={kind} kind={kind} state={state} guidance={guidance} dispatch={dispatch}
          exposure={kind==='credential'&&guidance.offerExposureQuestion}/>:null)}
  </section>;
}
export function Prevention({guidance}:{guidance:Guidance}) {
  return <>
    <section className="panel prevention-panel" aria-labelledby="steps-title"><h2 id="steps-title">पहले सुरक्षित कदम उठाइए</h2>
      <Baseline/>
      <p data-tailored>{guidance.linkAdvice&&(!guidance.primaryPlaybook||guidance.primaryPlaybook==='GENERIC')?LINK_ADVICE:PLAYBOOK_COPY[guidance.primaryPlaybook??'GENERIC']}</p>
      {guidance.linkAdvice&&guidance.primaryPlaybook&&guidance.primaryPlaybook!=='GENERIC'&&<p data-link-advice>{LINK_ADVICE}</p>}
      {guidance.secondaryPlaybooks.length>0&&<details><summary>और सुझाव देखें</summary><ul>
        {guidance.secondaryPlaybooks.map(p=><li key={p}>{PLAYBOOK_COPY[p]}</li>)}
      </ul></details>}
    </section>
  </>;
}
export function Reporting({guidance,state,dispatch}:{guidance:Guidance;state:IncidentState;dispatch:Dispatch<IncidentEvent>}) {
  const reports=guidance.actions.filter(id=>REPORT_ACTIONS.has(id));
  return <>
    {reports.length>0?<section className="panel reporting-panel" aria-label="रिपोर्ट करने की जानकारी"><ActionList ids={reports}/></section>:<GeneralReporting expanded/>}
    <ReportingEligibilityPanel guidance={guidance} eligibility={state.eligibility} dispatch={dispatch}/>
  </>;
}
