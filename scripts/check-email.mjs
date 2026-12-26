// Workspace and mail are synthetic. No provider, real inbox or remote URL.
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
 for (const [theme,width] of [['light',390],['graphite',1366],['graphite',390],['light',1366]]) {
  const p=await browser.newPage({viewport:{width,height:870}});
  p.setDefaultTimeout(7500);
  const errors=[],workspace={name:'Orbit Labs',slug:'orbit'};
  p.on('pageerror',err=>errors.push(err.name));
  await p.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
  const status={configured:true,rules:[],recipients:[],deliveries:[]};
  const host={id:'db',name:'db-london',history:[],state:'pending'};
  const hosts=[{...host,id:'api',name:'api-mumbai'},host];
  const proof='a'.repeat(43);
  let confirms=0,posts=0;
  await p.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/app/api','');
    if(url.origin!==origin)return route.abort();
    const json=data=>route.fulfill({json:data});
    if(path==='/app/auth/session')return json({user:{name:'Dev'},workspace,workspaces:[workspace]});
    if(path==='/email-verification'){
      assert.equal(request.method(),'POST');
      assert.equal(request.headers()['cookie'],undefined);
      assert.deepEqual(request.postDataJSON(),{token:proof});++confirms;
      return json({ok:true});
    }
    if(path==='/servers')return json({items:hosts});
    if(path==='/monitors')return json({items:[{id:'sample',name:'Sample API'}]});
    if(path.startsWith('/email-alerts')){
      assert.equal(request.headers()['x-downbad-workspace'],'orbit');
      if(path==='/email-alerts')return json(status);
      ++posts;
      if(path==='/email-alerts/recipients')status.recipients=[{id:'ops',email:'ops@example.org',verified:false}];
      else if(path==='/email-alerts/rules'){
        const rule=request.postDataJSON();
        assert.equal(rule.targetId,'db');
        assert.deepEqual(rule.recipientIds,['ops']);
        assert.equal(rule.settings.cpu,82);assert.equal(rule.settings.sustain,3);
        status.rules=[{...rule,id:'rule',enabled:true}];
      }
      else if(path.endsWith('/test'))status.deliveries=[{id:'test',recipientId:'ops',ruleId:'rule',created:Date.now(),event:'test',state:'accepted',attempts:1}];
      else if(request.method()==='PATCH')status.rules[0].enabled=request.postDataJSON().enabled;
      else if(request.method()==='DELETE')status.rules=[];
      else throw Error('Unknown write');
      return json({ok:true});
    }
    if(url.pathname.startsWith('/app/api/'))return json({items:[]});
    return route.continue();
  });
  const button=name=>p.getByRole('button',{name,exact:true});
  const fit=async name=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('dialog')].every(d=>d.scrollWidth<=d.clientWidth)),name);
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+'/'+name+'-'+theme+'-'+width+'.png'});
  };
  await p.goto(origin+'/app#verify-email='+proof);
  await button('Verify email').waitFor();
  assert.equal(p.url(),origin+'/app');assert.equal(confirms,0);
  await button('Verify email').press('Enter');await p.getByText('Email verified.').waitFor();
  assert.equal(confirms,1);
  await p.getByText('Open Alerts →').click();
  await button('New email alert').waitFor();
  await p.goto(origin+'/app#infrastructure?server=db');
  await p.getByText('Set up alerts',{exact:true}).click();
  const dialog=p.getByRole('dialog');
  await dialog.getByText('New email alert').waitFor();
  await dialog.locator('input[type=email]').fill('ops@example.org');
  await dialog.getByRole('button',{name:'Send verification'}).press('Enter');
  await dialog.getByText(/Waiting for verification/).waitFor();
  assert.equal(await dialog.getByText('Save email alert').count(),0);
  status.recipients[0].verified=true;
  hosts.reverse();
  await dialog.getByRole('button',{name:'Refresh'}).click();
  await dialog.getByLabel('ops@example.org').check();
  await fit('email');
  await dialog.getByText('Thresholds and timing').click();
  await dialog.locator('input[name=cpu]').fill('82');
  await dialog.locator('input[name=sustain]').fill('3');
  await fit('thresholds');
  await button('Save email alert').click();
  await button('Send test').click();
  await p.getByText('Accepted by provider').waitFor();
  await fit('delivery');
  await button('Disable').click();
  await button('Enable').waitFor();
  assert.ok(await button('Send test').isDisabled());
  await button('Delete').click();await button('Delete alert').click();
  await dialog.waitFor({state:'detached'});
  assert.equal(posts,5);
  status.configured=false;
  await p.reload();await p.getByText(/Email delivery isn’t configured/).waitFor();
  assert.equal(await button('New email alert').count(),0);
  await button('Create webhook alert').waitFor();
  await p.goto(origin+'/demo#alerts?server=gone');
  await dialog.getByText(/That server or monitor is unavailable/).waitFor();
  assert.equal(await button('Save email alert').count(),0);
  // A missing source must never select all by default.
  await dialog.getByRole('button',{name:'Close'}).click();
  await button('New email alert').click();
  assert.equal(await button('Save email alert').count(),0);
  await dialog.getByRole('combobox',{name:'Source'}).click();
  await dialog.getByRole('option',{name:'All monitors'}).click();
  await dialog.getByLabel('team@example.org').check();
  await button('Save email alert').press('Enter');
  await p.getByText('Email alert saved.',{exact:false}).waitFor();
  await p.getByRole('table',{name:'Email alerts'}).getByRole('button',{name:'Send test'}).click();
  await p.getByText('Simulated test recorded.').waitFor();
  assert.equal(posts,5);assert.deepEqual(errors,[]);
  await p.close();console.log('PASS',theme,width);
 }
}finally{await browser.close();site.closeAllConnections();site.close();}
