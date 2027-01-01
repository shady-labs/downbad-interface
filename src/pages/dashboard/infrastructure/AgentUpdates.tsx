import agentRelease from '../../../shared/agent-release.json' with { type: 'json' };
import { useState } from 'react';
import type {
  AgentUpdate,
  Server,
  UpdatePolicy,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { errorMessage } from '../../../shared/http.ts';
import { ActionForm, CopyValue } from '../../../components/forms.tsx';
import { time } from '../../../shared/time.ts';
import { systems, updateCommand, type System } from './installation.ts';
import { updatePolicy } from './updatePolicy.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Input } from '../../../ui/shadcn/input.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Switch } from '../../../ui/shadcn/switch.tsx';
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
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '../../../ui/shadcn/alert.tsx';

const status: Record<NonNullable<AgentUpdate['state']>, string> = {
  idle: 'Waiting for a check',
  checking: 'Checking for updates',
  current: 'Up to date',
  available: 'Update available',
  scheduled: 'Scheduled',
  updating: 'Updating',
  failed: 'Update failed',
  rolled_back: 'Rolled back',
};

function HostCommand({ server, enable }: { server: Server; enable: boolean }) {
  const agent = server.agent;
  const initial =
    agent?.kind === 'macos'
      ? 'darwin'
      : agent?.kind === 'windows'
        ? 'windows'
        : agent?.kind
          ? 'linux'
          : server.history.at(-1)?.os;
  const [os, choose] = useState<System | undefined>(initial);
  const [native, setNative] = useState(agent?.kind === 'linux');
  return (
    <>
      <p>
        Run once on <strong>{server.name}</strong> to{' '}
        {enable
          ? 'upgrade your running agent and schedule automatic stable updates.'
          : 'apply the saved target now, even outside the maintenance window.'}{' '}
        Keep your existing server and history.
      </p>
      <div className="grid gap-2">
        <span id="agent-os-label" className="text-sm font-semibold">
          Target operating system
        </span>
        <ToggleGroup
          type="single"
          aria-labelledby="agent-os-label"
          value={os ?? ''}
          onValueChange={(value) => {
            const next = (Object.keys(systems) as System[]).find(
              (key) => key === value,
            );
            if (next) choose(next);
          }}
          className="grid w-full grid-cols-3 below-430px:grid-cols-1"
        >
          {(Object.keys(systems) as System[]).map((key) => (
            <ToggleGroupItem
              key={key}
              value={key}
              className="min-w-0 whitespace-normal"
            >
              {systems[key].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {os === 'linux' && (
        <Label>
          <Checkbox
            checked={native}
            onCheckedChange={(checked) => setNative(checked === true)}
          />
          Native systemd installation
        </Label>
      )}
      {os && (
        <>
          <p className="hint">
            {os === 'linux'
              ? native
                ? 'Use root only for downbad-agent.service running the root-owned /opt/downbad-agent/overline-agent in mode 0755.'
                : 'Use the original Docker account with an owner-controlled home. Requires a user systemd session or active cron.'
              : os === 'darwin'
                ? 'Use Terminal as the signed-in user, without sudo.'
                : 'Use PowerShell as Administrator. The scheduled updater runs as SYSTEM.'}{' '}
            This verifies the download before it runs.
          </p>
          <CopyValue
            key={os + String(native)}
            label={enable ? 'Enable updates command' : 'Manual update command'}
            value={updateCommand(os, enable ? 'enable' : 'apply', native)}
          />
        </>
      )}
    </>
  );
}

type Props = {
  server: Server;
  api: Request;
  demo: boolean;
  refresh(): void;
  close(): void;
};
function Settings({
  server,
  api,
  demo,
  refresh,
  close,
  policy,
}: { policy: UpdatePolicy } & Props) {
  const agent = server.agent!;
  const endpoint = '/servers/' + encodeURIComponent(server.id) + '/updates';
  const [checking, check] = useState(false);
  const [failure, fail] = useState('');
  const [requested, queue] = useState(0);
  const pending = Math.max(policy.checkId, requested) > (agent.checkId ?? 0);
  const [from, until] = policy.windowUTC.split('-');
  async function checkNow() {
    check(true);
    fail('');
    try {
      const result = await api<UpdatePolicy>(endpoint, 'POST', { check: true });
      queue(result.checkId);
      refresh();
    } catch (error) {
      fail(errorMessage(error));
    } finally {
      check(false);
    }
  }
  return (
    <>
      <h3>Check version</h3>
      <p className="hint">
        Request a version check on the next report. Your saved update schedule
        still applies.
      </p>
      <Alert className="gap-y-1.5 bg-surface [&_small]:text-muted">
        <AlertTitle>{agent.version ?? 'Version unknown'} · Stable</AlertTitle>
        <AlertDescription className="text-text">
          <span role="status">
            {pending && agent.state !== 'checking'
              ? 'Check requested'
              : status[agent.state ?? 'idle']}
          </span>
          {pending &&
            (agent.state === 'failed' || agent.state === 'rolled_back') && (
              <small>Last outcome · {status[agent.state]}</small>
            )}
          {agent.latest && agent.latest !== agent.version && (
            <span>Target release · {agent.latest}</span>
          )}
          <small>Last checked · {time(agent.checkedAt)}</small>
          <small>Last updated · {time(agent.updatedAt)}</small>
        </AlertDescription>
      </Alert>
      {server.state === 'offline' && (
        <p className="hint">
          Offline · Changes wait for the machine to reconnect.
        </p>
      )}
      {(agent.state === 'failed' || agent.state === 'rolled_back') && (
        <p className="hint">
          Verify the running version and last report. Check the saved pin and
          local updater before retrying.{' '}
          <a href="/docs#servers" target="_blank" rel="noreferrer">
            Troubleshooting ↗
          </a>
        </p>
      )}
      <div className="actions">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={
            checking ||
            pending ||
            agent.state === 'checking' ||
            agent.state === 'updating'
          }
          onClick={() => void checkNow()}
        >
          Check for updates
        </Button>
        <a href="/source/agent/releases" target="_blank" rel="noreferrer">
          Changelog ↗
        </a>
      </div>
      {failure && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <h3>Update schedule</h3>
      <ActionForm
        label="Save settings"
        close={close}
        submit={async (data) => {
          await api(endpoint, 'POST', updatePolicy(data, agent.version));
          refresh();
          close();
        }}
      >
        <Label>
          <Switch name="automatic" defaultChecked={policy.automatic} />
          Automatic updates
        </Label>
        <p className="hint">
          Install signed stable releases in stages. Turn off to check only and
          apply updates yourself.
        </p>
        <Collapsible defaultOpen={!!(policy.pin || policy.windowUTC)}>
          <DisclosureTrigger>
            Version pin and maintenance window
          </DisclosureTrigger>
          {/* Mounted while closed so the saved pin and window still submit. */}
          <CollapsibleContent
            forceMount
            className="grid gap-3 data-[state=closed]:hidden"
          >
            <Label className="grid">
              Version pin
              <Input
                name="pin"
                placeholder="Latest stable"
                defaultValue={policy.pin}
                autoComplete="off"
                spellCheck={false}
              />
            </Label>
            <p className="hint">
              Pin to an exact version, such as{' '}
              {agent.version || agentRelease.version}. Clear to follow stable
              releases.
            </p>
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 below-430px:grid-cols-[1fr] [&_:is(label,input)]:min-w-0 [&_:is(label,input)]:max-w-full">
              <Label className="grid">
                Start · UTC
                <Input type="time" name="from" defaultValue={from} />
              </Label>
              <Label className="grid">
                End · UTC
                <Input type="time" name="until" defaultValue={until} />
              </Label>
            </div>
            <p className="hint">
              Daily, at least five minutes. Overnight windows are supported.
              Leave both blank for any time.
            </p>
          </CollapsibleContent>
        </Collapsible>
      </ActionForm>
      {!demo && !policy.automatic && (
        <Collapsible>
          <DisclosureTrigger>Update manually</DisclosureTrigger>
          <CollapsibleContent className="grid gap-3">
            <HostCommand server={server} enable={false} />
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}

export function AgentUpdates(props: Props) {
  const { server, close, demo } = props;
  const policy = server.updatePolicy;
  return (
    <Dialog title="Agent updates" close={close}>
      <p>
        <strong>{server.name}</strong>
        {demo ? ' · Simulated settings' : ''}
      </p>
      {server.agent?.managed && policy ? (
        <Settings
          key={JSON.stringify([policy.automatic, policy.pin, policy.windowUTC])}
          {...props}
          policy={policy}
        />
      ) : demo ? (
        <p>Updates unavailable in this simulation.</p>
      ) : server.agent?.managed ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            Settings unavailable. Refresh this machine before trying again.
          </AlertDescription>
        </Alert>
      ) : (
        <HostCommand server={server} enable />
      )}
    </Dialog>
  );
}
