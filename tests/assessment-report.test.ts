import { describe,it,expect } from 'vitest';
import { scamWarningScore,reportEvidence } from '../src/domain/assessment-report';
import { suggestedFindings,aiWarningIndex } from '../src/ai/findings';
import { analyze } from '../src/domain/analyze';
import { sanitize } from '../src/domain/sanitize';

describe('ordinal warning score, never a probability',()=>{
  it('maps only existing risk levels; unclear never implies low risk or safety',()=>{
    expect(scamWarningScore('VERY_LIKELY_SCAM')).toBe(9);
    expect(scamWarningScore('POSSIBLY_SCAM')).toBe(6);
    expect(scamWarningScore('UNCLEAR')).toBeNull();
  });
  it('does not treat reported loss as proof of a scam',()=>{
    const a=analyze(sanitize('Money was debited from my account'))!;
    expect(a.harmHints.loss.positive).toBe(true);
    expect(a.risk).toBe('UNCLEAR');
    expect(scamWarningScore(a.risk)).toBeNull();
  });
  it('uses sanitized evidence and does not attribute a clarification to an unrelated quote',()=>{
    const d=sanitize('Caller asked for my bank OTP');
    const a=analyze(d)!;
    expect(reportEvidence(a,d.text,null).find(e=>e.indicator==='bank-secret-demand')?.quote).toBeTruthy();
    const evidence=reportEvidence(a,d.text,{question:'bank-secret-request',answer:'yes'});
    expect(evidence.find(e=>e.indicator==='bank-secret-demand')).toMatchObject({quote:null,clarified:true});
    const invalid=reportEvidence({...a,evidence:[{indicator:'threat',span:{start:-1,end:999}}]},d.text,null);
    expect(invalid[0]?.quote).toBeNull();
  });
});
describe('AI-assisted detailed findings are suggestions, not independent proof',()=>{
  const clauses=[{id:'c1',text:'Someone sent a link and asked for remote access'}];
  const link={clauseId:'c1',quote:'sent a link',behavior:'SUSPICIOUS_LINK_REQUEST',actor:'CALLER',assertion:'AFFIRMED_REQUEST'};
  const remote={...link,quote:'asked for remote access',behavior:'REMOTE_APP_REQUEST'};
  const extraction=(...candidates:unknown[])=>({version:'1',candidates});
  it('uses exact quotes and fixed explanation for multiple findings',()=>{
    const findings=suggestedFindings(extraction(link,remote),clauses);
    expect(findings.map(f=>f.indicator)).toEqual(['suspicious-link','suspicious-app']);
    expect(findings.map(f=>f.quote)).toEqual([link.quote,remote.quote]);
    expect(findings.every(f=>f.reason.length>0)).toBe(true);
    expect(suggestedFindings(extraction({...link,quote:'fabricated'}),clauses)).toEqual([]);
  });
  it('excludes contradictory, protective, educational, non-caller and unsupported claims',()=>{
    for(const candidate of [{...link,assertion:'NEGATED'},{...link,assertion:'PROTECTIVE'},{...link,assertion:'QUOTED_EDUCATIONAL'},{...link,actor:'USER'},{...link,behavior:'OTHER_MANIPULATION'}])
      expect(suggestedFindings(extraction(candidate),clauses)).toEqual([]);
    expect(suggestedFindings(extraction(link,{...link,assertion:'NEGATED'}),clauses)).toEqual([]);
  });
});

it('scores only grounded AI indicators, deduplicates behaviors and abstains without evidence',()=>{
  expect(aiWarningIndex([])).toBeNull();
  expect(aiWarningIndex([{indicator:'authority'}])).toBeNull();
  expect(aiWarningIndex([{indicator:'suspicious-link'}])).toBe(4);
  expect(aiWarningIndex([{indicator:'bank-secret-demand'},{indicator:'bank-secret-demand'}])).toBe(8);
  expect(aiWarningIndex([{indicator:'bank-secret-demand'},{indicator:'threat'},{indicator:'payment-demand'}])).toBe(9);
});
