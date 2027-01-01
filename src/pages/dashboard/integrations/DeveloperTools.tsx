import { CodeSnippet } from '../../../components/forms.tsx';
import { shareOrigin } from '../../../shared/brand.ts';
import { CLI } from './CLI.tsx';
import type { DeveloperKey } from '../../../shared/contracts.ts';
import { LastTool } from './Connections.tsx';
import { machinePrompt } from '../../../shared/machine.ts';
import { useEffect, useRef, useState } from 'react';
import { ActionForm, field } from '../../../components/forms.tsx';
import {
  explorerPaths,
  inspectDeveloperApi,
  type Request,
} from '../../../shared/http.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input, NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import { Card, CardTitle } from '../../../ui/shadcn/card.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../ui/shadcn/tabs.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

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
          <Label className="grid">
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
          </Label>
        )}
      </ActionForm>
      {result && (
        <div className="grid gap-2">
          <Alert role="status">
            <AlertDescription className="text-text">
              {demo ? 'Demo' : 'Key accepted'} ·{' '}
              {mcp ? 'Available tools' : 'Response'}
            </AlertDescription>
          </Alert>
          <pre
            className="p-[.8rem] m-0 bg-background [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] whitespace-pre-wrap max-h-[24rem] overflow-auto"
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
    <Card className="dev-tools px-5">
      <CardTitle>API explorer</CardTitle>
      <p>
        Try a read using your key’s permissions.{' '}
        <a href="/openapi.json">OpenAPI ↗</a>
      </p>
      <Label className="grid">
        Endpoint
        <NativeSelect value={path} onChange={(e) => setPath(e.target.value)}>
          {explorerPaths.map((value) => (
            <option key={value} value={value}>
              GET {value}
            </option>
          ))}
        </NativeSelect>
      </Label>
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
      <CodeSnippet
        key={'curl' + path}
        code={
          'curl -fsS -H "Authorization: Bearer $DOWNBAD_TOKEN" ' +
          shareOrigin(location.origin) +
          path
        }
      />
      <ReadTest key={path} api={api} demo={demo} path={path} />
    </Card>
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
      <Card className="dev-tools px-5">
        <CardTitle>Connect an assistant</CardTitle>
        <p>
          MCP lets an assistant read the project data you allow. Machine
          monitoring works independently.
        </p>
        <Label className="grid">
          Which client do you use?
          <NativeSelect
            value={client}
            onChange={(e) => setClient(e.target.value)}
          >
            {['Codex', 'Claude Code', 'Cursor'].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </NativeSelect>
        </Label>
        {!expanded ? (
          <div className="actions">
            <Button variant="primary" onClick={() => setExpanded(true)}>
              Show {client} setup
            </Button>
            <Button asChild variant="tertiary">
              <a href="#infrastructure">View servers</a>
            </Button>
          </div>
        ) : (
          <>
            <Tabs
              value={hosted ? 'hosted' : 'local'}
              onValueChange={(value) => setHosted(value === 'hosted')}
            >
              <TabsList aria-label="Connection method">
                <TabsTrigger value="local">Local CLI</TabsTrigger>
                <TabsTrigger value="hosted">Hosted HTTP</TabsTrigger>
              </TabsList>
              <TabsContent value="hosted" className="dev-tools" key={client}>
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
                <CodeSnippet code={code} />
                <Collapsible>
                  <DisclosureTrigger>Check key permissions</DisclosureTrigger>
                  <CollapsibleContent className="grid gap-3">
                    <p>
                      Lists available tools at <code>{url}</code>. Only a call
                      from your assistant verifies tool use.
                    </p>
                    <ReadTest api={api} demo={demo} path="/mcp" />
                  </CollapsibleContent>
                </Collapsible>
              </TabsContent>
              <TabsContent value="local" className="dev-tools">
                <Collapsible>
                  <DisclosureTrigger>
                    Install the CLI for {client}
                  </DisclosureTrigger>
                  <CollapsibleContent>
                    <CLI demo={demo} assistant={client} />
                  </CollapsibleContent>
                </Collapsible>
                <p>
                  Already installed? Run this command once and review the
                  project and permissions in your browser.
                </p>
                <CodeSnippet code="downbad login --mcp" />
                <p>
                  In {client}, set the local MCP executable to{' '}
                  <code>downbad</code> with <code>mcp</code> as its only
                  argument.
                </p>
              </TabsContent>
            </Tabs>
            <a href="/docs#mcp">MCP setup guide ↗</a>
          </>
        )}
      </Card>
      {expanded && (
        <Card className="dev-tools px-5">
          <CardTitle>Verify in {client}</CardTitle>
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
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={refresh}
              >
                Refresh tool use
              </Button>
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
                Latest 1,000 project events within 30 days. A shared key cannot
                identify an individual app.
              </small>
            </>
          )}
          <Button asChild variant="tertiary" className="self-start">
            <a href={hosted ? '#developers?api' : '#developers?connections'}>
              {hosted ? 'Review keys' : 'Review connections'}
            </a>
          </Button>
        </Card>
      )}
    </div>
  );
}

const guides = () =>
  ({
    Skills: [
      [
        'Agent skills',
        'Skills are optional instructions. Installing one does not grant project access. Review the instructions before installation.',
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
        'Confirm the project and review target replacements before running downbad apply --yes. Grant monitors:read to plan and monitors:write to apply changes.',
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
        <Card className="dev-tools px-5" key={title}>
          <CardTitle>{title}</CardTitle>
          <p>{text}</p>
          <CodeSnippet code={code} />
          <a href={'/docs#' + anchor}>Read the guide ↗</a>
        </Card>
      ))}
    </div>
  );
}
