import type { Playbook, Risk } from '../domain/types';

export const CLIP_IDS = [
  'stop_first', 'verdict_vls', 'verdict_ps', 'verdict_u',
  'play_digital', 'play_bank', 'play_courier', 'play_payment',
  'play_device', 'play_forward', 'play_generic',
  'route_loss', 'route_exposure', 'route_device', 'route_unknown',
] as const;
export type ClipId = (typeof CLIP_IDS)[number];
export const VERDICT_CLIP = {
  VERY_LIKELY_SCAM: 'verdict_vls', POSSIBLY_SCAM: 'verdict_ps', UNCLEAR: 'verdict_u',
} as const satisfies Record<Risk, ClipId>;
export const PLAYBOOK_CLIP = {
  DIGITAL_ARREST: 'play_digital', BANK_KYC: 'play_bank', COURIER: 'play_courier',
  PAYMENT: 'play_payment', DEVICE: 'play_device', FORWARDING: 'play_forward',
  GENERIC: 'play_generic',
} as const satisfies Record<Playbook, ClipId>;

export const ACTION_IDS = [
  'stop-call', 'no-payment', 'no-bank-secret', 'verify-independently', 'family-share',
  'device-disconnect', 'trusted-device', 'device-removal-help',
  'bank-now', 'secure-payment-access', 'check-transactions', 'telecom-now',
  'call-1930', 'ncrp', 'financial-report-conditional', 'report-script', 'preserve-evidence', 'check-with-trusted-person',
  'chakshu', 'chakshu-conditional',
] as const;
export type ActionId = (typeof ACTION_IDS)[number];
export const BASELINE_ACTIONS = ['stop-call', 'no-payment', 'no-bank-secret'] as const satisfies readonly ActionId[];
