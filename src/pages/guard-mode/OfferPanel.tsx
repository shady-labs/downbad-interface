import { useState, useRef } from 'react';
import { type Request } from '../../shared/http.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { adminOffers, scopeDescription } from '../../shared/probeOffers.ts';
import { offerCommand, type Offers } from './offers.ts';

const deliveryLabels = {
  queued: 'Queued',
  accepted: 'Accepted by mail provider',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function OfferPanel({
  request,
  data,
  refresh,
}: {
  request: Request;
  data: Offers;
  refresh: () => void;
}) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  async function send(command: NonNullable<ReturnType<typeof offerCommand>>) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    try {
      await request(adminOffers, 'POST', command, AbortSignal.timeout(10000));
      setNotice(
        'Review email requested. Check delivery and the host’s decision separately.',
      );
    } catch {
      setNotice(
        'Couldn’t confirm the request. Check the latest scope and delivery before retrying.',
      );
    } finally {
      sending.current = false;
      setBusy(false);
      refresh();
    }
  }
  if (!data.endpoint || !data.probes.length) return null;
  return (
    <section className="card card-body grid gap-3" aria-label="Account offers">
      <h2 className="card-title">Customer check offers</h2>
      <p>
        <strong>{data.endpoint}</strong> · Up to {data.maxChecksPerHour} checks
        per hour
      </p>
      <p>{scopeDescription}</p>
      <p>
        Send a private link to the host’s verified email. A new scope replaces
        the previous offer. Sending a link does not enable dispatch.
      </p>
      {!data.emailReady && <p>Email delivery unavailable.</p>}
      {notice && <p role="status">{notice}</p>}
      <ul className="grid gap-3">
        {data.probes.map((probe) => {
          const command = offerCommand(data, probe);
          return (
            <li key={probe.id} className="grid gap-2 border-t border-line pt-3">
              <strong>
                {probe.id === 'pilot'
                  ? 'Delhi pilot'
                  : 'Probe ' + probe.id.slice(0, 8)}
              </strong>
              {probe.legacyAccepted && !probe.offer && (
                <p>Existing pilot approval retained.</p>
              )}
              {probe.offer && (
                <p>
                  Email · {deliveryLabels[probe.offer.delivery]}
                  <br />
                  Host decision · {probe.offer.state}
                </p>
              )}
              {!probe.recipientReady && (
                <p>
                  {probe.id === 'pilot'
                    ? 'Ask the paired host to open /delhi/pilot and link a verified account with a one-time device review.'
                    : 'Ask the host to verify their account email.'}
                </p>
              )}
              {command && (
                <Button
                  className="w-fit"
                  disabled={
                    busy ||
                    (probe.offer?.delivery === 'queued' &&
                      command.action === 'resend')
                  }
                  onClick={() => void send(command)}
                >
                  {command.action === 'resend'
                    ? 'Resend same offer'
                    : 'Send offer'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
