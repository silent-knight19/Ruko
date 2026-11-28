#!/usr/bin/env python3
"""Prepare local-only Kokoro runtime assets; no incident input or audio files."""
import hashlib
import importlib.metadata
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
REVISION='468588286ebb2dd77c25b9771e5d165896538cce'
VOCAB_URL='https://huggingface.co/hexgrad/Kokoro-82M/resolve/4a34baf21f785e7cd08e41a290dffeb1fd0b66b7/config.json'
ORT_VERSION='1.24.1'
PINS=['misaki==0.9.4','phonemizer-fork==3.3.2','espeakng-loader==0.2.4']
FILES=['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']
def run(*args):
    subprocess.run([str(x) for x in args],cwd=ROOT,check=True)
def directory(path):
    if path.is_symlink() or not path.is_dir():
        raise RuntimeError('Expected ordinary directory: '+str(path))
def compile_assets():
    from misaki.espeak import EspeakG2P
    for pin in PINS:
        name,version=pin.split('==')
        if importlib.metadata.version(name)!=version:
            raise RuntimeError('Unexpected G2P version')
    if subprocess.check_output(['node','-p','process.versions.node'],text=True).split('.')[0]!='24':
        raise RuntimeError('Node 24 required')
    public=ROOT/'public'
    directory(public)
    target=public/'kokoro'
    if target.exists() or target.is_symlink():
        raise RuntimeError('public/kokoro already exists; move it aside before preparing a fresh version')
    run('node','scripts/prepare-kokoro.mjs')
    run('node','scripts/prepare-kokoro.mjs','--verify-only')
    source=json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {SPOKEN_COPY,SPOKEN_SEGMENTS} from './src/content/audio.ts';process.stdout.write(JSON.stringify(Object.fromEntries(Object.keys(SPOKEN_COPY).map(id=>[id,{text:SPOKEN_COPY[id],segments:SPOKEN_SEGMENTS[id]}]))))"],cwd=ROOT,text=True))
    with urllib.request.urlopen(VOCAB_URL,timeout=30) as response:
        if not response.geturl().startswith('https://'):
            raise RuntimeError('Invalid vocabulary URL')
        config=response.read(65537)
    if len(config)>65536: raise RuntimeError('Vocabulary too large')
    # The model's documented direct ONNX inference uses the original
    # Kokoro-82M config vocabulary, not a potentially differing export tokenizer.
    vocab=json.loads(config)['vocab']
    if any(vocab.get(k)!=v for k,v in {',':3,'.':4,' ':16,chr(0x303):17,'ʈ':132,'ɖ':80}.items()):
        raise RuntimeError('Unexpected original Kokoro vocabulary')
    g2p=EspeakG2P(language='hi')
    clips={}
    for clip,entry in source.items():
        segments=[]
        if ' '.join(entry['segments'])!=entry['text']:raise RuntimeError('Sentence coverage mismatch: '+clip)
        for index,text in enumerate(entry['segments']):
            phonemes,_=g2p(text)
            missing=set(phonemes)-set(vocab)
            if missing:
                raise RuntimeError(f'{clip}/{index}: unmapped phonemes {sorted(missing)!r}; do not silently drop speech')
            tokens=[vocab[p] for p in phonemes]
            if not 1<=len(tokens)<=510 or not all(isinstance(n,int) and 0<n<=255 for n in tokens):
                raise RuntimeError('Invalid tokens for '+clip)
            segments.append({'text':text,'tokens':tokens})
            print('Compiled',clip,index,len(tokens),'tokens',flush=True)
        clips[clip]={'text':entry['text'],'segments':segments}
    with tempfile.TemporaryDirectory(prefix='ruko-kokoro-',dir=public) as tmp:
        work=Path(tmp); out=work/'ready';out.mkdir()
        info=json.loads(subprocess.check_output(['npm','pack','--json','--ignore-scripts','--pack-destination',str(work),'onnxruntime-web@'+ORT_VERSION],cwd=ROOT,text=True))[0]
        if info.get('name')!='onnxruntime-web' or info.get('version')!=ORT_VERSION or not info.get('integrity','').startswith('sha512-'):
            raise RuntimeError('Unexpected ORT package')
        archive=work/info['filename']
        if archive.parent!=work or not archive.is_file():raise RuntimeError('Invalid archive path')
        import base64
        if 'sha512-'+base64.b64encode(hashlib.sha512(archive.read_bytes()).digest()).decode()!=info['integrity']:
            raise RuntimeError('ORT tarball integrity mismatch')
        with tarfile.open(archive,'r:gz') as tar:
            for name in FILES:
                member=tar.getmember('package/dist/'+name)
                if not member.isfile() or not 0<member.size<=40*1024*1024:raise RuntimeError('Invalid ORT asset')
                with tar.extractfile(member) as inp,(out/name).open('xb') as dest:shutil.copyfileobj(inp,dest)
            for name in ['LICENSE','ThirdPartyNotices.txt']:
                candidates=[m for m in tar.getmembers() if m.name.lower() in ('package/'+name.lower(),'package/'+name.lower()+'.txt','package/'+name.lower()+'.md')]
                if candidates:
                    member=candidates[0]
                    if not member.isfile() or member.size>2*1024*1024:raise RuntimeError('Invalid notice')
                    with tar.extractfile(member) as inp,(out/('ORT-'+name)).open('xb') as dest:shutil.copyfileobj(inp,dest)
        if not (out/'ORT-LICENSE').exists():
            # Retained official MIT notice from the matching v1.24.1 release.
            shutil.copyfile(ROOT/'docs/third-party/onnxruntime-MIT.txt',out/'ORT-LICENSE')
        shutil.copyfile(ROOT/'assets/kokoro/onnx/model_quantized.onnx',out/'model_quantized.onnx')
        shutil.copyfile(ROOT/'assets/kokoro/voices/hf_alpha.bin',out/'hf_alpha.bin')
        (out/'manifest.json').write_text(json.dumps({'version':2,'revision':REVISION,'voice':'hf_alpha','clips':clips},ensure_ascii=False),encoding='utf-8')
        (out/'provenance.json').write_text(json.dumps({'ortVersion':ORT_VERSION,'ortRegistryIntegrity':info['integrity'],'vocabularyUrl':VOCAB_URL,'vocabularySha256':hashlib.sha256(config).hexdigest(),'g2p':PINS,'modelRevision':REVISION},indent=2),encoding='utf-8')
        # Preserve upstream attribution and the declared model license in the local build.
        with urllib.request.urlopen('https://www.apache.org/licenses/LICENSE-2.0.txt',timeout=30) as response:
            if not response.geturl().startswith('https://'):raise RuntimeError('Invalid license URL')
            license_text=response.read(32769)
        if not 9000<len(license_text)<=32768 or b'Apache License' not in license_text or b'Version 2.0' not in license_text:raise RuntimeError('Invalid Apache license text')
        (out/'KOKORO-LICENSE.txt').write_bytes(license_text)
        (out/'KOKORO-ATTRIBUTION.txt').write_text('Kokoro-82M by hexgrad; ONNX export and hf_alpha voice by onnx-community. Upstream declared Apache-2.0.\nhttps://huggingface.co/hexgrad/Kokoro-82M\nhttps://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/'+REVISION+'\nRuko has not modified model or voice bytes.\n',encoding='utf-8')
        # Do not publish or claim listening quality merely from successful setup.
        out.rename(target)
    marker=ROOT/'assets/kokoro-build.json'
    if marker.is_symlink():raise RuntimeError('Refuse symlink readiness marker')
    marker.write_text('{"version":1}\n',encoding='utf-8')
    print('Runtime assets prepared:',sum(p.stat().st_size for p in target.iterdir()),'bytes. Listening/inference acceptance still required.')
def main():
    if sys.argv[1:]==['--compile']:
        compile_assets();return
    if sys.argv[1:]:raise SystemExit('Usage: python3 scripts/setup-kokoro.py')
    if sys.version_info[:2]!=(3,12):raise SystemExit('Use Python 3.12 (python3.12 scripts/setup-kokoro.py)')
    env=ROOT/'.kokoro-venv'
    if env.is_symlink():raise RuntimeError('Refuse symlink environment')
    run(sys.executable,'-m','venv',env)
    python=env/'bin/python'
    run(python,'-m','pip','install',*PINS)
    run(python,'-m','pip','check')
    run(python,__file__,'--compile')
if __name__=='__main__':main()
