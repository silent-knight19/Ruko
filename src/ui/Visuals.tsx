import type { ReactNode } from 'react';

type Name='shield'|'mic'|'alert'|'write'|'sound'|'phone'|'lock'|'check'|'arrow'|'family'|'reset'|'info';
const paths:Record<Name,ReactNode>={
  shield:<><path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6z"/><path d="M9 9v6m6-6v6"/></>,
  mic:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></>,
  alert:<><path d="M10.3 4.4 2.7 18a1.8 1.8 0 0 0 1.6 2.6h15.4a1.8 1.8 0 0 0 1.6-2.6L13.7 4.4a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3v.1"/></>,
  write:<><path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14zM4 20h16"/></>,
  sound:<><path d="M3 9v6h4l5 4V5L7 9zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></>,
  phone:<path d="M6 3h4l2 5-3 2a13 13 0 0 0 5 5l2-3 5 2v4a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z"/>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></>,
  check:<path d="m5 12 4 4L19 6"/>,
  arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
  family:<><circle cx="9" cy="7" r="3"/><path d="M2 20v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m3 3a6 6 0 0 1 3 5v2"/></>,
  reset:<><path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7"/></>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/></>,
};
export function Icon({name,className=''}:{name:Name;className?:string}){
  return <svg className={'ui-icon '+className} aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
/** Decorative voice motif; not a measured microphone amplitude or recording indicator. */
export function VoiceBars({listening=false}:{listening?:boolean}){
  return <span className={'voice-bars'+(listening?' is-listening':'')} aria-hidden="true">{Array.from({length:9},(_,i)=><i key={i}/>)}</span>;
}
