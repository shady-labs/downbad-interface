import type {Incident, Service, StatusSnapshot} from './contracts.ts';

export function affectedService(item:Incident){
  return item.componentId || item.component || item.monitorId || item.monitor;
}

export function serviceIncident(service:Service, incidents:Incident[]) {
  return incidents.find(i=>i.state!=='resolved' && affectedService(i)===service.id);
}

export function summary({ components, incidents }: Pick<StatusSnapshot,'components'|'incidents'>) {
  const open = incidents.filter(item => item.state !== 'resolved');
  const pageWide=['major','minor','maintenance'].map(impact=>open.find(item=>item.impact===impact&&!affectedService(item)))
    .find(Boolean) ?? open.find(item=>!affectedService(item));
  if (pageWide && !open.some(affectedService) && components.length>0 && components.every(item=>item.state==='operational')) {
    const tone=pageWide.impact==='major'?'down':pageWide.impact==='maintenance'?'maintenance':'degraded';
    return [tone, 'Page-wide incident · '+pageWide.title+(pageWide.impact?' · '+pageWide.impact:'')];
  }
  if (components.some(item => item.state === 'down') || open.some(item => item.impact === 'major')) return ['down', 'Service disruption'];
  if (components.some(item => item.state === 'degraded') || open.some(item => item.impact === 'minor')) return ['degraded', 'Some services are degraded'];
  if (components.some(item => item.state === 'maintenance') || open.some(item => item.impact === 'maintenance')) return ['maintenance', 'Maintenance in progress'];
  if (components.some(item => item.state === 'stale')) return ['pending','Some checks are overdue'];
  if (components.some(item => item.state === 'pending')) return ['pending', 'Waiting for service checks'];
  if (components.some(item => item.state === 'paused')) return ['pending', 'Some checks are paused'];
  if (components.some(item => item.state === 'operational')) return ['operational', 'All services operational'];
  return ['pending', 'Service status unavailable'];
}
