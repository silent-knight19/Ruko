import { NATIONAL_FINANCIAL,NATIONAL_SUSPECTED,STAT_SOURCES,STAT_LIMIT,formatIndia } from '../content/scam-statistics';
import type { TopicStat } from '../content/scam-statistics';
function SourceLink({source}:{source:keyof typeof STAT_SOURCES}){
  const s=STAT_SOURCES[source];
  return <a data-handoff="statistics-source" href={s.url} target="_blank" rel="noopener noreferrer">{s.label} — आधिकारिक स्रोत</a>;
}
export function ScamStatistics({rows=[],national=true,expanded=false}:{rows?:readonly TopicStat[];national?:boolean;expanded?:boolean}){
  if(!national&&!rows.length)return null;
  const latest=NATIONAL_FINANCIAL[2];
  return <details className="scam-context" data-scam-statistics open={expanded||undefined}>
    <summary>भारत में ऐसे धोखों की जानकारी और सरकारी आँकड़े</summary>
    <div className="stat-content">
      <p>यह देश में रिपोर्ट किए गए मामलों की जानकारी है, आपके कॉल का फैसला नहीं। ये ऐतिहासिक आँकड़े हैं।</p>
      {rows.map(s=><article className="stat-topic" data-stat-topic={s.source+':'+s.title} key={s.title}>
        <h3>{s.title} ({s.year})</h3>
        <div className="stat-metrics"><div><strong>{formatIndia(s.count)}</strong><span>{s.countLabel}</span></div>
          {s.defraudedCrore!==undefined&&<div><strong>₹{formatIndia(s.defraudedCrore)} करोड़</strong><span>रिपोर्ट हुई ठगी की राशि</span></div>}</div>
        {s.source==='dot'&&<p>ये संदिग्ध कॉल, SMS या WhatsApp संपर्क की रिपोर्ट हैं; इनमें वास्तविक आर्थिक नुकसान का दावा नहीं है।</p>}
        {s.defraudedCrore===undefined&&<p>इस श्रेणी की सालाना ठगी की राशि इस स्रोत में नहीं दी गई है।</p>}
        <p><SourceLink source={s.source}/></p>
      </article>)}
      {national&&<article className="stat-topic" data-stat-national>
        <h3>पूरे भारत में वित्तीय साइबर धोखाधड़ी ({latest.year})</h3>
        <div className="stat-metrics"><div><strong>{formatIndia(latest.complaints)}</strong><span>वित्तीय धोखाधड़ी की शिकायतें</span></div>
          <div><strong>₹{formatIndia(latest.reportedCrore)} करोड़</strong><span>रिपोर्ट की गई कुल राशि</span></div></div>
        <p>सभी प्रकार की वित्तीय साइबर धोखाधड़ी के आँकड़े हैं, सिर्फ आपके संदिग्ध धोखे के नहीं।</p>
        <div className="stat-history" role="group" aria-label="पिछले वर्षों की वित्तीय धोखाधड़ी की शिकायतें">
          {NATIONAL_FINANCIAL.map(y=><div className="stat-history-row" key={y.year}><strong>{y.year}</strong><span>{formatIndia(y.complaints)} शिकायतें</span><span>₹{formatIndia(y.reportedCrore)} करोड़</span><div className="stat-bar" aria-hidden="true"><i style={{width:(100*y.complaints/latest.complaints)+'%'}}/></div></div>)}
        </div>
        <p><SourceLink source="i4c"/></p>
      </article>}
      {national&&<article className="stat-topic" data-stat-communications><h3>संदिग्ध संपर्कों की अलग गिनती ({NATIONAL_SUSPECTED.year})</h3><div className="stat-metrics"><div><strong>{formatIndia(NATIONAL_SUSPECTED.count)}</strong><span>चक्षु पर रिपोर्ट किए गए संदिग्ध संपर्क</span></div></div><p>ये सभी श्रेणियों में रिपोर्ट किए गए संदिग्ध कॉल, संदेश या WhatsApp संपर्क हैं। इन्हें वित्तीय शिकायतों में जोड़ना या इनसे ठगी का प्रतिशत निकालना सही नहीं है।</p><p><SourceLink source="dot"/></p></article>}
      <p className="stat-limit">{STAT_LIMIT} आँकड़े बाद में संशोधित हो सकते हैं।</p>
    </div>
  </details>;
}
