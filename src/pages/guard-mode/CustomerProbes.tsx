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
      action: 'offer-customer-scope' | 'disable-customer-scope';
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
    ['waiting', 'fresh', 'stale', 'paused', 'held'].includes(pilot.state);
  const base = { revision: pilot.revision, confirmed: true } as const;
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
              The paired host can review the offer in their pilot controls.
            </Alert>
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
            {scope !== 'pending' && scope !== 'accepted' && (
              <Button
                variant="secondary"
                disabled={busy || !ready}
                onClick={() =>
                  send({ ...base, action: 'offer-customer-scope' })
                }
              >
                Offer customer checks
              </Button>
            )}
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
