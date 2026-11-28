// Explicit operator setup only: never imported by the app or run by default CI/build.
import { createHash } from 'node:crypto';
import { createReadStream,createWriteStream } from 'node:fs';
import { lstat,mkdtemp,rename,rm } from 'node:fs/promises';
import { dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Transform,Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { plainDirectory } from './kokoro-paths.mjs';
import { KOKORO_ASSETS,KOKORO_REPOSITORY,KOKORO_REVISION } from '../src/audio/kokoro-assets.ts';

const root=fileURLToPath(new URL('../assets/kokoro/',import.meta.url));
const verifyOnly=process.argv.includes('--verify-only');
if(process.argv.slice(2).some(x=>x!=='--verify-only'))throw Error('Usage: node scripts/prepare-kokoro.mjs [--verify-only]');
async function inspect(path,asset){
  try{
    const info=await lstat(path);
    if(!info.isFile()||info.size<1||info.size>asset.maxBytes)return false;
    const hash=createHash('sha256');
    for await(const chunk of createReadStream(path))hash.update(chunk);
    return hash.digest('hex')===asset.sha256;
  }catch(error){if(error?.code==='ENOENT')return false;throw error;}
}
await plainDirectory(dirname(root),false);
await plainDirectory(root,!verifyOnly);
for(const asset of KOKORO_ASSETS){
  const target=join(root,asset.path);
  await plainDirectory(dirname(target),!verifyOnly);
  if(await inspect(target,asset)){console.log('Verified '+asset.path);continue;}
  if(verifyOnly)throw Error('Missing or invalid Kokoro asset: '+asset.path);
  const staging=await mkdtemp(join(root,'.staging-'));
  const temp=join(staging,'asset');
  try{
    // Hugging Face may redirect to its static artifact CDN; fixed URL and digest
    // anchor the content. No user/incident input and no credential headers.
    const response=await fetch('https://huggingface.co/'+KOKORO_REPOSITORY+'/resolve/'+KOKORO_REVISION+'/'+asset.path,
      {redirect:'follow',signal:AbortSignal.timeout(180000)});
    if(!response.ok||!response.body||new URL(response.url).protocol!=='https:')throw Error('Asset download failed');
    const declared=Number(response.headers.get('content-length'));
    if(declared>asset.maxBytes)throw Error('Asset exceeds size bound');
    let bytes=0;
    const hash=createHash('sha256');
    const guard=new Transform({transform(chunk,_encoding,callback){
      bytes+=chunk.length;
      if(bytes>asset.maxBytes){callback(Error('Asset exceeds size bound'));return;}
      hash.update(chunk);callback(null,chunk);
    }});
    await pipeline(Readable.fromWeb(response.body),guard,createWriteStream(temp,{flags:'wx'}));
    if(bytes<1||hash.digest('hex')!==asset.sha256)throw Error('Asset SHA-256 mismatch');
    await rename(temp,target);
    console.log('Verified '+asset.path+' ('+bytes+' bytes)');
  }finally{await rm(staging,{recursive:true,force:true});}
}
console.log('Kokoro artifacts verified; no inference or listening acceptance claimed.');
