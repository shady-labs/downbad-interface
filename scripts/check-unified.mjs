// Requires a fresh disposable localhost API, web gateway and TLS test database only.
// Simulates a private headless terminal. Never log a link, credential or request body.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://localhost:34875';
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  page.setDefaultTimeout(9500);
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin ? route.continue():route.abort());
  const client=await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  await client.send('WebAuthn.addVirtualAuthenticator',{options:{
    protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,
    isUserVerified:true,automaticPresenceSimulation:true,
  }});
  const button=name=>page.getByRole('button',{name,exact:true});
  const see=text=>page.getByText(text).first().waitFor();
  async function host(path,body,key='',expected=200){
    const headers={'Content-Type':'application/json'};
    if(key)headers.authorization='Bearer '+key;
    const result=await fetch(origin+'/v1/'+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error'});
    assert.equal(result.status,expected,path);
    if(expected===200)return path==='agent/claim'?(await result.text()).trim():result.json();
  }
  const get=async path=>{
    const r=await page.request.get(origin+'/app/api/'+path);
    assert.equal(r.status(),200,path);
    return (await r.json()).items;
  };
  const manual=process.argv.includes('--manual');
  const both=manual||process.argv.includes('--both');
  const monitorTarget=manual?'example.com:443':both?'https://example.com/health':undefined;
  const req=await host('authorization/start',{client:'machine',monitorTarget:manual?undefined:monitorTarget,name:'remote-api',platform:'linux',access:'enroll'});
  await page.goto(origin+'/connect#request='+req.id);
  await button('Create a free account').press('Enter');
  await page.getByLabel('Workspace name').fill('Remote rehearsal');
  await page.getByLabel('Username').fill('vm-'+Date.now().toString(36));
  await button('Create account with a passkey').click();
  await see('Connect remote-api?');
  assert.ok(page.url().endsWith('#request='+req.id));
  console.log('PASS New account returned to the same approval');
  await page.getByLabel('8-character code').fill(req.code);
  if(manual){
    assert.equal(req.monitorTarget,undefined);
    await button('Server + public check').click();
    await page.getByLabel('Public URL or host:port').fill(monitorTarget);
  }else if(both){
    assert.equal(req.monitorTarget,monitorTarget);
    await see(monitorTarget);
  }
  await button(both?'Connect & monitor':'Connect machine').click();
  await see('Connecting your machine');
  const poll=progress=>host('authorization/poll',{id:req.id,client:'machine',verifier:req.verifier,progress});
  const ticket=await poll('');
  const token=await host('agent/claim',{},ticket.install);
  await poll('running');
  assert.equal(await page.getByText('Your machine is monitored.').count(),0);
  assert.equal((await get('monitors')).length,0);
  if(both)await page.goto('about:blank');
  await host('agent/report',{os:'linux',kernel:'fixture',arch:'amd64',cores:2,uptime:40,cpu:12,memory:8000,memoryUsed:3000,disk:12000,diskUsed:100,tx:0,rx:0},token,204);
  if(both)await page.goto(origin+'/connect#request='+req.id);
  await see(both?'FIRST REPORT RECEIVED':'Your machine is monitored');
  const servers=await get('servers');
  assert.equal(servers.length,1);
  assert.equal(servers[0].history.length,1);
  if(both){
    await see('Uptime monitor created and linked');
    const [check]=await get('monitors');
    assert.equal(check.target,monitorTarget);
    assert.equal(check.published,false);
    assert.deepEqual(await get('links'),[{serverId:servers[0].id,monitorId:check.id}]);
    await page.getByRole('link',{name:'View server'}).click();
    await button('Add uptime check').click();
    await button(manual?'Port uptime':'Website uptime').click();
    await page.getByLabel('Host',{exact:true}).fill(monitorTarget);
    await button('Create monitor').click();
    await see('Already linked');
    assert.equal((await get('monitors')).length,1);
    assert.equal((await get('links')).length,1);
    console.log('PASS',manual?'browser entry':'installer proposal','one approval, automatic creation without a browser, exact link and duplicate-safe reuse');
  }else{
    assert.equal((await get('monitors')).length,0);
    console.log('PASS First report gated completion, one server and zero implicit monitors');
    await page.getByRole('link',{name:'View server'}).click();
    await page.goto(origin+'/app#monitors?new=1&server='+servers[0].id);
    await page.getByLabel('Link to server').locator('option:checked').filter({hasText:/remote-api/}).waitFor({state:'attached'});
    await page.locator('[name=target]').fill('https://example.com/');
    await button('Create monitor').click();
    await page.getByRole('heading',{name:'remote-api',exact:true}).waitFor();
    const monitors=await get('monitors');
    assert.equal(monitors.length,1);
    assert.equal(monitors[0].name,servers[0].name);
    assert.equal(monitors[0].target,'https://example.com/');
    const pair={serverId:servers[0].id,monitorId:monitors[0].id};
    assert.deepEqual(await get('links'),[pair]);

    await page.getByRole('link',{name:'remote-api',exact:true}).click();
    await page.getByRole('link',{name:'remote-api',exact:true}).waitFor();
    await page.reload();
    await page.getByRole('link',{name:'remote-api',exact:true}).waitFor();
    assert.deepEqual(await get('links'),[pair]);
    console.log('PASS Linked check persisted across both views and reload');
    await button('Add uptime check').click();
    await button('Port uptime').click();
    await page.getByLabel('Host',{exact:true}).fill('example.com:443');
    await button('Create monitor').click();
    await see('Uptime monitor created and linked.');
    const checks=await get('monitors');
    assert.equal(checks.length,2);
    assert.ok(checks.every(check=>check.name===servers[0].name));
    assert.ok(checks.some(check=>check.type==='tcp' && check.target==='example.com:443'));
    assert.equal((await get('links')).length,2);
    console.log('PASS Website and port checks both inherit the server name');
    await button('Add uptime check').click();
    await button('Website uptime').click();
    const hostBox=page.getByLabel('Host',{exact:true});
    const pathBox=page.getByLabel('Path',{exact:true});
    await hostBox.fill('https://example.com:8443/health');
    await page.getByRole('combobox',{name:'Protocol'}).selectOption('http');
    await hostBox.fill('example.org');
    assert.equal(await pathBox.inputValue(),'/health');
    await button('Port uptime').click();
    await hostBox.fill('example.com:9000');
    await button('Website uptime').click();
    assert.equal(await pathBox.inputValue(),'/health');
    assert.equal(await hostBox.inputValue(),'example.org');
    assert.equal(await page.getByLabel('Port',{exact:true}).inputValue(),'8443');
    await button('Create monitor').click();
    await see('Uptime monitor created and linked.');
    const saved=await get('monitors');
    assert.equal(saved.length,3);
    assert.ok(saved.some(m=>m.name==='remote-api' && m.target==='http://example.org:8443/health' && m.published===false));
    assert.equal((await get('links')).length,3);
    console.log('PASS Explicit website port and path persisted in PostgreSQL with server name and private visibility');
  }
  await page.close();
} catch(e) {
  console.error('Rehearsal failure',e.name,e.message.split('\n')[0].split('#')[0],e.stack?.split('\n').find(l=>l.includes('check-unified.mjs')));
  process.exitCode=1;
} finally {await browser.close()}
