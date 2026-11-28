/** Pure contracts. All transcript spans are offsets in sanitized display text. */
export type Risk = 'VERY_LIKELY_SCAM' | 'POSSIBLY_SCAM' | 'UNCLEAR';
export const PLAYBOOK_PRIORITY = [
  'DIGITAL_ARREST', 'DEVICE', 'FORWARDING', 'PAYMENT',
  'BANK_KYC', 'COURIER', 'GENERIC',
] as const;
export type Playbook = (typeof PLAYBOOK_PRIORITY)[number];

export const HARM_KINDS = ['loss', 'credential', 'device', 'forwarding'] as const;
export type HarmKind = (typeof HARM_KINDS)[number];
export const HARM_ANSWERS = ['unanswered', 'yes', 'no', 'unknown'] as const;
export type HarmAnswer = (typeof HARM_ANSWERS)[number];
export type DecisiveAnswer = 'yes' | 'no';
export type QuestionAnswer = Exclude<HarmAnswer, 'unanswered'>;
export type HarmAnswers = Readonly<Record<HarmKind, HarmAnswer>>;

/** A narrative can contain conflicting statements. Do not collapse them to a boolean. */
export interface HarmHint {
  readonly positive: boolean;
  readonly negative: boolean;
  readonly uncertain: boolean;
}
export type HarmHints = Readonly<Record<HarmKind, HarmHint>>;
export type HarmCorrections = Readonly<Partial<Record<HarmKind, QuestionAnswer>>>;
/** Prior decisive answers retained until an explicit correction of that field. */
export type HarmAssertions = Readonly<Partial<Record<HarmKind, { readonly positive: boolean; readonly negative: boolean }>>>;

export function emptyHarmAnswers(): HarmAnswers {
  return { loss: 'unanswered', credential: 'unanswered', device: 'unanswered', forwarding: 'unanswered' };
}
export function emptyHarmHints(): HarmHints {
  const absent = (): HarmHint => ({ positive: false, negative: false, uncertain: false });
  return { loss: absent(), credential: absent(), device: absent(), forwarding: absent() };
}

export type CallStatus = 'unknown' | 'active' | 'inactive';
export interface ReportingEligibility {
  readonly recency: 'unknown' | 'within30' | 'older30';
  readonly channel: 'unknown' | 'eligible' | 'other';
  readonly sender: 'unknown' | 'available' | 'unavailable';
}
export function emptyEligibility(): ReportingEligibility {
  return { recency: 'unknown', channel: 'unknown', sender: 'unknown' };
}
export interface TextSpan { readonly start: number; readonly end: number }
export type MaskKind = 'banking-secret' | 'ambiguous-otp' | 'delivery-reference' | 'identifier';
export interface MaskOccurrence {
  readonly kind: MaskKind;
  readonly span: TextSpan;
}
export interface SanitizedDescription {
  readonly text: string;
  readonly masks: readonly MaskOccurrence[];
}
export type Indicator =
  | 'authority' | 'pretext' | 'threat' | 'secrecy' | 'video-control'
  | 'payment-demand' | 'bank-secret-demand' | 'pin-to-receive'
  | 'suspicious-app' | 'suspicious-link' | 'remote-control'
  | 'forwarding-demand' | 'remote-arrest' | 'harm';
export interface Evidence {
  readonly indicator: Indicator;
  readonly span: TextSpan;
}
export type RiskQuestion = 'video-stay' | 'bank-secret-request' | 'payment-request' | 'app-request';
export interface ClarificationFact {
  readonly question: RiskQuestion;
  readonly answer: QuestionAnswer;
}

/** Produced by the later analyzer, never by a UI or an example's expected label. */
export interface AnalysisResult {
  readonly risk: Risk;
  readonly playbooks: readonly Playbook[];
  readonly evidence: readonly Evidence[];
  readonly harmHints: HarmHints;
  readonly clarification: RiskQuestion | null;
  readonly suspectedCommunication: boolean;
  readonly suspectedFinancialFraud: boolean;
}
