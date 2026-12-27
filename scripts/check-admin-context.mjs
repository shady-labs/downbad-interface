// Synthetic admin, no credentials and no external targets.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';

async function listen(handler){
  const server=createServer(handler).listen(0,'127.0.0.1');
  await once(server,'listening');
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.closeAllConnections();server.close();}};
}
const id='00000000-0000-4000-8000-000000000002';
const first='00000000-0000-4000-8000-000000000001';
const workspace={slug:'orbit',name:'Orbit Labs',incidents:2,servers:2,server_limit:3,monitors:2,monitor_limit:3,hooks:1,hook_limit:2};
const servers=[{id:first,name:'First host',seen:Date.now()},{id,name:'Second host'}].map(row=>({...row,workspace:'orbit',state:'pending',history:[]}));
const monitors=[{id:first,name:'First monitor',due:Date.now()+300000},{id,name:'Second monitor',due:Date.now()-300000}]
  .map(row=>({...row,workspace:'orbit',state:'pending',kind:'http',type:'http',status:'pending',intervalSeconds:120,recentChecks:[]}));
const visit='/admin/workspace/synthetic';
const events=[];
let unavailable=false;
const upstream=await listen(async(req,res)=>{
  function send(data){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data));}
  const path=req.url.split('?')[0];
  if(path==='/admin/manage'){
    let body='';for await(const chunk of req)body+=chunk;
    events.push(JSON.parse(body));
    return send({id:'synthetic'});
  }
  if(path==='/admin/overview' && unavailable){
    res.writeHead(503,{'Content-Type':'application/json'});
    return res.end(JSON.stringify({error:'Refresh unavailable'}));
  }
  if(path==='/admin/overview')return send({handle:'Test',worker:true,now:Date.now(),until:Date.now()+60000,settings:{overdue:1},
    users:[],servers,monitors,workspaces:[workspace],deliveries:[{workspace:'orbit',state:'failed',event:'test',created:Date.now(),attempts:2}],audit:[]});
  if(path===visit+'/context')return send({user:{name:'Admin'},workspace,workspaces:[workspace]});
  if(path===visit+'/api/servers')return send({items:servers});
  if(path===visit+'/api/monitors')return send({items:monitors});
  return send({items:[]});
});
const site=await listen(createSite(upstream.origin,undefined,''));
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [theme,width] of [['graphite',1280],['light',390],['light',1280],['graphite',390]]){
    const page=await browser.newPage({viewport:{width,height:900}});
    await page.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    page.setDefaultTimeout(6000);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    const button=name=>page.getByRole('button',{name,exact:true});
    const link=name=>page.getByRole('link',{name});
    await page.goto(site.origin+'/admin');
    const verifyHealth=async state=>{
      for(const label of ['API','Database','Worker'])await page.getByText(label+' '+state,{exact:true}).waitFor();
    };
    await verifyHealth('online');
    unavailable=true;
    await button('Refresh').click();
    await verifyHealth('unknown');
    await page.getByText(/Last known/).waitFor();
    assert.equal(await page.getByText('API online').count(),0);
    unavailable=false;
    await button('Refresh').click();
    await verifyHealth('online');
    await link('1 recent delivery failures').click();
    await page.getByRole('heading',{name:'Recent delivery failures'}).waitFor();
    assert.equal(await button('Open monitor').count(),0);
    await button('Review alerts').click();
    await button('Enter workspace').click();
    await page.waitForURL(url=>url.hash==='#alerts');
    assert.deepEqual(events.at(-1),{action:'enter',target:'orbit'});
    await button('Exit workspace').click();
    await page.waitForURL(site.origin+'/admin#monitoring?failed');
    await button('Review alerts').waitFor();
    await link('Overview').click();
    await link(/Open incidents/).click();
    await page.getByRole('heading',{name:'Open incidents by workspace · 2'}).waitFor();
    await button('Settings').click();
    const limit=page.getByLabel('Servers',{exact:true});
    await limit.fill('1');
    await page.getByText(/Below current usage · Servers/).waitFor();
    await limit.fill('3');
    assert.equal(await page.getByText(/Below current usage/).count(),0);
    await page.keyboard.press('Escape');
    for(const [kind,label,href,ret,target] of [
      ['server','1 missing reports','#infrastructure?server=','#fleet?missing','Second host'],
      ['monitor','1 late checks','#monitors?monitor=','#monitoring?late','Second monitor']]){
      await link('Overview').click();
      await link(label).click();
      if(kind==='server'){
        assert.equal(await button('Needs attention').getAttribute('aria-pressed'),'true');
        assert.equal(await link(/Show all infrastructure/).count(),0);
      }
      await page.locator('#search').fill(id);
      await page.getByText(/No matching records/).waitFor();
      await button('Clear filter').click();
      await button('Open '+kind).waitFor();
      await page.locator('#search').fill('Second');
      await button('Open '+kind).click();
      const dialog=page.getByRole('dialog');
      await dialog.getByText(target,{exact:true}).waitFor();
      assert.match(await dialog.innerText(),/Orbit Labs/);
      await button('Enter workspace').click();
      await page.waitForURL(url=>url.hash===href+id);
      await page.locator('main').getByText(target,{exact:true}).first().waitFor({state:'attached'});
      assert.deepEqual(events.at(-1),{action:'enter',target:'orbit'});
      await button('Exit workspace').click();
      await page.waitForURL(site.origin+'/admin'+ret);
      await page.waitForFunction(()=>document.querySelector('#search')?.value==='Second');
      await button('Open '+kind).waitFor();
      assert.equal(await button('Open '+kind).count(),1);
      assert.deepEqual(events.at(-1),{action:'exit',target:'synthetic'});
    }
    assert.deepEqual(errors,[]);
    console.log(theme,width,'admin context passed');
    await page.close();
  }
} finally {await browser.close();site.close();upstream.close();}
