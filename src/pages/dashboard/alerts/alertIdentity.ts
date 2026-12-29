import type { Monitor, Server } from '../../../shared/contracts.ts';
import { safeTarget } from '../../../shared/monitoring.ts';
import { locations } from '../../../shared/diagnostics.ts';

// Only private selectors may show the sanitized endpoint. Public labels always use the stored name.
export function sourceName(m: Monitor, monitors: Monitor[]) {
  const matches = monitors.filter((item) => item.name === m.name);
  if (matches.length < 2) return m.name;
  function address(item: Monitor) {
    if (item.type === 'heartbeat') return 'Scheduled job';
    return safeTarget(item.target, item.type);
  }
  const target = address(m);
  const same = matches.filter((item) => address(item) === target);
  const region = (item: Monitor) =>
    item.type === 'http'
      ? locations[item.region ?? 'iad1']
      : item.type.toUpperCase();
  const location = same.length > 1 ? region(m) : '';
  const duplicate =
    same.filter((item) => region(item) === region(m)).length > 1;
  return [m.name, target, location, duplicate ? m.id.slice(-8) : '']
    .filter(Boolean)
    .join(' · ');
}

// Resolve suffix collisions independently of list order. Never select by name.
export function serverName(server: Server, servers: Server[]) {
  const matches = servers.filter((s) => s.name === server.name);
  if (matches.length < 2) return server.name;
  let length = 8;
  while (
    length < server.id.length &&
    matches.some(
      (s) => s.id !== server.id && s.id.endsWith(server.id.slice(-length)),
    )
  )
    length++;
  return server.name + ' · ' + server.id.slice(-length);
}
