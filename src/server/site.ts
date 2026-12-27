// Express routes: server-rendered pages, static assets, installers and the API gateway.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler, type Express } from 'express';
// `#render` is the esbuild output of src/ui/render.tsx (see package.json "imports").
import { appHtml, helpHtml, homeHtml, statusHtml, type StatusSnapshot } from '#render';
import { apiOrigin, gateway, type Forward } from './gateway.ts';
import { guides } from './guides.ts';

const assets = fileURLToPath(new URL('../../public/assets/', import.meta.url));
const installer = (name: string) => readFileSync(new URL('./installers/' + name, import.meta.url), 'utf8');
const machineInstallers: [path: string, script: string][] = [
  ['/enroll.sh', installer('machine.sh')],
  ['/enroll.ps1', installer('machine.ps1')],
];

// Static pages render once at startup.
const home = homeHtml();
const docs = helpHtml('docs');
const machineGuides = guides(docs);
const changelog = helpHtml('changelog');
const demo = appHtml('demo');
const admin = appHtml('admin');
const visit = appHtml('visit');
const policy = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'";

const noPreviewApi: Forward = async (_req, res) => { res.status(503).json({ error: 'No preview API configured' }); };

export function createSite(api = process.env.OVERLINE_API_ORIGIN, app: Express = express(), configuredOrigin = process.env.OVERLINE_APP_ORIGIN): Express {
  const appOrigin = configuredOrigin ? apiOrigin(configuredOrigin) : null;
  const workspace = appHtml('workspace', appOrigin ?? undefined);
  const forward = !api && process.env.VERCEL_ENV === 'preview' ? noPreviewApi : gateway(apiOrigin(api), appOrigin);

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': policy,
    });
    next();
  });

  // Pages
  app.get('/', (req, res) => {
    res.vary('Accept');
    return req.get('accept')?.includes('text/html') ? res.send(home) : forward(req, res);
  });
  app.get(/^\/radar(?:\/[a-z0-9-]{1,40})?\/?$/, (req, res) => res.send(homeHtml(req.path.replace(/\/$/, ''))));
  app.get('/app', (_req, res) => res.send(workspace));
  app.get('/connect', (_req, res) => {
    res.set('Content-Security-Policy', policy + "; connect-src 'self' http://127.0.0.1:*/connect/");
    res.send(appHtml('connect', appOrigin ?? undefined));
  });
  app.get('/demo', (_req, res) => {
    res.set('Content-Security-Policy', policy + "; connect-src 'none'");
    res.send(demo);
  });
  app.get('/skills', (_req, res) => res.redirect('/docs#skills'));
  app.get('/docs', (_req, res) => res.send(docs));
  app.get('/changelog', (_req, res) => res.send(changelog));

  // Installers and Markdown guides for people and assistants
  for (const [path, content] of machineInstallers) {
    app.get(path, (_req, res) => res.type('text/plain').send(content));
  }
  for (const [path, content] of machineGuides) {
    app.get(path, (_req, res) => res.type(path.endsWith('.md') ? 'text/markdown' : 'text/plain').send(content));
  }

  // Pages that need an authorized API response first
  app.get('/admin', (req, res) => forward(req, res, async () => { res.send(admin); }));
  app.get('/admin/workspace/:visit', (req, res) => forward(req, res, async () => { res.send(visit); }));
  app.get(/^\/status\/([a-z][a-z0-9-]{2,39})\/?$/, (req, res) => forward(req, res, async response => {
    const slug = req.params[0] ?? '';
    res.send(statusHtml(await response.json() as StatusSnapshot, slug));
  }));

  // Fingerprinted assets are immutable; everything else in /assets is revalidated.
  app.use('/assets', express.static(assets, {
    redirect: false, index: false,
    setHeaders(res, path) {
      if (/[-/][A-Z0-9]{8}\./.test(path) || /\/chunks\//.test(path)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));
  app.get('/overline.svg', (_req, res) => res.sendFile('down-bad.svg', { root: assets }));

  // Everything else goes to the allowlisted API gateway.
  app.use((req, res) => forward(req, res));
  const apiUnavailable: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.destroyed) return;
    if (res.headersSent) return next(error);
    res.status(502).json({ error: 'pninefive API unavailable.' });
  };
  app.use(apiUnavailable);
  return app;
}
