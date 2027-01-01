import { summary } from '../../../shared/statusSummary.ts';
import { useResource } from '../../../shared/useResource.ts';
import { sourceName } from '../alerts/alertIdentity.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionForm } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Pill } from '../../../ui/feedback.tsx';
import { stateNames } from '../../../shared/statusSummary.ts';
import { time } from '../../../shared/time.ts';
import type {
  Incident,
  Page,
  Services,
  List,
  Monitor,
} from '../../../shared/contracts.ts';
import { Input, Textarea } from '../../../ui/controls.tsx';
import type { Request } from '../../../shared/http.ts';
import { DiagnosticCopy } from '../../../components/DiagnosticCopy.tsx';
import { incidentReport } from '../../../shared/diagnostics.ts';

export type StatusData = {
  page: Page;
  services: Services;
  incidents: Incident[];
};
const states = ['investigating', 'identified', 'monitoring', 'resolved'];
const impacts = ['minor', 'major', 'maintenance'];
function scopes(services: Services) {
  return [
    { value: 'page', name: 'Page-wide' },
    ...services.items.map((s) => ({
      value: 'component:' + s.id,
      name: s.name,
    })),
    ...services.monitors.map((s) => ({
      value: 'monitor:' + s.id,
      name: s.name,
    })),
  ];
}
function affected(item: Incident) {
  const component = item.component ?? item.componentId,
    monitor = item.monitor ?? item.monitorId;
  return component
    ? 'component:' + component
    : monitor
      ? 'monitor:' + monitor
      : 'page';
}
function timeline() {
  location.hash = 'status';
}

type Draft = {
  title: string;
  message: string;
  impact: string;
  state: string;
  scope: { value: string; name: string };
  page: Page;
  item?: Incident;
  original?: { value: string; name: string };
  manual: string;
};

export function PostStatus({
  api,
  data,
  load,
  id,
  update,
  audience,
  error,
  refresh,
  done,
  drafts,
}: {
  api: Request;
  data: StatusData;
  load(signal: AbortSignal): Promise<StatusData>;
  id: string | null;
  update: boolean;
  audience: string;
  error: string | null;
  refresh(): void;
  done(id: string, notice?: string): void;
  drafts: Map<string, unknown>;
}) {
  const key = update ? 'update:' + (id ?? '') : 'new';
  const saved = drafts.get(key) as Draft | undefined;
  const [restored] = useState(() => Boolean(saved));
  const [item, setItem] = useState(
    () =>
      saved?.item ??
      (update ? data.incidents.find((i) => i.id === id) : undefined),
  );
  const [title, setTitle] = useState(saved?.title ?? '');
  const [message, setMessage] = useState(saved?.message ?? '');
  const [impact, setImpact] = useState(saved?.impact ?? '');
  const [state, setState] = useState(
    saved?.state ?? item?.state ?? 'investigating',
  );
  const [manual, setManual] = useState(saved?.manual ?? '');
  const options = scopes(data.services);
  const collisions = options.some(
    (o, i) =>
      o.value.startsWith('monitor:') &&
      options.some((p, j) => i !== j && p.name === o.name),
  );
  const loadChecks = useCallback(
    (signal: AbortSignal) =>
      collisions
        ? api<List<Monitor>>('/monitors', 'GET', undefined, signal)
        : Promise.resolve({ items: [] as Monitor[] }),
    [api, collisions],
  );
  const checks = useResource(loadChecks, 0);
  function scopeLabel(option: { name: string; value: string }) {
    if (!option.value.startsWith('monitor:')) return option.name;
    const id = option.value.slice(8);
    const match = checks.data?.items.find((m) => m.id === id);
    if (match && checks.data)
      return sourceName(match, checks.data.items) + ' · Monitor';
    return (
      option.name + ' · Monitor' + (collisions ? ' · ' + id.slice(-8) : '')
    );
  }
  const [scope, setScope] = useState(
    saved?.scope ?? { value: '', name: 'Choose scope' },
  );
  const [page, setPage] = useState(saved?.page ?? data.page);
  const completed = useRef(false);
  const preview = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const current = update ? data.incidents.find((i) => i.id === id) : undefined;
  const selected = options.find((o) => o.value === scope.value);
  const [original, setOriginal] = useState(
    () =>
      saved?.original ??
      options.find((o) => item && o.value === affected(item)),
  );
  const name = update
    ? (original?.name ?? 'Component unavailable')
    : scope.name;
  const severity = update ? item?.impact : impact;
  const source = update ? original?.value : scope.value;
  const component = data.services.items.find(
    (s) => 'component:' + s.id === source,
  );
  const service =
    component ??
    data.services.monitors.find((s) => 'monitor:' + s.id === source);
  const headline = summary({
    components: [...data.services.items, ...data.services.monitors].map((s) =>
      component === s && manual ? { ...s, state: manual } : s,
    ),
    incidents: [
      ...data.incidents.filter((i) => i.id !== id),
      {
        ...item,
        monitorId: source?.startsWith('monitor:') ? source.slice(8) : undefined,
        componentId: component?.id,
        title,
        impact: severity || '',
        state,
        id: 'draft',
        opened: 0,
        updates: [],
      },
    ],
  })[1];
  const dirty = !!(
    title ||
    message ||
    impact ||
    manual ||
    scope.value ||
    state !== (item?.state ?? 'investigating')
  );
  useEffect(() => {
    if (!completed.current && !item?.automatic) {
      if (dirty)
        drafts.set(key, {
          title,
          message,
          impact,
          state,
          manual,
          scope,
          page,
          item,
          original,
        } satisfies Draft);
      else drafts.delete(key);
    }
  }, [
    drafts,
    key,
    title,
    message,
    impact,
    state,
    manual,
    scope,
    page,
    item,
    original,
    dirty,
  ]);
  function changed(latest: StatusData) {
    if (
      manual &&
      component &&
      component.state !==
        latest.services.items.find((s) => s.id === component.id)?.state
    )
      return true;

    if (
      page.enabled !== latest.page.enabled ||
      page.path !== latest.page.path ||
      page.title !== latest.page.title
    )
      return true;
    if (update)
      return (
        !item ||
        JSON.stringify(item) !==
          JSON.stringify(latest.incidents.find((i) => i.id === id)) ||
        original?.name !==
          scopes(latest.services).find((o) => o.value === affected(item))?.name
      );
    return (
      !!scope.value &&
      !scopes(latest.services).some(
        (o) => o.value === scope.value && o.name === scope.name,
      )
    );
  }
  const stale = changed(data);
  const canWrite = !update || (item && !item.automatic);
  const readOnly = update && !!item?.automatic;
  return (
    <div className="detail-view">
      <a className="link-inline" href="#status">
        ← Back to timeline
      </a>
      <Heading
        title={update ? 'Update incident' : 'New incident'}
        description={data.page.title + ' · ' + data.page.path}
      />
      {restored && (
        <p role="status">Draft restored from this workspace session.</p>
      )}
      <div className="composer-columns">
        <ActionForm
          disabled={stale || !!error}
          label={
            !canWrite
              ? null
              : !page.enabled
                ? 'Save to draft page'
                : update
                  ? 'Publish update'
                  : 'Publish incident'
          }
          close={timeline}
          cancelLabel={dirty ? 'Keep draft for this session' : undefined}
          submit={async () => {
            if (!canWrite || stale || error)
              throw new Error(
                'Review the current selection before publishing.',
              );
            const controller = new AbortController();
            request.current = controller;
            const latest = await load(controller.signal);
            if (controller.signal.aborted) return;
            if (changed(latest)) {
              refresh();
              throw new Error(
                'The selection or audience changed. Review it before publishing.',
              );
            }
            let savedId = item?.id;
            if (item)
              await api('/incidents/' + item.id + '/updates', 'POST', {
                state,
                message,
              });
            else {
              const [kind, target] = scope.value.split(':');
              const saved = await api<{ id: string }>('/incidents', 'POST', {
                title,
                impact,
                state,
                message,
                published: true,
                componentId: kind === 'component' ? target : undefined,
                monitorId: kind === 'monitor' ? target : undefined,
              });
              savedId = saved.id;
            }
            completed.current = true;
            drafts.delete(key);
            let warning = '';
            if (component && manual && manual !== component.state) {
              try {
                await api('/status-page/components/' + component.id, 'PATCH', {
                  state: manual,
                });
              } catch {
                warning =
                  'Post saved. Check the status of ' +
                  component.name +
                  ' and use Edit to update it separately.';
              }
            }
            if (!controller.signal.aborted) done(savedId ?? '', warning);
          }}
        >
          <div className="card card-body compose-fields">
            <nav aria-label="Post type">
              <a
                aria-current={!update ? 'page' : undefined}
                href="#status?post=new"
              >
                New incident
              </a>
              <a
                aria-current={update ? 'page' : undefined}
                href="#status?post=update"
              >
                Update incident
              </a>
            </nav>
            {error && (
              <p role="alert">
                {error}{' '}
                <button type="button" onClick={refresh}>
                  Retry
                </button>
              </p>
            )}
            {update ? (
              !readOnly && (
                <label>
                  Incident
                  <select
                    className="console-input"
                    value={current?.id ?? ''}
                    onChange={(e) =>
                      (location.hash =
                        'status?post=update&incident=' +
                        encodeURIComponent(e.target.value))
                    }
                  >
                    <option value="" disabled>
                      {id ? 'Incident unavailable' : 'Choose incident'}
                    </option>
                    {data.incidents
                      .filter((i) => !i.automatic)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.title}
                        </option>
                      ))}
                  </select>
                </label>
              )
            ) : (
              <>
                <label>
                  Title
                  <Input
                    name="title"
                    required
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <label>
                  Affected service
                  <select
                    required
                    className="console-input"
                    name="affected"
                    value={scope.value}
                    onChange={(e) => {
                      const next = options.find(
                        (o) => o.value === e.target.value,
                      );
                      if (next) {
                        setScope(next);
                        setManual('');
                      }
                    }}
                  >
                    <option disabled value="">
                      Choose scope
                    </option>
                    {scope.value && !selected && (
                      <option value={scope.value} disabled>
                        {scope.name} · unavailable
                      </option>
                    )}
                    {options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {scopeLabel(o)}
                      </option>
                    ))}
                  </select>
                </label>
                {scope.value === 'page' && (
                  <small>
                    Page-wide incidents appear above services. Individual checks
                    can still pass.
                  </small>
                )}
              </>
            )}
            {component && canWrite && (
              <label>
                Manual service status after this post
                <select
                  className="console-input"
                  name="manual"
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                >
                  <option value="">
                    Keep · {stateNames[component.state] ?? component.state}
                  </option>
                  {['operational', 'degraded', 'down', 'maintenance']
                    .filter((v) => v !== component.state)
                    .map((v) => (
                      <option key={v} value={v}>
                        {stateNames[v]}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {item && (
              <p>
                {name} · {severity} impact
              </p>
            )}
            {stale && (!update || id) && (
              <p role="alert">
                The selection or audience changed. Review before publishing.
                {(update ? current : selected) && (
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={() => {
                      setPage(data.page);
                      setItem(current);
                      setState(current?.state ?? state);
                      if (selected) setScope(selected);
                      setOriginal(
                        options.find(
                          (o) => current && o.value === affected(current),
                        ),
                      );
                    }}
                  >
                    Review latest
                  </button>
                )}
              </p>
            )}
            {readOnly && (
              <p>
                Monitoring updates this incident automatically. A passing check
                resolves it.
              </p>
            )}
            {update && !id && !data.incidents.some((i) => !i.automatic) && (
              <p>
                No editable incidents. Open an automatic incident on the
                timeline to see its updates.
              </p>
            )}
            {canWrite && (
              <>
                <div className={update ? '' : 'two-fields'}>
                  {!update && (
                    <label>
                      Impact on customers
                      <select
                        className="console-input"
                        name="impact"
                        required
                        value={impact}
                        onChange={(e) => setImpact(e.target.value)}
                      >
                        <option value="" disabled>
                          Choose impact
                        </option>
                        {impacts.map((i) => (
                          <option key={i} value={i}>
                            {i.charAt(0).toUpperCase() + i.slice(1)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Investigation progress
                    <select
                      className="console-input"
                      name="state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    >
                      {states.map((s) => (
                        <option key={s} value={s}>
                          {stateNames[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  <span className="history-heading">
                    Message <small>{message.length} / 1500</small>
                  </span>
                  <Textarea
                    ref={field}
                    name="message"
                    rows={5}
                    required
                    maxLength={1500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </label>
                <small className="post-audience">{audience}</small>
                {dirty && (
                  <div className="actions">
                    <button
                      type="button"
                      className="button quiet compact"
                      onClick={() => {
                        completed.current = true;
                        drafts.delete(key);
                        timeline();
                      }}
                    >
                      Discard draft
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="button secondary hidden below-1050px:inline-flex"
                  onClick={() => {
                    preview.current?.focus();
                    preview.current?.scrollIntoView();
                  }}
                >
                  Preview
                </button>
              </>
            )}
          </div>
        </ActionForm>
        <div className="monitor-side">
          {canWrite && (
            <section
              className="card [&_p]:whitespace-pre-wrap"
              tabIndex={-1}
              ref={preview}
            >
              <div className="table-header">
                <h2 className="card-title">Preview</h2>
                <small>{data.page.enabled ? 'Status page' : 'Draft'}</small>
              </div>
              <div className="card-body [&>:is(small,strong)]:block [&>:is(small,strong)]:[overflow-wrap:anywhere] [&>small+strong]:mt-2">
                <small>{data.page.title}</small>
                {severity && source && <strong>{headline}</strong>}
                {service && (
                  <p>
                    {component ? 'Manual status' : 'Measured status'} ·{' '}
                    {stateNames[manual || service.state] ?? service.state}.{' '}
                    {component
                      ? ''
                      : 'An incident does not change the check result.'}
                  </p>
                )}
                <article className="grid gap-[.9rem] mt-3.5 p-4 bg-background border border-line border-l-3 border-l-(--console-purple)">
                  <div className="actions">
                    <Pill state={state} />
                    {severity && (
                      <Pill state={severity}>
                        {severity.charAt(0).toUpperCase() + severity.slice(1)}
                      </Pill>
                    )}
                  </div>
                  <h3>{item?.title || title || 'Incident title'}</h3>
                  <small>{name}</small>
                  <p>{message || 'Your message will appear here.'}</p>
                </article>
                <button
                  type="button"
                  className="button quiet hidden below-1050px:inline-flex"
                  onClick={() => field.current?.focus()}
                >
                  Back to message
                </button>
              </div>
            </section>
          )}
          {item && (
            <section className="card card-body">
              <div className="history-heading">
                <h2 className="card-title">Previous updates</h2>
                <DiagnosticCopy report={incidentReport(item)} />
              </div>
              <ol className="grid gap-2.5 list-none p-0 m-[0_0_1rem] [&_li]:border-b [&_li]:border-b-line [&_li]:pb-2.5 [&_p]:mt-1 [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere]">
                {item.updates.map((u, i) => (
                  <li key={i}>
                    <strong>{stateNames[u.state] ?? u.state}</strong>{' '}
                    <small>{time(u.time)}</small>
                    <p>{u.message}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
