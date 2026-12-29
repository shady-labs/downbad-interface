import { inject } from '@vercel/analytics';
import { publicOrigin } from '../shared/brand.ts';

// The same deployment also serves legacy hosts. Only count public product pages
// on the canonical origin, and check each navigation before forwarding its URL.
function publicPage(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.origin !== publicOrigin) return null;
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (/^\/radar\/[a-z0-9-]{1,40}$/.test(path)) return publicOrigin + '/radar';
  return ['/', '/radar', '/docs', '/changelog'].includes(path)
    ? publicOrigin + path
    : null;
}

if (publicPage(window.location.href)) {
  inject({
    beforeSend(event) {
      const url = publicPage(event.url);
      return event.type === 'pageview' && url
        ? { type: 'pageview', url }
        : null;
    },
  });
}
