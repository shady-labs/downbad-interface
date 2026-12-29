// Manual installation cannot attach an endpoint until a host is connected.
// Remember the requested step in this tab only, never an endpoint or installer.
const pending = new Set<string>();
const key = (workspace: string, server: string) =>
  'pninefive.uptime.' + JSON.stringify([workspace, server]);

export function rememberUptime(
  workspace: string,
  server: string,
  needed = true,
) {
  const id = key(workspace, server);
  if (needed) pending.add(id);
  else pending.delete(id);
  try {
    if (needed) sessionStorage.setItem(id, '1');
    else sessionStorage.removeItem(id);
  } catch {
    /* Keep the in-memory step when storage is unavailable. */
  }
}
export function needsUptime(workspace: string, server: string) {
  const id = key(workspace, server);
  try {
    return sessionStorage.getItem(id) === '1' || pending.has(id);
  } catch {
    return pending.has(id);
  }
}
