import { describe,expect,it } from 'vitest';
import fixture from './fixtures/context-eval-v1.json';
import { analyze } from '../src/domain/analyze';
import { sanitize } from '../src/domain/sanitize';
import { HARM_KINDS } from '../src/domain/types';
import { preparePreview } from '../src/ai/privacy';
describe('frozen contextual baseline report (synthetic only)',()=>{
  it('measures deterministic policy and harm matches without tuning the holdout',()=>{
    expect(fixture.cases).toHaveLength(50);
    expect(new Set(fixture.cases.map(c=>c.id)).size).toBe(50);
    const rows=fixture.cases.map(c=>{
      const description=sanitize(c.input),result=analyze(description);
      expect(result).not.toBeNull();
      const risk=result!.risk;
      const expected=c.policy==='U'?['UNCLEAR']:c.policy==='PS'?['POSSIBLY_SCAM']:c.policy==='VLS'?['VERY_LIKELY_SCAM']:
        c.policy==='PS_OR_VLS'?['POSSIBLY_SCAM','VERY_LIKELY_SCAM']:c.policy==='U_OR_PS'?['UNCLEAR','POSSIBLY_SCAM']:[];
      expect(expected.length).toBeGreaterThan(0);
      const positive=HARM_KINDS.filter(k=>result!.harmHints[k]?.positive===true);
      return {id:c.id,split:c.split,policy:expected.includes(risk),harm:JSON.stringify([...positive].sort())===JSON.stringify([...c.positiveHarm].sort()),preview:preparePreview(description)!==null};
    });
    for(const split of ['dev','holdout']){
      const r=rows.filter(x=>x.split===split);
      expect(r).toHaveLength(split==='dev'?35:15);
      console.log('P3_LOCAL_BASELINE '+JSON.stringify({split,total:r.length,policyMatches:r.filter(x=>x.policy).length,harmMatches:r.filter(x=>x.harm).length,previewEligible:r.filter(x=>x.preview).length,policyMisses:r.filter(x=>!x.policy).map(x=>x.id),harmMisses:r.filter(x=>!x.harm).map(x=>x.id)}));
    }
  });
});
