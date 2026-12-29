import type {
  EmailRecipient,
  EmailRule,
  Webhook,
} from '../../../shared/contracts.ts';

export const emailAlertsPath = '/email-alerts';

export function emailRule(
  form: FormData,
  source: EmailRule['source'],
  targetId: string,
  recipients: EmailRecipient[],
) {
  const server = source === 'servers';
  const number = (key: string, max: number) => {
    const raw = String(form.get(key) ?? '');
    if (!/^\d+$/.test(raw) || Number(raw) > max)
      throw new Error('Check your thresholds and timing.');
    return Number(raw);
  };
  const recipientIds = form.getAll('recipient').map(String);
  if (
    !recipientIds.length ||
    recipientIds.some(
      (id) =>
        !recipients.some((r) => r.id === id && r.verified && !r.stoppedAt),
    )
  )
    throw new Error('Choose at least one verified recipient.');
  const settings = {
    offline: server && form.has('offline'),
    cpu: server ? number('cpu', 100) : 0,
    memory: server ? number('memory', 100) : 0,
    disk: server ? number('disk', 100) : 0,
    containers: server && form.has('containers'),
    checks: server && form.has('checks'),
    recovery: form.has('recovery'),
    sustain: server ? number('sustain', 60) : 0,
    cooldown: number('cooldown', 1440),
  };
  if (
    server &&
    !(
      settings.offline ||
      settings.cpu ||
      settings.memory ||
      settings.disk ||
      settings.checks ||
      settings.containers
    )
  )
    throw new Error('Select at least one problem to watch.');
  return {
    source,
    targetId,
    name: String(form.get('name') ?? '').trim(),
    recipientIds,
    settings,
  };
}

export function emailSummary({ source, settings: s }: EmailRule) {
  const resources = [
    s.cpu && 'CPU ≥ ' + s.cpu + '%',
    s.memory && 'Memory ≥ ' + s.memory + '%',
    s.disk && 'Disk ≥ ' + s.disk + '%',
  ].filter(Boolean);
  const events =
    source === 'monitors'
      ? ['Outage']
      : [
          s.offline && 'Offline',
          ...resources,
          resources.length && s.sustain && s.sustain + ' min sustained',
          s.checks && 'Private checks',
          s.containers && 'Containers',
        ];
  return [
    ...events,
    s.recovery && 'Recovery',
    s.cooldown && s.cooldown + ' min cooldown',
  ]
    .filter(Boolean)
    .join(' · ');
}

type Kind = EmailRule['source'];
export type Source = { source: Kind; id: string };
export type SavedRule = {
  channel: 'email' | 'webhook';
  id?: string;
  text: string;
};
export type Editor = {
  channel?: 'email' | 'webhook';
  initial?: Source;
  previous?: Webhook | EmailRule;
};
