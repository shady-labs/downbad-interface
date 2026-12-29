// Source layout rules that keep the codebase TypeScript-only and the UI layers independent.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import test from 'node:test';

const files = (root: string) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).map((path) =>
    path.split(sep).join('/'),
  );

test('source, scripts and tests contain no JavaScript files', () => {
  for (const root of ['src', 'scripts', 'tests']) {
    for (const file of files(root))
      assert.doesNotMatch(file, /\.[cm]?jsx?$/, root + '/' + file);
  }
});

test('UI source is TypeScript and shared modules have no feature dependencies', () => {
  const root = 'src';
  for (const file of files(root)) {
    if (file === 'index.ts' || file.startsWith('server/')) continue;
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(join(root, file), 'utf8');
    if (file.startsWith('shared/')) {
      assert.doesNotMatch(source, /['"]\.\.\/pages\//, file);
    }
    if (file !== 'shared/http.ts')
      assert.doesNotMatch(source, /\bfetch\s*\(/, file);
    assert.doesNotMatch(source, /from ['"](?:pg|@supabase\/[^'"]*)['"]/, file);
  }
});

test('the theme initializer can run as a classic script before hydration', () => {
  const source = readFileSync('public/assets/theme-init.js', 'utf8');
  assert.doesNotMatch(source, /\b(import|export)\b/);
});

test('standalone scripts load without shared app chunks', () => {
  for (const name of ['guide', 'analytics', 'delhi']) {
    assert.doesNotMatch(
      readFileSync(`public/assets/${name}.js`, 'utf8'),
      /\.\/chunks\//,
      name,
    );
  }
});

test('interactive product charts share the same inspection controls', () => {
  for (const file of [
    'pages/radar/RadarChart',
    'pages/status/Status',
    'pages/dashboard/monitors/MonitorAnalytics',
    'pages/dashboard/infrastructure/ServerMetrics',
  ]) {
    const source = readFileSync('src/' + file + '.tsx', 'utf8');
    assert.ok(source.includes('components/Chart'), file);
    assert.doesNotMatch(source, /<title>|onPointerMove=/);
  }
});

test('Tailwind output never redefines design tokens', () => {
  // A theme key named like a token (e.g. --radius-panel) emits `--x: var(--x)` at :root and blanks the token.
  // Tailwind's own --tw-* registrations are fine.
  const css = readFileSync('public/assets/tailwind.css', 'utf8');
  assert.doesNotMatch(css, /:root/);
});

test('Vercel deploys master and opted-in preview branches', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.deepEqual(config.git.deploymentEnabled, {
    '**': false,
    master: false,
    'preview/*': true,
  });
});
