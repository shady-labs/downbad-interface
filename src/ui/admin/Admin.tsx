import Reports from './Reports';
import type { AdminOverview } from '../shared/contracts';
import { Input } from '../shared/controls';
import { useCallback, useEffect, useState } from 'react';
import { ActionForm, Brand, Heading, Loading, Modal, Pill, Table, field, time } from '../shared/components';
import { errorMessage } from '../shared/http';
import { AccessState, useAccess } from '../shared/access';
import { ThemeButton } from '../shared/preferences';
import { useResource } from '../shared/useResource';

const tabs = { overview: 'Overview', workspaces: 'Workspaces', users: 'Users', fleet: 'Infrastructure', monitoring: 'Monitoring', audit: 'Audit log', reports: 'Reports' };
type Tab = keyof typeof tabs;
type Action = 'policy' | 'capacity' | 'suspend' | 'restore' | 'revoke' | 'grant-admin' | 'revoke-admin';
const labels: Record<Action, string> = {
  policy: 'Save settings', capacity: 'Save limit', suspend: 'Suspend account', restore: 'Restore account',
  revoke: 'Revoke sessions', 'grant-admin': 'Grant God Mode', 'revoke-admin': 'Revoke God Mode',
};

type Visit = {workspace:string; kind?:'server'|'monitor'; id?:string; name?:string};
const filters = ['#monitoring?late','#monitoring?failed','#fleet?missing','#workspaces?incidents'];
function activeFilter(){return filters.includes(location.hash)?location.hash.split('?')[1]:'';}
const effects:Record<string,string>={
  'grant-admin':'This allows entry into every workspace.', 'revoke-admin':'This removes platform-wide administration.',
  suspend:'This blocks sign-in and ends access to the dashboard.', restore:'This lets the account sign in again.',
  revoke:'This signs the user out of all sessions. Their account stays active.',
};
function selectedReport() {
  return location.hash.startsWith('#reports?') ? location.hash.slice('#reports?'.length) : '';
}
function activeTab(): Tab {
  const slug = location.hash.slice(1).split('?')[0];
  return Object.hasOwn(tabs, slug) ? slug as Tab : 'overview';
}
function percent(used: number, total: number) { return total ? Math.floor(100 * used / total) + '%' : '—'; }

export default function Admin() {
  const access = useAccess();
  if (access.message !== undefined) return <AccessState message={access.message} admin/>;
  return <AdminView {...access}/>;
}

function AdminView({request, retire}: ReturnType<typeof useAccess>) {
  const [tab, setTab] = useState(activeTab);
  const [report, setReport] = useState(selectedReport);
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<{ kind: Action; target: string }>();
  const [visitTarget, setVisit] = useState<Visit>();
  const [filter,setFilter]=useState(activeFilter);
  const [receipt,record]=useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const load = useCallback((signal: AbortSignal) =>
    request<AdminOverview>('/admin/overview', 'GET', undefined, signal), [request]);
  const { data, error, refresh } = useResource(load, 0, 30000, tab !== 'reports');
  useEffect(() => {
    function hash() { setTab(activeTab()); setReport(selectedReport()); setFilter(activeFilter()); setQuery(''); record(''); setVisit(undefined); setAction(undefined); }
    window.addEventListener('hashchange', hash);
    return () => {
      window.removeEventListener('hashchange', hash);
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    const expiry = setTimeout(() => { if (retire()) location.replace('/app?admin-login'); }, Math.max(0, data.until - data.now));
    return () => clearTimeout(expiry);
  }, [data, retire]);

  async function enter({workspace:target,kind,id}:Visit) {
    setBusy(true); setFailure('');
    try {
      const visit = await request<{ id: string }>('/admin/manage', 'POST', { action: 'enter', target });
      const destination=kind==='server'?'#infrastructure?server=':kind==='monitor'?'#monitors?monitor=':'';
      const origin=filters.includes(location.hash)?location.hash:'#'+tab;
      if (retire()) location.assign('/admin/workspace/' + encodeURIComponent(visit.id) +
        '?from='+encodeURIComponent(origin)+(destination&&id?destination+encodeURIComponent(id):''));
    } catch (error) { setFailure(errorMessage(error)); setBusy(false); }
  }
  const visit = (workspace:string,kind?:Visit['kind'],row?:{id:string;name:string}) =>
    kind&&!row?.id ? <span>Refresh to open</span> :
      <button className="button secondary compact" disabled={busy} onClick={() => setVisit({workspace,kind,id:row?.id,name:row?.name})}>
        {kind?'Open '+kind:'Enter workspace'}</button>;
  const chosen=visitTarget && data?.workspaces.some(w=>w.slug===visitTarget.workspace) && (!visitTarget.kind||
    (visitTarget.kind==='server'?data.servers:data.monitors).some(r=>r.id===visitTarget.id && r.workspace===visitTarget.workspace && r.name===visitTarget.name));
  const control = (kind: Action, target: string, label = labels[kind]) =>
    <button className="button quiet compact" onClick={() => setAction({ kind, target })}>{label}</button>;
  const selected = data?.workspaces.find(item => item.slug === action?.target);
  const subject = data?.users.find(item => item.id === action?.target);
  const workspaceName = (slug: string) => data?.workspaces.find(item => item.slug === slug)?.name ?? slug;
  const match = (item: object, workspace?: string) => [...Object.values(item), workspace ? workspaceName(workspace) : ''].join(' ')
    .toLowerCase().includes(query.trim().toLowerCase());
  const close = () => setAction(undefined);

  const servers=data?.servers.filter(row=>match(row,row.workspace)&&(filter!=='missing'||!row.seen||data.now-Number(row.seen)>90000))??[];
  const monitors=data?.monitors.filter(row=>match(row,row.workspace)&&(filter!=='late'||(!row.paused&&row.due!=null&&row.due<data.now-90000)))??[];
  const deliveries=data?.deliveries.filter(row=>match(row,row.workspace)&&(filter!=='failed'||row.state==='failed'))??[];
  const spaces=data?.workspaces.filter(row=>match(row)&&(filter!=='incidents'||row.incidents>0))??[];
  return <>
    <header><Brand href="/app" /><strong>God Mode</strong><span id="actor" className="metric">{data && '@' + data.handle}</span>
      <ThemeButton /><a className="button secondary compact" href="/app" onClick={() => retire()}>Exit admin</a></header>
    <main>
      <nav id="tabs" aria-label="Administration">{(Object.keys(tabs) as Tab[]).map(key =>
        <a key={key} href={'#' + key} aria-current={key === tab ? 'page' : undefined}>{tabs[key]}</a>)}</nav>
      {tab !== 'reports' && <Heading title={tabs[tab]} description={data ? 'Updated ' + time(data.now) + ' · Access until ' + time(data.until) : 'Verifying access…'}>
        <button className="button secondary" onClick={refresh}>Refresh</button>
      </Heading>}
      {receipt && <p role="status">{receipt}</p>}
      {(error || failure) && <p role="alert">{failure || error}</p>}
      {!data && !error && <Loading inline label="Loading admin dashboard…" />}
      {tab !== 'overview' && tab !== 'reports' && <label>Filter results<Input id="search" type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>}
      {tab === 'reports' && error && <button className="button" onClick={refresh}>Retry access check</button>}
      {data && <section id="results">
        {tab === 'reports' && !error && <Reports key={report} slug={report} request={request}/>}
        {tab === 'overview' && <>
          <section className="card card-body">
            <h2>Needs attention</h2>
            <div className="actions">
              <a href="#fleet?missing">{data.servers.filter(s=>!s.seen||data.now-s.seen>90000).length} missing reports</a>
              <a href="#monitoring?late">{data.settings.overdue??'—'} late checks</a>
              <a href="#monitoring?failed">{(data.deliveries??[]).filter(row=>row.state==='failed').length} recent delivery failures</a>
            </div>
            <p>Last completed cycle · {time(data.settings.completed)} · Oldest due notification · {data.settings.oldest_due?time(data.settings.oldest_due):'None'}</p>
            {!!data.settings.last_failure && <p role="status">Recent processing failure · {time(data.settings.last_failure)}</p>}
          </section>
          <div className="god-stats">{[['Users', data.users.length], ['Workspaces', data.workspaces.length], ['Monitors', data.monitors.length],
            ['Servers', data.servers.length], ['Open incidents', data.workspaces.reduce((total, row) => total + Number(row.incidents), 0)]].map(([label, value]) =>
            <div key={label}><a href={'#'+({Users:'users',Workspaces:'workspaces',Monitors:'monitoring',Servers:'fleet'}[String(label)]??'workspaces?incidents')}>{label}<strong>{value}</strong></a></div>)}</div>
          <section className="card god-health"><Pill state="operational">API online</Pill><Pill state="operational">Database online</Pill>
            <Pill state={data.worker ? 'operational' : 'down'}>{data.worker ? 'Worker online' : 'Worker overdue'}</Pill>
            <span className="metric">Worker heartbeat · {time(data.settings.heartbeat)}</span>
            <details><summary>Capacity settings</summary>{control('capacity', '', 'Account cap · ' + data.settings.capacity)}</details></section>
        </>}
        {filter && <p><a href={'#'+tab}>Show all {tabs[tab].toLowerCase()} →</a></p>}
        {tab === 'workspaces' && <Table title={filter==='incidents'?'Open incidents by workspace · '+spaces.reduce((n,w)=>n+Number(w.incidents),0):'Workspaces'} columns={['Workspace', 'Owner', 'Monitors', 'Servers', 'Hooks', 'Open incidents', 'Manage']}
          rows={spaces.map(row => ({ id: row.slug, cells: [
            <><strong>{row.name}</strong><small>{row.slug}</small></>, row.handle ? '@' + row.handle : 'Unlinked',
            row.monitors + ' / ' + row.monitor_limit, row.servers + ' / ' + row.server_limit, row.hooks + ' / ' + row.hook_limit,
            row.incidents, <div className="actions">{control('policy', row.slug, 'Settings')}{visit(row.slug)}</div>,
          ] }))} />}
        {tab === 'users' && <Table title="Accounts" columns={['User', 'Created', 'Sessions', 'Access', 'Manage']}
          rows={data.users.filter(row => match(row)).map(row => ({ id: row.id, cells: [
            <><strong>@{row.handle}</strong><small>{row.name}</small></>, time(row.created), row.sessions,
            <Pill state={row.suspended ? 'down' : 'operational'}>{row.owner ? 'Owner' : row.admin ? 'Admin' : row.suspended ? 'Suspended' : 'Active'}</Pill>,
            row.owner ? 'Protected' : row.admin ? (data.canManageAdmins ? control('revoke-admin', row.id) : 'Protected') :
              <details><summary>Manage access</summary><div className="actions">{data.canManageAdmins && !row.suspended && control('grant-admin', row.id)}
                {control('revoke', row.id)}{control(row.suspended ? 'restore' : 'suspend', row.id)}</div></details>,
          ] }))} />}
        {tab === 'fleet' && <div className="actions">
          <button className="button compact" aria-pressed={filter==='missing'} onClick={()=>location.hash='fleet?missing'}>Needs attention</button>
          <button className="button compact" aria-pressed={!filter} onClick={()=>location.hash='fleet'}>All servers</button>
        </div>}
        {tab === 'fleet' && <Table title="Servers" columns={['Server', 'Workspace', 'Agent', 'CPU', 'Memory', 'Disk', 'Last report', 'Manage']}
          rows={servers.sort((a,b)=>(a.seen||0)-(b.seen||0)).map((row, index) => ({ id: row.id ?? String(index), cells: [
            row.name, workspaceName(row.workspace), <Pill state={!row.seen ? 'pending' : data.now - Number(row.seen) > 90000 ? 'offline' : 'online'} />,
            row.cpu == null ? '—' : row.cpu + '%', percent(row.used, row.memory), percent(row.disk_used, row.disk), time(row.seen), visit(row.workspace,'server',row),
          ] }))} />}
        {tab === 'monitoring' && <>
          {filter!=='failed' && <Table title={filter==='late'?'Late checks':'Monitor health'} columns={['Monitor', 'Workspace', 'Status', 'Failures', 'Last check', 'Manage']}
            rows={monitors.map((row, index) => ({ id: row.id ?? String(index), cells: [
              <><strong>{row.name}</strong><small>{row.kind}</small></>, workspaceName(row.workspace), <Pill state={row.paused ? 'paused' : row.state} />,
              row.failures, time(row.checked), visit(row.workspace,'monitor',row),
            ] }))} />}
          {filter!=='late' && <Table title={filter==='failed'?'Recent delivery failures':'Latest deliveries'} columns={['Workspace', 'Event', 'State', 'Attempts', 'Created']}
            rows={deliveries.map((row, index) => ({ id: row.id ?? String(index), cells: [
              workspaceName(row.workspace), row.event, <Pill state={row.state} />, row.attempts, time(row.created),
            ] }))} />}
        </>}
        {tab === 'audit' && <Table title="Admin activity" columns={['When', 'Actor', 'Action', 'Target', 'Details']}
          rows={data.audit.filter(row => match(row)).slice(0,100).map((row, index) => ({
            id: row.id ?? String(index), cells: [time(row.created), row.handle ?? 'Former admin', row.action, row.target, <details><summary>Event details</summary>{row.id} · {row.detail}</details>],
          }))} />}
      </section>}
      {visitTarget && <Modal title="Enter workspace?" close={()=>setVisit(undefined)}>
        <p>Visit {workspaceName(visitTarget.workspace)} ({visitTarget.workspace}) as a platform administrator. This visit is recorded.</p>
        {visitTarget.kind && <p>Open {visitTarget.kind} <strong>{visitTarget.name}</strong> · #{visitTarget.id?.slice(0,8)}</p>}
        {!chosen && <p role="alert">Selection unavailable or changed. Refresh and select again.</p>}
        <button className="button primary" disabled={busy||!chosen} onClick={()=>{setVisit(undefined);void enter(visitTarget);}}>Enter workspace</button>
      </Modal>}
    </main>
    {action && data && <Modal title={(action.kind === 'policy' ? selected?.name + ' settings' : labels[action.kind]) + (subject ? ' · @' + subject.handle : '')} close={close}>
      <ActionForm label={labels[action.kind]} close={close} submit={async form => {
        const payload = action.kind === 'policy' ? {
          monitors: Number(field(form, 'monitors')), servers: Number(field(form, 'servers')), hooks: Number(field(form, 'hooks')),
          agentSignup: form.has('agentSignup'), webhookSignup: form.has('webhookSignup'),
        } : action.kind === 'capacity' ? { value: Number(field(form, 'value')) } : {};
        await request('/admin/manage', 'POST', { action: action.kind, target: action.target, ...payload });
        record(labels[action.kind]+' · '+(subject?'@'+subject.handle:selected?.name??'Platform')+' · Completed'); close(); refresh();
      }}>
        {action.kind === 'policy' && selected && <>
          <label>Monitors<Input type="number" name="monitors" min={0} max={100} required defaultValue={selected.monitor_limit} /></label>
          <label>Servers<Input type="number" name="servers" min={0} max={100} required defaultValue={selected.server_limit} /></label>
          <label>Webhooks<Input type="number" name="hooks" min={0} max={25} required defaultValue={selected.hook_limit} /></label>
          <label className="checkbox"><Input type="checkbox" name="agentSignup" defaultChecked={selected.agent_signup} />Allow new agents</label>
          <label className="checkbox"><Input type="checkbox" name="webhookSignup" defaultChecked={selected.webhook_signup} />Allow new webhooks</label>
        </>}
        {action.kind === 'capacity' && <label>Maximum accounts<Input type="number" name="value" min={0} max={10000} required defaultValue={data.settings.capacity} /></label>}
        {subject && <p>Current role · {subject.admin?'Admin':'Member'}. {effects[action.kind]} This change will appear in the audit log.</p>}
      </ActionForm>
    </Modal>}
  </>;
}
