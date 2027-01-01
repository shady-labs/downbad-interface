import { DataTable } from '../../../components/DataTable.tsx';
import { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import type { List, Server, ServerWidget } from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { widgetMetricNames } from '../../../shared/widget.ts';
import { Loading } from '../../../ui/feedback.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

// The same builder Servers opens, loaded only when a row asks for it.
const Embed = lazy(() => import('../infrastructure/Embed.tsx'));

/**
 * Every published widget in the project, one row per server. A row opens
 * that server's widget builder to add, edit, copy or delete its widgets.
 */
export function Widgets({
  api,
  demo,
  revision,
}: {
  api: Request;
  demo: boolean;
  revision: number;
}) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [servers, widgets] = await Promise.all([
        api<List<Server>>('/servers', 'GET', undefined, signal),
        api<List<ServerWidget>>('/widgets', 'GET', undefined, signal),
      ]);
      return { servers: servers.items, widgets: widgets.items };
    },
    [api],
  );
  const { data, error, refresh } = useResource(load, revision);
  const [open, setOpen] = useState<Server | null>(null);
  const byServer = useMemo(() => {
    const groups = new Map<string, ServerWidget[]>();
    for (const widget of data?.widgets ?? [])
      groups.set(widget.serverId, [
        ...(groups.get(widget.serverId) ?? []),
        widget,
      ]);
    return groups;
  }, [data]);

  if (error)
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          {error}
          <Button variant="secondary" size="sm" onClick={refresh}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (!data) return <Loading inline label="Loading widgets…" />;
  return (
    <>
      <p className="hint">
        A widget never carries an API key, host name or address.{' '}
        {data.widgets.length} of 20 used.
      </p>
      {data.servers.length ? (
        <DataTable
          title="Servers"
          columns={['Server', 'Widgets', '']}
          rows={data.servers.map((server) => {
            const widgets = byServer.get(server.id) ?? [];
            return {
              id: server.id,
              cells: [
                <strong>{server.name}</strong>,
                widgets.length ? (
                  <>
                    {widgets.map((widget) => (
                      <span key={widget.id} className="block">
                        {widget.name}
                        <small>
                          {widget.metrics
                            .map((metric) => widgetMetricNames[metric])
                            .join(', ')}
                          {widget.enabled ? '' : ' · Off'}
                        </small>
                      </span>
                    ))}
                  </>
                ) : (
                  <span className="text-muted">None</span>
                ),
                <Button
                  variant={widgets.length ? 'ghost' : 'secondary'}
                  size="sm"
                  onClick={() => setOpen(server)}
                >
                  {widgets.length ? 'Manage' : 'New widget'}
                </Button>,
              ],
            };
          })}
        />
      ) : (
        <p>
          Add a server first: widgets show its readings.{' '}
          <a href="#infrastructure">Go to Servers</a>
        </p>
      )}
      {open && (
        <Suspense fallback={<Loading inline label="Loading widgets…" />}>
          <Embed
            api={api}
            server={open}
            demo={demo}
            close={() => {
              setOpen(null);
              refresh();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
