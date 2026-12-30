// Run after npm run build with optional Playwright and Chrome. All API replies are synthetic.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { machinePrompt } from '../../src/shared/machine.ts';
import { createSite } from '../../src/server/site.ts';

const playwright: string = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwright);
const site = createSite('http://127.0.0.1:1', undefined, '').listen(
  0,
  '127.0.0.1',
);
await once(site, 'listening');
const address = site.address();
assert.ok(address && typeof address !== 'string');
const origin = 'http://127.0.0.1:' + address.port;
const workspace = { slug: 'lab', name: 'Test lab' };
const session = {
  user: { name: 'Test user' },
  workspace,
  workspaces: [workspace],
};
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const theme of ['light', 'graphite'])
      for (const [width, scale] of [
        [1366, 100],
        [390, 100],
        [320, 100],
        [320, 200],
      ] as const) {
        const page = await browser.newPage({
          viewport: { width, height: 820 },
          reducedMotion: 'reduce',
          hasTouch: width <= 390,
        });
        page.setDefaultTimeout(5000);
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
        const capture = async (name: string, selector: string) => {
          if (
            !process.env.MONITORING_SCREENSHOTS ||
            scale !== 100 ||
            width === 320
          )
            return;
          await page.locator(selector).screenshot({
            path:
              process.env.MONITORING_SCREENSHOTS +
              '/' +
              name +
              '-' +
              theme +
              '-' +
              width +
              '.png',
          });
        };
        const unexpected: string[] = [];
        await page.route(
          '**/*',
          (route: {
            request(): { url(): string; method(): string };
            fulfill(reply: { json: unknown }): Promise<void>;
            abort(): Promise<void>;
            continue(): Promise<void>;
          }) => {
            const req = route.request(),
              url = new URL(req.url());
            if (url.origin !== origin || req.method() !== 'GET') {
              unexpected.push(req.method());
              return route.abort();
            }
            if (url.pathname === '/app/auth/session')
              return route.fulfill({ json: session });
            if (url.pathname.startsWith('/app/api/'))
              return route.fulfill({
                json: { items: [], plans: [], monitorLimit: 50 },
              });
            if (url.pathname === '/v1/radar') return route.abort();
            return route.continue();
          },
        );
        const button = (name: string | RegExp) =>
          page.getByRole('button', { name, exact: true });
        const checkWidth = async () => {
          await page.evaluate(() => document.fonts.ready);
          const overflow = await page.evaluate(() => {
            const main = document.querySelector('main')!;
            return Math.max(
              document.body.scrollWidth - innerWidth,
              main.scrollWidth - main.clientWidth,
              innerWidth <= 960 ? innerWidth - main.clientWidth : 0,
            );
          });
          assert.ok(
            overflow <= 1,
            theme +
              ' ' +
              width +
              'x' +
              scale +
              ' layout gap or overflow ' +
              overflow,
          );
        };
        await page.goto(origin + '/#ai');
        await page.waitForSelector('#ai button:enabled');
        const setup = page.locator('#ai');
        const links = setup.getByRole('link');
        assert.deepEqual(
          await links.evaluateAll((nodes: HTMLAnchorElement[]) =>
            nodes.map((node) => node.getAttribute('href')),
          ),
          [
            '/app#monitors?new=1',
            '/app#infrastructure',
            '/app#monitors?github',
          ],
        );
        await checkWidth();
        await capture('setup', '#ai');
        // Use an isolated clipboard stub. Never read or write the host clipboard.
        await page.evaluate(() =>
          Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
              writeText: async (value: string) => {
                document.body.dataset.copied = value;
              },
            },
          }),
        );
        await button('AI assistant').press('Enter');
        const prompts = setup.getByRole('button', { name: /^Copy prompt for/ });
        assert.equal(await prompts.count(), 3);
        for (let i = 0; i < 3; i++) {
          await prompts.nth(i).press('Enter');
          const copied = await page.locator('body').getAttribute('data-copied');
          assert.ok(
            copied && copied.includes('https://pninefive.xyz/get-started.md'),
          );
          assert.ok((await prompts.nth(i).innerText()).includes(copied));
          if (i === 1)
            assert.ok(
              copied.startsWith(machinePrompt) &&
                copied.includes('Ask which machine'),
            );
        }
        await checkWidth();
        await page.evaluate(() =>
          Object.defineProperty(navigator, 'clipboard', { value: undefined }),
        );
        await prompts.nth(1).press('Enter');
        assert.ok(
          (await setup.locator('code').innerText()).startsWith(machinePrompt),
        );
        await button('Dashboard').press('Enter');
        assert.equal(await setup.locator('code').count(), 0);
        const link = setup.locator('a[href="/app#infrastructure"]');
        await link.press('Enter');
        await button('Add server').first().press('Enter');
        await button(/^This computer/)
          .first()
          .press('Enter');
        await button('Install manually').press('Enter');
        await button(/^Windows/).press('Enter');
        await page.getByLabel('Server name').fill('test-windows');
        await button('Get install command').waitFor();
        // Stop before generating a command. Never create a server or handle a secret.
        await page.keyboard.press('Escape');
        await page.goto(origin + '/demo#monitors');
        await page
          .getByText('Production API', { exact: true })
          .first()
          .press('Enter');
        await page.getByText('HTTP timings', { exact: true }).press('Enter');
        await page.getByText('First byte from start').waitFor();
        await checkWidth();
        await page.goto(origin + '/demo#infrastructure');
        await page
          .getByText(/Last agent report/)
          .first()
          .waitFor();
        await checkWidth();
        if (width <= 390) {
          const menu = button('Menu');
          await menu.tap();
          for (const name of [
            'Add monitoring',
            'Quick actions',
            'Workspace & account',
          ]) {
            const opener = button(name);
            await opener.press('Enter');
            const dialog = page.getByRole('dialog');
            await dialog.waitFor();
            await page.keyboard.press('Escape');
            await dialog.waitFor({ state: 'detached' });
            assert.equal(await menu.getAttribute('aria-expanded'), 'true');
            assert.equal(
              await opener.evaluate(
                (el: HTMLElement) => el === document.activeElement,
              ),
              true,
            );
          }
          await page.keyboard.press('Escape');
          assert.equal(await menu.getAttribute('aria-expanded'), 'false');
          assert.equal(
            await menu.evaluate(
              (el: HTMLElement) => el === document.activeElement,
            ),
            true,
          );
        }
        const interfaces = page.locator('details').filter({
          has: page.getByText('Network interfaces', { exact: true }),
        });
        await interfaces.locator('summary').press('Enter');
        await interfaces.getByText('Slot 2', { exact: true }).waitFor();
        const traffic = await interfaces.innerText();
        assert.match(
          traffic,
          /Slot 1[\s\S]*25 Mbit\/s capacity[\s\S]*% used[\s\S]*% used[\s\S]*Slot 2[\s\S]*Capacity unknown/,
        );
        assert.doesNotMatch(traffic.split('Slot 2')[1], /% used/);
        await checkWidth();
        assert.equal(
          await interfaces.evaluate(
            (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1,
          ),
          false,
        );
        await capture(
          'interfaces',
          '.service-stack:has(summary:has-text("Network interfaces"))',
        );
        await interfaces.locator('summary').press('Enter');
        const cpu = page.getByRole('slider', { name: /CPU/ }).first();
        await cpu.press('Home');
        const first = await cpu.getAttribute('aria-valuetext');
        await cpu.press('ArrowRight');
        assert.notEqual(
          (await cpu.getAttribute('aria-valuetext')).split(', CPU')[0],
          first.split(', CPU')[0],
        );
        await cpu.press('Escape');
        // The quick-action command must survive hash navigation exactly once.
        await page.keyboard.press('Control+k');
        const quick = page.getByRole('dialog', { name: 'Quick actions' });
        await quick.getByLabel('Find a section').fill('Create alert');
        await quick.getByRole('link', { name: /^Create alert/ }).press('Enter');
        await page
          .getByRole('heading', { name: 'Create alert', exact: true })
          .waitFor();
        await page.getByRole('combobox', { name: 'Source' }).press('ArrowDown');
        await page
          .getByRole('option', { name: 'All monitors', exact: true })
          .click();
        await button('Email').press('Enter');
        await page.getByLabel('team@example.org', { exact: true }).check();
        await page
          .getByLabel('Rule name', { exact: true })
          .fill('Synthetic flow alert');
        await button('Save email alert').press('Enter');
        const receipt = page.locator('.rule-saved');
        await receipt.waitFor();
        assert.match(
          await receipt.innerText(),
          /All monitors.*team@example\.org/,
        );
        assert.equal(
          await page
            .getByRole('table', { name: 'Email alerts', exact: true })
            .getByRole('row')
            .filter({ hasText: 'Synthetic flow alert' })
            .count(),
          1,
        );
        assert.equal(
          await page.getByRole('dialog', { name: 'Quick actions' }).count(),
          0,
        );
        await checkWidth();
        // This uses the local demo model; no verification or alert leaves the browser.
        await page.goto(origin + '/demo#developers?cli');
        await page
          .getByRole('heading', { name: '2 · Verify and connect', exact: true })
          .waitFor();
        assert.ok(await page.locator('pre code').count());
        await page.close();
        assert.deepEqual(unexpected, []);
        console.log(theme, width, scale + '% passed');
      }
  } finally {
    await browser.close();
  }
} finally {
  site.close();
  site.closeAllConnections();
}
