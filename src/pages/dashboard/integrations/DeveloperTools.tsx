import { shareOrigin } from '../../../shared/brand.ts';
import { CLI } from './CLI.tsx';
import type { DeveloperKey } from '../../../shared/contracts.ts';
import { LastTool } from './Connections.tsx';
import { machinePrompt } from '../../../shared/machine.ts';
import { useEffect, useRef, useState } from 'react';
import { ActionForm, field } from '../../../components/forms.tsx';
import { Dropdown, Input, Option } from '../../../ui/controls.tsx';
import {
  explorerPaths,
  inspectDeveloperApi,
  type Request,
} from '../../../shared/http.ts';

// Segmented tab buttons shared by the Integrations groups and the MCP connection method.
export const tabGroup = `flex flex-wrap gap-[.3rem] my-4 [&_button]:[background:var(--panel)] [&_button]:border-line [&_button]:text-muted
  [&_button:hover]:text-text [&_button:hover]:border-line-strong [&_button[aria-pressed=true]]:text-text
  [&_button[aria-pressed=true]]:border-(--console-purple) [&_button[aria-pressed=true]]:[box-shadow:inset_0_-2px_var(--action-fill)]
  [&_button[aria-pressed=true]]:[background:color-mix(in_srgb,var(--console-purple)_12%,var(--panel))]
  below-34rem:[&_.button]:text-[.75rem] below-34rem:[&_.button]:p-[.35rem]`;

export function Snippet({ code }: { code: string }) {
  const [notice, setNotice] = useState('');
  return (
    <div className="p-[.8rem] m-0 bg-background border border-line [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] [&_pre]:whitespace-pre-wrap [&_pre]:m-[0_0_.7rem] [&_code]:[font:inherit] [&_small]:ml-2">
      <pre>
        <code>{code}</code>
      </pre>
      <button
        className="button secondary compact"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setNotice('Copied');
          } catch {
            setNotice('Select the text to copy manually.');
          }
        }}
      >
        Copy
      </button>
      <small role="status">{notice}</small>
    </div>
  );
}

function ReadTest({
  api,
  demo,
  path,
}: {
  api: Request;
  demo: boolean;
  path: string;
}) {
  const [result, setResult] = useState<string>();
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const mcp = path === '/mcp';
  return (
    <>
      <ActionForm
        label={mcp ? 'Test key access' : 'Send request'}
        submit={async (form) => {
          setResult(undefined);
          const token = field(form, 'token').trim();
          if (input.current) input.current.value = '';
          controller.current = new AbortController();
          const { signal } = controller.current;
          const data = demo
            ? mcp
              ? {
                  tools: [
                    'get_workspace_health',
                    'list_monitors',
                    'get_monitor_history',
                    'list_checks',
                    'list_incidents',
                    'get_incident',
                  ],
                }
              : await api(path.slice(3))
            : await inspectDeveloperApi(path, token, signal);
          if (!signal.aborted) setResult(JSON.stringify(data, null, 2));
        }}
      >
        {demo ? (
          <p className="hint">Simulated response · no credentials required</p>
        ) : (
          <label>
            Developer key for this request
            <Input
              ref={input}
              type="password"
              name="token"
              required
              placeholder="dbk_…"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
      </ActionForm>
      {result && (
        <div>
          <p role="status">
            {demo ? 'Demo' : 'Key accepted'} ·{' '}
            {mcp ? 'Available tools' : 'Response'}
          </p>
          <pre
            className="p-[.8rem] m-0 bg-background border border-line [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] whitespace-pre-wrap max-h-[24rem] overflow-auto"
            tabIndex={0}
          >
            {result}
          </pre>
        </div>
      )}
    </>
  );
}

export function Explorer({ api, demo }: { api: Request; demo: boolean }) {
  const [path, setPath] = useState<string>(explorerPaths[0]);
  const resource = path.split('/')[2] ?? '';
  return (
    <section className="card card-body dev-tools">
      <h2>API explorer</h2>
      <p>
        Try a read using your key’s permissions.{' '}
        <a href="/openapi.json">OpenAPI ↗</a>
      </p>
      <label>
        Endpoint
        <Dropdown value={path} onValueChange={setPath}>
          {explorerPaths.map((value) => (
            <Option key={value} value={value}>
              GET {value}
            </Option>
          ))}
        </Dropdown>
      </label>
      <p className="hint">
        {path === '/v1/workspace'
          ? 'Any developer key'
          : 'Requires ' +
            ({
              'status-page': 'status',
              webhooks: 'alerts',
              deliveries: 'alerts',
            }[resource] ?? resource) +
            ':read'}
      </p>
      <Snippet
        key={'curl' + path}
        code={
          'curl -fsS -H "Authorization: Bearer $DOWNBAD_TOKEN" ' +
          shareOrigin(location.origin) +
          path
        }
      />
      <ReadTest key={path} api={api} demo={demo} path={path} />
    </section>
  );
}

export function MCP({
  api,
  demo,
  keys,
  refresh,
  client,
  expanded,
  setClient,
  setExpanded,
}: {
  api: Request;
  demo: boolean;
  keys: DeveloperKey[];
  refresh(): void;
  client: string;
  expanded: boolean;
  setClient(value: string): void;
  setExpanded(value: boolean): void;
}) {
  const [hosted, setHosted] = useState(false);
  const url = shareOrigin(location.origin) + '/mcp';
  const calls = keys
    .filter(
      (k) =>
        !k.revoked &&
        k.expires > Date.now() &&
        k.lastTool &&
        k.lastToolAt &&
        (hosted ? !k.client || k.client === 'key' : k.client === 'mcp'),
    )
    .sort((a, b) => Number(b.lastToolAt) - Number(a.lastToolAt));
  const code =
    client === 'Codex'
      ? '[mcp_servers.downbad]\nurl = "' +
        url +
        '"\nbearer_token_env_var = "DOWNBAD_TOKEN"'
      : JSON.stringify(
          {
            mcpServers: {
              downbad: {
                url,
                ...(client === 'Claude Code' ? { type: 'http' } : {}),
                headers: {
                  Authorization:
                    'Bearer ' +
                    (client === 'Claude Code'
                      ? '${DOWNBAD_TOKEN}'
                      : '${env:DOWNBAD_TOKEN}'),
                },
              },
            },
          },
          null,
          2,
        );
  return (
    <div
      className={
        expanded
          ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,23rem),1fr))] gap-4 below-34rem:gap-0'
          : 'max-w-[46rem]'
      }
    >
      <section className="card card-body dev-tools">
        <h2>Connect an assistant</h2>
        <p>
          MCP lets an assistant read the workspace data you allow. Machine
          monitoring works independently.
        </p>
        <label>
          Which client do you use?
          <Dropdown value={client} onValueChange={setClient}>
            {['Codex', 'Claude Code', 'Cursor'].map((value) => (
              <Option key={value} value={value}>
                {value}
              </Option>
            ))}
          </Dropdown>
        </label>
        {!expanded ? (
          <div className="actions">
            <button
              className="button primary"
              onClick={() => setExpanded(true)}
            >
              Show {client} setup
            </button>
            <a className="button quiet" href="#infrastructure">
              View infrastructure
            </a>
          </div>
        ) : (
          <>
            <div
              className={tabGroup}
              role="group"
              aria-label="Connection method"
            >
              <button
                type="button"
                className="button compact"
                aria-pressed={!hosted}
                onClick={() => setHosted(false)}
              >
                Local CLI
              </button>
              <button
                type="button"
                className="button compact"
                aria-pressed={hosted}
                onClick={() => setHosted(true)}
              >
                Hosted HTTP
              </button>
            </div>
            {hosted ? (
              <div className="dev-tools" key={client}>
                <p>
                  Set <code>DOWNBAD_TOKEN</code> to a{' '}
                  <a href="#developers?api">read-only key</a> for {client}. Keep
                  it out of chat and source control.
                </p>
                <strong>
                  {client === 'Codex'
                    ? '~/.codex/config.toml'
                    : client === 'Cursor'
                      ? '~/.cursor/mcp.json'
                      : '.mcp.json'}
                </strong>
                <Snippet code={code} />
                <details>
                  <summary>Check key permissions</summary>
                  <p>
                    Lists available tools at <code>{url}</code>. Only a call
                    from your assistant verifies tool use.
                  </p>
                  <ReadTest api={api} demo={demo} path="/mcp" />
                </details>
              </div>
            ) : (
              <>
                <details>
                  <summary>Install the CLI for {client}</summary>
                  <CLI demo={demo} assistant={client} />
                </details>
                <p>
                  Already installed? Run this command once and review the
                  workspace and permissions in your browser.
                </p>
                <Snippet code="downbad login --mcp" />
                <p>
                  In {client}, set the local MCP executable to{' '}
                  <code>downbad</code> with <code>mcp</code> as its only
                  argument.
                </p>
              </>
            )}
            <a href="/docs#mcp">MCP setup guide ↗</a>
          </>
        )}
      </section>
      {expanded && (
        <section className="card card-body dev-tools">
          <h2>Verify in {client}</h2>
          <p>
            Ask your assistant to run this check. Match its time and tool name
            to your credential below.
          </p>
          <blockquote>
            Use pninefive MCP to call get_workspace_health. If MCP is
            unavailable, say so. Do not use the browser.
          </blockquote>
          {demo ? (
            <p>Demo · No client connected.</p>
          ) : (
            <>
              <button
                type="button"
                className="button secondary compact"
                onClick={refresh}
              >
                Refresh tool use
              </button>
              {calls.length ? (
                calls.map((k) => (
                  <div key={k.id}>
                    <bdi>{k.name}</bdi> · #{k.id.slice(0, 8)}
                    <LastTool item={k} />
                  </div>
                ))
              ) : (
                <p>
                  No successful calls shown for active{' '}
                  {hosted ? 'script keys' : 'MCP grants'}.
                </p>
              )}
              <small>
                Latest 1,000 workspace events within 30 days. A shared key
                cannot identify an individual app.
              </small>
            </>
          )}
          <a href={hosted ? '#developers?api' : '#developers?connections'}>
            {hosted ? 'Review keys' : 'Review connections'}
          </a>
        </section>
      )}
    </div>
  );
}

const guides = () =>
  ({
    Skills: [
      [
        'Agent skills',
        'Skills are optional instructions. Installing one does not grant workspace access. Review the instructions before installation.',
        'npx skills add shady-labs/downbad-skills',
        'skills',
      ],
      [
        'Set up with AI',
        'Copy this prompt into your assistant. Review the proposed changes before granting access.',
        machinePrompt,
        'skills',
      ],
      [
        'Monitor a project',
        'Review the proposed checks before applying them.',
        'Monitor this project using https://pninefive.xyz/get-started.md. Show the plan first.',
        'skills',
      ],
    ],
    'Monitoring as code': [
      [
        'downbad.yaml',
        'Start with this example. Replace the URL and keep credentials outside version control.',
        'version: 1\nmonitors:\n  - name: Website\n    url: https://example.com\n    interval: 120s',
        'config',
      ],
      [
        'Preview changes',
        'Confirm the workspace and review target replacements before running downbad apply --yes. Grant monitors:read to plan and monitors:write to apply changes.',
        'downbad validate\ndownbad plan\ndownbad apply --dry-run',
        'config',
      ],
    ],
  }) as const;
export function Guide({
  section,
}: {
  section: keyof ReturnType<typeof guides>;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,23rem),1fr))] gap-4 below-34rem:gap-0">
      {guides()[section].map(([title, text, code, anchor]) => (
        <section className="card card-body dev-tools" key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
          <Snippet code={code} />
          <a href={'/docs#' + anchor}>Read the guide ↗</a>
        </section>
      ))}
    </div>
  );
}
