import type { Monitor } from '../../shared/contracts.ts';

export function targetIdentity(value:string, type:string) {
  if(type==='tcp') return value.trim().toLowerCase();
  try { return new URL(value.trim()).href; } catch { return value.trim(); }
}
export function safeTarget(value?:string, type?:Monitor['type']) {
  if (type==='tcp') return value && /^(?:[a-z0-9.-]+|\[[a-f0-9:]+\]):[0-9]{1,5}$/i.test(value.trim()) ? value.trim() : '';
  if (!value) return '';
  try {
    const url=new URL(value.includes('://')?value:'https://'+value);
    return url.host+(url.pathname==='/'?'':url.pathname)+(url.search?'?…':'');
  } catch {return '';}
}
// Show effective scheme and port without echoing credentials or query strings.
function endpointParts(value:string, type:Monitor['type']) {
  try {
    if (type==='tcp') {
      const target=safeTarget(value,type);
      if(!target)return;
      const url=new URL('tcp://'+target);
      return {scheme:'tcp',host:url.hostname,port:url.port,path:'',query:''};
    }
    const url=new URL(value);
    if(!['http:','https:'].includes(url.protocol))return;
    return {scheme:url.protocol.slice(0,-1),host:url.hostname,port:url.port||(url.protocol==='https:'?'443':'80'),path:url.pathname,query:url.search};
  } catch {return;}
}
export function compareEndpoint(current:string, proposed:string, type:Monitor['type']) {
  const before=endpointParts(current,type), after=endpointParts(proposed,type);
  const visible=(endpoint:typeof before)=>endpoint && [
    endpoint.scheme+'://',endpoint.host,':'+endpoint.port,endpoint.path
  ];
  return {before:visible(before),after:visible(after),
    queryChanged:!!before&&!!after&&before.query!==after.query,
    downgrade:before?.scheme==='https'&&after?.scheme==='http'};
}

export function firstCheckLabel(item:Monitor, now=Date.now()) {
  if(item.checkedAt)return '';
  if(item.paused)return 'Paused';
  const event=item.type==='heartbeat'?'heartbeat':'check';
  return (checkState(item,now)==='stale'?'First '+event+' overdue':'Waiting for first '+event)+' · Every '+item.intervalSeconds+'s';
}

export function checkState(item:Monitor, now=Date.now()){
  if(item.paused) return 'paused';
  const last=item.checkedAt || item.createdAt;
  if(item.status!=='down' && (item.freshness==='stale' || (last && now-last>(item.intervalSeconds+90)*1000))) return 'stale';
  return item.checkedAt?item.status:'pending';
}

export function ageLabel(at:number,now=Date.now()){
  const s=Math.max(0,Math.floor((now-at)/1000));
  return (s<60?s+'s':s<3600?Math.floor(s/60)+'m':s<86400?Math.floor(s/3600)+'h':Math.floor(s/86400)+'d')+' ago';
}

// Use the worker's count only when the observation and decision share a snapshot.
export function retryLabel(item:Monitor){
  const latest=item.recentChecks?.[0];
  if(!latest || latest.time!==item.checkedAt || latest.state!=='down' ||
     ['paused','down','stale'].includes(checkState(item)) || item.failureThreshold<=1) return '';
  const n=item.consecutiveFailures;
  return n && n<item.failureThreshold
    ? 'Retrying · '+n+' of '+item.failureThreshold+' checks failed'
    : 'Last check failed · Down after '+item.failureThreshold+' consecutive failures';
}
