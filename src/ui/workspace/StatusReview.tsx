import {useCallback, useState} from 'react';
import type {List, Monitor, Service} from '../shared/contracts';
import type {Request} from '../shared/http';
import {ActionForm, Heading, Loading, Pill, field, stateNames, time} from '../shared/components';
import {affectedService, serviceIncident, summary} from '../shared/status-summary';
import {Input, Textarea, Dropdown, Option} from '../shared/controls';
import {useResource} from '../shared/useResource';
import type {StatusData} from './PostStatus';

export type StatusAction={kind:'component';item?:Service}|{kind:'preview'|'settings'|'unpublish'};
type Props={
  api:Request;data:StatusData;demo:boolean;mode:StatusAction;close():void;done():void;
  load(signal:AbortSignal):Promise<StatusData>;refresh():void;review():void;unpublish():void;
};

const normalized=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const all=({services}:StatusData)=>[...services.items,...services.monitors];
function content(data:StatusData){
  return JSON.stringify([data.page,all(data).map(i=>[i.id,i.name,i.state]),data.incidents]);
}

function AddService({api,data,mode,close,done,verify}:Props&{verify():Promise<void>}){
  const current=mode.kind==='component'?mode.item:undefined;
  const [manual,setManual]=useState(!!current);
  const [choice,choose]=useState<Monitor>();
  const [name,setName]=useState(current?.name??'');
  const get=useCallback((signal:AbortSignal)=>api<List<Monitor>>('/monitors','GET',undefined,signal),[api]);
  const {data:checks,error,refresh}=useResource(get,0);
  const existing=all(data);
  const similar=[...data.services.items,...checks?.items??[]].find(s=>s.id!==(manual?current:choice)?.id&&
    normalized(s.name)===normalized(manual?name:choice?.name??''));
  const duplicate=similar&&<label key={similar.id+name+choice?.id} className="checkbox post-audience">
    <Input type="checkbox" required/>A service or monitor named {similar.name} already exists. I want a separate listing.
  </label>;
  return <div className="composer-columns">
    <div className="card card-body compose-fields">
      {!current&&<div className="actions">
        <button className="button secondary" aria-pressed={!manual} onClick={()=>setManual(false)}>Use an existing monitor</button>
        <button className="button secondary" aria-pressed={manual} onClick={()=>setManual(true)}>Set status manually</button>
      </div>}
      {error&&<p role="alert">Couldn’t check for matching monitors. <button onClick={refresh}>Retry</button></p>}
      {!checks&&!error&&<Loading inline label="Checking monitors…"/>}
      {manual?<ActionForm label={current?'Save service':'Add manual service'} disabled={!checks||!!error} close={close} submit={async form=>{
        await verify();
        await api('/status-page/components'+(current?'/'+current.id:''),current?'PATCH':'POST',Object.fromEntries(form));
        done();
      }}>
        <label>Name<Input name="name" required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
        {duplicate}
        <label>Status<Dropdown name="state" defaultValue={current?.state??'operational'}>
          {['operational','degraded','down','maintenance'].map(v=><Option key={v} value={v}>{stateNames[v]}</Option>)}
        </Dropdown></label>
      </ActionForm>:<>
        {checks?.items.map(m=>existing.some(s=>m.id===s.id)?
          <a className="link-inline" key={m.id} href={'#monitors?monitor='+encodeURIComponent(m.id)}>{m.name} · Already listed →</a>:
          <button key={m.id} className="button secondary" aria-pressed={choice?.id===m.id} onClick={()=>choose(m)}>{m.name} · {m.type}</button>)}
        {!checks?.items.length&&<p>No monitors available. Create a monitor or choose manual status.</p>}
        {choice&&<ActionForm key={choice.id} label="Add to status page" close={close} submit={async()=>{
          await verify();
          const latest=(await get(new AbortController().signal)).items.find(m=>m.id===choice.id);
          if(!latest||latest.name!==choice.name||latest.target!==choice.target||latest.published!==choice.published)
            throw new Error('The monitor changed. Go back and review the service again.');
          await api('/monitors/'+choice.id,'PATCH',{published:true});
          done();
        }}>
          <strong>{choice.name}</strong>
          {duplicate}
          <label className="checkbox"><Input required type="checkbox"/>Share this monitor’s name, status, uptime and incident history on {data.page.title}.</label>
        </ActionForm>}
      </>}
    </div>
    <section className="card card-body compose-fields">
      <h2 className="card-title">{manual?'Manual status':'Monitored service'}</h2>
      <p>{manual?'You choose and update the status.':'Check results update the status automatically. Public radar visibility is unchanged.'}</p>
      <p className="post-audience">{data.page.enabled?'Anyone with the link can see saved changes immediately.':'Only this workspace can see the draft until it’s published.'}</p>
    </section>
  </div>;
}

export function StatusReview(props:Props){
  const {api,data,mode,load,refresh,close,done,demo,review,unpublish}=props;
  const {page,incidents}=data;
  const components=all(data).map(i=>i.freshness==='stale'&&i.state!=='down'?{...i,state:'stale'}:i);
  const [initial]=useState(()=>content(data));
  async function verify(){
    const latest=await load(new AbortController().signal);
    if(content(latest)!==initial){refresh();throw new Error('The page changed. Go back and review the latest version.');}
  }
  return <div className="detail-view">
    <button className="link-inline" onClick={close}>← Back to Status Pages</button>
    <Heading title={mode.kind==='settings'?'Page settings':mode.kind==='component'?mode.item?'Edit service':'Add service':
      mode.kind==='unpublish'?'Unpublish page?':'Preview status page'} description={page.path}/>
    {mode.kind==='component'?<AddService {...props} verify={verify}/>:mode.kind==='settings'?
      <section className="card card-body compose-fields">
        <ActionForm label="Save settings" close={close} submit={async form=>{
          await verify();
          await api('/status-page','PATCH',{title:field(form,'title'),description:field(form,'description'),theme:field(form,'theme')});
          done();
        }}>
          <label>Page title<Input name="title" required maxLength={80} defaultValue={page.title}/></label>
          <label>Description<Textarea name="description" rows={3} maxLength={240} defaultValue={page.description}/></label>
          <label>Public page theme<Dropdown name="theme" defaultValue={page.theme}>
            <Option value="light">Light</Option><Option value="graphite">Graphite</Option>
          </Dropdown></label>
          <p>{page.enabled?'Saved design changes are public immediately.':'Saving keeps this page private.'}</p>
        </ActionForm>
        <p className="hint">Save your changes first. The preview uses the last saved version.</p>
        <div className="actions">
          <button className="button secondary" onClick={review}>{page.enabled?'Preview saved page':'Review publication'}</button>
          {page.enabled&&!demo&&<button className="button quiet" onClick={unpublish}>Unpublish</button>}
        </div>
      </section>:<>
        {!demo&&(!page.enabled||mode.kind==='unpublish')&&<section className="card card-body">
          <ActionForm label={mode.kind==='unpublish'?'Unpublish page':'Publish page'} close={close} submit={async()=>{
            await verify();
            await api('/status-page','PATCH',{enabled:mode.kind!=='unpublish'});done();
          }}>
            {mode.kind==='unpublish'?<p>The public page will become unavailable. Monitoring and radar continue.</p>:
            <label className="checkbox"><Input type="checkbox" required/>Anyone with the link can see these services, their uptime and all included incident updates. I reviewed the audience and history.</label>}
          </ActionForm>
        </section>}
        <section className="card card-body compose-fields status-review" data-theme={page.theme}>
          <h2>{page.title}</h2><p>{page.description}</p>
          <h3>{summary({components,incidents})[1]}</h3>
          {components.map(item=><div key={item.id} className="history-heading"><strong>{item.name}</strong>
            {serviceIncident(item,incidents)&&<span>Reported · {serviceIncident(item,incidents)?.title}</span>}<Pill state={item.state}/></div>)}
          {!!data.services.monitors.length&&<small>Visitors also see uptime history for monitored services.</small>}
          <h3>Incident history</h3>
          {incidents.length===0&&<p>No incidents yet.</p>}
          {incidents.map(item=><article key={item.id}>
            <div className="history-heading"><strong>{item.title}</strong><Pill state={item.state}/></div>
            <small>{components.find(s=>s.id===affectedService(item))?.name??'Page-wide'}</small>
            <ol className="incident-timeline">{[...item.updates].sort((a,b)=>b.time-a.time).map((u,i)=>
              <li key={i}><small>{time(u.time)} · {stateNames[u.state]}</small><p>{u.message}</p></li>)}</ol>
          </article>)}
        </section>
      </>}
  </div>;
}
