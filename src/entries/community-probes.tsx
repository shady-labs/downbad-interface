import { createRoot, type Root } from 'react-dom/client';
import { HostOffer } from '../pages/delhi/HostOffer.tsx';
import { offerLink } from '../pages/delhi/offerLink.ts';
import { CommunityProbe } from '../pages/delhi/CommunityProbe.tsx';
import { readLocator, statusPath } from '../pages/delhi/communityEnrollment.ts';

const container = document.querySelector('[data-page="community-probes"]');
if (container) {
  let root: Root | null = null;
  const mount = () => {
    const location = window.location;
    const fragment = location.hash;
    const showsStatus = location.pathname.replace(/\/$/, '') === statusPath;
    const locator = readLocator(fragment);
    history.replaceState(null, '', location.pathname);
    root?.unmount();
    root = createRoot(container);
    root.render(
      location.pathname.replace(/\/$/, '') === '/community-probes/offers' ? (
        <HostOffer destination={offerLink(fragment)} />
      ) : (
        <CommunityProbe
          locator={locator}
          showsStatus={showsStatus}
          invalidLink={Boolean(fragment && !locator)}
        />
      ),
    );
  };
  window.addEventListener('hashchange', mount);
  window.addEventListener('pagehide', () => {
    root?.unmount();
    root = null;
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) mount();
  });
  mount();
}
