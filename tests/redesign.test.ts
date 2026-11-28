import { describe,it,expect,vi } from 'vitest';
import { validateReport } from '../src/redesign/report';
import { historicalFacts } from '../src/redesign/history';
import { microphoneLevel } from '../src/redesign/meter';
import { createInvestigationService } from '../server/investigation-service';
import { prepareAssessmentNarrative } from '../src/ai/privacy';
import { sanitize } from '../src/domain/sanitize';
const narrative='Caller said send money now';
const valid={verdict:'POSSIBLY_SCAM',topic:'other',summary:'पैसे माँगे गए।',explanation:'अज्ञात व्यक्ति ने भुगतान माँगा।',evidence:[{quote:'send money now',meaning:'जल्दी भुगतान की माँग।'}],alternatives:['वैध भुगतान भी संभव है।'],uncertainties:['पहचान की पुष्टि नहीं हुई।'],forecast:'दबाव बढ़ सकता है।',prevention:['no-payment'],clarification:'',harm:[]};
describe('new investigation contract',()=>{
  it('grounds evidence and rejects fabricated contact numbers or extra fields',()=>{
    expect(validateReport(valid,narrative)).not.toBeNull();
    expect(validateReport({...valid,evidence:[{quote:'not present',meaning:'अज्ञात।'}]},narrative)).toBeNull();
    expect(validateReport({...valid,forecast:'Call 1234567890'},narrative)).toBeNull();
    expect(validateReport({...valid,verdict:'SAFE'},narrative)).toBeNull();
    expect(validateReport({...valid,extra:true},narrative)).toBeNull();
    expect(validateReport({...valid,harm:[{kind:'loss',status:'reported',quote:'not present'}]},narrative)).toBeNull();
    expect(validateReport({...valid,prevention:['avoid-link','verify-family']},narrative)).not.toBeNull();
  });
  it('uses separate sourced historical facts and a real documented digital arrest outcome',()=>{
    const records=historicalFacts('digital-arrest');
    expect(records.some(r=>r.detail.includes('₹2.65 लाख'))).toBe(true);
    expect(records.every(r=>r.url.startsWith('https://www.pib.gov.in/'))).toBe(true);
    expect(historicalFacts('other').some(r=>r.detail.includes('₹2.65 लाख'))).toBe(false);
  });
  it('keeps narrative context and strips identifiers before preview',()=>{
    const preview=prepareAssessmentNarrative(sanitize('Caller said do not send OTP. Later he asked for bank OTP.'));
    expect(preview).toContain('Later');
    expect(prepareAssessmentNarrative(sanitize('my name is Test Person'))).toBeNull();
  });
  it('uses live samples, is flat during silence and clamps peak',()=>{
    expect(microphoneLevel(new Float32Array(1024))).toBe(0);
    expect(microphoneLevel(new Float32Array(1024).fill(0.005))).toBe(0);
    expect(microphoneLevel(new Float32Array(1024).fill(0.09))).toBeGreaterThan(0);
    expect(microphoneLevel(new Float32Array(1024).fill(1))).toBe(1);
  });
  it('sends complete consented narrative to fixed primary model, blocks nonfixture traffic without attestation',async()=>{
    const transport=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(valid)}}]}));
    const service=createInvestigationService({enabled:true,key:'fake',real:false,fixtures:[narrative]},transport);
    expect((await service.run({narrative,consent:true},new AbortController().signal)).ok).toBe(true);
    expect(JSON.parse(String(transport.mock.calls[0]?.[1]?.body))).toMatchObject({model:'openai/gpt-oss-120b',messages:[{role:'system'},{role:'user',content:JSON.stringify({narrative})}]});
    expect((await service.run({narrative:'A different incident',consent:true},new AbortController().signal)).ok).toBe(false);
    expect(transport).toHaveBeenCalledTimes(1);
  });
});
