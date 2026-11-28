import { guideStatistics } from '../content/scam-statistics';
import { ScamStatistics } from './ScamStatistics';
import { useState } from 'react';
import { Icon } from './Visuals';
import { FEATURED_GUIDES, SCAM_GUIDES, SCAM_SOURCES, SCAM_LIBRARY_VERSION, getScamGuide, searchScamGuides } from '../content/scam-library';
import type { ScamGuide,GuideRoute } from '../content/scam-library';

export type JourneyStage='age'|'issue'|'guide'|'flow';
export type Issue='loss'|'call'|'arrest'|'message'|'credential'|'other';
export const ISSUES=[
  {id:'loss',icon:'alert',label:'खाते से अनजान पैसे कटे या धोखे में भेजे'},
  {id:'call',icon:'phone',label:'संदिग्ध कॉल आया'},
  {id:'arrest',icon:'shield',label:'ऑनलाइन गिरफ्तारी की धमकी'},
  {id:'message',icon:'info',label:'संदिग्ध मैसेज या लिंक मिला'},
  {id:'credential',icon:'lock',label:'OTP, PIN या ऐप से जुड़ा शक'},
  {id:'other',icon:'mic',label:'कुछ और हुआ'},
] as const;
export const ISSUE_PROMPT:Record<Issue,string>={
  loss:'पैसों के नुकसान के बारे में बताइए।',
  call:'कॉल में उन्होंने क्या कहा?',
  arrest:'गिरफ्तारी की धमकी देने वाले ने क्या कहा?',
  message:'मैसेज में क्या लिखा था?',
  credential:'उन्होंने कौन-सी जानकारी या ऐप माँगा?',
  other:'आपके साथ क्या हुआ?',
};
export function AgeStep({advance}:{advance:()=>void}){
  return <section className="journey-card" data-age-step aria-labelledby="journey-title">
    <p className="step-label">पहला कदम</p>
    <h2 id="journey-title" tabIndex={-1}>आपकी उम्र कितनी है?</h2>
    <p>यह वैकल्पिक है। उम्र दर्ज या सेव नहीं होती।</p>
    <div className="age-options">{['18 से कम','18–39 साल','40–59 साल','60 साल या अधिक'].map((label,i)=>
      <button type="button" className="journey-option" data-age-choice={i} key={label} onClick={advance}>{label}<Icon name="arrow"/></button>)}</div>
    <button type="button" className="quiet journey-skip" data-age-skip onClick={advance}>अभी छोड़ें</button>
    <p className="journey-note">इस बीच आवाज़ की सुविधा तैयार हो सकती है। आप बिना इंतज़ार आगे बढ़ सकते हैं।</p>
  </section>;
}
export function IssueStep({choose,practice,openGuide}:{choose:(issue:Issue)=>void;practice:()=>void;openGuide:(guide:ScamGuide)=>void}){
  const [query,setQuery]=useState('');
  const [expanded,setExpanded]=useState(false);
  const searching=query.trim().length>0;
  const results=searching?searchScamGuides(query):expanded?SCAM_GUIDES:FEATURED_GUIDES.map(id=>getScamGuide(id)!);
  return <section className="journey-card" data-issue-step aria-labelledby="journey-title">
    <p className="step-label">अपनी समस्या चुनें</p>
    <h2 id="journey-title" tabIndex={-1}>आपके साथ क्या हुआ?</h2>
    <p>नीचे का माइक दबाकर बताएं, या अपनी समस्या खोजें।</p>
    <div className="scam-search">
      <label htmlFor="scam-search">धोखे का नाम खोजें</label>
      <input id="scam-search" data-scam-search type="search" placeholder="जैसे KYC, OTP, पेंशन" maxLength={80} autoComplete="off" spellCheck={false} value={query} onChange={e=>setQuery(e.currentTarget.value)}/>
      <p>सिर्फ धोखे का नाम लिखें, अपना नंबर या बैंक कोड नहीं।</p>
    </div>
    {!searching&&<div className="issue-options">{ISSUES.map(issue=><button type="button" key={issue.id}
      className={'journey-option'+(issue.id==='loss'?' loss-option':'')} data-issue={issue.id} onClick={()=>choose(issue.id)}>
      <span className="issue-icon"><Icon name={issue.icon}/></span><span>{issue.label}</span><Icon name="arrow"/>
    </button>)}</div>}
    <section className="library-section" aria-labelledby="library-heading">
      <h3 id="library-heading">{searching?'खोज के नतीजे':'पहले से तैयार सलाह'}</h3>
      {searching&&<p role="status" data-scam-count>{results.length?results.length+' विषय मिले':'कोई विषय नहीं मिला। इसका मतलब सुरक्षित होना नहीं है।'}</p>}
      <div className="library-options">{results.map(guide=><button type="button" className="journey-option" key={guide.id} data-scam-id={guide.id} onClick={()=>openGuide(guide)}><span>{guide.title}</span><Icon name="arrow"/></button>)}</div>
      {!searching&&<button type="button" className="quiet" data-scam-expand aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'कम विषय देखें':'सभी '+SCAM_GUIDES.length+' विषय देखें'}</button>}
      {searching&&<button type="button" className="primary" data-scam-unknown onClick={()=>choose('other')}>अपनी समस्या बताएं</button>}
    </section>
    {!searching&&<button type="button" className="quiet journey-skip" onClick={practice}>सिर्फ अभ्यास करना है</button>}
  </section>;
}

export function ScamGuideStep({guide,back,describe,urgent}:{guide:ScamGuide;back:()=>void;describe:(route:GuideRoute)=>void;urgent:()=>void}){
  return <section className="journey-card scam-guide" data-scam-guide={guide.id} data-library-version={SCAM_LIBRARY_VERSION} aria-labelledby="journey-title">
    <button type="button" className="quiet guide-back" data-scam-back onClick={back}>वापस</button>
    <h2 id="journey-title" tabIndex={-1}>{guide.title}</h2>
    <p className="guide-disclaimer">सामान्य जानकारी — आपके मामले का आकलन नहीं।</p>
    <p>{guide.explanation}</p>
    <h3>अब क्या करें?</h3>
    <ol className="guide-steps">{guide.steps.map(step=><li key={step}>{step}</li>)}</ol>
    <button type="button" className="primary" data-scam-describe onClick={()=>describe(guide.route)}>मेरे साथ ऐसा हुआ — बताएं</button>
    <button type="button" className="secondary guide-urgent" data-scam-urgent onClick={urgent}>पैसे कट गए? तुरंत मदद लें</button>
    <ScamStatistics rows={guideStatistics(guide.id)}/>
    <details className="guide-sources"><summary>जानकारी के स्रोत</summary>
      {guide.sources.map(id=><p key={id}><a href={SCAM_SOURCES[id].url} target="_blank" rel="noopener noreferrer">{SCAM_SOURCES[id].label}</a></p>)}
      <p>अंतिम स्रोत समीक्षा: 28 नवंबर 2026</p>
    </details>
  </section>;
}
