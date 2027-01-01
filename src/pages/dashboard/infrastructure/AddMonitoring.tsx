import { useEffect, useRef, useState } from 'react';
import { CopyValue } from '../../../components/forms.tsx';

import { importHash } from '../github/callback.ts';
import { parseInventory, providers, type Provider } from './cloud.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { NativeSelect, Textarea } from '../../../ui/shadcn/input.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

// A two-line destination: name, a muted note, and an arrow at the end.
const choice =
  "grid h-auto w-full grid-cols-[minmax(0,1fr)_auto] justify-items-start gap-x-3 gap-y-1 px-4 py-3 text-left font-semibold whitespace-normal after:col-start-2 after:row-span-2 after:row-start-1 after:self-center after:content-['→']";
const choiceNote = 'col-start-1 font-normal text-muted';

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
      <ToggleGroup
        type="single"
        aria-label="Cloud provider"
        value={provider}
        onValueChange={(value) => {
          const next = (Object.keys(providers) as Provider[]).find(
            (p) => p === value,
          );
          if (!next) return;
          choose(next);
          show([]);
          fail('');
          select('');
        }}
      >
        {(Object.keys(providers) as Provider[]).map((p) => (
          <ToggleGroupItem key={p} value={p}>
            {providers[p].label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p>
        Use your existing remote session on the VM. Check the account and
        hostname before installing. No cloud keys needed.
      </p>
      {!targets.length && (
        <Collapsible key={provider}>
          <DisclosureTrigger className="w-full justify-start">
            Find a VM with {item.label}
          </DisclosureTrigger>
          <CollapsibleContent className="grid gap-3">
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
                  Paste only its JSON output. This list stays in the browser
                  until you close setup. Never paste credentials.
                </p>
                <Label className="grid">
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
                </Label>
              </>
            )}
            {failure && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{failure}</AlertDescription>
              </Alert>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}
      <div className="grid gap-[.6rem] min-w-0 [overflow-wrap:anywhere] [&_select]:w-full [&_select]:min-w-0 [&_p]:m-0">
        {targets.length > 0 && (
          <Label className="grid">
            {selected ? 'Change VM' : 'Choose a VM'}
            <NativeSelect
              ref={picker}
              value={selected}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Select an instance</option>
              {targets.map((row) => (
                <option key={row}>{row}</option>
              ))}
            </NativeSelect>
          </Label>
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
          <div className="grid gap-2">
            {!ai && allowGitHub && (
              <Button
                variant="secondary"
                className={choice}
                onClick={() => {
                  close();
                  location.hash = importHash;
                }}
              >
                Import from GitHub
                <small className={choiceNote}>
                  Find a deployed service or resume setup.
                </small>
              </Button>
            )}
            {!ai && (
              <Button
                variant="secondary"
                className={choice}
                onClick={() => start('new-monitor')}
              >
                New monitor
                <small className={choiceNote}>
                  Website, TCP port or scheduled job. No agent required.
                </small>
              </Button>
            )}
            <Button
              variant="secondary"
              className={choice}
              onClick={() => choose(false)}
            >
              Server only
              <small className={choiceNote}>
                Device uptime, CPU, memory and disk.
              </small>
            </Button>
            <Button
              variant="secondary"
              className={choice}
              onClick={() => choose(true)}
            >
              Server + public check
              <small className={choiceNote}>
                Server monitoring plus one public URL or TCP port.
              </small>
            </Button>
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
            <div className="grid gap-2">
              <Button
                variant="secondary"
                className={choice}
                onClick={() =>
                  start(ai ? 'ai-local' : 'add-server', 'This computer', both)
                }
              >
                This computer
                <small className={choiceNote}>
                  Use an assistant or install manually.
                </small>
              </Button>
              <Button
                variant="secondary"
                className={choice}
                onClick={() =>
                  start(ai ? 'ai-remote' : 'add-cloud', 'Remote server', both)
                }
              >
                Remote server or VPS
                <small className={choiceNote}>
                  Use a trusted session on the target machine.
                </small>
              </Button>
              <Button
                variant="secondary"
                className={choice}
                onClick={() => set('cloud')}
              >
                Cloud VM
                <small className={choiceNote}>
                  Find an instance with AWS, Google Cloud or Azure.
                </small>
              </Button>
              {!ai && (
                <Button
                  variant="secondary"
                  className={choice}
                  onClick={() => start('add-docker', undefined, both)}
                >
                  Docker host
                  <small className={choiceNote}>
                    Manual setup with container metrics.
                  </small>
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </Dialog>
  );
}
