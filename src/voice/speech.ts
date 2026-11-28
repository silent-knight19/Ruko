import { appendSanitized, sanitizeSegment } from '../domain/sanitize';
import type { MaskKind, SanitizedDescription } from '../domain/types';

export interface RecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: { readonly transcript: string };
}
export interface RecognitionEventLike {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [index: number]: RecognitionResultLike };
}
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type RecognitionFactory = () => RecognitionLike;
export type SpeechFailure = 'unsupported' | 'insecure' | 'denied' | 'network' | 'no-speech' | 'aborted' | 'failed';
export interface SpeechUpdate {
  readonly description: SanitizedDescription;
  readonly secondsLeft: number;
  readonly interim: boolean;
}
export interface SpeechEnd {
  readonly final: SanitizedDescription | null;
  readonly provisional: SanitizedDescription | null;
  readonly secondsLeft: number;
  readonly canContinue: boolean;
  readonly reason: SpeechFailure | 'ended' | 'limit';
}
export interface SpeechCallbacks {
  readonly update: (update: SpeechUpdate) => void;
  readonly end: (result: SpeechEnd) => void;
}
export interface SpeechScheduler {
  readonly now: () => number;
  readonly timeout: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  readonly clear: (timer: ReturnType<typeof setTimeout>) => void;
}
const nativeScheduler: SpeechScheduler = {
  now: () => performance.now(),
  timeout: (callback, delay) => setTimeout(callback, delay),
  clear: timer => clearTimeout(timer),
};
const BLANK: SanitizedDescription = { text: '', masks: [] };
const BUDGET_MS = 30_000;

/** Check both vendor constructors at runtime; browser name never determines support. */
export function browserRecognitionFactory(host: Window = window): RecognitionFactory | null {
  const candidate = host as Window & {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  const Constructor = candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
  return Constructor ? () => new Constructor() : null;
}
export function speechAvailability(secure: boolean, factory: RecognitionFactory | null): SpeechFailure | null {
  if (!secure) return 'insecure';
  return factory ? null : 'unsupported';
}

/**
 * Raw browser transcripts are processed only on the event stack. Never retain
 * unsanitized results, digit counts, hashes or a second microphone stream.
 * Each final result index is committed once per recognition instance.
 */
export class SpeechCapture {
  private generation = 0;
  private current: RecognitionLike | null = null;
  private finals = new Map<number, SanitizedDescription>();
  private interim = new Map<number, SanitizedDescription>();
  private interimContext = new Map<number, MaskKind>();
  private committed: SanitizedDescription = BLANK;
  private elapsedMs = 0;
  private startedAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private tickTimer: ReturnType<typeof setTimeout> | null = null;
  private reason: SpeechEnd['reason'] = 'ended';
  private stopping = false;
  constructor(
    private readonly factory: RecognitionFactory,
    private readonly callbacks: SpeechCallbacks,
    private readonly scheduler: SpeechScheduler = nativeScheduler,
  ) {}

  get active(): boolean { return this.current !== null; }
  get remainingMs(): number {
    return Math.max(0, BUDGET_MS - this.elapsedMs -
      (this.current ? Math.max(0, this.scheduler.now() - this.startedAt) : 0));
  }
  get canContinue(): boolean { return !this.active && this.elapsedMs < BUDGET_MS && this.committed.text.trim().length > 0; }
  private clearTimers() {
    if (this.timer !== null) this.scheduler.clear(this.timer);
    if (this.tickTimer !== null) this.scheduler.clear(this.tickTimer);
    this.timer = null;
    this.tickTimer = null;
  }
  private merged(): { final: SanitizedDescription; provisional: SanitizedDescription; hasInterim: boolean } {
    let final = this.committed;
    let provisional = this.committed;
    for (let index = 0; index < Math.max(0, ...this.finals.keys(), ...this.interim.keys()) + 1; index++) {
      const complete = this.finals.get(index);
      const temporary = this.interim.get(index);
      if (complete) {
        final = appendSanitized(final, complete);
        provisional = appendSanitized(provisional, complete);
      } else if (temporary) {
        provisional = appendSanitized(provisional, temporary);
      }
    }
    return { final, provisional, hasInterim: this.interim.size > 0 };
  }
  private pendingBefore(index: number): MaskKind | null {
    let assembled = this.committed;
    for (let i = 0; i < index; i++) {
      const segment = this.finals.get(i) ?? this.interim.get(i);
      if (segment) assembled = appendSanitized(assembled, segment);
    }
    return sanitizeSegment(assembled.text, { previous: assembled }).pending;
  }
  private emitUpdate() {
    const merged = this.merged();
    this.callbacks.update({
      description: merged.provisional, interim: merged.hasInterim,
      secondsLeft: Math.ceil(this.remainingMs / 1000),
    });
  }
  private scheduleTick(epoch: number) {
    this.tickTimer = this.scheduler.timeout(() => {
      if (epoch !== this.generation || !this.active) return;
      this.emitUpdate();
      this.scheduleTick(epoch);
    }, 1000);
  }
  /** continuation retains the 30-second cumulative time and prior final segments. */
  start(continuation = false): SpeechFailure | null {
    if (this.active) return 'failed';
    if (!continuation) {
      this.committed = BLANK;
      this.elapsedMs = 0;
    } else if (!this.canContinue) return 'failed';
    this.finals.clear();
    this.interim.clear();
    this.interimContext.clear();
    this.reason = 'ended';
    this.stopping = false;
    const epoch = ++this.generation;
    let instance: RecognitionLike;
    try {
      instance = this.factory();
      instance.lang = 'hi-IN';
      instance.continuous = false;
      instance.interimResults = true;
      instance.onresult = event => {
        if (epoch !== this.generation || this.current !== instance) return;
        for (let i = Math.max(0, event.resultIndex); i < event.results.length; i++) {
          const item = event.results[i];
          if (!item || this.finals.has(i)) continue;
          const transcript = item[0]?.transcript ?? '';
          // Contextual secret metadata, not raw values, may cross result indexes.
          const pending = this.pendingBefore(i) ?? this.interimContext.get(i) ?? null;
          const sanitized = sanitizeSegment(transcript, { streaming: !item.isFinal, pending });
          if (item.isFinal) {
            this.finals.set(i, sanitized.description);
            this.interim.delete(i);
            this.interimContext.delete(i);
          } else {
            this.interim.set(i, sanitized.description);
            if (sanitized.pending) this.interimContext.set(i, sanitized.pending);
          }
        }
        // Interim tails can shrink or be replaced. Never append full cumulative events.
        for (const index of this.interim.keys()) {
          if (index >= event.results.length) {
            this.interim.delete(index);
            this.interimContext.delete(index);
          }
        }
        this.emitUpdate();
      };
      instance.onerror = event => {
        if (epoch !== this.generation || this.current !== instance) return;
        const error = event.error;
        this.reason = error === 'not-allowed' || error === 'service-not-allowed' ? 'denied'
          : error === 'network' ? 'network'
          : error === 'no-speech' ? 'no-speech'
          : error === 'aborted' ? 'aborted' : 'failed';
        // Some browsers never send 'end' after an error; settle without hanging.
        this.complete(epoch);
      };
      instance.onend = () => this.complete(epoch, true);
      this.current = instance;
      this.startedAt = this.scheduler.now();
      instance.start();
      // A vendor may fire 'end' synchronously during start(). Do not arm
      // timers for an instance that has already settled.
      if (epoch !== this.generation || this.current !== instance) return null;
      this.timer = this.scheduler.timeout(() => {
        if (epoch !== this.generation || this.current !== instance) return;
        this.reason = 'limit';
        this.stop();
      }, this.remainingMs);
      this.scheduleTick(epoch);
      this.emitUpdate();
      return null;
    } catch {
      this.cancel();
      return 'failed';
    }
  }
  stop() {
    if (!this.current || this.stopping) return;
    this.stopping = true;
    const instance = this.current;
    const epoch = this.generation;
    try { instance.stop(); }
    catch { this.reason = 'failed'; this.complete(epoch); return; }
    // stop() can synchronously call onend: never install a stale fallback.
    if (epoch !== this.generation || this.current !== instance) return;
    // Bound a missing 'end'; preserve only committed finals, not pending interim.
    this.clearTimers();
    this.timer = this.scheduler.timeout(() => this.complete(epoch), 1600);
  }
  private complete(epoch: number, browserEnded = false) {
    if (epoch !== this.generation || !this.current) return;
    this.clearTimers();
    const instance = this.current;
    this.current = null;
    this.elapsedMs = Math.min(BUDGET_MS, this.elapsedMs + Math.max(0, this.scheduler.now() - this.startedAt));
    const merged = this.merged();
    this.committed = merged.final;
    const reason = this.reason;
    ++this.generation;
    instance.onresult = null; instance.onerror = null; instance.onend = null;
    // A browser that omits 'end', errors or throws from stop() may still
    // capture audio. Force abort unless its native end event was observed.
    if (!browserEnded) {
      try { instance.abort(); } catch { /* already terminated */ }
    }
    this.finals.clear();
    this.interim.clear();
    this.interimContext.clear();
    this.callbacks.end({
      final: merged.final.text.trim() ? merged.final : null,
      provisional: merged.hasInterim && merged.provisional.text.trim() ? merged.provisional : null,
      secondsLeft: Math.ceil(this.remainingMs / 1000),
      canContinue: this.canContinue,
      reason,
    });
  }
  /** Invalidate before aborting: late result/end callbacks cannot reach React. */
  cancel() {
    ++this.generation;
    const instance = this.current;
    this.current = null;
    this.clearTimers();
    if (instance) {
      instance.onresult = null; instance.onerror = null; instance.onend = null;
      try { instance.abort(); } catch { /* already stopped */ }
    }
    this.finals.clear(); this.interim.clear(); this.interimContext.clear();
    this.committed = BLANK;
    this.elapsedMs = 0;
    this.reason = 'aborted';
    this.stopping = false;
  }
  dispose() { this.cancel(); }
}
