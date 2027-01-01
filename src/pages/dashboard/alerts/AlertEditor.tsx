import { useState, useEffect, useRef } from 'react';
import { ActionForm, field } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import type {
  EmailAlerts,
  List,
  Monitor,
  Server,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { sourceName, serverName } from './alertIdentity.ts';
import { EmailRuleForm } from './EmailRuleForm.tsx';
import type { Source, SavedRule, Editor } from './emailRule.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input, NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card, CardContent, CardTitle } from '../../../ui/shadcn/card.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';
// With email off, webhook is the only delivery, so a new rule starts there
// instead of showing a choice with nothing chosen and no form. A server-wide
// webhook still waits for its scope review, and an edit keeps its channel.
export function deliveryChannel({
  chosen,
  emailOff,
  editing,
  wide,
}: {
  chosen: 'email' | 'webhook' | undefined;
  emailOff: boolean;
  editing: boolean;
  wide: boolean;
}): 'email' | 'webhook' | undefined {
  if (chosen) return chosen;
  return emailOff && !editing && !wide ? 'webhook' : undefined;
}

export function alertOrigin(hash: string): Source | undefined {
  const query = new URLSearchParams(hash.split('?')[1]);
  if (query.has('server'))
    return { source: 'servers', id: query.get('server') || 'missing' };
  if (query.has('monitor'))
    return { source: 'monitors', id: query.get('monitor') || 'missing' };
}
export function sameTarget(a?: Server | Monitor, b?: Server | Monitor) {
  return (
    !!a &&
    !!b &&
    a.id === b.id &&
    a.name === b.name &&
    (!('target' in a || 'target' in b) ||
      ('target' in a &&
        'target' in b &&
        a.target === b.target &&
        a.type === b.type &&
        a.region === b.region))
  );
}

export function AlertEditor({
  stale,
  emailUnavailable,
  api,
  demo,
  editor,
  servers,
  monitors,
  email,
  refresh,
  saved,
  close,
}: {
  api: Request;
  demo: boolean;
  editor: Editor;
  servers: Server[];
  monitors: Monitor[];
  email: EmailAlerts | null;
  stale: boolean;
  emailUnavailable: boolean;
  refresh(): void;
  saved(rule: SavedRule, scope?: Source): void;
  close(): void;
}) {
  const { initial, previous } = editor;
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const targets = { servers, monitors };
  const [choice, choose] = useState(
    () =>
      initial && {
        ...initial,
        target: targets[initial.source].find((t) => t.id === initial.id),
      },
  );
  const [chosenChannel, setChannel] = useState(editor.channel);
  const [ruleName, rename] = useState(previous?.name);
  const [reviewScope, requestScope] = useState(false);
  const [wideConfirmed, confirmWide] = useState(false);
  const [reviewRecipients, review] = useState(false);
  const server = choice?.source === 'servers';
  const missing =
    !!choice?.id &&
    !sameTarget(
      choice.target,
      targets[choice.source].find((t) => t.id === choice.id),
    );
  const label = choice?.id
    ? choice.target?.name
    : choice
      ? server
        ? 'All servers'
        : 'All monitors'
      : 'Choose a source';
  const wide = !!choice?.id && server;
  const target = choice?.target;
  const source = target
    ? 'type' in target
      ? sourceName(target, monitors)
      : serverName(target, servers)
    : label;
  const previousHook = previous && 'event' in previous ? previous : undefined;
  const consequence = previous && (
    <Alert>
      <AlertDescription>
        {previous.enabled
          ? 'Delivery stays enabled.'
          : 'Delivery stays paused.'}{' '}
        {previousHook && 'Enter the destination URL again.'}
      </AlertDescription>
    </Alert>
  );
  const channel = deliveryChannel({
    chosen: chosenChannel,
    emailOff: emailUnavailable || !email?.configured,
    editing: !!previous,
    wide,
  });
  const hookReady = channel === 'webhook' && (!wide || wideConfirmed);
  function selectChannel(next: 'email' | 'webhook') {
    requestScope(false);
    confirmWide(false);
    setChannel(next);
  }
  async function validate() {
    if (stale || (channel === 'email' && emailUnavailable))
      throw new Error('Refresh the alert sources before saving.');
    if (!choice || missing) throw new Error('Choose a current alert source.');
    if (previous && !previous.version && !demo)
      throw new Error('Editing isn’t available. Refresh and reopen the rule.');
    if (choice.id) {
      const list = await api<List<Monitor | Server>>('/' + choice.source);
      if (
        !sameTarget(
          choice.target,
          list.items.find((t) => t.id === choice.id),
        )
      )
        throw new Error(
          'This source changed. Review your selection before saving.',
        );
    }
  }
  async function finish(destination: string, id?: string) {
    const globalHook = channel === 'webhook' && server;
    const scope =
      choice?.id && !globalHook
        ? { id: choice.id, source: choice.source }
        : undefined;
    const receipt = (message: string) => {
      if (active.current && channel)
        saved(
          {
            channel,
            id,
            text:
              message +
              ' · ' +
              (globalHook ? 'All servers' : source) +
              ' → ' +
              destination,
          },
          scope,
        );
    };
    receipt(
      previous
        ? previous.enabled
          ? 'Changes saved · Delivery enabled'
          : 'Changes saved · Still paused'
        : (channel === 'email' ? 'Email alert' : 'Webhook alert') + ' saved.',
    );
  }
  return (
    <div className="detail-view">
      {(stale || (emailUnavailable && channel === 'email')) && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>Unable to refresh sources. Your draft is still here.</p>
            <Button type="button" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="justify-self-start"
        onClick={close}
      >
        ← Back to alerts
      </Button>
      <Heading
        title={previous ? 'Edit alert' : 'Create alert'}
        description={
          demo
            ? 'Simulated · Nothing leaves this browser.'
            : 'Choose who should hear about a problem.'
        }
      />
      <div className="composer-columns">
        <Card>
          <CardContent className="compose-fields">
            <label>
              What should trigger this alert?
              <NativeSelect
                aria-label="Source"
                value={
                  missing
                    ? 'missing'
                    : choice
                      ? choice.source + '/' + choice.id
                      : ''
                }
                onChange={(event) => {
                  const key = event.target.value;
                  if (key === 'missing' || !key) return;
                  const [kind, id = ''] = key.split('/');
                  const source = kind === 'servers' ? 'servers' : 'monitors';
                  if (
                    choice &&
                    (source !== choice.source || choice.id !== id)
                  ) {
                    review(true);
                    confirmWide(false);
                    requestScope(
                      channel === 'webhook' && source === 'servers' && !!id,
                    );
                  }
                  choose({
                    source,
                    id,
                    target: targets[source].find((t) => t.id === id),
                  });
                }}
              >
                {!choice && (
                  <option value="" disabled>
                    Choose a source
                  </option>
                )}
                {missing && <option value="missing">Unavailable</option>}
                <option value="servers/">All servers</option>
                {servers.map((s) => (
                  <option key={s.id} value={'servers/' + s.id}>
                    {'Server · ' + serverName(s, servers)}
                  </option>
                ))}
                <option value="monitors/">All monitors</option>
                {monitors.map((m) => (
                  <option key={m.id} value={'monitors/' + m.id}>
                    {'Monitor · ' + sourceName(m, monitors)}
                  </option>
                ))}
              </NativeSelect>
            </label>
            {missing && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  That server or monitor is unavailable. Choose another source.
                </AlertDescription>
              </Alert>
            )}
            {!previous && choice && !missing && (
              <ToggleGroup
                type="single"
                aria-label="Delivery"
                value={
                  channel === 'email' ? 'email' : hookReady ? 'webhook' : ''
                }
                onValueChange={(next) => {
                  if (next === 'email') selectChannel('email');
                  else if (next === 'webhook' && wide) requestScope(true);
                  else if (next === 'webhook') selectChannel('webhook');
                }}
              >
                <ToggleGroupItem
                  value="email"
                  className="min-h-11 whitespace-normal"
                  disabled={emailUnavailable || !email?.configured}
                >
                  {wide ? 'Email for this server' : 'Email'}
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="webhook"
                  className="min-h-11 whitespace-normal"
                >
                  {wide ? 'Webhook · all servers' : 'Webhook'}
                </ToggleGroupItem>
              </ToggleGroup>
            )}
            {reviewScope && wide && !missing && (
              <Alert variant="attention">
                <AlertDescription>
                  <p>
                    Switch from {source} to all current and future servers for
                    this webhook?
                  </p>
                  <div className="actions">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        requestScope(false);
                        if (channel === 'webhook' && !wideConfirmed) {
                          if (previous) {
                            choose(
                              initial && {
                                ...initial,
                                target: targets[initial.source].find(
                                  (t) => t.id === initial.id,
                                ),
                              },
                            );
                          } else setChannel(undefined);
                        }
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => {
                        confirmWide(true);
                        requestScope(false);
                        setChannel('webhook');
                      }}
                    >
                      Use all servers
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}
            {(emailUnavailable || !email?.configured) &&
              channel !== 'email' && (
                <p className="hint">
                  Email is unavailable. You can still create a webhook alert.{' '}
                  {emailUnavailable && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={refresh}
                    >
                      Retry
                    </Button>
                  )}
                </p>
              )}
            {wide && hookReady && (
              <Alert>
                <AlertDescription>
                  This webhook covers all current and future servers.
                </AlertDescription>
              </Alert>
            )}
            {email?.configured && choice && !previousHook && (
              <div
                hidden={channel !== 'email' || reviewScope}
                className="min-w-0"
              >
                <EmailRuleForm
                  reviewRecipients={reviewRecipients}
                  api={api}
                  demo={demo}
                  recipients={email.recipients}
                  previous={
                    previous && 'settings' in previous ? previous : undefined
                  }
                  refresh={refresh}
                  close={close}
                  ruleName={ruleName}
                  rename={rename}
                  consequence={consequence}
                  choice={missing ? undefined : choice}
                  label={label ?? ''}
                  validate={validate}
                  saved={finish}
                />
              </div>
            )}
            {choice && (!previous || previousHook) && (
              <div
                hidden={!hookReady || missing || reviewScope}
                className="min-w-0"
              >
                <ActionForm
                  label={
                    previousHook
                      ? previousHook.enabled
                        ? 'Save changes'
                        : 'Save changes · keep paused'
                      : 'Save webhook alert'
                  }
                  close={close}
                  submit={async (form) => {
                    if (!hookReady || reviewScope)
                      throw new Error('Confirm the wider scope first.');
                    await validate();
                    const rule = await api<{ id?: string }>(
                      previousHook
                        ? '/webhooks/' + previousHook.id
                        : '/webhooks',
                      previousHook ? 'PATCH' : 'POST',
                      {
                        ...(previousHook
                          ? { expectedVersion: previousHook.version }
                          : {}),
                        name: field(form, 'name'),
                        url: demo ? undefined : field(form, 'url'),
                        monitorId: server || !choice.id ? null : choice.id,
                        event: server ? 'infrastructure' : field(form, 'event'),
                      },
                    );
                    await finish('Webhook · ' + field(form, 'name'), rule?.id);
                  }}
                >
                  <label>
                    Name
                    <Input
                      name="name"
                      required
                      maxLength={80}
                      value={ruleName ?? ''}
                      onChange={(e) => rename(e.target.value)}
                      placeholder="On-call notification"
                    />
                  </label>
                  {!demo && (
                    <label>
                      Webhook URL
                      <Input
                        type="url"
                        required
                        name="url"
                        placeholder="https://example.org/alert"
                        autoComplete="off"
                      />
                    </label>
                  )}
                  {server && (
                    <p>
                      Offline, CPU, memory or disk at 90%, private check and
                      container failures.
                    </p>
                  )}
                  <div hidden={server}>
                    <label>
                      Events
                      <NativeSelect
                        name="event"
                        disabled={server}
                        defaultValue={
                          previousHook?.event === 'infrastructure'
                            ? 'both'
                            : previousHook?.event || 'both'
                        }
                      >
                        <option value="both">Outage and recovery</option>
                        <option value="down">Outage</option>
                        <option value="recovery">Recovery</option>
                      </NativeSelect>
                    </label>
                  </div>
                  {consequence}
                </ActionForm>
              </div>
            )}
          </CardContent>
        </Card>
        {choice &&
          !missing &&
          !reviewScope &&
          channel &&
          (hookReady ||
            (channel === 'email' &&
              email?.recipients.some((r) => r.verified && !r.stoppedAt))) && (
            <div className="monitor-side">
              <Card>
                <CardContent className="compose-fields">
                  <CardTitle>Rule summary</CardTitle>
                  <strong>
                    {channel === 'webhook' && server ? 'All servers' : source}
                  </strong>
                  <span>
                    {channel === 'webhook' ? 'Webhook · HTTPS POST' : 'Email'}
                  </span>
                </CardContent>
              </Card>
            </div>
          )}
      </div>
    </div>
  );
}
