import { useLayoutEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { ACTION_COPY, ANSWER, EXPOSURE_QUESTION, HARM_QUESTION, HEADLINE, INDICATOR, LINK_ADVICE, PLAYBOOK_COPY, RISK_QUESTION, VERDICT } from '../content/hindi';
import { BASELINE_ACTIONS } from '../content/contracts';
import type { ActionId } from '../content/contracts';
import type { Guidance } from '../domain/guidance';
import type { HarmKind, QuestionAnswer, Risk } from '../domain/types';
import { analyze } from '../domain/analyze';
import { scamWarningScore,reportEvidence,TOPIC_DETAIL,PLAYBOOK_CONTEXT } from '../domain/assessment-report';
import { incidentGuidance } from '../app/incident';
import { caseStatistics } from '../content/scam-statistics';
import { ScamStatistics } from './ScamStatistics';
import { PublicResearchPanel } from './PublicResearchPanel';
import { effectiveAnalysis, revisionToken } from '../app/incident';
import type { IncidentEvent, IncidentState } from '../app/incident';
import { ActionList, ReportingEligibilityPanel, GeneralReporting } from './Handoffs';

const ANSWERS = ['yes','no','unknown'] as const;
const REPORT_ACTIONS = new Set<ActionId>(['call-1930','ncrp','financial-report-conditional','chakshu','chakshu-conditional']);
export function Baseline() {
  return <ol className="safety-steps" aria-label="तीन सुरक्षित कदम" data-baseline>{BASELINE_ACTIONS.map(id=><li key={id}>{ACTION_COPY[id]}</li>)}</ol>;
}
export function Urgent({guidance,example}:{guidance:Guidance;example:boolean}) {
  if (!guidance.harm.modules.length) return null;
  return <section className="panel urgent" aria-labelledby="urgent-title" data-urgent>
    <h2 id="urgent-title" tabIndex={-1}>{HEADLINE[guidance.harm.headline]}</h2>
    {example&&<p>उदाहरण की सलाह — यह आपके खाते की जाँच नहीं है।</p>}
    {guidance.harm.emergency&&!guidance.harm.reportedLoss&&<p>नुकसान अभी पक्का नहीं है। फिर भी मदद ले सकते हैं।</p>}
    <ActionList ids={guidance.actions.filter(id=>id!=='family-share')}/>
    <p>कॉल या रिपोर्ट खुद शुरू करें।</p>
  </section>;
}
export function Verdict({state}:{state:IncidentState}) {
  const d=state.description;
  if(!d)return null;
  const risk:Risk=effectiveAnalysis(state)?.risk??d.analysis.risk;
  const score=scamWarningScore(risk),evidence=reportEvidence(d.analysis,d.sanitized.text,d.clarification);
  return <section className={'panel verdict '+risk.toLowerCase()} aria-labelledby="result-title" data-verdict={risk}>
    {!d.confirmed&&<p className="section-kicker">प्रारंभिक आकलन</p>}
    <h2 id="result-title" tabIndex={-1}>{risk==='UNCLEAR'?'स्पष्ट धोखाधड़ी की पुष्टि नहीं हुई।':VERDICT[risk]}</h2>
    <div className="score-card" data-warning-score={score??'insufficient'}>
      <div><p className="section-kicker">स्थानीय जाँच का स्कोर</p><p className="score-number">{score===null?'अभी स्कोर तय नहीं':<>{score}<span> / 10</span></>}</p></div>
      {score!==null&&<div className="score-track" aria-hidden="true">{Array.from({length:10},(_,i)=><span key={i} className={i<score?'filled':''}/>)}</div>}
      <p>यह संकेतों का स्तर है, धोखे की प्रतिशत संभावना या पक्का फैसला नहीं।</p>
      <details><summary>स्कोर कैसे तय हुआ?</summary><p>गंभीर संकेत: 9/10। संभावित धोखा: 6/10। अपर्याप्त जानकारी: स्कोर नहीं। कोई भी स्कोर व्यक्ति की पहचान या सुरक्षा की पुष्टि नहीं करता।</p></details>
    </div>
    <p>यह कॉल करने वाले की पहचान की पुष्टि नहीं है।</p>
    {d.context?.confirmedLink&&<p data-context-confirmed>आपकी पुष्टि: कॉल करने वाले ने भेजा हुआ लिंक खोलने को कहा। इस आधार पर अतिरिक्त सावधानी की सलाह है।</p>}

    {d.analysis.evidence.length>0?<ul className="evidence-list" aria-label="मुख्य संकेत" data-evidence>{evidence.slice(0,3).map(e=>
      <li key={e.indicator}><strong>{INDICATOR[e.indicator]}:</strong> {e.clarified?'आपके अतिरिक्त जवाब से':e.quote??'विवरण में संकेत'}</li>)}</ul>:
      !d.context?.confirmedLink&&<p>सुरक्षित होने की पुष्टि नहीं हुई है।</p>}
    {risk==='UNCLEAR'&&<details><summary>सलाह की सीमा</summary><p>अपने आधिकारिक संपर्क से जाँचे हुए सामान्य लेन-देन पर रोक नहीं है।</p></details>}
  </section>;
}
export function AssessmentBreakdown({state}:{state:IncidentState}){
  const d=state.description;if(!d)return null;
  const analysis=effectiveAnalysis(state)??d.analysis,guidance=incidentGuidance(state),evidence=reportEvidence(d.analysis,d.sanitized.text,d.clarification);
  const stats=caseStatistics(analysis,d.context?.confirmedLink===true);
  const possible=analysis.risk!=='UNCLEAR';
  return <section className="panel assessment-breakdown" data-assessment-detail aria-labelledby="analysis-title">
    <p className="section-kicker">आपके मामले की जानकारी</p>
    <h2 id="analysis-title">विस्तृत सुरक्षा रिपोर्ट</h2>
    <div className="report-summary" data-report-summary><h3>एक नज़र में</h3>
      <p>{possible?'आपके विवरण में ऐसे संकेत मिले हैं जिन पर सावधानी जरूरी है।':'अभी धोखाधड़ी का स्पष्ट निष्कर्ष नहीं निकला है। सामान्य बैंक या सेवा संबंधी सूचना भी संभव है।'}</p>
      <p>{guidance.harm.modules.length?'नुकसान से जुड़ी जरूरी सहायता ऊपर दी गई है; पहले उसका पालन करें।':'कोई जरूरी नुकसान-मार्ग अभी नहीं चुना गया है; इसका अर्थ यह नहीं कि नुकसान नहीं हुआ। जरूरी सवालों में पुष्टि करें।'}</p>
    </div>
    <details open><summary>1. आपके मामले में कौन से संकेत मिले?</summary>
      {evidence.length?<ul className="analysis-signals">{evidence.map(e=><li key={e.indicator}><h3>{INDICATOR[e.indicator]}</h3>{e.clarified?<p>आपके अतिरिक्त जवाब से</p>:e.quote&&<p className="evidence-quote">“{e.quote}”</p>}<p>{e.reason}</p></li>)}</ul>:<p>विवरण से कोई स्पष्ट संकेत नहीं मिला। इसका अर्थ सुरक्षित होना नहीं है।</p>}
      {d.context?.confirmedLink&&<p><strong>आपके जवाब से पुष्ट संकेत:</strong> भेजा हुआ लिंक खोलने का निर्देश। उसे स्वतंत्र रूप से जाँचें।</p>}
    </details>
    <details open><summary>2. क्या हुआ हो सकता है? यह कैसे काम करता है?</summary>
      {!possible&&<p>नीचे की जानकारी केवल संभावित संबंधित विषय समझने के लिए है; इसे आपके कॉल पर आरोप न समझें।</p>}
      {analysis.playbooks.length?analysis.playbooks.map(p=><article className="report-topic" key={p}><h3>{TOPIC_DETAIL[p].title}</h3><p>{TOPIC_DETAIL[p].explanation}</p>
        <h4>इस तरह के धोखे का सामान्य तरीका</h4><ol className="report-pattern">{PLAYBOOK_CONTEXT[p].pattern.map(step=><li key={step}>{step}</li>)}</ol>
        <p><strong>सामान्य और संदिग्ध संपर्क में अंतर:</strong> {PLAYBOOK_CONTEXT[p].distinction}</p></article>):<p>अभी किसी खास तरह के धोखे की पहचान नहीं हो सकी है।</p>}
      <p>ये सामान्य संभावनाएँ हैं; आपके मामले में इनका होना साबित नहीं हुआ है।</p>
    </details>
    <details open><summary>3. स्वतंत्र रूप से कैसे जाँचें?</summary>
      {analysis.playbooks.length?<ul>{analysis.playbooks.map(p=><li key={p}>{PLAYBOOK_CONTEXT[p].check}</li>)}</ul>:<p>{PLAYBOOK_CONTEXT.GENERIC.check}</p>}
      <p>फोन करने वाले के दिए नंबर, लिंक या भुगतान निर्देश पर भरोसा करने से पहले अपनी आधिकारिक सेवा से पुष्टि करें।</p>
    </details>
    <details open><summary>4. क्या अभी पता नहीं है?</summary>
      <p>कॉल करने वाले की असली पहचान और उसके दावे की स्वतंत्र पुष्टि नहीं हुई है।</p>
      {analysis.clarification&&<p>{RISK_QUESTION[analysis.clarification]}</p>}
      {guidance.harm.questions.filter(k=>state.answers[k]==='unanswered'||state.answers[k]==='unknown').length>0&&<p>नुकसान या जानकारी साझा करने से जुड़े कुछ जवाब अभी स्पष्ट नहीं हैं। जरूरी सवाल देखकर जानकारी सुधार सकते हैं।</p>}
      {guidance.harm.modules.length>0&&<p>नुकसान की मदद ऊपर है। स्कोर की परवाह किए बिना पहले जरूरी सुरक्षा कदम उठाएँ।</p>}
    </details>
    <ScamStatistics rows={stats} expanded={possible}/>
    <PublicResearchPanel topic={possible&&analysis.playbooks.includes('DIGITAL_ARREST')?'digital-arrest':possible&&analysis.playbooks.includes('BANK_KYC')?'bank-kyc':possible&&analysis.evidence.some(e=>e.indicator==='suspicious-link')?'phishing':'national'}/>
    <details><summary>5. आगे के लिए क्या याद रखें?</summary><p>संदिग्ध संदेश और कॉल की तारीख जैसी जरूरी जानकारी सुरक्षित रखें। पैसे कटे हों तो बैंक और 1930 से तुरंत संपर्क करें। किसी भरोसेमंद व्यक्ति से मदद ले सकते हैं। किसी मददगार को OTP, PIN, पासवर्ड या फोन का नियंत्रण न दें।</p></details>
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
    <section className="panel prevention-panel" aria-labelledby="steps-title"><h2 id="steps-title">अब क्या करें?</h2>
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
