import { describe,expect,it } from 'vitest';
import { buildKokoroInputs,encodeKokoroWav,parseKokoroRequest } from '../src/audio/kokoro-contract';
import { KOKORO_ASSETS,KOKORO_MAX_SAMPLES,KOKORO_REVISION } from '../src/audio/kokoro-assets';
import { CLIP_IDS } from '../src/content/contracts';

const req={clip:'play_bank',segment:0,sessionId:1,revision:0,generation:0};
describe('P3-TTS-01 bounded Kokoro foundation',()=>{
  it('pins one immutable model and two Hindi candidate voices',()=>{
    expect(KOKORO_REVISION).toMatch(/^[a-f0-9]{40}$/);
    expect(KOKORO_ASSETS.map(a=>a.path)).toEqual(['onnx/model_quantized.onnx','voices/hf_alpha.bin','voices/hf_beta.bin']);
    for(const a of KOKORO_ASSETS)expect(a.sha256).toMatch(/^[a-f0-9]{64}$/);
  });
  it('accepts only all reviewed safety IDs and bounded operation ownership',()=>{
    expect(parseKokoroRequest(req)).toEqual(req);
    for(const clip of CLIP_IDS){
      expect(Boolean(parseKokoroRequest({...req,clip}))).toBe(true);
    }
    for(const value of [null,[],{}, {...req,clip:'raw transcript'}, {...req,clip:'https://example.test'},
      {...req,text:'private'}, {...req,segment:-1},{...req,segment:99},{...req,segment:0.5}, {...req,sessionId:0},{...req,revision:-1},{...req,generation:Infinity},
      {...req,generation:1.5},{...req,generation:Number.MAX_SAFE_INTEGER+1}])expect(parseKokoroRequest(value)).toBeNull();
  });
  it('builds padded int64 IDs and selects the unpadded length style row',()=>{
    const table=new ArrayBuffer(4*256*4),view=new DataView(table);
    view.setFloat32(2*256*4,0.75,true);
    const result=buildKokoroInputs([5,9],table);
    expect([...result.inputIds]).toEqual([0n,5n,9n,0n]);
    expect(result.inputShape).toEqual([1,4]);expect(result.styleShape).toEqual([1,256]);
    expect(result.style[0]).toBe(0.75);expect(result.speed[0]).toBeCloseTo(0.95);
  });
  it('rejects empty, sparse, oversized and malformed tokens or style tables',()=>{
    const table=new ArrayBuffer(4*256*4);
    for(const tokens of [[],[0],[NaN],[1.1],[-2],[256],Array(511).fill(1),Array<number>(2)])expect(()=>buildKokoroInputs(tokens,table)).toThrow();
    expect(()=>buildKokoroInputs([1],new ArrayBuffer(17))).toThrow();
    expect(()=>buildKokoroInputs([2,3],new ArrayBuffer(2*256*4))).toThrow();
    expect(buildKokoroInputs([2],new ArrayBuffer(2*256*4)).style.length).toBe(256);
    new DataView(table).setFloat32(256*4,NaN,true);
    expect(()=>buildKokoroInputs([1],table)).toThrow();
  });
  it('writes a valid bounded mono 24kHz PCM16 WAV header and data',()=>{
    const buffer=encodeKokoroWav(new Float32Array([-1,0,0.5,1]));
    const view=new DataView(buffer);
    expect(String.fromCharCode(...new Uint8Array(buffer,0,4))).toBe('RIFF');
    expect(view.getUint32(4,true)).toBe(44);expect(view.getUint32(24,true)).toBe(24000);
    expect(view.getUint16(22,true)).toBe(1);expect(view.getUint32(40,true)).toBe(8);
    expect([44,46,48,50].map(i=>view.getInt16(i,true))).toEqual([-32768,0,16384,32767]);
  });
  it('fails on invalid or oversized output and clips finite overshoot',()=>{
    for(const samples of [new Float32Array(),new Float32Array([NaN]),new Float32Array([Infinity]),new Float32Array(KOKORO_MAX_SAMPLES+1)])expect(()=>encodeKokoroWav(samples)).toThrow();
    expect(new DataView(encodeKokoroWav(new Float32Array([2]))).getInt16(44,true)).toBe(32767);
  });
});
