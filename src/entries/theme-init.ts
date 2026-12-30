import {
  otherTheme,
  saveTheme,
  savedTheme,
  themeToggleLabel,
} from '../shared/theme.ts';

document.documentElement.dataset.theme = savedTheme();

// Docs, changelog and error pages render the header's theme button without
// React. Hydrated pages own their button through the preferences store.
const isStatic = (button: Element) => !button.closest('#overline-root');
const label = () => {
  const text = themeToggleLabel(savedTheme());
  for (const button of document.querySelectorAll('[data-theme-toggle]')) {
    if (!isStatic(button)) continue;
    button.setAttribute('aria-label', text);
    button.setAttribute('title', text);
  }
};
document.addEventListener('DOMContentLoaded', label);
document.addEventListener('click', (event) => {
  const button =
    event.target instanceof Element
      ? event.target.closest('[data-theme-toggle]')
      : null;
  if (!button || !isStatic(button)) return;
  const next = otherTheme(savedTheme());
  saveTheme(next);
  document.documentElement.dataset.theme = next;
  label();
});
