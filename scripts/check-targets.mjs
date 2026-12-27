// Synthetic accounts and cloud inventory. Fail on any write or attempted external request.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';
import {providers} from '../src/ui/workspace/cloud.ts';

const workspace={name:'Orbit Labs',slug:'orbit',pilot:true};
const site=createServer(createSite('http://127.0.0.1:1',undefined,'')).listen(0,'127.0.0.1');
await once(site,'listening');
const origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const theme of ['light','graphite']) for(const width of [320,390,1366]){
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
    page.setDefaultTimeout(5500);
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'});
    const issues=[];
    let loggedIn=false,servers=[];
    await page.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    page.on('pageerror',e=>issues.push(e.name));
    await page.route('**/*',r=>{
      const req=r.request(), url=new URL(req.url());
      if(url.origin!==origin||req.method()!=='GET'||req.url().includes('i-012345')){
        issues.push('unexpected request'); return r.abort();
      }
      const path=url.pathname;
      if(path==='/app/auth/session')return r.fulfill({json:loggedIn?{user:{name:'Sam'},workspace,workspaces:[workspace]}:{user:null}});
      if(path==='/app/api/servers')return r.fulfill({json:{items:servers}});
      if(path==='/app/api/workspace')return r.fulfill({json:{monitorLimit:3,serverLimit:2,hookLimit:3}});
      if(path.startsWith('/app/api/'))return r.fulfill({json:{items:[],plans:[],events:[]}});
      return r.continue();
    });
    async function shot(name){
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.SCREEN_DIR) await page.screenshot({path:process.env.SCREEN_DIR+'/'+name+'-'+theme+'-'+width+'.png',animations:'disabled'});
    }
    await page.goto(origin+'/connect#request=00000000-0000-4000-8000-000000000001');
    await button('Create a free account').waitFor();
    await shot('account');
    await button(/Already have an account/).press('Enter');
    await button('Sign in with a passkey').waitFor();
    await shot('sign-in');
    await page.goto(origin+'/app?signup');
    const name=page.getByLabel('Workspace name'), username=page.getByLabel('Username');
    await name.fill('Orbit sample');
    await username.fill('te');
    await button('Create account with a passkey').press('Enter');
    await button('Sign in').press('Enter');
    await button('Create account').press('Enter');
    assert.equal(await name.inputValue(),'Orbit sample');
    assert.equal(await username.inputValue(),'te');
    await username.fill('test');
    await shot('signup');
    loggedIn=true;await page.reload();
    await page.goto(origin+'/app#monitors');
    if(width<=390)await button('Menu').click();
    await button('Add monitoring').press('Enter');
    await button(/^Server \+ public check/).waitFor();
    await shot('targets');
    await button(/^Server \+ public check/).click();
    await button(/^Cloud VM/).click();
    await page.getByText('Find a VM with AWS').click();
    const field=page.getByLabel('VM inventory');
    await field.fill('[{"unexpected":42}]');
    await page.getByText(/Use the JSON array/).waitFor();
    const next=button('Continue to server setup');
    assert.ok(await next.isDisabled());
    await field.fill(JSON.stringify([...JSON.parse(providers.AWS.sample),{id:'i-0123456789abcdef1',zone:'us-east-1b'}]));
    await page.getByLabel('Choose a VM').selectOption({index:2});
    assert.match(await page.locator('.cloud-choice [role=status]').innerText(),/i-0123456789abcdef1.*us-east-1b/);
    assert.equal(await field.count(),0);
    assert.ok(await next.evaluate(el=>el.getBoundingClientRect().bottom <=innerHeight));
    await page.getByLabel('Change VM').selectOption({index:1});
    await shot('cloud');
    await next.click();
    await page.getByText(/Confirm the remote machine/).waitFor();
    await page.getByText(/i-0123456789abcdef0/).waitFor();
    assert.equal(await page.locator('.agent-os').count(),0);
    await button('Set up with AI').click();
    await page.getByText(/Confirm this host in your remote session/).waitFor();
    assert.equal(await page.getByText(/i-0123456789abcdef0/).count(),1);
    await button('Install manually').click();
    await page.getByText(/After the first host report/).waitFor();
    await page.getByText('Select the target operating system.').waitFor();
    assert.equal(await page.locator('.agent-os [aria-pressed=true]').count(),0);
    await button(/^Linux/).click();
    assert.equal(await page.locator('.agent-os [aria-pressed=true]').count(),1);
    await page.keyboard.press('Escape');
    await page.getByLabel('Server name').waitFor({state:'hidden'});
    servers=['North','South'].map(name=>({id:name.toLowerCase(),name,state:'online',history:[{
      cpu:8,disk:130,diskUsed:20,memory:90,memoryUsed:40,time:Date.now(),os:'linux',arch:'amd64',rx:0,tx:0,uptime:300
    }]}));
    await page.goto(origin+'/app#monitors');
    await page.reload();
    await page.getByRole('link',{name:'Add uptime check'}).nth(1).click();
    await page.getByRole('heading',{name:'South'}).waitFor();
    assert.equal(await page.locator('#server-tab-south').getAttribute('aria-selected'),'true');
    for(const kind of ['Website uptime','Port uptime'])assert.equal(await button(kind).getAttribute('aria-pressed'),'false');
    await button('Close setup').click();
    assert.deepEqual(issues,[]);
    await page.close();
    console.log('PASS',theme,width);
  }
}finally{await browser.close();site.closeAllConnections();site.close();}
