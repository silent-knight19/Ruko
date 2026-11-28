import { selectAudioPlan } from '../domain/audio-plan';
import type { AudioIntent, RecognitionStatus } from '../domain/audio-plan';
import { deriveGuidance } from '../domain/guidance';
import {
  emptyEligibility, emptyHarmAnswers, HARM_KINDS,
} from '../domain/types';
import type {
  AnalysisResult, CallStatus, ClarificationFact, HarmAnswers, HarmAssertions, HarmCorrections,
  HarmKind, QuestionAnswer, ReportingEligibility, SanitizedDescription,
} from '../domain/types';
import type { ClipId } from '../content/contracts';

export type Screen = 'home' | 'call-active' | 'input' | 'listening' | 'review-result' | 'clarification' | 'action';
export type InputSource = 'typed' | 'scenario' | 'voice';
export interface IncidentDescription {
  readonly sanitized: SanitizedDescription;
  readonly analysis: AnalysisResult;
  readonly source: InputSource;
  readonly confirmed: boolean;
  readonly clarification: ClarificationFact | null;
  readonly context?: Readonly<{questionUsed:boolean;proposalRevision:number|null;confirmedLink:boolean}>;
}
export interface IncidentState {
  readonly sessionId: number;
  readonly revision: number;
  readonly recognitionGeneration: number;
  readonly playbackGeneration: number;
  readonly screen: Screen;
  readonly callStatus: CallStatus;
  readonly visible: boolean;
  readonly recognition: RecognitionStatus;
  readonly audioIntent: AudioIntent;
  readonly description: IncidentDescription | null;
  readonly answers: HarmAnswers;
  readonly corrections: HarmCorrections;
  readonly priorAnswers: HarmAssertions;
  readonly eligibility: ReportingEligibility;
  readonly emergency: boolean;
}
export interface RevisionToken { readonly sessionId: number; readonly revision: number }
export interface OperationToken extends RevisionToken { readonly generation: number }
export type IncidentEvent =
  | { readonly type: 'enter-post-call' }
  | { readonly type: 'set-call-status'; readonly status: CallStatus }
  | { readonly type: 'visibility'; readonly visible: boolean }
  | { readonly type: 'navigate'; readonly screen: Exclude<Screen, 'listening'> }
  | { readonly type: 'start-recognition' }
  | { readonly type: 'stop-recognition'; readonly token: OperationToken }
  | { readonly type: 'cancel-recognition' }
  | { readonly type: 'recognition-ended'; readonly token: OperationToken; readonly suppressAutoplay?: boolean;
      readonly result?: { readonly sanitized: SanitizedDescription; readonly analysis: AnalysisResult } }
  | { readonly type: 'describe'; readonly token: RevisionToken; readonly source: Exclude<InputSource, 'voice'>;
      readonly sanitized: SanitizedDescription; readonly analysis: AnalysisResult }
  | { readonly type: 'confirm-description'; readonly token: RevisionToken }
  | { readonly type: 'clarify-risk'; readonly token: RevisionToken; readonly fact: ClarificationFact; readonly analysis: AnalysisResult }
  | { readonly type: 'offer-context-link'; readonly token: RevisionToken }
  | { readonly type: 'answer-context-link'; readonly token: RevisionToken; readonly answer: QuestionAnswer }
  | { readonly type: 'answer-harm'; readonly kind: HarmKind; readonly answer: QuestionAnswer }
  | { readonly type: 'correct-harm'; readonly kind: HarmKind; readonly answer: QuestionAnswer }
  | { readonly type: 'eligibility'; readonly eligibility: ReportingEligibility }
  | { readonly type: 'emergency' }
  | { readonly type: 'dismiss-emergency' }
  | { readonly type: 'replay'; readonly clip?: ClipId }
  | { readonly type: 'stop-audio' }
  | { readonly type: 'external-handoff' }
  | { readonly type: 'reset' };

export function initialIncident(): IncidentState {
  return { sessionId: 1, revision: 0, recognitionGeneration: 0, playbackGeneration: 0,
    screen: 'home', callStatus: 'unknown', visible: true, recognition: 'idle', audioIntent: { kind: 'none' },
    description: null, answers: emptyHarmAnswers(), corrections: {}, priorAnswers: {}, eligibility: emptyEligibility(), emergency: false };
}
export function revisionToken(state: IncidentState): RevisionToken {
  return { sessionId: state.sessionId, revision: state.revision };
}
export function recognitionToken(state: IncidentState): OperationToken {
  return { ...revisionToken(state), generation: state.recognitionGeneration };
}
export function playbackToken(state: IncidentState): OperationToken {
  return { ...revisionToken(state), generation: state.playbackGeneration };
}
function sameRevision(state: IncidentState, token: RevisionToken): boolean {
  return state.sessionId === token.sessionId && state.revision === token.revision;
}
export function isCurrentRecognition(state: IncidentState, token: OperationToken): boolean {
  return sameRevision(state, token) && state.recognitionGeneration === token.generation &&
    state.recognition !== 'idle' && state.callStatus === 'inactive' && state.visible;
}
export function isCurrentPlayback(state: IncidentState, token: OperationToken): boolean {
  return sameRevision(state, token) && state.playbackGeneration === token.generation &&
    incidentAudioPlan(state).length > 0;
}
export function effectiveAnalysis(state:IncidentState):AnalysisResult|null{
  const d=state.description;
  if(!d)return null;
  return d.context?.confirmedLink?{...d.analysis,risk:d.analysis.risk==='UNCLEAR'?'POSSIBLY_SCAM':d.analysis.risk,suspectedCommunication:true}:d.analysis;
}
export function canUseContext(state:IncidentState):boolean{
  const d=state.description,guidance=incidentGuidance(state);
  return Boolean(d&&d.source!=='scenario'&&d.analysis.risk!=='VERY_LIKELY_SCAM'&&!d.context?.confirmedLink&&
    state.visible&&state.callStatus==='inactive'&&state.recognition==='idle'&&
    (state.screen==='review-result'||state.screen==='clarification')&&guidance.harm.modules.length===0&&!guidance.offerExposureQuestion);
}
export function incidentGuidance(state: IncidentState) {
  return deriveGuidance({ analysis: effectiveAnalysis(state), confirmedContextLink:state.description?.context?.confirmedLink===true,
    description: state.description?.sanitized ?? null, answers: state.answers, corrections: state.corrections,
    priorAnswers: state.priorAnswers,
    eligibility: state.eligibility, emergency: state.emergency });
}
export function incidentAudioPlan(state: IncidentState): readonly ClipId[] {
  const guidance = incidentGuidance(state);
  // During input/retry, keep prior harm help available but never replay a stale
  // ordinary verdict. Home replay is the fixed stop-first instruction only.
  const resultVisible = state.screen === 'review-result' || state.screen === 'clarification' || state.screen === 'action';
  const plan = guidance.harm.modules.length === 0 && (!resultVisible || state.description === null)
    ? { ...guidance, playlist: ['stop_first'] as const, replayableClips: ['stop_first'] as const }
    : guidance;
  return selectAudioPlan(plan, { callStatus: state.callStatus,
    visible: state.visible, recognition: state.recognition, intent: state.audioIntent });
}

/** Invalidates old operations before a later adapter may run any effect. */
function invalidate(state: IncidentState): IncidentState {
  return { ...state, revision: state.revision + 1, recognitionGeneration: state.recognitionGeneration + 1,
    playbackGeneration: state.playbackGeneration + 1, recognition: 'idle', audioIntent: { kind: 'none' } };
}
function resultScreen(state: IncidentState): IncidentState {
  return { ...state, screen: incidentGuidance(state).harm.modules.length > 0 ? 'action'
    : state.description !== null ? 'review-result' : 'home' };
}
function acceptDescription(state: IncidentState, sanitized: SanitizedDescription, analysis: AnalysisResult,
  source: InputSource): IncidentState {
  // Empty input cannot manufacture a verdict. Prior explicit harm remains accessible.
  const next = invalidate(state);
  if (sanitized.text.trim().length === 0) return { ...next, screen: 'input' };
  // A description revision is not a new incident. Preserve unresolved prior
  // affirmative narrative harm and contradictions; an explicit correction
  // overrides the previous narrative before carrying it forward.
  const priorAnswers = { ...state.priorAnswers };
  for (const kind of HARM_KINDS) {
    const old = state.description?.analysis.harmHints[kind];
    const corrected = state.corrections[kind];
    const positive = corrected === undefined ? old?.positive === true : corrected === 'yes';
    const negative = corrected === undefined ? old?.negative === true : corrected === 'no';
    const existing = priorAnswers[kind];
    if (positive || negative || existing) priorAnswers[kind] = {
      positive: positive || existing?.positive === true,
      negative: negative || existing?.negative === true,
    };
  }
  return resultScreen({ ...next, description: { sanitized, analysis, source, confirmed: false, clarification: null },
    priorAnswers, corrections: {}, eligibility: emptyEligibility() });
}
function settleInterruptedCapture(state: IncidentState): Screen {
  return state.screen === 'listening' ? 'input' : state.screen;
}

export function incidentReducer(state: IncidentState, event: IncidentEvent): IncidentState {
  switch (event.type) {
    // Post-call UX policy, not a device call-status observation. Explicit
    // capture/replay, visibility, provenance and generation guards still apply.
    case 'enter-post-call':
      return incidentReducer(state,{type:'set-call-status',status:'inactive'});
    case 'set-call-status': {
      if (state.callStatus === event.status) return state;
      const next = invalidate(state);
      return { ...next, callStatus: event.status, screen: settleInterruptedCapture(state) };
    }
    case 'visibility': {
      if (state.visible === event.visible) return state;
      return { ...invalidate(state), visible: event.visible, screen: settleInterruptedCapture(state) };
    }
    case 'navigate':
      if (state.screen === event.screen) return state;
      return { ...invalidate(state), screen: event.screen };
    case 'start-recognition':
      if (!state.visible || state.callStatus !== 'inactive' || state.recognition !== 'idle' || state.description?.source==='scenario') return state;
      return { ...invalidate(state), recognition: 'listening', screen: 'listening' };
    case 'stop-recognition':
      return isCurrentRecognition(state, event.token) && state.recognition === 'listening'
        ? { ...state, recognition: 'stopping' } : state;
    case 'cancel-recognition':
      return state.recognition === 'idle' ? state : { ...invalidate(state), screen: 'input' };
    case 'recognition-ended': {
      if (!isCurrentRecognition(state, event.token)) return state;
      const result = event.result;
      if (result === undefined || result.sanitized.text.trim().length === 0) {
        return { ...invalidate(state), screen: 'input' };
      }
      const next = acceptDescription(state, result.sanitized, result.analysis, 'voice');
      return event.suppressAutoplay ? next : { ...next, audioIntent: { kind: 'playlist', origin: 'post-capture' } };
    }
    case 'describe': {
      if (!sameRevision(state, event.token)) return state;
      // Selecting a labelled scenario is a deliberate new example incident,
      // not an edit of the previous real incident or example.
      if (event.source === 'scenario' && event.sanitized.text.trim().length > 0) {
        const fresh = incidentReducer(state, { type: 'reset' });
        return acceptDescription(fresh, event.sanitized, event.analysis, event.source);
      }
      return acceptDescription(state, event.sanitized, event.analysis, event.source);
    }
    case 'confirm-description':
      if (!sameRevision(state, event.token) || state.description === null || state.description.confirmed) return state;
      return { ...state, description: { ...state.description, confirmed: true } };
    case 'clarify-risk':
      if (!sameRevision(state, event.token) || state.description === null ||
          state.description.clarification !== null || state.description.analysis.clarification !== event.fact.question) return state;
      return resultScreen({ ...invalidate(state), description: { ...state.description,
        analysis: event.analysis, clarification: event.fact } });
    case 'offer-context-link': {
      const d=state.description;
      if(!d||!sameRevision(state,event.token)||!canUseContext(state)||d.clarification!==null||d.analysis.clarification!==null||d.context?.questionUsed)return state;
      return {...state,description:{...d,context:{questionUsed:true,proposalRevision:state.revision,confirmedLink:false}}};
    }
    case 'answer-context-link': {
      const d=state.description;
      if(!d||!sameRevision(state,event.token)||!canUseContext(state)||d.context?.proposalRevision!==state.revision||
        !d.context.questionUsed||d.clarification!==null||d.analysis.clarification!==null)return state;
      return resultScreen({...invalidate(state),description:{...d,context:{questionUsed:true,proposalRevision:null,confirmedLink:event.answer==='yes'}}});
    }
    case 'answer-harm': {
      const previous = state.answers[event.kind];
      if (previous === event.answer) return state;
      const prior = state.priorAnswers[event.kind];
      // Repeated ordinary answer changes cannot silently erase earlier affirmative
      // reports or contradictions. Only an explicit correction clears this field.
      const priorAnswers = { ...state.priorAnswers, [event.kind]: {
        positive: previous === 'yes' || prior?.positive === true,
        negative: previous === 'no' || prior?.negative === true,
      } };
      return resultScreen({ ...invalidate(state), priorAnswers, answers: { ...state.answers, [event.kind]: event.answer } });
    }
    case 'correct-harm': {
      // Explicit correction of the selected harm assertion only, not risk evidence
      // or other harm fields. A fresh description discards this narrative override.
      const priorAnswers = { ...state.priorAnswers };
      delete priorAnswers[event.kind];
      return resultScreen({ ...invalidate(state), priorAnswers, answers: { ...state.answers, [event.kind]: event.answer },
        corrections: { ...state.corrections, [event.kind]: event.answer } });
    }
    case 'eligibility':
      if (state.eligibility.recency === event.eligibility.recency &&
          state.eligibility.channel === event.eligibility.channel && state.eligibility.sender === event.eligibility.sender) return state;
      return { ...invalidate(state), eligibility: event.eligibility, screen: settleInterruptedCapture(state) };
    case 'emergency':
      if (state.emergency && state.screen === 'action' && state.recognition === 'idle') return state;
      return { ...invalidate(state), emergency: true, screen: 'action' };
    case 'dismiss-emergency':
      return state.emergency ? resultScreen({ ...invalidate(state), emergency: false }) : state;
    case 'replay': {
      const intent: AudioIntent = event.clip === undefined ? { kind: 'playlist', origin: 'explicit' }
        : { kind: 'clip', clip: event.clip };
      const candidate = { ...state, audioIntent: intent };
      if (incidentAudioPlan(candidate).length === 0) return state;
      return { ...candidate, playbackGeneration: state.playbackGeneration + 1 };
    }
    case 'stop-audio':
      return { ...state, audioIntent: { kind: 'none' }, playbackGeneration: state.playbackGeneration + 1 };
    case 'external-handoff':
      return { ...invalidate(state), screen: settleInterruptedCapture(state) };
    case 'reset':
      return { ...initialIncident(), sessionId: state.sessionId + 1, visible: state.visible,
        recognitionGeneration: state.recognitionGeneration + 1, playbackGeneration: state.playbackGeneration + 1 };
  }
}
