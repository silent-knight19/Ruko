import type { IncidentState } from '../app/incident';
import { effectiveAnalysis,incidentGuidance } from '../app/incident';
import { HARM_KINDS } from '../domain/types';
import type { HarmKind } from '../domain/types';
import { scamWarningScore,INDICATOR_REASON,TOPIC_DETAIL } from '../domain/assessment-report';
import { ACTION_COPY,INDICATOR,VERDICT,HEADLINE,RISK_QUESTION,LINK_ADVICE,FAMILY_MESSAGE } from './hindi';
import { sanitize } from '../domain/sanitize';
import { statsSummary } from './scam-statistics';

const LABEL:Record<HarmKind,string>={loss:'पैसे भेजे या खाते से कटे',credential:'बैंक की गोपनीय जानकारी साझा की',device:'संदिग्ध ऐप या स्क्रीन शेयर',forwarding:'कॉल फॉरवर्डिंग'};
const clean=(text:string)=>sanitize(text).text.replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/(?:(?:https?|hxxps?|ftp):\/\/|www\.)\S+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/\S*)?/giu,'[लिंक हटाया गया]').trim().slice(0,1200);
/** Report uses reviewed labels by default. Optional user-reviewed narrative
 * is never placed in an external URL, persisted, or transmitted by Ruko. */
export function buildHelpReport(state:IncidentState,includeNarrative=false):string{
  const d=state.description,a=effectiveAnalysis(state),g=incidentGuidance(state);
  if(d?.source==='scenario'||(!a&&!g.harm.modules.length))return FAMILY_MESSAGE;
  const score=a?scamWarningScore(a.risk):null;
  const topics=a?.playbooks.map(p=>TOPIC_DETAIL[p])??[];
  const signals=[...new Set(a?.evidence.map(e=>e.indicator)??[])];
  if(d?.context?.confirmedLink&&!signals.includes('suspicious-link'))signals.push('suspicious-link');
  const harm=HARM_KINDS.filter(k=>g.harm.questions.includes(k)||g.harm.contradictions.includes(k)).map(k=>{
    const correction=state.corrections[k],hint=d?.analysis.harmHints[k],prior=state.priorAnswers[k],answer=state.answers[k];
    const yes=answer==='yes'||prior?.positive===true||(correction===undefined?hint?.positive===true:correction==='yes');
    const no=answer==='no'||prior?.negative===true||(correction===undefined?hint?.negative===true:correction==='no');
    const status=g.harm.contradictions.includes(k)||yes&&no?'जानकारी में विरोध, जाँच जरूरी':yes?'रिपोर्ट किया गया / विवरण में संकेत':g.harm.uncertain.includes(k)?'पता नहीं':no?'नहीं बताया गया नुकसान (स्वतंत्र पुष्टि बाकी)':'अभी जानकारी नहीं';
    return '• '+LABEL[k]+': '+status;
  });
  const actions=g.actions.filter(id=>id!=='family-share'&&id!=='report-script').map((id,i)=>(i+1)+'. '+ACTION_COPY[id]);
  const text=[
    '*रुको | साइबर सुरक्षा सहायता अनुरोध*',
    'नमस्ते, मुझे एक संदिग्ध घटना के बारे में आपकी मदद चाहिए। कृपया नीचे की जानकारी पढ़कर सही कदम उठाने में सहायता करें।',
    '*1. संक्षिप्त आकलन*',
    a?VERDICT[a.risk]:'घटना का पूरा विवरण अभी उपलब्ध नहीं है।',
    'संकेत स्कोर: '+(score===null?'पर्याप्त जानकारी नहीं':score+'/10'),
    'मदद की प्राथमिकता: '+HEADLINE[g.harm.headline],
    '*2. संभावित धोखे का प्रकार और तरीका*',
    ...(topics.length?topics.map(t=>'• '+t.title+': '+t.explanation):['अभी किसी खास तरह के धोखे की पहचान नहीं हुई है।']),
    '*3. मिले चेतावनी संकेत*',
    ...(signals.length?signals.map(i=>'• '+INDICATOR[i]+': '+INDICATOR_REASON[i]):['कोई स्पष्ट संकेत नहीं मिला; सुरक्षित होने की पुष्टि नहीं है।']),
    ...(includeNarrative&&d?.sanitized.text?['*घटना का मेरे शब्दों में विवरण (मेरे द्वारा चुना गया)*',clean(d.sanitized.text)]:[]),
    '*4. नुकसान या जानकारी साझा करने की स्थिति*',...harm,
    ...(state.emergency&&!g.harm.reportedLoss?['तुरंत मदद का अनुरोध किया गया है; पैसों का नुकसान अभी पक्का नहीं है।']:[]),
    '*5. सुझाए गए सुरक्षा कदम (अभी पूरे हुए हैं या नहीं, इसकी पुष्टि नहीं)*',
    ...actions,
    ...(g.linkAdvice?[LINK_ADVICE]:[]),
    '*6. अभी क्या जाँचना बाकी है?*',
    'कॉल करने वाले की पहचान, उसके दावे और खाते की वास्तविक स्थिति की स्वतंत्र पुष्टि बाकी है।',
    ...(a?.clarification?[RISK_QUESTION[a.clarification]]:[]),
    '*7. आपसे अनुरोध*',
    'कृपया मुझसे सीधे बात करें और बैंक या सरकारी सेवा के अपने आधिकारिक संपर्क से जाँचने में मदद करें। नाम, उम्र या अतिरिक्त जानकारी जरूरत होने पर मैं खुद बताऊँगा/बताऊँगी।',
    '*8. भारत में धोखाधड़ी का संदर्भ (इस मामले का प्रमाण नहीं)*',
    ...statsSummary(a,d?.context?.confirmedLink===true),
    'नोट: यह Ruko का प्रारंभिक सुरक्षा आकलन है, सरकारी शिकायत या धोखे का पक्का प्रमाण नहीं। स्कोर संकेतों का स्तर है, प्रतिशत संभावना नहीं। OTP, PIN, पासवर्ड या पैसे किसी मददगार को न दें।',
  ];
  return text.join('\n\n');
}
