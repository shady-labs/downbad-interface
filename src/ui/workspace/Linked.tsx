import {AddCoverage} from './Coverage';
import {useCallback, useEffect, useRef, useState} from 'react';
import type {List, Monitor, Server, ServerSample} from '../shared/contracts';
import {Pill} from '../shared/components';
import {errorMessage, type Request} from '../shared/http';
import {useResource} from '../shared/useResource';
import {describeMonitor,linkNames,monitorRoute,utcTime} from './monitorFlow';
import {checkState} from './monitorState';
import {nearbyReading, unchanged, type Association, type Resource, type Event} from './links';

function caption(item:Resource) {
  if ('history' in item) return item.name+' · '+item.id.slice(-8);
  return item.name+' · '+describeMonitor(item)+' · '+item.id.slice(-8);
}
function stats(s:ServerSample) {
  return 'CPU '+s.cpu+'%'+(s.memory>0?' · RAM '+Math.round(s.memoryUsed/s.memory*100)+'%':'');
}
function LinkedRow({monitor,server,view,events}:{monitor:Monitor;server:Server;view:Resource;events:Event[]}) {
  const fromServer='history' in view;
  const last=server.history.at(-1);
  const overlap=nearbyReading(monitor,server,events);
  const retrying=fromServer&&checkState(monitor)==='pending'&&monitor.recentChecks?.[0]?.state==='down';
  const latency=monitor.type==='heartbeat'?null:monitor.recentChecks?.[0]?.latency;
  return <div className="linked-item">
    <div className="actions">
      {fromServer ? <a className="link-inline" href={'#monitors?monitor='+encodeURIComponent(monitor.id)}>{monitor.name}</a>
      : <a className="link-inline" href={'#infrastructure?server='+encodeURIComponent(server.id)}>{server.name}</a>}
      <Pill state={fromServer?checkState(monitor):server.state}/>
      <small>{fromServer ?
        (monitor.checkedAt?(latency!=null?latency+' ms · ':'')+'Checked '+utcTime(monitor.checkedAt):'No checks yet') :
        (last?stats(last)+' · Reported '+utcTime(last.time):'No reports yet')}</small>
    </div>
    {fromServer && <small>{describeMonitor(monitor)}</small>}
    {retrying&&<small>{monitor.recentChecks?.[0]?.detail||'Check failed'} · Waiting for the next check. Down after {monitor.failureThreshold} consecutive failures.</small>}
    {!retrying && overlap && <small>{overlap.event.label} {utcTime(overlap.event.time)} · {overlap.sample?
      stats(overlap.sample)+' at '+utcTime(overlap.sample.time):'No host reading within 60s'}</small>}
    {fromServer && monitor.status==='down' && <a href={'#alerts?monitor='+encodeURIComponent(monitor.id)}>Review alerts</a>}
  </div>;
}

type Choice = {target: Resource; linked:boolean};
export function Linked({api,source,revision,disabled,pilot=false,demo=false,workspace,initial=false}:{workspace:string;initial?:boolean;pilot?:boolean;demo?:boolean;api:Request;source:Resource;revision:number;disabled:boolean}) {
  const fromServer='history' in source;
  const group=fromServer?'monitors':'servers';
  const load=useCallback(async(signal:AbortSignal)=>{
    const [links,others,hosts] = await Promise.all([
      api<List<Association>>('/links','GET',undefined,signal),
      api<List<Resource>>(fromServer?'/monitors?recentChecks=24':'/servers','GET',undefined,signal),
      fromServer ? api<List<Server>>('/servers','GET',undefined,signal) : undefined,
    ]);
    const selected=new Set(links.items.filter(l=>fromServer?l.serverId===source.id:l.monitorId===source.id)
      .map(l=>fromServer?l.monitorId:l.serverId));
    const events=selected.size ? await api<List<Event>>('/incidents','GET',undefined,signal).catch(()=>undefined) : undefined;
    return {selected,links:links.items,hosts:hosts?.items??others.items as Server[],items:others.items,events:events?.items??[]};
  },[api,fromServer,source.id]);
  const {data,error,refresh}=useResource(load,revision,20000);
  const [open,show]=useState(initial);
  const [existing,setExisting]=useState(false);
  useEffect(()=>{if(initial)show(true);},[initial]);
  const [notice,notify]=useState('');
  const [checking,check]=useState(false);
  const [duplicate,setDuplicate]=useState<Monitor[]>();
  function finish(message:string){notify(message);show(false);choose(undefined);setDuplicate(undefined);refresh();}
  const [choice,choose]=useState<Choice>();
  const [failure,fail]=useState('');
  const [pending,wait]=useState(false);
  const lifetime=useRef<AbortController>(undefined);
  useEffect(()=>{
    const c=new AbortController();
    lifetime.current=c;
    return ()=>c.abort();
  },[api]);
  const linked=data?.items.filter(x=>data.selected.has(x.id))??[];
  const target=choice?.target;
  const valid=target && data && !disabled && !error &&
    unchanged(target,data.items.find(x=>x.id===target.id)) && data.selected.has(target.id)!==choice.linked;
  async function change() {
    if(!valid || pending || !lifetime.current)return;
    const {signal}=lifetime.current;
    wait(true);fail('');
    try {
      const monitor=fromServer?target:source, server=fromServer?source:target;
      const [checks,hosts,links]=await Promise.all([

        api<List<Monitor>>('/monitors','GET',undefined,signal),
        api<List<Server>>('/servers','GET',undefined,signal),
        api<List<Association>>('/links','GET',undefined,signal),
      ]);
      if(!unchanged(monitor,checks.items.find(x=>x.id===monitor.id)) ||
          !unchanged(server,hosts.items.find(x=>x.id===server.id))) throw new Error('Selection changed. Review the connection again.');
      if (links.items.some(l=>l.monitorId===monitor.id&&l.serverId===server.id)===choice.linked ||
        linkNames(monitor.id,data!.links,data!.hosts).sort().join('\n')!==linkNames(monitor.id,links.items,hosts.items).sort().join('\n'))
        throw new Error('Links changed. Review the current connections before continuing.');
      signal.throwIfAborted();
      await api('/links','POST',{monitorId:monitor.id,serverId:server.id,linked:choice.linked,target:choice.linked ? (monitor as Monitor).target ?? "" : undefined},signal);
      finish(monitor.name+(choice.linked?' linked to ':' unlinked from ')+server.name+'.');
    } catch(e){fail(errorMessage(e));}
    finally{wait(false);refresh();}
  }
  const candidates=data?.items.filter(x=>!data.selected.has(x.id))??[];
  const canWrite=!checking&&!pending&&!disabled&&!!data&&!error;
  const connections=(id:string)=>data?linkNames(id,data.links,data.hosts):[];
  function review(checks:Monitor[]){
    setDuplicate(checks);
    choose(checks.length===1&&!data?.selected.has(checks[0].id)?{target:checks[0],linked:true}:undefined);
    refresh();
  }
  const already=duplicate?.filter(m=>data?.selected.has(m.id))??[];
  const candidate=choice?.linked&&target?('history' in target?source:target) as Monitor:undefined;
  const others=candidate?connections(candidate.id):[];
  const confirm=choice && <div className="link-review">
    {valid && candidate && <>
      <strong>{candidate.name} · {describeMonitor(candidate)}</strong>
      {others.length>0&&<p className="quality-warning">Already linked to {others.join(', ')}. Those connections will stay in place.</p>}
      <p>This shows the same check on {fromServer?source.name:target!.name}. The endpoint, access, history and alerts stay unchanged.</p>
    </>}
    {!choice.linked && <p>Unlink {target!.name} from {source.name}? Both keep running. This only removes the connection.</p>}
    {!valid && <p role="alert">Selection changed. Choose again.</p>}
    <div className="actions">
      <button type="button" className="button primary compact" disabled={!valid||pending} onClick={change}>{choice.linked?'Confirm link':'Confirm unlink'}</button>
      <button type="button" className="button quiet compact" disabled={pending} onClick={()=>{choose(undefined);setDuplicate(undefined);fail('');}}>Cancel</button>
    </div>
  </div>;
  return <section className="linked-panel" aria-label={'Linked '+group}>
    <div className="actions">
      <h3 className={fromServer?'uptime-heading':undefined}>{fromServer?'Device uptime':'Linked servers'}</h3>
      {fromServer&&<Pill state={disabled?'pending':source.state==='offline'||!source.history.length?source.state:'online'}>
        {disabled?'Status unavailable':!source.history.length?'Waiting for agent':source.state==='offline'?'Agent offline':'Agent online'}
      </Pill>}
      <button type="button" className={'button compact '+(fromServer&&!open?'primary':'secondary')} disabled={!canWrite&&!open||pending||checking} aria-expanded={open}
        onClick={()=>{show(!open);setExisting(false);choose(undefined);setDuplicate(undefined);fail('');notify('');}}>{open?'Close setup':fromServer?'Add uptime check':'Link server'}</button>
    </div>
    {fromServer&&!disabled&&source.history.length>0&&<small>Tracked automatically by the agent. Website and port checks are optional.</small>}
    {notice&&<p role="status">{notice}</p>}
    {error?<p role="alert">Links unavailable. <button className="button compact secondary" onClick={refresh}>Retry</button></p>:
      !data?<p className="hint">Loading links…</p>:
      !fromServer && !linked.length && !open && <p className="hint">Link a server to see CPU and RAM next to this check.</p>}
    {open && data && <div className="linked-choices">
      {fromServer && <div hidden={existing} className="uptime-setup">{source.history.length>0
        ? <AddCoverage key={source.id+':'+source.name} server={source} api={api} workspace={workspace} pilot={pilot}
          busy={checking} wait={check} locked={pending}
          reset={()=>{choose(undefined);setDuplicate(undefined);fail('');}}
          disabled={!canWrite||!!choice||existing} demo={demo} refresh={finish} review={review}/>
        : <a className="link-inline" href={'#monitors?new=1&server='+encodeURIComponent(source.id)}>Create a monitor for {source.name} →</a>}</div>}
      {duplicate && <p role="status">Already monitored. {already.map(m=><a key={m.id} className="link-inline" href={monitorRoute(m.id)}>Already linked · Open {m.name}</a>)}
        {duplicate.length>1&&'More than one match. Use Link an existing monitor to choose one.'}</p>}
      {fromServer&&candidates.length>0&&(!duplicate||duplicate.length>1)&&<button className="link-inline uptime-alternative" type="button" disabled={!canWrite}
        aria-expanded={existing} onClick={()=>{setExisting(!existing);choose(undefined);setDuplicate(undefined);fail('');}}>
        {existing?'← Create a new monitor':'Link an existing monitor'}
      </button>}
      {(!fromServer||existing)&&candidates.length>0 && <label>Choose existing {fromServer?'monitor':'server'}
        <select className="console-input" aria-label={fromServer?'Existing monitor':'Existing server'} disabled={!canWrite}
          value={choice?.linked && valid ? choice.target.id:''}
          onChange={e=>{
            const target=data.items.find(x=>x.id===e.target.value);
            choose(target?{target,linked:true}:undefined);setDuplicate(undefined);fail('');
          }}>
          <option value="">Select {fromServer?'a monitor':'a server'}</option>
          {candidates.map(x=><option key={x.id} value={x.id}>{caption(x)}{fromServer&&connections(x.id).length?' · Linked to '+connections(x.id).join(', '):''}</option>)}
        </select>
      </label>}
      {choice?.linked && !already.length && confirm}
      {!fromServer && <a className="link-inline" href={'#infrastructure?new=1&monitor='+encodeURIComponent(source.id)}>Connect a server</a>}
    </div>}
    {fromServer&&linked.length>0&&<h3 className="external-heading">Linked checks</h3>}
    {linked.map(other=>{
      const server='history' in source?source:'history' in other?other:undefined;
      const monitor=!('history' in source)?source:!('history' in other)?other:undefined;
      return server && monitor && <div className="linked-row" key={other.id}>
        <LinkedRow view={source} server={server} monitor={monitor} events={data!.events}/>
        {choice&&!choice.linked&&choice.target.id===other.id?confirm:
          <button type="button" className="button quiet compact" aria-label={'Unlink '+other.name} disabled={!canWrite}
            onClick={()=>{show(false);choose({target:other,linked:false});fail('');notify('');}}>Unlink</button>}
      </div>;
    })}
    {failure && <p role="alert">{failure}</p>}
  </section>;
}
