import assert from 'node:assert/strict';
import test from 'node:test';
import type { BeforeSend } from '@vercel/analytics';
import { appHtml, helpHtml, homeHtml, statusHtml } from '#render';
import { setEnv, built } from './helpers.ts';

test('only production marketing and guide pages load the analytics module once', (t) => {
  const pages = () => [
    homeHtml(),
    homeHtml('/radar'),
    homeHtml('/radar/sample'),
    helpHtml('docs'),
    helpHtml('changelog'),
  ];
  const loader =
    /<script type="module" src="\/assets\/analytics-[A-Z0-9]{8}\.js"/g;
  setEnv(t, 'VERCEL_ENV', undefined);
  for (const html of pages()) assert.doesNotMatch(html, loader);
  for (const env of ['development', 'preview']) {
    process.env.VERCEL_ENV = env;
    for (const html of pages()) assert.doesNotMatch(html, loader);
  }
  process.env.VERCEL_ENV = 'production';
  for (const html of pages()) assert.equal(html.match(loader)?.length, 1);
  for (const page of [
    'admin',
    'visit',
    'workspace',
    'connect',
    'demo',
  ] as const) {
    assert.doesNotMatch(appHtml(page), loader);
  }
  assert.doesNotMatch(
    statusHtml(
      {
        title: 'Example',
        updatedAt: new Date().toISOString(),
        theme: 'light',
        components: [],
        incidents: [],
      },
      'sample',
    ),
    loader,
  );
});

test('built browser entry starts the SDK and sends only allowlisted public page URLs', async (t) => {
  const scripts: string[] = [];
  const calls: [string, BeforeSend][] = [];
  const origin = 'https://pninefive.xyz';
  const location = { href: origin };
  const document = {
    head: {
      querySelector: () => null,
      appendChild: (script: HTMLScriptElement) => scripts.push(script.src),
    },
    createElement: () => ({ dataset: {} }),
  };
  Object.assign(globalThis, { window: { location, vaq: calls }, document });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  let serial = 0;
  const load = async (href: string) => {
    location.href = href;
    await import(
      new URL(
        '../public' + built('analytics.js') + '?case=' + ++serial,
        import.meta.url,
      ).href
    );
  };
  const excluded = [
    '/app?login',
    '/app#verify-email=example',
    '/admin',
    '/admin/workspace/sample',
    '/connect',
    '/demo',
    '/status/sample',
    '/docs/private',
  ]
    .map((path) => origin + path)
    .concat(
      'https://preview.vercel.app/',
      'https://overline-pilot.vercel.app/',
      'https://pninefive.xyz.invalid/docs',
    );
  for (const href of excluded) await load(href);
  assert.deepEqual(scripts, []);
  await load(origin + '/docs?campaign=sample#example');
  assert.deepEqual(scripts, ['/_vercel/insights/script.js']);
  const [name, filter] = calls[0]!;
  assert.equal(name, 'beforeSend');
  for (const path of ['/', '/docs', '/radar', '/changelog', '/radar/example']) {
    const url = origin + path + '?private=sample#example';
    assert.deepEqual(filter({ type: 'pageview', url }), {
      type: 'pageview',
      url: origin + (path === '/radar/example' ? '/radar' : path),
    });
  }
  for (const url of [...excluded, 'invalid'])
    assert.equal(filter({ type: 'pageview', url }), null);
  assert.equal(filter({ type: 'event', url: origin }), null);
});
