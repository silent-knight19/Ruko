// RBI scheduled commercial bank list and official website directory reviewed 2026-11-28.
// Excludes cancelled Paytm licence. Also includes Jio Payments Bank from RBI's bank website/grievance directory.
// Homepage links are not individually verified fraud endpoints.
export const BANK_REGISTRY_SOURCE='https://www.rbi.org.in/scripts/banklinks.aspx';
export const BANK_LIST_SOURCE='https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=3657';
export const BANK_GRIEVANCE_SOURCE='https://www.rbi.org.in/Scripts/ComplaintBank.aspx';
export const BANK_REGISTRY = [
  {
    "id": "sbi",
    "name": "State Bank of India",
    "group": "public",
    "website": "https://sbi.bank.in/",
    "aliases": [
      "SBI",
      "एसबीआई",
      "स्टेट बैंक"
    ]
  },
  {
    "id": "bob",
    "name": "Bank of Baroda",
    "group": "public",
    "website": "https://bankofbaroda.bank.in/",
    "aliases": [
      "BOB",
      "बड़ौदा"
    ]
  },
  {
    "id": "boi",
    "name": "Bank of India",
    "group": "public",
    "website": "https://bankofindia.bank.in/",
    "aliases": [
      "BOI",
      "बैंक ऑफ इंडिया"
    ]
  },
  {
    "id": "bom",
    "name": "Bank of Maharashtra",
    "group": "public",
    "website": "https://bankofmaharashtra.bank.in/",
    "aliases": [
      "BOM",
      "महाराष्ट्र"
    ]
  },
  {
    "id": "canara",
    "name": "Canara Bank",
    "group": "public",
    "website": "https://www.canarabank.bank.in/",
    "aliases": [
      "केनरा",
      "कैनरा"
    ]
  },
  {
    "id": "central",
    "name": "Central Bank of India",
    "group": "public",
    "website": "https://centralbank.bank.in/",
    "aliases": [
      "CBI",
      "सेंट्रल बैंक"
    ]
  },
  {
    "id": "indian",
    "name": "Indian Bank",
    "group": "public",
    "website": "https://indianbank.bank.in/",
    "aliases": [
      "इंडियन बैंक"
    ]
  },
  {
    "id": "iob",
    "name": "Indian Overseas Bank",
    "group": "public",
    "website": "https://www.iob.bank.in/",
    "aliases": [
      "IOB",
      "इंडियन ओवरसीज"
    ]
  },
  {
    "id": "psb",
    "name": "Punjab & Sind Bank",
    "group": "public",
    "website": "https://punjabandsind.bank.in/",
    "aliases": [
      "PSB",
      "पंजाब सिंध"
    ]
  },
  {
    "id": "pnb",
    "name": "Punjab National Bank",
    "group": "public",
    "website": "https://pnb.bank.in/",
    "aliases": [
      "PNB",
      "पीएनबी",
      "पंजाब नेशनल"
    ]
  },
  {
    "id": "uco",
    "name": "UCO Bank",
    "group": "public",
    "website": "https://www.uco.bank.in/",
    "aliases": [
      "यूको"
    ]
  },
  {
    "id": "union",
    "name": "Union Bank of India",
    "group": "public",
    "website": "https://www.unionbankonline.bank.in/",
    "aliases": [
      "UBI",
      "यूनियन बैंक"
    ]
  },
  {
    "id": "axis",
    "name": "Axis Bank",
    "group": "private",
    "website": "https://www.axis.bank.in/",
    "aliases": [
      "एक्सिस",
      "ऐक्सिस"
    ]
  },
  {
    "id": "bandhan",
    "name": "Bandhan Bank",
    "group": "private",
    "website": "https://www.bandhan.bank.in/",
    "aliases": [
      "बंधन"
    ]
  },
  {
    "id": "csb",
    "name": "CSB Bank",
    "group": "private",
    "website": "https://www.csb.bank.in/",
    "aliases": [
      "Catholic Syrian"
    ]
  },
  {
    "id": "cub",
    "name": "City Union Bank",
    "group": "private",
    "website": "https://cityunionbank.bank.in/",
    "aliases": [
      "CUB"
    ]
  },
  {
    "id": "dcb",
    "name": "DCB Bank",
    "group": "private",
    "website": "https://www.dcb.bank.in/",
    "aliases": []
  },
  {
    "id": "dhan",
    "name": "Dhanlaxmi Bank",
    "group": "private",
    "website": "https://www.dhan.bank.in/",
    "aliases": [
      "Dhanalakshmi"
    ]
  },
  {
    "id": "federal",
    "name": "Federal Bank",
    "group": "private",
    "website": "https://www.federal.bank.in/",
    "aliases": [
      "फेडरल"
    ]
  },
  {
    "id": "hdfc",
    "name": "HDFC Bank",
    "group": "private",
    "website": "https://www.hdfc.bank.in/",
    "aliases": [
      "एचडीएफसी"
    ]
  },
  {
    "id": "icici",
    "name": "ICICI Bank",
    "group": "private",
    "website": "https://www.icici.bank.in/",
    "aliases": [
      "आईसीआईसीआई"
    ]
  },
  {
    "id": "indusind",
    "name": "IndusInd Bank",
    "group": "private",
    "website": "https://www.indusind.bank.in/",
    "aliases": [
      "इंडसइंड"
    ]
  },
  {
    "id": "idfc",
    "name": "IDFC FIRST Bank",
    "group": "private",
    "website": "https://www.idfcfirst.bank.in/",
    "aliases": [
      "आईडीएफसी"
    ]
  },
  {
    "id": "jkb",
    "name": "Jammu & Kashmir Bank",
    "group": "private",
    "website": "https://jkb.bank.in/",
    "aliases": [
      "J&K Bank"
    ]
  },
  {
    "id": "karnataka",
    "name": "Karnataka Bank",
    "group": "private",
    "website": "https://www.karnatakabank.bank.in/",
    "aliases": []
  },
  {
    "id": "kvb",
    "name": "Karur Vysya Bank",
    "group": "private",
    "website": "https://www.kvb.bank.in/",
    "aliases": [
      "KVB"
    ]
  },
  {
    "id": "kotak",
    "name": "Kotak Mahindra Bank",
    "group": "private",
    "website": "https://www.kotak.bank.in/",
    "aliases": [
      "कोटक",
      "811"
    ]
  },
  {
    "id": "nainital",
    "name": "Nainital Bank",
    "group": "private",
    "website": "https://www.nainitalbank.bank.in/",
    "aliases": [
      "नैनीताल"
    ]
  },
  {
    "id": "rbl",
    "name": "RBL Bank",
    "group": "private",
    "website": "https://www.rbl.bank.in/",
    "aliases": [
      "Ratnakar"
    ]
  },
  {
    "id": "sib",
    "name": "South Indian Bank",
    "group": "private",
    "website": "https://www.southindianbank.bank.in/",
    "aliases": [
      "SIB"
    ]
  },
  {
    "id": "tmb",
    "name": "Tamilnad Mercantile Bank",
    "group": "private",
    "website": "https://www.tmb.bank.in/",
    "aliases": [
      "TMB"
    ]
  },
  {
    "id": "yes",
    "name": "YES Bank",
    "group": "private",
    "website": "https://www.yes.bank.in/",
    "aliases": [
      "यस बैंक"
    ]
  },
  {
    "id": "idbi",
    "name": "IDBI Bank",
    "group": "private",
    "website": "https://www.idbi.bank.in/",
    "aliases": [
      "आईडीबीआई"
    ]
  },
  {
    "id": "au",
    "name": "AU Small Finance Bank",
    "group": "small",
    "website": "https://www.au.bank.in/",
    "aliases": [
      "AU",
      "एयू"
    ]
  },
  {
    "id": "capital",
    "name": "Capital Small Finance Bank",
    "group": "small",
    "website": "https://www.capital.bank.in/",
    "aliases": []
  },
  {
    "id": "equitas",
    "name": "Equitas Small Finance Bank",
    "group": "small",
    "website": "https://equitas.bank.in/",
    "aliases": []
  },
  {
    "id": "esaf",
    "name": "ESAF Small Finance Bank",
    "group": "small",
    "website": "https://www.esaf.bank.in/",
    "aliases": []
  },
  {
    "id": "suryoday",
    "name": "Suryoday Small Finance Bank",
    "group": "small",
    "website": "https://suryoday.bank.in/",
    "aliases": [
      "सूर्योदय"
    ]
  },
  {
    "id": "ujjivan",
    "name": "Ujjivan Small Finance Bank",
    "group": "small",
    "website": "https://www.ujjivansfb.bank.in/",
    "aliases": [
      "उज्जीवन"
    ]
  },
  {
    "id": "utkarsh",
    "name": "Utkarsh Small Finance Bank",
    "group": "small",
    "website": "https://www.utkarsh.bank.in/",
    "aliases": [
      "उत्कर्ष"
    ]
  },
  {
    "id": "slice",
    "name": "slice Small Finance Bank",
    "group": "small",
    "website": "https://slice.bank.in/",
    "aliases": [
      "North East Small Finance Bank",
      "NESFB"
    ]
  },
  {
    "id": "jana",
    "name": "Jana Small Finance Bank",
    "group": "small",
    "website": "https://www.jana.bank.in/",
    "aliases": [
      "जना"
    ]
  },
  {
    "id": "shivalik",
    "name": "Shivalik Small Finance Bank",
    "group": "small",
    "website": "https://shivalik.bank.in/",
    "aliases": []
  },
  {
    "id": "unity",
    "name": "Unity Small Finance Bank",
    "group": "small",
    "website": "https://unity.bank.in/",
    "aliases": []
  },
  {
    "id": "airtel",
    "name": "Airtel Payments Bank",
    "group": "payments",
    "website": "https://www.airtelpayments.bank.in/",
    "aliases": [
      "एयरटेल"
    ]
  },
  {
    "id": "ippb",
    "name": "India Post Payments Bank",
    "group": "payments",
    "website": "https://ippbonline.bank.in/",
    "aliases": [
      "IPPB",
      "पोस्ट ऑफिस"
    ]
  },
  {
    "id": "fino",
    "name": "Fino Payments Bank",
    "group": "payments",
    "website": "https://fino.bank.in/",
    "aliases": [
      "फिनो"
    ]
  },
  {
    "id": "nsdl",
    "name": "NSDL Payments Bank",
    "group": "payments",
    "website": "https://nsdlpayments.bank.in/",
    "aliases": []
  },
  {
    "id": "apgb",
    "name": "Andhra Pradesh Grameena Bank",
    "group": "regional",
    "website": "https://www.apgb.bank.in/",
    "aliases": [
      "APGB"
    ]
  },
  {
    "id": "assam",
    "name": "Assam Gramin Bank",
    "group": "regional",
    "website": "https://agvb.bank.in/",
    "aliases": [
      "AGVB",
      "असम"
    ]
  },
  {
    "id": "arunachal",
    "name": "Arunachal Pradesh Rural Bank",
    "group": "regional",
    "website": "https://www.aprb.bank.in/",
    "aliases": [
      "APRB"
    ]
  },
  {
    "id": "bihar",
    "name": "Bihar Gramin Bank",
    "group": "regional",
    "website": "https://www.bgb.bank.in/",
    "aliases": [
      "BGB",
      "बिहार ग्रामीण"
    ]
  },
  {
    "id": "chhattisgarh",
    "name": "Chhattisgarh Gramin Bank",
    "group": "regional",
    "website": "https://www.cgb.bank.in/",
    "aliases": [
      "CGB"
    ]
  },
  {
    "id": "gujarat",
    "name": "Gujarat Gramin Bank",
    "group": "regional",
    "website": "https://www.ggb.bank.in/",
    "aliases": [
      "GGB"
    ]
  },
  {
    "id": "haryana",
    "name": "Haryana Gramin Bank",
    "group": "regional",
    "website": "https://www.shgb.bank.in/",
    "aliases": [
      "HGB",
      "SHGB"
    ]
  },
  {
    "id": "himachal",
    "name": "Himachal Pradesh Gramin Bank",
    "group": "regional",
    "website": "https://www.hpgb.bank.in/",
    "aliases": [
      "HPGB"
    ]
  },
  {
    "id": "jharkhand",
    "name": "Jharkhand Gramin Bank",
    "group": "regional",
    "website": "https://www.jrgbank.bank.in/",
    "aliases": [
      "JRGB",
      "झारखंड ग्रामीण"
    ]
  },
  {
    "id": "jkgrameen",
    "name": "Jammu and Kashmir Grameen Bank",
    "group": "regional",
    "website": "https://www.jkgrameen.bank.in/",
    "aliases": [
      "JKGB"
    ]
  },
  {
    "id": "karnatakagb",
    "name": "Karnataka Grameena Bank",
    "group": "regional",
    "website": "https://www.karnatakagb.bank.in/",
    "aliases": [
      "Karnataka GB"
    ]
  },
  {
    "id": "kerala",
    "name": "Kerala Grameena Bank",
    "group": "regional",
    "website": "https://www.kgb.bank.in/",
    "aliases": [
      "KGB",
      "केरल"
    ]
  },
  {
    "id": "maharashtra",
    "name": "Maharashtra Gramin Bank",
    "group": "regional",
    "website": "https://www.mahagramin.bank.in/",
    "aliases": [
      "MGB"
    ]
  },
  {
    "id": "mp",
    "name": "Madhya Pradesh Gramin Bank",
    "group": "regional",
    "website": "https://www.mpgb.bank.in/",
    "aliases": [
      "MPGB"
    ]
  },
  {
    "id": "manipur",
    "name": "Manipur Rural Bank",
    "group": "regional",
    "website": "https://www.manipurrural.bank.in/",
    "aliases": [
      "MRB"
    ]
  },
  {
    "id": "meghalaya",
    "name": "Meghalaya Rural Bank",
    "group": "regional",
    "website": "https://www.meghalayaruralbank.bank.in/",
    "aliases": []
  },
  {
    "id": "mizoram",
    "name": "Mizoram Rural Bank",
    "group": "regional",
    "website": "https://www.mrb.bank.in/",
    "aliases": []
  },
  {
    "id": "nagaland",
    "name": "Nagaland Rural Bank",
    "group": "regional",
    "website": "https://www.nrb.bank.in/",
    "aliases": [
      "NRB"
    ]
  },
  {
    "id": "odisha",
    "name": "Odisha Grameen Bank",
    "group": "regional",
    "website": "https://www.odishabank.bank.in/",
    "aliases": [
      "OGB"
    ]
  },
  {
    "id": "punjab",
    "name": "Punjab Gramin Bank",
    "group": "regional",
    "website": "https://www.pgb.bank.in/",
    "aliases": [
      "PGB"
    ]
  },
  {
    "id": "puducherry",
    "name": "Puducherry Grama Bank",
    "group": "regional",
    "website": "https://www.pygb.bank.in/",
    "aliases": [
      "PYGB"
    ]
  },
  {
    "id": "rajasthan",
    "name": "Rajasthan Gramin Bank",
    "group": "regional",
    "website": "https://www.rgb.bank.in/",
    "aliases": [
      "RGB",
      "राजस्थान ग्रामीण"
    ]
  },
  {
    "id": "tamilnadu",
    "name": "Tamil Nadu Grama Bank",
    "group": "regional",
    "website": "https://www.tngb.bank.in/",
    "aliases": [
      "TNGB"
    ]
  },
  {
    "id": "telangana",
    "name": "Telangana Grameena Bank",
    "group": "regional",
    "website": "https://www.tgb.bank.in/",
    "aliases": [
      "TGB"
    ]
  },
  {
    "id": "tripura",
    "name": "Tripura Gramin Bank",
    "group": "regional",
    "website": "https://www.tripuragramin.bank.in/",
    "aliases": []
  },
  {
    "id": "up",
    "name": "Uttar Pradesh Gramin Bank",
    "group": "regional",
    "website": "https://upgb.bank.in/",
    "aliases": [
      "UPGB",
      "उत्तर प्रदेश ग्रामीण"
    ]
  },
  {
    "id": "uttarakhand",
    "name": "Uttarakhand Gramin Bank",
    "group": "regional",
    "website": "https://ukgb.bank.in/",
    "aliases": [
      "UKGB"
    ]
  },
  {
    "id": "westbengal",
    "name": "West Bengal Gramin Bank",
    "group": "regional",
    "website": "https://www.wbgb.bank.in/",
    "aliases": [
      "WBGB",
      "पश्चिम बंगाल"
    ]
  },
  {"id":"jio","name":"Jio Payments Bank","group":"payments","website":"https://www.jiopayments.bank.in/","aliases":["जियो"]}
] as const;
