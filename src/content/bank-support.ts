import { BANK_REGISTRY } from './bank-registry';
export type WhatsAppKind='complaint'|'blocking'|'banking'|'restricted';
interface WhatsAppService {readonly kind:WhatsAppKind;readonly source:string;readonly number?:string;readonly note?:string;readonly restriction?:string}
interface Support {readonly support?:string;readonly phone?:string;readonly phoneKind?:'fraud'|'support';readonly phoneSource?:string;readonly email?:string;readonly wa?:WhatsAppService}
export const BANK_REVIEW_DATE='2026-11-28';
/** Only individually sourced service details. Missing means NOT verified, not unavailable.
 * Complaint means general grievance, never proven acceptance of fraud narratives. */
const DETAILS:Readonly<Partial<Record<string,Support>>>={
  "sbi": {
    "support": "https://sbi.bank.in/en/web/customer-care/contact-centre",
    "phone": "1800111109",
    "phoneKind": "fraud",
    "wa": {
      "number": "9022690226",
      "kind": "complaint",
      "source": "https://sbi.bank.in/web/personal-banking/digital/whatsapp-banking",
      "note": "शिकायत का विकल्प है; धोखाधड़ी के लिए सीधे हेल्पलाइन इस्तेमाल करें।"
    }
  },
  "pnb": {
    "support": "https://pnb.bank.in/Mobile-Banking.html",
    "phone": "18001800",
    "phoneKind": "support",
    "wa": {
      "number": "9264092640",
      "kind": "blocking",
      "source": "https://pnb.bank.in/Mobile-Banking.html",
      "note": "मोबाइल बैंकिंग बंद करने का आपात विकल्प है। WhatsApp पर धोखाधड़ी की शिकायत स्वीकार नहीं होती।",
      "restriction": "https://www.pnbindia.in/downloadprocess.aspx?fid=WGjPghN6hVlvBpUYKxYO+A%3D%3D"
    }
  },
  "axis": {
    "support": "https://www.axis.bank.in/fraud-awareness/fraudulent-transaction",
    "phone": "18004030",
    "phoneKind": "support",
    "phoneSource": "https://www.axis.bank.in/contact-us",
    "wa": {
      "number": "7036165000",
      "kind": "blocking",
      "source": "https://www.axis.bank.in/bank-smart/axis-whatsapp-banking",
      "note": "कार्ड ब्लॉक करने की सुविधा। धोखाधड़ी की शिकायत के लिए बैंक की रिपोर्टिंग सेवा अलग है।"
    }
  },
  "hdfc": {
    "support": "https://www.hdfc.bank.in/need-help/report-unauthorized-transactions",
    "phone": "18001600",
    "phoneKind": "fraud",
    "phoneSource": "https://www.hdfc.bank.in/contact-us",
    "wa": {
      "number": "7070022222",
      "kind": "blocking",
      "source": "https://www.hdfc.bank.in/payments/services/upi-blocking-unblocking-via-whatsapp",
      "note": "UPI रोकने का विकल्प है; अनधिकृत लेन-देन की शिकायत अलग से करें।"
    }
  },
  "icici": {
    "support": "https://www.icici.bank.in/personal-banking/help/online-safe-banking/report-unauthorized-transaction",
    "phone": "18002662",
    "phoneKind": "fraud",
    "wa": {
      "number": "8640086400",
      "kind": "banking",
      "source": "https://www.icici.bank.in/online-services/WhatsApp-Banking"
    }
  },
  "bob": {
    "support": "https://bankofbaroda.bank.in/customer-support",
    "phone": "18005700",
    "phoneKind": "fraud",
    "wa": {
      "number": "8433888777",
      "kind": "blocking",
      "source": "https://bankofbaroda.bank.in/banking-mantra/digital/articles/how-to-block-a-atm-card"
    }
  },
  "boi": {
    "support": "https://bankofindia.bank.in/customer-care",
    "phone": "18001031906",
    "phoneKind": "support",
    "wa": {
      "number": "7997987601",
      "kind": "complaint",
      "source": "https://bankofindia.bank.in/documents/20121/24065467/BOI_AR.pdf",
      "note": "बैंक की वार्षिक रिपोर्ट में शिकायत और कार्ड हॉटलिस्ट विकल्प बताए गए हैं।"
    }
  },
  "bom": {
    "support": "https://bankofmaharashtra.bank.in/spgrs/index.html?source=w",
    "wa": {
      "number": "7066036640",
      "kind": "banking",
      "source": "https://bankofmaharashtra.bank.in/writereaddata/documentlibrary/9817482e-1a91-4d43-95c7-6ce3746130a1.pdf"
    }
  },
  "canara": {
    "support": "https://www.canarabank.bank.in/pages/Contact-Us",
    "phone": "18001030",
    "phoneKind": "support",
    "wa": {
      "number": "18001030",
      "kind": "restricted",
      "source": "https://www.canarabank.bank.in/pages/Contact-Us",
      "restriction": "https://www.canarabank.bank.in/UploadedFiles/Pdf/terms-conditions-whatsapp-banking.pdf",
      "note": "बैंक की शर्तों के अनुसार WhatsApp पर शिकायत या धोखाधड़ी रिपोर्ट नहीं करें।"
    }
  },
  "central": {
    "support": "https://centralbank.bank.in/en/customer_care",
    "phone": "18003030",
    "phoneKind": "support",
    "wa": {
      "number": "6364861866",
      "kind": "complaint",
      "source": "https://centralbank.bank.in/en/customer_care"
    }
  },
  "indian": {
    "support": "https://indianbank.bank.in/en/customer-complaints-/-awareness",
    "phone": "18001700",
    "phoneKind": "fraud",
    "wa": {
      "number": "8754424242",
      "kind": "complaint",
      "source": "https://indianbank.bank.in/en/customer-complaints-/-awareness"
    }
  },
  "iob": {
    "support": "https://www.iob.bank.in/en/contact-centre-information",
    "phone": "04428584890",
    "phoneKind": "fraud",
    "wa": {
      "number": "9677711234",
      "kind": "complaint",
      "source": "https://www.iob.bank.in/en/whatsapp-banking"
    }
  },
  "psb": {
    "support": "https://www.punjabandsind.bank.in/content/fraud",
    "email": "fraudinfo@psb.co.in"
  },
  "uco": {
    "support": "https://spgrs.ucoonline.bank.in/",
    "wa": {
      "number": "8334001234",
      "kind": "blocking",
      "source": "https://www.uco.bank.in/web/guest/whatsapp-banking1",
      "note": "कार्ड/खाता रोकने और शिकायत पोर्टल की लिंक की सुविधा।"
    }
  },
  "union": {
    "support": "https://www.unionbankofindia.bank.in/en/common/grievance-redressal",
    "phone": "1800222243",
    "phoneKind": "fraud",
    "wa": {
      "number": "9666606060",
      "kind": "complaint",
      "source": "https://www.unionbankofindia.bank.in/en/common/grievance-redressal",
      "note": "UVConn के मेनू से शिकायत दर्ज करने का विकल्प।"
    }
  },
  "bandhan": {
    "support": "https://bandhan.bank.in/personal/mobile-banking/whatsapp-banking",
    "phone": "18002588181",
    "phoneKind": "support",
    "wa": {
      "number": "8730003000",
      "kind": "blocking",
      "source": "https://bandhan.bank.in/personal/mobile-banking/whatsapp-banking",
      "restriction": "https://bandhan.bank.in/sites/default/files/2025-08/WhatsApp-Banking-Terms-and-Conditions-22082025.pdf",
      "note": "कार्ड ब्लॉक कर सकते हैं; WhatsApp पर शिकायत या धोखाधड़ी रिपोर्ट नहीं करें।"
    }
  },
  "indusind": {
    "wa": {
      "kind": "restricted",
      "source": "https://www.indusind.bank.in/in/en/personal/tnc-whatsApp-Banking.html",
      "note": "WhatsApp पर शिकायत या धोखाधड़ी रिपोर्ट स्वीकार नहीं होती।"
    }
  },
  "federal": {
    "support": "https://www.federal.bank.in/whatsapp-hub",
    "phone": "18004201199",
    "phoneKind": "support",
    "wa": {
      "number": "9633700800",
      "kind": "blocking",
      "source": "https://federal.bank.in/feddy",
      "note": "Feddy में डेबिट कार्ड ब्लॉक करने की सुविधा।"
    }
  },
  "idfc": {
    "support": "https://www.idfcfirst.bank.in/personal-banking/payments-upi/mobile-banking-services/whatsapp-service",
    "wa": {
      "number": "9555555555",
      "kind": "blocking",
      "source": "https://www.idfcfirst.bank.in/personal-banking/payments-upi/mobile-banking-services/whatsapp-service"
    }
  },
  "kotak": {
    "support": "https://kapps.kotak.com/FraudPreLogin/",
    "wa": {
      "number": "7710811811",
      "kind": "banking",
      "source": "https://www.kotak.bank.in/en/personal-banking/accounts/savings-account/811-zero-balance-digital-savings-account/811-cares.html",
      "note": "केवल Kotak 811 सहायता चैट; सभी Kotak ग्राहकों के लिए सामान्य धोखाधड़ी रिपोर्टिंग चैनल नहीं।"
    }
  },
  "rbl": {
    "wa": {
      "number": "8433598888",
      "kind": "blocking",
      "source": "https://www.rbl.bank.in/personal-banking/ways-to-bank/mobile-banking/whatsapp-banking"
    }
  },
  "yes": {
    "support": "https://www.yes.bank.in/sites/yesbank/steps-to-report-an-unauthorized-transaction",
    "phone": "18001200",
    "phoneKind": "fraud",
    "wa": {
      "number": "8291201200",
      "kind": "banking",
      "source": "https://www.yes.bank.in/sites/yesbank/yes-faq"
    }
  },
  "au": {
    "wa": {
      "number": "8383838399",
      "kind": "blocking",
      "source": "https://www.au.bank.in/personal-banking/digital-banking/online-banking/whatsapp-banking",
      "restriction": "https://www.au.bank.in/personal-banking/digital-banking/online-banking/whatsapp-banking/terms-and-conditions",
      "note": "डेबिट कार्ड ब्लॉक करने का विकल्प; WhatsApp पर धोखाधड़ी रिपोर्ट पर भरोसा न करें।"
    },
    "support": "https://www.au.bank.in/support/contact-us/raise-complaint"
  },
  "ujjivan": {
    "support": "https://www.ujjivansfb.bank.in/whatsapp-banking",
    "phone": "18002082121",
    "phoneKind": "support",
    "wa": {
      "number": "9002082121",
      "kind": "banking",
      "source": "https://www.ujjivansfb.bank.in/whatsapp-banking"
    }
  },
  "ippb": {
    "support": "https://www.ippbonline.com/web/ippb/reach-us",
    "phone": "18008899860",
    "phoneKind": "fraud",
    "wa": {
      "number": "8800756000",
      "kind": "banking",
      "source": "https://ippbonline.bank.in/documents/31498/0/TERMS%2B%26%2BCONDITIONS-%2BPMJJBY%2B%282%29.pdf/872cd50e-a631-145d-9318-6ed65b7858db"
    }
  },
  "fino": {
    "support": "https://www.fino.bank.in/support/contact-us",
    "phone": "18002683930",
    "phoneKind": "fraud",
    "email": "reportfraud@fino.bank.in",
    "wa": {
      "number": "8657008036",
      "kind": "banking",
      "source": "https://www.fino.bank.in/support/contact-us"
    }
  },
  "jharkhand": {
    "support": "https://www.jrgbank.bank.in/complaint_form",
    "email": "complaint@jrgbank.bank.in",
    "wa": {
      "number": "9492754000",
      "kind": "complaint",
      "source": "https://jrgbank.bank.in/assets/pdf/How%20to%20Lodge%20Complain.pdf"
    }
  },
  "kerala": {
    "support": "https://kgb.bank.in/contact",
    "phone": "04972717800",
    "phoneKind": "support",
    "wa": {
      "kind": "banking",
      "source": "https://kgb.bank.in/contact",
      "note": "बैंक संपर्क पेज पर WhatsApp नंबर दिया गया है। वहीं से नंबर की पुष्टि करें।"
    }
  },
  "rajasthan": {
    "wa": {
      "number": "8750187504",
      "kind": "banking",
      "source": "https://www.rgb.bank.in/Documents/FAQ_For_Customers_cbs_hindi.pdf"
    }
  },
  "westbengal": {
    "wa": {
      "number": "8505806500",
      "kind": "banking",
      "source": "https://www.wbgb.bank.in/Whatsapp_banking.aspx"
    }
  },
  "csb": {
    "support": "https://www.csb.bank.in/complaints-redressal",
    "phone": "18002669090",
    "phoneKind": "support",
    "phoneSource": "https://www.csb.bank.in/Whatsapp-Banking",
    "email": "dcpc@csb.bank.in",
    "wa": {
      "number": "9702988880",
      "kind": "blocking",
      "source": "https://www.csb.bank.in/digitalbankingguide/"
    }
  },
  "dcb": {
    "wa": {
      "number": "8657697777",
      "kind": "blocking",
      "source": "https://www.dcb.bank.in/ways-to-bank/dcb-bank-on-whatsapp"
    }
  },
  "dhan": {
    "support": "https://www.dhan.bank.in/unauthorized-Fraudulent-Electronic-Transaction/",
    "phone": "18004251747",
    "phoneKind": "fraud",
    "email": "support@dhanbank.co.in"
  },
  "jkb": {
    "wa": {
      "number": "9906663937",
      "kind": "banking",
      "source": "https://jkb.bank.in/transactions/services/whatsappBanking"
    }
  },
  "kvb": {
    "wa": {
      "number": "9176994444",
      "kind": "blocking",
      "source": "https://www.kvb.bank.in/ways-to-bank/kvb-whatsapp-banking/"
    }
  },
  "nainital": {
    "support": "https://www.nainitalbank.bank.in/en/internet-banking",
    "phone": "18001804031",
    "phoneKind": "fraud"
  },
  "tmb": {
    "support": "https://tmb.bank.in/contact",
    "phone": "18004250426",
    "phoneKind": "support",
    "email": "frm@tmbank.in"
  },
  "idbi": {
    "wa": {
      "number": "8860045678",
      "kind": "blocking",
      "source": "https://www.idbi.bank.in/whatsApp_banking.aspx"
    }
  },
  "suryoday": {
    "support": "https://suryoday.bank.in/contact-us/",
    "phone": "18002667711",
    "phoneKind": "support",
    "wa": {
      "number": "8422890082",
      "kind": "banking",
      "source": "https://suryoday.bank.in/contact-us/"
    }
  },
  "shivalik": {
    "support": "https://shivalik.bank.in/contact-us",
    "phone": "18002025333",
    "phoneKind": "support",
    "phoneSource": "https://shivalik.bank.in/regulatory-section/terms-and-conditions/whatsapp-banking-terms-and-conditions",
    "wa": {
      "kind": "banking",
      "source": "https://shivalik.bank.in/regulatory-section/terms-and-conditions/whatsapp-banking-terms-and-conditions"
    }
  },
  "slice": {
    "support": "https://slice.bank.in/contact-us",
    "phone": "18001211905",
    "phoneKind": "support"
  },
  "jana": {
    "support": "https://www.jana.bank.in/contact-us/",
    "phone": "18002080",
    "phoneKind": "support",
    "email": "customercare@jana.bank.in"
  },
  "equitas": {
    "support": "https://equitas.bank.in/grievance-redressal-procedure/",
    "wa": {
      "number": "8122483766",
      "kind": "banking",
      "source": "https://www.equitasbank.com/strapi-dev/uploads/Liability_Booklet_5_c0c7c1c671.pdf"
    }
  },
  "utkarsh": {
    "support": "https://www.utkarsh.bank.in/contact-us",
    "wa": {
      "number": "9506941111",
      "kind": "blocking",
      "source": "https://www.utkarsh.bank/uploads/pdf/SE_IntimationwithPR_card.pdf",
      "note": "कार्ड ब्लॉक करने की सुविधा; शिकायत का विकल्प बैंक की वेबसाइट पर ले जाता है।"
    }
  },
  "capital": {
    "support": "https://www.capital.bank.in/contact-us"
  },
  "esaf": {
    "support": "https://www.esaf.bank.in/customer-grievance-redressal-policy/"
  },
  "unity": {
    "support": "https://unity.bank.in/docs/other-disclosures/details-of-grievance-redressal-officer-and-escalation-matrix.pdf"
  },
  "jio": {
    "support": "https://www.jiopayments.bank.in/reporting-unauthorised-transactions/",
    "phone": "18008907070",
    "phoneKind": "support",
    "email": "we.care@jiopayments.bank.in"
  },
  "airtel": {
    "support": "https://www.airtelpayments.bank.in/static/contact-us",
    "phone": "180023400",
    "phoneKind": "support",
    "phoneSource": "https://www.airtelpayments.bank.in/help-and-support",
    "wa": {
      "number": "8800688006",
      "kind": "banking",
      "source": "https://www.airtelpayments.bank.in/products/whatsapp-banking"
    }
  },
  "nsdl": {
    "support": "https://www.nsdlpayments.bank.in/contact_us.php",
    "phone": "02242022100",
    "phoneKind": "support"
  },
  "sib": {
    "wa": {
      "number": "9895900555",
      "kind": "banking",
      "source": "https://www.southindianbank.bank.in/other-links/personal/other-services/whatsapp-banking"
    }
  },
  "cub": {
    "wa": {
      "number": "4471225000",
      "kind": "blocking",
      "source": "https://www.cityunionbank.bank.in/cub-whatsapp-banking"
    }
  }
};
export type BankEntry={readonly id:string;readonly name:string;readonly website:string;readonly group:string;readonly aliases:readonly string[];readonly detail:Support};
export const BANKS:readonly BankEntry[]=BANK_REGISTRY.map(b=>({...b,detail:DETAILS[b.id]??{}}));
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
export function searchBanks(query:string):readonly BankEntry[]{
  const q=normalize(query.slice(0,80));if(!q)return BANKS;
  const terms=q.split(' ');
  return BANKS.filter(b=>terms.every(t=>normalize([b.name,b.id,...b.aliases].join(' ')).includes(t)));
}
export function bankWhatsAppLink(bank:BankEntry):string|null{
  const w=bank.detail.wa;
  if(!w?.number||!/^\d{10}$/.test(w.number)||w.kind==='restricted')return null;
  return 'https://wa.me/91'+w.number;
}
