// Pinned published metadata; NOT proof that these files have been downloaded.
export const KOKORO_REPOSITORY='onnx-community/Kokoro-82M-v1.0-ONNX';
export const KOKORO_REVISION='468588286ebb2dd77c25b9771e5d165896538cce';
export const KOKORO_ASSETS=[
  {path:'onnx/model_quantized.onnx',sha256:'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',maxBytes:100*1024*1024},
  {path:'voices/hf_alpha.bin',sha256:'040be6a4425411cc01fda5fd06693c76bfa78572632852bc8cda9c99232ffb56',maxBytes:1024*1024},
  {path:'voices/hf_beta.bin',sha256:'cd83ae0bb9b2e4e4fb92b4973bd8d1822ca0036d3c498bf4fc89aa8e33917cc7',maxBytes:1024*1024},
] as const;
export const KOKORO_SAMPLE_RATE=24000;
export const KOKORO_MAX_SAMPLES=KOKORO_SAMPLE_RATE*30;
export const KOKORO_MAX_TOKENS=510;
export const KOKORO_STYLE_DIM=256;
