import type {Monitor, Server} from '../../shared/contracts.ts';
import {unchanged} from './links.ts';
import {safeTarget, targetIdentity} from './monitorState.ts';
import {locations} from '../diagnostics/diagnostics.ts';

export const serverRoute=(id:string)=>'#infrastructure?server='+encodeURIComponent(id);
export const monitorRoute=(id:string)=>'#monitors?monitor='+encodeURIComponent(id);
export const createRoute=(server?:string)=>'#monitors?new=1'+(server?'&server='+encodeURIComponent(server):'');
export const query=()=>new URLSearchParams(location.hash.split('?')[1]);

// Never put the proposed endpoint or a saved monitor object in history or persistent storage.
let proposal:{workspace:string;server:string;target:string}|undefined;
export function advanced(workspace:string, server:Server, target:string){
  proposal={workspace,server:server.id,target};
  location.hash=createRoute(server.id);
}
export function consumeProposal(workspace:string,server?:string){
  const value=proposal;
  proposal=undefined;
  return value && value.workspace===workspace && value.server===server ? value.target : '';
}
export function matching(checks:Monitor[],target:string,type:string){
  return checks.filter(m=>m.type===type && m.target && targetIdentity(m.target,type)===targetIdentity(target,type));
}
export function describeMonitor(m:Monitor){
  if(m.type==='heartbeat') return 'Scheduled job';
  return (m.type==='tcp'?'TCP':locations[m.region??'iad1'])+' · '+safeTarget(m.target);
}
export function settingsMatch(before:Monitor,now?:Monitor) {
  return !!now && unchanged(before,now) && before.paused===now.paused &&
    before.published===now.published && before.visibility===now.visibility &&
    before.intervalSeconds===now.intervalSeconds && before.failureThreshold===now.failureThreshold;
}
export function linkNames(monitor:string,links:{monitorId:string;serverId:string}[],hosts:Server[]){
  return links.filter(l=>l.monitorId===monitor).map(l=>hosts.find(h=>h.id===l.serverId)?.name??'Unknown server');
}
export const utcTime=(ms:number)=>new Date(ms).toISOString().slice(0,19).replace('T',' ')+' UTC';
