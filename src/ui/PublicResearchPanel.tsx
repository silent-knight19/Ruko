import { useEffect,useRef,useState } from 'react';
import { parseResearch,TOPIC_LABEL } from '../content/public-research';
import type { ResearchTopic,PublicResearch } from '../content/public-research';
import { formatIndia } from '../content/scam-statistics';
export function PublicResearchPanel({topic='national'}:{topic?:ResearchTopic}){
  const [result,setResult]=useState<PublicResearch|null>(null),[status,setStatus]=useState<'idle'|'pending'|'failed'|'done'>('idle');
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function refresh(){
    request.current?.abort();const controller=new AbortController();request.current=controller;setStatus('pending');
    try{
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(24500)]);
      const response=await fetch('/api/research/topic',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({topic}),signal});
      if(!response.ok)throw Error('Unavailable');
      const text=await response.text();if(text.length>32768)throw Error('Response too large');
      const data=parseResearch(JSON.parse(text),topic);if(!data)throw Error('Invalid');
      if(!controller.signal.aborted){setResult(data);setStatus('done');}
    }catch{if(!controller.signal.aborted)setStatus('failed');}
  }
  const stale=result&&Date.now()-result.checkedAt>=7*86400000;
  return <section className="panel public-research" data-public-research aria-label="नई सरकारी जानकारी">
    <h3>नई सरकारी जानकारी देखें</h3>
    <p>केवल सामान्य विषय “{TOPIC_LABEL[topic]}” की खोज होगी। आपका विवरण, नाम या नंबर नहीं भेजा जाएगा। जरूरी सुरक्षा कदमों के लिए खोज का इंतजार न करें।</p>
    <button type="button" className="secondary" data-research-refresh disabled={status==='pending'} onClick={()=>void refresh()}>{status==='pending'?'सरकारी स्रोत देख रहे हैं…':'नई जानकारी जाँचें'}</button>
    {status==='failed'&&<p role="status">नई जानकारी अभी नहीं मिली। ऊपर के तारीख वाले आँकड़े और आधिकारिक सलाह उपलब्ध हैं।</p>}
    {result&&<div data-research-result><p role="status">{stale?'पुरानी सहेजी गई जानकारी':'स्रोत जाँच का समय'}: {new Date(result.checkedAt).toLocaleDateString('hi-IN',{timeZone:'Asia/Kolkata'})}। नई रिपोर्ट उपलब्ध होने की गारंटी नहीं।</p>
      {result.articles.map(a=><article className="stat-topic" key={a.id}><h4>{a.title}</h4><p>प्रकाशन: {a.published} · भारत सरकार / PIB</p>
        {a.metrics.length>0&&<><p>राष्ट्रीय वित्तीय धोखाधड़ी — स्रोत की तालिका से सीधे पढ़े गए आँकड़े। चालू साल का आँकड़ा आंशिक हो सकता है।</p>
        {a.metrics.slice(-3).map(m=><div key={m.year} className="stat-history-row"><strong>{m.year}</strong><span>{formatIndia(m.complaints)} शिकायतें</span><span>₹{formatIndia(m.reportedCrore)} करोड़ रिपोर्ट की गई राशि</span></div>)}</>}
        <a href={a.url} target="_blank" rel="noopener noreferrer" data-handoff="research-source">मूल सरकारी जानकारी पढ़ें</a>
      </article>)}
    </div>}
  </section>;
}
