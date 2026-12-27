import { summarizeDelhiChecks } from '../pages/delhiResults.ts';

const input = document.querySelector<HTMLTextAreaElement>('#input')!;
const out = document.querySelector<HTMLOutputElement>('#out')!;
const copy = document.querySelector<HTMLButtonElement>('#copyresult')!;
function refresh() {
  const summary = summarizeDelhiChecks(input.value);
  copy.disabled = !summary;
  out.textContent =
    summary ??
    (input.value.trim() ? 'Use exactly three result lines. Remove prompts and error messages.' : '');
}
input.addEventListener('input', refresh);
function clearResults() {
  input.value = '';
  refresh();
}
window.addEventListener('pagehide', clearResults);
document.querySelector('#reset')!.addEventListener('click', () => {
  clearResults();
  input.focus();
});
for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
  const label = button.textContent;
  let timer: number;
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy!)!;
    try {
      await navigator.clipboard.writeText(source.textContent || '');
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = 'Copy selection';
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = label;
    }, 2000);
  });
}
document.querySelector('#print')!.addEventListener('click', () => window.print());
const theme = document.querySelector('#theme')!;
const root = document.documentElement;
function showTheme() {
  theme.textContent = root.dataset.theme === 'light' ? 'Graphite' : 'Light';
}
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'graphite' : 'light';
  showTheme();
});
showTheme();
