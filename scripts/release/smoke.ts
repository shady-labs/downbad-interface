// Post-release check against a live deployment: RELEASE_ORIGIN=https://… node scripts/release/smoke.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const origin = process.env.RELEASE_ORIGIN;
if (
  !origin ||
  !origin.startsWith('https://') ||
  new URL(origin).origin !== origin
) {
  throw new Error(
    'Set RELEASE_ORIGIN to the exact HTTPS origin for this project',
  );
}
// The build's fingerprinted names; the deployment must serve these exact files.
const built: unknown = JSON.parse(readFileSync('./dist/assets.json', 'utf8'));
function asset(name: string): string {
  const file: unknown =
    typeof built === 'object' && built !== null
      ? Reflect.get(built, name)
      : undefined;
  if (typeof file !== 'string') throw new Error('No built asset ' + name);
  return file;
}
async function check(path: string, status: number): Promise<void> {
  const response = await fetch(origin + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, status, path + ' returned ' + response.status);
  if (path === '/admin') {
    const redirect = new URL(response.headers.get('location') ?? '', origin);
    assert.equal(redirect.pathname + redirect.search, '/app?admin-login');
  }
  if (path === '/health') {
    const health = (await response.json()) as { api: string; worker: string };
    assert.equal(health.api, 'online');
    assert.equal(health.worker, 'online');
  } else if (path.startsWith('/assets/')) {
    assert.equal(
      await response.text(),
      readFileSync('./public' + path, 'utf8'),
      'Unexpected asset at ' + path,
    );
  } else await response.body?.cancel();
}
for (let attempt = 1; ; attempt++) {
  try {
    for (const path of [
      '/health',
      '/app',
      '/demo',
      asset('main.js'),
      asset('app.css'),
      asset('theme.css'),
    ])
      await check(path, 200);
    await check('/admin', 302);
    await check('/admin/overview', 401);
    console.log('Web release checks passed.');
    break;
  } catch (error) {
    if (attempt >= 4) throw error;
    console.warn(error instanceof Error ? error.message : String(error));
    await wait(10000);
  }
}
