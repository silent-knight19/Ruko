import { defineConfig } from 'vite';
import { existsSync } from 'node:fs';

const ready=['manifest.json','model_quantized.onnx','hf_alpha.bin','ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'].every(name=>existsSync(new URL('./public/kokoro/'+name,import.meta.url)));
export default defineConfig({
  define:{__KOKORO_READY__:JSON.stringify(ready)},
  worker:{format:'es'},
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
