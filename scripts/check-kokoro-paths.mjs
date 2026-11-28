import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,symlink,mkdir,rm,writeFile,readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { plainDirectory } from './kokoro-paths.mjs';
test('Kokoro setup rejects directory symlinks and files before asset writes',async()=>{
  const root=await mkdtemp(join(tmpdir(),'ruko-path-'));
  try{
    const real=join(root,'real'),link=join(root,'link'),file=join(root,'file'),fresh=join(root,'fresh');
    await mkdir(real);await symlink(real,link,'dir');await writeFile(file,'not a directory');
    await assert.rejects(plainDirectory(link));await assert.rejects(plainDirectory(link,false));
    await assert.rejects(plainDirectory(file));await assert.rejects(plainDirectory(fresh,false));
    await plainDirectory(fresh);await plainDirectory(fresh,false);await plainDirectory(real,false);
    assert.deepEqual(await readdir(real),[]);
  }finally{await rm(root,{recursive:true,force:true});}
});
