import { Switch } from '../../../ui/shadcn/switch.tsx';
import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { announceChange, useAccessChanges } from '../../../shared/access.ts';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  DeveloperKey,
  DeveloperOverview,
  IssuedKey,
} from '../../../shared/contracts.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Explorer, Guide, MCP } from './DeveloperTools.tsx';
import { Widgets } from './Widgets.tsx';
import { integrationPages, type IntegrationPage } from './pages.ts';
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
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';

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
  'Widgets',
  'Audit log',
] as const;
type Section = (typeof sections)[number];
// The sidebar picks the page; a page with several views switches inside it.
const pageOf: Record<Section, IntegrationPage> = {
  MCP: 'agents',
  Skills: 'agents',
  Connections: 'agents',
  Automation: 'api',
  'API keys': 'api',
  CLI: 'api',
  'Monitoring as code': 'api',
  'API explorer': 'api',
  Deployments: 'api',
  Widgets: 'widgets',
  'Assistant activity': 'activity',
  'Audit log': 'activity',
};
const pageCopy: Record<IntegrationPage, string> = {
  agents: 'Let Claude, Codex or Cursor read this project and propose changes.',
  api: 'Script access, the command line and configuration as code.',
  widgets: 'Show a server’s readings on another site.',
  activity: 'What assistants proposed and what scripts and tools did.',
};
const activityViews: [Section, string][] = [
  ['Assistant activity', 'Assistant changes'],
  ['Audit log', 'API calls'],
];
const links: Record<Section, string> = {
  Automation: '#developers?automation',
  MCP: '#developers?mcp',
  Skills: '#developers?skills',
  'API keys': '#developers?api',
  CLI: '#developers?cli',
  'Monitoring as code': '#developers?config',
  'API explorer': '#developers?explorer',
  Deployments: '#developers?deployments',
  Widgets: '#developers?widgets',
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

// A quiet panel instead of the fieldset's box; the floated legend becomes an
// ordinary first row inside it.
const permissions = `grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-[.8rem] min-w-0 m-0 p-[.8rem] border-0 rounded-md bg-background
  [&_legend]:float-left [&_legend]:col-span-full [&_legend]:p-0 [&_legend]:font-[600] [&_legend]:text-[.85rem]`;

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
          <Label key={value}>
            <Checkbox
              name="scopes"
              value={value + ':read'}
              checked={reads.includes(value)}
              onCheckedChange={(checked) =>
                setReads(
                  checked === true
                    ? [...reads, value]
                    : reads.filter((read) => read !== value),
                )
              }
            />
            {value}:read
          </Label>
        ))}
      </fieldset>
      <Label>
        <Checkbox
          checked={writes}
          onCheckedChange={(checked) => {
            setWrites(checked === true);
            setEdits([]);
          }}
        />
        Grant additional REST write permissions
      </Label>
      {writes && (
        <fieldset className={permissions}>
          <legend>Allow creation and updates</legend>
          {resources
            .filter((value) => value !== 'servers')
            .map((value) => (
              <Label key={value}>
                <Checkbox
                  name="scopes"
                  value={value + ':write'}
                  checked={edits.includes(value)}
                  onCheckedChange={(checked) =>
                    setEdits(
                      checked === true
                        ? [...edits, value]
                        : edits.filter((edit) => edit !== value),
                    )
                  }
                />
                {value}:write
              </Label>
            ))}
        </fieldset>
      )}
      <Alert role="status" className="[overflow-wrap:anywhere]">
        <AlertDescription className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] items-center gap-4 text-text">
          <span>Read · {['project identity', ...reads].join(', ')}</span>
          <span>Write · {edits.length ? edits.join(', ') : 'none'}</span>
        </AlertDescription>
      </Alert>
    </>
  );
}

function Keys({
  data,
  revoke,
  create,
}: {
  data: DeveloperOverview;
  revoke(key: DeveloperKey): void;
  create(): void;
}) {
  const now = Date.now();
  const [history, showHistory] = useState(false);
  const scripts = data.keys.filter((k) => !k.client || k.client === 'key');
  const active = (key: DeveloperKey) => !key.revoked && key.expires > now;
  return (
    <>
      <DataTable
        title="Script keys"
        empty="No script keys yet. Create one for each integration."
        description={
          <p>
            One key per integration, limited to 120 requests per minute. Active
            credentials{' '}
            <span className="text-text tabular-nums">
              {data.keys.filter(active).length} / 25
            </span>
            , shared by scripts,{' '}
            <a className="link-inline" href="#developers?mcp">
              assistants
            </a>{' '}
            and{' '}
            <a className="link-inline" href="#developers?cli">
              CLIs
            </a>
            .
          </p>
        }
        action={
          <div className="flex flex-wrap items-center gap-3">
            {scripts.some((k) => !active(k)) && (
              <Label className="w-fit cursor-pointer font-normal text-muted">
                <Switch checked={history} onCheckedChange={showHistory} />
                Show inactive
              </Label>
            )}
            <Button variant="primary" size="sm" onClick={create}>
              Create API key
            </Button>
          </div>
        }
        columns={['Key', 'Permissions', 'Last used', 'Expires', 'Actions']}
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
                <StatusBadge state="paused">Revoked</StatusBadge>
              ) : key.expires <= now ? (
                <StatusBadge state="paused">Expired</StatusBadge>
              ) : (
                <Button variant="danger" size="sm" onClick={() => revoke(key)}>
                  Revoke
                </Button>
              ),
            ],
          }))}
      />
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
  const page = pageOf[section];
  const pageLabel =
    integrationPages.find((item) => item.page === page)?.label ?? 'AI agents';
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
      <Heading title={pageLabel} description={pageCopy[page]} />
      {page === 'activity' && (
        <ToggleGroup
          type="single"
          aria-label="Activity"
          className="mb-4"
          value={section}
          onValueChange={(value) => {
            const next = activityViews.find(([item]) => item === value);
            if (next) chooseSection(next[0]);
          }}
        >
          {activityViews.map(([item, label]) => (
            <ToggleGroupItem key={item} value={item}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {section === 'Automation' && (
        <>
          <div
            className={`grid grid-cols-[repeat(2,minmax(0,1fr))] gap-[.8rem] below-40rem:grid-cols-[minmax(0,1fr)]
        [&_.task-choice]:p-[1rem_1.25rem] [&_.task-choice]:text-[.875rem] [&_small]:font-[400] [&_small]:text-[.8rem]`}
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
      {page === 'api' && section !== 'Automation' && (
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
          ← AI agents
        </Button>
      )}
      {notice && (
        <Alert role="status">
          <AlertDescription className="text-text">{notice}</AlertDescription>
        </Alert>
      )}
      {!notice &&
        changed &&
        ['API keys', 'Connections', 'API explorer', 'MCP', 'CLI'].includes(
          section,
        ) && (
          <Alert variant="attention" role="status">
            <AlertDescription className="flex flex-wrap items-center gap-2 text-text">
              Developer access changed. Check active keys before retrying.
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  showChange(false);
                  refresh();
                }}
              >
                Refresh keys
              </Button>
            </AlertDescription>
          </Alert>
        )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {error}
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!data &&
        !error &&
        ['API keys', 'Deployments', 'Audit log'].includes(section) && (
          <Loading inline label="Loading developer tools…" />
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
          create={() => setDialog({ kind: 'issue' })}
        />
      )}
      {data && section === 'Audit log' && (
        <>
          <DataTable
            title="API activity"
            empty="No API calls yet."
            description={
              <p>The most recent 100 calls made with script keys.</p>
            }
            action={
              <Button variant="secondary" size="sm" onClick={refresh}>
                Refresh
              </Button>
            }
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
          <DataTable
            title="Project deployments"
            empty="No deployments recorded yet."
            description={
              <>
                <p>
                  Monitor history marks deployments across the project and keeps
                  the latest 500. Record one from CI with the CLI.{' '}
                  <a className="link-inline" href="/docs#deployments">
                    CLI guide ↗
                  </a>
                </p>
                <CodeSnippet code="downbad deployments record --environment production --commit $(git rev-parse HEAD)" />
              </>
            }
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDialog({ kind: 'deployment' })}
              >
                Record deployment
              </Button>
            }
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
        </>
      )}
      {(section === 'MCP' || section === 'Connections') && (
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
          <p className="hint my-5 flex flex-wrap items-center gap-x-2 gap-y-1">
            Skills give your assistant instructions without granting project
            access.
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => chooseSection('Skills')}
            >
              Browse skills
            </Button>
          </p>
          {data && (
            <Connections
              keys={data.keys}
              client="mcp"
              revoke={(key) => setDialog({ kind: 'revoke', key })}
            />
          )}
        </>
      )}
      {section === 'Widgets' && (
        <Widgets api={api} demo={demo} revision={revision} />
      )}
      {section === 'API explorer' && (
        <Explorer key={access} api={api} demo={demo} />
      )}
      {section === 'CLI' && (
        <>
          <CLI demo={demo} />
          {data && (
            <Connections
              keys={data.keys}
              client="cli"
              revoke={(key) => setDialog({ kind: 'revoke', key })}
            />
          )}
        </>
      )}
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
              <Label className="grid">
                Key name
                <Input
                  name="name"
                  maxLength={64}
                  required
                  placeholder="Weekly report"
                />
              </Label>
              <Label className="grid">
                Expires in days
                <Input
                  name="expires"
                  type="number"
                  min={1}
                  max={365}
                  defaultValue={30}
                  required
                />
              </Label>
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
            <Label className="grid">
              Environment
              <Input
                name="environment"
                defaultValue="production"
                required
                maxLength={64}
              />
            </Label>
            <Label className="grid">
              Commit hash
              <Input
                name="commit"
                required
                pattern="[0-9a-fA-F]{6,64}"
                placeholder="e.g. 8fe9061"
              />
            </Label>
            <p className="hint">
              This adds a timestamp to project graphs. It won’t deploy any code.
            </p>
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
