import {
  createDashboardState,
  dashboardReducer,
  type DashboardSection as Section,
  type FeatureSection,
} from './state.ts';
import { requestID, validID } from '../../shared/connection.ts';
import { SetupContext } from './monitors/FirstSteps.tsx';
import { Passkeys } from '../login/Passkeys.tsx';
import { githubOffered } from '../login/githubSignIn.ts';
import {
  announceChange,
  useAccess,
  useAccessChanges,
} from '../../shared/access.ts';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useReducer,
  type ComponentType,
  type ReactElement,
} from 'react';
import { ActionForm, field } from '../../components/forms.tsx';
import { Brand } from '../../components/Brand.tsx';
import { Loading } from '../../ui/feedback.tsx';
import type { Account, Session } from '../../shared/contracts.ts';
import { HttpError, errorMessage, makeRequest } from '../../shared/http.ts';
import type { Request } from '../../shared/http.ts';
import {
  railWidths,
  usePreferences,
  useSavedRailWidth,
} from '../../shared/preferences.ts';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuSegment,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/shadcn/dropdown-menu.tsx';
import { CheckIcon } from '../../ui/shadcn/icons.tsx';
import type { ThemeChoice } from '../../shared/theme.ts';
import { BreadcrumbTrail, type Crumb } from '../../components/layout.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../../ui/shadcn/collapsible.tsx';
import {
  scheduledJobsRoute,
  isScheduledJobsRoute,
} from '../../shared/monitoring.ts';
import type { createDemo } from './demo/demoModel.ts';
import Login from '../login/Login.tsx';
import { ActivityFeed, ApprovalLink } from './integrations/ActivityFeed.tsx';
import type { FeatureCommand } from './contracts.ts';
import {
  integrationPage,
  integrationPages,
  type IntegrationPage,
} from './integrations/pages.ts';

import { importHash } from './github/callback.ts';
import {
  canCreateWorkspace,
  invitationToken,
  workspaceActions,
  ownedWorkspaceLimit,
  roleNames,
} from './members/model.ts';
import { Dialog } from '../../ui/shadcn/dialog.tsx';
import { AccessState } from '../../components/AccessState.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../../ui/shadcn/tooltip.tsx';
const Invitation = lazy(() => import('./members/Invitation.tsx'));
// An invitation link carries its token in the fragment. Take it out of the
// address bar once, as this module loads and before anything renders, and keep
// it only in memory: it survives signing in on this page but never reaches
// history, storage or logs. A first render that suspends cannot lose it.
const linkedInvitation = takeInvitation();
function takeInvitation() {
  if (typeof location === 'undefined') return null;
  const token = invitationToken(location.hash);
  if (token)
    history.replaceState(null, '', location.pathname + location.search);
  return token;
}
const GitHubImport = lazy(() => import('./github/GitHubImport.tsx'));
const AddMonitoring = lazy(() => import('./infrastructure/AddMonitoring.tsx'));
const Connect = lazy(() => import('./Connect.tsx'));

export default function Dashboard({
  demo,
  visit,
  connect,
}: {
  demo?: Demo;
  visit?: string;
  connect?: boolean;
}) {
  const query = new URLSearchParams(location.search);
  const admin = !connect && query.has('admin-login');
  const request = useMemo(() => makeRequest(demo), [demo]);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{
    session?: Session;
    error?: string;
    login?: boolean;
  }>({});
  const reload = useCallback(() => {
    setState({});
    setVersion((value) => value + 1);
  }, []);
  const [invite, setInvite] = useState<{
    token: string;
    step: 'review' | 'login' | 'signup';
  } | null>(() =>
    linkedInvitation && !demo && !visit && !connect
      ? { token: linkedInvitation, step: 'review' }
      : null,
  );
  const announceSession = useAccessChanges(
    'session',
    !demo && !admin && !state.session?.user,
    reload,
  );
  useEffect(() => {
    if (admin) return;
    const controller = new AbortController();
    void request<Session>(
      visit ? visit + '/context' : '/app/auth/session',
      'GET',
      undefined,
      controller.signal,
    ).then(
      (session) => {
        if (!controller.signal.aborted)
          setState({ session, login: version > 0 });
      },
      (error) => {
        if (controller.signal.aborted) return;
        if (
          visit &&
          error instanceof HttpError &&
          [401, 403].includes(error.status)
        ) {
          location.replace('/admin');
          return;
        }
        setState({ session: { user: null }, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [request, admin, visit, version]);
  if (admin)
    return (
      <Login
        announceSession={announceSession}
        request={request}
        complete={reload}
        initialLogin
        admin
      />
    );
  if (!state.session) return <Loading />;
  if (invite && (invite.step === 'review' || state.session.user))
    return (
      <Suspense fallback={<Loading />}>
        <Invitation
          token={invite.token}
          request={request}
          signedIn={Boolean(state.session.user)}
          signIn={(create) =>
            setInvite({
              token: invite.token,
              step: create ? 'signup' : 'login',
            })
          }
          dismiss={() => setInvite(null)}
        />
      </Suspense>
    );
  if (!state.session.user && visit)
    return (
      <AccessState
        message="This visit is no longer available. Check your administrator access."
        admin
      />
    );
  if (!state.session.user)
    return (
      <Login
        announceSession={announceSession}
        request={request}
        complete={reload}
        connect={connect}
        initialLogin={
          invite
            ? invite.step === 'login'
            : !query.has('signup') ||
              query.has('login') ||
              location.hash.startsWith('#developers?request=') ||
              Boolean(state.login)
        }
        admin={false}
        error={state.error}
        github={githubOffered(state.session)}
      />
    );
  if (connect) return <Connect account={state.session} request={request} />;
  return (
    <DashboardLayout
      key={state.session.workspace.slug}
      account={state.session}
      request={request}
      demo={demo}
      visit={visit}
    />
  );
}

// A section's code starts loading as soon as we know it is needed, not when
// React first renders it. The same loader feeds lazy() so it is fetched once;
// a failed early load is forgotten so opening the section tries again.
function section<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
) {
  let started: ReturnType<typeof load> | undefined;
  const preload = () =>
    (started ??= load().catch((error: unknown) => {
      started = undefined;
      throw error;
    }));
  return { preload, Page: lazy(preload) };
}

const sections = {
  monitors: {
    label: 'Monitors',
    icon: 'M1 8h3V5h3V2h2v9h3V7h3',
    ...section(() => import('./monitors/Monitors.tsx')),
  },
  infrastructure: {
    label: 'Servers',
    icon: 'M2 2h12v5H2zM2 9h12v5H2zM4 4.5h2M4 11.5h2',
    ...section(() => import('./infrastructure/Infrastructure.tsx')),
  },
  alerts: {
    label: 'Alerts',
    icon: 'M8 1v2M5 3h6v2h1v5h2v2H2v-2h2V5h1zM7 14h2',
    ...section(() => import('./alerts/Alerts.tsx')),
  },
  status: {
    label: 'Status pages',
    icon: 'M2 2h12v12H2zM3 6h10M5 9h6M5 11h4',
    ...section(() => import('./status-pages/StatusPages.tsx')),
  },
  developers: {
    label: 'Integrations',
    icon: 'M5 4L1 8l4 4M11 4l4 4-4 4M10 1L6 15',
    ...section(() => import('./integrations/Developers.tsx')),
  },
};
// Its own sidebar entry under the navigation, shown with an organization.
const members = section(() => import('./members/Members.tsx'));
// Account, sign-in and preferences; first in the settings list.
const settings = section(() => import('./Settings.tsx'));
// One icon per Integrations page in the sidebar.
const integrationIcons: Record<IntegrationPage, string> = {
  // A four-point spark: work an assistant does for you.
  agents: 'M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6z',
  // A prompt: scripts and the command line.
  api: 'M1.5 2.5h13v11h-13zM4 6l2.5 2L4 10M8 10.5h4',
  // A framed card: readings shown on another site.
  widgets: 'M1.5 3h13v10h-13zM4 10V8M6.5 10V6M9 10V7.5M11.5 10V5.5',
  // A list with a clock: what happened, in order.
  activity:
    'M2 3.5h7M2 7h5M2 10.5h4M11.5 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM11.5 9.5V11l1 .7',
};
// The theme in use: a crescent for Night, a rayed sun for Light.
const moonIcon = 'M13.5 10A6 6 0 0 1 6 2.5a6 6 0 1 0 7.5 7.5z';
const sunIcon =
  'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1';
// A screen on a stand: follow the device.
const systemIcon = 'M2 3h12v8H2zM6 14h4M8 11v3';
// Night, System, Light: the order the segments read in.
const themeChoices: { value: ThemeChoice; label: string; icon: string }[] = [
  { value: 'graphite', label: 'Night', icon: moonIcon },
  { value: 'system', label: 'System', icon: systemIcon },
  { value: 'light', label: 'Light', icon: sunIcon },
];
// An open book.
const docsIcon =
  'M8 4C6.5 3 4.5 2.5 2 2.5v10c2.5 0 4.5.5 6 1.5 1.5-1 3.5-1.5 6-1.5v-10c-2.5 0-4.5.5-6 1.5zM8 4v10';
// A door with an arrow leaving it.
const signOutIcon = 'M6 2.5H2.5v11H6M10 5l3 3-3 3M13 8H6';
// A shield: administrator tools.
const godModeIcon =
  'M8 1.5 13.5 3.5v4c0 3.4-2.3 5.9-5.5 7-3.2-1.1-5.5-3.6-5.5-7v-4z';
// A toothed cog, so it never reads as the theme switch's sun.
const settingsIcon =
  'M6.9 1.5h2.2l.4 1.8 1.5.9 1.8-.6 1.1 1.9-1.4 1.3v1.6l1.4 1.3-1.1 1.9-1.8-.6-1.5.9-.4 1.8H6.9l-.4-1.8-1.5-.9-1.8.6-1.1-1.9 1.4-1.3V7.2L1.6 5.9l1.1-1.9 1.8.6 1.5-.9zM8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z';

const scheduledJobsIcon =
  'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4v4l2.5 2';
const membersIcon =
  'M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 14c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5M11 2.7a2.5 2.5 0 0 1 0 4.6M12.5 9.8c1.3.7 2 2.2 2 4.2';
// The first letter stands for a workspace or person in the compact rail.
const initial = (name: string) =>
  Array.from(name.trim())[0]?.toUpperCase() ?? '?';
const searchKeys = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '')
  ? '⌘K'
  : 'Ctrl K';
type Task = {
  section: FeatureSection;
  label: string;
  detail: string;
  aliases: string;
  action?: FeatureCommand;
  hash?: string;
  step?: 'cloud' | 'ai';
};
const shortcuts: Task[] = [
  {
    section: 'monitors',
    hash: importHash,
    label: 'Import from GitHub',
    detail: 'Choose a repository or resume setup',
    aliases: 'git import repository vercel',
  },
  {
    section: 'monitors',
    hash: '#monitors?new=1',
    label: 'New monitor',
    detail: 'Website, TCP port or scheduled job',
    aliases: 'website uptime http ip endpoint add website',
  },
  {
    section: 'monitors',
    hash: '#monitors?new=1&type=heartbeat',
    label: 'Scheduled job',
    detail: 'Watch for a missing heartbeat',
    aliases: 'cron heartbeat',
  },
  {
    section: 'infrastructure',
    hash: '#infrastructure?uptime=1',
    label: 'Add uptime check',
    detail: 'Select a server and create or link a monitor',
    aliases: 'link monitor existing',
  },
  {
    section: 'infrastructure',
    action: 'add-server',
    label: 'Add server',
    detail: 'Install the agent on a host',
    aliases: 'vps machine cpu memory',
  },
  {
    section: 'infrastructure',
    action: 'add-docker',
    label: 'Docker containers',
    detail: 'Set up container monitoring',
    aliases: 'container discovery',
  },
  {
    section: 'infrastructure',
    step: 'cloud',
    label: 'Cloud VM',
    detail: 'Find a remote server',
    aliases: 'aws ec2 azure google cloud gcp',
  },
  {
    section: 'infrastructure',
    step: 'ai',
    label: 'Set up with AI',
    detail: 'Get the monitoring prompt',
    aliases: 'assistant setup',
  },
  {
    section: 'alerts',
    label: 'Review alerts',
    detail: 'Check rules and deliveries',
    aliases: 'email webhook recipients',
  },
  {
    section: 'alerts',
    action: 'new-alert',
    label: 'Create alert',
    detail: 'Choose a source and destination',
    aliases: 'new alert email webhook notifications',
  },
  {
    section: 'status',
    action: 'new-component',
    label: 'Add service',
    detail: 'Show a service on a status page',
    aliases: 'service',
  },
  {
    section: 'status',
    action: 'post-incident',
    label: 'New incident',
    detail: 'Report an incident on your status page',
    aliases: 'post status update outage downtime',
  },
  {
    section: 'status',
    action: 'page-settings',
    label: 'Page settings',
    detail: 'Review appearance and publication',
    aliases: 'theme visibility',
  },
  {
    section: 'developers',
    hash: '#developers?api',
    label: 'API keys',
    detail: 'Create or revoke a script key',
    aliases: 'developer token',
  },
  {
    section: 'developers',
    hash: '#developers?approvals',
    label: 'Approvals',
    detail: 'Review pending proposals',
    aliases: 'assistant activity',
  },
  {
    section: 'developers',
    hash: '#developers?mcp',
    label: 'Connect an assistant',
    detail: 'Set up MCP for a selected client',
    aliases: 'codex cursor claude',
  },
  {
    section: 'developers',
    hash: '#developers?cli',
    label: 'Install CLI',
    detail: 'Get the signed command line tool',
    aliases: 'shell powershell',
  },
  {
    section: 'developers',
    hash: '#developers?config',
    label: 'Monitor a project',
    detail: 'Preview and apply configuration',
    aliases: 'plan yaml config',
  },
];
type Demo = ReturnType<typeof createDemo>;

function currentSection(): Section {
  const hash = location.hash.slice(1).split('?')[0] ?? '';
  if (hash === 'members' || hash === 'settings') return hash;
  return Object.hasOwn(sections, hash) ? (hash as Section) : 'monitors';
}
function loader(key: Section) {
  return key === 'members'
    ? members
    : key === 'settings'
      ? settings
      : sections[key];
}

// Fetch the open section alongside the session check, then the rest when the
// browser is idle: a dashboard visit usually moves between sections. Slow or
// data-saving links skip the idle step and load a section when it is opened.
// A failed early load surfaces when its section is opened, not here.
const ignore = () => undefined;
if (typeof location !== 'undefined')
  loader(currentSection()).preload().catch(ignore);
function preloadSections() {
  if (slowLink()) return;
  for (const key of Object.keys(sections) as FeatureSection[])
    sections[key].preload().catch(ignore);
  members.preload().catch(ignore);
  settings.preload().catch(ignore);
}

// Network Information is Chromium-only and untyped; read it as unknown.
function slowLink(connection: unknown = Reflect.get(navigator, 'connection')) {
  if (typeof connection !== 'object' || connection === null) return false;
  const saveData: unknown = Reflect.get(connection, 'saveData');
  const type: unknown = Reflect.get(connection, 'effectiveType');
  return (
    saveData === true ||
    (typeof type === 'string' && ['slow-2g', '2g', '3g'].includes(type))
  );
}

function DashboardLayout({
  account,
  request,
  demo,
  visit,
}: {
  account: Account;
  request: Request;
  demo?: Demo;
  visit?: string;
}) {
  const [state, dispatch] = useReducer(dashboardReducer, null, () =>
    createDashboardState({
      section: currentSection(),
      github: location.hash === importHash,
      scheduledJobs: isScheduledJobsRoute(location.hash),
      integration: integrationPage(location.hash),
    }),
  );
  const {
    section,
    github,
    revision,
    dialog,
    initialStep,
    search,
    command,
    notice,
    menu,
    scheduledJobs,
    integration,
  } = state;
  const consumeCommand = useCallback(
    () => dispatch({ type: 'command-consumed' }),
    [],
  );
  const {
    request: guarded,
    retire,
    deny,
    message,
  } = useAccess(demo, account.workspace.slug);

  const skipKey = 'downbad.skip-setup.' + account.workspace.slug;
  const [skipped, skipSetup] = useState(() => {
    try {
      return localStorage.getItem(skipKey) === 'yes';
    } catch {
      return false;
    }
  });
  function dismissSetup() {
    skipSetup(true);
    try {
      localStorage.setItem(skipKey, 'yes');
    } catch {
      /* Keep the choice for this page. */
    }
  }
  const theme = usePreferences((state) => state.theme);
  const themeChoice = usePreferences((state) => state.themeChoice);
  const setThemeChoice = usePreferences((state) => state.setThemeChoice);
  const compact = usePreferences((state) => state.compact);
  const toggleCompact = usePreferences((state) => state.toggleCompact);
  const railWidth = usePreferences((state) => state.railWidth);
  const setRailWidth = usePreferences((state) => state.setRailWidth);
  useSavedRailWidth();
  // The server renders the default width from CSS; a saved one is applied here.
  const shell = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    shell.current?.style.setProperty('--rail-width', railWidth + 'rem');
  }, [railWidth]);
  // The rail's contents fade only after someone opens or closes it, not on load.
  const [railMoved, setRailMoved] = useState(false);
  const toggleRail = () => {
    setRailMoved(true);
    toggleCompact();
  };
  const Page =
    section === 'members' || section === 'settings'
      ? null
      : sections[section].Page;
  const inSettings = section === 'settings' || section === 'members';
  const available = (Object.keys(sections) as FeatureSection[]).filter(
    (key) => !visit || key !== 'developers',
  );
  const main = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  useEffect(() => {
    if (typeof requestIdleCallback === 'undefined') {
      const timer = setTimeout(preloadSections, 2000);
      return () => clearTimeout(timer);
    }
    const idle = requestIdleCallback(preloadSections, { timeout: 5000 });
    return () => cancelIdleCallback(idle);
  }, []);
  const incidentDrafts = useMemo(
    () => new Map<string, unknown>(),
    [account.workspace.slug],
  );
  const api: Request = useMemo(
    () => (path, method, payload, signal) =>
      guarded(
        (visit ? visit + '/api' : '/app/api') + path,
        method,
        payload,
        signal,
      ),
    [guarded, visit],
  );
  const refresh = () => dispatch({ type: 'refreshed' });
  const exitVisit = useCallback(async () => {
    if (!retire()) return;
    try {
      await request('/admin/manage', 'POST', {
        action: 'exit',
        target: visit?.split('/').at(-1),
      });
      announceChange('session');
      const origin = new URLSearchParams(location.search).get('from') ?? '';
      location.replace(
        '/admin' +
          (/^#(?:fleet(?:\?missing)?|monitoring(?:\?(?:failed|late))?|workspaces(?:\?incidents)?)$/.test(
            origin,
          )
            ? origin
            : ''),
      );
    } catch {
      deny();
    }
  }, [request, visit, retire, deny]);
  useEffect(() => {
    function handleHash() {
      dispatch({
        type: 'route-changed',
        section: currentSection(),
        github: location.hash === importHash,
        scheduledJobs: isScheduledJobsRoute(location.hash),
        integration: integrationPage(location.hash),
      });
      window.scrollTo(0, 0);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || document.querySelector('dialog[open]'))
        return;
      if (
        event.key === 'Escape' &&
        menuButton.current?.getAttribute('aria-expanded') === 'true'
      ) {
        dispatch({ type: 'menu-changed', open: false });
        menuButton.current.focus();
      }
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k')
        return;
      event.preventDefault();
      dispatch({ type: 'quick-actions-opened' });
    }
    window.addEventListener('hashchange', handleHash);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);
  useEffect(() => {
    if (!visit || !account.expires) return;
    const timer = setTimeout(
      () => void exitVisit(),
      Math.max(0, account.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [account.expires, exitVisit, visit]);

  async function accountAction(path: string, body?: object) {
    if (!retire()) return;
    try {
      await request('/app/auth' + path, 'POST', body);
      announceChange('session');
      if (path === '/sign-out') location.replace('/app?login');
      else {
        // Only a pending authorization can follow the user into a different workspace.
        if (!validID(requestID(location.hash)))
          history.replaceState(null, '', '/app');
        location.reload();
      }
    } catch {
      deny();
    }
  }

  if (message !== undefined)
    return <AccessState message={message} admin={Boolean(visit)} />;
  const organization = account.organization ?? null;
  const organizations = account.organizations ?? [];
  // Projects grouped under their organization; older APIs send none, so every
  // project falls into one unnamed group.
  const projectGroups = (organizations.length ? organizations : [null]).map(
    (org) => ({
      org,
      projects: account.workspaces.filter(
        (item) => !org || item.organization === org.slug,
      ),
    }),
  );
  const nameTwin = (item: { name: string; slug: string }) =>
    account.workspaces.some(
      (other) => other.name === item.name && other.slug !== item.slug,
    );
  // Where you work: the switcher at the top of the rail lists projects under
  // each workspace, then New project and New workspace. It sits above the
  // pages it changes, one click from anywhere, instead of inside the profile.
  const manageProjects =
    organization !== null && workspaceActions(organization.role).manageProjects;
  const workspaceMenu = (
    <DropdownMenuContent
      side={compact ? 'right' : 'bottom'}
      align="start"
      className="w-(--radix-dropdown-menu-trigger-width) min-w-64"
      aria-label="Projects and workspaces"
    >
      {projectGroups.map(({ org, projects }, index) => (
        <DropdownMenuGroup key={org?.slug ?? 'projects'}>
          {index > 0 && <DropdownMenuSeparator />}
          <DropdownMenuLabel className="text-xs text-muted">
            {org ? org.name : 'Projects'}
            {org && <> · {roleNames[org.role]}</>}
          </DropdownMenuLabel>
          {projects.length === 0 && (
            <p className="m-0 px-2 py-1.5 text-sm text-muted">
              No projects chosen for you yet.
            </p>
          )}
          {projects.map((item) => {
            const open = item.slug === account.workspace.slug;
            return (
              <DropdownMenuItem
                key={item.slug}
                aria-current={open ? 'true' : undefined}
                disabled={Boolean(demo || visit) && !open}
                onSelect={() => {
                  if (!open)
                    void accountAction('/workspace/select', {
                      slug: item.slug,
                    });
                }}
              >
                <span className="rail-initial" aria-hidden="true">
                  {initial(item.name)}
                </span>
                <span className="grid min-w-0 [overflow-wrap:anywhere]">
                  {item.name}
                  {nameTwin(item) && (
                    <small className="text-muted">{item.slug}</small>
                  )}
                </span>
                {open && (
                  <CheckIcon
                    className="ml-auto text-(--graph)"
                    aria-label="Open now"
                    role="img"
                    aria-hidden={undefined}
                  />
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      ))}
      {(manageProjects || organizations.length > 0) && !demo && !visit && (
        <DropdownMenuSeparator />
      )}
      {manageProjects && !demo && !visit && (
        <DropdownMenuItem
          onSelect={() =>
            dispatch({ type: 'dialog-opened', dialog: 'new-project' })
          }
        >
          + New project
        </DropdownMenuItem>
      )}
      {organizations.length > 0 && !demo && !visit && (
        <DropdownMenuItem
          disabled={!canCreateWorkspace(organizations)}
          title={
            canCreateWorkspace(organizations)
              ? 'For a separate team or client. You can own ' +
                ownedWorkspaceLimit +
                '.'
              : 'You own ' +
                ownedWorkspaceLimit +
                ' workspaces, the most allowed.'
          }
          onSelect={() =>
            dispatch({ type: 'dialog-opened', dialog: 'new-workspace' })
          }
        >
          + New workspace
        </DropdownMenuItem>
      )}
    </DropdownMenuContent>
  );

  // The profile row: God Mode for administrators, the theme, Documentation
  // and sign out. Everything you manage lives in Settings, the row just above.
  // The theme row holds Night, System and Light; choosing one keeps the menu
  // open.
  const profileMenu = (
    <DropdownMenuContent
      side={compact ? 'right' : 'top'}
      align={compact ? 'end' : 'start'}
      className="w-(--radix-dropdown-menu-trigger-width) min-w-64"
      aria-label="Profile"
    >
      <DropdownMenuLabel className="grid text-xs font-normal text-muted">
        <span className="font-semibold text-text">{account.user.name}</span>
        {account.user.handle && <span>@{account.user.handle}</span>}
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {account.admin && !visit && (
        <DropdownMenuItem asChild>
          <a href="/admin">
            <svg
              className="console-icon text-(--attention)"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d={godModeIcon} />
            </svg>
            God Mode
          </a>
        </DropdownMenuItem>
      )}
      <div className="flex items-center gap-2 px-2 py-1 text-sm">
        <svg className="console-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d={theme === 'graphite' ? moonIcon : sunIcon} />
        </svg>
        <span id="theme-choice-label">Theme</span>
        <DropdownMenuRadioGroup
          aria-labelledby="theme-choice-label"
          value={themeChoice}
          onValueChange={(value) => {
            if (value === 'graphite' || value === 'system' || value === 'light')
              setThemeChoice(value);
          }}
          className="ml-auto flex gap-0.5 rounded-(--radius-control) bg-background p-0.5"
        >
          {themeChoices.map((choice) => (
            <DropdownMenuSegment
              key={choice.value}
              value={choice.value}
              aria-label={choice.label}
              title={choice.label}
              onSelect={(event) => event.preventDefault()}
            >
              <svg
                className="console-icon"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path d={choice.icon} />
              </svg>
            </DropdownMenuSegment>
          ))}
        </DropdownMenuRadioGroup>
      </div>
      <DropdownMenuItem asChild>
        <a href="/docs">
          <svg className="console-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d={docsIcon} />
          </svg>
          Documentation
        </a>
      </DropdownMenuItem>
      {demo ? (
        <DropdownMenuItem asChild>
          <a href="/">
            <svg
              className="console-icon"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d={signOutIcon} />
            </svg>
            Exit demo
          </a>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem onSelect={() => void accountAction('/sign-out')}>
          <svg className="console-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d={signOutIcon} />
          </svg>
          Sign out
        </DropdownMenuItem>
      )}
    </DropdownMenuContent>
  );

  // Areas of the product, each a group of pages. Logs and errors join
  // Telemetry and a new Errors group once the API collects them.
  const navGroups = [
    {
      name: 'Monitoring',
      items: [
        {
          label: 'Monitors',
          href: '#monitors',
          icon: sections.monitors.icon,
          current: section === 'monitors' && !scheduledJobs,
        },
        {
          label: 'Scheduled jobs',
          href: scheduledJobsRoute,
          icon: scheduledJobsIcon,
          current: section === 'monitors' && scheduledJobs,
        },
      ],
    },
    {
      name: 'Incident response',
      items: [
        {
          label: sections.alerts.label,
          href: '#alerts',
          icon: sections.alerts.icon,
          current: section === 'alerts',
        },
        {
          label: sections.status.label,
          href: '#status',
          icon: sections.status.icon,
          current: section === 'status',
        },
      ],
    },
    {
      name: 'Telemetry',
      items: [
        {
          label: sections.infrastructure.label,
          href: '#infrastructure',
          icon: sections.infrastructure.icon,
          current: section === 'infrastructure',
        },
      ],
    },
    {
      name: 'Integrations',
      items: available.includes('developers')
        ? integrationPages.map((item) => ({
            label: item.label,
            href: item.hash,
            icon: integrationIcons[item.page],
            current: section === 'developers' && integration === item.page,
          }))
        : [],
    },
  ].filter((group) => group.items.length);
  // Settings: your account first, then what you manage in this workspace.
  const settingsLinks = [
    {
      label: 'Account',
      href: '#settings',
      icon: settingsIcon,
      current: section === 'settings',
    },
    ...(organization && !visit
      ? [
          {
            label: 'Organization',
            href: '#members',
            icon: membersIcon,
            current: section === 'members',
          },
        ]
      : []),
  ];

  // Where the open page sits, for the breadcrumb above its title.
  const place =
    navGroups
      .flatMap((group) =>
        group.items.map((item) => ({ group: group.name, ...item })),
      )
      .find((item) => item.current) ??
    settingsLinks
      .map((item) => ({ group: 'Settings', ...item }))
      .find((item) => item.current);
  const crumbGroup = place?.group ?? null;
  const crumbLabel = place?.label ?? null;
  const crumbHref = place?.href ?? null;
  const crumbs = useMemo<Crumb[]>(
    () =>
      crumbGroup && crumbLabel
        ? [
            { label: crumbGroup, href: null },
            { label: crumbLabel, href: crumbHref },
          ]
        : [],
    [crumbGroup, crumbLabel, crumbHref],
  );

  const needle = search.trim().toLowerCase();
  const favorites = [
    'New monitor',
    'Add server',
    'Set up with AI',
    'Create alert',
    'New incident',
  ];
  const matches = shortcuts.filter(
    (item) =>
      (item.hash !== importHash || (!demo && !visit)) &&
      available.includes(item.section) &&
      (needle || favorites.includes(item.label)) &&
      (item.label + ' ' + item.aliases + ' ' + item.detail)
        .toLowerCase()
        .includes(needle),
  );
  const destinations = needle
    ? available.filter((key) =>
        (sections[key].label + ' ' + (key === 'developers' ? 'developers' : ''))
          .toLowerCase()
          .includes(needle),
      )
    : [];
  const workspaceLabel =
    (organization && organization.name !== account.workspace.name
      ? organization.name + ' / '
      : '') + account.workspace.name;
  const sectionView =
    section === 'settings' ? (
      <Suspense fallback={<Loading inline />}>
        <settings.Page
          request={request}
          direct={!demo && !visit}
          claim={() => dispatch({ type: 'dialog-opened', dialog: 'link' })}
        />
      </Suspense>
    ) : section === 'members' ? (
      organization && !visit ? (
        <Suspense fallback={<Loading inline />}>
          <members.Page
            key={account.workspace.slug + ':members'}
            api={api}
            self={account.user.handle ?? null}
            demo={Boolean(demo)}
            current={account.workspace.slug}
            leave={() => {
              if (!retire()) return;
              announceChange('session');
              location.replace('/app');
            }}
            newProject={() =>
              dispatch({ type: 'dialog-opened', dialog: 'new-project' })
            }
            renamed={() => {
              if (!retire()) return;
              announceChange('session');
              location.reload();
            }}
          />
        </Suspense>
      ) : (
        <p role="alert">
          {visit
            ? 'Organization needs a direct session.'
            : 'This project isn’t part of a workspace yet.'}
        </p>
      )
    ) : !Page || !available.includes(section) ? (
      <p role="alert">Developer access requires a direct project session.</p>
    ) : (
      <SetupContext.Provider
        value={
          visit || demo
            ? null
            : {
                name: account.workspace.name,
                api,
                skipped,
                skip: dismissSetup,
                backup: () =>
                  dispatch({ type: 'dialog-opened', dialog: 'backup' }),
                server: () => {
                  dispatch({
                    type: 'command-selected',
                    command: {
                      section: 'infrastructure',
                      action: 'add-server',
                      both: false,
                      target: null,
                    },
                  });
                  location.hash = 'infrastructure';
                },
                page: () => {
                  location.hash = 'status';
                },
              }
        }
      >
        <Suspense fallback={<Loading inline />}>
          {github && !demo && !visit ? (
            <GitHubImport
              key={account.workspace.slug}
              api={api}
              workspace={account.workspace.name}
            />
          ) : (
            <Page
              // Monitors and Scheduled jobs share a section; a new key
              // reopens it with the other view's list.
              key={
                account.workspace.slug +
                ':' +
                section +
                (scheduledJobs ? ':jobs' : '')
              }
              workspaceName={account.workspace.name}
              incidentDrafts={incidentDrafts}
              command={
                command?.section === section ? command.action : undefined
              }
              consumeCommand={consumeCommand}
              visit={Boolean(visit)}
              both={command?.section === section && command.both}
              cloudTarget={
                command?.section === section
                  ? (command.target ?? undefined)
                  : undefined
              }
              workspace={account.workspace.slug}
              api={api}
              demo={Boolean(demo)}
              pilot={Boolean(account.workspace.pilot)}
              revision={revision}
            />
          )}
        </Suspense>
      </SetupContext.Provider>
    );
  const dashboard = (
    <div
      className={
        'dashboard react-dashboard' +
        (compact ? ' compact-rail' : '') +
        (railMoved ? ' rail-moved' : '')
      }
      ref={shell}
      id="dashboard"
    >
      <a
        className="fixed top-2 left-2 z-10 p-[.625rem_.875rem] rounded-(--radius-control) bg-focus text-background [transform:translateY(-200%)] focus:[transform:none]"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to main content
      </a>
      <aside
        className={menu ? 'rail open-nav' : 'rail'}
        aria-label="Project navigation"
      >
        <div className="rail-header flex items-center justify-between">
          {/* Static while open; collapsed, the mark becomes the way back open. */}
          <Brand href={null} />
          <button
            className="rail-toggle"
            type="button"
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!compact}
            onClick={toggleRail}
          >
            <Brand href={null} />
            <svg
              className="console-icon"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="M1 2h14v12H1zM6 2v12" />
              <path d={compact ? 'm9 5 3 3-3 3' : 'm12 5-3 3 3 3'} />
            </svg>
          </button>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="mobile-menu"
          ref={menuButton}
          aria-label="Menu"
          aria-expanded={menu}
          aria-controls="workspace-navigation"
          onClick={() => dispatch({ type: 'menu-changed', open: !menu })}
        >
          <svg className="console-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M1 3h14M1 8h14M1 13h14" />
          </svg>
        </Button>
        {!compact && <RailResizer width={railWidth} resize={setRailWidth} />}
        {!visit && !demo && <ApprovalLink />}
        {/* One panel on phones; on wider screens its groups sit in the rail. */}
        <div className="rail-menu">
          <DropdownMenu>
            <RailTip label={workspaceLabel} show={compact}>
              <DropdownMenuTrigger asChild>
                <button
                  className="rail-item rail-workspace"
                  type="button"
                  aria-label={'Switch project: ' + workspaceLabel}
                >
                  <span className="rail-initial" aria-hidden="true">
                    {initial(account.workspace.name)}
                  </span>
                  <span className="rail-label">
                    {account.workspace.name}
                    {organization &&
                      organization.name !== account.workspace.name && (
                        <small>{organization.name}</small>
                      )}
                  </span>
                  <svg
                    className="console-icon rail-label"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                  >
                    <path d="m5 6 3-3 3 3M5 10l3 3 3-3" />
                  </svg>
                </button>
              </DropdownMenuTrigger>
            </RailTip>
            {workspaceMenu}
          </DropdownMenu>
          <RailTip label={'Search · ' + searchKeys} show={compact}>
            <button
              className="rail-item rail-search"
              type="button"
              aria-label="Search and quick actions"
              aria-keyshortcuts="Meta+K Control+K"
              title={
                compact
                  ? undefined
                  : 'Search and quick actions (' + searchKeys + ')'
              }
              onClick={() => dispatch({ type: 'quick-actions-opened' })}
            >
              <svg
                className="console-icon"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.5" />
                <path d="m10.5 10.5 4 4" />
              </svg>
              <span className="rail-label">Search</span>
              <kbd className="rail-label">
                <span>
                  {searchKeys === '⌘K' ? (
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M6 6V4a2 2 0 1 0-2 2h8a2 2 0 1 0-2-2v8a2 2 0 1 0 2-2H4a2 2 0 1 0 2 2V6" />
                    </svg>
                  ) : (
                    'Ctrl'
                  )}
                </span>
                <span>K</span>
              </kbd>
            </button>
          </RailTip>
          <nav
            id="workspace-navigation"
            className="react-nav"
            onClick={(event) => {
              if ((event.target as Element).closest('a'))
                dispatch({ type: 'menu-changed', open: false });
            }}
            aria-label="Workspace"
          >
            {navGroups.map((group) => {
              // A closed group still shows its open page, so you never lose
              // your place; the collapsed rail always lists every page.
              const open = compact || !closedGroups.includes(group.name);
              const link = (item: (typeof group.items)[number]) => (
                <RailTip key={item.label} label={item.label} show={compact}>
                  <a
                    href={item.href}
                    aria-label={item.label}
                    aria-current={item.current ? 'page' : undefined}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      className="console-icon"
                    >
                      <path d={item.icon} />
                    </svg>
                    <span>{item.label}</span>
                  </a>
                </RailTip>
              );
              return (
                <Collapsible
                  key={group.name}
                  className="nav-group"
                  open={open}
                  onOpenChange={(next) =>
                    setClosedGroups((closed) =>
                      next
                        ? closed.filter((name) => name !== group.name)
                        : [...closed, group.name],
                    )
                  }
                >
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="nav-group-toggle min-h-7 w-full justify-between px-2 text-start text-xs font-medium text-muted whitespace-normal hover:text-text"
                    >
                      {group.name}
                      <svg
                        className="console-icon"
                        viewBox="0 0 16 16"
                        aria-hidden="true"
                      >
                        <path d={open ? 'm4 6 4 4 4-4' : 'm6 4 4 4-4 4'} />
                      </svg>
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="grid gap-[2px]">
                    {group.items.map(link)}
                  </CollapsibleContent>
                  {!open &&
                    group.items.filter((item) => item.current).map(link)}
                </Collapsible>
              );
            })}
          </nav>
          <div className="react-rail-actions">
            <RailTip label="Settings" show={compact}>
              <a
                className="rail-item rail-settings"
                href="#settings"
                aria-label="Settings"
                aria-current={inSettings ? 'page' : undefined}
              >
                <svg
                  className="console-icon"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path d={settingsIcon} />
                </svg>
                <span className="rail-label">Settings</span>
              </a>
            </RailTip>
            <DropdownMenu>
              <div className="rail-profile">
                <RailTip label={account.user.name} show={compact}>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="rail-item rail-account"
                      type="button"
                      aria-label={'Profile: ' + account.user.name}
                    >
                      <span
                        className="rail-initial rail-person"
                        aria-hidden="true"
                      >
                        {initial(account.user.name)}
                      </span>
                      <span className="rail-label">
                        {account.user.name}
                        {account.user.handle && (
                          <small>@{account.user.handle}</small>
                        )}
                      </span>
                      <svg
                        className="console-icon rail-label"
                        viewBox="0 0 16 16"
                        aria-hidden="true"
                      >
                        <path d="m4 10 4-4 4 4" />
                      </svg>
                    </button>
                  </DropdownMenuTrigger>
                </RailTip>
              </div>
              {profileMenu}
            </DropdownMenu>
          </div>
        </div>
      </aside>
      <main
        ref={main}
        id="main-content"
        tabIndex={0}
        aria-label="Project content"
      >
        {visit && (
          <section className="admin-visit">
            <strong>God Mode · {account.workspace.name}</strong>
            <span>Changes are live and logged</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void exitVisit()}
            >
              Exit project
            </Button>
          </section>
        )}
        {demo && (
          <section className="demo-tools" aria-label="Demo controls">
            <strong>Simulated data</strong>
            <small>Changes reset on reload.</small>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                dispatch({ type: 'dialog-opened', dialog: 'demo' })
              }
            >
              Options
            </Button>
            <Button asChild variant="tertiary" size="sm">
              <a href="/app?signup">Create account</a>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const failed = demo.toggle();
                dispatch({
                  type: 'notice-changed',
                  message: failed
                    ? 'API down. Check Alerts and Status pages.'
                    : 'API restored. The incident is resolved.',
                });
                refresh();
              }}
            >
              {demo.outage ? 'Restore API' : 'Simulate outage'}
            </Button>
          </section>
        )}
        {notice && (
          <Alert variant="info" role="status" className="mb-4">
            <p className="m-0">
              {notice}{' '}
              {demo?.outageLinks && (
                <>
                  <a className="link-inline" href={demo.outageLinks.alerts}>
                    View alerts
                  </a>{' '}
                  ·{' '}
                  <a className="link-inline" href={demo.outageLinks.incident}>
                    View incident
                  </a>
                </>
              )}
            </p>
          </Alert>
        )}
        {inSettings ? (
          <div className="settings-layout">
            <nav className="settings-nav" aria-label="Settings">
              <h2 className="settings-nav-title">Settings</h2>
              {settingsLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={item.current ? 'page' : undefined}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="console-icon"
                  >
                    <path d={item.icon} />
                  </svg>
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="min-w-0">
              <BreadcrumbTrail.Provider value={crumbs}>
                {sectionView}
              </BreadcrumbTrail.Provider>
            </div>
          </div>
        ) : (
          <BreadcrumbTrail.Provider value={crumbs}>
            {sectionView}
          </BreadcrumbTrail.Provider>
        )}
      </main>
      {dialog === 'monitoring' && (
        <Suspense fallback={<Loading inline />}>
          <AddMonitoring
            allowGitHub={!demo && !visit}
            initialStep={initialStep ?? undefined}
            demo={Boolean(demo)}
            close={() => dispatch({ type: 'dialog-closed' })}
            start={(action, target, both) => {
              const section =
                action === 'new-monitor' ? 'monitors' : 'infrastructure';
              dispatch({
                type: 'command-selected',
                command: {
                  section,
                  action,
                  target: target ?? null,
                  both: both ?? false,
                },
              });
              location.hash = section;
            }}
          />
        </Suspense>
      )}
      {dialog === 'demo' && demo && (
        <Dialog
          title="Interactive demo"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <p>All data is simulated. Your changes reset on reload.</p>
          <div className="actions">
            <Button asChild variant="secondary">
              <a href="/demo">Reset demo</a>
            </Button>
            <Button asChild variant="primary">
              <a href="/app?signup">Create account</a>
            </Button>
          </div>
        </Dialog>
      )}
      {(dialog === 'passkeys' || dialog === 'backup') && !demo && !visit && (
        <Dialog
          title="Passkeys &amp; email"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <Passkeys request={request} backup={dialog === 'backup'} />
        </Dialog>
      )}
      {dialog === 'new-project' && organization && (
        <Dialog
          title="New project"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <p>
            A project has its own monitors, servers, alerts and status page.
            Every owner and admin of {organization.name} can open it; choose
            which members can under Organization.
          </p>
          <ActionForm
            label="Create project"
            close={() => dispatch({ type: 'dialog-closed' })}
            submit={async (data) => {
              const created = await api<{ slug: string }>(
                '/organization/projects',
                'POST',
                { name: field(data, 'name').trim() },
              );
              await accountAction('/workspace/select', {
                slug: created.slug,
              });
            }}
          >
            <label>
              Project name
              <Input
                name="name"
                maxLength={60}
                placeholder="Billing"
                autoComplete="off"
                required
              />
            </label>
          </ActionForm>
        </Dialog>
      )}
      {dialog === 'new-workspace' && (
        <Dialog
          title="New workspace"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <p>
            You become its owner and it starts with one project. Your other
            workspaces stay as they are.
          </p>
          <ActionForm
            label="Create workspace"
            close={() => dispatch({ type: 'dialog-closed' })}
            submit={async (data) => {
              const created = await api<{ project: { slug: string } }>(
                '/organizations',
                'POST',
                { name: field(data, 'name').trim() },
              );
              await accountAction('/workspace/select', {
                slug: created.project.slug,
              });
            }}
          >
            <label>
              Workspace name
              <Input
                name="name"
                maxLength={60}
                placeholder="Acme client work"
                autoComplete="off"
                required
              />
            </label>
          </ActionForm>
        </Dialog>
      )}
      {dialog === 'link' && (
        <Dialog
          title="Claim a project with a legacy key"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <p>
            Use the original key of an unclaimed project or one you already own.
            This adds it to your account and opens it. Invitations and developer
            keys cannot claim ownership.
          </p>
          <ActionForm
            label="Claim project"
            close={() => dispatch({ type: 'dialog-closed' })}
            submit={async (data) => {
              try {
                await guarded('/app/auth/workspace/link', 'POST', {
                  key: field(data, 'key').trim(),
                });
              } catch (err) {
                if (
                  err instanceof HttpError &&
                  [400, 404, 409].includes(err.status)
                )
                  throw new Error(
                    err.status === 409
                      ? 'This project already belongs to another account.'
                      : 'Check the original project key and try again.',
                  );
                deny();
                return;
              }
              if (retire()) {
                announceChange('session');
                location.replace('/app');
              }
            }}
          >
            <label>
              Legacy project key
              <Input
                name="key"
                type="password"
                autoComplete="off"
                maxLength={47}
                required
              />
            </label>
          </ActionForm>
        </Dialog>
      )}
      {dialog === 'quick' && (
        <Dialog
          title="Quick actions"
          close={() => dispatch({ type: 'dialog-closed' })}
        >
          <label>
            Find a section
            <Input
              data-initial-focus
              type="search"
              onKeyDown={(e) => {
                if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  dispatch({ type: 'dialog-closed' });
                }
              }}
              placeholder="Try link monitor, AWS or API key"
              value={search}
              onChange={(event) =>
                dispatch({
                  type: 'search-changed',
                  value: event.target.value,
                })
              }
            />
          </label>
          {!destinations.length && !matches.length && (
            <p role="status">
              No actions found.{' '}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => dispatch({ type: 'search-changed', value: '' })}
              >
                Clear search
              </Button>
            </p>
          )}
          <div className="actions">
            {destinations.map((key) => (
              <Button asChild key={key} variant="secondary" size="sm">
                <a
                  href={'#' + key}
                  onClick={() => dispatch({ type: 'dialog-closed' })}
                >
                  {sections[key].label}
                </a>
              </Button>
            ))}
            {matches.map((item) => (
              <Button
                asChild
                key={item.label}
                variant="secondary"
                className="task-choice"
              >
                <a
                  href={item.hash ?? '#' + item.section}
                  onClick={(event) => {
                    if (
                      event.ctrlKey ||
                      event.metaKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    if (item.step) {
                      event.preventDefault();
                      dispatch({ type: 'monitoring-opened', step: item.step });
                      return;
                    }
                    dispatch({
                      type: 'command-selected',
                      command: item.action
                        ? {
                            section: item.section,
                            action: item.action,
                            target: null,
                            both: false,
                          }
                        : null,
                    });
                  }}
                >
                  {item.label}
                  <small>
                    {sections[item.section].label} · {item.detail}
                  </small>
                </a>
              </Button>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  );
  return visit ? (
    dashboard
  ) : (
    <ActivityFeed api={api} demo={Boolean(demo)}>
      {dashboard}
    </ActivityFeed>
  );
}

// Dates and exact times in UTC (the default) or the browser's own zone.
// Drag the rail's edge, or focus it and use the arrow keys; double-click resets.
// Dragging writes the width straight to the shell, then saves it once on release.
function RailResizer({
  width,
  resize,
}: {
  width: number;
  resize(rem: number): void;
}) {
  return (
    <div
      className="rail-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuemin={railWidths.min}
      aria-valuemax={railWidths.max}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onDoubleClick={() => resize(railWidths.default)}
      onKeyDown={(event) => {
        const next =
          event.key === 'ArrowLeft'
            ? width - 1
            : event.key === 'ArrowRight'
              ? width + 1
              : event.key === 'Home'
                ? railWidths.min
                : event.key === 'End'
                  ? railWidths.max
                  : null;
        if (next === null) return;
        event.preventDefault();
        resize(next);
      }}
      onPointerDown={(event) => {
        const handle = event.currentTarget;
        const shell = handle.closest<HTMLElement>('.react-dashboard');
        if (event.button !== 0 || !shell) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const rem = parseFloat(
          getComputedStyle(document.documentElement).fontSize,
        );
        const left = shell.getBoundingClientRect().left;
        let next = width;
        shell.dataset.resizing = '';
        const move = (moved: PointerEvent) => {
          next = Math.min(
            railWidths.max,
            Math.max(railWidths.min, (moved.clientX - left) / rem),
          );
          shell.style.setProperty('--rail-width', next + 'rem');
        };
        const end = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          delete shell.dataset.resizing;
          resize(next);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
      }}
    />
  );
}

// Collapsed, the rail is icons only: each one names itself on hover or focus,
// to the right of the rail. Open, the row's own text says it.
function RailTip({
  label,
  show,
  children,
}: {
  label: string;
  show: boolean;
  children: ReactElement;
}) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
