import type { AnalysisResult,Indicator,Playbook,Risk,ClarificationFact } from './types';
/** Ordinal warning index, NOT model confidence or probability. No weak
 * evidence score for UNCLEAR and no score of certainty. The detector and
 * harm router never consume this display-only index. */
export function scamWarningScore(risk:Risk):number|null{
  return risk==='VERY_LIKELY_SCAM'?9:risk==='POSSIBLY_SCAM'?6:null;
}
export const INDICATOR_REASON:Readonly<Record<Indicator,string>>={
  authority:'अधिकारी या संस्था का नाम लेना पहचान का प्रमाण नहीं है। स्वतंत्र रूप से पुष्टि करें।',
  pretext:'बताया गया कारण जाँचने की जरूरत है; केवल कारण से धोखा साबित नहीं होता।',
  threat:'डर या दबाव में व्यक्ति बिना जाँच के निर्णय ले सकता है।',
  secrecy:'बात छिपाने का दबाव परिवार या भरोसेमंद लोगों से मदद लेने से रोक सकता है।',
  'video-control':'कॉल पर बने रहने का दबाव आपको स्वतंत्र रूप से जाँच करने से रोक सकता है।',
  'payment-demand':'माँगा गया भुगतान और प्राप्तकर्ता स्वतंत्र रूप से जाँचने की जरूरत है।',
  'bank-secret-demand':'बैंक का OTP, PIN या पासवर्ड किसी को देने से खाते का गलत इस्तेमाल हो सकता है।',
  'pin-to-receive':'पैसे पाने के लिए UPI PIN डालने की माँग भुगतान मंजूर करवाने का तरीका हो सकती है।',
  'suspicious-app':'अनजान ऐप से फोन या बैंकिंग जानकारी तक पहुँच मिल सकती है।',
  'suspicious-link':'भेजा गया लिंक नकली पेज या संदिग्ध डाउनलोड तक ले जा सकता है।',
  'remote-control':'स्क्रीन शेयर या रिमोट एक्सेस से दूसरे व्यक्ति को आपकी निजी जानकारी या फोन का नियंत्रण मिल सकता है।',
  'forwarding-demand':'कॉल फॉरवर्डिंग के निर्देश से आने वाली कॉल दूसरे नंबर पर जा सकती हैं।',
  'remote-arrest':'वीडियो कॉल पर गिरफ्तारी का दावा वैध गिरफ्तारी प्रक्रिया नहीं है।',
  harm:'नुकसान या जानकारी देने का संकेत अलग से जाँचना जरूरी है; इससे अकेले धोखे की पहचान तय नहीं होती।',
};
export const TOPIC_DETAIL:Readonly<Record<Playbook,{title:string;explanation:string}>>={
  DIGITAL_ARREST:{title:'अधिकारी बनकर दबाव डालना',explanation:'ठग पुलिस या जाँच एजेंसी बनकर गिरफ्तारी का डर दिखा सकते हैं और पैसे या लगातार वीडियो कॉल की माँग कर सकते हैं।'},
  DEVICE:{title:'ऐप या फोन का नियंत्रण',explanation:'नकली सहायता के नाम पर ऐप लगवाना या स्क्रीन शेयर करवाना खाते और फोन की जानकारी तक पहुँच का तरीका हो सकता है।'},
  FORWARDING:{title:'कॉल फॉरवर्डिंग',explanation:'किसी बताए हुए कोड से कॉल दूसरी जगह भेजने की सुविधा चालू हो सकती है।'},
  PAYMENT:{title:'भुगतान का अनुरोध',explanation:'ठग शुल्क, रिफंड या पैसे मिलने के नाम पर भुगतान मंजूर करवाने की कोशिश कर सकते हैं।'},
  BANK_KYC:{title:'बैंक या KYC का बहाना',explanation:'खाता बंद होने या KYC अपडेट का दावा कर जानकारी माँगी जा सकती है। सामान्य बैंक सूचना भी संभव है; स्वतंत्र जाँच जरूरी है।'},
  COURIER:{title:'पार्सल या डिलीवरी',explanation:'नकली पार्सल सूचना से शुल्क या लिंक खोलने को कहा जा सकता है। अपेक्षित डिलीवरी का सामान्य कोड बैंक OTP नहीं है।'},
  GENERIC:{title:'संदिग्ध संपर्क',explanation:'संपर्क करने वाले का दावा और उसकी माँग को अलग-अलग आधिकारिक माध्यम से जाँचना जरूरी है।'},
};
const CLARIFIED_INDICATOR:Readonly<Record<ClarificationFact['question'],Indicator>>={
  'video-stay':'video-control','bank-secret-request':'bank-secret-demand','payment-request':'payment-demand','app-request':'suspicious-app',
};
/** Clarification-added evidence uses a placeholder span in the analyzer.
 * Never present that span as a verbatim quote supporting the new fact. */
export function reportEvidence(analysis:AnalysisResult,text:string,clarification:ClarificationFact|null){
  return analysis.evidence.map(e=>{
    const clarified=clarification?.answer==='yes'&&CLARIFIED_INDICATOR[clarification.question]===e.indicator;
    const valid=Number.isInteger(e.span.start)&&Number.isInteger(e.span.end)&&e.span.start>=0&&e.span.end>e.span.start&&e.span.end<=text.length;
    return {indicator:e.indicator,reason:INDICATOR_REASON[e.indicator],quote:!clarified&&valid?text.slice(e.span.start,e.span.end).slice(0,180):null,clarified};
  });
}
