// Build first. All data and OAuth responses are synthetic, no external traffic.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createSite } from '../../src/server/site.ts';
import type { GitHubJob, GitHubRepo } from '../../src/shared/contracts.ts';

const moduleName: string = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(moduleName);
const site = createSite('http://127.0.0.1:1', undefined, '').listen(
  0,
  '127.0.0.1',
);
await once(site, 'listening');
const address = site.address();
assert.ok(address && typeof address !== 'string');
const origin = 'http://127.0.0.1:' + address.port;
const workspace = { slug: 'lab', name: 'Orbit Labs' };
const session = {
  user: { name: 'Test user' },
  workspace,
  workspaces: [workspace],
};
const target = 'https://shop.example.com/api/health';
const state = 'a'.repeat(43);
type Route = {
  request(): {
    url(): string;
    method(): string;
    headers(): Record<string, string>;
    postDataJSON(): Record<string, unknown>;
  };
  fulfill(reply: { status?: number; json: unknown }): Promise<void>;
  abort(): Promise<void>;
  continue(): Promise<void>;
};

let closeBrowser: (() => Promise<void>) | null = null;
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  closeBrowser = () => browser.close();
  for (const theme of ['light', 'graphite'])
    for (const [width, scale] of [
      [1366, 100],
      [390, 100],
      [320, 200],
    ] as const) {
      const touch = width < 500;
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        reducedMotion: width === 1366 ? 'no-preference' : 'reduce',
        hasTouch: touch,
      });
      page.setDefaultTimeout(4000);
      const auto = width === 1366;
      if (auto) await page.clock.install();
      await page.addInitScript(
        ({ theme, scale }: { theme: string; scale: number }) => {
          localStorage.setItem('overline.theme', theme);
          document.addEventListener(
            'DOMContentLoaded',
            () => (document.documentElement.style.fontSize = scale + '%'),
          );
        },
        { theme, scale },
      );
      const errors: string[] = [];
      page.on('pageerror', (error: Error) => errors.push(error.message));
      const jobs: GitHubJob[] = [];
      let directPolls = 0;
      let connected = false,
        callbacks = 0,
        commits = 0,
        mode = 'normal';
      const repo: GitHubRepo = {
        id: 12,
        installation: 2,
        name: 'orbit-labs/platform',
        branch: 'main',
        private: true,
        language: 'TypeScript',
        write: true,
        jobs,
      };
      await page.route('**/*', (route: Route) => {
        const req = route.request(),
          url = new URL(req.url());
        if (url.origin !== origin) {
          errors.push('external navigation');
          return route.abort();
        }
        const reply = (json: unknown, status = 200) =>
          route.fulfill({ json, status });
        if (url.pathname === '/app/auth/session') return reply(session);
        if (url.pathname === '/app/api/github') {
          assert.equal(req.method(), 'POST');
          assert.equal(req.headers()['x-downbad-workspace'], workspace.slug);
          const data = req.postDataJSON();
          const job = jobs.at(-1);
          const status = () =>
            reply({
              connected,
              enabled: mode !== 'disabled',
              manage: 'https://github.com/apps/fixture/installations/new',
              jobs: [],
            });
          switch (data.action) {
            case 'callback':
              callbacks++;
              assert.deepEqual(data, {
                action: 'callback',
                code: 'fixture',
                state,
              });
              connected = true;
              return status();
            case 'status':
              return status();
            case 'accounts':
              return reply({
                installation: 0,
                accounts:
                  mode === 'waiting'
                    ? []
                    : [
                        { login: 'example', installation: 1 },
                        { login: 'orbit-labs', installation: 2 },
                      ],
              });
            case 'repos':
              if (mode === 'revoked')
                return reply(
                  { kind: 'access', error: 'internal details' },
                  422,
                );
              if (mode === 'rate')
                return reply({ kind: 'rate', error: 'internal details' }, 422);
              return reply({
                repos:
                  data.installation === 1
                    ? []
                    : [
                        {
                          ...repo,
                          id: 31,
                          name: 'orbit-labs/orders-api',
                          language: 'Go',
                          write: false,
                          jobs: [],
                        },
                        repo,
                      ],
              });
            case 'discover':
              assert.equal(data.repo, 12);
              return reply({
                repo,
                sha: (mode === 'changed' ? 'abcdabcd' : 'abbacdef').repeat(5),
                suggestions: {
                  'apps/shop':
                    commits === 0
                      ? [
                          {
                            origin: new URL(target).origin,
                            source: 'package',
                          },
                        ]
                      : [
                          {
                            origin: 'https://other.example.com',
                            source: 'package',
                          },
                          {
                            origin: new URL(target).origin,
                            source: 'package',
                          },
                        ],
                },
                services: [
                  {
                    root: 'apps/shop',
                    framework: 'Next.js',
                    route: '/api/health',
                    kind: 'pr',
                  },
                  {
                    root: 'apps/api',
                    framework: 'Next.js',
                    route: '/health',
                    kind: 'existing',
                  },
                ],
              });
            case 'plan':
              assert.equal(data.target, target);
              assert.equal(data.branch, repo.branch);
              assert.equal(data.name, repo.name);
              assert.equal(data.root, 'apps/shop');
              return reply({
                id: 'plan',
                kind: 'pr',
                target,
                interval: 120,
                region: 'iad1',
                alerts: 1,
                diff: 'diff --git a/apps/shop/app/api/health/route.js b/apps/shop/app/api/health/route.js\n+export function GET() { return Response.json({ ok: true }) }',
              });
            case 'commit':
              assert.equal(data.id, 'plan');
              commits++;
              jobs.unshift({
                id: 'job',
                repo: 12,
                state: commits === 1 ? 'opening' : 'review',
                root: 'apps/shop',
                target,
                updated: Date.UTC(2026, 11, 1),
                pr: 'https://github.com/orbit-labs/platform/pull/12',
              });
              return reply(jobs[0]);
            case 'cancel':
              assert.ok(job);
              jobs.length = 0;
              return reply({ ...job, state: 'cancelled' });
            case 'refresh':
              assert.ok(job);
              if (job.id === 'direct') {
                directPolls++;
                assert.equal(data.id, 'direct');
                if (directPolls === 1)
                  return reply({ kind: 'unavailable' }, 503);
                if (directPolls === 2)
                  return reply({ ...job, updated: job.updated + 10000 });
                return reply({
                  ...job,
                  state: 'ready',
                  result: {
                    time: job.updated + 15000,
                    status: 'Operational',
                    code: 200,
                    region: 'iad1',
                  },
                });
              }
              if (auto && commits === 2) {
                if (job.state === 'review') job.state = 'deployment';
                else if (job.state === 'deployment') job.state = 'manual';
                else if (job.state === 'manual') {
                  job.state = 'checking';
                  job.monitor = 'uptime';
                } else if (job.state === 'checking') {
                  job.state = 'ready';
                  job.result = {
                    time: job.updated,
                    status: 'Operational',
                    code: 200,
                    region: 'iad1',
                  };
                } else errors.push('unexpected refresh');
              } else job.state = job.state === 'opening' ? 'review' : 'failed';
              return reply(job);
            case 'retry':
              assert.ok(job);
              assert.equal(job.state, 'failed');
              job.state = 'manual';
              return reply(job);
            case 'verify':
              assert.ok(job);
              job.state = 'ready';
              job.monitor = 'uptime';
              job.result = {
                time: job.updated,
                status: 'Failed',
                code: 503,
                region: 'iad1',
              };
              return reply(job);
            case 'disconnect':
              connected = false;
              return status();
            default:
              errors.push('unknown action');
              return route.abort();
          }
        }
        if (req.method() !== 'GET') {
          errors.push('unexpected mutation');
          return route.abort();
        }
        if (url.pathname.startsWith('/app/api/'))
          return reply({ items: [], plans: [], monitorLimit: 50 });
        if (url.pathname === '/v1/radar') return route.abort();
        return route.continue();
      });
      const section = page.getByRole('region', { name: 'GitHub setup' });
      const action = async (name: string | RegExp) => {
        const el = section.getByText(name, { exact: true }).first();
        if (touch) await el.tap();
        else await el.press('Enter');
      };
      const widthCheck = async (name: string) => {
        await page.evaluate(() => document.fonts.ready);
        const over = await section.evaluate((section: HTMLElement) =>
          [section, ...section.querySelectorAll<HTMLElement>('*')]
            .filter(
              (el) =>
                el.clientWidth > 0 &&
                el.scrollWidth > el.clientWidth + 2 &&
                !el.matches('input,select'),
            )
            .map((el) => el.tagName + ' ' + el.className),
        );
        assert.deepEqual(
          over,
          [],
          name + ' ' + width + ' ' + JSON.stringify(over),
        );
        assert.equal(
          await page.evaluate(() => document.body.scrollWidth > innerWidth + 1),
          false,
        );
        if (
          process.env.GITHUB_CAPTURES &&
          [
            'connect',
            'picker',
            'services',
            'target',
            'review',
            'progress',
            'result',
            'disconnect',
          ].includes(name) &&
          scale === 100
        ) {
          await section.screenshot({
            path:
              process.env.GITHUB_CAPTURES +
              '/' +
              name +
              '-' +
              theme +
              '-' +
              width +
              '.png',
          });
        }
      };
      await page.goto(origin + '/app');
      await page
        .getByRole('link', { name: /Import from GitHub/ })
        .press('Enter');
      await section.getByText('Connect GitHub').waitFor();
      await widthCheck('connect');
      await action('Enter a URL instead');
      await page.getByLabel('Website URL').waitFor();
      await page.goto(origin + '/app?error=denied&state=' + state);
      await page.getByText(/connection didn’t finish/).waitFor();
      assert.equal(new URL(page.url()).search, '');
      await page.goto(origin + '/app?code=fixture&state=' + state);
      await section.getByText(/No repositories granted/).waitFor();
      assert.equal(new URL(page.url()).search, '');
      assert.equal(callbacks, 1);
      const account = section.getByLabel('GitHub account');
      if (touch) await account.selectOption('2');
      else {
        await account.focus();
        await account.selectOption('2');
      }
      await section.getByText(repo.name).waitFor();
      await widthCheck('picker');
      const search = section.getByLabel('Search repositories');
      await search.fill('missing');
      await section.getByText(/No matching repositories/).waitFor();
      await search.fill('platform');
      await action('Monitor');
      await action('← Back');
      await section.getByText(repo.name).waitFor();
      assert.equal(await search.inputValue(), 'platform');
      await page.waitForFunction(
        () => document.activeElement?.id === 'repo-12',
      );
      if (auto) {
        await action('Monitor');
        await action('Select apps/api');
        await section.getByLabel('Public production URL').waitFor();
        mode = 'changed';
        await page.goBack();
        await section.getByText(/The service changed/).waitFor();
        await section.getByText(repo.name).waitFor();
        assert.equal(await section.getByText('Open setup PR').count(), 0);
        mode = 'normal';
      }
      for (let i = 0; i < 2; i++) {
        await action('Monitor');
        await section.getByText('Select apps/api').waitFor();
        await widthCheck('services');
        const field = section.getByLabel('Public production URL');
        if (i === 0) {
          await action('Select apps/api');
          assert.equal(await field.inputValue(), '');
          await field.fill('https://shop-git-feature-orbit.vercel.app');
          await section
            .getByText('Use your permanent production domain here.')
            .waitFor();
          await page.goBack();
          await section
            .getByText('Choose a service', { exact: true })
            .waitFor();
          assert.equal(new URL(page.url()).hash, '#monitors?github');
          assert.doesNotMatch(
            await page.evaluate(() => JSON.stringify(history.state)),
            /shop-git|apps\/api/,
          );
          await action('Select apps/shop');
          await section.getByText(target, { exact: true }).waitFor();
          await widthCheck('target');
          if (width === 320) {
            await action('Edit');
            assert.equal(await field.inputValue(), new URL(target).origin);
            await field.fill('https://edit.example.com');
            await section
              .getByText('https://edit.example.com/api/health')
              .waitFor();
            await field.fill(target);
          }
        } else {
          await action('Select apps/shop');
          const domains = section.getByLabel('Production domain');
          assert.equal(await domains.inputValue(), '');
          assert.equal(
            await section
              .getByText('Review setup', { exact: true })
              .isDisabled(),
            true,
          );
          await widthCheck('choices');
          if (width === 390) {
            await domains.selectOption('custom');
            await field.fill(new URL(target).origin);
          } else await domains.selectOption(new URL(target).origin);
        }
        await section.getByText(target, { exact: true }).waitFor();
        await action('Review setup');
        await section.getByText('Open setup PR').waitFor();
        await widthCheck('review');
        await action('Open setup PR');
        await section
          .getByText('Waiting for review')
          .waitFor({ timeout: 9000 });
        const bar = section.getByRole('progressbar', {
          name: 'Setup milestones',
        });
        assert.equal(
          await bar.getAttribute('aria-valuetext'),
          'Step 2 of 5 · Waiting for review',
        );
        assert.equal(await bar.getAttribute('aria-valuenow'), '1');
        const stripes = bar.locator('.setup-stripes');
        assert.equal(await stripes.count(), 1);
        assert.equal(
          await section.getByText(/Refresh progress|Resume updates/).count(),
          0,
        );
        assert.equal(
          await stripes.evaluate(
            (node: HTMLElement) => getComputedStyle(node).animationName,
          ),
          auto ? 'setup-advance' : 'none',
        );
        await widthCheck('progress');
        await action('← Back');
        await action('Resume setup');
        if (i === 0) {
          await action('Cancel setup');
          await action('Confirm cancellation');
          await section.getByText('Setup cancelled').waitFor();
          assert.equal(await bar.count(), 0);
          await action('Choose repository');
        }
      }
      if (auto) {
        for (const [delay, label] of [
          [61000, 'Waiting for production deployment'],
          [21000, 'Confirm production deployment'],
          [61000, 'Checking endpoint'],
          [5100, 'Operational · HTTP 200'],
        ] as const) {
          await page.clock.fastForward(delay);
          await section.getByText(label, { exact: true }).waitFor();
        }
        await page.clock.fastForward(61000);
      } else {
        // A returning mobile user gets a fresh result without a button.
        await section
          .getByText('Waiting for review', { exact: true })
          .waitFor();
        await page.evaluate(() =>
          document.dispatchEvent(new Event('visibilitychange')),
        );
        await section.getByText('Setup stopped').waitFor();
        assert.equal(
          await section.getByRole('progressbar').getAttribute('aria-valuetext'),
          'Step 3 of 5 · Setup stopped',
        );
        await widthCheck('stopped');
        await action('← Back');
        await action('View stopped setup');
        await action('Retry after redeploy');
        await action('Verify live endpoint');
      }
      const reading = auto ? /Operational · HTTP 200/ : /Failed · HTTP 503/;
      await section.getByText(reading).waitFor();
      assert.equal(
        await section.getByRole('progressbar').getAttribute('aria-valuenow'),
        '5',
      );
      await widthCheck('result');
      await action('← Back');
      await section.getByText(/View monitor · apps\/shop/).waitFor();
      await action('View first result · apps/shop');
      await section.getByText(reading).waitFor();
      await action('← Back');
      await section.getByText(/View monitor · apps\/shop/).waitFor();
      if (auto) {
        // A resumed existing endpoint has no PR and must finish without a click.
        jobs.splice(0, jobs.length, {
          id: 'direct',
          repo: 12,
          state: 'checking',
          monitor: 'direct-monitor',
          root: '.',
          target,
          updated: Date.UTC(2026, 11, 1),
        });
        await page.reload();
        await account.selectOption('2');
        await action('Resume setup');
        const bar = section.getByRole('progressbar');
        await section.getByText('Checking endpoint', { exact: true }).waitFor();
        assert.equal(await bar.getAttribute('aria-valuemax'), '2');
        assert.equal(await bar.getAttribute('aria-valuenow'), '0');
        const visible = async (show: boolean) =>
          page.evaluate((value: boolean) => {
            Object.defineProperty(document, 'hidden', {
              configurable: true,
              value: !value,
            });
            document.dispatchEvent(new Event('visibilitychange'));
          }, show);
        await visible(false);
        await page.clock.fastForward(30000);
        assert.equal(directPolls, 0);
        await visible(true);
        await section
          .getByText(/Reconnecting to setup/)
          .waitFor({ timeout: 2000 });
        assert.equal(directPolls, 1);
        await page.clock.fastForward(10100);
        await section
          .getByText(/Reconnecting to setup/)
          .waitFor({ state: 'hidden' });
        assert.equal(directPolls, 2);
        await page.clock.fastForward(5100);
        await section
          .getByText('Operational · HTTP 200', { exact: true })
          .waitFor();
        assert.equal(await bar.getAttribute('aria-valuenow'), '2');
        assert.equal(await bar.locator('.setup-stripes').count(), 0);
        await page.clock.fastForward(61000);
        assert.equal(directPolls, 3);
        await page.evaluate(() => Reflect.deleteProperty(document, 'hidden'));
        await action('← Back');
        await section.getByText(repo.name).waitFor();
      }
      mode = 'rate';
      await action('Refresh');
      await section.getByText(/request limit/).waitFor();
      assert.doesNotMatch(
        await section.innerText(),
        /internal details|platform/,
      );
      mode = 'revoked';
      await action('Refresh');
      await section.getByText(/GitHub access changed/).waitFor();
      assert.doesNotMatch(
        await section.innerText(),
        /internal details|platform/,
      );
      mode = 'waiting';
      await action('Refresh');
      await section.getByText(/Waiting for organization approval/).waitFor();
      assert.equal(
        await section
          .getByRole('link', { name: /Install GitHub App/ })
          .getAttribute('href'),
        'https://github.com/apps/fixture/installations/new',
      );
      await action('Disconnect GitHub');
      await section.getByText(/paused in Monitors/).waitFor();
      await widthCheck('disconnect');
      await action('Confirm disconnect');
      await section.getByText('Connect GitHub').waitFor();
      assert.equal(commits, 2);
      assert.equal(callbacks, 1);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(theme, width, scale + '% passed');
    }
} finally {
  site.closeAllConnections();
  site.close();
  await closeBrowser?.();
}
