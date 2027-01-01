import { StatusBadge } from '../../components/StatusBadge.tsx';
import { DataTable } from '../../components/DataTable.tsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminPilot } from '../../shared/contracts.ts';
import { Heading } from '../../components/layout.tsx';
import { Loading } from '../../ui/feedback.tsx';
import { HttpError, type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import {
  adminChange,
  controls,
  labels,
  pilotPath,
  privateLink,
  snapshot,
  type Control,
} from './community.ts';
import { CustomerProbes, type CustomerProbeChange } from './CustomerProbes.tsx';
import { adminOffers } from '../../shared/probeOffers.ts';
import { OfferPanel } from './OfferPanel.tsx';
import { parseOffers } from './offers.ts';
import { ProbeApplications } from './ProbeApplications.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import { Dialog } from '../../ui/shadcn/dialog.tsx';
import { Textarea } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Checkbox } from '../../ui/shadcn/checkbox.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { Card, CardTitle } from '../../ui/shadcn/card.tsx';

const states: Record<AdminPilot['state'], string> = {
  empty: 'No participant',
  invited: 'Invite pending',
  review: 'Invite opened',
  setup: 'Waiting for launch',
  pairing: 'Confirming device',
  waiting: 'Waiting for first reading',
  fresh: 'Fresh reading',
  stale: 'Missing readings',
  paused: 'Paused by host',
  held: 'Paused by admin',
  quarantined: 'Quarantined',
  revoked: 'Revoked',
  expired: 'Expired',
};

const effects = {
  promote:
    'The host will see an offer in their pilot controls. The trial still ends on time unless they accept. Installing a background service requires a separate local decision.',
  pause:
    'Block new checks until an administrator lifts this pause. The host keeps control of their own pause.',
  resume:
    'Allow scheduled checks again. The host’s own pause and quiet hours will still apply.',
  quarantine:
    'Stop accepting readings from this PC. Returning requires revocation, deletion and a fresh invitation.',
  revoke:
    'Cancel the invite and stop accepting readings. Existing activity stays available until deletion.',
  delete:
    'Permanently remove the pairing and readings from the active database. This frees the single Delhi slot.',
};

const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Asia/Kolkata',
});
const when = (seconds: number) =>
  seconds ? date.format(seconds * 1000) + ' IST' : '—';
const now = () => Math.floor(Date.now() / 1000);

function CreateInvite({
  submit,
  busy,
}: {
  submit(skipTrial: boolean): void;
  busy: boolean;
}) {
  const [skipTrial, skip] = useState(false);
  const [confirmed, confirm] = useState(false);
  return (
    <form
      className="grid grid-cols-1 gap-4 min-w-0 max-w-[42rem]"
      onSubmit={(event) => {
        event.preventDefault();
        if (confirmed && !busy) submit(skipTrial);
      }}
    >
      <Label className="items-start leading-[1.55]">
        <Checkbox
          className="mt-1"
          disabled={busy}
          aria-describedby="hosting-mode"
          checked={skipTrial}
          onCheckedChange={(checked) => {
            skip(checked === true);
            confirm(false);
          }}
        />
        Skip trial
      </Label>
      <p className="metric" id="hosting-mode" role="status">
        {skipTrial
          ? 'Invite this host to run in the background until disconnected. They must agree and approve installation on their computer.'
          : 'The 24-hour trial starts when you create the link. You can offer ongoing hosting during the trial.'}
      </p>
      <Label className="items-start leading-[1.55]">
        <Checkbox
          className="mt-1"
          required
          checked={confirmed}
          disabled={busy}
          onCheckedChange={(checked) => confirm(checked === true)}
        />
        I confirmed permission for{' '}
        {skipTrial ? 'ongoing hosting' : 'the 24-hour trial'} and reviewed data
        limits, provider logs and backup retention with the host.
      </Label>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" disabled={busy || !confirmed}>
          Create invite
        </Button>
        <span className="metric">One private link · expires in 15 minutes</span>
      </div>
    </form>
  );
}

function Handoff({
  link,
  clear,
}: {
  link: string;
  clear(copied: boolean): void;
}) {
  const [manual, fallback] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (manual) area.current?.select();
  }, [manual]);
  return (
    <div className="grid gap-3 min-w-0">
      <p>
        Share only with the agreed host. The link is available here once.
        Leaving this page clears it.
      </p>
      {manual && (
        <Label className="grid min-w-0 items-stretch">
          Copy this private link manually
          <Textarea
            readOnly
            ref={area}
            autoComplete="off"
            spellCheck={false}
            value={link}
            rows={3}
          />
        </Label>
      )}
      <div className="flex flex-wrap gap-2">
        {!manual && (
          <Button
            variant="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                clear(true);
              } catch {
                fallback(true);
              }
            }}
          >
            Copy private link
          </Button>
        )}
        <Button variant="secondary" onClick={() => clear(false)}>
          Dismiss link
        </Button>
      </div>
    </div>
  );
}

function Activity({ pilot }: { pilot: AdminPilot }) {
  return (
    <>
      <dl className="grid grid-cols-3 below-48rem:grid-cols-2 below-28rem:grid-cols-1 gap-3 m-0 [&_dd]:m-0 [&_dd]:font-bold">
        {[
          ['Checks issued · 48h', pilot.issued],
          ['Readings · 48h', pilot.accepted],
          ['Failed readings · 48h', pilot.failed],
          ['Last attempt', when(pilot.lastAttempt)],
          ['Last HTTP 200', when(pilot.lastSuccess)],
          ['Next allowed', when(pilot.next)],
        ].map(([label, value]) => (
          <div key={label} className="grid gap-1">
            <dt className="metric">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {pilot.recent.length > 0 && (
        <DataTable
          title="Latest readings"
          columns={['Time', 'Outcome', 'First byte', 'Total']}
          rows={pilot.recent.map((r, i) => ({
            id: String(i),
            cells: [
              when(r.at),
              <StatusBadge
                state={r.status === 200 ? 'operational' : 'degraded'}
              >
                {r.status ? 'HTTP ' + r.status : r.error || 'Failed'}
              </StatusBadge>,
              r.status ? r.firstMs + ' ms' : '—',
              r.totalMs + ' ms',
            ],
          }))}
        />
      )}
    </>
  );
}

type Choice = {
  action: Exclude<Control, 'invite'>;
  revision: string;
  state: AdminPilot['state'];
};
type Link = { url: string; revision: string; expires: number };

export default function CommunityProbes({ request }: { request: Request }) {
  const [version, update] = useState(0);
  const [pending, select] = useState<Choice>();
  const [link, show] = useState<Link>();
  const [notice, notify] = useState('');
  const [linkNotice, setLinkNotice] = useState('');
  const [busy, saving] = useState(false);
  const writing = useRef<AbortController | null>(null);
  const load = useCallback(
    async (signal: AbortSignal) => ({
      pilot: snapshot(
        await request<AdminPilot>(
          pilotPath,
          'GET',
          undefined,
          AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        ),
      ),
      version,
    }),
    [request, version],
  );
  const { data, error, refresh, updatedAt } = useResource(
    load,
    version,
    15000,
    true,
  );
  const loadOffers = useCallback(
    async (signal: AbortSignal) =>
      parseOffers(
        await request<unknown>(
          adminOffers,
          'GET',
          undefined,
          AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        ),
      ),
    [request],
  );
  const offers = useResource(loadOffers, version, 15000, true);
  const pilot = !error && data?.version === version ? data.pilot : undefined;
  const action =
    pilot &&
    pending?.revision === pilot.revision &&
    pending.state === pilot.state
      ? pending.action
      : undefined;

  useEffect(() => {
    function hide() {
      show(undefined);
      writing.current?.abort();
    }
    window.addEventListener('pagehide', hide);
    return () => {
      window.removeEventListener('pagehide', hide);
      writing.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (pilot?.state !== 'invited') setLinkNotice('');
  }, [pilot?.state]);
  useEffect(() => {
    if (!link) return;
    if (
      error ||
      (pilot && (pilot.revision !== link.revision || pilot.state !== 'invited'))
    ) {
      show(undefined);
      return;
    }
    const expiry = setTimeout(
      () => {
        show(undefined);
        refresh();
      },
      Math.max(0, link.expires * 1000 - Date.now()),
    );
    return () => clearTimeout(expiry);
  }, [link, pilot, error, refresh]);

  async function apply(control: Control, skipTrial = false) {
    if (!pilot || !controls(pilot).includes(control)) return;
    return write(adminChange(control, pilot.revision, skipTrial));
  }

  async function write(
    change: ReturnType<typeof adminChange> | CustomerProbeChange,
  ) {
    if (!pilot || writing.current || change.revision !== pilot.revision) return;
    const control = change.action;
    const controller = new AbortController();
    writing.current = controller;
    saving(true);
    notify('');
    show(undefined);
    try {
      const result = await request<AdminPilot>(
        pilotPath,
        'POST',
        change,
        AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      );
      if (control === 'invite') {
        if (
          result.state !== 'invited' ||
          !result.revision ||
          !(result.expires > now())
        )
          throw new Error();
        show({
          url: privateLink(result.invite),
          expires: result.expires,
          revision: result.revision,
        });
      } else {
        snapshot(result);
        notify(control === 'delete' ? 'Pilot data deleted.' : 'Pilot updated.');
      }
    } catch (err) {
      notify(
        err instanceof HttpError && err.status === 409
          ? control === 'admit-customer-project'
            ? 'Admission is unavailable. Check the TXT record, endpoint and current workspace admission.'
            : 'The pilot changed. Check its current state before continuing.'
          : 'Couldn’t confirm this change. Check the refreshed status before retrying.',
      );
    } finally {
      writing.current = null;
      saving(false);
      select(undefined);
      update((v) => v + 1);
    }
  }

  return (
    <div className="community-probe-admin grid grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere] [&_[data-slot=button]]:max-w-full [&_[data-slot=button]]:whitespace-normal [&_.pill]:whitespace-normal">
      <Heading
        title="Community probes"
        description="Review contributors and manage the New Delhi pilot."
      >
        <Button
          variant="secondary"
          onClick={() => {
            refresh();
            offers.refresh();
          }}
          disabled={busy}
        >
          Refresh
        </Button>
      </Heading>
      <ProbeApplications request={request} />
      {offers.status === 'ready' ? (
        <OfferPanel
          request={request}
          data={offers.data}
          refresh={offers.refresh}
        />
      ) : offers.status === 'failed' ? (
        <Alert role="status">
          Customer check offers unavailable.{' '}
          <button onClick={offers.refresh}>Retry</button>
        </Alert>
      ) : null}
      {notice && <Alert role="status">{notice}</Alert>}
      {linkNotice && <Alert role="status">{linkNotice}</Alert>}
      {error ? (
        <Alert variant="destructive" role="alert">
          Pilot status unavailable. Refresh to retry.
        </Alert>
      ) : !pilot ? (
        <Loading inline label="Checking pilot…" />
      ) : (
        <Card className="grid gap-4 grid-cols-[minmax(0,1fr)] p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <CardTitle>New Delhi</CardTitle>
            <StatusBadge
              state={
                pilot.state === 'fresh'
                  ? pilot.recent[0]?.status === 200
                    ? 'operational'
                    : 'degraded'
                  : ['held', 'paused', 'empty', 'expired', 'revoked'].includes(
                        pilot.state,
                      )
                    ? 'paused'
                    : ['quarantined', 'stale'].includes(pilot.state)
                      ? 'degraded'
                      : 'pending'
              }
            >
              {states[pilot.state]}
              {pilot.state === 'fresh' &&
                (pilot.recent[0]?.status === 200 ? ' · HTTP 200' : ' · failed')}
            </StatusBadge>
          </div>
          {pilot.state === 'empty' ? (
            <>
              <p>
                The probe checks <strong>pninefive.xyz/health</strong> at most
                once every five minutes. These readings have no effect on
                customer uptime or alerts.
              </p>
              {pilot.ready ? (
                <CreateInvite
                  submit={(skip) => apply('invite', skip)}
                  busy={busy}
                />
              ) : (
                <Alert variant="attention" role="status">
                  Invites are unavailable until signing is configured.
                </Alert>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {['invited', 'review', 'setup', 'pairing'].includes(
                  pilot.state,
                ) && <span>Invite expires · {when(pilot.expires)}</span>}
                <span>
                  {pilot.ongoing
                    ? 'Ongoing hosting'
                    : 'Trial ends · ' + when(pilot.stop)}
                </span>
                {pilot.end > pilot.start &&
                  (pilot.start > 0 || pilot.end < 24) && (
                    <span>
                      Active hours · {pilot.start}:00–{pilot.end}:00 IST
                    </span>
                  )}
              </div>
              {pilot.state === 'invited' &&
                (link &&
                link.revision === pilot.revision &&
                link.expires > now() ? (
                  <Handoff
                    link={link.url}
                    clear={(copied) => {
                      show(undefined);
                      setLinkNotice(
                        copied
                          ? 'Link copied. Share it privately.'
                          : 'Link dismissed.',
                      );
                    }}
                  />
                ) : (
                  <p>
                    Waiting for the host. Lost the link? Revoke access and
                    delete the old invite before starting again.
                  </p>
                ))}
              {pilot.promotionPending && (
                <Alert variant="info" role="status">
                  Ongoing hosting offered. Ask the host to open their pilot
                  controls before the trial ends.
                </Alert>
              )}
              {pilot.state === 'review' && (
                <p>The private link was opened. Waiting for consent.</p>
              )}
              {pilot.state === 'setup' && (
                <p>The host accepted. Waiting for the probe to open.</p>
              )}
              {pilot.state === 'pairing' && (
                <p>Waiting for the host to confirm the PC in their browser.</p>
              )}
              {pilot.state === 'waiting' && (
                <p>Device paired. A first reading still needs to arrive.</p>
              )}
              {pilot.state === 'stale' && (
                <p>Missing readings don’t confirm downtime or recovery.</p>
              )}
              {pilot.state === 'held' && (
                <p>
                  Only an administrator can lift this pause. Host preferences
                  still apply.
                </p>
              )}
              {['revoked', 'expired'].includes(pilot.state) && (
                <p>
                  Checks are stopped. Delete the probe data to free this slot.
                </p>
              )}
              {!pilot.ready && (
                <Alert variant="destructive" role="alert">
                  Signing unavailable. New checks cannot start.
                </Alert>
              )}
              {(!['invited', 'review', 'setup', 'pairing'].includes(
                pilot.state,
              ) ||
                pilot.accepted > 0) && <Activity pilot={pilot} />}
              <div className="flex gap-2 flex-wrap">
                {controls(pilot).map(
                  (control) =>
                    control !== 'invite' && (
                      <Button
                        key={control}
                        variant={
                          ['revoke', 'delete'].includes(control)
                            ? 'danger'
                            : 'secondary'
                        }
                        disabled={busy}
                        onClick={() =>
                          select({
                            action: control,
                            revision: pilot.revision,
                            state: pilot.state,
                          })
                        }
                      >
                        {labels[control]}
                      </Button>
                    ),
                )}
              </div>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 metric">
            <a
              className="link-inline"
              href="/delhi"
              target="_blank"
              rel="noreferrer"
            >
              Open field guide ↗
            </a>
            <span>
              Updated {when(Math.floor(updatedAt / 1000))} · refreshes every 15s
            </span>
          </div>
        </Card>
      )}
      {pilot && (
        <CustomerProbes
          key={pilot.revision}
          pilot={pilot}
          busy={busy}
          send={write}
        />
      )}
      {pilot && action && (
        <Dialog
          title={labels[action] + '?'}
          close={() => !busy && select(undefined)}
        >
          <p>
            New Delhi · {states[pilot.state]} ·{' '}
            {pilot.ongoing ? 'Ongoing hosting' : 'ends ' + when(pilot.stop)}
          </p>
          <p className="my-4">{effects[action]}</p>
          {['pause', 'quarantine', 'revoke'].includes(action) && (
            <p className="metric mb-4">
              Already issued work can run for up to 45 seconds. Ask the host to
              stop the program.
            </p>
          )}
          <div className="actions end">
            <Button
              data-initial-focus
              variant="secondary"
              disabled={busy}
              onClick={() => select(undefined)}
            >
              Cancel
            </Button>
            <Button
              variant={
                action === 'resume' || action === 'promote'
                  ? 'primary'
                  : 'danger'
              }
              disabled={busy}
              onClick={() => apply(action)}
            >
              {busy ? 'Saving…' : labels[action]}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
