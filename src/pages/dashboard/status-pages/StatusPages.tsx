import { StatusBadge, ProblemBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { PostStatus, type StatusData } from './PostStatus.tsx';
import { StatusReview, type StatusAction } from './StatusReview.tsx';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  Incident,
  List,
  Page,
  Service,
  Services,
} from '../../../shared/contracts.ts';
import { useResource } from '../../../shared/useResource.ts';
import type { FeatureProps } from '../contracts.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../ui/shadcn/card.tsx';

type Mode = StatusAction | { kind: 'remove'; item: Service };

export default function StatusPages({
  api,
  revision,
  demo,
  command,
  consumeCommand,
  incidentDrafts,
}: FeatureProps) {
  const [drafts] = useState(() => incidentDrafts ?? new Map<string, unknown>());
  const [notice, setNotice] = useState('');
  const [hash, setHash] = useState(location.hash);
  const [focus, setFocus] = useState('');
  useEffect(() => {
    const navigate = () => {
      setHash(location.hash);
      setMode(undefined);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const query = new URLSearchParams(hash.split('?')[1]);
  const post = query.get('post');
  const load = useCallback(
    async (signal: AbortSignal): Promise<StatusData> => {
      const [page, services, incidents] = await Promise.all([
        api<Page>('/status-page', 'GET', undefined, signal),
        api<Services>('/status-page/components', 'GET', undefined, signal),
        api<List<Incident>>(
          '/incidents?published=true',
          'GET',
          undefined,
          signal,
        ),
      ]);
      return { page, services, incidents: incidents.items };
    },
    [api],
  );
  const { data, error, refresh } = useResource(load, revision, 20000, true);
  const [mode, setMode] = useState<Mode>();
  useEffect(() => {
    if (!data || !command) return;
    if (command === 'new-component') setMode({ kind: 'component' });
    else if (command === 'post-incident') location.hash = 'status?post=new';
    else if (command === 'page-settings') setMode({ kind: 'settings' });
    else return;
    consumeCommand?.();
  }, [data, command, consumeCommand]);
  useEffect(() => {
    if (post || !focus || !data) return;
    const row = document.getElementById('timeline-' + focus);
    if (row) {
      row.focus();
      row.scrollIntoView({ block: 'center' });
      setFocus('');
    }
  }, [post, focus, data]);
  useEffect(() => {
    if (mode) window.scrollTo(0, 0);
  }, [mode]);
  const close = () => setMode(undefined);
  const done = () => {
    close();
    refresh();
  };
  if (!data)
    return error ? (
      <Alert variant="destructive" role="alert">
        <AlertDescription>
          <p>{error}</p>
          <Button size="sm" onClick={refresh}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    ) : (
      <Loading inline label="Loading status page…" />
    );
  const { page, services, incidents } = data;
  const active = incidents.filter((i) => i.state !== 'resolved');
  const past = incidents.filter((i) => i.state === 'resolved');
  const empty = !services.items.length && !services.monitors.length;
  const audience = demo
    ? 'Simulated updates only. No public posts.'
    : page.enabled
      ? 'Public · Anyone with the link can read this update immediately.'
      : 'Draft · Visitors will see this update when you publish the page.';
  if (mode && mode.kind !== 'remove')
    return (
      <StatusReview
        key={mode.kind}
        data={data}
        api={api}
        mode={mode}
        demo={demo}
        load={load}
        close={close}
        done={done}
        refresh={refresh}
        review={() => setMode({ kind: 'preview' })}
        unpublish={() => setMode({ kind: 'unpublish' })}
      />
    );
  if (post === 'new' || post === 'update')
    return (
      <PostStatus
        key={hash}
        api={api}
        data={data}
        load={load}
        update={post === 'update'}
        id={query.get('incident')}
        audience={audience}
        error={error}
        refresh={refresh}
        drafts={drafts}
        done={(id, warning) => {
          setNotice(warning ?? '');
          setFocus(id);
          refresh();
          location.hash = 'status';
        }}
      />
    );
  return (
    <>
      <Heading
        title="Status pages"
        description="Services and incidents your visitors see."
      >
        {/* One primary: a page needs a service before an incident means much. */}
        {empty ? (
          <Button
            variant="primary"
            onClick={() => setMode({ kind: 'component' })}
          >
            Add service
          </Button>
        ) : (
          <Button
            variant={active.length ? 'secondary' : 'primary'}
            onClick={() => (location.hash = 'status?post=new')}
          >
            New incident
          </Button>
        )}
      </Heading>
      {notice && (
        <Alert variant="attention" role="alert">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>{error}</p>
            <Button size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!!active.length && (
        <section
          aria-label="Active incidents"
          className="grid gap-3 mb-4 *:my-0"
        >
          {active.map((item, index) => (
            <Card
              key={item.id}
              className="flex-row flex-wrap items-center justify-between gap-3 px-5"
              id={'timeline-' + item.id}
              tabIndex={-1}
            >
              <div className="grid min-w-0 gap-1 justify-items-start [overflow-wrap:anywhere]">
                <StatusBadge state={item.state} />
                <CardTitle>{item.title}</CardTitle>
                <small>
                  {item.automatic ? 'Automatic' : 'Manual'} ·{' '}
                  {time(item.opened)}
                </small>
              </div>
              <Button
                variant={index === 0 ? 'primary' : 'secondary'}
                onClick={() =>
                  (location.hash =
                    'status?post=update&incident=' +
                    encodeURIComponent(item.id))
                }
              >
                {item.automatic ? 'View timeline' : 'Update incident'}
              </Button>
            </Card>
          ))}
        </section>
      )}
      <section
        className={`flex items-center justify-between gap-[.75rem_1rem] mb-4 py-3.5 px-4 rounded-(--radius-panel)
      [background:color-mix(in_srgb,var(--console-purple-panel)_45%,var(--panel))] shadow-pixel-lg pixel-tint-accent-edge below-28rem:items-start below-28rem:flex-col`}
        aria-label="Public status page"
      >
        <div className="min-w-0 [overflow-wrap:anywhere] [&_h2]:mb-[.1875rem] [&_h2]:text-[1.0625rem]">
          <h2>{page.title}</h2>
          <small className="block text-muted">
            {page.enabled
              ? 'Published · Anyone with the link can view it'
              : 'Draft · Only your project can view it'}
          </small>
          {!demo && page.enabled && <span className="metric">{page.path}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 below-48rem:[&_[data-size=sm]]:min-h-11 below-28rem:w-full below-28rem:justify-between">
          {demo || !page.enabled ? (
            <Button
              variant={
                empty || page.enabled || active.length ? 'secondary' : 'primary'
              }
              size="sm"
              onClick={() => setMode({ kind: 'preview' })}
            >
              Preview
            </Button>
          ) : (
            page.enabled && (
              <Button asChild variant="tertiary" size="sm">
                <a href={page.path}>Open status page</a>
              </Button>
            )
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setMode({ kind: 'settings' })}
          >
            Page settings
          </Button>
        </div>
      </section>
      <div className="grid [align-items:start] gap-4 mb-3 *:min-w-0 [&_.card]:mx-0 below-60rem:grid-cols-[minmax(0,1fr)] above-74rem:grid-cols-[minmax(0,1.9fr)_minmax(18rem,1fr)]">
        {empty ? (
          <Card>
            <CardHeader>
              <CardTitle>No services yet</CardTitle>
              <CardDescription>
                Each service is a line on your status page. Add a monitor and
                its state updates by itself, or add a service you update by
                hand.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <DataTable
            title="Services"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMode({ kind: 'component' })}
              >
                Add service
              </Button>
            }
            columns={['Service', 'Status', 'Source', 'Actions']}
            rows={[
              ...services.items.map((item) => ({
                id: item.id,
                cells: [
                  item.name,
                  <ProblemBadge
                    state={
                      item.freshness === 'stale' && item.state !== 'down'
                        ? 'stale'
                        : item.state
                    }
                  />,
                  'Manual',
                  <div className="actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setMode({ kind: 'component', item })}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMode({ kind: 'remove', item })}
                    >
                      Remove
                    </Button>
                  </div>,
                ],
              })),
              ...services.monitors.map((item) => ({
                id: item.id,
                cells: [
                  item.name,
                  <ProblemBadge
                    state={
                      item.freshness === 'stale' && item.state !== 'down'
                        ? 'stale'
                        : item.state
                    }
                  />,
                  'Monitor',
                  <Button asChild variant="tertiary" size="sm">
                    <a
                      href={'#monitors?monitor=' + encodeURIComponent(item.id)}
                    >
                      View monitor
                    </a>
                  </Button>,
                ],
              })),
            ]}
          />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Resolved incidents</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            {past.length ? (
              <ul className="m-0 p-0 list-none">
                {past.map((item) => (
                  <li
                    className={`py-3.5 px-4 [&+&]:border-t [&+&]:border-t-line
          focus:[outline:2px_solid_var(--console-purple)] focus:[outline-offset:-2px]`}
                    id={'timeline-' + item.id}
                    tabIndex={-1}
                    key={item.id}
                  >
                    <div className="grid justify-items-start gap-2 [&_h3]:text-[.9375rem] [&_h3]:font-[600] [&_h3]:[overflow-wrap:anywhere]">
                      <StatusBadge state={item.state} />
                      <h3>{item.title}</h3>
                    </div>
                    <div className="flex items-baseline justify-between flex-wrap gap-1.5 [&_[data-slot=button]]:px-2 below-48rem:[&_[data-size=sm]]:min-h-11">
                      <small className="min-w-0 [overflow-wrap:anywhere]">
                        {time(item.opened)}
                      </small>{' '}
                      <Button
                        variant="tertiary"
                        size="sm"
                        onClick={() =>
                          (location.hash =
                            'status?post=update&incident=' +
                            encodeURIComponent(item.id))
                        }
                      >
                        {item.automatic ? 'View timeline' : 'Post update'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <CardDescription className="px-5">
                No resolved incidents yet.
              </CardDescription>
            )}
          </CardContent>
        </Card>
      </div>
      {mode?.kind === 'remove' && mode.item && (
        <Dialog title="Remove service?" close={close}>
          <ActionForm
            label="Remove from page"
            danger
            close={close}
            submit={async () => {
              const latest = await load(new AbortController().signal);
              const target = latest.services.items.find(
                (s) => s.id === mode.item.id,
              );
              if (
                !target ||
                target.name !== mode.item.name ||
                target.state !== mode.item.state
              ) {
                refresh();
                throw new Error(
                  'This service changed. Close and review it again.',
                );
              }
              await api('/status-page/components/' + mode.item.id, 'DELETE');
              done();
            }}
          >
            <p>
              Remove <strong>{mode.item.name}</strong> from this page? Posted
              incidents stay in history. Other services, monitors and alerts
              keep running.
            </p>
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
