import { describe, expect, it } from 'vitest';
import { descriptionEvent, editDraft, emptyDraft } from '../src/app/description';
import { initialIncident, incidentReducer, incidentGuidance } from '../src/app/incident';
import { SCENARIOS } from '../src/content/hindi';
import { MASK } from '../src/domain/sanitize';

describe('typed boundary',()=>{
  it.each(SCENARIOS)('$id: scenario and typed use identical analysis',scenario=>{
    const state=initialIncident();
    const draft=editDraft(scenario.text,emptyDraft());
    const typed=descriptionEvent(state,draft,'typed');
    const example=descriptionEvent(state,draft,'scenario');
    if(typed?.type!=='describe'||example?.type!=='describe')throw Error('Missing result');
    expect(typed.analysis).toEqual(example.analysis);
    expect(incidentGuidance(incidentReducer(state,typed))).toEqual(incidentGuidance(incidentReducer(state,example)));
  });
  it('empty input cannot return a verdict',()=>{
    expect(descriptionEvent(initialIncident(),editDraft(' ',emptyDraft()),'typed')).toBeNull();
  });
  it('paste and subsequent secret fragments remain masked',()=>{
    const d=editDraft('Bank OTP 849201',emptyDraft());
    expect(d.text).toContain(MASK);expect(d.text).not.toContain('849201');
    const next=editDraft(d.text+'9',d);
    expect(next.text).toBe(d.text);
    expect(next.masks).toEqual(d.masks);
    const pass=editDraft('Bank password: synthetic',emptyDraft());
    expect(editDraft(pass.text+'Suffix!',pass).text).toBe(pass.text);
  });
  it('repeated spaced fragments after an existing mask cannot expose digits',()=>{
    let d=editDraft('Bank OTP 4',emptyDraft());
    for(const fragment of [' 5',' 6',' 7',' 8',' 9']){
      d=editDraft(d.text+fragment,d);
      expect(d.text).not.toMatch(/\d/);
    }
  });
  it('edit does not retain stale positive evidence',()=>{
    const state=initialIncident();
    const first=descriptionEvent(state,editDraft('OTP मांगा',emptyDraft()),'typed');
    if(first===null)throw Error('Missing initial result');
    const result=incidentReducer(state,first);
    const second=descriptionEvent(result,editDraft('OTP नहीं मांगा',emptyDraft()),'typed');
    if(second===null)throw Error('Missing corrected result');
    expect(incidentReducer(result,second).description?.analysis.risk).toBe('UNCLEAR');
  });
});

describe('audit typed fragment boundary',()=>{
  it('sequential punctuation separated CVV stays masked on every update',()=>{
    let d=editDraft('CVV: 1',emptyDraft());
    for(const fragment of ['.','2','.','3']){
      d=editDraft(d.text+fragment,d);
      expect(d.text).not.toMatch(/\d/);
    }
  });
});

it('full typed replacement masks mixed codes after an earlier redaction',()=>{
  const prior=editDraft('CVV: 1.2.3',emptyDraft());
  const next=editDraft('Bank OTP AB12CD',prior);
  expect(next.text).toBe('Bank OTP '+MASK);
  expect(next.masks.map(m=>m.kind)).toEqual(['banking-secret']);
});

it('masks secrets obfuscated with zero-width joiners or past-tense assignments',()=>{
  const zw=editDraft('My O\u2060TP was 48\u20602910 and password was secretPass1',emptyDraft());
  expect(zw.text).not.toMatch(/482910|secretPass1/);
  expect(zw.masks.length).toBeGreaterThanOrEqual(2);
});
