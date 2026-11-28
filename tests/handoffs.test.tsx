import { describe,expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HANDOFF,COPY_TEXT } from '../src/content/handoffs';
import { FAMILY_MESSAGE,REPORT_SCRIPT } from '../src/content/hindi';
import { ActionList,FamilyPreview,ReportingEligibilityPanel,GeneralReporting } from '../src/ui/Handoffs';
import { deriveGuidance } from '../src/domain/guidance';
import { emptyEligibility,emptyHarmAnswers,emptyHarmHints } from '../src/domain/types';
import type { GuidanceInput } from '../src/domain/guidance';
import type { ReportingEligibility } from '../src/domain/types';

const input=(eligibility:ReportingEligibility,loss=false):GuidanceInput=>({
  analysis:{risk:'POSSIBLY_SCAM',playbooks:['GENERIC'],evidence:[],harmHints:emptyHarmHints(),
    clarification:null,suspectedCommunication:true,suspectedFinancialFraud:false},
  description:null,answers:{...emptyHarmAnswers(),loss:loss?'yes':'no',credential:'no',device:'no'},
  corrections:{},priorAnswers:{},eligibility,emergency:false,
});
const eligible:ReportingEligibility={recency:'within30',channel:'eligible',sender:'available'};
describe('P2-03 fixed handoffs',()=>{
  it('has exactly fixed destinations; numberless generic family message only',()=>{
    expect(HANDOFF.call).toBe('tel:1930');
    expect(HANDOFF.ncrp).toBe('https://cybercrime.gov.in/');
    expect(HANDOFF.chakshu).toBe('https://sancharsaathi.gov.in/sfc/');
    expect(HANDOFF.sanchar).toBe('https://sancharsaathi.gov.in/');
    const family=new URL(HANDOFF.family);
    expect(family.origin).toBe('https://wa.me');expect(family.pathname).toBe('/');
    expect([...family.searchParams.entries()]).toEqual([['text',FAMILY_MESSAGE]]);
    expect(COPY_TEXT).toEqual({number:'1930',script:REPORT_SCRIPT,family:FAMILY_MESSAGE});
  });
  it('does not show direct Chakshu for any unconfirmed or ineligible combination',()=>{
    for(const recency of ['unknown','within30','older30'] as const)
      for(const channel of ['unknown','eligible','other'] as const)
        for(const sender of ['unknown','available','unavailable'] as const){
          const guidance=deriveGuidance(input({recency,channel,sender}));
          const markup=renderToStaticMarkup(<ActionList ids={guidance.actions}/>);
          const allowed=recency==='within30'&&channel==='eligible'&&sender==='available';
          expect(markup.includes('data-handoff="chakshu"')).toBe(allowed);
          expect(markup.includes('data-handoff="sanchar"')).toBe(allowed);
        }
  });
  it('keeps loss actions independent and never offers Chakshu after harm',()=>{
    const guidance=deriveGuidance(input(eligible,true));
    const markup=renderToStaticMarkup(<ActionList ids={guidance.actions}/>);
    expect(markup).toContain('href="tel:1930"');expect(markup).toContain('https://cybercrime.gov.in/');
    expect(markup).toContain('[समय]');expect(markup).toContain('[राशि]');expect(markup).toContain('data-action="bank-now"');
    expect(markup).not.toContain('data-handoff="chakshu"');
  });
  it('exposes only bounded optional eligibility choices; no identifier inputs',()=>{
    const eligibility=emptyEligibility();const guidance=deriveGuidance(input(eligibility));
    const markup=renderToStaticMarkup(<ReportingEligibilityPanel guidance={guidance} eligibility={eligibility} dispatch={()=>{}}/>);
    expect(markup).toContain('data-reporting="conditional"');
    expect(markup.match(/data-report-field=/g)).toHaveLength(3);
    expect(markup.match(/data-report-value=/g)).toHaveLength(9);
    expect(markup).not.toMatch(/<input|<textarea|href=/);
  });
  it('renders generic family preview and copy, with safe external link and no forms',()=>{
    const markup=renderToStaticMarkup(<FamilyPreview trustedDevice example/>);
    expect(markup).toContain(FAMILY_MESSAGE);expect(markup).toContain('noopener noreferrer');
    expect(markup).toContain('data-handoff-copy="family"');expect(markup).toContain('काल्पनिक उदाहरण');
    expect(markup).not.toMatch(/<input|<form|<textarea/);
  });
  it('provides general reporting access without a direct Chakshu recommendation',()=>{
    const markup=renderToStaticMarkup(<GeneralReporting/>);
    expect(markup).toContain('<details');expect(markup).toContain('tel:1930');
    expect(markup).not.toContain('data-handoff="chakshu"');
  });
});
