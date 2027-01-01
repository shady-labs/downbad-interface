import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { sourceName } from '../alerts/alertIdentity.ts';
import { ReviewHistory } from './ReviewHistory.tsx';
import { useCallback, useState } from 'react';
import type {
  List,
  Monitor,
  Service,
  Page,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { ActionForm } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { stateNames } from '../../../shared/statusSummary.ts';
import { time } from '../../../shared/time.ts';
import {
  affectedService,
  serviceIncident,
  summary,
} from '../../../shared/statusSummary.ts';
import { useResource } from '../../../shared/useResource.ts';
import type { StatusData } from './PostStatus.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input, NativeSelect, Textarea } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card, CardContent, CardTitle } from '../../../ui/shadcn/card.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';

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
    <Alert>
      <AlertDescription>
        {data.page.enabled
          ? 'Anyone with the link can see saved changes immediately.'
          : 'Only this project can see the draft until it’s published.'}
      </AlertDescription>
    </Alert>
  );
  const existing = all(data);
  const similar = [...data.services.items, ...(checks?.items ?? [])].find(
    (s) =>
      s.id !== (manual ? current : choice)?.id &&
      normalized(s.name) === normalized(manual ? name : (choice?.name ?? '')),
  );
  const duplicate = similar && (
    <Alert variant="attention" key={similar.id + name + choice?.id}>
      <AlertDescription>
        <Label className="font-normal text-text">
          <Checkbox required />
          <span>
            A service or monitor named {similar.name} already exists. I want a
            separate listing.
          </span>
        </Label>
      </AlertDescription>
    </Alert>
  );
  return (
    <div className="composer-columns">
      <Card>
        <CardContent className="compose-fields">
          {!current && (
            <ToggleGroup
              type="single"
              aria-label="Service source"
              value={manual ? 'manual' : 'monitor'}
              onValueChange={(next) => {
                if (next) setManual(next === 'manual');
              }}
            >
              <ToggleGroupItem value="monitor" className="min-h-11">
                Use an existing monitor
              </ToggleGroupItem>
              <ToggleGroupItem value="manual" className="min-h-11">
                Set status manually
              </ToggleGroupItem>
            </ToggleGroup>
          )}
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>
                <p>Couldn’t check for matching monitors.</p>
                <Button size="sm" onClick={refresh}>
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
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
                <NativeSelect
                  name="state"
                  defaultValue={current?.state ?? 'operational'}
                >
                  {['operational', 'degraded', 'down', 'maintenance'].map(
                    (v) => (
                      <option key={v} value={v}>
                        {stateNames[v]}
                      </option>
                    ),
                  )}
                </NativeSelect>
              </label>
              {audience}
            </ActionForm>
          ) : (
            <>
              {checks && (
                <ToggleGroup
                  type="single"
                  aria-label="Monitor"
                  className="w-full flex-col items-stretch"
                  value={choice?.id ?? ''}
                  onValueChange={(id) => {
                    const next = checks.items.find((m) => m.id === id);
                    if (next) choose(next);
                  }}
                >
                  {checks.items
                    .filter((m) => !existing.some((s) => m.id === s.id))
                    .map((m) => (
                      <ToggleGroupItem
                        key={m.id}
                        value={m.id}
                        className="min-h-11 justify-start whitespace-normal text-left"
                      >
                        {sourceName(m, checks.items)} · {m.type}
                      </ToggleGroupItem>
                    ))}
                </ToggleGroup>
              )}
              {checks?.items
                .filter((m) => existing.some((s) => m.id === s.id))
                .map((m) => (
                  <Button
                    key={m.id}
                    asChild
                    variant="ghost"
                    size="sm"
                    className="justify-start whitespace-normal"
                  >
                    <a href={'#monitors?monitor=' + encodeURIComponent(m.id)}>
                      {sourceName(m, checks.items)} · Already listed
                    </a>
                  </Button>
                ))}
              {!error && checks?.items.length === 0 && (
                <p>
                  No monitors available. Create a monitor or choose manual
                  status.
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
                  <Label className="font-normal">
                    <Checkbox required />
                    <span>
                      Share this monitor’s name, status, uptime and incident
                      history on {data.page.title}.
                    </span>
                  </Label>
                </ActionForm>
              )}
            </>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="compose-fields">
          <CardTitle>
            {manual ? 'Manual status' : 'Monitored service'}
          </CardTitle>
          <p>
            {manual
              ? 'You choose and update the status.'
              : 'Check results update the status automatically. Public radar visibility is unchanged.'}
          </p>
        </CardContent>
      </Card>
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
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() => preview(false)}
        >
          ← Back to settings
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={close}
        >
          ← Back to Status pages
        </Button>
      )}
      <Heading title={title} description={page.path} />
      {stale && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>
              The page changed. Review the latest version before continuing.
            </p>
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
          </AlertDescription>
        </Alert>
      )}
      {mode.kind === 'component' ? (
        <AddService {...props} verify={verify} />
      ) : settings ? (
        <Card>
          <CardContent className="compose-fields">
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
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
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
                <NativeSelect
                  name="theme"
                  value={draft.theme}
                  onChange={(e) => {
                    const theme = e.target.value;
                    if (theme === 'light' || theme === 'graphite')
                      setDraft({ ...draft, theme });
                  }}
                >
                  <option value="light">Light</option>
                  <option value="graphite">Night</option>
                </NativeSelect>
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
          </CardContent>
        </Card>
      ) : (
        <>
          {draftPreview && (
            <Alert variant="info" role="status">
              <AlertDescription>
                Unsaved preview · Only visible here.
              </AlertDescription>
            </Alert>
          )}
          <Card className="status-review" data-theme={page.theme}>
            <CardContent className="compose-fields">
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
                  <StatusBadge state={item.state} />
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
                    <StatusBadge state={item.state} />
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
            </CardContent>
          </Card>
          {draftPreview && !page.enabled && !stale && (
            <Card>
              <CardContent>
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
              </CardContent>
            </Card>
          )}
          {!draftPreview &&
            !stale &&
            !demo &&
            (!page.enabled || unpublishing) && (
              <Card>
                <CardContent>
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
                      <Label className="font-normal">
                        <Checkbox required />
                        <span>
                          Anyone with the link can see these services, their
                          uptime and all included incident updates. I reviewed
                          the audience and history.
                        </span>
                      </Label>
                    )}
                  </ActionForm>
                </CardContent>
              </Card>
            )}
        </>
      )}
    </div>
  );
}
