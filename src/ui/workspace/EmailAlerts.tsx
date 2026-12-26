import {useCallback, useState} from 'react';
import {ActionForm, Modal, Pill, Table, field, time} from '../shared/components';
import {Input} from '../shared/controls';
import type {EmailAlerts, EmailRecipient, EmailRule, Monitor, Server} from '../shared/contracts';
import {errorMessage, type Request} from '../shared/http';
import {useResource} from '../shared/useResource';
import type {Source} from './AlertEditor';
import {emailRule, emailSummary} from './email-rule';

const events:Record<string,string>={verify:'Verification',test:'Test',down:'Outage',recovery:'Recovery',
  infrastructure:'Server issue',infrastructure_recovery:'All clear'};
const path='/email-alerts';
type Edit={kind:'rule';item:EmailRule}|{kind:'recipient';item:EmailRecipient};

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

export function NewRule({api,demo,recipients,refresh,close,choice,label,previous,validate,saved}:{
  api:Request;demo:boolean;recipients:EmailRecipient[];choice?:Source;label:string;previous?:EmailRule;
  refresh():void;close():void;validate():Promise<void>;saved(destination:string):Promise<void>;
}) {
  const {source,id}=choice??{source:'servers' as const,id:''};
  const servers=source==='servers';
  const values=previous?.settings;
  const verified=recipients.filter(r=>r.verified);
  const pending=recipients.filter(r=>!r.verified);
  return <>
    {!verified.length && <h3>Who should get alerts?</h3>}
    {recipients.length<10 && (verified.length||pending.length?
      <details><summary>Add recipient</summary><RecipientForm api={api} demo={demo} refresh={refresh}/></details> :
      <RecipientForm api={api} demo={demo} refresh={refresh}/>)}
    {!!pending.length && <p className="hint" role="status">Waiting for verification · {pending.map(r=>r.email).join(', ')}
      <button type="button" className="button quiet compact" onClick={refresh}>Refresh</button></p>}
    {!!verified.length && choice && <ActionForm key={source+id} label={previous?"Save replacement":"Save email alert"} close={close} submit={async form=>{
      const rule=emailRule(form,source,id,recipients);
      await validate();
      await api(path+'/rules','POST',rule);
      await saved(recipients.filter(r=>rule.recipientIds.includes(r.id)).map(r=>r.email).join(', '));
    }}>
      <fieldset className="email-recipients"><legend>Recipients</legend>
        {verified.map(r=><label key={r.id} className="checkbox"><Input name="recipient" type="checkbox" value={r.id} defaultChecked={previous?.recipientIds.includes(r.id)}/>{r.email}</label>)}
      </fieldset>
      <label>Rule name<Input key={source+id} name="name" maxLength={80} required defaultValue={previous?.name??label.slice(0,80)}/></label>
      <p className="hint">{servers?'Default conditions include offline, high usage, private check and container problems.':'Get a notification when a monitor goes down.'}</p>
      <label className="checkbox"><Input type="checkbox" name="recovery" defaultChecked={values?.recovery??true}/>Notify me on recovery</label>
      <details className="email-options"><summary>{servers?'Thresholds and timing':'Timing'}</summary>
        {servers && <>
          <label className="checkbox"><Input type="checkbox" name="offline" defaultChecked={values?.offline??true}/>Server offline</label>
          <label className="checkbox"><Input type="checkbox" name="checks" defaultChecked={values?.checks??true}/>Private check problems</label>
          <label className="checkbox"><Input type="checkbox" name="containers" defaultChecked={values?.containers??true}/>Container problems</label>
          <div className="email-levels">
            {['CPU','Memory','Disk'].map(key=><label key={key}>{key} %<Input type="number" required name={key.toLowerCase()} defaultValue={values?.[key.toLowerCase() as 'memory'|'cpu'|'disk']??90} min={0} max={100}/></label>)}
          </div>
          <p className="hint">Use 0 to ignore a resource.</p>
          <label>Minutes above threshold<Input name="sustain" type="number" required min={0} max={60} defaultValue={values?.sustain??0}/></label>
          <p className="hint">0 alerts on the first high reading.</p>
        </>}
        <label>Cooldown in minutes<Input name="cooldown" type="number" required min={0} max={1440} defaultValue={values?.cooldown??5}/></label>
      </details>
    </ActionForm>}
  </>;
}

export function useEmailAlerts(api:Request, revision:number,editing:boolean) {
  const [edit,open]=useState<Edit>();
  const load=useCallback(async (signal:AbortSignal)=>{
    const data=await api<EmailAlerts>(path,'GET',undefined,signal);
    if(!Array.isArray(data.rules) || !Array.isArray(data.recipients) || !Array.isArray(data.deliveries))
      throw new Error('Email alerts are unavailable.');
    return data;
  },[api]);
  const {data,error,refresh}=useResource(load,revision,editing?6000:15000);
  const ready=data?.configured && !error;
  const close=()=>open(undefined);
  return {data,error,refresh,ready,edit,open,close};
}

export function EmailPanel({api,demo,monitors,email,servers,origin,replace}:{
  api:Request;demo:boolean;monitors:Monitor[];servers:Server[];origin?:Source;replace(rule:EmailRule):void;email:ReturnType<typeof useEmailAlerts>;
}) {
  const {data,error,refresh,ready,edit,open,close}=email;
  const targets={servers,monitors};
  const rules=data?.rules.filter(rule=>!origin||rule.source===origin.source&&(!rule.targetId||rule.targetId===origin.id))??[];
  const deliveries=data?.deliveries.filter(d=>!origin||rules.some(rule=>rule.id===d.ruleId))??[];
  const [pending,setPending]=useState(false);
  const [notice,message]=useState('');
  const [failure,fail]=useState('');
  const [showAll,more]=useState(false);
  async function act(url:string,method:'PATCH'|'POST'|'DELETE',result:string,body?:object) {
    setPending(true);fail('');message('');
    try { await api(path+url,method,body);message(result);refresh(); }
    catch(e) { fail(errorMessage(e)); }
    finally { setPending(false); }
  }
  return <>
    {notice && <p role="status">{notice}</p>}
    {failure && <p role="alert">{failure}</p>}
    {error && <p role="alert">Email alerts unavailable. <button className="button quiet compact" onClick={refresh}>Retry</button></p>}
    {data && <>
      {!data.configured && <p className="hint">Email delivery isn’t configured. You can still create a webhook alert.</p>}
      {demo && <p className="hint">Simulated workspace · Nothing leaves this browser.</p>}
      {!!rules.length && <Table title="Email alerts" columns={['Rule','Source','State','Actions']} rows={rules.map(rule=>{
        const source=rule.targetId?targets[rule.source].find(t=>t.id===rule.targetId)?.name??'Unavailable':
          rule.source==='servers'?'All servers':'All monitors';
        return {id:rule.id,cells:[<>{rule.name}<details><summary>Recipients · {rule.recipientIds.length}</summary>{rule.recipientIds.map(id=>data.recipients.find(r=>r.id===id)?.email??'Unavailable').join(', ')}</details>
          <details><summary>Conditions</summary>{emailSummary(rule)}</details></>,source,
          <Pill state={rule.enabled?'operational':'paused'}>{rule.enabled?'Enabled':'Disabled'}</Pill>,
          <div className="actions">
            <button className="button secondary compact" disabled={pending||!ready||!rule.enabled} onClick={()=>void act('/rules/'+rule.id+'/test','POST',demo?'Simulated test recorded.':'Test queued. Check Email deliveries.',{})}>Send test to {rule.recipientIds.length} {rule.recipientIds.length===1?'recipient':'recipients'}</button>
            <button className="button quiet compact" disabled={pending||!ready} onClick={()=>replace(rule)}>Replace</button>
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
      {!!deliveries.length && <>
        <Table title="Email deliveries" columns={['Rule','Event','Result','Attempts','Time']} rows={deliveries.slice(0,showAll?undefined:3).map(d=>({
          id:d.id,cells:[<>{data.rules.find(rule=>rule.id===d.ruleId)?.name??'Email'}
            <small>{data.recipients.find(r=>r.id===d.recipientId)?.email}</small></>,events[d.event]??d.event,
            <>{d.state==='accepted'?'Accepted by provider · Inbox receipt unknown':['pending','queued'].includes(d.state)?'Queued':d.state==='failed'?'Failed':d.state}<small>{d.detail}</small></>,d.attempts,time(d.created)],
        }))}/>
        {deliveries.length>3 && <button className="button quiet compact" onClick={()=>more(!showAll)}>{showAll?'Show fewer emails':'All email deliveries'}</button>}
      </>}
      {edit && <Modal title={edit.kind==='rule'?'Delete email alert?':'Remove recipient?'} close={close}>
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
