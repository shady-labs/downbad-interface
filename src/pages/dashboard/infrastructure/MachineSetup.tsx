import { useState, type ReactNode } from 'react';
import { ActionForm, CopyValue } from '../../../components/forms.tsx';
import type { Server } from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { machinePrompt } from '../../../shared/machine.ts';
import { Card } from '../../../ui/shadcn/card.tsx';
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
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '../../../ui/shadcn/alert.tsx';

export function MachineSetup({
  demo,
  children,
  remote,
  docker,
  both,
  assistant,
}: {
  demo: boolean;
  assistant?: boolean;
  both?: boolean;
  remote?: boolean;
  docker?: boolean;
  children: ReactNode;
}) {
  const [path, setPath] = useState<'assistant' | 'manual' | undefined>(
    assistant ? 'assistant' : undefined,
  );
  const manualNote = both && (
    <p>
      After the first host report, open the server and choose Add uptime check
      to finish setup.
    </p>
  );
  if (demo || docker)
    return (
      <>
        {manualNote}
        {children}
      </>
    );
  return (
    <>
      <p>
        Check for an existing server first. Choose how to install the agent.
        Signed updates are on by default.
      </p>
      <Tabs
        value={path ?? ''}
        onValueChange={(value) => {
          if (value === 'assistant' || value === 'manual') setPath(value);
        }}
      >
        <TabsList aria-label="Installation method">
          <TabsTrigger value="assistant">Set up with AI</TabsTrigger>
          <TabsTrigger value="manual">Install manually</TabsTrigger>
        </TabsList>
        <TabsContent value="assistant" className="dev-tools">
          <p>
            Windows administrator, signed-in macOS user or Linux with Docker.
            Confirm the exact target with your assistant. For remote setup use a
            trusted session on the server. Create an account or sign in at{' '}
            <strong>pninefive.xyz</strong>.
          </p>
          {remote && (
            <p>
              <strong>Confirm this host in your remote session.</strong> The
              prompt omits machine details. Check its account and hostname
              before installing.
            </p>
          )}
          <CopyValue
            label="Assistant prompt"
            value={
              machinePrompt.replace(
                'for me',
                remote ? 'on a remote server' : 'on this computer',
              ) +
              ' Confirm the intended host before installing. ' +
              (both
                ? 'Set up both host health and uptime. Ask for the public endpoint.'
                : 'Set up server health only.')
            }
          />
          <p className="hint">
            Monitoring continues after you close the assistant. No MCP
            connection is required. Keep the approval link and private code out
            of chat.
          </p>
          <a href="/docs#servers" target="_blank" rel="noreferrer">
            Setup and troubleshooting ↗
          </a>
        </TabsContent>
        <TabsContent value="manual" className="grid gap-3">
          {manualNote}
          {children}
        </TabsContent>
      </Tabs>
    </>
  );
}

export function ServerProgress({
  server,
  api,
  refresh,
  onRecovered,
}: {
  onRecovered?(): void;
  server: Server;
  api: Request;
  refresh(): void;
}) {
  const state = server.enrollmentState;
  if (state === 'expired')
    return (
      <Card key={server.id} className="px-5">
        <Collapsible>
          <DisclosureTrigger className="w-full justify-start">
            Setup expired before registration · Review restart
          </DisclosureTrigger>
          <CollapsibleContent>
            <ActionForm
              label="Clear expired setup"
              submit={async () => {
                try {
                  await api(
                    '/servers/' + encodeURIComponent(server.id) + '/recover',
                    'POST',
                    { expectedName: server.name },
                  );
                  onRecovered?.();
                } finally {
                  refresh();
                }
              }}
            >
              <p>
                Clear only this unused enrollment for{' '}
                <strong>{server.name}</strong> ({server.id}). Then choose Add
                server and start a fresh installation. Already registered agents
                keep their identity.
              </p>
            </ActionForm>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  return (
    <Alert role="status">
      <AlertTitle>
        {state === 'failed'
          ? 'Setup interrupted'
          : 'Waiting for the first report'}
      </AlertTitle>
      <AlertDescription>
        {state === 'unclaimed'
          ? 'Finish registration on the intended host with the original installer.'
          : state === 'claimed' || state === 'active'
            ? 'Registration confirmed. Check the agent service on the intended host before retrying. Do not add another server.'
            : 'Check the installer and this server’s agent service before retrying.'}
      </AlertDescription>
    </Alert>
  );
}
