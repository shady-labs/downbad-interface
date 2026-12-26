// Local synthetic demo only. Never allow API writes or cross-origin requests.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {createSite} from '../src/site.mjs';

const site=createServer(createSite('http://127.0.0.1:1',undefined,'')).listen(0,'127.0.0.1');
await once(site,'listening');
const origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const width of [390,1366]) for(const theme of ['light','graphite']){
    const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.name));
    await p.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin && r.request().method()==='GET'?r.continue():r.abort());
    const button=name=>p.getByRole('button',{name,exact:true});
    const link=name=>p.getByRole('link',{name,exact:true});
    async function snapshot(name){
      await p.evaluate(()=>window.scrollTo(0,0));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
      if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+'/'+name+'-'+theme+'-'+width+'.png',fullPage:true});
    }
    await p.goto(origin+'/demo#monitors');
    await link('Production API').press('Enter');
    await p.getByRole('heading',{name:'Production API'}).waitFor();
    await p.reload();
    await button('Show all 24 checks').waitFor();
    await p.locator('.linked-panel').getByText('api-mumbai').waitFor();
    await snapshot('monitor');
    await button('Show all 24 checks').press('Enter');
    assert.equal(await p.locator('tbody tr').count(),24);
    await p.getByLabel('More timeframes').selectOption('6h');
    await p.getByText('Average response',{exact:false}).first().waitFor();
    await p.getByRole('slider').press('ArrowRight');
    await p.goto(origin+'/demo#monitors?monitor=missing');
    await p.getByText(/That monitor is unavailable/).waitFor();
    assert.equal(await button('Delete monitor').count(),0);
    await link('← Back to Monitors').press('Enter');
    for(const name of ['PostgreSQL','Daily backup']){
      await link(name).click();
      await p.getByText(name==='Daily backup'?'Last heartbeat':'TCP probe',{exact:true}).waitFor();
      await link('← Back to Monitors').click();
    }
    await p.goto(origin+'/demo#status');
    await button('Post status').click();
    await p.locator('[name=title]').fill('Delayed file uploads');
    await p.locator('[name=affected]').selectOption({label:'File storage'});
    await p.locator('[name=impact]').selectOption('minor');
    await p.locator('[name=message]').fill('We’re investigating delays when uploading files. Existing downloads are unaffected.');
    await p.locator('.post-preview').getByText('File storage').waitFor();
    await link('Update incident').click();
    await link('New incident').click();
    assert.equal(await p.locator('[name=title]').inputValue(),'Delayed file uploads');
    await link('← Back to timeline').click();
    await button('Post status').click();
    assert.match(await p.locator('[name=message]').inputValue(),/investigating delays/);
    await p.locator('[name=manual]').selectOption('degraded');
    await snapshot('post');
    await button('Publish incident').press('Enter');
    const row=p.locator('.incident-entry:focus');
    await row.getByText('Delayed file uploads').waitFor();
    await row.getByRole('button',{name:'Post update'}).press('Enter');
    await p.locator('[name=message]').fill('Uploads are back to normal. We’re monitoring the queue.');
    await p.locator('[name=state]').selectOption('monitoring');
    await link('New incident').click();
    await p.locator('[name=title]').waitFor();
    assert.equal(await p.locator('[name=message]').inputValue(),'');
    await p.goBack();
    await p.getByText('Previous updates').waitFor();
    assert.match(await p.locator('[name=message]').inputValue(),/back to normal/);
    await snapshot('follow-up');
    await button('Publish update').click();
    await row.getByText('Monitoring').waitFor();
    await button('Post status').click();
    await link('← Back to timeline').click();
    await p.getByText('Timeline',{exact:true}).waitFor();
    await button('Add service').click();
    await button('Set status manually').click();
    await p.locator('[name=name]').fill('File Storage');
    await p.getByText(/separate listing/).waitFor();
    await p.locator('[name=name]').fill('Shipping');
    await button('Add manual service').click();
    await p.getByText('Shipping').waitFor();
    await button('Preview status page').click();
    await p.getByText(/investigating delays/).waitFor();
    await p.getByText(/back to normal/).waitFor();
    await snapshot('saved-updates');
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Detail pages passed',theme,width);
  }
}finally{await browser.close();site.closeAllConnections();site.close();}
