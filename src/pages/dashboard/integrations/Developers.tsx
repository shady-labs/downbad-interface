import { announceChange, useAccessChanges } from '../../../shared/access.ts';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Heading, Table } from '../../../components/layout.tsx';
import { Loading, Pill } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  DeveloperKey,
  DeveloperOverview,
  IssuedKey,
} from '../../../shared/contracts.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Explorer, Guide, MCP, tabGroup } from './DeveloperTools.tsx';
import { CodeSnippet } from '../../../components/forms.tsx';
import type { FeatureProps } from '../contracts.ts';

import { AssistantActivity } from './AssistantActivity.tsx';
import { Connections, Consent, LastTool, scopeList } from './Connections.tsx';
import { requestID } from '../../../shared/connection.ts';
import { approvalsHash, useActivity } from './ActivityFeed.tsx';
import { CLI } from './CLI.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Input } from '../../../ui/shadcn/input.tsx';

const sections = [
  'Automation',
  'API keys',
  'Connections',
  'Assistant activity',
  'MCP',
  'CLI',
  'Skills',
  'Monitoring as code',
  'API explorer',
  'Deployments',
  'Audit log',
] as const;
type Section = (typeof sections)[number];
const groups = [
  { name: 'Assistants', items: ['MCP', 'Skills'] },
  {
    name: 'API & CLI',
    items: [
      'Automation',
      'API keys',
      'CLI',
      'Monitoring as code',
      'API explorer',
      'Deployments',
    ],
  },
  { name: 'Connections', items: ['Connections'] },
  { name: 'Activity', items: ['Assistant activity', 'Audit log'] },
] satisfies { name: string; items: [Section, ...Section[]] }[];
const links: Record<Section, string> = {
  Automation: '#developers?automation',
  MCP: '#developers?mcp',
  Skills: '#developers?skills',
  'API keys': '#developers?api',
  CLI: '#developers?cli',
  'Monitoring as code': '#developers?config',
  'API explorer': '#developers?explorer',
  Deployments: '#developers?deployments',
  Connections: '#developers?connections',
  'Assistant activity': approvalsHash,
  'Audit log': '#developers?audit',
};
function currentTab(): Section {
  return sections.find((name) => links[name] === location.hash) ?? 'MCP';
}
type Dialog =
  | { kind: 'issue' }
  | { kind: 'issued'; token: string }
  | { kind: 'revoke'; key: DeveloperKey }
  | { kind: 'deployment' };
const automation: [Section, string][] = [
  ['API keys', 'Give a script scoped access.'],
  ['CLI', 'Install and verify the command line.'],
  ['API explorer', 'Test a read request.'],
  ['Monitoring as code', 'Preview configuration changes.'],
  ['Deployments', 'Add a release marker to monitor history.'],
];
const resources = [
  'monitors',
  'incidents',
  'servers',
  'alerts',
  'status',
  'deployments',
];

const permissions = `grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-[.8rem] min-w-0 m-0 p-[.8rem] border border-line
  [&_legend]:font-[600] [&_legend]:text-[.85rem] [&_label]:flex [&_label]:items-center`;

function Permissions() {
  const [writes, setWrites] = useState(false);
  const [reads, setReads] = useState(['monitors']);
  const [edits, setEdits] = useState<string[]>([]);
  function preset(resource: string) {
    setReads([resource]);
    setWrites(false);
    setEdits([]);
  }
  return (
    <>
      <p className="hint">
        Read presets replace all selections, including writes.
      </p>
      <div className="actions" role="group" aria-label="Read presets">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => preset('monitors')}
        >
          Monitor reports
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => preset('servers')}
        >
          Server health
        </Button>
      </div>
      <fieldset className={permissions}>
        <legend>Read access</legend>
        {resources.map((value) => (
          <label key={value}>
            <Input
              type="checkbox"
              name="scopes"
              value={value + ':read'}
              checked={reads.includes(value)}
              onChange={(event) =>
                setReads(
                  event.target.checked
                    ? [...reads, value]
                    : reads.filter((read) => read !== value),
                )
              }
            />
            {value}:read
          </label>
        ))}
      </fieldset>
      <label className="flex items-center">
        <Input
          type="checkbox"
          checked={writes}
          onChange={(event) => {
            setWrites(event.target.checked);
            setEdits([]);
          }}
        />
        Grant additional REST write permissions
      </label>
      {writes && (
        <fieldset className={permissions}>
          <legend>Allow creation and updates</legend>
          {resources
            .filter((value) => value !== 'servers')
            .map((value) => (
              <label key={value}>
                <Input
                  type="checkbox"
                  name="scopes"
                  value={value + ':write'}
                  checked={edits.includes(value)}
                  onChange={(event) =>
                    setEdits(
                      event.target.checked
                        ? [...edits, value]
                        : edits.filter((edit) => edit !== value),
                    )
                  }
                />
                {value}:write
              </label>
            ))}
        </fieldset>
      )}
      <div
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] items-center gap-4 p-4 border border-line bg-panel text-[.875rem] [overflow-wrap:anywhere]"
        role="status"
      >
        <span>Read · {['project identity', ...reads].join(', ')}</span>
        <span>Write · {edits.length ? edits.join(', ') : 'none'}</span>
      </div>
    </>
  );
}

function Keys({
  data,
  revoke,
  embedded,
}: {
  data: DeveloperOverview;
  embedded?: boolean;
  revoke(key: DeveloperKey): void;
}) {
  const now = Date.now();
  const [history, showHistory] = useState(false);
  const scripts = data.keys.filter((k) => !k.client || k.client === 'key');
  const active = (key: DeveloperKey) => !key.revoked && key.expires > now;
  return (
    <>
      <h2>API keys</h2>
      {embedded ? (
        <p className="hint">
          Keys work independently of browser grants. Revoking a shared key
          disconnects every client using it.
        </p>
      ) : (
        <p className="hint">
          Active credentials · {data.keys.filter(active).length} / 25 shared by
          scripts and <a href="#developers?connections">connected clients</a>.
        </p>
      )}
      {scripts.some((k) => !active(k)) && (
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={history}
          onClick={() => showHistory(!history)}
        >
          {history ? 'Active only' : 'Show inactive keys'}
        </Button>
      )}
      <Table
        title="Script keys"
        columns={['Key', 'Permissions', 'Last used', 'Expires', 'Access']}
        rows={scripts
          .filter((k) => history || active(k))
          .map((key) => ({
            id: key.id,
            cells: [
              <>
                <strong>{key.name}</strong>
                <small>
                  #{key.id.slice(0, 8)} · {time(key.created)}
                </small>
              </>,
              <div className={scopeList + ' max-w-[20rem]'}>
                {key.scopes.map((scope) => (
                  <code key={scope}>{scope}</code>
                ))}
              </div>,
              <>
                {time(key.lastUsed)}
                {key.lastTool && <LastTool item={key} />}
              </>,
              time(key.expires),
              key.revoked ? (
                <Pill state="paused">Revoked</Pill>
              ) : key.expires <= now ? (
                <Pill state="paused">Expired</Pill>
              ) : (
                <Button variant="danger" size="sm" onClick={() => revoke(key)}>
                  Revoke
                </Button>
              ),
            ],
          }))}
      />
      <p className="hint">
        Use a separate key per integration. Each key is limited to 120 requests
        per minute.
      </p>
    </>
  );
}

export default function Developers({
  api,
  demo,
  revision,
  workspace,
  workspaceName = workspace,
}: FeatureProps) {
  const activity = useActivity();
  const [client, setClient] = useState('Codex');
  const [expanded, setExpanded] = useState(false);
  const [request, setRequest] = useState(() =>
    demo ? '' : requestID(location.hash),
  );
  const [section, setSection] = useState<Section>(
    request ? 'Connections' : currentTab(),
  );
  const [notice, setNotice] = useState('');
  const [changed, showChange] = useState(false);
  const [dialog, setDialog] = useState<Dialog>();
  useEffect(() => {
    function onHash() {
      const next = demo ? '' : requestID(location.hash);
      setNotice('');
      showChange(false);
      setRequest(next);
      setDialog(undefined);
      setSection(next ? 'Connections' : currentTab());
    }
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [demo]);
  function chooseSection(next: Section) {
    if (request) {
      history.replaceState(null, '', links[next]);
      setSection(next);
    } else if (location.hash !== links[next]) {
      setSection(next);
      location.hash = links[next];
    }
  }
  const active = groups.find((group) =>
    (group.items as Section[]).includes(section),
  )!;
  const close = () => setDialog(undefined);
  const load = useCallback(
    (signal: AbortSignal) =>
      api<DeveloperOverview>('/developers', 'GET', undefined, signal),
    [api],
  );
  const { data, error, refresh } = useResource(load, revision, 30000, true);
  const [keyRevision, setKeyRevision] = useState(0);
  const resetKeys = useCallback(() => {
    setDialog(undefined);
    showChange(true);
    setKeyRevision((previous) => previous + 1);
    refresh();
  }, [refresh]);
  useAccessChanges('keys', !demo, resetKeys);
  // Invalidate the explorer when polling picks up a revocation from another device.
  const access =
    keyRevision +
    ':' +
    (data?.keys
      .filter((k) => !k.revoked && k.expires > Date.now())
      .map((k) => k.id)
      .sort()
      .join(',') ?? '');
  if (request)
    return (
      <>
        <Heading
          title="Review access"
          description="Only connect tools you started."
        />
        <Consent
          key={request}
          api={api}
          workspace={workspace}
          workspaceName={workspaceName}
          id={request}
          complete={(message, machine) => {
            if (requestID(location.hash) !== request) return;
            if (machine) {
              location.replace('#infrastructure');
              return;
            }
            chooseSection('Connections');
            setRequest('');
            setNotice(message);
            refresh();
          }}
        />
        <a href="#developers">Leave without approving</a>
      </>
    );
  return (
    <>
      <Heading
        title="Integrations"
        description="Connect tools and review project access."
      />
      <div
        className={
          tabGroup + ' below-60rem:grid below-60rem:grid-cols-[1fr_1fr]'
        }
        role="group"
        aria-label="Integrations"
      >
        {groups.map((group) => (
          <Button
            variant="plain"
            size="sm"
            key={group.name}
            aria-pressed={active === group}
            onClick={() => chooseSection(group.items[0])}
          >
            {group.name}
          </Button>
        ))}
      </div>
      {active.name === 'Activity' && (
        <div
          className={`actions mb-4 [&_button[aria-pressed=true]]:[background:var(--console-purple-panel)] [&_button[aria-pressed=true]]:text-text
      [&_button[aria-pressed=true]]:border-(--console-purple)`}
          role="group"
          aria-label={active.name}
        >
          {active.items.map((item) => (
            <Button
              variant="ghost"
              size="sm"
              key={item}
              aria-pressed={section === item}
              onClick={() => chooseSection(item)}
            >
              {item}
            </Button>
          ))}
        </div>
      )}
      {section === 'Automation' && (
        <>
          <div
            className={`grid grid-cols-[repeat(2,minmax(0,1fr))] gap-[.8rem] below-40rem:grid-cols-[minmax(0,1fr)]
        [&_.task-choice]:p-[1rem_1.25rem] [&_.task-choice]:text-[1rem] [&_small]:font-[400] [&_small]:text-[.8rem]`}
          >
            {automation.slice(0, 2).map(([name, hint]) => (
              <Button
                key={name}
                variant="secondary"
                className="task-choice"
                aria-label={name}
                onClick={() => chooseSection(name)}
              >
                {name}
                <small>{hint}</small>
              </Button>
            ))}
          </div>
          <div
            className={`grid mt-4 gap-1 [&_[data-slot=button]]:justify-between [&_[data-slot=button]]:text-left [&_[data-slot=button]]:flex-wrap [&_[data-slot=button]]:gap-[.25rem_1rem]
        [&_[data-slot=button]]:min-h-11 [&_[data-slot=button]]:border-b [&_[data-slot=button]]:border-b-line [&_small]:font-[400] [&_small]:text-muted`}
          >
            {automation.slice(2).map(([name, hint]) => (
              <Button
                key={name}
                variant="ghost"
                size="sm"
                aria-label={name}
                onClick={() => chooseSection(name)}
              >
                {name}
                <small>{hint}</small>
              </Button>
            ))}
            <Button asChild variant="ghost" size="sm">
              <a href="#alerts">Manage webhooks in Alerts</a>
            </Button>
          </div>
        </>
      )}
      {active.name === 'API & CLI' && section !== 'Automation' && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => chooseSection('Automation')}
        >
          ← All automation tools
        </Button>
      )}
      {section === 'Skills' && (
        <Button variant="ghost" size="sm" onClick={() => chooseSection('MCP')}>
          ← Assistants
        </Button>
      )}
      {section === 'API keys' && (
        <div className="actions">
          <Button
            variant="primary"
            onClick={() => setDialog({ kind: 'issue' })}
          >
            Create API key
          </Button>
          <p className="hint">
            Create and revoke credentials for scripts and automation.
          </p>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {!notice &&
        changed &&
        ['API keys', 'Connections', 'API explorer', 'MCP'].includes(
          section,
        ) && (
          <p role="status">
            Developer access changed. Check active keys before retrying.{' '}
            <Button
              type="button"
              variant="plain"
              size="sm"
              onClick={() => {
                showChange(false);
                refresh();
              }}
            >
              Refresh keys
            </Button>
          </p>
        )}
      {error && (
        <p role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </p>
      )}
      {!data &&
        !error &&
        ['API keys', 'Connections', 'Deployments', 'Audit log'].includes(
          section,
        ) && <Loading inline label="Loading developer tools…" />}
      {section === 'Connections' && (
        <>
          <p className="hint">
            Workspace · <bdi>{workspaceName}</bdi> · <bdi>{workspace}</bdi>
          </p>
          <Button variant="secondary" size="sm" onClick={refresh}>
            Refresh clients
          </Button>
          {data && (
            <>
              <Connections
                keys={data.keys}
                revoke={(key) => setDialog({ kind: 'revoke', key })}
              />
              <Keys
                data={data}
                embedded
                revoke={(key) => setDialog({ kind: 'revoke', key })}
              />
            </>
          )}
        </>
      )}
      {section === 'Assistant activity' && (
        <AssistantActivity
          api={api}
          workspace={workspace}
          workspaceName={workspaceName}
          revision={revision}
        />
      )}
      {data && section === 'API keys' && (
        <Keys
          data={data}
          revoke={(key) => setDialog({ kind: 'revoke', key })}
        />
      )}
      {data && section === 'Audit log' && (
        <>
          <div className="actions">
            <span className="hint">Most recent 100 events</span>
            <Button variant="secondary" size="sm" onClick={refresh}>
              Refresh
            </Button>
          </div>
          <Table
            title="API activity"
            columns={['Time', 'Key', 'Action']}
            rows={data.audit.map((entry, index) => ({
              id: entry.keyId + ':' + index,
              cells: [
                time(entry.created),
                <>
                  {entry.name}
                  <small>#{entry.keyId.slice(0, 8)}</small>
                </>,
                entry.action,
              ],
            }))}
          />
        </>
      )}
      {data && section === 'Deployments' && (
        <>
          <div className="actions">
            <Button
              variant="secondary"
              onClick={() => setDialog({ kind: 'deployment' })}
            >
              Record deployment
            </Button>
            <a href="/docs#deployments">CLI guide ↗</a>
          </div>
          <Table
            title="Project deployments"
            columns={['Time', 'Environment', 'Commit']}
            rows={data.deployments.map((event) => ({
              id: event.id,
              cells: [
                time(event.created),
                event.environment,
                <code>{event.commit}</code>,
              ],
            }))}
          />
          <p className="hint">
            Monitor history marks deployments across the project. The latest 500
            events are retained.
          </p>
          <CodeSnippet code="downbad deployments record --environment production --commit $(git rev-parse HEAD)" />
        </>
      )}
      {section === 'MCP' && (
        <>
          <MCP
            keys={data?.keys ?? []}
            refresh={refresh}
            client={client}
            expanded={expanded}
            setClient={setClient}
            setExpanded={setExpanded}
            key={access}
            api={api}
            demo={demo}
          />
          <details className="m-[1.25rem_0] [&_summary]:cursor-pointer [&_summary]:font-[600] [&_p]:m-[.75rem_0]">
            <summary>Optional skills</summary>
            <p>
              Skills give your assistant instructions without granting project
              access.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => chooseSection('Skills')}
            >
              Browse skills
            </Button>
          </details>
        </>
      )}
      {section === 'API explorer' && (
        <Explorer key={access} api={api} demo={demo} />
      )}
      {section === 'CLI' && <CLI demo={demo} />}
      {(section === 'Skills' || section === 'Monitoring as code') && (
        <Guide section={section} />
      )}
      {dialog?.kind === 'issue' && (
        <Dialog close={close} title="Create API key">
          <ActionForm
            close={close}
            label="Create key"
            submit={async (form) => {
              const scopes = form.getAll('scopes');
              if (!scopes.length)
                throw new Error('Choose at least one permission.');
              const issued = await api<IssuedKey>('/developers', 'POST', {
                name: field(form, 'name').trim(),
                scopes,
                expiresInDays: Number(field(form, 'expires')),
              });
              setDialog({ kind: 'issued', token: issued.token });
              refresh();
            }}
          >
            <div className="two-fields">
              <label>
                Key name
                <Input
                  name="name"
                  maxLength={64}
                  required
                  placeholder="Weekly report"
                />
              </label>
              <label>
                Expires in days
                <Input
                  name="expires"
                  type="number"
                  min={1}
                  max={365}
                  defaultValue={30}
                  required
                />
              </label>
            </div>
            <Permissions />
          </ActionForm>
        </Dialog>
      )}
      {dialog?.kind === 'issued' && (
        <Dialog close={close} title={demo ? 'Demo key' : 'Save your key now'}>
          <p>
            {demo
              ? 'This example cannot access a real project.'
              : 'Shown once. Save it in your secret manager. Never paste it into chat.'}
          </p>
          <CopyValue label="API key" value={dialog.token} />
          <div className="actions end">
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          </div>
        </Dialog>
      )}
      {dialog?.kind === 'revoke' && (
        <Dialog
          close={close}
          title={
            (dialog.key.client === 'mcp' || dialog.key.client === 'cli'
              ? 'Disconnect '
              : 'Revoke ') +
            dialog.key.name +
            '?'
          }
        >
          <ActionForm
            close={close}
            label={
              dialog.key.client === 'mcp' || dialog.key.client === 'cli'
                ? 'Disconnect client'
                : 'Revoke key'
            }
            submit={async () => {
              await api(
                '/developers/' + encodeURIComponent(dialog.key.id),
                'DELETE',
              );
              activity.refresh();
              if (!demo) announceChange('keys');
              resetKeys();
              setNotice(
                dialog.key.name +
                  ' · Access revoked. Other credentials remain active. ' +
                  (dialog.key.client === 'mcp' || dialog.key.client === 'cli'
                    ? 'Log in again to reconnect.'
                    : 'Create a new key to restore access.'),
              );
            }}
          >
            <p>
              Anything using{' '}
              <strong>
                {dialog.key.name} (#{dialog.key.id.slice(0, 8)})
              </strong>{' '}
              will lose access immediately.
            </p>
          </ActionForm>
        </Dialog>
      )}
      {dialog?.kind === 'deployment' && (
        <Dialog close={close} title="Record deployment">
          <ActionForm
            close={close}
            label="Record deployment"
            submit={async (form) => {
              await api('/deployments', 'POST', {
                environment: field(form, 'environment'),
                commit: field(form, 'commit'),
              });
              close();
              refresh();
            }}
          >
            <label>
              Environment
              <Input
                name="environment"
                defaultValue="production"
                required
                maxLength={64}
              />
            </label>
            <label>
              Commit hash
              <Input
                name="commit"
                required
                pattern="[0-9a-fA-F]{6,64}"
                placeholder="e.g. 8fe9061"
              />
            </label>
            <p className="hint">
              This adds a timestamp to project graphs. It won’t deploy any code.
            </p>
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
