import type { RequestHandler } from 'express';
import { statusHtml, type StatusSnapshot } from '#render';

const pilot = '/status/pilot';
const assets =
  /^\/assets\/(?:pninefive\.svg|(?:theme|status|tailwind)-[A-Z0-9]{8}\.css|status-history-[A-Z0-9]{8}\.js|chunks\/chunk-[A-Z0-9]{8}\.js|geist-mono-[A-Z0-9]{8}\.woff2)$/;

// Keep this alias out of the session-aware gateway. Never relay request
// credentials, response cookies, redirects or arbitrary query strings.
export function statusHost(origin: string | null): RequestHandler {
  return async (req, res, next) => {
    const host = (req.headers.host ?? '')
      .toLowerCase()
      .split(':')[0]
      ?.replace(/\.+$/, '');
    if (host !== 'status.pninefive.xyz') return next();
    res.set(
      'Permissions-Policy',
      'publickey-credentials-get=(), publickey-credentials-create=()',
    );
    const path = req.originalUrl;
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return res.sendStatus(404);
    if (assets.test(path)) return next();
    const html = path === '/' || path === pilot || path === pilot + '/';
    if (!html && path !== pilot + '/data' && path !== pilot + '/data?history=1')
      return res.sendStatus(404);
    const unavailable = () =>
      html
        ? res
            .status(503)
            .type('html')
            .send(
              '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Status unavailable · pninefive</title><main><h1>Status unavailable</h1><p>We can’t load a fresh report. <a href="/">Try again</a></p><a href="https://github.com/shady-labs/downbad-interface/issues">Service updates on GitHub</a></main></html>',
            )
        : res.status(503).json({ error: 'Status unavailable' });
    if (!origin) return unavailable();
    try {
      const response = await fetch(origin + (html ? pilot : path), {
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 404) return res.sendStatus(404);
      if (
        response.status !== 200 ||
        !response.headers.get('content-type')?.startsWith('application/json')
      )
        return unavailable();
      const snapshot = (await response.json()) as StatusSnapshot;
      if (
        !Array.isArray(snapshot.components) ||
        !Array.isArray(snapshot.incidents) ||
        typeof snapshot.title !== 'string' ||
        !Number.isFinite(Date.parse(snapshot.updatedAt))
      )
        return unavailable();
      if (html) return res.send(statusHtml(snapshot, 'pilot'));
      return res.json(snapshot);
    } catch {
      return unavailable();
    }
  };
}
