import { hydrateRoot } from 'react-dom/client';
import { Status } from '../pages/status/Status.tsx';
const root = document.getElementById('status-root');
if (root?.dataset.snapshot && root.dataset.slug) {
  hydrateRoot(
    root,
    <Status
      page={JSON.parse(root.dataset.snapshot)}
      slug={root.dataset.slug}
    />,
  );
}
