import assert from 'node:assert/strict';

const origin = process.env.RUKO_ORIGIN || 'http://localhost:3000';
assert.match(origin,/^http:\/\/localhost:\d{1,5}$/,'Smoke test accepts localhost only');
let html;
for (let attempt = 0; attempt < 30; attempt += 1) {
  try {
    const response = await fetch(origin, { signal: AbortSignal.timeout(2000) });
    if (response.ok) {
      assert.equal(response.headers.get('cross-origin-opener-policy'),'same-origin');
      assert.equal(response.headers.get('cross-origin-embedder-policy'),'require-corp');
      html = await response.text();
      break;
    }
  } catch {
    // Startup can take several seconds on a fresh runner.
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
assert.ok(html, 'Ruko did not respond at '+origin);
assert.match(html, /<title>Ruko — रुको<\/title>/);
assert.match(html, /<html lang="hi">/);
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]);
assert.ok(assets.some((path) => path.endsWith('.js')), 'Missing JS entry');
assert.ok(assets.some((path) => path.endsWith('.css')), 'Missing CSS entry');
for (const path of assets) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000) });
  assert.ok(response.ok, `Asset failed: ${path}`);
  const type = response.headers.get('content-type') ?? '';
  assert.match(type, path.endsWith('.css') ? /text\/css/ : /javascript/);
  const content = await response.text();
  assert.ok(content.length > 0, `Empty asset: ${path}`);
  if (path.endsWith('.js')) assert.ok(content.includes('संदिग्ध कॉल काटिए।'), 'Ruko safety shell missing from bundle');
}
const missing = await fetch(origin + '/assets/missing-test.js', { signal: AbortSignal.timeout(5000) });
assert.equal(missing.status, 404);
console.log('Ruko HTTP smoke passed: HTML, JS, CSS, safety marker and missing-asset status.');
