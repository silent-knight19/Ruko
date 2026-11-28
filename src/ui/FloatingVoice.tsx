import { useEffect,useLayoutEffect,useRef,useState } from 'react';
import type { KeyboardEvent,PointerEvent,ReactNode } from 'react';
import { Icon } from './Visuals';
type Position={x:number;y:number};
const SIZE=76,MARGIN=12;
export function clampMicPosition(p:Position,width:number,height:number):Position{
  return {x:Math.max(0,Math.min(p.x,Math.max(0,width-SIZE-MARGIN))),y:Math.max(0,Math.min(p.y,Math.max(0,height-SIZE-MARGIN)))};
}
/** Local-only coordinates, no capture on drag. Keyboard arrows also reposition. */
export function FloatingMic({open}:{open:()=>void}){
  const [pos,setPos]=useState<Position|null>(null);
  const button=useRef<HTMLButtonElement>(null);
  const drag=useRef<{id:number;startX:number;startY:number;left:number;top:number;moved:boolean}|null>(null);
  const suppress=useRef(false);
  const position=(x:number,y:number)=>clampMicPosition({x,y},window.innerWidth,window.innerHeight);
  useEffect(()=>{
    const resize=()=>setPos(p=>p?clampMicPosition(p,window.innerWidth,window.innerHeight):p);
    window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);
  },[]);
  function down(e:PointerEvent<HTMLButtonElement>){
    if(!e.isPrimary||e.button!==0)return;
    suppress.current=false;const rect=e.currentTarget.getBoundingClientRect();
    drag.current={id:e.pointerId,startX:e.clientX,startY:e.clientY,left:rect.left,top:rect.top,moved:false};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    const dx=e.clientX-d.startX,dy=e.clientY-d.startY;
    if(!d.moved&&Math.hypot(dx,dy)<8)return;
    d.moved=true;setPos(position(d.left+dx,d.top+dy));
  }
  function up(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    suppress.current=d.moved;drag.current=null;
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function cancel(){suppress.current=true;drag.current=null;}
  function key(e:KeyboardEvent<HTMLButtonElement>){
    const delta:Record<string,Position>={ArrowLeft:{x:-20,y:0},ArrowRight:{x:20,y:0},ArrowUp:{x:0,y:-20},ArrowDown:{x:0,y:20}};
    const d=delta[e.key];if(!d)return;e.preventDefault();
    const rect=e.currentTarget.getBoundingClientRect();setPos(position(rect.left+d.x,rect.top+d.y));
  }
  return <button ref={button} data-floating-mic type="button" className="floating-mic"
    aria-label="अपनी समस्या बोलकर बताएं। तीर वाली कुंजियों से माइक खिसकाएं।" aria-haspopup="dialog"
    style={pos?{left:pos.x,top:pos.y,right:'auto',bottom:'auto'}:undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={()=>{if(drag.current)cancel();}}
    onKeyDown={key} onClick={e=>{if(suppress.current&&e.detail!==0){suppress.current=false;return;}suppress.current=false;open();}}>
    <Icon name="mic"/><span>बोलिए</span>
  </button>;
}
export function VoiceDialog({children,close,emergency}:{children:ReactNode;close:()=>void;emergency:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{const d=ref.current;if(!d)return;d.showModal();return()=>{if(d.open)d.close();};},[]);
  return <dialog ref={ref} data-voice-dialog className="voice-dialog" aria-labelledby="voice-dialog-title" onCancel={e=>{e.preventDefault();close();}}>
    <div className="voice-dialog-header"><h2 id="voice-dialog-title">अपनी समस्या बताइए</h2>
      <button type="button" className="quiet dialog-close" aria-label="बंद करें" data-voice-close onClick={close}>×</button></div>
    {children}
    <button type="button" className="secondary dialog-emergency" onClick={emergency}>पैसे कट गए? तुरंत मदद लें</button>
  </dialog>;
}
