/** Actual microphone samples only. No audio recording, persistence or upload by this meter. */
export function microphoneLevel(samples:Float32Array,noiseFloor=0.015):number{
  if(!samples.length)return 0;
  let sum=0;
  for(const sample of samples)sum+=sample*sample;
  const rms=Math.sqrt(sum/samples.length);
  return Math.min(1,Math.max(0,(rms-noiseFloor)/0.18));
}
export class LiveMeter{
  private epoch=0;
  private stream:MediaStream|null=null;
  private context:AudioContext|null=null;
  private source:MediaStreamAudioSourceNode|null=null;
  private analyser:AnalyserNode|null=null;
  private frame=0;
  constructor(private readonly update:(level:number)=>void){}
  async start():Promise<MediaStreamTrack|null>{
    this.stop();
    const epoch=this.epoch;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if(epoch!==this.epoch){stream.getTracks().forEach(t=>t.stop());return null;}
      this.stream=stream;
      const context=new AudioContext();this.context=context;
      const source=context.createMediaStreamSource(stream),analyser=context.createAnalyser();
      this.source=source;this.analyser=analyser;analyser.fftSize=1024;
      source.connect(analyser); // intentionally no connection to speakers
      await context.resume();
      if(epoch!==this.epoch)return null;
      if(context.state!=='running')throw Error('Audio suspended');
      const samples=new Float32Array(analyser.fftSize);
      const frame=()=>{if(epoch!==this.epoch)return;analyser.getFloatTimeDomainData(samples);this.update(microphoneLevel(samples));this.frame=requestAnimationFrame(frame);};
      this.frame=requestAnimationFrame(frame);
      return stream.getAudioTracks()[0]??null;
    }catch{if(epoch===this.epoch)this.stop();return null;}
  }
  stop(){
    ++this.epoch;cancelAnimationFrame(this.frame);
    this.source?.disconnect();this.analyser?.disconnect();
    this.source=null;this.analyser=null;
    this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
    if(this.context){void this.context.close().catch(()=>{});this.context=null;}
    this.update(0);
  }
}
