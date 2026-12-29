import { useCallback, useState, type ReactNode } from 'react';
import { ActionForm, field } from '../../../components/forms.tsx';
import { Modal, Pill } from '../../../ui/feedback.tsx';
import { Table } from '../../../components/layout.tsx';
import { time } from '../../../shared/time.ts';
import { Input } from '../../../ui/controls.tsx';
import type {
  EmailAlerts,
  EmailRecipient,
  EmailRule,
  Monitor,
  Server,
} from '../../../shared/contracts.ts';
import { errorMessage, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { RuleReceipt } from './AlertEditor.tsx';
import { sourceName, serverName } from './alertIdentity.ts';
import type { Source, SavedRule } from './AlertEditor.tsx';
import { emailRule, emailSummary } from './emailRule.ts';

const events: Record<string, string> = {
  verify: 'Verification',
  test: 'Test',
  down: 'Outage',
  recovery: 'Recovery',
  infrastructure: 'Server issue',
  infrastructure_recovery: 'All clear',
};
const path = '/email-alerts';
type Edit =
  | { kind: 'rule'; item: EmailRule }
  | { kind: 'recipient'; item: EmailRecipient };

function RecipientForm({
  api,
  demo,
  refresh,
}: {
  api: Request;
  demo: boolean;
  refresh(): void;
}) {
  const [sent, notify] = useState(false);
  return (
    <>
      <ActionForm
        label={demo ? 'Simulate verification' : 'Send verification'}
        submit={async (form) => {
          notify(false);
          await api(path + '/recipients', 'POST', {
            email: field(form, 'email').trim(),
          });
          notify(true);
          refresh();
        }}
      >
        <label>
          Email address
          <Input
            type="email"
            name="email"
            required
            maxLength={254}
            disabled={demo}
            autoComplete="off"
            defaultValue={demo ? 'ops@example.org' : ''}
            placeholder="ops@example.org"
          />
        </label>
        <p className="hint">
          {demo
            ? 'Demo only · No email will be sent.'
            : 'Choose someone who expects an invitation. They must confirm within 30 minutes.'}
        </p>
      </ActionForm>
      {sent && (
        <p role="status">
          {demo
            ? 'Simulated recipient verified.'
            : 'Verification queued. Ask the recipient to open the link and select Verify email. Return here to finish.'}
        </p>
      )}
    </>
  );
}

export function NewRule({
  api,
  demo,
  recipients,
  refresh,
  close,
  choice,
  label,
  previous,
  validate,
  saved,
  ruleName,
  rename,
  consequence,
  reviewRecipients,
}: {
  api: Request;
  demo: boolean;
  recipients: EmailRecipient[];
  choice?: Source;
  label: string;
  previous?: EmailRule;
  refresh(): void;
  close(): void;
  validate(): Promise<void>;
  saved(destination: string, id?: string): Promise<void>;
  ruleName?: string;
  rename(value: string): void;
  consequence: ReactNode;
  reviewRecipients: boolean;
}) {
  const { source, id } = choice ?? { source: 'servers' as const, id: '' };
  const servers = source === 'servers';
  const values = previous?.settings;
  const thresholds = previous?.source === 'servers' ? values : undefined;
  const verified = recipients.filter((r) => r.verified && !r.stoppedAt);
  const stopped = recipients.filter((r) => r.stoppedAt);
  const pending = recipients.filter((r) => !r.verified && !r.stoppedAt);
  return (
    <>
      {!verified.length && <h3>Who should get alerts?</h3>}
      {recipients.length < 10 &&
        (verified.length || pending.length ? (
          <details>
            <summary>Add recipient</summary>
            <RecipientForm api={api} demo={demo} refresh={refresh} />
          </details>
        ) : (
          <RecipientForm api={api} demo={demo} refresh={refresh} />
        ))}
      {!!stopped.length && (
        <p className="hint">
          Opted out · {stopped.map((r) => r.email).join(', ')}
        </p>
      )}
      {!!pending.length && (
        <p className="hint" role="status">
          Waiting for verification · {pending.map((r) => r.email).join(', ')} ·
          Ask them to open the email and select Verify email.
          <button
            type="button"
            className="button quiet compact"
            onClick={refresh}
          >
            Refresh
          </button>
        </p>
      )}
      {!!verified.length && choice && (
        <ActionForm
          label={
            previous
              ? previous.enabled
                ? 'Save changes'
                : 'Save changes · keep paused'
              : 'Save email alert'
          }
          close={close}
          submit={async (form) => {
            const rule = emailRule(form, source, id, recipients);
            await validate();
            const result = await api<{ id?: string }>(
              previous ? path + '/rules/' + previous.id : path + '/rules',
              previous ? 'PATCH' : 'POST',
              previous ? { ...rule, expectedVersion: previous.version } : rule,
            );
            await saved(
              recipients
                .filter((r) => rule.recipientIds.includes(r.id))
                .map((r) => r.email)
                .join(', '),
              result?.id,
            );
          }}
        >
          <fieldset className="grid gap-2 min-w-0 p-3 border border-line [overflow-wrap:anywhere]">
            <legend>Recipients</legend>
            {reviewRecipients && (
              <p role="status" className="hint">
                Source changed. Review who should receive these alerts.
              </p>
            )}
            {verified.map((r) => (
              <label key={r.id} className="checkbox">
                <Input
                  name="recipient"
                  type="checkbox"
                  value={r.id}
                  defaultChecked={previous?.recipientIds.includes(r.id)}
                />
                {r.email}
              </label>
            ))}
          </fieldset>
          <label>
            Rule name
            <Input
              name="name"
              maxLength={80}
              required
              value={ruleName ?? label.slice(0, 80)}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <p className="hint">
            {servers
              ? 'Default conditions include offline, high usage, private check and container problems.'
              : 'Get a notification when a monitor goes down.'}
          </p>
          <label className="checkbox">
            <Input
              type="checkbox"
              name="recovery"
              defaultChecked={values?.recovery ?? true}
            />
            Notify me on recovery
          </label>
          <details className="min-w-0 [overflow-wrap:anywhere] [&[open]>:not(summary)]:mt-[.8rem]">
            <summary>{servers ? 'Thresholds and timing' : 'Timing'}</summary>
            <fieldset
              disabled={!servers}
              hidden={!servers}
              className={servers ? 'contents' : undefined}
            >
              <label className="checkbox">
                <Input
                  type="checkbox"
                  name="offline"
                  defaultChecked={thresholds?.offline ?? true}
                />
                Server offline
              </label>
              <label className="checkbox">
                <Input
                  type="checkbox"
                  name="checks"
                  defaultChecked={thresholds?.checks ?? true}
                />
                Private check problems
              </label>
              <label className="checkbox">
                <Input
                  type="checkbox"
                  name="containers"
                  defaultChecked={thresholds?.containers ?? true}
                />
                Container problems
              </label>
              <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-[.65rem] [&_input]:min-w-0 [&_label]:min-w-0 below-460px:grid-cols-[minmax(0,1fr)]">
                {['CPU', 'Memory', 'Disk'].map((key) => (
                  <label key={key}>
                    {key} %
                    <Input
                      type="number"
                      required
                      name={key.toLowerCase()}
                      defaultValue={
                        thresholds?.[
                          key.toLowerCase() as 'memory' | 'cpu' | 'disk'
                        ] ?? 90
                      }
                      min={0}
                      max={100}
                    />
                  </label>
                ))}
              </div>
              <p className="hint">Use 0 to ignore a resource.</p>
              <label>
                Minutes above threshold
                <Input
                  name="sustain"
                  type="number"
                  required
                  min={0}
                  max={60}
                  defaultValue={thresholds?.sustain ?? 0}
                />
              </label>
              <p className="hint">0 alerts on the first high reading.</p>
            </fieldset>
            <label>
              Cooldown in minutes
              <Input
                name="cooldown"
                type="number"
                required
                min={0}
                max={1440}
                defaultValue={values?.cooldown ?? 5}
              />
            </label>
          </details>
          {consequence}
        </ActionForm>
      )}
    </>
  );
}

export function useEmailAlerts(
  api: Request,
  revision: number,
  editing: boolean,
) {
  const [edit, open] = useState<Edit>();
  const load = useCallback(
    async (signal: AbortSignal) => {
      const data = await api<EmailAlerts>(path, 'GET', undefined, signal);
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
        path + '/rules/' + id + '/test',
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
      await api(path + url, method, body);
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
      {notice && <p role="status">{notice}</p>}
      {failure && <p role="alert">{failure}</p>}
      {error && (
        <p role="alert">
          Email alerts unavailable.{' '}
          <button className="button quiet compact" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {data && (
        <>
          {!data.configured && (
            <p className="hint">
              Email delivery isn’t configured. You can still create a webhook
              alert.
            </p>
          )}
          {demo && (
            <p className="hint">
              Simulated workspace · Nothing leaves this browser.
            </p>
          )}
          {!!rules.length && (
            <Table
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
                      <details>
                        <summary>Recipients · {count} active</summary>
                        {recipients
                          .filter((r) => r?.verified && !r.stoppedAt)
                          .map((r) => r?.email ?? 'Unavailable')
                          .join(', ') || 'No active recipients'}
                      </details>
                      <details>
                        <summary>Conditions</summary>
                        {emailSummary(rule)}
                      </details>
                    </>,
                    source,
                    count ? (
                      <Pill state={rule.enabled ? 'operational' : 'paused'}>
                        {rule.enabled ? 'Enabled' : 'Disabled'}
                      </Pill>
                    ) : (
                      <>
                        <Pill state="degraded">No active recipients</Pill>
                        <small>
                          Rule {rule.enabled ? 'enabled' : 'disabled'}
                        </small>
                      </>
                    ),
                    <div
                      className={`flex flex-wrap items-start gap-2 [&_details]:text-left [&_summary]:min-h-11 [&_summary]:p-2.5 [&_summary]:cursor-pointer
            [&_.button.compact]:min-h-11 [&_.button.compact]:whitespace-normal [&_details_button]:block`}
                    >
                      {count ? (
                        <button
                          className="button secondary compact"
                          disabled={pending || !ready || !rule.enabled}
                          onClick={() => void test(rule.id)}
                        >
                          Send test to {count}{' '}
                          {count === 1 ? 'recipient' : 'recipients'}
                        </button>
                      ) : (
                        <button
                          className="button secondary compact"
                          disabled={pending || !ready}
                          onClick={() => replace(rule)}
                        >
                          Choose recipients
                        </button>
                      )}
                      <details>
                        <summary>More</summary>
                        {!!count && (
                          <button
                            className="button quiet compact"
                            disabled={pending || !ready}
                            onClick={() => replace(rule)}
                          >
                            Edit
                          </button>
                        )}
                        <button
                          className="button quiet compact"
                          disabled={
                            pending || !!error || (!ready && !rule.enabled)
                          }
                          onClick={() =>
                            void act(
                              '/rules/' + rule.id,
                              'PATCH',
                              'Email rule updated.',
                              { enabled: !rule.enabled },
                            )
                          }
                        >
                          {rule.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          className="button quiet compact"
                          disabled={pending || !!error}
                          onClick={() => open({ kind: 'rule', item: rule })}
                        >
                          Delete
                        </button>
                      </details>
                    </div>,
                  ],
                };
              })}
            />
          )}
          {(ready || data.recipients.length > 0) && (
            <details className="card card-body min-w-0 [overflow-wrap:anywhere] [&_.actions]:mt-[.8rem] [&_form]:mt-[.8rem] [&_form]:max-w-[30rem] [&_form]:grid-cols-[minmax(0,1fr)]">
              <summary>
                Recipients ·{' '}
                {
                  data.recipients.filter((r) => r.verified && !r.stoppedAt)
                    .length
                }{' '}
                active of {data.recipients.length}
              </summary>
              {data.recipients.map((r) => (
                <div key={r.id} className="actions">
                  <strong>{r.email}</strong>
                  <Pill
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
                  </Pill>
                  {!r.verified && !r.stoppedAt && (
                    <button
                      className="button secondary compact"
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
                    </button>
                  )}
                  {data.rules.some((rule) =>
                    rule.recipientIds.includes(r.id),
                  ) ? (
                    <small>In use</small>
                  ) : (
                    <button
                      className="button quiet compact"
                      disabled={pending || !!error}
                      onClick={() => open({ kind: 'recipient', item: r })}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {ready && data.recipients.length < 10 && (
                <RecipientForm demo={demo} api={api} refresh={refresh} />
              )}
            </details>
          )}
          {!!deliveries.length && (
            <>
              <Table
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
                <button
                  className="button quiet compact"
                  onClick={() => more(!showAll)}
                >
                  {showAll ? 'Show fewer emails' : 'All email deliveries'}
                </button>
              )}
            </>
          )}
          {edit && (
            <Modal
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
                    path +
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
                  from this workspace.
                </p>
                {edit.kind === 'recipient' && edit.item.stoppedAt && (
                  <p>
                    Removing this record clears the opt-out. Only invite them
                    again if they ask. They must verify again before receiving
                    alerts.
                  </p>
                )}
              </ActionForm>
            </Modal>
          )}
        </>
      )}
    </>
  );
}
