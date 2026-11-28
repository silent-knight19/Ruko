import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { TextDecoder } from 'node:util';
import fixture from '../tests/fixtures/context-eval-v1.json';
import { createInvestigationService } from './investigation-service';
import { createContextService } from './context-service';
import { createTtsService } from './tts-service';
import { createResearchService } from './research-service';
import { isResearchTopic } from '../src/content/public-research';
import { MAX_WAV_BYTES } from '../src/audio/deepgram';
import { lstat, open, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const cacheDir='/var/lib/ruko/tts-cache';
const cachePath=(key,suffix)=>{if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid cache key');return cacheDir+'/'+key+suffix;};
const speechCache={
  async read(key){try{const path=cachePath(key,'.wav');const info=await lstat(path);if(!info.isFile()||info.size>MAX_WAV_BYTES)return null;
    const data=await readFile(path);return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  }catch(e){if(e.code==='ENOENT')return null;throw e;}},
  async reserve(key){
    // Maximum three upstream attempts per immutable text/model key across
    // restarts. No writes or provider calls if the cache volume is unavailable.
    for(let i=0;i<3;i++){try{const file=await open(cachePath(key,'.attempt-'+i),'wx',0o600);await file.close();return true;}catch(e){if(e.code!=='EEXIST')throw e;}}
    return false;
  },
  async put(key,wav){const target=cachePath(key,'.wav'),temp=cachePath(key,'.'+randomUUID()+'.tmp');
    try{await writeFile(temp,new Uint8Array(wav),{flag:'wx',mode:0o600});await rename(temp,target);}
    finally{await unlink(temp).catch(()=>{});}
  },
};
const researchDir='/var/lib/ruko/research-cache';
const researchStorage={
  async read(topic){
    if(!isResearchTopic(topic))throw Error('Invalid topic');
    try{const path=researchDir+'/'+topic+'.json';const info=await lstat(path);if(!info.isFile()||info.size>32768)return null;return JSON.parse(await readFile(path,'utf8'));}
    catch(e){if(e.code==='ENOENT')return null;throw e;}
  },
  async reserve(topic,week){
    if(!isResearchTopic(topic)||!Number.isSafeInteger(week)||week<0)throw Error('Invalid reservation');
    try{const file=await open(researchDir+'/'+topic+'.'+week+'.attempt','wx',0o600);await file.close();return true;}catch(e){if(e.code==='EEXIST')return false;throw e;}
  },
  async put(topic,data){
    if(!isResearchTopic(topic))throw Error('Invalid topic');
    const target=researchDir+'/'+topic+'.json',temp=target+'.'+randomUUID()+'.tmp';
    try{await writeFile(temp,JSON.stringify(data),{flag:'wx',mode:0o600});await rename(temp,target);}
    finally{await unlink(temp).catch(()=>{});}
  },
};
const MAX_BYTES=8192;
const origin=process.env.RUKO_AI_ORIGIN||'http://localhost:3001';
const url=new URL(origin);
if(url.origin!==origin||url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||!url.port)throw Error('Invalid local origin');
const key=name=>{const k=process.env[name]||'';return /^[!-~]{1,512}$/.test(k)?k:'';};
const service=createContextService({enabled:process.env.RUKO_AI_ENABLE==='1',keys:{groq:key('GROQ_API_KEY'),gemini:key('GEMINI_API_KEY')},groqZdrConfirmed:process.env.RUKO_GROQ_ZDR_CONFIRMED==='1',syntheticFixtures:fixture.cases.map(c=>c.input)});
const investigation=createInvestigationService({enabled:process.env.RUKO_AI_ENABLE==='1',key:key('GROQ_API_KEY'),real:process.env.RUKO_GROQ_ZDR_CONFIRMED==='1',fixtures:fixture.cases.map(c=>c.input)});
const research=createResearchService({enabled:process.env.RUKO_WEB_RESEARCH_ENABLE==='1',key:process.env.RUKO_WEB_SEARCH_ENABLE==='1'?key('GROQ_API_KEY'):'',storage:researchStorage});
const tts=createTtsService({enabled:process.env.RUKO_DEEPGRAM_TTS_ENABLE==='1',key:key('DEEPGRAM_API_KEY'),cache:speechCache});
function respond(res,status,body){
  if(res.destroyed||res.writableEnded)return;
  const payload=JSON.stringify(body);
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','connection':'close'});
  res.end(payload);
}
const error=(res,status,kind)=>respond(res,status,{ok:false,error:kind});
function readBody(req){
  return new Promise(resolve=>{
    let done=false,bytes=0;const chunks=[];
    const timer=setTimeout(()=>finish(408),2500);
    function finish(status){
      if(done)return;done=true;clearTimeout(timer);
      req.off('data',data);req.off('end',end);req.off('aborted',aborted);req.off('error',aborted);
      if(status!==200){req.pause();resolve({status});return;}
      try{resolve({status,value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))});}
      catch{resolve({status:400});}
    }
    function data(chunk){bytes+=chunk.length;if(bytes>MAX_BYTES){finish(413);return;}chunks.push(chunk);}
    function end(){finish(200);}
    function aborted(){finish(400);}
    req.on('data',data);req.once('end',end);req.once('aborted',aborted);req.once('error',aborted);
  });
}
const server=createServer({maxHeaderSize:8192,headersTimeout:5000,requestTimeout:5000,keepAliveTimeout:1000},async(req,res)=>{
  req.on('error',()=>{});
  const disconnected=new AbortController();
  req.once('aborted',()=>disconnected.abort());
  res.once('close',()=>{if(!res.writableEnded)disconnected.abort();});
  try{
    const headers=req.headers;
    const names=req.rawHeaders.filter((_,i)=>i%2===0).map(h=>h.toLowerCase());
    if(['host','origin','content-type','content-length'].some(h=>names.filter(n=>n===h).length>1)){error(res,400,'invalid');return;}
    if(headers.host!==url.host||headers.origin!==undefined&&headers.origin!==origin||headers['sec-fetch-site']==='cross-site'){error(res,403,'blocked');return;}
    if(req.url==='/api/tts/capabilities'){
      if(req.method!=='GET'){error(res,405,'invalid');return;}
      res.writeHead(200,{'content-type':'text/plain','content-length':'1','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','connection':'close'});res.end(tts.enabled()?'1':'0');return;
    }
    if(req.url==='/api/tts/clip'||req.url==='/api/tts/cached'){
      if(req.method!=='POST'){error(res,405,'invalid');return;}
      if(headers.origin!==origin){error(res,403,'blocked');return;}
      if(typeof headers['content-type']!=='string'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers['content-type'])||headers['content-encoding']!==undefined){error(res,415,'invalid');return;}
      const length=headers['content-length'];
      if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES)){error(res,413,'invalid');return;}
      const parsed=await readBody(req);
      if(parsed.status!==200){error(res,parsed.status,'invalid');return;}
      const cacheOnly=req.url==='/api/tts/cached';
      const wav=await tts.run(parsed.value,disconnected.signal,cacheOnly);
      if(disconnected.signal.aborted)return;
      if(!wav){error(res,cacheOnly?404:503,'unavailable');return;}
      res.writeHead(200,{'content-type':'audio/wav','content-length':wav.byteLength,'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','connection':'close'});
      res.end(Buffer.from(wav));return;
    }
    if(req.url==='/api/research/topic'){
      if(req.method!=='POST'){error(res,405,'invalid');return;}
      if(headers.origin!==origin){error(res,403,'blocked');return;}
      if(typeof headers['content-type']!=='string'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers['content-type'])||headers['content-encoding']!==undefined){error(res,415,'invalid');return;}
      const length=headers['content-length'];
      if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES)){error(res,413,'invalid');return;}
      const parsed=await readBody(req);
      if(parsed.status!==200){error(res,parsed.status,'invalid');return;}
      const v=parsed.value;
      if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==1||!isResearchTopic(v.topic)){error(res,400,'invalid');return;}
      if(disconnected.signal.aborted)return;
      const result=await research.run(v.topic);
      if(!disconnected.signal.aborted){if(result)respond(res,200,result);else error(res,503,'unavailable');}
      return;
    }
    if(req.url==='/api/investigation/capabilities'){
      if(req.method!=='GET'){error(res,405,'invalid');return;}
      respond(res,200,investigation.capabilities());return;
    }
    if(req.url==='/api/investigation/report'){
      if(req.method!=='POST'){error(res,405,'invalid');return;}
      if(headers.origin!==origin){error(res,403,'blocked');return;}
      if(typeof headers['content-type']!=='string'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers['content-type'])||headers['content-encoding']!==undefined){error(res,415,'invalid');return;}
      const length=headers['content-length'];
      if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES)){error(res,413,'invalid');return;}
      const parsed=await readBody(req);
      if(parsed.status!==200){error(res,parsed.status,'invalid');return;}
      const result=await investigation.run(parsed.value,disconnected.signal);
      if(!disconnected.signal.aborted)respond(res,result.ok?200:result.error==='blocked'?403:result.error==='invalid'?400:result.error==='rate_limited'?429:503,result);
      return;
    }
    if(req.url==='/api/context/capabilities'){
      if(req.method!=='GET'){error(res,405,'invalid');return;}
      respond(res,200,service.capabilities());return;
    }
    if(req.url!=='/api/context/extract'){error(res,404,'invalid');return;}
    if(req.method!=='POST'){error(res,405,'invalid');return;}
    if(headers.origin!==origin){error(res,403,'blocked');return;}
    if(typeof headers['content-type']!=='string'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers['content-type'])||headers['content-encoding']!==undefined){error(res,415,'invalid');return;}
    const length=headers['content-length'];
    if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES)){error(res,413,'invalid');return;}
    const parsed=await readBody(req);
    if(parsed.status!==200){error(res,parsed.status,parsed.status===408?'timeout':'invalid');return;}
    if(disconnected.signal.aborted)return;
    const result=await service.run(parsed.value,disconnected.signal);
    if(disconnected.signal.aborted)return;
    const status=result.ok?200:({disabled:503,invalid:400,blocked:403,rate_limited:429,timeout:504,unavailable:503,invalid_output:502,unauthorized:502,cancelled:408})[result.error];
    respond(res,status,result);
  }catch{error(res,500,'unavailable');}
});
server.maxConnections=16;
server.on('clientError',(_error,socket)=>{socket.destroy();});
server.listen(8080,process.env.RUKO_GATEWAY_CONTAINER==='1'?'0.0.0.0':'127.0.0.1');
