import type { RevisionToken } from '../app/incident';
export interface ContextToken extends RevisionToken {readonly generation:number}
interface Active {readonly token:ContextToken;readonly controller:AbortController;sent:boolean}
export class ContextOwnership {
  private generation=0;
  private session=-1;
  private revision=-1;
  private readonly used=new Set<number>();
  private active:Active|null=null;
  invalidate(){this.generation++;const previous=this.active;this.active=null;previous?.controller.abort();}
  cancel(token:ContextToken){if(this.active?.token===token)this.invalidate();}
  open(revision:RevisionToken):{token:ContextToken;signal:AbortSignal}|null{
    if(!Number.isSafeInteger(revision.sessionId)||revision.sessionId<1||!Number.isSafeInteger(revision.revision)||revision.revision<0)return null;
    if(revision.sessionId<this.session||revision.sessionId===this.session&&revision.revision<this.revision)return null;
    if(this.session!==revision.sessionId){this.invalidate();this.session=revision.sessionId;this.used.clear();}
    this.revision=revision.revision;
    if(this.used.size>=3||this.used.has(revision.revision))return null;
    this.invalidate();
    const token={...revision,generation:this.generation},controller=new AbortController();
    this.active={token,controller,sent:false};
    return {token,signal:controller.signal};
  }
  current(token:ContextToken,revision:RevisionToken):boolean{
    return this.active?.token===token&&!this.active.controller.signal.aborted&&token.sessionId===revision.sessionId&&token.revision===revision.revision;
  }
  send(token:ContextToken,revision:RevisionToken):AbortSignal|null{
    if(!this.current(token,revision)||!this.active||this.active.sent||this.used.size>=3||this.used.has(token.revision))return null;
    this.active.sent=true;this.used.add(token.revision);return this.active.controller.signal;
  }
}
