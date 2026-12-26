import { EmailPanel, useEmailAlerts } from './EmailAlerts';
import {AlertEditor,alertOrigin,type Editor} from './AlertEditor';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, Heading, Loading, Modal, Pill, Table, time } from '../shared/components';
import type { Delivery, List, Monitor, Server, Webhook } from '../shared/contracts';
import { errorMessage } from '../shared/http';
import { useResource } from '../shared/useResource';
import type { FeatureProps } from './resources';

const events: Record<string, string> = {
  both: 'Outage and recovery', down: 'Outage', recovery: 'Recovery', test: 'Test',
  infrastructure: 'Infrastructure', infrastructure_recovery: 'All clear',
};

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
    const [monitors, rules, deliveries, servers] = await Promise.all([
      api<List<Monitor>>('/monitors', 'GET', undefined, signal),
      api<List<Webhook>>('/webhooks', 'GET', undefined, signal),
      api<List<Delivery>>('/deliveries', 'GET', undefined, signal),
      api<List<Server>>('/servers', 'GET', undefined, signal),
    ]);
    return { servers:servers.items, monitors: monitors.items, rules: rules.items, deliveries: deliveries.items };
  }, [api]);
  const { data, error, refresh } = useResource(load, revision, fast ? 3000 : demo ? 5000 : 20000, true);
  const [editor,edit]=useState<Editor>();
  useEffect(()=>{if(editor)window.scrollTo(0,0);},[editor]);
  const email = useEmailAlerts(api,revision,!!editor);
  const [dialog,setDialog]=useState<Webhook>();
  const [origin,setOrigin]=useState(()=>alertOrigin(location.hash));
  const [all,expand] = useState(false);
  const [failure, setFailure] = useState('');
  const selected=origin&&data?.[origin.source].find(t=>t.id===origin.id);
  useEffect(()=>{
    function navigate(){setOrigin(alertOrigin(location.hash));edit(undefined);setDialog(undefined);setNotice('');}
    window.addEventListener('hashchange',navigate);
    return ()=>window.removeEventListener('hashchange',navigate);
  },[]);
  useEffect(()=>{
    if(command==='new-alert'){
      edit({initial:alertOrigin(location.hash)});
      consumeCommand?.();
    }
  },[command,consumeCommand]);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<string>();
  const close = () => {edit(undefined);setDialog(undefined);};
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
      setNotice(test ? (demo ? 'Simulated delivery recorded.' : 'Test queued. Check Webhook deliveries.') : 'Alert updated.');
      refresh();
    } catch (error) { setFailure(errorMessage(error)); }
    finally { setPending(undefined); }
  }
  const rules=data?.rules.filter(rule=>!origin||(origin.source==='servers'?rule.event==='infrastructure':
    rule.event!=='infrastructure'&&(!rule.monitor||rule.monitor===origin.id)))??[];
  const deliveries=data?.deliveries.filter(d=>!origin||rules.some(rule=>rule.id===d.subscription))??[];
  const empty=data&&!error&&!rules.length&&email.data&&!email.error&&!email.data.rules.some(r=>!origin||r.source===origin.source&&(!r.targetId||r.targetId===origin.id));
  if(editor&&data)return <AlertEditor stale={!!error} emailUnavailable={!!email.error} editor={editor} api={api} demo={demo} servers={data.servers} monitors={data.monitors}
    email={email.data} refresh={()=>{refresh();email.refresh()}} close={close} saved={(text,scope)=>{
      const query=scope?'?'+(scope.source==='servers'?'server':'monitor')+'='+encodeURIComponent(scope.id):'';
      history.replaceState(history.state,'','#alerts'+query);
      setOrigin(scope);close();setNotice(text);track(undefined);refresh();email.refresh();window.scrollTo(0,0);
    }}/>;
  const unavailable=!!origin&&!!data&&!selected;
  return <>
    <Heading title="Alerts" description="Review rules and recent deliveries.">
      <button className="button primary" disabled={unavailable||!data||!!error} onClick={()=>edit({initial:origin})}>Create alert</button>
    </Heading>
    {origin&&<section className="card card-body history-heading">
      {unavailable?<p role="alert">That server or monitor is unavailable.</p>:<strong>{selected?.name} · Includes workspace-wide rules</strong>}
      <a className="link-inline" href="#alerts">All alert rules →</a>
    </section>}
    {notice && !testId && <p role="status">{notice}</p>}
    {empty&&!unavailable&&<section className="card card-body">
      <h2 className="card-title">{origin?'No matching alerts':'No alerts yet'}</h2>
      <p className="hint">Choose Create alert to send notifications by email or webhook.</p>
    </section>}
    {!unavailable&&<EmailPanel api={api} demo={demo} monitors={data?.monitors??[]} servers={data?.servers??[]} origin={origin}
      email={email} replace={rule=>edit({initial:{source:rule.source,id:rule.targetId},channel:'email',previous:rule})}/>}
    {failure && <p role="alert">{failure}</p>}
    {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    {!data && !error && <Loading inline label="Loading alerts…" />}
    {data && !unavailable && <>
      {!!rules.length && <Table title="Webhook alerts" columns={['Rule', 'Source', 'Events', 'State', 'Actions']} rows={rules.map(rule => ({
        id: rule.id, cells: [<>{rule.name}
          {testId?.rule===rule.id && <small role="status">{demo?'Simulated test':'Test'} · {(() => {
            const delivery = data.deliveries.find(d=>d.subscription===rule.id && d.event==='test' && (demo || (!!testId.id && d.id===testId.id)));
            return delivery ? delivery.state+' · '+time(delivery.created)+' · '+(delivery.detail || 'See webhook deliveries') : fast?'Queued · Waiting for delivery':'Delivery unavailable · Check Webhook deliveries';
          })()}</small>}</>, rule.event === 'infrastructure' ? 'All servers' : rule.monitor?data.monitors.find(item => item.id === rule.monitor)?.name ?? 'Unavailable':'All monitors',
          events[rule.event] ?? rule.event, <Pill state={rule.enabled ? 'operational' : 'paused'}>{rule.enabled ? 'Enabled' : 'Disabled'}</Pill>,
          <div className="actions">
            <button className="button secondary compact" disabled={Boolean(pending)} onClick={() => void update(rule, true)}>Send test</button>
            <button className="button quiet compact" disabled={Boolean(pending)} onClick={() => void update(rule, false)}>{rule.enabled ? 'Disable' : 'Enable'}</button>
            <button className="button quiet compact" onClick={()=>edit({initial:{source:rule.event==='infrastructure'?'servers':'monitors',id:rule.monitor||''},channel:'webhook',previous:rule})}>Replace</button>
            <button className="button quiet compact" onClick={() => setDialog(rule)}>Delete</button>
          </div>],
      }))} />}
      {!!deliveries.length && <Table title={demo?'Webhook deliveries · Simulated':'Webhook deliveries'} columns={['Rule', 'Event', 'Result', 'Details', 'Time']} rows={deliveries.slice(0, all?100:3).map((item, index) => ({
        id: item.created + ':' + index, cells: [data.rules.find(rule => rule.id === item.subscription)?.name ?? 'Webhook',
          events[item.event] ?? item.event, <Pill state={item.state} />, item.detail ?? 'Waiting', time(item.created)],
      }))} />}
      {deliveries.length>3 && <button className="button quiet" onClick={()=>expand(!all)}>{all?'Show fewer':'View all deliveries'}</button>}
    </>}
    {typeof dialog === 'object' && <Modal title="Delete alert?" close={close}>
      <ActionForm label="Delete alert" close={close} submit={async () => { await api('/webhooks/' + dialog.id, 'DELETE'); close(); refresh(); }}>
        <p>This removes {dialog.name} from your workspace.</p>
      </ActionForm>
    </Modal>}
  </>;
}
