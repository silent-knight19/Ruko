import assert from 'node:assert/strict';
const origin='http://localhost:3001';
const req={version:'1',requestId:'synthetic_request_01',clauses:[{id:'c1',text:'Unknown caller asked me to click a link'}],consent:true,providerOrder:['groq']};
async function request(path,init,status){
  const res=await fetch(origin+path,{...init,signal:AbortSignal.timeout(5000)});
  assert.equal(res.status,status,path);
  assert.equal(res.headers.get('access-control-allow-origin'),null);
  return res;
}
const defaultMode=await fetch('http://localhost:3000/api/context/capabilities',{signal:AbortSignal.timeout(5000)});
assert.equal(defaultMode.status,404);
let ready=false;
for(let i=0;i<30;i++){
  try{const res=await fetch(origin+'/api/context/capabilities',{signal:AbortSignal.timeout(1000)});ready=res.status===200;await res.body?.cancel();if(ready)break;}catch{/* container startup */}
  await new Promise(resolve=>setTimeout(resolve,200));
}
assert.ok(ready,'Private gateway did not become ready');
const caps=await request('/api/context/capabilities',{},200);
assert.equal(caps.headers.get('cache-control'),'no-store');
assert.deepEqual(await caps.json(),{version:'1',enabled:false,mode:'disabled',providers:[]});
const post={method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(req)};
const disabled=await request('/api/context/extract',post,503);
assert.deepEqual(await disabled.json(),{ok:false,error:'disabled'});
await request('/api/context/extract',{...post,headers:{...post.headers,origin:'https://example.test'}},403);
await request('/api/context/extract',{...post,headers:{'content-type':'application/json'}},403);
await request('/api/context/extract',{...post,headers:{...post.headers,'content-type':'text/plain'}},415);
await request('/api/context/extract',{...post,body:'{broken'},400);
await request('/api/context/extract',{...post,body:' '.repeat(8193)},413);
await request('/api/context/extract?debug=true',post,404);
await request('/api/context/extract',{},405);
await request('/api/context/unknown',{},404);
console.log('Private dual-provider gateway HTTP smoke: default off, no-key disabled, request boundary checks passed; no provider requests.');

const staticTts=await fetch('http://localhost:3000/api/tts/capabilities',{signal:AbortSignal.timeout(5000)});
assert.equal(staticTts.status,200);assert.equal(await staticTts.text(),'0');
const speechCaps=await request('/api/tts/capabilities',{},200);
assert.equal(speechCaps.headers.get('content-length'),'1');assert.equal(await speechCaps.text(),'0');
const speech={method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({clip:'stop_first',segment:0})};
await request('/api/tts/clip',speech,503);
await request('/api/tts/clip',{...speech,headers:{...speech.headers,origin:'https://example.test'}},403);
await request('/api/tts/clip',{...speech,headers:{'content-type':'application/json'}},403);
await request('/api/tts/clip',{...speech,body:'{broken'},400);
await request('/api/tts/clip',{...speech,headers:{...speech.headers,'content-type':'text/plain'}},415);
await request('/api/tts/clip',{},405);
console.log('Deepgram speech gateway default off, no-key and cross-origin boundaries verified; no paid provider calls.');

await request('/api/tts/cached',speech,404);
await request('/api/tts/cached',{...speech,headers:{...speech.headers,origin:'https://example.test'}},403);
await request('/api/tts/cached',{},405);
console.log('Read-only reviewed audio cache endpoint boundaries verified.');

const publicResearch={method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({topic:'bank-kyc'})};
await request('/api/research/topic',publicResearch,503);
await request('/api/research/topic',{...publicResearch,headers:{...publicResearch.headers,origin:'https://example.test'}},403);
await request('/api/research/topic',{...publicResearch,body:JSON.stringify({topic:'bank-kyc',text:'private'})},400);
await request('/api/research/topic',{...publicResearch,body:JSON.stringify({topic:'https://evil.example'})},400);
await request('/api/research/topic',{},405);
console.log('Public research gateway default off and category-only boundary verified.');
