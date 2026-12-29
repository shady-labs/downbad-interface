import {computerPrompt, machinePrompt} from '../../shared/machine.ts';
import {useEffect, useState} from 'react';

const tasks = [
  {
    label:'Website', detail:'Check a public URL or port from outside your network.',
    path:'/app#monitors?new=1', manual:'Open New monitor, enter the endpoint and review the check before saving.',
    prompt:'Help me monitor a website using https://pninefive.xyz/get-started.md. Ask for the public endpoint and show the plan first.',
    steps:['Confirm the website and the workspace.', 'Review the URL and check interval.', 'Wait for the first result.'],
  },
  {
    label:'Computer or server', detail:'Check device uptime, CPU, memory and disk.',
    path:'/app#infrastructure', manual:'Check for an existing server first. Choose Add server → This computer or a remote host → Install manually. Run the command privately on that host.',
    prompt:machinePrompt+' Confirm the computer or remote server before installing.',
    steps:['Confirm the host, workspace and coverage.', 'Approve the installation in your browser.', 'Check for a recent agent report. Verify any public check separately.'],
  },
  {
    label:'Project', detail:'Monitor a service from a GitHub repository.',
    path:'/app#monitors?github', manual:'Choose a repository, select a service and review its production URL.',
    prompt:'Monitor this project using https://pninefive.xyz/get-started.md. Show the plan first.',
    steps:['Review the proposed endpoints.', 'Approve only the checks you want.', 'Check the first reading for each endpoint.'],
  },
] as const;

function Prompt({text,steps}:{text:string;steps?:readonly string[]}) {
  const [notice,announce]=useState('');
  const [show,toggle]=useState(false);
  return <div className="terminal min-w-0 p-[clamp(1rem,3vw,2rem)] border border-[#333940] rounded-(--radius-panel) bg-[#101316] text-[#f4f7fa]">
    <small>Copy into your coding assistant</small>
    <pre className="my-4 whitespace-pre-wrap [overflow-wrap:anywhere] [font:.875rem/1.75_var(--mono)]"><code>{text}</code></pre>
    <div className="agent-tasks flex flex-wrap gap-2">
      <button className="button primary" onClick={async()=>{
        try {await navigator.clipboard.writeText(text);announce('Copied');}
        catch {announce('Select the text to copy it.');}
      }}>Copy prompt</button>
      {steps&&<button className="button secondary" aria-expanded={show} onClick={()=>toggle(!show)}>{show?'Hide example':'Show example'}</button>}
    </div>
    <small className="block mt-2" role="status">{notice}</small>
    {show && steps && <ol className="pl-6 list-decimal leading-[1.6]">{steps.map(line=><li key={line}>{line}</li>)}</ol>}
  </div>;
}

export function AgentSetup(){
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const [index,select]=useState<number>();
  const [mode,setMode]=useState<'assisted'|'manual'>();
  const task=index==null?undefined:tasks[index];
  return <section className="wrap setup ai-setup grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[clamp(1rem,5vw,5rem)] items-start border-b border-line py-12 below-58rem:grid-cols-[minmax(0,1fr)] below-40rem:py-8" id="ai" aria-label="Set up monitoring">
    <div><h2>What do you want to monitor<span>?</span></h2>
      <div className="agent-tasks flex flex-wrap gap-2 mt-6">{tasks.map((item,i)=><button disabled={!ready} key={item.label} className={'button '+(i===index?'primary':'secondary')}
        aria-pressed={i===index} onClick={()=>{select(i);setMode(undefined);}}>{item.label}</button>)}</div>
      <p>Investigating a problem or creating a report? <a href="/app#developers?mcp">Open Integrations →</a></p>
      <noscript><a href="/docs">Read setup instructions →</a></noscript>
    </div>
    <div className="min-w-0 border border-line bg-panel p-5 rounded-(--radius-panel)">
      {!task?<>{tasks.map(item=><div className="mb-3 last:mb-0" key={item.label}><strong>{item.label}</strong><small className="block mt-1 text-muted">{item.detail}</small></div>)}</>:<>
        <strong>{task.detail}</strong>
        <div className="agent-tasks flex flex-wrap gap-2 my-4">{(['assisted','manual'] as const).map(m=>
          <button key={m} className={'button '+(m===mode?'primary':'secondary')} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='assisted'?'Use an assistant':'Set up manually'}</button>)}</div>
        {mode==='assisted'&&<Prompt key={task.label} text={task.prompt} steps={task.steps}/>}
        {mode==='manual'&&<>
          <p>{task.manual}</p>
          <a href={task.path}>Continue in pninefive →</a>
          {task.path==='/app#infrastructure'&&<details className="mt-4"><summary>Windows PC instructions</summary>
            <p>Run the command in administrator PowerShell. Look for pninefive Agent in Services and verify a recent report in Infrastructure.</p>
            <Prompt text={computerPrompt}/>
          </details>}
        </>}
      </>}
    </div>
  </section>;
}
