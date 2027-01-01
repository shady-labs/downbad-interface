// Express routes: server-rendered pages, static assets, installers and the API gateway.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler, type Express } from 'express';
// `#render` is the esbuild output of src/entries/render.tsx (see package.json "imports").
import {
  appHtml,
  communityProbesHtml,
  recoveryHtml,
  delhiHtml,
  delhiPilotHtml,
  helpHtml,
  homeHtml,
  statusHtml,
  widgetHtml,
  type StatusSnapshot,
} from '#render';
import { apiOrigin, gateway, type Forward } from './apiGateway.ts';
import { publicOrigin, passkeyOrigin } from '../shared/brand.ts';
import release from '../shared/agent-release.json' with { type: 'json' };
import { statusHost } from './publicStatus.ts';
import { guides } from '../landing/docs/guides.ts';
import { frameAncestors, parseWidgetSnapshot } from '../shared/widget.ts';

const assets = fileURLToPath(new URL('../../public/assets/', import.meta.url));
const installer = (name: string) =>
  readFileSync(new URL('./installers/' + name, import.meta.url), 'utf8');
const machineInstallers: [path: string, script: string][] = [
  ['/enroll.sh', installer('machine.sh')],
  ['/enroll.ps1', installer('machine.ps1')],
];

// Static pages render once at startup.
const home = homeHtml();
const delhi = delhiHtml();
const delhiPilot = delhiPilotHtml();
const communityLanding = communityProbesHtml(true);
const communitySetup = communityProbesHtml(false);
const docs = helpHtml('docs');
const machineGuides = guides(docs);
const changelog = helpHtml('changelog');
const demo = appHtml('demo');
const admin = appHtml('admin');
const visit = appHtml('visit');
const policy =
  "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'";

const noPreviewApi: Forward = async (_req, res) => {
  res.status(503).json({ error: 'No preview API configured' });
};

export function createSite(
  api = process.env.OVERLINE_API_ORIGIN,
  app: Express = express(),
  configuredOrigin = process.env.OVERLINE_APP_ORIGIN,
): Express {
  const appOrigin = configuredOrigin ? apiOrigin(configuredOrigin) : null;
  const workspace = appHtml('workspace', appOrigin ?? undefined);
  const canonical = appHtml('workspace', publicOrigin);
  const primary = (host?: string) =>
    appOrigin === passkeyOrigin &&
    host === new URL(publicOrigin).host &&
    process.env.VERCEL_ENV === 'production';
  const forward =
    !api && process.env.VERCEL_ENV === 'preview'
      ? noPreviewApi
      : gateway(apiOrigin(api), appOrigin);

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': policy,
    });
    next();
  });

  app.use(statusHost(forward === noPreviewApi ? null : apiOrigin(api)));

  // The original passkey domain also forwards here. Only the fixed production
  // site may request its credentials. Preview and self-hosted sites never opt in.
  if (appOrigin === passkeyOrigin && process.env.VERCEL_ENV === 'production') {
    app.get('/.well-known/webauthn', (_req, res) =>
      res.json({ origins: [publicOrigin] }),
    );
  }

  // Stable human-facing links. Download commands keep the signed publisher IDs.
  const source = 'https://github.com/shady-labs/';
  const sources = new Map([
    ['interface', 'downbad-interface'],
    ['infra', 'downbad-infra'],
    ['skills', 'downbad-skills'],
    ['agent', 'downbad-agent'],
    ['agent/releases', 'downbad-agent/releases'],
    ['agent/releases/tag/v1.5.1', 'downbad-agent/releases/tag/v1.5.1'],
    ['agent/releases/tag/v1.5.2', 'downbad-agent/releases/tag/v1.5.2'],
    [
      'agent/releases/tag/' + release.version,
      'downbad-agent/releases/tag/' + release.version,
    ],
    ['cli/releases', 'downbad-infra/releases'],
    ['cli/guide', 'downbad-infra/blob/master/docs/cli.md'],
  ]);
  for (const [slug, repo] of sources) {
    app.get('/source/' + slug, (_req, res) => res.redirect(302, source + repo));
  }

  // Pages
  app.get('/', (req, res) => {
    res.vary('Accept');
    return req.get('accept')?.includes('text/html')
      ? res.send(home)
      : forward(req, res);
  });
  app.get('/radar', (_req, res) => res.send(homeHtml('/radar')));
  app.get(/^\/radar\/([a-z0-9-]{1,40})\/?$/, async (req, res) => {
    const slug = req.params[0];
    // Validate a human bookmark against the public catalog only. No cookies,
    // request parameters or browser headers go to this fixed destination.
    try {
      if (forward === noPreviewApi) throw new Error();
      const result = await fetch(apiOrigin(api) + '/v1/radar', {
        signal: AbortSignal.timeout(4500),
        redirect: 'error',
      });
      if (!result.ok) throw new Error();
      const feed = (await result.json()) as { items: { slug: string }[] };
      if (!Array.isArray(feed.items)) throw new Error();
      if (
        !feed.items.some(
          (item) => item.slug === (slug === 'pninefive' ? 'down-bad' : slug),
        )
      ) {
        res.status(404).send(recoveryHtml('radar'));
        return;
      }
      res.send(homeHtml(req.path.replace(/\/$/, '')));
    } catch {
      res.status(503).send(recoveryHtml('radar', true));
    }
  });
  app.get('/app', (req, res) =>
    res.send(primary(req.headers.host) ? canonical : workspace),
  );
  app.get('/connect', (req, res) => {
    res.set(
      'Content-Security-Policy',
      policy + "; connect-src 'self' http://127.0.0.1:*/connect/",
    );
    res.send(
      appHtml(
        'connect',
        primary(req.headers.host) ? publicOrigin : (appOrigin ?? undefined),
      ),
    );
  });
  app.get('/demo', (_req, res) => {
    res.set('Content-Security-Policy', policy + "; connect-src 'none'");
    res.send(demo);
  });
  app.get('/skills', (_req, res) => res.redirect('/docs#skills'));
  app.get('/community-probes', (_req, res) => res.send(communityLanding));
  app.get(
    [
      '/community-probes/setup',
      '/community-probes/status',
      '/community-probes/offers',
    ],
    (_req, res) => {
      res.set('Cache-Control', 'private, no-store');
      res.send(communitySetup);
    },
  );
  app.get('/delhi/pilot', (req, res) => {
    if (req.originalUrl !== '/delhi/pilot')
      return res.redirect(303, '/delhi/pilot');
    res.set({
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy':
        policy.replace("form-action 'self'", "form-action 'none'") +
        "; connect-src 'self'",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    });
    res.send(delhiPilot);
  });
  app.get('/delhi', (_req, res) => {
    res.set('Content-Security-Policy', policy + "; connect-src 'none'");
    res.send(delhi);
  });
  app.get('/docs', (_req, res) => res.send(docs));
  app.get('/changelog', (_req, res) => res.send(changelog));

  // Installers and Markdown guides for people and assistants
  for (const [path, content] of machineInstallers) {
    app.get(path, (_req, res) => res.type('text/plain').send(content));
  }
  for (const [path, content] of machineGuides) {
    app.get(path, (_req, res) =>
      res
        .type(path.endsWith('.md') ? 'text/markdown' : 'text/plain')
        .send(content),
    );
  }

  // Pages that need an authorized API response first
  app.get('/admin', (req, res) =>
    forward(req, res, async () => {
      res.send(admin);
    }),
  );
  app.get('/admin/workspace/:visit', (req, res) =>
    forward(req, res, async () => {
      res.send(visit);
    }),
  );
  app.get(/^\/status\/([a-z][a-z0-9-]{2,39})\/?$/, (req, res) =>
    forward(req, res, async (response) => {
      const slug = req.params[0] ?? '';
      res.send(statusHtml((await response.json()) as StatusSnapshot, slug));
    }),
  );

  // The one page other sites may frame. Only the widget's own allowed origins
  // may embed its readings. The unavailable page holds no data, so any site
  // may show it in place of a revoked widget.
  app.get(/^\/widget\/([a-z2-7]{26})\/?$/, async (req, res) => {
    const id = req.params[0] ?? '';
    const theme = req.query.theme === 'light' ? 'light' : 'graphite';
    res.removeHeader('X-Frame-Options');
    const unavailable = (status: number) => {
      res.set(
        'Content-Security-Policy',
        policy.replace("frame-ancestors 'none'", 'frame-ancestors *'),
      );
      res.status(status).send(widgetHtml(id, null, theme));
    };
    try {
      if (forward === noPreviewApi) throw new Error();
      // A fixed public read: no cookies or browser headers leave this server.
      const result = await fetch(apiOrigin(api) + '/widget/' + id + '/data', {
        headers: { accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
      });
      if (result.status === 404) return unavailable(404);
      if (!result.ok) throw new Error();
      const snapshot = parseWidgetSnapshot(await result.json());
      if (!snapshot) throw new Error();
      res.set(
        'Content-Security-Policy',
        policy.replace(
          "frame-ancestors 'none'",
          'frame-ancestors ' + frameAncestors(snapshot),
        ),
      );
      res.send(widgetHtml(id, snapshot, theme));
    } catch {
      unavailable(503);
    }
  });

  // Fingerprinted assets are immutable; everything else in /assets is revalidated.
  app.use(
    '/assets',
    express.static(assets, {
      redirect: false,
      index: false,
      setHeaders(res, path) {
        if (/[-/][A-Z0-9]{8}\./.test(path) || /\/chunks\//.test(path)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get('/overline.svg', (_req, res) =>
    res.sendFile('down-bad.svg', { root: assets }),
  );

  // Everything else goes to the allowlisted API gateway.
  app.use((req, res, next) => {
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      req.headers.accept?.includes('text/html') &&
      !/^\/(?:health$|mcp$|openapi\.json$|install\.sh$|v1\/|heartbeat\/|status\/|admin(?:\/|$)|app\/(?:auth|api)\/|cli\/|assets\/)/.test(
        req.path,
      )
    ) {
      res.status(404).send(recoveryHtml('page'));
      return;
    }
    next();
  });
  app.use((req, res) => forward(req, res));
  const apiUnavailable: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.destroyed) return;
    if (res.headersSent) return next(error);
    if (/^\/status\/[a-z][a-z0-9-]{2,39}\/?$/.test(_req.path)) {
      res.status(503).send(recoveryHtml('status', true));
      return;
    }
    res.status(502).json({ error: 'pninefive API unavailable.' });
  };
  app.use(apiUnavailable);
  return app;
}
