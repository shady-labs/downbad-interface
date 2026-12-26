import {useCallback, useEffect, useRef, useState} from 'react';
import {time} from '../shared/components';
import {Input} from '../shared/controls';
import type {Coverage, Server, Monitor, List} from '../shared/contracts';
import {errorMessage, type Request} from '../shared/http';
import {validEndpoint} from './connection';

import {useResource} from '../shared/useResource';
import {advanced, matching} from './monitorFlow';

interface EndpointProps {
  value:string;
  change?:(value:string)=>void;
  busy:boolean;
  pilot:boolean;
}

export function Endpoint({value,change,busy,pilot}:EndpointProps) {
  return <div className="coverage-plan">
    {change?<label>Public URL or host:port
      <Input required autoComplete="off" spellCheck={false} placeholder="https://api.example.com/health"
        maxLength={300} value={value} onChange={e=>change(e.target.value)} disabled={busy}/>
    </label>:<><small>UPTIME CHECK</small><strong dir="ltr">{value}</strong></>}
    {value&&!validEndpoint(value)&&<small role="alert">Use a clean public HTTP(S) URL or host:port. Remove credentials, queries, fragments and spaces.</small>}
    <p>After the first report, we’ll link a matching active workspace monitor or create one every {pilot?'120':'60'}s.</p>
    <p className="hint">Use an endpoint you control. Existing alert rules may apply.</p>
  </div>;
}

export function CoverageResult({coverage}:{coverage:Coverage}) {
  if(coverage.state==='failed')return <p role="alert">Uptime setup needs attention. {coverage.error} Review the server’s linked monitors before retrying.</p>;
  if(coverage.state==='waiting')return <p role="status">Waiting for the server and uptime link…</p>;
  return <div role="status" className="coverage-plan">
    <strong>{coverage.created?'Uptime monitor created':'Existing monitor reused'} and linked</strong>
    {coverage.checkedAt?<p>Last check · {coverage.status || 'Recorded'} · {time(coverage.checkedAt)}</p>:
      <p>Waiting for the first uptime result…</p>}
    <a className="link-inline" href={'/app#monitors?monitor='+encodeURIComponent(coverage.monitorId!)}>View uptime check →</a>
  </div>;
}

type CoverageProps={
  reset():void; busy:boolean; wait(value:boolean):void; locked:boolean;
  workspace:string; review(matches:Monitor[]):void; server:Server; api:Request; pilot:boolean; disabled:boolean; refresh:(notice:string)=>void; demo:boolean;
};

export function AddCoverage(props:CoverageProps) {
  const [mode,select]=useState<'website'|'port'>();
  return <>
    <div className="actions coverage-options" role="group" aria-label="External uptime check">
      {(['website','port'] as const).map(kind=>
        <button key={kind} type="button" className="button secondary compact" disabled={props.locked||props.busy}
          aria-pressed={mode===kind} onClick={()=>{if(mode!==kind){props.reset();select(kind);}}}>
          {kind==='website'?'Website uptime':'Port uptime'}
        </button>)}
    </div>
    {mode&&<ExternalCheck key={mode} {...props} tcp={mode==='port'}/>}
  </>;
}

function ExternalCheck({server,api,pilot,disabled,refresh,demo,workspace,review,reset,busy,wait,locked,tcp}:CoverageProps & {tcp:boolean}){
  const load=useCallback((signal:AbortSignal)=>tcp
    ? api<{suggestedIP:string}>('/servers/'+encodeURIComponent(server.id)+'/uptime-hint','GET',undefined,signal)
    : Promise.resolve({suggestedIP:''}),[api,server.id,tcp]);
  const hint=useResource(load,0);
  const [typed,setHost]=useState<string>();
  const [protocol,setProtocol]=useState('https');
  const [port,setPort]=useState(tcp?'':'443');
  const [path,setPath]=useState('/');
  const observed=hint.data?.suggestedIP;
  const detected=typed===undefined && !!observed && server.state!=='offline';
  const host=typed??(detected?observed:'');
  const address=host.includes(':')&&!host.startsWith('[')?'['+host+']':host;
  const standard=protocol==='https'?'443':'80';
  const endpoint=tcp?address+':'+port:protocol+'://'+address+(port===standard?'':':'+port)+path;
  const valid=/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/.test(address)&&/^[1-9]\d{0,4}$/.test(port)&&
    (tcp||path.startsWith('/'))&&validEndpoint(endpoint);
  function edit(value:string,complete:boolean){
    const raw=value.trim();
    // Split a complete paste immediately. When typing a port or path, wait
    // for blur so a partial port (or the first dot in a URL) cannot consume it.
    if(complete && validEndpoint(raw) && (tcp ? !raw.includes('://') : raw.includes('://'))){
      const url=new URL(raw.includes('://')?raw:'tcp://'+raw);
      setProtocol(url.protocol.slice(0,-1));
      setPort(url.port||(url.protocol==='https:'?'443':'80'));
      setHost(url.hostname.replace(/^\[|\]$/g,''));
      setPath(url.pathname||'/');
    }else setHost(raw.includes('/')?raw:raw.toLowerCase());
  }
  const [error,fail]=useState('');

  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[api]);
  async function submit(){
    if(pending.current||locked||disabled||!valid)return;
    const controller=pending.current=new AbortController();
    wait(true);
    fail('');
    try{
      const checks=await api<List<Monitor>>('/monitors','GET',undefined,controller.signal);
      const existing=matching(checks.items,endpoint,endpoint.includes('://')?'http':'tcp');
      controller.signal.throwIfAborted();
      if(existing.length){review(existing);return;}
      const result=await api<Coverage>('/links','POST',{serverId:server.id,expectedName:server.name,monitorTarget:endpoint,createOnly:true,...(detected?{useReportIP:true}:{})},controller.signal);
      if(controller.signal.aborted)return;
      if(result?.state!=='linked'||!result.monitorId)throw new Error(result?.error||'Check linked monitors before retrying.');
      refresh(result.created?'Uptime monitor created and linked.':'Existing monitor linked.');
    }catch(e){
      if(!controller.signal.aborted)fail(errorMessage(e));
    }finally{
      if(pending.current===controller){pending.current=null;wait(false);}
    }
  }
  const blocked=busy||locked;
  return <form className="coverage-add" onChange={()=>{fail('');reset();}} onSubmit={e=>{e.preventDefault();void submit();}}>
    <div className={tcp?'uptime-fields tcp-fields':'uptime-fields'}>
      <label><span>Host {detected&&<small className="uptime-detected">{demo?'Sample IP':'Detected IP'}</small>}</span>
        <Input aria-label="Host" value={host} onChange={e=>edit(e.target.value,(e.nativeEvent as InputEvent).data?.length!==1)}
          onBlur={()=>{if(typed!==undefined)edit(typed,true);}} required disabled={blocked}
          autoComplete="off" spellCheck={false} maxLength={300} placeholder={!tcp?'example.com or https://example.com/health':hint.data||hint.error?'Domain or public IP':'Detecting IP…'}/>
      </label>
      {!tcp&&<label>Protocol
        <select className="console-input" value={protocol} disabled={blocked} onChange={e=>{
          const next=e.target.value;
          setProtocol(next);
          setPort(next==='https'?'443':'80');
        }}>
          <option value="https">HTTPS</option><option value="http">HTTP</option>
        </select>
      </label>}
      <label>Port<Input inputMode="numeric" required maxLength={5} disabled={blocked} value={port} placeholder="Port" onChange={e=>setPort(e.target.value)}/></label>
    </div>
    <small>{tcp?(detected?'This outgoing IP may be shared. Confirm it accepts public TCP connections on this port.':'Enter a publicly reachable TCP service.')
      :'Use a public website or API. For HTTPS, use the domain on its certificate.'}</small>
    {host&&!valid&&(!tcp||port)&&<small role="status">{tcp?'Use a public host and port.':'Check the host, port and path. Leave out credentials and query strings.'}</small>}
    <details>
      <summary>Advanced options</summary>
      {!tcp&&<label>Path<Input value={path} onChange={e=>setPath(e.target.value)} autoComplete="off" disabled={blocked} maxLength={300}/></label>}
      <button type="button" className="link-inline" disabled={blocked||disabled||(tcp||!!host)&&!valid}
        onClick={()=>advanced(workspace,server,valid?endpoint:'')}>Advanced setup</button>
      <small> · Location, timing and visibility</small>
    </details>
    {error&&<p role="alert">{error}</p>}
    <div className="actions">
      <button className="button primary compact" disabled={blocked||disabled||!valid}>{busy?'Checking…':'Create monitor'}</button>
      <small>{demo?'Simulation':'Private'} · {server.name} · {valid?endpoint+' · ':''}Every {pilot?'120':'60'}s</small>
    </div>
  </form>;
}
