import {useCallback, useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {ActionForm, Heading, Modal, Pill, Table, field, time} from '../shared/components';
import {Input, Dropdown, Option} from '../shared/controls';
import type {EmailAlerts, EmailRecipient, EmailRule, List, Monitor, Server} from '../shared/contracts';
import {errorMessage, type Request} from '../shared/http';
import {useResource} from '../shared/useResource';
import {emailRule, emailSummary} from './email-rule';

const events:Record<string,string>={verify:'Verification',test:'Test',down:'Outage',recovery:'Recovery',
  infrastructure:'Server issue',infrastructure_recovery:'All clear'};
const path='/email-alerts';
type Targets={servers:Server[];monitors:Monitor[]};
function sameTarget(a?:Server|Monitor,b?:Server|Monitor) {
  return !!a && !!b && a.id===b.id && a.name===b.name &&
    (!('target' in a || 'target' in b) || ('target' in a && 'target' in b && a.target===b.target));
}
type Edit={kind:'new';server?:string}|{kind:'rule';item:EmailRule}|{kind:'recipient';item:EmailRecipient};

function RecipientForm({api,demo,refresh}:{api:Request;demo:boolean;refresh():void}) {
  const [sent,notify]=useState(false);
  return <>
    <ActionForm label={demo?'Simulate verification':'Send verification'} submit={async form=>{
      notify(false);
      await api(path+'/recipients','POST',{email:field(form,'email').trim()});
      notify(true);refresh();
    }}>
      <label>Email address<Input type="email" name="email" required maxLength={254} disabled={demo}
        autoComplete="off" defaultValue={demo?'ops@example.org':''} placeholder="ops@example.org"/></label>
      <p className="hint">{demo?'Demo only · No email will be sent.':'Choose someone who expects an invitation. They must confirm within 30 minutes.'}</p>
    </ActionForm>
    {sent && <p role="status">{demo?'Simulated recipient verified.':'Verification queued. Ask the recipient to open the link and select Verify email. Return here to finish.'}</p>}
  </>;
}

function NewRule({api,demo,recipients,refresh,close,targets,initial,saved}:{
  api:Request;demo:boolean;recipients:EmailRecipient[];targets:Targets;initial?:string;
  refresh():void;close():void;saved():void;
}) {
  type Choice={source:EmailRule['source'];id:string;target?:Server|Monitor};
  const [selection,select]=useState<Choice|undefined>(()=>initial?
    {source:'servers',id:initial,target:targets.servers.find(t=>t.id===initial)}:undefined);
  const {source,id,target}=selection??{source:'servers' as const,id:'',target:undefined};
  const servers=source==='servers';
  const missing=Boolean(id && !sameTarget(target,targets[source].find(t=>t.id===id)));
  const label=id?(target?.name??'Unavailable'):(servers?'All servers':'All monitors');
  const verified=recipients.filter(r=>r.verified);
  const pending=recipients.filter(r=>!r.verified);
  return <Modal title="New email alert" close={close}>
    <label>Source<Dropdown aria-label="Source" value={missing?'missing':selection?source+'/'+id:''} onValueChange={key=>{
      if(key==='missing')return;
      const [group,targetId]=key.split('/');
      const kind=group==='servers'?'servers':'monitors';
      select({source:kind,id:targetId,target:targets[kind].find(t=>t.id===targetId)});
    }}>
      {missing && <Option value="missing">Unavailable</Option>}
      <Option value="servers/">All servers</Option>
      {targets.servers.map(s=><Option key={s.id} value={'servers/'+s.id}>{'Server · '+s.name}</Option>)}
      <Option value="monitors/">All monitors</Option>
      {targets.monitors.map(m=><Option key={m.id} value={'monitors/'+m.id}>{'Monitor · '+m.name}</Option>)}
    </Dropdown></label>
    {missing && <p role="alert">That server or monitor is unavailable. Check your workspace or select another source.</p>}
    {!verified.length && <h3>Who should get alerts?</h3>}
    {recipients.length<10 && (verified.length||pending.length?
      <details><summary>Add recipient</summary><RecipientForm api={api} demo={demo} refresh={refresh}/></details> :
      <RecipientForm api={api} demo={demo} refresh={refresh}/>)}
    {!!pending.length && <p className="hint" role="status">Waiting for verification · {pending.map(r=>r.email).join(', ')}
      <button type="button" className="button quiet compact" onClick={refresh}>Refresh</button></p>}
    {!!verified.length && selection && !missing && <ActionForm label="Save email alert" close={close} submit={async form=>{
      const rule=emailRule(form,source,id,recipients);
      if(target){
        const current=await api<List<Server|Monitor>>('/'+source);
        const item=current.items.find(t=>t.id===target.id);
        if(!sameTarget(target,item))
          throw new Error('The source changed. Close this form and review your selection again.');
      }
      await api(path+'/rules','POST',rule); saved();
    }}>
      <fieldset className="email-recipients"><legend>Recipients</legend>
        {verified.map(r=><label key={r.id} className="checkbox"><Input name="recipient" type="checkbox" value={r.id}/>{r.email}</label>)}
      </fieldset>
      <label>Rule name<Input key={source+id} name="name" maxLength={80} required defaultValue={label.slice(0,80)}/></label>
      <p className="hint">{servers?'Default conditions include offline, high usage, private check and container problems.':'Get a notification when a monitor goes down.'}</p>
      <label className="checkbox"><Input type="checkbox" name="recovery" defaultChecked/>Notify me on recovery</label>
      <details className="email-options"><summary>{servers?'Thresholds and timing':'Timing'}</summary>
        {servers && <>
          <label className="checkbox"><Input type="checkbox" name="offline" defaultChecked/>Server offline</label>
          <label className="checkbox"><Input type="checkbox" name="checks" defaultChecked/>Private check problems</label>
          <label className="checkbox"><Input type="checkbox" name="containers" defaultChecked/>Container problems</label>
          <div className="email-levels">
            {['CPU','Memory','Disk'].map(key=><label key={key}>{key} %<Input type="number" required name={key.toLowerCase()} defaultValue={90} min={0} max={100}/></label>)}
          </div>
          <p className="hint">Use 0 to ignore a resource.</p>
          <label>Minutes above threshold<Input name="sustain" type="number" required min={0} max={60} defaultValue={0}/></label>
          <p className="hint">0 alerts on the first high reading.</p>
        </>}
        <label>Cooldown in minutes<Input name="cooldown" type="number" required min={0} max={1440} defaultValue={5}/></label>
      </details>
    </ActionForm>}
  </Modal>;
}

export function EmailPanel({api,demo,revision,monitors,children}:{
  api:Request;demo:boolean;revision:number;monitors:Monitor[];children:ReactNode;
}) {
  const [edit,open]=useState<Edit>();
  const [pending,setPending]=useState(false);
  const [notice,message]=useState('');
  const [failure,fail]=useState('');
  const [showAll,more]=useState(false);
  const load=useCallback(async (signal:AbortSignal)=>{
    const data=await api<EmailAlerts>(path,'GET',undefined,signal);
    if(!Array.isArray(data.rules) || !Array.isArray(data.recipients) || !Array.isArray(data.deliveries))
      throw new Error('Email alerts are unavailable.');
    const servers=data.configured||data.rules.length?await api<List<Server>>('/servers','GET',undefined,signal):{items:[]};
    return {...data,servers:servers.items};
  },[api]);
  const {data,error,refresh}=useResource(load,revision,edit?.kind==='new'?6000:15000);
  const ready=data?.configured && !error;
  const targets={servers:data?.servers??[],monitors};
  const close=()=>open(undefined);
  useEffect(()=>{
    if(!data)return;
    const server=new URLSearchParams(location.hash.split('?')[1]).get('server');
    if(!server)return;
    history.replaceState(history.state,'','#alerts');
    if(data.configured)open({kind:'new',server});
  },[data]);
  async function act(url:string,method:'PATCH'|'POST'|'DELETE',result:string,body?:object) {
    setPending(true);fail('');message('');
    try { await api(path+url,method,body);message(result);refresh(); }
    catch(e) { fail(errorMessage(e)); }
    finally { setPending(false); }
  }
  return <>
    <Heading title="Alerts" description="Choose how to hear about problems and recovery.">
      <div className="actions">{children}
        {ready && <button className="button primary" onClick={()=>open({kind:'new'})}>New email alert</button>}
      </div>
    </Heading>
    {notice && <p role="status">{notice}</p>}
    {failure && <p role="alert">{failure}</p>}
    {error && <p role="alert">Email alerts unavailable. <button className="button quiet compact" onClick={refresh}>Retry</button></p>}
    {data && <>
      {!data.configured && <p className="hint">Email delivery isn’t configured. You can still create a webhook alert.</p>}
      {demo && <p className="hint">Simulated workspace · Nothing leaves this browser.</p>}
      {!!data.rules.length && <Table title="Email alerts" columns={['Rule','Source','State','Actions']} rows={data.rules.map(rule=>{
        const source=rule.targetId?targets[rule.source].find(t=>t.id===rule.targetId)?.name??'Unavailable':
          rule.source==='servers'?'All servers':'All monitors';
        return {id:rule.id,cells:[<>{rule.name}<small>{rule.recipientIds.map(id=>data.recipients.find(r=>r.id===id)?.email??'Unavailable').join(', ')}</small>
          <details><summary>Conditions</summary>{emailSummary(rule)}</details></>,source,
          <Pill state={rule.enabled?'operational':'paused'}>{rule.enabled?'Enabled':'Disabled'}</Pill>,
          <div className="actions">
            <button className="button secondary compact" disabled={pending||!ready||!rule.enabled} onClick={()=>void act('/rules/'+rule.id+'/test','POST',demo?'Simulated test recorded.':'Test queued. Check Email deliveries.',{})}>Send test</button>
            <button className="button quiet compact" disabled={pending||!!error||(!ready && !rule.enabled)}
              onClick={()=>void act('/rules/'+rule.id,'PATCH','Email rule updated.',{enabled:!rule.enabled})}>{rule.enabled?'Disable':'Enable'}</button>
            <button className="button quiet compact" disabled={pending||!!error} onClick={()=>open({kind:'rule',item:rule})}>Delete</button>
          </div>]};
      })}/>}
      {(ready||data.recipients.length>0) && <details className="card card-body email-list">
        <summary>Recipients · {data.recipients.length}</summary>
        {data.recipients.map(r=><div key={r.id} className="actions">
          <strong>{r.email}</strong>
          <Pill state={r.verified?'operational':'pending'}>{r.verified?'Verified':'Pending'}</Pill>
          {!r.verified && <button className="button secondary compact" disabled={pending||!ready}
            onClick={()=>void act('/recipients','POST','Verification queued.',{email:r.email})}>Resend</button>}
          {data.rules.some(rule=>rule.recipientIds.includes(r.id))?<small>In use</small>:
            <button className="button quiet compact" disabled={pending||!!error} onClick={()=>open({kind:'recipient',item:r})}>Remove</button>}
        </div>)}
        {ready && data.recipients.length<10 && <RecipientForm demo={demo} api={api} refresh={refresh}/>}
      </details>}
      {!!data.deliveries.length && <>
        <Table title="Email deliveries" columns={['Rule','Event','Result','Attempts','Time']} rows={data.deliveries.slice(0,showAll?undefined:3).map(d=>({
          id:d.id,cells:[<>{data.rules.find(rule=>rule.id===d.ruleId)?.name??'Email'}
            <small>{data.recipients.find(r=>r.id===d.recipientId)?.email}</small></>,events[d.event]??d.event,
            <>{d.state==='accepted'?'Accepted by provider':d.state}<small>{d.detail}</small></>,d.attempts,time(d.created)],
        }))}/>
        {data.deliveries.length>3 && <button className="button quiet compact" onClick={()=>more(!showAll)}>{showAll?'Show fewer emails':'All email deliveries'}</button>}
      </>}
      {edit?.kind==='new' && ready && <NewRule api={api} demo={demo} refresh={refresh} initial={edit.server} recipients={data.recipients}
        targets={targets} close={close} saved={()=>{close();refresh();message('Email alert saved. Use Send test to check delivery.');}}/>}
      {edit && edit.kind!=='new' && <Modal title={edit.kind==='rule'?'Delete email alert?':'Remove recipient?'} close={close}>
        <ActionForm label={edit.kind==='rule'?'Delete alert':'Remove recipient'} close={close} submit={async()=>{
          await api(path+'/'+(edit.kind==='rule'?'rules':'recipients')+'/'+edit.item.id,'DELETE');
          close();refresh();message('Removed.');
        }}>
          <p>This removes <strong>{edit.kind==='rule'?edit.item.name:edit.item.email}</strong> from this workspace.</p>
        </ActionForm>
      </Modal>}
    </>}
  </>;
}
