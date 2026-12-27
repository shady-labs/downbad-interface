import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminPilot } from '../shared/contracts.ts';
import { Heading, Loading, Modal, Pill, Table } from '../shared/components.tsx';
import { Input, Textarea } from '../shared/controls.tsx';
import { HttpError, type Request } from '../shared/http.ts';
import { useResource } from '../shared/useResource.ts';
import { agreedStop, controls, istInput, labels, pilotPath, privateLink, snapshot, type Control } from './community.ts';

const states: Record<AdminPilot['state'], string> = {
  empty: 'No participant', invited: 'Invite pending', review: 'Invite opened', setup: 'Waiting for launch', pairing: 'Confirming device',
  waiting: 'Waiting for first reading', fresh: 'Fresh reading', stale: 'Missing readings', paused: 'Paused by host',
  held: 'Paused by admin', quarantined: 'Quarantined', revoked: 'Revoked', expired: 'Expired',
};

const effects = {
  pause: 'Block new checks until an administrator lifts this pause. The host keeps control of their own pause.',
  resume: 'Allow scheduled checks again. The host’s own pause and quiet hours will still apply.',
  quarantine: 'Stop accepting readings from this PC. Returning requires revocation, deletion and a fresh invitation.',
  revoke: 'Cancel the invite and stop accepting readings. Existing activity stays available until deletion.',
  delete: 'Permanently remove the pairing and readings from the active database. This frees the single Delhi slot.',
};

const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata',
});
const when = (seconds: number) => seconds ? date.format(seconds * 1000) + ' IST' : '—';
const now = () => Math.floor(Date.now() / 1000);

function CreateInvite({ submit, busy }: { submit(stop: number): void; busy: boolean }) {
  const [stop, change] = useState('');
  const [confirmed, confirm] = useState(false);
  const [invalid, warn] = useState(false);
  return <form className="min-w-0 max-w-[42rem]" onSubmit={event => {
    event.preventDefault();
    const cutoff = agreedStop(stop, now());
    if (!cutoff || !confirmed) return warn(true);
    submit(cutoff);
  }}>
    <label className="min-w-0 max-w-[21rem]">Agreed stop time · IST
      <Input type="datetime-local" required min={istInput(now()+960)} max={istInput(now()+86400)}
        aria-describedby="pilot-time" value={stop} onChange={e => { change(e.target.value); warn(false); }}/>
    </label>
    <p className="metric" id="pilot-time">Choose a time more than 15 minutes and up to 24 hours from now.</p>
    <label className="flex items-start gap-2 leading-[1.55]">
      <Input type="checkbox" className="mt-1" required checked={confirmed} onChange={e => confirm(e.target.checked)}/>
      The host agreed to this trial and stop time. We reviewed data limits, provider logs and backup retention.
    </label>
    {invalid && <p role="alert">Check the agreed time and consent before creating an invite.</p>}
    <div className="flex flex-wrap items-center gap-3">
      <button className="button primary" disabled={busy || !confirmed || !stop}>Create invite</button>
      <span className="metric">One private link · expires in 15 minutes</span>
    </div>
  </form>;
}

function Handoff({link, clear}: {link:string; clear(copied:boolean):void}) {
  const [manual, fallback] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (manual) area.current?.select(); }, [manual]);
  return <div className="grid gap-3 min-w-0">
    <p>Share only with the agreed host. The link is available here once. Leaving this page clears it.</p>
    {manual && <label className="min-w-0">Copy this private link manually
      <Textarea readOnly ref={area} autoComplete="off" spellCheck={false} value={link} rows={3}/>
    </label>}
    <div className="flex flex-wrap gap-2">
      {!manual && <button className="button primary" onClick={async () => {
        try { await navigator.clipboard.writeText(link); clear(true); }
        catch { fallback(true); }
      }}>Copy private link</button>}
      <button className="button secondary" onClick={() => clear(false)}>Dismiss link</button>
    </div>
  </div>;
}

function Activity({pilot}: {pilot: AdminPilot}) {
  return <>
    <dl className="grid grid-cols-3 below-48rem:grid-cols-2 below-28rem:grid-cols-1 gap-3 m-0 [&_dd]:m-0 [&_dd]:font-bold">
      {[
        ['Issued checks', pilot.issued], ['Readings received', pilot.accepted], ['Failed readings', pilot.failed],
        ['Last attempt', when(pilot.lastAttempt)], ['Last HTTP 200', when(pilot.lastSuccess)], ['Next allowed', when(pilot.next)],
      ].map(([label, value]) => <div key={label} className="grid gap-1">
        <dt className="metric">{label}</dt><dd>{value}</dd>
      </div>)}
    </dl>
    {pilot.recent.length > 0 && <Table title="Latest readings" columns={['Time', 'Outcome', 'First byte', 'Total']}
      rows={pilot.recent.map((r, i) => ({ id: String(i), cells: [
        when(r.at), <Pill state={r.status === 200 ? 'operational' : 'degraded'}>
          {r.status ? 'HTTP ' + r.status : r.error || 'Failed'}
        </Pill>, r.status ? r.firstMs + ' ms' : '—', r.totalMs + ' ms',
      ] }))}/>}
  </>;
}

type Choice = {action: Exclude<Control, 'invite'>; revision:string; state:AdminPilot['state']};
type Link = { url:string; revision:string; expires:number };

export default function CommunityProbes({request}: {request:Request}) {
  const [version, update] = useState(0);
  const [pending, select] = useState<Choice>();
  const [link, show] = useState<Link>();
  const [notice, notify] = useState('');
  const [linkNotice, setLinkNotice] = useState('');
  const [busy, saving] = useState(false);
  const writing = useRef<AbortController | null>(null);
  const load = useCallback(async (signal:AbortSignal) => ({
    pilot: snapshot(await request<AdminPilot>(pilotPath, 'GET', undefined, AbortSignal.any([signal, AbortSignal.timeout(10000)]))),
    version,
  }), [request, version]);
  const {data, error, refresh, updatedAt} = useResource(load, version, 15000, true);
  const pilot = !error && data?.version === version ? data.pilot : undefined;
  const action = pilot && pending?.revision === pilot.revision && pending.state === pilot.state
    ? pending.action : undefined;

  useEffect(() => {
    function hide() { show(undefined); writing.current?.abort(); }
    window.addEventListener('pagehide', hide);
    return () => { window.removeEventListener('pagehide', hide); writing.current?.abort(); };
  }, []);
  useEffect(() => {
    if (pilot?.state !== 'invited') setLinkNotice('');
  }, [pilot?.state]);
  useEffect(() => {
    if (!link) return;
    if (error || (pilot && (pilot.revision !== link.revision || pilot.state !== 'invited'))) {
      show(undefined);
      return;
    }
    const expiry = setTimeout(() => { show(undefined); refresh(); }, Math.max(0, link.expires * 1000 - Date.now()));
    return () => clearTimeout(expiry);
  }, [link, pilot, error, refresh]);

  async function apply(control: Control, stop?: number) {
    if (!pilot || writing.current || !controls(pilot).includes(control)) return;
    const controller = new AbortController();
    writing.current = controller;
    saving(true); notify(''); show(undefined);
    try {
      const result = await request<AdminPilot>(pilotPath, 'POST', {
        action: control, revision: pilot.revision, ...(control === 'invite' ? {stop, confirmed: true} : {}),
      }, AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]));
      if (control === 'invite') {
        if (result.state !== 'invited' || !result.revision || !(result.expires > now())) throw new Error();
        show({url: privateLink(result.invite), expires: result.expires, revision: result.revision});
      } else {
        snapshot(result);
        notify(control === 'delete' ? 'Pilot data deleted.' : 'Pilot updated.');
      }
    } catch (err) {
      notify(err instanceof HttpError && err.status === 409
        ? 'The pilot changed. Check its current state before continuing.'
        : 'Couldn’t confirm this change. Check the refreshed status before retrying.');
    } finally {
      writing.current = null;
      saving(false); select(undefined); update(v => v + 1);
    }
  }

  return <div className="grid grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere] [&_.button]:whitespace-normal [&_.pill]:whitespace-normal">
    <Heading title="Community probes" description="Invite one volunteer to check pninefive from New Delhi.">
      <button className="button secondary" onClick={refresh} disabled={busy}>Refresh</button>
    </Heading>
    {notice && <p role="status">{notice}</p>}
    {linkNotice && <p role="status">{linkNotice}</p>}
    {error ? <p role="alert">Pilot status unavailable. Refresh to retry.</p> :
      !pilot ? <Loading inline label="Checking pilot…"/> :
      <section className="card card-body grid gap-4 grid-cols-[minmax(0,1fr)]">
        <div className="flex flex-wrap gap-3 items-center">
          <h2 className="card-title">New Delhi · Windows x64</h2>
          <Pill state={pilot.state === 'fresh' ? (pilot.recent[0]?.status === 200 ? 'operational' : 'degraded') :
            ['held','paused','empty','expired','revoked'].includes(pilot.state) ? 'paused' :
            ['quarantined','stale'].includes(pilot.state) ? 'degraded' : 'pending'}>{states[pilot.state]}{pilot.state === 'fresh' && (pilot.recent[0]?.status === 200 ? ' · HTTP 200' : ' · failed')}</Pill>
        </div>
        {pilot.state === 'empty' ? <>
          <p>The probe checks <strong>pninefive.xyz/health</strong> at most once every five minutes.
            {' '}These readings have no effect on customer uptime or alerts.</p>
          {pilot.ready ? <CreateInvite submit={stop => apply('invite', stop)} busy={busy}/> :
            <p role="status">Invites are unavailable until signing is configured.</p>}
        </> : <>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {['invited','review','setup','pairing'].includes(pilot.state) &&
              <span>Invite expires · {when(pilot.expires)}</span>}
            <span>Trial ends · {when(pilot.stop)}</span>
            {pilot.end > pilot.start && (pilot.start > 0 || pilot.end < 24) &&
              <span>Active hours · {pilot.start}:00–{pilot.end}:00 IST</span>}
          </div>
          {pilot.state === 'invited' && (link && link.revision === pilot.revision && link.expires > now()
            ? <Handoff link={link.url} clear={copied => {
              show(undefined); setLinkNotice(copied ? 'Link copied. Share it privately.' : 'Link dismissed.');
            }}/>
            : <p>Waiting for the host. Lost the link? Revoke access and delete the old invite before starting again.</p>)}
          {pilot.state === 'review' && <p>The private link was opened. Waiting for consent.</p>}
          {pilot.state === 'setup' && <p>The host accepted. Waiting for the probe to open.</p>}
          {pilot.state === 'pairing' && <p>Waiting for the host to confirm the PC in their browser.</p>}
          {pilot.state === 'waiting' && <p>Device paired. A first reading still needs to arrive.</p>}
          {pilot.state === 'stale' && <p>Missing readings don’t confirm downtime or recovery.</p>}
          {pilot.state === 'held' && <p>Only an administrator can lift this pause. Host preferences still apply.</p>}
          {['revoked','expired'].includes(pilot.state) &&
            <p>Checks are stopped. Delete the trial data to free this slot.</p>}
          {!pilot.ready && <p role="alert">Signing unavailable. New checks cannot start.</p>}
          {(!['invited','review','setup','pairing'].includes(pilot.state) || pilot.accepted > 0) &&
            <Activity pilot={pilot}/>}
          <div className="flex gap-2 flex-wrap">
            {controls(pilot).map(control => control !== 'invite' &&
              <button key={control} className={'button ' + (['revoke', 'delete'].includes(control) ? 'danger' : 'secondary')}
                disabled={busy} onClick={() => select({action:control,revision:pilot.revision,state:pilot.state})}>
                {labels[control]}
              </button>)}
          </div>
        </>}
        <div className="flex flex-wrap items-center justify-between gap-2 metric">
          <a className="link-inline" href="/delhi" target="_blank" rel="noreferrer">Open field guide ↗</a>
          <span>Updated {when(Math.floor(updatedAt/1000))} · refreshes every 15s</span>
        </div>
      </section>}
    {pilot && action && <Modal title={labels[action] + '?'} close={() => !busy && select(undefined)}>
      <p>New Delhi · {states[pilot.state]} · ends {when(pilot.stop)}</p>
      <p className="my-4">{effects[action]}</p>
      {['pause','quarantine','revoke'].includes(action) &&
        <p className="metric mb-4">Already issued work can run for up to 45 seconds. Ask the host to stop the program.</p>}
      <div className="actions end">
        <button data-initial-focus className="button secondary" disabled={busy} onClick={() => select(undefined)}>Cancel</button>
        <button className={'button ' + (action === 'resume' ? 'primary' : 'danger')} disabled={busy}
          onClick={() => apply(action)}>{busy ? 'Saving…' : labels[action]}</button>
      </div>
    </Modal>}
  </div>;
}
