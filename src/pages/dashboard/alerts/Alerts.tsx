import { StatusBadge, ProblemBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import type { Editor, SavedRule } from './emailRule.ts';
import { EmailPanel, useEmailAlerts } from './EmailAlerts.tsx';
import { AlertEditor, alertOrigin } from './AlertEditor.tsx';
import { sourceName, serverName } from './alertIdentity.ts';
import { RuleReceipt } from './EmailRuleForm.tsx';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  Delivery,
  List,
  Monitor,
  Server,
  Webhook,
} from '../../../shared/contracts.ts';
import { errorMessage } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import type { FeatureProps } from '../contracts.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../ui/shadcn/card.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../ui/shadcn/dropdown-menu.tsx';

const events: Record<string, string> = {
  both: 'Outage and recovery',
  down: 'Outage',
  recovery: 'Recovery',
  test: 'Test',
  infrastructure: 'Infrastructure',
  infrastructure_recovery: 'All clear',
};

function listRoute(scope?: Editor['initial']) {
  return (
    '#alerts' +
    (scope?.id
      ? '?' +
        (scope.source === 'servers' ? 'server' : 'monitor') +
        '=' +
        encodeURIComponent(scope.id)
      : '')
  );
}
function fromRoute(): Editor | undefined {
  const query = new URLSearchParams(location.hash.split('?')[1]);
  if (query.get('new') !== '1') return;
  // The suggested first rule: every monitor, destination still to choose.
  if (query.get('all') === 'monitors')
    return { initial: { source: 'monitors', id: '' } };
  return { initial: alertOrigin(location.hash) };
}
function create() {
  const base = listRoute(alertOrigin(location.hash));
  location.hash = base + (base.includes('?') ? '&' : '?') + 'new=1';
}

export default function Alerts({
  api,
  demo,
  revision,
  command,
  consumeCommand,
}: FeatureProps) {
  const [testId, track] = useState<{ id?: string; rule: string }>();
  const [fast, watch] = useState(false);
  useEffect(() => {
    if (!testId) return;
    watch(true);
    const timer = setTimeout(() => watch(false), 60000);
    return () => clearTimeout(timer);
  }, [testId]);
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [monitors, rules, deliveries, servers] = await Promise.all([
        api<List<Monitor>>('/monitors', 'GET', undefined, signal),
        api<List<Webhook>>('/webhooks', 'GET', undefined, signal),
        api<List<Delivery>>('/deliveries', 'GET', undefined, signal),
        api<List<Server>>('/servers', 'GET', undefined, signal),
      ]);
      return {
        servers: servers.items,
        monitors: monitors.items,
        rules: rules.items,
        deliveries: deliveries.items,
      };
    },
    [api],
  );
  const { data, error, refresh } = useResource(
    load,
    revision,
    fast ? 3000 : demo ? 5000 : 20000,
    true,
  );
  const [editor, edit] = useState<Editor | undefined>(fromRoute);
  const [savedRule, setSaved] = useState<SavedRule>();
  useEffect(() => {
    if (editor) window.scrollTo(0, 0);
  }, [editor]);
  const email = useEmailAlerts(api, revision, !!editor);
  const [dialog, setDialog] = useState<Webhook>();
  const [origin, setOrigin] = useState(() => alertOrigin(location.hash));
  const [all, expand] = useState(false);
  const [failure, setFailure] = useState('');
  const selected =
    origin && data?.[origin.source].find((t) => t.id === origin.id);
  useEffect(() => {
    function navigate() {
      setOrigin(alertOrigin(location.hash));
      edit(fromRoute());
      setDialog(undefined);
      setNotice('');
      setSaved(undefined);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useEffect(() => {
    if (command === 'new-alert') {
      create();
      consumeCommand?.();
    }
  }, [command, consumeCommand]);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<string>();
  const close = () => {
    if (editor && fromRoute())
      history.replaceState(history.state, '', listRoute(origin));
    edit(undefined);
    setDialog(undefined);
  };
  async function update(rule: Webhook, test: boolean) {
    setPending(rule.id);
    setFailure('');
    setNotice('');
    setSaved(undefined);
    track(undefined);
    watch(false);
    try {
      if (test) {
        const result = await api<{ deliveryId: string } | undefined>(
          '/webhooks/' + rule.id + '/test',
          'POST',
        );
        track({ rule: rule.id, id: result?.deliveryId });
      } else
        await api('/webhooks/' + rule.id, 'PATCH', { enabled: !rule.enabled });
      setNotice(
        test
          ? demo
            ? 'Simulated delivery recorded.'
            : 'Test queued. Check Webhook deliveries.'
          : 'Alert updated.',
      );
      refresh();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setPending(undefined);
    }
  }
  const rules =
    data?.rules.filter(
      (rule) =>
        !origin ||
        (origin.source === 'servers'
          ? rule.event === 'infrastructure'
          : rule.event !== 'infrastructure' &&
            (!rule.monitor || rule.monitor === origin.id)),
    ) ?? [];
  function webhookSource(rule: Webhook) {
    if (rule.event === 'infrastructure') return 'All servers';
    if (!rule.monitor) return 'All monitors';
    const monitor = data?.monitors.find((m) => m.id === rule.monitor);
    return monitor && data ? sourceName(monitor, data.monitors) : 'Unavailable';
  }
  const deliveries =
    data?.deliveries.filter(
      (d) => !origin || rules.some((rule) => rule.id === d.subscription),
    ) ?? [];
  const empty =
    data &&
    !error &&
    !rules.length &&
    email.data &&
    !email.error &&
    !email.data.rules.some(
      (r) =>
        !origin ||
        (r.source === origin.source &&
          (!r.targetId || r.targetId === origin.id)),
    );
  if (editor && data)
    return (
      <AlertEditor
        stale={!!error}
        emailUnavailable={!!email.error}
        editor={editor}
        api={api}
        demo={demo}
        servers={data.servers}
        monitors={data.monitors}
        email={email.data}
        refresh={() => {
          refresh();
          email.refresh();
        }}
        close={close}
        saved={(rule, scope) => {
          history.replaceState(history.state, '', listRoute(scope));
          setOrigin(scope);
          close();
          setSaved(rule);
          setNotice('');
          track(undefined);
          refresh();
          email.refresh();
          window.scrollTo(0, 0);
        }}
      />
    );
  const unavailable = !!origin && !!data && !selected;
  return (
    <>
      <Heading
        title="Alerts"
        description="Choose what notifies you and where it goes."
      >
        <Button
          variant="primary"
          disabled={unavailable || !data || !!error}
          onClick={create}
        >
          Create alert
        </Button>
      </Heading>
      {origin && (
        <Card>
          <CardContent className="history-heading">
            {unavailable ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  That server or monitor is unavailable.
                </AlertDescription>
              </Alert>
            ) : (
              <strong>
                {selected && data
                  ? 'type' in selected
                    ? sourceName(selected, data.monitors)
                    : serverName(selected, data.servers)
                  : ''}{' '}
                · Includes project-wide rules
              </strong>
            )}
            <Button asChild variant="ghost" size="sm">
              <a href="#alerts">All alert rules</a>
            </Button>
          </CardContent>
        </Card>
      )}
      {savedRule && !savedRule.id && (
        <Alert role="status">
          <AlertDescription>{savedRule.text}</AlertDescription>
        </Alert>
      )}
      {notice && !testId && (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {empty && !unavailable && (
        <Card>
          <CardHeader>
            <CardTitle>
              {origin ? 'No matching alerts' : 'No alerts yet'}
            </CardTitle>
            <CardDescription>
              {origin
                ? 'Choose Create alert to send notifications by email or webhook.'
                : 'Nothing notifies anyone yet. Start with one rule for every monitor, then choose where it goes.'}
            </CardDescription>
          </CardHeader>
          {!origin && (
            <CardContent>
              <div className="actions">
                <Button asChild variant="secondary" size="sm">
                  <a href="#alerts?all=monitors&new=1">
                    Alert when any monitor goes down
                  </a>
                </Button>
              </div>
            </CardContent>
          )}
        </Card>
      )}
      {!unavailable && (
        <EmailPanel
          api={api}
          demo={demo}
          monitors={data?.monitors ?? []}
          servers={data?.servers ?? []}
          origin={origin}
          email={email}
          saved={savedRule?.channel === 'email' ? savedRule : undefined}
          replace={(rule) =>
            edit({
              initial: { source: rule.source, id: rule.targetId },
              channel: 'email',
              previous: rule,
            })
          }
        />
      )}
      {failure && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>{error}</p>
            <Button size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!data && !error && <Loading inline label="Loading alerts…" />}
      {data && !unavailable && (
        <>
          {!!rules.length && (
            <DataTable
              title="Webhook alerts"
              columns={['Rule', 'Source', 'Events', 'State', 'Actions']}
              rows={rules.map((rule) => ({
                id: rule.id,
                cells: [
                  <>
                    <span className="font-medium">{rule.name}</span>
                    {savedRule?.channel === 'webhook' &&
                      savedRule.id === rule.id && (
                        <RuleReceipt rule={savedRule} />
                      )}
                    {testId?.rule === rule.id && (
                      <small role="status">
                        {demo ? 'Simulated test' : 'Test'} ·{' '}
                        {(() => {
                          const delivery = data.deliveries.find(
                            (d) =>
                              d.subscription === rule.id &&
                              d.event === 'test' &&
                              (demo || (!!testId.id && d.id === testId.id)),
                          );
                          return delivery
                            ? delivery.state +
                                ' · ' +
                                time(delivery.created) +
                                ' · ' +
                                (delivery.detail || 'See webhook deliveries')
                            : fast
                              ? 'Queued · Waiting for delivery'
                              : 'Delivery unavailable · Check Webhook deliveries';
                        })()}
                      </small>
                    )}
                  </>,
                  webhookSource(rule),
                  events[rule.event] ?? rule.event,
                  <ProblemBadge state={rule.enabled ? 'operational' : 'paused'}>
                    {rule.enabled ? 'Enabled' : 'Paused'}
                  </ProblemBadge>,
                  <div className="flex flex-wrap items-start gap-2 [&_[data-size=sm]]:min-h-11 [&_[data-size=sm]]:whitespace-normal">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={Boolean(pending)}
                      onClick={() => void update(rule, true)}
                    >
                      Send test
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          More
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={Boolean(pending)}
                          onSelect={() => void update(rule, false)}
                        >
                          {rule.enabled ? 'Pause' : 'Resume'}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            edit({
                              initial: {
                                source:
                                  rule.event === 'infrastructure'
                                    ? 'servers'
                                    : 'monitors',
                                id: rule.monitor || '',
                              },
                              channel: 'webhook',
                              previous: rule,
                            })
                          }
                        >
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setDialog(rule)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>,
                ],
              }))}
            />
          )}
          {!!deliveries.length && (
            <DataTable
              title={
                demo ? 'Webhook deliveries · Simulated' : 'Webhook deliveries'
              }
              columns={['Rule', 'Event', 'Result', 'Details', 'Time']}
              rows={deliveries.slice(0, all ? 100 : 3).map((item, index) => ({
                id: item.created + ':' + index,
                cells: [
                  data.rules.find((rule) => rule.id === item.subscription)
                    ?.name ?? 'Webhook',
                  events[item.event] ?? item.event,
                  <StatusBadge state={item.state} />,
                  item.detail ?? 'Waiting',
                  time(item.created),
                ],
              }))}
            />
          )}
          {deliveries.length > 3 && (
            <Button variant="ghost" onClick={() => expand(!all)}>
              {all ? 'Show fewer' : 'View all deliveries'}
            </Button>
          )}
        </>
      )}
      {typeof dialog === 'object' && (
        <Dialog title="Delete alert?" close={close}>
          <ActionForm
            label="Delete alert"
            danger
            close={close}
            submit={async () => {
              await api('/webhooks/' + dialog.id, 'DELETE');
              close();
              refresh();
            }}
          >
            <p>This removes {dialog.name} from this project.</p>
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
