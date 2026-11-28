import { describe,it,expect } from 'vitest';
import { suggestedScamGuide } from '../src/ai/guide';
import { parseCapabilities } from '../src/ai/client';
const clauses=[{id:'c1',text:'Someone requested remote access'}];
const candidate={clauseId:'c1',quote:'requested remote access',behavior:'REMOTE_APP_REQUEST',actor:'CALLER',assertion:'AFFIRMED_REQUEST'};
const response=(...candidates:unknown[])=>({version:'1',candidates});
describe('bounded live AI topic selection',()=>{
  it('maps a grounded request to a reviewed public guide without creating a verdict',()=>{
    expect(suggestedScamGuide(response(candidate),clauses)?.id).toBe('remote-app');
  });
  it('abstains on negation, conflicts, fabricated quotes, multiple topic candidates and unsupported behavior',()=>{
    for(const result of [
      response({...candidate,assertion:'NEGATED'}),
      response(candidate,{...candidate,assertion:'NEGATED'}),
      response({...candidate,quote:'invented text'}),
      response(candidate,{...candidate,behavior:'BANK_SECRET_REQUEST'}),
      response({...candidate,behavior:'OTHER_MANIPULATION'}),
    ])expect(suggestedScamGuide(result,clauses)).toBeUndefined();
  });
  it('accepts opt-in capability only for Groq alone',()=>{
    const caps={version:'1',enabled:true,mode:'opt-in',providers:['groq']};
    expect(parseCapabilities(caps)).toEqual(caps);
    for(const providers of [['gemini'],['groq','gemini'],[]])expect(parseCapabilities({...caps,providers})).toBeNull();
  });
});
