import type { FeatureCommand } from './contracts.ts';
import type { IntegrationPage } from './integrations/pages.ts';

export type FeatureSection =
  'monitors' | 'infrastructure' | 'alerts' | 'status' | 'developers';
// Members and Settings are routed like sections but have their own props;
// both sit in the settings list.
export type DashboardSection = FeatureSection | 'members' | 'settings';

type Dialog =
  | 'link'
  | 'quick'
  | 'passkeys'
  | 'backup'
  | 'demo'
  | 'monitoring'
  | 'new-project'
  | 'new-workspace';

type Command = {
  section: FeatureSection;
  action: FeatureCommand;
  both: boolean;
  target: string | null;
};

type Route = {
  section: DashboardSection;
  github: boolean;
  scheduledJobs: boolean;
  integration: IntegrationPage;
};
export type DashboardState = Route & {
  revision: number;
  dialog: Dialog | null;
  initialStep: 'cloud' | 'ai' | null;
  search: string;
  command: Command | null;
  notice: string;
  menu: boolean;
};

export type DashboardAction =
  | ({ type: 'route-changed' } & Route)
  | { type: 'refreshed' }
  | { type: 'dialog-opened'; dialog: Dialog }
  | { type: 'dialog-closed' }
  | { type: 'quick-actions-opened' }
  | { type: 'monitoring-opened'; step: 'cloud' | 'ai' | null }
  | { type: 'menu-changed'; open: boolean }
  | { type: 'search-changed'; value: string }
  | { type: 'notice-changed'; message: string }
  | { type: 'command-selected'; command: Command | null }
  | { type: 'command-consumed' };

export function createDashboardState(route: Route): DashboardState {
  return {
    ...route,
    revision: 0,
    dialog: null,
    initialStep: null,
    search: '',
    command: null,
    notice: '',
    menu: false,
  };
}

// One event owns each transition. The component performs I/O; this model does not.
export function dashboardReducer(
  state: DashboardState,
  action: DashboardAction,
): DashboardState {
  switch (action.type) {
    case 'route-changed':
      return {
        ...state,
        section: action.section,
        github: action.github,
        scheduledJobs: action.scheduledJobs,
        integration: action.integration,
        menu: false,
      };
    case 'refreshed':
      return { ...state, revision: state.revision + 1 };
    case 'dialog-opened':
      return { ...state, dialog: action.dialog, initialStep: null };
    case 'dialog-closed':
      return { ...state, dialog: null, initialStep: null };
    case 'quick-actions-opened':
      return { ...state, dialog: 'quick', initialStep: null, search: '' };
    case 'monitoring-opened':
      return {
        ...state,
        dialog: 'monitoring',
        initialStep: action.step,
      };
    case 'menu-changed':
      return { ...state, menu: action.open };
    case 'search-changed':
      return { ...state, search: action.value };
    case 'notice-changed':
      return { ...state, notice: action.message };
    case 'command-selected':
      return {
        ...state,
        menu: false,
        dialog: null,
        initialStep: null,
        command: action.command,
      };
    case 'command-consumed':
      return { ...state, command: null };
  }
}
