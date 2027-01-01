import { StatusBadge, ProblemBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { useCallback, useState } from 'react';
import { ActionForm } from '../../../components/forms.tsx';

import { time } from '../../../shared/time.ts';
import type {
  EmailAlerts,
  EmailRecipient,
  EmailRule,
  Monitor,
  Server,
} from '../../../shared/contracts.ts';
import { errorMessage, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { RecipientForm, RuleReceipt } from './EmailRuleForm.tsx';
import { sourceName, serverName } from './alertIdentity.ts';
import type { Source, SavedRule } from './emailRule.ts';
import { emailAlertsPath, emailSummary } from './emailRule.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card, CardContent } from '../../../ui/shadcn/card.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../ui/shadcn/dropdown-menu.tsx';

const events: Record<string, string> = {
  verify: 'Verification',
  test: 'Test',
  down: 'Outage',
  recovery: 'Recovery',
  infrastructure: 'Server issue',
  infrastructure_recovery: 'All clear',
};
type Edit =
  | { kind: 'rule'; item: EmailRule }
  | { kind: 'recipient'; item: EmailRecipient };

export function useEmailAlerts(
  api: Request,
  revision: number,
  editing: boolean,
) {
  const [edit, open] = useState<Edit>();
  const load = useCallback(
    async (signal: AbortSignal) => {
      const data = await api<EmailAlerts>(
        emailAlertsPath,
        'GET',
        undefined,
        signal,
      );
      if (
        !Array.isArray(data.rules) ||
        !Array.isArray(data.recipients) ||
        !Array.isArray(data.deliveries)
      )
        throw new Error('Email alerts are unavailable.');
      return data;
    },
    [api],
  );
  const { data, error, refresh } = useResource(
    load,
    revision,
    editing ? 6000 : 15000,
  );
  const ready = data?.configured && !error;
  const close = () => open(undefined);
  return { data, error, refresh, ready, edit, open, close };
}

// A test may fan out. Never infer delivery from an unrelated event or previous test.
export function testOutcome(
  ruleId: string,
  ids: string[],
  deliveries: EmailAlerts['deliveries'],
) {
  if (!ids.length) return 'Test requested · See Email deliveries for results.';
  const results = deliveries.filter(
    (d) => d.event === 'test' && d.ruleId === ruleId && ids.includes(d.id),
  );
  if (results.some((d) => d.state === 'failed'))
    return 'Test failed for at least one recipient · See Email deliveries.';
  if (results.length !== ids.length)
    return 'Test requested · Waiting for results.';
  if (results.every((d) => d.state === 'simulated'))
    return 'Simulated test recorded.';
  if (results.every((d) => d.state === 'accepted'))
    return 'Test accepted by provider · Inbox receipt unknown';
  if (results.some((d) => d.state === 'pending' || d.state === 'queued'))
    return 'Test queued · Waiting for provider';
  return 'Test finished · See Email deliveries for results.';
}

export function EmailPanel({
  api,
  demo,
  monitors,
  email,
  servers,
  origin,
  replace,
  saved,
}: {
  saved?: SavedRule;
  api: Request;
  demo: boolean;
  monitors: Monitor[];
  servers: Server[];
  origin?: Source;
  replace(rule: EmailRule): void;
  email: ReturnType<typeof useEmailAlerts>;
}) {
  const { data, error, refresh, ready, edit, open, close } = email;
  const targets = { servers, monitors };
  const rules =
    data?.rules.filter(
      (rule) =>
        !origin ||
        (rule.source === origin.source &&
          (!rule.targetId || rule.targetId === origin.id)),
    ) ?? [];
  const deliveries =
    data?.deliveries.filter(
      (d) => !origin || rules.some((rule) => rule.id === d.ruleId),
    ) ?? [];
  const [pending, setPending] = useState(false);
  const [notice, message] = useState('');
  const [failure, fail] = useState('');
  const [showAll, more] = useState(false);
  const [tests, track] = useState<Record<string, string[]>>({});
  async function test(id: string) {
    setPending(true);
    fail('');
    message('');
    try {
      const result = await api<{ deliveryIds?: string[] }>(
        emailAlertsPath + '/rules/' + id + '/test',
        'POST',
        {},
      );
      track((t) => ({ ...t, [id]: result?.deliveryIds ?? [] }));
      refresh();
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      setPending(false);
    }
  }
  async function act(
    url: string,
    method: 'PATCH' | 'POST' | 'DELETE',
    result: string,
    body?: object,
  ) {
    setPending(true);
    fail('');
    message('');
    try {
      await api(emailAlertsPath + url, method, body);
      message(result);
      refresh();
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      {notice && (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {failure && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>Email alerts unavailable.</p>
            <Button size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {data && (
        <>
          {!data.configured && (
            <Alert>
              <AlertDescription>
                Email delivery isn’t configured. You can still create a webhook
                alert.
              </AlertDescription>
            </Alert>
          )}
          {!!rules.length && (
            <DataTable
              title="Email alerts"
              columns={['Rule', 'Source', 'State', 'Actions']}
              rows={rules.map((rule) => {
                const target = targets[rule.source].find(
                  (t) => t.id === rule.targetId,
                );
                const source = rule.targetId
                  ? target && 'type' in target
                    ? sourceName(target, monitors)
                    : target
                      ? serverName(target, servers)
                      : 'Unavailable'
                  : rule.source === 'servers'
                    ? 'All servers'
                    : 'All monitors';
                const recipients = rule.recipientIds.map((id) =>
                  data.recipients.find((r) => r.id === id),
                );
                const count = recipients.filter(
                  (r) => r?.verified && !r.stoppedAt,
                ).length;
                const stopped = recipients.filter((r) => r?.stoppedAt);
                const testIds = tests[rule.id];
                return {
                  id: rule.id,
                  cells: [
                    <>
                      {rule.name}
                      {saved?.id === rule.id && <RuleReceipt rule={saved} />}
                      {testIds && (
                        <small role="status">
                          {testOutcome(rule.id, testIds, data.deliveries)}
                        </small>
                      )}
                      {!!stopped.length && (
                        <small>
                          Opted out · {stopped.map((r) => r?.email).join(', ')}
                        </small>
                      )}
                      <Collapsible>
                        <DisclosureTrigger>
                          Recipients · {count} active
                        </DisclosureTrigger>
                        <CollapsibleContent>
                          {recipients
                            .filter((r) => r?.verified && !r.stoppedAt)
                            .map((r) => r?.email ?? 'Unavailable')
                            .join(', ') || 'No active recipients'}
                        </CollapsibleContent>
                      </Collapsible>
                      <Collapsible>
                        <DisclosureTrigger>Conditions</DisclosureTrigger>
                        <CollapsibleContent>
                          {emailSummary(rule)}
                        </CollapsibleContent>
                      </Collapsible>
                    </>,
                    source,
                    count ? (
                      <ProblemBadge
                        state={rule.enabled ? 'operational' : 'paused'}
                      >
                        {rule.enabled ? 'Enabled' : 'Paused'}
                      </ProblemBadge>
                    ) : (
                      <>
                        <StatusBadge state="degraded">
                          No active recipients
                        </StatusBadge>
                        <small>
                          Rule {rule.enabled ? 'enabled' : 'paused'}
                        </small>
                      </>
                    ),
                    <div className="flex flex-wrap items-start gap-2 [&_[data-size=sm]]:min-h-11 [&_[data-size=sm]]:whitespace-normal">
                      {count ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={pending || !ready || !rule.enabled}
                          onClick={() => void test(rule.id)}
                        >
                          Send test to {count}{' '}
                          {count === 1 ? 'recipient' : 'recipients'}
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={pending || !ready}
                          onClick={() => replace(rule)}
                        >
                          Choose recipients
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            More
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {!!count && (
                            <DropdownMenuItem
                              disabled={pending || !ready}
                              onSelect={() => replace(rule)}
                            >
                              Edit
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            disabled={
                              pending || !!error || (!ready && !rule.enabled)
                            }
                            onSelect={() =>
                              void act(
                                '/rules/' + rule.id,
                                'PATCH',
                                'Email rule updated.',
                                { enabled: !rule.enabled },
                              )
                            }
                          >
                            {rule.enabled ? 'Pause' : 'Resume'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={pending || !!error}
                            onSelect={() => open({ kind: 'rule', item: rule })}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>,
                  ],
                };
              })}
            />
          )}
          {(ready || data.recipients.length > 0) && (
            <Card>
              <Collapsible asChild>
                <CardContent className="min-w-0 [overflow-wrap:anywhere] [&_.actions]:mt-[.8rem] [&_form]:mt-[.8rem] [&_form]:max-w-[30rem] [&_form]:grid-cols-[minmax(0,1fr)]">
                  <DisclosureTrigger className="w-full justify-start">
                    Recipients ·{' '}
                    {
                      data.recipients.filter((r) => r.verified && !r.stoppedAt)
                        .length
                    }{' '}
                    active of {data.recipients.length}
                  </DisclosureTrigger>
                  <CollapsibleContent
                    forceMount
                    className="data-[state=closed]:hidden"
                  >
                    {data.recipients.map((r) => (
                      <div key={r.id} className="actions">
                        <strong>{r.email}</strong>
                        <StatusBadge
                          state={
                            r.stoppedAt
                              ? 'paused'
                              : r.verified
                                ? 'operational'
                                : 'pending'
                          }
                        >
                          {r.stoppedAt
                            ? 'Opted out'
                            : r.verified
                              ? 'Verified'
                              : 'Pending'}
                        </StatusBadge>
                        {!r.verified && !r.stoppedAt && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={pending || !ready}
                            onClick={() =>
                              void act(
                                '/recipients',
                                'POST',
                                'Verification queued.',
                                { email: r.email },
                              )
                            }
                          >
                            Resend
                          </Button>
                        )}
                        {data.rules.some((rule) =>
                          rule.recipientIds.includes(r.id),
                        ) ? (
                          <small>In use</small>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={pending || !!error}
                            onClick={() => open({ kind: 'recipient', item: r })}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    ))}
                    {ready && data.recipients.length < 10 && (
                      <RecipientForm demo={demo} api={api} refresh={refresh} />
                    )}
                  </CollapsibleContent>
                </CardContent>
              </Collapsible>
            </Card>
          )}
          {!!deliveries.length && (
            <>
              <DataTable
                title="Email deliveries"
                columns={['Rule', 'Event', 'Result', 'Attempts', 'Time']}
                rows={deliveries.slice(0, showAll ? undefined : 3).map((d) => ({
                  id: d.id,
                  cells: [
                    <>
                      {data.rules.find((rule) => rule.id === d.ruleId)?.name ??
                        'Email'}
                      <small>
                        {
                          data.recipients.find((r) => r.id === d.recipientId)
                            ?.email
                        }
                      </small>
                    </>,
                    events[d.event] ?? d.event,
                    <>
                      {d.state === 'accepted'
                        ? 'Accepted by provider · Inbox receipt unknown'
                        : ['pending', 'queued'].includes(d.state)
                          ? 'Queued'
                          : d.state === 'failed'
                            ? 'Failed'
                            : d.state}
                      <small>{d.detail}</small>
                    </>,
                    d.attempts,
                    time(d.created),
                  ],
                }))}
              />
              {deliveries.length > 3 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => more(!showAll)}
                >
                  {showAll ? 'Show fewer emails' : 'All email deliveries'}
                </Button>
              )}
            </>
          )}
          {edit && (
            <Dialog
              title={
                edit.kind === 'rule'
                  ? 'Delete email alert?'
                  : 'Remove recipient?'
              }
              close={close}
            >
              <ActionForm
                label={
                  edit.kind === 'rule' ? 'Delete alert' : 'Remove recipient'
                }
                close={close}
                submit={async () => {
                  await api(
                    emailAlertsPath +
                      '/' +
                      (edit.kind === 'rule' ? 'rules' : 'recipients') +
                      '/' +
                      edit.item.id,
                    'DELETE',
                  );
                  close();
                  refresh();
                  message('Removed.');
                }}
              >
                <p>
                  This removes{' '}
                  <strong>
                    {edit.kind === 'rule' ? edit.item.name : edit.item.email}
                  </strong>{' '}
                  from this project.
                </p>
                {edit.kind === 'recipient' && edit.item.stoppedAt && (
                  <p>
                    Removing this record clears the opt-out. Only invite them
                    again if they ask. They must verify again before receiving
                    alerts.
                  </p>
                )}
              </ActionForm>
            </Dialog>
          )}
        </>
      )}
    </>
  );
}
