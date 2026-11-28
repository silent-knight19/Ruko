import { describe, expect, it } from 'vitest';
import { CLIP_IDS } from '../src/content/contracts';
import type { ActionId } from '../src/content/contracts';
import { selectAudioPlan } from '../src/domain/audio-plan';
import { deriveGuidance } from '../src/domain/guidance';
import type { GuidanceInput, HarmModule } from '../src/domain/guidance';
import { HARM_ANSWERS, emptyEligibility, emptyHarmAnswers, emptyHarmHints } from '../src/domain/types';
import type { AnalysisResult, HarmAnswer, HarmKind, Playbook } from '../src/domain/types';

const analysis = (overrides: Partial<AnalysisResult> = {}): AnalysisResult => ({
  risk: 'UNCLEAR', playbooks: [], evidence: [], harmHints: emptyHarmHints(),
  clarification: null, suspectedCommunication: false, suspectedFinancialFraud: false, ...overrides,
});
const input = (overrides: Partial<GuidanceInput> = {}): GuidanceInput => ({
  analysis: analysis(), description: { text: 'fictional description', masks: [] }, answers: emptyHarmAnswers(),
  corrections: {}, priorAnswers: {}, eligibility: emptyEligibility(), emergency: false, ...overrides,
});
const combinations = HARM_ANSWERS.flatMap(loss => HARM_ANSWERS.flatMap(credential =>
  HARM_ANSWERS.flatMap(device => HARM_ANSWERS.map(forwarding => ({ loss, credential, device, forwarding })))));

describe('additive harm routing (Phase 0 §6)', () => {
  it('retains generic spoken verification guidance for unclear risk without a specific playbook',()=>{
    const g=deriveGuidance(input());
    expect(g.primaryPlaybook).toBeNull();
    expect(g.playlist).toEqual(['verdict_u','stop_first','play_generic']);
  });
  it.each(combinations)('loss=$loss credential=$credential device=$device forwarding=$forwarding',
    answers => {
      const g = deriveGuidance(input({ answers }));
      const expected: readonly [HarmKind, HarmModule, ActionId][] = [
        ['loss', 'LOSS', 'call-1930'], ['credential', 'CREDENTIAL', 'secure-payment-access'],
        ['device', 'DEVICE', 'device-disconnect'], ['forwarding', 'FORWARD', 'telecom-now'],
      ];
      for (const [kind, module, action] of expected) {
        expect(g.harm.modules.includes(module)).toBe(answers[kind] === 'yes');
        if (answers[kind] === 'yes') expect(g.actions).toContain(action);
      }
      expect(g.harm.modules.includes('UNKNOWN')).toBe(Object.values(answers).includes('unknown'));
      expect(g.harm.reportedLoss).toBe(answers.loss === 'yes');
      expect(g.actions).toContain('family-share');
      expect(new Set(g.actions).size).toBe(g.actions.length);
      expect(new Set(g.playlist).size).toBe(g.playlist.length);
      if (g.harm.modules.length > 0) {
        expect(g.harm.headline).not.toBe('PREVENT');
        expect(g.playlist.some(clip => clip.startsWith('verdict_') || clip === 'stop_first')).toBe(false);
        expect(g.actions).not.toContain('chakshu');
      }
      if (answers.device === 'yes') expect(g.harm.headline).toBe('DEVICE_FIRST');
      else if (answers.loss === 'yes') expect(g.harm.headline).toBe('LOSS');
      else if (answers.credential === 'yes') expect(g.harm.headline).toBe('CREDENTIAL');
      else if (answers.forwarding === 'yes') expect(g.harm.headline).toBe('FORWARD');
      else if (Object.values(answers).includes('unknown')) expect(g.harm.headline).toBe('UNKNOWN');
      else {
        const required: HarmAnswer[] = [answers.loss, answers.credential, answers.device];
        if (answers.forwarding !== 'unanswered') required.push(answers.forwarding);
        expect(g.harm.headline).toBe(required.every(a => a === 'no') ? 'PREVENT' : 'PENDING');
      }
      expect(g.harm.questions).toContain('credential');
      expect(g.harm.questions).toContain('device');
      if (answers.loss === 'yes' && answers.device === 'yes') {
        expect(g.actions.slice(0, 4)).toEqual(['device-disconnect', 'trusted-device', 'call-1930', 'bank-now']);
      }
    });

  it('T13/N02: loss hint routes immediately even for U', () => {
    const hints = { ...emptyHarmHints(), loss: { positive: true, negative: false, uncertain: false } };
    const g = deriveGuidance(input({ analysis: analysis({ harmHints: hints }) }));
    expect(g.harm.headline).toBe('LOSS');
    expect(g.actions).toEqual(expect.arrayContaining(['call-1930', 'bank-now', 'ncrp', 'report-script', 'preserve-evidence']));
    expect(g.playlist).toEqual(['route_loss']);
  });
  it('T14/X06: device-only report does not invent loss', () => {
    const g = deriveGuidance(input({ answers: { ...emptyHarmAnswers(), loss: 'no', credential: 'no', device: 'yes' } }));
    expect(g.harm.modules).toEqual(['DEVICE']);
    expect(g.actions).toEqual(expect.arrayContaining(['device-disconnect', 'trusted-device', 'bank-now']));
    expect(g.harm.reportedLoss).toBe(false);
  });
  it('T25/X03/X09: all independent positive and unknown modules survive', () => {
    const g = deriveGuidance(input({ answers: { loss: 'yes', device: 'yes', credential: 'unknown', forwarding: 'yes' } }));
    expect(g.harm.modules).toEqual(['DEVICE', 'LOSS', 'FORWARD', 'UNKNOWN']);
    expect(g.playlist).toEqual(['route_device', 'route_loss', 'play_forward', 'route_unknown']);
    expect(g.actions).toEqual(expect.arrayContaining(['bank-now', 'call-1930', 'telecom-now', 'check-with-trusted-person']));
  });
  it('X05: positive narrative and negative answer remain contradictory until explicitly corrected', () => {
    const hints = { ...emptyHarmHints(), loss: { positive: true, negative: false, uncertain: false } };
    const i = input({ analysis: analysis({ harmHints: hints }), answers: { ...emptyHarmAnswers(), loss: 'no' } });
    expect(deriveGuidance(i).harm.modules).toEqual(['LOSS', 'UNKNOWN']);
    expect(deriveGuidance(i).harm.contradictions).toEqual(['loss']);
    expect(deriveGuidance({ ...i, corrections: { loss: 'no' } }).harm.modules).toEqual([]);
  });
  it('negative narrative plus explicit yes still routes urgently', () => {
    const hints = { ...emptyHarmHints(), device: { positive: false, negative: true, uncertain: false } };
    const g = deriveGuidance(input({ analysis: analysis({ harmHints: hints }), answers: { ...emptyHarmAnswers(), device: 'yes' } }));
    expect(g.harm.modules).toEqual(['DEVICE', 'UNKNOWN']);
    expect(g.harm.contradictions).toEqual(['device']);
  });
  it('blank emergency: loss help without invented actual loss', () => {
    const g = deriveGuidance(input({ analysis: null, description: null, emergency: true }));
    expect(g.harm.modules).toEqual(['LOSS']);
    expect(g.harm.reportedLoss).toBe(false);
    expect(g.playlist).toEqual(['route_loss']);
  });
  it('forwarding cue requires its own answer before PREVENT', () => {
    const g = deriveGuidance(input({ analysis: analysis({ playbooks: ['FORWARDING'] }),
      answers: { loss: 'no', credential: 'no', device: 'no', forwarding: 'unanswered' } }));
    expect(g.harm.questions).toContain('forwarding');
    expect(g.harm.headline).toBe('PENDING');
  });
});

describe('reporting eligibility and playbook ordering', () => {
  const noHarm = { loss: 'no', credential: 'no', device: 'no', forwarding: 'unanswered' } as const;
  const suspected = analysis({ risk: 'POSSIBLY_SCAM', suspectedCommunication: true, playbooks: ['BANK_KYC'] });
  it.each(['within30', 'older30', 'unknown'] as const)('T47/X10 explicit recency %s', recency => {
    const g = deriveGuidance(input({ analysis: suspected, answers: noHarm,
      eligibility: { recency, channel: 'eligible', sender: 'available' } }));
    expect(g.actions.includes('chakshu')).toBe(recency === 'within30');
    if (recency === 'older30') expect(g.actions).toContain('ncrp');
    if (recency === 'unknown') expect(g.actions).toEqual(expect.arrayContaining(['chakshu-conditional', 'ncrp']));
  });
  it.each(['unknown', 'other'] as const)('channel %s does not qualify', channel => {
    expect(deriveGuidance(input({ analysis: suspected, answers: noHarm,
      eligibility: { recency: 'within30', channel, sender: 'available' } })).actions).not.toContain('chakshu');
  });
  it.each(['unknown', 'unavailable'] as const)('sender %s does not qualify', sender => {
    expect(deriveGuidance(input({ analysis: suspected, answers: noHarm,
      eligibility: { recency: 'within30', channel: 'eligible', sender } })).actions).not.toContain('chakshu');
  });
  it('pending triage does not imply no harm', () => {
    expect(deriveGuidance(input({ analysis: suspected,
      eligibility: { recency: 'within30', channel: 'eligible', sender: 'available' } })).reporting).toBe('conditional');
  });
  it('X07/T39 digital arrest: even without harm, 1930/NCRP and deterministic primary', () => {
    const playbooks: Playbook[] = ['COURIER', 'PAYMENT', 'DIGITAL_ARREST', 'PAYMENT'];
    const g = deriveGuidance(input({ analysis: analysis({ playbooks, risk: 'VERY_LIKELY_SCAM', suspectedCommunication: true }),
      answers: noHarm, eligibility: { recency: 'older30', channel: 'other', sender: 'unavailable' } }));
    expect(g.primaryPlaybook).toBe('DIGITAL_ARREST');
    expect(g.secondaryPlaybooks).toEqual(['PAYMENT', 'COURIER']);
    expect(g.playlist).toEqual(['verdict_vls', 'stop_first', 'play_digital']);
    expect(g.actions).toEqual(expect.arrayContaining(['call-1930', 'ncrp']));
    expect(g.actions).not.toContain('chakshu');
  });
  it('X08 routine communication: no unconditional reporting', () => {
    const g = deriveGuidance(input({ answers: noHarm, analysis: analysis({ playbooks: ['BANK_KYC'] }),
      eligibility: { recency: 'within30', channel: 'eligible', sender: 'available' } }));
    expect(g.actions).not.toContain('chakshu');
    expect(g.actions).not.toContain('ncrp');
  });
  it('T11: mere police/video pretext does not trigger unconditional financial reporting', () => {
    const g = deriveGuidance(input({ analysis: analysis({ playbooks: ['DIGITAL_ARREST'], clarification: 'video-stay' }) }));
    expect(g.actions).not.toContain('call-1930');
    expect(g.actions).not.toContain('ncrp');
    expect(g.harm.modules).toEqual([]);
  });
  it('loss overrides otherwise eligible communication', () => {
    const g = deriveGuidance(input({ analysis: suspected, answers: { ...noHarm, loss: 'yes' },
      eligibility: { recency: 'within30', channel: 'eligible', sender: 'available' } }));
    expect(g.actions).not.toContain('chakshu');
    expect(g.actions).toContain('call-1930');
  });
});

describe('secret-exposure clarification and audio selection', () => {
  it.each(['banking-secret', 'ambiguous-otp', 'delivery-reference', 'identifier'] as const)('mask kind %s', kind => {
    const i = input({ description: { text: '[masked]', masks: [{ kind, span: { start: 0, end: 8 } }] } });
    const g = deriveGuidance(i);
    expect(g.offerExposureQuestion).toBe(kind === 'banking-secret' || kind === 'ambiguous-otp');
    expect(g.harm.modules).toEqual([]);
  });
  it('T37 answer yes/no/unknown independently routes and resolves offer', () => {
    const i = input({ description: { text: '[masked]', masks: [{ kind: 'banking-secret', span: { start: 0, end: 8 } }] } });
    for (const [answer, modules] of [['yes', ['CREDENTIAL']], ['no', []], ['unknown', ['UNKNOWN']]] as const) {
      const g = deriveGuidance({ ...i, answers: { ...emptyHarmAnswers(), credential: answer } });
      expect(g.harm.modules).toEqual(modules);
      expect(g.offerExposureQuestion).toBe(false);
    }
  });
  it('T44 explicit denial does not repeat the exposure prompt', () => {
    const harmHints = { ...emptyHarmHints(), credential: { positive: false, negative: true, uncertain: false } };
    const g = deriveGuidance(input({ analysis: analysis({ harmHints }), description: {
      text: '[masked]', masks: [{ kind: 'banking-secret', span: { start: 0, end: 8 } }],
    } }));
    expect(g.offerExposureQuestion).toBe(false);
    expect(g.harm.modules).toEqual([]);
  });
  it('N10 ambiguous disclosure offers question and X, not C', () => {
    const harmHints = { ...emptyHarmHints(), credential: { positive: false, negative: false, uncertain: true } };
    const g = deriveGuidance(input({ analysis: analysis({ harmHints }) }));
    expect(g.offerExposureQuestion).toBe(true);
    expect(g.harm.modules).toEqual(['UNKNOWN']);
  });
  it('T46 full urgent plan includes every applicable module exactly once', () => {
    const g = deriveGuidance(input({ analysis: analysis({ risk: 'VERY_LIKELY_SCAM', playbooks: ['DIGITAL_ARREST', 'DEVICE'] }),
      answers: { loss: 'yes', device: 'yes', credential: 'yes', forwarding: 'yes' } }));
    expect(g.playlist).toEqual(['route_device', 'route_loss', 'route_exposure', 'play_forward']);
    expect(g.replayableClips).toEqual(g.playlist);
    expect(selectAudioPlan(g, { callStatus: 'inactive', visible: true, recognition: 'idle',
      intent: { kind: 'clip', clip: 'verdict_vls' } })).toEqual([]);
  });
  it('T48 no authorized playback while active, unknown, hidden, listening, stopping or intent absent', () => {
    const g = deriveGuidance(input({ emergency: true }));
    for (const callStatus of ['unknown', 'active', 'inactive'] as const) {
      for (const visible of [true, false]) {
        for (const recognition of ['idle', 'listening', 'stopping'] as const) {
          for (const intent of [{ kind: 'none' }, { kind: 'playlist', origin: 'explicit' }] as const) {
            const plan = selectAudioPlan(g, { callStatus, visible, recognition, intent });
            expect(plan).toEqual(callStatus === 'inactive' && visible && recognition === 'idle' &&
              intent.kind !== 'none' ? ['route_loss'] : []);
          }
        }
      }
    }
  });
  it('all 15 distinct manifest IDs are defined, normal secondary clips replay explicitly', () => {
    expect(new Set(CLIP_IDS).size).toBe(15);
    const g = deriveGuidance(input({ analysis: analysis({ playbooks: ['BANK_KYC', 'COURIER'] }) }));
    expect(g.playlist).toEqual(['verdict_u', 'stop_first', 'play_bank']);
    expect(selectAudioPlan(g, { callStatus: 'inactive', visible: true, recognition: 'idle',
      intent: { kind: 'clip', clip: 'play_courier' } })).toEqual(['play_courier']);
  });
});
