import { Icon } from './Visuals';

export type JourneyStage='age'|'issue'|'flow';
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
export function IssueStep({choose,practice}:{choose:(issue:Issue)=>void;practice:()=>void}){
  return <section className="journey-card" data-issue-step aria-labelledby="journey-title">
    <p className="step-label">अपनी समस्या चुनें</p>
    <h2 id="journey-title" tabIndex={-1}>आपके साथ क्या हुआ?</h2>
    <div className="issue-options">{ISSUES.map(issue=><button type="button" key={issue.id}
      className={'journey-option'+(issue.id==='loss'?' loss-option':'')} data-issue={issue.id} onClick={()=>choose(issue.id)}>
      <span className="issue-icon"><Icon name={issue.icon}/></span><span>{issue.label}</span><Icon name="arrow"/>
    </button>)}</div>
    <button type="button" className="quiet journey-skip" onClick={practice}>सिर्फ अभ्यास करना है</button>
  </section>;
}
