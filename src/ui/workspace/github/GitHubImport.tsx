import {useCallback, useEffect, useEffectEvent, useRef, useState} from 'react';
import type {GitHubAccount, GitHubDiscovery, GitHubJob, GitHubPlan, GitHubRepo, GitHubService, GitHubStatus} from '../../shared/contracts.ts';
import type {Request} from '../../shared/http.ts';
import {Input} from '../../shared/controls.tsx';
import {useResource} from '../../shared/useResource.ts';
import {takeCallback} from './callback.ts';
import {active, domainChoices, failure, findRepos, githubLink, monitorHref, productionTarget, steps} from './model.ts';
import {Progress, Review, Target} from './Setup.tsx';

type PickerData = {
  status: GitHubStatus; accounts?: GitHubAccount[]; repos?: GitHubRepo[];
  installation?: number; cancelled?: boolean; issue?: ReturnType<typeof failure>;
};
type Screen =
  | {step: 'picker'}
  | {step: 'services'; project: GitHubDiscovery}
  | {step: 'target' | 'review'; project: GitHubDiscovery; service: GitHubService; plan?: GitHubPlan}
  | {step: 'progress'; job: GitHubJob};

const manual = <a className="link-inline" href="#monitors?new=1">Enter a URL instead</a>;

export default function GitHubImport({api, workspace}: {api: Request; workspace: string}) {
  const [screen, show] = useState<Screen>({step: 'picker'});
  const remembered = useRef<number>(undefined);
  const [account, select] = useState<number>();
  const [query, search] = useState('');
  const [revision, reload] = useState(0);
  const [target, enter] = useState('');
  const [selectedRoot, selectRoot] = useState('');
  const [manualOnly, setManual] = useState(false);
  const [issue, report] = useState<ReturnType<typeof failure>>();
  const [busy, working] = useState('');
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const origin = useRef<{button: string; top: number}>(undefined);
  const picker = screen.step === 'picker';

  // Mounting the picker always revalidates authorization and installation.
  // Never replace a removed account with a different one behind the scenes.
  const load = useCallback(async (signal: AbortSignal): Promise<PickerData | null> => {
    if (!picker) return null;
    const callback = takeCallback();
    let status: GitHubStatus = {enabled: false, connected: false, jobs: []};
    try {
      status = await api<GitHubStatus>('/github', 'POST', callback && callback !== 'cancelled'
        ? {action: 'callback', ...callback} : {action: 'status'}, signal);
      if (!status.enabled || !status.connected) return {status, cancelled: callback === 'cancelled'};
      const result = await api<{accounts: GitHubAccount[]; installation?: number}>('/github', 'POST', {action: 'accounts'}, signal);
      const accounts = result.accounts ?? [];
      const last = account ?? remembered.current ?? result.installation ?? status.installation;
      const installation = !last ? accounts[0]?.installation : accounts.find(a => a.installation === last)?.installation;
      if (!installation) return {status, accounts};
      const {repos} = await api<{repos: GitHubRepo[]}>('/github', 'POST', {action: 'repos', installation}, signal);
      return {status, accounts, installation, repos: repos ?? []};
    } catch (error) {
      return {status, issue: failure(error), cancelled: !!callback && !status.connected};
    }
  }, [api, account, picker]);
  // Key the resource by its revision so previous permissions never paint while refreshing.
  const read = useCallback(async (signal: AbortSignal) => ({value: await load(signal), revision, load}), [load, revision]);
  const {data} = useResource(read, revision);
  const lists = data?.revision === revision && data.load === load ? data.value : null;
  const status = lists?.status;
  const manage = githubLink(status?.manage, 'manage');
  const error = issue ?? lists?.issue;

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const button = picker && lists && origin.current && document.getElementById(origin.current.button);
    if (button && origin.current) {
      button.focus({preventScroll: true});
      heading.current?.closest('main')?.scrollTo(0, origin.current.top);
      origin.current = undefined;
    } else if (!picker || lists) {
      heading.current?.focus();
      heading.current?.scrollIntoView({block: 'nearest'});
    }
  }, [screen.step, lists, picker]);

  function navigate(next: Screen) {
    pending.current?.abort();
    pending.current = null;
    working('');
    report(undefined);
    if (next.step === 'picker') reload(i => i+1);
    show(next);
  }
  function back() { navigate({step: 'picker'}); }
  function remember(id: string) {
    origin.current = {button: id, top: heading.current?.closest('main')?.scrollTop ?? 0};
    remembered.current = lists?.installation;
  }

  async function run<T>(label: string, payload: object, done: (result: T) => void) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    working(label);
    report(undefined);
    try {
      const result = await api<T>('/github', 'POST', payload, controller.signal);
      if (!controller.signal.aborted) done(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      const next = failure(err);
      if (['expired', 'access', 'changed', 'conflict', 'disabled'].includes(next.kind)) back();
      report(next);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        working('');
      }
    }
  }
  function connect() {
    void run<{url: string}>('Opening GitHub…', {action: 'connect'}, response => {
      const link = githubLink(response.url, 'connect');
      if (!link) throw new Error();
      location.assign(link);
    });
  }
  function discover(repo: GitHubRepo) {
    remember('repo-' + repo.id);
    void run<GitHubDiscovery>('Finding services…', {action: 'discover', installation: repo.installation, repo: repo.id}, project => {
      if (project.repo.id !== repo.id || project.repo.installation !== repo.installation) throw new Error();
      selectRoot('');
      navigate({step: 'services', project});
    });
  }
  function choose(project: GitHubDiscovery, service: GitHubService) {
    const choices = domainChoices(project, service.root);
    selectRoot(service.root);
    enter(choices.length === 1 ? choices[0]?.origin ?? '' : '');
    setManual(service.kind === 'manual' || (service.kind === 'pr' && !project.repo.write));
    navigate({step: 'target', project, service});
  }
  const progress = (job: GitHubJob) => navigate({step: 'progress', job});
  const repos = findRepos(lists?.repos ?? [], query);
  const project = 'project' in screen ? screen.project : undefined;
  const title = {picker:'Import from GitHub', services:'Choose a service', target:'Production URL', review:'Review setup', progress:'Setup progress'}[screen.step];
  const previous = () => {
    if (screen.step === 'target') navigate({step: 'services', project: screen.project});
    else if (screen.step === 'review') navigate({...screen, step: 'target', plan: undefined});
    else back();
  };
  return <section aria-label="GitHub setup" className="grid grid-cols-[minmax(0,1fr)] max-w-[52rem] mx-auto gap-4 [overflow-wrap:anywhere] [&_*]:min-w-0 [&_.button]:whitespace-normal! [&_.button]:max-w-full [&_.button]:text-center [&_p]:m-0 [&_h3]:m-0">
    <div className="actions">
      {picker ? <a href="#monitors" className="link-inline">← Monitors</a> :
        <button className="button quiet compact" disabled={!!busy} onClick={previous}>← Back</button>}
      <small>Workspace · {workspace}</small>
    </div>
    <h1 ref={heading} tabIndex={-1} className="text-[clamp(1.35rem,4vw,2.2rem)] m-0">{title}</h1>
    {project && <p><b>{project.repo.name}</b> · {project.repo.branch} · {project.sha.slice(0, 8)}</p>}
    {lists?.cancelled && <p role="status">GitHub connection didn’t finish. Connect again to retry.</p>}
    {!!busy && <p role="status">{busy}</p>}
    {error && <div role="alert" className="grid gap-2">
      <p>{error.message}</p>
      <div className="actions">
        {['expired','access'].includes(error.kind) && <button className="button secondary compact" disabled={!!busy} onClick={connect}>Reconnect GitHub</button>}
        {picker && lists?.issue && <button className="button secondary compact" onClick={back}>Refresh</button>}
      </div>
    </div>}
    {picker && !lists && <p role="status">Checking access…</p>}
    {picker && status && !lists?.issue && (!status.enabled ?
      <p>GitHub import isn’t enabled for this workspace. You can still monitor a public URL.</p> :
      !status.connected ? <div className="card card-body grid gap-4">
        <h3>Connect your GitHub account</h3>
        <p>Grant access only to selected repositories. We list their names and read project files when you choose one.</p>
        <p>We only write a branch and pull request when you approve the diff. You control merging and deployment.</p>
        <div><button className="button primary" onClick={connect} disabled={!!busy}>Connect GitHub</button></div>
      </div> : <>
        {!!lists?.accounts?.length ? <>
          <div className="grid gap-3 above-38rem:grid-cols-2">
            <label>GitHub account<select className="console-input" disabled={!!busy} value={lists.installation ?? ''}
              onChange={event => {select(Number(event.target.value));search('');report(undefined);origin.current = undefined;}}>
              <option value="" disabled>Choose an account</option>
              {lists.accounts.map(item => <option value={item.installation} key={item.installation}>{item.login}</option>)}
            </select></label>
            <label>Search repositories<Input type="search" value={query} autoComplete="off" disabled={!!busy || !lists.installation} onChange={event => search(event.target.value)}/></label>
          </div>
          {!lists.installation ? <p role="status">The last account is unavailable. Choose another account.</p> :
            !lists.repos?.length ? <p role="status">No repositories granted. Select repositories in GitHub, then refresh.</p> :
            !repos.length ? <p role="status">No matching repositories. Try a different name.</p> :
            <div className="card px-4 divide-y divide-line [border-style:solid]">
              {repos.map(repo => {
                const pending = repo.jobs?.find(active) ?? repo.jobs?.find(j=>j.state === 'failed');
                const state = pending && steps[pending.state];
                return <article key={repo.id} className="flex justify-between items-center gap-2 py-3 below-40rem:flex-col below-40rem:items-stretch">
                  <div className="grid gap-1"><b>{repo.name}</b>
                    <small>{repo.private?'Private':'Public'}{repo.language && ' · '+repo.language}{!repo.write && ' · Read only'}{state && ' · '+state}</small>
                  </div>
                  <div className="actions">
                    {pending && <button className="button secondary compact" disabled={!!busy} onClick={()=>{remember('repo-'+repo.id);progress(pending);}}>{pending.state === 'failed' ? 'View stopped setup' : 'Resume setup'}</button>}
                    {repo.jobs?.map(job => job.state === 'ready' && job.monitor && <div key={job.id} className="grid gap-1">
                      <a className="link-inline" href={monitorHref(job.monitor)}>View monitor · {job.root}</a>
                      {job.result && <button className="button secondary compact" disabled={!!busy} onClick={()=>{remember('repo-'+repo.id);progress(job);}}>View first result · {job.root}</button>}
                    </div>)}
                    <button className="button secondary compact" id={'repo-'+repo.id} disabled={!!busy} onClick={()=>discover(repo)}>{repo.jobs?.length ? 'Choose service' : 'Monitor'}</button>
                  </div>
                </article>;
              })}
            </div>}
        </> : <p>Install the GitHub App on the repositories you want to monitor, then refresh. Waiting for organization approval? Ask an owner.</p>}
        <div className="actions">{manage && <a className={lists?.accounts?.length ? "link-inline" : "button primary"} href={manage} target="_blank" rel="noopener noreferrer">{lists?.accounts?.length ? "Manage GitHub access ↗" : "Install GitHub App ↗"}</a>}
          <button className="button secondary compact" disabled={!!busy} onClick={back}>Refresh</button>
        </div>
      </>)}
    {picker && status?.connected && <details><summary>Disconnect GitHub</summary>
      <p>Stop pending setup in this workspace. Existing monitors and pull requests stay in place.</p>
      <button className="button danger compact" disabled={!!busy} onClick={()=>void run('Disconnecting…', {action:'disconnect'}, ()=>{remembered.current=undefined;select(undefined);search('');back();})}>Confirm disconnect</button>
    </details>}
    {screen.step === 'services' && <div className="grid gap-3">
      {!screen.project.services?.length && <p>No supported service found. You can monitor the deployed URL directly.</p>}
      {screen.project.services?.map(service=>{
        const job = screen.project.repo.jobs?.find(j => j.root === service.root && (active(j) || j.state === 'ready' || j.state === 'failed'));
        return <article className="card card-body grid gap-2" key={service.root}>
          <b>{service.root} · {service.framework}</b>
          <small>{service.route ?? (service.kind === 'worker' ? 'Background worker' : 'Enter a deployed URL')}</small>
          <div className="actions">
            {job?.monitor ? <a href={monitorHref(job.monitor)} className="button secondary">View monitor</a>
              : job ? <button className="button secondary" onClick={()=>progress(job)}>{job.state==='failed'?'View stopped setup':'Resume setup'}</button>
              : <button className="button secondary" aria-pressed={selectedRoot === service.root} onClick={()=>choose(screen.project, service)}>Select {service.root}</button>}
          </div>
        </article>;
      })}
    </div>}
    {screen.step === 'target' && <Target key={screen.service.root} project={screen.project} service={screen.service} target={target} enter={enter}
      manual={manualOnly} setManual={setManual} busy={!!busy} review={()=>{
        const {repo, sha} = screen.project;
        void run<GitHubPlan>('Reviewing target…', {action:'plan', installation:repo.installation, repo:repo.id, sha, name:repo.name, branch:repo.branch,
          root:screen.service.root, target:productionTarget(target, manualOnly ? undefined : screen.service.route), manual:manualOnly}, plan=>navigate({...screen,step:'review',plan}));
      }}/>}
    {screen.step === 'review' && screen.plan && <Review plan={screen.plan} service={screen.service} busy={!!busy}
      commit={()=>void run<GitHubJob>('Starting setup…', {action:'commit',id:screen.plan?.id}, progress)}/>}
    {screen.step === 'progress' && !issue && !busy && active(screen.job) &&
      <Poll key={screen.job.id+':'+screen.job.state} api={api} job={screen.job} result={next=>show({step:'progress',job:next})}
        problem={error=>{if (['expired','access','changed','disabled','conflict'].includes(error.kind)) back();report(error);}}/>}
    {screen.step === 'progress' && <Progress job={screen.job} paused={!!issue} busy={!!busy} update={action=>void run<GitHubJob>('Updating setup…',{action,id:screen.job.id},progress)} back={back}/>}
    {screen.step !== 'progress' && <div className="actions">{manual}<a className="link-inline" href="/docs#private" target="_blank" rel="noreferrer">Private service? ↗</a></div>}
  </section>;
}

// Wait before polling. A manual update, navigation, or changed permission
// retires this resource. Preserve keyboard focus during background updates.
function Poll({api, job, result, problem}: {
  api: Request; job: GitHubJob; result(job: GitHubJob): void; problem(error: ReturnType<typeof failure>): void;
}) {
  const [misses, setMisses] = useState(0);
  const cadence = job.state === 'opening' ? 4000 : job.state === 'checking' ? 5000 :
    job.state === 'deployment' ? 20000 : 60000;
  const interval = Math.min(60000, cadence * 2 ** misses);
  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const timeout = AbortSignal.timeout(15000);
      const next = await api<GitHubJob>('/github','POST',{action:'refresh',id:job.id},AbortSignal.any([signal, timeout]));
      if (!next || next.id !== job.id) throw new Error();
      return {next};
    } catch (error) { return {error:failure(error)}; }
  }, [api, job.id]);
  const {data} = useResource(load, 0, {interval, deferFirst:true});
  const receive = useEffectEvent(()=>{
    if (data?.next) {
      setMisses(0);
      result(data.next);
    } else if (data?.error) {
      // A background worker can briefly hold the same job lock. Persistent
      // conflicts and authorization failures still require a fresh review.
      if (data.error.kind === 'unavailable' || (data.error.kind === 'conflict' && misses === 0)) {
        setMisses(value=>Math.min(4, value+1));
      } else problem(data.error);
    }
  });
  useEffect(()=>{ receive(); },[data]);
  return misses ? <small role="status">Reconnecting to setup…</small> : null;
}
