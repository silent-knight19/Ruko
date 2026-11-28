import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/ui/App';
import { AgeStep, IssueStep, ISSUES, ISSUE_PROMPT } from '../src/ui/Journey';

describe('guided journey shell',()=>{
  const markup=renderToStaticMarkup(<App/>);
  it('opens on a single age step, not the incident dashboard',()=>{
    expect(markup).toContain('data-app="ruko"');
    expect(markup).toContain('data-stage="age"');
    expect(markup).toContain('आपकी उम्र कितनी है?');
    expect(markup).not.toMatch(/class="voice-panel|class="panel gate"|data-nav=|data-issue-step|data-verdict/);
  });
  it('exposes emergency help before age selection',()=>{
    expect(markup).toContain('पैसे भेज दिए या खाते से कटे?');
    expect(markup).toContain('1930');
    expect(markup.indexOf('class="emergency primary"')).toBeLessThan(markup.indexOf('data-age-step'));
  });
  it('offers age ranges, a skip and honest no-persistence disclosure',()=>{
    const age=renderToStaticMarkup(<AgeStep advance={()=>{}}/>);
    expect(age.match(/data-age-choice=/g)).toHaveLength(4);
    expect(age).toContain('data-age-skip');
    expect(age).toContain('उम्र दर्ज या सेव नहीं होती');
    expect(age).not.toMatch(/<input|<form/);
  });
  it('uses local decorative icons only and an accessible heading',()=>{
    expect(markup).toContain('brand-mark');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('aria-labelledby="journey-title"');
    expect(markup).not.toMatch(/<img|<iframe|<script|<link[^>]+href=/);
  });
  it('provides exactly six real-problem choices, with an independent practice route',()=>{
    const issues=renderToStaticMarkup(<IssueStep choose={()=>{}} practice={()=>{}} openGuide={()=>{}}/>);
    expect(issues.match(/data-issue=/g)).toHaveLength(6);
    expect(issues).toContain('data-issue="loss"');
    expect(issues).toContain('data-issue="call"');
    expect(issues).toContain('data-issue="arrest"');
    expect(issues).toContain('सिर्फ अभ्यास करना है');
    expect(issues).not.toMatch(/data-example-id|data-verdict|data-transcript/);
  });
  it('uses a distinct contextual prompt for each issue, with no supplied verdict',()=>{
    expect(new Set(Object.values(ISSUE_PROMPT)).size).toBe(6);
    expect(Object.keys(ISSUE_PROMPT).sort()).toEqual(ISSUES.map(i=>i.id).sort());
    expect(ISSUE_PROMPT.call).toContain('कॉल');
    expect(ISSUE_PROMPT.arrest).toContain('गिरफ्तारी');
  });
  it('shows neither microphone nor provider controls during age selection',()=>{
    expect(markup).not.toMatch(/aria-describedby="voice-status privacy"|data-ai-open|data-family-preview|data-reporting=/);
    expect(markup).toContain('आप बिना इंतज़ार आगे बढ़ सकते हैं');
  });
});

import { Verdict,AssessmentBreakdown } from '../src/ui/Guidance';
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

it('renders warning index and detailed explanation from the same incident without a new provider call',()=>{
  let s=incidentReducer(initialIncident(),{type:'set-call-status',status:'inactive'});
  const sanitized=sanitize('Caller asked for my bank OTP');
  s=incidentReducer(s,{type:'describe',token:revisionToken(s),source:'typed',sanitized,analysis:analyze(sanitized)!});
  const report=renderToStaticMarkup(<><Verdict state={s}/><AssessmentBreakdown state={s}/></>);
  expect(report).toContain('data-warning-score="9"');
  expect(report).toContain('data-assessment-detail');
  expect(report).toContain('बैंक की गोपनीय जानकारी की माँग');
  expect(report).toContain('प्रतिशत संभावना');
  expect(report.indexOf('data-warning-score')).toBeLessThan(report.indexOf('data-assessment-detail'));
});
it('withholds a score on insufficient evidence and never claims the incident is safe',()=>{
  const sanitized=sanitize('Someone sent a link');
  let s=incidentReducer(initialIncident(),{type:'set-call-status',status:'inactive'});
  s=incidentReducer(s,{type:'describe',token:revisionToken(s),source:'typed',sanitized,analysis:analyze(sanitized)!});
  expect(renderToStaticMarkup(<Verdict state={s}/>)).toContain('data-warning-score="insufficient"');
});
