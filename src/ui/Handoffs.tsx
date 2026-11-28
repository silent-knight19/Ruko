import { useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { ACTION_COPY, FAMILY_MESSAGE, REPORT_SCRIPT } from '../content/hindi';
import { COPY_TEXT, HANDOFF } from '../content/handoffs';
import type { CopyId, Destination } from '../content/handoffs';
import type { ActionId } from '../content/contracts';
import type { Guidance } from '../domain/guidance';
import type { ReportingEligibility } from '../domain/types';
import type { IncidentEvent } from '../app/incident';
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
function PhoneHandoff(){return <div><OfficialLink destination="call"/><p>फोन नंबर: <strong>1930</strong></p><CopyButton id="number"/></div>;}
function PortalHandoff(){return <><OfficialLink destination="ncrp"/><p>cybercrime.gov.in</p></>;}
function ScriptHandoff(){return <div><p data-report-script>{REPORT_SCRIPT}</p><p>यह केवल नमूना है। सही समय, राशि और जानकारी अधिकारी को अलग से दें। यहाँ असली जानकारी न लिखें।</p><CopyButton id="script"/></div>;}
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
export function FamilyPreview({trustedDevice=false,example=false,expanded=false}:{trustedDevice?:boolean;example?:boolean;expanded?:boolean}){
  const content=<><p className="family-message" data-family-preview>{FAMILY_MESSAGE}</p>
    {example&&<p>यह काल्पनिक उदाहरण है। इसे असली मामला समझकर न भेजें।</p>}
    {trustedDevice&&<p>अगर फोन पर किसी और का नियंत्रण है, भरोसेमंद दूसरे फोन से मदद लें।</p>}
    <p>WhatsApp में आप खुद भरोसेमंद व्यक्ति चुनें और चाहें तो संदेश भेजें। Ruko अपने आप कोई संदेश नहीं भेजता।</p>
    <div className="family-actions"><OfficialLink destination="family"/><div><CopyButton id="family"/></div></div></>;
  return expanded?<section className="panel support-panel" aria-labelledby="family-title"><h2 id="family-title"><Icon name="family"/> परिवार को बताइए</h2><p>भेजने से पहले संदेश पढ़ें।</p>{content}</section>:
    <details className="panel support-panel"><summary><Icon name="family"/>परिवार को बताइए</summary>{content}</details>;
}
export function GeneralReporting({expanded=false}:{expanded?:boolean}={}){
  const content=<><p>यह सामान्य जानकारी है, किसी खास कॉल को धोखा बताने का फैसला नहीं। आर्थिक धोखाधड़ी का शक हो तो 1930 और अपने बैंक से तुरंत संपर्क करें।</p>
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
    <p>ये जवाब वैकल्पिक हैं। कोई नंबर, हेडर या तारीख यहाँ न लिखें। पैसे या जानकारी का नुकसान हुआ हो तो ऊपर की मदद लें।</p>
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
