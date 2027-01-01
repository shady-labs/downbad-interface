import { makeRequest } from '../../shared/http.ts';
import { validID } from './pilot.ts';

export const communityPath = '/app/api/community-probes';
export const communityRequest = makeRequest();
export const statusPath = '/community-probes/status';
export const setupPath = '/community-probes/setup';

const states = [
  'connecting',
  'trial',
  'awaiting-review',
  'retest',
  'approved',
  'pending',
  'running',
  'paused',
  'expired',
  'declined',
] as const;

type ProbeState = (typeof states)[number];
export type Probe = {
  id: string;
  state: ProbeState;
  checks: number;
  lastCheck: number;
  lastSuccess: number;
  trialEnds: number;
  ongoing: boolean;
  paused: boolean;
  wantsOngoing: boolean;
};
type CommunityView = {
  applicationsOpen: boolean;
  atCapacity: boolean;
  signedIn: boolean;
  probe: Probe | null;
};

export type Change =
  | { action: 'connect'; locator: string; wantsOngoing: boolean }
  | {
      action:
        'pause' | 'resume' | 'remove' | 'request-ongoing' | 'start-retest';
      id: string;
    };

export function readLocator(fragment: string): string | null {
  const value = fragment.slice(6);
  return fragment.startsWith('#pair=') && validID(value) ? value : null;
}

const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const seconds = (value: unknown): value is number =>
  count(value) && value < 1e11;

export function parseProbe(value: unknown): CommunityView {
  if (
    typeof value === 'object' &&
    value !== null &&
    'state' in value &&
    'applicationsOpen' in value &&
    typeof value.applicationsOpen === 'boolean' &&
    'signedIn' in value &&
    typeof value.signedIn === 'boolean' &&
    (!('atCapacity' in value) || typeof value.atCapacity === 'boolean')
  ) {
    const { applicationsOpen, signedIn } = value;
    const atCapacity = 'atCapacity' in value && value.atCapacity === true;
    if (value.state === 'none')
      return { applicationsOpen, atCapacity, signedIn, probe: null };
    const state = states.find((item) => item === value.state);
    if (
      state &&
      signedIn &&
      'id' in value &&
      typeof value.id === 'string' &&
      /^[A-Za-z0-9_-]{1,64}$/.test(value.id) &&
      'checks' in value &&
      count(value.checks) &&
      'lastCheck' in value &&
      seconds(value.lastCheck) &&
      (!('lastSuccess' in value) || seconds(value.lastSuccess)) &&
      'trialEnds' in value &&
      seconds(value.trialEnds) &&
      (!('ongoing' in value) || typeof value.ongoing === 'boolean') &&
      (!('wantsOngoing' in value) || typeof value.wantsOngoing === 'boolean')
    )
      return {
        applicationsOpen,
        atCapacity,
        signedIn,
        probe: {
          id: value.id,
          state,
          checks: value.checks,
          lastCheck: value.lastCheck,
          lastSuccess:
            'lastSuccess' in value && seconds(value.lastSuccess)
              ? value.lastSuccess
              : 0,
          trialEnds: value.trialEnds,
          paused:
            state === 'paused' || ('paused' in value && value.paused === true),
          ongoing: 'ongoing' in value && value.ongoing === true,
          wantsOngoing: 'wantsOngoing' in value && value.wantsOngoing === true,
        },
      };
  }
  throw new Error('Unexpected probe response.');
}

export async function readProbe(signal: AbortSignal): Promise<CommunityView> {
  return parseProbe(
    await communityRequest(
      communityPath,
      'GET',
      undefined,
      AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    ),
  );
}

export async function changeProbe(change: Change, signal: AbortSignal) {
  return parseProbe(
    await communityRequest(
      communityPath,
      'POST',
      change,
      AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    ),
  );
}

export function hasFreshSuccess(probe: Probe, now: number) {
  return (
    probe.state === 'running' &&
    probe.lastSuccess > 0 &&
    probe.lastSuccess === probe.lastCheck &&
    now >= probe.lastSuccess &&
    now - probe.lastSuccess <= 600
  );
}
