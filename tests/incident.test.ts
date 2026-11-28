import { describe, expect, it } from 'vitest';
import { incidentReducer as reduce, initialIncident, incidentAudioPlan, incidentGuidance,
  recognitionToken, revisionToken, playbackToken, isCurrentPlayback } from '../src/app/incident';
import { emptyHarmHints } from '../src/domain/types';
import type { AnalysisResult } from '../src/domain/types';
import type { IncidentState } from '../src/app/incident';

const safeAnalysis: AnalysisResult = { risk: 'UNCLEAR', playbooks: [], evidence: [],
  harmHints: emptyHarmHints(), clarification: null, suspectedCommunication: false, suspectedFinancialFraud: false };
const sanitized = { text: 'fictional description', masks: [] };
const lossAnalysis: AnalysisResult = { ...safeAnalysis,
  harmHints: { ...emptyHarmHints(), loss: { positive: true, negative: false, uncertain: false } } };
const inactive = () => reduce(initialIncident(), { type: 'set-call-status', status: 'inactive' });
function describeIncident(state: IncidentState, analysis = safeAnalysis) {
  return reduce(state, { type: 'describe', source: 'typed', token: revisionToken(state), sanitized, analysis });
}

describe('incident reducer lifecycle', () => {
  it('N07: unknown/active gate blocks capture and audio, not typed or emergency paths', () => {
    for (const status of ['unknown', 'active'] as const) {
      const s = reduce(initialIncident(), { type: 'set-call-status', status });
      expect(reduce(s, { type: 'start-recognition' })).toBe(s);
      const typed = describeIncident(s);
      expect(typed.screen).toBe('review-result');
      const emergency = reduce(typed, { type: 'emergency' });
      expect(emergency.screen).toBe('action');
      expect(incidentGuidance(emergency).harm.modules).toEqual(['LOSS']);
      expect(incidentAudioPlan(reduce(emergency, { type: 'replay' }))).toEqual([]);
    }
  });
  it('typed and scenario do not authorize playback even with inactive call', () => {
    const s = inactive();
    for (const source of ['typed', 'scenario'] as const) {
      const next = reduce(s, { type: 'describe', source, token: revisionToken(s), sanitized, analysis: lossAnalysis });
      expect(next.screen).toBe('action');
      expect(next.description?.confirmed).toBe(false);
      expect(incidentAudioPlan(next)).toEqual([]);
      if (source === 'scenario') {
        expect(next.sessionId).not.toBe(s.sessionId);
        expect(next.callStatus).toBe('unknown');
        expect(incidentAudioPlan(reduce(next, { type: 'replay' }))).toEqual([]);
        const unlocked = reduce(next, { type: 'set-call-status', status: 'inactive' });
        expect(incidentAudioPlan(reduce(unlocked, { type: 'replay' }))).toEqual(['route_loss']);
      } else {
        expect(incidentAudioPlan(reduce(next, { type: 'replay' }))).toEqual(['route_loss']);
      }
    }
  });
  it('voice completion uses one revision and harm-first authorized plan', () => {
    const s = reduce(inactive(), { type: 'start-recognition' });
    const token = recognitionToken(s);
    const stopping = reduce(s, { type: 'stop-recognition', token });
    expect(stopping.recognition).toBe('stopping');
    const done = reduce(stopping, { type: 'recognition-ended', token, result: { sanitized, analysis: lossAnalysis } });
    expect(done.recognition).toBe('idle');
    expect(done.screen).toBe('action');
    expect(incidentAudioPlan(done)).toEqual(['route_loss']);
    expect(reduce(done, { type: 'recognition-ended', token, result: { sanitized, analysis: safeAnalysis } })).toBe(done);
  });
  it('N12: emergency cancels capture and invalidates late completion', () => {
    const s = reduce(inactive(), { type: 'start-recognition' });
    const token = recognitionToken(s);
    const emergency = reduce(s, { type: 'emergency' });
    expect(emergency.recognition).toBe('idle');
    expect(reduce(emergency, { type: 'recognition-ended', token, result: { sanitized, analysis: safeAnalysis } })).toBe(emergency);
    expect(reduce(emergency, { type: 'emergency' })).toBe(emergency);
  });
  it('T48: visibility and call-status changes cancel; returning does not resume', () => {
    const s = reduce(describeIncident(inactive()), { type: 'replay' });
    const old = playbackToken(s);
    expect(isCurrentPlayback(s, old)).toBe(true);
    const hidden = reduce(s, { type: 'visibility', visible: false });
    expect(isCurrentPlayback(hidden, old)).toBe(false);
    const returned = reduce(hidden, { type: 'visibility', visible: true });
    expect(incidentAudioPlan(returned)).toEqual([]);
    const replayed = reduce(returned, { type: 'replay' });
    const active = reduce(replayed, { type: 'set-call-status', status: 'active' });
    expect(incidentAudioPlan(active)).toEqual([]);
    expect(incidentAudioPlan(reduce(active, { type: 'set-call-status', status: 'inactive' }))).toEqual([]);
  });
  it('T38: new harm invalidates old generic playback before urgent plan can play', () => {
    const s = reduce(describeIncident(inactive()), { type: 'replay' });
    const old = playbackToken(s);
    const loss = reduce(s, { type: 'answer-harm', kind: 'loss', answer: 'yes' });
    expect(loss.screen).toBe('action');
    expect(isCurrentPlayback(loss, old)).toBe(false);
    expect(incidentAudioPlan(loss)).toEqual([]);
    expect(incidentAudioPlan(reduce(loss, { type: 'replay' }))).toEqual(['route_loss']);
  });
  it('replay replaces generation; start capture cancels audio and replay cannot overlap', () => {
    const s = reduce(describeIncident(inactive()), { type: 'replay' });
    const repeated = reduce(s, { type: 'replay' });
    expect(isCurrentPlayback(repeated, playbackToken(s))).toBe(false);
    const recording = reduce(repeated, { type: 'start-recognition' });
    expect(incidentAudioPlan(recording)).toEqual([]);
    expect(reduce(recording, { type: 'replay' })).toBe(recording);
  });
  it('reset clears incident and rejects old operation and revision tokens', () => {
    const s = reduce(inactive(), { type: 'start-recognition' });
    const reset = reduce(s, { type: 'reset' });
    expect(reset.callStatus).toBe('unknown');
    expect(reset.description).toBeNull();
    expect(reset.answers.loss).toBe('unanswered');
    expect(reset.sessionId).not.toBe(s.sessionId);
    expect(reduce(reset, { type: 'recognition-ended', token: recognitionToken(s), result: { sanitized, analysis: lossAnalysis } })).toBe(reset);
    expect(reduce(reset, { type: 'describe', token: revisionToken(s), source: 'typed', sanitized, analysis: lossAnalysis })).toBe(reset);
  });
  it('T20: empty capture never fabricates result or audio', () => {
    const s = reduce(inactive(), { type: 'start-recognition' });
    const done = reduce(s, { type: 'recognition-ended', token: recognitionToken(s) });
    expect(done.description).toBeNull();
    expect(done.screen).toBe('input');
    expect(incidentAudioPlan(done)).toEqual([]);
  });
  it('X05/X12: conflicting harm remains urgent; explicit correction is scoped and new narrative replaces it', () => {
    const s = describeIncident(inactive(), lossAnalysis);
    const device = reduce(s, { type: 'answer-harm', kind: 'device', answer: 'yes' });
    const conflict = reduce(device, { type: 'answer-harm', kind: 'loss', answer: 'no' });
    expect(incidentGuidance(conflict).harm.modules).toEqual(['DEVICE', 'LOSS', 'UNKNOWN']);
    const corrected = reduce(conflict, { type: 'correct-harm', kind: 'loss', answer: 'no' });
    expect(incidentGuidance(corrected).harm.modules).toEqual(['DEVICE']);
    const edited = describeIncident(corrected, lossAnalysis);
    expect(incidentGuidance(edited).harm.modules).toEqual(['DEVICE', 'LOSS', 'UNKNOWN']);
    expect(edited.corrections).toEqual({});
  });
  it('one risk clarification per description, separate from credential exposure', () => {
    const s = describeIncident(inactive(), { ...safeAnalysis, clarification: 'video-stay' });
    const fact = { question: 'video-stay', answer: 'yes' } as const;
    const next = reduce(s, { type: 'clarify-risk', token: revisionToken(s), fact,
      analysis: { ...safeAnalysis, risk: 'VERY_LIKELY_SCAM', clarification: 'video-stay' } });
    expect(next.description?.clarification).toEqual(fact);
    expect(reduce(next, { type: 'clarify-risk', token: revisionToken(next), fact, analysis: safeAnalysis })).toBe(next);
    const harm = reduce(next, { type: 'answer-harm', kind: 'credential', answer: 'yes' });
    expect(incidentGuidance(harm).harm.modules).toEqual(['CREDENTIAL']);
  });
  it('edit clears old clarification and eligibility; confirm does not recompute', () => {
    const s = describeIncident(inactive());
    const eligible = reduce(s, { type: 'eligibility', eligibility: { recency: 'within30', channel: 'eligible', sender: 'available' } });
    const confirmed = reduce(eligible, { type: 'confirm-description', token: revisionToken(eligible) });
    expect(confirmed.description?.confirmed).toBe(true);
    const edited = describeIncident(confirmed);
    expect(edited.description?.confirmed).toBe(false);
    expect(edited.eligibility.recency).toBe('unknown');
  });
  it('T21 switching scenarios resets prior incident answers, gate, eligibility and tokens', () => {
    const original = describeIncident(inactive(), lossAnalysis);
    const answered = reduce(original, { type: 'answer-harm', kind: 'credential', answer: 'yes' });
    const eligible = reduce(answered, { type: 'eligibility', eligibility: { recency: 'within30', channel: 'eligible', sender: 'available' } });
    const next = reduce(eligible, { type: 'describe', token: revisionToken(eligible), source: 'scenario', sanitized, analysis: safeAnalysis });
    expect(next.sessionId).not.toBe(eligible.sessionId);
    expect(next.callStatus).toBe('unknown');
    expect(next.answers.credential).toBe('unanswered');
    expect(next.eligibility.recency).toBe('unknown');
    expect(incidentGuidance(next).harm.modules).toEqual([]);
    expect(next.description?.analysis).toBe(safeAnalysis);
  });
  it('repeated contradictory ordinary answers keep urgent modules until explicit correction', () => {
    const yes = reduce(inactive(), { type: 'answer-harm', kind: 'loss', answer: 'yes' });
    const no = reduce(yes, { type: 'answer-harm', kind: 'loss', answer: 'no' });
    expect(incidentGuidance(no).harm.modules).toEqual(['LOSS', 'UNKNOWN']);
    const again = reduce(no, { type: 'answer-harm', kind: 'loss', answer: 'yes' });
    expect(incidentGuidance(again).harm.modules).toEqual(['LOSS', 'UNKNOWN']);
    const unknown = reduce(again, { type: 'correct-harm', kind: 'loss', answer: 'unknown' });
    expect(incidentGuidance(unknown).harm.modules).toEqual(['UNKNOWN']);
    const corrected = reduce(unknown, { type: 'correct-harm', kind: 'loss', answer: 'no' });
    expect(incidentGuidance(corrected).harm.modules).toEqual([]);
  });
  it('home explicit replay is stop-first; input and empty retry cannot replay a stale normal verdict', () => {
    const home = reduce(inactive(), { type: 'replay' });
    expect(incidentAudioPlan(home)).toEqual(['stop_first']);
    const result = describeIncident(home);
    const input = reduce(result, { type: 'navigate', screen: 'input' });
    expect(incidentAudioPlan(reduce(input, { type: 'replay' }))).toEqual(['stop_first']);
    expect(incidentAudioPlan(reduce(input, { type: 'replay', clip: 'verdict_u' }))).toEqual([]);
    const empty = reduce(result, { type: 'describe', token: revisionToken(result), source: 'typed',
      sanitized: { text: ' ', masks: [] }, analysis: lossAnalysis });
    expect(empty.screen).toBe('input');
    expect(incidentAudioPlan(empty)).toEqual([]);
    expect(incidentAudioPlan(reduce(empty, { type: 'replay' }))).toEqual(['stop_first']);
  });
  it('external handoff and screen changes invalidate playback and capture', () => {
    const s = reduce(describeIncident(inactive()), { type: 'replay' });
    const handed = reduce(s, { type: 'external-handoff' });
    expect(isCurrentPlayback(handed, playbackToken(s))).toBe(false);
    const recording = reduce(handed, { type: 'start-recognition' });
    const moved = reduce(recording, { type: 'navigate', screen: 'home' });
    expect(reduce(moved, { type: 'recognition-ended', token: recognitionToken(recording), result: { sanitized, analysis: safeAnalysis } })).toBe(moved);
  });
});

describe('security remediation: incident identity',()=>{
  it('ordinary same-incident retry cannot erase narrative loss contradiction',()=>{
    const s=describeIncident(initialIncident(),lossAnalysis);
    const no=reduce(s,{type:'answer-harm',kind:'loss',answer:'no'});
    const edited=describeIncident(no,safeAnalysis);
    expect(incidentGuidance(edited).harm.modules).toEqual(['LOSS','UNKNOWN']);
    expect(incidentGuidance(edited).harm.contradictions).toEqual(['loss']);
    const corrected=reduce(edited,{type:'correct-harm',kind:'loss',answer:'no'});
    expect(incidentGuidance(corrected).harm.modules).toEqual([]);
  });
  it('explicit new incident clears previous affirmative harm, retry does not',()=>{
    const s=reduce(describeIncident(initialIncident(),lossAnalysis),{type:'answer-harm',kind:'loss',answer:'yes'});
    expect(incidentGuidance(describeIncident(s)).harm.modules).toContain('LOSS');
    const fresh=describeIncident(reduce(s,{type:'reset'}));
    expect(fresh.answers.loss).toBe('unanswered');
    expect(incidentGuidance(fresh).harm.modules).toEqual([]);
  });
});


describe('Phase 2 security audit state boundaries',()=>{
  it('forced abort completion cannot authorize automatic audio',()=>{
    const recording=reduce(inactive(),{type:'start-recognition'});
    const result=reduce(recording,{type:'recognition-ended',token:recognitionToken(recording),result:{sanitized,analysis:lossAnalysis},suppressAutoplay:true});
    expect(incidentGuidance(result).harm.modules).toEqual(['LOSS']);
    expect(incidentAudioPlan(result)).toEqual([]);
    expect(incidentAudioPlan(reduce(result,{type:'replay'}))).toEqual(['route_loss']);
  });
  it('a fictional description cannot become a real voice incident without reset',()=>{
    const example=reduce(inactive(),{type:'describe',token:revisionToken(inactive()),source:'scenario',sanitized,analysis:lossAnalysis});
    const edited=reduce(reduce(example,{type:'navigate',screen:'input'}),{type:'set-call-status',status:'inactive'});
    expect(reduce(edited,{type:'start-recognition'})).toBe(edited);
    const fresh=reduce(reduce(edited,{type:'reset'}),{type:'set-call-status',status:'inactive'});
    const recording=reduce(fresh,{type:'start-recognition'});
    const real=reduce(recording,{type:'recognition-ended',token:recognitionToken(recording),result:{sanitized,analysis:safeAnalysis}});
    expect(incidentGuidance(real).harm.modules).toEqual([]);
    expect(real.description?.source).toBe('voice');
  });
});

describe('participant-authorized post-call entry',()=>{
  it('opens a post-call interaction without claiming device observation, capture or autoplay',()=>{
    const fresh=initialIncident();
    const entry=reduce(fresh,{type:'enter-post-call'});
    expect(entry.callStatus).toBe('inactive');
    expect(entry.recognition).toBe('idle');
    expect(incidentAudioPlan(entry)).toEqual([]);
    expect(entry.description).toBeNull();
    expect(entry.answers).toEqual(fresh.answers);
    expect(reduce(entry,{type:'start-recognition'}).recognition).toBe('listening');
    expect(reduce(entry,{type:'reset'}).callStatus).toBe('unknown');
  });
  it('does not bypass hidden-page or fictional-source capture restrictions',()=>{
    const hidden=reduce(reduce(initialIncident(),{type:'visibility',visible:false}),{type:'enter-post-call'});
    expect(reduce(hidden,{type:'start-recognition'})).toBe(hidden);
    expect(reduce(hidden,{type:'replay'})).toBe(hidden);
    const example=reduce(initialIncident(),{type:'describe',source:'scenario',token:revisionToken(initialIncident()),sanitized,analysis:safeAnalysis});
    const entry=reduce(example,{type:'enter-post-call'});
    expect(reduce(entry,{type:'start-recognition'})).toBe(entry);
    expect(incidentAudioPlan(entry)).toEqual([]);
  });
});
