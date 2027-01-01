import { sourceName } from '../alerts/alertIdentity.ts';
import { ReviewHistory } from './ReviewHistory.tsx';
import { useCallback, useState } from 'react';
import type {
  List,
  Monitor,
  Service,
  Page,
  Theme,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { ActionForm } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading, Pill } from '../../../ui/feedback.tsx';
import { stateNames } from '../../../shared/statusSummary.ts';
import { time } from '../../../shared/time.ts';
import {
  affectedService,
  serviceIncident,
  summary,
} from '../../../shared/statusSummary.ts';
import { Dropdown, Option } from '../../../ui/controls.tsx';
import { useResource } from '../../../shared/useResource.ts';
import type { StatusData } from './PostStatus.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input, Textarea } from '../../../ui/shadcn/input.tsx';

export type StatusAction =
  | { kind: 'component'; item?: Service }
  | { kind: 'preview' | 'settings' | 'unpublish' };
type Props = {
  api: Request;
  data: StatusData;
  demo: boolean;
  mode: StatusAction;
  close(): void;
  done(): void;
  load(signal: AbortSignal): Promise<StatusData>;
  refresh(): void;
  review(): void;
  unpublish(): void;
};

const normalized = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const all = ({ services }: StatusData) => [
  ...services.items,
  ...services.monitors,
];
function content(data: StatusData) {
  const { title, description, theme, path, enabled } = data.page;
  return JSON.stringify([
    title,
    description ?? '',
    theme,
    path,
    enabled,
    all(data).map((i) => [i.id, i.name, i.state, i.freshness]),
    data.incidents,
  ]);
}

function AddService({
  api,
  data,
  mode,
  close,
  done,
  verify,
}: Props & { verify(): Promise<void> }) {
  const current = mode.kind === 'component' ? mode.item : undefined;
  const [manualChoice, setManual] = useState<boolean>();
  const [choice, choose] = useState<Monitor>();
  const [name, setName] = useState(current?.name ?? '');
  const get = useCallback(
    (signal: AbortSignal) =>
      api<List<Monitor>>('/monitors', 'GET', undefined, signal),
    [api],
  );
  const { data: checks, error, refresh } = useResource(get, 0);
  const manual =
    !!current || (manualChoice ?? (!error && checks?.items.length === 0));
  const audience = (
    <p className="post-audience">
      {data.page.enabled
        ? 'Anyone with the link can see saved changes immediately.'
        : 'Only this project can see the draft until it’s published.'}
    </p>
  );
  const existing = all(data);
  const similar = [...data.services.items, ...(checks?.items ?? [])].find(
    (s) =>
      s.id !== (manual ? current : choice)?.id &&
      normalized(s.name) === normalized(manual ? name : (choice?.name ?? '')),
  );
  const duplicate = similar && (
    <label
      key={similar.id + name + choice?.id}
      className="checkbox post-audience"
    >
      <Input type="checkbox" required />A service or monitor named{' '}
      {similar.name} already exists. I want a separate listing.
    </label>
  );
  return (
    <div className="composer-columns">
      <div className="card card-body compose-fields">
        {!current && (
          <div className="actions">
            <Button
              variant="secondary"
              aria-pressed={!manual}
              onClick={() => setManual(false)}
            >
              Use an existing monitor
            </Button>
            <Button
              variant="secondary"
              aria-pressed={manual}
              onClick={() => setManual(true)}
            >
              Set status manually
            </Button>
          </div>
        )}
        {error && (
          <p role="alert">
            Couldn’t check for matching monitors.{' '}
            <button onClick={refresh}>Retry</button>
          </p>
        )}
        {!checks && !error && <Loading inline label="Checking monitors…" />}
        {manual ? (
          <ActionForm
            label={current ? 'Save service' : 'Add manual service'}
            disabled={!checks || !!error}
            close={close}
            submit={async (form) => {
              await verify();
              await api(
                '/status-page/components' + (current ? '/' + current.id : ''),
                current ? 'PATCH' : 'POST',
                Object.fromEntries(form),
              );
              done();
            }}
          >
            <label>
              Name
              <Input
                name="name"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {duplicate}
            <label>
              Status
              <Dropdown
                name="state"
                defaultValue={current?.state ?? 'operational'}
              >
                {['operational', 'degraded', 'down', 'maintenance'].map((v) => (
                  <Option key={v} value={v}>
                    {stateNames[v]}
                  </Option>
                ))}
              </Dropdown>
            </label>
            {audience}
          </ActionForm>
        ) : (
          <>
            {checks?.items.map((m) =>
              existing.some((s) => m.id === s.id) ? (
                <a
                  className="link-inline"
                  key={m.id}
                  href={'#monitors?monitor=' + encodeURIComponent(m.id)}
                >
                  {sourceName(m, checks.items)} · Already listed
                </a>
              ) : (
                <Button
                  key={m.id}
                  variant="secondary"
                  aria-pressed={choice?.id === m.id}
                  onClick={() => choose(m)}
                >
                  {sourceName(m, checks.items)} · {m.type}
                </Button>
              ),
            )}
            {!error && checks?.items.length === 0 && (
              <p>
                No monitors available. Create a monitor or choose manual status.
              </p>
            )}
            {choice && (
              <ActionForm
                key={choice.id}
                label="Add to status page"
                close={close}
                submit={async () => {
                  await verify();
                  const latest = (
                    await get(new AbortController().signal)
                  ).items.find((m) => m.id === choice.id);
                  if (
                    !latest ||
                    latest.name !== choice.name ||
                    latest.target !== choice.target ||
                    latest.region !== choice.region ||
                    latest.type !== choice.type ||
                    latest.published !== choice.published
                  )
                    throw new Error(
                      'The monitor changed. Go back and review the service again.',
                    );
                  await api('/monitors/' + choice.id, 'PATCH', {
                    published: true,
                  });
                  done();
                }}
              >
                <strong>{sourceName(choice, checks?.items ?? [])}</strong>
                {duplicate}
                {audience}
                <label className="checkbox">
                  <Input required type="checkbox" />
                  Share this monitor’s name, status, uptime and incident history
                  on {data.page.title}.
                </label>
              </ActionForm>
            )}
          </>
        )}
      </div>
      <section className="card card-body compose-fields">
        <h2 className="card-title">
          {manual ? 'Manual status' : 'Monitored service'}
        </h2>
        <p>
          {manual
            ? 'You choose and update the status.'
            : 'Check results update the status automatically. Public radar visibility is unchanged.'}
        </p>
      </section>
    </div>
  );
}

export function StatusReview(props: Props) {
  const {
    api,
    data,
    mode,
    load,
    refresh,
    close,
    done,
    demo,
    review,
    unpublish,
  } = props;
  const { incidents } = data;
  const [draft, setDraft] = useState(() => ({
    title: data.page.title,
    description: data.page.description ?? '',
    theme: data.page.theme,
  }));
  const [draftPreview, preview] = useState(false);
  const page = draftPreview ? { ...data.page, ...draft } : data.page;
  const dirty =
    draft.title !== data.page.title ||
    draft.description !== (data.page.description ?? '') ||
    draft.theme !== data.page.theme;
  const components = [...data.services.monitors, ...data.services.items].map(
    (i) =>
      i.freshness === 'stale' && i.state !== 'down'
        ? { ...i, state: 'stale' }
        : i,
  );
  const [initial, setInitial] = useState(() => content(data));
  const [changed, setChanged] = useState(false);
  const stale = changed || initial !== content(data);
  async function verify() {
    const latest = await load(new AbortController().signal);
    if (stale || content(latest) !== initial) {
      setChanged(true);
      refresh();
      throw new Error('The page changed. Review the latest version.');
    }
  }
  async function save(thenReview = false) {
    await verify();
    if (!draft.title.trim()) throw new Error('Enter a page title first.');
    const result = await api<Page>('/status-page', 'PATCH', draft);
    if (!thenReview) {
      done();
      return;
    }
    // Review only the saved version. If it changes again, require a new decision.
    setInitial(
      content({
        ...data,
        page: result?.path ? result : { ...data.page, ...draft },
      }),
    );
    refresh();
    preview(false);
    setReviewSaved(true);
  }
  const [reviewSaved, setReviewSaved] = useState(false);
  const settings = mode.kind === 'settings' && !draftPreview && !reviewSaved;
  const unpublishing = mode.kind === 'unpublish';
  const visibleReview = !settings && mode.kind !== 'component';
  const title =
    mode.kind === 'component'
      ? mode.item
        ? 'Edit service'
        : 'Add service'
      : settings
        ? 'Page settings'
        : unpublishing
          ? 'Unpublish page?'
          : 'Preview status page';
  return (
    <div className="detail-view">
      {draftPreview ? (
        <button className="link-inline" onClick={() => preview(false)}>
          ← Back to settings
        </button>
      ) : (
        <button className="link-inline" onClick={close}>
          ← Back to Status pages
        </button>
      )}
      <Heading title={title} description={page.path} />
      {stale && (
        <section className="card card-body" role="alert">
          <p>The page changed. Review the latest version before continuing.</p>
          {visibleReview && !draftPreview ? (
            <ActionForm
              label="Review latest"
              submit={async () => {
                const latest = await load(new AbortController().signal);
                setInitial(content(latest));
                setChanged(false);
                refresh();
                window.scrollTo(0, 0);
              }}
            >
              <small>Check the audience and history again.</small>
            </ActionForm>
          ) : (
            <Button variant="secondary" onClick={close}>
              Return to Status pages
            </Button>
          )}
        </section>
      )}
      {mode.kind === 'component' ? (
        <AddService {...props} verify={verify} />
      ) : settings ? (
        <section className="card card-body compose-fields">
          <ActionForm
            label="Save settings"
            disabled={stale}
            close={close}
            submit={() => save()}
          >
            <label>
              Page title
              <Input
                name="title"
                required
                maxLength={80}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Description
              <Textarea
                name="description"
                rows={3}
                maxLength={240}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </label>
            <label>
              Public page theme
              <Dropdown
                name="theme"
                value={draft.theme}
                onValueChange={(theme) =>
                  setDraft({ ...draft, theme: theme as Theme })
                }
              >
                <Option value="light">Light</Option>
                <Option value="graphite">Graphite</Option>
              </Dropdown>
            </label>
            <p>
              {page.enabled
                ? 'Saved design changes are public immediately.'
                : 'Saving keeps this page private.'}
            </p>
          </ActionForm>
          <div className="actions">
            <Button
              variant="secondary"
              onClick={() => (dirty ? preview(true) : review())}
            >
              {dirty
                ? 'Preview changes'
                : page.enabled
                  ? 'Preview saved page'
                  : 'Review publication'}
            </Button>
            {page.enabled && !demo && !dirty && (
              <Button variant="ghost" onClick={unpublish}>
                Unpublish
              </Button>
            )}
          </div>
        </section>
      ) : (
        <>
          {draftPreview && (
            <p role="status">Unsaved preview · Only visible here.</p>
          )}
          <section
            className="card card-body compose-fields status-review"
            data-theme={page.theme}
          >
            <h2>{page.title}</h2>
            <p>{page.description}</p>
            <h3>{summary({ components, incidents })[1]}</h3>
            {components.map((item) => (
              <div key={item.id} className="history-heading">
                <strong>{item.name}</strong>
                {serviceIncident(item, incidents) && (
                  <span>
                    Reported · {serviceIncident(item, incidents)?.title}
                  </span>
                )}
                <Pill state={item.state} />
              </div>
            ))}
            {!!data.services.monitors.length && !unpublishing && (
              <ReviewHistory
                api={api}
                monitors={data.services.monitors}
                demo={demo}
              />
            )}
            <h3>Incident history</h3>
            {incidents.length === 0 && <p>No incidents yet.</p>}
            {incidents.map((item) => (
              <article key={item.id}>
                <div className="history-heading">
                  <strong>{item.title}</strong>
                  <Pill state={item.state} />
                </div>
                <small>
                  {components.find((s) => s.id === affectedService(item))
                    ?.name ?? 'Page-wide'}
                </small>
                <ol className="grid gap-2.5 list-none p-0 m-[0_0_1rem] [&_li]:border-b [&_li]:border-b-line [&_li]:pb-2.5 [&_p]:mt-1 [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere]">
                  {[...item.updates]
                    .sort((a, b) => b.time - a.time)
                    .map((u, i) => (
                      <li key={i}>
                        <small>
                          {time(u.time)} · {stateNames[u.state]}
                        </small>
                        <p>{u.message}</p>
                      </li>
                    ))}
                </ol>
              </article>
            ))}
          </section>
          {draftPreview && !page.enabled && !stale && (
            <section className="card card-body">
              <ActionForm
                label="Save and review"
                submit={() => save(true)}
                close={() => preview(false)}
              >
                <p>
                  This saves a private draft. Publishing requires another
                  confirmation.
                </p>
              </ActionForm>
            </section>
          )}
          {!draftPreview &&
            !stale &&
            !demo &&
            (!page.enabled || unpublishing) && (
              <section className="card card-body">
                <ActionForm
                  label={unpublishing ? 'Unpublish page' : 'Publish page'}
                  close={close}
                  submit={async () => {
                    await verify();
                    await api('/status-page', 'PATCH', {
                      enabled: !unpublishing,
                    });
                    done();
                  }}
                >
                  {unpublishing ? (
                    <p>
                      The public page will become unavailable. Monitoring and
                      radar continue.
                    </p>
                  ) : (
                    <label className="checkbox">
                      <Input type="checkbox" required />
                      Anyone with the link can see these services, their uptime
                      and all included incident updates. I reviewed the audience
                      and history.
                    </label>
                  )}
                </ActionForm>
              </section>
            )}
        </>
      )}
    </div>
  );
}
