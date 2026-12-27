// Disposable fixture only. No request can reach an external server.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';

const site=createServer(createSite('http://127.0.0.1:1',undefined,'')).listen(0,'127.0.0.1');
await once(site,'listening');
const origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome'});
try {
 for(const width of [390,1366]) for(const theme of ['light','graphite']){
  const p=await browser.newPage({viewport:{width,height:850}});
  p.setDefaultTimeout(5000);
  const errors=[],deletes=[],writes=[],posts=[];
  let rows=['Alpha','Beta'], tick=0, failPost=false;
  const incidents=[{id:'auto',title:'Automatic incident',state:'investigating',automatic:true,monitor:'api',impact:'major',opened:1,updates:[]}];
  let components=[{id:'queue',name:'Queue',state:'operational'}];
  const workspace={slug:'orbit',name:'Orbit Labs'};
  const sample={id:'api',name:'API gateway',type:'http',target:'https://api.example.org/',status:'operational',
   checkedAt:Date.now()-3600000,intervalSeconds:120,failureThreshold:2,visibility:'private',recentChecks:[]};
  p.on('pageerror',err=>errors.push(err.name));
  await p.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
  await p.route('**/*',route=>{
    const req=route.request(), url=new URL(req.url()), path=url.pathname.replace('/app/api','');
    if(url.origin!==origin)return route.abort();
    const json=data=>route.fulfill({json:data});
    if(path==='/app/auth/session')return json({user:{name:'Sam'},workspace,workspaces:[workspace]});
    if(path==='/servers'){tick++;return json({items:rows.map(name=>({id:name.toLowerCase(),name,state:'pending',history:[]}))});}
    if(req.method()==='DELETE'){deletes.push(path);return route.fulfill({status:204});}
    if(req.method()==='PATCH'){writes.push(req.postDataJSON());return json(sample);}
    if(path==='/webhooks')return json({items:[{id:'hook',name:'Incident bot',enabled:true,event:'both'}]});
    if(path==='/webhooks/hook/test')return json({deliveryId:'new'});
    if(path==='/deliveries')return json({items:['old','new'].map(id=>({
      id,subscription:'hook',event:'test',created:Date.now(),state:id==='old'?'delivered':'failed',
      detail:id==='old'?'Accepted':'Receiver unavailable'
    }))});
    if(path==='/incidents' && req.method()==='GET')return json({items:incidents});
    if(req.method()==='POST'){
      if(failPost)return route.fulfill({status:500,json:{error:'Try again'}});
      const body=req.postDataJSON();
      posts.push([path,body]);
      const {state,message}=body;
      const update={state,message,time:Date.now()};
      if(path==='/incidents'){
        incidents.unshift({id:'new',title:body.title,impact:body.impact,state,component:body.componentId,monitor:body.monitorId,opened:update.time,updates:[update]});
        return json({id:'new'});
      }
      incidents[0].updates.unshift(update);
      incidents[0].state=state;
      return route.fulfill({status:204});
    }
    if(path==='/monitors')return json({items:[sample],remoteRegions:['bom1','sin1']});
    if(path==='/monitors/api/checks')return json({items:[{time:sample.checkedAt,state:'degraded',httpStatus:200,durationMs:567,latency:567,slowMs:500,region:'bom1'}]});
    if(path==='/status-page')return json({title:'Orbit',path:'/status/orbit',enabled:false,theme});
    if(path==='/status-page/components')return json({items:components,monitors:[{id:'api',name:'API gateway',state:'operational'}]});
    if(path==='/developers/activity')return json({events:[],plans:[]});
    if(url.pathname.startsWith('/app/api/'))return json({items:[]});
    return route.continue();
  });
  const button=name=>p.getByRole('button',{name,exact:true});
  const fit=async k=>{
    await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),k);
    assert.match(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage),/radial-gradient/);
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+'/'+k+'-'+theme+'-'+width+'.png'});
  };
  await p.goto(origin+'/app#infrastructure');
  await p.getByText('Manage server').click();
  await button('Remove server').click();
  await p.getByRole('dialog',{name:'Remove Alpha?'}).waitFor();
  const refresh=async names=>{
    rows=names;const before=tick;
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForResponse(r=>r.url().endsWith('/api/servers'));
    assert.ok(tick>before);
  };
  await refresh(['Beta','Alpha']);
  await fit('confirm');
  await refresh(['Beta']);
  await p.locator('dialog').waitFor({state:'detached'});
  assert.deepEqual(deletes,[]);
  await p.reload();
  await button('View current servers').click();
  await p.getByText('Manage server').click();
  await button('Remove server').click();
  await p.getByRole('dialog',{name:'Remove Beta?'}).getByRole('button',{name:'Remove server'}).click();
  await p.locator('dialog').waitFor({state:'detached'});
  assert.deepEqual(deletes,['/servers/beta']);
  await p.goto(origin+'/app#monitors');
  await p.getByText('Stale',{exact:true}).waitFor();
  await p.getByRole('link',{name:'API gateway'}).press('Enter');
  await p.getByRole('heading',{name:'API gateway'}).waitFor();
  await p.reload();
  await p.getByText('Mumbai',{exact:true}).waitFor();
  const latest=p.getByLabel('Latest observation');
  await latest.getByText(/HTTP 200/).waitFor();
  await latest.getByText(/567 ms/).waitFor();
  await p.getByText(/Slow response · Slow at 500 ms or more/).waitFor();
  assert.doesNotMatch(await p.locator('.history-panel').innerText(),/HTTP 200|567 ms/);
  await fit('observation');
  await p.getByText('Monitor settings',{exact:false}).click();
  await button('Edit monitor').click();
  const region=p.getByLabel(/Check from/);
  await region.focus();
  await region.press('m');
  await region.press('Tab');
  assert.equal(await region.inputValue(),'bom1');
  assert.equal(await p.locator('input[name=intervalSeconds]').inputValue(),'300');
  await fit('location');
  await p.locator('input[name=target]').fill('https://new.example.org/?q=test');
  await fit('replacement');
  await button('Replace target').click();
  assert.equal(writes.length,0);
  p.once('dialog',d=>d.accept());
  await button('Cancel').click();
  await p.getByText('Monitor settings',{exact:false}).click();
  await button('Edit monitor').click();
  await p.locator('input[name=target]').fill('https://new.example.org/');
  await p.getByRole('checkbox',{name:/history will be lost/}).check();
  await button('Replace target').click();
  await p.locator('#monitor-editor').waitFor({state:'detached'});
  assert.equal(writes[0].expectedTarget,sample.target);
  assert.equal(writes[0].replaceTarget,true);
  await p.getByText('Monitor settings',{exact:false}).click();
  await button('Delete monitor').click();
  sample.target='https://changed.example.org/';
  await p.getByRole('dialog').getByRole('button',{name:'Delete monitor'}).click();
  await p.getByRole('dialog',{name:'Monitor unavailable'}).waitFor();
  assert.deepEqual(deletes,['/servers/beta']);
  await p.goto(origin+'/app#status');
  await button('View timeline').click();
  await p.getByText(/Monitoring updates this incident/).waitFor();
  assert.equal(await button('Save to draft page').count(),0);
  await button('Cancel').click();
  await button('Post status').press('Enter');
  await p.locator('input[name=title]').fill('Delay');
  await p.locator('textarea[name=message]').fill('Investigating');
  await button('Save to draft page').press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.name),'affected');
  await p.locator('[name=affected]').selectOption('page');
  await button('Save to draft page').press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.name),'impact');
  assert.equal(posts.length,0);
  await fit('impact');
  await p.keyboard.press('m');await p.keyboard.press('Tab');assert.equal(await p.locator('select[name=impact]').inputValue(),'minor');
  await p.locator('[name=affected]').selectOption('component:queue');
  await p.locator('.post-preview').getByText('Queue').waitFor();
  await fit('composer');
  if(width===390){
    await button('Preview').click();
    assert.ok(await p.locator('.post-preview:focus').count());
    await button('Back to message').click();
    assert.equal(await p.evaluate(()=>document.activeElement.name),'message');
  }
  components=[];
  await button('Save to draft page').click();
  await p.getByText(/The selection or audience changed/).first().waitFor();
  assert.equal(posts.length,0);
  await p.locator('[name=affected]').selectOption('monitor:api');
  failPost=true;
  await button('Save to draft page').click();
  await p.locator('.error-message').waitFor();
  assert.equal(await p.locator('[name=message]').inputValue(),'Investigating');
  failPost=false;
  await button('Save to draft page').press('Enter');
  await p.locator('#timeline-new:focus').waitFor();
  assert.deepEqual(posts,[['/incidents',{title:'Delay',state:'investigating',message:'Investigating',impact:'minor',published:true,monitorId:'api'}]]);
  await button('Post update').click();
  await p.locator('[name=state]').selectOption('resolved');
  await p.locator('[name=message]').fill('Recovered');
  await fit('update');
  incidents[0].updates.unshift({state:'identified',time:Date.now(),message:'Another update'});
  await button('Save to draft page').press('Enter');
  await button('Review latest').click();
  await p.getByText('Another update').waitFor();
  assert.equal(posts.length,1);
  assert.equal(await p.locator('[name=message]').inputValue(),'Recovered');
  await p.locator('[name=state]').selectOption('resolved');
  await button('Save to draft page').press('Enter');
  await p.locator('#timeline-new:focus').waitFor();
  assert.deepEqual(posts[1],['/incidents/new/updates',{state:'resolved',message:'Recovered'}]);
  await p.goto(origin+'/app#alerts');
  await button('Send test').click();
  await p.getByRole('status').filter({hasText:/Test · failed .*Receiver unavailable/}).waitFor();
  await fit('delivery');
  for(const [hash,selector] of [['monitors','.monitor-line'],['infrastructure','.metric-tile'],['alerts','table'],['status','.publishing-strip'],['developers','.dev-tools']]){
    await p.goto(origin+'/demo#'+hash);
    await p.locator(selector).first().waitFor();
    await fit(hash);
  }
  assert.deepEqual(errors,[]);
  console.log('quality',theme,width,'passed');await p.close();
 }
}finally{await browser.close();site.closeAllConnections();site.close();}
