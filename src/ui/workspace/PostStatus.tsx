import {useEffect, useRef, useState} from 'react';
import {ActionForm, Heading, Pill, stateNames, time} from '../shared/components';
import type {Incident, Page, Services} from '../shared/contracts';
import {Input, Textarea} from '../shared/controls';
import type {Request} from '../shared/http';
import {DiagnosticCopy} from './DiagnosticCopy';
import {incidentReport} from './diagnostics';

export type StatusData = {page:Page; services:Services; incidents:Incident[]};
const states=['investigating','identified','monitoring','resolved'];
const impacts=['minor','major','maintenance'];
function scopes(services:Services) {
  return [{value:'page',name:'Page-wide'},
    ...services.items.map(s=>({value:'component:'+s.id,name:s.name})),
    ...services.monitors.map(s=>({value:'monitor:'+s.id,name:s.name}))];
}
function affected(item:Incident) {
  const component=item.component??item.componentId, monitor=item.monitor??item.monitorId;
  return component?'component:'+component:monitor?'monitor:'+monitor:'page';
}
function timeline(){location.hash='status';}

export function PostStatus({api,data,load,id,update,audience,error,refresh,done}:{
  api:Request;data:StatusData;load(signal:AbortSignal):Promise<StatusData>;id:string|null;update:boolean;
  audience:string;error?:string;refresh():void;done(id:string):void;
}) {
  const [item,setItem]=useState(()=>update?data.incidents.find(i=>i.id===id):undefined);
  const [title,setTitle]=useState('');
  const [message,setMessage]=useState('');
  const [impact,setImpact]=useState('');
  const [state,setState]=useState(item?.state??'investigating');
  const options=scopes(data.services);
  const [scope,setScope]=useState(options[0]);
  const [page,setPage]=useState(data.page);
  const preview=useRef<HTMLElement>(null);
  const field=useRef<HTMLTextAreaElement>(null);
  const request=useRef<AbortController | null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  const current=update?data.incidents.find(i=>i.id===id):undefined;
  const selected=options.find(o=>o.value===scope.value);
  const [original,setOriginal]=useState(()=>options.find(o=>item && o.value===affected(item)));
  const name=update?original?.name??'Component unavailable':scope.name;
  const severity=update?item?.impact:impact;
  function changed(latest:StatusData) {
    if(page.enabled!==latest.page.enabled || page.path!==latest.page.path || page.title!==latest.page.title) return true;
    if(update) return !item || JSON.stringify(item)!==JSON.stringify(latest.incidents.find(i=>i.id===id))
      || original?.name!==scopes(latest.services).find(o=>o.value===affected(item))?.name;
    return !scopes(latest.services).some(o=>o.value===scope.value && o.name===scope.name);
  }
  const stale=changed(data);
  const canWrite=!update || (item && !item.automatic);
  const readOnly=update && !!item?.automatic;
  return <div className="detail-view">
    <a className="link-inline" href="#status">← Back to timeline</a>
    <Heading title="Post status" description={data.page.title+' · '+data.page.path}/>
    <div className="composer-columns">
      <ActionForm disabled={stale || !!error} label={!canWrite?null:update?'Publish update':'Publish incident'} close={timeline} submit={async()=>{
        if(!canWrite || stale || error) throw new Error('Review the current selection before publishing.');
        const controller=new AbortController();
        request.current=controller;
        const latest=await load(controller.signal);
        if(controller.signal.aborted) return;
        if(changed(latest)){
          refresh();
          throw new Error('The selection or audience changed. Review it before publishing.');
        }
        let savedId=item?.id;
        if(item) await api('/incidents/'+item.id+'/updates','POST',{state,message});
        else {
          const [kind,target]=scope.value.split(':');
          const saved=await api<{id:string}>('/incidents','POST',{title,impact,state,message,published:true,
            componentId:kind==='component'?target:undefined,monitorId:kind==='monitor'?target:undefined});
          savedId=saved.id;
        }
        if(!controller.signal.aborted) done(savedId??'');
      }}>
        <div className="card card-body compose-fields">
          <nav aria-label="Post type">
            <a aria-current={!update?'page':undefined} href="#status?post=new">New incident</a>
            <a aria-current={update?'page':undefined} href="#status?post=update">Update incident</a>
          </nav>
          {error && <p role="alert">{error} <button type="button" onClick={refresh}>Retry</button></p>}
          {update ? <label>Incident<select className="console-input" value={current?.id??''} onChange={e=>location.hash='status?post=update&incident='+encodeURIComponent(e.target.value)}>
            <option value="" disabled>{id?'Incident unavailable':'Choose incident'}</option>
            {data.incidents.map(i=><option key={i.id} value={i.id}>{i.title}{i.automatic?' · Automatic':''}</option>)}
          </select></label> : <>
            <label>Title<Input name="title" required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
            <label>Affected component<select className="console-input" name="affected" value={scope.value}
              onChange={e=>{
                const next=options.find(o=>o.value===e.target.value);
                if(next) setScope(next);
              }}>
              {!selected && <option value={scope.value} disabled>{scope.name} · unavailable</option>}
              {options.map(o=><option key={o.value} value={o.value}>{o.name}{o.value.startsWith('monitor:')?' · Monitor':''}</option>)}
            </select></label>
            {scope.value==='page' && <small>Page-wide incidents appear above services. Individual checks can still pass.</small>}
          </>}
          {item && <p>{name} · {severity} impact</p>}
          {stale && (!update || id) && <p role="alert">The selection or audience changed. Review before publishing.
            {(update ? current : selected) && <button className="button secondary compact" type="button" onClick={()=>{
              setPage(data.page);setItem(current);setState(current?.state??state);
              if(selected) setScope(selected);
              setOriginal(options.find(o=>current && o.value===affected(current)));
            }}>Review latest</button>}</p>}
          {readOnly && <p>Monitoring updates this incident automatically.</p>}
          {canWrite && <>
            <div className={update?'':'two-fields'}>
              {!update && <label>Impact on customers<select className="console-input" name="impact" required value={impact} onChange={e=>setImpact(e.target.value)}>
                <option value="" disabled>Choose impact</option>{impacts.map(i=><option key={i} value={i}>{i[0].toUpperCase()+i.slice(1)}</option>)}
              </select></label>}
              <label>Investigation progress<select className="console-input" name="state" value={state} onChange={e=>setState(e.target.value)}>
                {states.map(s=><option key={s} value={s}>{stateNames[s]}</option>)}
              </select></label>
            </div>
            <label><span className="history-heading">Message <small>{message.length} / 1500</small></span>
              <Textarea ref={field} name="message" rows={5} required maxLength={1500} value={message} onChange={e=>setMessage(e.target.value)}/></label>
            <small className="post-audience">{audience}</small>
            <button type="button" className="button secondary preview-jump" onClick={()=>{preview.current?.focus();preview.current?.scrollIntoView();}}>Preview</button>
          </>}
        </div>
      </ActionForm>
      <div className="monitor-side">
        {canWrite && <section className="card post-preview" tabIndex={-1} ref={preview}>
          <div className="table-header"><h2 className="card-title">Preview</h2><small>{data.page.enabled?'Status page':'Draft'}</small></div>
          <div className="card-body"><small>{data.page.title}</small>
            <article><div className="actions"><Pill state={state}/>{severity && <Pill state={severity}>{severity[0].toUpperCase()+severity.slice(1)}</Pill>}</div>
              <h3>{item?.title||title||'Incident title'}</h3><small>{name}</small><p>{message||'Your message will appear here.'}</p>
            </article>
            <button type="button" className="button quiet preview-jump" onClick={()=>field.current?.focus()}>Back to message</button>
          </div>
        </section>}
        {item && <section className="card card-body">
          <div className="history-heading"><h2 className="card-title">Previous updates</h2><DiagnosticCopy report={incidentReport(item)}/></div>
          <ol className="incident-timeline">{item.updates.map((u,i)=><li key={i}><strong>{stateNames[u.state]??u.state}</strong> <small>{time(u.time)}</small><p>{u.message}</p></li>)}</ol>
        </section>}
      </div>
    </div>
  </div>;
}
