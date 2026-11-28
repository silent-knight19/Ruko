import { analyze } from '../domain/analyze';
import { sanitize, sanitizeSegment, appendSanitized, MASK } from '../domain/sanitize';
import type { SanitizedDescription } from '../domain/types';
import type { IncidentEvent, IncidentState } from './incident';
import { revisionToken } from './incident';

export const emptyDraft = (): SanitizedDescription => ({ text:'', masks:[] });

/** A previously masked token must not expose newly appended characters while editing. */
export function editDraft(raw: string, previous: SanitizedDescription): SanitizedDescription {
  let value = raw;
  // If the last redaction is followed only by spacing, retain its non-value
  // context across additional numeric fragments instead of relying on a
  // bounded look-behind window that may already contain several masks.
  const last=previous.masks.at(-1);
  if(last&&last.kind!=='identifier'&&value.startsWith(previous.text)&&
      /^[\s.,/:-]*$/u.test(previous.text.slice(last.span.end))){
    const appended=value.slice(previous.text.length);
    if(appended&&(/^[\s.,/:-]/u.test(appended)||/[\s.,/:-]$/u.test(previous.text))){
      const segment=sanitizeSegment(appended,{pending:last.kind,streaming:true});
      if(segment.description.masks.length>0)return appendSanitized(previous,segment.description);
    }
  }
  for (const m of [...previous.masks].reverse()) {
    const start = m.span.start;
    if (previous.text.slice(0,start) !== value.slice(0,start) || !value.startsWith(MASK,start)) continue;
    const end = start + MASK.length;
    // A contiguous suffix following a placeholder is ambiguous; conservatively
    // remove it rather than expose the remainder of an incomplete secret.
    const suffix = value.slice(end).match(/^\S+/u)?.[0];
    if (suffix && !previous.text.slice(end).startsWith(suffix)) {
      value = value.slice(0,end) + value.slice(end+suffix.length);
    }
  }
  return sanitize(value,previous);
}
export function descriptionEvent(state: IncidentState, draft: SanitizedDescription, source:'typed'|'scenario'): IncidentEvent | null {
  const sanitized = sanitize(draft.text,draft);
  const analysis = analyze(sanitized);
  return analysis === null ? null : { type:'describe', token:revisionToken(state), source, sanitized, analysis };
}
