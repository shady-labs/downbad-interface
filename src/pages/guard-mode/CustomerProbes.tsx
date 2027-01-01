import { useState } from 'react';
import type { AdminPilot } from '../../shared/contracts.ts';
import { communityEndpoint } from '../../shared/community.ts';
import { CopyValue } from '../../components/forms.tsx';
import { customerProof } from './community.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { Card, CardTitle } from '../../ui/shadcn/card.tsx';

export type CustomerProbeChange =
  | {
      action: 'admit-customer-project';
      revision: string;
      workspace: string;
      endpoint: string;
      confirmed: true;
    }
  | {
      action: 'remove-customer-project';
      revision: string;
      workspace: string;
      confirmed: true;
    }
  | {
      action: 'offer-customer-scope' | 'email-customer-scope';
      revision: string;
      recipient: string;
      confirmed: true;
    }
  | {
      action: 'disable-customer-scope';
      revision: string;
      confirmed: true;
    };

export function CustomerProbes({
  pilot,
  busy,
  send,
}: {
  pilot: AdminPilot;
  busy: boolean;
  send(change: CustomerProbeChange): void;
}) {
  if (!pilot.customerControls) return null;
  const project = pilot.customerProject;
  const scope = pilot.customerScope?.state;
  const ready =
    pilot.ready &&
    pilot.guided &&
    pilot.ongoing &&
    ['waiting', 'fresh', 'stale', 'paused'].includes(pilot.state);
  const base = { revision: pilot.revision, confirmed: true } as const;
  const delivery = pilot.customerReviewEmail;
  const showsEmailForm =
    scope !== 'accepted' && (scope !== 'pending' || !delivery);
  return (
    <Card
      role="region"
      className="grid gap-4 min-w-0 p-4"
      aria-label="Delhi customer beta"
    >
      <CardTitle>Delhi customer beta</CardTitle>
      <p>
        The paired host reviews the admitted endpoint. The workspace owner
        controls whether to add Delhi as a comparison. Customer checks require a
        compatible signed probe.
      </p>
      <p className="metric">
        {pilot.customerDispatchOpen
          ? 'Customer dispatch enabled'
          : 'Customer dispatch is closed. Admissions and offers can be prepared.'}
      </p>
      {project ? (
        <>
          <dl className="grid gap-1 m-0 [&_dd]:m-0">
            <dt className="metric">Admitted workspace</dt>
            <dd>{project.workspace}</dd>
            <dt className="metric">Approved endpoint</dt>
            <dd>
              <bdi className="[overflow-wrap:anywhere]">{project.endpoint}</bdi>
            </dd>
            <dt className="metric">Host approval</dt>
            <dd>{scope ?? 'No offer yet'}</dd>
          </dl>
          {scope === 'pending' && (
            <Alert variant="info" role="status">
              Waiting for the paired host to review the offer.
            </Alert>
          )}
          {delivery && (
            <p role="status">
              {
                {
                  queued: 'Review email queued.',
                  accepted: 'Review email accepted by the email provider.',
                  failed: 'Review email could not be sent.',
                  cancelled: 'Review email cancelled.',
                }[delivery]
              }
            </p>
          )}
          {showsEmailForm && ready && (
            <ReviewEmail
              available={Boolean(pilot.customerReviewEmailReady)}
              busy={busy}
              pending={scope === 'pending'}
              submit={(recipient) =>
                send({
                  ...base,
                  action:
                    scope === 'pending'
                      ? 'email-customer-scope'
                      : 'offer-customer-scope',
                  recipient,
                })
              }
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                send({
                  ...base,
                  action: 'admit-customer-project',
                  workspace: project.workspace,
                  endpoint: project.endpoint,
                })
              }
            >
              Renew DNS approval
            </Button>
            {(scope === 'pending' || scope === 'accepted') && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  send({ ...base, action: 'disable-customer-scope' })
                }
              >
                Disable customer check access
              </Button>
            )}
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                send({
                  ...base,
                  action: 'remove-customer-project',
                  workspace: project.workspace,
                })
              }
            >
              Remove admission and stop checks
            </Button>
          </div>
        </>
      ) : (
        <AdmitEndpoint
          busy={busy}
          admit={(workspace, endpoint) =>
            send({
              ...base,
              action: 'admit-customer-project',
              workspace,
              endpoint,
            })
          }
        />
      )}
    </Card>
  );
}

function ReviewEmail({
  available,
  busy,
  pending,
  submit,
}: {
  available: boolean;
  busy: boolean;
  pending: boolean;
  submit(recipient: string): void;
}) {
  const [address, setAddress] = useState('');
  if (!available) {
    return <p role="status">Host review email is unavailable.</p>;
  }
  return (
    <form
      className="grid gap-3 max-w-[26rem]"
      onSubmit={(event) => {
        event.preventDefault();
        const recipient = address.trim();
        if (!busy && recipient) submit(recipient);
      }}
    >
      <label className="grid gap-1">
        Host email address
        <Input
          required
          type="email"
          autoComplete="off"
          maxLength={254}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
      </label>
      <p className="metric">
        Email the paired host a link and review instructions.
      </p>
      <Button className="justify-self-start" disabled={busy || !address.trim()}>
        {pending ? 'Send review email' : 'Confirm and email host'}
      </Button>
    </form>
  );
}

function AdmitEndpoint({
  busy,
  admit,
}: {
  busy: boolean;
  admit(workspace: string, endpoint: string): void;
}) {
  const [workspace, setWorkspace] = useState('');
  const [target, setTarget] = useState('');
  const [proof, setProof] =
    useState<Awaited<ReturnType<typeof customerProof>>>(null);
  const [warning, setWarning] = useState('');
  const endpoint = communityEndpoint(target);
  const exact =
    proof?.endpoint === endpoint && proof.workspace === workspace.trim()
      ? proof
      : null;
  return (
    <form
      className="grid gap-3 max-w-[42rem]"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        if (exact) return admit(exact.workspace, exact.endpoint);
        setWarning('');
        try {
          const result = await customerProof(workspace, target);
          setProof(result);
          if (!result)
            setWarning(
              'Use a public HTTPS endpoint ending in /health, /healthz or /readyz.',
            );
        } catch {
          setWarning(
            'Couldn’t prepare the DNS record. Open Guard Mode over HTTPS.',
          );
        }
      }}
    >
      <Label className="grid items-stretch">
        Workspace ID
        <Input
          required
          value={workspace}
          maxLength={100}
          disabled={busy}
          onChange={(e) => {
            setWorkspace(e.target.value);
            setWarning('');
          }}
        />
      </Label>
      <Label className="grid items-stretch">
        Public HTTPS health URL
        <Input
          type="url"
          required
          value={target}
          maxLength={300}
          disabled={busy}
          onChange={(e) => {
            setTarget(e.target.value);
            setWarning('');
          }}
        />
      </Label>
      {warning && (
        <Alert variant="destructive" role="alert">
          {warning}
        </Alert>
      )}
      {exact && (
        <>
          <p>
            Add this TXT record at the endpoint’s DNS provider. Admission is
            valid for seven days. Keep the record in place to renew it.
          </p>
          <CopyValue label="TXT name" value={exact.name} />
          <CopyValue label="TXT value" value={exact.value} />
        </>
      )}
      <Button
        variant="secondary"
        className="justify-self-start"
        disabled={busy}
      >
        {exact ? 'Verify and admit' : 'Prepare DNS proof'}
      </Button>
    </form>
  );
}
