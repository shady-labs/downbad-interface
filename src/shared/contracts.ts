export type Theme = 'light' | 'graphite';
export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface WorkspaceLimits {
  monitorLimit?: number;
  serverLimit?: number;
  hookLimit?: number;
}

export interface Workspace {
  slug: string;
  name: string;
  pilot?: boolean;
  /** Organization slug; absent from APIs before organizations. */
  organization?: string;
}

export type OrganizationRole = 'owner' | 'admin' | 'member';
export interface Organization {
  slug: string;
  name: string;
  role: OrganizationRole;
}

export interface Account {
  user: { name: string; handle?: string };
  workspace: Workspace;
  workspaces: Workspace[];
  /** Organization fields; absent from older APIs and admin visits. */
  organization?: Organization;
  organizations?: Organization[];
  admin?: boolean;
  expires?: number;
}

export interface OrganizationMember {
  name: string;
  handle: string;
  role: OrganizationRole;
  joined: number;
  /** A member's project slugs, shown to owners and admins only. */
  projects?: string[] | null;
}

export type InvitationState = 'pending' | 'expired' | 'accepted' | 'revoked';
export interface OrganizationInvitation {
  id: string;
  email: string;
  role: 'admin' | 'member';
  projects: string[];
  created: number;
  sent: number;
  expires: number;
  state: InvitationState;
  delivery: 'queued' | 'accepted' | 'failed' | 'cancelled' | 'unavailable';
}

export type OrganizationAction =
  | 'invite'
  | 'resend'
  | 'revoke'
  | 'accept'
  | 'remove'
  | 'leave'
  | 'role'
  | 'projects'
  | 'project'
  | 'rename';
export interface OrganizationEvent {
  id: string;
  action: OrganizationAction;
  detail: string;
  created: number;
  actor: { name: string; handle: string } | null;
  target: { name?: string; handle?: string; email?: string } | null;
}

export interface OrganizationView {
  slug: string;
  name: string;
  role: OrganizationRole;
  members: OrganizationMember[];
  projects: Workspace[];
  /** Owners and admins only. */
  invitations?: OrganizationInvitation[];
  audit?: OrganizationEvent[];
}

export interface InvitationPreview {
  organization: string;
  role: 'admin' | 'member';
  inviter: string;
  expires: number;
  projects: string[] | null;
}

export type Session = Account | { user: null };

export interface List<T> {
  items: T[];
}

export type Region = 'iad1' | 'bom1' | 'sin1';
export type ProbeRegion = Region | 'del1';
export type RegionMode = 'auto' | 'pinned';
export interface Check {
  region?: ProbeRegion;
  httpStatus?: number;
  durationMs?: number;
  slowMs?: number;
  phases?: {
    dnsMs?: number;
    connectMs?: number;
    tlsMs?: number;
    /** Cumulative elapsed time since the probe began. */
    firstByteMs?: number;
  };
  time: number;
  state: string;
  detail?: string;
  latency?: number;
}

export interface Monitor {
  lastHeartbeatAt?: number | null;
  region?: Region;
  regionMode?: RegionMode;
  secondaryRegions?: Region[];
  delhiCommunity?: boolean;
  coverageGap?: number;
  timeoutSeconds?: number;
  id: string;
  name: string;
  type: 'http' | 'tcp' | 'heartbeat';
  target?: string;
  intervalSeconds: number;
  failureThreshold: number;
  consecutiveFailures?: number;
  published: boolean;
  visibility?: 'private' | 'status' | 'radar' | 'both';
  paused: boolean;
  status: string;
  recentChecks?: Check[];
  checkedAt?: number;
  createdAt?: number;
  freshness?: string;
  heartbeatPath?: string;
}

export interface RegionHistory {
  region: ProbeRegion;
  coverageGap: number | null;
  checkedAt: number | null;
  items: Check[];
  analytics?: MonitorAnalytics;
  expectedIntervalSeconds?: number;
  website?: {
    at: number;
    validUntil: number;
    tls: '1.2' | '1.3';
    hsts: boolean;
    csp: boolean;
    nosniff: boolean;
    dnsObserved: boolean;
    dnsChanged?: boolean;
  };
}

export interface MonitorRegions {
  primary: Region;
  sources: RegionHistory[];
}

export interface Webhook {
  version?: string;
  id: string;
  name: string;
  event: string;
  monitor?: string;
  enabled: boolean;
}

export interface Delivery {
  id?: string;
  subscription: string;
  event: string;
  state: string;
  detail?: string;
  created: number;
}

export interface Service {
  external?: boolean;
  monitoringSince?: number;
  checkedAt?: number;
  intervalSeconds?: number;
  freshness?: string;
  id: string;
  name: string;
  state: string;
  source?: string;
  daily?: Record<number, number>;
  windows?: {
    since?: number;
    observed?: number;
    days: number;
    until: number;
    total: number;
    passing: number;
    buckets: {
      slot: number;
      total: number;
      passing: number;
      degraded: boolean;
    }[];
  }[];
  uptime?: number;
}

export interface Services extends List<Service> {
  monitors: Service[];
}

export interface IncidentUpdate {
  state: string;
  time: number;
  message: string;
}
export interface Incident {
  component?: string | null;
  monitor?: string | null;
  id: string;
  title: string;
  state: string;
  impact: string;
  opened: number;
  componentId?: string;
  monitorId?: string;
  automatic?: boolean;
  updates: IncidentUpdate[];
}

export interface Page {
  title: string;
  description: string;
  theme: Theme;
  enabled: boolean;
  path: string;
}

export interface StatusSnapshot {
  title: string;
  description?: string;
  updatedAt: string;
  theme: Theme;
  components: Service[];
  incidents: Incident[];
}

export interface InterfaceSample {
  slot: number;
  state: 'ok' | 'warming' | 'reset' | 'missing' | 'unavailable';
  rxBps?: number;
  txBps?: number;
  capacityBps?: number;
}

export interface ServerSample {
  interfaces?: InterfaceSample[];
  os?: 'linux' | 'darwin' | 'windows';
  time: number;
  cpu: number;
  memory: number;
  memoryUsed: number;
  disk: number;
  diskUsed: number;
  rx: number;
  tx: number;
  kernel: string;
  arch: string;
  cores?: number;
  uptime: number;
  services?: {
    docker: string;
    dockerIssue?: string;
    dockerComplete?: boolean;
    dockerObservedAt?: number;
    dockerLimit?: number;
    checksComplete?: boolean;
    checksObservedAt?: number;
    checksIssue?: string;
    config: string;
    containers: { name: string; state: string; health: string }[];
    checks: {
      name: string;
      type: string;
      up: boolean;
      code?: number;
      latency: number;
    }[];
  };
}

export interface AgentUpdate {
  version?: string;
  managed?: boolean;
  kind?: 'windows' | 'macos' | 'linux' | 'docker';
  state?:
    | 'idle'
    | 'checking'
    | 'current'
    | 'available'
    | 'scheduled'
    | 'updating'
    | 'failed'
    | 'rolled_back';
  latest?: string;
  checkedAt?: number;
  updatedAt?: number;
  checkId?: number;
}

export interface UpdatePolicy {
  automatic: boolean;
  pin: string;
  windowUTC: string;
  checkId: number;
}

export interface Server {
  agent?: AgentUpdate;
  updatePolicy?: UpdatePolicy;
  enrollmentState?: 'unclaimed' | 'expired' | 'claimed' | 'active' | 'failed';
  id: string;
  name: string;
  state: string;
  history: ServerSample[];
  code?: string;
}

export interface RadarFeed {
  items: RadarItem[];
  serverTime?: number;
}

export interface RadarBucket {
  slot: number;
  total: number;
  passing: number;
  latency: number | null;
  state: 'operational' | 'degraded' | 'down';
}

export interface RadarItem {
  region?: Region;
  measuredPath?: '/' | '/health' | '/status/pilot';
  nextDue?: number;
  slug: string;
  name: string;
  state: string;
  period: number;
  checked: number | null;
  samples: { time: number; latency: number | null; state: string }[] | null;
  windows:
    | {
        days: number;
        passing: number;
        total: number;
        since: number;
        observed?: number;
        until?: number;
        buckets?: RadarBucket[];
      }[]
    | null;
  incidents: { opened: number; resolved: number | null }[] | null;
}

interface WorkspaceRow {
  slug: string;
  name: string;
  handle?: string;
  monitors: number;
  monitor_limit: number;
  servers: number;
  server_limit: number;
  hooks: number;
  hook_limit: number;
  incidents: number;
  agent_signup: boolean;
  webhook_signup: boolean;
}
interface UserRow {
  id: string;
  handle: string;
  name: string;
  created: number;
  sessions: number;
  owner: boolean;
  admin: boolean;
  suspended: boolean;
  passkey_status?: 'migrated' | 'pending' | 'unknown';
  native_saved?: boolean;
  legacy_login?: number | null;
}
export interface PilotHosting {
  guided?: boolean;
  ongoing?: boolean;
  promotionPending?: boolean;
  customerScope?: CustomerProbeScope;
}
export interface CustomerProbeScope {
  state: 'pending' | 'accepted' | 'declined' | 'withdrawn';
  revision: string;
  endpoint: string;
  maxChecksPerHour: number;
}
export interface DelhiBeta {
  enabled: boolean;
  canManage: boolean;
  endpoint: string;
}
export interface AdminPilot extends PilotHosting {
  customerControls?: boolean;
  customerDispatchOpen?: boolean;
  customerReviewEmailReady?: boolean;
  customerReviewEmail?: 'queued' | 'accepted' | 'failed' | 'cancelled';
  customerProject?: { workspace: string; endpoint: string };
  canPromote?: boolean;
  state:
    | 'empty'
    | 'invited'
    | 'review'
    | 'setup'
    | 'pairing'
    | 'waiting'
    | 'fresh'
    | 'stale'
    | 'paused'
    | 'held'
    | 'quarantined'
    | 'revoked'
    | 'expired';
  revision: string;
  ready: boolean;
  expires: number;
  stop: number;
  lastAttempt: number;
  lastSuccess: number;
  next: number;
  start: number;
  end: number;
  accepted: number;
  issued: number;
  failed: number;
  recent: PilotReading[];
  invite?: string;
}
export interface AdminOverview {
  handle: string;
  now: number;
  until: number;
  worker: boolean;
  canManageAdmins: boolean;
  settings: {
    passkey_tracking_since?: number;
    completed?: number;
    last_failure?: number;
    overdue?: number;
    oldest_due?: number;
    heartbeat: number;
    capacity: number;
  };
  workspaces: WorkspaceRow[];
  users: UserRow[];
  servers: {
    id: string;
    workspace: string;
    name: string;
    seen?: number;
    cpu?: number;
    used: number;
    memory: number;
    disk_used: number;
    disk: number;
  }[];
  monitors: {
    id: string;
    workspace: string;
    name: string;
    kind: string;
    paused: boolean;
    state: string;
    failures: number;
    checked?: number;
    due?: number;
  }[];
  deliveries: {
    id: string;
    workspace: string;
    event: string;
    state: string;
    attempts: number;
    created: number;
  }[];
  audit: {
    id: string;
    created: number;
    handle?: string;
    action: string;
    target: string;
    detail: string;
  }[];
}

export interface DemoSource {
  request(path: string, method?: Method, payload?: object): unknown;
}

export interface MonitorAnalytics {
  since?: number;
  observed?: number;
  until: number;
  width: number;
  slots: number;
  total: number;
  passing: number;
  average: number | null;
  min: number | null;
  max: number | null;
  p95: number | null;
  p99: number | null;
  buckets: RadarBucket[];
}
export interface MetricHistory {
  until: number;
  width: number;
  slots: number;
  items: { time: number; count: number; sums: number[]; peaks: number[] }[];
}

export interface DeveloperKey {
  lastTool?: string | null;
  lastToolAt?: number | null;
  client?: 'key' | 'cli' | 'mcp';
  id: string;
  name: string;
  scopes: string[];
  created: number;
  expires: number;
  lastUsed: number | null;
  revoked: number | null;
}
export interface IssuedKey {
  key: DeveloperKey;
  token: string;
}
export interface Deployment {
  id: string;
  environment: string;
  commit: string;
  created: number;
}
export interface DeveloperOverview {
  keys: DeveloperKey[];
  audit: { keyId: string; name: string; action: string; created: number }[];
  deployments: Deployment[];
}

export interface Coverage {
  state: 'waiting' | 'linked' | 'failed';
  monitorId?: string;
  created?: boolean;
  error?: string;
  checkedAt?: number;
  status?: string;
}

export interface ConnectionRequest {
  monitorTarget?: string;
  coverage?: Coverage;
  id: string;
  client: 'cli' | 'mcp' | 'machine';
  name?: string;
  platform?: 'windows' | 'darwin' | 'linux';
  scopes: string[];
  expires: number;
  environment: string;
  workspace: string;
  grantMinutes?: number;
  port?: number;
  serverId?: string;
  stage?:
    'approved' | 'installing' | 'claimed' | 'running' | 'reported' | 'failed';
}
export interface AssistantPlan {
  id: string;
  action: string;
  target: string;
  before: string;
  after: string;
  visibility: string;
  expires: number;
  digest: string;
  state: 'pending' | 'applied' | 'cancelled' | 'expired' | 'stale' | 'revoked';
}
export interface AssistantActivity {
  events: {
    id: string;
    tool: string;
    client: string;
    actor: string;
    created: number;
    decision: string;
    outcome: string;
    planId: string | null;
  }[];
  nextCursor: string;
  plans: AssistantPlan[];
  writesEnabled: boolean;
}

export interface EmailRecipient {
  stoppedAt?: number;
  id: string;
  email: string;
  verified: boolean;
  created: number;
}
export interface EmailSettings {
  offline: boolean;
  cpu: number;
  memory: number;
  disk: number;
  checks: boolean;
  containers: boolean;
  recovery: boolean;
  sustain: number;
  cooldown: number;
}
export interface EmailRule {
  version?: string;
  id: string;
  name: string;
  enabled: boolean;
  source: 'servers' | 'monitors';
  targetId: string;
  recipientIds: string[];
  settings: EmailSettings;
}
export interface EmailAlerts {
  configured: boolean;
  recipients: EmailRecipient[];
  rules: EmailRule[];
  deliveries: {
    id: string;
    ruleId: string;
    recipientId: string;
    event: string;
    state: string;
    created: number;
    attempts: number;
    detail: string;
  }[];
}

export interface ReportSummary {
  slug: string;
  title: string;
  summary: string;
  category: string;
  date: string;
}

export interface ReportImage {
  asset: string;
  label: string;
  detail?: string;
}

export interface ReportEntry {
  title: string;
  text: string;
  area?: string;
  priority?: string;
  recommendation?: string;
  retest?: string;
  links?: { label: string; href: string }[];
  images?: ReportImage[];
}

export interface AdminReport {
  title: string;
  document: {
    introduction: string;
    sections: { title: string; entries: ReportEntry[] }[];
  };
}

// Returned only after the old credential has authenticated the new session.
export interface PasskeyLoginResult {
  ok: boolean;
  upgrade?: PublicKeyCredentialCreationOptionsJSON;
}

// Independent volunteer session. No workspace or monitor identifiers.
export interface PilotReading {
  at: number;
  status: number;
  firstMs: number;
  totalMs: number;
  error: string;
}
export interface PilotSession extends PilotHosting {
  customerReviewOnly?: boolean;
  accepted?: number;
  reservedKiB?: number;
  limitMiB?: number;
  state:
    | 'invited'
    | 'setup'
    | 'pairing'
    | 'held'
    | 'waiting'
    | 'fresh'
    | 'paused'
    | 'stale'
    | 'quarantined'
    | 'revoked';
  session: string;
  expires: number;
  stop: number;
  start: number;
  end: number;
  lastSuccess: number;
  lastAttempt: number;
  next: number;
  recent: PilotReading[];
}
export type PilotOutcome =
  PilotSession | { state: 'deleted' | 'denied' | 'signed_out' };

export interface GitHubStatus {
  enabled: boolean;
  connected: boolean;
  manage?: string;
  installation?: number;
  jobs: GitHubJob[];
}
export interface GitHubAccount {
  login: string;
  installation: number;
}
export interface GitHubRepo {
  id: number;
  installation: number;
  name: string;
  private: boolean;
  branch: string;
  language?: string;
  write: boolean;
  jobs?: GitHubJob[];
}
export interface GitHubService {
  root: string;
  framework: string;
  route?: string;
  kind: 'existing' | 'pr' | 'manual' | 'worker';
}
export interface GitHubSuggestion {
  origin: string;
  source: 'deployment' | 'homepage' | 'package';
}
export interface GitHubDiscovery {
  suggestions?: Record<string, GitHubSuggestion[]>;
  repo: GitHubRepo;
  sha: string;
  services: GitHubService[];
  production?: string;
}
export interface GitHubPlan {
  id: string;
  target: string;
  kind: 'pr' | 'existing' | 'reuse';
  diff?: string;
  monitor?: string;
  alerts: number;
  interval: number;
  region: string;
}
export interface GitHubJob {
  repo: number;
  id: string;
  root: string;
  target: string;
  state:
    | 'opening'
    | 'review'
    | 'deployment'
    | 'manual'
    | 'checking'
    | 'failed'
    | 'closed'
    | 'changed'
    | 'cancelled'
    | 'ready';
  updated: number;
  pr?: string;
  monitor?: string;
  result?: {
    time: number;
    region: string;
    status: string;
    code?: number;
    error?: string;
  };
}

export type GraphTone = 'healthy' | 'degraded' | 'down' | 'neutral';
export type ChartPoint = {
  key?: string | number;
  marker?: boolean;
  level: number | null;
  tone: GraphTone;
  stamp: string;
  rows: [string, string | number][];
};

// System stats widget (downbad-infra#210). Values are percentages for cpu,
// memory and disk and kB/s for rx and tx; null when not chosen or not reported.
export type WidgetMetric = 'cpu' | 'memory' | 'disk' | 'network';
export type WidgetRange = '1h' | '24h' | '7d';
export interface WidgetReading {
  time: number;
  cpu: number | null;
  memory: number | null;
  disk: number | null;
  rx: number | null;
  tx: number | null;
}
export interface WidgetSnapshot {
  name: string;
  range: WidgetRange;
  metrics: WidgetMetric[];
  anySite: boolean;
  origins: string[];
  current: WidgetReading | null;
  /** Null unless the owner chose to show machine specs. */
  specs: WidgetSpecs | null;
  history: {
    until: number;
    width: number;
    slots: number;
    items: WidgetReading[];
  };
}
/** From the latest report: OS family, CPU architecture, cores and total bytes. */
export interface WidgetSpecs {
  os: string | null;
  arch: string | null;
  cores: number | null;
  memory: number | null;
  disk: number | null;
}
export interface WidgetSettings {
  name: string;
  metrics: WidgetMetric[];
  range: WidgetRange;
  anySite: boolean;
  origins: string[];
  enabled: boolean;
  specs: boolean;
}
export interface ServerWidget extends WidgetSettings {
  id: string;
  serverId: string;
  version: string;
  created: number;
  updated: number;
}
