import type { Monitor } from '../../shared/contracts.ts';

export function targetIdentity(value:string, type:string) {
  if(type==='tcp') return value.trim().toLowerCase();
  try { return new URL(value.trim()).href; } catch { return value.trim(); }
}
export function safeTarget(value?:string) {
  if (!value) return '';
  try {
    const url=new URL(value.includes('://')?value:'https://'+value);
    return url.host+(url.pathname==='/'?'':url.pathname)+(url.search?'?…':'');
  } catch {return '';}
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
