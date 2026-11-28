import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/ui/App';
import { kokoroAssetsReady } from '../src/audio/availability';

describe('typed journey shell',()=>{
  const markup=renderToStaticMarkup(<App/>);
  it('renders Ruko and three stop-first instructions',()=>{
    expect(markup).toContain('data-app="ruko"');
    expect(markup).toContain('संदिग्ध कॉल काटिए।');
    expect(markup).toContain('पैसे मत भेजिए।');
    expect(markup).toContain('बैंक का OTP या PIN मत बताइए।');
  });
  it('exposes urgent help and the unknown call gate before any description',()=>{
    expect(markup).toContain('पैसे भेज दिए या खाते से कटे?');
    expect(markup).toContain('1930');
    expect(markup).toContain('आवाज़ बंद है');
  });
  it('honestly discloses browser speech service and local Kokoro availability with typing fallback',()=>{
    expect(markup).toContain('आवाज़ पहचान के लिए ब्राउज़र ऑनलाइन सेवा इस्तेमाल कर सकता है।');
    expect(markup).toContain(kokoroAssetsReady?'सलाह सुनिए / फिर सुनिए':'सलाह सुनिए (अभी उपलब्ध नहीं)');
    expect(markup).toContain('लिखकर बताइए');
    expect(markup).toMatch(/data-nav="examples"[^>]*>/);
    expect(markup).toContain('OTP, PIN, कार्ड या आधार नंबर न बताएं।');
    expect(markup).toContain('disabled=""');
  });
});


describe('voice-led UI redesign',()=>{
  const markup=renderToStaticMarkup(<App/>);
  it('keeps emergency control before the safety workspace and has a single live-call gate',()=>{
    expect(markup.indexOf('class="emergency primary"')).toBeLessThan(markup.indexOf('workspace workspace-split'));
    expect(markup.match(/class="panel gate"/g)).toHaveLength(1);
    expect(markup).toContain('data-call-status="unknown"');
    expect(markup).toContain('aria-describedby="voice-status privacy"');
  });
  it('uses local decorative voice graphics and a labelled primary voice action',()=>{
    expect(markup).toContain('brand-mark');
    expect(markup).toContain('voice-bars');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toMatch(/<img|<iframe|<script|<link[^>]+href=/);
  });
});

describe('focused information architecture',()=>{
  const markup=renderToStaticMarkup(<App/>);
  it('keeps four secondary destinations under a closed disclosure with exactly one selected',()=>{
    expect(markup.match(/data-nav=/g)).toHaveLength(4);
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
    expect(markup).toContain('data-view="case"');
    expect(markup).toContain('aria-label="अन्य मदद"');
    expect(markup).toContain('<details class="more-menu"><summary>और मदद व विकल्प</summary>');
    expect(markup).not.toContain('class="result-nav"');
  });
  it('home does not mount unrelated example, family or reporting content',()=>{
    expect(markup).not.toMatch(/data-scenarios|data-family-preview|data-reporting=|class="panel privacy-footer"/);
    expect(markup).toContain('data-call-status="unknown"');
    expect(markup).toContain('गोपनीयता और सीमाएँ');
    expect(markup).toContain('पैसे भेज दिए या खाते से कटे?');
  });
});

import { Verdict } from '../src/ui/Guidance';
import { initialIncident,incidentReducer,revisionToken } from '../src/app/incident';
import { sanitize } from '../src/domain/sanitize';
import { analyze } from '../src/domain/analyze';
it('confirmed AI link never contradicts itself with a no-signal message',()=>{
  let s=incidentReducer(initialIncident(),{type:'set-call-status',status:'inactive'});
  const sanitized=sanitize('Someone sent a link');
  s=incidentReducer(s,{type:'describe',token:revisionToken(s),source:'typed',sanitized,analysis:analyze(sanitized)!});
  s=incidentReducer(s,{type:'offer-context-link',token:revisionToken(s)});
  s=incidentReducer(s,{type:'answer-context-link',token:revisionToken(s),answer:'yes'});
  const markup=renderToStaticMarkup(<Verdict state={s}/>);
  expect(markup).toContain('data-context-confirmed');expect(markup).not.toContain('सुरक्षित होने की पुष्टि नहीं हुई है।');
  expect(markup).toContain('यह धोखा हो सकता है।');
});
