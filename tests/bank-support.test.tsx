import { describe,it,expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BANKS,searchBanks,bankWhatsAppLink } from '../src/content/bank-support';
import { BankSupport,bankComplaintDraft } from '../src/ui/BankSupport';
import { initialIncident,incidentReducer,revisionToken } from '../src/app/incident';
import { sanitize } from '../src/domain/sanitize';
import { analyze } from '../src/domain/analyze';
const bank=(id:string)=>BANKS.find(b=>b.id===id)!;
describe('local bank assistance directory',()=>{
  it('covers 76 scheduled domestic banks and supplemental Jio without cancelled Paytm licence',()=>{
    expect(BANKS).toHaveLength(77);expect(new Set(BANKS.map(b=>b.id)).size).toBe(77);
    expect(BANKS.filter(b=>b.group==='regional')).toHaveLength(28);
    expect(BANKS.filter(b=>b.group==='public')).toHaveLength(12);
    expect(BANKS.filter(b=>b.group==='private')).toHaveLength(21);
    expect(BANKS.filter(b=>b.group==='small')).toHaveLength(11);
    expect(BANKS.filter(b=>b.group==='payments')).toHaveLength(5);
    expect(BANKS.some(b=>b.name.includes('Paytm'))).toBe(false);
  });
  it('uses searchable aliases and never interprets query as a destination',()=>{
    expect(searchBanks('एसबीआई').map(b=>b.id)).toContain('sbi');
    expect(searchBanks('Punjab National').map(b=>b.id)).toEqual(['pnb']);
    expect(searchBanks('झारखंड ग्रामीण').map(b=>b.id)).toContain('jharkhand');
    expect(searchBanks('evil.example')).toHaveLength(0);
  });
  it('has only static public destinations, no incident text in links',()=>{
    for(const b of BANKS){
      for(const url of [b.website,b.detail.support,b.detail.wa?.source,b.detail.wa?.restriction,b.detail.phoneSource]){
        if(url){const u=new URL(url);expect(u.protocol).toBe('https:');expect(u.username).toBe('');expect(u.password).toBe('');}
      }
      const wa=bankWhatsAppLink(b);
      if(wa)expect(wa).toMatch(/^https:\/\/wa\.me\/91\d{10}$/);
      if(b.detail.phone)expect(b.detail.phone).toMatch(/^\d{8,12}$/);
    }
    expect(bankWhatsAppLink(bank('union'))).toBe('https://wa.me/919666606060');
    expect(bankWhatsAppLink(bank('canara'))).toBeNull();
    expect(bank('pnb').detail.wa?.kind).toBe('blocking');
    expect(bank('pnb').detail.wa?.restriction).toBeTruthy();
    expect(bank('jio').detail.wa).toBeUndefined();
    expect(bankWhatsAppLink(bank('jio'))).toBeNull();
    expect(bank('central').detail.wa?.kind).toBe('complaint');
  });
  it('has independent bank and trusted-person choices before incident data exists',()=>{
    const html=renderToStaticMarkup(<BankSupport state={initialIncident()} friend={()=>{}}/>);
    expect(html).toContain('data-bank-search');expect(html).toContain('data-bank-id="sbi"');expect(html).toContain('data-bank-friend');
    expect(html).not.toContain('data-bank-draft');
  });
  it('prepares a bank-specific complaint from reviewed labels only, not a fictional or raw narrative',()=>{
    let state=incidentReducer(initialIncident(),{type:'enter-post-call'});
    expect(bankComplaintDraft(state,bank('sbi'))).toBeNull();
    const sanitized=sanitize('Caller asked for my bank OTP 827193. Name Example Person. https://evil.example');
    state=incidentReducer(state,{type:'describe',token:revisionToken(state),source:'typed',sanitized,analysis:analyze(sanitized)!});
    const draft=bankComplaintDraft(state,bank('sbi'))!;
    expect(draft).toContain('State Bank of India');expect(draft).toContain('शिकायत का संदर्भ नंबर');expect(draft).toContain('9/10');expect(draft).not.toMatch(/827193|Example Person|evil\.example/);
    expect(draft).not.toContain('*7. आपसे अनुरोध*');
  });
});
