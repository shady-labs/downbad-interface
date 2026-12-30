import { createRoot } from 'react-dom/client';
import { Widget } from '../pages/widget/Widget.tsx';
import { parseWidgetSnapshot } from '../shared/widget.ts';

const root = document.getElementById('widget-root');
const id = root?.dataset.widget;
const snapshot =
  root?.dataset.snapshot &&
  parseWidgetSnapshot(JSON.parse(root.dataset.snapshot));
// The server rendered the same card in its own timezone. Render afresh rather
// than hydrate, so times use the visitor's clock without a mismatch.
if (root && id && snapshot)
  createRoot(root).render(<Widget id={id} initial={snapshot} />);
