import { describe,it,expect } from 'vitest';
import { buildHelpReport } from '../src/content/help-report';
import { FAMILY_MESSAGE } from '../src/content/hindi';
import { HANDOFF } from '../src/content/handoffs';
import { initialIncident,incidentReducer,revisionToken } from '../src/app/incident';
import { sanitize } from '../src/domain/sanitize';
import { analyze } from '../src/domain/analyze';
function incident(text:string,source:'typed'|'scenario'='typed'){
  const state=incidentReducer(initialIncident(),{type:'enter-post-call'});
  const sanitized=sanitize(text);
  return incidentReducer(state,{type:'describe',token:revisionToken(state),source,sanitized,analysis:analyze(sanitized)!});
}
describe('private assistance report',()=>{
  it('keeps generic fallback for no incident and fictional examples',()=>{
    expect(buildHelpReport(initialIncident())).toBe(FAMILY_MESSAGE);
    expect(buildHelpReport(incident('Caller asked for my bank OTP','scenario'),true)).toBe(FAMILY_MESSAGE);
  });
  it('includes structured findings, uncertainty and actions without copying narrative or credentials',()=>{
    const state=incident('Caller asked for my bank OTP 827193. My name is Example Person. https://evil.example');
    const report=buildHelpReport(state);
    for(const section of ['*1. संक्षिप्त आकलन*','*2. संभावित धोखे का प्रकार और तरीका*','*3. मिले चेतावनी संकेत*','*4. नुकसान या जानकारी साझा करने की स्थिति*','*5. सुझाए गए सुरक्षा कदम','*6. अभी क्या जाँचना बाकी है?*','*7. आपसे अनुरोध*'])expect(report).toContain(section);
    expect(report).toContain('9/10');
    expect(report).toContain('बैंक की गोपनीय जानकारी की माँग');
    expect(report).not.toMatch(/827193|Example Person|evil\.example/);
    expect(new URL(HANDOFF.family).searchParams.get('text')).toBe(FAMILY_MESSAGE);
  });
  it('includes optional sanitized narrative only on explicit selection, removing URLs and secret values',()=>{
    const state=incident('Caller asked for my bank OTP 827193. My name is Example Person. https://evil.example');
    const report=buildHelpReport(state,true);
    expect(report).toContain('मेरे शब्दों में विवरण');
    expect(report).toContain('Example Person');
    expect(report).not.toMatch(/827193|evil\.example/);
    expect(report).toContain('[लिंक हटाया गया]');
  });
  it('separates loss from proof of fraud and includes urgent actions',()=>{
    const report=buildHelpReport(incident('An unauthorized debit occurred'));
    expect(report).toContain('पर्याप्त जानकारी नहीं');
    expect(report).toContain('1930');
    expect(report).toContain('अभी पूरे हुए हैं या नहीं');
    expect(report).not.toContain('9/10');
  });
  it('strips bare phishing domains and defanged URLs from optional narrative',()=>{
    const state=incident('Caller told me to open evil-phish.example/kyc or hxxps://bad.test/login');
    const report=buildHelpReport(state,true);
    expect(report).not.toMatch(/evil-phish\.example|bad\.test/);
    expect(report).toContain('[लिंक हटाया गया]');
  });
});
