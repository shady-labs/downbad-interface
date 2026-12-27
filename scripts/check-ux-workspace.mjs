// This demo is ephemeral. Never send a real alert or allow external requests.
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
  for (const theme of ['light','graphite']) for(const width of [320,390,1366]){
    const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    p.setDefaultTimeout(4500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.name));
    await p.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort());
    const button=name=>p.getByRole('button',{name,exact:true});
    const create=button('Create alert');
    await p.goto(origin+'/demo#alerts');
    await create.focus();
    await p.keyboard.press('Control+k');
    const palette=p.getByRole('dialog');
    assert.equal(await palette.locator('.task-choice').count(),5);
    await p.keyboard.type('aws');
    await palette.getByRole('link',{name:/Cloud VM/}).waitFor();
    assert.equal(await palette.getByRole('searchbox').inputValue(),'aws');
    await p.keyboard.press('Escape');
    await palette.waitFor({state:'detached'});
    assert.ok(await create.evaluate(el=>el===document.activeElement));
    await create.click();
    await button('Webhook').click();
    await p.getByRole('combobox',{name:'Source'}).click();
    await p.getByRole('option',{name:'All monitors'}).click();
    await p.locator('[name=name]').fill('Ops primary');
    await button('Email').click();
    assert.equal(await p.locator('[name=name]').inputValue(),'Ops primary');
    await button('Webhook').click();
    assert.equal(await p.locator('[name=name]').inputValue(),'Ops primary');
    await button('Save webhook alert').click();
    const row=p.getByRole('table',{name:'Webhook alerts'}).locator('tbody tr').filter({hasText:'Ops primary'});
    await row.locator('.rule-saved:focus').waitFor();
    assert.equal(await p.getByRole('table',{name:'Webhook alerts'}).locator('tbody tr').count(),5);
    assert.equal(await p.getByText('Simulated delivery').count(),0);
    const test=row.getByRole('button',{name:'Send test'});
    for(const control of [test,row.locator('.rule-actions summary')])assert.ok((await control.boundingBox()).height>=44);
    if(width<500)assert.ok(await row.locator('.action-col').evaluate(cell=>cell.offsetWidth>=cell.parentElement.offsetWidth-36));
    await test.click();
    await row.getByText(/Simulated test.*delivered/).waitFor();
    const deliveries=p.getByRole('table',{name:'Webhook deliveries · Simulated'});
    await deliveries.getByText('Ops primary').waitFor();
    assert.equal(await deliveries.locator('tbody tr').count(),1);
    await create.click();
    await button('Webhook').click();
    await p.getByRole('combobox',{name:'Source'}).click();
    await p.getByRole('option',{name:'All monitors'}).click();
    assert.equal(await p.locator('[name=name]').inputValue(),'');
    await p.goBack();
    await create.waitFor();
    assert.equal(new URL(p.url()).hash,'#alerts');
    await p.goto(origin+'/demo#status?post=new');
    await p.locator('[name=affected]').selectOption('page');
    await p.locator('[name=impact]').selectOption('minor');
    const preview=p.locator('.post-preview .card-body');
    await preview.locator(':scope > strong').waitFor();
    for(const title of ['Orbit','Sample'.repeat(13)]){
      const gap=await preview.evaluate((body,title)=>{
        const name=body.querySelector('small');
        name.textContent=title;
        return body.querySelector('strong').getBoundingClientRect().top-name.getBoundingClientRect().bottom;
      },title);
      assert.ok(gap>=4);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    if(width<500){
      // The document can fit while a card silently clips its controls.
      for(const [route,selector,summary] of [
        ['infrastructure?uptime=1','main .card .actions button'],
        ['developers?connections','.data-table .cell-value button'],
        ['developers?mcp','.dev-tools a[href="#infrastructure"]'],
        ['monitors?monitor=demo-3','.history-panel details button','.history-panel details summary'],
        ['alerts','.email-list form :is(input,button)','.email-list summary'],
      ]){
        await p.goto(origin+'/demo#'+route);
        await p.evaluate(()=>document.documentElement.style.fontSize='200%');
        if(summary)await p.locator(summary).first().press('Enter');
        const controls=p.locator(selector);
        await controls.first().waitFor();
        await p.evaluate(()=>document.fonts.ready);
        for(const control of await controls.all()){
          assert.ok(await control.evaluate(el=>{
            const card=el.closest('td,.card').getBoundingClientRect();
            const box=el.getBoundingClientRect();
            return box.width>0&&box.left>=card.left-1&&box.right<=card.right+1&&(el.matches('input')||el.scrollWidth<=el.clientWidth+1);
          }),route+' at 200% text, '+width+'px');
        }
        await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
      }
    }
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Workspace passed',theme,width);
  }
}finally{await browser.close();site.closeAllConnections();site.close();}
