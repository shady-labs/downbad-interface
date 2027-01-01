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
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Switch } from '../../../ui/shadcn/switch.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import { Badge } from '../../../ui/shadcn/badge.tsx';
import { RadioGroup, RadioGroupItem } from '../../../ui/shadcn/radio-group.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

// Form groups read as a label over their choices, with no box around them.
const choiceGroup =
  'grid min-w-0 gap-2 border-0 p-0 m-0 [&>legend]:mb-2 [&>legend]:p-0 [&>legend]:text-sm [&>legend]:font-semibold';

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

  // A server with no widget yet has nothing to list: open straight into the
  // form, and let Cancel close the dialog instead of showing an empty list.
  const firstWidget =
    editing.kind === 'list' && data !== null && !widgets.length && !notice;
  const view: Editing = firstWidget ? { kind: 'new' } : editing;
  if (view.kind === 'new' || view.kind === 'edit') {
    const existing = view.kind === 'edit' ? view.widget : null;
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
          cancel={() => (widgets.length ? edit({ kind: 'list' }) : close())}
          cancelLabel={widgets.length ? 'Back' : 'Cancel'}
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
          danger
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
      {notice && (
        <Alert role="status">
          <AlertDescription className="text-text">{notice}</AlertDescription>
        </Alert>
      )}
      {!data ? (
        error ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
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
                  className="grid gap-[.4rem] p-3 rounded-md bg-background min-w-0 [overflow-wrap:anywhere]"
                >
                  <strong className="flex flex-wrap items-center gap-2">
                    {widget.name}
                    {!widget.enabled && <Badge variant="outline">Off</Badge>}
                  </strong>
                  <small className="text-muted">
                    {widget.metrics.map((m) => widgetMetricNames[m]).join(', ')}
                    {widget.specs && ' + specs'} · {widget.range} ·{' '}
                    {widget.anySite ? (
                      'Any site'
                    ) : widget.origins.length ? (
                      widget.origins.join(', ')
                    ) : (
                      // The widget shows nowhere until a site is added.
                      <span className="text-attention">
                        No sites allowed yet
                      </span>
                    )}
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
                      variant="tertiary"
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
        <Alert variant="info" role="status">
          <AlertDescription className="text-text">
            Demo widget: this code shows how embedding works. Nothing was
            published.
          </AlertDescription>
        </Alert>
      )}
      {!widget.enabled && (
        <Alert variant="attention" role="status">
          <AlertDescription className="text-text">
            This widget is off. Sites show “Widget unavailable” until you turn
            it on.
          </AlertDescription>
        </Alert>
      )}
      <fieldset className={choiceGroup + ' mb-3'}>
        <legend>Theme</legend>
        <RadioGroup
          name="embed-theme"
          value={theme}
          onValueChange={(value) =>
            setTheme(value === 'light' ? 'light' : 'graphite')
          }
          className="flex flex-wrap gap-3"
        >
          {(['graphite', 'light'] as const).map((value) => (
            <Label key={value}>
              <RadioGroupItem value={value} />
              {value === 'graphite' ? 'Night' : 'Light'}
            </Label>
          ))}
        </RadioGroup>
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
  cancelLabel,
  submit,
}: {
  server: Server;
  initial: WidgetSettings;
  existing: boolean;
  label: string;
  cancel(): void;
  cancelLabel: string;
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
      cancelLabel={cancelLabel}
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
      <Label className="grid">
        Name shown on the widget
        <Input
          required
          maxLength={widgetNameLimit}
          value={settings.name}
          data-initial-focus
          onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
        />
      </Label>
      <fieldset className={choiceGroup}>
        <legend>Readings</legend>
        {widgetMetrics.map((metric) => (
          <Label key={metric}>
            <Checkbox
              checked={settings.metrics.includes(metric)}
              onCheckedChange={() => toggle(metric)}
            />
            {widgetMetricNames[metric]}
          </Label>
        ))}
        <Label>
          <Checkbox
            checked={settings.specs}
            onCheckedChange={(checked) =>
              update((s) => ({ ...s, specs: checked === true }))
            }
          />
          Machine specs · OS, CPU type, cores, total memory and disk
        </Label>
      </fieldset>
      <fieldset className={choiceGroup}>
        <legend>Time range</legend>
        <RadioGroup
          name="range"
          value={settings.range}
          onValueChange={(value) => {
            const range = widgetRanges.find((r: WidgetRange) => r === value);
            if (range) update((s) => ({ ...s, range }));
          }}
          className="flex flex-wrap gap-3"
        >
          {widgetRanges.map((range: WidgetRange) => (
            <Label key={range}>
              <RadioGroupItem value={range} />
              {range === '7d' ? '7 days' : range}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      <fieldset className={choiceGroup}>
        <legend>Where it can appear</legend>
        <RadioGroup
          name="where"
          value={settings.anySite ? 'any' : 'mine'}
          onValueChange={(value) =>
            update((s) => ({ ...s, anySite: value === 'any' }))
          }
          className="gap-2"
        >
          <Label>
            <RadioGroupItem value="mine" />
            Only my sites
          </Label>
          <Label>
            <RadioGroupItem value="any" />
            Any site · anyone could copy your embed code
          </Label>
        </RadioGroup>
        {!settings.anySite && (
          <Label className="grid">
            Sites, one per line
            <Textarea
              rows={3}
              value={sites}
              placeholder="https://example.com"
              onChange={(e) => setSites(e.target.value)}
            />
          </Label>
        )}
      </fieldset>
      {existing && (
        <Label>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) =>
              update((s) => ({ ...s, enabled: checked }))
            }
          />
          On · turn off to show “Widget unavailable” everywhere
        </Label>
      )}
      <p className="mb-2 text-sm font-semibold">
        Preview from the latest reports
      </p>
      <div className="max-w-[420px] mb-3">
        <WidgetCard snapshot={preview} linkOut={false} />
      </div>
    </ActionForm>
  );
}
