import { useEffect, useState } from 'react';
import { machinePrompt } from '../../shared/machine.ts';
import { SetupIcon } from './SetupIcon.tsx';

const tasks = [
  {
    icon: 'website',
    label: 'Website or API',
    detail: 'Check uptime and response time for a public URL or port.',
    path: '/app#monitors?new=1',
    prompt:
      'Monitor a website using https://pninefive.xyz/get-started.md. Ask for the endpoint first.',
  },
  {
    icon: 'server',
    label: 'Computer or server',
    detail: 'Track CPU, memory, disk space and network usage.',
    path: '/app#infrastructure',
    prompt: machinePrompt + ' Ask which machine first.',
  },
  {
    icon: 'project',
    label: 'GitHub project',
    detail: 'Pick a repository and monitor its deployed service.',
    path: '/app#monitors?github',
    prompt:
      'Monitor this GitHub project using https://pninefive.xyz/get-started.md. Show the plan first.',
  },
] as const;

const card = [
  'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center content-start gap-x-3',
  'rounded-[3px] border border-line-strong bg-panel p-6 text-left text-text shadow-[var(--glass-shadow)]',
  'cursor-pointer hover:border-(--console-purple) focus-visible:border-(--console-purple)',
  'motion:transition-transform motion:hover:-translate-y-[2px] below-60rem:p-4',
  'below-48rem:grid-cols-[48px_minmax(0,1fr)_auto] below-48rem:px-3.5 below-48rem:py-[18px]',
].join(' ');

export function AgentSetup() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'Dashboard' | 'AI assistant'>('Dashboard');
  const assistant = mode === 'AI assistant';
  const [notice, setNotice] = useState('');
  const [fallback, setFallback] = useState('');
  useEffect(() => setReady(true), []);

  async function copy(task: (typeof tasks)[number]) {
    setNotice('');
    setFallback('');
    try {
      await navigator.clipboard.writeText(task.prompt);
      setNotice(task.label + ' prompt copied. Paste it into your assistant.');
    } catch {
      setNotice('Copy the prompt below and paste it into your assistant.');
      setFallback(task.prompt);
    }
  }

  return (
    <section
      className="wrap ai-setup border-b border-line pt-12 pb-[54px] below-48rem:pt-8 below-48rem:pb-9"
      id="ai"
      aria-labelledby="setup-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 below-48rem:mb-[18px]">
        <h2
          id="setup-heading"
          className="text-[clamp(1.5625rem,3vw,2.375rem)] leading-[1.15] tracking-[-.07em] font-[770]"
        >
          Start monitoring<span className="text-(--console-purple)">.</span>
        </h2>
        <div
          className="flex p-[3px] bg-panel border border-line-strong rounded-[3px] below-48rem:w-full"
          role="group"
          aria-label="Setup method"
        >
          {(['Dashboard', 'AI assistant'] as const).map((label) => (
            <button
              type="button"
              key={label}
              disabled={!ready}
              aria-pressed={mode === label}
              className="border-0 below-48rem:flex-1 min-w-0 cursor-pointer px-3.5 py-2 text-[.8125rem] font-[650] bg-transparent text-muted hover:text-text aria-pressed:bg-action aria-pressed:text-action-ink! below-48rem:px-1 below-48rem:min-h-[40px]"
              onClick={() => {
                setMode(label);
                setNotice('');
                setFallback('');
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 below-48rem:grid-cols-1 below-48rem:gap-3">
        {tasks.map((task) => {
          const content = (
            <>
              <SetupIcon name={task.icon} />
              <span
                aria-hidden="true"
                className="text-muted text-[1.625rem] leading-none font-[650] below-48rem:col-start-3 below-48rem:row-start-1 below-48rem:row-span-2 below-48rem:text-[1.25rem]"
              >
                {assistant ? '⧉' : '→'}
              </span>
              <strong className="col-span-full mt-[22px] text-[1.3125rem] leading-[1.3] tracking-[-.055em] font-[740] below-60rem:text-[1.125rem] below-48rem:col-[2/3] below-48rem:mt-0 below-48rem:text-[1.0625rem]">
                {task.label}
              </strong>
              <span className="col-span-full mt-1.5 text-muted text-[.875rem] leading-[1.55] font-normal tracking-[-.035em] text-pretty below-60rem:text-[.8125rem] below-48rem:col-[2/3] below-48rem:mt-1">
                {assistant ? task.prompt : task.detail}
              </span>
            </>
          );
          return assistant ? (
            <button
              type="button"
              className={card}
              key={task.icon}
              aria-label={'Copy prompt for ' + task.label}
              onClick={() => copy(task)}
            >
              {content}
            </button>
          ) : (
            <a key={task.icon} href={task.path} className={card}>
              {content}
            </a>
          );
        })}
      </div>
      {assistant && (
        <div role="status" className="mt-5 text-[.875rem]">
          {notice || 'Choose a prompt to copy into your assistant.'}
          {fallback && (
            <code className="block mt-2 select-all">{fallback}</code>
          )}
        </div>
      )}
    </section>
  );
}
