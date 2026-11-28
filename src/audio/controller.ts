import type { ClipId } from '../content/contracts';

export type AudioStatus = 'idle' | 'loading' | 'playing' | 'failed';
export type MediaPort = Pick<HTMLAudioElement,'src'|'currentSrc'|'currentTime'|'ended'|'error'|'play'|'pause'|'load'|'removeAttribute'|'addEventListener'|'removeEventListener'>;

/** One owned media element, one replaceable queue, no user-supplied URLs. */
export class AudioController {
  private generation=0;
  private attempt=0;
  private detach: (()=>void)|null=null;
  constructor(private readonly media:MediaPort, private readonly source:(id:ClipId)=>string|undefined,
    private readonly status:(value:AudioStatus)=>void) {}

  private clearMedia(){
    this.attempt++;
    this.detach?.();
    this.detach=null;
    this.media.pause();
    try{this.media.currentTime=0;}catch{/* no seekable media */}
    this.media.removeAttribute('src');
    this.media.load(); // abort pending play/old resource before source replacement
  }
  stop(notify=true){
    this.generation++;
    this.clearMedia();
    if(notify)this.status('idle');
  }
  dispose(){this.stop(false);}

  start(plan:readonly ClipId[], permitted:()=>boolean){
    this.stop(false);
    const generation=this.generation;
    const queue=[...new Set(plan)];
    const active=()=>generation===this.generation && permitted();
    const next=()=>{
      if(!active())return;
      const id=queue.shift();
      if(!id){this.stop();return;}
      const url=this.source(id);
      if(!url){this.stop(false);this.status('failed');return;}
      this.clearMedia();
      this.media.src=url;
      const expected=this.media.src;
      const attempt=this.attempt;
      const valid=()=>active() && attempt===this.attempt && this.media.src===expected;
      const fail=()=>{
        if(!valid())return;
        this.stop(false);this.status('failed');
      };
      const ended=()=>{
        if(!valid()||!this.media.ended||this.media.currentSrc!==expected)return;
        next();
      };
      // A media error event needs the selected resource as well as actual error state.
      // The play() promise already belongs to this attempt, even if resource
      // selection has not yet updated currentSrc when it rejects.
      const error=()=>{if(this.media.error&&(!this.media.currentSrc||this.media.currentSrc===expected))fail();};
      this.media.addEventListener('ended',ended);
      this.media.addEventListener('error',error);
      this.detach=()=>{
        this.media.removeEventListener('ended',ended);
        this.media.removeEventListener('error',error);
      };
      this.status('loading');
      try{
        this.media.load();
        const playing=this.media.play();
        void playing.then(()=>{if(valid())this.status('playing');},fail);
      }catch{fail();}
    };
    if(!active()||queue.length===0){this.status('idle');return;}
    next();
  }
}
