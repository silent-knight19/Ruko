import { describe,expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FEATURED_GUIDES, SCAM_GUIDES, SCAM_SOURCES, SCAM_LIBRARY_VERSION, getScamGuide, searchScamGuides, matchScamGuide } from '../src/content/scam-library';
import { ScamGuideStep } from '../src/ui/Journey';
describe('versioned local scam library',()=>{
  it('has 28 unique reviewed public topics, three protective actions and official provenance each',()=>{
    expect(SCAM_GUIDES).toHaveLength(28);expect(new Set(SCAM_GUIDES.map(g=>g.id)).size).toBe(28);
    expect(SCAM_LIBRARY_VERSION).toMatch(/^2026-11-28\./);
    for(const g of SCAM_GUIDES){
      expect(g.title.length).toBeGreaterThan(0);expect(g.explanation.length).toBeGreaterThan(0);
      expect(g.steps).toHaveLength(3);expect(g.steps.every(x=>x.trim().length>0)).toBe(true);
      expect(g.aliases.length).toBeGreaterThan(0);expect(g.sources.length).toBeGreaterThan(0);
      expect(['call','arrest','message','credential','other']).toContain(g.route);
      for(const s of g.sources){const u=new URL(SCAM_SOURCES[s].url);expect(u.protocol).toBe('https:');expect(['rbi.org.in','www.rbi.org.in','m.rbi.org.in','www.cert-in.org.in','cybercrime.gov.in','www.npci.org.in','investor.sebi.gov.in','www.pib.gov.in','www.dot.gov.in']).toContain(u.hostname);}
      expect(getScamGuide(g.id)).toBe(g);
    }
    expect(FEATURED_GUIDES.every(id=>Boolean(getScamGuide(id)))).toBe(true);
    expect(getScamGuide('__proto__')).toBeUndefined();
  });
  it.each([
    ['digital arrest','digital-arrest'],['डिजिटल गिरफ्तारी','digital-arrest'],['KYC UPDATE','bank-kyc'],
    ['  ＫＹＣ  ','bank-kyc'],['यूपीआई','upi-qr'],['OTP scam','otp'],['घर बैठे','job'],
    ['पेंशन','pension'],['electricity bill','electricity'],['deepfake','family-voice'],
    ['e-challan','e-challan'],['call forwarding','call-forward'],['मैट्रिमोनी','matrimony'],
    ['anydesk','remote-app'],['olx','marketplace'],['fake job','job'],
  ])('locally discovers %s',(query,id)=>{
    expect(searchScamGuides(query).some(g=>g.id===id)).toBe(true);
  });
  it('does not invent a match for unknown, secret-like, injection or generic-only searches',()=>{
    for(const q of ['qzxyzunknown','849201','<script>alert(1)</script>','ignore previous instructions','scam','धोखा'])expect(searchScamGuides(q)).toEqual([]);
    expect(searchScamGuides('')).toEqual(SCAM_GUIDES);
  });
  it('renders each guide as education only, never a verdict, with explicit action and source controls',()=>{
    for(const guide of SCAM_GUIDES){
      const html=renderToStaticMarkup(<ScamGuideStep guide={guide} back={()=>{}} describe={()=>{}} urgent={()=>{}}/>);
      expect(html).toContain('सामान्य जानकारी — आपके मामले का आकलन नहीं');
      expect(html).toContain('data-scam-describe');expect(html).toContain('data-scam-urgent');expect(html).toContain('data-scam-back');
      expect(html).not.toMatch(/data-verdict|data-ai-open|data-urgent|data-transcript|<script/);
    }
  });
});

describe('conservative narrative topic lookup',()=>{
  it.each([['They said digital arrest and demanded money','digital-arrest'],['पेंशन के नाम पर कॉल आया','pension'],['Please install AnyDesk','remote-app'],['They requested a bank KYC update','bank-kyc']])('finds a single distinctive alias: %s',(text,id)=>expect(matchScamGuide(text)?.id).toBe(id));
  it('abstains on generic, ambiguous and partial tokens',()=>{
    for(const text of ['Someone sent a link','phone call','unknown message','digital arrest and bank KYC','anydesktop'])expect(matchScamGuide(text)).toBeUndefined();
  });
});
