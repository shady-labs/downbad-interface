import { useState, useEffect, useRef } from 'react';
import { ActionForm, Heading, field } from '../shared/components';
import { Dropdown, Input, Option } from '../shared/controls';
import type { EmailAlerts, EmailRule, List, Monitor, Server, Webhook } from '../shared/contracts';
import type { Request } from '../shared/http';
import { NewRule } from './EmailAlerts';

type Kind = EmailRule['source'];
export type Source = {source:Kind; id:string};
export type Editor = {channel?: 'email'|'webhook'; initial?:Source; previous?:Webhook|EmailRule};
export function alertOrigin(hash:string):Source|undefined {
  const query = new URLSearchParams(hash.split('?')[1]);
  if(query.has('server'))return {source:'servers',id:query.get('server')||'missing'};
  if(query.has('monitor'))return {source:'monitors',id:query.get('monitor')||'missing'};
}
export function sameTarget(a?:Server|Monitor,b?:Server|Monitor) {
  return !!a && !!b && a.id===b.id && a.name===b.name &&
    (!('target' in a || 'target' in b) || ('target' in a && 'target' in b && a.target===b.target));
}

export function AlertEditor({stale,emailUnavailable,api,demo,editor,servers,monitors,email,refresh,saved,close}:{
  api:Request;demo:boolean;editor:Editor;servers:Server[];monitors:Monitor[];email?:EmailAlerts;
  stale:boolean;emailUnavailable:boolean;refresh():void;saved(notice:string,scope?:Source):void;close():void;
}){
  const {initial,previous}=editor;
  const active=useRef(true);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  const targets={servers,monitors};
  const [choice,choose]=useState(()=>initial && {...initial,target:targets[initial.source].find(t=>t.id===initial.id)});
  const [channel,setChannel]=useState(editor.channel);
  const server=choice?.source==='servers';
  const missing=!!choice?.id&&!sameTarget(choice.target,targets[choice.source].find(t=>t.id===choice.id));
  const label=choice?.id ? choice.target?.name : choice ? server?'All servers':'All monitors':'Choose a source';
  const wide=!!choice?.id&&server;
  const previousHook=previous && 'event' in previous?previous:undefined;
  async function validate(){
    if(stale || (channel==='email' && emailUnavailable))throw new Error('Refresh the alert sources before saving.');
    if(!choice || missing)throw new Error('Choose a current alert source.');
    if(previous){
      const current='event' in previous?(await api<List<Webhook>>('/webhooks')).items:(await api<EmailAlerts>('/email-alerts')).rules;
      const original=current.find(rule=>rule.id===previous.id);
      if(!original||original.enabled!==previous.enabled)throw new Error('The original rule changed. Review its current state before replacing it.');
    }
    if(choice.id){
      const list=await api<List<Monitor|Server>>('/'+choice.source);
      if(!sameTarget(choice.target,list.items.find(t=>t.id===choice.id)))
        throw new Error('This source changed. Review your selection before saving.');
    }
  }
  async function finish(destination:string){
    const globalHook=channel==='webhook'&&server;
    const scope=choice?.id&&!globalHook?{id:choice.id,source:choice.source}:undefined;
    const receipt=(message:string)=>{
      if(active.current)saved(message+' · '+(globalHook?'All servers':label)+' → '+destination,scope);
    };
    if(previous?.enabled){
      try {await api(('event' in previous?'/webhooks/':'/email-alerts/rules/')+previous.id,'PATCH',{enabled:false});}
      catch {receipt('Replacement saved. Check both rules now. The original may still send duplicate alerts.');return;}
    }
    receipt(previous?'Replacement saved. The original is disabled.':(channel==='email'?'Email alert':'Webhook alert')+' saved. Use Send test to check delivery.');
  }
  return <div className="detail-view">
    {(stale||emailUnavailable&&channel==='email')&&<p role="alert">Unable to refresh sources. Your draft is still here. <button type="button" onClick={refresh}>Retry</button></p>}
    <button className="link-inline" onClick={close}>← Back to alerts</button>
    <Heading title={previous?'Replace alert':'Create alert'} description={demo?'Simulated · Nothing leaves this browser.':'Choose who should hear about a problem.'}/>
    <div className="composer-columns">
      <section className="card card-body compose-fields">
        <label>Source<Dropdown aria-label="Source" value={missing?'missing':choice?choice.source+'/'+choice.id:''} onValueChange={key=>{
          if(key==='missing')return;
          const [kind,id]=key.split('/');
          const source=kind==='servers'?'servers':'monitors';
          choose({source,id,target:targets[source].find(t=>t.id===id)});
        }}>
          {missing&&<Option value="missing">Unavailable</Option>}
          <Option value="servers/">All servers</Option>
          {servers.map(s=><Option key={s.id} value={'servers/'+s.id}>{'Server · '+s.name}</Option>)}
          <Option value="monitors/">All monitors</Option>
          {monitors.map(m=><Option key={m.id} value={'monitors/'+m.id}>{'Monitor · '+m.name}</Option>)}
        </Dropdown></label>
        {missing&&<p role="alert">That server or monitor is unavailable. Choose another source.</p>}
        {!previous&&<div className="actions">
          <button className="button secondary" aria-pressed={channel==='email'} disabled={emailUnavailable||!email?.configured} onClick={()=>setChannel('email')}>Email</button>
          <button className="button secondary" aria-pressed={channel==='webhook'} onClick={()=>setChannel('webhook')}>Webhook</button>
        </div>}
        {(emailUnavailable||!email?.configured)&&channel!=='email'&&<p className="hint">Email is unavailable. You can still create a webhook alert. {emailUnavailable&&<button type="button" onClick={refresh}>Retry</button>}</p>}
        {wide&&<p className="post-audience">Email can target {label} only. Webhooks cover every server in this workspace.</p>}
        {channel==='email'&&email?.configured&&<NewRule api={api} demo={demo} recipients={email.recipients}
          previous={previous&&'settings' in previous?previous:undefined} refresh={refresh} close={close}
          choice={missing?undefined:choice} label={label??''} validate={validate} saved={finish}/>}
        {channel==='webhook'&&choice&&!missing&&<ActionForm key={choice.source+choice.id} label={previous?'Save replacement':'Save webhook alert'} close={close} submit={async form=>{
          if(wide&&!form.has('allServers'))throw new Error('Confirm the wider scope first.');
          await validate();
          await api('/webhooks','POST',{name:field(form,'name'),url:demo?undefined:field(form,'url'),
            monitorId:server||!choice.id?null:choice.id,event:server?'infrastructure':field(form,'event')});
          await finish('Webhook · '+field(form,'name'));
        }}>
          {wide&&<label className="checkbox"><Input type="checkbox" name="allServers" required/>I want alerts for every server in this workspace</label>}
          <label>Name<Input name="name" required maxLength={80} defaultValue={previousHook?.name} placeholder="On-call notification"/></label>
          {!demo&&<label>Webhook URL<Input type="url" required name="url" placeholder="https://example.org/alert" autoComplete="off"/></label>}
          {server?<p>Offline, CPU, memory or disk at 90%, private check and container failures.</p>:
            <label>Events<Dropdown name="event" defaultValue={previousHook?.event==='infrastructure'?'both':previousHook?.event||'both'}>
              <Option value="both">Outage and recovery</Option><Option value="down">Outage</Option><Option value="recovery">Recovery</Option>
            </Dropdown></label>}
        </ActionForm>}
      </section>
      <div className="monitor-side">
        <section className="card card-body compose-fields">
          <h2 className="card-title">Rule summary</h2>
          <strong>{missing?'Source unavailable':channel==='webhook'&&server?'All servers':label}</strong>
          <span>{channel==='webhook'?'Webhook · HTTPS POST':channel==='email'?'Email · Verified recipients':'Choose a channel'}</span>
          {previous?<p className="post-audience">Saving enables a new rule. {previous.enabled?'We then disable '+previous.name+'. Both rules may send briefly.':'The original stays disabled.'} {previousHook&&'Enter the destination URL again.'}</p>:
          <small>Send a test after saving to check delivery.</small>}
        </section>
      </div>
    </div>
  </div>;
}
