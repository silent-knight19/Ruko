import { describe,it,expect,vi } from 'vitest';
import { parsePibArticle,createResearchService } from '../server/research-service';
import type { ResearchStorage } from '../server/research-service';
import { parseResearch,pibUrl } from '../src/content/public-research';
import type { PublicResearch,ResearchTopic } from '../src/content/public-research';
const id='2226441';
const html=(release=id)=>'<h2>CYBERCRIME REPORTING AND INVESTIGATION</h2><p>Posted On: 11 FEB 2026</p><table><tr><td>Year</td><td>Number of financial frauds complaints on NCRP</td><td>Amount Reported (₹ In Crore)</td></tr><tr><td>2025</td><td>24,02,579</td><td>22495</td></tr></table><p>(Release ID: '+release+')</p>';
function storage(){
  const entries=new Map<ResearchTopic,PublicResearch>(),reservations=new Set<string>();
  const port:ResearchStorage={read:vi.fn(async topic=>entries.get(topic)),reserve:vi.fn(async(topic,week)=>{const key=topic+week;if(reservations.has(key))return false;reservations.add(key);return true;}),put:vi.fn(async(topic,data)=>{entries.set(topic,data);})};
  return {port,entries,reservations};
}
describe('public government web research',()=>{
  it('extracts only a recognized table and validates publication and release ID',()=>{
    const parsed=parsePibArticle(id,html());
    expect(parsed).toMatchObject({id,url:pibUrl(id),published:'11 FEB 2026',metrics:[{year:2025,complaints:2402579,reportedCrore:22495}]});
    expect(parsePibArticle(id,html('1234567'))).toBeNull();
    expect(parsePibArticle('https://evil.test',html())).toBeNull();
    expect(parsePibArticle(id,html().replace('Amount Reported','Amount Refunded'))?.metrics).toEqual([]);
    expect(parseResearch({topic:'national',checkedAt:Date.now(),articles:[{...parsed,url:'https://evil.test'}]},'national')).toBeNull();
  });
  it('caches public data across service instances and disables arbitrary queries',async()=>{
    const c=storage(),transport=vi.fn<typeof fetch>().mockImplementation(async input=>new Response(html(new URL(String(input)).searchParams.get('PRID')!)));
    const service=createResearchService({enabled:true,key:'',storage:c.port},transport);
    expect(await service.run('https://evil.test')).toBeNull();expect(transport).not.toHaveBeenCalled();
    const result=await service.run('national');expect(result?.articles.length).toBe(2);expect(transport).toHaveBeenCalledTimes(2);
    expect(await createResearchService({enabled:false,key:'',storage:c.port},transport).run('national')).toEqual(result);
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it('uses only public category search and fixed official destination, with durable failed-attempt limit',async()=>{
    const c=storage(),transport=vi.fn<typeof fetch>().mockImplementation(async input=>{
      if(String(input).includes('api.groq.com'))return Response.json({choices:[{message:{content:'1234567 https://evil.test'}}]});
      return new Response('unavailable',{status:503});
    });
    const config={enabled:true,key:'fake',storage:c.port};
    expect(await createResearchService(config,transport).run('bank-kyc')).toBeNull();
    const calls=transport.mock.calls;
    expect(calls[0]?.[0]).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(String(calls[0]?.[1]?.body)).toContain('bank KYC payment scam');
    expect(String(calls[0]?.[1]?.body)).toContain('browser_search');
    expect(JSON.parse(String(calls[0]?.[1]?.body))).toMatchObject({model:'openai/gpt-oss-120b',reasoning_effort:'low'});
    expect(calls.slice(1).every(c=>String(c[0]).startsWith('https://www.pib.gov.in/PressReleasePage.aspx?PRID='))).toBe(true);
    const count=calls.length;
    expect(await createResearchService(config,transport).run('bank-kyc')).toBeNull();
    expect(transport).toHaveBeenCalledTimes(count);
  });
  it('handles malformed unclosed HTML tags in linear time without ReDoS',()=>{
    const malformed='<script '.repeat(15000)+'<table '.repeat(15000)+'<h2>Cyber fraud</h2><p>Posted On: 11 FEB 2026</p><p>(Release ID: 2226441)</p>';
    const start=performance.now();
    const parsed=parsePibArticle(id,malformed);
    expect(performance.now()-start).toBeLessThan(200);
    expect(parsed).toBeNull();
  });
});
