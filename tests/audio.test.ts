import { describe,expect,it } from 'vitest';
import { AudioController } from '../src/audio/controller';
import type { AudioStatus,MediaPort } from '../src/audio/controller';
import { AUDIO_COPY } from '../src/content/audio';
import { CLIP_IDS } from '../src/content/contracts';

class FakeMedia extends EventTarget {
  src='';currentSrc='';currentTime=0;ended=false;error:MediaError|null=null;
  plays:string[]=[];pauses=0;
  requests:{resolve:()=>void;reject:()=>void}[]=[];
  pause(){this.pauses++;}
  load(){this.currentSrc=this.src;this.ended=false;this.error=null;}
  removeAttribute(){this.src='';}
  play(){this.plays.push(this.src);return new Promise<void>((resolve,reject)=>this.requests.push({resolve,reject:()=>reject(new Error('blocked'))}));}
  finish(){this.ended=true;this.dispatchEvent(new Event('ended'));}
}
function setup(){
  const media=new FakeMedia();const statuses:AudioStatus[]=[];let allowed=true;
  const controller=new AudioController(media as MediaPort,id=>'/'+id+'.mp3',v=>statuses.push(v));
  return {media,statuses,controller,gate:()=>allowed,block:()=>{allowed=false;}};
}
describe('fixed Hindi audio controller',()=>{
  it('matches all 15 contract IDs with exact nonempty spoken copy',()=>{
    expect(Object.keys(AUDIO_COPY)).toEqual([...CLIP_IDS]);
    expect(CLIP_IDS).toHaveLength(15);
    expect(Object.values(AUDIO_COPY).every(s=>s.length>5)).toBe(true);
  });
  it('does not start when unauthorized',()=>{
    const s=setup();s.block();s.controller.start(['stop_first'],s.gate);expect(s.media.plays).toEqual([]);
  });
  it('plays one ordered queue and ignores ended without actual ended state',async()=>{
    const s=setup();s.controller.start(['route_device','route_loss','route_loss'],s.gate);
    s.media.dispatchEvent(new Event('ended'));expect(s.media.plays).toEqual(['/route_device.mp3']);
    s.media.requests[0]?.resolve();await Promise.resolve();expect(s.statuses.at(-1)).toBe('playing');
    s.media.finish();expect(s.media.plays).toEqual(['/route_device.mp3','/route_loss.mp3']);
    s.media.dispatchEvent(new Event('ended'));expect(s.media.plays).toHaveLength(2);
    s.media.finish();expect(s.statuses.at(-1)).toBe('idle');
  });
  it('rejects old play settlements and old ended events after replay',async()=>{
    const s=setup();s.controller.start(['verdict_vls','stop_first'],s.gate);
    s.controller.start(['route_loss'],s.gate);
    s.media.requests[0]?.reject();await Promise.resolve();
    expect(s.statuses.at(-1)).toBe('loading');
    s.media.dispatchEvent(new Event('ended'));expect(s.media.plays).toHaveLength(2);
    s.media.requests[1]?.resolve();await Promise.resolve();expect(s.statuses.at(-1)).toBe('playing');
  });
  it('stops the queue on playback rejection rather than falling through',async()=>{
    const s=setup();s.controller.start(['route_device','route_loss'],s.gate);
    s.media.requests[0]?.reject();await Promise.resolve();
    expect(s.statuses.at(-1)).toBe('failed');s.media.finish();expect(s.media.plays).toHaveLength(1);
  });
  it('reports current play rejection even before currentSrc selects the new resource',async()=>{
    const s=setup();s.controller.start(['route_loss'],s.gate);
    s.media.currentSrc='/old.mp3';s.media.requests[0]?.reject();await Promise.resolve();
    expect(s.statuses.at(-1)).toBe('failed');
  });
  it('stops on a real current media error',()=>{
    const s=setup();s.controller.start(['route_device','route_loss'],s.gate);
    s.media.dispatchEvent(new Event('error'));expect(s.statuses.at(-1)).toBe('loading');
    s.media.error={code:4,message:'unsupported'} as MediaError;
    s.media.currentSrc='/obsolete.mp3';s.media.dispatchEvent(new Event('error'));expect(s.statuses.at(-1)).toBe('loading');
    s.media.currentSrc=s.media.src;s.media.dispatchEvent(new Event('error'));
    expect(s.statuses.at(-1)).toBe('failed');expect(s.media.plays).toHaveLength(1);
  });
  it('never advances after gate change or stop/disposal, even on pending settlement',async()=>{
    const s=setup();s.controller.start(['route_device','route_loss'],s.gate);s.block();s.controller.stop();
    s.media.finish();s.media.requests[0]?.resolve();await Promise.resolve();
    expect(s.media.plays).toHaveLength(1);expect(s.statuses.at(-1)).toBe('idle');
    s.controller.dispose();expect(s.media.src).toBe('');
  });
  it('fails visibly if a required clip is absent',()=>{
    const m=new FakeMedia();const statuses:AudioStatus[]=[];const c=new AudioController(m as MediaPort,()=>undefined,v=>statuses.push(v));
    c.start(['route_loss'],()=>true);expect(statuses.at(-1)).toBe('failed');expect(m.plays).toEqual([]);
  });
});
