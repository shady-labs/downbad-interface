import { createRoot, type Root } from 'react-dom/client';
import { DelhiPilot } from '../pages/delhi/DelhiPilot.tsx';
import { parseLink, type Link } from '../pages/delhi/flow.ts';

// Consume fragment links once, before the first request. Never restore a
// credential on back/forward, even if the document was cached by the browser.
let root: Root | undefined;
function mount() {
  const invitationEntry = location.hash === '#invitation';
  let link: Link = invitationEntry
    ? { kind: 'plain' }
    : parseLink(location.hash);
  history.replaceState(
    null,
    '',
    invitationEntry ? '/delhi/pilot#invitation' : '/delhi/pilot',
  );
  root?.unmount();
  root = createRoot(document.getElementById('pilot-root')!);
  root.render(
    <DelhiPilot
      invitationEntry={invitationEntry}
      takeLink={() => {
        const value = link;
        link = { kind: 'plain' };
        return value;
      }}
    />,
  );
}
mount();
window.addEventListener('hashchange', mount);
window.addEventListener('pagehide', () => {
  root?.unmount();
  root = undefined;
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) mount();
});
