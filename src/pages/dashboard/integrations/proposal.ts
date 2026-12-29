import type {
  AssistantPlan,
  Monitor,
  Webhook,
} from '../../../shared/contracts.ts';

const threshold = (value: string) => (value === '0' ? 'Off' : value + ' ms');
const enabled = (value: string) => (value === 'true' ? 'Enabled' : 'Disabled');

export function describeChange(
  plan: AssistantPlan,
  data: { monitors: Monitor[]; hooks: Webhook[] } | null = null,
) {
  const { action, target, before, after } = plan;
  if (action === 'monitor.slowMs') {
    const name = data?.monitors.find((m) => m.id === target)?.name ?? null;
    return {
      name,
      title: 'Slow response threshold',
      before: threshold(before),
      after: threshold(after),
      effect:
        after === '0'
          ? 'Successful checks will no longer trigger a slow warning.'
          : 'Successful checks taking ' +
            threshold(after) +
            ' or longer will count as degraded.',
    };
  }
  if (action === 'alert.enabled') {
    const name = data?.hooks.find((h) => h.id === target)?.name ?? null;
    return {
      name,
      title: 'Webhook notifications',
      before: enabled(before),
      after: enabled(after),
      effect:
        after === 'true'
          ? 'Matching events will be sent to this webhook.'
          : 'New events will stop going to this webhook.',
    };
  }
  if (action === 'status.theme' && target === 'status-page')
    return {
      name: 'Workspace status page',
      title: 'Status page theme',
      before,
      after,
      effect: 'Only the page appearance will change.',
    };
  return {
    name: '',
    title: 'Unsupported proposal',
    before: '—',
    after: '—',
    effect: 'Request a new proposal.',
  };
}
