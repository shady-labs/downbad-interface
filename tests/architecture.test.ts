// Source layout rules that keep the codebase TypeScript-only and the UI layers independent.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import test from 'node:test';

const files = (root: string) => readdirSync(root, {recursive: true, encoding: 'utf8'}).map(path => path.split(sep).join('/'));

test('source, scripts and tests contain no JavaScript files', () => {
  for (const root of ['src', 'scripts', 'tests']) {
    for (const file of files(root)) assert.doesNotMatch(file, /\.[cm]?jsx?$/, root + '/' + file);
  }
});

test('UI source is TypeScript and shared modules have no feature dependencies', () => {
  const root = 'src/ui';
  for (const file of files(root)) {
    assert.doesNotMatch(file, /\.[cm]?jsx?$/, file);
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(join(root, file), 'utf8');
    if (file.startsWith('shared/')) {
      assert.doesNotMatch(source, /['"]\.\.\/(admin|workspace|pages)\//, file);
    }
    if (file !== 'shared/http.ts') assert.doesNotMatch(source, /\bfetch\s*\(/, file);
    assert.doesNotMatch(source, /from ['"](?:pg|@supabase\/[^'"]*)['"]/, file);
  }
});

test('the theme initializer can run as a classic script before hydration', () => {
  const source = readFileSync('public/assets/theme-init.js','utf8');
  assert.doesNotMatch(source, /\b(import|export)\b/);
});

test('interactive product charts share the same inspection controls', () => {
  for (const file of ['pages/radar/RadarChart','pages/Status','workspace/monitors/MonitorAnalytics','workspace/infrastructure/ServerMetrics']) {
    const source = readFileSync('src/ui/'+file+'.tsx','utf8');
    assert.ok(source.includes('shared/charts/Chart'),file);
    assert.doesNotMatch(source, /<title>|onPointerMove=/);
  }
});

test('Tailwind output only adds utilities, never tokens or global resets', () => {
  const css = readFileSync('public/assets/tailwind.css', 'utf8');
  // A theme key named like a token emits `--x: var(--x)` at :root and blanks the token.
  assert.doesNotMatch(css, /:root/);
  // Stray words such as "transform" register --tw-* properties and a universal reset.
  assert.doesNotMatch(css, /@property|@layer/);
});
