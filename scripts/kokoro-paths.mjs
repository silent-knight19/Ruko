import { lstat,mkdir } from 'node:fs/promises';
// Protect operator setup against pre-existing symlinks. This is not intended
// to defend against a concurrent malicious process changing local directories.
export async function plainDirectory(path,create=true){
  if(create){
    try{await mkdir(path);}catch(error){if(error?.code!=='EEXIST')throw error;}
  }
  const info=await lstat(path);
  if(!info.isDirectory()||info.isSymbolicLink())throw Error('Expected ordinary asset directory');
}
