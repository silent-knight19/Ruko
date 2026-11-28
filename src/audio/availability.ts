/// <reference types="vite/client" />
// Generated only after explicit local model preparation. No startup fetch.
// If the public assets are later removed, the worker still fails closed.
const files=import.meta.glob<string>('../../assets/kokoro-build.json',{eager:true,query:'?raw',import:'default'});
export const kokoroAssetsReady=Boolean(files['../../assets/kokoro-build.json']);
