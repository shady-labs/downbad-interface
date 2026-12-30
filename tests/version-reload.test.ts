import assert from 'node:assert/strict';
import test from 'node:test';
import { importBundle } from './helpers.ts';

const { reloadForNewVersion } = await importBundle<
  typeof import('../src/components/ErrorBoundary.tsx')
>("export { reloadForNewVersion } from './src/components/ErrorBoundary.tsx'", {
  external: true,
});

test('a tab reloads once for a chunk a deploy removed, never in a loop', (t) => {
  const stored = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
  });
  t.after(() => Reflect.deleteProperty(globalThis, 'sessionStorage'));
  let now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  const missing = (message: string) => new TypeError(message);

  assert.equal(reloadForNewVersion(new Error('render failed')), false);
  assert.equal(reloadForNewVersion(missing('Failed to fetch')), false);
  // Chrome, then Safari and Firefox wording for a missing lazy chunk.
  assert.equal(
    reloadForNewVersion(
      missing(
        'Failed to fetch dynamically imported module: /assets/chunks/a.js',
      ),
    ),
    true,
  );
  now += 5000;
  assert.equal(
    reloadForNewVersion(missing('Importing a module script failed.')),
    false,
  );
  now += 30000;
  assert.equal(
    reloadForNewVersion(missing('error loading dynamically imported module')),
    true,
  );
});
