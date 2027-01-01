type TrialSummary = {
  startedAt: number;
  endsAt: number;
  expected: number;
  attempted: number;
  succeeded: number;
  failed: number;
  missing: number;
  latencyMs: { min: number; median: number; max: number } | null;
  reservedKiB: number | null;
};
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
function parseSummary(value: unknown): TrialSummary | null {
  if (value === undefined || value === null) return null;
  if (
    !value ||
    typeof value !== 'object' ||
    !(
      'startedAt' in value &&
      count(value.startedAt) &&
      'endsAt' in value &&
      count(value.endsAt) &&
      value.endsAt > value.startedAt &&
      value.endsAt < 1e11 &&
      'expected' in value &&
      count(value.expected) &&
      'attempted' in value &&
      count(value.attempted) &&
      'succeeded' in value &&
      count(value.succeeded) &&
      'failed' in value &&
      count(value.failed) &&
      'missing' in value &&
      count(value.missing)
    )
  )
    throw new Error('Invalid trial');
  const latency = 'latencyMs' in value ? value.latencyMs : null;
  const latencyMs =
    latency &&
    typeof latency === 'object' &&
    'min' in latency &&
    count(latency.min) &&
    'median' in latency &&
    typeof latency.median === 'number' &&
    'max' in latency &&
    count(latency.max) &&
    latency.min <= latency.median &&
    latency.median <= latency.max
      ? { min: latency.min, median: latency.median, max: latency.max }
      : null;
  return {
    startedAt: value.startedAt,
    endsAt: value.endsAt,
    expected: value.expected,
    attempted: value.attempted,
    succeeded: value.succeeded,
    failed: value.failed,
    missing: value.missing,
    latencyMs,
    reservedKiB:
      'reservedKiB' in value && count(value.reservedKiB)
        ? value.reservedKiB
        : null,
  };
}

const states = [
  'connecting',
  'pending',
  'running',
  'paused',
  'expired',
  'declined',
  'trial',
  'awaiting-review',
  'retest',
  'approved',
] as const;
export type Application = {
  id: string;
  state: (typeof states)[number];
  checks: number;
  ongoing: boolean;
  paused: boolean;
  wantsOngoing: boolean;
  trialSummary: TrialSummary | null;
};
function application(value: unknown): Application {
  if (
    value &&
    typeof value === 'object' &&
    'id' in value &&
    typeof value.id === 'string' &&
    /^[a-zA-Z0-9_-]{1,64}$/.test(value.id) &&
    'checks' in value &&
    count(value.checks) &&
    'state' in value
  ) {
    const state = states.find((s) => s === value.state);
    const trialSummary = parseSummary(
      'trialSummary' in value ? value.trialSummary : null,
    );
    if (state && (state !== 'awaiting-review' || trialSummary))
      return {
        id: value.id,
        state,
        checks: value.checks,
        paused:
          state === 'paused' || ('paused' in value && value.paused === true),
        ongoing: 'ongoing' in value && value.ongoing === true,
        wantsOngoing: 'wantsOngoing' in value && value.wantsOngoing === true,
        trialSummary,
      };
  }
  throw new Error('Invalid application');
}
export function applications(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('probes' in value) ||
    !Array.isArray(value.probes)
  )
    throw new Error('Invalid applications');
  return { probes: value.probes.map(application) };
}
