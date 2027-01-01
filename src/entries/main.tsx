import { Suspense, lazy } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import {
  ErrorBoundary,
  reloadForNewVersion,
} from '../components/ErrorBoundary.tsx';
import { Loading } from '../ui/feedback.tsx';
import { useDocumentTheme, useDocumentTimes } from '../shared/preferences.ts';

import {
  clearCallback,
  githubCallback,
} from '../pages/dashboard/github/callback.ts';
import { passkeyOrigin } from '../shared/brand.ts';
import { promptPath } from '../pages/login/passkeyWindow.ts';
const PasskeyPrompt = lazy(() => import('../pages/login/PasskeyPrompt.tsx'));
const VerifyEmail = lazy(() => import('../pages/login/VerifyEmail.tsx'));
const EmailLink = lazy(() => import('../pages/login/EmailLink.tsx'));
const GitHubReturn = lazy(() => import('../pages/login/GitHubReturn.tsx'));
const Dashboard = lazy(() => import('../pages/dashboard/Dashboard.tsx'));
const Demo = lazy(() => import('../pages/dashboard/demo/Demo.tsx'));
const GuardMode = lazy(() => import('../pages/guard-mode/GuardMode.tsx'));

function BrowserPage({ page }: { page: string }) {
  useDocumentTheme();
  useDocumentTimes();
  const visit =
    page === 'visit' ? location.pathname.replace(/\/$/, '') : undefined;
  if (
    page === 'workspace' &&
    location.origin === passkeyOrigin &&
    location.pathname + location.search === promptPath &&
    !location.hash
  )
    return <PasskeyPrompt />;
  if (page === 'demo') return <Demo />;
  if (page === 'admin') return <GuardMode />;
  if (page === 'connect') return <Dashboard connect />;
  if (page === 'workspace' || visit) return <Dashboard visit={visit} />;
  return null;
}

const root = document.getElementById('overline-root');
if (root) {
  const page = root.dataset.page ?? '';
  // GitHub sign-in returns with its own marker; the import callback has none.
  const query = new URLSearchParams(location.search);
  const githubReturn =
    page === 'workspace' && query.get('sign-in') === 'github'
      ? (githubCallback(query) ?? 'cancelled')
      : null;
  if (githubReturn) history.replaceState(null, '', '/app');
  else if (page === 'workspace') clearCallback();
  const app = (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>
        <BrowserPage page={page} />
      </Suspense>
    </ErrorBoundary>
  );
  const appOrigin = document.body.dataset.appOrigin;
  // Handle the opaque fragment before auth, navigation or any canonical origin redirect.
  // Opening a second recipient link can be a same-document navigation.
  if (page === 'workspace')
    window.addEventListener(
      'hashchange',
      (event) => {
        if (!/^#(?:(?:verify|stop)-email|email-sign-in)=/.test(location.hash))
          return;
        event.stopImmediatePropagation();
        location.reload();
      },
      true,
    );
  const stop = location.hash.startsWith('#stop-email=');
  const signInLink =
    page === 'workspace' && location.hash.startsWith('#email-sign-in=');
  if (githubReturn) {
    createRoot(root).render(
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <GitHubReturn callback={githubReturn} />
        </Suspense>
      </ErrorBoundary>,
    );
  } else if (signInLink) {
    const hash = location.hash;
    history.replaceState(null, '', '/app');
    createRoot(root).render(
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <EmailLink hash={hash} />
        </Suspense>
      </ErrorBoundary>,
    );
  } else if (
    page === 'workspace' &&
    (stop || location.hash.startsWith('#verify-email='))
  ) {
    const token = location.hash.slice(location.hash.indexOf('=') + 1);
    history.replaceState(null, '', '/app');
    createRoot(root).render(
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <VerifyEmail token={token} stop={stop} />
        </Suspense>
      </ErrorBoundary>,
    );
  } else if (
    (page === 'workspace' || page === 'connect') &&
    appOrigin &&
    location.origin !== appOrigin
  ) {
    location.replace(
      appOrigin +
        (page === 'connect' ? '/connect' : '/app') +
        location.search +
        location.hash,
    );
  } else if (page === 'home') {
    import('../landing/Landing.tsx').then(
      ({ default: Landing }) => {
        hydrateRoot(root, <Landing radar={root.dataset.radar} />);
      },
      (error: unknown) => {
        if (reloadForNewVersion(error)) location.reload();
      },
    );
  } else if (page) createRoot(root).render(app);
}
