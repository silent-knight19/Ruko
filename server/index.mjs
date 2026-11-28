import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { TextDecoder } from 'node:util';
import fixture from '../tests/fixtures/context-eval-v1.json';
import { createContextService } from './context-service';
const MAX_BYTES=8192;
const origin=process.env.RUKO_AI_ORIGIN||'http://localhost:3001';
const url=new URL(origin);
if(url.origin!==origin||url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||!url.port)throw Error('Invalid local origin');
const key=name=>{const k=process.env[name]||'';return /^[!-~]{1,512}$/.test(k)?k:'';};
const service=createContextService({enabled:process.env.RUKO_AI_ENABLE==='1',keys:{groq:key('GROQ_API_KEY'),gemini:key('GEMINI_API_KEY')},groqZdrConfirmed:process.env.RUKO_GROQ_ZDR_CONFIRMED==='1',syntheticFixtures:fixture.cases.map(c=>c.input)});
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
