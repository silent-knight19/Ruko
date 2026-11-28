import { useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { ACTION_COPY, FAMILY_MESSAGE, REPORT_SCRIPT } from '../content/hindi';
import { COPY_TEXT, HANDOFF } from '../content/handoffs';
import type { CopyId, Destination } from '../content/handoffs';
import type { ActionId } from '../content/contracts';
import type { Guidance } from '../domain/guidance';
import type { ReportingEligibility } from '../domain/types';
import type { IncidentEvent,IncidentState } from '../app/incident';
import { buildHelpReport } from '../content/help-report';
import { Icon } from './Visuals';

const LINK_LABEL:Record<Destination,string>={
  call:'1930 पर कॉल खोलें', ncrp:'सरकारी साइबर अपराध पोर्टल खोलें',
  chakshu:'चक्षु रिपोर्टिंग खोलें', sanchar:'Sanchar Saathi का मुख्य पेज खोलें',
  family:'WhatsApp में संदेश खोलें',
};
function OfficialLink({destination}:{destination:Destination}){
  return <a className="handoff-link" data-handoff={destination} href={HANDOFF[destination]}
    target={destination==='call'?undefined:'_blank'} rel={destination==='call'?undefined:'noopener noreferrer'}><Icon name={destination==='call'?'phone':destination==='family'?'family':'arrow'}/>{LINK_LABEL[destination]}</a>;
}
const COPY_LABEL:Record<CopyId,string>={number:'1930 कॉपी करें',script:'बात का नमूना कॉपी करें',family:'संदेश कॉपी करें'};
function CopyButton({id}:{id:CopyId}){
  const [status,setStatus]=useState<'idle'|'copied'|'failed'>('idle');
  const attempt=useRef(0);
  async function copy(){
    const token=++attempt.current;
    setStatus('idle');
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(COPY_TEXT[id]);
      if(attempt.current===token)setStatus('copied');
    }catch{
      if(attempt.current===token)setStatus('failed');
    }
  }
  return <><button type="button" className="secondary" data-handoff-copy={id} onClick={()=>void copy()}>{COPY_LABEL[id]}</button>
    <p className="status" data-copy-status={id} role="status">{status==='copied'?'कॉपी हो गया।':
      status==='failed'?'कॉपी नहीं हो सका। ऊपर लिखा पाठ चुनकर खुद कॉपी करें।':''}</p></>;
}
function PhoneHandoff(){return <div><OfficialLink destination="call"/><details><summary>नंबर देखें या कॉपी करें</summary><p>फोन नंबर: <strong>1930</strong></p><CopyButton id="number"/></details></div>;}
function PortalHandoff(){return <><OfficialLink destination="ncrp"/><p>cybercrime.gov.in</p></>;}
function ScriptHandoff(){return <details><summary>रिपोर्ट में क्या कहें?</summary><p data-report-script>{REPORT_SCRIPT}</p><p>सिर्फ नमूना। असली जानकारी अधिकारी को दें, यहाँ न लिखें।</p><CopyButton id="script"/></details>;}
function ChakshuHandoff(){return <div><OfficialLink destination="chakshu"/><p>अगर पेज नहीं खुलता, मुख्य पेज पर चक्षु चुनें।</p><OfficialLink destination="sanchar"/><p>खुद खोली गई आधिकारिक साइट पर ही अपना सत्यापन करें। OTP किसी कॉल करने वाले या Ruko को न बताएं।</p></div>;}
export function ActionList({ids}:{ids:readonly ActionId[]}){
  const separateCall=ids.includes('call-1930'),separatePortal=ids.includes('ncrp');
  return <ul className="actions">{ids.map(id=><li key={id} data-action={id}>
    {id==='report-script'?<ScriptHandoff/>:<>{ACTION_COPY[id]}
      {id==='call-1930'&&<PhoneHandoff/>}
      {id==='ncrp'&&<PortalHandoff/>}
      {id==='financial-report-conditional'&&<>{!separateCall&&<PhoneHandoff/>}{!separatePortal&&<PortalHandoff/>}</>}
      {id==='chakshu'&&<ChakshuHandoff/>}
    </>}
  </li>)}</ul>;
}
export function FamilyPreview({trustedDevice=false,example=false,expanded=false,state}:{trustedDevice?:boolean;example?:boolean;expanded?:boolean;state?:IncidentState}){
  const [includeNarrative,setIncludeNarrative]=useState(false);
  const [status,setStatus]=useState('');
  const attempt=useRef(0);
  const report=state&&!example?buildHelpReport(state,includeNarrative):FAMILY_MESSAGE;
  const detailed=report!==FAMILY_MESSAGE;
  async function copy(){
    const token=++attempt.current;setStatus('');
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(report);
      if(attempt.current===token)setStatus('कॉपी हो गया। WhatsApp में भरोसेमंद व्यक्ति चुनें और यह संदेश चिपकाकर भेजें।');
    }catch{if(attempt.current===token)setStatus('कॉपी नहीं हो सका। ऊपर लिखा पाठ चुनकर खुद कॉपी करें।');}
  }
  async function share(){
    const token=++attempt.current;setStatus('');
    try{
      if(!navigator.share)throw Error('Share unavailable');
      await navigator.share({text:report});
      if(attempt.current===token)setStatus('साझा करने का विकल्प खोला गया। संदेश भेजा गया या नहीं, Ruko इसकी पुष्टि नहीं करता।');
    }catch(error){if(attempt.current===token)setStatus(error instanceof Error&&error.name==='AbortError'?'साझा करना रद्द किया गया।':'साझा नहीं कर सके। संदेश कॉपी करके भेजें।');}
  }
  const content=<>
    {example&&<p>यह काल्पनिक उदाहरण है। इसे असली मामला समझकर न भेजें।</p>}
    {trustedDevice&&<p className="support-warning">अगर फोन पर किसी और का नियंत्रण है, भरोसेमंद दूसरे फोन से मदद लें। इस फोन से जानकारी साझा न करें।</p>}
    {detailed&&<><p>यह आपके मामले का तैयार संदेश है। इसे पढ़ें और केवल भरोसेमंद व्यक्ति को भेजें। पैसे कटे हैं तो मदद का जवाब आने का इंतजार न करें; पहले बैंक और 1930 से संपर्क करें।</p>
      {state?.description?.sanitized.text&&<label className="share-option"><input type="checkbox" data-share-narrative checked={includeNarrative} onChange={e=>{attempt.current++;setIncludeNarrative(e.currentTarget.checked);setStatus('');}}/>मेरे बताए शब्द भी शामिल करें (अधिकतम 1200 अक्षर)</label>}
      {includeNarrative&&<p role="status">कुछ निजी जानकारी छिपाई गई हो सकती है, लेकिन सब छिपने की गारंटी नहीं। संदेश पढ़ें; नाम, पता, नंबर या गोपनीय जानकारी हो तो विकल्प हटाएँ।</p>}
    </>}
    {detailed?<pre className="family-message share-report" data-family-preview>{report}</pre>:<p className="family-message" data-family-preview>{report}</p>}
    <p>{detailed?'पहले पूरा संदेश कॉपी करें। फिर WhatsApp खोलें, व्यक्ति चुनें और संदेश बॉक्स में चिपकाएँ। नाम और उम्र चाहें तो वहीं जोड़ें।':'WhatsApp में भरोसेमंद व्यक्ति चुनकर खुद भेजें।'} Ruko संदेश नहीं भेजता।</p>
    <div className="family-actions">{detailed?<><button type="button" className="primary" data-handoff-copy="family" onClick={()=>void copy()}>पूरा संदेश कॉपी करें</button>
      {typeof navigator!=='undefined'&&typeof navigator.share==='function'&&<button type="button" className="secondary" data-handoff-copy="family-share" onClick={()=>void share()}>संदेश साझा करें</button>}
      <a className="handoff-link" data-handoff="family" href="https://wa.me/" target="_blank" rel="noopener noreferrer"><Icon name="family"/>WhatsApp खोलें / पूरा संदेश चिपकाएँ</a>
      <p className="status" data-copy-status="family" role="status">{status}</p></>:<><OfficialLink destination="family"/><div><CopyButton id="family"/></div></>}</div></>;
  return expanded?<section className="panel support-panel" aria-labelledby="family-title"><h2 id="family-title"><Icon name="family"/> किसी भरोसेमंद व्यक्ति से मदद लें</h2><p>भेजने से पहले संदेश पढ़ें।</p>{content}</section>:
    <details className="panel support-panel"><summary><Icon name="family"/>परिवार को बताइए</summary>{content}</details>;
}
export function GeneralReporting({expanded=false}:{expanded?:boolean}={}){
  const content=<><p>आर्थिक धोखाधड़ी का शक है? 1930 और अपने बैंक से तुरंत संपर्क करें। यह सामान्य सलाह है।</p>
    <div className="report-destinations"><div className="report-destination"><h3>आर्थिक धोखाधड़ी की मदद</h3><PhoneHandoff/></div>
      <div className="report-destination"><h3>सरकारी साइबर अपराध पोर्टल</h3><PortalHandoff/></div></div></>;
  return expanded?<section className="panel support-panel" aria-labelledby="general-report-title"><h2 id="general-report-title">रिपोर्ट करने की सामान्य जानकारी</h2>{content}</section>:
    <details className="panel support-panel"><summary><Icon name="info"/>रिपोर्ट करने की सामान्य जानकारी</summary>{content}</details>;
}
const ELIGIBILITY_FIELDS=[
  {field:'recency',question:'क्या संदिग्ध कॉल या संदेश पिछले 30 दिनों में आया था? (30वां दिन भी शामिल)',yes:'within30',no:'older30'},
  {field:'channel',question:'क्या यह कॉल, SMS या WhatsApp से आया था?',yes:'eligible',no:'other'},
  {field:'sender',question:'क्या भेजने वाले का नंबर या SMS हेडर दिखता है?',yes:'available',no:'unavailable'},
] as const;
export function ReportingEligibilityPanel({guidance,eligibility,dispatch}:{guidance:Guidance;eligibility:ReportingEligibility;dispatch:Dispatch<IncidentEvent>}){
  if(guidance.reporting==='not-applicable')return null;
  return <section className="panel reporting-panel" data-reporting={guidance.reporting} aria-labelledby="reporting-title">
    <h2 id="reporting-title">चक्षु के लिए जरूरी जानकारी</h2>
    <p>वैकल्पिक सवाल। यहाँ असली नंबर या तारीख न लिखें। नुकसान हुआ है तो पहले ऊपर की मदद लें।</p>
    {ELIGIBILITY_FIELDS.map(({field,question,yes,no})=><fieldset key={field} data-report-field={field}><legend>{question}</legend>
      <div className="choices">{([[yes,'हाँ'],[no,'नहीं'],['unknown','पता नहीं']] as const).map(([value,label])=>
        <button type="button" key={value} data-report-value={value} aria-pressed={eligibility[field]===value}
          onClick={()=>dispatch({type:'eligibility',eligibility:{...eligibility,[field]:value}})}>{label}</button>)}</div>
    </fieldset>)}
    <p role="status">{guidance.reporting==='eligible'?'बताई गई शर्तें पूरी हैं। अंतिम पात्रता आधिकारिक पोर्टल पर देखें।':
      guidance.reporting==='ineligible'?'बताई गई जानकारी पर चक्षु की शर्तें पूरी नहीं हैं। संदिग्ध साइबर अपराध के लिए सरकारी साइबर अपराध पोर्टल से मदद लें।':
      'चक्षु की पात्रता अभी पक्की नहीं है। जरूरी नुकसान के जवाब बाकी हों तो पहले ऊपर की सलाह देखें।'}</p>
  </section>;
}
