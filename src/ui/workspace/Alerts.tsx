import { EmailPanel, useEmailAlerts } from './EmailAlerts';
import { Dropdown, Option, Input } from '../shared/controls';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, Heading, Loading, Modal, Pill, Table, field, time } from '../shared/components';
import type { Delivery, List, Monitor, Webhook } from '../shared/contracts';
import { errorMessage } from '../shared/http';
import { useResource } from '../shared/useResource';
import type { FeatureProps } from './resources';

const events: Record<string, string> = {
  both: 'Outage and recovery', down: 'Outage', recovery: 'Recovery', test: 'Test',
  infrastructure: 'Infrastructure', infrastructure_recovery: 'All clear',
};

export function AlertForm({ api, demo, monitors, infrastructure, selected, close, saved }: Pick<FeatureProps, 'api' | 'demo'> & {
  monitors: Monitor[]; selected?:string; infrastructure?: boolean; close(): void; saved(): void;
}) {
  const [source, setSource] = useState(infrastructure ? 'servers' : selected || 'all-monitors');
  return <ActionForm label="Save webhook alert" close={close} submit={async data => {
    await api('/webhooks', 'POST', {
      name: field(data, 'name'), url: demo ? undefined : field(data, 'url'),
      monitorId: source === 'servers' || source === 'all-monitors' ? null : source,
      event: source === 'servers' ? 'infrastructure' : field(data, 'event'),
    });
    saved(); close();
  }}>
    <label>Name<Input name="name" maxLength={80} required placeholder="On-call notification" /></label>
    {demo ? <p className="hint">Webhook deliveries are simulated.</p> :
      <label>Webhook URL<Input name="url" type="url" required placeholder="https://example.com/webhook" /></label>}
    {!infrastructure && <label>Source<Dropdown value={source} onValueChange={setSource}>
      {!infrastructure && <Option value="all-monitors">All monitors</Option>}<Option value="servers">All servers</Option>
      {monitors.map(monitor => <Option key={monitor.id} value={monitor.id}>{monitor.name}</Option>)}
    </Dropdown></label>}
    {!demo && <small>Send a JSON POST to this URL. You can test the receiver after saving.</small>}
    {source === 'servers' ? <p className="hint">All servers in this workspace · Notify when a server goes offline, usage reaches 90%, or a private check or container fails.</p> :
      <label>Events<Dropdown name="event" defaultValue="both">{['both', 'down', 'recovery'].map(event => <Option key={event} value={event}>{events[event]}</Option>)}</Dropdown></label>}
  </ActionForm>;
}

export default function Alerts({ api, demo, revision, command, consumeCommand }: FeatureProps) {
  const [testId,track] = useState<{id?:string;rule:string}>();
  const [fast,watch] = useState(false);
  useEffect(()=>{
    if(!testId)return;
    watch(true);
    const timer=setTimeout(()=>watch(false),60000);
    return ()=>clearTimeout(timer);
  },[testId]);
  const load = useCallback(async (signal: AbortSignal) => {
    const [monitors, rules, deliveries] = await Promise.all([
      api<List<Monitor>>('/monitors', 'GET', undefined, signal),
      api<List<Webhook>>('/webhooks', 'GET', undefined, signal),
      api<List<Delivery>>('/deliveries', 'GET', undefined, signal),
    ]);
    return { monitors: monitors.items, rules: rules.items, deliveries: deliveries.items };
  }, [api]);
  const { data, error, refresh } = useResource(load, revision, fast ? 3000 : demo ? 5000 : 20000, true);
  const email = useEmailAlerts(api, revision);
  const [dialog, setDialog] = useState<'choose' | 'new' | Webhook>();
  useEffect(() => {
    if (command === 'new-alert') {
      setDialog('choose');
      consumeCommand?.();
    }
  }, [command, consumeCommand]);
  const [origin,setOrigin] = useState(()=>new URLSearchParams(location.hash.split('?')[1]).get('monitor'));
  const [all,expand] = useState(false);
  const [failure, setFailure] = useState('');
  const selected = data?.monitors.find(item=>item.id===origin);
  useEffect(()=>{
    if (origin && data && !selected) {
      setFailure('That monitor is unavailable. Choose a source when creating an alert.');
      setOrigin(null);
    }
    if (selected) setDialog('choose');
  },[selected?.id, origin, !!data]);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<string>();
  const close = () => {setOrigin(null);setDialog(undefined);};
  async function update(rule: Webhook, test: boolean) {
    setPending(rule.id);
    setFailure('');
    setNotice('');track(undefined);watch(false);
    try {
      if (test) {
        const result=await api<{deliveryId:string}|undefined>('/webhooks/'+rule.id+'/test','POST');
        track({rule:rule.id,id:result?.deliveryId});
      }
      else await api('/webhooks/' + rule.id, 'PATCH', { enabled: !rule.enabled });
      setNotice(test ? (demo ? 'Simulated delivery recorded.' : 'Test queued. Check Recent deliveries.') : 'Alert updated.');
      refresh();
    } catch (error) { setFailure(errorMessage(error)); }
    finally { setPending(undefined); }
  }
  const empty = data && !error && !data.rules.length && email.data && !email.error && !email.data.rules.length;
  const channels = <div className="alert-channels">
    <button className="button secondary task-choice" aria-label="Email" disabled={!email.ready}
      onClick={() => {
        email.open({kind:'new',initial:origin ? {source:'monitors',id:origin} : undefined});
        close();
      }}>Email<small>{email.ready ? 'Send to a verified inbox.' : email.error || email.data ? 'Email is unavailable.' : 'Checking availability…'}</small></button>
    <button className="button secondary task-choice" aria-label="Webhook" disabled={!!origin && !selected}
      onClick={() => setDialog('new')}>Webhook<small>Send events to an HTTPS endpoint.</small></button>
  </div>;
  return <>
    <Heading title="Alerts" description="Get notified when something breaks or recovers.">
      <button className="button primary" onClick={() => setDialog('choose')}>Create alert</button>
    </Heading>
    {empty && <section className="card card-body">
      <h2 className="card-title">No alerts yet</h2>
      <p className="hint">Choose where to send your first alert.</p>
      {channels}
    </section>}
    {dialog === 'choose' && <Modal title="Create alert" close={close}>
      <p>{selected ? 'Alerts for '+selected.name : 'How would you like to be notified?'}</p>
      {channels}
    </Modal>}
    <EmailPanel api={api} demo={demo} monitors={data?.monitors ?? []} email={email}/>
    {notice && !testId && <p role="status">{notice}</p>}
    {failure && <p role="alert">{failure}</p>}
    {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    {!data && !error && <Loading inline label="Loading alerts…" />}
    {data && <>
      {!!data.rules.length && <Table title="Webhook alerts" columns={['Rule', 'Source', 'Events', 'State', 'Actions']} rows={data.rules.map(rule => ({
        id: rule.id, cells: [<>{rule.name}
          {testId?.rule===rule.id && <small role="status">{demo?'Simulated test':'Test'} · {(() => {
            const delivery = data.deliveries.find(d=>d.subscription===rule.id && d.event==='test' && (demo || (!!testId.id && d.id===testId.id)));
            return delivery ? delivery.state+' · '+time(delivery.created)+' · '+(delivery.detail || 'See recent deliveries') : fast?'Queued · Waiting for delivery':'Delivery unavailable · Check Recent deliveries';
          })()}</small>}</>, rule.event === 'infrastructure' ? 'All servers' : data.monitors.find(item => item.id === rule.monitor)?.name ?? 'All monitors',
          events[rule.event] ?? rule.event, <Pill state={rule.enabled ? 'operational' : 'paused'}>{rule.enabled ? 'Enabled' : 'Disabled'}</Pill>,
          <div className="actions">
            <button className="button secondary compact" disabled={Boolean(pending)} onClick={() => void update(rule, true)}>Send test</button>
            <button className="button quiet compact" disabled={Boolean(pending)} onClick={() => void update(rule, false)}>{rule.enabled ? 'Disable' : 'Enable'}</button>
            <button className="button quiet compact" onClick={() => setDialog(rule)}>Delete</button>
          </div>],
      }))} />}
      {!!data.deliveries.length && <Table title={demo?'Recent deliveries · Simulated':'Recent deliveries'} columns={['Rule', 'Event', 'Result', 'Details', 'Time']} rows={data.deliveries.slice(0, all?100:3).map((item, index) => ({
        id: item.created + ':' + index, cells: [data.rules.find(rule => rule.id === item.subscription)?.name ?? 'Webhook',
          events[item.event] ?? item.event, <Pill state={item.state} />, item.detail ?? 'Waiting', time(item.created)],
      }))} />}
      {data.deliveries.length>3 && <button className="button quiet" onClick={()=>expand(!all)}>{all?'Show fewer':'View all deliveries'}</button>}
    </>}
    {dialog === 'new' && <Modal title="New webhook alert" close={close}>
      <AlertForm api={api} demo={demo} monitors={data?.monitors ?? []} selected={selected?.id} close={close} saved={()=>{track(undefined);setNotice('Alert saved. Choose Send test to check delivery.');refresh();}} />
    </Modal>}
    {typeof dialog === 'object' && <Modal title="Delete alert?" close={close}>
      <ActionForm label="Delete alert" close={close} submit={async () => { await api('/webhooks/' + dialog.id, 'DELETE'); close(); refresh(); }}>
        <p>This removes {dialog.name} from your workspace.</p>
      </ActionForm>
    </Modal>}
  </>;
}
