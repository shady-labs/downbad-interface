import {checkState} from './monitorState';
import {DiagnosticCopy} from './DiagnosticCopy';
import {locations, probeEvidence, compareLatency, monitorReport, deploymentSlots, markDeployments} from './diagnostics';
import { useCallback, useState, type ReactNode } from 'react';
import { Chart, Ranges, stamp, type Point } from '../shared/charts/Chart';
import type { Check, Deployment, List, Monitor, MonitorAnalytics, RadarBucket } from '../shared/contracts';
import type { Request } from '../shared/http';
import { useResource } from '../shared/useResource';
import { Loading, Pill, Table, time } from '../shared/components';

const spans = ['Live','1h','6h','24h','7d','30d','90d'];
const ms=(n?:number|null)=>n==null?'—':n+' ms';
const uptime=(ok:number,n:number)=>n? Math.floor(ok*10000/n)/100+'%':'—';
const tone=(state:string)=>state==='operational'?'healthy':state==='down'?'down':state==='pending'?'neutral':'degraded';

function readings(checks:Check[]):Point[] {
  const peak=Math.max(1,...checks.map(c=>c.latency??0));
  return checks.slice().reverse().map(c=>({
    key:c.time,stamp:stamp(c.time),level:c.state==='pending'?null:Math.max(1,(c.latency??0)*10/peak),tone:tone(c.state),
    rows:[['Response',ms(c.latency)],['Status',c.state]],
  }));
}
export function CheckStrip({checks}:{checks:Check[]}) {
  return <Chart points={readings(checks)} className="console-checks" label="Recent checks"/>;
}

function summary(checks:Check[]) {
  const data=checks.filter(c=>c.state!=='pending');
  const values=data.flatMap(c=>c.latency==null?[]:[c.latency]).sort((a,b)=>a-b);
  return {total:data.length,passing:data.filter(c=>c.state!=='down').length,
    min:values[0],max:values.at(-1),average:values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length):null,
    p95:values[Math.ceil(values.length*.95)-1],p99:values[Math.ceil(values.length*.99)-1]};
}

// Demo uses only readings in the isolated session.
function demoBins(checks:Check[],range:string):MonitorAnalytics {
  const slots=({ '1h':30,'6h':36,'24h':24,'7d':28,'30d':30,'90d':90 } as Record<string,number>)[range];
  const until=Date.now(),width=parseInt(range)*(range.endsWith('h')?3600000:86400000)/slots;
  const data=checks.filter(c=>c.time>=until-width*slots && c.state!=='pending');
  const buckets:RadarBucket[]=[];
  for(let slot=0;slot<slots;slot++){
    const group=data.filter(c=>Math.max(0,slots-1-Math.floor((until-c.time)/width))===slot);
    if(!group.length) continue;
    const {passing,total,average}=summary(group);
    buckets.push({slot,total,passing,latency:average,state:passing<total?'down':group.some(c=>c.state==='degraded')?'degraded':'operational'});
  }
  const s=summary(data);
  return {...s,slots,width,until,buckets,min:s.min??null,max:s.max??null};
}

function history(data:MonitorAnalytics):Point[]{
  const max=Math.max(1,...data.buckets.map(b=>b.latency??0));
  return Array.from({length:data.slots},(_,slot):Point=>{
    const b=data.buckets.find(b=>b.slot===slot);
    const t=data.until-(data.slots-slot)*data.width;
    return {stamp:stamp(t,t+data.width),level:b?Math.max(1,(b.latency??0)*10/max):null,tone:b?tone(b.state):'neutral',
      rows:b?[['Avg latency',ms(b.latency)],['Uptime',uptime(b.passing,b.total)],['Checks',b.total],['Worst state',b.state]]:[['History','No checks']]};
  });
}

export function CheckHistory({api,item,demo,outdated,children}:{api:Request;item:Monitor;demo:boolean;outdated:boolean;children:ReactNode}){
  const [all,showAll]=useState(false);
  const [span,setSpan]=useState('Live');
  const load=useCallback(async(signal:AbortSignal)=>{
    const base='/monitors/'+item.id;
    const [logs,stats]=await Promise.all([
      api<List<Check>>(base+'/checks?limit=24','GET',undefined,signal),
      span==='Live'||demo?null:api<MonitorAnalytics>(base+'/analytics?range='+span,'GET',undefined,signal)
    ]);
    return {checks:logs.items,stats:demo && span!=='Live'?demoBins(logs.items,span):stats,span};
  },[api,item.id,span,demo]);
  const {data,error,refresh}=useResource(load,0,demo?5000:20000);
  const loadDeployments=useCallback((signal:AbortSignal)=>api<List<Deployment>>('/deployments','GET',undefined,signal),[api]);
  const deployments=useResource(loadDeployments,0,30000);
  const checks=data?.checks??[], stats=data?.stats;
  const groups=deploymentSlots(deployments.data?.items??[],checks,stats??undefined);
  const visibleEvents=Array.from(groups.values()).flat().sort((a,b)=>b.created-a.created);
  const comparison=visibleEvents.length ? compareLatency(checks,visibleEvents[0]) : null;
  const s=stats??summary(checks);
  const latest=checks[0]??item.recentChecks?.[0];
  const last=probeEvidence(latest);
  const failure=checks.find(c=>c.state==='down');
  const stale=!item.paused && checks[0] && Date.now()-checks[0].time>(item.intervalSeconds+90)*1000;
  return <>
    {item.type==='http' && item.coverageGap && <p role="status">Coverage gap · {time(item.coverageGap)} · No target result from {locations[item.region??'iad1']}. Previous checks are shown below.</p>}
    <section className="card observation" aria-label="Latest observation">
      <div><small>Latest result</small><strong><Pill state={item.paused?'paused':latest?.state??checkState(item)}/> {last.httpStatus?'HTTP '+last.httpStatus:latest?.detail}</strong></div>
      <div><small>{item.type==='heartbeat'?'Last heartbeat':'Response time'}</small>
        <strong>{item.type==='heartbeat' ? !latest && 'Waiting' : ms(last.durationMs)} {latest && <time title={time(latest.time)}>{new Date(latest.time).toISOString().slice(11,19)} UTC</time>}</strong></div>
      <div><small>Check location</small><strong>{last.region?locations[last.region]:'Location unavailable'}</strong></div>
    </section>
    {(error || outdated || stale || checkState(item)==='stale') && <p role="status">Stale · Showing the last available observation.</p>}
    <section className="card card-body history-panel">
      <div className="history-heading">
        <div><h2 className="card-title">Response history</h2>
          <small>{demo?'Simulated · ':''}{item.paused?'Paused · ':''}{!data?'Loading checks…':stats?'Average response':!checks.length?'Waiting for first check':'Latest '+checks.length+(checks.length===1?' check':' checks')}</small></div>
        <Ranges options={spans.map(s=>[s,s] as const)} value={span} onChange={setSpan}/>
      </div>
      {error && <p role="alert">Refresh failed. <button onClick={refresh}>Retry</button></p>}
      {!error && data?.span!==span && <Loading inline label="Loading checks…" />}
      {data?.span===span && <>
      {item.type==='http' && latest && <p className="hint" aria-label="Last HTTP observation">
        HTTP {last.httpStatus??'unknown'} · {last.durationMs===null?'Duration unknown':ms(last.durationMs)} · {last.reason} · {last.slowMs===null?'Slow threshold unknown':last.slowMs===0?'Slow warning disabled':'Slow at '+ms(last.slowMs)+' or more'}
      </p>}
      {stats && <p className="hint">{stats.total} checks · {span}{stats.since && stats.observed ? ' · '+time(stats.since)+' – '+time(stats.observed):''}</p>}
      <Chart key={span} points={markDeployments(stats?history(stats):readings(checks),groups)} label={item.name+' response'} className="metric-plot"/>
      {visibleEvents.length>0 && <small className="hint">◆ {visibleEvents.length} workspace deployment{visibleEvents.length===1?'':'s'} · inspect a marker for details</small>}
      {comparison && <p className="hint">Recent average response around {visibleEvents[0].commit.slice(0,8)} · {comparison.beforeMs} ms before ({comparison.beforeCount} samples) · {comparison.afterMs} ms after ({comparison.afterCount} samples). Timing alone does not establish cause.</p>}
      {deployments.error && <small role="alert">Deployment history unavailable or stale.</small>}
      <div className="history-heading"><small className="history-legend"><span>Operational</span><span>Degraded</span><span>Down</span></small><div className="actions"><DiagnosticCopy report={monitorReport(item,checks,visibleEvents)}/></div></div>
      {failure && <small>Latest failure · {time(failure.time)} {failure.detail}</small>}
      <details><summary>Statistics &amp; percentiles</summary><dl className="monitor-stats">{Object.entries({'Uptime':uptime(s.passing,s.total),'Passing':s.passing,'Failed':s.total-s.passing,'Avg':ms(s.average),'Min':ms(s.min),'Max':ms(s.max),P95:ms(s.p95),P99:ms(s.p99)}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></details>
    </>}
    </section>
    <div className="monitor-columns"><div>
    {data && <Table title="Recent checks" columns={['Time','Status','Result']} rows={checks.slice(0,all?24:3).map((c,i)=>({
      id:c.time+':'+i,cells:[<time title={time(c.time)}>{new Date(c.time).toISOString().slice(11,19)} UTC</time>,<Pill state={c.state}/>,
        [c.detail || (c.httpStatus && 'HTTP '+c.httpStatus), (c.durationMs??c.latency)!=null && ms(c.durationMs??c.latency)].filter(Boolean).join(' · ') || '—']
    }))}/>}
    {checks.length>3 && <button className="button quiet" onClick={()=>showAll(!all)}>{all?'Show fewer':'Show all '+checks.length+' checks'}</button>}
    </div><div className="monitor-side">{children}</div></div>
  </>;
}
