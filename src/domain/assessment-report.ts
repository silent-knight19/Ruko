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

/** Reviewed educational explanations, separate from facts of this case. */
export const PLAYBOOK_CONTEXT:Readonly<Record<Playbook,{pattern:readonly string[];check:string;distinction:string}>>={
  DIGITAL_ARREST:{pattern:['कोई अधिकारी या जांच एजेंसी का नाम लेकर संपर्क करता है।','वह गिरफ्तारी या कानूनी कार्रवाई का डर दिखाकर फैसला जल्दी लेने का दबाव डाल सकता है।','पैसे या फोन पर बने रहने की माँग होने पर स्वतंत्र जाँच करना जरूरी है।'],check:'कॉल काटकर स्थानीय पुलिस या संबंधित विभाग के आधिकारिक कार्यालय से खुद संपर्क करें।',distinction:'असली अधिकारी की पहचान केवल वर्दी, वीडियो, कागज या कॉलर के बताए नंबर से तय नहीं होती।'},
  BANK_KYC:{pattern:['बैंक, KYC या खाता बंद होने का दावा किया जा सकता है।','संदिग्ध व्यक्ति लिंक, ऐप या गोपनीय बैंक जानकारी माँग सकता है।','इससे खाते की जानकारी या भुगतान का दुरुपयोग संभव है।'],check:'बैंक की अपनी ऐप, कार्ड पर दिया नंबर या शाखा इस्तेमाल करें; कॉल करने वाले के लिंक या नंबर से नहीं।',distinction:'शाखा आने या आधिकारिक माध्यम से KYC अपडेट करने का सामान्य अनुरोध अकेले धोखे का संकेत नहीं है।'},
  PAYMENT:{pattern:['रिफंड, इनाम, भुगतान या पैसे मिलने की बात कही जा सकती है।','अनजान QR या भुगतान अनुरोध स्वीकार करने को कहा जा सकता है।','गलत भुगतान मंजूर होने पर आपके खाते से पैसे कट सकते हैं।'],check:'अपने बैंक या UPI ऐप में राशि, प्राप्तकर्ता और कार्रवाई स्वयं पढ़ें; किसी अनजान अनुरोध को मंजूर न करें।',distinction:'सामान्य बिल या खरीद का भुगतान और किसी अनजान व्यक्ति के दबाव में किया गया भुगतान अलग बातें हैं।'},
  DEVICE:{pattern:['कोई तकनीकी मदद या बैंक अपडेट का दावा कर सकता है।','अनजान ऐप लगाने या स्क्रीन दिखाने की माँग हो सकती है।','इससे दूसरे व्यक्ति को निजी जानकारी या डिवाइस तक पहुँच मिल सकती है।'],check:'आधिकारिक सहायता से दूसरे भरोसेमंद फोन पर संपर्क करें; अनजान ऐप और स्क्रीन शेयरिंग की अनुमति न दें।',distinction:'स्वतंत्र रूप से चुना गया आधिकारिक ऐप और अनजान व्यक्ति के भेजे ऐप में अंतर है।'},
  FORWARDING:{pattern:['फोन सेवा ठीक करने का बहाना दिया जा सकता है।','किसी अनजान कोड या फोन सेटिंग का उपयोग करने को कहा जा सकता है।','कॉल दूसरी जगह जाने से आपकी जानकारी का जोखिम बढ़ सकता है।'],check:'अपने मोबाइल ऑपरेटर के आधिकारिक नंबर या स्टोर से कॉल फॉरवर्डिंग की स्थिति जाँचें।',distinction:'कॉल फॉरवर्डिंग का उल्लेख मात्र इस सुविधा के दुरुपयोग का प्रमाण नहीं है।'},
  COURIER:{pattern:['पार्सल, डिलीवरी या कस्टम की समस्या का दावा हो सकता है।','अनजान शुल्क, लिंक या कानूनी धमकी का इस्तेमाल किया जा सकता है।','दावे की पुष्टि के बिना भुगतान या गोपनीय जानकारी देने से नुकसान संभव है।'],check:'अपने ऑर्डर की असली ऐप या कूरियर की आधिकारिक वेबसाइट में ट्रैकिंग देखें।',distinction:'अपेक्षित पार्सल का सामान्य डिलीवरी कोड बैंक OTP नहीं है; दोनों को एक जैसा न समझें।'},
  GENERIC:{pattern:['अचानक आए कॉल या संदेश में कोई दावा किया जाता है।','कभी डर, लालच या जल्दबाजी का दबाव दिया जाता है।','दावे और माँगी गई कार्रवाई को अलग-अलग जाँचना जरूरी है।'],check:'कॉल काटकर पहले से ज्ञात आधिकारिक नंबर से संपर्क करें; भरोसेमंद व्यक्ति से बात करें।',distinction:'अपरिचित नंबर या सामान्य सूचना अकेले धोखा साबित नहीं करती।'},
};
