import { createRoot } from 'react-dom/client';
import { DelhiPilot } from '../pages/delhi/DelhiPilot.tsx';

// The inviter supplies a code privately. Never read a secret from a URL.
function mount() {
  history.replaceState(null, '', '/delhi/pilot');
  const root = createRoot(document.getElementById('pilot-root')!);
  root.render(<DelhiPilot />);
  window.addEventListener('pagehide', () => root.unmount(), { once: true });
}
mount();
window.addEventListener('pageshow', (event) => {
  if (event.persisted) mount();
});
