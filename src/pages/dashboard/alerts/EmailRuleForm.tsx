import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { ActionForm, field } from '../../../components/forms.tsx';
import type { EmailRecipient, EmailRule } from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import {
  emailAlertsPath,
  emailRule,
  type Source,
  type SavedRule,
} from './emailRule.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

export function RecipientForm({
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
          await api(emailAlertsPath + '/recipients', 'POST', {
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
        <Alert role="status">
          <AlertDescription>
            {demo
              ? 'Simulated recipient verified.'
              : 'Verification queued. Ask the recipient to open the link and select Verify email. Return here to finish.'}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}

export function EmailRuleForm({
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
          <Collapsible>
            <DisclosureTrigger>Add recipient</DisclosureTrigger>
            <CollapsibleContent
              forceMount
              className="data-[state=closed]:hidden"
            >
              <RecipientForm api={api} demo={demo} refresh={refresh} />
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <RecipientForm api={api} demo={demo} refresh={refresh} />
        ))}
      {!!stopped.length && (
        <p className="hint">
          Opted out · {stopped.map((r) => r.email).join(', ')}
        </p>
      )}
      {!!pending.length && (
        <Alert variant="attention" role="status">
          <AlertDescription>
            <p>
              Waiting for verification ·{' '}
              {pending.map((r) => r.email).join(', ')} · Ask them to open the
              email and select Verify email.
            </p>
            <Button type="button" size="sm" onClick={refresh}>
              Refresh
            </Button>
          </AlertDescription>
        </Alert>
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
              previous
                ? emailAlertsPath + '/rules/' + previous.id
                : emailAlertsPath + '/rules',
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
              <Alert variant="attention" role="status">
                <AlertDescription>
                  Source changed. Review who should receive these alerts.
                </AlertDescription>
              </Alert>
            )}
            {verified.map((r) => (
              <Label key={r.id} className="font-normal">
                <Checkbox
                  name="recipient"
                  value={r.id}
                  defaultChecked={previous?.recipientIds.includes(r.id)}
                />
                {r.email}
              </Label>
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
          <Label className="font-normal">
            <Checkbox
              name="recovery"
              defaultChecked={values?.recovery ?? true}
            />
            Notify me on recovery
          </Label>
          <Collapsible className="min-w-0 [overflow-wrap:anywhere]">
            <DisclosureTrigger>
              {servers ? 'Thresholds and timing' : 'Timing'}
            </DisclosureTrigger>
            <CollapsibleContent
              forceMount
              className="mt-[.8rem] grid gap-4 data-[state=closed]:hidden"
            >
              <fieldset
                disabled={!servers}
                hidden={!servers}
                className={servers ? 'contents' : undefined}
              >
                <Label className="font-normal">
                  <Checkbox
                    name="offline"
                    defaultChecked={thresholds?.offline ?? true}
                  />
                  Server offline
                </Label>
                <Label className="font-normal">
                  <Checkbox
                    name="checks"
                    defaultChecked={thresholds?.checks ?? true}
                  />
                  Private check problems
                </Label>
                <Label className="font-normal">
                  <Checkbox
                    name="containers"
                    defaultChecked={thresholds?.containers ?? true}
                  />
                  Container problems
                </Label>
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
            </CollapsibleContent>
          </Collapsible>
          {consequence}
        </ActionForm>
      )}
    </>
  );
}

// Mount only beside the row identified by the create response, never by name or position.
export function RuleReceipt({ rule }: { rule: SavedRule }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'center' });
  }, [rule]);
  return (
    <span
      className="rule-saved block mt-2 text-sm text-healthy-ink [overflow-wrap:anywhere]"
      tabIndex={-1}
      ref={ref}
      role="status"
    >
      {rule.text}
    </span>
  );
}
