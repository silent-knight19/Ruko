import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { CLIP_IDS } from '../src/content/contracts.ts';

// Read the same IDs used by the app. No private bytes or third-party requests
// are needed for the explicit zero-assets draft. A partial set is never valid.
export function audioInventory(requireAssets=false) {
  const dir=new URL('../assets/audio/',import.meta.url);
  const names=readdirSync(dir).filter(name=>name.toLowerCase().endsWith('.mp3')).sort();
  const expected=CLIP_IDS.map(id=>id+'.mp3').sort();
  if(!names.length){
    assert.ok(!requireAssets,'Audio acceptance requires all 15 approved MP3s');
    return [];
  }
  assert.deepEqual(names,expected,'Audio set must contain exactly the approved filenames');
  return CLIP_IDS.map(id=>{
    const bytes=readFileSync(new URL(id+'.mp3',dir));
    assert.ok(bytes.length>0,'Empty audio file: '+id);
    return {id,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  });
}

// Verify actual served Vite assets against the checkout, not just a 200 page
// or filenames. Vite uses hashed URLs; find those referenced by its entry.
export async function servedAudio(origin,inventory) {
  const read=async(path)=>{
    const url=new URL(path,origin);
    assert.equal(url.origin,origin,'Unexpected external asset');
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000)});
    assert.ok(response.ok,'Asset unavailable: '+url.pathname);
    return response;
  };
  const html=await (await read('/')).text();
  const entries=[...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map(m=>m[1]);
  assert.ok(entries.length,'Expected production JS bundle');
  const source=(await Promise.all(entries.map(async path=>(await read(path)).text()))).join('\n');
  const urls=[...new Set(source.match(/\/assets\/[a-z_]+-[A-Za-z0-9_-]+\.mp3/g)??[])];
  assert.equal(urls.length,inventory.length,'Served MP3 inventory differs from checkout; rebuild the app');
  const result=[];
  for(const item of inventory){
    const matches=urls.filter(path=>path.startsWith('/assets/'+item.id+'-'));
    assert.equal(matches.length,1,'Missing or duplicate served clip: '+item.id);
    const response=await read(matches[0]);
    assert.match(response.headers.get('content-type')??'',/^audio\//i);
    const bytes=new Uint8Array(await response.arrayBuffer());
    assert.equal(bytes.length,item.bytes,'Served size mismatch: '+item.id);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,'Served hash mismatch: '+item.id);
    result.push({...item,path:matches[0]});
  }
  return result;
}
