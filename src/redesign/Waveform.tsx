export function Waveform({level,active,available}:{level:number;active:boolean;available:boolean}){
  // A fixed spatial envelope animated only by measured microphone energy.
  const value=active&&available?Math.max(0,Math.min(1,level)):0;
  return <div className="r-wave" aria-hidden="true"><svg viewBox="0 0 280 88" role="presentation" data-live-waveform data-level={value.toFixed(3)}>
    {Array.from({length:35},(_,i)=>{
      const envelope=Math.pow(Math.sin(Math.PI*i/34),0.7);
      const variation=0.45+0.55*Math.abs(Math.sin(i*1.71));
      const height=3+value*76*envelope*variation;
      return <rect key={i} x={i*8+2} y={44-height/2} width="4" height={height} rx="2" fill="currentColor"/>;
    })}
  </svg></div>;
}
