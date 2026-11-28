import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeechCapture, browserRecognitionFactory, speechAvailability } from '../src/voice/speech';
import type { RecognitionEventLike, RecognitionLike, SpeechEnd, SpeechUpdate } from '../src/voice/speech';
import { MASK } from '../src/domain/sanitize';

class FakeRecognition implements RecognitionLike {
  lang = '';
  continuous = true;
  interimResults = false;
  onresult: RecognitionLike['onresult'] = null;
  onerror: RecognitionLike['onerror'] = null;
  onend: RecognitionLike['onend'] = null;
  starts = 0;
  stops = 0;
  aborts = 0;
  start() { this.starts++; }
  stop() { this.stops++; }
  abort() { this.aborts++; }
  emit(index: number, items: { text: string; final: boolean }[]) {
    const results = items.map(item => Object.assign([{ transcript: item.text }], {
      isFinal: item.final,
    }));
    this.onresult?.({ resultIndex: index, results } as RecognitionEventLike);
  }
  end() { this.onend?.(); }
  error(error: string) { this.onerror?.({ error }); }
}
const clock = () => ({
  now: () => Date.now(),
  timeout: (fn: () => void, ms: number) => setTimeout(fn,ms),
  clear: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
});
function harness() {
  const instances: FakeRecognition[] = [];
  const updates: SpeechUpdate[] = [];
  const ends: SpeechEnd[] = [];
  const capture = new SpeechCapture(() => {
    const instance = new FakeRecognition();
    instances.push(instance);
    return instance;
  }, { update: update=>updates.push(update), end: result=>ends.push(result) }, clock());
  return { capture, instances, updates, ends };
}
beforeEach(() => { vi.useFakeTimers();vi.setSystemTime(0); });
afterEach(() => { vi.useRealTimers(); });

describe('P2-01 speech lifecycle (mocked vendor, not a real-device ASR claim)', () => {
  it('T42 detects standard constructor, prefixed constructor and unsupported gracefully', () => {
    const standard = browserRecognitionFactory({ SpeechRecognition: FakeRecognition } as unknown as Window);
    const prefixed = browserRecognitionFactory({ webkitSpeechRecognition: FakeRecognition } as unknown as Window);
    expect(standard?.()).toBeInstanceOf(FakeRecognition);
    expect(prefixed?.()).toBeInstanceOf(FakeRecognition);
    expect(browserRecognitionFactory({} as Window)).toBeNull();
    expect(speechAvailability(true,null)).toBe('unsupported');
    expect(speechAvailability(false,standard)).toBe('insecure');
    expect(speechAvailability(true,standard)).toBeNull();
  });
  it('sets hi-IN, continuous=true, interimResults=true and starts only on explicit call',()=>{
    const h=harness();
    expect(h.instances).toHaveLength(0);
    expect(h.capture.start()).toBeNull();
    expect(h.instances).toHaveLength(1);
    expect(h.instances[0]?.lang).toBe('hi-IN');
    expect(h.instances[0]?.continuous).toBe(true);
    expect(h.instances[0]?.interimResults).toBe(true);
    expect(h.instances[0]?.starts).toBe(1);
    expect(h.capture.start()).toBe('failed');
  });
  it('masks secret in every interim view and does not expose it in committed state',()=>{
    const h=harness();
    h.capture.start();
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP 849201 है',final:false}]);
    expect(h.updates.at(-1)?.description.text).toContain(MASK);
    expect(JSON.stringify(h.updates)).not.toContain('849201');
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP 849201 है',final:true}]);
    h.instances[0]?.end();
    expect(h.ends.at(-1)?.final?.text).toContain(MASK);
    expect(JSON.stringify(h.ends)).not.toContain('849201');
  });
  it('T36 commits each index once despite cumulative and repeated final events',()=>{
    const h=harness();h.capture.start();
    const first={text:'उन्होंने कहा पैसा भेजो',final:true};
    const second={text:'लेकिन OTP मत बताना',final:true};
    h.instances[0]?.emit(0,[first]);
    h.instances[0]?.emit(0,[first]);
    h.instances[0]?.emit(1,[first,second]);
    h.instances[0]?.emit(0,[first,second]);
    h.instances[0]?.end();
    const text=h.ends[0]?.final?.text??'';
    expect(text.match(/पैसा भेजो/gu)).toHaveLength(1);
    expect(text.match(/OTP मत बताना/gu)).toHaveLength(1);
  });
  it('does not globally deduplicate intentionally repeated words',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'KYC KYC कहा',final:true}]);
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).toBe('KYC KYC कहा');
  });
  it('replaces provisional interim on the same index, not appends',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'CBI ने कहा',final:false}]);
    h.instances[0]?.emit(0,[{text:'CBI ने पैसे मांगे',final:false}]);
    expect(h.updates.at(-1)?.description.text).toBe('CBI ने पैसे मांगे');
    h.instances[0]?.emit(0,[{text:'CBI ने पैसे मांगे',final:true}]);
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).toBe('CBI ने पैसे मांगे');
  });
  it('drops stale interim tail without keeping discarded partial words',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'bank',final:false},{text:'false ending',final:false}]);
    h.instances[0]?.emit(1,[{text:'bank',final:false}]);
    expect(h.updates.at(-1)?.description.text).toBe('bank');
  });
  it('early browser end retains finalized segments for deliberate continuation',()=>{
    const h=harness();h.capture.start();
    vi.advanceTimersByTime(4000);
    h.instances[0]?.emit(0,[{text:'कॉल आया',final:true}]);h.instances[0]?.end();
    expect(h.ends[0]?.canContinue).toBe(true);
    expect(h.ends[0]?.secondsLeft).toBe(56);
    expect(h.instances).toHaveLength(1);
    expect(h.capture.start(true)).toBeNull();
    vi.advanceTimersByTime(7000);
    h.instances[1]?.emit(0,[{text:'पैसे मांगे',final:true}]);h.instances[1]?.end();
    expect(h.ends[1]?.final?.text).toBe('कॉल आया पैसे मांगे');
    expect(h.ends[1]?.secondsLeft).toBe(49);
  });
  it('T36 does not strip negation repeated across intentional segment boundaries',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'OTP नहीं मांगा',final:true}]);h.instances[0]?.end();
    h.capture.start(true);
    h.instances[1]?.emit(0,[{text:'OTP नहीं मांगा पर पैसे मांगे',final:true}]);h.instances[1]?.end();
    expect(h.ends[1]?.final?.text.match(/OTP नहीं मांगा/gu)).toHaveLength(2);
  });
  it('streaming contextual OTP split across result indexes is masked before display',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP',final:true},{text:'849201',final:false}]);
    expect(h.updates.at(-1)?.description.text).not.toContain('849201');
    h.instances[0]?.emit(1,[{text:'मेरा बैंक OTP',final:true},{text:'849201',final:true}]);
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).toContain(MASK);
    expect(h.ends[0]?.final?.text).not.toContain('849201');
  });
  it('split interim secret context stays masked before either index becomes final',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP',final:false},{text:'849201',final:false}]);
    const interim=h.updates.at(-1)?.description.text??'';
    expect(interim).toContain(MASK);
    expect(interim).not.toContain('849201');
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP',final:true},{text:'849201',final:true}]);
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).not.toContain('849201');
  });
  it('synchronous vendor end during stop leaves no pending fallback timer',()=>{
    const updates:SpeechUpdate[]=[];
    const ended:SpeechEnd[]=[];
    class ImmediateStop extends FakeRecognition {override stop(){super.stop();this.end();}}
    const capture=new SpeechCapture(()=>new ImmediateStop(),{update:u=>updates.push(u),end:r=>ended.push(r)},clock());
    capture.start();
    capture.stop();
    expect(ended).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('synchronous vendor end during start does not register orphan timers',()=>{
    const ended:SpeechEnd[]=[];
    class ImmediateEnd extends FakeRecognition {override start(){super.start();this.end();}}
    const capture=new SpeechCapture(()=>new ImmediateEnd(),{update:()=>{},end:r=>ended.push(r)},clock());
    expect(capture.start()).toBeNull();
    expect(ended).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('a revised interim result cannot reveal a secret after dropping the OTP cue',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'मेरा बैंक OTP 84',final:false}]);
    h.instances[0]?.emit(0,[{text:'849201',final:false}]);
    expect(h.updates.at(-1)?.description.text).toContain(MASK);
    expect(JSON.stringify(h.updates)).not.toContain('849201');
    h.instances[0]?.end();
    expect(h.ends[0]?.final).toBeNull();
  });
  it('contextual OTP split across manual continuation remains masked',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'बैंक का OTP',final:true}]);h.instances[0]?.end();
    h.capture.start(true);
    h.instances[1]?.emit(0,[{text:'849201',final:true}]);h.instances[1]?.end();
    expect(h.ends[1]?.final?.text).toContain(MASK);
    expect(h.ends[1]?.final?.text).not.toContain('849201');
  });
  it('never promotes unfinalized interim into a confirmed final result',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'पुलिस ने कहा',final:false}]);h.instances[0]?.end();
    expect(h.ends[0]?.final).toBeNull();
    expect(h.ends[0]?.provisional?.text).toBe('पुलिस ने कहा');
    expect(h.capture.start(true)).toBe('failed');
  });
  it('no-speech, permission denial and network errors return explicit fallback reasons',()=>{
    for(const code of ['no-speech','not-allowed','network','service-not-allowed'] as const){
      const h=harness();h.capture.start();h.instances[0]?.error(code);
      expect(h.ends).toHaveLength(1);
      expect(h.ends[0]?.reason).toBe(
        code==='not-allowed'||code==='service-not-allowed'?'denied':code);
      expect(h.ends[0]?.final).toBeNull();
      expect(h.instances[0]?.aborts).toBe(1);
      h.instances[0]?.end();
      expect(h.ends).toHaveLength(1);
    }
  });
  it('cancel invalidates callbacks before browser abort can fire',()=>{
    const h=harness();h.capture.start();
    const old=h.instances[0];
    const resultListener=old?.onresult;
    const endListener=old?.onend;
    h.capture.cancel();
    expect(old?.aborts).toBe(1);
    resultListener?.({ resultIndex:0,results:[Object.assign([{ transcript:'OTP 849201' }],{ isFinal:true })] } as RecognitionEventLike);
    endListener?.();
    expect(h.ends).toHaveLength(0);
    expect(h.capture.remainingMs).toBe(60000);
  });
  it('does not let late events from a previous instance overwrite an intentional new retry',()=>{
    const h=harness();h.capture.start();
    const previousEnd=h.instances[0]?.onend;
    h.instances[0]?.emit(0,[{text:'old case',final:true}]);h.instances[0]?.end();
    h.capture.start(false);
    previousEnd?.();
    h.instances[1]?.emit(0,[{text:'new case',final:true}]);h.instances[1]?.end();
    expect(h.ends[1]?.final?.text).toBe('new case');
  });
  it('manual stop requests one stop; end settles once and prevents stale callbacks',()=>{
    const h=harness();h.capture.start();
    h.capture.stop();h.capture.stop();
    expect(h.instances[0]?.stops).toBe(1);
    h.instances[0]?.emit(0,[{text:'बैंक OTP नहीं दिया',final:true}]);
    h.instances[0]?.end();
    expect(h.ends).toHaveLength(1);
    vi.advanceTimersByTime(3000);
    expect(h.ends).toHaveLength(1);
  });
  it('bounded stop fallback settles browsers that fail to dispatch end',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'पैसे मांगे',final:true}]);
    h.capture.stop();
    vi.advanceTimersByTime(1600);
    expect(h.ends).toHaveLength(1);
    expect(h.ends[0]?.final?.text).toBe('पैसे मांगे');
    expect(h.instances[0]?.aborts).toBe(1);
  });
  it('a throwing stop must still force microphone abort',()=>{
    const ends: SpeechEnd[]=[];
    let instance: FakeRecognition|null=null;
    class FailedStop extends FakeRecognition {
      override stop(){throw Error('stop failed');}
    }
    const capture=new SpeechCapture(()=>{
      instance=new FailedStop();return instance;
    },{update:()=>{},end:r=>ends.push(r)},clock());
    capture.start();capture.stop();
    expect(ends).toHaveLength(1);
    expect(ends[0]?.reason).toBe('failed');
    expect((instance as FakeRecognition|null)?.aborts).toBe(1);
    expect(capture.active).toBe(false);
  });
  it('cumulative 60 second timer stops, never automatically restarts',()=>{
    const h=harness();h.capture.start();
    vi.advanceTimersByTime(30000);
    expect(h.capture.active).toBe(true);
    expect(h.updates.at(-1)?.secondsLeft).toBe(30);
    vi.advanceTimersByTime(30000);
    expect(h.instances[0]?.aborts).toBe(1);
    expect(h.capture.active).toBe(false);
    expect(h.ends[0]?.nativeEnded).toBe(false);
    expect(h.ends[0]?.reason).toBe('limit');
    expect(h.ends[0]?.secondsLeft).toBe(0);
    expect(h.capture.start(true)).toBe('failed');
    expect(h.instances).toHaveLength(1);
  });
  it('continuations preserve a single 60 second budget across multiple browser ends',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'पहला',final:true}]);
    vi.advanceTimersByTime(54000);h.instances[0]?.end();
    h.capture.start(true);
    expect(h.instances[1]?.starts).toBe(1);
    vi.advanceTimersByTime(6000);
    expect(h.instances[1]?.aborts).toBe(1);
    expect(h.capture.active).toBe(false);
    expect(h.ends[1]?.secondsLeft).toBe(0);
  });
  it('factory/start exceptions terminate safely without fabricated verdict',()=>{
    const ends:SpeechEnd[]=[];
    const capture=new SpeechCapture(()=>{throw Error('private transcript: 123456');},{update:()=>{},end:r=>ends.push(r)},clock());
    expect(capture.start()).toBe('failed');
    expect(capture.active).toBe(false);
    expect(ends).toHaveLength(0);
  });
  it('dispose tears down recognition, timer and late callbacks',()=>{
    const h=harness();h.capture.start();h.capture.dispose();
    vi.advanceTimersByTime(60000);
    expect(h.ends).toHaveLength(0);
    expect(h.instances[0]?.aborts).toBe(1);
  });
});


describe('Phase 2 security audit regressions',()=>{
  it('masks repeated split final digits beyond the placeholder look-behind, including continuations',()=>{
    const h=harness();h.capture.start();
    const parts=[{text:'बैंक का OTP',final:true}];
    for(const digit of ['4','5','6','7','8','9']){
      parts.push({text:digit,final:true});
      h.instances[0]?.emit(parts.length-2,parts);
      expect(h.updates.at(-1)?.description.text).not.toMatch(/\d/);
    }
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).not.toMatch(/\d/);
    h.capture.start(true);
    h.instances[1]?.emit(0,[{text:'3',final:false}]);
    expect(h.updates.at(-1)?.description.text).not.toMatch(/\d/);
    h.instances[1]?.emit(0,[{text:'3',final:true}]);h.instances[1]?.end();
    expect(h.ends[1]?.final?.text).not.toMatch(/\d/);
  });
  it('does not carry secret context after a distinct completed nonsecret segment',()=>{
    const h=harness();h.capture.start();
    h.instances[0]?.emit(0,[{text:'OTP 4',final:true},{text:'लेकिन पैसे मांगे',final:true},{text:'500 रुपये',final:true}]);
    h.instances[0]?.end();
    expect(h.ends[0]?.final?.text).toContain('500 रुपये');
  });
  it('manual stop near deadline cannot extend capture past the cumulative budget',()=>{
    const h=harness();h.capture.start();vi.advanceTimersByTime(59900);
    h.capture.stop();vi.advanceTimersByTime(100);
    expect(h.capture.active).toBe(false);
    expect(h.instances[0]?.aborts).toBe(1);
    expect(h.ends[0]?.reason).toBe('limit');
    expect(h.ends[0]?.nativeEnded).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
