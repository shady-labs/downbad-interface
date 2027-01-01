import { useEffect, useRef, useState } from 'react';
import { CopyValue } from '../../../components/forms.tsx';

import { importHash } from '../github/callback.ts';
import { parseInventory, providers, type Provider } from './cloud.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Textarea } from '../../../ui/shadcn/input.tsx';

type Start = (
  command:
    | 'new-monitor'
    | 'add-server'
    | 'add-cloud'
    | 'add-docker'
    | 'ai-local'
    | 'ai-remote',
  target?: string,
  both?: boolean,
) => void;

export function CloudVM({ start, demo }: { start: Start; demo: boolean }) {
  const [provider, choose] = useState<Provider>('AWS');
  const [targets, show] = useState<string[]>([]);
  const [failure, fail] = useState('');
  const [selected, select] = useState('');
  const picker = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (targets.length) picker.current?.focus();
  }, [targets]);
  const item = providers[provider];
  function load(raw: string) {
    fail('');
    select('');
    show([]);
    try {
      show(parseInventory(provider, raw));
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      <div className="actions">
        {(Object.keys(providers) as Provider[]).map((p) => (
          <Button
            key={p}
            variant="secondary"
            size="sm"
            aria-pressed={provider === p}
            onClick={() => {
              choose(p);
              show([]);
              fail('');
              select('');
            }}
          >
            {providers[p].label}
          </Button>
        ))}
      </div>
      <p>
        Use your existing remote session on the VM. Check the account and
        hostname before installing. No cloud keys needed.
      </p>
      {!targets.length && (
        <details key={provider}>
          <summary>Find a VM with {item.label}</summary>
          {demo ? (
            <Button variant="secondary" onClick={() => load(item.sample)}>
              Load sample inventory
            </Button>
          ) : (
            <>
              <p>
                Check your {item.scope}. In its signed-in shell, run this{' '}
                <a href={item.docs} target="_blank" rel="noreferrer">
                  read-only command ↗
                </a>
                . It lists VM identifiers and locations
                {provider === 'Azure' ? ' with resource groups' : ''}.
              </p>
              <CopyValue label="Inventory command" value={item.command} />
              <p className="hint">
                Paste only its JSON output. This list stays in the browser until
                you close setup. Never paste credentials.
              </p>
              <label>
                VM inventory
                <Textarea
                  rows={3}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={250000}
                  onChange={(e) => {
                    const raw = e.target.value;
                    e.target.value = '';
                    load(raw);
                  }}
                  placeholder="Paste JSON here"
                />
              </label>
            </>
          )}
          {failure && <p role="alert">{failure}</p>}
        </details>
      )}
      <div className="grid gap-[.6rem] min-w-0 [overflow-wrap:anywhere] [&_select]:w-full [&_select]:min-w-0 [&_p]:m-0">
        {targets.length > 0 && (
          <label>
            {selected ? 'Change VM' : 'Choose a VM'}
            <select
              ref={picker}
              value={selected}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Select an instance</option>
              {targets.map((row) => (
                <option key={row}>{row}</option>
              ))}
            </select>
          </label>
        )}
        {selected && (
          <p role="status">
            <strong>{selected}</strong>
          </p>
        )}
        <Button
          variant="primary"
          disabled={!!failure || (!!targets.length && !selected)}
          onClick={() => start('add-cloud', selected || item.label)}
        >
          Continue to server setup
        </Button>
        {(!!failure || !!targets.length) && (
          <Button
            variant="ghost"
            onClick={() => {
              show([]);
              fail('');
              select('');
            }}
          >
            Clear list
          </Button>
        )}
      </div>
    </>
  );
}

export default function AddMonitoring({
  start,
  close,
  demo,
  initialStep,
  allowGitHub,
}: {
  allowGitHub: boolean;
  start: Start;
  close(): void;
  demo: boolean;
  initialStep?: 'cloud' | 'ai';
}) {
  const ai = initialStep === 'ai' && !demo;
  const [step, set] = useState<'pick' | 'server' | 'cloud'>(
    initialStep === 'cloud' ? 'cloud' : 'pick',
  );
  const [both, include] = useState(false);
  function choose(wantBoth: boolean) {
    include(wantBoth);
    set('server');
  }
  // Visible progress: what to monitor, where it runs, then the cloud finder when chosen.
  const steps = [
    ['pick', 'What to monitor'],
    ['server', 'Where it runs'],
    ...(step === 'cloud' ? [['cloud', 'Find the VM']] : []),
  ];
  return (
    <Dialog title={ai ? 'Set up with AI' : 'Add monitoring'} close={close}>
      <ol
        className="flex flex-wrap gap-x-4 gap-y-1 m-0 p-0 list-none text-[.75rem] text-muted"
        aria-label="Setup steps"
      >
        {steps.map(([key, label], index) => (
          <li
            key={key}
            aria-current={key === step ? 'step' : undefined}
            className="aria-[current=step]:text-text aria-[current=step]:font-[600]"
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      {step === 'pick' ? (
        <>
          <p>{ai ? 'Choose what to monitor.' : 'What do you need?'}</p>
          <div className="target-list">
            {!ai && allowGitHub && (
              <button
                onClick={() => {
                  close();
                  location.hash = importHash;
                }}
              >
                Import from GitHub
                <small>Find a deployed service or resume setup.</small>
              </button>
            )}
            {!ai && (
              <button onClick={() => start('new-monitor')}>
                New monitor
                <small>
                  Website, TCP port or scheduled job. No agent required.
                </small>
              </button>
            )}
            <button onClick={() => choose(false)}>
              Server only<small>Device uptime, CPU, memory and disk.</small>
            </button>
            <button onClick={() => choose(true)}>
              Server + public check
              <small>Server monitoring plus one public URL or TCP port.</small>
            </button>
          </div>
          <p className="hint">
            Already connected?{' '}
            <a href="#infrastructure" onClick={close}>
              Choose your server
            </a>{' '}
            and select Add uptime check.
          </p>
        </>
      ) : (
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set(step === 'cloud' ? 'server' : 'pick')}
          >
            ← Back
          </Button>
          <h3>{both ? 'Server + public check' : 'Server only'}</h3>
          {both && (
            <p>
              Browser setup can connect both in one approval. With a manual
              install, add the uptime check after the first report.
            </p>
          )}
          {step === 'server' && <p>Where will the agent run?</p>}
          {step === 'cloud' ? (
            <CloudVM
              start={(action, target) =>
                start(ai ? 'ai-remote' : action, target, both)
              }
              demo={demo}
            />
          ) : (
            <div className="target-list">
              <button
                onClick={() =>
                  start(ai ? 'ai-local' : 'add-server', 'This computer', both)
                }
              >
                This computer
                <small>Use an assistant or install manually.</small>
              </button>
              <button
                onClick={() =>
                  start(ai ? 'ai-remote' : 'add-cloud', 'Remote server', both)
                }
              >
                Remote server or VPS
                <small>Use a trusted session on the target machine.</small>
              </button>
              <button onClick={() => set('cloud')}>
                Cloud VM
                <small>Find an instance with AWS, Google Cloud or Azure.</small>
              </button>
              {!ai && (
                <button onClick={() => start('add-docker', undefined, both)}>
                  Docker host<small>Manual setup with container metrics.</small>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </Dialog>
  );
}
