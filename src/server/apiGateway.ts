import { recoveryHtml } from '#render';
import { publicOrigin, passkeyOrigin } from '../shared/brand.ts';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import type { Request, Response } from 'express';

const pilotCookie = /^__Host-p95pilot(?:-review)?=/;

/** Proxies one request to the API. `render` replaces the body with a page when the API answers OK. */
export type Forward = (
  req: Request,
  res: Response,
  render?: (response: globalThis.Response) => Promise<void>,
) => Promise<void>;

const header = (req: Request, name: string): string | null => {
  const value = req.headers[name];
  return value === undefined ? null : String(value);
};

export function apiOrigin(value?: string | null): string {
  if (!value && process.env.VERCEL) throw new Error('Set OVERLINE_API_ORIGIN');
  const url = new URL(value || 'http://127.0.0.1:4388');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    !(url.protocol === 'https:' || (local && url.protocol === 'http:')) ||
    url.pathname !== '/' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Expected a credential-free API origin');
  }
  return url.origin;
}

// The API accepts this observation for this credential only, for up to a minute.
// Half the radar poll interval: a visitor sees a snapshot at most one poll old.
export const radarSharedSeconds = 5;

export function reportSignature(
  key: string,
  stamp: string,
  ip: string,
  authorization: string,
): string {
  return createHmac('sha256', key)
    .update(['downbad.report.v1', stamp, ip, authorization].join('\n'))
    .digest('hex');
}

// Preserve browser origin, cookies and payload. Never forward arbitrary destinations
// or follow redirects with a user's credentials.
export function gateway(origin: string, appOrigin: string | null): Forward {
  return async function forward(req, res, render) {
    const path = req.originalUrl;
    const target = new URL(origin + path);
    const installer =
      (req.method === 'HEAD' || req.method === 'GET') &&
      /^\/cli\/install\.(?:ps1|sh)$/.test(path);
    if (installer) {
      const result = await fetch(target, {
        method: req.method,
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (result.status !== 200) {
        res.status(503).end();
        return;
      }
      if (req.method === 'GET')
        res.type('text/plain').send(await result.text());
      else res.end();
      return;
    }
    if (
      target.origin !== origin ||
      target.pathname !== path.split('?')[0] ||
      !/^\/(?:$|health$|mcp$|openapi\.json$|install\.sh$|v1\/|heartbeat\/|status\/|widget\/[a-z2-7]{26}\/data$|admin(?:\/|$)|app\/(?:auth|api)\/)/.test(
        target.pathname,
      )
    ) {
      res.sendStatus(404);
      return;
    }
    const primary =
      appOrigin === passkeyOrigin &&
      req.headers.host === new URL(publicOrigin).host &&
      process.env.VERCEL_ENV === 'production';
    const community = target.pathname.startsWith('/v1/community/');
    const offer = target.pathname === '/app/api/community-offers';
    const adminOffers = target.pathname === '/admin/community-offers';
    if (offer || adminOffers) res.set('Cache-Control', 'private, no-store');
    if (
      (offer ||
        adminOffers ||
        target.pathname === '/app/api/community-probes') &&
      (path !== target.pathname ||
        (offer && req.method !== 'POST') ||
        !['GET', 'POST'].includes(req.method) ||
        req.headers.authorization !== undefined ||
        req.headers['x-downbad-workspace'] !== undefined)
    ) {
      res.set('Cache-Control', 'private, no-store');
      res.sendStatus(403);
      return;
    }
    const pilotBrowser =
      /^\/v1\/community\/browser\/(?:status|redeem|redeem-review|accept|promote|decline-promotion|accept-customer-scope|decline-customer-scope|withdraw-customer-scope|connect|approve|deny|pause|resume|schedule|revoke|delete|logout)$/.test(
        path,
      );
    const betaDevice = /^\/v1\/community\/beta-(?:review|poll|result)$/.test(
      path,
    );
    if (
      community &&
      (req.method !== 'POST' ||
        (!pilotBrowser &&
          !betaDevice &&
          !/^\/v1\/community\/(poll|result|pair|mode)$/.test(path)))
    ) {
      res.sendStatus(404);
      return;
    }
    if (betaDevice && req.headers.origin !== undefined) {
      res.set('Cache-Control', 'private, no-store');
      res.sendStatus(403);
      return;
    }
    const headers = new Headers();
    for (const key of [
      'accept',
      'origin',
      'content-type',
      'authorization',
      'mcp-protocol-version',
    ]) {
      const value = header(req, key);
      if (value) headers.set(key, value);
    }
    // Same-origin browser GETs omit Origin. Report the correct environment
    // on grant review screens without ever synthesizing an origin for writes.
    if (
      primary &&
      req.method === 'GET' &&
      target.pathname.startsWith('/app/') &&
      !headers.has('origin')
    ) {
      headers.set('origin', publicOrigin);
    }
    const agentReport =
      target.pathname === '/v1/agent/report' && req.method === 'POST';
    if (agentReport) {
      const agent = header(req, 'downbad-agent');
      if (agent) headers.set('downbad-agent', agent);
      // The API sees this proxy's outbound connection. Forward only a single
      // edge observation, never a caller-supplied suggestion or an IP chain.
      headers.set('user-agent', 'downbad-report-gateway');
      const ip = req.headers['x-vercel-forwarded-for'];
      const key = process.env.DOWNBAD_REPORT_RELAY_KEY;
      const auth = headers.get('authorization');
      if (
        process.env.VERCEL === '1' &&
        key &&
        key.length >= 32 &&
        auth &&
        typeof ip === 'string' &&
        isIP(ip) &&
        !ip.includes('%')
      ) {
        const stamp = String(Math.floor(Date.now() / 1000));
        headers.set('downbad-report-ip', ip);
        headers.set('downbad-report-time', stamp);
        headers.set(
          'downbad-report-signature',
          reportSignature(key, stamp, ip, auth),
        );
      }
    }
    if (
      (/^\/admin\/workspace\/[^/]+\/api\/email-alerts(?:\/|$)/.test(
        target.pathname,
      ) ||
        target.pathname.startsWith('/app/api/') ||
        target.pathname.startsWith('/v1/') ||
        target.pathname === '/mcp') &&
      header(req, 'x-downbad-workspace') !== null
    ) {
      headers.set(
        'x-downbad-workspace',
        header(req, 'x-downbad-workspace') ?? '',
      );
    }
    // Isolate volunteer pairing from the dashboard, public API keys and signed worker calls.
    if (community) {
      headers.delete('authorization');
      headers.delete('x-downbad-workspace');
      headers.delete('mcp-protocol-version');
      res.set('Cache-Control', 'private, no-store');
      if (pilotBrowser) {
        const pilotCookies = (req.headers.cookie ?? '')
          .split(/;\s*/)
          .filter((pair) => pilotCookie.test(pair));
        const names = new Set(
          pilotCookies.map((pair) => pair.split('=', 1)[0]),
        );
        if (names.size !== pilotCookies.length) {
          res.sendStatus(400);
          return;
        }
        if (pilotCookies.length) headers.set('cookie', pilotCookies.join('; '));
      }
    }
    const cookies = (req.headers.cookie || '')
      .split(/;\s*/)
      .filter((pair) =>
        offer
          ? /^(?:(?:__Host-)?overline-session|__Host-p95pilot-review)=/.test(
              pair,
            )
          : /^(?:__Host-)?overline-(session|challenge)=/.test(pair),
      );
    if (
      offer &&
      (cookies.filter((c) => c.startsWith('__Host-p95pilot-review=')).length >
        1 ||
        cookies.filter((c) => !c.startsWith('__Host-p95pilot-review=')).length >
          1)
    ) {
      res.sendStatus(400);
      return;
    }
    if (
      cookies.length &&
      target.pathname !== '/mcp' &&
      !target.pathname.startsWith('/v1/')
    )
      headers.set('cookie', cookies.join('; '));
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    // Radar requests are disposable when a visitor leaves mid-poll.
    const radar = target.pathname === '/v1/radar' && req.method === 'GET';
    const controller = new AbortController();
    if (radar)
      res.once('close', () => {
        if (!res.writableEnded) controller.abort();
      });
    // Node's fetch streams the incoming request body; `duplex` is required for that and missing from DOM types.
    const init: RequestInit & { duplex?: 'half' } = {
      headers,
      method: req.method,
      redirect: 'manual',
      signal: radar
        ? AbortSignal.any([controller.signal, AbortSignal.timeout(8500)])
        : AbortSignal.timeout(55000),
      ...(hasBody ? { body: req as unknown as BodyInit, duplex: 'half' } : {}),
    };
    const response = await fetch(target, init);
    // A tab may have left before the API sent headers. Do not attach a
    // Node readable to a closed response. Its later timeout could go unhandled.
    if (res.destroyed || res.writableEnded) {
      await response.body?.cancel();
      return;
    }
    if (render && response.ok) return render(response);
    if (render && target.pathname.startsWith('/status/')) {
      await response.body?.cancel();
      const missing = response.status === 404;
      res.status(missing ? 404 : 503).send(recoveryHtml('status', !missing));
      return;
    }
    res.status(response.status);
    if (/^\/admin\/reports(?:\/|$)/.test(target.pathname)) {
      res.set('Cache-Control', 'private, no-store');
      res.set('Cross-Origin-Resource-Policy', 'same-origin');
    }
    for (const key of [
      'content-type',
      'location',
      'www-authenticate',
      'x-visit-ended',
      'retry-after',
      'x-downbad-correlation',
    ]) {
      const value = response.headers.get(key);
      if (value !== null) res.set(key, value);
    }
    // Only a successful API report can opt an agent into sending interface slots.
    if (
      agentReport &&
      response.status === 204 &&
      response.headers.get('pninefive-interfaces') === '1'
    ) {
      res.set('Pninefive-Interfaces', '1');
    }
    if (
      appOrigin &&
      response.status === 302 &&
      response.headers.get('location') === '/app?admin-login'
    ) {
      res.set(
        'Location',
        (primary ? publicOrigin : appOrigin) + '/app?admin-login',
      );
    }
    for (const cookie of response.headers.getSetCookie()) {
      if (offer) {
        // A successful account link consumes the review session. Never mint
        // an identity or replace either active session from an offer response.
        if (
          response.status === 200 &&
          cookie.startsWith('__Host-p95pilot-review=;') &&
          cookie.split('; ').includes('Max-Age=0')
        ) {
          res.append(
            'Set-Cookie',
            '__Host-p95pilot-review=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict',
          );
        }
        continue;
      }
      if (
        community
          ? pilotBrowser && pilotCookie.test(cookie)
          : !pilotCookie.test(cookie)
      ) {
        res.append('Set-Cookie', cookie);
      }
    }
    if (!response.body) {
      res.end();
      return;
    }
    // The capped public snapshot is small. Finish reading it before sending
    // headers so a timeout never streams partial JSON or leaves an orphan pipe.
    if (radar) {
      const body = Buffer.from(await response.arrayBuffer());
      // Every visitor polls the same anonymous snapshot. Let the edge share it
      // for a few seconds instead of sending each poll to the API. Never cache
      // a failure, a personal request or a response that sets a cookie.
      if (
        response.status === 200 &&
        !headers.has('authorization') &&
        response.headers.getSetCookie().length === 0
      )
        res.set(
          'Cache-Control',
          'public, max-age=0, s-maxage=' +
            radarSharedSeconds +
            ', stale-while-revalidate=' +
            radarSharedSeconds,
        );
      res.end(body);
      return;
    }
    await pipeline(
      Readable.fromWeb(response.body as WebReadableStream<Uint8Array>),
      res,
    );
  };
}
