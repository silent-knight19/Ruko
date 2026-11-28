import { BASELINE_ACTIONS, PLAYBOOK_CLIP, VERDICT_CLIP } from '../content/contracts';
import type { ActionId, ClipId } from '../content/contracts';
import { HARM_KINDS, PLAYBOOK_PRIORITY, emptyHarmHints } from './types';
import type {
  AnalysisResult, HarmAnswers, HarmAssertions, HarmCorrections, HarmHint, HarmHints, HarmKind,
  Playbook, ReportingEligibility, SanitizedDescription,
} from './types';

export type HarmModule = 'LOSS' | 'DEVICE' | 'CREDENTIAL' | 'FORWARD' | 'UNKNOWN';
export type HarmHeadline = 'DEVICE_FIRST' | 'LOSS' | 'CREDENTIAL' | 'FORWARD' | 'UNKNOWN' | 'PREVENT' | 'PENDING';
export interface HarmRoute {
  readonly modules: readonly HarmModule[];
  readonly headline: HarmHeadline;
  readonly reportedLoss: boolean;
  readonly emergency: boolean;
  readonly contradictions: readonly HarmKind[];
  readonly uncertain: readonly HarmKind[];
  readonly questions: readonly HarmKind[];
}
export interface GuidanceInput {
  readonly analysis: AnalysisResult | null;
  readonly confirmedContextLink?: boolean;
  readonly description: SanitizedDescription | null;
  readonly answers: HarmAnswers;
  readonly corrections: HarmCorrections;
  readonly priorAnswers: HarmAssertions;
  readonly eligibility: ReportingEligibility;
  readonly emergency: boolean;
}
export interface Guidance {
  readonly harm: HarmRoute;
  readonly actions: readonly ActionId[];
  readonly primaryPlaybook: Playbook | null;
  readonly secondaryPlaybooks: readonly Playbook[];
  readonly linkAdvice: boolean;
  readonly reporting: 'eligible' | 'conditional' | 'ineligible' | 'not-applicable';
  readonly offerExposureQuestion: boolean;
  readonly playlist: readonly ClipId[];
  readonly replayableClips: readonly ClipId[];
}

function effectiveHint(hints: HarmHints, corrections: HarmCorrections, kind: HarmKind): HarmHint {
  const correction = corrections[kind];
  return correction === undefined ? hints[kind] : {
    positive: correction === 'yes', negative: correction === 'no', uncertain: correction === 'unknown',
  };
}

export function deriveHarm(input: GuidanceInput): HarmRoute {
  const hints = input.analysis?.harmHints ?? emptyHarmHints();
  const questions: HarmKind[] = ['loss', 'credential', 'device'];
  const forward = effectiveHint(hints, input.corrections, 'forwarding');
  if (input.analysis?.playbooks.includes('FORWARDING') || forward.positive || forward.negative ||
      forward.uncertain || input.answers.forwarding !== 'unanswered') questions.push('forwarding');

  const positive = new Set<HarmKind>();
  const contradictions: HarmKind[] = [];
  const uncertain: HarmKind[] = [];
  const resolvedNo = new Set<HarmKind>();
  for (const kind of HARM_KINDS) {
    const hint = effectiveHint(hints, input.corrections, kind);
    const answer = input.answers[kind];
    const prior = input.priorAnswers[kind];
    const yes = hint.positive || answer === 'yes' || prior?.positive === true;
    const no = hint.negative || answer === 'no' || prior?.negative === true;
    if (yes) positive.add(kind);
    const conflict = yes && no;
    if (conflict) contradictions.push(kind);
    // A decisive explicit answer can resolve a merely ambiguous narrative, but
    // cannot erase a positive/negative conflict.
    if (conflict || answer === 'unknown' ||
        (hint.uncertain && answer === 'unanswered')) uncertain.push(kind);
    if (answer === 'no' && !yes && !uncertain.includes(kind)) resolvedNo.add(kind);
  }
  const reportedLoss = positive.has('loss');
  const modules: HarmModule[] = [];
  if (positive.has('device')) modules.push('DEVICE');
  if (reportedLoss || input.emergency) modules.push('LOSS');
  if (positive.has('credential')) modules.push('CREDENTIAL');
  if (positive.has('forwarding')) modules.push('FORWARD');
  if (uncertain.length > 0) modules.push('UNKNOWN');

  const headline: HarmHeadline = modules.includes('DEVICE') ? 'DEVICE_FIRST'
    : modules.includes('LOSS') ? 'LOSS'
    : modules.includes('CREDENTIAL') ? 'CREDENTIAL'
    : modules.includes('FORWARD') ? 'FORWARD'
    : modules.includes('UNKNOWN') ? 'UNKNOWN'
    : questions.every(kind => resolvedNo.has(kind)) ? 'PREVENT' : 'PENDING';
  return { modules, headline, reportedLoss, emergency: input.emergency, contradictions, uncertain, questions };
}

export function orderPlaybooks(playbooks: readonly Playbook[]): readonly Playbook[] {
  return PLAYBOOK_PRIORITY.filter(playbook => playbooks.includes(playbook));
}

export function deriveGuidance(input: GuidanceInput): Guidance {
  const harm = deriveHarm(input);
  const has = (module: HarmModule) => harm.modules.includes(module);
  const playbooks = orderPlaybooks(input.analysis?.playbooks ?? []);
  const primaryPlaybook = playbooks[0] ?? null;
  const secondaryPlaybooks = playbooks.slice(1);
  // A pretext/clarification playbook alone does not establish attempted fraud.
  const digitalArrest = playbooks.includes('DIGITAL_ARREST') && input.analysis?.suspectedCommunication === true;
  const financial = input.analysis?.suspectedFinancialFraud === true || digitalArrest;
  const actions = new Set<ActionId>();

  // Insertion order is reading priority, never a prerequisite to other urgent actions.
  if (has('DEVICE')) {
    actions.add('device-disconnect');
    actions.add('trusted-device');
  }
  if (has('LOSS')) {
    actions.add('call-1930');
    actions.add('bank-now');
    actions.add('ncrp');
    actions.add('report-script');
    actions.add('preserve-evidence');
  }
  if (has('DEVICE')) {
    actions.add('bank-now');
    actions.add('device-removal-help');
  }
  if (has('CREDENTIAL')) {
    actions.add('bank-now');
    actions.add('secure-payment-access');
    actions.add('check-transactions');
  }
  if (has('FORWARD')) {
    actions.add('stop-call');
    actions.add('trusted-device');
    actions.add('telecom-now');
    if (financial) actions.add('bank-now');
  }
  if (has('UNKNOWN')) {
    actions.add('bank-now');
    actions.add('check-with-trusted-person');
  }
  if (financial) {
    actions.add('call-1930');
    actions.add('ncrp');
  } else if (!has('LOSS') && (has('DEVICE') || has('CREDENTIAL') || has('UNKNOWN'))) {
    actions.add('financial-report-conditional');
  }
  BASELINE_ACTIONS.forEach(action => actions.add(action));
  actions.add('verify-independently');
  actions.add('family-share');

  // Do not offer an unconditional attempted-communication CTA on pending or
  // harmful routes. The explicit eligibility fields do not affect classification.
  let reporting: Guidance['reporting'] = 'not-applicable';
  if (harm.modules.length === 0 && input.analysis?.suspectedCommunication === true &&
      !digitalArrest) {
    const { recency, channel, sender } = input.eligibility;
    if (recency === 'older30' || channel === 'other' || sender === 'unavailable') {
      reporting = 'ineligible';
      actions.add('ncrp');
    } else if (harm.headline === 'PREVENT' && recency === 'within30' &&
        channel === 'eligible' && sender === 'available') {
      reporting = 'eligible';
      actions.add('chakshu');
    } else {
      reporting = 'conditional';
      actions.add('chakshu-conditional');
      actions.add('ncrp');
    }
  }

  const credential = effectiveHint(input.analysis?.harmHints ?? emptyHarmHints(), input.corrections, 'credential');
  const offerExposureQuestion = input.answers.credential === 'unanswered' &&
    !credential.positive && !credential.negative &&
    (credential.uncertain || (input.description?.masks.some(m =>
      m.kind === 'banking-secret' || m.kind === 'ambiguous-otp') ?? false));

  const playlist: ClipId[] = [];
  if (harm.modules.length > 0) {
    if (has('DEVICE')) playlist.push('route_device');
    if (has('LOSS')) playlist.push('route_loss');
    if (has('CREDENTIAL')) playlist.push('route_exposure');
    if (has('FORWARD')) playlist.push('play_forward');
    if (has('UNKNOWN')) playlist.push('route_unknown');
  } else if (input.analysis !== null) {
    playlist.push(VERDICT_CLIP[input.analysis.risk], 'stop_first');
    // The written prevention panel uses GENERIC when no specific playbook
    // applies; audio must convey the same cautious guidance.
    playlist.push(PLAYBOOK_CLIP[primaryPlaybook ?? 'GENERIC']);
  }
  const replayableClips = harm.modules.length > 0 ? playlist :
    [...new Set<ClipId>(['stop_first', ...playlist, ...secondaryPlaybooks.map(p => PLAYBOOK_CLIP[p])])];
  const linkAdvice=harm.modules.length===0&&(input.confirmedContextLink===true||input.analysis?.evidence.some(e=>e.indicator==='suspicious-link')===true);
  return { harm, actions: [...actions], primaryPlaybook, secondaryPlaybooks, linkAdvice, reporting,
    offerExposureQuestion, playlist, replayableClips };
}
