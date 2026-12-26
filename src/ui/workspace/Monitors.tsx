import {locations} from './diagnostics';
import {Linked} from './Linked';
import {unchanged} from './links';
import { FirstSteps } from './FirstSteps';
import { HttpError, type Request } from '../shared/http';
import { targetIdentity, safeTarget, checkState } from './monitorState';
import { CheckHistory, CheckStrip } from './MonitorAnalytics';
import { Dropdown, Option, Input } from '../shared/controls';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, CopyValue, Heading, Loading, Modal, Pill, field, time } from '../shared/components';
import type { List, Monitor, Server, Region } from '../shared/contracts';
import type { FeatureProps } from './resources';
import { useResource } from '../shared/useResource';

const visibilityLabels = { private: 'Private', radar: 'Public radar', status: 'Status page', both: 'Status page + public radar' };
function visibilityLabel(item: Monitor) {
  if (item.visibility) return visibilityLabels[item.visibility];
  // Older APIs only report the status-page setting.
  return item.published ? 'Listed on status page' : 'Off status page';
}
const monitorTypes = { http: 'Website', tcp: 'TCP port', heartbeat: 'Scheduled job' };
type Mode = { kind: 'edit' | 'delete'; item: Monitor } | { kind: 'new'; seed?:Monitor; server?:string } | { kind: 'heartbeat'; url: string };

function MonitorForm({ regions, api, server, item, seed, separate, pilot, demo, close, save }: {
  regions:Region[]; api:Request; server?:string; item?: Monitor; seed?:Monitor; separate(item:Monitor):void; pilot: boolean; demo: boolean; close(): void; save(data: object, server?:Server): Promise<void>;
}) {
  const [type, setType] = useState<Monitor['type']>(item?.type ?? seed?.type ?? 'http');
  const load=useCallback((signal:AbortSignal)=>item?Promise.resolve({items:[] as Server[]}):api<List<Server>>('/servers','GET',undefined,signal),[item,api]);
  const {data,error,refresh}=useResource(load,0);
  const [serverId,setServerId]=useState(server ?? '');
  const host=data?.items.find(s=>s.id===serverId);
  const [region,setRegion]=useState<Region>(item?.region ?? 'iad1');
  const remote=type==='http' && region!=='iad1';
  const min = remote ? 300 : pilot ? 120 : 30;
  const [interval,setIntervalValue]=useState(String(item?.intervalSeconds ?? Math.max(60,min)));
  const [target,setTarget] = useState(item?.target ?? seed?.target ?? '');
  const [name,setName] = useState(item?.name ?? '');
  const changed = item && type!=='heartbeat' && targetIdentity(target,type)!==targetIdentity(item.target??'',type);
  const defaultName = type==='heartbeat'?'': safeTarget(target).split('/')[0].slice(0,80);
  return <ActionForm close={close} label={changed ? 'Replace target' : item ? 'Save monitor' : 'Create monitor'} submit={async data => {
    if(serverId && (!host || error)) throw new Error('Review the linked server before creating the monitor.');
    await save({
    name: field(data, 'name') || defaultName, type,
    ...(type==='http' ? {region,...(remote && (item?.timeoutSeconds??8)>8 ? {timeoutSeconds:8} : {})} : {}),
    ...(changed ? {replaceTarget:true, expectedTarget:item.target} : {}),
    intervalSeconds: Number(field(data, 'intervalSeconds')), failureThreshold: Number(field(data, 'failureThreshold')),
    published: data.has('published'), paused: data.has('paused'),
    ...(type === 'heartbeat' || (item && !changed) ? {} : { target: field(data, 'target') }),
  },host);}}>

    {!item && <label>Monitor type<Dropdown value={type} onValueChange={value => setType(value as Monitor['type'])}>
      {Object.entries(monitorTypes).map(([key, label]) => <Option key={key} value={key}>{label}</Option>)}
    </Dropdown></label>}
    {type !== 'heartbeat' && <label> {type==='http'?'Website URL':'Host and port'}<Input name="target" required maxLength={400} value={target} onChange={e=>setTarget(e.target.value)}
      placeholder={type === 'tcp' ? 'example.com:443' : 'https://example.com/health'} /></label>}
    {type==='http' && <label>Check from
      <select className="console-input" value={region} onChange={e=>{
        const next=e.target.value as Region;
        setRegion(next);
        if(next!=='iad1' && Number(interval)<300) setIntervalValue('300');
      }}>
        {(['iad1','bom1','sin1'] as const).map(r=>r==='iad1'||regions.includes(r)||item?.region===r
          ? <option key={r} value={r} disabled={r!=='iad1'&&!regions.includes(r)}>{locations[r]}{r!=='iad1'&&!regions.includes(r)?' · unavailable':''}</option>:null)}
      </select>
      {remote && <small>One location · Minimum interval 300 seconds · Timeout up to 8 seconds. Manual checks unavailable.</small>}
    </label>}
    <label>Display name<Input name="name" required={!defaultName || !!item} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder={defaultName || 'Nightly backup'} /></label>
    {!item && (serverId || !!data?.items.length) && <label>Link to server
      <select className="console-input" value={serverId} onChange={e=>setServerId(e.target.value)}>
        <option value="">No linked server</option>
        {serverId && !host && <option value={serverId} disabled>{data?'Server unavailable':'Checking server…'}</option>}
        {data?.items.map(s=><option value={s.id} key={s.id}>{s.name} · {s.id.slice(-8)}</option>)}
      </select>
      {host && <small>Only use an externally reachable endpoint for a public probe. Private checks stay on {host.name}.</small>}
      {serverId && data && !host && <small role="alert">Check the intended server and workspace. No selection was substituted.</small>}
    </label>}
    {!item && error && <p role="alert">Servers unavailable. <button type="button" className="button quiet compact" onClick={refresh}>Retry</button></p>}
    {changed && <section key={target} className="quality-warning" aria-live="polite">
      <strong>Replace this endpoint?</strong>
      <p>{safeTarget(item.target)} → {safeTarget(target)}</p>
      <p>Previous checks and server links will be cleared. Wait for recovery if there’s an active automatic incident, or keep its history by creating another monitor.</p>
      <button type="button" className="button secondary" onClick={()=>separate({...item,target})}>Create separate monitor</button>
      <label className="checkbox"><Input type="checkbox" required/>I understand the history will be lost</label>
    </section>}
    {demo && <p className="hint">Demo checks use sample data.</p>}
    {!item && <small>Default · Private · Every {interval}s · Down after 2 failures</small>}
    <details open={!!item}><summary>Customize timing and visibility</summary>
    <div className="two-fields">
      <label>Interval in seconds<Input name="intervalSeconds" type="number" min={min} max={86400} required value={interval} onChange={e=>setIntervalValue(e.target.value)} /></label>
      <label>Failures before alert<Input name="failureThreshold" type="number" min={1} max={10} required defaultValue={item?.failureThreshold ?? 2} /></label>
    </div>
    <label className="checkbox"><Input name="published" type="checkbox" defaultChecked={item?.published} />Show on the public status page</label>
    {(item?.visibility === 'both' || item?.visibility === 'radar') && <p className="hint">This check also appears on public radar. Unchecking the status page alone keeps it on radar. Pause it to stop radar sharing.</p>}
    {item && <label className="checkbox"><Input name="paused" type="checkbox" defaultChecked={item.paused} />Pause checks</label>}
    </details>
  </ActionForm>;
}

export default function Monitors({ api, demo, pilot, revision, command, consumeCommand }: FeatureProps) {
  const load = useCallback((signal: AbortSignal) => api<List<Monitor> & {remoteRegions?: Region[]}>('/monitors?recentChecks=24', 'GET', undefined, signal), [api]);
  const { data, error, refresh } = useResource(load, revision, demo ? 5000 : 20000, true);
  const [mode, setMode] = useState<Mode>();
  const [notice,notify]=useState('');
  useEffect(()=>{
    const open=()=>{
      if(location.hash.split('?')[0]!=='#monitors')return;
      const query=new URLSearchParams(location.hash.split('?')[1]);
      setMode(undefined);
      setRequested(query.get('monitor'));
      if(query.get('new')==='1'){
        history.replaceState(history.state,'','#monitors');
        setMode({kind:'new',server:query.get('server')??undefined});
        setRequested(null);
      }
    };
    open();
    window.addEventListener('hashchange',open);
    return ()=>window.removeEventListener('hashchange',open);
  },[]);
  useEffect(() => {
    if (command === 'new-monitor') {
      setMode({ kind: 'new' });
      consumeCommand?.();
    }
  }, [command, consumeCommand]);
  const close = () => setMode(undefined);
  const monitors = data?.items ?? [];
  const [requested, setRequested] = useState(()=>new URLSearchParams(location.hash.split('?')[1]).get('monitor'));
  const selected = monitors.find(m=>m.id===requested);
  const current = mode && 'item' in mode ? monitors.find(m=>m.id===mode.item.id) : undefined;
  const stale = mode && 'item' in mode && (!unchanged(mode.item,current)||error);
  return <>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    {requested!==null ? <div className="detail-view">
      <a className="link-inline" href="#monitors">← Back to Monitors</a>
      {!data ? !error && <Loading inline label="Loading monitor…" /> : !selected ?
        <p role="alert">That monitor is unavailable in this workspace.</p> : <>
        <Heading title={selected.name} description={safeTarget(selected.target) || monitorTypes[selected.type]} />
        <CheckHistory key={JSON.stringify([selected.id,selected.target,selected.region])} api={api} item={selected} demo={demo} outdated={!!error}>
          <Linked api={api} source={selected} revision={revision} disabled={!!error}/>
          <details className="card monitor-settings">
            <summary>Monitor settings <small>{selected.intervalSeconds}s · {visibilityLabel(selected)}</small></summary>
            <div className="actions">
              <button className="button secondary compact" disabled={!!error} onClick={()=>setMode({kind:'edit',item:selected})}>Edit monitor</button>
              <a className="link-inline" href={'#alerts?monitor='+encodeURIComponent(selected.id)}>Add an alert</a>
              <button className="button danger compact" disabled={!!error} onClick={()=>setMode({kind:'delete',item:selected})}>Delete monitor</button>
            </div>
          </details>
        </CheckHistory>
      </>}
    </div> : <>
    {(!data || !!monitors.length) && <Heading title="Monitors" description={monitors.length+' checks · '+monitors.filter(m=>checkState(m)==='operational').length+' operational'}>
      <button className="button primary" onClick={() => setMode({ kind: 'new' })}>New monitor</button>
    </Heading>}
    {!data && !error && <Loading inline label="Loading monitors…" />}
    {data && !monitors.length && <FirstSteps start={()=>setMode({kind:'new'})}/>}
    {!!monitors.length && <section className="card card-body monitor-list" aria-label="Check activity">
      <div className="actions"><small>Latest checks · {demo?'Simulated':error?'Last snapshot':'Auto-refreshing'}</small></div>
      {monitors.map(item=>{
        const state=error&&!item.paused&&item.status!=='down'?'stale':checkState(item);
        const latency=item.recentChecks?.[0]?.latency;
        return <article className="monitor-line" key={item.id}>
          <div><a className="monitor-link" href={'#monitors?monitor='+encodeURIComponent(item.id)}>{item.name}</a>
          <small><span className="target-text">{safeTarget(item.target) || 'Scheduled job'}</span>{visibilityLabel(item)}</small></div>
          <CheckStrip checks={item.recentChecks ?? []}/>
          <Pill state={state}/>
          <div>{latency!=null && <strong>{latency} ms</strong>}
            <small>{item.checkedAt?<time title={time(item.checkedAt)}>{Math.max(0,Math.floor((Date.now()-item.checkedAt)/1000))}s ago</time>:item.paused?'Paused':item.type==='heartbeat'?'Waiting for first heartbeat':'Waiting for first check · within '+item.intervalSeconds+'s'}</small>
            {state==='stale' && <small>Overdue · Check scheduling before retrying.</small>}</div>
          <button className="button quiet compact" aria-label={'Edit '+item.name} onClick={()=>setMode({kind:'edit',item})}>Edit</button>
        </article>;
      })}
      <div className="actions">
        <a className="link-inline" href="#alerts">Set up alerts →</a>
        <a className="link-inline" href="#infrastructure">Looking for CPU and memory? View Infrastructure →</a>
      </div>
    </section>}
    </>}
    {stale && <Modal title="Monitor unavailable" close={close}><p>Review the latest monitor list before continuing.</p></Modal>}
    {!stale && mode?.kind === 'delete' && <Modal title="Delete monitor?" close={close}>
      <ActionForm label="Delete monitor" close={close} submit={async () => {
        const latest=await api<List<Monitor>>('/monitors');
        if(!unchanged(mode.item,latest.items.find(m=>m.id===mode.item.id))){
          refresh();
          throw new Error('Monitor changed. Review the target before deleting it.');
        }
        await api('/monitors/' + mode.item.id, 'DELETE');
        close();
        refresh();
        if(location.hash==='#monitors?monitor='+encodeURIComponent(mode.item.id)) location.hash='monitors';
      }}>
        <p>This removes {mode.item.name} and its links. Connected servers keep reporting.</p>
      </ActionForm>
    </Modal>}
    {!stale && (mode?.kind === 'new' || mode?.kind === 'edit') && <Modal title={mode.kind === 'new' ? 'New monitor' : 'Edit monitor'} close={close}>
      <MonitorForm regions={data?.remoteRegions??[]} api={api} server={mode.kind==='new'?mode.server:undefined} key={mode.kind} seed={mode.kind==='new'?mode.seed:undefined} separate={seed=>setMode({kind:'new',seed})} item={mode.kind === 'edit' ? mode.item : undefined} pilot={pilot} demo={demo} close={close} save={async (payload,host) => {
        notify('');
        if(host){
          const [servers,checks]=await Promise.all([api<List<Server>>('/servers'),api<List<Monitor>>('/monitors')]);
          if(!unchanged(host,servers.items.find(s=>s.id===host.id))) throw new Error('Server changed. Close this form and select the server again.');
          const {target,type}=payload as {target?:string;type:string};
          if(target && checks.items.some(m=>m.type===type && m.target && targetIdentity(m.target,type)===targetIdentity(target,type))) {
            throw new Error('Already monitored. Open the existing monitor and choose Link server.');
          }
        }
        const saved = await api<Monitor>(mode.kind === 'edit' ? '/monitors/' + mode.item.id : '/monitors', mode.kind === 'edit' ? 'PATCH' : 'POST', payload).catch(error=>{
          if(error instanceof HttpError && error.status===409) {
            refresh();
            throw new Error(error.message+' Close and reopen the monitor to review its latest settings.');
          }
          throw error;
        });
        if(host){
          try{
            await api('/links','POST',{serverId:host.id,monitorId:saved.id,target:saved.target ?? "",linked:true});
            notify(saved.name+' linked to '+host.name+'. Review the next check and server report.');
          }catch{
            notify(saved.name+' was created. Link not confirmed. Open this monitor to review its linked servers before retrying.');
          }
        }
        if (saved.heartbeatPath) setMode({ kind: 'heartbeat', url: new URL(saved.heartbeatPath, location.origin).href });
        else close();
        refresh();
      }} />
    </Modal>}
    {mode?.kind === 'heartbeat' && <Modal title="Heartbeat endpoint" close={close}>
      <p>Keep this URL private. Send a POST when your scheduled job completes.</p><CopyValue label="Heartbeat URL" value={mode.url} />
    </Modal>}
  </>;
}
