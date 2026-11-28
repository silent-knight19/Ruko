import { useRef,useState } from 'react';
import type { IncidentState } from '../app/incident';
import { BANKS,BANK_REVIEW_DATE,bankWhatsAppLink,searchBanks } from '../content/bank-support';
import type { BankEntry,WhatsAppKind } from '../content/bank-support';
import { BANK_REGISTRY_SOURCE,BANK_GRIEVANCE_SOURCE } from '../content/bank-registry';
import { buildHelpReport } from '../content/help-report';
import { FAMILY_MESSAGE } from '../content/hindi';
import { Icon } from './Visuals';
const WA_LABEL:Record<WhatsAppKind,string>={
  complaint:'सामान्य शिकायत दर्ज करने की सुविधा',
  blocking:'कार्ड या डिजिटल बैंकिंग रोकने की सुविधा',
  banking:'सामान्य WhatsApp बैंकिंग / सहायता',
  restricted:'WhatsApp पर धोखाधड़ी की शिकायत स्वीकार नहीं',
};
const GROUP:Record<string,string>={public:'सरकारी बैंक',private:'निजी बैंक',small:'स्मॉल फाइनेंस बैंक',payments:'पेमेंट्स बैंक',regional:'क्षेत्रीय ग्रामीण बैंक'};
const FEATURED=['sbi','pnb','hdfc','icici','axis','bob','union','jharkhand'];
function External({href,label,kind}:{href:string;label:string;kind:string}){
  return <a data-handoff={kind} className="handoff-link" href={href} target="_blank" rel="noopener noreferrer"><Icon name="arrow"/>{label}</a>;
}
export function bankComplaintDraft(state:IncidentState,bank:BankEntry):string|null{
  const report=buildHelpReport(state,false);
  if(report===FAMILY_MESSAGE)return null;
  const body=report.slice(report.indexOf('*1. संक्षिप्त आकलन*'),report.indexOf('*7. आपसे अनुरोध*')).trim();
  return '*'+bank.name+' — संदिग्ध बैंकिंग घटना की शिकायत*\n\n'+
    'कृपया इस घटना की जाँच करें। प्रभावित बैंकिंग सुविधा सुरक्षित करने, शिकायत दर्ज करने और शिकायत का संदर्भ नंबर देने में सहायता करें।\n\n'+body+
    '\n\nनोट: यह Ruko का प्रारंभिक संकेत-आधारित आकलन है, धोखे का प्रमाण या दर्ज शिकायत नहीं।\n\nलेन-देन की तारीख, राशि और संदर्भ संख्या मैं बैंक के सुरक्षित आधिकारिक माध्यम में स्वयं उपलब्ध कराऊँगा/कराऊँगी।';
}
function BankDetails({bank,state,friend}:{bank:BankEntry;state:IncidentState;friend:()=>void}){
  const d=bank.detail,w=d.wa,wa=bankWhatsAppLink(bank);
  const draft=bankComplaintDraft(state,bank);
  const [status,setStatus]=useState('');const generation=useRef(0);
  async function copy(){
    if(!draft)return;
    const token=++generation.current;
    try{await navigator.clipboard.writeText(draft);if(token===generation.current)setStatus('कॉपी हो गया। बैंक के आधिकारिक शिकायत माध्यम में चिपकाएँ।');}
    catch{if(token===generation.current)setStatus('कॉपी नहीं हो सका। नीचे का संदेश चुनकर कॉपी करें।');}
  }
  return <div className="bank-details" data-bank-details={bank.id}>
    <h3>{bank.name}</h3>
    <p>{GROUP[bank.group]} · {d.support?'बैंक की सहायता जानकारी':'RBI सूची में आधिकारिक बैंक वेबसाइट'}</p>
    {d.phone&&<a className="handoff-link" href={'tel:'+d.phone} data-handoff="bank-phone"><Icon name="phone"/>{d.phoneKind==='fraud'?'धोखाधड़ी हेल्पलाइन':'बैंक सहायता नंबर'}: {d.phone}</a>}
    <External href={d.support??bank.website} kind="bank-web" label={d.support?'बैंक की आधिकारिक सहायता / शिकायत पेज खोलें':'आधिकारिक बैंक वेबसाइट खोलें'}/>
    {d.email&&<a className="handoff-link" data-handoff="bank-email" href={'mailto:'+d.email}><Icon name="write"/>बैंक को ईमेल करें: {d.email}</a>}
    <section className="bank-wa" aria-label="WhatsApp विकल्प">
      <h4>WhatsApp</h4>
      {w?<><p data-bank-wa-kind={w.kind}>{WA_LABEL[w.kind]}</p>{w.note&&<p>{w.note}</p>}
      {wa&&<External href={wa} kind="bank-whatsapp" label={'बैंक की WhatsApp चैट खोलें: +91 '+w.number}/>}
      {!wa&&w.kind!=='restricted'&&<External href={w.source} kind="bank-wa-source" label="बैंक की वेबसाइट पर WhatsApp जानकारी देखें"/>}
      <p>धोखाधड़ी की औपचारिक शिकायत या विशेषज्ञ का जवाब WhatsApp पर सुनिश्चित नहीं है। पैसे कटे हैं तो बैंक की आधिकारिक हेल्पलाइन और 1930 से तुरंत संपर्क करें।</p></>:<p data-bank-wa-unverified>इस बैंक की WhatsApp सुविधा की स्वतंत्र पुष्टि अभी नहीं हुई है। बैंक की आधिकारिक वेबसाइट से जाँचें।</p>}
      <button type="button" className="secondary" data-bank-friend onClick={friend}><Icon name="family"/>परिवार या दोस्त को WhatsApp पर रिपोर्ट भेजें</button>
    </section>
    {draft&&<details className="bank-draft"><summary>बैंक के लिए शिकायत का संदेश तैयार है</summary><p>भेजने से पहले पढ़ें। निजी जानकारी केवल बैंक के आधिकारिक सुरक्षित माध्यम में दें। सामान्य WhatsApp चैट में इसे न भेजें।</p><pre className="share-report" data-bank-draft>{draft}</pre>
      <button type="button" className="secondary" data-handoff-copy="bank-report" onClick={()=>void copy()}>शिकायत का संदेश कॉपी करें</button><p role="status" data-bank-copy-status>{status}</p></details>}
    <details><summary>आधिकारिक स्रोत और समीक्षा</summary><p>निर्देश और नंबर बदल सकते हैं। बैंक ऐप, कार्ड या बैंक की आधिकारिक साइट से पुष्टि करें। अंतिम सूची समीक्षा: {BANK_REVIEW_DATE}</p>
      <p><a href={d.support??bank.website} target="_blank" rel="noopener noreferrer" data-handoff="bank-source">बैंक सहायता स्रोत</a></p>
      {d.phoneSource&&<p><a href={d.phoneSource} target="_blank" rel="noopener noreferrer" data-handoff="bank-source">फोन नंबर का स्रोत</a></p>}
      {w&&<p><a href={w.source} target="_blank" rel="noopener noreferrer" data-handoff="bank-source">WhatsApp सुविधा का स्रोत</a></p>}
      {w?.restriction&&<p><a href={w.restriction} target="_blank" rel="noopener noreferrer" data-handoff="bank-source">WhatsApp की सीमाएँ</a></p>}
    </details>
  </div>;
}
export function BankSupport({state,friend}:{state:IncidentState;friend:()=>void}){
  const [query,setQuery]=useState(''),[all,setAll]=useState(false),[chosen,setChosen]=useState('');
  const selected=BANKS.find(b=>b.id===chosen);
  const results=query.trim()?searchBanks(query):all?BANKS:FEATURED.flatMap(id=>BANKS.filter(b=>b.id===id));
  return <section className="panel bank-support" data-bank-support aria-labelledby="bank-support-title">
    <h2 id="bank-support-title"><Icon name="shield"/> अपने बैंक से मदद लें</h2>
    <p>पैसे कटे या धोखे में भेजे हैं तो बैंक और 1930 से तुरंत संपर्क करें। WhatsApp के जवाब का इंतजार न करें।</p>
    <label htmlFor="bank-search">बैंक का नाम खोजें</label>
    <input id="bank-search" data-bank-search type="search" maxLength={80} autoComplete="off" spellCheck={false} value={query} placeholder="SBI, PNB, Axis, ग्रामीण बैंक" onChange={e=>{setQuery(e.currentTarget.value);setChosen('');}}/>
    <p>केवल बैंक का नाम लिखें। खाता नंबर या गोपनीय जानकारी न लिखें।</p>
    {selected?<><button type="button" className="secondary" data-bank-back onClick={()=>setChosen('')}>दूसरा बैंक चुनें</button><BankDetails key={selected.id+':'+state.sessionId} state={state} bank={selected} friend={friend}/></>:<>
      <p role="status" data-bank-count>{results.length} बैंक</p>
      <div className="bank-options">{results.map(b=><button type="button" className="secondary" key={b.id} data-bank-id={b.id} onClick={()=>setChosen(b.id)}><span>{b.name}</span><Icon name="arrow"/></button>)}</div>
      {!query.trim()&&<button type="button" className="secondary" data-bank-all onClick={()=>setAll(v=>!v)}>{all?'कम बैंक देखें':'सभी '+BANKS.length+' बैंक देखें'}</button>}
      {!results.length&&<p>बैंक नहीं मिला? अपनी बैंकिंग ऐप या कार्ड पर दिया आधिकारिक नंबर इस्तेमाल करें।</p>}
      <button type="button" className="secondary" data-bank-friend onClick={friend}>परिवार या दोस्त से मदद लें</button>
    </>}
    <details><summary>बैंक सूची और अन्य सहायता</summary><p><a data-handoff="bank-directory" href={BANK_REGISTRY_SOURCE} target="_blank" rel="noopener noreferrer">RBI की बैंक वेबसाइट सूची</a></p><p><a data-handoff="bank-directory" href={BANK_GRIEVANCE_SOURCE} target="_blank" rel="noopener noreferrer">RBI की शिकायत संपर्क सूची</a></p><p>बैंक से पहले शिकायत करें। हल न मिले तो पात्रता के अनुसार <a data-handoff="rbi-cms" href="https://cms.rbi.org.in/" target="_blank" rel="noopener noreferrer">RBI शिकायत पोर्टल</a> इस्तेमाल करें।</p></details>
  </section>;
}
