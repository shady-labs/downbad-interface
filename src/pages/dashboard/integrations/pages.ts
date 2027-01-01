// Integrations is one dashboard section (#developers) shown as four sidebar
// pages. Existing links such as #developers?api or #developers?approvals keep
// working: each address belongs to exactly one page.
export type IntegrationPage = 'agents' | 'api' | 'widgets' | 'activity';

export const integrationPages: {
  page: IntegrationPage;
  label: string;
  hash: string;
}[] = [
  { page: 'agents', label: 'AI agents', hash: '#developers?mcp' },
  { page: 'api', label: 'API & CLI', hash: '#developers?automation' },
  { page: 'widgets', label: 'Widgets', hash: '#developers?widgets' },
  { page: 'activity', label: 'Activity', hash: '#developers?approvals' },
];

const pageOf: Record<string, IntegrationPage> = {
  mcp: 'agents',
  skills: 'agents',
  connections: 'agents',
  automation: 'api',
  api: 'api',
  cli: 'api',
  config: 'api',
  explorer: 'api',
  deployments: 'api',
  widgets: 'widgets',
  approvals: 'activity',
  audit: 'activity',
};

/** The Integrations page an address opens; AI agents when it names none. */
export function integrationPage(hash: string): IntegrationPage {
  const [section, query = ''] = hash.slice(1).split('?');
  if (section !== 'developers') return 'agents';
  return pageOf[query.split('&')[0] ?? ''] ?? 'agents';
}
