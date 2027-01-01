import { useCallback, useMemo, useState } from 'react';
import type {
  List,
  Server,
  ServerWidget,
  WidgetMetric,
  WidgetRange,
  WidgetSettings,
} from '../../../shared/contracts.ts';
import { HttpError, type Request } from '../../../shared/http.ts';
import { shareOrigin } from '../../../shared/brand.ts';
import { useResource } from '../../../shared/useResource.ts';
import {
  embedCode,
  normalizeOrigin,
  previewSnapshot,
  widgetMetricNames,
  widgetMetrics,
  widgetNameLimit,
  widgetOriginLimit,
  widgetRanges,
} from '../../../shared/widget.ts';
import { ActionForm, CodeSnippet } from '../../../components/forms.tsx';
import { WidgetCard } from '../../../components/WidgetCard.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Input, Textarea } from '../../../ui/shadcn/input.tsx';

type Editing =
  | { kind: 'list' }
  | { kind: 'new' }
  | { kind: 'edit'; widget: ServerWidget }
  | { kind: 'code'; widget: ServerWidget }
  | { kind: 'delete'; widget: ServerWidget };

const fresh = (server: Server): WidgetSettings => ({
  name: server.name.slice(0, widgetNameLimit),
  metrics: ['cpu', 'memory'],
  range: '24h',
  anySite: false,
  origins: [],
  enabled: true,
  specs: false,
});

/**
 * Publish one server's chosen readings for other sites to frame. Each widget
 * has its own public ID; no API key or host detail ever goes into the embed.
 */
export default function Embed({
  api,
  server,
  demo,
  close,
}: {
  api: Request;
  server: Server;
  demo: boolean;
  close(): void;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      api<List<ServerWidget>>('/widgets', 'GET', undefined, signal),
    [api],
  );
  const { data, error, refresh } = useResource(load, 0);
  const [editing, edit] = useState<Editing>({ kind: 'list' });
  const [notice, setNotice] = useState('');
  const widgets = data?.items.filter((w) => w.serverId === server.id) ?? [];
  const origin = shareOrigin(location.origin);

  async function write<T>(
    path: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: object,
  ) {
    try {
      return await api<T>(path, method, body);
    } catch (failure) {
      if (failure instanceof HttpError && failure.status === 409) {
        refresh();
        throw new HttpError(
          409,
          'This widget changed elsewhere. Close this form and open it again.',
        );
      }
      throw failure;
    }
  }
  function back(message: string) {
    setNotice(message);
    edit({ kind: 'list' });
    refresh();
  }

  if (editing.kind === 'new' || editing.kind === 'edit') {
    const existing = editing.kind === 'edit' ? editing.widget : null;
    return (
      <Dialog
        title={existing ? 'Edit ' + existing.name : 'New widget'}
        close={close}
      >
        <WidgetForm
          server={server}
          initial={existing ?? fresh(server)}
          existing={existing !== null}
          label={existing ? 'Save widget' : 'Create widget'}
          cancel={() => edit({ kind: 'list' })}
          submit={async (settings) => {
            if (existing) {
              await write<ServerWidget>('/widgets/' + existing.id, 'PATCH', {
                version: existing.version,
                ...settings,
              });
              back(settings.name + ' saved.');
            } else {
              const created = await write<ServerWidget>('/widgets', 'POST', {
                serverId: server.id,
                ...settings,
              });
              setNotice('');
              refresh();
              edit({ kind: 'code', widget: created });
            }
          }}
        />
      </Dialog>
    );
  }

  if (editing.kind === 'code')
    return (
      <Dialog title={'Embed ' + editing.widget.name} close={close}>
        <EmbedCode origin={origin} widget={editing.widget} demo={demo} />
        <div className="actions end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => edit({ kind: 'list' })}
          >
            All widgets
          </Button>
        </div>
      </Dialog>
    );

  if (editing.kind === 'delete') {
    const { widget } = editing;
    return (
      <Dialog title={'Delete ' + widget.name + '?'} close={close}>
        <ActionForm
          label="Delete widget"
          close={() => edit({ kind: 'list' })}
          submit={async () => {
            await write('/widgets/' + widget.id, 'DELETE');
            back(widget.name + ' deleted.');
          }}
        >
          <p>
            Every site that embeds it shows “Widget unavailable” from its next
            refresh. The embed code stops working for good; a new widget gets a
            new code.
          </p>
        </ActionForm>
      </Dialog>
    );
  }

  return (
    <Dialog title={'Embed ' + server.name} close={close}>
      <p>
        Show this server’s readings on your own website. Anyone who can see that
        page can see the readings you choose, but never the host name, IP
        address or any other server.
      </p>
      {notice && <p role="status">{notice}</p>}
      {!data ? (
        error ? (
          <p role="alert">{error}</p>
        ) : (
          <Loading inline label="Loading widgets…" />
        )
      ) : (
        <>
          {widgets.length > 0 && (
            <ul className="grid gap-2 p-0 m-[0_0_1rem] list-none">
              {widgets.map((widget) => (
                <li
                  key={widget.id}
                  className="grid gap-[.4rem] p-3 border border-line min-w-0 [overflow-wrap:anywhere]"
                >
                  <strong>
                    {widget.name}
                    {!widget.enabled && ' · Off'}
                  </strong>
                  <small className="text-muted">
                    {widget.metrics.map((m) => widgetMetricNames[m]).join(', ')}
                    {widget.specs && ' + specs'} · {widget.range} ·{' '}
                    {widget.anySite
                      ? 'Any site'
                      : widget.origins.length
                        ? widget.origins.join(', ')
                        : 'No sites allowed yet'}
                  </small>
                  <div className="actions">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => edit({ kind: 'code', widget })}
                    >
                      Embed code
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => edit({ kind: 'edit', widget })}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => edit({ kind: 'delete', widget })}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="actions end">
            <Button
              type="button"
              variant="primary"
              data-initial-focus
              onClick={() => {
                setNotice('');
                edit({ kind: 'new' });
              }}
            >
              New widget
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

function EmbedCode({
  origin,
  widget,
  demo,
}: {
  origin: string;
  widget: ServerWidget;
  demo: boolean;
}) {
  const [theme, setTheme] = useState<'graphite' | 'light'>('graphite');
  return (
    <>
      {demo && (
        <p className="hint" role="status">
          Demo widget: this code shows how embedding works. Nothing was
          published.
        </p>
      )}
      {!widget.enabled && (
        <p role="status">
          This widget is off. Sites show “Widget unavailable” until you turn it
          on.
        </p>
      )}
      <fieldset className="flex flex-wrap gap-3 border-0 p-0 m-[0_0_.6rem]">
        <legend className="mb-[.4rem]">Theme</legend>
        {(['graphite', 'light'] as const).map((value) => (
          <label key={value} className="flex gap-2 items-center">
            <input
              type="radio"
              name="embed-theme"
              checked={theme === value}
              onChange={() => setTheme(value)}
            />
            {value === 'graphite' ? 'Graphite' : 'Light'}
          </label>
        ))}
      </fieldset>
      <p>Paste this where the widget should appear on your site:</p>
      <CodeSnippet code={embedCode(origin, widget.id, widget, theme)} />
      <p className="hint">
        {widget.anySite
          ? 'Any website may show it.'
          : widget.origins.length
            ? 'Only ' +
              widget.origins.join(', ') +
              ' may show it. Browsers block it everywhere else.'
            : 'No site may show it yet. Edit the widget to add your site.'}{' '}
        <a href="/docs#widgets" target="_blank" rel="noreferrer">
          Widget guide ↗
        </a>
      </p>
    </>
  );
}

function WidgetForm({
  server,
  initial,
  existing,
  label,
  cancel,
  submit,
}: {
  server: Server;
  initial: WidgetSettings;
  existing: boolean;
  label: string;
  cancel(): void;
  submit(settings: WidgetSettings): Promise<void>;
}) {
  const [settings, update] = useState<WidgetSettings>(() => ({
    name: initial.name,
    metrics: initial.metrics,
    range: initial.range,
    anySite: initial.anySite,
    origins: initial.origins,
    enabled: initial.enabled,
    specs: initial.specs,
  }));
  const [sites, setSites] = useState(initial.origins.join('\n'));
  const parsed = useMemo(() => {
    const lines = sites
      .split(/[\s,]+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const origins = lines.map(normalizeOrigin);
    return {
      origins: [...new Set(origins.filter((o): o is string => o !== null))],
      invalid: lines.filter((_, i) => origins[i] === null),
    };
  }, [sites]);
  const next = { ...settings, origins: parsed.origins };
  // Built from the reports already on screen; the preview publishes nothing.
  const preview = previewSnapshot(next, server.history, Date.now());
  const toggle = (metric: WidgetMetric) =>
    update((s) => ({
      ...s,
      metrics: s.metrics.includes(metric)
        ? s.metrics.filter((m) => m !== metric)
        : widgetMetrics.filter((m) => m === metric || s.metrics.includes(m)),
    }));
  return (
    <ActionForm
      label={label}
      close={cancel}
      cancelLabel="Back"
      submit={async () => {
        if (!next.name.trim()) throw new Error('Enter a widget name.');
        if (!next.metrics.length)
          throw new Error('Choose at least one reading.');
        if (parsed.invalid.length)
          throw new Error(
            'Check these sites: ' +
              parsed.invalid.join(', ') +
              '. Use an address like https://example.com.',
          );
        if (next.origins.length > widgetOriginLimit)
          throw new Error('Allow up to ' + widgetOriginLimit + ' sites.');
        await submit({ ...next, name: next.name.trim() });
      }}
    >
      <label>
        Name shown on the widget
        <Input
          required
          maxLength={widgetNameLimit}
          value={settings.name}
          data-initial-focus
          onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
        />
      </label>
      <fieldset className="grid gap-2 min-w-0 p-3 border border-line">
        <legend>Readings</legend>
        {widgetMetrics.map((metric) => (
          <label key={metric} className="checkbox">
            <Input
              type="checkbox"
              checked={settings.metrics.includes(metric)}
              onChange={() => toggle(metric)}
            />
            {widgetMetricNames[metric]}
          </label>
        ))}
        <label className="checkbox">
          <Input
            type="checkbox"
            checked={settings.specs}
            onChange={(e) => update((s) => ({ ...s, specs: e.target.checked }))}
          />
          Machine specs · OS, CPU type, cores, total memory and disk
        </label>
      </fieldset>
      <fieldset className="flex flex-wrap gap-3 min-w-0 p-3 border border-line">
        <legend>Time range</legend>
        {widgetRanges.map((range: WidgetRange) => (
          <label key={range} className="flex gap-2 items-center">
            <input
              type="radio"
              name="range"
              checked={settings.range === range}
              onChange={() => update((s) => ({ ...s, range }))}
            />
            {range === '7d' ? '7 days' : range}
          </label>
        ))}
      </fieldset>
      <fieldset className="grid gap-2 min-w-0 p-3 border border-line">
        <legend>Where it can appear</legend>
        <label className="flex gap-2 items-center">
          <input
            type="radio"
            name="where"
            checked={!settings.anySite}
            onChange={() => update((s) => ({ ...s, anySite: false }))}
          />
          Only my sites
        </label>
        <label className="flex gap-2 items-center">
          <input
            type="radio"
            name="where"
            checked={settings.anySite}
            onChange={() => update((s) => ({ ...s, anySite: true }))}
          />
          Any site · anyone could copy your embed code
        </label>
        {!settings.anySite && (
          <label>
            Sites, one per line
            <Textarea
              rows={3}
              value={sites}
              placeholder="https://example.com"
              onChange={(e) => setSites(e.target.value)}
            />
          </label>
        )}
      </fieldset>
      {existing && (
        <label className="checkbox">
          <Input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) =>
              update((s) => ({ ...s, enabled: e.target.checked }))
            }
          />
          On · turn off to show “Widget unavailable” everywhere
        </label>
      )}
      <p className="mb-[.4rem]">Preview from the latest reports</p>
      <div className="max-w-[420px] mb-3">
        <WidgetCard snapshot={preview} linkOut={false} />
      </div>
    </ActionForm>
  );
}
