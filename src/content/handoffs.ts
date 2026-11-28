import { FAMILY_MESSAGE, REPORT_SCRIPT } from './hindi';

// No user or provider data can select a destination or compose a share.
export const HANDOFF = Object.freeze({
  call: 'tel:1930',
  ncrp: 'https://cybercrime.gov.in/',
  chakshu: 'https://sancharsaathi.gov.in/sfc/',
  sanchar: 'https://sancharsaathi.gov.in/',
  family: 'https://wa.me/?text='+encodeURIComponent(FAMILY_MESSAGE),
});
export const COPY_TEXT = Object.freeze({ number:'1930', script:REPORT_SCRIPT, family:FAMILY_MESSAGE });
export type CopyId = keyof typeof COPY_TEXT;
export type Destination = keyof typeof HANDOFF;
