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
      <fieldset className="agent-os">
        <legend>Target operating system</legend>
        <div>
          {(Object.keys(systems) as System[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={os === key}
              onClick={() => choose(key)}
            >
              {systems[key].label}
            </button>
          ))}
        </div>
      </fieldset>
      {os === 'linux' && (
        <label className="checkbox">
          <Input
            type="checkbox"
            checked={native}
            onChange={(e) => setNative(e.target.checked)}
          />
          Native systemd installation
        </label>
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
      <div className="grid gap-[.4rem] p-[.9rem] [border:1px_solid_var(--line)] bg-surface [&_small]:text-muted">
        <strong>{agent.version ?? 'Version unknown'} · Stable</strong>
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
      </div>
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
      {failure && <p role="alert">{failure}</p>}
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
        <label className="checkbox">
          <Input
            name="automatic"
            type="checkbox"
            defaultChecked={policy.automatic}
          />
          Automatic updates
        </label>
        <p className="hint">
          Install signed stable releases in stages. Turn off to check only and
          apply updates yourself.
        </p>
        <details open={!!(policy.pin || policy.windowUTC)}>
          <summary>Version pin and maintenance window</summary>
          <label>
            Version pin
            <Input
              name="pin"
              placeholder="Latest stable"
              defaultValue={policy.pin}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <p className="hint">
            Pin to an exact version, such as{' '}
            {agent.version || agentRelease.version}. Clear to follow stable
            releases.
          </p>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 below-430px:grid-cols-[1fr] [&_:is(label,input)]:min-w-0 [&_:is(label,input)]:max-w-full">
            <label>
              Start · UTC
              <Input type="time" name="from" defaultValue={from} />
            </label>
            <label>
              End · UTC
              <Input type="time" name="until" defaultValue={until} />
            </label>
          </div>
          <p className="hint">
            Daily, at least five minutes. Overnight windows are supported. Leave
            both blank for any time.
          </p>
        </details>
      </ActionForm>
      {!demo && !policy.automatic && (
        <details>
          <summary>Update manually</summary>
          <HostCommand server={server} enable={false} />
        </details>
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
        <p role="alert">
          Settings unavailable. Refresh this machine before trying again.
        </p>
      ) : (
        <HostCommand server={server} enable />
      )}
    </Dialog>
  );
}
