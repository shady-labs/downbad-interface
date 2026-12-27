import type {Monitor} from '../../shared/contracts.ts';
import {safeTarget} from '../monitors/monitorState.ts';
import {locations} from '../diagnostics/diagnostics.ts';

// Only private selectors may show the sanitized endpoint. Public labels always use the stored name.
export function sourceName(m:Monitor,monitors:Monitor[]){
  const matches=monitors.filter(item=>item.name===m.name);
  if(matches.length<2)return m.name;
  function address(item:Monitor){
    if(item.type==='heartbeat')return 'Scheduled job';
    // URL normalization otherwise drops :443, even for a raw TCP endpoint.
    if(item.type==='tcp'&&item.target&&/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\]):[0-9]{1,5}$/i.test(item.target))return item.target;
    return safeTarget(item.target);
  }
  const target=address(m);
  const same=matches.filter(item=>address(item)===target);
  const region=(item:Monitor)=>item.type==='http'?locations[item.region??'iad1']:item.type.toUpperCase();
  const location=same.length>1?region(m):'';
  const duplicate=same.filter(item=>region(item)===region(m)).length>1;
  return [m.name,target,location,duplicate?m.id.slice(-8):''].filter(Boolean).join(' · ');
}
