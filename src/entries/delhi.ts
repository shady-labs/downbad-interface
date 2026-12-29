import { readDelhiChecks } from '../pages/delhi/healthResults.ts';

const el = (id: string) => document.getElementById(id)!;
const input = el('input') as HTMLTextAreaElement;
const options = document.querySelectorAll<HTMLButtonElement>('[data-os]');
function choose(os: string) {
  const win = os === 'Windows';
  for (const button of options)
    button.setAttribute('aria-pressed', String(button.dataset.os === os));
  el('win-box').hidden = !win;
  el('unix-box').hidden = win;
  el('shell').textContent = win ? 'PowerShell' : 'Terminal';
}
for (const button of options)
  button.addEventListener('click', () => choose(button.dataset.os!));
if (!/Android|Mobile/.test(navigator.userAgent)) {
  if (/Mac/.test(navigator.platform)) choose('macOS');
  else if (/Linux/.test(navigator.platform)) choose('Linux');
}

function refresh(example = false) {
  const data = readDelhiChecks(input.value);
  el('edit').hidden = !!data;
  el('example').hidden = !!input.value.trim();
  el('out').classList.add('sr');
  el('report').hidden = !data;
  el('out').textContent = data && !example ? data.summary : '';
  const message = el('message');
  message.textContent = '';
  document.querySelectorAll<SVGPathElement>('.node').forEach((node, i) => {
    const row = data?.results[i];
    if (!row || example) delete node.dataset.result;
    else node.dataset.result = row.status === '200' ? 'passed' : 'failed';
  });
  if (!data) {
    if (input.value.trim())
      message.textContent =
        'Paste exactly three http= lines, without prompts or other text.';
    return;
  }
  const { results, good, median } = data;
  el('score').textContent =
    (example ? 'Example · ' : '') + good + '/3 HTTP 200';
  el('median').textContent =
    median == null ? 'Check failed' : median + ' ms median';
  const peak = Math.max(1, ...results.map((r) => r.total));
  document.querySelectorAll<HTMLElement>('.reading-row').forEach((row, i) => {
    const r = results[i]!;
    row.querySelector('span')!.textContent = 'HTTP ' + r.status;
    row.querySelector('b')!.textContent = r.total + ' ms';
    row.dataset.result = r.status === '200' ? 'passed' : 'failed';
    const blocks = row.querySelectorAll('.blocks i');
    const filled = Math.round((r.total / peak) * blocks.length);
    blocks.forEach((block, n) => block.classList.toggle('filled', n < filled));
  });
  el('copyresult').hidden = example;
  el('reset').textContent = example ? 'Use my results' : 'Clear';
  message.textContent = example
    ? 'Sample data only. No requests were sent.'
    : 'Add the time, OS, connection and VPN status to the summary before sharing privately.';
  el(example ? 'reset' : 'copyresult').focus({ preventScroll: true });
}
input.addEventListener('input', () => refresh());
el('example').addEventListener('click', () => {
  input.value = ['0.092', '0.128', '0.106']
    .map((t) => 'http=200 first=0.080 total=' + t)
    .join('\n');
  refresh(true);
});
function clearResults() {
  input.value = '';
  refresh();
  el('score').textContent = el('median').textContent = '';
  for (const node of document.querySelectorAll(
    '.reading-row span,.reading-row b',
  ))
    node.textContent = '';
  for (const block of document.querySelectorAll('.blocks .filled'))
    block.classList.remove('filled');
}
window.addEventListener('pagehide', clearResults);
el('reset').addEventListener('click', () => {
  clearResults();
  input.focus();
});
for (const button of document.querySelectorAll<HTMLButtonElement>(
  'button[data-copy]',
)) {
  const caption = button.querySelector('span')!;
  const label = caption.textContent;
  let timer: number;
  button.addEventListener('click', async () => {
    const source = el(button.dataset.copy!);
    try {
      await navigator.clipboard.writeText(source.textContent || '');
      caption.textContent = 'Copied';
    } catch {
      source.classList.remove('sr');
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      caption.textContent = 'Copy selection';
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      caption.textContent = label;
    }, 2000);
  });
}
el('print').addEventListener('click', () => window.print());
const root = document.documentElement;
el('theme').addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'graphite' : 'light';
});
const links = document.querySelectorAll<HTMLAnchorElement>('nav a');
function current() {
  let active = links[0];
  for (const link of links)
    if (
      el(link.hash.slice(1)).getBoundingClientRect().top <=
      document.querySelector('header')!.offsetHeight + 1
    )
      active = link;
  if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1)
    active = links[links.length - 1];
  for (const link of links)
    link.setAttribute('aria-current', link === active ? 'location' : 'false');
}
window.addEventListener('scroll', current, { passive: true });
current();
