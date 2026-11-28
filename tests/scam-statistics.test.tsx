import { describe,it,expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NATIONAL_FINANCIAL,NATIONAL_SUSPECTED,TOPIC_STATS,STAT_SOURCES,STAT_LIMIT,caseStatistics,guideStatistics,statsSummary } from '../src/content/scam-statistics';
import { ScamStatistics } from '../src/ui/ScamStatistics';
import { AssessmentBreakdown } from '../src/ui/Guidance';
import { analyze } from '../src/domain/analyze';
import { sanitize } from '../src/domain/sanitize';
import { initialIncident,incidentReducer,revisionToken } from '../src/app/incident';
import { buildHelpReport } from '../src/content/help-report';
const a=(s:string)=>analyze(sanitize(s))!;
describe('official statistics and readable reports',()=>{
  it('preserves exact source figures and separate metrics',()=>{
    expect(NATIONAL_FINANCIAL[2]).toEqual({year:2025,complaints:2402579,reportedCrore:22495});
    expect(NATIONAL_SUSPECTED).toEqual({year:2025,count:519662});
    expect(TOPIC_STATS.arrest).toMatchObject({year:2024,count:123672,defraudedCrore:1935.51,source:'arrest'});
    expect(TOPIC_STATS.kyc).toMatchObject({year:2025,count:106483,source:'dot'});
    expect('defraudedCrore' in TOPIC_STATS.kyc).toBe(false);
    expect(TOPIC_STATS.investment.count).toBe(29140);
    for(const source of Object.values(STAT_SOURCES))expect(new URL(source.url).protocol).toBe('https:');
  });
  it('does not attach KYC scam statistics to neutral KYC or unsupported keywords',()=>{
    expect(caseStatistics(a('Bank KYC reminder'))).toEqual([]);
    expect(caseStatistics(a('Bank did not ask me for OTP. Visit branch for KYC'))).toEqual([]);
    expect(guideStatistics('pension')).toEqual([]);
    expect(guideStatistics('not-real')).toEqual([]);
    expect(guideStatistics('investment')).toEqual([TOPIC_STATS.investment]);
  });
  it('selects relevant verified categories without duplication or invented loss',()=>{
    const stats=caseStatistics(a('Caller asked for my bank OTP'));
    expect(stats).toEqual([TOPIC_STATS.kyc]);
    const text=statsSummary(a('Caller asked for my bank OTP')).join('\n');
    expect(text).toContain('24,02,579');expect(text).toContain('₹22,495 करोड़');
    expect(text).toContain('1,06,483');expect(text).toContain(STAT_LIMIT);
    expect(text).not.toContain('1,935.51');
  });
  it('renders clearly labelled national and topic stats, years, source links and missing data',()=>{
    const html=renderToStaticMarkup(<ScamStatistics expanded rows={guideStatistics('digital-arrest')}/>);
    expect(html).toContain('1,23,672');expect(html).toContain('₹1,935.51 करोड़');
    expect(html).toContain('24,02,579');expect(html).toContain('5,19,662');
    expect(html).toContain('2024');expect(html).toContain('2025');expect(html).toContain('data-stat-national');
    expect(html).toContain('data-stat-communications');expect(html).toContain('इस श्रेणी की सालाना ठगी की राशि इस स्रोत में नहीं दी गई है।');
    expect(html).toContain('1505.pdf');expect(html).toContain(STAT_LIMIT);
  });
  it('integrates the richer report into local assessment and trusted-person sharing',()=>{
    let state=incidentReducer(initialIncident(),{type:'enter-post-call'});
    const sanitized=sanitize('Caller asked for my bank OTP');
    state=incidentReducer(state,{type:'describe',token:revisionToken(state),source:'typed',sanitized,analysis:analyze(sanitized)!});
    const html=renderToStaticMarkup(<AssessmentBreakdown state={state}/>);
    expect(html).toContain('विस्तृत सुरक्षा रिपोर्ट');expect(html).toContain('स्वतंत्र रूप से कैसे जाँचें');
    expect(html).toContain('data-report-summary');expect(html).toContain('1,06,483');
    expect(buildHelpReport(state)).toContain('*8. भारत में धोखाधड़ी का संदर्भ');
    expect(buildHelpReport(state)).toContain('₹22,495 करोड़');
  });
});
