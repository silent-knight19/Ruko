import type { ClipId } from '../content/contracts';
import type { Guidance } from './guidance';
import type { CallStatus } from './types';

export type RecognitionStatus = 'idle' | 'listening' | 'stopping';
export type AudioIntent = { readonly kind: 'none' }
  | { readonly kind: 'playlist'; readonly origin: 'explicit' | 'post-capture' }
  | { readonly kind: 'clip'; readonly clip: ClipId };
export interface AudioGate {
  readonly callStatus: CallStatus;
  readonly visible: boolean;
  readonly recognition: RecognitionStatus;
  readonly intent: AudioIntent;
}

/** The future media adapter must also validate session/revision/generation before effects. */
export function selectAudioPlan(guidance: Guidance, gate: AudioGate): readonly ClipId[] {
  if (gate.callStatus !== 'inactive' || !gate.visible || gate.recognition !== 'idle') return [];
  switch (gate.intent.kind) {
    case 'none': return [];
    case 'playlist': return guidance.playlist;
    case 'clip': return guidance.replayableClips.includes(gate.intent.clip) ? [gate.intent.clip] : [];
  }
}
