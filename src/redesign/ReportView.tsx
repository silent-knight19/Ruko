import { PREVENTION_COPY } from './report';
import type { InvestigationReport } from './report';
import type { AnalysisResult,Risk } from '../domain/types';
import type { ActionId } from '../content/contracts';
import { ACTION_COPY,DISCLAIMER,VERDICT,INDICATOR } from '../content/hindi';
import { reportEvidence,PLAYBOOK_CONTEXT,TOPIC_DETAIL } from '../domain/assessment-report';
import { historicalFacts,HISTORY_LIMIT } from './history';
export function ReportView({report,risk,description,analysis,actions,mode}:{report:InvestigationReport|null;risk:Risk;description:string;analysis:AnalysisResult|null;actions:readonly ActionId[];mode:'ai'|'local'}){
  const topic=analysis?.risk!=='UNCLEAR'&&analysis?.playbooks.includes('DIGITAL_ARREST')?'digital-arrest':analysis?.risk!=='UNCLEAR'&&analysis?.playbooks.includes('BANK_KYC')?'bank-kyc':analysis?.risk!=='UNCLEAR'&&analysis?.evidence.some(e=>e.indicator==='suspicious-link')?'phishing':'other';
  const history=historicalFacts(report?(risk==='UNCLEAR'?'other':report.topic):topic);
  const localEvidence=analysis?reportEvidence(analysis,description,null):[];
  const localPlaybook=analysis?.playbooks[0];
  return <article className="r-report" data-redesign-report>
    <header><p className="r-eyebrow">आपकी विस्तृत जाँच रिपोर्ट</p><h2>{VERDICT[risk]}</h2><p>{mode==='ai'?'AI आकलन — स्वतंत्र पहचान सत्यापन नहीं':'सीमित स्थानीय जाँच — ऑनलाइन AI उपलब्ध नहीं'}</p></header>
    <section><h3>क्या हुआ?</h3><p>{report?.summary??description}</p>{report&&<details><summary>आपका पूरा विवरण</summary><p>{description}</p></details>}</section>
    <section><h3>धोखे के संकेत और कारण</h3><p>{report?.explanation??(localPlaybook?TOPIC_DETAIL[localPlaybook].explanation:'आपके बताए विवरण से पक्का निष्कर्ष नहीं निकाला जा सकता। नीचे सावधानी के कदम देखें और संबंधित संस्था से खुद जाँच करें।')}</p>
      {report?.evidence.length?<ul>{report.evidence.map((e,i)=><li key={i}><blockquote>{e.quote}</blockquote><p>{e.meaning}</p></li>)}</ul>:!report&&localEvidence.length?<ul>{localEvidence.map((e,i)=><li key={i}><strong>{INDICATOR[e.indicator]}</strong>{e.quote&&<blockquote>{e.quote}</blockquote>}<p>{e.reason}</p></li>)}</ul>:null}</section>
    <section><h3>दूसरी संभावित वजहें और अनिश्चितता</h3>{report?<><ul>{[...report.alternatives,...report.uncertainties].map((v,i)=><li key={i}>{v}</li>)}</ul>{!report.alternatives.length&&!report.uncertainties.length&&<p>कॉल करने वाले की पहचान की पुष्टि नहीं हुई।</p>}</>:<p>{localPlaybook?PLAYBOOK_CONTEXT[localPlaybook].distinction:'स्वतंत्र पुष्टि आवश्यक है।'}</p>}</section>
    <section><h3>आगे क्या हो सकता है?</h3><p>{report?.forecast??(localPlaybook?'यदि यह धोखाधड़ी है: '+PLAYBOOK_CONTEXT[localPlaybook].pattern.join(' ')+' यह संभावित तरीका है, निश्चित भविष्यवाणी नहीं।':'यदि संपर्क धोखाधड़ी का है, तो आगे भुगतान, गोपनीय जानकारी या फोन का नियंत्रण माँगा जा सकता है। यह भविष्यवाणी नहीं है।')}</p></section>
    <section><h3>बचाव के लिए क्या करें?</h3>{report?.prevention.length?<><p>आपकी घटना के अनुसार बचाव:</p><ol>{report.prevention.map(id=><li key={id}>{PREVENTION_COPY[id]}</li>)}</ol></>:null}<p>जरूरी सुरक्षा सहायता:</p><ol>{actions.filter(id=>id!=='family-share'&&id!=='report-script').map(id=><li key={id}>{ACTION_COPY[id]}</li>)}</ol></section>
    <section><h3>ऐसी घटनाएँ पहले कितनी रिपोर्ट हुईं?</h3>{history.map(f=><div className="r-fact" key={f.label}><h4>{f.label}</h4><p>{f.detail}</p><a href={f.url} target="_blank" rel="noreferrer noopener">{f.source} — {f.published}</a></div>)}{!history.some(f=>f.label.startsWith('दर्ज मामला'))&&<p>इस खास प्रकार के मामले में व्यक्तिगत धन वापसी का सत्यापित उदाहरण अभी उपलब्ध नहीं है। ऊपर सामान्य सहायता का आधिकारिक आँकड़ा दिया गया है।</p>}<p className="r-small">{HISTORY_LIMIT}</p></section>
    <p className="r-small">{DISCLAIMER}</p>
  </article>;
}
