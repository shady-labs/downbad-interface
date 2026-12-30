import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import {
  brandName,
  brandTagline,
  publicOrigin,
  passkeyOrigin,
} from '../shared/brand.ts';
import { Brand } from '../components/Brand.tsx';
import { Loading } from '../ui/feedback.tsx';
import type { StatusSnapshot, Theme } from '../shared/contracts.ts';
import { DelhiGuide } from '../pages/delhi/DelhiGuide.tsx';
import Landing from '../landing/Landing.tsx';
import { Documentation } from '../landing/docs/Docs.tsx';
import { Changelog } from '../landing/Changelog.tsx';
import { Status } from '../pages/status/Status.tsx';
import { ErrorTile } from '../pages/login/ErrorRain.tsx';
import { asset, pageChunks } from '../shared/assets.ts';

export type { StatusSnapshot };

// This static shell never contains the invitation or any host data. Keep the
// manual guide independent from its consent screen and authenticated API.
export function delhiPilotHtml() {
  return (
    '<!doctype html>' +
    renderToStaticMarkup(
      <html lang="en" data-theme="graphite">
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <meta name="robots" content="noindex,nofollow,noarchive" />
          <title>New Delhi pilot · pninefive</title>
          <link rel="icon" href="/assets/pninefive.svg" />
          <link rel="stylesheet" href={asset('delhi-style.css')} />
          <link rel="stylesheet" href={asset('delhi-pilot-style.css')} />
          <link rel="stylesheet" href={asset('tailwind.css')} />
          <script src={asset('theme-init.js')} />
          <script type="module" src={asset('delhi-pilot.js')} />
        </head>
        <body data-surface="guide" className="pilot">
          <div id="pilot-root">
            <p className="wrap">
              Enable JavaScript to view the private pilot or{' '}
              <a href="/delhi">use the manual guide</a>.
            </p>
          </div>
        </body>
      </html>,
    )
  );
}

export function delhiHtml() {
  return '<!doctype html>' + renderToStaticMarkup(<DelhiGuide />);
}

type PageKind = 'home' | 'connect' | 'workspace' | 'demo' | 'admin' | 'visit';

function documentPage(
  title: string,
  body: ReactNode,
  options: {
    publicPath?: string;
    page?: PageKind;
    theme?: Theme;
    styles?: string[];
    noindex?: boolean;
    guide?: boolean;
    status?: boolean;
    appOrigin?: string;
    // Pages without a hydrated entry that still want the dotted surface.
    surface?: 'recovery';
    // Search and link-preview summary; null for private or error pages.
    description: string | null;
  },
) {
  const canonical =
    options.publicPath &&
    process.env.VERCEL_ENV === 'production' &&
    process.env.OVERLINE_APP_ORIGIN?.replace(/\/$/, '') === passkeyOrigin
      ? publicOrigin + options.publicPath
      : undefined;
  const theme = options.theme ?? 'graphite';
  const render =
    options.page === 'home' || options.status
      ? renderToString
      : renderToStaticMarkup;
  return (
    '<!doctype html>' +
    render(
      <html lang="en" data-theme={theme}>
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta
            name="color-scheme"
            content={
              options.status
                ? theme === 'graphite'
                  ? 'dark'
                  : 'light'
                : 'light dark'
            }
          />
          <title>{title}</title>
          <link rel="icon" href="/assets/pninefive.svg" />
          {options.description && (
            <meta name="description" content={options.description} />
          )}
          {options.page === 'home' && (
            <link rel="license" href="/assets/geist-mono-LICENSE.txt" />
          )}
          {canonical && (
            <>
              <link rel="canonical" href={canonical} />
              <meta property="og:url" content={canonical} />
              <meta property="og:title" content={title} />
              <meta property="og:site_name" content={brandName} />
              <meta property="og:type" content="website" />
              {options.description && (
                <meta property="og:description" content={options.description} />
              )}
              {/* A customer's status page is theirs: it gets no pninefive artwork. */}
              {options.status ? (
                <meta name="twitter:card" content="summary" />
              ) : (
                <>
                  <meta
                    property="og:image"
                    content={publicOrigin + '/assets/preview.png'}
                  />
                  <meta
                    property="og:image:alt"
                    content="pninefive: Know when things go down, beside a pixel uptime graph"
                  />
                  <meta property="og:image:width" content="1200" />
                  <meta property="og:image:height" content="630" />
                  <meta name="twitter:card" content="summary_large_image" />
                </>
              )}
            </>
          )}
          {options.noindex && <meta name="robots" content="noindex,nofollow" />}
          {options.status && (
            <noscript>
              <meta httpEquiv="refresh" content="60" />
            </noscript>
          )}
          {/* The dashboard asks for the session as soon as its code runs. Start that
              request now, alongside the scripts, so the two waits overlap. It must
              match the request client's fetch: same URL, CORS mode, same-origin
              credentials. */}
          {(options.page === 'workspace' || options.page === 'connect') && (
            <link
              rel="preload"
              href="/app/auth/session"
              as="fetch"
              crossOrigin="anonymous"
            />
          )}
          <link rel="stylesheet" href={asset('theme.css')} />
          {(options.styles ?? []).map((style) => (
            <link key={style} rel="stylesheet" href={asset(style + '.css')} />
          ))}
          <link rel="stylesheet" href={asset('tailwind.css')} />
          {!options.status && <script src={asset('theme-init.js')} />}
          {options.status && (
            <script type="module" src={asset('status-history.js')} />
          )}
          {options.guide && <script type="module" src={asset('guide.js')} />}
          {options.page && <script type="module" src={asset('main.js')} />}
          {options.page &&
            pageChunks(options.page).map((href) => (
              <link key={href} rel="modulepreload" href={href} />
            ))}
          {process.env.VERCEL_ENV === 'production' &&
            (options.page === 'home' || options.guide) && (
              <script type="module" src={asset('analytics.js')} />
            )}
        </head>
        <body
          data-app-origin={options.appOrigin}
          data-surface={
            options.surface ??
            (options.status ? 'status' : options.guide ? 'guide' : options.page)
          }
          className={
            options.guide
              ? 'guide'
              : options.page === 'admin'
                ? 'god'
                : undefined
          }
          data-demo={options.page === 'demo' ? '' : undefined}
        >
          {body}
        </body>
      </html>,
    )
  );
}

export function homeHtml(radar?: string) {
  return documentPage(
    radar
      ? brandName + ' radar · live availability'
      : brandName + ' · Uptime monitoring, server health and status pages',
    <div id="overline-root" data-page="home" data-radar={radar}>
      <Landing radar={radar} />
    </div>,
    {
      page: 'home',
      description: radar
        ? 'Live availability of public services, from ' + brandName + ' radar.'
        : brandTagline,
      publicPath:
        radar === '/radar/down-bad' ? '/radar/pninefive' : (radar ?? '/'),
      styles: ['app', 'home'],
    },
  );
}

export function appHtml(page: Exclude<PageKind, 'home'>, appOrigin?: string) {
  const title =
    page === 'connect'
      ? 'Connect machine'
      : page === 'admin'
        ? 'God Mode'
        : page === 'demo'
          ? 'Interactive demo'
          : 'Workspace';
  return documentPage(
    title + ' · ' + brandName,
    <div id="overline-root" data-page={page}>
      <Loading />
    </div>,
    {
      page,
      appOrigin,
      styles: ['app', 'workspace'],
      noindex: true,
      description: null,
    },
  );
}

// A small landed stack for the error page, drawn with the sign-in tiles.
const recoveryTiles = [
  { x: 0, y: 1, tone: 'purple', code: undefined },
  { x: 1, y: 1, tone: 'purple', code: 422 },
  { x: 1, y: 0, tone: 'purple', code: undefined },
  { x: 2, y: 1, tone: 'red', code: undefined },
  { x: 3, y: 1, tone: 'red', code: undefined },
  { x: 3, y: 0, tone: 'red', code: undefined },
  { x: 4, y: 1, tone: 'yellow', code: 429 },
] as const;

function RecoveryStack({ code }: { code: number }) {
  const size = 44;
  return (
    <svg
      className="tetris-board w-[min(15rem,70%)] h-auto overflow-visible"
      viewBox={`0 ${-size * 1.5} ${size * 5} ${size * 3.5}`}
      aria-hidden="true"
    >
      {/* The page's own status falls into the gap above the stack. */}
      <ErrorTile
        x={size * 2}
        y={-size * 1.2}
        width={size}
        height={size}
        className="tetris-piece red"
        code={code}
        fontSize={13}
        column={2}
        row={-1}
      />
      {recoveryTiles.map((tile) => (
        <ErrorTile
          key={tile.x + ',' + tile.y}
          x={tile.x * size}
          y={tile.y * size}
          width={size}
          height={size}
          className={'tetris-cell ' + tile.tone}
          code={tile.code}
          fontSize={13}
          column={tile.x}
          row={tile.y}
        />
      ))}
    </svg>
  );
}

export function recoveryHtml(
  kind: 'status' | 'radar' | 'page',
  unavailable = false,
) {
  const title = unavailable
    ? 'Temporarily unavailable'
    : kind === 'status'
      ? 'Status page not found'
      : kind === 'radar'
        ? 'Monitor not found'
        : 'Page not found';
  // A customer's status page is theirs: no pninefive navigation or artwork.
  const site = kind !== 'status';
  const link = 'hover:underline hover:underline-offset-[.3em]';
  // Same measure as the public site's .wrap, without loading its stylesheet.
  const wrap = 'w-[min(76rem,91%)] mx-auto below-40rem:w-[90%]';
  return documentPage(
    title + ' · ' + brandName,
    <>
      <header className="border-b border-line">
        <nav
          className={`${wrap} flex items-center justify-between gap-4 h-[4.2rem]`}
          aria-label="Main"
        >
          <Brand />
          {site && (
            <div className="flex items-center gap-[1.4rem] text-[.82rem] text-muted [&_a:hover]:text-text">
              <a className={link} href="/radar">
                radar
              </a>
              <a className={link} href="/docs">
                docs
              </a>
              <a className={`${link} below-40rem:hidden`} href="/changelog">
                changelog
              </a>
            </div>
          )}
        </nav>
      </header>
      <main
        className={`${wrap} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-12 py-[clamp(3rem,9vw,7rem)] below-44rem:grid-cols-[minmax(0,1fr)]`}
      >
        <div>
          <p className="mb-4 text-[.72rem] uppercase tracking-[.12em] font-[700] text-(--console-purple)">
            HTTP {unavailable ? 503 : 404}
          </p>
          <h1 className="page-heading">{title}</h1>
          <p className="max-w-[34rem] mt-4 text-muted">
            {unavailable
              ? 'We couldn’t load fresh data. Try again shortly.'
              : kind === 'radar'
                ? 'This monitor isn’t on radar any more, or the link is out of date.'
                : 'This link may be out of date. Check the address or go back to a page that exists.'}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-8">
            {unavailable && (
              <a className="button primary" href="">
                Retry
              </a>
            )}
            <a
              className={unavailable ? 'button secondary' : 'button primary'}
              href={kind === 'radar' ? '/radar' : '/'}
            >
              {kind === 'radar' ? 'View radar' : 'Go to pninefive'}
            </a>
            {site && kind !== 'radar' && !unavailable && (
              <a className={`text-[.82rem] ${link}`} href="/radar">
                See what’s down →
              </a>
            )}
          </div>
        </div>
        {site && (
          <div className="flex justify-center below-44rem:justify-start">
            <RecoveryStack code={unavailable ? 503 : 404} />
          </div>
        )}
      </main>
    </>,
    {
      noindex: true,
      styles: ['app'],
      description: null,
      surface: 'recovery',
    },
  );
}

export function helpHtml(page: 'docs' | 'changelog') {
  const title = page === 'docs' ? 'Documentation' : 'Changelog';
  return documentPage(
    title + ' · ' + brandName,
    <>
      <header>
        <Brand />
        <nav>
          <a href="/docs">docs</a>
          <a href="/changelog">changelog</a>
        </nav>
        <a className="button primary" href="/app">
          Open app ↗
        </a>
      </header>
      <main>
        <h1 className="page-heading">{title}</h1>
        {page === 'docs' ? (
          <>
            <nav className="start-guide" aria-label="Quick start">
              <a href="#account">Set up access →</a>
              <a href="#github">Import from GitHub →</a>
              <a href="#private">Docker and private checks →</a>
              <a href="#cli">Install the CLI →</a>
              <a href="#skills">Find skills →</a>
              <a href="#deployments">Mark a deployment →</a>
              <a href="#monitors">Monitor a website →</a>
              <a href="#servers">Connect a machine →</a>
              <a href="#status">Publish service status →</a>
              <a href="#alerts">Create an alert →</a>
              <a href="#config">Monitor a project →</a>
              <a href="#mcp">Connect an assistant →</a>
              <a href="#api">Authorize a script →</a>
            </nav>
            <details>
              <summary>Developer formats</summary>
              <nav aria-label="AI documentation">
                <a href="/docs.md">View Markdown</a>
                <a href="/llms.txt">Index</a>
                <a href="/openapi.json">OpenAPI</a>
                <button
                  type="button"
                  className="button secondary compact"
                  data-copy-guide=""
                >
                  Copy for AI
                </button>
                <span role="status" />
              </nav>
            </details>
            <article>
              <Documentation />
            </article>
          </>
        ) : (
          <Changelog />
        )}
      </main>
    </>,
    {
      guide: true,
      publicPath: '/' + page,
      styles: ['app'],
      description:
        page === 'docs'
          ? 'Set up ' +
            brandName +
            ' monitors, server agents, alerts, status pages and assistant access.'
          : 'What changed in ' + brandName + ', release by release.',
    },
  );
}

export function statusHtml(page: StatusSnapshot, slug: string) {
  return documentPage(
    page.title + ' · Service status',
    <div id="status-root" data-snapshot={JSON.stringify(page)} data-slug={slug}>
      <Status page={page} slug={slug} />
    </div>,
    {
      publicPath: '/status/' + slug,
      description:
        'Current status and recent incidents for ' + page.title + '.',
      theme: page.theme === 'graphite' ? 'graphite' : 'light',
      styles: ['status'],
      status: true,
    },
  );
}
