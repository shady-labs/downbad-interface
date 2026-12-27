// Synthetic monitor/agent UX regression. Run against a built local web checkout.
// Chrome may only read loopback assets. Every API response is local fixture data.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';

const site=createServer(createSite('http://127.0.0.1:1',undefined,'')).listen(0,'127.0.0.1');
await once(site,'listening');
const origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
const workspace={slug:'orbit',name:'Orbit Labs'};
const base=Date.UTC(2026,10,2,10,11,30);
const utc=at=>new Date(at).toISOString().slice(0,19).replace('T',' ')+' UTC';
const gateway='Gateway production (North) web service';
const host='z'.repeat(45)+'.example.org';
const retry='Retrying · 1 of 2 checks failed';
const detail='Timed out after 8s';
const errors=[];
function monitor(i=0,state='operational',age=1000){
  const checkedAt=base-age;
  const failed=state==='retry'||state==='down';
  return {id:'api'+i,name:i<2?gateway:i===2?'Q'.repeat(78):'Service '+i,
    type:i===2?'tcp':'http',target:i===2?'[2606:4700:4700::1111]:8443':'https://'+host+'/v1/public/health/task'+i+'?private=fixture-secret',
    intervalSeconds:120,failureThreshold:2,visibility:'private',
    status:state==='retry'||state==='missing'?'pending':state,
    checkedAt:state==='missing'?undefined:checkedAt,consecutiveFailures:state==='retry'?1:failed?2:0,
    recentChecks:state==='missing'?[]:[{state:failed?'down':'operational',time:checkedAt,
      latency:failed?8000:120+i,detail:failed?detail:'OK',region:'iad1'}]};
}
function server(state){
  return {id:'alpha',name:'gateway-production-1',state,history:state==='pending'?[]:[
    {cpu:78,disk:123,diskUsed:70,memory:90,memoryUsed:40,time:base-(state==='offline'?240000:1000),
      os:'linux',arch:'amd64',rx:0,tx:0,uptime:300}]};
}
async function run(width,theme){
  const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce',hasTouch:width<1000});
  page.setDefaultTimeout(5500);
  await page.clock.setFixedTime(base);
  await page.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
  const prefix=theme+' '+width;
  let monitors=[],servers=[],links=[],unavailable=false,delay,serial=0;
  page.on('pageerror',e=>errors.push(prefix+' page error '+e.message));
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),path=u.pathname.replace('/app/api','');
    if(u.origin!==origin||req.method()!=='GET'){
      errors.push(prefix+' unexpected request '+req.method());
      return route.abort();
    }
    const reply=json=>route.fulfill({json});
    if(path==='/app/auth/session')return reply({user:{name:'Sam'},workspace,workspaces:[workspace]});
    if(path==='/developers/activity')return reply({plans:[],events:[]});
    if(path==='/workspace')return reply({monitorLimit:25,hookLimit:10,serverLimit:10});
    if(path==='/monitors'){
      if(delay)await delay.promise;
      if(unavailable)return route.fulfill({status:503,json:{error:'Fetching monitors failed'}});
      return reply({items:monitors});
    }
    if(path==='/servers')return reply({items:servers});
    if(path==='/links')return reply({items:links});
    if(path.endsWith('/checks'))return reply({items:monitors.find(m=>path==='/monitors/'+m.id+'/checks')?.recentChecks??[]});
    if(u.pathname.startsWith('/app/api/'))return reply({items:[]});
    return route.continue();
  });
  const go=(section='monitors')=>page.goto(origin+'/app?fixture='+(++serial)+'#'+section);
  const main=page.locator('main');
  const button=name=>page.getByRole('button',{name,exact:true});
  const row=i=>main.locator('.monitor-line').nth(i);
  const see=text=>main.getByText(text).first().waitFor();
  const refresh=async()=>{
    const loaded=page.waitForResponse(r=>new URL(r.url()).pathname==='/app/api/monitors');
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await loaded;
  };
  const shot=async name=>{
    if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/'+name+'-'+theme+'-'+width+'.png',animations:'disabled'});
  };
  const check=async(label,test)=>{
    try{await test();}
    catch(e){
      errors.push(prefix+' '+label+' '+e.message.slice(0,260)+' '+e.stack?.split('\n').find(l=>l.includes('check-ux-monitors')));
      console.error(errors.at(-1));
      await shot('failure-'+label);
    }
  };
  const focus=async selector=>page.waitForFunction(sel=>document.activeElement?.matches(sel),selector);
  async function age(container,at,short){
    const control=container.locator('.observation-time').first();
    await control.waitFor();
    assert.equal(await control.innerText(),short);
    await control.focus();
    await control.getByText(utc(at),{exact:true}).waitFor();
    assert.ok((await control.getAttribute('aria-label')).endsWith(utc(at)));
    await control.press('Escape');
    assert.equal(await control.innerText(),short);
  }
  try{
    monitors=Array.from({length:12},(_,i)=>monitor(i,i===1?'down':'operational'));
    await go();
    await row(11).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
    await check('identity',async()=>{
      for(const i of [0,1]){
        const tail='/task'+i;
        for(const action of ['#open-api','#edit-api']){
          const name=await page.locator(action+i).getAttribute('aria-label');
          assert.ok(name.includes(gateway)&&name.includes(tail)&&!name.includes('fixture-secret'),name);
        }
        const target=row(i).locator('.distinct-target');
        assert.ok((await target.innerText()).includes(tail));
        assert.ok(await target.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      }
      assert.doesNotMatch(await main.innerText(),/fixture-secret/);
      assert.match(await row(2).innerText(),/\[2606:4700:4700::1111\]:8443/);
      if(width===1366){
        const status=i=>row(i).locator('.pill').boundingBox();
        assert.ok(Math.abs((await status(0)).x-(await status(1)).x)<2);
        assert.equal(await row(0).locator('.monitor-reading').evaluate(el=>getComputedStyle(el).textAlign),'right');
      }
    });
    for(const scale of [100,200])await check('layout-'+scale,async()=>{
      await page.evaluate(n=>document.documentElement.style.fontSize=n+'%',scale);
      const layout=await page.evaluate(()=>{
        const newButton=document.querySelector('#new-monitor').getBoundingClientRect();
        const link=document.querySelector('.monitor-link');
        const list=document.querySelector('.monitor-list');
        return {clipped:list.scrollWidth-list.clientWidth,overflow:document.documentElement.scrollWidth-innerWidth,left:newButton.left,right:newButton.right,
          identity:link.parentElement.clientWidth/parseFloat(getComputedStyle(link).fontSize)};
      });
      if((width===768&&scale===200)||(width===320&&scale===100))await shot('list-'+scale);
      assert.ok(layout.clipped<=1&&layout.overflow<=1&&layout.left>=-1&&layout.right<=width+1,JSON.stringify(layout));
      if(width>=760)assert.ok(layout.identity>=8,JSON.stringify(layout));
    });
    await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
    if(width!==320&&width!==1366)return;
    await check('keyboard',async()=>{
      await button('New monitor').press('Enter');
      await focus('.detail-view h1');
      await button('← Back to Monitors').press('Enter');
      await focus('#new-monitor');
      await page.locator('#open-api11').press('Enter');
      await focus('.detail-view h1');
      assert.equal(await page.locator('main h1').innerText(),'Service 11');
      await page.goBack();
      await focus('#open-api11');
      await page.waitForFunction(()=>document.activeElement?.id==='open-api11' && document.activeElement.getBoundingClientRect().top<innerHeight);
      await page.locator('#open-api0').press('Enter');
      await focus('.detail-view h1');
      await page.getByRole('link',{name:'← Back to Monitors'}).press('Enter');
      await focus('#open-api0');
    });
    await check('first-load',async()=>{
      for(const empty of [true,false]){
        delay=Promise.withResolvers();
        unavailable=true;
        try{
          await go();
          await see('Loading monitors');
          assert.doesNotMatch(await main.innerText(),/\d+ checks? ·|Add website/);
        }finally{delay.resolve();delay=undefined;}
        await see('Couldn’t load monitors');
        assert.doesNotMatch(await main.innerText(),/\d+ checks? ·|Add website/);
        monitors=empty?[]:[monitor()];
        unavailable=false;
        await button('Retry').click();
        await see(empty?'Add website':'1 check · 1 operational');
      }
    });
    await check('refresh',async()=>{
      monitors=[monitor()];unavailable=false;
      await go();
      await see('1 check · 1 operational');
      unavailable=true;
      await refresh();
      await see('Couldn’t refresh monitors');
      assert.match(await row(0).innerText(),/Operational/);
      assert.doesNotMatch(await main.innerText(),/Scheduling|Stale|Overdue/i);
      await page.clock.setFixedTime(base+239000);
      await refresh();
      await see('1 check · 0 operational');
      await see('Overdue');
      assert.match(await row(0).innerText(),/Stale/);
      await age(row(0),base-1000,'4m ago');
      unavailable=false;
      await page.clock.setFixedTime(base);
      await button('Retry').click();
      await see('1 check · 1 operational');
      await button('Retry').waitFor({state:'detached'});
      assert.doesNotMatch(await main.innerText(),/Couldn’t refresh|Overdue/);
    });
    unavailable=false;
    await page.clock.setFixedTime(base);
    await check('retry',async()=>{
      monitors=[monitor(0,'retry')];servers=[server('online')];
      links=[{serverId:'alpha',monitorId:'api0'}];
      await go();
      await see(retry);
      const list=await row(0).innerText();
      assert.match(list,/Pending/);
      await age(row(0),base-1000,'1s ago');
      await page.locator('#open-api0').press('Enter');
      const observation=main.locator('.observation');
      await observation.getByText(retry).waitFor();
      assert.match(await observation.innerText(),/Pending/);
      assert.ok((await observation.innerText()).includes(detail));
      await age(observation,base-1000,'1s ago');
      await go('infrastructure?server=alpha');
      const linked=main.locator('.linked-row');
      await linked.getByText(retry).waitFor();
      await age(linked,base-1000,'1s ago');
      const serverText=await linked.innerText();
      monitors=[monitor(0,'down')];
      await go();
      await see('Down');
      assert.ok(!(await row(0).innerText()).includes(retry));
      for(const [state,label] of [['operational','Operational'],['missing','Pending']]){
        monitors=[monitor(0,state)];
        await refresh();
        await row(0).getByText(label,{exact:true}).waitFor();
        assert.doesNotMatch(await row(0).innerText(),/Retrying|checks failed/);
      }
      assert.ok(list.includes(detail)&&serverText.includes(detail),'Retry explanation needs the observed failure detail');
    });
    await check('report',async()=>{
      monitors=[];links=[];
      for(const status of ['pending','online','offline','online']){
        servers=[server(status)];
        await go();
        const label=status==='pending'?/Waiting for (the )?first report/:new RegExp('Agent '+status,'i');
        await see(label);
        const card=main.locator('.card').filter({hasText:'gateway-production-1'});
        assert.equal(await card.getByRole('link').first().innerText(),'View server');
        const at=servers[0].history[0]?.time;
        const short=status==='online'?'1s ago':'4m ago';
        if(at)await age(card,at,short);
        if(status==='offline'&&width===320)await shot('offline');
        await card.getByRole('link',{name:'View server'}).click();
        await see(label);
        if(at)await age(main.locator('.server-heading'),at,short);
      }
    });
    console.log('Finished',prefix);
  }finally{await page.close();}
}
try{
  for(const width of [760,768,820,320,1366])await Promise.all(['light','graphite'].map(theme=>run(width,theme)));
  assert.deepEqual(errors,[]);
  console.log('Monitor loading, refresh, retry, ages, identities, report states, keyboard, layout and 200% text passed in both themes.');
}finally{await browser.close();site.closeAllConnections();site.close();}
